// staff8/calendar_model.js · owner: the Calendar builder (R-430 spec sections 1 and 8). Nothing here draws or writes.
// The week the Calendar shows comes from staff7's own calendar model (staff7/calendar.js calendarModel: whose bills, which sittings,
// which testimony times and which session deadlines fall in a week), so staff7 and staff8 always hold the same items for one person
// and one week. staff8 adds only where each letter sits: at the TEAM's time to act (staff6/steps.js actBy, through billStep: the
// writer's, the approver's or the filer's time before the Capitol's deadline), with its state (parts.js stateOf, the one mapping) and
// who holds it. A letter whose team time has gone sits on today while it can still be done.
import { S } from '../staff6/data.js';
import { billStep } from '../staff6/steps.js';
import { calendarModel } from '../staff7/calendar.js';
import { whoOf } from '../staff7/issues.js';
import { draftFor, testimonyDue } from '../staff7/bill_words.js';
import { sittingRows } from '../staff7/do_file.js';
import { leadsFor } from '../staff7/steps.js';
import { billsFor } from '../staff7/bills.js';
import { sessionDates, touchMap } from '../staff7/words.js';
import { isAtRisk } from '../staff7/standing.js';
import { stateOf, heldOf, isOffered, nowOf, toneOf, stepWhen } from './parts.js';   // ONE rule for a step's state, time and words (R-431 last pass)

const HST = { timeZone: 'Pacific/Honolulu' }, DAY = 864e5, HOT = 4 * 36e5;
// ---- Honolulu days as yyyy-mm-dd ----
export const ymd = t => new Date(t).toLocaleDateString('en-CA', HST);
const noon = d => new Date(d + 'T12:00:00-10:00').getTime();
export const addDays = (d, k) => ymd(noon(d) + k * DAY);
const dow = d => new Date(noon(d)).getUTCDay();   // 0 Sunday
export const mondayOf = d => addDays(d, -((dow(d) + 6) % 7));
export const validDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(noon(d)) && ymd(noon(d)) === d;
export const isWeekend = d => dow(d) === 0 || dow(d) === 6;
// A testimony time on a Saturday or Sunday is shown on the Monday it serves (staff7's rule).
const shown = d => dow(d) === 6 ? addDays(d, 2) : dow(d) === 0 ? addDays(d, 1) : d;
export const clockOf = t => new Date(t).toLocaleTimeString('en-US', { ...HST, hour: 'numeric', minute: '2-digit' }).replace(/[  ]/g, ' ');
export const fmtDay = (d, o) => new Date(noon(d)).toLocaleDateString('en-US', { ...HST, ...o });
const num = b => String(b.bill_number).replace(/\s/g, '');
const byNo = (x, y) => num(x).localeCompare(num(y), 'en', { numeric: true });

// ---- whose calendar: ?who= is nothing or "mine" (Mine), "everyone" (staff7's "all") or a teammate's initials ----
/** whoFrom(raw, ctx) -> issues.js whoOf's answer ({ kind: 'mine'|'all'|'person', code (what staff7 reads), person, bad }) plus
 *  q, what staff8's own addresses carry: '' (Mine), 'everyone' or the teammate's initials. */
export function whoFrom(raw, ctx) {
  const r = String(raw ?? '').trim(), lc = r.toLowerCase();
  const w = whoOf(lc === '' || lc === 'mine' ? '' : lc === 'everyone' || lc === 'all' ? 'all' : r, ctx.me, ctx.people || []);
  return { ...w, q: w.kind === 'all' ? 'everyone' : w.kind === 'person' ? w.person.initials : '' };
}

