// An issue's page: how this work is going this year, and what is next. Its bills by where they are now, the talking points the team keeps, and what goes with them.
import * as M from './m.js';
import * as A from './act.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { PAGE as P } from './page.js';
import { six } from './links.js';
import { markOf } from './bills.js';

const { esc, does, line, nb } = K, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const few = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`, big = s => s.charAt(0).toUpperCase() + s.slice(1);
const SHOWN = 8;                                                                          // a longer list shows its first part
const whole = t => esc(t).replace(/e-cigarettes?/gi, m => nb(m));                             // never broken at its hyphen
const numList = l => { const x = l.map(n => nb(esc(n))); return x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}`; };
// The number never starts a line alone: it goes with the name's last word.
const tied = (name, n) => { const w = name.split(' '), z = w.pop(); return `${w.length ? whole(w.join(' ')) + ' ' : ''}<span class="nb">${esc(z)}, <b>${esc(n)}</b></span>`; };
// A link, not a button, so that a long name in a sentence wraps as words do.
const billBtn = n => `<a class="p-go is-link" href="#bill/${esc(n.replace(' ', ''))}" ${does('leaf', 'bill', n)}>${tied(M.bill(n).name, n)}</a>`;
const dayAt = t => M.dayOf(t) > 1 ? M.date(t) : M.day(t);
const house = n => { const b = M.bill(n); return esc(M.stopName(b.at) || `The ${b.chamber}`); };
const sec = (title, html, cls) => `<section class="${cls}"><h2 class="pg-h">${title}</h2>${html}</section>`;
const watched = b => b.position === 'm';
const toggle = (key, on, words) => `<button type="button" class="is-more" data-key="${esc(key)}" aria-expanded="${on}" ${does('is-open', key)}>${words}${line(on ? 'up' : 'down', 24)}</button>`;
// The first part of a long list, and the way to the rest.
const capped = (l, key, each, tag = 'ul', cls = '') => { const all = K.open.has(key); return `<${tag}${cls ? ` class="${cls}"` : ''}>${(all ? l : l.slice(0, SHOWN)).map(each).join('')}</${tag}>${l.length > SHOWN ? toggle(key, all, all ? 'Show fewer' : `Show all ${l.length}`) : ''}`; };

// ---------- the answer ----------
function answer(i) {
  const live = i.live.filter(b => b.stage !== 'governor'), n = live.length, gov = i.live.length - n, law = i.bills.filter(b => b.stage === 'law').length;
  if (!i.bills.length) return i.earlier.length ? 'No bills on this yet this year' : 'No bills on this yet';
  if (!n) return gov ? `${gov === 1 ? 'One bill' : `${gov} bills`} with the Governor` : law ? `${law === 1 ? 'One bill' : `${law} bills`} became law` : M.season().over ? 'The session is over' : 'Nothing is alive this year';
  if (live.every(watched)) return n === 1 ? 'One bill alive, to monitor' : `${n} bills alive, ${nb('we monitor all')}`;
  // None has a hearing: that matters more than how far they have come.
  if (live.every(b => !watched(b) && b.stage === 'second' && !b.heard && !b.promised && !M.hearingsOf(b.number).length)) return n === 1 ? 'One bill alive, no hearing yet' : `${n} bills alive, ${nb('none has a hearing yet')}`;
  const sen = i.senate.filter(b => b.stage !== 'governor'), hou = i.house.filter(b => b.stage !== 'governor');
  if (n === 1) return `One bill alive, ${i.final.length ? 'in conference' : `in the ${hou.length ? 'House' : 'Senate'}`}`;
  const all = k => k === n ? (n === 2 ? 'both' : 'all') : `${k === 1 ? 'one' : k} of them`, h = sen.filter(b => b.number[0] === 'H').length, s = hou.filter(b => b.number[0] === 'S').length, head = `${n} bills alive, `, tail = t => head + nb(t);
  if (i.final.length) return tail(`${all(i.final.length)} in conference`);
  if (h) return tail(`${all(h)} past the House`);
  if (s) return tail(`${all(s)} past the Senate`);
  return head + (hou.length && sen.length ? 'none past its first chamber' : `${n === 2 ? 'both' : 'all'} still in the ${hou.length ? 'House' : 'Senate'}`);
}
// What has to happen first, who does it, and by when: said as something somebody does.
const DOES = { ask: ['asks', 'ask'], vote: ['asks', 'ask'], file: ['files testimony on', 'file testimony on'], late: ['files testimony on', 'file testimony on'], check: ['says if testimony was filed on', 'say if testimony was filed on'], write: ['finishes the letter on', 'finish the letter on'], fix: ['fixes the letter on', 'fix the letter on'],
  approve: ['approves the letter on', 'approve the letter on'], second: ['takes a second look at the letter on', 'take a second look at the letter on'], position: ['chooses our position on', 'choose our position on'], assign: ['chooses who writes the letter on', 'choose who writes the letter on'] };
