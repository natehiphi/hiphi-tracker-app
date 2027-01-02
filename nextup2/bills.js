// Next Up 2: Bills (R-451, SHAPE.md "List"): which bills are there, what comes next on each, and who has it. The list itself, its filter and picking several are list.js and filter.js, the numbers
// count.js; here stands what a list of bills is: its columns, groups, quick choices, filters, title, and what stands beside a row.
import { S } from '../staff6/data.js';
import { carryWords } from '../staff6/model.js';
import * as M from './m.js';
import * as C from './count.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as L from './links.js';
import { LIST } from './list.js';
import * as W from './whose.js';
import { ymd } from './time.js';
import { finds, split, starts } from './everyday.js';

const { esc } = K, nb = s => `<span class="nb">${s}</span>`;
const alive = b => b.stage !== 'stopped' && b.stage !== 'law', dead = b => !alive(b), risk = LIST.per(() => new Map(C.atRisk().map(r => [r.b, r]))), work = LIST.per(() => { const m = new Map(); M.state().jobs.forEach(j => { if (!j.done && !j.soon && j.ids.length && !/^(no|assign)$/.test(j.kind)) (m.get(j.bill) || m.set(j.bill, []).get(j.bill)).push(j); }); m.forEach(l => l.sort((x, y) => M.due(x).t - M.due(y).t)); return m; });
const LETTER = /^(write|fix|approve|second|file|late|check)$/, letter = b => (work().get(b.number) || []).find(j => LETTER.test(j.kind)), choose = b => b.position == null ? (work().get(b.number) || []).find(j => j.kind === 'position') : null, first = b => M.hearingsOf(b.number)[0];

// ---------- what comes next, in a few words, and when: the one thing the list is sorted by ----------
const DO = { write: 'Write testimony', fix: 'Fix testimony', approve: 'Approve testimony', second: 'Approve testimony', file: 'File testimony', late: 'File testimony', check: 'Did it go in?' };
// A second approval that others give names them: "Jaylen or Jess approve by" says who and what, where "Second approval by" read as a name (round 1).
// And testimony that is with somebody who does not lead the bill names them, or one would chase the lead (round 2): "Patti fixes testimony by 9:30 AM".
const DOES = { write: 'writes', fix: 'fixes', file: 'files', late: 'files', approve: 'approves' }, notLead = j => !M.has(j) && j.ids.length === 1 && !j.b.leads.includes(M.nameOfId(j.ids[0]));
const names = j => j.kind === 'second' && !M.has(j) && j.ids.length < 3 ? `${M.list(j.ids.map(M.nameOfId), 'or')} ${j.ids.length === 1 ? 'approves' : 'approve'}` : DOES[j.kind] && notLead(j) ? `${M.nameOfId(j.ids[0])} ${DOES[j.kind]} testimony` : DO[j.kind];
const on = (t, hour) => M.dayOf(t) <= 0 ? M.time(t) : hour ? `${M.date(t)}, ${M.time(t)}` : M.date(t);      // today it is the hour that counts, later the day
const next = LIST.per(() => new Map()), nextOf = b => next().get(b) || (next().set(b, nextIs(b)), next().get(b));
function nextIs(b) {
  if (b.stage === 'law') return { t: 9e7, say: 'It is law' }; if (b.stage === 'stopped') return { t: 9e8, say: 'Stopped' };
  const j = letter(b), h = first(b), r = risk().get(b);
  if (r?.why === 'late') return { t: r.until, say: M.isPast(r.job) ? 'Late, accepted until' : `${names(r.job)} by`, at: on(r.until) };
  if (j) return j.kind === 'check' ? { t: j.start, say: DO.check } : { t: M.due(j).t, say: `${names(j)} by`, at: on(M.due(j).t) };
  const c = h && choose(b); if (c) return { t: M.due(c).t, say: 'Choose our position by', at: on(M.due(c).t) };      // before the hearing, as on the first page: the row said only when it is heard
  if (h) return { t: h.at, say: 'Hearing', at: on(h.at, true) }; if (b.position === 'm') return { t: 8e7, say: 'We monitor it' };
  const a = M.askDay(b.number), stops = b.gate ? b.gate.t : 7e7;
  if (b.promised || b.refused || b.asked) return { t: stops, say: `${b.promised ? 'Promised' : M.askSays(b).replace(', no answer yet', '')}, stops`, at: b.gate && M.date(stops) };
  if (M.stands(b) === 'open') return { t: a ?? stops, say: 'Choose our position' };
  if (M.stands(b) === 'needs') return a == null ? { t: stops, say: 'Stops', at: M.date(stops) } : { t: a, say: 'Ask by', at: M.date(a) };
  if (M.stands(b) === 'heard') return { t: a ?? stops, say: 'Ask for a vote by', at: M.date(a ?? stops) };
  return { t: 6e7, say: M.stillSays(b) || (b.stage === 'floor' || M.stands(b) === 'floor' ? `Full ${b.chamber} votes next` : M.place(b)) };
}
// A list of the bills that have a hearing says when it is, and what is to be done for it stands under that (round 1: the column said the day the testimony was due).
const hearSay = b => { const h = first(b), x = nextOf(b); return h && /^(have|week)$/.test(LIST.q('bills').hearing || '') ? `Hearing <b>${nb(esc(on(h.at, true)))}</b>${x.say === 'Hearing' ? '' : `<small class="li-under">${esc(x.say)}${x.at ? ` ${nb(esc(x.at))}` : ''}</small>`}` : ''; };
const nextSay = b => { const x = nextOf(b); return hearSay(b) || `${esc(x.say)}${x.at ? ` <b>${nb(esc(x.at))}</b>` : ''}`; };

