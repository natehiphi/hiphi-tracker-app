// Ahead: what is coming after this week, by date. Bills is ordered by deadline; this is ordered by day.
//   left    the days that hold something: a hearing to ask for (coral, or gold for the whole team), a letter due, a hearing (pale blue),
//           and the session's own deadlines (ocean blue), each a press away from its bills
//   right   the letters for the next committee, for the bills about to be heard, and for each hearing asked for: only likely, so white with an edge.
//           Where starting one early is switched on (the practice copy) each can be begun today; elsewhere each says when it is made.
import * as M from './m.js';
import * as C from './count.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';

const { esc, does } = K, BIG = 60, nb = s => `<span class="nb">${esc(s)}</span>`, up = s => s[0].toUpperCase() + s.slice(1);
const FOR = { file: 'to file', late: 'to file', fix: 'to fix', check: 'to say if it was filed', write: 'to finish', approve: 'to approve', second: 'for a second look', position: 'to choose our side', assign: 'to choose who leads it' };
let scope = 'mine', who = null, last = '', top = 0; const open = new Set();
const whole = s => esc(s).replace(/e-cigarettes?/gi, x => `<span class="nb">${x}</span>`), many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const unled = b => b.leads.length ? 1 : 0, first = (l, of = x => x.bill) => l.slice().sort((a, b) => unled(of(a)) - unled(of(b)));      // a bill with no lead comes first
const lead = say => say ? `<span class="ah-lead">${say}</span>` : '', leads = b => esc(M.leadSays(b));
// A time, or the day when it has none.
const when = t => M.dayOnly(t) ? `end of day ${M.day(t)}` : M.when(t);
const all = () => scope === 'all', date = t => isFinite(t) ? nb(M.date(t)) : '';
// Whose an ask is: whoever holds the job, who is not always the lead.
const mark = (b, j) => j && j.ids.length ? (M.has(j) ? 'far' : 'mate') : M.isLead(b) ? 'far' : b.leads.length ? 'mate' : 'nobody';
const row = (b, say, cls, go) => `<button type="button" class="bd-one ${cls || ''}" ${go || does('leaf', 'bill', b.number)}><i></i><span class="bd-nm"><b>${whole(b.name)}</b>, ${K.num(b.number, 1)}</span>${say ? `<span class="bd-say">${say}</span>` : ''}</button>`;
// A long day shows its first five; the rest are one press away, so the later dates stay in sight.
const press = (id, say) => `<button type="button" class="bd-one ah-all" ${does('aheadall', id)}><b>${say}</b>${K.line('down', 20)}</button>`;
const few = (id, rows) => rows.length <= 6 ? rows.join('') : !open.has(id) ? rows.slice(0, 5).join('') + press(id, `${rows.length - 5} more`) : rows.length <= BIG || open.has(id + '!') ? rows.join('') : rows.slice(0, BIG).join('') + press(id + '!', `Show all ${rows.length}`);
const field = (tone, title, rows) => `<section class="fld bd-col ${tone}"><div class="g"></div><div class="in"><h2>${title}</h2>${rows}</div></section>`;

