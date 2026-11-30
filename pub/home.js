// Home (redesign 9/19, reworked the same day after Nate read the assessment). Home has one shape per moment:
//  - the first visit, right after the guided start: calm. "You're all set", what you follow, where you stand, the
//    milestones just earned and what happens next. The first visit itself pushes nothing (Nate, 9/19: "follow a few
//    bills and maybe say where you stand"); its last button, "See How I Can Help", opens Home on every thing to do this
//    week, none folded (Nate 10/6, R-190; DESIGN B-14);
//  - later visits in session, following bills: what you can do this week, easiest first (actionCard has the ladder),
//    then a lighter "ask the chair for a hearing" for bills that are running out of time, then your own session;
//  - in session, following nothing (the person skipped the guided start): "This week at the Capitol", issues, lists;
//  - between sessions (the Legislature meets January to early May; the rest of the year it is on break): the recap,
//    or a welcome for someone with no history yet.
// Progress here is about the person (their follows, stances, actions, weeks and milestones). Community-wide totals
// are gone (Nate, 9/19); numbers about other people appear only inside one bill or one hearing.
// On wide screens Home is two columns (wide.css .cols): things to do on the left, your session, what's new and the
// suggestion on the right. The full bill list lives in My bills.
import { S, DEMO, HST, esc, icon, nick, headline, blurb, spaced, billPath, alive, issues, issueOf, openActions, waitingBills, askedChair, nextWords, issuesLink, companionsOf,
  actedOn, settledOn, didKind, agrees, doneKey, KINDS, dismissed, suggestionList, reasonOf, noteShown, wiz, groupNames, sessionInfo, myActions, MILESTONES,
  nudge, CONSENT_KEY, textSaved, countOk, anyBill, anyHearing, outcomeOf, plainStatus, whyStopped, cmteLabel, codesOf, CHAMBER_NAME,
  issueIcon, chairContacts, dueInfo, hearingText, dayWord, timeWord, hearingWhen, dateLong, hstDay, hiT, pickedTopic, followSummary, followedIssues,
  issueFollowed, issueBills, catOf, issueLead, billLead, setFollows, app, toast, roomLabel, viaIssue, followsAnything, ensureRecapPool, winsIn, EARLIER_WINS, supa, HELD_RE,
  results, RESULT_MILESTONES, isResolution, sideOf, streamOf, wizSet, myStance, pageHome } from './core.js';
import { burst, celebrate, petals, later, fxOn, rooster, cheer } from './fx.js';
import { alertStatus, openAlertsSheet, profileAsk, profileLede, PROFILE_H } from './alerts.js';   // the one status rule for alerts (D1-4)
import { btn, chip, posChip, row, empty, skeleton } from './ui.js';
import { actionCard, wireActions, nudgeCard, wireNudge, declineNudge, goingPlans, goingCard, remindWhen, remindDone } from './actions.js';
import { CAPITOL, islands, flower } from './art.js';
import { lettersFor, letterButtons, wireKept, sessionWhere } from './myletters.js';
import { takeHeldMiles } from './myprofile.js';   // R-212 #53
// More's account cards (the follow-ups after a sign-in) load with More itself, on first use: only a signed-in person
// sees them, and Home must not carry More, People and the address picker for everyone (R-122).
let more = null; const moreLoad = () => import('./more.js').then(m => { more = m; app.render(); });
import { endHome, armOf, abSeen } from './variant.js';
import { logVisit, logAct } from './visitlog.js';

S.hmOpen ??= {};   // which in-place lists are open ("Show 12 more", "See all"); kept for the visit so Back returns to the same page

const n = x => Number(x || 0).toLocaleString('en-US');
const plural = (k, one, many = one + 's') => `${n(k)} ${k === 1 ? one : many}`;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const list = parts => parts.filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
// "Senate Education": the chamber and the committee's own name, for short sentences. Joint committees are joined
// with "and" (one hearing held by both, so both decide).
function who(code) {
  const c = S.committees[codesOf(code)[0]];
  return c ? `${CHAMBER_NAME[c.chamber] || ''} ${cmteLabel(code, { short: true })}`.trim() : 'The committee';
}
// Saved by the legislators screen ("Remember on this device"): { senate, house, label }.
const districts = () => { try { return JSON.parse(localStorage.getItem('hiphi_districts') || 'null') || {}; } catch { return {}; } };
const districtsKnown = () => !!(districts().senate || (S.profile || {}).senate_district);
// The person's island, when their districts are known, so the islands drawing can pick it out in brand blue.
// Senate districts 1-4 are Hawaiʻi Island, 5-7 Maui County, 8 Kauaʻi and Niʻihau, 9-25 Oʻahu. Senate 7 with House 13
// takes in Molokaʻi, Lānaʻi and East Maui, so nothing is picked out there rather than the wrong island.
function myIsland() {
  const d = districts(), p = S.profile || {}, sd = +(d.senate || p.senate_district || 0), hd = +(d.house || p.house_district || 0);
  return !sd ? '' : sd <= 4 ? 'hawaii' : sd <= 6 ? 'maui' : sd === 7 ? (hd === 13 ? '' : 'maui') : sd === 8 ? 'kauai' : sd <= 25 ? 'oahu' : '';
}
// The guided start sets this when someone finishes it. sessionStorage, so it lasts for this visit only.
const welcomed = () => { try { return sessionStorage.getItem('hiphi_welcome') === '1'; } catch { return false; } };
// An email was already given (the guided start's alerts step, or the sign-in page) and is waiting for its link to be
// opened, or a number was given for text alerts (R-146). Home does not ask again.
const emailGiven = () => { try { return !!(sessionStorage.getItem('hiphi_link_sent') || localStorage.getItem(CONSENT_KEY)); } catch { return false; } };
const alertsGiven = () => emailGiven() || !!textSaved();
const accountCards = () => { try { if (!S.user) return ''; if (!more) { moreLoad().catch(e => console.error(e)); return ''; } return more.accountCardsHTML ? more.accountCardsHTML() || '' : ''; } catch (e) { console.error(e); return ''; } };

// ---------------- what you did, and what it led to (the result is the reward) ----------------
// Grouped by bill, newest first. The bill's final state is checked before any committee vote, so a bill that later
// stopped never shows a green "passed".
function impacts(acts) {
  const by = new Map();
  for (const a of acts) {
    const x = by.get(a.bill_id) || { id: a.bill_id, kinds: new Set(), hs: new Set(), attend: [], at: '' };
    x.kinds.add(a.kind); if (a.hearing_id) x.hs.add(a.hearing_id); if (a.kind === 'attend') x.attend.push(a.hearing_id);
    if ((a.at || '') > x.at) x.at = a.at || '';
    by.set(a.bill_id, x);
  }
  const now = Date.now(), heard = new Map(results().filter(r => r.kind === 'heard').map(r => [r.b.id, r]));
  return [...by.values()].sort((p, q) => q.at.localeCompare(p.at)).map(x => {
    const b = anyBill(x.id); if (!b) return null;
    const hs = [...x.hs].map(anyHearing).filter(Boolean).sort((p, q) => q.scheduled_at.localeCompare(p.scheduled_at));
    // "I plan to go" reads "You planned to go" until the hearing starts, "You went" after (plan 2.12).
    const went = x.attend.some(id => { const h = anyHearing(id); return h && new Date(h.scheduled_at) <= now; });
    const v = [];
    if (x.kinds.has('testimony')) v.push('testified');
    if (x.kinds.has('email')) v.push('emailed the chair');
    if (x.kinds.has('attend')) v.push(went ? 'went to the hearing' : 'planned to go');
    if (x.kinds.has('share')) v.push('shared it');
    let [tone, text, moved] = resultOf(b, hs, x.kinds.has('testimony'));
    // They asked for a hearing and it got one (R-046): said as the good news it is, not as a bill still waiting (the
    // review 9/30 found these as hourglass rows at the bottom of the session page).
    const hd = heard.get(b.id);
    if (hd && tone === 'wait' && !hs.length) { const h = hd.h, ahead = new Date(h.scheduled_at) > now;
      tone = 'up'; moved = false; text = `It got a hearing${ahead ? `: ${who(h.committee)} hears it ${dayWord(h.scheduled_at)} at ${timeWord(h.scheduled_at)}` : ` on ${dateLong(h.scheduled_at)}`}.`; }
    return { b, tone, did: `You ${list(v)}.`, text, moved, at: x.at };
  }).filter(Boolean);
}
// The marks follow the person's side (sideOf): for someone against a bill, its moving on is not their win and its
// stopping is (the review 9/30); the words stay the same plain facts, without a thank-you for a law they opposed.
const forSide = (b, r) => {
  if (sideOf(b) !== 'against') return r;
  const [tone, text] = r, flip = { law: 'on', up: 'on', stop: 'up' };   // 'on': it moved on, against their side (an arrow, as in the strip)
  return [flip[tone] || tone, text.replace(' Mahalo for speaking up.', ''), false];
};
function resultOf(b, hs, testified) { return forSide(b, resultFacts(b, hs, testified)); }
function resultFacts(b, hs, testified) {
  const kept = testified ? ' Your testimony stays on the record.' : '';
  if (b.stage === 'enacted') return ['law', 'It became law. Mahalo for speaking up.'];
  if (b.stage === 'vetoed') return ['stop', `The Governor vetoed it.${kept}`];
  if (b.stage === 'governor') return ['up', 'It passed the House and Senate and is on the Governor’s desk.', true];
  if (b.stage === 'ballot') return ['up', 'It passed the House and Senate. The voters decide in November.', true];
  const now = Date.now(), h = hs.find(x => new Date(x.scheduled_at) <= now) || hs[0], o = h && new Date(h.scheduled_at) <= now ? outcomeOf(h) : null;
  const passed = o && /passed/.test(o.outcome || '');
  if (!alive(b)) {
    const held = HELD_RE.test(b.last_action || '') && !/failed to pass/i.test(b.last_action || '');
    if (passed) return ['stop', `Passed ${cmteLabel(h.committee, { short: true })}, then ${held ? 'a later committee put it on hold' : 'missed a deadline'}.${kept}`, true];
    if (o?.outcome === 'deferred') return ['stop', `${who(h.committee)} put it on hold, which usually means it won’t pass this year.${kept}`];
    // The hearing you acted on happened, so "it never got a hearing" would be wrong; say only that it stopped.
    if (h && new Date(h.scheduled_at) <= now) return ['stop', `It did not advance this year.${kept}`];
    return ['stop', `${whyStopped(b)}${kept}`];
  }
  if (passed) return ['up', `${who(h.committee)} passed it${o.outcome === 'passed_amended' ? ' with changes' : ''}.`, true];
  if (o?.outcome === 'deferred') return ['stop', `${who(h.committee)} put it on hold.${kept}`];
  if (o?.outcome === 'recommitted') return ['wait', `${who(h.committee)} sent it back for more work.`];
  const next = hs.find(x => new Date(x.scheduled_at) > now);
  if (next && next === hs[0]) return ['wait', `${who(next.committee)} hears it ${dayWord(next.scheduled_at)} at ${timeWord(next.scheduled_at)}.`];
  if (h) return ['wait', `${who(h.committee)} heard it ${dateLong(h.scheduled_at)}. Waiting for the decision.`];
  return ['wait', plainStatus(b).text];
}
// Bills the person followed without acting on them, for the recap: a follower whose bills became law should hear
// about it (the win is the reward, even without an action; assessment 9/19).
// Only bills the person followed on their own: a bill that came with an issue followed after the session ended was
// never "followed in 2026", and saying so to someone who arrived today is untrue (R-018). Their issues are listed
// under "Your issues" instead, with what became of each.
// R-067: a win on an issue they follow is theirs to hear about too, however they came to follow it ("On Free school
// meals for every student." is true either way). Only wins: a stopped bill they never chose one by one is not listed.
function followedRows(yr, skip) {
  const win = b => (b.stage === 'enacted' || b.stage === 'governor') && sideOf(b) !== 'against';   // a bill HIPHI opposes becoming law is no win on its issue
  return S.bills.filter(b => !skip.has(b.id) && (S.direct.has(b.id) || (S.viaIssues.has(b.id) && win(b))) && (!b.session_year || b.session_year === yr)).map(b => {
    const via = !S.direct.has(b.id) && viaIssue(b.id), did = via ? `On ${via.name}.` : 'You followed it.';
    const [tone, text] = forSide(b, b.stage === 'enacted' ? ['law', 'It became law.'] : b.stage === 'governor' ? ['up', 'It passed the House and Senate and is on the Governor’s desk.']
      : b.stage === 'vetoed' ? ['stop', 'The Governor vetoed it.'] : alive(b) ? ['wait', plainStatus(b).text] : ['stop', whyStopped(b)]);
    return { b, tone, did, text };
  });
}
const MARKS = { up: 'circle-check', wait: 'hourglass', stop: 'archive', on: 'arrow-right' };
// A result row opens the bill. It leads with the bill's everyday name when staff have written one; the number
// always shows.
const impRow = x => `<a class="hm-imp" href="${billPath(x.b)}"><span class="hm-mark t-${x.tone}">${x.tone === 'law' ? flower(22) : icon(MARKS[x.tone])}</span>
  <span class="hm-impb"><span class="hm-impt">${esc(nick(x.b) || blurb(x.b, 200))}</span><span class="hm-impr"><b>${esc(spaced(x.b.bill_number))}</b> · ${esc(x.did)} ${esc(x.text)}</span>${x.tone === 'up' || x.tone === 'wait' ? (n => n ? `<span class="hm-impnext">${esc(n)}</span>` : '')(nextWords(x.b)) : ''}</span>${icon('chevron-right', { cls: 'hm-chev' })}</a>`;   // "What's next" (R-126)
