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
const box = () => DEMO ? sessionStorage : localStorage, key = () => `nextup:since:${M.meId()}`;
const read = () => { try { return JSON.parse(box().getItem(key()) || 'null') || {}; } catch { return {}; } };
const write = v => { try { box().setItem(key(), JSON.stringify(v)); } catch { /* a full or blocked store: kept for this visit only */ } };
const cares = n => { const b = M.bill(n); return !!b && M.yoursBill(b); };
const rowOf = (h, n) => h.rows.find(r => r.bill_id === M.bill(n).raw.id) || h.rows[0], mark = h => `${h.code}|${h.rows[0].scheduled_at}`;
const onCalendar = () => M.hearings().filter(h => h.bills.some(cares)).map(mark);
function visit() {
  const v = read(), now = Date.now(), week = window.HIPHI_WEEK;
  if (week) {        // the practice weeks: since the stop before this one
    if (v.stop !== week.stop) Object.assign(v, { stop: week.stop, base: v.known, read: false });
    v.from = week.stop ? week.stops[week.stop - 1] : time.toMs((M.dayOf(M.now()) - 1) * 24);
  } else if (DEMO) v.from = time.toMs(time.dayT('2026-03-13', 15));      // the practice day never changes: since Friday at 3
  else if (v.seen && now - v.seen >= AWAY) Object.assign(v, { from: v.seen, base: v.known, read: false });
  if (document.visibilityState === 'visible') { v.seen = now; if (M.bills().length) v.known = onCalendar(); }
  write(v); return v;
}

// ---------- what happened ----------
// rank: what matters most comes first. 0 stopped, 1 called off or moved, 2 a chair said no, 3 passed, 4 newly posted or promised.
const rankOf = e => /^(stopped|hold|veto)$/.test(e.kind) ? 0 : e.kind === 'answer' ? (e.head === 'Said no' ? 2 : 4) : 3;
function since() {
  const v = visit(); if (!v.from) return null;
  const now = DEMO ? time.toMs(M.now()) : Date.now(), from = time.toT(Math.max(v.from, now - MOST)), first = Math.max(-7, M.dayOf(from));
  const x = happened(cares, first, 1); if (x.state === 'wait') return null;
  const list = x.list.filter(e => !e.mate).map(e => ({ day: M.dayOf(e.at), bill: e.bill, rank: rankOf(e), head: e.head, what: e.what || '' }));
  const put = (day, bill, rank, head, what) => list.push({ day, bill, rank, head, what });
  const when = h => `${M.date(h.at)}, ${M.time(h.at)}`, base = new Set(v.base || []);
  M.state().hearings.forEach(h => h.bills.filter(cares).forEach(n => {
    const r = rowOf(h, n), posted = r.notice_posted_at ? time.toT(r.notice_posted_at) : null;
    if (h.cancelled) { if (base.has(mark(h))) put(null, n, 1, 'Hearing called off', `It was set for ${when(h)}`); return; }
    if (h.at <= M.now()) {        // a result that its hearing carries: the Capitol's line for it is left out above, so it is said here
      const o = M.dayOf(h.at) >= first && outcome(h, n); if (!o) return; const held = o.startsWith('Put on hold');
      put(M.dayOf(h.at), n, held ? 0 : 3, held ? 'On hold' : 'Passed', `${M.stopName(h.by)}${o.replace(/^(Put on hold|Passed with changes|Passed)/, '')}${o.includes('with changes') ? ', with changes' : ''}`);
    } else if (posted != null && posted >= from && !base.has(mark(h))) put(M.dayOf(posted), n, h.was ? 1 : 4, h.was ? 'Hearing moved' : 'Hearing posted', `${h.was ? 'Now ' : ''}${when(h)}, ${M.roomSay(h)}`);
  }));
  const seen = new Set(), out = list.filter(e => { const k = `${e.bill}|${e.head}|${e.what}`; return !seen.has(k) && seen.add(k); }).sort((a, b) => a.rank - b.rank || (b.day ?? 0) - (a.day ?? 0));
  const d = M.dayOf(from), word = d >= 0 ? `Since ${from - d * 24 < 12 ? 'this morning' : 'earlier today'}` : d === -1 ? 'Since yesterday' : d >= -6 ? `Since ${WEEKDAY[M.date(from).slice(0, 3)]}` : `Since ${M.date(from)}`;
  return { list: out, word, read: !!v.read, state: x.state };
}
const things = x => `${x.list.length} ${x.list.length === 1 ? 'thing' : 'things'} ${x.word.replace(/^S/, 's')}`;

// ---------- on Next Up ----------
// News, not work: quiet type, no filled block, no count in red. In the margin three lines; where there is no room, and on the phone, one.
export const sinceBox = () => {
  const x = soon.since && since(); if (!x || !x.list.length) return '';
  return `<section class="sn${x.read ? ' sn-read' : ''}" aria-label="${esc(x.word)}, your bills"><h2>${esc(x.word)}</h2><ul>${x.list.slice(0, 3).map(e => `<li><button type="button" class="sn-line" ${does('leaf', 'bill', e.bill)}><b>${esc(e.head)}</b> <span>${esc(M.bill(e.bill).name)}</span> <span class="sn-num">${esc(e.bill)}</span></button></li>`).join('')}</ul>${x.list.length > 1 ? `<button type="button" class="sn-all" ${does('sinceall')}>All ${x.list.length}<span class="sr"> ${esc(x.word.replace(/^S/, 's'))}</span></button>` : ''}<button type="button" class="sn-one" ${does('sinceall')}>${esc(things(x))}</button></section>`;
};
/** the margin has no room, or a teammate's late testimony stands there: one line */
export function fitSince(side) {
  const b = side.querySelector('.nx-since'), foot = side.querySelector('.foot'); if (!b || !b.firstElementChild) return;
  b.classList.remove('sn-tight');
  if (side.querySelector('.nx-loud').children.length || foot.getBoundingClientRect().top - b.getBoundingClientRect().bottom < 12 || foot.getBoundingClientRect().bottom > side.getBoundingClientRect().bottom + 12) b.classList.add('sn-tight');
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
