// Everything tucked away, each drawn in the side leaf. PLACES[id](arg) returns { title, sub, tone, html, after(el) }; the facts all come from M.
// What a person has half typed or opened lives in drafts and open, so a redraw never loses it.
import * as M from './m.js';
import * as A from './act.js';
import { KIT as K } from './kit.js';
import * as AWAY from './awayui.js';
import * as C from './count.js';
import { APP } from './app.js';
import { can } from './can.js';
import { typed, untype, basis, store, saveStore, mine } from './keep.js';
import * as F from './fetched.js';
import * as W from './words.js';
import { reach, reachWords as say } from './reach.js';
import { heldFor } from '../staff6/data.js';
const { esc, does, line } = K;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
// What is typed in any box here is kept until it is saved, also through a reload and a lost sign-in (keep.js).
const mem = {}, drafts = new Proxy(mem, { get: (o, k) => k in o ? o[k] : typeof k === 'string' ? typed('d:' + k) || undefined : undefined, set: (o, k, v) => { o[k] = v; if (typeof v === 'string' || v == null) typed('d:' + k, v || ''); return true; }, deleteProperty: (o, k) => { const was = k in o ? o[k] : typed('d:' + k) || undefined; delete o[k]; if (untype('d:' + k, was) && k.startsWith('say:')) o[k] = ''; return true; } }), open = new Set(); let cur = null;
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
// Somebody else's job is told, never ordered, and never said to be under way: the tracker knows who has it, not what they are doing.
const HAS = { file: 'has it to file', late: 'has it to file', fix: 'has the testimony to fix', write: 'has the testimony to write', approve: 'has it to approve', second: 'has it for the second approval', position: 'has our position to choose', assign: 'has a lead to choose', check: 'has to say if it was filed', no: 'has to tell the team a chair said no' };
// A job for several leads that nobody has begun: "Ivy or Noa will write it".
const WILL = { fix: 'will fix the testimony', approve: 'will approve it', second: 'will give the second approval', file: 'will file it', late: 'will file it', check: 'will say if it was filed', write: 'will write it', ask: 'will ask for a hearing', vote: 'will ask for a vote', position: 'will choose our position', assign: 'will choose who leads it', no: 'will tell the team a chair said no' }, isDoing = j => { if (AWAY.approveSay(j)) return / or /.test(M.holder(j)) ? `would approve it, but ${M.others(j).length > 2 ? 'all' : 'both'} are away` : 'would approve it, but is away'; if (j.kind === 'second' && M.secondAway(j).length) return / or /.test(M.holder(j)) ? 'would give the second approval, but both are away' : 'would take a second look, but is away'; const t = / or /.test(M.holder(j)) || M.asking(j) ? WILL[j.kind] : HAS[j.kind]; return j.kind === 'write' && j.d ? t.replace('write it', 'finish the testimony').replace('to write', 'to finish') : t; };
const dueBy = j => j.kind === 'no' ? `it stops ${M.date(j.cap)}` : j.kind === 'check' ? `heard ${M.when(j.start)}` : `${j.late ? 'past the deadline, accepted until' : M.due(j).whose === 'team' ? (/approve|second/.test(j.kind) ? 'approve by' : /position|assign/.test(j.kind) ? 'choose by' : 'send it by') : 'due'} ${M.when(M.due(j).t)}`, does2 = j => M.has(j) ? `<b>You</b>: ${low(todo(j))}` : `<b>${esc(M.holder(j))}</b> ${isDoing(j)}, ${dueBy(j)}`;
const todo = j => { const d = M.due(j), t = M.kind(j).title; return j.kind === 'no' ? `Tell the team: ${low(t)}. It stops ${M.date(j.cap)}` : j.kind === 'check' ? `${t} It was heard ${M.when(j.start)}` : j.late ? `${t}, accepted until ${M.when(d.t)}` : `${t} by ${M.when(d.t)}`; };
const wrote = j => /approve|second/.test(j.kind) && j.by ? `${you(j.by)} wrote it` : '';
// A teammate's testimony: both times, the team's and the Capitol's, and who wrote it when it waits to be read.
const times = j => { const d = M.due(j); return [...(/^(check|no)$/.test(j.kind) || M.asking(j) ? [big(dueBy(j))] : j.late || M.isLate(j) && d.whose !== 'team' ? [M.lateSays(j)] : d.whose === 'team' ? [big(dueBy(j)), `The Capitol’s deadline is ${M.when(d.then)}`] : [`The Capitol’s deadline is ${M.when(d.t)}`]), M.movedSays(j), wrote(j), M.oneSays(j)].filter(Boolean); };
// A hearing in two lines, day then hour, in the words Next Up uses: "Hearing Wed 18 March", "3:00 PM, room 225".
const heardDay = h => `Hearing ${M.dayOf(h.at) > 1 ? M.date(h.at) : M.day(h.at)}`, heardAt = h => `${M.time(h.at)}, ${esc(M.roomSay(h))}`;
// A hearing to ask for is told by the last day it helps to ask. One we do not ask for (we oppose the bill, or have no position) is told by the day the bill stops without it.
const nextWords = n => { const b = M.bill(n), a = M.answer(n), h = M.hearingsOf(n)[0], t = M.askDay(n), by = t != null ? M.date(t) : ''; return a.stopped ? (b.year < new Date().getFullYear() ? `Stopped in ${b.year}` : 'Stopped this year') : b.stage === 'law' ? 'It is law' : b.stage === 'governor' ? 'With the Governor' : b.stage === 'floor' ? 'No vote day set yet' : h ? `${heardDay(h)}, ${heardAt(h)}` : a.lost ? `${esc(a.lost)}${!b.asked && !b.promised && !b.refused && by ? `, ask for a new one by ${by}` : ''}` : b.stage === 'final' ? '' : a.refused && !M.differ(b) ? a.refused : a.promised ? a.promised : M.differ(b) ? M.askSays(b) : a.heard ? a.heard : b.asked ? M.askSays(b) : by ? `No hearing yet, ask by ${by}` : a.needs ? `No hearing yet, stops ${a.needs}` : M.noneYet(b); };
// said: the job above already gives the day to ask by, so only what happens without it is left to say (R-450).
const needs = (n, said) => { const b = M.bill(n), a = M.answer(n), t = said ? null : M.askDay(n), it = a.heard ? 'a vote' : 'a hearing'; return b.position === 'm' || !a.needs || a.stopped ? '' : a.promised ? `The Capitol has not set it yet. Without one it stops ${a.needs}` : b.refused ? `Without ${it} it stops ${a.needs}` : b.asked ? `${a.heard ? 'Asked for a vote, no answer yet. ' : ''}Without ${it} it stops ${a.needs}` : t != null ? `Ask for ${it} by ${M.date(t)}, or it stops ${a.needs}` : `Without ${it} it stops ${a.needs}`; };
// Whose move it is, as a class. The coral comes from M.toneOf, so a bill is the same colour here as in every view.
const TONE = { capitol: 'sea', mate: 'mate', stopped: 'p-still', watch: 'p-watch' };
const coral = j => { const t = M.toneOf(j); return t === 'now' ? 'p-now' : t; };
const toneOf = w => w.job ? coral(w.job) : TONE[w.tone];

// What the team gets when a chair says no: who answered what, and when the bill stops.
K.noSays = b => `${M.eachSays(b)}. ${b.num} stops on ${M.date(b.gate.t)} unless it gets a ${b.heard ? 'vote' : 'hearing'}.`;
K.next = nextWords; K.needs = needs; K.toneOf = toneOf; K.open = open; K.place = place; K.drafts = drafts; K.again = f => again(f); K.land = s => land(s); K.grow = grow;                             // the search uses the same words and colours

