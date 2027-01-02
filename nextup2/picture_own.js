// Next Up 2: Big Picture, one's own (R-451, PERSONAL.md): whose bills are in sight, which parts the page has for them, and the panel "Change this page". No part is drawn here.
// It opens with a person's own bills, for everybody, and nobody has to set anything; whose.js holds that rule and what somebody chose instead. The parts somebody changed are kept under the same one key:
//   own_views.picture   { me: [parts], coalitions: [parts], all: [parts] }      what is not in there is as it was; the rest of own_views is not ours to touch
// Each of the three has its own parts, so whoever works with the team's page a lot arranges that one for themselves. A part that does not exist any more is passed over.
import { S } from '../staff6/data.js';
import * as M from './m.js';
import * as C from './count.js';
import * as D from './data2.js';
import * as U from './ui.js';
import { camps } from './links.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as W from './whose.js';
import { monday } from './time.js';
const { esc, does, line } = K, KEY = 'own_views', PAGE = 'picture', VIEWS = ['me', 'coalitions', 'all'];
export const WHOSE = { me: 'Yours', coalitions: 'Your coalitions', all: 'Everyone' };      // the words of the lists (list.js)
const BILLS = { me: 'your bills', coalitions: 'your coalitions’ bills', all: 'everyone’s bills' };

// ---------- the parts ----------
// name: its heading.  season: it speaks of hearings, so it is there only while they are held.  note: for whoever chooses.
// On a laptop a part always stands on the same side: at the right what is short, at the left, under At risk, what has more to say. So the page keeps its look when one is switched off.
const PARTS = {
  risk: { name: 'At risk', note: 'Always here' }, approve: { name: 'Waiting for your approval', note: 'Comes when something waits' }, with: { name: 'With you' }, who: { name: 'Who has what' },
  legs: { name: 'Legislators to talk to', season: true }, coms: { name: 'Committees with these bills', season: true }, hearings: { name: 'Hearings this week', season: true }, asks: { name: 'Hearings to ask for', season: true },
  issues: { name: 'Issues', season: true }, moved: { name: 'What moved' },
};
const USUAL = { me: ['approve', 'with', 'legs', 'moved'], coalitions: ['hearings', 'moved'], all: ['who', 'moved'] };
const RIGHT = ['with', 'who', 'issues', 'coms', 'moved']; let two = true;
export const isRight = k => RIGHT.includes(k);
/** columns(yes): whether the page in sight has two columns (picture.js says so when it draws). With one of them, as on a phone, the order is of all the parts */
export const columns = yes => { two = yes; return yes; };
export const nameOf = (k, who) => k === 'issues' && who === 'me' ? 'Your issues' : PARTS[k].name;
/** the testimony that waits for this person's approval: the jobs of Next Up, those that stand under another one too */
export const toApprove = () => C.withYou().flatMap(j => [j, ...(j.more || [])]).filter(j => /^(approve|second)$/.test(j.kind));
const may = k => k !== 'approve' || M.canApprove() || !!S.me?.is_reviewer || toApprove().length > 0, usual = who => USUAL[who].filter(may);

// ---------- whose ----------
// Whoever helps all coalitions has that list already: Everyone. The list of bills offers it by the same rule.
const helps = () => { const n = C.helped().size; return n > 0 && n < camps().length; };
export const offers = () => VIEWS.filter(w => w !== 'coalitions' || helps());
/** the ones in sight: the address's, else the ones pressed in this visit, else what the page opens with (whose.js) */
export const view = () => { const l = offers(), w = APP.at.v === 'picture/yours' ? 'me' : APP.at.q?.who, n = W.now(PAGE); return l.includes(w) ? w : l.includes(n) ? n : 'me'; };
/** bare(who): nothing of one's own is in this part of the year. Then the page says so, and has only what waits for this person */
export const bare = who => { if (who !== 'me') return false; const x = C.season(); return !(x.key === 'session' ? C.ours(who) : C.every(x.year, who)).length; };

// ---------- the parts that are on ----------
const clean = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, saved = () => clean(clean(D.own(KEY))[PAGE]);
/** parts(who): every part that is on, in order. At risk is always the first */
const parts = who => { const l = saved()[who]; return ['risk', ...new Set((Array.isArray(l) ? l : usual(who)).filter(k => k !== 'risk' && Object.hasOwn(PARTS, k) && may(k)))]; };
const rests = k => !!PARTS[k].season && C.season().key !== 'session', goesTo = () => { const now = M.now(), me = M.meId(); return M.hearings().some(h => h.at > now && M.dayOf(h.at) < monday() + 7 && M.goingTo(h).includes(me)); };
// A part that has something for this person is there also where they lead and follow nothing: a job, what waits for a yes, a hearing they said they go to.
const waits = k => k === 'approve' ? toApprove().length > 0 : k === 'with' ? C.withYou().length > 0 || (x => !!(x.wait.length || x.due || x.todo.length || x.asks.length || x.go))(K.besides()) : k === 'hearings' && goesTo();
// Somebody whose bills have all stopped still sees that: what moved stays.
const idle = (k, who) => bare(who) && !waits(k) && !(k === 'moved' && C.every(C.season().year, who).length);
/** shown(who): the ones that are on the page now: without those that make no sense in this part of the year, and an approval only while one waits. An address that asks what moved since a day shows it, also where it was switched off */
export const shown = who => [...parts(who), ...(APP.at.q?.since && !parts(who).includes('moved') ? ['moved'] : [])].filter(k => k === 'risk' || !rests(k) && !idle(k, who) && (k !== 'approve' || waits(k)));
const changed = who => parts(who).join() !== ['risk', ...usual(who)].join();

