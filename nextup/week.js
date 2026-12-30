// Week: five equal days, morning above afternoon. Everything is a short card that says the time first, then the bill, then what happens.
//   filled with coral, or green when done   yours, to do by then ("By noon")
//   white with a gold edge   a teammate's, to do by then
//   plain gray           a date you put on an idea in My Plan: yours alone, and nobody waits for it
//   white with a blue edge, and the Capitol drawn on it   a hearing, at that time, in that room, and how our letter for it stands; or the Capitol's own deadline
// For Everyone, what is not yours is a short row, so a whole team's week reads at a glance. Earlier weeks show what was held and filed.
// So the only things with a full colour are the ones that are yours. A long week scrolls, with the day names staying put.
// On a phone it is one day under another, today first; the days already gone come after.
import * as M from './m.js';
import * as A from './act.js';
import * as time from './time.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { outcome } from './road.js';
import { happened, MANY } from './happened.js';
import { D } from './plan.js';

const { esc, does } = K, BIG = 60, EACH = 8;          // a week of more than BIG cards shows the first EACH of each half day, until asked for all
let scope = 'mine', w = 0, tops = {}, last = '', who = null, held = null;
const all = new Set(), unfolded = new Set(); let reading = '';

// ---------- words ----------
const FOR = { file: 'to file', late: 'to file', check: 'to say if it was filed', fix: 'to fix', write: 'to finish', approve: 'to approve', second: 'for a second look', ask: 'to ask for a hearing', vote: 'to ask for a vote', position: 'to choose our side', assign: 'to choose who leads it' };
const hour = t => t - M.dayOf(t) * 24, up = s => s[0].toUpperCase() + s.slice(1);
const clock = t => M.dayOnly(t) ? 'end of day' : M.time(t), by = (t, late) => `<span class="wk-time"><span class="wk-by">${late ? 'Until' : 'By'}</span> ${clock(t)}</span>`;
const whole = s => esc(s).replace(/e-cigarettes?/gi, x => `<span class="nb">${x}</span>`);      // never broken at its hyphen
const bill = n => `<span class="wk-bill"><b>${whole(M.bill(n).name)}</b>, ${K.num(n, 1)}</span>`;
// it runs to the last day that is shown: a Saturday or Sunday of your own is one (weekendOf)
const span = (d, more) => { const z = more ? time.dayMonth(time.T(time.monday() + w * 7 + 4 + more, 0)) : d[4]; return `${d[0].n}${d[0].month === z.month ? '' : ' ' + d[0].month} to ${z.n} ${z.month}`; };
const EOD = time.EOD, at = t => `<span class="wk-time">${up(clock(t))}</span>`;          // over: the time alone, no "By"
const gateSay = g => /triple/.test(g.id) ? 'A bill sent to three committees must be through the first one' : up(g.rule || '');
const CAPITOL = '<svg class="wk-cap" viewBox="0 0 28 28" aria-hidden="true"><path d="M14 2.500 25.500 9v2.500h-23V9zM5 13.500h3.500v8H5zM12.250 13.500h3.500v8h-3.500zM19.500 13.500H23v8h-3.500zM2.500 23.500h23V26h-23z" fill="currentColor"/></svg>';
const isWeekend = () => time.monday() > 0;                                                       // the page already shows the Monday to come
// ---------- your own dates, from My Plan (R-443) ----------
// Only for somebody who has a plan, and only on their own page: a plan is not the team's to read. Under Everyone too, so that a hearing and a date of their own can be seen together. For anybody without a plan the list is empty, and nothing is asked for (plan-dates.js).
// A coordinator works weekends, and the five days here are the Capitol's, so Saturday and Sunday stand under them when there is something on them.
const mineOf = { who: '', by: null, of: null, list: [], failed: false };
function readMine() {
  if (mineOf.who !== M.me()) Object.assign(mineOf, { who: M.me(), of: null, list: [], failed: false });
  const k = D.stamp(), who = mineOf.who; if (mineOf.of === k && mineOf.by === D) return; mineOf.of = k; mineOf.by = D;      // by: the file with the dates comes a moment after the page
  const done = (list, failed) => { if (mineOf.who !== who || mineOf.of !== k) return; const same = failed === mineOf.failed && JSON.stringify(list) === JSON.stringify(mineOf.list); Object.assign(mineOf, { list, failed }); if (!same && APP.view === 'week') APP.draw(); };
  D.datesBetween('0000', '9999').then(l => done(l, false), () => { done(mineOf.list, true); });
}
// the hour of each is worked out when it is asked for, because the hours here are counted from today's midnight, and a page can stay open past one
const mineAll = () => mineOf.list.map(d => { const [h, m] = d.from.split(':').map(Number); return { ...d, type: 'plan', at: time.dayT(d.on, d.from ? h + m / 60 : 0) }; });
const mineOn = d => mineAll().filter(e => M.dayOf(e.at) === d), mineIn = k => { const from = time.monday() + k * 7; return [0, 1, 2, 3, 4].flatMap(i => mineOn(from + i).map(e => ({ ...e, day: i }))); };
const weekOf = e => Math.floor((M.dayOf(e.at) - time.monday()) / 7), hourOf = s => { const [h, m] = s.split(':').map(Number); return M.time(h + m / 60); };
const mineCard = e => `<button type="button" class="wk-card wk-mine" ${does('planat', e.id)}><span class="wk-top"><span class="wk-time">${e.from ? up(hourOf(e.from)) : 'Any time'}</span></span> <span class="wk-bill"><b>${whole(e.title)}</b></span>${e.to ? ` <span class="wk-what">Until ${hourOf(e.to)}</span>` : ''}${e.place ? ` <span class="wk-what">${whole(e.place)}</span>` : ''} <span class="wk-what wk-from">From My Plan${scope === 'all' ? '. Only you see it here' : ''}</span></button>`;
// d: the Saturday, as a day. At the weekend itself what is left of it comes first, above the week that begins on Monday.
const weekendOf = (d, now = false) => { const l = [d, d + 1].filter(x => !now || x >= 0).map(x => [x, mineOn(x)]).filter(([, c]) => c.length); return l.length ? `<div class="wk-end${now ? ' wk-first' : ''}">${l.map(([x, c]) => { const t = time.dayMonth(time.T(x, 0)); return `<section aria-labelledby="we${x}"><h2 id="we${x}">${t.wd} ${t.n}${x === 0 ? ' <span class="wk-tag">Today</span>' : ''}</h2><div>${c.map(mineCard).join('')}</div></section>`; }).join('')}</div>` : ''; };

