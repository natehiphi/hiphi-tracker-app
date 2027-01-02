// Next Up 2: "All 10 with you" (R-451, SHAPE.md). The one list of everything that is mine: Now, Today, Later, Any time; under it what waits for others, what I did (today and seven days back, each with Undo),
// and the other things that could be done. The same list as a panel over the first page and as the page #next-up/all. Here too: the hearing that moved, and a teammate whose time runs out.
import * as M from './m.js';
import * as A from './act.js';
import * as C from './count.js';
import * as U from './ui.js';
import { S, DB } from '../staff6/data.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { mine as own, saveMine, saveStore } from './keep.js';
import { keysOff } from './keys.js';
import { back } from './lines.js';
import { current, extras, backSays, behindYou, unfiled, asksLater } from './next.js';
const { esc, does, line } = K, ME = () => S.me?.id, WEEK = 7 * 24, few = (n, one, more) => `${n} ${n === 1 ? one : more || `${one}s`}`;
const short = t => { const d = M.dayOf(t), [w, n, m] = M.date(t).split(' '); return d <= 0 ? M.time(t) : d === 1 ? 'Tomorrow' : d < 21 ? `${w} ${n}` : `${n} ${m}`; };

// ---------- a hearing I was going to moved, or was called off (home-21) ----------
const seen = () => own().off ||= {}, soonest = (was, now) => Math.min(was > M.now() ? was : now, now);
export const moves = () => M.movedAway().filter(x => x.h.at > M.now()).map(({ was, h }) => ({ id: `moved:${h.id}`, title: 'The hearing moved', bill: M.movedRows(h).map(r => M.bills().find(b => b.id === r.bill_id)?.number).find(Boolean) || h.bills[0], page: h.at,
  big: `Now ${M.when(h.at)}, ${M.roomSay(h)}`, say: `It was ${M.when(was)}. You said you would go`, at: `Now ${short(h.at).replace(/^T/, 't')}`, until: M.dayOf(was) <= 1 || M.dayOf(h.at) <= 1 ? soonest(was, h.at) : null,
  acts: `<div class="acts"><button type="button" class="btn main" ${does('moved-me', h.id)}>Move me too${line('tick', 28)}</button><button type="button" class="btn second" ${does('moved-no', h.id)}>No, I am not going</button></div>` }))
  .concat(M.state().hearings.filter(h => h.cancelled && !M.stillOn(h) && !seen()[h.id] && (M.dayOf(h.at) === 0 || M.dayOf(h.at) === 1) && M.goingTo(h).includes(ME()) && !M.movedAway().some(x => x.was === h.at)).map(h => ({ id: `off:${h.id}`, title: 'The hearing was called off', bill: h.bills[0], page: h.at,
    big: `Not ${M.when(h.at)}, ${M.roomSay(h)}`, say: 'You said you would go', at: `Not ${short(h.at).replace(/^T/, 't')}`, until: h.at, acts: `<div class="acts"><button type="button" class="btn main" ${does('off-seen', h.id)}>I have seen it${line('tick', 28)}</button><button type="button" class="btn second" ${does('leaf', 'hearing', h.id)}>Open the hearing</button></div>` })));
// First on the new one, then off every old one. If the second does not go through, somebody is down for both: that is said.
const mark = (rows, on) => A.each(rows, r => DB.attend(r.id, on), r => DB.attend(r.id, !on)), leave = rows => mark(rows, false);
APP.verbs['moved-me'] = id => APP.change(async () => {
  const h = M.hearing(id), old = M.movedRows(h), to = (h.rows.find(r => r.bill_id === old[0]?.bill_id) || h.rows[0]).id; await DB.attend(to, true);
  try { await leave(old); } catch (e) { throw Object.assign(new Error('You are going to the new hearing, but the tracker still has you at the old one too. Take yourself off that one.'), { plain: true, cause: e }); }
  return { on: `att:${id}`, say: `You are going: ${M.when(h.at)}, ${M.roomSay(h)}`, back: async () => { await DB.attend(to, false); await mark(old, true); } };
}, { stay: true });
APP.verbs['moved-no'] = id => APP.change(async () => { const h = M.hearing(id), old = M.movedRows(h); await leave(old); return { on: `att:${id}`, say: 'You are not going', back: () => mark(old, true) }; }, { stay: true });
APP.verbs['off-seen'] = id => { seen()[id] = 1; saveMine(); APP.redraw(); };
['moved-me', 'moved-no', 'wy-undo', 'wy-todo', 'nx-pause'].forEach(v => APP.saves(v));

