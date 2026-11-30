// The first visit (R-023, rebuilt 9/21 from the prototype Nate approved; backend docs/FIRST-VISIT-PLAN.md). Three named
// parts at the top, "Your issues · How it works · Stay connected", and no counting (HANDOFF 3.5; Nate 9/21: keep the
// named steps, remove the progress bar):
//   Your issues     topics -> issues (the four most important, then three per category) -> alerts on them, by text
//                   first or email (R-146, Nate 10/4: right after the issues, before the "Mahalo!"), then "Mahalo!"
//   How it works    one drawn page on the person's own bill, "A bill's story" (pub/lessons.js, R-062, 9/29), in three
//                   stages walked with Next: the bill itself, its road to where it is now and its next chance, and why
//                   speaking up can help (pick what you'd do: email the chair, send testimony, tell your legislators or
//                   stay quiet, and see what can happen); its last button names the next screen (R-140)
//   Stay connected  coming up on your issues -> you're all set (the peak, then Home). The alerts ask was here, after the
//                   value (Nate 9/21), until R-146 moved it up; "who speaks for you" (the street address) stood first
//                   here until R-232 (10/11) moved it to Home on the next visits.
// Someone who arrives on a shared bill starts on the bill page itself (pub/bill.js: the easiest action first); from
// there the flow is "follow this issue?", alerts on it, the story of that bill, then the last part.
// People follow ISSUES, not bills (R-018). No action is pushed here; the asks to act come on later visits. The alerts ask
// (pub/alerts.js) is one opt-in covering hearing alerts and HIPHI's own advocacy alerts (HANDOFF 3.5), by text (a mobile
// number, the box shown first) or by email (a link under it). Every step is its
// own route (#/start/1..N) and pushes history, so Back walks the steps. The step and the picks live in hiphi_wiz
// (wiz()/wizSet()), so a reload resumes where the person left off. A primary button is never disabled, and there are three
// doors besides it (R-212 #46: in the walk, someone who is not a newcomer, on a new phone, a partner, staff, needed about 5
// taps to reach Home, since "Skip" only ever meant "the next page"):
//   "Skip this part"      goes on to the next screen of the visit, as Skip always did (3.5); it names what it does (C-6).
// R-377 (Nate 12 Nov 2026, reversing R-212 #46): the visit has no way out but through it. The welcome's "Just look
// around" and "Leave, go to Home" (at the top of later steps and in the topics' bar) are gone: Let's begin is the
// welcome's one door, the topics need a pick, and later steps keep Skip this part, which moves on inside the visit.
// The plans (pub/onb*.js, practice only) keep their own words and have no Leave. Celebrations are in proportion (DESIGN C-7 as
// rewritten 9/21): a small burst for a small win and for each part finished, a moment that waits for Continue for the
// first follow only (one after the lessons read as the end, R-140), and the peak at the end. Motion follows A-10
// (pub/fx.js) and stops under Reduce Motion.










// The lessons, and the bill page's helpers they draw with, load once the topics screen is up (R-122): a newcomer's first
// screen does not need them, and on a slow phone every file competes for the same thin pipe. Until they are in, a step
// that needs the example bill shows a skeleton and is drawn again when they land; wire() asks for them at the first step.
import { S, D, DEMO, app, esc, icon, alive, sessionInfo, wiz, wizSet, HST, nudge, loadCatalog, recomputeWatch, issuesIn, issueBills, issueFollowed, followedIssues, followsAnything, issuePos, issuesOf, textSaved, supa, libFailed } from './kernel.js';
import { WEIGHT, SOON_DAYS, sidePoints } from './rank.js';
import { btn, loadFail } from './ui.js';
import { t, tn, T, trText } from './i18n.js';
import { langPicker, wireLangPicker } from './langpick.js';
import { CAPITOL, VOICES, HELLO, MARK, islands, flower } from './art.js';
import { topics } from './topics.js';
import { burst, later, swap, reduced } from './fx.js';
import { LESSON_TITLES } from './topics.js';
import { logVisit, visitVia, partnerWelcome } from './visitlog.js';
import { wireShareLine } from './keep.js';
import { endHome, armOf, lockFirstVisit, abEvent, plan } from './variant.js';
import { planFlow, PLAN_STEPS, PLAN_CHAPTERS, PLAN_CHAPTER_OF, PLAN_TITLES, PLAN_SURE, PLAN_TOPICS } from './plans.js';
export let LZ = null, lzP = null;
// The rest of the first visit (start-rest.js: every step after the topics, the lessons' pages, the address and email
// steps) and the bill-level code (core.js) load after the topics screen is up (R-122, the split): a newcomer's first
// screen needs neither. Until they are in, a later step draws a skeleton and is drawn again when they land.
let REST = null, restP = null, C = null, cP = null;
const restLoad = () => restP ??= import('./start-rest.js').then(m => (REST = m)).catch(e => { restP = null; throw e; });
const coreLoad = () => cP ??= import('./core.js').then(m => (C = m)).catch(e => { cP = null; throw e; });
const restAsk = () => { if (!REST) restLoad().then(() => app.render()).catch(e => console.error(e)); return !!REST; };
export const lessons = () => LZ;   // start-rest.js reads the lessons through this (an import is read-only)
export const core = () => C;
// Version 2 brings its teaching (pub/v2/road.js) with the lessons, one object for start-rest.js; version 1 never loads it (R-357).
// Version 3 (?v3=1, R-362) teaches with the same road.
const lessonsLoad = () => lzP ??= Promise.all([import('./lessons.js'), v2() || v3() ? import('./v2/road.js') : null, app.ensureCss ? app.ensureCss(['lessons']) : null])
  .then(([m, r]) => { if (r) m.onLessonStop(r.teachStop); return (LZ = r ? { ...m, ...r } : m); }).catch(e => { lzP = null; throw e; });
export const lessonsAsk = () => { if (!LZ) lessonsLoad().then(() => app.render()).catch(e => console.error(e)); return !!LZ; };




export const isOff = () => sessionInfo().phase !== 'in';
// The plan this first visit follows ('' for today's): one of the five first-visit plans under test (R-164; pub/plans.js).
// Someone who arrived on a shared bill keeps today's link path: the plans are for people who come in the front door.
export const planOn = () => wiz().via ? '' : plan();
// The plans' own screens (pub/onb.js and its style), loaded as soon as a plan's first visit is drawn.
let ONB = null, onbP = null;
const onbLoad = () => onbP ??= Promise.all([import('./onb.js'), app.ensureCss ? app.ensureCss(['onb', 'onb-p2', 'onb-p3', 'onb-p4']) : null]).then(([m]) => (ONB = m)).catch(e => { onbP = null; throw e; });
const onbAsk = () => { if (!ONB) onbLoad().then(() => app.render()).catch(e => console.error(e)); return !!ONB; };
// The first visit as named screens (the same in and out of session since "Where do you stand?" left it, R-053). From a
// shared bill (wiz().via is its number), the first part happened on the bill page.
// 'bill' is the one lesson, "A bill's story" (R-062, Nate 9/29: "Let's use concept 1 as a primer for how session works
// during onboarding"; the first visit teaches the drawn story only, and hearings are taught in the moment, on the bill
// page). It replaced three lessons, 'bill', 'session' and 'hearing'; the screen keeps the name 'bill' because that is the
// step name the private counting records and the database accepts (visitlog.js, backend 067), so no migration was
// needed, and 'session' and 'hearing' are simply no longer recorded. Those three lessons still open on their own at
// #/learn/<bill|session|hearing>.
// 'alerts' (R-146) stands right after the issues are picked; it is passed over when there is nothing to ask (askAlerts).
// 'you' (find your two legislators from a street address) left the first visit (R-232, Nate 10/11: "needs to move to an
// activity after onboarding for future visits"): a later visit offers it as a full page (pub/nextask.js 'legs', R-237; between
// sessions Home's "Get ready for January" card too). The screen stays in start-rest.js for Plans 1 and 3 (plans.js).
const FLOW_IN = ['topics', 'issues', 'alerts', 'bill', 'soon', 'done'];
const FLOW_OFF = ['topics', 'issues', 'alerts', 'bill', 'soon', 'done'];
const FLOW_LINK = ['followask', 'alerts', 'bill', 'soon', 'done'];
// Version 2's first visit (R-357 part 4, Nate 30 Oct 2026: "the first visit in seven taps" (eight with the last button), behind ?v2=1): welcome, two topics, Your
// issues (two ticked per topic), the profile ask, and then Home, with the teaching between the issues and the ask. The teaching was two
// text screens (Nate's note of 31 Oct) until he said on 1 Nov that they do not work and missed version 1's road: it is now ONE screen,
// the road, where people choose and see what emailing the chair and sending testimony do ('voice', the step the private counts know, so
// no migration; pub/v2/road.js, pub/start-rest.js stepRoad). The story's four pages, "This Year and Next" and "You're all set"
// are not in it: the story is a card on Home (pub/v2/story.js), and Home is the ending (DESIGN C-12, C-13). A shared bill's visit ends on
// the profile ask too.
const FLOW_V2 = ['topics', 'issues', 'voice', 'alerts'];
const FLOW_LINK_V2 = ['followask', 'alerts'];
export const v2 = () => { try { return !!(app.v2 && app.v2()); } catch { return false; } };
// Version 3's first visit (R-362 part 2, behind ?v3=1; Nate: "the onboarding steps remain, streamlined"): the front door is Home itself
// (pub/v3/home.js; its "Choose your issues" opens #/start/1), then the topics, Your issues with nothing ticked (C-4, B-12), version 2's island
// road in four pages, and Home. The profile and phone ask waits for the first action (the Mahalo's one ask, C-3), the address for a later
// visit (Home's quiet line), name and town for the letter. A shared bill's visit asks to follow its issue, then Home.
const FLOW_V3 = ['topics', 'issues', 'voice'];
const FLOW_LINK_V3 = ['followask'];
// Look 4 (R-412, behind ?look4=1, off for the public): the first visit is the welcome with the topic pick on one screen (J1), "Your issues" (version 2's page, the two most
// active issues under each topic ticked, drawn in look 4's look: start-rest.js stepIssuesL4; Nate 28 Nov: "bring it back"), the road's five pages, then Home.
export const l4 = () => { try { return !!(app.look4 && app.look4()); } catch { return false; } };
// Look 4's topic tiles take HIPHI's marks from pub/l4/marks.js, fetched only under the switch, so today's first visit loads no look-4 file (R-122's first load).
let TILE_MARK = {}, tileMarkUrl = () => '';
if (l4()) ({ TILE_MARK, tileMarkUrl } = await import('./l4/marks.js'));
const FLOW_L4 = ['topics', 'issues', 'voice', 'alerts'];
export const v3 = () => { try { return !!(app.v3 && app.v3()); } catch { return false; } };
// The short version (R-067 #11, Nate 9/27: "teaching can happen in the moment; the educational pieces condensed into one
// very brief page"): one page on why your voice matters stands where the lesson was, and the lessons are offered where
// they are needed (#/learn/..., linked from bill pages and Help; the short page offers the drawn story). It is tested
// against the full version by coin toss since R-135 (variant.js, the test 'fv'; the testers' ?fv=short and ?fv=full still
// force one). The counting records the page as 'voice' (backend 080).
const SHORT = () => armOf('fv') === 'short';
const shorten = f => SHORT() ? f.map(n => n === 'bill' ? 'voice' : n) : f;
// The version that ends on Home (?end=home, R-098) has no "You're all set" screen: the last step goes straight to Home,
// where the celebration plays (pub/home.js). Since R-293 (Nate 10/15) it has no "Coming up on your issues" either: the
// bill's story goes straight to Home, which already shows each bill under "What you can do right now".
const flowOf = off => { if (l4() && !wiz().via) return FLOW_L4;
  if (v3()) return wiz().via ? FLOW_LINK_V3 : FLOW_V3;
  const p = planOn(); if (p) return planFlow(p, off);
  if (v2()) return wiz().via ? FLOW_LINK_V2 : FLOW_V2;
  const f = shorten(wiz().via ? FLOW_LINK : off ? FLOW_OFF : FLOW_IN); return endHome() ? f.filter(n => n !== 'done' && n !== 'soon') : f; };
