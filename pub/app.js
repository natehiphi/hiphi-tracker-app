// HIPHI public tracker, redesign 9/19: the page frame and the router.
// Every screen is a module with { render(route), wire(route), bar?(route), tabs, tab }. This file decides which one
// shows, draws the header, the sandbox band and the bottom tab bar, and owns Back, scroll and the first load.
import { reportError } from './errlog.js';   // first, so its handlers are in place before the screens' code runs (R-111)
import { initLang, isEn, loadDbTranslations, S, D, DEMO, SEASON_OFF, app, esc, icon, toast, friendly, init, loadUser, onb, onbSet, wiz, firstVisit, readyForSession, sessionInfo, loadCatalog, applyCachedCatalog, catalogReady, followsAnything, hstDay, restoreFollows, issueFollowed } from './kernel.js';
import { MARK } from './art.js';
import { orgFoot } from './orgfoot.js';   // R-402: the organisation's name, address and site, drawn once at the end of each page
import { skeleton, keepWordsWhole, loadFail, failWords } from './ui.js';
import * as VL from './visitlog.js';   // the small shell (R-357 5c); a namespace, so a copy cached from before the split has no missing export to break on
import { abSettled, armOf, abSeen } from './variant.js';
if (window.__hiphiErrs) window.__hiphiErrs.ran = true;   // track.html's 20-second message is not needed: this code started (R-212 #49)
app.onAct = VL.logAct;   // markDone (core.js) calls it: an action marked done, counted by its kind only
// Counts wait for the first screen (R-357 5c): visitlog.js is a small shell; pub/visitlog-send.js sends and loads after it (firstScreenDone).
VL.holdCounts?.();
// testerlog.js changes the sandbox's band and starts a tester's session when it is evaluated, so it is asked for here only by the sandbox, by a
// tester's link (?t=, ?ab=, ?end=, ?fv=, ?rank=) or by a tab that already has a session (sessionStorage hiphi_tester*): off the first wave for everyone else (R-357 5c).
const testerWanted = () => { try {
  const q = new URLSearchParams(location.search); if (['t', 'ab', 'end', 'fv', 'rank'].some(k => q.has(k))) return true;
  for (let i = 0; i < sessionStorage.length; i++) if ((sessionStorage.key(i) || '').startsWith('hiphi_tester')) return true;
} catch { /* no storage: no session to carry on */ } return false; };
let testerMod = null;
const testerP = DEMO || testerWanted() ? import('./testerlog.js').then(m => (testerMod = m)).catch(() => {}) : null;

// Screens load on first use (R-122, the assessment's P5): a newcomer's first load carries the first visit and not Home,
// Find, People or More; a returning person's carries Home and not the first visit and its lessons (track.html preloads
// the right one from what this browser remembers, so the first screen costs no extra round trip); the committee pages,
// every bill, the tour and the walkthrough (helper.js, the largest module, which sets app.openHelper and app.openMail
// itself once loaded) come when first asked for. Until a module is in, a stand-in draws a skeleton under the right tab
// and asks for it; `load()` fetches it once and puts it in SCREENS in the stand-in's place. path() names the module.
// When its code cannot come (the connection dropped after the page loaded), the stand-in says so under its own header
// instead of a skeleton that never goes away (R-212 #49, DESIGN B-8). A browser keeps a module that failed to arrive as
// failed for the rest of the page's life, so Try again asks for it under a fresh address (?r=1); if that fails too, the
// next Try again reloads the page, which keeps the address.
const lazy = (key, path, o = {}) => {
  const ph = { tab: o.tab || 'find', tabs: o.tabs !== false, ownTop: !!o.ownTop, title: () => o.title || 'Loading', failed: false, tries: 0,
    load() { if (!ph.p) ph.p = import(path() + (ph.tries ? `?r=${ph.tries}` : '')).then(m => { for (const o of [SCREENS, KIT_SCREENS]) for (const n of Object.keys(o)) if (o[n] === ph) o[n] = m.default; return m; }).catch(e => { ph.p = null; throw e; }); return ph.p; },
    render() {
      if (ph.failed) return loadFail({ what: 'this page', retry: { 'data-lazyretry': key } });
      ph.load().then(() => render()).catch(e => { console.error(e); reportError('render', e); ph.failed = true; if (screenOf(parseRoute()) === ph) render(); });
      return `<div class="skelpage">${skeleton(4)}</div>`;
    },
    wire() { const b = document.querySelector(`#main [data-lazyretry="${key}"]`); if (b) b.onclick = () => { if (ph.tries >= 1) { location.reload(); return; } ph.failed = false; ph.tries = 1; render(); }; } };
  return ph;
};
// The layout test (R-187, pub/variant.js 'layout'): a browser on version A gets its Home and its bill page (pub/a/), which
// draw today's screens wherever version A has nothing of its own; every other screen is the same in both. The version is
// read as the module loads and kept for the page load (variant.js pins it), so the two never mix on one page.
// Since 11 Oct (R-222) the test has three versions and the calm Home is the first, everyone's Home while the test is off
// (pub/calm/home.js, Direction 1: today's bill page and tabs); 'today' is the Home as it was before, and 'a' is R-071's
// Layout A from September (pub/a/: its Home, its bill page, "You").
const oldA = () => !REC() && armOf('layout') === 'a';   // the layout test ended 19 Oct (backend 182): the redesign replaces A and today's Home
// The calm redesign of the rest of the public pages (R-303, Nate 10/17), with the bill page in layout 3 (R-302):
// everyone's since Nate's 19 Oct "make the new rec version the main version"; ?rec=0 brings back the old pages everywhere.
const REC = () => new URLSearchParams(location.search).get('rec') !== '0';   // everyone's since 19 Oct (Nate); ?rec=0 brings back the old pages
// Version 2 of the public tracker (R-357, Nate 30 Oct 2026: "Make the bold changes but keep the my issues tab. Make this a version 2 for
// the public."), behind ?v2=1 on the practice copy the way ?rec=1 was: the bill page as a slide (pub/v2/bill.js, pub/v2/v2.css), then
// the rest of its parts as they land. The hash router keeps the query, so the flag lasts the visit. One later flip to !== '0' makes it
// everyone's (then ?v2=0 brings the old page back for a while, as ?rec=0 did). A screen reads it as app.v2() (this file is on the
// first wave and every screen reaches `app` through the kernel; none imports this file).
// Look 4 (R-412, Nate 28 Nov 2026: "build it now", switched on when he says so): the redesign of the public pages (pub/l4/), built on the island
// road version, so V2() is true whenever L4() is. OFF for the public: ?look4=1 on the practice copy turns it on for a visit (the hash router
// keeps the query). ONE LINE turns it on for everyone: change `=== '1'` to `!== '0'` in the L4 line below (then ?look4=0 brings today's page back).
// A screen reads it as app.look4(). With it off no pub/l4/ file and no look-4 font is fetched, and no screen changes.
const L4 = () => new URLSearchParams(location.search).get('look4') === '1';
app.look4 = L4;
globalThis.HIPHI_L4 = L4;   // for pub/art.js, which imports nothing: HIPHI's issue marks come with look 4 (its rows were approved with them)
const V2 = () => new URLSearchParams(location.search).get('v2') === '1' || L4();
app.v2 = V2;
// Look 4's two typefaces (Bricolage Grotesque for headings, Figtree for text), asked for only under the switch, never for today's page.
if (L4()) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Figtree:wght@400;500;600;700&display=swap'; document.head.appendChild(l); }
// Version 3 of the public tracker (R-362, Nate 7 Nov 2026: act.html's parts folded into this app, the first visit kept but trimmed),
// behind ?v3=1 on the practice copy, a flag for review as v2 is, not a try-both test (pub/variant.js pins every test to its first
// version under it and counts nothing). V2() stays false under it; it borrows v2's letter. Its screens are pub/v3/: Home (a newcomer's
// front door, never the redirect to the welcome), Find's bills by issue, This week (the #/bills tab) and the bill page's top.
const V3 = () => new URLSearchParams(location.search).get('v3') === '1';
app.v3 = V3;
const calmHome = () => REC() || armOf('layout') === 'calm';   // the redesign is built on the calm Home (everyone's since 11 Oct)
const start = lazy('start', () => './start.js', { tabs: false, ownTop: true, title: 'Welcome' }), home = lazy('home', () => L4() ? './l4/home.js' : V3() ? './v3/home.js' : oldA() ? './a/home.js' : calmHome() ? './calm/home.js' : './home.js', { tab: 'home', title: 'Home' });
const find = lazy('find', () => L4() ? './l4/find.js' : REC() ? './rec/find.js' : './find.js', { tab: 'find', title: 'Find' }), people = lazy('people', () => L4() ? './l4/people.js' : './people.js', { tab: 'more', title: 'Your legislators' });
const more = lazy('more', () => L4() ? './l4/you.js' : './more.js', { tab: 'more', title: 'More' });
const profile = lazy('profile', () => './profile.js', { tab: 'more', title: 'Your profile' });   // R-147
const nextask = lazy('next', () => './nextask.js', { tabs: false, title: 'Welcome back' });   // R-237
const quiz = lazy('quiz', () => './quiz.js', { tab: 'more', title: 'What kind of advocate are you?' });   // R-217, a draft: the practice copy only (parseRoute)
const bill = lazy('bill', () => L4() ? './l4/bill.js' : V3() ? './v3/bill.js' : oldA() ? './a/bill.js' : V2() ? './v2/bill.js' : './bill.js', { tabs: false, title: 'Bill' }), mybills = lazy('mybills', () => L4() ? './l4/issues.js' : REC() ? './rec/mybills.js' : './mybills.js', { tab: 'bills', title: 'My issues' });
const mylists = lazy('mylists', () => './mylists.js', { tab: 'bills', title: 'A list' });
const committees = lazy('committees', () => L4() ? './l4/committee.js' : './committees.js'), allbills = lazy('allbills', () => L4() ? './l4/list.js' : './allbills.js')   // look 4's list (J6) is the all-bills page; the #/list/<slug> pages stay with find;
const week = lazy('week', () => './week.js', { tab: 'find', title: 'This week’s asks' });   // R-212 #36, a row on Find
const embed = lazy('embed', () => './embedcode.js', { tab: 'find', title: 'Put bills on your website' });   // R-212 #38, a row on Find
// A partner group's corner (R-328, Nate 10/22): its bills and words for HIPHI to approve, under You (pub/partner.js).
const partner = lazy('partner', () => './partner.js', { tab: 'more', title: 'Your group' });
// For advocacy groups, its request form, and the sign-in link HIPHI copies for a partner person (R-328 batch H, pub/groups.js).
const groups = lazy('groups', () => './groups.js', { tab: 'more', title: 'For advocacy groups' });
// A HIPHI partner's own public page and its issues (R-328 batch D, pub/partnerpub.js): #/from/<slug>[/<issue slug>].
const from = lazy('from', () => './partnerpub.js', { tab: 'find', title: 'Partner' });
// The calm redesign's issue page (R-302's option A) and category page (R-303), behind ?rec=1: their own module, so today's
// find.js draws them as before without it.
const recIssue = lazy('issue', () => L4() ? './l4/topic.js' : './rec/issue.js', { tab: 'find', title: 'Issue' });
// Version 3's Find (its bills by issue, pub/v3/bills.js) and This week (pub/v3/week.js, on the #/bills tab). The list, issue and category
// routes keep their own modules (find above, recIssue), and so does the header's search (it asks find for headerSuggest).
const find3 = lazy('find3', () => './v3/bills.js', { tab: 'find', title: 'Find' }), week3 = lazy('week3', () => './v3/week.js', { tab: 'bills', title: 'This week' });
// Each screen's stylesheet comes with it (R-122): track.html loads the base and the first screen's own, the rest come on
// first use, and all of them a moment after the first screen so a later tap never waits. The order of the original list
// is kept (a later file may override an earlier one; wide.css, the last, overrides them all).
// Off a phone's first wave (R-357 5c): actions.css comes with every screen but the first visit's (cssFor0), wide.css with the first
// screen only in a window of 900px or more (cssFor) and a moment after it on a phone, print.css after it too (track.html, __hiphiPrint.css).
const CSS_ORDER = ['base', 'fx', 'actions', 'start', 'next', 'lessons', 'onb', 'onb-p2', 'onb-p3', 'onb-p4', 'home', 'mybills', 'find', 'bill', 'people', 'committees', 'allbills', 'more', 'profile', 'talk', 'helper', 'tour', 'mylists', 'quiz', 'week', 'embedcode', 'partner', 'groups', 'wide', 'rec/rec', 'rec/issue', 'v2/v2', 'v2/letter', 'v3/card', 'v3/home', 'v3/bills', 'v3/week', 'v3/bill', 'v3/thanks', 'a/a', 'l4/kit', 'l4/start', 'l4/home', 'l4/bill', 'l4/find', 'l4/topic', 'l4/list', 'l4/you', 'l4/letter', 'l4/thanks', 'l4/committee', 'l4/people', 'l4/issues', 'l4/speak'];
// (SCREEN_CSS, not CSS: that name is the browser’s own object, CSS.escape.)
// Find, an issue, a category and a list draw their bills with mybills.js's rows, so mybills.css comes with them (R-184: an
// issue page opened from a shared link drew its rows unstyled for about two seconds, 409px wide on a 375px phone, so the
// phone zoomed the page out, and a Follow tapped then opened the profile sheet cut off at both edges).
// My issues draws its issue rows with find.css's .fd-irow, and a list its rows and back link with mybills.css and find.css:
// without them those pages drew unstyled for 1-3 seconds when opened directly (R-303, the walk of 10/17; R-184's kind).
const SCREEN_CSS = { start: ['start'], learn: ['start'], next: ['start', 'next'], home: ['home'], recap: ['home'], bills: ['mybills', 'find'], find: ['mybills', 'find'], issue: ['mybills', 'find'], category: ['mybills', 'find'], list: ['mybills', 'find'],
  bill: ['bill', 'mylists'], legislators: ['people'], legislator: ['people'], committees: ['committees'], committee: ['committees'], allbills: ['mybills', 'allbills'], week: ['mybills', 'find', 'week'], embed: ['embedcode'],   // its rows are mybills.js's (R-303: drawn unstyled and too wide for 2.5 s without it)
 
  more: ['more', 'talk', 'profile'], help: ['more', 'talk'], signin: ['more'], alerts: ['more'], settings: ['more', 'profile'], profile: ['more', 'profile'], privacy: ['more'], mylist: ['mybills', 'find', 'mylists'], shared: ['mybills', 'find', 'mylists'], quiz: ['quiz'], partner: ['partner'], groups: ['groups'], link: ['groups'], from: ['mybills', 'find'] };
