// Next Up 2: what the app knows, with no drawing in it. The screens ask M what to show; what a person can do is in act.js.
// The questions are the prototype's (backend docs/requests/R-436/proto/model.js); the answers come from the real rows (build.js), on the real clock.
import { S as db, DB, DEMO, advocate, heldFor, askerOf } from '../staff6/data.js';
import { approves, isAskNote, whenAt, filerOf, isDecision as isDecisionRow, draftHearing, carryIdle, introYear } from '../staff6/model.js';
import { soon } from './soon.js';
import * as time from './time.js';
import { holidayOf } from './time.js';
import { build, cm, together, legislators as legsNow, allCommittees, nameOfId, idOf, personOf, active, reads, seconds, named as namedIn, stands, spaced, seasonOf, keyOf, titled, askTodo, missed, workday, noneFor, spotSay, NONE, AFTER, nudgeAsks, ready, lateForOne, sparesSecond, near, holderNow } from './build.js';
import { can, ONE_APPROVAL_HOURS } from './can.js';
export const toT = time.toT;
import { store, mine as own, saveMine } from './keep.js';
import * as words from './words.js';
import * as C from './count.js';      // read when it is asked for, never while the files start: count.js needs this one first
import { inPlace, isAway, filerNow, backTo, awayOf, endOf } from './away.js';
import { forMe } from './reach.js';
export { isAway };
const { now, dayOf, date, day, when, left, dayOnly, time: clockTime } = time;

