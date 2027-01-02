// Next Up 2: the words and presses of "I am away until" (R-440, away.js). Off (can.away), every function here answers with nothing.
import * as M from './m.js';
import * as AW from './away.js';
import { APP } from './app.js';
import { draftHearing } from '../staff6/model.js';
import { KIT as K } from './kit.js';
import { S, DEMO } from '../staff6/data.js';
import { store } from './keep.js';
import { build, approvers, reads } from './build.js';
import './places.js';   // it sets K.place
import { ONE_APPROVAL_HOURS } from './can.js';
import * as time from './time.js';

const esc = s => K.esc(s), does = (...a) => K.does(...a), name = id => M.nameOfId(id), WD = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' };
const on = () => M.can.away && !!S.me;
/** the day somebody is back: "Thursday", and past this week "Thursday 12 March" */
const dayName = until => { const t = time.dayT(until), [wd, ...d] = M.date(t).split(' '), far = M.dayOf(t) > 6; return far ? `${WD[wd] || wd} ${d.join(' ')}` : M.dayOf(t) === 0 ? 'today' : M.dayOf(t) === 1 ? 'tomorrow' : WD[wd] || wd; };
/** the day of the return, in a sentence that says back: on Friday, tomorrow */
const onDay = until => (d => /^to/.test(d) ? d : `on ${d}`)(dayName(until));
// whom you have it for: not somebody whose work was yours too before they left
const stood = j => on() && j?.for && !j.already.includes(S.me.id) && AW.awayOf(j.for);
/** "For Kevin, back Thursday": on every job somebody has for a teammate who is away */
export const forSay = j => { const r = stood(j); return r ? `For ${name(j.for)}, back ${dayName(r.until)}` : ''; };
const WHAT = k => /approve|second/.test(k) ? ['approval', 'approvals'] : /ask|vote/.test(k) ? ['ask', 'asks'] : /position|assign/.test(k) ? ['choice', 'choices'] : ['testimony', 'testimonies'];
/** "2 testimonies and 1 approval" */
const tally = jobs => { const c = new Map(); jobs.forEach(j => { const [one, many] = WHAT(j.kind); c.set(one, [(c.get(one)?.[0] || 0) + 1, many]); }); return M.list([...c].map(([one, [n, many]]) => `${n} ${n > 1 ? many : one}`)); };
/** what is still with somebody away, because nobody here can take it */
const waits = (jobs, p) => `${tally(jobs)} ${jobs.length > 1 ? 'wait' : 'waits'} for ${p === S.me.id ? 'you' : name(p)}, nobody here has ${jobs.length > 1 ? 'them' : 'it'}`;
/** who has their work now: the people the jobs went to, else whoever was chosen for what comes up; and what stayed with them */
const holds = (p, r) => { const jobs = M.state().jobs.filter(j => !j.done && !j.soon), here = x => !AW.isAway(x), left = jobs.filter(j => j.ids.includes(p));
  const l = [...new Set(jobs.filter(j => j.for && j.fors.includes(p)).flatMap(j => j.ids))].filter(here);
  return { left, who: (l.length ? l : r.to && here(r.to) && !left.length ? [r.to] : []).map(x => x === S.me.id ? 'you' : name(x)) }; };
/** yours: "your work" or "their work" */
const hasSay = (p, r, yours) => { const { left, who } = holds(p, r);
  const out = [who.length ? `${esc(M.list(who)).replace(/^you/, 'You')} ${who.length > 1 || who[0] === 'you' ? 'have' : 'has'} ${yours} work` : '', left.length ? esc(waits(left, p)) : ''].filter(Boolean);
  return out.join('. ') || `Nothing of ${yours.replace('your', 'yours').replace('their', 'theirs')} is waiting`; };
