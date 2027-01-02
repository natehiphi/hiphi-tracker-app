// The frame: which page is open, the side leaf, the Undo line, the keyboard, and one place where every press is handled.
// A control says what it does with data-do="verb" (and data-a, data-b). Any screen can add verbs: APP.verbs.nudge = (a, b, el) => {...}
// Screens put themselves in APP.views (a whole view: { draw, play }) and APP.places (a leaf: arg => ({ title, html, ... })). main.js loads them and boots.
import * as W from './words.js';
import * as M from './m.js';
import * as A from './act.js';
import { KIT } from './kit.js';
import { typed, sending } from './keep.js';
import * as L from './links.js';
import * as D from './data2.js';
import { can, hasPlan } from './can.js';
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width:999px)'), EASE = 'cubic-bezier(.3,.05,.15,1)';
const verbs = {}; let at = { v: 'next-up', a: null, line: null, q: {} }, stack = [], came = null, busyUntil = 0, playing = false, undoTimer = 0, acting = false, owed = false;

// ---------- the pages ----------
// APP.page(key, { of, name(a), top?, n?, may?(a), draw(el, at), after?(el, at), scroller?(), leave?() }) puts a page in (CONTRACT.md). key is its address without what follows: 'week', 'bills/issues', 'bill'.
//   of     which of the five places it belongs to: that word is marked in the menu. '' marks none
//   top    its word in the row on top, beside the others of the same place; n() is the number behind it
//   draw   gives back html, or puts it into el itself. el is the box that scrolls; the scroll, the focus and the cursor are kept through every redraw
// OLD: what is known here of the pages that still draw themselves the way Next Up does, by APP.views[key] = { draw(el) }. A file that calls APP.page for one of them takes its place.
const PAGES = {}, twoFirst = () => hasPlan() && phone.matches;
const OLD = {
  'next-up': { of: 'next-up', name: () => 'Next Up', get top() { return twoFirst() ? 'Next Up' : ''; } },
  // My Plan is only for whoever has one (can.js). A sixth word on a laptop; the phone's bar holds five, so there it stands beside Next Up, since both say what to do.
  plan: { get of() { return twoFirst() ? 'next-up' : 'plan'; }, name: () => 'My Plan', get top() { return twoFirst() ? 'My Plan' : ''; } },
  lost: { of: '', name: () => 'Not found' },
};
const info = v => PAGES[v] || OLD[v] || null, idOf = v => `v-${v.replace(/\//g, '-')}`;
// Where a page goes back to when it was opened from nowhere.
const BACK = { bill: 'bills', issue: 'bills/issues', hearing: 'week', legislator: 'legislators', committee: 'committees', coalition: 'coalitions', supporter: 'supporters', teammate: 'team', setup: 'me', 'me/messages': 'me', 'me/alerts': 'me', 'me/help': 'me', 'next-up/all': 'next-up', 'picture/team': 'picture', 'picture/yours': 'picture' };
export const APP = { verbs, views: {}, places: {}, calm, phone, EASE, openJob: null, toSort: 0, under: [], extra: [], onDraw: [], get at() { return at; }, get view() { return at.v; }, get arg() { return at.a; }, get leafId() { return stack.length ? stack[stack.length - 1][0] : null; }, get leafOpen() { return !!stack.length; } };
APP.page = (key, def) => { PAGES[key] = def; APP.views[key] = def; };
APP.hasPlan = () => hasPlan();
/** a verb that saves: a press on it that comes late, on a spot where something else has come to lie, is held once (see unseen) */
const SAVES = new Set(); APP.saves = verb => { SAVES.add(verb); };

APP.fromMore = (id, a) => APP.leaf(id, a);      // theirs.js opens its panel this way
APP.say = t => { const s = $('#say'); s.textContent = s.textContent === t ? `${t}\u00a0` : t; };      // the same words twice are read out twice
APP.rest = ms => { busyUntil = Math.max(busyUntil, performance.now() + ms); }; APP.resting = () => acting || performance.now() < busyUntil;          // ignore presses for a moment, so a double press cannot do two things

