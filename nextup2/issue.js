// Next Up 2: an issue's page (R-451), built like a bill's: its name, where it stands in one sentence, who has it, the job that comes first, and then lines that already say their answer.
// What can be done to the issue as a whole (its owner, our position, its words, partners, getting it ready) is in issuework.js; the talking points are kept here.
import * as M from './m.js';
import * as A from './act.js';
import * as W from './issuework.js';
import * as C from './count.js';
import * as U from './ui.js';
import * as L from './lines.js';
import * as T from './talk.js';
import { S, DB, DEMO } from '../staff6/data.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { also } from './billmenu.js';
import { LIST } from './list.js';
import { ask } from './fetched.js';

const { esc, does, line, nb } = K, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const few = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`, big = s => s.charAt(0).toUpperCase() + s.slice(1), short = (s, n) => s.length > n ? `${s.slice(0, n - 1).replace(/\s\S*$/, '')}…` : s;
const SHOWN = 6;                                                                          // a longer list shows its first part
const whole = t => esc(t).replace(/e-cigarettes?/gi, m => nb(m));                             // never broken at its hyphen
const numList = l => { const x = l.map(n => nb(esc(n))); return x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}`; };
// The number never starts a line alone: it goes with the name's last word.
const tied = (name, n) => { const w = name.split(' '), z = w.pop(); return `${w.length ? whole(w.join(' ')) + ' ' : ''}<span class="nb">${esc(z)}, <b>${esc(n)}</b></span>`; };
const hrefOf = (n, l) => `#bill/${n.replace(' ', '')}${l ? `/${l}` : ''}`;
// A link, not a button, so that a long name in a sentence wraps as words do. It opens the bill's page (FINDINGS 7).
const billBtn = n => `<a class="p-go is-link" href="${esc(hrefOf(n))}" ${does('to', hrefOf(n))}>${tied(M.bill(n).name, n)}</a>`;
const numBtn = (n, l) => `<a class="p-go is-link nb" href="${esc(hrefOf(n, l))}" ${does('to', hrefOf(n, l))}>${esc(n)}</a>`;
const dayAt = t => M.dayOf(t) > 1 ? M.date(t) : M.day(t), dayWas = t => M.dayOf(t) >= -1 ? big(M.day(t)) : M.date(t);
const house = n => { const b = M.bill(n); return esc(M.stopName(b.at) || `The ${b.chamber}`); };
const watched = b => b.position === 'm';
const toggle = (key, on, words) => `<button type="button" class="is-more" data-key="${esc(key)}" aria-expanded="${on}" ${does('is-open', key)}>${words}${line(on ? 'up' : 'down', 24)}</button>`;
// The first part of a long list, and the way to the rest.
const capped = (l, key, each, cls, shown = SHOWN) => { const all = K.open.has(key); return `<ul class="${cls || 'is-list'}">${(all ? l : l.slice(0, shown)).map(each).join('')}</ul>${l.length > shown ? toggle(key, all, all ? 'Show fewer' : `Show all ${l.length}`) : ''}`; };
// A bill that has the issue's own name is told by its number alone.
const called = (i, b) => M.plain(b.name) === M.plain(i.name) ? `<b>${esc(b.number)}</b>` : `<b>${whole(b.name)}</b>, ${nb(esc(b.number))}`;
const none = t => `<p class="is-none">${t}</p>`;

// ---------- the answer ----------
const answer = i => { const s = M.issueStands(i.bills, { over: M.ended(), earlier: !!i.earlier.length }); return s.tail ? s.head + nb(s.tail) : s.head; };
// What has to happen first, who does it, and by when: said as something somebody does.
const DOES = { ask: ['asks', 'ask'], vote: ['asks', 'ask'], file: ['files testimony on', 'file testimony on'], late: ['files testimony on', 'file testimony on'], check: ['says if testimony was filed on', 'say if testimony was filed on'], write: ['finishes the testimony on', 'finish the testimony on'], fix: ['fixes the testimony on', 'fix the testimony on'],
  approve: ['approves the testimony on', 'approve the testimony on'], second: ['gives the second approval on', 'give the second approval on'], position: ['chooses our position on', 'choose our position on'], assign: ['chooses who leads', 'choose who leads'] };
