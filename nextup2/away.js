// Next Up 2: "I am away until" (R-440, can.away). Who is away, and whose work goes to whom. No words for the screen here (awayui.js has them): build.js asks this file.
// Nate, 26 Dec 2026: open work, and whatever comes up meanwhile, goes to the person they choose; if they chose nobody, to somebody already on that bill (another lead, then whoever follows it
// or has worked on it); to whoever approves only if there is no one (approvals go only to people the rules already let approve: who may approve is not widened until Nate says), so that one person does not become the hub. A bill keeps its leads: only the work moves. Nothing is rewritten:
// the work is worked out again each time, so on the day they are back, or at "I am back", what is still open is theirs again, and what was half done is where it was.
// Who is away is in store.away, one record a person. The practice copy keeps it in its own store; on the real tracker awaydb.js fills it from the table team_away and saves each press there. What the
// table has no place for is read on the real tracker from the testimony itself: what was taken up for somebody (tookFor), and what was sent and done for them (sentFor, didFor).
import { S as db, DEMO } from '../staff6/data.js';
import { canFirstApprove } from '../staff6/model.js';
import { store, saveStore } from './keep.js';
import { can } from './can.js';
import * as time from './time.js';
import * as table from './awaydb.js';

const uniq = a => [...new Set(a)], person = id => (db.advocates || []).find(a => a.id === id), works = id => !!person(id) && person(id).is_active !== false;
export const records = () => can.away && store.away || {};
/** `until` is the day they are back: on it they are no longer away, with nothing to press */
export const active = r => !!r && !r.ended && time.ymd(time.now()) < r.until;
export const awayOf = id => active(records()[id]) ? records()[id] : null, isAway = id => !!awayOf(id);
const onIt = b => uniq([...(db.followersBy?.[b.id] || []), ...(db.drafts?.[b.id] || []).flatMap(d => [d.submitted_by, d.held_by, d.filed_by])]);
/** who may take on a bill an admin leads alone while they are away: whoever approves or gives the second approval (Nate, 24 Dec: "Kris, Jaylen or Jess") */
export const covering = id => { const a = person(id); return !!a && (!!a.is_admin || !!a.can_approve || !!a.is_reviewer); };
const staffIds = f => (db.advocates || []).filter(a => a.is_active !== false && f(a)).map(a => a.id), admin = id => !!person(id)?.is_admin;
/** who is left when nobody was chosen and nobody is on the bill: whoever approves, else the admin, else whoever gives the second approval. sign: for an approval, which the second approvers are not
 *  handed. '' when they are all away. The form names them */
export const lastResort = (p, sign) => [...staffIds(a => a.can_approve), ...staffIds(a => a.is_admin), ...(sign ? [] : staffIds(a => covering(a.id)))].find(x => x !== p && !isAway(x)) || '';
/** whose list this is, with the people who are away stood in for. null: nobody on it is away (or there is nobody at all to give it to). may: who the rules let approve it today.
 *  The person chosen gets it, beside whoever else had it. An approval goes only to somebody the rules let give it (anybody else would be shown a button that is refused),
 *  never for words they wrote, and a second approval never by whoever gave the first. */
export function stand(ids, { b, kind, d, may = [] }) {
  const gone = ids.filter(isAway); if (!gone.length) return null;
  const sign = /^(approve|second)$/.test(kind), stay = ids.filter(x => !isAway(x));
  const can1 = id => works(id) && !isAway(id) && (!sign || (may.includes(id) && (!d || (kind === 'approve' ? d.submitted_by !== id || admin(id) : d.approved_by !== id && d.submitted_by !== id))));
  // Work on a bill an admin leads alone: nobody else may hand it to just anybody. The admin's own choice stands.
  const alone = b.leadIds.length > 0 && b.leadIds.every(admin) && ids.every(admin), takes = id => can1(id) && (!alone || covering(id));
  const chosen = uniq(gone.map(x => { const r = awayOf(x); return r.to && (r.by === x ? can1(r.to) : takes(r.to)) ? r.to : ''; }).filter(Boolean));
  // Somebody who approves is away: the other approver keeps their approvals also in the last six hours, when the second approvers come onto the list (the Send button promised that name).
  const other = kind === 'approve' && gone.some(x => person(x)?.can_approve || admin(x)) ? lastResort(gone[0], true) : '';
  if (stay.length) return { ids: uniq([...stay, ...chosen, ...(other && can1(other) && other !== d?.submitted_by ? [other] : [])]), gone, shared: true };
  if (chosen.length) return { ids: chosen, gone };
  const ap = staffIds(a => a.can_approve), ad = staffIds(a => a.is_admin);
  // [who could, how many of them get it]
  // Kris and Nate can both be away: then the second approvers, so that the work is with somebody who is here.
  const pools = sign ? [[may.filter(x => !admin(x)), 9], [may, 9]] : [[b.leadIds, 9], [onIt(b), 1], [ap, 1], [ad, 1], [staffIds(a => covering(a.id)), 1]];
  for (const [l, n] of pools) { const to = uniq(l).filter(takes).slice(0, n); if (to.length) return { ids: to, gone }; }
  return null;
}
/** who is told a testimony waits for approval, somebody away stood in for. h: its hearing, so that the six-hour rule counts here as it does on their lists */
export const inPlace = (ids, b, d, h) => stand(ids, { b, kind: 'approve', d, may: (db.advocates || []).filter(a => a.is_active !== false && canFirstApprove(a, d, h || null)).map(a => a.id) })?.ids || ids;
/** who files it once it is approved, somebody away stood in for */
export const filerNow = (ids, b, d) => stand(ids, { b, kind: 'file', d })?.ids || ids;
/** when an absence began, and when it is over: the press of "I am back", else the start of the day they are back. From the clock's own time: `from` and `ended` are hours from one day's midnight,
 *  and mean something else the next day */
