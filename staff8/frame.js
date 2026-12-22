// staff8's frame (foundation; R-430 spec sections 3 and 4): boots the data (the practice copy with ?demo=1, the live database without it, R-432),
// then owns the bar, the practice band (live: one slim line), the routes, the title, focus, Back (a remembered trail), scroll, the minute tick, the toast and the person menu.
// Every page module exports page(route, ctx) -> { title, html, bind?(root), tick?(), name? } and owns its own layout inside <main>.
import { S, DB, DEMO, hooks, savePractice, seedPublicV7 } from '../staff6/data.js';
import { needsSignIn, show as showSignIn, notTeammate, welcome } from './signin.js';
import './switches.js';   // R-434: which trial changes are on (sets html[data-on] for the CSS ones)
import { replaceOld, sixOf } from './links.js';
import { stepsFor } from '../staff7/steps.js';
import { seedAsks } from '../staff7/ask_data.js';
import { practiceNoLead } from './practice.js';
import { esc, btn, ic, avatar, retime, FIND_WORDS } from './parts.js';
import * as home from './home.js';
import { listPane } from './home_list.js';
import * as letter from './letter.js';
import * as act from './act.js';
import * as calendar from './calendar.js';
import * as bills from './bills.js';
import * as bill from './bill.js';
import * as issues from './issues.js';
import * as search from './search.js';
import * as kit from './kit.js';
// R-431: the places staff8 now has of its own, as staff7 had them (Nate, 8 Dec: "Ready to replace staff7", every page in staff8's look).
// Each is loaded at boot, and one that fails to load fails alone (its pages say "This page hit a problem"), never the whole app.
const OWN = {
  more: [() => import('./more.js'), ['more']],                                         // More: every place, one line each
  alerts: [() => import('./alerts.js'), ['alerts']],                                   // My alerts
  help: [() => import('./help.js'), ['help']],                                         // Help: guides, where things are, the Capitol's words
  team: [() => import('./team.js'), ['team', 'give', 'waiting', 'suggested']],         // Team and hand-offs
  sort: [() => import('./sort.js'), ['sort']],                                         // Sort new bills
  public: [() => import('./public.js'), ['public']],                                   // public mode: what the public sees
  lawmakers: [() => import('./lawmakers.js'), ['lawmakers', 'lawmaker', 'committees', 'committee']],
};

