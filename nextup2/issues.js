// Next Up 2: Issues (R-451), the second word on Bills: which issues there are, what comes next on each, and who owns it. An issue with a bill at risk stands first. The list itself is list.js;
// what comes next on a bill is said as the list of bills says it.
import * as M from './m.js';
import * as A from './act.js';
import * as C from './count.js';
import * as W from './issuework.js';
import { nothing } from './whose.js';
import * as U from './ui.js';
import { suggestIssue } from '../staff6/suggest_issue.js';
import { S } from '../staff6/data.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { LIST } from './list.js';

const { esc, does, line } = K, nb = s => `<span class="nb">${s}</span>`, few = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, alive = b => b.stage !== 'stopped' && b.stage !== 'law';
const risk = LIST.per(() => new Set(C.atRisk().map(r => r.b))), nextCol = () => LIST.def('bills').cols.find(c => c.key === 'next');
// One row: the issue, its bills of this year, the living ones, and the one that comes first with its time. Worked out once for each drawing.
const all = LIST.per(() => { W.restore(); const col = nextCol(), y = M.state().year, on = new Map(); M.bills().forEach(b => { if (b.year === y) b.issues.forEach(i => (on.get(i.id) || on.set(i.id, []).get(i.id)).push(b)); });
  return W.live().map(i => { const bills = on.get(i.id) || [], up = bills.filter(alive), l = up.map(b => ({ b, t: col.sort(b)[0], risk: risk().has(b) })).sort((a, b) => b.risk - a.risk || a.t - b.t); return { i, slug: i.slug || M.slug(i.name), name: i.name, bills, up, first: l[0] || null }; }); });
const is = (r, k) => r.up.some(b => M.stands(b) === k), PEOPLE = () => M.people().map(p => [M.personOf(p)?.initials || p, p === M.me() ? 'You' : p]), initials = i => { const o = W.owner(i); return o ? M.personOf(o)?.initials || o : ''; };
const text = LIST.per(() => new Map()), textOf = r => { const m = text(); if (!m.has(r)) m.set(r, M.slug(`${r.name} ${r.i.description || ''} ${r.bills.map(b => `${b.name} ${b.number} ${b.number.replace(' ', '')} ${b.number.replace(/^\D+/, '')}`).join(' ')}`)); return m.get(r); };
const topicOf = k => (S.categories || []).find(c => c.key === k)?.name || '', inTopic = (r, k) => r.i.category === k || (S.issueCats || []).some(x => x.issue_id === r.i.id && x.category === k);
const nextSay = r => { const x = r.first; if (!x) return r.bills.length ? (r.bills.some(b => b.stage === 'law') ? 'It is law' : 'All its bills stopped') : 'No bill this year'; return `${nb(esc(x.b.number))}: ${nextCol().cell(x.b).replace(/^[A-Z][a-z]+/, w => /^(Senate|House|Governor)$/.test(w) || M.people().includes(w) ? w : w.toLowerCase())}`; };
const stands = r => { const l = r.bills.filter(b => b.stage === 'law').length, n = r.bills.length - r.up.length - l; return [r.up.length ? `${r.up.length} alive` : '', l ? `${l} law` : '', n ? `${n} stopped` : ''].filter(Boolean).join(', ') || 'None'; };      // in the words of the issue's own page
const owner = r => { const o = W.owner(r.i); return o ? o === M.me() ? 'You' : o : 'Nobody'; };

const GROUPS = [{ key: 'risk', name: 'With a bill at risk', test: r => r.up.some(b => risk().has(b)) }, { key: 'set', name: 'Have a hearing', test: r => is(r, 'set') }, { key: 'need', name: 'A bill needs a hearing', test: r => is(r, 'needs') },
  { key: 'rest', name: 'Nothing to do now', test: r => r.up.length > 0 }, { key: 'none', name: 'No bill alive this year', test: () => true }];
const THAT = { need: 'with a bill that needs a hearing', have: 'with a hearing' };
const looseBills = LIST.per(() => C.ours().filter(b => !b.issues.length && alive(b))), loose = () => looseBills();