// A text button that opens a list in place. The box is only shown or hidden (no redraw), so keyboard focus stays on
// the button; the button sits above the box so it does not move when the box opens. data-hm-toggle is its first
// data attribute: app.js uses that to give focus back after a redraw.
function toggle(id, box, more, less = 'Show fewer') {
  const on = !!S.hmOpen[id];
  return btn(on ? less : more, { kind: 'text', iconEnd: on ? 'chevron-up' : 'chevron-down', cls: 'hm-toggle',
    attrs: { 'data-hm-toggle': id, 'aria-expanded': on ? 'true' : 'false', 'aria-controls': box, 'data-more': more, 'data-less': less } });
}
// The first few rows, then "See all (n)" opens the rest in place.
function impList(rows, first) {
  if (!rows.length) return '';
  const rest = rows.slice(first);
  return `<div class="hm-imps">${rows.slice(0, first).map(impItem).join('')}
    ${rest.length ? `${toggle('imps', 'hm-imprest', `See all (${rows.length})`)}<div id="hm-imprest" class="hm-imprest"${S.hmOpen.imps ? '' : ' hidden'}>${rest.map(impItem).join('')}</div>` : ''}</div>`;
}
// The session page's row (R-212 #27, the walkers: a sent letter could not be found again once its hearing was past): the
// line says where they stood and the day they last acted, in its own sentence ("You testified in support on Tue, Feb 17.": an
// unlabelled date beside the number read as the hearing's, the critic 20 Oct), and their letter and email open from under it
// (pub/myletters.js). The buttons sit outside the row's link, so each is its own tap.
const STANCE_SAID = { support: 'in support', oppose: 'in opposition', comments: 'with comments' };
function withMine(x, yr) {
  const Ls = lettersFor(x.b.id, yr), st = myStance(x.b.id) || Ls[0]?.stance, at = x.at || Ls[0]?.sent;
  const did = `${x.did.replace(/\.$/, '')}${STANCE_SAID[st] ? ` ${STANCE_SAID[st]}` : ''}${at ? ` on ${dateLong(at)}` : ''}.`;
  return { ...x, did, mine: letterButtons(Ls) };
}
const impItem = x => x.mine ? `<div class="hm-impw">${impRow(x)}<div class="hm-implet">${x.mine}</div></div>` : impRow(x);

// ---------------- milestones ----------------
// They mark real acts and never expire. "I plan to go" counts as an action straight away, but "Showed up" waits
// until the hearing has started (Nate, 9/18). The next one to aim for: a countable one the person is already part
// way through ("Three hearings: 1 of 3") beats the next one in the list, because a bar that is filling up says more
// than a name. "Made it law" is never offered as a goal: nobody can earn it by trying harder.
function milestoneState(acts) {
  const now = Date.now();
  const held = acts.filter(a => a.kind !== 'attend' || (h => h && new Date(h.scheduled_at) <= now)(anyHearing(a.hearing_id)));
  const has = m => m[3](m[0] === 'attend' ? held : acts);
  const COUNT = { three: [new Set(acts.filter(x => x.hearing_id).map(x => x.hearing_id)).size, 3], ten: [acts.length, 10] };
  const todo = MILESTONES.filter(m => !RESULT_MILESTONES.has(m[0]) && !has(m));
  const next = todo.find(m => COUNT[m[0]] && COUNT[m[0]][0] / COUNT[m[0]][1] >= 0.3) || todo[0] || null;
  return { got: MILESTONES.filter(has), next, count: next ? COUNT[next[0]] || null : null };
}
const chipsHtml = got => got.length ? `<ul class="chips hm-chips" aria-label="Milestones you have reached">${got.map(([, t, d]) => `<li class="chip yay" title="${esc(cap(d))}">${flower(16)}${esc(t)}</li>`).join('')}</ul>` : '';

// The session's record, its counts, milestones and what happened after each action, is its own page (#/recap, R-046).
// Home links to it once: in session at the end of the list, so the first card keeps its place on a phone (A-1); between
// sessions under the greeting, where the session that ended is the news (R-222, Nate 10/10: the "Your session" panel under the list was a second
// record of the same actions, and the weeks' dots a streak nobody owes; the session page has the rest).
const sessionLink = yr => btn(`See your ${yr} session`, { kind: 'text', iconEnd: 'chevron-right', href: '#/recap', cls: 'hm-link hm-seslink' });

// What’s new (the last 7 days on my bills) left Home 10/10 (R-222 step 1): status was told five ways there; My issues
// keeps each bill’s latest news, and the new Home says what changed as one word on the issue’s row.

// ---------------- since you were here (R-067: Nate's first goal is that people come back) ----------------
// The first thing on Home when someone comes back, under the good news cards: what happened on their issues since their
// last visit (S.prevVisit, kept by app.js before it notes this one). A committee's decision on a hearing they acted on
// leads, and the first time they see it, it gets the small burst the address uses (C-7: a result, in proportion). With
// nothing new it says what comes next. Rows open the bill. At most three, one per bill; up to 30 days back. A result that
// went the person's way is a good news card instead (goodNewsBlock), and a bill with a live card is left out of these
// rows, so nothing is said twice (A-14).
const RSEEN_KEY = 'hiphi_results_seen';
const resultsSeen = () => { try { return new Set(JSON.parse(localStorage.getItem(RSEEN_KEY) || '[]')); } catch { return new Set(); } };
const myName = () => { try { return (wiz().name || JSON.parse(localStorage.getItem('hiphi_me') || '{}').name || '').trim().split(/\s+/)[0]; } catch { return ''; } };

// ---------------- good news (R-046; the cards, reworked 10/10 from Nate's answer of 10/5) ----------------
// A result on a bill the person spoke up for (results() in core.js: for or against, and what happened) is a card at the top
// of Home, each one its own: the bill's everyday name, the fact in a line or two, and "Got it", which removes that one card
// and remembers it. At most three on a laptop and one on a phone, where three would push today's actions past A-1. The rest
// wait behind "N more good news", which opens the session page (#/recap). The newest comes first, a law before anything
// (the biggest). A card gets the small burst once, when it first appears (C-7); a law gets its full-screen moment once.
// A result on a bill with its own action card below is that card's reason line instead (A-14), shown once.
// Storage stays in this browser. hiphi_moments_seen holds what the person has dismissed (the store the old strip used, so
// what they already saw does not come back); hiphi_moments_shown holds what has appeared, so the burst is played once.
const MSEEN_KEY = 'hiphi_moments_seen', MSHOWN_KEY = 'hiphi_moments_shown';
const GN_MAX = 3, GN_PHONE = 1;
const idSet = key => { try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch { return new Set(); } };
const putIds = (key, set) => { try { localStorage.setItem(key, JSON.stringify([...set].slice(-500))); } catch { /* private mode: shown again next visit */ } };
const momentsSeen = () => idSet(MSEEN_KEY), momentsShown = () => idSet(MSHOWN_KEY);
const phoneNow = () => { try { return matchMedia('(max-width: 719px)').matches; } catch { return false; } };
// On a laptop (wide.css's two columns, 1100px and up) the good news sits at the top of the right column, so the first thing to
// do stays high in the main column (A-1: with three stacked cards it started at about 550px). Chosen when Home is drawn.
const wideNow = () => { try { return matchMedia('(min-width: 1100px)').matches; } catch { return false; } };
S.hmKeep ??= new Set();   // reason lines drawn this visit: kept for the visit, though remembered as seen (wireGood)
S.hmBurst ??= null;
// The result's sentence, said as facts: what they did, then what happened (never "you caused it").
function momentText(r) {
  const h = r.h, ahead = h && new Date(h.scheduled_at) > Date.now();
  if (r.kind === 'heard') return `${r.did === 'You asked for a hearing' ? 'You asked for a hearing, and it got one' : 'You wrote to your legislators about it, and it got a hearing'}${ahead ? `: ${who(h.committee)} hears it ${dayWord(h.scheduled_at)} at ${timeWord(h.scheduled_at)}` : ` on ${dateLong(h.scheduled_at)}`}.`;
  if (r.kind === 'passed') return `${r.did}, and ${who(h.committee)} passed it${r.amended ? ' with changes' : ''}.`;
  if (r.kind === 'held') return `${r.did}, and ${who(h.committee)} put it on hold.`;
  return `You spoke up for it, and it ${isResolution(r.b) ? 'was adopted' : 'became law'}.`;
}
// The live good news: results from the last 30 days the person has not dismissed, a law first, then the newest. A reason
// line drawn earlier this visit stays for the visit (S.hmKeep). A committee's yes that burst under the 9/30 rule stays out.
function goodNews() {
  const month = Date.now() - 30 * 864e5, gone = momentsSeen(), rseen = resultsSeen();
  return results().filter(r => r.at && +new Date(r.at) > month && (!gone.has(r.key) || S.hmKeep.has(r.key))
    && !(r.kind === 'passed' && rseen.has(r.h.id)))
    .sort((p, q) => (q.kind === 'law') - (p.kind === 'law') || String(q.at).localeCompare(String(p.at)));
}
// What this drawing says: the cards (GN_MAX, or GN_PHONE on a phone), the reason lines on the action cards, the bills they
// name and the live good news bills (the since rows leave those out). fullCards: the bills drawn as full action cards below.
// wire() remembers what is drawn; nothing is stored here.
function goodNewsBlock(fullCards = new Set()) {
  const live = goodNews(), reason = [], onBill = new Set();
  for (const x of live) if (fullCards.has(x.b.id) && !onBill.has(x.b.id)) { onBill.add(x.b.id); reason.push(x); }
  const cards = live.filter(x => !reason.includes(x)), shown = cards.slice(0, phoneNow() ? GN_PHONE : GN_MAX), waiting = cards.length - shown.length;
  const before = momentsShown(), fresh = [...reason, ...shown].filter(x => !before.has(x.key)).map(x => x.key);
  S.hmGnDraw = { cards: shown, reason, fresh };
  S.hmCardMoments = new Map(reason.map(x => [x.b.id, { text: momentText(x) }]));   // the action card's reason line (actions.js why)
  const bills = new Set([...reason, ...shown].map(x => x.b.id)), liveBills = new Set(live.map(x => x.b.id));
  if (!shown.length) return { html: '', bills, liveBills, goodShown: false };
  const name = myName(), isNew = new Set(fresh);
  const card = x => {
    const b = x.b, num = spaced(b.bill_number), nm = nick(b), label = nm || num;
    return `<li class="hm-gn${x.kind === 'law' ? ' law' : ''}${isNew.has(x.key) ? ' gn-new' : ''}" data-gn-key="${esc(x.key)}">
      <span class="hm-gnic" aria-hidden="true">${flower(22)}</span>
      <a class="hm-gnt" href="${billPath(b)}">${esc(label)}</a>
      ${btn('Got it', { kind: 'text', sm: true, cls: 'hm-gngot', attrs: { 'data-gn-got': x.key, 'aria-label': `Got it: ${label}` } })}
      <p class="hm-gnf">${nm ? `<b>${esc(num)}</b> · ` : ''}${esc(momentText(x))}</p></li>`;
  };
  const more = waiting ? btn(`${n(waiting)} more good news`, { kind: 'text', sm: true, iconEnd: 'chevron-right', href: '#/recap', cls: 'hm-gnmore' }) : '';
  return { html: `<section class="hm-gnsec" aria-labelledby="hm-gn-h"><h2 id="hm-gn-h" class="hm-gnh">${name ? `<span>Aloha, ${esc(name)}.</span> ` : ''}Good news:</h2>
    <ul class="hm-gnlist" role="list">${shown.map(card).join('')}</ul>${more}</section>`, bills, liveBills, goodShown: true };
}
// The rows of "since your last visit": a hearing set or a decision on a bill they follow, a bill that became law. goodBills:
// the bills a good news card names, which say it in their card. Null when there is no last visit to compare with.
function sinceItems(goodBills = new Set()) {
  const prev = S.prevVisit ? +new Date(S.prevVisit) : 0, now = Date.now(), month = now - 30 * 864e5;
  const news = !!prev && now - prev >= 3 * 36e5;   // a visit a few hours ago is the same visit, for this
  if (!news) return null;
  const since = Math.max(prev, month), acted = new Map(myActions().filter(a => a.hearing_id).map(a => [a.hearing_id, a.kind]));
  const DID = { email: 'you emailed the chair', testimony: 'you testified', attend: 'you went', share: 'you shared it' }, per = new Map();
  const add = x => { const o = per.get(x.b.id); if (!o || (x.you && !o.you) || (x.you === o.you && x.t > o.t)) per.set(x.b.id, x); };
  for (const h of S.hearings) {
    const b = S.bills.find(x => x.id === h.bill_id); if (!b || goodBills.has(b.id)) continue;
    const num = spaced(b.bill_number), held = new Date(h.scheduled_at) <= now, o = held ? outcomeOf(h) : null, t = o && +new Date(o.reported_at || h.scheduled_at);
    if (o?.outcome && t > since) {
      const said = { passed: 'passed it', passed_amended: 'passed it with changes', deferred: 'put it on hold', recommitted: 'sent it back for more work' }[o.outcome];
      const k = acted.get(h.id);
      const good = sideOf(b) === 'against' ? o.outcome === 'deferred' : /passed/.test(o.outcome);   // good news goes the person's way
      if (said) add({ b, t, h, good, you: !!k, lead: good ? 'circle-check' : /passed/.test(o.outcome) ? 'arrow-right' : 'archive', text: `${who(h.committee)} ${said}${k ? ` (${DID[k] || 'you acted'})` : ''}.${/passed/.test(o.outcome) ? ' ' + nextWords(b) : ''}`.trim() });   // the result, and what comes next (R-126)
    } else if (!held && h.status === 'scheduled' && h.notice_posted_at && +new Date(h.notice_posted_at) > since && alive(b)) {
      const d = dayWord(h.scheduled_at); add({ b, t: +new Date(h.notice_posted_at), lead: 'calendar', text: `${num} has a hearing ${/^(today|tomorrow)/.test(d) ? d : 'on ' + d}.` });
    }
  }
  for (const b of S.bills) if (!goodBills.has(b.id) && (b.stage === 'enacted' || b.stage === 'governor') && b.last_action_date && hiT(b.last_action_date) > since)
    add({ b, t: hiT(b.last_action_date), good: sideOf(b) !== 'against', you: myActions().some(a => a.bill_id === b.id), lead: sideOf(b) !== 'against' ? 'circle-check' : 'arrow-right', text: b.stage === 'enacted' ? 'It became law.' : 'It passed the House and Senate and is on the Governor’s desk.' });
  return [...per.values()].sort((p, q) => (q.you - p.you) || (q.t - p.t)).slice(0, 3);
}
// gn: what goodNewsBlock drew this time. inCards: the bills drawn as action cards below (their new hearings are said there).
function sinceStrip(inCards = new Set(), gn = { liveBills: new Set(), goodShown: false }) {
  const loopB = S.hmLoopB || new Set(), all = sinceItems(gn.liveBills)?.filter(x => !(x.lead === 'calendar' && loopB.has(x.b.id))); if (!all) return '';
  // A hearing already drawn as a card below is counted in one line, not repeated as a row.
  const items = all.filter(x => !(x.lead === 'calendar' && inCards.has(x.b.id))), carded = all.length - items.length;
  const d = new Date(S.prevVisit || Date.now()), days = Math.round((hiT(hstDay(Date.now())) - hiT(hstDay(d))) / 864e5);
  const when = days <= 1 ? 'yesterday' : days < 7 ? d.toLocaleDateString('en-US', { timeZone: HST, weekday: 'long' }) : `your last visit`;
  const name = myName(), seen = resultsSeen();
  // The good news cards above greet the person when they are there, so the greeting is said once (A-14).
  const hi = gn.goodShown ? '' : `Aloha${name ? `, ${esc(name)}` : ''}.`;
  // A committee's yes on a hearing they acted on, seen for the first time, gets the small burst (the rows' own; the good news
  // cards burst instead, so two bursts do not land at once).
  S.hmBurst = gn.goodShown ? null : items.find(x => x.you && x.good && x.h && !seen.has(x.h.id))?.h.id || null;
  if (!items.length && carded) return `<section class="hm-since quiet" aria-label="Since your last visit"><p>${hi ? `<b>${hi}</b> ` : ''}Since ${esc(when)}, ${carded === 1 ? 'a hearing was' : `${carded} hearings were`} set on your issues. ${carded === 1 ? 'It’s' : 'They’re'} below.</p></section>`;
  if (!items.length) {
    if (gn.goodShown) return '';   // the good news cards say what there is; "nothing new" beside them would contradict them
    const next = S.hearings.filter(h => h.status === 'scheduled' && new Date(h.scheduled_at) > Date.now() && S.bills.some(b => b.id === h.bill_id) && !loopB.has(h.bill_id)).sort((p, q) => p.scheduled_at.localeCompare(q.scheduled_at))[0];
    const nb = next && S.bills.find(b => b.id === next.bill_id);
    // "Next:" only when no card below already says what is next: on a Tuesday it named the soonest hearing while the first
    // card was the soonest deadline, a different bill (the review of R-222, A-14).
    const say = nb && !inCards.size;
    // On a hearing day "Nothing new on your issues" read wrong (R-212 #7): the day's hearing leads instead; when its card is
    // below, the line points there rather than repeating the card's bill and hour (A-14).
    if (next && nb && hstDay(next.scheduled_at) === hstDay(Date.now()))
      return `<section class="hm-since quiet" aria-label="Since your last visit"><p>${hi ? `<b>${hi}</b> ` : ''}${inCards.has(nb.id) ? `No news since ${esc(when)}. Today’s hearing is below.` : `Today: ${esc(nick(nb) || spaced(nb.bill_number))} has its hearing at ${esc(timeWord(next.scheduled_at))}.`}</p></section>`;
    return `<section class="hm-since quiet" aria-label="Since your last visit"><p><b>${hi}</b> Nothing new on your issues since ${esc(when)}.${say ? ` Next: ${esc(nick(nb) || spaced(nb.bill_number))}, hearing ${esc(dayWord(next.scheduled_at))}.` : ''}</p></section>`;
  }
  // On a phone one row, so the day's actions stay near the top (A-1). The others are in What's new below, which skips only
  // the bills shown here.
  const shown = phoneNow() ? items.slice(0, 1) : items;
  S.hmSinceShown = new Set(shown.map(x => x.b.id));
  return `<section class="hm-since" aria-labelledby="hm-since-h"><h2 id="hm-since-h">${hi ? `<span>${hi}</span> ` : ''}Since ${esc(when)}:</h2>
    <div class="rows">${shown.map(x => row({ lead: x.lead, title: esc(nick(x.b) || spaced(x.b.bill_number)), sub: esc(x.text), href: billPath(x.b), cls: x.you && x.good ? 'hm-you' + (x.h && x.h.id === S.hmBurst ? ' hm-youburst' : '') : '' })).join('')}</div>
    ${carded ? `<p class="meta">${carded === 1 ? 'A new hearing is' : `${carded} new hearings are`} in your list below.</p>` : ''}</section>`;
}
// wire() for the good news. A card that has just appeared gets the small burst, once, staggered so two do not land on one
// another (C-7); a law gets its full-screen moment instead, once. What was drawn is remembered here, not when drawn, so a
// redraw never bursts it again. A reason line is remembered as seen and kept for this visit. Returns the law shown, if any.
function wireGood() {
  const gd = S.hmGnDraw; S.hmGnDraw = null;
  if (!gd) return null;
  const isNew = new Set(gd.fresh), seen = momentsSeen(), shown = momentsShown();
  if (gd.reason.length) { gd.reason.forEach(x => { seen.add(x.key); S.hmKeep.add(x.key); }); putIds(MSEEN_KEY, seen); }
  if (gd.cards.length || gd.reason.length) { [...gd.cards, ...gd.reason].forEach(x => shown.add(x.key)); putIds(MSHOWN_KEY, shown); }
  gd.fresh.forEach(() => logAct('moment'));   // counted privately, kind only (migration 106)
  // The card is looked up when the burst is due, in the page as it is then: a redraw in between must not burst the old copy.
  gd.cards.filter(x => isNew.has(x.key) && x.kind !== 'law').forEach((x, i) => later(() => {
    const el = document.querySelector(`#main [data-gn-key="${CSS.escape(x.key)}"] .hm-gnic`); if (el) cheer('goodnews', el, 12, 52, { side: 'on', size: 48 }); }, i * 350));
  return [...gd.cards, ...gd.reason].find(x => x.kind === 'law' && isNew.has(x.key)) || null;
}
// "Got it" removes one card: it fades, the page is drawn again, and the next waiting card takes its place (it bursts as it
// appears). The focus goes to the next card's button, so a keyboard or screen-reader user does not land at the top.
function wireGotIt(root) {
  root.querySelectorAll('[data-gn-got]').forEach(el => el.onclick = () => {
    if (el.disabled) return; el.disabled = true;
    const k = el.dataset.gnGot, gone = momentsSeen(); gone.add(k); putIds(MSEEN_KEY, gone); S.hmKeep.delete(k);
    const li = el.closest('.hm-gn'); li?.classList.add('gn-out');
    later(() => { if (li?.isConnected) { S.hmGnFocus = true; app.render(); } }, 220);
  });
  if (S.hmGnFocus) { S.hmGnFocus = false; (root.querySelector('[data-gn-got]') || document.getElementById('main'))?.focus({ preventScroll: true }); }
}

