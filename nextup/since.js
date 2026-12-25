// What happened to your bills since your last visit (R-438, Nate's yes 25 Dec 2026). Only what the Capitol and the team wrote down; nothing is summed up or explained.
import { soon } from './soon.js';
import { DEMO, S, DB } from '../staff6/data.js';
import * as M from './m.js';
import * as time from './time.js';
import * as F from './fetched.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { happened } from './happened.js';
import { outcome } from './road.js';

const { esc, does, line } = K, AWAY = 3 * 36e5, MOST = 7 * 864e5, WEEKDAY = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };

// ---------- the visit ----------
// Kept on this device, one for each person: when the lines begin (from), when the page was last in use (seen), the hearings of their bills that were on the calendar
// then (known) and at the visit before (base). A hearing that is called off has no time of its own in the data: that it was on the calendar at your last visit is how it is told.
// And what has been told, because the Capitol's lines carry only a date: this visit's list (shown) and earlier visits' (told), each as { bill|head|what: [its day, the stop] }.
const box = () => DEMO ? sessionStorage : localStorage, key = () => `nextup:since:${M.meId()}`;
const read = () => { try { return JSON.parse(box().getItem(key()) || 'null') || {}; } catch { return {}; } };
const write = v => { try { box().setItem(key(), JSON.stringify(v)); } catch { /* a full or blocked store: kept for this visit only */ } };
const cares = n => { const b = M.bill(n); return !!b && M.yoursBill(b); };
const rowOf = (h, n) => h.rows.find(r => r.bill_id === M.bill(n).raw.id) || h.rows[0], mark = h => `${h.code}|${h.rows[0].scheduled_at}`;
const onCalendar = () => M.hearings().filter(h => h.bills.some(cares)).map(mark);
const now = () => DEMO ? time.toMs(M.now()) : Date.now(), inView = () => document.visibilityState === 'visible';
// Older than the lines ever reach back: it cannot come up again, so it need not be kept.
const recent = (told, keep = () => true) => Object.fromEntries(Object.entries(told).filter(([, [day, stop]]) => day >= time.toMs((M.dayOf(M.now()) - 7) * 24) && keep(stop)));
function visit() {
  const v = read(), week = window.HIPHI_WEEK;
  if (week) {        // the practice weeks: since the stop before this one. Going back a stop, what was told there or later has not been told yet.
    if (v.stop !== week.stop) { const told = recent({ ...v.told, ...v.shown }, s => s < week.stop); Object.assign(v, { stop: week.stop, told, shown: {}, base: week.stop ? v.hist?.[week.stop - 1] ?? v.known : [], read: false }); }
    v.from = week.stop ? week.stops[week.stop - 1] : time.toMs((M.dayOf(M.now()) - 1) * 24);
  } else if (DEMO) v.from = time.toMs(time.dayT('2026-03-13', 15));      // the practice day never changes: since Friday at 3
  else if (v.seen && Date.now() - v.seen >= AWAY) { Object.assign(v, { from: v.seen, base: v.known, told: recent({ ...v.told, ...v.shown }), shown: {}, read: false }); if (inView()) F.forgetAll('week:-7:1:'); }      // the Capitol's lines are read again
  if (inView()) { v.seen = Date.now(); if (M.bills().length) { v.known = onCalendar(); if (week) v.hist = { ...v.hist, [week.stop]: v.known }; } }
  write(v); return v;
}

