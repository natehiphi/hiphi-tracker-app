// The careful run's own count (R-440): what each person should have seen in a practice week, and by when.
// Worked out from demo/snapshot.json, demo/weeks.json and the made-up surprises ONLY. It imports nothing else from nextup/, so it can disagree with Next Up.
//   node tools/practice_expect.mjs 2026-02-09          prints JSON
//
// Testimony: one for each bill and committee with a hearing not called off, on a bill with a side other than monitor. It is known at the first stop where the
// hearing's notice is up and the hearing is still ahead. Deadline: the hearing's testimony_deadline, else 24 hours before. A move or a call-off is followed.
// What was due by noon on the week's Monday counts as filed the week before (as world.js begin() does).
// Chairs: bills we SUPPORT that stand before a committee deadline with no hearing known for their committee: the leads should ask, at least 3 days before it
// (or at the first stop it shows, where that day had passed). Triple filing counts only in the first committee, the lateral only before the last one.
// LEFT OUT, on purpose: chair asks for bills we oppose or amend against; asks for a vote after a hearing; a second ask; answers from chairs; which of two
// joint committees' chairs; deadlines more than 14 days after the week's Friday; a second hearing of one bill before the same committee (decision making);
// who gives the approval or the second look (the run checks that somebody's list holds it); positions and choosing a lead (counted, not expected).
import fs from 'node:fs'; import path from 'node:path';
import { SURPRISES, AWAY } from '../nextup/surprises.js';