// ---------- small shared pieces ----------
const h2 = t => `<h2 class="p-h">${t}</h2>`;
// What opens something ends in a small chevron that never leaves its last word.
const go = '<svg class="p-go-i" width="20" height="20" viewBox="0 0 32 32" aria-hidden="true"><path d="M12.500 8.500 20 16l-7.500 7.500" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ends = t => { const w = t.split(' '), z = w.pop(); return `${esc(w.join(' '))} ${K.nb(esc(z) + go)}`; };
// By when: a clock for today, a page of the calendar for a later day, as in Next Up.
const page = t => { const [wd, n] = M.date(t).split(' '); return `<svg class="p-cal" viewBox="0 0 92 100" aria-hidden="true"><path d="M0 30V18A18 18 0 0 1 18 0H74A18 18 0 0 1 92 18V30Z" style="fill:var(--ink)"/><path d="M0 30H92V82A18 18 0 0 1 74 100H18A18 18 0 0 1 0 82Z" fill="#fff"/><text x="46" y="22" style="font-size:19px;fill:#fff">${wd}</text><text x="46" y="83" style="font-size:52px;fill:var(--ink);letter-spacing:-.03em">${n}</text></svg>`; };
const pic = (t, size) => M.dayOf(t) <= 0 ? K.clock(t, size || 112) : page(t);
const SHEETS = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 8.500h8.500a1.500 1.500 0 0 1 1.500 1.500v9a1.500 1.500 0 0 1-1.500 1.500H9A1.500 1.500 0 0 1 7.500 19v-9A1.500 1.500 0 0 1 9 8.500zM15.500 5.500V5A1.500 1.500 0 0 0 14 3.500H5A1.500 1.500 0 0 0 3.500 5v9A1.500 1.500 0 0 0 5 15.500" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const copy = (text, what, shown) => `<button type="button" class="p-copy" ${does('copy', text)} aria-label="Copy ${esc(what)}">${shown ? `<span>${esc(text)}</span>` : ''}<i>${SHEETS}</i></button>`;
const dial = p => p.replace(/[^\d+]/g, '');
// Words already typed keep the person and the bill they are about: a button beside somebody else never moves them.
const noTick = key => ['promise', 'refused', 'day', 'chair'].forEach(f => delete drafts[`${key}:${f}`]);                  // a yes or no is about one bill and one legislator, never carried to another
const aim = (key, field, v) => { if ((drafts[key] || '').trim()) return; if (String(drafts[`${key}:${field}`] ?? '') !== String(v)) noTick(key); drafts[`${key}:${field}`] = v; };
const talkBtn = (id, n) => `<button type="button" class="p-quiet p-wrote" ${does('talkto', id, n)}>Write down a talk</button>`;
const contact = (c, talk) => !c || !(c.phone || c.email) ? '<p class="p-none">No phone or email is listed yet.</p>' : `<div class="p-call">${c.phone ? `<p class="p-phone">${APP.phone.matches ? `<a href="tel:${esc(dial(c.phone))}">${esc(c.phone)}</a>` : copy(c.phone, 'the phone number ' + c.phone, true)}</p>` : ''}${c.email ? `<p>${APP.phone.matches ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : copy(c.email, 'the email address ' + c.email, true)}</p>` : ''}${c.room ? `<p class="p-room">Office, room ${esc(String(c.room).replace(/^(conference )?room\s*/i, ''))}</p>` : ''}${talk ? talkBtn(c.id, talk === true ? null : talk) : ''}</div>`;
// ---------- notes of talks with legislators ----------
// The days a chair can have meant: the next working days, up to the last one that still helps.
const days = b => Array.from({ length: b.needs ? 60 : 21 }, (_, i) => (i + 1) * 24 + 12).filter(t => !/^(Sat|Sun)/.test(M.date(t))).filter(t => !b.needs || M.dayOf(t) <= M.dayOf(b.needs));
// Five of them, and the rest behind Later. at: the day that is written down now; pressed again, it is taken off.
const dayPick = (b, at, key, press, bare) => { if (!can.promised) return ''; const all = days(b), on = at == null || at === true || at === false ? null : M.dayOf(at), k = 'later:' + key, more = open.has(k), l = all.slice(0, more ? 60 : 5), month = t => M.date(t).split(' ')[2]; if (on != null && !l.some(t => M.dayOf(t) === on)) l.push(on * 24 + 12); l.sort((x, y) => x - y);
  return l.length ? `<div class="p-which p-days" role="group" aria-label="Which day the ${b.heard ? 'vote' : 'hearing'} is, if they said">${bare ? '' : `<span>Which day is the ${b.heard ? 'vote' : 'hearing'}?</span>`}${l.map(t => `<button type="button" aria-pressed="${M.dayOf(t) === on}" ${press(t)}>${nb(M.date(t).split(' ').slice(0, month(t) === month(M.now()) ? 2 : 3).join(' '))}</button>`).join('')}${all.length > 5 ? `<button type="button" class="p-quiet" data-key="${esc(k)}" aria-expanded="${more}" ${does('unfold', k)}>${more ? 'Fewer days' : 'A later day'}</button>` : ''}</div>` : ''; };
const fold = (key, label, html) => { const on = open.has(key); return `<div class="p-fold"><button type="button" class="p-line" aria-expanded="${on}" data-key="${esc(key)}" ${does('unfold', key)}>${label}${line('down', 24)}</button>${on ? `<div class="p-in">${html()}</div>` : ''}</div>`; };

