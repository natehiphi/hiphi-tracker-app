// staff8's practice copy only (R-431 review STRUCT-5). In the practice snapshot every bill HIPHI takes a side on has a lead, so Team's main
// path (No lead yet, Take it, Give to…, the issue's lead offered first) could not be tried before January. Here two bills are made bills
// nobody leads, in this page's memory, as the practice day starts. The database and demo/snapshot.json are not touched, and staff7's
// practice copy still shows 0 under No lead yet (unless this tab opened staff8 first: the two apps keep one practice store per tab).
import { S, DEMO, practiceKept } from '../staff6/data.js';
import { t6Fresh } from '../staff6/today.js';
import { isNoLead } from '../staff7/team_data.js';
import { weekBounds } from '../staff7/steps.js';

const MARK = 'hiphi8_practice_nolead';   // this tab's practice day has had its two bills made lead-less (a reload or a person switch keeps what was done with them since)
// The two, by bill number: the first two in the practice snapshot (checked 8 Dec) that are tracked, take a side other than Monitor, have
// exactly one lead, and leave nothing on that lead's Home or the Calendar: no letter or draft, no hearing from the practice week on, no
// testimony or hearing-ask step, no chair ask, no lead change waiting for a look. Nate leads both bills' issues, so Give to… offers him first.
const PICK = ['HB2444', 'SB3125'];
let done = null;

/** practiceNoLead(): called once by frame.js's boot, after the practice data has loaded and before the first page draws; a second call
 *  changes nothing and returns the same list. The same two bills whoever is signed in. Each is checked again here (one lead today, no
 *  letter, no hearing from this week on, no waiting lead change, and staff7's own rule isNoLead counting it once its lead is taken off);
 *  one that no longer fits is left as it is. Returns the numbers changed. */
export function practiceNoLead() {
  if (done) return done;
  done = [];
  if (!DEMO || !Array.isArray(S.bills) || !S.assignments) return done;
  let marked = false; try { marked = sessionStorage.getItem(MARK) === '1'; } catch { /* a blocked store: every load is a fresh practice day */ }
  if (practiceKept() && marked) return done;   // the kept store already has them, as they were left
  const [weekStart] = weekBounds(), looked = new Set((S.leadChanges || []).map(r => r.bill_id));
  const fits = b => {
    const was = S.assignments[b.id] || [];
    if (!PICK.includes(b.bill_number) || was.length !== 1 || isNoLead(b) || (S.drafts?.[b.id] || []).length || looked.has(b.id)) return false;
    if ((S.hearings || []).some(h => h.bill_id === b.id && h.status !== 'cancelled' && new Date(h.scheduled_at).getTime() >= weekStart)) return false;
    S.assignments[b.id] = []; const none = isNoLead(b); S.assignments[b.id] = was; return none;
  };
  const two = S.bills.filter(fits);
  for (const b of two) S.assignments[b.id] = [];
  if (two.length) t6Fresh();   // nothing worked out before this still counts the old lead
  try { sessionStorage.setItem(MARK, '1'); } catch { /* as above */ }
  return (done = two.map(b => b.bill_number));
}
