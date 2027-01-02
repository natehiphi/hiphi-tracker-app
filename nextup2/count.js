// Next Up 2: every number the app says, in one place (R-451). Each question gives the list it counts, so a number is always the length of the list behind it, and two pages
// can never say two numbers for one thing. No drawing here. The answers come from the app's own functions (m.js); what they mean stands in SHAPE.md, "Numbers".
//   l     the bills to count among; left out, ours()
//   p     a name, as in M.people()
//   t     hours, 0 is today's midnight
import { S, DEMO, DEADLINE_ROWS } from '../staff6/data.js';
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { active } from './build.js';
import { happened } from './happened.js';
import { dayT, ymd, weekday, offDay } from './time.js';
import { own } from './data2.js';
import { camps } from './links.js';

// The limits of "at risk" and "too much today". They are guesses until a session has tried them, and Nate's to set.
//   HOURS     not filed, and the Capitol closes within this many hours
//   ASK_DAYS  no hearing and nobody asked: the last day to ask is this many days off, or less (1: today or tomorrow)
//   LEAD_DAYS the same, further off, when nobody leads the bill
//   MUCH      this many due today is too much for one person
//   NUDGE     a reminder counts for this many hours: nobody sends a second one meanwhile
export const HOURS = 2, ASK_DAYS = 1, LEAD_DAYS = 7, MUCH = 5, NUDGE = 2;
const REACH = 8;      // on the real tracker the Capitol's lines of this many days come with every load (staff6/data.js, recentEvents)
export const FAR = 60;      // nobody is told what moved further back than this many days: the whole log is too slow to read

// Worked out once for each state of the rows, for each person and minute: a list asks the same for every row and every choice of its filter.
let box = { of: null, me: '', at: 0, got: new Map() };
const once = (name, l, f) => { const of = M.state(), me = M.me(), at = Math.floor(M.now() * 60); if (box.of !== of || box.me !== me || box.at !== at) box = { of, me, at, got: new Map() }; if (l) return f(); if (!box.got.has(name)) box.got.set(name, f()); return box.got.get(name).slice(); };

// ---------- our bills ----------
export const muted = b => !!S.mutes?.has(b.id);
/** the coalitions this person helps (advocates.prefs.coalitions: 'all', or a list of ids), and whether a bill is in one of them */
export const helped = () => { const v = own('coalitions'); return new Set(camps().filter(x => v === 'all' || Array.isArray(v) && v.includes(x.id)).map(x => x.id)); };
const inHelped = () => { const on = helped(); return b => (S.billCampaigns?.[b.id] || []).some(id => on.has(id)); };
/** ours(who): alive, of this year, and we do more than monitor. 'me': led, followed or worked on by me, and not muted. 'coalitions': in a coalition I help. A name: the ones that person leads */
export const ours = who => once(`ours:${who || ''}`, null, () => { const y = M.state().year, l = M.working().filter(b => b.year === y); return !who || who === 'all' ? l : who === 'me' ? l.filter(b => M.yoursBill(b) && !muted(b)) : who === 'coalitions' ? l.filter(inHelped()) : l.filter(b => b.leads.includes(who)); });
/** whose bills these are, in front of the word: "Your", "Your coalition’s", "Everyone’s" */
export const whose = who => who === 'me' ? 'Your' : who === 'coalitions' ? helped().size === 1 ? 'Your coalition’s' : 'Your coalitions’' : 'Everyone’s';
/** the bills somebody leads, of ours: the number on Big Picture, on Team, on a teammate's page, in Find and wherever a lead is chosen */
export const leads = p => ours(p);
const among = l => l || ours();
// The three of them together are always all the bills.
export const need = l => among(l).filter(b => M.stands(b) === 'needs'), have = l => among(l).filter(b => M.stands(b) === 'set'), rest = l => among(l).filter(b => !/^(needs|set)$/.test(M.stands(b)));
/** needs a hearing, and nobody has asked the chair yet */
export const unasked = l => need(l).filter(b => !b.ask);
/** ...and nobody has written down that they will */
export const noAsk = l => unasked(l).filter(b => !(id => id && active(id))(M.askTodo(b.raw)?.assignee_id));
/** the ones that need a hearing, by the day they stop without one, soonest first: [{ gate, t, list }] */
export const byGate = l => { const g = new Map(); need(l).forEach(b => { const x = b.gate || { id: '', name: '', t: Infinity }; if (!g.has(x.id)) g.set(x.id, { gate: x, t: x.t, list: [] }); g.get(x.id).list.push(b); }); return [...g.values()].sort((a, b) => a.t - b.t); };

