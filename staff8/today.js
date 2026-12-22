// staff8/today.js · Home (R-430 spec sections 1 and 5): the ONE model both Homes draw from, and the pieces both draw with, so the Guide,
// the List and staff7 never disagree. What is urgent, its order, the headline, the later line, Waiting on others and Suggested are
// staff7's own (staff7/home.js homeModel and headline, staff7/steps.js): nothing here decides them again. This file only turns each
// To do entry into a card (the verb, the bill, why it is yours, the hearing in one line, the one button) and works out the rail
// (This week, the team line, what moved). Nothing here writes anything.
import { S, isMine, advocate } from '../staff6/data.js';
import { roomName, plainAction, billRef } from '../staff6/model.js';
import { homeModel, nextHearing, headline, waitText, withMe } from '../staff7/home.js';
import { LABEL, pastDue, laterWords, dayTime, left, cmteWords, weekBounds, first, billName as nameOf, billNo } from '../staff7/steps.js';
import { dateWords, daysTo, sessionDates, touchMap } from '../staff7/words.js';
import { lateSteps, noLeadBills, people } from '../staff7/team_data.js';
import { checkSteps } from '../staff7/do_check.js';   // each person's Check your testimony (staff7's model: the letter's checker has it)
import { homeNeedsYou, HOME_APPROVE, HOME_PUBLISH, HOME_FIX } from '../staff7/public_data.js';
import { needsHearing, deadlineOf } from '../staff7/standing.js';
import { clean } from '../staff7/issues.js';
import { hooks7 } from '../staff7/sort_data.js';
import { esc, ic, btn, card, clock, leftExact, posPill, stateMark, toneOf, row, section, quiet, nowOf, shownStep, isOffered, heldOf, stepWhen, stepAt, stateOf, approvesOf } from './parts.js';   // ONE rule for a step's state, time and words (R-431 last pass)
import { testimonyDue } from '../staff7/bill_words.js';
import { on } from './switches.js';
import { billStep, shownStatus } from '../staff6/steps.js';   // the data layer's own reading of a letter or an ask: whose step it is and its time (as the letter page reads it)
import { weekModel, whoFrom } from './calendar_model.js';   // the Calendar's own week for this person's Mine view: one rule for "my bills", one time for a letter, on Home and the Calendar
import { holderWords } from './calendar_pages.js';   // who has a letter now, in the Calendar's words

const HST = { timeZone: 'Pacific/Honolulu' };
const DAY = 864e5, HOUR = 36e5;
const enc = encodeURIComponent;
const ymd = t => new Date(t).toLocaleDateString('en-CA', HST);
const clockOf = t => new Date(t).toLocaleTimeString('en-US', { ...HST, hour: 'numeric', minute: '2-digit' });
const sameDay = t => ymd(t) === ymd(Date.now());
const cap = s => String(s).replace(/^./, c => c.toUpperCase());
const and = s => String(s || '').replace(/\s*&\s*/g, ' and ');   // "and", never "&", in a committee's name (spec section 1)
const cmte = code => and(cmteWords(code));
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const numWord = n => NUM[n] || String(n);
const nb = s => String(s).replace(/(next due )(.*)$/, (_, a, d) => a + d.replace(/ /g, ' '));   // "PM" never alone on a second line
const billHref = b => `#/bill/${billRef(b).split('/').map(enc).join('/')}`;
const LETTER = new Set(['write', 'resubmit', 'approve', 'second', 'file', 'missed', 'stale']);
// the one button's words: staff7's LABEL for a letter, and a verb for the other steps. A new issue to finish or publish opens the draft's
// own page (staff8's #/issue/<id> since R-431); the button names the act done there, as every other card's does.
const BUTTON = { ...LABEL, ask: 'Ask the chair', chairfu: 'Follow up', decide: 'Decide what next', check: 'Check it', place: 'Set position and issue', finish: 'Finish the draft', publish: 'Publish the issue' };
// a public change's button: an admin looks a held change over (approve it or send it back); a change sent back is the writer's to fix
const PUB_BUTTON = { [HOME_APPROVE]: 'Look it over', [HOME_PUBLISH]: 'Look it over', [HOME_FIX]: 'Fix the words' };

// ---------------------------------------------------------------------------------- why it is yours, by kind
function whyLead(s, me) {
  const b = s.bill, no = s.no;
  if (s.orphan) return me.is_admin ? `Nobody leads ${no} yet, so it comes to the admins.` : `Nobody leads ${no} yet, and you lead its issue.`;
  return (S.assignments?.[b.id] || []).includes(me.id) ? `It came to you because you lead ${no}.` : `It came to you because you help on ${no}.`;
}
function reasonOf(s, me) {
  const d = s.draft, sender = d?.submitted_by && d.submitted_by !== me.id ? advocate(d.submitted_by) : null;
  switch (s.kind) {
    case 'write': return whyLead(s, me);
    case 'resubmit': return s.sentBack ? `It was sent back to you: “${String(s.sentBack).trim()}”` : 'It was sent back to you to fix.';
    case 'file': return `It is approved and ready. ${whyLead(s, me)}`;
    case 'approve': {
      if (me.is_admin || me.can_approve) return sender ? `${first(sender)} sent it for your approval.` : 'It was sent for your approval.';
      // a stand-in (R-431 re-score): whose approval it is in the rule's words (parts.js approvesOf), as the letter page and the Calendar say
      // "Kris or Nate approves it (you or Jaylen can stand in)"; "for your approval" was true only for the approvers
      return `${sender ? `${first(sender)} sent it` : 'It was sent'} for ${approvesOf(s, { me }).names}’s approval; you can stand in.`;
    }
    case 'second': return 'A first letter on a bill gets a second look; you are a reviewer.';
    case 'missed': return 'The hearing has passed and no filing is on record.';
    case 'stale': return `${s.no} has a new version since this letter was written.`;
    case 'ask': {
      const a = s.ask || {}, dl = a.st?.deadline, cm = `${cmte(a.code)} (${a.code})`, many = s.members?.length > 1, vote = !!a.decide;
      const who = s.forWhom ? ` You are asking for ${s.forWhom}.` : '';
      if (!dl) return `${many ? 'These bills need' : `${s.no} needs`} a ${vote ? 'vote' : 'hearing'} in ${cm}.${who}`;
      if (dl.missed) return `The deadline for ${cm} to hear ${many ? 'them' : 'it'} passed on ${dateWords(dl.date)}.${who}`;
      return `${many ? `These ${numWord(s.members.length)} bills stop` : `${s.no} stops`} for the year if ${cm} does not ${vote ? 'vote on' : 'hear'} ${many ? 'them' : 'it'} by ${dateWords(dl.date)}.${who}`;
    }
    case 'chairfu': return 'You asked the chair for a hearing and it is time to follow up.';
    case 'decide': return 'The chair said no. You decide what happens next.';
    case 'check': return 'The position changed after this letter was approved.';
    case 'place': return `You started tracking ${s.no} and lead it. It needs a position and an issue.`;
    default: return s.line || '';
  }
}
const hearingFacts = h => !h ? '' : h.status === 'cancelled' ? 'Its hearing was cancelled, with no new date yet.'
  : `${cmte(h.committee)} ${new Date(h.scheduled_at).getTime() > Date.now() ? 'hears' : 'heard'} it ${dayTime(h.scheduled_at)}${roomName(h.room) ? `, ${roomName(h.room)}` : ''}.`;