export const POSITION = { null: 'No position yet', 2: 'Strongly support', 1.5: 'Support with changes', 1: 'Support', 0: 'Neutral', '-1': 'Oppose', '-2': 'Strongly oppose', m: 'Monitor' };
export const STANCE = { 2: 'Yes', 1: 'Leaning yes', 0: 'Unknown', '-1': 'Leaning no', '-2': 'No' };
export const ISLANDS = ['Hawaiʻi Island', 'Maui', 'Kauaʻi', 'Oʻahu'];
export const list = (l, w = 'and') => l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} ${w} ${l[l.length - 1]}`;
const uniq = a => [...new Set(a)];
// Who could do it, in words. Three: all of them, the ones it belongs to first. More: two of them, and how many more there are.
const rank = p => { const a = personOf(p); return !a ? 3 : a.can_approve ? 0 : a.is_admin ? 1 : 2; };
export const any = l => { if (l.length < 3) return list(l, 'or'); const s = l.slice().sort((a, b) => rank(a) - rank(b)); return s.length === 3 ? list(s, 'or') : `${s.slice(0, 2).join(', ')} or ${s.length - 2} more`; };

// ---------- state, change and undo ----------
let S = { bills: [], jobs: [], hearings: [], notes: [], stances: {}, messages: [], gates: [], byKey: new Map(), byId: new Map() }, log = [], seq = 0, busy = 0, late = false;
const listeners = [], tell = why => listeners.forEach(f => f(why));
/** refresh(): worked out again from the rows as they are now, and drawn. While somebody's own change is being saved it waits for it. */
export const refresh = why => { if (busy) { late = true; return; } time.dawn(); S = build(); unreadNow = null; tell(why); };
/** hold(fn): runs a change that takes a moment; what others did meanwhile is drawn after it */
export const hold = async fn => { busy++; late = false; try { return await fn(); } finally { busy--; } };
/** commit(e): a change that was saved is written down for Undo, and everything is worked out again */
export const commit = e => { if (e && !log.includes(e)) { e.n = ++seq; e.who = me(); e.at = now(); log.push(e); } time.dawn(); S = build(); unreadNow = null; tell('own'); return e; };
export const forget = e => { log = log.filter(x => x !== e); };
export const saving = () => busy > 0;
/** Undo is offered while the tracker can really take it back, and nothing newer was done to the same thing. */
export const canUndo = e => !!e && !!e.back && log.includes(e) && !(e.until && Date.now() > e.until) && !log.some(x => x.n > e.n && x.on && x.on === e.on);

// ---------- who and which ----------
export const me = () => db.me ? nameOfId(db.me.id) : '', meId = () => db.me?.id;
export const people = () => (db.advocates || []).filter(a => a.is_active !== false).map(a => nameOfId(a.id)).sort((a, b) => a.localeCompare(b));
const row = n => S.byKey.get(n) || S.byId.get(n) || null;
export const bill = row, committee = c => cm(c), committees = allCommittees, legislator = id => legsNow()[id] || null, legs = () => Object.values(legsNow());
const openJobs = () => S.jobs.filter(j => !j.done), first = (a, b) => due(a).t - due(b).t;
/** job(id), or a bill's own next job when it is given a bill */
export const job = k => openJobs().find(j => j.id === k && j.ids.length) || openJobs().filter(j => j.bill === k && j.ids.length).sort((a, b) => a.soon - b.soon || mineFirst(b) - mineFirst(a) || first(a, b))[0] || null;
const mineFirst = j => j.ids.includes(meId()) ? 1 : 0;
export const jobsFor = n => openJobs().filter(j => j.bill === n).sort(first), anyJob = id => S.jobs.find(j => j.id === id) || (S.tell || []).find(j => j.id === id) || null;
/** bills where a chair said no and nobody has told the team yet: shaped like jobs, and on nobody's list */
export const tellTeam = () => (S.tell || []).slice().sort((a, b) => a.cap - b.cap);
export const nameOf = n => row(n)?.name || S.known?.get(n) || n;
export const isLead = (b, who) => b.leads.includes(who || me()), follows = b => b.followers.includes(me()) && !isLead(b);
export const leadsOf = b => !b.leads.length ? 'No lead' : list((isLead(b) ? ['You'] : []).concat(b.leads.filter(p => p !== me()))), leadSays = b => !b.leads.length ? 'No lead' : `${leadsOf(b)} ${b.leads.length > 1 || isLead(b) ? 'lead' : 'leads'}`;
/** whose job it is. who(j): me, or everybody who could do it, in words; others(j): who else could; holder(j): them, in words */
// has(j): it is on my list. may(j): its buttons work for me, whosever list it is on.
export const may = (j, who = me()) => !!j && (j.may || j.ids).includes(idOf(who));
export const has = (j, who = me()) => j.ids.includes(idOf(who)), who = j => has(j) ? me() : any(j.ids.map(nameOfId)) || null;
export const others = j => j.done ? [] : j.ids.map(nameOfId).filter(p => p !== me()).sort((a, b) => rank(a) - rank(b)), holder = j => any(others(j)) || who(j);
// Who a letter goes to if this writer sends it now. One answer for the Send button, Team, the line after sending and who is told it is late: near the deadline it is more people (R-440).
export const goesTo = (j, writer) => { const d = { ...(j?.d || {}), submitted_by: writer }; return inPlace(reads(d, j?.h || null, near(j?.h)), j?.b, d, j?.h).map(nameOfId); };
/** who a letter goes to for approval, by the rule the tracker enforces: never the writer, and somebody other than you is said first */
export const approver = j => { const l = goesTo(j, meId()), o = l.filter(p => p !== me()); return any(o.length ? o : l) || 'an approver'; };

/** who could approve the letter somebody else is still working on, you said first */
/** a letter you sent for approval that is not approved for good yet: it can be taken back to change, also while it waits for the second look, and when it no longer has to because it is late (R-440) */
/** your own letter, with the others who approve: you may still approve it yourself, where the live rule lets you */
/** who hears of it when nobody else on the bill would: whoever asked the chair, else somebody who approves */
export const tellFirst = b => [b.ask?.byId && active(b.ask.byId) ? nameOfId(b.ask.byId) : null, ...goesTo(null, meId())].find(p => p && p !== me()) || '';
export const canSelf = j => !!j && j.kind === 'approve' && !!j.alsoOwn && !has(j) && may(j) && j.d?.submitted_by === meId();
export const canRecall = j => !!j && (/^(approve|second)$/.test(j.kind) || (/^(file|late)$/.test(j.kind) && j.one)) && !!j.d && /^(review|second_review)$/.test(j.d.status) && j.d.submitted_by === meId();
/** who files a letter once it is approved, while others still read it */
// own: whose it is to file (sent for somebody who was away: theirs, once they are back); ids: who will really have it, somebody away stood in for. In words: you, when you are one of them.
export const filers = j => { if (!j || !/^(approve|second)$/.test(j.kind) || !j.d) return null; const g = can.fileNext && store.given['next:' + j.d.id], has = g ? g.to : filerOf(j.d), whose = g || !has ? [] : backTo(j.d, j.b, has), own = whose[0] || has; return own ? { own, ids: filerNow(whose.length ? whose : [own], j.b, j.d) } : null; };
export const filesNext = j => { const f = filers(j); if (!f) return null; const l = f.ids.map(nameOfId); return l.includes(me()) ? me() : any(l); };
export const readers = j => { const l = goesTo(j, j.ids[0]); return any((l.includes(me()) ? ['you'] : []).concat(l.filter(p => p !== me()))); };

// ---------- the kinds of job, in the words the screens use ----------
// out: the main button opens something outside (the Capitol's site, a Google Doc, an email) and the second one says it is done.
export const KIND = { file: 'File the testimony', late: 'File the testimony', check: 'Did it go in?', assign: 'Choose who leads it', fix: 'Fix it and send it back', write: 'Write the testimony', approve: 'Approve the testimony', second: 'Give it a second look', ask: 'Ask for a hearing', vote: 'Ask for a vote', position: 'Choose our side', no: 'Tell the team' };
// "Ask Chair Lee for a hearing"; two chairs by both names, or only the one who has not been asked yet: nobody is asked twice (Nate, 26 Dec 2026).
const askTitle = j => { const l = chairsTo(j.b).map(x => x?.last).filter(Boolean), who = !l.length ? 'the chair' : `${l.length > 1 ? 'Chairs' : 'Chair'} ${list(l)}`; return `Ask ${who} for a ${j.kind === 'vote' ? 'vote' : 'hearing'}`; };
// Whose testimony: several on one line by different people is nobody's name.
const approveTitle = j => { const w = j.d?.submitted_by; return !w || (j.more || []).some(x => x.d?.submitted_by !== w) ? KIND.approve : w === meId() ? 'Approve your testimony' : `Approve ${nameOfId(w)}’s testimony`; };
export const titleOf = j => j.kind === 'approve' ? approveTitle(j) : j.kind === 'ask' || j.kind === 'vote' ? askTitle(j) : j.kind === 'no' ? askSays(j.b) : KIND[j.kind];
export const kind = j => {
  const k = j.kind, title = titleOf(j), to = k === 'fix' || k === 'write' ? approver(j) : '', ask = { title, main: 'Email the chair', second: 'Mark as asked', done: 'Asked', out: 'email' };
  return ({ file: { title, main: 'File at the Capitol', second: 'Mark as filed', done: 'Filed', out: 'capitol' }, late: { title, main: 'File at the Capitol', second: 'Mark as filed', done: 'Filed', out: 'capitol' }, check: { title, main: 'Yes, it went in', second: 'No, it did not', done: 'Filed' },
    fix: { title, main: 'Open the testimony', second: `Send to ${to} again`, done: `Sent to ${to}`, out: 'letter' }, write: j.nodoc ? { title, main: 'Start the testimony', done: 'Testimony started' } : { title, main: 'Open the testimony', second: `Send to ${to}`, done: `Sent to ${to}`, out: 'letter' },
    approve: { title, main: 'Approve', second: 'Ask for a change', done: 'Approved' }, second: { title, main: 'Looks good', second: 'Ask for a change', done: 'Looks good' }, ask, vote: ask, no: k === 'no' ? { title, main: 'Tell the team', second: noWord(j), done: 'Told' } : null, position: { title, main: 'Choose it', done: 'Chosen' }, assign: { title, main: 'Choose it', done: 'Chosen' } })[k]; };
/** the letter was written for a side we are no longer on, and the next step would send it on or in: read it first */
export const turned = j => j.wrote !== undefined && /^(approve|second|file|late)$/.test(j.kind);
/** a chair's answer is written down, or, when all of them have answered, changed */
const noWord = j => j.kind !== 'no' ? '' : chairsOf(j.b).every(id => told(wordOf(j.b, id))) ? 'Change their answer' : 'Write down their answer';
export const asking = j => j.kind === 'ask' || j.kind === 'vote';

// ---------- the questions ----------
/** The time to show: when to hand it on while that is still ahead, else the Capitol's. A letter can be sent until its hearing starts. */
export const due = j => j.team && j.team > now() ? { t: j.team, whose: 'team', then: j.cap } : { t: j.cap, whose: 'capitol', then: null };
export const isToday = j => dayOf(due(j).t) <= 0;
// One line, not many: the same ask to the same chair or chairs with the same last day, and the same step at the same hearing.
const lineKey = j => j.kind === 'ask' || j.kind === 'vote' ? `${j.kind}|${chairsTo(j.b).map(l => l?.id).join() || j.code}|${dayOf(j.cap)}` : j.h ? `${j.kind}|${j.h.committee}@${j.h.scheduled_at}` : j.id;
// First what the Capitol closes within two hours, the soonest first: after that nobody can put it right. Then what is late, then by the time to hand it on (R-451, FINDINGS 1: a letter that closed in an hour stood small beside one that was only behind).
/** the Capitol closes within HOURS (count.js), and it is a job that has to be done before that: not an ask for a hearing, nor a look whether something went in */
export const closing = j => !/^(ask|vote|check|no)$/.test(j.kind) && !j.done && j.cap > now() && j.cap - now() <= (C.HOURS ?? 2);
const lateNo = j => j.late || j.behind ? 0 : 1, order = (a, b) => (closing(a) ? 0 : 1) - (closing(b) ? 0 : 1) || (closing(a) ? a.cap - b.cap : 0) || lateNo(a) - lateNo(b) || first(a, b);
export const mine = p => { const id = idOf(p), lines = new Map(); openJobs().filter(j => !j.soon && j.ids.includes(id)).sort(order).forEach(j => { const k = lineKey(j); lines.has(k) ? lines.get(k).push(j) : lines.set(k, [j]); });
  // The line's first job carries the others. Only my own lists are written on the jobs themselves; a teammate's is read off a copy.
  return [...lines.values()].map(([j, ...more]) => { if (id === meId()) { more.forEach(x => { x.more = []; }); j.more = more; return j; } return more.length ? Object.create(j, { more: { value: more, enumerable: true } }) : j; }); };
const put = () => { const o = own(), d = time.ymd(now()); if (o.day !== d) { o.day = d; o.put = []; } return o.put; };
export const nextUp = () => { const l = mine(me()), p = put(); return l.filter(j => !p.includes(j.id)).concat(p.map(k => l.find(j => j.id === k)).filter(Boolean)); };
/** a job on my list, also one that stands under another in a line */
export const inLine = id => { for (const j of nextUp()) { if (j.id === id) return j; const x = (j.more || []).find(y => y.id === id); if (x) return x; } return null; };
/** the jobs that share a line with this one, itself first */
export const lineOfJob = id => { const j = nextUp().find(x => x.id === id || (x.more || []).some(y => y.id === id)); if (!j) return []; const l = [j, ...(j.more || [])]; return l.filter(x => x.id === id).concat(l.filter(x => x.id !== id)); };
export const isPut = id => put().includes(id), pick = id => { const o = own(); if (put().includes(id)) { o.put = o.put.filter(x => x !== id); saveMine(); } };
const WHAT = { second: 'for a second look', approve: 'to approve', file: 'to file', late: 'to file', check: 'to say if it went in', ask: 'to ask for a hearing', vote: 'to ask for a vote', write: 'to write', fix: 'to fix', position: 'to choose our side', assign: 'to choose who leads it', no: 'to tell the team' };
// What you handed on, and what is on a bill you lead: it is with somebody else now.
const minded = j => !j.soon && j.ids.length && !has(j) && (j.by === me() || j.b.leadIds.includes(meId()));
export const waiting = () => { const g = {}; openJobs().filter(minded).sort(first).forEach(j => { const k = `${who(j)}|${WHAT[j.kind]}`; (g[k] = g[k] || []).push(j); }); return Object.keys(g).map(k => ({ who: k.split('|')[0], what: k.split('|')[1], jobs: g[k] })); };
export const dueToday = () => openJobs().filter(j => !j.soon && j.ids.length && dayOf(due(j).t) <= 0).sort((a, b) => due(a).t - due(b).t);
/** testimony you sent whose Capitol deadline passed today, not filed yet: it is said until the day is out (R-440: the countdown jumped to another bill and said nothing of this one) */
export const shutToday = j => !!j.late && !!j.h?.testimony_deadline && dayOf(toT(j.h.testimony_deadline)) === 0 && j.d?.submitted_by === meId();
export const notYet = j => ({ approve: 'not approved yet', second: 'no second look yet', write: 'not sent yet', fix: 'not fixed yet' })[j.kind] || 'not filed yet';
// First what still has a time today, then what passed it today and is taken until tomorrow, then the rest: one that is past never hides the minutes left on another (R-440).
const byToday = j => dayOf(j.cap) <= 0 ? 0 : shutToday(j) ? 1 : 2;
export const outFirst = (a, b) => byToday(a) - byToday(b) || a.cap - b.cap;
/** the one that passed today, when the countdown shown is another's: a quiet line says what became of it */
export const passed = (l, shown) => l.find(j => j !== shown && shutToday(j));
export const stillOut = () => openJobs().filter(j => minded(j) && !asking(j) && !/^(check|no)$/.test(j.kind) && (dayOf(j.cap) <= 0 || shutToday(j))).sort(outFirst);
export const doneToday = () => log.filter(e => e.finish && e.who === me() && dayOf(e.at) === 0);
export const logOf = () => log;
/** how many jobs a person has, counted by bill: one line of several is several. The same number wherever a person's jobs are counted; the front page counts its lines (R-440) */
export const jobCount = p => mine(p).reduce((n, j) => n + 1 + (j.more?.length || 0), 0);
// ---------- a reminder ----------
/** late or due today, so worth a word. Did it go in? has no deadline to chase */
export const dueNow = j => j.kind !== 'check' && !j.done && !j.soon && (j.late || j.behind || isToday(j));
/** what one message to this person names: the job it was pressed on and everything else of theirs that is late or due today, the one due first first */
export const toNudge = (j, p) => { const id = idOf(p); if (j.kind === 'check') return [j]; return openJobs().filter(x => x.id !== j.id && x.ids.includes(id) && !has(x) && dueNow(x) && dayOf(x.cap) === dayOf(j.cap)).concat(j).sort((a, b) => a.cap - b.cap); };
/** 'Kris reminded Jaylen, 12:02 PM', or '' when nobody has since the last working day began */
export const remindedSays = (j, p, them = p) => { const r = j.reminded?.[p]; return r ? `${r.mine ? 'You' : r.by} reminded ${them}, ${dayOf(r.at) ? when(r.at) : clockTime(r.at)}` : ''; };
export const toneOf = j => { if (!has(j)) return j.ids.length ? 'mate' : 'nobody'; const d = dayOf(due(j).t); return nextUp()[0] === j ? 'now' : d <= 0 ? 'today' : d < 5 ? 'later' : 'far'; };
export const behind = () => openJobs().filter(j => j.behind && j.ids.length && j.cap > now()).sort((a, b) => a.cap - b.cap);
export const whyBehind = j => { if (j.late) return `${j.h?.testimony_deadline ? `The deadline was ${when(toT(j.h.testimony_deadline))}. ` : ''}The Capitol takes it until the hearing`; const t = j.missed; if (t == null) return ''; const by = dayOf(t) === 0 ? `by ${clockTime(t)}` : dayOf(t) === -1 ? `by ${clockTime(t)} yesterday` : `by ${date(t)}`; return j.kind === 'approve' || j.kind === 'second' ? `Was meant to be read ${by}` : j.kind === 'position' || j.kind === 'assign' ? `Was meant to be chosen ${by}` : `Was meant to be sent on ${by}`; };
/** by when, inside a sentence. "Did it go in?" has no deadline: its hearing is what is said, and the day its picture shows (seen) */
export const byWords = j => j.kind === 'check' ? `heard ${when(j.start)}` : `${j.kind === 'late' ? 'until' : 'by'} ${when(due(j).t)}`, seen = j => j.kind === 'check' ? j.start : due(j).t;
/** a job's title inside a sentence: only its first letter is lowered, names keep theirs */
export const lowTitle = j => { const t = titleOf(j); return t.charAt(0).toLowerCase() + t.slice(1); };
const alive = b => b.stage !== 'stopped' && b.stage !== 'law', wanted = b => alive(b) && b.position !== 'm';
export const chamberLegs = ch => Object.values(legsNow()).filter(l => l.chamber === ch).sort((a, b) => a.sort.localeCompare(b.sort)).map(l => l.id);
export const live = () => S.bills.filter(alive), working = () => S.bills.filter(wanted), noLead = () => S.bills.filter(b => !b.leads.length && wanted(b)), watched = () => S.bills.filter(b => alive(b) && b.position === 'm');
export const hearings = () => S.hearings.filter(h => !h.cancelled && h.at > now()), hearing = id => S.hearings.find(h => h.id === id) || null, hearingsOf = n => hearings().filter(h => h.bills.includes(n)), pastHearings = n => S.hearings.filter(h => h.bills.includes(n) && (h.cancelled || h.at <= now()));
export const roomSay = h => h && h.room ? (/^[\d]+[A-Z]?$/i.test(h.room) ? `room ${h.room}` : h.room) : 'room not set yet';
export const movedFrom = h => h && h.was ? `Moved from ${date(h.was.at)}, ${clockTime(h.was.at)}${h.was.room !== h.room && h.was.room ? `, ${roomSay(h.was)}` : ''}` : '';
export const lost = n => hearingsOf(n).length ? null : S.hearings.filter(h => h.cancelled && h.bills.includes(n) && h.at > now() - 14 * 24).pop() || null, lostSays = n => { const h = lost(n); return h ? `The hearing ${day(h.at)} ${clockTime(h.at)} was cancelled` : ''; };
export const stopName = codes => { const l = codes.map(c => cm(c)); return l.length ? `${l[0].chamber} ${together(l.map(c => c.name))}`.trim() : ''; };
export const place = b => b.stage === 'floor' ? `Full ${b.chamber}` : b.stage === 'final' ? 'House and Senate talks' : b.stage === 'governor' ? 'With the Governor' : b.stage === 'law' ? 'It is law' : b.at.length ? stopName(b.at) : b.unknown ? 'Just added' : b.stage === 'second' ? `${b.chamber}, no committee yet` : b.chamber;
/** Off our list again: only a bill the public does not see, with no letter on its way. The public's side is set in Staff v6. */
export const canDrop = n => { const b = row(n); return !!b && !b.raw.is_public && !jobsFor(n).some(j => j.d && !j.done) && !(db.drafts?.[b.raw.id] || []).some(d => !/^(draft|cancelled)$/.test(d.status)); };
export const mineToo = n => { const b = row(n); return !!b && (isLead(b) && b.position !== 'm' || openJobs().some(j => j.bill === b.number && (has(j) || j.by === me()))); };
/** Whose move is it: yours, mate, capitol, watch (we only monitor it) or stopped. One answer, used for the colour everywhere. */
export const whose = n => { const b = row(n), j = job(n); return !b || !alive(b) ? { tone: 'stopped' } : j && !j.soon ? (has(j) ? { tone: 'yours', job: j } : { tone: 'mate', who: who(j), job: j }) : { tone: b.position === 'm' ? 'watch' : 'capitol' }; };
/** A hearing still to be asked for, with time left: it is in nobody's Next Up yet, and it is somebody's all the same. moveOf says so where a bill is looked at by itself. */
export const toAsk = n => { const j = job(n); return j && j.soon && asking(j) ? j : null; };
export const moveOf = n => { const j = toAsk(n); return !j ? whose(n) : has(j) ? { tone: 'yours', job: j } : { tone: 'mate', who: who(j), job: j }; };
/** the same idea by the same short name, still moving, when this one has stopped and is no official twin of it */
export const namesake = b => S.bills.find(x => x !== b && x.year === b.year && alive(x) && x.name === b.name) || null;
/** a bill still in its first chamber with no hearing: what is missing */
export const noneYet = b => b.unknown ? 'Just added' : b.stage === 'second' && b.gate?.missed && !b.heard ? `Its last day was ${date(b.gate.t)}` : b.stage === 'second' && !b.at.length ? 'No committee yet' : 'No hearing yet';
/** how far a bill has come, in a sentence: said beside the stops, which only show it */
/** the year a bill was carried over from when it has not moved since (R-388: not revived until it does), else null. Where it stood is then not where it is under way. */
export const idleSince = b => soon.path && b && !b.unknown && b.stage !== 'stopped' && b.stage !== 'law' && carryIdle(b.raw) ? introYear(b.raw) : null;
/** what is said of such a bill past its committees, where one that moves is in its last talks, waits for the vote or is with the Governor. '' for the others */
export const stillSays = b => /^(final|floor|governor)$/.test(b.stage) && idleSince(b) ? `No movement since ${idleSince(b)}` : '';
export const farSay = b => b.stage === 'final' ? 'Passed the House and the Senate, which are agreeing on one version' : !/^(second|floor)$/.test(b.stage) || b.unknown ? '' : b.chamber !== b.own ? `Passed the ${b.own}, now in the ${b.chamber}` : `In the ${b.own}, where it began`;
/** the subjects the tracker sorts its issues under, each with the bills we work on that are alive */
const subjectsOf = b => new Set(b.issues.flatMap(i => [i.category].concat((db.issueCats || []).filter(x => x.issue_id === i.id).map(x => x.category))).filter(Boolean));
export const inSubject = (b, k) => subjectsOf(b).has(k);
export const subjects = () => (db.categories || []).map(c => { const t = String(c.name || '').replace(/\s*&\s*/g, ' and ').toLowerCase(); return { key: c.key, name: t.charAt(0).toUpperCase() + t.slice(1), about: c.description || '', n: S.bills.filter(b => b.year === S.year && wanted(b) && inSubject(b, c.key)).length }; }).filter(c => c.n);
/** where an ask stands, in a few words: with two chairs, one answer is said as one */
export const askSays = b => { const all = chairsOf(b), w = all.map(id => (b.ask?.each[id] || {}).word), no = w.filter(x => x === 'said_no').length, yes = w.filter(x => x === 'will_schedule').length; return no ? (no < all.length ? 'One chair said no' : all.length > 1 ? 'The chairs said no' : 'The chair said no') : yes && yes === all.length ? `${b.heard ? 'Vote' : 'Hearing'} promised` : yes && yes < all.length ? `One chair promised a ${b.heard ? 'vote' : 'hearing'}` : 'Asked, no answer yet'; };
/** a chair's own answer on a bill: will_schedule, said_no, asked or nothing */
export const wordOf = (b, id) => (b.ask?.each[String(id)] || {}).word || '', told = w => /^(will_schedule|said_no)$/.test(w);
/** one chair of two has answered, or they answered differently: then each is named */
export const differ = b => { const w = chairsOf(b).map(id => wordOf(b, id)); return w.length > 1 && w.some(told) && new Set(w.map(x => told(x) ? x : '')).size > 1; };
export const eachSays = b => list(chairsOf(b).map(id => { const l = legislator(id), w = wordOf(b, id); return l && `${l.name} ${w === 'said_no' ? 'said no' : w === 'will_schedule' ? `promised a ${b.heard ? 'vote' : 'hearing'}` : 'has not answered'}`; }).filter(Boolean));
export const answer = n => { const b = row(n), h = hearingsOf(b.number)[0]; return { where: stillSays(b) || (b.stage === 'final' ? 'House and Senate are agreeing on one version' : b.stage === 'floor' ? `Waiting for the vote of the full ${b.chamber}` : place(b)), next: h ? `${when(h.at)}, ${roomSay(h)}` : null, moved: movedFrom(h), lost: lostSays(b.number), heard: !h && b.heard ? `Heard ${date(b.heard.at)}, no vote recorded` : '', needs: !h && b.needs ? date(b.needs) : null, stopped: b.stage === 'stopped', promised: !h && b.promised ? `${b.heard ? 'Vote' : 'Hearing'} ${b.promised !== true && dayOf(time.toT(b.promised)) < dayOf(now()) ? 'was ' : ''}promised${b.promised !== true ? ` for ${date(time.toT(b.promised))}` : ''}` : '', refused: !h && b.refused ? `${list(b.ask.no.map(id => legislator(id)?.name).filter(Boolean)) || 'The chair'} said no to a ${b.heard ? 'vote' : 'hearing'}` : '' }; };
export const journey = b => { const other = b.own === 'House' ? 'Senate' : 'House', i0 = b.stage === 'law' ? 4 : b.stage === 'governor' ? 3 : b.stage === 'final' ? 2 : b.chamber === b.own ? 0 : 1; return [b.own, other, 'Final vote', 'Governor'].map((name, i) => ({ name, state: i < i0 ? 'done' : i === i0 ? (b.stage === 'stopped' ? 'stopped' : 'now') : 'ahead' })); };

// ---------- where every bill stands against the deadlines ----------
export { stands };
export const gates = () => S.gates.filter(g => g.last > now()), allGates = () => S.gates, GATES = allGates, gateOf = b => b.gate || { id: '', name: '', t: Infinity }, chamberOf = b => b.chamber;
const gateNo = b => S.gates.findIndex(g => g.id === (b.stage === 'final' ? 'final_decking' : b.gate?.id));
export const nextStop = b => stands(b) === 'needs' ? b.at : b.path[0] || null;
const inScope = scope => S.bills.filter(b => wanted(b) && (scope === 'all' || mineToo(b.number)));
/** the bills against one deadline: still without a hearing, with one, already past it, and (for a deadline further off) not there yet */
export function board(scope, id) {
  const g = S.gates.findIndex(x => x.id === id), out = { needs: [], set: [], through: [], first: [], quiet: [], open: [], heard: [], na: [], floor: [], new: [] }, three = /triple/.test(id);
  inScope(scope).forEach(b => { const n = gateNo(b), s = stands(b); if (n < 0 || s === 'governor' || s === 'law') return; out[n > g ? (three && !triple(b) ? 'na' : 'through') : n < g && !(three && n === g) && !sameLeg(b, g, n) ? 'first' : s === 'final' ? 'set' : s === 'floor' ? 'floor' : out[s] ? s : 'needs'].push(b); });
  const by = b => b.askT.t ?? Infinity, h = b => (hearingsOf(b.number)[0] || { at: 9e6 }).at; out.needs.sort((a, b) => by(a) - by(b)); out.set.sort((a, b) => h(a) - h(b)); out.through.sort((a, b) => gateNo(a) - gateNo(b)); out.first.sort((a, b) => gateNo(a) - gateNo(b)); return out;
}
const triple = b => (b.leg === 'first' ? b.raw.origin_stops : b.raw.second_stops) >= 3, sameLeg = () => false;
/** the hearings still to ask for, soonest first. week: it is one of this week's jobs already */
export const asks = scope => inScope(scope).filter(b => /needs|heard/.test(stands(b)) && b.gate).map(b => { const vote = stands(b) === 'heard', by = b.askT.t ?? b.gate.t; return { bill: b, vote, by, passed: b.askT.passed, week: dayOf(by) < 7, soon: dayOf(by) >= 7, done: b.promised ? 'promised' : b.refused ? 'refused' : b.asked ? 'asked' : '' }; }).sort((x, y) => x.by - y.by);
/** an ask that was handed to somebody is theirs, not the lead's: in their count, under their name */
export const askers = b => { const j = openJobs().find(x => x.b === b && asking(x) && x.ids.length); return j ? j.ids.map(nameOfId) : b.leads; }, askIsMine = b => askers(b).includes(me());
/** the practice copy, opened as the person who is signed in */
export const practise = () => `?demo=1${db.me?.initials ? `&amp;as=${encodeURIComponent(db.me.initials)}` : ''}#next-up`;
/** practice only: a teammate with something to do on this morning, the most first; for the page of somebody who has nothing */
export const busiest = () => people().filter(p => p !== me()).map(p => ({ who: p, n: mine(p).filter(j => !j.done).length })).filter(x => x.n).sort((x, y) => y.n - x.n)[0];
/** in a list: whose ask it is; the lead, unless it was handed on */
export const askerSay = b => { const l = askers(b); return !l.length || l.join() === b.leads.join() ? leadSays(b) : `${any(l.map(p => p === me() ? 'You' : p))} to ask`; };
/** the same, said before a day: who is to ask */
export const askerTo = b => { const l = askers(b); return !l.length ? 'No lead, ask' : l.length === 1 && l[0] === me() ? 'You ask' : `${any(l.map(p => p === me() ? 'You' : p))} to ask`; };
/** our letter for this bill at this hearing is in */
export const letterIn = (n, h) => { const b = row(n), rows = h.rows.filter(r => r.bill_id === b.id).map(r => r.id); return S.jobs.some(j => j.bill === b.number && j.done === 'Filed' && rows.includes(j.h?.id)) || b.past.some(p => rows.includes(p.h?.id)); };
export const askDay = n => { const b = row(n); return b && b.stage === 'second' && b.gate && /needs|heard|open/.test(stands(b)) ? b.askT.t : null; };
export const unanswered = () => asks('all').filter(x => /^(asked|refused)$/.test(x.done) && (isLead(x.bill) || x.bill.ask?.byId === meId())).map(x => Object.assign(x, { stops: x.bill.gate.t })).sort((a, b) => a.stops - b.stops);