// ---------- what happened ----------
// rank: what matters most comes first. 0 stopped, 1 called off or moved, 2 a chair said no, 3 passed, 4 newly posted or promised.
const rankOf = e => /^(stopped|hold|veto)$/.test(e.kind) ? 0 : e.kind === 'answer' ? (e.head === 'Said no' ? 2 : 4) : 3;
// The practice day's sample news (sample) is the same at every look. Otherwise: everything of the last seven days that has not been told, so a result that comes in
// late, on a day already past, is still told once. The first look marks what was there before it as known, and tells none of that.
function since() {
  const v = visit(), sample = DEMO && !window.HIPHI_WEEK; if (!v.from && v.based) return null;
  const from = v.from ? time.toT(Math.max(v.from, now() - MOST)) : M.now(), first = sample ? Math.max(-7, M.dayOf(from)) : -7;
  const x = happened(cares, first, 1); if (x.state === 'wait') return null;
  const list = x.list.filter(e => !e.mate).map(e => ({ day: M.dayOf(e.at), bill: e.bill, rank: rankOf(e), head: e.head, what: e.what || '' }));
  const put = (day, bill, rank, head, what, short) => list.push({ day, bill, rank, head, what, short });
  const when = h => `${M.date(h.at)}, ${M.time(h.at)}`, base = new Set(v.base || []);
  M.state().hearings.forEach(h => h.bills.filter(cares).forEach(n => {
    const r = rowOf(h, n), posted = r.notice_posted_at ? time.toT(r.notice_posted_at) : null;
    if (h.cancelled) { if (base.has(mark(h))) put(null, n, 1, 'Hearing called off', `It was set for ${when(h)}`); return; }
    if (h.at <= M.now()) {        // a result that its hearing carries: the Capitol's line for it is left out above, so it is said here
      const o = M.dayOf(h.at) >= first && outcome(h, n); if (!o) return; const held = o.startsWith('Put on hold');
      put(M.dayOf(h.at), n, held ? 0 : 3, held ? 'On hold' : 'Passed', `${M.stopName(h.by)}${o.replace(/^(Put on hold|Passed with changes|Passed)/, '')}${o.includes('with changes') ? ', with changes' : ''}`);
    } else if (posted != null && (sample ? posted >= from && !base.has(mark(h)) : M.dayOf(posted) >= first)) put(M.dayOf(posted), n, h.was ? 1 : 4, h.was ? 'Hearing moved' : 'Hearing posted', `${h.was ? 'Now ' : ''}${when(h)}, ${M.roomSay(h)}`, `${h.was ? 'Hearing moved to' : 'Hearing'} ${M.date(h.at).replace(/ /g, '\u00a0')}`);
  }));
  const seen = new Set(), k = e => `${e.bill}|${e.head}|${e.what}`;
  let out = list.filter(e => !seen.has(k(e)) && seen.add(k(e))).sort((a, b) => a.rank - b.rank || (b.day ?? 0) - (a.day ?? 0));
  if (!sample) {
    const kept = e => [time.toMs((e.day ?? 0) * 24), window.HIPHI_WEEK?.stop ?? 0], old = e => e.day != null && (!v.from || e.day < M.dayOf(from));
    if (!v.based && x.state === '' && M.bills().length) { v.based = true; v.told = { ...v.told, ...Object.fromEntries(out.filter(old).map(e => [k(e), [kept(e)[0], -1]])) }; }
    out = out.filter(e => !v.told?.[k(e)] && (v.based || !old(e)));
    if (v.from && inView()) out.forEach(e => { v.shown = { ...v.shown, [k(e)]: v.shown?.[k(e)] || kept(e) }; });      // in the list, or only in the count: it has been told
    write(v);
  }
  if (!v.from) return null;
  const d = M.dayOf(from), word = d >= 0 ? `Since ${from - d * 24 < 12 ? 'this morning' : 'earlier today'}` : d === -1 ? 'Since yesterday' : d >= -6 ? `Since ${WEEKDAY[M.date(from).slice(0, 3)]}` : `Since ${M.date(from)}`;
  return { list: out, word, read: !!v.read, state: x.state };
}
// ---------- on Next Up ----------
// News, not work: quiet type, no filled block, no count in red. In the margin three lines; where there is no room, and on the phone, one.
export const sinceBox = () => {
  const x = soon.since && since(); if (!x || !x.list.length) return '';
  requestAnimationFrame(fitWord);
  const [top, ...rest] = x.list;      // the one line names what matters most
  return `<section class="sn${x.read ? ' sn-read' : ''}" aria-label="${esc(x.word)}, your bills"><h2>${esc(x.word)}</h2><ul>${x.list.slice(0, 3).map(e => `<li><button type="button" class="sn-line" ${does('leaf', 'bill', e.bill)}><b>${esc(e.short || e.head)}</b> <span>${esc(M.bill(e.bill).name)}</span> <span class="sn-num">${esc(e.bill)}</span></button></li>`).join('')}</ul>${x.list.length > 3 ? `<button type="button" class="sn-all" ${does('sinceall')}>All ${x.list.length}<span class="sr"> ${esc(x.word.replace(/^S/, 's'))}</span></button>` : ''}<button type="button" class="sn-one" ${does('sinceall')}><span>${esc(`${top.head}: ${top.bill}${rest.length ? `, and ${rest.length} more` : ''}`)}</span> <span class="sn-when">${esc(x.word.replace(/^S/, 's'))}</span></button></section>`;
};
// "since yesterday" stays only where it fits on the same line; otherwise the panel's title says it.
function fitWord() { document.querySelectorAll('.sn-when').forEach(w => { w.hidden = false; const a = w.previousElementSibling; if (w.getClientRects().length && (w.offsetTop > a.offsetTop + 4 || a.getClientRects().length > 1)) w.hidden = true; }); }
addEventListener('resize', () => requestAnimationFrame(fitWord));
/** the margin has no room, or a teammate's late testimony stands there: one line */
export function fitSince(side) {
  const b = side.querySelector('.nx-since'), foot = side.querySelector('.foot'); if (!b || !b.firstElementChild) return;
  b.classList.remove('sn-tight');
  if (side.querySelector('.nx-loud').children.length || foot.getBoundingClientRect().top - b.getBoundingClientRect().bottom < 12 || foot.getBoundingClientRect().bottom > side.getBoundingClientRect().bottom + 12) b.classList.add('sn-tight');
  fitWord();
}