// ---------------- an unfinished testimony (R-068) ----------------
// "I'll finish later" used to leave no trace: the letter was saved, but nothing said so. Home names it first, while its
// hearing is still ahead, and one tap reopens the walkthrough where they left it.
// skip: hearings another card on the page already offers to finish (version A's Now card, R-187; today's two full cards
// and a followed suggestion, R-189: A-14, A-3).
// When it can still be sent, as the one-line rows say it (actRow): "hearing today" alone left a first-day visitor unsure
// whether a letter was already too late (the review of R-212 #15).
const dueWords = h => { const d = dueInfo(h); return d?.late ? `late testimony still accepted until the hearing ${dayWord(h.scheduled_at)} at ${timeWord(h.scheduled_at)}` : d ? d.text.replace(/^T/, 't') : `hearing ${dayWord(h.scheduled_at)}`; };
function draftRows(skip = new Set()) {
  let drafts = {}; try { drafts = JSON.parse(localStorage.getItem('hiphi_me') || '{}')?.drafts || {}; } catch { /* private mode */ }
  return Object.keys(drafts).filter(id => !skip.has(id)).map(anyHearing).filter(h => h && new Date(h.scheduled_at) > Date.now()).map(h => ({ h, b: anyBill(h.bill_id) })).filter(x => x.b && !didKind(x.b, x.h, 'testimony')).slice(0, 2);
}
function draftsCard(skip = new Set()) {
  const rows = draftRows(skip);
  if (!rows.length) return '';
  return `<section class="card hm-draft" aria-labelledby="hm-draft-h"><h2 id="hm-draft-h">${icon('notebook-pen')}<span>Finish your testimony</span></h2>
    ${rows.map(({ b, h }) => `<p class="small">${esc(nick(b) || spaced(b.bill_number))} · ${esc(dueWords(h))}. Your letter is saved.</p>
      ${btn('Finish sending it', { kind: 'primary', sm: true, icon: 'arrow-right', attrs: { 'data-helper': h.id, 'data-bill': b.id } })}`).join('')}</section>`;
}

// ---------------- what you did, until the committee decides (X10-2, R-180) ----------------
// After testimony or an email to the chair about a hearing, Home leads with it until the committee's decision is in: what
// they did, when the committee hears it ("today" on the day itself, never "Fri"), and its video. The decision then shows
// where results always do ("Since you were here", "What happened after you acted"), so nothing is said twice. It reads
// only this browser's own marks (myActions): nothing new is asked of the server. A hearing that already has a card on the
// page (an action card done while here, a plan to go) is left to that card (A-14). GOV.UK's confirmation pattern: end on
// the success and say what happens next (C-6). Three days after a hearing with no decision yet, the row steps down to
// "What happened after you acted", which keeps waiting for it, so the top of Home stays for what is coming.
const LOOP_DID = { testimony: 'You sent testimony on', email: 'You emailed the chair about' };
function loopItems(skip) {
  const now = Date.now(), by = new Map();
  for (const a of myActions()) {
    if (!LOOP_DID[a.kind] || !a.hearing_id || skip.has(a.hearing_id)) continue;
    const h = anyHearing(a.hearing_id), b = h && anyBill(a.bill_id);
    if (!b || outcomeOf(h) || !alive(b) || new Date(h.scheduled_at).getTime() < now - 3 * 864e5) continue;
    // An email with testimony still open leaves the hearing's card on Home, marked "Emailed" (R-212 #14): said once (A-14).
    if (a.kind === 'email' && !settledOn(b, h)) continue;
    if (!by.has(h.id) || a.kind === 'testimony') by.set(h.id, { b, h, kind: a.kind });
  }
  return [...by.values()].sort((p, q) => p.h.scheduled_at.localeCompare(q.h.scheduled_at)).slice(0, 2);
}
function loopRow({ b, h, kind }) {
  const now = Date.now(), at = new Date(h.scheduled_at).getTime(), today = hstDay(at) === hstDay(now), off = h.status === 'cancelled', v = off ? null : streamOf(h);
  const name = nick(b), num = spaced(b.bill_number);
  const when = off ? `The hearing on ${dateLong(h.scheduled_at)} was cancelled. If it’s set again, it shows here.`
    : at > now ? `The committee hears it ${today ? 'today' : dayWord(h.scheduled_at)} at ${timeWord(h.scheduled_at)}.`
    : `The committee heard it ${today ? 'today' : dateLong(h.scheduled_at)}. We’ll show what they decide here.`;
  // The video: live on the day, the recording after it, and before the day the channel it will stream on (as the
  // walkthrough's Mahalo offers it).
  const label = !v ? '' : v.state === 'live' ? 'Watch live now' : v.state === 'after' ? v.label : today ? 'Watch it live' : 'Watch it live on YouTube';
  return `${row({ lead: 'circle-check', title: esc(`${LOOP_DID[kind]} ${name || num}`), sub: esc(name ? `${num} · ${when}` : when), href: billPath(b), cls: 'hm-you' })}
    ${v ? `<div class="hm-loopx">${btn(label, { kind: 'text', sm: true, icon: 'play', iconEnd: 'external-link', href: v.url, attrs: { target: '_blank', rel: 'noopener' } })}</div>` : ''}
    ${friendLine({ b, h, kind })}`;
}
// Ask a friend, on a bill they acted on, while its hearing is ahead (R-205 B4; Nate 10/7: the tracker can recommend sharing
// within the app). One quiet line under what they did; "Not now" hides it for that hearing, and once they have shared it,
// it never shows again (Nate 10/7: "Do not ask them to keep sharing after they've done it"). The deadlines are one to three
// days, so a return visit before them is the second-best moment after the Mahalo.
const ASKF_NO = 'hiphi_askf_no';
const askfNo = () => { try { return JSON.parse(localStorage.getItem(ASKF_NO) || '[]'); } catch { return []; } };
function friendLine({ b, h, kind }) {
  // Shared already, and testimony closes today or tomorrow: the one reminder for the friends they asked (R-212 #35).
  const rw = remindWhen(b, h);
  if (rw) return `<div class="hm-askf"><p>${esc(`Testimony closes ${rw} at ${timeWord(h.testimony_deadline)}. Send your friends a reminder?`)}</p><div class="btnrow">${btn('Remind your friends', { kind: 'text', sm: true, iconEnd: 'chevron-right', attrs: { 'data-hm-remind': `${b.id}|${h.id}` } })}${btn('Not now', { kind: 'text', sm: true, attrs: { 'data-hm-remno': `${h.id}|${rw}` } })}</div></div>`;
  if (!b || !h || h.status === 'cancelled' || new Date(h.scheduled_at) <= Date.now() || didKind(b, h, 'share') || askfNo().includes(h.id)) return '';
  // "today at 3:00 PM" for the person reading it now (the review: a deadline hours away read as a calendar date). One icon,
  // on the button (A-14).
  const due = h.testimony_deadline && new Date(h.testimony_deadline) > Date.now() ? h.testimony_deadline : null;
  const say = due ? `Testimony is open until ${dayWord(due).replace(/\s*\(.*\)$/, '')} at ${timeWord(due)}. Know someone who’d write too?` : 'Know someone who’d speak up too?';
  return `<div class="hm-askf"><p>${esc(say)}</p><div class="btnrow">${btn('Ask a friend to speak up', { kind: 'secondary', sm: true, icon: 'share-2', attrs: { 'data-hm-askf': `${b.id}|${h.id}|${kind}` } })}${btn('Not now', { kind: 'text', sm: true, attrs: { 'data-hm-askno': h.id } })}</div></div>`;
}
// Version A's Home has no "What you did" (pub/a/home.js), so there it is a card of its own, for the soonest such hearing.
function friendCard() {
  const x = loopItems(new Set()).find(i => friendLine(i));
  return x ? `<section class="card hm-askfc" aria-label="Ask a friend">${row({ lead: 'circle-check', title: esc(`${LOOP_DID[x.kind]} ${nick(x.b) || spaced(x.b.bill_number)}`), href: billPath(x.b), cls: 'hm-you' })}${friendLine(x)}</section>` : '';
}
// skip: the hearings already drawn as their own card on this page. Sets S.hmLoopB, the bills it names, so the rest of Home
// leaves them out ("Since you were here", "What's new", "What happened after you acted").
// Someone who acted from a shared link and came straight here (bill.js homeAfterAct) skipped the story of the bill: it is
// offered in one quiet line, until they open it.
function loopCard(skip = new Set()) {
  const items = loopItems(skip);
  S.hmLoopB = new Set(items.map(x => x.b.id));
  if (!items.length) return '';
  const w = wiz(), learn = w.viaHome && !w.viaLearned && items.find(x => x.b.id === w.viaId);
  return `<section class="hm-loop" aria-labelledby="hm-loop-h"><h2 id="hm-loop-h" class="sr">What you did</h2>
    <div class="rows">${items.map(loopRow).join('')}</div>
    ${learn ? `<p class="hm-looplearn">${icon('sparkles')}<span>New to this? <a href="#/learn/story/${esc(learn.b.id)}" data-hm-learn="1">See how a bill becomes law</a>, about a minute.</span></p>` : ''}</section>`;
}

