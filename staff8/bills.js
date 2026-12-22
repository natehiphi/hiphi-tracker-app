// staff8/bills.js · the Bills door (R-430 spec sections 1 and 8; A's bill list). Owner: the Bills and Search builder.
// #/bills?f=mine|top|all (Mine when there is no f), and &watch=1 to show the bills the team only monitors in the groups too.
// The bills are grouped by what is happening to them, not by number: Hearing this week, Moving, no hearing date yet, Stopped
// or quiet (and, only when there are any, Hearing after this week and Became law). Every fact comes from the data layer's own
// helpers (staff6 and staff7), so a bill says the same thing here as on Issues, the bill page and staff7.
// Exported for Search and Issues: GROUPS, SORT, infoOf, groupOf, nextOf, statusText, billRowHTML, rowsStyle, groupedHTML (rows need bills.css: .bl-rows).
import { on } from './switches.js';
import { esc, ic, mark, posPill, posWords, section, quiet, tabs } from './parts.js';
import { S, isMine, priorityOf, advocate, SESSION_YEAR, SESSION_BOTH, inSession } from '../staff6/data.js';
import { hearingAhead, stopOf, carryIdle, isDecision, billRef } from '../staff6/model.js';
import { isAlive, isAtRisk, amberWhy, deadlineOf } from '../staff7/standing.js';
import { placeOf, lineOf } from '../staff7/place.js';
import { stoppedDateOf } from '../staff7/issue_table.js';
import { leadIds } from '../staff7/bill_words.js';
import { sorts, entryLine, ready as sortReady, failed as sortFailed } from '../staff7/sort_data.js';
import { weekBounds, billName as nameWords, billNo, dayTime, issueOf } from '../staff7/steps.js';

// ---------------------------------------------------------------------------------- the filters
const FILTERS = [
  { key: 'mine', label: 'Mine', of: b => isMine(b) },
  { key: 'top', label: 'Top priority', of: b => priorityOf(b.position) === 1 || b.priority === 1 },
  { key: 'all', label: 'All tracked', of: () => true },
];
// From opening day the three filters show the new session, and last session's bills have a tab of their own, "2026 session", while the
// team still tracks any (R-012). Until then (staff6/data.js SESSION_BOTH) both sessions are in every filter, each bill with its year.
const earlier = all => { const ys = all.filter(b => !inSession(b)).map(b => +b.session_year), y = ys.length ? Math.max(...ys) : 0;
  return y ? { key: 'last', label: `${y} session`, year: y, of: b => +b.session_year === y } : null; };
const filterOf = (q, list) => list.find(f => f.key === q.get('f')) || list[0];
const hrefOf = (f, watch) => { const p = new URLSearchParams(); if (f !== 'mine') p.set('f', f); if (watch) p.set('watch', '1'); const s = p.toString(); return '#/bills' + (s ? '?' + s : ''); };
const tracked = () => (S.bills || []).filter(b => b.tracked !== false);
const watchOnly = b => b.position === 'monitor';   // Monitor: the team watches it and takes no position (spec 8: behind the quiet line)

// ---------------------------------------------------------------------------------- the words
const HST = { timeZone: 'Pacific/Honolulu' };
const md = d => new Date(/^\d{4}-\d\d-\d\d$/.test(String(d)) ? `${d}T12:00:00-10:00` : d).toLocaleDateString('en-US', { ...HST, month: 'short', day: 'numeric' });   // "Mar 19"
const clockOf = t => new Date(t).toLocaleTimeString('en-US', { ...HST, hour: 'numeric', minute: '2-digit' });
// this week: "today 1:00 PM", "tomorrow 9:00 AM", "Wed 2:30 PM" (the app's one way, staff7 dayTime); later: "Mar 24, 2:00 PM"
const whenOf = (t, wEnd) => (t < wEnd ? dayTime(t) : `${md(t)}, ${clockOf(t)}`);
const CH = { H: 'House', S: 'Senate' };
// "Health (HLT)"; a joint stop "Commerce and Consumer Protection (CPN) and Energy and Intergovernmental Affairs (EIG)"
const cName = code => String(code || '').split('/').filter(Boolean).map(c => `${S.committees?.[c]?.name || c} (${c})`).join(' and ');
const refsOf = b => (Array.isArray(b.referrals) ? b.referrals : []).map(String).filter(Boolean);
// the committees a bill has already passed in the chamber it is in now (its referrals, cut where that chamber's list starts)
function passedHere(b, st) {
  const refs = refsOf(b), o = Math.min(b.origin_stops || 0, refs.length), here = st.leg === 'first' ? refs.slice(0, o) : st.leg === 'second' ? refs.slice(o) : [];
  const n = Math.max(0, (st.stop || 1) - 1);
  return here.length >= n ? here.slice(0, n) : [];
}
const COMMITTEE_KEYS = new Set(['hearing', 'decision', 'waiting', 'crossed', 'passed_some', 'being_heard', 'heard_held']);
/** statusText(b, p?) -> where the bill is, in one plain line (spec 8): "Senate: passed Health (HHS). Now in Ways and Means (WAM)."
 *  A stopped bill says why in staff7's words (place.js): "No hearing, missed the deadline · House Health (HLT)". */