function comes(x) {
  if (!x) return '';
  const { bill: b, job: j, h } = x, n = b.number, hearing = h ? ` The hearing is ${nb(dayAt(h.at))} at ${nb(M.time(h.at))}.` : '';
  if (j && j.kind !== 'no') {
    const you = M.has(j), who = you ? 'You' : M.holder(j) || 'Somebody', several = / or /.test(who), verb = DOES[j.kind], d = M.due(j);
    const by = j.kind === 'check' ? '' : j.late ? `, past the deadline, accepted until ${nb(M.when(d.t))}` : `, by ${nb(M.when(d.t))}`, v = several ? `will ${verb[1]}` : you ? verb[1] : verb[0];
    return `${esc(who)} ${M.asking(j) ? `${v} ${house(n)} for a ${j.kind === 'vote' ? 'vote' : 'hearing'} on` : v} ${billBtn(n)}${by}.${hearing}`;
  }
  if (M.differ(b)) return `${billBtn(n)}: ${esc(M.eachSays(b))}.`;
  if (b.promised) return `A hearing is promised on ${billBtn(n)}.`;
  if (b.refused) return `${esc(M.answer(n).refused)}: ${billBtn(n)}.`;
  if (b.asked) return `${b.ask.byId === M.idOf(M.me()) ? 'You' : esc(b.ask.by)} asked for a ${b.heard ? 'vote' : 'hearing'} on ${billBtn(n)}, ${nb(dayAt(b.ask.at))}. No answer yet.`;
  if (h) return `${house(n)} hears ${billBtn(n)}, ${dayAt(h.at)} at ${nb(M.time(h.at))}.`;
  if (M.stillSays(b)) return `${billBtn(n)}, has not moved since ${M.idleSince(b)}.`;
  if (b.stage === 'final') return `The House and Senate are agreeing on one version of ${billBtn(n)}.`;
  if (b.stage === 'floor') return `${billBtn(n)}, waits for the vote of the full ${esc(b.chamber)}.`;
  if (b.stage === 'governor') return `${billBtn(n)}, is with the Governor.`;
  if (M.askDay(n) != null) return `${billBtn(n)}, ask for a ${b.heard ? 'vote' : 'hearing'} by ${nb(M.date(M.askDay(n)))}.`;
  return `${billBtn(n)}, waits at the Capitol${Number.isFinite(x.by) ? ` until ${nb(M.date(x.by))}` : ''}.`;
}
// Beside the answer stands one job: the first of yours; else whichever comes first, a bill nobody leads or a teammate's to know about.
function first(i) {
  const jobs = i.live.map(b => ({ bill: b, job: M.job(b.number) })).filter(x => x.job).sort((x, y) => M.due(x.job).t - M.due(y.job).t), own = jobs.find(x => M.has(x.job)), x = own || jobs[0];
  const free = i.noLead.filter(b => !M.job(b.number) && !b.asked && !b.promised && !b.refused && M.askDay(b.number) != null).sort((x, y) => M.askDay(x.number) - M.askDay(y.number))[0], t = free && M.askDay(free.number);
  return free && !own && (!x || t <= M.due(x.job).t) ? { free, t, n: free.number } : x ? { x, t: M.due(x.job).t, n: x.bill.number } : null;
}
// Under the answer: the next hearing, and the first bill that still needs one, with who asks. Never the job that stands beside it.
function ahead(i, f) {
  const h = i.hearings[0], it = h ? 'one' : 'a hearing', out = [];
  const open = i.live.filter(b => !watched(b) && M.askDay(b.number) != null && !b.heard && !b.asked && !b.promised && !b.refused && !(f && f.n === b.number)).sort((a, b) => M.askDay(a.number) - M.askDay(b.number));
  if (h) { const day = `${nb(dayAt(h.h.at))} at ${nb(M.time(h.h.at))}`, of = h.bills.length > 4 ? few(h.bills.length, 'bill') : numList(h.bills); out.push(`The next hearing is ${i.hearings.length > 1 ? day : `<a class="p-go is-link" href="#hearing/${esc(h.h.id)}" ${does('page', 'hearing', h.h.id)}>${day}</a>`}${i.live.length > 1 ? `, for ${of}` : ''}.`); }
  // When the card beside it is the first request, that is said there, once; the next one stands in the list below.
  const said = f && (f.free || M.asking(f.x.job));
  if (open.length && !said) {
    const b = open[0], t = M.askDay(b.number), by = 'by ' + nb(M.date(t)), l = open.filter(x => M.askDay(x.number) === t), job = M.job(b.number), j = job && M.asking(job) ? job : null, n = nb(esc(b.number)), leads = !h && (!f || t < f.t);
    const who = j && (M.has(j) ? 'You ask' : `${esc(M.holder(j))} will ask`), free = b.leads.length ? '' : ' Nobody leads it.';
    out.push(l.length > 1 ? `${l.length > 3 ? few(l.length, 'bill') : numList(l.map(x => x.number))} still need ${it}, ${by}.` : leads ? `${n} comes first: ${j ? `${who} for a hearing ${by}` : `ask for a hearing ${by}`}.${free}` : j ? `${who} for ${it} for ${n} ${by}.` : `${n} still needs ${it}: ask ${by}.${free}`);
    if (l.length === 1 && free) out.push(`<button type="button" class="p-go is-take" ${does('lead', b.number)}>Lead it</button>`);
  }
  return out.length ? out.join(' ') : said || i.next && (i.next.job || f && f.n === i.next.bill.number) ? '' : comes(i.next);
}
function field(f, one) {
  if (!f) return ''; const { free, t, x } = f, at = one ? `<p class="is-where">${esc(M.answer(f.n).where)}</p>` : '';
  if (free) return `<aside class="is-job nobody"><h3>Nobody leads it</h3><p>${billBtn(free.number)}</p>${at}<div class="is-when">${K.pic(t, 72)}<p><b>Ask for a ${free.heard ? 'vote' : 'hearing'} by ${M.when(t)}</b></p></div><button type="button" class="btn main" ${does('lead', free.number)}>Lead this bill${line('plus', 28)}</button></aside>`;
  const j = x.job, mine = M.has(j), d = M.due(j), who = M.holder(j) || 'Somebody';
  // A request that can wait does not stand in Next Up yet, so it is done here, as on the bill's own page.
  // Who may do it can, also when it is not on their list; only your own list opens in Next Up.
  const may = M.may ? M.may(j) : mine, act = !may ? '' : !M.asking(j) && !mine ? `<button type="button" class="btn second" ${does('to', hrefOf(x.bill.number))}>Open the bill${line('next', 28)}</button>` : !M.asking(j) ? `<button type="button" class="btn main" ${does('job', j.id)}>Open it in Next Up${line('next', 28)}</button>` : K.quiet(j, M.mailed(j.id) ? K.sent(j, '', 'all') : `${K.withIt(j)}<div class="is-do">${K.main(j, 32, 'all')}<button type="button" class="btn second" ${does('finish', j.id)}>${esc(M.kind(j).second)}${line('tick')}</button></div>`);
  const by = j.kind === 'no' ? `Stops ${M.date(j.cap)}` : j.kind === 'check' ? `Heard ${M.when(j.start)}` : `${j.late ? 'Until' : 'By'} ${M.when(d.t)}`;
  return `<aside class="is-job ${mine ? M.toneOf(j) : 'mate'}"><h3>${mine ? `Yours: ${esc(M.lowTitle(j))}` : `${esc(who)} ${K.isDoing(j)}`}</h3><p>${billBtn(x.bill.number)}</p>${at}<div class="is-when">${K.pic(M.seen(j), 72)}<p><b>${by}</b></p></div>${act}</aside>`;
}

// ---------- line: its bills ----------
// What comes next on a bill, and when, is said as the list of bills says it (bills.js): one set of words for both.
const NEXT = () => LIST.def('bills')?.cols.find(c => c.key === 'next');
function nextSay(b) {
  const n = b.number, stops = b.gate && M.stands(b) === 'needs' ? nb(esc(M.date(b.gate.t))) : '', t = M.askDay(n); if (b.stage === 'stopped') return esc(b.why || 'It did not get through'); if (b.stage === 'law') return 'It is law';
  // Both days, side by side: the last one to ask, and the one on which it stops (FINDINGS 20).
  if (stops && t != null && !b.asked && !b.promised && !b.refused) return `Ask by <b>${nb(esc(M.date(t)))}</b>, stops <b>${stops}</b>`;
  const h = M.hearingsOf(n)[0], say = NEXT()?.cell(b) || esc(K.next(n)); return h && !/Hearing/.test(say) ? `${say}. Hearing <b>${nb(esc(`${dayAt(h.at)}, ${M.time(h.at)}`))}</b>` : say;
}
const leadOf = b => { const you = M.me(); if (b.leads.length) return `<span class="is-who">${esc(M.list(b.leads.map(p => p === you ? 'You' : p).sort((x, y) => (y === 'You') - (x === 'You'))))}</span>`; return b.stage === 'stopped' || b.stage === 'law' ? '' : watched(b) ? '<span class="is-who is-quiet">No lead</span>' : `<button type="button" class="btn second small" ${does('lead', b.number)} aria-label="I’ll lead ${esc(b.number)}">I’ll lead it</button>`; };
const billLine = i => b => { const n = b.number, odd = W.against(i.row, b), end = b.stage === 'stopped' || b.stage === 'law', where = end ? '' : esc(M.place(b));
  return `<li class="is-bl" data-bill="${esc(n)}"><a href="${esc(hrefOf(n))}" ${does('to', hrefOf(n))}><span class="is-nm">${called(i, b)}</span><span class="is-sub">${[watched(b) && !end ? 'We monitor it' : '', where].filter(Boolean).join('. ')}${where || watched(b) && !end ? '. ' : ''}${watched(b) && !M.hearingsOf(n).length && !end ? '' : nextSay(b)}${odd ? `<span class="is-odd">${odd}</span>` : ''}</span></a>${leadOf(b)}</li>`; };
