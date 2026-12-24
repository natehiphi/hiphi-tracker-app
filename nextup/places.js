// Everything tucked away, each drawn in the side leaf. PLACES[id](arg) returns { title, sub, tone, html, after(el) }; the facts all come from M.
// What a person has half typed or opened lives in drafts and open, so a redraw never loses it.
import * as M from './m.js';
import * as A from './act.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { outcome } from './road.js';
import { can } from './can.js';
import { typed, store, saveStore, mine } from './keep.js';
import * as F from './fetched.js';
const { esc, does, line } = K;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
// What is typed in any box here is kept until it is saved, also through a reload and a lost sign-in (keep.js).
const mem = {}, drafts = new Proxy(mem, { get: (o, k) => k in o ? o[k] : typeof k === 'string' ? typed('d:' + k) || undefined : undefined, set: (o, k, v) => { o[k] = v; if (typeof v === 'string' || v == null) typed('d:' + k, v || ''); return true; }, deleteProperty: (o, k) => { delete o[k]; if (typed('d:' + k)) typed('d:' + k, ''); return true; } }), open = new Set(); let cur = null;
const may = j => M.may ? M.may(j) : M.has(j);                          // who may do it; M.has is whose list it is on
const big = s => s.charAt(0).toUpperCase() + s.slice(1), you = who => who === M.me() ? 'You' : who, few = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const PLACES = APP.places;
const place = (id, f) => { PLACES[id] = arg => { cur = { id, arg }; return f(arg); }; };

// ---------- drawing the open leaf again when only this file's own state changed ----------
// On a page of its own the same pieces stand outside the leaf: then the page is drawn again.
const root = () => APP.leafOpen ? $('#leaf') : $('.view:not([hidden])');
function again(focus) {
  if (!APP.leafOpen) { APP.draw(); if (focus) land(focus); return; }
  const el = $('#leaf'), p = PLACES[cur.id](cur.arg), body = $('.leaf-body', el), sub = $('.leaf-sub', el), y = body.scrollTop;
  $('#leaf-title').innerHTML = p.title; if (sub) sub.innerHTML = p.sub || ''; body.innerHTML = p.html; body.scrollTop = y; if (p.after) p.after(el); APP.room(); if (focus) land(focus);
}
const land = sel => queueMicrotask(() => { const f = $(sel, root()); if (f) { f.focus({ preventScroll: true }); (f.closest('.p-add') || f).scrollIntoView({ block: 'nearest' }); if (f.select && f.tagName === 'INPUT') f.select(); } });   // after the shell has put focus back
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
// A long name steps down the scale until it takes no more than `lines` lines.
const fit = (sizes, lines, sel) => el => { const h = $(sel || '#leaf-title', el); if (h) for (const s of sizes) { h.style.fontSize = `var(--${s})`; if (h.offsetHeight <= parseFloat(getComputedStyle(h).fontSize) * .97 * lines) break; } $$('textarea', el).forEach(grow); };
const whole = t => esc(t).replace(/e-cigarettes?/gi, K.nb);                         // never broken at its hyphen
const low = t => t.charAt(0).toLowerCase() + t.slice(1);
const names = fit(['t5b', 't5', 't4'], 3);

// ---------- words for deadlines and moves ----------
const byWhen = j => { const d = M.due(j); return j.kind === 'no' ? `Stops ${M.date(j.cap)}` : j.kind === 'check' ? `Heard ${M.when(j.start)}` : j.late ? `Until ${M.when(d.t)}` : `By ${M.when(d.t)}`; };
// Somebody else's job is told, never ordered, and never said to be under way: the tracker knows who has it, not what they are doing.
const HAS = { file: 'has it to file', late: 'has it to file', fix: 'has the testimony to fix', write: 'has the testimony to write', approve: 'has it to approve', second: 'has it for a second look', position: 'has our side to choose', assign: 'has a lead to choose', check: 'has to say if it was filed', no: 'has to tell the team a chair said no' };
// A job for several leads that nobody has begun: "Ivy or Noa will write it".
const WILL = { fix: 'will fix the testimony', approve: 'will approve it', second: 'will take a second look', file: 'will file it', late: 'will file it', check: 'will say if it was filed', write: 'will write it', ask: 'will ask for a hearing', vote: 'will ask for a vote', position: 'will choose our side', assign: 'will choose who leads it', no: 'will tell the team a chair said no' }, isDoing = j => { const t = / or /.test(M.holder(j)) || M.asking(j) ? WILL[j.kind] : HAS[j.kind]; return j.kind === 'write' && j.d ? t.replace('write it', 'finish the testimony').replace('to write', 'to finish') : t; };
const dueBy = j => j.kind === 'no' ? `it stops ${M.date(j.cap)}` : j.kind === 'check' ? `heard ${M.when(j.start)}` : `${j.late ? 'late, accepted until' : M.due(j).whose === 'team' ? (/approve|second/.test(j.kind) ? 'read it by' : /position|assign/.test(j.kind) ? 'choose by' : 'send it by') : 'due'} ${M.when(M.due(j).t)}`, does2 = j => M.has(j) ? `<b>You</b>: ${low(todo(j))}` : `<b>${esc(M.holder(j))}</b> ${isDoing(j)}, ${dueBy(j)}`;
const todo = j => { const d = M.due(j), t = M.kind(j).title; return j.kind === 'no' ? `Tell the team: ${low(t)}. It stops ${M.date(j.cap)}` : j.kind === 'check' ? `${t} It was heard ${M.when(j.start)}` : j.late ? `${t}, accepted until ${M.when(d.t)}` : `${t} by ${M.when(d.t)}`; };
// Time left always says until what.
const inTime = t => M.left(t).replace(/ left$/, '');
const closes = t => `The Capitol closes in ${inTime(t)}`;      // the hour itself stands in the line above
const wrote = j => /approve|second/.test(j.kind) && j.by ? `${you(j.by)} wrote it` : '';
const after = (j, bare) => { const d = M.due(j), cap = d.then ? `The Capitol’s deadline is ${M.when(d.then)}` : '';
  return j.kind === 'no' ? esc(M.eachSays(j.b)) : j.kind === 'check' ? '' : j.late ? [wrote(j), 'Late, but the Capitol still accepts it'].filter(Boolean).join('<br>') : M.asking(j) ? `${M.lost(j.bill) && !bare ? M.lostSays(j.bill) + '<br>' : ''}Or it stops${d.then ? ' ' + M.date(d.then) : ''}` : [wrote(j), !M.isToday(j) ? cap : d.whose === 'capitol' ? closes(d.t) : `Due in ${inTime(d.t)}`, M.isToday(j) ? cap : ''].filter(Boolean).join('<br>'); };
// A teammate's testimony: both times, the team's and the Capitol's, and who wrote it when it waits to be read.
const times = j => { const d = M.due(j); return [...(/^(check|no)$/.test(j.kind) || M.asking(j) ? [big(dueBy(j))] : j.late ? [`Late, accepted until ${M.when(d.t)}`] : d.whose === 'team' ? [big(dueBy(j)), `The Capitol’s deadline is ${M.when(d.then)}`] : [`The Capitol’s deadline is ${M.when(d.t)}`]), wrote(j)].filter(Boolean); };
// A hearing in two lines, day then hour, in the words Next Up uses: "Hearing Wed 18 March", "3:00 PM, room 225".
const heardDay = h => `Hearing ${M.dayOf(h.at) > 1 ? M.date(h.at) : M.day(h.at)}`, heardAt = h => `${M.time(h.at)}, ${esc(M.roomSay(h))}`;
// A hearing to ask for is told by the last day it helps to ask. One we do not ask for (we oppose the bill, or have no position) is told by the day the bill stops without it.
const nextWords = n => { const b = M.bill(n), a = M.answer(n), h = M.hearingsOf(n)[0], t = M.askDay(n), by = t != null ? M.date(t) : ''; return a.stopped ? (b.year < new Date().getFullYear() ? `Stopped in ${b.year}` : 'Stopped this year') : b.stage === 'law' ? 'It is law' : b.stage === 'governor' ? 'With the Governor' : b.stage === 'floor' ? 'No vote day set yet' : h ? `${heardDay(h)}, ${heardAt(h)}` : a.lost ? `${esc(a.lost)}${b.asked ? ', asked for a new one' : by ? `, ask for a new one by ${by}` : ''}` : b.stage === 'final' ? '' : a.refused && !M.differ(b) ? a.refused : a.promised ? a.promised : M.differ(b) ? M.askSays(b) : a.heard ? a.heard : b.asked ? M.askSays(b) : by ? `No hearing yet, ask by ${by}` : a.needs ? `No hearing yet, stops ${a.needs}` : M.noneYet(b); };
const needs = n => { const b = M.bill(n), a = M.answer(n), t = M.askDay(n), it = a.heard ? 'a vote' : 'a hearing'; return b.position === 'm' || !a.needs || a.stopped ? '' : a.promised ? `The Capitol has not set it yet. Without one it stops ${a.needs}` : b.refused ? `Without ${it} it stops ${a.needs}` : b.asked ? `${a.heard ? 'Asked for a vote, no answer yet. ' : ''}Without ${it} it stops ${a.needs}` : t != null ? `Ask for ${it} by ${M.date(t)}, or it stops ${a.needs}` : `Without ${it} it stops ${a.needs}`; };
// Whose move it is, as a class. The coral comes from M.toneOf, so a bill is the same colour here as in every view.
const TONE = { capitol: 'sea', mate: 'mate', stopped: 'p-still', watch: 'p-watch' };
const coral = j => { const t = M.toneOf(j); return t === 'now' ? 'p-now' : t; };
const toneOf = w => w.job ? coral(w.job) : TONE[w.tone];
const leafTone = w => w.tone === 'watch' ? 'stopped' : w.tone !== 'yours' ? w.tone : { now: 'yours' }[M.toneOf(w.job)] || M.toneOf(w.job);

// What the team gets when a chair says no: who answered what, and when the bill stops.
K.noSays = b => `${M.eachSays(b)}. ${b.num} stops on ${M.date(b.gate.t)} unless it gets a ${b.heard ? 'vote' : 'hearing'}.`;
K.next = nextWords; K.needs = needs; K.toneOf = toneOf; K.open = open; K.place = place; K.drafts = drafts; K.again = f => again(f); K.land = s => land(s); K.grow = grow;                             // the search uses the same words and colours

