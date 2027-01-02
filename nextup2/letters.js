// Next Up 2: Testimony (R-451, SHAPE.md "Bills"): all of ours on the same list as Bills. What is still to do stands in groups by where it is, then what was filed this session. What did not go in, and
// what earlier sessions wrote, are left out until asked for; typing words looks through those years too. The list, its filter and the spreadsheet are list.js and filter.js.
import { S, DB, DEMO } from '../staff6/data.js';
import { draftHearing } from '../staff6/model.js';
import * as M from './m.js';
import * as A from './act.js';
import * as U from './ui.js';
import * as FETCH from './fetched.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as L from './links.js';
import { LIST } from './list.js';
import * as W from './whose.js';

const { esc, does, line } = K, nb = s => `<span class="nb">${s}</span>`, me = () => M.me(), split = v => String(v || '').split(',').filter(Boolean), year = () => M.state().year;
const STATE = { write: 'write', position: 'write', assign: 'write', fix: 'fix', approve: 'approve', second: 'second', file: 'file', late: 'file', check: 'check' };
const STATES = [['write', 'To write'], ['fix', 'Sent back'], ['approve', 'Waiting for approval'], ['second', 'Second approval'], ['file', 'Ready to file'], ['check', 'Did it go in?'], ['filed', 'Filed'], ['early', 'Draft, no hearing yet'], ['missed', 'Heard without us']];
const DO = { write: 'Write it', position: 'Choose our position', assign: 'Choose a lead', fix: 'Fix it', approve: 'Approve it', second: 'Approve it', file: 'File it', late: 'File it' };
const open = r => !!r.job, late = r => open(r) && r.st !== 'check' && (r.job.kind === 'late' || !!r.job.late), on = t => M.dayOf(t) === 0 ? M.time(t) : M.date(t);

