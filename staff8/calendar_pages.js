// staff8/calendar_pages.js · owner: the Calendar builder (R-430 spec sections 1 and 8).
// The three pages a picked Calendar item opens, beside its folded day on a laptop and on their own on a phone (and #/hearing/<id>):
//   a hearing, in Nate's order: are we ready (each letter's state, the one filled button when the step is mine), how to get there
//   (when, where, Watch it live, the notice, "I'm going"), then the background folded (the agenda's other tracked bills, the committee);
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
import { esc, ic, btn, posPill, stateMark, mark, card, section, kv, row, quiet, billName, dayTime, backBar } from './parts.js';
import { letterOf, ymd, fmtDay, clockOf, meFirst } from './calendar_model.js';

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
const issueLink = i => i && i.id != null && i.name ? btn({ label: `Issue: ${eCig(i.name)}`, kind: 'link', href: `#/issue/${enc(i.id)}`, icon: 'layers' }) : '';
const ext = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}${ic('external-link', 'out')}</a>`;
const canAct = who => who.kind === 'mine' && !who.bad;
const lookOnly = who => who.kind === 'all' ? 'Everyone’s calendar · look only' : who.kind === 'person' ? `${first(who.person)}’s calendar · look only` : '';

/** holderWords(L, ctx) -> where one letter stands and who has it now: "Kris files it by today at 10:00 AM.",
 *  "With you or Nate for approval by 11:00 AM.", "Filed by Kris, today at 8:47 AM." */
export function holderWords(L, ctx, { lateSaid = false } = {}) {
  const me = ctx.me?.id, names = meFirst(L.ids, me).map(id => (id === me ? 'you' : first(advocate(id)))), who = names.length ? orJoin(names) : 'no one yet';
  const you1 = L.ids.length === 1 && L.ids[0] === me;
  const by = L.when === 'team' ? ` by ${atWords(L.at)}` : L.when === 'now' ? ` now. The Capitol’s deadline is ${atWords(L.due)}` : '';
  let s;
  switch (L.st.base) {
    case 'filed': { const d = L.d || {}; return `Filed${d.filed_by ? ` by ${d.filed_by === me ? 'you' : first(advocate(d.filed_by))}` : ''}${d.filed_at ? `, ${atWords(new Date(d.filed_at).getTime())}` : ''}.`; }
    case 'missed': return 'Not filed before the hearing.';
    case 'approval': s = `With ${who} for approval${by}`; break;
    case 'second': s = `With ${who} for a second look${by}`; break;
    case 'ready': s = L.held ? 'Held until it is checked' : `${cap(who)} ${you1 ? 'file' : 'files'} it${by}`; break;
    case 'sent-back': s = `Sent back. ${cap(who)} ${you1 ? 'fix' : 'fixes'} it${by}`; break;
    default: s = `${cap(who)} ${you1 ? 'write' : 'writes'} it${by}`;
  }
  return `${s}${L.when === 'late' && !lateSaid ? `. ${lateLine(L.until)}` : ''}.`;   // lateSaid: the heading above already says it
}

// ---------------------------------------------------------------------------------- a hearing
const goingLine = (ids, me, past) => {
  if (!ids.length) return past ? 'Nobody was marked as going.' : 'Nobody yet.';
  const names = goingNames(ids);
  if (past) return `${names} went.`;
  return ids.length === 1 && ids[0] === me ? 'You’re going.' : `${names} ${ids.length > 1 || ids.includes(me) ? 'are' : 'is'} going.`;
};
function readyHead(letters, t) {
  const now = Date.now(), k = letters.length, filed = letters.filter(L => L.st.base === 'filed').length, open = letters.filter(L => L.open);
  if (!k) return { tone: 'calm', icon: '', head: 'No testimony is on record for this hearing.' };
  if (filed === k) return { tone: 'done', icon: 'circle-check', head: k === 1 ? 'Our testimony is filed.' : `All ${k} testimonies are filed.` };
  if (t <= now) return { tone: 'missed', icon: '', head: filed ? `${filed} of ${k} filed. The hearing has passed.` : 'The hearing has passed and no testimony was filed.' };
  const late = open.filter(L => L.when === 'late');
  if (late.length) return { tone: 'amber', icon: 'triangle-alert', head: late.length === k ? `${lateLine(t)}.` : `${late.length} of ${k} are ${lateLine(t, { lower: true })}.` };
  const next = open.slice().sort((x, y) => x.at - y.at)[0];
  return { tone: 'calm', icon: '', head: `${filed ? `${filed} of ${k} filed` : k === 1 ? 'Not filed yet' : `${k} testimonies, none filed yet`}. The ${filed || k > 1 ? 'next' : 'letter'} is due ${atWords(next.at)}.` };
}
/** hearingHtml(ctx, hm, who) -> the hearing page (hm: calendar_model.js hearingModel). */
export function hearingHtml(ctx, hm, who) {
  const { h, sit } = hm, t = sit.t, now = Date.now(), past = t <= now, me = ctx.me?.id;
  const letters = sit.rows.map(r => letterOf(r, sit, ctx)), act = canAct(who) && hm.fallback !== 'everyone';
  const cmte = cmteText(h.committee), room = roomName(h.room);
  const kicker = [`Hearing · ${past ? 'was ' : ''}${atWords(t)}`, lookOnly(who)].filter(Boolean).join(' · ');
  // each fact keeps its icon beside it when the line wraps on a phone
  const facts = `<span class="cal-fact">${ic('calendar')}<span>${esc(longDay(ymd(t)))} at ${esc(clockOf(t))}</span></span>${room ? `<span class="cal-dot" aria-hidden="true">·</span><span class="cal-fact">${ic('map-pin')}<span>${esc(room)}</span></span>` : ''}`;
  const note = hm.cancelled ? `<p class="cal-note amber">${ic('triangle-alert')}<span>This hearing was cancelled. No new date has been set yet.</span></p>`
    : hm.fallback === 'everyone' ? quiet(who.kind === 'mine' ? 'None of your bills are heard here. These are the team’s.' : `None of ${first(who.person)}’s bills are heard here. These are the team’s.`, { icon: 'users' })
    : hm.fallback === 'agenda' ? quiet('No issue of ours holds these bills. They are the tracked bills on this agenda.', { icon: 'info' }) : '';

  // ---- are we ready: the letters, the soonest step of mine as the one filled button
  const mine = act ? letters.filter(L => L.mine && L.mine.kind !== 'check').sort((x, y) => (x.mine.at ?? Infinity) - (y.mine.at ?? Infinity)) : [];
  const firstMine = mine[0] || null, rd = readyHead(letters, t);
  const rows = letters.map(L => {
    const step = act && L.mine ? L.mine : null, isFirst = step && firstMine && L.key === firstMine.key;
    const go = step ? btn({ label: LABEL[step.kind] || step.verb || 'Open it', kind: isFirst ? (L.tone === 'hot' ? 'hot' : 'filled') : 'quiet', href: `#/do/${enc(step.id)}` }) : '';
    return `<li class="cal-lr${step ? ' is-mine' : ''}"><p class="cal-lr-n">${billName(L.b, { href: billRoute(L.b) })}</p>`
      + `<p class="cal-lr-s">${stateMark(L.held ? 'approval' : L.st.key, L.held ? { label: 'Held until it is checked' } : {})}${posPill(L.b)}</p>`
      + `<p class="cal-lr-w">${esc(holderWords(L, ctx, { lateSaid: letters.length === 1 }))}</p>`
      + `<div class="cal-lr-a">${go}${btn({ label: 'Open the letter', kind: 'link', href: letterHref(L), icon: 'file-text' })}${issueLink(L.issue)}</div></li>`;
  }).join('');
  const ready = `<div class="cal-ready t-${rd.tone}"><p class="cal-rh">${rd.icon ? ic(rd.icon) : ''}<span>${esc(rd.head)}</span></p>${letters.length ? `<ul class="cal-lrs">${rows}</ul>` : ''}</div>`;

  // ---- how to get there
  const stream = streamOf(h), ids = goingIds(h), going = ids.includes(me);
  const goBtn = past || hm.cancelled ? '' : btn({ label: going ? 'Not going' : 'I’m going', kind: 'quiet', id: 'calGoing', attrs: `data-act="going" data-h="${esc(String(h.id))}" data-on="${going ? '1' : '0'}"` });
  const notice = http(h.notice_url) ? ext(h.notice_url, 'The hearing notice') : http(sit.rows[0]?.b?.state_url) ? `${ext(sit.rows[0].b.state_url, 'On the bill’s Capitol page')}` : '';
  const watch = stream && http(stream.url) ? `${ext(stream.url, stream.state === 'after' || past ? 'Watch the recording' : 'Watch it live')}${stream.channel ? ` <span class="sub">${esc(stream.channel)}</span>` : ''}` : '';
  const where = kv([
    ['When', `${esc(longDay(ymd(t)))} at ${esc(clockOf(t))}`],
    ['Where', `${esc(room || 'No room is listed yet')}${room ? ', State Capitol' : ''}`],
    ['Watch', watch || '<span class="sub">No video link yet.</span>'],
    ['The notice', notice],
    [past ? 'Who went' : 'Who is going', `<span class="cal-go"><span id="calGoingWho">${esc(goingLine(ids, me, past))}</span>${goBtn}</span>`],
  ]);

  // ---- the background, folded: the agenda's other tracked bills, the committee
  const others = hm.others.length ? `<ul class="cal-agenda">${hm.others.map(b => `<li>${billName(b, { href: billRoute(b) })} ${posPill(b)}</li>`).join('')}</ul>` : quiet('No other bills we track are on this agenda.');
  const codes = [...new Set(String(h.committee || '').split('/').map(c => c.trim()).filter(Boolean))];
  const people = codes.map(code => {
    const ms = (S.committeeMembers || []).filter(m => m.committee === code).map(m => ({ role: m.role, l: (S.legislators || []).find(l => l.id === m.legislator_id) })).filter(x => x.l);
    if (!ms.length) return '';
    const leg = l => `<a href="${esc(ctx.staff7(`#/more/legislators/${enc(l.id)}`))}">${esc(l.name)}</a>`;
    const contact = l => [l.room ? `Room ${esc(l.room)}` : '', l.phone ? `<a href="${esc(phoneHref(l))}">${esc(l.phone)}</a>` : ''].filter(Boolean).join(' · ');
    const lead = [...ms.filter(x => x.role === 'chair').map(x => ['Chair', x.l]), ...ms.filter(x => x.role === 'vice_chair').map(x => ['Vice chair', x.l])];
    const rest = ms.filter(x => x.role !== 'chair' && x.role !== 'vice_chair').map(x => x.l).sort((a, b) => String(a.sort_name).localeCompare(String(b.sort_name)));
    return `<div class="cal-cm"><h4>${esc(cfull(code))}</h4>${kv(lead.map(([r, l]) => [r, `${leg(l)}${contact(l) ? ` <span class="sub">${contact(l)}</span>` : ''}`]))}`
      + `${rest.length ? `<p class="cal-cm-m"><span class="sub">Members</span> ${rest.map(leg).join(', ')}</p>` : ''}</div>`;
  }).join('');
  const bg = `<h3 class="cal-h3">Also on this agenda</h3>${others}${people ? `<h3 class="cal-h3">The committee</h3>${people}` : ''}`;

  return `<article class="cal-pg cal-hearing">${backBar(ctx)}<p class="kick">${esc(kicker)}</p><h1 class="page-h">${esc(cmte)}</h1>`
    + `<p class="cal-facts">${facts}</p>${note}`
    + section('Are we ready?', ready, { count: letters.length > 1 ? `${letters.length} bills` : null })
    + section('How to get there', where)
    + section('Background', bg, { fold: true, id: 'calBg' })
    + '</article>';
}