// Version A's look (pub/a/a.css, scoped to body.va and its own classes) comes after wide.css, as track-a.html had it, on
// every screen but the first visit, which both versions share and other tests compare (R-187).
const cssFor0 = name => { const own = oldA() && !FIRST_VISIT.includes(name) ? [...(SCREEN_CSS[name] || []), 'a/a'] : SCREEN_CSS[name];
  return own && !FIRST_VISIT.includes(name) ? ['actions', ...own] : own; };
// The calm redesign of the other pages (R-303) brings its one stylesheet to every page after the first visit, with ?rec=1.
// The issue page draws the bill page's own action card and "Where it is now" (bill.css), and it and the category page have
// a few rules of their own (rec/issue.css).
const REC_CSS = { issue: ['bill', 'rec/issue'], category: ['rec/issue'] };
// Version 2 (?v2=1, R-357) brings pub/v2/v2.css after the calm redesign's, so a v2 screen's own rules win over rec.css's and its
// screen's. Only the screens that have a v2 page (V2_CSS) ask for it.
const V2_CSS = { bill: ['v2/v2'] };
// Version 3 (?v3=1, R-362): each of its screens' own stylesheet, after everything else's (pub/v3/).
const V3_CSS = { home: ['v3/card', 'v3/home'], find: ['v3/bills'], bills: ['v3/card', 'v3/week'], bill: ['v3/bill'] };
// Look 4 (?look4=1, R-412): pub/l4/kit.css on every route (after all the others, so its tokens win), then the screen's own. start.css's
// look-4 part is for the first visit's routes, letter.css for the letter (letterCss below).
const L4_CSS = { start: ['l4/start'], learn: ['l4/start'], next: ['l4/start'], home: ['l4/home'], recap: ['l4/home'], bill: ['l4/bill'], find: ['l4/find'], issue: ['l4/topic'], category: ['l4/topic'], allbills: ['l4/list'],
  more: ['l4/you'], help: ['l4/you'], signin: ['l4/you'], alerts: ['l4/you'], privacy: ['l4/you'], committees: ['l4/committee'], committee: ['l4/committee'],
  legislators: ['l4/people'], legislator: ['l4/people'], bills: ['l4/issues'], speak: ['l4/home', 'l4/speak'] };   // the committee and lawmaker pages (Nate 28 Nov: "clicking on a committee doesn't look right")
