// staff8 · Help (R-431; staff7's R-398 piece 12), read-only. Nate's picks for Help (21 Nov): "How-tos by task, Where things are, Who to ask,
// Capitol words moved into Help".
//   #/help            the how-to guides, then Where things are and the Capitol's words, then who to ask
//   #/help/<guide>    one guide: what it is for, the steps with each button named as staff8 spells it, and a way to the place itself
//   #/help/where      each place staff8 has, what it is for and how to reach it (the R-431 route table), each one a link to the place
//   #/help/words      the Capitol's words in plain language (staff7/capitol_words.js, headed with the app's own names from staff7/words.js as
//                     staff7/more_words.js does), with a box that narrows the list as you type and marks what matched (?q= fills the box)
// The guides are rewritten from staff7/help_guides.js for staff8's places and button words (R-431, 8 Dec). Each person sees the guides and the
// places they can use: Approve testimony for approvers and second-look reviewers, Sort new bills for people who sort, Look over lead changes for admins (Nate, 16 Nov,
// on the More list: "Only what they can use"). Kept word for word (R-409 pick 11): "A person's first testimony also gets a Second look." and
// each person files with their own Capitol account. Nothing here writes, and nothing links to staff7.
import { S, DEADLINES, SESSION_YEAR } from '../staff6/data.js';
import { WORDS, dateWords } from '../staff7/words.js';
import { norm as plain } from '../staff7/find.js';   // search's own reading of what was typed
import { on } from './switches.js';
import { CAPITOL_WORDS } from '../staff7/capitol_words.js';
import { sorts } from '../staff7/sort_data.js';
import { esc, btn, ic, backBar, row } from './parts.js';
import { STAGES } from './letter_stages.js';   // the letter page's stepper names its stages from these: the guide says the same (R-431 re-score L8)