// ---------- people ----------
/** what lies with somebody: the cards on that person's own Next Up. Several bills that are one step for them are one card, and "ask later" is not there yet */
export const withYou = (p = M.me()) => once(`with:${p}`, null, () => M.mine(p));
export const today = p => withYou(p).filter(M.isToday), tooMuch = p => today(p).length >= MUCH;
/** a reminder about this job to this person, still fresh: { by, mine, at }, or null */
export const nudged = (j, p) => { const r = j?.reminded?.[p]; return r && M.now() - r.at < NUDGE ? r : null; };

// ---------- at risk ----------
const TESTIMONY = /^(write|fix|approve|second|file|late)$/;
/** at risk: [{ b, why, until, job?, who }], least time first, yours first when the time is the same.
 *    late    its testimony is late, and the Capitol still takes it
 *    filing  its testimony is not filed, and the Capitol closes within HOURS
 *    ask     no hearing, nobody asked, and the last day to ask is within ASK_DAYS. Once the time to post has passed it is past saving by a reminder: it is due today with whoever asks, and not in this number (SHAPE.md: 8 on 9 February)
 *    nolead  the same within LEAD_DAYS, and nobody leads it
 *  who: whoever has it now, by name; none when nobody does */
export const atRisk = l => once('risk', l, () => {
  const now = M.now(), work = new Map(), out = [], names = j => M.people().filter(p => M.has(j, p));
  M.state().jobs.forEach(j => { if (!j.done && !j.soon && TESTIMONY.test(j.kind) && j.h && j.cap > now) work.has(j.bill) ? work.get(j.bill).push(j) : work.set(j.bill, [j]); });
  among(l).forEach(b => {
    const js = (work.get(b.number) || []).sort((x, y) => x.cap - y.cap), late = js.find(K.isLate), filing = !late && js.find(j => j.cap - now <= HOURS), j = late || filing;
    if (j) return out.push({ b, why: late ? 'late' : 'filing', until: j.cap, job: j, who: names(j) });
    if (M.stands(b) !== 'needs' || b.ask || b.askT?.passed) return; const t = M.askDay(b.number); if (t == null) return; const d = M.dayOf(t);
    if (d <= ASK_DAYS) out.push({ b, why: 'ask', until: t, job: M.jobsFor(b.number).find(M.asking) || null, who: M.askers(b) });
    else if (d <= LEAD_DAYS && !b.leads.length) out.push({ b, why: 'nolead', until: t, job: null, who: [] });
  });
  const me = M.me(); return out.sort((x, y) => x.until - y.until || y.who.includes(me) - x.who.includes(me) || (x.b.num < y.b.num ? -1 : 1));
});

// ---------- since a day ----------
/** our bills that got a hearing on the calendar since then, the soonest hearing first */
export const posted = (since, l) => { const on = new Set(among(l)), out = new Map(), by = M.state().byId; M.hearings().slice().sort((a, b) => a.at - b.at).forEach(h => h.rows.forEach(r => { const b = by.get(r.bill_id); if (b && on.has(b) && r.notice_posted_at && M.toT(r.notice_posted_at) >= since && !out.has(b)) out.set(b, h); })); return [...out.keys()]; };
/** what happened to our bills since then, newest first: { list: [{ b, at, kind, head, what }], from, state }. Bills that stopped or became law meanwhile are among them.
 *  The Capitol's lines carry a day and no hour, so the whole day counts. from: the day the answer really reaches back to, for the page to say; state: '' when all of it is there, 'fail' when it could not be read.
 *  kind: floorHouse and floorSenate (passed, to that side), through, referred (sent to other committees), hold, stopped, governor, law, veto; and ours: asked, answer, back */
export const moved = (since, l) => {
  const on = l ? new Set(l) : null, y = M.state().year, cares = n => { const b = M.bill(n); return !!b && (on ? on.has(b) : b.year === y && b.position !== 'm'); }, from = Math.max(M.dayOf(since), -FAR), here = DEMO || from >= -REACH;
  // Further back than what came with the page: asked for, once, by its days (happened.js), and until it is there the state is 'wait'.
  const rows = here && (S.recentEvents || []).filter(e => { const d = M.dayOf(M.toT(e.occurred_at)); return d >= from && d < 1; });      // happened() takes the rows it is given as they are
  const got = happened(cares, from, 1, here ? { rows, failed: !!S.loadFailed?.includes('what changed lately') } : undefined, true);
  return { list: got.list.map(e => ({ b: M.bill(e.bill), at: Math.min(e.at, M.now()), kind: e.kind, head: e.head, what: e.what })).sort((a, b) => b.at - a.at), from, state: got.state };
};
/** the moment "since Friday" means: 3 PM on the working day before this one, when the Capitol's notices of that day are out. Everybody's number counts from it */
export const lastDay = () => { let d = -1; while (d > -10 && offDay(ymd(d * 24 + 12))) d--; return d * 24 + 15; };
/** hearings of our bills called off, that were set for after then. The data does not say when one was called off, so nobody claims it: [{ b, at, kind, head, what }] */
export const calledOff = (since, l) => { const on = new Set(among(l)), out = new Map(); M.state().hearings.filter(h => h.cancelled && h.at >= since).forEach(h => h.bills.forEach(n => { const b = M.bill(n); if (b && on.has(b) && !out.has(b) && !M.hearingsOf(n).some(x => x.was)) out.set(b, { b, at: Math.min(h.at, M.now()), kind: 'off', head: 'Hearing called off', what: `It was set for ${M.when(h.at)}` }); })); return [...out.values()]; };