export function statusText(b, p = placeOf(b)) {
  if (!isAlive(b)) return lineOf(p);
  const st = stopOf(b), pre = CH[st.chamber] ? `${CH[st.chamber]}: ` : '';
  if (COMMITTEE_KEYS.has(p.key)) {
    const cur = cName(p.cmte.codes?.length ? p.cmte.codes.join('/') : st.committee);
    if (!cur) return `${pre}${p.line1}.`;
    if (p.key === 'being_heard') return `${pre}being heard today in ${cur}.`;
    if (p.key === 'heard_held') return `${pre}heard in ${cur}, no vote recorded yet.`;
    const done = passedHere(b, st);
    if (done.length) return `${pre}passed ${done.map(cName).join(', ')}. Now in ${cur}.`;
    if (st.leg === 'second') return `${pre}crossed over. Now in ${cur}.`;
    return `${pre}in ${cur}${st.stops > 1 ? ', its first committee' : st.stops === 1 ? ', its only committee' : ''}.`;
  }
  if (p.key === 'not_referred') return `${pre}introduced, not sent to a committee yet.`;
  if (p.key === 'floor') return `${pre}passed its committees. Waiting for the floor vote.`;
  if (p.key === 'conference') return 'In conference: the House and Senate settle their versions.';
  if (p.key === 'governor') return 'Passed the Legislature. With the Governor.';
  return `${p.line1}.`;
}
/** nextOf(b, p?, wEnd?) -> { kind, words, t } the next date, never empty (spec 8): kind is a parts.js mark kind. t sorts a group. */
export function nextOf(b, p = placeOf(b), wEnd = weekBounds()[1]) {
  if (!isAlive(b)) return { kind: 'stopped', words: p.key === 'vetoed' ? (p.date ? `Vetoed ${p.date}` : 'Vetoed') : stoppedDateOf({ date: p.date }) };
  if (p.key === 'law' || p.key === 'adopted' || p.key === 'ballot') return { kind: 'cleared', words: p.line1 };
  const h = hearingAhead(b);
  if (h) { const t = Date.parse(h.scheduled_at); return { kind: 'hearing', t, words: `${isDecision(h) ? 'Decision making' : 'Hearing'} ${whenOf(t, wEnd)}` }; }
  if (p.key === 'being_heard') return { kind: 'hearing', t: Date.now(), words: 'Being heard today' };
  const st = stopOf(b), due = st.deadline?.date, why = amberWhy(b), d = deadlineOf(b);
  if (why === 'conference') return { kind: 'soon', t: Date.parse(due), words: `Must agree by ${md(due)}` };
  if (why === 'vote') return { kind: 'soon', t: Date.parse(due), words: `Needs a vote by ${md(due)}` };
  if (d) return { kind: isAtRisk(b) ? 'soon' : 'waiting', t: Date.parse(d.date), words: `Needs a hearing by ${md(d.date)}` };
  if (carryIdle(b)) return { kind: 'waiting', words: 'No action this year' };
  if (p.key === 'floor') return { kind: 'waiting', words: 'Waiting for the floor vote' };
  if (p.key === 'conference' || p.key === 'back') return { kind: 'waiting', t: due ? Date.parse(due) : undefined, words: due ? `Must agree by ${md(due)}` : 'Waiting for the vote' };
  if (p.key === 'governor') return { kind: 'waiting', words: 'Waiting for the Governor' };
  if (p.key === 'not_referred') return { kind: 'waiting', words: 'Waiting to be referred' };
  return { kind: 'waiting', words: 'Waiting for a hearing' };
}

