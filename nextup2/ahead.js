// Ahead (R-451): the days that matter after this one, one under another, and on each what must be done by then. A line says its answer and opens to its bills; a deadline of the session leads to the bills that stop there.
// The nearest line stands open. Later testimony, which is only likely, is one line at the end.   #ahead?who=me|all
import * as M from './m.js';
import * as C from './count.js';
import * as U from './ui.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { LIST } from './list.js';
import { dueThisWeek } from './week.js';

const { esc, does, line } = K, FEW = 6, nb = s => `<span class="nb">${esc(s)}</span>`, up = s => s ? s[0].toUpperCase() + s.slice(1) : '', many = (n, one, more) => `${n} ${n === 1 ? one : more}`, uniq = l => [...new Set(l)];
const FOR = { file: 'to file', late: 'to file', fix: 'to fix', check: 'to say if it was filed', write: 'to finish', approve: 'to approve', second: 'for second approval', position: 'to choose our position', assign: 'to choose who leads it' };
const whole = s => esc(s).replace(/e-cigarettes?/gi, x => `<span class="nb">${x}</span>`), unled = b => b.leads.length ? 1 : 0, first = (l, of = x => x.bill) => l.slice().sort((a, b) => unled(of(a)) - unled(of(b)));      // a bill with no lead comes first
const when = t => M.dayOnly(t) ? `end of day ${M.day(t)}` : M.when(t), date = t => isFinite(t) ? M.date(t) : '', leads = b => M.leadSays(b);
let left = { me: '', who: '' }; const turned = new Set(), rest = new Set();      // which lines were opened or closed, and which show all of their bills

// ---------- whose ----------
const has = who => { const c = M.coming(who === 'me' ? 'mine' : 'all'); return c.days.some(d => d.ask.length || d.jobs.length || d.hear.length || d.need) || c.week.length || c.jobs || c.next.length; };
const whoOf = () => { const w = APP.at.v === 'ahead' && APP.at.q.who; if (w) return w === 'me' ? 'me' : 'all'; if (left.me !== M.me()) { left = { me: M.me(), who: has('me') ? 'me' : 'all' }; turned.clear(); rest.clear(); } return left.who; };

// ---------- a line, and the bills under it ----------
const names = l => { const n = uniq(l.map(b => b.name)); return n.length > 4 ? `${n.slice(0, 3).join(', ')} and ${n.length - 3} more` : M.list(n); };
/** { key, tone, say, sub, rows, open?, press? }: tone is whose it is: yours, mate, cap (the Capitol), plain */
function lineOf(x) {
  if (x.press) return `<button type="button" class="ah-line ${x.tone}" ${does(...x.press)}><b>${x.say}</b>${x.sub ? `<span>${x.sub}</span>` : ''}${line('next', 24)}</button>`;
  const on = turned.has(x.key) !== !!x.open, all = rest.has(x.key) || x.rows.length <= FEW + 1;
  return `<button type="button" class="ah-line ${x.tone}" aria-expanded="${on}" ${does('aheadline', x.key)}><b>${x.say}</b>${x.sub || !on ? `<span>${[on ? '' : x.names, x.sub].filter(Boolean).join('. ')}</span>` : ''}${line(on ? 'up' : 'down', 24)}</button>${on ? `<div class="ah-in">${(all ? x.rows : x.rows.slice(0, FEW - 1)).join('')}${all ? '' : `<button type="button" class="ah-more" ${does('aheadall', x.key)}>${x.rows.length - FEW + 1} more${line('down', 20)}</button>`}</div>` : ''}`;
}
const row = (b, say, act = '') => `<div class="ah-row"><button type="button" ${does('leaf', 'bill', b.number)}><b>${whole(b.name)}</b>, ${nb(b.number)}${say ? `<span>${say}</span>` : ''}</button>${act}</div>`, press = (words, ...p) => `<button type="button" class="btn second small ah-go" ${does(...p)}>${words}</button>`;