// The steps of mine that hold one hearing's letter (a held letter's own step is Check your testimony).
const OWN = new Set(['write', 'resubmit', 'approve', 'second', 'file', 'missed', 'stale', 'check']);
// Whether a hearing's letter is planned at all: the steps' own rule (R-431 fix round, WALKL-1 and WALKA-1), so the Calendar, Home's This
// week and the letter page never call testimony due where nobody has a step. staff6/today.js build (work(me).own) gives no write step for a
// hearing of a bill whose position is Monitor or not set yet (isPos), and skips that bill's draft until someone sent it for approval or it
// was sent back (submitted_at, review_note); staff7/steps.js orphanItems skips those bills too. A filed letter stays a letter. Such a
// bill's hearing still shows on the Calendar, as a hearing; its words are the bill page's own (bill_view.js "Our testimony").
export const takesTestimony = b => !!b && !!b.position && b.position !== 'monitor';
export const plannedLetter = (b, d, step) => takesTestimony(b) || !!step || (!!d && (d.status === 'filed' || !!d.submitted_at || !!d.review_note));
export const noLetterWords = b => (b && b.position === 'monitor' ? 'We monitor this bill, so no testimony is planned.' : 'No testimony yet. The bill has no position.');
/** letterKey(b, h) -> "t-HB1523-<hearing id>": the same id stepsFor gives the letter's step, so a due page and a step name one letter alike. */
// the viewer leads the people who hold a letter (the faces on a chip and the words on its page say "you" first)
export const meFirst = (ids, me) => (me && ids.includes(me) ? [me, ...ids.filter(x => x !== me)] : ids);
export const letterKey = (b, h) => `t-${num(b)}-${h.id}`;

/** letterOf(row, sit, ctx) -> one hearing's letter as the Calendar shows it:
 *  { key, b, h, issue, d, st (parts.js stateOf), open, held, hold (parts.js heldOf, or null), ids (who holds it now), mine (my open step on it,
 *    the one parts.js isOffered offers, or null), planned (plannedLetter:
 *    false for a bill we only monitor or that has no position, with no letter sent: nobody holds it and it is never testimony due),
 *    due (the Capitol's deadline), until (the hearing), at (the time it sits at), when ('team'|'now'|'late'|'done'), tone ('hot'|'amber'|'calm'|'done'|'missed') } */
export function letterOf(r, sit, ctx) {
  const { h, b } = r, d = draftFor(h, b) || null, now = Date.now();
  const st = stateOf(d, b, h) || stateOf(null, b, h);
  const bs = billStep(b, { viewer: ctx.me, d, h }), act = (bs && bs.act) || {};
  const open = st.base !== 'filed' && st.base !== 'missed';
  // a letter approved before HIPHI's position changed is held (parts.js heldOf, staff7's holdFor): its File step is offered to nobody
  // (isOffered, as staff7/calendar.js:202), whoever checks it has Check your testimony instead, and it is with them (R-431 last pass, X1, X9)
  const hold = open && d && st.base === 'ready' ? heldOf({ bill: b, draft: d }, { me: ctx.me }) : null, held = !!hold;
  const mine = open || st.base === 'missed' ? ctx.steps().find(s => OWN.has(s.kind) && isOffered(s) && s.bill?.id === b.id && s.hearing && String(s.hearing.id) === String(h.id)) || null : null;
  const planned = plannedLetter(b, d, mine);
  let ids = !planned ? [] : st.base === 'filed' ? [d?.filed_by].filter(Boolean) : held && hold.checker ? [hold.checker] : [...(bs?.whose?.ids || [])];
  // "whoever leads the bill writes its testimony" (staff7 rule 1 of 14 Nov): only where testimony is planned (orphanItems skips the rest)
  if (!ids.length && open && planned) ids = leadsFor(b).slice(0, 1);
  const due = r.due ?? testimonyDue(h), until = new Date(h.scheduled_at).getTime();
  let at = due, when = 'done';
  if (open && (act.kind === 'late' || st.late)) { at = until; when = 'late'; }
  else if (held) { at = due; when = 'team'; }   // held: the check is due by the Capitol's deadline (parts.js stepAt), never "now"
  else if (open && (mine ? nowOf(mine) : act.kind === 'now')) { at = due; when = 'now'; }   // my step says it as its own page does (parts.js nowOf)
  else if (open && (act.kind === 'hand' || act.kind === 'due') && act.at != null) { at = act.at; when = 'team'; }
  else if (open) when = 'team';
  // my step's tone is the rule's (parts.js toneOf), so the Calendar, Home and the step's page agree; a held letter that is not mine is amber, as
  // its File step is; the team's own time gone ('now') is coral however far the Capitol's deadline is (R-431 F7)
  const tone = !open ? (st.base === 'filed' ? 'done' : 'missed') : mine ? toneOf(mine) : held || when === 'late' ? 'amber' : when === 'now' || at - now < HOT ? 'hot' : 'calm';
  return { key: letterKey(b, h), b, h, issue: r.issue || null, d, st, open, held, hold, ids, mine, planned, due, until, at, when, tone, sit };
}
/** letterStep(L) -> what parts.js's rule reads for one letter: my own step on it, else the letter at its time (held: its bill and draft, so
 *  heldOf names who checks it; the team's time gone: "now"; late: until the hearing). */
