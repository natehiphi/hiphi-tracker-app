// staff8 parts (foundation; R-430 spec section 3): the small pieces every page is made of, styled in base.css and shown in every
// state on #/kit. Each returns an HTML string. Unless a line says "html", an argument is plain text and is escaped here.
import { S, POSITIONS, advocate } from '../staff6/data.js';
import { dayTime, left, billName as nameWords, billNo, noClock, LABEL, first, approverLine } from '../staff7/steps.js';
import { holdFor } from '../staff7/do_check.js';   // staff7's hold (gap B): a letter approved before HIPHI's position changed is not filed until checked
import { ic } from './icons.js';
import { testimonyState } from '../staff6/steps.js';   // the data layer's one wording per testimony state; stateOf below maps it
import { draftHearing, standingIn } from '../staff6/model.js';

export { ic };
/** esc(text) -> text safe to put in HTML or an attribute. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** dayTime(t) -> "today 10:00 AM", "tomorrow 9:00 AM", "Wed 2:00 PM", "Mon, Mar 23, 5:00 PM" (Honolulu; staff7's words). */
export { dayTime };
/** timeLeft(t) -> "59 min", "6 hours", "3 days": the distance to t, rounded down (staff7's left()). */
export const timeLeft = left;
/** leftExact(t) -> the time left that never rounds a deadline away: "59 min", "1 hr 59 min", "6 hr 59 min", "2 hr"; from 12 hours
 *  on, staff7's left() ("13 hours", "3 days"). A working day is said exactly: rounded down, 4:00 PM at 9:00 AM read "6 hours" beside
 *  "1 hr 59 min" (R-430 WALKH-6, then the final check's C-5 and CHK-4). Exact minutes never overstate the time, so R-022's
 *  rule (round down: a day early is safe) still holds. */
export function leftExact(t) {
  const a = Math.abs(new Date(t).getTime() - Date.now());
  if (a >= 12 * 36e5) return left(t);
  if (a < 6e4) return 'under a minute';
  const h = Math.floor(a / 36e5), m = Math.floor((a % 36e5) / 6e4);
  return h ? `${h} hr${m ? ` ${m} min` : ''}` : `${m} min`;
}
const cap = s => String(s).replace(/^./, c => c.toUpperCase());
const ms = t => (t == null ? null : new Date(t).getTime());

// ---- button ----
/** btn({ label, kind: 'filled'|'quiet'|'link'|'hot', href, act, icon, big, id, disabled, loading, newTab, full, attrs })
 *  href makes it a link; otherwise a button with data-act="<act>". 'hot' is the filled button in coral (it counts as the page's
 *  one filled button). loading shows a spinner and stops clicks. full stretches it to its column. attrs: extra attributes (html). */
export function btn({ label, kind = 'quiet', href = '', act = '', icon = '', big = false, id = '', disabled = false, loading = false, newTab = false, full = false, attrs = '' } = {}) {
  const k = kind === 'hot' ? 'filled hot' : kind;
  const cls = `btn ${k}${big ? ' big' : ''}${full ? ' full' : ''}${loading ? ' is-loading' : ''}`;
  const inner = `${loading ? ic('loader-circle', 'spin') : icon ? ic(icon) : ''}<span>${esc(label)}</span>${newTab ? ic('external-link', 'out') : ''}`;
  const more = `${id ? ` id="${esc(id)}"` : ''}${act ? ` data-act="${esc(act)}"` : ''}${attrs ? ' ' + attrs : ''}`;
  return href && !disabled && !loading
    ? `<a class="${cls}" href="${esc(href)}"${newTab ? ' target="_blank" rel="noopener"' : ''}${more}>${inner}</a>`
    : `<button class="${cls}" type="button"${disabled || loading ? ' disabled' : ''}${loading ? ' aria-busy="true"' : ''}${more}>${inner}</button>`;
}

// ---- pills ----
const POS_TONE = { strongly_support: 'pos-ss', support: 'pos-s', support_amend: 'pos-sa', strongly_oppose: 'pos-so', oppose: 'pos-o', monitor: 'pos-m', neutral: 'pos-c', '': 'pos-none' };
/** posWords(key) -> HIPHI's position in the data layer's own words ("Support w/ amendments"); "No position yet" for none. */
export const posWords = key => (key ? (POSITIONS.find(p => p[0] === key) || [])[1] : '') || 'No position yet';
/** pill(text, tone) -> a small rounded label. tone: a POSITIONS key (support, strongly_support, support_amend, oppose,
 *  strongly_oppose, neutral, monitor, '' ) which also draws that position's shape, or one of green, gold, coral, blue, grey, plain. */