// ---------------------------------------------------------------------------------- one testimony time
/** dueHtml(ctx, dm, who, { hearingHref, dueHref }) -> one hearing's letter at the team's time (dm: calendar_model.js dueModel). */
export function dueHtml(ctx, dm, who, { hearingHref, dueHref }) {
  const L = dm.L, b = L.b, h = L.h, sit = dm.hm.sit, my = canAct(who) && dm.hm.fallback !== 'everyone' ? L.mine : null;
  const room = roomName(h.room), cmte = cmteText(h.committee);
  const clk = L.open ? { at: L.when === 'late' ? L.until : L.at, due: L.due, until: L.until, late: L.when === 'late', kind: my?.kind || '' } : null;
  const main = my && my.kind !== 'check' ? btn({ label: LABEL[my.kind] || my.verb, kind: L.tone === 'hot' ? 'hot' : 'filled', href: `#/do/${enc(my.id)}` })
    : my ? btn({ label: my.verb || 'Check your testimony', kind: 'filled', href: `#/do/${enc(my.id)}` })
    : btn({ label: 'Open the letter', kind: 'quiet', href: letterHref(L), icon: 'file-text' });
  const kicker = [my ? VERB[my.kind] || my.verb : 'Testimony', lookOnly(who)].filter(Boolean).join(' · ');
  const c = card({ kicker, title: nameWords(b), no: billNo(b), href: billRoute(b), pos: posPill(b),
    facts: esc(`${cmte} hears it ${atWords(L.until)}${room ? ` in ${room}` : ''}.`),
    state: `${stateMark(L.held ? 'approval' : L.st.key, L.held ? { label: 'Held until it is checked' } : {})} <span>${esc(holderWords(L, ctx))}</span>`,
    button: main, link: my ? btn({ label: 'Open the letter', kind: 'link', href: letterHref(L) }) : '', h: 1, id: 'calCard',
    ...(clk ? { step: clk } : { clock: '', tone: 'calm' }) });
  const others = sit.rows.filter(r => r.b.id !== b.id).map(r => letterOf(r, sit, ctx));
  const hearRow = row({ href: hearingHref, title: `${cmte} hearing`, icon: 'calendar', sub: esc(`${cap(atWords(sit.t))}${room ? ` · ${room}` : ''} · ${n(sit.rows.length, 'bill', 'bills')}`) });
  const otherRows = others.map(x => row({ href: dueHref(x), title: nameWords(x.b), no: billNo(x.b), sub: esc(holderWords(x, ctx)), right: stateMark(x.st.key, { small: true }) })).join('');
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
/** bindPages(root, ctx): "I'm going" (DB.attend through staff7's setGoing, read across the sitting) with a 10-second Undo. */
export function bindPages(root, ctx) {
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
}