function bills(i) {
  const k = part => `is-all:${i.slug}:${part}`, going = l => l.filter(b => b.stage !== 'governor'), part = (title, l, key, shown) => l.length ? `<section class="is-ch" data-part="${key}"><h3>${title}${l.length > 1 ? ` <em>${l.length}</em>` : ''}</h3>${capped(l, k(key), billLine(i), 'is-list', shown)}</section>` : '';
  const year = M.state().year, when = year && year < new Date().getFullYear() ? `Stopped in ${year}` : 'Stopped this year', law = i.bills.filter(b => b.stage === 'law'), gov = i.live.filter(b => b.stage === 'governor');
  const may = W.runs(i.row), add = may ? `<p class="is-addbill"><button type="button" class="btn small second" ${does('leaf', 'issue-bills', i.slug)}>${line('plus', 22, 3)}Add a bill</button></p>` : '';
  if (!i.bills.length) return U.empty(M.ended() || i.earlier.length ? 'No bill of this year is on it.' : 'No bill is on it yet.', ...(may ? ['Add a bill', ['leaf', 'issue-bills', i.slug]] : ['See all our bills', ['to', '#bills?who=all']]));
  return `${part('In the Senate', going(i.senate), 's')}${part('In the House', going(i.house), 'h')}${part('In conference: House and Senate agree on one text', i.final, 'f')}${part('With the Governor', gov, 'g')}${part('It is law', law, 'law')}${part(when, i.stopped, 'st', 4)}${add}`;
}
// Bills are put on the issue from here too, by whoever owns it and by an admin: the ones on no issue are offered first, any other is found by its name or number. It keeps the issues it has.
const onKey = slug => `is-find:${slug}`;
function offers(i) {
  const has = new Set(i.bills.map(b => b.number)), w = M.plain(K.drafts[onKey(i.slug)] || '').split(/\s+/).filter(Boolean), y = M.state().year, open = M.bills().filter(b => b.year === y && !has.has(b.number)), text = b => ` ${M.plain(`${b.name} ${b.number} ${b.number.replace(' ', '')}`)} ${b.number.replace(/\D/g, '')}`;      // also by its number alone: "1880"
  const l = (w.length ? open.filter(b => w.every(x => text(b).includes(` ${x}`))) : open.filter(b => !b.issues.length && b.stage !== 'stopped' && b.stage !== 'law')).sort((a, b) => (a.stage === 'stopped') - (b.stage === 'stopped') || a.name.localeCompare(b.name));
  return `${w.length ? '' : l.length ? '<h3>On no issue yet</h3>' : '<p class="is-none">Every bill of ours is on an issue. Type a name or a number to put one on this issue too.</p>'}${w.length && !l.length ? '<p class="is-none">No bill of ours is like that. One that is not on our list is added from its own page first.</p>' : ''}<ul class="u-rows">${l.slice(0, 8).map(b => `<li><button type="button" ${does('issue-addbill', i.slug, b.number)}><b>${whole(b.name)}, ${nb(esc(b.number))}</b><span>${b.issues.length ? `On ${esc(M.list(b.issues.map(x => x.name)))}` : ''}${b.stage === 'stopped' ? `${b.issues.length ? '. ' : ''}Stopped` : ''}</span>${line('plus', 24)}</button></li>`).join('')}</ul>${l.length > 8 ? `<p class="is-none">${l.length - 8} more. Type more of its name.</p>` : ''}`;
}
U.panel('issue-bills', slug => { const i = M.issue(slug); if (!i || !W.runs(i.row)) return null; const v = K.drafts[onKey(i.slug)] || '';
  return { title: 'Add a bill', sub: i.name, html: `<label class="is-find"><span>Its name or number</span><input type="text" id="is-find" autocomplete="off" spellcheck="false" data-draft="${esc(onKey(i.slug))}" data-is="${esc(i.slug)}" value="${esc(v)}"></label><div class="is-offers" role="group" aria-label="Bills to add">${offers(i)}</div>`, after: U.typeIn }; });
document.addEventListener('input', ev => { if (ev.target.id !== 'is-find') return; const s = ev.target.dataset.is; K.drafts[onKey(s)] = ev.target.value; $('#leaf .is-offers').innerHTML = offers(M.issue(s)); });
APP.verbs['issue-addbill'] = async (slug, n) => { const i = M.issue(slug), b = M.bill(n); if (!i || !b || b.issues.some(x => x.id === i.row.id)) return; if (!await APP.change(() => b.issues.length ? also(n, i.row.id, true) : A.moveIssue(n, i.row.id), { stay: true })) return; delete K.drafts[onKey(slug)]; APP.redraw(); $('#is-find')?.focus({ preventScroll: true }); };
APP.saves('issue-addbill');