// ---------- addresses ----------
// links.js knows them all: #bills?hearing=need, #legislator/last-name, #bill/HB2121/testimony. One that leads nowhere, or to a page that is not for this person, says so and offers the nearest list.
const under = hash => { const h = String(hash).replace(/^#\/?/, '').split('?')[0].toLowerCase(); return h ? APP.under.find(x => x.at === h && x.on()) : null; };      // a panel with an address opens over Next Up
const NEXT = () => ({ v: 'next-up', a: null, line: null, q: {} }), LOST = hash => ({ v: 'lost', a: String(hash).replace(/^#\/?/, ''), line: null, q: {} });
const plain = hash => { try { return decodeURIComponent(hash); } catch (e) { return hash; } };
const read = hash => {
  if (under(hash)) return NEXT(); const x = L.read(hash); if (!x) return LOST(plain(hash)); if (x.v === 'plan' && !hasPlan()) return NEXT();
  const p = info(x.v); return !p || p.may && !p.may(x.a) ? LOST(plain(hash)) : x;
};
const write = x => x.v === 'lost' ? `#${x.a}` : L.write(x), same1 = (x, y) => write(x) === write(y);
// What a page is called, for "back to" and for the window's own name.
const called = x => info(x.v)?.name(x.a) || 'Back', lineName = x => x.line && L.LINES[x.v]?.[x.line] || '';
APP.placeName = () => ({ 'next-up': 'Next Up', picture: 'Big Picture', week: 'Week', bills: 'Bills', people: 'People' })[info(at.v)?.of] || called(at);
/** the pages of the open one's place that have a word on top: [{ key, say, n, href, on }] */
APP.tops = () => { const p = info(at.v); if (!p || !p.top || !L.PLACES.includes(at.v)) return []; return L.PLACES.filter(k => info(k)?.top && info(k).of === p.of && (!info(k).may || info(k).may(null))).map(k => ({ key: k, say: info(k).top, n: info(k).n?.() || 0, href: L.write({ v: k }), on: k === at.v })); };
// Each step back returns to the same scroll and the same control. What is kept is only in this page's memory; the browser holds the number of the step.
const sectionOf = v => $('#' + idOf(v)), boxOf = v => PAGES[v] ? $('.u-pg', sectionOf(v)) : sectionOf(v);
const kept = new Map(), scroller = () => (APP.views[at.v]?.scroller ? APP.views[at.v].scroller() : PAGES[at.v] ? boxOf(at.v) : at.v === 'next-up' ? $('#v-next-up') : $('.view:not([hidden]) .pg')), sameAs = s => s && $$('#page [data-do]').find(x => x.dataset.do === s.do && x.dataset.a === s.a && x.dataset.b === s.b && x.getClientRects().length); let here = 0, top = 0;
const spotOf = e => e && e.dataset && e.dataset.do ? { do: e.dataset.do, a: e.dataset.a, b: e.dataset.b } : null;
const keep = () => { const b = scroller(), e = came || spotOf(document.activeElement); kept.set(here, Object.assign(kept.get(here) || {}, { at, job: at.v === 'next-up' ? APP.openJob : null, y: b ? b.scrollTop : 0, spot: e ? { do: e.do, a: e.a, b: e.b } : null })); };
// An open panel is a step of its own, so that Back, on the laptop or by the phone's own gesture, closes it and stays on the page. A page opened from the panel takes that step's place.
let leaving = false, wanted = false, passing = false;
const inLeaf = () => !!(history.state && history.state.leaf), stepIn = () => { if (inLeaf() || leaving) return; try { history.pushState({ n: here, leaf: true }, ''); } catch (e) { /* fine without */ } }, stepOut = () => { if (inLeaf() && !leaving) { leaving = true; history.back(); } };
const push = () => { if (leaving) { wanted = true; return; } const h = write(at), over = inLeaf(); if (location.hash === h || same1(read(location.hash), at)) return stepOut(); try { for (let i = here + 1; i <= top; i++) kept.delete(i); top = ++here; history[over ? 'replaceState' : 'pushState']({ n: here }, '', h); } catch (e) { /* a locked-down frame: the page still opens */ } };
// A job picked from the list is a step too: Back returns to the job before it, and does not leave the page.
APP.picked = (was, id) => { if (inLeaf() || leaving) return; try { if (history.state && history.state.n === here && history.state.back) return history.replaceState({ n: here, job: id, back: true }, '');      // one step, however many were opened
     history.replaceState({ n: here, job: was }, ''); history.pushState({ n: here, job: id, back: true }, ''); } catch (e) { /* fine without */ } };
const jobStep = () => { const j = history.state && history.state.n === here && at.v === 'next-up' && !stack.length && history.state.job; if (!j || !M.job(j) || j === APP.openJob) return; rested(); APP.openJob = j; APP.draw(); const b = scroller(); if (b) b.scrollTop = 0; };
// The window's name is set here and nowhere else: the open line, the page, HIPHI. The first page has the app's own name, so that its tab is told from Next Up's.
const outside = () => { document.title = `${at.v === 'next-up' ? 'Next Up 2' : [lineName(at), called(at)].filter(Boolean).join(', ')}, HIPHI`; };
// The page before this one, if it was one of ours.
APP.before = () => { const k = kept.get(here - 1)?.at; return !k ? null : k.v === at.v && String(k.a ?? '') === String(at.a ?? '') && lineName(k) || info(k.v)?.way?.(k.a) || called(k); };      // way: a page whose title keeps a person's name to itself says it here, on the screen
/** where the way back leads, in words: the page before, or else the list this one belongs to. '' where there is no way back */
const backOf = v => BACK[v] || (phone.matches && info(v)?.of === 'people' && L.PLACES.includes(v) && v !== 'find' ? 'find' : '');      // on a phone the five pages of People are reached through Find
APP.backName = () => at.line && phone.matches ? APP.before() || called(at) : backOf(at.v) ? APP.before() || called({ v: backOf(at.v) }) : '';      // a place with a word in the menu has none: the menu is the way
/** what was opened during this visit, the newest first: [{ hash, name }], for Find */
const lately = []; const opened = (hash, name) => { const i = lately.findIndex(x => x.hash === hash); if (i >= 0) lately.splice(i, 1); lately.unshift({ hash, name }); lately.length = Math.min(lately.length, 12); };
APP.lately = () => lately.slice();
const THING = /^(bill|issue|legislator|committee|coalition)$/, noteOpened = (v, a) => { if (THING.test(v) && a != null) opened(L.write({ v, a }), v === 'bill' && M.bill(a) ? `${M.bill(a).name}, ${a}` : called({ v, a })); };
// "Approved" rests on Next Up until the next job is asked for. Another page, Next Up itself or another job asks for it too (R-450). True when it was resting.
const rested = () => !!APP.views['next-up']?.end?.();
// Leaving the first page lets the job go that was opened there by hand: whoever comes back by the menu finds what is first now, and Back finds the job again (keep, travel). A refusal is about the page it was said on, and is not carried to the next one.
const turnTo = x => { failureGone(); if (x.v !== at.v) { info(at.v)?.leave?.(); APP.left?.(); if (at.v === 'next-up') APP.openJob = null; if (phone.matches && !$('#undo').hidden && !$('#undo').matches('.bad,.stay')) $('#undo').classList.add('small'); } at = x; };
// Opens a page: a bill, a legislator, an issue. The heading takes the keyboard.
const LISTS = /^(withyou|asks)$/;      // a page opened from one of these lists leaves it open behind it: Back finds it again, for the next of its rows (round 1)
const enter = x => { rested(); keep(); kept.get(here).leaf = stack.length && stack.every(([id]) => LISTS.test(id)) ? stack.slice() : null; APP.close(true, true); unpin(); turnTo(x); push(); APP.draw(); const b = scroller(); if (b) b.scrollTop = 0; outside(); noteOpened(at.v, at.a); arrive(true); };
APP.open = (v, a) => enter(v === 'lost' ? read(`#${a}`) : info(v) ? { v, a: a ?? null, line: null, q: {} } : LOST(`${v}/${a}`));
const arrive = first => { const s = $('main>.view:not([hidden])'); if (!calm.matches && first) s.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: EASE }); const h = $('h1', s); if (h && first && (at.v !== 'find' || phone.matches)) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };      // on a laptop Find has the keyboard in its box: without it the answers shut again
/** to('#bills?hearing=need'): opens an address, a step for Back. A panel with an address of its own opens over Next Up */
APP.to = hash => { const u = under(hash); if (u) return APP.leaf(u.id); const x = read(hash); if (same1(x, at)) { APP.close(true); return; } enter(x); };
/** set({ line, q }): the same page with another line or other filters: no step, the scroll and the focus stay. q takes the place of the whole of what stood there; what is empty in it goes */
let drawing = false;
/** step: what opens beside a list is one step for Back, however many rows are opened there after it; closing it takes the step back (round 2: Back left the list) */
APP.set = ({ line, q, step } = {}) => {
  const beside = history.state?.beside && history.state.n === here; if (step === false && beside) { keep(); const k = kept.get(here), b = kept.get(here - 1), row = document.activeElement?.closest?.('.li-r'); if (k && b) Object.assign(b, { y: k.y }, row ? { spot: k.spot } : {}); return history.back(); } if (step && !beside && !inLeaf()) { keep(); try { for (let i = here + 1; i <= top; i++) kept.delete(i); top = ++here; history.pushState({ n: here, beside: true }, '', location.hash); } catch (e) { /* fine without */ } }
  at = { ...at, line: line === undefined ? at.line : line || null, q: q === undefined ? at.q : L.clean(q) }; try { history.replaceState(history.state, '', write(at)); } catch (e) { /* fine without */ }
  if (!drawing) { APP.draw(); outside(); }      // from within a page's own drawing only the address changes
};
// The address of the page that is open, for somebody else.
APP.link = () => location.href.split('#')[0] + write(at);

// ---------- drawing ----------
const sign = x => [x.tagName, x.id, x.dataset.do, x.dataset.a, x.dataset.b, x.dataset.key, x.dataset.draft, x.dataset.f].join('|');
// A page put in with APP.page is drawn again after every change. Where it was scrolled to, the control in use and the cursor in a box stay where they are.
const paint = (p, el) => {
  const f = document.activeElement, had = el.contains(f) && f !== el ? { s: sign(f), h: f.tagName === 'H1', from: f.selectionStart, to: f.selectionEnd } : null, b = scroller(), y = b ? b.scrollTop : 0;
  drawing = true; try { const html = p.draw(el, at); if (typeof html === 'string') el.innerHTML = html; $$('textarea', el).forEach(t => KIT.grow?.(t)); p.after?.(el, at); } finally { drawing = false; }
  const now = scroller(); if (now) now.scrollTop = y; if (!had || el.contains(document.activeElement)) return;
  const t = had.h ? $('h1', el) : $$('button, a, input, textarea, select, [tabindex]', el).find(x => sign(x) === had.s); if (!t) return; if (had.h) t.tabIndex = -1; t.focus({ preventScroll: true });
  if (had.from != null && t.setSelectionRange && !/^(number|date|time)$/.test(t.type)) try { t.setSelectionRange(had.from, had.to); } catch (e) { /* not a field with words */ }
};
// The section of a page: the ones of today's stand in nextup2.html, the others are made here.
const section = v => {
  let s = sectionOf(v); if (!s) { s = document.createElement('section'); s.id = idOf(v); s.hidden = true; $('main').append(s); }
  if (PAGES[v] && !$(':scope>.u-pg', s)) { s.className = 'view u-view'; s.innerHTML = '<div class="u-pg"></div>'; } return s;
};
APP.draw = () => {
  $('#me').innerHTML = `<i></i><span>${KIT.esc(M.me())}</span>`; $('#me').setAttribute('aria-label', `${M.me()}: messages, alerts, help${M.admin() ? ', setup' : ''} and sign out`); drawWord();
  const s = section(at.v), p = info(at.v); $$('main>.view').forEach(x => { if (x.hidden !== (x !== s)) x.hidden = x !== s; }); s.setAttribute('aria-label', called(at));
  document.documentElement.dataset.of = p.of || ''; document.documentElement.dataset.at = at.v; markNav();
  if (PAGES[at.v]) paint(PAGES[at.v], $('.u-pg', s)); else { const v = APP.views[at.v]; if (v) v.draw(s, at); }
  // The words on top stand over a page that does not put them in its own html.
  const row = $('#tops'), html = $('.u-tops', s) ? '' : APP.topsHtml?.() || ''; if (row.innerHTML !== html) row.innerHTML = html; row.hidden = !html; owed = false; $('.u-tops [aria-current]', row)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); APP.onDraw.forEach(f => f());
};
// ---------- the menu ----------
// Five words, one question each (SHAPE.md), and More (moremenu.js), a way to everything else. On a phone the bar has More in the place of People, which is reached through it: the page #find. Setup and what is for one person stand under the name.
// APP.under: panels for whoever may use them, { id, name, may, say, words }. Each puts itself in; they stand under the name, and the search finds them by the same list. at: its own address, #public, which a message links to.
const places = () => $$('header>nav>:is(a,button)').filter(a => a.getClientRects().length);
const markNav = () => { const p = $('header>nav>[href="#plan"]'); if (p) p.hidden = !hasPlan() || phone.matches;
  const of = info(at.v)?.of, is = of === 'people' && phone.matches ? 'find' : of;
  $$('header>nav>a').forEach(a => a.dataset.of === is ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); /^(me|setup)/.test(at.v) ? $('#me').setAttribute('aria-current', 'page') : $('#me').removeAttribute('aria-current'); };
/** Find: the box on a laptop, its own page on a phone */
APP.find = () => { APP.close(true); if (phone.matches && at.v !== 'find') return APP.go('find'); const i = $('#find input'); if (i) i.focus(); };
// A teammate named you on a bill: one mark beside your name, until you have read it.
const drawWord = () => { const l = M.unread(), w = $('#word'), f = $('#find-box'); w.hidden = !l.length; w.innerHTML = l.length ? `${KIT.line('say', 28, 2.6)}<b>${l.length}</b>` : ''; w.setAttribute('aria-label', l.length ? `${l.length} ${l.length === 1 ? 'message' : 'messages'} for you, from ${KIT.esc(M.list([...new Set(l.map(t => t.who))]))}` : 'No messages');
  // A long name or a message leaves less room for the box: then it says one word, whole.
  if (f) { const c = getComputedStyle(f), room = f.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight); f.placeholder = room > 0 && room < 212 && !phone.matches ? 'Find' : 'Find a bill, a person or a page'; } };
APP.go = (v, job, sub) => {                                                                   // open a place, and in Next Up a certain job
  const was = rested(), key = v === 'people' ? 'legislators' : sub && info(`${v}/${sub}`) ? `${v}/${sub}` : v, x = L.PLACES.includes(key) ? read(`#${key}`) : NEXT(); if (job) { APP.openJob = job; A.open(job); }
  keep(); APP.close(true, true); const changed = x.v !== at.v; if (changed && !job) unpin(); turnTo(x); push();
  APP.draw(); if (changed && !calm.matches) $('main>.view:not([hidden])').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  outside();
  if (job) { const h = $('#v-next-up h1'); if (h) h.focus({ preventScroll: true }); if (at.v === 'next-up') APP.views['next-up'].up(); }
  else { if (was && at.v === 'next-up') APP.views['next-up'].up(); if (changed && (keyed || document.activeElement === document.body)) heading(); }
};
// Opened with a key, or from something that is gone now: the page's heading has the focus, so that it is read out and the next Tab goes on from there (round 1: the place was lost).
let keyed = false; ['keydown', 'pointerdown'].forEach(k => addEventListener(k, () => { keyed = k === 'keydown'; }, true));
const heading = () => { const h = $('main>.view:not([hidden]) h1'); if (!h || at.v === 'find' && !phone.matches) return; if (!h.hasAttribute('tabindex')) h.tabIndex = -1; h.focus({ preventScroll: true }); };

// ---------- the leaf: everything tucked away opens here ----------
const drawLeaf = (enter) => {
  const [id, arg] = stack[stack.length - 1], p = APP.places[id] ? APP.places[id](arg) : APP.places.staff6 ? APP.places.staff6(id, arg) : { title: 'Not here yet', html: '' }, el = $('#leaf'), top = $('.leaf-body', el), keep = !enter && top ? top.scrollTop : 0, had = !enter && el.contains(document.activeElement) ? document.activeElement : null, sign = x => [x.tagName, x.dataset.do, x.dataset.a, x.dataset.b, x.dataset.key, x.dataset.draft].join(), was = had && sign(had), sorts = had && had.dataset.do === 'sort' ? $$('[data-do=sort]', el).indexOf(had) : -1;
  el.className = (p.tone || 'paper-tone') + (p.page ? ' paged' : '');
  el.innerHTML = `<div class="leaf-head">${stack.length > 1 ? `<button type="button" class="round" data-do="back" aria-label="Back">${KIT.line('back')}</button>` : ''}<button type="button" class="round end" data-do="close" aria-label="Close">${KIT.line('close')}</button>${p.page ? `<div class="leaf-top"><button type="button" class="leaf-page" ${KIT.does('page', ...p.page)}>Open the full page</button>${p.tell ? `<button type="button" class="leaf-page" ${KIT.does('tellteam', p.tell)}>Tell the team</button>` : ''}</div>` : ''}${p.news || ''}<h1 class="d" id="leaf-title" tabindex="-1">${p.title}</h1>${p.sub ? `<p class="leaf-sub">${p.sub}</p>` : ''}</div><div class="leaf-body">${p.html}</div>`;
  $('.leaf-body', el).scrollTop = keep; el.classList.toggle('under', keep > 2); if (p.after) p.after(el); APP.room();
  markNav(); if (enter) $('#leaf-title').focus({ preventScroll: true }); // The same control again, if it is still there; else the heading, never whatever happens to stand in its place. Only sorting goes on to the same answer for the next bill.
  else if (had) ($$('button, a, input, textarea, select', el).find(x => sign(x) === was) || $$('[data-do=sort]', el)[sorts] || $('#leaf-title')).focus({ preventScroll: true });
};
// What has a page of its own opens there, from everywhere (FINDINGS 7): it is never a panel beside its own page.
const OWN = { bill: 'bill', hearing: 'hearing', committee: 'committee', legislator: 'legislator', person: 'teammate', team: 'picture/team' };
APP.leaf = (id, arg) => {
  if (OWN[id]) return id === 'person' && arg === M.me() ? APP.go('next-up', null, 'all') : APP.open(OWN[id], arg);
  const first = !stack.length; if (first) { const e = document.activeElement; came = { e, do: e.dataset.do, a: e.dataset.a, b: e.dataset.b, j: e.closest('[data-j]')?.dataset.j }; }
  stack.push([id, arg]); const el = $('#leaf'); el.hidden = $('#veil').hidden = false; $('#page').inert = true; drawLeaf(true);
  if (first) stepIn();
  if (calm.matches) return;
  if (first) { el.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 320, easing: EASE }); $('#veil').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); }
  else $('.leaf-body', el).animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE });
};
APP.back = () => { if (stack.length < 2) return APP.close(); stack.pop(); drawLeaf(true); };
// "You are going" names one hearing: it does not stay on the screen under another one, whose panel or page says who is going there (R-440).
APP.otherSitting = id => { const n = $('#undo:not([hidden]) [data-do=undo]')?.dataset.a, e = n && M.logOf().find(x => x.n === +n); if (e && /^att:/.test(e.on) && e.on !== `att:${id}` && !e.on.startsWith(`att:${id}:`)) $('#undo').hidden = true; };
// The button that opened the panel is gone (Nudge became "Nudged 9:02 by you"): the keyboard stays on its row, else at the top of the page, not in the menu.
const nearby = j => { const row = j && $(`.view:not([hidden]) [data-j="${CSS.escape(j)}"]`), h = $('.view:not([hidden]) h1'); if (h && !h.hasAttribute('tabindex')) h.tabIndex = -1; return row && row.querySelector('a[href],button') || h || $('nav [aria-current]'); };
// on: a page opens next, and takes the panel's step in the browser's history.
APP.close = (now, on) => {
  if (!stack.length) return; stack = []; APP.makeRoom(); markNav(); if (!on) stepOut(); const el = $('#leaf'), veil = $('#veil'); $('#page').inert = false;
  if (el.contains(document.activeElement)) document.activeElement.blur();      // a box that is taken away does not say that it was left: the phone's bar would stay away as if somebody still typed
  const done = () => { if (!stack.length) { el.hidden = veil.hidden = true; el.innerHTML = ''; } };
  if (now || calm.matches) done(); else { veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.then(a => { done(); a.cancel(); }); el.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: 220, easing: EASE, fill: 'forwards' }).finished.then(a => { done(); a.cancel(); }); }
  // back to what opened it, or to its twin if the page was drawn again meanwhile
  const back = !now && came && (document.contains(came.e) ? came.e : came.do && $$('#page [data-do]').find(x => x.dataset.do === came.do && x.dataset.a === came.a && x.dataset.b === came.b) || nearby(came.j)); if (back) back.focus({ preventScroll: true }); came = null;
};