// ---------- the filters ----------
// The keys are part of the address (CONTRACT.md): a link somebody has kept goes on working, so a key is never given another meaning.
const stands = b => M.stands(b), POS = [['strongly_support', 'Strongly support'], ['support', 'Support'], ['support_amend', 'Support with changes'], ['oppose', 'Oppose'], ['strongly_oppose', 'Strongly oppose'], ['neutral', 'Neutral'], ['monitor', 'Monitor'], ['none', 'No position yet']];
const posOf = b => ({ 2: 'strongly_support', 1.5: 'support_amend', 1: 'support', 0: 'neutral', '-1': 'oppose', '-2': 'strongly_oppose', m: 'monitor' })[b.position] || 'none', slugOf = i => i.slug || M.slug(i.name);
// The steps between the Capitol's deadlines, as Staff v6 has them under Exact stage: the value is the Capitol's own (bills.stage), so its links and saved lists work here too.
const STEPS = [['introduced', 'Just introduced'], ...['first', 'second'].flatMap(c => [[`${c}_triple`, 'the first of its three committees'], [`${c}_lateral`, ''], [`${c}_decking`, 'its last committee'], [`${c}_floor`, 0]].map(([k, w]) => [k, `${c === 'first' ? 'First' : 'Second'} chamber: ${w === 0 ? 'the full vote is next' : w ? `must clear ${w}` : 'must reach its last committee'}`]))], isStep = v => STEPS.some(x => x[0] === v);
const STAGE = [['first', 'In its first chamber'], ['second', 'In its second chamber'], ['floor', 'Waiting for a full vote'], ['final', 'At the conference step'], ['governor', 'With the Governor'], ['law', 'It is law'], ['stopped', 'Stopped'], ...STEPS], stageOf = b => b.stage === 'second' ? (stands(b) === 'floor' ? 'floor' : b.chamber === b.own ? 'first' : 'second') : b.stage;
const { camps, campName, campSlug } = L, campOf = v => camps().find(c => c.slug === v || c.id === v), inCamp = (b, v) => (S.billCampaigns?.[b.id] || []).includes(campOf(v)?.id), campsOf = b => (S.billCampaigns?.[b.id] || []).map(id => campName(camps().find(c => c.id === id))).filter(Boolean);
const TESTIMONY = [['write', 'To write or fix'], ['approve', 'Waits for approval'], ['file', 'To file'], ['late', 'Late'], ['in', 'Filed at least once'], ['no', 'None yet']];
const testimony = (b, v) => { const j = letter(b); return v === 'late' ? risk().get(b)?.why === 'late' : v === 'in' ? b.past.length > 0 : v === 'no' ? !j && !b.past.length : !!j && (v === 'write' ? /^(write|fix)$/ : v === 'approve' ? /^(approve|second)$/ : /^(file|late|check)$/).test(j.kind); };
const introducers = LIST.per(() => { const m = new Map(); LIST.base(LIST.def('bills')).forEach(b => b.from.forEach(id => m.set(String(id), 1))); return [...m.keys()].map(id => [id, M.legislator(id)?.name]).filter(x => x[1]).sort((a, b) => a[1].localeCompare(b[1])); });
// Every committee a bill was sent to: the ones behind it, the one it is in, and the ones still to come. "CPH/WAM" is two.
const ever = new WeakMap(), sentTo = b => { let l = ever.get(b.raw); if (!l) ever.set(b.raw, l = [...new Set([...(b.raw.referrals || []), b.raw.committee || ''].flatMap(c => String(c).split(/[/,\s]+/)).filter(Boolean).concat(b.at))]); return l; };
const muted = b => !!S.mutes?.has(b.id), owned = b => alive(b) && !M.yoursBill(b) && b.issues.some(i => i.owner_id === M.meId());      // owned: on an issue of yours, and with somebody else (round 2: whoever owns the issue did not see its living bill)
const filters = [
  { key: 'words', name: 'Words', words: true, test: (b, v) => finds(b, v) },      // the same words in the same places as Find, so that both find the same bills
  { key: 'issue', name: 'Issue', many: true, words: v => M.issueOf(v) || v, options: () => (S.issues || []).filter(i => !i.archived_at).map(i => [slugOf(i), i.name]).sort((a, b) => a[1].localeCompare(b[1])), test: (b, v) => b.issues.some(i => slugOf(i) === v) },
  { key: 'subject', name: 'Subject', many: true, options: () => M.subjects().map(c => [c.key, c.name]), test: M.inSubject },
  { key: 'hearing', name: 'Hearing', options: () => [['need', 'Need one'], ['noask', 'Need one, not asked for yet'], ['have', 'Have one'], ['week', 'Have one within seven days'], ['none', 'Need none now']], test: (b, v) => v === 'need' ? stands(b) === 'needs' : v === 'noask' ? C.noAsk([b]).length > 0 : v === 'have' ? stands(b) === 'set' : v === 'week' ? !!first(b) && M.dayOf(first(b).at) < 7 : !/^(needs|set)$/.test(stands(b)) },
  { key: 'by', name: 'Stops without a hearing', many: true, options: () => M.gates().map(g => [g.id, M.date(g.t)]), test: (b, v) => stands(b) === 'needs' && b.gate?.id === v },
  { key: 'lead', name: 'Lead', none: 'Anyone', many: true, top: 'nobody', options: () => [['nobody', 'No lead'], ...M.people().map(p => [M.personOf(p)?.initials || p, p === M.me() ? 'You' : p])], test: (b, v) => v === 'nobody' ? !b.leads.length : b.leads.some(p => (M.personOf(p)?.initials || p) === v) },
  { key: 'side', name: 'Position', many: true, options: () => POS, test: (b, v) => posOf(b) === v },
  { key: 'stage', name: 'Stage', many: true, options: () => STAGE, test: (b, v) => isStep(v) ? alive(b) && b.raw.stage === v : stageOf(b) === v },
  { key: 'committee', name: 'Committee now', many: true, words: v => M.stopName([v]) || v, options: () => [...new Set(M.bills().filter(alive).flatMap(b => b.at))].map(c => [c, M.stopName([c])]).sort((a, b) => a[1].localeCompare(b[1])), test: (b, v) => alive(b) && b.at.includes(v) },
  { key: 'sent', name: 'Committee, ever', rare: true, many: true, words: v => M.stopName([v]) || v, options: () => [...new Set(M.bills().flatMap(sentTo))].map(c => [c, M.stopName([c])]).sort((a, b) => a[1].localeCompare(b[1])), test: (b, v) => sentTo(b).includes(v) },
  { key: 'testimony', name: 'Testimony', options: () => TESTIMONY, test: testimony },
  { key: 'coalition', name: 'Coalition', many: true, options: () => camps().map(c => [campSlug(c), campName(c)]), test: inCamp },
  { key: 'risk', name: 'At risk', rare: true, options: () => [['1', 'At risk'], ['late', 'Its testimony is late'], ['filing', 'Not filed, its deadline is near'], ['ask', 'Nobody has asked, last day'], ['nolead', 'Nobody leads it, a week left']], test: (b, v) => { const r = risk().get(b); return !!r && (v === '1' || r.why === v); } },
  { key: 'chamber', name: 'Chamber now', rare: true, options: () => [['House', 'House'], ['Senate', 'Senate']], test: (b, v) => b.chamber === v },
  { key: 'priority', name: 'Priority', rare: true, options: () => [['top', 'Top: we feel strongly'], ['other', 'All others']], test: (b, v) => (Math.abs(b.position) === 2) === (v === 'top') },
  { key: 'sponsor', name: 'Introduced by', none: 'Anyone', rare: true, many: true, options: () => introducers(), words: v => M.legislator(v)?.name || v, test: (b, v) => b.from.map(String).includes(v) },
  { key: 'only', name: 'Only', rare: true, many: true, apart: true, options: () => [['changed', 'With changes'], ['muted', 'Muted by you'], ['owned', 'On your issues, led by others'], ['carried', `Carried over from ${M.state().year - 1}`]], test: (b, v) => v === 'muted' ? muted(b) : v === 'owned' ? owned(b) : v === 'changed' ? !!b.raw.current_version : !!carryWords(b.raw) },
  // Left out until asked for. A stage or a position that names them asks for them too.
  // Bills somebody muted are looked for by themselves, under Only (round 1: "+2" here showed one of the two, and neither was marked). The old address still works.
  { key: 'also', name: 'Also show', add: true, many: true, options: () => [['watch', 'Bills we monitor'], ['stopped', 'Stopped bills, and law'], ['last', 'Bills of earlier sessions'], ['muted', 'Bills you muted', 'old']],
    test: (b, v, q) => /muted/.test(q.only || '') && muted(b) ? false : v === 'watch' ? alive(b) && b.position === 'm' && !/monitor/.test(q.side || '') : v === 'stopped' ? dead(b) && !/stopped|law/.test(q.stage || '') : v === 'last' ? b.year !== M.state().year : /^(me|coalitions)$/.test(q.who) && muted(b) },
];

