// Next Up 2: Big Picture, one's own (R-451, PERSONAL.md): which bills the page opens with and why, which parts it has for these bills, and the panel "Change this page". No part is drawn here.
// Nobody has to set anything: what it opens with comes from a person's own work, never from a list of names. What is changed is kept with that person's settings (advocates.prefs.picture):
//   { who: 'me' | 'coalitions' | 'all',  me: [parts], coalitions: [parts], all: [parts] }      what is not in there is as it was
// Each of the three has its own parts, so a change touches only the page in sight. A part that does not exist any more is passed over.
import { S } from '../staff6/data.js';
import * as M from './m.js';
import * as C from './count.js';
import * as D from './data2.js';
import * as U from './ui.js';
import { camps } from './links.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { LIST } from './list.js';
const { esc, does, line } = K, KEY = 'picture', VIEWS = ['me', 'coalitions', 'all'];
export const WHOSE = { me: 'Yours', coalitions: 'Your coalitions', all: 'Everyone' };      // the words of the lists (list.js)
const BILLS = { me: 'your bills', coalitions: 'your coalitions’ bills', all: 'everyone’s bills' };

// ---------- the parts ----------
// name: its heading.  season: it speaks of hearings, so it is there only while they are held.  note: for whoever chooses.
const PARTS = {
  risk: { name: 'At risk', note: 'Always here' }, approve: { name: 'Waiting for your approval', note: 'Comes when something waits' }, with: { name: 'With you' }, who: { name: 'Who has what' },
  legs: { name: 'Legislators to talk to', season: true }, coms: { name: 'Committees with these bills', season: true }, hearings: { name: 'Hearings this week', season: true }, asks: { name: 'Hearings to ask for', season: true },
  issues: { name: 'Issues', season: true }, moved: { name: 'What moved' },
};
const USUAL = { me: ['approve', 'with', 'legs', 'moved'], coalitions: ['hearings', 'moved'], all: ['who', 'asks', 'moved'] };
export const nameOf = (k, who) => k === 'issues' && who === 'me' ? 'Your issues' : PARTS[k].name;
/** the testimony that waits for this person's approval: the jobs of Next Up, those that stand under another one too */
export const toApprove = () => C.withYou().flatMap(j => [j, ...(j.more || [])]).filter(j => /^(approve|second)$/.test(j.kind));
const may = k => k !== 'approve' || M.canApprove() || !!S.me?.is_reviewer || toApprove().length > 0, usual = who => USUAL[who].filter(may);

// ---------- who the person is ----------
// Who gives most first approvals runs the team as much as an admin does. Before the first approval of a year it is whoever may give them, when that is one person.
const giver = LIST.per(() => {
  const n = new Map(); Object.values(S.drafts || {}).flat().forEach(d => d.approved_by && n.set(d.approved_by, (n.get(d.approved_by) || 0) + 1));
  const l = (S.advocates || []).filter(a => a.is_active !== false && a.can_approve).map(a => [a.id, n.get(a.id) || 0]).sort((a, b) => b[1] - a[1]); return { id: l.length && (l.length === 1 || l[0][1] > l[1][1]) ? l[0][0] : null };
});
const some = who => { const x = C.season(); return (x.key === 'session' ? C.ours(who) : C.every(x.year, who)).length > 0; }, working = () => some('me') || C.withYou().length > 0;
// Whoever helps all coalitions has that list already: Everyone. The list of bills offers it by the same rule.
const helps = () => { const n = C.helped().size; return n > 0 && n < camps().length; };
/** start(): what the page opens with for this person, and why: { who, why: 'runs' | 'work' | 'coalition' | 'nothing' } */
export const start = () => M.admin() || giver().id != null && giver().id === M.meId() ? { who: 'all', why: 'runs' } : working() ? { who: 'me', why: 'work' } : helps() && some('coalitions') ? { who: 'coalitions', why: 'coalition' } : { who: 'all', why: 'nothing' };
/** whose bills this person can choose between. Somebody with a coalition and no bills has no use for an empty Yours */
export const offers = () => VIEWS.filter(w => w === 'all' || (w === 'coalitions' ? helps() : working() || !helps()));

// ---------- what was chosen ----------
const clean = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, saved = () => clean(D.own(KEY));
export const opens = () => offers().includes(saved().who) ? saved().who : start().who;
/** the one in sight: the address's, else what the page opens with */
export const view = () => { const w = APP.at.v === 'picture/yours' ? 'me' : APP.at.q?.who; return w === 'me' || offers().includes(w) ? w : opens(); };
/** parts(who): every part that is on, in order. At risk is always the first */
const parts = who => { const l = saved()[who]; return ['risk', ...new Set((Array.isArray(l) ? l : usual(who)).filter(k => k !== 'risk' && Object.hasOwn(PARTS, k) && may(k)))]; };
const rests = k => !!PARTS[k].season && C.season().key !== 'session';
/** shown(who): the ones that are on the page now: without those that make no sense in this part of the year, and an approval only while one waits. An address that asks what moved since a day shows it, also where it was switched off */
export const shown = who => [...parts(who), ...(APP.at.q?.since && !parts(who).includes('moved') ? ['moved'] : [])].filter(k => !rests(k) && (k !== 'approve' || toApprove().length > 0));
const changed = () => opens() !== start().who || VIEWS.some(w => parts(w).join() !== ['risk', ...usual(w)].join());