// ---------------- keep it on your phone (R-067) ----------------
// A later visit's full page since R-237 (pub/nextask.js 'phone'), no longer a card here.

// ---------------- things to do ----------------
// Bills the person follows that are waiting for a hearing and running out of time (three weeks or less). The ask
// itself lives on the bill page, so the rules match that page: only where HIPHI wants the bill heard (for a bill
// HIPHI opposes, no hearing is the good outcome), only while a chair is known, and not once the person has asked.
// Someone who sees the bill differently from HIPHI is not handed HIPHI's ask.
const ASK_DAYS = 21;
const askList = () => S.early ? [] : waitingBills(S.bills).filter(({ b, st }) => st.deadline.days <= ASK_DAYS && !/oppose/.test(b.hiphi_position || '')
  && agrees(b) !== false && chairContacts(st.committee).length && !askedChair(b, st.committee));
// One idea once, for the calm Home's card (pub/calm/home.js; A-14; the review of R-222: "Disposable e-cigarette ban" was a
// card for HB 2121 and, a few lines down, a hearing ask for its Senate twin SB 2175, with opposite news). Twins by the
// companion link or by the same nickname in the other chamber, as the twin cards (R-131). Today's Home keeps every ask:
// there the twin's ask was the only way from Home to that bill (x10_close_loop); the calm Home says it on the issue's row.
export const sameIdea = (a, b) => a.id !== b.id && (companionsOf(a).includes(b.bill_number) || companionsOf(b).includes(a.bill_number)
  || (!!nick(a) && nick(a) === nick(b) && (a.bill_number || '')[0] !== (b.bill_number || '')[0]));
export function oneIdeaAsks(cards = []) {
  const out = [];
  for (const x of askList()) if (!cards.some(c => sameIdea(c.b, x.b)) && !out.some(y => sameIdea(y.b, x.b))) out.push(x);
  return out;
}
const daysLeft = d => d <= 0 ? 'Last day' : `${plural(d, 'day')} left`;
// A bill waiting on several committees at once, in the word list's words (C-15): "three Senate committees: Agriculture and
// Environment; Health and Human Services; and Economic Development and Tourism". Joined with "and" alone, three names that
// each hold an "and" could not be told apart (the review of R-222). '' for one committee.
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
function jointWhere(code) {
  const cs = codesOf(code).map(c => S.committees[c]).filter(Boolean); if (cs.length < 2) return '';
  const names = cs.map(c => c.name), last = names.pop();
  return `${NUM[cs.length + 0] || cs.length} ${CHAMBER_NAME[cs[0].chamber] || ''} committees: ${names.length === 1 ? `${names[0]}, and ${last}` : `${names.join('; ')}; and ${last}`}`.replace(/\s+/g, ' ');
}
function askCard({ b, st }, primary) {
  const dl = st.deadline, where = cmteLabel(st.committee), chairs = chairContacts(st.committee).length > 1 ? 'chairs' : 'chair';
  return `<article class="card hm-ask" aria-labelledby="hm-ask-${esc(b.id)}">
    <div class="hm-askrow">${chip(daysLeft(dl.days), dl.days <= 7 ? 'warn' : '', 'hourglass')}${posChip(b)}</div>
    <h3 class="hm-askt" id="hm-ask-${esc(b.id)}">${esc(headline(b, 200))}</h3>
    <p class="meta">${esc(spaced(b.bill_number))}</p>
    <p class="small hm-askwhy">Waiting for a hearing in ${esc(jointWhere(st.committee) || (/^the /.test(where) ? where : 'the ' + where))}. If it is not heard by ${esc(dateLong(dl.date + 'T12:00:00-10:00'))}, it can’t pass this year.</p>
    <div class="btncol">${btn(`Ask the ${chairs} for a hearing`, { kind: primary ? 'primary' : 'secondary', icon: 'mail', full: true, href: billPath(b), attrs: { 'data-hm-ask': b.bill_number, 'data-hm-act': '1' } })}</div>
  </article>`;
}
// Past the first two, things to do are one line each and open the bill page, where the same action lives. Fourteen
// full cards made Home a 7,000px wall on a phone and 5,600px on a laptop (assessment 9/19).
// A row past its written deadline is still a thing to do (late testimony is accepted until the hearing), so it says that,
// not a red "deadline passed" inside "things you can do" (the fresh-eyes review of R-190; version A's words).
const actRow = x => { const d = dueInfo(x.h);
  const due = d?.late ? `Late testimony still accepted · hearing ${dayWord(x.h.scheduled_at)} at ${timeWord(x.h.scheduled_at)}` : d ? d.text : hearingText(x.h);
  return row({ lead: billLead(x.b) || 'landmark', title: esc(headline(x.b, 200)), href: billPath(x.b), attrs: { 'data-hm-act': '1' },
    sub: `${esc(spaced(x.b.bill_number))} · <span class="hm-due${d?.tone && !d.late ? ' ' + d.tone : ''}">${esc(due)}</span>` }); };
// One line per bill that needs a hearing, its topic's icon like the testimony rows. same: every row shares one cut-off,
// said once over the rows instead of "14 days left" on each (A-14; the review of R-190 counted 13 in a row).
const askRow = ({ b, st }, same = false) => row({ lead: billLead(b) || 'hourglass', title: esc(headline(b, 200)), href: billPath(b), attrs: { 'data-hm-act': '1' },
  sub: `${esc(spaced(b.bill_number))}${same ? '' : ` · <span class="hm-due${st.deadline.days <= 7 ? ' warn' : ''}">${esc(daysLeft(st.deadline.days))}</span>`}` });
const oneCutoff = asks => asks.length > 1 && asks.every(x => x.st.deadline.date === asks[0].st.deadline.date) ? asks[0].st.deadline : null;
const cutoffLine = (d, n) => `<p class="small hm-cutoff">${icon('hourglass')}<span>${n === 2 ? 'Both' : `All ${n}`} need a hearing by ${esc(dateLong(d.date + 'T12:00:00-10:00'))} or can’t pass this year.</span></p>`;
// Past the first two, every other thing to do is one line, all of them shown: nothing to do waits behind a closed toggle
// (Nate 10/6, R-190: "not hide more actions beneath a collapsed field"). One line each keeps the page short.
const moreRows = (id, rows) => `<div id="hm-${id}" class="rows hm-more">${rows.join('')}</div>`;
// Open actions first (two cards, then one line each), then up to two "ask the chair" cards. calm: no card is singled out
// (Home right after a first action from a shared link, R-190).
function todoBlock(cards, asks, { calm = false, sub = false } = {}) {
  const first = calm ? null : cards.find(x => !settledOn(x.b, x.h)), rest = cards.slice(2), arest = asks.slice(2);
  // The first card says how many are due the same day (Layout A's Now card, R-131): "1 of 3 due today".
  const dayOf = x => x.h.testimony_deadline ? hstDay(x.h.testimony_deadline) : '';
  const ofN = x => { if (x !== first || !dayOf(x)) return ''; const n = cards.filter(y => !settledOn(y.b, y.h) && dayOf(y) === dayOf(x)).length; return n > 1 ? `1 of ${n} due ${dayWord(x.h.testimony_deadline).replace(/ at .*$/, '')}` : ''; };
  const card = x => actionCard(x.b, x.h, { focus: x === first, why: S.hmCardMoments?.get(x.b.id)?.text, ofN: ofN(x), twin: S.hmTwins?.get(x.b.id) || null });
  return `${cards.length ? `<section class="hm-now" aria-labelledby="hm-now-t"><h2 id="hm-now-t" class="sr">Do this now</h2>
      ${cards.slice(0, 2).map(card).join('')}
      ${rest.length ? moreRows('rest', rest.map(actRow)) : ''}</section>` : ''}
    ${asksSec(cards, asks, arest, calm, sub)}`;
}
// sub: a part of the list under "N things you can do this week" (Home right after the first visit), so its heading is one
// step down, not a second list beside it (A-13; the review of R-190).
const asksSec = (cards, asks, arest = asks.slice(2), calm = false, sub = false) => { if (!asks.length) return '';
  const h = sub ? 'h3' : 'h2', cut = oneCutoff(arest);
  return `<section class="hm-sec hm-asks${sub ? ' hm-asks-sub' : ''}" aria-labelledby="hm-asks-t"><${h} id="hm-asks-t">${asks.length === 1 ? 'A bill that needs a hearing' : 'Bills that need a hearing'}</${h}>
      <p class="small hm-asksub">The committee chair decides which bills get a hearing. A short, polite note helps.</p>
      ${asks.slice(0, 2).map((x, i) => askCard(x, !calm && !cards.length && !i)).join('')}
      ${arest.length ? `${cut ? cutoffLine(cut, arest.length) : ''}${moreRows('asks', arest.map(x => askRow(x, !!cut)))}` : ''}</section>`; };
// Home's top grouped by topic: the home test's second version (R-135, variant.js 'home'). By topic, the six the first
// visit's first screen offers, not by issue: 55 of the 91 issues share their name with one of their bills, so an issue
// heading would repeat the card title under it most of the time (A-14). Each topic with something to do is a section, the
// one with the soonest deadline first (the cards come in deadline order). As in today's version, only the two soonest
// things are full cards and everything else is one line (the review 10/3: one full card per topic made a later bill a
// card and a sooner one a line, and three main buttons against two), so the test measures the grouping and nothing else.
// Every topic with something to do shows (R-190: they folded under "Show N more topics" past the third). The cards under a
// topic heading leave out their own topic line. The asks for a hearing stay as they are.
function issueBlock(cards, asks) {
  const groups = new Map();
  for (const x of cards) { const t = issueOf(x.b), k = t ? t.key : ''; if (!groups.has(k)) groups.set(k, { t, xs: [] }); groups.get(k).xs.push(x); }
  const list = [...groups.values()].sort((a, b) => (a.t ? 0 : 1) - (b.t ? 0 : 1)), first = cards.find(x => !settledOn(x.b, x.h)), full = new Set(cards.slice(0, 2));
  const sec = (g, n) => { const id = `hm-iss-${n}`, big = g.xs.filter(x => full.has(x)), small = g.xs.filter(x => !full.has(x));
    return `<section class="hm-iss" aria-labelledby="${id}"><h2 class="hm-isst" id="${id}">${icon(g.t ? issueIcon(g.t.icon) : 'landmark')}<span>${esc(g.t ? g.t.key : 'Other bills you follow')}</span></h2>
      ${big.map(x => actionCard(x.b, x.h, { focus: x === first, why: S.hmCardMoments?.get(x.b.id)?.text, twin: S.hmTwins?.get(x.b.id) || null, noTopic: !!g.t })).join('')}
      ${small.length ? `<div class="rows">${small.map(actRow).join('')}</div>` : ''}</section>`; };
  return `${cards.length ? `<div class="hm-now hm-byissue">${list.map(sec).join('')}</div>` : ''}
    ${asksSec(cards, asks)}`;
}

// Why a suggestion is shown, in words: the biggest part of its score (rank.js). Empty when only the deadline would
// be left to say, which the card already shows.
const reasonFor = b => reasonOf(b);
// A suggestion card: Follow and "Not for me" always; the reason line only when it says something the card does
// not already say (a bare "needs voices this week" just repeats the heading and the deadline).
const sugCard = (b, h) => actionCard(b, h, { suggest: true, why: reasonFor(b) });
// The suggestion stays put for the rest of the visit once shown, even after Follow (so it does not leap into
// "Do this now" under the person's finger); a fresh visit to Home places it with the other cards.
function keptSuggestion() {
  if (!S.hmSug) return null;
  const b = anyBill(S.hmSug.b), h = anyHearing(S.hmSug.h);
  return b && h && !dismissed().has(b.id) && new Date(h.scheduled_at) > Date.now() ? { b, h } : null;
}
// Home's one suggestion is Find's first (the same short list), unless it is already on Home some other way.
function pickSuggestion(skip) {
  const r = suggestionList(4).find(x => x.st?.hearing && !skip.has(x.b.id));
  if (r) noteShown([r], 'home');
  return r ? { b: r.b, h: r.st.hearing } : null;
}

// ---------------- in session, following bills ----------------
function followView(si) {
  const welcome = welcomed();
  let sug = welcome ? null : keptSuggestion();
  const all = openActions(S.bills, S.hearings).filter(x => !(sug && x.b.id === sug.b.id));
  // Anything already done when the person arrived on Home folds into "Done this week", so the page opens on what is
  // still open. A card finished while they are here stays where it was, in its done state: nothing jumps under a finger.
  const arrived = S.hmArrived || new Set(), wasDone = x => KINDS.some(k => arrived.has(doneKey(x.b.id, x.h.id, k)));
  const folded = all.filter(x => settledOn(x.b, x.h) && wasDone(x));
  let cards = all.filter(x => !folded.includes(x));
  // Twin bills as one card (R-131, the assessment's P7): a House bill and its Senate twin both open are one card, the
  // sooner deadline leading and the twin named on it (the review 9/28: the two "Disposable e-cigarette ban" bills got two cards
  // with opposite asks on one Home). actionCard reads the twin from S.hmTwins.
  cards = twinCards(cards);
  const open = cards.filter(x => !settledOn(x.b, x.h)), asks = askList(), total = open.length + asks.length;
  const inCards = new Set(all.map(x => x.b.id));
  if (!welcome) {
    if (!sug && total < 2) sug = pickSuggestion(new Set([...inCards, ...asks.map(x => x.b.id)]));
    S.hmSug = sug ? { b: sug.b.id, h: sug.h.id } : null;
    if (sug) inCards.add(sug.b.id);
  }
  return welcome ? welcomeView(si, { cards, asks, total }) : returnView(si, { cards, asks, open, total, folded, sug, inCards });
}