// "due in 59 min", "due at 3:00 PM", "late, still accepted until 1:10 PM": how the lede says one entry's time. The time left is
// parts.js leftExact, the card's own, so the sentence and the card never disagree.
const mins = w => w.replace(/^1 min$/, '1 minute').replace(/ min$/, ' minutes');
// a step whose time is behind us: staff7's pastDue, and a Check your testimony whose letter's deadline has passed (pastDue leaves checks out;
// its time is that deadline here, parts.js shownStep), so a time behind us is never read as time to go (R-431 F2: "9 hr" was 9 hours ago)
const behind = s => pastDue(s) || (s.kind === 'check' && s.at != null && new Date(s.at).getTime() <= Date.now());
// the team's own time gone (parts.js nowOf, R-431 F7): staff7's words, "The Capitol’s deadline is 2:00 PM, in 59 min" (staff7/parts.js:59)
const dueAt = s => new Date(s.due).getTime();
const capitolIs = s => { const d = dueAt(s); return `the Capitol’s deadline is ${sameDay(d) ? clockOf(d) : dayTime(d)}${d - Date.now() < 4 * HOUR ? `, in ${leftExact(d)}` : ''}`; };
// A step's time in a sentence is the rule's short phrase (parts.js stepWhen: "due now, Capitol’s deadline 2:00 PM", "late, still accepted until
// 1:10 PM", "past due since 9:00 AM"; R-431 last pass: one short, true sentence); a step simply due keeps the time left, as its card's clock says it
function whenOf(s) {
  const w = stepWhen(s, { short: true });
  if (!/^due (?!now)/.test(w)) return w;
  return s.at - Date.now() < 4 * HOUR ? `due in ${leftExact(s.at)}` : sameDay(s.at) ? `due at ${clockOf(s.at)}` : `due ${dayTime(s.at)}`;
}
// one step to do now, said as its act: "Resubmit it now: the Capitol’s deadline is 2:00 PM, and it still needs approval and filing."
// (R-431 F7; the reviewer's "the Capitol closes" is left out: R-370 found it read as the building closing, staff6/model.js capitolAt)
const NOW_SAY = { write: 'Send it for approval now', resubmit: 'Resubmit it now', approve: 'Approve it now', second: 'Give it the second look now', file: 'File it now' };
const stillNeeds = s => s.kind === 'write' || s.kind === 'resubmit' ? 'approval and filing' : s.kind === 'approve' ? (s.draft?.first_for_bill ? 'a second look and filing' : 'filing') : s.kind === 'second' ? 'filing' : '';
const nowSentence = s => { const still = stillNeeds(s); return `${NOW_SAY[s.kind] || 'Do it now'}: ${capitolIs(s)}${still ? `, and it still needs ${still}` : ''}.`; };
// the time on a row (the List's rows, the Guide's "Then" rows): the time left as staff7's rows say it ("59 min", "Late · until 1:10 PM");
// past a day, the day and the time. Late and past due are the rule's (parts.js stepWhen), so a Check your testimony past its letter's deadline
// with the hearing still ahead is "Late · until" the hearing, as its page says, never "Past due"
const rowTime = s => { const w = stepWhen(s, { short: true }), late = /^late, still accepted until (.+)$/.exec(w);
  return late ? `Late · until ${late[1]}` : /^past due/.test(w) ? 'Past due' : !w ? '' : nowOf(s) ? 'Now' : s.at - Date.now() < DAY ? leftExact(s.at) : cap(dayTime(s.at)); };
// "needed in 1 hr" within a day, else the day and the time the Calendar shows for the same letter
const needWords = at => { const now = Date.now(); return at <= now ? `needed ${leftExact(at)} ago` : at - now < DAY ? `needed in ${leftExact(at)}` : `needed by ${dayTime(at)}`; };

// an at-risk ask's tag, in staff7's words (its Home marks the row "A bill is about to stop."; R-431 F5): "Stops Thu if not heard"
function stopTag(s) {
  const a = s.ask || {}, dl = a.st?.deadline, many = s.members?.length > 1, what = a.decide ? 'no vote' : 'not heard';
  if (!dl?.date || dl.missed) return 'A bill is about to stop.';
  const d = String(dl.date).slice(0, 10), k = daysTo(d);
  const day = k <= 0 ? 'today' : k === 1 ? 'tomorrow' : k < 7 ? new Date(`${d}T12:00:00-10:00`).toLocaleDateString('en-US', { ...HST, weekday: 'short' }) : dateWords(d).split(', ').pop();
  return `${many ? 'They stop' : 'Stops'} ${day} if ${what}`;
}
export const stopHTML = it => it.stop ? `<span class="home-tag">${ic('triangle-alert')}<span>${esc(it.stop)}</span></span>` : '';