// A bill taken off a hearing, or set again for another time, leaves a cancelled row of its own. While the other bills are still heard then, the hearing is on: it was not called off or moved, and who said "I'm going" on that row still is (R-440).
const sameSit = (a, b) => a.committee === b.committee && Date.parse(a.scheduled_at) === Date.parse(b.scheduled_at);
const sits = r => S.hearings.some(h => !h.cancelled && h.rows.some(x => sameSit(r, x)));
/** shown as cancelled, though the hearing itself still takes place without these bills */
export const stillOn = h => h.cancelled && h.rows.some(sits);
/** every row somebody may have said "I'm going" on for this hearing */
export const sittingRows = h => h.cancelled ? h.rows : h.rows.concat((db.hearings || []).filter(r => r.status === 'cancelled' && db.attend?.[r.id]?.length && h.rows.some(x => sameSit(r, x))));
export const goingTo = h => uniq(sittingRows(h).flatMap(r => db.attend?.[r.id] || []));
/** Where you said you would be, moved since: on the real tracker a moved hearing is a new row, and your "I'm going" stays on the old one (R-440). */
const leftRows = () => (db.hearings || []).filter(r => r.status === 'cancelled' && (db.attend?.[r.id] || []).includes(meId()) && !sits(r));
// The sitting such a row was moved to: within two weeks, as build.js reads a move, and still to come. One held since means the bill was heard, and a later one is another hearing, not a move (R-440).
const movedTo = r => { const t = Date.parse(r.scheduled_at), x = (db.hearings || []).filter(x => x.status !== 'cancelled' && x.bill_id === r.bill_id && x.committee === r.committee && x.scheduled_at !== r.scheduled_at && Math.abs(Date.parse(x.scheduled_at) - t) < 14 * 864e5 && (Date.parse(x.scheduled_at) > t || toT(x.scheduled_at) > now())).sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at))[0]; return x && toT(x.scheduled_at) > now() ? hearings().find(h => h.rows.some(y => y.id === x.id)) : null; };
export const movedAway = () => leftRows().map(r => ({ was: time.toT(r.scheduled_at), h: movedTo(r) })).filter((x, i, l) => x.h && !goingTo(x.h).includes(meId()) && l.findIndex(y => y.h?.id === x.h.id) === i);
/** your marks on the times a hearing was moved from: "I'm not going" takes them too, or the "Moved" line comes back (R-440) */
export const movedRows = h => leftRows().filter(r => movedTo(r)?.id === h.id);
// Somebody away that day does not count as going, though they said so before they left (away.js; practice copy only).
const goneBy = (id, at) => { const r = awayOf(id); return !!r && at < endOf(r); };
/** who is going, by name, 'You' first */
export const goers = h => goingTo(h).filter(i => !goneBy(i, h.at)).map(i => i === meId() ? 'You' : nameOfId(i)).filter(x => x && x !== 'Someone').sort((a, b) => (b === 'You') - (a === 'You'));
/** the list of who goes has not been read since the page opened (live.js): then nobody is said to be missing */
export const goUnread = () => !!db.attendUnread, nobodyYet = () => goUnread() ? '' : 'Nobody is going yet';
/** 'You are going', 'You and Saya are going', 'Saya is going'; '' when nobody has said so */
export const goSay = h => { const w = goers(h); return w.length ? `${list(w)} ${w.length > 1 || w[0] === 'You' ? 'are' : 'is'} going` : ''; };