// Twins by the companion link, or by the same nickname in the other chamber (the links are often not set yet). Sets
// S.hmTwins (the leading card's bill id -> its twin) and returns the cards without the twins.
function twinCards(cards) {
  S.hmTwins = new Map();
  for (const x of cards) {
    if ([...S.hmTwins.values()].includes(x) || S.hmTwins.has(x.b.id)) continue;
    const nums = companionsOf(x.b), ch = b => (b.bill_number || '')[0];
    const t = cards.find(y => y !== x && !S.hmTwins.has(y.b.id) && (nums.includes(y.b.bill_number) || (nick(x.b) && nick(x.b) === nick(y.b) && ch(x.b) !== ch(y.b))));
    if (t) S.hmTwins.set(x.b.id, t);
  }
  const folded = new Set([...S.hmTwins.values()]);
  return cards.filter(x => !folded.has(x));
}

// The profile ask on Home is one quiet line (R-222, Nate 10/10 "accept all"): the form sat inside the list of things to do,
// second block, and first in a quiet week. Its button opens the same box in the sheet (alerts.js openAlertsSheet: the same
// fields, consent words and saving), so where consent is asked moves, not its words. The full card stays on the Mahalo after
// an action (bill.js, helper.js), where a yes is likeliest. Core's rules still decide when (nudge(): once a visit, quiet
// after "Not now"). After a yes, the card's own confirmation shows here once, since it says what to do next (tap the link).
function profileLine(kind = S.nudge) {
  if (!kind) return '';
  if (S.nudgeText || S.nudgeSent) return nudgeCard(kind);
  if (S.session) return '';
  abSeen('save');   // where the test's two versions differ on screen: the line's button
  const prof = profileAsk(), ni = followedIssues().length;
  // Home ends on a wish, not a worry (R-295, gap 8: "Want your issues on your phone too?"); on a phone, the other way round.
  const want = ni ? `your ${ni === 1 ? 'issue' : 'issues'}` : S.watch.size ? 'the bills you follow' : 'what you’ve done', other = window.matchMedia?.('(pointer: coarse)').matches ? 'laptop' : 'phone';
  const text = prof ? `Want ${want} on your ${other} too?` : 'Hearings are set about two days ahead.';
  return `<p class="hm-profline">${icon(prof ? 'user-round-plus' : 'bell')}<span>${esc(text)}</span>${btn(prof ? PROFILE_H : 'Get alerts', { kind: 'text', sm: true, cls: 'hm-profbtn', attrs: { 'data-hm-prof': kind } })}</p>`;
}
function wireProfileLine(root) {
  root.querySelectorAll('[data-hm-prof]').forEach(el => el.onclick = () => {
    // "Welcome back" seconds after the first visit read wrong (the review of R-222): on the first-day Home it is the follow's words.
    const kind = el.dataset.hmProf, k = kind === 'back' && welcomed() ? 'follow' : ['action', 'intro', 'back'].includes(kind) ? kind : 'follow', prof = profileAsk();
    const ni = followedIssues().length, na = myActions().length, nb = S.watch.size;
    const things = `${ni ? plural(ni, 'issue') : plural(nb, 'bill')}${na ? ` and ${plural(na, 'action')}` : ''}`;
    openAlertsSheet({ source: kind === 'action' ? 'action' : 'home', profile: prof ? k : '', lede: prof ? profileLede(k, { things, many: ni > 1 }) : '',
      onNo: () => declineNudge(), onDone: r => { if (r.kind === 'phone') S.nudgeText = r.phone; else S.nudgeSent = r.email; }, onClose: () => app.render() });
  });
}

// Later visits: the heading counts what can really be done, asks for a hearing included, so a follower is never told
// "all caught up" while a bill of theirs is running out of time.
function returnView(si, { cards, asks, open, total, folded, sug, inCards }) {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: HST });
  const live = S.bills.filter(alive).length;
  const h1 = total ? `${plural(total, 'thing')} you can do this week` : live || cards.length || folded.length ? 'You’re all caught up' : 'The bills on your issues have finished for this session';
  // Nothing open: everything done (the islands), nothing needs a voice yet, or every bill has finished.
  let quiet = '';
  if (!total) {
    quiet = cards.length || folded.length
      ? empty({ art: islands(myIsland()), text: 'You’ve done everything on your list this week. Mahalo! New hearings usually post by Friday.' })
      : live ? `<p class="lede">Nothing needs you right now. When one of the ${live === 1 ? 'bill' : `${n(live)} bills`} on your issues has a hearing, a simple way to help shows up here.</p>`
      : `<div class="hm-quiet"><p class="lede">Their record stays in My issues. Other bills are still moving and need voices.</p>${btn('Find bills still moving', { kind: sug ? 'secondary' : 'primary', icon: 'search', href: '#/find' })}</div>`;
  }
  S.hmSinceShown = new Set(); S.hmCardMoments = new Map();
  // Hearings they plan to go to (R-142): today's or tomorrow's at the top, where the day's plan belongs; later ones in the
  // side column. A card already drawn on this page carries its own "How to get there", so it is not said twice (A-14).
  const plans = goingPlans(new Set(cards.map(x => x.h.id))), goSoon = goingCard(plans.filter(p => p.soon)), goLater = goingCard(plans.filter(p => !p.soon));
  // What they did and when the committee hears it (X10-2), but not for a card still drawn in place below (one done while
  // they were here) or a plan to go, each of which says it already.
  const loop = loopCard(new Set([...cards.map(x => x.h.id), ...plans.map(p => p.h.id)]));
  // The good news cards (goodNewsBlock) come under the plan to go and above the rest of what happened; the since rows and
  // the side column leave out whatever they say (A-14).
  const gn = goodNewsBlock(new Set(cards.slice(0, 2).map(x => x.b.id))), wide = wideNow();
  const since = sinceStrip(inCards, gn);
  // A bill outside their issues that needs voices shows only when nothing of theirs is open: then it is the one thing on
  // offer and goes where things to do go. Beside a list of their own it was a second ask (R-222; Find has the rest).
  // Decided by what is drawn, not by the count, so it does not appear when the person finishes their last card in place.
  const sugInMain = !cards.length && !asks.length;   // (the strip, above, also decided which moments are a card's reason line)
  // The home test (R-135): met where its versions differ, two or more things to do.
  if (cards.length >= 2) abSeen('home');
  const byIssue = armOf('home') === 'by-issue';
  const sugHtml = sug && sugInMain ? `<section class="hm-sec" aria-labelledby="hm-sug"><h2 id="hm-sug">A bill that still needs voices</h2>
      ${sugCard(sug.b, sug.h)}
      ${btn('More bills that need voices', { kind: 'text', iconEnd: 'chevron-right', href: '#/find', cls: 'hm-link' })}</section>` : '';
  // A saved letter whose hearing is drawn below as a full card is left to that card: its main button already says "Finish
  // sending your testimony" (R-189, A-14, A-3). Full cards are the first two either way Home's top is drawn, and the
  // suggestion once followed (before that it leads with Follow). A letter for a bill further down, as one line or folded,
  // keeps its own card, so it is never left unmentioned.
  const drawn = new Set([...cards.slice(0, 2), ...(sugHtml && S.watch.has(sug.b.id) ? [sug] : [])].map(x => x.h?.id));
  return `<div class="hm hm-follow">
    ${accountCards()}
    <div class="cols"><div class="hm-main">
      ${draftsCard(drawn)}${goSoon}${wide ? '' : gn.html}${since}${loop}<header class="hm-head"><p class="eyebrow">${esc(today)}</p><h1 class="hero">${esc(h1)}</h1>${quiet}</header>
      ${byIssue ? issueBlock(cards, asks) : todoBlock(cards, asks)}
      ${folded.length ? `<details class="hm-fold"${S.hmOpen.fold ? ' open' : ''}><summary><h2 class="hm-foldt">${icon('circle-check')}Done this week (${folded.length})</h2>${icon('chevron-down', { cls: 'hm-foldc' })}</summary>
        <div class="hm-foldb">${folded.map(x => actionCard(x.b, x.h)).join('')}</div></details>` : ''}
      ${sugHtml}
      ${sessionLink(si.yr)}${profileLine()}
    </div><div class="side hm-side">
      ${wide ? gn.html : ''}${goLater}
    </div></div>
  </div>`;
}

// The first visit (Nate, 9/19): they followed a few bills and maybe said where they stand, and that is enough for
// today. Since R-190 (10/6) the things they could do this week are on the page, open, under the hello (welcomeView).
// Right after the first visit's last screen (R-023): the issues just followed, one line each, with a hearing day when
// there is one. The finale has just celebrated; badges, a stats panel and "What's new" here would say it all again, and
// counted differently (the review, 9/21: "said where you stand on one of them" beside "2 stands taken").
function yourIssues() {
  const iss = followedIssues(); if (!iss.length) return '';
  const soon = new Map(); for (const h of S.hearings) if (h.status === 'scheduled' && new Date(h.scheduled_at) > Date.now() && new Date(h.scheduled_at) - Date.now() < 7 * 864e5) {
    const c = soon.get(h.bill_id); if (!c || h.scheduled_at < c) soon.set(h.bill_id, h.scheduled_at); }
  const rows = iss.slice(0, 6).map(i => { const ids = issueBills(i), live = ids.map(id => S.bills.find(b => b.id === id)).filter(b => b && alive(b));
    const day = ids.map(id => soon.get(id)).filter(Boolean).sort((x, y) => new Date(x) - new Date(y))[0];
    // On the hearing's own day the chip says "today" (X10-2: on Friday it said "Fri", like a day still to come); it names
    // the hearing and its hour, worded as on Find's issue rows (R-212 #6: "Wed" alone did not say what happens then).
    const dayChip = day ? chip(`Hearing ${hearingWhen(day)}`, 'info', 'calendar') : '';
    // Each row opens its issue (R-098: the rows looked tappable and did nothing, so Home seemed not to work).
    return `<li><a class="hm-yrow" href="#/issue/${esc(i.slug)}"><span class="hm-yname"><b>${esc(i.name)}</b><span>${live.length ? plural(live.length, 'bill') + ' moving' : 'Nothing moving yet'}</span>${dayChip}</span>${icon('chevron-right', { cls: 'hm-ychev' })}</a></li>`; }).join('');
  return `<section class="card hm-yours" aria-labelledby="hm-yi"><h2 id="hm-yi" class="hm-eyebrow">Your issues</h2><ul class="hm-ylist">${rows}</ul>
    ${btn(iss.length > 6 ? `See all ${iss.length}` : 'See my issues', { kind: 'text', iconEnd: 'chevron-right', href: '#/bills', cls: 'hm-link' })}</section>`;
}
function welcomeView(si, { cards, asks, total }) {
  // What they follow, in words ("all of Food & Nutrition and 3 more issues", "7 issues"); a stand counts once per issue.
  const said = followSummary() || plural(S.bills.length, 'bill'), stances = S.stances || {}, took = id => ['support', 'oppose'].includes(stances[id]);
  const iss = followedIssues(), stands = iss.length ? iss.filter(i => issueBills(i).some(took)).length : S.bills.filter(b => took(b.id)).length;
  const ms = milestoneState(myActions());
  const stood = !stands ? '' : ` and said where you stand on ${stands === 1 ? 'one of them' : n(stands)}`;
  // The guided start's email step was skipped: one ask here, in the flow of the page (core's nudge rules still apply).
  // Not in the email-ask test's second version, which first asks after an action (R-135, variant.js 'email').
  const ask = (S.session && !S.nudgeText) || (alertsGiven() && !S.nudgeSent && !S.nudgeText) || !S.nudge || armOf('email') === 'after' ? '' : profileLine();
  // After the new first visit's last screen (R-023: "You're all set" and "What happens next" were just said there), Home
  // says aloha instead of repeating them (A-14), and opens on the things they can do this week (B-3: the lessons need
  // somewhere to go; R-190, below).
  const fin = !!wiz().finale, name = (wiz().name || '').trim();
  // What they did since, and when the committee hears it (X10-2): a plan to go has its own card, so it is left to it.
  const loop = loopCard(new Set(goingPlans().map(p => p.h.id)));
  if (fin && endHome()) return homeFirst({ cards, asks, ask, loop });
  // Every thing they can do this week, open, right under the hello (Nate 10/6, R-190: "not hide more actions beneath a
  // collapsed field"; R-150, 10/4: folded at the bottom was "not the right move"). It is what the first visit's last button,
  // "See How I Can Help", promises (C-6), so after that button the soonest is the one main button (A-3, A-13). After a
  // first action from a shared link the list is shown calm, no button singled out: a bigger ask straight after the one
  // just done backfires (R-150's research). It replaced "This week", one hearing with a "See how to help" link, and the
  // "Ready now?" fold under everything. A hearing the "What you did" card above already names is left to that card (A-14).
  const todoCards = cards.filter(x => !(S.hmLoopB.has(x.b.id) && settledOn(x.b, x.h)));
  // A letter they saved with "I'll finish later" leads, as on every later visit (R-068), unless its hearing is drawn below
  // as a full card, whose main button already says "Finish sending your testimony" (A-14). The walk (R-212 #15) found it
  // missing on the first day's Home: a first-day tester who stopped mid-letter had nothing saying it was kept. With it on
  // the page, its button is the one main button and the list below is drawn calm (A-3).
  const draft = draftsCard(new Set(total ? todoCards.slice(0, 2).map(x => x.h.id) : []));
  const todo = total ? `<h2 class="hm-todot" id="hm-td">${plural(total, 'thing')} you can do this week</h2>${todoBlock(todoCards, asks, { calm: !fin || !!draft, sub: true })}` : '';
  const heading = fin ? `Aloha${name ? `, ${esc(name)}` : ''}` : name ? `You’re all set, ${esc(name)}` : 'You’re all set';
  // Without the first visit's last screen, the lede says what "What happens next" used to, in one sentence (R-222: the
  // three steps were a fourth block on the first-day Home; "That’s all you need to do today" sat over a list of things to do).
  const lede = fin ? `You follow ${esc(said)}${stood}. Here’s what’s happening on them this week.`
    : `You follow ${esc(said)}${stood}. ${total ? 'Here’s what you can do this week.' : 'We keep watch, and when one has a hearing, a simple way to help shows up here.'}`;
  return `<div class="hm hm-follow hm-welcome${fin ? ' hm-fin' : ''}">
    ${accountCards()}
    <div class="cols"><div class="hm-main">
      <header class="hm-head hm-hello">${flower(32)}<h1 class="hero">${heading}</h1>
        <p class="lede">${lede}</p>
        ${fin ? '' : chipsHtml(ms.got)}
        ${fin ? '' : btn('See my issues', { kind: 'text', iconEnd: 'chevron-right', href: '#/bills', cls: 'hm-link' })}</header>
      ${draft}${loop}${todo ? `<section class="hm-todo" aria-labelledby="hm-td">${todo}</section>` : ''}${fin ? yourIssues() : ''}
      ${ask}
    </div></div>
  </div>`;
}