const askJob = b => M.jobsFor(b.number).find(M.asking) || null;
function asks(l) {
  const left = first(l.filter(x => !x.done)), n = left.length, v = left.filter(x => x.vote).length, what = [n - v ? many(n - v, 'hearing', 'hearings') : '', v ? many(v, 'vote', 'votes') : ''].filter(Boolean).join(' and ');
  const word = x => x.done === 'refused' || M.differ(x.bill) ? M.askSays(x.bill) : x.done === 'asked' ? 'Asked' : 'Hearing promised', words = new Set(l.map(word)), answered = words.size === 1 ? [...words][0] : 'Asked or answered';
  const ok = x => x.done === 'refused' || M.differ(x.bill) ? `<b>${word(x)}</b>` : `<b class="ah-ok">${K.tickOn(20)}${word(x)}</b>`;
  // What happens if nobody asks: said once under the title, or bill by bill when they stop on different days.
  const stop = x => M.gateOf(x.bill).t, days = [...new Set(left.map(x => isFinite(stop(x)) ? M.dayOf(stop(x)) : null))], one = days.length === 1 && days[0] != null;
  const line = x => { const j = x.done ? null : askJob(x.bill), own = j && M.has(j), where = esc(M.stopName(x.bill.at) || M.place(x.bill));
    const say = [M.lost(x.bill.number) && !x.done ? '<b>Hearing cancelled</b>' : '', x.done && (n || words.size > 1) ? ok(x) : !x.done && M.differ(x.bill) ? `<b>${M.askSays(x.bill)}</b>` : x.week && !x.done ? `<b>By ${nb(when(x.by))}</b>` : '', x.vote && n - v && !x.done ? '<b>For a vote</b>' : '', !x.done && !one && isFinite(stop(x)) ? `<span>or it stops ${date(stop(x))}</span>` : all() ? '' : `<span>${where}</span>`].filter(Boolean).join(' ');
    const who = j && j.ids.length && !own ? `${esc(M.holder(j))} to ask` : all() ? (own && !M.isLead(x.bill) ? 'You to ask' : leads(x.bill)) : '';
    return row(x.bill, say + lead(who) + (own ? `<b class="ah-go">Ask now${K.line('next', 20)}</b>` : ''), mark(x.bill, j), own ? does('leaf', 'outside', j.id) : ''); };
  return !l.length ? '' : field((all() && n ? 'bd-team' : !n ? 'bd-past' : left.some(x => x.week) ? 'later' : 'far') + (all() ? ' bd-marks' : ''), n ? `Last day to ask for ${what}` : `${K.tickOn(24)}${answered}`, (one ? `<p class="ah-or">or ${n === 1 ? 'it stops' : 'they stop'} ${date(stop(left[0]))}</p>` : '') + few('ask' + M.dayOf(l[0].by) + (l[0].week ? 'w' : ''), left.concat(l.filter(x => x.done)).map(line)));
}
// "Testimony" has no plural, so a day says how many bills.
const dueSay = l => { const n = new Set(l.map(j => j.bill)).size; return n > 1 ? `Testimony due on ${n} bills` : 'Testimony due'; };
const jobs = l => !l.length ? '' : field(all() ? 'bd-team bd-marks' : 'far', dueSay(l), few('job' + l[0].id, first(l, j => M.bill(j.bill)).map(j => row(M.bill(j.bill), `<b>${M.has(j) ? 'You' : esc(M.holder(j) || 'No lead')}, ${FOR[j.kind]} ${nb(M.byWords(j))}</b>`, M.has(j) ? 'far' : 'mate'))));
// A letter of yours for it that is not in yet: its own day, which can be a Saturday no column shows.
const yours = x => { const j = M.jobsFor(x.bill.number).find(j => M.has(j) && !M.asking(j) && j.h && x.h.rows.some(r => r.id === j.h.id) && /write|fix|file|late/.test(j.kind)); return j ? ` <span>Your testimony, due ${nb(esc(M.date(M.due(j).t)))}</span>` : ''; };
const hears = l => !l.length ? '' : field('bd-set', many(l.length, 'hearing', 'hearings'), few('hear' + M.dayOf(l[0].h.at), first(l).map(x => row(x.bill, `<b>${up(M.time(x.h.at))}</b> <span>${esc(M.roomSay(x.h))}${x.h.was ? `, was ${nb(`${M.date(x.h.was.at)}, ${M.time(x.h.was.at)}`)}` : ''}</span>${yours(x)}${lead(all() ? leads(x.bill) : '')}`))));
// A bill you follow with no hearing: the last day to ask and what happens otherwise, said the same way as the rest.
const asked = x => { const t = M.askDay(x.bill.number) ?? x.bill.needs; return `<b>Last day to ask for a ${x.vote ? 'vote' : 'hearing'}: ${date(t)}</b> <span>or it stops ${date(M.gateOf(x.bill).t)}</span>${lead(leads(x.bill))}`; };
// Bills you only follow: their dates, in plain lines with no colour, because there is nothing to do.
const follows = l => !l.length ? '' : `<section class="fld bd-col bd-none"><div class="g"></div><div class="in"><h2>You follow</h2>${few('fol' + l[0].bill.number, first(l).map(x => row(x.bill, x.h ? `<b>${up(M.time(x.h.at))}</b> <span>${esc(M.roomSay(x.h))}</span>` : asked(x))))}</div></section>`;
const gate = (d, first) => !d.gate ? '' : `<button type="button" class="ah-gate${first ? ' first' : ''}" ${does('togate', d.gate.id)}><b>${esc(d.gate.name)}</b><span>${d.on ? `${date(d.gate.t)}. ` : ''}${esc(/triple/.test(d.gate.id) ? 'A bill sent to three committees must be through the first one' : up(d.gate.rule || ''))}</span>${d.need ? `<em>${d.need === 1 ? '1 needs a hearing' : `${d.need} need a hearing`}</em>` : ''}${K.line('next', 24)}</button>`;
const stop = (head, sub, inside, cls) => `<div class="ah-day ${cls || ''}"><p><b>${head}</b>${sub}</p><div>${inside}</div></div>`;