// ---------------------------------------------------------------------------------- one To do entry -> one card model
function itemOf(x, me, ctx, risk = null) {
  if (x.type === 'step') {
    const s = shownStep(x.s), many = s.kind === 'ask' && s.members?.length > 1, href = s.href ? ctx.place(s.href) : `#/do/${enc(s.id)}`;   // R-431: a step that names its own place (finish, publish) opens staff8's page for it
    return { id: s.id, type: 'step', kind: s.kind, step: s, kicker: s.verb, title: and(s.name), no: s.no, bill: many ? null : s.bill, href,
      facts: many ? s.members.map(k => `${k.name} · ${k.no}`).join('; ') + '.' : LETTER.has(s.kind) ? hearingFacts(s.hearing) : '',
      reason: reasonOf(s, me), tone: toneOf(s), clock: s.at == null && !behind(s) ? '' : undefined, when: whenOf(s), time: rowTime(s),
      stop: risk?.ids?.has(s.id) ? stopTag(s) : '',   // an ask that holds a bill about to stop (staff7's homeModel risk.ids)
      today: behind(s) || (s.at != null && s.at - Date.now() < DAY),   // the spec's rule: "need you today" counts only what is due within a day
      button: { label: s.kind === 'write' && !s.draft ? 'Start writing' : BUTTON[s.kind] || 'Open the step', href },   // no letter yet: nothing to send, so the letter page's own first words
      link: !many && s.bill ? { label: 'Open the bill', href: billHref(s.bill) } : null };
  }
  if (x.type === 'hearing') {
    const { hr } = x, h = hr.h, ahead = hr.at > Date.now(), href = `#/calendar/hearing/${enc(hr.id)}`, lead = (S.assignments?.[hr.b.id] || []).includes(me.id);
    return { id: `h-${hr.id}`, type: 'hearing', kind: 'hearing', step: null, kicker: 'Hearing today', title: hr.name, no: hr.no, bill: hr.b, href,
      facts: [cmte(h.committee), roomName(h.room)].filter(Boolean).join(', ') + '.', reason: lead ? `You lead ${hr.no}.` : `You follow ${hr.no}.`, tone: 'calm',
      clock: `<div class="clock calm"><b>${esc(clockOf(hr.at))}</b><span>today</span><small>${esc(ahead ? `Starts in ${mins(left(hr.at))}` : `Started ${mins(left(hr.at))} ago`)}</small></div>`,
      when: `a hearing at ${clockOf(hr.at)}`, time: clockOf(hr.at), today: true, button: { label: 'Open the hearing', href }, link: { label: 'Open the bill', href: billHref(hr.b) } };
  }
  // a public change and the lead changes: each opens staff8's own page for it (R-431: public mode's change page, Team's look-over)
  const base = { type: x.type, kind: x.type, step: null, bill: null, facts: '', tone: 'calm', clock: '', when: '', time: '', today: false, link: null, no: '' };
  if (x.type === 'public') { const href = ctx.place(x.p.href), t = x.t == null ? null : new Date(x.t).getTime();   // #/public/change/<id>, or a sent-back bill's #/public/bill/<no>
    // R-431 L7: a change sorts by its bill's testimony deadline (staff7's public rows, x.t), so its card says that time, the public's, in public
    // mode's own words (public_parts.js hearWords: "The public can send testimony until today 10:00 AM.") with the time left, and wears the
    // rule's tone (parts.js toneOf; only the first card shows it). Its row keeps no time word and stays calm (Nate's R-413: "No time word on those rows").
    const facts = t == null ? '' : t > Date.now() ? `The public can send testimony until ${dayTime(t)} · ${leftExact(t)}.` : `The Capitol’s deadline passed ${dayTime(t)}.`;
    // when: the same time for the lede, in the rule's words (whenOf: "due in 59 min"), so "Five things wait for you." is never followed by a
    // later time than the first card says (R-431 re-score L7: "One is due in 1 hr 59 min." over a first card at 59 min). Not on the row (time: '').
    return { ...base, id: `p-${x.p.href}`, kicker: x.p.verb, title: x.p.name, no: x.p.no, href, facts, when: t != null && t > Date.now() ? whenOf({ at: t }) : '', cardTone: t == null ? '' : toneOf({ at: t }), reason: (x.p.lines || []).join(' ') || 'Public words are checked and published in public mode.', button: { label: PUB_BUTTON[x.p.verb] || 'Look it over', href } }; }
  if (x.type === 'leads') { const href = '#/team/changes';
    return { ...base, id: 'leads', kicker: 'Lead changes', title: `Look over ${x.n} lead ${x.n === 1 ? 'change' : 'changes'}`, href, reason: 'Teammates handed bills to each other. An admin looks each change over.', button: { label: x.n === 1 ? 'Look it over' : 'Look them over', href } }; }
  return null;
}

// what waits, when none of it is due within a day: "Four letters wait for your second look."
function waitWords(items) {
  const n = items.length, kinds = new Set(items.map(i => i.kind)), only = (...k) => [...kinds].every(x => k.includes(x));
  const what = only('second') ? 'your second look' : only('approve') ? 'your approval' : only('approve', 'second') ? 'your approval or second look' : '';
  return what ? `${cap(numWord(n))} letters wait for ${what}.` : `${cap(numWord(n))} things wait for you.`;
}
// "Three more letters wait for your second look, the first due tomorrow 10:00 AM.": what waits behind today's steps
function moreWords(rest) {
  const n = rest.length, kinds = new Set(rest.map(i => i.kind)), only = (...k) => [...kinds].every(x => k.includes(x)), w = rest.map(i => i.when).filter(Boolean)[0] || '';
  const what = only('second') ? 'your second look' : only('approve') ? 'your approval' : only('approve', 'second') ? 'your approval or second look' : '';
  return `${cap(numWord(n))} more ${what ? (n === 1 ? 'letter waits' : 'letters wait') : n === 1 ? 'thing waits' : 'things wait'} for ${what || 'you'}${w ? (n === 1 ? `, ${w}` : `, the first ${w}`) : ''}.`;
}
// The lede: when each is due. It never repeats a count the headline already says (R-430 fix round 2, H1): under "3 steps need you
// today." it says only when those steps are due, then what else waits ("Three more letters wait ..."); a hearing is said by its own
// row. Under a headline with no count ("One step is late.", "You're on top of it.") and more than two things, the count comes first
// ("Five things today."), so a busy day is said in the first sentence and not only by the end line (R-430 S4).
function ledeOf(hl, items, counted = false) {
  if (hl.calm) return '';
  if (hl.risk) return hl.link?.text || hl.plain || '';
  if (counted) {
    const mine = items.filter(i => i.type === 'step' && i.today), w = mine.map(i => i.when).filter(Boolean), rest = items.filter(i => !mine.includes(i) && i.type !== 'hearing');
    const due = !w.length ? '' : mine.length === 1 && nowOf(mine[0].step) ? nowSentence(mine[0].step) : mine.length === 1 ? `It is ${w[0]}.` : mine.length === 2 ? (w.length === 1 ? `One is ${w[0]}.` : `One is ${w[0]}. The other is ${w[1]}.`) : w.length === 1 ? `The first is ${w[0]}.` : `The first is ${w[0]}; the next is ${w[1]}.`;
    return [due, rest.length ? moreWords(rest) : ''].filter(Boolean).join(' ');
  }
  const w = items.map(i => i.when).filter(Boolean), n = items.length;
  if (!w.length) return '';
  if (n === 1) return items[0].type === 'hearing' ? `Your hearing is today at ${items[0].time}.` : nowOf(items[0].step) ? nowSentence(items[0].step) : `It is ${w[0]}.`;
  if (n === 2) return w.length === 1 ? `One is ${w[0]}.` : `One is ${w[0]}. The other is ${w[1]}.`;
  const soon = items.some(i => i.today), count = items.every(i => i.today) ? `${cap(numWord(n))} things today.` : waitWords(items);
  return w.length === 1 ? `${count} One is ${w[0]}.` : soon ? `${count} The first is ${w[0]}; the next is ${w[1]}.` : `${count} The first is ${w[0]}.`;
}