// ---------- changes and Undo ----------
// A save that takes long says so, and one that gets no answer says what to do: nobody is left pressing a button that does nothing.
const patient = p => {
  let on = false; const say = (words, o) => { on = true; line(words, { bad: true, stay: true, ...o }); };
  const a = setTimeout(() => say(W.checking ? 'Checking the testimony' : 'Still saving. One moment.'), 6000), b = setTimeout(() => say('The tracker has not answered. Reload the page to see whether it was saved. What you typed is kept.', { reload: true }), 20000);
  return p.finally(() => { clearTimeout(a); clearTimeout(b); if (on) { $('#undo').hidden = true; strip(false); } });
};
// Every change runs through here, one at a time. It is saved first; the button that was pressed says so meanwhile. Only then is it shown:
// in Next Up the finishing moment is played by its own screen, everywhere else the Undo line says what happened.
APP.change = async (fn, how) => {
  how = how || {}; if (acting) return null; if (!M.DEMO && navigator.onLine === false) { APP.trouble({ unsent: true, plain: true }); return null; } acting = true;     // known at once, so nobody waits for it
  const words = M.DEMO ? null : wordsBox(how.el); if (words) sending(words);      // kept until an answer comes, so that words whose answer was lost are not sent twice
  const b = how.el || document.activeElement, wait = setTimeout(() => { if (b && b.setAttribute) b.setAttribute('aria-busy', 'true'); }, 120); let e = null;
  try { e = await patient(M.hold(fn)); } catch (x) { clearTimeout(wait); acting = false; if (b && b.removeAttribute) b.removeAttribute('aria-busy'); M.refresh('own'); if (!noAnswer(x)) sending(null); APP.trouble(x); if (x.changed) APP.toChange(x.changed); return null; }
  clearTimeout(wait); acting = false; if (words) sending(null); if (e && !e.spot) e.spot = spotOf(b); if (b && b.removeAttribute) b.removeAttribute('aria-busy'); if (!e) { M.refresh('own'); return null; } if (did) did.t = performance.now();      // a slow save: the page changes only now
  if ($('#undo.bad:not(.stay)')) $('#undo').hidden = true;      // an earlier refusal is no longer true, on the real tracker too (R-440)
  const play = at.v === 'next-up' && !how.stay && how.moment && APP.views['next-up'].play;
  if (play) { APP.close(true); playing = true; try { play(how.moment, how.job, () => { M.commit(e); playing = false; return e; }); } finally { playing = false; } if (e.more || e.unread || phone.matches && !APP.views['next-up'].resting()) APP.undoLine(e); }      // more: not all of it was done, which the card alone does not say
  else { M.commit(e); if (!e.quiet || how.tell) APP.undoLine(e); }
  APP.rest(how.moment ? 700 : 250); if (e.say) APP.say(`${e.unread || e.say}${M.canUndo(e) && !phone.matches ? `. Undo with ${/Mac|iP/.test(navigator.platform) ? 'Command' : 'Control'} Z` : ''}`); return e;
};
// The answer was lost on its way back, and the words had arrived: then their box is emptied, or a second press would save them twice (round 1). Looked for are the same words by the same person since shortly before
// the press: among the messages and the points, which were just read again, and among the talks, the bill's history, a supporter's notes and the follow-ups, which are asked for (round 2).
// What was being saved is kept beside the words (keep.js, sending), so this also works when the connection comes back later, and on the first load after a reload.
const noAnswer = x => navigator.onLine === false && !x?.unsent || /failed to fetch|networkerror|load failed|abort|timed? ?out/i.test(x && x.message || '');
const wordsBox = el => { const near = el?.closest?.('[data-form], .p-add, .p-newpt'), root = near || (stack.length ? $('#leaf') : sectionOf(at.v)), b = root && $$('textarea[data-draft], [data-form] :is(textarea, input)[data-f]', near ? near.parentElement : root).find(x => x.value.trim()); return b ? { key: b.dataset.draft || `f:${b.dataset.f}:${b.dataset.key}`, t: b.value.trim(), at: Date.now() } : null; };
// 'yes', 'no', or '' where nobody can say: then the page says so, and claims nothing.
const arrived = async ({ key, t, at }) => {
  const from = at - 36e4, mine = l => (l || []).some(x => x.advocate_id === M.meId() && String(x.body || '').trim() === t && Date.parse(x.created_at) >= from), i = key.indexOf(':'), kind = key.slice(0, i), n = key.slice(i + 1), f = /^f:(wrote|supporters-note|supporters-follow):(.+):(text|body|what)$/.exec(key), say = x => x ? 'yes' : 'no';
  return kind === 'say' ? say(mine(M.state().messages.filter(m => m.bill === n).map(m => m.raw))) : kind === 'pt' && M.bill(n) ? say(M.pointsOn(n).list.includes(t)) : kind === 'said' && !n.startsWith('note:') ? say(mine(await D.talksSaying(t))) : f ? say(await D.wroteIt(f[1], f[2], t, from)) : '';
};
const gotIn = async x => {      // x: what was being saved, or nothing. True when it is there: the line says so
  if (!x || M.DEMO) return ''; let there = ''; try { there = await arrived(x); } catch (e) { console.warn('looking up:', e?.message || e); } if (there) sending(null); if (there !== 'yes') return there;
  const { key, t } = x, now = String(KIT.drafts[key] || '').trim(), rest = now.startsWith(t) ? now.slice(t.length).trim() : now, form = /^f:(.+):[a-z]+$/.exec(key)?.[1]; if (form) APP.dropForm?.(form); if (rest) KIT.drafts[key] = rest; else delete KIT.drafts[key];
  const box = $$('textarea, input').find(b => (b.dataset.draft || `f:${b.dataset.f}:${b.dataset.key}`) === key); if (box) box.value = rest; if (!rest && /^(said|f:wrote|f:supporters-follow):/.test(key)) APP.close(true); if (key.startsWith('pt:')) KIT.open.delete(`newpt:${key.slice(3)}`); APP.redraw(); line('The connection broke, but it was saved. There is nothing to do again', {}); return 'yes';
};
// Back online, or opened again, with something still unanswered: looked up once. Older than an hour it is no longer asked about.
const lookUp = async () => { const x = M.DEMO ? null : sending(); if (!x || acting) return; if (Date.now() - x.at > 36e5) return sending(null); await gotIn(x); };
addEventListener('online', () => { if (!M.DEMO && sending()) setTimeout(async () => { if (APP.again && await APP.again()) lookUp(); }, 300); });
/** What went wrong, in words, in the place where a change is told. Nothing was changed: the page has already gone back to what is saved. */
APP.trouble = (x, undo) => {      // undo: the number of the change that was being taken back. It can be half taken back by now, so its Undo stays there until it has worked
  const off = navigator.onLine === false, lost = /failed to fetch|networkerror|load failed|abort|timed? ?out/i.test(x && x.message || ''), out = x && (x.status === 401 || /jwt|not authenticated|session/i.test(x.message || ''));
  if (!x?.plain) console.error(x);
  // The database's own refusals, and the ones data.js words itself, say why. Trying again would not help, so they are shown as they are.
  const why = x && !x.plain && (x.code === 'P0001' || (x.constructor === Error && !x.code && !lost)) && /^\p{Lu}.*\S$/su.test(x.message || '') ? x.message : x?.code === '42501' && !out ? 'The tracker does not let you do this. Nothing was changed.' : ''; if (why) return line(/[.!?]$/.test(why) ? why : `${why}.`, { bad: true });
  if (undo && !out && !x?.plain) { const say = 'This is not undone yet, or only a part of it: the tracker did not answer. Press Undo again.', show = () => line(say, { bad: true, stay: true, undo, close: true }); show(); if (lost && !off && APP.again) APP.again().then(show, show); return; }
  // The answer was lost, and with it whether it was saved. So nothing is claimed: the tracker is read again, and the page shows what is there.
  if (lost && !off && APP.again) { line('The connection broke. Looking up what was saved.', { bad: true, stay: true }); const x1 = sending(); APP.again().then(async ok => { const is = await gotIn(x1); if (is === 'yes') return; const sure = ok && (is === 'no' || !x1);      // words that nobody can look up: the page does not say that it shows them
      line(sure ? 'The connection broke for a moment. The page now shows what was saved, so look before you do it again.' : ok ? 'The connection broke. Reload the page to see whether it was saved.' : 'The tracker is not answering. Reload the page to see whether it was saved.', { bad: true, stay: !sure, reload: !sure }); }); return; }
  line(x?.unsent ? 'You are offline. It was not saved. Try again when you are back.' : off ? 'You went offline before the tracker answered. When you are back, the page shows what was saved.' : x?.plain ? x.message : out ? 'You have been signed out. Reload the page and sign in: what you typed is kept.' : 'That did not go through. Try again.', { bad: true });
};
// After a refusal, and after Show changes: the first changed paragraph is brought into view. On a laptop the testimony scrolls inside its own box, on a phone the page scrolls.
APP.toChange = id => setTimeout(() => {
  const j = M.anyJob(id), d = j && M.changes(j), w = d && $(stack.length ? '#leaf .paper .words' : '#v-next-up .open .paper .words'); if (!w) return;
  const k = d.rows ? d.rows.findIndex(r => r.p) : -1, all = $$(':scope > p', w), p = $(':scope > p.k-new', w) || all[d.rows?.slice(k).find(r => r.i != null)?.i ?? all.length - 1]; if (!p) return;
  const at = p.getBoundingClientRect(), box = w.getBoundingClientRect(), by = Math.max(-w.scrollTop, Math.min(at.top - box.top - 24, w.scrollHeight - w.clientHeight - w.scrollTop)), behavior = calm.matches ? 'auto' : 'smooth';
  let page = w.parentElement; while (page && !(page.scrollHeight > page.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(page).overflowY))) page = page.parentElement;
  w.scrollBy({ top: by, behavior });
  if (!page) return; const v = page.getBoundingClientRect(), top = at.top - by, low = Math.min(v.bottom, innerHeight);
  if (top < v.top + 8 || top + at.height > low - 96) page.scrollBy({ top: top - v.top - Math.max(8, Math.min(v.height * .2, low - v.top - at.height - 96)), behavior });
}, 60);
// The strip takes its height from the page, so the page fits its words again.
const strip = on => { const el = $('#undo'), was = el.classList.contains('stay'); el.classList.toggle('stay', on); if (was !== on) dispatchEvent(new Event('resize')); };
// On a phone that line can lie on the buttons of the job in front, for as long as it stays. The page then stands higher by the little that is missing, never so far that the job's name goes (R-440).
// It moves at once and in one step, while the page still rests or was behind a panel: half a second later "Mark as filed" came to lie where a finger was already on its way to "File at the Capitol".
// When the same job stays (a nudge, saved after a moment), what stood somewhere else before is not pressed until it has been seen. Places are read from the layout, because the next job may still be gliding in.
APP.makeRoom = seen => {
  if (!phone.matches || stack.length || at.v !== 'next-up' || $('#undo').hidden) return;
  const l = $$('#v-next-up .job.open .acts>.btn').filter(b => b.offsetParent), name = $('#v-next-up .job.open :is(h1,h2)'); if (!l.length || !name) return;
  let page = l[0].parentElement; while (page && !(page.scrollHeight > page.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(page).overflowY))) page = page.parentElement; page = page || document.scrollingElement;
  const yOf = e => { let t = 0, p = e; for (; p && p !== page; p = p.offsetParent) t += p.offsetTop; return t - page.scrollTop + (p ? page.getBoundingClientRect().top : 0); }, last = l[l.length - 1], u = $('#undo'), foot = u.offsetTop;
  const by = Math.min(yOf(last) + last.offsetHeight + 8 - foot, yOf(name) - $('header').getBoundingClientRect().bottom - 8); if (by <= 0 || yOf(l[0]) > foot + u.offsetHeight) return;
  const was = seen ? standing() : null; page.scrollBy({ top: by, behavior: 'instant' }); if (was) shifted = [...recent(), { at: performance.now(), was, now: standing(), own: true }];
};
const line = (say, o) => {
  const el = $('#undo'); clearTimeout(undoTimer); requestAnimationFrame(() => APP.makeRoom(true)); el.hidden = false; el.classList.remove('small'); el.classList.toggle('bad', !!o.bad); strip(!!o.stay); el.innerHTML = `${o.bad ? '' : KIT.tick(24)}<b>${KIT.esc(say)}</b>${o.tell ? `<button type="button" data-do="tellmate" data-a="${KIT.esc(o.tell.id)}" data-b="${KIT.esc(o.tell.who)}">Tell ${KIT.esc(o.tell.who)}</button>` : ''}${o.go ? `<button type="button" ${KIT.does(...o.go.slice(1))}>${KIT.esc(o.go[0])}</button>` : ''}${o.undo ? `<button type="button" data-do="undo" data-a="${o.undo}">Undo</button>${o.close ? `<button type="button" data-do="hush" aria-label="Close this message">${KIT.line('close', 24)}</button>` : ''}` : o.reload ? '<button type="button" data-do="reload">Reload</button>' : `<button type="button" data-do="hush" aria-label="Close this message">${KIT.line('close', 24)}</button>`}`; if (o.bad) APP.say(say);
  if (!calm.matches) el.animate([{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: EASE });
  const hide = () => { if (document.hidden || el.matches(':hover, :focus-within')) undoTimer = setTimeout(hide, 3000); else el.hidden = true; }; if (!o.stay) undoTimer = setTimeout(hide, o.bad ? 16000 : 12000);
};
APP.tell = (say, o) => { line(say, o || {}); APP.say(say); };      // o.go: [words, verb, argument], a way back to what it is about
/** The connection is gone: said once, and it stays until it is back. The page can still be read. */
APP.offline = (off, since) => { if (off) line(`You are offline. This is how it stood ${since}.`, { bad: true, stay: true }); else if (/^You are offline/.test($('#undo b')?.textContent || '')) { $('#undo').hidden = true; strip(false); APP.say('You are back online'); } };
/** Reading the tracker again has not worked: the page says so, and from when it is, until it works. ok: it does again. */
let old = false;
APP.isOld = () => old;
APP.stale = (what, since) => { if (what) { old = true; line(since ? `${what} This is how it stood ${since}.` : what, { bad: true, stay: true, reload: true }); } else if (old) { old = false; if ($('#undo [data-do=reload]')) { $('#undo').hidden = true; strip(false); } } };
// A panel can end in buttons that stay in sight: on the phone the line about what was just done stands above them.
APP.room = () => { const f = $('#leaf:not([hidden]) .p-foot'); document.body.style.setProperty('--pf', `${f ? f.offsetHeight : 0}px`); };
// While new bills are sorted on a phone, the panel itself says what was done and takes it back: a message at the foot would lie on the next answer.
// So an earlier "That did not go through" has to be taken down by hand: left up, it reads as this press failing too (R-440). Offline and out-of-date lines stay.
const failureGone = () => { if ($('#undo.bad:not(.stay)')) $('#undo').hidden = true; };
APP.undoLine = e => e.sorted && phone.matches && APP.toSort && stack.length && stack[stack.length - 1][0] === 'sort' ? (failureGone(), APP.say(e.say)) : line(e.unread || `${e.say}${/^(ask|vote|file|late)$/.test(e.kind) ? '. The team can see it' : ''}${(t => t ? `. ${t}` : '')(e.then || APP.onward(e))}`, { undo: M.canUndo(e) ? e.n : 0, tell: e.tell, stay: !!e.tell, close: !!e.tell });      // somebody has not been told yet: that stays in sight until it is answered or closed
APP.undo = async n => {
  const l = M.logOf(), e = n ? l.find(x => x.n === +n) : l.filter(M.canUndo).pop(); if (acting) return; $('#undo').hidden = true; if (!e) return; if (!M.canUndo(e)) return APP.trouble({ plain: true, message: 'Too late to take that back here.' });
  acting = true; try { await patient(M.hold(e.back)); } catch (x) { acting = false; M.refresh('own'); APP.trouble(x, e.n); return; } acting = false; strip(false); const done = () => { M.forget(e); M.commit(null); playing = false; return e; }, shown = at.v === 'next-up' && !stack.length && (e.finish || e.notNow); if (!shown && e.finish) APP.openJob = null;
  if (shown) { playing = true; try { APP.views['next-up'].play('undo', e.job, done); } finally { playing = false; } } else done();
  APP.rest(400); if (e.gone) return APP.tell(e.gone); if (!shown) line('Undone', {}); APP.say(`Taken back. This is no longer so: ${e.say}`);      // where the job itself comes back into sight, that says it
  // The button that was pressed is there again, and has the focus as before (round 1: it fell to the page).
  if (document.activeElement === document.body) { const b = e.spot && $$(stack.length ? '#leaf [data-do]' : '#page [data-do]').find(x => x.dataset.do === e.spot.do && x.dataset.a === e.spot.a && x.getClientRects().length); if (b) b.focus({ preventScroll: true }); else if (stack.length) $('#leaf-title')?.focus({ preventScroll: true }); else setTimeout(() => { if (document.activeElement === document.body && !stack.length) heading(); }, 350); }      // later, because a page that brings back a row of its own (My Plan) gives that row the focus
};

// An Undo that can be seen never does nothing. Pressed while the page still rests, it waits for the rest to end. Only a second press on the
// same spot is left out: it belongs to the press before it, and must not take back what that one has just done.
let last = { t: -1e9, x: 0, y: 0, undo: false, quick: false }, later = 0;
const repeated = (ev, el) => { const t = performance.now(), near = Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < 40, r = ev.detail > 1 || near && (t - last.t < 400 || last.undo); last = { t, x: ev.clientX, y: ev.clientY, undo: el.dataset.do === 'undo', quick: ev.detail > 1 || ev.detail > 0 && near && t - last.t < 400 }; return r; };
document.addEventListener('input', () => { last = { ...last, t: -1e9 }; }, true);      // something was typed in between: that is no double click
// When a job is done the next one takes its place, often with its button on the same spot. A second press a second or more later then marked testimony as filed that had not gone in, sent another bill's for
// approval, or gave it to whoever's name had opened under the finger (R-438). So a press on the same spot is held once, if something else lies there now and would do something to a job: within five seconds of a
// press that saved something, or when another bill lies there by now (Next), because nobody has read that one yet; within two of one that only opened a choice about the same bill. Behind can.once, on for the team since 26 Dec 2026 (Nate's yes).
// The page says what was done and "Press again for HB 2300". The next press counts once there was time to read that (1.2 seconds); quicker ones belong to the same burst and are held too.
// Another spot, the keyboard, and whoever has typed since are never held. A list pressed through on purpose stays as it is: Not now, Lead this bill, a reminder. A finger lands beside its first press: 40 px.
let did = null; const SAVED = 5000, OPENED = 2000, SPOT = 40, BURST = 1200, what = el => [el.dataset.do, el.dataset.a, el.dataset.b].join('|');
// Which bill a button is about: it names a job, a bill, or "hand:HB 2121"; one that names nothing (Next, Never mind) belongs to the job it stands in.
const billOf = el => { for (const x of [el.dataset.a, el.dataset.b, el.closest('[data-k]')?.dataset.k]) for (const k of x ? [x, x.slice(x.indexOf(':') + 1)] : []) { const n = M.job(k)?.bill || (M.bill(k) ? k : ''); if (n) return n; } return ''; };
const ACTS = /^(finish|notfiled|give|handto|assign|position|pubpos|posbackgo|nx-send|nt-save|nx-letgo|takeover|approveown|recall|sendletter|unfile|lead|unlead|untrack|nudge1?|notnow|nx-give|nx-change|nx-nudge|nt-open)$/;
// The main button begins some jobs and finishes others; what only opens a Doc or the Capitol's page is held where it is another bill's and nobody asked for that bill.
const acts = el => { const d = el.dataset.do, j = d === 'main' && M.job(el.dataset.a); return ACTS.test(d) || SAVES.has(d) || !!j && (!!j.nodoc || !M.kind(j).out) || /^(main|opened|mailed)$/.test(d) && !/^(nx-next|nx-open|job|leaf|page|mailed)$/.test(did.on) && billOf(el) !== did.bill; };
// Two ordinary things are not asked about twice (R-440): Send in the box that Nudge has just opened, which is what the press before asked for; and one Send after another down a list, once the
// next piece has stood long enough to be seen (LIST). Sooner than that the press was meant for the piece before.
const LIST = 3000, opensSend = el => el.dataset.do === 'nudge1' ? did.on === 'nx-nudge' && did.a === el.dataset.a : el.dataset.do === 'nudge-send' ? did.what.startsWith(`leaf|nudge|${el.dataset.a}`) : el.dataset.do === 'nudge' && did.on === 'unfold' && did.a.startsWith(`nudge:${el.dataset.a}|`);
const sends = el => el.dataset.do === 'finish' && /^(write|fix)$/.test(M.job(el.dataset.a)?.kind);
const unseen = (ev, el) => {
  if (!did || !(ev.detail > 0) || Math.hypot(ev.clientX - did.x, ev.clientY - did.y) >= SPOT || what(el) === did.what || /^(notnow|lead|nudge)$/.test(did.on) && el.dataset.do === did.on || opensSend(el)) return false;
  const t = performance.now(), burst = did.told && t - did.told < BURST; return (burst || !did.told && t - did.t < (M.logOf().length !== did.n || billOf(el) !== did.bill ? did.send && sends(el) ? LIST : SAVED : OPENED)) && acts(el);
};
const heldBack = el => {
  const first = !did.told, e = M.logOf().slice(did.n).filter(x => x.who === M.me() && x.say).pop(), n = billOf(el); did.told = performance.now(); if (!first) return;
  line(`${e ? e.say : 'This page just changed'}. Press again ${el.dataset.do === 'notnow' && M.bill(n) ? `to put off ${n}` : e && M.bill(n) && n !== e.bill ? `for ${n}` : 'if you meant it'}`, { bad: true, undo: e && M.canUndo(e) ? e.n : 0 });
  const u = $('#undo').getBoundingClientRect(), r = el.getBoundingClientRect();
  if (r.bottom > u.top && r.top < u.bottom && r.right > u.left && r.left < u.right) el.scrollIntoView({ block: 'center', behavior: APP.calm.matches ? 'auto' : 'smooth' });      // the line lies over the button it speaks of
};
// An approval that has just come up takes no press for a second, because nobody has read it yet. A press in that second is answered, or a quick person takes it for approved.
// What only opens something is let through while the page rests; what would save is not, and the page says so (round 1: "Ask for a change" did nothing for a second, three times).
const OPENS = /^(nx-change|nx-cancel|nx-read|nx-next|u-menu|more|leaf|changes|word|hush|close|back)$/;
APP.tooSoon = () => line('Not approved yet: it had just opened. Read it, then press again', { bad: true });
const pressed = (ev, el) => {
  if (did?.told && /Press again (for|if|to)/.test($('#undo b')?.textContent || '')) $('#undo').hidden = true;      // the question is answered
  did = can.once && ev.detail > 0 ? { t: performance.now(), x: ev.clientX, y: ev.clientY, on: el.dataset.do, a: el.dataset.a || '', send: sends(el), what: what(el), bill: billOf(el), n: M.logOf().length } : null;
};
document.addEventListener('input', () => { did = null; }, true);      // whoever has typed since has seen the page: "Ask for a change", the note, Send
const undoSoon = (n, el) => { clearTimeout(later); el.setAttribute('aria-busy', 'true'); const go = () => { const left = busyUntil - performance.now(); if (left > 0 || acting) { later = setTimeout(go, Math.max(left, 60)); return; } el.removeAttribute('aria-busy'); if (M.logOf().some(x => x.n === +n)) APP.undo(n); }; go(); };

// ---------- the verbs every screen uses ----------
// Copies at once, inside the press itself: the email opens in the same moment, and a page that has lost the focus may not copy any more.
const clip = t => { const x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;opacity:0'; document.body.append(x); x.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* the other way is tried below */ } x.remove(); if (!ok && navigator.clipboard) navigator.clipboard.writeText(t).catch(() => {}); };
// With several leads a job is for all of them until one begins it. Opening it is beginning it; Undo gives it back.
const claim = id => { const j = M.job(id); return M.can.begin && j && A.holds(j) && j.any && M.has(j) && M.others(j).length && !/approve|second/.test(j.kind) ? APP.change(() => A.begin(id), { stay: true }) : null; };
Object.assign(verbs, {
  go: v => APP.go(v), leaf: (id, arg) => APP.leaf(id, arg), back: () => APP.back(), close: () => APP.close(), undo: n => APP.undo(n),
  page: (v, a) => APP.open(v, a), to: hash => APP.to(hash), pageback: () => APP.before() ? history.back() : at.line && phone.matches ? APP.set({ line: null }) : APP.go(backOf(at.v) || 'next-up'),
  job: id => APP.go('next-up', id),                                                      // open a job where it is done
  opened: id => { claim(id); },                                                          // a link that opens the Google Doc or the Capitol's site in a tab of its own
  finish: id => APP.change(() => A.finish(id), { moment: 'finish', job: id }),
  give: (id, who) => APP.change(() => A.give(id, who), { moment: 'finish', job: id }),
  assign: (id, who) => APP.change(() => A.assign(id, who), { moment: 'finish', job: id }),
  notnow: id => APP.change(() => A.notNow(id), { moment: 'notnow', job: id }),
  lead: (n, who) => APP.change(() => A.lead(n, who || M.me()), { stay: true }),
  unlead: (n, who) => APP.change(() => A.unlead(n, who || M.me()), { stay: true }),
  follow: n => APP.change(() => A.follow(n, !M.follows(M.bill(n))), { stay: true }),
  position: (n, p) => APP.change(() => A.position(n, p === 'm' ? 'm' : +p), { stay: true }),
  changes: n => { if (KIT.shown.has(n)) KIT.shown.delete(n); else { KIT.shown.add(n); const e = W.peek(M.anyJob(n)?.d?.id); if (e) e.unsaid = false; } APP.draw(); if (stack.length) drawLeaf(false); const b = $$('[data-do=changes]').filter(x => x.getClientRects().length).pop(); if (b) b.focus({ preventScroll: true }); if (KIT.shown.has(n)) APP.toChange(n); },
  // Gmail opens by itself: the main button is a link. Here the job only remembers to ask whether it was sent.
  mailed: (id, leg) => { const j = M.job(id), box = $(`#leaf:not([hidden]) [data-draft="mail:${CSS.escape(id)}"]`), text = box ? box.value : ''; if (j && M.tooLong(j, leg, text)) { clip(text || M.mail(j, leg).join('\n\n')); APP.tell('The message is copied. Paste it into the email'); } claim(id); A.mailed(id); },
  unsent: id => { A.mailed(id, false); const b = $$('[data-do=mailed]').filter(x => x.getClientRects().length).pop(); if (b) b.focus({ preventScroll: true }); },
  skip: () => heading(), reload: () => location.reload(), hush: () => { $('#undo').hidden = true; strip(false); },
  // The main button. On the real tracker what lies outside opens by itself (a link); in the practice copy the leaf stands in for it. Approving and looking twice finish at once.
  main: async id => { const j = M.job(id); if (!j) return; if (j.nodoc) { const e = await APP.change(() => A.make(id), { stay: true, tell: true }); if (e && e.made) { if (at.v === 'next-up') { APP.openJob = e.job || (M.job(j.bill) || {}).id; APP.draw(); } if (M.DEMO && e.job) APP.leaf('outside', e.job); } return; } await claim(id); M.kind(j).out ? APP.leaf('outside', id) : verbs.finish(id); },
  copy: async (t, b, el) => { try { await navigator.clipboard.writeText(t); APP.tell('Copied'); } catch (e) { APP.trouble({ plain: true, message: 'This browser did not let us copy. Select the words and copy them.' }); } },
});
// A press that asks the browser for a new tab or window (Cmd, Ctrl or Shift on a link with an address of its own) is the browser's.
const newTab = (ev, el) => el.tagName === 'A' && (ev.metaKey || ev.ctrlKey || ev.shiftKey) && (el.getAttribute('href') || '#') !== '#';
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-do]'); if (ev.target.id === 'veil') return APP.close(); if (!el || newTab(ev, el)) return;
  if (!acting && unseen(ev, el)) { ev.preventDefault(); if (performance.now() - did.t > 700) heldBack(el); return; }
  const twice = repeated(ev, el), rests = performance.now() < busyUntil; if (rests && !acting && !twice && el.dataset.do === 'undo') { pressed(ev, el); return undoSoon(el.dataset.a, el); }
  if (last.quick && SAVES.has(el.dataset.do)) { if (el.tagName === 'A') ev.preventDefault(); return; }      // a double click saves once: two test messages went out, and a switch was turned on and off again
  if ((acting && el.dataset.do !== 'reload') || rests && (twice || acting || !OPENS.test(el.dataset.do))) { if (el.tagName === 'A') ev.preventDefault(); if (rests && !acting && !twice) { if (el.dataset.do === 'main' && /^(approve|second)$/.test(M.job(el.dataset.a)?.kind) && at.v === 'next-up') APP.tooSoon(); else if (SAVES.has(el.dataset.do) || ACTS.test(el.dataset.do)) line('Nothing was pressed: the page had just changed. Press again', { bad: true }); } return; } const f = verbs[el.dataset.do]; if (!f) { console.error('Nothing answers data-do="' + el.dataset.do + '"'); return; }
  if (el.tagName === 'A' && el.target !== '_blank') ev.preventDefault(); pressed(ev, el); f(el.dataset.a, el.dataset.b, el, ev);
});
document.addEventListener('keydown', ev => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName), mod = ev.metaKey || ev.ctrlKey;
  if (ev.key === 'Escape' && !ev.defaultPrevented && stack.length) { ev.preventDefault(); return stack.length > 1 ? APP.back() : APP.close(); }
  if (mod && ev.key.toLowerCase() === 'k') { ev.preventDefault(); return APP.find(); }
  // The keyboard's Undo is the newest one that can be seen, never something done earlier and out of sight; held down, it is still one.
  // When its line has gone, the first press brings the line back, which says what it is, and the next one takes it back (round 2: it did nothing and said nothing).
  if (mod && !ev.shiftKey && ev.key.toLowerCase() === 'z' && !typing) { ev.preventDefault(); const b = [...$$('#undo:not([hidden]) [data-do=undo]'), ...$$('.view:not([hidden]) [data-do=undo]')].filter(x => x.getClientRects().length && !x.closest('[inert]')).sort((x, y) => y.dataset.a - x.dataset.a)[0]; if (ev.repeat) return; if (b) return APP.undo(b.dataset.a); const e = M.logOf().filter(M.canUndo).pop(); return e ? line(`${e.say}. Press again to take it back`, { undo: e.n }) : APP.tell('There is nothing to take back'); }
});
// The page scrolls inside its own box, so with the focus in the menu or nowhere the keys that scroll did nothing (round 1). The same in a panel whose heading has it.
document.addEventListener('keydown', ev => {
  const e = document.activeElement, all = 1e6, by = { PageDown: .9, PageUp: -.9, ' ': ev.shiftKey ? -.9 : .9, End: all, Home: -all, ArrowDown: .06, ArrowUp: -.06 }[ev.key]; if (!by || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey || APP.menuOpen?.()) return;
  const free = !e || e === document.body, b = stack.length ? free || e.id === 'leaf-title' ? $('#leaf .leaf-body') : null : free || e.matches('header>nav>a, h1') && !(ev.key === ' ' && e.matches('button')) ? scroller() : null; if (!b || b.scrollHeight <= b.clientHeight + 1) return;
  ev.preventDefault(); b.scrollTop += Math.abs(by) === all ? by : b.clientHeight * by; });