function comes(x) {
  if (!x) return '';
  const { bill: b, job: j, h } = x, n = b.number, hearing = h ? ` The hearing is ${nb(dayAt(h.at))} at ${nb(M.time(h.at))}.` : '';
  if (j && j.kind !== 'no') {
    const you = M.has(j), who = you ? 'You' : M.holder(j) || 'Somebody', several = / or /.test(who), verb = DOES[j.kind], d = M.due(j);
    const by = j.kind === 'check' ? '' : j.late ? `, late, accepted until ${nb(M.when(d.t))}` : `, by ${nb(M.when(d.t))}`, v = several ? `will ${verb[1]}` : you ? verb[1] : verb[0];
    return `${esc(who)} ${M.asking(j) ? `${v} ${house(n)} for a ${j.kind === 'vote' ? 'vote' : 'hearing'} on` : v} ${billBtn(n)}${by}.${hearing}`;
  }
  if (M.differ(b)) return `${billBtn(n)}: ${esc(M.eachSays(b))}.`;
  if (b.promised) return `A hearing is promised on ${billBtn(n)}.`;
  if (b.refused) return `${esc(M.answer(n).refused)}: ${billBtn(n)}.`;
  if (b.asked) return `${b.ask.byId === M.idOf(M.me()) ? 'You' : esc(b.ask.by)} asked for a ${b.heard ? 'vote' : 'hearing'} on ${billBtn(n)}, ${nb(dayAt(b.ask.at))}. No answer yet.`;
  if (h) return `${house(n)} hears ${billBtn(n)}, ${dayAt(h.at)} at ${nb(M.time(h.at))}.`;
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
  if (h) { const day = nb(`${dayAt(h.h.at)} at ${M.time(h.h.at)}`), of = h.bills.length > 4 ? few(h.bills.length, 'bill') : numList(h.bills); out.push(`The next hearing is ${i.hearings.length > 1 ? day : `<button type="button" class="p-go" ${does('leaf', 'hearing', h.h.id)}>${day}</button>`}${i.live.length > 1 ? `, for ${of}` : ''}.`); }
  // When the card beside it is the first request, that is said there, once; the next one stands in the list below.
  const said = f && (f.free || M.asking(f.x.job));
  if (open.length && !said) {
    const b = open[0], t = M.askDay(b.number), by = nb('by ' + M.date(t)), l = open.filter(x => M.askDay(x.number) === t), job = M.job(b.number), j = job && M.asking(job) ? job : null, n = nb(esc(b.number)), leads = !h && (!f || t < f.t);
    const who = j && (M.has(j) ? 'You ask' : `${esc(M.holder(j))} will ask`), free = b.leads.length ? '' : ' Nobody leads it.';
    out.push(l.length > 1 ? `${l.length > 3 ? few(l.length, 'bill') : numList(l.map(x => x.number))} still need ${it}, ${by}.` : leads ? `${n} comes first: ${j ? `${who} for a hearing ${by}` : `ask for a hearing ${by}`}.${free}` : j ? `${who} for ${it} for ${n} ${by}.` : `${n} still needs ${it}: ask ${by}.${free}`);
    if (l.length === 1 && free) out.push(`<button type="button" class="p-go is-take" ${does('lead', b.number)}>Lead this bill</button>`);
  }
  return out.length ? out.join(' ') : said || i.next && (i.next.job || f && f.n === i.next.bill.number) ? '' : comes(i.next);
}
function field(f, one) {
  if (!f) return ''; const { free, t, x } = f, at = one ? `<p class="is-where">${esc(M.answer(f.n).where)}</p>` : '';
  if (free) return `<aside class="is-job nobody"><h3>Nobody leads it</h3><p>${billBtn(free.number)}</p>${at}<div class="is-when">${K.pic(t, 72)}<p><b>Ask for a ${free.heard ? 'vote' : 'hearing'} by ${M.when(t)}</b></p></div><button type="button" class="btn main" ${does('lead', free.number)}>Lead this bill${line('plus', 28)}</button></aside>`;
  const j = x.job, mine = M.has(j), d = M.due(j), who = M.holder(j) || 'Somebody';
  // A request that can wait does not stand in Next Up yet, so it is done here, as on the bill's own page.
  const act = !mine ? '' : !M.asking(j) ? `<button type="button" class="btn main" ${does('job', j.id)}>Open it in Next Up${line('next', 28)}</button>` : M.mailed(j.id) ? K.sent(j, '', 'all') : `${K.withIt(j)}<div class="is-do">${K.main(j, 32, 'all')}<button type="button" class="btn second" ${does('finish', j.id)}>${esc(M.kind(j).second)}${line('tick')}</button></div>`;
  const by = j.kind === 'no' ? `Stops ${M.date(j.cap)}` : j.kind === 'check' ? `Heard ${M.when(j.start)}` : `${j.late ? 'Until' : 'By'} ${M.when(d.t)}`;
  return `<aside class="is-job ${mine ? M.toneOf(j) : 'mate'}"><h3>${mine ? `Yours: ${esc(M.kind(j).title.toLowerCase())}` : `${esc(who)} ${K.isDoing(j)}`}</h3><p>${billBtn(x.bill.number)}</p>${at}<div class="is-when">${K.pic(d.t, 72)}<p><b>${by}</b></p></div>${act}</aside>`;
}

