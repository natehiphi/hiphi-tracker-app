// Next Up: "I am away until" (R-440, practice copy only: can.away). Who is away, and whose work goes to whom. No words for the screen here (awayui.js has them): build.js asks this file.
// Nate, 26 Dec 2026: open work, and whatever comes up meanwhile, goes to the person they choose; if they chose nobody, to somebody already on that bill (another lead, then whoever follows it
// or has worked on it); to whoever approves only if there is no one (approvals go only to people the rules already let approve: who may approve is not widened until Nate says), so that one person does not become the hub. A bill keeps its leads: only the work moves. Nothing is rewritten:
// the work is worked out again each time, so on the day they are back, or at "I am back", what is still open is theirs again, and what was half done is where it was.
import { S as db } from '../staff6/data.js';
import { canFirstApprove } from '../staff6/model.js';
import { store, saveStore } from './keep.js';
import { can } from './can.js';
import * as time from './time.js';

const uniq = a => [...new Set(a)], person = id => (db.advocates || []).find(a => a.id === id), works = id => !!person(id) && person(id).is_active !== false;
export const records = () => can.away && store.away || {};
/** `until` is the day they are back: on it they are no longer away, with nothing to press */
export const active = r => !!r && !r.ended && time.ymd(time.now()) < r.until;
export const awayOf = id => active(records()[id]) ? records()[id] : null, isAway = id => !!awayOf(id);
const onIt = b => uniq([...(db.followersBy?.[b.id] || []), ...(db.drafts?.[b.id] || []).flatMap(d => [d.submitted_by, d.held_by, d.filed_by])]);
/** who may take on a bill an admin leads alone while they are away: whoever approves or gives the second look (Nate, 24 Dec: "Kris, Jaylen or Jess") */
export const covering = id => { const a = person(id); return !!a && (!!a.is_admin || !!a.can_approve || !!a.is_reviewer); };
const staffIds = f => (db.advocates || []).filter(a => a.is_active !== false && f(a)).map(a => a.id), admin = id => !!person(id)?.is_admin;
/** who is left when nobody was chosen and nobody is on the bill: whoever approves, else the admin. '' when they are all away. The form names them */
export const lastResort = p => [...staffIds(a => a.can_approve), ...staffIds(a => a.is_admin)].find(x => x !== p && !isAway(x)) || '';
/** whose list this is, with the people who are away stood in for. null: nobody on it is away (or there is nobody at all to give it to). may: who the rules let approve it today.
 *  The person chosen gets it, beside whoever else had it. An approval goes only to somebody the rules let give it (anybody else would be shown a button that is refused),
 *  never for words they wrote, and a second look never by whoever gave the first. */
export function stand(ids, { b, kind, d, may = [] }) {
  const gone = ids.filter(isAway); if (!gone.length) return null;
  const sign = /^(approve|second)$/.test(kind), stay = ids.filter(x => !isAway(x));
  const can1 = id => works(id) && !isAway(id) && (!sign || (may.includes(id) && (!d || (kind === 'approve' ? d.submitted_by !== id || admin(id) : d.approved_by !== id && d.submitted_by !== id))));
  // Work on a bill an admin leads alone: nobody else may hand it to just anybody. The admin's own choice stands.
  const alone = b.leadIds.length > 0 && b.leadIds.every(admin) && ids.every(admin), takes = id => can1(id) && (!alone || covering(id));
  const chosen = uniq(gone.map(x => { const r = awayOf(x); return r.to && (r.by === x ? can1(r.to) : takes(r.to)) ? r.to : ''; }).filter(Boolean));
  if (stay.length) return { ids: uniq([...stay, ...chosen]), gone, shared: true };
  if (chosen.length) return { ids: chosen, gone };
  const ap = staffIds(a => a.can_approve), ad = staffIds(a => a.is_admin);
  // [who could, how many of them get it]
  const pools = sign ? [[may.filter(x => !admin(x)), 9], [may, 9]] : [[b.leadIds, 9], [onIt(b), 1], [ap, 1], [ad, 1]];
  for (const [l, n] of pools) { const to = uniq(l).filter(takes).slice(0, n); if (to.length) return { ids: to, gone }; }
  return null;
}
/** who is told a testimony waits for approval, somebody away stood in for */
export const inPlace = (ids, b, d) => stand(ids, { b, kind: 'approve', d, may: (db.advocates || []).filter(a => a.is_active !== false && canFirstApprove(a, d, null)).map(a => a.id) })?.ids || ids;
/** build.js, on every job still open: the person away is stood in for, and the job says for whom (j.for, an id) */
export function cover(j) {
  if (!can.away || j.done || !store.away) return;
  const s = stand(j.ids, j);
  if (s) { j.ids = s.ids; j.may = uniq([...j.may, ...s.ids]); j.for = s.gone[0]; j.held = null; delete j.gave; return; }
  if (!j.d) return;
  // Testimony somebody sent for them: while they are away the next step still says for whom. Once they are back, filing or fixing it is theirs again, not the stand-in's.
  for (const [p, r] of Object.entries(records())) {
    const sent = Object.values(r.did || {}).find(x => x && x.d === j.d.id && /^(write|fix)$/.test(x.kind)); if (!sent) continue;
    if (active(r)) { if (j.ids.includes(sent.by)) j.for = p; } else if (/^(fix|file|late|check)$/.test(j.kind) && j.ids.length === 1 && j.ids[0] === sent.by && works(p)) { j.ids = [p]; j.may = uniq([...j.may, p]); }
    return;
  }
}
/** a step done for somebody away is written on their record, for the short list they get when they are back. Undo takes it off again. */
export function noted(j, e) {
  const r = j.for && records()[j.for]; if (!r || !e) return e;
  const p = j.for, key = `${j.d?.id || j.id}:${j.kind}`; (r.did ||= {})[key] = { by: db.me.id, bill: j.bill, kind: e.kind === 'change' ? 'change' : j.kind, d: j.d?.id || null, at: time.now() }; saveStore();
  const back = e.back; if (back) e.back = async () => { await back(); delete records()[p]?.did?.[key]; saveStore(); };
  return e;
}
/** -> how to take it back */
export function set(p, until, to) {
  const was = store.away?.[p]; (store.away ||= {})[p] = { until, to: to || '', by: db.me.id, from: time.now(), ended: 0, did: {}, saw: {}, seen: false }; saveStore();
  return () => { if (was) store.away[p] = was; else delete store.away[p]; saveStore(); };
}
export function end(p) { const r = records()[p]; if (!r) return null; const was = { ended: r.ended, seen: r.seen }; r.ended = time.now(); r.seen = false; saveStore(); return () => { Object.assign(store.away[p], was); saveStore(); }; }
/** the record of somebody who is back and has not yet read what was done for them */
export const returned = p => { const r = records()[p]; return r && !active(r) && !r.seen ? r : null; };