// ---- the guides ----
// **bold** marks a button, a step or a place exactly as staff8 spells it. Plain words, no outside links. who: shown on Help only to them.
// R-431 fix round (WALKF-4): the lawmaker guide names the short way (the search box, which finds lawmakers) beside More, then Lawmakers, and
// the stance button's two words (Set while nothing is known, Change once it is: lawmaker_page.js); the sort guide names all four boxes. Words
// for places other fixers were changing at the same time (Sort's docked buttons, public mode's strip) say only what stays true either way.
const GUIDES = {
  testimony: { title: 'Write and file testimony', icon: 'pen-line', line: 'From Start writing to I filed it.',
    need: 'You need this when a bill you lead has a hearing and HIPHI will testify.', go: ['Go to Home', '#/', 'house'], steps: [
      `On **Home**, open the card **Write testimony** for the bill. The letter’s page shows where it stands: ${STAGES.join(', ')}.`,
      'Press **Start writing**. It makes the letter’s Google Doc from HIPHI’s template. Write it there and make it yours, then come back.',
      'Press **Send for approval**. An approver gets the step **Approve testimony**. A person’s first testimony also gets a **Second look**. While it waits for its first approval, **Take it back** lets you change it.',
      'If it comes back **Sent back**, read the note, change the Doc and press **Resubmit**.',
      'Once it is approved you get **File testimony**. Press **Download the PDF**, then **Open capitol.hawaii.gov**, sign in with your own Capitol account and file it there.',
      'Come back and press **I filed it**. **Undo** is there for 10 seconds.',
      'If the bill’s position changed after approval, **Check your testimony** comes before filing. After a hearing, **Did we file?** asks whether it was filed.'] },
  approve: { title: 'Approve testimony', icon: 'badge-check', line: 'Read the letter, then Approve or Send back.', who: approves,
    need: 'You need this when a teammate’s testimony waits for your approval.', go: ['Go to Home', '#/', 'house'], steps: [
      'On **Home**, open the card **Approve testimony**, or **Second look** for a person’s first testimony on a bill.',
      'Open the letter’s Google Doc from its page and read it. The bill’s position and the times it is due are beside it.',
      'Press **Approve**. It goes on to be filed, or to its **Second look** first.',
      'If it needs changes, press **Send back**, write what to change, then **Send back with this note**. The writer gets **Resubmit testimony**.',
      'Changed your mind? **Undo** is there for 10 seconds.'] },
  sort: { title: 'Sort new bills', icon: 'inbox', line: 'Track a bill, or say it is not for us.', who: sorts,
    need: 'You need this when new bills arrive and someone decides which ones the team tracks.', go: ['Open Sort new bills', '#/sort', 'inbox'], steps: [
      'Open **More**, then **Sort new bills**. When new bills wait, **Bills** and **Home** also say how many, with a link to them.',
      'The bills come one at a time. Read what the bill does and where it was sent.',
      'To keep it, check the **Position**, **Issue** (or **No issue yet**), **Coalition** and **Lead**. Suggested choices are filled in for you. Then press **Track**.',
      'Press **Not for us** if it is not the team’s work, or **Skip for now** if you cannot tell yet. Skip for now saves nothing.',
      'Each choice has **Undo** for 10 seconds. When none are left, the page says so.'] },
  ask: { title: 'Ask for a hearing', icon: 'mail', line: 'Write to the chair, then follow up.',
    need: 'You need this when a bill we track has no hearing yet and its deadline is coming.', go: ['Go to Home', '#/', 'house'], steps: [
      'On **Home**, open the card **Ask for a hearing**. It names the bill, the committee and its chair, and by when to ask.',
      'Read the email to the chair. It is written for you; change it if you like.',
      'Press **Open in my mail app**, or **Copy** and paste it into your own mail, and send it. Then press **Yes, sent**. If you sent it earlier, press **I already sent it**.',
      'When the chair answers, press **The chair replied** and pick **Will schedule**, **Said no** or **No answer yet**.',
      'No answer? **Follow up with the chair** comes next, and you can **Ask the vice chair**. If the chair said no, **Decide what next**: **Ask partners and the public**, or **Leave it for now**.',
      'Someone else should ask? Press **Give this ask to someone else**.'] },
  lead: { title: 'Lead a bill, or hand it on', icon: 'user-check', line: 'Take a bill nobody leads, give it to a teammate, or change its position.',
    need: 'You need this when a bill has no lead, or its lead or position should change.', go: ['Open Team', '#/team', 'users'], steps: [
      'Open **More**, then **Team**. It shows teammates’ steps that are late or due within a day, and bills with a position that nobody leads.',
      'Pick a bill nobody leads and press **Take it**, or **Give to** to hand it to a teammate. The issue’s lead is offered first.',
      'To give or take several bills at once, open **Many at once** on Team.',
      'On a bill’s own page, press **Change position or lead**, pick the new one and save. The page shows it at once.',
      'An admin looks each lead change over. If a position changes after a letter was approved, its writer gets **Check your testimony**.',
      'Every change has **Undo** for 10 seconds.'] },
  legislator: { title: 'Talk with a lawmaker', icon: 'landmark', line: 'Find them, log a talk, and note where they stand.',
    need: 'You need this when you speak or write to a lawmaker and want the team to know what was said.', go: ['Open Lawmakers', '#/lawmakers', 'landmark'], steps: [
      'Type their name in the search box (on a phone, it is at the top of **More**), or open **More**, then **Lawmakers**, and find them by name or district. How to reach them is at the top of their page.',
      'After you talk, press **Log a talk** and write what was said. Pick the bill if it was about one.',
      'Their page shows our bills they chair or sit on, and where they stand on each. When they tell you, press **Set** beside the bill (**Change** once it is known).',
      '**Committees**, also in More, lists each committee and its members.'] },
  public: { title: 'Change what the public sees', icon: 'globe', line: 'A bill’s nickname, summary, talking points and the ask.',
    need: 'You need this when the public site should say something new about a bill, or stop saying it.', go: ['Open Public words', '#/public', 'globe'], steps: [
      'Open **More**, then **Public words**, and pick the bill. On a bill’s own page, **Change it in public mode** opens the same place.',
      'Public mode looks different on purpose: a change made there reaches the public site. Its way back to the tracker is always at the top.',
      'Write the nickname, a one-sentence summary a neighbor would understand, and the talking points. People send these in their own name, so keep them true.',
      'A bill shows on the public site only with a summary, a nickname and three talking points. An ask shows through the day you set, then comes down by itself.',
      'An admin’s change goes live at once. Anyone else’s waits for an admin to approve it, and the public keeps the earlier words meanwhile.',
      'Taking HIPHI’s words or the ask down happens at once, with **Undo**.'] },
  alerts: { title: 'Set your alerts', icon: 'bell', line: 'Where alerts reach you, and when.',
    need: 'You need this once, and again if you change how you like to be reached.', go: ['Open My alerts', '#/alerts', 'bell'], steps: [
      'Press your initials at the top right, then **My alerts**. On a phone, open **More**, then **My alerts**.',
      'Under **Where should alerts reach you?** pick **Slack**, **Email** or **Both**. It saves as soon as you pick, with **Undo**.',
      'Press **Send me a test message** to check it arrives. If it does not, message Nate in Slack.',
      'To pick a place for each kind of alert, open **Choose for each kind** and tick **Slack** or **Email** on each row.',
      'If you lead bills, open **When deadline alerts arrive**. Switch each alert on or off and set its time. **Use the team’s times** puts them back.'] },
};
const ORDER = ['testimony', 'approve', 'ask', 'sort', 'lead', 'legislator', 'public', 'alerts'];   // the main jobs first
const ALIAS = { lawmaker: 'legislator' };   // staff7's address for the lawmaker guide is #/more/help/legislator (frame placeOf: #/help/legislator)
const mine = (me, g) => !g.who || g.who(me);
// who approves testimony: an admin, an approver, or a second-look reviewer (their step is Second look; the guide covers both)
function approves(me) { return !!(me && (me.is_admin || me.can_approve || me.is_reviewer)); }

