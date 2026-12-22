// staff8 · switches.js (R-434): one switch for each change the improvement loop tries. The live app and the practice copy are the same
// files, so a change that is only being tried has to be off live; Nate's Keep turns it on for the team.
//   'try'   on in the practice copy, off on the real database (a new change always starts here)
//   'keep'  Nate said Keep: on everywhere. The old code can go the next time that file is worked on.
// Undo takes the line and its code out. ?demo=1&off=<id> (or off=all) shows the practice copy without it: the "before" on Nate's page.
// In code: if (on('id')) ... ; in CSS: html[data-on~="id"] ...
import { DEMO } from '../staff6/data.js';

export const SWITCHES = {
  'phone-find': 'keep',  // the search box at the top of Bills on a phone (21 Dec 2026, task T11): it was only inside More
  'hearing-chair': 'try',  // the committee's chair, phone and email in the open on a hearing's page and under Where it stands on a bill's (21 Dec 2026, task T16): it was only inside a hearing's Background
};

/** isOn(state, demo, off, id): the whole rule, with nothing read from the page, so the test can ask about the live app too */
export const isOn = (state, demo, off, id) => state === 'keep' ? !(demo && (off.includes(id) || off.includes('all'))) : state === 'try' && demo && !off.includes(id) && !off.includes('all');
const OFF = DEMO ? (new URLSearchParams(location.search).get('off') || '').split(',') : [];
export const on = id => isOn(Object.hasOwn(SWITCHES, id) ? SWITCHES[id] : '', DEMO, OFF, id);
document.documentElement.dataset.on = Object.keys(SWITCHES).filter(on).join(' ');
