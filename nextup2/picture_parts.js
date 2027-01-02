// Next Up 2: the parts of Big Picture that a person can put on it (R-451, PERSONAL.md): what waits for an approval, hearings, who is to be asked, issues, legislators and committees.
// Each has at most five rows and one line that opens the whole list on the page that already exists for it. The rows and their words are that page's own (list.js), and the numbers are count.js's:
// nothing is counted here a second way. A row is always two lines under each other, so that it fits the narrow column too.
import { S } from '../staff6/data.js';
import * as M from './m.js';
import * as C from './count.js';
import { camps, campSlug } from './links.js';
import { KIT as K } from './kit.js';
import { LIST } from './list.js';
import { nameOf, toApprove } from './picture_own.js';
const { esc, line } = K, ROWS = 5, up = s => s ? s[0].toUpperCase() + s.slice(1) : '', nb = s => `<span class="nb">${esc(s)}</span>`, few = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const cell = (id, key, r) => LIST.def(id).cols.find(c => c.key === key).cell(r, false);      // what the list says in that column
const row = (href, name, say) => `<li><a href="${esc(href)}"><b>${name}</b><span>${say.filter(Boolean).join('. ')}</span></a></li>`;
/** one part: its rows, and the way to all of them. n: how many the list behind it has; null where the page behind it counts something else, so that no number leads there. none: the plain sentence when there are no rows */
export const part = (k, rows, n, href, where, none, name = nameOf(k)) => `<section class="picture-part" data-part="${k}"><h2>${esc(name)}</h2>${rows.length ? `<ul class="picture-li">${rows.slice(0, ROWS).join('')}</ul>` : `<p class="moved-none">${esc(none)}</p>`}${n || n === null && rows.length ? `<a class="picture-go picture-more" href="${esc(href)}">${n > Math.min(rows.length, ROWS) ? `See all ${n}` : `Open ${where}`}${line('next', 24)}</a>` : ''}</section>`;
const list = (id, q) => LIST.rows(id, q), address = (id, q) => `#${id}?${new URLSearchParams(q)}`;

// ---------- whose ----------
// Week and Legislators know yours and everyone's. A coalition's are everyone's with the coalition, or its committees, as the filter.
const slugs = () => { const on = C.helped(); return camps().filter(c => on.has(c.id)).map(campSlug).join(','); };
const codes = l => [...new Set(l.filter(b => b.stage === 'second').flatMap(b => b.at))];
/** the hearings to come of these bills, the first of them first */
const coming = (l, f = () => true) => { const on = new Set(l.map(b => b.number)), now = M.now(); return M.hearings().filter(h => h.at > now && h.bills.some(n => on.has(n)) && f(h)).sort((a, b) => a.at - b.at); };
const at = h => `<b class="nb">${esc(M.when(h.at))}</b>`;

// ---------- the parts ----------
function approve() {
  const l = toApprove(), q = { who: 'me', state: 'approve,second' }, same = list('bills/testimony', q).length === l.length, whole = same || l.length > ROWS;      // all of them in sight already, and no page of their own: With you beside it opens the rest
  const rows = l.map(j => `<li><button type="button" ${K.does('job', j.id)}><b>${esc(j.b.name)}, ${nb(j.b.number)}</b><span>${esc([K.isLate(j) ? M.lateSays(j) : `Due ${M.when(M.due(j).t)}`, j.d?.submitted_by ? `${M.nameOfId(j.d.submitted_by)} wrote it` : ''].filter(Boolean).join('. '))}</span></button></li>`);
  return part('approve', rows, whole ? l.length : 0, same ? address('bills/testimony', q) : '#next-up/all', same ? 'Testimony' : 'everything with you', 'Nothing waits for your approval.');
}
function hearings(who) {
  const q = who === 'coalitions' ? { who: 'all', coalition: slugs() } : { who }, all = list('week', q), now = M.now(), l = all.filter(r => !r.h.cancelled && r.at > now).sort((a, b) => a.at - b.at);
  return part('hearings', l.map(r => row(`#hearing/${r.id}`, `${esc(up(M.when(r.at)))}, ${esc(M.stopName(r.h.by))}`, [cell('week', 'bills', r), cell('week', 'who', r)])), all.length, address('week', q), 'Week', all.length ? 'No more hearings this week.' : 'No hearing this week.');
}
const legs = who => {
  const l = C.ours(who), q = who === 'me' ? { who } : who === 'coalitions' ? { who: 'all', chairs: '1', on: codes(l).join(',') } : { who: 'all', chairs: 'ours', hears: 'week' }, all = who === 'coalitions' && !q.on ? [] : list('legislators', q), first = new Map(M.matters().map((p, i) => [p.id, i]));
  const when = x => who === 'me' ? first.get(x.id) ?? 1e9 : coming(l, h => h.by.some(c => x.chairsAll.includes(c)))[0]?.at ?? 1e9;
  const talk = x => { const s = cell('legislators', 'talk', x); return s === 'None yet' ? 'No talk yet' : /^(…|Could)/.test(s) ? '' : `Last talk ${s.replace(/^(Today|Yesterday)/, w => w.toLowerCase())}`; };
  return part('legs', all.map(x => [when(x), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => row(`#legislator/${x.id}`, esc(x.name), [cell('legislators', 'now', x), talk(x)])), all.length, address('legislators', q), 'Legislators', who === 'me' ? 'Nobody has to be asked for your bills right now.' : 'No chair hears these bills within seven days.');
};
function coms(who) {
  const l = C.ours(who), on = codes(l), n = x => who === 'me' ? x.k : who === 'all' ? x.n : l.filter(b => b.stage === 'second' && b.at.includes(x.code)).length, q = who === 'me' ? { who } : { who: 'all', bills: '1' }, full = list('committees', q);
  const all = who === 'coalitions' ? full.filter(x => on.includes(x.code)).sort((a, b) => n(b) - n(a)) : full;
  return part('coms', all.map(x => { const h = coming(l, y => y.by.includes(x.code))[0], c = cell('committees', 'chair', x); return row(`#committee/${x.code}`, esc(x.c.full), [few(n(x), 'bill'), h ? `Hearing ${at(h)}` : 'No hearing set', c]); }), who === 'coalitions' ? null : all.length, who === 'coalitions' ? '#bills?who=coalitions&group=committee' : address('committees', q), who === 'coalitions' ? 'these bills by committee' : 'Committees', 'These bills are with no committee now.');
}
function issues(who) {
  const l = C.ours(who), mine = new Set(l), risk = new Set(C.atRisk(l).map(x => x.b)), some = who === 'coalitions', all = list('bills/issues', { who: some ? 'all' : who }).filter(r => !some || r.up.some(b => mine.has(b)));
  const say = r => { const n = r.up.filter(b => risk.has(b)).length, h = coming(r.up)[0]; return [cell('bills/issues', 'bills', r), n ? `<b>${n} at risk</b>` : '', h ? `Hearing ${at(h)}` : '']; };
  return part('issues', all.map(r => row(`#issue/${r.slug}`, esc(r.name), say(r))), some ? null : all.length, some ? '#bills?who=coalitions&group=issue' : address('bills/issues', { who }), some ? 'these bills by issue' : 'Issues', 'These bills have no issue yet.', nameOf('issues', who));
}
export const DRAW = { approve, hearings, legs, coms, issues };