document.addEventListener('keydown', ev => { const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key], tabs = places(), i = tabs.indexOf(document.activeElement); if (!d || i < 0) return; ev.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; if (n.hash) APP.go(n.getAttribute('href').slice(1)); n.focus(); });      // More has no page: it only gets the focus
document.addEventListener('click', ev => { const a = ev.target.closest('header>nav>a'); if (a && !ev.metaKey && !ev.ctrlKey) { ev.preventDefault(); APP.go(a.getAttribute('href').slice(1)); } });
// Back, Forward, or an address typed by hand. The step that is left is remembered first, while it is still on the screen.
const travel = () => {
  if (leaving) { leaving = false; if (wanted) { wanted = false; push(); } else if (stack.length) stepIn(); return; }
  if (stack.length && !inLeaf() && history.state && history.state.n === here) { if (stack.length < 2) return APP.close(); APP.back(); return stepIn(); }
  // The step of a panel that is closed: there is nothing to show, so one further. Once: from another page the browser tells of the step twice (popstate, hashchange), and two steps back would leave the app.
  if (inLeaf() && !stack.length) { if (!passing) { passing = true; history.back(); } return; } passing = false;
  if (location.hash === '#me' && document.activeElement?.id === 'me') document.activeElement.blur();      // the browser takes #me for the button of that name and puts the focus on it
  const u = under(location.hash), x = read(location.hash), n = history.state && history.state.n; if (u) { keep(); APP.close(true); turnTo(x); for (let i = here + 1; i <= top; i++) kept.delete(i); try { history.replaceState({ n: ++here }, '', '#next-up'); top = here; } catch (e) { /* fine without */ } APP.draw(); outside(); return APP.leaf(u.id); }
  if (same1(x, at) && n === here) return jobStep(); rested(); keep(); APP.close(true); turnTo(x);
  if (n == null) { for (let i = here + 1; i <= top; i++) kept.delete(i); top = ++here; try { history.replaceState({ n: here }, ''); } catch (e) { /* fine without */ } } else here = n;
  const k = n == null ? null : kept.get(here); if (x.v === 'next-up' && k?.job && M.inLine(k.job)) APP.openJob = k.job;
  APP.draw(); outside(); const b = scroller(); if (b) b.scrollTop = k ? k.y : 0; const f = k && sameAs(k.spot); if (f) f.focus({ preventScroll: true }); else arrive(!L.PLACES.includes(x.v)); if (k?.leaf) { const l = k.leaf; k.leaf = null; l.forEach(([id, arg]) => APP.leaf(id, arg)); } };
