// The shell: which view is open, the side leaf, the Undo line, the keyboard, and one place where every press is handled.
// A control says what it does with data-do="verb" (and data-a, data-b). Any screen can add verbs: APP.verbs.nudge = (a, b, el) => {...}
// Screens put themselves in APP.views (a whole view: { draw, play }) and APP.places (a leaf: arg => ({ title, html, ... })). main.js loads them and boots.
import * as W from './words.js';
import * as M from './m.js';
import * as A from './act.js';
import { KIT } from './kit.js';
import { typed } from './keep.js';
import { modern } from './links.js';
import { can, hasPlan, planners } from './can.js';
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
// TABS: the pages reached from the menu, itself or under More. UNDER: which of the menu's five a page belongs to. BACK: where a page opened from nowhere goes back to.
const TABS = ['next-up', 'week', 'ahead', 'bills', 'legislators', 'committees', 'plan'], UNDER = { bill: 'bills', issue: 'bills', legislator: 'more', legislators: 'more', committees: 'more' }, BACK = { bill: 'bills', issue: 'bills', legislator: 'legislators' };
const NAME = { 'next-up': 'Next Up', week: 'Week', ahead: 'Ahead', bills: 'Bills', legislators: 'Legislators', committees: 'Committees', plan: 'My Plan' }, VIEWS = [...TABS, 'legislator', 'bill', 'issue', 'lost'];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width:999px)'), EASE = 'cubic-bezier(.3,.05,.15,1)';
const verbs = {}; let view = 'next-up', arg = null, stack = [], came = null, busyUntil = 0, playing = false, undoTimer = 0, acting = false, owed = false;
export const APP = { verbs, views: {}, places: {}, calm, phone, EASE, openJob: null, toSort: 0, under: [], get view() { return view; }, get arg() { return arg; }, get leafId() { return stack.length ? stack[stack.length - 1][0] : null; }, get leafOpen() { return !!stack.length; } };

APP.say = t => { const s = $('#say'); s.textContent = s.textContent === t ? `${t}\u00a0` : t; };      // the same words twice are read out twice
APP.rest = ms => { busyUntil = Math.max(busyUntil, performance.now() + ms); };          // ignore presses for a moment, so a double press cannot do two things