const askJob = b => M.jobsFor(b.number).find(M.asking) || null, stopOf = x => M.gateOf(x.bill).t;
function asks(l, all, open) {
  if (!l.length) return []; const now = first(l.filter(x => !x.done)), n = now.length, v = now.filter(x => x.vote).length, what = [n - v ? many(n - v, 'hearing', 'hearings') : '', v ? many(v, 'vote', 'votes') : ''].filter(Boolean).join(' and ');
  const word = x => x.done === 'refused' || M.differ(x.bill) ? M.askSays(x.bill) : x.done === 'asked' ? 'Asked' : 'Hearing promised', words = uniq(l.map(word)), days = uniq(now.map(x => isFinite(stopOf(x)) ? M.dayOf(stopOf(x)) : null)), one = days.length === 1 && days[0] != null;      // what happens if nobody asks: said once, or bill by bill
  const each = x => { const j = x.done ? null : askJob(x.bill), mine = j && M.has(j), ok = x.done && x.done !== 'refused' && !M.differ(x.bill), say = [M.lost(x.bill.number) && !x.done ? 'Hearing cancelled' : '', x.done ? `${ok ? K.tickOn(18) : ''}${esc(word(x))}` : M.differ(x.bill) ? esc(M.askSays(x.bill)) : x.passed ? 'Ask today: the time to post a notice has passed' : x.week ? `By ${nb(when(x.by))}` : '', x.vote && n - v && !x.done ? 'For a vote' : '', !x.done && !one && isFinite(stopOf(x)) ? `Or it stops ${nb(date(stopOf(x)))}` : '', esc(M.stopName(x.bill.at) || M.place(x.bill)), j && j.ids.length && !mine ? `${esc(M.holder(j))} asks` : all ? (mine && !M.isLead(x.bill) ? 'You ask' : esc(leads(x.bill))) : x.bill.leads.length ? '' : 'No lead'].filter(Boolean).join('. ');
    return row(x.bill, say, mine ? press(`Ask now<span class="sr">: ${esc(x.bill.name)}</span>`, 'leaf', 'outside', j.id) : ''); };
  const yours = now.some(x => { const j = askJob(x.bill); return j && j.ids.length ? M.has(j) : M.isLead(x.bill); });
  return [{ key: `ask${M.dayOf(l[0].by)}${l[0].week ? 'w' : ''}`, tone: !n ? 'done' : yours ? 'yours' : 'mate', say: n ? `Last day to ask for ${what}` : words.length === 1 ? `${words[0]}, ${many(l.length, 'bill', 'bills')}` : `${l.length} asked or answered`, sub: one ? `Or ${n === 1 ? 'it stops' : 'they stop'} ${nb(date(stopOf(now[0])))}` : '', names: esc(names((n ? now : l).map(x => x.bill))), rows: now.concat(l.filter(x => x.done)).map(each), open: open && n > 0 }];
}
// "Testimony" has no plural, so a day says how many bills. Choosing who leads a bill, or our position, is no testimony: each has its own line, and says what it is.
const WHAT = { assign: n => `Choose a lead for ${many(n, 'bill', 'bills')}`, position: n => `Choose our position on ${many(n, 'bill', 'bills')}` }, whatOf = j => WHAT[j.kind] ? j.kind : '';
const jobs = l => ['', 'position', 'assign'].flatMap(k => due(l.filter(j => whatOf(j) === k), k));
const due = (l, k) => !l.length ? [] : [(n => ({ key: `job${M.dayOf(M.due(l[0]).t)}${k}`, tone: l.some(M.has) ? 'yours' : 'mate', say: k ? WHAT[k](n) : `Testimony due on ${many(n, 'bill', 'bills')}`, names: esc(names(l.map(j => M.bill(j.bill)))), rows: first(l, j => M.bill(j.bill)).map(j => row(M.bill(j.bill), `${M.has(j) ? 'You' : esc(M.holder(j) || 'No lead')}, ${FOR[j.kind]} ${nb(M.byWords(j))}`, M.has(j) && !j.soon ? press(`Open it<span class="sr">: ${esc(M.bill(j.bill).name)}</span>`, 'job', j.id) : '')) }))(new Set(l.map(j => j.bill)).size)];
// Each hearing leads to its own page.
const hears = l => { const by = new Map(); l.forEach(x => (by.get(x.h) || by.set(x.h, []).get(x.h)).push(x.bill)); return [...by].sort((a, b) => a[0].at - b[0].at).map(([h, bills]) => ({ tone: 'cap', say: `${up(M.time(h.at))}, ${esc(M.stopName(h.by))}`, sub: `Hearing in ${esc(M.roomSay(h))}${h.was ? `, moved from ${nb(`${M.date(h.was.at)}, ${M.time(h.was.at)}`)}` : ''}. ${esc(names(bills))}`, press: ['to', `#hearing/${h.id}`] })); };
// Bills you only follow: their dates, with nothing to do.
const follows = l => !l.length ? [] : [{ key: `fol${l[0].bill.number}`, tone: 'plain', say: `${many(l.length, 'bill', 'bills')} you follow`, names: esc(names(l.map(x => x.bill))), rows: first(l).map(x => { const t = M.askDay(x.bill.number) ?? x.bill.needs; return row(x.bill, x.h ? `Hearing ${esc(M.time(x.h.at))}, ${esc(M.roomSay(x.h))}` : `Last day to ask for a ${x.vote ? 'vote' : 'hearing'}: ${nb(date(t))}, or it stops ${nb(date(stopOf(x)))}. ${esc(leads(x.bill))}`); }) }];
const rule = g => /triple/.test(g.id) ? 'A bill sent to three committees must be through the first one' : up(g.rule || '');
// What it means comes first, the Capitol's own word for it second.
const gate = (g, need, all) => { const called = `The Capitol calls it ${esc(g.name)}`; return { tone: 'cap', say: need ? `${need} of ${all ? 'our' : 'your'} bills ${need === 1 ? 'stops' : 'stop'} here without a hearing` : esc(rule(g) || g.name), sub: need && rule(g) ? `${esc(rule(g))}. ${called}` : called, press: ['togate', g.id] }; };
// Bills that have their hearing are not safe yet: they must also pass by the same day. Without this line the page named only the one that has none.
const passing = (g, who, need) => { const has = C.ours(who).filter(b => b.gate?.id === g.id && !/^(stopped|law)$/.test(b.stage) && M.hearingsOf(b.number).length); return !has.length ? [] : [{ key: `pass${g.id}`, tone: 'cap', say: `${has.length} ${need ? 'more ' : ''}${has.length === 1 ? 'has' : 'have'} a hearing and must pass by then`, names: esc(names(has)), rows: first(has, b => b).map(b => { const h = M.hearingsOf(b.number)[0]; return row(b, `${esc(M.stopName(h.by))}, ${nb(M.when(h.at))}${who === 'all' ? `. ${esc(leads(b))}` : ''}`); }) }]; };
// After the session only the Governor is left, and has two days of his own.
const afterwards = who => { const x = C.season(), l = x.key === 'governor' ? C.governor(C.every(x.year, who)) : []; return l.length ? { ...x, l } : null; };
// One row a bill: the committee it goes to next, if it gets through this one. Only its own lead begins the testimony, and only where that is switched on.
function later(l, all) {
  if (!l.length) return ''; const by = l.slice().sort((a, b) => a.gate.t - b.gate.t || unled(a.bill) - unled(b.bill));
  const rows = by.map(x => { const mine = M.can.early && M.isLead(x.bill); return row(x.bill, `${esc(M.stopName(x.to))}, ${x.after == null ? (x.ask ? 'if it gets a hearing' : 'if it gets its vote') : `if it passes ${M.dayOf(x.after) > 1 ? 'on ' : ''}${nb(M.day(x.after))}`}${isFinite(x.gate.t) ? `. Before ${nb(date(x.gate.t))}` : ''}${all && !mine ? `. ${esc(leads(x.bill))}` : ''}${x.started ? '. Started' : ''}`, mine ? press(`${x.started ? 'Open it' : 'Start it'}<span class="sr">: ${esc(x.bill.name)}</span>`, 'leaf', 'early', x.bill.number) : ''); });
  return day('After that', '', [{ key: 'later', tone: 'plain', say: l.length === 1 ? 'Testimony on 1 more bill, maybe' : `Testimony on up to ${l.length} more bills`, sub: `Only if ${l.length === 1 ? 'it gets' : 'they get'} that far. ${M.can.early ? 'Due the day before each hearing' : 'Each is made when its hearing is set, and due the day before'}`, rows }]);
}
const day = (head, sub, lines) => `<section class="ah-day"><h2>${head}${sub ? `<span>${sub}</span>` : ''}</h2><div class="ah-lines">${lines.map(lineOf).join('')}</div></section>`;