// ---------- a teammate's last two hours: what it is, a nudge, or do it yourself (FINDINGS 11) ----------
U.panel('behind', id => {
  const l = behindYou(), j = l.find(x => x.id === id) || l[0]; if (!j) return { title: 'It is done', html: '<p class="p-none">Nothing of your team’s is running out of time.</p>' };
  const who = M.others(j), shut = M.shutToday(j), rest = l.filter(x => x !== j), nudge = K.nudge(j);
  return { title: `${who.length ? M.any(who) : M.who(j)} ${who.length > 1 ? 'have' : 'has'} ${j.bill}`, sub: M.bill(j.bill).name, html: `<div class="wy-mate"><div class="pic">${K.clock(j.cap)}</div><p><b>${esc(shut ? `N${M.notYet(j).slice(1)}` : j.late ? M.lateSays(j) : M.left(j.cap))}</b><br>${esc(`${M.any(who)} ${K.isDoing(j)}`)}. ${esc(shut ? `The Capitol takes it late until ${M.when(j.cap)}.` : j.late ? '' : `The Capitol’s deadline is ${M.time(j.cap)}.`)}</p></div>
    <div class="wy-do">${nudge}${K.help(j)}<button type="button" class="p-line" ${does('leaf', 'bill', j.bill)}>Open the bill${line('next', 24)}</button></div>${rest.length ? `<h2 class="p-h">Also late</h2>${rows(rest.map(x => ({ t: short(x.cap), b: M.bill(x.bill).name, n: x.bill, more: `${M.any(M.others(x))} ${K.isDoing(x)}`, press: ['leaf', 'behind', x.id] })))}` : ''}` };
});

// ---------- the list ----------
// t: when; b: what; n: under it, in grey; hot: little time left, in the orange that means it; undo: a button of its own at the end
const keep = s => esc(s).replace(/([HS]B) (\d)/g, '$1\u00a0$2').replace(/(\d) (AM|PM)/g, '$1\u00a0$2');
const row = r => `<li${r.sub ? ' class="wy-sub"' : ''}><button type="button" class="wy-row" ${does(...r.press)}><span class="wy-t">${esc(r.t || '').replace(/ (AM|PM)$/, '\u00a0$1')}</span><span class="wy-b">${r.b ? `<b>${esc(r.b)}</b>` : ''}${r.hot ? ` <i class="wy-hot">${esc(r.hot)}</i>` : ''}<span>${[r.n && `<em class="wy-n">${keep(r.n)}</em>`, r.more && keep(r.more)].filter(Boolean).join(r.dot ? '. ' : ', ')}</span></span></button>${r.undo ? `<button type="button" class="wy-undo" ${does(...r.undo)}>Undo<span class="sr">, ${esc(r.b)}</span></button>` : r.tick ? `<button type="button" class="wy-undo" ${does(...r.tick)}>Done<span class="sr">, ${esc(r.b)}</span></button>` : ''}</li>`;
const rows = l => `<ul class="wy-list">${l.map(row).join('')}</ul>`;
const group = (name, l) => l.length ? `<section><h2 class="wy-h">${name}</h2>${rows(l)}</section>` : '';
// Two hearings of one bill are two jobs with the same words: the committee tells them apart, as on Next Up.
const twin = j => j.h && M.nextUp().some(x => x !== j && x.bill === j.bill && x.kind === j.kind) ? `For ${M.committee(j.code).full}` : '';
const downSays = id => (back => back ? `Put down, back ${/^\d/.test(back) ? `at ${back}` : back}` : '')(backSays(id));
const jobRow = j => { const t = M.due(j).t, back = downSays(j.id); return { t: j.kind === 'check' ? 'Heard' : M.isPast(j) ? 'Late' : short(t), b: M.kind(j).title, hot: M.closing(j) ? M.left(j.cap) : '', n: `${M.bill(j.bill).name}, ${j.bill}`, more: [twin(j), back || (K.isLate(j) ? M.lateSays(j) : '')].filter(Boolean).join('. '), dot: true, press: ['job', j.id] }; };
// The others of its kind, which the open job takes one after the other: each can be opened from here on its own.
const jobRows = j => [jobRow(j), ...M.lineOfJob(j.id).slice(1).map(x => ({ t: '', b: '', n: `${M.bill(x.bill).name}, ${x.bill}`, more: downSays(x.id), dot: true, sub: true, press: ['job', x.id] }))];
// By the end of today: the word over the rows says it, and there is no hour to name.
const extraRow = x => ({ t: x.until == null || M.dayOf(x.until) === 0 && x.until % 24 > 23.9 ? '' : short(x.until), b: x.title, n: x.bill ? `${M.bill(x.bill).name}, ${x.bill}` : [x.say].flat()[0], press: ['wy-x', x.id] });
APP.verbs['wy-x'] = id => { APP.close(true); APP.go('next-up'); APP.openJob = id; APP.draw(); };

