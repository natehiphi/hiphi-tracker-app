// What happened to our bills on days that have gone, for whoever was away: votes, bills put on hold or stopped, letters sent
// back and what the chairs answered. Read from the Capitol's own lines, once for each week, and from our own rows. Nothing is
// guessed: a line that is not understood is left out, and the hearings and filed letters stand beside it as before (R-438, P04).
import { S, DB, DEMO } from '../staff6/data.js';
import { codesOf } from '../staff6/model.js';
import * as M from './m.js';
import * as F from './fetched.js';
import { tally, voteSay, outcome } from './road.js';
import { EOD, toT, toMs } from './time.js';

const iso = t => new Date(toMs(t)).toISOString();
async function read(from, to) {
  const out = [];
  if (DEMO) { for (const b of M.bills()) for (const e of await DB.timeline(b.id)) { const t = toT(e.occurred_at); if (t >= from && t < to) out.push(e); } return out; }
  for (let i = 0; i < 5; i++) {
    const { data, error } = await S.supa.from('activity_log').select('id,bill_id,title,occurred_at,source,bills!inner(tracked)').eq('bills.tracked', true).gte('occurred_at', iso(from)).lt('occurred_at', iso(to)).order('occurred_at').order('id').range(i * 1000, i * 1000 + 999);
    if (error) throw error; out.push(...(data || [])); if ((data || []).length < 1000) break;
  }
  return out;
}
/** one line of a bill's history, as what it did: { kind, codes, votes, changed, to }, or null when it is only a step on the way */
export function did(text) {
  const t = String(text || ''), full = /Passed Third Reading/i.test(t) && t.match(/Transmitted to (?:the )?(House|Senate)/i);
  if (full) { const a = t.match(/Ayes?,\s*(\d+)/), n = t.match(/Noes?,\s*(\d+)/); return { kind: 'floor', to: full[1], votes: a && n ? [+a[1], +n[1]] : null }; }
  const m = t.match(/committees?(?:\(s\))? on\s+([A-Z][A-Z/, ]*?)\s+(?:has |have )?(?:recommend(?:\(s\)|s)?[^.]*?that the measure be (PASSED|deferred)(?!\s+until)([^.]*)|(deferred) the measure(?!\s+until))/i);
  if (m) return /^deferred/i.test(m[2] || m[4]) ? { kind: 'hold', codes: codesOf(m[1].trim()) } : { kind: 'through', codes: codesOf(m[1].trim()), votes: tally(t), changed: /WITH AMENDMENTS/i.test(m[3] || '') };
  if (/^(Enrolled|Transmitted) to (the )?Governor/i.test(t)) return { kind: 'governor' };
  if (/^(Became )?Act \d+/i.test(t)) return { kind: 'law' };
  if (/vetoed/i.test(t) && !/override|notice of intent/i.test(t)) return { kind: 'veto' };
  // "Re-Referred to HHS, WAM.": other committees have it now. Only a second referral is news; the first one is how every bill begins.
  const again = t.match(/^\s*[Rr]e-?\s?[Rr]eferred to\s+(?:the [Cc]ommittee\(s\) on\s+)?([A-Z]{2,4}(?:\s*[,/]\s*[A-Z]{2,4}\b)*)/); if (again) { const way = again[1].split(',').map(x => codesOf(x.trim())).filter(l => l.length); return way.length ? { kind: 'referred', codes: way[0], way } : null; }
  return null;
}
const PAGE = { floor: 'Passed', through: 'Passed', hold: 'On hold', governor: 'Passed', law: 'It is law', veto: 'Vetoed', referred: 'Sent to other committees' };

