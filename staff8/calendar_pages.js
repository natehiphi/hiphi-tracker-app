// staff8/calendar_pages.js · owner: the Calendar builder (R-430 spec sections 1 and 8).
// The three pages a picked Calendar item opens, beside its folded day on a laptop and on their own on a phone (and #/hearing/<id>):
//   a hearing, in Nate's order: are we ready (each letter's state, the one filled button when the step is mine), how to get there
//   (where, Watch it live, the notice, "I'm going"), then the background folded (our bills' issues, the agenda's other tracked bills,
//   the committee); once it has happened: what happened (each bill's result), our testimony (who filed, when), when and where;
//   one testimony time: that hearing's letter at the team's time, as A's card, with where it stands and who holds it;
//   a session deadline: what it asks of a bill and which bills of the view it touches.
// Only the person's own calendar (Mine) offers their steps; a teammate's and Everyone's are look only, as in staff7.
import { S, advocate } from '../staff6/data.js';
import { roomName, streamOf, billRoute, lateLine, hearingAhead } from '../staff6/model.js';
import { whereWords } from '../staff6/steps.js';
import { cmteWords, first, LABEL, VERB, billName as nameWords, billNo } from '../staff7/steps.js';
import { plain, cfull, phoneHref } from '../staff7/leg_data.js';
import { goingIds, goingNames, setGoing, goingToast } from '../staff7/do_file.js';
import { isAtRisk } from '../staff7/standing.js';
import { daysTo } from '../staff7/words.js';
import { eCig } from '../staff7/issues.js';
import { known } from '../staff7/bill_data.js';
import { voteWords } from '../staff7/bill_history.js';
import { monD, ymdH } from '../staff7/bill_words.js';
import { esc, ic, btn, posPill, stateMark, heldMark, mark, card, section, kv, row, quiet, billName, dayTime, backBar, stepWhen } from './parts.js';
import { letterOf, ymd, fmtDay, clockOf, meFirst, noLetterWords, letterStep, letterWhen } from './calendar_model.js';
import { approves } from './letter_stages.js';
import { reach } from './lawmaker_parts.js';
import { on } from './switches.js';