// What waits for somebody else: testimony of mine with an approver, work I handed on, what I approved and nobody has filed yet, a chair who was asked.
const waiting = () => {
  const mine = M.waiting().flatMap(g => g.jobs), jobs = mine.concat(M.state().jobs.filter(j => unfiled(j) && !mine.some(x => x.id === j.id))).sort((a, b) => M.due(a).t - M.due(b).t), asked = M.unanswered(), sign = j => /^(approve|second)$/.test(j.kind);
  const l = jobs.map(j => ({ t: j.kind === 'check' ? 'Heard' : short(M.due(j).t), b: `${M.bill(j.bill).name}, ${j.bill}`, n: `With ${M.who(j)} ${sign(j) ? 'to approve' : { write: 'to write', fix: 'to fix', file: 'to file', late: 'to file', check: 'to say if it was filed' }[j.kind] || ''}`.trim(), more: j.kind === 'check' ? M.when(j.start) : j.late ? M.lateSays(j) : sign(j) && M.filesNext(j) === M.me() ? `You file by ${M.when(j.cap)}` : '', dot: true, press: ['leaf', 'bill', j.bill] }))
    .concat(asked.map(x => ({ t: short(x.stops), b: `${x.bill.name}, ${x.bill.number}`, n: x.done === 'refused' ? M.eachSays(x.bill) : `Asked ${M.list(M.chairsOf(x.bill).map(M.legislator).filter(Boolean).map(c => c.name)) || 'the chair'}, no answer yet`, press: ['answer', x.bill.number] })));
  const n = jobs.length, a = asked.length, chairs = new Set(asked.flatMap(x => M.chairsOf(x.bill).filter(id => !M.told(M.wordOf(x.bill, id))).map(String))).size || a; return { l, say: [n && jobs.every(sign) ? `${n} ${n === 1 ? 'waits' : 'wait'} for approval` : n ? `${n} with others` : '', a ? `${chairs === 1 ? '1 chair has' : `${chairs} chairs have`} not answered` : ''].filter(Boolean).join(', ') };
};
// An admin also sees what waits for the approver, as a line to that list.
const approver = () => { const l = !M.admin() ? [] : M.state().jobs.filter(j => !j.done && j.kind === 'approve' && j.ids.length && !M.has(j)); if (!l.length) return null; const all = [...new Set(l.flatMap(j => j.ids))].map(M.nameOfId), sign = all.filter(p => M.personOf(p)?.can_approve), who = sign.length ? sign : all; return { b: `${few(l.length, 'testimony', 'testimonies')} to approve`, n: `With ${who.length > 2 ? 'the approvers' : M.list(who, 'or')}`, press: ['approvals'] }; };

// ---------- what I did: this visit, and the tracker's own rows of the last seven days (home-6) ----------
const TOOK = { file: ['Filed', 'unfile', 'It is not marked as filed any more. The Capitol still has it'], approve: ['Approved', 'unapprove', 'Your approval is taken back'], second: ['Second approval', '', ''], send: ['Sent for approval', 'withdraw', 'It is yours to finish again'] };
const LOOSE = /^(give|position)$/, counts = e => e.finish || LOOSE.test(e.kind), sayOf = e => e.say.replace(/^([HS]B \d+)[:,]? /, (m, n) => `${n}: `);
let keptN = ''; M.on(() => { const l = M.logOf().filter(e => e.who === M.me() && LOOSE.test(e.kind) && !e.undone), is = e => `${e.n}:${e.at}`, k = l.map(is).join(); if (k === keptN) return; const gone = keptN.split(',').filter(n => n && !l.some(e => is(e) === n)); keptN = k;
  own().did = [...(own().did || []).filter(x => x.at >= M.now() - WEEK && !gone.includes(x.n) && !l.some(e => e.on === x.on && e.say === x.say)), ...l.map(e => ({ n: is(e), at: e.at, on: e.on, say: e.say, bill: e.bill }))].slice(-60); saveMine(); });
