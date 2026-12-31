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
import { store } from './keep.js';

const { esc, does, line } = K, AWAY = 3 * 36e5, MOST = 7 * 864e5, WEEKDAY = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };

// ---------- the visit ----------
// Kept on this device, one for each person: when the lines begin (from), when the page was last in use (seen), the hearings of their bills that were on the calendar
// at any time in this visit (known) and in the one before (base). A hearing that is called off has no time of its own in the data: that it was on the calendar in one of the two is
// how it is told. Each is kept for the bill in it, not for the meeting: a bill taken off a meeting that goes on with another of theirs was told as new much later (R-440). All of the visit is kept, not only its last look: one posted and called off the same day was never told as called off (R-440).
// And what has been told, because the Capitol's lines carry only a date: this visit's list (shown) and earlier visits' (told), each as { bill|head|what: [its day, the stop] }.
const box = () => DEMO ? sessionStorage : localStorage, key = () => `nu2:since:${M.meId()}`;
// While a practice week moves by itself nobody is looking: nothing is kept, so the news still counts from the last stop the person really stood at.
const whole = s => esc(s).replace(/e-cigarettes?/gi, x => `<i class="nb">${x}</i>`);      // never broken at its hyphen
const moving = () => document.documentElement.dataset.moving === '1';
const read = () => { try { const v = JSON.parse(box().getItem(key()) || 'null'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const write = v => { if (moving()) return; try { box().setItem(key(), JSON.stringify(v)); } catch { /* a full or blocked store: kept for this visit only */ } };
// Yours, or one you had work on at the last look: testimony somebody gave you stays your business when it goes away, though you neither lead nor follow the bill.
let worked = new Set();
const workedOn = work => new Set(Object.values(work || {}).filter(w => w.kind !== 'go').map(w => w.bill));      // going to a hearing is not work on its bill
const cares = n => { const b = M.bill(n); return !!b && (M.yoursBill(b) || worked.has(n)); };
// A hearing you said you are going to is yours to hear about too, whoever leads its bills: called off or moved, you must not drive there (R-440).
const goes = h => M.goingTo(h).includes(M.meId());
// ---------- the work that was yours ----------
// Kept with the visit, so that a hearing called off or moved, a bill put on hold, or testimony a teammate has now can say what it was to you (Nate, 26 Dec 2026: say when work goes away).
const WRITING = /^(write|fix|file|late|check)$/, HAD = { write: 'You had testimony to write for it', fix: 'You had testimony to fix for it', approve: 'You had testimony to approve for it', second: 'You had testimony to look at for it', file: 'You had testimony to file for it', late: 'You had testimony to file for it', wrote: 'You wrote testimony for it' };
const TO = { write: 'write', fix: 'fix', file: 'file', late: 'file', check: 'mark as filed' };
function myWork() {
  const out = {}, put = (bill, key, x) => { out[`${bill}|${key}`] ??= { bill, ...x }; };
  M.state().jobs.filter(j => !j.done && M.has(j) && j.kind !== 'no').forEach(j => put(j.bill, j.d?.id || j.h?.id || j.kind, { kind: j.kind, code: j.code, d: j.d?.id || null, h: j.h?.id || null, at: j.h?.scheduled_at || null }));
  M.bills().forEach(b => (S.drafts?.[b.raw.id] || []).filter(d => d.submitted_by === M.meId() && /^(review|second_review|approved)$/.test(d.status)).forEach(d => put(b.number, d.id, { kind: 'wrote', code: d.committee, d: d.id, at: (S.hearings || []).find(h => h.id === d.hearing_id)?.scheduled_at || null })));
  // Kept too: where you said you would be. A moved hearing is a new row on the real tracker, and your "I'm going" stays on the old one.
  M.state().hearings.filter(goes).forEach(h => h.bills.forEach(n => put(n, `go|${h.code}`, { kind: 'go', code: h.code })));
  return out;
}
/** testimony that was yours and is a teammate's now: who has it, sent it or filed it. Only what the rows show; null when nobody else's hand is on it, or you handed it over yourself */
function takenBy(w) {
  const b = WRITING.test(w.kind) && M.bill(w.bill); if (!b) return null;
  // (with no Google Doc yet, only testimony for that same hearing counts: an earlier one in the same committee is another story)
  const d = (S.drafts?.[b.raw.id] || []).find(x => w.d ? x.id === w.d : !!w.h && x.hearing_id === w.h && x.status !== 'cancelled'), j = M.jobsFor(w.bill).find(j => !j.done && WRITING.test(j.kind) && (d ? j.d?.id === d.id : !!w.h && j.h?.id === w.h));
  if (j) return M.has(j) || !j.ids.length || store.given[j.id]?.by === M.meId() ? null : { who: M.holder(j), did: '' };
  if (d?.status === 'filed') return d.filed_by && d.filed_by !== M.meId() ? { who: M.nameOfId(d.filed_by), did: 'filed' } : null;
  return d && /^(write|fix)$/.test(w.kind) && /^(review|second_review|approved)$/.test(d.status) && d.submitted_by && d.submitted_by !== M.meId() ? { who: M.nameOfId(d.submitted_by), did: 'sent' } : null;
}
const rowOf = (h, n) => h.rows.find(r => r.bill_id === M.bill(n).raw.id) || h.rows[0], mark = (h, n) => `${n}|${h.code}|${h.rows[0].scheduled_at}`, spot = s => s.split('~')[0];
const onCalendar = () => M.hearings().flatMap(h => h.bills.filter(n => goes(h) || cares(n)).map(n => `${mark(h, n)}~${h.room || ''}`)), rooms = l => new Map((l || []).map(s => s.split('~')));
// A time that has left the calendar while the bill has another with that committee within two weeks of it was moved, not called off (as build.js reads it). It is
// forgotten, or calling off the new time was told twice: once for each time the hearing ever had (R-440).
const movedAway = (s, on) => { const [n, code, at] = spot(s).split('|'); return !on.some(x => spot(x) === spot(s)) && on.some(x => { const [m, c, t] = spot(x).split('|'); return m === n && c === code && Math.abs(Date.parse(t) - Date.parse(at)) < 14 * 864e5; }); };
const now = () => DEMO ? time.toMs(M.now()) : Date.now(), inView = () => document.visibilityState === 'visible';
// Older than the lines ever reach back: it cannot come up again, so it need not be kept.
const recent = (told, keep = () => true) => Object.fromEntries(Object.entries(told).filter(([, [day, stop]]) => day >= time.toMs((M.dayOf(M.now()) - 7) * 24) && keep(stop)));
function visit() {
  const v = read(), week = window.HIPHI_WEEK;
  if (week) {        // the practice weeks: since the stop before this one. Going back a stop, what was told there or later has not been told yet.
    if (v.stop !== week.stop) { const told = recent({ ...v.told, ...v.shown }, s => s < week.stop), last = v.stop < week.stop ? v.stop : week.stop - 1; Object.assign(v, { stop: week.stop, last, told, shown: {}, base: week.stop ? v.hist?.[last] ?? v.known : [], work: week.stop ? v.mine?.[last] ?? v.now : {}, known: [], read: false }); }
    v.from = week.stop ? week.stops[v.last ?? week.stop - 1] : time.toMs((M.dayOf(M.now()) - 1) * 24);
  } else if (DEMO) v.from = time.toMs(time.dayT('2026-03-13', 15));      // the practice day never changes: since Friday at 3
  // Begun once, though the tab may be out of sight (a link opened behind, tabs the browser brought back), and then it waits there until somebody looks. Begun again at
  // every draw, the hearings just remembered were forgotten, and one called off in between was never told (R-440).
  else if (v.seen && !v.waiting && Date.now() - v.seen >= AWAY) { Object.assign(v, { from: v.seen, base: v.known, known: [], work: v.now, told: recent({ ...v.told, ...v.shown }), shown: {}, read: false, waiting: true }); F.forgetAll('week:-7:1:'); }      // the Capitol's lines are read again
  if (inView()) { delete v.waiting; v.seen = Date.now(); if (M.bills().length) {
    v.now = myWork(); v.work = { ...v.now, ...v.work };      // what was recorded first stays: the hearing's time as it was before a move
    // What you handed on or stepped down from yourself is not news to you.
    const did = new Set(M.logOf().filter(e => e.who === M.me() && (/^(give|take)$/.test(e.kind) || /\blead/i.test(e.say || ''))).map(e => e.bill)); Object.entries(v.work).forEach(([k, w]) => { if (did.has(w.bill) && !v.now[k]) delete v.work[k]; });
    worked = workedOn(v.work);
    const on = onCalendar(), still = l => (l || []).filter(s => !movedAway(s, on)); v.base = still(v.base); v.known = [...new Map([...still(v.known), ...on].map(s => [spot(s), s])).values()];
    if (week) { v.hist = { ...v.hist, [week.stop]: v.known }; v.mine = { ...v.mine, [week.stop]: v.now }; } } }
  worked = workedOn(v.work); write(v); return v;
}

// ---------- what happened ----------
// rank: what matters most comes first. -2 a hearing of today or tomorrow called off or moved, -1 what takes your work away, 0 stopped, 1 called off or moved, 2 a chair said no, 3 passed, 4 newly posted or promised, 5 sent to other committees.
const rankOf = e => /^(stopped|hold|veto)$/.test(e.kind) ? 0 : e.kind === 'answer' ? (e.head === 'Said no' ? 2 : 4) : e.kind === 'referred' ? 5 : 3;
// The practice day's sample news (sample) is the same at every look. Otherwise: everything of the last seven days that has not been told, so a result that comes in
// late, on a day already past, is still told once. The first look marks what was there before it as known, and tells none of that.
function since() {
  const v = visit(), sample = DEMO && !window.HIPHI_WEEK; if (!v.from && v.based) return null;
  // The lines reach back a week at most.
  const long = v.from > 0 && now() - v.from > MOST, from = v.from ? time.toT(Math.max(v.from, now() - MOST)) : M.now(), first = sample ? Math.max(-7, M.dayOf(from)) : -7;
  // On the real tracker the Capitol's lines of the last eight days come with every load (staff6/data.js, recentEvents). Read from there, the news is there with the page:
  // asked for on its own it arrived a moment later, and on a phone pushed the job's buttons down under a finger.
  const have = DEMO ? null : { rows: [...(S.recentEvents || [])].reverse(), failed: !!S.loadFailed?.includes('what changed lately') };
  const x = happened(cares, first, 1, have); if (x.state === 'wait') return null;
  const list = x.list.filter(e => !e.mate).map(e => ({ day: M.dayOf(e.at), bill: e.bill, rank: rankOf(e), head: e.head, what: e.what || '' }));
  const put = (day, bill, rank, head, what, short, more) => list.push({ day, bill, rank, head, what, short, ...more });
  const when = h => `${M.date(h.at)}, ${M.time(h.at)}`, base = rooms(v.base), had = rooms(v.known);
  const work = Object.values(v.work || {});
  // A hearing moved and then called off leaves two rows, both called off. It is one hearing, at the time it was last set for (the notice posted last), and being on
  // the calendar at either time counts (R-440).
  const calls = M.state().hearings.filter(h => h.cancelled), setAt = (h, n) => Date.parse(rowOf(h, n).notice_posted_at) || 0;
  const times = (h, n) => calls.filter(x => x.code === h.code && x.bills.includes(n) && Math.abs(x.at - h.at) < 14 * 24);
  const atHand = t => M.dayOf(t) === 0 || M.dayOf(t) === 1;      // somebody may be about to drive there (R-440)
  const went = (h, n) => goes(h) || work.some(w => w.kind === 'go' && w.bill === n && w.code === h.code), rank = n => M.bill(n)?.position === 'm' ? 1 : 0;
  // Of a hearing you only go to, it is told once, by one of its bills, and only that it is off, moved or in another room.
  // One bill taken off a hearing, or set apart from it: whoever only goes there still goes, so it is not their news.
  const rest = h => h.cancelled ? M.stillOn(h) : !!h.was && !goes(h) && M.state().hearings.some(x => x !== h && !x.cancelled && x.code === h.code && x.at === h.was.at);
  const toldOf = h => { const own = h.bills.filter(cares); return own.length ? own : rest(h) ? [] : h.bills.filter(n => M.bill(n) && went(h, n)).sort((a, b) => rank(a) - rank(b)).slice(0, 1); };
  M.state().hearings.forEach(h => toldOf(h).forEach(n => {
    const go = went(h, n), from1 = list.length, r = rowOf(h, n), posted = r.notice_posted_at ? time.toT(r.notice_posted_at) : null, mine = work.find(w => w.bill === n && w.code === h.code && HAD[w.kind] && w.at && (h.cancelled || h.was && w.at !== r.scheduled_at));
    if (h.cancelled) { const all = times(h, n), off = M.stillOn(h), head = off ? 'Taken off a hearing' : 'Hearing called off'; if (all.some(x => setAt(x, n) > setAt(h, n))) return; if (all.some(x => base.has(mark(x, n)) || had.has(mark(x, n))) || mine || go) put(null, n, atHand(h.at) ? -2 : mine ? -1 : 1, head, `It was set for ${when(h)}${off ? '. The hearing itself was not called off' : ''}${mine ? `. ${HAD[mine.kind]}, and there is nothing to send now` : ''}`, mine ? `${head}, nothing to send` : null, { key: `${n}|Hearing called off|It was set for ${when(h)}`, go }); return; }
    if (h.at <= M.now()) {        // a result that its hearing carries: the Capitol's line for it is left out above, so it is said here
      const o = cares(n) && M.dayOf(h.at) >= first && outcome(h, n); if (!o) return; const held = o.startsWith('Put on hold');
      put(M.dayOf(h.at), n, held ? 0 : 3, held ? 'On hold' : 'Passed', `${M.stopName(h.by)}${o.replace(/^(Put on hold|Passed with changes|Passed)/, '')}${o.includes('with changes') ? ', with changes' : ''}`);
      return;
    }
    // A hearing is told once, by its day and time: not again because the line now says "moved", "Now" or another room. Its room changing after that is news of its own.
    const id = `${n}|hearing|${when(h)}`, room = h.room || '', told = v.told?.[`${n}|room|${when(h)}`]?.[2] ?? v.told?.[id]?.[2] ?? base.get(mark(h, n));
    if (told != null && told !== room) put(0, n, 1, 'Room changed', `${when(h)}, now ${M.roomSay(h)}`, null, { key: `${n}|room|${when(h)}`, room });
    const due = mine && M.jobsFor(n).find(j => !j.done && M.has(j) && HAD[j.kind] && j.code === h.code);
    if (posted != null && (cares(n) || h.was) && (sample ? posted >= from && !base.has(mark(h, n)) : M.dayOf(posted) >= first)) put(M.dayOf(posted), n, h.was && (atHand(h.was.at) || atHand(h.at)) ? -2 : mine ? -1 : h.was ? 1 : 4, h.was ? 'Hearing moved' : 'Hearing posted', `${h.was ? 'Now ' : ''}${when(h)}, ${M.roomSay(h)}${mine ? `. ${HAD[mine.kind]}${due ? `, now due ${M.when(M.due(due).t)}` : ''}` : ''}`, `${h.was ? 'Hearing moved to' : 'Hearing'} ${M.date(h.at).replace(/ /g, '\u00a0')}`, { key: id, room });
    if (go) list.slice(from1).forEach(e => { e.go = true; });
  }));
  work.forEach(w => { const t = takenBy(w); if (t) put(0, w.bill, -1, t.did ? `${t.who} ${t.did} the testimony` : `Now with ${t.who}`, `${M.committee(w.code).name} testimony, which was yours to ${TO[w.kind]}`, `${t.who} ${t.did || 'has'} your testimony`, { key: `${w.bill}|taken|${w.d || w.code}|${t.who}` }); });
  // A bill put on hold takes what was still to do on it with it: said on the line that says it is on hold, not on a second one.
  list.filter(e => e.head === 'On hold' && work.some(w => w.bill === e.bill && !/^(wrote|go)$/.test(w.kind)) && !M.jobsFor(e.bill).some(j => !j.done && M.has(j))).forEach(e => Object.assign(e, { key: `${e.bill}|${e.head}|${e.what}`, rank: -1, short: 'On hold, your work on it stops', what: `${e.what ? `${e.what}. ` : ''}You had work on it, and there is nothing more to do now` }));
  const seen = new Set(), k = e => e.key || `${e.bill}|${e.head}|${e.what}`;
  // Our bills first (a side chosen), then those with none yet, then the ones we only monitor; within each, what matters most.
  const side = e => { const p = M.bill(e.bill).position; return e.go ? 0 : p === 'm' ? 2 : p == null ? 1 : 0; };
  let out = list.filter(e => !seen.has(k(e)) && seen.add(k(e))).sort((a, b) => side(a) - side(b) || a.rank - b.rank || (b.day ?? 0) - (a.day ?? 0));
  if (!sample) {
    const kept = e => [time.toMs((e.day ?? 0) * 24), window.HIPHI_WEEK?.stop ?? 0, ...(e.room != null ? [e.room] : [])], old = e => e.day != null && (!v.from || e.day < M.dayOf(from));
    const before = l => { v.told = { ...v.told, ...Object.fromEntries(l.map(e => [k(e), [kept(e)[0], -1]])) }; };      // marked as known, and never told
    if (x.state === '' && M.bills().length) {
      if (!v.based) { v.based = true; before(out.filter(old)); }
      // A bill that has become yours brings its old news with it, and none of that came since your last visit: marked as the first look's is. A late result on a bill that was already yours is still told (R-440).
      // Where you only go is kept apart (go|HB 1), or a hearing of theirs that was moved would be taken for a newly yours bill's old news and never told.
      const mine = [...M.bills().map(b => b.number).filter(cares), ...new Set(work.filter(w => w.kind === 'go').map(w => `go|${w.bill}`))], as = e => e.go && !cares(e.bill) ? `go|${e.bill}` : e.bill;
      if (v.bills) before(out.filter(e => old(e) && !v.bills.includes(as(e)) && !v.shown?.[k(e)]));
      v.bills = mine;
    }
    out = out.filter(e => (e.head === 'Room changed' ? v.told?.[e.key]?.[2] !== e.room : !v.told?.[k(e)]) && (v.based || !old(e)));
    if (v.from && inView()) out.forEach(e => { v.shown = { ...v.shown, [k(e)]: [...(v.shown?.[k(e)] || kept(e)).slice(0, 2), ...kept(e).slice(2)] }; });      // in the list, or only in the count: it has been told
    write(v);
  }
  if (!v.from) return null;
  // Away longer than that: "Since Saturday" would read as if that was their last visit, so it says how far back the lines go.
  const d = M.dayOf(from), word = long && !window.HIPHI_WEEK ? 'In the last 7 days' : d >= 0 ? `Since ${from - d * 24 < 12 ? 'this morning' : 'earlier today'}` : d === -1 ? 'Since yesterday' : d >= -6 ? `Since ${WEEKDAY[M.date(from).slice(0, 3)]}` : `Since ${M.date(from)}`;
  return { list: out, word, read: !!v.read, state: x.state };
}
/** when this person was last here, as the lines above count it: a time, or null when that is not known or was a moment ago */
export const lastVisit = () => { if (!soon.since || !M.meId()) return null; const f = visit().from; if (!f) return null; const t = time.toT(Math.max(f, now() - MOST)); return M.now() - t < 1 ? null : t; };
/** what concerns only this person, for Big Picture's Yours (moved.js): another room, testimony that a teammate has now, a hearing they go to. The Capitol's own news is count.js's */
export const own = () => (soon.since && since()?.list || []).filter(e => M.bill(e.bill) && (e.head === 'Room changed' || e.head === 'Taken off a hearing' || /\|taken\|/.test(e.key || ''))).map(e => ({ b: M.bill(e.bill), at: M.now(), kind: 'mine', head: e.head, what: e.what }));
// ---------- on Next Up ----------
// The bills we only monitor do not stand in the way: each kind of news about them is one line that opens.
const WATCHED = { Stopped: n => `${n} stopped`, 'On hold': n => `${n} ${n === 1 ? 'was' : 'were'} put on hold`, Vetoed: n => `${n} ${n === 1 ? 'was' : 'were'} vetoed`, Passed: n => `${n} passed`, 'It is law': n => `${n} became law`,
  'Hearing posted': n => `${n} ${n === 1 ? 'has' : 'have'} a hearing posted`, 'Hearing moved': n => `${n} had a hearing moved`, 'Hearing called off': n => `${n} had a hearing called off`, 'Taken off a hearing': n => `${n} came off a hearing`, 'Room changed': n => `${n} had a room change`, 'Said no': n => `${n} had a chair say no`, Promised: n => `${n} got a chair's promise` };
const watched = e => !e.go && M.bill(e.bill).position === 'm';      // where you are going is never folded away with what we only watch
function folded(list) { const g = new Map(); list.filter(watched).forEach(e => g.set(e.head, [...(g.get(e.head) || []), e]));
  return [...g].map(([head, l]) => ({ head, l, words: (WATCHED[head] || (n => `${n}: ${head.toLowerCase()}`))(l.length).replace(/^(\d+)/, `$1 ${l.length === 1 ? 'bill' : 'bills'} we only monitor`) })); }
// News, not work: quiet type, no filled block, no count in red. In the margin three lines; where there is no room, and on the phone, one.
// On the phone it stands above the open job, so it comes, goes and changes only when the person does something: a press, another page, a fresh load. What arrives by itself
// (the minute's look, or coming back to a tab that was left open) waits for that, or it pushes the job's buttons down under a finger (R-440). Nothing held back counts as told.
// The practice copy's lines are fetched just after the page, so those may arrive.
export const sinceWaits = at => APP.phone.matches && at.was != null && !!APP.unasked && !(DEMO && APP.unasked === 'fetched');
let stood = null;      // what the box was last drawn with: held over into a new visit, pressing it still opens what it names
export const sinceBox = () => {
  const x = soon.since && since(); if (!x || !x.list.length) return ''; stood = x;
  requestAnimationFrame(fitWord);
  const ours = x.list.filter(e => !watched(e)), rest = folded(x.list), top = ours[0], more = x.list.length - (top ? 1 : rest[0].l.length);      // the one line names what matters most, of ours
  const rows = ours.slice(0, 3).map(e => `<li><button type="button" class="sn-line" ${does('leaf', 'bill', e.bill)}><b>${esc(e.short || e.head)}</b> <span>${whole(M.bill(e.bill).name)}</span> <span class="sn-num">${esc(e.bill)}</span></button></li>`)
    .concat(rest.slice(0, 3 - Math.min(3, ours.length)).map(g => `<li><button type="button" class="sn-line sn-watch" ${does('sinceall')}><span>${esc(g.words)}</span></button></li>`));
  const first = top ? `${esc(top.head)}: <span class="sn-named" data-num="${esc(top.bill)}">${esc(M.bill(top.bill).name)}</span>` : esc(rest[0].words);
  return `<section class="sn${x.read ? ' sn-read' : ''}" aria-label="${esc(x.word)}, your bills"><h2>${esc(x.word)}</h2><ul>${rows.join('')}</ul>${ours.length > 3 || rest.length > 3 - Math.min(3, ours.length) ? `<button type="button" class="sn-all" ${does('sinceall')}>All ${x.list.length}<span class="sr"> ${esc(x.word.replace(/^[SI]/, c => c.toLowerCase()))}</span></button>` : ''}<button type="button" class="sn-one" ${does('sinceall')}><span>${first}${more ? `, and ${more} more` : ''}</span> <span class="sn-when">${esc(x.word.replace(/^[SI]/, c => c.toLowerCase()))}</span></button></section>`;
};
// The one line names the bill by its short name where that keeps to one line, else by its number. "since yesterday" stays only where it fits beside it; otherwise the panel's title says it.
function fitWord() {
  const wraps = el => el.getBoundingClientRect().height > 1.5 * parseFloat(getComputedStyle(el).lineHeight || 20);
  document.querySelectorAll('.sn-one').forEach(one => { if (!one.getClientRects().length) return; const w = one.querySelector('.sn-when'), a = w.previousElementSibling, name = a.querySelector('.sn-named');
    w.hidden = true; if (name) { name.dataset.name ??= name.textContent; name.textContent = name.dataset.name; if (wraps(a)) name.textContent = name.dataset.num; }
    w.hidden = false; if (w.offsetTop > a.offsetTop + 4 || wraps(a)) w.hidden = true; });
}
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
  APP.places.since = was => {
    // "Nothing has happened" is said only when everything was read: not while the Capitol's lines are on their way, nor when they could not be read.
    let x = since(); if (was && x && !x.list.length) x = was;
    const empty = (title, sub) => ({ title, tone: 'none', sub, html: '' }); if (!x && visit().from) return empty('Your bills', 'Reading what the Capitol did');
    if (!x?.list.length && (x?.state === 'fail' || APP.isOld())) return empty('Your bills', 'What the Capitol did could not be read just now.');
    if (!x || !x.list.length) return empty('Nothing new', 'Nothing has happened to your bills since your last visit.');
    const ours = x.list.filter(e => !watched(e)), days = [...new Set(ours.map(e => e.day))].sort((a, b) => (b ?? 1) - (a ?? 1)), head = d => d == null ? 'Called off' : d === 0 ? 'Today' : d === -1 ? 'Yesterday' : M.date(d * 24);
    const row = e => `<button type="button" class="sn-row" ${does('leaf', 'bill', e.bill)}><b>${esc(e.head)}</b><span class="sn-name">${K.named(e.bill)}</span>${e.what ? `<span class="sn-what">${esc(e.what)}</span>` : ''}${line('next', 24)}</button>`;
    const rest = folded(x.list).map(g => g.l.length === 1 ? `<div class="sn-list">${row(g.l[0])}</div>` : `<details class="sn-fold"><summary>${esc(g.words)}${line('down', 24)}</summary><div class="sn-list">${g.l.map(row).join('')}</div></details>`).join('');
    return { title: esc(x.word), tone: 'none', sub: `${x.list.length} ${x.list.length === 1 ? 'thing' : 'things'} on your bills`,
      html: `${x.state === 'fail' ? '<p class="sn-unread">Some of what the Capitol did could not be read just now.</p>' : ''}${days.map(d => `<h2 class="p-h">${head(d)}</h2><div class="sn-list">${ours.filter(e => e.day === d).map(row).join('')}</div>`).join('')}${rest ? `<h2 class="p-h">We only monitor</h2>${rest}` : ''}` };
  };
  APP.verbs.sinceall = () => { const v = visit(); v.read = true; write(v); APP.leaf('since', stood); APP.redraw(); };
  // A page left open over night begins a new visit when somebody comes back to it.
  // Drawn as a teammate's change is: not under a hand that is typing. What was drawn while nobody could see counts as told from the first look (R-440).
  const touch = () => { if (!M.meId()) return; const was = read(); visit(); if (DEMO) return; if (read().from !== was.from) M.refresh('late'); else if (was.waiting) since(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') touch(); else { const v = read(); if (v.seen) write({ ...v, seen: Date.now() }); } });
  setInterval(() => { if (document.visibilityState === 'visible' && document.documentElement.dataset.ready === '1') touch(); }, 60e3);
}