export const startOf = r => r.since ? time.toT(r.since) : r.from, endOf = r => r.over ? time.toT(r.over) : time.dayT(r.until, 0);
// The absence and the choice as they stood at t: what held before a "Change", or an earlier time away (set keeps them, each with the time it ended), else the record as it is.
const heldAt = (r, t) => [...(r.before || []), r].find(x => startOf(x) < t && endOf(x) > t);
// The real tracker keeps who has testimony (held_by, held_at) and who sent it, not for whom. Whether somebody was away at that moment answers it.
const awayAt = (p, t) => records()[p] ? heldAt(records()[p], t) : undefined, sentAt = d => new Date(d.submitted_at), tookAt = d => new Date(d.held_at);
/** testimony taken up by `has` while somebody it stood with (base) was away: the claim, as the practice copy keeps it. The tracker cannot tell "I opened it" from "it was given to me", so both end with
 *  the absence: what is still open is theirs again. null: nobody was away, it is simply theirs */
export function tookFor(d, has, base) {
  const t = time.toT(d.held_at), held = base.filter(p => p !== has && works(p)).map(p => [p, awayAt(p, t)?.from]).filter(x => x[1] !== undefined);
  return held.length ? { by: has, held, had: base.includes(has) } : null;
}
/** testimony sent for approval by somebody who had it only because p was away: [{ p, r, by }]. ever: also when it was handed to somebody by name since */
function sentFor(d, b, ever) {
  const by = d.submitted_by, named = d.held_by && d.held_at ? d.held_by : ''; if (!by || !d.submitted_at || (named && tookAt(d) > sentAt(d) && !ever)) return [];
  const had = named && tookAt(d) <= sentAt(d) ? named : '', t = time.toT(d.submitted_at), l = had && had !== by ? [had] : b.leadIds.includes(by) ? [] : b.leadIds;
  // It was theirs by name before anybody left: then it was not taken up for somebody.
  return l.filter(p => p !== by).map(p => ({ p, r: awayAt(p, t), by })).filter(x => x.r && !(had === by && time.toT(d.held_at) <= startOf(x.r)));
}
// Testimony somebody sent for them: [{ p, r: the time away it was sent in, by }]. The practice copy has it written down (did), also for a time away that is over. Not what a sender had anyway.
const sentOf = (d, b) => !d || !b || !can.away || !store.away ? [] : !DEMO ? sentFor(d, b) : Object.entries(records()).flatMap(([p, r]) => {
  for (const x of [r, ...(r.before || []).slice().reverse()]) { const s = Object.values(x.did || {}).filter(s => s && s.d === d.id && /^(write|fix)$/.test(s.kind)).at(-1); if (s && !s.had) return [{ p, r: x, by: s.by }]; }
  return [];
});
/** Whose the next step of testimony is that `by` sent for somebody away: [] while that time away lasts, then it stays with `by`. Once it is over it is theirs again, also when they have left once
 *  more since: then it goes to whoever stands in for them now, not to whoever did the last time */
export const backTo = (d, b, by) => { const l = sentOf(d, b).filter(x => x.by === by); return uniq(l.filter(x => works(x.p) && !still([x.p, x.r.from])).map(x => x.p)); };
/** what was done for p while they were away, for the list they get when they are back. bills: M.bills(). On the real tracker it is read from the testimony and the asks: who sent, approved, looked twice, filed
 *  and asked a chair. A changed side, new leads and work handed on are not in it: "Since your last visit" says those */
