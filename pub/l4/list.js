// Look 4 (R-412): the list of every bill (J6; the #/allbills route). One row for a bill everywhere (the kit's billRow); the group that needs
// people first (a hearing scheduled), the others folded with their counts. Data, filters, the address (#/allbills?topic=&position=&stands=&q=&session=)
// and the search are today's pub/allbills.js, re-drawn: its module keeps them private, so the same rules are kept here (STANDS and standOf from core.js,
// matchAll from find.js, the loading in slices of 1,000 rows and of 60 hearings). Search and the three filters sit behind the hero's Filters button
// (and its search button), as today's phone page keeps them behind one button.
import { S, D, DEMO, app, esc, icon, nick, stopOf, STANDS, standOf, followYear, findBill, supa, issuesOf, timed } from '../core.js';
import { topicOf } from '../topics.js';
import { byUrgency, numCmp } from '../mybills.js';
import { ensureHearings, matchAll } from '../find.js';
import { loadMarks } from '../art.js';
import { t } from '../i18n.js';
import { hero, heroTop, roundButton, sectionHead, billRow, quietLink } from './kit.js';

await loadMarks();   // issue marks, practice copy only for now
const A = S.l4ab ??= { yr: 0, rows: null, busy: false, err: '', q: '', topic: '', pos: '', stand: '', fOpen: false, all: {}, open: {}, topics: new Map(), grp: new Map() };
const FIRST = 8;   // rows of the open group before "Show all"
const hasPos = b => !!b.hiphi_position && b.hiphi_position !== 'monitor';
const GROUPS = STANDS.map(s => [s.key, s.word]);
const posThenNum = l => l.sort((a, b) => hasPos(b) - hasPos(a) || numCmp(a, b));
// A hearing group reads soonest testimony deadline first (J6), then hearings whose testimony time has passed, by hearing time.
const hearKey = b => { const h = stopOf(b).hearing, d = Date.parse(h?.testimony_deadline || ''), now = Date.now(); return d > now ? [0, d] : [1, Date.parse(h?.scheduled_at || '') || Infinity]; };
const byHearing = l => l.sort((a, b) => { const x = hearKey(a), y = hearKey(b); return x[0] - y[0] || x[1] - y[1] || numCmp(a, b); });
// A bill on no issue has no mark: a sand disc with a page keeps its row lined up with the others (J6).
const row = b => { const h = billRow(b); return h.includes('l4-mark') ? h : h.replace('<span class="l4-row-text">', `<span class="l4-mark"><span class="l4l-doc" aria-hidden="true">${icon('file-text', { size: 22 })}</span></span><span class="l4-row-text">`); };
const ORDER = { hear: byHearing, wait: byUrgency, vote: posThenNum, passed: posThenNum, law: posThenNum, dead: posThenNum };

async function fetchYear(yr) {
  if (DEMO) return D.bills.filter(b => b.hiphi_position && (!b.session_year || +b.session_year === yr));
  const sb = await supa(), out = [];   // Supabase stops at 1,000 rows without saying so
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('public_all_bills').select('*').eq('session_year', yr).not('hiphi_position', 'is', null).order('id').range(from, from + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) return out;
  }
}
function load(yr) {
  if (A.busy || (A.yr === yr && (A.rows || A.err))) return;
  A.busy = true; A.err = ''; A.yr = yr;
  const work = (async () => {
    const rows = await fetchYear(yr), parts = []; for (let k = 0; k < rows.length; k += 60) parts.push(rows.slice(k, k + 60));
    await Promise.all(parts.map(ensureHearings));   // without its hearing a moving bill would read "waiting"
    for (const b of rows) if (!findBill(b.id)) S.extra[b.id] = b;
    A.rows = rows; A.topics.clear(); A.grp.clear();
  })();
  timed(work, 20000).catch(e => { console.error(e); A.err = 'failed'; }).finally(() => { A.busy = false; app.render(); });
  work.then(() => { if (A.err && A.yr === yr) { A.err = ''; app.render(); } }, () => {});
}