export function pill(text, tone = 'plain') {
  const isPos = Object.hasOwn(POS_TONE, tone);
  return `<span class="pill ${isPos ? 'pos ' + POS_TONE[tone] : 'tone-' + (/^(green|gold|coral|blue|grey|plain)$/.test(tone) ? tone : 'plain')}">${isPos ? '<i aria-hidden="true"></i>' : ''}${esc(text)}</span>`;
}
/** posPill(billOrKey) -> the position pill for a bill (b.position) or a POSITIONS key, in the data layer's words. */
export const posPill = x => { const key = (x && typeof x === 'object' ? x.position : x) || ''; return pill(posWords(key), Object.hasOwn(POS_TONE, key) ? key : ''); };

// ---- state marks: an icon shape AND a word, never colour alone ----
const STATES = {
  'not-started': ['Not started', 'circle-dashed', 'mut'], writing: ['Writing', 'pen-line', 'ink'], approval: ['Approval', 'hourglass', 'ink'],
  second: ['Second look', 'eye', 'ink'], ready: ['Ready to file', 'send', 'green'], held: ['Held until checked', 'triangle-alert', 'gold'], filed: ['Filed', 'circle-check', 'green'],
  'sent-back': ['Sent back', 'corner-up-left', 'gold'], late: ['Late', 'triangle-alert', 'gold'], missed: ['Missed', 'circle-x', 'coral'],
};
const STATE_ALIAS = { 'second-look': 'second', 'ready-to-file': 'ready', 'held-until-checked': 'held', 'sentback': 'sent-back', 'changes_requested': 'sent-back', draft: 'writing', submitted: 'approval', approved: 'ready', review: 'approval', second_review: 'second' };
/** STATE_KEYS: the testimony states stateMark knows, in the order a letter moves through them. */
export const STATE_KEYS = Object.keys(STATES);
/** stateMark(state, { label, small }) -> a testimony state. state: not-started, writing, approval, second, ready, held (amber: filing
 *  is held until the letter is checked, heldOf), filed, sent-back, late (amber, still accepted), missed (red); the printed words work too
 *  ("Ready to file"). label replaces the words
 *  ("Late, still accepted until 1:10 PM") but the shape stays. */
export function stateMark(state, { label = '', small = false } = {}) {
  let k = String(state || '').trim().toLowerCase().replace(/\s+/g, '-'); k = STATE_ALIAS[k] || k;
  const [words, icon, tone] = STATES[k] || [String(state || ''), 'circle', 'mut'];
  return `<span class="state st-${tone}${small ? ' sm' : ''}" data-state="${esc(k)}">${ic(icon)}<span>${esc(label || words)}</span></span>`;
}
/** stateOf(draft, bill, hearing?) -> one hearing's letter as staff8 names it, from the data layer's own testimonyState (so every
 *  page says one state one way): { key, base, stage, word, late, sentBack, noDraft, stale }, or null when the sitting was
 *  cancelled with no new date. base: not-started, writing, sent-back, approval, second, ready, filed or missed (a stateMark key);
 *  key: 'late' while the Capitol's deadline has passed and the hearing has not started (still accepted), else base;
 *  stage: the letter page's stepper stage, 0 The notice, 1 Write, 2 Approval, 3 File, 4 Filed (missed is 3: "Did we file?").
 *  draft null means the hearing is set and no letter exists yet. hearing defaults to the draft's own (staff6/model.js draftHearing). */
export function stateOf(d, b, h) {
  const st = testimonyState(d || null, b, h === undefined ? {} : { h });
  if (!st) return null;
  const base = st.key === 'filed' ? 'filed' : st.key === 'missed' ? 'missed' : st.key === 'approve' ? 'approval' : st.key === 'second' ? 'second'
    : st.key === 'file' ? 'ready' : st.noDraft ? 'not-started' : st.sentBack ? 'sent-back' : 'writing';
  const stage = { 'not-started': 0, writing: 1, 'sent-back': 1, approval: 2, second: 2, ready: 3, missed: 3, filed: 4 }[base];
  const hr = h !== undefined ? h : d ? draftHearing(d) : null, now = Date.now(), t = x => (x ? new Date(x).getTime() : NaN);
  const late = !['filed', 'missed'].includes(base) && !!hr && hr.status !== 'cancelled' && t(hr.testimony_deadline) <= now && now < t(hr.scheduled_at);
  return { key: late ? 'late' : base, base, stage, word: STATES[base][0], late, sentBack: !!st.sentBack, noDraft: !!st.noDraft, stale: !!st.stale };
}
const MARKS = {
  hearing: ['Hearing scheduled', 'calendar', 'blue'], cleared: ['Cleared the deadline', 'check', 'green'], waiting: ['Needs a hearing', 'clock', 'mut'],
  soon: ['Needs a hearing soon', 'clock', 'gold'], risk: ['At risk', 'triangle-alert', 'coral'], deferred: ['Heard and deferred', 'circle-alert', 'coral'], stopped: ['Stopped this year', 'ban', 'grey'],
};
/** mark(kind, words) -> a bill's or an issue's standing (spec section 1): hearing (blue calendar), cleared (green check),
 *  waiting (grey clock), soon (amber clock, 7 days), risk, deferred (red), stopped (grey). words replaces the default words. */