// ---------- the bills ----------
function billLine(b) {
  const n = b.number, w = M.moveOf(n), j = w.job, tone = markOf(n);
  // A request says once what happened and who asks for what, never "ask" as an order to somebody whose job it is not.
  const asking = j && M.asking(j), lost = asking && M.lost(n), mine = j && M.has(j);
  const move = asking ? `${mine ? '<b>Yours:</b> ask' : `${esc(M.holder(j))} will ask`} for ${j.kind === 'vote' ? 'a vote' : lost ? 'a new one' : 'a hearing'} by ${M.when(M.due(j).t)}`
    : j ? (mine ? `<b>Yours:</b> ${esc(M.kind(j).title.toLowerCase())}` : `${esc(M.holder(j))} ${K.isDoing(j)}`)
      : watched(b) ? `We monitor it${b.leads.length ? `. ${esc(M.leadSays(b))}` : ''}` : esc(M.leadSays(b));
  const next = asking ? esc(lost ? M.lostSays(n) : M.answer(n).heard || 'No hearing yet') : watched(b) && !M.hearingsOf(n).length && b.stage === 'second' ? '' : K.next(n);
  const keep = s => s.replace(/by \w+ \d+ \w+/, t => nb(t));
  return `<li><button type="button" class="is-ln ${tone}" ${does('leaf', 'bill', n)}><i></i><span><span class="is-nm">${M.plain(b.name) === M.plain(M.issue(APP.arg)?.name || '') ? '' : `<b>${whole(b.name)}</b> `}<b class="nb">${esc(n)}</b></span><span class="is-sub">${next ? `${keep(next)}. ` : ''}${keep(move)}</span></span></button></li>`;
}
const chamber = (title, l, key, cls) => l.length ? `<section class="is-ch ${cls || ''}"><h2 class="pg-h">${title}</h2>${capped(l, key, billLine)}</section>` : '';
// said: the one bill is already told at the top, so it is not listed again.
function bills(i, said) {
  const k = part => `is-all:${i.slug}:${part}`, gov = i.live.filter(b => b.stage === 'governor'), going = l => l.filter(b => b.stage !== 'governor'), law = i.bills.filter(b => b.stage === 'law');
  const quiet = (title, l, part, why) => l.length ? `<section class="is-stopped"><h2>${title}</h2>${capped(l, k(part), b => `<li><button type="button" class="is-st" ${does('leaf', 'bill', b.number)}><span><b>${whole(b.name)}</b> <span class="nb">${esc(b.number)}</span></span>${why ? `<span>${esc(why(b))}</span>` : ''}</button></li>`)}</section>` : '';
  const year = M.state().year, when = year && year < new Date().getFullYear() ? `Stopped in ${year}` : 'Stopped this year';
  const both = going(i.senate).length + going(i.house).length;
  return `${!said && both ? `<div class="is-both">${chamber('In the Senate', going(i.senate), k('s'))}${chamber('In the House', going(i.house), k('h'))}</div>` : ''}${said ? '' : chamber('In conference between both', i.final, k('f'), 'is-final') + chamber('With the Governor', gov, k('g'), 'is-final')}${quiet('Became law', law, 'law')}${quiet(when, i.stopped, 'st', b => b.why || 'It did not get through')}`;
}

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
  const shown = all ? sets : sets.slice(0, 1), from = l => l.slice(0, 3).map(n => `<a class="p-go is-link nb" href="#bill/${esc(n.replace(' ', ''))}" ${does('leaf', 'bill', n)}>${esc(n)}</a>`).join(', ') + (l.length > 3 ? ` and ${l.length - 3} more` : '');
  const theirs = shown.map(o => `<div class="is-bp"><p>From ${from(o.bills)}</p><ul>${o.l.map(t => `<li>${whole(t)}</li>`).join('')}</ul></div>`).join('') + (sets.length > 1 ? toggle(key, all, all ? 'Show fewer' : `Show all ${more.length}`) : ''), whole1 = pts.concat(sets.flatMap(o => o.l));
  return `<section class="is-points"><div class="is-top"><h2 class="pg-h" tabindex="-1">Talking points</h2>${whole1.length ? `<button type="button" class="p-copy is-copy" ${does('copy', whole1.join('\n'))}><span>Copy all</span><i>${line('sheets', 24, 2.4)}</i></button>` : ''}</div>${pts.length ? `<ol>${items}</ol>` : ''}${(w => w.length ? `<ul class="is-waits">${w.map(t => `<li>${whole(t)}<span class="p-waits">Waits for an admin’s yes in Staff&nbsp;v6</span></li>`).join('')}</ul>` : '')(M.pointsWaiting('issue', i.row, pts))}${theirs}<div class="is-foot">${foot}</div></section>`;
}