// ---------- saving ----------
const keep = (change, say) => APP.change(() => D.setOwn(KEY, o => change({ ...clean(o) }), say), { stay: true });
const set = (who, l, say) => keep(o => { if (l.join() === usual(who).join()) delete o[who]; else o[who] = l; return o; }, say);
const plainly = () => { if (APP.at.v === 'picture' && APP.at.q.who) APP.set({ q: { ...APP.at.q, who: '' } }); };      // the page shows what it opens with again, so that Undo is seen too
// Yours or Everyone is a look, so the page turns at once and nothing is said about the saving unless it fails. Pressed again meanwhile, the last press is the one that is kept.
let want = null, busy = false;
const pause = ms => new Promise(f => setTimeout(f, ms));
async function remember(who) {
  want = who; if (busy) return; busy = true;
  try { for (let k = 0; want && k < 20; k++) { const w = want; let ran = false; await APP.change(async () => { ran = true; await D.setOwn(KEY, o => ({ ...clean(o), who: w }), ''); return null; }, { stay: true }); if (want === w && (ran || navigator.onLine === false)) want = null; if (!ran) await pause(300); } } finally { busy = false; }
}
APP.verbs['picture-who'] = k => { if (!VIEWS.includes(k)) return; APP.at.v === 'picture' ? APP.set({ q: { ...APP.at.q, who: k } }) : APP.to(`#picture?${new URLSearchParams({ ...APP.at.q, who: k })}`); APP.say(document.querySelector('main>.view:not([hidden]) h1')?.textContent || ''); if (k !== opens()) remember(k); };
APP.verbs['picture-opens'] = async k => { if (k !== opens() && !await keep(o => ({ ...o, who: k }), `Big Picture opens with ${BILLS[k]}`)) return; plainly(); };
APP.verbs['picture-part'] = k => { const who = view(), l = parts(who).slice(1), on = l.includes(k); return set(who, on ? l.filter(x => x !== k) : [...l, k], `“${nameOf(k, who)}” is ${on ? 'off' : 'on'} your page`); };
APP.verbs['picture-move'] = (k, way) => { const who = view(), l = parts(who).slice(1), i = l.indexOf(k), j = i + (way === 'up' ? -1 : 1); if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; return set(who, l, `“${nameOf(k, who)}” is ${way === 'up' ? 'higher up' : 'further down'} now`); };
APP.verbs['picture-was'] = async () => { if (await keep(() => ({}), 'Big Picture is as it was')) plainly(); };
// After a move another part lies under the pointer: a second press in the same moment is not meant for that one.
['picture-part', 'picture-move', 'picture-was'].forEach(v => APP.saves(v));

// ---------- Change this page ----------
U.panel('picture-own', () => {
  const who = view(), on = parts(who), off = Object.keys(PARTS).filter(k => !on.includes(k) && may(k)), say = k => rests(k) ? 'Shows during the session' : PARTS[k].note || '';
  const move = (k, way, end) => `<button type="button" class="picown-move" ${does('picture-move', k, way)} aria-label="Move ${esc(nameOf(k, who))} ${way}"${end ? ' aria-disabled="true"' : ''}>${line(way, 24)}</button>`;
  const row = (k, i) => `<li data-part="${k}"><div><b>${esc(nameOf(k, who))}</b>${say(k) ? `<span>${esc(say(k))}</span>` : ''}</div>${k === 'risk' ? '' : `${i ? `<span class="picown-moves">${move(k, 'up', i === 1)}${move(k, 'down', i === on.length - 1)}</span>` : ''}<button type="button" role="switch" class="p-sw" aria-checked="${!!i}" aria-label="${esc(nameOf(k, who))}" ${does('picture-part', k)}><i></i><span>${i ? 'On' : 'Off'}</span></button>`}</li>`;
  return { title: 'Change this page', sub: offers().length > 1 ? `The page with ${BILLS[who]}` : '', html: `<div class="picown"><section><h2>It opens with</h2><div class="u-chips" role="group" aria-label="It opens with">${offers().map(w => `<button type="button" class="u-chip" ${does('picture-opens', w)} aria-pressed="${w === opens()}">${WHOSE[w]}</button>`).join('')}</div></section><section><h2>On the page</h2><ul class="s2-switches">${on.map(row).join('')}</ul></section>${off.length ? `<section><h2>Not on the page</h2><ul class="s2-switches">${off.map(k => row(k)).join('')}</ul></section>` : ''}${changed() ? `<button type="button" class="btn second" ${does('picture-was')}>As it was</button>` : ''}</div>` };
});
/** the quiet button that opens it */
export const change = () => `<button type="button" class="picture-go picown-open" ${does('leaf', 'picture-own', '')}>Change this page</button>`;
