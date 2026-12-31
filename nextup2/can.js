// Next Up 2: what waits for a change to the database (R-438). One switch for each thing. On in the practice copy, where nothing leaves the browser;
// on the real tracker only once its migration is applied AND what it saves is connected and tested. Off never means a dead button: the screen shows today's working way instead.
import { DEMO, S } from '../staff6/data.js';
// leads, begin, give, notes, promised and onlyMine are on for the team since 24 Dec 2026 (migrations 213 to 217): tested against the stand-in database (tests/nextup2_connect.py), then each saved, read back
// and put back once on the real tracker with Nate signed in. One of them can be set to DEMO again if it gives trouble: the screen then works as it did before.
// TRY: on at nextup2.html?try=1 only, until it was tried once with a real sign-in. Then the line that uses it becomes true, and TRY goes.
const TRY = DEMO || new URLSearchParams(location.search).get('try') === '1';
export const can = {
  leads: true,      // several people lead one bill (bill_assignments, 213). Off: one lead a bill, taken or handed over whole
  away: TRY,        // "I am away until": a person's open work goes to whom they choose until the day they are back (R-440, away.js; the table team_away, migration 224). Off: no word of it anywhere, and the table is not asked for
  words: DEMO,      // a letter's words are read and changed in here. Off: a large button opens its Google Doc, with the facts beside it
  once: true,       // a press that comes late on the same spot, where something else lies by now, is held once: "Press again for HB 2300" (app.js). Nothing in the database. On for the team since 26 Dec 2026, Nate's yes (R-440). Off: as it was
  begin: true,      // the first of several leads to start testimony has it (testimony_drafts.held_by, 214). Off: it stays with all of them until it is done
  give: true,       // testimony goes to one person (214). What the tracker has no place for goes as before: an ask by its to-do, testimony with no Google Doc yet with its bill. See act.js holds
  fileNext: DEMO,   // who files it is chosen while others still read it. Off: it can be given once it is approved. The tracker keeps one name for a testimony, so one set early would also get what is sent back to fix
  early: DEMO,      // the next committee's letter is begun before there is a hearing. Off: the screen says when it starts
  notes: true,      // a note is corrected at any time by whoever wrote it, and says so, with who of us was in the talk (216). Off: for ten minutes, and the talk was the writer's
  promised: true,   // the day a chair named for the hearing they promised (legislator_notes.promised_on, 217). Off: it stands in the note's words
  askerFinishes: DEMO,   // whoever asked for a change gets the fixed version, and their Approve finishes it, with no second approval on top (Nate, 26 Dec 2026). Off: the tracker keeps no name for who asked; needs sql/06_asker_finishes.sql (R-440, a draft) and the app's part of it
  recall: DEMO,     // a letter sent back can be taken back. Off: the writer was told at once, and the line says so
  onlyMine: true,   // "only bills I lead" for alerts (advocates.alerts_for, 215)
  reviewersStandIn: true,   // the approver's own testimony goes to the second approvers from the start (R-439; on the real tracker since 24 Dec 2026, migration 212, Nate's yes). Off: to an admin, until six hours before the deadline
  oneApproval: TRY,    // late testimony needs one approval (R-440, Nate 24 Dec 2026: "Yes, one is enough", "Yes, 6 hours"; the database does it since that evening, migration 219). Off: two approvals for the first testimony on a bill, always, and no word of this anywhere
  plan: true,       // My Plan, a coordinator's own plan for the month (R-443; on the real tracker since 24 Dec 2026, Nate's yes). Off: no link in the menu, and #plan opens Next Up
  positions: DEMO,  // whoever may approve publishes a changed position from here, or sends it back (R-438; needs sql/04_publish_position.sql, held, and one try on the real tracker). Off: no word of it anywhere
  starts: true,     // how many testimonies and emails people start on the public page, and how many they send (R-414; act_starts_weekly, 208; on the real tracker since 24 Dec 2026, Nate's yes). Off: no row under More
  planDates: true,  // dates on the picks in My Plan, the month as a calendar, and Week beside the hearings (R-443; plan_dates, 223; on the real tracker since 25 Dec 2026, Nate's yes). Off: neither its file nor its table is asked for
  signups: DEMO,    // the people a coordinator signed up, in My Plan (R-443; needs its table, and what a lawyer says of the card). Off: no word of it
  planFront: DEMO,  // the front page says what of My Plan waits for a coordinator: people, a date of today, a month with nothing in it (R-443). Off: not asked, and "You are on top of it" as always
  theirPlans: DEMO, // an admin reads the coordinators' plans (R-443). Off: nothing under More, and no word of it on the coordinator's own page
};
/** From how many hours before the Capitol's deadline one approval is enough, and after it. Nate chose 6 on 24 Dec 2026; this is the one place for it here. The database's own is one_approval_hours in app_settings, key testimony: the two must say the same. */
export const ONE_APPROVAL_HOURS = 6;
/** who has a page of their own under My Plan: people marked as coordinators (advocates.has_plan, set by an admin with team_set_plan), and nobody else, admins included: the
 *  database saves only a marked person's picks. In the practice copy, the two that practice.js marks. */
export const hasPlan = () => can.plan && !!S.me && S.me.has_plan === true;
/** whose plans the person here may read: an admin reads the coordinators', as the database allows. Nobody, for everybody else. An admin who tries My Plan is not on the list. In the practice copy,
 *  the made-up people of practice.js. */
export const planners = () => !can.plan || !can.theirPlans || !S.me?.is_admin ? [] : DEMO ? S.planners || [] : S.advocates.filter(a => a.has_plan === true && a.is_active !== false && !a.is_admin);
