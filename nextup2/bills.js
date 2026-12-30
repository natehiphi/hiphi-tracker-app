// Bills: where does each one stand against the deadlines? Three fields for the chosen deadline: coral, still without a hearing, so somebody must ask;
// pale blue, has one; green, past it. By lead and By issue are plain lists, one bill to a line, with the colour of whose move it is as one small mark.
// The list opens on what a person needs. Bills we monitor and bills that have stopped are never mixed in: each is one press away, with its count.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { pathLine } from './path.js';
import { soon } from './soon.js';

const { esc, does } = K, $$ = (s, r) => [...r.querySelectorAll(s)];
const SHOWN = 60, FOLD = 8, full = new Set(), flip = new Set();   // flip: the people whose line was pressed
const unfolded = new Set();   // the issues whose stopped bills are open
let how = 'dates', scope = 'mine', gate = '', open = { stopped: false, watch: false }, tops = {}, last = '', auto = true, me = null, held = null;

// ---------- words ----------
const FOR = { file: 'to file', late: 'to file', check: 'to say if it was filed', fix: 'to fix', write: 'to finish', approve: 'to approve', second: 'for a second look', ask: 'to ask for a hearing', vote: 'to ask for a vote', position: 'to choose our side', assign: 'to choose who leads it', no: 'to tell the team a chair said no' };
const nb = s => `<span class="nb">${esc(s)}</span>`, up = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const doneJob = n => { const e = M.doneToday().filter(x => x.bill === n && !M.job(x.job)).pop(); return e && M.whose(n).tone === 'capitol' ? e.done : null; };
const whole = s => esc(s).replace(/e-cigarettes?/gi, x => `<span class="nb">${x}</span>`);      // never broken at its hyphen
const opens = n => does('leaf', 'bill', n);                                            // a bill always opens the bill, whoever has it
// One colour per bill, the same in every list: whose move it is.
export const markOf = n => { const b = M.bill(n), w = M.moveOf(n); if (b.stage === 'law') return 'done'; if (w.tone === 'stopped') return 'quietly'; if (w.job) return M.toneOf(w.job); return doneJob(n) ? 'done' : b.position === 'm' ? 'quietly' : b.leads.length ? '' : 'nobody'; };   // '' is ocean blue, at the Capitol
const theirsNow = b => M.isLead(b) && b.position !== 'm' || M.mineToo(b.number);
// The deadlines by which a hearing has to have been asked for. The floor votes and the last talks are not asked for.
const asksAt = id => /triple|lateral|decking/.test(id) && !/final/.test(id);
// Long lists show their first part. name: which list this is.
const cut = (items, name, draw, most = SHOWN) => { const all = full.has(name) || items.length <= most; return (all ? items : items.slice(0, most)).map(draw).join('') + (all ? '' : `<button type="button" class="bl-more bl-all" ${does('billsmore', name)}>Show all ${items.length}</button>`); };

// ---------- the board: every bill against one deadline ----------
// The session's dates in a row, the chosen one in ocean blue. Under it the bills in three fields: still without a hearing, with one, past it.
const strip = sc => {
  const gone = M.allGates().filter(g => !M.gates().includes(g)).pop(), next = M.gates();
  const was = gone ? `<button type="button" class="gone" ${does('leaf', 'word', gone.name)}><b>${M.date(gone.t)}${K.line('tick', 20, 3.6)}</b><span>${esc(gone.name)}</span></button>` : '';
  return `<div class="bd-way" role="group" aria-label="Which deadline" style="--n:${next.length + (gone ? 1 : 0)}">${was}${next.map(g => { const n = asksAt(g.id) ? M.board(sc, g.id).needs.length : 0; return `<button type="button" ${does('billsgate', g.id)} aria-pressed="${g.id === gate}"><b>${M.date(g.t)}</b><span>${esc(g.name)}</span>${n ? `<em>${n === 1 ? '1 needs a hearing' : `${n} need a hearing`}</em>` : ''}</button>`; }).join('')}</div>`; };
