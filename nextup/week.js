// Week: five equal days, morning above afternoon. Everything is a short card that says the time first, then the bill, then what happens.
//   filled with coral, or green when done   yours, to do by then ("By noon")
//   white with a gold edge   a teammate's, to do by then
//   white with a blue edge, and the Capitol drawn on it   a hearing, at that time, in that room; or the Capitol's own deadline
// So the only things with a full colour are the ones that are yours. There is one card, one size; a long week scrolls, with the day names staying put.
// On a phone it is one day under another, today first; the days already gone come after.
import * as M from './m.js';
import * as time from './time.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';

const { esc, does } = K, BIG = 60, EACH = 8;          // a week of more than BIG cards shows the first EACH of each half day, until asked for all
let scope = 'mine', w = 0, tops = {}, last = '', who = null, held = null;
const all = new Set();

// ---------- words ----------
const FOR = { file: 'to file', late: 'to file', check: 'to say if it was filed', fix: 'to fix', write: 'to finish', approve: 'to approve', second: 'for a second look', ask: 'to ask for a hearing', vote: 'to ask for a vote', position: 'to choose our position', assign: 'to choose who writes it' };
const hour = t => t - M.dayOf(t) * 24, up = s => s[0].toUpperCase() + s.slice(1);
const clock = t => M.dayOnly(t) ? 'end of day' : M.time(t), by = (t, late) => `<span class="wk-time"><span class="wk-by">${late ? 'Until' : 'By'}</span> ${clock(t)}</span>`;
const whole = s => esc(s).replace(/e-cigarettes?/gi, x => `<span class="nb">${x}</span>`);      // never broken at its hyphen
const bill = n => `<span class="wk-bill"><b>${whole(M.bill(n).name)}</b>, ${K.num(n, 1)}</span>`;
const span = d => `${d[0].n}${d[0].month === d[4].month ? '' : ' ' + d[0].month} to ${d[4].n} ${d[4].month}`;
const CAPITOL = '<svg class="wk-cap" viewBox="0 0 28 28" aria-hidden="true"><path d="M14 2.500 25.500 9v2.500h-23V9zM5 13.500h3.500v8H5zM12.250 13.500h3.500v8h-3.500zM19.500 13.500H23v8h-3.500zM2.500 23.500h23V26h-23z" fill="currentColor"/></svg>';
const isWeekend = () => time.monday() > 0;                                                       // the page already shows the Monday to come
// The last week there is anything to page to: the session's last deadline or the furthest hearing posted.
const lastWeek = () => { const s = M.state(), end = Math.max(0, ...s.gates.map(g => g.last), ...s.hearings.map(h => h.at)); return Math.max(0, Math.min(40, Math.floor((M.dayOf(end) - time.monday()) / 7))); };

