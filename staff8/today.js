// staff8/today.js · Home (R-430 spec sections 1 and 5): the ONE model both Homes draw from, and the pieces both draw with, so the Guide,
// the List and staff7 never disagree. What is urgent, its order, the headline, the later line, Waiting on others and Suggested are
// staff7's own (staff7/home.js homeModel and headline, staff7/steps.js): nothing here decides them again. This file only turns each
// To do entry into a card (the verb, the bill, why it is yours, the hearing in one line, the one button) and works out the rail
// (This week, the team line, what moved). Nothing here writes anything.
import { S, isMine, advocate } from '../staff6/data.js';
import { roomName, plainAction, billRef } from '../staff6/model.js';
import { homeModel, nextHearing, headline, waitText, withMe } from '../staff7/home.js';
import { LABEL, pastDue, laterWords, dayTime, left, cmteWords, weekBounds, first, billName as nameOf, billNo } from '../staff7/steps.js';
import { dateWords, daysTo, sessionDates } from '../staff7/words.js';
import { teamCounts } from '../staff7/team_data.js';
import { testimonyDue, draftFor } from '../staff7/bill_words.js';
import { clean } from '../staff7/issues.js';
import { hooks7 } from '../staff7/sort_data.js';
import { esc, ic, btn, card, clock, posPill, stateMark, stateOf, toneOf, row, section, quiet } from './parts.js';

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
// the one button's words: staff7's LABEL for a letter, and a verb for the other steps
const BUTTON = { ...LABEL, ask: 'Ask the chair', chairfu: 'Follow up', decide: 'Decide what next', check: 'Check it', place: 'Set position and issue' };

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
    case 'approve': return sender ? `${first(sender)} sent it for your approval.` : 'It was sent for your approval.';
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

// "due in 59 minutes", "due at 3:00 PM", "late, and still accepted until 1:10 PM": how the lede says one entry's time
const mins = w => w.replace(/^1 min$/, '1 minute').replace(/ min$/, ' minutes');
function whenOf(s) {
  const now = Date.now();
  if (s.late && s.until != null && s.until > now) return `late, and still accepted until ${sameDay(s.until) ? clockOf(s.until) : dayTime(s.until)}`;
  if (pastDue(s)) return 'past due';
  if (s.at == null) return '';
  return s.at - now < 4 * HOUR ? `due in ${mins(left(s.at))}` : sameDay(s.at) ? `due at ${clockOf(s.at)}` : `due ${dayTime(s.at)}`;
}
// the time on the right of a List row
const rowTime = s => s.late && s.until != null ? 'Late' : pastDue(s) ? 'Past due' : s.at == null ? '' : sameDay(s.at) ? clockOf(s.at) : cap(dayTime(s.at));

