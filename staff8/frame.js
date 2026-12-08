// staff8's frame (foundation; R-430 spec sections 3 and 4): boots the practice data exactly as staff7 does, then owns the bar, the practice
// band, the routes, the title, focus, Back (a remembered trail), scroll, the minute tick, the toast and the person menu.
// Every page module exports page(route, ctx) -> { title, html, bind?(root), tick?(), name? } and owns its own layout inside <main>.
import { S, DB, DEMO, hooks, savePractice, seedPublicV7 } from '../staff6/data.js';
import { stepsFor } from '../staff7/steps.js';
import { seedAsks } from '../staff7/ask_data.js';
import { esc, btn, ic, avatar } from './parts.js';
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
const DOOR_OF = { home: 'home', later: 'home', do: 'home', letter: 'home', ask: 'home', vice: 'home', calendar: 'calendar', hearing: 'calendar', bills: 'bills', bill: 'bills', issues: 'issues', issue: 'issues', search: 'search' };
const DOORS = [['home', 'Home', 'house', '#/'], ['calendar', 'Calendar', 'calendar', '#/calendar'], ['bills', 'Bills', 'scroll-text', '#/bills'], ['issues', 'Issues', 'layers', '#/issues'], ['search', 'Search', 'search', '#/search']];
const LETTER_KINDS = new Set(['write', 'resubmit', 'approve', 'second', 'file', 'missed', 'stale']);
const ACT_KINDS = new Set(['ask', 'chairfu', 'decide', 'check', 'place']);
// what a later page calls this one in "Back to ..." (a page may give its own with `name` in what it returns), and where Back goes when nothing came before
const NAMES = { home: 'Home', later: 'your steps', do: 'the step', letter: 'the letter', ask: 'the ask', vice: 'the ask', calendar: 'Calendar', hearing: 'the hearing', bills: 'Bills', bill: 'the bill', issues: 'Issues', issue: 'the issue', search: 'Search', kit: 'the parts kit' };
const natural = rt => rt.name === 'bill' ? { h: '#/bills', name: 'Bills' } : rt.name === 'issue' ? { h: '#/issues', name: 'Issues' }
  : rt.name === 'hearing' || (rt.name === 'calendar' && rt.parts.length) ? { h: '#/calendar', name: 'Calendar' } : { h: '#/', name: 'Home' };

/** parse(hash) -> route = { name, parts, id, q, hash }. "#/" is home; parts are the decoded pieces after the name; id is parts joined
 *  with "/"; q is the URLSearchParams after the hash's own "?". An address that cannot be read is { name: 'missing' }. */
