// Next Up 2: the practice copy only. Its snapshot is last session's real bills on a March Monday; three things the page has to be able to show are not in it, so they are
// made here, in this tab's memory, as the practice day starts. The database and demo/snapshot.json are not touched, and nothing here runs on the real tracker.
//   two bills nobody leads (the same two, and the same mark, as staff8/practice.js, because the two share one practice store in a tab)
//   one bill with a hearing this week and no position yet, so the public reads none either
// The marks are Next Up's too, both ways: the practice day is shared in a tab, and what one of the two made in it the other must not make a second time (it chose HB 1961 where HB 1965 was chosen already).
import { S, DEMO, practiceKept } from '../staff6/data.js';
import { store, setupKept } from './keep.js';
import { can } from './can.js';
const MARK = 'hiphi8_practice_nolead', MARK2 = 'nu2_practice_open', MARK3 = 'nu2_practice_late', THEIRS = { [MARK2]: 'nextup_practice_open', [MARK3]: 'nextup_practice_late' }, NOLEAD = ['HB2444', 'SB3125'], has = k => { try { return [k, THEIRS[k]].some(x => x && sessionStorage.getItem(x) === '1'); } catch { return false; } }, set = k => { try { [k, THEIRS[k]].forEach(x => x && sessionStorage.setItem(x, '1')); } catch { /* every load is a fresh day */ } };
/** bills put on the list, or taken off it, before a reload or by somebody else on a shared record. A page that did not take them in would later save the list without them. */
export function joined() { Object.values(store.added).forEach(r => { if (r.id && !S.bills.some(b => b.id === r.id)) { S.bills.push(r); S.demoTriaged?.add(r.id); } }); S.bills = S.bills.filter(b => !store.removed[b.id]); }
export function practiceDay() {
  if (!DEMO) return;
  joined();
  asOf(); setupKept(); const find = n => S.bills.find(b => b.bill_number === n);
  if (!(practiceKept() && has(MARK))) { NOLEAD.map(find).filter(b => b && (S.assignments[b.id] || []).length === 1 && !(S.drafts[b.id] || []).length).forEach(b => { S.assignments[b.id] = []; }); set(MARK); }
  // Late testimony with one approval (R-440), only when the address asks for it: ?late=approve, testimony due today that waits for its first approval; ?late=file, one that got it an hour ago, with 7 hours left, and still waits for the second approval.
  const late = can.oneApproval && new URLSearchParams(location.search).get('late'); if (/^(approve|file)$/.test(late || '') && !(practiceKept() && has(MARK3))) { lateOne(late === 'file'); set(MARK3); }
  if (!(practiceKept() && has(MARK2))) { const b = undecided(); if (b) { b.position = b.public_position = null; } set(MARK2); }
}
/** The testimony that waits for approval and is due first, made the bill's first one: what went in for its earlier hearings is left out, because only a bill's first testimony needs the second approval. */
function lateOne(approved) {
  const due = d => Date.parse((S.hearings.find(h => h.id === d.hearing_id) || {}).testimony_deadline || 0), d = Object.values(S.drafts || {}).flat().filter(x => x.status === 'review' && due(x) > Date.now()).sort((a, b) => due(a) - due(b))[0], by = d && S.advocates.find(a => a.can_approve && !a.is_admin && a.is_active !== false && a.id !== d.submitted_by); if (!by) return;
  S.drafts[d.bill_id] = [d]; if (approved) Object.assign(d, { status: 'second_review', approved_by: by.id, approved_at: new Date(Date.now() - 36e5).toISOString(), first_for_bill: true });
}
/** The snapshot was taken after the session, so a few of its rows know what came later: the Governor's messages (which bills became law), and the mark of a last version, (CD1), on a summary. In March nobody knew. */
function asOf() {
  // Who asked for a change is not in the snapshot. In the practice copy it is the approver, so that a letter to fix says whose words those are.
  // Nobody asks themself for a change.
  const may = S.advocates.filter(a => (a.can_approve || a.is_admin) && a.is_active !== false).sort((x, y) => (y.can_approve ? 1 : 0) - (x.can_approve ? 1 : 0)); Object.values(S.drafts || {}).flat().forEach(d => { const wrote = d.submitted_by ? [d.submitted_by] : S.assignments?.[d.bill_id] || [], by = may.find(a => !wrote.includes(a.id)); if (by?.can_approve && d.status === 'draft' && d.review_note && !d.asked_by) d.asked_by = by.id; /* and only an approver: where the writer approves, the sample names nobody */ if (by && d.status === 'draft' && d.review_note && !store.note[d.id]) store.note[d.id] = { by: by.full_name.split(' ')[0], para: null, text: d.review_note, at: Date.now() - 66.3 * 36e5 }; });
  // nobody here writes to the team at four in the morning: what the snapshot puts before seven moves to the afternoon before
  Object.values(S.messages || {}).flat().forEach(m => { const h = +new Date(m.created_at).toLocaleString('en-US', { timeZone: 'Pacific/Honolulu', hour: 'numeric', hourCycle: 'h23' }); if (h < 7) m.created_at = new Date(Date.parse(m.created_at) - 13.4 * 36e5).toISOString(); });
  const snap = S.snapshot || {}; if (snap.index) snap.index = snap.index.filter(r => /^[HS](B|R|CR)\d/.test(r.bill_number));
  [...(snap.index || []), ...(S.bills || [])].forEach(r => { for (const k of ['description', 'title', 'public_summary']) if (/\(CD\d+\)/.test(r[k] || '')) r[k] = r[k].replace(/\s*\(CD\d+\)/g, ''); });
  (S.issues || []).forEach(i => { i.outlook = null; });
  Object.values(store.stands).forEach(s => { const i = S.stances.findIndex(x => x.bill_id === s.bill_id && x.legislator_id === s.legislator_id); if (i < 0) S.stances.push(s); else S.stances[i] = s; });      // what was said here before a reload
}
/** the first bill we only monitor that has a lead who works on other bills too and a hearing at least two days off: no letter hangs on it yet */
function undecided() {
  const now = Date.now(), ahead = (S.hearings || []).filter(h => h.status !== 'cancelled' && new Date(h.scheduled_at).getTime() > now + 50 * 36e5).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  for (const h of ahead) { const b = S.bills.find(x => x.id === h.bill_id); if (b && b.position === 'monitor' && !(S.drafts[b.id] || []).length && (S.assignments[b.id] || []).length === 1) return b; } return null;
}
// My Plan (R-443) is shown to two people here, and only when the address asks for them: the admin (?as=NT), and a coordinator who is made up (?as=CC).
// The made-up one is in nobody else's practice day, and the plain practice link keeps the menu it always had.
const PLANNER = { id: '00000000-0000-4000-8000-0000000000cc', full_name: 'Coordinator', initials: 'CC', is_admin: false, can_approve: false, is_reviewer: false, is_active: true, role: null, has_plan: true };
// Whose plans an admin reads in the practice copy: that coordinator and thirteen more, about as many as HIPHI means to have. They are made up, and on no other list of the team.
const PLANNERS = [PLANNER, ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(n => ({ ...PLANNER, id: PLANNER.id.replace(/cc$/, `d${n.toString(16)}`), full_name: `Coordinator ${n}`, initials: `C${n}` }))];
/** ?as= and somebody's initials or first name: whose page it is. Practice only: on the real tracker it is whoever signed in. */
export function practicePerson() {
  const as = DEMO && new URLSearchParams(location.search).get('as'); if (!as) return; const q = as.toLowerCase();
  if ([PLANNER.initials, PLANNER.full_name].some(x => x.toLowerCase() === q) && !S.advocates.some(x => x.id === PLANNER.id)) S.advocates.push({ ...PLANNER });
  const a = S.advocates.find(x => (x.initials || '').toLowerCase() === q) || S.advocates.find(x => String(x.full_name || '').toLowerCase().split(' ')[0] === q); if (!a) return;
  if (a.is_admin) { a.has_plan = true; S.planners = PLANNERS.map(x => ({ ...x })); } S.me = a; if (store.alerts?.[a.id]) Object.assign(a, store.alerts[a.id]); S.follows = new Set(Object.entries(S.followersBy || {}).filter(([, ids]) => ids.includes(a.id)).map(([id]) => id));
}
