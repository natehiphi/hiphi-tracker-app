// Next Up 2: More (R-451; Nate, 1 January 2027: "There should also be a 'more' menu for many of these new features to be easily found. The legislators and committee pages are important").
// On a laptop the sixth word of the menu, with one panel under it; on a phone the last place of the bar, whose page (#find, search.js) has the box to find anything on top and the same groups under it.
// It adds a way and moves nothing: every entry opens what stands elsewhere too, under the name it has there. Nobody is shown what they may not open.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { write } from './links.js';
import './ui.js';      // its menus come first: what is here stands beside them (menuOpen, left)
const { esc, does } = K, $$ = (s, r) => [...(r || document).querySelectorAll(s)];

// ---------- what stands in it ----------
// A page is offered when it is there for this person: `may` of APP.page, and for Supporters its word on top, which only admins have.
const may = v => { const p = APP.views[v]; return !!p && (!p.may || p.may(null)) && (v !== 'supporters' || !!p.top); };
const page = (v, say, what, n) => may(v) && { key: v, say, what, n, press: ['go', v], href: write({ v }) };
const panel = (id, arg, say, what, n) => !!APP.places[id] && { key: id, say, what, n, press: ['leaf', id, arg] };
/** the groups: [{ name, list: [{ key, say, what, n?, press, href? }] }]. what: six plain words at most. n: how many wait, the number this thing has everywhere; nothing where none does */
export const groups = () => [
  ['People', [page('legislators', 'Legislators', 'Who they are, where they stand'), page('committees', 'Committees', 'Chair, members and our bills'), page('team', 'Team', 'Who has what right now'),
    page('coalitions', 'Coalitions', 'Their bills, hearings and people'), page('supporters', 'Supporters', 'People who act with us')]],
  ['Work', [page('bills/issues', 'Issues', 'Our bills, issue by issue'), page('bills/testimony', 'Testimony', 'What is written, approved and filed'), page('bills/new', 'New to sort', 'New bills nobody has looked at', APP.toSort), page('ahead', 'Ahead', 'What comes after this week'),
    panel('moved', 'all|me|', 'What moved', 'Hearings, votes and stops'), panel('update', '', 'Write an update', 'Ready to copy for a coalition'), panel('talk', '', 'Write down a talk', 'What a legislator told you'), panel('cal', 'week', 'Put hearings in my calendar', 'This week’s, as one file')]],
  ['You', [page('me/messages', 'Messages', 'What teammates wrote to you', M.unread().length), panel('my-views', undefined, 'My views', 'Your bills, or everyone’s'), page('me/alerts', 'Alerts', 'What Slack or email tells you'), M.can.away && { key: 'away', say: 'I am away', what: 'Who does your work meanwhile', press: ['away-me'] }, panel('colours', undefined, 'Colors', 'Choose your own'),
    K.starting?.() && panel('start', undefined, 'Getting started', `First steps, ${K.starting()}`), page('me/help', 'Help and keys', 'How do I, and Capitol words'), APP.under.some(x => x.id === 'positions' && x.may()) && panel('positions', undefined, 'Positions to publish', 'Changes that wait for a yes', APP.toPublish?.()), page('setup', 'Setup', 'Accounts, session dates, connections')]],
].map(([name, list]) => ({ name, list: list.filter(Boolean) }));

const LARGE = /^(legislators|committees)$/, UNCLEAR = /^(ahead|bills\/new|moved|my-views)$/;      // the first two stand out; the other four say on a phone too what they are for, their names alone do not
const named = x => x.n ? esc(x.say).replace(/\S+$/, w => `<span class="nb">${w} <em>${x.n}<span class="sr"> waiting</span></em></span>`) : esc(x.say);      // the number never stands on a line by itself
const entry = (x, role = '') => { const t = x.href ? 'a' : 'button'; return `<${t} ${x.href ? `href="${esc(x.href)}"` : 'type="button"'}${role} class="mm-one${LARGE.test(x.key) ? ' mm-large' : ''}" data-more="${esc(x.key)}" ${does(...x.press)}><b>${named(x)}</b><span class="mm-what${UNCLEAR.test(x.key) ? ' mm-why' : ''}">${esc(x.what)}</span></${t}>`; };
/** the groups on a page: the phone's More */
export const asPage = () => groups().map(g => `<section class="mm-group"><h2>${esc(g.name)}</h2><ul>${g.list.map(x => `<li${LARGE.test(x.key) ? ' class="mm-wide"' : ''}>${entry(x)}</li>`).join('')}</ul></section>`).join('');