// ---------- small shared pieces ----------
const readBill = (n, words, cls) => { const b = M.bill(n), u = F.readUrl(b ? b.raw : F.outside(n) || {}); return u ? `<a class="${cls || 'p-line'}" href="${esc(u)}" target="_blank" rel="noopener">${words || 'Read the bill'}<span class="sr">, opens the Capitol’s site in a new tab</span>${line('out', 24)}</a>` : ''; };
const h2 = t => `<h2 class="p-h">${t}</h2>`;
// What opens something ends in a small chevron that never leaves its last word.
const go = '<svg class="p-go-i" width="20" height="20" viewBox="0 0 32 32" aria-hidden="true"><path d="M12.500 8.500 20 16l-7.500 7.500" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ends = t => { const w = t.split(' '), z = w.pop(); return `${esc(w.join(' '))} ${K.nb(esc(z) + go)}`; };
const billLink = n => `<button type="button" class="p-go" ${does('leaf', 'bill', n)}>${esc(M.bill(n).name)}, ${K.nb(`<b>${esc(n)}</b>${go}`)}</button>`;
const committeeLink = (c, i) => `<button type="button" class="p-go" ${does('leaf', 'committee', c)}>${ends(i ? 'with ' + M.committee(c).name : M.committee(c).full)}</button>`;
// By when: a clock for today, a page of the calendar for a later day, as in Next Up.
const page = t => { const [wd, n] = M.date(t).split(' '); return `<svg class="p-cal" viewBox="0 0 92 100" aria-hidden="true"><path d="M0 30V18A18 18 0 0 1 18 0H74A18 18 0 0 1 92 18V30Z" style="fill:var(--ink)"/><path d="M0 30H92V82A18 18 0 0 1 74 100H18A18 18 0 0 1 0 82Z" fill="#fff"/><text x="46" y="22" style="font-size:19px;fill:#fff">${wd}</text><text x="46" y="83" style="font-size:52px;fill:var(--ink);letter-spacing:-.03em">${n}</text></svg>`; };
// A slice under an hour is too thin to print both its hours on.
const pic = (t, size) => M.dayOf(t) <= 0 ? K.clock(t, size || 112, !size && t - M.now() >= 1) : page(t);
// One of our bills as a row, in the colour of whose move it is. The whole row opens it.
// did: what a hearing that is over decided on it, said before where it is now.
const lower = t => /^(No |Not |Hearing|Stopped|Waiting|With |It is|Ask|Heard)/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
function row(n, did) {
  const w = M.whose(n), a = M.answer(n), s = w.job ? does2(w.job) : nextWords(n) || a.where;
  return `<button type="button" class="p-row ${toneOf(w)}" ${does('leaf', 'bill', n)}><span class="p-name">${K.named(n)}</span>${typeof did === 'string' && did ? `<span><b>${esc(did)}</b></span><span>Now: ${lower(s)}</span>` : `<span>${s}</span>`}${line('next', 24)}</button>`;
}
const hearingRow = h => `<button type="button" class="p-row sea" ${does('leaf', 'hearing', h.id)}><b class="p-name">${heardDay(h).replace('Hearing ', '').replace(/^t/, 'T')}, ${heardAt(h)}</b><span>${h.bills.map(n => K.named(n)).join('<br>')}</span>${line('next', 24)}</button>`;
// Copying: the number itself is the button. The two sheets turn into a tick.
const told = t => t ? `<p class="p-need">${esc(t)}</p>` : '';
const SHEETS = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 8.500h8.500a1.500 1.500 0 0 1 1.500 1.500v9a1.500 1.500 0 0 1-1.500 1.500H9A1.500 1.500 0 0 1 7.500 19v-9A1.500 1.500 0 0 1 9 8.500zM15.500 5.500V5A1.500 1.500 0 0 0 14 3.500H5A1.500 1.500 0 0 0 3.500 5v9A1.500 1.500 0 0 0 5 15.500" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const copy = (text, what, shown) => `<button type="button" class="p-copy" ${does('copy', text)} aria-label="Copy ${esc(what)}">${shown ? `<span>${esc(text)}</span>` : ''}<i>${SHEETS}</i></button>`;
const dial = p => p.replace(/[^\d+]/g, '');
// Words already typed keep the person and the bill they are about: a button beside somebody else never moves them.
const noTick = key => ['promise', 'refused', 'day', 'chair'].forEach(f => delete drafts[`${key}:${f}`]);                  // a yes or no is about one bill and one legislator, never carried to another
const aim = (key, field, v) => { if ((drafts[key] || '').trim()) return; if (String(drafts[`${key}:${field}`] ?? '') !== String(v)) noTick(key); drafts[`${key}:${field}`] = v; };
const talkBtn = (id, n) => `<button type="button" class="p-quiet p-wrote" ${does('talkto', id, n)}>Write down a talk</button>`;
const contact = (c, talk) => !c || !(c.phone || c.email) ? '<p class="p-none">No phone or email is listed yet.</p>' : `<div class="p-call">${c.phone ? `<p class="p-phone">${APP.phone.matches ? `<a href="tel:${esc(dial(c.phone))}">${esc(c.phone)}</a>` : copy(c.phone, 'the phone number ' + c.phone, true)}</p>` : ''}${c.email ? `<p>${APP.phone.matches ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : copy(c.email, 'the email address ' + c.email, true)}</p>` : ''}${c.room ? `<p class="p-room">Room ${esc(String(c.room).replace(/^(conference )?room\s*/i, ''))}</p>` : ''}${talk ? talkBtn(c.id, talk === true ? null : talk) : ''}</div>`;
// ---------- notes of talks with legislators ----------
// Each says who said it, in their name; who of us was there and when; and the bill, unless it stands on that bill. Your own can be changed.
const legLink = id => !M.legislator(id) ? '<span>not listed yet</span>' : `<button type="button" class="p-go" ${does('leaf', 'legislator', id)}><b>${ends(M.legislator(id).name)}</b></button>`;
const notesOf = (list, where) => list.length ? `<ul class="p-notes">${list.map(t => open.has('edit:' + t.id) ? `<li>${talkBox('edit:' + t.id, { note: t })}</li>` : `<li>${where === 'leg' ? '' : `<p class="p-says">${legLink(t.leg)}</p>`}<p>${esc(t.said)}</p>${M.told(t.answer) && !/will schedule|said no to/.test(t.text) ? `<p class="p-mark">${line('tick', 20, 3.6)}${t.answer === 'said_no' ? 'Said no' : 'Will hear it'}</p>` : ''}<p class="p-by">${esc(M.noteBy(t))}${t.bill && where !== 'bill' ? `, <button type="button" class="p-go" ${does('leaf', 'bill', t.bill)}>${esc(t.bill)}</button>` : ''}</p>${M.canEditNote(t) ? `<button type="button" class="p-pen" aria-label="Change this note" ${does('editnote', t.id)}>${line('pen', 28, 2.6)}</button>` : ''}</li>`).join('')}</ul>` : '';
// The days a chair can have meant: the next working days, up to the last one that still helps.
const days = b => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(d => d * 24 + 12).filter(t => !/^(Sat|Sun)/.test(M.date(t))).filter(t => !b.needs || M.dayOf(t) <= M.dayOf(b.needs)).slice(0, 5);
const pastDays = () => [0, -1, -2, -3, -4, -5, -6, -7].map(d => [d, d === 0 ? 'today' : d === -1 ? 'yesterday' : M.date(d * 24 + 12)]);
// One box for every note. What was said comes first; the line under it is a sentence whose parts can be changed: "You talked with Rep. a legislator today, about SB 2175".
//   ctx.note: change this one   ctx.leg: on a legislator   ctx.bill: on a bill   ctx.code: on a committee
function talkBox(key, ctx) {
  const t = ctx.note, get = (k, d) => drafts[`${key}:${k}`] != null ? drafts[`${key}:${k}`] : d, v = drafts[key] != null ? drafts[key] : t ? t.text : '';
  const b = ctx.bill && M.bill(ctx.bill), codes = b ? b.at : ctx.code ? [ctx.code] : [], people = [...new Set(codes.map(c => M.committee(c).chairId).concat(...codes.map(c => M.committee(c).members)))].filter(Boolean), id = String(get('leg', t ? t.leg : ctx.leg || people[0] || '')), l = M.legislator(id); if (!l) return '<p class="p-none">Its committee is not listed yet. You can write a note on a legislator’s own page.</p>';
  const live = M.season().over ? M.bills() : M.live(), near = live.filter(x => x.at.some(c => l.on.includes(c))), bills = [...new Set(near.concat(live).map(x => x.number).concat(t && t.bill || []))];        // those before them now come first, but anyone can speak about any bill
  const pickOne = (k, label, now, opts) => `<select data-draft="${esc(`${key}:${k}`)}" aria-label="${label}">${opts.map(([val, say]) => `<option value="${esc(val)}"${String(val) === String(now) ? ' selected' : ''}>${esc(say)}</option>`).join('')}</select>`;
  // On a legislator's page the bill is chosen in the sentence: when they chair the committee that has it, they can have said yes or no to a hearing.
  const chairs = codes.map(c => M.committee(c).chairId), on = b || (!t && get('bill', '') ? M.bill(get('bill', '')) : null), promise = on && on.at && on.at.map(c => M.committee(c).chairId).includes(id) && !M.hearingsOf(on.number).length && !on.heard && on.stage === 'second' && !on.promised;
  // Two chairs: who said yes or no is asked, never guessed from the name that happens to stand first.
  const both = b && !ctx.leg ? [...new Set(chairs)].filter(x => M.legislator(x)) : [];
  return `<div class="p-add"><textarea rows="2" data-draft="${esc(key)}" aria-label="${t ? 'The note' : 'A note the team can see'}" placeholder="What did ${ctx.leg ? esc(l.name) : codes.length === 1 ? esc(M.legislator(people[0]).name) : 'they'} say?">${esc(v)}</textarea><div class="p-send"><p class="p-talk">${(M.DEMO && !t ? pickOne('who', 'Who talked with them', get('who', M.me()), [[M.me(), 'You']].concat(M.people().filter(p => p !== M.me()).map(p => [p, p]))) : 'You')} talked with ${ctx.leg || t ? esc(l.name) : pickOne('leg', 'Which legislator', id, people.map(p => [p, `${M.legislator(p).name}${chairs.includes(p) ? ', chair' : ''}`]))} ${pickOne('at', 'When', get('at', t ? M.dayOf(t.at) : 0), pastDays().concat(t && M.dayOf(t.at) < -7 ? [[M.dayOf(t.at), M.date(t.at)]] : []))}${b ? '' : ` about ${pickOne('bill', 'Which bill', get('bill', t ? t.bill || '' : ''), [['', 'no bill']].concat(bills.map(n => [n, `${n}, ${M.nameOf(n)}`])))}`}</p>${promise ? `<button type="button" class="p-tick" aria-pressed="${!!drafts[key + ':promise']}" ${does('promise', key)}><i>${line('tick', 22, 4)}</i>Will hear it</button><button type="button" class="p-tick p-no" aria-pressed="${!!drafts[key + ':refused']}" ${does('refused', key)}><i>${line('tick', 22, 4)}</i>Said no</button>${drafts[key + ':promise'] ? `<div class="p-which p-days" role="group" aria-label="For which day, if they said"><span>For which day?</span>${days(on).map(x => `<button type="button" aria-pressed="${drafts[key + ':day'] === x}" ${does('promiseday', key, x)}>${M.date(x).split(' ').slice(0, 2).join(' ')}</button>`).join('')}</div>` : ''}${both.length > 1 && (drafts[key + ':promise'] || drafts[key + ':refused']) ? `<div class="p-which p-chair2" role="group" aria-label="Which chair said so"><span>Who said so?</span>${both.map(x => [x, M.legislator(x).name]).concat([['all', both.length > 2 ? 'All of them' : 'Both']]).map(([x, w]) => `<button type="button" aria-pressed="${drafts[key + ':chair'] === x}" ${does('whichchair', key, x)}>${esc(w)}</button>`).join('')}</div>` : ''}` : ''}${t ? `<button type="button" class="btn small second" ${does('editnote', t.id)}>Cancel</button>` : ''}<button type="button" class="btn small main" ${does('talk', key, JSON.stringify({ leg: ctx.leg || (t && t.leg) || people[0], bill: ctx.bill || null, note: t ? t.id : null, two: both.length > 1 }))}>${t ? 'Save the change' : 'Save for the team'}</button></div></div>`;
}
const fold = (key, label, html) => { const on = open.has(key); return `<div class="p-fold"><button type="button" class="p-line" aria-expanded="${on}" data-key="${esc(key)}" ${does('unfold', key)}>${label}${line('down', 24)}</button>${on ? `<div class="p-in">${html()}</div>` : ''}</div>`; };

// ---------- said on a bill's page and in its panel alike ----------
// The Legislature's own title, in sentence case. Left out when the name already says it.
const official = b => { const raw = String(b.raw.title || '').trim(), t = raw ? M.titled(b.raw) : '', same = x => M.plain(x).replace(/^relating to\s+|[^a-z0-9ʻ]+/g, ''); if (!t || same(t) === same(b.name)) return ''; const w = /^relating to\s/i.test(raw) ? `Relating to ${/^([A-ZʻĀ-Ū][a-zʻā-ū]+( |$)|A )/.test(t) && !/^(Hawaiʻi|Oʻahu|Maui|Kauaʻi|Native)/.test(t) ? t[0].toLowerCase() + t.slice(1) : t}` : t; return `Official title: ${w.replace(/\.?$/, '.')}`; };
const titleLine = (n, cls) => { const t = official(M.bill(n)); return t ? `<span class="p-title ${cls || ''}${open.has('title:' + n) ? ' all' : ''}">${esc(t)}</span>` : ''; };
// On the phone it folds after two lines; the button to see the rest stands only where something is folded.
const foldTitle = (el, n) => { const p = $('.p-title:not(.all)', el); if (p && p.scrollHeight > p.clientHeight + 2 && !(p.nextElementSibling && p.nextElementSibling.matches('.p-rest'))) p.insertAdjacentHTML('afterend', `<button type="button" class="p-rest" ${does('wholetitle', n)}>Show the whole title</button>`); };
// Under every bill's name: the issue it is on, and a small way to move it to another.
const issueLine = n => {
  const b = M.bill(n), i = b.issues[0], key = 'move:' + n, on = open.has(key), more = b.issues.length - 1;
  const list = !on ? '' : `<span class="p-mv"><select class="p-select" data-mv="${esc(n)}" data-key="${esc('mv:' + n)}" aria-label="Which issue"><option value="">${i ? 'Choose an issue' : 'Choose one'}</option>${K.issueList().filter(x => x.id !== i?.id).map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}${i ? '<option value="none">No issue</option>' : ''}</select><button type="button" class="btn small main" ${does('moveissue', n)}>${i ? 'Change it' : 'Put it there'}</button></span>`;
  return `<span class="p-issue">${i ? `<button type="button" class="p-go" ${does('page', 'issue', i.slug || M.slug(i.name))}><span><span class="p-of">Issue: </span>${whole(i.name)}</span>${line('next', 20)}</button>${more > 0 ? `<span>and ${more} more</span>` : ''}` : '<span>No issue yet</span>'}<button type="button" class="p-mover" data-key="${esc(key)}" aria-expanded="${on}" aria-label="${i ? `Change the issue of ${esc(n)}` : `Give ${esc(n)} an issue`}" ${does('unfold', key)}>${i ? 'Change issue' : 'Give it one'}</button></span>${list}`;
};
// What the approver asked for, in plain sight for everyone.
const askedFor = n => { const j = M.jobsFor(n).find(x => x.kind === 'fix' && !x.done && x.comment), c = j && j.comment; return !c ? '' : `<div class="p-askfor"><p><b>${c.by ? `${c.by === M.me() ? 'You' : esc(c.by)} asked for a change` : 'It was sent back for a change'}:</b> ${esc(c.text)}</p>${Number.isFinite(c.at) ? `<p class="p-by">${esc(big(M.dayOf(c.at) >= -1 ? M.when(c.at) : M.date(c.at)))}</p>` : ''}</div>`; };
// Asked, and what came of it: who asked and when, then each chair's own answer. One button opens the choice; nothing here is worded as an answer nobody gave.
const since = t => M.dayOf(t) >= -1 ? M.day(t) : `on ${M.date(t)}`;
const promised = n => {
  const b = M.bill(n), k = b.ask; if (b.stage !== 'second' || b.position === 'm' || M.hearingsOf(n).length || !k || !(b.promised || b.asked || b.refused || M.chairsOf(b).some(id => M.told(M.wordOf(b, id))))) return ''; const ls = M.chairsOf(b).map(id => M.legislator(id)).filter(Boolean); if (!ls.length) return '';
  const it = b.heard ? 'a vote' : 'a hearing', word = l => (k.each[l.id] || {}).word, has = l => /^(will_schedule|said_no)$/.test(word(l)), some = ls.some(has), key = 'ans:' + n;
  const said = l => { const x = k.each[l.id]; return !has(l) ? `${esc(l.name)} has not answered` : `${esc(l.name)} ${x.word === 'said_no' ? 'said no' : `promised ${it}`}, ${nb(esc(since(x.at).replace(/^on /, '')))}${x.by && (x.by !== k.by || !k.asked) ? `. ${esc(you(x.by))} heard it` : ''}`; };
  const pick = l => `<div class="p-which p-answer" role="group" aria-label="What ${esc(l.name)} answered"><span>${esc(l.name)}</span>${[['will_schedule', b.heard ? 'Will hold the vote' : 'Will hear it'], ['said_no', 'Said no']].map(([w, t]) => `<button type="button" aria-pressed="${word(l) === w}" ${does('heard', n, `${l.id}|${w}`)}>${t}</button>`).join('')}</div>`;
  return `<div class="p-promise">${k.asked ? `<p>${esc(you(k.by))} asked ${nb(esc(since(k.at)))}</p>` : ''}${some ? ls.map(l => `<p>${said(l)}</p>`).join('') : ''}<button type="button" class="p-quiet" data-key="${esc(key)}" aria-expanded="${open.has(key)}" ${does('unfold', key)}>${ls.every(has) ? 'Change their answer' : 'Write down their answer'}</button>${open.has(key) ? ls.map(pick).join('') : ''}</div>`;
};
// Filed, with its hearing still to come: who and when, and the way back for a mark that was wrong.
const filed = (n, only) => { const b = M.bill(n); return M.filedAhead(b).filter(p => !only || p === only).map(p => { const by = `${p.filer === M.me() ? 'you' : esc(p.filer)}, ${nb(esc(M.when(p.t)))}`, no = M.canUnfile(b, p) ? `<button type="button" class="p-quiet" ${does('unfile', p.draft.id)}>Mark as not filed</button>` : '';
  return only ? `<span class="p-promise p-filed"><span>Filed by ${by}</span>${no}</span>` : `<div class="p-promise p-filed"><p>Testimony filed by ${by}</p>${no}</div>`; }).join(''); };
