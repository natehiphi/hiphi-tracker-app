// Next Up 2: what moved since a day (R-451, SHAPE.md), for the whole team or for your bills: by kind, each kind a list, and all of it with a search. Only what the Capitol's lines and
// the hearings say; nothing is explained. Since when: the working day before this one, your last visit, seven days, or any day of the last sixty. The numbers are count.js's.
import * as M from './m.js';
import * as C from './count.js';
import * as U from './ui.js';
import { ymd, dayT } from './time.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { lastVisit, own } from './since.js';
const { esc, does, line } = K, LONG = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };

// ---------- since when ----------
// The choice stands in the address (#picture?since=week), so that Back and a link show the same: day (left out), visit, week, or a date.
const aDay = s => /^\d{4}-\d\d-\d\d$/.test(s || '');
/** when(q): { key, t, say }: the choice in an address's q, the moment it means, and its words: "Friday", "yesterday", "your last visit" */
export function when(q) {
  const k = q?.since || 'day', v = k === 'visit' ? lastVisit() : null; if (k === 'visit' && v != null) return { key: 'visit', t: v, say: 'your last visit' };
  if (k === 'week') return { key: 'week', t: (M.dayOf(M.now()) - 7) * 24, say: M.date(-7 * 24) };
  if (aDay(k)) { const t = Math.max(dayT(k, 0), -C.FAR * 24); if (t < M.now()) return { key: 'date', t, say: M.dayOf(t) === 0 ? 'this morning' : M.date(t) }; }
  const t = C.lastDay(); return { key: 'day', t, say: M.dayOf(t) === -1 ? 'yesterday' : LONG[M.date(t).slice(0, 3)] };
}
/** the same moment, exactly: said once, on the list itself */
const exact = w => w.key === 'day' || w.key === 'visit' ? M.when(w.t) : `the start of ${M.date(w.t)}`;

// ---------- what moved ----------
// Everybody's: our bills and the ones that stopped or became law meanwhile. Yours are always a part of them, so a bill we only monitor is in neither. What concerns only you comes on top, from since.js:
// another room, testimony somebody else has now.
const some = who => who && who !== 'all' ? C.every(M.state().year, who) : undefined;
const KINDS = [
  ['posted', n => n === 1 ? 'got a hearing' : 'hearings posted', 'Hearings posted'], ['off', n => n === 1 ? 'had its hearing called off' : 'hearings called off', 'Hearings called off'], ['mine', n => n === 1 ? 'has news for you' : 'things that concern you', 'What concerns you'],
  ['through', n => n === 1 ? 'got through its committee' : 'got through a committee', 'Got through a committee'], ['floor', () => 'passed the full House or Senate', 'Passed the full House or Senate'], ['referred', () => 'sent to other committees', 'Sent to other committees'],
  ['hold', n => n === 1 ? 'was put on hold' : 'were put on hold', 'Put on hold'], ['stopped', () => 'stopped', 'Stopped'], ['governor', () => 'went to the Governor', 'Went to the Governor'], ['veto', n => n === 1 ? 'was vetoed' : 'were vetoed', 'Vetoed'], ['law', () => 'became law', 'Became law'], ['answer', n => n === 1 ? 'has an answer from its chair' : 'have an answer from a chair', 'Answers from chairs']];
const kindOf = k => /^floor/.test(k) ? 'floor' : k;
/** all(t, who) -> { groups: [{ key, say(n), title, list: [{ b, at, kind, head, what }] }], list, from, state }: each kind with its bills, a bill once in each kind */
export function all(t, who) {
  const l = some(who), m = C.moved(t, l), set = l && l.filter(b => b.stage !== 'stopped' && b.stage !== 'law');
  const got = C.posted(t, set).map(b => { const h = M.hearingsOf(b.number)[0]; return { b, at: h.at, kind: 'posted', head: h.was ? 'Hearing moved' : 'Hearing posted', what: `${M.when(h.at)}, ${M.roomSay(h)}. ${M.stopName(h.by)}` }; });
  const list = [...got, ...C.calledOff(t, set), ...(who === 'me' ? own() : []), ...m.list.filter(e => !/^(back|asked)$/.test(e.kind))], seen = new Set();
  const groups = KINDS.map(([key, say, title]) => ({ key, say, title, list: list.filter(e => kindOf(e.kind) === key && !seen.has(`${key}|${e.b.number}|${key === 'mine' ? e.head : ''}`) && seen.add(`${key}|${e.b.number}|${key === 'mine' ? e.head : ''}`)) })).filter(g => g.list.length);
  return { groups, list: groups.flatMap(g => g.list), from: m.from, state: m.state };
}