// ---------- said on a bill's page and in its panel alike ----------
// What the approver asked for, in plain sight for everyone.
const askedFor = n => { const j = M.jobsFor(n).find(x => x.kind === 'fix' && !x.done && x.comment), c = j && j.comment; return !c ? '' : `<div class="p-askfor"><p><b>${c.by ? `${c.by === M.me() ? 'You' : esc(c.by)} asked for a change` : 'It was sent back for a change'}:</b> ${esc(c.text)}</p>${Number.isFinite(c.at) ? `<p class="p-by">${esc(big(M.dayOf(c.at) >= -1 ? M.when(c.at) : M.date(c.at)))}</p>` : ''}</div>`; };
// Asked, and what came of it: who asked and when, then each chair's own answer. One button opens the choice; nothing here is worded as an answer nobody gave.
// A chair can also say it before anybody asked, by phone or in the hallway: the button is there as soon as we would ask (R-440: nobody found where to put a day the chair's office had named).
const since = t => M.dayOf(t) >= -1 ? M.day(t) : `on ${M.date(t)}`;
const dayAt = x => x && x.day ? M.toT(`${x.day}T12:00:00-10:00`) : null;
const promised = n => {
  const b = M.bill(n), k = b.ask || { each: {}, asked: false }, known = b.promised || b.asked || b.refused || M.chairsOf(b).some(id => M.told(M.wordOf(b, id))); if (b.stage !== 'second' || b.position === 'm' || M.hearingsOf(n).length || !b.at.length || !known && !M.jobsFor(n).some(j => j.kind === 'ask' && !j.done)) return ''; const ls = M.chairsOf(b).map(id => M.legislator(id)).filter(Boolean); if (!ls.length) return '';
  const it = b.heard ? 'a vote' : 'a hearing', word = l => (k.each[l.id] || {}).word, has = l => /^(will_schedule|said_no)$/.test(word(l)), some = ls.some(has), key = 'ans:' + n;
  const said = l => { const x = k.each[l.id]; return !has(l) ? `${esc(l.name)} has not answered` : `${esc(l.name)} ${x.word === 'said_no' ? 'said no' : `promised ${it}${x.day ? ` for ${nb(esc(M.date(dayAt(x))))}` : ''}`}${x.word === 'said_no' ? `, ${nb(esc(since(x.at).replace(/^on /, '')))}` : `. ${nb(esc(`Said ${since(x.at)}`))}`}${x.by && (x.by !== k.by || !k.asked) ? `. ${esc(you(x.by))} heard it` : ''}${x.word === 'will_schedule' && x.day && M.dayOf(dayAt(x)) < M.dayOf(M.now()) ? `. That day passed with no ${b.heard ? 'vote' : 'hearing'} posted` : ''}`; };
  const pick = l => `<div class="p-which p-answer" role="group" aria-label="What ${esc(l.name)} answered"><span>${esc(l.name)}</span>${[['will_schedule', b.heard ? 'Will hold the vote' : 'Will hear it'], ['said_no', 'Said no'], ...(has(l) && k.asked ? [['asked', 'No answer yet']] : [])].map(([w, t]) => `<button type="button" aria-pressed="${word(l) === w}" ${does('heard', n, `${l.id}|${w}`)}>${t}</button>`).join('')}</div>`;
  const again = known && M.askAgain(b);      // a fact above, and the choice below: nothing here asks anybody to
  return `<div class="p-promise">${k.asked ? `<p>${esc(you(k.by))} asked ${nb(esc(since(k.at)))}</p>` : ''}${some ? ls.map(l => `<p>${said(l)}</p>${can.promised && word(l) === 'will_schedule' ? `<button type="button" class="p-quiet" data-key="${esc(`day:${n}:${l.id}`)}" aria-expanded="${open.has(`day:${n}:${l.id}`)}" aria-label="${dayAt(k.each[l.id]) ? 'Change' : 'Add'} the ${b.heard ? 'day of the vote' : 'hearing day'} ${esc(l.name)} named" ${does('unfold', `day:${n}:${l.id}`)}>${dayAt(k.each[l.id]) ? 'Change' : 'Add'} the ${b.heard ? 'day of the vote' : 'hearing day'}</button>${open.has(`day:${n}:${l.id}`) ? dayPick(b, dayAt(k.each[l.id]), `day:${n}:${l.id}`, t => does('theday', n, `${l.id}|${t}`), true) : ''}` : ''}`).join('') : ''}<button type="button" class="p-quiet" data-key="${esc(key)}" aria-expanded="${open.has(key)}" ${does('unfold', key)}>${!known ? `${ls.length > 1 ? 'A' : 'The'} chair already answered? Write it down` : ls.every(has) ? 'Change their answer' : 'Write down their answer'}</button>${open.has(key) ? ls.filter(l => !some || ls.every(has) || !has(l)).map(pick).join('') : ''}${again ? `<a class="p-quiet" href="${esc(again.href)}" target="_blank" rel="noopener" ${does('mailto', n)}>${again.chairs.length > 1 ? 'Email both chairs' : `Email ${esc(again.chairs[0].name)}`} again<span class="sr">, opens your email</span></a>` : ''}</div>`;
};
// Filed, with its hearing still to come: who and when, and the way back for a mark that was wrong.
const filed = (n, only) => { const b = M.bill(n); return M.filedAhead(b).filter(p => !only || p === only).map(p => { const by = `${p.filer === M.me() ? 'you' : esc(p.filer)}, ${nb(esc(M.when(p.t)))}`, no = M.canUnfile(b, p) ? `<button type="button" class="p-quiet" ${does('unfile', p.draft.id)}>Mark as not filed</button>` : '';
  return only ? `<span class="p-promise p-filed"><span>Filed by ${by}</span>${no}</span>` : `<div class="p-promise p-filed"><p>Testimony filed by ${by}</p><div class="billpage-also"><button type="button" class="p-quiet" ${does('leaf', 'past', letterKey(n, p))}>Read it</button>${K.web(p.draft.filed_url) ? `<a class="p-quiet" href="${esc(K.web(p.draft.filed_url))}" target="_blank" rel="noopener">Confirmation from the Capitol<span class="sr">, opens in a new tab</span></a>` : ''}${no}</div></div>`; }).join(''); };
// Sent, and not read yet: the writer can still have it back.
const sentIt = j => M.canRecall(j) ? `<div class="p-promise p-filed"><p>You sent it${Number.isFinite(M.toT(j.d.submitted_at)) ? ` ${nb(esc(M.when(M.toT(j.d.submitted_at))))}` : ''}</p>${j.d.status === 'second_review' ? '<p>If you take it back, it has to be approved again</p>' : ''}<button type="button" class="p-quiet" ${does('recall', j.id)}>Take it back to change it</button>${M.canSelf(j) ? ` <button type="button" class="p-quiet" ${does('approveown', j.id)}>Approve it yourself</button>` : ''}</div>${backTo(j)}` : '';
// Your letter with somebody else comes back to be filed: when, and by whom, so that a day away can be planned.
const backTo = j => { const who = M.filesNext(j); if (!who) return ''; const key = 'next:' + j.id, mine = who === M.me(); const f = M.filers(j), forMe = f.own === M.meId() && !mine; return `<div class="p-promise p-filed"><p><b>${mine ? 'Then yours to file' : `Then ${esc(who)} files it${forMe ? ', for you,' : ''}`} by ${nb(esc(M.when(j.cap)))}</b></p>${M.can.fileNext ? `<button type="button" class="p-quiet" data-key="${esc(key)}" aria-expanded="${open.has(key)}" ${does('unfold', key)}>${mine ? 'Somebody else files it' : 'Change who files it'}</button>${open.has(key) ? K.people('filenext', j.id, null, p => AWAY.tileSay(p), p => p === who) : ''}` : ''}</div>`; };
// A stopped bill whose twin in the other chamber still moves.
const livesOn = (n, onPage) => { const b = M.bill(n), t = b.stage === 'stopped' && b.twins.map(x => x.bill && M.bill(x.bill)).find(x => x && x.stage !== 'stopped') || (b.stage === 'stopped' && M.namesake(b)); return t ? `<button type="button" class="p-go p-lives" ${onPage ? does('page', 'bill', t.number) : does('leaf', 'bill', t.number)}>${ends(`${t.stage === 'law' ? 'It became law in' : 'Still alive in'} ${t.number}`)}</button>` : ''; };
const ONLY = 'We only monitor it. There is nothing to do.';