// ---------- what goes with them ----------
// One hearing is told in the sentence at the top and on its bills already; the list is for several.
function hearings(i) {
  const names = l => l.slice(0, 5).map(n => `<span>${whole(M.bill(n).name)}, <b class="nb">${esc(n)}</b></span>`).join('') + (l.length > 5 ? `<span>and ${l.length - 5} more</span>` : '');
  return i.hearings.length < 2 ? '' : sec('Hearings', capped(i.hearings, `is-all:${i.slug}:hear`, ({ h, bills: l }) => `<button type="button" class="is-hear" ${does('leaf', 'hearing', h.id)}><b>${big(dayAt(h.at))}, ${nb(M.time(h.at))}</b><span>${esc(M.stopName(h.by))}</span>${names(l)}</button>`, 'div', 'is-list'), 'is-hearings');
}
function letter(x) {
  const n = x.bill, mine = x.job && M.has(x.job), filed = !x.job, tone = filed ? 'done' : markOf(n);      // the letter's own state, not the bill's
  const go = filed ? does('leaf', 'past', K.letterKey(n, x.past)) : mine ? does('job', x.job.id) : does('leaf', 'bill', n);
  const who = x.who === M.me() ? 'you' : esc(x.who || 'no lead');
  return `<li><button type="button" class="is-ln is-let ${tone}" ${go}><i></i><span><span class="is-nm"><b>${whole(M.bill(n).name)}</b> <b class="nb">${esc(n)}</b></span><span class="is-sub">${filed ? `Filed to ${esc(x.to)}` : esc(x.state)}, ${who}</span></span></button></li>`;
}
function testimony(i) {
  const l = i.letters, more = l.length - SHOWN, key = 'is-letters:' + i.slug, all = K.open.has(key);
  return sec('Testimony this year', l.length ? `<ul>${(all ? l : l.slice(0, SHOWN)).map(letter).join('')}</ul>${more > 0 ? toggle(key, all, all ? 'Show fewer' : `Show all ${l.length}`) : ''}` : '<p class="is-none">No letters yet</p>', 'is-letters');
}
function leads(i) {
  const n = i.live.length; if (!n) return '';
  const what = p => n === 1 ? '' : p.bills.length === n && n > 2 ? `all ${n}` : p.bills.length > 4 ? few(p.bills.length, 'bill') : numList(p.bills);
  const free = i.noLead, shown = free.slice(0, 6);
  return sec('Who leads', `${i.leads.length ? `<div class="is-list">${i.leads.map(p => `<button type="button" class="is-who" ${does('leaf', 'person', p.who)}><b>${p.who === M.me() ? 'You' : esc(p.who)}</b><span>${what(p)}</span></button>`).join('')}</div>` : ''}${free.length ? `<p class="is-nolead">${n === 1 ? 'Nobody leads it yet' : `Nobody leads ${shown.map(b => billBtn(b.number)).join(free.length > shown.length ? ', ' : ' or ')}${free.length > shown.length ? ` or ${free.length - shown.length} more` : ''}`}</p>` : ''}${i.leads.length || free.length ? '' : '<p class="is-none">Nobody leads these yet</p>'}`, 'is-leads');
}
function notes(i) {
  if (!i.notes.length) return '';
  const key = 'is-notes:' + i.slug, all = K.open.has(key), more = i.notes.length - 3, l = all ? i.notes : i.notes.slice(0, 3);
  // A note about no one legislator does not head itself "not listed yet".
  const items = l.map(t => K.notesOf([t], t.leg ? '' : 'leg').replace(/^<ul class="p-notes">/, '').replace(/<\/ul>$/, '')).join('');
  return sec('Talks with legislators', `<ul class="p-notes">${items}</ul>${more > 0 ? toggle(key, all, all ? 'Show fewer' : few(more, 'more note')) : ''}`, 'is-said');
}