// ---------- the rows: one for each piece of testimony ----------
// What did not go in: a hearing of this session that began without us (m.js wentWithout). Its hearings go back 60 days on the real database; for testimony that was begun, the older ones are asked for once.
const older = () => { if (!DEMO) FETCH.ask('letters:hearings', () => DB.loadDraftHearings()); };
function missedOf(b) {
  const l = M.wentWithout(b.number), ds = S.drafts?.[b.id] || [], has = new Set(l.map(x => x.row.id)), of = x => ds.find(d => !/^(cancelled|filed)$/.test(d.status) && (d.hearing_id === x.row.id || d.committee === x.code));
  const old = DEMO || b.year !== year() ? [] : ds.filter(d => !/^(cancelled|filed)$/.test(d.status) && !d.approved_at && d.hearing_id && S.draftHearings?.[d.hearing_id]).map(d => [d, draftHearing(d)]).filter(([, h]) => h && h.status !== 'cancelled' && M.toT(h.scheduled_at) <= M.now() && !has.has(h.id)).map(([, h]) => ({ at: M.toT(h.scheduled_at), row: h, code: h.committee }));
  return [...l, ...old].map(x => { const d = of(x); return { key: `m:${x.row.id}`, bill: b.number, b, st: 'missed', t: x.at, code: x.code, who: b.leads, year: String(b.year), mine: M.yoursBill(b) || !!d && [d.submitted_by, d.approved_by].includes(M.idOf(me())), d }; })
    .concat(M.unsaid(b.number).map(j => ({ key: `u:${j.id}`, bill: b.number, b, st: 'missed', unsaid: true, t: j.start ?? 0, code: j.code, who: b.leads, year: String(b.year), mine: M.yoursBill(b) })));
}
// Begun before there is a hearing: not due, so it is in no number, but it stood in no list either (round 2). The tracker itself has no place for it yet, so it is there in the practice copy only.
const earlyOf = b => b.early ? [{ key: `e:${b.id}`, bill: b.number, b, st: 'early', t: 9e8, code: [].concat(M.nextStop(b) || b.at).join('/'), who: [me()], year: String(b.year), mine: true }] : [];
function all() {
  const mine = new Set(M.letters('mine').map(r => r.job.id));
  return [...M.letters('all').map(({ job: j, bill, who, h, by }) => ({ key: `j:${j.id}`, bill, b: j.b, job: j, st: STATE[j.kind], t: j.kind === 'check' ? j.start : by, code: j.code || h?.by.join('/') || j.b.at.join('/'), who: j.kind === 'assign' ? [] : [...(M.has(j) ? [me()] : []), ...M.others(j)], holder: M.has(j) ? 'You' : who || 'No lead', year: String(year()), mine: mine.has(j.id) })),
    ...M.bills().flatMap(b => [...b.past.map(p => ({ key: `p:${p.draft.id}`, bill: b.number, b, past: p, st: 'filed', t: p.t, code: p[0], who: [p[2]].filter(Boolean), filer: p.filer, year: String(p[1]), mine: M.yoursBill(b) || p[2] === me() || p.filer === me() })), ...missedOf(b), ...earlyOf(b)])];
}
const you = p => p === me() ? 'You' : p, names = r => open(r) ? r.job.kind === 'assign' ? 'Nobody yet' : r.holder : r.who.length ? M.list(r.who.map(you).sort((a, b) => (b === 'You') - (a === 'You'))) : r.st === 'missed' ? 'No lead' : '';
const codes = r => split(String(r.code || '').replace(/\//g, ',')), place = r => M.stopName(codes(r)) || '';      // a row names the first of several committees and counts the rest; beside the list and in a sheet they all stand
/** where it stands, with its day: the words of the job, or what became of it */
const stands = r => r.unsaid ? ['Nobody said if it went in'] : r.st === 'missed' ? ['Heard', `${M.date(r.t)}, none from us`] : r.st === 'filed' ? ['Filed', r.past[4] ? 'today' : r.year === String(year()) ? M.date(r.t) : `${M.date(r.t)} ${r.year}`] : r.st === 'early' ? ['Draft, no hearing yet'] : r.st === 'check' ? ['Did it go in? Heard', on(r.t)] : late(r) ? [`${DO[r.job.kind]}, accepted until`, on(r.t)] : [`${K.isLate(r.job) ? `Late by our own day, ${DO[r.job.kind][0].toLowerCase()}${DO[r.job.kind].slice(1)}` : DO[r.job.kind]} by`, on(r.t)];
const standsHtml = r => { const [say, at] = stands(r); return `${esc(say)}${at ? ` <b>${nb(esc(at))}</b>` : ''}`; };

// ---------- the filters ----------
const texts = new WeakMap(), text = r => { let t = texts.get(r); if (!t) { const c = split(String(r.code || '').replace(/\//g, ',')); texts.set(r, t = M.slug(`${r.b.name} ${r.b.about} ${r.b.num} ${r.b.num.replace(' ', '')} ${r.b.issues.map(i => i.name).join(' ')} ${c.map(x => `${M.committee(x).full} ${x}`).join(' ')} ${r.year} ${r.who.join(' ')} ${r.filer || ''}`)); } return t; };
const SKIP = /^(the|a|an|of|on|for|in|and|to|letters?|testimony|bill|about|by|from|we|said|wrote)$/;
const slugOf = i => i.slug || M.slug(i.name), ini = p => M.personOf(p)?.initials || p, rowsNow = () => LIST.base(LIST.def('bills/testimony'));
const filters = [
  { key: 'words', name: 'Words', words: true, test: (r, v) => { const t = text(r), l = M.slug(v).split('-').filter(Boolean), w = l.filter(x => !SKIP.test(x)); return (w.length ? w : l).every(x => t.startsWith(x) || t.includes(`-${x}`)); } },
  { key: 'state', name: 'Where it stands', many: true, options: () => STATES, test: (r, v) => r.st === v },
  { key: 'person', name: 'Who has it, or wrote it', none: 'Anyone', many: true, options: () => M.people().map(p => [ini(p), p === me() ? 'You' : p]), test: (r, v) => [...r.who, r.filer].some(p => p && ini(p) === v) },
  { key: 'committee', name: 'Committee', many: true, words: v => M.stopName([v]) || v, options: () => [...new Set(rowsNow().flatMap(r => split(String(r.code || '').replace(/\//g, ','))))].map(c => [c, M.stopName([c])]).sort((a, b) => a[1].localeCompare(b[1])), test: (r, v) => String(r.code || '').split('/').includes(v) },
  { key: 'issue', name: 'Issue', many: true, words: v => M.issueOf(v) || v, options: () => (S.issues || []).filter(i => !i.archived_at).map(i => [slugOf(i), i.name]).sort((a, b) => a[1].localeCompare(b[1])), test: (r, v) => r.b.issues.some(i => slugOf(i) === v) },
  { key: 'year', name: 'Year', many: true, options: () => [...new Set(rowsNow().map(r => r.year))].sort().reverse().map(y => [y, y]), test: (r, v) => r.year === v },
  // Left out until asked for: by name, by its year, or by words, which look through every year.
  { key: 'also', name: 'Also show', add: true, many: true, options: () => [['missed', 'Hearings with none from us'], ['last', 'Earlier sessions']], test: (r, v, q) => v === 'missed' ? r.st === 'missed' && !/missed/.test(q.state || '') : r.year !== String(year()) && !q.year && !q.words },
];

// ---------- the groups, the title, and nothing there ----------
const GROUPS = [{ key: 'check', name: 'Did it go in?', test: r => r.st === 'check' }, { key: 'late', name: 'Late, still accepted', test: late }, ...STATES.filter(([k]) => !/check|filed/.test(k)).map(([key, name]) => ({ key, name, test: r => r.st === key }))];
const groups = q => { const l = GROUPS.filter(g => g.key !== 'missed'), y = String(year()); return [...l, { key: 'filed', name: 'Filed', test: r => r.st === 'filed' && r.year === y }, GROUPS.find(g => g.key === 'missed'), ...[...new Set(rowsNow().map(r => r.year))].filter(x => x !== y).sort().reverse().map(x => ({ key: x, name: `Filed in ${x}`, test: r => r.year === x }))]; };
const TITLE = { 'write,fix': 'to write or fix', 'approve,second': 'waiting for approval', approve: 'waiting for approval', second: 'waiting for a second approval', 'file,check': 'to file', filed: 'filed' }, narrowed = q => Object.keys(q).some(k => !/^(who|sort|group|cols|open|also)$/.test(k));
const title = (q, n) => {
  const w = q.who === 'me' ? 'Your testimony' : 'Everyone’s testimony', only = narrowed(q); if (!only) { const l = LIST.rows('bills/testimony', q).filter(open), m = l.length, by = l.filter(r => r.job && M.has(r.job)).length; return m ? `${w}: ${m} to finish${q.who === 'me' && by < m ? `, ${by || 'none'} of them by you` : ''}` : w; }
  if (q.state === 'missed' && Object.keys(q).filter(k => !/^(who|sort|group|cols|open|also|state)$/.test(k)).length === 0) return heard(q, n);
  return q.state && TITLE[q.state] && Object.keys(q).filter(k => !/^(who|sort|group|cols|open|also|state|person)$/.test(k)).length === 0 ? `${w} ${TITLE[q.state]}${n ? `: ${n}` : ''}` : `${w}${n ? `: ${n} found` : ''}`;
};
// What did not go in is counted by hearings, not by testimony: there is none (round 1: "testimony that did not go in: 32" was read as 32 pieces lost on the way).
const heard = (q, n) => `${n || 'No'} ${n === 1 ? 'hearing' : 'hearings'} on ${q.who === 'me' ? 'your' : 'our'} bills had no testimony from us`;
const none = q => {
  const team = q.who === 'me' ? LIST.rows('bills/testimony', { ...q, who: 'all' }).length : 0, see = team === 1 ? 'See the one of everyone’s' : `See the ${team} of everyone’s`;
  if (narrowed(q)) return team ? [`No testimony of yours ${q.words ? `has “${q.words}” in it` : 'is like that'}.`, see, ['li-who', 'all']] : [q.words ? `No testimony has “${q.words}” in it.` : 'No testimony is like that.', 'Take the filters off', ['li-clear']];
  if (team) return W.any() ? ['There is no testimony on your bills yet.', see, ['li-who', 'all']] : W.nothing('testimony');
  return M.bills().some(b => b.past.length) ? [`No testimony has been written in ${year()} yet.`, 'Show earlier sessions', ['to', '#bills/testimony?who=all&also=last']] : ['No testimony has been filed yet.', 'See the bills with a hearing', ['to', '#bills?who=all&hearing=have']];
};
const REST = [['missed', n => `Show ${n} ${n === 1 ? 'hearing' : 'hearings'} with none from us`], ['last', n => `Show ${n} of earlier sessions`]];
const foot = q => { const has = split(q.also), n = LIST.rows('bills/testimony', q).length; if (!n) return '';
  return REST.filter(([k]) => !has.includes(k)).map(([k, say]) => [k, say, LIST.rows('bills/testimony', { ...q, also: [...has, k].join(',') }).length - n]).filter(x => x[2] > 0).map(([k, say, more]) => `<button type="button" class="li-rest" ${does('fi-set', 'also', k)}>${say(more)}<i class="fi-chev"></i></button>`).join(''); };

// ---------- a row, and what stands beside it ----------
const own = r => open(r) && M.has(r.job), billPage = r => ['to', L.write({ v: 'bill', a: r.bill, line: 'testimony' })];
const go = r => r.st === 'early' ? ['leaf', 'early', r.bill] : own(r) ? ['job', r.job.id] : r.past ? ['leaf', 'past', K.letterKey(r.bill, r.past)] : billPage(r);
function beside(r) {
  const j = r.job, d = j?.d, said = open(r) ? [d?.approved_by && ['Approved by', you(M.nameOfId(d.approved_by))], d?.submitted_by && ['Written by', you(M.nameOfId(d.submitted_by))]].filter(Boolean) : [], ask = r.st === 'check' && own(r);
  const nudge = j && !own(r) && M.dueNow(j) ? M.others(j).filter(p => !M.isAway(M.idOf(p))).map(p => U.nudge(j, p)).join('') : '';
  return `<h2>${esc(r.b.name)}</h2><p>${nb(`<b>${esc(r.b.num)}</b>`)}, ${esc(place(r))}</p><dl><dt>Where it stands</dt><dd>${standsHtml(r)}</dd><dt>${r.st === 'missed' ? 'Lead' : 'Who has it'}</dt><dd>${esc(names(r))}</dd>${said.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}${r.b.leads.length && r.st !== 'missed' ? `<dt>Lead</dt><dd>${esc(M.list(r.b.leads.map(you)))}</dd>` : ''}<dt>Position</dt><dd>${esc(M.POSITION[r.b.position])}</dd></dl>${d?.review_note && r.st === 'fix' ? `<p class="lt-note"><b>Sent back:</b> ${esc(d.review_note)}</p>` : ''}${ask ? `<div class="lt-ask"><button type="button" class="btn small main" ${does('lt-in', j.id)}>Yes, it went in</button><button type="button" class="btn small second" ${does('lt-out', j.id)}>No, it did not</button></div>` : ''}${nudge ? `<div class="lt-ask">${nudge}</div>` : ''}`;
}
const soon = r => [open(r) ? 0 : 1, open(r) ? r.t : -r.t], num = r => { const m = /^(\D+)(\d+)/.exec(r.b.num); return [m[1], +m[2]]; };
LIST.define('bills/testimony', {
  noun: ['piece of testimony', 'pieces of testimony'], rows: all, key: r => r.key, called: r => `${r.b.name}, ${r.b.num}`, whose: { me: r => r.mine }, counts: (r, q) => open(r) || narrowed(q), title, order: 'stands',
  cols: [
    { key: 'bill', name: 'Bill', phone: 1, cell: r => `<b>${esc(r.b.name)}</b>, ${nb(esc(r.b.num))}`, sort: num },
    { key: 'stands', name: 'Where it stands', width: 282, phone: 2, cell: standsHtml, sort: soon },
    { key: 'with', name: 'Who', width: 'clamp(126px, 11.3vw, 158px)', phone: 2, cell: (r, phone) => esc(phone && !open(r) ? place(r) : names(r)), sort: r => names(r) || null },
    { key: 'for', name: 'For', width: 'clamp(180px, calc(70vw - 580px), 340px)', cell: r => { const [one, ...more] = codes(r); return one ? `<span class="lt-for"><span>${esc(M.stopName([one]))}</span>${more.length ? `<i>+ ${more.length} more</i>` : ''}</span>` : ''; }, sort: r => place(r) || null },
    { key: 'side', name: 'Position', width: 168, extra: true, cell: r => esc(M.POSITION[r.b.position]), sort: r => M.POSITION[r.b.position] },
    { key: 'issue', name: 'Issue', width: 230, extra: true, cell: r => esc(r.b.issues.map(i => i.name).join(', ')), sort: r => r.b.issues[0]?.name || null },
  ],
  groups: q => q.words ? [] : groups(q), chips: [{ say: 'To write or fix', q: { state: 'write,fix' } }, { say: q => q.who === 'me' ? APP.phone.matches ? 'Waiting' : 'Waiting for approval' : 'To approve', q: { state: 'approve,second' } }, { say: 'To file', q: { state: 'file,check' } }, { say: 'Heard without us', q: { state: 'missed' }, wide: true }], filters,
  open: go, openSay: r => own(r) ? 'Open it in Next Up' : r.past ? 'Read it' : 'Open the bill’s testimony', straight: r => !!r.past, beside, none, foot,
  sheet: [['Bill', r => r.b.num], ['Name', r => r.b.name], ['Year', r => r.year], ['Where it stands', r => STATES.find(x => x[0] === r.st)[1]], ['Day', r => stands(r)[1] || ''], ['Who', r => open(r) ? names(r) : r.who.join(', ')], ['For', place], ['Position', r => M.POSITION[r.b.position]], ['Issues', r => r.b.issues.map(i => i.name).join(', ')]],
});
Object.assign(APP.verbs, { 'lt-in': id => APP.change(() => A.finish(id), { stay: true }), 'lt-out': id => APP.change(() => A.notFiled(id), { stay: true }) });
['lt-in', 'lt-out'].forEach(APP.saves);
// The ways in from Next Up: what waits for approval. 'mine': this person's own testimony that others have to approve, so only what stands with them; otherwise what waits for the approver, whoever has it: as many as the button said.
APP.verbs.approvals = who => { const l = who === 'mine' ? M.waiting().flatMap(g => g.jobs).filter(j => /^(approve|second)$/.test(j.kind)) : [], q = l.length ? { who: 'me', state: STATES.map(x => x[0]).filter(k => l.some(j => STATE[j.kind] === k)).join(','), person: [...new Set(l.flatMap(j => M.others(j)).map(ini))].join(',') } : { who: 'all', state: 'approve' }; APP.to(L.write({ v: 'bills/testimony', q })); };
APP.page('bills/testimony', { of: 'bills', top: 'Testimony', name: () => 'Testimony', draw: el => { older(); LIST.draw(el, 'bills/testimony'); }, scroller: () => LIST.scroller('bills/testimony') });
