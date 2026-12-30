// Next Up 2: every number the app says, in one place (R-451). Each question gives the list it counts, so a number is always the length of the list behind it, and two pages
// can never say two numbers for one thing. No drawing here. The answers come from the app's own functions (m.js); what they mean stands in SHAPE.md, "Numbers".
//   l     the bills to count among; left out, ours()
//   p     a name, as in M.people()
//   t     hours, 0 is today's midnight
import { S, DEMO } from '../staff6/data.js';
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { happened } from './happened.js';

// The limits of "at risk" and "too much today". They are guesses until a session has tried them, and Nate's to set.
//   HOURS     not filed, and the Capitol closes within this many hours
//   ASK_DAYS  no hearing and nobody asked: the last day to ask is this many days off, or less (1: today or tomorrow)
//   LEAD_DAYS the same, further off, when nobody leads the bill
//   MUCH      this many due today is too much for one person
//   NUDGE     a reminder counts for this many hours: nobody sends a second one meanwhile
export const HOURS = 2, ASK_DAYS = 1, LEAD_DAYS = 7, MUCH = 5, NUDGE = 2;
const REACH = 8;      // on the real tracker the Capitol's lines of this many days come with every load (staff6/data.js, recentEvents)

// Worked out once for each state of the rows, for each person and minute: a list asks the same for every row and every choice of its filter.
let box = { of: null, me: '', at: 0, got: new Map() };
const once = (name, l, f) => { const of = M.state(), me = M.me(), at = Math.floor(M.now() * 60); if (box.of !== of || box.me !== me || box.at !== at) box = { of, me, at, got: new Map() }; if (l) return f(); if (!box.got.has(name)) box.got.set(name, f()); return box.got.get(name).slice(); };

// ---------- our bills ----------
const muted = b => !!S.mutes?.has(b.id);
/** ours(who): alive, of this year, and we do more than monitor. 'me': led, followed or worked on by me, and not muted. A name: the ones that person leads */
export const ours = who => once(`ours:${who || ''}`, null, () => { const y = M.state().year, l = M.working().filter(b => b.year === y); return !who || who === 'all' ? l : who === 'me' ? l.filter(b => M.yoursBill(b) && !muted(b)) : l.filter(b => b.leads.includes(who)); });
const among = l => l || ours();
// The three of them together are always all the bills.
export const need = l => among(l).filter(b => M.stands(b) === 'needs'), have = l => among(l).filter(b => M.stands(b) === 'set'), rest = l => among(l).filter(b => !/^(needs|set)$/.test(M.stands(b)));
/** needs a hearing, and nobody has written down that a chair was asked or has promised one */
export const noAsk = l => need(l).filter(b => !b.ask);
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
 *    ask     no hearing, nobody asked, and the last day to ask is within ASK_DAYS
 *    nolead  the same within LEAD_DAYS, and nobody leads it
 *  who: whoever has it now, by name; none when nobody does */
export const atRisk = l => once('risk', l, () => {
  const now = M.now(), work = new Map(), out = [], names = j => M.people().filter(p => M.has(j, p));
  M.state().jobs.forEach(j => { if (!j.done && !j.soon && TESTIMONY.test(j.kind) && j.h && j.cap > now) work.has(j.bill) ? work.get(j.bill).push(j) : work.set(j.bill, [j]); });
  among(l).forEach(b => {
    const js = (work.get(b.number) || []).sort((x, y) => x.cap - y.cap), late = js.find(K.isLate), filing = !late && js.find(j => j.cap - now <= HOURS), j = late || filing;
    if (j) return out.push({ b, why: late ? 'late' : 'filing', until: j.cap, job: j, who: names(j) });
    if (M.stands(b) !== 'needs' || b.ask) return; const t = M.askDay(b.number); if (t == null) return; const d = M.dayOf(t);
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
 *  kind: floorHouse and floorSenate (passed, to that side), through, hold, stopped, governor, law, veto; and ours: asked, answer, back */
export const moved = (since, l) => {
  const on = l ? new Set(l) : null, y = M.state().year, cares = n => { const b = M.bill(n); return !!b && (on ? on.has(b) : b.year === y && b.position !== 'm'); }, from = DEMO ? M.dayOf(since) : Math.max(M.dayOf(since), -REACH);
  const rows = (S.recentEvents || []).filter(e => { const d = M.dayOf(M.toT(e.occurred_at)); return d >= from && d < 1; });      // happened() takes the rows it is given as they are
  const got = happened(cares, from, 1, { rows, failed: !!S.loadFailed?.includes('what changed lately') });
  return { list: got.list.map(e => ({ b: M.bill(e.bill), at: e.at, kind: e.kind, head: e.head, what: e.what })).sort((a, b) => b.at - a.at), from, state: got.state };
};