// ---------- addresses ----------
// Every page has one: #bills, #bills/testimony, #legislator/last-name, #bill/HB2121, #issue/e-cigarettes. A hyphen does for the slash (#bill-hb2121), because a link
// to the page around this one can only carry letters, digits and hyphens. Anything else says so and offers the nearest list.
// A bill of an earlier session has its year in the address, #bill/2026/HB10, because numbers begin again every session.
// My Plan is a page only for whoever has one (can.js). For anybody else its address opens Next Up.
const tab = v => TABS.includes(v) && (v !== 'plan' || hasPlan());
const under = hash => { const h = String(hash).replace(/^#\/?/, '').split('?')[0].toLowerCase(); return h ? APP.under.find(x => x.at === h && x.on()) : null; };      // a panel with an address opens over Next Up
const read = hash => {
  if (under(hash)) return ['next-up', null];
  let h = String(modern(hash) || hash).replace(/^#\/?/, '').split('?')[0]; try { h = decodeURIComponent(h); } catch (e) { /* as it was typed */ }
  if (!h) return ['next-up', null]; if (TABS.includes(h.toLowerCase())) return [tab(h.toLowerCase()) ? h.toLowerCase() : 'next-up', null]; if (/^bills[/-]testimony$/i.test(h)) return ['bills', 'testimony'];
  const m = h.match(/^(legislator|bill|issue)[/-](.+)$/i); if (!m) return ['lost', h]; const k = m[1].toLowerCase(), x = m[2];
  if (k === 'bill') { const q = x.match(/^(?:(20\d\d)[/-])?([A-Za-z]{2,3})[\s_-]*0*(\d+)$/); if (!q) return ['lost', h]; const n = `${q[2].toUpperCase()} ${q[3]}`, y = q[1] && +q[1] !== M.state().year ? ` of ${q[1]}` : ''; return ['bill', n + y]; }
  if (k === 'issue') { const i = M.issue(x); return i ? ['issue', i.slug] : ['lost', h]; }
  const l = M.legislator(x) || M.legs().find(z => M.slug(z.name.replace(/^\S+ /, '')) === M.slug(x) || M.slug(z.last) === M.slug(x)); return l ? ['legislator', l.id] : ['lost', h];
};
const billAt = n => { const m = String(n).match(/^(\S+) (\d+)(?: of (\d+))?$/); return m ? `${m[3] ? m[3] + '/' : ''}${m[1]}${m[2]}` : n; };
const write = (v, a) => v === 'lost' ? a : a ? `${v}/${v === 'bill' ? billAt(a) : v === 'legislator' ? M.slug(M.legislator(a).name.replace(/^\S+ /, '')) : a}` : v;
// What a page is called, for "back to" and for the window's own name.
const called = (v, a) => NAME[v] ? (a === 'testimony' ? 'Testimony' : NAME[v]) : v === 'bill' ? a : v === 'issue' ? M.issueOf(a) || 'Issue' : v === 'legislator' ? M.legislator(a)?.name || 'Legislator' : 'Back';
// Each step back returns to the same scroll and the same control. What is kept is only in this page's memory; the browser holds the number of the step.
const kept = new Map(), scroller = () => (APP.views[view]?.scroller ? APP.views[view].scroller() : view === 'next-up' ? $('#v-next-up') : $('.view:not([hidden]) :is(.wk,.ah,.bl,.pg)')), sameAs = s => s && $$('#page [data-do]').find(x => x.dataset.do === s.do && x.dataset.a === s.a && x.dataset.b === s.b && x.getClientRects().length); let here = 0, top = 0;
const spotOf = e => e && e.dataset && e.dataset.do ? { do: e.dataset.do, a: e.dataset.a, b: e.dataset.b } : null;
const keep = () => { const b = scroller(), e = came || spotOf(document.activeElement); kept.set(here, Object.assign(kept.get(here) || {}, { v: view, a: arg, y: b ? b.scrollTop : 0, spot: e ? { do: e.do, a: e.a, b: e.b } : null })); };
// An open panel is a step of its own, so that Back, on the laptop or by the phone's own gesture, closes it and stays on the page. A page opened from the panel takes that step's place.
let leaving = false, wanted = false;
const inLeaf = () => !!(history.state && history.state.leaf), stepIn = () => { if (inLeaf() || leaving) return; try { history.pushState({ n: here, leaf: true }, ''); } catch (e) { /* fine without */ } }, stepOut = () => { if (inLeaf() && !leaving) { leaving = true; history.back(); } };
const push = () => { if (leaving) { wanted = true; return; } const h = '#' + write(view, arg), over = inLeaf(); if (location.hash === h) return stepOut(); try { for (let i = here + 1; i <= top; i++) kept.delete(i); top = ++here; history[over ? 'replaceState' : 'pushState']({ n: here }, '', h); } catch (e) { /* a locked-down frame: the page still opens */ } };
// A job picked from the list is a step too: Back returns to the job before it, and does not leave the page.
APP.picked = (was, id) => { if (inLeaf() || leaving) return; try { if (history.state && history.state.n === here && history.state.back) return history.replaceState({ n: here, job: id, back: true }, '');      // one step, however many were opened
     history.replaceState({ n: here, job: was }, ''); history.pushState({ n: here, job: id, back: true }, ''); } catch (e) { /* fine without */ } };
const jobStep = () => { const j = history.state && history.state.n === here && view === 'next-up' && !stack.length && history.state.job; if (!j || !M.job(j) || j === APP.openJob) return; rested(); APP.openJob = j; APP.draw(); const b = scroller(); if (b) b.scrollTop = 0; };
const outside = () => { document.title = `${view === 'next-up' ? 'Next Up 2' : called(view, arg)}, HIPHI`; };      // the first page has the app's own name, so that its tab is told from Next Up's
// The page before this one, if it was one of ours.
APP.before = () => { const k = kept.get(here - 1); return k ? called(k.v, k.a) : null; };
// "Approved" rests on Next Up until the next job is asked for. Another page, Next Up itself or another job asks for it too (R-450). True when it was resting.
const rested = () => !!APP.views['next-up']?.end?.();
// Opens a page: a bill, a legislator, an issue. The heading takes the keyboard.
APP.open = (v, a) => { shut(); rested(); keep(); APP.close(true, true); unpin(); view = v; arg = a; push(); APP.draw(); const b = scroller(); if (b) b.scrollTop = 0; outside(); arrive(true); };
const arrive = first => { const s = $('.view:not([hidden])'); if (!calm.matches && first) s.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: EASE }); const h = $('h1', s); if (h && first) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
// The address of the page that is open, for somebody else.
APP.link = () => location.href.split('#')[0] + '#' + write(view, arg);

// ---------- drawing ----------
APP.draw = () => {
  $('#me').innerHTML = `<i></i><span>${KIT.esc(M.me())}</span>${KIT.line('bell', 28, 2.6)}`; $('#me').setAttribute('aria-label', `${M.me()}: alerts and sign out`); drawWord();
  VIEWS.forEach(k => { $('#v-' + k).hidden = k !== view; });
  markNav();
  const v = APP.views[view]; if (v) v.draw($('#v-' + view)); owed = false;
};
// ---------- the menu ----------
// Four pages and More. More holds what is looked up and not worked through: the legislators, the committees, and the Capitol's words and dates.
// APP.under: panels that belong here for whoever may use them, { id, name, may, say, words }. Each puts itself in; the search finds them by the same list. at: its own address, #public, which a message links to.
// It opens over the page, and the menu shows More as chosen on everything it holds, the panel of words and dates too.
// Whoever has a plan has six places on a laptop. The phone's bar holds five, so there Ahead makes room for My Plan and is the first thing under More.
const places = () => $$('nav>a, nav>button').filter(a => !a.hidden), aside = () => hasPlan() && phone.matches;
const markNav = () => { const p = $('nav>[href="#plan"]'), h = $('nav>[href="#ahead"]'); if (p) { p.hidden = !hasPlan(); h.hidden = aside(); }
  const t = stack.length && stack[stack.length - 1], at = t && (t[0] === 'help' && t[1] === 'words' || /^plan(s|of)$/.test(t[0]) || APP.under.some(x => x.id === t[0])) || view === 'ahead' && aside() ? 'more' : UNDER[view] || view;
  places().forEach(a => { const on = (a.id === 'more' ? 'more' : a.getAttribute('href').slice(1)) === at; on ? a.setAttribute('aria-current', a.id === 'more' ? 'true' : 'page') : a.removeAttribute('aria-current'); }); };
const menuHtml = () => { const one = (tag, attrs, name, say) => `<${tag} ${attrs}><b>${name}</b>${say ? `<span>${say}</span>` : ''}</${tag}>`, page = (v, name, say) => one('a', `href="#${v}" data-do="morego" data-a="${v}"${view === v ? ' aria-current="page"' : ''}`, name, say);
  return (aside() ? page('ahead', 'Ahead', 'What is coming, by date') : '') + page('legislators', 'Legislators', 'Senate and House, and where they stand') + page('committees', 'Committees', 'Chair, members, hearings and our bills') + (planners().length ? one('button', 'type="button" data-do="moreplans"', 'Coordinators’ plans', 'What each one chose for the month') : '') + APP.under.filter(x => x.may()).map(x => one('button', `type="button" data-do="moreleaf" data-a="${x.id}"`, x.name, x.say())).join('') + one('button', 'type="button" data-do="morewords"', 'Capitol words and dates', ''); };
const menuOpen = () => $('#more-menu')?.hidden === false;      // the sign-in page has no menu
const shut = back => { if (!menuOpen()) return; $('#more-menu').hidden = true; $('#more').setAttribute('aria-expanded', 'false'); if (back) $('#more').focus({ preventScroll: true }); };
const openMenu = focus => { const m = $('#more-menu'); m.innerHTML = menuHtml(); m.hidden = false; $('#more').setAttribute('aria-expanded', 'true'); if (focus) m.firstElementChild.focus({ preventScroll: true });
  if (!calm.matches) m.animate([{ opacity: 0, transform: `translateY(${phone.matches ? 16 : -8}px)` }, { opacity: 1, transform: 'none' }], { duration: 180, easing: EASE }); };
verbs.more = () => menuOpen() ? shut() : openMenu();
verbs.morego = v => { shut(); APP.go(v); const s = $('#v-' + v), h = $('h1', s); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } else $('#more').focus({ preventScroll: true }); };
APP.fromMore = (id, arg) => { shut(); $('#more').focus({ preventScroll: true }); APP.leaf(id, arg); };
verbs.morewords = () => APP.fromMore('help', 'words'); verbs.moreleaf = id => APP.fromMore(id);
// A press anywhere else closes it. On the phone that press does nothing more: it was meant to put the sheet away, not to do what lies behind it.
document.addEventListener('click', ev => { if (!menuOpen() || ev.target.closest('#more, #more-menu')) return; shut(); if (phone.matches && !ev.target.closest('nav, #undo')) { ev.preventDefault(); ev.stopPropagation(); } }, true);
document.addEventListener('focusin', ev => { if (menuOpen() && !ev.target.closest('#more, #more-menu')) shut(); });
// A teammate named you on a bill: one mark beside your name, until you have read it.
const drawWord = () => { const l = M.unread(), w = $('#word'), f = $('#find-box'); w.hidden = !l.length; w.innerHTML = l.length ? `${KIT.line('say', 28, 2.6)}<b>${l.length}</b>` : ''; w.setAttribute('aria-label', l.length ? `${l.length} ${l.length === 1 ? 'message' : 'messages'} for you, from ${KIT.esc(M.list([...new Set(l.map(t => t.who))]))}` : 'No messages');
  // A long name or a message leaves less room for the box: then it says one word, whole.
  if (f) { const c = getComputedStyle(f), room = f.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight); f.placeholder = room > 0 && room < 148 && !phone.matches ? 'Find' : 'Find or do anything'; } };