// ---------- talking points ----------
// Which point is being changed is remembered by its words, so moving or removing others never moves the box to a different one.
const ed = slug => 'is-edit:' + slug, adding = slug => 'is-add:' + slug, words = k => K.drafts[k + ':text'];
const editState = slug => { try { return JSON.parse(K.drafts[ed(slug)]); } catch (e) { return null; } };
const editing = (slug, pts) => { const e = editState(slug); if (!e) return -1; return pts[e.i] === e.was ? e.i : pts.indexOf(e.was); };
// The limit is said only when it is near.
const near = t => { const left = A.POINTS.long - t.length; return left > 30 ? '' : left > 0 ? `${left} ${left === 1 ? 'character' : 'characters'} left` : 'That is as long as a point can be'; };
const box = (slug, key, value, label, save) => `<div class="is-edit"><textarea rows="2" class="is-ta" maxlength="${A.POINTS.long}" data-draft="${esc(key)}" data-is="${esc(slug)}" aria-label="${label}">${esc(value)}</textarea><div><p class="is-left" aria-live="polite">${near(value)}</p><button type="button" class="btn small second" ${does('is-cancel', slug)}>Cancel</button><button type="button" class="btn small main" ${does(save, slug)}>Save</button></div></div>`;
const tool = (verb, i, to, icon, label, cls) => `<button type="button" class="is-tool ${cls || ''}" aria-label="${label}, point ${i + 1}" title="${label}" ${does(verb, i, to)}>${line(icon, 24, 2.6)}</button>`;
function points(i) {
  const pts = i.points, more = i.fromBills, key = 'is-bp:' + i.slug, all = K.open.has(key), at = editing(i.slug, pts), isAdd = K.open.has(adding(i.slug)), last = pts.length - 1;
  const items = pts.map((t, k) => k === at ? `<li class="is-pt on" data-i="${k}">${box(i.slug, ed(i.slug) + ':text', words(ed(i.slug)) != null ? words(ed(i.slug)) : t, `Point ${k + 1}`, 'is-save')}</li>`
    : `<li class="is-pt" data-i="${k}" tabindex="-1"><p>${whole(t)}</p><div class="is-tools">${tool('is-drop', k, null, 'close', 'Remove', 'more')}${k < last ? tool('is-move', k, k + 1, 'down', 'Move down', 'is-down more') : '<span></span>'}${k ? tool('is-move', k, k - 1, 'up', 'Move up', 'more') + tool('is-move', k, 0, 'top', 'Move to the top') : '<span></span><span></span>'}${tool('is-change', k, null, 'pen', 'Change')}</div></li>`).join('');
  const foot = isAdd ? box(i.slug, adding(i.slug) + ':text', words(adding(i.slug)) || '', 'A new talking point', 'is-keep')
    : pts.length >= A.POINTS.most ? `<p class="is-none is-full">${A.POINTS.most === 5 ? 'Five' : A.POINTS.most} points is the most. To add another, change one or remove one.</p>`
      : pts.length ? `<button type="button" class="btn small second is-add" ${does('is-new', i.slug)}>${line('plus', 22, 3)}Add a point</button>`
        : more.length ? `<button type="button" class="btn small second is-add" ${does('is-new', i.slug)}>${line('plus', 22, 3)}Add a point</button>`
          : `<p class="is-none">No talking points yet</p><button type="button" class="btn second is-first" ${does('is-new', i.slug)}>Write the first one${line('pen', 28, 2.6)}</button>`;
  // What stands on the bills themselves: the same points staff wrote for the public page, each with its bill.
  // Points of the same bills stand together, so where they come from is said once.
  const sets = []; more.forEach(x => { const k = x.bills.join(), y = sets.find(o => o.k === k); y ? y.l.push(x.text) : sets.push({ k, bills: x.bills, l: [x.text] }); });
  const shown = all ? sets : sets.slice(0, 1), from = l => l.slice(0, 3).map(n => `${numBtn(n)}`).join(', ') + (l.length > 3 ? ` and ${l.length - 3} more` : '');
  const theirs = shown.map(o => `<div class="is-bp"><p>From ${from(o.bills)}</p><ul>${o.l.map(t => `<li>${whole(t)}</li>`).join('')}</ul></div>`).join('') + (sets.length > 1 ? toggle(key, all, all ? 'Show fewer' : `Show all ${more.length}`) : ''), whole1 = pts.concat(sets.flatMap(o => o.l));
  return `<section class="is-points"><div class="is-top"><h3 class="sr" tabindex="-1">What we say</h3>${whole1.length ? `<button type="button" class="p-copy is-copy" ${does('copy', whole1.join('\n'))}><span>Copy all</span><i>${line('sheets', 24, 2.4)}</i></button>` : ''}</div>${pts.length ? `<ol>${items}</ol>` : ''}${(w => w.length ? `<ul class="is-waits">${w.map(t => `<li>${whole(t)}${K.waitSay('issue', i.row.id)}</li>`).join('')}</ul>` : '')(M.pointsWaiting('issue', i.row, pts))}${theirs}<div class="is-foot">${foot}</div></section>`;
}

// ---------- line: testimony ----------
const STATE = { 'Second approval': 'Waits for a second approval' };
const docOf = d => d && (d.doc_url || d.filed_url) || '', openDoc = (u, what) => u ? `<a class="btn second small" href="${esc(u)}" target="_blank" rel="noopener" aria-label="Open the Doc: ${esc(what)}">Open the Doc</a>` : '';
const letter = i => x => {
  const n = x.bill, doc = docOf(x.past?.draft || x.job?.d), mine = x.job && M.has(x.job), filed = !x.job, go = filed ? does('leaf', 'past', K.letterKey(n, x.past)) : mine ? does('job', x.job.id) : does('to', hrefOf(n, 'testimony')), who = x.who === M.me() ? 'you' : esc(x.who || 'no lead');
  return `<li class="is-row"><button type="button" ${go}><span class="is-nm">${called(i, M.bill(n))}</span><span class="is-sub">${filed ? `Filed to ${esc(x.to)} by ${who}, ${esc(dayWas(x.t))}` : `${esc(STATE[x.state] || x.state)}, ${who}. By <b>${nb(esc(M.when(x.by)))}</b>`}</span></button>${openDoc(doc, `the testimony on ${n}`)}</li>`;
};
// What we wrote before, to borrow from: every Doc or filed copy on its bills, newest first, and each Drive folder once.
function toBorrow(i) {
  const now = new Set(i.letters.map(x => x.past?.draft.id || x.job?.d?.id)), by = new Map(i.bills.concat(i.earlier).map(b => [b.id, b])), at = d => M.toT(d.filed_at || d.updated_at || d.created_at);
  const all = [...by.keys()].flatMap(id => S.drafts?.[id] || []).filter(d => d.status !== 'cancelled'), docs = all.filter(d => docOf(d) && !now.has(d.id)).sort((a, b) => at(b) - at(a)), folders = new Map(); all.forEach(d => { if (d.folder_id && !folders.has(d.folder_id)) folders.set(d.folder_id, by.get(d.bill_id)); });
  return { docs: docs.map(d => ({ d, b: by.get(d.bill_id), t: at(d) })), folders: [...folders] };
}
const borrowRow = i => ({ d, b, t }) => `<li class="is-row"><div><span class="is-nm">${called(i, b)}</span><span class="is-sub">${esc(M.committee(d.committee)?.full || M.stopName([d.committee]) || d.committee)}${Number.isFinite(t) ? `, ${d.status === 'filed' ? 'filed ' : ''}${esc(M.date(t))}${b.year !== M.state().year ? ` ${b.year}` : ''}` : ''}</span></div>${openDoc(docOf(d), `the testimony on ${b.number}`)}</li>`;
function testimony(i) {
  const l = i.letters, x = toBorrow(i);
  return `${l.length ? capped(l, 'is-letters:' + i.slug, letter(i)) : none('No testimony yet this year.')}${x.docs.length ? `<section class="is-borrow"><h3>Earlier testimony to borrow from</h3>${capped(x.docs, 'is-docs:' + i.slug, borrowRow(i), 'is-list', 4)}</section>` : ''}${x.folders.length ? `<p class="is-folders">${x.folders.map(([f, b]) => `<a class="btn second small" href="https://drive.google.com/drive/folders/${encodeURIComponent(f)}" target="_blank" rel="noopener">Drive folder${x.folders.length > 1 && b ? ` of ${esc(b.number)}` : ''}${line('out', 22)}</a>`).join('')}</p>` : ''}`;
}
const testimonySays = i => { const open = i.letters.filter(x => x.job), n = i.letters.length - open.length, x = open[0], filed = n ? `${n} filed` : ''; return x ? [`${STATE[x.state] || x.state} by ${M.when(x.by)}`, open.length > 1 ? `${open.length - 1} more` : '', filed].filter(Boolean).join(', ') : n ? `${filed} this year` : 'None yet this year'; };

