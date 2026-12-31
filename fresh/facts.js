// The fresh design (R-451, stage 4): what the road knows. Nothing is drawn here, and nothing is counted here either: every list is Next Up 2's own (nextup2/count.js and m.js, imported, never
// copied), so a number on this page is the number there. Times are Next Up 2's too: hours since midnight today in Hawaiʻi.
import * as M from '../nextup2/m.js';
import * as C from '../nextup2/count.js';
import { S } from '../staff6/data.js';

export { M, C };
export const me = () => M.me(), ini = () => S.me?.initials || '';
export const all = () => C.ours(), mine = () => C.ours('me');
/** one card of somebody's list: the same step for several bills is one thing to do, as on Next Up. The bills of a card, its own first */
export const cardBills = j => [j.b, ...(j.more || []).map(x => x.b)];
export const when = j => M.due(j).t, isToday = M.isToday;
/** somebody's things to do by the clock, the first one first: on the road the first dot from the left is what to do now */
export const things = (p = me()) => C.withYou(p).slice().sort((a, b) => when(a) - when(b) || a.cap - b.cap);

// Which end a line has: a hearing (it runs on), none yet (it ends where it stops), or neither.
export const group = b => { const s = M.stands(b); return s === 'set' ? 0 : s === 'needs' ? 1 : 2; };
export const hearing = b => M.hearingsOf(b.number)[0] || null;
/** the day a line ends when nothing happens; null when it runs on */
export const ends = b => group(b) === 0 || !b.gate || !(b.gate.t < Infinity) ? null : b.gate.t;
/** the step a bill waits for: the reader's own first, else the next of anybody. later: an ask more than a week off, which is on nobody's list yet */
export const step = b => { const j = M.job(b.number); return j && !j.soon ? j : null; };
export const later = b => { const j = M.job(b.number); return j && j.soon ? j : null; };
const first = b => { const j = step(b), h = hearing(b); return j ? when(j) : h ? h.at : M.askDay(b.number) ?? b.gate?.t ?? 9e6; };
/** the order of the lines, from the top: those with a hearing, those that need one by the day they stop, the others; in each, what comes first is first */
export const ordered = l => l.slice().sort((a, b) => group(a) - group(b) || (group(a) === 1 ? a.gate.t - b.gate.t : 0) || first(a) - first(b) || (ends(a) ?? 9e6) - (ends(b) ?? 9e6) || (a.number < b.number ? -1 : 1));

export const risk = () => C.atRisk(), riskOf = b => C.atRisk().find(r => r.b === b) || null;
/** the days on which lines of this list end, soonest first: [{ id, t, list }], the ones that need a hearing */
export const walls = l => C.byGate(l).filter(g => g.t < Infinity).map(g => ({ id: g.gate.id, t: g.t, list: g.list }));
/** what moved since the last working day, 3 PM, as everywhere in Next Up 2 */
export const since = () => { const t = C.lastDay(); return { t, posted: C.posted(t), moved: C.moved(t).list }; };
/** the team, whoever has the most to do today first, then the most of all */
export const team = () => M.people().map(p => ({ p, jobs: things(p), today: C.today(p).length, much: C.tooMuch(p), leads: C.ours(p).length })).sort((a, b) => b.today - a.today || b.jobs.length - a.jobs.length || b.leads - a.leads || a.p.localeCompare(b.p));
/** the bills one person leads or has a step on now */
export const billsOf = p => all().filter(b => b.leads.includes(p) || M.jobsFor(b.number).some(j => !j.soon && M.has(j, p)));

// ---------- one bill's testimony, whoever has it ----------
const TESTIMONY = /^(write|fix|approve|second|file|late|check)$/;
/** { j, d, h, at, cap, start, filed }: the open step of its testimony, or the testimony that went in for a hearing still ahead. at: which of the four stops it is at (0 written, 1 approved, 2 filed, 3 heard) */
export function testimony(b) {
  const j = M.jobsFor(b.number).find(x => TESTIMONY.test(x.kind) && !x.forAsk && !x.soon), p = !j && M.filedAhead(b)[0], h = hearing(b); if (!j && !p) return null;
  const row = j ? j.h : p.h, sit = M.state().hearings.find(x => x.rows.some(r => r.id === row?.id)) || h, start = row ? M.toT(row.scheduled_at) : sit?.at ?? null, cap = row?.testimony_deadline ? M.toT(row.testimony_deadline) : sit?.due ?? null;
  return { j: j || null, past: p || null, d: j ? j.d : p.draft, sit, start, cap, at: !j ? 3 : /^(write|fix)$/.test(j.kind) ? 0 : /^(approve|second)$/.test(j.kind) ? 1 : 2 };
}
