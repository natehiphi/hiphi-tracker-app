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
/** testimony the Capitol already counts as late. Its time is now, whatever the hour until which it is still taken: its dot stands where the road begins */
export const isLate = j => !!j.late || j.kind === 'late', isNow = j => isToday(j) || isLate(j);
/** somebody's things to do, in Next Up 2's own order: what the Capitol closes within two hours, then what is late, then by the clock. The two pages give one answer to "what first" (the walk of 31 December) */
export const things = (p = me()) => C.withYou(p).slice();
/** leads somebody has to choose, but not this week yet */
export const picksLater = (p = me()) => { const on = all(); return M.state().jobs.filter(j => !j.done && j.soon && j.kind === 'assign' && M.has(j, p) && on.includes(j.b)); };
/** hearings somebody has to ask for, but not this week yet: they are on nobody's list, so they are never counted among the things to do. The soonest first */
export const asksLater = (p = me()) => { const on = all(); return M.state().jobs.filter(j => !j.done && j.soon && M.asking(j) && M.has(j, p) && on.includes(j.b)).sort((a, b) => when(a) - when(b)); };

// Which end a line has: a hearing (it runs on), none yet (it ends where it stops), or neither.
export const group = b => { const s = M.stands(b); return s === 'set' ? 0 : s === 'needs' ? 1 : 2; };
export const hearing = b => M.hearingsOf(b.number)[0] || null;
/** the day a line ends when nothing happens; null when it runs on */
export const ends = b => group(b) === 0 || !b.gate || !(b.gate.t < Infinity) || b.gate.t < M.now() ? null : b.gate.t;
/** the step a bill waits for: the reader's own first, else the next of anybody. later: an ask more than a week off, which is on nobody's list yet */
export const step = b => { const j = M.job(b.number); return j && !j.soon ? j : null; };
export const later = b => { const j = M.job(b.number); return j && j.soon ? j : null; };
/** what comes first is first, as in things(): closing within two hours, late, then by the clock */
export const first = b => { const j = step(b), h = hearing(b); return j ? M.closing(j) ? j.cap - 1e6 : j.late || j.behind ? when(j) - 5e5 : when(j) : h ? h.at : M.askDay(b.number) ?? b.gate?.t ?? 9e6; };
/** the order of the lines, from the top: those with a hearing, those that need one by the day they stop, the others; in each, what comes first is first */
export const ordered = l => l.slice().sort((a, b) => group(a) - group(b) || (group(a) === 1 ? a.gate.t - b.gate.t : 0) || first(a) - first(b) || (ends(a) ?? 9e6) - (ends(b) ?? 9e6) || (a.number < b.number ? -1 : 1));

/** the lines of My bills: mine, what was finished on just now (done: by number), and any other bill the reader has a step on, also one that is not among ours (in the practice January some have stopped): Next Up 2 shows that step too */
export const onMine = (done = []) => [...new Set([...mine(), ...done.map(M.bill).filter(b => b && all().includes(b)), ...things().flatMap(cardBills)])];

export const risk = () => C.atRisk(), riskOf = b => C.atRisk().find(r => r.b === b) || null;
/** the days on which lines of this list end, soonest first: [{ id, t, list }], the ones that need a hearing */
export const walls = l => C.byGate(l).filter(g => g.t < Infinity).map(g => ({ id: g.gate.id, t: g.t, list: g.list }));
/** what moved since the last working day, 3 PM, as everywhere in Next Up 2 */
export const since = () => { const t = C.lastDay(); return { t, posted: C.posted(t), moved: C.moved(t).list }; };
/** the team, whoever has the most to do today first, then the most of all */
export const team = () => M.people().map(p => ({ p, jobs: things(p), today: C.today(p).length, much: C.tooMuch(p), leads: C.ours(p).length })).sort((a, b) => b.today - a.today || b.jobs.length - a.jobs.length || b.leads - a.leads || a.p.localeCompare(b.p));
/** the bills that are somebody's: led or followed by them, with a step of theirs now or later, with their testimony at somebody else, or with their question to a chair still open. For the reader that is My bills (nextup2/m.js,
 *  yoursBill), so that a colleague's page shows the same bills as their own */
export const billsOf = p => all().filter(b => b.leads.includes(p) || b.followers.includes(p) || M.jobsFor(b.number).some(j => M.has(j, p) || j.by === p) || b.asked && b.ask?.by === p && !hearing(b));
/** somebody's open job of one of these kinds on a bill, or anybody's */
export const workOf = (b, re, p) => M.jobsFor(b.number).find(j => !j.soon && re.test(j.kind) && (!p || M.has(j, p))) || null;

/** what became of a bill since then, in a few words: the Capitol's or ours */
export const became = m => m.head === 'Sent back' ? `Sent back: ${m.what}` : m.what || m.head;
/** the bills whose testimony for a hearing ahead is approved, by everybody who has to, with who did and when: [{ b, when, say }]. One that still waits for its second approval is not among them: it would stand in two lists that say the opposite */
export const approved = () => all().map(b => ({ b, t: testimony(b) })).filter(x => x.t?.at > 1 && x.t.d?.approved_by).map(({ b, t }) => { const d = t.d, by = [d.approved_by, d.second_approved_by].filter(Boolean).map(M.nameOfId).map(p => p === me() ? 'you' : p), w = d.second_approved_at || d.approved_at; return { b, when: w ? M.toT(w) : M.now(), say: `Approved by ${M.list(by)}${t.at > 2 ? ', and filed' : ', not filed yet'}` }; });
/** the bills whose testimony for a hearing ahead is in */
export const filed = () => all().filter(b => testimony(b)?.at === 3);
/** when something comes next on a bill, whatever it is: a step, a hearing, the last day to ask for one, the day it stops */
export const next = b => { const j = step(b) || later(b), h = hearing(b); return Math.min(j ? (isLate(j) ? M.now() : when(j)) : Infinity, h ? h.at : Infinity, j || h ? Infinity : M.askDay(b.number) ?? Infinity, j || h ? Infinity : b.gate?.t ?? 9e6); };

// ---------- one bill's testimony, whoever has it ----------
const TESTIMONY = /^(write|fix|approve|second|file|late|check)$/;
/** { j, d, h, at, cap, start, filed }: the open step of its testimony, or the testimony that went in for a hearing still ahead. at: which of the four stops it is at (0 written, 1 approved, 2 filed, 3 heard) */
export function testimony(b) {
  const j = M.jobsFor(b.number).find(x => TESTIMONY.test(x.kind) && !x.forAsk && !x.soon), p = !j && M.filedAhead(b)[0], h = hearing(b); if (!j && !p) return null;
  const row = j ? j.h : p.h, sit = M.state().hearings.find(x => x.rows.some(r => r.id === row?.id)) || h, start = row ? M.toT(row.scheduled_at) : sit?.at ?? null, cap = row?.testimony_deadline ? M.toT(row.testimony_deadline) : sit?.due ?? null;
  return { j: j || null, past: p || null, d: j ? j.d : p.draft, sit, start, cap, at: !j ? 3 : /^(write|fix)$/.test(j.kind) ? 0 : /^(approve|second)$/.test(j.kind) ? 1 : 2 };
}
