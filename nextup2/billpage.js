// A bill's page (R-451): its name, one sentence that says where it stands, what can be changed about it, the job when there is one, its way through the session, and five lines that already say their answer:
// Testimony (billtestimony.js), Talking points, Messages (billmessages.js), Who decides next (decides.js), History and facts (facts.js). The buttons under the name are in billmenu.js, the six stops in path.js.
import * as M from './m.js';
import * as A from './act.js';
import * as AWAY from './awayui.js';
import * as F from './fetched.js';
import * as L from './links.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { key } from './keys.js';
import { LIST } from './list.js';
import { page as lines, back } from './lines.js';
import { can } from './can.js';
import { pathFull, pathBar } from './path.js';
import * as MENU from './billmenu.js';
import * as TEST from './billtestimony.js';
import * as TALK from './billmessages.js';
import * as VOTE from './decides.js';
import * as FACTS from './facts.js';

const { esc, does, line, nb } = K, cm = c => M.committee(c), dated = t => esc(t).replace(/\b\w{3} \d+ \w+/g, x => nb(x));

// ---------- the sentence ----------
const sits = codes => { const l = codes.map(c => cm(c)); return `${esc(l[0]?.chamber || '')} ${l.map((c, i) => `<button type="button" class="billpage-link1" ${does('page', 'committee', codes[i])}>${esc(c.name)}</button>`).join(' with ')}`.trim(); };
const goes = (h, plain) => { const l = M.goers(h), say = M.goSay(h) || M.nobodyYet(); return `${say ? ` ${esc(say)}.` : ''}${plain || M.goUnread() || l.includes('You') ? '' : ` <button type="button" class="billpage-link1" data-key="going" ${does('billpage-going', h.id)}>I’m going</button>`}`; };
const dot = s => /[.!?]$/.test(s) ? s : `${s}.`;
const since = t => M.dayOf(t) >= -1 ? M.day(t) : `on ${M.date(t)}`;
// A chair was asked and has not answered: that is what one waits for, so it stands here and not only inside Who decides next.
const waits = (n, b, plain) => { const k = b.ask, open = k?.asked && !b.promised && !b.refused && !M.chairsOf(b).some(id => M.told(M.wordOf(b, id))); return !open ? '' : ` ${esc(k.by === M.me() ? 'You' : k.by || 'Somebody')} asked ${nb(esc(since(k.at)))}, no answer yet.${plain ? '' : ` <button type="button" class="billpage-link1" ${does('answer', n)}>Write down their answer</button>`}`; };
/** where it stands, in one or two sentences. plain: without the committees as links, for the panel beside a list */
export function sayOf(n, plain) {
  const b = M.bill(n), h = M.hearingsOf(n)[0], a = M.answer(n), still = M.stillSays(b), of = codes => plain ? esc(M.stopName(codes)) : sits(codes);
  if (b.unknown) return 'The practice copy does not hold where it stands.'; if (b.stage === 'law') return 'It is law.';
  if (b.stage === 'stopped') return `${b.year < M.state().year ? `It stopped in ${b.year}.` : 'It stopped this year.'}${b.why ? ` ${dated(dot(b.why))}` : ''}`;
  const w = M.moveOf(n), asking = w.job && M.asking(w.job), mon = b.position === 'm' ? ` ${esc(K.ONLY)}` : '';
  // The day opens the hearing, and who goes stands behind it, with the way to say "I'm going".
  if (h) return `${of(h.by)} ${h.decision ? 'decides on' : 'hears'} it ${(t => plain ? `<b>${t}</b>` : `<button type="button" class="billpage-link1 billpage-when" ${does('page', 'hearing', h.id)}><b>${t}</b></button>`)(`${nb(esc(M.dayOf(h.at) < 2 ? M.day(h.at) : `on ${M.date(h.at)}`))} at ${nb(M.time(h.at))}`)}, ${nb(esc(M.roomSay(h)))}.${mon ? '' : goes(h, plain)}${a.moved ? ` ${dated(dot(a.moved))}` : ''}${F.putOff(n, h) ? ` ${F.PUT_OFF}.` : ''}${mon}`;
  if (still) return `${b.stage === 'final' ? 'It passed the House and the Senate, which have to agree on one version. ' : b.stage === 'floor' ? `It waits for the vote of the full ${b.chamber}. ` : ''}${dated(dot(still))}${mon}`;
  const need = asking || !b.position && b.position !== 0 ? '' : K.needs(n), then = need ? ` ${dated(dot(need))}` : '';
  if (b.stage === 'governor') return `It is on the Governor’s desk.${mon}`; if (b.stage === 'final') return `It passed both chambers. The House and the Senate are agreeing on one version.${then}${mon}`;
  if (b.stage === 'floor') return `It waits for the vote of the full ${b.chamber}.${then}${mon}`;
  const lost = M.lost(n) ? ` ${dated(dot(M.lostSays(n)))}` : ''; if (!b.at.length) return `No committee has it yet.${a.promised ? ` ${dated(dot(a.promised))}` : ''}${lost}${then}${mon}`;
  return `${a.promised ? `${of(b.at)} ${dated(dot(a.promised.replace(/^(Hearing|Vote) promised/, (x, w) => `promised a ${w.toLowerCase()}`)))}` : b.heard ? `${of(b.at)} heard it ${M.dayOf(b.heard.at) < -1 ? 'on ' : ''}${nb(esc(M.day(b.heard.at)))} and has not voted.` : `${of(b.at)} has not set a hearing.`}${lost}${then}${asking || mon ? '' : `${a.refused ? ` ${dated(dot(a.refused))}` : ''}${waits(n, b, plain)}`}${mon}`;
}

