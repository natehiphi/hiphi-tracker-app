// Next Up 2: the bills in the new list, at an address of its own, #bills-new, to show list.js and filter.js at work (R-451). It goes when Bills itself (#bills) is made with them:
// what a list of bills is, its columns, groups, chips and filters, moves to bills.js then.
import { S } from '../staff6/data.js';
import { carryWords } from '../staff6/model.js';
import * as M from './m.js';
import * as C from './count.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as A from './act.js';
import * as UI from './ui.js';
import { LIST } from './list.js';

const U = UI.U || UI, { esc } = K, nb = s => `<span class="nb">${s}</span>`, up = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const alive = b => b.stage !== 'stopped' && b.stage !== 'law', dead = b => !alive(b), risk = LIST.per(() => new Map(C.atRisk().map(r => [r.b, r]))), work = LIST.per(() => { const m = new Map(); M.state().jobs.forEach(j => { if (!j.done && !j.soon && j.ids.length && !/^(no|assign)$/.test(j.kind)) (m.get(j.bill) || m.set(j.bill, []).get(j.bill)).push(j); }); m.forEach(l => l.sort((x, y) => M.due(x).t - M.due(y).t)); return m; });
const LETTER = /^(write|fix|approve|second|file|late|check)$/, letter = b => (work().get(b.number) || []).find(j => LETTER.test(j.kind)), first = b => M.hearingsOf(b.number)[0];
const address = n => { const m = /^(\S+) (\d+)(?: of (\d+))?$/.exec(n); return `#bill/${m[3] ? `${m[3]}/` : ''}${m[1]}${m[2]}`; };

// ---------- what comes next, in a few words, and when: the one thing the list is sorted by ----------
const DO = { write: 'Write testimony', fix: 'Fix testimony', approve: 'Approve testimony', second: 'Second approval', file: 'File testimony', late: 'File testimony', check: 'Did it go in?' };
const on = (t, hour) => M.dayOf(t) <= 0 ? M.time(t) : hour ? `${M.date(t)}, ${M.time(t)}` : M.date(t);      // today it is the hour that counts, later the day
const next = LIST.per(() => new Map()), nextOf = b => next().get(b) || (next().set(b, nextIs(b)), next().get(b));
function nextIs(b) {
  if (b.stage === 'law') return { t: 9e7, say: 'It is law' }; if (b.stage === 'stopped') return { t: 9e8, say: 'Stopped' };
  const j = letter(b), h = first(b), r = risk().get(b);
  if (r?.why === 'late') return { t: r.until, say: 'Testimony late, until', at: on(r.until) };
  if (j) return j.kind === 'check' ? { t: j.start, say: DO.check } : { t: M.due(j).t, say: `${DO[j.kind]} by`, at: on(M.due(j).t) };
  if (h) return { t: h.at, say: 'Hearing', at: on(h.at, true) }; if (b.position === 'm') return { t: 8e7, say: 'We monitor it' };
  const a = M.askDay(b.number), stops = b.gate ? b.gate.t : 7e7;
  if (b.promised || b.refused || b.asked) return { t: stops, say: `${b.promised ? 'Promised' : M.askSays(b).replace(', no answer yet', '')}, stops`, at: b.gate && M.date(stops) };
  if (M.stands(b) === 'open') return { t: a ?? stops, say: 'Choose our position' };
  if (M.stands(b) === 'needs') return a == null ? { t: stops, say: 'Stops', at: M.date(stops) } : { t: a, say: 'Ask by', at: M.date(a) };
  if (M.stands(b) === 'heard') return { t: a ?? stops, say: 'Ask for a vote by', at: M.date(a ?? stops) };
  return { t: 6e7, say: b.stage === 'floor' || M.stands(b) === 'floor' ? `Full ${b.chamber} votes next` : M.place(b) };
}
const nextSay = b => { const x = nextOf(b); return `${esc(x.say)}${x.at ? ` <b>${nb(esc(x.at))}</b>` : ''}`; };