const nameAt = (step, off) => { const f = flowOf(off); return f[Math.min(Math.max(step | 0, 1), f.length) - 1]; };
export const stepOf = (name, off) => flowOf(off).indexOf(name) + 1;
export const total = off => flowOf(off).length;
export const pathKey = () => wiz().via ? 'link' : isOff() ? 'off' : 'in';
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const andList = a => a.length <= 1 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
// "Wednesday, January 20" for a Hawaiʻi calendar day
const longDay = d => new Date(String(d).slice(0, 10) + 'T12:00:00-10:00').toLocaleDateString('en-US', { timeZone: HST, weekday: 'long', month: 'long', day: 'numeric' });
export const shortDay = d => new Date(String(d).slice(0, 10) + 'T12:00:00-10:00').toLocaleDateString('en-US', { timeZone: HST, month: 'long', day: 'numeric' });
export const hasPos = b => b && b.hiphi_position && b.hiphi_position !== 'monitor';
// Which island to pick out in the drawing, when this device or the account knows the person's Senate district:
// 1-4 Hawaiʻi Island, 5-6 Maui, 8 Kauaʻi, 9-25 Oʻahu (7 spans Maui, Molokaʻi and Lānaʻi, so it picks none).
function myIsland() {
  let sd = +((S.profile || {}).senate_district) || 0;
  if (!sd) { try { sd = +JSON.parse(localStorage.getItem('hiphi_districts') || 'null')?.senate || 0; } catch { sd = 0; } }
  // Plan 3's first answer (R-164, pub/onb-p3.js): the island picked lights up on the next screen (C-13).
  return sd >= 9 ? 'oahu' : sd === 8 ? 'kauai' : sd >= 5 && sd <= 6 ? 'maui' : sd >= 1 && sd <= 4 ? 'hawaii' : (wiz().island || '');
}

// ---------- the private visit counts (R-023 decision 8): one row per screen reached and how it was left ----------
let viewKey = '', viewAt = 0;
export const track = (step, event, extra = {}) => { try {
  if (replayOn()) return;   // look 4's "see the first visit again" is not a new first visit in the counts (R-418)
  // Reaching the end (the finale, or Home in the version that ends there) is the first-visit tests' measure (R-135).
  if ((step === 'done' || step === 'wrap') && (event === 'view' || event === 'done')) abEvent('finished');
  logVisit(step, event, { path: pathKey(), seconds: viewAt ? Math.round((Date.now() - viewAt) / 1000) : undefined, ...extra }); } catch { /* never in the way */ } };

// Closing the tab (or leaving the site) mid-visit is counted as leaving that screen, with the seconds spent on it.
window.addEventListener('pagehide', () => { if (document.body.dataset.screen === 'start' && viewKey) track(viewKey.split('|')[1], 'leave'); });