const led = b => esc(M.leadSays(b)).replace(/ (leads?)$/, '&nbsp;$1'), same = (j, b) => j && b.leads.length && b.leads.every(p => M.has(j, p));
// What is yours to do stands in the dark ink, not in the blue of a hearing or the green of done.
const yours = s => `<span class="bd-you">${s}</span>`;
// Where the testimony stands and by when: always the day it is due, never the hearing's own time without the word Hearing.
const letterOf = j => !j || M.asking(j) ? 'Testimony filed' : M.has(j) ? yours(`You, ${FOR[j.kind]} ${nb(M.byWords(j))}`) : `${esc(M.holder(j) || 'No lead')}, ${FOR[j.kind]} ${nb(M.byWords(j))}`;
// Where it is on the way through the session, on every live bill's row. It says the vote and the talks, so the other words for them go.
const along = b => b.stage === 'stopped' ? '' : pathLine(b.number), saidByPath = b => soon.path && !b.unknown && /^(floor|final|governor|law)$/.test(b.stage);
const row = (b, mark, bold, more) => `<button type="button" class="bd-one ${mark}" ${opens(b.number)}><i></i><span class="bd-nm"><b>${whole(b.name)}</b>, ${K.num(b.number, 1)}</span>${bold || more ? `<span class="bd-say">${bold ? `<b>${bold}</b> ` : ''}${more ? `<span>${more}</span>` : ''}</span>` : ''}${along(b)}</button>`;
const against = b => b.position < 0 ? 'We oppose it' : '', say = (...l) => l.filter(Boolean).join('. ');
// Bold is the testimony when it is due today, and the hearing on every other day, so the two are never mistaken for each other.
const urgent = j => j && !M.asking(j) && M.dayOf(M.due(j).t) <= 0, withWho = j => !j || M.asking(j) ? 'Filed' : j.kind === 'position' ? 'No position yet' : M.has(j) ? yours('With you') : M.holder(j) ? `With ${esc(M.holder(j))}` : 'With nobody';
const jobOf = n => { const j = M.job(n); return j && !j.soon && j.kind !== 'no' ? j : null; };
function heard(b, all) {
  if (b.stage === 'final') return row(b, markOf(b.number), saidByPath(b) ? '' : 'In conference', say(against(b), all && led(b)));
  const j = jobOf(b.number), at = M.hearingsOf(b.number)[0], more = /lateral/.test(gate) && b.path.length === 2, dk = M.gates().find(g => /decking/.test(g.id));
  const h = at ? `Hearing ${nb(M.when(at.at) + (more ? ',' : ''))}${more && dk ? ` then one more ${nb('by ' + M.date(dk.t))}` : ''}` : 'Hearing set', lead = all && !same(j, b) && led(b);
  return urgent(j) ? row(b, markOf(b.number), letterOf(j), say(h, against(b), lead)) : row(b, markOf(b.number), h, say(withWho(j), against(b), lead));
}
// Past this deadline, but not always finished: the next ask or the letter still due keeps its mark.
function past(b, all) {
  const j = jobOf(b.number), h = M.hearingsOf(b.number)[0], hear = h ? `Hearing ${nb(M.when(h.at))}` : '';
  if (urgent(j)) return row(b, markOf(b.number), letterOf(j), say(hear, against(b), all && led(b)));
  const by = M.askDay(b.number), ask = b.stage === 'second' && !h && by != null && b.position != null && b.position >= 0 && !b.promised && !b.asked && !b.refused;
  const words = b.stage === 'final' ? 'In conference' : b.stage === 'floor' ? `Waiting for the full ${esc(b.chamber)} vote` : h ? hear : b.position < 0 ? '' : b.promised ? 'Hearing promised' : b.refused ? esc(M.askSays(b)) : b.asked ? 'Asked for its last hearing' : ask ? (M.askIsMine(b) ? yours : String)(`${all ? esc(M.askerTo(b)) : 'Ask'} for its last hearing ${nb('by ' + M.date(by))}`) : 'No hearing yet';
  return row(b, markOf(b.number), saidByPath(b) && words !== hear ? '' : words, say(h && withWho(j), against(b), all && !ask && !(h && same(j, b)) && led(b)));
}
// Heard, and no vote is recorded: the leads ask for one, or it stops like a bill that was never heard.
const unvoted = (b, x, all) => { const done = x && x.done; return row(b, markOf(b.number), done === 'refused' ? esc(M.askSays(b)) : done === 'promised' ? 'Vote promised' : done ? 'Asked for a vote' : x ? (M.askIsMine(b) ? yours : String)(`Ask for a vote ${nb('by ' + M.when(x.by))}`) : 'No vote yet', say(b.heard ? `Heard ${nb(M.date(b.heard.at))}, no vote recorded` : 'No vote recorded', all && led(b))); };
// The day to ask by is said once, over the bills it is true of.
function toAsk(bills, asks, all) {
  const set = new Set(bills), l = asks.filter(x => set.has(x.bill)), groups = new Map(), listed = new Set(l.map(x => x.bill)), deadline = M.gates().find(g => g.id === gate);
  l.forEach(x => { const g = M.gateOf(x.bill), k = x.done ? (x.done === 'asked' || x.done === 'refused' ? M.askSays(x.bill) : 'Hearing promised') : x.passed ? 'Ask now' : `Ask by ${nb(M.when(x.by))}`; if (!groups.has(k)) groups.set(k, { done: x.done, note: x.done || g.id === gate ? '' : `Or it stops ${nb(M.date(g.t))}`, l: [] }); groups.get(k).l.push(x.bill); });
  const rest = bills.filter(b => !listed.has(b)); if (rest.length) groups.set(deadline ? `It stops ${nb(M.date(deadline.t))}` : 'No hearing', { done: false, note: '', l: rest });
  const flat = [...groups].sort((a, b) => !!a[1].done - !!b[1].done).flatMap(([k, g]) => g.l.map(b => ({ k, g, b })));
  let head = null; return cut(flat, 'needs', ({ k, g, b }) => { const h = k === head ? '' : `<h3>${g.done === 'asked' || g.done === 'promised' ? K.tickOn(20) : ''}<b>${k}</b>${g.note ? `<span>${g.note}</span>` : ''}</h3>`; head = k; return h + row(b, markOf(b.number), '', say(esc(M.lostSays(b.number)), all && (g.done ? led(b) : esc(M.askerSay(b))))); });
}
function columns(all) {
  const sc = all ? 'all' : 'mine', g = M.gates().find(x => x.id === gate); if (!g) return '';
  const b = M.board(sc, gate), end = /decking/.test(gate) && !/final/.test(gate), talks = /final/.test(gate), n = (l, one, many) => l.length === 1 ? one : many;
  const dueOf = x => { const j = jobOf(x.number), h = M.hearingsOf(x.number)[0]; return urgent(j) ? M.due(j).t : 1e7 + (h ? h.at : 1e7); };
  const counts = [];   // short: the words for the phone's row of counts
  const field = (tone, marks, words, l, inside, part, short) => { if (l.length && short) counts.push([part, l.length, short, tone]); return `<section class="fld bd-col ${l.length ? tone : 'bd-none'}${marks && l.length ? ' bd-marks' : ''}" data-list="${part}" aria-label="${esc(l.length + ' ' + words)}"><div class="g"></div><div class="in"><h2 tabindex="-1"><b>${l.length}</b><span>${words}</span></h2>${inside}</div></section>`; };
  const cols = [], hot = b.needs.map(x => jobOf(x.number)).find(j => j && M.has(j)), times = new Map(b.set.map(x => [x, dueOf(x)]));
  b.set.sort((x, y) => times.get(x) - times.get(y));
  const asks = b.needs.length || b.heard.length ? M.asks(sc) : [], byBill = new Map(asks.map(x => [x.bill, x]));
  if (asksAt(gate)) {
    const got = b.heard.concat(b.set);
    cols.push(field(all ? 'bd-team' : hot ? M.toneOf(hot) : 'far', all, n(b.needs, end ? 'still needs its last hearing' : 'still needs a hearing', end ? 'still need their last hearing' : 'still need a hearing'), b.needs, toAsk(b.needs, asks, all), 'needs', n(b.needs, end ? 'still needs its last one' : 'still needs a hearing', end ? 'still need their last one' : 'still need a hearing')));
    cols.push(field('bd-set', true, n(got, b.set.length ? (end ? 'has its last hearing' : 'has a hearing') : 'had its hearing', b.heard.length ? 'have or had a hearing' : end ? 'have their last hearing' : 'have a hearing'), got, cut(got, 'set', x => b.heard.includes(x) ? unvoted(x, byBill.get(x), all) : heard(x, all)), 'set', n(got, b.heard.length ? 'has or had one' : 'has one', b.heard.length ? 'have or had one' : 'have one')));
  } else if (b.set.length || talks) {
    // Carried over and not moved since: these are where the last session left them, and nobody is meeting on them.
    const idle = b.set.filter(x => M.idleSince(x)), set = b.set.filter(x => !M.idleSince(x));
    cols.push(field('bd-set', false, n(set, 'is in conference', 'are in conference'), set, cut(set, 'set', x => heard(x, all)), 'set', 'in conference'));
    if (idle.length) cols.push(field('bd-na', false, `carried over, no movement since ${M.idleSince(idle[0])}`, idle, cut(idle, 'idle', x => row(x, markOf(x.number), '', all ? led(x) : '')), 'idle', 'not moving'));
  }
  // Only bills with three committees to go have this first deadline.
  if (/triple/.test(gate)) b.na.length && cols.push(field('bd-na', false, 'it doesn’t apply to', b.na, `<p class="bd-why">Only for bills with three committees to go</p>${cut(b.na, 'na', x => row(x, markOf(x.number), '', all ? led(x) : ''))}`, 'na'));
  if (b.through.length || !/triple/.test(gate)) cols.push(field('bd-past', true, `${n(b.through, 'made it', 'made it')} past ${g.name}`, b.through, cut(b.through, 'past', x => past(x, all)), 'past', `past ${g.name}`));
  const own = !all, more = (name, l, title, sub) => l.length ? list(title, l, sub, '', own, false, '', name) : '';
  // What is due before the chosen deadline comes first, right under the dates: three of them, the soonest first, and the rest a press away.
  const before = b.first.length && M.gateOf(b.first[0]), when = before && `${before.name}, ${M.date(before.t)}`;
  const sooner = b.first.length ? list(`${b.first.length} due before ${g.name}`, b.first, b.first.every(x => M.gateOf(x) === before) ? when : `the first is ${when}`, '', own, false, '', 'first', 3) : '';
  return `<div class="bd"><div class="bd-top">${strip(sc)}</div>${sooner}<div class="lab bd-rule"><h2>By ${nb(M.date(g.t))}</h2><p>${esc(up(g.rule))}</p></div>${counts.length > 1 ? `<div class="bd-counts" role="group" aria-label="Jump to a part">${counts.slice(0, 3).map(([k, c, words, tone]) => `<button type="button" class="${tone}" ${does('billsjump', k)}><b>${c}</b><span>${words}</span></button>`).join('')}</div>` : ''}<div class="bd-cols">${cols.join('')}</div></div>`
    + more('open', b.open, `${b.open.length} with no position yet`, 'choose one, and what is due shows here')
    + more('quiet', b.quiet, `${b.quiet.length} we oppose`, 'no hearing, so nothing to ask for')
    + more('floor', b.floor, `${b.floor.length} waiting for the full vote`, 'through their committees')
    + more('new', b.new, `${b.new.length} with no committee yet`, 'nothing to ask until one is named');
}