const enc = encodeURIComponent;
const http = u => /^https:\/\//i.test(String(u || '').trim());
const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
const cap = s => String(s).replace(/^./, c => c.toUpperCase());
const orJoin = a => a.length < 2 ? a[0] || '' : `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}`;
/** "Senate Health and Human Services with House Health": a committee in words, "and" never "&" */
export const cmteText = codes => plain(cmteWords(codes));
/** "today at 10:00 AM", "Wed at 2:00 PM", "Mon, Mar 23, 5:00 PM" */
export const atWords = t => dayTime(t).replace(/^(today|tomorrow|Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?=\d)/, '$1 at ');
const longDay = d => fmtDay(d, { weekday: 'long', month: 'long', day: 'numeric' });
export const letterHref = L => `#/letter/${enc(L.b.id)}/${enc(L.h.id)}`;
const ext = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}${ic('external-link', 'out')}</a>`;
const canAct = who => who.kind === 'mine' && !who.bad;
const lookOnly = who => who.kind === 'all' ? 'Everyone’s calendar · look only' : who.kind === 'person' ? `${first(who.person)}’s calendar · look only` : '';

/** approvalOf(L, ctx) -> who approves a letter, named as its letter page names them (letter_stages.js approves: "Kris or Nate approves
 *  it (Jaylen or Jess can stand in)"), so the Calendar and the letter never disagree: { main: 'you or Nate', stand: 'Jaylen or Jess can
 *  stand in' or '', ids: L.ids in that order, the main approvers first, then the stand-ins } */
export function approvalOf(L, ctx) {
  const me = ctx.me?.id, said = approves({ d: L.d, h: L.h, me: ctx.me });
  const [, head = said, stand = ''] = /^(.+?) approves? it(?: \((.+)\))?$/.exec(said) || [];
  const main = head.replace(/^(You|An admin)\b/, w => w.toLowerCase());   // approves() capitalises its first word for a sentence
  const order = `${main}, ${stand.replace(/ can stand in\b.*$/, '')}`.split(/, | or /), nm = id => (id === me ? 'you' : first(advocate(id)));
  const pos = id => { const i = order.indexOf(nm(id)); return i < 0 ? order.length : i; };
  return { main, stand, ids: meFirst(L.ids, me).slice().sort((a, b) => pos(a) - pos(b)) };
}

/** holderWords(L, ctx) -> where one letter stands and who has it now: "Kris files it by today at 10:00 AM.",
 *  "With you or Nate for approval by 11:00 AM (Jaylen or Jess can stand in).", "Filed by Kris, today at 8:47 AM.", and a held letter in
 *  heldOf's own line, "Filing is held until James checks it." */
export function holderWords(L, ctx, { lateSaid = false } = {}) {
  if (L.planned === false) return noLetterWords(L.b);   // no testimony planned (a bill we only monitor, or with no position): nobody holds a letter
  const me = ctx.me?.id, names = meFirst(L.ids, me).map(id => (id === me ? 'you' : first(advocate(id)))), who = names.length ? orJoin(names) : 'no one yet';
  const you1 = L.ids.length === 1 && L.ids[0] === me;
  // the time in two parts, so who can stand in sits between them: " by 11:00 AM" or " now", then the Capitol's deadline once the team's time has gone
  const at = L.when === 'team' ? ` by ${atWords(L.at)}` : L.when === 'now' ? ' now' : '', then = L.when === 'now' ? `. The Capitol’s deadline is ${atWords(L.due)}` : '', by = at + then;
  let s;
  switch (L.st.base) {
    case 'filed': { const d = L.d || {}; return `Filed${d.filed_by ? ` by ${d.filed_by === me ? 'you' : first(advocate(d.filed_by))}` : ''}${d.filed_at ? `, ${atWords(new Date(d.filed_at).getTime())}` : ''}.`; }
    case 'missed': return 'Not filed before the hearing.';
    case 'approval': { const ap = approvalOf(L, ctx); s = `With ${ap.main} for approval${at}${ap.stand ? ` (${ap.stand})` : ''}${then}`; break; }
    case 'second': s = `With ${who} for a second look${by}`; break;
    case 'ready': s = L.held ? L.hold.line.replace(/\.$/, '') : `${cap(who)} ${you1 ? 'file' : 'files'} it${by}`; break;   // held: parts.js heldOf's line, as every page says it
    case 'sent-back': s = `${cap(who)} ${you1 ? 'fix' : 'fixes'} it${by}`; break;   // the state mark beside these words already says Sent back
    default: s = `${cap(who)} ${you1 ? 'write' : 'writes'} it${by}`;
  }
  return `${s}${L.when === 'late' && !lateSaid ? `. ${lateLine(L.until)}` : ''}.`;   // lateSaid: the heading above already says it
}

// ---------------------------------------------------------------------------------- a hearing
// A coming hearing, in Nate's order: are we ready, how to get there, the background folded. One that has happened says what
// happened instead: each of our bills with its result (the bill page's words), our testimony (who filed it, when), then when and
// where with the recording. The time and the room are said once each (a coming hearing's time in the kicker, a past one's under
// When; the room under Where), and "Late" once (the box's heading, or the row, never both).
const OUTCOME = { passed: 'Passed, no changes', passed_amended: 'Passed with changes', deferred: 'Deferred', held: 'Held' };   // staff7's words for a result, as the bill page's Hearings, Past say them
const STATUS = { cancelled: 'Cancelled', moved: 'Moved', deferred: 'Deferred' };
const OUT_MARK = { passed: ['circle-check', 'green'], passed_amended: ['circle-check', 'green'], deferred: ['circle-alert', 'coral'], held: ['circle-alert', 'coral'] };
/** resultOf(L) -> one of our bills at a past hearing, from the outcome the bill page reads (staff7 known()): { words, vote, icon, tone, unknown }. */
function resultOf(L) {
  const h = L.h, st = STATUS[h.status] || (h.status && h.status !== 'scheduled' ? cap(String(h.status).replace(/_/g, ' ')) : '');
  if (st) return { words: st, icon: 'ban', tone: 'mut' };
  const o = known(L.b).outcomes?.[h.id];
  if (!o || !OUTCOME[o.outcome]) return { words: 'No result recorded yet', icon: 'clock', tone: 'mut', unknown: true };
  const later = o.reported_at && ymdH(o.reported_at) !== ymdH(h.scheduled_at) && /^passed/.test(o.outcome) ? ` on ${monD(o.reported_at)}` : '';
  const [icon, tone] = OUT_MARK[o.outcome];
  return { words: OUTCOME[o.outcome] + later, vote: String(h.committee || '').includes('/') ? '' : voteWords(o.report), icon, tone };   // a joint hearing's report holds more than one committee's vote: no count
}
const goingLine = (ids, me, past) => {
  if (!ids.length) return past ? 'Nobody was marked as going.' : 'Nobody yet.';
  const names = goingNames(ids);
  if (past) return `${names} went.`;
  return ids.length === 1 && ids[0] === me ? 'You’re going.' : `${names} ${ids.length > 1 || ids.includes(me) ? 'are' : 'is'} going.`;
};
// "Add a teammate" (staff7/calendar.js goingBlock, R-398 gap A: an admin may put a teammate on the list, as DB.attend takes who). A fold
// under who is going with the team's names, the viewer first, each a toggle (pressed: going); someone no longer on the team stays listed
// while marked going, so they can be taken off. The frame keeps a fold open through the redraw after a press and finds the name again by its id.
const chipId = id => `calAdd-${String(id).replace(/[^A-Za-z0-9_-]/g, '')}`;
function addHtml(h, ids, me) {
  const team = (S.advocates || []).filter(a => a.is_active !== false || ids.includes(a.id))
    .sort((x, y) => (x.id === me ? -1 : y.id === me ? 1 : 0) || String(x.full_name).localeCompare(String(y.full_name)));
  const chip = a => { const on = ids.includes(a.id);
    return `<li><button type="button" class="cal-addn" id="${esc(chipId(a.id))}" data-act="going-for" data-who="${esc(String(a.id))}" aria-pressed="${on}">${ic(on ? 'check' : 'plus')}<span>${esc(a.id === me ? `${a.full_name} (you)` : a.full_name)}</span></button></li>`; };
  return `<details class="pop cal-add" id="calAdd" data-h="${esc(String(h.id))}"><summary>${ic('user-plus')}<span>Add a teammate</span>${ic('chevron-down', 'chev')}</summary>`
    + (team.length ? `<p class="cal-add-h" id="calAddH">Pick who is going. Pick a name again to take them off.</p><ul class="cal-addl" aria-labelledby="calAddH">${team.map(chip).join('')}</ul>`
      : '<p class="cal-add-h">There is no one on the team yet.</p>') + '</details>';
}
const LATE = 'late, still accepted until the hearing starts';   // the page's own time is the hearing's, so the late words do not repeat it
function readyHead(letters, unplanned, ctx) {
  const k = letters.length, filed = letters.filter(L => L.st.base === 'filed').length, open = letters.filter(L => L.open);
  if (!k) return { tone: 'calm', icon: '', head: unplanned ? 'No testimony is planned for this hearing.' : 'No testimony is on record for this hearing.' };
  if (filed === k) return { tone: 'done', icon: 'circle-check', head: k === 1 ? 'Our testimony is filed.' : `All ${k} testimonies are filed.` };
  const late = open.filter(L => L.when === 'late'), count = filed ? `${filed} of ${k} filed` : `${k} testimonies, none filed yet`;
  // all of them late: the heading says it and each row shows the step it is at; some late: the rows say which
  if (late.length && late.length === k) return { tone: 'amber', icon: 'triangle-alert', lateSaid: true, head: k === 1 ? `${cap(LATE)}.` : `All ${k} are ${LATE}.` };
  if (late.length) return { tone: 'amber', icon: 'triangle-alert', head: `${count}.` };
  // the next one's time in the rule's words (parts.js stepWhen, through letterWhen): "due today 10:00 AM", "due now: the Capitol’s deadline is
  // today 2:00 PM", "held until James checks it", as Home, the Calendar's week and the step's own page say it (R-431 X3)
  const next = open.slice().sort((x, y) => x.at - y.at)[0], lead = filed ? count : k === 1 ? 'Not filed yet' : count, which = filed || k > 1 ? 'next' : 'letter';
  // a held letter is said held, whoever looks, with the deadline it waits against (the person who checks it has the check as their own
  // step, whose time is that deadline, so letterWhen alone would call it only "due"): the cross-check's last polish point
  if (next.held) return { tone: 'amber', icon: 'triangle-alert', head: `${lead}. The ${which} is ${stepWhen({ bill: next.b, draft: next.d }, { me: ctx.me })}; the Capitol’s deadline is ${dayTime(next.due)}.` };
  return { tone: 'calm', icon: '', head: `${lead}. The ${which} is ${letterWhen(next, ctx)}.` };
}
const lrow = (b, state, rest = '') => `<li class="cal-lr"><p class="cal-lr-n">${billName(b, { href: billRoute(b) })}</p><p class="cal-lr-s">${state}</p>${rest}</li>`;
/** hearingHtml(ctx, hm, who) -> the hearing page (hm: calendar_model.js hearingModel). */
export function hearingHtml(ctx, hm, who) {
  const { h, sit } = hm, t = sit.t, past = t <= Date.now(), me = ctx.me?.id;
  // our bills heard here (all), and the letters among them: a bill we only monitor, or with no position, has no testimony planned
  // (calendar_model.js plannedLetter, the steps' rule): its row says so in the bill page's words, with no state and no step
  const all = sit.rows.map(r => letterOf(r, sit, ctx)), letters = all.filter(L => L.planned), unplanned = all.filter(L => !L.planned), act = canAct(who) && hm.fallback !== 'everyone';
  const cmte = cmteText(h.committee), room = roomName(h.room);
  const kicker = [past ? 'Past hearing' : `Hearing · ${atWords(t)}`, lookOnly(who)].filter(Boolean).join(' · ');
  const note = hm.cancelled ? `<p class="cal-note amber">${ic('triangle-alert')}<span>This hearing was cancelled. No new date has been set yet.</span></p>`
    : hm.fallback === 'everyone' ? quiet(who.kind === 'mine' ? 'None of your bills are heard here. These are the team’s.' : `None of ${first(who.person)}’s bills are heard here. These are the team’s.`, { icon: 'users' })
    : hm.fallback === 'agenda' ? quiet('No issue of ours holds these bills. They are the tracked bills on this agenda.', { icon: 'info' }) : '';
  // my steps here, soonest first: the first is the one filled button
  const mine = act ? letters.filter(L => L.mine && L.mine.kind !== 'check').sort((x, y) => (x.mine.at ?? Infinity) - (y.mine.at ?? Infinity)) : [];
  const firstKey = mine[0]?.key || null;
  // one action a row: my step, else a link to the letter's page named for what it shows ("Open the letter" is the Google Doc, on the letter page)
  const actOf = (L, { filedQuiet = false } = {}) => {
    const step = act && L.mine ? L.mine : null;
    if (step) return btn({ label: LABEL[step.kind] || step.verb || 'Open it', kind: L.key === firstKey ? (L.tone === 'hot' ? 'hot' : 'filled') : 'quiet', href: `#/do/${enc(step.id)}` });
    return filedQuiet && L.st.base === 'filed' ? '' : btn({ label: 'See where it stands', kind: 'link', href: letterHref(L) });
  };

  // ---- the facts: when (a past hearing's; a coming one's is in the kicker), where, the video, the notice, who goes
  const stream = streamOf(h), ids = goingIds(h), going = ids.includes(me);
  const goBtn = past || hm.cancelled ? '' : btn({ label: going ? 'Not going' : 'I’m going', kind: 'quiet', id: 'calGoing', attrs: `data-act="going" data-h="${esc(String(h.id))}" data-on="${going ? '1' : '0'}"` });
  const addPick = goBtn && ctx.me?.is_admin ? addHtml(h, ids, me) : '';   // an admin only, on a hearing still to come
  const notice = http(h.notice_url) ? ext(h.notice_url, 'The hearing notice') : http(sit.rows[0]?.b?.state_url) ? `${ext(sit.rows[0].b.state_url, 'On the bill’s Capitol page')}` : '';
  const watch = stream && http(stream.url) ? `${ext(stream.url, stream.state === 'after' || past ? 'Watch the recording' : 'Watch it live')}${stream.channel ? ` <span class="sub">${esc(stream.channel)}</span>` : ''}` : '';
  const facts = kv([
    past ? ['When', `${esc(longDay(ymd(t)))} at ${esc(clockOf(t))}`] : null,
    ['Where', `${esc(room || 'No room is listed yet')}${room ? ', State Capitol' : ''}`],
    ['Watch', watch || `<span class="sub">${past ? 'No recording link.' : 'No video link yet.'}</span>`],
    ['The notice', notice],
    [past ? 'Who went' : 'Who is going', `<span class="cal-go"><span id="calGoingWho">${esc(goingLine(ids, me, past))}</span>${goBtn}</span>${addPick}`],
  ]);

  // ---- the background, folded: the issues our bills are in, the agenda's other tracked bills, the committee
  const issues = [...new Map(all.filter(L => L.issue && L.issue.id != null && L.issue.name).map(L => [String(L.issue.id), L.issue])).values()];
  const issueList = issues.length ? `<h3 class="kick cal-h3">${issues.length === 1 ? 'The issue' : 'The issues'}</h3><ul class="cal-agenda">${issues.map(i => `<li><a class="cal-iss" href="#/issue/${enc(i.id)}">${ic('layers')}<span>${esc(eCig(i.name))}</span></a></li>`).join('')}</ul>` : '';
  const others = hm.others.length ? `<ul class="cal-agenda">${hm.others.map(b => `<li>${billName(b, { href: billRoute(b) })} ${posPill(b)}</li>`).join('')}</ul>` : quiet('No other bills we track are on this agenda.');
  const codes = [...new Set(String(h.committee || '').split('/').map(c => c.trim()).filter(Boolean))];
  // hearing-chair (R-434, task T16): who chairs the committee, with the phone and email, in the open; it was only inside Background, a word nobody
  // looks behind for a phone number. The chair is said once: Background keeps the vice chair and the members. A joint hearing lists each chair.
  const chairOut = on('hearing-chair');
  const chairs = !chairOut ? [] : codes.flatMap(code => (S.committeeMembers || []).filter(m => m.committee === code && m.role === 'chair')
    .map(m => ({ code, l: (S.legislators || []).find(l => l.id === m.legislator_id) })).filter(x => x.l));
  const chairSec = chairs.length ? section(chairs.length > 1 ? 'The chairs' : 'The chair', `<div class="cal-chairs">${kv(chairs.map(({ code, l }) => [cfull(code),
    `<a href="#/lawmaker/${esc(enc(l.id))}">${esc(l.name)}</a>${l.room ? ` <span class="sub">· Office: room ${esc(l.room)}</span>` : ''}${reach(l)}`]))}</div>`) : '';
  const people = codes.map(code => {
    const ms = (S.committeeMembers || []).filter(m => m.committee === code).map(m => ({ role: m.role, l: (S.legislators || []).find(l => l.id === m.legislator_id) })).filter(x => x.l);
    if (!ms.length) return '';
    const leg = l => `<a href="#/lawmaker/${esc(enc(l.id))}">${esc(l.name)}</a>`;   // the lawmaker's own page in staff8 (R-431)
    const contact = l => [l.room ? `Room ${esc(l.room)}` : '', l.phone ? `<a href="${esc(phoneHref(l))}">${esc(l.phone)}</a>` : ''].filter(Boolean).join(' · ');
    const lead = [...(chairOut ? [] : ms.filter(x => x.role === 'chair').map(x => ['Chair', x.l])), ...ms.filter(x => x.role === 'vice_chair').map(x => ['Vice chair', x.l])];
    const rest = ms.filter(x => x.role !== 'chair' && x.role !== 'vice_chair').map(x => x.l).sort((a, b) => String(a.sort_name).localeCompare(String(b.sort_name)));
    return `<div class="cal-cm"><h4>${esc(cfull(code))}</h4>${kv(lead.map(([r, l]) => [r, `${leg(l)}${contact(l) ? ` <span class="sub">${contact(l)}</span>` : ''}`]))}`
      + `${rest.length ? `<p class="cal-cm-m"><span class="sub">Members</span> ${rest.map(leg).join(', ')}</p>` : ''}</div>`;
  }).join('');
  const bg = `${issueList}<h3 class="kick cal-h3">Also on this agenda</h3>${others}${people ? `<h3 class="kick cal-h3">${chairs.length ? 'The rest of the committee' : 'The committee'}</h3>${people}` : ''}`;
  const top = `<article class="cal-pg cal-hearing">${backBar(ctx)}<p class="kick">${esc(kicker)}</p><h1 class="page-h">${esc(cmte)}</h1>${note}`;
  const count = all.length > 1 ? `${all.length} bills` : null;

  if (past) {
    // ---- what happened: each of our bills with its result, then our testimony (who filed it, when)
    const results = all.map(L => { const x = resultOf(L);
      return lrow(L.b, `<span class="state st-${x.tone}"${x.unknown ? ` data-result-of="${esc(String(L.b.id))}"` : ''}>${ic(x.icon)}<span>${esc(x.words)}</span></span>${x.vote ? `<span class="sub">${esc(x.vote)}</span>` : ''}`); }).join('');
    const filed = letters.map(L => { const go = actOf(L, { filedQuiet: true });
      return lrow(L.b, `${stateMark(L.st.key, { label: holderWords(L, ctx).replace(/\.$/, '') })}${posPill(L.b)}`, go ? `<div class="cal-lr-a">${go}</div>` : ''); }).join('');
    return top
      + section('What happened', all.length ? `<div class="cal-box"><ul class="cal-lrs">${results}</ul></div>` : quiet('None of the bills we track were heard here.'), { count })
      + section('Our testimony', letters.length ? `<div class="cal-box"><ul class="cal-lrs">${filed}</ul></div>` : quiet('No testimony is on record for this hearing.'))
      + section('When and where', facts)
      + chairSec
      + section('Background', bg, { fold: true, id: 'calBg' })
      + '</article>';
  }

  // ---- are we ready: each letter's state and who has it, with my step or where it stands
  const rd = readyHead(letters, unplanned.length, ctx);
  const rows = letters.map(L => {
    const key = rd.lateSaid && L.st.key === 'late' ? L.st.base : L.st.key;
    return `<li class="cal-lr${act && L.mine ? ' is-mine' : ''}"><p class="cal-lr-n">${billName(L.b, { href: billRoute(L.b) })}</p>`
      + `<p class="cal-lr-s">${L.held ? heldMark() : stateMark(key)}${posPill(L.b)}</p>`
      + `<p class="cal-lr-w">${esc(holderWords(L, ctx, { lateSaid: true }))}</p><div class="cal-lr-a">${actOf(L)}</div></li>`;
  }).join('') + unplanned.map(L => `<li class="cal-lr cal-lr-none"><p class="cal-lr-n">${billName(L.b, { href: billRoute(L.b) })}</p><p class="cal-lr-s">${posPill(L.b)}</p>`
    + `<p class="cal-lr-w">${esc(noLetterWords(L.b))}</p></li>`).join('');
  const ready = `<div class="cal-ready t-${rd.tone}"><p class="cal-rh">${rd.icon ? ic(rd.icon) : ''}<span>${esc(rd.head)}</span></p>${all.length ? `<ul class="cal-lrs">${rows}</ul>` : ''}</div>`;
  return top
    + section('Are we ready?', ready, { count })
    + section('How to get there', facts)
    + chairSec
    + section('Background', bg, { fold: true, id: 'calBg' })
    + '</article>';
}