addEventListener('popstate', travel); addEventListener('hashchange', travel);
let sized = 0, wide = innerWidth; addEventListener('resize', () => { if (phone.matches && innerWidth === wide) return; wide = innerWidth; cancelAnimationFrame(sized); sized = requestAnimationFrame(APP.draw); });     // a phone's keyboard and its address bar change only the height: nothing is drawn again under a thumb

// ---------- somebody else's changes ----------
// They are drawn as they come, but never under a hand that is typing: then they wait until the box is left.
const writing = () => { const e = document.activeElement; return !!e && /^(TEXTAREA|INPUT)$/.test(e.tagName) && !e.closest('#find') && !/^(checkbox|radio)$/.test(e.type); };
APP.busy = () => acting || writing();
const redraw = why => { if (playing) return; if (why !== 'own' && (writing() || acting)) { owed = owed && owed !== 'fetched' ? owed : why || 'late'; return; } const was = why === 'own' ? null : standing(); if (was) stays(); APP.unasked = why !== 'own' && (why || 'late'); APP.draw(); APP.unasked = false; if (stack.length) drawLeaf(false); if (was) shifted = [...recent(), { at: performance.now(), was, now: standing(), own: why === 'fetched' }]; };
// When a teammate's change moves the buttons, a press already on its way lands on another one: a nudge went to Rick, and testimony was marked as filed that was not (R-440, the first practice week, twice).
// So for a moment after such a change a button that it put under the hand takes no press. Nothing is done, and the page says why.
const PRESS = '[data-do],a[href]', WAY = 1200, same = e => `${e.dataset.do || ''}|${e.dataset.a || ''}|${e.dataset.b || ''}|${e.dataset.do ? '' : e.getAttribute('href')}`; let shifted = [];
// own: the page only brought in what the person had opened (a bill's details, a week that has gone). What comes to stand on an empty place is then what they waited for, and may be pressed at once;
// a press is refused only when the button that was there has gone to another place.
// The job that is open stays open when a teammate sends something more urgent: that one joins the list. Otherwise Approve came to stand where "Email the chair" was, and testimony was approved unread, also seconds later.
// Whoever has not touched the page for five minutes gets the most urgent one again, and so does whoever comes back from another page.
let touched = performance.now(), pinned = null; ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(k => addEventListener(k, () => { touched = performance.now(); }, { capture: true, passive: true }));
const unpin = () => { if (pinned && APP.openJob === pinned) APP.openJob = null; pinned = null; }, stays = () => { if (at.v !== 'next-up') return; if (performance.now() - touched > 3e5) return unpin(); const id = !APP.openJob && APP.views['next-up'].shown?.(); if (id) APP.openJob = pinned = id; };
const recent = () => shifted.filter(s => performance.now() - s.at < WAY);      // two changes may come close together: the button has to have stood there before both
const standing = () => $$(PRESS).filter(e => !e.closest('[inert]')).map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && r.height && r.bottom > 0 && r.top < innerHeight).map(([e, r]) => ({ k: same(e), l: r.left, t: r.top, r: r.right, b: r.bottom }));
addEventListener('click', ev => {
  if (!ev.isTrusted || !ev.detail || !(shifted = recent()).length) return;      // detail 0: the keyboard, which goes by the button and not by the place
  const el = ev.target.closest?.(PRESS), at = (x, d) => ev.clientX >= x.l - d && ev.clientX <= x.r + d && ev.clientY >= x.t - d && ev.clientY <= x.b + d, here = l => l.some(x => x.k === same(el) && at(x, 8)), left = s => s.was.some(x => x.k !== same(el) && at(x, 0) && s.now.some(y => y.k === x.k) && !s.now.some(y => y.k === x.k && at(y, 0)));
  if (!el || !shifted.some(s => here(s.now) && !here(s.was) && (!s.own || left(s)))) return;      // what the person opened themselves since then is theirs to press
  ev.preventDefault(); ev.stopImmediatePropagation(); line('This page just changed. Nothing was pressed', { bad: true }); APP.say('This page just changed. Nothing was pressed');
}, true);
document.addEventListener('focusout', () => setTimeout(() => { if (owed && !writing()) redraw(owed); }, 200));
// The phone's keyboard takes half the screen. While somebody types in a panel its heading scrolls away with the rest and the bar of places is gone, so the words being typed are in sight.
// They come back under a finger that may be tapping what was there before, so for as long as it takes to see them (0.3 s) they take no press.
let barsAt = -1e9; addEventListener('click', ev => { if (performance.now() - barsAt < 300 && ev.isTrusted && ev.target.closest?.('header>nav, .pl-bar')) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
let boxOut = 0; const typingIn = e => !!e && phone.matches && /^(TEXTAREA|INPUT)$/.test(e.tagName) && !/^(checkbox|radio|date)$/.test(e.type) && !e.closest('#find');
const boxLeft = () => { clearTimeout(boxOut); boxOut = setTimeout(() => { const r = document.documentElement; if (typingIn(document.activeElement) || !r.classList.contains('typing')) return; const l = $('#leaf'), y = l.scrollTop, h = $('.leaf-head', l); r.classList.remove('typing'); barsAt = performance.now(); l.scrollTop = 0; const b = $('.leaf-body', l); if (b && y) b.scrollTop = Math.max(0, y - (h ? h.offsetHeight : 0)); }, 250); };
// A box that is drawn away while it has the focus never says that it was left: then the next thing that gets the focus says it.
document.addEventListener('focusin', ev => { if (!typingIn(ev.target)) return document.documentElement.classList.contains('typing') && boxLeft(); clearTimeout(boxOut); const r = document.documentElement; if (r.classList.contains('typing')) return; r.classList.add('typing'); if (ev.target.closest('#leaf')) ev.target.scrollIntoView({ block: 'center' }); });
document.addEventListener('focusout', boxLeft);
// What is typed is kept until it is sent, through a reload and a lost sign-in. A box asks for it with data-keep="its own name".
document.addEventListener('input', ev => { const k = ev.target.dataset && ev.target.dataset.keep; if (k) typed(k, ev.target.value); });

/** draws the page and an open panel again, now */
APP.redraw = () => { APP.draw(); if (stack.length) drawLeaf(false); };

APP.boot = () => {
  M.on(redraw); playing = true; M.refresh('own'); playing = false; const toRead = /^#\/review\b/.test(location.hash), old = L.modern(location.hash);        // a message that says a letter waits for you opens that letter
  if (old) try { history.replaceState(history.state, '', location.pathname + location.search + old); } catch (e) { /* fine without */ }
  const u = under(location.hash); at = read(location.hash); if (toRead) { const j = M.nextUp().find(x => /approve|second/.test(x.kind)); if (j) APP.openJob = j.id; }
  try { history.replaceState({ n: 0 }, '', u ? '#next-up' : location.href); } catch (e) { /* fine without */ } APP.draw(); outside(); if (u) APP.leaf(u.id);
  // With the leaf open, the wheel moves the leaf wherever the pointer is, also over its own heading. In Week and Bills it moves the page, also from the row above it.
  addEventListener('wheel', ev => { const b = stack.length ? $('#leaf .leaf-body') : $('.view:not([hidden]) :is(.wk,.ah,.bl,.pg,.u-pg)'); if (b && !b.contains(ev.target) && !ev.target.closest('#find')) b.scrollTop += ev.deltaY; }, { passive: true });
  document.addEventListener('scroll', ev => { if (ev.target.classList && ev.target.classList.contains('leaf-body')) $('#leaf').classList.toggle('under', ev.target.scrollTop > 2); }, true);
  if (document.fonts) document.fonts.ready.then(() => { if (!writing() && $('#me')) APP.draw(); });      // they may come after the sign-in page has taken this one's place
  document.documentElement.dataset.ready = '1';
  lookUp();
};