export function mark(kind, words = '') {
  const [w, icon, tone] = MARKS[kind] || [words, 'circle', 'mut'];
  return `<span class="state st-${tone}" data-mark="${esc(kind)}">${ic(icon)}<span>${esc(words || w)}</span></span>`;
}

// ---- a letter held for a position change: ONE rule for a step's state, time and words (R-431 last pass, CONTRACT.md) ----
// staff7's model (do_check.js holdFor, gap B): a letter approved (or sent for approval) before HIPHI's position changed is held. Its File step
// is offered to nobody (staff7/calendar.js:202 leaves it out), the person who checks it (staff7's writerOf: the bill's lead first; none, an
// admin) has the step Check your testimony instead, and every page says it with heldOf's line. Pages ask these; they never copy them.
const idOf = me => (me && typeof me === 'object' ? me.id : me) ?? null;
/** heldOf(step, { me }) -> null, or { checker, who, line, hold } when the letter of step (step.bill, step.draft) is held (staff7/do_check.js
 *  holdFor). checker: the id of whoever checks it (null: an admin); who: "you" when checker is me, else the first name, else "an admin";
 *  line: the one sentence every page uses, "Filing is held until James checks it." ("until you check it."); hold: staff7's own record
 *  ({ from, to, waiting, cross, h, d, writer }). me (an advocate or an id) defaults to the person looking; { me: null } names everyone. */
export function heldOf(s, { me = S.me } = {}) {
  if (s == null || typeof s !== 'object' || s instanceof Date || !s.bill || !s.draft) return null;
  const hd = holdFor(s.bill, s.draft); if (!hd) return null;
  const checker = hd.writer || null, you = !!checker && checker === idOf(me);
  const who = you ? 'you' : checker ? first(advocate(checker)) : 'an admin';
  return { checker, who, line: `Filing is held until ${who} ${you ? 'check' : 'checks'} it.`, hold: hd };
}
/** isOffered(step) -> false for a File step (kind 'file') whose letter is held (heldOf); true for every other step. Every list of someone's
 *  steps filters with it (Home, Your steps, Calendar, Team, the bill page's NEXT FOR YOU, Waiting, a page's "Next for you"), as
 *  staff7/calendar.js:202 does; the person who checks it sees Check your testimony instead, its own step. */
export const isOffered = s => !(s && typeof s === 'object' && s.kind === 'file' && heldOf(s, { me: null }));
/** approvesOf({ draft, hearing }, { me }) -> who approves a letter, said one way on every page that names it (the letter page, Team's rows and
 *  sheets; R-431 re-score: Team said "Jaylen has this" for an approval the letter page gives to "Kris or Nate"):
 *  { words: "Kris or Nate approves it (Jaylen or Jess can stand in)", main: [the main approvers, as advocates, in the words' order] }.
 *  The names are staff7's approverLine (staff6 approverWords: the main approvers, then who can stand in), so no page decides who approves.
 *  approverLine stops naming the stand-ins once the Capitol's deadline has passed, yet the data still gives them the step (staff6
 *  standingIn): they are named here. main follows approverWords' own pick (an admin, or an approver who did not send it), "you" first.
 *  names: the main approvers in the words' own form ("Kris or Nate", "you or Kris", "an admin"), for a sentence of a page's own, as Home's
 *  "Kevin sent it for Kris or Nate's approval; you can stand in." (R-431 re-score: a stand-in read "sent it for your approval"). */
export function approvesOf(s, { me = S.me } = {}) {
  const d = s?.draft ?? null, h = s?.hearing ?? (d ? draftHearing(d) : null), m = me && typeof me === 'object' ? me : advocate(me) || null;
  const ap = approverLine(d, h, m), main = ap.main || 'an admin';
  let stand = ap.stand;
  if (!stand) {
    const xs = (S.advocates || []).filter(a => a.is_active !== false && a.id !== d?.submitted_by && standingIn(a, h)), meIn = xs.some(a => a.id === m?.id);
    const ns = [...(meIn ? ['you'] : []), ...xs.filter(a => a.id !== m?.id).map(first)];
    if (ns.length) stand = `${ns.length < 2 ? ns[0] : `${ns.slice(0, -1).join(', ')} or ${ns[ns.length - 1]}`} can stand in`;
  }
  const act = (S.advocates || []).filter(a => a.is_active !== false && (a.is_admin || (a.can_approve && a.id !== d?.submitted_by)));
  return { words: `${cap(main)} ${main === 'you' ? 'approve' : 'approves'} it${stand ? ` (${stand})` : ''}`, names: main, main: [...act.filter(a => a.id === m?.id), ...act.filter(a => a.id !== m?.id)] };
}
/** heldMark(small) -> the amber chip "Held until checked" (a triangle and the words): stateMark('held'). */
export const heldMark = small => stateMark('held', { small: !!small });
// the hold as the time parts below read it: a File step (or a letter with no kind) whose letter is held, or the hold a clock or due box was
// drawn with (data-clock: retime has no bill to ask). Check your testimony is never held: it is the step that is due.
const holdIn = (s, me = S.me) => {
  if (s == null || typeof s !== 'object' || s instanceof Date || s.kind === 'check') return null;
  if (!s.bill && s.held && typeof s.held === 'object' && s.held.line) return s.held;
  return !s.kind || s.kind === 'file' ? heldOf(s, { me }) : null;
};