// The coalitions this person helps (advocates.prefs.coalitions: 'all', or a list of ids). Somebody who leads nothing lands on their bills.
const helped = LIST.per(() => { const c = S.me?.prefs?.coalitions; return new Set(camps().filter(x => c === 'all' || Array.isArray(c) && c.includes(x.id)).map(x => x.id)); });
const helps = b => (S.billCampaigns?.[b.id] || []).some(id => helped().has(id));

// ---------- the groups: what must happen first ----------
const GROUPS = [
  { key: 'risk', name: 'At risk', test: b => risk().has(b) },
  { key: 'letter', name: 'Testimony to finish', test: b => !!letter(b) },
  { key: 'open', name: 'Choose our position', test: b => stands(b) === 'open' || /^(new|set)$/.test(stands(b)) && b.position == null },      // also before it has a committee: on the opening day these stood under "Nothing to do now" (round 1)
  { key: 'ask', name: 'Ask for a hearing', test: b => stands(b) === 'needs' && !b.ask },
  { key: 'asked', name: 'Asked, waiting for the chair', test: b => stands(b) === 'needs' },
  { key: 'set', name: 'Hearing set, nothing to do yet', test: b => stands(b) === 'set' }, { key: 'new', name: 'Not with a committee yet', test: b => stands(b) === 'new' },
  { key: 'watch', name: 'We monitor these', test: b => alive(b) && b.position === 'm' }, { key: 'dead', name: 'Stopped, or law', test: dead }, { key: 'rest', name: 'Nothing to do now', test: () => true }];