// ---------- the filters ----------
const of = (l, f) => l.filter(f), stands = b => M.stands(b), POS = [['strongly_support', 'Strongly support'], ['support', 'Support'], ['support_amend', 'Support with changes'], ['oppose', 'Oppose'], ['strongly_oppose', 'Strongly oppose'], ['neutral', 'Neutral'], ['monitor', 'Monitor'], ['none', 'No position yet']];
const posOf = b => ({ 2: 'strongly_support', 1.5: 'support_amend', 1: 'support', 0: 'neutral', '-1': 'oppose', '-2': 'strongly_oppose', m: 'monitor' })[b.position] || 'none', slugOf = i => i.slug || M.slug(i.name);
const STAGE = [['first', 'In its first chamber'], ['second', 'In its second chamber'], ['floor', 'Waiting for a full vote'], ['final', 'Final talks between House and Senate'], ['governor', 'With the Governor'], ['law', 'It is law'], ['stopped', 'Stopped']], stageOf = b => b.stage === 'second' ? (stands(b) === 'floor' ? 'floor' : b.chamber === b.own ? 'first' : 'second') : b.stage;
const camps = () => (S.campaigns || []).filter(c => !c.archived_at), campOf = v => camps().find(c => c.slug === v || c.id === v), inCamp = (b, v) => (S.billCampaigns?.[b.id] || []).includes(campOf(v)?.id), campsOf = b => (S.billCampaigns?.[b.id] || []).map(id => camps().find(c => c.id === id)?.public_name).filter(Boolean);
const TESTIMONY = [['write', 'To write or fix'], ['approve', 'Waits for approval'], ['file', 'To file'], ['late', 'Late'], ['in', 'Filed at least once'], ['no', 'None yet']];
const testimony = (b, v) => { const j = letter(b); return v === 'late' ? risk().get(b)?.why === 'late' : v === 'in' ? b.past.length > 0 : v === 'no' ? !j && !b.past.length : !!j && (v === 'write' ? /^(write|fix)$/ : v === 'approve' ? /^(approve|second)$/ : /^(file|late|check)$/).test(j.kind); };
const plain = LIST.per(() => new Map()), text = b => { const m = plain(); if (!m.has(b)) m.set(b, M.slug(`${b.name} ${b.about} ${b.number} ${b.number.replace(' ', '')} ${b.issues.map(i => i.name).join(' ')}`)); return m.get(b); };
const introducers = LIST.per(() => { const m = new Map(); LIST.base(LIST.def('bills-new')).forEach(b => b.from.forEach(id => m.set(String(id), 1))); return [...m.keys()].map(id => [id, M.legislator(id)?.name]).filter(x => x[1]).sort((a, b) => a[1].localeCompare(b[1])); });
const filters = [
  { key: 'words', name: 'Words', words: true, test: (b, v) => { const t = text(b); return M.slug(v).split('-').filter(Boolean).every(w => t.startsWith(w) || t.includes(`-${w}`)); } },
  { key: 'issue', name: 'Issue', many: true, words: v => M.issueOf(v) || v, options: () => (S.issues || []).filter(i => !i.archived_at).map(i => [slugOf(i), i.name]).sort((a, b) => a[1].localeCompare(b[1])), test: (b, v) => b.issues.some(i => slugOf(i) === v) },
  { key: 'hearing', name: 'Hearing', options: () => [['need', 'Need one'], ['have', 'Have one'], ['week', 'Have one within seven days'], ['none', 'Need nothing now']], test: (b, v) => v === 'need' ? stands(b) === 'needs' : v === 'have' ? stands(b) === 'set' : v === 'week' ? !!first(b) && M.dayOf(first(b).at) < 7 : !/^(needs|set)$/.test(stands(b)) },
  { key: 'lead', name: 'Lead', none: 'Anyone', many: true, options: () => [['nobody', 'No lead'], ...M.people().map(p => [M.personOf(p)?.initials || p, p === M.me() ? 'You' : p])], test: (b, v) => v === 'nobody' ? !b.leads.length : b.leads.some(p => (M.personOf(p)?.initials || p) === v) },
  { key: 'side', name: 'Position', many: true, options: () => POS, test: (b, v) => posOf(b) === v },
  { key: 'stage', name: 'Stage', many: true, options: () => STAGE, test: (b, v) => stageOf(b) === v },
  { key: 'committee', name: 'Committee now', many: true, words: v => M.stopName([v]) || v, options: () => [...new Set(M.bills().filter(alive).flatMap(b => b.at))].map(c => [c, M.stopName([c])]).sort((a, b) => a[1].localeCompare(b[1])), test: (b, v) => alive(b) && b.at.includes(v) },
  { key: 'testimony', name: 'Testimony', options: () => TESTIMONY, test: testimony },
  { key: 'coalition', name: 'Coalition', many: true, options: () => camps().map(c => [c.slug || c.id, c.public_name || c.name]), test: inCamp },
  { key: 'risk', name: 'At risk', rare: true, options: () => [['1', 'At risk'], ['late', 'Its testimony is late'], ['filing', 'Not filed, the Capitol closes soon'], ['ask', 'Nobody has asked, last day'], ['nolead', 'Nobody leads it, a week left']], test: (b, v) => { const r = risk().get(b); return !!r && (v === '1' || r.why === v); } },
  { key: 'by', name: 'Stops without a hearing', rare: true, many: true, options: () => M.gates().map(g => [g.id, M.date(g.t)]), test: (b, v) => stands(b) === 'needs' && b.gate?.id === v },
  { key: 'chamber', name: 'Chamber now', rare: true, options: () => [['House', 'House'], ['Senate', 'Senate']], test: (b, v) => b.chamber === v },
  { key: 'priority', name: 'Priority', rare: true, options: () => [['top', 'Top: we feel strongly'], ['other', 'All others']], test: (b, v) => (Math.abs(b.position) === 2) === (v === 'top') },
  { key: 'sponsor', name: 'Introduced by', none: 'Anyone', rare: true, many: true, options: () => introducers(), words: v => M.legislator(v)?.name || v, test: (b, v) => b.from.map(String).includes(v) },
  { key: 'only', name: 'Only', rare: true, many: true, options: () => [['changed', 'With changes'], ['carried', `Carried over from ${M.state().year - 1}`]], test: (b, v) => v === 'changed' ? !!b.raw.current_version : !!carryWords(b.raw) },
  // Left out until asked for. A stage or a position that names them asks for them too.
  { key: 'also', name: 'Also show', add: true, many: true, options: () => [['watch', 'Bills we monitor'], ['stopped', 'Stopped bills, and law'], ['last', 'Bills of earlier sessions'], ['muted', 'Bills you muted']],
    test: (b, v, q) => v === 'watch' ? alive(b) && b.position === 'm' && !/monitor/.test(q.side || '') : v === 'stopped' ? dead(b) && !/stopped|law/.test(q.stage || '') : v === 'last' ? b.year !== M.state().year : q.who === 'me' && !!S.mutes?.has(b.id) },
];