// A date in the session's own calendar, said in plain words. It joins the cards of its day when there are any.
const follow = e => !(e.follow || []).length ? '' : `<span class="wk-what">You follow ${e.follow.length === e.bills.length ? 'it' : e.follow.map(n => K.num(n, 1)).join(' and ')}</span>`;
const word = d => { const g = M.allGates().find(x => x.name === d.event); return g && g.rule ? up(g.rule) : ''; };
const dated = d => `<button type="button" class="wk-card wk-hear" ${does('leaf', 'help', d.event)}><span class="wk-top">${by(17)}${CAPITOL}</span> <span class="wk-bill"><b>${esc(d.event)} deadline</b></span> <span class="wk-what">${esc(word(d))}</span></button>`;
// Where it was before: the day and time, the whole date when that was another week, and the old room when that changed too.
const moved = h => { if (!h.was) return ''; const was = h.was, near = Math.abs(M.dayOf(was.at) - M.dayOf(h.at)) < 5 && M.dayOf(was.at) !== M.dayOf(h.at), same = M.dayOf(was.at) === M.dayOf(h.at), day = same ? '' : near ? M.date(was.at).split(' ')[0] + ' ' : M.date(was.at) + ', '; return ` <span class="wk-what wk-moved"><b>Moved</b> from ${esc(day)}${clock(was.at)}${was.room && was.room !== h.room ? `, ${esc(M.roomSay(was))}` : ''}</span>`; };
function card(e) {
  // Cancelled: it stays where it was, struck through, so nobody drives there and nobody wonders where it went.
  if (e.type === 'cancelled') return `<button type="button" class="wk-card wk-hear wk-off" ${does('leaf', 'hearing', e.hearing.id)}><span class="wk-top"><s class="wk-time">${up(clock(e.at))}</s></span> ${e.bills.map(bill).join(' ')} <span class="wk-what">Hearing cancelled</span>${follow(e)}</button>`;
  if (e.type === 'hearing') return `<button type="button" class="wk-card wk-hear" ${does('leaf', 'hearing', e.hearing.id)}><span class="wk-top"><span class="wk-time">${up(clock(e.at))}</span>${CAPITOL}</span>${moved(e.hearing)} ${e.bills.map(bill).join(' ')} <span class="wk-what">Hearing, <span class="nb">${esc(M.roomSay(e.hearing))}</span></span>${follow(e)}</button>`;
  if (e.type === 'capitol') return `<button type="button" class="wk-card wk-hear" ${does('leaf', 'bill', e.bill)}><span class="wk-top">${by(e.at)}${CAPITOL}</span> ${bill(e.bill)} <span class="wk-what">${M.asking(e.job) ? `Stops unless it gets a ${e.job.kind === 'vote' ? 'vote' : 'hearing'}${e.asked ? '. Asked, no answer yet' : ''}` : 'Capitol deadline'}</span>${e.follow ? '<span class="wk-what">You follow it</span>' : ''}</button>`;
  const j = e.job, own = M.has(j), what = j.done ? (own ? j.done : `${M.who(j) || 'No lead'}, ${String(j.done).toLowerCase()}`) : own ? M.kind(j).title : `${M.holder(j) || 'No lead'}, ${FOR[j.kind]}`;
  return `<button type="button" class="wk-card ev ${e.tone}" data-bills="${esc(e.bill)}" ${own && !j.done && !j.soon ? does('job', j.id) : does('leaf', 'bill', e.bill)}><span class="wk-top">${by(e.at, j.kind === 'late' || j.late)}${j.done ? K.tick(26) : ''}</span> ${bill(e.bill)} <span class="wk-what">${esc(what)}${e.then ? `. The hearing starts then, <span class="nb">${esc(M.roomSay(e.then))}</span>` : ''}</span></button>`;
}

// A job that runs out as its own hearing begins is one card, not two.
function joined(list) {
  list.filter(e => e.type === 'job').forEach(e => { const h = list.find(x => x.type === 'hearing' && x.at === e.at && x.bills.includes(e.bill)); if (h) { e.then = h.hearing; h.bills = h.bills.filter(n => n !== e.bill); } });
  return list.filter(e => e.type !== 'hearing' || e.bills.length);
}