// ---------- a line of a list ----------
// The mark is a field made small: its colour says whose move it is, and the words beside the name say the same.
const soonest = b => { const j = jobOf(b.number), h = M.hearingsOf(b.number)[0]; return doneJob(b.number) ? 9e8 : j ? M.due(j).t : h ? h.at : b.needs || 8e8; };
const inOrder = bills => bills.map((b, i) => [soonest(b), i, b]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]);
// head: the heading it stands under. What that says already, a person's name or the bill's own, is not said again.
function line(b, own, fol, tag, head) {
  const n = b.number, w = M.whose(n), d = doneJob(n), a = M.answer(n), j = w.job, t = markOf(n);
  const who = fol ? (fol === 'say' ? 'You follow' : led(b)) : d ? esc(d) : b.stage === 'law' ? 'It is law' : w.tone === 'stopped' ? `Stopped in ${esc(a.where)}` : j ? (M.has(j) ? (own ? esc(M.kind(j).title) : head === M.me() ? up(FOR[j.kind]) : `You, ${FOR[j.kind]}`) : head && M.holder(j) === head ? up(FOR[j.kind]) : `${esc(M.holder(j) || 'No lead')}, ${FOR[j.kind]}`) : esc(a.where);
  // Bold is what comes next. A bill with no hearing leaves its place empty, so the hearings there are stand out.
  const h = M.hearingsOf(n)[0], ask = a.needs ? M.askDay(n) : null;
  const hear = w.tone === 'stopped' ? '' : h ? `Hearing <b>${esc(M.when(h.at))}</b>` : a.promised ? (a.promised.includes(' for ') ? `Promised for <b>${esc(a.promised.split(' for ')[1])}</b>` : 'Hearing promised') : (b.refused || b.asked) && a.needs ? !fol && j && j.kind === 'no' ? '' : `${esc(M.askSays(b))}, <span class="nb">stops <b>${esc(a.needs)}</b></span>` : a.heard && b.heard ? `Heard <b>${esc(M.date(b.heard.at))}</b>, no vote yet` : a.needs && !(!fol && j && M.dayOf(M.due(j).t) === M.dayOf(b.needs)) ? !fol && !j && !b.asked && ask != null ? `${own || M.people().includes(head) ? 'Ask' : esc(M.askerTo(b))} ${M.lost(n) ? 'for a new one ' : ''}<b>by ${esc(M.date(ask))}</b>` : `Needs a ${M.lost(n) ? 'new one' : 'hearing'} <b>by ${esc(a.needs)}</b>` : '';
  const name = `<i></i><span class="ln-nm">${head && M.slug(head) === M.slug(b.name) ? `<b>${esc(n)}</b>` : `<b>${whole(b.name)}</b>, ${K.num(n, 1)}`}${tag ? `<span class="ln-iss">${esc(tag)}</span>` : ''}</span>`;
  // The path's own words say where it is, so the line does not say it a second time.
  const at = !fol && saidByPath(b) && (who === esc(a.where) || who === 'It is law') ? '' : who, path = along(b);
  if (fol) return `<button type="button" class="ln ${t}" ${opens(n)}>${name} <span class="ln-who wide${hear ? '' : ' all'}">${who}</span> ${hear ? `<span class="ln-hear">${hear}</span>` : ''}${path}</button>`;
  return `<button type="button" class="ln ${t}" ${opens(n)}>${name} <span class="ln-job">${at ? `<span class="ln-who${j && !d ? '' : hear ? ' wide' : ' wide all'}">${at}</span>` : ''} ${j && !d ? `<span class="ln-due">${j.kind === 'no' ? 'stops' : j.kind === 'check' ? 'heard' : j.kind === 'late' ? 'until' : 'by'} <b>${esc(M.when(M.seen(j)))}</b></span> ` : ''}</span>${hear ? `<span class="ln-hear${j ? ' then' : ''}">${hear}</span>` : ''}${path}</button>`;
}
const label = (t, sub, more, page) => `<div class="lab"><h2>${page ? `<button type="button" class="bl-page" ${does('page', 'issue', page)}>${whole(t)}${K.line('next', 20)}</button>` : whole(t)}</h2>${sub ? `<p>${esc(up(sub))}</p>` : ''}${more || ''}</div>`;
const list = (title, bills, sub, more, own, fol, page, name, most, tag) => `<section class="bl-line bl-list" data-list="${esc(name || title)}">${label(title, sub, more, page)}<div class="bl-lines">${cut(inOrder(bills), name || title, b => line(b, own, fol, tag && tag(b), title), most)}</div></section>`;
// One press away: the bills we monitor, and the ones that have stopped. Their lines are made only when they are asked for.
const away = (key, verb, words, bills, own) => bills.length ? `<section class="bl-line bl-list bl-stop bl-${key}" data-list="${key}"><button type="button" class="bl-more" ${does(verb)} aria-expanded="${open[key]}"><span>${bills.length} ${words}</span>${K.line('down', 24)}</button><div class="bl-lines"${open[key] ? '' : ' hidden'}>${open[key] ? cut(bills, key, b => line(b, own)) : ''}</div></section>` : '';