// ---------------------------------------------------------------------------------- the model
// The sort queue is read after the first draw (staff7/sort_data.js ensure): when it lands, draw again the way the minute does (never over
// a field being typed in). staff7's frame sets this hook for itself; staff8's frame does not yet, so Home does.
if (!hooks7.render) hooks7.render = () => { memo.v = null; try { window.__staff8?.tick(); } catch { /* the minute's tick draws it */ } };
let memo = { steps: null, me: null, at: 0, v: null };   // the List Home asks twice in one draw (the list and the overview): worked out once
// An approved letter's File step as the data layer reads it for the person looking (staff6 billStep, the letter page's own reading, with the
// facts its due box is drawn from), so the time is the rule's (parts.js stepWhen, short, as Team's rows say it):
// { who: "Kris", you, nobody, when: "due now, Capitol’s deadline 10:00 AM" }, or null when the data holds no File step for it.
function fileOf(w, me) {
  let bs = null;
  try { bs = withMe(me, () => billStep(w.b, { viewer: me, d: w.d, h: w.h })); } catch (e) { console.error(e); return null; }
  if (!bs || bs.kind !== 'file') return null;
  const due = testimonyDue(w.h), start = w.h.scheduled_at ? new Date(w.h.scheduled_at).getTime() : null;
  const s = { kind: 'file', bill: w.b, draft: w.d, hearing: w.h, at: bs.act?.at ?? bs.due ?? due, due: bs.due ?? due, until: bs.until ?? start,
    late: bs.act?.kind === 'late', tone: shownStatus(bs)?.tone || 'neutral', act: bs.act ? { kind: bs.act.kind } : null };
  return { who: bs.whose?.words || '', you: !!bs.whose?.you, nobody: !!(bs.nobody || bs.whose?.nobody), when: stepWhen(s, { me, short: true }) };
}
// R-431 L2: a bill at risk is said only to whoever leads it or holds its ask. staff7's riskFor takes every bill of mine, so one I follow, or one
// under an issue I lead, stayed at risk on my Home after I gave it away ("Ask for a hearing on … by Thu, Mar 19" to James, while Jess, who
// holds the ask, read "by tomorrow 8:30 AM"). The steps that hold a bill and staff7's order stay as they were.
const leadsIt = (me, b) => (S.assignments?.[b.id] || []).includes(me?.id);
const asksFor = (s, b) => s.kind === 'ask' && (s.members ? s.members.map(x => x.bill) : [s.bill]).some(x => x?.id === b.id);
export function riskOf(me, rk, steps) {
  if (!rk?.bills?.length) return rk;
  const bills = rk.bills.filter(b => leadsIt(me, b) || steps.some(s => asksFor(s, b)));
  return bills.length === rk.bills.length ? rk : { ...rk, bills, bill: rk.step ? rk.bill : bills[0] || null };
}
/** waitRow(w, me, ctx) -> [] or [{ id, title, no, at, line, href }]: one entry of staff7's Waiting on others as Home shows it. A held letter
 *  (parts.js heldOf) waits on whoever checks it, by its Capitol deadline (the check's own time): "Waiting on James to check it · needed in
 *  59 min". For that person it is their own Check your testimony, so it is not waiting on others (an admin's, when nobody leads; R-431 X4). */
export function waitRow(w, me, ctx) {
  const hd = w.kind === 'letter' && w.b && w.d ? heldOf({ bill: w.b, draft: w.d }, { me }) : null;
  if (hd && (hd.checker ? hd.checker === me?.id : !!me?.is_admin)) return [];
  // R-431 L1: an approved letter waits on whoever files it, never "to approve" (staff7's waitText knows only approving and a second look). Its
  // state is the letter page's (parts.js stateOf), its filer and its time the data layer's File step (billStep, as the letter page's due box
  // reads it), said in the rule's words (parts.js stepWhen): "Waiting on Kris to file · due now, Capitol’s deadline 10:00 AM", as Team says it
  const fs = !hd && w.kind === 'letter' && w.b && w.h && w.d && stateOf(w.d, w.b, w.h)?.base === 'ready' ? fileOf(w, me) : null;
  if (fs?.you) return [];   // the filing is my own step, in my To do: it does not wait on others (as a check does not for its checker)
  const at = hd && w.h ? new Date(testimonyDue(w.h)).getTime() : w.at != null ? new Date(w.at).getTime() : null;
  // when: the time words the row says, which the section's heading repeats for its soonest row (R-431 re-score L1: the heading said "needed
  // in 59 min" over a row that said "due now, Capitol’s deadline 10:00 AM" for the same filing)
  const when = fs ? fs.when || '' : at != null ? needWords(at) : '';
  const said = fs ? `${fs.nobody ? 'No owner yet' : `Waiting on ${fs.who} to file`}${when ? ` · ${when}` : ''}`
    : `${hd ? `Waiting on ${hd.who} to check it` : waitText(w).replace(/ · needed .*$/, '')}${when ? ` · ${when}` : ''}`;
  return [{ id: w.id, title: and(w.name), no: w.no || '', at, when,
    line: w.kind === 'public' || w.kind === 'ask' ? w.line : said,
    // a letter opens its letter page; an ask its reply page, a public change or a draft issue its own page; any other its Waiting on others page
    href: w.kind === 'letter' && w.b && w.h ? `#/letter/${enc(w.b.id)}/${enc(w.h.id)}` : ctx.place(w.href || `#/waiting/${enc(w.id)}`) }];
}
/** todayModel(ctx) -> what Home holds for ctx.me: { me, m (staff7's homeModel), day, h1 (html), lede, calm, items (one per To do entry but Sort, in
 *  homeModel's order), end, later: { n, words, ids, hide? } | null, sort: { n, text, href } | null, waiting (each with at), suggested, ledeHref (a quiet day: the lede links my next step), nexts: [{ text, href }] }. */