// ---------- one week, and what comes after it ----------
export function week(scope, w) {
  const from = time.monday() + (w || 0) * 7, all = scope === 'all', fol = n => !all && follows(row(n)) && !mineToo(n), ownsIt = n => all ? wanted(row(n)) : mineToo(n) || fol(n), inWeek = t => dayOf(t) >= from && dayOf(t) < from + 5, orWeekend = t => dayOf(t) >= from && dayOf(t) < from + 7, out = [], hearsSoon = n => hearingsOf(n).length;
  S.jobs.filter(j => j.ids.length && (all || has(j) || j.by === me() || isLead(j.b))).forEach(j => {
    if (j.kind === 'check' || j.kind === 'no' || j.old) return; const d = due(j), t = j.done ? j.cap : Math.max(d.t, 0); if (j.done && !/Filed|Asked|Refused|Promised/.test(j.done)) return;
    if (j.done === 'Filed' || !j.done) { if (orWeekend(t)) out.push({ type: 'job', at: t, job: j, bill: j.bill, tone: j.done ? 'done' : toneOf(j), who: who(j) }); }
    const waits = /Asked|Refused|Promised/.test(j.done || '') && !hearsSoon(j.bill);      // asked is not heard: the day it stops stays, whatever the chairs answered
    if ((!j.done || waits) && (d.then || waits) && inWeek(j.cap) && !(j.h && inWeek(time.toT(j.h.scheduled_at))) && (waits || dayOf(j.cap) !== dayOf(d.t))) out.push({ type: 'capitol', asked: waits, at: j.cap, job: j, bill: j.bill, tone: 'capitol', who: who(j) });
  });
  // A hearing you said you are going to is in your week, whoever leads its bills; in everybody's, one that anybody goes to, also on a bill we only monitor.
  const goes = h => goingTo(h).includes(idOf(me())), mineIn = h => { const l = h.bills.filter(ownsIt); return l.length || !(all ? goingTo(h).length : goes(h)) ? l : h.bills; };
  S.hearings.filter(h => inWeek(h.at) && mineIn(h).length).forEach(h => out.push({ type: h.cancelled ? 'cancelled' : 'hearing', at: h.at, hearing: h, bills: mineIn(h), follow: h.bills.filter(fol), tone: 'capitol' }));
  // The day a chair named: until the Capitol posts it, this is its only line in the week, with a committee named or not (R-440). After a hearing, what was promised is a vote.
  S.bills.filter(b => b.promised && b.promised !== true && inWeek(time.toT(b.promised)) && ownsIt(b.number) && !hearingsOf(b.number).length).forEach(b => out.push({ type: 'event', kind: 'promised', at: time.toT(b.promised), bill: b.number, head: 'Promised', what: `A ${b.heard ? 'vote' : 'hearing'} was promised for this day. It is not posted yet` }));
  openJobs().filter(j => asking(j) && fol(j.bill) && inWeek(j.cap)).forEach(j => out.push({ type: 'capitol', at: j.cap, job: j, bill: j.bill, follow: [j.bill], tone: 'capitol', who: who(j) }));
  return out.map(e => Object.assign(e, { day: Math.min(4, dayOf(e.at) - from) })).sort((a, b) => a.at - b.at);
}
export const weekDays = w => [0, 1, 2, 3, 4].map(d => { const n = time.monday() + d + 7 * (w || 0), t = time.T(n, 12), x = time.dayMonth(t), g = S.gates.find(y => dayOf(y.t) === n); return { t, name: x.wd, n: x.n, month: x.month, today: n === 0, off: offDay(t), event: g ? g.name : null }; });
const offDay = t => (db.sessionCal || []).some(c => (c.off_days || []).includes(time.ymd(t)));
export function coming(scope) {
  const days = new Map(), end = time.monday() + 7, on = t => { const d = dayOf(t); if (!days.has(d)) days.set(d, { t, ask: [], jobs: [], hear: [], follow: [], gate: null }); return days.get(d); }, late = t => dayOf(t) >= end, l = asks(scope), bills = inScope(scope), hasIt = new Set(bills.map(b => b.number));
  l.filter(x => !x.week && late(x.by)).forEach(x => on(x.by).ask.push(x));
  openJobs().filter(j => j.ids.length && !asking(j) && !/^(no|check)$/.test(j.kind) && late(due(j).t) && (scope === 'all' || has(j))).sort(first).forEach(j => on(due(j).t).jobs.push(j));
  hearings().filter(h => late(h.at)).forEach(h => h.bills.filter(n => hasIt.has(n)).forEach(n => on(h.at).hear.push({ h, bill: row(n) })));
  if (scope !== 'all') S.bills.filter(b => follows(b) && !mineToo(b.number) && alive(b)).forEach(b => { const h = hearingsOf(b.number)[0]; if (h ? late(h.at) : b.needs && late(b.needs) && /needs|heard/.test(stands(b))) on(h ? h.at : b.needs).follow.push({ bill: b, h: h || null, vote: stands(b) === 'heard' }); });
  gates().forEach(g => { if (late(g.t)) Object.assign(on(g.t), { gate: g, need: /crossover|final/.test(g.id) ? 0 : board(scope, g.id).needs.length }); });
  const next = bills.filter(b => b.position != null && nextStop(b) && /needs|heard|set/.test(stands(b))).map(b => { const ask = stands(b) === 'needs', h = hearingsOf(b.number)[0], i = gateNo(b); return { bill: b, to: nextStop(b), gate: S.gates[Math.min(S.gates.length - 1, Math.max(0, i) + (ask ? 0 : 1))] || gateOf(b), after: h ? h.at : null, ask, started: !!b.early }; }).sort((a, b) => a.gate.t - b.gate.t || (a.after || 9e6) - (b.after || 9e6));
  return { days: [...days.values()].sort((a, b) => dayOf(a.t) - dayOf(b.t)), next, week: l.filter(x => x.week), jobs: (scope === 'all' ? openJobs() : nextUp()).filter(j => !j.soon && !asking(j) && j.kind !== 'no' && j.ids.length && !late(due(j).t)).length, bills: bills.length };
}
/** Bills in rows. Each row: title, tone, its bills in the order they need somebody. by: mine | all | issue */
export function billRows(by) {
  const rank = new Map(), soon = l => { l.forEach(b => { if (rank.has(b)) return; const j = job(b.number), h = hearingsOf(b.number)[0]; rank.set(b, j && !j.soon ? due(j).t : h ? 1000 + h.at : b.gate ? 5000 + b.gate.t : 9e5); }); return l.sort((a, b) => rank.get(a) - rank.get(b) || (a.num < b.num ? -1 : 1)); };
  const l = S.bills.filter(wanted), watch = scope => { const w = scope.filter(b => alive(b) && b.position === 'm'); return w.length ? [{ title: 'Monitor', sub: 'nothing to do', tone: 'watch', bills: w }] : []; };
  if (by === 'issue') { const g = {}; l.forEach(b => (g[b.issue || ''] = g[b.issue || ''] || []).push(b)); return Object.keys(g).sort((a, b) => !a - !b || a.localeCompare(b)).map(k => ({ title: k || 'No issue yet', issue: k || null, bills: soon(g[k]) })).concat(watch(S.bills)); }
  if (by === 'all') { const g = {}; l.forEach(b => (b.leads.length ? b.leads : ['']).forEach(p => (g[p] = g[p] || []).push(b))); return Object.keys(g).sort().map(k => ({ title: k || 'No lead', who: k || null, bills: soon(g[k]) })).concat(watch(S.bills)); }
  const mineAll = S.bills.filter(b => mineToo(b.number)), rows = [], yours = mineAll.filter(b => whose(b.number).tone === 'yours'); if (yours.length) rows.push({ title: 'Yours', tone: 'yours', bills: soon(yours) });
  const w = waiting(); w.forEach(x => rows.push({ title: `With ${x.who}`, sub: x.what, tone: 'mate', bills: uniq(x.jobs.map(j => j.b)) }));
  const cap = mineAll.filter(b => whose(b.number).tone === 'capitol'); if (cap.length) rows.push({ title: 'At the Capitol', sub: 'nothing to do now', tone: 'capitol', bills: soon(cap) });
  rows.push(...watch(S.bills.filter(b => isLead(b)))); const stop = S.bills.filter(b => isLead(b) && b.stage === 'stopped' && b.position !== 'm'); if (stop.length) rows.push({ title: 'Stopped this year', tone: 'stopped', bills: stop }); return rows;
}