// ---------- the week ----------
// A deadline at noon closes the morning; a hearing at noon opens the afternoon.
const early = e => hour(e.at) < 12 || (hour(e.at) === 12 && e.type !== 'hearing');
function days(list, ds) {
  const phone = APP.phone.matches, cut = list.length > BIG && !all.has(spot());
  const cell = (d, i, first) => { const l = list.filter(e => e.day === i && early(e) === first), shown = cut ? l.slice(0, EACH) : l, more = l.length - shown.length;
    return `<div class="wk-cell ${first ? 'am' : 'pm'}" style="--d:${i + 2}">${shown.map(card).join('')}${more ? `<button type="button" class="wk-more" ${does('weekall', `${i}${first}`)}>Show all ${list.length} <span class="nb">(${more} more here)</span></button>` : ''}${!first && d.event ? dated(d) : ''}</div>`; };
  const one = (d, i) => `<section class="wk-day" aria-labelledby="wd${i}"><div class="wk-head${d.today ? ' on' : ''}" style="--d:${i + 2}"><h2 id="wd${i}">${d.name} ${d.n}</h2>${d.today && phone ? '<span class="wk-tag">Today</span>' : ''}${d.off ? '<span class="wk-tag">Holiday</span>' : ''}${d.event && !list.length ? ` <button type="button" class="wk-event" ${does('leaf', 'help')}>${esc(d.event)} deadline</button>` : ''}</div>${list.length ? cell(d, i, true) + cell(d, i, false) + (phone && !d.event && !list.some(e => e.day === i) ? '<p class="wk-empty">Nothing on this day.</p>' : '') : ''}</section>`;
  if (!phone) return ds.map(one).join('');
  // Today first. What has gone by stays within reach, under its own heading.
  const from = Math.max(0, ds.findIndex(d => d.today)), gone = ds.map((d, i) => i).filter(i => i < from && (list.some(e => e.day === i) || ds[i].event));
  return ds.map((d, i) => i >= from ? one(d, i) : '').join('') + (gone.length ? `<h2 class="wk-before">Earlier this week</h2>${gone.map(i => one(ds[i], i)).join('')}` : '');
}
function nothing() {
  const end = lastWeek(), season = M.season(), dated = M.weekDays(w).some(d => d.event), others = scope === 'mine' && M.week('all', w).length;
  let k = w + 1; while (k <= end && !M.week(scope, k).length) k++;
  const e = k <= end && M.week(scope, k)[0], quiet = !M.hearings().length;
  // Out of session, or nothing posted at all: said in one plain line. The opening day is said only when the calendar has it.
  const out = season.over && quiet && !e && !others;
  const title = out ? 'No hearings on the calendar.' : w ? 'Nothing due yet' : scope === 'mine' ? 'Nothing of yours this week' : 'Nothing on the calendar this week';
  const say = out ? (season.opens ? `The session opens ${esc(M.date(season.opens))}.` : 'The session is over.') : quiet && !e && !dated ? 'No hearings are posted yet. They are usually posted a few days ahead.' : '';
  const go = [w && !out ? `<button type="button" class="btn second small" ${does('go', 'ahead')}>See what is ahead</button>` : '', e ? `<button type="button" class="btn second small" ${does('weekto', k)}>Next is ${esc(M.date(e.at))}</button>` : '', others ? `<button type="button" class="btn second small" ${does('weekof', 'all')}>See everyone’s week</button>` : ''].join('');
  return `<div class="wk-none"><h1 class="d">${title}</h1>${say ? `<p>${say}</p>` : ''}${go ? `<div>${go}</div>` : ''}</div>`;
}

