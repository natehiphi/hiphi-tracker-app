// staff8/calendar.js · owner: the Calendar builder (R-430 spec sections 1 and 8).
// The week, Monday to Friday, in two rows (B): "Testimony due" (each letter at the team's time, its state mark and who holds it; the ones
// I hold tinted) above "Hearings" (time, committee, room, which of our bills: one or two by number, more counted), the session deadlines
// on their day (named in the week's sentence), and on Mine my own
// asks for a hearing on their ask-by day. ‹ Week of March 16 › with Today; Mine · Everyone · a teammate.
// Mine LEAVES OUT what is not mine rather than dimming it: it is the calmer of the two (nothing grey to read past, a third fewer items
// on a busy week) and it is the set staff7's Mine shows, so the two apps never disagree; Everyone is one click away.
// Picking an item folds the week to that day (earlier and later day, Whole week) and opens its page beside it (Nate's "E, one day",
// 14 Nov); the page's own top row has Back and the Close X. A phone gets a Mon to Fri strip and one day's list (switch week-list: the whole
// week as one list, the strip jumping to a day); a picked item opens full screen with Back. Routes: #/calendar (?w=<Monday>, ?who=mine|everyone|<initials>, ?d=<day> on a phone),
// #/calendar/hearing/<id>, #/calendar/due/<letter key>, #/calendar/deadline/<key>, and #/hearing/<id> (a session page's or a bill
// page's link to a hearing: drawn exactly as #/calendar/hearing/<id>, so one hearing always opens one way).
// One rule for a letter's colour: mine carries a quiet green edge; its time turns coral when it is due within hours and amber when
// it is late; nothing else is tinted.
import { advocate } from '../staff6/data.js';
import { roomName } from '../staff6/model.js';
import { billName as nameWords, billNo, first } from '../staff7/steps.js';
import { goingIds } from '../staff7/do_file.js';
import { plain } from '../staff7/leg_data.js';
import { on } from './switches.js';
import { esc, ic, btn, tabs, quiet, stateMark, heldMark, avatar } from './parts.js';
import { weekModel, whoFrom, hearingModel, dueModel, deadlineModel, ymd, addDays, mondayOf, validDay, clockOf, fmtDay, meFirst, letterWhen } from './calendar_model.js';
import { hearingHtml, dueHtml, deadlineHtml, bindPages, cmteText, approvalOf } from './calendar_pages.js';

const enc = encodeURIComponent;
const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
const longDay = d => fmtDay(d, { weekday: 'long', month: 'long', day: 'numeric' });

// ---------------------------------------------------------------------------------- addresses
// Whose and which week stay in every Calendar address; the defaults (Mine, this week) leave it clean.
function hrefsFor(who, thisMon) {
  const q = (x = {}) => {
    const p = new URLSearchParams(), c = x.who !== undefined ? x.who : who.q;
    if (c) p.set('who', c); if (x.w && x.w !== thisMon) p.set('w', x.w); if (x.d) p.set('d', x.d);
    const s = p.toString(); return s ? `?${s}` : '';
  };
  return {
    week: (w, extra = {}) => `#/calendar${q({ w, ...extra })}`,
    hearing: s => `#/calendar/hearing/${enc(s.h.id)}${q()}`,
    due: L => `#/calendar/due/${enc(L.key)}${q()}`,
    deadline: r => `#/calendar/deadline/${enc(r.key)}${q()}`,
  };
}