// ---------- the job ----------
const field = (tone, label, title, html) => `<section class="billpage-job bp-move ${tone}" aria-label="${label}"><h2 class="d">${title}</h2>${html}</section>`;
const whoLeads = n => `<div class="billpage-acts bp-do"><button type="button" class="btn main" ${does('leaf', 'billmenu-lead', n)}>Choose a lead${line('next', 28)}</button>${M.offersLead(M.bill(n)) ? `<button type="button" class="btn second" ${does('lead', n)}>Lead it</button>` : ''}</div>`;
// Whoever has the job is not always whoever leads the bill: then it says for whom (R-451: "Rick leads", and "Kris will ask for a hearing").
const forWhom = (j, b) => { const l = b.leads.map(p => p === M.me() ? 'you' : p); return !l.length || /^(approve|second|assign)$/.test(j.kind) || j.ids.some(id => b.leadIds.includes(id)) ? '' : `<p>${l.length === 1 && l[0] === 'you' ? 'For you: you lead it' : `For ${esc(M.list(l))}, who ${l.length > 1 ? 'lead' : 'leads'} it`}</p>`; };
// What is mine can go to somebody else from here as well, not only on the day it stands in Next Up.
const giveOn = j => { const key = 'hand:' + j.id, on = K.open.has(key); return !A.canGive(j) || M.adminJob(j) ? '' : `<button type="button" class="p-quiet billpage-give" data-key="${esc(key)}" aria-expanded="${on}" ${does('unfold', key)}>${A.holds(j) || M.asking(j) ? 'Give to someone' : 'Hand over the bill'}</button>${on ? K.people('handto', j.id, M.has(j) ? M.me() : null, p => AWAY.tileSay(p)) : ''}`; };
function job(n, b) {
  const w = M.moveOf(n), j = w.job; if (b.stage === 'law' || w.tone === 'stopped' || w.tone === 'watch') return '';
  if (w.tone === 'capitol') return b.leads.length || b.position == null ? '' : field('nobody', 'Nobody leads it', 'Nobody leads it', whoLeads(n));
  const d = M.due(j), asks = M.asking(j), lost = asks && M.lost(n) ? `<p>${esc(M.lostSays(n))}</p>` : '';
  if (w.tone === 'mate') {
    // Not on my list, and mine to approve all the same: the buttons are here.
    const signs = /^(approve|second)$/.test(j.kind) && M.may(j) ? `<div class="billpage-acts bp-do">${K.main(j, 28).replace('btn main', 'btn second')}<button type="button" class="btn second" ${does('job', j.id)}>Read the testimony${line('next', 28)}</button></div>` : '';
    return field('mate', 'A teammate’s job', `${esc(M.holder(j))} ${K.isDoing(j)}`, `<p>${(asks ? [`By ${M.when(d.t)}`] : K.times(j)).map((x, i) => i ? esc(x) : `<b>${esc(x)}</b>`).join('<br>')}</p>${forWhom(j, b)}${lost}${asks || j.kind === 'no' ? K.promised(n) : ''}${signs}<div class="billpage-help">${K.nudge(j)}${K.help(j)}${K.askToo(j)}</div>`);
  }
  const k = M.kind(j), chairs = asks ? M.chairsTo(b, 'all').filter(Boolean) : [], by = j.kind === 'no' ? `Stops ${M.date(j.cap)}` : j.kind === 'check' ? `Heard ${M.when(j.start)}` : j.late ? `Until ${M.when(d.t)}` : `By ${M.when(d.t)}`, then = /^(check|no)$/.test(j.kind) ? '' : [!d.then ? '' : b.gate && !M.hearingsOf(n).length ? `Without ${b.heard ? 'a vote' : 'a hearing'} it stops ${M.date(d.then)}` : `The Capitol’s deadline is ${M.dayOf(d.then) === 0 ? M.time(d.then) : M.when(d.then)}`, M.movedSays?.(j), M.oneSays?.(j)].filter(Boolean).map(x => dated(x)).join('<br>');
  const read = `<button type="button" class="btn main" ${does('job', j.id)}>${j.kind === 'check' ? 'Answer it' : 'Read the testimony'}${line('next', 28)}</button>`, files = /^(file|late)$/.test(j.kind) && j.d;
  const act = j.kind === 'position' ? K.positions('position', n) : j.kind === 'assign' ? '' : asks && M.mailed(j.id) ? K.sent(j, '', 'all') : j.nodoc || j.kind === 'no' ? K.main(j, 28, 'all')
    : k.out && j.kind !== 'check' && !M.turned(j) ? `${K.main(j, 28, 'all')}<button type="button" class="btn second" ${does(files ? 'billtestimony-filed' : 'finish', j.id)}>${esc(k.second)}${line('tick')}</button>` : read;
  return field(`${M.toneOf(j)}${asks ? ' ask' : ''}`, 'Your job', k.title, `<p><b>${by}</b>${then ? `<br>${then}` : ''}</p>${forWhom(j, b)}${can.words && K.sinceLine(j) ? `<p><b>${esc(K.sinceLine(j))}</b></p>` : ''}${lost}
    ${chairs.length ? `<ul class="billpage-chairs">${chairs.map(l => `<li><button type="button" class="billpage-link1" ${does('page', 'legislator', l.id)}>${esc(l.name)}</button>${l.phone ? APP.phone.matches ? `<a class="billpage-call" href="tel:${esc(l.phone.replace(/[^\d+]/g, ''))}"><span class="sr">Call </span>${esc(l.phone)}</a>` : `<span>${K.copy(l.phone, `the phone number ${l.phone}`, true)}</span>` : ''}</li>`).join('')}</ul>` : ''}${K.askedFor(n)}${asks || j.kind === 'no' ? K.promised(n) : ''}${chairs.length && !K.promised(n) ? `<button type="button" class="p-quiet" ${does('bp-said', n, chairs[0].id)}>Write down a talk</button>` : ''}${K.withIt(j)}${j.kind === 'assign' ? whoLeads(n) : `<div class="billpage-acts bp-do">${act}</div>`}${TEST.linkBox(j)}${giveOn(j)}`);
}