// The last week there is anything to page to: the session's last deadline or the furthest hearing posted.
const lastWeek = () => { const s = M.state(), end = Math.max(0, ...s.gates.map(g => g.last), ...s.hearings.map(h => h.at)); return Math.max(0, Math.min(40, Math.floor((M.dayOf(end) - time.monday()) / 7)), ...mineAll().map(weekOf)); };

// The first week there is anything to page back to: the first hearing of this session.
const firstWeek = () => { const s = M.state(), t = s.hearings.filter(h => h.bills.some(n => M.bill(n)?.year === s.year)).map(h => h.at); return Math.max(-40, Math.min(0, Math.floor((M.dayOf(Math.min(0, ...t)) - time.monday()) / 7), ...mineAll().map(weekOf))); };

// How our letter for one hearing of one bill stands, in one line. A bill can have two hearings, so it is matched to the hearing's own rows.
function letter(n, h) {
  const b = M.bill(n), rows = h.rows.filter(r => r.bill_id === b.id).map(r => r.id), l = M.state().jobs.filter(j => j.bill === n && !M.asking(j) && rows.includes(j.h?.id));
  const say = (words, mine, filed) => `<span class="wk-letter${mine ? ' yours' : ''}">${filed ? K.tickOn(18) : ''}${esc(words)}</span>`;
  if (l.some(j => j.done === 'Filed') || b.past.some(p => rows.includes(p.h?.id))) return say('Testimony filed', false, true);
  let j = l.find(x => !x.done); const over = h.at <= M.now();
  if (!j && !over && b.position == null) j = M.state().jobs.find(x => x.bill === n && x.kind === 'position' && !x.done);     // one choice for the bill, however many hearings
  if (!j || (over && j.kind !== 'check')) return '';
  const own = M.has(j), who = M.holder(j), t = M.due(j).t, due = M.dayOf(t) === M.dayOf(h.at) ? (M.dayOnly(t) ? 'the end of the day' : M.time(t)) : `${M.date(t).split(' ')[0]}${M.dayOnly(t) ? '' : ` ${M.time(t)}`}`, k = j.kind;      // under another day's heading never today
  if (k === 'position') return say(`Waiting for ${own ? 'you' : who || 'somebody'} to choose our side`, own);
  if (k === 'assign' || !who) return say('Nobody writes it yet');
  if (k === 'approve') return say(own ? `You approve it by ${due}` : `With ${who} to approve`, own);
  if (k === 'second') return say(own ? `Your second look, by ${due}` : `With ${who} for a second look`, own);
  if (k === 'check') return say(own ? 'Say if it was filed' : `${who} says if it was filed`, own);
  return say(own ? `Your testimony${k === 'fix' ? ' to fix' : ''}, due ${due}` : `${who} ${k === 'fix' ? 'fixes' : /file|late/.test(k) ? 'files' : 'writes'} it by ${due}`, own);
}
// A week that has gone: the hearings that were held, and the letters that were filed. Read from the rows, because a bill may have stopped since.
const caresFor = scope => n => { const b = M.bill(n); return scope === 'all' ? b.position !== 'm' || b.past.length > 0 : M.isLead(b) || M.follows(b) || b.past.some(p => p.filer === M.me()); };
function past(scope, k) {
  const from = time.monday() + k * 7, all = scope === 'all', me = M.me(), inWeek = t => M.dayOf(t) >= from && M.dayOf(t) < from + 7, on = e => Object.assign(e, { day: Math.min(4, M.dayOf(e.at) - from) });
  const cares = caresFor(scope);
  const out = M.state().hearings.filter(h => inWeek(h.at) && h.bills.some(cares)).map(h => on({ type: h.cancelled ? 'cancelled' : 'hearing', at: h.at, hearing: h, bills: h.bills.filter(cares), follow: all ? [] : h.bills.filter(n => M.follows(M.bill(n))), tone: 'capitol' }));
  M.bills().forEach(b => b.past.filter(p => inWeek(p.t) && (all || p.filer === me || M.isLead(b))).forEach(p => out.push(on({ type: 'filed', at: p.t, bill: b.number, who: p.h && p.t > time.toT(p.h.scheduled_at) ? p[2] : p.filer }))));
  return out.sort((a, b) => a.at - b.at);
}
const items = (scope, k) => joined(k < 0 ? past(scope, k) : M.week(scope, k));
// The week on the page: with what happened on its days that have gone, and many of one kind on one day as one line that opens.
function shownOf(scope, k) {
  const from = time.monday() + k * 7, x = k > 0 ? { list: [], state: '' } : happened(caresFor(scope), from, k < 0 ? from + 7 : Math.min(0, from + 5)); reading = x.state;
  const l = items(scope, k).concat(x.list.map(e => Object.assign(e, { day: Math.min(4, M.dayOf(e.at) - from) }))).concat(mineIn(k)).sort((a, b) => a.at - b.at), groups = new Map(), done = new Set(), out = [];
  const kindOf = e => e.type === 'event' ? e.kind : scope === 'all' && e.type === 'hearing' && e.at > M.now() && M.dayOf(e.at) > 1 && !ours(e) && !e.follow.length && e.bills.every(n => M.letterIn(n, e.hearing)) ? 'filed' : null, key = (e, g) => `${scope}${k}|${e.day}|${g}`;
  l.forEach(e => { const g = kindOf(e); if (g) { const q = key(e, g); groups.set(q, (groups.get(q) || []).concat(e)); } });
  l.forEach(e => { const g = kindOf(e), q = g && key(e, g), many = q && groups.get(q); if (!many || many.length < (g === 'filed' ? 2 : 4)) return out.push(e); if (done.has(q)) return; done.add(q); const on = unfolded.has(q); out.push({ type: 'fold', at: many[many.length - 1].at, day: e.day, kind: g, key: q, on, list: many }); if (on) out.push(...many); });
  return folded(out, scope, k);
}
// Hearings still to be asked for are many, and alike. For everyone's week a day's fold into one line, so that the hearings that are set are seen first;
// yours fold only when a day holds more than three. A bill you only follow is a date, not a job of anybody's here, so it stays as it is.
const toAsk = e => !(e.follow || []).length && (e.type === 'job' ? !e.job.done && M.asking(e.job) : e.type === 'capitol' && !e.asked && M.asking(e.job));
function folded(out, scope, k) {
  const most = scope === 'all' ? 1 : 3;
  for (let day = 0; day < 5; day++) {
    const list = out.filter(e => e.day === day && toAsk(e)); if (list.length <= most) continue;
    const key = `${scope}${k}|${day}|asks`; out = out.filter(e => !list.includes(e)).concat({ type: 'asks', day, at: list[0].at, key, on: unfolded.has(key), list, mine: scope === 'mine' });
  }
  return out;
}
const asksSay = e => { const n = e.list.length, v = e.list.filter(x => x.job.kind === 'vote').length, yours = e.list.filter(x => M.has(x.job)).length; return `${n} ${v === n ? (n > 1 ? 'votes' : 'vote') : v ? 'hearings and votes' : n > 1 ? 'hearings' : 'hearing'} to ask for${!e.mine && yours ? `, <span class="nb">${yours} yours</span>` : ''}`; };
// Yours, among everybody's: a job you hold, a hearing of a bill you lead or hold a job on.
const ours = e => e.type === 'event' ? M.isLead(M.bill(e.bill)) || M.follows(M.bill(e.bill)) : e.type === 'filed' ? e.who === M.me() : e.job ? M.has(e.job) : e.bills.some(n => M.isLead(M.bill(n)) || M.jobsFor(n).some(j => M.has(j)));