// ---- time ----
const HOT_MS = 4 * 36e5;   // "due within hours"
// The letter steps whose team time is handed on before the Capitol's deadline (staff6/steps.js HAND): once that time has gone, the
// step's time is the deadline itself (staff6 actBy's 'now').
const HANDED = new Set(['write', 'resubmit', 'approve', 'second', 'file']);
/** stepAt(step) -> the time a step is shown with, the same on every staff8 page: its own `at` (the team's time), except Check your
 *  testimony, whose time is the Capitol's deadline of the letter it holds back from filing, as its own page says (R-431 F2: staff7's
 *  step keeps the start of the day as its `at`, which Home read as "9 hr" to go when it was 9 hours ago). Also takes a time. */
export function stepAt(s) {
  if (s == null || typeof s !== 'object' || s instanceof Date) return ms(s);
  return s.kind === 'check' && s.due != null ? ms(s.due) : ms(s.at);
}
/** shownStep(step) -> the step itself, with stepAt(step) as its `at`: for code that reads step.at on its own (a row's time, a sentence). */
export const shownStep = s => (s && typeof s === 'object' && !(s instanceof Date) && s.kind === 'check' && s.due != null && ms(s.at) !== ms(s.due) ? { ...s, at: ms(s.due) } : s);
// late, still accepted: the step says so (staff6's act 'late'), or Check your testimony once its letter's deadline has gone while the hearing is
// still ahead (staff7 never calls that step past due: steps.js pastDue). untilOf: until when it is still accepted (the hearing's start).
const startOf = s => ms(s.hearing?.scheduled_at);
const lateOf = s => !!(s.late || s.tone === 'late') || (s.kind === 'check' && stepAt(s) != null && stepAt(s) <= Date.now() && (startOf(s) ?? -Infinity) > Date.now());
const untilOf = s => ms(s.until) ?? startOf(s);
/** nowOf(step) -> true when the team's own time for a letter step has run out and the Capitol's deadline is still ahead, so the step is
 *  to be done now (staff6 actBy's 'now'; staff7: "Resubmit now. The Capitol’s deadline is today 2:00 PM, in 4 hours.", staff7/parts.js:59).
 *  Clocks, due boxes and tones all say it one way (R-431 F7): coral, never a calm count of the time to spare. */
export function nowOf(s) {
  if (s == null || typeof s !== 'object' || s instanceof Date || s.late || s.kind === 'missed' || s.tone === 'overdue' || holdIn(s)) return false;   // held: nothing to do now
  const due = ms(s.due);
  if (due == null || due <= Date.now()) return false;
  return s.act?.kind === 'now' || (HANDED.has(s.kind) && ms(s.at) === due);
}
/** nowWords(step, label) -> "Resubmit now", "Send for approval now": a due box's "… by" label made "… now", else the step's own verb
 *  (staff7's LABEL), else "Do it now" (staff7's words). */
export const nowWords = (s, label = '') => (/\sby$/.test(label) ? label.replace(/\s+by$/, ' now') : `${LABEL[s?.kind] || 'Do it'} now`);
/** toneOf(step) -> 'hot' (due within 4 hours, to be done now, or past due and no longer accepted), 'amber' (held until checked, heldOf;
 *  or late, still accepted) or 'calm'. Cards, clocks and due boxes all ask this, so they agree. Also takes { at } or a time. */