// ---------------- the version that ends on Home (R-098, ?end=home, pub/variant.js) ----------------
// Testers took the email as the end of the first visit and found Home doing nothing. Here the first visit's last moment
// happens ON Home: "Mahalo! This is your home page", what the person did as a row of ticks, petals and blooms once (the
// finale's celebration, C-7's peak, now where they will come back to), "What you can do right now" open with the one
// thing due first (Nate 9/29), and their issues, each opening its page. Three tips then show the page (pub/tour.js).
// For the rest of this visit Home keeps this shape; after a reload it says Aloha and leaves out the ticks, and the lede no
// longer opens with "This is your home page" (R-256, Nate 10/12: they know where they are by then).
const finNow = () => !!S.hmFinale;   // this page load finished the first visit (start.js finish())
function finRecap() {
  const f = S.hmFinale || {}, iss = followedIssues();
  return [
    // Short, so they sit two to a line on a phone and "What you can do right now" stays in view.
    iss.length ? ['check', `Following ${plural(iss.length, 'issue')}`] : S.watch.size ? ['check', `Following ${plural(S.watch.size, 'bill')}`] : null,
    f.learned ? ['check', 'Know how bills become law'] : null,
    f.legs || districtsKnown() ? ['check', 'Know who speaks for you'] : null,
    // Alerts by the one rule every screen uses (alerts.js alertStatus, D1-4): "on" only for a confirmed number or an email
    // choice that is on; a number not yet confirmed or a link not yet opened is "almost set". It said "Email reminders on"
    // for anyone signed in, and "Text alerts on" for any number.
    (a => a.key === 'on' ? ['check', a.short] : a.key === 'almost' ? [a.icon, a.short] : null)(alertStatus()),
  ].filter(Boolean);
}
// The ticks of what they did today, a row of pills; the calm Home draws the same row under its Mahalo (R-248).
const finDid = () => { const rows = finNow() ? finRecap() : [];
  return rows.length ? `<ul class="hm-did" role="list" aria-label="What you did today">${rows.map(([ic, t], k) => `<li style="--k:${k}"><span class="hm-didic${ic === 'check' ? ' ok' : ''}">${icon(ic)}</span>${esc(t)}</li>`).join('')}</ul>` : ''; };