// ---------- line: messages, of all its bills, one line a bill ----------
const talksOf = i => i.bills.map(b => { const l = M.talk(b.number); return l.length ? { n: b.number, t: l[l.length - 1], more: l.length - 1 } : null; }).filter(Boolean).sort((a, b) => b.t.at - a.t.at), said = t => String(t.text ?? t.raw?.body ?? '').replace(/\s+/g, ' ').trim(), by = t => t.who === M.me() ? 'You' : t.who;
const unread = i => { const nums = new Set(i.bills.map(b => b.number)); return M.unread().filter(t => nums.has(t.bill)).length; };
const messages = i => { const l = talksOf(i); return l.length ? capped(l, 'is-msg:' + i.slug, ({ n, t, more }) => `<li class="is-row"><a href="${esc(hrefOf(n, 'messages'))}" ${does('to', hrefOf(n, 'messages'))}><span class="is-nm"><b>${esc(by(t))}</b>, ${esc(M.when(t.at))}, on ${nb(esc(n))}</span><span class="is-sub">${esc(short(said(t), 180))}</span>${more ? `<span class="is-sub is-quiet">${few(more, 'message')} before it</span>` : ''}</a></li>`) : none('Nobody has written on its bills. A message is written on the bill it is about.'); };

// ---------- line: who decides next ----------
// The committees that have its living bills now: the chair first, then whoever has said something, then how many have not. A stand belongs to one bill, so the bill is named beside it.
const PAST = { floor: b => `${numBtn(b.number)} waits for the vote of the full ${esc(b.chamber)}.`, final: b => `${numBtn(b.number)} is in conference: House and Senate must agree on one text.`, governor: b => `The Governor decides on ${numBtn(b.number)}.` };      // no committee has it any more
function benches(i) {
  const g = new Map(), floor = []; i.live.forEach(b => { const d = M.deciders(b.number); if (!d) { if (PAST[b.stage]) floor.push(b); return; } d.groups.forEach(x => { const o = g.get(x.code) || g.set(x.code, { code: x.code, bills: [], who: new Map() }).get(x.code); o.bills.push(b); x.members.forEach(m => { const p = o.who.get(m.id) || o.who.set(m.id, { id: m.id, role: m.role, says: [] }).get(m.id); if (m.stance?.v) p.says.push({ b, v: m.stance.v, x: m.stance }); }); }); });
  return { all: [...g.values()], floor };
}
const known = i => benches(i).all.reduce((n, g) => n + [...g.who.values()].filter(p => p.says.length).length, 0);
const legBtn = id => { const l = M.legislator(id); return l ? `<button type="button" class="p-go" ${does('page', 'legislator', id)}>${esc(l.name)}</button>` : ''; };
// While nobody of a committee has said anything it is one line; once somebody has, the chair and whoever spoke stand in rows.
function bench(g) {
  const l = [...g.who.values()], chairs = l.filter(p => p.role === 'Chair'), spoke = l.filter(p => p.says.length), has = g.bills.length > 4 ? few(g.bills.length, 'bill') : numList(g.bills.map(b => b.number)), name = esc(M.stopName([g.code]) || g.code), chair = chairs.length ? `. ${chairs.map(p => legBtn(p.id)).join(' and ')} ${chairs.length > 1 ? 'chair' : 'chairs'} it` : '';
  if (!spoke.length) return `<section class="is-bench is-still"><p><b>${name}</b> has ${has}${chair}.</p></section>`;
  const rows = chairs.concat(spoke.filter(p => p.role !== 'Chair').sort((a, b) => !!b.role - !!a.role)), rest = l.length - rows.length, row = p => `<li><span>${legBtn(p.id)}${p.role ? `, ${p.role === 'Chair' ? 'chairs it' : 'vice chair'}` : ''}</span><b>${p.says.length ? p.says.map(s => `${esc(M.STANCE[s.v])}${g.bills.length > 1 ? ` on ${nb(esc(s.b.number))}` : ''}`).join(', ') : 'Not known yet'}</b></li>`;
  return `<section class="is-bench"><p><b>${name}</b> has ${has}.</p><ul>${rows.map(row).join('')}</ul>${rest > 0 ? `<p class="is-none">${rest === 1 ? 'One other member has' : `${rest} other members have`} not said yet.</p>` : ''}</section>`;
}
// Its talks: the ones kept on its bills, and the ones kept on the issue itself, which are read when the line opens.
const issueTalks = i => ask(`is-talks:${i.row.id}`, async () => { const l = await DB.conversations({ billId: null, issueIds: [i.row.id] }).catch(() => []); if (!DEMO) l.forEach(r => { if (r?.id && r.legislator_id) { S.chairAsks ||= []; if (!S.chairAsks.some(x => x.id === r.id)) S.chairAsks.push(r); } }); return l; });
function partners(i) {
  const l = W.partners(i.row), edit = r => does('leaf', 'issue-partner', `${i.slug}${r ? `|${r.id}` : ''}`), on = r => { const b = r.bill_id && M.bills().find(x => x.id === r.bill_id); return b ? nb(esc(b.number)) : 'the whole issue'; };
  const rows = (l || []).slice().sort((a, b) => b.session_year - a.session_year || W.PARTNER.findIndex(p => p[0] === a.stance) - W.PARTNER.findIndex(p => p[0] === b.stance) || a.partner_name.localeCompare(b.partner_name));
  return `<section class="is-partners"><h3>Partners</h3>${l === null ? none('One moment.') : l === undefined ? none('Where partners stand could not be read. Open this page again in a moment.') : rows.length ? capped(rows, 'is-pp:' + i.slug, r => `<li class="is-row"><button type="button" ${edit(r)}><span class="is-nm"><b>${esc(r.partner_name)}</b></span><span class="is-sub">${esc(W.PARTNER.find(p => p[0] === r.stance)?.[1] || 'Not known')}, ${on(r)}, ${r.session_year}${r.note ? `. ${esc(short(r.note, 160))}` : ''}</span></button></li>`) : none('No partner’s position is written down yet.')}<p><button type="button" class="btn second small" ${edit()}>${line('plus', 22, 3)}Add a partner</button></p></section>`;
}
function decides(i) {
  issueTalks(i); const g = benches(i), ids = new Set(i.notes.map(t => t.id));
  const free = g.all.length > 0, still = free && !known(i);
  return `${free ? '<h3>Where they stand</h3>' : ''}${g.all.map(bench).join('')}${still ? `<p class="is-none">Nobody has told us yet where they stand. It is written down on the bill: ${[...new Set(g.all.flatMap(x => x.bills.map(b => b.number)))].slice(0, 4).map(n => numBtn(n, 'decides')).join(', ')}.</p>` : ''}${g.floor.map(b => `<p class="is-floor">${PAST[b.stage](b)}</p>`).join('')}${g.all.length || g.floor.length ? '' : none(i.live.length ? 'No committee has one of its bills now.' : 'None of its bills is alive, so nobody decides on it now.')}
    <section class="is-said"><h3>Talks with legislators</h3>${T.block(`issue:${i.slug}`, T.talks(t => ids.has(t.id)))}</section>${partners(i)}`;
}
const decidesSays = i => { const x = benches(i), g = x.all, n = known(i), up = x.floor[0]?.stage; return !g.length && up ? up === 'floor' ? `The full ${x.floor[0].chamber}` : up === 'final' ? 'House and Senate, in conference' : 'The Governor' : g.length ? `${g.length > 2 ? few(g.length, 'committee') : M.list(g.map(x => M.stopName([x.code])))}. ${n ? `We know where ${n === 1 ? 'one member stands' : `${n} members stand`}` : 'No stand known yet'}` : 'Nobody for now'; };