export function toneOf(s) {
  if (s == null) return 'calm';
  if (typeof s !== 'object' || s instanceof Date) s = { at: s };
  const at = stepAt(s), now = Date.now();
  if (holdIn(s)) return 'amber';
  if (s.kind === 'missed' || s.tone === 'overdue') return 'hot';
  if (lateOf(s)) return 'amber';
  if (nowOf(s)) return 'hot';
  if (at == null) return 'calm';
  return at - now < HOT_MS ? 'hot' : 'calm';
}
// under a held step: the Capitol's deadline and the time to it; once that has gone, until when late testimony is still accepted
const heldDue = s => {
  const due = ms(s.due), u = untilOf(s), now = Date.now();
  if (due == null) return '';
  if (due > now) return `The Capitol’s deadline is ${dayTime(due)}, in ${leftExact(due)}.`;
  return `The Capitol’s deadline was ${dayTime(due)}.${u != null && u > now ? ` Late, still accepted until ${dayTime(u)}.` : ''}`;
};
const clockWords = s => {
  const at = stepAt(s), now = Date.now(), hd = holdIn(s);
  if (hd) return { tone: 'amber', big: 'Held', word: 'until checked', small: `${hd.line} ${heldDue(s)}`.trim() };
  const tone = toneOf(s);
  if (tone === 'amber') { const u = untilOf(s) ?? at; return { tone, big: 'Late', word: 'still accepted', small: u != null ? `Until ${dayTime(u)}` : '' }; }
  if (s.kind === 'missed' || s.tone === 'overdue' || (at != null && at <= now)) return { tone: 'hot', big: 'Past due', word: '', small: at != null ? `Was due ${dayTime(at)}` : '' };
  if (nowOf(s)) return { tone: 'hot', big: 'Now', word: '', small: `The Capitol’s deadline is ${dayTime(ms(s.due))}` };
  if (at == null) return { tone, big: s.kind && noClock(s) ? 'No due date' : 'When you can', word: '', small: '' };
  const words = dayTime(at);
  if (/^tomorrow/.test(words) && at - now >= 12 * 36e5) return { tone, big: 'Tomorrow', word: '', small: `Due ${words}` };
  return { tone, big: leftExact(at), word: 'left', small: `Due ${words}` };
};
// A clock or a due box with a time carries what it was drawn from (data-clock: the step's times and marks, never its words), so the
// frame's minute can draw it again in place while the page itself is not drawn again because a field has the focus (R-430 CODE-1,
// then the final check's CHK-5: "1 hr 58 min left" stood still while a note was typed). retime() below does it.
const drawnFrom = (k, s, o) => {
  if (stepAt(s) == null) return '';
  const hd = holdIn(s);   // a held step keeps its hold (and its line) for retime, which has no bill to ask
  return ` data-clock="${esc(JSON.stringify({ k, o, s: { at: stepAt(s), until: untilOf(s), due: ms(s.due), late: lateOf(s), tone: s.tone || '', kind: s.kind || '', ...(nowOf(s) ? { act: { kind: 'now' } } : {}), ...(hd ? { held: { checker: hd.checker, who: hd.who, line: hd.line } } : {}) } }))}"`;
};
/** clock(stepOrTime) -> A's time-left block: a large Fraunces number, a word, the exact time under it. Coral when due within
 *  hours, past due or to be done now (nowOf: "Now", the Capitol's deadline under it); amber when late but still accepted, and when held
 *  ("Held until checked", heldOf's line and the Capitol's deadline under it; never "Now"). Reads step.at
 *  (the team's time; stepAt), step.due, step.act, step.until, step.late, step.tone, step.kind. */
export function clock(s) {
  if (s == null || typeof s !== 'object' || s instanceof Date) s = { at: s };
  const c = clockWords(s);
  return `<div class="clock ${c.tone}"${drawnFrom('clock', s)}><b>${esc(c.big)}</b>${c.word ? `<span>${esc(c.word)}</span>` : ''}${c.small ? `<small>${esc(c.small)}</small>` : ''}</div>`;
}
/** dueBox(step, { label }) -> the due box of a step's page: the team's own time first (step.at), the time left, and the
 *  Capitol's deadline under it (step.due) when it differs. Coral within hours; amber "Late, still accepted". When the team's own time has
 *  gone (nowOf) it says "Resubmit now" (the label's verb) in coral, with "The Capitol’s deadline is today 2:00 PM, in 4 hr 59 min" under it.
 *  A held step (heldOf: step.bill and step.draft) is amber "Held until checked", with "Filing is held until James checks it." and "The
 *  Capitol’s deadline is today 10:00 AM, in 59 min." under it. */