// Sent, and not read yet: the writer can still have it back.
const sentIt = j => M.canRecall(j) ? `<div class="p-promise p-filed"><p>You sent it${Number.isFinite(M.toT(j.d.submitted_at)) ? ` ${nb(esc(M.when(M.toT(j.d.submitted_at))))}` : ''}</p>${j.kind === 'second' ? '<p>If you take it back, it has to be approved again</p>' : ''}<button type="button" class="p-quiet" ${does('recall', j.id)}>Take it back to change it</button>${M.canSelf(j) ? ` <button type="button" class="p-quiet" ${does('approveown', j.id)}>Approve it yourself</button>` : ''}</div>${backTo(j)}` : '';
// Your letter with somebody else comes back to be filed: when, and by whom, so that a day away can be planned.
const backTo = j => { const who = M.filesNext(j); if (!who) return ''; const key = 'next:' + j.id, mine = who === M.me(); return `<div class="p-promise p-filed"><p><b>${mine ? 'Then yours to file' : `Then ${esc(who)} files it`} by ${nb(esc(M.when(j.cap)))}</b></p>${M.can.give ? `<button type="button" class="p-quiet" data-key="${esc(key)}" aria-expanded="${open.has(key)}" ${does('unfold', key)}>${mine ? 'Somebody else files it' : 'Change who files it'}</button>${open.has(key) ? K.people('filenext', j.id, null, null, p => p === who) : ''}` : ''}</div>`; };
// The same for everybody else: who has it after this.
const next1 = j => { const who = /^(approve|second)$/.test(j.kind) && M.filesNext(j); return who ? `<p class="p-then">Then ${who === M.me() ? 'you file it' : `${esc(who)} files it`} by ${nb(esc(M.when(j.cap)))}</p>` : ''; };
// A stopped bill whose twin in the other chamber still moves.
const livesOn = (n, onPage) => { const b = M.bill(n), t = b.stage === 'stopped' && b.twins.map(x => x.bill && M.bill(x.bill)).find(x => x && x.stage !== 'stopped') || (b.stage === 'stopped' && M.namesake(b)); return t ? `<button type="button" class="p-go p-lives" ${onPage ? does('page', 'bill', t.number) : does('leaf', 'bill', t.number)}>${ends(`${t.stage === 'law' ? 'It became law in' : 'Still alive in'} ${t.number}`)}</button>` : ''; };
const ONLY = 'We only monitor it. There is nothing to do.';

// ---------- a bill ----------
// Somebody else's job that you may do too: the same buttons as theirs, set quietly, with the words to read first where it is a yes.
function alsoYou(n, j) {
  const k = M.kind(j), quiet = h => h.replaceAll('btn main', 'btn second');
  if (j.kind === 'position') return K.positions('position', n);
  if (j.kind === 'assign') return '';
  if (M.asking(j) && M.mailed(j.id)) return quiet(K.sent(j));
  const read = /^(approve|second)$/.test(j.kind) ? `<button type="button" class="btn second" ${does('leaf', 'past', n + '|now')}>Read the testimony${line('next', 28)}</button>` : '';
  const done = !M.DEMO && (k.out === 'letter' || k.out === 'capitol') && !j.nodoc ? `<button type="button" class="btn second" ${does('finish', j.id)}>${esc(k.second)}${line('tick', 28)}</button>` : '';
  return read + quiet(K.withIt(j) + K.main(j)) + done;
}
// M.journey puts every stopped bill in the second chamber; the ones that stopped where they started are put right here until it does.
const stops = b => { const l = M.journey(b); return l; };
// The way through the Capitol is itself a field: flat where it began, round where the bill is now.
const way = b => { const l = stops(b), at = l.findIndex(s => s.state === 'now' || s.state === 'stopped'); return `<ol class="p-way" style="--at:${at + 1}">${l.map(s => `<li class="${s.state}"${s.state === 'now' ? ' aria-current="step"' : ''}>${s.state === 'done' ? line('tick', 20, 3.6) : s.state === 'stopped' ? line('close', 20, 3.6) : ''}${esc(s.name)}<span class="sr">${{ done: ', done', now: ', here now', ahead: ', not yet', stopped: ', stopped here' }[s.state]}</span></li>`).join('')}</ol>`; };
// The Capitol's side of a bill: when it is next heard and where, which committee, and how far it has come along its foot.
function atCapitol(n) {
  const b = M.bill(n), h = M.hearingsOf(n)[0], a = M.answer(n), final = b.stage === 'final';
  const next = h ? `<button type="button" class="p-heard" ${does('leaf', 'hearing', h.id)}><span class="p-big">${heardDay(h)}<br>${heardAt(h)}</span>${line('next', 32)}</button>`
    : `<div class="p-heard"><p class="p-big">${a.stopped ? esc(b.why || 'Stopped this year') : b.stage === 'law' ? 'It is law' : b.stage === 'governor' ? 'With the Governor' : b.stage === 'floor' ? 'Through its committees' : final ? 'In its last talks' : b.refused || M.differ(b) ? M.askSays(b) : a.promised ? esc(a.promised) : a.heard ? esc(a.heard) : b.asked ? M.askSays(b) : M.noneYet(b)}</p>${told(a.lost)}${b.unknown ? '<p class="p-need">The practice copy does not hold where it stands. The real tracker shows it at once.</p>' : ''}${needs(n) ? `<p class="p-need">${needs(n)}</p>` : ''}</div>`;
  return `${M.missedLately().filter(x => x.bill === n).map(x => told(`No testimony went in for the hearing ${M.day(x.at)}. It ${x.how}.`)).join('')}${livesOn(n)}${next}${h && h.was ? told(M.movedFrom(h)) : ''}${promised(n)}${filed(n)}${b.position === 'm' && b.stage !== 'stopped' && b.stage !== 'law' ? `<p class="p-need">${ONLY}</p>` : ''}<div class="p-at">${b.unknown ? '' : final || !b.at.length || b.stage !== 'second' ? `<p>${esc(a.where)}</p>` : h ? `<p>${b.at.map((c, i) => i ? 'with ' + esc(M.committee(c).name) : esc(M.committee(c).full)).join(' ')}</p>` : b.at.map(committeeLink).join('')}</div>${b.unknown ? '' : `${M.farSay(b) ? `<p class="p-far">${esc(M.farSay(b))}</p>` : ''}${way(b)}`}`;
}
// The same idea in the other chamber, in the colour of whose move it is there.
const twin = n => { if (!M.bill(n)) return ''; const w = M.whose(n); return `<button type="button" class="p-row p-twin ${toneOf(w)}" ${does('leaf', 'bill', n)}><span class="p-name">The same bill in the ${/^S/.test(n) ? 'Senate' : 'House'}, <b class="num">${esc(n)}</b></span><b class="p-name">${w.job && w.job.kind === 'ask' ? (M.lost(n) ? 'Hearing cancelled' : 'No hearing yet') : nextWords(n)}</b><span>${esc(M.answer(n).where)}</span>${w.job ? `<span>${does2(w.job)}</span>` : ''}${line('next', 24)}</button>`; };
// What to say, at hand when somebody calls or testifies: the bill's own points, else those of its issue, and where they come from.
const point = (n, sel = 'textarea') => { const f = [...document.querySelectorAll(`.p-points[data-of="${CSS.escape(n)}"] ${sel}`)].find(x => x.offsetParent); if (f) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'nearest' }); } };
const addPt = (n, x) => open.has('newpt:' + n) ? `<div class="is-edit p-newpt"><textarea rows="2" maxlength="${A.POINTS.long}" data-draft="pt:${esc(n)}" aria-label="A new talking point">${esc(drafts['pt:' + n] || '')}</textarea><div><button type="button" class="btn small second" ${does('nopoint', n)}>Cancel</button><button type="button" class="btn small main" ${does('keeppoint', n)}>Save</button></div></div>` : x.list.length + (x.issue ? M.pointsWaiting('issue', x.issue, x.list) : M.pointsWaiting('bill', M.bill(n).raw, x.list)).length >= A.POINTS.most ? '' : `<button type="button" class="p-quiet p-addpt" ${does('newpoint', n)}>${x.list.length ? 'Add a point' : 'Write the first one'}</button>`;
const sayIt = (n, h) => { const x = M.pointsOn(n), b = M.bill(n), key = 'points:' + n, all = open.has(key), l = all ? x.list : x.list.slice(0, 5); const waits = x.issue ? M.pointsWaiting('issue', x.issue, x.list) : M.pointsWaiting('bill', b.raw, x.list); return !l.length && !waits.length && (b.stage === 'stopped' || !b.position || b.position === 'm') ? '' : `<section class="p-points" data-of="${esc(n)}"><div class="p-ptop">${h}${l.length ? `<button type="button" class="p-copy" ${does('copy', x.list.join('\n'))}><span>Copy all</span><i>${SHEETS}</i></button>` : ''}</div>${l.length || waits.length ? '' : '<p>No talking points yet</p>'}${x.issue ? `<p>From <button type="button" class="p-go" ${does('page', 'issue', x.issue.slug || M.slug(x.issue.name))}>${esc(x.issue.name)}</button></p>` : ''}${l.length || waits.length ? `<ul>${l.map(t => `<li>${esc(t)}</li>`).join('')}${waits.map(t => `<li>${esc(t)}<span class="p-waits">${M.admin() ? 'Waits for your yes, in Staff&nbsp;v6' : 'Waits for an admin’s yes'}</span></li>`).join('')}</ul>` : ''}${x.list.length > 5 ? `<button type="button" class="p-quiet" data-key="${esc(key)}" aria-expanded="${all}" ${does('unfold', key)}>${all ? 'Show fewer' : `Show all ${x.list.length}`}</button>` : ''}${addPt(n, x)}</section>`; };
const letterKey = (n, p) => p.draft.id;
// One letter to a line: when, for whom, by whom.
const sheet = (key, when, what, who) => `<button type="button" class="p-one-said" ${does('leaf', 'past', key)}><span>${esc(when)}</span> <b>${esc(what)}</b> ${who ? `<span>${esc(who)}</span>` : '<span></span>'}${line('next', 24)}</button>`;
const nb = K.nb;
// Do we have the votes: one line that leads to the page where everybody stands. Left out while nobody's stand is known.
const votesLine = (n, several) => { const c = b => K.count && b && b.stage === 'second' && b.position && b.position !== 'm' ? K.count(n) : null, x = c(M.bill(n)), f = M.callFirst(n); return !x || x.none ? '' : `<div class="p-fold"><button type="button" class="p-line p-votes" ${does('page', 'bill', n)}><span>${several ? `${nb(esc(n))}, ` : ''}<b>${x.big} ${x.say}</b>${f ? `. Call ${nb(esc(M.legislator(f.id).name))} first` : ''}</span>${line('next', 24)}</button></div>`; };
const votesOf = l => { const x = l.map(n => votesLine(n, l.length > 1)).join(''); return x ? `<div class="p-folds p-count">${x}</div>` : ''; };
// The two things a bill needs from us: a position, and people who lead it. A name hands it over; a second lead is a choice of its own. A name pressed again steps down.
const adding = b => M.can.leads && (b.leads.length > 1 || b.leads.length === 1 && open.has('two:' + b.number));
const choices = (n, side, lead) => { const b = M.bill(n); return !side && !lead ? '' : `<div class="p-pick">${side ? `<div>${b.position == null && b.about ? `<p class="p-about">${esc(b.about)}</p>` : ''}<p class="p-ask">Our position</p>${K.positions('position', n)}</div>` : ''}${lead ? `<div><p class="p-ask">${adding(b) && b.leads.length === 1 ? `Who leads it with ${esc(you(b.leads[0]).toLowerCase() === 'you' ? 'you' : b.leads[0])}?` : 'Who leads it?'}</p>${K.people('togglelead', n, null, p => K.few(led(p).length, 'bill'), p => b.leads.includes(p))}${M.can.leads && b.leads.length === 1 ? `<button type="button" class="p-quiet p-second" data-key="two:${esc(n)}" aria-pressed="${adding(b)}" ${does('unfold', 'two:' + n)}>${adding(b) ? 'Only one lead' : 'Add a second lead'}</button>` : ''}${M.isLead(b) ? `<button type="button" class="btn small second p-down" ${does('unlead', n)}>Step down as lead</button>` : ''}</div>` : ''}</div>`; };
place('bill', n => {
  const b = M.bill(n); if (!b) return PLACES.untracked(n); if (can.leads === false || !M.DEMO) F.billTalks(b);
  const w = M.moveOf(n), j = w.job, me = w.tone === 'yours', live = b.stage !== 'stopped', free = !b.leads.length && live && b.position !== 'm', siding = open.has('pos:' + n) || (b.position == null && live && !(me && j && j.kind === 'position')), picking = open.has('lead:' + n) || (free && !siding);
  const too = j && !me && may(j) ? alsoYou(n, j) : '', move = !j ? '' : `<div class="p-move">${me ? pic(M.seen(j)) : ''}<div><p class="p-big">${me ? todo(j) : `${esc(M.holder(j))} ${isDoing(j)}`}</p><p class="p-then">${me ? after(j) : times(j).join('<br>')}</p>${me ? '' : (sentIt(j) || next1(j)) + help(j)}</div></div>${!me ? too : j.kind === 'no' ? K.main(j) : j.kind === 'position' ? `${b.about ? `<p class="p-about">${esc(b.about)}</p>` : ''}${K.positions('position', n)}` : j.kind === 'assign' ? '' : M.asking(j) && M.mailed(j.id) ? K.sent(j) : j.nodoc || (M.kind(j).out && j.kind !== 'check' && !M.turned(j)) ? K.withIt(j) + K.main(j) : `<button type="button" class="btn main" ${does('job', j.id)}>${j.kind === 'check' ? 'Answer it' : 'Read the testimony'}${line('next', 28)}</button>`}`;
  const pick = choices(n, siding, picking), asked = askedFor(n);
  const cap = w.tone === 'capitol' ? `<div class="p-cap">${atCapitol(n)}</div>` : '', top = j && j.kind === 'assign' ? move + asked + pick + cap : pick + move + asked + cap;
  const now = j && j.d ? j : null, past = pastOf(b), years = [...new Set(past.map(p => p[1].slice(0, 4)))].sort();
  const history = () => { const l = F.history(b); return l === null ? '<p class="p-none" role="status">Getting it</p>' : !l || !l.length ? '<p class="p-none">Nothing is written down yet.</p>' : `<dl class="p-hist">${l.slice(0, 60).map(x => `<div><dt>${esc(big(M.dayOf(x.at) >= -1 ? M.when(x.at) : M.date(x.at)))}</dt><dd>${x.who ? `${esc(you(x.who))}: ` : ''}${esc(x.text)}</dd></div>`).join('')}</dl>`; };
  // The letter after this one: which committee, and by when it will be wanted if the bill gets that far.
  const next = b.stage === 'second' && M.nextStop(b) && b.position && b.position !== 'm' ? !can.early ? `<p class="p-one-said p-next p-plain"><span>Next testimony</span> <b>${esc(M.stopName(M.nextStop(b)))}</b> <span>Made when a hearing is set</span></p>` : `<button type="button" class="p-one-said p-next" ${does('leaf', 'early', n)}><span>Next testimony</span> <b>${esc(M.stopName(M.nextStop(b)))}</b> <span>${b.early ? `${K.tickOn(20)}Open the draft` : 'Start it'}</span>${line('next', 24)}</button>` : '';
  const lead = b.leads.length ? esc(M.leadSays(b)) : 'Nobody leads', own = M.isLead(b), fol = M.follows(b);
  // Whose move it is comes first; following it, and what the bill is, stand under that.
  const what = `${live && !own ? `<span class="p-mine">${`${picking || !M.offersLead(b) ? '' : `<button type="button" class="btn small second" ${does('lead', n, M.me())}>Lead this bill</button>`}<button type="button" class="btn small second" aria-pressed="${fol}" ${does('follow', n)}>${fol ? `Following${line('tick', 24, 3.4)}` : 'Follow'}</button>`}</span>` : ''}${b.position != null && b.about ? `<span class="p-what">${esc(b.about)}</span>` : ''}${titleLine(n)}`, about = what && `<div class="p-rest1">${what}</div>`;
  return {
    page: ['bill', n], tell: live && b.tracked !== false ? n : null, title: `${whole(b.name)}${b.stage === 'stopped' ? '' : ` <button type="button" class="p-pen" data-key="${esc('name:' + n)}" aria-label="Change the short name" aria-expanded="${open.has('name:' + n)}" ${does('unfold', 'name:' + n)}>${line('pen', 32, 2.6)}</button>`}`, tone: leafTone(w), after: el => { names(el); foldTitle(el, n); },
    sub: `${open.has('name:' + n) ? `<form class="p-form" data-form="rename" data-a="${esc(n)}"><input data-draft="name:${esc(n)}" aria-label="Short name" maxlength="80"${b.named ? '' : ` placeholder="${esc(b.name)}"`} value="${esc(drafts['name:' + n] != null ? drafts['name:' + n] : M.nameHeld(b) || (b.named ? b.name : ''))}"><button type="submit" class="btn small main">Save</button></form>` : ''}${M.nameHeld(b) ? `<span class="p-promise p-filed"><span>The short name “${esc(M.nameHeld(b))}” waits for an admin to say yes</span></span>` : ''}${issueLine(n)}<span class="p-facts"><b class="num">${esc(n)}</b>${live && b.position != null ? `<button type="button" class="p-lead" data-key="pos" aria-expanded="${siding}" aria-label="${M.POSITION[b.position]}, change our position" ${does('pickpos', n)}>${M.POSITION[b.position]}${line('down', 24)}</button>` : `<span>${M.POSITION[b.position]}</span>`}${!live && !b.leads.length ? '' : !M.mayLead(b) ? `<span>${lead}</span>` : `<button type="button" class="p-lead" data-key="lead" aria-expanded="${picking}" aria-label="${lead}, change who leads" ${does('picklead', n)}>${lead}${line('down', 24)}</button>`}</span>`,
    html: `${top || about ? `<div class="p-top">${top}${about}</div>` : ''}${w.tone === 'capitol' ? '' : `<div class="p-box p-cap ${b.stage === 'stopped' ? 'p-still' : 'sea'}">${atCapitol(n)}</div>`}${b.twins.filter(t => t.bill).slice(0, 2).map(t => twin(t.bill)).join('')}${votesOf([n])}
      ${past.length || now || next || b.called.length ? `${h2(years.length > 1 ? `Testimony, ${years[0]} to ${years[years.length - 1]}` : 'Testimony')}<div class="p-said-list">${now ? sheet(n + '|now', 'Now', K.band(now).text.replace(/\.$/, '').replace(new RegExp(`^${M.me()}\\b`), 'You')) : ''}${b.called.map(x => { const url = K.web(x.doc), words = `<span>Cancelled</span> <b>${esc(M.committee(x.code).full)}</b> <span>${x.state}</span>`; return url ? `<a class="p-one-said" href="${esc(url)}" target="_blank" rel="noopener">${words}${K.out(24)}<span class="sr">, opens its Google Doc</span></a>` : `<p class="p-one-said p-next p-plain">${words}</p>`; }).join('')}${next}${past.map(p => sheet(letterKey(n, p), p[4] ? 'Filed today' : p[5] || p[1], M.committee(p[0]).full, `${p[3] ? p[3] + ', ' : ''}${you(p[2])}`)).join('')}</div>` : ''}
      ${b.stage === 'stopped' ? '' : sayIt(n, h2('Talking points')) + h2('Talks with legislators') + notesOf(M.notesOn(n), 'bill') + talkBox('talk:' + n, { bill: n })}
      <div class="p-folds"><div class="p-fold"><button type="button" class="p-line" ${does('tellteam', n)}>Tell the team something${line('next', 24)}</button></div><div class="p-fold">${readBill(n)}</div>${fold('history:' + n, 'History', history)}</div>`,
  };
});

