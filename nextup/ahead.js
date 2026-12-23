// Ahead: what is coming after this week, by date. Bills is ordered by deadline; this is ordered by day.
//   left    the days that hold something: a hearing to ask for (coral, or gold for the whole team), a letter due, a hearing (pale blue),
//           and the session's own deadlines (ocean blue), each a press away from its bills
//   right   the letters for the next committee, for the bills about to be heard, and for each hearing asked for: only likely, so white with an edge.
//           Where starting one early is switched on (the practice copy) each can be begun today; elsewhere each says when it is made.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';

const { esc, does } = K, BIG = 60, nb = s => `<span class="nb">${esc(s)}</span>`, up = s => s[0].toUpperCase() + s.slice(1);
const FOR = { file: 'to file', late: 'to file', fix: 'to fix', check: 'to say if it was filed', write: 'to finish', approve: 'to approve', second: 'for a second look', position: 'to choose our position', assign: 'to choose who writes it' };
let scope = 'mine', who = null, last = '', top = 0; const open = new Set();
const whole = s => esc(s).replace(/e-cigarettes?/gi, x => `<span class="nb">${x}</span>`), many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const all = () => scope === 'all', led = b => esc(M.leadsOf(b)), date = t => isFinite(t) ? nb(M.date(t)) : '', mark = b => M.isLead(b) ? 'far' : b.leads.length ? 'mate' : 'nobody';
const row = (b, say, cls, go) => `<button type="button" class="bd-one ${cls || ''}" ${go || does('leaf', 'bill', b.number)}><i></i><span class="bd-nm"><b>${whole(b.name)}</b>, ${K.num(b.number, 1)}</span>${say ? `<span class="bd-say">${say}</span>` : ''}</button>`;
// A long day shows its first five; the rest are one press away, so the later dates stay in sight.
const press = (id, say) => `<button type="button" class="bd-one ah-all" ${does('aheadall', id)}><b>${say}</b>${K.line('down', 20)}</button>`;
const few = (id, rows) => rows.length <= 6 ? rows.join('') : !open.has(id) ? rows.slice(0, 5).join('') + press(id, `${rows.length - 5} more`) : rows.length <= BIG || open.has(id + '!') ? rows.join('') : rows.slice(0, BIG).join('') + press(id + '!', `Show all ${rows.length}`);
const field = (tone, title, rows) => `<section class="fld bd-col ${tone}"><div class="g"></div><div class="in"><h2>${title}</h2>${rows}</div></section>`;

const askJob = b => { const j = M.job(b.number); return j && M.asking(j) && M.isLead(b) ? j : null; };
function asks(l) {
  const left = l.filter(x => !x.done), n = left.length, v = left.filter(x => x.vote).length, what = [n - v ? many(n - v, 'hearing', 'hearings') : '', v ? many(v, 'vote', 'votes') : ''].filter(Boolean).join(' and '), nearest = (M.gates()[0] || {}).t;
  const answered = l.every(x => x.done === 'promised') ? 'Hearing promised' : l.every(x => x.done === 'asked') ? 'Asked' : 'Asked or answered';
  const ok = x => x.done === 'refused' ? '<b>The chair said no</b>' : `<b class="ah-ok">${K.tickOn(20)}${x.done === 'asked' ? 'Asked' : 'Hearing promised'}</b>`;
  const line = x => { const j = x.done ? null : askJob(x.bill), where = esc(M.stopName(x.bill.at) || M.place(x.bill)), stops = x.week && isFinite(M.gateOf(x.bill).t) && M.gateOf(x.bill).t <= nearest;
    const say = [M.lost(x.bill.number) && !x.done ? '<b>Hearing cancelled</b>' : '', x.done && (n || x.done === 'refused') ? ok(x) : x.week && !x.done ? `<b>By ${nb(M.when(x.by))}</b>` : '', x.vote && n - v && !x.done ? '<b>For a vote</b>' : '', stops && !x.done ? `<span>Or it stops ${date(M.gateOf(x.bill).t)}${all() ? `. ${led(x.bill)}` : ''}</span>` : all() ? `<span>${led(x.bill)}</span>` : `<span>${where}</span>`].filter(Boolean).join(' ');
    return row(x.bill, say + (j ? `<b class="ah-go">Ask now${K.line('next', 20)}</b>` : ''), mark(x.bill), j ? does('leaf', 'outside', j.id) : ''); };
  return !l.length ? '' : field((all() && n ? 'bd-team' : !n ? 'bd-past' : left.some(x => x.week) ? 'later' : 'far') + (all() ? ' bd-marks' : ''), n ? `${left.some(x => x.week) ? 'Ask' : 'Last day to ask'} for ${what}` : `${K.tickOn(24)}${answered}`, few('ask' + M.dayOf(l[0].by) + (l[0].week ? 'w' : ''), left.concat(l.filter(x => x.done)).map(line)));
}
const jobs = l => !l.length ? '' : field(all() ? 'bd-team bd-marks' : 'far', `${many(l.length, 'letter', 'letters')} due`, few('job' + l[0].id, l.map(j => row(M.bill(j.bill), `<b>${M.has(j) ? 'You' : esc(M.holder(j) || 'No lead')}, ${FOR[j.kind]} ${nb('by ' + M.when(M.due(j).t))}</b>`, M.has(j) ? 'far' : 'mate'))));
const hears = l => !l.length ? '' : field('bd-set', many(l.length, 'hearing', 'hearings'), few('hear' + M.dayOf(l[0].h.at), l.map(x => row(x.bill, `<b>${up(M.time(x.h.at))}</b> <span>${esc(M.roomSay(x.h))}${x.h.was ? `, was ${nb(`${M.date(x.h.was.at)}, ${M.time(x.h.was.at)}`)}` : ''}${all() ? `. ${led(x.bill)}` : ''}</span>`))));
// Bills you only follow: their dates, in plain lines with no colour, because there is nothing to do.
const follows = l => !l.length ? '' : `<section class="fld bd-col bd-none"><div class="g"></div><div class="in"><h2>You follow</h2>${few('fol' + l[0].bill.number, l.map(x => row(x.bill, x.h ? `<b>${up(M.time(x.h.at))}</b> <span>${esc(M.roomSay(x.h))}</span>` : `<span>Stops unless it gets a ${x.vote ? 'vote' : 'hearing'}. ${led(x.bill)}</span>`)))}</div></section>`;
const gate = (d, first) => !d.gate ? '' : `<button type="button" class="ah-gate${first ? ' first' : ''}" ${does('togate', d.gate.id)}><b>${esc(d.gate.name)}</b><span>${d.on ? `${date(d.gate.t)}. ` : ''}${esc(up(d.gate.rule || ''))}</span>${d.need ? `<em>${d.need === 1 ? '1 needs a hearing' : `${d.need} need a hearing`}</em>` : ''}${K.line('next', 24)}</button>`;
const stop = (head, sub, inside, cls) => `<div class="ah-day ${cls || ''}"><p><b>${head}</b>${sub}</p><div>${inside}</div></div>`;