// The answer of a chair and the day they named stand with the job, while there is one.
const jobShown = (n, b) => { const w = M.moveOf(n); return !!w.job && !/^(stopped|watch|capitol)$/.test(w.tone) && b.stage !== 'law' && (M.asking(w.job) || w.job.kind === 'no'); };

// ---------- the way: back to the list, and through it ----------
function way(n) {
  const w = LIST.where('bills', n); if (!w) return ''; const at = by => LIST.step('bills', n, by) != null, one = (by, say) => at(by) ? `<button type="button" ${does('billpage-step', by)}>${say}</button>` : '';
  return `<div class="billpage-way"><span>${w.n} of ${w.of}<span class="sr"> in ${esc(w.title)}</span></span>${one(-1, 'Previous')}${one(1, 'Next')}</div>`;
}
// The next bill takes this one's place in the address: Back still goes to the list, the same line stays open, and what is typed is kept (each box belongs to its bill).
const step = by => { const to = APP.at.v === 'bill' && LIST.step('bills', APP.at.a, +by); if (!to) return false; const had = document.activeElement?.dataset?.do === 'billpage-step'; try { history.replaceState(history.state, '', L.write({ ...APP.at, a: to })); } catch { return false; } dispatchEvent(new PopStateEvent('popstate', { state: history.state })); APP.say(`${M.nameOf(to)}, ${to}`);
  if (had && document.activeElement?.dataset?.do !== 'billpage-step') document.querySelector('#v-bill [data-do=billpage-step]')?.focus({ preventScroll: true }); };