// all: also what a hearing's own card says already. Week has that card beside it; Big Picture and an update have not, and left out most bills that got through a committee (round 1).
/** what happened from one day up to another, both counted from today: { list, state }. have: the Capitol's lines when the page holds them already, { rows, failed }, so nothing is asked for. state: '' when it is all there, 'wait' while the Capitol's lines are on their way, 'fail' when they could not be read */
export function happened(cares, from, to, have, all) {
  if (to <= from) return { list: [], state: '' };
  const got = have ? have.rows : F.ask(`week:${from}:${to}:${M.bills().length}`, () => read(from * 24, to * 24)), list = [], within = t => Number.isFinite(t) && M.dayOf(t) >= from && M.dayOf(t) < to;
  const put = (t, bill, kind, head, what, more) => list.push({ type: 'event', at: M.dayOf(t) * 24 + EOD, bill, kind, head, what, ...more });
  const heard = M.state().hearings.filter(h => !h.cancelled && within(h.at)), told = new Set(), join = new Map();
  if (!all) heard.forEach(h => h.bills.forEach(n => { if (outcome(h, n)) h.by.forEach(c => told.add(`${n}|${c}`)); }));          // its hearing's own card says it already
  (got || []).forEach(e => {
    const b = M.state().byId.get(e.bill_id), x = b && cares(b.number) && did(e.title); if (!x) return; const n = b.number, t = toT(e.occurred_at);
    if (!x.codes) return put(t, n, x.kind + (x.to || ''), PAGE[x.kind], x.kind === 'floor' ? `The full ${x.to === 'House' ? 'Senate' : 'House'}${x.votes ? `, ${voteSay(x.votes)}` : ''}. Now in the ${x.to}` : x.kind === 'governor' ? 'Now with the Governor' : x.kind === 'veto' ? 'By the Governor' : '');
    if (x.kind !== 'referred' && x.codes.some(c => told.has(`${n}|${c}`))) return; const k = `${n}|${M.dayOf(t)}|${x.kind}`, was = join.get(k);          // two committees sitting together write a line each
    if (was && x.kind === 'referred') return; if (was) { was.codes = [...new Set(was.codes.concat(x.codes))]; was.votes = null; was.changed = was.changed || x.changed; } else join.set(k, { ...x, n, t });
  });
  join.forEach(x => put(x.t, x.n, x.kind, PAGE[x.kind], x.way ? `Now with ${x.way.map((l, i) => i ? M.stopName(l).replace(/^(House|Senate) /, '') : M.stopName(l)).join(', then ')}` : `${M.stopName(x.codes)}${x.votes ? `, ${voteSay(x.votes)}` : ''}${x.changed ? ', with changes' : ''}`));
  M.bills().filter(b => b.stage === 'stopped' && b.year === M.state().year && within(b.over) && cares(b.number)).forEach(b => put(b.over, b.number, 'stopped', 'Stopped', b.why.replace(/ by \w{3} \d+ \w+$/, '')));
  // Ours: a letter sent back to its writer, and what was asked of a chair and answered.
  M.state().jobs.forEach(j => { const c = j.comment || j.asked; if (j.d && c && within(c.at) && cares(j.bill)) put(c.at, j.bill, 'back', 'Sent back', c.by ? `${c.by === M.me() ? 'You' : c.by} asked for a change` : 'It was sent back for a change', { mate: true }); });
  const asked = new Set(); M.state().notes.forEach(n => { const b = n.bill && n.answer && cares(n.bill) && M.bill(n.bill), l = b && M.legislator(n.leg); if (!l || !within(n.made)) return; const it = /\ba vote on\b/.test(n.text) || (b.heard && b.heard.at < n.made) ? 'a vote' : 'a hearing';
    if (M.told(n.answer)) return put(n.made, n.bill, 'answer', n.answer === 'said_no' ? 'Said no' : 'Promised', `${l.name}${n.answer === 'said_no' ? '' : `, ${it}`}`);
    const k = `${n.bill}|${M.dayOf(n.made)}`; if (!asked.has(k)) { asked.add(k); put(n.made, n.bill, 'asked', 'Asked', `${n.who === M.me() ? 'You' : n.who} asked for ${it}`, { mate: true }); } });
  return { list, state: have?.failed ? 'fail' : got === null ? 'wait' : got === undefined ? 'fail' : '' };
}
/** many of one kind on one day, as one line: "29 bills passed the full House" */
export const MANY = { promised: n => `${n} hearings promised`, floorSenate: n => `${n} passed the full House`, floorHouse: n => `${n} passed the full Senate`, through: n => `${n} through a committee`, referred: n => `${n} sent to other committees`, hold: n => `${n} put on hold`, stopped: n => `${n} stopped`, governor: n => `${n} went to the Governor`, law: n => `${n} became law`, veto: n => `${n} vetoed`, back: n => `${n} ${n === 1 ? 'piece' : 'pieces'} of testimony sent back`, answer: n => `${n} answers from chairs`, asked: n => `${n} hearings asked for`, filed: n => `${n} more hearings` };