// One row a bill: the committee it goes to next, if it gets through this one. Only its own lead begins the letter, and only where that is switched on.
function letters(l) {
  if (!l.length) return '';
  // With many bills the first three are enough to begin with; the rest are a press away.
  const cut = l.length > 7 && !open.has('next') ? 3 : l.length > BIG && !open.has('next!') ? BIG : l.length, more = l.length - cut, by = new Map();
  l.slice().sort((a, b) => a.gate.t - b.gate.t || unled(a.bill) - unled(b.bill)).slice(0, cut).forEach(x => { if (!by.has(x.gate)) by.set(x.gate, []); by.get(x.gate).push(x); });
  const one = x => { const own = M.can.early && M.isLead(x.bill); return row(x.bill, `<span>${esc(M.stopName(x.to))}, ${x.after == null ? (x.ask ? 'if it gets a hearing' : 'if it gets its vote') : `if it passes ${M.dayOf(x.after) > 1 ? 'on ' : ''}${nb(M.day(x.after))}`}</span>${lead(all() && !own ? leads(x.bill) : '')}${own ? `<b class="ah-go">${x.started ? K.tickOn(20) + 'Open it' : 'Start it'}${K.line('next', 20)}</b>` : x.started ? `<b class="ah-go">${K.tickOn(20)}Started</b>` : ''}`, '', own ? does('leaf', 'early', x.bill.number) : ''); };
  const due = M.can.early ? `${l.length === 1 ? 'Due' : 'Each is due'} the day before its hearing` : `${l.length === 1 ? 'It is' : 'Each is'} made when its hearing is set, and due the day before`;
  return `<section class="fld bd-col ah-next${all() ? ' ah-team' : ''}"><div class="g"></div><div class="in"><h2>${l.length === 1 ? 'Testimony on 1 more bill, maybe' : `Testimony on up to ${l.length} more bills`}</h2><p class="ah-when">${due}</p>${[...by].map(([g, r]) => `<h3><b>${isFinite(g.t) ? `Due before ${date(g.t)}` : 'No deadline set'}</b></h3>${r.map(one).join('')}`).join('')}${more ? press(cut === 3 ? 'next' : 'next!', cut === 3 ? `${more} more` : `Show all ${l.length}`) : ''}</div></section>`;
}
// No deadline left to meet: said kindly, with the day the next session opens when the calendar has it.
const done = (season, inside) => `<div class="ah-none"><h1 class="d">${season.over ? `${M.overSays()}.` : 'No deadlines left.'}</h1><p>${season.over ? (season.opens ? 'There are no deadlines before then.' : 'There are no deadlines left to meet. Mahalo for the work.') : 'Every deadline on the calendar has passed.'}${season.opens && !season.over ? ` The next session opens ${esc(M.date(season.opens))}.` : ''}</p>${inside}</div>`;
function page() {
  const c = M.coming(scope), n = c.jobs, season = M.season();
  // A deadline that falls this week is said here too: it is the one most likely to surprise.
  const still = C.byGate(C.ours(all() ? 'all' : 'me')), soon = M.gates().filter(g => !c.days.some(d => d.gate && d.gate.id === g.id)).map(g => ({ gate: g, on: true, need: still.find(x => x.gate.id === g.id)?.list.length || 0 }));
  const near = soon[0] || c.days.find(d => d.gate), week = !n && c.week.length ? '' : `<button type="button" class="ah-week" ${does('aheadweek')}>${n ? `${n}${c.week.length ? ' other' : ''} ${n === 1 ? 'job' : 'jobs'}${all() ? '' : ' with you'}` : 'Nothing due'}${K.line('next', 24)}</button>`;
  if (!M.gates().length && !c.days.length && !c.week.length && !n && !c.next.length) return done(season, '');
  const top = M.gates().length ? '' : done(season, ''), inDays = d => d === 1 ? 'tomorrow' : `in ${d} days`;
  const first = stop(M.dayOf(M.weekDays(0)[0].t) > 0 ? 'Coming week' : 'This week', '', soon.map(d => gate(d, d === near)).join('') + asks(c.week) + week);
  return `<div class="ah-days">${top}${first}${c.days.map(d => stop(M.date(d.t), inDays(M.dayOf(d.t)), gate(d, d === near) + asks(d.ask) + jobs(d.jobs) + hears(d.hear) + follows(d.follow), d.gate && !d.ask.length && !d.jobs.length && !d.hear.length && !d.follow.length ? 'ah-only' : '')).join('')}</div>${letters(c.next)}`;
}
function draw(el) {
  if (who !== M.me()) { who = M.me(); scope = 'mine'; top = 0; last = ''; open.clear(); }
  if (!el.querySelector('.ah')) { el.innerHTML = `<div class="foot pick" role="group" aria-label="Whose"><button type="button" ${does('aheadof', 'mine')}>Yours</button><button type="button" ${does('aheadof', 'all')}>Everyone</button></div><div class="ah"></div>`; last = '';
    const b = el.querySelector('.ah'); b.addEventListener('scroll', () => { top = b.scrollTop; el.classList.toggle('ah-above', top > 2); }, { passive: true }); }
  el.querySelectorAll('.pick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === scope));
  const box = el.querySelector('.ah'), html = page();
  if (html === last) return; const f = document.activeElement, was = box.contains(f) ? f.dataset : null, y = top; last = html; box.innerHTML = html; box.scrollTop = y;
  if (was) { const t = [...box.querySelectorAll('[data-do]')].find(x => x.dataset.do === was.do && x.dataset.b === was.b && x.dataset.a === was.a); if (t) t.focus({ preventScroll: true }); }
}
APP.verbs.aheadof = v => { scope = v; top = 0; APP.draw(); document.querySelector(`#v-ahead .pick [data-a=${v}]`).focus({ preventScroll: true }); };
// The rest of a list is shown where the button stood, and the keyboard goes to the first of what was added.
APP.verbs.aheadall = (id, b, el) => { const box = el.closest('.ah'), at = [...box.querySelectorAll('.bd-one')].indexOf(el); open.add(id); APP.draw(); const next = document.querySelectorAll('#v-ahead .ah .bd-one')[at]; if (next) next.focus({ preventScroll: true }); };
// The other jobs are this week's, for the same people Ahead is showing.
APP.verbs.aheadweek = () => { const s = scope; APP.go('week'); if (APP.verbs.weekto) APP.verbs.weekto(0); APP.verbs.weekof(s); };
// A deadline opens the bills that stop there without a hearing, for the same people: as many as its number says. Where none has to be asked for, all of them by the day they stop.
APP.verbs.togate = g => { const whose = all() ? 'all' : 'me', any = C.byGate(C.ours(whose)).some(x => x.gate.id === g); APP.to(`#bills?who=${whose}&${any ? `by=${g}` : 'group=by'}`); };
APP.views.ahead = { draw };