function did() {
  const log = M.logOf().filter(e => counts(e) && e.who === M.me()), here = new Set(log.map(e => e.on)), out = log.map(e => ({ at: e.at, b: sayOf(e), n: M.bill(e.bill)?.name || '', bill: e.bill, undo: M.canUndo(e) ? ['undo', e.n] : null }));
  // What the tracker has no row for that says who and when: a job given to somebody, a position chosen. Kept on this device since then (round 1: gone after a reload).
  (own().did || []).filter(x => x.at >= M.now() - WEEK && !log.some(e => e.on === x.on && e.say === x.say)).forEach(x => out.push({ at: x.at, b: sayOf(x), n: M.bill(x.bill)?.name || '', bill: x.bill, undo: null }));
  const from = M.now() - WEEK, me = ME(), name = b => `${b.nickname || M.bills().find(x => x.id === b.id)?.name || b.title}`;
  Object.entries(S.drafts || {}).forEach(([id, l]) => { const b = M.bills().find(x => String(x.id) === String(id)); if (!b) return; (l || []).forEach(d => {
    if (here.has(`d:${d.id}`)) return;
    const add = (kind, at, by, can) => { const t = at && by === me ? M.toT(at) : null; if (t == null || t < from || t > M.now()) return; const [say, step] = TOOK[kind]; out.push({ at: t, b: `${b.number}: ${say.charAt(0).toLowerCase()}${say.slice(1)}`, n: name(b), bill: b.number, undo: can && step ? ['wy-undo', `${id}|${d.id}`, kind] : null }); };
    add('file', d.filed_at, d.filed_by, d.status === 'filed' && canUnfile(d)); add('second', d.second_approved_at, d.second_approved_by, false);
    add('approve', d.approved_at, d.approved_by, /^(approved|second_review)$/.test(d.status) && M.now() - M.toT(d.approved_at || 0) < 1 / 6); add('send', d.submitted_at, d.submitted_by, /^(review|second_review)$/.test(d.status));
  }); });
  (S.chairAsks || []).concat(M.DEMO ? S.demoNotes || [] : []).filter(r => r.answer === 'asked' && r.advocate_id === me && M.toT(r.created_at) >= from && M.toT(r.created_at) <= M.now()).forEach(r => { const b = M.bills().find(x => x.id === r.bill_id); if (b && !log.some(e => e.bill === b.number && /^(ask|vote)$/.test(e.kind))) out.push({ at: M.toT(r.created_at), b: `${b.number}: asked ${M.legislator(String(r.legislator_id))?.name || 'the chair'}`, n: b.name, bill: b.number, undo: ['wy-undo', `${r.id}|${r.legislator_id}`, 'ask'] }); });
  return out.sort((a, b) => b.at - a.at);
}
// Filed can be taken back only until the hearing, as everywhere else (act.js, unfile). What is taken back is read again first: a teammate may have gone on with it since.
const canUnfile = d => { const x = M.pastLetter(d.id); return !!x && M.canUnfile(M.bill(x.bill), x.past); }, STILL = { approve: /^(approved|second_review)$/, send: /^(review|second_review)$/ };
APP.verbs['wy-undo'] = (ids, kind) => APP.change(async () => {
  const [a, b] = ids.split('|'); if (kind === 'file') return A.unfile(b); if (kind === 'ask') { await DB.delLegNote(a, b); S.chairAsks = (S.chairAsks || []).filter(r => String(r.id) !== a); return { on: `ask:${a}`, say: 'The ask is taken back in the tracker' }; }
  const [, step, say] = TOOK[kind], n = M.bills().find(x => String(x.id) === a)?.number; if (!M.DEMO && !(await DB.reloadDrafts(a)).some(d => String(d.id) === b && STILL[kind].test(d.status))) throw Object.assign(new Error(`${n}: somebody has gone on with it since. It was not taken back.`), { plain: true }); await DB.transition(a, b, step); return { bill: n, on: `d:${b}`, say: `${n}: ${say.charAt(0).toLowerCase()}${say.slice(1)}` };
}, { stay: true });
const record = () => M.notKnown().filter(x => x.mine && !M.has(x.job)).map(x => ({ b: 'Not known if it went in', n: `${M.nameOf?.(x.bill) || M.bill(x.bill).name}, ${x.bill}`, more: x.job.ids.length ? `With ${M.list(x.job.ids.map(M.nameOfId))}` : '', dot: true, press: ['leaf', 'bill', x.bill] }))
  .concat(M.missedLately().filter(x => x.mine).map(x => ({ t: short(x.at), b: 'No testimony went in', n: `${M.bill(x.bill).name}, ${x.bill}`, press: ['leaf', 'bill', x.bill] })));

