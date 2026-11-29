// HIPHI public tracker: the first visit after the topics screen (R-122, the split of 2 Oct): the issues, the lesson,
// why your voice counts, your legislators, the email ask, the finale, and the lessons' own pages. start.js draws the
// frame and the topics screen with the kernel alone and loads this module right after that first paint; every helper
// shared with it is imported from start.js (a read-only view of its state: the lessons through lessons()).
import { askAlerts, plural, isOff, pickedIssues, ranker, issueInfo, byScore, catScore, TOP_PICKS, PER_CAT, andList, skel, loadErr, lessonErr, total, shell, topRow, shown, hasPos, poolBills, viaFollowed, lessonsAsk, LZ, artFor, learnName, mailSent, shortDay, viaIssueOf, sureWide, sayRow, welcome, clearFlash, flash, busy, track, goStep, finish, barRetry, barBusy, bar2, bar1, barSkip, skipWord, lessons, stepOf, coverOn, v2, v3, l4, l4Leaf, l4Ridge, replayOn, replayTopics, replayFromEnd } from './start.js';
import { situation } from './bill.js';   // the bill page's own reading of where a bill is (R-255: the story leans to one still waiting for a hearing)
import { S, DEMO, app, esc, icon, blurb, nick, spaced, alive, sessionInfo, wiz, wizSet, HST, hstDay, anyBill, legTitle, legPhoto, ensureRecapPool, issuesIn, issueBills, issueFollowed, followedIssues, followsAnything, viaIssue, setFollows, issuesOf, toggleWatch, timeWord, ensureBill, supa, hearingsOf, didKind, textSaved,
  openActions, waitingBills, chairContacts, askedChair, agrees, dateLong } from './core.js';
import { myLegs, introState } from './speakup.js';   // the hello to their legislators (R-150)
import { myStories, saveProfile, storyAsk } from './myprofile.js';   // one sentence on why an issue matters, kept for January (R-150)
import { btn, chip, posChip } from './ui.js';
import { t } from './i18n.js';   // the bar's "Skip this part" is said in the person's language, as bar2's (start.js)
import { HELP_WORDS } from './letters.js';   // the testimony button's words (R-296)
import { testimonyTime } from './actions.js';   // and its one time promise (R-357 Light fixes e; C-15)
import { CAPITOL, flower, issueMark, loadMarks } from './art.js';
import { createAddressPicker } from './addresspicker.js';
import { GO_HELP } from './topics.js';
import { storyMark } from './v2/story.js';   // reading the story to its end hides Home's card for it (R-357 part 4; no side effects on import)
import { afterMove, bloom, burst, drift, later, reduced, petals, swap, fxOn, rooster, coverFold } from './fx.js';
// R-307's words on trial, with the two others offered for Nate's pick (?fxw=2 or 3 on the practice copy).
const VOICE_WORDS = () => ['You’re ready to speak up.', 'Your voice is ready.', 'Now you know how to be heard.'][(+new URLSearchParams(location.search).get('fxw') || 1) - 1] || 'You’re ready to speak up.';
import { shareLine } from './keep.js';
import { endHome, armOf, abSeen } from './variant.js';   // and the test 'act' (R-150): today's "Coming up" | three ways to help
import { nameField, wireName, keepName as keepFirstName, firstName } from './firstname.js';   // the first name on the sign-up (R-294)
import { alertFields, alertButton, wireAlertForm, fmtPhone, confirmWords, codeStep, alertStatus, alertRowHTML, wireAlertRow, profileAsk, PROFILE_H, markAsked } from './alerts.js';
const followLabel = n => n ? `Follow ${plural(n, 'issue')}` : 'Follow issues';

// ================= Importance (Nate, 9/21): what HIPHI backs hardest and the team's top priority lead =================
// An issue's importance, used only for order (FIRST-VISIT-PLAN "Importance"): HIPHI's strongest position on a moving
// bill in it (strongly support 40, support 20, only opposes 15, neutral 5); the team's priority 1 on one of its bills
// (public_issues.top_priority: only this flag is public, never a bill's priority) +30; recommended by staff (the issue
// or one of its bills) +25; a hearing in the next 7 days +15; 3 for each moving bill, up to 3. Between sessions
// "moving" means any of last session's bills, there is no hearing term, and an issue already won loses 25 so the open
// fights lead. A category's importance is the sum of its top four. Staff can leave an issue out of the first visit
// altogether (issues.first_visit, the switch in Staff v2 Outreach > Issues).
// About ten issues on the issues screen, however many topics were picked (R-139, Nate 10/5).
const ISSUE_TOTAL = 10;
const sigOf = (off, sel) => `${off ? 'off' : 'in'}|${sel.map(i => i.topicKey || i.key).join('|')}`;
function model2() {
  const off = isOff(), sel = pickedIssues(), sig = sigOf(off, sel), yr = sessionInfo().recapYear;
  if (!sel.length) return { none: true };
  if (!S.issues.length) return { err: true, sig, sel };
  if (off && !(S.recapPool && S.recapPool.yr === yr)) {
    if (S.recapFailed === yr) return { err: true, sig, sel };
    ensureRecapPool(yr); return { loading: true, sig, sel };
  }
  const R = ranker(), w = wiz();
  const per = sel.map(c => ({ c, rows: c.rows && c.rows.length ? c.rows : (c.issues || []).map(i => issueInfo(i, R)).sort(byScore) }))
    .sort((a, b) => catScore(b.rows) - catScore(a.rows));
  // An issue in two picked categories (the DUI limit is alcohol policy and road safety) is shown once, in the more
  // important one, so it is never ticked in one place and hidden in another (the review, 9/21).
  const once = new Set();
  per.forEach(p => { p.rows = p.rows.filter(x => !once.has(x.i.id) && once.add(x.i.id)); });
  // full: every issue of the category in play (what "Follow all" counts and follows); rows: the three shown under it.
  per.forEach(p => { p.full = p.rows; });
  // R-139 (Nate 10/5: "Do 1, 2, and 3 ... a total of 10 issues regardless of how many categories are picked"): no separate block of
  // top issues. Each topic's issues sit together under it, about ten in all, shared out one rank at a time across the topics so every
  // picked topic shows its best before any shows its second (the most important topic first). The rest of a topic is behind "Follow
  // all", and every issue is on My issues later. What starts ticked is below (R-245).
  per.forEach(p => { p.rows = []; p.open = S.stOpen[p.c.topicKey] ?? true; });
  for (let rank = 0, n = 0; n < ISSUE_TOTAL && per.some(p => p.full[rank]); rank++) for (const p of per) if (n < ISSUE_TOTAL && p.full[rank]) { p.rows.push(p.full[rank]); n++; }
  const all = per.flatMap(p => p.rows);
  // What is ticked: what the person chose on this screen once they have touched it, else HIPHI's defaults.
  let picks = w.picksFor === sig && w.picks && !Array.isArray(w.picks) ? w.picks : null;
  // Look 4's replay (R-418): the ticks are what they follow now (whole topics too); a topic picked beyond the ones they had gets today's two-a-topic defaults. Anything not on the page is left alone.
  if (!picks && replayOn()) {
    const had = new Set(replayTopics());
    picks = { issues: [...new Set(per.flatMap(p => [...p.rows.filter(x => issueFollowed(x.i)), ...(had.has(p.c.topicKey) ? [] : p.rows.slice(0, 2))].map(x => x.i.id)))], cats: [...S.catFollows].filter(k => per.some(p => p.c.topicKey === k)) };
  }
  // Version 3 (R-362 part 2): nothing starts ticked; the person ticks what they care about (C-4: nothing followed without a yes).
  if (!picks && v3()) picks = { issues: [], cats: [] };
  if (!picks && v2()) {
    // Version 2 (R-357 part 4, Nate's R-218 ask of 9 Oct, replacing R-245's four): the two most active issues under each topic start
    // ticked, at least one (a topic that shows one issue ticks it), so someone who only presses on follows something from every topic
    // they chose. Only issues on screen start ticked (B-12); the line under the heading says so (stepIssues).
    picks = { issues: per.flatMap(p => p.rows.slice(0, 2)).map(x => x.i.id), cats: [] };
  }
  if (!picks) {
    // R-245 (Nate 10/11: "a max of 4 issues, or at minimum 1 per category and max of 2 per category"): each picked topic's
    // best issue, then the second best of the topics, most important first, until four are ticked. Five or six topics
    // picked tick one each (the one per topic wins over the four). Only issues on screen start ticked (B-12).
    const firsts = per.map(p => p.rows[0]).filter(Boolean);
    const seconds = per.map(p => p.rows[1]).filter(Boolean).sort(byScore).slice(0, Math.max(0, TOP_PICKS - firsts.length));
    picks = { issues: [...firsts, ...seconds].map(x => x.i.id), cats: [] };
  }
  const catOn = new Set(picks.cats), issueOn = new Set(picks.issues);
  const ticked = x => issueOn.has(x.i.id) || x.i.categories.some(c => catOn.has(c));
  // The button's count is what Next follows (R-212 #5: "Follow 10 issues" then "You're following 18"): a topic's "Follow
  // all" takes every issue in the topic, the quiet ones too (followedIssues counts them), not only the issues on screen.
  const count = new Set([...all.filter(ticked).map(x => x.i.id), ...[...catOn].flatMap(k => issuesIn(k).map(i => i.id))]).size;
  return { off, sig, sel, per, all, picks, catOn, issueOn, ticked, count, R };
}
// One issue to follow. The whole card is the toggle (a real button). Where its description is cut, a small "What it
// does" button opens it in place, on the card's bottom edge beside the toggle rather than inside it.
S.stWhat ??= new Set();
function issueLine(i) {
  const text = String(i.description || '').replace(/\s+/g, ' ').trim(), first = (text.match(/^.*?[.!?](?=\s|$)/) || [text])[0].trim();
  // Cut at a clause when there is one in reach, else at a word.
  const cut = first.slice(0, 74), at = Math.max(cut.lastIndexOf(';'), cut.lastIndexOf(' – '), cut.lastIndexOf(': ')); return first.length <= 74 ? first : at > 32 ? cut.slice(0, at).replace(/[,;:]$/, '') + '.' : cut.replace(/\s+\S*$/, '').replace(/[,;:]$/, '') + '…';
}
function issueCard(x, m, secKey, extra) {
  const i = x.i, on = m.ticked(x);
  // R-139 (Nate 10/5, "Do 1, 2, and 3"): the issue's name and one line, nothing else. The bill count, HIPHI's position, the hearing
  // chip and "What it does" made each card a careful decision; the issue's own page has them all.
  const line = issueLine(i);
  return `<li class="st-pcard${on ? ' on' : ''}${extra ? ' st-extra' : ''}"${extra && !S.stMore[secKey] ? ' hidden' : ''}>
    <button type="button" class="st-pick" data-stpick="${esc(i.id)}" data-stcat="${esc(secKey)}" aria-pressed="${on}">
      <span class="st-tick" aria-hidden="true">${icon('check')}</span>
      <span class="st-pbody">
        <span class="st-phead">${esc(i.name)}</span>
        ${line ? `<span class="st-pwhat">${esc(line)}</span>` : ''}
      </span></button></li>`;
}
// Show "What it does" only on cards whose text is really cut off at this width (or is open, so it can be closed).
function fitWhat() {
  document.querySelectorAll('.st-pcard:not([hidden])').forEach(card => {
    const t = card.querySelector('.st-clamp'), w = card.querySelector('.st-what'); if (!t || !w) return;
    const need = card.classList.contains('st-open') || t.scrollHeight > t.clientHeight + 1;
    w.hidden = !need; card.classList.toggle('st-haswhat', need);
  });
}
let fitT = 0;
window.addEventListener('resize', () => { cancelAnimationFrame(fitT); fitT = requestAnimationFrame(fitWhat); });
const catAll = (c, n, all) => `${btn(`${all ? 'Following all' : 'Follow all'}<span class="sr"> of ${esc(c.key)}</span>`, { kind: 'text', sm: true, icon: all ? 'check' : 'star', cls: all ? 'on' : '', attrs: { 'data-stfollowcat': c.topicKey, 'aria-pressed': String(all) } })}
  <p class="st-catnote">${all ? (n > 1 ? `All ${n}, and new ones HIPHI takes up.` : 'New issues HIPHI takes up too.') : n > 1 ? `All ${n}, plus new ones.` : 'Plus any new ones.'}</p>`;
// One <details> per category. The first always starts open; a small one (four issues or fewer) also starts open; a busy
// one past the first starts folded, and then says what is ticked inside it (A-14). Its heading has no count: it said
// "16 issues" over the three listed (Nate 10/4, R-136); the whole topic is counted once, beside "Follow all", which
// follows all of them.
S.stOpen ??= {};
S.stMore ??= {};
function pickedLine(p, m) {
  if (m.catOn.has(p.c.topicKey)) return 'Following all';
  const on = p.full.filter(m.ticked).map(x => x.i.name);
  return !on.length ? '' : `${on.length} ticked: ${andList(on)}`;
}
function catSection(p, m) {
  const c = p.c, n = issuesIn(c.topicKey).length, open = p.open, said = pickedLine(p, m);   // "All 17": what Follow all follows
  return `<details class="st-tsec"${open ? ' open' : ''} data-stsec="${esc(c.topicKey)}">
    <summary><span class="st-tsum">${icon(c.icon)}<span class="st-tnamebox"><span class="st-tname">${esc(c.key)}</span><span class="st-tpicked" data-stpicked="${esc(c.topicKey)}"${said ? '' : ' hidden'}>${esc(said)}</span></span></span>${icon('chevron-down', { cls: 'st-tchev' })}</summary>
    <div class="st-tbody2"><div class="st-catall" data-stcatall="${esc(c.topicKey)}">${catAll(c, n, m.catOn.has(c.topicKey))}</div>
      ${p.rows.length ? `<ul class="st-picks" role="list">${p.rows.map(x => issueCard(x, m, c.topicKey, false)).join('')}</ul>`
        : `<p class="st-catnote">${n === 1 ? 'Its issue is' : 'Its issues are'} not shown here. Follow all to get ${n === 1 ? 'it' : 'them'}.</p>`}
    </div></details>`;
}
// A category with nothing in play right now can still be followed whole: its issues and bills come as they start.
const quietCat = (c, m) => `<li class="card st-quiet"><span class="st-ilead">${icon(c.icon)}</span>
    <span class="st-ibody"><span class="st-iname">${esc(c.key)}</span><span class="st-idesc">Nothing is moving on it right now.</span></span>
    <div class="st-catall" data-stcatall="${esc(c.topicKey)}">${catAll(c, 0, m.catOn.has(c.topicKey))}</div></li>`;