// ---------- Yours and Everyone ----------
// One subject at a time, only where everybody's bills stand by issue.
let subject = ''; const inIt = b => how !== 'issue' || scope !== 'all' || !subject || M.inSubject(b, subject);      // a subject is chosen on Everyone only
const watchedOf = all => M.bills().filter(b => inIt(b) && b.position === 'm' && b.stage !== 'stopped' && b.stage !== 'law' && now1(b) && (all || M.isLead(b)));
// Once the new session has begun, last session's bills are found by searching: the lists here are this session's.
const now1 = b => b.year === M.state().year;
const stoppedOf = all => M.bills().filter(b => inIt(b) && b.stage === 'stopped' && now1(b) && (all || M.yoursBill(b)));
const tucked = all => away('watch', 'billswatch', 'we monitor', watchedOf(all), !all) + away('stopped', 'billsstopped', 'stopped', stoppedOf(all), !all);
const working = () => M.bills().filter(b => b.stage !== 'stopped' && b.position !== 'm' && now1(b));
// Nothing to show for the whole team. Once it is over: when the next one opens. Before the session, or early in one: say that no bill is on
// the list yet, how many new ones wait (for the people who sort), and your issues by name.
function opening() {
  if (M.ended()) return `<div class="bl-nothing"><h1 class="d">${M.overSays()}</h1><p>No bill is waiting on anybody.</p></div>`;
  const y = M.state().year, any = M.bills().some(now1), n = APP.toSort;
  const mine = M.issueNames().filter(x => M.issueRow(x)?.owner_id === M.meId() || M.billsOn(x).some(M.yoursBill));
  return `<div class="bl-nothing bl-start"><h1 class="d">${any ? `No ${y} bill of ours is waiting` : `No ${y} bill is on our list yet`}</h1>${n && APP.places.sort ? `<button type="button" class="btn main small" ${does('leaf', 'sort')}>${APP.sortMany ? 'New bills wait' : `${n} new ${n === 1 ? 'bill waits' : 'bills wait'}`} to be sorted</button>` : ''}${mine.length ? `<h2>Your issues</h2><ul>${mine.map(x => `<li><button type="button" class="bl-page" ${does('page', 'issue', M.slug(x))}>${whole(x)}${K.line('next', 20)}</button></li>`).join('')}</ul>` : ''}</div>`;
}
const noneOfYours = () => `<div class="bl-nothing"><h1 class="d">No bills of yours</h1><button type="button" class="btn second small" ${does('billsby', 'all')}>See everyone’s</button></div>`;
function boardOf(all) {
  const live = working().filter(b => all || theirsNow(b)), out = [], fol = all ? [] : M.bills().filter(b => M.follows(b) && b.stage !== 'stopped' && !live.includes(b));
  const done = live.filter(b => b.stage === 'governor' || b.stage === 'law');
  if (live.length > done.length && M.gates().length) out.push(columns(all));
  else if (M.ended() || !working().length) out.push(opening());
  else if (!all && !live.length && !fol.length) out.push(noneOfYours());
  if (done.length) out.push(list(`${done.length} with the Governor or law`, done, 'nothing to do', '', !all, false, '', 'done'));
  // Followed, not led: their dates, and nothing to do.
  if (fol.length) out.push(list(`${fol.length} you follow`, fol, 'nothing to do', '', false, true, '', 'follow'));
  out.push(tucked(all));
  return out;
}
// By lead: one folded line for each person, saying what is most urgent among their bills. Nobody's and your own start open.
function urgency(bills) {
  const jobs = bills.map(b => ({ b, j: jobOf(b.number) })).filter(x => x.j).sort((x, y) => M.due(x.j).t - M.due(y.j).t), today = jobs.filter(x => M.dayOf(M.due(x.j).t) <= 0), on = t => M.dayOf(t) <= 1 ? M.day(t) : M.date(t);
  if (today.length) return { say: `${today.length === 1 ? 'one' : today.length} due today`, n: today[0].b.number };
  if (jobs.length) return { say: `next due ${on(M.due(jobs[0].j).t)}`, n: jobs[0].b.number };
  const ask = bills.map(b => ({ b, t: M.askDay(b.number) })).filter(x => x.t != null && !x.b.asked && !x.b.promised && !x.b.refused && !M.hearingsOf(x.b.number).length).sort((x, y) => x.t - y.t)[0];
  if (ask) return { say: `ask for a hearing by ${M.date(ask.t)}`, n: ask.b.number };
  const h = bills.map(b => ({ b, h: M.hearingsOf(b.number)[0] })).filter(x => x.h).sort((x, y) => x.h.at - y.h.at)[0];
  return h ? { say: `next hearing ${on(h.h.at)}`, n: h.b.number } : { say: 'nothing due', n: bills[0].number };
}
function person(r) {
  const key = r.who || '', name = !r.who ? 'No lead' : r.who === M.me() ? 'You' : r.who, on = (!r.who || r.who === M.me()) !== flip.has(key), u = urgency(r.bills);
  return `<section class="bl-person" data-list="lead:${esc(key)}"><button type="button" class="bl-who ${markOf(u.n)}" ${does('billsfold', key)} aria-expanded="${on}"><i></i><span><b>${esc(name)}</b>, <span class="nb">${r.bills.length} ${r.bills.length === 1 ? 'bill' : 'bills'}</span>, <span class="nb">${esc(u.say)}</span></span>${K.line('down', 24)}</button>${on ? `<div class="bl-lines">${!r.who ? `<button type="button" class="bl-go" ${does('leaf', 'nolead')}>Choose a lead${K.line('next', 20)}</button>` : ''}${cut(inOrder(r.bills), 'lead:' + key, b => line(b, false, false, '', r.who))}</div>` : ''}</section>`;
}
const rankOf = r => !r.who ? 0 : r.who === M.me() ? 1 : 2;
// A subject chosen: what comes next in it, said once above its issues.
function soonestOf() {
  const l = working().filter(inIt), h = l.flatMap(b => M.hearingsOf(b.number).map(x => ({ at: x.at, n: b.number }))).sort((x, y) => x.at - y.at), a = l.map(b => ({ t: M.askDay(b.number), n: b.number, b })).map(x => ({ ...x, day: x.t == null ? null : M.dayOf(x.t) })).filter(x => x.t != null && !x.b.asked && !x.b.promised && !x.b.refused && !M.hearingsOf(x.n).length && x.b.position >= 0 && x.b.position != null).sort((x, y) => x.t - y.t);
  const of = (all, k) => { const same = [...new Set(all.filter(x => x[k] === all[0][k]).map(x => x.n))]; return same.slice(0, 4).map(n => `<a class="nb" href="#bill/${esc(n.replace(' ', ''))}" ${does('leaf', 'bill', n)}><b>${esc(n)}</b></a>`).join(', ').replace(/, ([^,]*)$/, same.length > 4 ? ', $1' : ' and $1') + (same.length > 4 ? ` and ${same.length - 4} more` : ''); };
  const say = [h.length && `Next hearing ${nb(M.when(h[0].at))}, ${of(h, 'at')}`, a.length && `${h.length ? 'Next to ask for' : 'Next: ask'} ${nb('by ' + M.date(a[0].t))}, ${of(a, 'day')}`].filter(Boolean); return say.length ? [`<p class="bl-next">${say.map(x => `<span>${x}</span>`).join('')}</p>`] : [];
}