export function todayModel(ctx) {
  const me = ctx.me, all = ctx.steps(), now = Date.now();
  if (memo.v && memo.steps === all && memo.me === me && Math.abs(now - memo.at) < 500) return memo.v;
  // a held letter's File step is offered to nobody (parts.js isOffered, as staff7/calendar.js:202 leaves it out): whoever checks the letter has
  // Check your testimony instead, so the cards, the rows, the headline and the later line count that, never the filing (R-431 last pass, X2)
  const steps = all.filter(isOffered), m0 = homeModel(me, steps), m = { ...m0, risk: riskOf(me, m0.risk, steps) };
  // Sort new bills is a standing chore with no clock, not one of today's cards: it is its own quiet line (the List's last row), and the
  // headline counts what the cards show, so "3 steps need you today." always sits over three cards and a quiet day stays one line.
  const sortX = m.todo.find(x => x.type === 'sort'), todo = m.todo.filter(x => x.type !== 'sort'), hl = headline({ ...m, todo });
  const sort = sortX ? { n: sortX.n, text: `Sort ${sortX.n} new ${sortX.n === 1 ? 'bill' : 'bills'}`, href: '#/sort' } : null;   // staff8's own Sort new bills (R-431)
  const items = todo.map(x => itemOf(x, me, ctx, m.risk)).filter(Boolean), n = items.length;
  // the end of the list: "After these four, nothing else is waiting on you today." only when all four are today's; a list that holds
  // tomorrow's approvals says only what is true of today (R-430 fix check: Jess's rows were due tomorrow under "One step needs you today.")
  const nT = items.filter(i => i.today).length;
  const later = m.later.length ? { n: m.later.length, words: nb(laterWords(m.later)), ids: new Set(m.later.map(s => s.id)) } : null;
  const waiting = m.waiting.flatMap(w => waitRow(w, me, ctx));
  // the public ask opens the bill's public words at the ask (#/public/bill/<no>?ask=1), Write public words the list; any other its Suggested page
  const suggested = m.suggested.map(x => ({ id: x.id, title: x.verb, sub: [x.name, x.no].filter(Boolean).join(' · '), icon: x.icon || 'lightbulb', href: ctx.place(x.href || `#/suggested/${enc(x.id)}`) }));
  // "N steps need you today." counts steps only, and only those due within a day (spec section 1): a hearing, a public change, the
  // lead changes and a waiting row are not steps, so the headline and the lede never count the same things two ways (R-430 fix round
  // 2, H1). Approvals and second looks due tomorrow, or a hearing with no step due, are "You're on top of it." and the lede or the
  // hearing's own row says what waits (R-430 WALKH-8); a public change that waits is never "on top of it". Every other headline is staff7's own.
  const nSteps = items.filter(i => i.type === 'step' && i.today).length, pubN = items.filter(i => i.type === 'public').length;
  let counted = false;
  const h1 = hl.h1.replace(/(?:One step needs|\d+ steps need) you(?: today)?\.$/, () => { counted = nSteps > 0;
    return nSteps ? `${nSteps === 1 ? 'One step needs' : `${nSteps} steps need`} you today.` : pubN ? homeNeedsYou(pubN) : 'You’re on top of it.'; });
  // the end line names a count only when it is the one the headline or the lede says: under "3 steps need you today." with a hearing
  // among the rows it is "After these, ..." (never "these four" under "3 steps")
  const end = !n ? '' : nT === n ? (n === 1 ? 'After this, nothing else is waiting on you today.' : `After these${counted && nSteps !== n ? '' : ` ${numWord(n)}`}, nothing else is waiting on you today.`)
    : nT ? 'Nothing else is due today.' : 'Nothing is due today.';
  // a quiet day says, at most, what comes next: my next step (the sentence is the link to it, with the bill's number), the next
  // hearing of a bill of mine, and the next session deadline that touches my bills when this week's strip does not show it
  let lede = ledeOf(hl, items, counted), ledeHref = '', ledeLink = null;
  // a bill at risk: the sentence names the bill, with its number, and the name is the link to the ask (R-431 F5). It is built from the ask
  // itself (R-431 L2): my ask says its own ask-by time (parts.js stepAt, the time its page's "Ask by" says); a bill I lead whose ask someone
  // else holds says who asks and by when, as the data layer reads that ask (billStep). Nobody else is told to ask (riskOf).
  const rk = m.risk, rs = hl.risk ? rk?.step : null;
  if (rs) {
    const many = rs.members?.length > 1, vote = !!rs.ask?.decide, at = stepAt(rs), name = many ? `${rs.members.length} bills` : and(nameOf(rk.bill)), no = many ? '' : billNo(rk.bill), text = no ? `${name} · ${no}` : name;
    // on('ask-by') (R-434, task T08): two dates, not one. The bill stops at the committee's deadline, not at the time to ask by (act_ask.js whyAsk says the same day)
    const stopD = on('ask-by') && rs.ask?.st?.deadline && !rs.ask.st.deadline.missed ? rs.ask.st.deadline.date : null, verb = vote ? 'voted on' : 'heard';
    if (at != null && stopD) lede = `Ask for ${vote ? (many ? 'votes' : 'a vote') : many ? 'hearings' : 'a hearing'} on ${text} by ${dayTime(at)}. ${many ? `They stop for the year if they are not ${verb}` : `It stops for the year if it is not ${verb}`} by ${dateWords(String(stopD).slice(0, 10))}.`;
    else if (at != null) lede = many ? `Ask for ${vote ? 'votes' : 'hearings'} on ${text} by ${dayTime(at)}, or they stop for the year.` : `Ask for ${vote ? 'a vote' : 'a hearing'} on ${text} by ${dayTime(at)}, or it stops for the year.`;
    else { lede = and(lede); const i = lede.indexOf(name); if (i >= 0) lede = lede.slice(0, i) + text + lede.slice(i + name.length); }
    if (lede.includes(text)) ledeLink = { text, href: `#/do/${enc(rs.id)}` };
  } else if (hl.risk && rk?.bill) {
    const b = rk.bill, name = and(nameOf(b)), text = `${name} · ${billNo(b)}`;
    let bs = null; try { bs = withMe(me, () => billStep(b, { viewer: me })); } catch (e) { console.error(e); }
    const w = bs?.kind === 'chair' ? bs.whose : null, at = bs?.act?.at ?? null;
    if (w && !w.you && !w.nobody && w.words && at != null) lede = `${text} is at risk: ${cap(w.words)} asks the chair for ${bs.ask?.decide ? 'a vote' : 'a hearing'} by ${dayTime(at)}.`;
    else { lede = and(lede); const i = lede.indexOf(name); if (i >= 0 && !lede.includes(text)) lede = lede.slice(0, i) + text + lede.slice(i + name.length); }
    if (lede.includes(text)) ledeLink = { text, href: billHref(b) };
  }
  const nexts = [];
  if (!n) {
    const nx = [...m.later].sort((x, y) => (x.at ?? Infinity) - (y.at ?? Infinity))[0];
    if (nx && hl.plain) { const head = `Your next step is ${nx.verb} on ${nx.name}`, no = nx.no && !/ bills$/.test(nx.no) ? nx.no : '';
      lede = and(hl.plain.startsWith(head) && no ? `${head} · ${no}${hl.plain.slice(head.length)}` : hl.plain); ledeHref = nx.href ? ctx.place(nx.href) : `#/do/${enc(nx.id)}`;
      if (later && later.n === 1) later.hide = true; }   // the later line would only repeat that sentence
    else lede = hl.plain || '';
    const nh = nextHearing(me); if (nh) nexts.push({ text: `Your next hearing is ${dayTime(nh.h.scheduled_at)}: ${and(nameOf(nh.b))} · ${billNo(nh.b)}, ${cmte(nh.h.committee)}.`, href: `#/calendar/hearing/${enc(nh.h.id)}` });
    // my next deadline, by staff7's own rule for "N need a hearing" (its Home tile): the bills of mine that still need one, the earliest date
    const [mon] = weekBounds(), need = withMe(me, () => (S.bills || []).filter(b => b.tracked !== false && isMine(b) && needsHearing(b))).map(b => ({ b, d: deadlineOf(b) })).filter(x => x.d?.date).sort((x, y) => String(x.d.date).localeCompare(String(y.d.date)));
    const k = need.length, d0 = k ? String(need[0].d.date).slice(0, 10) : '';
    if (k && d0 > ymd(mon + 5 * DAY - DAY / 2)) nexts.push({ href: k === 1 ? billHref(need[0].b) : '#/bills',
      text: k === 1 ? `1 bill needs a hearing by ${dateWords(d0)}` : `${k} bills need a hearing, the first by ${dateWords(d0)}` });
  }
  const day = new Date().toLocaleDateString('en-US', { ...HST, weekday: 'long', month: 'long', day: 'numeric' });
  const v = { me, m, day, h1, lede, ledeHref, ledeLink, calm: !!hl.calm, items, end, later, sort, waiting, suggested, nexts };
  memo = { steps: all, me, at: now, v };
  return v;
}