// ---- where things are: the R-431 route table, one line per place, each a link to it ----
const DOORS = [
  ['Home', '#/', 'house', 'What needs you today, then your other steps, what waits on others, and suggested steps.'],
  ['Calendar', '#/calendar', 'calendar', 'Hearings, testimony times and deadlines: the week on a laptop, a day at a time on a phone.'],
  ['Bills', '#/bills', 'scroll-text', 'The bills you lead, the top priority ones and every bill the team tracks. Each bill has its own page.'],
  ['Issues', '#/issues', 'layers', 'Your issues and how their bills stand. Start a new issue here.'],
  ['More', '#/more', 'ellipsis', 'Every other place, one line each. On a phone, search is at its top.'],
];
const INSIDE = [
  ['Team', '#/team', 'users', 'Teammates’ late steps and bills nobody leads: take one, or give it to someone. Many at once is here too.'],
  ['Look over lead changes', '#/team/changes', 'user-check', 'Approve or put back the lead changes teammates made. Admins only.', me => !!me?.is_admin],
  ['Sort new bills', '#/sort', 'inbox', 'New bills one at a time: track one, or say it is not for us. Also on Bills.', me => sorts(me)],
  ['Public words', '#/public', 'globe', 'What the public site says about each bill and issue, changed in its own public mode.'],
  ['Lawmakers', '#/lawmakers', 'landmark', 'How to reach each lawmaker, our bills with them, and the team’s notes.'],
  ['Committees', '#/committees', 'users-round', 'Each committee and its members.'],
  ['My alerts', '#/alerts', 'bell', 'Where alerts reach you, and when. Also under your initials.'],
  ['Help', '#/help', 'circle-help', 'These guides, this list and the Capitol’s words. Also under your initials.'],
];
const WAYS = [
  ['Search', 'The box at the top on a laptop finds a bill, an issue or a person; press / to jump to it. On a phone it is at the top of More.'],
  ['Your initials', 'At the top right on a laptop. They open My alerts and Help.'],
  ['Back and Close', 'Every page you open has Back to where you came from at the top left, and a Close X at the top right.'],
  ['Undo', 'After a change, Undo shows at the foot of the screen for 10 seconds.'],
];