// One row a bill: the committee it goes to next, if it gets through this one. Only its own lead begins the letter, and only where that is switched on.
function letters(l) {
  if (!l.length) return '';
  // With many bills the first three are enough to begin with; the rest are a press away.
  const cut = l.length > 7 && !open.has('next') ? 3 : l.length > BIG && !open.has('next!') ? BIG : l.length, more = l.length - cut, by = new Map();
  l.slice(0, cut).forEach(x => { if (!by.has(x.gate)) by.set(x.gate, []); by.get(x.gate).push(x); });
  const one = x => { const own = M.can.early && M.isLead(x.bill); return row(x.bill, `<span>${esc(M.stopName(x.to))}, ${x.after == null ? (x.ask ? 'if it gets a hearing' : 'if it gets its vote') : `if it passes ${M.dayOf(x.after) > 1 ? 'on ' : ''}${nb(M.day(x.after))}`}${all() && !own ? `. ${led(x.bill)}` : ''}</span>${own ? `<b class="ah-go">${x.started ? K.tickOn(20) + 'Open it' : 'Start it'}${K.line('next', 20)}</b>` : x.started ? `<b class="ah-go">${K.tickOn(20)}Started</b>` : ''}`, '', own ? does('leaf', 'early', x.bill.number) : ''); };
  const due = M.can.early ? `${l.length === 1 ? 'Due' : 'Each is due'} the day before its hearing` : `${l.length === 1 ? 'It is' : 'Each is'} made when its hearing is set, and due the day before`;
  return `<section class="fld bd-col ah-next${all() ? ' ah-team' : ''}"><div class="g"></div><div class="in"><h2>${l.length === 1 ? '1 more letter, maybe' : `Up to ${l.length} more letters`}</h2><p class="ah-when">${due}</p>${[...by].map(([g, r]) => `<h3><b>${isFinite(g.t) ? `Due before ${date(g.t)}` : 'No deadline set'}</b></h3>${r.map(one).join('')}`).join('')}${more ? press(cut === 3 ? 'next' : 'next!', cut === 3 ? `${more} more` : `Show all ${l.length}`) : ''}</div></section>`;
}
// No deadline left to meet: said kindly, with the day the next session opens when the calendar has it.
const done = (season, inside) => `<div class="ah-none"><h1 class="d">${season.over ? 'The session is over.' : 'No deadlines left.'}</h1><p>${season.over ? 'There are no deadlines left to meet. Mahalo for the work.' : 'Every deadline on the calendar has passed.'}${season.opens ? ` The next session opens ${esc(M.date(season.opens))}.` : ''}</p>${inside}</div>`;
function page() {
  const c = M.coming(scope), n = c.jobs, season = M.season();
  // A deadline that falls this week is said here too: it is the one most likely to surprise.
  const soon = M.gates().filter(g => !c.days.some(d => d.gate && d.gate.id === g.id)).map(g => ({ gate: g, on: true, need: /crossover|final/.test(g.id) ? 0 : M.board(scope, g.id).needs.length }));
  const near = soon[0] || c.days.find(d => d.gate), week = !n && c.week.length ? '' : `<button type="button" class="ah-week" ${does('go', 'week')}>${n ? `${n}${c.week.length ? ' other' : ''} ${n === 1 ? 'job' : 'jobs'}${all() ? '' : ' with you'}` : 'Nothing due'}${K.line('next', 24)}</button>`;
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
// A deadline opens Bills set to it, for the same people.
APP.verbs.togate = g => { const s = scope; APP.go('bills'); if (APP.verbs.billsby) APP.verbs.billsby(s); if (APP.verbs.billsgate) APP.verbs.billsgate(g); };
APP.views.ahead = { draw };