function finHead({ off = false, lede = '' } = {}) {
  const name = (wiz().name || '').trim(), now = finNow();
  const h1 = now ? (name ? `Mahalo, ${esc(name)}!` : 'Mahalo for joining in!') : `Aloha${name ? `, ${esc(name)}` : ''}`;
  return `${off ? '' : `<div class="hm-blooms" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<span style="--k:${i}">${flower(20 + (i % 2) * 8)}</span>`).join('')}</div>`}
    <h1 class="hero" id="hm-finh">${h1}</h1><p class="lede">${lede}</p>
    ${finDid()}`;
}
// "What you can do right now" (Nate 9/29, R-098 decision 3): the one thing due first, open, as the full card with its
// main button; anything else this week one line each under it, all shown (R-190: they folded under "More you can do this
// week"). Nothing due: the section says what will come here.
// drafted: the hearings of saved letters drawn above it (draftsCard): left out of the rows (A-14), and the first card's button
// is not the main one, since finishing a letter is (A-3, R-212 #15).
function rightNow(cards, asks, drafted = new Set()) {
  const first = cards.find(x => !settledOn(x.b, x.h)) || null, rest = cards.filter(x => x !== first && !settledOn(x.b, x.h) && !drafted.has(x.h.id)), more = rest.length + asks.length;
  S.hmTip = first ? { num: spaced(first.b.bill_number) } : null;   // the tips' words (pub/tour.js)
  return `<section class="hm-rightnow" aria-labelledby="hm-rn"><h2 id="hm-rn" class="hm-rnh">What you can do right now</h2>
    ${first ? actionCard(first.b, first.h, { focus: !drafted.size }) : `<p class="hm-rnnone">Nothing needs you this week. When a bill on your issues has a hearing, what you can do shows up here, and by when.</p>`}
    ${more ? `<h3 class="hm-rnmore">More you can do this week</h3><div class="rows">${[...rest.map(actRow), ...asks.map(x => askRow(x))].join('')}</div>` : ''}
  </section>`;
}
// No share line at its foot (R-254, Nate 10/12): it named their first issue, so it read as being about the top card;
// sharing stays on each card's More ways to help, after an action and on the first visit's last screen.
function homeFirst({ cards, asks, ask, loop = '' }) {
  const iss = followedIssues(), skip = new Set([cards.find(x => !settledOn(x.b, x.h))?.h.id]);
  const draft = draftsCard(skip), drafted = new Set(draftRows(skip).map(x => x.h.id));
  return `<div class="hm hm-follow hm-welcome hm-fin hm-fin2${finNow() && !S.hmFinDrawn ? ' hm-anim' : ''}">
    ${accountCards()}
    <div class="cols"><div class="hm-main">
      <header class="hm-head hm-hello hm-finhead">${finHead({ lede: `${finNow() ? 'This is your home page. ' : ''}When a bill on ${iss.length === 1 ? 'your issue' : 'your issues'} needs you, it shows up here, and we help you speak up in a few minutes.` })}</header>
      ${draft}${loop}${rightNow(cards, asks, drafted)}
      ${yourIssues()}
      ${ask}
    </div></div>
  </div>`;
}
// Once per page load, after the first visit ends here: petals fall over the page (outside #app, so a redraw as data
// lands does not restart them), a burst on the heading, and the private count of this ending.
function finFx() {
  // The calm Home's Mahalo (.cm-fin, R-248) plays it too, everyone's ending since 11 Oct.
  if (!S.hmFinale || S.hmFinDrawn || !document.querySelector('#main .hm-fin2, #main .cm-fin')) return;
  S.hmFinDrawn = true;
  const si = sessionInfo();
  logVisit('home', 'view', { path: wiz().via ? 'link' : si.phase !== 'in' ? 'off' : 'in' });
  burst(document.getElementById('hm-finh'), 16, 90);
  const fx = document.createElement('div'); fx.className = 'hm-petalfx'; fx.setAttribute('aria-hidden', 'true');
  // The finale's own petals (fx.js), down within 2 s (X11-2, R-180); the layer goes once the last has fallen.
  fx.innerHTML = `<div class="st-petals">${petals()}</div>`;
  document.body.appendChild(fx); setTimeout(() => fx.remove(), 2200);
}

// ---------------- in session, following nothing: explore (plan 3, "Skip path") ----------------
// On the first visit these are bills to follow, one line each, not cards with a "send an email" button: nothing is
// pushed on a first visit. After that the cards are the same as everywhere else.
const pickRow = x => { const on = S.watch.has(x.b.id), num = spaced(x.b.bill_number);
  return `<div class="hm-pick"><a class="hm-pickmain" href="${billPath(x.b)}"><span class="lead">${icon(billLead(x.b) || 'landmark')}</span>
    <span class="body"><span class="title">${esc(headline(x.b, 200))}</span><span class="sub">${esc(num)} · Hearing ${esc(dayWord(x.h.scheduled_at))}</span></span></a>
    ${btn(on ? 'Following' : 'Follow', { kind: 'secondary', sm: true, icon: on ? 'check' : 'star', cls: 'hm-star' + (on ? ' on' : ''), attrs: { 'data-follow': x.b.id, 'aria-pressed': on ? 'true' : 'false', 'aria-label': `${on ? 'Following' : 'Follow'} ${num}`, title: on ? 'Following. Press to stop following.' : null } })}</div>`; };
function exploreView() {
  const f = S.featured || { bills: [], hearings: [] }, seen = new Set(), skip = dismissed(), calm = welcomed();
  const cards = openActions(f.bills, f.hearings).filter(x => !x.late && !skip.has(x.b.id) && !seen.has(x.b.id) && seen.add(x.b.id)).slice(0, calm ? 5 : 3);
  const cats = S.cats, lists = (S.lists || []).filter(l => l.is_published !== false);
  // A hearing they plan to go to, from one of these cards on an earlier visit (R-142): the same plan card as a follower's Home.
  const plans = goingPlans(new Set(calm ? [] : cards.map(x => x.h.id))), goSoon = goingCard(plans.filter(p => p.soon)), goLater = goingCard(plans.filter(p => !p.soon));
  // Someone who acted and then stopped following: what they did still leads (X10-2), unless its card is below.
  const loop = loopCard(new Set([...(calm ? [] : cards.map(x => x.h.id)), ...plans.map(p => p.h.id)]));
  const lede = !cards.length ? 'No hearings are set on HIPHI’s bills yet this week. New ones usually post by Friday. Meanwhile, look around by issue.'
    : calm ? 'These bills have hearings soon. Follow one to keep an eye on it. When it needs a voice, we’ll show a simple way to help.'
    : 'These bills have hearings soon. Add your voice in a few minutes, or follow one’s issue to hear what happens.';
  return `<div class="hm hm-explore">
    ${accountCards()}
    <div class="cols"><div class="hm-main">
      ${goSoon}${loop}<header class="hm-head"><h1 class="hero">This week at the Capitol</h1><p class="lede">${lede}</p></header>
      ${!cards.length ? '' : calm ? `<section class="hm-now" aria-labelledby="hm-now-t"><h2 id="hm-now-t" class="sr">Bills with hearings soon</h2><div class="rows hm-picks">${cards.map(pickRow).join('')}</div></section>`
        : `<section class="hm-now" aria-labelledby="hm-now-t"><h2 id="hm-now-t" class="sr">Bills with hearings soon</h2>
        ${cards.map(x => sugCard(x.b, x.h)).join('')}</section>`}
      ${profileLine()}
    </div><div class="side hm-side">
      ${goLater}${cats.length ? `<section class="hm-sec" aria-labelledby="hm-iss"><h2 id="hm-iss">Browse issues</h2>
        <div class="rows hm-issues">${cats.map(c => row({ lead: c.icon, title: esc(c.name), sub: esc(c.description || ''), href: `#/find/category/${encodeURIComponent(c.key)}` })).join('')}</div></section>` : ''}
      ${lists.length ? `<section class="hm-sec" aria-labelledby="hm-lists"><h2 id="hm-lists">Lists from HIPHI</h2>
        <div class="rows">${lists.map(l => row({ lead: issueIcon(l.icon, 'list'), title: esc(l.title), sub: esc(l.description || ''), end: countOk(l.followers) ? `<span class="hm-day">${n(l.followers)} following</span>` : '', href: `#/list/${encodeURIComponent(l.slug)}` })).join('')}</div></section>` : ''}
      <p class="hm-start">Want suggestions? ${btn('Pick your issues, about 4 minutes', { kind: 'text', iconEnd: 'chevron-right', href: '#/start/1' })}</p>
    </div></div>
  </div>`;
}

// ---------------- between sessions (plan 4, "Between sessions"; reworked 9/19) ----------------
// What every real visitor sees from May to January. The recap is for people with a history: what they did, and what
// became of the bills they followed, acted on or not. Someone new is welcomed, never told what they "didn't do".
// The issues they saved are named, with Edit. One email ask on the screen: the nudge card when core has one pending,
// else the button in "Get ready for January", and neither right after a "Not now".
// What they follow, one row each: a whole category, or an issue (R-018). Someone who picked categories at the start
// but skipped the issues sees those categories instead, each opening its page.
function myIssues(yr) {
  const rows = [];
  for (const c of S.cats.filter(c => S.catFollows.has(c.key))) rows.push({ lead: c.icon, title: `All of ${c.name}`, sub: 'Every issue in it, and new ones', href: `#/find/category/${c.key}` });
  for (const i of followedIssues().filter(i => S.issueFollows.has(i.id) && !i.categories.some(k => S.catFollows.has(k)))) {
    const ids = issueBills(i), nb = ids.length, law = ids.filter(id => anyBill(id)?.stage === 'enacted').length;   // a win shows on the row (R-067)
    // The outlook says whether the issue is alive (R-067: "7 bills in 2026" did not); staff edit it in Staff v2.
    rows.push({ lead: issueLead(i), title: i.name, sub: i.outlook || (nb ? `${plural(nb, 'bill')} in ${yr}${law ? ` · ${law} became law` : ''}` : ''), href: `#/issue/${i.slug}` });
  }
  if (!rows.length) for (const k of wiz().issues || []) { const c = catOf(k); if (c) rows.push({ lead: c.icon, title: c.name, sub: 'Pick the issues to follow', href: `#/find/category/${c.key}` }); }
  return rows;
}
const issueRow = r => row({ lead: r.lead, title: esc(r.title), sub: esc(r.sub), href: r.href });
// The session in one sentence, for the recap on Home between sessions and the session page (R-046): what they did and
// what came of it, wins first. "Moved forward" is only said of a bill that got somewhere. One that passed a committee and
// then stopped reads "passed the committee you spoke to" (the old "2 moved forward" sat above two rows that said "stopped").
const RMOM_KEY = 'hiphi_recap_moment';
const recapMomentSeen = yr => { try { return localStorage.getItem(RMOM_KEY) === String(yr); } catch { return true; } };   // private mode: never, rather than every visit
function recapSaid(acts, acted, followed, yr) {
  const count = (a, f) => a.filter(f).length;
  // The Governor's desk is a stage, not a tone: in session a committee's yes is 'up' too (R-046's session page said "3
  // reached the Governor's desk" of three committee votes), so those count as "passed the committee you spoke to".
  const gov = x => (x.b.stage === 'governor' || x.b.stage === 'ballot') && sideOf(x.b) !== 'against';
  const aLaw = count(acted, x => x.tone === 'law'), aGov = count(acted, gov), aPassed = count(acted, x => x.moved && !gov(x) && (x.tone === 'stop' || x.tone === 'up'));
  const fLaw = count(followed, x => x.tone === 'law'), fGov = count(followed, gov);
  const wins = (law, gov, passed) => list([law && `${n(law)} became law`, gov && `${n(gov)} reached the Governor’s desk`, passed && `${n(passed)} passed the committee you spoke to`]);
  return acts.length
    ? `You took ${plural(acts.length, 'action')} on ${plural(acted.length, 'bill')}.${aLaw || aGov || aPassed ? ` ${cap(wins(aLaw, aGov, aPassed))}.` : ''} Mahalo for speaking up.${fLaw ? ` ${plural(fLaw, 'more bill')} on your issues became law.` : ''}`
    : fLaw || fGov ? `${list([fLaw && `${plural(fLaw, 'bill')} on your issues became law`, fGov && `${n(fGov)} ${fLaw ? '' : fGov === 1 ? 'bill on your issues ' : 'bills on your issues '}reached the Governor’s desk`])}.`
    : `You followed ${plural(followed.length, 'bill')} in ${yr}. ${followed.length === 1 ? 'It' : 'They'} did not advance this year. Many bills come back the next year.`;
}
function offView(si) {
  const yr = si.recapYear, next = si.nextOpen, nextYr = next ? +next.slice(0, 4) : yr + 1, welcome = welcomed();
  const gn = welcome ? null : goodNewsBlock(new Set());   // no action cards between sessions, so no reason lines
  const opens = next ? new Date(next + 'T12:00:00-10:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: HST }) : '';
  const days = next ? Math.max(0, Math.round((hiT(next) - hiT(hstDay(Date.now()))) / 864e5)) : 0;
  const acts = myActions().filter(a => a.year === yr || (!a.year && anyBill(a.bill_id)?.session_year === yr));
  // The recap leads with the wins: became law, then moved forward, then the rest. Bills acted on come before bills
  // only followed (the sort is stable).
  const RANK = { law: 0, up: 1, wait: 2, on: 2, stop: 3 };
  const acted = impacts(acts), followed = followedRows(yr, new Set(acted.map(x => x.b.id)));
  const rows = [...acted, ...followed].sort((p, q) => RANK[p.tone] - RANK[q.tone] || !!q.moved - !!p.moved);
  const said = recapSaid(acts, acted, followed, yr);
  // The session's end, once (R-046): someone who acted on bills that session gets the full-screen moment, their session in a
  // sentence, the peak at the end (C-7), the first time Home shows them the session as over. wire() shows it.
  S.hmRecapMoment = acted.length && !welcome && !recapMomentSeen(yr) ? { yr, said } : null;
  const mine = myIssues(yr), lists = (S.lists || []).filter(l => S.listFollows?.has(l.id)), known = districtsKnown();
  // R-423: the lists are not in yet while early; if they follow some, their section waits as one row's room and "Start with what you care about" is not said.
  const listsWait = !!S.early && !(S.lists || []).length && !!S.listFollows?.size;
  const nothingYet = !rows.length && !mine.length && !lists.length && !listsWait;
  const askBtn = !S.session && !S.nudge && !S.nudgedThisVisit && !alertsGiven();
  const lede = `${welcome ? `The Legislature is on break${opens ? ` until ${esc(opens)}` : ''}. When it opens,` : `${opens ? `The ${nextYr} session opens ${esc(opens)}. ` : ''}When hearings start,`} HIPHI’s ${nextYr} bills${mine.length ? ' for your issues' : ''} will show up here, with simple ways to help.`;
  // One real thing to do between sessions (R-067): lawmakers shape next session's bills now, and a hello from their
  // own district is what they notice. The legislators page already writes it ("I am writing to introduce myself").
  const ready = known ? [`Say aloha before ${nextYr}`, `Lawmakers are writing their ${nextYr} bills now. A short hello from someone in their district tells them what you care about. It takes about 2 minutes.`]
    : ['Get ready for January', known ? 'Get a text or email when a bill on your issues has a hearing.'
      : askBtn ? 'Know who represents you, and get a text or email when a bill on your issues has a hearing. Each takes under a minute.' : 'Know who represents you before the first hearing. It takes 30 seconds.'];
  // The saved issues and followed lists, named, with a way to change them: what the person set up. The session that ended
  // is its own page now, one link under the greeting (R-222: the recap card was a second record of it on Home).
  const setup = `${mine.length ? `<section class="hm-sec" aria-labelledby="hm-mi"><div class="hm-sechead"><h2 id="hm-mi">Your issues</h2>${btn('Edit', { kind: 'text', sm: true, icon: 'pencil', href: '#/start/1', attrs: { 'aria-label': 'Edit your issues' } })}</div>
      <div class="rows">${mine.map(issueRow).join('')}</div></section>` : ''}
    ${listsWait ? `<section class="hm-sec" aria-busy="true" aria-label="Loading your lists"><div class="skel" style="height:64px"></div></section>` : ''}
    ${lists.length ? `<section class="hm-sec" aria-labelledby="hm-ml"><h2 id="hm-ml">Lists you follow</h2>
      <div class="rows">${lists.map(l => row({ lead: issueIcon(l.icon, 'list'), title: esc(l.title), sub: `HIPHI’s ${nextYr} bills will show up here as they are added.`, href: `#/list/${encodeURIComponent(l.slug)}` })).join('')}</div></section>` : ''}`;
  // The version that ends on Home (R-098): the first visit's last moment happens here, "What you can do right now" is the
  // top of the page (between sessions, the one useful thing: a hello to their legislators), and the tips follow.
  const v2 = welcome && !!wiz().finale && endHome(), anim = v2 && finNow() && !S.hmFinDrawn;
  // Arriving from the first visit's last button, "See How I Can Help" (R-190), the one thing to do between sessions leads
  // the page, above their issues, so the button's words are kept on a phone too (C-6); on later visits it is the side card.
  const lead = welcome && !!wiz().finale && !v2;
  const readyCard = `<section class="card hm-ready" aria-labelledby="hm-rd"><${v2 ? 'h3' : 'h2'} id="hm-rd">${ready[0]}</${v2 ? 'h3' : 'h2'}>
        <p class="muted">${ready[1]}</p>
        <div class="btncol">${btn(known ? 'Write to my legislators' : 'Find my legislators', { kind: nothingYet ? 'secondary' : 'primary', icon: known ? 'mail' : 'landmark', href: '#/legislators' })}
          ${askBtn ? btn('Get hearing alerts', { kind: 'secondary', icon: 'bell', href: '#/alerts' }) : ''}
          ${!nothingYet && !mine.length ? btn('Pick the issues I care about', { kind: 'text', iconEnd: 'chevron-right', href: '#/start/1' }) : ''}</div></section>`;
  const daysChip = next ? `<div class="chips">${chip(days === 0 ? 'Opens today' : `${plural(days, 'day')} to go`, 'info', 'calendar-days')}</div>` : '';
  const v2lede = `${finNow() ? 'This is your home page. ' : ''}The Legislature is on break${opens ? ` until ${esc(opens)}` : ''}; then what you can do on your issues shows up here, with what to do and by when.`;
  return `<div class="hm hm-off${v2 ? ' hm-fin2' : ''}${anim ? ' hm-anim' : ''}${lead ? ' hm-lead' : ''}">
    ${accountCards()}${welcome ? '' : `${gn.html}${sinceStrip(new Set(), gn)}`}
    ${v2 ? `<header class="hm-head hm-break hm-finhead"><div class="hm-art">${anim ? CAPITOL.replace(/<circle ([^>]*fill="var\(--o400\)"[^>]*)\/>/, '<circle class="st-sun" $1/>') : CAPITOL}</div>
      <div class="hm-breakt">${finHead({ off: true, lede: v2lede })}${daysChip}</div></header>`
    : `<header class="hm-head hm-break"><div class="hm-art">${CAPITOL}</div>
      <div class="hm-breakt"><h1 class="hero">${welcome ? `${wiz().finale ? 'Aloha' : `You’re all set for ${nextYr}`}${(wiz().name || '').trim() ? `, ${esc(wiz().name.trim())}` : ''}` : 'The Legislature is on break'}</h1>
        <p class="lede">${lede}</p>
        ${daysChip}${meetLine()}${rows.length ? sessionLink(yr) : ''}</div></header>`}
    <div class="cols even"><div class="hm-col">
      ${v2 ? `<section class="hm-rightnow" aria-labelledby="hm-rn"><h2 id="hm-rn" class="hm-rnh">What you can do right now</h2>${readyCard}</section>` : lead ? readyCard : ''}
      ${setup}
      ${nothingYet ? `<section class="card hm-ready" aria-labelledby="hm-st"><h2 id="hm-st">Start with what you care about</h2>
        <p class="muted">Pick a few health issues now. When the session opens, HIPHI’s bills for them will be waiting here.</p>
        <div class="btncol">${btn('Pick the issues I care about', { kind: 'primary', icon: 'list-checks', href: '#/start/1' })}</div></section>` : ''}
    </div><div class="hm-col">
      ${v2 || lead ? '' : readyCard}
      ${winsCard(yr)}
      ${profileLine()}
    </div></div>
  </div>`;
}

// ---------------- the session page, #/recap (R-046, Nate 9/30: "Personal session recap") ----------------
// One page for the person's session: what they did, what came of it, their moments, the bills they followed and their
// issues. In session it reads "so far"; between sessions it is the session that ended. Private: it reads only this
// device's marks and the person's own account. Reached from "Your session" on Home and from More. Opening it is counted
// privately, kind only ('recap', migration 106), once a visit.
const KIND_LABEL = { testimony: ['testimony sent', 'testimonies sent'], email: ['email to a committee chair', 'emails to committee chairs'],
  legislators: ['email to your legislators', 'emails to your legislators'], attend: ['hearing you went to', 'hearings you went to'], share: ['bill you shared', 'bills you shared'] };
function recapView() {
  const si = sessionInfo(), so = si.phase === 'in', yr = so ? si.yr : si.recapYear;
  const acts = myActions().filter(a => a.year === yr || (!a.year && anyBill(a.bill_id)?.session_year === yr));
  // "I plan to go" counts as going once the hearing has started (as the milestones do).
  const real = acts.filter(a => a.kind !== 'attend' || (h => h && new Date(h.scheduled_at) <= Date.now())(anyHearing(a.hearing_id)));
  const RANK = { law: 0, up: 1, wait: 2, on: 2, stop: 3 };
  // One list of what happened, wins first (the review 9/30: a separate "Good news" list said the same results twice, A-14).
  const acted = impacts(acts).sort((p, q) => RANK[p.tone] - RANK[q.tone]).map(x => withMine(x, yr)), followed = followedRows(yr, new Set(acted.map(x => x.b.id))).sort((p, q) => RANK[p.tone] - RANK[q.tone]);
  const mine = myIssues(yr), stands = Object.entries(S.stances || {}).filter(([id, v]) => (v === 'support' || v === 'oppose') && (b => !b || !b.session_year || b.session_year === yr)(anyBill(id))).length;
  const said = acts.length || !so ? recapSaid(acts, acted, followed, yr)
    : followed.length ? `You follow ${plural(followed.length, 'bill')} this session. When one has a hearing, a simple way to help shows up on Home.` : '';
  const stat = (k, [one, many]) => k ? `<li><span class="hm-stat"><b>${n(k)}</b><span>${k === 1 ? one : many}</span></span></li>` : '';
  // What they follow, counted as Home counts it: issues first, else bills (the review 9/30 found "14 bills" here and "2
  // issues" on Home for the same person).
  const nIss = followedIssues().length, nFol = nIss || S.bills.filter(b => !b.session_year || b.session_year === yr).length;
  const stats = [...KINDS.map(k => stat(real.filter(a => a.kind === k).length, KIND_LABEL[k])), stat(stands, ['stand taken', 'stands taken']),
    stat(nFol, nIss ? ['issue followed', 'issues followed'] : ['bill followed', 'bills followed'])].join('');
  const ms = milestoneState(acts);
  const nothing = !acts.length && !followed.length && !mine.length;
  if (!S.recapLogged) { S.recapLogged = true; logAct('recap'); }
  return `<div class="hm hm-rcp">
    <a class="fd-back" href="#/" data-back>${icon('arrow-left')}<span>Home</span></a>
    <header class="hm-head hm-rcphead"><h1 class="hero hm-rcph">${flower(28)}<span>Your ${yr} session${so ? ' so far' : ''}</span></h1>${said ? `<p class="lede">${esc(said)}</p>` : ''}</header>
    ${nothing ? `<section class="card hm-ready"><h2>Your session adds up here</h2><p class="muted">Follow the issues you care about. When their bills have hearings, what you do and what comes of it is kept here, for you only.</p>
      <div class="btncol">${btn('Pick the issues I care about', { kind: 'primary', icon: 'list-checks', href: '#/start/1' })}</div></section>` : `
    ${stats ? `<ul class="hm-stats hm-rcpstats">${stats}</ul>` : ''}
    ${ms.got.length ? `<section class="hm-sec" aria-labelledby="hm-rcp-ms"><h2 id="hm-rcp-ms">Milestones</h2>${chipsHtml(ms.got)}</section>` : ''}
    ${acted.length ? `<section class="card hm-sec" aria-labelledby="hm-rcp-imp"><h2 id="hm-rcp-imp">What happened after you acted</h2>${impList(acted, 6)}</section>` : ''}
    ${followed.length ? `<section class="card hm-sec" aria-labelledby="hm-rcp-fol"><h2 id="hm-rcp-fol">Bills you followed</h2><div class="hm-imps">${followed.map(impRow).join('')}</div></section>` : ''}
    ${mine.length ? `<section class="hm-sec" aria-labelledby="hm-rcp-iss"><h2 id="hm-rcp-iss">Your issues</h2><div class="rows">${mine.map(issueRow).join('')}</div></section>` : ''}`}
    ${sessionWhere(nothing)}
    ${so ? '' : btn(`Read HIPHI’s ${yr} Legislative Recap`, { kind: 'text', iconEnd: 'external-link', href: 'https://www.hiphi.org/policy/legrecap', cls: 'hm-link', attrs: { target: '_blank', rel: 'noopener' } })}
  </div>`;
}

// ---------------- what HIPHI helped pass (R-067: between sessions, lead with the wins) ----------------
// The proof that speaking up works, for the months when nothing is moving: last session's laws HIPHI backed, a few by
// name, and the earlier wins Nate listed (core.js EARLIER_WINS).
function winsCard(yr) {
  const w = winsIn(yr); if (!w) { ensureRecapPool(yr); return ''; }
  if (!w.length && !EARLIER_WINS.length) return '';
  const named = w.filter(b => nick(b)).slice(0, 3), rest = w.length - named.length;
  const byYear = [...new Set(EARLIER_WINS.map(x => x.year))].sort((a, b) => b - a);
  return `<section class="card hm-wins" aria-labelledby="hm-wins-h"><h2 id="hm-wins-h">${flower(22)}<span>What HIPHI helped pass</span></h2>
    ${w.length ? `<p class="hm-winsn"><b>${n(w.length)} ${w.length === 1 ? 'bill' : 'bills'}</b> HIPHI backed became law in ${yr}.</p>
      <ul class="hm-winsl">${named.map(b => `<li><a href="${billPath(b)}">${esc(nick(b))}</a></li>`).join('')}${rest > 0 ? `<li class="muted">and ${n(rest)} more</li>` : ''}</ul>` : ''}
    ${byYear.map(y => `<p class="hm-winsy">In ${y}</p><ul class="hm-winsl">${EARLIER_WINS.filter(x => x.year === y).map(x => `<li>${esc(x.text)}${x.bill ? ` <span class="muted">(${esc(x.bill)})</span>` : ''}</li>`).join('')}</ul>`).join('')}
    <p class="small muted">People who spoke up helped make these happen.</p></section>`;
}

// ---------------- Meet HIPHI (R-067; staff post it in Staff v2, Make a link) ----------------
// The next HIPHI event or training, when staff have posted one: people who meet the team come back. Asked once per
// visit; nothing shows when there is none or the request fails. The sandbox shows a sample, labelled.
function meetCard() {
  // First load of Home: staff's cards are in the answer track.html asked for at time zero (core.js pageHome; null in every other case).
  const ph = S.meetCard === undefined && !DEMO ? pageHome() : null;
  if (ph && Array.isArray(ph.site_cards)) S.meetCard = ph.site_cards.find(r => r.kind === 'meet') || false;
  if (S.meetCard === undefined) {
    S.meetCard = null;
    (DEMO ? Promise.resolve([{ kind: 'meet', title: 'Meet HIPHI at the Keiki Health Fair (sample)', body: 'Saturday, Oct 18, 9 to 1, at Kapiʻolani Park. Come say aloha and learn how to speak up in January.', link_url: 'https://www.hiphi.org', link_label: 'See the event' }])
      : supa().then(sb => sb.from('public_site_cards').select('*')).then(r => r.data || []))
      .then(rows => { S.meetCard = rows.find(r => r.kind === 'meet') || false; if (S.meetCard) app.render(); }).catch(() => { S.meetCard = false; });
    return '';
  }
  const c = S.meetCard; if (!c) return '';
  return `<section class="card hm-meet" aria-labelledby="hm-meet-h"><h2 id="hm-meet-h">${icon('calendar-days')}<span>${esc(c.title)}</span></h2>
    ${c.body ? `<p class="small">${esc(c.body)}</p>` : ''}
    ${c.link_url ? btn(esc(c.link_label || 'Learn more'), { kind: 'text', sm: true, iconEnd: 'external-link', href: c.link_url, attrs: { target: '_blank', rel: 'noopener' } }) : ''}</section>`;
}

// ---------------- a new issue in a category they partly follow (R-018, Nate's answer 3, 9/21) ----------------
// Offered once, with a one-tap Follow; never followed for them. Since R-237 it is a later visit's full page (pub/nextask.js
// 'issues'), not a card here. "Seen" is what this browser knew last time: the first visit knows everything, so only issues
// HIPHI takes up later ever count as new.
const SEEN_KEY = DEMO ? 'hiphi_seen_issues_demo' : 'hiphi_seen_issues';
export function newIssues() {
  if (S.early) return [];   // R-423: worked out and written (hiphi_seen_issues) once, from the real draw, not from the answer's early one
  if (S.hmNew) return S.hmNew;   // worked out once per visit, so the note stays until they act on it or leave
  let seen = null; try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || 'null'); } catch { /* private mode */ }
  const known = new Set(seen || S.issues.map(i => i.id));
  const partly = new Set(S.issues.filter(i => S.issueFollows.has(i.id)).flatMap(i => i.categories));
  S.hmNew = seen ? S.issues.filter(i => !known.has(i.id) && !issueFollowed(i) && i.categories.some(c => partly.has(c) && !S.catFollows.has(c))) : [];
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(S.issues.map(i => i.id))); } catch { /* private mode */ }
  return S.hmNew;
}
// The event itself lives on More since R-222 (more.js meetEvent: a row at the top of "From HIPHI"). Home keeps it only
// between sessions, as one line under the greeting, when it is the one thing happening (Nate 10/10, "accept all").
function meetLine() {
  if (!more) { moreLoad().catch(e => console.error(e)); return ''; }
  const c = more.meetEvent?.(); if (!c) return '';
  const when = (String(c.body || '').match(/^[^.]*\./) || [''])[0];   // its first sentence: the day and the place (no lookbehind: older iPhones)
  const title = c.link_url ? `<a href="${esc(c.link_url)}" target="_blank" rel="noopener">${esc(c.title)}<span class="sr"> (opens in a new tab)</span></a>` : esc(c.title);
  return `<p class="hm-meetline">${icon('map-pin')}<span>${title}${when ? `. ${esc(when)}` : ''}</span></p>`;
}