// ---- the Capitol's words (the app's own name first, as staff7/more_words.js lines 9-11 head them) ----
const APP = { 'Three-committee deadline': WORDS.first_triple?.name, Lateral: WORDS.first_lateral?.name, Decking: WORDS.first_decking?.name, Crossover: WORDS.first_crossover?.name,
  'Cross back': WORDS.second_crossover?.name, Conference: WORDS.conference?.name, 'Sine die': WORDS.governor?.name };
const ENTRIES = CAPITOL_WORDS.map(([cap, says]) => ({ app: APP[cap] || '', cap, says }));
const norm = s => String(s).toLowerCase();

// ---- this year's date beside a word that is a deadline (R-434 'word-dates') ----
// Read from the calendar the app holds, at draw time (the live one replaces the fallback after load). No row there, no date.
const BOTH = { 'Three-committee deadline': ['first_triple', 'second_triple'], Lateral: ['first_lateral', 'second_lateral'], Decking: ['first_decking', 'second_decking'] };
const ONE = { Crossover: 'first_crossover', 'Cross back': 'second_crossover', 'Sine die': 'governor' };
const dayOf = k => { const d = DEADLINES[k]?.[0]?.[1]; return d ? dateWords(d) : ''; };
const hstYear = () => +new Date().toLocaleDateString('en-US', { timeZone: 'Pacific/Honolulu', year: 'numeric' });
// -> [[date, what it is the date for]], the second half '' where the word has just the one
function datesOf(cap) {
  if (cap === 'Conference' || cap === 'Fiscal') {   // two rows of one bucket, told apart by their labels
    const rows = (DEADLINES.conference || []).filter(([label]) => cap === 'Conference' ? label === 'Final decking' || label === 'Fiscal' : label === 'Fiscal');
    return rows.map(([label, d]) => [dateWords(d), cap === 'Conference' ? `for ${label}` : '']);
  }
  if (ONE[cap]) return dayOf(ONE[cap]) ? [[dayOf(ONE[cap]), '']] : [];
  if (!BOTH[cap]) return [];
  const [a, b] = BOTH[cap].map(dayOf), out = [];
  // the Senate can have its own first-committee day (first_triple_senate): one date alone would be wrong for half the bills
  const senate = cap === 'Three-committee deadline' ? dayOf('first_triple_senate') : '';
  if (a && senate && senate !== a) out.push([a, '(House)'], [senate, '(Senate) in the first chamber']);
  else if (a) out.push([a, 'in the first chamber']);
  if (b) out.push([b, a ? 'in the second' : 'in the second chamber']);
  return out;
}
const yearLead = () => +SESSION_YEAR === hstYear() ? 'This year' : `In ${SESSION_YEAR}`;
function dateLine(cap) {
  const d = on('word-dates') ? datesOf(cap) : []; if (!d.length) return '';
  const words = d.map(([day, of]) => of ? `${day} ${of}` : day);
  // "(House)" and "(Senate)" are one first chamber, so they join with "and"
  return `${yearLead()}: ${words.join(', ').replace('(House), ', '(House) and ')}`;
}
/** wordHits(typed): for Search. The words whose app name or Capitol name starts with what was typed (3 letters or more; never the meanings),
 *  each with a title and one line: the date first, if it has one, then the meaning. */
