// Next Up 2: Messages, under your own name (R-451, FINDINGS 13): what teammates wrote to you, one row for each bill, and what the tracker told you. A message that was opened stays under
// "Not answered" until you wrote on the bill, until what it asked for is done, or until you say that it needs no answer.
import * as M from './m.js';
import * as D from './data2.js';
import * as LIST from './list.js';
import * as UI from './ui.js';
import * as LINES from './lines.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { write } from './links.js';
import { S, DB, DEMO } from '../staff6/data.js';
import { unslack } from '../staff6/model.js';
const { esc, does, nb } = K, U = UI.U || UI, LONG = 30 * 24;      // LONG: hours a message waits under "Not answered"; what is older stands with the rest

// ---------- which of the tracker's notes are messages ----------
// As in v6 (staff6/inbox.js): not the reminders of a deadline, and not a testimony step that is still open, for that is a job on Next Up already.
const NOTE = [['approve', /for your approval|^review requested/i, 'Testimony for your approval', d => d.status === 'review'], ['second', /^second approval needed|second look/i, 'Testimony for your second approval', d => d.status === 'second_review'],
  ['sentback', /sent back|^changes requested/i, 'Sent back with a note', d => d.status === 'draft' && d.review_note], ['approved', /^approved, ready to file|was approved/i, 'Approved, ready to file', d => d.status === 'approved'],
  ['draft', /^testimony draft ready/i, 'A testimony draft is ready', d => d.status === 'draft'], ['filed', /^filed:/i, 'Testimony filed', () => false]];