export const HR = 36e5, DAY = 24 * HR;
export const hasSide = p => !!p && p !== 'monitor';
export const supports = p => p === 'support' || p === 'strongly_support';
/** does this deadline still stand before the bill? Triple filing is about leaving the first of its committees, the lateral about reaching the last one */
export const stillBefore = (d, b) => { const r = b.referrals || []; return /triple/.test(d.key) ? b.committee === r[0] : /lateral/.test(d.key) ? b.committee !== r.at(-1) : true; };
export const deadlineOf = h => h.testimony_deadline ? Date.parse(h.testimony_deadline) : Date.parse(h.scheduled_at) - DAY;
const ymd = t => new Date(t - 10 * HR).toISOString().slice(0, 10), dayEnd = d => Date.parse(`${d}T17:00:00-10:00`);
/** the hearings of one row as a stop at time t knows them: [] before its notice; the made-up late notice, move and call-off applied */
export function seenAt(h, [on, off], billNumber, made, t) {
  const of = kind => made.find(s => s.kind === kind && s.bill === billNumber && s.committee === h.committee && (!s.was || s.was === Date.parse(h.scheduled_at)));
  const late = of('late'), gone = of('moved') || of('cancelled');
  let up = on * HR; if (late && up >= late.from) up = Math.max(up, late.at);
  if (up > t) return [];
  let called = off ? off * HR : Infinity; if (gone && t >= gone.at) called = gone.at;
  const l = [{ id: h.id, committee: h.committee, start: Date.parse(h.scheduled_at), deadline: deadlineOf(h), off: called <= t }];
  if (gone && gone.to && t >= gone.at) l.push({ id: `${h.id}-moved`, committee: h.committee, start: gone.to, deadline: gone.to - DAY, off: false });
  return l;
}
export function expect(snap, wk, week, made = SURPRISES.filter(s => s.week === week)) {
  const stops = wk.weeks[week].map(s => s.at), ini = Object.fromEntries(snap.advocates.map(a => [a.id, a.initials])), leads = {};
  snap.assignments.forEach(a => (leads[a.bill_id] ??= []).push(ini[a.advocate_id]));
  const byId = new Map(snap.bills.map(b => [b.id, b])), states = []; let now = {};
  wk.weeks[week].forEach(s => { for (const [id, x] of Object.entries(s.set)) { const b = byId.get(id); const held = made.some(m => m.bill === b?.bill_number && (m.kind === 'late' ? s.at < m.at && s.at >= m.from : m.kind === 'cancelled' && s.at >= m.at)); if (!held || !now[id]) now[id] = x; } states.push({ ...now }); });
  const billAt = (id, i) => states[i][id] && { ...byId.get(id), ...states[i][id] };
  const items = new Map(), before = [];
  stops.forEach((t, i) => snap.hearings.forEach(h => {
    const b = billAt(h.bill_id, i); if (!b || b.tracked === false || !hasSide(b.position) || !wk.hearings[h.id]) return;
    for (const v of seenAt(h, wk.hearings[h.id], b.bill_number, made, t)) {
      if (v.start <= stops[0]) continue;
      if (i === 0 && !v.off && v.deadline <= stops[1]) before.push(`${b.bill_number}|${v.committee}`);
      const key = `${b.bill_number}|${v.committee}`;
      let it = items.get(key); if (!it) items.set(key, it = { key, bill: b.bill_number, committee: v.committee, leads: leads[h.bill_id] || [], side: b.position, hearings: {}, first: null });
      it.hearings[v.id] = { start: v.start, deadline: v.deadline, off: v.off };
      if (!v.off && v.start > t && it.first === null) it.first = i;
    }
  }));
  const testimony = [], calledOff = [], never = [];
  for (const it of items.values()) {
    if (before.includes(it.key)) continue;
    const live = Object.values(it.hearings).filter(h => !h.off).sort((a, b) => a.start - b.start);
    const row = { key: it.key, bill: it.bill, committee: it.committee, leads: it.leads, side: it.side, first: it.first, hearings: Object.keys(it.hearings), deadline: live[0]?.deadline ?? null, hearing: live[0]?.start ?? null,
      moved: Object.values(it.hearings).some(h => h.off) && !!live.length };
    if (!live.length) calledOff.push(row); else if (it.first === null) never.push(row); else testimony.push(row);
  }
  // hearings whose notice and start both fall between two stops never show as ahead at any stop
  const chairs = new Map(), friday = stops.at(-1);
  stops.forEach((t, i) => snap.bills.forEach(r => {
    const b = billAt(r.id, i); if (!b || b.tracked === false || !supports(b.position) || b.died_at_stage || chairs.has(b.bill_number)) return;
    const d = snap.deadlines.filter(x => x.gates.includes(b.stage) && (!x.chamber || x.chamber === b.chamber) && (!x.bills || x.bills.includes(b.bill_number))
      && !snap.deadlines.some(y => y.replaces === x.key && y.bills?.includes(b.bill_number)) && stillBefore(x, b)).filter(x => x.deadline_date >= ymd(t)).sort((a, c) => a.deadline_date.localeCompare(c.deadline_date))[0];
    if (!d || dayEnd(d.deadline_date) > friday + 14 * DAY || !b.committee) return;
    const known = snap.hearings.some(h => h.bill_id === r.id && h.committee === b.committee && wk.hearings[h.id] && seenAt(h, wk.hearings[h.id], b.bill_number, made, t).some(v => !v.off));
    if (known) return;
    chairs.set(b.bill_number, { bill: b.bill_number, committee: b.committee, leads: leads[r.id] || [], first: i, deadline: d.deadline_date, askBy: dayEnd(d.deadline_date) - 3 * DAY });
  }));
  return { week, stops, away: AWAY[week] || [], approvers: snap.advocates.filter(a => a.is_active !== false && (a.can_approve || a.is_admin)).map(a => a.initials),
    primary: snap.advocates.filter(a => a.is_active !== false && a.can_approve).map(a => a.initials), testimony, calledOff, never, filedBefore: [...new Set(before)], chairs: [...chairs.values()] };
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
  process.stdout.write(JSON.stringify(expect(read('demo/snapshot.json'), read('demo/weeks.json'), process.argv[2] || '2026-02-09')));
}