// ---------- the email that asks a chair for a hearing or a vote: the approved words (R-316 W3), to every chair whose address the tracker has ----------
export const chairsOf = b => uniq(b.at.map(c => cm(c).chairId).filter(Boolean)), chairOf = b => cm(b.at[0]);
/** the chairs still to ask: with one of two asked already, the other */
export const chairsTo = (b, leg) => { const all = chairsOf(b), l = b.ask?.partial ? all.filter(id => b.ask.missing.includes(id)) : all; return l.slice().sort((x, y) => (y === String(leg)) - (x === String(leg))).map(id => legsNow()[id]); };
export const reach = j => { const l = chairsTo(j.b); return { people: l, email: l.filter(x => x.email), phone: l.filter(x => x.phone) }; };
/** other bills of mine that the same chairs still have to be asked about: one email asks for them all, unless one is taken out. withIt: this one and those that go with it. All of them: the card says "and 9 more", and one that stayed behind was not named anywhere (R-440). */
export const alsoAsk = j => { if (j.kind !== 'ask' || j.done) return []; const to = b => chairsTo(b).map(l => l.id).join(), k = to(j.b); return k ? S.jobs.filter(x => x.id !== j.id && x.kind === 'ask' && !x.done && x.code === j.code && has(x) && x.b.gate?.t === j.b.gate?.t && to(x.b) === k).sort((a, b) => a.soon - b.soon || (a.bill < b.bill ? -1 : 1)) : []; };
export const withIt = j => { const m = mailed(j.id) && own().mailed[j.id]; if (m && m.ids) return [j].concat(alsoAsk(j).filter(x => m.ids.includes(x.id))); if (!reach(j).email.length) return [j]; const set = own().also?.[j.id], o = set && !Array.isArray(set) ? set : {}; return [j].concat(alsoAsk(j).filter(x => o[x.id] ?? true)); };
const longDay = t => { const m = { Jan: 'January', Feb: 'February', Aug: 'August', Sept: 'September', Oct: 'October', Nov: 'November', Dec: 'December' }, w = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' }, x = time.dayMonth(t); return `${w[x.wd]}, ${m[x.month] || x.month} ${x.n}`; };
// What the bill does, as a sentence of its own: whole, or not at all. A chair is never sent words that stop in the middle.
const inShort = (b, most) => { const t = String(b.about || '').replace(/\s+/g, ' ').trim(), s = (/^.*?[.!?](?=\s+[A-Z])/.exec(t) || [t])[0].replace(/\.$/, ''); return s && s.length <= most && !/…$/.test(s) ? s : ''; };
// A name keeps its capital inside a sentence.
const NAMES = /^(Hawai|O.?ahu|Maui|Kaua|Moloka|L.na.i|Medicai?d|Medicare|Alzheimer|Parkinson|Native Hawaiian|American|University of|Title |Act \d)/;
const small = s => /^[A-Z][a-z]/.test(s) && !NAMES.test(s) ? s[0].toLowerCase() + s.slice(1) : s, does = s => !s ? '' : /^(?!This|Its|His|Hawaii)[A-Z][a-z]+s\b/.test(s) ? ` The bill ${small(s)}.` : ` ${s}.`, surname = l => l.name.replace(/^(Sen\.|Rep\.) .*/, '$1 ') + l.last;
/** what the deadline is, for somebody who does not use our names for it */
const LASTDAY = { triple: 'pass the first of its three committees', lateral: 'reach its final committee', decking: 'pass its committees', crossover: 'pass its first chamber', conference: 'leave conference' };
const lastDay = (g, many) => { const k = Object.keys(LASTDAY).find(x => String(g.id).includes(x) || g.name.toLowerCase().includes(x)), w = LASTDAY[k]; return ` ${dayOf(g.t) === 0 ? `today, ${longDay(g.t).replace(/^[^,]*, /, '')}` : `by ${longDay(g.t)}`}${w ? `, the last day for ${many ? 'them' : 'it'} to ${many ? w.replace(/\bits\b/g, 'their').replace('final committee', 'final committees').replace('first chamber', 'first chambers') : w}` : ''}`; };
/** the bill by its own name at the Capitol: 'SB 11, relating to wildfire', so the chair knows it without looking the number up */
const byName = b => { const t = String(b.raw.title || '').trim(), s = titled(b.raw); return !s || s.length > 140 ? b.num : `${b.num}, ${/^relating to/i.test(t) ? 'relating to ' : ''}${small(s)}`; };
export const lineOf = b => (s => s ? `${b.num}: ${small(s)}` : byName(b))(inShort(b, 160));
/** the bills of one email, each on its line: what it does, or for many bills its title at the Capitol, or only the number, whatever still fits into a link (R-440: a chair got ten bare numbers) */
// Bills of one email with the same words have them said once, for all of them: a chair read one sentence twice over (R-440). "each" where the words are what a bill does, as in `does` below.
const onLines = (all, f) => { const g = new Map(); all.forEach(x => { const rest = f(x.b).slice(x.b.num.length), k = rest || x.b.num; if (!g.has(k)) g.set(k, { rest, nums: [] }); g.get(k).nums.push(x.b.num); });
  return [...g.values()].map(({ rest, nums }) => `- ${list(nums)}${nums.length > 1 ? rest.replace(/^: (?=(?!this|its|his)[a-z]+s\b)/, ': each ') : rest}`).join('\n'); };
const LINK = 1500; export const billLines = all => { const l = f => onLines(all, f); return [lineOf, byName].map(l).find(t => all.length <= 5 || encodeURIComponent(t).length <= LINK - 520) || l(b => b.num); };
const compose = (j, all, to, again) => { const b = j.b, many = all.length > 1, by = b.gate ? lastDay(b.gate, many) : '', full = db.me?.full_name || '', we = `${again ? 'I am following up on our earlier request. ' : ''}On behalf of the Hawaiʻi Public Health Institute, I respectfully ask you to schedule`, what = does(inShort(b, 320));
  return [`Aloha ${to},`, many ? `${we} hearings on these bills${by}:\n\n${billLines(all)}` : j.kind === 'vote' ? `Mahalo for hearing ${byName(b)}${byName(b) === b.num ? '' : ','} on ${longDay(b.heard.at)}. ${we} it for decision making${by}.${what}` : `${we} a hearing on ${byName(b)}${by && byName(b) !== b.num ? ',' : ''}${by}.${what}`, `Mahalo,\n${full}${full ? '\n' : ''}Hawaiʻi Public Health Institute`]; };
export const mail = (j, leg) => compose(j, withIt(j), list(chairsTo(j.b, leg).map(surname)) || 'Chair');
export const subject = j => j.kind === 'vote' ? `Request for decision making on ${j.b.num}` : (l => l.length > 1 ? `Request for hearings on ${l.map(x => x.b.num).join(', ')}` : `Request for a hearing on ${j.b.num}`)(withIt(j));
/** the same email, ready to send: in Gmail in a new tab on a laptop, in the phone's own mail app on a phone */
const mailLink = (to, about, t, long) => matchMedia('(max-width:999px)').matches ? `mailto:${to}?subject=${encodeURIComponent(about)}&body=${encodeURIComponent(t.replace(/\n/g, '\r\n'))}`
  : `https://mail.google.com/mail/?view=cm&fs=1&to=${to.split(',').map(encodeURIComponent).join(',')}&su=${encodeURIComponent(about)}${long ? '' : `&body=${encodeURIComponent(t)}`}`;
export function gmail(j, text, leg) { const t = text || mail(j, leg).join('\n\n'); return mailLink(chairsTo(j.b, leg).map(l => l.email).filter(Boolean).join(','), subject(j), t, tooLong(j, leg, t)); }
/** Asking a chair again is nobody's job. A person may still choose to, from the bill's page: an email to the chairs already asked (not one who said no), ready to change before it goes. null: nobody to write to. */
export const askAgain = b => {
  const l = chairsOf(b).filter(id => /^(asked|left_message|will_schedule)$/.test(wordOf(b, id))).map(id => legsNow()[id]).filter(x => x?.email); if (!l.length) return null;
  const kind = b.heard ? 'vote' : 'ask', t = compose({ b, kind }, [{ b }], list(l.map(surname)), true).join('\n\n');
  return { chairs: l, href: mailLink(l.map(x => x.email).join(','), kind === 'vote' ? `Request for decision making on ${b.num}` : `Request for a hearing on ${b.num}`, t, false) };
};
/** Gmail takes only so much from a link. A longer message is never cut: it is copied, the email opens empty, and the page says to paste it. */
export const tooLong = (j, leg, text) => !matchMedia('(max-width:999px)').matches && encodeURIComponent(text || mail(j, leg).join('\n\n')).length > LINK;
/** the email for this very request was opened: asking for a hearing and asking for a vote share an id, so the kind is kept with it */
export const mailed = id => { const m = own().mailed[id], j = m && m.kind && S.jobs.find(x => x.id === id); return !!m && (!j || j.kind === m.kind); };

// ---------- letters ----------
const SAYS = { null: 'is following', 2: 'strongly supports', 1.5: 'supports, with changes,', 1: 'supports', 0: 'has comments on', '-1': 'opposes', '-2': 'strongly opposes', m: 'is following' };
export const inWords = b => `${b.num} (${b.name})`;      // the short name as it is written: many are names of programs
/** the words testimony went in with. The real tracker has them from the copies (words.js): null until they arrive, and when there are none */
export const wentIn = p => !can.words || !p.draft ? null : words.on() ? words.filed(p.draft).paragraphs : store.words[p.draft.id] || null;
/** which copy those words are: 'file' as it was filed, 'approve' as it was approved */
export const wentAs = p => words.on() && p.draft ? words.filed(p.draft).step : '';
/** filed a moment ago, and its copy is still on its way */
export const wentSoon = p => !!p.draft?.filed_at && Date.now() - Date.parse(p.draft.filed_at) < 10 * 60e3;
export const wentState = p => words.on() && p.draft ? words.filed(p.draft).state : '';
const close = b => b.position < 0 ? 'Please hold this bill. Thank you for the chance to testify.' : b.position > 0 ? 'Please pass this bill. Thank you for the chance to testify.' : 'Thank you for the chance to comment.';
export const template = b => [`HIPHI ${SAYS[b.position]} ${inWords(b)}.`, 'Sample paragraph. On the real tracker the words are written here by the person who has the testimony, and they say why it matters.', close(b)];
/** the practice copy's words, plainly a sample, and changed in here. On the real tracker they are written in the Google Doc and only read here (words.js), so this answers nothing there. */
export const letter = x => { if (!can.words || !DEMO) return null; const j = typeof x === 'string' ? job(x) : x, b = j ? j.b : row(x); return !b ? null : j?.d ? store.words[j.d.id] || store.early[b.id] || template(j.wrote === undefined ? b : Object.create(b, { position: { value: j.wrote } })) : store.early[b.id] || null; };
export const starter = b => b.early || template(b);
/** j: the job the letter belongs to. A bill can have two hearings, and one that has begun is still the letter's own. */
export const head = (n, j) => { const b = row(n), h = j?.h && S.hearings.find(x => x.rows.some(r => r.id === j.h.id)) || hearingsOf(b.number)[0]; return [['To', h ? stopName(h.by) : place(b)], ['Chair', list(uniq((h ? h.by : b.at).map(c => cm(c).chair).filter(Boolean))) || 'Not listed yet'], ['Hearing', h ? `${date(h.at)}, ${clockTime(h.at)}, ${roomSay(h)}` : 'Not set yet'], ['Position', POSITION[b.position]]]; };
function wordsChanged(a, b) {
  const x = a.split(/(\s+)/), y = b.split(/(\s+)/), n = x.length, m = y.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0)), out = [], add = (k, t) => { const z = out[out.length - 1]; if (z && z[0] === k) z[1] += t; else out.push([k, t]); };
  for (let i = n - 1; i >= 0; i--) for (let k = m - 1; k >= 0; k--) L[i][k] = x[i] === y[k] ? L[i + 1][k + 1] + 1 : Math.max(L[i + 1][k], L[i][k + 1]);
  let i = 0, k = 0; while (i < n || k < m) { if (i < n && k < m && x[i] === y[k]) { add('=', x[i++]); k++; } else if (k < m && (i >= n || L[i][k + 1] > L[i + 1][k])) add('+', y[k++]); else add('-', x[i++]); }
  const z = []; out.forEach((p, q) => { if (p[0] === '=' && !p[1].trim() && q && q < out.length - 1) { z.push(['-', p[1]], ['+', p[1]]); } else z.push(p); });
  const run = []; let del = '', ins = ''; const flush = () => { if (del.trim()) run.push(['-', del]); if (ins.trim()) run.push(['+', ins]); else if (ins && !del.trim()) run.push(['=', ins]); del = ins = ''; };
  z.forEach(([q, t]) => { if (q === '=') { flush(); run.push(['=', t]); } else if (q === '-') del += t; else ins += t; }); flush(); return run;
}
/** practice copy: are the words, or the side they are for, other than when it was approved? (act.js keeps both.) Nothing kept: nothing is claimed */
export const stale = j => { const d = DEMO && can.words && j.d, ok = d && (store.read[d.id] || {})[d.second_approved_by || d.approved_by], w = ok && letter(j), t = d && store.sided[d.id]; return !!w && ok.join('\n') !== w.join('\n') || !!t && t.of === (d.second_approved_at || d.approved_at) && t.side !== j.b.position; };
/** what somebody else changed in a letter since you last read it (practice copy: the words are here) */
export function changes(j) {
  if (!can.words || !j.d) return null;
  if (words.on()) { const e = words.peek(j.d.id); if (!e?.base || !e.v || j.done) return null; const rows = words.compare(e.base.paragraphs, e.v.paragraphs, wordsChanged), n = rows.filter(r => r.p).length; return n ? { n, rows, paras: rows.map(r => r.p), by: 'Somebody', at: now(), ask: null } : null; }      // who changed the Doc is not known
  // What you sent back before the practice day has no copy: it was the sample, which any words written since are compared with.
  const was = (store.read[j.d.id] || {})[meId()] || (j.asked?.by === me() && store.words[j.d.id] ? template(j.b) : null), w = letter(j); if (!was || !w || j.by === me() || j.done) return null;
  const paras = Array.from({ length: Math.max(was.length, w.length) }, (_, i) => (was[i] || '') === (w[i] || '') ? null : wordsChanged(was[i] || '', w[i] || '')), n = paras.filter(Boolean).length; return n ? { n, paras, by: j.by, at: j.sent ?? now(), ask: j.asked || null } : null;
}

// ---------- legislators: what waits on them, where they stand ----------
export const theirBills = id => { const l = legislator(id); return !l ? [] : working().filter(b => b.stage === 'second' && b.at.some(c => l.on.includes(c))); };
export const stance = (n, id) => S.stances[`${n}|${id}`] || null, side = (n, id) => { const x = stance(n, id), p = row(n).position; return !x || !x.v ? 'unknown' : !p || p === 'm' ? (x.v > 0 ? 'yes' : 'no') : x.v * p > 0 ? 'with' : 'against'; };
export function deciders(n) {
  const b = row(n), seen = new Set(); if (b.stage !== 'second' || !b.at.length) return null;
  const groups = b.at.map(c => ({ code: c, members: cm(c).members.map(id => ({ id, role: id === cm(c).chairId ? 'Chair' : id === cm(c).vice ? 'Vice chair' : '', side: side(b.number, id), stance: stance(b.number, id) })) })), one = groups.flatMap(g => g.members).filter(m => !seen.has(m.id) && seen.add(m.id)), k = s => one.filter(m => m.side === s).length;
  return one.length ? { groups, members: one, of: one.length, with: k('with'), against: k('against'), unknown: k('unknown'), yes: k('yes'), no: k('no') } : null;
}
export function callFirst(n) { const d = deciders(n), p = row(n).position; if (!d || !p || p === 'm') return null; const w = m => { const v = m.stance ? m.stance.v * Math.sign(p) : 0; return Math.abs(v) === 2 ? null : (m.role === 'Chair' ? 0 : m.role ? 3 : 6) + (v === -1 ? 0 : v === 0 ? 1 : 2); };
  const l = d.groups.flatMap(g => g.members.map(m => ({ m, code: g.code, w: w(m) }))).filter(x => x.w != null).sort((a, b) => a.w - b.w); return l[0] ? Object.assign({ code: l[0].code }, l[0].m) : null; }