// ---------- line: goal and history ----------
// What happened on its bills, newest first: decisions with their votes, hearings, testimony filed, votes of a full chamber, law or veto, what the team wrote down, talks.
const logs = i => ask(`is-log:${i.row.id}:${i.bills.length}`, async () => Object.fromEntries(await Promise.all(i.bills.concat(i.earlier).map(async b => [b.id, await DB.timeline(b.id).catch(() => [])]))));
const votes = o => { const t = String(o?.report || ''), y = /(\d+)\s+Ayes?\b/i.exec(t), n = /(\d+)\s+No(?:es|e)?s?\b/i.exec(t); return y ? `, ${y[1]} yes${n ? `, ${n[1]} no` : ''}` : ''; }, OUT = { passed: ['passed'], passed_amended: ['passed', ' with changes'], deferred: ['stopped'], recommitted: ['sent', ' back to a committee'] }, did = (o, b) => { const [a, z = ''] = OUT[o.outcome] || ['decided on']; return `${a} ${numBtn(b.number)}${z}`; };
function events(i, log) {
  const bs = i.bills.concat(i.earlier), of = new Map(bs.map(b => [b.id, b])), l = [], now = M.now(), cm = c => esc(M.stopName(String(c || '').split(/[/,]/).map(x => x.trim()).filter(Boolean)) || c || 'A committee'), put = (t, b, html) => { if (Number.isFinite(t) && t <= now) l.push({ t, html }); }, n = b => numBtn(b.number);
  // One result can stand on two hearing rows (the decision was put off): it is told once, by bill, day, committee and result.
  const told = new Set(); Object.values(S.outcomes || {}).forEach(o => { const b = of.get(o.bill_id), t = M.toT(o.reported_at || o.scheduled_at), k = b && [b.id, M.dayOf(t), o.committee, o.outcome].join('|'); if (b && !told.has(k) && told.add(k)) put(t, b, `${cm(o.committee)} ${did(o, b)}${votes(o)}`); });
  (S.hearings || []).forEach(h => { const b = of.get(h.bill_id); if (b && h.status !== 'cancelled' && !S.outcomes?.[h.id]) put(M.toT(h.scheduled_at), b, `${cm(h.committee)} heard ${n(b)}, no result yet`); });
  bs.forEach(b => (S.drafts?.[b.id] || []).filter(d => d.status === 'filed').forEach(d => put(M.toT(d.filed_at || d.updated_at), b, `${d.filed_by ? esc(big(d.filed_by === M.meId() ? 'you' : M.nameOfId(d.filed_by) || 'Somebody')) : 'We'} filed testimony on ${n(b)} for ${cm(d.committee)}`)));
  Object.entries(log || {}).forEach(([id, rows]) => { const b = of.get(id); if (!b) return; rows.forEach(a => { const t = String(a.title || ''), at = M.toT(a.occurred_at), who = a.advocate_id ? a.advocate_id === M.meId() ? 'You' : M.nameOfId(a.advocate_id) : '';
    if (a.source === 'auto' || a.type === 'status_auto') { const ch = /senate/i.test(a.details || '') ? 'Senate' : /house/i.test(a.details || '') ? 'House' : ''; // The Senate writes "Report adopted; Passed Third Reading", the House begins with it.
      const full = /\bPassed Third Reading/i.test(t), ay = full && /Ayes?,\s*(\d+)/i.exec(t), no = full && /Noes?,\s*(\d+)/i.exec(t), say = full ? `passed the full ${ch || 'chamber'}${/as amended/i.test(t) ? ' with changes' : ''}${ay && no ? `, ${ay[1]} yes, ${no[1]} no` : ''}` : /^Act \d+|became law|signed into law/i.test(t) ? 'became law' : /veto/i.test(t) ? 'was vetoed' : /^Carried over to (\d{4})/i.test(t) ? `was carried over to ${/(\d{4})/.exec(t)[1]}` : ''; if (say) put(at, b, `${n(b)} ${say}`); }
    else if (a.type !== 'testimony') put(at, b, `${n(b)}: ${esc(t)}${who ? `, ${esc(who)}` : ''}`); }); });
  const seen = new Set(); i.notes.forEach(t => { const k = t.raw?.conversation_id || t.id; if (seen.has(k)) return; seen.add(k); if (t.leg) put(t.at, null, `${esc(M.talkers(t.inIt))} talked with ${legBtn(t.leg)}${t.bill ? ` about ${numBtn(t.bill)}` : ''}`); });
  return l.sort((a, b) => b.t - a.t);
}
/** what became of it in the session before: its bills of that year, and how far this year's got then */
function lastYear(i) {
  const y = M.state().year - 1, l = i.earlier.filter(b => b.year === y).map(b => `${numBtn(b.number)} ${b.stage === 'law' ? 'became law' : b.stage === 'stopped' ? esc((b.why || 'stopped').replace(/^./, c => c.toLowerCase())) : 'did not get through'}`);
  i.bills.forEach(b => { const o = Object.values(S.outcomes || {}).filter(x => x.bill_id === b.id && new Date(x.scheduled_at).getFullYear() === y).sort((a, c) => String(c.scheduled_at).localeCompare(String(a.scheduled_at)))[0]; if (o) l.push(`${esc(M.stopName(String(o.committee).split('/')) || o.committee)} ${did(o, b)}`); });
  return l;
}
function history(i) {
  const g = i.row.goal, key = 'is-goal:' + i.slug, edit = K.open.has(key), log = logs(i), l = events(i, log), was = lastYear(i), y = M.state().year - 1, out = i.row.outlook;
  return `<section class="is-goal"><h3>Our goal for ${W.next()}</h3>${edit ? `${W.goalForm(i.row, () => { K.open.delete(key); APP.redraw(); })}<p><button type="button" class="btn second small" ${does('is-open', key)}>Cancel</button></p>` : `${g ? `<p class="is-big">${whole(g)}</p>` : none('Nobody has written it down yet.')}<p><button type="button" class="btn second small" data-key="${esc(key)}" ${does('is-open', key)}>${line('pen', 22, 2.6)}${g ? 'Change the goal' : 'Write the goal'}</button> <span class="is-quiet">Only we see it</span></p>`}</section>
    <section class="is-last"><h3>Last year, ${y}</h3>${was.length ? `<ul class="is-plain">${was.map(t => `<li>${t}</li>`).join('')}</ul>` : out ? `<p>${whole(out)}</p>` : none('Nothing is on record.')}</section>
    <section class="is-time"><h3>What happened</h3>${log === null ? none('One moment.') : `${l.length ? capped(l, 'is-tl:' + i.slug, e => `<li><span>${esc(dayWas(e.t))}</span><p>${e.html}</p></li>`, 'is-tl', 8) : none('Nothing has happened on its bills yet.')}${log === undefined ? none('Some of it could not be read. Open this page again in a moment.') : ''}`}</section>
    ${i.about || W.topics(i.row).length ? `<section class="is-about"><h3>What it is</h3>${i.about ? `<p>${whole(i.about)}</p>` : ''}<p class="is-quiet">${esc(M.list(W.topics(i.row)))}</p></section>` : ''}`;
}