// ---------------------------------------------------------------------------------- the rail: this week, the team, what moved
// who has a letter now, short, in the Calendar's words (calendar_pages.js holderWords, less its time and the stage the mark beside it
// already says): "With Jaylen or Jess", "Kevin writes it", "Kris files it"
function holderOf(L, ctx) {
  let w = '';
  try { w = holderWords(L, ctx, { lateSaid: true }); } catch { /* the names alone, below */ }
  w = String(w || '').replace(/\.\s*$/, '').replace(/ (?:by|now)\b.*$/, '').replace(/ for (?:approval|a second look)$/, '');
  if (w) return w;
  const ns = (L.ids || []).map(id => (id === ctx.me?.id ? 'you' : first(advocate(id)))).filter(Boolean);
  return ns.length ? `With ${ns.length < 2 ? ns[0] : `${ns.slice(0, -1).join(', ')} or ${ns[ns.length - 1]}`}` : '';
}
/** weekOf(ctx) -> this week as the Calendar's Mine view holds it (calendar_model.js weekModel: one rule for "my bills", so Home and the
 *  Calendar count the same hearings and letters; R-430 fix round 2, H2):
 *  { due: [{ t, when, bill, state, href, mine, who, k }], hearings: [{ t, when, bills, where, href, ids }], deadlines: [{ key, label, date, mine }] }.
 *  Testimony due holds the letters still open (a filed letter is not due: H3), my own steps first, each at the team's time for the stage
 *  it is in; a letter that is someone else's to act on says who has it (who). Hearings are the sittings: one committee, one time. */
export function weekOf(ctx) {
  const me = ctx.me, [mon] = weekBounds(), fri = mon + 5 * DAY, now = Date.now();
  const whenW = t => cap(dayTime(t)), until = t => `Until ${sameDay(t) ? clockOf(t) : dayTime(t)}`, due = [], hearings = [];
  let wm = null; try { wm = weekModel(ctx, whoFrom('', ctx)); } catch (e) { console.error(e); }
  for (const L of wm ? wm.letters : []) {
    const s = L.mine && shownStep(L.mine);   // my step as the rule times it (Check your testimony: its letter's deadline)
    // no testimony planned (a bill we only monitor, or with no position, and no letter sent): never testimony due, by the steps' own rule
    // (calendar_model.js plannedLetter; weekModel already leaves these out, R-431 fix round WALKA-1)
    if (L.planned === false) continue;
    if (!L.open && !(s && L.st.base === 'missed')) continue;   // filed, or missed with nothing left for me to do
    // a held letter wears the bill page's chip, "Held until checked" (parts.js heldMark); a step whose team time has gone says "Now", as Home's rows
    const k = `${L.b.id}|${L.h.id}`, state = L.held ? 'held' : L.st.base === 'missed' ? 'missed' : L.st.key;
    if (s) { const behind = pastDue(s), t = s.at ?? L.at;
      due.push({ t: behind ? now : t, when: behind ? (s.late && s.until != null ? until(s.until) : 'Past due') : nowOf(s) ? 'Now' : whenW(t), bill: L.b, state, href: `#/do/${enc(s.id)}`, mine: true, who: '', k }); }
    else { const late = L.when === 'late';
      due.push({ t: late ? now : L.at, when: late ? until(L.at) : L.when === 'now' ? 'Now' : whenW(L.at), bill: L.b, state, href: `#/letter/${enc(L.b.id)}/${enc(L.h.id)}`, mine: false, who: holderOf(L, ctx), k }); }
  }
  for (const s of wm ? wm.sits : []) hearings.push({ t: s.t, when: whenW(s.t), bills: s.rows.map(r => r.b), where: [String(s.h.committee || ''), roomName(s.h.room)].filter(Boolean).join(' · '),
    href: `#/calendar/hearing/${enc(s.h.id)}`, ids: s.rows.map(r => String(r.h.id)) });
  due.sort((x, y) => (y.mine - x.mine) || x.t - y.t); hearings.sort((x, y) => x.t - y.t);
  const monD = ymd(mon + DAY / 2), friD = ymd(fri - DAY / 2);
  // a deadline is mine when it touches one of my bills (the count its page shows)
  const touch = touchMap(withMe(me, () => (S.bills || []).filter(b => b.tracked !== false && isMine(b))));
  return { due, hearings, deadlines: sessionDates().filter(r => r.date >= monD && r.date <= friD).map(r => ({ ...r, mine: (touch.get(r.key) || []).length })) };
}
/** teamLateRows(me, now) -> { rows, held }: the steps Team lists under "Late or due within a day" for me, so Home's team line counts what
 *  Team shows (R-431 last pass: after a hold Home said 6 for James where Team listed 5, and 3 for Kris where it listed 4). staff7's late list
 *  (team_data.js lateSteps: every other person's steps late or due within a day) less a File step whose letter is held (parts.js isOffered:
 *  nobody files it until it is checked, staff7/calendar.js:202), with each other person's Check your testimony that is late or due within a
 *  day instead (staff7's list leaves checks out), held by its letter's checker and timed at its letter's deadline (stepAt). held: the File
 *  steps left out. The same rows as staff8/team.js teamRows, in staff7's order; today.js is always loaded, so Team can take them from here. */
export function teamLateRows(me, now = Date.now()) {
  const all = lateSteps(me, now), rows = all.filter(r => isOffered(r.step)), held = all.filter(r => !isOffered(r.step));
  for (const a of people()) {
    if (a.id === me?.id) continue;   // my own check is on my Home, as my other steps are
    for (const s of checkSteps(a)) {
      const at = stepAt(s);
      if (at == null || at - now >= DAY || rows.some(r => r.id === s.id)) continue;
      const late = at <= now, start = s.hearing?.scheduled_at ? new Date(s.hearing.scheduled_at).getTime() : null;
      rows.push({ id: s.id, step: s, holder: a, late, at, until: late ? start : null });
    }
  }
  rows.sort((x, y) => (y.late - x.late) || (x.at ?? Infinity) - (y.at ?? Infinity) || x.id.localeCompare(y.id, 'en', { numeric: true }));   // staff7's order
  return { rows, held };
}
/** teamOf(ctx) -> the team line ("7 of your teammates’ steps are late or due within a day · 2 bills have no lead": the count is the rows Team
 *  lists, teamLateRows, and leaves out my own steps, and the words say so), or '' when the team has neither. Costly (staff7's lateSteps
 *  works out every person's steps, about a third of a second): kept until the app works my steps out again (ctx.steps() is a new list after
 *  refresh() and each minute) and while the leads and the active people stay as they were (staff7's teamCounts key), where staff7 kept
 *  its count 3 seconds. */