// ---------- the groups: what must happen first ----------
const GROUPS = [
  { key: 'risk', name: 'At risk', test: b => risk().has(b) },
  { key: 'letter', name: 'Testimony to finish', test: b => !!letter(b) },
  { key: 'ask', name: 'Ask for a hearing', test: b => stands(b) === 'needs' && !b.ask },
  { key: 'asked', name: 'Asked, waiting for the chair', test: b => stands(b) === 'needs' },
  { key: 'set', name: 'Have a hearing', test: b => stands(b) === 'set' },
  { key: 'watch', name: 'We monitor these', test: b => alive(b) && b.position === 'm' }, { key: 'dead', name: 'Stopped, or law', test: dead }, { key: 'rest', name: 'Nothing to do now', test: () => true }];
const byLead = () => [{ key: '', name: 'No lead', test: b => !b.leads.length }, ...[M.me(), ...M.people().filter(p => p !== M.me())].map(p => ({ key: p, name: p === M.me() ? 'You' : p, test: b => b.leads.includes(p) }))];
const byIssue = () => [...M.issueNames().map(n => ({ key: n, name: n, test: b => b.issues[0]?.name === n })), { key: '', name: 'No issue yet', test: () => true }];

// ---------- the title: whose, how many, what they have in common ----------
const THAT = { need: ['needs a hearing', 'need a hearing'], have: ['has a hearing', 'have a hearing'], week: ['has a hearing within seven days', 'have a hearing within seven days'], none: ['needs nothing now', 'need nothing now'] };
function title(q, n) {
  const issue = q.issue && !q.issue.includes(',') ? M.issueOf(q.issue) : '', what = issue ? `${esc(issue).length > 34 ? '' : `${low(issue)} `}` : '', that = [q.risk && (n === 1 ? 'is at risk' : 'are at risk'), q.hearing && THAT[q.hearing]?.[n === 1 ? 0 : 1]].filter(Boolean).join(' and ');
  return `${q.who === 'me' ? 'Your' : 'Everyone’s'} ${n ? `${n} ` : ''}${what}${n === 1 ? 'bill' : 'bills'}${that ? ` that ${that}` : ''}`;
}
const low = s => /^[A-Z][a-z]/.test(s) && !/^(Hawai|Medic|Native)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
const numKey = b => { const m = /^(\D+)(\d+)/.exec(b.num); return [m[1], +m[2]]; }, soon = b => [nextOf(b).t, numKey(b)];
const lead = b => !b.leads.length ? 'No lead' : M.list(b.leads.map(p => p === M.me() ? 'You' : p).sort((a, c) => (c === 'You') - (a === 'You')));