// ---------- a bill ----------
// Somebody else's job that you may do too: the same buttons as theirs, set quietly, with the words to read first where it is a yes.
// Anybody may send an ask (build.js, may: everyone), which a teammate's name on it hid: Rick held ten back for fear of asking a chair twice (R-440).
const anyone = j => M.asking(j) && !j.done && !M.has(j) && j.ids.length && may(j) ? `<p class="p-then">Anyone may send this. It then comes off ${M.others(j).length === 1 ? `${esc(M.others(j)[0])}’s` : 'their'} list</p>` : '';
const askToo = j => anyone(j) ? `<div class="p-help">${anyone(j)}${(M.mailed(j.id) ? K.sent(j) : K.main(j)).replaceAll('btn main', 'btn small second')}</div>` : '';
// What to say, at hand when somebody calls or testifies: the bill's own points, else those of its issue, and where they come from.
const point = (n, sel = 'textarea') => { const f = [...document.querySelectorAll(`.p-points[data-of="${CSS.escape(n)}"] ${sel}`)].find(x => x.offsetParent); if (f) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'nearest' }); } };
// A point opens where it stands, in the box a new one is written in, with Save and Remove. What is shown from an issue is the issue's own, and changes on all its bills.
let changing = null; const ptKey = (n, i) => `pt:${n}:${i}`;
// Begun earlier, and the saved point is another one by now: it stands above the box, and the first Save asks (round 2).
const ptTold = new Map(), ptOld = (n, i, t) => { const k = ptKey(n, i), from = basis('d:' + k), d = drafts[k]; return d != null && from != null && from !== t && d.trim() !== t; };
const onePt = (n, x, t, i) => changing && changing.n === n && changing.i === i && changing.t === t ? `<li class="p-newpt">${ptOld(n, i, t) ? `<div class="u-theirs"><p><b>As it stands now</b></p><p>${esc(t)}</p></div>` : ''}<textarea rows="3" maxlength="${A.POINTS.long}" data-draft="${esc(ptKey(n, i))}" aria-label="Talking point ${i + 1}">${esc(drafts[ptKey(n, i)] ?? t)}</textarea>${x.issue ? '<p class="p-by">It changes on every bill of this issue</p>' : ''}<div><button type="button" class="p-quiet p-ptoff" ${does('dropapoint', n, i)}>Remove</button><button type="button" class="btn small second" ${does('nopoint', n)}>Cancel</button><button type="button" class="btn small main" ${does('savepoint', n, i)}>Save</button></div></li>`
  : `<li class="p-pt"><span>${esc(t)}</span><button type="button" class="p-ptpen" ${does('changepoint', n, i)}>${line('pen', 22, 2.6)}<span class="sr">Change or remove point ${i + 1}</span></button></li>`;
const addPt = (n, x) => open.has('newpt:' + n) ? `<div class="is-edit p-newpt"><textarea rows="2" maxlength="${A.POINTS.long}" data-draft="pt:${esc(n)}" aria-label="A new talking point">${esc(drafts['pt:' + n] || '')}</textarea><div><button type="button" class="btn small second" ${does('nopoint', n)}>Cancel</button><button type="button" class="btn small main" ${does('keeppoint', n)}>Save</button></div></div>` : x.list.length + (x.issue ? M.pointsWaiting('issue', x.issue, x.list) : M.pointsWaiting('bill', M.bill(n).raw, x.list)).length >= A.POINTS.most ? '' : `<button type="button" class="p-quiet p-addpt" ${does('newpoint', n)}>${x.list.length ? 'Add a point' : 'Write the first one'}</button>`;
// A point taken off stands until an admin says yes: it says so itself, or whoever pressed Remove sees it there and presses again (round 2).
const heldOn = (n, x) => heldFor(x.issue ? 'issue' : 'bill', x.issue ? x.issue.id : M.bill(n).raw.id), goneSay = (c, x) => `<span class="p-waits">${c.proposed_by === M.meId() ? 'You' : esc(M.nameOfId(c.proposed_by) || 'Somebody')} took this off.</span>${waitSay(x.issue ? 'issue' : 'bill', c.target_id)}`;
const sayIt = (n, h) => { const x = M.pointsOn(n), b = M.bill(n), key = 'points:' + n, all = open.has(key), l = all ? x.list : x.list.slice(0, 5), c = heldOn(n, x), kept = c?.fields?.talking_points && M.wordsOf(c.fields.talking_points), gone = kept && kept.length < x.list.length ? x.list.filter(t => !kept.includes(t)) : []; const waits = x.issue ? M.pointsWaiting('issue', x.issue, x.list) : M.pointsWaiting('bill', b.raw, x.list); return !l.length && !waits.length && (b.stage === 'stopped' || !b.position || b.position === 'm') ? '' : `<section class="p-points" data-of="${esc(n)}"><div class="p-ptop">${h}${l.length ? `<button type="button" class="p-copy" ${does('copy', x.list.join('\n'))}><span>Copy all</span><i>${SHEETS}</i></button>` : ''}</div>${l.length || waits.length ? '' : '<p>No talking points yet</p>'}${x.issue ? `<p>From <button type="button" class="p-go" ${does('page', 'issue', x.issue.slug || M.slug(x.issue.name))}>${esc(x.issue.name)}</button></p>` : ''}${l.length || waits.length ? `<ul>${l.map((t, i) => gone.includes(t) ? onePt(n, x, t, i).replace('</span>', () => `${goneSay(c, x)}</span>`) : onePt(n, x, t, i)).join('')}${waits.map(t => `<li>${esc(t)}${waitSay(x.issue ? 'issue' : 'bill', x.issue ? x.issue.id : b.raw.id)}</li>`).join('')}</ul>` : ''}${!waits.length && kept && !gone.some(t => l.includes(t)) ? `<p>${gone.length ? 'Somebody took one off' : 'Somebody changed their order'}${waitSay(x.issue ? 'issue' : 'bill', x.issue ? x.issue.id : b.raw.id)}</p>` : ''}${x.list.length > 5 ? `<button type="button" class="p-quiet" data-key="${esc(key)}" aria-expanded="${all}" ${does('unfold', key)}>${all ? 'Show fewer' : `Show all ${x.list.length}`}</button>` : ''}${addPt(n, x)}</section>`; };
// Words that wait for an admin: the admin gets to the answer from here, and whoever suggested them can have them back.
const waitSay = (kind, id) => { const c = heldFor(kind, id); return !c ? '' : `<span class="p-waits">${M.admin() ? `<button type="button" class="p-quiet" ${does('leaf', 'setup-yes', c.id)}>Waits for your yes. Read it</button>` : `Waits for an admin’s yes${c.proposed_by === M.meId() ? ` <button type="button" class="p-quiet" ${does('takeback', c.id)}>Take it back</button>` : ''}`}</span>`; };
K.waitSay = waitSay;
const letterKey = (n, p) => p.draft.id;
// One letter to a line: when, for whom, by whom.
const sheet = (key, when, what, who) => `<button type="button" class="p-one-said" ${does('leaf', 'past', key)}><span>${esc(when)}</span> <b>${esc(what)}</b> ${who ? `<span>${esc(who)}</span>` : '<span></span>'}${line('next', 24)}</button>`;
const nb = K.nb;
// The two things a bill needs from us: a position, and people who lead it. A name hands it over; a second lead is a choice of its own. A name pressed again steps down.
const adding = b => M.can.leads && (b.leads.length > 1 || b.leads.length === 1 && open.has('two:' + b.number));
const choices = (n, side, lead) => { const b = M.bill(n); return !side && !lead ? '' : `<div class="p-pick">${side ? `<div>${b.position == null && b.about ? `<p class="p-about">${esc(b.about)}</p>` : ''}<p class="p-ask">Our position</p>${K.positions('position', n)}</div>` : ''}${lead ? `<div>${lead === 'bare' ? '' : `<p class="p-ask">${adding(b) && b.leads.length === 1 ? `Who leads it with ${esc(you(b.leads[0]).toLowerCase() === 'you' ? 'you' : b.leads[0])}?` : 'Who leads it?'}</p>`}${K.people('togglelead', n, null, K.ledSay, p => b.leads.includes(p))}${M.can.leads && b.leads.length === 1 ? `<button type="button" class="p-quiet p-second" data-key="two:${esc(n)}" aria-pressed="${adding(b)}" ${does('unfold', 'two:' + n)}>${adding(b) ? 'Only one lead' : 'Add a second lead'}</button>` : ''}${M.isLead(b) ? `<button type="button" class="btn small second p-down" ${does('unlead', n)}>Step down as lead</button>` : ''}</div>` : ''}</div>`; };
// ---------- a bill we do not track ----------
// Its page is billpage.js's. Here is only what is asked before it goes on our list: the issue, our position, who leads it.
place('untracked', n => { const f = F.outside(n), num = String(n).replace(/ of \d+$/, ''); if (M.bill(n)) return { title: 'It is on our list', html: `<button type="button" class="btn main" ${does('page', 'bill', n)}>Open the bill${line('next', 28)}</button>` };
  if (!f) return { title: esc(num), tone: 'stopped', html: `<div class="p-top"><p class="p-none" role="status">${f === null ? 'Looking for it' : 'There is no bill with this number.'}</p></div>` };
  return { title: whole(M.titled(f)), tone: 'today', after: names, sub: `<span class="p-when">Not on our list yet, <b class="num">${esc(num)}</b></span>`, html: `<div class="p-top">${K.newAsk(f)}</div><div class="p-foot"><button type="button" class="btn main" ${does('addsave', n)}>Done${line('next', 28)}</button></div>` };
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
  if (/\|now$/.test(key)) { const [n, own] = key.split('|'), j = M.jobsFor(n).find(x => x.d && !x.old); return j ? { title: 'Testimony now', tone: 'stopped', sub: K.named(n) + (own === 'own' && /^(approve|second)$/.test(j.kind) && !j.done ? '<br>Read it once more, then approve it yourself.' : ''), html: `<div class="p-top p-under"></div>${K.letter(j)}${/^(approve|second)$/.test(j.kind) && !j.done && (M.has(j) || M.may(j)) ? `<div class="p-foot">${M.has(j) ? K.main(j) : K.main(j).replace('btn main', 'btn second')}</div>` : ''}` } : { title: 'It moved on', tone: 'leaf', sub: K.named(n), html: '' }; }
  const x = M.pastLetter(key); if (!x) return { title: 'Not here any more', tone: 'stopped', html: '' };
  const n = x.bill, b = M.bill(n), p = x.past, l = pastOf(b), older = l[l.indexOf(p) + 1], doc = K.web(p.doc), pdf = K.web(p.url), text = can.words ? (M.DEMO ? M.wentIn(p) || M.template(b) : M.wentIn(p)) : null, choose = open.has('reuse:' + key), fit2 = M.bills().filter(z => M.nextLetter(z.number)).sort((q, z) => (z.issue === b.issue) - (q.issue === b.issue) || M.isLead(z) - M.isLead(q));
  const facts = [['Committee', M.committee(p[0]).full], ['Position then', M.POSITION[b.position]], ['Filed', p[5]], ...(p.filer !== p[2] && !(p.h && p.t > M.toT(p.h.scheduled_at)) ? [['Written by', you(p[2])], ['Filed by', you(p.filer)]] : [['By', you(p[2])]])], ways = `${!M.DEMO && doc ? `<a class="btn main" href="${esc(doc)}" target="_blank" rel="noopener">Read it in Google Docs${K.out(32)}</a>` : ''}${pdf ? `<a class="btn ${!M.DEMO && doc ? 'second' : 'main'}" href="${esc(pdf)}" target="_blank" rel="noopener">See it as filed${K.out(32)}</a>` : ''}`;
  return { title: p[4] ? 'Filed today' : esc(p[1]), tone: 'leaf', sub: `Testimony, ${esc(b.name)}, <b class="num">${esc(x.num)}</b>${p[2] || !p[4] ? `<br>${[!p[4] && p[5] && `Filed ${nb(esc(p[5]))}`, p[2] && `${p[4] ? 'Written' : 'written'} by ${esc(p[2] === M.me() ? 'you' : p[2])}`].filter(Boolean).join(', ')}` : ''}${filed(n, p)}`, after: fit(['t7'], 1),
    html: `<div class="p-top p-under" data-was="past"></div>${text ? `<div class="paper p-letter"><div class="p-reuse">${!M.DEMO ? text.some(t => t.includes(W.UNREAD)) ? '' : `<button type="button" class="btn main" ${does('copy', text.join('\n\n'))}>Copy the words<i></i></button>` : choose ? `<label class="p-ask" for="reuse-for">For which bill?</label><select id="reuse-for">${fit2.map(z => `<option value="${esc(z.number)}">${esc(z.number)}, ${esc(z.name)}</option>`).join('')}</select><button type="button" class="btn small main" ${does('reusefor', key)}>Start it${line('next', 24)}</button>` : `<button type="button" class="btn main" ${does('reuse', key)}>Use this for new testimony${line('next', 28)}</button>`}</div><div class="band quiet"><span>${p[2] === M.me() ? 'You' : esc(p[2])} wrote it for ${esc(M.committee(p[0]).full)}${!M.wentIn(p) ? '. The words here are a sample' : M.wentAs(p) === 'approve' ? `. These are the words as they were approved. ${M.wentSoon(p) ? 'The copy of what was filed is not here yet' : 'No copy could be read of what was filed'}` : ''}</span></div>${text.map((t, i) => `<div class="p-para"><p>${esc(t)}</p>${t.includes(W.UNREAD) ? '' : copy(t, 'paragraph ' + (i + 1))}</div>`).join('')}${ways ? `<div class="acts">${ways}</div>` : ''}</div>` : `${M.wentState(p) === 'getting' ? '<p class="p-none" role="status">Getting the words</p>' : M.wentState(p) === 'failed' ? '<p class="p-none" role="status">The words could not be read just now.</p>' : ''}<div class="p-pretend"><dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`}${text ? '' : ways ? `<div class="acts">${ways}</div>` : '<p class="p-none">No Google Doc or filed copy is linked to it.</p>'}${older ? `<div class="p-said-list p-older">${sheet(letterKey(n, older), 'Earlier', M.committee(older[0]).full, older[5] || older[1])}</div>` : ''}` };
});

