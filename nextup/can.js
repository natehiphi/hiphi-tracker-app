// Next Up: what waits for a change to the database (R-438). One switch for each thing. On in the practice copy, where nothing leaves the browser;
// on the real tracker only once its migration is applied AND what it saves is connected and tested. Off never means a dead button: the screen shows today's working way instead.
import { DEMO, S } from '../staff6/data.js';
// TRY: connected on 24 Dec 2026 to migrations 213 to 217 and tested against the stand-in database (tests/nextup_connect.py), but not yet tried once with a real sign-in. Until then the real
// tracker works as before, and nextup.html?try=1 is the same tracker with these on. After the try each becomes true, and TRY goes.
const TRY = DEMO || new URLSearchParams(location.search).get('try') === '1';
export const can = {
  leads: TRY,       // several people lead one bill (bill_assignments, 213). Off: one lead a bill, taken or handed over whole
  words: DEMO,      // a letter's words are read and changed in here. Off: a large button opens its Google Doc, with the facts beside it
  begin: TRY,       // the first of several leads to start testimony has it (testimony_drafts.held_by, 214). Off: it stays with all of them until it is done
  give: TRY,        // testimony goes to one person (214). What the tracker has no place for goes as before: an ask by its to-do, testimony with no Google Doc yet with its bill. See act.js holds
  fileNext: DEMO,   // who files it is chosen while others still read it. Off: it can be given once it is approved. The tracker keeps one name for a testimony, so one set early would also get what is sent back to fix
  early: DEMO,      // the next committee's letter is begun before there is a hearing. Off: the screen says when it starts
  notes: TRY,       // a note is corrected at any time by whoever wrote it, and says so, with who of us was in the talk (216). Off: for ten minutes, and the talk was the writer's
  promised: TRY,    // the day a chair named for the hearing they promised (legislator_notes.promised_on, 217). Off: it stands in the note's words
  recall: DEMO,     // a letter sent back can be taken back. Off: the writer was told at once, and the line says so
  onlyMine: TRY,    // "only bills I lead" for alerts (advocates.alerts_for, 215)
  reviewersStandIn: true,   // the approver's own testimony goes to the second lookers from the start (R-439; on the real tracker since 24 Dec 2026, migration 212, Nate's yes). Off: to an admin, until six hours before the deadline
  oneApproval: DEMO,   // late testimony needs one approval (R-440, Nate 24 Dec 2026: "Yes, one is enough"). Needs change 1 of the backend's docs/requests/R-440/sql/README.md applied, and one try on the real tracker. Off: two approvals for the first testimony on a bill, always, and no word of this anywhere
  plan: true,       // My Plan, a coordinator's own plan for the month (R-443; on the real tracker since 24 Dec 2026, Nate's yes). Off: no link in the menu, and #plan opens Next Up
  positions: DEMO,  // whoever may approve publishes a changed position from here, or sends it back (R-438; needs sql/04_publish_position.sql, held, and one try on the real tracker). Off: no word of it anywhere
  starts: DEMO,     // how many testimonies and emails people start on the public page, and how many they send (R-414; act_starts_weekly, 208, is on the real tracker). Off: no row under More
  planDates: DEMO,  // dates on the picks in My Plan, the month as a calendar, and Week beside the hearings (R-443; needs the table plan_dates). Off: neither its file nor its table is asked for
  signups: DEMO,    // the people a coordinator signed up, in My Plan (R-443; needs its table, and what a lawyer says of the card). Off: no word of it
  theirPlans: DEMO, // an admin reads the coordinators' plans (R-443). Off: nothing under More, and no word of it on the coordinator's own page
};
/** From how many hours before the Capitol's deadline one approval is enough, and after it. Nate has not chosen the number yet; this is the one place for it here. The database's own is one_approval_hours in app_settings, key testimony: the two must say the same. */
export const ONE_APPROVAL_HOURS = 6;
/** who has a page of their own under My Plan: people marked as coordinators (advocates.has_plan, set by an admin with team_set_plan), and nobody else, admins included: the
 *  database saves only a marked person's picks. In the practice copy, the two that practice.js marks. */
export const hasPlan = () => can.plan && !!S.me && S.me.has_plan === true;
/** whose plans the person here may read: an admin reads the coordinators', as the database allows. Nobody, for everybody else. An admin who tries My Plan is not on the list. In the practice copy,
 *  the made-up people of practice.js. */
export const planners = () => !can.plan || !can.theirPlans || !S.me?.is_admin ? [] : DEMO ? S.planners || [] : S.advocates.filter(a => a.has_plan === true && a.is_active !== false && !a.is_admin);