// On opening day no bill is with a committee, so none "has to get a hearing" yet: that is why, and the page says so (round 2).
const early = who => { const l = C.ours(who); return l.length && l.every(b => M.stands(b) === 'new') ? `${who === 'all' ? 'Our' : 'Your'} ${l.length === 1 ? 'bill is' : `${l.length} bills are`} not with a committee yet` : ''; };

// ---------- the page ----------
function page() {
  const who = whoOf(), all = who === 'all', scope = all ? 'all' : 'mine', c = M.coming(scope), season = M.season(), gates = M.gates(), whose = all ? 'our' : 'your';
  // A deadline that falls this week is said here too: it is the one most likely to surprise.
  const still = C.byGate(C.ours(who)), needOf = id => still.find(x => x.gate.id === id)?.list.length || 0, soon = gates.filter(g => !c.days.some(d => d.gate && d.gate.id === g.id)), week0 = dueThisWeek(who), due = week0.n;
  const next = gates.map(g => [g, needOf(g.id)]).find(x => x[1]), total = l => l.reduce((n, x) => n + x.list.length, 0), sum = total(still), empty = !gates.length && !c.days.length && !c.week.length && !c.jobs && !c.next.length;
  const gov = gates.length ? null : afterwards(who), ofGov = gov && ['to', `#bills?who=${who}&stage=governor`];
  if (gov) return `<div class="u-wide ah"><div class="ah-top">${U.tops()}<div class="li-who" role="group" aria-label="Whose">${['me', 'all'].map(v => `<button type="button" ${does('aheadof', v)} aria-pressed="${v === who}">${v === 'me' ? 'Yours' : 'Everyone'}</button>`).join('')}</div></div><h1 class="d">${gov.l.length} of ${whose} bills ${gov.l.length === 1 ? 'waits' : 'wait'} for the Governor</h1><div class="ah-days">${[[gov.list, 'The Governor names the bills that may be vetoed'], [gov.veto, 'Each is signed, vetoed or becomes law without a signature']].filter(([t]) => M.dayOf(t) >= 0).map(([t, say], i) => day(nb(`About ${M.date(t)}`), `in ${M.dayOf(t)} days`, [{ tone: 'cap', say, sub: i ? '' : esc(names(gov.l)), press: ofGov }])).join('')}</div></div>`;
  const title = next ? `${sum} of ${whose} bills ${sum === 1 ? 'needs' : 'need'} a hearing${sum === next[1] ? '' : `, ${next[1]} of them`} by ${M.date(next[0].t)}` : gates.length ? `${early(who) || `None of ${whose} bills has to get a hearing`}. The next deadline is ${M.date(gates[0].t)}` : season.over ? `${M.overSays()}.`.replace(/\.\.$/, '.') : 'No deadlines are left';
  const words = gates.length ? '' : `<p class="ah-say">${season.over ? (season.opens ? 'There are no deadlines before then.' : 'There are no deadlines left to meet. Mahalo for the work.') : 'Every deadline on the calendar has passed.'}${season.opens && !season.over ? ` The next session opens ${esc(M.date(season.opens))}.` : ''}</p>`;
  const other = all ? 'me' : 'all', n = total(C.byGate(C.ours(other))), choice = (v, say) => `<button type="button" ${does('aheadof', v)} aria-pressed="${v === who}">${say}${v === who || !gates.length ? '' : ` <em>${n}</em>`}</button>`;
  // The nearest thing to ask for stands open: it is what one comes here to do.
  let opened = false; const askOf = l => { const o = !opened && l.some(x => !x.done); opened ||= o; return asks(l, all, o); };
  const week = [...soon.flatMap(g => [gate(g, needOf(g.id), all), ...passing(g, who, needOf(g.id))]), ...askOf(c.week), { tone: due ? (all ? 'mate' : 'yours') : 'plain', say: due ? `${due} due this week` : 'Nothing is due this week', sub: due ? [week0.mine === due ? 'All with you' : `${week0.mine || 'None'} with you`, week0.done && `${week0.done} done`].filter(Boolean).join(', ') : '', press: ['to', `#week?who=${who}&due=1`] }];
  return `<div class="u-wide ah"><div class="ah-top">${U.tops()}<div class="li-who" role="group" aria-label="Whose">${choice('me', 'Yours')}${choice('all', 'Everyone')}</div></div><h1 class="d">${esc(title)}</h1>${words}${empty ? '' : `<div class="ah-days">${day(M.dayOf(M.weekDays(0)[0].t) > 0 ? 'The coming week' : 'This week', '', week)}${c.days.map(d => { const k = M.dayOf(d.t); return day(nb(M.date(d.t)), k === 1 ? 'tomorrow' : `in ${k} days`, [...(d.gate ? [gate(d.gate, d.need, all), ...passing(d.gate, who, d.need)] : []), ...askOf(d.ask), ...jobs(d.jobs), ...hears(d.hear), ...follows(d.follow)]); }).join('')}${later(c.next, all)}</div>`}</div>`;
}
Object.assign(APP.verbs, {
  aheadof: v => { left = { me: M.me(), who: v }; APP.set({ q: { who: v } }); },
  aheadline: k => { turned.has(k) ? turned.delete(k) : turned.add(k); APP.draw(); },
  // The rest of a list is shown where the button stood, and the keyboard goes to the first of what was added.
  aheadall: (k, _, el) => { const at = el.parentElement.querySelectorAll('.ah-row').length, i = [...document.querySelectorAll('#v-ahead .ah-in')].indexOf(el.parentElement); rest.add(k); APP.draw(); document.querySelectorAll('#v-ahead .ah-in')[i]?.querySelectorAll('.ah-row>button:first-child')[at]?.focus({ preventScroll: true }); },
  // A deadline opens the bills that stop there without a hearing, for the same people: as many as its number says. Where none has to be asked for, all of them by the day they stop.
  togate: g => { const who = whoOf(), any = C.byGate(C.ours(who)).some(x => x.gate.id === g); APP.to(`#bills?who=${who}&${any ? `by=${g}` : 'group=by'}`); },
});
APP.page('ahead', { of: 'week', name: () => 'Ahead', top: 'Ahead', draw: page });