// ---------- a bill we do not track ----------
place('untracked', n => {
  if (M.bill(n)) return PLACES.bill(n);                                                  // tracked a moment ago: the same leaf is now the bill's own
  const f = F.outside(n), num = String(n).replace(/ of \d+$/, ''); if (f === null) return { title: esc(num), tone: 'stopped', html: '<div class="p-top"><p class="p-none" role="status">Looking for it</p></div>' };
  if (!f) return { title: esc(num), tone: 'stopped', html: `<div class="p-top"><p class="p-big">There is no bill with this number</p><p>Check the number, or look for a word from its title.</p></div>` };
  const cs = f.committee ? String(f.committee).split(/[\/,]/) : [];
  if (open.has('add:' + n)) return { title: whole(M.titled(f)), tone: 'today', after: names, sub: `<span class="p-when">Not on our list yet, <b class="num">${esc(num)}</b></span>`, html: `<div class="p-top">${K.newAsk(f)}</div><div class="p-foot"><button type="button" class="btn main" ${does('addsave', n)}>Done${line('next', 28)}</button></div>` };
  return { title: whole(M.titled(f)), tone: 'stopped', after: names, sub: `${f.description ? `${esc(f.description)}<br>` : ''}<span class="p-facts"><b class="num">${esc(num)}</b><span>${F.yearSay(f)}</span>${cs.length ? `<span>${esc(M.stopName(cs))}</span>` : ''}</span>`,
    html: `<div class="p-top"><p class="p-big">Not on our list</p><button type="button" class="btn main" ${does('track', n)}>Add it to our list${line('plus', 28)}</button></div><div class="p-folds"><div class="p-fold">${readBill(n)}</div></div>` };
});

// ---------- a letter from this year or an earlier one ----------
// The next committee's letter, begun early: the last one, ready to change. from: an earlier letter somebody chose to start from instead.
const from = {};
const nextText = b => from[b.number] && from[b.number].text || M.starter(b);
place('early', n => { const b = M.bill(n), to = M.stopName(M.nextStop(b) || b.at);
  return { title: `Testimony to ${esc(to)}`, tone: 'none', sub: `${K.named(n)}<br>${from[n] ? `It starts from the ${from[n].year} testimony${from[n].num !== n ? `, ${esc(from[n].num)}` : ''}. Change what you need.` : b.early ? 'Your draft, saved with the bill.' : 'A sample to begin with. Change what you need.'}${M.hearingsOf(n)[0] ? ` Needed if the bill passes ${M.dayOf(M.hearingsOf(n)[0].at) > 1 ? 'on ' : ''}${M.day(M.hearingsOf(n)[0].at)}.` : ' Needed if the bill gets a hearing.'}`, after: names,
    html: `<div class="p-doc"><div class="paper"><p class="p-docname">${K.named(n)}</p>${nextText(b).map((t, i) => { const key = `early:${n}:${i}`; return `<div class="p-edit"><textarea rows="1" data-draft="${esc(key)}" aria-label="Paragraph ${i + 1}">${esc(drafts[key] != null ? drafts[key] : t)}</textarea></div>`; }).join('')}<p class="p-from">${esc(M.me())}, HIPHI</p></div></div>${foot(b.early && !from[n] ? 'Save the changes' : 'Save the draft', 'keepearly', n)}` };
});
// This year's first, newest on top, then earlier years.
function pastOf(b) { return b.past; }
place('past', key => {
  if (/\|now$/.test(key)) { const n = key.slice(0, -4), j = M.jobsFor(n).find(x => x.d && !x.old); return j ? { title: 'Testimony now', tone: 'stopped', sub: K.named(n), html: `<div class="p-top p-under"></div>${K.letter(j)}${/^(approve|second)$/.test(j.kind) && !j.done && (M.has(j) || M.may(j)) ? `<div class="p-foot">${K.main(j)}</div>` : ''}` } : { title: 'It moved on', tone: 'leaf', sub: K.named(n), html: '' }; }
  const x = M.pastLetter(key); if (!x) return { title: 'Not here any more', tone: 'stopped', html: '' };
  const n = x.bill, b = M.bill(n), p = x.past, l = pastOf(b), older = l[l.indexOf(p) + 1], doc = K.web(p.doc), pdf = K.web(p.url), text = can.words ? M.wentIn(p) || M.template(b) : null, choose = open.has('reuse:' + key), fit2 = M.bills().filter(z => M.nextLetter(z.number)).sort((q, z) => (z.issue === b.issue) - (q.issue === b.issue) || M.isLead(z) - M.isLead(q));
  const facts = [['Committee', M.committee(p[0]).full], ['Position then', M.POSITION[b.position]], ['Filed', p[5]], ...(p.filer !== p[2] && !(p.h && p.t > M.toT(p.h.scheduled_at)) ? [['Written by', you(p[2])], ['Filed by', you(p.filer)]] : [['By', you(p[2])]])], ways = `${!M.DEMO && doc ? `<a class="btn main" href="${esc(doc)}" target="_blank" rel="noopener">Read it in Google Docs${K.out(32)}</a>` : ''}${pdf ? `<a class="btn ${!M.DEMO && doc ? 'second' : 'main'}" href="${esc(pdf)}" target="_blank" rel="noopener">See it as filed${K.out(32)}</a>` : ''}`;
  return { title: p[4] ? 'Filed today' : esc(p[1]), tone: 'leaf', sub: `Testimony, ${esc(b.name)}, <b class="num">${esc(x.num)}</b>${filed(n, p)}`, after: fit(['t7'], 1),
    html: `<div class="p-top p-under" data-was="past"></div>${text ? `<div class="paper p-letter"><div class="p-reuse">${choose ? `<label class="p-ask" for="reuse-for">For which bill?</label><select id="reuse-for">${fit2.map(z => `<option value="${esc(z.number)}">${esc(z.number)}, ${esc(z.name)}</option>`).join('')}</select><button type="button" class="btn small main" ${does('reusefor', key)}>Start it${line('next', 24)}</button>` : `<button type="button" class="btn main" ${does('reuse', key)}>Use this for new testimony${line('next', 28)}</button>`}</div><div class="band quiet"><span>${p[2] === M.me() ? 'You' : esc(p[2])} wrote it for ${esc(M.committee(p[0]).full)}${M.wentIn(p) ? '' : '. The words here are a sample'}</span></div>${text.map((t, i) => `<div class="p-para"><p>${esc(t)}</p>${copy(t, 'paragraph ' + (i + 1))}</div>`).join('')}</div>` : `<div class="p-pretend"><dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`}${ways ? `<div class="acts">${ways}</div>` : text ? '' : '<p class="p-none">No Google Doc or filed copy is linked to it.</p>'}${older ? `<div class="p-said-list p-older">${sheet(letterKey(n, older), 'Earlier', M.committee(older[0]).full, older[5] || older[1])}</div>` : ''}` };
});

