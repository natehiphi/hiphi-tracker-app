// Next Up 2: Big Picture (R-451, SHAPE.md, PERSONAL.md), for everyone, your coalitions or your bills: how many are at risk, the picture of all of them, what is at risk with one press for each, and the parts
// that fit whoever looks. It opens with one's own, for everybody (whose.js); which parts are on it is picture_own.js's, and the parts one can put on it are picture_parts.js's.
// Every number opens exactly the bills it counts. Between hearings and the next session it says what matters then: final talks, the Governor, how the session ended and what is to be got ready.
// The counting is count.js's, what moved is moved.js's, the reminder nudge.js's, the team's day team.js's, getting ready prep.js's.
import * as M from './m.js';
import * as A from './act.js';
import * as C from './count.js';
import * as U from './ui.js';
import { together } from './build.js';
import { S, DEMO } from '../staff6/data.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { LIST } from './list.js';
import { button as nudge, reachable } from './nudge.js';
import { section as moved } from './moved.js';
import { ready } from './prep.js';
import * as W from './whose.js';
import * as OWN from './picture_own.js';
import { DRAW as PARTS } from './picture_parts.js';
const { esc, does, line } = K, ROWS = 5, STRIP = 100, few = (n, w = 'bill') => `${n} ${w}${n === 1 ? '' : 's'}`, up = s => s[0].toUpperCase() + s.slice(1);

// ---------- a number and the list behind it ----------
// The list is a page of Bills wherever that page can show exactly these bills. Where it has no such filter, or would show others, they stand in a panel.
const lists = { noask: ['Need a hearing, not asked for yet', who => C.noAsk(C.ours(who))], talks: ['In conference', who => C.talks(C.every(C.season().year, who))], governor: ['With the Governor', who => C.governor(C.every(C.season().year, who))], law: ['Became law', who => C.law(C.every(C.season().year, who))], stopped: ['Stopped', who => C.stopped(C.every(C.season().year, who))], rest: ['Need no hearing now', who => C.rest(C.ours(who))], risk: ['At risk', who => C.atRisk(C.ours(who)).map(x => x.b)], others: ['At risk, and not among these', who => others(who).map(x => x.b)] };
/** what is at risk for the team and is not on this page, because the page is one person's. It is always said */
const others = who => { const on = new Set(C.ours(who)); return who === 'all' ? [] : C.atRisk(C.ours()).filter(x => !on.has(x.b)); };
const same = (q, l) => { try { const r = LIST.rows('bills', q); if (r.length !== l.length) return false; const on = new Set(l.map(b => b.number)); return r.every(b => on.has(b.number)); } catch { return false; } };
const press = (key, who, q, l) => q && same({ who, ...q }, l) ? `href="#bills?${esc(new URLSearchParams({ who, ...q }))}"` : null;
/** door(html, key, who, q, l): the number with its words, as a link to its list. ear: what it is called where a bare number says nothing, in a list of links read out */
const door = (html, key, who, q, l, cls = 'picture-door', ear = '') => { const h = press(key, who, q, l), a = ear ? ` aria-label="${esc(ear)}"` : ''; return h ? `<a class="${cls}"${a} ${h}>${html}</a>` : `<button type="button" class="${cls}"${a} ${does('leaf', 'picture-list', `${key}|${who}`)}>${html}</button>`; };
const place = b => up(M.place(b)), askRow = b => { const t = M.askDay(b.number), w = M.askers(b); return `${w.length ? w.map(p => p === M.me() ? 'You' : p).join(', ') : 'No lead'}${t == null ? '' : M.dayOf(t) < 0 ? `. The day to ask was ${M.date(t)}` : `. Ask by ${M.dayOf(t) < 2 ? lastDay(t) : M.date(t)}`}`; }, billRow = (b, i, l, ask, say) => `<li data-n="${esc(b.number)}"><button type="button" ${does('page', 'bill', b.number)}><b>${esc(b.name)}, <span class="nb">${esc(b.number)}</span></b><span>${esc(say ? say(b) : ask ? askRow(b) : [place(b), b.stage === 'law' && C.act(b) ? `Act ${C.act(b)}` : ''].filter(Boolean).join('. '))}</span>${line('next', 24)}</button></li>`;