export function wordHits(typed) {
  const t = plain(typed); if (t.length < 3) return [];
  return ENTRIES.flatMap(e => {
    const title = [e.cap, e.app].find(n => n && plain(n).startsWith(t)); if (!title) return [];
    const days = datesOf(e.cap).map(x => x[0]).join(' and '), year = `${yearLead()}: `;   // named as on the words' page: a bare date could be read as the next one
    return [{ title, cap: e.cap, line: days ? `${year}${days} · ${e.says}` : e.says }];
  });
}

// the entries a typed phrase leaves: it must be in the app's name, the Capitol's word or the meaning
const matches = q => { const t = norm(q).trim(); return t ? ENTRIES.filter(e => [e.app, e.cap, e.says].some(x => norm(x).includes(t))) : ENTRIES; };
// the text with each match wrapped in <mark>, everything else escaped (staff7/more_words.js lit)
const lit = (s, q) => {
  const t = norm(q).trim(); if (!t) return esc(s);
  let out = '', i = 0; const low = norm(s);
  for (;;) { const k = low.indexOf(t, i); if (k < 0) break; out += esc(s.slice(i, k)) + `<mark>${esc(s.slice(k, k + t.length))}</mark>`; i = k + t.length; }
  return out + esc(s.slice(i));
};
const when = cap => { const l = dateLine(cap); return l ? `<p class="help-wd">${esc(l)}</p>` : ''; };
const entry = (e, q) => `<li class="help-w"><h2 class="help-wh">${e.app ? `${lit(e.app, q)} <span class="help-wc">(Capitol: ${lit(e.cap, q)})</span>` : lit(e.cap, q)}</h2><p>${lit(e.says, q)}</p>${when(e.cap)}</li>`;
const countWords = n => `${n} of ${ENTRIES.length} words`;

// ---- drawing ----
const bold = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const item = (href, title, line, icon) => `<li>${row({ href, title, sub: esc(line), icon, right: ic('chevron-right') })}</li>`;
const ask = () => `<section class="help-ask" aria-labelledby="hpAsk"><h2 class="help-h sm" id="hpAsk">Who to ask</h2><p>Still stuck? Message Nate in Slack.</p></section>`;
const shell = (ctx, cls, inner) => `<div class="wrap reading help-page ${cls}">${backBar(ctx)}${inner}</div>`;

