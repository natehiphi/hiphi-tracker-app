// Next Up 2: whose work a page opens with (R-451, PERSONAL.md part 3). A STAND-IN, only so that Big Picture runs: the real one is built on another branch at this moment (build/R-451-two-ownwhose) and takes the place
// of this whole file when the parts are joined. The names, what they give back and where it is kept are the same: own_views = { opens: { picture: 'all' }, picture: { …the parts of Big Picture } }.
import * as C from './count.js';
import * as D from './data2.js';
import * as M from './m.js';
import * as U from './ui.js';
import { camps } from './links.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
const plain = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, saved = () => plain(plain(D.own('own_views')).opens), visit = new Map(), SAYS = { me: 'yours', coalitions: 'your coalitions’', all: 'everyone’s' };
const usual = () => { const n = C.helped().size, x = C.season(), l = who => x.key === 'session' ? C.ours(who) : C.every(x.year, who); return n > 0 && n < camps().length && !l('me').length && l('coalitions').length ? 'coalitions' : 'me'; };
export const opensWith = page => SAYS[saved()[page]] ? saved()[page] : usual();
export const look = (page, who) => { visit.set(page, { who, me: M.me(), opens: opensWith(page) }); };
export const now = page => { const v = visit.get(page), o = opensWith(page); return v && v.me === M.me() && v.opens === o ? v.who : o; };
export const choose = (page, who) => K.stay(() => D.setOwn('own_views', o => { const all = { ...plain(o) }, opens = { ...plain(all.opens) }; if (who === usual()) delete opens[page]; else opens[page] = who; if (Object.keys(opens).length) all.opens = opens; else delete all.opens; return all; }, `“Big Picture” opens with ${SAYS[who]} from now on`));
export const always = (page, who) => who === opensWith(page) || who === 'me' && !saved()[page] ? '' : `<button type="button" class="whose-always" ${K.does('whose-always', page, who)}>Always open with ${SAYS[who]}</button>`;
APP.verbs['whose-always'] = async (page, who) => { await choose(page, who); document.querySelector('.view:not([hidden]) .li-who [aria-pressed=true]')?.focus({ preventScroll: true }); };
APP.saves('whose-always');
U.panel('my-views', () => ({ title: 'My views', html: '<p>Each page and whose bills it opens with.</p>' }));