export const letterStep = L => L.mine || { at: L.when === 'late' ? L.until : L.at, due: L.due, until: L.until, late: L.when === 'late', hearing: L.h,
  ...(L.held ? { bill: L.b, draft: L.d } : {}), ...(L.when === 'now' ? { act: { kind: 'now' } } : {}) };
/** letterWhen(L, ctx, { short }) -> parts.js stepWhen for one letter: "due today 10:00 AM", "due now: the Capitol’s deadline is today 2:00 PM",
 *  "held until James checks it", "late, still accepted until today 1:10 PM". */
export const letterWhen = (L, ctx, o = {}) => stepWhen(letterStep(L), { me: ctx.me, ...o });

// ---- the week ----
// One model per person, view and week while the steps stay the same (the frame works the steps out again after refresh() and each minute).
const memo = new WeakMap();
/** weekModel(ctx, who, wk) -> { who, wk, thisMon, today, days, letters, sits, dls, asks, empty } for the week starting Monday wk
 *  (or this week). days: Monday to Friday, and a weekend day only when a hearing or a deadline falls on it; each
 *  { d, dls, asks, letters, sits }. Mine leaves out what is not in the person's set (staff7's Mine: their issues' bills and the bills
 *  they lead, follow or hold a step on). */
export function weekModel(ctx, who, wk) {
  const steps = ctx.steps(), key = `${ctx.me?.id}|${who.code}|${wk || ''}`;
  let byKey = memo.get(steps); if (!byKey) { byKey = new Map(); memo.set(steps, byKey); }
  if (byKey.has(key)) return byKey.get(key);
  const q = new URLSearchParams(); if (who.code) q.set('who', who.code); if (wk) q.set('w', wk);
  const m = calendarModel({ me: ctx.me, open: steps, rt: { r: 'calendar', name: 'calendar', id: 'week', parts: ['week'], q }, people: ctx.people || [], phone: false });
  const w = m.weekOf, mon = w.mon, last = addDays(mon, 6), today = ymd(Date.now()), inWk = d => d >= mon && d <= last;
  const thisMon = mondayOf(today);
  // each letter: the Capitol's testimony times that fall in this week (staff7's), placed at the team's time. A letter that is not planned
  // (a bill we only monitor, or with no position: plannedLetter) is left out: its hearing is still in sits, so it shows as a hearing.
  // staff7's own week lists those as testimony times too, though its steps hold none (R-431 fix round, WALKL-1).
  const letters = [];
  for (const g of w.tds) for (const r of g.rows) {
    const L = letterOf(r, g.sit, ctx);
    if (!L.planned) continue;
    let day = shown(ymd(L.at));
    if (L.when === 'late' || (L.open && L.at <= Date.now())) day = inWk(today) ? today : shown(ymd(L.due));   // gone but still doable: today
    if (day < mon) day = mon;   // a team time before this Monday (a weekend deadline): its Monday, the day it serves
    if (day > last) day = shown(ymd(L.due));
    L.day = day; L.sortT = L.when === 'late' || (L.open && L.at <= Date.now()) ? -Infinity : L.at;
    letters.push(L);
  }
  const sits = w.sits.slice();
  const dls = w.dls.slice();
  // the person's own asks for a hearing, on their ask-by day (Mine only, as staff7: a teammate's and Everyone's calendars never link to a step)
  const asks = who.kind === 'mine' && !who.bad ? steps.filter(s => s.kind === 'ask' && s.at != null && inWk(shown(ymd(s.at)))).map(s => ({ s, day: shown(ymd(s.at)) })) : [];
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(mon, i)).map(d => ({
    d,
    dls: dls.filter(r => r.date === d),
    asks: asks.filter(a => a.day === d).map(a => a.s).sort((x, y) => x.at - y.at || x.id.localeCompare(y.id)),
    letters: letters.filter(L => L.day === d).sort((x, y) => x.sortT - y.sortT || x.until - y.until || byNo(x.b, y.b)),
    sits: sits.filter(s => s.day === d).sort((x, y) => x.t - y.t),
  })).filter((x, i) => i < 5 || x.dls.length || x.sits.length);
  const out = { who, wk: mon, thisMon, today, days, letters, sits, dls, asks, empty: !sits.length && !letters.length && !asks.length };
  byKey.set(key, out);
  return out;
}