const $ = id => document.getElementById(id);
// staff7's and staff6's modules are reused for their data and words; a few of them add their own stylesheet as they load. staff8 draws
// nothing of theirs, so those sheets go (now, and if a later import adds one): only staff8's own CSS styles this page.
const ownCss = () => document.querySelectorAll('link[rel="stylesheet"]').forEach(l => { if (!/\/staff8\//.test(l.href) && !/Fraunces/.test(l.href)) l.remove(); });
ownCss(); new MutationObserver(ownCss).observe(document.head, { childList: true });
const main = $('app');
const PHONE = matchMedia('(max-width: 899px)');
const SITE = 'HIPHI Tracker';

// ---- the routes ----
const PAGES = { home, later: home, letter, ask: act, vice: act, calendar, hearing: calendar, bills, bill, issues, issue: issues, search, kit };
const DOOR_OF = { home: 'home', later: 'home', do: 'home', letter: 'home', ask: 'home', vice: 'home', calendar: 'calendar', hearing: 'calendar', bills: 'bills', bill: 'bills', issues: 'issues', issue: 'issues', search: 'search',
  sort: 'bills', give: 'home', waiting: 'home', suggested: 'home',
  more: 'more', alerts: 'more', help: 'more', team: 'more', public: 'more', lawmakers: 'more', lawmaker: 'more', committees: 'more', committee: 'more' };
// the doors, on a laptop as pills and on a phone as the tab bar (Nate, 8 Dec: "A More tab": Home, Calendar, Bills, Issues, More on both)
const DOORS = [['home', 'Home', 'house', '#/'], ['calendar', 'Calendar', 'calendar', '#/calendar'], ['bills', 'Bills', 'scroll-text', '#/bills'], ['issues', 'Issues', 'layers', '#/issues'], ['more', 'More', 'ellipsis', '#/more']];
const LETTER_KINDS = new Set(['write', 'resubmit', 'approve', 'second', 'file', 'missed', 'stale']);
const ACT_KINDS = new Set(['ask', 'chairfu', 'decide', 'check', 'place']);
// what a later page calls this one in "Back to ..." (a page may give its own with `name` in what it returns), and where Back goes when nothing came before
const NAMES = { home: 'Home', later: 'your steps', do: 'the step', letter: 'the letter', ask: 'the ask', vice: 'the ask', calendar: 'Calendar', hearing: 'the hearing', bills: 'Bills', bill: 'the bill', issues: 'Issues', issue: 'the issue', search: 'Search', kit: 'the parts kit',
  more: 'More', alerts: 'My alerts', help: 'Help', team: 'Team', give: 'the ask', waiting: 'the step', suggested: 'the suggestion', sort: 'Sort new bills', public: 'Public words', lawmakers: 'Lawmakers', lawmaker: 'the lawmaker', committees: 'Committees', committee: 'the committee' };
// route names are the objects' OWN keys only: "#/constructor" or "#/__proto__" is an unknown page, not a built-in (R-430 CODE-7)
const own = (o, k) => Object.hasOwn(o, k);
const doorName = name => (own(DOOR_OF, name) ? DOOR_OF[name] : '');
// a step, letter or ask page lights the door of the place it was opened from, when Back goes there (R-430 S9)
const STEPPY = new Set(['do', 'letter', 'ask', 'vice', 'give', 'waiting', 'suggested']), FROM_DOORS = new Set(['calendar', 'bills', 'issues', 'search', 'more']);
// Sort new bills lights the door it was opened from too: More from More, Bills from Bills, Home from Home's "Sort N new bills"; Bills, its
// own door, when nothing came before (R-431 review STRUCT-10: opened from More it lit Bills while Back said "Back to More")
const SORT_FROM = new Set(['home', ...FROM_DOORS]);
const MORE_PLACES = new Set(['alerts', 'help', 'team', 'public', 'lawmakers', 'lawmaker', 'committees', 'committee']);
const natural = rt => rt.name === 'bill' || rt.name === 'sort' ? { h: '#/bills', name: 'Bills' } : rt.name === 'issue' ? { h: '#/issues', name: 'Issues' }
  : rt.name === 'hearing' || (rt.name === 'calendar' && rt.parts.length) ? { h: '#/calendar', name: 'Calendar' }
  : MORE_PLACES.has(rt.name) || (rt.name === 'more' && rt.parts.length) || (rt.name === 'search' && PHONE.matches) ? { h: '#/more', name: 'More' } : { h: '#/', name: 'Home' };

/** parse(hash) -> route = { name, parts, id, q, hash }. "#/" is home; parts are the decoded pieces after the name; id is parts joined
 *  with "/"; q is the URLSearchParams after the hash's own "?". An address that cannot be read is { name: 'missing' }. */
function parse(hash = location.hash) {
  const h = !hash || hash === '#' ? '#/' : hash, [path, ...qr] = h.replace(/^#\/?/, '').split('?'), q = new URLSearchParams(qr.join('?'));
  let parts; try { parts = path.split('/').filter(x => x !== '').map(decodeURIComponent); } catch { return { name: 'missing', parts: [], id: '', q, hash: h }; }
  const name = parts.shift() || 'home';
  return { name, parts, id: parts.join('/'), q, hash: h };
}

// ---- ctx: what every page is handed ----
let started = false;   // R-432: true once start() has drawn the app; the minute tick and a tab coming back draw nothing before it (the sign-in page, a load still under way)
let people = [], unknown = '', stepsCache = null, current = null, currentList = null, first = true, lastHash = '', leftFrom = '', replacing = false;
const ctx = {
  S, DB, me: null, people: [], phone: PHONE.matches, inPane: false, homeVariant: 'guide',
  /** my open steps (staff7's stepsFor(me)), worked out once and kept until refresh() or the next minute */
  steps() { return stepsCache || (stepsCache = ctx.me ? stepsFor(ctx.me) : []); },
  step(id) { return ctx.steps().find(s => s.id === id) || null; },
  /** go(hash, { replace }): open a page; replace: take this page's place in Back's trail */
  go(hash, { replace = false } = {}) {
    if (toastNow) toastPage = pageOf(hash);   // an act that raised its toast a moment ago opens its own next view: the toast goes with it
    if ((location.hash || '#/') === hash) { draw(); return; }
    if (replace) { replacing = true; location.replace(hash); } else location.hash = hash;
  },
  back() { const t = backTarget(); leftFrom = parse().hash; if (t.steps > 0) history.go(-t.steps); else { replacing = true; location.replace(t.h); } },
  backLabel() { return `Back to ${backTarget().name}`; },
  backHref() { return backTarget().h; },
  toast(text, opts) { toast(text, opts); },
  /** refresh(): the data changed; work the steps out again and draw this page again in place (scroll and focus kept) */
  refresh() { stepsCache = null; draw({ soft: true }); },
  /** staff7(hash) -> the address of a place in staff7, as the same practice person. Only the practice band's "Compare in staff7" link uses it
   *  (R-431: nothing else in staff8 links to staff7); a page never does: an href from staff7's data modules goes through place(). */
  staff7(hash = '#/') { return DEMO ? `staff7.html?demo=1${ctx.me?.initials ? '&as=' + encodeURIComponent(ctx.me.initials) : ''}${hash}` : sixOf(hash); },   // live: staff7 is practice-only, so staff6 (the live old app until 15 Feb 2027) is the fallback
  /** place(hash7) -> staff8's address for a place named by staff7's address. staff7's data modules (steps.js, home.js, ask_data.js ...)
   *  hand out staff7 hashes in their rows' href; every one of them is a page of staff8's own now (R-431). The safety net: a place staff8
   *  could not serve (none today) would fall back to staff7, in a new tab, rather than to a dead end. */
  place(hash7 = '#/') { const h = placeOf(hash7); return servedHere(h) ? h : ctx.staff7(hash7); },
};
/** placeOf(hash7) -> the staff8 hash for a staff7 hash (whether or not staff8 serves it yet; place() checks). */
function placeOf(hash7) {
  const [path, ...qr] = String(hash7 || '#/').replace(/^#\/?/, '').split('?'), q = qr.length ? '?' + qr.join('?') : '';
  const p = path.split('/').filter(x => x !== ''), [a, b, c] = p, from = n => p.slice(n).join('/');
  switch (a) {
    case undefined: return '#/' + q;
    case 'do': return b === 'leads' ? '#/team/changes' : `#/${path}${q}`;
    case 'done': return `#/do/${from(1)}${q}`;
    case 'issues': return b === 'new' ? `#/sort${c ? '/' + from(2) : ''}${q}` : `#/${path}${q}`;   // staff7's Sort new bills lives at #/issues/new
    case 'issue-new': return '#/issues/new' + q;
    case 'bill-issues': return `#/bill/${from(1)}${q}`;
    case 'public': return !b ? '#/public' + q : b === 'change' || b === 'issue' ? `#/public/${from(1)}${q}` : `#/public/bill/${from(1)}${q}`;
    case 'more':
      if (b === 'legislators') return c === 'directory' ? '#/lawmakers?view=directory' : c ? `#/lawmaker/${from(2)}${q}` : '#/lawmakers' + q;
      if (b === 'committees') return '#/committees' + q;
      if (b === 'help') return `#/help${c ? '/' + from(2) : ''}${q}`;
      if (b === 'words') return '#/help/words';
      return '#/more' + q;
    case 'me': return b === 'alerts' ? '#/alerts' : '#/more';
    case 'search': return b === 'other' && c ? `#/bill/${c}` : `#/${path}${q}`;
    default: return `#/${path}${q}`;   // the same name in both apps: bill, issue, give, waiting, suggested, ask, vice, calendar, hearing, team ...
  }
}
/** servedHere(hash) -> true when staff8 has the page that hash names */
function servedHere(h) { const n = parse(h).name; return n === 'home' || n === 'do' || own(PAGES, n); }
/** sevenOf(hash8) -> the same place in staff7, for the practice band's one "Compare in staff7" link (placeOf the other way round).
 *  A place staff7 has no page for (More, the parts kit, the full list of steps) is staff7's Home. */
function sevenOf(hash8) {
  const rt = parse(hash8), [a, b] = rt.parts, all = rt.parts.map(encodeURIComponent).join('/'), from = n => rt.parts.slice(n).map(encodeURIComponent).join('/');
  const q = rt.q.toString() ? '?' + rt.q.toString() : '';
  switch (rt.name) {
    case 'bills': return '#/issues/bills';
    case 'bill': return `#/bill/${all}`;
    case 'issues': return a === 'new' ? '#/issue-new' : `#/issues${all ? '/' + all : ''}${q}`;
    case 'issue': case 'do': case 'ask': case 'vice': case 'give': case 'waiting': case 'suggested': case 'hearing': return all ? `#/${rt.name}/${all}${q}` : '#/';
    case 'letter': { const bl = (S.bills || []).find(x => x.id === a); return bl ? `#/bill/${encodeURIComponent(String(bl.bill_number || '').replace(/\s/g, ''))}` : '#/'; }
    case 'calendar': return a === 'hearing' && b ? `#/hearing/${from(1)}` : a === 'deadline' && b ? `#/calendar/deadline/${from(1)}` : '#/calendar';
    case 'search': return `#/search${all ? '/' + all : ''}${q}`;
    case 'sort': return `#/issues/new${all ? '/' + all : ''}`;
    case 'team': return a === 'changes' ? '#/do/leads' : `#/team${all ? '/' + all : ''}`;
    case 'public': return !a ? '#/public' : a === 'bill' && b ? `#/public/${from(1)}${q}` : a === 'change' || a === 'issue' ? `#/public/${all}` : '#/public';
    case 'lawmakers': return rt.q.get('view') === 'directory' ? '#/more/legislators/directory' : '#/more/legislators';
    case 'lawmaker': return all ? `#/more/legislators/${all}` : '#/more/legislators';
    case 'committees': return '#/more/committees';
    case 'committee': return all ? `#/search/committee/${all}` : '#/more/committees';
    case 'alerts': return '#/me/alerts';
    case 'help': return `#/more/help${all ? '/' + all : ''}`;
    default: return '#/';   // Home, More, the full list of steps, the parts kit, a page that is not found
  }
}
// staff7's own names for places staff8 has under another name (an old link, a bookmark, an address typed from staff7): the address
// becomes staff8's before the page is drawn, so the trail, the lit door and Back all speak of staff8's place
const OLD7 = new Set(['me', 'issue-new', 'bill-issues', 'done', 'explore']);
function oldAddress(rt) {
  if (!(OLD7.has(rt.name) || (rt.name === 'more' && rt.parts.length))) return '';
  const to = rt.name === 'explore' ? '#/' : placeOf(rt.hash);
  return to !== rt.hash && servedHere(to) ? to : '';
}

// ---- Home, two ways: ?home=guide|list, kept for the tab ----
const HK = 'hiphi8_home';
function readVariant() {
  const q = new URLSearchParams(location.search).get('home');
  if (q === 'guide' || q === 'list') { try { sessionStorage.setItem(HK, q); } catch { /* the address still says it */ } return q; }
  try { const s = sessionStorage.getItem(HK); if (s === 'guide' || s === 'list') return s; } catch { /* guide */ }
  return 'guide';
}
const variantHref = v => { const u = new URL(location.href); u.searchParams.set('home', v); return u.pathname + u.search + u.hash; };
function setVariant(v) {
  ctx.homeVariant = v; try { sessionStorage.setItem(HK, v); } catch { /* kept in the address */ }
  try { history.replaceState(history.state, '', variantHref(v)); } catch { /* the address stays */ }
  drawBand(); draw({ soft: true });
}

// ---- the trail: where the person has been in this tab, so Back names and goes to the screen they came from, with its scroll ----
// Each page opened is one entry; its place is written to history.state (t8), so the Back link, the X, Escape, the browser's own Back and a reload all agree.
const TK = 'hiphi8_trail', CAP = 60;
const trail = (() => {
  try { const t = JSON.parse(sessionStorage.getItem(TK)), nav = performance.getEntriesByType?.('navigation')[0];
    if (t && Array.isArray(t.s) && Number.isInteger(t.i) && Number.isInteger(t.o) && nav && nav.type !== 'navigate') return t; } catch { /* a fresh trail */ }
  return { s: [], i: -1, o: 0 };   // s: [{ h, name, y }]; i: the entry shown; o: how many oldest entries were dropped
})();
const saveTrail = () => { try { sessionStorage.setItem(TK, JSON.stringify(trail)); } catch { /* the trail still works in memory */ } };
try { history.scrollRestoration = 'manual'; } catch { /* the frame restores scroll itself */ }
function track(rt) {
  const h = rt.hash, name = own(NAMES, rt.name) ? NAMES[rt.name] : 'the page', st = history.state, k = st && Number.isInteger(st.t8) ? st.t8 - trail.o : -1;
  let trav = false;
  if (k >= 0 && k < trail.s.length && trail.s[k].h === h) { trav = k !== trail.i || first; trail.i = k; }   // an entry we know: Back, Forward or a reload
  else if (replacing && trail.i >= 0) { trail.s[trail.i] = { h, name, y: 0 }; trail.s.length = trail.i + 1; }
  else if (trail.i >= 0 && trail.s[trail.i].h === h) { /* the same page drawn again */ }
  else { trail.s.length = trail.i + 1; trail.s.push({ h, name, y: 0 }); trail.i = trail.s.length - 1; if (trail.s.length > CAP) { trail.s.shift(); trail.o++; trail.i--; } }
  replacing = false; saveTrail();
  try { history.replaceState({ ...(history.state || {}), t8: trail.o + trail.i }, ''); } catch { /* the address stays as it is */ }
  return trav;
}
const inFlow = h => /^#\/(do\/|later|letter\/)/.test(h);
function backTarget() {
  const rt = parse();
  let j = trail.i - 1;
  // beside the List Home's list, Back and Close leave the picked step for the overview, not for the step picked before it; and a page
  // the frame could not draw (not found, a step that is done, a broken page) is never a place to go back to (R-430 CODE-6)
  while (j >= 0 && (trail.s[j].dead || trail.s[j].h === rt.hash || (ctx.inPane && inFlow(rt.hash) && /^#\/(do|letter)\//.test(trail.s[j].h)))) j--;   // the step picked before, never #/later: a step picked from "Your steps" goes back there (R-430 S6)
  if (j >= 0 && trail.i >= 0) return { h: trail.s[j].h, name: trail.s[j].name, steps: trail.i - j };
  return { ...natural(rt), steps: 0 };
}
let scrollT = 0;
addEventListener('scroll', () => { const e = trail.s[trail.i]; if (!e) return; e.y = Math.round(scrollY); clearTimeout(scrollT); scrollT = setTimeout(saveTrail, 200); if (toastOn()) placeToast(); }, { passive: true });

// ---- the pages the frame draws itself ----
const gone = pg => ({ ...pg, gone: true });   // a page with nothing to come back to: the next page's Back skips it
const msgPage = (title, h1, p, extra = '') => ({ title, html: `<div class="wrap"><div class="msg"><h1>${esc(h1)}</h1>${p ? `<p>${esc(p)}</p>` : ''}${extra}</div></div>` });
const notFound = () => gone(msgPage('Page not found', 'We could not find that page.', 'The link may be old or mistyped.', `<p>${btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' })}</p>`));
const stepGone = () => gone(msgPage('Step done', 'That step is done or no longer yours.', 'It may have been finished by you or a teammate, or handed to someone else. Your open steps are on Home.', `<p>${btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' })}</p>`));
const inStaff7 = s => msgPage(s.verb || 'A step', DEMO ? 'This one is done in staff7' : 'This one is done in the old app', `${s.verb || 'This step'} · ${s.name || ''}${s.no ? ' · ' + s.no : ''}. ${DEMO ? 'It opens there as you, in the same practice copy.' : 'It opens there as you.'}`,
  `<p class="msg-acts">${btn({ label: DEMO ? 'Open it in staff7' : 'Open it in the old app', kind: 'filled', href: ctx.staff7('#/do/' + encodeURIComponent(s.id)) })}${btn({ label: ctx.backLabel(), kind: 'link', href: ctx.backHref(), attrs: 'data-back' })}</p>`);
const broke = () => gone(msgPage('Something went wrong', 'This page hit a problem.', 'Nothing was lost. Go back and try again.', `<p>${btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' })}</p>`));
const peoplePage = () => ({ title: 'Pick a practice person', html: `<div class="wrap"><div class="msg"><h1>No practice person ${esc(unknown)}.</h1><p>Pick one of these.</p><ul class="pick">${people.map(a =>
  `<li><a class="btn quiet" href="?demo=1&as=${encodeURIComponent(a.initials)}">${avatar(a, { small: true })}<span>${esc(a.full_name)} · ${esc(a.initials)}</span></a></li>`).join('')}</ul></div></div>` });

/** A step (#/do/<id>) goes to the module that owns its kind; route.step is the open step, or null when it is no longer open.
 *  A testimony id (t-...) that is no longer open is still offered to letter.js, and any other to act.js: either may draw its
 *  finished state, or return null for the frame's "That step is done or no longer yours." */
function resolve(rt) {
  if (rt.name === 'do') {
    if (!rt.id) return notFound();
    if (rt.id === 'leads') { const r2 = parse('#/team/changes'); r2.hash = rt.hash; return resolve(r2); }   // staff7's address for the admins' look-over
    const s = ctx.step(rt.id); rt.step = s;
    if (s && !LETTER_KINDS.has(s.kind) && !ACT_KINDS.has(s.kind)) {
      // a step of another kind is drawn by the page that owns it, at this address (R-431): the admins' look-over of lead changes is
      // Team's, a new issue to finish or publish is the issue's page, and a row that names its own place (href) is drawn by that place
      const to = s.kind === 'leads' ? '#/team/changes' : s.kind === 'finish' || s.kind === 'publish' ? `#/issue/${encodeURIComponent(String(s.id).replace(/^(fi|pi)-/, ''))}`
        : s.href ? placeOf(s.href) : '';
      const r2 = to ? parse(to) : null;
      if (r2 && r2.name !== 'do' && servedHere(to)) { r2.hash = rt.hash; r2.step = s; return resolve(r2); }
      return inStaff7(s);
    }
    const mod = (s ? LETTER_KINDS.has(s.kind) : /^t-/.test(rt.id)) ? letter : act;
    return mod.page(rt, ctx) || stepGone();
  }
  const mod = own(PAGES, rt.name) ? PAGES[rt.name] : null;
  return (mod && mod.page(rt, ctx)) || notFound();
}

// ---- the bar (drawn once; each draw only moves the lit door) ----
function drawBar() {
  const me = ctx.me, name = me?.full_name || 'You';
  $('bar-slot').innerHTML = `<header class="bar"><div class="bar-in">
    <a class="logo" href="#/" aria-label="${SITE}, Home"><span>HIPHI</span><small>Tracker</small></a>
    <nav class="doors" aria-label="Main">${DOORS.filter(d => d[0] !== 'search').map(([k, n, , h]) => `<a href="${h}" data-door="${k}">${n}</a>`).join('')}</nav>
    <form class="find" id="findForm" role="search"><label class="vh" for="findIn">Find a bill, issue or person</label>${ic('search')}<input id="findIn" type="search" placeholder="Find a bill, issue or person" autocomplete="off" spellcheck="false" aria-keyshortcuts="/"><kbd aria-hidden="true">/</kbd><div class="find-panel" id="findPanel" hidden></div></form>
    <button class="me" id="meBtn" type="button" aria-haspopup="dialog" aria-expanded="false" aria-label="${esc(name)}, ${DEMO ? 'practice person. ' : ''}Open the menu">${avatar(me)}</button>
  </div></header>
  <nav class="tabbar" aria-label="Main">${DOORS.map(([k, n, i, h]) => `<a href="${h}" data-door="${k}">${ic(i)}<span>${n}</span></a>`).join('')}</nav>`;
  $('findForm').addEventListener('submit', e => { e.preventDefault(); const v = $('findIn').value.trim(); ctx.go('#/search' + (v ? '?q=' + encodeURIComponent(v) : '')); });
  $('meBtn').addEventListener('click', () => toggleMenu($('meBtn')));
  findForm = $('findForm'); findHome = findForm.parentNode; findNext = $('meBtn');
  // the More tab pressed again on the More page goes to its search box (a phone's one tap to search, once More is open)
  document.querySelector('#bar-slot .tabbar [data-door="more"]')?.addEventListener('click', e => {
    const rt = parse(), box = $('findIn');
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || rt.name !== 'more' || rt.parts.length || !vis(box) || !main.contains(box)) return;
    e.preventDefault(); scrollTo(0, 0); box.focus();
  });
  // search.js may take the box over (suggestions under it): export function bindBox({ input, panel, form, ctx })
  try { search.bindBox?.({ input: $('findIn'), panel: $('findPanel'), form: $('findForm'), ctx }); } catch (e) { console.error(e); }
  fitFind();
}
// every search box (the bar's, the one More lends it on a phone, the Search page's own) says one ask, parts.js FIND_WORDS: the whole ask
// where it fits and fewer words where the box is narrower (the bar's box from 900 up to 1040 wide, the Search page's at 320), so no width
// cuts it mid-word ("Find a bill, issue or p": R-430 fix round 2, F3; R-431 review STRUCT-9). Measured in the box's own font, after every
// draw, again when the fonts land and on a resize; the label a screen reader hears and the "/" hint stay as they are.
let pen = null;
function fitBox(box) {
  if (!box || !box.offsetWidth) return;   // not on screen (a phone's bar; the bar's box on Search's own page)
  const s = getComputedStyle(box), room = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((n, k) => n - parseFloat(s[k]), box.offsetWidth);   // from the outer width: newer Chromes (157 on) leave an input's padding out of clientWidth, older ones count it (R-435)
  pen ||= document.createElement('canvas').getContext('2d');
  if (!pen) return;
  pen.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  const words = FIND_WORDS.find(w => pen.measureText(w).width + 2 <= room) || FIND_WORDS[FIND_WORDS.length - 1];
  if (box.placeholder !== words) box.placeholder = words;
}
function fitFind() { fitBox($('findIn')); fitBox($('srIn')); }
document.fonts?.ready.then(fitFind); document.fonts?.addEventListener?.('loadingdone', fitFind);
/** doorFor(rt, split) -> the door to light: the route's own; for a step, letter or ask page the door of the place Back goes to when that
 *  is Calendar, Bills, Issues, Search or More, else Home; always Home while the List Home's split is on screen. Sort new bills: the door of
 *  the place Back goes to, else Bills (SORT_FROM). Search's own pages say 'search' here (the trail keeps it, so a step opened from Search
 *  still says so); lightDoor() turns it into the door the width shows. */
function doorFor(rt, split) {
  const sort = rt.name === 'sort';
  if (!STEPPY.has(rt.name) && !sort) return doorName(rt.name);
  if (split) return 'home';
  const t = backTarget(), e = t.steps > 0 ? trail.s[trail.i - t.steps] : null;
  const from = e ? (e.door != null ? e.door : doorName(parse(e.h).name)) : '';
  return sort ? (SORT_FROM.has(from) ? from : 'bills') : FROM_DOORS.has(from) ? from : 'home';
}
// Search has no door of its own (R-431): on a phone it is reached from the More tab, which stays lit on its pages; on a laptop the bar's box
// is the way in, and no door is lit
const searchDoor = d => (d === 'search' ? (PHONE.matches ? 'more' : '') : d);

// ---- the bar's one search box, lent to a page on a phone (R-431) ----
// The bar is not shown under 900px, so a phone reaches search from the More page: it holds a slot, <div data-find></div>, and the frame puts
// the bar's own box in it (the same box, with the same suggestions search.js gave it when the bar was drawn: never a second copy). On a
// laptop, or on any page without a slot, the box is back in the bar, in its own place before the person button.
let findForm = null, findHome = null, findNext = null;
function placeFind() {
  const f = findForm; if (!f) return;
  const slot = PHONE.matches ? main.querySelector('[data-find]') : null;
  if (slot) { if (f.parentNode !== slot) slot.appendChild(f); return; }
  if (f.parentNode !== findHome) findHome.insertBefore(f, findNext);
}
function lightDoor(rt, door = doorName(rt.name)) {
  const d = searchDoor(door);
  document.querySelectorAll('#bar-slot [data-door]').forEach(a => { if (a.dataset.door === d) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const box = $('findIn'); if (box && document.activeElement !== box) box.value = rt.name === 'search' ? rt.q.get('q') || '' : '';
  const form = $('findForm'); if (form) form.hidden = rt.name === 'search';   // Search has its own big box; two boxes on one laptop page read as two different searches
  fitFind();   // the box on show, the bar's or the Search page's, in words that fit it
}

// ---- the practice band: one quiet line at the very top ----
const nowWords = () => new Date().toLocaleString('en-US', { timeZone: 'Pacific/Honolulu', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const firstName = a => String(a?.full_name || 'you').trim().split(/\s+/)[0];
function drawBand() {
  const slot = $('band-slot');
  if (!slot.firstChild) {
    // live (R-432): no practice band, only the Home Guide/List choice, in the band's own slim line
    slot.innerHTML = DEMO ? `<aside class="band" aria-label="Practice copy"><div class="band-in"><span class="band-a"><b>Practice copy</b><span class="dot" aria-hidden="true">·</span><time id="bandNow"></time></span>
      <span class="band-b"><span>You are <button type="button" class="band-l" id="bandMe" aria-haspopup="dialog" aria-expanded="false"></button></span><span class="dot" aria-hidden="true">·</span><span class="band-home" role="group" aria-label="Home, two ways">Home: <a id="bandGuide" data-home="guide">Guide</a><span aria-hidden="true"> · </span><a id="bandList" data-home="list">List</a></span><span class="dot" aria-hidden="true">·</span><a id="bandS7" class="band-s7" target="_blank" rel="noopener">Compare in staff7<span class="vh">, opens staff7 in a new tab</span>${ic('external-link', 'out')}</a></span></div></aside>`
      : `<aside class="band" aria-label="Home view"><div class="band-in"><span class="band-b"><span class="band-home" role="group" aria-label="Home, two ways">Home: <a id="bandGuide" data-home="guide">Guide</a><span aria-hidden="true"> · </span><a id="bandList" data-home="list">List</a></span></span></div></aside>`;
    if (DEMO) $('bandMe').addEventListener('click', () => toggleMenu($('bandMe')));
    slot.querySelectorAll('[data-home]').forEach(a => a.addEventListener('click', e => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); setVariant(a.dataset.home); }));
  }
  if (DEMO) {
    $('bandNow').textContent = nowWords();
    $('bandMe').textContent = firstName(ctx.me);
    // the one link to staff7 in staff8 (R-431): the same place there, as the same practice person, in a new tab, while both apps exist
    $('bandS7').href = ctx.staff7(sevenOf(location.hash || '#/'));
  }
  slot.querySelectorAll('[data-home]').forEach(a => { a.href = variantHref(a.dataset.home); if (a.dataset.home === ctx.homeVariant) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
}

// ---- the person menu: the practice person switch, then the person's own places (R-431: no "More in staff7"; the rest is on the More page) ----
// Sign out is greyed, as staff7's initials menu has it (staff7/me_menu.js): the practice copy has nobody signed in; it is made real at the switch.
const MINE = [['My alerts', 'bell', '#/alerts', 'alerts'], ['Help', 'circle-help', '#/help', 'help']];
const SIGN_OUT_NOTE = 'Not in the practice copy';
let menuBy = null;
const switchHref = a => `${location.pathname}?demo=1&as=${encodeURIComponent(a.initials)}${ctx.homeVariant === 'list' ? '&home=list' : ''}#/`;
function openMenu(by) {
  closeMenu(false); menuBy = by;
  const layer = document.createElement('div'); layer.className = 'menu-layer'; layer.id = 'meLayer';
  const here = parse().name;
  layer.innerHTML = `<div class="scrim" data-close></div><div class="menu" id="meMenu" role="dialog" aria-label="${DEMO ? 'Practice person, My alerts and Help' : 'Your menu: My alerts, Help and Sign out'}">
    <div class="menu-top"><h2 class="kick" id="meH">${DEMO ? 'Practice person' : esc(ctx.me?.full_name || 'You')}</h2><button class="xbtn" type="button" data-close aria-label="Close">${ic('x')}</button></div>
    ${DEMO ? `<ul class="menu-people" aria-labelledby="meH">${people.map(a => `<li><a href="${esc(switchHref(a))}"${a.id === ctx.me?.id ? ' aria-current="true"' : ''}>${avatar(a, { small: true })}<span>${esc(a.full_name)}</span>${a.id === ctx.me?.id ? ic('check') : ''}</a></li>`).join('')}</ul>` : ''}
    <ul class="menu-more">${MINE.map(([n, i, h, k]) => `<li><a href="${h}"${here === k ? ' aria-current="page"' : ''}>${ic(i)}<span>${n}</span></a></li>`).join('')}
      <li>${DEMO ? `<button type="button" class="menu-off" aria-disabled="true" aria-describedby="meOff">${ic('log-out')}<span>Sign out<small id="meOff">${SIGN_OUT_NOTE}</small></span></button>`
        : `<button type="button" class="menu-out" id="meOut">${ic('log-out')}<span>Sign out</span></button>`}</li></ul></div>`;
  layer.querySelector('#meOut')?.addEventListener('click', () => { closeMenu(false); DB.logout(); });   // live: found in the layer (not yet in the page, so $() would miss it); the data layer signs out, then hooks.onAuth reloads to the sign-in page
  outLinks(layer); document.body.appendChild(layer);
  by.setAttribute('aria-expanded', 'true');
  const m = $('meMenu'), r = by.getBoundingClientRect();
  if (!PHONE.matches) {   // against the thing that opened it: under it, lined up with its nearer edge
    m.style.top = `${Math.round(r.bottom + 8)}px`;
    if (r.left + r.width / 2 > innerWidth / 2) m.style.right = `${Math.max(12, Math.round(innerWidth - r.right))}px`; else m.style.left = `${Math.max(12, Math.round(r.left))}px`;
    m.style.maxHeight = `${Math.max(240, innerHeight - Math.round(r.bottom) - 24)}px`;
  }
  layer.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) closeMenu();
    else if (e.target.closest('a[href^="#/"]')) setTimeout(() => closeMenu(false), 0);   // a place of this app opens and the menu goes (even when it is the page already showing)
  });
  layer.addEventListener('focusout', e => { if (menuBy && e.relatedTarget && !layer.contains(e.relatedTarget)) closeMenu(false); });
  (m.querySelector('[aria-current]') || m.querySelector('a'))?.focus({ preventScroll: true });
}
function closeMenu(refocus = true) {
  const by = menuBy; if (!by) return; menuBy = null;
  $('meLayer')?.remove(); by.setAttribute('aria-expanded', 'false'); if (refocus) by.focus({ preventScroll: true });
}
const toggleMenu = by => (menuBy === by ? closeMenu() : openMenu(by));
addEventListener('pointerdown', e => { if (menuBy && !e.target.closest?.('#meLayer') && !menuBy.contains(e.target)) closeMenu(false); });
// a page may offer the same menu from its own control (the More page's "You" row on a phone, where the bar and its circle are not shown):
// <button type="button" data-menu aria-haspopup="dialog" aria-expanded="false">
addEventListener('click', e => {
  const b = e.target.closest?.('[data-menu]'); if (!b || !main.contains(b) || e.button !== 0) return;
  e.preventDefault(); toggleMenu(b);
});

// ---- the toast: one line, with Undo when the act can be taken back; it belongs to its page and never covers the filled button ----
// Going to another page closes it, so it never covers the next page and its Undo never acts on a letter no longer in view (R-430 CHK-8).
// The same page at another stage (only ?stage= changed) keeps it, and so does the page an act opens itself: an act raises its toast
// after its ctx.go() (or in the same moment, just before it), so the toast is that page's.
let toastT = 0, undoFn = null, toastPage = '', toastNow = false;
const toastOn = () => !!$('toast')?.classList.contains('on');
const pageOf = h => { const r = parse(h); r.q.delete('stage'); r.q.sort(); const q = r.q.toString(); return `${r.name}/${r.id}${q ? '?' + q : ''}`; };
function placeToast() {
  const el = $('toast'); if (!el) return;
  el.style.bottom = ''; el.style.top = '';
  const hit = () => { const t = el.getBoundingClientRect(); return [...main.querySelectorAll('.btn.filled')].map(b => b.getBoundingClientRect()).find(r => r.width > 0 && r.bottom > t.top && r.top < t.bottom && r.right > t.left && r.left < t.right); };
  let r = hit(); if (!r) return;
  el.style.bottom = `${Math.ceil(innerHeight - r.top) + 12}px`;   // just above the button
  if (el.getBoundingClientRect().top < 8 || hit()) { el.style.bottom = 'auto'; el.style.top = `${Math.ceil(r.bottom) + 12}px`; }   // no room above: just under it
}
function hideToast() {
  clearTimeout(toastT); undoFn = null; $('toast')?.classList.remove('on');
  if (document.activeElement?.id === 'toastUndo') headFocus();   // the Undo it was on is going: the page's heading takes the focus, never the body (R-430 CODE-2)
}
/** toast(text, { undo, ms }): undo is a function (it may be async); with it the toast shows an Undo button and stays 10 seconds
 *  (5 without) on the page it was raised on; going to another page closes it. After Undo runs the frame draws the page again. */
function toast(text, { undo = null, ms } = {}) {
  const el = $('toast'); if (!el) return;
  toastPage = pageOf(location.hash); toastNow = true; setTimeout(() => { toastNow = false; });
  undoFn = typeof undo === 'function' ? undo : null;
  $('toastMsg').textContent = String(text ?? ''); $('toastUndo').hidden = !undoFn;
  el.classList.add('on'); placeToast();
  clearTimeout(toastT); toastT = setTimeout(hideToast, ms ?? (undoFn ? 10000 : 5000));
}
function wireToast() {
  $('toast-slot').innerHTML = '<div class="toast" id="toast" role="status" aria-live="polite"><span id="toastMsg"></span><button class="btn link" type="button" id="toastUndo" hidden>Undo</button></div>';
  $('toastUndo').addEventListener('click', async () => {
    const f = undoFn; hideToast(); if (!f) return;
    try { await f(); } catch (e) { console.error(e); toast((e && e.message) || 'It could not be undone.'); }
    ctx.refresh();
  });
}
hooks.toast = m => toast(m);   // the data layer's own messages

// ---- after every draw, over <main> (the List pane is in it) and the person menu: two passes no page has to remember ----
const S7_WORDS = DEMO ? ', opens staff7 in a new tab' : ', opens the old app in a new tab';
/** outLinks(root): every link to staff7 opens in a new tab, so staff8 stays where it was (R-430 WALKF-4, S1): rel=noopener, the
 *  outside-link mark once (as the Capitol's link has it), and its name ends ", opens staff7 in a new tab". */
function outLinks(root) {
  const links = [...(root.matches?.('a[href*="staff7.html"]') ? [root] : []), ...root.querySelectorAll('a[href*="staff7.html"]')];
  for (const a of links) {
    if (a.dataset.s7) continue;
    a.dataset.s7 = '1'; a.target = '_blank'; a.rel = 'noopener';
    if (!DEMO) a.setAttribute('href', sixOf((a.getAttribute('href') || '').replace(/^.*staff7\.html(?:\?[^#]*)?/, '') || '#/'));   // live: staff7 is practice-only, the old app is staff6
    const p = a.previousElementSibling, kids = [...a.children], last = kids[kids.length - 1];
    if (a.querySelector('svg.ic-external-link') || p?.matches('svg.ic-external-link')) { /* it is marked already: once is enough */ }
    // a trailing "go" arrow becomes the outside mark, in the arrow's own place (two arrows would say one thing twice)
    else if (kids.length > 1 && last.matches('svg.ic-chevron-right, svg.ic-arrow-right')) last.outerHTML = ic('external-link', (last.getAttribute('class') || '').replace(/\bic(-[\w-]+)?\b/g, '').trim());
    // a link laid out as a grid keeps its cells: the mark goes at the end of its words
    else if (/grid/.test(getComputedStyle(a).display)) (kids.filter(c => c.tagName.toLowerCase() !== 'svg').pop() || a).insertAdjacentHTML('beforeend', ic('external-link', 'out'));
    else a.insertAdjacentHTML('beforeend', ic('external-link', 'out'));
    const l = a.getAttribute('aria-label');
    if (l != null) { if (!l.endsWith(S7_WORDS)) a.setAttribute('aria-label', l.replace(/[\s.,]+$/, '') + S7_WORDS); }
    else a.insertAdjacentHTML('beforeend', `<span class="vh">${S7_WORDS}</span>`);
  }
}
// keepTogether(root): a time, a room, a date or a bill number never breaks across lines ("1:10 / PM", "Room / 225": A-8, R-430 C5).
// Each is wrapped in .nw (white-space: nowrap). The words stay exactly as they were, so a screen reader and a test read the same
// text; fields, attributes, code and icons are left alone.
const KEEP = /\b\d{1,2}:\d{2}\s(?:AM|PM)\b|\b[Rr]oom\s\d+[A-Z]?\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s\d{1,2}\b|\b(?:HB|SB|HCR|SCR|HR|SR)\s\d+\b/g;
const KEEP_OFF = 'textarea, input, select, option, script, style, code, pre, svg, [contenteditable], .nw';
const hasKeep = s => { KEEP.lastIndex = 0; return /\d/.test(s) && KEEP.test(s); };
function keepTogether(root) {
  if (!root?.isConnected || root.nodeType !== 1 || root.closest(KEEP_OFF)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) if (hasKeep(n.data) && !n.parentElement.closest(KEEP_OFF)) hits.push(n);
  // every style read first, then every change: one style pass for the whole page, not one per time (All tracked has about 1,400)
  const flexy = hits.map(n => /flex|grid/.test(getComputedStyle(n.parentElement).display));
  for (const [i, n] of hits.entries()) {
    if (flexy[i]) { const box = document.createElement('span'); n.replaceWith(box); box.append(n); }   // a flex item keeps its own spaces
    const s = n.data, frag = document.createDocumentFragment(); let at = 0;
    KEEP.lastIndex = 0;
    for (let m = KEEP.exec(s); m; m = KEEP.exec(s)) {
      if (m.index > at) frag.append(s.slice(at, m.index));
      const nw = document.createElement('span'); nw.className = 'nw'; nw.textContent = m[0]; frag.append(nw); at = m.index + m[0].length;
    }
    if (at < s.length) frag.append(s.slice(at));
    n.replaceWith(frag);
  }
}
const dress = root => { outLinks(root); keepTogether(root); };
// a page that changes its own part later (a filter, a search as you type, an opened panel) gets the same two passes
const mo = new MutationObserver(recs => {
  for (const r of recs) for (const n of r.addedNodes) { if (n.nodeType === 1) dress(n); else if (n.nodeType === 3 && n.parentElement) keepTogether(n.parentElement); }
  mo.takeRecords();   // the passes' own changes need no second look
});
mo.observe(main, { childList: true, subtree: true });

// ---- draw ----
const vis = e => !!e && e.getBoundingClientRect().width > 0;
// beside the List Home's list: Home, a picked step, the later steps, and a letter opened from Waiting on others (R-430 S5)
const splitFor = rt => ctx.homeVariant === 'list' && !PHONE.matches && ['home', 'do', 'later', 'letter'].includes(rt.name);
function drawList(rt, keepTop) {
  const el = $('splitList'); if (!el) return;
  let lp; try { lp = listPane(ctx, rt.hash) || { html: '' }; } catch (e) { console.error(e); lp = { html: '' }; }
  currentList = lp; el.innerHTML = lp.html; if (keepTop != null) el.scrollTop = keepTop;
  try { lp.bind && lp.bind(el); } catch (e) { console.error(e); }
  dress(el);
}

// the focus through a redraw in place: the same control, else the page's heading; never the body (R-430 CODE-2, WALKF-12)
let lastIn = null;   // the last thing in <main> that had the focus, and how to find it again
main.addEventListener('focusin', e => { lastIn = { el: e.target, d: describe(e.target) }; });
/** describe(el) -> how to find a control again in a new drawing: its id, its link, its data-act and place among those, its summary */
function describe(a) {
  const d = { id: a.id || '', href: a.tagName === 'A' ? a.getAttribute('href') || '' : '' };
  if (a.dataset?.act) { d.act = a.dataset.act; d.n = [...main.querySelectorAll('[data-act]')].filter(x => x.dataset.act === d.act).indexOf(a); }
  if (a.tagName === 'SUMMARY') { d.sum = a.textContent.trim(); d.n = [...main.querySelectorAll('summary')].indexOf(a); }
  return d;
}
function focusNow() {
  const a = document.activeElement;
  if (a === main) return null;                                            // <main> itself (after "Skip to content") keeps it
  if (a && a !== document.body && main.contains(a)) return describe(a);
  if (a?.id === 'toastUndo') return { undo: true };
  // the page took the focus away itself (a button disabled, or drawn again, while it sends): where it was still counts
  if ((!a || a === document.body) && lastIn && (!lastIn.el.isConnected || lastIn.el.disabled || !vis(lastIn.el))) return lastIn.d;
  return null;
}
function findAgain(k) {
  if (!k || k.undo) return null;
  const ok = e => !!e && main.contains(e) && vis(e) && !e.disabled;
  if (k.id) { const e = document.getElementById(k.id); if (ok(e)) return e; }
  if (k.href) { const e = [...main.querySelectorAll('a[href]')].find(x => x.getAttribute('href') === k.href && ok(x)); if (e) return e; }
  if (k.act) { const all = [...main.querySelectorAll('[data-act]')].filter(x => x.dataset.act === k.act && ok(x)); if (all.length) return all[k.n] || all[0]; }
  if (k.sum != null) { const all = [...main.querySelectorAll('summary')].filter(ok); const e = all.find(x => x.textContent.trim() === k.sum) || all[k.n]; if (e) return e; }
  return null;
}
/** headFocus(): the page's visible h1 takes the focus (read, not ringed) */
function headFocus() {
  const h1 = [...main.querySelectorAll('h1')].find(vis); if (!h1) return;
  if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
  h1.focus({ preventScroll: true });
}
// a page that moves the focus off itself a moment later (the bar's box blurred as the address changes): one frame on, the heading takes it
const holdFocus = () => requestAnimationFrame(() => { const a = document.activeElement; if (!a || a === document.body) headFocus(); });

// what was typed and not yet sent goes back in its field after the minute's redraw or a resize (R-430 CODE-1). A field is found again by
// its id, else its name, else a data- attribute, else its place among <main>'s fields; it then fires 'input', so the page's own logic
// (a Send that needs words, a count) follows.
const FIELDS = 'input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]):not([type=file]), textarea, select';
const checkable = f => f.type === 'checkbox' || f.type === 'radio';
const dirty = f => checkable(f) ? f.checked !== f.defaultChecked : f.tagName === 'SELECT' ? [...f.options].some(o => o.selected !== o.defaultSelected) : f.value !== f.defaultValue;
function fieldKeys() {
  const n = new Map();
  return [...main.querySelectorAll(FIELDS)].map((f, i) => {
    const d = [...f.attributes].find(x => x.name.startsWith('data-'));
    const k = f.id ? '#' + f.id : f.name ? `n:${f.name}${checkable(f) ? '=' + f.value : ''}` : d ? `d:${d.name}=${d.value}` : `i:${i}`;
    const c = n.get(k) || 0; n.set(k, c + 1);
    return [c ? `${k}~${c}` : k, f];
  });
}
function takeFields() {
  const a = document.activeElement, out = new Map();
  for (const [k, f] of fieldKeys()) {
    if (f !== a && !dirty(f)) continue;
    const s = { v: f.value, c: f.checked, focus: f === a, top: f.scrollTop, sel: f.tagName === 'SELECT' ? [...f.options].map(o => o.selected) : null };
    try { if (f.selectionStart != null) Object.assign(s, { ss: f.selectionStart, se: f.selectionEnd, sd: f.selectionDirection }); } catch { /* this kind has no caret */ }
    out.set(k, s);
  }
  return out;
}
/** putFields(saved) -> the field that had the focus, now with its words and caret back (or null) */
function putFields(saved) {
  let focus = null;
  if (!saved?.size) return focus;
  for (const [k, f] of fieldKeys()) {
    const s = saved.get(k); if (!s) continue;
    let moved = false;
    if (checkable(f)) { if (f.checked !== s.c) { f.checked = s.c; moved = true; } }
    else if (s.sel) { if (s.sel.length === f.options.length) s.sel.forEach((on, i) => { if (f.options[i].selected !== on) { f.options[i].selected = on; moved = true; } }); }
    else if (f.value !== s.v) { f.value = s.v; moved = true; }
    if (s.ss != null) { try { f.setSelectionRange(s.ss, s.se, s.sd); } catch { /* this kind has no caret */ } }
    if (s.top) f.scrollTop = s.top;
    if (moved) f.dispatchEvent(new Event('input', { bubbles: true }));
    if (s.focus && vis(f)) focus = f;
  }
  return focus;
}

/** draw({ soft, fields }): soft is a redraw in place (the minute, refresh(), a resize across 900px): no new trail entry, scroll, focus
 *  and open folds kept. fields (the minute, a resize): what was typed and not yet sent goes back in (putFields). */
function draw({ soft = false, fields = false } = {}) {
  if (unknown) { const pg = peoplePage(); $('bar-slot').innerHTML = ''; main.innerHTML = pg.html; document.title = `${pg.title} · ${SITE}`; document.documentElement.dataset.ready = '1'; return; }
  if (!soft) replaceOld();   // the database's old link forms (#bill=HB123, #emails ...) become staff8's own address before anything reads it (links.js)
  const moved = soft ? '' : oldAddress(parse());
  if (moved) { try { history.replaceState(history.state, '', moved); } catch { /* the old address stays; the page below is still staff8's */ } }
  const rt = moved && location.hash !== moved ? { ...parse(moved), hash: location.hash } : parse(), split = splitFor(rt), wasList = $('splitList');
  const keep = { y: scrollY, listTop: wasList ? wasList.scrollTop : null, focus: soft ? focusNow() : null, fields: soft && fields ? takeFields() : null,
    folds: soft ? [...main.querySelectorAll('details')].map(d => d.open) : null };
  ctx.phone = PHONE.matches; ctx.inPane = split;
  if (!soft) { closeMenu(false); stepsCache = null; }   // a new page always reads the steps fresh: a write just before (Said no, Approve) changes them (R-430 act builder)
  if (!soft && toastOn() && pageOf(rt.hash) !== toastPage) hideToast();   // another page: the toast and its Undo stay with the page they were for (R-430 CHK-8)
  const trav = soft ? false : track(rt);
  let pg; try { pg = resolve(rt); } catch (e) { console.error(e); pg = broke(); }
  current = pg; currentList = null;
  const entry = trail.s[trail.i];
  // a page with nothing to come back to (the frame's own, or a page's "... not found"): the next page's Back skips it (R-430 CODE-6)
  if (entry) { if (!soft && pg.name) entry.name = pg.name; entry.dead = !!pg.gone || /\bnot found\b/i.test(pg.title || ''); }
  main.innerHTML = split ? `<div class="split"><aside class="split-list" id="splitList" aria-label="Your steps"></aside><section class="split-pane" id="splitPane">${pg.html}</section></div>` : pg.html;
  placeFind();
  main.dataset.route = rt.name; main.classList.toggle('enter', !soft && !first);
  document.title = `${pg.title || SITE} · ${SITE}`;
  const door = doorFor(rt, split); lightDoor(rt, door); if (entry) entry.door = door;
  saveTrail(); drawBand();
  if (split) drawList(rt, keep.listTop);
  try { pg.bind && pg.bind(split ? $('splitPane') : main); } catch (e) { console.error(e); }
  dress(main);
  const h1 = [...main.querySelectorAll('h1')].find(vis); if (h1 && !h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
  if (soft) {
    if (keep.folds) { const now = [...main.querySelectorAll('details')]; if (now.length === keep.folds.length) now.forEach((d, i) => { d.open = keep.folds[i]; }); }
    const again = putFields(keep.fields) || findAgain(keep.focus);
    if (again) again.focus({ preventScroll: true }); else if (keep.focus && h1) h1.focus({ preventScroll: true });   // the thing that had the focus is gone: the heading takes it, never the page body
    scrollTo(0, keep.y);
  } else {
    const from = leftFrom || (trav ? lastHash : ''), opener = from && from !== rt.hash && [...main.querySelectorAll('a[href]')].find(x => x.getAttribute('href') === from && vis(x));
    scrollTo(0, trav ? trail.s[trail.i]?.y || 0 : 0);
    if (opener) opener.focus({ preventScroll: true });   // after Back: the row that opened the page
    else if (!first && h1) h1.focus({ preventScroll: true });
    leftFrom = '';
  }
  if (soft ? keep.focus : !first) holdFocus();
  if (toastOn()) placeToast();
  mo.takeRecords();   // dress(main) has seen this drawing
  lastHash = rt.hash; first = false; document.documentElement.dataset.ready = '1';
}

// ---- the minute: the clock words move on every page, and nothing typed is lost (R-430 CODE-1) ----
// While a field has the focus the page is never drawn again under the fingers: only the band, the List Home's list (it holds no
// fields) and the page's clocks and due boxes (parts.js retime) move. Otherwise the page is drawn again in place and what was typed goes back in. Held, being sent, or an Undo on offer: the
// page waits for the next minute.
function typing() { const a = document.activeElement; return !!a && main.contains(a) && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); }
function held() { return !!main.querySelector('[data-hold], [aria-busy="true"], .is-loading') || (toastOn() && !$('toastUndo').hidden); }
function tick() {
  if (!started || document.visibilityState !== 'visible' || unknown) return;
  stepsCache = null; drawBand();
  const still = typing() || held();
  if (!still && !current?.tick) { draw({ soft: true, fields: true }); return; }
  if (!still) { try { current.tick(); } catch (e) { console.error(e); } }
  try { retime(main); } catch (e) { console.error(e); }   // not drawn again: its clocks and due boxes still say the time left as it is now (R-430 CHK-5)
  const list = $('splitList');
  if (list && !list.contains(document.activeElement)) {
    if (currentList?.tick) { try { currentList.tick(); } catch (e) { console.error(e); } } else drawList(parse(), list.scrollTop);
  }
}

// ---- keys and clicks the frame answers everywhere ----
addEventListener('click', e => {
  const b = e.target.closest?.('[data-back]'); if (!b || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); ctx.back();
});
addEventListener('keydown', e => {
  if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
  const a = document.activeElement, field = a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable);
  if (e.key === 'Escape') {
    if (menuBy) { e.preventDefault(); closeMenu(); return; }
    if (field) return;   // a field keeps its own Escape
    if (main.querySelector('details.pop[open], [data-esc]')) return;   // a page's own open panel closes first (the page answers it)
    if ([...main.querySelectorAll('[data-back]')].some(vis)) { e.preventDefault(); ctx.back(); }
  } else if (e.key === '/' && !field && vis($('findIn'))) { e.preventDefault(); $('findIn').focus(); }
});
addEventListener('pagehide', () => { if (DEMO) savePractice(); }, true);   // savePractice already returns when live; the guard says so
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
addEventListener('resize', () => { if (toastOn()) placeToast(); fitFind(); });

// what the tests reach for
window.__staff8 = { ctx, tick, draw, parse, trail, toast };

function boot() {
  people = S.advocates.filter(a => a.is_active !== false); ctx.people = people;
  const as = DEMO ? new URLSearchParams(location.search).get('as') : null;   // ?as= is the practice person switch: ignored live, where the person is whoever signed in
  if (as) {
    const a = S.advocates.find(x => (x.initials || '').toUpperCase() === as.toUpperCase());
    if (!a) { unknown = as; return; }
    S.me = a; S.follows = new Set(Object.entries(S.followersBy || {}).filter(([, ids]) => ids.includes(a.id)).map(([id]) => id));
  }
  ctx.me = S.me;
}
async function start() {
  // R-432: staff8 runs live. With ?demo=1 it is the practice copy as before; without, it is the real database, behind a sign-in. The test is
  // the data layer's own (DEMO), so staff8 and the data it writes to can never disagree about which one this is.
  const own8 = Promise.all(Object.values(OWN).map(([load, names]) => load().then(m => { for (const n of names) PAGES[n] = m; },
    e => { console.error(e); for (const n of names) PAGES[n] = { page: () => broke() }; })));
  if (!DEMO) {   // set before init: a recovery link is read while the client starts
    hooks.onAuth = () => location.reload();                  // signed in or out: start clean as the new person (or at the sign-in page)
    hooks.onRecovery = () => showSignIn();                   // a recovery link made a session: choose a new password first
  }
  await DB.init();
  if (!DEMO && needsSignIn()) { showSignIn(); return; }
  await DB.loadAll();
  await own8;
  if (!DEMO && (!S.me || S.me.is_active === false)) { notTeammate(); return; }
  await DB.chairAsks().catch(() => {});   // as staff7: a teammate's recorded ask is known (the practice copy answers with none)
  // The Legislature names some committees with "&" ("Water & Land"); the app says "and" (staff7 leg_data plain). Said once here, at the
  // source, so every page that names a committee from S.committees reads the same. Only this page's copy of the data changes.
  for (const c of Object.values(S.committees || {})) if (c && typeof c.name === 'string') c.name = c.name.replace(/\s*&\s*/g, ' and ');
  if (DEMO) { seedAsks(); practiceNoLead(); }   // the practice copy's chair ask (Kevin, SB 2175) and two practice bills nobody leads (practice.js): never live
  boot(); seedPublicV7();                 // the person (?as= when practising), then public mode's rules (live: the lead changes' own reads)
  if (!DEMO) await Promise.resolve(S.leadsReady).catch(() => {});
  ctx.homeVariant = readVariant();
  wireToast();
  if (!unknown) { drawBar(); drawBand(); }
  addEventListener('hashchange', () => draw());
  PHONE.addEventListener('change', () => draw({ soft: true, fields: true }));   // the same page at another width: what was typed stays
  setInterval(tick, 60000);
  started = true;
  draw();
  if (!DEMO) { const w = welcome(); if (w) toast(w); }
}
start().catch(e => { console.error(e); main.innerHTML = `<div class="wrap"><div class="msg"><h1>We could not load ${DEMO ? 'the practice copy' : 'the tracker'}</h1><p>${DEMO ? 'Reload the page to try again.' : 'Check your connection and reload the page to try again.'}</p></div></div>`; });