// ---------------- for version A's Home (the layout test, R-187) and the calm Home (R-222) ----------------
// Version A (pub/a/home.js) draws these cards from this Home too, so a person on it still gets the account cards after a
// sign-in, a saved letter and Meet HIPHI; the calm Home (pub/calm/home.js, everyone's since 11 Oct) takes the parts it
// shares with this Home from calmParts, so each rule (what is good news, what a twin is, which asks show) lives in one
// place. A new issue, keeping the tracker on the phone and a first visit's next small thing are later visits' full pages
// since R-237 (pub/nextask.js).
function seeMoment(x) {
  const seen = momentsSeen(), shown = momentsShown(), fresh = !shown.has(x.key);
  seen.add(x.key); shown.add(x.key); S.hmKeep.add(x.key); putIds(MSEEN_KEY, seen); putIds(MSHOWN_KEY, shown);
  if (fresh) logAct('moment');   // counted privately, kind only (migration 106)
  return fresh;
}
export const calmParts = { goodNews, momentText, seeMoment, sinceItems, askCard, oneIdeaAsks, twinCards, sessionLink, meetLine, profileLine,
  myName, who, myIssues, districtsKnown, welcomed, endHome, alertsGiven, finNow, finDid, finFx };
export const extras = { profile: () => profileLine(), account: () => accountCards(), draft: skip => draftsCard(skip), meet: () => meetCard(), friend: () => friendCard() };
export function wireExtras(root) {
  wireProfileLine(root);
  // R-212 #53: milestones held back after a letter with the person's own story (myprofile.js holdMiles) say themselves at
  // the next visit, once, as a quiet toast with no burst. Both Homes wire through here; "See all" opens the session page.
  const held = takeHeldMiles();
  if (held.length) setTimeout(() => toast(`New ${held.length === 1 ? 'milestone' : 'milestones'} from what you sent last time: ${held.length > 1 ? held.slice(0, -1).join(', ') + ' and ' + held[held.length - 1] : held[0]}.`, { yay: true, also: { label: 'See all', action: () => app.go('#/recap') } }), 600);
  try { more?.wireAccountCards?.(); } catch (e) { console.error(e); }
  // Ask a friend, on a bill they acted on (R-205 B4): the sheet, with what they did first; "Not now" for that hearing.
  root.querySelectorAll('[data-hm-askf]').forEach(el => el.onclick = async () => {
    const [bid, hid, kind] = el.dataset.hmAskf.split('|'), b = anyBill(bid), h = anyHearing(hid); if (!b || !h) return;
    const how = await (await import('./askfriend.js')).askFriend({ b, h, did: kind, acted: true }); if (how) app.render();
  });
  root.querySelectorAll('[data-hm-askno]').forEach(el => el.onclick = () => {
    try { localStorage.setItem(ASKF_NO, JSON.stringify([...askfNo(), el.dataset.hmAskno].slice(-50))); } catch { /* this visit only */ }
    app.render();
  });
  // The reminder to friends they asked (R-212 #35): the sheet with the reminder's words; sent or "Not now", gone for good.
  root.querySelectorAll('[data-hm-remind]').forEach(el => el.onclick = async () => {
    const [bid, hid] = el.dataset.hmRemind.split('|'), b = anyBill(bid), h = anyHearing(hid); if (!b || !h) return;
    const how = await (await import('./askfriend.js')).askFriend({ b, h, remind: true }); if (how) app.render();
  });
  root.querySelectorAll('[data-hm-remno]').forEach(el => el.onclick = () => { const [hid, w] = el.dataset.hmRemno.split('|'); remindDone(hid, w); app.render(); });
}

// wide.css keeps the side column in view under the header. When the column is taller than the window, a sticky top
// would leave its lower part (What's new, the suggestion) out of reach until the main column ends, so it sticks by
// its bottom edge instead.
function fitSide() {
  const side = document.querySelector('#main .hm .cols > .hm-side'); if (!side) return;
  const hdr = document.querySelector('.hdr')?.offsetHeight || 64, h = side.offsetHeight;
  side.style.top = window.matchMedia('(min-width: 1100px)').matches && h > window.innerHeight - hdr - 48 ? `${window.innerHeight - h - 24}px` : '';
}
let sideWatch = null;
window.addEventListener('resize', fitSide);

// ---------------- the screen ----------------
export default {
  tab: 'home',
  title: route => route?.name === 'recap' ? 'Your session' : 'Home',
  render(route) {
    // R-423: an early draw has no pool and may have no featured week; the parts that need them (askList, the lists, suggestions) wait below.
    if (!S.early && (!S.featured || !S.pool)) return skeleton(4);
    if (route?.name === 'recap') return recapView();
    // In session, this Home's lists of things to do, its suggestion and its "all caught up" all read the asks and the pool, so while early it
    // stays the skeleton (it is the old Home; the calm Home draws these parts one by one). Between sessions it draws, with the lists below.
    if (S.early && sessionInfo().phase === 'in') return skeleton(4);
    // A fresh arrival on Home (not a re-render after a tap) decides which Home to show and notes what was already
    // done. Re-renders keep the same shape, so following the first bill from "explore" does not swap the page under
    // the person's finger.
    const fresh = !document.querySelector('#main .hm');
    const si = sessionInfo();
    if (fresh) {
      S.hmSug = null; S.hmArrived = new Set(S.done || []);
      S.hmMode = si.phase !== 'in' ? 'off' : S.watch.size ? 'follow' : 'explore';
      // First visit, email step skipped: Home asks once, inline (nudge() keeps core's one-per-visit and "Not now" rules).
      if (S.hmMode === 'follow' && welcomed() && !S.nudge && !S.session && !alertsGiven() && !S.early) nudge('follow');
    }
    const mode = si.phase !== 'in' ? 'off' : S.hmMode === 'explore' || !S.watch.size ? 'explore' : 'follow';
    S.hmLoopB = new Set();   // the bills "What you did" names on this drawing (loopCard); none until it is drawn
    S.hmGnDraw = null; S.hmBurst = null;   // what the good news and the since rows drew last time (wire() reads them)
    const html = mode === 'off' ? offView(si) : mode === 'explore' ? exploreView() : followView(si);
    // A first visit's next small things are later visits' full pages since R-237 (pub/nextask.js), not cards here.
    return html;
  },
  wire() {
    const root = document.querySelector('#main .hm'); if (!root) return;
    wireActions(root); wireNudge(root); wireExtras(root); wireKept(root);
    // Lists open in place without a redraw, so keyboard focus stays on the button that opened them.
    root.querySelectorAll('[data-hm-toggle]').forEach(el => el.onclick = () => {
      const box = document.getElementById(el.getAttribute('aria-controls')); if (!box) return;
      const on = S.hmOpen[el.dataset.hmToggle] = !S.hmOpen[el.dataset.hmToggle];
      box.hidden = !on; el.setAttribute('aria-expanded', on ? 'true' : 'false');
      el.innerHTML = `<span>${esc(on ? el.dataset.less : el.dataset.more)}</span>${icon(on ? 'chevron-up' : 'chevron-down')}`;
      fitSide();
    });
    const fold = root.querySelector('.hm-fold'); if (fold) fold.ontoggle = () => { S.hmOpen.fold = fold.open; };
    // A bill opened from here to act on it ("See how to help", a row of things to do): its page's tour waits for them to
    // ask for it, so it never covers the button they came for (X10-4; core.js billTourHeld).
    root.querySelectorAll('[data-hm-act]').forEach(el => el.addEventListener('click', () => { S.toAct = true; }));
    // The story of the bill, offered once to someone who acted from a link and came straight here (X10-2): opened, it goes.
    root.querySelector('[data-hm-learn]')?.addEventListener('click', () => wizSet({ viaLearned: true }));
    finFx();
    // A committee's yes on a hearing they acted on, seen for the first time: the small burst, once (sinceStrip).
    const yb = S.hmBurst && root.querySelector('.hm-youburst .lead');
    if (yb) { burst(yb); const seen = resultsSeen(); seen.add(S.hmBurst); try { localStorage.setItem(RSEEN_KEY, JSON.stringify([...seen].slice(-300))); } catch { /* private mode */ } S.hmBurst = null; }
    // The good news cards (R-046): each new one bursts once, a law gets its full-screen moment once (C-7, the biggest there is),
    // and "Got it" removes one card at a time (wireGood, wireGotIt).
    const law = wireGood();
    wireGotIt(root);
    if (law) setTimeout(() => celebrate({ title: `A bill you spoke up for ${isResolution(law.b) ? 'was adopted' : 'became law'}`, sub: `${nick(law.b) || spaced(law.b.bill_number)}. Mahalo for speaking up.`, go: 'Continue',
      art: fxOn('law') ? rooster('bill-passed', { size: 132, cls: 'fx-mro', at: 1250 }) : '' }), 400);   // R-308 on trial: the lei blooming on the rooster
    // The session's end is said once, between sessions. It is not a full-screen moment (C-7 keeps those for the first follow,
    // the first action and a law; R-140, 10/10): a small burst on Home's heading and a toast that stays 10 s, with
    // "See your session" on it. Nothing waits for it, and it never covers the page. A law's moment comes first; the session's end then waits for the next visit.
    const rm = S.hmRecapMoment; S.hmRecapMoment = null;
    if (rm && !law) { try { localStorage.setItem(RMOM_KEY, String(rm.yr)); } catch { /* private mode */ }
      setTimeout(() => {
        burst(root.querySelector('h1'));
        toast(`The Legislature’s ${rm.yr} session is over. ${rm.said}`, { yay: true, also: { label: 'See your session', action: () => app.go('#/recap') } });
      }, 400); }
    fitSide();
    const side = root.querySelector('.cols > .hm-side');
    if (side && window.ResizeObserver) { sideWatch?.disconnect(); sideWatch = new ResizeObserver(fitSide); sideWatch.observe(side); }
  },
};