// ---------- drawing ----------
// After a redraw the control last used is the very same element, so closing the leaf or pressing Undo puts the person back on it.
function keep(box, was) {
  const els = [...box.querySelectorAll('[data-do]')], id = x => [x.dataset.do, x.dataset.a, x.dataset.b].join(), of = x => x.dataset.do === 'job' ? x.dataset.a : x.dataset.a === 'bill' ? x.dataset.b : null, twin = els.find(x => id(x) === id(was)) || els.find(x => of(x) && of(x) === of(was));
  if (!twin) return null; [...was.attributes].forEach(a => was.removeAttribute(a.name)); [...twin.attributes].forEach(a => was.setAttribute(a.name, a.value)); was.replaceChildren(...twin.childNodes); twin.replaceWith(was); return was;
}
let undoing = false; document.addEventListener('focusin', ev => { undoing = !!ev.target.closest('#undo'); });   // Undo hides itself, and focus would be left nowhere
const spot = () => scope + w;
function frame(el) {
  el.innerHTML = `<div class="foot pick" role="group" aria-label="Whose week"><button type="button" ${does('weekof', 'mine')}>Yours</button><button type="button" ${does('weekof', 'all')}>Everyone</button></div>
    <div class="wk-go" role="group" aria-label="Which week"><button type="button" class="wk-back wk-dates" ${does('leaf', 'help')}>Session dates</button><button type="button" class="wk-back wk-now" ${does('weekto', 0)}>Back to this week</button><button type="button" class="wk-arrow" ${does('weekto', '-')} aria-label="The week before">${K.line('back', 28)}</button><b class="wk-span"></b><button type="button" class="wk-arrow" ${does('weekto', '+')} aria-label="The week after">${K.line('next', 28)}</button></div><div class="wk"></div>`;
  const wk = el.querySelector('.wk'); last = '';
  wk.addEventListener('scroll', () => { tops[spot()] = wk.scrollTop; edge(wk); }, { passive: true }); wk.addEventListener('focusin', ev => { held = ev.target.closest('[data-do]'); });
}
const edge = b => { b.classList.toggle('wk-less', b.scrollTop > 2); };
function draw(el) {
  const f = document.activeElement;
  if (who !== M.me()) { who = M.me(); scope = 'mine'; w = 0; tops = {}; held = null; all.clear(); }
  if (!el.querySelector('.wk')) frame(el);
  const end = lastWeek(); if (w > end) w = end;
  const wk = el.querySelector('.wk'), ds = M.weekDays(w), list = joined(M.week(scope, w)), [dates, back, before, after] = el.querySelectorAll('.wk-go button'), phone = APP.phone.matches;
  el.querySelectorAll('.pick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === scope));
  el.querySelector('.wk-span').textContent = (isWeekend() && !w ? (phone ? '' : 'Coming week, ') : '') + span(ds); back.hidden = before.hidden = !w; after.hidden = w >= end; dates.hidden = phone && !!w;
  if (!wk.clientWidth) return;
  const weekend = isWeekend() && !w ? '<p class="wk-note">It is the weekend. These are the days from Monday.</p>' : '';
  const html = `<div class="wk-in${list.length ? '' : ' wk-bare'}">${phone ? weekend : ''}<div class="wk-gap"></div>${ds[0].today ? '<div class="wk-ground"></div>' : ''}${list.length ? '<h2 class="wk-band am">Morning</h2><h2 class="wk-band pm">Afternoon</h2><div class="wk-rule"></div>' : ''}${days(list, ds)}${list.length ? '' : nothing()}</div>`;
  const key = html + [wk.clientWidth, wk.clientHeight, document.fonts && document.fonts.status]; if (key === last) return; last = key;
  const was = held && wk.contains(held) ? held : null, again = (was && f === was) || (undoing && !wk.contains(f)), y = tops[spot()] || 0;
  wk.innerHTML = html; const same = was && keep(wk, was);
  wk.scrollTop = y; edge(wk);
  if (again) (same || el.querySelector('[aria-pressed=true]')).focus({ preventScroll: true });
}
const page = () => document.querySelector('#v-week');
APP.verbs.weekof = v => { scope = v; APP.draw(); page().querySelector(`.pick [data-a=${v}]`).focus({ preventScroll: true }); };
APP.verbs.weekall = () => { all.add(spot()); APP.draw(); const c = page().querySelector('.wk-card'); if (c) c.focus({ preventScroll: true }); };
APP.verbs.weekto = v => {
  const was = w, to = v === '+' ? w + 1 : v === '-' ? w - 1 : +v; w = Math.max(0, Math.min(lastWeek(), to)); if (w === was) return; APP.draw();
  const el = page(), f = document.activeElement, n = M.week(scope, w).length; if (!f || f === document.body || !f.getClientRects().length) { const a = [...el.querySelectorAll('.wk-arrow')].filter(b => !b.hidden).pop(); if (a) a.focus({ preventScroll: true }); }
  APP.say(`${span(M.weekDays(w))}, ${n ? n + (n > 1 ? ' things' : ' thing') : 'nothing yet'}`);
  if (!APP.calm.matches) el.querySelectorAll('.wk-head, .wk-cell, .wk-none').forEach(x => x.animate([{ opacity: 0, transform: `translateX(${w > was ? 28 : -28}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: APP.EASE }));
};
APP.views.week = { draw };