// ---------- the panel under the word, on a laptop ----------
let open = false, stood = ''; const word = () => document.getElementById('more'), box = () => { let m = document.getElementById('mm'); if (!m) { m = document.createElement('div'); m.id = 'mm'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'More'); m.hidden = true; document.body.append(m); } return m; };
const shut = back => { if (!open) return; open = false; box().hidden = true; word().setAttribute('aria-expanded', 'false'); if (back) word().focus({ preventScroll: true }); };
const stands = () => [innerWidth, innerHeight, location.hash].join();      // where it was opened
const show = inside => {
  const b = word(), m = box(); open = true; stood = stands(); b.setAttribute('aria-expanded', 'true');
  m.innerHTML = groups().map(g => `<div role="group" aria-label="${esc(g.name)}" class="mm-group"><p aria-hidden="true">${esc(g.name)}</p>${g.list.map(x => entry(x, ' role="menuitem" tabindex="-1"')).join('')}</div>`).join(''); m.hidden = false; m.scrollTop = 0;
  const r = b.getBoundingClientRect(), edge = parseFloat(getComputedStyle(document.querySelector('header')).paddingLeft); m.style.top = `${r.bottom + 6}px`; m.style.left = `${Math.max(edge, Math.min(r.left, innerWidth - m.offsetWidth - edge))}px`;
  if (inside) m.querySelector('[role=menuitem]').focus({ preventScroll: true });      // opened with the keyboard: it goes on in the panel
};
APP.verbs.more = (a, b, el, ev) => APP.phone.matches ? APP.go('find') : open ? shut(true) : show(!ev?.detail);
const menuOpen = APP.menuOpen, left = APP.left; APP.menuOpen = () => open || !!menuOpen?.(); APP.left = () => { left?.(); shut(); };
// A press on an entry: the panel goes first and its word has the focus again, so that whatever opens next knows where to go back to. A press anywhere else only shuts it, and does what it does.
document.addEventListener('click', ev => { if (!open || ev.target.closest?.('#more')) return; const inside = ev.target.closest?.('#mm'); if (!inside) shut(); else if (ev.target.closest('[role=menuitem]') && !(ev.metaKey || ev.ctrlKey || ev.shiftKey)) shut(true); }, true);
document.addEventListener('focusin', ev => { if (open && !ev.target.closest?.('#mm, #more')) shut(); });
document.addEventListener('keydown', ev => {
  if (!open) { if (ev.key === 'ArrowDown' && ev.target.id === 'more') { ev.preventDefault(); ev.stopImmediatePropagation(); show(true); } return; }
  if (ev.key === 'Escape' || ev.key === 'Tab') { shut(true); if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); } return; }
  const cols = $$('#mm .mm-group').map(g => $$('[role=menuitem]', g)), all = cols.flat(), i = all.indexOf(document.activeElement), c = cols.findIndex(l => l.includes(all[i])), side = d => { const l = cols[(c + d + cols.length) % cols.length]; return l[Math.min(cols[c].indexOf(all[i]), l.length - 1)]; };
  const to = { ArrowDown: () => all[(i + 1) % all.length], ArrowUp: () => all[i < 1 ? all.length - 1 : i - 1], ArrowRight: () => i < 0 ? all[0] : side(1), ArrowLeft: () => i < 0 ? all[0] : side(-1), Home: () => all[0], End: () => all[all.length - 1] }[ev.key];
  if (to) { ev.preventDefault(); ev.stopImmediatePropagation(); const e = to(); e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); }
}, true);
// Only a window or an address that has changed. The app sends a resize of its own when the line at the foot comes or goes (app.js, strip), and a panel that was closed takes back its step a moment later: More shut under one's hand.
['resize', 'popstate'].forEach(k => addEventListener(k, () => { if (stood !== stands()) shut(); }));
