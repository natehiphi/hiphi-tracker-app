// Next Up 2: Big Picture (R-451, SHAPE.md), for everyone or for your bills: how many are at risk, the picture of all of them, what is at risk with one press for each, who has what, and what moved.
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
const { esc, does, line } = K, ROWS = 8, STRIP = 100, few = (n, w = 'bill') => `${n} ${w}${n === 1 ? '' : 's'}`, up = s => s[0].toUpperCase() + s.slice(1);

// ---------- a number and the list behind it ----------
// The list is a page of Bills wherever that page can show exactly these bills. Where it has no such filter, or would show others, they stand in a panel.
const lists = { noask: ['Need a hearing, not asked for yet', who => C.noAsk(C.ours(who))], talks: ['In conference', who => C.talks(C.every(C.season().year, who))], governor: ['With the Governor', who => C.governor(C.every(C.season().year, who))], law: ['Became law', who => C.law(C.every(C.season().year, who))], stopped: ['Stopped', who => C.stopped(C.every(C.season().year, who))], rest: ['Need no hearing now', who => C.rest(C.ours(who))], risk: ['At risk', who => C.atRisk(C.ours(who)).map(x => x.b)] };
const same = (q, l) => { try { const r = LIST.rows('bills', q); if (r.length !== l.length) return false; const on = new Set(l.map(b => b.number)); return r.every(b => on.has(b.number)); } catch { return false; } };
const press = (key, who, q, l) => q && same({ who, ...q }, l) ? `href="#bills?${esc(new URLSearchParams({ who, ...q }))}"` : null;
/** door(html, key, who, q, l): the number with its words, as a link to its list. ear: what it is called where a bare number says nothing, in a list of links read out */
const door = (html, key, who, q, l, cls = 'picture-door', ear = '') => { const h = press(key, who, q, l), a = ear ? ` aria-label="${esc(ear)}"` : ''; return h ? `<a class="${cls}"${a} ${h}>${html}</a>` : `<button type="button" class="${cls}"${a} ${does('leaf', 'picture-list', `${key}|${who}`)}>${html}</button>`; };
const place = b => up(M.place(b)), askRow = b => { const t = M.askDay(b.number), w = M.askers(b); return `${w.length ? w.map(p => p === M.me() ? 'You' : p).join(', ') : 'No lead'}${t == null ? '' : M.dayOf(t) < 0 ? `. The day to ask was ${M.date(t)}` : `. Ask by ${M.dayOf(t) < 2 ? lastDay(t) : M.date(t)}`}`; }, billRow = (b, i, l, ask) => `<li data-n="${esc(b.number)}"><button type="button" ${does('page', 'bill', b.number)}><b>${esc(b.name)}, <span class="nb">${esc(b.number)}</span></b><span>${esc(ask ? askRow(b) : [place(b), b.stage === 'law' && C.act(b) ? `Act ${C.act(b)}` : ''].filter(Boolean).join('. '))}</span>${line('next', 24)}</button></li>`;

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
const riskRow = (x, i) => { const gone = x.who.length === 1 && x.who[0] !== M.me() && M.isAway(M.idOf(x.who[0])); return `<li data-n="${esc(x.b.number)}" data-why="${x.why}"><span class="picture-no" aria-hidden="true">${i + 1}</span><span class="picture-what"><a class="picture-name" href="#bill/${esc(M.slug(x.b.number))}"><b>${esc(x.b.name)}</b>, <span class="nb">${esc(x.b.number)}</span></a><span class="picture-why">${esc(reason(x))} <b>${esc(names(x))}</b>${gone ? ', away' : ''}</span></span><span class="picture-do">${riskButton(x)}</span></li>`; };
// None of one's own: the title says so already. A heading over nothing would be a hole, so there is the way to the team's instead.
const othersRisk = who => { const k = who === 'me' ? C.atRisk(C.ours()).length : 0; return k ? U.empty(`${k} of the team’s other bills ${k === 1 ? 'is' : 'are'} at risk.`, 'See them', ['to', '#picture']) : ''; };
const riskPart = (l, risk, who, words) => !risk.length && !words ? othersRisk(who) : `<section class="picture-risk"><h2>${words || 'At risk'}</h2>${risk.length ? `<ol class="picture-rows">${risk.slice(0, ROWS).map(riskRow).join('')}</ol>${risk.length > ROWS ? door(`See all ${risk.length}`, 'risk', who, { risk: '1' }, risk.map(x => x.b), 'picture-go picture-more') : ''}` : ''}</section>`;