const fold = (key, words, html) => { const on = K.open.has(key); return `<div class="wy-fold"><button type="button" class="wy-more" data-key="${key}" aria-expanded="${on}" ${does('unfold', key)}>${esc(words)}${line('down', 22, 3)}</button>${on ? html : ''}</div>`; };
const didRow = e => ({ t: M.dayOf(e.at) === 0 ? M.time(e.at) : M.date(e.at).split(' ').slice(0, 2).join(' '), b: e.b, n: e.n, press: ['leaf', 'bill', e.bill], undo: e.undo });
const onBills = () => { const n = C.withYou().length, l = new Set(C.withYou().flatMap(j => [j, ...(j.more || [])]).map(j => j.bill)).size; return l > n ? `${n} ${n === 1 ? 'job' : 'jobs'} on ${l} bills` : ''; };      // several bills can be one job: the number is of jobs, and says so where the list is longer
// Nothing of yours, and still somebody owes you an answer, or something waits without a day: then the title does not say that nothing is with you, for the lines below would say the opposite.
const nothing = () => { const l = extras(), due = l.filter(e => e.until != null && M.dayOf(e.until) <= 0).length + dated().filter(d => M.dayOf(d.at) <= 0).length, rest = asksLater().length || dated().length || l.length || APP.toSort || APP.toPublish?.(), w = rest ? null : waiting();
  return due ? `${due} ${due === 1 ? 'thing' : 'things'} to do today` : rest ? 'Nothing is due now' : w.l.length ? `Nothing to do now: ${w.say}` : 'Nothing is with you now'; };
/** what is with somebody besides the jobs, for Big Picture's With you: what other pages put in, to-dos with a day, the chairs to ask later, and a hearing of today they go to. All of it stands in the list below */
K.besides = () => { const x = extras(), l = dated(), due = l.filter(d => M.dayOf(d.at) <= 0), now = M.now(); return { wait: x.filter(e => !e.aside), aside: x.find(e => e.aside) || null, due: due.length, todo: l.filter(d => !due.includes(d)), asks: asksLater(), go: M.hearings().find(h => M.dayOf(h.at) === 0 && h.at + 1 > now && M.goingTo(h).includes(ME())) || null }; };
/** to-dos whose day has come or gone, in the words that stand beside the number of jobs */
K.todosDue = () => (n => n ? `${few(n, 'to-do')} due now` : '')(dated().filter(d => M.dayOf(d.at) <= 0).length);
export const title = () => { const n = C.withYou().length, d = C.today().length; return !n ? nothing() : withNumber(n, d); };
/** the same words on the first page and over the list: a to-do that is due is said, so that "none due today" is never said over one */
export const withNumber = (n, d, first = n, all = false) => { const t = K.todosDue(); return [`${first} with you`, d ? `${all && d === n && n > 1 ? 'all' : d} due today` : t ? '' : 'none due today', t].filter(Boolean).join(', '); };
// What has a day and is no testimony: a to-do somebody gave me on a bill, a supporter I follow up with. Rows of the list, never a job on the first page before its day (round 1: they stood nowhere).
const dated = () => { const me = ME(), name = p => p?.name || (S.people || []).find(x => x.id === p)?.name, day = s => M.toT(`${s}T12:00:00-10:00`), l = [];
  M.bills().filter(b => b.stage !== 'stopped' && b.stage !== 'law').forEach(b => { const ask = M.askTodo(b.raw); (S.todos?.[b.id] || []).filter(t => !t.done && t.assignee_id === me && t.due_date && t !== ask).forEach(t => l.push({ at: day(t.due_date), b: t.title, n: `${b.name}, ${b.number}`, press: ['leaf', 'bill', b.number], tick: ['wy-todo', b.number, t.id] })); });
  if (M.admin()) (S.followups || []).filter(f => !f.done_at && f.advocate_id === me && f.due && M.dayOf(day(f.due)) > 0).forEach(f => l.push({ at: day(f.due), b: `Follow up with ${f.person?.name || name(f.person_id) || 'a supporter'}`, n: f.what, press: ['to', `#supporter/${f.person_id}`] }));
  return l.map(x => ({ ...x, n: M.dayOf(x.at) < 0 ? `Since ${M.date(x.at)}. ${x.n}` : x.n, t: M.dayOf(x.at) < 0 ? 'Late' : M.dayOf(x.at) === 0 ? 'Today' : short(x.at) })); };
