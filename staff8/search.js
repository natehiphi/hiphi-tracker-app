// staff8/search.js · Search (R-430 spec sections 1 and 8). Owner: the Bills and Search builder.
// #/search?q= is the full results page: a big box at the top (focused on arrival), the results live as you type, grouped (Our bills,
// Issues, People, Committees, Other bills this session); Enter opens the first, the arrow keys move through them; with nothing typed,
// the last five things opened in this tab. bindBox() takes over the bar's box: the same results, fewer of each, in a list under it.
// #/search/committee/<CODE> and #/search/other/<NUMBER> are the two small pages Search opens itself (a committee; a bill nobody tracks).
// Matching is staff7's (find.js norm and matchWords: case, the ʻokina, kahakō and spaces do not matter, "hb1523", "HB 1523" and "1523"
// all find HB 1523, "vape" finds the e-cigarette bills); the bills nobody tracks come from the data layer (DB.searchUntracked).
import { esc, ic, posPill, posWords, quiet, backBar, kv, btn, section } from './parts.js';
import { S, DB, advocate, capitolUrl, isMine, myIssueIds } from '../staff6/data.js';
import { billRef, billByRef, titleCaseTitle, hearingAhead } from '../staff6/model.js';
import { billName as nameWords, billNo } from '../staff7/steps.js';
import { billsOfIssue, isAlive } from '../staff7/standing.js';
import { placeOf } from '../staff7/place.js';
import { norm, matchWords, mark as hl } from '../staff7/find.js';
import { eCig } from '../staff7/issues.js';
import { infoOf, billRowHTML, rowsStyle } from './bills.js';

const enc = encodeURIComponent;
const bare = s => String(s || '').replace(/\s/g, '').toUpperCase();
const spaced = s => bare(s).replace(/^([A-Z]+)(\d)/, '$1 $2');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const ICON = { bill: 'scroll-text', issue: 'layers', person: 'user-round', cmte: 'landmark', other: 'file-text' };
const TITLE = { bills: 'Our bills', issues: 'Issues', people: 'People', cmtes: 'Committees', other: 'Other bills this session' };
const ORDER = ['bills', 'issues', 'people', 'cmtes', 'other'];
const CAP_PAGE = { bills: 8, issues: 6, people: 6, cmtes: 6, other: 8 };
const CAP_BAR = { bills: 4, issues: 3, people: 2, cmtes: 2, other: 2 };
const CHAMBER = { S: 'Senate', H: 'House' };
const KIND = { HB: 'Bill', SB: 'Bill', HR: 'Resolution', SR: 'Resolution', HCR: 'Concurrent resolution', SCR: 'Concurrent resolution', GM: 'Governor’s message' };
const kindOf = num => KIND[(/^[A-Z]+/.exec(bare(num)) || [''])[0]] || 'Measure';

// ---------------------------------------------------------------------------------- matching (the words are staff7's matchWords)
const startsWord = (hay, a) => (' ' + hay).includes(' ' + a);
const has = (hay, ws) => ws.length > 0 && ws.every(alts => alts.some(a => startsWord(hay, a)));
const numForms = x => { const t = norm(x); return `${t} ${t.replace(/ /g, '')}`; };   // "HB 1523" -> "hb 1523 hb1523"
// 0: the bill number exactly ("1523" is the number of HB 1523); 1: the name starts with what was typed; 2: every word is in the name; 3: found elsewhere
function tierOf(e, nq, ws) {
  const c = nq.replace(/ /g, '');
  if (e.nums && c && e.nums.some(x => bare(x).toLowerCase() === c || (/^\d+$/.test(c) && bare(x).replace(/\D/g, '') === c))) return 0;
  if (!has(e.nameHay, ws)) return 3;
  return norm(e.name).startsWith(nq) ? 1 : 2;
}
// a bill number marked whole when it was typed whole without its space ("hb1523")
const hlNo = (no, q) => { const c = norm(q).replace(/ /g, ''), m = hl(no, q); if (m.includes('<mark>')) return m; return c && /\d/.test(c) && bare(no).toLowerCase().startsWith(c) ? `<mark>${esc(no)}</mark>` : esc(no); };

// a whole bill number, typed to open that one bill ("SB 5", "hb1562"): the number in capitals with no space or leading zero, else ''.
// A bare "1562" is not one (it is HB 1562 and SB 1562): Enter opens the first result, which is the bill with that number when one is ours.
const canonNo = s => bare(s).replace(/^([A-Z]+)0+(\d)/, '$1$2');
const wholeNo = q => { const t = canonNo(q); return /^(HB|SB|HR|SR|HCR|SCR|GM)\d+$/.test(t) ? t : ''; };
const sameNo = (no, w) => !!no && canonNo(no) === w;   // is this result's number the one typed?
/** pickOf(q, links) -> what Enter opens: the first result; for a whole bill number only the result with that very number, or null
 *  (R-430 WALKF-5: "SB 5" opened SB 1494 with no word; now it stays on the results page, which says "No bill numbered SB 5."). */