LIST.define('bills/issues', {
  noun: ['issue', 'issues'], rows: () => all(), key: r => r.slug, called: r => r.name, order: 'next',
  // Yours: you own it, help on it or follow it, or one of its living bills is yours.
  whose: { me: r => W.mine(r.i) || r.up.some(b => M.yoursBill(b)) },
  title: (q, n) => { const topic = q.subject && !q.subject.includes(',') ? topicOf(q.subject) : '', that = [q.risk && 'with a bill at risk', THAT[q.hearing], q.owner === 'nobody' && 'nobody owns'].filter(Boolean).join(' and '); return `${q.who === 'me' ? 'Your' : 'Everyone’s'} ${n ? `${n} ` : ''}${n === 1 ? 'issue' : 'issues'}${topic ? ` on ${topic.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}` : ''}${that ? ` ${that}` : ''}`; },
  cols: [
    { key: 'issue', name: 'Issue', phone: 1, cell: r => `<b>${esc(r.name)}</b>`, sort: r => M.plain(r.name) },
    { key: 'next', name: 'What comes next', width: 384, phone: 2, cell: nextSay, sort: r => [r.first ? r.first.t : r.bills.length ? 9e8 : 9.5e8, M.plain(r.name)] },
    { key: 'bills', name: 'Bills', width: 152, cell: r => esc(stands(r)), sort: r => -r.up.length * 1000 - r.bills.length },
    { key: 'owner', name: 'Owner', width: 104, phone: 2, cell: (r, phone) => esc(phone ? owner(r) === 'You' ? 'You own it' : `${owner(r)} owns it` : owner(r)), sort: r => owner(r) === 'Nobody' ? '' : owner(r) },
    { key: 'position', name: 'Position', width: 190, extra: true, cell: r => esc(W.posSays(r.i)), sort: r => W.posSays(r.i) }, { key: 'topic', name: 'Topic', width: 230, extra: true, cell: r => esc(topicOf(r.i.category)), sort: r => topicOf(r.i.category) },
  ],
  groupings: [['', 'What must happen first'], ['topic', 'Topic'], ['owner', 'Who owns it']],
  groups: q => q.group === 'topic' ? (S.categories || []).map(c => ({ key: c.key, name: c.name, test: r => r.i.category === c.key })).concat({ key: '', name: 'No topic', test: () => true })
    : q.group === 'owner' ? [{ key: '', name: 'Nobody owns these', test: r => !W.owner(r.i) }, ...[M.me(), ...M.people().filter(p => p !== M.me())].map(p => ({ key: p, name: p === M.me() ? 'You' : p, test: r => W.owner(r.i) === p }))] : q.risk || q.words ? [] : C.atRisk().length ? GROUPS.map(g => ({ ...g, name: { set: 'Others with a hearing', need: 'Others that need a hearing' }[g.key] || g.name })) : GROUPS,
  chips: [{ say: 'At risk', q: { risk: '1' } }, { say: 'Have a hearing', q: { hearing: 'have' } }, { say: 'Need one', q: { hearing: 'need' } }],
  filters: [
    { key: 'words', name: 'Words', words: true, test: (r, v) => { const t = textOf(r); return M.slug(v).split('-').filter(Boolean).every(w => t.startsWith(w) || t.includes(`-${w}`)); } },
    { key: 'subject', name: 'Topic', many: true, options: () => (S.categories || []).map(c => [c.key, c.name]), test: inTopic },
    { key: 'hearing', name: 'Hearing', options: () => [['need', 'A bill needs one'], ['have', 'A bill has one']], test: (r, v) => is(r, v === 'need' ? 'needs' : 'set') },
    { key: 'risk', name: 'At risk', options: () => [['1', 'A bill is at risk']], test: r => r.up.some(b => risk().has(b)) },
    { key: 'owner', name: 'Owner', none: 'Anyone', many: true, options: () => [['nobody', 'Nobody'], ...PEOPLE()], test: (r, v) => v === 'nobody' ? !W.owner(r.i) : initials(r.i) === v },
    { key: 'position', name: 'Position', rare: true, options: () => [['support', 'Support'], ['oppose', 'Oppose'], ['mixed', 'Some for, some against'], ['none', 'No position yet']], test: (r, v) => (r.i.stance || 'none') === v },
    { key: 'bills', name: 'Bills this year', rare: true, options: () => [['alive', 'At least one alive'], ['ended', 'None alive']], test: (r, v) => r.up.length > 0 === (v === 'alive') },
  ],
  open: r => ['to', `#issue/${r.slug}`],
  beside: r => { const s = M.issueStands(r.bills, { over: M.ended() }), l = r.up.slice().sort((a, b) => nextCol().sort(a)[0] - nextCol().sort(b)[0]); return `<h2>${esc(r.name)}</h2><p>${esc(s.long)}.</p>${l.length ? `<ul class="iss-beside">${l.slice(0, 6).map(b => `<li><a href="#bill/${esc(b.number.replace(' ', ''))}" ${does('to', `#bill/${b.number.replace(' ', '')}`)}><b>${esc(b.name)}</b>, ${nb(esc(b.number))}</a><span>${nextCol().cell(b)}</span></li>`).join('')}</ul>${l.length > 6 ? `<p>and ${l.length - 6} more</p>` : ''}` : ''}<dl><dt>Owner</dt><dd>${esc(owner(r))}</dd><dt>Position</dt><dd>${esc(W.posSays(r.i))}</dd></dl>${W.owns(r.i) || W.helps(r.i) ? '' : `<p><button type="button" class="btn second small" aria-pressed="${W.follows(r.i)}" ${does('issue-follow', r.slug)}>${W.follows(r.i) ? `${line('tick', 20, 3.4)}Following` : 'Follow'}</button></p>`}`; },
  more: [{ say: 'New issue', press: ['leaf', 'issue-new'] }],
  none: q => { const other = Object.keys(q).some(k => !/^(who|sort|group|cols|open)$/.test(k)); return q.risk ? ['No issue here has a bill at risk today.', 'See the ones that need a hearing', ['to', `#bills/issues?who=${q.who || 'all'}&hearing=need`]] : other ? ['No issue is like that.', 'Take the filters off', ['li-clear']] : q.who === 'me' ? nothing('issues', 'You own or follow no issue, and none has a bill of yours.') : ['There is no issue yet.', 'Start the first one', ['leaf', 'issue-new']]; },
  sheet: [['Issue', r => r.name], ['What comes next', r => nextSay(r).replace(/<[^>]*>/g, '')], ['Bills alive', r => r.up.map(b => b.number).join(', ')], ['Bills this year', r => String(r.bills.length)], ['Owner', r => W.owner(r.i)], ['Position', r => W.posSays(r.i)], ['Topic', r => topicOf(r.i.category)]],
});

// ---------- bills that have no issue yet: one line above the list, and a panel that offers the one that fits ----------
const looseLine = () => { const n = loose().length; return n ? `<button type="button" class="iss-loose" ${does('leaf', 'issue-none')}><span><b>${few(n, 'bill')}</b> of ours ${n === 1 ? 'has' : 'have'} no issue yet</span>${line('next', 24)}</button>` : ''; };
const guess = b => { try { const x = suggestIssue(b.raw, { issues: W.live(), billIssues: S.billIssues })?.issue; return x && !x.archived_at ? x : null; } catch { return null; } };
U.panel('issue-none', () => { const l = loose(), opts = W.live().map(i => [i.id, i.name]).sort((a, b) => a[1].localeCompare(b[1]));
  return { title: l.length ? `${few(l.length, 'bill')} without an issue` : 'Every bill of ours has an issue', sub: l.length ? 'Its issue gives a bill its owner and its talking points' : '', html: `<ul class="iss-fit">${l.map(b => { const g = guess(b), n = b.number; return `<li><h3>${esc(b.name)}, ${nb(esc(n))}</h3>${b.about && b.about !== b.name ? `<p>${esc(b.about)}</p>` : ''}${g ? `<p><button type="button" class="btn main small" ${does('issues-put', n, g.id)}>Put it on “${esc(g.name)}”</button></p>` : ''}<p class="iss-pick"><select data-draft="iss-fit:${esc(n)}" aria-label="Another issue for ${esc(n)}"><option value="">${g ? 'Or another issue' : 'Choose its issue'}</option>${opts.map(([v, w]) => `<option value="${esc(v)}"${K.drafts[`iss-fit:${n}`] === v ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select><button type="button" class="btn second small" ${does('issues-pick', n)}>Put it there</button><button type="button" class="btn second small" ${does('leaf', 'issue-new', n)}>New issue</button></p></li>`; }).join('')}</ul>` }; });
const put = (n, id) => APP.change(() => A.moveIssue(n, id), { stay: true });
Object.assign(APP.verbs, { 'issues-put': put, 'issues-pick': async n => { const k = `iss-fit:${n}`, id = K.drafts[k]; if (!id) return APP.tell('Choose an issue first'); if (await put(n, id)) delete K.drafts[k]; } });
['issues-put', 'issues-pick'].forEach(v => APP.saves(v));

function draw(el) {
  LIST.draw(el, 'bills/issues'); const h = el.querySelector('.li-head'); if (!h) return; let n = el.querySelector('.iss-top'); if (!n) { n = document.createElement('div'); n.className = 'iss-top'; h.after(n); } const s = looseLine(); if (n.innerHTML !== s) n.innerHTML = s;
}
APP.page('bills/issues', { of: 'bills', top: 'Issues', name: () => 'Issues', draw, scroller: () => LIST.scroller('bills/issues') });