function parse(hash = location.hash) {
  const h = !hash || hash === '#' ? '#/' : hash, [path, ...qr] = h.replace(/^#\/?/, '').split('?'), q = new URLSearchParams(qr.join('?'));
  let parts; try { parts = path.split('/').filter(x => x !== '').map(decodeURIComponent); } catch { return { name: 'missing', parts: [], id: '', q, hash: h }; }
  const name = parts.shift() || 'home';
  return { name, parts, id: parts.join('/'), q, hash: h };
}

// ---- ctx: what every page is handed ----
let people = [], unknown = '', stepsCache = null, current = null, currentList = null, first = true, lastHash = '', leftFrom = '', replacing = false;
const ctx = {
  S, DB, me: null, people: [], phone: PHONE.matches, inPane: false, homeVariant: 'guide',
  /** my open steps (staff7's stepsFor(me)), worked out once and kept until refresh() or the next minute */
  steps() { return stepsCache || (stepsCache = ctx.me ? stepsFor(ctx.me) : []); },
  step(id) { return ctx.steps().find(s => s.id === id) || null; },
  /** go(hash, { replace }): open a page; replace: take this page's place in Back's trail */
  go(hash, { replace = false } = {}) {
    if ((location.hash || '#/') === hash) { draw(); return; }
    if (replace) { replacing = true; location.replace(hash); } else location.hash = hash;
  },
  back() { const t = backTarget(); leftFrom = parse().hash; if (t.steps > 0) history.go(-t.steps); else { replacing = true; location.replace(t.h); } },
  backLabel() { return `Back to ${backTarget().name}`; },
  backHref() { return backTarget().h; },
  toast(text, opts) { toast(text, opts); },
  /** refresh(): the data changed; work the steps out again and draw this page again in place (scroll and focus kept) */
  refresh() { stepsCache = null; draw({ soft: true }); },
  /** staff7(hash) -> the address of the same place in staff7, as the same practice person */
  staff7(hash = '#/') { return `staff7.html?demo=1${ctx.me?.initials ? '&as=' + encodeURIComponent(ctx.me.initials) : ''}${hash}`; },
};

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
  const h = rt.hash, name = NAMES[rt.name] || 'the page', st = history.state, k = st && Number.isInteger(st.t8) ? st.t8 - trail.o : -1;
  let trav = false;
  if (k >= 0 && k < trail.s.length && trail.s[k].h === h) { trav = k !== trail.i || first; trail.i = k; }   // an entry we know: Back, Forward or a reload
  else if (replacing && trail.i >= 0) { trail.s[trail.i] = { h, name, y: 0 }; trail.s.length = trail.i + 1; }
  else if (trail.i >= 0 && trail.s[trail.i].h === h) { /* the same page drawn again */ }
  else { trail.s.length = trail.i + 1; trail.s.push({ h, name, y: 0 }); trail.i = trail.s.length - 1; if (trail.s.length > CAP) { trail.s.shift(); trail.o++; trail.i--; } }
  replacing = false; saveTrail();
  try { history.replaceState({ ...(history.state || {}), t8: trail.o + trail.i }, ''); } catch { /* the address stays as it is */ }
  return trav;
}
const inFlow = h => /^#\/(do\/|later)/.test(h);
function backTarget() {
  const rt = parse();
  let j = trail.i - 1;
  // beside the List Home's list, Back and Close leave the picked step for the overview, not for the step picked before it
  while (j >= 0 && (trail.s[j].h === rt.hash || (ctx.inPane && inFlow(rt.hash) && inFlow(trail.s[j].h)))) j--;
  if (j >= 0 && trail.i >= 0) return { h: trail.s[j].h, name: trail.s[j].name, steps: trail.i - j };
  return { ...natural(rt), steps: 0 };
}
let scrollT = 0;
addEventListener('scroll', () => { const e = trail.s[trail.i]; if (!e) return; e.y = Math.round(scrollY); clearTimeout(scrollT); scrollT = setTimeout(saveTrail, 200); if (toastOn()) placeToast(); }, { passive: true });

// ---- the pages the frame draws itself ----
const msgPage = (title, h1, p, extra = '') => ({ title, html: `<div class="wrap"><div class="msg"><h1>${esc(h1)}</h1>${p ? `<p>${esc(p)}</p>` : ''}${extra}</div></div>` });
const notFound = () => msgPage('Page not found', 'We could not find that page.', 'The link may be old or mistyped.', `<p>${btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' })}</p>`);
const stepGone = () => msgPage('Step done', 'That step is done or no longer yours.', 'It may have been finished by you or a teammate, or handed to someone else. Your open steps are on Home.', `<p>${btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' })}</p>`);
const inStaff7 = s => msgPage(s.verb || 'A step', 'This one is done in staff7', `${s.verb || 'This step'} · ${s.name || ''}${s.no ? ' · ' + s.no : ''}. It opens there as you, in the same practice copy.`,
  `<p class="msg-acts">${btn({ label: 'Open it in staff7', kind: 'filled', href: ctx.staff7('#/do/' + encodeURIComponent(s.id)) })}${btn({ label: ctx.backLabel(), kind: 'link', href: ctx.backHref(), attrs: 'data-back' })}</p>`);
const broke = () => msgPage('Something went wrong', 'This page hit a problem.', 'Nothing was lost. Go back and try again.', `<p>${btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' })}</p>`);
const peoplePage = () => ({ title: 'Pick a practice person', html: `<div class="wrap"><div class="msg"><h1>No practice person ${esc(unknown)}.</h1><p>Pick one of these.</p><ul class="pick">${people.map(a =>
  `<li><a class="btn quiet" href="?demo=1&as=${encodeURIComponent(a.initials)}">${avatar(a, { small: true })}<span>${esc(a.full_name)} · ${esc(a.initials)}</span></a></li>`).join('')}</ul></div></div>` });