export function dueBox(s, { label = '' } = {}) {
  const hd = holdIn(s);
  if (hd) {   // held (R-431 last pass, X2): amber "Held until checked", heldOf's line and the Capitol's deadline under it, never "File now"
    const t = heldDue(s);
    return `<div class="due amber held"${drawnFrom('due', s, { label })}><b>Held until checked</b><small>${esc(hd.line)}</small>${t ? `<small>${esc(t)}</small>` : ''}</div>`;
  }
  if (nowOf(s)) {   // the team's own time has gone: the step's verb and "now", the Capitol's deadline and the time to it under (R-431 F7, staff7/parts.js:59)
    const due = ms(s.due);
    return `<div class="due hot now"${drawnFrom('due', s, { label })}><b>${esc(nowWords(s, label))}</b><small>${esc(`The Capitol’s deadline is ${dayTime(due)}, in ${leftExact(due)}`)}</small></div>`;
  }
  const c = clockWords(s), at = stepAt(s), due = ms(s.due), late = c.tone === 'amber';
  const head = label || (late ? 'Late, still accepted' : c.big === 'Past due' ? 'Past due' : 'Due');
  const big = late ? cap(c.small) : at != null ? cap(dayTime(at)) : c.big;
  const sub = late || c.big === 'Past due' || at == null ? '' : c.word ? `${c.big} ${c.word}` : '';
  const capitol = due != null && due !== at ? `The Capitol’s deadline ${due <= Date.now() ? 'was' : 'is'} ${dayTime(due)}` : '';
  return `<div class="due ${c.tone}"${drawnFrom('due', s, { label })}><span>${esc(head)}</span><b>${esc(big)}</b>${sub ? `<i>${esc(sub)}</i>` : ''}${capitol ? `<small>${esc(capitol)}</small>` : ''}</div>`;
}
/** stepWhen(step, { me, short }) -> the one phrase for a step's time, lower case so it can follow a name ("Kris has this · <stepWhen>"),
 *  the same in a row, a sentence, a toast or a Slack line. Asked in this order:
 *    held      "held until James checks it" ("held until you check it"; a File step whose letter is held, heldOf)
 *    past due  "past due since today 9:00 AM" (a Did we file?, or a step no longer accepted)
 *    late      "late, still accepted until today 1:10 PM" (until the hearing starts)
 *    now       "due now: the Capitol’s deadline is today 2:00 PM" (the team's own time has gone, nowOf; a colon, so it can end a sentence:
 *              "Resubmit testimony for … is due now: the Capitol’s deadline is today 2:00 PM.")
 *    past due  "past due since today 9:00 AM" (its own time has gone)
 *    due       "due today 2:00 PM" (Check your testimony: its letter's deadline, stepAt)
 *  short (a row or a Slack line about today) says the day only when it is not today: "due now, Capitol’s deadline 2:00 PM", "late, still
 *  accepted until 1:10 PM", "past due since 9:00 AM", "due 2:00 PM", "due tomorrow 9:00 AM". '' for a step with no time. Also takes a time. */
export function stepWhen(s, { me = S.me, short = false } = {}) {
  if (s == null) return '';
  if (typeof s !== 'object' || s instanceof Date) s = { at: s };
  const day = t => (short ? dayTime(t).replace(/^today /, '') : dayTime(t)), hd = holdIn(s, me), at = stepAt(s);
  if (hd) return `held until ${hd.who} ${hd.who === 'you' ? 'check' : 'checks'} it`;
  if (s.kind === 'missed' || s.tone === 'overdue') return at != null ? `past due since ${day(at)}` : 'past due';
  if (lateOf(s)) { const u = untilOf(s) ?? at; return u != null ? `late, still accepted until ${day(u)}` : 'late, still accepted'; }
  if (nowOf(s)) return short ? `due now, Capitol’s deadline ${day(ms(s.due))}` : `due now: the Capitol’s deadline is ${day(ms(s.due))}`;
  if (at == null) return '';
  return at <= Date.now() ? `past due since ${day(at)}` : `due ${day(at)}`;
}
/** leftSpan(t) -> html: leftExact(t) in a span the frame's minute says again in place (retime), for a page's own sentence ("due in
 *  <leftSpan>") on a page that keeps a field. Only the distance is said again; the words around it are the page's until it is drawn again. */
export const leftSpan = t => `<span data-left="${ms(t)}">${esc(leftExact(t))}</span>`;
const TONES = ['hot', 'amber', 'calm'], toneIn = el => TONES.find(t => el.classList.contains(t)) || '';
/** retime(root): the time left said again in place, without drawing the page again (the frame's minute, while a field has the focus):
 *  every clock and due box is drawn again from what it was drawn from (so its words, its tone and "Past due" are exactly what a new
 *  drawing would say), a card follows its own clock's tone, and every leftSpan says leftExact again. Nothing that takes the focus is touched. */
export function retime(root) {
  for (const el of root.querySelectorAll('[data-clock]')) {
    let d; try { d = JSON.parse(el.dataset.clock); } catch { continue; }
    const tp = document.createElement('template'); tp.innerHTML = d.k === 'due' ? dueBox(d.s, d.o || {}) : clock(d.s);
    const nu = tp.content.firstElementChild;
    if (!nu || (nu.className === el.className && nu.textContent === el.textContent)) continue;   // the same words: nothing to do
    const was = toneIn(el), is = toneIn(nu), card = el.closest('.card.next');
    el.replaceWith(nu);
    if (card && was !== is && card.classList.contains(was)) card.classList.replace(was, is);   // a card drawn in its clock's tone keeps it
  }
  for (const el of root.querySelectorAll('[data-left]')) { const w = leftExact(+el.dataset.left); if (el.textContent !== w) el.textContent = w; }
}