// ---------- hearings and committees ----------
// Who of us will be in the room. A sitting can be several rows (one to a bill): somebody going to any of them is going.
// The page for a hearing shows the same (heard.js): its button is its own, and quiet there, where saving what was heard is the one filled button.
const going = (h, how = {}) => { const ids = M.goingTo(h), me = M.idOf(M.me()), mine = ids.includes(me), gone = ids.map(i => AWAY.goneSay(i, h.at)).filter(Boolean), who = ids.filter(i => !AWAY.goneSay(i, h.at)).map(i => i === me ? 'You' : M.nameOfId(i)).filter(x => x && x !== 'Someone').sort((a, b) => (b === 'You') - (a === 'You'));
  return `${h2('Who is going')}<div class="p-going"><p>${who.length ? esc(M.list(who)) : gone.length ? '' : M.goUnread() ? 'Who is going could not be read' : M.nobodyYet()}${gone.map((g, i) => `${i || who.length ? '<br>' : ''}${esc(g)}`).join('')}</p><button type="button" class="btn small ${mine || how.quiet ? 'second' : 'main'}" data-key="going" ${does(how.verb || 'going', h.id, mine ? '' : '1')}>${mine ? 'I’m not going' : 'I’m going'}</button></div><button type="button" class="p-quiet" ${does('howto', 'how:9')}>Before and after the hearing</button>`; };