const riskLetters = q => C.atRisk().some(r => letter(r.b) && (q.who !== 'me' || M.yoursBill(r.b)));
const byLead = () => [{ key: '', name: 'No lead', test: b => !b.leads.length }, ...[M.me(), ...M.people().filter(p => p !== M.me())].map(p => ({ key: p, name: p === M.me() ? 'You' : p, test: b => b.leads.includes(p) }))];
// What the old page of deadlines said: which bills still have to get a hearing, by the day they stop without one; and which have one and must still pass by then (round 2: those stood together without a day).
const gatesOf = l => [...new Map(l.filter(b => b.gate && b.gate.t < Infinity).map(b => [b.gate.id, b.gate])).values()], dayOf1 = g => g.name ? `${M.date(g.t)} (${g.name})` : '';
const byGate = () => { const need = C.byGate(C.need()).map(x => x.gate), set = gatesOf(C.have(C.ours())), key = b => b.gate?.id || ''; return [...[...need.map(g => ({ key: g.id, t: g.t ?? 9e9, name: g.name ? `Must have a hearing by ${dayOf1(g)}` : 'Needs a hearing', test: b => stands(b) === 'needs' && key(b) === g.id })), ...set.map(g => ({ key: `set:${g.id}`, t: g.t + .01, name: `Have a hearing, must pass by ${dayOf1(g)}`, test: b => stands(b) === 'set' && key(b) === g.id }))].sort((a, b) => a.t - b.t), { ...GROUPS.find(g => g.key === 'set'), name: 'Have a hearing' }, GROUPS.find(g => g.key === 'watch'), GROUPS.find(g => g.key === 'dead'), GROUPS.find(g => g.key === 'rest')]; };
// A bill with two issues stands under both. The name of an issue opens its page.
const byIssue = () => [...M.issueNames().map(n => ({ key: n, name: n, shared: true, press: ['to', L.write({ v: 'issue', a: slugOf(M.issueRow(n) || { name: n }) })], test: b => b.issues.some(i => i.name === n) })), { key: '', name: 'No issue yet', test: () => true }];
// Whom to ask: one block for each committee with its chair, the one with the earliest last day first. A bill that two committees hear together stands under both names at once.
const byCommittee = q => { const m = new Map(); LIST.base(LIST.def('bills')).filter(b => alive(b) && b.at.length).forEach(b => { const k = b.at.join('/'), x = m.get(k) || m.set(k, { at: b.at, t: 9e9, b }).get(k); if (stands(b) === 'needs') x.t = Math.min(x.t, nextOf(b).t); });
  return [...m].sort((a, b) => a[1].t - b[1].t || M.stopName(a[1].at).localeCompare(M.stopName(b[1].at))).map(([k, x]) => ({ key: k, name: `${M.stopName(x.at)}${chairsSay(x.b)}`, press: x.at.length === 1 ? ['to', L.write({ v: 'committee', a: x.at[0] })] : null, test: b => alive(b) && b.at.join('/') === k })).concat({ key: '', name: 'Not in a committee now', test: () => true }); };