// ---------- By issue ----------
// The other bills on an issue, in one quiet line: how many, and who leads them.
function others(l, first) {
  if (!l.length) return '';
  const names = [...new Set(l.flatMap(b => b.leads))].filter(p => p !== M.me()), none = l.filter(b => !b.leads.length).length, them = l.length > 1 ? 'them' : 'it';
  const who = names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : M.list(names), leads = names.length > 1 ? 'lead' : 'leads';
  return `${l.length} ${first ? 'alive' : 'more'}, ${!names.length ? 'no lead yet' : none ? `${who} ${leads} some, ${none} ${none === 1 ? 'has' : 'have'} no lead` : `${who} ${leads} ${them}`}`;
}
const quietLine = (words, slug) => words ? `<button type="button" class="bl-others" ${does('page', 'issue', slug)}>${esc(words)}${K.line('next', 20)}</button>` : '';
function byIssue(all) {
  const mine = b => !all && M.yoursBill(b), year = M.bills().filter(b => now1(b) && inIt(b));
  const names = new Set(year.filter(b => all || mine(b)).flatMap(b => b.issues.map(i => i.name)));
  if (!all && !subject) M.issueNames().filter(x => M.issueRow(x)?.owner_id === M.meId()).forEach(x => names.add(x));
  const gone = [], groups = [];
  const make = (title, on, slug) => {
    const alive = on.filter(b => b.stage !== 'stopped' && b.stage !== 'law'), here = all ? alive : alive.filter(mine);
    const shown = inOrder(here.filter(b => b.position !== 'm')), watch = here.filter(b => b.position === 'm'), rest = alive.filter(b => !here.includes(b));
    const stopped = on.filter(b => b.stage === 'stopped'), theirs = all ? stopped : stopped.filter(mine), open = unfolded.has(title);
    const head = [!shown.length && watch.length ? quietLine(`${watch.length}${all ? '' : ' of yours'} we monitor`, slug) : '', quietLine(others(rest, !here.length), slug)].join('');
    const fold = theirs.length ? `<button type="button" class="bl-more" ${does('billsfoldstop', title)} aria-expanded="${open}"><span>${theirs.length}${theirs.length < stopped.length ? ' of yours' : ''} stopped<span class="sr">, ${esc(title)}</span></span>${K.line('down', 24)}</button>${open ? theirs.map(b => line(b, false, false, '', title)).join('') : ''}` : '';
    const say = slug ? M.issueStands(on, { over: M.ended() }).short : null;
    return `<section class="bl-line bl-list bl-issue" data-list="${esc('issue:' + title)}">${label(title, say, '', slug)}<div class="bl-lines">${cut(shown, 'issue:' + title, b => line(b, false, !all && M.follows(b) && !M.mineToo(b.number) ? 'say' : false, '', shown.length > 1 ? title : ''), FOLD)}${head}${fold}</div></section>`;
  };
  // Yours: the issues where it is your move first, the soonest first; then by name.
  const due = on => Math.min(Infinity, ...on.map(b => { const j = jobOf(b.number); return !all && j && M.has(j) ? M.due(j).t : Infinity; }));
  [...names].sort((a, b) => a.localeCompare(b)).map(x => [x, M.billsOn(x)]).map(([x, on]) => [x, on, due(on)]).sort((a, b) => a[2] - b[2] || 0).forEach(([x, on]) => {
    const slug = M.issueOf(M.slug(x)) ? M.slug(x) : '';
    on.some(b => b.stage !== 'stopped' && b.stage !== 'law') ? groups.push(make(x, on, slug)) : gone.push([x, slug, M.issueStands(on, { over: M.ended() }).short]);
  });
  const loose = year.filter(b => !b.issues.length && (all || mine(b)) && !(b.position === 'm' && b.stage !== 'stopped') && b.stage !== 'law');
  if (loose.length) groups.push(make('No issue yet', loose, ''));
  if (gone.length) groups.push(`<section class="bl-line bl-list bl-gone" data-list="gone">${label('Nothing alive', `${gone.length} ${gone.length === 1 ? 'issue' : 'issues'}`)}<div class="bl-lines">${gone.map(([x, slug, say]) => `<button type="button" class="bl-iss" ${does('page', 'issue', slug)}><b>${whole(x)}</b><span>${esc(say)}</span></button>`).join('')}</div></section>`);
  return groups;
}
function grouped(by) {
  if (!M.bills().some(now1)) return [opening()];
  const all = by === 'lead' || scope === 'all';
  if (by === 'lead') {
    const rows = M.billRows('all').filter(r => r.tone !== 'watch');
    return (rows.length ? rows.sort((a, b) => rankOf(a) - rankOf(b) || (a.who || '').localeCompare(b.who || '')).map(person) : [opening()]).concat(tucked(true));
  }
  if (subject && !M.subjects().some(c => c.key === subject)) subject = '';
  const l = all ? M.subjects() : [];
  const choose = l.length < 2 ? [] : [`<p class="bl-subject"><label for="bl-subj">Subject</label><select id="bl-subj"><option value="">All</option>${l.map(c => `<option value="${esc(c.key)}"${c.key === subject ? ' selected' : ''}>${esc(c.name)}, ${c.n} alive</option>`).join('')}</select></p>`];
  const none = !all && !M.bills().some(b => now1(b) && M.yoursBill(b)), groups = byIssue(all);
  return (none ? [noneOfYours()] : []).concat(choose, all && subject ? soonestOf() : [], groups, away('watch', 'billswatch', 'we monitor', watchedOf(all), !all));
}