// ---------- saving ----------
const keep = (who, l, say) => K.stay(() => D.setOwn(KEY, o => { const all = { ...clean(o) }, mine = { ...clean(all[PAGE]) }; if (!l || l.join() === usual(who).join()) delete mine[who]; else mine[who] = l; if (Object.keys(mine).length) all[PAGE] = mine; else delete all[PAGE]; return all; }, say));
// Yours or Everyone is a look: the page turns at once, it holds for this visit, and nothing is saved. To keep it there is the quiet button beside it (whose.js).
APP.verbs['picture-who'] = k => { if (!VIEWS.includes(k)) return; W.look(PAGE, k); APP.at.v === 'picture' ? APP.set({ q: { ...APP.at.q, who: k } }) : APP.to(`#picture?${new URLSearchParams({ ...APP.at.q, who: k })}`); APP.say(document.querySelector('main>.view:not([hidden]) h1')?.textContent || ''); };
/** when a part that is on, and has nothing to show now, comes onto the page: '' when it is there already */
const comes = (k, who) => rests(k) ? 'during the session' : k === 'approve' && !waits(k) ? 'when something waits' : k === 'with' && !waits(k) && bare(who) ? 'when something is with you' : idle(k, who) ? 'once you have bills' : '';
// Switched off, a part stays in its place in the panel until that is shut: the next one slid under the finger, and the press on it was held as if it had been meant for the one before.
const gone = new Map(), inSight = () => { const e = document.getElementById('leaf'); return !!e && !e.hidden && !!e.querySelector('.picown'); };
APP.verbs['picture-part'] = k => { const who = view(), l = parts(who).slice(1), on = l.includes(k); if (on) gone.set(k, l.slice(l.indexOf(k) + 1)); else gone.delete(k); return keep(who, on ? l.filter(x => x !== k) : [...l, k], `“${nameOf(k, who)}” ${on ? 'is off your page' : comes(k, who) ? `comes onto your page ${comes(k, who)}` : 'is on your page'}`); };
/** the part it changes places with: the next one up or down that stands under or over it on the page */
const beside = (l, k, way) => { const g = l.filter(x => x !== 'risk' && (!two || isRight(x) === isRight(k))); return g[g.indexOf(k) + (way === 'up' ? -1 : 1)]; };
APP.verbs['picture-move'] = (k, way) => { const who = view(), l = parts(who).slice(1), o = l.includes(k) && beside(l, k, way); if (!o) return; const i = l.indexOf(k), j = l.indexOf(o); [l[i], l[j]] = [l[j], l[i]]; return keep(who, l, `“${nameOf(k, who)}” is ${way === 'up' ? 'higher up' : 'further down'} now`); };
APP.verbs['picture-was'] = () => keep(view(), null, 'The page is as it was');
// After a move another part lies under the pointer: a second press in the same moment is not meant for that one.
['picture-part', 'picture-move', 'picture-was'].forEach(v => APP.saves(v));

// ---------- Change this page ----------
U.panel('picture-own', () => {
  if (!inSight()) gone.clear();
  const who = view(), on = parts(who), here = on.slice(); [...gone].reverse().forEach(([k, after]) => { if (on.includes(k) || !may(k)) return; const i = here.findIndex(x => after.includes(x)); here.splice(i < 0 ? here.length : i, 0, k); });
  const off = Object.keys(PARTS).filter(k => !here.includes(k) && may(k)), say = k => rests(k) ? 'Shows during the session' : PARTS[k].note || (idle(k, who) && k !== 'with' ? 'Shows once you have bills' : '');
  const move = (k, way, end) => `<button type="button" class="picown-move" ${does('picture-move', k, way)} aria-label="Move ${esc(nameOf(k, who))} ${way}"${end ? ' aria-disabled="true"' : ''}>${line(way, 24)}</button>`;
  const row = k => { const i = on.includes(k); return `<li data-part="${k}"><div><b>${esc(nameOf(k, who))}</b>${say(k) ? `<span>${esc(say(k))}</span>` : ''}</div>${k === 'risk' ? '' : `${i ? `<span class="picown-moves">${move(k, 'up', !beside(on, k, 'up'))}${move(k, 'down', !beside(on, k, 'down'))}</span>` : ''}<button type="button" role="switch" class="p-sw" aria-checked="${i}" aria-label="${esc(nameOf(k, who))}" ${does('picture-part', k)}><i></i><span>${i ? 'On' : 'Off'}</span></button>`}</li>`; };
  const part = (h, l) => l.length ? `<section><h2>${h}</h2><ul class="s2-switches">${l.map(row).join('')}</ul></section>` : '';
  const views = `<button type="button" class="picture-go picown-views" ${does('leaf', 'my-views', '')}>My views: what each page opens with${line('next', 24)}</button>`;
  return { title: 'Change this page', sub: `The page with ${BILLS[who]}`, html: `<div class="picown">${two ? part('On the left', here.filter(k => !isRight(k))) + part('On the right', here.filter(isRight)) : part('On the page', here)}${part('Not on the page', off)}<div class="picown-foot">${changed(who) ? `<button type="button" class="btn second" ${does('picture-was')}>As it was</button>` : ''}${views}</div></div>` };
});
/** the quiet button that opens it */
export const change = () => `<button type="button" class="picture-go picown-open" ${does('leaf', 'picture-own', '')}>Change this page</button>`;