const pickOf = (q, links) => { const w = wholeNo(q); return w ? links.find(a => sameNo(a.dataset.no, w)) || null : links[0] || null; };
// "Funds an online reporting tool. Makes ..." -> its first sentence (a bill with no nickname is named by its summary; R-430 C12)
const firstSentence = s => { const m = /^(.{24,}?[.!?])\s+(?=[A-Z“"(])/.exec(String(s || '')); return m ? m[1] : String(s || ''); };

// ---------------------------------------------------------------------------------- the index: what each thing can be found by
// Built once and kept while a person types; dropped whenever a page draws (a route change, refresh() after a write, the minute) and
// when the bar's box takes the focus, so a bill just put on an issue or given a lead is found by it at once (R-430 CODE-3: writes change
// the bills, issue links and leads in place, so the same S.bills array said nothing about them).
let IX = null;
/** forget(): drop the index; the next search reads the bills, issues, leads and people as they are now. */
export function forget() { IX = null; }
function index() {
  if (IX && IX.src === S.bills && IX.n === (S.bills || []).length && Date.now() - IX.at < 60000) return IX;
  const live = id => !!id && !!advocate(id) && advocate(id).is_active !== false;
  const issues = (S.issues || []).filter(i => !i.archived_at), issueById = new Map(issues.map(i => [String(i.id), i]));
  const byBill = new Map(); for (const x of S.billIssues || []) { const i = issueById.get(String(x.issue_id)); if (i) byBill.set(x.bill_id, [...(byBill.get(x.bill_id) || []), i]); }
  let mineIss = new Set(); try { mineIss = new Set([...myIssueIds()].map(String)); } catch { /* none */ }
  const bills = (S.bills || []).filter(b => b.tracked !== false).map(b => {
    const name = nameWords(b), no = billNo(b), iss = byBill.get(b.id) || [], h = isAlive(b) ? hearingAhead(b) : null;
    const leads = [...new Set([...(S.assignments?.[b.id] || []), ...iss.map(i => i.owner_id)])].filter(live).map(advocate);
    const nameHay = norm(`${numForms(b.bill_number)} ${numForms(no)} ${name} ${eCig(name)}`);
    const hay = norm(`${nameHay} ${b.nickname || ''} ${b.title || ''} ${eCig(b.title || '')} ${iss.map(i => `${i.name} ${eCig(i.name)}`).join(' ')} ${leads.map(a => a.full_name).join(' ')}`);
    const sum = !String(b.nickname || '').trim();   // no nickname yet: named by its summary, drawn as one quiet line (C12)
    return { kind: 'bill', b, name, show: sum ? firstSentence(name) : name, sum, no, nums: [b.bill_number, no], nameHay, hay, href: '#/bill/' + enc(billRef(b)), rk: [isAlive(b) ? 0 : 1, isMine(b) ? 0 : 1, h ? Date.parse(h.scheduled_at) : Infinity] };
  });
  const iss = issues.map(i => {
    const name = eCig(i.name), lead = live(i.owner_id) ? advocate(i.owner_id) : null, bs = billsOfIssue(i);
    const nameHay = norm(`${i.name} ${name}`), hay = norm(`${nameHay} ${lead ? lead.full_name : ''} ${bs.map(b => numForms(b.bill_number)).join(' ')}`);
    return { kind: 'issue', i, name, nameHay, hay, lead, n: bs.length, href: '#/issue/' + enc(i.id), rk: [mineIss.has(String(i.id)) ? 0 : 1, bs.some(isAlive) ? 0 : 1, 0] };
  }).sort((x, y) => x.name.localeCompare(y.name));
  const people = (S.advocates || []).filter(a => a.is_active !== false).map(a => {
    const leads = issues.filter(i => i.owner_id === a.id).length, me = S.me && a.id === S.me.id;
    return { kind: 'person', a, name: a.full_name || a.initials, nameHay: norm(`${a.full_name} ${a.initials}`), hay: norm(`${a.full_name} ${a.initials}`), leads, me, href: me ? '#/issues?who=mine' : `#/issues?who=${enc(a.initials)}`, rk: [me ? 0 : 1, 0, 0] };
  }).sort((x, y) => x.name.localeCompare(y.name));
  const cmtes = Object.entries(S.committees || {}).map(([code, c]) => {
    const ch = CHAMBER[c.chamber] || '';
    return { kind: 'cmte', code, c, name: c.name || code, no: code, nums: [code], ch, nameHay: norm(`${code} ${c.name || ''}`), hay: norm(`${code} ${c.name || ''} ${ch} ${c.chair || ''} ${c.vice_chair || ''}`), href: `#/search/committee/${enc(code)}`, rk: [0, 0, 0] };
  }).sort((x, y) => x.name.localeCompare(y.name) || x.ch.localeCompare(y.ch));
  IX = { src: S.bills, n: (S.bills || []).length, at: Date.now(), bills, issues: iss, people, cmtes, taken: new Set((S.bills || []).map(b => bare(b.bill_number))) };
  return IX;
}
const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return 0; };
const codeOf = q => { const t = bare(q); return t && S.committees?.[t] ? t : ''; };

// ---------------------------------------------------------------------------------- the bills nobody on the team tracks (asked of the data layer, after a short pause)
const OTHER = { q: '', items: [], busy: false, failed: false, seq: 0, t: 0 };
function askOther(q, done) {
  if (OTHER.q === q) return;
  OTHER.q = q; OTHER.items = []; OTHER.failed = false; clearTimeout(OTHER.t);
  if (!matchWords(q).length) { OTHER.busy = false; return; }
  OTHER.busy = true; const seq = ++OTHER.seq;
  OTHER.t = setTimeout(() => {
    // a whole number is asked for as the Legislature writes it ("SB5"): the data layer reads "SB 5" as two words and misses SB 5 itself
    Promise.resolve().then(() => DB.searchUntracked(wholeNo(q) || q)).then(r => {
      if (seq !== OTHER.seq) return;
      const taken = index().taken, c = norm(q).replace(/ /g, '');
      OTHER.items = (r || []).filter(x => x && x.bill_number && !taken.has(bare(x.bill_number)))
        .map((r, i) => ({ r, i, k: [bare(r.bill_number).toLowerCase() === c ? 0 : 1, /^(HB|SB)\d/.test(bare(r.bill_number)) ? 0 : 1] }))
        .sort((a, b) => cmp(a.k, b.k) || a.i - b.i).map(x => otherItem(x.r));
    }, () => { if (seq === OTHER.seq) OTHER.failed = true; }).finally(() => { if (seq !== OTHER.seq) return; OTHER.busy = false; if (done) done(); });
  }, 150);
}
const otherItem = r => { const name = eCig(titleCaseTitle(r.title || '')) || spaced(r.bill_number); return { kind: 'other', r, name, show: firstSentence(name), sum: true, no: spaced(r.bill_number), href: `#/search/other/${enc(bare(r.bill_number))}` }; };

/** results(q) -> { ws, bills, issues, people, cmtes, other, busy, failed, total }: every match, best first. */
function results(q) {
  const ws = matchWords(q), nq = norm(q), out = { ws, bills: [], issues: [], people: [], cmtes: [], other: [], busy: false, failed: false, total: 0, order: ORDER };
  if (!ws.length) return out;
  // a whole bill number with no bill of its own ("SB 5"): the closest are the numbers that start with it (SB 50, SB 552), nearest first
  const w = wholeNo(q), near = e => { if (!w || !e.no || e.kind === 'cmte') return [1, 0, 0]; const n = canonNo(e.no); return n.startsWith(w) ? [0, n.length, +n.replace(/\D/g, '') || 0] : [1, 0, 0]; };
  const ix = index(), best = {}, pick = (k, arr) => {
    const r = arr.map((e, i) => (has(e.hay, ws) ? { e, i, t: tierOf(e, nq, ws), n: near(e) } : null)).filter(Boolean)
      .sort((a, b) => (a.t === 0 ? 0 : 1) - (b.t === 0 ? 0 : 1) || cmp(a.n, b.n) || cmp(a.e.rk, b.e.rk) || a.t - b.t || a.i - b.i);
    best[k] = r.length ? Math.min(...r.map(x => x.t)) : 9; return r.map(x => x.e);
  };
  out.bills = pick('bills', ix.bills); out.issues = pick('issues', ix.issues); out.people = pick('people', ix.people); out.cmtes = pick('cmtes', ix.cmtes);
  const cc = codeOf(q); if (cc) out.cmtes = [...out.cmtes.filter(e => e.code === cc), ...out.cmtes.filter(e => e.code !== cc)];
  if (OTHER.q === q) { out.other = OTHER.items; out.busy = OTHER.busy; out.failed = OTHER.failed; } else out.busy = true;
  const c = nq.replace(/ /g, ''); best.other = out.other.some(e => bare(e.no).toLowerCase() === c) ? 0 : out.other.length ? 3 : 9;
  // the group that fits best comes first ("Kevin" is a person before the bills Kevin leads; "HHS" is a committee); a tie keeps ORDER
  out.order = ORDER.map((k, i) => ({ k, i, t: best[k] })).sort((a, b) => a.t - b.t || a.i - b.i).map(x => x.k);
  out.total = out.bills.length + out.issues.length + out.people.length + out.cmtes.length + out.other.length;
  return out;
}

// ---------------------------------------------------------------------------------- one result, drawn the same in the page and under the bar's box
function subOf(e, compact) {
  if (e.kind === 'bill') { const x = infoOf(e.b); return compact ? `${posWords(e.b.position)} · ${x.next.words}` : `${x.next.words} · ${x.status}`; }
  if (e.kind === 'issue') return `Issue · ${e.lead ? `${S.me && e.lead.id === S.me.id ? 'You lead it' : `${String(e.lead.full_name).split(' ')[0]} leads`}` : 'No lead yet'} · ${e.n ? plural(e.n, 'bill', 'bills') : 'No bill this session'}`;
  if (e.kind === 'person') return `${e.me ? 'You · ' : ''}On the team${e.leads ? ` · leads ${plural(e.leads, 'issue', 'issues')}` : ''}`;
  if (e.kind === 'cmte') return `${e.ch ? `${e.ch} committee` : 'Committee'}${e.c.chair ? ` · Chair ${e.c.chair}` : ''}`;
  return `Not tracked · ${kindOf(e.r?.bill_number || e.no)}`;
}
// R-430 C12: the name leads the row on its own line (a nickname at 600; a summary, the bills with no nickname and the bills nobody tracks,
// one quiet line); the number opens the second line, so it always shows and never dangles; the kind's icon only where kinds mix (icon).
function rowHTML(e, q, { id = '', option = false, compact = false, icon = false } = {}) {
  const attrs = option ? ` role="option" id="${id}" aria-selected="false"` : '';
  const no = e.no ? `<span class="sr-no">${hlNo(e.no, q)}</span> · ` : '';
  const right = !compact && e.kind === 'bill' ? `<span class="sr-r">${posPill(e.b)}</span>` : '';
  const num = e.no && (e.kind === 'bill' || e.kind === 'other') ? ` data-no="${esc(bare(e.no))}"` : '';
  return `<a class="sr-row${e.sum ? ' sum' : ''}" href="${esc(e.href)}" data-k="${e.kind}"${num}${attrs}${option ? ' tabindex="-1"' : ''}>${icon ? `<span class="sr-ic" aria-hidden="true">${ic(ICON[e.kind])}</span>` : ''}`
    + `<span class="sr-m"><span class="sr-t"><span class="sr-n">${hl(e.show || e.name, q)}</span></span><span class="sr-s">${no}${right ? `<span class="sr-pw">${esc(posWords(e.b.position))} · </span>` : ''}${esc(subOf(e, compact))}</span></span>${right}</a>`;
}

// ---------------------------------------------------------------------------------- recently opened (the last five, in this tab)
const RK = 'hiphi8_recent';
const meKey = () => String(S.me?.initials || '').toUpperCase();
function recentRead() { try { const o = JSON.parse(sessionStorage.getItem(RK) || '{}'); return Array.isArray(o[meKey()]) ? o[meKey()].filter(x => x && x.k && x.id) : []; } catch { return []; } }
function recentWrite(list) { try { let o = {}; try { o = JSON.parse(sessionStorage.getItem(RK) || '{}') || {}; } catch { /* a fresh one */ } o[meKey()] = list; sessionStorage.setItem(RK, JSON.stringify(o)); } catch { /* it works without */ } }
function thing(x) {
  const ix = index();
  if (x.k === 'bill') { const b = billByRef(String(x.id)); return b && b.tracked !== false ? ix.bills.find(e => e.b.id === b.id) || null : null; }
  if (x.k === 'issue') return ix.issues.find(e => String(e.i.id) === String(x.id)) || null;
  if (x.k === 'cmte') return ix.cmtes.find(e => e.code === x.id) || null;
  if (x.k === 'other') { if (ix.taken.has(bare(x.id))) return null; const name = x.name || spaced(x.id); return { kind: 'other', r: { bill_number: x.id }, name, show: firstSentence(name), sum: true, no: spaced(x.id), href: `#/search/other/${enc(bare(x.id))}` }; }
  return null;
}
const recents = () => recentRead().map(thing).filter(Boolean).slice(0, 5);
const ROUTES = { bill: 'bill', issue: 'issue', 'search/committee': 'cmte', 'search/other': 'other' };
function noteOpened(hash) {
  const m = /^#\/(bill|issue|search\/committee|search\/other)\/([^?/]+)/.exec(hash || ''); if (!m || !S.me) return;
  let id; try { id = decodeURIComponent(m[2]); } catch { return; }
  const k = ROUTES[m[1]]; if (k === 'other') id = bare(id);
  const x = { k, id }; if (k === 'other') { const r = otherRecord(id); x.name = r && r !== 'loading' ? otherItem(r).name : ''; }
  if (!thing(x)) return;
  recentWrite([x, ...recentRead().filter(y => !(y.k === k && String(y.id) === String(id)))].slice(0, 5));
}

// ---------------------------------------------------------------------------------- what was typed is kept for each place in Back's trail
// Typing never changes the address (the frame would draw the page again under the caret); Back to Search finds the words as they were left.
const MEM = new Map();
let popped = false, fresh = true;
const keyNow = () => `${history.state && Number.isInteger(history.state.t8) ? history.state.t8 : ''}|${location.hash}`;
addEventListener('popstate', e => { popped = !!(e.state && Number.isInteger(e.state.t8)); });
addEventListener('hashchange', () => { fresh = !popped; popped = false; try { noteOpened(location.hash); } catch { /* recents are a nicety */ } });
// "/" focuses the page's own big box on Search (the frame would send it to the bar's box)
addEventListener('keydown', e => {
  if (e.key !== '/' || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  const a = document.activeElement, box = document.getElementById('srIn');
  if (!box || !box.getClientRects().length || (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable))) return;
  e.preventDefault(); box.focus(); box.select();
}, true);

// ---------------------------------------------------------------------------------- the results page
const MORE = { q: '', open: new Set() };   // the groups opened in full ("Show all 23") for these words
function pageResultsHTML(q) {
  if (!q) {
    const rs = recents();
    return (rs.length ? `<section class="sr-g" aria-labelledby="sr-g-recent"><h2 class="sr-gh" id="sr-g-recent">Recently opened</h2><ul class="sr-list">${rs.map(e => `<li>${rowHTML(e, '', { icon: true })}</li>`).join('')}</ul></section>` : '')
      + `<p class="sr-hint">Find a bill by its number or name, an issue, someone on the team or a committee. “HB 1523”, “hb1523” and “1523” all find HB 1523.</p>`;
  }
  const g = results(q), none = noneNumbered(q, g);
  if (!g.ws.length) return `<p class="sr-hint">Keep typing: a word of two letters or more.</p>`;
  if (!g.total) return g.busy ? `<p class="sr-hint" aria-busy="true">Looking…</p>` : `<div class="sr-none">${quiet(none ? `No bill numbered ${none}.` : `Nothing found for “${q}”.`, { icon: 'search' })}<p class="sr-hint">${none ? 'Check the number.' : 'Check the number, or try fewer words.'}${g.failed ? ' The bills nobody tracks could not be searched just now.' : ''}</p></div>`;
  if (MORE.q !== q) { MORE.q = q; MORE.open = new Set(); }
  return (none ? `<p class="sr-nonum">${ic('info')}<span><b>No bill numbered ${esc(none)}.</b> These are the closest.</span></p>` : '') + g.order.map(k => {
    const list = g[k]; if (!list.length) return '';
    const all = MORE.open.has(k), cap = all ? 200 : CAP_PAGE[k], shown = list.slice(0, cap);
    const more = list.length > shown.length ? `<p class="sr-more">${btn({ label: all ? `Show ${list.length - shown.length} more` : `Show all ${list.length}`, kind: 'link', act: `more-${k}`, icon: 'chevron-down' })}</p>` : '';
    return `<section class="sr-g" aria-labelledby="sr-g-${k}"><h2 class="sr-gh" id="sr-g-${k}">${TITLE[k]} <span class="count">${list.length}${k === 'other' && list.length >= 40 ? '+' : ''}</span></h2>`
      + `<ul class="sr-list">${shown.map(e => `<li>${rowHTML(e, q)}</li>`).join('')}</ul>${more}</section>`;
  }).join('');
}
// a whole bill number that no result carries, once every group has answered: "SB 5" (spaced, for the words), else ''
function noneNumbered(q, g = results(q)) {
  const w = wholeNo(q); if (!w || g.busy) return '';
  return [...g.bills, ...g.other].some(e => sameNo(e.no, w)) ? '' : spaced(w);
}
// the line under the box (read out as it changes); "No bill numbered SB 5." is said there too, for those who hear the page, and shown once, above the results
const countHTML = q => { if (!q) return ''; const g = results(q); if (!g.ws.length) return ''; const none = noneNumbered(q, g); return g.total ? `${none ? `<span class="vh">No bill numbered ${esc(none)}. </span>` : ''}${plural(g.total, 'result', 'results')}${g.busy ? ' so far' : ''}` : g.busy ? 'Looking…' : esc(none ? `No bill numbered ${none}.` : 'No results'); };

function searchPage(route, ctx) {
  forget();   // the page draws: read the bills as they are now (a write since the last search shows at once)
  const key = keyNow(); if (fresh) { MEM.delete(key); fresh = false; }
  const q = (MEM.has(key) ? MEM.get(key) : route.q.get('q') || '').slice(0, 200), t = q.trim();
  return {
    title: t ? `Search: ${t}` : 'Search', name: 'Search',
    html: `<div class="wrap reading search"><header class="sr-head"><h1 class="page-h">Search</h1>`
      + `<form class="sr-box" id="srForm" role="search" action="#"><label class="vh" for="srIn">Search bills, issues, people and committees</label>${ic('search')}`
      + `<input id="srIn" type="search" value="${esc(q)}" placeholder="A bill number, a name, an issue or a person" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-describedby="srCount" aria-keyshortcuts="/">`
      + `<button class="sr-x" type="button" id="srClear" aria-label="Clear the search"${q ? '' : ' hidden'}>${ic('x')}</button></form>`
      + `<p class="sr-count" id="srCount" aria-live="polite">${countHTML(t)}</p></header>`
      + `<div class="sr-res" id="srRes">${pageResultsHTML(t)}</div></div>`,
    bind(root) {
      const input = root.querySelector('#srIn'), res = root.querySelector('#srRes'), count = root.querySelector('#srCount'), clear = root.querySelector('#srClear');
      if (!input || !res) return;
      const rows = () => [...res.querySelectorAll('a.sr-row')];
      const draw = () => {
        const v = input.value.trim(), had = document.activeElement && res.contains(document.activeElement) ? document.activeElement.getAttribute('href') : '';
        res.innerHTML = pageResultsHTML(v); count.innerHTML = countHTML(v); clear.hidden = !input.value;
        if (had) { const a = rows().find(x => x.getAttribute('href') === had); if (a) a.focus({ preventScroll: true }); }
      };
      const later = () => { if (input.isConnected) draw(); };
      const run = () => { MEM.set(keyNow(), input.value); const v = input.value.trim(); draw(); askOther(v, later); const bar = document.getElementById('findIn'); if (bar && document.activeElement !== bar) bar.value = input.value; };
      // Enter: the first result, or for a whole bill number the bill with that number; while the bills nobody tracks are still being
      // asked for, it waits for them; a number nothing carries stays here, where the page says so (pickOf)
      const open = () => {
        const v = input.value.trim(); if (!v) return;
        const a = pickOf(v, rows()); if (a) { ctx.go(a.getAttribute('href')); return; }
        if (!(OTHER.busy && OTHER.q === v)) return;
        const wait = setInterval(() => { if (OTHER.q !== v || !input.isConnected) return clearInterval(wait); if (!OTHER.busy) { clearInterval(wait); const b = pickOf(v, rows()); if (b) ctx.go(b.getAttribute('href')); } }, 50);
      };
      input.addEventListener('input', run);
      root.querySelector('#srForm').addEventListener('submit', e => { e.preventDefault(); open(); });
      input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { const a = rows()[0]; if (a) { e.preventDefault(); a.focus(); } }
        else if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; run(); }
      });
      clear.addEventListener('click', () => { input.value = ''; run(); input.focus(); });
      res.addEventListener('keydown', e => {
        const list = rows(), i = list.indexOf(document.activeElement);
        if (i < 0) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); (list[i + 1] || list[i]).focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); if (i > 0) list[i - 1].focus(); else input.focus(); }
        else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); (e.key === 'Home' ? list[0] : list[list.length - 1]).focus(); }
        else if (e.key === 'Escape') { e.preventDefault(); input.focus(); }
        else if ((e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && e.key !== ' ') || e.key === 'Backspace') input.focus();   // typing goes back to the box
      });
      res.addEventListener('click', e => {
        const b = e.target.closest('[data-act^="more-"]'); if (!b) return;
        e.preventDefault(); const k = b.dataset.act.slice(5), v = input.value.trim(), first = (results(v)[k] || [])[CAP_PAGE[k]];
        if (MORE.q !== v) { MORE.q = v; MORE.open = new Set(); } MORE.open.add(k); draw();
        const a = first && rows().find(x => x.getAttribute('href') === first.href); if (a) a.focus(); else input.focus();
      });
      if (input.value.trim()) askOther(input.value.trim(), later);
      const bar = document.getElementById('findIn'); if (bar && document.activeElement !== bar) bar.value = input.value;
      // the box takes the focus on arrival, unless the frame has just put it back on the result that was opened (after Back)
      setTimeout(() => { const a = document.activeElement; if (!input.isConnected || (a && res.contains(a)) || (a && a.id === 'findIn')) return; input.focus({ preventScroll: true }); const n = input.value.length; try { input.setSelectionRange(n, n); } catch { /* search boxes may refuse */ } }, 0);
    },
  };
}