// ---------- on Big Picture ----------
const LINES = 5, two = (a, b) => [a, b].join('|');
/** the menu that is the heading: "Moved since Friday" */
const heading = (w, who) => U.menu('moved-since', `Moved since ${w.say}`, () => { const d = when({}), v = lastVisit(), here = k => w.key === k ? 'shown' : ''; return [{ say: `Since ${d.say}`, now: here('day'), press: ['moved-since', ''] }, v != null && { say: 'Since your last visit', now: here('visit') || M.when(v), press: ['moved-since', 'visit'] }, { say: 'The last 7 days', now: here('week'), press: ['moved-since', 'week'] }, { say: 'Since another day', now: w.key === 'date' ? w.say : '', press: ['leaf', 'moved-day', ''] }, { say: 'What made it past each deadline', press: ['leaf', 'moved-past', who] }]; });
/** section(q, who): one line for each kind, the number in front; a kind with one bill names it */
export function section(q, who) {
  const w = when(q), x = all(w.t, who), n = x.list.length, show = x.groups.length > LINES + 1 ? x.groups.slice(0, LINES) : x.groups, arg = k => two(two(k, who), q?.since || '');
  const row = g => { const one = g.list.length === 1 && g.key !== 'mine' ? g.list[0].b : null; return `<li><button type="button" class="moved-row" data-kind="${g.key}" ${one ? does('page', 'bill', one.number) : does('leaf', 'moved', arg(g.key))}>${one ? `<b class="nb">${esc(one.number)}</b>` : `<b>${g.list.length}</b>`} <span>${esc(g.say(g.list.length))}</span></button></li>`; };
  return `<div class="moved" data-part="moved"><div class="moved-head"><h2>${heading(w, who)}</h2>${`<button type="button" class="picture-go" ${does('leaf', 'update', '')}>Write an update${line('next', 24)}</button>`}</div>${n ? `<ul class="moved-rows">${show.map(row).join('')}</ul>` : ''}${x.state === 'wait' ? '<p class="moved-none" role="status">Reading what the Capitol did.</p>' : x.state === 'fail' ? '<p class="moved-none">Some of what the Capitol did could not be read just now.</p>' : !n ? `<p class="moved-none">Nothing has moved since ${esc(w.say)}.</p>` : ''}${x.groups.length > 1 || n > 1 ? `<button type="button" class="picture-go moved-all" ${does('leaf', 'moved', arg('all'))}>All that moved${line('next', 24)}</button>` : ''}</div>`;
}
APP.verbs['moved-since'] = k => APP.set({ q: { ...APP.at.q, since: k } });