// ---------- the three groups, as a picture ----------
// In the first days of a session the bills are not with a committee yet: then they do not "need none", they have not got that far (round 1).
const fresh = b => M.stands(b) === 'new';
const GROUPS = (l, who) => [['need', C.need(l), 'need a hearing', { hearing: 'need' }], ['have', C.have(l), 'have one', { hearing: 'have' }], ['rest', C.rest(l), 'need none', { hearing: 'none' }]].map(([k, list, say, q]) => ({ k, list, say: k === 'rest' && list.length && list.every(fresh) ? 'not with a committee yet' : list.length === 1 ? say.replace('need', 'needs').replace('have', 'has') : say, q, who }));
/** one mark a bill while they can be told apart, on a laptop; three blocks when there are more, and always on a phone */
function pictureOf(l, who, risk) {
  const g = GROUPS(l, who).filter(x => x.list.length), n = l.length, marks = n <= STRIP && !APP.phone.matches, no = new Map(risk.map((x, i) => [x.b.number, i + 1])), most = Math.max(...g.map(x => x.list.length));
  return `<div class="picture-of ${marks ? 'marks' : 'blocks'}" style="--n:${n + (g.length - 1) * 1.3}" role="group" aria-label="${esc(few(n))}: ${esc(g.map(x => `${x.list.length} ${x.say}`).join(', '))}">${g.map(x => door(`<span class="picture-n"><b>${x.list.length}</b> <span>${x.say}</span></span>${marks ? `<span class="picture-marks" aria-hidden="true">${x.list.slice().sort((a, b) => (no.get(a.number) || 999) - (no.get(b.number) || 999)).map(b => no.has(b.number) ? `<i class="on">${no.get(b.number) <= ROWS ? no.get(b.number) : ''}</i>` : '<i></i>').join('')}</span>` : ''}`, x.k === 'rest' ? 'rest' : '', who, x.q, x.list, `picture-g ${x.k}`).replace('class="picture-g', `style="--g:${x.list.length};--w:${x.list.length / most}" class="picture-g`)).join('')}</div>`;
}

// ---------- at risk ----------
const VERB = { write: 'Write it', fix: 'Fix it', late: 'File it', file: 'File it', approve: 'Approve it', second: 'Approve it' };
const until = t => { const m = Math.round((t - M.now()) * 60); return m < 61 ? M.left(t) : `until ${M.dayOf(t) ? M.when(t) : M.time(t)}`; }, lastDay = t => { const d = M.dayOf(t); return d === 0 ? M.dayOnly(t) ? 'today' : `today, ${M.time(t)}` : d === 1 ? 'tomorrow' : d < 0 ? 'past' : M.date(t); };
const reason = x => x.why === 'late' ? `${M.lateSays(x.job, t => M.dayOf(t) ? M.when(t) : M.time(t))}.` : x.why === 'filing' ? `Not filed, ${until(x.until)}.` : `No hearing, ask by ${lastDay(x.until)}.`;
function riskButton(x) {
  const me = M.me(), j = x.job, main = (say, ...p) => `<button type="button" class="btn main small u-small picture-mine" ${does(...p)}>${say}</button>`, plain = (say, ...p) => `<button type="button" class="btn second small u-small" ${does(...p)}>${say}</button>`;
  if (!x.who.length) return plain('Choose a lead', 'leaf', 'billmenu-lead', x.b.number);
  if (x.who.includes(me)) return j ? main(VERB[j.kind] || 'Ask the chair', 'job', j.id) : main('Ask the chair', 'page', 'bill', x.b.number);
  if (!j) return plain('Open the bill', 'page', 'bill', x.b.number);
  return nudge(j) || (reachable(j).length ? '' : plain('Take it over', 'leaf', 'nudge', `${j.id}|${x.who[0]}`));
}
const names = x => !x.who.length ? 'No lead' : x.who.length === 1 && x.who[0] === M.me() ? 'You' : `${M.list(x.who.map(p => p === M.me() ? 'You' : p))} ${x.who.length > 1 ? 'have' : 'has'} it`.replace(/ /g, x.who.length > 1 ? ' ' : '\u00a0');
const riskRow = (x, i) => { const gone = x.who.length === 1 && x.who[0] !== M.me() && M.isAway(M.idOf(x.who[0])); return `<li data-n="${esc(x.b.number)}" data-why="${x.why}"><span class="picture-no" aria-hidden="true">${i + 1}</span><span class="picture-what"><a class="picture-name" href="#bill/${esc(M.slug(x.b.number))}"><b>${esc(x.b.name)}</b>, <span class="nb">${esc(x.b.number)}</span></a><span class="picture-why">${esc(reason(x))} <b${x.who.length === 1 ? ' class="picture-one"' : ''}>${esc(names(x))}</b>${gone ? ', away' : ''}</span></span><span class="picture-do">${riskButton(x)}</span></li>`; };
/** One quiet line to what is at risk for the rest of the team. Under rows of one's own "more" says enough; where there are none, the title has said so and the line stands alone, without a heading over nothing */
const othersLine = (who, alone) => { const l = others(who), k = l.length, soon = l.length && l[0].until > M.now() && l[0].until - M.now() <= 1 ? `, ${k > 1 ? 'one ' : ''}in ${M.left(l[0].until).replace(' left', '')}` : ''; return k ? `<button type="button" class="picture-go picture-others" ${does('leaf', 'picture-list', `others|${who}`)}>${alone ? `${k} of the team’s ${C.ours(who).length ? 'other ' : ''}bills ${k === 1 ? 'is' : 'are'} at risk` : `${k} more of the team’s`}${soon}${line('next', 24)}</button>` : ''; };
const riskPart = (l, risk, who, words) => !risk.length && !words ? othersLine(who, true) : `<section class="picture-risk"><h2>${words || 'At risk'}</h2>${risk.length ? `<ol class="picture-rows">${risk.slice(0, ROWS).map(riskRow).join('')}</ol>${risk.length > ROWS ? door(`See all ${risk.length}`, 'risk', who, { risk: '1' }, risk.map(x => x.b), 'picture-go picture-more') : ''}${othersLine(who)}` : ''}</section>`;

