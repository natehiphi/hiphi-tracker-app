// Next Up 2: whose work a page opens with (R-451, PERSONAL.md part 3). Nate, 1 January 2027: "anybody's defaults view should be for their own bills that they are lead on or are following. Teamwide view should take special action."
// One rule for every page with Yours and Everyone, and no name of a person in it: a page opens with one's own, for everybody, every time. The team's is a press, which holds for this visit, or something
// a person has chosen for themselves ("Always open with everyone's", or the panel My views). Nothing of one's own is said in a sentence; the team's never stands in for it without a word.
//   opensWith(page)       'me', 'all' or 'coalitions': what the page opens with for this person
//   now(page)             the same, unless the switch was pressed in this visit. An address that says whose (who=all) is the page's own to read, and comes before this
//   look(page, who)       the switch was pressed: it holds until the page is loaded anew, or another day begins
//   choose(page, who)     from now on it opens with these: saved for this person, said, with Undo. Gives back what APP.change does
//   always(page, who)     the quiet button beside the switch while `who` is in sight: "Always open with everyone's", or '' when the page opens with these anyway
//   nothing(page, say)    nothing of one's own, for a list's `none`: the sentence and the ways on, [words, label, press, label, press]. say: the page's own words for somebody who has bills
//   the panel 'my-views'  every page with its choice, and all of them in one press
// Kept with the person's own settings under ONE key, own_views (never `views`, the lists people saved in v6):  { opens: { bills: 'all', week: 'all' }, picture: { …the parts of Big Picture, picture's own } }
// Only what is not as usual is in it, and a page or a part that does not exist any more is passed over. Whoever writes one part of it leaves the others as they are.
import * as M from './m.js';
import * as C from './count.js';
import * as D from './data2.js';
import * as U from './ui.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { LIST } from './list.js';
import { ymd } from './time.js';
const { esc, does } = K;