// Look 4's "Your issues" (R-412, Nate 28 Nov: "bring it back"): the same words, ticks and button as version 2's page above, in look 4's look: the ocean top with
// the back button (the road pages' frame), the issues as plain rows under each topic's name, and the button in a foot pinned to the bottom of the phone column.
// Each topic keeps version 2's quiet "Follow all" and its line (same data-stfollowcat wiring), each issue its one-line description.
let l4Marks = false;
function stepIssuesL4(step, m, groups, quiet, total, lede) {
  if (!l4Marks) { l4Marks = true; loadMarks().then(() => app.render()); }   // HIPHI's issue marks: the first draw has none, the next has them
  const row = (x) => { const on = m.ticked(x), mk = issueMark(x.i, { size: 40 });
    return `<li><button type="button" class="l4s-irow" data-stpick="${esc(x.i.id)}" aria-pressed="${on}">${mk ? `<span class="l4s-imark">${mk}</span>` : ''}<span class="l4s-itext"><span class="l4s-iname">${esc(x.i.name)}</span>${issueLine(x.i) ? `<span class="l4s-idesc">${esc(issueLine(x.i))}</span>` : ''}</span><span class="l4s-ibox" aria-hidden="true">${icon('check', { size: 16 })}</span></button></li>`; };
  const sec = p => `<section class="l4s-igrp" aria-labelledby="l4s-g-${esc(p.c.topicKey)}"><h2 class="l4s-igh" id="l4s-g-${esc(p.c.topicKey)}">${esc(p.c.key)}</h2><div class="l4s-icatall" data-stcatall="${esc(p.c.topicKey)}">${catAll(p.c, issuesIn(p.c.topicKey).length, m.catOn.has(p.c.topicKey))}</div><ul class="l4s-ilist" role="list">${p.rows.map(row).join('')}</ul></section>`;
  const free = `${icon('bell')}<span>Following is free, and you can stop any time. You get at most one alert a day, however many you follow.</span>`;
  return `<div class="st l4s l4s-issues st-issues-l4"><header class="l4s-ihero">${l4Leaf()}
      <div class="l4s-rtop">${l4Back(step)}</div>
      <h1 id="st-h">Your issues</h1><p class="l4s-ilede">${lede}</p>${l4Ridge('both')}</header>
    <div class="l4s-imain"><div class="st-say"><p class="st-alert" id="st-alert" role="alert"></p></div>
      ${total ? `<p class="st-free l4s-ifree">${free}</p>` : ''}
      ${groups.map(sec).join('')}
      ${quiet.length ? `<ul class="l4s-iquiet" role="list">${quiet.map(c => `<li><span class="l4s-iqh">${icon(c.icon)}<span><span class="l4s-iname">${esc(c.key)}</span><span class="l4s-idesc">Nothing is moving on it right now.</span></span></span><div class="l4s-icatall" data-stcatall="${esc(c.topicKey)}">${catAll(c, 0, m.catOn.has(c.topicKey))}</div></li>`).join('')}</ul>` : ''}</div>
    <div class="l4s-ifoot"><button type="button" class="l4-main" data-stnext="1">${icon('star')}<span>${followLabel(m.count)}</span></button>
      <button type="button" class="l4-quiet" data-stskip="1">${t(skipWord())}</button></div></div>`;
}
function stepIssues(step) {
  const off = isOff(), m = model2();
  if (m.none || m.loading) return skel(step);
  if (m.err) return loadErr(step);
  const si = sessionInfo(), yr = off ? si.recapYear : si.yr, next = si.nextOpen ? +si.nextOpen.slice(0, 4) : yr + 1;
  const groups = m.per.filter(p => p.full.length), quiet = m.per.filter(p => !p.full.length).map(p => p.c);
  const total = new Set(m.all.map(x => x.i.id)).size, ticked = m.count;
  // R-138 (Nate 10/4): "Most important first" left visitors asking important to whom, and nothing asked them to pick
  // more than one. The lede now asks for every issue they care about; the top heading says whose top issues they are.
  const lede = !total ? `Nothing is moving on ${andList(quiet.map(c => c.key))} right now. Follow ${quiet.length === 1 ? 'it' : 'them'} anyway, and new issues and bills come to you as they start.`
    : v3() ? 'Tick the issues you care about.'   // version 3 (R-362): nothing is ticked for them
    : v2() ? 'The two most active under each topic are ticked; change them as you like.'   // version 2 (R-357 part 4): what the ticks are, said once (C-14, A-14)
    : off ? `Tick every issue you care about, as many as you like, and their ${next} bills come to you.`
    : ticked ? `Tick every issue you care about. We ticked ${ticked === 1 ? 'one' : ticked} to start.` : 'Tick every issue you care about, as many as you like.';
  if (l4()) return stepIssuesL4(step, m, groups, quiet, total, lede);
  return shell('st2', `${topRow('issues', step)}
    <h1 class="hero" id="st-h">Your issues</h1><p class="lede">${lede}</p>`,
    `<div class="st-say"><p class="st-alert" id="st-alert" role="alert"></p></div>
    ${total ? `<p class="st-free">${icon('bell')}<span>${v3() ? 'Free. At most one alert a day.' : 'Following is free, and you can stop any time. You get at most one alert a day, however many you follow.'}</span></p>` : ''}
    ${groups.length ? `<div class="st-tsecs" role="group" aria-label="Issues in your topics">${groups.map(p => catSection(p, m)).join('')}</div>` : ''}
    ${quiet.length ? `<ul class="st-quiets" role="list">${quiet.map(c => quietCat(c, m)).join('')}</ul>` : ''}`);
}

// ================= What was followed, still moving =================
// The issues just followed, most urgent first, each with its bills still moving (then bills followed on their own).
// "Coming up" and the finale read it. (It also fed a "Where do you stand?" screen here, removed 9/26, R-053: the
// answer changed nothing the person saw next (C-13), and the bill page asks it where it matters.)
function standIdeas() {
  const R = ranker(), w = wiz(), seen = new Set(), out = [];
  for (const id of [...(w.followedIssues || []), ...followedIssues().map(i => i.id)]) {
    if (seen.has(id)) continue; seen.add(id);
    const i = S.issueById.get(id); if (!i || !issueFollowed(i)) continue;
    const bills = issueBills(i).filter(bid => S.watch.has(bid)).map(bid => S.bills.find(b => b.id === bid) || anyBill(bid)).filter(b => b && alive(b)).sort(R.cmp);
    if (bills.length) out.push({ key: 'i:' + i.id, name: i.name, desc: i.description || '', bills });
  }
  for (const b of S.bills) if (S.direct.has(b.id) && !viaIssue(b) && alive(b)) out.push({ key: 'b:' + b.id, name: nick(b) || null, desc: blurb(b, 140), bills: [b] });
  return out;
}
const followedBills = () => standIdeas().flatMap(x => x.bills);