// ---------------------------------------------------------------------------------- one testimony time
/** dueHtml(ctx, dm, who, { hearingHref, dueHref }) -> one hearing's letter at the team's time (dm: calendar_model.js dueModel). */
export function dueHtml(ctx, dm, who, { hearingHref, dueHref }) {
  const L = dm.L, b = L.b, h = L.h, sit = dm.hm.sit, my = canAct(who) && dm.hm.fallback !== 'everyone' ? L.mine : null;
  const room = roomName(h.room), cmte = cmteText(h.committee);
  // the clock is the rule's (parts.js clock): my own step when I hold one (Check your testimony counts down to its letter's deadline), else the
  // letter at its time, held ("Held until checked", heldOf's line) or to be done now ("Now", the Capitol's deadline) as its pages say it
  const clk = L.open && L.planned ? my || letterStep({ ...L, mine: null }) : null;
  const main = my && my.kind !== 'check' ? btn({ label: LABEL[my.kind] || my.verb, kind: L.tone === 'hot' ? 'hot' : 'filled', href: `#/do/${enc(my.id)}` })
    : my ? btn({ label: my.verb || 'Check your testimony', kind: 'filled', href: `#/do/${enc(my.id)}` })
    : !L.planned ? ''   // no testimony planned: nothing to open but the bill (the card's title) and the hearing (below)
    : btn({ label: 'See where it stands', kind: 'quiet', href: letterHref(L) });   // "Open the letter" is the Google Doc (the letter page); this is the letter's page
  const kicker = [my ? VERB[my.kind] || my.verb : 'Testimony', lookOnly(who)].filter(Boolean).join(' · ');
  const c = card({ kicker, title: nameWords(b), no: billNo(b), href: billRoute(b), pos: posPill(b),
    facts: esc(`${cmte} hears it ${atWords(L.until)}${room ? ` in ${room}` : ''}.`),
    // late once: the card's clock says it, so the mark shows the step the letter is at and the words leave it out
    state: !L.planned ? `<span>${esc(noLetterWords(b))}</span>` : `${L.held ? heldMark() : stateMark(L.when === 'late' && L.st.key === 'late' ? L.st.base : L.st.key)} <span>${esc(holderWords(L, ctx, { lateSaid: L.when === 'late' }))}</span>`,
    button: main, h: 1, id: 'calCard',   // my step opens the letter's page itself: no second link to the same place
    ...(clk ? { step: clk } : { clock: '', tone: 'calm' }) });
  const others = sit.rows.filter(r => r.b.id !== b.id).map(r => letterOf(r, sit, ctx));
  const hearRow = row({ href: hearingHref, title: `${cmte} hearing`, icon: 'calendar', sub: esc(n(sit.rows.length, 'bill', 'bills')) });   // its time and room are in the card's facts above
  const otherRows = others.map(x => row({ href: x.planned ? dueHref(x) : billRoute(x.b), title: nameWords(x.b), no: billNo(x.b), sub: esc(holderWords(x, ctx)), right: !x.planned ? '' : x.held ? heldMark(true) : stateMark(x.st.key, { small: true }) })).join('');
  return `<article class="cal-pg cal-due">${backBar(ctx)}${c}`
    + section('The hearing', hearRow)
    + (otherRows ? section('Also at this hearing', `<div class="cal-rows">${otherRows}</div>`, { count: others.length }) : '')
    + '</article>';
}