function home(me, ctx) {
  const how = ORDER.filter(k => mine(me, GUIDES[k])).map(k => item(`#/help/${k}`, GUIDES[k].title, GUIDES[k].line, GUIDES[k].icon)).join('');
  return shell(ctx, 'help-home', `<h1 class="page-h">Help</h1><p class="lede">How to do the main jobs, where things are, and what the Capitol’s words mean.</p>`
    + `<section class="help-sec" aria-labelledby="hpHow"><h2 class="help-h" id="hpHow">How to</h2><ul class="help-list" role="list">${how}</ul></section>`
    + `<section class="help-sec" aria-labelledby="hpFind"><h2 class="help-h" id="hpFind">Find your way</h2><ul class="help-list" role="list">`
    + `${item('#/help/where', 'Where things are', 'Each place in the tracker, what it is for, and how to reach it.', 'compass')}`
    + `${item('#/help/words', 'Capitol words', 'Crossover, decking, sine die and the rest, in plain language.', 'book-open')}</ul></section>${ask()}`);
}
function guide(g, ctx) {
  const [label, href, icon] = g.go;
  return shell(ctx, 'help-guide', `<p class="kick">How to</p><h1 class="page-h">${esc(g.title)}</h1><p class="lede">${esc(g.need)}</p>`
    + `<ol class="help-steps">${g.steps.map((s, i) => `<li><span class="help-n" aria-hidden="true">${i + 1}</span><span class="help-t">${bold(s)}</span></li>`).join('')}</ol>`
    + `<p class="help-go">${btn({ label, kind: 'quiet', href, icon })}</p>${ask()}`);
}
function where(me, ctx) {
  const list = rows => `<ul class="help-list" role="list">${rows.filter(r => !r[4] || r[4](me)).map(([t, h, i, w]) => item(h, t, w, i)).join('')}</ul>`;
  return shell(ctx, 'help-where', `<h1 class="page-h">Where things are</h1><p class="lede">Each place in the tracker, what it is for, and how to reach it.</p>`
    + `<section class="help-sec" aria-labelledby="hpDoors"><h2 class="help-h" id="hpDoors">The five doors</h2><p class="help-intro">Along the top on a laptop, and along the bottom on a phone.</p>${list(DOORS)}</section>`
    + `<section class="help-sec" aria-labelledby="hpMore"><h2 class="help-h" id="hpMore">Inside More</h2><p class="help-intro">Open More, then the place.</p>${list(INSIDE)}</section>`
    + `<section class="help-sec" aria-labelledby="hpWays"><h2 class="help-h" id="hpWays">Getting around</h2><dl class="help-ways">${WAYS.map(([t, w]) => `<div><dt>${esc(t)}</dt><dd>${esc(w)}</dd></div>`).join('')}</dl></section>${ask()}`);
}
function wordsPage(rt, ctx) {
  const q = rt.q.get('q') || '', hit = matches(q);
  const html = shell(ctx, 'help-wordsp', `<h1 class="page-h">Capitol words</h1><p class="lede">What the Capitol’s words mean, in plain language. The tracker’s own name comes first.</p>`
    + `<div class="help-find"><label for="hwIn">Find a word</label><div class="help-box">${ic('search')}<input id="hwIn" type="search" autocomplete="off" spellcheck="false" aria-describedby="hwCount" value="${esc(q)}"></div></div>`
    + `<p class="help-count" id="hwCount" role="status">${countWords(hit.length)}</p><ul class="help-words" id="hwList" role="list">${hit.map(e => entry(e, q)).join('')}</ul>`
    + `<p class="help-none" id="hwNone"${hit.length ? ' hidden' : ''}>No word matches that. Try a shorter piece of it.</p>${ask()}`);
  const bind = root => {
    const inp = root.querySelector('#hwIn'); if (!inp) return;
    const draw = () => {
      const v = inp.value, now = matches(v), list = root.querySelector('#hwList');
      if (list) list.innerHTML = now.map(e => entry(e, v)).join('');
      const c = root.querySelector('#hwCount'); if (c) c.textContent = countWords(now.length);
      const none = root.querySelector('#hwNone'); if (none) none.hidden = now.length > 0;
    };
    inp.addEventListener('input', draw); inp.addEventListener('search', draw);
  };
  return { title: 'Capitol words', name: 'Capitol words', html, bind, tick() {} };
}

/** page(route, ctx): Help, a guide, Where things are, or the Capitol's words. Nothing here moves with the clock (tick). */
export function page(rt, ctx) {
  const me = ctx.me || S.me, id = rt.parts[0] || '';
  if (!id) return { title: 'Help', name: 'Help', html: home(me, ctx), tick() {} };
  if (id === 'words' && rt.parts.length === 1) return wordsPage(rt, ctx);
  if (id === 'where' && rt.parts.length === 1) return { title: 'Where things are', name: 'Where things are', html: where(me, ctx), tick() {} };
  const g = GUIDES[ALIAS[id] || id];
  if (g && Object.hasOwn(GUIDES, ALIAS[id] || id) && rt.parts.length === 1) return { title: g.title, name: g.title, html: guide(g, ctx), tick() {} };
  return { title: 'Guide not found', tick() {},
    html: shell(ctx, 'help-missing', `<h1 class="page-h">We could not find that guide.</h1><p class="lede">It may have a new name. Every guide is listed on Help.</p><p class="help-go">${btn({ label: 'Open Help', kind: 'quiet', href: '#/help', icon: 'circle-help' })}</p>`) };
}