// ---------- the whole list, day by day ----------
if (soon.since) {
  APP.places.since = () => {
    const x = since(); if (!x || !x.list.length) return { title: 'Nothing new', tone: 'none', sub: 'Nothing has happened to your bills since your last visit.', html: '' };
    const days = [...new Set(x.list.map(e => e.day))].sort((a, b) => (b ?? 1) - (a ?? 1)), head = d => d == null ? 'Called off' : d === 0 ? 'Today' : d === -1 ? 'Yesterday' : M.date(d * 24);
    return { title: esc(x.word), tone: 'none', sub: `${x.list.length} ${x.list.length === 1 ? 'thing' : 'things'} on your bills`,
      html: `${x.state === 'fail' ? '<p class="sn-unread">Some of what the Capitol did could not be read just now.</p>' : ''}${days.map(d => `<h2 class="p-h">${head(d)}</h2><div class="sn-list">${x.list.filter(e => e.day === d).map(e => `<button type="button" class="sn-row" ${does('leaf', 'bill', e.bill)}><b>${esc(e.head)}</b><span class="sn-name">${K.named(e.bill)}</span>${e.what ? `<span class="sn-what">${esc(e.what)}</span>` : ''}${line('next', 24)}</button>`).join('')}</div>`).join('')}` };
  };
  APP.verbs.sinceall = () => { const v = visit(); v.read = true; write(v); APP.leaf('since'); APP.redraw(); };
  // A page left open over night begins a new visit when somebody comes back to it.
  const touch = () => { if (!M.meId()) return; const was = read().from; visit(); if (read().from !== was && !DEMO) APP.redraw(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') touch(); else { const v = read(); if (v.seen) write({ ...v, seen: Date.now() }); } });
  setInterval(() => { if (document.visibilityState === 'visible' && document.documentElement.dataset.ready === '1') touch(); }, 60e3);
}