// ---------- moving between screens: forward steps are tagged, so the on-screen Back can use the real Back ----------
// Look 4 (R-412): the first visit's address entries are numbered (state.l4n, 1 for the first) so that finishing can step back over them all and
// leave Home as the entry Back returns to (the finished setup is never a place Back lands on). The road's pages push entries of their own
// (start-rest.js: #/start/3/2 to /4); the page's own back arrow pops one with the real Back, so the pages behind it stay in step.
function stampL4() {
  try { const st = history.state || {};
    // a new entry is one more than the one before it (this runs after the redirects, so a replaced entry is numbered once)
    if (st.l4n == null) { const n = (S.l4cur || 0) + 1; history.replaceState({ ...st, l4n: n }, ''); S.l4cur = n; } else S.l4cur = st.l4n;
  } catch { /* ignore */ }
}
function l4RoadBack() {
  const k = LZ?.teachAt?.() || 0; if (!k || !LZ?.teachPrev) return false;
  if (k > 1 && /^#\/start\/\d+\/\d/.test(location.hash)) { history.back(); return true; }   // the page's entry goes; Back draws the page before it, choice kept
  return LZ.teachPrev();
}
function leaveSetupL4(land = () => app.go('#/', { replace: true })) {
  const n = history.state?.l4n || 1;
  const home = land;
  if (n <= 1) { home(); return; }
  let done = false;
  const on = e => { if (done) return; done = true; e.stopImmediatePropagation(); window.removeEventListener('popstate', on, true); home(); };
  window.addEventListener('popstate', on, true);   // before the app's own listener, so the setup is not drawn once more on the way
  setTimeout(() => { if (!done) { done = true; window.removeEventListener('popstate', on, true); home(); } }, 800);
  history.go(-(n - 1));
}
// ---------- look 4: the first visit again (R-418, Nate 29 Nov: "easy for someone to start the first visit over, especially after they've finished") ----------
// The replay is today's first visit on top of what the person already has: nothing is deleted, followed twice or asked again. While it runs, sessionStorage
// holds its marker and the wizard's own record as it was (hiphi_wiz, the only thing the replay itself changes besides the follows its Follow button makes);
// leaving it half-way (a tap on a link out of the visit, Back past its first page) puts that record back, and finishing drops the marker. It sends none of the
// first visit's counts (track() above): a replay is not a new first visit (R-414).
const REPLAY_KEY = 'hiphi_replay';
let REPLAY;
function replayState() { if (REPLAY === undefined) { try { REPLAY = JSON.parse(sessionStorage.getItem(REPLAY_KEY) || 'null'); } catch { REPLAY = null; } } return REPLAY; }
export function replayOn() { return !!replayState() && l4(); }
// The topics the person had picked when the replay began (the welcome shows them picked; only a topic picked beyond these gets today's two-a-topic defaults).
export const replayTopics = () => replayState()?.topics || [];
function replayClear() { REPLAY = null; try { sessionStorage.removeItem(REPLAY_KEY); } catch { /* private mode */ } }
function replayAbandon() {
  const r = replayState(); if (!r) return;
  replayClear();
  try { if (r.wiz == null) localStorage.removeItem('hiphi_wiz'); else { localStorage.setItem('hiphi_wiz', r.wiz); const was = JSON.parse(r.wiz).issues; if (Array.isArray(was)) wizSet({ issues: was }); } } catch { /* ignore */ }
}
let replayWatching = false;
function replayWatch() {
  if (replayWatching) return; replayWatching = true;
  const inside = h => /^#\/(start|learn)(\/|$)/.test(h || '');
  window.addEventListener('popstate', () => setTimeout(() => { if (replayState() && !inside(location.hash)) replayAbandon(); }, 0));
  document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#/"]'); if (a && replayState() && !inside(a.getAttribute('href'))) replayAbandon(); }, true);
}
export function replayBegin() {
  if (!l4()) return;
  let raw = null; try { raw = localStorage.getItem('hiphi_wiz'); } catch { /* ignore */ }
  if (replayState()) raw = replayState().wiz;   // starting over again inside a replay keeps the record as it was before the first replay
  // The welcome's topics: the ones picked before, and any topic holding an issue they follow (or followed whole).
  const topics = new Set(wiz().issues || []);
  for (const c of S.cats || []) if (S.catFollows.has(c.key) || followedIssues().some(i => (i.categories || [i.category]).includes(c.key))) topics.add(c.key);
  REPLAY = { wiz: raw, topics: [...topics], at: Date.now() };
  try { sessionStorage.setItem(REPLAY_KEY, JSON.stringify(REPLAY)); } catch { /* private mode: the replay still runs, it just cannot survive a reload */ }
  wizSet({ issues: [...topics], picksFor: null, picks: null });   // picks: Your issues starts from what they follow now, not from the first visit's ticks
  S.l4cur = 0; viewKey = ''; S.alertsShown = false; S.stThanks = null; S.stThanksSeen = false; S.stBand = false; S.stBandSeen = false; S.alertEdit = false; S.stBack = false;
  replayWatch();
}
// The quiet link on the celebration page: start over from where the visit ends. The visit that is ending is counted as finished first (it was; only Home is left).
export function replayFromEnd() {
  if (!replayState()) track('done', 'done');
  replayBegin();
  leaveSetupL4(() => { S.l4cur = 0; viewKey = ''; app.go('#/start/1', { replace: true }); });   // the entry numbering starts again at 1 here
}
if (replayState() && l4()) replayWatch();
// Returns the slide's promise (fx.js afterMove): a moment that plays over the new screen waits for the slide to end.
export function goStep(from, to, { quiet = false } = {}) {
  LZ?.lessonStop();
  // Past the last step: Home (only the version that ends on Home gets here; today's last screen calls finish() itself).
  if (to > total(isOff())) { finish(); return; }
  // Under R-306 e's cover the screen changes without the slide: a view transition draws the whole page, the cover too, as a
  // still picture while it runs, which froze the opening flower for a quarter second.
  if (quiet) { app.go('#/start/' + to); try { history.replaceState({ ...(history.state || {}), stFrom: from }, ''); } catch { /* ignore */ } return null; }
  return swap(() => {
    app.go('#/start/' + to);
    try { history.replaceState({ ...(history.state || {}), stFrom: from }, ''); } catch { /* ignore */ }
  }, 'fwd');
}
function goBack(step) {
  const off = isOff();
  let to = step - 1;
  // A screen that would only send the person on again is passed over: from a shared bill whose issue they just followed,
  // Back from the story went to "Follow this issue?", which moves straight back to the story, so Back seemed to do nothing.
  while (to >= 1 && redirectFor(to, off)) to--;
  if (to < 1) { history.back(); return; }
  track(nameAt(step, off), 'back');
  LZ?.lessonStop();
  S.stBack = true;
  // A person who resumed straight onto a later step has no step behind them; history.back() would leave the site.
  swap(() => { if (history.state?.stFrom === to) history.back(); else app.go('#/start/' + to); }, 'back');
}
// Home shows a calm welcome for the rest of this visit instead of pushing actions (home.js reads this key). It is set
// as soon as issues are followed, so leaving early by Skip or the logo still lands on the calm Home.
export const welcome = () => { try { sessionStorage.setItem('hiphi_welcome', '1'); } catch { /* private mode */ } };
// Finishing the first visit. Between sessions we also note when the next session opens, so the start can greet them
// with HIPHI's picks then (core: readyForSession).
export function finish() {
  // Look 4's replay (R-418) ends where a first visit does, without the first visit's counts or its off-season promise (what they follow is theirs already).
  if (replayOn()) { replayClear(); wizSet({ done: true, step: 1 }); welcome(); leaveSetupL4(); return; }
  const si = sessionInfo();
  // The version that ends on Home (R-098) has no finale screen, so the finale's count is taken here, and Home plays the
  // celebration once for this page (S.hmFinale, pub/home.js).
  if (endHome()) {
    track('done', 'view', { counts: { issues: followedIssues().length, address: !!S.stAddr.pick, email: !!(S.session || mailSent()), phone: !!textSaved() } });
    S.hmFinale = { at: Date.now(), learned: !!S.stLearned, legs: !!S.stAddr.pick, told: !!(S.session || mailSent() || textSaved()), sent: mailSent() };
  }
  track(planOn() ? 'wrap' : 'done', 'done');
  // The plan is remembered: a later visit's asks (pub/nextask.js, R-237) know whether its first visit told the story.
  wizSet({ done: true, step: 1, ...(endHome() ? { finale: true } : {}), ...(si.phase !== 'in' ? { ready: si.nextOpen } : {}), ...(planOn() ? { plan: planOn() } : {}) });
  welcome();
  if (l4()) { leaveSetupL4(); return; }
  app.go('#/', { replace: true });
}
// ---------- the three named parts at the top: a signpost, not controls (A-12) ----------
// Done is a green tick and the name, now is the name in bold after a solid dot, still to come is a small grey dot and
// a quiet name. No rings or boxes (they read as radio buttons), no bar, no numbers. Below 360px only the current name
// is written out (start.css); a screen reader hears all three.
// "How a bill becomes law" was "How it works", which read as how the app works (R-067: testers liked it but were
// confused about what it is). Since R-174 (10/5) it is "A bill's story", the name of its one step: at the first visit's
// larger size the longer name took two lines on every phone screen.
const CHAPTERS = [T('Your issues'), T('A bill’s story'), T('Stay connected')];   // said through t() where they are drawn (chaptersRow)
const CHAPTER_OF = { topics: 0, issues: 0, followask: 0, alerts: 0, bill: 1, voice: 1, you: 2, soon: 2, done: 3 };
// The version that ends on Home (R-098) names its last part after where it ends: "Stay connected" read as "give us your
// email and you're done".
const CHAPTER_OF_V2 = { topics: 0, issues: 0, followask: 0, voice: 1, alerts: 2 };
// Version 2's three parts are the three things asked of the person: their issues, why their voice counts (the road screen), their profile. A shared bill's visit has no teaching step, so its profile ask stays in the first
// part (the strip never ticks a part nobody saw).
// Version 3's two parts: Your issues, then the road (Your voice); nothing is asked of the person after it.
const CHAPTER_OF_V3 = { topics: 0, issues: 0, followask: 0, voice: 1 };
const chapterNames = () => v3() ? [CHAPTERS[0], 'Your voice'] : planOn() ? PLAN_CHAPTERS[planOn()] : v2() ? [CHAPTERS[0], 'Your voice', 'Your profile'] : [CHAPTERS[0], SHORT() ? T('Why your voice matters') : CHAPTERS[1], endHome() ? T('Your home page') : CHAPTERS[2]];
// A plan names its own parts (pub/plans.js).
const chapterOf = name => (v3() ? CHAPTER_OF_V3[name] : planOn() ? PLAN_CHAPTER_OF[planOn()][name] : v2() ? (wiz().via && name === 'alerts' ? 0 : CHAPTER_OF_V2[name]) : CHAPTER_OF[name]) ?? -1;
let lastChapter = -1;
// The "Mahalo!" page ends "Your issues" (R-140): there the part shows as done and the next one is not yet current, so the
// row says what the button says, that more follows (the review, 11 Oct).
const thanksUp = name => !planOn() && name === 'alerts' && !S.alertEdit && !!(S.stThanks || textSaved() || mailSent());
// R-306 (Nate 18 Oct: the "Mahalo!" page "stops people from thinking they need to continue"): of five versions tried on the
// practice copy he chose e, "Yes make it go live": the whole window is the celebration, then it folds up into a band at the
// top of A bill's story (start-rest.js coverAndFold, mahaloBand). Everyone's now, live site included; a plan (planOn) keeps
// its own page. The old page stays reachable on the practice copy only, ?demo=1&mahalo=old, for the review page's
// "current version" (R-308). Not an A/B test (decision 10): nobody is put in a version.
export const mahaloOld = () => DEMO && !planOn() && new URLSearchParams(location.search).get('mahalo') === 'old';
export const coverOn = () => !planOn() && !mahaloOld();
function chaptersRow(name) {
  const k0 = chapterOf(name); if (k0 < 0) return '';
  // In the R-306 versions the part that comes next is marked as the one they are in, so the strip says the visit goes on.
  const k = thanksUp(name) ? k0 + 1 : k0, on = thanksUp(name) ? (coverOn() ? k : -1) : k;
  // A chapter behind the person is ticked only when they did it (C-7, R-249): "Your issues" with nothing followed, or the
  // story they pressed Skip on, keeps its plain dot and reads "(skipped)", so the strip never claims a step that was not taken.
  const skipped = i => !planOn() && ((i === 0 && !followsAnything()) || (i === 1 && !!S.stSkipped?.has('lesson')));
  return `<nav class="st-chapters" aria-label="${t('Your first visit')}"><ol>${chapterNames().map((c, i) => `<li class="${i < k ? (skipped(i) ? 'skipped' : 'done') : i === on ? 'on' : ''}"${i === on ? ' aria-current="step"' : ''}>
    <span class="st-cm" aria-hidden="true">${i < k && !skipped(i) ? icon('check') : ''}</span><span class="st-cl">${t(c)}</span>${i < k ? `<span class="sr"> (${t(skipped(i) ? 'skipped' : 'done')})</span>` : ''}</li>`).join('')}</ol></nav>`;
}
// Finishing a part ticks it with a small burst: one of the stage celebrations (C-7).
function tickChapter(name, back) {
  const k = chapterOf(name);
  // No petals for a chapter the person skipped (the critic, R-249): the strip keeps its plain dot, and so does the motion.
  if (!back && lastChapter >= 0 && k > lastChapter) later(() => { const li = document.querySelectorAll('.st-chapters li')[k - 1]; if (li && !li.classList.contains('skipped')) burst(li.querySelector('.st-cm'), 10, 34); }, 350);
  if (k >= 0) lastChapter = k;
}

// ---------- the page frame of a step: the story (left on wide screens) and the choices (right) ----------
const backBtn = step => btn(t('Back'), { kind: 'text', icon: 'arrow-left', cls: 'st-back', attrs: { 'data-stback': String(step) } });
export const topRow = (name, step) => {
  const lead = step > 1 ? backBtn(step) : step === 1 && name === 'topics' ? langPicker('st-lang') : '';
  // No "Leave, go to Home" in this row since R-377 (Nate 12 Nov 2026): the visit is finished, not left.
  return `${chaptersRow(name)}${step > 1 ? `<div class="steps st-steps">${lead}</div>` : lead}`;
};
export const shell = (cls, intro, main, busy = false) => `<div class="st ${cls}"${busy ? ' aria-busy="true"' : ''}><div class="st-intro">${intro}</div><div class="st-main">${main}</div></div>`;
// The drawing of each step (wide screens show one on every step; phones only where there is room, see start.css).
export const artFor = name => `<div class="st-art">${name === 'you' ? islands(myIsland()) : name === 'followask' ? VOICES : CAPITOL}</div>`;
// One line above the choices: a reassurance, which the "pick at least one" message replaces in place (so nothing
// below it moves and no choice gets covered).
export const sayRow = (ic, sure) => `<div class="st-say"><p class="st-sure">${icon(ic)}<span>${sure}</span></p><p class="st-alert" id="st-alert" role="alert"></p></div>`;
// On wide screens the reassurance belongs with the story on the left, and only the message shows above the choices.
export const sureWide = (ic, sure) => `<p class="st-sure st-surewide">${icon(ic)}<span>${sure}</span></p>`;

// ---------- the bar: one Skip, one primary ----------
// "Skip this part" (R-212 #46): it goes on to the next screen, and says so. One label
// for one thing on every screen of today's visit (C-15); the plans keep their "Skip".
export const skipWord = () => planOn() ? T('Skip') : T('Skip this part');
// The first question's bar: Next alone (R-377: no "Leave, go to Home"; a pick is needed to go on). The plans keep Skip.
const topicsBar = () => planOn() ? bar2(T('Next'), { iconEnd: 'arrow-right' }) : bar1(t('Next'));
export const bar2 = (label, opt = {}, attrs = { 'data-stnext': '1' }, skip = skipWord()) => `<div class="st-bar"><div class="st-btns">
  ${btn(t(skip), { kind: 'text', attrs: { 'data-stskip': '1' } })}${btn(t(label), { kind: 'primary', ...opt, attrs })}</div></div>`;
// While the issues load the primary says so, and when they could not be loaded it is the way to try again, so the
// one button on the screen is never a dead one.
export const barBusy = () => bar2('Finding issues…', { icon: 'loader-circle' }, { 'data-stnext': '1', 'aria-busy': 'true' });
export const barRetry = () => bar2('Try again', { icon: 'rotate-ccw' }, { 'data-stretry': '1', 'data-loadfail': '' });   // data-loadfail: pressed by itself when the connection is back (app.js, R-212 #49)
export const bar1 = (label, ic = 'arrow-right', attrs = { 'data-stnext': '1' }) => `<div class="st-bar st-one">${btn(label, { kind: 'primary', iconEnd: ic, attrs })}</div>`;
// Only Skip, as a quiet full-width button: an optional screen before anything is done on it (A-3: no primary yet).
export const barSkip = () => `<div class="st-bar st-one">${btn(t(skipWord()), { kind: 'secondary', attrs: { 'data-stskip': '1' } })}</div>`;
const supports = b => /support/.test(b.hiphi_position || b.position || '');
// A bill the page already has (core.js's anyBill without core.js: the topics screen must not wait for it).
const billById = id => S.bills.find(b => b.id === id) || (S.extra || {})[id] || (DEMO ? D.bills.find(b => b.id === id) : null) || null;
export const poolBills = () => (S.pool && S.pool.bills) || [];
let poolRef = null, poolSet = new Set();
const poolIds = () => { if (poolRef !== S.pool) { poolRef = S.pool; poolSet = new Set(poolBills().map(b => b.id)); } return poolSet; };
export const shown = i => i.first_visit !== false;
const inPlay = i => shown(i) && (isOff() ? issueBills(i).length > 0 : issueBills(i).some(id => poolIds().has(id)));
// Soonest upcoming hearing per bill, from what the page already loaded (the next two weeks).
export function ranker() {
  const now = Date.now(), soon = new Map();
  for (const h of [...((S.pool || {}).hearings || []), ...((S.featured || {}).hearings || []), ...S.hearings]) {
    if (h.status !== 'scheduled' || new Date(h.scheduled_at) <= now) continue;
    const c = soon.get(h.bill_id); if (!c || h.scheduled_at < c.scheduled_at) soon.set(h.bill_id, h);
  }
  const info = b => { const h = soon.get(b.id) || null, open = !!h && (!h.testimony_deadline || new Date(h.testimony_deadline) > now);
    return { h, tier: open ? 0 : h ? 1 : /^strongly/.test(b.hiphi_position || '') ? 2 : 3, when: h ? ((open && h.testimony_deadline) || h.scheduled_at) : '' }; };
  const POS_W = { strongly_support: 0, strongly_oppose: 0, support: 1, oppose: 1, support_amend: 2, neutral: 3 };
  const cmp = (a, b) => { const x = info(a), y = info(b); return x.tier - y.tier || x.when.localeCompare(y.when)
    || (POS_W[a.hiphi_position] ?? 9) - (POS_W[b.hiphi_position] ?? 9) || a.bill_number.localeCompare(b.bill_number, 'en', { numeric: true }); };
  return { info, cmp, soon };
}
// One issue as the first visit sees it: its bills (this session's, or last session's between sessions), HIPHI's
// position on it, what is happening, and how important it is.
export function issueInfo(i, R) {
  const off = isOff(), from = off ? ((S.recapPool && S.recapPool.bills) || (S.recapLite && S.recapLite.bills) || []) : poolBills();
  const bills = issueBills(i).map(id => from.find(b => b.id === id) || billById(id)).filter(Boolean);
  const live = bills.filter(b => alive(b) || b.stage === 'governor');
  const lead = (off ? bills : live).slice().sort(R.cmp)[0] || bills[0] || null;
  const law = bills.some(b => b.stage === 'enacted');
  const moving = off ? bills : live, strong = moving.some(b => b.hiphi_position === 'strongly_support');
  const rec = !!i.recommended || bills.some(b => b.hiphi_recommended);
  const inf = lead && !off ? R.info(lead) : null, soon7 = !off && live.some(b => { const h = R.soon.get(b.id); return h && new Date(h.scheduled_at) - Date.now() < SOON_DAYS * 864e5; });
  // The same numbers as the suggested bill on Home and Find (rank.js WEIGHT, R-094), plus what only an issue has.
  // A strongly opposed bill with a hearing counts like a strongly supported one (Nate 9/29, R-094 decision 6).
  const score = sidePoints(moving, b => R.soon.has(b.id)) + (i.top_priority ? WEIGHT.top : 0) + (rec ? WEIGHT.promoted : 0) + (soon7 ? WEIGHT.soon : 0) + Math.min(moving.length, 3) * 3 - (off && law ? 25 : 0);
  // Ticked for you (silently: no "HIPHI recommends" label, R-022): staff-recommended, or strongly supported and not
  // already won.
  return { i, bills, live, lead, law, pos: issuePos(off ? bills : live.length ? live : bills, i), promoted: rec || (strong && !(off && law)), inf, score };
}
export const byScore = (x, y) => y.score - x.score || (x.i.sort_order ?? 100) - (y.i.sort_order ?? 100) || x.i.name.localeCompare(y.i.name);
const TOP = 4;
// R-039 (Nate 9/22: "the list is way too long"): the four most important issues across the chosen categories come
// first, then three more in each category, and nothing else on this screen. The rest stay in Find, and later visits
// can suggest them.
export const TOP_PICKS = 4;
export const PER_CAT = 3;
export const catScore = rows => rows.slice(0, TOP).reduce((n, x) => n + x.score, 0);
// The six categories, most important first (R-018's categories; if they did not load, the old six from topics.js
// stand in, counted by bills, so the screen still works).
function catList() {
  if (!S.cats.length) return topics(poolBills().filter(supports)).map(t => ({ ...t, count: t.bills, fallback: true, rows: [], score: 0 }));
  const R = ranker();
  return S.cats.map(c => { const iss = issuesIn(c.key).filter(inPlay), rows = iss.map(i => issueInfo(i, R)).sort(byScore);
    return { key: c.name, topicKey: c.key, names: [c.key], icon: c.icon, description: c.description, issues: iss, count: iss.length,
      wins: rows.filter(x => x.law).length, rows, score: catScore(rows) }; })
    .sort((a, b) => b.score - a.score || (b.count || 0) - (a.count || 0));
}
const topicList = catList;
// The picks on screen 1 are categories (R-018).
export const pickedIssues = () => { const sel = new Set(wiz().issues || []); return topicList().filter(i => sel.has(i.key) || i.names.some(n => sel.has(n))); };

// ================= Your issues, 1: what do you care about? =================
// Six tiles, most important first (Nate 9/21), each saying what is in play: in session the issues still moving,
// between sessions the wins of last session (or its issues).
const SURE1 = T('About 4 minutes. Free.');   // said through t() where it is drawn
// Version 3 (R-362): the door's "Choose your issues · 2 minutes" is the promise; the topics say the same (C-15). Plain English, as v2's words.
const sure1 = () => v3() ? 'About 2 minutes. Free.' : t(SURE1);
// What the app does, said on the first screen (R-067, Nate's pick 9/27, Version A): testers liked the first visit but
// were confused about what it is, and the only plain description was on the finale. In session only; between sessions
// the screen already leads with the opening day.
// The version that ends on Home (R-098) says the home page shows it: "we tell you" sold an alert service, so testers
// took the email as the end of it. Since R-099 (Nate's go 10/3) that version also says how, not only when: the person is
// the one who speaks up, and the app helps them do it ("an active tool rather than just an alert system"). Today's version
// keeps its words, so the ending test (R-135) compares the two first visits whole.
const promise = () => `<ol class="st-promise" role="list" aria-label="${t('What happens next')}"><li>${icon('eye')}<span>${t('We keep watch')}</span></li><li>${icon(endHome() ? 'notebook-pen' : 'bell')}<span>${endHome() ? t('When it’s time, we help you speak up') : t('We tell you when it’s your moment')}</span></li><li>${icon('circle-check')}<span>${t('You see what happened')}</span></li></ol>`;
// The tiles can draw once last session's bills are in, whole or (R-421, core.js ensureRecapLite) as the 7 columns they count from.
const recapIn = yr => !!((S.recapPool && S.recapPool.yr === yr) || (S.recapLite && S.recapLite.yr === yr));
function tiles(off, yr) {
  // Between sessions the tiles count last session's wins, which live in the recap pool. It used to load only on
  // screen 2, so a newcomer never saw a win here, and the tiles reordered under their finger on Back (R-067). Hold
  // the six tiles for the moment it takes (the light read, R-421); if it fails they fall back to issue counts.
  if (off && !recapIn(yr) && S.recapFailed !== yr) {
    if (C) C.ensureRecapLite(yr);   // once the bill-level code is in (wire() asks for it right after this paint)
    return `<div class="st-tiles" aria-busy="true" aria-label="Loading">${'<div class="skel" style="min-height:176px"></div>'.repeat(6)}</div>`;
  }
  const sel = new Set(wiz().issues || []);
  return `<div class="st-tiles" role="group" aria-labelledby="st-h">${catList().map(i => {
    const on = sel.has(i.key) || i.names.some(n => sel.has(n));
    // The slim catalog (R-122's first paint) has no bill lists, so it cannot count yet: no count rather than "0" (R-136).
    const meta = S.catalogLive === 'slim' && !i.fallback ? '' : i.fallback ? tn(i.count || 0, 'bill') : off ? (i.wins ? t('{what} in {yr}', { what: tn(i.wins, 'win'), yr }) : t('{what} in {yr}', { what: tn(i.count, 'issue'), yr })) : t('{what} moving', { what: tn(i.count, 'issue') });
    return `<button type="button" class="st-issue st-tile" data-stissue="${esc(i.names[0])}" aria-pressed="${on}">
      <span class="st-ilead">${icon(i.icon)}</span><span class="st-tick" aria-hidden="true">${icon('check')}</span>
      <span class="st-iname">${esc(trText('category.name', i.topicKey, i.key))}</span>${i.description ? `<span class="st-idesc">${esc(trText('category.description', i.topicKey, i.description))}</span>` : ''}<span class="st-icount">${esc(meta) || '&nbsp;'}</span></button>`;
  }).join('')}</div>`;
}
// Someone who came from a partner's link or flyer (?via=slug) is welcomed in that partner's words, once, above the
// heading (the line staff wrote in Staff v2; nothing when there is none).
S.stWelcome ??= undefined;
export function partnerLine() {
  const via = visitVia(); if (!via) return '';
  if (S.stWelcome === undefined) { S.stWelcome = null; partnerWelcome(via).then(t => { if (t) { S.stWelcome = t; app.render(); } }).catch(() => {}); }
  return S.stWelcome ? `<p class="st-partner">${icon('sparkles')}<span>${esc(S.stWelcome)}</span></p>` : '';
}
// ================= the welcome, before the topics (R-297, Nate 10/17) =================
// One warm page that says what the tracker is for and why someone would use it, not how the first visit goes (Nate: "We
// need to explain the purpose of the app and why people would use it. We don't need to explain the onboarding process."):
// no named parts, no time promise, one button. Its words blend the three he liked (Hawaiʻi's health laws are made each
// year, often on a few days' notice; we tell you when it counts; we help you say it). It is step 0, so every step after it
// keeps its number: Home's and More's links to #/start/1 still open the topics, for someone choosing issues again, and
// only a first visit that has not begun opens here (app.js). Not in the plans (they are not live and have their own first
// screens) or from a shared bill (that visit begins on the bill). The private counts record it as 'arrive' with this
// path, 'in' or 'off': the name the database already takes for arriving on a shared bill (path 'link'), so no migration.
export const helloOn = () => !l4() && !v3() && !planOn() && !wiz().via;   // version 3's welcome is Home's front door (pub/v3/home.js)
S.stHello ??= false;   // drawn in this page's life: the partner's line is said here, and not again on the topics
function stepHello() {
  S.stHello = true;
  return shell('st1 st-hellopage', `${langPicker('st-lang')}<div class="st-art st-scene">${HELLO}</div>
    <p class="st-greet">${flower(22)}<span>${t('Aloha!')}</span></p>${partnerLine()}
    <h1 class="hero" id="st-h">${t('Your voice can shape Hawaiʻi’s future')}</h1>
    <p class="lede">${t('Find out when lawmakers are acting on the issues you care about most, and how you can help change what happens.')}</p>`, '');
}
function wireHello() {
  if (!helloOn()) { setTimeout(() => app.go(v3() ? '#/' : '#/start/1', { replace: true }), 0); return; }
  document.body.classList.toggle('st-lessonpage', false);
  document.body.classList.add('st-hello');   // centred, the button under the words (start.css)
  const key = `${pathKey()}|arrive`;
  if (key !== viewKey) { viewKey = key; viewAt = Date.now(); track('arrive', 'view'); }
  const nb = document.querySelector('[data-stnext]');
  if (nb) nb.onclick = () => { track('arrive', 'next'); goStep(0, 1); };
  wireLangPicker(document);
  fitScreen();
}

// ---- look 4's welcome (mockup J1): the ocean hero with the ohana, "Aloha!" and the heading, the six topics (nothing is counted on them), "Let's begin". ----
function tilesL4(off, yr) {
  if (off && !recapIn(yr) && S.recapFailed !== yr) {
    if (C) C.ensureRecapLite(yr);
    return `<div class="l4s-tiles" aria-busy="true" aria-label="Loading">${'<div class="skel" style="min-height:84px"></div>'.repeat(6)}</div>`;
  }
  const sel = new Set(wiz().issues || []);
  return `<div class="l4-tiles l4s-tiles" role="group" aria-labelledby="l4s-pick">${catList().map(i => {
    const on = sel.has(i.key) || i.names.some(n => sel.has(n));
    return `<button type="button" class="l4-tile" data-stissue="${esc(i.names[0])}" aria-pressed="${on}">
      ${TILE_MARK[i.topicKey] ? `<img src="${esc(tileMarkUrl(TILE_MARK[i.topicKey]))}" alt="" width="40" height="40" decoding="async">` : ''}<span>${esc(trText('category.name', i.topicKey, i.key))}</span>
      <span class="l4-tick" aria-hidden="true">${icon('check', { size: 12 })}</span></button>`;
  }).join('')}</div>`;
}
const L4_LEAF = '<svg class="l4s-print" aria-hidden="true" width="390" height="640" viewBox="0 0 390 640"><defs><pattern id="l4sp" width="132" height="132" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)"><g transform="translate(34 34) rotate(-38) scale(0.82)" fill="#FFFFFF"><path d="M0 -20C11 -10 11 10 0 20C-11 10 -11 -10 0 -20Z"/></g><g transform="translate(100 58) rotate(32)" fill="#FFFFFF"><path d="M0 -20C11 -10 11 10 0 20C-11 10 -11 -10 0 -20Z"/></g></pattern></defs><rect width="390" height="640" fill="url(#l4sp)"/></svg>';
export const L4_RIDGE_FAR = '<path d="M0 31L47.3 13.7Q52 12 56.9 13.2L107.1 25.8Q112 27 116.8 25.5L173.2 7.5Q178 6 182.8 7.5L233.2 23.5Q238 25 242.8 23.7L297.2 9.3Q302 8 306.8 9.4L347.2 21.6Q352 23 356.8 21.6L390 12L390 84L0 84Z" fill="#0E5473"/>';
export const L4_RIDGE_NEAR = '<path d="M0 56L37.3 42.7Q42 41 46.9 42.0L81.1 49.0Q86 50 90.7 48.2L147.3 26.8Q152 25 156.7 26.8L197.3 42.2Q202 44 206.9 43.0L259.1 33.0Q264 32 268.8 30.7L317.2 18.3Q322 17 326.4 19.3L357.6 35.7Q362 38 366.8 36.6L390 30L390 84L0 84Z" fill="#FFF8EF"/>';
export const l4Leaf = () => L4_LEAF;
export const l4Ridge = (which) => `<svg class="l4s-ridge" aria-hidden="true" viewBox="0 0 390 84" preserveAspectRatio="none">${which === 'far' ? L4_RIDGE_FAR : which === 'near' ? L4_RIDGE_NEAR : L4_RIDGE_FAR + L4_RIDGE_NEAR}</svg>`;
function stepJ1(step, off, yr) {
  S.stHello = true;
  const hello = HELLO.replace('<svg class="art art-hello"', '<svg class="art art-hello" preserveAspectRatio="xMidYMax slice"');
  return `<div class="st l4s l4s-welcome st-topics">
    <header class="l4s-whero">${L4_LEAF}
      <div class="l4s-wtop"><span class="l4s-logo" aria-hidden="true">${MARK}</span><span class="l4s-brand">Bill Tracker</span>${langPicker('st-lang l4s-lang')}</div>
      <div class="l4s-scene">${hello}</div>
      <h1 id="st-h" class="l4s-wh1"><span>${t('Aloha!')}</span> ${t('Your voice can shape Hawaiʻi’s future')}</h1>
      <p class="l4s-wlede">${t('See when lawmakers act on what you care about, and how you can help change what happens.')}</p>
      ${l4Ridge('both')}</header>
    <div class="l4s-wmain">${partnerLine()}
      <h2 id="l4s-pick" class="l4s-pickh">${t('Pick what you care about.')}</h2>
      <div class="st-say"><p class="st-alert" id="st-alert" role="alert"></p></div>
      ${tilesL4(off, yr)}
      <div class="l4s-begin"><button type="button" class="l4-main" data-stnext="1">${t('Let’s begin')}</button>
      <p class="l4s-free">${t('Free. From HIPHI, the Hawaiʻi Public Health Institute, a nonprofit that follows the health bills.')}</p></div>
    </div></div>`;
}
function stepTopics(step) {
  const si = sessionInfo(), off = si.phase !== 'in', yr = off ? si.recapYear : si.yr;
  const next = si.nextOpen ? +si.nextOpen.slice(0, 4) : yr + 1;
  const w = off && C ? C.winsIn(yr) : null;   // between sessions, the proof it works (R-067); said once core.js is in
  // A plan (R-164) says what its own next steps are, and keeps its own time promise (pub/plans.js).
  const p = planOn();
  if (l4() && !p) return stepJ1(step, off, yr);
  if (p) {
    const T = PLAN_TOPICS[p], fill = t => esc(t).replace('{next}', String(next)).replace('{open}', esc(shortDay(si.nextOpen || '')));
    const h = off && T.hOff ? T.hOff : T.h, lede = off && T.ledeOff ? T.ledeOff : T.lede;
    // The time promise is said once, on the plan's first screen (Plan 4's helper found it twice when topics came second).
    const sure = step === 1 ? PLAN_SURE[p] : '';
    return shell('st1 st-topics', `${topRow('topics', step)}${step === 1 ? partnerLine() : ''}${artFor('topics')}
      <h1 class="hero" id="st-h">${fill(h)}</h1><p class="lede">${fill(lede)}</p>${sure ? sureWide('clock', sure) : ''}`,
      `${sure ? sayRow('clock', sure) : '<div class="st-say"><p class="st-alert" id="st-alert" role="alert"></p></div>'}${tiles(off, yr)}`);
  }
  // Version 3 (R-362): the door just said who HIPHI is and what it does, in the same heading; the topics keep one line and the time.
  if (v3() && !off) return shell('st1 st-topics st-v3topics', `${topRow('topics', step)}${partnerLine()}${artFor('topics')}
    <h1 class="lede st-v3lede" id="st-h">Pick what you care about.</h1>${sureWide('clock', sure1())}`,
    `${sayRow('clock', sure1())}${tiles(off, yr)}`);
  return shell('st1 st-topics', `${topRow('topics', step)}${S.stHello ? '' : partnerLine()}${artFor('topics')}
    <h1 class="hero" id="st-h">${off ? t('Get ready for the {next} session', { next }) : t('Speak up for a healthier Hawaiʻi')}</h1>
    <p class="lede">${off ? `${t('The Legislature opens {day}.', { day: esc(shortDay(si.nextOpen)) })}${w && w.length ? ` ${w.length === 1 ? t('In {yr}, 1 bill HIPHI backed became law.', { yr }) : t('In {yr}, {n} bills HIPHI backed became law.', { yr, n: w.length })}` : ''} ${t('Pick what you care about, and we’ll keep watch.')}`
      : t('HIPHI, the Hawaiʻi Public Health Institute, is a nonprofit that follows the health bills. Pick what you care about.')}</p>${off ? '' : promise()}${sureWide('clock', sure1())}`,
    `${sayRow('clock', sure1())}${tiles(off, yr)}`);
}

// ================= Your issues, 2: the issues inside them =================
// Each category picked on screen 1 opens to its issues, most important first: the top four, the rest behind "Show N
// more issues" (Nate 9/21). What gets saved is the issue itself, so its bills - this session's, later ones, next
// session's - reach the person without them doing anything more. Only the four shown can start ticked, so nothing is
// followed unseen: HIPHI's strongly supported and staff-recommended ones among them, else the most important one. One
// "Follow all" per category, which also brings issues HIPHI takes up there later (R-018).
export const skel = (step, said = 'Finding HIPHI’s issues for you') => shell('', `<p class="sr" role="status">${said}</p>
  <div class="skel" style="height:34px;width:80%"></div><div class="skel" style="height:64px"></div>`, '<div class="skel" style="height:96px"></div>'.repeat(3), true);   // short enough to fit a phone too (R-265)
// The issues could not be loaded: the one card (ui.js loadFail, R-212 #49), its Try again in the bar below (barRetry).
// On a laptop it sits where the step's heading would, in the left column, with its Try again under it (st-onecol below):
// in the right column it left the left half empty (the ui-critic's review, A-8).
export const loadErr = step => shell('', `${topRow('issues', step)}${loadFail({ what: 'the issues', id: 'st-h', cls: 'st-err', button: false })}`, '');
// The lesson's bill could not be loaded (between sessions it comes from last session's bills, core.js ensureRecapPool): the
// card and its own Try again, where a skeleton used to stay for good (R-212 #49). intro: the screen's own top row, the way out.
export const lessonErr = (intro = '') => shell('st-lesson', `${intro}${loadFail({ what: 'this lesson', id: 'st-h', cls: 'st-err', retry: { 'data-stretry': '1' } })}`, '');
const LEARN = ['story', 'bill', 'session', 'hearing'];
const STEPS = ['issues', 'alerts', 'bill', 'voice', 'you', 'soon', 'done', 'followask'];   // the steps start-rest.js draws
export const learnName = route => LEARN.includes(route.lesson) ? route.lesson : 'bill';
// The alerts screen (R-146) asks only someone who follows something and has no way to be told yet: not signed in, no
// link sent, no number given, not the email-ask test's second version (it asks after the first action, R-135), and not
// already asked this visit (R-114: the Mahalo after acting from a shared link). Once drawn in this page's life it stays
// in the flow, so Back finds it and a redraw under the "Mahalo!" does not jump past it.
export const askAlerts = () => !S.session && !mailSent() && !textSaved() && armOf('email') !== 'after' && followsAnything() && !S.nudgedThisVisit;
export function mailSent() {
  // askAlerts can ask before start-rest.js (which sets S.stMail up) has loaded: a reload straight onto the alerts screen.
  S.stMail ??= { email: '', name: '', sent: '', demo: false };
  if (!S.stMail.sent) { try { S.stMail.sent = sessionStorage.getItem('hiphi_link_sent') || ''; } catch { /* ignore */ } }
  return S.stMail.sent;
}
export function viaIssueOf() { const b = REST ? REST.exampleBill() : null; return b ? issuesOf(b).find(shown) || issuesOf(b)[0] || null : null; }
export const viaFollowed = () => { const b = REST ? REST.exampleBill() : null, i = viaIssueOf(); return !!b && (i ? issueFollowed(i) : S.watch.has(b.id)); };
export function flash(text) {
  const el = document.getElementById('st-alert'); if (!el) return;
  el.innerHTML = `${icon('circle-alert')}<span>${esc(text)}</span>`;
  const box = el.closest('.st-say'); box.classList.add('st-alerting');
  const r = box.getBoundingClientRect();
  if (r.top < 64 || r.bottom > window.innerHeight - 96) box.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
}
export function clearFlash() {
  const el = document.getElementById('st-alert'); if (!el || !el.innerHTML) return;
  el.innerHTML = ''; el.closest('.st-say').classList.remove('st-alerting');
}
function toggleTick(el) {
  const on = el.getAttribute('aria-pressed') !== 'true';
  el.setAttribute('aria-pressed', String(on));
  el.closest('.st-pcard')?.classList.toggle('on', on);
  const t = el.querySelector('.st-tick'); if (t && on && !reduced()) { t.classList.remove('st-draw'); void t.offsetWidth; t.classList.add('st-draw'); }
  return on;
}
// Follow what is ticked on the issues screen. Coming back to it and unticking undoes what this screen followed a moment
// ago, and nothing else, so "Follow 7 issues" always ends with exactly those.
export const busy = (el, label) => { if (!el) return; el.setAttribute('aria-busy', 'true'); el.innerHTML = `${icon('loader-circle')}${label ? `<span>${esc(label)}</span>` : ''}`; };

// Where a step cannot be shown, where to go instead.
function redirectFor(step, off) {
  const n = nameAt(step, off), T = total(off);
  if (step > T) return T;
  // R-306: no "Mahalo!" page; once answered, the alerts screen is passed over (Back from the story goes to the issues);
  // Change on the story's band opens the box again (S.alertEdit).
  // Look 4's replay (R-418): page 5 never asks again for a number or email that is saved (nor clears it); the way on is the celebration (wire(), replayCover).
  if (n === 'alerts' && replayOn()) return !S.alertEdit && (textSaved() || mailSent() || S.session) ? step + 1 : 0;
  if (n === 'alerts' && coverOn() && !S.alertEdit && (S.stThanks || textSaved() || mailSent())) return step + 1;
  if (n === 'alerts') return S.alertsShown || askAlerts() || S.stThanks ? 0 : step + 1;   // or its "Mahalo!" page (R-140)
  if (wiz().via) return n === 'followask' && (viaFollowed() || wiz().viaSkipAsk) ? step + 1 : 0;
  if (n === 'issues') return pickedIssues().length ? 0 : stepOf('topics', off);
  return 0;
}

// A lesson on its own: Next walks it; after its last step the button says Done and goes back where they came from.
// The story's three stages: its button says Next, then Done on the last stage; Back steps back a stage before it leaves.
// The page can be drawn again while it is open (its bill's hearings landing): the story then keeps its stage.
// Try again asks again, in place (R-212 #49): for the catalog when it did not come, and for last session's bills (the issues
// screen, a lesson's bill). When the library itself could not come, a browser keeps it as failed for the rest of the page's
// life, so only a reload asks for it again; the picks so far are kept in this browser (wiz), so nothing chosen is lost (C-9).
function wireRetry() {
  document.querySelectorAll('[data-stretry]').forEach(el => el.onclick = async () => {
    if (libFailed()) { location.reload(); return; }
    el.setAttribute('aria-busy', 'true'); S.recapFailed = null;
    try { if (!DEMO && !S.supa) await supa(); if (!S.issues.length || S.catalogErr) { await loadCatalog(); recomputeWatch(); } }
    catch (e) { console.error(e); if (libFailed()) { location.reload(); return; } }
    app.render(); });
}
function wire(route) {
  // After this screen's own paint: the rest of the first visit, the bill-level code and the lessons (R-122).
  if (!REST || !C || !LZ) setTimeout(() => Promise.all([restLoad(), coreLoad()]).then(() => { if (!LZ) lessonsLoad().catch(() => {}); app.render(); }).catch(e => console.error(e)), 400);
  if (route.name === 'learn') { if (REST) REST.wireLearn(route); wireRetry(); return; }
  document.body.classList.toggle('st-hello', route.step === 0);
  if (route.step === 0) { wireHello(); return; }
  const step = route.step || 1, off = isOff(), name = nameAt(step, off);
  const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
  const to = redirectFor(step, off);
  // Past the last step is Home (version 2 ends on the profile ask, which is passed over when there is nothing to ask).
  if (to) { setTimeout(() => to > total(off) ? (replayOn() && name === 'alerts' && REST ? (stampL4(), REST.replayCover(step)) : finish()) : app.go('#/start/' + to, { replace: true }), 0); return; }
  if (wiz().step !== step || !wiz().begun) wizSet({ step, begun: true });   // begun: the welcome is not shown again (R-297)
  const back = !!S.stBack; S.stBack = false;
  if (l4()) stampL4();
  // The lesson pages put their button right under the lesson on a wide screen (start.css).
  document.body.classList.toggle('st-lessonpage', name === 'bill' || ((v2() || v3()) && name === 'voice'));   // version 2's road: its Next under the words on a laptop, as the story's
  // The "Mahalo!" page with no card beside it (Skip, or nothing asked) is one column too: its Next sits under the words,
  // not alone in an empty right column (the review, 11 Oct).
  document.body.classList.toggle('st-onecol', name === 'followask' || (thanksUp(name) && !(textSaved() || mailSent())) || !!document.querySelector('#main .st-intro .st-err'));
  const key = `${pathKey()}|${name}`, fresh = key !== viewKey;
  if (fresh) {
    viewKey = key; viewAt = Date.now(); tickChapter(name, back);
    track(name, 'view', name === 'done' ? { counts: { issues: followedIssues().length, stances: Object.values(S.stances || {}).filter(v => v === 'support' || v === 'oppose').length,
      address: !!S.stAddr.pick, email: !!mailSent(), phone: !!textSaved() } } : {});
  }
  const next = () => { track(name, 'next'); goStep(step, step + 1); };

  // "Skip this part" means "go to the next page" (HANDOFF 3.5).
  $$('[data-stskip]').forEach(el => el.onclick = () => {
    track(name, 'skip');
    if (name === 'bill' || name === 'voice') (S.stSkipped ??= new Set()).add('lesson');   // the strip shows the story as skipped, not done (R-249)
    if (name === 'voice' && (v2() || v3())) wizSet({ why: true });   // version 2's road: skipped is as seen, a returner changing their issues is not shown it again
    // The first question has no Skip (R-212 #46) and, since R-377, no Leave: a pick goes on. In the plans Skip goes on.
    // Skip on "Your issues" follows nothing (the approved prototype; C-4: nothing is followed without a yes). It used to
    // follow whatever was ticked, which with HIPHI's picks ticked for them followed several issues nobody chose (the
    // review, 9/21). Home asks again later, once.
    if (name === 'issues') { if (!followsAnything()) nudge('follow'); goStep(step, step + 1); return; }
    // Skip on the alerts screen still celebrates the issues just followed (the "Mahalo!" comes after it, R-146).
    if (name === 'alerts' && REST) { REST.leaveAlerts(step); return; }
    if (name === 'soon' || name === 'you') LZ?.lessonStop();
    goStep(step, step + 1);
  });
  // Back leaves the screen (B-4). The story walks back through its stages first (lessonPrev).
  $$('[data-stback]').forEach(el => el.onclick = () => { if (name === 'bill' && LZ?.lessonPrev('story')) return; if (name === 'voice' && (v2() || v3()) && (l4() ? l4RoadBack() : LZ?.teachPrev())) return; goBack(+el.dataset.stback); });
  // A link straight to a named step (the empty "Coming up" page's way back to the tiles, R-249): backwards, like Back, without
  // Back's step arithmetic.
  $$('[data-stgo]').forEach(el => el.onclick = () => { track(name, 'back'); LZ?.lessonStop(); S.stBack = true; swap(() => app.go('#/start/' + el.dataset.stgo), 'back'); });
  wireRetry();
  $$('[data-stdone]').forEach(el => el.onclick = () => finish());
  $$('[data-sthome]').forEach(el => el.onclick = () => { track(name, 'skip'); LZ?.lessonStop(); finish(); });   // R-114: after acting from a link, Home now
  wireShareLine(document); wireLangPicker(document);

  if (name === 'topics') {
    $$('[data-stissue]').forEach(el => el.onclick = () => {
      const on = toggleTick(el), set = new Set(wiz().issues || []), nm = el.dataset.stissue;
      const t = topicList().find(i => i.names.includes(nm) || i.key === nm);
      (t ? [t.key, ...t.names] : [nm]).forEach(n => set.delete(n));
      if (on) set.add(nm);
      wizSet({ issues: [...set] }); clearFlash();
    });
    const nb = $('[data-stnext]');
    if (nb) nb.onclick = () => {
      if (!pickedIssues().length) { flash(planOn() ? 'Pick at least one, or select Skip.' : l4() ? t('Pick at least one topic to go on.') : 'Pick at least one issue to go on.'); return; }
      track(name, 'next', { counts: { cats: pickedIssues().length } });
      // Plan 1 follows nothing here (R-164, Nate 10/10: one topic tick followed the whole topic, 17 issues and about 60 bills,
      // "that can't be right"; C-4: nothing beyond what the ask named). In session a topic only narrows the bills offered on
      // Find a bill, and the one issue behind the bill they choose is followed when they decide (pub/onb.js followBill, or the
      // walkthrough's own follow). Between sessions there is no bill step (plans.js), so this path follows nothing either.
      goStep(step, planOn() ? step + 1 : stepOf('issues', off));
    };
  }

  // A plan's own screens are wired by onb.js (R-164); today's later steps, and the address step every plan may use, by
  // start-rest.js.
  if (planOn() && PLAN_STEPS.includes(name)) { if (ONB) ONB.wireStep(name, { step, off, back, fresh, next, $, $$ }); else onbAsk(); }
  else if (name !== 'topics' && REST) REST.wireStep(name, { step, off, back, fresh, next, $, $$ });
  fitScreen();
}

// ---------- every screen fits the window: nothing to scroll (R-265, Nate 12 Oct) ----------
// Nate: "all onboarding slides can be viewed without needing to scroll at all. All images and text are visible the entire
// time." His answers: phones from about 390x660 of visible page and laptops from 1280x600, by trimming (never by adding
// screens), today's version only (the plans keep their layout). Each screen is drawn compact (start.css), and where it still
// runs past the bottom of the window its least important parts give way one level at a time: .fit1 to .fit10 on .st, what
// each level takes away written per screen in start.css, then the last items of a list ([data-fitdrop], the highest number
// first; a ticked issue never carries one, so nothing is followed unseen, B-12). Then every level and item is offered back,
// the most important first, and kept if the screen still fits, so a taller window keeps more and nothing is trimmed that
// did not have to be (the critic: trimming that only ever went deeper left empty space where the lede had been). Reading
// text is never made smaller (C-14). Measured again after every drawing, a resize and any change of the page's height,
// except while a field has the focus (a phone's keyboard shrinks the window as someone types).
const FIT_MAX = 10;
const fitOver = () => { LZ?.storyRoom?.(); return document.scrollingElement.scrollHeight > window.innerHeight + 1; };
// Which list items may give way, marked once on each drawing from what it shows (start-rest.js draws them):
//   Coming up: the last cards; the first card always stays, and between
//     sessions the first "What happened" too, since the heading promises this year and next (the critic);
function markDrops(st) {
  if (st.dataset.fitMarked) return; st.dataset.fitMarked = '1';
  const keep = isOff() ? 2 : 1;
  st.querySelectorAll('.st-soon > .st-cu').forEach((li, k) => { if (k >= keep) li.dataset.fitdrop = String(k); });
}
// Left whole, and may scroll: the six topics and Your issues (Nate, 12 Oct: "we need to show people many options to choose
// from, do not cut that down at all"; the topic tiles "so pretty before").
const FIT_EXEMPT = '.st-topics, .st2, .st-roadpage, .st-planpage';   // the teaching's road scrolls on a short phone (R-357)
export function fitScreen() {
  const st = document.querySelector('main > .st'); if (!st || planOn() || st.matches(FIT_EXEMPT)) return;
  markDrops(st);
  const lv = k => 'fit' + k;
  for (let k = 1; k <= FIT_MAX; k++) st.classList.remove(lv(k));
  const drops = [...st.querySelectorAll('[data-fitdrop]')].sort((a, b) => b.dataset.fitdrop - a.dataset.fitdrop);
  drops.forEach(e => e.classList.remove('fit-gone'));
  if (!fitOver()) return;
  let n = 0; while (n < FIT_MAX && fitOver()) st.classList.add(lv(++n));
  const gone = []; for (const e of drops) { if (!fitOver()) break; e.classList.add('fit-gone'); gone.push(e); }
  for (let k = n; k >= 1; k--) { st.classList.remove(lv(k)); if (fitOver()) st.classList.add(lv(k)); }
  for (const e of gone.reverse()) { e.classList.remove('fit-gone'); if (fitOver()) e.classList.add('fit-gone'); }
}
let fitRaf = 0;
const typing = () => document.activeElement?.matches?.('input, textarea, select');
const fitSoon = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(() => { if (document.body.dataset.screen === 'start' && !typing()) fitScreen(); }); };
window.addEventListener('resize', fitSoon);
document.addEventListener('focusout', fitSoon);   // the keyboard gone: fit again
// <main> is drawn new with every screen (app.js), so the page's body is what is watched.
try { if (window.ResizeObserver) new ResizeObserver(fitSoon).observe(document.body); } catch { /* each drawing still fits itself */ }