// Today's and tomorrow's hearings still to come are never folded or cut away, and "I'm going" is pressed on their cards (R-440).
const atHand = h => h.at > M.now() && M.dayOf(h.at) <= 1, near = e => e.type === 'hearing' && atHand(e) || !!e.then && atHand(e.then);
// Under its card: who goes, and the press. A button cannot stand inside one. Not once you go: then the card says so.
const askable = h => atHand(h) && !M.goingTo(h).includes(M.meId());
const boxed = (c, h) => `<div class="wk-box">${c}<div class="wk-foot"><span class="wk-what wk-nobody">${esc(M.goSay(h) || M.nobodyYet())}</span><button type="button" class="wk-me" ${does('weekgo', h.id)}>I’m going<span class="sr"> to the ${M.time(h.at)} hearing, ${esc(M.roomSay(h))}</span></button></div></div>`;
// The times a folded line stands for: "10:00 to 10:17 AM".
const between = l => { const a = M.time(l[0].at), b = M.time(l[l.length - 1].at); return `<span class="nb">${a === b ? a : `${a.slice(-3) === b.slice(-3) ? a.slice(0, -3) : a} to ${b}`}</span>`; };

// A date in the session's own calendar, said in plain words. It joins the cards of its day when there are any.
const follow = e => !(e.follow || []).length ? '' : `<span class="wk-what">You follow ${e.follow.length === e.bills.length ? 'it' : e.follow.map(n => K.num(n, 1)).join(' and ')}</span>`;
const dated = d => { const g = M.allGates().find(x => x.name === d.event), over = M.dayOf(d.t) < 0; return `<button type="button" class="wk-card wk-hear" ${does('leaf', 'help', d.event)}><span class="wk-top">${over ? at(EOD) : by(EOD)}${CAPITOL}</span> <span class="wk-bill"><b>${esc(d.event)} deadline</b></span> <span class="wk-what">${esc(g ? gateSay(g) : '')}</span></button>`; };
// Where it was before: the day and time, the whole date when that was another week, and the old room when that changed too.
const moved = h => { if (!h.was) return ''; const was = h.was, near = Math.abs(M.dayOf(was.at) - M.dayOf(h.at)) < 5 && M.dayOf(was.at) !== M.dayOf(h.at), same = M.dayOf(was.at) === M.dayOf(h.at), day = same ? '' : near ? M.date(was.at).split(' ')[0] + ' ' : M.date(was.at) + ', '; return ` <span class="wk-what wk-moved"><b>Moved</b> from ${esc(day)}${clock(was.at)}${was.room && was.room !== h.room ? `, ${esc(M.roomSay(was))}` : ''}</span>`; };
const decided = (h, n) => { const o = outcome(h, n); return o ? `<span class="wk-what wk-did">${esc(o)}</span>` : ''; };
function card(e) {
  if (e.type === 'plan') return mineCard(e);
  if (e.type === 'asks') return `<button type="button" class="wk-card ev ${e.mine && e.list.every(x => M.has(x.job)) ? e.list[0].tone : 'mate'} wk-row wk-fold wk-asks" aria-expanded="${e.on}" ${does('weekfold', e.key)}><span class="wk-top"><span class="wk-many">${asksSay(e)}</span>${K.line(e.on ? 'up' : 'down', 22, 3)}</span></button>`;
  if (e.type === 'fold' && e.kind === 'filed') return `<button type="button" class="wk-card wk-hear wk-row wk-fold" aria-expanded="${e.on}" ${does('weekfold', e.key)}><span class="wk-top"><span class="wk-time">${e.list.length} hearings</span>${K.line(e.on ? 'up' : 'down', 22, 3)}</span> <span class="wk-what">${between(e.list)}. Testimony filed</span></button>`;
  if (e.type === 'fold') return `<button type="button" class="wk-card wk-hear wk-row wk-fold" aria-expanded="${e.on}" ${does('weekfold', e.key)}><span class="wk-top"><span class="wk-time">${MANY[e.kind](e.list.length)}</span>${K.line(e.on ? 'up' : 'down', 22, 3)}</span> <span class="wk-what">${e.on ? '' : `${e.list.slice(0, 3).map(x => `<span class="nb">${esc(x.bill)}</span>`).join(', ')} and ${e.list.length - 3} more`}</span></button>`;
  const short = scope === 'all' && !ours(e) ? ' wk-row' : '';
  // Cancelled: it stays where it was, struck through, so nobody drives there and nobody wonders where it went.
  if (e.type === 'cancelled') return `<button type="button" class="wk-card wk-hear wk-off${short}" ${does('leaf', 'hearing', e.hearing.id)}><span class="wk-top"><s class="wk-time">${up(clock(e.at))}</s></span> ${e.bills.map(bill).join(' ')} <span class="wk-what">${M.stillOn(e.hearing) ? 'Taken off the hearing' : 'Hearing cancelled'}</span>${follow(e)}</button>`;
  // Who of us will be in the room.
  if (e.type === 'hearing') { const h = e.hearing, who = e.at > M.now() ? M.goSay(h) : '', me = M.goingTo(h).includes(M.meId()), ask = askable(h); const c = `<button type="button" class="wk-card wk-hear${short}" ${does('leaf', 'hearing', e.hearing.id)}><span class="wk-top">${at(e.at)}${CAPITOL}</span>${moved(e.hearing)} ${e.bills.map(n => bill(n) + (e.at <= M.now() ? decided(e.hearing, n) : '') + letter(n, e.hearing)).join(' ')} <span class="wk-what">${e.at <= M.now() ? 'Heard in' : 'Hearing,'} <span class="nb">${esc(M.roomSay(e.hearing))}</span>${who && !ask ? `. ${me ? `<b>${who}</b>` : esc(who)}` : ''}</span>${follow(e)}</button>`;
    return ask ? boxed(c, h) : c; }
  if (e.type === 'event') return `<button type="button" class="wk-card ${e.mate ? 'ev mate' : 'wk-hear'}${short}" data-bills="${esc(e.bill)}" ${does('leaf', 'bill', e.bill)}><span class="wk-top"><span class="wk-time">${esc(e.head)}</span>${e.mate ? '' : CAPITOL}</span> ${bill(e.bill)}${e.what ? ` <span class="wk-what">${esc(e.what)}</span>` : ''}</button>`;
  if (e.type === 'capitol') return `<button type="button" class="wk-card wk-hear${short}" ${does('leaf', 'bill', e.bill)}><span class="wk-top">${by(e.at)}${CAPITOL}</span> ${bill(e.bill)} <span class="wk-what">${M.asking(e.job) ? `Stops unless it gets a ${e.job.kind === 'vote' ? 'vote' : 'hearing'}${e.asked ? `. ${M.askSays(M.bill(e.bill))}` : ''}` : 'The Capitol’s deadline'}</span>${e.follow ? '<span class="wk-what">You follow it</span>' : ''}</button>`;
  if (e.type === 'filed') { const own = e.who === M.me(); return `<button type="button" class="wk-card ev ${own ? 'done' : 'mate'}${short}" data-bills="${esc(e.bill)}" ${does('leaf', 'bill', e.bill)}><span class="wk-top">${at(e.at)}${K.tick(26)}</span> ${bill(e.bill)} <span class="wk-what">${own ? 'Filed' : `${esc(e.who)}, filed`}</span></button>`; }
  const j = e.job, own = M.has(j), what = j.done ? (own ? j.done : `${M.who(j) || 'No lead'}, ${String(j.done).toLowerCase()}`) : own ? M.kind(j).title : `${M.holder(j) || 'No lead'}, ${FOR[j.kind]}`;
  // Done: when it was done, if that was the same day; no "By" for what is over. Handing it on and the Capitol's deadline on one day: both are said.
  const sat = !j.done && M.dayOf(e.at) - M.dayOf(M.weekDays(w)[0].t) > 4, top = !j.done ? (sat ? `<span class="wk-time"><span class="wk-by">By</span> ${esc(M.date(e.at).split(' ')[0])} ${clock(e.at)}</span>` : by(e.at, j.kind === 'late' || j.late)) : j.at != null && M.dayOf(j.at) === M.dayOf(e.at) ? at(j.at) : `<span class="wk-time">${esc(String(j.done))}</span>`, d = j.done ? null : M.due(j);
  const both = d && d.then != null ? `<span class="wk-what wk-both">The Capitol’s deadline is <span class="nb">${M.dayOf(d.then) === M.dayOf(d.t) ? clock(d.then) : esc(M.when(d.then))}</span></span>` : '';
  const foot = e.foot && askable(e.foot);      // the hearing this job runs out at has no card of its own
  const c = `<button type="button" class="wk-card ev ${j.done && !own ? 'mate' : e.tone}${short}" data-bills="${esc(e.bill)}" ${own && !j.done && !j.soon ? does('job', j.id) : does('leaf', 'bill', e.bill)}><span class="wk-top">${top}${j.done ? K.tick(26) : ''}</span> ${bill(e.bill)} ${j.done && own && top.includes(String(j.done)) ? '' : `<span class="wk-what">${!j.done && (j.kind === 'late' || j.late) ? '<b>Late.</b> ' : ''}${esc(what)}${e.then ? `. The hearing starts then, <span class="nb">${esc(M.roomSay(e.then))}</span>${!foot && M.goSay(e.then) ? `. ${esc(M.goSay(e.then))}` : ''}` : ''}</span>`}${both}</button>`;
  return foot ? boxed(c, e.foot) : c;
}