let teamMemo = { steps: null, key: '', v: '' };
export function teamOf(ctx) {
  const mine = ctx.steps(), key = `${ctx.me?.id}|${JSON.stringify(S.assignments)}|${(S.advocates || []).map(a => a.is_active !== false ? 1 : 0).join('')}`;
  if (teamMemo.steps === mine && teamMemo.key === key) return teamMemo.v;
  const late = teamLateRows(ctx.me).rows.length, leads = noLeadBills(), noLead = leads.length, out = [];
  if (late) out.push(`${late} of your teammates’ steps ${late === 1 ? 'is' : 'are'} late or due within a day`);
  if (noLead) out.push(`${noLead} ${noLead === 1 ? 'bill has' : 'bills have'} no lead`);
  teamMemo = { steps: mine, key, v: out.join(' · '), parts: out, late, first: leads[0]?.id ?? null };
  return teamMemo.v;
}
// a hearing notice is not a move: hearings are said under This week (staff7/issues.js keeps the same rule for its "Moved" list)
const NOTICE = /^(?:Hearing|Decision making) (?:set|moved|cancelled)|^Taken off|^Hearing notice/i;
const NOTICE_RAW = /has scheduled a public hearing|to be heard by|will hold a public decision making|has rescheduled|deleted from the meeting|^Meeting scheduled on|hours? notice|day notice/i;
/** movedOf(ctx) -> { since: 'yesterday' | 'Friday', rows: up to 3 of my bills whose last action is since the last working day: { bill, words, href } }. */
export function movedOf(ctx) {
  const dow = new Date(`${ymd(Date.now())}T12:00:00-10:00`).getUTCDay(), back = dow === 1 ? 3 : dow === 0 ? 2 : 1;   // on a Monday, since Friday
  const rows = withMe(ctx.me, () => (S.bills || []).filter(b => b.tracked !== false && isMine(b) && b.last_action_date && daysTo(b.last_action_date) >= -back && daysTo(b.last_action_date) <= 0))
    .map(b => ({ b, raw: String(b.last_action || '').trim() })).map(x => ({ ...x, pl: x.raw ? plainAction(x.raw)[0] : '' })).filter(x => x.pl && !NOTICE.test(x.pl) && !NOTICE_RAW.test(x.raw))
    .sort((x, y) => String(y.b.last_action_date).localeCompare(String(x.b.last_action_date)) || String(x.b.bill_number).localeCompare(String(y.b.bill_number), 'en', { numeric: true }))
    .slice(0, 3).map(x => ({ bill: x.b, words: and(clean(x.pl)).replace(/[.\s]+$/, '') + '.', href: billHref(x.b) }));
  return { since: back === 1 ? 'yesterday' : 'Friday', rows };
}

// ---------------------------------------------------------------------------------- the pieces both Homes draw with
/** cardsHTML(items, { from, h }) -> the cards as an ordered list. Only the very first To do card has the filled button (coral when it is
 *  due within hours or past due); every other card has the outline button with the same words, so one filled button is in view. */
export function cardsHTML(items, { from = 0, h = 2 } = {}) {
  return `<ol class="home-cards">${items.map((it, k) => { const i = from + k, top = i === 0;
    // only the first card wears the coral or amber frame (spec section 5); a later card that is due within hours says so with its coral number alone
    const clk = it.clock !== undefined ? it.clock : it.step ? clock(it.step) : '', tone = it.cardTone || it.tone;   // cardTone: a public change's deadline (L7), on its card only
    return `<li data-id="${esc(it.id)}" data-kind="${esc(it.kind)}">${card({ tone: top ? tone : 'calm', clock: clk, kicker: `${top ? 'First · ' : ''}${it.kicker}`, title: it.title, no: it.no, href: it.href, h,
      pos: it.bill ? posPill(it.bill) : '', facts: esc(it.facts), reason: esc(it.reason),
      button: btn({ label: it.button.label, kind: top ? (tone === 'hot' ? 'hot' : 'filled') : 'quiet', href: it.button.href }),
      link: it.link ? btn({ label: it.link.label, kind: 'link', href: it.link.href }) : '' })}</li>`; }).join('')}</ol>`;
}
/** todoRow(item, activeHash) -> one line of the List: the verb and the bill, the time on the right. */
export const todoRow = (it, cur = '') => `<li data-id="${esc(it.id)}">${row({ href: it.href, title: it.step || it.type === 'hearing' || it.type === 'public' ? `${it.kicker} · ${it.title}` : it.title, no: it.no && !/ bills$/.test(it.no) ? it.no : '',
  sub: stopHTML(it), right: esc(it.time), current: cur === it.href, tone: it.tone === 'calm' ? '' : it.tone })}</li>`;
/** thenHTML(items) -> the Guide's compact rows for everything after the first card, under a small "Then": the time or the state on the
 *  left in the clock's colour, the verb, the bill and its number; the row is the link to the step. One line on a laptop. */
export const thenHTML = items => !items.length ? '' : `<h2 class="kick then-h" id="hgThen">Then</h2><ol class="home-then" aria-labelledby="hgThen" data-list="todo">${items.map(it => { const no = it.no && !/ bills$/.test(it.no) ? it.no : '';
  // a row with no clock (a follow-up, a new issue, a public change, the lead changes) shows no time word, as Nate decided for Home's rows
  // (R-413, 28 Nov: "No time word on those rows") and as staff7's Home and the List's rows do; the empty slot keeps the verbs in one column
  const w = it.time ? `<span class="then-w">${esc(it.time)}</span>` : '<span class="then-w none" aria-hidden="true"></span>';
  return `<li data-id="${esc(it.id)}" data-kind="${esc(it.kind)}"><a class="then-i${it.tone === 'calm' ? '' : ' ' + it.tone}" href="${esc(it.href)}" title="${esc(`${it.kicker}: ${it.title}${no ? ` · ${no}` : ''}${it.stop ? `. ${it.stop}` : ''}`)}">${w}<span class="then-m"><b>${esc(it.kicker)}</b> <span class="then-b"><span class="then-t">${esc(it.title)}</span>${no ? ` <span class="bn-no">· ${esc(no)}</span>` : ''}</span>${stopHTML(it)}</span>${ic('chevron-right')}</a></li>`; }).join('')}</ol>`;
/** laterHTML(t, { current }) -> the one quiet line for the later steps; it opens the full list. Not drawn on a quiet day whose one later
 *  step the lede already names and links (later.hide), unless force: the List's left list draws it while that step is open, to mark it. */
export const laterHTML = (t, { current = false, force = false } = {}) => !t.later || (t.later.hide && !force) ? '' : `<p class="home-later"><a href="#/later"${current ? ' aria-current="true"' : ''}><span>${esc(t.items.length ? t.later.words : `Nothing today · ${t.later.words}`)}</span>${ic('chevron-right')}</a></p>`;
/** sortHTML(t) -> "Sort N new bills", for a person who sorts while some wait: a quiet line that opens Sort new bills (#/sort). */
export const sortHTML = t => !t.sort ? '' : `<p class="home-later home-sort"><a href="${esc(t.sort.href)}"><span>${esc(t.sort.text)}</span>${ic('chevron-right')}</a></p>`;
export const waitingRows = (t, cur = '') => `<ul class="home-rows">${t.waiting.map(w => `<li>${row({ href: w.href, title: w.title, no: w.no, sub: esc(w.line), icon: 'hourglass', current: cur === w.href })}</li>`).join('')}</ul>`;
export const suggestedRows = t => `<ul class="home-rows">${t.suggested.map(x => `<li>${row({ href: x.href, title: x.title, sub: esc(x.sub), icon: x.icon })}</li>`).join('')}</ul>`;
/** foldsHTML(t, { guide }) -> Waiting on others and Suggested, each folded, each only when it holds something. In the Guide, Waiting on
 *  others is drawn open when anything in it is needed within a day, with the soonest need on its heading line (R-430 WALKF-2). */