// ---------------------------------------------------------------------------------- one To do entry -> one card model
function itemOf(x, me, ctx) {
  if (x.type === 'step') {
    const s = x.s, ext = !!s.href, many = s.kind === 'ask' && s.members?.length > 1, href = ext ? ctx.staff7(s.href) : `#/do/${enc(s.id)}`;
    return { id: s.id, type: 'step', kind: s.kind, step: s, kicker: s.verb, title: and(s.name), no: s.no, bill: many ? null : s.bill, href,
      facts: many ? s.members.map(k => `${k.name} · ${k.no}`).join('; ') + '.' : LETTER.has(s.kind) ? hearingFacts(s.hearing) : '',
      reason: reasonOf(s, me), tone: toneOf(s), clock: s.at == null && !pastDue(s) ? '' : undefined, when: whenOf(s), time: rowTime(s),
      button: { label: ext ? 'Open it in staff7' : s.kind === 'write' && !s.draft ? 'Start writing' : BUTTON[s.kind] || 'Open the step', href },   // no letter yet: nothing to send, so the letter page's own first words
      link: !many && s.bill ? { label: 'Open the bill', href: billHref(s.bill) } : null };
  }
  if (x.type === 'hearing') {
    const { hr } = x, h = hr.h, ahead = hr.at > Date.now(), href = `#/calendar/hearing/${enc(hr.id)}`, lead = (S.assignments?.[hr.b.id] || []).includes(me.id);
    return { id: `h-${hr.id}`, type: 'hearing', kind: 'hearing', step: null, kicker: 'Hearing today', title: hr.name, no: hr.no, bill: hr.b, href,
      facts: [cmte(h.committee), roomName(h.room)].filter(Boolean).join(', ') + '.', reason: lead ? `You lead ${hr.no}.` : `You follow ${hr.no}.`, tone: 'calm',
      clock: `<div class="clock calm"><b>${esc(clockOf(hr.at))}</b><span>today</span><small>${esc(ahead ? `Starts in ${mins(left(hr.at))}` : `Started ${mins(left(hr.at))} ago`)}</small></div>`,
      when: `a hearing at ${clockOf(hr.at)}`, time: clockOf(hr.at), button: { label: 'Open the hearing', href }, link: { label: 'Open the bill', href: billHref(hr.b) } };
  }
  // the entries staff7 owns (spec section 9): a public change, the lead changes. Each opens the same place there.
  const base = { type: x.type, kind: x.type, step: null, bill: null, facts: '', tone: 'calm', clock: '', when: '', time: '', link: null, no: '' };
  if (x.type === 'public') { const href = ctx.staff7(x.p.href);
    return { ...base, id: `p-${x.p.href}`, kicker: x.p.verb, title: x.p.name, no: x.p.no, href, reason: (x.p.lines || []).join(' ') || 'Public words are checked and published in staff7’s public mode.', button: { label: 'Open it in staff7', href } }; }
  if (x.type === 'leads') { const href = ctx.staff7('#/do/leads');
    return { ...base, id: 'leads', kicker: 'Lead changes', title: `Look over ${x.n} lead ${x.n === 1 ? 'change' : 'changes'}`, href, reason: 'Teammates handed bills to each other. An admin looks each change over.', button: { label: 'Open it in staff7', href } }; }
  return null;
}

function ledeOf(hl, items) {
  if (hl.calm) return hl.plain || '';
  if (hl.risk) return hl.link?.text || hl.plain || '';
  const w = items.map(i => i.when).filter(Boolean);
  if (!w.length) return '';
  if (items.length === 1) return items[0].type === 'hearing' ? `Your hearing is today at ${items[0].time}.` : `It is ${w[0]}.`;
  if (w.length === 1) return `One is ${w[0]}.`;
  return items.length === 2 ? `One is ${w[0]}. The other is ${w[1]}.` : `The first is ${w[0]}. The next is ${w[1]}.`;
}

// ---------------------------------------------------------------------------------- the model
// The sort queue is read after the first draw (staff7/sort_data.js ensure): when it lands, draw again the way the minute does (never over
// a field being typed in). staff7's frame sets this hook for itself; staff8's frame does not yet, so Home does.
if (!hooks7.render) hooks7.render = () => { memo.v = null; try { window.__staff8?.tick(); } catch { /* the minute's tick draws it */ } };
let memo = { steps: null, me: null, at: 0, v: null };   // the List Home asks twice in one draw (the list and the overview): worked out once
/** todayModel(ctx) -> what Home holds for ctx.me: { me, m (staff7's homeModel), day, h1 (html), lede, calm, items (one per To do entry but Sort, in
 *  homeModel's order), end, later: { n, words, ids } | null, sort: { n, text, href } | null, waiting, suggested, next: { text, href } | null }. */