// ---------------------------------------------------------------------------------- a session deadline
const SHOW = 10;
/** deadlineHtml(ctx, dm, who) -> the deadline page (dm: calendar_model.js deadlineModel). */
export function deadlineHtml(ctx, dm, who) {
  const r = dm.row, k = daysTo(r.date), act = canAct(who);
  const kicker = [`Capitol deadline · ${k < 0 ? 'passed' : k === 0 ? 'today' : k === 1 ? 'tomorrow' : `in ${k} days`}`, lookOnly(who)].filter(Boolean).join(' · ');
  const askOf = b => act ? ctx.steps().find(s => s.kind === 'ask' && (s.members ? s.members.some(m => m.bill.id === b.id) : s.bill?.id === b.id)) || null : null;
  let filled = false;
  const li = b => {
    const s = askOf(b), h0 = hearingAhead(b);   // staff6 gives the next scheduled hearing itself (not a list)
    const stand = isAtRisk(b) ? mark('risk', 'At risk: it needs a hearing') : h0 ? `<a class="cal-mk" href="#/calendar/hearing/${enc(h0.id)}${who.q ? `?who=${enc(who.q)}` : ''}">${mark('hearing', `Hearing ${atWords(new Date(h0.scheduled_at).getTime())}`)}</a>` : `<span class="sub">${esc(whereWords(b, { deadline: false }))}</span>`;
    const go = s ? btn({ label: s.verb || VERB.ask, kind: filled ? 'quiet' : 'filled', href: `#/do/${enc(s.id)}` }) : '';
    if (s) filled = true;
    return `<li class="cal-lr"><p class="cal-lr-n">${billName(b, { href: billRoute(b) })}</p><p class="cal-lr-s">${stand}${posPill(b)}</p>${go ? `<div class="cal-lr-a">${go}</div>` : ''}</li>`;
  };
  const whose = who.kind === 'mine' ? 'Your bills' : who.kind === 'all' ? 'The team’s bills' : `${first(who.person)}’s bills`;
  const list = dm.touched.length ? `<ul class="cal-lrs">${dm.touched.slice(0, SHOW).map(li).join('')}</ul>`
    + (dm.touched.length > SHOW ? `<details class="cal-more"><summary>${ic('chevron-down', 'chev')}<span>Show ${dm.touched.length - SHOW} more</span></summary><ul class="cal-lrs">${dm.touched.slice(SHOW).map(li).join('')}</ul></details>` : '')
    : quiet(`It touches none of ${who.kind === 'mine' ? 'your bills' : who.kind === 'all' ? 'the team’s bills' : `${first(who.person)}’s bills`}.`, { icon: 'circle-check' });
  return `<article class="cal-pg cal-deadline">${backBar(ctx)}<p class="kick">${esc(kicker)}</p><h1 class="page-h">${esc(r.label)}</h1>`
    + `<p class="lede">${esc(longDay(r.date))}. ${esc(r.says)}</p>`
    + section(`${whose} it touches`, list, { count: dm.touched.length })
    + '</article>';
}