// ---------------------------------------------------------------------------------- the groups
/** GROUPS: the order and words of the groups. 'later' and 'passed' are drawn only when they hold a bill. */
export const GROUPS = [
  { key: 'week', title: 'Hearing this week', none: 'No hearing this week.' },
  { key: 'later', title: 'Hearing after this week', none: '' },
  { key: 'moving', title: 'Moving, no hearing date yet', none: 'Every moving bill has a hearing date.' },
  { key: 'passed', title: 'Became law or adopted', none: '' },
  { key: 'stopped', title: 'Stopped or quiet', none: 'None stopped.' },
];
/** groupOf(b, p?, wEnd?) -> 'week' | 'later' | 'moving' | 'passed' | 'stopped'. Quiet: carried over from last year, no action this year, not at risk. */
export function groupOf(b, p = placeOf(b), wEnd = weekBounds()[1]) {
  if (!isAlive(b)) return 'stopped';
  if (p.key === 'law' || p.key === 'adopted' || p.key === 'ballot') return 'passed';
  const h = hearingAhead(b);
  if (h) return Date.parse(h.scheduled_at) < wEnd ? 'week' : 'later';
  if (p.key === 'being_heard') return 'week';
  if (carryIdle(b) && !isAtRisk(b) && !amberWhy(b)) return 'stopped';
  return 'moving';
}
/** infoOf(b) -> everything a row shows, worked out once: { b, p, group, next, status, leads } */
export function infoOf(b, wEnd = weekBounds()[1]) {
  const p = placeOf(b);
  let leads = []; try { leads = leadIds(b, issueOf(b)); } catch { /* no lead */ }
  return { b, p, group: groupOf(b, p, wEnd), next: nextOf(b, p, wEnd), status: statusText(b, p), leads };
}
const numCmp = (x, y) => billNo(x.b).localeCompare(billNo(y.b), 'en', { numeric: true });
const RANK = { soon: 0, waiting: 1, hearing: 1, cleared: 2, stopped: 2 };
/** SORT[groupKey](x, y): the order of the rows inside each group (the Issues page sorts an issue's bills with it too) */
export const SORT = {
  week: (x, y) => (x.next.t ?? 0) - (y.next.t ?? 0) || numCmp(x, y),
  later: (x, y) => (x.next.t ?? 0) - (y.next.t ?? 0) || numCmp(x, y),
  // at risk first, then the soonest deadline, then by number
  moving: (x, y) => (RANK[x.next.kind] ?? 3) - (RANK[y.next.kind] ?? 3) || (x.next.t ?? Infinity) - (y.next.t ?? Infinity) || numCmp(x, y),
  passed: numCmp,
  // quiet (still alive) first, then the most recently stopped
  stopped: (x, y) => isAlive(y.b) - isAlive(x.b) || String(y.b.last_action_date || '').localeCompare(String(x.b.last_action_date || '')) || numCmp(x, y),
};