key('[', 'The bill before, in the list you came from', () => step(-1), { on: 'bill' }); key(']', 'The next bill in the list you came from', () => step(1), { on: 'bill' });

// ---------- the five lines ----------
const points = { say: n => { const x = M.pointsOn(n), l = x.list.length; return l ? `${l} ${x.issue ? 'from the issue' : 'ready'}` : 'None yet'; },
  draw: n => K.sayIt(n, '') || '<p class="u-note">No talking points are written for this bill.</p>' };
const theLines = (n, b) => [
  { key: 'testimony', name: 'Testimony', say: () => TEST.say(n), draw: () => TEST.draw(n) },
  { key: 'points', name: 'Talking points', say: () => points.say(n), draw: () => points.draw(n) },
  { key: 'messages', name: 'Messages', say: () => TALK.say(n), mark: () => TALK.mark(n), draw: () => TALK.draw(n), after: el => { if (!el.closest('[hidden]') && !APP.leafOpen && TALK.unseen(n)) queueMicrotask(() => TALK.read(n)); } },
  ...(VOTE.has(n) ? [{ key: 'decides', name: 'Who decides next', say: () => VOTE.say(n), draw: () => VOTE.draw(n) }] : []),
  ...(K.todosOn?.(n) || []),
  { key: 'facts', name: 'History and facts', say: () => FACTS.say(n), draw: () => FACTS.draw(n) },
];

// ---------- a bill we do not track ----------
function untracked(n) {
  const f = F.outside(n), num = String(n).replace(/ of \d+$/, ''), old = f === undefined && M.bills().filter(b => b.num === num).sort((a, b) => b.year - a.year)[0], top = `<div class="ln-way">${back()}</div>`, all = `<button type="button" class="btn main" ${does('go', 'bills')}>See all our bills${line('next', 28)}</button>`;
  if (f === null) return `${top}<div class="billpage-new"><h1 class="d">${esc(num)}</h1><p role="status">Looking for it</p></div>`;
  if (!f) return `${top}<div class="billpage-new">${old ? `<h1 class="d">There is no ${esc(num)} this session</h1><p>We worked on ${esc(old.number)}: ${esc(old.name)}.</p><button type="button" class="btn main" ${does('page', 'bill', old.number)}>Open ${esc(old.number)}${line('next', 28)}</button>` : `<h1 class="d">There is no bill ${esc(num)} here</h1><p>Check the number, or look for a word from its title.</p>${all}`}</div>`;
  const cs = f.committee ? String(f.committee).split(/[\/,]/).map(x => x.trim()).filter(Boolean) : [], u = F.readUrl(f);
  return `${top}<div class="billpage-new"><h1 class="d">${esc(f.nickname || M.titled(f))} <span class="num">${esc(num)}</span></h1><p><b>We do not track it.</b>${cs.length ? ` It is with ${esc(M.stopName(cs))}.` : ''}</p>${f.description ? `<p>${esc(f.description)}</p>` : ''}<button type="button" class="btn main" ${does('track', n)}>Add it to our list${line('plus', 28)}</button>${u ? `<a class="p-quiet" href="${esc(u)}" target="_blank" rel="noopener">Read the bill at the Capitol<span class="sr">, opens in a new tab</span></a>` : ''}${K.capitol(f)}</div>`;
}