const wideCss = () => matchMedia('(min-width: 900px)').matches ? ['wide'] : [];   // R-357 5c: a wide window's first screen needs it; a phone's comes after
const cssFor = name => { const base = REC() && !FIRST_VISIT.includes(name) ? [...(cssFor0(name) || []), ...(REC_CSS[name] || []), 'rec/rec'] : cssFor0(name);
  const own2 = V2() && V2_CSS[name] ? [...(base || []), ...V2_CSS[name]] : base;
  const own3 = V3() && V3_CSS[name] ? [...(own2 || []), ...V3_CSS[name]] : own2;
  const own = L4() ? [...(own3 || []), 'l4/kit', ...(L4_CSS[name] || [])] : own3;
  return own && [...own, ...wideCss()];
};
const FIRST_VISIT = ['start', 'learn', 'next'];   // and a later visit's ask (R-237), drawn in the first visit's frame
const cssLink = n => document.querySelector(`link[rel="stylesheet"][href="pub/${n}.css"]`);
const cssDone = new Set(), cssP = {};
const cssOne = n => cssP[n] ??= new Promise(res => {
  const done = () => { cssDone.add(n); res(); };
  const have = cssLink(n); if (have && have.sheet) return done();
  const l = have || document.createElement('link'); l.rel = 'stylesheet'; l.href = `pub/${n}.css`; l.onload = l.onerror = done;
  if (!have && n === 'wide') l.media = '(min-width: 900px)';
  if (!have) { const after = CSS_ORDER.slice(CSS_ORDER.indexOf(n) + 1).map(cssLink).find(Boolean); document.head.insertBefore(l, after || null); }
});
// base.css has applied (R-357 5c). track.html loads it with media=print and flips it to every screen when it arrives, so a screen
// drawn before that showed without its rules for a frame on a slow line. Every ensureCss waits for it and render() draws a skeleton
// until it is in; after 3 seconds, or on an error, the screens draw as they are (a lost stylesheet must not hold the page).
// wide.css is all min-width rules, so the media on its link says the same: on a phone it applies to nothing.
let baseGone = false;
const baseIn = () => { if (baseGone) return true; const l = cssLink('base'); return !l || (!!l.sheet && l.media !== 'print'); };
const baseP = baseIn() ? Promise.resolve() : new Promise(res => {
  const l = cssLink('base'), done = gone => { if (gone) baseGone = true; if (l.media === 'print') l.media = 'all'; res(); };   // (track.html's listener ran first)
  l.addEventListener('load', () => done(false)); l.addEventListener('error', () => done(true)); setTimeout(() => done(true), 3000);
});
const ensureCss = names => Promise.all([baseP, ...(names || []).map(cssOne)]);
const cssReady = names => baseIn() && (names || []).every(n => cssDone.has(n) || !!cssLink(n)?.sheet);
// The screen a route needs, module and stylesheet, loaded before its first draw (no skeleton for the first screen).
// The kit preview (R-412, the practice copy only): ?demo=1&look4=1&kit=1 draws each part of pub/l4/kit.js once, in Home's place.
const KIT_SCREENS = { kit: lazy('kit', () => './l4/kitpreview.js', { tab: 'home', title: 'Look 4 kit' }) };   // (a stand-in swaps itself for its module in the object that holds it)
const screenOf = route => L4() && DEMO && route.name === 'home' && new URLSearchParams(location.search).get('kit') === '1' ? KIT_SCREENS.kit : SCREENS[route.name] || SCREENS.home;
const ensureScreen = route => { const s = screenOf(route); return Promise.all([s.load ? s.load() : null, ensureCss(cssFor(route.name))]); };
// The bill page's and Home's tour (pub/tour.js) loads only when this browser has not finished it.
let tourMod = null; const tourLoad = () => tourMod ? Promise.resolve(tourMod) : Promise.all([import('./tour.js'), ensureCss(['actions', 'tour'])]).then(([m]) => tourMod = m.default);   // (the bill page's tip draws an action card)
app.billTour = () => tourLoad().then(t => t.startBill()).catch(e => console.error(e));   // the bill page's "Take the tour" (X10-4)
const tourWanted = route => { try { return (route.name === 'bill' && !localStorage.getItem('hiphi_tour_bill')) || (route.name === 'home' && !V3() && !localStorage.getItem('hiphi_tour_home')); } catch { return false; } };
let helperMod = null;
// Version 2 (?v2=1, R-357 Part 2): the letter in three screens (pub/v2/letter.js, pub/v2/letter.css) loads with the walkthrough, which hands
// it every new letter; without the flag neither file is fetched. Version 3 (?v3=1, R-362) uses the same letter, with its own Mahalo
// (pub/v3/thanks.js, which fills helper.js's V3); a Mahalo that cannot come leaves helper.js's own, so its failure does not stop the letter.
const v3Thanks = () => V3() ? import('./v3/thanks.js').catch(e => console.error(e)) : null;
const letterCss = () => [...(V2() || V3() ? ['v2/letter'] : []), ...(V3() ? ['v3/thanks'] : []), ...(L4() ? ['l4/kit', 'l4/letter', 'l4/thanks'] : [])];   // look 4's letter parts come after v2's (its Mahalo: pub/l4/thanks.css)
const helperLoad = () => helperMod ? Promise.resolve(helperMod) : Promise.all([import('./helper.js'), ensureCss(['actions', 'helper', 'profile', ...letterCss()]), V2() || V3() ? import('./v2/letter.js') : null, v3Thanks()]).then(([m]) => { helperMod = m.default; return helperMod; });
app.openHelper = (...a) => helperLoad().then(() => app.openHelper(...a));
app.openMail = o => helperLoad().then(() => app.openMail(o));
// app.openLetter2(bill, kind, { hearing, resume, friend }): the v2 letter by name, for a screen that wants to open it (Home's "Finish sending
// your testimony"); until the files are in it answers with a promise of what the real one returns (true when the sheet opened).
const letter2Load = () => Promise.all([helperLoad(), import('./v2/letter.js'), ensureCss(['v2/letter', ...(V3() ? ['v3/thanks'] : []), ...(L4() ? ['l4/kit', 'l4/letter', 'l4/thanks'] : [])]), v3Thanks()]);
app.openLetter2 = (...a) => letter2Load().then(() => app.openLetter2(...a));
// A tab that reloads with the walkthrough open (iOS does this to a background tab while the person is in their mail app)
// comes back to it: helper.js's tryReopen runs from its wire(), so when its mark is set (its OPEN_KEY) it loads at once.
try { if (sessionStorage.getItem('hiphi_helper_open')) helperLoad().then(() => render()); } catch { /* storage blocked */ }

// name -> screen module. More covers help, sign in, alerts (R-146) and privacy; people covers legislators. The profile
// (R-147) is its own module, and Settings' old address opens it.
const SCREENS = { start, learn: start, home, recap: home, bills: V3() ? week3 : mybills, find: V3() ? find3 : find, issue: REC() || L4() ? recIssue : find, category: REC() || L4() ? recIssue : find, list: find, bill, legislators: people, legislator: people,
  committees, committee: committees, allbills, more, help: more, signin: more, alerts: more, settings: profile, profile, privacy: more, mylist: mylists, shared: mylists, quiz, next: nextask, week, embed, partner, groups, link: groups, from };
// "My issues" (Nate, 9/21, R-018 answer 4): the tab shows what a person follows, issue by issue. Its address stays #/bills.
const TABS = [['home', '#/', 'house', 'Home'], ['bills', '#/bills', 'star', 'My issues'], ['find', '#/find', 'search', 'Find'], ['more', '#/more', 'menu', 'More']];
// Version A's tabs (R-070 decision 6, tried there): "You" in More's place, for your legislators, your profile and help.
// The calm redesign has them too (R-303 decision 1, behind ?rec=1): what is left on More is all about the person. The tab
// still opens #/more and carries the initials once there is a profile.
const TABS_A = [...TABS.slice(0, 3), ['more', '#/more', 'circle-user', 'You']];
// Version 3's (R-362): This week in My issues' place, on its address (#/bills).
const TABS_V3 = [TABS[0], ['bills', '#/bills', 'calendar', 'This week'], ...TABS_A.slice(2)];
// Look 4's five tabs (R-412, R-418; Nate's pick 29 Nov): Home, Issues (My issues, #/bills), a raised round Speak up (#/speak, pub/l4/speak.js), Find, You.
const TABS_L4 = [TABS[0], ['bills', '#/bills', 'star', 'Issues'], ['speak', '#/speak', 'megaphone', 'Speak up'], ['find', '#/find', 'search', 'Find'], ['more', '#/more', 'flower', 'You']];
if (L4()) SCREENS.speak = lazy('speak', () => './l4/speak.js', { tab: 'speak', title: 'Take action' });
const tabsNow = () => L4() ? TABS_L4 : V3() ? TABS_V3 : oldA() || REC() ? TABS_A : TABS;
// Version A keeps My issues lit on an issue the person follows (R-070 problem 8: it lit Find).
// Under ?rec=1 an issue or a bill lights the tab the person came from (R-303 decision 3): opened from My issues it lights My
// issues, from Find Find, from Home Home, and a bill opened from that issue keeps it. go() writes the tab lit on the page a
// link was followed from into the new entry's history.state.from; Back returns to an entry with its own. Opened directly
// (a shared link), an issue they follow lights My issues and any other Find, as version A did.
const LIT_FOLLOWS = ['issue', 'bill'];
// Look 4 (R-418): a bill or an issue lights the tab it was opened from, and none when opened directly (a link); lawmakers light the tab they were opened from (You or Find), else You.
const tabOf = (route, scr) => L4() ? (LIT_FOLLOWS.includes(route.name) ? history.state?.from || '' : route.name === 'legislators' || route.name === 'legislator' ? history.state?.from || scr.tab : scr.tab)
  : REC() && LIT_FOLLOWS.includes(route.name) && history.state?.from ? history.state.from
  : (oldA() || REC()) && !V3() && !L4() && route.name === 'issue' && issueFollowed(S.issueBySlug.get(route.slug)) ? 'bills' : scr.tab;
let litTab = '';   // the tab lit on the page drawn last (go() hands it on)