const chairsSay = b => { const l = M.chairsOf(b).map(id => M.legislator(id)?.name).filter(Boolean); return l.length ? `, ${M.list(l)}` : ''; };

// ---------- the title: whose, how many, what they have in common ----------
const THAT = { need: ['needs a hearing', 'need a hearing'], have: ['has a hearing', 'have a hearing'], week: ['has a hearing within seven days', 'have a hearing within seven days'], none: ['needs no hearing now', 'need no hearing now'], noask: ['needs a hearing nobody has asked for yet', 'need a hearing nobody has asked for yet'] };
function title(q, n) {
  const one = v => v && !v.includes(',') ? v : '', topic = one(q.issue) ? M.issueOf(q.issue) : one(q.subject) ? M.subjects().find(c => c.key === q.subject)?.name : '', what = topic && topic.length <= 34 ? `${low(topic)} ` : '';
  const by = q.by && q.by.split(',').map(id => M.gates().find(g => g.id === id)?.t).filter(Boolean).sort((a, b) => b - a)[0], hearing = by ? `${n === 1 ? 'needs' : 'need'} a hearing by ${M.date(by)}` : THAT[q.hearing]?.[n === 1 ? 0 : 1];
  const led = q.who === 'all' || !q.who ? one(q.lead) : '', lead = led && M.people().find(p => (M.personOf(p)?.initials || p) === led);
  const that = [q.risk && (n === 1 ? 'is at risk' : 'are at risk'), led === 'nobody' && (n === 1 ? 'has no lead' : 'have no lead'), lead === M.me() && 'you lead', q.words && `${n === 1 ? 'has' : 'have'} “${q.words.trim()}” in ${n === 1 ? 'it' : 'them'}`, hearing].filter(Boolean).join(' and ');
  return `${q.who === 'me' ? 'Your' : q.who === 'coalitions' ? 'Your coalitions’' : lead && lead !== M.me() ? `${lead}’s` : 'Everyone’s'} ${n ? `${n} ` : ''}${what}${n === 1 ? 'bill' : 'bills'}${that ? ` that ${that}` : ''}`;
}
const low = s => /^[A-Z][a-z]/.test(s) && !/^(Hawai|Medic|Native)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
const numKey = b => { const m = /^(\D+)(\d+)/.exec(b.num); return [m[1], +m[2]]; }, soon = b => [nextOf(b).t, numKey(b)];
// Nothing in the list, and why: a filter, nothing of one's own, or a session that is over or has not begun. One sentence and one way on.
const none = q => {
  const year = M.state().year, everyone = q.who === 'all' ? '' : 'See everyone’s';
  if (q.risk) return ['Nothing here is at risk today.', 'See the bills that need a hearing', ['to', `#bills?who=${q.who || 'all'}&hearing=need`]];
  const team = everyone && Object.keys(q).some(k => !/^(who|sort|group|cols|open)$/.test(k)) ? LIST.rows('bills', { ...q, who: 'all' }).length : 0;
  if (team) return [`${q.who === 'me' ? 'No bill of yours' : 'No bill of your coalitions'} ${q.words ? `has “${q.words}” in it` : 'is like that'}.`, team === 1 ? 'See the one of everyone’s' : `See the ${team} of everyone’s`, ['li-who', 'all']];
  if (q.words) return [`No bill of ours has “${q.words}” in it.`, 'Look everywhere for it', ['to', `#find?q=${encodeURIComponent(q.words)}`]];
  if (Object.keys(q).some(k => !/^(who|sort|group|cols|open)$/.test(k))) return ['No bill is like that.', 'Take the filters off', ['li-clear']];
  if (q.who === 'me' && !W.any()) return W.nothing('bills');
  if (C.ours().length && everyone) return [`No bill of your${q.who === 'me' ? 's' : ' coalitions'} is moving right now.`, everyone, ['li-who', 'all']];
  if (M.ended()) return [`${M.overSays()}. No bill is waiting on anybody.`, 'Show the ones that stopped, or are law', ['to', '#bills?who=all&also=stopped']];
  if (!M.bills().some(b => b.year === year)) return [`No ${year} bill is on our list yet.${APP.toSort ? ` ${APP.toSort} new ${APP.toSort === 1 ? 'one waits' : 'ones wait'} to be sorted.` : ''}`, ...(APP.toSort ? ['Sort the new ones', ['go', 'bills/new']] : ['See our issues', ['go', 'bills/issues']])];
  return ['None of our bills is moving right now.', 'Show the ones that stopped, or are law', ['to', '#bills?who=all&also=stopped']];
};
// What the list leaves out, at its foot: the bills we only monitor, and the ones that stopped. The numbers go by the filters that are on.
const REST = [['watch', (n, on) => `${on ? 'Hide the' : 'Show'} ${n} we only monitor`], ['stopped', (n, on) => `${on ? 'Hide the' : 'Show'} ${n} that stopped, or ${n === 1 ? 'is' : 'are'} law`]];
const foot = q => {
  const on = String(q.also || '').split(',').filter(Boolean), n = LIST.rows('bills', q).length; if (!n) return '';
  // A word that names one of our subjects: Find answers with the subject, so the way to it stands here, with its own number.
  const w = q.words ? split(q.words) : [], s = w.length && !q.subject && M.subjects().find(c => w.every(x => starts(M.plain(c.name), x))), to = s && { ...q, words: '', subject: s.key }, m = s ? LIST.rows('bills', to).length : 0;
  const about = m ? `<button type="button" class="li-rest" ${K.does('to', `#bills?${new URLSearchParams(Object.entries(to).filter(([k, v]) => v && k !== 'open'))}`)}>See the ${m} about ${esc(low(s.name))}<i class="fi-chev"></i></button>` : '';
  const other = k => LIST.rows('bills', { ...q, also: (on.includes(k) ? on.filter(x => x !== k) : [...on, k]).join(',') }).length;
  const go = (only, who, say) => { const m = LIST.rows('bills', { who, only }).length; return m ? `<button type="button" class="li-rest" ${K.does('to', `#bills?who=${who}&only=${only}`)}>${say(m)}<i class="fi-chev"></i></button>` : ''; };
  const hid = q.who === 'me' && !Object.keys(q).some(k => !/^(who|sort|group|cols|open|also)$/.test(k)) ? go('owned', 'all', m => `See ${m} on your issues that somebody else leads`) + go('muted', 'me', m => `See ${m} you muted`) : '';
  return about + hid + REST.map(([k, say]) => [k, say, on.includes(k), Math.abs(other(k) - n)]).filter(x => x[3] > 0).map(([k, say, is, more]) => `<button type="button" class="li-rest" ${K.does('fi-set', 'also', k)}>${say(more, is)}${is ? '' : '<i class="fi-chev"></i>'}</button>`).join('');
};
const talk = LIST.per(() => new Set(M.unread().map(t => t.bill)));      // bills with a message this person has not read
const touched = b => S.pulse?.[b.id]?.last_team_touch || null;
const lead = b => !b.leads.length ? 'No lead' : M.list(b.leads.map(p => p === M.me() ? 'You' : p).sort((a, c) => (c === 'You') - (a === 'You')));

// ---------- lists saved in the app before (advocates.prefs.views, staff6/filters.js) ----------
// Only read, never written: that app goes on using them. One is offered when everything it asks for can be asked here, so that a name never opens another list than it did.
const V6 = { stands: { a: ['hearing', 'need'], b: ['hearing', 'have'], dead: ['stage', 'stopped'] }, stageF: { conference: 'final', governor: 'governor', enacted: 'law', dead: 'stopped' } };
function fromV6(f) {
  const q = { who: { all: 'all', coal: 'coalitions' }[f.scope] || 'me' }; let whole = true; const put = (k, l) => { if (l.some(x => !x) || q[k]) whole = false; else if (l.length) q[k] = l.join(','); }, list = k => Array.isArray(f[k]) ? f[k] : [];
  put('side', list('poss').map(p => POS.some(x => x[0] === p) && p)); put('coalition', list('camps').map(id => camps().find(c => c.id === id)).map(c => c && (c.slug || c.id))); put('lead', list('owners').map(id => id === 'none' ? 'nobody' : S.advocates.find(a => a.id === id && a.is_active !== false)?.initials));
  put('issue', list('issues').map(id => (S.issues || []).find(i => i.id === id && !i.archived_at)).map(i => i && slugOf(i))); put('sent', list('cmtes')); put('sponsor', list('spons').map(String));
  if (f.stageF) put('stage', [V6.stageF[f.stageF] || isStep(f.stageF) && f.stageF]); list('stands').forEach(x => V6.stands[x] ? put(V6.stands[x][0], [V6.stands[x][1]]) : (whole = false)); if (f.hearF) put('hearing', ['week']); if (f.riskF) q.risk = '1'; if (f.carryF) q.only = 'carried';
  if (f.due) put('by', [M.gates().find(g => ymd(g.t) === f.due)?.id]); if (list('pris').length || list('lsts').length || f.tripleF) whole = false;
  return whole && Object.keys(q).length > 1 ? q : null;
}
const earlier = () => (S.me?.prefs?.views || []).map(v => ({ id: v.id, name: v.name, q: fromV6(v.f || {}) })).filter(v => v.q);

LIST.define('bills', {
  noun: ['bill', 'bills'], rows: () => M.bills(), key: b => b.number, called: b => `${b.name}, ${b.number}`, whose: { me: b => M.yoursBill(b), coalitions: helps }, offers: w => w !== 'coalitions' || helped().size > 0 && helped().size < camps().length,      // whoever helps all of them has that list already: Everyone
   title, order: 'next',
  cols: [
    { key: 'bill', name: 'Bill', phone: 1, cell: b => `<b>${esc(b.name)}</b>, ${nb(esc(b.number))}${muted(b) ? '<small class="li-said">Muted</small>' : ''}${talk().has(b.number) ? '<i class="li-new"></i><span class="sr">, new message</span>' : ''}`, sort: numKey },
    { key: 'next', name: 'What comes next', width: 306, phone: 2, cell: nextSay, sort: b => hearSay(b) ? [first(b).at, numKey(b)] : soon(b) },
    { key: 'lead', name: 'Lead', width: 104, phone: 2, cell: (b, phone) => esc(phone ? M.leadSays(b) : lead(b)), sort: b => b.leads.length ? lead(b) : '' },
    { key: 'side', name: 'Position', width: 168, cell: b => esc(M.POSITION[b.position]), sort: b => POS.findIndex(x => x[0] === posOf(b)) },
    { key: 'priority', name: 'Priority', width: 110, extra: true, cell: b => Math.abs(b.position) === 2 ? 'Top' : '', sort: b => Math.abs(b.position) === 2 ? 0 : 1 },
    { key: 'short', name: 'Short name', width: 230, extra: true, cell: b => esc(b.raw.nickname || 'None yet'), sort: b => b.raw.nickname || null },
    { key: 'committee', name: 'Committee', width: 230, extra: true, cell: b => esc(alive(b) ? M.stopName(b.at) : ''), sort: b => alive(b) ? M.stopName(b.at) : '' },
    { key: 'title', name: 'The Capitol’s title', width: 320, extra: true, cell: b => esc(b.raw.title || ''), sort: b => b.raw.title || null },
    { key: 'coalition', name: 'Coalition', width: 190, extra: true, cell: b => esc(campsOf(b).join(', ')), sort: b => campsOf(b)[0] },
    { key: 'last', name: 'Last action', width: 120, extra: true, cell: b => b.raw.last_action_date ? esc(M.date(M.toT(`${b.raw.last_action_date}T12:00:00-10:00`))) : '', sort: b => b.raw.last_action_date ? -Date.parse(b.raw.last_action_date) : null },
    { key: 'touch', name: 'We last did something', width: 190, extra: true, cell: b => { const t = touched(b); return t ? esc(M.date(M.toT(t))) : 'Nothing yet'; }, sort: b => touched(b) ? -Date.parse(touched(b)) : null },
  ],
  groupings: [['', 'What must happen first'], ['by', 'The day it stops'], ['lead', 'Who leads'], ['issue', 'Issue'], ['committee', 'Committee and chair']],
  groups: q => q.group === 'by' ? byGate() : q.group === 'lead' ? byLead() : q.group === 'issue' ? byIssue() : q.group === 'committee' ? byCommittee(q) : q.risk || q.hearing || q.by || q.words ? [] : riskLetters(q) ? GROUPS.map(g => g.key === 'letter' ? { ...g, name: 'Other testimony to finish' } : g) : GROUPS,
  chips: [{ say: 'At risk', q: { risk: '1' } }, { say: 'Have a hearing', q: { hearing: 'have' } }, { say: 'Need one', q: { hearing: 'need' } }], filters,
  open: b => ['to', L.write({ v: 'bill', a: b.number })],
  beside: b => K.billBeside(b.number),
  pick: [], earlier,
  none, foot,
  sheet: [['Bill', b => b.number], ['Name', b => b.name], ['What comes next', b => { const x = nextOf(b); return `${x.say}${x.at ? ` ${x.at}` : ''}`; }], ['Lead', b => b.leads.join(', ')], ['Position', b => M.POSITION[b.position]], ['Committee', b => alive(b) ? M.stopName(b.at) : ''], ['Coalitions', b => campsOf(b).join(', ')], ['Last action', b => b.raw.last_action || ''], ['Last action date', b => b.raw.last_action_date || '']],
});
// What the bar does for several bills, and changing a lead or a position in the rows, is picked.js.
APP.page('bills', { of: 'bills', top: 'Bills', name: () => 'Bills', draw: el => LIST.draw(el, 'bills'), scroller: () => LIST.scroller('bills') });