export function raise(id) {
  const l = legislator(id), bs = theirBills(id), wait = asks('all').filter(x => !x.done || x.done === 'asked').filter(x => chairsOf(x.bill).includes(String(id))).map(x => { const w = !x.done && wordOf(x.bill, id); if (w) x.done = w === 'will_schedule' ? 'promised' : w === 'said_no' ? 'refused' : 'asked'; const j = !w && job(x.bill.number); return Object.assign(x, { job: j && asking(j) ? j : null, stops: x.bill.gate.t, mine: x.done ? isLead(x.bill) : askIsMine(x.bill) }); }).sort((a, b) => !!a.done - !!b.done || a.by - b.by || b.mine - a.mine);
  const votes = bs.map(b => ({ bill: b, h: hearingsOf(b.number).find(h => h.by.some(c => l.on.includes(c))), mine: isLead(b) })).filter(x => x.h).sort((a, b) => a.h.at - b.h.at || b.mine - a.mine), told = new Set(wait.concat(votes).map(x => x.bill.number));
  return { asks: wait, votes, rest: bs.filter(b => !told.has(b.number)).map(b => ({ bill: b, mine: isLead(b) })).sort((a, b) => b.mine - a.mine) };
}
export function matters() {
  const g = new Map(), add = (id, x) => { if (!id) return; if (!g.has(id)) g.set(id, { id, why: [] }); g.get(id).why.push(x); }, mineB = new Set(S.bills.filter(b => isLead(b) && b.stage === 'second' && wanted(b)).map(b => b.number));
  asks('all').filter(x => !x.done && askIsMine(x.bill)).forEach(x => chairsOf(x.bill).filter(id => !wordOf(x.bill, id)).forEach(id => add(id, { kind: x.vote ? 'vote' : 'ask', bill: x.bill.number, at: x.by, job: job(x.bill.number) })));
  hearings().filter(h => dayOf(h.at) < 5).forEach(h => h.bills.filter(n => mineB.has(n)).forEach(n => h.by.forEach(c => add(cm(c).chairId, { kind: 'hear', bill: n, at: h.at, h }))));
  return [...g.values()].map(p => Object.assign(p, { why: p.why.sort((a, b) => a.at - b.at) })).sort((a, b) => a.why[0].at - b.why[0].at);
}
export const yours = id => { const l = legislator(id), m = theirBills(id).filter(b => isLead(b)), c = l.chairsAll.length ? m.filter(b => b.at.some(x => l.chairsAll.includes(x))) : []; return { chair: c.length, bills: (c.length ? c : m).map(b => b.number) }; };
export const introduced = id => S.bills.filter(b => b.from.includes(String(id)));
export const roleOf = l => l.chairs ? `Chairs ${list(l.chairsAll.map(c => cm(c).full))}` : l.on.length === 1 ? `On ${cm(l.on[0]).full}` : l.on.length ? `On ${l.on.length} ${l.chamber} committees` : l.chamber;
export const plain = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036fʻ‘’'.]/g, '').replace(/\bvap(e|es|ing)\b|\becig(arette)?s?\b/g, 'e-cigarette').replace(/\b([hs]c?[br])\s*(\d+)/g, '$1$2').replace(/&/g, 'and').trim();
const saysOf = l => plain(`${l.name} ${l.name.replace('Sen.', 'Senator').replace('Rep.', 'Representative')} ${l.chamber} district ${l.district} ${l.island} ${l.town} ${l.on.map(c => `${cm(c).name} ${c}`).join(' ')} ${l.chairs ? 'chairs chair' : ''} ${notesAbout(t => t.leg === l.id).map(t => `${t.text} ${t.bill || ''}`).join(' ')}`);
export function findLegs(chamber, q) { const w = plain(q || '').split(/\s+/).filter(x => x && !/^(the|a|an|of|on|from|for|in|and|who|is|sits?|chairs?|committee|district)$/.test(x) || /^\d+$/.test(x)); return legs().filter(l => (!chamber || l.chamber === chamber) && (!w.length || (t => w.every(x => t.includes(x)))(saysOf(l)))).sort((a, b) => a.sort.localeCompare(b.sort)); }
export const notesAbout = f => S.notes.filter(f).sort((a, b) => b.at - a.at || b.made - a.made), notesOn = n => { const b = row(n), ch = chairsOf(b); return notesAbout(t => t.bill === b.number || (!t.bill && ch.includes(t.leg))); };
export const noteBy = t => `${talkers(t.inIt)}, ${dayOf(t.at) >= -1 ? day(t.at) : date(t.at)}${t.inIt.includes(t.whoId) ? '' : `. ${big1(youOr(t.whoId))} wrote it down`}${t.edited == null ? '' : `. Changed ${dayOf(t.edited) >= -1 ? day(t.edited) : date(t.edited)}`}`;
/** a note can be put right: always in the practice copy, for ten minutes on the real tracker, and only by whoever wrote it */
export const canEditNote = t => t.whoId === meId() && (can.notes || now() - t.made < 10 / 60);
/** who of us was in the talk, in words; written down by somebody who was not there, that is said too. edited: the tracker marks a corrected note */
const youOr = id => id === meId() ? 'you' : nameOfId(id), big1 = s => s.charAt(0).toUpperCase() + s.slice(1);
export const talkers = ids => big1(list([...ids].sort((a, b) => (b === meId()) - (a === meId())).map(youOr)));

// ---------- issues ----------
/** yours: a bill you lead or follow, or one where work is truly yours (approving, a second look) */
export const yoursBill = b => isLead(b) || follows(b) || mineToo(b.number);
/** the session of the year on screen has closed; between the new year's switch and its opening day it has not */
export const ended = () => { if (!seasonOf().over) return false; const c = (db.sessionCal || []).find(x => +x.session_year === +S.year); return !c?.sine_die || time.dayT(c.sine_die) < now(); };
/** between two sessions: the day the next one opens, when the calendar has it (R-450) */
export const overSays = () => { const t = seasonOf().opens; return t == null ? 'The session is over' : `The session opens ${date(t).replace(/ Jan\b.*/, ' January')}`; };
/** this year's bills on an issue */
export const billsOn = name => S.bills.filter(b => b.year === S.year && b.issues.some(x => x.name === name));
/** How an issue stands, in one set of words for its page, By issue and search. bills: this year's. long is head then tail (tail is kept
 *  on one line where there is room); short is the line under a name in a list. A bill has passed its first chamber when it is in the other one, or in conference. */
export function issueStands(bills, { over = false, earlier = false } = {}) {
  const live = bills.filter(b => !/^(stopped|law|governor)$/.test(b.stage)), n = live.length, count = k => bills.filter(b => b.stage === k).length, gov = count('governor'), law = count('law'), stopped = count('stopped');
  const say = (head, tail = '', short) => ({ head, tail, long: head + tail, short: short || head + tail }), cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  if (!bills.length) return say(earlier ? 'No bills on this yet this year' : 'No bills on this yet');
  const rest = [gov && `${gov} with the Governor`, law && `${law} became law`, stopped && `${stopped} stopped`].filter(Boolean);
  if (!n) return say(gov ? `${gov === 1 ? 'One bill' : `${gov} bills`} with the Governor` : law ? `${law === 1 ? 'One bill' : `${law} bills`} became law` : over ? overSays() : 'Nothing is alive this year', '', rest.join(', '));
  const all = k => k === n ? (n === 2 ? 'both' : 'all') : `${k === 1 ? 'one' : k} of them`, watch = live.every(b => b.position === 'm');
  const unheard = !watch && live.every(b => b.position !== 'm' && b.stage === 'second' && !b.heard && !b.promised && !hearingsOf(b.number).length);
  let phrase;
  if (watch) phrase = n === 1 ? 'to monitor' : 'we monitor all';
  else if (unheard) phrase = n === 1 ? 'no hearing yet' : 'none has a hearing yet';
  else if (n === 1) phrase = stillSays(live[0]) ? stillSays(live[0]).replace(/^N/, 'n') : live[0].stage === 'final' ? 'in conference' : `in the ${live[0].chamber}`;
  else {
    const final = live.filter(b => b.stage === 'final' && !idleSince(b)).length, passed = live.filter(b => b.stage === 'final' || b.chamber !== b.own), from = [...new Set(passed.map(b => b.own))], at = [...new Set(live.map(b => b.chamber))];
    phrase = final ? `${all(final)} in conference` : passed.length ? `${all(passed.length)} past ${from.length === 1 ? `the ${from[0]}` : passed.length === 1 ? 'its first chamber' : 'their first chamber'}` : at.length > 1 ? 'none past its first chamber' : `${n === 2 ? 'both' : 'all'} still in the ${at[0]}`;
  }
  return say(n === 1 ? 'One bill alive, ' : `${n} bills alive, `, phrase, rest.length ? [`${n} alive`, ...rest].join(', ') : cap(phrase));
}
export const slug = s => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), issueRow = x => (db.issues || []).find(i => i.name === x || i.slug === x || i.id === x || slug(i.name) === String(x).toLowerCase()) || null, issueOf = sl => issueRow(String(sl))?.name || null, issueNames = () => (db.issues || []).map(i => i.name).sort((a, b) => a.localeCompare(b));
const wordsOf = l => (Array.isArray(l) ? l : []).map(x => String(typeof x === 'string' ? x : x?.text || '').trim()).filter(Boolean);
export const points = name => wordsOf(issueRow(name)?.talking_points);
/** what to say on one bill: its own points; when it has none, those of its issue */
/** points added to a bill or an issue that still wait for an admin's yes */
/** a short name somebody proposed, until an admin has said yes. It was nowhere to be seen, and its writer doubted that it was sent (R-440) */
export const nameHeld = b => heldFor('bill', b.id)?.fields?.nickname || '';
export const pointsWaiting = (kind, row, list) => row ? wordsOf(heldFor(kind, row.id)?.fields?.talking_points).filter(t => !list.includes(t)) : [];
export const pointsOn = n => { const b = row(n), own = b ? wordsOf(b.raw.talking_points) : [], i = !own.length && b && b.issues.find(x => wordsOf(x.talking_points).length); return { list: i ? wordsOf(i.talking_points) : own, issue: i || null }; };
/** the points that stand on the bills of an issue, each once, with the bills that have it: this year's living ones first */
function billPoints(bills, own) { const g = new Map(), said = new Set(own.map(plain)); bills.forEach(b => wordsOf(b.raw.talking_points).forEach(t => { const k = plain(t); if (said.has(k)) return; if (!g.has(k)) g.set(k, { text: t, bills: [] }); g.get(k).bills.push(b.number); })); return [...g.values()]; }
export function issue(sl) {
  const i = issueRow(String(sl)); if (!i) return null; const every = S.bills.filter(b => b.issues.some(x => x.id === i.id)), bs = every.filter(b => b.year === S.year), up = bs.filter(alive), t0 = b => { const j = job(b.number), h = hearingsOf(b.number)[0]; return j && !j.soon ? due(j).t : h ? h.at : askDay(b.number) ?? b.needs ?? gateOf(b).t; }, order = (a, b) => t0(a) - t0(b), told = b => !!(b.asked || b.promised || b.refused), nums = new Set(bs.map(b => b.number)), at = ch => up.filter(b => b.stage !== 'final' && b.chamber === ch).sort(order), ppl = {};
  up.forEach(b => b.leads.forEach(p => (ppl[p] = ppl[p] || []).push(b.number)));
  return { name: i.name, slug: i.slug || slug(i.name), row: i, about: i.description || '', bills: bs, earlier: every.filter(b => b.year !== S.year), live: up.sort(order), house: at('House'), senate: at('Senate'), final: up.filter(b => b.stage === 'final'), stopped: bs.filter(b => b.stage === 'stopped'), next: up.filter(b => b.position !== 'm').sort((a, b) => told(a) - told(b) || order(a, b)).map(b => ({ bill: b, job: job(b.number), h: hearingsOf(b.number)[0] || null, by: t0(b) }))[0] || null,
    hearings: hearings().map(h => ({ h, bills: h.bills.filter(n => nums.has(n)) })).filter(x => x.bills.length), letters: letters('all').concat(filed('all')).filter(x => nums.has(x.bill)), leads: Object.keys(ppl).sort((a, b) => ppl[b].length - ppl[a].length).map(p => ({ who: p, bills: ppl[p] })), owner: i.owner_id && active(i.owner_id) ? nameOfId(i.owner_id) : null, noLead: up.filter(b => !b.leads.length && b.position !== 'm'), notes: notesAbout(t => t.issueId === i.id || t.bill && nums.has(t.bill)), points: points(i.name), fromBills: billPoints(up.concat(bs.filter(b => !alive(b)), every.filter(b => b.year !== S.year)), points(i.name)) };
}