export const waitSoon = t => t.waiting.filter(w => w.at != null && w.at - Date.now() < DAY).sort((x, y) => x.at - y.at)[0] || null;
export function foldsHTML(t, { guide = false } = {}) {
  const n = t.waiting.length, soon = guide ? waitSoon(t) : null, need = soon ? soon.when ?? needWords(soon.at) : '';   // the soonest row's own time words (L1)
  const wait = !n ? '' : !soon ? section('Waiting on others', waitingRows(t), { count: n, fold: true, id: 'homeWaiting' })
    : `<details class="sec fold" id="homeWaiting" open><summary><h2 class="sec-h">Waiting on others <span class="count">${n}</span>${need ? ` <span class="sec-need">· ${esc(`${n > 1 ? 'one ' : ''}${need}`)}</span>` : ''}</h2>${ic('chevron-down', 'chev')}</summary><div class="sec-b">${waitingRows(t)}</div></details>`;
  return wait + (t.suggested.length ? section('Suggested', suggestedRows(t), { count: t.suggested.length, fold: true, id: 'homeSuggested' }) : '');
}

const billLine = b => `<span class="wk-b">${esc(and(nameOf(b)))} <span class="bn-no">· ${esc(billNo(b))}</span></span>`;
/** weekHTML(ctx, { h, cap, t }) -> This week as two short lists, "Testimony due" above "Hearings", then the session's deadline on its day.
 *  t (todayModel): a letter or a hearing that is already a card or a row on this screen is left out, so nothing is said twice
 *  (waiting: the Waiting on others rows are open on this screen too, so their letters are left out as well). A
 *  deadline is gold only when it touches one of my bills; the others are grey, and each says which in words. */
export function weekHTML(ctx, { h = 3, cap: CAP = 3, t = null, waiting = false } = {}) {
  const w = weekOf(ctx), its = t ? t.items : [];
  const shownL = new Set(its.filter(i => i.step && i.step.bill && i.step.hearing).map(i => `${i.step.bill.id}|${i.step.hearing.id}`)), shownH = new Set(its.filter(i => i.type === 'hearing').map(i => i.id.slice(2)));
  const nDue = w.due.length, nHear = w.hearings.length;
  const waitL = new Set(waiting && t ? t.waiting.map(x => x.href) : []);
  const others = w.due.some(r => !r.mine && waitL.has(r.href));   // letters of my bills that wait on someone else, said by Waiting on others on this screen
  w.due = w.due.filter(r => !shownL.has(r.k) && !waitL.has(r.href)); w.hearings = w.hearings.filter(r => !r.ids.some(id => shownH.has(id)));
  const list = (rows, line, none) => !rows.length ? `<p class="wk-none">${esc(none)}</p>`
    : `<ul>${rows.slice(0, CAP).map(line).join('')}</ul>${rows.length > CAP ? `<p class="wk-none">and ${rows.length - CAP} more on the calendar</p>` : ''}`;
  // a sitting that hears several of my bills names them by number, the first two and how many more
  const billsLine = bs => bs.length === 1 ? billLine(bs[0]) : `<span class="wk-b"><span class="bn-no">${esc(bs.length === 2 ? `${billNo(bs[0])} and ${billNo(bs[1])}` : `${billNo(bs[0])}, ${billNo(bs[1])} and ${bs.length - 2} more`)}</span></span>`;
  // the end line says only what is true: with every open letter already on this screen, nothing else is due; when some of those wait on others, it says that instead (H2)
  const due = list(w.due, r => `<li><a class="wk-i${r.mine ? ' mine' : ''}" href="${esc(r.href)}"><span class="wk-w">${r.mine ? '<i aria-hidden="true"></i><span class="vh">Yours: </span>' : ''}${esc(r.when)}</span>${stateMark(r.state, { small: true })}${billLine(r.bill)}${r.who ? `<span class="wk-h">${esc(r.who)}</span>` : ''}</a></li>`,
    !nDue ? 'No testimony is due on your bills this week.' : others ? 'The rest wait on others.' : 'Nothing else is due on your bills this week.');
  const hear = list(w.hearings, r => `<li><a class="wk-i" href="${esc(r.href)}"><span class="wk-w">${esc(r.when)}</span><span class="wk-x">${esc(r.where)}</span>${billsLine(r.bills)}</a></li>`, nHear ? 'No other hearings on your bills this week.' : 'No hearings on your bills this week.');
  const dls = w.deadlines.map(r => `<p class="wk-dl${r.mine ? '' : ' other'}"><a href="#/calendar/deadline/${enc(r.key)}">${ic('flag')}<span>${esc(dateWords(r.date))} · ${esc(r.label)}<small>${r.mine ? `It touches ${r.mine} of your bills` : 'It touches none of your bills'}</small></span></a></p>`).join('');
  return `<div class="wk"><div class="wk-row"><h${h} class="wk-l">Testimony due</h${h}>${due}</div><div class="wk-row"><h${h} class="wk-l">Hearings</h${h}>${hear}</div>${dls}</div>`
    + `<p class="wk-all">${btn({ label: 'Open the week', kind: 'link', href: '#/calendar' })}</p>`;
}
/** teamHTML(ctx) -> the one Team line; it opens Team (#/team). With team-first (R-434) its two halves are two links on two lines: the late
 *  steps open Team, and the bills nobody leads open that group: a laptop the first of them, its
 *  sheet beside the list; a phone the list itself at "No lead yet", since one bill's page would not say there is another. */
export function teamHTML(ctx) {
  const line = teamOf(ctx);
  if (on('team-first') && line) {
    const { parts, late, first: id } = teamMemo, hrefs = [late ? '#/team' : null, id != null ? (ctx.phone ? '#/team?leads=1' : `#/team/bill/${enc(id)}`) : null].filter(Boolean);
    return `<p class="home-team">${parts.map((words, k) => `<a href="${hrefs[k]}">${esc(words)}</a>`).join('\n')}</p>`;
  }
  return `<p class="home-team"><a href="#/team">${esc(line || 'None of your teammates’ steps is late or due within a day')}</a></p>`;
}
/** movedHTML(ctx) -> { title, html }: what moved on my bills since the last working day, in plain words. */
export function movedHTML(ctx) {
  const mv = movedOf(ctx);
  return { title: `What moved since ${mv.since}`, html: mv.rows.length ? `<ul class="home-moved">${mv.rows.map(r => `<li><a href="${esc(r.href)}">${esc(and(nameOf(r.bill)))} · ${esc(billNo(r.bill))}</a> ${esc(r.words)}</li>`).join('')}</ul>` : quiet(`Nothing moved on your bills since ${mv.since}.`) };
}
/** headHTML(t) -> the date, the greeting h1 and the lede; on a quiet day the lede is the link to my next step, and under it, at most,
 *  what comes next (the next hearing, my next deadline). */
const ledeHTML = t => { const L = t.ledeLink, i = L ? t.lede.indexOf(L.text) : -1;
  if (t.ledeHref) return `<a href="${esc(t.ledeHref)}">${esc(t.lede)}</a>`;
  return i < 0 ? esc(t.lede) : `${esc(t.lede.slice(0, i))}<a href="${esc(L.href)}">${esc(L.text)}</a>${esc(t.lede.slice(i + L.text.length))}`; };
export const headHTML = t => `<p class="date">${esc(t.day)}</p><h1 class="hello">${t.h1}</h1>${t.lede ? `<p class="lede">${ledeHTML(t)}</p>` : ''}`
  + t.nexts.map(x => `<p class="home-next"><a href="${esc(x.href)}">${esc(x.text)}</a></p>`).join('');