// ---------- who has what ----------
const MARKS = 12;
function whoPart() {
  const me = M.me(), all = M.people().map(p => ({ p, l: C.withYou(p), away: M.isAway(M.idOf(p)) })), l = all.filter(x => x.l.length).sort((a, b) => (b.p === me) - (a.p === me) || b.l.length - a.l.length || a.p.localeCompare(b.p));
  const row = x => { const late = x.l.filter(K.isLate).length, due = C.today(x.p).length, much = C.tooMuch(x.p), say = much ? `<i>Too much today: </i>${due} due${late ? `, ${late} late` : ''}` : late ? `${late} late` : x.away ? 'Away' : '';
    return `<li><a href="${x.p === me ? '#next-up/all' : `#teammate/${esc((M.personOf(x.p)?.initials || x.p).toLowerCase())}`}" data-p="${esc(x.p)}"><b>${x.p === me ? 'You' : esc(x.p)}</b><span class="picture-jobs" aria-hidden="true">${APP.phone.matches && much ? '' : x.l.slice(0, MARKS).map(() => '<i></i>').join('')}</span><span class="picture-say${much ? ' much' : ''}">${say}</span><span class="picture-count">${x.l.length}</span></a></li>`; };
  return `<section class="picture-who" data-part="who"><h2>Who has what</h2>${l.length ? `<ul>${l.map(row).join('')}</ul>` : '<p class="moved-none">Nobody has anything due.</p>'}<div class="picture-foot"><button type="button" class="picture-go" ${does('page', 'picture/team')}>The team’s day${line('next', 24)}</button></div></section>`;
}
/** Yours: what is with you, in one line. Several bills of one hearing can be one job: then the line says on how many bills, so that it does not contradict the approvals beside it */
const minePart = () => { const mine = C.withYou(), n = mine.length, on = new Set(mine.flatMap(j => [j, ...(j.more || [])]).map(j => j.bill)).size, d = C.today(M.me()).length, late = C.withYou().filter(K.isLate).length; return `<section class="picture-who" data-part="with"><h2>With you</h2>${n ? `<a class="picture-mineline" href="#next-up/all"><b>${n}</b> <span>${on > n ? `${n === 1 ? 'job' : 'jobs'} on ${on} bills` : `${n === 1 ? 'thing' : 'things'} to do`}, ${d ? `${d} due today` : K.todosDue() ? '' : 'none due today'}${late ? `, ${late} late` : ''}</span>${line('next', 24)}</a>`.replace(', </span>', '</span>') : ''}${besides(n)}</section>`; };
/** ...and under it what Next Up has besides the jobs: what waits for a yes, a to-do that is due, a hearing of today, and only where none of these is there the chairs to ask later. It says "nothing to do" only when the whole list is empty */
const mineLine = (say, press) => `<button type="button" class="picture-mineline" ${does(...press)}><span>${esc(say)}</span>${line('next', 24)}</button>`;
function besides(n) {
  const x = K.besides(), all = ['to', '#next-up/all'], a = x.asks, by = l => M.date(l.reduce((t, y) => Math.min(t, y), Infinity)), due = K.todosDue();
  const now = [...x.wait.slice(0, 2).map(e => [`${e.title}${e.bill ? `, ${e.bill}` : ''}`, e.press || ['wy-x', e.id]]), ...(due ? [[due, all]] : []), ...(x.go ? [[`You go to a hearing ${M.when(x.go.at)}, ${M.roomSay(x.go)}`, ['leaf', 'hearing', x.go.id]]] : [])];
  const later = n ? [] : a.length ? [[a.length === 1 ? `${M.titleOf(a[0])} by ${by([M.due(a[0]).t])}` : `${a.length} chairs to ask, the first by ${by(a.map(j => M.due(j).t))}`, a.length === 1 ? ['leaf', 'bill', a[0].bill] : ['leaf', 'asks']]] : x.todo.length ? [[`${x.todo.length === 1 ? '1 to-do' : `${x.todo.length} to-dos, the first`} by ${by(x.todo.map(d => d.at))}`, all]] : [];
  if (now.length || later.length) return (n || now.length ? '' : '<p class="moved-none">Nothing is due now.</p>') + [...now, ...later].map(l => mineLine(...l)).join('');
  if (n) return ''; if (x.aside) return mineLine(`${x.aside.title}, ${String(x.aside.say).replace(/^[DT]/, y => y.toLowerCase())}`, x.aside.press);
  return APP.toSort || APP.toPublish?.() ? mineLine('Nothing is due now', all) : '<p class="moved-none">You have nothing to do now.</p>';
}

// ---------- how old the Capitol's data is ----------
// Everybody reads these numbers, so when the tracker has not read the Capitol for half a day the page says so above them (home-46). Practice stands still, so there it says nothing.
export const dataHours = () => { const l = DEMO ? [] : S.syncRuns || []; if (!l.length) return 0; const r = l.find(x => x.ok && x.finished_at); return r ? M.now() - M.toT(r.finished_at) : null; };      // null: runs, and none that worked
const OLD = 12, BROKEN = 36;
const stale = () => { const h = dataHours(); return h == null ? 'The tracker has not read the Capitol’s data for a while, so this may be old.' : h > OLD ? `The Capitol’s data is from ${M.when(M.now() - h)}. What has happened since is not in here.` : ''; };
APP.extra.push(() => { const h = dataHours(); return M.admin() && !DEMO && C.season().key !== 'between' && (h == null || h > BROKEN) ? [{ id: 'picture-data', title: 'The tracker has stopped reading the Capitol', say: h == null ? 'No reading has worked lately.' : `The last one that worked was ${M.when(M.now() - h)}. Until it reads again, hearings and moves are missing for everybody.`, until: M.now(), label: 'See the settings', press: ['page', 'setup'] }] : []; });

// ---------- the words of the season ----------
/** the line under the sentence: until when the bills need their hearing, and for how many nobody has asked or said they will. Each number opens its bills */
function deadlines(l, who) {
  const g = C.byGate(l).filter(x => x.t < Infinity), no = C.noAsk(l), b = (x, w) => door(w, `gate:${x.gate.id}`, who, { by: x.gate.id }, x.list, 'picture-door', `${few(x.list.length)} that must have a hearing by ${M.date(x.t)}`), day = t => esc(M.date(t));
  const first = g[0], say = !first ? (C.need(l).length ? '' : l.length && !l.every(fresh) ? (l.length === 1 ? 'It needs no hearing now.' : 'None of them needs a hearing now.') : '') : `${b(first, first.list.length)} must have a hearing by ${who === 'coalitions' ? day(first.t) : `<a class="picture-door" href="#ahead?who=${who}" aria-label="${esc(M.date(first.t))}: everything that must be done by then">${day(first.t)}</a>`} or ${first.list.length === 1 ? 'it stops' : 'they stop'}.`;
  return `${say}${no.length && !OWN.shown(who).includes('asks') ? ` ${door(no.length, 'noask', who, { hearing: 'noask' }, no, 'picture-door', `${few(no.length)} nobody has asked a hearing for yet`)} not asked for yet.` : ''}`;
}
const gateOf = key => key.startsWith('gate:') ? ['Need a hearing by the same day', who => (C.byGate(C.ours(who)).find(x => `gate:${x.gate.id}` === key) || { list: [] }).list] : null;
const listOf = key => gateOf(key) || lists[key];
// The same bills are not named twice: what stands under At risk already is left out here, unless there is nothing else.
function askPart(who, risk) {
  const l = C.noAsk(C.ours(who)).sort((a, b) => (M.askDay(a.number) ?? 9e6) - (M.askDay(b.number) ?? 9e6)), on = new Set(risk.slice(0, ROWS).map(x => x.b)), rest = l.filter(b => !on.has(b)), show = (rest.length ? rest : l).slice(0, ROWS);
  return `<section class="picture-part" data-part="asks"><h2>${l.length ? `${l.length} ${l.length === 1 ? 'hearing' : 'hearings'} to ask for` : OWN.nameOf('asks')}</h2>${show.length ? `<ul class="picture-li">${show.map(b => `<li data-n="${esc(b.number)}"><a href="#bill/${esc(M.slug(b.number))}"><b>${esc(b.name)}, <span class="nb">${esc(b.number)}</span></b><span>${esc(askRow(b).replace('. Ask by', ', by'))}</span></a></li>`).join('')}</ul>${door(l.length > show.length ? `See all ${l.length}` : 'Open the list', 'noask', who, { hearing: 'noask' }, l, 'picture-go picture-more')}` : '<p class="moved-none">Every bill that needs a hearing has been asked for.</p>'}</section>`;
}
/** The parts of this person's page in their order: on a laptop each on its side (picture_own.js), on a phone one under another, and so too where nothing would stand at the left */
function lay(who, main, risk) {
  const draw = { with: minePart, who: whoPart, asks: () => askPart(who, risk), moved: () => moved(APP.at.q, who), ...PARTS }, l = OWN.shown(who).filter(k => k !== 'risk').map(k => [k, draw[k](who)]);
  const side = r => l.filter(x => OWN.isRight(x[0]) === r).map(x => x[1]).join(''), left = main + side(false); if (!OWN.columns(!APP.phone.matches && !!left)) return main + l.map(x => x[1]).join('');
  return `<div class="picture-two"><div>${left}</div><div>${side(true)}</div></div>`;
}
// Somebody who leads and follows nothing: one plain line and the two ways on. Never the team's page in its place.
const NONE = 'You lead or follow no bills yet', ways = () => `<div class="picture-ways"><button type="button" class="btn second small" ${does('to', '#bills?who=all')}>Find bills to follow${line('next', 24)}</button><button type="button" class="btn second small" ${does('picture-who', 'all')}>See the whole team’s${line('next', 24)}</button></div>`;
/** { head, sub, body }: the page's own words for this part of the year */
function words(who) {
  const x = C.season(), our = who === 'all' ? 'our' : C.whose(who).toLowerCase(), l = C.ours(who), risk = C.atRisk(l), n = l.length, all = C.every(x.year, who), end = (key, q, list) => door(list.length, key, who, q, list, 'picture-door', `${few(list.length)}: ${key === 'law' ? 'became law' : key === 'stopped' ? 'stopped' : 'with the Governor'}`);
  const two = main => lay(who, main, risk);
  if (OWN.bare(who) && !risk.length && x.key !== 'between' && C.ours().length) return { head: all.length ? 'No bill of yours is moving right now' : NONE, sub: '', body: `${ways()}${two(othersLine(who, true))}` };
  if (x.key === 'session' || risk.length) return { head: n === 1 ? `${up(our)} one bill is ${risk.length ? '' : 'not '}at risk` : risk.length ? `${risk.length} of ${our} ${n} bills ${risk.length === 1 ? 'is' : 'are'} at risk` : n ? `None of ${our} ${n} bills is at risk` : 'There are no bills yet', sub: n ? deadlines(l, who) : '', body: n ? `${pictureOf(l, who, risk)}${two(riskPart(l, risk, who))}` : `${U.empty('Bills come here from the Capitol once the session has started.', 'See the bills', ['page', 'bills'])}${two('')}` };
  const law = C.law(all), gone = C.stopped(all), gov = C.governor(all), talk = C.talks(all), ended = `${end('law', { stage: 'law' }, law)} became law and ${end('stopped', { stage: 'stopped' }, gone)} stopped`;
  const list = (h, bills, say) => bills.length ? `<section class="picture-risk"><h2>${h}</h2><ul class="u-rows picture-bills">${bills.slice(0, ROWS).map(b => `<li data-n="${esc(b.number)}"><button type="button" ${does('page', 'bill', b.number)}><b>${esc(b.name)}, <span class="nb">${esc(b.number)}</span></b><span>${esc(say(b))}</span>${line('next', 24)}</button></li>`).join('')}</ul>${bills.length > ROWS ? door(`See all ${bills.length}`, h === 'In conference' ? 'talks' : 'governor', who, { stage: h === 'In conference' ? 'final' : 'governor' }, bills, 'picture-go picture-more') : ''}</section>` : '';
  if (x.key === 'talks') return { head: talk.length ? `${talk.length} of ${our} bills ${talk.length === 1 ? 'is' : 'are'} in conference` : `None of ${our} bills is in conference`, sub: `${x.by ? `House and Senate must agree on one version of each by ${esc(M.date(x.by))}. ` : ''}${gov.length ? `${end('governor', { stage: 'governor' }, gov)} went to the Governor, ` : ''}${ended}.`, body: two(list('In conference', talk, b => b.leads.length ? `Led by ${together(b.leads)}` : 'No lead')) };
  if (x.key === 'governor') return { head: gov.length ? `${gov.length} of ${our} bills ${gov.length === 1 ? 'waits' : 'wait'} for the Governor` : `None of ${our} bills waits for the Governor`, sub: `By about ${esc(M.date(x.list))} the Governor names the bills that may be vetoed, and by about ${esc(M.date(x.veto))} each is signed, vetoed or becomes law without a signature. ${up(ended)}.`, body: two(list('With the Governor', gov, b => b.leads.length ? `Led by ${together(b.leads)}` : 'No lead')) };
  const ready1 = ready(who); return { head: M.overSays(), sub: all.length ? `In the ${x.year} session ${ended}${gov.length ? `, and ${end('governor', { stage: 'governor' }, gov)} went to the Governor` : ''}.` : who === 'me' ? `${NONE}.` : '', body: (OWN.bare(who) ? ways() : '') + two(ready1 ? `<section class="picture-risk"><h2>Getting ready</h2>${ready1}</section>` : '') };
}

// ---------- the page ----------
// #picture opens with one's own; #picture?who=all says whose, for a link; #picture/yours is always your own.
const whose = who => `<div class="picture-side">${W.always('picture', who)}<div class="li-who picture-whose" role="group" aria-label="Whose bills">${OWN.offers().map(k => `<button type="button" ${does('picture-who', k)} aria-pressed="${k === who}">${OWN.WHOSE[k]}</button>`).join('')}</div></div>`;
const draw = () => {
  const who = OWN.view(), w = words(who), old = stale(), small = APP.phone.matches;
  return `<div class="picture u-wide">${old ? `<p class="picture-old" role="status">${esc(old)}</p>` : ''}<div class="picture-top"><h1 class="d">${esc(w.head)}</h1>${whose(who)}</div><div class="picture-line">${w.sub ? `<p class="picture-sub">${w.sub}</p>` : ''}${small ? '' : OWN.change()}</div>${w.body}${small ? `<div class="picture-end">${OWN.change()}</div>` : ''}</div>`;
};
APP.page('picture', { of: 'picture', name: () => 'Big Picture', draw });
APP.page('picture/yours', { of: 'picture', name: () => 'Your bills', draw });
// The width of the window decides between marks and blocks, and between two columns and one.
APP.phone.addEventListener('change', () => { if (/^picture(\/yours)?$/.test(APP.at.v)) APP.redraw(); });
U.panel('picture-list', a => { const arg = String(a || ''), i = arg.lastIndexOf('|'), key = arg.slice(0, i), who = arg.slice(i + 1), x = listOf(key); if (!x) return { title: 'This list is not here', html: '' }; const ask = key === 'noask', l = x[1](who), why = new Map(key === 'others' ? others(who).map(y => [y.b, `${reason(y)} ${names(y)}`]) : []), tell = why.size ? b => why.get(b) : null, by = b => M.askDay(b.number) ?? 9e6; if (ask) l.sort((a, b) => by(a) - by(b)); return { title: x[0], sub: key === 'others' ? `${few(l.length)} of the team’s` : `${few(l.length)}, ${who === 'me' ? 'yours' : who === 'coalitions' ? C.whose(who).toLowerCase() : 'everyone’s'}`, html: l.length ? `<ul class="u-rows moved-list">${l.map((b, k) => billRow(b, k, l, ask, tell)).join('')}</ul>` : '<p>None now.</p>' }; });