// ---------- hearings and committees ----------
// Who of us will be in the room. A sitting can be several rows (one to a bill): somebody going to any of them is going.
const going = h => { const ids = M.goingTo(h), me = M.idOf(M.me()), mine = ids.includes(me), who = ids.map(i => i === me ? 'You' : M.nameOfId(i)).filter(x => x && x !== 'Someone').sort((a, b) => (b === 'You') - (a === 'You'));
  return `${h2('Who is going')}<div class="p-going"><p>${who.length ? esc(M.list(who)) : 'Nobody has said yet'}</p><button type="button" class="btn small ${mine ? 'second' : 'main'}" data-key="going" ${does('going', h.id, mine ? '' : '1')}>${mine ? 'I’m not going' : 'I’m going'}</button></div>`; };
place('hearing', id => {
  const h = M.hearing(id); if (!h) return { title: 'It was moved', tone: 'stopped', sub: 'This hearing is not on the calendar any more. The bill says where it stands now.', after: names, html: '' }; const past = h.at < M.now(), d = M.day(h.at), said = /^to/.test(d) ? big(d) + ', ' : '';
  if (h.cancelled) return { title: 'Cancelled', tone: 'stopped', sub: `<span class="p-when">It was ${said ? d + ', ' : ''}${M.date(h.at)}, ${M.time(h.at)}, ${esc(M.roomSay(h))}</span><br>${esc(M.stopName(h.by))}`, after: fit(['t6'], 1), html: `<div class="p-top"></div>${h2(h.bills.length > 1 ? 'Our bills' : 'Our bill')}<div class="p-list">${h.bills.map(row).join('')}</div>` };
  return { title: big(M.time(h.at)), tone: 'sea', sub: `<span class="p-when">${past ? 'It was ' : ''}${said}${M.date(h.at)}, ${esc(M.roomSay(h))}</span><br>${h.decision ? 'For decision only. ' : ''}${past ? '' : (l => l.length && l.every(n => M.letterIn(n, h)))(h.bills.filter(n => M.bill(n).position !== 'm')) ? 'Our testimony is filed' : h.due > M.now() ? `Testimony is due ${M.when(h.due)}` : 'Testimony is late now, but accepted until it starts'}${h.was ? `<br>${esc(M.movedFrom(h))}` : ''}`, after: fit(['t7'], 1),
    html: `<div class="p-top"><div class="p-chairs${h.by.length > 1 ? '' : ' p-one'}">${h.by.map(c => { const x = M.committee(c); return `<div class="p-chair"><p class="p-name">${committeeLink(c)}</p><p>Chair, ${legLink(x.chairId)}</p>${contact(M.legislator(x.chairId), `on:${h.bills.filter(n => { const b = M.bill(n); return past || b.at.includes(c); }).join()}`)}</div>`; }).join('')}</div>${h.stream && K.web(h.stream.url) ? `<a class="btn p-live" href="${esc(h.stream.url)}" target="_blank" rel="noopener">${esc(h.stream.label)}<span class="sr">, opens YouTube in a new tab</span>${line('play', 28)}</a>` : ''}${K.web(h.notice) ? `<a class="btn p-live" href="${esc(h.notice)}" target="_blank" rel="noopener">The Capitol’s notice<span class="sr">, opens in a new tab</span>${line('out', 28)}</a>` : ''}</div>${h2(h.bills.length > 1 ? 'Our bills' : 'Our bill')}<div class="p-list">${h.bills.map(n => past ? row(n, outcome(h, n)) : row(n)).join('')}</div>${past ? '' : going(h)}${votesOf(h.bills)}` };
});
// Who sits there: a row each, with what we know of them.
const seat = (code, id, i) => { const l = M.legislator(id), n = M.notesAbout(t => t.leg === id).length; return `<button type="button" class="p-one-said" ${does('leaf', 'legislator', id)}><span>${M.committee(code).chairId === id ? 'Chair' : M.committee(code).vice === id ? 'Vice chair' : 'Member'}</span> <b>${esc(l.name)}</b> <span>${n ? few(n, 'note') : ''}</span>${line('next', 24)}</button>`; };
place('committee', code => {
  const c = M.committee(code); if (c.chairId) F.legTalks(c.chairId); const hs = M.hearings().filter(h => h.by.includes(code)), bs = M.bills().filter(b => b.at.includes(code) && b.stage !== 'stopped');
  return { title: esc(c.full), tone: 'sea', sub: `Chair, ${legLink(c.chairId)}`, after: names,
    html: `<div class="p-top p-one">${contact(M.legislator(c.chairId), `at:${code}`)}</div>${c.chairId ? `${h2('Talks with the chair')}${notesOf(M.notesAbout(t => t.leg === c.chairId), 'leg')}${talkBox('talk:' + code, { leg: c.chairId })}` : ''}${h2('Members')}<div class="p-said-list">${c.members.map((id, i) => seat(code, id, i)).join('')}</div>${hs.length ? `${h2('Hearings coming')}<div class="p-list">${hs.map(hearingRow).join('')}</div>` : ''}${bs.length ? `${h2('Our bills there')}<div class="p-list">${bs.map(b => row(b.number)).join('')}</div>` : ''}` };
});
// Any legislator, whether they chair something or not. The committee they lead comes first.
const rank = (c, id) => { const i = M.committee(c).members.indexOf(id); return i < 0 ? 9 : Math.min(i, 2); };
// From a person's panel to their page: what is yours to ask them, and where they stand.
const theirs = id => { const r = M.raise(id), x = r.asks.find(a => a.job && M.has(a.job) && !a.done), n = r.asks.length + r.votes.length + r.rest.length, to = html => `<div class="p-fold"><button type="button" class="p-line" ${does('page', 'legislator', id)}><span>${html}</span>${line('next', 24)}</button></div>`;
  return !n ? '' : `<div class="p-folds p-count">${x ? to(`<b>Yours: ask for a ${x.vote ? 'vote' : 'hearing'} on ${nb(esc(x.bill.number))}</b> ${nb('by ' + M.when(x.by))}`) : ''}${to(`<b>Where they stand</b> on ${n === 1 ? 'our bill' : `our ${n} bills`}`)}</div>`; };
place('legislator', id => {
  const l = M.legislator(id); if (!l) return { title: 'Not on the list', tone: 'stopped', sub: 'This legislator is not in the tracker’s list for this session.', after: names, html: '' }; F.legTalks(id); const bs = M.bills().filter(b => b.stage !== 'stopped' && b.at.some(c => l.on.includes(c)));
  return { page: ['legislator', id], title: esc(l.name), tone: 'sea', sub: `<span class="p-when">${esc(M.roleOf(l))}</span><br>${esc([l.town, l.island].filter(Boolean).join(', '))}`, after: names,
    html: `<div class="p-top p-one">${contact(l, true)}</div>${theirs(id)}${h2('Notes')}${notesOf(M.notesAbout(t => t.leg === id), 'leg')}${talkBox('talk:' + id, { leg: id })}${h2('Committees')}<div class="p-said-list">${l.on.slice().sort((a, b) => rank(a, id) - rank(b, id)).map(c => `<button type="button" class="p-one-said" ${does('leaf', 'committee', c)}><span>${M.committee(c).chairId === id ? 'Chair' : M.committee(c).vice === id ? 'Vice chair' : 'Member'}</span> <b>${esc(M.committee(c).full)}</b> <span></span>${line('next', 24)}</button>`).join('')}</div>${bs.length ? `${h2('Our bills there')}<div class="p-list">${bs.map(b => row(b.number)).join('')}</div>` : ''}` };
});

// ---------- what the team tells one another ----------
// The messages on one bill, oldest first as people talk, and the box to answer. Names after @ stand out; your own last one can be taken back.
const atNames = t => esc(t).replace(new RegExp(`@(${M.people().join('|')})\\b`, 'gi'), m => `<b>${m}</b>`);
const talkOf = (n, few) => { const l = M.talk(n), show = few && l.length > few ? l.slice(-few) : l; return `${l.length ? `<ol class="p-tell">${show.map(t => `<li class="${t.who === M.me() ? 'own' : ''}"><p class="p-by">${esc(M.saidBy(t))}</p><p>${atNames(t.text)}</p>${t.who === M.me() ? `<button type="button" class="p-back" ${does('untell', t.id)}>Take it back</button>` : ''}</li>`).join('')}</ol>` : ''}`; };
// Who a message reaches, said before it is sent: the database sends it by Slack (else email) to the leads, the followers,
// whoever wrote here in the last 30 days and anybody named with @ (migration 052, queue_message_dms).
const reached = n => { const b = M.bill(n), me = M.me(); return [...new Set([...b.leads, ...b.followers, ...M.talk(n).filter(t => M.now() - t.at < 30 * 24).map(t => t.who), ...M.namedIn(drafts['say:' + n] || '')])].filter(p => p !== me && p !== 'Someone'); };
const reachWords = n => { const l = reached(n);
  return l.length ? `Goes by Slack or email to ${M.list(l)}, and anyone you name with @.` : 'Nobody else gets this yet. Name someone with @ and it goes to them by Slack or email.'; };
const sayBox = n => { const k = 'say:' + n, v = drafts[k] || '', b = M.bill(n), l = [...new Set(b.leads.concat(b.followers, M.talk(n).map(t => t.who), M.people()))].filter(p => p !== M.me()), named = M.namedIn(v), part = (v.match(/@(\w*)$/) || [])[1], all = l.filter(p => part ? p.toLowerCase().startsWith(part.toLowerCase()) : !named.includes(p)); return `<div class="p-add p-say"><textarea rows="2" data-draft="${esc(k)}" aria-label="A message to the team on this bill" placeholder="Tell the team">${esc(v)}</textarea><div class="p-send"><div class="p-who" role="group" aria-label="Name someone">${all.map(p => `<button type="button" ${does('naming', n, p)}>@${esc(p)}</button>`).join('')}</div><button type="button" class="btn small main" ${does('tell', n)}>Send</button></div><p class="p-reach">${esc(reachWords(n))}</p></div>`; };
K.talkOf = talkOf; K.sayBox = sayBox;
// Words written on another bill and not sent: the way back to them stands where the next message is read.
const unsentOn = n => Object.entries(mine().typed || {}).filter(([k, v]) => k.startsWith('d:say:') && String(v || '').trim()).map(([k]) => k.slice(6)).filter(k => k !== n && M.bill(k) && M.talk(k).some(t => t.to.includes(M.me())));
place('told', n => { const l = M.talk(n).filter(t => t.to.includes(M.me()) && t.who !== M.me()), t = l[l.length - 1], more = M.unread().filter(x => x.bill !== n), kept = unsentOn(n);
  return { page: ['bill', n], title: t ? `${esc(t.who)} wrote to you` : 'For the team', tone: 'none', sub: K.named(n), after: names, html: `${talkOf(n)}${sayBox(n)}${more.length || kept.length ? `<div class="p-folds">${kept.map(k => `<div class="p-fold"><button type="button" class="p-line" ${does('leaf', 'told', k)}>Not sent yet: your words on ${esc(k)}${line('next', 24)}</button></div>`).join('')}${more.length ? `<div class="p-fold"><button type="button" class="p-line" ${does('word')}>${more.length} more for you${line('next', 24)}</button></div>` : ''}</div>` : ''}` }; });
// Pieces the pages of a bill, a person and an issue share with the leaf.
Object.assign(K, { issueLine, sayIt, aim, talkBtn, backTo, notesOf, talkBox, choices, twin, pastOf, letterKey, sheet, does2, todo, after, isDoing, dueBy, big, whole, billLink, legLink, committeeLink, copy, contact, pic, page, stops, SHEETS, you, fit, fold, heardDay, heardAt, few, times, askedFor, promised, filed, sentIt, livesOn, titleLine, foldTitle, ONLY, readUrl: F.readUrl });

// ---------- the team ----------
const led = p => M.working().filter(b => M.isLead(b, p));
const people = (n, skip) => K.people('newlead', n, skip, p => led(p).length ? K.few(led(p).length, 'bill') : 'No bills');
// The work is behind, not the person: one press sends word.
// Several people can have the same job: the card of one of them nudges that one, and says so of nobody else.
const nudge = (j, p) => { if (M.has(j)) return ''; const l = M.others(j), who = l.includes(p) ? p : l[0], key = `nudge:${j.id}|${who}`;
  return j.nudged?.includes(who) ? `<p class="p-did" tabindex="-1" data-nudged="${esc(j.id)}" data-b="${esc(who)}">${K.tickOn(28)}<b>${A.nudgedBy(who) ? 'Nudged' : 'On the bill'}</b></p>` : open.has(key) ? `<div class="p-nudge" role="group" aria-label="Nudge ${esc(who)}"><p>“${esc(A.nudgeSays(j, who))}”</p><button type="button" class="btn small main" ${does('nudge', j.id, who)}>Send to ${esc(who)}</button><button type="button" class="p-quiet" ${does('unfold', key)}>Cancel</button></div>` : `<button type="button" class="btn small second" data-key="${esc(key)}" ${does('unfold', key)} aria-label="Nudge ${esc(who)}">Nudge</button>`; };