// ---------- testimony: this year's letters by where each stands, and every letter there is to look back at ----------
const STATE = { write: 'To write', position: 'To write', assign: 'To write', fix: 'Sent back', approve: 'Waiting for approval', second: 'Second look', file: 'Ready to file', late: 'Ready to file', check: 'Did it go in?' };
export const STATES = ['Did it go in?', 'To write', 'Sent back', 'Waiting for approval', 'Second look', 'Ready to file'];
export const letters = scope => openJobs().filter(j => STATE[j.kind] && !j.forAsk && j.ids.length && (scope === 'all' || isLead(j.b) || has(j) || j.by === me())).map(j => ({ bill: j.bill, job: j, state: STATE[j.kind], who: j.kind === 'assign' ? 'Nobody yet' : who(j), h: hearingsOf(j.bill).find(h => h.rows.some(r => r.id === j.h?.id)) || null, by: due(j).t })).sort((a, b) => a.by - b.by);
/** testimony that nobody writes yet: the bill has a hearing and no lead */
export const unwritten = () => openJobs().filter(j => j.kind === 'assign' && !j.forAsk && j.ids.length).sort(first);
export const filed = scope => S.bills.flatMap(b => b.past.filter(p => +p[1] === S.year && (scope === 'all' || isLead(b) || p[2] === me() || p.filer === me())).map(p => ({ bill: b.number, past: p, state: 'Filed', who: p.filer, today: p[4], at: p[5], t: p.t, to: cm(p[0]).full }))).sort((a, b) => b.t - a.t);
const allLetters = () => S.bills.flatMap(b => b.past.map(p => ({ bill: b.number, year: p[1], num: b.num, who: p[2], codes: [p[0]], key: p.draft.id, issue: b.issue, past: p, t: p.t, at: p[5] }))).sort((a, b) => b.t - a.t);
/** found by bill, issue, year, committee or writer. The words inside are in the Google Docs, so they are not searched. */
export function pastLetters(q) {
  const w = plain(q || '').split(/\s+/).filter(x => x && !/^(the|a|an|of|on|for|in|and|to|letters?|testimony|bill|about|by|from|we|said|wrote)$/.test(x)), l = allLetters().map(x => { const t = plain(`${x.bill} ${x.num} ${nameOf(x.bill)} ${row(x.bill)?.about || ''} ${x.issue || ''} ${x.year} ${x.who} ${x.codes.map(c => `${cm(c).full} ${c}`).join(' ')}`); return [w.filter(y => t.includes(y)).length, x]; }), top = Math.max(0, ...l.map(x => x[0]));
  return top < w.length && top * 2 <= w.length ? [] : l.filter(x => x[0] === top).map(x => x[1]);
}
/** Where a letter that is used again goes: into the one being written now, or into the bill's next one. Neither: the bill has no letter to come. */
export const nextLetter = n => { const b = row(n); return !can.words || !DEMO || !b || b.stage !== 'second' || !b.position || b.position === 'm' ? null : jobsFor(b.number).some(j => j.d && j.kind === 'write' && has(j)) ? 'now' : nextStop(b) ? 'early' : null; };
/** filed, and its hearing is still to come: there is time to put a wrong mark right. Who may: whoever marked it, the bill's leads, an admin (staff6/ui.js mayUnfile says the same) */
export const filedAhead = b => b.past.filter(p => p.draft.status === 'filed' && p.h && p.h.status !== 'cancelled' && time.toT(p.h.scheduled_at) > now());
export const canUnfile = (b, p) => filedAhead(b).includes(p) && (!p.draft.filed_by || p.draft.filed_by === meId() || admin() || b.leadIds.includes(meId()));
export const pastLetter = id => allLetters().find(x => x.key === id) || null;

// ---------- testimony that did not go in ----------
/** null, or {who, at, why}: somebody said "No testimony this time" for this hearing. h: the hearing's row, or one of hearings() */
export const noTestimony = (n, h) => { const b = row(n), r = b && h && (h.rows ? h.rows.find(x => x.bill_id === b.id) : h); return r ? noneFor(b.id, r) : null; };
/** the bill's hearings still to come that would take testimony from us: the rows, soonest first */
export const testimonyHearings = n => { const b = row(n), seen = new Set(); if (!b || b.position == null || b.position === 'm') return []; return hearingsOf(b.number).map(h => h.rows.find(r => r.bill_id === b.id)).filter(r => r && !(isDecisionRow(r) && (db.drafts?.[b.id] || []).some(d => d.committee === r.committee && d.status === 'filed')) && !seen.has(r.committee + r.scheduled_at) && seen.add(r.committee + r.scheduled_at)); };
/** this session's hearings that began with none of our testimony, where nobody had said there would be none */
export function wentWithout(n) {
  const b = row(n); if (!b || b.year !== S.year || b.position == null || b.position === 'm') return []; const ds = (db.drafts?.[b.raw.id] || []).filter(d => d.status !== 'cancelled'), seen = new Set();
  return (db.hearings || []).filter(r => r.bill_id === b.raw.id && r.status !== 'cancelled' && toT(r.scheduled_at) <= now()).filter(r => { const k = r.committee + r.scheduled_at; if (seen.has(k)) return false; seen.add(k);
    const same = d => { const h = draftHearing(d); return d.committee === r.committee && (h ? h.scheduled_at === r.scheduled_at || (d.status === 'filed' && h.status === 'cancelled') : true); };      // the same meeting posted twice, or filed for one that was moved
    const own = ds.filter(d => d.hearing_id === r.id || same(d) || (isDecisionRow(r) && d.committee === r.committee));
    if (own.some(d => d.status === 'filed' || (ready(d) && !gaveUp(d)))) return false; return !(isDecisionRow(r) && !own.length) && !noneFor(b.raw.id, r); }).map(r => ({ at: toT(r.scheduled_at), row: r, code: r.committee })).sort((a, b) => b.at - a.at);
}
const gaveUp = missed;
// Whose step it stopped at, named as the jobs name them, so that whoever reads knows whom to ask without opening people one by one (R-440). Who, never why: no blame.
// Whoever it was given to has it, before whoever sent it or leads the bill: the database's mark, or the practice copy's own (R-440).
const givenTo = (d, id, b) => (d && holderNow(d, b)) || [store.given['next:' + id], store.given[id]].find(g => g && /^(write|fix|file|late)$/.test(g.kind) && active(g.to))?.to || null;
// Waiting for approval, it waited for everybody the job asked: at the hearing its deadline was past, so whoever looks second too.
const stoppedWith = (b, d, x, st) => { const id = d?.id || `new-${x.row.id}`, one = i => i && active(i) ? i : null,
  had = one(givenTo(d, id, b)) || (st === 'approved' ? one(filerOf(d)) : one(can.begin && store.begun[id]?.by)) || one(d?.submitted_by), ids = st === 'review' ? reads(d, x.row, near(x.row)) : st === 'second_review' ? seconds(d).filter(i => i !== d.submitted_by) : had ? [had] : b.leadIds;
  const l = ids.filter(active).map(i => i === meId() ? 'you' : nameOfId(i)); return l.length ? `, with ${any(l)}` : ''; };
/** the last week's hearings that began without our testimony, newest first, for the whole team: a miss is said where people look, not only on the bill's page. how: where it had got to, and with whom. mine: I lead the bill, or it was with me */
export const missedLately = () => { const from = now() - 168, ids = new Set((db.hearings || []).filter(r => r.status !== 'cancelled' && toT(r.scheduled_at) > from && toT(r.scheduled_at) <= now()).map(r => r.bill_id));
  return S.bills.filter(b => ids.has(b.raw.id) && b.stage !== 'stopped').flatMap(b => wentWithout(b.number).filter(x => x.at > from).map(x => { const d = (db.drafts?.[b.raw.id] || []).find(d => !/^(cancelled|filed)$/.test(d.status) && (d.hearing_id === x.row.id || d.committee === x.code)), st = d && ready(d) ? 'approved' : d?.status;
    return { bill: b.number, at: x.at, code: x.code, how: (st === 'review' ? 'waited for approval' : st === 'second_review' ? 'waited for a second look' : st === 'approved' ? 'was approved and not filed' : d?.review_note ? 'was sent back to be fixed' : 'was not sent for approval') + stoppedWith(b, d, x, st),
      mine: isLead(b) || !!d && [d.submitted_by, d.approved_by].includes(meId()) || (st === 'review' && (canApprove() || reads(d, x.row, true).includes(meId()))) || (st === 'second_review' && second()) }; })).sort((a, b) => b.at - a.at); };
// Approved, its hearing begun, and nobody has said whether it went in. It stays in sight until somebody does, and is never called a miss: nobody knows (R-440).
// The tracker's own "Did it go in?" job is the question, so a filing that is recorded has none. p: only the rows of a bill they lead or testimony they approved.
export const notKnown = () => db.noFiledUnread ? [] : S.jobs.filter(j => j.kind === 'check' && !j.done && j.d && j.b.stage !== 'stopped' && !(db.drafts?.[j.b.id] || []).some(d => d.status === 'filed' && d.committee === j.d.committee && (d.hearing_id === j.d.hearing_id || d.id === j.d.id))).map(j => {
  const ids = j.ids.length ? j.ids : j.had || [], by = j.d.second_approved_by || j.d.approved_by, at = j.d.second_approved_by ? j.d.second_approved_at : j.d.approved_at, name = i => i === meId() ? 'you' : nameOfId(i), approvers = [j.d.approved_by, j.d.second_approved_by].filter(Boolean);
  return { unknown: true, bill: j.bill, at: j.start, job: { ...j, ids }, how: `Not known if it went in${ids.length ? `, with ${any(ids.map(name))}` : ''}`, approval: by && nameOfId(by) ? `${by === meId() ? 'You' : nameOfId(by)} approved it${at ? ` ${when(toT(at))}` : ''}` : '',
    about: p => isLead(j.b, p) || approvers.includes(idOf(p)), mine: isLead(j.b) || approvers.includes(meId()) }; }).sort((a, b) => b.at - a.at);
/** approved, its hearing more than a week gone, and nobody has said whether it went in */
export const unsaid = n => S.jobs.filter(j => j.old && !j.done && j.bill === n);
export { spotSay, NONE, AFTER, workday };
// Late testimony needs one approval (R-440, can.oneApproval): why, wherever the job stands. "Within", because the 6 hours are counted to the minute.
const closeBy = j => `the Capitol’s deadline ${!lateForOne(j.d) ? 'was close when it was approved' : toT(j.h.testimony_deadline) <= now() ? 'has passed' : `is within ${ONE_APPROVAL_HOURS} hour${ONE_APPROVAL_HOURS === 1 ? '' : 's'}`}`;
/** why this testimony may be filed without the second look a bill's first one gets. '' when it had both, or needed only one */
export const oneSays = j => j && j.one && j.d && !j.done && /^(file|late)$/.test(j.kind) ? `One approval is enough, because ${closeBy(j)}` : '';
/** the first testimony on a bill needs a second look after this approval (migration 212): said before the press, or two that look alike go different ways and nobody knows why (R-440) */
export const lookedAfter = j => { if (j.kind !== 'approve' || !j.d || (db.drafts?.[j.b.id] || []).some(x => x.id !== j.d.id && sparesSecond(x))) return ''; if (askerOf(j.d) === meId()) return 'You asked for a change, so your approval finishes it'; if (lateForOne(j.d) && j.d.submitted_by !== meId()) return `The first testimony on this bill. Your approval is enough, because ${closeBy(j)}`; const l = seconds({ ...j.d, status: 'second_review', approved_by: meId() }).filter(x => !isAway(x)).map(nameOfId).filter(p => p && p !== me() && p !== nameOfId(j.d.submitted_by)); return l.length ? `The first testimony on this bill: ${list(l, 'or')} looks at it after you` : ''; };
/** who could give the second look, when one is still needed and every one of them is away (ids); else nobody */
export const secondAway = j => { if (!can.away || !j.d || j.done || !/^(approve|second)$/.test(j.kind)) return [];
  if (j.kind === 'approve' && ((db.drafts?.[j.b.id] || []).some(x => x.id !== j.d.id && sparesSecond(x)) || askerOf(j.d) === meId() || lateForOne(j.d))) return [];
  const l = seconds({ ...j.d, status: 'second_review', approved_by: j.kind === 'second' ? j.d.approved_by : has(j) ? meId() : j.ids[0] }).filter(x => x !== j.d.submitted_by); return l.length && l.every(isAway) ? l : []; };
export { holidayOf };
/** our own time where it moved off a weekend or a holiday: 'Friday, because Monday is a holiday'. And where it had passed already when the hearing was posted: that nobody is late. */
export const movedSays = j => { const full = t => longDay(t).split(',')[0];
  if (j.team && j.from != null && due(j).whose === 'team') { const h = holidayOf(time.ymd(j.from)); return `${full(j.team)}, ${h ? `because ${full(j.from)} is a holiday` : 'our last working day before the weekend'}`; }
  return j.missedIt != null && !j.done && !j.late ? `It was posted after ${when(j.missedIt)}, our last working time for this, so nobody is late` : ''; };