// ---- routes ----
// New form: #/, #/start/2, #/bills, #/find?q=, #/find/category/<key>, #/issue/<slug> (#/find/issue/<slug> too), #/list/<slug>, #/bill/HB1563 (#/bill/2026/HB1563 for an earlier session's bill), #/legislators,
// #/legislator/<id>, #/more, #/help, #/signin, #/settings, #/privacy. Links shared before 9/19 (#bill=HB1563,
// #list=slug, #legislator=id, #legislators) still open the same pages.
export function parseRoute(h = location.hash) {
  let m;
  const dh = decodeURIComponent(h || '');
  if ((m = /^#bill=([A-Za-z]+\s?\d+)/.exec(dh))) return { name: 'bill', num: m[1].replace(/\s/g, '').toUpperCase(), legacy: true };
  if ((m = /^#list=([a-z0-9-]+)/i.exec(dh))) return { name: 'list', slug: m[1], legacy: true };
  if ((m = /^#legislator=(\d+)/.exec(dh))) return { name: 'legislator', id: +m[1], legacy: true };
  if (/^#legislators$/.test(dh)) return { name: 'legislators', legacy: true };
  const [p, qs] = dh.replace(/^#/, '').split('?'), q = new URLSearchParams(qs || ''), seg = p.split('/').filter(Boolean);
  switch (seg[0]) {
    case undefined: return { name: 'home' };
    // No upper bound here on purpose. The guided start decides its own length (pub/start.js FLOW_IN)
    // and redirectFor sends anything past the end back to the last screen. Every hard cap written in
    // this file has been wrong within a day of the flow growing - first 4, then 9 - and the symptom is
    // silent: the hash moves, the screen does not.
    case 'start': return { name: 'start', step: seg[1] === '0' ? 0 : Math.max(1, +seg[1] || 1) };   // 0: the welcome (R-297)
    // One lesson on its own, in the moment it is needed (R-067 #11): #/learn/hearing, or #/learn/hearing/<bill id> to
    // teach it on that bill.
    case 'learn': return { name: 'learn', lesson: seg[1] || 'bill', bill: seg[2] || '' };
    // A later visit's one ask, as a full page (R-237, pub/nextask.js): boot() puts it here on a new day's first arrival.
    case 'next': return { name: 'next', kind: seg[1] || '' };
    case 'bills': return { name: 'bills' };
    case 'find': return seg[1] === 'issue' ? { name: 'issue', slug: seg[2] || '' } : seg[1] === 'category' ? { name: 'category', key: seg[2] || '' } : { name: 'find', q: q.get('q') || '' };
    // #/issue/<slug>/drafts (R-212 #50): My issues' "New drafts of HB 2121 and SB 2175" lands on the issue's bills, where each
    // changed one is marked (rec/issue.js landDrafts), not on the page's top.
    case 'issue': return { name: 'issue', slug: seg[1] || '', open: seg[2] === 'drafts' ? 'drafts' : undefined };
    case 'list': return { name: 'list', slug: seg[1] || '' };
    case 'mylist': return { name: 'mylist', id: seg[1] || '' };   // a person's own list, or one shared with them (R-013, pub/mylists.js)
    case 'l': return { name: 'shared', token: seg[1] || '' };      // a list shared by its link
    // #/bill/HB1563 means the current session's bill; #/bill/2026/HB1563 names the session, because numbers start
    // again at HB 1 every January (R-110).
    // #/bill/HB1780/testify (or /email) opens the bill with its walkthrough already open: for emails, texts and the calendar feed (R-124).
    // /ask, /floor, /conference and /governor open those asks the same way: the share pages' links (R-169, bill.js openAsk).
    // /attend (R-205) opens the hearing's when-and-where, for a friend asked to come to it.
    // /changes (R-212 #50) brings the bill's drafts into view: My issues' and the issue page's "New draft" line (pub/newdraft.js).
    case 'bill': { const yr = /^\d{4}$/.test(seg[1] || '') ? +seg[1] : 0, open = seg[yr ? 3 : 2]; return { name: 'bill', num: String((yr ? seg[2] : seg[1]) || '').toUpperCase(), year: yr || undefined, open: ['testify', 'email', 'attend', 'ask', 'floor', 'conference', 'governor', 'changes'].includes(open) ? open : undefined }; }
    // #/follow/flavored-tobacco-ban,cat:keiki: a "My issues link" (R-123): follows those issues in this browser, then Home.
    // ?f=1: sent by a friend ("Send my issues to a friend", R-212 #37), so the arrival says whose issues these are.
    case 'follow': return { name: 'follow', slugs: String(seg[1] || '').split(',').map(x => x.trim()).filter(Boolean), friend: q.get('f') === '1' };
    case 'legislators': return { name: 'legislators', from: q.get('from') || '' };
    case 'legislator': return { name: 'legislator', id: +seg[1] || 0, from: q.get('from') || '' };
    case 'committee': return { name: 'committee', code: String(seg[1] || '').toUpperCase() };
    case 'help': return { name: 'help', slug: seg[1] || '' };   // #/help/<slug> opens one conversation (R-075, pub/talk.js)
    // R-217: a draft, the practice copy only until Nate says yes. #/quiz the start (or the kept result), #/quiz/1 to #/quiz/5 the questions
    // (each step its own history entry, so a phone's back gesture steps back through them), #/quiz/result.
    // R-328: a partner group's corner, #/partner (its bills, issues, teammates and link), #/partner/add (find a bill),
    // #/partner/bill/<bill id> (the one-screen editor) and #/partner/issue/<id or new>; ?g=<slug> picks one of several groups.
    case 'partner': return { name: 'partner', part: ['add', 'bill', 'issue'].includes(seg[1]) ? seg[1] : '', id: seg[2] || '', g: q.get('g') || '' };
    // R-328 batch H: For advocacy groups. An invite link fills in the group: #/groups?name=<group>&site=<website>, read from the
    // address as it is (not decoded first, as q is), so an "&" or a "+" in a group's name survives.
    case 'groups': { const raw = new URLSearchParams(String(h || '').split('?').slice(1).join('?'));
      return { name: 'groups', invite: { name: (raw.get('name') || '').trim(), site: (raw.get('site') || '').trim() } }; }
    // #/link/<token_hash>: a partner person's one-time sign-in link (Staff v5 copies it). Opening it spends nothing; its
    // Continue signs in (pub/groups.js). Error reports name the screen only (errlog.js placeOf), never the token.
    case 'link': return { name: 'link', token: seg[1] || '' };
    // R-328 batch D: a HIPHI partner's public page, #/from/<slug>, and one of its issues, #/from/<slug>/<issue slug>.
    case 'from': return { name: 'from', slug: (seg[1] || '').toLowerCase(), issue: seg[2] || '' };
    case 'profile': return { name: 'profile', sub: seg[1] || '' };   // #/profile/voice and the other parts of Profile, under ?rec=1 only (R-304, pub/profile.js)
    case 'quiz': return DEMO ? { name: 'quiz', step: seg[1] === 'result' ? 6 : Math.min(5, Math.max(0, +seg[1] || 0)) } : { name: 'home', unknown: true };
    default: return SCREENS[seg[0]] ? { name: seg[0] } : { name: 'home', unknown: true };   // a mistyped or old address: Home, with a word (R-067)
  }
}
export const toHash = r => ({ bill: `#/bill/${r.year ? r.year + '/' : ''}${r.num}${r.open ? '/' + r.open : ''}`, list: `#/list/${r.slug}`, issue: `#/issue/${r.slug}`, category: `#/find/category/${r.key}`, legislator: `#/legislator/${r.id}`, legislators: '#/legislators',
  committee: `#/committee/${r.code}`, committees: '#/committees', help: r.slug ? `#/help/${r.slug}` : '#/help' })[r.name] || '#/';

// Someone on their first visit who arrived on a link (a friend's shared bill, an issue, a legislator) rather than at the
// front door (R-238, A4-1): their calm place to go is Find, the browse page, never the sign-up. The logo, the bill
// page's Back on a bill opened first, and the page put behind an old-form link all lead there; the Home tab is still
// Home (the sign-up, for them). The arrival is the first address this page load opened on, kept by boot().
const linkNewcomer = () => firstVisit() && !!S.arrivedOn && !FIRST_VISIT.includes(S.arrivedOn) && S.arrivedOn !== 'home';
const calmPlace = () => linkNewcomer() ? '#/find' : '#/';
app.calmPlace = calmPlace;
// The name of a page, for a Back button that says where it goes (R-238, A4-5; iOS names the screen behind, GOV.UK's back
// link says where). Short, so it fits the bill page's top bar beside the number; an issue's name is cut by CSS.
app.placeName = h => {
  const r = parseRoute(h); const sp = n => String(n || '').replace(/^([A-Z]+)(\d+)$/, '$1 $2');
  switch (r.name) {
    case 'home': case 'recap': return 'Home';
    case 'start': case 'learn': case 'next': return 'Welcome';
    case 'bills': return V3() ? 'This week' : 'My issues';
    case 'find': return 'Find';
    case 'issue': return S.issueBySlug?.get(r.slug)?.name || 'Issue';
    case 'category': return (S.cats || []).find(c => c.key === r.key)?.name || 'Issues';
    case 'list': case 'shared': return (S.lists || []).find(l => l.slug === r.slug)?.title || 'List';
    case 'mylist': return 'Your list';
    case 'bill': return sp(r.num) || 'Bill';
    case 'legislators': return REC() ? 'Your lawmakers' : 'Legislators';   // C-15's word under ?rec=1 (R-303), the You row's name
    case 'legislator': { const l = (S.legislators || []).find(x => x.id === r.id); return l ? `${l.chamber === 'S' ? 'Sen.' : 'Rep.'} ${l.name}` : 'Legislator'; }
    case 'committees': return 'Committees';
    case 'week': return 'This week’s asks';
    case 'embed': return 'Put bills on your website';
    case 'partner': return 'Your group';
    case 'groups': return 'For advocacy groups';
    case 'link': return 'Sign in';
    case 'from': return S.pwNames?.get(r.slug) || 'Partner';
    case 'committee': return S.committees?.[r.code]?.name || 'Committee';
    case 'more': return REC() ? 'You' : 'More';
    case 'help': return 'Help';
    case 'profile': case 'settings': return 'Your profile';
    case 'quiz': return 'Quiz';
    default: return '';
  }
};
// go('#/bills') pushes a history entry (Back works); { replace: true } swaps the current one.
function go(path, { replace = false, keepScroll = false } = {}) {
  if (!replace && path === (location.hash || '#/')) { window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  const y = window.scrollY;
  try { history.replaceState({ ...(history.state || {}), y }, ''); } catch { /* ignore */ }
  // prev: the page this step was opened from, so a back link can tell whether real Back leads where it says (R-041).
  // from: the tab lit here, which an issue or a bill opened from this page keeps lit under ?rec=1 (tabOf).
  if (replace) history.replaceState({ y: 0, prev: history.state?.prev, from: history.state?.from }, '', path); else history.pushState({ y: 0, prev: location.hash || '#/', from: litTab }, '', path);
  render();
  if (!keepScroll) window.scrollTo(0, 0);
}
app.go = go;
window.addEventListener('popstate', e => { render(); const y = e.state?.y || 0; requestAnimationFrame(() => window.scrollTo(0, y)); });
try { history.scrollRestoration = 'manual'; } catch { /* ignore */ }

// ---- the frame ----
// A stored sign-in means a session may exist, and that is only known once the library answers (earlyFirst, welcomeStays, the skeleton's header).
const storedSession = () => { try { return !!localStorage.getItem('hiphi-public-auth'); } catch { return false; } };
// Who is here (R-147): a profile is an email (signed in) or a text-alert number on this device (Nate 10/4: "only work with
// an email or phone number"). The name comes from the account, the letter helper or the first visit, whichever has one.
// Kernel-only on purpose (this file is on the first wave); pub/myprofile.js has the same rules for the lazy screens.
function whoAmI() {
  let me = {}, text = null; try { me = JSON.parse(localStorage.getItem('hiphi_me') || '{}') || {}; text = JSON.parse(localStorage.getItem('hiphi_text') || 'null'); } catch { /* private mode */ }
  if (!S.session && !(text && text.token && /^\d{10}$/.test(text.phone || ''))) return null;
  // One name (R-156): the account's, else the device's even when cleared, else the first visit's (myprofile.js myName).
  const name = String((S.session && S.profile?.name) || (typeof me.name === 'string' ? me.name : (S.user?.prefs || {}).name || wiz().name) || '').trim();
  // The ʻokina is a letter to Unicode, never an initial: "IK" for ʻIlima Kahale (myprofile.js initials).
  const w = name.normalize('NFC').replace(/[ʻʼ‘’'`-]/g, '').replace(/[^\p{L}\p{M}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  const one = x => (x.match(/\p{L}\p{M}*/u) || [''])[0];
  return { name, first: String(name.split(/\s+/)[0] || ''), ini: w.length ? (one(w[0]) + (w.length > 1 ? one(w[w.length - 1]) : '')).toUpperCase() : '' };
}
const avatar = (me, cls = 'hav') => `<span class="${cls}" aria-hidden="true">${me.ini ? esc(me.ini) : icon('user', { size: 18 })}</span>`;
// The wordmark, one markup for the skeleton and the header, so the real header replaces the skeleton's without a jump (R-357 5c).
const brandLink = () => `<a class="brand" href="${calmPlace()}" aria-label="Bill Tracker home">${MARK}<span class="bname"><b>Bill Tracker</b><small>Hawaiʻi Public Health Institute</small></span></a>`;
// skel: under the skeleton nobody is known yet, so a possibly signed-in person gets no "Sign in" that would change.
function header(route, scr, skel = false) {
  const inStart = route.name === 'start';
  // R-147: someone with a profile (an email or a text number) sees their initials at the top right, the usual place on a
  // laptop; everyone else keeps "Sign in" for a returning email.
  const me = whoAmI();
  const account = me ? `<a class="hbtn hacct" href="#/profile" aria-label="Your profile${me.name ? `, ${esc(me.name)}` : ''}">${avatar(me)}<span>${me.name ? esc(me.first) : 'Profile'}</span></a>`
    : DEMO || skel && storedSession() || route.name === 'link' ? '' : `<a class="hbtn hacct" href="#/signin?by=number">${icon('log-in')}<span>Sign in</span></a>`;   // not beside a sign-in link's own Continue (R-328 H)
  // Find has its own search box, so the header's box and its magnifier (phones) stay away there (R-238, A4-4: two
  // boxes kept in step read as two searches, and two ways into one search is one too many).
  // Under ?rec=1 the box says it finds lawmakers too (R-303 decision 4), as search does since R-238.
  const sw = REC() ? ['Search issues, bills and lawmakers', 'Search issues, bills, lawmakers'] : ['Search issues and bills', 'Search issues and bills: e-cigarettes, school meals'];
  const box = route.name === 'find' ? '' : `<form class="hsearch" role="search" data-hsearch><label class="sr" for="hq">${sw[0]}</label>${icon('search')}<input id="hq" type="search" placeholder="${sw[1]}" autocomplete="off" enterkeyhint="search"></form>`;
  const right = inStart ? (S.session || DEMO ? '' : `<a class="hbtn" href="#/signin?by=number">Sign in</a>`)
    : `${box}${route.name === 'find' ? '' : `<a class="hbtn hsearchbtn" href="#/find" aria-label="${sw[0]}" data-focussearch>${icon('search', { size: 24 })}</a>`}${account}`;
  const tab = tabOf(route, scr), nav = inStart ? '' : `<nav class="hnav" aria-label="Main">${tabsNow().map(([t, href, ic, label]) => `<a href="${href}" ${tab === t ? 'aria-current="page"' : ''}>${icon(ic)}${label}</a>`).join('')}</nav>`;
  // "nothing is sent" (R-212 #1): the practice copy keeps drafts on this device but sends nothing anywhere. "nothing is saved or
  // sent" wrapped the band to two lines on a phone, pushing every practice screen down (density, 15 Oct); this fits one line at 360px.
  return `${DEMO ? `<div class="band">${SEASON_OFF ? 'Sandbox · after the 2026 session · nothing is sent' : `<p>Sandbox · <span data-band-day>Mon, Mar 16, 2026</span> · ${testerMod?.testerActive() ? 'the screens you visit are noted for this test' : 'nothing is sent'}${nextDay()}</p>`}</div>` : ''}
    ${ownTopOf(route, scr) ? '' : `<header class="hdr"><div class="hdrin">${brandLink()}${nav}<span class="hspace"></span>${right}</div></header>`}`;
}
// Look 4 (R-412): a screen that draws its own top (its ocean hero with the back button or the greeting) says so with `ownTop: true` on its
// module object, or `ownTop(route)` when only some of its states do (a stand-in takes the flag from lazy()'s option). The frame then draws no
// header; every other screen gets the plain look-4 top bar (today's header, restyled by pub/l4/kit.css). Never true with the switch off.
const ownTopOf = (route, scr) => L4() && !!(typeof scr.ownTop === 'function' ? scr.ownTop(route) : scr.ownTop);
function tabbar(route, scr) {
  // R-147: the More tab carries the person's initials once they have a profile, so having one shows from every screen.
  const me = whoAmI(), tab = tabOf(route, scr);
  return `<nav class="tabs" aria-label="Main">${tabsNow().map(([t, href, ic, label]) => `<a href="${href}" ${t === 'speak' ? 'class="tab-speak" aria-label="Take action" ' : ''}${tab === t ? 'aria-current="page"' : ''}><span class="pill">${t === 'more' && me && !L4() ? avatar(me, 'tab-av') : icon(ic, { size: 24 })}</span>${label}</a>`).join('')}</nav>`;
}
// The practice copy's next day (R-187): Monday 16 March to Tuesday to Wednesday, with that day's real committee decisions
// (pub/testbed.js). A tester who has just finished the first visit sees Home in its welcome shape for the rest of that
// visit; "Next day" is the visit after, the Home the layout and Home's-top tests compare (the tester sheet says to press
// it). &later (track.html) ends the first visit's welcome; everything they followed stays.
const DAYS_ON = ['mon', 'tue', 'wed'];
function nextDay() {
  const q = new URLSearchParams(location.search), i = DAYS_ON.indexOf(q.get('day') || 'mon');
  if (i < 0 || i >= DAYS_ON.length - 1 || firstVisit()) return '';
  q.set('day', DAYS_ON[i + 1]); q.set('later', '1'); q.delete('restart');
  return ` · <a href="${esc(location.pathname + '?' + q.toString())}#/" data-nextday>Next day</a>`;
}

let lastRouteKey = '';
export function render() {
  // The start could not finish (R-212 #49): every draw is the card until the page is reloaded, so a later redraw (a
  // language's words arriving, the first visit's own timers) never puts back a screen with nothing to draw from. Except a first
  // visit's welcome, which needs no data (welcomeStays): it stays, and the card comes when they go on (R-357 5c).
  skelUp = false; document.body.classList.remove('sk');
  // A page kept after a failed start (keepEarly) stays while the address is the same: a late redraw (a lazy file arriving, a timer) has
  // nothing better to draw it from. Another address, a tap on a link or Back, is the card (it has nothing to draw that page from either).
  if (bootFailed && keptHash !== null) { if (location.hash === keptHash) return; keptHash = null; }
  if (bootFailed && !welcomeStays()) { drawBootCard(); return; }
  document.body.classList.remove('bootfail');
  let route = parseRoute();
  // A "My issues link" (R-123): follow its issues, say so, and land on Home (the first visit is skipped: they have a setup).
  // The redraw after the restore (R-187): restoreFollows loads the followed bills after this first draw, so without it Home
  // could stay on "finished for this session" until the next reload (seen on the practice copy's See it links).
  if (route.name === 'follow') { restoreFollows(route.slugs, { friend: route.friend }).then(() => render()).catch(e => console.error(e)); history.replaceState({ y: 0 }, '', route.friend ? '#/bills' : '#/'); route = parseRoute(); }
  // A mistyped or old address lands on Home with one line saying so, then becomes the plain Home address (R-067).
  if (route.unknown) { history.replaceState(history.state, '', '#/'); setTimeout(() => toast('That page isn’t here. This is the home page.'), 50); }
  // A first visit to the home page starts the guided start where the person left it.
  // One who has not begun yet opens on the welcome, step 0 (R-297); start.js passes the plans and a shared bill on to step 1.
  // Begun: any step drawn (start.js sets begun), or, for a first visit already under way before the welcome, a step past
  // the first or an issue ticked.
  // Version 3 (R-362): a newcomer's Home is the front door (pub/v3/home.js), never this redirect, and the welcome (step 0) is that door.
  if (V3() && route.name === 'start' && route.step === 0) { history.replaceState({ y: 0 }, '', '#/'); route = parseRoute(); }
  if (route.name === 'home' && firstVisit() && !V3()) { const w = wiz(), begun = w.begun || w.step > 1 || (w.issues || []).length;
    history.replaceState({ y: 0 }, '', `#/start/${readyForSession() ? 2 : begun ? w.step || 1 : 0}`); route = parseRoute(); }
  const scr = screenOf(route);
  litTab = tabOf(route, scr);
  const tabs = scr.tabs !== false && !(scr.noTabs && scr.noTabs(route));
  const bar = scr.bar ? scr.bar(route) : '';
  document.body.classList.toggle('va', oldA() && !FIRST_VISIT.includes(route.name));
  document.body.classList.toggle('notabs', !tabs);
  document.body.classList.toggle('withtabs', tabs);
  document.body.classList.toggle('hasbar', !!bar);
  document.body.dataset.screen = route.name;
  document.body.classList.toggle('rec', REC() && !FIRST_VISIT.includes(route.name));   // R-303, behind ?rec=1
  document.body.classList.toggle('v2', V2() && !FIRST_VISIT.includes(route.name));   // R-357, behind ?v2=1
  document.body.classList.toggle('v3', V3() && !FIRST_VISIT.includes(route.name));   // R-362, behind ?v3=1
  document.body.classList.toggle('l4', L4());   // R-412, behind ?look4=1: on EVERY route, the first visit included (look 4 draws that too)
  document.body.classList.toggle('l4own', ownTopOf(route, scr));
  // The screen's stylesheet first: until it is in, a skeleton under the right header, redrawn when it lands. A phone's welcome (step 0)
  // does not wait for start.css: its look is inline in track.html (#crit, compared frame for frame), start.css finishes it when it
  // arrives, with no redraw (start.js fits again as the page resizes). A wide window's welcome has rules only start.css holds.
  const need = cssFor(route.name), inline = route.name === 'start' && route.step === 0 && !wideCss().length && baseIn(), styled = cssReady(need) || inline;
  if (!styled) ensureCss(need).then(() => render()).catch(e => console.error(e));
  else if (inline) ensureCss(need).catch(e => console.error(e));
  // The early screen (R-423) holds the data of the page it drew and no more: another route is a stand-in until boot's render.
  const earlyOther = !!S.early && route.name !== S.arrivedOn;
  const draw = styled && !earlyOther ? scr : { render: () => `<div class="skelpage">${skeleton(4)}</div>`, wire() {} };
  let main;
  try { main = draw.render(route); } catch (e) { console.error(e); reportError('render', e); main = loadFail({ what: 'this page', retry: { onclick: 'location.reload()' } }); }
  const keep = location.hash === lastRouteKey ? focusKey(document.activeElement) : null;
  // The sticky action bar is part of the page's main content (it holds the page's main button), so it sits inside <main>.
  $app().innerHTML = `<button type="button" class="skip" data-skip>Skip to content</button>${header(route, scr)}
    <main id="main" tabindex="-1">${main}${FIRST_VISIT.includes(route.name) || !styled || earlyOther ? '' : orgFoot()}${bar ? `<div class="actionbar"><div class="inner">${bar}</div></div>` : ''}</main>
    ${tabs ? tabbar(route, scr) : ''}
    ${helperMod ? helperMod.render() : ''}`;
  document.title = (scr.title ? scr.title(route) + ' · ' : '') + 'HIPHI Bill Tracker';
  try { draw.wire && draw.wire(route); } catch (e) { console.error(e); }
  helperMod?.wire();
  wireFrame();
  // The layout test (R-187) is met where its versions differ on screen: Home, in session with something followed once the
  // first visit is behind them (the calm Home's .cm-met, version A's .ah, or today's everyday one).
  if (styled && route.name === 'home' && $app().querySelector('#main .cm-met, #main .ah, #main .hm-follow:not(.hm-welcome)')) abSeen('layout');
  if (keep && !document.querySelector('dialog[open]')) { const el = findByKey(keep); if (el && el !== document.activeElement) el.focus({ preventScroll: true }); }
  // Screen changes move focus to the page for screen readers (not on re-renders of the same screen).
  const key = location.hash;
  if (key !== lastRouteKey) { lastRouteKey = key; if (document.activeElement === document.body || !$app().contains(document.activeElement)) $app().querySelector('main')?.focus({ preventScroll: true }); }
  // The first bill page anyone opens gets a short tour (R-062, pub/tour.js); it decides for itself, and closes if the page moves on.
  try { if (S.early) { /* the tour waits for boot's render */ } else if (tourMod) tourMod.after(route); else if (tourWanted(route)) tourLoad().then(t => t.after(parseRoute())).catch(e => console.error(e)); } catch (e) { console.error(e); }
}
// ---- after the first screen (R-357 5c) ----
// Called where a screen has been drawn (the early welcome, boot's last render, the welcome kept after a failed start), not from render():
// a bill link's first render is a stand-in. The work then waits for the screen to have no skeleton left (at most 6 seconds: these files
// would compete with the page's own data on a thin line), then for idle time, 2 seconds at most.
let firstDrawn = false;
const afterFirst = fn => { let n = 0, done = false; const go = () => { if (done) return; done = true; try { fn(); } catch (e) { console.error(e); } };
  const idle = () => { if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 2000 }); setTimeout(go, 2000); };
  const look = () => { if (!document.querySelector('#main .skel') || ++n > 24) idle(); else setTimeout(look, 250); }; look(); };
function firstScreenDone() {
  if (firstDrawn) return; firstDrawn = true;
  try { performance.mark('hiphi-first-screen'); } catch { /* no timeline */ }   // tests/perf.py checks what was asked for before it
  afterFirst(() => {
    VL.releaseCounts?.();
    ensureCss(['wide']).catch(() => {});   // a phone turned into a laptop window
    window.__hiphiPrint?.css?.();          // the paper's stylesheet (track.html)
  });
}
let findMod = null, suggestMod = null;
const suggestLoad = () => suggestMod ? Promise.resolve(suggestMod) : import('./suggest.js').then(m => (suggestMod = m));
app.render = render;
app.ensureCss = ensureCss;   // start.js asks for the lessons' stylesheet with their module
const $app = () => document.getElementById('app');
// A redraw replaces every element, which used to drop keyboard and screen-reader focus to the top of the page after
// "More ways to help", a follow star, a stance chip... Remember what had focus (its id, or its first data-* hook) and
// give focus back to the same control afterwards.
function focusKey(el) {
  if (!el || el === document.body || !$app().contains(el)) return null;
  if (el.id) return { sel: '#' + CSS.escape(el.id) };
  const a = [...el.attributes].find(x => x.name.startsWith('data-') && x.value !== '');
  if (a) return { sel: `${el.tagName.toLowerCase()}[${a.name}="${CSS.escape(a.value)}"]` };
  const href = el.getAttribute && el.getAttribute('href');
  return href ? { sel: `a[href="${CSS.escape(href)}"]` } : null;
}
const findByKey = k => { try { return $app().querySelector(k.sel); } catch { return null; } };
const pathOf = h => String(h || '').split('?')[0];   // "#/find?q=meals" and "#/find" are the same page
function wireFrame() {
  // Plain <a href="#/..."> links push history on their own; keep them in-app and reset scroll.
  $app().querySelectorAll('a[href^="#/"]').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    // A back link ("Back to HB 1234", "All issues") is real Back when the page behind is the one it names. Otherwise it
    // takes this page's place instead of stacking a new one on top (R-041): stacking made a loop with the bill page's
    // own Back, which is real Back - bill -> senator -> "Back to HB 1234" (a new bill page) -> Back (the senator again).
    if (a.hasAttribute('data-back')) { const to = a.getAttribute('href'), prev = history.state?.prev;
      if (prev && pathOf(prev) === pathOf(to)) history.back(); else go(to, { replace: true }); return; }
    go(a.getAttribute('href'));
    if (a.hasAttribute('data-focussearch')) setTimeout(() => document.getElementById('q')?.focus(), 30);
  }));
  // "Skip to content" moves focus into the page. It used to be a #main link, which the router read as a page name.
  const skip = $app().querySelector('[data-skip]');
  if (skip) skip.onclick = () => { const m = document.getElementById('main'); m?.focus(); m?.scrollIntoView({ block: 'start' }); };
  const hs = $app().querySelector('[data-hsearch]');
  if (hs) { const inp = hs.querySelector('input'); const r = parseRoute(); if (r.name === 'find' && r.q) inp.value = r.q;
    hs.onsubmit = e => { e.preventDefault(); const q = inp.value.trim(); go('#/find' + (q ? '?q=' + encodeURIComponent(q) : '')); };
    // Matching issues and bills listed as you type (R-032). On Find itself the results under the page's box are the list.
    // Find's search code loads at the first letters typed, and the suggestions are asked for again once it is in; the
    // combobox itself (suggest.js) loads when the box is first focused (R-122: the first screen has no search box).
    // While that code is on its way the box says it is looking; when it cannot come (offline), the box says so (R-212 #49),
    // where it used to say that nothing matched.
    const source = q => { if (findMod) return findMod.headerSuggest(q);
      const p = find.load().then(m => { findMod = m; inp.dispatchEvent(new Event('input', { bubbles: true })); return new Promise(() => {}); });
      p.catch(e => console.error(e)); return { groups: [], more: p }; };
    const arm = () => suggestLoad().then(({ suggest }) => suggest(inp, { source, open: go, min: 3, wait: 200, when: () => parseRoute().name !== 'find', label: 'Suggested issues and bills',
      // Said when it is shown, so it follows the connection as it is then (ui.js failWords).
      busy: 'Looking for bills', failed: { toString: () => `We couldn’t search just now. ${failWords('search again')}` },
      empty: q => `No issues, bills or legislators match “${q}”. Try one word, like e-cigarettes, a bill number or a name.`,
      seeAll: (q, hits) => hits ? { href: '#/find?q=' + encodeURIComponent(q), label: `See all results for “${q}”` } : { href: '#/find', label: 'Browse all issues', icon: 'arrow-right' } })).catch(e => console.error(e));
    if (suggestMod) arm(); else inp.addEventListener('focus', arm, { once: true }); }
}
// The start could not finish (R-122, R-212 #49): ui.js loadFail's page size under the header, named for the screen it was
// opening, in the honest words (offline is the person's connection; anything else is ours, and says so). Its Try again
// reloads the page: the library or the first screen's code may be what failed, and a browser keeps those as failed.
let bootFailed = false;
// A first visit's welcome needs no data (R-357 5c): when the start cannot finish, a newcomer still gets it (or keeps it, if it is on the
// screen) and the card comes when they go on to the topics. Not for anyone who may be signed in: that is known once the library answers.
const welcomeStays = () => { if (storedSession()) return false; const r = parseRoute(); return (r.name === 'start' && r.step === 0 && !V3()) || (r.name === 'home' && firstVisit() && !V3()); };
let keptHash = null;   // the address of an early screen a failed start kept (keepEarly); null when none
function failBoot() {
  const early = !!S.early;   // the early screen (R-423) was drawn and the rest of the start failed
  bootFailed = true; S.early = false;
  if (early && keepEarly()) { keptHash = location.hash; return; }
  if (!welcomeStays()) { drawBootCard(); return; }
  if (!(document.body.dataset.screen === 'start' && document.querySelector('#app .st-hellopage'))) render();
  firstScreenDone();
}
// A start that fails after the early screen (R-423) drew Home or a bill from the first answer keeps that page: the grey blocks of what
// had not come yet are replaced by one line, in the page's own place, saying what could not load and a Try again (B-8, loadFail inline).
// Not the card that hid a whole page the person was already reading. A redraw at the same address changes nothing (render()); another address is the card,
// as before (render() with bootFailed). Without a page to keep (they moved on to the stand-in, or it is not there) the
// card, as for any start that fails before a draw. The line goes where the first block was; blocks that held a whole part alone
// (a card of grey bars) go with their empty wrappers; with no block left it opens the page's main.
const EARLY_WHAT = { bill: 'part of this bill' };
function keepEarly() {
  const main = $app()?.querySelector('main#main');
  if (!main || document.body.classList.contains('bootfail') || main.querySelector('.skelpage') || parseRoute().name !== S.arrivedOn) return false;
  const tpl = document.createElement('template');
  tpl.innerHTML = loadFail({ what: EARLY_WHAT[S.arrivedOn] || 'part of this page', inline: true, retry: { onclick: 'location.reload()' } });
  const note = tpl.content.firstElementChild, blocks = [...main.querySelectorAll('.skel')], parents = blocks.map(b => b.parentElement);
  // bare: nothing is left in it but grey blocks' leftovers (spacers). heads: its headings may stay and it is still bare (a card titled
  // "Who decides next" holding only grey bars); never the page's own h1.
  const bare = (e, heads) => { if (e.querySelector('a, button, img, svg, input, select, textarea, h1')) return false;
    const c = heads ? e.cloneNode(true) : e; if (heads) c.querySelectorAll('h2, h3, h4, h5, h6').forEach(h => h.remove());
    return !c.textContent.trim() && (heads || !e.querySelector('h2, h3, h4, h5, h6')); };
  const host = blocks.length ? blocks[0].parentElement.closest('p, li, section, article, div') : null;
  blocks.forEach(b => b.remove());
  if (host && host !== main && main.contains(host)) { if (bare(host)) host.replaceWith(note); else host.after(note); }
  else main.prepend(note);
  parents.forEach(p => { while (p && p !== main && p.isConnected && bare(p, true)) { const up = p.parentElement; p.remove(); p = up; } });
  main.querySelectorAll('[aria-busy="true"]').forEach(e => { e.removeAttribute('aria-busy'); if (e.getAttribute('aria-label') === 'Loading') e.removeAttribute('aria-label'); });
  return true;
}
// Named for the link it was opening: a bill, an issue, else the tracker. On My issues it also says the follows are safe: they
// are kept in this browser (or the account) and a start that fails never changes them (kernel.js loadUser reads them only).
const BOOT_WHAT = { bill: 'this bill', issue: 'this issue' };
const bootCard = () => { const n = parseRoute().name;
  return loadFail({ what: BOOT_WHAT[n] || 'the tracker', note: n === 'bills' ? 'What you follow is still saved.' : '', retry: { onclick: 'location.reload()' } }); };
function drawBootCard() {
  skelUp = false; document.body.classList.remove('sk');
  // No tabs, search or sign-in in the header (the ui-critic's review, A-12): each would only draw this card again.
  document.body.classList.add('notabs', 'bootfail'); document.body.classList.remove('withtabs', 'hasbar');
  $app().innerHTML = `<button type="button" class="skip" data-skip>Skip to content</button>${header({ name: 'error' }, {})}<main id="main" tabindex="-1">${bootCard()}</main>`;
  document.title = 'HIPHI Bill Tracker';
  wireFrame();
}
// Back on a signal: a "We couldn't load" on the page asks again by itself, once, as its Try again would (R-212 #49). Only
// when one is showing, so otherwise nothing is redrawn and nothing is asked for.
window.addEventListener('online', () => { const b = $app()?.querySelector('[data-loadfail]'); if (b) b.click(); });

// ---- keyboard (people with a keyboard only; Help lists these) ----
document.addEventListener('keydown', e => {
  const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  if (typing || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
  // "/" puts the cursor in the search box, as on GitHub and Gmail (R-238, A4-4): the header's where it shows (laptops),
  // else Find's own (phones, and Find itself, where the header has none).
  if (e.key === '/') { e.preventDefault(); const hq = document.getElementById('hq');
    if (hq && hq.offsetParent) { hq.focus(); hq.select(); return; }
    if (parseRoute().name !== 'find') go('#/find'); setTimeout(() => document.getElementById('q')?.focus(), 30); }
  else if (e.key === '?') { e.preventDefault(); go('#/help'); }
});

// ---- first load ----
// Back after a month with things saved only in this browser: the one moment their loss is a real risk.
// Since R-067 it is the second visit, not the thirtieth day: an iPhone clears a site's storage after a week away, so
// the ask for an email ("so your issues are still here in January") comes the first time they are back on another day.
// nudge() keeps its own spacing after "Not now". The last visit is kept for Home's "Since you were here".
// Since R-237 (Nate 10/11) that ask is not a card on Home: it is one of the later visit's full pages (pub/nextask.js), and
// this says whether this is a new day's first arrival, when that page may come. The practice copy's days are its own
// ("Next day", ?day=), kept in hiphi_askday (the practice copy's copy, kernel.js), so a tester's next day counts.
function welcomeBack() {
  const o = onb(), last = o.lastVisit ? Date.parse(o.lastVisit) : 0;
  S.prevVisit = o.lastVisit || null;
  let fresh = !!last && hstDay(last) !== hstDay(Date.now());
  if (DEMO) { const day = new URLSearchParams(location.search).get('day') || 'mon';
    try { const was = localStorage.getItem('hiphi_askday'); fresh = !!was && was !== day; localStorage.setItem('hiphi_askday', day); } catch { fresh = false; } }
  onbSet({ lastVisit: new Date().toISOString() });
  // No navigator.storage.persist() here: some browsers answer it with a "store data in persistent storage?" prompt,
  // a permission box a visitor should never meet (Nate, 9/29). The profile ask (pub/nextask.js) is how saved issues are kept.
  return fresh;
}
// Android's "add to home screen" prompt, kept for Home's card rather than shown when the browser chooses.
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installPrompt = e; });
// One clock for the whole start (R-212 #49): from the moment this script runs, a start that has not finished in 20 seconds
// ends in the card with Try again. There were two clocks one after the other (the catalog's 10 seconds in track.html, then
// the start's own 12), so a connection that hung kept Home's skeleton up for 22 seconds. 20 rather than 12 (Nate's
// coordinator, 25 Oct): the old 12 started only once the code had arrived, so a slow phone still gets about the time it
// had, and is not told the tracker failed while it is only slow. A later start (a sign-in or a sign-out starts again) gets
// a clock of its own. The practice copy is one big file (about 6 MB; the testers' links), so it keeps its own, far longer,
// clocks, as before (R-122).
const START_MS = 20000;
// giveUp ends the first clock at once when the database is not answering (watchDb).
let giveUp = null;
const clock = (ms, early) => { const p = new Promise((_, rej) => { setTimeout(() => rej(new Error('timeout')), ms); if (early) giveUp = rej; }); p.catch(() => {}); return p; };
let firstClock = DEMO ? null : clock(START_MS, true);
// "The tracker can't reach its data" within 3 seconds (R-357 5c), not after 16 to 18 of grey bars (the library, then the clocks).
// track.html's four early requests count their outcome in window.__hiphiNet (ok, bad: refused or an error status, n): all of them bad,
// or none answered 3 seconds after they were sent, ends the first clock in the card at once. One answer is enough to say the database
// is there (a slow line is only slow) and the clocks are what they were; 3 seconds because those requests took 2 on tests/perf.py's slow profile.
const DB_SILENT_MS = 3000;
function watchDb() {
  const net = window.__hiphiNet; if (DEMO || !net || !giveUp) return;
  const look = () => {
    if (net.ok > 0 || net.done || net.down) return;
    if (net.bad >= net.n || performance.now() - net.t0 >= DB_SILENT_MS) { net.down = true; giveUp(new Error('unreachable')); return; }
    setTimeout(look, 200);
  };
  net.check = look;   // a request that fails is looked at at once (track.html), not at the next tick
  look();
}
watchDb();
async function boot() {
  bootFailed = false; keptHash = null;
  await initLang(); if (!isEn()) loadDbTranslations();   // the person's language (R-166 step 3): English at once; another language waits for its words, so no screen is drawn half in each
  const timeout = firstClock || clock(DEMO ? 45000 : START_MS); firstClock = null;
  try {
    // The issues come first: what a person follows is worked out from them (063, R-018). HIPHI's live bills and the
    // session's reference data do not depend on that, so they start now, alongside (R-067 speed).
    // The bill-level code (core.js: the bills, the lists, the reference data) comes after the first screen (R-122): the
    // kernel is all app.js carries; track.html preloads core.js for a browser that has been here before.
    const C = await import('./core.js');
    if (!DEMO) { C.loadReference().catch(() => {}); C.loadPool().catch(() => {}); C.prefetchLists?.(); }
    // A first visit's first screen needs only the categories and issues (R-122): a copy kept from the last visit draws
    // it before the network answers, the live catalog draws it as soon as it lands, and the bills and lists follow.
    // Only when firstVisit() can already be trusted: never for a signed-in person (their actions come with the bills)
    // and never in the practice copy (one file, so nothing is early; and its seeded actions come with the bills too).
    // 10/1: an early render that judged wrong rewrote the address to #/start/1, and the bills' arrival could not undo it.
    const early = () => { if (!DEMO && !V3() && !S.session && firstVisit() && parseRoute().name === 'home') start.load().then(() => render()).catch(e => console.error(e)); };
    if (!DEMO && S.catalogLive !== 'full' && applyCachedCatalog()) { await loadUser(); early(); }   // (not over the network's full rows the early screen took, R-423)
    await Promise.race([(async () => { await loadCatalog(); await loadUser(); early(); await C.loadLists(); await C.loadBills(); })(), timeout]);
    // What Home and the first screen are made of must be in, or the start says it could not load (R-212 #49): an empty
    // catalog read as "You're not following any issues yet" and sent a shared issue link to Find with no topics. The copy
    // kept from the last visit will do (kernel.js catalogReady); HIPHI's moving bills (the pool) throw in loadBills.
    if (!catalogReady()) throw new Error('The catalog did not load');
    // The practice copy follows the real A/B switches (R-192): its first screen waits for them (they come in a moment,
    // long before the practice copy's one big file), so a version never changes under the person.
    if (DEMO) { await abSettled(5000); await testerP; }   // (the sandbox's band says whether a tester's path is being noted)
    // The practice copy's direct link to one step of the first visit (R-188): ?demo=1&fvstep=save (pub/fvjump.js). Before the
    // route is read, so the page opens on that step; the live page never loads that file.
    if (DEMO && /[?&]fvstep=/.test(location.search)) await (await import('./fvjump.js')).fvJumpFromAddress().catch(e => console.error(e));
    await ensureScreen(parseRoute());
    const fresh = welcomeBack();
    // Once a day, privately: did this browser come back, and after how long (R-067; visitlog.js, migration 078).
    VL.logDay({ follows: followsAnything(), signedIn: !!S.session, season: sessionInfo().phase === 'in' ? 'in' : 'off' });
    // Links shared before 9/19 become the new addresses; a first visit that arrives on a shared link gets Find behind
    // it, so Back goes somewhere helpful (R-238: it was the sign-up, and Back should never lead forward into a form).
    // Someone who went to add their email in the middle of a list task comes back to it once the emailed link signs
    // them in (R-013): that link opens the plain address, so the place was kept in this browser (pub/mylists.js).
    let place = null, lists = null;
    if (S.user) { lists = await import('./mylists.js'); place = lists.takePlace(); if (place) history.replaceState({ y: 0 }, '', place.hash); }
    let r = parseRoute();
    // A partner's own link (?via=<slug>, R-328 batch D: "opens the tracker with your bills first"): someone past the first
    // visit who opens the tracker itself (plain Home) lands on the partner's page, its bills and issues in its own words and
    // its welcome line, with Home behind it for Back. The first visit keeps its own path (its first screen says the welcome).
    // Only a group that writes on the tracker; a link-only partner's ?via= opens Home as before.
    let viaOpened = false;
    if (r.name === 'home' && !r.unknown && !place && !firstVisit() && /[?&]via=[a-z0-9-]{2,40}(&|$)/i.test(location.search) && !/[?&]via=(share|text|week|quiz|alert)(&|$)/i.test(location.search)) {
      try {
        const P = await import('./partners.js'); await P.loadPublic(); const p = P.viaPartner();
        if (p) { viaOpened = true; history.replaceState({ y: 0 }, '', '#/'); history.pushState({ y: 0, arrived: true, prev: '#/' }, '', P.fromPath(p.slug)); await ensureScreen(parseRoute()); r = parseRoute(); }
      } catch (e) { console.error(e); }
    }
    S.arrivedOn = r.name;   // where this page load began (linkNewcomer, R-238)
    // A later visit's one ask (R-237): only when they opened the tracker itself (plain Home), never on arrival from an alert,
    // an email or a shared link (those open their own address), and only on a new day's first arrival. pickAsk says which,
    // if any (none with testimony due within a day on what they follow).
    if (fresh && !S.early && !V3() && r.name === 'home' && !r.unknown && !place && !viaOpened) {
      try { const k = (await import('./nextask.js')).pickAsk(); if (k) { history.replaceState({ y: 0 }, '', `#/next/${k}`); await ensureScreen(parseRoute()); } } catch (e) { console.error(e); }
    }
    if (r.legacy) {
      if (firstVisit()) { history.replaceState({ y: 0 }, '', '#/find'); history.pushState({ y: 0, arrived: true, prev: '#/find' }, '', toHash(r)); }
      else history.replaceState({ y: 0 }, '', toHash(r));
    }
    S.early = false;   // the early screen (R-423) is replaced by the whole one
    render(); firstScreenDone();
    if (window.__hiphiErrs) window.__hiphiErrs.booted = true;   // track.html's catcher: the app started (R-111)
    if (window.__hiphiNet) window.__hiphiNet.done = true;       // the database was reached: watchDb stops
    // (Not the partner corner's or For advocacy groups': few people open them, R-328.)
    setTimeout(() => ensureCss(CSS_ORDER.filter(n => n !== 'wide' && n !== 'a/a' && n !== 'partner' && n !== 'groups' && (REC() || !n.startsWith('rec/')) && (V2() || !n.startsWith('v2/')) && (V3() || !n.startsWith('v3/')) && (L4() || !n.startsWith('l4/')))).catch(() => {}), 2500);   // the other screens' styles, after the first screen (the calm redesign's only with ?rec=1, version 2's only with ?v2=1, version 3's with ?v3=1)
    lists?.finishPlace(place);
  } catch (e) {
    console.error(e); reportError('boot', e);
    failBoot();
  }
}
app.boot = boot;
keepWordsWhole(document.body);   // "e-cigarettes" never splits at its hyphen, on any screen (X9-1)
// The skeleton keeps the shell (R-357 5c): the real header and tabs (a laptop's links, a phone's bar) under the grey bars, where the page
// drew an empty header for the seconds the data took. A first visit's has no tabs, as its welcome has none. Until base.css has applied
// only the brand is drawn (#crit covers it; the links would show unstyled) and the whole is drawn again when it has. body.sk draws them
// in the system face (#crit): text in Poppins or Lato would ask for the web fonts while the page's own code is still arriving, and on a
// slow line that delayed the real screen by half a second.
let skelUp = false;
function drawSkeleton() {
  let head = `<header class="hdr"><div class="hdrin">${brandLink()}</div></header>`, tabs = '', withTabs = false;
  if (baseIn()) {
    try {
      let route = parseRoute();
      if (route.name === 'home' && firstVisit() && !storedSession() && !V3()) route = { name: 'start', step: 0 };   // as render() does (not under version 3: its Home is the door)
      const scr = screenOf(route);
      withTabs = scr.tabs !== false && !(scr.noTabs && scr.noTabs(route));
      head = header(route, scr, true); tabs = withTabs ? tabbar(route, scr) : '';
    } catch (e) { console.error(e); }
  }
  document.body.classList.toggle('withtabs', withTabs); document.body.classList.toggle('notabs', !withTabs); document.body.classList.add('sk'); document.body.classList.toggle('l4', L4());
  $app().innerHTML = `${head}<main>${DEMO ? '<p class="meta boot-note">Loading the practice copy: one big file, up to half a minute on a weak signal.</p>' : ''}${skeleton(4)}</main>${tabs}`;
  skelUp = true;
}
drawSkeleton();
if (!baseIn()) baseP.then(() => { if (skelUp) drawSkeleton(); });
// The clock starts with the script, so a start that hangs anywhere (the data file, the Supabase client) ends in the
// "Try again" card instead of a skeleton that never goes away.
// The first screen before the library (R-122): a browser with no stored sign-in and a first visit to do draws the topics
// from the catalog track.html asked for before any module arrived (or from the copy kept last time), and only then asks
// for the library, the lists and the bills: on a slow phone every file competes for the same thin pipe, so the first
// screen's files go first. boot() redraws once everything is in. A stored sign-in means a session may exist, and that
// is only known once the library answers, so such a browser goes straight to the library. track.html's catalog promise
// settles within ten seconds either way, so this never waits longer than that.
async function earlyFirst() {
  if (DEMO || V3() || storedSession() || parseRoute().name !== 'home') return;   // version 3's door needs the bills (pub/v3/pick.js)
  // The A/B switches come in the same moment as the catalog; abSettled waits for them a moment at most (R-135).
  // Not for start.css on a phone (R-357 5c): the welcome's look is inline in track.html (render() says more).
  const draw = async () => { await loadUser(); if (firstVisit() && parseRoute().name === 'home') { await Promise.all([start.load(), ensureCss(wideCss().length ? cssFor('start') : []), abSettled()]); render(); firstScreenDone(); } };
  if (applyCachedCatalog()) await draw();
  if (window.__hiphiCatalog) { await loadCatalog(); if (S.cats.length) await draw(); }
}
// Home and a bill drawn from the one question at time zero, before the library (R-423; pub/core.js earlyPage has the rules). Only the cheap
// gates are tested here, so a first visit's welcome never imports core.js early (check_split.mjs). After a draw the first clock no longer
// ends the page (the library only starts now): initP and boot make clocks of their own, and the "Try again" card comes after a fresh 20 s.
async function earlyAnswer() {
  if (DEMO || V3() || storedSession() || !window.__hiphiPage) return;
  const n = parseRoute().name; if (n !== 'home' && n !== 'bill') return;
  const C = await import('./core.js');
  if (await C.earlyPage({ render, ensureScreen, firstScreenDone, abSettled, parseRoute })) firstClock = null;
}
// The library and the session, on the start's one clock (the practice copy: its own minute, as before).
const initP = () => window.__hiphiNet?.down ? Promise.reject(new Error('unreachable')) : Promise.race([init(), firstClock || clock(DEMO ? 60000 : START_MS)]);   // (the library is not fetched for a database that is not answering)
// An ended tester link (R-204): track.html is already on its way to test-ended.html, so the app does not start.
if (!(DEMO && new URLSearchParams(location.search).has('ended'))) (firstClock ? Promise.race([earlyFirst().then(earlyAnswer), firstClock]) : earlyFirst()).catch(e => console.error(e)).then(initP).then(boot)
  .catch(e => { console.error(e); reportError('boot', e); failBoot(); });
