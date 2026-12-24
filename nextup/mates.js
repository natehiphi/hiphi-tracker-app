// The practice weeks (R-440): the teammates the app plays while one person practises alone. When that person moves the time on, everybody else works through the hours
// between the two stops: they write, approve, look a second time, file and ask chairs. They press nothing a person could not press: whose job it is, and what may be done, is
// asked of Next Up itself (m.js, act.js), so what Next Up refuses a real person it refuses them too, and that testimony stays where it is.
//   They leave for a person: choosing a side, choosing who leads, and whatever is on nobody's list or on the list of somebody who is away.
//   What they do is worked out from the week, the job and the hour, never by chance: the same week played the same way goes the same way.
// How quick they are is invented. It says nothing about the real people: it goes by the testimony, never by the name.
const HR = 36e5, ROUNDS = [.3, .75], SLOW = .08, MANY = 4;
/** a number from 0 to 1 that is always the same for the same words */
export const roll = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** how likely a teammate does this now. left: hours until it is due. About one testimony in twelve lies until the Capitol's deadline has passed, and goes in late. */
export function likely(j, left, mineToo) {
  if (j.later) return 0; const slow = j.d && roll(`slow|${j.d.id}`) < SLOW; if (slow && !j.late && /^(write|file)$/.test(j.kind)) return 0;
  const base = j.late || left < 5 ? .95 : { file: .8, approve: .6, second: .6, fix: .6, check: .8, no: .5 }[j.kind] ?? (left < 24 ? .55 : left < 48 ? .3 : .12);
  return mineToo ? base * (left < 5 ? .75 : .4) : base;      // it is on your list as well: they mostly leave you the time
}
/** what one teammate would do in this round, the most pressing first */
// Approving: the second approvers have it on their list from the start for the approver's own testimony, and are refused until six hours before its deadline. They know, and wait.
export const pick = (jobs, who, me, now, key, first = true) => jobs.filter(j => !j.done && !j.soon && j.ids.includes(who) && (j.kind !== 'approve' || first || j.cap - now <= 6) && /^(write|fix|approve|second|file|late|check|ask|vote)$/.test(j.kind))
  .sort((a, b) => a.cap - b.cap).filter(j => roll(`${key}|${j.id}|${j.kind}`) < likely(j, j.cap - now, j.ids.includes(me))).slice(0, MANY);
/** plays the hours from one stop to the next. at(ms) sets the clock the page goes by. -> [who, what, bill] for each thing done, and `no` for each that was refused */
export async function play({ M, act, S, DB, savePractice, from, to, away = [], news = [], at }) {
  const me = S.me, day = t => new Date(t - 10 * HR).getUTCDate(), end = day(from) === day(to) ? to : from + 2 * HR, did = [], again = () => M.commit(null), leads = (n, a) => M.bill(M.spaced(n.bill))?.leadIds.includes(a.id);
  const be = a => { savePractice(); S.me = a; S.follows = new Set(Object.entries(S.followersBy || {}).filter(([, ids]) => ids.includes(a.id)).map(([id]) => id)); again(); };
  const team = S.advocates.filter(a => a.is_active !== false && a.id !== me.id && a.initials !== 'CC' && !away.includes(a.initials));
  try {
    for (const [r, part] of ROUNDS.entries()) { const t = Math.round(from + (end - from) * part), key = `${from / HR}|${r}`; at(t); again();
      for (const a of team.slice().sort((x, y) => roll(key + x.initials) - roll(key + y.initials))) { at(t + Math.round(roll(key + a.id) * 12 * 6e4)); const told = r ? [] : news.filter(n => leads(n, a)), now = M.now(); if (!told.length && !pick(M.state().jobs, a.id, me.id, now, key, a.can_approve || a.is_admin).length) continue; be(a);
        // Heard outside the tracker, about a bill they lead: they write it down, so the others see it on the bill.
        for (const n of told) { const b = M.bill(M.spaced(n.bill)); try { await tellIt(n, b); did.push([a.initials, n.does, b.number]); } catch (e) { did.push([a.initials, 'no', b.number, e.message]); } again(); }
        for (const { id, kind } of pick(M.state().jobs, a.id, me.id, now, key, a.can_approve || a.is_admin)) { let j = M.anyJob(id); if (!j || j.done || j.kind !== kind || !j.ids.includes(a.id)) continue;      // done meanwhile, or asked for together with another
          try { if (kind === 'write' && j.nodoc) { const e = await act.make(id); again(); j = M.anyJob(e.job); }
            // The hearing is over and it was approved, but nobody filed it: they say so.
            await (kind === 'check' ? act.notFiled(j.id) : act.finish(j.id)); did.push([a.initials, kind, j.bill]); } catch (e) { did.push([a.initials, 'no', j?.bill, `${kind}: ${e.message}`]); } again(); } } }
  } finally { be(me); savePractice(); }
  return did;
  async function tellIt(n, b) {
    if (n.does === 'turned') { await act.tell(b.number, 'This bill was rewritten and now does the opposite of what we asked for. I changed our side to Oppose, and its testimony has to be read again.'); await act.position(b.number, -1); return; }
    const chairs = M.chairsOf(b); await act.note({ leg: chairs[0], legs: chairs.length > 1 ? chairs : null, bill: b.number, refused: true, text: 'The office called back: there will be no hearing on this bill this session. (Made up for practice.)' });
  }
}