LIST.define('bills-new', {
  page: 'bills-new', noun: ['bill', 'bills'], rows: () => M.bills(), key: b => b.number, called: b => `${b.name}, ${b.number}`, whose: { me: b => M.yoursBill(b) }, title, order: 'next',
  cols: [
    { key: 'bill', name: 'Bill', phone: 1, cell: (b, phone) => phone ? `<b>${esc(b.name)}</b>, ${nb(esc(b.number))}` : `${esc(b.name)}, <b>${nb(esc(b.number))}</b>`, sort: numKey },
    { key: 'next', name: 'What comes next', width: 268, phone: 2, cell: nextSay, sort: soon },
    { key: 'lead', name: 'Lead', width: 104, phone: 2, cell: (b, phone) => esc(phone ? M.leadSays(b) : lead(b)), sort: b => b.leads.length ? lead(b) : '' },
    { key: 'side', name: 'Position', width: 168, cell: b => esc(M.POSITION[b.position]), sort: b => POS.findIndex(x => x[0] === posOf(b)) },
    { key: 'committee', name: 'Committee', width: 230, extra: true, cell: b => esc(alive(b) ? M.stopName(b.at) : ''), sort: b => alive(b) ? M.stopName(b.at) : '' },
    { key: 'coalition', name: 'Coalition', width: 190, extra: true, cell: b => esc(campsOf(b).join(', ')), sort: b => campsOf(b)[0] },
    { key: 'last', name: 'Last action', width: 120, extra: true, cell: b => b.raw.last_action_date ? esc(M.date(M.toT(`${b.raw.last_action_date}T12:00:00-10:00`))) : '', sort: b => b.raw.last_action_date ? -Date.parse(b.raw.last_action_date) : null },
  ],
  groupings: [['', 'What must happen first'], ['lead', 'Who leads'], ['issue', 'Issue']],
  groups: q => q.group === 'lead' ? byLead() : q.group === 'issue' ? byIssue() : q.risk || q.hearing || q.by || q.words ? [] : GROUPS,
  chips: [{ say: 'At risk', q: { risk: '1' } }, { say: 'Have a hearing', q: { hearing: 'have' } }, { say: 'Need one', q: { hearing: 'need' } }], filters,
  open: b => ['to', address(b.number)],
  beside: b => `<h2>${esc(b.name)}</h2><p>${nb(`<b>${esc(b.number)}</b>`)}, ${esc(up(M.place(b)))}${b.raw.current_version ? '. With changes' : ''}</p>${b.about && b.about !== b.name ? `<p>${esc(b.about)}</p>` : ''}<dl><dt>What comes next</dt><dd>${nextSay(b)}</dd>${b.gate && stands(b) === 'needs' ? `<dt>Stops without a hearing</dt><dd>${esc(M.date(b.gate.t))}</dd>` : ''}<dt>Lead</dt><dd>${esc(lead(b))}</dd><dt>Position</dt><dd>${esc(M.POSITION[b.position])}</dd>${campsOf(b).length ? `<dt>Coalition</dt><dd>${esc(campsOf(b).join(', '))}</dd>` : ''}</dl>`,
  pick: [{ say: 'Follow', press: ['bills-new-follow'] }],
  none: q => q.risk ? ['Nothing here is at risk today.', 'See the bills that need a hearing', ['to', `#bills-new?who=${q.who || 'all'}&hearing=need`]] : Object.keys(q).some(k => !/^(who|sort|group|cols|open)$/.test(k)) ? ['No bill is like that.', 'Take the filters off', ['li-clear']]
    : q.who === 'me' ? ['No bill of yours is moving right now.', 'See everyone’s', ['to', '#bills-new?who=all']] : ['None of our bills is moving right now.', 'Show the stopped ones', ['to', '#bills-new?who=all&also=stopped']],
  sheet: [['Bill', b => b.number], ['Name', b => b.name], ['What comes next', b => { const x = nextOf(b); return `${x.say}${x.at ? ` ${x.at}` : ''}`; }], ['Lead', b => b.leads.join(', ')], ['Position', b => M.POSITION[b.position]], ['Committee', b => alive(b) ? M.stopName(b.at) : ''], ['Coalitions', b => campsOf(b).join(', ')], ['Last action', b => b.raw.last_action || ''], ['Last action date', b => b.raw.last_action_date || '']],
});
// Picking is shown with Follow, the one thing that is only one's own. The others (a lead, our position, asked the chair, a coalition) belong to picked.js.
APP.verbs['bills-new-follow'] = () => { const l = LIST.picked('bills-new').filter(n => { const b = M.bill(n); return b && !M.isLead(b) && !M.follows(b); }); if (!l.length) return APP.tell('You lead or follow all of them already'); return APP.change(() => U.many(`Following ${l.length} ${l.length === 1 ? 'bill' : 'bills'}`, l, n => A.follow(n, true)), { stay: true }); };
APP.saves?.('bills-new-follow');
APP.page('bills-new', { of: 'bills', name: () => 'Bills', draw: el => LIST.draw(el, 'bills-new'), scroller: () => LIST.scroller('bills-new') });