// ---------- the lists ----------
const row = e => `<li data-n="${esc(e.b.number)}"><button type="button" ${does('page', 'bill', e.b.number)}><b>${esc(e.b.name)}, <span class="nb">${esc(e.b.number)}</span></b><span>${/^(posted|off|mine)$/.test(e.kind) ? '' : `<span class="nb">${esc(up(M.day(e.at)))}</span>. `}${esc([e.kind === 'posted' ? (e.head === 'Hearing moved' ? 'Moved to' : '') : `${e.head}${e.what ? '.' : ''}`, e.what].filter(Boolean).join(' '))}</span>${line('next', 24)}</button></li>`, up = s => s[0].toUpperCase() + s.slice(1);
/** rowsOf(list): what moved, as rows that open the bill's page */
export const rowsOf = l => `<ul class="u-rows moved-list">${l.map(row).join('')}</ul>`;
const plain = s => M.slug(s || ''), hits = (e, words) => { const t = `-${plain(`${e.b.name} ${e.b.about} ${e.b.number} ${e.b.number.replace(' ', '')} ${e.head} ${e.what} ${e.b.issues.map(i => i.name).join(' ')}`)}`; return words.every(w => t.includes(`-${w}`)); };
const key = 'moved:words';
U.panel('moved', arg => {
  const [k, who = 'all', since = ''] = String(arg || 'all').split('|'), w = when({ since }), x = all(w.t, who), g = x.groups.find(y => y.key === k), sub = `${C.whose(who)} bills, since ${exact(w)}`, fail = x.state === 'fail' ? '<p class="u-note">Some of what the Capitol did could not be read just now.</p>' : x.state === 'wait' ? '<p class="u-note" role="status">Reading what the Capitol did.</p>' : '';
  if (k !== 'all') return g ? { title: g.list.length === 1 && g.key !== 'mine' ? `1 bill ${g.say(1)}` : /^\D*(hearings|things)/.test(g.say(2)) ? `${g.list.length} ${g.say(g.list.length)}` : `${g.list.length} bills ${g.say(g.list.length)}`.replace('bills sent', 'bills were sent'), sub, html: fail + rowsOf(g.list) } : { title: 'Nothing here any more', sub, html: fail };
  // With one's own (More opens it so; Nate, 1 Jan 2027) the team's is one press further, and Back returns.
  const typed = K.drafts[key] || '', team = who === 'all' ? 0 : all(w.t, 'all').list.length, none = who === 'me' && !C.every(M.state().year, 'me').length, see = team ? `<button type="button" class="picture-go moved-team" ${does('leaf', 'moved', two('all|all', since))}>See everyone’s ${team}${line('next', 24)}</button>` : '';
  return { title: 'All that moved', sub: none ? '' : sub, html: none ? `<p>You lead or follow no bills yet.</p>${see}` : `${fail}${see}<label class="moved-find"><span class="u-label">Search in it</span><input type="search" autocomplete="off" data-moved="${esc(arg)}" value="${esc(typed)}" placeholder="A bill, a subject or a committee"></label><div class="moved-found">${found(x, typed)}</div>` };
});
function found(x, typed) {
  const words = plain(typed).split('-').filter(Boolean), l = x.groups.map(g => ({ ...g, list: g.list.filter(e => hits(e, words)) })).filter(g => g.list.length);
  return l.length ? l.map(g => `<h2>${esc(g.title)} <em>${g.list.length}</em></h2>${rowsOf(g.list)}`).join('') : `<p class="moved-none" role="status">${x.list.length ? `Nothing that moved has “${esc(typed.trim())}” in it.` : 'Nothing has moved since then.'}</p>`;
}
document.addEventListener('input', ev => { if (!ev.target.matches?.('[data-moved]')) return; K.drafts[key] = ev.target.value; const [, who, since] = ev.target.dataset.moved.split('|'); ev.target.closest('.leaf-body').querySelector('.moved-found').innerHTML = found(all(when({ since }).t, who), ev.target.value); });
const open = APP.leaf; APP.leaf = (id, arg) => { if (id === 'moved') K.drafts[key] = ''; return open(id, arg); };

// Any day of the last sixty. A date typed by hand that is out of reach is brought back to the nearest one there is.
U.panel('moved-day', () => ({ title: 'Since which day?', html: `<form class="u-form" data-movedday><div class="u-field"><label class="u-label" for="moved-date">Day</label><input id="moved-date" type="date" required min="${ymd(-C.FAR * 24)}" max="${ymd(M.now())}" value="${aDay(APP.at.q.since) ? esc(APP.at.q.since) : ymd(C.lastDay())}"><p class="u-note">Up to ${C.FAR} days back.</p></div><button type="submit" class="btn main u-send"><span>Show what moved</span>${line('next', 28)}</button></form>` }));
document.addEventListener('submit', ev => { if (!ev.target.matches?.('[data-movedday]')) return; ev.preventDefault(); const v = ev.target.querySelector('input').value; if (aDay(v)) APP.to(`#${APP.at.v}?${new URLSearchParams({ ...APP.at.q, since: v })}`); });      // whose bills stays as it was

// Which bills got past each deadline that has gone, and which it stopped: what the old page of deadlines showed (R-451).
U.panel('moved-past', who => {
  const x = C.season(), l = C.past(x.year, who), few = n => `${n} ${n === 1 ? 'bill' : 'bills'}`, bills = (say, m) => m.length ? `<details class="moved-fold"><summary><b>${few(m.length)}</b> ${say}${line('down', 24)}</summary><ul class="u-rows moved-list">${m.map(b => `<li data-n="${esc(b.number)}"><button type="button" ${does('page', 'bill', b.number)}><b>${esc(b.name)}, <span class="nb">${esc(b.number)}</span></b><span>${esc(up(M.place(b)))}</span>${line('next', 24)}</button></li>`).join('')}</ul></details>` : '';
  return { title: 'What made it past each deadline', sub: `${C.whose(who)} bills`, html: l.length ? l.map(p => `<section class="moved-gate" data-gate="${esc(p.gate.id)}"><h2>${esc(M.date(p.t))} <em>${esc(p.gate.name)}</em></h2><p class="u-note">By then ${esc(p.gate.rule)}.</p>${bills('made it', p.made)}${bills('stopped there', p.fell)}</section>`).join('') : '<p>No deadline of this session has gone yet.</p>' };
});