APP.verbs['wy-todo'] = (n, id) => APP.change(async () => { const b = M.bill(n), t = (S.todos?.[b.id] || []).find(x => String(x.id) === String(id)); await DB.updateTodo(b.id, t.id, { done: true }); saveStore();
  return { on: `todo:${id}`, bill: n, say: `“${t.title}” is done`, back: async () => { await DB.updateTodo(b.id, t.id, { done: false }); saveStore(); } }; }, { stay: true });
// The same on the bill itself, whoever has it: the row above leads there, and there it has to stand as well (round 1). The ask for a hearing is a job of its own and not among them.
const openTodos = n => { const b = M.bill(n), ask = M.askTodo(b.raw); return b.stage === 'stopped' || b.stage === 'law' ? [] : (S.todos?.[b.id] || []).filter(t => !t.done && t !== ask); }, whose = t => t.assignee_id === ME() ? 'You' : t.assignee_id ? M.nameOfId(t.assignee_id) : 'Nobody yet';
K.todosOn = n => { const l = openTodos(n); return !l.length ? [] : [{ key: 'todo', name: 'To do', say: () => l.length === 1 ? `${whose(l[0])}: ${l[0].title}` : `${l.length} things`, draw: () => `<div class="billpage-part"><dl class="u-facts">${openTodos(n).map(t => `<div><dt>${esc(whose(t))}${t.due_date ? `, by ${esc(M.date(M.toT(`${t.due_date}T12:00:00-10:00`)))}` : ''}</dt><dd>${esc(t.title)}${t.assignee_id === ME() ? ` <button type="button" class="wy-undo" ${does('wy-todo', n, t.id)}>Done<span class="sr">, ${esc(t.title)}</span></button>` : ''}</dd></div>`).join('')}</dl></div>` }]; };
function list() {
  // Now is what the first page shows, whatever was opened there; the others follow in the order they are done, which is the one the first page keeps.
  const at = current(), q = M.nextUp(), x = extras().filter(e => e.id !== at?.id), cur = at && !at.x && M.inLine(at.id) ? at : null, line1 = cur ? M.lineOfJob(cur.id).map(j => j.id) : [], now = cur ? jobRows(cur) : at?.x ? [extraRow(at)] : [], rest = q.filter(j => !line1.includes(j.id)), today = rest.filter(j => M.isToday(j) || j.kind === 'check'), later = rest.filter(j => !today.includes(j)).sort((a, b) => M.due(a).t - M.due(b).t), soon = e => e.until != null && M.dayOf(e.until) <= 0;
  const going = M.hearings().filter(h => M.dayOf(h.at) === 0 && M.goers(h).includes('You')).map(h => ({ t: M.time(h.at), b: 'You are going to a hearing', n: `${M.roomSay(h)}, ${h.bills.filter(M.mineToo).concat(h.bills).slice(0, 1).join('')}`, press: ['leaf', 'hearing', h.id] }));
  const sort = APP.places.sort && APP.toSort ? [{ t: String(APP.toSort), b: `New ${APP.toSort === 1 ? 'bill' : 'bills'} to sort`, n: APP.sortFirst < Infinity ? `The first hearing is ${M.when(APP.sortFirst)}` : '', press: ['leaf', 'sort'] }] : APP.places.sort && APP.sortNews ? [{ b: APP.sortNews, press: ['leaf', 'sort'] }] : [];
  // Where publishing a changed position is switched on: how many wait for a yes.
  const pub = APP.toPublish?.() || 0; if (pub) sort.push({ t: String(pub), b: pub === 1 ? 'Position to publish' : 'Positions to publish', press: ['leaf', 'positions'] });
  const days1 = dated(), w = waiting(), a = approver(), d = did(), dayOf0 = d.filter(e => M.dayOf(e.at) === 0).length, days = d.length ? `<p class="wy-note">Undo only changes this tracker. What was filed stays filed at the Capitol.</p>${rows(d.slice(0, dayOf0).map(didRow))}${dayOf0 && dayOf0 < d.length ? '<h3 class="wy-before">In the days before</h3>' : ''}${rows(d.slice(dayOf0).map(didRow))}` : '';
  return `<div class="wy">${group('Now', now)}${group('Today', today.flatMap(jobRows).concat(x.filter(soon).map(extraRow), days1.filter(d => M.dayOf(d.at) <= 0), going))}${group('Later', later.map(j => ({ at: M.due(j).t, l: jobRows(j) })).concat(days1.filter(d => M.dayOf(d.at) > 0).map(d => ({ at: d.at, l: [d] }))).sort((a, b) => a.at - b.at).flatMap(g => g.l).concat(asksRow()))}${group('Any time', x.filter(e => !soon(e)).map(extraRow).concat(sort))}${group('On record', record())}
    <div class="wy-foot">${w.l.length || a ? fold('wy:wait', w.say || a.b, rows([a, ...w.l].filter(Boolean))) : ''}${d.length ? fold('wy:done', dayOf0 ? `${dayOf0} done today` : `${d.length} done in the last 7 days`, days) : ''}${APP.places.other ? `<div class="wy-fold"><button type="button" class="wy-more" ${does('leaf', 'other')}>Other possible action items${line('next', 22, 3)}</button></div>` : ''}</div></div>`;
}
// The chairs you will ask, yours by the bill or because you said “I’ll ask”. They become work a week before their last day; until then they are one line here, and this list.
const bills = n => few(n, 'bill', 'bills'), asksRow = () => { const l = asksLater(); return l.length ? [{ t: short(M.due(l[0]).t), b: l.length === 1 ? M.kind(l[0]).title : 'Chairs to ask', n: l.length === 1 ? `${M.bill(l[0].bill).name}, ${l[0].bill}` : `${bills(l.length)}, the first by this day`, press: l.length === 1 ? ['leaf', 'bill', l[0].bill] : ['leaf', 'asks'] }] : []; };
U.panel('asks', () => { const l = asksLater(); return { title: 'Chairs to ask', sub: l.length ? `For ${bills(l.length)}, each by the day it says` : '', html: l.length ? `<div class="wy">${rows(l.map(j => ({ t: short(M.due(j).t), b: `${M.bill(j.bill).name}, ${j.bill}`, n: M.kind(j).title, press: ['leaf', 'bill', j.bill] })))}</div>` : '<p class="p-none">No chair is left for you to ask later.</p>' }; });
// What has no day near enough to be a job yet is not in the number, and is said beside it (round 1: "All 10" was not all).
const besides = () => { const l = asksLater().length, t = dated().filter(d => M.dayOf(d.at) > 0).length, on = onBills(), also = [t ? `${few(t, 'to-do')} later` : '', l ? `${few(l, 'chair')} to ask${t ? '' : ' later'}` : ''].filter(Boolean).join(' and '); return [on, also && `${on ? 'and' : 'Also'} ${also}`].filter(Boolean).join(', '); };
U.panel('withyou', () => ({ title: title(), sub: besides(), html: list() }));
APP.page('next-up/all', { of: 'next-up', name: () => 'All with you', draw: () => `<div class="ln-way">${back()}</div><h1 class="d">${esc(title())}</h1>${besides() ? `<p class="u-sub">${besides()}</p>` : ''}<div class="u-was leaf-body">${list()}</div>` });

// J and K go through the rows here too; Enter is the button's own.
document.addEventListener('keydown', ev => {
  const by = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }[ev.key], root = APP.leafId === 'withyou' ? document.querySelector('#leaf') : !APP.leafOpen && APP.view === 'next-up/all' ? document.querySelector('#v-next-up-all') : null;
  if (!by || !root || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey || keysOff() || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
  const l = [...root.querySelectorAll('.wy-row')], i = l.indexOf(document.activeElement); if (i < 0 && /^Arrow/.test(ev.key)) return; ev.preventDefault(); l[i < 0 ? 0 : Math.max(0, Math.min(l.length - 1, i + by))]?.focus();
});