// ---------- drawing ----------
// After a redraw the control last used is the very same element, so closing the leaf or pressing Undo puts the person back on it.
function keep(box, was) {
  const all = $$('[data-do]', box), id = x => [x.dataset.do, x.dataset.a, x.dataset.b].join(), bill = x => x.dataset.a === 'bill' ? x.dataset.b : null, twin = all.find(x => id(x) === id(was)) || all.find(x => bill(x) && bill(x) === bill(was));
  if (!twin) return null; [...was.attributes].forEach(a => was.removeAttribute(a.name)); [...twin.attributes].forEach(a => was.setAttribute(a.name, a.value)); was.replaceChildren(...twin.childNodes); twin.replaceWith(was); return was;
}
const edge = el => b => el.classList.toggle('bl-above', b.scrollTop > 2);
let undoing = false; document.addEventListener('focusin', ev => { undoing = !!ev.target.closest('#undo'); });   // Undo hides itself, and focus would be left nowhere
// It opens on the next Lateral, unless every hearing you still need is wanted before then: that date first.
const first = () => {
  const next = M.gates(), lat = next.find(g => /lateral/.test(g.id)), head = next[0]; if (!lat) return (next.find(g => asksAt(g.id)) || head || {}).id || '';
  const sc = scope === 'all' ? 'all' : 'mine', near = M.board(sc, head.id).needs; if (/decking/.test(head.id) && !/final/.test(head.id) && near.length) return head.id; if (!/triple/.test(head.id)) return lat.id;
  return near.length && M.board(sc, lat.id).needs.every(b => near.includes(b)) ? head.id : lat.id;
};
// The dates, the issues and the testimony can be yours or everyone's; By lead is the whole team by nature.
const shows = () => APP.arg === 'testimony' ? 'letters' : how, spot = () => shows() + scope + gate;
const anew = () => { me = M.me(); how = 'dates'; scope = 'mine'; auto = true; gate = first(); open = { stopped: false, watch: false }; full.clear(); flip.clear(); unfolded.clear(); tops = {}; held = null; };
function draw(el) {
  const f = document.activeElement;
  if (me !== M.me()) anew();
  if (!M.gates().some(g => g.id === gate)) gate = first();
  if (!el.querySelector('.bl')) { el.innerHTML = `<div class="foot pick" role="group" aria-label="Which bills">${[['dates', 'Deadlines'], ['lead', 'By lead'], ['issue', 'By issue'], ['letters', 'Testimony']].map(([k, t]) => `<button type="button" ${does('billsby', k)}>${t}</button>`).join('')}<i></i>${[['mine', 'Yours'], ['all', 'Everyone']].map(([k, t]) => `<button type="button" data-of="who" ${does('billsby', k)}>${t}</button>`).join('')}</div><div class="bl"></div>`; last = '';
    const b = el.querySelector('.bl'); b.addEventListener('scroll', () => { tops[spot()] = b.scrollTop; edge(el)(b); }, { passive: true }); b.addEventListener('focusin', ev => { held = ev.target.closest('[data-do]'); }); }
  const now = shows(), whose = now !== 'lead';
  $$('.pick button', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.a === (b.dataset.of ? scope : now))); $$('.pick i, .pick [data-of]', el).forEach(x => { x.hidden = !whose; });
  const box = el.querySelector('.bl'); if (!box.clientWidth) return; box.classList.toggle('lt', now === 'letters');
  if (now === 'letters') { const y = last === now ? box.scrollTop : tops[spot()] || 0; if (last !== now) box.innerHTML = APP.letters ? '' : '<p class="bl-soon">The testimony list is not here yet.</p>'; last = now; if (APP.letters) APP.letters.draw(box, scope); box.scrollTop = y; edge(el)(box); return; }
  const html = (now === 'dates' ? boardOf(scope === 'all') : grouped(now)).join(''), key = html + [box.clientWidth, box.clientHeight, document.fonts && document.fonts.status]; if (key === last) return; last = key;
  const was = held && box.contains(held) ? held : null, back = (was && f === was) || (undoing && !box.contains(f)), y = tops[spot()] || 0;
  box.innerHTML = html;
  const kept = was && keep(box, was); box.scrollTop = y; edge(el)(box);
  if (back) (kept || el.querySelector('[aria-pressed=true]')).focus({ preventScroll: true });
}
APP.views.bills = { draw };