// ---------- who has what ----------
const MARKS = 12;
function whoPart() {
  const me = M.me(), all = M.people().map(p => ({ p, l: C.withYou(p), away: M.isAway(M.idOf(p)) })), l = all.filter(x => x.l.length).sort((a, b) => (b.p === me) - (a.p === me) || b.l.length - a.l.length || a.p.localeCompare(b.p));
  const row = x => { const late = x.l.filter(K.isLate).length, due = C.today(x.p).length, much = C.tooMuch(x.p), say = much ? `<i>Too much today: </i>${due} due${late ? `, ${late} late` : ''}` : late ? `${late} late` : x.away ? 'Away' : '';
    return `<li><a href="${x.p === me ? '#next-up/all' : `#teammate/${esc((M.personOf(x.p)?.initials || x.p).toLowerCase())}`}" data-p="${esc(x.p)}"><b>${x.p === me ? 'You' : esc(x.p)}</b><span class="picture-jobs" aria-hidden="true">${APP.phone.matches && much ? '' : x.l.slice(0, MARKS).map(() => '<i></i>').join('')}</span><span class="picture-say${much ? ' much' : ''}">${say}</span><span class="picture-count">${x.l.length}</span></a></li>`; };
  return `<section class="picture-who"><h2>Who has what</h2>${l.length ? `<ul>${l.map(row).join('')}</ul>` : '<p class="moved-none">Nobody has anything due.</p>'}<div class="picture-foot"><button type="button" class="picture-go" ${does('page', 'picture/team')}>The team’s day${line('next', 24)}</button></div></section>`;
}
/** Yours: what is with you, in one line */
const minePart = () => { const n = C.withYou().length, d = C.today(M.me()).length, late = C.withYou().filter(K.isLate).length; return `<section class="picture-who"><h2>With you</h2>${n ? `<a class="picture-mineline" href="#next-up/all"><b>${n}</b> <span>${n === 1 ? 'thing' : 'things'} to do, ${d ? `${d} due today` : 'none due today'}${late ? `, ${late} late` : ''}</span>${line('next', 24)}</a>` : (x => x ? `<button type="button" class="picture-mineline" ${does(...x.press)}><span>${esc(x.title)}, ${esc(x.say.replace(/^[DT]/, y => y.toLowerCase()))}</span>${line('next', 24)}</button>` : '<p class="moved-none">You have nothing to do now.</p>')((APP.extra || []).flatMap(f => f()).find(x => x.aside))}</section>`; };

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
  const first = g[0], next = g[1], say = !first ? (C.need(l).length ? '' : l.length && !l.every(fresh) ? 'None of them needs a hearing now.' : '') : `${b(first, first.list.length)} must have a hearing by <a class="picture-door" href="#ahead" aria-label="${esc(M.date(first.t))}: everything that must be done by then">${day(first.t)}</a> or ${first.list.length === 1 ? 'it stops' : 'they stop'}${next ? `, ${b(next, next.list.length)} more by ${day(next.t)}` : ''}${g[2] ? `, ${b(g[2], g[2].list.length)} by ${day(g[2].t)}` : ''}${g[3] ? ` and ${g.slice(3).reduce((s, x) => s + x.list.length, 0)} later` : ''}.`;
  return `${say}${no.length ? ` ${door(no.length, 'noask', who, { hearing: 'noask' }, no, 'picture-door', `${few(no.length)} nobody has asked a hearing for yet`)} not asked for yet.` : ''}`;
}
const gateOf = key => key.startsWith('gate:') ? ['Need a hearing by the same day', who => (C.byGate(C.ours(who)).find(x => `gate:${x.gate.id}` === key) || { list: [] }).list] : null;
const listOf = key => gateOf(key) || lists[key];
/** { head, sub, body }: the page's own words for this part of the year */
function words(who) {
  const x = C.season(), our = who === 'me' ? 'your' : 'our', l = C.ours(who), risk = C.atRisk(l), n = l.length, all = C.every(x.year, who), end = (key, q, list) => door(list.length, key, who, q, list, 'picture-door', `${few(list.length)}: ${key === 'law' ? 'became law' : key === 'stopped' ? 'stopped' : 'with the Governor'}`);
  const two = main => `<div class="picture-two"><div>${main}</div><div>${who === 'me' ? minePart() : whoPart()}${moved(APP.at.q, who)}</div></div>`;
  if (x.key === 'session' || risk.length) return { head: risk.length ? `${risk.length} of ${our} ${n} ${risk.length === 1 ? 'bill is' : 'bills are'} at risk`.replace(/ of (our|your) (\d+) bill is/, ' of $1 $2 bills is') : n ? `None of ${our} ${n} bills is at risk` : who === 'me' ? 'You have no bills yet' : 'There are no bills yet', sub: n ? deadlines(l, who) : '', body: n ? `${pictureOf(l, who, risk)}${two(riskPart(l, risk, who))}` : `${U.empty(who === 'me' ? 'A bill is yours when you lead it, follow it, or have work on it.' : 'Bills come here from the Capitol once the session has started.', 'See the bills', ['page', 'bills'])}${two('')}` };
  const law = C.law(all), gone = C.stopped(all), gov = C.governor(all), talk = C.talks(all), ended = `${end('law', { stage: 'law' }, law)} became law and ${end('stopped', { stage: 'stopped' }, gone)} stopped`;
  const list = (h, bills, say) => bills.length ? `<section class="picture-risk"><h2>${h}</h2><ul class="u-rows picture-bills">${bills.slice(0, ROWS).map(b => `<li data-n="${esc(b.number)}"><button type="button" ${does('page', 'bill', b.number)}><b>${esc(b.name)}, <span class="nb">${esc(b.number)}</span></b><span>${esc(say(b))}</span>${line('next', 24)}</button></li>`).join('')}</ul>${bills.length > ROWS ? door(`See all ${bills.length}`, h === 'In conference' ? 'talks' : 'governor', who, { stage: h === 'In conference' ? 'final' : 'governor' }, bills, 'picture-go picture-more') : ''}</section>` : '';
  if (x.key === 'talks') return { head: talk.length ? `${talk.length} of ${our} bills ${talk.length === 1 ? 'is' : 'are'} in conference` : `None of ${our} bills is in conference`, sub: `${x.by ? `House and Senate must agree on one version of each by ${esc(M.date(x.by))}. ` : ''}${gov.length ? `${end('governor', { stage: 'governor' }, gov)} went to the Governor, ` : ''}${ended}.`, body: two(list('In conference', talk, b => b.leads.length ? `Led by ${together(b.leads)}` : 'No lead')) };
  if (x.key === 'governor') return { head: `${gov.length} of ${our} bills ${gov.length === 1 ? 'waits' : 'wait'} for the Governor`, sub: `By about ${esc(M.date(x.list))} the Governor names the bills that may be vetoed, and by about ${esc(M.date(x.veto))} each is signed, vetoed or becomes law without a signature. ${up(ended)}.`, body: two(list('With the Governor', gov, b => b.leads.length ? `Led by ${together(b.leads)}` : 'No lead')) };
  const ready1 = ready(who); return { head: M.overSays(), sub: all.length ? `In the ${x.year} session ${ended}${gov.length ? `, and ${end('governor', { stage: 'governor' }, gov)} went to the Governor` : ''}.` : '', body: two(ready1 ? `<section class="picture-risk"><h2>Getting ready</h2>${ready1}</section>` : '') };
}