// ---------------------------------------------------------------------------------- a committee (#/search/committee/<CODE>)
const NEXT_RANK = { hearing: 0, soon: 1, waiting: 2 };
function committeePage(code, ctx) {
  const c = S.committees?.[code] || S.committees?.[bare(code)]; if (!c) return null;
  const k = c.code || bare(code), ch = CHAMBER[c.chamber] || '';
  const ours = (S.bills || []).filter(b => b.tracked !== false && isAlive(b) && (placeOf(b).cmte.codes || []).includes(k)).map(b => infoOf(b))
    .sort((x, y) => (NEXT_RANK[x.next.kind] ?? 3) - (NEXT_RANK[y.next.kind] ?? 3) || (x.next.t ?? Infinity) - (y.next.t ?? Infinity) || billNo(x.b).localeCompare(billNo(y.b), 'en', { numeric: true }));   // a hearing first, then the ones at risk, then by number
  const now = Date.now(), sits = new Map();
  for (const h of S.hearings || []) {
    if (h.status !== 'scheduled' || Date.parse(h.scheduled_at) <= now || !String(h.committee || '').split('/').includes(k)) continue;
    const key = `${h.scheduled_at}|${h.room || ''}`; if (!sits.has(key)) sits.set(key, { h, n: 0 }); sits.get(key).n++;
  }
  const hs = [...sits.values()].sort((a, b) => a.h.scheduled_at.localeCompare(b.h.scheduled_at));
  const when = t => new Date(t).toLocaleString('en-US', { timeZone: 'Pacific/Honolulu', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const html = `<div class="wrap search sr-sub">${backBar(ctx)}<p class="kick">${esc(ch ? `${ch} committee` : 'Committee')}</p><h1 class="page-h">${esc(c.name || k)} <span class="bn-no">· ${esc(k)}</span></h1>`
    + `<div class="sr-facts">${kv([['Chair', esc(c.chair || 'None listed')], ['Vice chair', esc(c.vice_chair || 'None listed')]])}</div>`
    + section('Our bills in this committee now', ours.length ? `<div class="bl-rows" style="${rowsStyle(ours)}">${ours.map(x => billRowHTML(x)).join('')}</div>` : quiet('None of the team’s bills is in this committee now.'), { count: ours.length })
    + section('Coming hearings', hs.length ? `<ul class="sr-hear">${hs.map(s => `<li>${ic('calendar')}<span>${esc(when(s.h.scheduled_at))}${s.h.room ? ` · ${esc(s.h.room)}` : ''} · ${esc(plural(s.n, 'of our bills', 'of our bills').replace(/^1 of our bills$/, 'one of our bills'))}</span></li>`).join('')}</ul>` : quiet('No hearing is scheduled.'), { count: hs.length })
    + `</div>`;
  return { title: `${c.name || k} (${k})`, name: c.name || k, html };
}

// ---------------------------------------------------------------------------------- a bill nobody on the team tracks (#/search/other/<NUMBER>)
const OB = new Map();
function otherRecord(num) {
  const k = bare(num), snap = (S.snapshot?.index || []).find(x => bare(x.bill_number) === k);
  if (snap) return snap;
  if (!OB.has(k)) { OB.set(k, 'loading'); Promise.resolve().then(() => DB.untrackedBill(k)).then(r => OB.set(k, r || null), () => OB.set(k, null)).finally(() => { if (OTHER_CTX && location.hash.startsWith('#/search/other/')) OTHER_CTX.refresh(); }); }
  return OB.get(k);
}
let OTHER_CTX = null;
function otherPage(num, ctx) {
  const k = bare(num); if (!/^[A-Z]{1,4}\d{1,5}$/.test(k)) return null;
  OTHER_CTX = ctx;
  const ours = billByRef(k);
  if (ours && ours.tracked !== false) return { title: billNo(ours), html: `<div class="wrap reading search sr-sub">${backBar(ctx)}<h1 class="page-h">${esc(spaced(k))}</h1><p class="lede">The team tracks this bill.</p><p class="acts">${btn({ label: `Open ${billNo(ours)}`, kind: 'quiet', href: '#/bill/' + enc(billRef(ours)), icon: 'arrow-right' })}</p></div>` };
  const r = otherRecord(k);
  if (r === 'loading') return { title: spaced(k), html: `<div class="wrap reading search sr-sub" aria-busy="true">${backBar(ctx)}<h1 class="page-h">${esc(spaced(k))}</h1>${quiet('Looking for the bill…', { icon: 'clock' })}</div>` };
  if (!r) return { title: spaced(k), html: `<div class="wrap reading search sr-sub">${backBar(ctx)}<h1 class="page-h">${esc(spaced(k))}</h1>${quiet('There is no bill with that number this session.', { icon: 'search' })}</div>` };
  const it = otherItem(r), url = capitolUrl({ bill_number: k, session_year: r.session_year, state_url: r.state_url });
  const html = `<div class="wrap reading search sr-sub">${backBar(ctx)}<p class="kick">${esc(kindOf(k))} · not tracked</p><h1 class="page-h">${esc(it.name)} <span class="bn-no">· ${esc(spaced(k))}</span></h1>`
    + (r.description ? `<p class="lede">${esc(eCig(r.description))}</p>` : '')
    + `<p class="sr-note">Nobody on the team tracks this bill. Tracking it gives it a place on Bills and in its issue.</p>`
    + `<p class="acts">${btn({ label: 'Track it in staff7', kind: 'quiet', href: ctx.staff7(`#/search/other/${enc(k)}`), icon: 'arrow-right' })}`
    + `${/^https?:\/\//.test(url || '') ? btn({ label: 'The bill on the Capitol site', kind: 'link', href: url, newTab: true }) : ''}</p></div>`;
  return { title: `${spaced(k)} · not tracked`, name: spaced(k), html };
}

/** page(route, ctx): #/search, #/search/committee/<CODE>, #/search/other/<NUMBER> */
export function page(route, ctx) {
  const [kind, id] = route.parts;
  if (!kind) return searchPage(route, ctx);
  if (kind === 'committee' && id) return committeePage(id, ctx);
  if (kind === 'other' && id) return otherPage(id, ctx);
  return null;
}

// ---------------------------------------------------------------------------------- the bar's box: the same results under it, fewer of each
const BAR = { input: null, panel: null, ctx: null, act: -1, q: null };
const onSearch = () => /^#\/search(\?|$)/.test(location.hash) && !!document.getElementById('srIn');
function barHTML(q) {
  let groups = [], i = 0;
  const opt = (e, qq) => rowHTML(e, qq, { id: `fp-${i++}`, option: true, compact: true, icon: !qq });   // the kind's icon only in Recently opened, where kinds mix
  if (!q) {
    const rs = recents(); if (!rs.length) return '';
    groups.push(`<div role="group" aria-labelledby="fp-g-r"><p class="fp-gh" id="fp-g-r" role="presentation">Recently opened</p>${rs.map(e => opt(e, '')).join('')}</div>`);
    return `<div class="fp">${groups.join('')}</div>`;
  }
  const g = results(q);
  if (!g.ws.length) return '';
  for (const k of g.order) { const list = g[k].slice(0, CAP_BAR[k]); if (list.length) groups.push(`<div role="group" aria-labelledby="fp-g-${k}"><p class="fp-gh" id="fp-g-${k}" role="presentation">${TITLE[k]}</p>${list.map(e => opt(e, q)).join('')}</div>`); }
  const all = `<a class="fp-all" role="option" id="fp-${i++}" tabindex="-1" aria-selected="false" href="#/search?q=${enc(q)}">${ic('search')}<span>${g.total ? `See all ${plural(g.total, 'result', 'results')}${g.busy ? '' : ''}` : g.busy ? 'Looking…' : `Nothing found for “${esc(q)}”`}</span></a>`;
  return `<div class="fp">${groups.join('')}${all}</div>`;
}
function barShow() {
  const { input, panel } = BAR; if (!input || !panel) return;
  if (onSearch()) { barClose(); return; }
  const q = input.value.trim(), html = document.activeElement === input ? barHTML(q) : '';
  if (!html) { barClose(); return; }
  panel.innerHTML = html; panel.hidden = false; input.setAttribute('aria-expanded', 'true'); BAR.act = -1; input.removeAttribute('aria-activedescendant');
}
function barClose() { const { input, panel } = BAR; if (!panel) return; panel.hidden = true; panel.innerHTML = ''; BAR.act = -1; if (input) { input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); } }
function barMove(d) {
  const opts = [...BAR.panel.querySelectorAll('[role="option"]')]; if (!opts.length) return;
  BAR.act = BAR.act < 0 ? (d > 0 ? 0 : opts.length - 1) : (BAR.act + d + opts.length) % opts.length;
  opts.forEach((o, i) => { const on = i === BAR.act; o.setAttribute('aria-selected', on ? 'true' : 'false'); o.classList.toggle('on', on); });
  BAR.input.setAttribute('aria-activedescendant', opts[BAR.act].id); opts[BAR.act].scrollIntoView({ block: 'nearest' });
}
/** bindBox({ input, panel, form, ctx }): the frame hands over the bar's box once, when it draws the bar. */
export function bindBox({ input, panel, form, ctx }) {
  if (!input || !panel) return;
  Object.assign(BAR, { input, panel, ctx });
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', panel.id || 'findPanel');
  panel.setAttribute('role', 'listbox'); panel.setAttribute('aria-label', 'Suggestions');
  panel.addEventListener('mousedown', e => e.preventDefault());   // a click on a suggestion keeps the box's focus until the link opens
  panel.addEventListener('click', e => { if (e.target.closest('a[href]')) { barClose(); setTimeout(() => input.blur(), 0); } });
  const later = () => { if (document.activeElement === input) barShow(); };
  input.addEventListener('input', () => {
    if (onSearch()) { const box = document.getElementById('srIn'); box.value = input.value; box.dispatchEvent(new Event('input')); return; }   // on Search the page's own list answers
    barShow(); askOther(input.value.trim(), later);
  });
  input.addEventListener('focus', () => { forget(); barShow(); if (input.value.trim()) askOther(input.value.trim(), later); });   // a new search reads the bills as they are now
  input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) barClose(); }, 0));
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (panel.hidden) barShow(); if (!panel.hidden) { e.preventDefault(); barMove(e.key === 'ArrowDown' ? 1 : -1); } }
    else if (e.key === 'Escape') { if (!panel.hidden) { e.preventDefault(); barClose(); } else if (input.value) { e.preventDefault(); input.value = ''; } }
    else if (e.key === 'Enter' && !e.isComposing) {
      const q = input.value.trim(), box = onSearch() && document.getElementById('srIn');
      if (box) { e.preventDefault(); const a = pickOf(q, [...document.querySelectorAll('#srRes a.sr-row')]); if (a) ctx.go(a.getAttribute('href')); return; }
      const opts = panel.hidden ? [] : [...panel.querySelectorAll('[role="option"]')];
      const pick = opts[BAR.act] || pickOf(q, opts.filter(o => !o.classList.contains('fp-all')));   // a row picked with the arrows opens as it is
      if (pick) { e.preventDefault(); barClose(); input.blur(); ctx.go(pick.getAttribute('href')); }
      // nothing to pick, or a whole bill number no row carries ("SB 5"): the form goes to the results page (the frame's submit), which says so
    }
  });
  addEventListener('hashchange', () => { barClose(); });
}