// ---------- the page ----------
const count1 = i => { const n = i.live.length, risk = new Set(C.atRisk().map(r => r.b)), r = i.live.filter(b => risk.has(b)).length; const law = i.bills.filter(b => b.stage === 'law').length; return [n || !law && !i.stopped.length ? `${n} alive` : '', law ? `${law} became law` : '', r ? `${r} at risk` : '', i.stopped.length ? `${i.stopped.length} stopped` : ''].filter(Boolean).join(', '); };
const linesOf = i => [
  { key: 'bills', name: 'Bills', say: () => i.bills.length ? count1(i) : 'None this year', draw: () => bills(i) },
  { key: 'testimony', name: 'Testimony', say: () => testimonySays(i), draw: () => testimony(i) },
  { key: 'points', name: 'Talking points', say: () => i.points.length ? `${i.points.length} ready` : i.fromBills.length ? `None of its own, ${i.fromBills.length} on its bills` : 'None yet', draw: () => points(i) },
  { key: 'messages', name: 'Messages', mark: () => unread(i) || false, say: () => { const x = talksOf(i)[0]; return x ? `${by(x.t)}, ${M.when(x.t.at)}: “${short(said(x.t), 60)}”` : 'None yet'; }, draw: () => messages(i) },
  { key: 'decides', name: 'Who decides next', say: () => decidesSays(i), draw: () => decides(i) },
  { key: 'goal', name: 'Goal and history', say: () => i.row.goal ? short(i.row.goal, 80) : 'No goal written yet', draw: () => history(i) }];