export function todayModel(ctx) {
  const me = ctx.me, steps = ctx.steps(), now = Date.now();
  if (memo.v && memo.steps === steps && memo.me === me && Math.abs(now - memo.at) < 500) return memo.v;
  const m = homeModel(me, steps);
  // Sort new bills is a standing chore with no clock, not one of today's cards: it is its own quiet line (the List's last row), and the
  // headline counts what the cards show, so "3 steps need you today." always sits over three cards and a quiet day stays one line.
  const sortX = m.todo.find(x => x.type === 'sort'), todo = m.todo.filter(x => x.type !== 'sort'), hl = headline({ ...m, todo });
  const sort = sortX ? { n: sortX.n, text: `Sort ${sortX.n} new ${sortX.n === 1 ? 'bill' : 'bills'}`, href: ctx.staff7('#/issues/new') } : null;
  const items = todo.map(x => itemOf(x, me, ctx)).filter(Boolean), n = items.length;
  const end = !n ? '' : n === 1 ? 'After this, nothing else is waiting on you today.' : `After these ${numWord(n)}, nothing else is waiting on you today.`;
  const later = m.later.length ? { n: m.later.length, words: nb(laterWords(m.later)), ids: new Set(m.later.map(s => s.id)) } : null;
  const waiting = m.waiting.map(w => ({ id: w.id, title: and(w.name), no: w.no || '', line: w.kind === 'public' || w.kind === 'ask' ? w.line : waitText(w),
    href: w.kind === 'ask' ? w.href : w.kind === 'letter' && w.b && w.h ? `#/letter/${enc(w.b.id)}/${enc(w.h.id)}` : ctx.staff7(w.href || `#/waiting/${enc(w.id)}`) }));
  const suggested = m.suggested.map(x => ({ id: x.id, title: x.verb, sub: [x.name, x.no].filter(Boolean).join(' · '), icon: x.icon || 'lightbulb', href: ctx.staff7(x.href || `#/suggested/${enc(x.id)}`) }));
  // a quiet day says, at most, what comes next: the next hearing of a bill of mine
  let next = null;
  if (!n) { const nh = nextHearing(me); if (nh) next = { text: `Your next hearing is ${dayTime(nh.h.scheduled_at)}: ${nameOf(nh.b)} · ${billNo(nh.b)}, ${cmte(nh.h.committee)}.`, href: `#/calendar/hearing/${enc(nh.h.id)}` }; }
  const day = new Date().toLocaleDateString('en-US', { ...HST, weekday: 'long', month: 'long', day: 'numeric' });
  const v = { me, m, day, h1: hl.h1, lede: ledeOf(hl, items), calm: !!hl.calm, items, end, later, sort, waiting, suggested, next };
  memo = { steps, me, at: now, v };
  return v;
}

// ---------------------------------------------------------------------------------- the rail: this week, the team, what moved
/** weekOf(ctx) -> Mon to Fri of this week: { due: [{ t, when, bill, state, href, mine }], hearings: [{ t, when, bill, where, href }], deadlines: [{ key, label, date }] }.
 *  Testimony due holds my own open letter steps first (at the team's time), then the other letters on my bills (at the Capitol's). */