// ---- names ----
/** billText(b) -> "Disposable e-cigarette ban · HB 1523" as plain text (for a title or a label). */
export const billText = b => `${nameWords(b)} · ${billNo(b)}`;
/** billName(b, { href }) -> html: our name for the bill (nickname, else the plain title), then ALWAYS its number. href links the name. */
export const billName = (b, { href = '' } = {}) => `<span class="bn">${href ? `<a href="${esc(href)}">${esc(nameWords(b))}</a>` : `<span class="bn-n">${esc(nameWords(b))}</span>`} <span class="bn-no">· ${esc(billNo(b))}</span></span>`;
/** avatar(advocateOrId, { small }) -> the initials circle alone (decorative). */
export function avatar(a, { small = false } = {}) {
  const p = a && typeof a === 'object' ? a : advocate(a), i = String(p?.initials || '?');
  return `<span class="av${small ? ' sm' : ''}${i.length > 2 ? ' av3' : ''}" aria-hidden="true">${esc(i)}</span>`;
}
/** person(advocateOrId, { small, full }) -> the initials circle and the first name (full: the whole name). */
export function person(a, { small = false, full = false } = {}) {
  const p = a && typeof a === 'object' ? a : advocate(a), name = String(p?.full_name || 'Someone');
  return `<span class="person${small ? ' sm' : ''}">${avatar(p, { small })}<span>${esc(full ? name : name.split(' ')[0])}</span></span>`;
}

// ---- the "next" card ----
/** card({ step, kicker, title, no, href, pos, facts, reason, state, button, link, tone, clock, h, id })
 *  A's card for one thing that needs you: the clock column, then kicker, title, facts, the reason it is yours, ONE filled button
 *  and at most one quiet link. step feeds the clock and the tone (or pass tone: 'hot'|'amber'|'calm' and clock: html, or clock: ''
 *  for none). title and no are text ("Name" and "HB 1523"); href links the title. pos, facts, reason, state, button and link are
 *  html (use posPill, stateMark, btn). h is the heading level (2). It stacks by itself when its column is narrow. */
export function card({ step = null, kicker = '', title = '', no = '', href = '', pos = '', facts = '', reason = '', state = '', button = '', link = '', tone = '', clock: clk, h = 2, id = '' } = {}) {
  const t = tone || toneOf(step), c = clk !== undefined ? clk : step ? clock(step) : '';
  const name = href ? `<a href="${esc(href)}">${esc(title)}</a>` : esc(title);
  return `<article class="card next ${t}${c ? '' : ' noclock'}"${id ? ` id="${esc(id)}"` : ''}>${c ? `<div class="card-clock">${c}</div>` : ''}<div class="card-body">`
    + `${kicker ? `<p class="kick">${esc(kicker)}</p>` : ''}<h${h} class="card-t">${name}${no ? ` <em>${esc(no)}</em>` : ''}</h${h}>`
    + `${pos || facts ? `<p class="facts">${pos}${pos && facts ? ' ' : ''}${facts}</p>` : ''}${state ? `<p class="card-state">${state}</p>` : ''}${reason ? `<p class="reason">${reason}</p>` : ''}`
    + `${button || link ? `<div class="acts">${button}${link}</div>` : ''}</div></article>`;
}

// ---- stepper ----
/** stepper(stages, current, { viewing, label }) -> A's numbered stepper. stages: ['The notice', 'Write', ...] or
 *  [{ label, href }]; current: the index of the stage the letter is at. Stages before it are done (a check) and are links when
 *  they have an href; viewing: the index being looked at when the person looks back. In a narrow column only the open stage is named.
 *  A screen reader hears every stage by its own words at any width ("Write, done"): the drawn label is hidden in a narrow column
 *  (base.css), so the name is a hidden copy and the drawn label and number stay out of it (R-431 re-score P7: a done stage was "(done)"). */
export function stepper(stages, current = 0, { viewing = null, label = 'Progress' } = {}) {
  const view = viewing == null ? current : viewing;
  return `<ol class="stepper" aria-label="${esc(label)}">${stages.map((s, i) => {
    const o = typeof s === 'string' ? { label: s } : s, done = i < current, cur = i === current, on = i === view;
    const inner = `<b aria-hidden="true">${done ? ic('check') : i + 1}</b><span class="stp-l" aria-hidden="true">${esc(o.label)}</span><span class="vh">${esc(o.label)}${done ? ', done' : ''}</span>`;
    const cls = `${done ? 'done' : cur ? 'cur' : 'todo'}${on ? ' on' : ''}`;
    return `<li class="${cls}"${cur ? ' aria-current="step"' : ''}>${(done || (cur && view !== current)) && o.href ? `<a href="${esc(o.href)}">${inner}</a>` : `<span class="stp">${inner}</span>`}</li>`;
  }).join('')}</ol>`;
}