// ---------- what the team tells one another ----------
// The messages on one bill, oldest first as people talk, and the box to answer. Names after @ stand out; your own last one can be taken back.
const atNames = t => esc(t).replace(new RegExp(`@(${M.people().join('|')})\\b`, 'gi'), m => `<b>${m}</b>`);
const talkOf = (n, few) => { const l = M.talk(n), show = few && l.length > few ? l.slice(-few) : l; return `${l.length ? `<ol class="p-tell">${show.map(t => `<li class="${t.who === M.me() ? 'own' : ''}"><p class="p-by">${esc(M.saidBy(t))}</p><p>${atNames(t.text)}</p>${M.became(t) ? `<p class="p-by">${esc(M.became(t))}</p>` : ''}${t.who === M.me() ? `<button type="button" class="p-back" ${does('untell', t.id)}>Take it back</button>` : ''}</li>`).join('')}</ol>` : ''}`; };
// Said afterwards by name, as the line under the box said it before; and taken back, the words are in the box again, not lost.
const tellIt = async (n, t, k) => { const { gets } = reach(n, t), e = await A.tell(n, t); if (!e) return e; const was = e.back;
  return { ...e, say: /^Message left on /.test(e.say) && gets.length ? `${gets.length > 3 ? `${gets.length} people get` : `${M.list(gets)} ${gets.length > 1 ? 'get' : 'gets'}`} your message on ${n}` : e.say, back: was && (async () => { await was(); if (!(drafts[k] || '').trim()) drafts[k] = t; }) }; };
// Who a message reaches, said before it is sent: the database's own rule, the same for the page of a hearing (reach.js).
const reached = n => reach(n, drafts['say:' + n] || '').gets;
const reachWords = n => say(reach(n, drafts['say:' + n] || ''));
// The names offered after @, for this box and the one on the page for a hearing (heard.js): the bill's own people first, then everybody.
const whoRow = (n, v, press, enters) => { const b = M.bill(n), l = [...new Set(b.leads.concat(b.followers, M.talk(n).map(t => t.who), M.people()))].filter(p => p !== M.me()), named = M.namedIn(v), part = (v.match(/@(\w*)$/) || [])[1], every = 'Everyone', all = (named.length ? l : [every, ...l]).filter(p => part ? p.toLowerCase().startsWith(part.toLowerCase()) : p === every || !named.includes(p)), one = enters && part && all.length === 1 && all[0].toLowerCase() !== part.toLowerCase(); return `<div class="p-who" role="group" aria-label="Name someone">${all.map(p => `<button type="button"${one ? ' class="p-next"' : ''} ${press(p)}>@${esc(p)}${one ? '<i>Enter</i>' : ''}</button>`).join('')}</div>`; };
// to: whom one answers here, when the box stands under their message.
// The names come when @ is typed or its button is pressed: three rows of them, always there, pushed Send and the line that says who gets it out of sight (round 2).
const sayBox = (n, to) => { const k = 'say:' + n, v = drafts[k] || '', naming = /@\w*$/.test(v); return `<div class="p-add p-say"><textarea rows="2" data-draft="${esc(k)}" aria-label="${to ? `Your answer to ${esc(to)}` : 'A message to the team on this bill'}" placeholder="${to ? `Answer ${esc(to)}` : 'Tell the team'}">${esc(v)}</textarea><p class="p-reach">${esc(reachWords(n))}</p><div class="p-send">${naming ? whoRow(n, v, p => does('naming', n, p), true) : `<div class="p-who"><button type="button" ${does('naming', n, '')}>@ Name someone</button></div>`}<button type="button" class="btn small main" ${does('tell', n)}>Send</button></div></div>`; };
K.talkOf = talkOf; K.sayBox = sayBox; K.whoRow = whoRow; K.going = going;
// Words written on another bill and not sent: the way back to them stands where the next message is read.
const unsentOn = n => Object.entries(mine().typed || {}).filter(([k, v]) => k.startsWith('d:say:') && String(v || '').trim()).map(([k]) => k.slice(6)).filter(k => k !== n && M.bill(k) && M.talk(k).some(M.forMe));
// What was asked for may be done by the time it is read: testimony filed since, or a hearing called off (R-440: "file the testimony, 1 hour left" was read a day after it went in).
// "@May write the testimony" was read after Kris had written it.
const wroteSince = (n, t, told) => { const j = M.jobsFor(n).find(j => !j.done && /^(approve|second|file|late)$/.test(j.kind) && j.d && j.d.submitted_at && M.toT(j.d.submitted_at) > t.at); return j && !(told && j.kind === 'approve') ? `<div class="p-promise p-filed"><p>Since then: ${j.d.submitted_by ? M.nameOfId(j.d.submitted_by) === M.me() ? 'you' : esc(M.nameOfId(j.d.submitted_by)) : 'somebody'} wrote the testimony${j.kind !== 'approve' && (j.kind === 'second' || j.d.approved_by) ? `, and ${K.okBy(j) === M.me() ? 'you' : esc(K.okBy(j) || 'somebody')} approved it${K.sinceLine(j) ? '. It has changed since' : ''}` : ''}</p></div>` : ''; };
const sinceThen = (n, t) => { const b = M.bill(n); if (!t || !b) return ''; const said = M.became(t), f = Object.values(b.past).map(p => p.draft).filter(d => d && d.filed_at && M.toT(d.filed_at) > t.at).sort((x, y) => x.filed_at < y.filed_at ? 1 : -1)[0]; return f ? (/filed it/.test(said) ? '' : `<div class="p-promise p-filed"><p>Since then: testimony filed by ${!f.filed_by ? 'somebody' : M.nameOfId(f.filed_by) === M.me() ? 'you' : esc(M.nameOfId(f.filed_by))}, ${nb(esc(M.when(M.toT(f.filed_at))))}</p></div>`) : b.called.length && !M.hearingsOf(n).length ? (said === 'The hearing was cancelled' ? '' : '<div class="p-promise p-filed"><p>The hearing was cancelled</p></div>') :      // said once: it may stand under the message already
   wroteSince(n, t, /wrote it|sent it again/.test(said)); };      // said once here too (R-440)
K.sinceThen = sinceThen; K.unsentOn = unsentOn;
// Pieces the pages of a bill, a person and an issue share with the leaf.
Object.assign(K, { sayIt, talkBtn, choices, pastOf, letterKey, does2, isDoing, copy, contact, pic, page, fit, fold, heardDay, few, times, askedFor, promised, filed, sentIt, livesOn, ONLY, readUrl: F.readUrl });