export function weekOf(ctx) {
  const me = ctx.me, [mon] = weekBounds(), fri = mon + 5 * DAY, now = Date.now(), inWk = t => t >= mon && t < fri;
  const whenW = t => cap(dayTime(t)), due = [], hearings = [], seen = new Set(), seenH = new Set();
  for (const s of ctx.steps()) {
    if (!LETTER.has(s.kind) || !s.hearing || !s.bill || s.at == null || !(s.at < fri)) continue;
    const st = stateOf(s.draft, s.bill, s.hearing); if (!st) continue;
    const behind = pastDue(s);
    seen.add(`${s.bill.id}|${s.hearing.id}`);
    due.push({ t: behind ? now : s.at, when: behind ? (s.late && s.until != null ? `Until ${sameDay(s.until) ? clockOf(s.until) : dayTime(s.until)}` : 'Past due') : whenW(s.at), bill: s.bill, state: s.kind === 'missed' ? 'missed' : st.key, href: `#/do/${enc(s.id)}`, mine: true });
  }
  withMe(me, () => { for (const h of S.hearings || []) {
    if (h.status === 'cancelled') continue;
    const b = (S.bills || []).find(x => x.id === h.bill_id), t = new Date(h.scheduled_at).getTime(); if (!b || b.tracked === false || !isMine(b) || Number.isNaN(t)) continue;
    const td = testimonyDue(h), k = `${b.id}|${h.id}`;
    if (inWk(td) && !seen.has(k) && b.position && b.position !== 'monitor') { const st = stateOf(draftFor(h, b), b, h); if (st) { seen.add(k); due.push({ t: td, when: whenW(td), bill: b, state: st.key, href: `#/letter/${enc(b.id)}/${enc(h.id)}`, mine: false }); } }
    const hk = `${b.id}|${t}`;
    if (inWk(t) && !seenH.has(hk)) { seenH.add(hk); hearings.push({ t, when: whenW(t), bill: b, where: [String(h.committee || ''), roomName(h.room)].filter(Boolean).join(' · '), href: `#/calendar/hearing/${enc(h.id)}` }); }
  } });
  due.sort((x, y) => (y.mine - x.mine) || x.t - y.t); hearings.sort((x, y) => x.t - y.t);
  const monD = ymd(mon + DAY / 2), friD = ymd(fri - DAY / 2);
  return { due, hearings, deadlines: sessionDates().filter(r => r.date >= monD && r.date <= friD) };
}
/** teamOf(ctx) -> staff7's Team line ("3 late or due within a day · 2 bills with no lead"), or '' when the team has neither. Costly: ask once per draw. */
export function teamOf(ctx) {
  const { late, noLead } = teamCounts(ctx.me), out = [];
  if (late) out.push(`${late} late or due within a day`);
  if (noLead) out.push(`${noLead} ${noLead === 1 ? 'bill' : 'bills'} with no lead`);
  return out.join(' · ');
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
    const clk = it.clock !== undefined ? it.clock : it.step ? clock(it.step) : '';
    return `<li data-id="${esc(it.id)}" data-kind="${esc(it.kind)}">${card({ tone: top ? it.tone : 'calm', clock: clk, kicker: `${top ? 'First · ' : ''}${it.kicker}`, title: it.title, no: it.no, href: it.href, h,
      pos: it.bill ? posPill(it.bill) : '', facts: esc(it.facts), reason: esc(it.reason),
      button: btn({ label: it.button.label, kind: top ? (it.tone === 'hot' ? 'hot' : 'filled') : 'quiet', href: it.button.href }),
      link: it.link ? btn({ label: it.link.label, kind: 'link', href: it.link.href }) : '' })}</li>`; }).join('')}</ol>`;
}
/** todoRow(item, activeHash) -> one line of the List: the verb and the bill, the time on the right. */
export const todoRow = (it, cur = '') => `<li data-id="${esc(it.id)}">${row({ href: it.href, title: it.step || it.type === 'hearing' || it.type === 'public' ? `${it.kicker} · ${it.title}` : it.title, no: it.no && !/ bills$/.test(it.no) ? it.no : '',
  right: esc(it.time), current: cur === it.href, tone: it.tone === 'calm' ? '' : it.tone })}</li>`;
/** laterHTML(t, { current }) -> the one quiet line for the later steps; it opens the full list. */
export const laterHTML = (t, { current = false } = {}) => !t.later ? '' : `<p class="home-later"><a href="#/later"${current ? ' aria-current="true"' : ''}><span>${esc(t.items.length ? t.later.words : `Nothing today · ${t.later.words}`)}</span>${ic('chevron-right')}</a></p>`;
/** sortHTML(t) -> "Sort N new bills", for a person who sorts while some wait: a quiet line that opens staff7's Sort new bills. */
export const sortHTML = t => !t.sort ? '' : `<p class="home-later home-sort"><a href="${esc(t.sort.href)}"><span>${esc(t.sort.text)}</span>${ic('chevron-right')}</a></p>`;
export const waitingRows = (t, cur = '') => `<ul class="home-rows">${t.waiting.map(w => `<li>${row({ href: w.href, title: w.title, no: w.no, sub: esc(w.line), icon: 'hourglass', current: cur === w.href })}</li>`).join('')}</ul>`;
export const suggestedRows = t => `<ul class="home-rows">${t.suggested.map(x => `<li>${row({ href: x.href, title: x.title, sub: esc(x.sub), icon: x.icon })}</li>`).join('')}</ul>`;
/** foldsHTML(t) -> Waiting on others and Suggested, each folded, each only when it holds something. */
export const foldsHTML = t => (t.waiting.length ? section('Waiting on others', waitingRows(t), { count: t.waiting.length, fold: true, id: 'homeWaiting' }) : '')
  + (t.suggested.length ? section('Suggested', suggestedRows(t), { count: t.suggested.length, fold: true, id: 'homeSuggested' }) : '');

const billLine = b => `<span class="wk-b">${esc(and(nameOf(b)))} <span class="bn-no">· ${esc(billNo(b))}</span></span>`;
/** weekHTML(ctx, { h }) -> This week as two short lists, "Testimony due" above "Hearings", then the session's deadline on its day. */
export function weekHTML(ctx, { h = 3, cap: CAP = 3 } = {}) {
  const w = weekOf(ctx);
  const list = (rows, line, none) => !rows.length ? `<p class="wk-none">${esc(none)}</p>`
    : `<ul>${rows.slice(0, CAP).map(line).join('')}</ul>${rows.length > CAP ? `<p class="wk-none">and ${rows.length - CAP} more on the calendar</p>` : ''}`;
  const due = list(w.due, r => `<li><a class="wk-i${r.mine ? ' mine' : ''}" href="${esc(r.href)}"><span class="wk-w">${r.mine ? '<i aria-hidden="true"></i><span class="vh">Yours: </span>' : ''}${esc(r.when)}</span>${stateMark(r.state, { small: true })}${billLine(r.bill)}</a></li>`, 'No testimony is due on your bills this week.');
  const hear = list(w.hearings, r => `<li><a class="wk-i" href="${esc(r.href)}"><span class="wk-w">${esc(r.when)}</span><span class="wk-x">${esc(r.where)}</span>${billLine(r.bill)}</a></li>`, 'No hearings on your bills this week.');
  const dls = w.deadlines.map(r => `<p class="wk-dl"><a href="#/calendar/deadline/${enc(r.key)}">${ic('flag')}<span>${esc(dateWords(r.date))} · ${esc(r.label)}</span></a></p>`).join('');
  return `<div class="wk"><div class="wk-row"><h${h} class="wk-l">Testimony due</h${h}>${due}</div><div class="wk-row"><h${h} class="wk-l">Hearings</h${h}>${hear}</div>${dls}</div>`
    + `<p class="wk-all">${btn({ label: 'Open the week', kind: 'link', href: '#/calendar' })}</p>`;
}
/** teamHTML(ctx) -> the one Team line; it opens staff7's Team. */
export function teamHTML(ctx) {
  const line = teamOf(ctx);
  return `<p class="home-team"><a href="${esc(ctx.staff7('#/team'))}">${esc(line ? `Team: ${line}` : 'Team: nothing is late or due within a day')}</a></p>`;
}
/** movedHTML(ctx) -> { title, html }: what moved on my bills since the last working day, in plain words. */
export function movedHTML(ctx) {
  const mv = movedOf(ctx);
  return { title: `What moved since ${mv.since}`, html: mv.rows.length ? `<ul class="home-moved">${mv.rows.map(r => `<li><a href="${esc(r.href)}">${esc(and(nameOf(r.bill)))} · ${esc(billNo(r.bill))}</a> ${esc(r.words)}</li>`).join('')}</ul>` : quiet(`Nothing moved on your bills since ${mv.since}.`) };
}
/** headHTML(t) -> the date, the greeting h1 and the lede (and on a quiet day, at most, what comes next). */
export const headHTML = t => `<p class="date">${esc(t.day)}</p><h1 class="hello">${t.h1}</h1>${t.lede ? `<p class="lede">${esc(t.lede)}</p>` : ''}`
  + (t.next ? `<p class="home-next"><a href="${esc(t.next.href)}">${esc(t.next.text)}</a></p>` : '');