export function didFor(p, r, bills) {
  if (DEMO) return Object.values(r.did || {}).filter(Boolean);
  const from = startOf(r), till = endOf(r), out = new Map(), who = person(p) || {};
  const add = (kind, b, by, at) => { const t = at ? time.toT(at) : NaN; if (by && by !== p && t > from && t < till && !out.has(`${kind}:${b.id}:${by}`)) out.set(`${kind}:${b.id}:${by}`, { kind, bill: b.number, by, at: t }); };
  bills.forEach(b => {
    const led = b.leadIds.includes(p);
    (db.drafts?.[b.id] || []).filter(d => d.status !== 'cancelled').forEach(d => {
      const sent = sentFor(d, b, true).some(x => x.p === p); if (sent) add('write', b, d.submitted_by, d.submitted_at);
      if (who.can_approve && d.submitted_by !== p) add('approve', b, d.approved_by, d.approved_at);
      if (who.is_reviewer && d.submitted_by !== p) add('second', b, d.second_approved_by, d.second_approved_at);
      if (led || sent || d.submitted_by === p) add('file', b, d.filed_by, d.filed_at);
    });
    if (led) (db.chairAsks || []).filter(n => n.bill_id === b.id && n.answer).forEach(n => add(/\ba vote on\b/.test(n.body || '') ? 'vote' : 'ask', b, n.advocate_id, n.created_at));
  });
  return [...out.values()];
}
/** who had testimony to file for p, by the rule above, when the hearing began while p was away. Everybody is away or here, and has chosen, as at that moment and not as now: somebody who has
 *  since left, come back or changed their choice was asked about testimony they never had. Read as if those absences still ran */