// ---- one hearing ----
/** hearingModel(ctx, who, id) -> { h, sit, wk, fallback, others } or null when there is no such hearing row. sit is the sitting
 *  (staff7's: one committee, one time) holding this row, with the view's own bills at it (rows); when none of the view's bills are
 *  heard there it is the whole team's (fallback 'everyone'), and when the team tracks none, the agenda's tracked bills as they stand
 *  (fallback 'agenda'). others: the agenda's other tracked bills. */
export function hearingModel(ctx, who, id) {
  const h = (S.hearings || []).find(x => String(x.id) === String(id)), t = h ? new Date(h.scheduled_at).getTime() : NaN;
  if (!h || Number.isNaN(t)) return null;
  const wk = mondayOf(ymd(t)), rowsAt = sittingRows(h), ids = new Set(rowsAt.map(r => String(r.id)));
  const find = wm => wm.sits.find(s => s.rows.some(r => ids.has(String(r.h.id))));
  let sit = find(weekModel(ctx, who, wk)), fallback = '';
  if (!sit && who.kind !== 'all') { sit = find(weekModel(ctx, whoFrom('everyone', ctx), wk)); if (sit) fallback = 'everyone'; }
  if (!sit) {   // a cancelled hearing, or one of bills nobody here follows: the agenda's tracked bills, so the page still says what it is
    const seen = new Set(), rows = [];
    for (const r of rowsAt) { const b = (S.bills || []).find(x => x.id === r.bill_id); if (b && b.tracked !== false && !seen.has(b.id)) { seen.add(b.id); rows.push({ h: r, b, issue: null, due: testimonyDue(r) }); } }
    sit = { key: '', h, t, day: ymd(t), rows: rows.sort((x, y) => byNo(x.b, y.b)) }; fallback = 'agenda';
  }
  const ours = new Set(sit.rows.map(r => r.b.id)), seen = new Set(), others = [];
  for (const r of rowsAt) { const b = (S.bills || []).find(x => x.id === r.bill_id); if (b && b.tracked !== false && !ours.has(b.id) && !seen.has(b.id) && r.status !== 'cancelled') { seen.add(b.id); others.push(b); } }
  return { h, sit, wk, fallback, others: others.sort(byNo), cancelled: h.status === 'cancelled' };
}

// ---- one letter, by its key (t-<number>-<hearing id>) ----
/** dueModel(ctx, who, key) -> { L (letterOf, with its day), wk, hm (hearingModel) } or null. */
export function dueModel(ctx, who, key) {
  const m = /^t-([A-Za-z]+\d+)-(.+)$/.exec(String(key || '')); if (!m) return null;
  const hm = hearingModel(ctx, who, m[2]); if (!hm) return null;
  const r = hm.sit.rows.find(x => num(x.b).toUpperCase() === m[1].toUpperCase()); if (!r) return null;
  const wk = mondayOf(shown(ymd(r.due ?? testimonyDue(r.h))));
  const placed = weekModel(ctx, hm.fallback === 'everyone' ? whoFrom('everyone', ctx) : who, wk).letters.find(x => x.key === key);
  const L = placed || Object.assign(letterOf(r, hm.sit, ctx), { day: shown(ymd(r.due ?? testimonyDue(r.h))) });
  return { L, wk: mondayOf(L.day), hm };
}

// ---- one session deadline ----
/** deadlineModel(ctx, who, key) -> { row ({ key, label, says, date }), touched (the view's bills it touches, at risk first), wk } or null.
 *  The bills are the view's as the Bills door counts them (staff7/bills.js billsFor), and touchMap says which a deadline touches. */
export function deadlineModel(ctx, who, key) {
  const row = sessionDates(null).find(r => r.key === key); if (!row) return null;
  let bills = [];
  try { bills = billsFor(who.bad ? { kind: 'mine', code: '' } : who, ctx.me).bills; } catch (e) { console.error(e); }
  const touched = (touchMap(bills).get(row.key) || []).slice().sort((x, y) => (isAtRisk(y) - isAtRisk(x)) || byNo(x, y));
  return { row, touched, wk: mondayOf(row.date) };
}