export const KEY = 'own_views';
const PAGES = [['picture', 'Big Picture'], ['bills', 'Bills'], ['issues', 'Issues'], ['testimony', 'Testimony'], ['week', 'Week'], ['ahead', 'Ahead'], ['legislators', 'Legislators'], ['committees', 'Committees']];
const BY_COALITION = /^(picture|bills|week)$/;      // the ones that can show the bills of the coalitions somebody helps
const pageOf = p => String(p || '').replace(/^bills\//, '').split('/')[0], nameOf = p => PAGES.find(x => x[0] === p)?.[1] || '';      // 'bills/issues' is a list's name for it, 'picture/yours' an address

// ---------- what a page opens with ----------
const plain = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, saved = () => plain(plain(D.own(KEY)).opens);
/** any(): whether this person leads or follows a bill of this year, also one that has stopped */
export const any = () => M.bills().some(b => b.year === M.state().year && M.yoursBill(b));
// Somebody who helps a coalition and leads and follows nothing that moves has its bills for their own: on the pages that can show them, by name. Whoever helps all coalitions has that list already: Everyone (bills.js).
const camp = () => { const d = LIST.def('bills'); return d?.offers?.('coalitions') ? d.whose.coalitions : null; };
const usual = p => { const c = BY_COALITION.test(p) && camp(); if (!c) return 'me'; const x = C.season(), l = who => x.key === 'session' ? C.ours(who) : C.every(x.year, who); return !l('me').length && l('all').some(c) ? 'coalitions' : 'me'; };
const choices = p => ['me', ...(BY_COALITION.test(p) && camp() ? ['coalitions'] : []), 'all'];
export const opensWith = page => { const p = pageOf(page), w = saved()[p]; return nameOf(p) && choices(p).includes(w) ? w : usual(p); };

// ---------- this visit ----------
const visit = new Map();      // opens: what the page opened with then. Chosen otherwise since, the choice counts and not the press before it
export const look = (page, who) => { visit.set(pageOf(page), { who, me: M.me(), day: ymd(12), opens: opensWith(page) }); };
export const now = page => { const v = visit.get(pageOf(page)), o = opensWith(page); return v && v.me === M.me() && v.day === ymd(12) && v.opens === o ? v.who : o; };

// ---------- choosing ----------
const SAYS = { me: 'yours', coalitions: 'your coalitions’', all: 'everyone’s' };
// What is as usual is not kept, so that somebody who gets a first bill of their own opens with it. The rest of own_views stays as it is.
const keep = (change, say) => K.stay(() => D.setOwn(KEY, o => { const all = { ...plain(o) }, opens = change({ ...plain(all.opens) }); if (Object.keys(opens).length) all.opens = opens; else delete all.opens; return all; }, say));
const put = (o, p, who) => { if (who === usual(p)) delete o[p]; else o[p] = who; return o; };
export const choose = (page, who) => { const p = pageOf(page); return !nameOf(p) || !choices(p).includes(who) ? null : keep(o => put(o, p, who), `“${nameOf(p)}” opens with ${SAYS[who]} from now on`); };
const chooseAll = who => keep(() => who === 'me' ? {} : Object.fromEntries(PAGES.map(([p]) => [p, who])), `Every page opens with ${SAYS[who]} from now on`);

/** "Always open with yours" stands there only where something else was chosen: without that it is so anyway */
export const always = (page, who) => { const p = pageOf(page); return !nameOf(p) || !choices(p).includes(who) || who === opensWith(p) || who === 'me' && !saved()[p] ? '' : `<button type="button" class="whose-always" ${does('whose-always', p, who)}>Always open with ${SAYS[who]}</button>`; };
// The button goes with its press, so the keyboard goes on at the switch beside it.
APP.verbs['whose-always'] = async (p, who) => { await choose(p, who); const e = document.activeElement; if (!e || e === document.body) document.querySelector('.view:not([hidden]) .li-who [aria-pressed=true], .view:not([hidden]) .li-who button')?.focus({ preventScroll: true }); };
APP.verbs['whose-set'] = (p, who) => p === 'every' ? chooseAll(who) : choose(p, who);
APP.saves('whose-set');      // not the quiet button: on a phone it lies a finger's width under Everyone, which was pressed just before, and would be asked about twice

const SWITCH = { picture: 'picture-who', ahead: 'aheadof' };      // the press of the page's own switch; a list's is li-who
// For whoever leads and follows nothing the second way is to bills: those of the coalitions they help, or the ones they could follow. On Bills itself that is the first way already.
export const nothing = (page, say) => [any() ? say : 'You lead or follow no bills yet.', 'See everyone’s', [SWITCH[pageOf(page)] || 'li-who', 'all'], ...(any() || pageOf(page) === 'bills' ? [] : camp() ? ['Open your coalitions’ bills', ['to', '#bills?who=coalitions']] : ['Find bills to follow', ['to', '#bills?who=all']])];

// ---------- My views ----------
U.panel('my-views', () => {
  const o = saved(), set = PAGES.map(([p]) => opensWith(p)), every = set.every(w => w === 'all') ? 'all' : PAGES.some(([p]) => o[p]) ? '' : 'me';
  const one = (p, w, say, on) => `<button type="button" ${does('whose-set', p, w)} aria-pressed="${on}">${say}</button>`, WORDS = { me: 'Yours', coalitions: 'Your coalitions', all: 'Everyone' };
  return { title: 'My views', sub: 'Yours are the bills you lead or follow.', html: `<div class="whose"><section><h2 id="whose-h">Open every page with</h2><div class="u-chips" role="group" aria-labelledby="whose-h">${[['me', 'Your bills'], ['all', 'Everyone’s']].map(([w, say]) => `<button type="button" class="u-chip" ${does('whose-set', 'every', w)} aria-pressed="${every === w}">${say}</button>`).join('')}</div></section>
    <section><h2>Or page by page</h2><ul>${PAGES.map(([p, name], i) => `<li><b id="whose-${p}">${esc(name)}</b><div class="li-who" role="group" aria-labelledby="whose-${p}">${choices(p).map(w => one(p, w, WORDS[w], set[i] === w)).join('')}</div></li>`).join('')}</ul></section></div>` };
});