const TITLE = { topics: 'What do you care about?', issues: 'Your issues', alerts: 'Get alerts on your issues', bill: LESSON_TITLES.story,
  you: 'Who speaks for you', soon: 'Coming up on your issues', done: 'You’re all set', followask: 'Follow this issue?', voice: 'Why your voice matters' };
// The steps after the topics, wired (start-rest.js). ctx: the step, the flow, Back, whether the screen is new, the
// next() helper and the page's two query helpers from wire().
export default {
  tab: 'home',
  tabs: false,
  ownTop: route => l4() && route.name !== 'learn',   // look 4 draws its own ocean top on every page of the visit
  // The first visit's A/B versions are fixed as it starts (variant.js lockFirstVisit, R-135), before anything asks which.
  // The alerts screen's tab says what its heading says: "Save your profile" unless the old ask is the version shown (the
  // test 'save', R-184; the tab still said "Get alerts on your issues", R-188).
  title: route => { if (route.name === 'learn') return LESSON_TITLES[learnName(route)]; lockFirstVisit(); if (route.step === 0) return 'Welcome'; const n = nameAt(route.step || 1, isOff());
    if (l4() && n === 'topics' && !planOn()) return 'Welcome';
    // Once answered, the alerts screen is the "Mahalo!" page (start-rest.js stepThanks, R-140) and its tab says so.
    if (n === 'alerts' && !l4() && !S.alertEdit && (S.stThanks || textSaved() || mailSent())) return 'Mahalo!';
    if (n === 'join' && !S.alertEdit && S.obThanks) return 'Mahalo!';
    if (n === 'alerts' && armOf('save') === 'profile') return 'Save your profile';
    if (n === 'voice' && (v2() || v3())) return 'How a bill moves';
    return TITLE[n] || PLAN_TITLES[n] || 'Get started'; },
  render(route) {
    if (route.name === 'learn') return restAsk() ? REST.stepLearn(route) : skel(1);
    lockFirstVisit();
    if (route.step === 0) return helloOn() ? stepHello() : skel(1);   // the welcome (R-297); wire() sends anyone else to the topics
    const step = route.step || 1, off = isOff();
    if (redirectFor(step, off)) return skel(Math.min(step, total(off)));   // wire() sends them on
    const name = nameAt(step, off);
    if (planOn() && PLAN_STEPS.includes(name)) return onbAsk() ? ONB.renderStep(name, step) : skel(step);
    if (name === 'topics' || !STEPS.includes(name)) return stepTopics(step);
    return restAsk() ? REST.renderStep(name, step) : skel(step);   // the rest of the first visit, once it is in
  },
  wire,
  bar(route) {
    // A lesson on its own: Next, and on the story's last stage Done (wireLearn changes the words), which goes back where
    // it was opened.
    if (route.name === 'learn') return REST?.learnFailed() ? '' : bar1('Next', 'arrow-right', { 'data-stlearnnext': '1' });   // no Next on a lesson that could not load (R-212 #49)
    // The welcome's one door (R-377, Nate 12 Nov 2026: "Just look around" is gone): Let's begin.
    if (route.step === 0) return helloOn() ? `<div class="st-bar st-one st-hellobar">${btn(t('Let’s begin'), { kind: 'primary', iconEnd: 'arrow-right', attrs: { 'data-stnext': '1' } })}</div>` : '';
    const step = route.step || 1, off = isOff();
    if (redirectFor(step, off)) return '';
    const name = nameAt(step, off);
    if (l4() && !planOn() && !wiz().via && (name === 'topics' || name === 'issues' || name === 'voice' || name === 'alerts')) return '';   // look 4 draws its own foot inside the page (start-rest.js l4Foot)
    if (name === 'topics') return topicsBar();
    if (planOn() && PLAN_STEPS.includes(name)) return ONB ? ONB.barStep(name, step, off) : '';
    return REST ? REST.barStep(name, step, off) : '';
  },
};
