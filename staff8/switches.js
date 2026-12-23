// staff8 · switches.js (R-434): one switch for each change the improvement loop tries. The live app and the practice copy are the same
// files, so a change that is only being tried has to be off live; Nate's Keep turns it on for the team.
//   'try'   on in the practice copy, off on the real database (a new change always starts here)
//   'keep'  Nate said Keep: on everywhere. The old code can go the next time that file is worked on.
// Undo takes the line and its code out. ?demo=1&off=<id> (or off=all) shows the practice copy without it: the "before" on Nate's page.
// In code: if (on('id')) ... ; in CSS: html[data-on~="id"] ...
import { DEMO } from '../staff6/data.js';

export const SWITCHES = {
  'phone-find': 'keep',  // the search box at the top of Bills on a phone (21 Dec 2026, task T11): it was only inside More
  'hearing-chair': 'keep',  // the committee's chair, phone and email in the open on a hearing's page and under Where it stands on a bill's (21 Dec 2026, task T16): it was only inside a hearing's Background
  'team-first': 'try',  // Team lists the step whose time runs out first on top, and Home's team line opens the late steps and the bills with no lead apart (21 Dec 2026, tasks T20 and T10)
  'week-list': 'try',  // a phone's Calendar shows the whole week as one list, the day strip jumping to a day (21 Dec 2026, task T06): it showed one day at a time
  'log-talk': 'try',  // "Log a talk" beside the committee chair on a bill's page, opening the form on the chair's page with the bill chosen (21 Dec 2026, task T15)
  'sort-watch': 'try',  // "Only watch it" in Sort new bills: one press for Monitor, with no issue needed (22 Dec 2026, task T13)
  'word-dates': 'try',  // this year's date beside a Capitol word that is a deadline, and Search finds the Capitol's words (22 Dec 2026, task T18)
  'ask-by': 'try',  // Home's line about a bill at risk says the day to ask by and the day it stops apart (22 Dec 2026, task T08): it said the bill stops at the ask-by time
  'earlier-letters': 'try',  // Our testimony on a bill also lists the letters HIPHI filed on its companion and on the other bills in its issue, to borrow from (22 Dec 2026, task T12): nothing in staff8 led to them
  'alerts-few': 'try',  // "Only testimony deadlines" in My alerts, Choose for each kind: one press instead of unticking each other kind (22 Dec 2026, task T17)
};

/** isOn(state, demo, off, id): the whole rule, with nothing read from the page, so the test can ask about the live app too */
export const isOn = (state, demo, off, id) => state === 'keep' ? !(demo && (off.includes(id) || off.includes('all'))) : state === 'try' && demo && !off.includes(id) && !off.includes('all');
const OFF = DEMO ? (new URLSearchParams(location.search).get('off') || '').split(',') : [];
export const on = id => isOn(Object.hasOwn(SWITCHES, id) ? SWITCHES[id] : '', DEMO, OFF, id);
document.documentElement.dataset.on = Object.keys(SWITCHES).filter(on).join(' ');