// Nobody who may approve is here. Who may approve is not widened (Nate's to decide): it is said, so that nobody writes "to Kris" and waits.
const either = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} or ${l.at(-1)}` : l[0];
/** writer: whose testimony ('' for anybody's). h: its hearing; with none, said of the deadlines while they are away */
function nobody(writer, h, short) {
  const d = { submitted_by: writer }, may = [...new Set([...approvers(d, h), ...reads(d, h)])]; if (!may.length || !may.every(AW.isAway)) return '';
  const late = !h || (h.testimony_deadline && time.toT(h.testimony_deadline) > time.now()) ? S.advocates.filter(a => a.is_active !== false && a.is_reviewer && a.id !== writer && !AW.isAway(a.id)).map(a => name(a.id)) : [];
  if (short) return `${awayFor(may)}${late.length ? `; ${either(late)} can approve in the last six hours` : '; nobody can approve before then'}`;
  return `${awayFor(may)}${late.length ? `. ${either(late)} can approve in the last six hours before ${h ? 'the' : 'a'} deadline` : '; nobody can approve before then'}`;
}
/** "are away, back on Tuesday"; back on different days, only the first one back is named: the earlier day said of both was untrue of the other */
function awayFor(l) {
  const say = x => x === S.me.id ? 'you' : name(x), many = x => x.length > 1 || x[0] === 'you', Say = x => M.list(x).replace(/^you/, 'You'), who = l.map(say);
  const day = l.map(x => AW.awayOf(x).until).sort()[0], first = l.filter(x => AW.awayOf(x).until === day).map(say);
  return `${Say(who)} ${many(who) ? 'are' : 'is'} away${first.length === l.length ? `, back ${onDay(day)}` : `. ${Say(first)} ${many(first) ? 'are' : 'is'} back ${dayName(day)}`}`;
}
/** the first testimony on a bill waits for a second approval, and everybody who could give it is away. Who may give it is not widened here either */
export function secondSay(j, short) {
  const l = on() ? M.secondAway(j) : []; if (!l.length) return ''; const t = j.h?.testimony_deadline;
  return `${awayFor(l)}${short ? '' : `; nobody can give the second approval before then${M.can.oneApproval && t && time.toT(t) > time.now() ? `. One approval is enough in the last ${ONE_APPROVAL_HOURS === 6 ? 'six' : ONE_APPROVAL_HOURS} hours before the deadline` : ''}`}`;
}
/** testimony that is sent, and everybody it waits for is away: until when, and who can approve in the last six hours. short: for a line in a list */
export const approveSay = (j, short) => on() && !j.done && j.kind === 'approve' && j.ids.length && j.ids.every(AW.isAway) ? nobody(j.d?.submitted_by, j.h, short) : '';
/** on testimony that needs an approval nobody here can give */
export function nobodySay(j) {
  if (!on() || j.done || !/^(write|fix|approve|second)$/.test(j.kind)) return '';
  const t = (/^(write|fix|approve)$/.test(j.kind) ? nobody(j.kind === 'approve' ? j.d?.submitted_by : M.meId(), j.h) : '') || secondSay(j); return t ? `<p class="nx-nobody">${esc(t)}.</p>` : '';
}
/** "Away until Thursday", for Team and a person's page */
export const awaySay = p => { const r = on() && AW.awayOf(M.idOf(p)); if (!r) return ''; return `Away, back ${onDay(r.until)}. ${hasSay(M.idOf(p), r, 'their')}`; };
/** at the top of Team: who is away until when, and who has their work, in one line */
export const teamSay = () => { if (!on()) return ''; const l = Object.entries(AW.records()).filter(([, r]) => AW.active(r)).map(([p, r]) => { const { who } = holds(p, r); return `${name(p)}, back ${onDay(r.until)}${who.length ? ` (${M.list(who)})` : ''}`; }); return l.length ? `<p class="nx-awaysay"><b>Away:</b> ${esc(l.join('; '))}</p>` : ''; };
// Somebody away does not count as going to a hearing that falls before they are back. Nobody is put down in their place.
const goneAt = (id, at) => { const r = on() && AW.awayOf(id); return r && at < AW.endOf(r) ? r : null; };
export const goneSay = (id, at) => { const r = goneAt(id, at); return r ? `${id === S.me.id ? 'You said you would go, and are' : `${name(id)} said they would go, and is`} away, back ${onDay(r.until)}` : ''; };
/** the hearings before somebody is back that they said they would go to, or of bills they lead alone with nobody going. l: [{ p, until }]. -> [{ h, bills, others }] */
function hearingsGone(l) {
  const gone = (h, p) => l.some(x => x.p === p && h.at < time.dayT(x.until, 0));
  return M.hearings().filter(h => h.at > M.NOW()).sort((a, b) => a.at - b.at).flatMap(h => {
    const said = M.goingTo(h), others = said.filter(x => !gone(h, x) && !goneAt(x, h.at)), went = said.some(x => gone(h, x)), mine = h.bills.filter(n => { const b = M.bill(n); return b.position !== 'm' && b.leadIds.length === 1 && gone(h, b.leadIds[0]); });
    return went || (mine.length && !others.length) ? [{ h, bills: went ? h.bills : mine, others }] : [];
  });
}
/** in the form, in full. whose: "they are", "you are" */
function hearingsSay(p, until, whose) {
  const by = new Map();
  hearingsGone([{ p, until }]).forEach(({ h, bills, others }) => {
    const who = others.map(x => x === S.me.id ? 'you' : name(x)), go = who.length ? `${M.list(who).replace(/^you/, 'You')} ${who.length > 1 || who[0] === 'you' ? 'are' : 'is'} going` : 'Nobody has said they are going';
    (by.get(go) || by.set(go, []).get(go)).push(`${M.list(bills)} ${M.when(h.at)}, ${M.roomSay(h)}`);
  });
  const out = [...by].map(([go, x]) => `${x.slice(0, 4).join('; ')}${x.length > 4 ? `; and ${x.length - 4} more` : ''}. ${go}.`);
  return out.length ? `Hearings while ${whose} away: ${out.join(' ')}` : '';
}
/** in the stand-in's note, which stands in the narrow margin of a laptop: only those with nobody going, by bill, each a press to its time and room. More words pushed OK out of sight */
function hearingsNote(l) {
  const x = hearingsGone(l).filter(x => !x.others.length), more = x.length - 3;
  return x.length ? `<p class="nx-hears">Hearings, nobody going: ${x.slice(0, 3).map(({ h, bills }) => `<button type="button" class="nx-awaycancel nx-hear" ${does('leaf', 'hearing', h.id)}>${esc(bills[0])}</button>`).join(', ')}${more > 0 ? ` and ${more} more` : ''}</p>` : '';
}

/** on a bill's page: a lead who is away, and testimony somebody reads in an approver's place */
export function billSay(n) {
  if (!on()) return ''; const b = M.bill(n), jobs = M.state().jobs.filter(j => !j.done && !j.soon && j.b === b && j.for);
  const who = [...new Set([...b.leadIds.filter(AW.isAway), ...jobs.flatMap(j => j.fors)])];
  const second = [...new Set(M.state().jobs.filter(j => !j.done && !j.soon && j.b === b).flatMap(j => [approveSay(j), secondSay(j)]).filter(Boolean))].map(t => `<p class="nx-awaysay"><b>${esc(t)}.</b></p>`).join('');
  return second + who.map(p => { const has = [...new Set(jobs.filter(j => j.fors.includes(p)).flatMap(j => j.ids))].filter(x => !AW.isAway(x)).map(x => x === S.me.id ? 'you' : name(x)), mine = p === S.me.id;
    return `<p class="nx-awaysay"><b>${mine ? 'You are' : `${esc(name(p))} is`} away, back ${esc(onDay(AW.awayOf(p).until))}.</b> ${has.length ? `${esc(M.list(has)).replace(/^you/, 'You')} ${has.length > 1 || has[0] === 'you' ? 'have' : 'has'} the work on this bill` : ''}</p>`; }).join('');
}

/** in the place of "Do it yourself" for somebody who is away: the press would only hand it to their stand-in again */
export const backSay = () => on() && AW.isAway(S.me.id) ? '<p class="nx-awaysay">To do it yourself, press “I am back” first.</p>' : '';
// Under a name to choose from: whoever is away is not free. Where a job is handed over, it says where it would really go (a tile is narrow: few words).
export const tileSay = (p, lead) => { const r = on() && AW.awayOf(M.idOf(p)); if (!r) return ''; const to = !lead && r.to && !AW.isAway(r.to) ? (r.to === S.me.id ? 'you' : esc(name(r.to))) : ''; return `<span class="nx-gone">${to ? `Away, goes to ${to}` : `Away, back ${esc(onDay(r.until))}`}</span>`; };

/** somebody with no job now, said of them: what can wait is theirs all the same, and "nothing to do now" read as free (round 2) */
K.freeSay = p => { const id = M.idOf(p), n = M.state().jobs.filter(j => !j.done && j.soon && M.asking(j) && j.ids.includes(id)).length; return `nothing due now${n ? `, ${n} ${n > 1 ? 'hearings' : 'hearing'} to ask for` : ''}`; };

// ---------- the form: a day, a name, what goes to whom, one press ----------
let form = null;      // { p: whose, until, to, shown: the absence the page showed when it was opened (the real tracker's row) }
// the days they can be back: working days of the next three weeks
const days = () => { const l = []; for (let i = 1; l.length < 12 && i < 30; i++) { const t = time.T(M.dayOf(M.NOW()) + i, 12), y = time.ymd(t), w = time.weekday(t) % 7; if (w !== 0 && w !== 6 && !M.holidayOf(y)) l.push([y, `${WD[M.date(t).split(' ')[0]]} ${M.date(t).split(' ').slice(1).join(' ')}`]); } return l; };
const theirs = id => M.state().jobs.filter(j => !j.done && !j.soon && j.ids.includes(id));
const others = p => M.people().map(n => M.idOf(n)).filter(id => id !== p && !AW.isAway(id));
// who can be named. Somebody else saying an admin is out may only name whoever can take over the bills that admin leads alone (away.js); the admin may name anybody.
const boss = p => !!S.advocates.find(a => a.id === p)?.is_admin && p !== S.me.id, offered = p => others(p).filter(id => !boss(p) || AW.covering(id));
/** the name already chosen: whoever also leads the most of the bills with work open. Nobody: nobody */
const obvious = p => { const bills = [...new Set(theirs(p).map(j => j.b))], n = id => bills.filter(b => b.leadIds.includes(id)).length; const l = offered(p).map(id => [n(id), id]).sort((a, b) => b[0] - a[0]); return l[0]?.[0] && l[0][0] !== l[1]?.[0] ? l[0][1] : ''; };
/** the hearings and votes that can still wait to be asked for: they go too, and nobody was told. The first day is the last one on which the first of them helps */
const laterAsks = (p, jobs, mine) => {
  const l = jobs.filter(j => !j.done && j.soon && /^(ask|vote)$/.test(j.kind) && (mine ? j.fors?.includes(p) && j.ids.includes(S.me.id) && !j.already?.includes(S.me.id) : j.fors?.includes(p) || j.ids.includes(p))).sort((a, b) => M.due(a).t - M.due(b).t); if (!l.length) return '';
  const n = l.length, to = new Map(), first = M.date(M.due(l[0]).t); l.forEach(j => { const w = M.list(j.ids.filter(x => x !== p).map(x => x === S.me.id ? 'you' : name(x))); if (w) to.set(w, (to.get(w) || 0) + 1); }); const who = [...to].sort((a, b) => b[1] - a[1]);
  return mine ? `${n} more ${n > 1 ? 'hearings' : 'hearing'} to ask for later, ${n > 1 ? 'the first ' : ''}by ${first}.` : who.length ? `${n} ${n > 1 ? 'hearings' : 'hearing'} to ask for later, ${n > 1 ? 'the first ' : ''}by ${first}: ${M.list(who.map(([w, k]) => who.length > 1 ? `${k} to ${w}` : `to ${w}`))}.` : '';
};
/** what would go to whom, by name: the page works the team's jobs out as if it were so, and then as they are */
export function preview(p, until, to) {
  const had = store.away?.[p], on = AW.awayOf(p), l = (store.away ||= {}), say = x => x === S.me.id ? 'you' : name(x); let before = on ? [] : theirs(p), after, files = new Map();
  try {
    if (on) { delete l[p]; before = build().jobs.filter(j => !j.done && !j.soon && j.ids.includes(p)); }      // "Change": counted from what is theirs, as the first time
    l[p] = { ...(on || { did: {}, before: had ? [...(had.before || []), had] : [] }), until, to, by: S.me.id, ended: 0 }; after = build().jobs;
    // What waits for approval and is theirs to file afterwards goes too.
    after.filter(j => !j.done && !j.soon).forEach(j => { const f = M.filers(j); if (!f || f.own !== p || f.ids.includes(p)) return; const who = M.list(f.ids.map(say)); files.set(who, (files.get(who) || new Set()).add(j.d.id)); });
  } finally { if (had) l[p] = had; else delete l[p]; }
  // Job by job, as the notice of whoever stands in counts it: two counts of the same work differed (R-451).
  const counts = new Map(), leads = new Map(), stays = [];
  // Never somebody who is away themselves. What is left with nobody here is said too.
  before.forEach(j => { const a = after.find(x => x.id === j.id && x.kind === j.kind && !x.done), l = a ? a.ids.filter(x => x !== p && !AW.isAway(x)) : []; if (!l.length) { if (a?.ids.length) stays.push(j); return; } const who = M.list(l.map(x => x === S.me.id ? 'you' : name(x)));
    if (!/approve|second/.test(j.kind) && l.every(x => j.b.leadIds.includes(x)) && !(l.length === 1 && l[0] === to)) { if (!leads.has(who)) leads.set(who, new Set()); leads.get(who).add(j.bill); }
    else { const c = counts.get(who) || counts.set(who, new Map()).get(who), [one, many] = WHAT((a || j).kind); c.set(one, [(c.get(one)?.[0] || 0) + 1, many]); } });
  const out = [...counts].map(([who, c]) => { const l = [...c].map(([one, [n, many]]) => `${n} ${n > 1 ? many : one}`), total = [...c.values()].reduce((s, x) => s + x[0], 0); return `${M.list(l)} ${total > 1 ? 'go' : 'goes'} to ${who}.`; });
  leads.forEach((bills, who) => { const l = [...bills], two = who.includes(' and '); out.push(`${M.list(l)} ${l.length > 1 ? 'go' : 'goes'} to ${who}, who also ${two || who === 'you' ? 'lead' : 'leads'} ${l.length > 1 ? 'them' : 'it'}.`); });
  files.forEach((ids, who) => { const n = ids.size; out.push(`${n}${out.length ? ' more' : n > 1 ? ' testimonies' : ' testimony'} ${n > 1 ? 'go' : 'goes'} to ${who} to file once ${n > 1 ? 'they are' : 'it is'} approved.`); });
  if (stays.length) out.push(`${waits(stays, p)}.`);
  const later = laterAsks(p, after); if (later) out.push(later);
  return out;
}
/** who gets what comes up: the one chosen, or what happens when nobody is; and where approvals go when the one chosen cannot give them */
function meanwhile(p, to) {
  const say = id => id === S.me.id ? 'you' : esc(name(id)), who = id => S.advocates.find(a => a.id === id) || {}, signs = a => !!a.is_admin || !!a.can_approve, last = AW.lastResort(p), signer = AW.lastResort(p, true), P = who(p), T = who(to);
  const out = [`What comes up meanwhile goes ${to ? `to ${say(to)} too` : `to somebody already on the bill${last ? `, or to ${say(last)} if there is no one` : ''}`}.`];
  const Say = id => say(id).replace(/^you/, 'You'), goes = signer ? `go to ${say(signer)}` : `wait for ${p === S.me.id ? 'you' : say(p)}`;
  if (signs(P) && !(to && signs(T))) out.push(!to ? `New approvals ${goes}.` : T.is_reviewer ? `${Say(to)} can approve only when a deadline is close, so until then new approvals ${goes}.` : `${Say(to)} cannot approve testimony, so new approvals ${goes}.`);
  else if (P.is_reviewer && !signs(P) && to && !T.is_reviewer) out.push(`${Say(to)} cannot give a second approval, so those stay with whoever else can.`);
  if (boss(p)) out.push(`Only somebody who approves can take over the bills ${say(p)} leads alone.`);
  // The tracker's messages do not know who is away (sql/07_away.md, 4). Said before the press, or the one chosen waits for a message that goes to somebody else.
  if (!DEMO) out.push(`Emails and Slack messages still go to ${say(p)}.`);
  return out.join(' ');
}
// For two working days after the return the person's page says so, and who had the work: otherwise nothing shows that they were out.
function backSince(p, me) {
  const r = AW.records()[p]; if (!r || AW.active(r)) return ''; const day = time.ymd(AW.endOf(r)), today = M.dayOf(M.NOW()); let n = 0;
  for (let i = -20; i <= 0; i++) { const t = time.T(today + i, 12), y = time.ymd(t), w = time.weekday(t) % 7; if (y > day && w !== 0 && w !== 6 && !M.holidayOf(y)) n++; }
  if (n > 2 || day < time.ymd(time.T(today - 20, 12))) return '';
  // The one chosen is named only if they were here when this person came back: somebody away then did not have it.
  const t = AW.records()[r.to], gone = !!t && AW.startOf(t) < AW.endOf(r) && AW.endOf(t) >= AW.endOf(r);
  const who = [...new Set([gone ? '' : r.to, ...AW.didFor(p, r, M.bills()).map(x => x.by)])].filter(x => x && x !== p).map(x => x === S.me.id ? 'you' : name(x));
  return `<p class="nx-awaysay">Back since ${esc(dayName(day))}.${who.length ? ` ${esc(M.list(who).replace(/^you/, 'You'))} had ${me ? 'your' : 'their'} work.` : ''}</p>`;
}
/** under your own name (me.js), and on a teammate's page under Team (places.js) */
/** margin: beside the work on a laptop, where the form has no room. There the box stays as it is */
export function section(p, margin) {
  if (!on() || !p) return ''; const me = p === S.me.id, who = name(p), r = AW.awayOf(p);
  // The answer to the press was lost, and what it asked for was saved all the same: the page shows that, not the form again.
  if (form?.p === p && r?.said === S.me.id && r.id !== form.shown && r.until === form.until && r.to === form.to) form = null;
  const P = S.advocates.find(a => a.id === p), out = r && (P?.is_admin || P?.can_approve) ? nobody('', null) : '';
  if (r && (form?.p !== p || margin)) return `<div class="nx-awaybox"><p><b>${me ? 'You are' : `${esc(who)} is`} away, back ${onDay(r.until)}.</b><span class="nx-awaymore"> ${hasSay(p, r, me ? 'your' : 'their')}.${out ? ` ${esc(out)}.` : ''}${r.by && r.by !== p ? ` Set by ${r.by === S.me.id ? 'you' : esc(name(r.by))}.` : ''}</span></p><button type="button" class="btn small second" ${does('away-back', p)}>${me ? 'I am back' : `${esc(who)} is back`}</button> <button type="button" class="nx-awaycancel" ${does('away-change', p)}>Change</button></div>`;
  if (form?.p !== p) return `${backSince(p, me)}<button type="button" class="btn small second nx-awayopen" ${does('away-open', p)}>${me ? 'I am away until…' : `Say that ${esc(who)} is away`}</button>`;
  // "Change" when the one chosen is away too: the list has no such name, so it showed "Nobody" while the words under it still promised them the work. A choice of the admin's own that others may not make stays.
  if (form.to && AW.isAway(form.to)) form.to = '';
  const names = offered(p); if (form.to && !names.includes(form.to)) names.push(form.to);
  newDay();
  const pre = preview(p, form.until, form.to), opts = (l, v) => l.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
  return `<form class="nx-awaybox" onsubmit="return false" aria-label="${me ? 'I am away' : `${esc(who)} is away`}"><label>${me ? 'I am away from now on, and back on' : `${esc(who)} is away from now on, and back on`}<select data-away="until" id="away-until">${opts(days(), form.until)}</select></label><label>Who takes ${me ? 'your' : 'their'} work?<select data-away="to" id="away-to">${opts([['', 'Nobody in particular'], ...names.map(id => [id, `${id === S.me.id ? 'You' : name(id)}, ${(n => n ? K.few(n, 'job') : K.freeSay(name(id)))(M.jobCount(name(id)))}`])], form.to)}</select></label>
    <div class="nx-awaypre" role="status">${pre.length ? pre.map(x => `<p>${esc(x)}</p>`).join('') : `<p>Nothing is waiting for ${me ? 'you' : esc(who)} now.</p>`}${(t => t ? `<p>${esc(t)}</p>` : '')(hearingsSay(p, form.until, me ? 'you are' : 'they are'))}<p class="soft-say">${meanwhile(p, form.to)} ${me ? 'You keep' : `${esc(who)} keeps`} leading ${me ? 'your' : 'their'} bills.</p></div>
    <button type="button" class="btn main" ${does('away-set', p)}>${me ? 'I am away' : `${esc(who)} is away`}${K.line('tick')}</button><button type="button" class="nx-awaycancel" ${does('away-cancel')}>Cancel</button></form>`;
}
// A form that was open over midnight: the day it was opened with is no longer among the days to choose from, and the list showed another one than would have been saved.
const newDay = () => { const l = days(); if (l.some(([y]) => y === form.until)) return false; form.until = l[0][0]; return true; };
const redraw = id => { APP.redraw(); requestAnimationFrame(() => id && document.getElementById(id)?.focus({ preventScroll: true })); };
document.addEventListener('change', ev => { const k = ev.target?.dataset?.away; if (!k || !form) return; form[k] = ev.target.value; redraw(ev.target.id); });
APP.verbs['away-open'] = p => { form = { p, until: days()[0][0], to: obvious(p), shown: '' }; redraw('away-until'); };
// From Find: the form under your name, open. When you are away already, what stands there says until when.
APP.verbs['away-me'] = () => { APP.leaf('me'); if (!AW.awayOf(S.me.id)) APP.verbs['away-open'](S.me.id); };
// On Next Up the margin has no room for the form, so it opens under your name; on a teammate's page it stands where the button was.
APP.verbs['away-change'] = p => { const r = AW.awayOf(p); if (!r) return; form = { p, until: r.until, to: r.to, shown: r.id }; if (!APP.leafOpen && !APP.phone.matches && APP.view === 'next-up') APP.leaf('me'); redraw('away-until'); };
APP.verbs['away-cancel'] = () => { form = null; redraw(); };
// Somebody else was first (the real tracker): nothing was changed, and the page shows by now how it stands.
const first = p => x => { if (!x.away) throw x; form = null; const me = p === S.me.id, by = x.away.by, who = by === S.me.id ? 'You' : by ? name(by) : 'Somebody';
  throw Object.assign(new Error(x.away.on ? `${who} said that ${me ? 'you are' : by === p ? 'they are' : `${name(p)} is`} away, back ${onDay(AW.awayOf(p)?.until || x.away.until)}. Nothing was changed.` : `${me ? 'You are' : `${name(p)} is`} back already. Nothing was changed.`), { plain: true }); };
const taken = (p, back) => async () => { try { await back(); } catch (x) { first(p)(x); } };
APP.verbs['away-set'] = p => { if (form?.p !== p) return;
  if (newDay()) { redraw('away-until'); return APP.trouble({ plain: true, message: `A new day has begun, so the day ${p === S.me.id ? 'you are' : `${name(p)} is`} back is ${dayName(form.until)} now. Look at it, then press again.` }); }
  const { until, to, shown } = form, me = p === S.me.id;
  return APP.change(async () => { const back = await AW.set(p, until, to, shown).catch(first(p)); form = null; return back && { on: `away:${p}`, say: `${me ? 'You are' : `${name(p)} is`} away, back ${onDay(until)}`, back: taken(p, back) }; }, { stay: true }).then(e => { if (e) requestAnimationFrame(() => { const b = [...document.querySelectorAll('.nx-awaybox')].find(x => x.getClientRects().length); if (!b) return; b.tabIndex = -1; b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); }); return e; }); };      // the answer stood above what a phone showed (round 2)
APP.verbs['away-back'] = p => APP.change(async () => { const back = await AW.end(p).catch(first(p)); if (form?.p === p) form = null; return back && { on: `away:${p}`, say: p === S.me.id ? 'You are back' : `${name(p)} is back`, back: taken(p, back) }; }, { stay: true });

// ---------- on Next Up: said once to whoever got work, and to whoever is back ----------
const DID = { write: b => `sent ${b} for approval`, fix: b => `fixed ${b} and sent it for approval`, approve: b => `approved ${b}`, second: b => `gave ${b} its second approval`, file: b => `filed ${b}`, late: b => `filed ${b}`, check: b => `said ${b} went in`, missed: b => `said ${b} did not go in`,
  give: (b, x) => x.to === x.by ? `took on ${b}` : `gave ${b} to ${x.to === S.me.id ? 'you' : name(x.to)}`, position: (b, x) => x.side ? `chose “${x.side}” on ${b}` : `took our position off ${b}`, lead: (b, x) => `changed who leads ${b} to ${x.to.length ? M.list(x.to.map(id => id === S.me.id ? 'you' : name(id))) : 'nobody'}`, ask: b => `asked for a hearing on ${b}`, vote: b => `asked for a vote on ${b}`, change: b => `sent ${b} back to be fixed` };
/** how the testimony of their bills ended while they were away, worst first: what did not go in, what nobody has said went in, what was filed and by whom */
function ended(p, r) {
  const bills = [...new Set([...AW.didFor(p, r, M.bills()).map(x => x.bill), ...M.bills().filter(b => b.leadIds.includes(p)).map(b => b.number)])].map(n => M.bill(n)).filter(Boolean);
  const none = new Map(), unsaid = [], filed = [], jobs = M.state().jobs;
  // only what lies between leaving and coming back: what they file afterwards, and a hearing afterwards, did not happen in their absence.
  // A teammate who says afterwards that testimony for a hearing in between went in is still telling of that time.
  const from = AW.startOf(r), till = AW.endOf(r), during = t => t > from && t < till;
  bills.forEach(b => {
    M.wentWithout(b.number).filter(x => during(x.at)).forEach(x => { const d = (S.drafts?.[b.raw.id] || []).find(d => d.status !== 'cancelled' && (d.hearing_id === x.row.id || d.committee === x.code));
      const why = d?.status === 'review' ? 'waited for approval' : d?.status === 'second_review' ? 'waited for a second approval' : d?.status === 'approved' ? 'approved and not filed' : d?.review_note ? 'sent back to be fixed' : 'not sent for approval';
      (none.get(why) || none.set(why, new Set()).get(why)).add(b.number); });
    (S.drafts?.[b.raw.id] || []).forEach(d => {
      const h = draftHearing(d); if (!h || h.status === 'cancelled') return;
      if (d.status === 'filed') { const at = d.filed_at ? M.toT(d.filed_at) : null; if (at != null && (during(at) || (at >= till && d.filed_by !== S.me.id && during(M.toT(h.scheduled_at))))) filed.push(`${b.number} by ${d.filed_by === S.me.id ? 'you' : d.filed_by ? name(d.filed_by) : 'somebody'}`); return; }
      const j = jobs.find(j => !j.done && j.kind === 'check' && j.d?.id === d.id); if (!j || !during(j.start)) return;
      const who = (j.hadIt || j.ids).filter(x => x !== p).map(x => x === S.me.id ? 'you' : name(x)); unsaid.push(`${b.number}${who.length ? `, with ${M.list(who)}` : ''}`);
    });
  });
  const lost = [...new Set([...none.values()].flatMap(l => [...l]))];
  const out = [none.size ? `No testimony went in: ${[...none].map(([why, l]) => `${[...l].join(', ')} (${why})`).join(', ')}.` : '', unsaid.length ? `Nobody has said it went in: ${unsaid.join('; ')}.` : '', filed.length ? `Filed: ${[...new Set(filed)].join(', ')}.` : ''].filter(Boolean);
  out.short = lost.length ? `No testimony went in on ${lost.length > 1 ? `${lost.length} bills` : lost[0]}` : unsaid.length ? `Nobody has said ${unsaid.length > 1 ? `${unsaid.length} went in` : 'one went in'}` : filed.length ? `${new Set(filed).size} filed` : '';
  return out;
}
// A laptop's margin is narrow and short, and with a late teammate's card under them the notices were squeezed to nothing: there each is a short card, which cannot be squeezed, and opens
// all of it in a panel, where the OK is. A phone has the room, and says it all where it stands.
const card = (head, more) => `<button type="button" class="nx-awaynote nx-awayshort" ${does('leaf', 'away')}><b>${esc(head)}</b><span>${esc(more)}</span></button>`;
export function notes(short) {
  if (!on()) return ''; const me = S.me.id, out = [], mine = AW.awayOf(me), back = AW.returned(me);
  if (mine && short !== null) out.push(`<div class="nx-awaynote">${section(me, short && !APP.phone.matches)}</div>`);
  if (back) { const l = AW.didFor(me, back, M.bills()).filter(x => x.by !== me).sort((a, b) => a.at - b.at), how = ended(me, back); out.push(short ? card('While you were away', how.short || (l.length ? `${l.length} ${l.length > 1 ? 'things were' : 'thing was'} done for you` : 'What is open is yours again')) : `<div class="nx-awaynote"><h2>While you were away</h2>${how.map(t => `<p>${esc(t)}</p>`).join('')}${l.length ? `<ul>${l.map(x => `<li>${esc(name(x.by))} ${esc((DID[x.kind] || (b => `worked on ${b}`))(x.bill, x))}</li>`).join('')}</ul>` : ''}<p>What ${l.some(x => /^(give|lead)$/.test(x.kind)) ? 'else ' : ''}is still open is yours again${(n => n.length ? `: ${esc(n.join(', '))}` : '')([...new Set(M.state().jobs.filter(j => !j.done && !j.soon && j.d && j.ids.includes(me)).map(j => j.bill))])}.</p><button type="button" class="btn small second" ${does('away-seen', me)}>OK</button></div>`); }
  // Everybody who is away is in one notice with one OK (two notices did not fit beside a laptop's count), counted job by job, as the one who left reads it in the form.
  const theirsNow = p => M.nextUp().filter(j => [j, ...(j.more || [])].some(x => x.for && x.fors.includes(p) && !x.already.includes(me)));
  // Nobody who is away themselves is told that anything comes to them.
  const news = AW.isAway(me) ? [] : Object.entries(AW.records()).filter(([p, r]) => p !== me && AW.active(r) && !r.saw?.[me]).map(([p, r]) => ({ p, r, n: theirsNow(p).length })).filter(x => x.n || x.r.to === me);
  if (news.length) {
    const got = news.filter(x => x.n), rest = news.filter(x => !x.n), all = [...new Set(got.flatMap(x => theirsNow(x.p).flatMap(j => [j, ...(j.more || [])]).filter(j => j.for && j.fors.includes(x.p) && !j.already.includes(me))))], until = [...new Set(news.map(x => x.r.until))];
    // Back on different days: names only. With a day each, the notice ran past the bottom of a laptop's margin, and each job says its own day when it is opened.
    const away = `${M.list(news.map(x => name(x.p)))} ${news.length > 1 ? 'are' : 'is'} away${until.length === 1 ? `, back ${onDay(until[0])}` : ''}.`;
    const but = rest.some(x => { const a = S.advocates.find(a => a.id === x.p) || {}; return ['can_approve', 'is_admin'].some(k => a[k] && !S.me[k]) || (a.is_reviewer && !['can_approve', 'is_admin', 'is_reviewer'].some(k => S.me[k])); }) ? ', except approvals' : '';
    const soon = news.map(x => laterAsks(x.p, M.state().jobs, true)).filter(Boolean);
    const comes = [got.length ? `You have ${tally(all)} of theirs now.` : '', ...soon, rest.length ? `What comes up for ${news.length > 1 ? M.list(rest.map(x => name(x.p))) : 'them'} comes to you${but}.` : ''].filter(Boolean).join(' ');
    out.push(short ? card(away, comes) : `<div class="nx-awaynote"><div class="nx-awaysaid"><p><b>${esc(away)}</b> ${esc(comes)}</p>${hearingsNote(news.map(x => ({ p: x.p, until: x.r.until })))}</div><button type="button" class="btn small second" ${does('away-saw', news.map(x => x.p).join())}>OK</button></div>`);
  }
  return out.join('');
}
// The panel behind a short card: the same notices in full (null: without the box for your own absence, which has its place under your name).
K.place('away', () => ({ title: S.me && AW.returned(S.me.id) ? 'While you were away' : 'Who is away', tone: 'none', html: notes(null) || '<p class="p-none">Nothing else right now.</p>' }));
const shut = () => { if (APP.leafOpen && !notes(null)) APP.close(); };
APP.verbs['away-saw'] = ps => { ps.split(',').forEach(AW.saw); M.refresh('own'); shut(); };
APP.verbs['away-seen'] = p => { AW.sawBack(p); M.refresh('own'); shut(); };