// ---------------------------------------------------------------------------------- the items, as the grid, the day list and the phone draw them
const avs = a => (a.length ? `<span class="cal-av">${a.slice(0, 2).map(id => avatar(id, { small: true })).join('')}${a.length > 2 ? `<span class="cal-plus">+${a.length - 2}</span>` : ''}</span>` : '');
// the time a letter sits at: the team's time; once that has gone, "Now · by" the Capitol's deadline (coral, as Home's "Now" and the step's own
// "Resubmit now": parts.js nowOf, R-431 X3); late, "Until" the hearing; held, the Capitol's deadline its check is due by; another day's time
// carries its weekday
function ltTime(L, day) {
  const c = t => (ymd(t) !== day ? `${fmtDay(ymd(t), { weekday: 'short' })} ${clockOf(t)}` : clockOf(t));
  return L.when === 'late' ? `Until ${c(L.until)}` : L.when === 'now' ? `Now · by ${c(L.due)}` : c(L.at);
}
const pickAttrs = (cur, replace) => `${replace ? ' data-replace' : ''}${cur ? ' aria-current="true"' : ''}`;
function ltItem(L, day, href, ctx, { cur = false, replace = false, clip = false } = {}) {
  // marked mine when the letter is a step on my own list (Home's), the same "yours" the lede counts. A bill with no letter planned (one we
  // only monitor, or with no position) is not here at all: calendar_model.js plannedLetter leaves it out, and its hearing shows as a hearing
  // who approves is named as the letter page names them (calendar_pages.js approvalOf): the main approvers, then the stand-ins in
  // brackets, and the avatars in that order
  const me = ctx.me?.id, mine = !!L.mine, ap = L.st.base === 'approval' ? approvalOf(L, ctx) : null, ids = ap ? ap.ids : meFirst(L.ids, me);
  const who = ids.map(id => (id === me ? 'you' : first(advocate(id))));
  // a held letter says heldOf's line, as every page does ("Filing is held until James checks it")
  const says = L.held ? L.hold.line.replace(/\.$/, '') : ap ? `With ${ap.main}${ap.stand ? ` (${ap.stand})` : ''}` : `${L.st.base === 'filed' ? 'Filed by' : 'With'} ${who.join(' or ')}`;
  const cls = `cal-it cal-lt t-${L.tone}${mine ? ' is-mine' : ''}${cur ? ' is-cur' : ''}`;
  const st = L.held ? heldMark(true) : stateMark(L.st.key, { small: true });   // the bill page's own chip, "Held until checked" (R-431 X9)
  // three short lines: the time and who holds it, the name (one line in the week, its whole words on hover), the number and the state
  const tip = clip ? ` title="${esc(`${nameWords(L.b)} · ${billNo(L.b)}`)}"` : '';
  return `<li><a class="${cls}" href="${esc(href)}"${pickAttrs(cur, replace)}${tip}><span class="cal-t"><b>${esc(ltTime(L, day))}</b>${avs(ids)}</span>`
    + `<span class="cal-n">${esc(nameWords(L.b))}</span><span class="cal-s"><span class="cal-no">${esc(billNo(L.b))}</span>${st}</span>`
    + `${who.length || ap ? `<span class="vh">. ${esc(says)}${mine && !who.includes('you') ? ', yours' : ''}</span>` : ''}</a></li>`;
}
function hrItem(s, href, ctx, { cur = false, replace = false, names = false, monitor = false } = {}) {
  const past = s.t <= Date.now(), going = goingIds(s.h).includes(ctx.me?.id), room = roomName(s.h.room), k = s.rows.length;
  // which of the view's bills it hears: one or two are named (in full in a day's list; by their numbers on the week's one line, which
  // keeps the card one line tall, their names on hover as a letter's are), more are counted
  const what = !k || k > 2 ? esc(n(k, 'bill', 'bills')) : names ? s.rows.map(r => `${esc(nameWords(r.b))} <span class="bn-no">· ${esc(billNo(r.b))}</span>`).join('; ')
    : s.rows.map(r => `<span class="cal-no">${esc(billNo(r.b))}</span>`).join(' and ');
  // on Mine in the phone's list (week-list), a hearing of one bill we only monitor says so: nothing there is mine to write
  const watch = monitor && k === 1 && s.rows[0].b.position === 'monitor' ? ' · We monitor it' : '';
  const tip = !names && k ? ` title="${esc(s.rows.map(r => `${nameWords(r.b)} · ${billNo(r.b)}`).join('; '))}"` : '';
  return `<li><a class="cal-it cal-hr${past ? ' is-past' : ''}${cur ? ' is-cur' : ''}" href="${esc(href)}"${pickAttrs(cur, replace)}${tip}>`
    + `<span class="cal-t"><b>${esc(clockOf(s.t))}</b>${room ? `<span class="cal-room">${esc(room)}</span>` : ''}</span>`
    + `<span class="cal-n">${esc(cmteText(s.h.committee))}</span>`
    + `<span class="cal-m">${ic('calendar')}<span>${what}${watch}${going ? `<span class="cal-going"> · ${past ? 'you went' : 'you’re going'}</span>` : ''}</span></span></a></li>`;
}
const dlItem = (r, href, { cur = false, replace = false } = {}) => `<li><a class="cal-it cal-dl${cur ? ' is-cur' : ''}" href="${esc(href)}"${pickAttrs(cur, replace)}>${ic('flag')}<span class="cal-n">${esc(r.label)}</span><span class="vh">, a Capitol deadline</span></a></li>`;
// my own ask for a hearing: it opens the step itself (staff7: an ask-by row never opens a Calendar page)
function askItem(s, day) {
  const b = s.bill, many = s.members && s.members.length > 1, at = s.at, c = ymd(at) !== day ? `${fmtDay(ymd(at), { weekday: 'short' })} ${clockOf(at)}` : clockOf(at);
  return `<li><a class="cal-it cal-ask" href="#/do/${enc(s.id)}"><span class="cal-t">${ic('mail')}<b>Ask by ${esc(c)}</b></span>`
    + `<span class="cal-n">${esc(many ? plain(s.name) : nameWords(b))} <span class="bn-no">· ${esc(s.no)}</span></span></a></li>`;
}
// the top of a day: its session deadlines (the week draws them as chips beside the date instead), then my asks (more than two fold behind one line)
function topsOf(x, H, pick, replace, { dls = true } = {}) {
  const dl = dls ? x.dls.map(r => dlItem(r, H.deadline(r), { cur: pick?.dl === r.key, replace })).join('') : '';
  const ak = x.asks.length > 2
    ? `<li><details class="cal-asks"><summary>${ic('mail')}<span>${esc(n(x.asks.length, 'ask', 'asks'))} for a hearing</span>${ic('chevron-down', 'chev')}</summary><ul class="cal-list">${x.asks.map(s => askItem(s, x.d)).join('')}</ul></details></li>`
    : x.asks.map(s => askItem(s, x.d)).join('');
  return dl || ak ? `<ul class="cal-list cal-tops">${dl}${ak}</ul>` : '';
}