APP.go = (v, job, sub) => {                                                                   // open a view, and in Next Up a certain job
  shut(); const was = rested(); if (job) { APP.openJob = job; A.open(job); }
  keep(); APP.close(true, true); const changed = v !== view; if (changed && !job) unpin(); view = tab(v) ? v : 'next-up'; arg = sub || null; push();
  APP.draw(); if (changed && !calm.matches) $('#v-' + view).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  outside();
  if (job) { const h = $('#v-next-up h1'); if (h) h.focus({ preventScroll: true }); if (view === 'next-up') APP.views[view].up(); }
  else if (was && view === 'next-up') APP.views[view].up();
};

// ---------- the leaf: everything tucked away opens here ----------
const drawLeaf = (enter) => {
  const [id, arg] = stack[stack.length - 1], p = APP.places[id] ? APP.places[id](arg) : APP.places.staff6 ? APP.places.staff6(id, arg) : { title: 'Not here yet', html: '' }, el = $('#leaf'), top = $('.leaf-body', el), keep = !enter && top ? top.scrollTop : 0, had = !enter && el.contains(document.activeElement) ? document.activeElement : null, sign = x => [x.tagName, x.dataset.do, x.dataset.a, x.dataset.b, x.dataset.key, x.dataset.draft].join(), was = had && sign(had), sorts = had && had.dataset.do === 'sort' ? $$('[data-do=sort]', el).indexOf(had) : -1;
  el.className = (p.tone || 'paper-tone') + (p.page ? ' paged' : '');
  el.innerHTML = `<div class="leaf-head">${stack.length > 1 ? `<button type="button" class="round" data-do="back" aria-label="Back">${KIT.line('back')}</button>` : ''}<button type="button" class="round end" data-do="close" aria-label="Close">${KIT.line('close')}</button>${p.page ? `<div class="leaf-top"><button type="button" class="leaf-page" ${KIT.does('page', ...p.page)}>Open the full page</button>${p.tell ? `<button type="button" class="leaf-page" ${KIT.does('tellteam', p.tell)}>Tell the team</button>` : ''}</div>` : ''}${p.news || ''}<h1 class="d" id="leaf-title" tabindex="-1">${p.title}</h1>${p.sub ? `<p class="leaf-sub">${p.sub}</p>` : ''}</div><div class="leaf-body">${p.html}</div>`;
  $('.leaf-body', el).scrollTop = keep; el.classList.toggle('under', keep > 2); if (p.after) p.after(el); APP.room();
  markNav(); if (enter) $('#leaf-title').focus({ preventScroll: true }); // The same control again, if it is still there; else the heading, never whatever happens to stand in its place. Only sorting goes on to the same answer for the next bill.
  else if (had) ($$('button, a, input, textarea, select', el).find(x => sign(x) === was) || $$('[data-do=sort]', el)[sorts] || $('#leaf-title')).focus({ preventScroll: true });
};
APP.leaf = (id, arg) => {
  if (id === 'hearing') APP.otherSitting(arg);
  shut(); const first = !stack.length; if (first) { const e = document.activeElement; came = { e, do: e.dataset.do, a: e.dataset.a, b: e.dataset.b }; }
  stack.push([id, arg]); const el = $('#leaf'); el.hidden = $('#veil').hidden = false; $('#page').inert = true; drawLeaf(true);
  if (first) stepIn();
  if (calm.matches) return;
  if (first) { el.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 320, easing: EASE }); $('#veil').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); }
  else $('.leaf-body', el).animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE });
};
APP.back = () => { if (stack.length < 2) return APP.close(); stack.pop(); drawLeaf(true); };
// "You are going" names one hearing: it does not stay on the screen under another one, whose panel or page says who is going there (R-440).
APP.otherSitting = id => { const n = $('#undo:not([hidden]) [data-do=undo]')?.dataset.a, e = n && M.logOf().find(x => x.n === +n); if (e && /^att:/.test(e.on) && e.on !== `att:${id}`) $('#undo').hidden = true; };
// on: a page opens next, and takes the panel's step in the browser's history.
APP.close = (now, on) => {
  if (!stack.length) return; stack = []; APP.makeRoom(); markNav(); if (!on) stepOut(); const el = $('#leaf'), veil = $('#veil'); $('#page').inert = false;
  const done = () => { if (!stack.length) { el.hidden = veil.hidden = true; el.innerHTML = ''; } };
  if (now || calm.matches) done(); else { veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.then(a => { done(); a.cancel(); }); el.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: 220, easing: EASE, fill: 'forwards' }).finished.then(a => { done(); a.cancel(); }); }
  // back to what opened it, or to its twin if the page was drawn again meanwhile
  const back = !now && came && (document.contains(came.e) ? came.e : came.do && $$('#page [data-do]').find(x => x.dataset.do === came.do && x.dataset.a === came.a && x.dataset.b === came.b) || $('.view:not([hidden]) h1, nav [aria-current]')); if (back) back.focus({ preventScroll: true }); came = null;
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
  const b = how.el || document.activeElement, wait = setTimeout(() => { if (b && b.setAttribute) b.setAttribute('aria-busy', 'true'); }, 120); let e = null;
  try { e = await patient(M.hold(fn)); } catch (x) { clearTimeout(wait); acting = false; if (b && b.removeAttribute) b.removeAttribute('aria-busy'); M.refresh('own'); APP.trouble(x); if (x.changed) APP.toChange(x.changed); return null; }
  clearTimeout(wait); acting = false; if (b && b.removeAttribute) b.removeAttribute('aria-busy'); if (!e) { M.refresh('own'); return null; } if (did) did.t = performance.now();      // a slow save: the page changes only now
  if ($('#undo.bad:not(.stay)')) $('#undo').hidden = true;      // an earlier refusal is no longer true, on the real tracker too (R-440)
  const play = view === 'next-up' && !how.stay && how.moment && APP.views['next-up'].play;
  if (play) { APP.close(true); playing = true; try { play(how.moment, how.job, () => { M.commit(e); playing = false; return e; }); } finally { playing = false; } if (e.more || e.unread || phone.matches && !APP.views[view].resting()) APP.undoLine(e); }      // more: not all of it was done, which the card alone does not say
  else { M.commit(e); if (!e.quiet || how.tell) APP.undoLine(e); }
  APP.rest(how.moment ? 700 : 250); if (e.say) APP.say(e.unread || e.say); return e;
};
/** What went wrong, in words, in the place where a change is told. Nothing was changed: the page has already gone back to what is saved. */
APP.trouble = x => {
  const off = navigator.onLine === false, lost = /failed to fetch|networkerror|load failed|abort|timed? ?out/i.test(x && x.message || ''), out = x && (x.status === 401 || /jwt|not authenticated|session/i.test(x.message || ''));
  if (!x?.plain) console.error(x);
  // The database's own refusals, and the ones data.js words itself, say why. Trying again would not help, so they are shown as they are.
  const why = x && !x.plain && (x.code === 'P0001' || (x.constructor === Error && !x.code && !lost)) && /^\p{Lu}.*\S$/su.test(x.message || '') ? x.message : x?.code === '42501' && !out ? 'The tracker does not let you do this. Nothing was changed.' : ''; if (why) return line(/[.!?]$/.test(why) ? why : `${why}.`, { bad: true });
  // The answer was lost, and with it whether it was saved. So nothing is claimed: the tracker is read again, and the page shows what is there.
  if (lost && !off && APP.again) { line('The connection broke. Looking up what was saved.', { bad: true, stay: true }); APP.again().then(ok => line(ok ? 'The connection broke for a moment. The page now shows what was saved, so look before you do it again.' : 'The tracker is not answering. Reload the page to see whether it was saved.', { bad: true, stay: !ok, reload: !ok })); return; }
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
  if (!phone.matches || stack.length || view !== 'next-up' || $('#undo').hidden) return;
  const l = $$('#v-next-up .job.open .acts>.btn').filter(b => b.offsetParent), name = $('#v-next-up .job.open :is(h1,h2)'); if (!l.length || !name) return;
  let page = l[0].parentElement; while (page && !(page.scrollHeight > page.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(page).overflowY))) page = page.parentElement; page = page || document.scrollingElement;
  const at = e => { let t = 0, p = e; for (; p && p !== page; p = p.offsetParent) t += p.offsetTop; return t - page.scrollTop + (p ? page.getBoundingClientRect().top : 0); }, last = l[l.length - 1], u = $('#undo'), foot = u.offsetTop;
  const by = Math.min(at(last) + last.offsetHeight + 8 - foot, at(name) - $('header').getBoundingClientRect().bottom - 8); if (by <= 0 || at(l[0]) > foot + u.offsetHeight) return;
  const was = seen ? standing() : null; page.scrollBy({ top: by, behavior: 'instant' }); if (was) shifted = [...recent(), { at: performance.now(), was, now: standing(), own: true }];
};
const line = (say, o) => {
  const el = $('#undo'); clearTimeout(undoTimer); requestAnimationFrame(() => APP.makeRoom(true)); el.hidden = false; el.classList.toggle('bad', !!o.bad); strip(!!o.stay); el.innerHTML = `${o.bad ? '' : KIT.tick(24)}<b>${KIT.esc(say)}</b>${o.tell ? `<button type="button" data-do="tellmate" data-a="${KIT.esc(o.tell.id)}" data-b="${KIT.esc(o.tell.who)}">Tell ${KIT.esc(o.tell.who)}</button>` : ''}${o.undo ? `<button type="button" data-do="undo" data-a="${o.undo}">Undo</button>` : o.reload ? '<button type="button" data-do="reload">Reload</button>' : `<button type="button" data-do="hush" aria-label="Close this message">${KIT.line('close', 24)}</button>`}`; if (o.bad) APP.say(say);
  if (!calm.matches) el.animate([{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: EASE });
  const hide = () => { if (document.hidden || el.matches(':hover, :focus-within')) undoTimer = setTimeout(hide, 3000); else el.hidden = true; }; if (!o.stay) undoTimer = setTimeout(hide, o.bad ? 16000 : 12000);
};
APP.tell = say => { line(say, {}); APP.say(say); };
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
APP.undoLine = e => e.sorted && phone.matches && APP.toSort && stack.length && stack[stack.length - 1][0] === 'sort' ? (failureGone(), APP.say(e.say)) : line(e.unread || `${e.say}${/^(ask|vote|file|late)$/.test(e.kind) ? '. The team can see it' : ''}${e.then ? `. ${e.then}` : ''}`, { undo: M.canUndo(e) ? e.n : 0, tell: e.tell });
APP.undo = async n => {
  const l = M.logOf(), e = n ? l.find(x => x.n === +n) : l.filter(M.canUndo).pop(); if (acting) return; $('#undo').hidden = true; if (!e) return; if (!M.canUndo(e)) return APP.trouble({ plain: true, message: 'Too late to take that back here.' });
  acting = true; try { await patient(M.hold(e.back)); } catch (x) { acting = false; M.refresh('own'); APP.trouble(x); return; } acting = false; const done = () => { M.forget(e); M.commit(null); playing = false; return e; };
  if (view === 'next-up' && !stack.length && (e.finish || e.notNow)) { playing = true; try { APP.views['next-up'].play('undo', e.job, done); } finally { playing = false; } } else done();
  APP.rest(400); if (e.gone) APP.tell(e.gone); APP.say(`Undone: ${e.say}`);
};

// An Undo that can be seen never does nothing. Pressed while the page still rests, it waits for the rest to end. Only a second press on the
// same spot is left out: it belongs to the press before it, and must not take back what that one has just done.
let last = { t: -1e9, x: 0, y: 0, undo: false }, later = 0;
const repeated = (ev, el) => { const t = performance.now(), near = Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < 40, r = ev.detail > 1 || near && (t - last.t < 400 || last.undo); last = { t, x: ev.clientX, y: ev.clientY, undo: el.dataset.do === 'undo' }; return r; };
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
const acts = el => { const d = el.dataset.do, j = d === 'main' && M.job(el.dataset.a); return ACTS.test(d) || !!j && (!!j.nodoc || !M.kind(j).out) || /^(main|opened|mailed)$/.test(d) && !/^(nx-next|nx-open|job|leaf|page|mailed)$/.test(did.on) && billOf(el) !== did.bill; };
// Two ordinary things are not asked about twice (R-440): Send in the box that Nudge has just opened, which is what the press before asked for; and one Send after another down a list, once the
// next piece has stood long enough to be seen (LIST). Sooner than that the press was meant for the piece before.
const LIST = 3000, opensSend = el => el.dataset.do === 'nudge1' ? did.on === 'nx-nudge' && did.a === el.dataset.a : el.dataset.do === 'nudge' && did.on === 'unfold' && did.a.startsWith(`nudge:${el.dataset.a}|`);
const sends = el => el.dataset.do === 'finish' && /^(write|fix)$/.test(M.job(el.dataset.a)?.kind);
const unseen = (ev, el) => {
  if (!did || !(ev.detail > 0) || Math.hypot(ev.clientX - did.x, ev.clientY - did.y) >= SPOT || what(el) === did.what || /^(notnow|lead|nudge)$/.test(did.on) && el.dataset.do === did.on || opensSend(el)) return false;
  const t = performance.now(), burst = did.told && t - did.told < BURST; return (burst || !did.told && t - did.t < (M.logOf().length !== did.n || billOf(el) !== did.bill ? did.send && sends(el) ? LIST : SAVED : OPENED)) && acts(el);
};
const heldBack = el => {
  const first = !did.told, e = M.logOf().slice(did.n).filter(x => x.who === M.me() && x.say).pop(), n = billOf(el); did.told = performance.now(); if (!first) return;
  line(`${e ? e.say : 'This page just changed'}. Press again ${el.dataset.do === 'notnow' && M.bill(n) ? `to put off ${n}` : e && M.bill(n) && n !== e.bill ? `for ${n}` : 'if you meant it'}`, { bad: true, undo: e && phone.matches && M.canUndo(e) ? e.n : 0 });
  const u = $('#undo').getBoundingClientRect(), r = el.getBoundingClientRect();
  if (r.bottom > u.top && r.top < u.bottom && r.right > u.left && r.left < u.right) el.scrollIntoView({ block: 'center', behavior: APP.calm.matches ? 'auto' : 'smooth' });      // the line lies over the button it speaks of
};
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
  page: (v, a) => APP.open(v, a), pageback: () => APP.before() ? history.back() : APP.go(view === 'lost' && /^hearing\//i.test(APP.arg) ? 'week' : BACK[view] || 'next-up'),      // a hearing's page is drawn by way of 'lost' (heard.js), and its button says Week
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
  reload: () => location.reload(), hush: () => { $('#undo').hidden = true; strip(false); },
  // The main button. On the real tracker what lies outside opens by itself (a link); in the practice copy the leaf stands in for it. Approving and looking twice finish at once.
  main: async id => { const j = M.job(id); if (!j) return; if (j.nodoc) { const e = await APP.change(() => A.make(id), { stay: true, tell: true }); if (e && e.made) { if (view === 'next-up') { APP.openJob = e.job || (M.job(j.bill) || {}).id; APP.draw(); } if (M.DEMO && e.job) APP.leaf('outside', e.job); } return; } await claim(id); M.kind(j).out ? APP.leaf('outside', id) : verbs.finish(id); },
  copy: async (t, b, el) => { try { await navigator.clipboard.writeText(t); APP.tell('Copied'); } catch (e) { APP.trouble({ plain: true, message: 'This browser did not let us copy. Select the words and copy them.' }); } },
});
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-do]'); if (ev.target.id === 'veil') return APP.close(); if (!el) return;
  if (!acting && unseen(ev, el)) { ev.preventDefault(); if (performance.now() - did.t > 700) heldBack(el); return; }
  const twice = repeated(ev, el), rests = performance.now() < busyUntil; if (rests && !acting && !twice && el.dataset.do === 'undo') { pressed(ev, el); return undoSoon(el.dataset.a, el); }
  if ((acting && el.dataset.do !== 'reload') || rests) { if (el.tagName === 'A') ev.preventDefault(); return; } const f = verbs[el.dataset.do]; if (!f) { console.error('Nothing answers data-do="' + el.dataset.do + '"'); return; }
  if (el.tagName === 'A' && el.target !== '_blank') ev.preventDefault(); pressed(ev, el); f(el.dataset.a, el.dataset.b, el, ev);
});
document.addEventListener('keydown', ev => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName), mod = ev.metaKey || ev.ctrlKey;
  if (ev.key === 'Escape' && menuOpen()) { ev.preventDefault(); return shut(true); }
  if (ev.key === 'Escape' && !ev.defaultPrevented && stack.length) { ev.preventDefault(); return stack.length > 1 ? APP.back() : APP.close(); }
  if (mod && ev.key.toLowerCase() === 'k') { ev.preventDefault(); APP.close(true); return $('#find input') && $('#find input').focus(); }
  // The keyboard's Undo is the newest one that can be seen, never something done earlier and out of sight; held down, it is still one.
  if (mod && !ev.shiftKey && ev.key.toLowerCase() === 'z' && !typing) { ev.preventDefault(); const b = [...$$('#undo:not([hidden]) [data-do=undo]'), ...$$('.view:not([hidden]) [data-do=undo]')].filter(x => x.getClientRects().length && !x.closest('[inert]')).sort((x, y) => y.dataset.a - x.dataset.a)[0]; if (b && !ev.repeat) APP.undo(b.dataset.a); return; }
  if (mod || ev.altKey || typing) return;
  if (ev.key === '/') { ev.preventDefault(); APP.close(true); $('#find input') && $('#find input').focus(); }
  else if ('1234'.includes(ev.key) && !stack.length) APP.go(TABS[ev.key - 1]);
  else if (ev.key === '5' && !stack.length && hasPlan()) APP.go('plan');
  else if (ev.key === (hasPlan() ? '6' : '5') && !stack.length) openMenu(true);
  else if (stack.length && ev.key === 'Tab') { /* the page behind is inert, so Tab stays in the leaf */ }
});
document.addEventListener('keydown', ev => { const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key], tabs = places(), i = tabs.indexOf(document.activeElement); if (!d || i < 0) return; ev.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; if (n.id !== 'more') APP.go(n.getAttribute('href').slice(1)); n.focus(); });
document.addEventListener('click', ev => { const a = ev.target.closest('nav>a, .logo'); if (a) { ev.preventDefault(); APP.go(a.getAttribute('href').slice(1)); } });
// Back, Forward, or an address typed by hand. The step that is left is remembered first, while it is still on the screen.
const travel = () => {
  shut();
  if (leaving) { leaving = false; if (wanted) { wanted = false; push(); } else if (stack.length) stepIn(); return; }
  if (stack.length && !inLeaf() && history.state && history.state.n === here) { if (stack.length < 2) return APP.close(); APP.back(); return stepIn(); }
  if (inLeaf() && !stack.length) return history.back();                 // forward, to a panel that is closed: there is nothing to show
  const u = under(location.hash), [v, a] = read(location.hash), n = history.state && history.state.n; if (u) { keep(); APP.close(true); view = v; arg = a; for (let i = here + 1; i <= top; i++) kept.delete(i); try { history.replaceState({ n: ++here }, '', '#next-up'); top = here; } catch (e) { /* fine without */ } APP.draw(); outside(); return APP.leaf(u.id); }
  if (v === view && a === arg && n === here) return jobStep(); rested(); keep(); APP.close(true); view = v; arg = a;
  if (n == null) { for (let i = here + 1; i <= top; i++) kept.delete(i); top = ++here; try { history.replaceState({ n: here }, ''); } catch (e) { /* fine without */ } } else here = n;
  APP.draw(); outside(); const k = n == null ? null : kept.get(here), b = scroller(); if (b) b.scrollTop = k ? k.y : 0; const f = k && sameAs(k.spot); if (f) f.focus({ preventScroll: true }); else arrive(!TABS.includes(v)); };