// Between two sessions the job is to get the issue ready: six answers, then an admin's yes.
function ready(i) {
  const p = W.prep(i.row), own = W.owner(i.row), mine = W.works(i.row), y = W.next(), open = (say, cls = 'main') => `<button type="button" class="btn ${cls}" ${does('leaf', 'issue-prep', i.slug)}>${say}${line('next', 28)}</button>`;
  if (p.state === 'approved') return `<aside class="is-job done"><h3>Ready for ${y}</h3><p>${esc(p.by || 'An admin')} has said yes.</p>${open('See the answers', 'second')}</aside>`;
  if (p.state === 'ready') return `<aside class="is-job ${M.admin() ? 'today' : 'mate'}"><h3>${M.admin() ? `Say yes to it for ${y}` : 'It waits for an admin’s yes'}</h3><p>${own ? `${esc(own === M.me() ? 'You' : own)} answered everything.` : 'Everything is answered.'}</p>${open(M.admin() ? 'Read the answers' : 'See the answers', M.admin() ? 'main' : 'second')}</aside>`;
  return `<aside class="is-job ${mine ? 'later' : 'mate'}"><h3>Get it ready for ${y}</h3><p>${p.state === 'sent_back' ? `${esc(p.by || 'An admin')} asked for a change` : `${p.done} of ${p.of} are answered`}${p.first ? `. Next: ${esc(p.first.name.replace(/^./, c => c.toLowerCase()))}` : ''}</p>${open(mine ? p.done ? 'Go on' : 'Begin' : 'See the answers', mine ? 'main' : 'second')}</aside>`;
}
function facts(i) {
  const r = i.row, x = i.slug, own = W.owner(r), help = W.helpers(r).map(p => p === M.me() ? 'you' : p), small = (say, press, more = '') => `<button type="button" class="btn second small" ${more} ${does(...press)}>${say}</button>`;
  return [small(`${own ? `${own === M.me() ? 'You own it' : `${esc(own)} owns it`}` : 'Nobody owns it'}${help.length ? `, ${help.length > 2 ? `${help.length} help` : `${esc(M.list(help))} ${help.length > 1 || help[0] === 'you' ? 'help' : 'helps'}`}` : ''}`, ['leaf', 'issue-who', x]),
    !own && M.admin() ? small('Take it', ['issue-take', x]) : '',
    W.runs(r) ? U.menu(`issue-pos:${x}`, W.posSays(r), () => W.POS.map(p => ({ say: p[1], now: (r.stance || '') === p[0] ? 'Now' : '', press: ['issue-position', x, p[0]], away: !p[0] }))) : `<span class="is-fact">${esc(W.posSays(r))}</span>`,
    !W.owns(r) && !W.helps(r) ? small(W.follows(r) ? `${line('tick', 20, 3.4)}Following` : 'Follow', ['issue-follow', x], `aria-pressed="${W.follows(r)}"`) : '',
    U.menu(`issue-more:${x}`, 'This issue', () => [{ say: 'Change the words', press: ['leaf', 'issue-words', x] }, ...(W.between() ? [] : [{ say: `Get it ready for ${W.next()}`, press: ['leaf', 'issue-prep', x], admin: true }]), { say: 'Copy the link', press: ['copy', APP.link()] }, { say: 'What it belongs with', press: ['leaf', 'setup-issue', r.id], admin: true }, { say: 'Join it with another', press: ['leaf', 'setup-join', r.id], admin: true }, { say: 'Put it away', press: ['leaf', 'setup-archive', r.id], admin: true, away: true }])].filter(Boolean);
}
function draw(el, at) {
  W.restore(); const i = M.issue(at.a), one = i.live.length === 1, between = W.between(), x = between ? null : first(i), c = between ? '' : ahead(i, x), wait = W.waiting(i.row), w = LIST.where('bills/issues', i.slug), go = (by, say) => { const k = LIST.step('bills/issues', i.slug, by); return k ? `<a class="is-step" href="#issue/${esc(k)}" ${does('to', `#issue/${k}`)}>${say}</a>` : ''; };
  L.page(el, { kind: 'issue', a: i.slug, name: i.name, way: w ? `<span class="is-way"><span>${w.n} of ${w.of}</span>${go(-1, 'Previous')}${go(1, 'Next')}</span>` : '',
    html: `<span class="is-answer">${answer(i)}</span>.${c ? ` ${c}` : ''}`, facts: facts(i), job: between ? ready(i) : field(x, one),
    under: wait ? `<p class="is-held">${big(wait.says)}: a change waits for an admin’s yes.${wait.mine ? ` <button type="button" class="p-go" ${does('issue-withdraw', wait.id)}>Take it back</button>` : ''}</p>` : '', lines: linesOf(i), first: 'bills' });
  const h = $('.ln-head h1.d', el); if (h) h.innerHTML = whole(i.name);
  $$('textarea', el).forEach(K.grow);
}
APP.page('issue', { of: 'bills', name: a => M.issueOf(a) || 'Issue', may: a => !!M.issue(a), draw });

// ---------- what can be done ----------
const cur = () => M.issue(APP.arg), view = () => $('.view:not([hidden])'), focus = sel => { const x = $(sel, view()); if (x) { x.focus({ preventScroll: true }); x.scrollIntoView({ block: 'nearest' }); } };
const redraw = sel => { APP.draw(); if (sel) focus(sel); };
const pt = k => `.is-pt[data-i="${k}"]`, penOf = k => `${pt(k)} [data-do=is-change]`;
const change = fn => APP.change(fn, { stay: true });
const closeEdit = slug => { delete K.drafts[ed(slug)]; delete K.drafts[ed(slug) + ':text']; };
const boxFocus = () => { const t = $('.is-ta', view()); if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); t.scrollIntoView({ block: 'nearest' }); } };
let saving = false;                                                                        // two presses of Save never add a point twice
// The box stays, with its words, until the save has gone through.
async function save(fn, done) { if (saving) return; saving = true; try { const e = await change(fn); if (e) done(); else boxFocus(); } finally { saving = false; } }
Object.assign(APP.verbs, {
  'is-open': key => { K.open.has(key) ? K.open.delete(key) : K.open.add(key); redraw(`[data-key="${CSS.escape(key)}"]`); },
  // A half-written new point is kept while another is changed; only Cancel throws words away.
  'is-new': slug => { closeEdit(slug); K.open.add(adding(slug)); APP.draw(); boxFocus(); },
  'is-change': k => { const i = cur(); closeEdit(i.slug); K.open.delete(adding(i.slug)); K.drafts[ed(i.slug)] = JSON.stringify({ i: +k, was: i.points[+k] }); APP.draw(); boxFocus(); },
  'is-cancel': slug => { const i = cur(), k = editing(slug, i.points); if (k < 0) { K.open.delete(adding(slug)); delete K.drafts[adding(slug) + ':text']; } else closeEdit(slug); redraw(k < 0 ? '[data-do=is-new]' : penOf(k)); },
  'is-save': slug => {
    const i = cur(), k = editing(slug, i.points); if (k < 0) return; const t = (words(ed(slug)) ?? i.points[k]).trim(); if (!t) return boxFocus();
    const done = () => { closeEdit(slug); APP.draw(); focus(penOf(k)); };
    if (t === i.points[k]) done(); else save(() => A.editPoint(i.name, k, t), done);
  },
  'is-keep': slug => { const i = cur(), t = (words(adding(slug)) || '').trim(); if (!t) return boxFocus(); save(() => A.addPoint(i.name, t), () => { K.open.delete(adding(slug)); delete K.drafts[adding(slug) + ':text']; APP.draw(); focus(pt(i.points.length)); }); },
  'is-drop': async k => { const i = cur(); closeEdit(i.slug); await change(() => A.dropPoint(i.name, +k)); focus('.is-points h3'); },
  // The points slide from where they stood to where they now stand.
  'is-move': async (from, to) => {
    from = +from; to = +to; const i = cur(), old = $$('.is-pt', view()).map(x => x.getBoundingClientRect().top), how = document.activeElement?.title;
    if (!await change(() => A.movePoint(i.name, from, to))) return;
    const order = old.map((_, k) => k); order.splice(to, 0, order.splice(from, 1)[0]);
    focus(pt(to)); const same = how && $$(`${pt(to)} .is-tool`, view()).find(x => x.title === how); if (same) same.focus({ preventScroll: true });
    if (!APP.calm.matches) $$('.is-pt', view()).forEach((x, k) => { const dy = old[order[k]] - x.getBoundingClientRect().top; if (dy) { if (k === to) x.classList.add('moving'); x.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 220, easing: APP.EASE }).finished.then(() => x.classList.remove('moving'), () => {}); } });
  },
});
document.addEventListener('input', ev => { const t = ev.target; if (t.classList?.contains('is-ta')) $('.is-left', t.parentElement).textContent = near(t.value); });
// In the box: Enter saves, Shift and Enter starts a line, Escape leaves it as it was.
document.addEventListener('keydown', ev => { const t = ev.target; if (!t.classList || !t.classList.contains('is-ta')) return;
  if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); APP.verbs['is-cancel'](t.dataset.is); }
  else if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); ev.stopImmediatePropagation(); APP.verbs[t.dataset.draft.startsWith('is-add') ? 'is-keep' : 'is-save'](t.dataset.is); } }, true);