// Somebody is away: their job, done by you, or given to somebody else. Only for whoever may, and only where it can really be done.
// What the admin leads is taken over whole: whoever takes it leads the bill, and it is not handed to anybody else from here.
const help = j => { if (!M.canTake(j)) return ''; if (M.adminJob(j)) return `<div class="p-help"><button type="button" class="btn small second" ${does('takeover', j.id)}>Take over this bill</button><p>You lead it then, not ${esc(M.list(j.b.leads))}.</p></div>`; const key = 'hand:' + j.id, one = M.others(j).length === 1 ? M.others(j)[0] : null; return `<div class="p-help"><button type="button" class="btn small second" ${does('takeover', j.id)}>Do it yourself</button>${A.canGive(j) ? `<button type="button" class="p-quiet" data-key="${esc(key)}" aria-expanded="${open.has(key)}" ${does('unfold', key)}>${can.give || M.asking(j) ? 'Give to someone' : 'Hand over the bill'}</button>${open.has(key) ? K.people('handto', j.id, one) : ''}` : ''}</div>`; };
K.help = help;
// What is late, in one line: past the Capitol's own deadline, or past the team's.
const LATE = { approve: () => 'Read it today', second: () => 'Read it today', write: j => `Send it to ${M.approver(j)} today`, fix: j => `Send it to ${M.approver(j)} today`, ask: () => 'Ask today', vote: () => 'Ask today', position: () => 'Choose today', assign: () => 'Choose today', file: () => 'File it today' };
// Your own is told as what to do; somebody else's as how it stands, with who can help.
const lateSays = j => j.late ? `Past the Capitol’s deadline, accepted until ${M.when(j.cap)}` : M.has(j) ? `Late. ${(LATE[j.kind] || LATE.file)(j).replace(/ today$/, M.dayOf(j.cap) <= 0 ? ' now' : ' today')}` : /write|fix/.test(j.kind) && M.readers(j) ? `Late. ${M.holder(j)} ${/ or /.test(M.holder(j)) ? 'have' : 'has'} to ${j.kind === 'fix' ? 'fix' : j.nodoc ? 'write' : 'finish'} it. Then ${M.readers(j)} ${/^you$| or /.test(M.readers(j)) ? 'approve' : 'approves'} it` : M.asking(j) || j.missed == null ? `Late. ${esc(M.holder(j))} ${isDoing(j)}` : `Late. ${M.whyBehind(j)}`;
const rankOf = j => j.late ? 0 : j.behind ? 1 : 2, sooner = (a, b) => M.due(a).t - M.due(b).t || rankOf(a) - rankOf(b);
// One person: what they hold, their soonest deadline large, and what is late under it. In the order of the clock.
const man = ({ p, l }) => { const me = p === M.me(), k = led(p).length, head = `<button type="button" class="p-man-name" ${does('leaf', 'person', p)}><b>${me ? 'You' : esc(p)}</b> <span>${l.length ? few(l.length, 'job') : 'Nothing waiting'}, leads ${k || 'no bills'}</span>${line('next', 24)}</button>`;
  if (!l.length) return `<li class="p-man p-still">${head}</li>`;
  const by = l.slice().sort(sooner), j = by[0], d = M.due(j), late = by.filter(x => x.late || x.behind), x = late[0];
  return `<li class="p-man ${coral(j)}">${head}<p class="p-big">${M.kind(j).title}${j.late ? '' : j.kind === 'check' ? ` ${byWhen(j).replace(/^H/, '· h')}` : ` by ${M.when(d.t)}`}</p><p>${billLink(j.bill)}</p>${!j.late && !M.asking(j) && d.whose === 'capitol' && M.isToday(j) ? `<p>${closes(d.t)}</p>` : ''}${x ? `<p class="p-lateline">${x === j ? '' : `${billLink(x.bill)}<br>`}<b>${esc(lateSays(x))}</b>${late.length > 1 ? `<br>and ${late.length - 1} more late` : ''}</p>${nudge(x, p)}${help(x)}` : ''}</li>`; };
place('team', () => {
  const l = M.behind(), wait = M.letters('all').filter(r => /approve|second/.test(r.job.kind)), testimony = l.every(j => !M.asking(j) && !/position|assign/.test(j.kind)), about = q => few(new Set(q.map(x => x.bill)).size, 'bill');
  const all = M.people().map(p => ({ p, l: M.mine(p) })), top = x => x.l.slice().sort(sooner)[0]; all.sort((a, b) => !a.l.length - !b.l.length || (a.l.length ? sooner(top(a), top(b)) : 0));
  const now = M.dueToday(), allNow = open.has('team:today'), today = !now.length ? '' : `${h2('Today')}<div class="p-said-list p-today">${(allNow || now.length < 8 ? now : now.slice(0, 5)).map(j => { const d = M.due(j), mine = M.has(j); return `<button type="button" class="p-one-said p-clock ${coral(j)}" ${mine ? does('job', j.id) : does('leaf', 'bill', j.bill)}><span>${j.kind === 'check' ? 'Heard' : `<b>${M.dayOnly(d.t) ? 'Today' : big(M.time(d.t))}</b>`}</span> <span><b>${mine ? `You: ${esc(M.lowTitle(j))}` : `${esc(M.holder(j) || 'Nobody')} ${isDoing(j)}`}</b><span class="p-of">${j.late || j.behind ? '<b class="p-late">Late.</b> ' : ''}${K.named(j.bill)}</span></span>${line('next', 24)}</button>`; }).join('')}</div>${now.length > 7 ? `<button type="button" class="p-quiet" data-key="team:today" aria-expanded="${allNow}" ${does('unfold', 'team:today')}>${allNow ? 'Show fewer' : `Show all ${now.length}`}</button>` : ''}${h2('Everybody')}`;
  const gone = M.missedLately(), missed = !gone.length ? '' : `${h2('No testimony went in')}<div class="p-said-list p-today p-gone">${gone.map(x => `<button type="button" class="p-one-said p-clock" ${does('leaf', 'bill', x.bill)}><span><b>${big(M.day(x.at))}</b></span> <span><b>It ${esc(x.how)}</b><span class="p-of">${K.named(x.bill)}</span></span>${line('next', 24)}</button>`).join('')}</div>`;
  return { title: 'Team', sub: !l.length ? (gone.length ? 'Nobody is behind now' : 'Nobody is behind') : testimony ? `Testimony on ${about(l)} is behind` : `${few(l.length, 'job')} ${l.length > 1 ? 'are' : 'is'} behind`, tone: l.length ? 'mate' : 'leaf', after: fit(['t5b'], 1),
    html: `${missed}${missed && !today ? h2('Everybody') : ''}${today}<ul class="p-list p-men">${all.map(man).join('')}</ul>${wait.length ? `<div class="p-folds p-count"><div class="p-fold"><button type="button" class="p-line" ${does('approvals')}><span><b>Testimony on ${about(wait.map(r => r.job))} waits for approval</b>, ${nb(esc(wait[0].bill))}${wait.length > 1 ? ' first' : ''}</span>${line('next', 24)}</button></div></div>` : ''}` };
});
place('person', p => {
  if (!M.people().includes(p)) return { title: esc(p), tone: 'stopped', html: '' }; const l = M.mine(p), has = l.map(j => j.bill), k = led(p), me = p === M.me(), gone = me ? M.waiting().flatMap(g => g.jobs).filter(x => /approve|second/.test(x.kind)).map(x => x.bill) : [], also = k.filter(b => !has.includes(b.number) && !gone.includes(b.number));
  const job = j => `<li class="p-job ${coral(j)}"><div><h2>${M.kind(j).title}</h2><p class="p-name"><button type="button" class="cover" ${me ? does('job', j.id) : does('leaf', 'bill', j.bill)}>${K.named(j.bill)}</button></p><p><b>${byWhen(j)}</b>${j.behind && !me && M.whyBehind(j) ? `<br>${esc(M.whyBehind(j))}` : ''}</p></div>${j.behind && !me ? nudge(j, p) : me || !M.canTake(j) ? line('next', 24) : ''}${me ? '' : help(j)}</li>`;
  // Your letters that somebody else is reading come back to you to file: when, so that a day away can be planned.
  const out = !me ? [] : M.waiting().flatMap(g => g.jobs).filter(x => /approve|second/.test(x.kind) && (M.isLead(x.b) || x.by === p));
  const back = out.length ? `${h2('With others now')}<ul class="p-list">${out.map(x => `<li class="p-job mate"><div><p class="p-name"><button type="button" class="cover" ${does('leaf', 'bill', x.bill)}>${K.named(x.bill)}</button></p><p>${esc(M.holder(x))} ${isDoing(x)}</p><p><b>${M.filesNext(x) === p ? 'Then yours to file' : `Then ${esc(M.filesNext(x) || 'whoever leads it')} files it`} by ${M.when(x.cap)}</b></p></div>${line('next', 24)}</li>`).join('')}</ul>` : '';
  return { title: esc(p), tone: me ? 'yours' : 'mate', sub: `${l.length ? few(l.length, 'job') + ' waiting' : 'Nothing waiting'}, leads ${k.length ? few(k.length, 'bill') : 'no bills'}`, after: fit(['t7'], 1),
    html: `${l.length || also.length ? '' : '<div class="p-top"></div>'}${l.length ? `<ul class="p-list">${l.map(job).join('')}</ul>` : ''}${back}${also.length ? `${h2(`${me ? 'You' : esc(p)} ${l.length ? 'also ' : ''}lead${me ? '' : 's'}`)}<div class="p-list">${also.map(b => row(b.number)).join('')}</div>` : ''}` };
});
place('nolead', () => {
  // A bill given a lead stays where it was, in green, until the leaf is closed, so nothing slides out from under the hand.
  // Those heard this week come first, and every row says whether it is.
  const left = 6 - ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(M.date(M.now()).split(' ')[0]), heard = b => M.hearingsOf(b.number).find(h => M.dayOf(h.at) <= left), rank = b => heard(b) ? heard(b).at : 1e9;
  const when = b => { const h = heard(b); return h ? `<b>Hearing ${M.dayOf(h.at) ? M.date(h.at).split(' ')[0] : 'today'} ${M.time(h.at)}</b>` : 'No hearing this week'; };
  const l = M.noLead().slice().sort((a, b) => rank(a) - rank(b)), at = l.find(b => open.has('for:' + b.number)) || l[0], all = M.bills().filter(b => l.includes(b) || (b.leads.length && open.has('led:' + b.number))).sort((a, b) => rank(a) - rank(b)), led1 = b => `<li><button type="button" class="p-row leaf" ${does('leaf', 'bill', b.number)}><span class="p-name">${K.named(b.number)}</span><span><b>${esc(M.leadsOf(b))}</b> ${b.leads.length > 1 || M.isLead(b) ? 'lead' : 'leads'} it</span>${K.tick(28)}</button></li>`;
    // The ones we only monitor are heard too, and need nobody: said once, so that nobody goes looking.
  const only = M.watched().filter(b => !b.leads.length && heard(b)), quiet = only.length ? `<p class="p-only">${only.length > 4 ? few(only.length, 'bill') : M.list(only.map(b => nb(b.number)))} ${only.length > 1 ? 'have hearings' : 'has a hearing'} this week and no lead. We only monitor ${only.length > 1 ? 'them, so none needs' : 'it, so it needs no'} testimony.</p>` : '';
  return { title: l.length ? `${few(l.length, 'bill')} we work on ${l.length > 1 ? 'have' : 'has'} no lead` : 'Every bill has a lead', tone: l.length ? 'stopped' : 'leaf', after: l.length ? el => { fit(['t5'], 1)(el); fit(['t6', 't5b', 't5', 't4'], 3, '.p-free .at h2')(el); } : null,
    html: !l.length ? `<div class="p-list">${[...new Set(M.logOf().filter(e => e.led && M.bill(e.bill) && M.bill(e.bill).leads.length).map(e => e.bill))].map(n => `<button type="button" class="p-row p-still" ${does('leaf', 'bill', n)}><span class="p-when">${esc(M.leadsOf(M.bill(n)))}</span><span class="p-name">${K.named(n)}</span>${line('next', 24)}</button>`).join('')}</div>` : `${quiet}<ul class="p-free">${all.map(b => b.leads.length ? led1(b) : b === at ? `<li class="at"><h2 class="p-big" tabindex="-1">${whole(b.name)}</h2><p class="p-facts"><button type="button" class="p-go" ${does('leaf', 'bill', b.number)}><b class="num">${esc(b.number)}${go}</b></button><span>${esc(M.place(b))}</span><span>${heard(b) ? when(b) : nextWords(b.number).startsWith('No hearing yet') ? nextWords(b.number).replace('No hearing yet', when(b)) : `${when(b)}. ${nextWords(b.number)}`}</span></p>${people(b.number)}</li>` : `<li><button type="button" class="p-row p-still" ${does('leadfor', b.number)}><span class="p-name">${K.named(b.number)}</span><span>${when(b)}</span><span>Choose a lead</span>${line('down', 24)}</button></li>`).join('')}</ul>` };
});