addEventListener('popstate', travel); addEventListener('hashchange', travel);
let sized = 0, wide = innerWidth; addEventListener('resize', () => { if (phone.matches && innerWidth === wide) return; shut(); wide = innerWidth; cancelAnimationFrame(sized); sized = requestAnimationFrame(APP.draw); });     // a phone's keyboard and its address bar change only the height: nothing is drawn again under a thumb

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
const unpin = () => { if (pinned && APP.openJob === pinned) APP.openJob = null; pinned = null; }, stays = () => { if (view !== 'next-up') return; if (performance.now() - touched > 3e5) return unpin(); const id = !APP.openJob && APP.views['next-up'].shown?.(); if (id) APP.openJob = pinned = id; };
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
let barsAt = -1e9; addEventListener('click', ev => { if (performance.now() - barsAt < 300 && ev.isTrusted && ev.target.closest?.('nav, .pl-bar')) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
let boxOut = 0; const typingIn = e => !!e && phone.matches && /^(TEXTAREA|INPUT)$/.test(e.tagName) && !/^(checkbox|radio|date)$/.test(e.type) && !e.closest('#find');
document.addEventListener('focusin', ev => { if (!typingIn(ev.target)) return; clearTimeout(boxOut); const r = document.documentElement; if (r.classList.contains('typing')) return; r.classList.add('typing'); if (ev.target.closest('#leaf')) ev.target.scrollIntoView({ block: 'center' }); });
document.addEventListener('focusout', () => { clearTimeout(boxOut); boxOut = setTimeout(() => { const r = document.documentElement; if (typingIn(document.activeElement) || !r.classList.contains('typing')) return; const l = $('#leaf'), y = l.scrollTop, h = $('.leaf-head', l); r.classList.remove('typing'); barsAt = performance.now(); l.scrollTop = 0; const b = $('.leaf-body', l); if (b && y) b.scrollTop = Math.max(0, y - (h ? h.offsetHeight : 0)); }, 250); });
// What is typed is kept until it is sent, through a reload and a lost sign-in. A box asks for it with data-keep="its own name".
document.addEventListener('input', ev => { const k = ev.target.dataset && ev.target.dataset.keep; if (k) typed(k, ev.target.value); });

/** draws the page and an open panel again, now */
APP.redraw = () => { APP.draw(); if (stack.length) drawLeaf(false); };

APP.boot = () => {
  M.on(redraw); playing = true; M.refresh('own'); playing = false; const toRead = /^#\/review\b/.test(location.hash), old = modern(location.hash);        // a message that says a letter waits for you opens that letter
  if (old) try { history.replaceState(history.state, '', location.pathname + location.search + old); } catch (e) { /* fine without */ }
  const u = under(location.hash); [view, arg] = read(location.hash); if (toRead) { const j = M.nextUp().find(x => /approve|second/.test(x.kind)); if (j) APP.openJob = j.id; }
  try { history.replaceState({ n: 0 }, '', u ? '#next-up' : location.href); } catch (e) { /* fine without */ } APP.draw(); outside(); if (u) APP.leaf(u.id);
  // With the leaf open, the wheel moves the leaf wherever the pointer is, also over its own heading. In Week and Bills it moves the page, also from the row above it.
  addEventListener('wheel', ev => { const b = stack.length ? $('#leaf .leaf-body') : $('.view:not([hidden]) :is(.wk,.ah,.bl,.pg)'); if (b && !b.contains(ev.target) && !ev.target.closest('#find')) b.scrollTop += ev.deltaY; }, { passive: true });
  document.addEventListener('scroll', ev => { if (ev.target.classList && ev.target.classList.contains('leaf-body')) $('#leaf').classList.toggle('under', ev.target.scrollTop > 2); }, true);
  if (document.fonts) document.fonts.ready.then(() => { if (!writing() && $('#me')) APP.draw(); });      // they may come after the sign-in page has taken this one's place
  document.documentElement.dataset.ready = '1';
};