// ---------------------------------------------------------------------------------- one row
// the lead's first name; the person looking is "You", named first (R-430 C7: Mine said "Kris" on every row to Kris)
const leadHTML = ids => {
  const me = S.me?.id, a = ids.map(id => advocate(id)).filter(Boolean).sort((x, y) => (y.id === me) - (x.id === me));
  if (!a.length) return '<span class="bl-nolead">No lead yet</span>';
  const first = a[0].id === me ? 'You' : String(a[0].full_name || '').split(' ')[0] || a[0].initials;
  return `<span class="vh">Lead: </span><span class="bl-who" title="${esc(a.map(x => x.full_name).join(', '))}">${esc(first)}${a.length > 1 ? ` <span class="bl-more">+${a.length - 1}</span>` : ''}</span>`;
};
/** billRowHTML(info, { href }) -> A's row: number, our name, position, where it is, the next date, the lead. One link to the bill. */
export function billRowHTML(x, { href = '' } = {}) {
  const b = x.b;
  return `<a class="bl-row" href="${esc(href || '#/bill/' + encodeURIComponent(billRef(b)))}" data-g="${esc(x.group)}">`
    + `<span class="bl-no">${esc(billNo(b))}</span>`
    + `<span class="bl-name">${esc(nameWords(b))}</span>`
    + `<span class="bl-pos">${posPill(b)}</span>`
    + `<span class="bl-st">${esc(x.status)}</span>`
    + `<span class="bl-next">${mark(x.next.kind, x.next.words)}</span>`
    + `<span class="bl-lead">${leadHTML(x.leads)}</span></a>`;
}
// the widest position pill on the page sets the pill column, so every row's columns line up (rows are separate grids)
const posWidth = infos => { const n = Math.max(7, ...infos.map(x => posWords(x.b.position).length)); return `${Math.ceil(n * 7.6 + 40)}px`; };
/** rowsStyle(infos) -> the style that lines the rows' columns up (put it on .bl-rows or any parent of them) */
export const rowsStyle = infos => `--bl-pos:${posWidth(infos)}${infos.some(x => billNo(x.b).includes('(')) ? ';--bl-no:7.75rem' : ''}`;   // room for the year: "HB 1084 (2026)"
/** groupedHTML(infos, { fold, foldOpen, level, idPre }) -> the groups, each a section with its count, the rows in its order. */
export function groupedHTML(infos, { fold = 8, foldOpen = null, level = 2, idPre = 'bl' } = {}) {
  const by = Object.fromEntries(GROUPS.map(g => [g.key, []]));
  for (const x of infos) by[x.group].push(x);
  return GROUPS.map(g => {
    const rows = by[g.key].sort(SORT[g.key]);
    if (!rows.length && !g.none) return '';
    const body = rows.length ? `<div class="bl-rows" style="${rowsStyle(rows)}">${rows.map(x => billRowHTML(x)).join('')}</div>` : quiet(g.none);   // each group sizes its own pill column
    const folds = g.key === 'stopped' && rows.length > 0, open = foldOpen ?? rows.length <= fold;
    return section(g.title, body, { count: rows.length, level, id: `${idPre}-${g.key}`, fold: folds, open: folds && open });
  }).join('');
}

// ---------------------------------------------------------------------------------- the page
const FOLD_KEY = f => `hiphi8_bills_stopped_${f}`;
const foldWas = f => { try { const v = sessionStorage.getItem(FOLD_KEY(f)); return v == null ? null : v === '1'; } catch { return null; } };
let refocus = '';   // a filter or the watch line was used: it keeps the focus once the page is drawn again