// 'mine' and 'all' say whose, and leave you on the view you are in.
APP.verbs.billsby = v => { const who = v === 'mine' || v === 'all'; if (who) { scope = v; full.clear(); } else if (v !== 'letters') how = v; if (auto) gate = first();
  if (v === 'letters' ? APP.arg !== 'testimony' : !who && APP.arg) APP.go('bills', null, v === 'letters' ? 'testimony' : null); else APP.draw(); const b = document.querySelector(`#v-bills .pick [data-a="${v}"]`); if (b) b.focus({ preventScroll: true }); };
APP.verbs.billsfoldstop = t => { unfolded.has(t) ? unfolded.delete(t) : unfolded.add(t); APP.draw(); const b = document.querySelector(`#v-bills [data-do=billsfoldstop][data-a="${CSS.escape(t)}"]`); if (b) b.focus({ preventScroll: true }); };
APP.verbs.billsgate = g => { gate = g; auto = false; full.clear(); APP.draw(); const b = document.querySelector(`#v-bills .bd-way [data-a="${g}"]`); if (b) b.focus({ preventScroll: true }); if (!APP.calm.matches) document.querySelectorAll('#v-bills .bd-col').forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateX(20px)' }, { opacity: 1, transform: 'none' }], { duration: 220, delay: i * 30, easing: APP.EASE, fill: 'backwards' })); };
// The rest of a long list; the keyboard goes to the first line that was not there.
APP.verbs.billsmore = (name, b, el) => { const sel = `#v-bills [data-list="${CSS.escape(el.closest('[data-list]').dataset.list)}"]`, rowsIn = () => $$('.ln, .bd-one', document.querySelector(sel)), at = rowsIn().length; held = null; full.add(name); APP.draw();
  const next = rowsIn()[at]; if (next) next.focus({ preventScroll: true }); };
APP.verbs.billsfold = key => { flip.has(key) ? flip.delete(key) : flip.add(key); APP.draw(); const b = document.querySelector(`#v-bills [data-do=billsfold][data-a="${CSS.escape(key)}"]`); if (b) b.focus({ preventScroll: true }); };
// From a count to its part.
APP.verbs.billsjump = part => { const s = document.querySelector(`#v-bills .bd-col[data-list="${part}"]`); if (!s) return; s.querySelector('h2').focus({ preventScroll: true }); s.scrollIntoView({ block: 'start', behavior: APP.calm.matches ? 'auto' : 'smooth' }); };
const toggle = key => () => { open[key] = !open[key]; APP.draw(); const s = document.querySelector(`#v-bills .bl-${key}`); if (s) { s.querySelector('.bl-more').focus({ preventScroll: true }); if (open[key]) s.scrollIntoView({ block: 'nearest', behavior: APP.calm.matches ? 'auto' : 'smooth' }); } };
APP.verbs.billssubject = (k, whose) => { if (me !== M.me()) anew(); if (whose === 'all') scope = 'all'; how = 'issue'; subject = k; full.clear(); tops = {}; if (APP.view !== 'bills' || APP.arg) APP.go('bills', null, null); else APP.draw(); };
document.addEventListener('change', ev => { if (ev.target.id !== 'bl-subj') return; APP.verbs.billssubject(ev.target.value); const s = document.querySelector('#bl-subj'); if (s) s.focus({ preventScroll: true }); });
APP.verbs.billsstopped = toggle('stopped'); APP.verbs.billswatch = toggle('watch');