function draw(el) {
  const i = M.issue(APP.arg); if (!i) return;
  const x = first(i), c = ahead(i, x), one = i.live.length === 1, f = field(x, one), dead = !i.live.length, told = one && (!!f || c.includes('href="#bill/')), listed = !told && !one;      // a few bills say all of it themselves, right below
  P.draw(el, P.back('Bills') + P.link(), `<header class="is-head${f ? ' with' : ''}"><h1 class="d">${whole(i.name)}</h1><div class="is-say"><h2 class="d is-answer${dead ? ' none' : ''}">${answer(i)}</h2>${c && !(listed && i.live.length < 5) ? `<p class="is-next">${c}</p>` : ''}</div>${f}</header>
    <div class="is-bills">${bills(i, told)}</div>
    <div class="pg-two is-two is-lead"><div class="is-main">${points(i)}</div><div class="is-side">${leads(i)}</div></div>
    <div class="pg-two is-two"><div class="is-main">${testimony(i)}${notes(i)}</div><div class="is-side">${hearings(i)}</div></div>
    <p class="is-six"><a href="${esc(six('issue', i.row.id, M.DEMO))}" target="_blank" rel="noopener">Open this issue in Staff v6<span class="sr">, opens in a new tab</span></a></p>`);
}
APP.views.issue = { draw };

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
  'is-drop': async k => { const i = cur(); closeEdit(i.slug); await change(() => A.dropPoint(i.name, +k)); focus('.is-points h2'); },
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