// ---------- the stand-ins for what a main button opens ----------
const mail = j => M.mail(j).join('\n\n');
const foot = (label, verb, id) => `<div class="p-foot"><button type="button" class="btn main" ${does(verb, id)}>${label}${line('tick', 32)}</button></div>`;
place('outside', id => {
  // Opened to be read again, since our position changed after it was written.
  const again = /^doc:/.test(id); if (again) id = id.slice(4);
  const j = M.job(id), k = j && (again ? { ...M.kind(j), out: 'letter', second: 'The testimony is right now' } : M.kind(j)), e = M.logOf().slice().reverse().find(x => x.job === id), b = M.bill(j ? j.bill : e ? e.bill : id);
  if (!b) return { title: 'Somebody has done this', tone: 'leaf', html: '' };
  // Just marked as asked or filed: the panel has nothing left to say, and the line at the foot says it with its Undo.
  if (e && e.finish && e.who === M.me() && (!j || !M.has(j))) queueMicrotask(() => { if (APP.leafOpen && cur && cur.id === 'outside' && cur.arg === id) APP.close(); });
  if (!j || !k.out || !may(j)) { return { title: e ? esc(e.done || 'Done') : 'Done', tone: 'leaf', sub: `${K.named(b.number)}<br>The team can see it.`, html: `<button type="button" class="btn small second" ${does('close')}>Close</button>` }; }
  const name = K.named(j.bill);
  if (k.out === 'capitol') return { title: 'The Capitol’s testimony page', tone: 'none', sub: 'A stand-in. Nothing is really sent.', after: names,
    html: `<div class="p-pretend"><dl><div><dt>Bill</dt><dd>${name}</dd></div><div><dt>Committee</dt><dd>${esc(M.committee(j.code).full)}</dd></div><div><dt>Position</dt><dd>${M.POSITION[b.position]}</dd></div><div><dt>From</dt><dd>${esc(M.me())}, HIPHI</dd></div><div><dt>${j.late ? 'Accepted late until' : 'Due'}</dt><dd>${M.when(j.cap)}</dd></div><div><dt>Testimony</dt><dd>For ${esc(j.bill)}</dd></div></dl></div>${foot('I have filed it', 'finish', id)}` };
  // The email, to change first. Gmail opens it in its own tab; whether it was sent, only the person can say.
  if (k.out === 'email') { const to = M.chairsTo(b), key = 'mail:' + id, text = drafts[key] != null ? drafts[key] : mail(j), sent = M.mailed(id);
    return { title: to.length > 1 ? 'Email both chairs' : `Email ${esc(to[0].name)}`, tone: 'none', sub: M.withIt(j).length > 1 ? `${M.withIt(j).length} bills in one email` : `${K.named(j.bill)}`, after: names,
      html: `<div class="p-pretend p-mail"><dl><div><dt>To</dt><dd class="p-to">${to.filter(l => l.email).map(l => `<span>${esc(l.email).replace('@', '<wbr>@')}</span>`).join('')}</dd></div><div><dt>About</dt><dd>${esc(M.subject(j)).replace(/([HS]B) (\d)/g, '$1\u00a0$2')}</dd></div></dl>${K.also(j)}<textarea data-draft="${esc(key)}" aria-label="The message">${esc(text)}</textarea></div><div class="p-foot p-two">${sent ? '<p class="p-ask">Did you send it?</p>' : ''}<p class="p-reach p-long"${M.tooLong(j, null, text) ? '' : ' hidden'}>It is too long for Gmail to take by itself. It is copied when you press, and you paste it into the email.</p><a class="btn ${sent ? 'second' : 'main'}" href="${esc(M.gmail(j, text))}" data-gmail="${esc(id)}" target="_blank" rel="noopener" ${does('mailed', id)}>${sent ? 'Open it again' : APP.phone.matches ? 'Open it in your email' : 'Open it in Gmail'}${K.out(32)}</a><button type="button" class="btn ${sent ? 'main' : 'second'}" ${does('finish', id)}>${k.second}${line('tick', 32)}</button><button type="button" class="p-line p-copy" data-do="copymail" data-a="${esc(id)}">Copy the message<i>${SHEETS}</i></button></div>` }; }
  const text = M.letter(j) || [], c = j.comment;
  return { title: 'The Google Doc', tone: 'none', sub: 'A stand-in for practice. On the real tracker the testimony opens in Google Docs.', after: names,
    html: `<div class="p-doc"><div class="paper"><p class="p-docname">${name}</p><dl class="p-head">${M.head(j.bill, j).map(([t, x]) => `<div><dt>${t}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>${j.wrote !== undefined ? `<div class="comment">${esc(K.band(j).text)}</div>` : ''}${c && c.para == null ? `<div class="comment">${c.by ? `<b>${c.by === M.me() ? 'You' : esc(c.by)} asked for a change:</b> ` : ''}${esc(c.text)}</div>` : ''}${text.map((t, i) => { const key = `doc:${id}:${i}`, hot = c && c.para === i; return `<div class="p-edit${hot ? ' hot' : ''}"><textarea rows="1" data-draft="${esc(key)}" aria-label="Paragraph ${i + 1}">${esc(drafts[key] != null ? drafts[key] : t)}</textarea>${hot ? `<div class="comment">${c.by ? `<b>${esc(c.by)}</b> ` : ''}${esc(c.text)}</div>` : ''}</div>`; }).join('')}<p class="p-from">${esc(K.signs(j))}</p></div></div>${foot(k.second, again ? 'rightnow' : 'sendletter', id)}` };
});

// Which control in the leaf something is, so it can be found again after a redraw.
const KEYS = 'button, a, input, textarea, select';
const spot = e => { const l = $('#leaf'); return e && l && l.contains(e) && e.id !== 'leaf-title' ? { i: $$(KEYS, l).indexOf(e), d: e.dataset.nudged ? 'nudge' : e.dataset.do, a: e.dataset.nudged || e.dataset.a, b: e.dataset.b } : null; };
const same = s => s.d && $$(KEYS, $('#leaf')).find(e => e.dataset.do === s.d && e.dataset.a === s.a && e.dataset.b === s.b);

// ---------- what the buttons here do ----------
const V = APP.verbs;
// The same control again after a change, even when others came or went; or the one named.
const stay = async (fn, next) => { const was = spot(document.activeElement), e = await APP.change(fn, { stay: true }); if (next && e) land(next); else { const f = was && same(was); if (f) f.focus({ preventScroll: true }); } return e; };
K.stay = stay;
// A bill set beforehand for a note that was never written is not there the next time.
const unaim = () => Object.keys(mem).filter(k => /^talk:[^:]+:bill$/.test(k)).map(k => k.slice(0, -5)).forEach(k => { if (!(drafts[k] || '').trim() && !mem[k + ':promise'] && !mem[k + ':refused']) letGo(k); });
const box = k => `[data-draft="${CSS.escape(k)}"]`, letGo = key => Object.keys(mem).concat(['', ':who', ':leg', ':at', ':bill'].map(x => key + x)).forEach(k => { if (k === key || k.startsWith(key + ':')) delete drafts[k]; });
Object.assign(V, {
  going: (id, on) => stay(() => A.going(M.hearing(id), on), '[data-key=going]'),
  // The chair's no, from the line that says they promised or were asked.
  filenext: (id, who) => { open.delete('next:' + id); return stay(() => A.fileNext(id, who), `[data-key="${CSS.escape('next:' + id)}"]`); },
  // From a chair's phone number to the note: the box is there already, or it opens with them. From a hearing the note is about the bill heard there; else, with one request of yours to them, about that one. With several, none is chosen until you choose.
  talkto: (id, n) => { if (/^at:/.test(n || '')) return land(box('talk:' + n.slice(3))); const from = /^on:/.test(n || '') && n.slice(3).split(',').filter(Boolean); if (n && !from) { open.add('notes:' + n); aim('talk:' + n, 'leg', id); APP.redraw(); return land(box('talk:' + n)); } const k = 'talk:' + id, l = from || M.raise(id).asks.filter(x => x.mine && !x.done).map(x => x.bill.number); if (!$(box(k), root())) APP.leaf('legislator', id); aim(k, 'bill', l.length === 1 ? l[0] : ''); APP.redraw(); land(box(k)); },
  recall: id => stay(() => A.recall(id)),
  heard: (n, x) => { const [id, w] = x.split('|'), b = M.bill(n), l = M.legislator(id), yes = w === 'will_schedule'; if (b.ask && (b.ask.each[id] || {}).word === w) return; open.delete('ans:' + n); return stay(async () => Object.assign(await A.note({ leg: id, legs: [id], bill: n, text: '', promised: yes, refused: !yes, who: M.me(), at: M.now() }), { say: `${n}: ${l.name} ${yes ? `promised ${b.heard ? 'a vote' : 'a hearing'}` : 'said no'}` }), `[data-key="${CSS.escape('ans:' + n)}"]`); },
  unfile: async id => { const own = !!$('#leaf [data-was="past"]'), e = await APP.change(() => A.unfile(id), { stay: true }); if (e && own) APP.back(); else again(); },
  wholetitle: n => { open.add('title:' + n); if (APP.leafOpen) { const p = $('#leaf .p-title'); p.classList.add('all'); p.nextElementSibling.remove(); $('#leaf-title').focus({ preventScroll: true }); } else APP.draw(); },
  unfold: key => { const on = !open.has(key); on ? open.add(key) : open.delete(key); again(on && key.startsWith('name:') ? '.p-form input' : on && key.startsWith('nudge:') ? '.p-nudge .btn' : `[data-key="${CSS.escape(key)}"]`); },
  pickpos: n => { const k = 'pos:' + n, on = !open.has(k); on ? open.add(k) : open.delete(k); if (APP.leafOpen) $('.leaf-body').scrollTop = 0; again('[data-key=pos]'); },
  // Chosen: the choice folds away again, and says what it now is.
  position: async (n, p) => { const v = p === 'm' ? 'm' : +p, at = APP.leafOpen || APP.view === 'bill'; if (!at) return APP.change(() => A.position(n, v), { stay: true, tell: true }); const had = open.has('pos:' + n); open.delete('pos:' + n); const e = await stay(() => A.position(n, v), K.placing ? null : '[data-key=pos]'); if (!e && had) { open.add('pos:' + n); again(); } },
  togglelead: (n, who) => { const b = M.bill(n); if (who === M.me() && b.leads.length === 1 && b.leads[0] === who) { open.delete('lead:' + n); open.delete('two:' + n); return again('[data-key=lead]'); }      // the only lead, marked already: that settles it. Stepping down has its own button
    const off = b.leads.includes(who), more = adding(b) || !b.leads.length; if (M.can.leads && (off || more)) open.add('lead:' + n); else open.delete('lead:' + n); open.delete('two:' + n); return stay(() => off ? A.unlead(n, who) : A.lead(n, who, !more), off || more ? null : '[data-key=lead]'); },
  lead: (n, who) => stay(() => A.lead(n, who || M.me()), '[data-key=lead]'),
  unlead: n => { open.delete('lead:' + n); return stay(() => A.unlead(n, M.me()), '[data-do=lead]'); },
  follow: n => stay(() => A.follow(n, !M.follows(M.bill(n))), '[data-do=follow]'),
  // Whoever adds it leads it, and is asked at once whether that is right.
  // Adding a bill asks first which issue and who leads it; nothing is saved until Done.
  track: n => { open.add('add:' + n); if (APP.leafOpen && cur && cur.id === 'untracked' && cur.arg === n) return again('#leaf-title'); APP.leaf('untracked', n); },
  addsave: async n => { const f = F.outside(n); if (!f) return; const send = K.chosen(f).send, e = await stay(() => A.track(n, f, send)); if (!e) return; K.forgetNew(f.id); open.delete('add:' + n); if (APP.view === 'bill' && APP.arg === n) return APP.close(); again('#leaf-title'); return e; },
  moveissue: async n => { const x = $(`[data-mv="${CSS.escape(n)}"]`, root()), to = x && x.value; if (!to) return x && x.focus(); const k = 'move:' + n; open.delete(k); const e = await stay(() => A.moveIssue(n, to === 'none' ? null : to), `[data-key="${CSS.escape(k)}"]`); if (!e) { open.add(k); again(); } },
  untrack: async n => { const e = await APP.change(() => A.untrack(n), { stay: true, tell: true }); if (e) { APP.go('bills'); $('.view:not([hidden]) h1, nav [aria-current]')?.focus({ preventScroll: true }); } return e; },
  // From Next Up: the bill, with the choice for each chair open and in sight.
  answer: n => { const b = M.bill(n), on = b && (b.asked || b.promised || b.refused); if (on) open.add('ans:' + n); APP.leaf('bill', n); land(on ? '.p-answer button' : box('talk:' + n)); },
  // A chair said no: the team gets it on the bill, already written, to change or to send.
  tellno: n => { const b = M.bill(n), k = 'say:' + n; if (!b || !b.ask) return; if (!(drafts[k] || '').trim()) { drafts[k] = K.noSays(b); const p = !reached(n).length && M.tellFirst(b); if (p) drafts[k] = `@${p} ${drafts[k]}`; } V.tellteam(n); },
  // A teammate's job, done by you: it opens where your own jobs do.
  takeover: async id => { const e = await APP.change(() => A.take(id), { stay: true, tell: true }); if (e) APP.go('next-up', id); return e; },
  approveown: id => stay(() => A.finish(id)),
  // A point goes on the list this bill shows: its own, or the issue's when it has none of its own.
  newpoint: n => { open.add('newpt:' + n); APP.redraw(); APP.draw(); point(n); },
  nopoint: n => { open.delete('newpt:' + n); delete drafts['pt:' + n]; APP.redraw(); APP.draw(); point(n, '[data-do=newpoint]'); },
  keeppoint: async n => { const t = (drafts['pt:' + n] || '').trim(), x = M.pointsOn(n); if (!t) return point(n); if (await APP.change(() => x.issue ? A.addPoint(x.issue.name, t) : A.addToBill(n, t), { stay: true })) { open.delete('newpt:' + n); delete drafts['pt:' + n]; APP.redraw(); APP.draw(); point(n, '[data-do=newpoint]'); } },
  handto: (id, who) => { open.delete('hand:' + id); return who === M.me() ? V.takeover(id) : stay(() => A.give(id, who)); },
  picklead: n => { const k = 'lead:' + n, on = !open.has(k); on ? open.add(k) : open.delete(k); if (APP.leafOpen) $('.leaf-body').scrollTop = 0; again('[data-key=lead]'); },
  newlead: async (n, who) => { open.delete('lead:' + n); open.delete('for:' + n); open.add('led:' + n); const list = cur && cur.id === 'nolead', e = await stay(() => A.lead(n, who)); if (e) land(list ? (M.noLead().length ? '.p-free .at h2' : '#leaf-title') : '[data-key=lead]'); },
  leadfor: n => { [...open].filter(k => k.startsWith('for:')).forEach(k => open.delete(k)); open.add('for:' + n); again('.p-free .at h2'); },
  nudge: (id, who) => { open.delete(`nudge:${id}|${who}`); return stay(() => A.nudge(id, who), `[data-nudged="${CSS.escape(id)}"]`); },
  promise: key => { mem[key + ':promise'] = !mem[key + ':promise']; mem[key + ':refused'] = false; again('.p-tick'); },
  refused: key => { mem[key + ':refused'] = !mem[key + ':refused']; mem[key + ':promise'] = false; again('.p-tick.p-no'); },
  whichchair: (key, id) => { mem[key + ':chair'] = id; again(`[data-do=whichchair][data-b="${CSS.escape(id)}"]`); },
  promiseday: (key, t) => { mem[key + ':day'] = mem[key + ':day'] === +t ? false : +t; again(`[data-do=promiseday][data-b="${t}"]`); },
  editnote: id => { const k = 'edit:' + id, on = !open.has(k); if (on) open.add(k); else { open.delete(k); letGo(k); } again(on ? box(k) : `[data-do=editnote][data-a="${CSS.escape(id)}"]`); },
  // A note. What was typed goes only once it is saved.
  talk: async (key, ctx) => {
    const c = JSON.parse(ctx), get = k => drafts[`${key}:${k}`], old = c.note && M.state().notes.find(t => t.id === c.note), promised = mem[key + ':promise'] ? mem[key + ':day'] || true : false, refused = !!mem[key + ':refused'], text = String(drafts[key] != null ? drafts[key] : old ? old.text : '').trim(); if (!text && !promised && !refused) return land(box(key));
    const two = (promised || refused) && c.two ? M.chairsOf(M.bill(c.bill)) : [], by = two.length > 1 ? mem[key + ':chair'] : null; if (two.length > 1 && !by) { APP.say('Choose who said so'); return land('[data-do=whichchair]'); }
    const said = { text, leg: get('leg') || c.leg, who: get('who') || (old ? old.who : M.me()), at: get('at') != null ? get('at') * 24 + 12 : old ? old.at : M.now(), bill: c.bill || (get('bill') != null ? get('bill') || null : old ? old.bill : null) };
    const e = old ? await stay(() => A.editNote(old.id, said)) : await stay(() => A.note(Object.assign(said, { promised, refused }, by ? { leg: by === 'all' ? two[0] : by, legs: by === 'all' ? two : [by] } : {}))); if (!e) return; letGo(key); if (old) open.delete(key); again(old ? `[data-do=editnote][data-a="${CSS.escape(old.id)}"]` : box(key));
  },
  // The next letter, begun early (practice copy). A letter begun from an old one stays open: you came for the new one, not to go back to the old.
  keepearly: async n => { const b = M.bill(n), said = nextText(b).map((x, i) => { const d = drafts[`early:${n}:${i}`]; return d == null ? x : d; }), reused = !!from[n], e = await APP.change(() => A.early(n, said), { stay: true }); if (!e) return; said.forEach((x, i) => delete drafts[`early:${n}:${i}`]); delete from[n]; if (reused) { again(); land('#leaf-title'); } else APP.back(); },
  // An earlier letter as the start of a new one: into the letter being written now, or into the next one. A bill with no letter to come asks for which bill.
  reuse: async (key, to) => {
    const x = M.pastLetter(key), b = to || x.bill, how = M.nextLetter(b); if (!how) { open.add('reuse:' + key); return again('.p-reuse select'); }
    const text = (b === x.bill && M.wentIn(x.past)) || M.template(M.bill(b)); open.delete('reuse:' + key); if (how === 'now') { const e = await stay(() => A.reuse(b, text)); if (e) APP.leaf('outside', M.jobsFor(b).find(j => j.kind === 'write').id); return; }
    Object.keys(mem).forEach(k => { if (k.startsWith(`early:${b}:`)) delete drafts[k]; }); from[b] = { text, year: x.year, num: x.num }; APP.leaf('early', b);
  },
  reusefor: (key, b, el) => { const s = el.closest('.p-reuse').querySelector('select'); if (s.value) V.reuse(key, s.value); else s.focus(); },
  // Word for a teammate: the page of the bill, with the cursor where it is written.
  tellteam: n => { if (APP.views.bill && V['bp-tell']) { APP.open('bill', n); queueMicrotask(() => V['bp-tell'](n)); } else APP.leaf('told', n); },
  tell: async n => { const k = 'say:' + n, t = (drafts[k] || '').trim(); if (!t) return land(box(k)); const e = await stay(() => A.tell(n, t)); if (e) { delete drafts[k]; again(); if (document.activeElement?.matches?.('textarea,input')) document.activeElement.blur(); land('[data-do=untell]'); } },      // not back into the empty box: a box with the cursor in it holds back what others do
  untell: id => stay(() => A.untell(id), '[data-draft^="say:"]'),
  approvals: who => { APP.go('bills', null, 'testimony'); if (V.billsby) V.billsby(who || 'all'); const s = document.querySelector('#v-bills .lt-state:is([aria-label^="Waiting for approval"],[aria-label^="Second look"])'); if (s) s.scrollIntoView({ block: 'start' }); },
  // A name goes in after what is typed.
  naming: (n, p) => { const k = 'say:' + n; drafts[k] = `${(drafts[k] || '').replace(/@\w*$/, '').replace(/\s*$/, '')} @${p}${p ? ' ' : ''}`.trimStart(); again(); const f = $(box(k), root()); if (f) { f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); } },
  word: () => { const t = M.unread()[0]; if (!t) return; if (APP.leafOpen) APP.close(true); APP.leaf('told', t.bill); A.seen(t.bill); },
  // A Google Doc keeps every word by itself, and so does its stand-in: the letter is the same wherever it is looked at next.
  rightnow: async id => { const j = M.job(id), t = j && M.letter(j); if (!t) return APP.close(); const said = t.map((x, i) => drafts[`doc:${id}:${i}`] ?? x), e = await APP.change(() => A.letter(id, said, true), { stay: true }); if (!e) return; t.forEach((x, i) => delete drafts[`doc:${id}:${i}`]); APP.close(); },
  sendletter: async id => { const j = M.job(id), t = M.letter(j), said = t && t.map((x, i) => { const d = drafts[`doc:${id}:${i}`]; return d == null ? x : d; }); if (said && said.some((x, i) => x !== t[i])) { const e = await APP.change(() => A.letter(id, said), { stay: true }); if (!e) return; } else if (j.wrote !== undefined && touched.has(id)) await APP.change(() => A.letter(id, t), { stay: true }); if (t) t.forEach((x, i) => delete drafts[`doc:${id}:${i}`]); V.finish(id); },
  // One more bill in the same email. What somebody has typed over the message stays, and the bill's line goes in before the greeting at its end, or out again.
  also: (id, other) => { const j = M.job(id), o = M.job(other), key = 'mail:' + id; if (!j || !o) return; const on = A.also(id, other); if (drafts[key] != null) { const add = `\n\nI also ask you to schedule a hearing on ${o.b.num}.`, t = drafts[key].split(add).join('').split('\n').filter(x => !x.startsWith(`- ${o.b.num}`)).join('\n'), at = t.lastIndexOf('\n\nMahalo'); drafts[key] = !on ? t : at < 0 ? t + add : t.slice(0, at) + add + t.slice(at); } APP.redraw(); },
  copymail: (id, b, el) => V.copy($(box('mail:' + id)).value, b, el),
  copy: async (text, b, el) => {
    let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; el.after(t); t.select(); ok = document.execCommand('copy'); t.remove(); el.focus({ preventScroll: true }); }
    const i = $('i', el), was = el.was || (el.was = i.innerHTML); i.innerHTML = ok ? `${line('tick', 24, 3.4)}<b>Copied</b>` : '<b>Could not copy</b>'; el.classList.add('did'); APP.say(ok ? 'Copied' : 'Could not copy'); clearTimeout(el.t); el.t = setTimeout(() => { i.innerHTML = was; el.classList.remove('did'); }, 4000);
  },
});
const touched = new Set(); let docT = 0, docNew = false;
const keepDoc = () => { clearTimeout(docT); if (!M.DEMO) return; const ids = new Set(Object.keys(mem).filter(k => /^doc:.*:\d+$/.test(k)).map(k => k.slice(4).replace(/:\d+$/, ''))); let any = false;
  ids.forEach(id => { const j = M.job(id), t = j && j.d && M.letter(j); if (!t) return; const said = t.map((x, i) => mem[`doc:${id}:${i}`] ?? x); if (said.some((x, i) => x !== t[i])) { store.words[j.d.id] = said; touched.add(id); any = true; } }); if (any) { saveStore(); docNew = true; } };
const shut = APP.close; APP.close = (...a) => { keepDoc(); shut(...a); if (docNew) { docNew = false; M.refresh('own'); } };
document.addEventListener('change', ev => { const k = ev.target.dataset && ev.target.dataset.draft; if (k && ev.target.tagName === 'SELECT' && /:(bill|leg)$/.test(k)) { drafts[k] = ev.target.value; noTick(k.replace(/:(bill|leg)$/, '')); again(box(k)); } });
document.addEventListener('input', ev => { const k = ev.target.dataset && ev.target.dataset.draft; if (!k) return; drafts[k] = ev.target.value; if (ev.target.tagName === 'TEXTAREA') grow(ev.target);
  if (k.startsWith('say:')) { ev.target.closest('.p-say').querySelector('.p-reach').textContent = reachWords(k.slice(4)); const w = ev.target.closest('.p-say').querySelector('.p-who'), t = document.createElement('div'); t.innerHTML = sayBox(k.slice(4)); w.innerHTML = t.querySelector('.p-who').innerHTML; }      // the names offered follow what is typed after @
  if (k.startsWith('doc:')) { clearTimeout(docT); docT = setTimeout(keepDoc, 400); }
  if (k.startsWith('mail:')) { const a = $('[data-gmail]'); if (a) { const j = M.job(a.dataset.gmail); a.href = M.gmail(j, ev.target.value); $('.p-long').hidden = !M.tooLong(j, null, ev.target.value); } }           // Gmail gets the words as they are now
});
document.addEventListener('submit', ev => { const f = ev.target; if (f.dataset.form !== 'rename') return; ev.preventDefault(); const n = f.dataset.a, name = $('input', f).value.trim(); open.delete('name:' + n); delete drafts['name:' + n]; if (name && name !== M.nameHeld(M.bill(n)) && !(M.bill(n).named && name === M.bill(n).name)) return stay(() => A.rename(n, name), `[data-key="${CSS.escape('name:' + n)}"]`); again(`[data-key="${CSS.escape('name:' + n)}"]`); });
document.addEventListener('keydown', ev => {
  // In a note or a message Enter saves, and Shift with Enter starts a line, as in the talking points. While a name is half typed after @, Enter puts in the first one offered.
  const own = ev.target.tagName === 'TEXTAREA' && /^(talk|say|edit|pt):/.test(ev.target.dataset.draft || '');
  if (own && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); ev.stopImmediatePropagation(); const box = ev.target.closest('.p-add, .p-newpt'), part = (ev.target.value.match(/@(\w*)$/) || [])[1], name = ev.target.dataset.draft.startsWith('say:') && part != null && !M.people().includes(part) && $('.p-who button', box), b = name || $('.btn.main', box); return b && b.click(); }
  if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey) && !APP.leafOpen && ev.target.closest('.p-add')) { ev.preventDefault(); const b = ev.target.closest('.p-add').querySelector('.btn.main'); return b && b.click(); }
  if (!APP.leafOpen || !cur) return; const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName);
  if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey) && ev.target.closest('.p-add')) { ev.preventDefault(); return $('.p-add .btn').click(); }
  if (cur.id !== 'sort' || typing || ev.metaKey || ev.ctrlKey || ev.altKey) return; const all = $$('.p-three button'); if (!all.length) return;
  if ('123'.includes(ev.key)) { ev.preventDefault(); all[ev.key - 1].focus({ preventScroll: true }); all[ev.key - 1].click(); }
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key]; if (d) { ev.preventDefault(); const i = all.indexOf(document.activeElement); all[i < 0 ? 0 : (i + d + 3) % 3].focus({ preventScroll: true }); }
});
// Back and Undo return to the very place the person was: same scroll, same control. (Belongs in app.js; wrapped here so that file stays as it is.)
const trail = [], { leaf, back, undo } = APP; let last = null;
const goto = s => (s && (same(s) || $$(KEYS, $('#leaf'))[s.i]) || $('#leaf-title')).focus({ preventScroll: true });
document.addEventListener('focusin', ev => { last = spot(ev.target) || last; });
APP.leaf = (id, arg) => { if (APP.leafOpen) trail.push({ y: $('.leaf-body').scrollTop, at: spot(document.activeElement) || last }); else trail.length = 0; const on = APP.leafOpen ? cur && cur.id === 'bill' ? cur.arg : '' : APP.view === 'bill' ? APP.arg : ''; unaim(); if (id === 'committee' && on && M.bill(on) && (M.season().over || M.live().includes(M.bill(on)))) aim('talk:' + arg, 'bill', M.bill(on).number); leaf(id, arg); };
APP.back = () => { const t = trail.pop(); back(); if (t && APP.leafOpen) { $('.leaf-body').scrollTop = t.y; goto(t.at); } };
APP.undo = n => { const was = last; const e = undo(n); Promise.resolve(e).then(() => { if (APP.leafOpen && !$('#leaf').contains(document.activeElement)) goto(was); }); return e; };
// Closing the leaf folds what was opened; typed words stay.
new MutationObserver(() => { if ($('#leaf').hidden) { open.clear(); unaim(); Object.keys(from).forEach(k => delete from[k]); cur = K.placing = null; } }).observe($('#leaf'), { attributes: true, attributeFilter: ['hidden'] });