// A job that runs out as its own hearing begins is one card, not two.
function joined(list) {
  const taken = new Map();
  list.filter(e => e.type === 'job').forEach(e => { const h = list.find(x => x.type === 'hearing' && x.at === e.at && x.bills.includes(e.bill)); if (h) { e.then = h.hearing; h.bills = h.bills.filter(n => n !== e.bill); if (!taken.has(h)) taken.set(h, e); } });
  taken.forEach((e, h) => { if (!h.bills.length) e.foot = h.hearing; });      // its one card carries who goes (R-440)
  return list.filter(e => e.type !== 'hearing' || e.bills.length);
}

// ---------- the week ----------
// A deadline at noon closes the morning; a hearing at noon opens the afternoon.
const early = e => hour(e.at) < 12 || (hour(e.at) === 12 && e.type !== 'hearing');
function days(list, ds) {
  const phone = APP.phone.matches, many = list.filter(e => e.type !== 'asks'), cut = many.length > BIG && !all.has(spot());
  const cell = (d, i, first) => { const here = e => e.day === i && early(e) === first, l = many.filter(here), shown = cut ? l.filter((e, k) => k < EACH || e.type === 'plan' || near(e)) : l, more = l.length - shown.length, asks = list.filter(e => e.type === 'asks' && here(e)).map(e => card(e) + (e.on ? e.list.map(card).join('') : '')).join('');
    return `<div class="wk-cell ${first ? 'am' : 'pm'}" style="--d:${i + 2}">${shown.map(card).join('')}${more ? `<button type="button" class="wk-more" ${does('weekall', `${i}${first}`)}>Show all ${many.length} <span class="nb">(${more} more here)</span></button>` : ''}${asks}${!first && d.event ? dated(d) : ''}</div>`; };
  const one = (d, i) => `<section class="wk-day" aria-labelledby="wd${i}"><div class="wk-head${d.today ? ' on' : ''}" style="--d:${i + 2}"><h2 id="wd${i}">${d.name} ${d.n}</h2>${d.today && phone ? '<span class="wk-tag">Today</span>' : ''}${d.off ? `<span class="wk-tag">${M.state().hearings.some(h => !h.cancelled && M.dayOf(h.at) === M.dayOf(d.t)) ? 'No floor session' : 'Recess day'}</span>` : ''}${d.event && !list.length ? ` <button type="button" class="wk-event" ${does('leaf', 'help')}>${esc(d.event)}<span class="wk-word"> deadline</span></button>` : ''}</div>${list.length ? cell(d, i, true) + cell(d, i, false) + (phone && !d.event && !list.some(e => e.day === i) ? '<p class="wk-empty">Nothing on this day.</p>' : '') : ''}</section>`;
  const end = weekendOf(time.monday() + w * 7 + 5); if (!phone) return ds.map(one).join('') + end;
  // Today first. What has gone by stays within reach, under its own heading.
  const from = Math.max(0, ds.findIndex(d => d.today)), gone = ds.map((d, i) => i).filter(i => i < from && (list.some(e => e.day === i) || ds[i].event));
  return ds.map((d, i) => i >= from ? one(d, i) : '').join('') + end + (gone.length ? `<h2 class="wk-before">Earlier this week</h2>${gone.map(i => one(ds[i], i)).join('')}` : '');
}
function nothing() {
  const end = lastWeek(), season = M.season(), dated = M.weekDays(w).some(d => d.event), ends = weekendOf(time.monday() + w * 7 + 5), others = scope === 'mine' && (items('all', w).length || (w < 0 && !reading && happened(caresFor('all'), time.monday() + w * 7, time.monday() + w * 7 + 7).list.length));
  let k = w + 1; while (k <= end && !items(scope, k).length) k++;
  const e = k <= end && items(scope, k)[0], quiet = !M.hearings().length;
  // Out of session, or nothing posted at all: said in one plain line. The opening day is said only when the calendar has it.
  const out = season.over && quiet && !e && !others;
  const bare = scope === 'mine' ? 'Nothing of yours from Monday to Friday' : 'Nothing from Monday to Friday';      // when something of their own stands on the Saturday or the Sunday
  const title = out ? 'No hearings on the calendar.' : w < 0 ? (reading === 'wait' ? 'Getting that week' : reading === 'fail' ? 'What happened that week could not be read just now' : ends ? bare : scope === 'mine' ? 'Nothing of yours that week' : 'Nothing happened with our bills that week') : ends ? bare : w ? 'Nothing due yet' : scope === 'mine' ? 'Nothing of yours this week' : 'Nothing on the calendar this week';
  const say = w < 0 ? '' : out ? (season.opens ? `The session opens ${esc(M.date(season.opens))}.` : 'The session is over.') : quiet && !e && !dated ? 'No hearings are posted yet. They are usually posted a few days ahead.' : '';
  const go = [w > 0 && !out ? `<button type="button" class="btn second small" ${does('go', 'ahead')}>See what is ahead</button>` : '', e ? `<button type="button" class="btn second small" ${does('weekto', k)}>Next is ${esc(M.date(e.at))}</button>` : '', others ? `<button type="button" class="btn second small" ${does('weekof', 'all')}>See everyone’s week</button>` : ''].join('');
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
    <div class="wk-go" role="group" aria-label="Which week"><button type="button" class="wk-back wk-dates" ${does('leaf', 'help', 'dates')}>Session dates</button><button type="button" class="wk-back wk-now" ${does('weekto', 0)}>Back to this week</button><button type="button" class="wk-arrow" ${does('weekto', '-')} aria-label="The week before">${K.line('back', 28)}</button><b class="wk-span"></b><button type="button" class="wk-arrow" ${does('weekto', '+')} aria-label="The week after">${K.line('next', 28)}</button></div><div class="wk"></div>`;
  const wk = el.querySelector('.wk'); last = '';
  wk.addEventListener('scroll', () => { tops[spot()] = wk.scrollTop; edge(wk); }, { passive: true }); wk.addEventListener('focusin', ev => { held = ev.target.closest('[data-do]'); });
}
const edge = b => { b.classList.toggle('wk-less', b.scrollTop > 2); };
function draw(el) {
  const f = document.activeElement;
  if (who !== M.me()) { who = M.me(); scope = 'mine'; w = 0; tops = {}; held = null; all.clear(); }
  if (!el.querySelector('.wk')) frame(el); readMine();
  const end = lastWeek(); w = Math.max(firstWeek(), Math.min(end, w));
  const wk = el.querySelector('.wk'), ds = M.weekDays(w), list = shownOf(scope, w), [dates, back, before, after] = el.querySelectorAll('.wk-go button'), phone = APP.phone.matches;
  el.querySelectorAll('.pick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === scope));
  el.querySelector('.wk-span').textContent = (isWeekend() && !w ? (phone ? '' : 'Coming week, ') : '') + span(ds, [2, 1].find(i => mineOn(time.monday() + w * 7 + 4 + i).length)); back.hidden = !w; before.hidden = w <= firstWeek(); after.hidden = w >= end; dates.hidden = phone && !!w;
  if (!wk.clientWidth) return;
  const weekend = isWeekend() && !w ? '<p class="wk-note">It is the weekend. These are the days from Monday.</p>' : '';
  const unread = reading === 'fail' && (phone || list.length) ? '<p class="wk-note wk-unread">What the Capitol did on these days could not be read just now.</p>' : '';
  const unmine = mineOf.failed ? '<p class="wk-note">The dates in your plan could not be read just now.</p>' : '', first = isWeekend() && !w ? weekendOf(time.monday() - 2, true) : '';
  const html = `${first}${unmine}<div class="wk-in${list.length ? '' : ' wk-bare'}">${phone ? weekend : ''}${phone ? unread : ''}<div class="wk-gap"></div>${ds[0].today ? '<div class="wk-ground"></div>' : ''}${list.length ? '<h2 class="wk-band am">Morning</h2><h2 class="wk-band pm">Afternoon</h2><div class="wk-rule"></div>' : ''}${days(list, ds)}${list.length ? '' : nothing()}${phone ? '' : unread}</div>`;
  const key = html + [wk.clientWidth, wk.clientHeight, document.fonts && document.fonts.status]; if (key === last) return; last = key;
  const was = held && wk.contains(held) ? held : null, again = (was && f === was) || (undoing && !wk.contains(f)), y = tops[spot()] || 0;
  wk.innerHTML = html; const same = was && keep(wk, was);
  wk.scrollTop = y; edge(wk);
  if (again) (same || el.querySelector('[aria-pressed=true]')).focus({ preventScroll: true });
}
const page = () => document.querySelector('#v-week');
APP.verbs.weekof = v => { scope = v; APP.draw(); page().querySelector(`.pick [data-a=${v}]`).focus({ preventScroll: true }); };
APP.verbs.weekfold = k => { unfolded.has(k) ? unfolded.delete(k) : unfolded.add(k); APP.draw(); const f = page().querySelector(`[data-do=weekfold][data-a="${CSS.escape(k)}"]`); if (f) f.focus({ preventScroll: true }); };
// The same press as in the hearing's panel, with the same Undo; the person is left on the hearing's own card.
APP.verbs.weekgo = async id => { if (await APP.change(() => A.going(M.hearing(id), true), { stay: true })) page().querySelector(`[data-do=leaf][data-a=hearing][data-b="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); };
APP.verbs.weekall = () => { all.add(spot()); APP.draw(); const c = page().querySelector('.wk-card'); if (c) c.focus({ preventScroll: true }); };
APP.verbs.weekto = v => {
  const was = w, to = v === '+' ? w + 1 : v === '-' ? w - 1 : +v; w = Math.max(firstWeek(), Math.min(lastWeek(), to)); if (w === was) return; APP.draw();
  const el = page(), f = document.activeElement, n = shownOf(scope, w).length; if (!f || f === document.body || !f.getClientRects().length) { const a = [...el.querySelectorAll('.wk-arrow')].filter(b => !b.hidden).pop(); if (a) a.focus({ preventScroll: true }); }
  APP.say(`${span(M.weekDays(w))}, ${n ? n + (n > 1 ? ' things' : ' thing') : reading === 'wait' ? 'getting it' : w < 0 ? 'nothing' : 'nothing yet'}`);
  if (!APP.calm.matches) el.querySelectorAll('.wk-head, .wk-cell, .wk-none').forEach(x => x.animate([{ opacity: 0, transform: `translateX(${w > was ? 28 : -28}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: APP.EASE }));
};
APP.views.week = { draw };