// R-431: "Sort 38 new bills", for the people who sort (admins, a coalition's owner or helpers), while there is something to sort or in the
// opening weeks (staff7's sort_data.js entryLine: its rule and its count, "400+" when the list is capped). The queue is read after the
// first draw; the page draws again when it lands.
let sortWait = 0;
function sortLine(ctx) {
  const me = ctx.me; if (!sorts(me)) return '';
  const e = entryLine(me);
  if (!e) {
    if (!sortReady(me, 'matching') && !sortFailed(me, 'matching') && !sortWait) {
      const start = Date.now();
      sortWait = setInterval(() => {
        const done = sortReady(me, 'matching') || sortFailed(me, 'matching');
        if (!done && Date.now() - start < 30000) return;
        clearInterval(sortWait); sortWait = 0;
        if (done && /^#\/bills(\?|$)/.test(location.hash) && !document.querySelector('main :focus')) ctx.refresh();
      }, 150);
    }
    return '';
  }
  const num = e.text.replace(/ to sort$/, ''), words = e.n === 1 ? 'Sort 1 new bill' : `Sort ${num} new bills`;
  return `<p class="bl-sort"><a href="#/sort" id="blSort">${ic('inbox')}<span>${esc(words)}</span>${ic('chevron-right')}</a><span class="bl-sort-s">New bills arrive each night.</span></p>`;
}

export function page(route, ctx) {
  const every = tracked(), last = earlier(every), list = last ? [...FILTERS, last] : FILTERS, f = filterOf(route.q, list);
  const watch = route.q.get('watch') === '1', all = every.filter(inSession), wEnd = weekBounds()[1], from = x => x === last ? every : all;
  const inView = from(f).filter(f.of), hidden = inView.filter(watchOnly), shown = watch ? inView : inView.filter(b => !watchOnly(b));
  const infos = shown.map(b => infoOf(b, wEnd)), top = all.filter(FILTERS[1].of).length;
  const lede = f.key === 'mine'
    ? (inView.length ? `${inView.length === 1 ? 'The 1 bill' : `The ${inView.length} bills`} you lead or follow, and the bills on your issues.` : 'You do not lead or follow a bill yet, and none of your issues has one.')
    : f.key === 'top' ? `${top === 1 ? 'The 1 bill' : `The ${top} bills`} the team strongly supports.` : f.key === 'last' ? `The bills the team tracked in ${f.year}, and how each one ended.`
    : SESSION_BOTH ? `Every bill the team tracks, ${SESSION_YEAR - 1} and ${SESSION_YEAR} together until opening day.` : `Every bill the team tracks this session.`;
  // each filter says how many bills it holds on its own pill (R-430 C7: the counts were a kicker above the Mine tab)
  const tabsHTML = tabs(list.map(x => ({ label: x.label, href: hrefOf(x.key, watch), on: x.key === f.key, count: x.key === f.key ? inView.length : from(x).filter(x.of).length })), { label: 'Show bills' });
  let body;
  if (!inView.length) {
    body = `<div class="bl-empty"><p class="bl-try">${f.key === 'mine' ? 'A bill shows here when you lead or follow it, or when it is on one of your issues.' : 'No bill is here yet.'} `
      + `See <a href="${hrefOf('top', false)}">Top priority</a> or <a href="${hrefOf('all', false)}">All tracked</a>.</p></div>`;
  } else {
    body = groupedHTML(infos, { foldOpen: foldWas(f.key) });
  }
  const watchLine = hidden.length
    ? `<p class="bl-watch"><a href="${hrefOf(f.key, !watch)}" data-watch>${ic(watch ? 'eye-off' : 'eye')}<span>${watch ? `Hide the ${hidden.length} on watch only` : `${hidden.length} more on watch only`}</span></a>`
      + `<span class="bl-watch-s">${watch ? 'Monitor bills are in the groups above.' : 'Bills the team monitors and takes no position on.'}</span></p>`
    : '';
  // phone-find: the box takes the room of two lines the page can say less loudly: the sentence is read out but not shown (the three tabs say
  // which bills these are), and "New bills arrive each night" goes (bills.css). An empty list and last session's keep their sentence.
  const find = ctx.phone && on('phone-find');
  const html = `<div class="wrap bills">`
    + `<header class="bl-head"><h1 class="page-h">Bills</h1>${find ? '<div class="more-find bl-find" data-find></div>' : ''}<p class="lede${find && inView.length && f.key !== 'last' ? ' vh' : ''}">${esc(lede)}</p>${sortLine(ctx)}${tabsHTML}</header>`
    + `<div class="bl-groups">${body}</div>${watchLine}</div>`;
  return {
    title: f.key === 'mine' ? 'Bills' : `Bills · ${f.label}`,
    html,
    bind(root) {
      const keep = (a, e) => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); refocus = a.getAttribute('href'); ctx.go(refocus, { replace: true }); };
      root.querySelectorAll('.bl-head .tabs a, .bl-watch a').forEach(a => a.addEventListener('click', e => keep(a, e)));
      const d = root.querySelector('#bl-stopped');
      if (d && d.tagName === 'DETAILS') d.addEventListener('toggle', () => { try { sessionStorage.setItem(FOLD_KEY(f.key), d.open ? '1' : '0'); } catch { /* fine without */ } });
      if (refocus) {
        const want = refocus; refocus = '';
        setTimeout(() => { const a = [...root.querySelectorAll('a[href]')].find(x => x.getAttribute('href') === want) || root.querySelector('.bl-watch a'); if (a) a.focus({ preventScroll: true }); }, 0);
      }
    },
  };
}