/** a time on a weekend or a holiday: which holiday, and the last working day before it. '' on a working day, and once that day is over */
export const offSays = t => { const hol = n => holidayOf(time.ymd(time.T(n, 12))), off = n => time.weekday(time.T(n, 12)) % 6 === 0 || !!hol(n), full = n => longDay(time.T(n, 12)).split(',')[0]; let d = dayOf(t), n = d; if (d < 1 || !off(d)) return ''; while (n > 0 && off(n)) n--; if (off(n)) return '';
  return `${hol(d) && hol(d) !== 'Good Friday' ? `${full(d)} is ${hol(d)}. ` : hol(d) ? 'It is Good Friday. ' : ''}${n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : full(n)} is the last working day before it`; };

// ---------- what the team tells one another about a bill ----------
export const talk = n => S.messages.filter(t => t.bill === n).sort((a, b) => a.at - b.at || a.n - b.n);
// One rule for the number at the top and the lines on Next Up (R-440). Only the last 7 days, so that old notes are not all news on the first day; after your own last look at the bill's messages; not answered; not a request that has been done.
// Worked out once for each drawing: it is asked for several times in a row, and with a busy week's messages that was most of the time a drawing took (R-440).
let unreadNow = null;
export const unread = () => unreadNow || (queueMicrotask(() => { unreadNow = null; }), unreadNow = readUnread());
const readUnread = () => S.messages.filter(t => t.who !== me() && now() - t.at < 7 * 24 && !((DEMO && store.read[`chat-${t.billId}`]?.[meId()] || db.chatSeen?.[t.billId]) >= t.raw.created_at) && !S.messages.some(x => x.bill === t.bill && x.who === me() && x.at > t.at) && forMe(t) && !became(t)).sort((a, b) => b.at - a.at);
export { forMe };
/** A nudge asks for one thing, or for the same person's few (act.js nudgeSays). Once all of it is done, by anybody: what became of it, "You approved it, 12:11 PM". '' until then, and for every other message. */
export function became(t) {
  const l = asksIn(t), got = l.map(a => becameOf(t, a.bill, a.kind)); if (!l.length || !got.every(Boolean)) return '';
  return l.length === 1 ? got[0] : 'Nothing here is left to do';
}
function becameOf(t, n, k) {
  const b = bill(n); if (!b) return '';
  // Still on somebody's list, for this letter or another one on the bill: not done, and nothing is said.
  if ([...S.jobs, ...(S.tell || [])].some(j => !j.done && j.bill === n && (j.kind === k || (k === 'file' && j.kind === 'late')))) return '';
  const since = v => !!v && toT(v) >= t.at, had = v => !!v && toT(v) <= t.at, said = (who, did, at) => `${!who ? 'Somebody' : who === me() ? 'You' : who} ${did}, ${dayOf(at) === 0 ? clockTime(at) : when(at)}`;
  if (k === 'ask' || k === 'vote') { const l = (b.asked || b.promised || b.refused) && Object.values(b.ask.each).sort((x, y) => x.at - y.at).at(-1); return l && l.at >= t.at ? said(l.by, 'asked', l.at) : ''; }      // the newest of the chairs' rows: with two chairs, one may have been asked before the nudge
  if (k === 'assign') { const l = b.leads.map(p => p === me() ? 'You' : p).sort((x, y) => (y === 'You') - (x === 'You')); return !l.length ? '' : `${list(l)} ${l.length > 1 || l[0] === 'You' ? 'lead' : 'leads'} it now`; }
  if (k === 'position') return b.position == null ? '' : 'Our side is chosen';
  if (k === 'no') { const m = S.messages.find(x => x.bill === n && x.id !== t.id && x.at >= t.at && /said no/i.test(x.text) && !/^@\S+ [^:]*said no: /.test(x.text)); return m ? said(m.who, 'told the team', m.at) : ''; }
  // A step on testimony. The words name the bill, not the letter, so every letter they could have meant must have had the step, or nothing is said.
  const note = d => { const n = store.note[d.id]; return n && (DEMO || n.text === d.review_note) ? n : null; }, sent = d => d.status === 'draft' && d.review_note ? toT(note(d)?.at ?? d.updated_at) : null;
  const on = (d, at, by, did) => since(d[at]) ? { at: toT(d[at]), say: said(d[by] && nameOfId(d[by]), did, toT(d[at])) } : null, filed = d => on(d, 'filed_at', 'filed_by', 'filed it');
  const back = d => sent(d) != null && sent(d) >= t.at ? { at: sent(d), say: said(note(d)?.by || (d.asked_by && nameOfId(d.asked_by)), 'sent it back', sent(d)) } : null;
  const open = d => (had(d.submitted_at) || had(d.created_at)) && !had(d.filed_at) && !(sent(d) != null && sent(d) < t.at);      // there when the words were written, and not yet past it
  const [meant, got] = k === 'approve' ? [d => open(d) && !!d.submitted_at && !had(d.approved_at), d => on(d, 'approved_at', 'approved_by', 'approved it') || filed(d) || back(d)]
    : k === 'second' ? [d => open(d) && !!d.approved_at && !had(d.second_approved_at) && !(d.status === 'approved' && !d.second_approved_at), d => on(d, 'second_approved_at', 'second_approved_by', 'gave it a second look') || filed(d) || back(d)]
    : k === 'file' ? [d => open(d) && !!d.approved_at, filed]
    : k === 'check' ? [d => open(d) && !!d.approved_at, d => filed(d) || (missed(d) ? { at: -Infinity, say: 'It did not go in' } : null)]
    : k === 'write' ? [d => !had(d.submitted_at) && !had(d.filed_at), d => on(d, 'submitted_at', 'submitted_by', 'wrote it') || filed(d)]
    : [d => since(d.submitted_at) || sent(d) != null, d => on(d, 'submitted_at', 'submitted_by', 'sent it again') || filed(d)];
  // A letter whose hearing had begun by then, with nothing done on it since, is an old one and not what was meant (but "Did it go in?" is about just those).
  const begun = d => { const h = draftHearing(d); return !!h && toT(h.scheduled_at) <= t.at; };
  const found = (db.drafts?.[b.id] || []).filter(d => d.status !== 'cancelled' && meant(d) && (k === 'check' || got(d) || !begun(d))).map(got);
  if (found.length && found.every(Boolean)) return found.sort((x, y) => x.at - y.at).at(-1).say;
  // Its hearing was called off and no other is set: there is nothing left to do, and the nudge stops counting.
  const ahead = (db.hearings || []).filter(h => h.bill_id === b.id && toT(h.scheduled_at) > t.at);
  if (k === 'check' || !ahead.length) return '';
  if (ahead.every(h => h.status === 'cancelled')) return 'The hearing was cancelled';
  // Nothing left to write: the lead said so, or (no job of this kind being open) every hearing since has begun. Left as a live line it read as something to do now (R-440).
  const live = ahead.filter(h => h.status !== 'cancelled'), none = k === 'write' ? live.map(h => noTestimony(n, h)) : [];
  if (none.length && none.every(Boolean)) return said(none.at(-1).who, 'decided: no testimony this time', none.at(-1).at);
  return live.every(h => toT(h.scheduled_at) <= now()) ? 'The hearing is over' : '';
}
// The words nudges had until 26 Dec 2026, by kind: the titles in KIND, and the ones titleOf makes out of names. Messages already sent keep them.
const NAMED = { approve: /^(please approve my|approve .+) testimony: /, ask: /^ask .+ for a hearing: /, vote: /^ask .+ for a vote: /, no: /^(the chairs?|one chair) said no: / };
const oldKind = words => Object.keys(KIND).find(k => k !== 'late' && (NAMED[k] ? NAMED[k].test(words) : words.startsWith(`${KIND[k][0].toLowerCase()}${KIND[k].slice(1)}: `)));
/** what a message nudges about: each bill it names, with the kind of job. [] when it is no nudge. As act.js nudgeSays writes it, or the old way: "@Name the job's title: HB 1, its name. 3 hours left." */
export const asksIn = t => { const l = nudgeAsks(t.text); if (l.length) return l; const to = /^@\S+ /.exec(t.text), words = to ? t.text.slice(to[0].length) : '', k = to && oldKind(words); return k && words.slice(words.indexOf(': ') + 2).startsWith(`${t.bill}, `) ? [{ bill: t.bill, kind: k }] : []; };
export const nudgeOf = t => asksIn(t).find(a => a.bill === t.bill)?.kind || '';
// The line "No testimony this time" and its way back leave on a bill (act.js noneNote): fixed words, the committee and the time, then a reason if one was typed.
const reasonOf = t => { const m = new RegExp(`^(${NONE}|${AFTER}): .*?(noon|\\d [AP]M)\\.`).exec(t.text); return m && t.text.slice(m[0].length).trim(); };
/** is this for nobody but whom it names? A nudge (ours, or staff v6's "From Team:"), whose sender is told only that one person gets it; and the button's line with no reason, which nobody wrote. */
export const namedOnly = t => !!asksIn(t).length || /^(@\S+ )+From (Team|People|Slipping): /.test(t.text) || reasonOf(t) === '';
/** a message as its line on Next Up says it: without the names when you are one; a nudge without its bill's number, which stands before it, and once its day is over without its times, which say today and tomorrow; the button's line without the committee's code */
export const lineSays = t => { const why = reasonOf(t); if (why) return `${t.text.startsWith(NONE) ? NONE : AFTER}: ${why}`;
  const said = t.to.includes(me()) ? t.text.replace(/^(@[^\s,:]+[,:]?\s+)+/, '') : t.text, l = asksIn(t); if (!l.length) return said;
  const s = l.length === 1 ? said.replace(` ${t.bill}, `, ' ') : said, past = dayOf(t.at) !== 0;
  return (!past ? s : l.length === 1 ? s.replace(/, (by|until) [^,]+\.$/, '.') : s.replace(/ (by|until) [^,]+?(?=,|\.$)/g, '')).replace(/ (time is up|\d+ (minutes?|days?) left|\d+ hours?( \d+ min)? left)\.$/, ''); };
export const saidBy = t => `${t.who === me() ? 'You' : t.who}, ${dayOf(t.at) >= -1 ? `${day(t.at)} ${clockTime(t.at)}` : date(t.at)}`;
export { namedIn };

/** What an admin leads alone (Nate). While they are away it can be taken over by whoever approves or gives the second look, who leads the bill from then on, and by nobody else (Nate, 24 Dec 2026: "Kris, Jaylen or Jess"). */
const adminId = id => !!db.advocates.find(a => a.id === id)?.is_admin;
export const adminLed = b => !!b && b.leadIds.length > 0 && b.leadIds.every(adminId), adminJob = j => adminLed(j.b) && j.ids.every(adminId), covers = () => db.advocates.filter(a => a.is_active !== false && !a.is_admin && (approves(a) || a.is_reviewer)).sort((x, y) => approves(y) - approves(x)).map(a => nameOfId(a.id));
const cover = () => admin() || canApprove() || second();
/** may you change who leads it */
export const mayLead = b => !adminLed(b) || cover();
/** the plain "Lead this bill" is offered, unless the same screen offers to take the bill over */
export const offersLead = b => mayLead(b) && !(adminLed(b) && S.jobs.some(j => j.b === b && canTake(j)));
/** canTake: a teammate's job you may do in their place. Whoever leads the bill, an approver and the admin are offered it, and only the steps the database takes from anybody on staff; approving is with everyone allowed to already. */
export const state = () => S, on = f => listeners.push(f), twinName = n => { const b = row(n); return !!b && S.bills.some(x => x !== b && x.name === b.name); }, season = seasonOf, canApprove = () => approves(db.me), admin = () => !!db.me?.is_admin, canTake = j => !!j && !j.done && !j.soon && j.ids.length > 0 && !has(j) && (adminJob(j) ? cover() && /^(write|fix|file|late|check|ask|vote|position)$/.test(j.kind) : /^(write|fix|file|late|check|ask|vote)$/.test(j.kind) && (isLead(j.b) || canApprove() || admin())), second = () => !!db.me?.is_reviewer;
export const NOW = now, bills = () => S.bills;
export { now, dayOf, date, day, when, left, dayOnly, clockTime as time, can, DEMO, nameOfId, idOf, personOf, spaced, titled, seconds, askTodo, isAskNote };