// ---------------------------------------------------------------------------------- the head: whose, which week, the week in a sentence
// The week's session deadlines in words, after the rest ("Thursday is the first committee deadline."): the chip beside the date says one
// word, "Deadline", so the sentence says which. staff7's names that end in "deadline" are said as they are; the others as the deadline they are.
const DL_SAY = { 'Crossed to the other chamber': 'the deadline to cross to the other chamber', 'Crossed back to the first chamber': 'the deadline to cross back to the first chamber',
  'House and Senate must agree': 'the deadline for the House and Senate to agree', 'Session ends': 'the session’s last day' };
const dlSay = l => DL_SAY[l] || (/deadline$/i.test(l) ? `the ${l.replace(/^./, c => c.toLowerCase())}` : `a Capitol deadline (${l})`);
const andJoin = a => (a.length < 2 ? a[0] || '' : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
function dlLine(m) {
  const per = m.days.filter(x => x.dls.length).map(x => `${x.d === m.today ? 'today' : fmtDay(x.d, { weekday: 'long' })} ${x.d < m.today ? 'was' : 'is'} ${andJoin([...new Set(x.dls.map(r => dlSay(r.label)))])}`);
  return per.length ? `${andJoin(per).replace(/^./, c => c.toUpperCase())}.` : '';
}
// the phone's one list (week-list) shows each deadline on its day, so the sentence leaves it out and the week starts higher
const ledeOf = (m, ctx, list) => [weekLine(m, ctx), list ? '' : dlLine(m)].filter(Boolean).join(' ');
function weekLine(m, ctx) {
  const open = m.letters.filter(L => L.open), k = m.sits.length, past = m.wk < m.thisMon, next = m.wk > m.thisMon;
  const whose = m.who.kind === 'mine' ? 'your bills' : m.who.kind === 'all' ? 'the team’s bills' : `${first(m.who.person)}’s bills`;
  const that = past ? 'That week' : !next ? 'This week' : m.wk === addDays(m.thisMon, 7) ? 'Next week' : `The week of ${fmtDay(m.wk, { month: 'long', day: 'numeric' })}`;
  // a week with no hearing says so plainly, with my asks for a hearing when it holds some (they sit at the top of their days)
  const asks = m.asks.length === 1 ? ' One ask for a hearing is due.' : m.asks.length ? ` ${m.asks.length} asks for a hearing are due.` : '';
  if (!k && !m.letters.length) return (next ? `No hearings yet for ${whose}. Notices usually come 2 to 3 days ahead.` : `No hearings for ${whose} ${past ? 'that' : 'this'} week.`) + asks;
  const hs = k ? n(k, 'hearing', 'hearings') : '';
  if (past) {
    const filed = m.letters.filter(L => L.st.base === 'filed').length, missed = m.letters.filter(L => L.st.base === 'missed').length;
    return `${that}: ${hs || 'no hearings'}.${m.letters.length ? ` ${n(filed, 'testimony', 'testimonies')} filed${missed ? `, ${missed} missed` : ''}.` : ''}`;
  }
  const s1 = open.length ? `${that}: ${[hs, `${open.length === 1 ? '1 testimony' : `${open.length} testimonies`} not filed yet`].filter(Boolean).join(', and ')}.`
    : `${that}: ${hs || 'no hearings'}${m.letters.length ? ', and every testimony is filed' : ''}.`;
  const mine = m.who.kind === 'person' ? [] : open.filter(L => L.mine).sort((x, y) => x.sortT - y.sortT || x.at - y.at);
  if (!mine.length) return s1;
  // my first one's time in the rule's words (parts.js stepWhen), the same as Home's and its page's: "due today 10:00 AM", "due now: the Capitol’s
  // deadline is today 2:00 PM", "late, still accepted until today 1:10 PM" (R-431 X3); the rule's words already read as part of a sentence
  const f = mine[0], when = letterWhen(f, ctx);
  return `${s1} ${mine.length === 1 ? `One is yours, ${when}.` : `${mine.length} are yours; the first is ${when}.`}`;
}
function headHtml(m, H, ctx, { phone }) {
  const who = m.who, mon = m.wk, isThis = mon === m.thisMon, prev = addDays(mon, -7), next = addDays(mon, 7);
  const kick = who.kind === 'mine' ? 'Your calendar' : who.kind === 'all' ? 'Everyone’s calendar · look only' : `${first(who.person)}’s calendar · look only`;
  const wkName = d => fmtDay(d, { month: 'long', day: 'numeric' });
  const arrow = (d, label, icon, id) => `<a class="cal-arw" id="${id}" href="${esc(H.week(d))}" aria-label="${esc(`${label}, the week of ${wkName(d)}`)}">${ic(icon)}</a>`;
  const mates = (ctx.people || []).filter(a => a.id !== ctx.me?.id).sort((a, b) => String(a.full_name).localeCompare(String(b.full_name), 'en'));
  const mate = who.kind === 'person' ? who.person : null;
  const whoHref = code => { const p = new URLSearchParams(); if (code) p.set('who', code); if (mon !== m.thisMon) p.set('w', mon); const s = p.toString(); return `#/calendar${s ? `?${s}` : ''}`; };
  const picker = `<details class="pop cal-mate"><summary class="cal-mate-b"${mate ? ' aria-current="true"' : ''}>${mate ? `${avatar(mate, { small: true })}<span>${esc(first(mate))}</span>` : '<span>A teammate</span>'}${ic('chevron-down', 'chev')}</summary>`
    + `<ul class="cal-mates" aria-label="Pick a teammate">${mates.map(a => `<li><a href="${esc(whoHref(a.initials))}"${mate && mate.id === a.id ? ' aria-current="true"' : ''}>${avatar(a, { small: true })}<span>${esc(a.full_name)}</span></a></li>`).join('')}</ul></details>`;
  const whoSwitch = `<div class="cal-who">${tabs([{ label: 'Mine', href: whoHref(''), on: who.kind === 'mine' }, { label: 'Everyone', href: whoHref('everyone'), on: who.kind === 'all' }], { label: 'Whose calendar' })}${picker}</div>`;
  const bad = who.bad ? quiet('There is no teammate with those initials. This is your calendar.', { icon: 'info' }) : '';
  return `<header class="cal-head"><div class="cal-hl"><p class="kick">${esc(kick)}</p>`
    + `<div class="cal-title">${arrow(prev, 'Previous week', 'chevron-left', 'calPrev')}<h1 class="page-h">Week of ${esc(wkName(mon))}</h1>${arrow(next, 'Next week', 'chevron-right', 'calNext')}`
    + `${isThis ? '' : btn({ label: 'Today', kind: 'quiet', href: H.week(m.thisMon), id: 'calToday' })}</div>`
    + `<p class="lede">${esc(ledeOf(m, ctx, phone && on('week-list')))}</p>${bad}</div>${phone ? '' : whoSwitch}</header>${phone ? whoSwitch : ''}`;
}

// ---------------------------------------------------------------------------------- the week, laptop: the two-row grid
function gridHtml(m, H, ctx) {
  // the two rows are named by bands across the whole week (shown, not read: each day's own cells carry their names for a screen reader)
  const band = (row, name, note) => `<div class="cal-band" style="grid-row:${row}" aria-hidden="true"><b>${name}</b><span>${note}</span></div>`;
  const col = (x, i) => {
    const t = x.d === m.today, past = x.d < m.today;
    // each day is placed in its own column outright: the bands cross every column, so auto-placement would push the days past the grid.
    // A session deadline is a one-line chip beside the date (its whole words on hover, its page one click away), so a day without one
    // never holds an empty band open above the week
    // The chip says one short word, "Deadline", so it stays beside the date and the week keeps one-line day heads (its whole name, such
    // as "First committee deadline", was either cut to "First co…" or pushed every day head to two lines and the hearings below a
    // laptop's first screen); the name is on hover, read out, and on the page the chip opens
    const chips = x.dls.map(r => `<a class="cal-chip" href="${esc(H.deadline(r))}" title="${esc(r.label)}" aria-label="${esc(`${r.label}, a Capitol deadline`)}">${ic('flag')}<span class="cal-cw" aria-hidden="true">Deadline</span></a>`).join('');
    return `<section class="cal-day${t ? ' is-today' : ''}${past ? ' is-past' : ''}" style="grid-column:${i + 1}" aria-labelledby="cd-${x.d}">`
      + `<div class="cal-top"><div class="cal-dhr"><h2 class="cal-dh" id="cd-${x.d}"><span class="cal-dw">${esc(fmtDay(x.d, { weekday: 'short' }))}</span> <span class="cal-dd">${esc(fmtDay(x.d, { month: 'short', day: 'numeric' }))}</span>${t ? '<span class="cal-tday">Today</span>' : ''}</h2>${chips}</div>${topsOf(x, H, null, false, { dls: false })}</div>`
      + `<div class="cal-cell cal-c1"><h3 class="vh">Testimony due</h3>${x.letters.length ? `<ul class="cal-list">${x.letters.map(L => ltItem(L, x.d, H.due(L), ctx, { clip: true })).join('')}</ul>` : '<p class="vh">Nothing</p>'}</div>`
      + `<div class="cal-cell cal-c2"><h3 class="vh">Hearings</h3>${x.sits.length ? `<ul class="cal-list">${x.sits.map(s => hrItem(s, H.hearing(s), ctx)).join('')}</ul>` : '<p class="vh">Nothing</p>'}</div></section>`;
  };
  return `<div class="cal-wk" style="--cols:${m.days.length}">${m.days.map(col).join('')}${band(2, 'Testimony due', 'the team’s time to act')}${band(4, 'Hearings', 'at the State Capitol')}</div>`;
}

// ---------------------------------------------------------------------------------- one day's list: the phone, and the folded week's day
function dayList(x, H, ctx, { pick = null, replace = false, monitor = false } = {}) {
  const tops = topsOf(x, H, pick, replace);
  const lt = x.letters.length ? `<h3 class="kick cal-gh">Testimony due</h3><ul class="cal-list">${x.letters.map(L => ltItem(L, x.d, H.due(L), ctx, { cur: pick?.due === L.key, replace })).join('')}</ul>` : '';
  const hr = x.sits.length ? `<h3 class="kick cal-gh">Hearings</h3><ul class="cal-list">${x.sits.map(s => hrItem(s, H.hearing(s), ctx, { cur: !!pick?.sit && pick.sit === s.key, replace, names: true, monitor })).join('')}</ul>` : '';
  return tops || lt || hr ? `${tops}${lt}${hr}` : quiet('Nothing on this day.', { icon: 'circle-check' });
}
const firstHref = (z, H) => (z.dls[0] ? H.deadline(z.dls[0]) : z.letters[0] ? H.due(z.letters[0]) : z.sits[0] ? H.hearing(z.sits[0]) : '');
const hasItems = z => z.dls.length || z.letters.length || z.sits.length;   // an ask opens a step, never a Calendar page: a day of only asks is not a stop

// ---- switch week-list (R-434, T06): the whole week down one page. One day at a time made people tap every day to collect their week, and
// they missed hearings. The strip only jumps, so it marks today and nothing else. What was jumped to and whether the earlier days are
// open belong to one entry in Back's trail, so the minute's redraw and Back from an item keep them, and a new visit starts clean.
const seen = new Map();   // entry -> { d: the day jumped to, pad: the room added under the last day for it, open: the earlier days, landed: ?d= done }
const entryState = () => { const k = `${history.state?.t8}|${location.hash}`; let v = seen.get(k); if (!v) seen.set(k, v = { d: '', pad: 0, open: null, landed: false }); return v; };
const isEmpty = z => !z.dls.length && !z.asks.length && !z.letters.length && !z.sits.length;
// what the closed line says the earlier days hold, so nothing is hidden without a word (B-14; a letter still open sits on today, calendar_model.js)
function holds(days) {
  const sum = f => days.reduce((k, z) => k + f(z), 0), h = sum(z => z.sits.length), t = sum(z => z.letters.length), dl = sum(z => z.dls.length), a = sum(z => z.asks.length);
  return [h && n(h, 'hearing', 'hearings'), t && n(t, 'testimony', 'testimonies'), dl && n(dl, 'deadline', 'deadlines'), a && `${n(a, 'ask', 'asks')} for a hearing`].filter(Boolean).join(', ');
}
// two or more empty days in a row are one line, so the days with something stay close together; today keeps its own heading and mark
function runsOf(days, today) {
  const out = [];
  for (const z of days) {
    const last = out[out.length - 1];
    if (last && isEmpty(z) && z.d !== today && isEmpty(last[0]) && last[0].d !== today) last.push(z); else out.push([z]);
  }
  return out;
}
function weekListHtml(m, H, ctx) {
  const st = entryState(), before = m.wk === m.thisMon ? m.days.filter(z => z.d < m.today) : [], after = m.days.filter(z => !before.includes(z));
  const said = holds(before), wd = d => fmtDay(d, { weekday: 'long' });
  const day = (run, past) => {
    const z = run[0], id = `calD-${z.d}`, open = `<section class="cal-pday" data-day="${z.d}" data-days="${run.map(x => x.d).join(' ')}" aria-labelledby="${id}">`;
    if (run.length > 1) return `${open}<h2 class="cal-pdh cal-run" id="${id}" tabindex="-1">${esc(`${wd(z.d)} to ${wd(run[run.length - 1].d)}: nothing${past ? '' : ' yet'}`)}</h2></section>`;
    return `${open}<h2 class="cal-pdh" id="${id}" tabindex="-1">${esc(longDay(z.d))}${z.d === m.today ? '<span class="cal-tday">Today</span>' : ''}</h2>`
      + `${isEmpty(z) ? '<p class="cal-none">Nothing on this day.</p>' : dayList(z, H, ctx, { monitor: m.who.kind === 'mine' })}</section>`;
  };
  const days = (list, past) => runsOf(list, m.today).map(r => day(r, past)).join('');
  // earlier days with nothing in them have no line to open; they are drawn only when a jump asks for one of them. On a weekend, when
  // no day is left from today on, the earlier days are the week, so they start open
  const fold = said ? `<details class="cal-earlier"${(st.open ?? !after.length) ? ' open' : ''}><summary><span>Earlier this week · ${esc(said)}</span>${ic('chevron-down', 'chev')}</summary>${days(before, true)}</details>`
    : before.some(z => z.d === st.d) ? days(before, true) : '';
  return `<div class="cal-plist">${fold}${days(after, m.wk < m.thisMon)}</div>`;
}
const sectionOf = (root, d) => root.querySelector(`.cal-plist [data-days~="${CSS.escape(d)}"]`);
// room under the last day, only after a jump: without it the page cannot bring a late day's heading to the top of the screen
function padLast(root, px) { const last = [...root.querySelectorAll('.cal-plist .cal-pday')].pop(); if (last) last.style.minHeight = px ? `${px}px` : ''; }
function goDay(root, d, smooth) {
  const sec = sectionOf(root, d); if (!sec) return;
  const st = entryState(), fold = sec.closest('details'); if (fold) fold.open = true;
  const h = sec.querySelector('h2'), last = [...root.querySelectorAll('.cal-plist .cal-pday')].pop(), gap = parseFloat(getComputedStyle(h).scrollMarginTop) || 0;
  st.pad = 0; padLast(root, 0);
  for (let i = 0; i < 3; i++) {   // more than once: a page shorter than the screen does not grow until the room passes the screen's foot
    const short = Math.ceil(h.getBoundingClientRect().top + scrollY - gap - (document.documentElement.scrollHeight - innerHeight));
    if (short <= 0) break;
    st.pad = Math.ceil(last.getBoundingClientRect().height + short); padLast(root, st.pad);
  }
  h.scrollIntoView({ block: 'start', behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
  h.focus({ preventScroll: true });
  // a tap's focus draws no ring, so the heading jumped to is tinted for a moment (calendar.css; not under reduced motion)
  h.classList.remove('cal-jumped'); void h.offsetWidth; h.classList.add('cal-jumped');
}
function bindWeekList(root, ctx) {
  if (!root.querySelector('.cal-plist')) return;
  const st = entryState();
  padLast(root, st.pad);   // before the frame puts the scroll back (the minute's redraw, Back)
  root.querySelector('.cal-earlier')?.addEventListener('toggle', e => { st.open = e.target.open; });
  root.querySelectorAll('.cal-strip a[data-jump]').forEach(a => a.addEventListener('click', e => {
    if (!plainClick(e)) return; e.preventDefault(); st.d = a.dataset.jump;   // no new address: Back still leaves the Calendar
    if (!sectionOf(root, st.d)) ctx.refresh();   // an empty earlier day: drawn now that it is asked for
    goDay(root, st.d, true);
  }));
  // ?d= lands on its day, once: the frame sets the scroll after this runs, and a place it has restored (Back) is left alone
  const dq = new URLSearchParams(location.hash.split('?')[1] || '').get('d');
  if (!st.landed) requestAnimationFrame(() => {
    if (st.landed || !root.querySelector('.cal-plist')) return; st.landed = true;
    if (scrollY !== 0 || !root.querySelector(`.cal-strip a[data-jump="${CSS.escape(dq || '')}"]`)) return;
    st.d = dq; if (!sectionOf(root, dq)) ctx.refresh();
    goDay(root, dq, false);
  });
}

function phoneHtml(m, H, ctx, dq) {
  const list = on('week-list');
  const days = m.days, d = days.some(x => x.d === dq) ? dq : days.some(x => x.d === m.today) ? m.today : (days.find(hasItems) || days[0]).d;
  const x = days.find(z => z.d === d);
  const dots = z => { const k = Math.min(4, z.letters.length + z.sits.length + z.dls.length + (list ? z.asks.length : 0)); return `<span class="cal-dots" aria-hidden="true">${'<i></i>'.repeat(k)}</span>`; };
  const says = z => [z.letters.length ? `${n(z.letters.length, 'testimony', 'testimonies')} due` : '', z.sits.length ? n(z.sits.length, 'hearing', 'hearings') : '', z.dls.length ? n(z.dls.length, 'deadline', 'deadlines') : '', list && z.asks.length ? `${n(z.asks.length, 'ask', 'asks')} for a hearing` : ''].filter(Boolean).join(', ') || 'nothing';
  const strip = `<nav class="cal-strip" aria-label="Days of the week">${days.map(z => `<a href="${esc(H.week(m.wk, { d: z.d }))}" ${list ? `data-jump="${z.d}"` : 'data-replace'}${list ? (z.d === m.today ? ' aria-current="date"' : '') : z.d === d ? ' aria-current="true"' : ''}${z.d === m.today ? ' class="is-today"' : ''}>`
    + `<span class="cal-sw">${esc(fmtDay(z.d, { weekday: 'short' }))}</span><span class="cal-sd">${esc(fmtDay(z.d, { day: 'numeric' }))}</span>${dots(z)}<span class="vh">, ${esc(fmtDay(z.d, { month: 'long' }))}${z.d === m.today ? ', today' : ''}: ${esc(says(z))}</span></a>`).join('')}</nav>`;
  if (list) return `${strip}${weekListHtml(m, H, ctx)}`;
  return `${strip}<section class="cal-pday" aria-labelledby="calDayH"><h2 class="cal-pdh" id="calDayH">${esc(longDay(d))}${d === m.today ? '<span class="cal-tday">Today</span>' : ''}</h2>${dayList(x, H, ctx)}</section>`;
}

// ---------------------------------------------------------------------------------- the folded week: one day, and the picked page beside it
function foldHtml(m, H, ctx, day, pick, pageHtml) {
  const near = k => { try { return weekModel(ctx, m.who, addDays(m.wk, 7 * k)); } catch (e) { console.error(e); return null; } };
  const i = m.days.findIndex(z => z.d === day), x = m.days[i] || { d: day, dls: [], asks: [], letters: [], sits: [] };
  // the earlier and later day that hold something, across into the week before or after when this week has none
  let prev = (i < 0 ? m.days.filter(z => z.d < day) : m.days.slice(0, i)).reverse().find(hasItems) || null;
  let next = (i < 0 ? m.days.filter(z => z.d > day) : m.days.slice(i + 1)).find(hasItems) || null;
  if (!prev) { const pm = near(-1); prev = (pm && pm.days.slice().reverse().find(hasItems)) || null; }
  if (!next) { const nm = near(1); next = (nm && nm.days.find(hasItems)) || null; }
  // a day in this week is named by its weekday ("Wed"); one across in the week before or after by its weekday and date ("Thu, Mar 12"),
  // so "Thu" never means last week and both links read alike
  const stepWord = d => fmtDay(d, d < m.wk || d > addDays(m.wk, 6) ? { weekday: 'short', month: 'short', day: 'numeric' } : { weekday: 'short' });
  const arrow = (z, label, icon) => z
    ? `<a class="cal-step" href="${esc(firstHref(z, H))}" data-replace aria-label="${esc(`${label}, ${longDay(z.d)}`)}">${icon === 'chevron-left' ? ic(icon) : ''}<span>${esc(stepWord(z.d))}</span>${icon === 'chevron-right' ? ic(icon) : ''}</a>`
    : `<span class="cal-step off" aria-hidden="true">${ic(icon)}</span>`;
  const t = day === m.today;
  // the foundation's split: the day's list on the left (sticky), the picked page beside it in the pane (its own size container)
  return `<div class="split picked cal cal-fold"><aside class="split-list cal-side" aria-label="${esc(longDay(day))}"><div class="cal-side-in">`
    + `<div class="cal-sn">${arrow(prev, 'Earlier day', 'chevron-left')}<h2 class="cal-sh">${esc(fmtDay(day, { weekday: 'short', month: 'short', day: 'numeric' }))}${t ? '<span class="cal-tday">Today</span>' : ''}</h2>${arrow(next, 'Later day', 'chevron-right')}</div>`
    + `<p class="cal-whole">${btn({ label: 'Whole week', kind: 'link', href: H.week(m.wk), icon: 'calendar-days', attrs: 'data-week' })}</p>`
    + `<div class="cal-dlist">${dayList(x, H, ctx, { pick, replace: true })}</div></div></aside>`
    + `<section class="split-pane cal-main"><div class="wrap reading cal-pane">${pageHtml}</div></section></div>`;
}

// ---------------------------------------------------------------------------------- the page
/** page(route, ctx): #/calendar, #/calendar/hearing|due|deadline/<id>, #/hearing/<id>. Null for anything else (the frame's "We could not find that page."). */
export function page(route, ctx) {
  const bind = root => bindCal(root, ctx);
  // #/hearing/<id> (a session page's or a bill page's link) is the Calendar's hearing page itself: the day folded beside it on a
  // laptop, on its own on a phone. Its picks inside the day take its place in Back's trail, so Back still leaves for where it came from
  const solo = route.name === 'hearing';
  if (solo && route.parts.length !== 1) return null;
  const who = whoFrom(route.q.get('who'), ctx), [kind, id] = solo ? ['hearing', route.parts[0]] : route.parts;
  if (!kind) {   // the week
    const wq = route.q.get('w'), m = weekModel(ctx, who, validDay(wq) ? mondayOf(wq) : ''), H = hrefsFor(who, m.thisMon);
    const body = ctx.phone ? phoneHtml(m, H, ctx, route.q.get('d')) : gridHtml(m, H, ctx);
    return { title: m.wk === m.thisMon ? 'Calendar' : `Calendar · week of ${fmtDay(m.wk, { month: 'long', day: 'numeric' })}`, name: 'Calendar',
      html: `<div class="wrap cal cal-week${ctx.phone ? ' is-phone' : ''}">${headHtml(m, H, ctx, { phone: ctx.phone })}${body}</div>`, bind };
  }
  if (!solo && route.parts.length !== 2) return null;
  let day, wk, pick, html, title, name;
  if (kind === 'hearing') {
    const hm = hearingModel(ctx, who, id); if (!hm) return null;
    day = ymd(hm.sit.t); wk = mondayOf(day); pick = { sit: hm.sit.key || null };
    html = hearingHtml(ctx, hm, who); title = `${cmteText(hm.h.committee)} hearing`; name = 'the hearing';
  } else if (kind === 'due') {
    const dm = dueModel(ctx, who, id); if (!dm) return null;
    const H0 = hrefsFor(who, '');
    day = dm.L.day; wk = dm.wk; pick = { due: dm.L.key };
    html = dueHtml(ctx, dm, who, { hearingHref: H0.hearing(dm.hm.sit), dueHref: H0.due }); title = `Testimony · ${nameWords(dm.L.b)} · ${billNo(dm.L.b)}`; name = 'the testimony';
  } else if (kind === 'deadline') {
    const dm = deadlineModel(ctx, who, id); if (!dm) return null;
    day = dm.row.date; wk = dm.wk; pick = { dl: dm.row.key };
    html = deadlineHtml(ctx, dm, who); title = dm.row.label; name = 'the deadline';
  } else return null;
  if (ctx.phone) return { title, name, html: `<div class="wrap reading cal cal-solo">${html}</div>`, bind };
  const m = weekModel(ctx, who, wk), H = hrefsFor(who, m.thisMon);
  return { title, name, html: foldHtml(m, H, ctx, day, pick, html), bind };
}

// ---------------------------------------------------------------------------------- what the page does
const plainClick = e => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
function bindCal(root, ctx) {
  bindPages(root, ctx);
  // a pick inside the folded day, a day arrow, the phone's day strip: each takes this page's place in Back's trail, so Back and the X leave the Calendar's item
  root.querySelectorAll('a[data-replace]').forEach(a => a.addEventListener('click', e => { if (!plainClick(e)) return; e.preventDefault(); ctx.go(a.getAttribute('href'), { replace: true }); }));
  // Whole week: back to the week the person came from (with its scroll), else that week in this page's place
  root.querySelectorAll('[data-week]').forEach(a => a.addEventListener('click', e => {
    if (!plainClick(e)) return; e.preventDefault();
    const h = a.getAttribute('href'); if (ctx.backHref() === h) ctx.back(); else ctx.go(h, { replace: true });
  }));
  // the folded day keeps the picked row in sight
  const side = root.querySelector('.cal-side'), cur = side && side.querySelector('.is-cur');
  if (cur && side.scrollHeight > side.clientHeight) { const r = cur.getBoundingClientRect(), s = side.getBoundingClientRect(); if (r.bottom > s.bottom || r.top < s.top) side.scrollTop += r.top - s.top - 80; }
  // the teammate list closes after a pick
  root.querySelectorAll('details.cal-mate a').forEach(a => a.addEventListener('click', () => { a.closest('details').open = false; }));
  if (on('week-list')) bindWeekList(root, ctx);
  wireOnce();
}
// Once for the module: Escape and a click outside close an open teammate list (the frame leaves Escape to a page while a details.pop is open).
// Escape also closes the hearing page's "Add a teammate" fold, before it would leave the page; a click outside leaves that one open, as
// staff7's does, since it stays open while names are picked.
let wired = false;
function wireOnce() {
  if (wired) return; wired = true;
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const d = document.querySelector('details.cal-mate[open], details.cal-add[open]'); if (!d) return;
    e.preventDefault(); d.open = false; d.querySelector('summary')?.focus({ preventScroll: true });
  });
  document.addEventListener('pointerdown', e => { const d = document.querySelector('details.cal-mate[open]'); if (d && !d.contains(e.target)) d.open = false; });
}