// ================= How it works: the story of the person's own bill (pub/lessons.js) =================
// The example (decision 6, which answers R-020). In session: the first followed issue, in the order the person picked
// categories and then screen 2's order, with a bill that has a scheduled hearing in the next 7 days; else a followed
// bill alive in its second chamber; else the most advanced followed bill. Between sessions: a 2026 law with a HIPHI
// position in the first picked category; else the next category's; else SB 2175. From a shared bill: that bill. Never
// a bill in an issue staff left out of the first visit.
let exCache = null, exKey = '';
export function exampleBill() {
  const off = isOff(), w = wiz();
  if (S.learnBill && location.hash.startsWith('#/learn/')) { const lb = anyBill(S.learnBill); if (lb) return lb; }   // a lesson opened from a bill page teaches on that bill
  if (w.via) return anyBill(w.viaId) || S.bills.find(b => b.bill_number === w.via) || null;
  const left = b => issuesOf(b).length && issuesOf(b).every(i => !shown(i));
  if (off) {
    // Last session's bills load once per visit (a person who skipped the first screens has not loaded them yet); the
    // lesson waits for them rather than drawing nothing.
    const yr = sessionInfo().recapYear; if (!(S.recapPool && S.recapPool.yr === yr)) { ensureRecapPool(yr); return null; }
    const R = ranker(), cats = [...new Set([...(w.followedCats || []), ...pickedIssues().map(c => c.topicKey), ...followedIssues().map(i => i.category)])];
    for (const k of cats) for (const i of issuesIn(k).filter(i => shown(i) && issueFollowed(i))) {
      const law = issueInfo(i, R).bills.find(b => b.stage === 'enacted' && hasPos(b)); if (law) return law; }
    const recap = (S.recapPool && S.recapPool.bills) || [];
    return recap.find(b => b.bill_number === 'SB2175') || anyBill((recap.find(b => b.stage === 'enacted' && hasPos(b)) || {}).id) || recap.find(b => b.stage === 'enacted') || null;
  }
  const R = ranker(), bills = followedBills().filter(b => !left(b));
  // The story's third page asks what people should do about a bill that needs a hearing (R-255, Nate 10/12: "lean towards
  // bills that still need a hearing"), so a followed bill still waiting for its hearing comes first, in the present tense;
  // then one with a hearing in the next 7 days, then one alive in its second chamber, then the first followed.
  const waiting = b => { try { return !!situation(b).waiting; } catch { return false; } };
  const soon = b => { const h = R.soon.get(b.id); return h && new Date(h.scheduled_at) - Date.now() < 7 * 864e5; };
  const second = b => /^second|conference/.test(b.stage || '');
  const pick = bills.find(waiting) || bills.find(soon) || bills.find(second) || bills[0];
  if (pick) return pick;
  // Nothing followed (Skip on the first screen): one HIPHI is working on, waiting for a hearing or with one ahead.
  const pool = poolBills().filter(b => hasPos(b) && !left(b)).sort(R.cmp);
  const strong = b => b.hiphi_position === 'strongly_support';
  return pool.find(b => strong(b) && waiting(b)) || pool.find(b => strong(b) && soon(b)) || pool.find(waiting) || pool.find(soon) || pool[0] || null;
}
// An example the page has not loaded in full (a law between sessions, a bill HIPHI works on that nobody here follows) is
// fetched once with its hearings, then the lessons redraw with its real hearing instead of a made-up one.
S.exLoading ??= new Set();
// Between sessions the example is a law whose hearings are months old, older than the public hearings view keeps (30
// days), so its whole history comes from public_bill_hearings (migration 070), once, merged into what is loaded.
S.histLoading ??= new Set();
async function fullHistory(b) {
  if (DEMO || !b || S.histLoading.has(b.id)) return;
  S.histLoading.add(b.id);
  try {
    const { data, error } = await (await supa()).rpc('public_bill_hearings', { bill: b.id }); if (error) throw error;
    const have = new Map(((S.xh || {})[b.id] || []).map(h => [h.id, h]));
    for (const r of data || []) {
      have.set(r.id, { ...have.get(r.id), id: r.id, bill_id: r.bill_id, bill_number: b.bill_number, committee: r.committee, scheduled_at: r.scheduled_at,
        room: r.room, status: r.status, testimony_deadline: r.testimony_deadline, notice_posted_at: r.notice_posted_at });
      if (r.outcome) S.outcomes[r.id] = { hearing_id: r.id, bill_id: r.bill_id, committee: r.committee, scheduled_at: r.scheduled_at, outcome: r.outcome };
    }
    S.xh[b.id] = [...have.values()];
    exKey = ''; app.render();
  } catch (e) { console.error(e); }   // the lesson keeps its labelled example hearing
}
function example() {
  const w = wiz(), b = exampleBill(), full = !!b && (S.bills.some(x => x.id === b.id) || !!(S.xh || {})[b.id]);
  // Between sessions the example is already on the page (last session's bills) and only its hearings are missing:
  // one load, the full history. Two loads raced, and the 30-day one emptied what the full one had filled.
  if (b && isOff()) fullHistory(b);
  else if (b && !full && !S.exLoading.has(b.id)) { S.exLoading.add(b.id); ensureBill(b.bill_number, b.session_year).then(() => { exKey = ''; app.render(); }).catch(() => {}); }
  // A lesson opened from a bill page says it is that bill's story.
  const via = S.learnBill && location.hash.startsWith('#/learn/') && b && b.id === S.learnBill ? 'bill' : w.via ? (viaFollowed() ? 'followed' : 'link') : '';
  const key = `${isOff()}|${via}|${b ? b.id : ''}|${full}|${[...S.watch].length}|${S.bills.length}|${(S.recapPool || {}).yr || ''}`;
  if (!lessonsAsk()) return null;   // the lessons are still on their way: the step draws a skeleton and comes back
  if (key !== exKey) { exKey = key; exCache = lessons().exampleFrom(b, { off: isOff(), via }); }
  return exCache;
}
// ================= The short version's one page: why your voice matters (R-067 #11) =================
// Nate's words, 9/28 (option B of three: written for someone who has never written to a lawmaker, so it answers "I
// don't know enough" rather than explaining the Capitol; the lessons below do that). Three short points, the person's
// own bill when there is one, and the drawn story one tap away for anyone who wants it (R-062). The lede says others
// write in and theirs joins them, not that lawmakers hear from "far fewer people than you'd think": telling people few
// others act makes not acting sound normal, and messages saying many take part do better (R-171, R-164's research).
// ================= Version 2's teaching: the road, one screen (R-357 part 4; Nate 1 Nov 2026) =================
// Nate, 30 Oct: draft A on one screen; 31 Oct: two text screens; 1 Nov: "they don't work", he missed version 1's bill road, where people
// choose and SEE what speaking up or silence does. Now ONE screen between Your issues and the profile ask, the step the private counts
// know as 'voice' (no migration): the road stays put and only the words change (pub/v2/road.js teachHTML, teachStart), in two stops, each
// a full choice. Email the chair / Do nothing, then Send testimony / Do nothing; "Do nothing" greys the road ahead and leaves one button
// that plays the other outcome. His goals: people come away knowing "bills stall without people" and "I can do this", the email to the
// chair first, then testimony. The bill is a bill HIPHI supports (so "speak up for it" is true to the person's side): the person's own
// followed bill while it is in session and at or before its hearing, else an example, which the words say it is.
const SUPPORTS = new Set(['strongly_support', 'support', 'support_amend']);
const supported = b => !!b && SUPPORTS.has(b.hiphi_position);
let roadCache = null, roadKey = '';
// { b, issue: the issue it is about (followed first), mine: that issue is one the person follows, example: it is only an example }, or null
// while last session's bills are on their way, or { none: true } when HIPHI supports no bill at all (the road is then drawn with no number).
function roadPick() {
  const off = isOff(), R = ranker(), w = wiz(), yr = sessionInfo().recapYear;
  const issueOf = b => { const is = issuesOf(b).filter(i => shown(i)), f = is.find(issueFollowed); return f ? { issue: f, mine: true } : is[0] ? { issue: is[0], mine: false } : { issue: null, mine: false }; };
  // 1. the person's own bill (followed, in session, supported), only while it is at or before its hearing: the real road, in the present tense
  if (!off && !w.via) {
    const mine = followedBills().filter(b => supported(b) && alive(b)).sort(R.cmp);
    for (const b of mine) { const E = lessons().exampleFrom(b, { off: false, via: '' }), m = E && lessons().roadMoment(E); if (m === 'chair' || m === 'testimony') return { b, ...issueOf(b), example: false, hypo: m === 'testimony' }; }
  }
  // 2. an example HIPHI supports: from the issues they follow (in the order they picked), then any
  if (off && !(S.recapPool && S.recapPool.yr === yr)) { ensureRecapPool(yr); return S.recapFailed === yr ? { none: true } : null; }
  const cats = [...new Set([...(w.followedCats || []), ...pickedIssues().map(c => c.topicKey), ...followedIssues().map(i => i.category)])];
  for (const k of cats) for (const i of issuesIn(k).filter(i => shown(i) && issueFollowed(i))) {
    const b = issueInfo(i, R).bills.filter(supported).sort(R.cmp)[0]; if (b) return { b, issue: i, mine: true, example: true, hypo: true };
  }
  const any = [...poolBills(), ...((S.recapPool && S.recapPool.bills) || [])].filter(supported).sort(R.cmp)[0];
  return any ? { b: any, ...issueOf(any), mine: issueOf(any).mine, example: true, hypo: true } : { none: true };
}
// A bill to stand on the drawing when HIPHI supports none yet: the road with no number. exampleFrom needs a bill, so a bare one stands in.
const NOBILL = { id: 'road-none', bill_number: 'HB 0', hiphi_position: 'support', stage: 'first', chamber: 'H', referrals: [], session_year: 0 };
function roadState() {
  if (!lessonsAsk()) return null;
  const pk = roadPick(); if (!pk) return null;
  const key = `${isOff()}|${pk.b ? pk.b.id : 'none'}|${pk.issue ? pk.issue.id : ''}|${pk.mine}|${pk.example}|${S.bills.length}|${(S.recapPool || {}).yr || ''}`;
  if (key === roadKey && roadCache) return roadCache;
  let E = null;
  if (pk.b) { E = lessons().exampleFrom(pk.b, { off: isOff(), via: '' }); if (E && pk.example) E.id = 'road:' + E.id; }
  const none = !pk.b;
  // An example bill always plays at its first side's committees; the person's own bill, wherever it really stands.
  roadKey = key; roadCache = { pk, E: E || null, none };
  return roadCache;
}
// What the teaching (pub/v2/road.js) is told: the bill, and whether it is an example, whose issue, and the committee stop it plays at.
// An example always plays at its first side's committees; the person's own bill at the stop it really stands at.
function roadArgs(r) {
  const E = r.E || lessons().exampleFrom(NOBILL, { off: isOff(), via: '' }), pk = r.pk;
  return { E, o: { soft: !!pk.hypo || r.none, example: !!pk.example, issue: pk.issue || null, mine: !!pk.mine, at: pk.example || r.none ? 2 : lessons().roadAt(E), none: r.none } };
}
// Look 4's frame of a road page (R-412, mockups R1 to R5; numbers in docs/requests/R-412/R2-Road.dc.html): a 436px ocean hero holding the back button, the count, the headline and the
// PICTURE SLOT (390 x 292.5, top 94, between the ridge's two layers; v2/road.js fills it), then the words, then the foot: Next (hidden until a choice on pages 3 and 4, its room kept) and "Skip this part".
const tt = t;   // stepAlerts has a local named t
const l4Back = step => `<button type="button" class="l4-round l4s-back" data-stback="${step}" aria-label="${t('Back')}">${icon('arrow-left', { size: 24 })}</button>`;
const l4Foot = (next, skip) => `<div class="l4s-foot"><div class="l4s-nextslot">${next}</div>${skip}</div>`;
function stepRoadL4(step, head, pic, main) {
  const m = head.match(/^([\s\S]*?)(<h1[\s\S]*<\/h1>)$/) || ['', '', head];
  return `<div class="st l4s l4s-road st-lesson st-roadpage"><header class="l4s-rhero">${l4Leaf()}${l4Ridge('far')}<div class="l4s-slot">${pic}</div>
    <div class="l4s-rtop">${l4Back(step)}<div class="l4s-rmeta">${m[1]}</div></div>${m[2]}${l4Ridge('near')}</header>
    <div class="l4s-words">${main}</div>
    ${l4Foot(`<button type="button" class="l4-main" data-stnext="1" hidden>${t('Next')}</button>`, `<button type="button" class="l4-quiet" data-stskip="1">${t(skipWord())}</button>`)}</div>`;
}
// Look 4 has no "Your issues" page: Next on the welcome follows what version 2's page ticks (the two most active issues under each picked topic).
export async function followDefaults() {
  for (let i = 0; i < 24; i++) {
    const m = model2();
    if (m.loading) { await new Promise(r => setTimeout(r, 250)); continue; }
    if (m.none || m.err || !m.picks) return false;
    await commitIssues(m); return true;
  }
  return false;
}
// Look 4 (R-412): each road page has its own address, #/start/3 for page 1 and #/start/3/2 to /4 for the others, so the browser's Back and
// Forward step a page at a time and a page keeps its choice. Nothing else reads the third part (parseRoute passes it by).
const roadWant = () => +(/^#\/start\/\d+\/(\d)/.exec(location.hash) || [])[1] || (S.stBack ? 4 : 1);
function stepRoad(step) {
  const r = roadState(), top = topRow('voice', step);
  if (!r) return skel(step, 'Finding a bill to show you');
  const { E, o } = roadArgs(r), { head, pic, main } = lessons().teachHTML(E, o, l4() ? roadWant() : 0);
  if (l4()) return stepRoadL4(step, head, pic, main);   // the h1 is the page's title: the teaching changes it as the pages go
  return shell('st-lesson st-roadpage', `${top}${head}${pic}`, main);
}
function stepVoice(step) {
  if (v2() || v3()) return stepRoad(step);
  // No example bill is named on this page (R-203: a bill's title under the three points read as clutter, and nobody could
  // tell what it was for). The story link below still needs the bill the lesson would teach, so only its id is taken.
  const off = isOff(), b = exampleBill();
  const pts = [
    ['mail', 'They read what you send', 'Before a committee votes on a bill, its members read the notes people send.'],
    ['message-circle', 'You don’t need to be an expert', 'Say who you are and why it matters to you. That’s enough.'],
    // R-099: the version that ends on Home says how, not only when.
    endHome() ? ['notebook-pen', 'We help you do it', `When ${off ? 'the session opens and ' : ''}a bill on your issues has a hearing, your home page shows what to do by when, and we walk you through it.`]
      : ['bell', 'We tell you when', off ? 'When the session opens and a bill on your issues has a hearing, we tell you what to do and by when.' : 'When a bill on your issues has a hearing, we tell you what to do and by when.'],
  ];
  const story = `<a href="#/learn/story${b ? '/' + esc(b.id) : ''}">See how a bill becomes law</a>`;
  return shell('st1 st-voicepage', `${topRow('voice', step)}${mahaloBand()}${artFor('voice')}
    <h1 class="hero" id="st-h">Your voice counts here</h1>
    <p class="lede">People all over Hawaiʻi write to lawmakers every session. Your note joins theirs, and a friend’s can too.</p>`,
    `<ol class="st-voice" role="list">${pts.map(([ic, h, p]) => `<li><span class="st-vic">${icon(ic)}</span><div><b>${esc(h)}</b><span>${esc(p)}</span></div></li>`).join('')}</ol>
    <p class="small muted st-voicelearn">Want the details? ${story}, about a minute.</p>`);
}

// ================= A lesson on its own, in the moment (#/learn/<lesson>[/<bill id>]; R-067 #11) =================
// A lesson opened from where it helps: "What a hearing is" beside a hearing, "The session" under a bill's steps, the
// three older lessons from Help, and the full first visit's story (#/learn/story, R-062) from the short version's page.
// Next walks the lesson; at the end, Done goes back where the person came from.
export function stepLearn(route) {
  S.learnBill = route.bill || '';
  const name = learnName(route), E = example();
  if (!E && lessonFailed()) return lessonErr(`<div class="steps st-steps">${btn('Back', { kind: 'text', icon: 'arrow-left', cls: 'st-back', attrs: { 'data-stlearnback': '1' } })}</div>`);
  if (!E) return skel(1, 'Finding a bill to show you');
  const L = lessons().lessonHTML(name, E);
  return shell('st-lesson st-learn', `<div class="steps st-steps">${btn('Back', { kind: 'text', icon: 'arrow-left', cls: 'st-back', attrs: { 'data-stlearnback': '1' } })}</div>${L.intro}`, L.main);
}

// Last session's bills, which the lesson's bill comes from between sessions, did not load (core.js ensureRecapPool).
const lessonFailed = () => isOff() && S.recapFailed === sessionInfo().recapYear;
export const learnFailed = () => !example() && lessonFailed();
// The first visit's one lesson: the flow calls the screen 'bill' (the recorded step name), the lesson is the story.
function stepLesson(step) {
  const E = example();
  if (!E && lessonFailed()) return lessonErr(topRow('bill', step));
  if (!E) return skel(step, 'Finding a bill to show you');   // last session's bills are still on their way
  const L = lessons().lessonHTML('story', E);
  return shell('st-lesson', `${topRow('bill', step)}${mahaloBand()}${L.intro}`, L.main);
}

// ================= Stay connected, 1: who speaks for you, by street address =================
// A street address only (Nate, 9/21: a town is not enough to find a legislator). The debounced address search is its
// own module (addresspicker.js) so this screen runs an independent instance. The address is used to find the districts
// and is never saved, and staff never see it (CLAUDE.md rule 3).
const APstart = createAddressPicker();
S.stAddr ??= { q: '', pick: null, finding: false, err: '' };
const roleWord = r => r === 'chair' ? 'chairs' : r === 'vice_chair' ? 'is vice chair of' : 'sits on';
// Why these two people matter to the example bill: their committee seats against its referrals.
function connection(E, legs) {
  if (!E || !(E.path || []).length) return 'They vote on your bills when they reach the House and Senate floors, and they listen closest to the people they represent.';
  const hearing = new Set((E.hear && !E.hear.example && !E.hear.past ? E.hear.codes : []) || []);
  // The note names the bill (Nate 9/29: with one legislator it said "hears it" and nobody knew which bill). With two, the
  // bill is named once up front ("Both have a hand in ..."), so each clause can say "it".
  const label = E.hasNick ? `${E.name} (${E.num})` : E.num;
  const parts = legs.map(l => {
    const seats = S.committeeMembers.filter(m => m.legislator_id === l.id && E.path.includes(m.committee))
      .sort((a, b) => ({ chair: 0, vice_chair: 1, member: 2 }[a.role] ?? 3) - ({ chair: 0, vice_chair: 1, member: 2 }[b.role] ?? 3));
    const s = seats[0]; if (!s) return null;
    const ch = l.chamber === 'S' ? 'Senate' : 'House', now = hearing.has(s.committee);
    const crossed = E.now >= 3 && ch === E.start;   // the first side's committees are behind it once it has crossed
    const it = '\u0000';   // filled in below: the bill's name for one legislator, "it" after "Both have a hand in"
    const what = now ? `one of the committees hearing ${it}${E.hear?.day ? ` on ${E.hear.day}` : ''}` : crossed || E.off ? `a ${ch} committee that ${E.off ? 'passed' : 'already passed'} ${it}` : `a ${ch} committee that hears ${it}`;
    return `${legTitle(l)} ${l.last || l.name.split(' ').slice(-1)[0]} ${roleWord(s.role)} ${what}`;
  });
  const said = parts.filter(Boolean);
  if (!said.length) return 'They vote on your bills when they reach the House and Senate floors, and they listen closest to the people they represent.';
  return said.length === 2 ? `Both have a hand in ${label}: ${said[0].replace('\u0000', 'it')}, and ${said[1].replace('\u0000', 'it')}.` : `${said[0].replace('\u0000', label)}.`;
}
// An address that looks complete can be looked up as typed, as in the full legislator finder: the suggestions come from
// our own address list, which a new street or a slow connection can leave empty (Enter does the same).
const typed = (q, results) => q.length >= 5 && /^\d/.test(q) && !results.some(r => r.exact);
const lastName = l => { const s = String(l.sort_name || '').split(',')[0].trim(); return s || String(l.name || '').split(' ').slice(-1)[0]; };
// The error and the address suggestions under the box. Typing repaints only this (R-040): redrawing the whole screen
// on every letter replaced the box itself, which on a phone threw the cursor to the end and broke the keyboard's own
// word suggestions mid-word.
function addrSugsHTML() {
  const A = S.stAddr, q = A.q.trim(), results = APstart.results(q);
  return `${A.err ? `<p class="st-info-small">${icon('info')}<span>${esc(A.err)}</span></p>` : ''}
    ${results.length || typed(q, results) ? `<div class="st-sugs" role="group" aria-label="Addresses">${results.map((r, i) => `<button type="button" class="st-sug" data-staddrpick="${i}">${icon('map-pin')}<span>${esc(r.label)}</span></button>`).join('')}
      ${typed(q, results) ? `<button type="button" class="st-sug" data-staddrtyped="1">${icon('search')}<span>Look up “${esc(q)}” as typed</span></button>` : ''}</div>` : ''}`;
}
function stepYou(step) {
  const A = S.stAddr, E = example();
  let body;
  if (A.pick) {
    const legs = A.pick.ids.map(id => S.legislators.find(l => l.id === id)).filter(Boolean).map(l => ({ ...l, last: lastName(l) }))
      .sort((a, b) => (a.chamber === 'H' ? 0 : 1) - (b.chamber === 'H' ? 0 : 1));
    const legCard = l => `<li class="st-leg">${legPhoto(l, 'st-legpic')}<span class="st-tbody"><b>${esc(legTitle(l))} ${esc(l.name)}</b><span>Your ${l.chamber === 'S' ? 'senator' : 'representative'} · District ${esc(String(l.district))}</span></span></li>`;
    body = `<p class="st-addrline">${icon('map-pin')}<span>${esc(A.pick.label || A.q)}</span></p>
      <ul class="st-legs" id="st-legs" role="list">${legs.map(legCard).join('')}</ul>
      <p class="st-connect">${icon('sparkles')}<span>${E ? esc(connection(E, legs)) : ''}</span></p>
      ${btn('Use a different address', { kind: 'text', attrs: { 'data-staddrclear': '1' } })}`;
  } else if (A.finding) {
    body = `<p class="st-info-small" role="status">${icon('loader-circle', { cls: 'pp-spin' })}<span>Finding your districts…</span></p>`;
  } else {
    body = `<div class="field"><label for="st-addr">Your street address</label>
        <input id="st-addr" type="text" autocomplete="street-address" placeholder="Start typing, like 45-600 Keaahala Rd" value="${esc(A.q)}" data-staddr="1">
        <span class="help">We use it only to find your districts. It isn’t saved.</span></div>
      <div id="st-addrsugs">${addrSugsHTML()}</div>`;
  }
  return shell('st1 st-you', `${topRow('you', step)}${artFor('you')}
    <h1 class="hero" id="st-h">Who speaks for you</h1>
    <p class="lede">One senator and one representative speak for where you live, and they listen closest to you.</p>`,
    `<div class="st-legwrap" id="st-youstage">${body}</div>`);
}

// ================= Your issues, 3: alerts on them (R-146) =================
// Nate 10/4: "Let's move the "sign up for alerts" option to right after selecting issues, also include a phone number
// option which should be more prominent." The visit's one ask is here now, right after the issues are followed and
// before the "Mahalo!" that celebrates them (his pick), so the "Mahalo!" celebrates both: a mobile number first, email as
// a link under it (pub/alerts.js, the same box as Home's and More's). Skip, or either kind given, turns this screen into
// the "Mahalo!" page (stepThanks), which Back from the next screen finds again, with a way to change what was given. It
// used to sit on "Coming up on your
// issues", after the story and the address, where most people never reached it.
function stepAlerts(step) {
  const off = isOff(), n = followedIssues().length, t = textSaved(), sent = mailSent();
  if (!l4() && !S.alertEdit && (S.stThanks || t || sent)) return stepThanks(step);   // look 4 never draws the old "Mahalo!" page: a number or email already given is passed over (start.js redirectFor) and the road ends on the celebration
  // "your 2&nbsp;issues": the heading never breaks with "issues" alone on its line (the review, A-19).
  const what = n ? (n === 1 ? 'your issue' : `your ${n}&nbsp;issues`) : 'your bills';
  // "Save your profile" (R-184): the same box, named for what a number or an email makes; "Get alerts on your issues" is
  // the test 'save''s second version. Met here only while the box shows.
  const prof = profileAsk(); if (!replayOn()) abSeen('save');
  const body = `<form class="card st-form st-askcard st-alertform" id="st-aform" novalidate>${codeStep('st-a') ? '' : nameField('st-a')}${alertFields('st-a')}</form>`;
  // The lede says what a hearing is: the story that teaches it comes after this screen, so the promise of hearing alerts
  // has to make sense on its own (the review, 10/4). In the profile ask (R-188) the code step says what the code does for
  // the ask that was made (save the profile; the field and the line under it already say "6-digit" and "texted").
  const lede = codeStep('st-a') ? (prof ? 'Type the code to save your profile.' : 'Type the 6-digit code from the text to turn on alerts.')
    // No line under "Save your profile" (R-265, Nate 12 Oct: "the absolute minimum"): the box's one line says what comes.
    : v2() ? 'When a bill on your issues reaches one of these two moments, we’ll tell you what to do and by when. A few sentences in your own words is enough.'   // version 2 (R-357): the teaching's last page
    : prof ? ''
    : `${off ? 'Their new bills start in January. ' : ''}At a hearing, lawmakers hear from the public. Hearings are set only about two days ahead.`;
  // Version 2 (R-357): this is the teaching's fifth page: the same road with the bill at its stop, the flower opening, then the ask (pub/v2/road.js planPic)
  const plan = v2() && !codeStep('st-a') ? roadState() : null, pa = plan ? roadArgs(plan) : null;
  if (l4() && !wiz().via) {
    const b = alertButton('st-a'), code = codeStep('st-a');
    const send = v2() && !code ? { label: 'Tell me when', skip: 'Not now' } : { label: b.label, skip: skipWord() };
    return `<div class="st l4s l4s-last st4 st-alertspage st-planpage st-lesson"><header class="l4s-rhero l4s-lasthero${pa ? '' : ' l4s-nopic'}">${l4Leaf()}${l4Ridge('far')}<div class="l4s-slot">${pa ? lessons().planPic(pa.E, pa.o) : ''}</div>
      <div class="l4s-rtop">${l4Back(step)}</div>${l4Ridge('near')}</header>
      <div class="l4s-words"><h1 class="l4s-h1" id="st-h">${code ? 'Check your texts' : pa ? 'That’s where you come in' : prof ? PROFILE_H : `Get alerts on ${what}`}</h1>
      ${lede ? `<p class="l4s-lede">${lede}</p>` : ''}${body}</div>
      <div class="l4s-foot l4s-follow"><button type="submit" form="st-aform" id="st-send" class="l4-main">${b.icon ? icon(b.icon) : ''}<span>${tt(send.label)}</span></button>
      <button type="button" class="l4-quiet" data-stskip="1">${tt(send.skip)}</button></div></div>`;
  }
  return shell(`st4 st-alertspage${pa ? ' st-planpage' : ''}`, `${topRow('alerts', step)}${pa ? lessons().planPic(pa.E, pa.o) : artFor('alerts')}
    <h1 class="hero" id="st-h">${codeStep('st-a') ? 'Check your texts' : pa ? 'That’s where you come in' : prof ? PROFILE_H : `Get alerts on ${what}`}</h1>
    ${lede ? `<p class="lede">${lede}</p>` : ''}`,
    body);
}
// The first success: the "Mahalo!" page (C-7). It celebrates the issues just followed and, when one was given, how we'll
// reach them. It was a moment over the next screen that left on its own in 1.5 s (R-140, 10/10); Nate 11 Oct: "too
// quick. Maybe it should be a permanent page that a user hits next on." So it is this step's own answer now: a yes, a code
// or Skip turns the alerts screen into it (same address, so Back from the next screen finds it), and it stays until Next,
// whose words name the next part (C-6).
// Nate 17 Oct (R-298): the page had become "a cold page with way too much text", and the moment before it had been "a very
// warm animation". So the moment's flower is back at the moment's size, in the middle, opening slowly with a few petals
// drifting off it (fx.js drift), and the words are two lines and one small "Texts go to ... · Change". Signing in with the
// number, Reply STOP (the first text says it), the bill count and the sandbox note left the page (the sandbox band says
// it), and so did "Take me to Home" (his pick, reversing W1-3 on this page: Next is the one way on).
// A shared bill's visit has no "Mahalo!" (its follow got a small burst on "Follow this issue?"), so it goes straight on.
function thanksWords(r) {
  const off = isOff(), n = followedIssues().length;
  const first = firstName();
  const phone = r?.kind === 'phone', confirmed = phone && !!(r.confirmed || textSaved()?.confirmed);
  // The second line is how we'll reach them, said honestly (B-7): a number not yet confirmed, and an email whose link is
  // not yet tapped, are not "on" (D1-4's "Almost set"); out of session nothing comes until January.
  const how = confirmed ? `We’ll text you when they need you${off ? ', starting in January' : ''}.`
    : phone ? confirmWords('you')
    // Not "tap it now": leaving for the inbox would cut the visit short (R-098).
    : r?.kind === 'email' ? 'When you finish here, tap the link we emailed you to turn on alerts.'
    // After Skip, what following gives them, so the page does not end on one line (the critic, R-298).
    : off ? 'Their bills start in January.' : 'You’ll find them on your Home page.';
  // R-306: the cover and its band never point to Home before the visit ends (it read as a goodbye); they keep only the
  // words for how we'll reach them. The old page (?demo=1&mahalo=old) keeps all of its words.
  const ahead = coverOn() ? (r?.kind === 'phone' || r?.kind === 'email' ? how : '') : how;
  // R-306 e's words (Nate 18 Oct: "Let's go with "we'll watch these with you, Leilani""): not a thank-you, which closes an
  // exchange and read as the end; the visit's own end keeps "Mahalo for joining in". One issue: "this one".
  const them = n === 1 ? 'this one' : 'these';
  const title = coverOn() ? (first ? `We’ll watch ${them} with\u00a0you, ${first}.` : `We’ll watch ${them} with\u00a0you.`)   // "you" never alone on a line
    : first ? `Mahalo, ${first}!` : 'Mahalo!';
  return { title, sub: `You’re following ${n ? plural(n, 'issue') : 'your picks'}.`, how: ahead,
    next: n === 1 ? 'Next, see what could happen to it.' : 'Next, see what could happen to one of them.',
    // Its button names what comes next (C-6, C-7): right after a sign-up, a plain "Continue" read as the end of the visit.
    // The next part's name is in title case, as a name (Nate 10/6, R-186); both versions of the test 'fv' alike.
    // It names the next part as the strip and the page do, "A bill’s story" (C-15, R-249; it said "How a Bill Becomes Law").
    go: v2() ? GO_HELP : armOf('fv') === 'short' ? 'Next: Why Your Voice Matters' : 'Next: A Bill’s Story',   // version 2 ends here: the button is the visit's last (R-357 part 4)
    given: !!(r && (r.kind === 'phone' || r.kind === 'email')) };
}
// What was given: this visit's answer if it was a number or an email, else what the page already holds (Back, a reload).
function thanksGiven() {
  const r = S.stThanks, t = textSaved(), sent = mailSent();
  if (r && (r.kind === 'phone' || r.kind === 'email')) return r;
  return t ? { kind: 'phone', phone: t.phone, confirmed: !!t.confirmed, demo: DEMO } : sent ? { kind: 'email', email: sent, demo: DEMO } : null;
}
function stepThanks(step) {
  const r = thanksGiven(), W = thanksWords(r);
  // One small line for what was given, with Change (it opens the same box again, data-stalchange).
  const where = r ? `<p class="st-mhwhere">${r.kind === 'phone' ? 'Texts go to' : 'Sent to'} <span class="${r.kind === 'phone' ? 'al-nowrap' : 'al-break'}">${esc(r.kind === 'phone' ? fmtPhone(r.phone) : r.email)}</span>
      <span aria-hidden="true">·</span> ${btn('Change', { kind: 'text', sm: true, attrs: { 'data-stalchange': '1', 'aria-label': r.kind === 'phone' ? 'Change number' : 'Change email' } })}</p>` : '';
  // The flower opens once, as the page arrives; a redraw of the same page (Back, a hearing landing) shows it open.
  const fresh = !S.stThanksSeen; S.stThanksSeen = true;
  return shell(`st4 st-alertspage st-thanks st-mahalo${fresh ? ' st-thanksnew' : ''}`, `${topRow('alerts', step)}
    <div class="st-mhflower">${bloom()}${fresh ? drift() : ''}</div>
    <h1 class="hero st-thtitle" id="st-h" tabindex="-1">${esc(W.title)}</h1>
    <p class="st-thsub">${esc(W.sub)}${W.how ? `<br><span class="st-mhhow">${esc(W.how)}</span>` : ''}</p>${where}`,
    '');
}
// R-306 e (everyone's since Nate's yes, 18 Oct): the whole window is the celebration (the bar, the header and the sandbox band too: Nate saw d's card leave the
// page showing around it), the flower opening with petals drifting off it; then, after 1.8 s or at a tap or a key, it folds
// up into the band at the top of the story: the warm ground shrinks to the band's box, the flower flies to its place
// in it, the words fade, and the band's own words rise as it lands (0.65 s, then a 0.18 s cross-fade). Under Reduce Motion there is no cover:
// the story opens with the band. `go` moves the flow on; it runs under the cover.
const COVER_MS = 1800, FOLD_MS = 650;   // the flower opens from 0.3 s to about 1.2 s and the words have risen by 1.25 s
// Version 2's end (R-357 part 4): Home comes next and has no band to fold into, so the cover is the visit's last page and holds still with
// the first visit's last button, "See How I Can Help" (GO_HELP: every version ends on it, Nate 10/6, R-190), until it is pressed (Enter or
// Space on it too). A button that vanishes on a timer is a control that does not look like what it does (A-12), so the visit is 9 taps (8 before the teaching became two screens).
// COVER_END_MS is the one-line switch to the other way, which Nate may choose at his check: a number of milliseconds after which the
// cover moves on by itself (2800 is the length that was tried: the button rises at 0.95 s and is there to be read); 0 holds for the button.
const COVER_END_MS = 0;
function coverEnd(go) {
  S.stBand = false; S.stBandSeen = true;
  const W = thanksWords(thanksGiven());
  document.getElementById('st-cover')?.remove();
  const el = document.createElement('div'); el.id = 'st-cover'; el.className = `st-cover st-cvend${l4() ? ' st-cvl4' : ''}`;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'st-cvh'); el.setAttribute('aria-describedby', 'st-cvs');
  const art = fxOn('follow') ? rooster('small-win', { size: 168, cls: 'st-cvro', delay: 420 }) : bloom();
  el.innerHTML = `<div class="st-cvin"><div class="st-cvflower">${art}${drift()}</div>
    <p class="st-cvtitle" id="st-cvh">${esc(W.title)}</p><p class="st-cvsub" id="st-cvs">${esc(W.sub)}</p>${btn(GO_HELP, { kind: 'primary', iconEnd: 'arrow-right', cls: l4() ? 'st-cvgo l4-main' : 'st-cvgo' })}${l4() ? `<button type="button" class="l4-quiet st-cvover">${t('Start over')}</button>` : ''}</div>`;
  document.body.appendChild(el);
  // The page under it is out of reach (taps, keys and screen readers) until it leaves: Enter on a button that is still focused under
  // the cover would press it again. Focus is on the cover's button, and Tab stays there.
  const page = document.getElementById('app'), go1 = el.querySelector('.st-cvgo');
  if (page) page.inert = true;
  go1.focus({ preventScroll: true });
  const onKey = e => { if (e.key === 'Tab') { e.preventDefault(); go1.focus({ preventScroll: true }); } };
  document.addEventListener('keydown', onKey, true);
  let left = false, timer = 0;
  // Look 4 (R-418): Back (the phone's, or the browser's) while the celebration shows takes it away and leaves the road's last page, as it was
  // (its number and answer are saved already); without this the page under would change behind a cover that says the visit is over.
  const onPop = () => { if (left) return; left = true; clearTimeout(timer); window.removeEventListener('popstate', onPop);
    document.removeEventListener('keydown', onKey, true); if (page) page.inert = false; el.remove(); };
  if (l4()) window.addEventListener('popstate', onPop);
  // Pressed: the flow moves on now, so Home is drawn (and does its own arriving: its tips, its greeting) where it can be seen, and the
  // cover fades off it once it is up (at most 4 s: a slow phone still gets Home, and the button says it is working).
  const leave = async () => {
    if (left) return; left = true; clearTimeout(timer); window.removeEventListener('popstate', onPop);
    go1.setAttribute('aria-busy', 'true');
    try {
      go();
      for (const t0 = Date.now(); document.body.dataset.screen === 'start' && Date.now() - t0 < 4000;) await new Promise(r => setTimeout(r, 50));
      await new Promise(r => setTimeout(r, 120));
    } finally {
      document.removeEventListener('keydown', onKey, true);
      if (page) page.inert = false;
    }
    if (reduced() || !el.animate) { el.remove(); return; }
    el.classList.add('st-cvout'); setTimeout(() => el.remove(), 240);
  };
  go1.addEventListener('click', leave);
  // Look 4 (R-418): "Start over" takes the cover away and plays the first visit again from the welcome (start.js replayFromEnd); what they follow stays.
  el.querySelector('.st-cvover')?.addEventListener('click', () => { if (left) return; left = true; clearTimeout(timer); window.removeEventListener('popstate', onPop);
    document.removeEventListener('keydown', onKey, true); if (page) page.inert = false; el.remove(); replayFromEnd(); });
  if (COVER_END_MS) timer = setTimeout(leave, COVER_END_MS);
}
// Look 4's replay (R-418): someone whose alerts are already on has nothing to ask on page 5, so the road goes from page 4 straight to the celebration.
export function replayCover(step) { coverAndFold(() => goStep(step, step + 1, { quiet: true }), { end: true }); }
function coverAndFold(go, { end = false } = {}) {
  if (end) { coverEnd(go); return; }
  S.stBand = true; S.stBandSeen = true;
  if (reduced()) { go(); return; }
  const W = thanksWords(thanksGiven());
  document.getElementById('st-cover')?.remove();
  const el = document.createElement('div'); el.id = 'st-cover'; el.className = 'st-cover';
  // R-308 on trial (?demo=1&fx=follow): the rooster in the flower's place, bobbing once as the flower would open (from
  // 0.3 s, after the story is drawn under the cover), then flown into the band like the flower.
  const art = fxOn('follow') ? rooster('small-win', { size: 168, cls: 'st-cvro', delay: 420 }) : bloom();
  el.innerHTML = `<div class="st-cvin" role="status" aria-live="polite"><div class="st-cvflower">${art}${drift()}</div>
    <p class="st-cvtitle">${esc(W.title)}</p><p class="st-cvsub">${esc(W.sub)}</p></div>`;
  document.body.appendChild(el);
  S.stBandHold = true;
  let moved = false, timeUp = false, folded = false;
  const tryFold = () => { if (moved && timeUp) fold(); };
  const early = () => { timeUp = true; tryFold(); };
  el.addEventListener('pointerdown', early);
  const onKey = e => { if (!['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) early(); };
  document.addEventListener('keydown', onKey, true);
  setTimeout(early, COVER_MS);
  // The flow moves on under the cover once it has faded in (0.16 s), without a slide, and before the flower starts to open
  // (0.3 s, fx.css): drawing the story is the heaviest moment, so it happens while nothing on the cover moves.
  setTimeout(() => { go(); window.scrollTo(0, 0); moved = true; tryFold(); }, 170);
  function fold() {
    if (folded) return; folded = true;
    document.removeEventListener('keydown', onKey, true);
    const band = document.querySelector('.st-mhband');
    // Landed: the band shows under the cover, in the same place, and the cover fades off it (0.18 s), so what differs
    // between them (the band's border, its other lines) comes in softly instead of in one frame.
    const land = () => { S.stBandHold = false; document.querySelectorAll('.st-mhband.st-mbhold').forEach(b => b.classList.replace('st-mbhold', 'st-mbland'));
      if (!el.animate || reduced()) { el.remove(); return; }
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out', fill: 'forwards' }).finished.then(() => el.remove(), () => el.remove()); };
    if (!band || !el.animate) { el.classList.add('st-cvout'); setTimeout(land, 240); return; }
    const r = band.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    const opt = { duration: FOLD_MS, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'forwards' };
    el.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: `inset(${r.top}px ${vw - r.right}px ${vh - r.bottom}px ${r.left}px round 12px)` }], opt);
    // One piece flies to where the band shows it: its centre (or, for the words, its left edge) moves there and it scales to size.
    const fly = (from, to, mid) => { if (!from || !to) return null; const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), k = b.height / a.height;
      const dx = mid ? b.left + b.width / 2 - (a.left + a.width / 2) : b.left - a.left, dy = mid ? b.top + b.height / 2 - (a.top + a.height / 2) : b.top - a.top;
      from.style.transformOrigin = mid ? 'center' : 'top left';
      return from.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${k})` }], opt); };
    // The words fade as the fold starts and the band's own rise as it lands: flown, "Mahalo!" crossed over the flower on
    // its way up (the frames, 18 Oct). Only the flower travels.
    el.querySelectorAll('.st-cvtitle, .st-cvsub').forEach(w => w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }));
    el.querySelector('.fx-drift')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    const t = fly(el.querySelector('.st-cvflower > .fx-bloom, .st-cvflower > .ro'), band.querySelector('.st-mbflower > .fx-bloom, .st-mbflower > .ro'), true);
    (t ? t.finished : new Promise(res => setTimeout(res, FOLD_MS))).then(land, land);
  }
}
// R-306: the celebration as a band on top of the next screen (the story, or the short version's one page), where the cover
// folds to. It stays until they move on in the story; Change opens the alerts box again.
function mahaloBand() {
  if (!coverOn() || !S.stBand) return '';
  const r = thanksGiven(), W = thanksWords(r);
  const fresh = !S.stBandSeen; S.stBandSeen = true;
  const change = r ? ` <span aria-hidden="true">·</span> ${btn('Change', { kind: 'text', sm: true, attrs: { 'data-stbandchange': '1', 'aria-label': r.kind === 'phone' ? 'Change number' : 'Change email' } })}` : '';
  const where = r ? `<span class="st-mbwhere">${r.kind === 'phone' ? 'Texts go to' : 'Sent to'} <span class="${r.kind === 'phone' ? 'al-nowrap' : 'al-break'}">${esc(r.kind === 'phone' ? fmtPhone(r.phone) : r.email)}</span>${change}</span>` : '';
  // R-306 e: the band waits, unseen, under the cover until the cover has folded into it (S.stBandHold).
  const art = fxOn('follow') ? rooster('small-win', { size: 52, still: true }) : bloom();   // R-308: the rooster the cover flew in, standing
  return `<div class="st-mhband${fresh ? ' st-mbnew' : ''}${S.stBandHold ? ' st-mbhold' : ''}" role="status"><span class="st-mbflower">${art}</span>
    <div class="st-mbwords"><b class="st-mbtitle">${esc(W.title)}</b><span>${esc(W.sub)}${W.how ? ` ${esc(W.how)}` : ''}</span>${where}</div></div>`;
}
export function leaveAlerts(step, r = null) {
  S.alertEdit = false; keepFirstName();
  if (!r) markAsked({ skipped: true });   // Skip on the ask: the ending does not offer "Turn on alerts" a moment later, nor does a follow reopen the sheet (C-3)
  if (wiz().via) { goStep(step, step + 1); return; }
  S.stThanks = r || { kind: 'none' }; S.stThanksSeen = false;
  // R-306: the cover goes up over this screen first, the story is drawn under it, then the cover folds into the band.
  // Look 4 (R-418, Nate 29 Nov: "put the celebration flower animation back in after the phone number sign-up screen"): the same last page as
  // today's island road, drawn in look 4's colours (coverEnd, .st-cvl4 in l4/start.css); its button is the way on to Home.
  if (coverOn()) { coverAndFold(() => goStep(step, step + 1, { quiet: true }), { end: v2() || l4() }); return; }
  // The old page (?demo=1&mahalo=old, a plan): the same address, drawn again as the "Mahalo!" page: it slides in like a new screen, and focus goes to its heading
  // (the button that had it, "Text me a code" or "Confirm", is gone).
  afterMove(swap(() => { app.render(); window.scrollTo(0, 0); }, 'fwd'), () => document.getElementById('st-h')?.focus({ preventScroll: true }));
}

// ================= Stay connected, 2: coming up on your issues =================
// What is happening this week on the issues they follow (hearings in date order, with the day testimony is due). The
// alerts ask that followed the list (Nate 9/21: ask after the value) moved to right after the issues on 10/4 (R-146,
// stepAlerts); someone who skipped it gets one quiet line here. S.stMail is the email given in this visit (mailSent).
S.stMail ??= { email: '', name: '', sent: '', demo: false };
// A date in words, its day and its time: "Wednesday, March 18 at 10:30 AM" (R-098: every date says what it is).
const whenWords = iso => `${new Date(iso).toLocaleDateString('en-US', { timeZone: HST, weekday: 'long', month: 'long', day: 'numeric' })} at ${timeWord(iso)}`;
// A committee named briefly enough for one line on a phone: "Senate Health and Commerce committees". A long name keeps
// its first part ("Health and Human Services" -> "Health"); a short one stays whole ("Ways and Means").
function briefCmte(code) {
  const cs = String(code || '').split('/').map(c => S.committees[c.trim()]).filter(Boolean);
  if (!cs.length) return 'A committee';
  const ch = cs[0].chamber === 'S' ? 'Senate' : 'House';
  const short = n => { const words = n.split(/\s+/); return words.length <= 3 ? n : n.split(/\s+(?:and|&)\s+|,\s*/)[0]; };
  return `${ch} ${andList(cs.map(c => short(c.name)))} ${cs.length > 1 ? 'committees' : 'Committee'}`;
}
function upcoming() {
  const off = isOff(), R = ranker(), out = [];
  if (off) {
    const next = sessionInfo().nextOpen;
    // The day the session opens comes first: it is the one thing coming up between sessions (R-098, 10/5).
    if (next) out.push({ kind: 'soon', title: `The ${+next.slice(0, 4)} session`, label: 'Opens',
      value: new Date(next + 'T12:00:00-10:00').toLocaleDateString('en-US', { timeZone: HST, weekday: 'long', month: 'long', day: 'numeric' }),
      line: `New bills on ${followedIssues().length ? 'the issues you follow' : 'HIPHI’s issues'} can start that week. Hearings start in late January; we’ll show them on your home page.` });
    // The session's date is said once, on its card above (R-098, 10/10): an issue's outlook can end "Watch for it when the
    // 2027 session opens January 20.", which would repeat it on every card.
    const dateSaid = next ? new Date(next + 'T12:00:00-10:00').toLocaleDateString('en-US', { timeZone: HST, month: 'long', day: 'numeric' }) : '';
    const sayOnce = t => dateSaid ? t.replace(`opens ${dateSaid}`, 'opens') : t;
    // What happened on each issue they follow (R-067: the screen promised "What happened in 2026" and showed only laws):
    // laws first, then the staff-edited outlook, three at most. Labelled as what it is, not by year (the year is in the words).
    const fol = followedIssues().filter(shown).map(i => ({ i, x: issueInfo(i, R) })).sort((p, q) => (q.x.law - p.x.law));
    for (const { i, x } of fol.slice(0, 3)) out.push({ kind: x.law ? 'ok' : 'soon', title: i.name, label: 'What happened',
      value: i.outlook ? sayOnce(i.outlook) : (x.law ? 'Became law' : 'Did not advance') });
    return out;
  }
  // One row per followed issue: its soonest hearing in the next 7 days (the card names the bill, the committee and both dates).
  const seen = new Set(), rows = [];
  for (const i of followedIssues().filter(shown)) {
    const x = issueInfo(i, R), bs = x.live.map(b => ({ b, h: R.soon.get(b.id) })).filter(y => y.h && new Date(y.h.scheduled_at) - Date.now() < 7 * 864e5)
      .sort((p, q) => p.h.scheduled_at.localeCompare(q.h.scheduled_at));
    if (!bs.length || seen.has(i.id)) continue; seen.add(i.id);
    const { b, h } = bs[0];
    rows.push({ at: h.scheduled_at, kind: 'hear', issue: i.name, b, h });
  }
  rows.sort((p, q) => p.at.localeCompare(q.at)).slice(0, 3).forEach(r => out.push(r));
  if (!out.length) {
    // Someone who came from a link and follows nothing yet was told "No hearing on your issues this week" right
    // after being shown this bill's hearing (R-067). The bill they came for leads when it has one.
    const vb = wiz().via ? exampleBill() : null;
    const vh = vb && hearingsOf(vb).find(h => h.status === 'scheduled' && new Date(h.scheduled_at) > Date.now() && new Date(h.scheduled_at) - Date.now() < 7 * 864e5);
    if (vh) out.push({ kind: 'hear', issue: '', b: vb, h: vh });
  }
  return out;
}
// One action inside the first visit, and only when it cannot wait (R-067 #12, Nate 9/27: "if there is a hearing, the
// action should be testimony"): the first row whose testimony is due within 48 hours offers the walkthrough. Everything
// else still waits for Home.
const dueSoon = it => { const d = it.h?.testimony_deadline; if (!d || !it.b) return false; const ms = new Date(d) - Date.now(); return ms > 0 && ms < 48 * 36e5 && !didKind(it.b, it.h, 'testimony'); };
// One coming-up item as a card (R-098, Nate 10/5: "not prominent and looks like it should be skipped"). The bill's name
// is in the heading face (A-19); its number and committee say which bill; each date is labelled and says its day in words
// (R-135: "Testimony due" beside an unlabelled "Fri" was read as one date). The card opens nothing (R-247, Nate 10/11): it
// was a link to the bill or issue, which left the first visit with no way back, so "See How I Can Help" and "You're all
// set!" were never seen; Home opens the same issues right after. The one button sits only on a testimony deadline that
// cannot wait, and is a clear secondary button, not a link (A-3, A-12).
function cuCard(it, k, now) {
  const hear = it.kind === 'hear', name = hear ? (nick(it.b) || spaced(it.b.bill_number)) : it.title;
  const meta = hear ? [nick(it.b) ? spaced(it.b.bill_number) : '', it.h.committee ? briefCmte(it.h.committee) : ''].filter(Boolean).join(' · ') : '';
  // Testimony first when it has one: its deadline comes before the hearing it is for.
  const dates = hear ? [...(it.h.testimony_deadline ? [['Testimony due', whenWords(it.h.testimony_deadline)]] : []), ['Hearing', whenWords(it.h.scheduled_at)]] : [[it.label, it.value]];
  const inner = `<span class="st-cu-name">${esc(name)}</span>${meta ? `<span class="st-cu-meta">${esc(meta)}</span>` : ''}${hear && it.issue && it.issue.trim().toLowerCase() !== String(name).trim().toLowerCase() ? `<span class="st-cu-meta">Your issue: ${esc(it.issue)}</span>` : ''}
    <dl class="st-cu-dates">${dates.map(([t, v]) => `<div><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${it.line ? `<span class="st-cu-meta">${esc(it.line)}</span>` : ''}`;
  const card = `<div class="st-cu-go">${inner}</div>`;
  const act = hear && it === now ? `<div class="st-cu-act">${btn(HELP_WORDS, { kind: 'secondary', full: true, icon: 'notebook-pen', attrs: { 'data-helper': it.h.id, 'data-bill': it.b.id, 'aria-label': `${HELP_WORDS} on ${name}, due soon` } })}</div>` : '';
  // A card that opens nothing is a plain note, without the raised look of a tappable card (A-12).
  return `<li class="st-cu" style="--k:${k}">${card}${act}</li>`;
}
// The one honest line where nothing is coming up, in the place the list would be (Nate 10/5): never an empty block.
const nothingCard = text => `<section class="st-nothing"><span class="st-ilead" aria-hidden="true">${icon('calendar-clock')}</span><p>${esc(text)}</p></section>`;
function nothingWords() {
  // Following nothing is the reason there is nothing here: say so, with the way out (B-8, B-3, R-249).
  if (!followedIssues().length) return 'You’re not following anything yet. Follow an issue and its hearings show up on your home page.';
  return endHome() ? 'Nothing is set on your issues this week yet. When one is, your home page shows what to do.' : 'Nothing is set on your issues this week yet. When a hearing is set, it shows up here.';
}
function stepSoon(step) {
  if (armOf('act') === 'three') { const ways = waysFor(); if (ways) return stepWays(step, ways); }
  const off = isOff(), all = upcoming(), now = off ? null : all.find(dueSoon);
  // No way to reach them yet (they skipped the alerts screen, or the email-ask test's second version, R-135): one quiet
  // line under the list, never a second ask (C-3: once a visit).
  const quiet = !S.session && !mailSent() && !textSaved();
  // The one due soonest leads, then the rest in date order (R-078).
  const items = now ? [now, ...all.filter(x => x !== now)] : all;
  const cards = items.map((it, k) => cuCard(it, k, now)).join('');
  const list = off
    // Between sessions the session's own card leads and carries the promise (R-247's review): the blue "Nothing is scheduled
    // yet" box above it outranked the plain cards and said the date twice (A-13, A-14). It stays where there is no card.
    ? cards ? `<ol class="st-soon" role="list">${cards}</ol>` : nothingCard('Nothing is scheduled yet on your issues. Hearings start in late January; we’ll show them here.')
    : cards ? `<ol class="st-soon" role="list">${cards}</ol>` : nothingCard(nothingWords());
  // Between sessions the sentence says what the history below is; in session the cards start at once (A-1).
  const lede = off ? `What happened in ${sessionInfo().recapYear}, and what comes next.` : '';
  return shell('st4 st-soonpage', `${topRow('soon', step)}
    <h1 class="hero" id="st-h">${off ? 'Your issues, this year and next' : 'Coming up on your issues'}</h1>
    ${lede ? `<p class="lede">${lede}</p>` : ''}`,
    // Nothing followed: the way back to the tiles, and no alerts line about issues nobody follows (B-3, A-14; the critic, R-249).
    `${list}${!followedIssues().length ? `<p class="st-pickagain">${btn('Pick your issues', { kind: 'text', icon: 'arrow-left', attrs: { 'data-stgo': String(stepOf('topics', off)) } })}</p>` : quiet ? quietAsk() : ''}`);
}
// ================= The test 'act', its second version: three ways to help (R-150) =================
// Nate 10/4: "We want people to act right away after signing up"; 10/5: "The last page asking for action should provide three
// bills that they followed each with a different type of action. One is write testimony, one is send an email, another is
// send to a friend"; 10/6: on "Coming up on your issues" (the page just before "You're all set!"), the fill-ins as
// recommended, no reminder for now, and tested beside today's page (pub/variant.js 'act'). Each card opens what the rest of
// the tracker already has: the testimony walkthrough, the two-minute email to the chair, asking a chair for a hearing,
// Share, the hello to their legislators, and the profile's story for an issue. The cards are the choices and all equal
// (A-3, P-5: one tap each, none singled out, Next goes on without any); a card done says so and stays put (A-16, C-7: the
// walkthroughs have their own Mahalo).
// In session: testimony on the soonest bill with testimony still open (else ask a chair for a hearing on a bill waiting for
// one), an email to the chair on a second bill with a hearing (else a hearing ask on another bill), and Send to a friend on
// a third (else their first issue). Between sessions, and in session with nothing on their issues: a hello to their two
// legislators (or finding them first, the step just before), Send to a friend, and one sentence on why it matters, kept for
// January. Following nothing (Skip): today's page.
// The hello is offered only when their legislators are already known (R-232): finding them left the first visit, so with
// none known the page has the other ways, and a hello card never sends anyone back to look them up.
const SOON_MS = 7 * 864e5;
function waysFor() {
  const iss = followedIssues().filter(shown); if (!iss.length) return null;
  const i0 = iss[0], ways = [], used = new Set(), now = Date.now(), hello = helloLegs().length ? { kind: 'hello' } : null;
  // Hearings in the next 7 days on their bills, testimony still open first; one whose written deadline has passed still
  // takes an email to the chair, the quick way to be heard (core.js openActions).
  const hear = isOff() ? [] : openActions(S.bills, S.hearings).filter(x => new Date(x.h.scheduled_at) - now < SOON_MS);
  const waits = isOff() ? [] : waitingBills(S.bills).filter(({ b, st }) => !/oppose/.test(b.hiphi_position || '') && agrees(b) !== false
    && chairContacts(st.committee).length);
  const take = (list, ok = () => true) => { const x = list.find(y => !used.has(y.b.id) && ok(y)); if (x) used.add(x.b.id); return x || null; };
  const ask = () => { const w = take(waits); return w ? { kind: 'ask', b: w.b, code: w.st.committee, st: w.st } : null; };
  if (hear.length || waits.length) {
    const t = take(hear, x => !x.late && x.h.testimony_deadline && new Date(x.h.testimony_deadline) > now);
    ways.push(t ? { kind: 'testimony', ...t } : ask());
    // Never two cards of one kind (the review): with no hearing for an email to the chair, and the first card already a
    // hearing ask, the second is the hello to their legislators, another kind of email.
    const e = take(hear, x => agrees(x.b) !== false);
    ways.push(e ? { kind: 'email', ...e } : ways[0]?.kind === 'ask' ? hello : ask());
    const sh = take(hear) || take(waits.map(w => ({ b: w.b, h: null })));
    ways.push(sh ? { kind: 'share', b: sh.b, h: sh.h } : { kind: 'shareissue', i: i0 });
    const out = ways.filter(Boolean);
    if (out.length === 3) return out;
  }
  // Between sessions, or nothing to act on this week in session.
  return [hello, { kind: 'shareissue', i: i0 }, { kind: 'story', i: iss[1] || i0 }].filter(Boolean);
}
const helloLegs = () => myLegs().filter(l => l.email);
const wayDone = w => w.kind === 'testimony' ? didKind(w.b, w.h, 'testimony') : w.kind === 'email' ? didKind(w.b, w.h, 'email')
  : w.kind === 'ask' ? askedChair(w.b, w.code) : w.kind === 'share' ? !!S.chips['way:' + w.b.id] || !!(w.h && didKind(w.b, w.h, 'share'))
  : w.kind === 'shareissue' ? !!S.chips['share:' + w.i.id] : w.kind === 'hello' ? !!introState() : w.kind === 'story' ? !!myStories()[w.i.id] : false;
// "today", "tomorrow", else the weekday: a hearing in the next 7 days needs no date.
const dayOf = iso => { const d = hstDay(iso), t = hstDay(Date.now()); return d === t ? 'today' : d === hstDay(Date.now() + 864e5) ? 'tomorrow' : new Date(iso).toLocaleDateString('en-US', { timeZone: HST, weekday: 'long' }); };
// One card's words, in three short parts (R-235, Nate 10/11: "too much to read", "unclear what to do", "looks bad"): what
// you do (a label with its time, A-18), what it is about (the bill or issue as a heading, A-19), and the one date that
// matters, if any. It was a title and one long sentence joining the name to the date, which wrapped "· 2 min" onto a line of
// its own and made each card a paragraph. Labelled dates say what they are (R-098), amber within 24 hours (A-5).
function wayWords(w) {
  const name = w.b ? nick(w.b) || spaced(w.b.bill_number) : '', soon = iso => new Date(iso) - Date.now() < 864e5;
  switch (w.kind) {
    case 'testimony': return { ic: 'notebook-pen', act: 'Write testimony', min: testimonyTime(), name,
      when: `Due ${dayOf(w.h.testimony_deadline)} at ${timeWord(w.h.testimony_deadline)}`, urgent: soon(w.h.testimony_deadline) };
    case 'email': return { ic: 'mail', act: 'Email the committee chair', min: '2 min', name, when: `Hearing ${dayOf(w.h.scheduled_at)} at ${timeWord(w.h.scheduled_at)}` };
    case 'ask': return { ic: 'mail', act: `Ask the ${chairContacts(w.code).length > 1 ? 'chairs' : 'chair'} for a hearing`, min: '2 min', name,
      when: `Needs a hearing by ${dateLong(w.st.deadline.date + 'T12:00:00-10:00')}` };
    case 'share': return { ic: 'share-2', act: 'Ask a friend to speak up', min: '1 min', name };   // one name for it (R-205 S3)
    case 'shareissue': return { ic: 'share-2', act: 'Ask a friend to follow it', min: '1 min', name: w.i.name };
    case 'hello': return { ic: 'hand-heart', act: 'Say aloha to your legislators', min: '2 min', name: helloLegs().map(l => `${legTitle(l)} ${lastOf(l)}`).join(' and ') };
    case 'story': return { ic: 'message-square-heart', act: 'Say why it matters to you', min: '1 min', name: w.i.name };
    default: return { ic: 'circle', act: '', name: '' };
  }
}
const lastOf = l => (l.sort_name || l.name || '').split(',')[0];
// "Write testimony · about 10 min the first time": the time stays with its words (the review: never alone on a line).
const actLine = (ic, t, m) => `<span class="st-way-act">${icon(ic)}<span>${esc(t)}${m ? ` <span class="st-way-min nobr">· ${esc(m)}</span>` : ''}</span></span>`;
function stepWays(step, ways) {
  // "before January" between sessions, and in session when nothing on their issues is due (the between-sessions ways).
  // No "Want alerts…?" line here (the review, R-235): it repeated an ask they had just declined, sat half under the bar on a
  // phone, and the finale's alerts row offers "Turn on alerts" a step later (X10-4).
  const off = isOff() || !ways.some(w => ['testimony', 'email', 'ask'].includes(w.kind));
  const card = (w, k) => {
    const { ic, act, min, name, when, urgent } = wayWords(w), done = wayDone(w);
    // A share that only copied the link says so, and what to do with it (the review: "Done" when nothing was sent yet).
    const how = w.kind === 'share' ? S.chips['way:' + w.b.id] : w.kind === 'shareissue' ? (S.chips['share:' + w.i.id] === true ? 'copied' : S.chips['share:' + w.i.id]) : '';
    const said = w.kind === 'story' ? 'Kept for January. Mahalo!' : how === 'copied' ? 'Copied. Paste it in a text or email.' : how === 'shared' ? 'Sent. Mahalo!' : 'Done. Mahalo!';
    if (done) return `<li style="--k:${k}"><div class="st-way done">${actLine('check', act)}<span class="st-way-name">${esc(name)}</span><span class="st-way-when">${esc(said)}</span></div></li>`;
    if (w.kind === 'story' && S.stWayStory === w.i.id) return `<li style="--k:${k}"><div class="st-way st-waystory">${actLine(ic, act)}<span class="st-way-name">${esc(w.i.name)}</span><label for="st-story">${esc(storyAsk(w.i.id))}</label>
      <textarea id="st-story" rows="3" maxlength="600" placeholder="When my kids started school…">${esc(S.stWayDraft || '')}</textarea>
      <div class="btnrow">${btn('Keep it for January', { kind: 'secondary', sm: true, icon: 'check', attrs: { 'data-stway-save': w.i.id } })}</div>
      <p class="small muted">Kept on this device and in your profile. You can change it any time.</p></div></li>`;
    return `<li style="--k:${k}"><button type="button" class="st-way" data-stway="${k}">${actLine(ic, act, min)}<span class="st-way-name">${esc(name)}</span>${when
      ? `<span class="st-way-when${urgent ? ' urgent' : ''}">${icon(urgent ? 'hourglass' : 'calendar-clock')}<span>${esc(when)}</span></span>` : ''}${icon('chevron-right', { cls: 'st-way-chev' })}</button></li>`;
  };
  S.stWays = ways;
  // What to do, said once (R-235): pick one card, and each opens a walkthrough. The bar's quiet Skip until one is done
  // says none is needed (P-5), so the lede no longer has to. Between sessions the heading already says "before January" (A-14).
  return shell('st4 st-soonpage st-wayspage', `${topRow('soon', step)}
    <h1 class="hero" id="st-h">${ways.length === 2 ? 'Two' : 'Three'} ways to help ${off ? 'before January' : 'this week'}</h1>
    <p class="lede">Pick one and we’ll walk you through it.</p>`,
    `<ul class="st-ways" role="list">${ways.map(card).join('')}</ul>`);
}
// The three ways are on the page and none is done yet (the bar's Skip, R-235). The bar is drawn before the page, so this
// asks waysFor() as stepSoon does, not the page.
const waysWaiting = () => { if (armOf('act') !== 'three') return false; const ways = waysFor(); return !!ways && !ways.some(wayDone); };
function wireWays({ step }) {
  const ways = S.stWays || [];
  document.querySelectorAll('[data-stway]').forEach(el => el.onclick = async () => {
    const w = ways[+el.dataset.stway]; if (!w) return;
    track('soon', 'answer');   // a way picked (the counts take known events only; what was done is counted as an action)
    if (w.kind === 'testimony') return app.openHelper(w.b.id, w.h.id);
    if (w.kind === 'email') return app.openMail?.({ mode: 'email', bill: w.b.id, hearing: w.h.id });
    if (w.kind === 'ask') return app.openMail?.({ mode: 'email', bill: w.b.id, code: w.code });
    if (w.kind === 'hello') return app.openMail?.({ mode: 'intro', legs: helloLegs().map(l => l.id) });
    if (w.kind === 'story') { S.stWayStory = w.i.id; app.render(); requestAnimationFrame(() => document.getElementById('st-story')?.focus()); return; }
    // Share: the bill (its hearing's message), else their first issue's page; the same helpers as the bill and issue pages.
    const A = await import('./actions.js');   // with the bill page's helpers, on first use (R-122)
    // The same sheet as every share (R-205): it picks the ask with them and marks the share itself.
    if (w.kind === 'share') { const how = await (await import('./askfriend.js')).askFriend({ b: w.b, h: w.h }); if (!how) return;
      S.chips['way:' + w.b.id] = how === 'copied' ? 'copied' : 'shared'; }
    else { const how = await A.shareIssue(w.i); if (!how) return; S.chips['share:' + w.i.id] = how === 'copied' ? true : 'shared'; }
    app.render();
  });
  const ta = document.getElementById('st-story'); if (ta) ta.oninput = () => { S.stWayDraft = ta.value; };
  document.querySelector('[data-stway-save]')?.addEventListener('click', async e => {
    const id = e.currentTarget.dataset.stwaySave, text = (S.stWayDraft || '').trim();
    if (!text) { document.getElementById('st-story')?.focus(); return; }
    try { await saveProfile({ stories: { ...myStories(), [id]: text } }); } catch (err) { console.error(err); }
    S.stWayStory = null; S.stWayDraft = ''; app.render();
  });
}
// The email-ask test's second version (R-135, variant.js 'email'): the first visit does not ask (askAlerts passes the
// alerts screen over); the first ask comes after the person's first action (pub/actions.js nudgeCard) or another day.
const quietAsk = () => `<p class="small muted st-quietask">${icon('bell')}<span>Want alerts by text or email? Add them any time from More.</span></p>`;

// ================= Stay connected, 3: you're all set (the peak; Nate 9/21: end on a high) =================
// Everything they did, each line ticking in, while petals fall once and flowers bloom under the Capitol as the sun
// comes up (the bookend to the first screen's drawing). Then what happens next. Nothing here asks for anything.
// The words come first and the celebration plays around them (X11-2, R-180): every line is in by 0.8 s and nothing moves
// after 2 s (the timings are in start.css and fx.js petals()).
// The ways done on the page before (the test 'act', R-150), for the finale's "Here's what you did today" (the review: someone
// who sent testimony there was not told so).
const waysDone = () => (S.stWays || []).filter(wayDone);
const spokeHere = () => waysDone().some(w => ['testimony', 'email', 'ask', 'hello'].includes(w.kind));
function wayRow(w) {
  const name = w.b ? nick(w.b) || spaced(w.b.bill_number) : '';
  switch (w.kind) {
    case 'testimony': return ['send', `You wrote testimony on ${name}`, 'The committee reads it before it votes', 'ok'];
    case 'email': return ['send', `You emailed the chair about ${name}`, 'You told the committee what you think', 'ok'];
    case 'ask': return ['send', `You asked for a hearing on ${name}`, 'The chair decides which bills are heard', 'ok'];
    case 'hello': return ['send', 'You said aloha to your legislators', 'They’ll know what you care about', 'ok'];
    case 'share': case 'shareissue': return ['share-2', 'You sent it to a friend', name || w.i.name, 'ok'];
    case 'story': return ['message-square-heart', 'You said why it matters to you', 'Kept for your letters in January', 'ok'];
    default: return null;
  }
}
function recapRows() {
  const f = followedIssues(), off = isOff(), stances = S.stances || {}, n = [...S.watch].map(anyBill).filter(b => b && (off || alive(b))).length;
  const stood = new Set(followedBills().filter(b => ['support', 'oppose'].includes(stances[b.id])).map(b => viaIssue(b)?.id || b.id)).size;
  const acted = wiz().via && wiz().viaActed, ways = waysDone();
  const legs = S.stAddr.pick ? S.stAddr.pick.ids.map(id => S.legislators.find(l => l.id === id)).filter(Boolean)
    .sort((a, b) => (a.chamber === 'H' ? 0 : 1) - (b.chamber === 'H' ? 0 : 1)) : [];
  return [
    f.length || n ? ['star', f.length ? `You follow ${plural(f.length, 'issue')}` : `You follow ${plural(n, 'bill')}`, off ? 'Their new bills come to you as they start' : `${plural(n, 'bill')} we’ll watch for you`, 'ok'] : null,
    acted ? ['send', `You spoke up on ${wiz().viaName || spaced(wiz().via)}`, 'You told the committee what you think', 'ok'] : null,
    ...ways.map(w => wayRow(w)),
    stood ? ['thumbs-up', `You took a stand on ${plural(stood, 'issue')}`, 'Never shown publicly', 'ok'] : null,
    S.stLearned ? ['landmark', 'You know how a bill becomes law', 'And when your voice counts most', 'ok'] : null,
    legs.length ? ['users', 'You know who speaks for you', legs.map(l => `${legTitle(l)} ${lastName(l)}`).join(' and '), 'ok'] : null,
    // The alerts row comes last, drawn by alerts.js alertRowHTML: one status rule for every screen (D1-4), and its own
    // "Turn on alerts" when they are off (X10-4).
  ].filter(Boolean);
}
function stepDone(step) {
  const name = (S.stMail.name || wiz().name || '').trim(), off = isOff();
  const rows = recapRows(), al = alertStatus();
  // In proportion to what was done (C-7): someone who skipped everything was thanked for "speaking up" and promised
  // "we tell you" with no way to be told (R-067). The words follow what really happened: "we tell you" only once alerts
  // are on or almost set by the one rule (D1-4), never for a signed-in account with both email choices off.
  const spoke = !!(wiz().via && wiz().viaActed) || spokeHere(), did = rows.some(r => r[3] === 'ok') || al.key === 'on', follows = followsAnything();
  const told = al.key === 'on' || al.key === 'almost';
  const lede = spoke ? 'Mahalo for speaking up for a healthier Hawaiʻi. Here’s what you did today.'
    : did ? 'Mahalo for joining in. Here’s what you did today.' : 'Here’s where things stand.';
  const art = CAPITOL.replace(/<circle ([^>]*fill="var\(--o400\)"[^>]*)\/>/, '<circle class="st-sun" $1/>');
  return shell(`st-done${S.stCalm ? ' st-calm' : ''}`, `${topRow('done', step)}
    <div class="st-fx" aria-hidden="true"><div class="st-finart">${art}</div>${fxOn('finale') ? `<div class="st-finro">${rooster('milestone', { size: 0, key: 'finale' })}</div>` : ''}<div class="st-petals">${petals()}</div>
      <div class="st-blooms">${[0, 1, 2, 3, 4].map(i => `<span style="--k:${i}">${flower(22 + (i % 2) * 8)}</span>`).join('')}</div></div>
    <h1 class="hero" id="st-h">You’re all set${name ? `, ${esc(name)}` : ''}!</h1>
    <p class="lede">${lede}</p>`,
    `<ul class="st-did" role="list">${rows.map(([ic, b, s, kind], k) => `<li style="--k:${k}"><span class="st-rc st-rc-${kind}">${icon(kind === 'ok' ? 'check' : ic)}</span><div><b>${esc(b)}</b><span>${esc(s)}</span></div></li>`).join('')}${alertRowHTML(rows.length)}</ul>
    ${S.session || textSaved() ? `<p class="st-prof">${icon('user')}<span>Your profile is saved, ready for your first letter. <a href="#/profile">See your profile</a> any time in More.</span></p>` : ''}
    <h2 class="st-nexth">What happens next</h2>
    <ol class="st-next3" role="list">
      <li style="--k:0"><span class="st-nic">${icon('eye')}</span><div><b>We keep watch.</b><span>${!follows ? 'Follow an issue any time, and we watch it for you.' : off ? `Every day from ${esc(shortDay(sessionInfo().nextOpen))}, so you don’t have to.` : 'Every day, so you don’t have to.'}</span></div></li>
      <li style="--k:1"><span class="st-nic">${icon('calendar-clock')}</span><div>${told ? '<b>When it’s your moment, we tell you.</b><span>Most ways to help take about 2 minutes.</span>'
        : '<b>When it’s your moment, it’s on your home page.</b><span>Most ways to help take about 2 minutes.</span>'}</div></li>
      <li style="--k:2"><span class="st-nic">${icon('circle-check')}</span><div><b>You see what happened.</b><span>Every result is on your home page.</span></div></li>
    </ol>${shareLine()}`);   // two issues or more: "Send my issues to a friend" (R-212 #37, Nate 10/22); one: that issue's share
}


// ================= From a shared bill: follow this issue? =================
// The easiest action came first, on the bill page (pub/bill.js); following is offered next (C-3), then the story of
// that bill. "Not now" goes to the story.
// Through the facade: until the rest of the first visit is in, a link newcomer's bill is simply not known yet (R-122).
function stepFollowAsk(step) {
  const b = exampleBill(), i = viaIssueOf(), what = i ? i.name : b ? (nick(b) || spaced(b.bill_number)) : 'this issue';
  return shell('st1 st-followask', `${topRow('followask', step)}${artFor('followask')}
    <h1 class="hero" id="st-h">Want us to tell you next time?</h1>
    <p class="lede">Follow ${esc(what)}, and we’ll tell you when there’s another hearing or a way to help.</p>${sureWide('info', 'No account needed. You can stop any time.')}`,
    `${sayRow('info', 'No account needed. You can stop any time.')}`);
}
async function followVia() {
  const b = exampleBill(), i = viaIssueOf(); if (!b) return;
  if (i) await setFollows({ issuesOn: [i.id] }); else if (!S.watch.has(b.id)) await toggleWatch(b.id);
  wizSet({ done: true, followedIssues: i ? [i.id] : [] }); welcome();
}

// ================= wiring =================
async function commitIssues(m) {
  const w = wiz(), catsOn = [...m.picks.cats];
  const issuesOn = m.picks.issues.filter(id => !(S.issueById.get(id)?.categories || []).some(c => catsOn.includes(c)));
  let issuesOff = (w.followedIssues || []).filter(id => !issuesOn.includes(id)), catsOff = (w.followedCats || []).filter(k => !catsOn.includes(k));
  // Look 4's replay (R-418): only what the page showed can be taken off; an issue followed earlier under a topic that is not on the page stays followed.
  const replay = replayOn();
  if (replay) { const shown = new Set(m.all.map(x => x.i.id)); issuesOff = issuesOff.filter(id => shown.has(id)); catsOff = catsOff.filter(k => m.per.some(p => p.c.topicKey === k)); }
  await setFollows({ issuesOn, catsOn, issuesOff, catsOff });
  // done: Home stops sending them back here even if they later unfollow everything. ready: the off-season promise is kept.
  wizSet({ done: true, ready: null, followedIssues: replay ? [...new Set([...(w.followedIssues || []).filter(id => !issuesOff.includes(id)), ...issuesOn])] : issuesOn, followedCats: replay ? [...new Set([...(w.followedCats || []).filter(k => !catsOff.includes(k)), ...catsOn])] : catsOn, ...(replay ? { picksFor: m.sig, picks: m.picks } : {}) });   // a replay keeps its ticks the way the first visit does, so "Edit my issues" later starts from them
  welcome();
}
let learnWired = '';
export function wireLearn(route) {
  const name = learnName(route), E = example();
  // No bill to teach on (still on its way, or it could not load): Back still leaves (R-212 #49).
  if (!E) { document.querySelector('[data-stlearnback]')?.addEventListener('click', () => { if (history.length > 1) history.back(); else app.go('#/'); }); return; }
  document.body.classList.add('st-lessonpage');
  const key = `${location.hash}|${E.id}`, redraw = name === 'story' && key === learnWired; learnWired = key;
  lessons().lessonStart(name, E, { redraw });
  const leave = () => { lessons()?.lessonStop?.(); learnWired = ''; S.learnBill = ''; document.body.classList.remove('st-lessonpage'); if (history.length > 1) history.back(); else app.go('#/'); };
  const nb = document.querySelector('[data-stlearnnext]');
  const label = () => { if (!nb || name !== 'story') return; const last = lessons().lessonStep(name) >= lessons().lessonLast(name);
    nb.innerHTML = `<span>${last ? 'Done' : 'Next'}</span>${icon(last ? 'check' : 'arrow-right')}`; };
  label();
  document.querySelector('[data-stlearnback]')?.addEventListener('click', () => { if (lessons().lessonPrev(name)) label(); else leave(); });
  // Past its last step the lesson is done; reading the story to the end hides version 2's Home card for it for good (pub/v2/story.js).
  if (nb) nb.onclick = () => { if (lessons().lessonNext(name, E)) label(); else { if (name === 'story') storyMark(); leave(); } };
}
// Change on the "Mahalo!" (the page's line, or R-306 b's band): the alerts box again, with what was given in it.
function alertChange() {
  S.alertEdit = true;
  if (!textSaved()) { S.alertMode = 'email'; S.alertDraft.email = mailSent(); S.stMail.sent = ''; try { sessionStorage.removeItem('hiphi_link_sent'); } catch { /* ignore */ } }
  else { S.alertMode = 'phone'; S.alertDraft.phone = fmtPhone(textSaved().phone); }
}
const focusAlert = () => requestAnimationFrame(() => { const i = document.getElementById(`st-a-${S.alertMode}`); if (i) { i.focus(); i.select(); } });
// R-306 b: the band's Change goes back to the alerts box; the band leaves once they move on in the story.
function wireBand() {
  document.querySelectorAll('[data-stbandchange]').forEach(el => el.onclick = () => {
    alertChange(); S.stBack = true; lessons()?.lessonStop?.();
    afterMove(swap(() => app.go('#/start/' + stepOf('alerts', isOff())), 'back'), focusAlert);
  });
}
function dropBand() {
  if (!S.stBand) return; S.stBand = false;
  const el = document.querySelector('.st-mhband'); if (!el) return;
  if (reduced()) { el.remove(); return; }
  el.classList.add('st-mbgone'); later(() => el.remove(), 260);
}
// The house number at the start of an address: "45", "92-2016", "110a" ('' when there is none).
const houseNo = s => (/^\s*(\d+[a-z]?(?:-\d+[a-z]?)?)\b/i.exec(String(s || '')) || [])[1]?.toLowerCase() || '';
export function wireStep(name, { step, off, back, fresh, next, $, $$ }) {
  if (name === 'issues') {
    const save = picks => { const m = model2(); if (m.sig) wizSet({ picksFor: m.sig, picks }); };
    // The ticks, the "Follow all" blocks and the button are redrawn in place, so focus and open sections stay put.
    const paint = () => {
      const m = model2(); if (!m.all) return;
      $$('[data-stpick]').forEach(t => { const x = m.all.find(r => r.i.id === t.dataset.stpick), on = !!x && m.ticked(x);
        t.setAttribute('aria-pressed', String(on)); t.closest('.st-pcard')?.classList.toggle('on', on); });
      $$('[data-stcatall]').forEach(box => { const k = box.dataset.stcatall, p = m.per.find(q => q.c.topicKey === k);
        if (p) box.innerHTML = catAll(p.c, issuesIn(k).length, m.catOn.has(k)); });
      $$('[data-stpicked]').forEach(el => { const p = m.per.find(q => q.c.topicKey === el.dataset.stpicked); if (!p) return;
        const said = pickedLine(p, m); el.textContent = said; el.hidden = !said; });
      wireCatAll();
      const lb = $('[data-stnext] span'); if (lb) lb.textContent = followLabel(m.count);
      clearFlash();
    };
    const wireCatAll = () => $$('[data-stfollowcat]').forEach(el => el.onclick = () => {
      const m = model2(); if (!m.picks) return;
      const k = el.dataset.stfollowcat, picks = { issues: [...m.picks.issues], cats: [...m.picks.cats] };
      if (picks.cats.includes(k)) picks.cats = picks.cats.filter(c => c !== k);
      else { picks.cats.push(k); const inCat = new Set(issuesIn(k).map(i => i.id)); picks.issues = picks.issues.filter(id => !inCat.has(id)); }
      save(picks); paint();
      document.querySelector(`[data-stfollowcat="${k}"]`)?.focus({ preventScroll: true });
    });
    $$('[data-stpick]').forEach(el => el.onclick = () => {
      const m = model2(); if (!m.picks) return;
      const id = el.dataset.stpick, x = m.all.find(r => r.i.id === id); if (!x) return;
      const picks = { issues: [...m.picks.issues], cats: [...m.picks.cats] };
      if (!m.ticked(x)) picks.issues.push(id);
      else {
        picks.issues = picks.issues.filter(v => v !== id);
        // Taking one issue out of a category followed whole: the category becomes its other issues, one by one.
        for (const c of x.i.categories.filter(k => picks.cats.includes(k))) {
          picks.cats = picks.cats.filter(k => k !== c);
          for (const r of m.per.find(p => p.c.topicKey === c)?.full || []) if (r.i.id !== id && !picks.issues.includes(r.i.id)) picks.issues.push(r.i.id);
        }
      }
      save(picks); paint();
      const t = el.querySelector('.st-tick'); if (t && el.getAttribute('aria-pressed') === 'true' && !reduced()) { t.classList.remove('st-draw'); void t.offsetWidth; t.classList.add('st-draw'); }
    });
    wireCatAll();
    // "Show N more issues": the rest of a category, in place; only the newly shown ones slide in.
    $$('[data-stmore]').forEach(el => el.onclick = () => {
      const k = el.dataset.stmore, open = !S.stMore[k]; S.stMore[k] = open;
      const sec = el.closest('.st-tsec'), extra = sec.querySelectorAll('.st-extra');
      extra.forEach((li, j) => { li.hidden = !open; li.classList.remove('st-in'); if (open && !reduced()) { li.style.animationDelay = `${Math.min(j, 8) * 40}ms`; void li.offsetWidth; li.classList.add('st-in'); } });
      el.setAttribute('aria-expanded', String(open));
      el.querySelector('span').textContent = open ? 'Show fewer' : `Show ${plural(extra.length, 'more issue')}`;
      fitWhat();
    });
    // "What it does" opens the text in place (no redraw), so focus and the ticks stay exactly where they were.
    $$('[data-stwhat]').forEach(el => el.onclick = () => {
      const open = el.getAttribute('aria-expanded') !== 'true', id = el.dataset.stwhat;
      el.setAttribute('aria-expanded', String(open)); el.closest('.st-pcard').classList.toggle('st-open', open);
      if (open) S.stWhat.add(id); else { S.stWhat.delete(id); fitWhat(); }
    });
    $$('[data-stsec]').forEach(d => d.addEventListener('toggle', () => { S.stOpen[d.dataset.stsec] = d.open; fitWhat(); }));
    fitWhat();
    document.fonts?.ready?.then(fitWhat);
    const nb = $('[data-stnext]');
    if (nb) nb.onclick = async () => {
      const m = model2();
      if (m.loading || m.err || m.none) { flash(m.err ? 'The issues did not load. Try again.' : 'Still finding issues — one moment.'); return; }
      if (!m.count && !m.catOn.size) { flash(`Tick at least one issue, or select ${skipWord()}.`); return; }
      if (nb.getAttribute('aria-busy') === 'true') return;
      busy(nb, 'Following…');
      const ids = m.all.filter(m.ticked).map(x => x.i.id);
      await commitIssues(m);
      track(name, 'next', { counts: { cats: m.sel.length, issues: new Set(ids).size }, issue_ids: [...new Set(ids)] });
      // Version 2 (R-357 part 4): the teaching (the road) is next; it passes to the profile ask, and the profile ask to Home.
      // The teaching is seen once: someone who comes back to change their issues (Home's "Edit my issues") has seen it (wiz().why,
      // set by the road's Next) and goes straight on (C-8); Back still finds it.
      if (v2() && !wiz().via) { goStep(step, wiz().why && !replayOn() ? stepOf('alerts', isOff()) : step + 1); return; }   // a replay shows the road again
      // Version 3 (R-362): the road next, then Home; someone who has seen the road (changing their issues later) goes straight Home.
      if (v3() && !wiz().via) { goStep(step, wiz().why ? total(isOff()) + 1 : step + 1); return; }
      // The alerts ask comes next, and the "Mahalo!" page after it (R-146, R-140). With nothing to ask (signed in, already
      // told us how to reach them), the alerts screen is the "Mahalo!" page at once, with no ask on it (noAsk). A shared
      // bill's visit has no "Mahalo!" and passes the screen over.
      if (askAlerts()) { goStep(step, step + 1); return; }
      if (wiz().via) { goStep(step, step + 2); return; }
      S.stThanks = { kind: 'none', noAsk: true }; S.stThanksSeen = false;
      if (coverOn()) { coverAndFold(() => goStep(step, step + 2, { quiet: true })); return; }   // R-306 e: the cover, folding into the story's band
      goStep(step, step + 1);
    };
  }

  if (name === 'bill') {
    const E = example();
    // A redraw of the same screen (data landing) shows the still picture, without replaying the road.
    if (!E) return;   // the lessons are still on their way: the step is drawn again when they land
    lessons().lessonStart('story', E, { back, redraw: !fresh });
    const nb = $('[data-stnext]');
    // On the story's last stage the button names the next screen (C-6), so finishing it reads as a step on, not the end.
    // Where Home comes next (the ending on Home, R-293) Skip on the last stage would go where the button goes and drop the
    // story's tick, so it is hidden there (the review, 15 Oct; A-14).
    const sk = $('[data-stskip]'), home = !stepOf('soon', isOff());
    const label = () => { if (!nb) return; const last = lessons().lessonStep('story') >= lessons().lessonLast('story');
      nb.querySelector('span').textContent = last ? GO_YOU() : 'Next'; if (sk && home) { sk.hidden = last; sk.parentElement.classList.toggle('st-solo', last); } };
    label();
    // A stage can change without Next: Back, or a tap on the story's own stage dots.
    $('.st')?.addEventListener('click', () => requestAnimationFrame(label));
    wireBand();
    if (nb) nb.onclick = () => {
      if (lessons().lessonNext('story', E)) { label(); dropBand(); return; }
      S.stBand = false;
      // Finishing "How a bill becomes law" is a part of the first visit finished: its name ticks green at the top of the
      // next screen with a small burst (tickChapter, C-7), as the short version's page does. Until 10/4 this was a moment
      // that filled the screen with three ticks over the Capitol, which read as the end with Stay connected still to
      // come (Nate: "makes it feel like everything is done", R-140).
      S.stLearned = true; storyMark();   // read to its end here: version 2's Home card for it need not come later
      // R-307 on trial (?demo=1&fx=voice; Nate 19 Oct: "a celebration at the end of the bills story", not on the page after
      // it, which the ending on Home no longer has): the issues' cover with the rooster over the story's last stage; as it
      // fades, the visit moves on, so the next screen (Home, with its own welcome) arrives after it, never under it.
      if (fxOn('voice')) { coverFold({ art: rooster('big-win', { size: 168, cls: 'st-cvro', fit: 1600 }), title: VOICE_WORDS(), go: next, goAtEnd: true }); return; }
      next();
    };
  }


  if (name === 'you') {
    const abox = $('[data-staddr]');
    // Only the list under the box is redrawn while typing; the box itself stays, with the cursor where the person put it.
    // Enter pressed while the suggestions are still on their way waits for them (R-212 #21, as people.js since R-303):
    // it used to look up the half-matched text as typed, or do nothing.
    let enterWaits = false;
    const paintSugs = () => { const box = document.getElementById('st-addrsugs'); if (!box) return; box.innerHTML = addrSugsHTML(); wireSugs(); if (enterWaits && !APstart.isLoading()) { enterWaits = false; onEnter(); } };
    if (abox) abox.oninput = () => {
      S.stAddr.q = abox.value; S.stAddr.err = ''; enterWaits = false;
      APstart.search(abox.value.trim(), paintSugs);
      paintSugs();
    };
    const look = async r => {
      S.stAddr.finding = true; app.render();
      try {
        const res = await APstart.resolve(r.label, r.pt);
        if (!res || res.none || !res.ids?.length) { S.stAddr.finding = false; S.stAddr.err = 'We couldn’t find that address. Check the street and number, or pick a suggestion.'; app.render(); return; }
        S.stAddr.pick = { ids: res.ids, label: res.matched || r.label }; S.stAddr.finding = false;
        // The districts (never the address) stay on this device, so bill pages can say "your senator" (people.js does the same).
        const found = res.ids.map(id => S.legislators.find(l => l.id === id)).filter(Boolean);
        try { localStorage.setItem('hiphi_districts', JSON.stringify({ senate: found.find(l => l.chamber === 'S')?.district || null, house: found.find(l => l.chamber === 'H')?.district || null })); } catch { /* ignore */ }
        app.render();
        later(() => burst(document.getElementById('st-legs'), 14, 70), 300);   // found: a small celebration (C-7)
      } catch { S.stAddr.finding = false; S.stAddr.err = 'We couldn’t look that up just now. Check your connection and try again.'; app.render(); }
    };
    function wireSugs() {
      $$('[data-staddrpick]').forEach(el => el.onclick = () => { const r = APstart.results(S.stAddr.q.trim())[+el.dataset.staddrpick]; if (r) look({ label: r.label, pt: r }); });
      $$('[data-staddrtyped]').forEach(el => el.onclick = () => look({ label: S.stAddr.q.trim(), pt: null }));
    }
    wireSugs();
    function onEnter() {
      // Enter takes a suggestion only for the house number typed (the critic, 19 Oct: "Kailua" + Enter took the first street
      // address the table had, 92-2016 Kailua Blvd on Hawaiʻi Island, and saved its legislators as theirs). A town is not enough.
      const q = (abox?.value || '').trim(), n = houseNo(q), r = n ? APstart.results(q).find(x => houseNo(x.label) === n) : null;
      if (APstart.isLoading() && n) { enterWaits = true; return; }
      if (r) look({ label: r.label, pt: r }); else if (n && typed(q, [])) look({ label: q, pt: null });
      else if (q) { S.stAddr.err = 'Add your house number and street, like 45-600 Keaahala Rd. District lines split towns.'; paintSugs(); }
    }
    if (abox) abox.onkeydown = e => { if (e.key !== 'Enter') return; e.preventDefault(); onEnter(); };
    const aclear = $('[data-staddrclear]'); if (aclear) aclear.onclick = () => { S.stAddr = { q: '', pick: null, finding: false, err: '' }; app.render(); requestAnimationFrame(() => document.getElementById('st-addr')?.focus()); };
    const nb = $('[data-stnext]'); if (nb) nb.onclick = () => { track(name, 'next', { counts: { address: !!S.stAddr.pick } }); goStep(step, step + 1); };
  }

  if (name === 'soon') document.querySelectorAll('.st-soon [data-helper]').forEach(el => el.onclick = () => app.openHelper(el.dataset.bill, el.dataset.helper));
  if (name === 'voice') {
    const nb = $('[data-stnext]');
    if (v2() || v3()) {
      // Version 2's road (R-357, Nate 1 Nov): the choices are counted as 'answer' (an event the database already takes) with the stop
      // as lesson_step (1 the email to the chair, 2 testimony), never which choice, as the story's stage 3 and 4 never counted theirs.
      const r = roadState();
      if (r) { const { E, o } = roadArgs(r); lessons().teachStart(E, o, { back: back && !l4(), redraw: !fresh || l4(), onPick: stop => track(name, 'answer', { lesson_step: stop }) }); }
      // Next goes to the profile ask (and the issues' Next skips the road for someone who has seen it). Where something is followed and there
      // is nothing to ask (signed in, a number or a link already given) the cover is the follow's celebration and Home follows it, as the
      // issues' Next does in version 1; someone who followed nothing (Skip on Your issues) goes on quietly, and the ask and the cover
      // are passed over. Skip does the same as it does everywhere (start.js), without marking the road seen.
      if (nb) nb.onclick = () => {
        if (lessons().teachNext()) { if (l4()) { const k = lessons().teachAt(), n = (history.state?.l4n || 0) + 1; try { history.pushState({ y: 0, l4n: n }, '', `#/start/${step}/${k}`); S.l4cur = n; } catch { /* ignore */ } } return; }   // the next page of the teaching; only the last page's Next leaves (look 4: one address per page)
        wizSet({ why: true }); track(name, 'next');
        // Version 3 (R-362): the road's last Next is the visit's last tap, straight to Home (finish(), past the last step): no cover, no ask.
        if (v3()) { goStep(step, step + 1); return; }
        if (!l4() && followsAnything() && !askAlerts() && !wiz().via) {   // look 4 never shows this cover: page 5 comes next, as the first time
          S.stThanks = { kind: 'none', noAsk: true }; S.stThanksSeen = false;
          if (coverOn()) { coverAndFold(() => goStep(step, step + 2, { quiet: true }), { end: true }); return; }
        }
        goStep(step, step + 1);
      };
    } else {
      wireBand();
      if (nb) nb.onclick = () => { S.stBand = false; next(); };
    }
  }
  if (name === 'soon') {
    abSeen('act');   // the test 'act' (R-150): the two versions differ on this page and nowhere else
    if (S.stWays && document.querySelector('.st-wayspage')) wireWays({ step });
    // A first name typed here is kept when they move on: the finale and Home both read wiz().name.
    // A sentence typed in "Say why it matters" and not yet kept is kept on the way out too (C-9, the review).
    const keepStory = () => { const id = S.stWayStory, text = (S.stWayDraft || '').trim(); if (!id || !text) return;
      S.stWayStory = null; S.stWayDraft = ''; saveProfile({ stories: { ...myStories(), [id]: text } }).catch(e => console.error(e)); };
    const nb = $('[data-stnext]'); if (nb) nb.onclick = () => { keepStory(); next(); };
  }

  if (name === 'alerts') {
    // The visit's one alerts ask, so Home will not ask again (C-3); once drawn it stays in the flow (redirectFor).
    // A "Mahalo!" page reached with nothing asked (noAsk, above) does not count as the ask: the email-ask test's later ask
    // (R-135) must still come.
    if (!S.stThanks?.noAsk) { S.nudge = null; markAsked(); }
    S.alertsShown = true;
    if (v2() && document.querySelector('.tr-plan')) lessons().planStart({ instant: back || !fresh });   // the flower opens once as the page arrives
    wireAlertForm($('#st-aform'), { pfx: 'st-a', source: 'first_visit', onDone: r => {
      if (r.kind === 'email') S.stMail = { email: r.email, name: S.stMail.name || '', sent: r.email, demo: !!r.demo };
      track(name, 'next', { counts: { phone: r.kind === 'phone', email: r.kind === 'email' } });
      leaveAlerts(step, r);
    } });
    wireName($('#st-aform'), 'st-a');
    $$('[data-stalchange]').forEach(el => el.onclick = () => { alertChange(); app.render(); focusAlert(); });
    // The "Mahalo!" page's Next (the answer was counted when it was given; a page drawn on Back counts its Next).
    const nb = $('[data-stnext]'); if (nb && !$('#st-aform')) nb.onclick = () => { if (back) track(name, 'next'); goStep(step, step + 1); };
  }

  if (name === 'done') {
    wizSet({ finale: true });
    if (fresh) later(() => burst(document.getElementById('st-h'), 16, 90), 500);
    wireAlertRow(document, { source: 'first_visit' });   // "Turn on alerts" on the alerts row (X10-4)
    const nb = $('[data-stdone]'); if (nb) nb.onclick = () => finish();
  }

  if (name === 'followask') {
    const nb = $('[data-stnext]');
    if (nb) nb.onclick = async () => {
      if (nb.getAttribute('aria-busy') === 'true') return;
      busy(nb, 'Following…'); await followVia(); track(name, 'next');
      // The petals play over the move on (fx.js burst, under 0.7 s): nothing waits for them (R-140).
      burst(document.querySelector('.actionbar .btn.primary') || nb, 12, 48);
      goStep(step, step + 1);
    };
  }
}

// The teaching part hands on to the next screen, and its last button names it (R-140, C-6), in title case (Nate 10/6,
// R-186). "Next:" keeps it the button that moves on: under "What would you do?" a bare name read as a fifth answer. It was
// "Next: Your Legislators" until that step left the first visit (R-232); now it names the page that follows, which the
// test 'act' draws as three ways to help or as today's "Coming up on your issues" ("Your issues, this year and next" between sessions).
// Between sessions not "Your Issues" (the review): the bar above already ticks "Your issues" as done.
// The version that ends on Home skips that page (R-293), so there the story's last button goes to Home and says so.
const GO_YOU = () => !stepOf('soon', isOff()) ? GO_HELP : armOf('act') === 'three' && waysFor() ? 'Next: Ways to Help' : isOff() ? 'Next: This Year and Next' : 'Next: Coming Up';
// The action bar of the steps after the topics (start-rest.js).
export function barStep(name, step, off) {
  switch (name) {
    case 'issues': {
      const m = model2();
      if (m.err) return barRetry();
      if (m.loading || m.none) return barBusy();
      return bar2(followLabel(m.count), { icon: 'star' });
    }
    case 'bill': return bar2('Next', { iconEnd: 'arrow-right' });   // its last stage says GO_YOU() (wireStep)
    // Someone who just acted from a shared link chooses: the rest of the first visit, or straight to Home (R-114).
    // Version 2's road: Skip always, Next asleep until the second stop's good outcome has played (lessons.js wakeNext: hidden, not greyed)
    case 'voice': return v2() || v3() ? bar2('Next', { iconEnd: 'arrow-right' }, { 'data-stnext': '1', hidden: '' }) : wiz().via && wiz().viaActed
      ? `<div class="st-bar"><div class="st-btns">${btn(GO_HELP, { kind: 'text', attrs: { 'data-sthome': '1' } })}${btn('Show me how it works (2 min)', { kind: 'primary', iconEnd: 'arrow-right', attrs: { 'data-stnext': '1' } })}</div></div>`
      : bar2(GO_YOU(), { iconEnd: 'arrow-right' });
    case 'you': return S.stAddr.pick ? bar1('Next') : barSkip();
    // The version that ends on Home (R-098): this is the last step, and its button says where it goes.
    // The button follows what the page shows: no email box there (already asked this visit, R-114; or the email-ask test's
    // second version, R-135) means Next, never a "Remind me" that submits a form that is not on the page.
    // The three ways (R-235): until one is done the cards are the thing to do, so the bar is a quiet Skip (barSkip's look, A-3,
    // A-13: a filled Next drew the eye away from them, "unclear what to do"); it is Next once one is done. data-stnext either
    // way, so a typed name or sentence is kept on the way out (C-9).
    case 'soon': return endHome() ? bar1(GO_HELP) : waysWaiting()
      ? `<div class="st-bar st-one">${btn(t(skipWord()), { kind: 'secondary', attrs: { 'data-stnext': '1' } })}</div>` : bar1('Next');
    // The alerts screen: its button sends the box showing (Text me, or Email me), Skip goes on; once given, Next.
    case 'alerts': { if (!S.alertEdit && (S.stThanks || textSaved() || mailSent())) return bar1(thanksWords(thanksGiven()).go);
      const b = alertButton('st-a'); return v2() && !codeStep('st-a') ? bar2('Tell me when', { icon: b.icon }, { type: 'submit', form: 'st-aform', id: 'st-send' }, 'Not now') : bar2(b.label, { icon: b.icon }, { type: 'submit', form: 'st-aform', id: 'st-send' }); }
    case 'done': return bar1(GO_HELP, 'arrow-right', { 'data-stdone': '1' });
    case 'followask': return bar2('Follow this issue', { icon: 'star' }, { 'data-stnext': '1' }, 'Not now');
    default: return '';
  }
}

// The steps after the topics (start-rest.js).
export function renderStep(name, step) {
  switch (name) {
    case 'issues': return stepIssues(step);
    case 'bill': return stepLesson(step);
    case 'voice': return stepVoice(step);
    case 'you': return stepYou(step);
    case 'soon': return stepSoon(step);
    case 'alerts': return stepAlerts(step);
    case 'done': return stepDone(step);
    case 'followask': return stepFollowAsk(step);
    default: return '';
  }
}


