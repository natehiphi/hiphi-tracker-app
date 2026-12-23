// Next Up: the practice copy only. Its snapshot is last session's real bills on a March Monday; three things the page has to be able to show are not in it, so they are
// made here, in this tab's memory, as the practice day starts. The database and demo/snapshot.json are not touched, and nothing here runs on the real tracker.
//   two bills nobody leads (the same two, and the same mark, as staff8/practice.js, because the two share one practice store in a tab)
//   one bill with a hearing this week and no position yet
import { S, DEMO, practiceKept } from '../staff6/data.js';
const MARK = 'hiphi8_practice_nolead', MARK2 = 'nextup_practice_open', NOLEAD = ['HB2444', 'SB3125'], has = k => { try { return sessionStorage.getItem(k) === '1'; } catch { return false; } }, set = k => { try { sessionStorage.setItem(k, '1'); } catch { /* every load is a fresh day */ } };
export function practiceDay() {
  if (!DEMO) return; asOf(); const find = n => S.bills.find(b => b.bill_number === n);
  if (!(practiceKept() && has(MARK))) { NOLEAD.map(find).filter(b => b && (S.assignments[b.id] || []).length === 1 && !(S.drafts[b.id] || []).length).forEach(b => { S.assignments[b.id] = []; }); set(MARK); }
  if (!(practiceKept() && has(MARK2))) { const b = undecided(); if (b) { b.position = null; } set(MARK2); }
}
/** The snapshot was taken after the session, so a few of its rows know what came later: the Governor's messages (which bills became law), and the mark of a last version, (CD1), on a summary. In March nobody knew. */
function asOf() {
  const snap = S.snapshot || {}; if (snap.index) snap.index = snap.index.filter(r => /^[HS](B|R|CR)\d/.test(r.bill_number));
  [...(snap.index || []), ...(S.bills || [])].forEach(r => { for (const k of ['description', 'title', 'public_summary']) if (/\(CD\d+\)/.test(r[k] || '')) r[k] = r[k].replace(/\s*\(CD\d+\)/g, ''); });
  (S.issues || []).forEach(i => { i.outlook = null; });
}
/** the first bill we only monitor that has a lead who works on other bills too and a hearing at least two days off: no letter hangs on it yet */
function undecided() {
  const now = Date.now(), ahead = (S.hearings || []).filter(h => h.status !== 'cancelled' && new Date(h.scheduled_at).getTime() > now + 50 * 36e5).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  for (const h of ahead) { const b = S.bills.find(x => x.id === h.bill_id); if (b && b.position === 'monitor' && !(S.drafts[b.id] || []).length && (S.assignments[b.id] || []).length === 1) return b; } return null;
}
/** ?as=KR or ?as=Kris: whose page it is. Practice only: on the real tracker it is whoever signed in. */
export function practicePerson() {
  const as = DEMO && new URLSearchParams(location.search).get('as'); if (!as) return; const q = as.toLowerCase(), a = S.advocates.find(x => (x.initials || '').toLowerCase() === q) || S.advocates.find(x => String(x.full_name || '').toLowerCase().split(' ')[0] === q); if (!a) return;
  S.me = a; S.follows = new Set(Object.entries(S.followersBy || {}).filter(([, ids]) => ids.includes(a.id)).map(([id]) => id));
}