/** A step (#/do/<id>) goes to the module that owns its kind; route.step is the open step, or null when it is no longer open.
 *  A testimony id (t-...) that is no longer open is still offered to letter.js, and any other to act.js: either may draw its
 *  finished state, or return null for the frame's "That step is done or no longer yours." */
function resolve(rt) {
  if (rt.name === 'do') {
    if (!rt.id) return notFound();
    const s = ctx.step(rt.id); rt.step = s;
    if (s && !LETTER_KINDS.has(s.kind) && !ACT_KINDS.has(s.kind)) return inStaff7(s);
    const mod = (s ? LETTER_KINDS.has(s.kind) : /^t-/.test(rt.id)) ? letter : act;
    return mod.page(rt, ctx) || stepGone();
  }
  const mod = PAGES[rt.name];
  return (mod && mod.page(rt, ctx)) || notFound();
}

// ---- the bar (drawn once; each draw only moves the lit door) ----
function drawBar() {
  const me = ctx.me, name = me?.full_name || 'You';
  $('bar-slot').innerHTML = `<header class="bar"><div class="bar-in">
    <a class="logo" href="#/" aria-label="${SITE}, Home"><span>HIPHI</span><small>Tracker</small></a>
    <nav class="doors" aria-label="Main">${DOORS.filter(d => d[0] !== 'search').map(([k, n, , h]) => `<a href="${h}" data-door="${k}">${n}</a>`).join('')}</nav>
    <form class="find" id="findForm" role="search"><label class="vh" for="findIn">Find a bill, issue or person</label>${ic('search')}<input id="findIn" type="search" placeholder="Find a bill, issue or person" autocomplete="off" spellcheck="false" aria-keyshortcuts="/"><kbd aria-hidden="true">/</kbd><div class="find-panel" id="findPanel" hidden></div></form>
    <button class="me" id="meBtn" type="button" aria-haspopup="dialog" aria-expanded="false" aria-label="${esc(name)}, practice person. Open the menu">${avatar(me)}</button>
  </div></header>
  <nav class="tabbar" aria-label="Main">${DOORS.map(([k, n, i, h]) => `<a href="${h}" data-door="${k}">${ic(i)}<span>${n}</span></a>`).join('')}</nav>`;
  $('findForm').addEventListener('submit', e => { e.preventDefault(); const v = $('findIn').value.trim(); ctx.go('#/search' + (v ? '?q=' + encodeURIComponent(v) : '')); });
  $('meBtn').addEventListener('click', () => toggleMenu($('meBtn')));
  // search.js may take the box over (suggestions under it): export function bindBox({ input, panel, form, ctx })
  try { search.bindBox?.({ input: $('findIn'), panel: $('findPanel'), form: $('findForm'), ctx }); } catch (e) { console.error(e); }
}
function lightDoor(rt) {
  const door = DOOR_OF[rt.name] || '';
  document.querySelectorAll('#bar-slot [data-door]').forEach(a => { if (a.dataset.door === door) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const box = $('findIn'); if (box && document.activeElement !== box) box.value = rt.name === 'search' ? rt.q.get('q') || '' : '';
  const form = $('findForm'); if (form) form.hidden = rt.name === 'search';   // Search has its own big box; two boxes on one laptop page read as two different searches
}

// ---- the practice band: one quiet line at the very top ----
const nowWords = () => new Date().toLocaleString('en-US', { timeZone: 'Pacific/Honolulu', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const firstName = a => String(a?.full_name || 'you').trim().split(/\s+/)[0];
function drawBand() {
  const slot = $('band-slot');
  if (!slot.firstChild) {
    slot.innerHTML = `<aside class="band" aria-label="Practice copy"><div class="band-in"><span class="band-a"><b>Practice copy</b><span class="dot" aria-hidden="true">·</span><time id="bandNow"></time></span>
      <span class="band-b"><span>You are <button type="button" class="band-l" id="bandMe" aria-haspopup="dialog" aria-expanded="false"></button></span><span class="dot" aria-hidden="true">·</span><span class="band-home" role="group" aria-label="Home, two ways">Home: <a id="bandGuide" data-home="guide">Guide</a><span aria-hidden="true"> · </span><a id="bandList" data-home="list">List</a></span></span></div></aside>`;
    $('bandMe').addEventListener('click', () => toggleMenu($('bandMe')));
    slot.querySelectorAll('[data-home]').forEach(a => a.addEventListener('click', e => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); setVariant(a.dataset.home); }));
  }
  $('bandNow').textContent = nowWords();
  $('bandMe').textContent = firstName(ctx.me);
  slot.querySelectorAll('[data-home]').forEach(a => { a.href = variantHref(a.dataset.home); if (a.dataset.home === ctx.homeVariant) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
}

// ---- the person menu: the practice person switch, and the places that live in staff7 ----
const MORE = [['Team', 'users', '#/team'], ['Sort new bills', 'inbox', '#/issues/new'], ['Public words', 'globe', '#/public'], ['Legislators', 'user', '#/more/legislators'], ['My alerts', 'bell', '#/me/alerts'], ['Help', 'circle-help', '#/more/help']];
let menuBy = null;
const switchHref = a => `${location.pathname}?demo=1&as=${encodeURIComponent(a.initials)}${ctx.homeVariant === 'list' ? '&home=list' : ''}#/`;
function openMenu(by) {
  closeMenu(false); menuBy = by;
  const layer = document.createElement('div'); layer.className = 'menu-layer'; layer.id = 'meLayer';
  layer.innerHTML = `<div class="scrim" data-close></div><div class="menu" id="meMenu" role="dialog" aria-label="Practice person, and more in staff7">
    <div class="menu-top"><h2 class="kick" id="meH">Practice person</h2><button class="xbtn" type="button" data-close aria-label="Close">${ic('x')}</button></div>
    <ul class="menu-people" aria-labelledby="meH">${people.map(a => `<li><a href="${esc(switchHref(a))}"${a.id === ctx.me?.id ? ' aria-current="true"' : ''}>${avatar(a, { small: true })}<span>${esc(a.full_name)}</span>${a.id === ctx.me?.id ? ic('check') : ''}</a></li>`).join('')}</ul>
    <h2 class="kick" id="moH">More in staff7</h2>
    <ul class="menu-more" aria-labelledby="moH">${MORE.map(([n, i, h]) => `<li><a href="${esc(ctx.staff7(h))}">${ic(i)}<span>${n}</span></a></li>`).join('')}</ul>
    <p class="menu-note">These open in staff7, the earlier practice app, as ${esc(firstName(ctx.me))}.</p></div>`;
  document.body.appendChild(layer);
  by.setAttribute('aria-expanded', 'true');
  const m = $('meMenu'), r = by.getBoundingClientRect();
  if (!PHONE.matches) {   // against the thing that opened it: under it, lined up with its nearer edge
    m.style.top = `${Math.round(r.bottom + 8)}px`;
    if (r.left + r.width / 2 > innerWidth / 2) m.style.right = `${Math.max(12, Math.round(innerWidth - r.right))}px`; else m.style.left = `${Math.max(12, Math.round(r.left))}px`;
    m.style.maxHeight = `${Math.max(240, innerHeight - Math.round(r.bottom) - 24)}px`;
  }
  layer.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeMenu(); });
  layer.addEventListener('focusout', e => { if (menuBy && e.relatedTarget && !layer.contains(e.relatedTarget)) closeMenu(false); });
  (m.querySelector('[aria-current]') || m.querySelector('a'))?.focus({ preventScroll: true });
}
function closeMenu(refocus = true) {
  const by = menuBy; if (!by) return; menuBy = null;
  $('meLayer')?.remove(); by.setAttribute('aria-expanded', 'false'); if (refocus) by.focus({ preventScroll: true });
}
const toggleMenu = by => (menuBy === by ? closeMenu() : openMenu(by));
addEventListener('pointerdown', e => { if (menuBy && !e.target.closest?.('#meLayer') && !menuBy.contains(e.target)) closeMenu(false); });

// ---- the toast: one line, with Undo when the act can be taken back; it stays through a page change and never covers the filled button ----
let toastT = 0, undoFn = null;
const toastOn = () => !!$('toast')?.classList.contains('on');
function placeToast() {
  const el = $('toast'); if (!el) return;
  el.style.bottom = ''; el.style.top = '';
  const hit = () => { const t = el.getBoundingClientRect(); return [...main.querySelectorAll('.btn.filled')].map(b => b.getBoundingClientRect()).find(r => r.width > 0 && r.bottom > t.top && r.top < t.bottom && r.right > t.left && r.left < t.right); };
  let r = hit(); if (!r) return;
  el.style.bottom = `${Math.ceil(innerHeight - r.top) + 12}px`;   // just above the button
  if (el.getBoundingClientRect().top < 8 || hit()) { el.style.bottom = 'auto'; el.style.top = `${Math.ceil(r.bottom) + 12}px`; }   // no room above: just under it
}
function hideToast() { clearTimeout(toastT); undoFn = null; $('toast')?.classList.remove('on'); }
/** toast(text, { undo, ms }): undo is a function (it may be async); with it the toast shows an Undo button and stays 10 seconds
 *  (5 without). After Undo runs the frame draws the page again. */
function toast(text, { undo = null, ms } = {}) {
  const el = $('toast'); if (!el) return;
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

// ---- draw ----
const vis = e => !!e && e.getBoundingClientRect().width > 0;
const splitFor = rt => ctx.homeVariant === 'list' && !PHONE.matches && (rt.name === 'home' || rt.name === 'do' || rt.name === 'later');
function drawList(rt, keepTop) {
  const el = $('splitList'); if (!el) return;
  let lp; try { lp = listPane(ctx, rt.hash) || { html: '' }; } catch (e) { console.error(e); lp = { html: '' }; }
  currentList = lp; el.innerHTML = lp.html; if (keepTop != null) el.scrollTop = keepTop;
  try { lp.bind && lp.bind(el); } catch (e) { console.error(e); }
}
/** draw({ soft }): soft is a redraw in place (the minute, refresh(), a resize across 900px): no new trail entry, scroll, focus and open folds kept. */
function draw({ soft = false } = {}) {
  if (unknown) { const pg = peoplePage(); $('bar-slot').innerHTML = ''; main.innerHTML = pg.html; document.title = `${pg.title} · ${SITE}`; document.documentElement.dataset.ready = '1'; return; }
  const rt = parse(), a = document.activeElement, split = splitFor(rt), wasList = $('splitList');
  const keep = { y: scrollY, listTop: wasList ? wasList.scrollTop : null, id: a && a.id && main.contains(a) ? a.id : '', href: a && a.tagName === 'A' && main.contains(a) ? a.getAttribute('href') : '',
    folds: soft ? [...main.querySelectorAll('details')].map(d => d.open) : null };
  ctx.phone = PHONE.matches; ctx.inPane = split;
  if (!soft) { closeMenu(false); stepsCache = null; }   // a new page always reads the steps fresh: a write just before (Said no, Approve) changes them (R-430 act builder)
  const trav = soft ? false : track(rt);
  let pg; try { pg = resolve(rt); } catch (e) { console.error(e); pg = broke(); }
  current = pg; currentList = null;
  if (!soft && pg.name && trail.s[trail.i]) { trail.s[trail.i].name = pg.name; saveTrail(); }
  main.innerHTML = split ? `<div class="split"><aside class="split-list" id="splitList" aria-label="Your steps"></aside><section class="split-pane" id="splitPane">${pg.html}</section></div>` : pg.html;
  main.dataset.route = rt.name; main.classList.toggle('enter', !soft && !first);
  document.title = `${pg.title || SITE} · ${SITE}`;
  lightDoor(rt); drawBand();
  if (split) drawList(rt, keep.listTop);
  try { pg.bind && pg.bind(split ? $('splitPane') : main); } catch (e) { console.error(e); }
  const h1 = [...main.querySelectorAll('h1')].find(vis); if (h1 && !h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
  if (soft) {
    if (keep.folds) { const now = [...main.querySelectorAll('details')]; if (now.length === keep.folds.length) now.forEach((d, i) => { d.open = keep.folds[i]; }); }
    const again = (keep.id && $(keep.id)) || (keep.href && [...main.querySelectorAll('a[href]')].find(x => x.getAttribute('href') === keep.href && vis(x)));
    if (again) again.focus({ preventScroll: true }); else if ((keep.id || keep.href) && h1) h1.focus({ preventScroll: true });   // the thing that had the focus is gone: the heading takes it, never the page body
    scrollTo(0, keep.y);
  } else {
    const from = leftFrom || (trav ? lastHash : ''), opener = from && from !== rt.hash && [...main.querySelectorAll('a[href]')].find(x => x.getAttribute('href') === from && vis(x));
    scrollTo(0, trav ? trail.s[trail.i]?.y || 0 : 0);
    if (opener) opener.focus({ preventScroll: true });   // after Back: the row that opened the page
    else if (!first && h1) h1.focus({ preventScroll: true });
    leftFrom = '';
  }
  if (toastOn()) placeToast();
  lastHash = rt.hash; first = false; document.documentElement.dataset.ready = '1';
}

// ---- the minute: the page's own tick(), or a redraw in place, and only when nothing is being typed, held or sent ----
const dirty = f => f.matches('input[type=checkbox], input[type=radio]') ? f.checked !== f.defaultChecked : f.tagName === 'SELECT' ? [...f.options].some(o => o.selected !== o.defaultSelected) && f.selectedIndex > 0 : f.value !== f.defaultValue;
function calm() {
  const a = document.activeElement;
  if (a && main.contains(a) && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return false;   // typing
  if ([...main.querySelectorAll('input, textarea, select')].some(dirty)) return false;                                // typed, not yet sent
  if (main.querySelector('[data-hold], [aria-busy="true"], .is-loading')) return false;                               // held or being sent
  if (toastOn() && !$('toastUndo').hidden) return false;                                                              // an Undo is still on offer
  return true;
}
function tick() {
  if (document.visibilityState !== 'visible' || unknown) return;
  stepsCache = null; drawBand();
  if (current?.tick) {
    try { current.tick(); } catch (e) { console.error(e); }
    if ($('splitList')) { if (currentList?.tick) { try { currentList.tick(); } catch (e) { console.error(e); } } else if (calm()) drawList(parse(), $('splitList').scrollTop); }
  } else if (calm()) draw({ soft: true });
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
addEventListener('pagehide', () => savePractice(), true);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
addEventListener('resize', () => { if (toastOn()) placeToast(); });

// what the tests reach for
window.__staff8 = { ctx, tick, draw, parse, trail, toast };

function boot() {
  people = S.advocates.filter(a => a.is_active !== false); ctx.people = people;
  const as = new URLSearchParams(location.search).get('as');
  if (as) {
    const a = S.advocates.find(x => (x.initials || '').toUpperCase() === as.toUpperCase());
    if (!a) { unknown = as; return; }
    S.me = a; S.follows = new Set(Object.entries(S.followersBy || {}).filter(([, ids]) => ids.includes(a.id)).map(([id]) => id));
  }
  ctx.me = S.me;
}
async function start() {
  if (!DEMO) throw new Error('staff8 is practice-only');   // the second lock, before anything is loaded
  await DB.init(); await DB.loadAll();
  await DB.chairAsks().catch(() => {});   // as staff7: a teammate's recorded ask is known (the practice copy answers with none)
  // The Legislature names some committees with "&" ("Water & Land"); the app says "and" (staff7 leg_data plain). Said once here, at the
  // source, so every page that names a committee from S.committees reads the same. Only this page's copy of the data changes.
  for (const c of Object.values(S.committees || {})) if (c && typeof c.name === 'string') c.name = c.name.replace(/\s*&\s*/g, ' and ');
  seedAsks();                            // the practice copy's chair ask (Kevin, SB 2175)
  boot(); seedPublicV7();                 // the person (?as=), then public mode's practice rules, as staff7's start
  ctx.homeVariant = readVariant();
  wireToast();
  if (!unknown) { drawBar(); drawBand(); }
  addEventListener('hashchange', () => draw());
  PHONE.addEventListener('change', () => draw({ soft: true }));
  setInterval(tick, 60000);
  draw();
}
start().catch(e => { console.error(e); main.innerHTML = '<div class="wrap"><div class="msg"><h1>We could not load the practice copy</h1><p>Reload the page to try again.</p></div></div>'; });