// ---------- the page ----------
const whose = who => `<div class="li-who picture-whose" role="group" aria-label="Whose bills">${[['me', 'Yours'], ['all', 'Everyone']].map(([k, w]) => `<button type="button" ${does('picture-who', k)} aria-pressed="${k === who}">${w}</button>`).join('')}</div>`;
APP.verbs['picture-who'] = k => { const s = APP.at.q.since; APP.to(`#picture${k === 'me' ? '/yours' : ''}${s ? `?since=${encodeURIComponent(s)}` : ''}`); APP.say($h()); };
const $h = () => document.querySelector('main>.view:not([hidden]) h1')?.textContent || '';      // the numbers have changed with the choice: said once, for whoever does not see it
const draw = who => () => { const w = words(who), old = stale(); return `<div class="picture u-wide">${old ? `<p class="picture-old" role="status">${esc(old)}</p>` : ''}<div class="picture-top"><h1 class="d">${esc(w.head)}</h1>${whose(who)}</div>${w.sub ? `<p class="picture-sub">${w.sub}</p>` : ''}${w.body}</div>`; };
APP.page('picture', { of: 'picture', name: () => 'Big Picture', draw: draw('all') });
APP.page('picture/yours', { of: 'picture', name: () => 'Your bills', draw: draw('me') });
// The width of the window decides between marks and blocks.
APP.phone.addEventListener('change', () => { if (APP.at.v === 'picture') APP.redraw(); });
U.panel('picture-list', a => { const arg = String(a || ''), i = arg.lastIndexOf('|'), key = arg.slice(0, i), who = arg.slice(i + 1), x = listOf(key); if (!x) return { title: 'This list is not here', html: '' }; const ask = key === 'noask', l = x[1](who), by = b => M.askDay(b.number) ?? 9e6; if (ask) l.sort((a, b) => by(a) - by(b)); return { title: x[0], sub: `${few(l.length)}, ${who === 'me' ? 'yours' : 'everyone’s'}`, html: l.length ? `<ul class="u-rows moved-list">${l.map((b, k) => billRow(b, k, l, ask)).join('')}</ul>` : '<p>None now.</p>' }; });
