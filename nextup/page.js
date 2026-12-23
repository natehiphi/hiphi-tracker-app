// What the full pages share: how a page is drawn and kept steady, the quiet margin with the way back, and the count sheet that shows where legislators stand.
import * as M from './m.js';
import * as A from './act.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const sign = x => [x.tagName, x.dataset.do, x.dataset.a, x.dataset.b, x.dataset.key, x.dataset.draft].join();

// Draws a page into its section: the margin and what stands beside it. Drawn again after every change, so the scroll, the control in use and the cursor stay where they are.
function draw(el, side, html, after) {
  if (!$('.pg', el)) { el.innerHTML = '<div class="pg"><div class="pg-side"></div><div class="pg-in"></div></div>'; const b = $('.pg', el); b.addEventListener('scroll', () => el.classList.toggle('pg-above', b.scrollTop > 2), { passive: true }); }
  const f = document.activeElement, had = el.contains(f) ? { s: sign(f), h: f.tagName === 'H1', at: f.selectionStart, to: f.selectionEnd } : null, b = $('.pg', el), y = b.scrollTop;
  const l = $('.pg-side', el), r = $('.pg-in', el); if (l.innerHTML !== side) l.innerHTML = side; r.innerHTML = html; $$('textarea', r).forEach(K.grow); if (after) after(r); b.scrollTop = y;
  if (had && !el.contains(document.activeElement)) { const t = had.h ? $('h1', el) : $$('button, a, input, textarea, select', el).find(x => sign(x) === had.s); if (t) { if (had.h) t.tabIndex = -1; t.focus({ preventScroll: true }); if (had.at != null && t.setSelectionRange && t.type !== 'number') try { t.setSelectionRange(had.at, had.to); } catch (e) { /* not a field with words */ } } }
}
// The margin of a page: back to where you came from, and the page's own address to send to somebody. No address to give, no button.
const back = list => `<button type="button" class="pg-back" ${does('pageback')}>${line('back', 24, 3.2)}<span>${esc(APP.before() || list).replace(/^([HS]B) /, '$1&nbsp;')}</span></button>`;
const link = () => { const a = APP.link(); return a ? `<button type="button" class="pg-link p-copy" ${does('copy', a)}><i>${line('link', 24, 2.6)}</i>Copy link</button>` : ''; };

// ---------- the count sheet ----------
// Five places in a row, from yes to no. Where the tile stands is the answer, and the tile says it in words; its tint only helps. One press on another place moves it.
const FIVE = [2, 1, 0, -1, -2], NAME = v => M.STANCE[v];
const heads = first => `<div class="ct-row ct-head"><span class="ct-who">${first || ''}</span><div class="ct" aria-hidden="true">${FIVE.map(v => `<b>${NAME(v)}</b>`).join('')}</div></div>`;
const track = (n, id) => { const x = M.stance(n, id), now = x ? x.v : 0, i = FIVE.indexOf(now), who = (M.legislator(id) || { name: 'This legislator' }).name;
  return `<div class="ct" role="group" aria-label="${esc(who)} on ${esc(n)}">${FIVE.map(v => `<button type="button" class="s${v < 0 ? 'n' : 'y'}${Math.abs(v)}" aria-pressed="${v === now}" title="${NAME(v)}" aria-label="${NAME(v)}, ${esc(who)}, ${esc(n)}" ${does('stance', `${n}|${id}`, v)}><span>${v === now ? NAME(v) : ''}</span></button>`).join('')}${x ? `<p style="grid-column:${i > 2 && (x.was || i > 3) ? '3/-1' : `${i + 1}/-1`}"${i > 2 && (x.was || i > 3) ? ' class="r"' : ''}>${esc(x.who === M.me() ? 'You' : x.who || 'Somebody')}, ${M.dayOf(x.at) >= -1 ? M.day(x.at) : M.date(x.at).replace(/^\w+ /, '')}${x.was != null && x.was !== x.v ? `. Was ${NAME(x.was).toLowerCase()}` : ''}</p>` : ''}</div>`; };
// One line of the sheet: who or what on the left (any HTML), the five places on the right.
const row = (left, n, id, cls) => `<div class="ct-row ${cls || ''}"><div class="ct-who">${left}</div>${track(n, id)}</div>`;
// The tile slides from where it stood to where it now stands.
APP.verbs.stance = async (key, v) => { const [n, id] = key.split('|'), at = () => $(`.view:not([hidden]) [data-do=stance][data-a="${CSS.escape(key)}"][aria-pressed=true] span`), was = at(), x = was && was.getBoundingClientRect().left;
  if (!M.stance(n, id) && +v === 0 || (M.stance(n, id) || {}).v === +v) return; PAGE.just = key;
  // What they said comes next, so the note box beside it is already about the same bill, or the same person.
  const [box, k, val] = APP.view === 'bill' ? [n, 'leg', id] : [id, 'bill', n]; if (!(K.drafts['talk:' + box] || '').trim()) K.drafts[`talk:${box}:${k}`] = val;
  await APP.change(() => A.stance(n, id, +v), { stay: true });
  const now = at(); if (now && was && !APP.calm.matches) now.animate([{ transform: `translateX(${x - now.getBoundingClientRect().left}px)` }, { transform: 'none' }], { duration: 220, easing: APP.EASE }); };
// "6 of 10 with us, 2 unknown", in words that fit what we want from the bill. Two committees that sit together are counted together, and the line says so.
function count(n) { const d = M.deciders(n), p = M.bill(n).position; if (!d || !d.of) return null; const both = d.groups.length > 1 && 'both committees together', no = p ? d.against && `${d.against} against` : d.no && `${d.no} no`, rest = [d.unknown && `${d.unknown} unknown`, no].filter(Boolean).join(', ') || (p ? 'nobody against' : 'nobody says no');
  if (d.unknown === d.of) return { big: 'No stands known yet', say: '', rest: [`${d.of} members`, both].filter(Boolean).join(', '), none: true };
  return { big: `${p ? d.with : d.yes} of ${d.of}`, say: p ? 'with us' : 'say yes', rest: [rest, both].filter(Boolean).join(', ') }; }

export const PAGE = { draw, back, link, heads, track, row, count, just: null };
K.count = count;

// An address that leads nowhere says so, and offers the nearest list.
APP.views.lost = { draw(el) { const a = String(APP.arg || ''), m = a.match(/^(legislator|bill|issue)[/-](.*)$/i), k = m && m[1].toLowerCase();
  const to = k === 'legislator' ? ['legislators', 'See all legislators'] : k === 'bill' || k === 'issue' ? ['bills', 'See all bills'] : ['next-up', 'Go to Next Up'], what = k === 'legislator' ? `No legislator here is called “${m[2]}”` : k === 'bill' ? `There is no bill ${m[2].toUpperCase().replace(/([HS]B)\s*(\d)/, '$1 $2')} here` : k === 'issue' ? `There is no issue called “${m[2].replace(/-/g, ' ')}”` : 'There is no page at this address';
  draw(el, '', `<div class="pg-lost"><h1 class="d">${esc(what)}</h1><button type="button" class="btn main" ${does('go', to[0])}>${to[1]}${line('next', 28)}</button></div>`); } };