const noteOf = i => i.kind === 'testimony' ? NOTE.find(n => n[1].test(unslack(i.title || ''))) || null : null;
const sentNote = i => { const m = /(?:^|\n)>\s?([^\n]+)/.exec(String(i.body || '')); return unslack(m ? m[1] : noteOf(i)?.[0] === 'sentback' && !/asked for changes/i.test(i.body || '') ? i.body : ''); };
const step = i => { const n = noteOf(i); return !!n && (/^(approve|second)$/.test(n[0]) || n[0] === 'sentback' && !sentNote(i) || /^(approved|draft)$/.test(n[0]) && (S.drafts?.[i.bill_id] || []).some(n[3])); };
const isNote = i => !!i.direct && i.kind !== 'message' && i.kind !== 'deadline' && !(i.kind === 'system' && !/^Bill Tracker health/i.test(i.title || '')) && !step(i);
const clean = t => unslack(t).replace(/^[^\p{L}\p{N}“"]+/u, ''), titleOf = i => noteOf(i)?.[2] || clean(i.title || '') || 'From the tracker', wordsOf = i => noteOf(i)?.[0] === 'sentback' ? sentNote(i) : clean(i.body || '');
const numberOf = id => M.bills().find(b => b.raw.id === id)?.number || '';

// ---------- the rows ----------
const done = () => D.own('msgdone') || {}, minute = t => new Date(M.DEMO ? Date.parse(t.raw.created_at) : Date.now()).toISOString();
const rows = () => {
  const un = new Set(M.unread().map(t => t.bill)), ok = done(), by = new Map(), out = []; M.state().messages.forEach(t => { if (t.who !== M.me() && M.forMe(t)) { if (!by.has(t.bill)) by.set(t.bill, []); by.get(t.bill).push(t); } });
  by.forEach((l, n) => { l.sort((a, b) => a.at - b.at); const t = l[l.length - 1], own = M.talk(n).some(x => x.who === M.me() && x.at > t.at), came = M.became(t);
    out.push({ key: n, bill: n, t, who: t.who, at: t.at, say: M.lineSays(t) || String(t.text || ''), keys: l.map(x => `m:${x.id}`), unread: un.has(n), open: !own && !came && !(ok[t.billId] >= t.raw.created_at) && M.now() - t.at < LONG, own, came, off: ok[t.billId] >= t.raw.created_at }); });
  // the same note on three or more bills is one row
  const same = new Map(); D.inbox().filter(isNote).forEach(i => { const k = `${i.kind}|${unslack(i.title || '')}|${unslack(i.body || '')}`; if (!same.has(k)) same.set(k, []); same.get(k).push(i); });
  same.forEach(l => (l.length < 3 ? l.map(i => [i]) : [l]).forEach(g => out.push({ key: g[0].key, note: g[0], who: 'The tracker', bills: g.map(i => numberOf(i.bill_id) || i.bill_number || '').filter(Boolean), at: M.toT(g[0].at), title: titleOf(g[0]), say: wordsOf(g[0]), keys: g.map(i => i.key), unread: g.some(i => i.unread) })));
  return out;
};
// What was read by being opened keeps its place until the list is opened again, so that nothing moves under the hand. What somebody pressed for goes where it belongs at once, and so does what they answered:
// nothing leaves "Not answered" by itself.
let at = { n: null, group: new Map() };
const groupOf = r => { const n = history.state?.n ?? 0; if (at.n !== n) at = { n, group: new Map() }; const g = r.open ? 'open' : r.note && r.unread ? 'new' : 'rest', was = at.group.get(r.key); if (!was || g === 'open' || was === 'open') at.group.set(r.key, g); return at.group.get(r.key); };
const GROUPS = [['open', 'Not answered'], ['new', 'From the tracker, not read'], ['rest', 'Answered or read']].map(([key, name]) => ({ key, name, test: r => groupOf(r) === key }));
const about = r => r.bill ? K.named ? `${esc(M.nameOf(r.bill))}, ${nb(esc(r.bill))}` : esc(r.bill) : r.bills.length === 1 && M.bill(r.bills[0]) ? `${esc(M.nameOf(r.bills[0]))}, ${nb(esc(r.bills[0]))}` : r.bills.length ? `${r.bills.length} bills` : '';
const dot = r => r.unread ? '<i class="ms-new"></i><span class="sr">Not read. </span>' : '', who = r => r.note ? r.title : r.who, short = (s, n = 160) => s.length > n ? `${s.slice(0, n - 1).replace(/\s\S*$/, '')}…` : s;
const f = q => ({ ...q, open: '' }), unread = q => LIST.rows('me/messages', f(q || LIST.q('me/messages'))).filter(r => r.unread);

LIST.define('me/messages', { anew: true,
  noun: ['message', 'messages'], rows, key: r => r.key, called: r => `${who(r)}${r.bill ? ` on ${r.bill}` : ''}`, order: 'at', title: () => 'Messages',
  cols: [{ key: 'from', name: 'From', phone: 1, width: 230, cell: r => `${dot(r)}${r.unread ? `<b>${esc(who(r))}</b>` : esc(who(r))}`, sort: r => who(r) },
    { key: 'say', name: 'Message', phone: 2, cell: (r, small) => `${small ? '' : '<span class="ms-say">'}<span class="ms-about">${about(r)}</span>${small ? '' : '<br>'}${r.say ? `${small && about(r) ? '. ' : ''}${esc(short(r.say, small ? 90 : 160))}` : ''}${small ? '' : '</span>'}` },
    { key: 'at', name: 'When', phone: 1, width: 170, cell: (r, small) => small ? `<span class="ms-when">${esc(M.when(r.at))}</span>` : esc(M.when(r.at)), sort: r => -r.at }],
  groups: () => GROUPS, chips: [{ say: 'Not read', q: { unread: '1' } }, { say: 'From teammates', q: { from: 'team' } }, { say: 'From the tracker', q: { from: 'tracker' } }],
  filters: [{ key: 'words', name: 'Words', words: true, test: (r, v) => { const t = M.slug(`${r.who} ${r.bill ? `${r.bill} ${r.bill.replace(' ', '')} ${M.nameOf(r.bill)} ${M.talk(r.bill).map(x => `${x.who} ${x.text}`).join(' ')}` : `${r.title} ${r.say} ${r.bills.map(n => `${n} ${n.replace(' ', '')} ${M.bill(n) ? M.nameOf(n) : ''}`).join(' ')}`}`); return M.slug(v).split('-').filter(Boolean).every(w => t.startsWith(w) || t.includes(`-${w}`)); } },
    { key: 'from', name: 'From', options: () => [['team', 'Teammates'], ['tracker', 'The tracker']], test: (r, v) => (v === 'tracker') === !!r.note }, { key: 'unread', name: 'Not read', rare: true, options: () => [['1', 'Only what I have not read']], test: r => r.unread }],
  open: r => APP.phone.matches || !r.bill && r.bills.length !== 1 ? ['leaf', 'message', r.key] : ['to', write(r.bill ? { v: 'bill', a: r.bill, line: 'messages' } : { v: 'bill', a: r.bills[0] })],
  beside: r => { reads(r); return `<h2>${who(r) === r.title ? esc(r.title) : `${esc(r.who)} wrote to you`}</h2>${body(r)}`; },
  more: [{ say: 'Mark all as read', press: ['ms-all'] }],
  none: q => Object.keys(q).some(k => /^(words|from|unread)$/.test(k)) ? ['No message is like that.', 'Take the filters off', ['li-clear']] : ['Nobody has written to you. To write, open a bill: the box is under Messages.', 'See your bills', ['go', 'bills']],
  foot: q => { const l = unread(q); return `${failed ? '<p>What the tracker told you could not be read just now. What teammates wrote is all here.</p>' : ''}${l.length ? `<button type="button" class="btn second small" ${does('ms-all')}>Mark ${l.length === 1 ? 'it' : `these ${l.length}`} as read</button>` : ''}<p class="u-note">Teammates’ messages go back 90 days, the tracker’s notes 60. <button type="button" class="ms-link" ${does('to', '#picture?who=all&since=week')}>What moved on our bills</button> stands in Big Picture.</p>`; },
});
// Without the messages an empty list is no answer: "nobody has written" would be false (round 1).
{ const d = LIST.def('me/messages'), none = d.none; d.none = q => S.talkUnread ? ['The messages could not be read just now.', 'Try again', ['reload']] : none(q); }

// ---------- one message, beside the list or as a panel on a phone ----------
const one = k => rows().find(r => r.key === k) || rows().find(r => r.keys.includes(k));
const back = r => r.unread ? '' : r.note || M.now() - r.at < 7 * 24 && !r.own && !r.came ? `<button type="button" class="btn second small" ${does('ms-unread', r.key)}>Mark as not read</button>` : '';
const tools = r => { const l = [r.open ? `<button type="button" class="btn second small" ${does('ms-done', r.key)}>No answer needed</button>` : r.off && !r.own && !r.came ? `<button type="button" class="btn second small" ${does('ms-undone', r.key)}>It does need an answer</button>` : '', back(r)].filter(Boolean); return l.length ? `<div class="ms-do">${l.join('')}</div>` : ''; };
const body = r => r.note ? `<p class="u-note">The tracker, ${esc(M.when(r.at))}</p>${r.say ? `<p>${esc(r.say)}</p>` : ''}${r.bills.length ? `<div class="p-list ms-bills">${r.bills.map(n => M.bill(n) ? `<a class="ms-bill" href="${esc(write({ v: 'bill', a: n }))}" ${does('to', write({ v: 'bill', a: n }))}><b>${esc(M.nameOf(n))}</b>, ${nb(esc(n))}</a>` : `<p>${esc(n)}</p>`).join('')}</div>` : ''}${tools(r)}`
  : `<p class="ms-on">${about(r)}</p>${K.talkOf(r.bill)}${K.sinceThen(r.bill, r.t)}${K.sayBox(r.bill, r.who)}${K.unsentOn(r.bill).map(n => `<p class="u-note">Not sent yet: your words on <button type="button" class="ms-link" ${does('to', write({ v: 'bill', a: n, line: 'messages' }))}>${nb(esc(n))}</button></p>`).join('')}${tools(r)}`;
// To open it is to read it. That is no change somebody made, so nothing is said of it; "Mark as not read" stands on it.
const kept = new Set();
const reads = r => { if (!r.unread || kept.has(r.key)) return; kept.add(r.key); setTimeout(() => D.seen(r.keys).then(() => { kept.delete(r.key); M.refresh('own'); }, e => { kept.delete(r.key); console.warn('read', e?.message || e); }), 0); };
U.panel('message', k => { const r = one(k); if (!r) return null; reads(r); return { title: r.note ? esc(r.title) : `${esc(r.who)} wrote to you`, html: `<div class="ms-one">${body(r)}</div>`, foot: r.bill ? `<button type="button" class="btn second" ${does('to', write({ v: 'bill', a: r.bill }))}>Open the bill</button>` : '' }; });
const shut = () => { if (APP.leafOpen) APP.close(); else if (LIST.now() === 'me/messages' && LIST.q('me/messages').open) APP.verbs['li-side'](''); };
const mark = (k, on) => { const r = one(k), id = r.t.billId, was = done()[id]; at.group.set(r.key, ''); return D.setOwn('msgdone', (l = {}) => { const n = Object.fromEntries(Object.entries(l || {}).filter(([, t]) => M.DEMO || Date.now() - Date.parse(t) < 100 * 864e5)); if (on) n[id] = minute(r.t); else delete n[id]; return n; }, on ? 'No answer needed' : 'It stands under Not answered again'); };
Object.assign(APP.verbs, {
  'ms-done': k => APP.change(() => mark(k, true), { stay: true, tell: true }), 'ms-undone': k => APP.change(() => mark(k, false), { stay: true, tell: true }),
  // Closed first: a message that stays open is a message that is being read.
  'ms-unread': k => { const r = one(k); shut(); at.group.delete(k); return APP.change(() => D.unseen(r.note ? r.keys : r.keys.slice(-1)), { stay: true, tell: true }); },
  'ms-all': () => { const l = unread(); if (!l.length) return APP.tell('All of them are read already'); return APP.change(() => D.seen(l.flatMap(r => r.keys)), { stay: true, tell: true }); },
});
/** what is not read, in words for the menu under your name: as many as "Not read" on the page, and whose they are, because the mark on top counts only teammates */
K.notRead = () => { const all = rows(), l = all.filter(r => r.unread), n = l.length, t = l.filter(r => r.note).length, o = all.filter(r => r.open).length, wait = o ? `${o} not answered` : '';      // first what somebody waits for: once it was opened, nothing said so any more (round 2)
  return !n ? wait || 'All read' : `${wait ? `${wait}, ` : ''}${n} not read${!t ? '' : t === n ? ', from the tracker' : `, ${t} of them from the tracker`}`; };
// From the first page: the message itself. The mark on top says whose it is, so without a bill it opens a teammate's, never a note of the tracker's that came later. One that is not here any more stands on its bill.
APP.verbs.word = n => { const r = n ? one(n) : rows().filter(x => x.unread).sort((a, b) => !!a.note - !!b.note || b.at - a.at)[0]; r ? APP.leaf('message', r.key) : n ? APP.open('bill', n) : APP.go('me/messages'); };
['ms-done', 'ms-undone', 'ms-unread', 'ms-all'].forEach(v => APP.saves(v));

// ---------- the page ----------
// What is addressed to somebody is read when the page is opened, at most once a minute (as in v6). The practice copy has it already.
let read = Date.now(), failed = false; const fetchIt = () => { if (DEMO || Date.now() - read < 6e4) return; read = Date.now(); DB.loadInbox().then(() => { failed = false; M.refresh('fetched'); }, e => { failed = true; console.warn('inbox', e?.message || e); M.refresh('fetched'); }); };
APP.page('me/messages', { of: '', name: () => 'Messages', draw: el => { fetchIt(); LIST.draw(el, 'me/messages'); const t = el.querySelector('.li-tops'); if (t && !t.innerHTML) t.innerHTML = LINES.back(); }, scroller: () => LIST.scroller('me/messages') });
