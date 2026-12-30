// Next Up 2: what Nate said yes to on 25 Dec 2026 (R-438), a switch for each. All four are on for the team since 26 Dec 2026 (R-440), on Nate's yes that morning,
// after each was read for the real tracker and tried against the stand-in database (tests/nextup2_connect.py). It stands beside can.js because can.js is about changes
// to the database, and none of these needs one. To take one away again, write false (or DEMO, imported from ../staff6/data.js, to keep it in the practice copy).
export const soon = {
  path: true,      // a bill's way through the session as one line: on its page, in its panel and in the lists of Bills
  order: true,     // a bill's page in the order the work needs it: while a hearing is posted, testimony and talking points stand right under the job
  since: true,     // what happened to your bills since your last visit, on Next Up. What was seen is kept on the device
  hearing: true,   // a page for the hearing itself, with a place for what was heard. It is saved as a message on the bill
};