// ---------- the team ----------
const led = p => C.leads(p);
/** under a name wherever a lead is chosen: how many bills are with them already, or that they are away */
K.ledSay = p => AWAY.tileSay(p, true) || (n => n ? K.few(n, 'bill') : 'No bills')(led(p).length);
// Somebody is away: their job, done by you, or given to somebody else. Only for whoever may, and only where it can really be done.
// What the admin leads is taken over whole: whoever takes it leads the bill, and it is not handed to anybody else from here.
K.askToo = askToo;
const help = j => { if (!M.canTake(j)) return ''; const away = AWAY.backSay(); if (M.adminJob(j)) return away || `<div class="p-help"><button type="button" class="btn small second" ${does('takeover', j.id)}>Take it over</button><p>You lead the bill then, not ${esc(M.list(j.b.leads))}.</p></div>`; const key = 'hand:' + j.id, one = M.others(j).length === 1 ? M.others(j)[0] : null; return `<div class="p-help">${away || `<button type="button" class="btn small second" ${does('takeover', j.id)}>Take it over</button>`}${A.canGive(j) ? `<button type="button" class="p-quiet" data-key="${esc(key)}" aria-expanded="${open.has(key)}" ${does('unfold', key)}>${A.holds(j) || M.asking(j) ? 'Give to someone' : 'Hand over the bill'}</button>${open.has(key) ? K.people('handto', j.id, one, AWAY.tileSay) : ''}` : ''}</div>`; };
K.help = help;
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
// The same press twice in a row (a double click, or a slow page pressed again) does its thing once: the second does not take back what the first has just done (R-451: two presses on a new lead left the bill with none).
const justDid = {}, twice = (k, ms) => performance.now() - (justDid[k] ?? -1e9) < ms, once = (k, e) => { if (e) justDid[k] = performance.now(); return e; };
const stay = async (fn, next) => { const was = spot(document.activeElement), e = await APP.change(fn, { stay: true }); if (next && e) land(next); else { const f = was && same(was); if (f) f.focus({ preventScroll: true }); } return e; };
K.stay = stay;
// A bill set beforehand for a note that was never written is not there the next time.
const unaim = () => Object.keys(mem).filter(k => /^talk:[^:]+:bill$/.test(k)).map(k => k.slice(0, -5)).forEach(k => { if (!(drafts[k] || '').trim() && !mem[k + ':promise'] && !mem[k + ':refused']) letGo(k); });
const box = k => `[data-draft="${CSS.escape(k)}"]`, letGo = key => { ['in:', 'later:'].forEach(x => open.delete(x + key)); Object.keys(mem).concat(['', ':who', ':leg', ':at', ':bill'].map(x => key + x)).forEach(k => { if (k === key || k.startsWith(key + ':')) delete drafts[k]; }); };
Object.assign(V, {
  // The chair's no, from the line that says they promised or were asked.
  filenext: (id, who) => { open.delete('next:' + id); return stay(() => A.fileNext(id, who), `[data-key="${CSS.escape('next:' + id)}"]`); },
  recall: id => stay(() => A.recall(id)),
  // A link to one entry of Help opens it at every press, its heading at the top: it is the last fold of a long panel (R-440).
  howto: k => { open.add(k); APP.leaf('help', k); queueMicrotask(() => { const f = $(`[data-key="${k}"]`, root()); if (f) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'start' }); } }); },
  heard: (n, x) => { const [id, w] = x.split('|'), b = M.bill(n), l = M.legislator(id), yes = w === 'will_schedule', no = w === 'said_no'; if (b.ask && (b.ask.each[id] || {}).word === w) return; open.delete('ans:' + n); const k = `day:${n}:${id}`; if (yes) open.add(k); else open.delete(k);      // promised: for which day stands open at once
    return stay(async () => Object.assign(await A.note({ leg: id, legs: [id], bill: n, text: '', promised: yes, refused: no, unsaid: !yes && !no, at: M.now() }), { say: `${n}: ${l.name} ${yes ? `promised ${b.heard ? 'a vote' : 'a hearing'}` : no ? 'said no' : 'has not answered yet'}` }), `[data-key="${CSS.escape(yes ? k : 'ans:' + n)}"]`).then(e => { if (!e) { open.delete(k); open.add('ans:' + n); again(); } return e; }); },
  unfile: async id => { const own = !!$('#leaf [data-was="past"]'), e = await APP.change(() => A.unfile(id), { stay: true }); if (e && own) APP.back(); else again(); },
  unfold: key => { const on = !open.has(key); on ? open.add(key) : open.delete(key); again(on && key.startsWith('name:') ? '.p-form input' : on && key.startsWith('nudge:') ? '.p-nudge .btn' : `[data-key="${CSS.escape(key)}"]`); },
  // Chosen: the choice folds away again, and says what it now is.
  position: async (n, p) => { const v = p === 'm' ? 'm' : +p, at = APP.leafOpen || APP.view === 'bill'; if (!at) return APP.change(() => A.position(n, v), { stay: true, tell: true }); const had = open.has('pos:' + n); open.delete('pos:' + n); const e = await stay(() => A.position(n, v), K.placing ? null : '[data-key=pos]'); if (!e && had) { open.add('pos:' + n); again(); } },
  togglelead: (n, who) => { const b = M.bill(n), none = !b.leads.length; if (who === M.me() && b.leads.length === 1 && b.leads[0] === who) { open.delete('lead:' + n); open.delete('two:' + n); return APP.leafId === 'billmenu-lead' ? APP.close() : again('[data-key=lead]'); }      // the only lead, marked already: that settles it. Stepping down has its own button
    const off = b.leads.includes(who), more = adding(b) || !b.leads.length, chosen = `lead:${n}:${who}`; if (off && twice(chosen, 2000)) return null; if (M.can.leads && (off || more)) open.add('lead:' + n); else open.delete('lead:' + n); open.delete('two:' + n); return stay(() => off ? A.unlead(n, who) : A.lead(n, who, !more), off || more ? null : '[data-key=lead]').then(e => { if (!off) once(chosen, e); if (e && none && APP.leafId === 'billmenu-lead') APP.back(); return e; }); },      // a bill nobody led has its lead now: the panel has its answer
  lead: (n, who) => stay(() => A.lead(n, who || M.me()), '[data-key=lead]'),
  unlead: n => { open.delete('lead:' + n); return stay(() => A.unlead(n, M.me()), '[data-do=lead]'); },
  follow: n => twice('follow:' + n, 1000) ? null : stay(() => A.follow(n, !M.follows(M.bill(n))), '[data-do=follow]').then(e => once('follow:' + n, e)),
  // Whoever adds it leads it, and is asked at once whether that is right.
  // Adding a bill asks first which issue and who leads it; nothing is saved until Done.
  track: n => { open.add('add:' + n); if (APP.leafOpen && cur && cur.id === 'untracked' && cur.arg === n) return again('#leaf-title'); APP.leaf('untracked', n); },
  // The check runs inside stay() too, so the busy mark, the words for a slow connection and one press at a time cover it (R-440).
  addsave: async n => { const f = F.outside(n); if (!f) return; let theirs = ''; const e = await stay(async () => (theirs = await K.taken(f)) ? null : A.track(n, f, K.chosen(f).send)); if (theirs) { open.delete('add:' + n); APP.redraw(); return APP.tell(theirs); } if (!e) return; K.forgetNew(f.id); open.delete('add:' + n); if (APP.view === 'bill' && APP.arg === n) return APP.close(); again('#leaf-title'); return e; },
  untrack: async n => { const e = await APP.change(() => A.untrack(n), { stay: true, tell: true }); if (e) { APP.go('bills'); $('.view:not([hidden]) h1, nav [aria-current]')?.focus({ preventScroll: true }); } return e; },
  // From Next Up: what a chair answered goes where every talk goes; with one chair left to answer, they are chosen already.
  answer: n => { const l = M.chairsOf(M.bill(n)).filter(id => !M.told(M.wordOf(M.bill(n), id))); APP.leaf('talk', `${l.length === 1 ? `leg:${l[0]}|` : ''}bill:${n}`); },
  // A chair said no: the team gets it on the bill, already written, to change or to send.
  tellno: n => { const b = M.bill(n), k = 'say:' + n; if (!b || !b.ask) return; if (!(drafts[k] || '').trim()) { drafts[k] = K.noSays(b); const p = !reached(n).length && M.tellFirst(b); if (p) drafts[k] = `@${p} ${drafts[k]}`; } V.tellteam(n); },
  // A teammate's job, done by you: it opens where your own jobs do.
  takeover: async id => { const e = await APP.change(() => A.take(id), { stay: true, tell: true }); if (e) APP.go('next-up', id); return e; },
  // Your own, on the real tracker: its words are shown first; Approve waits there. When they cannot be read, it is approved as before.
  approveown: id => { const j = M.job(id), e = j?.d && W.peek(j.d.id); return can.words && !M.DEMO && j?.doc && !e?.seen && !e?.failed ? APP.leaf('past', `${j.bill}|own|now`) : stay(() => A.finish(id)); },
  // A point goes on the list this bill shows: its own, or the issue's when it has none of its own.
  newpoint: n => { changing = null; open.add('newpt:' + n); APP.redraw(); APP.draw(); point(n); },
  nopoint: n => { const was = changing; if (was) delete drafts[ptKey(was.n, was.i)]; else delete drafts['pt:' + n]; changing = null; open.delete('newpt:' + n); APP.redraw(); APP.draw(); point(n, was ? `[data-do=changepoint][data-b="${was.i}"]` : '[data-do=newpoint]'); },
  changepoint: (n, i) => { open.delete('newpt:' + n); changing = { n, i: +i, t: M.pointsOn(n).list[+i] }; APP.redraw(); APP.draw(); point(n); },
  savepoint: async (n, i) => { const x = M.pointsOn(n), k = ptKey(n, i), t = (drafts[k] ?? changing?.t ?? '').trim(); if (!t) return point(n); if (t === x.list[+i]) return V.nopoint(n);
    if (ptOld(n, +i, x.list[+i]) && ptTold.get(k) !== x.list[+i]) { ptTold.set(k, x.list[+i]); APP.trouble({ plain: true, message: 'This point has changed since you began. It stands above your words. Press Save again to put yours in its place.' }); return point(n); }
    const save = async () => { try { return await (x.issue ? A.editPoint(x.issue.name, +i, t) : A.editOnBill(n, +i, t)); } catch (e) { if (e?.plain) { drafts[k] = t; e.message = `${e.message} Your words are kept: press the pen on that point.`; } throw e; } };
    if (await APP.change(save, { stay: true })) { changing = null; ptTold.delete(k); delete drafts[k]; APP.redraw(); APP.draw(); point(n, `[data-do=changepoint][data-b="${i}"]`); } },
  dropapoint: async (n, i) => { const x = M.pointsOn(n); if (await APP.change(() => x.issue ? A.dropPoint(x.issue.name, +i) : A.dropOnBill(n, +i), { stay: true })) { changing = null; delete drafts[ptKey(n, i)]; APP.redraw(); APP.draw(); point(n, '[data-do=changepoint],[data-do=newpoint]'); } },
  takeback: id => APP.change(() => A.takeBack(id), { stay: true }),
  keeppoint: async n => { const t = (drafts['pt:' + n] || '').trim(), x = M.pointsOn(n); if (!t) return point(n); if (await APP.change(() => x.issue ? A.addPoint(x.issue.name, t) : A.addToBill(n, t), { stay: true })) { open.delete('newpt:' + n); delete drafts['pt:' + n]; APP.redraw(); APP.draw(); point(n, '[data-do=newpoint]'); } },
  handto: (id, who) => { open.delete('hand:' + id); return who === M.me() ? V.takeover(id) : stay(() => A.give(id, who)); },
  // The day a chair named, on the bill itself. The same day again takes it off.
  theday: async (n, x) => { const [id, t] = x.split('|'), was = dayAt(M.bill(n).ask?.each[id]), k = `day:${n}:${id}`, e = await stay(() => A.promiseDay(n, id, was != null && M.dayOf(was) === M.dayOf(+t) ? null : +t)); if (e) { open.delete(k); open.delete('later:' + k); again(`[data-key="${CSS.escape(k)}"]`); } return e; },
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
  tellteam: n => { APP.open('bill', n); queueMicrotask(() => V['bp-tell'](n)); },
  tell: async n => { const k = 'say:' + n, t = (drafts[k] || '').trim(); if (!t) return land(box(k)); const e = await stay(() => tellIt(n, t, k)); if (e) { const all = (drafts[k] || '').trim(), more = all.startsWith(t) ? all.slice(t.length).trim() : all; if (more) drafts[k] = more; else delete drafts[k]; again(); if (!more && document.activeElement?.matches?.('textarea,input')) document.activeElement.blur(); land(more ? box(k) : '[data-do=untell]'); } },      // what was typed on while it saved stays (R-440)
      // not back into the empty box: a box with the cursor in it holds back what others do
  untell: id => stay(() => A.untell(id), '[data-draft^="say:"]'),
  // A name goes in after what is typed.
  naming: (n, p = '') => { const k = 'say:' + n; drafts[k] = `${(drafts[k] || '').replace(/@\w*$/, '').replace(/\s*$/, '')} @${p}${p ? ' ' : ''}`.trimStart(); again(); const f = $(box(k), root()); if (f) { f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); } },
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
document.addEventListener('change', ev => { const k = ev.target.dataset && ev.target.dataset.draft; if (k && ev.target.tagName === 'SELECT' && /:(bill|leg)$/.test(k)) { drafts[k] = ev.target.value; noTick(k.replace(/:(bill|leg)$/, '')); again(box(k)); } else if (k && /^nudge:.*:to$/.test(k)) { drafts[k] = ev.target.value; again(`[data-key="${CSS.escape(k)}"]`); } });
document.addEventListener('input', ev => { const k = ev.target.dataset && ev.target.dataset.draft; if (!k) return; if (changing && k === ptKey(changing.n, changing.i) && drafts[k] === undefined) basis('d:' + k, changing.t); drafts[k] = ev.target.value; if (ev.target.tagName === 'TEXTAREA') grow(ev.target);
  if (k.startsWith('say:')) { ev.target.closest('.p-say').querySelector('.p-reach').textContent = reachWords(k.slice(4)); const w = ev.target.closest('.p-say').querySelector('.p-who'), t = document.createElement('div'); t.innerHTML = sayBox(k.slice(4)); const had = !!w.querySelector('.p-next'), next = t.querySelector('.p-next'); w.innerHTML = t.querySelector('.p-who').innerHTML; if (next && !had) APP.say(`Enter puts in ${next.firstChild.data}`); }      // the names offered follow what is typed after @
  if (k.startsWith('doc:')) { clearTimeout(docT); docT = setTimeout(keepDoc, 400); }
  if (k.startsWith('mail:')) { const a = $('[data-gmail]'); if (a) { const j = M.job(a.dataset.gmail); a.href = M.gmail(j, ev.target.value); $('.p-long').hidden = !M.tooLong(j, null, ev.target.value); } }           // Gmail gets the words as they are now
});
document.addEventListener('keydown', ev => {
  // In a note or a message Enter saves, and Shift with Enter starts a line, as in the talking points. While a name is half typed after @, Enter puts in the first one offered.
  const own = ev.target.tagName === 'TEXTAREA' && /^(talk|say|edit|pt):/.test(ev.target.dataset.draft || '');
  if (own && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); ev.stopImmediatePropagation(); const box = ev.target.closest('.p-add, .p-newpt'), part = (ev.target.value.match(/@(\w*)$/) || [])[1], half = ev.target.dataset.draft.startsWith('say:') && part != null && ![...M.people(), 'Everyone'].some(p => p.toLowerCase() === part.toLowerCase()), l = half ? $$('.p-who button', box) : [];
    // "@Pat" can be Patti or Patrick: nobody is chosen for whoever typed it, and nothing is sent to the wrong one (R-451).
    if (l.length > 1) { const who = l.map(x => x.firstChild.data.slice(1)), ask = part ? `${M.any(who)}? Type one more letter, or press the name.` : 'Who? Type the first letters of the name, or press it.'; $('.p-reach', box).textContent = ask; return APP.say(ask); }
    const b = l[0] || $('.btn.main', box); return b && b.click(); }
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