// ---------------------------------------------------------------------------------- what the pages do
/** bindPages(root, ctx): "I'm going" (DB.attend through staff7's setGoing, read across the sitting) with a 10-second Undo; an admin's
 *  "Add a teammate", the same for the person picked; a past hearing's missing results asked for once. */
const asked = new Set();
export function bindPages(root, ctx) {
  // a past hearing whose result the app does not hold yet (it keeps the last two weeks of results): ask for the bill's hearings once,
  // as staff6's bill page does, and draw again when one comes
  const ids = [...new Set([...root.querySelectorAll('[data-result-of]')].map(e => e.dataset.resultOf))].filter(id => !asked.has(id)), at = location.hash;
  if (ids.length && ctx.DB?.billHearings) {
    ids.forEach(id => asked.add(id));
    Promise.all(ids.map(id => Promise.resolve().then(() => ctx.DB.billHearings(id)).then(r => {
      let k = 0; S.outcomes = S.outcomes || {};
      for (const o of r?.outcomes || []) if (o && o.hearing_id && !S.outcomes[o.hearing_id]) { S.outcomes[o.hearing_id] = o; k++; }
      return k;
    }).catch(() => 0))).then(ks => { if (ks.some(Boolean) && location.hash === at) ctx.refresh(); });
  }
  root.querySelectorAll('[data-act="going"]').forEach(b => b.addEventListener('click', async () => {
    const h = (S.hearings || []).find(x => String(x.id) === b.dataset.h), me = ctx.me?.id; if (!h || !me) return;
    const on = b.dataset.on !== '1';
    b.disabled = true; b.classList.add('is-loading'); b.setAttribute('aria-busy', 'true');
    try {
      await setGoing(h, on, me);
      ctx.refresh();
      ctx.toast(plain(goingToast(h, on, me)), { undo: () => setGoing(h, !on, me) });
    } catch (e) {
      console.error(e); ctx.refresh(); ctx.toast((e && e.message) || 'It did not go. Try again.');
    }
  }));
  // "Add a teammate": a name puts that person on the list or takes them off (staff7's setGoing with who, as its changeGoing), said in a
  // toast with a 10-second Undo (the frame draws the page again after it). The fold stays open and the name keeps the focus.
  root.querySelectorAll('[data-act="going-for"]').forEach(b => b.addEventListener('click', async () => {
    const h = (S.hearings || []).find(x => String(x.id) === b.closest('[data-h]')?.dataset.h), who = b.dataset.who;
    if (!h || !who || !ctx.me?.is_admin || b.disabled) return;
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.disabled = true; b.setAttribute('aria-busy', 'true');
    try {
      await setGoing(h, on, who);
      ctx.refresh();
      ctx.toast(plain(goingToast(h, on, who)), { undo: () => setGoing(h, !on, who) });
    } catch (e) {
      console.error(e); ctx.refresh(); ctx.toast((e && e.message) || 'It did not go. Try again.');
    }
  }));
}