function stoodIn(p, j) {
  const now = store.away; if (!now) return [];
  const then = Object.fromEntries(Object.entries(now).map(([k, r]) => [k, heldAt(r, j.start)]).filter(x => x[1]).map(([k, x]) => [k, { ...x, ended: 0, over: 0, until: '9999-01-01' }]));
  if (!then[p]) return [];
  store.away = then;
  try { return stand([p], { b: j.b, kind: 'file', d: j.d })?.ids || []; } finally { store.away = now; }
}
// "Did it go in?" is asked of whoever had it to file (handed on by name, or standing in) beside the owner: the one who was away cannot know (R-440).
function askHad(j) {
  if (j.kind !== 'check' || j.old || j.done || !j.d || store.given[j.d.id]?.kind === 'check') return;      // the question itself given to somebody is theirs alone; the filing given to them is not
  const p = j.for && j.fors ? j.fors[0] : j.ids[0], g = store.given['next:' + j.d.id] || store.given[j.d.id];
  // Handed by name to somebody who was away when it was heard: their stand-in is who had it, not they.
  const named = g && /^(file|late)$/.test(g.kind) && works(g.to) ? g.to : '';
  // Sent for them in that same time away: then it stayed with whoever sent it, whoever was chosen by the time it was heard.
  const then = p && !named && records()[p] ? heldAt(records()[p], j.start) : null, sent = then ? uniq(sentOf(j.d, j.b).filter(x => x.p === p && x.r.from === then.from && works(x.by)).map(x => x.by)) : [];
  const went = sent.length ? sent : named || p ? stoodIn(named || p, j) : [], had = named && !went.length ? [named] : went; if (!had.length) return;
  j.hadIt = had; const more = had.filter(x => !isAway(x)); j.ids = uniq([...j.ids, ...more]); j.may = uniq([...j.may, ...more]);
}
/** Taken up by one person while somebody is away (act.js): the claim keeps for whom. Opened by somebody who did not already have it, it lasts only as long as the absence (lapsed) */
export const claim = (j, by) => j.for ? { held: j.fors.map(p => [p, records()[p]?.from]), had: j.already.includes(by) } : {};
const still = ([p, from]) => awayOf(p)?.from === from;
export const lapsed = s => !!s.held && !s.had && !s.held.every(still);
/** build.js, on every job still open: the people away are stood in for, and the job says for whom (j.fors, ids; j.for, the first) and who had it anyway (j.already), who is not told it is somebody else's */
export function cover(j) { if (can.away && !j.done) { standFor(j); askHad(j); } }
function standFor(j) {
  if (!store.away) return;
  // Filing it, fixing it or saying whether it went in is theirs again, not the stand-in's. Not what was given to somebody by name since.
  const back = /^(fix|file|late|check)$/.test(j.kind) && j.ids.length === 1 && !j.gave ? backTo(j.d, j.b, j.ids[0]) : [];
  if (back.length) { j.ids = back; j.may = uniq([...j.may, ...back]); j.held = null; }
  const s = stand(j.ids, j);
  if (s) { j.already = j.ids.filter(x => !isAway(x)); j.fors = s.gone; j.for = s.gone[0]; j.ids = s.ids; j.may = uniq([...j.may, ...s.ids]); j.held = null; delete j.gave; return; }
  const held = (j.claim?.held || []).filter(still).map(x => x[0]);
  if (held.length && !back.length) { j.fors = held; j.for = held[0]; j.already = j.claim.had ? [j.claim.by] : []; return; }
  if (!j.d || back.length) return;
  // While they are away the next step of testimony somebody sent for them still says for whom.
  const sent = sentOf(j.d, j.b).filter(x => still([x.p, x.r.from])), by = sent[0]?.by, gone = sent.filter(x => x.by === by).map(x => x.p);
  if (gone.length && j.ids.includes(by)) { j.fors = gone; j.for = gone[0]; j.already = []; }
}
/** a step done for somebody away is written on their record (on each one's, when two are away), for the short list they get when they are back. Undo takes it off again. */
// What was answered, not only which job it was: "Did it go in?" has two answers.
export function noted(j, e) {
  const ps = e && j.for ? j.fors.filter(p => records()[p]) : [];
  return write(ps, `${j.d?.id || j.id}:${j.kind}`, { bill: j.bill, kind: /^(change|missed)$/.test(e?.kind) ? e.kind : j.kind, d: j.d?.id || null, had: j.already?.includes(db.me.id) }, e);
}
/** a job handed on: said to whoever it was stood in for, unless it went back to them */
export const handed = (j, e, to) => write(e && j.for ? j.fors.filter(p => p !== to && records()[p]) : [], `${j.d?.id || j.id}:give`, { bill: j.bill, kind: 'give', to }, e);
/** our position chosen, or the leads changed: said to whoever is away and led the bill (ids) or had work on it stood in for */
export const onBill = (n, ids, jobs, e, x) => write(can.away && e ? uniq([...ids, ...jobs.flatMap(j => j.fors || [])]).filter(isAway) : [], `${x.kind}:${n}`, { bill: n, ...x }, e);
function write(ps, key, x, e) {
  if (!ps.length || !DEMO) return e; const step = { by: db.me.id, at: time.now(), ...x };
  ps.forEach(p => { (records()[p].did ||= {})[key] = step; }); saveStore();
  const back = e.back; if (back) e.back = async () => { await back(); ps.forEach(p => delete records()[p]?.did?.[key]); saveStore(); };
  return e;
}
/** shown: the absence the page showed when the form was opened (awaydb.js). -> how to take it back; null: nothing to change */
export async function set(p, until, to, shown) {
  if (!DEMO) return table.say(p, until, to, shown);
  // "Change" is the same absence: what was done stays written down, and what was opened for them stays claimed. Who set it stands unless the choice of name changes.
  const was = store.away?.[p], on = active(was), { before = [], saw, seen, ...old } = was || {};
  // What held until now is kept with the time it ended: "Did it go in?" is asked by it (stoodIn).
  const past = was ? [...before, on ? { ...old, ended: time.now(), over: Date.now() } : old].slice(-12) : [];
  (store.away ||= {})[p] = { before: past, until, to: to || '', by: on && was.to === (to || '') ? was.by : db.me.id, from: on ? was.from : time.now(), since: on ? was.since : Date.now(), ended: 0, did: on ? was.did : {}, saw: {}, seen: false }; saveStore();
  return () => { if (was) store.away[p] = was; else delete store.away[p]; saveStore(); };
}
export async function end(p) { if (!DEMO) return table.back(p); const r = records()[p]; if (!r) return null; const was = { ended: r.ended, over: r.over, seen: r.seen }; r.ended = time.now(); r.over = Date.now(); r.seen = false; saveStore(); return () => { Object.assign(store.away[p], was); saveStore(); }; }
/** the record of somebody who is back and has not yet read what was done for them */
// On the real tracker what was read is kept on the device, and the table keeps every absence: after two weeks nobody is told any more, or each new phone would tell it again.
export const returned = p => { const r = records()[p]; return r && !active(r) && !r.seen && (DEMO || endOf(r) > time.now() - 14 * 24) ? r : null; };
/** the notice was read: that somebody is away, and what was done while this person was */
export const saw = p => { const r = records()[p]; if (!r) return; if (!DEMO) return table.told(p); (r.saw ||= {})[db.me.id] = true; saveStore(); };
export const sawBack = p => { const r = records()[p]; if (!r) return; if (!DEMO) return table.told(p, true); r.seen = true; saveStore(); };