// ---- sections, boxes, rows ----
/** section(title, body, { count, fold, open, id, level, aside }) -> a titled part of a page. body and aside are html. count: a quiet
 *  number after the title. fold: a <details> that opens on a click (open: start open). An empty body should be quiet('…'). */
export function section(title, body, { count = null, fold = false, open = false, id = '', level = 2, aside = '' } = {}) {
  const head = `<h${level} class="sec-h">${esc(title)}${count != null ? ` <span class="count">${esc(count)}</span>` : ''}</h${level}>`;
  return fold
    ? `<details class="sec fold"${id ? ` id="${esc(id)}"` : ''}${open ? ' open' : ''}><summary>${head}${ic('chevron-down', 'chev')}</summary><div class="sec-b">${body}</div></details>`
    : `<section class="sec"${id ? ` id="${esc(id)}"` : ''}><div class="sec-top">${head}${aside}</div><div class="sec-b">${body}</div></section>`;
}
/** quiet(text, { icon }) -> the calm empty line ("Nothing is waiting on others."). */
export const quiet = (text, { icon = '' } = {}) => `<p class="quietline">${icon ? ic(icon) : ''}<span>${esc(text)}</span></p>`;
/** box(title, body, { note, level, tone }) -> A's titled box on a reading page. body is html; note: quiet words beside the title;
 *  tone: '' | 'hot' | 'green' (a tinted box, for the one Next thing). */
export const box = (title, body, { note = '', level = 3, tone = '' } = {}) => `<section class="box${tone ? ' ' + tone : ''}">${title ? `<h${level} class="box-h">${esc(title)}${note ? ` <small>${esc(note)}</small>` : ''}</h${level}>` : ''}${body}</section>`;
/** kv(rows) -> a two-column list of facts. rows: [[label, valueHtml], ...]; a row with an empty value is left out. */
export const kv = rows => `<dl class="kv">${rows.filter(r => r && r[1]).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
/** row({ href, title, sub, icon, right, current, tone, no }) -> one line of a list that opens something: an icon, a title
 *  (and no, the bill number, after it), a quiet second line, and a fact on the right. sub and right are html. current marks the
 *  row whose page is showing (aria-current). tone: '' | 'hot' | 'amber' colours the right-hand fact. */
export const row = ({ href = '#/', title = '', sub = '', icon = '', right = '', current = false, tone = '', no = '' } = {}) =>
  `<a class="row${tone ? ' ' + tone : ''}" href="${esc(href)}"${current ? ' aria-current="true"' : ''}>${icon ? `<span class="row-i">${ic(icon)}</span>` : ''}<span class="row-m"><span class="row-t">${esc(title)}${no ? ` <span class="bn-no">· ${esc(no)}</span>` : ''}</span>${sub ? `<span class="row-s">${sub}</span>` : ''}</span>${right ? `<span class="row-r">${right}</span>` : ''}</a>`;
/** tabs(items, { label }) -> the filter pills (Mine · Top priority · All tracked). items: [{ label, href, on, count }]; each is a link. */
export const tabs = (items, { label = 'Show' } = {}) => `<nav class="tabs" aria-label="${esc(label)}">${items.map(t => `<a href="${esc(t.href)}"${t.on ? ' aria-current="true"' : ''}>${esc(t.label)}${t.count != null ? ` <span class="count">${esc(t.count)}</span>` : ''}</a>`).join('')}</nav>`;

// ---- the top row of an opened page ----
/** backBar(ctx, { close }) -> "Back to <where you came from>" top left and a Close X top right (close: false leaves the X out).
 *  The frame answers both (and Escape); the words come from ctx.backLabel(). Put it first in an opened page, above the h1. */
export const backBar = (ctx, { close = true } = {}) => `<div class="backbar"><a class="back" data-back href="${esc(ctx.backHref())}">${ic('chevron-left')}<span>${esc(ctx.backLabel())}</span></a>${close ? `<button class="xbtn" type="button" data-back aria-label="Close">${ic('x')}</button>` : ''}</div>`;

// ---- the search boxes' words ----
/** FIND_WORDS: the one placeholder of every search box (the bar's, the one More lends it on a phone, the Search page's own), then the
 *  shorter words a narrow box shows so no width cuts them mid-word (R-430 fix round 2, F3; R-431 review STRUCT-9: one search, one ask).
 *  The frame's fitFind() picks the first that fits each box. */
export const FIND_WORDS = ['Find a bill, issue or person', 'Bill, issue or person'];