// ---------- how a session ends ----------
/** every bill of a year that we do more than monitor, whether it still moves or not. 'me' and 'coalitions': as in ours() */
export const every = (year, who) => { const on = who === 'coalitions' ? inHelped() : null; return M.bills().filter(b => b.year === year && b.position !== 'm' && (who !== 'me' || M.yoursBill(b) && !muted(b)) && (!on || on(b))); };
export const talks = l => l.filter(b => b.stage === 'final' && !M.stillSays(b)), governor = l => l.filter(b => b.stage === 'governor' && !M.stillSays(b)), law = l => l.filter(b => b.stage === 'law'), stopped = l => l.filter(b => b.stage === 'stopped');
/** the number of its Act, where the Capitol's last line gives it. A later line can replace that one, and nothing is guessed: '' then */
export const act = b => /\bAct\s+0*(\d{1,3})\b/.exec(b.raw.last_action || '')?.[1] || '';
/** the Governor's days, counted in working days from the last day of session: the 35th to name the bills that may be vetoed, the 45th to veto. The Legislature's own count is what binds, so the page says "about" */
export const governorDay = (sine, n) => { const y = +String(sine).slice(0, 4), memorial = 31 - (new Date(Date.UTC(y, 4, 31)).getUTCDay() + 6) % 7, seen = d => { const t = dayT(d, 12), w = weekday(t); return ymd(w === 0 ? t + 24 : w === 6 ? t - 24 : t); }, off = new Set([`${y}-05-${memorial}`, seen(`${y}-06-11`), seen(`${y}-07-04`)]); let t = dayT(sine, 12), k = 0; while (k < n) { t += 24; if (weekday(t) % 6 && !off.has(ymd(t))) k++; } return t; };
/** season(): which part of the year it is, for the words of Big Picture: { key, year, ... }
 *    session   hearings are held                       talks     House and Senate agree on one version; by: the day they must have
 *    governor  the session is over, and bills of ours wait for the Governor; list, veto: the two days
 *    between   nothing moves; opens: when the next session does, or null.  year: the session all this is about */
export function season() {
  const y = M.state().year, now = M.now(), day = k => DEADLINE_ROWS.find(r => r.key === k && !r.replaces)?.deadline_date, over = M.season().over, last = !over || M.ended() ? y : y - 1;
  const sine = (S.sessionCal || []).find(c => +c.session_year === last)?.sine_die || (last === y ? day('sine_die') : null), end = sine ? dayT(sine) : null;
  if (over || end != null && end < now) { const list = sine ? governorDay(sine, 35) : 0, veto = sine ? governorDay(sine, 45) : 0; return veto && M.dayOf(now) <= M.dayOf(veto) && every(last).some(b => b.stage === 'governor') ? { key: 'governor', year: last, list, veto } : { key: 'between', year: last, ended: end, opens: M.season().opens }; }
  const back = day('second_crossover'); if (back && dayT(back) < now) { const by = day('final_decking'); return { key: 'talks', year: y, by: by && dayT(by) >= now ? dayT(by) : end }; }
  return { key: 'session', year: y };
}
/** past(year, who): the deadlines that have gone, the latest first: [{ gate, t, made, fell }]. made: the bills that got past it, also the ones that stopped only later; fell: the ones it stopped */
export const past = (year, who) => { const now = M.now(), all = every(year, who).filter(b => !M.stillSays(b)), dead = b => b.stage === 'stopped', gates = M.allGates().filter(g => g.last < now); return gates.map((g, i) => ({ gate: g, t: g.last, made: all.filter(b => !dead(b) || b.over != null && b.over > g.last + 12), fell: all.filter(b => dead(b) && b.over != null && b.over <= g.last + 12 && b.over > (gates[i - 1]?.last ?? -Infinity) + 12) })).reverse(); };