// ---------- the page ----------
APP.page('bill', { of: 'bills', name: a => a, leave: () => TALK.forget(null), draw(el, at) {
  const n = at.a, b = M.bill(n); if (!b) return untracked(n); TALK.forget(n); if (can.leads === false || !M.DEMO) F.billTalks(b);
  const no = M.tellTeam().find(x => x.bill === n), told = no ? `<div class="billpage-word bp-word"><p><b>${esc(M.askSays(b))}.</b> The team has not been told here.</p><button type="button" class="btn small second" ${does('tellno', n)}>Tell the team</button></div>` : '', alive = K.livesOn(n, true), days = !jobShown(n, b) && M.chairsOf(b).some(id => K.open.has(`day:${n}:${id}`)) ? `<div class="billpage-word bp-word">${K.promised(n)}</div>` : '', small = APP.phone.matches;
  const away = AWAY.billSay(n) || '', shown = K.publicLine?.(n) || '';
  lines(el, { kind: 'bill', a: n, name: b.name, num: n, what: esc(FACTS.whatOf(b)), html: sayOf(n) + (alive ? ` ${alive}` : ''), facts: MENU.facts(n), way: way(n), job: job(n, b), under: `${away}${shown}${told}${days}${small ? pathBar(n) : pathFull(n)}`, first: TALK.opened(n) ? 'messages' : null, lines: theLines(n, b) });
} });

/** the same bill in short, for the panel that stands beside a list */
export function beside(n) {
  const b = M.bill(n); if (!b) return ''; const w = M.moveOf(n), j = w.job, c = (MENU.coalitions?.(n) || []);
  const rows = [['Now', j ? w.tone === 'yours' ? `You: ${M.lowTitle(j)}` : `${M.holder(j)} ${K.isDoing(j)}` : '', 1], ['Testimony', TEST.say(n)], ['Lead', b.leads.length ? M.leadsOf(b) : 'Nobody yet'], ['Position', M.POSITION[b.position]], [c.length > 1 ? 'Coalitions' : 'Coalition', c.join(', ')]];
  return `<h2>${esc(b.name)}</h2>${b.about && b.about !== b.name ? `<p>${esc(b.about)}</p>` : ''}<p>${nb(`<b>${esc(n)}</b>`)}. ${sayOf(n, true)}</p><dl>${rows.filter(x => x[1]).map(([k, v, html]) => `<dt>${k}</dt><dd>${html ? v : esc(v)}</dd>`).join('')}</dl>`;
}
// Beside the list too, the lead and the position are the buttons they are on the bill's page (round 1: five presses to change one of them).
K.billBeside = n => { const [pos, lead] = M.bill(n) ? MENU.facts(n) : []; return beside(n).replace(/<dt>Lead<\/dt><dd>.*?<\/dd><dt>Position<\/dt><dd>.*?<\/dd>/, () => `<dt>Lead</dt><dd>${lead}</dd><dt>Position</dt><dd>${pos}</dd>`); };

const toLine = (n, k) => { if (APP.at.line !== k || APP.at.a !== n) APP.phone.matches || APP.at.a !== n ? APP.to(L.write({ v: 'bill', a: n, line: k })) : APP.set({ line: k }); };
APP.saves('billpage-going');
Object.assign(APP.verbs, {
  'billpage-going': async id => { if (await APP.change(() => A.going(M.hearing(id), true), { stay: true })) document.querySelector('#v-bill .billpage-when')?.focus({ preventScroll: true }); },
  'billpage-step': step,
  'billpage-more': k => { K.open.has(k) ? K.open.delete(k) : K.open.add(k); APP.leafOpen ? APP.redraw() : APP.draw(); },
  // Word for a teammate, from anywhere (places.js tellteam, tellno): the line Messages, with the cursor in the box. A talk with a legislator: the line Who decides next, with the note that is for them.
  'bp-tell': n => { toLine(n, 'messages'); queueMicrotask(() => { const t = document.querySelector(`#v-bill [data-draft="${CSS.escape(`say:${n}`)}"]`); if (t) { t.focus({ preventScroll: true }); t.closest('.p-say').scrollIntoView({ block: 'nearest' }); } }); },
  'bp-said': (n, leg) => APP.leaf('talk', `leg:${leg}|bill:${n}`),
});