// ---- filters and the address ----
function topicsOf(b) {
  let x = A.topics.get(b.id);
  if (!x) { const iss = issuesOf(b); x = [...new Set(iss.length ? iss.flatMap(i => i.categories || [i.category]) : [topicOf(b)?.key].filter(Boolean))]; A.topics.set(b.id, x = x.length ? x : ['other']); }
  return x;
}
const standOfB = b => { let g = A.grp.get(b.id); if (!g) A.grp.set(b.id, g = standOf(b)); return g; };
const posKey = b => { const p = b.hiphi_position || ''; return /support/.test(p) ? 'support' : /oppose/.test(p) ? 'oppose' : p === 'neutral' ? 'neutral' : 'monitor'; };
const FACETS = [
  ['topic', 'Topic', () => [['', 'All topics'], ...(S.cats || []).map(c => [c.key, c.name]), ['other', 'Other bills']], (b, v) => topicsOf(b).includes(v)],
  ['pos', 'HIPHI’s position', () => [['', 'All positions'], ['side', 'Supports, opposes or comments'], ['support', 'Supports'], ['oppose', 'Opposes'], ['neutral', 'Comments'], ['monitor', 'Watching only']], (b, v) => v === 'side' ? hasPos(b) : posKey(b) === v],
  ['stand', 'Where it stands', () => [['', 'Anywhere'], ...GROUPS], (b, v) => standOfB(b) === v],
];
const activeN = () => FACETS.filter(([k]) => A[k]).length;
const ADDR = [['q', 'q'], ['topic', 'topic'], ['pos', 'position'], ['stand', 'stands']], POS_V = ['side', 'support', 'oppose', 'neutral', 'monitor'], STAND_V = GROUPS.map(([k]) => k);
let lastQs = null;
function readAddr() {
  const qs = String(location.hash || '').split('?').slice(1).join('?'); if (qs === lastQs) return; lastQs = qs;
  const p = new URLSearchParams(qs), v = k => (p.get(k) || '').trim();
  A.q = v('q').slice(0, 80); A.topic = /^[a-z0-9_-]{1,40}$/i.test(v('topic')) ? v('topic').toLowerCase() : '';
  A.pos = POS_V.includes(v('position')) ? v('position') : ''; A.stand = STAND_V.includes(v('stands')) ? v('stands') : '';
  const yr = +v('session'); A.addrYr = yr >= 2020 && yr <= followYear() ? yr : 0; A.all = {};
  A.fOpen = !!(A.q || activeN());
}
function writeAddr() {
  const p = new URLSearchParams(); for (const [k, name] of ADDR) { const x = String(A[k] || '').trim(); if (x) p.set(name, x); }
  const yr = A.yr || followYear(); if ([...p.keys()].length || yr !== followYear()) p.set('session', String(yr));
  const qs = p.toString().replace(/\+/g, '%20'); lastQs = qs;
  if (!/^#\/allbills(\?|$)/.test(location.hash) || location.hash === '#/allbills' + (qs ? '?' + qs : '')) return;
  try { history.replaceState(history.state, '', '#/allbills' + (qs ? '?' + qs : '')); } catch { /* ignore */ }
}
let qMemo = { q: null, rows: null, ids: null };
function qIds() { const q = A.q.trim(); if (!q) return null; if (qMemo.q !== q || qMemo.rows !== A.rows) qMemo = { q, rows: A.rows, ids: new Set(matchAll(A.rows || [], q).map(b => b.id)) }; return qMemo.ids; }
const matches = (b, skip) => (!qIds() || qIds().has(b.id)) && FACETS.every(([k, , , test]) => k === skip || !A[k] || test(b, A[k]));
const shown = () => (A.rows || []).filter(b => matches(b));
const asked = () => !!A.q.trim() || activeN() > 0;

// ---- drawing ----
const filtersHTML = () => `<div class="l4l-q"><label class="sr" for="l4l-q">${esc(t('Search these bills'))}</label>${icon('search', { size: 20 })}<input id="l4l-q" type="search" placeholder="${esc(t('Name or number'))}" value="${esc(A.q)}" autocomplete="off" enterkeyhint="search"></div>
  ${FACETS.map(([k, label, opts, test]) => { const base = (A.rows || []).filter(b => matches(b, k));
    return `<div class="l4l-f"><label for="l4l-f-${k}">${esc(t(label))}</label><select id="l4l-f-${k}" data-l4l-f="${k}">${opts().map(([v, w]) => { const n = v ? base.filter(b => test(b, v)).length : base.length;
      return `<option value="${esc(v)}"${A[k] === v ? ' selected' : ''}${n || A[k] === v ? '' : ' disabled'}>${esc(w)} (${n})</option>`; }).join('')}</select></div>`; }).join('')}
  ${asked() ? `<button type="button" class="l4-quiet" data-l4l-clear>${esc(t('Clear the search and filters'))}</button>` : ''}`;
const ahead = b => { const h = stopOf(b).hearing; return h ? new Date(h.scheduled_at) - Date.now() : Infinity; };
function groupsHTML() {
  const list = shown(), by = Object.fromEntries(GROUPS.map(([k]) => [k, []]));
  for (const b of list) by[standOfB(b)].push(b);
  if (!list.length) return `<p class="l4l-none">${esc(A.q.trim() ? t('No bill matches “{q}”', { q: A.q.trim() }) : asked() ? t('No bill fits these filters') : t('No bills here yet'))}</p>`;
  const groups = GROUPS.filter(([k]) => by[k].length), on = asked();
  return groups.map(([k, title], gi) => {
    const rows = ORDER[k](by[k]), n = rows.length, first = gi === 0 && k !== 'dead', cut = A.all[k] || !first ? rows : rows.slice(0, FIRST);
    let sub = '';
    if (k === 'hear') {   // "34 in the next 7 days, 4 later": how many are close, as today's list says it
      const wk = rows.filter(b => { const x = ahead(b); return x >= 0 && x < 7 * 864e5; }).length, heard = rows.filter(b => ahead(b) < 0).length, later = n - wk - heard;
      sub = [wk ? t('{n} in the next 7 days', { n: wk }) : '', later ? t('{n} later', { n: later }) : '', heard ? t('{n} heard, waiting for the decision', { n: heard }) : ''].filter(Boolean).join(', ');
    }
    const items = `<div class="l4-list">${cut.map(row).join('')}</div>${cut.length < n ? `<button type="button" class="l4l-all" data-l4l-all="${k}">${esc(t('Show all {n}', { n }))}${icon('chevron-right', { size: 20 })}</button>` : ''}`;
    if (first) return `<section class="l4-section l4l-sec">${sectionHead(`${title} · ${n}`, sub)}${items}</section>`;
    return `<details class="l4l-fold" data-l4l-g="${k}"${on || A.open[k] ? ' open' : ''}><summary><span class="l4-row-text"><span class="l4-row-t">${esc(title)} · ${n}</span></span><span class="l4-chev">${icon('chevron-down', { size: 20 })}</span></summary>${sub ? `<p class="l4l-sub">${esc(sub)}</p>` : ''}${items}</details>`;
  }).join('');
}
const countLine = yr => { const n = A.rows.length; return asked() ? t('{yr} session · {a} of {n} bills', { yr, a: shown().length, n }) : t('{yr} session · {n} bills', { yr, n }); };
const top = () => { const prev = history.state?.prev; return heroTop({ back: { href: prev && !/^#\/allbills/.test(prev) ? prev : '#/find', label: t('Back') }, right: roundButton('search', t('Search the bills'), { 'data-l4l-search': 1 }) }); };

function render() {
  readAddr();
  const yr = A.addrYr || followYear(), now = followYear(); load(yr);
  if (A.rows && A.yr === yr) writeAddr();
  const shell = (sub, body) => `<div class="l4l">${hero({ top: top(), body: `<h1 class="l4-h1 l4l-h1">${esc(t('Every bill HIPHI tracks'))}</h1>${sub}` })}<div class="l4l-main">${body}</div></div>`;
  if (A.err && !A.rows) return shell('', `<p class="l4l-none">${esc(t('We couldn’t load the bills.'))}</p><button type="button" class="l4-second" data-l4l-retry>${esc(t('Try again'))}</button>`);
  if (!A.rows || A.yr !== yr) return shell('', `<p class="l4l-none" role="status">${esc(t('Loading the bills'))}</p>`);
  const n = A.rows.length;
  const sub = n ? `<div class="l4l-sub-row"><span class="l4l-count" id="l4l-count" aria-live="polite">${esc(countLine(yr))}</span><button type="button" class="l4l-fbtn" data-l4l-fbtn aria-expanded="${A.fOpen}" aria-controls="l4l-filters">${icon('sliders-horizontal', { size: 18 })}<span>${esc(t('Filters'))}${activeN() ? ` · ${activeN()}` : ''}</span></button></div>`
    : `<p class="l4-lede">${esc(yr < now ? t('HIPHI didn’t track {yr} bills on this tracker.', { yr }) : t('HIPHI hasn’t added its {yr} bills yet.', { yr }))}</p>`;
  const newer = yr < now ? `<p class="l4l-newer">${quietLink(t('See the {yr} bills', { yr: now }), { href: '#/allbills' })}</p>` : '';
  return shell(sub, `${n ? `<div class="l4l-filters" id="l4l-filters"${A.fOpen ? '' : ' hidden'}>${filtersHTML()}</div>` : ''}${newer}<div id="l4l-list">${n ? groupsHTML() : ''}</div>
    ${n ? `<p class="l4l-end">${quietLink(t('What the labels mean'), { href: '#/help/where-a-bill-stands' })}</p>` : ''}`);
}
function redraw(keepFocus) {
  writeAddr(); const box = document.getElementById('l4l-list'); if (!box) return;
  box.innerHTML = groupsHTML(); wireList(box);
  const f = document.getElementById('l4l-filters'); if (f) { const had = document.activeElement?.id; f.innerHTML = filtersHTML(); wireFilters(f); if (keepFocus && had) document.getElementById(had)?.focus(); }
  const c = document.getElementById('l4l-count'); if (c) c.textContent = countLine(A.yr);
  const fb = document.querySelector('[data-l4l-fbtn] span'); if (fb) fb.textContent = `${t('Filters')}${activeN() ? ` · ${activeN()}` : ''}`;
}
const clearAll = () => { A.q = ''; for (const [k] of FACETS) A[k] = ''; A.all = {}; };
let timer = 0;
function wireFilters(root) {
  root.querySelectorAll('[data-l4l-f]').forEach(el => el.addEventListener('change', () => { A[el.dataset.l4lF] = el.value; A.all = {}; redraw(true); }));
  root.querySelector('[data-l4l-clear]')?.addEventListener('click', () => { clearAll(); redraw(); document.getElementById('l4l-q')?.focus(); });
  const q = root.querySelector('#l4l-q'); if (q) q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { A.q = q.value; A.all = {}; redraw(true); }, 150); });
}
function wireList(root) {
  root.querySelectorAll('[data-l4l-all]').forEach(el => el.onclick = () => { A.all[el.dataset.l4lAll] = true; redraw(); });
  root.querySelectorAll('[data-l4l-g]').forEach(el => el.addEventListener('toggle', () => { A.open[el.dataset.l4lG] = el.open; }));
}
function wire() {
  const main = document.getElementById('main') || document;
  main.querySelector('[data-l4l-retry]')?.addEventListener('click', () => { A.err = ''; A.yr = 0; app.render(); });
  const f = document.getElementById('l4l-filters'), open = on => { A.fOpen = on; if (f) f.hidden = !on; main.querySelector('[data-l4l-fbtn]')?.setAttribute('aria-expanded', String(on)); };
  main.querySelector('[data-l4l-fbtn]')?.addEventListener('click', () => { open(!A.fOpen); if (A.fOpen) f.querySelector('input,select')?.focus(); });
  main.querySelector('[data-l4l-search]')?.addEventListener('click', () => { if (f) { open(true); document.getElementById('l4l-q')?.focus(); } });
  if (f) wireFilters(f);
  const list = document.getElementById('l4l-list'); if (list) wireList(list);
}
export default { tab: 'find', tabs: true, title: () => 'Every bill HIPHI tracks', ownTop: true, render, wire };
