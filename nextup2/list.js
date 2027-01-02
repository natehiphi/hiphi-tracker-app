// Next Up 2: one list for everything there are many of: bills, issues, testimony, legislators, supporters, messages (R-451, SHAPE.md "List" and "Picking several").
// A page says what its rows are, LIST.define(id, {...}), and calls LIST.draw(el, id). The rest is here: whose, the title, the chips, the table or the phone's two lines, sorting, groups,
// the row that opens beside the list, picking several, Previous and Next, and the list as a spreadsheet. What narrows it is in filter.js.
//   { page, rows(), key(r), whose: { me: r => bool, ... }, title(q, count), noun: ['bill', 'bills'],
//     cols: [{ key, name, width, cell(r, phone), sort(r), phone?: 1|2, extra?, edit?(r) }],      name: words, or n => words; edit: a press, or the HTML of a menu; phone: on which of its two lines
//     order: a column's key,                                                                     what it is sorted by when nobody has said
//     groups(q): [{ key, name, test(r), press?, shared? }],                                     press: where its name leads; shared: a row stands in every such group that takes it
//     offers?(who): whether this person has that choice of whose; silent?(who): its number is not known yet; counts?(r, q): which rows the number beside a choice counts (all); above?(q): html under the chips, or in their place where a list has none; change?: true, `edit` only after More, Change in the list
//     groupings?: [[value, words]], chips: [{ say, q, wide? }] (wide: not on a phone), filters: [filter],
//     open(r): press, beside?(r): html, openSay?(r): what the button to its page says, straight?(r): a press opens its page at once, pick?: [{ say, press }], more?: menu lines, foot?(q): html, none(q): [say, label, press], sheet?: [[heading, r => text]] }
// q, all strings, is the address: who, sort (lead, or -lead), group, cols (the extra ones), open (the row beside), and one key for each filter.
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as M from './m.js';
import * as UI from './ui.js';
import * as KEYS from './keys.js';
import { mine as own, saveMine } from './keep.js';
import * as F from './filter.js';
import * as W from './whose.js';

const { esc, does } = K, U = UI.U || UI, key = KEYS.key || KEYS.KEYS?.key;
const FIRST = 40, STEP = 60, FILL = 300, AHEAD = 1400;      // rows drawn at once, then at a time; how many come by themselves; how near the end (px) the next ones are drawn
const WHO = { me: 'Yours', coalitions: 'Your coalitions', all: 'Everyone' };
const defs = new Map(), left = new Map(), held = new Map(), sides = new Map(), deep = new Map(), picks = new Map(), boxes = new Map(), picking = new Set(), edits = new Set(); let last = '', from = null, walk = null;
const phone = () => APP.phone.matches, step = () => history.state?.n ?? 0;

export const define = (id, d) => { defs.set(id, { id, page: id, noun: ['row', 'rows'], chips: [], filters: [], ...d }); };
export const def = id => defs.get(id);
export const noun = (id, n) => (def(id).noun)[n === 1 ? 0 : 1], many = (id, n) => `${n.toLocaleString('en-US')} ${noun(id, n)}`;
/** the list on the page that is open, or '' */
export const now = () => { const b = boxes.get(last); return b && b.isConnected && b.getClientRects().length ? last : ''; };

// ---------- which rows ----------
// What a drawing asks for many times (the rows, the numbers on chips and choices) is worked out once for it, and thrown away when it is done.
let kept = null; const once = (k, f) => { if (!kept) { kept = new Map(); queueMicrotask(() => { kept = null; }); } if (!kept.has(k)) kept.set(k, f()); return kept.get(k); };
/** per(f): the same for whoever defines a list: worked out once for each drawing. const risk = LIST.per(() => new Set(...)); risk().has(r) */
export const per = f => { const k = Symbol('per'); return () => once(k, f); };
export const base = d => once(d, () => d.rows());
const words = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }), empty = v => v == null || v === '' || Number.isNaN(v);
const cmp = (a, b) => { if (Array.isArray(a) && Array.isArray(b)) { for (let i = 0; i < Math.max(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; } return 0; } return typeof a === 'number' && typeof b === 'number' ? a - b : words.compare(a, b); };
function sorted(d, l, by) {
  const down = by?.[0] === '-', c = d.cols.find(x => x.key === (by || '').replace(/^-/, '')) || d.cols.find(x => x.key === d.order); if (!c?.sort) return l;
  return l.map((r, i) => [c.sort(r), i, r]).sort((a, b) => empty(a[0]) - empty(b[0]) || (empty(a[0]) ? 0 : cmp(a[0], b[0]) * (down ? -1 : 1)) || a[1] - b[1]).map(x => x[2]);      // what is empty stands last, up or down
}
const plainQ = q => { const n = { ...q }; delete n.open; return n; }, sig = (id, q) => `${id}|${M.me()}|${JSON.stringify(Object.entries(plainQ(q)).filter(x => x[1]).sort())}`;
/** the list as it stands on the page: [{ g, rows }], one without a heading when it is sorted or not grouped */
const parts = (id, q) => once('parts:' + sig(id, q), () => {
  const d = def(id), l = sorted(d, base(d).filter(F.test(d, q)), q.sort), gs = q.sort ? [] : d.groups?.(q) || []; if (!gs.length) return [{ g: null, rows: l }];
  const by = gs.map(g => ({ g, rows: [] })), other = { g: { key: '', name: 'Other' }, rows: [] };
  l.forEach(r => { const all = by.filter(x => x.g.shared && x.g.test(r)); (all.length ? all : [by.find(x => !x.g.shared && x.g.test(r)) || other]).forEach(x => x.rows.push(r)); }); return [...by, other].filter(x => x.rows.length);
});
/** rows(id, q): filtered and in the order of the page. A number is its length */
export const rows = (id, q) => [...new Set(parts(id, q || current(id)).flatMap(x => x.rows))];      // one that stands in two groups counts once
// While a list is open its rows keep their places: what was just changed must not send the row to another spot under the next press. Sorting, a filter, or opening the list again puts them in order.
function settle(id, q, ps) {
  const s = `${step()}|${sig(id, q)}`, h = held.get(id), d = def(id), at = h?.s === s ? h.at : null, spot = (p, r) => `${p.g?.key ?? ''}|${d.key(r)}`;
  if (at) ps = ps.map(p => { let w = -1; return { g: p.g, rows: p.rows.map(r => { const i = at.get(spot(p, r)); return [w = i ?? w + 1e-3, r]; }).sort((a, b) => a[0] - b[0]).map(x => x[1]) }; });
  held.set(id, { s, at: new Map(ps.flatMap(p => p.rows.map(r => spot(p, r))).map((k, i) => [k, i])) }); return ps;
}

// ---------- the address, and how a list was left ----------
const memory = id => own().lists?.[id];
/** what a list keeps for next time: not the words typed, not what was only added for a look (Also show), not the row that is open. saved: a list somebody gives a name keeps its words too, they are most of what it is */
export const keepable = (d, q, saved) => { const n = plainQ(q); if (saved) return n; (d.filters || []).forEach(f => { if (f.words === true || f.add) delete n[f.key]; }); return n; };
/** the choices of whose this person has. Your coalitions: only for whoever helps one */
const whoseOf = d => [...Object.keys(d.whose).filter(w => !d.offers || d.offers(w)), 'all'];
// Whose it is when no address says so: whose.js. What was filtered among everybody's goes with everybody's: of a list left that way only its look comes back.
const usual = id => def(id).whose ? { who: W.now(id) } : {}, LOOK = ['group', 'cols', 'sort', 'as'], looks = q => Object.fromEntries(LOOK.filter(k => q[k]).map(k => [k, q[k]]));
function current(id) {
  const d = def(id), at = APP.at?.v === d.page ? APP.at.q : null; if (at && Object.keys(at).length) return !d.whose ? { ...at } : { ...at, who: !at.who ? W.now(id) : whoseOf(d).includes(at.who) ? at.who : 'all' };      // an address says exactly what is shown. One that does not say whose is like the page itself
  if (d.anew) return usual(id);      // Messages: a filter from yesterday would hide the one that is new
  if (left.get(id)?.me !== M.me()) { const m = memory(id); left.set(id, { me: M.me(), q: m ? F.still(d, m) : {} }); } const q = left.get(id).q, u = usual(id); return q.who === u.who ? { ...q } : { ...looks(q), ...u };
}
export { current as q };
/** change(id, q): the list as somebody has just asked for it. It is the address now, and how the list opens next time */
export function change(id, q) {
  const d = def(id), n = Object.fromEntries(Object.entries(q).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])); if (d.whose && !n.who) n.who = 'all';
  left.set(id, { me: M.me(), q: plainQ(n) }); const k = keepable(d, n); delete k.sort; const o = own(); (o.lists ||= {})[id] = k; saveMine(); if (APP.leafOpen) owed = { id, q: n }; APP.set({ q: n, step: n.open ? true : undefined }); APP.say(title(id, n));
}
// On a phone the filter is a step of its own in the browser's history. Closed, the address is the one from before it was opened: what was chosen there is written into the list's own step.
let owed = null; addEventListener('popstate', () => { const o = owed; if (!o || APP.leafOpen) return; owed = null; if (now() === o.id) APP.set({ q: o.q }); });
export const title = (id, q) => { const n = rows(id, q).length; return def(id).title(q, n); };

// ---------- the head: whose, the title, the chips ----------
const icon = '<i class="li-x" aria-hidden="true">×</i>', without = (d, q, ks) => { const n = { ...q }; ks.forEach(k => delete n[k]); return n; }, len = (id, q) => rows(id, q).length;
const always = (id, d, q) => d.whose && !q.words ? W.always(id, q.who) : '';      // not while a name is looked for, which goes through everybody's
const whoOf = (id, d, q) => { if (!d.whose) return ''; const l = whoseOf(d), on = l.includes(q.who) ? q.who : 'all', n = w => { if (d.silent?.(w)) return ''; const x = { ...plainQ(q), who: w }; return d.counts ? rows(id, x).filter(y => d.counts(y, x)).length : len(id, x); };
  if (phone() && l.length > 2) return `<div class="li-who">${U.menu(`li-who:${id}`, WHO[on], () => l.map(w => ({ say: WHO[w], now: String(n(w)), press: ['li-who', w] })), { small: true })}</div>`;      // three of them and Filter do not fit a phone side by side
  return `<div class="li-who" role="group" aria-label="Whose">${l.map(w => `<button type="button" ${does('li-who', w)} aria-pressed="${w === on}">${WHO[w] || esc(w)}${w === on || n(w) === '' ? '' : ` <em>${n(w)}</em>`}</button>`).join('')}</div>`; };
const buttons = (id, q) => { const on = sides.get(id) === 'filter' && !phone(); return `<div class="li-do">${def(id).filters.length ? `<button type="button" class="btn second small li-filter" ${does('fi-open', id)} aria-expanded="${on}">Filter</button>` : ''}${U.menu(`li-more:${id}`, 'This list', () => lines(id), { small: true })}</div>`; };
function chips(id, d, q) {
  const quick = d.chips.map((c, i) => { const ks = Object.keys(c.q), on = ks.every(k => q[k] === c.q[k]); return { i, c, ks, on }; }), off = new Set(quick.filter(x => x.on).flatMap(x => x.ks)), mine = F.isList(id, q);
  const more = mine ? [] : F.chosen(id, q).filter(x => !off.has(x.key)), any = quick.some(x => x.on) || more.length || mine, saved = F.lists(id).filter(l => l.id === mine?.id || !phone()).slice(0, 3);
  const bare = q.who === 'me' && !W.any() && !len(id, { who: 'me' });      // nothing to count for somebody with no bills: three noughts say less than none
  const one = x => `<button type="button" class="li-chip" ${does('li-chip', x.i)} aria-pressed="${x.on}">${esc(typeof x.c.say === 'function' ? x.c.say(q) : x.c.say)} <em>${len(id, { ...without(d, plainQ(q), x.ks), ...x.c.q })}</em>${x.on ? icon : ''}</button>`;
  const l = [...quick.filter(x => x.on || !bare && (!phone() || !any && !x.c.wide)).map(one), ...saved.map(l => `<button type="button" class="li-chip" ${does('fi-load', l.id)} aria-pressed="${l.id === mine?.id}">${esc(l.name)}${l.id === mine?.id ? icon : ''}</button>`),
    ...more.map((x, i) => `<button type="button" class="li-chip${i ? '' : ' li-gap'}" ${does('fi-set', x.key, x.value)} aria-pressed="true" aria-label="${esc(`${x.name}: ${x.say}. Take it off`)}">${esc(x.say)}${icon}</button>`), any && !mine && (more.length + off.size > 1) ? `<button type="button" class="li-clear" ${does('li-clear')}>Clear</button>` : ''].filter(Boolean);
  return `<div class="li-chips">${d.chips.length ? '' : d.above?.(q) || ''}${l.join('')}</div>`;
}
const tops = () => `<div class="li-tops">${U.tops() || ''}</div>`;
const over = (d, q) => { const h = d.chips.length ? d.above?.(q) : ''; return h ? [`<div class="li-above">${h}</div>`] : []; };
const head = (id, d, q) => phone() ? [tops(), `<div class="li-row">${whoOf(id, d, q) || '<span></span>'}${buttons(id, q)}</div>`, ...(w => w ? [`<div class="whose-line">${w}</div>`] : [])(always(id, d, q)), `<h1 class="d" id="li-title">${esc(title(id, q))}</h1>`, chips(id, d, q), ...over(d, q)]
  : [`<div class="li-row">${tops()}${always(id, d, q)}${whoOf(id, d, q)}</div>`, `<h1 class="d" id="li-title">${esc(title(id, q))}</h1>`, `<div class="li-row">${chips(id, d, q)}${buttons(id, q)}</div>`, ...over(d, q)];

// ---------- the rows ----------
const colsOf = (d, q) => { const x = String(q.cols || '').split(','); return d.cols.filter(c => !c.extra || x.includes(c.key)); };
const href = p => p?.[0] === 'to' ? p[1] : '#', box = (d, r) => d.pick ? `<button type="button" class="li-box" role="checkbox" aria-checked="false" ${does('li-pick', d.key(r))} aria-label="${esc(`Pick ${d.called ? d.called(r) : d.key(r)}`)}"><i></i></button>` : '';
const editing = (d, c, r) => { const e = !d.change || edits.has(d.id) ? c.edit?.(r) : '', h = c.cell(r); return !e ? h : typeof e === 'string' ? e : `<button type="button" class="li-edit" ${does(...e)}>${h}</button>`; };
const link = (d, r, h) => `<a class="li-go" href="${esc(href(d.open(r)))}" ${does('li-row', d.key(r))}>${h}</a>`;
function rowOf(d, r, cs) {
  if (!phone()) return `<div class="li-r" role="row" data-key="${esc(d.key(r))}">${d.pick ? `<span role="cell" class="li-c0">${box(d, r)}</span>` : ''}${cs.map((c, i) => `<span role="cell" class="li-c${c.phone ? '' : ' li-less'}">${i ? editing(d, c, r) : link(d, r, c.cell(r))}</span>`).join('')}</div>`;
  const on = n => cs.filter(c => c.phone === n).map(c => c.cell(r, true)).filter(Boolean);
  return `<div class="li-r" role="listitem" data-key="${esc(d.key(r))}">${box(d, r)}${link(d, r, `<span class="li-l1">${on(1).join(' ')}</span><span class="li-l2">${on(2).join('. ')}</span>`)}</div>`;
}
const headRow = (d, q, cs, n) => { const by = (q.sort || '').replace(/^-/, ''), down = q.sort?.[0] === '-'; return `<div class="li-h" role="row">${d.pick ? '<span role="columnheader" class="li-c0"><span class="sr">Pick</span></span>' : ''}${cs.map(c => { const on = by === c.key, w = esc(typeof c.name === 'function' ? c.name(n) : c.name); return `<span role="columnheader" class="${c.phone ? '' : 'li-less'}"${on ? ` aria-sort="${down ? 'descending' : 'ascending'}"` : ''}>${c.sort ? `<button type="button" ${does('li-sort', c.key)}>${w}${on ? `<i class="li-up${down ? ' li-down' : ''}" aria-hidden="true"></i>` : ''}</button>` : w}</span>`; }).join('')}</div>`; };
const groupRow = g => { const p = g.g.press, w = `${esc(g.g.name)} <em>${g.rows.length}</em>`; return `<div class="li-g" ${phone() ? 'role="listitem"' : 'role="row"'}><h2 ${phone() ? '' : 'role="cell"'}>${p ? `<a href="${esc(href(p))}" ${does(...p)}>${w}<i class="fi-chev"></i></a>` : w}</h2></div>`; };
/** what stands in the table, in its order, as things that are drawn when their turn comes */
const items = (d, cs, ps) => ps.flatMap(p => [...(p.g ? [() => groupRow(p)] : []), ...p.rows.map(r => () => rowOf(d, r, cs))]);

/** draw(el, id): the whole list into the page's own element */
export function draw(el, id) {
  const d = def(id), q = current(id), s = sig(id, q), side = phone() ? '' : sides.get(id) || (q.open && d.beside ? 'row' : ''); let b = el.querySelector(':scope > .li');
  if (!b || b.dataset.id !== id) { el.innerHTML = `<div class="li" data-id="${esc(id)}"><div class="li-main"><div class="li-head"></div><div class="li-t"></div><div class="li-foot"></div></div><aside class="li-side" hidden></aside></div>`; b = el.firstElementChild; b.querySelector('.li-main').addEventListener('scroll', () => more(id), { passive: true }); watch(el, id); hold(b, id); }
  boxes.set(id, b); if (last !== id) { last = id; } const main = b.querySelector('.li-main'), t = b.querySelector('.li-t'), cs = colsOf(d, q), ps = settle(id, q, parts(id, q)), l = ps.flatMap(p => p.rows), wide = cs.some(c => c.extra), turned = b.sig && b.sig !== s;
  if (turned) main.scrollTop = 0; b.sig = s; walk = { id, q, keys: [...new Set(l.map(d.key))] };
  b.classList.toggle('sided', !!side); b.classList.toggle('phone', phone()); b.classList.toggle('wide', wide); b.classList.toggle('close', own().rows === 'close'); b.classList.toggle('editing', edits.has(id));
  // Beside a panel in a narrow window a wide column gives way, not the name.
  const w = c => typeof c.width === 'number' ? `${c.width}px` : c.width || 'minmax(0,1fr)', grid = l => (d.pick ? ['34px'] : []).concat(l.map(w)).join(' '); t.style.setProperty('--c', grid(cs)); t.style.setProperty('--cs', grid(cs.filter(c => c.phone).map(c => c.width > 268 ? { width: `min(${c.width}px,43%)` } : c))); t.style.setProperty('--w', `${300 + cs.reduce((n, c) => n + (+c.width || 0), 0)}px`);
  t.setAttribute('role', phone() ? 'list' : 'table'); t.setAttribute('aria-label', title(id, q));
  F.put(b.querySelector('.li-head'), head(id, d, q));
  b.items = l.length ? [...(phone() ? [] : [() => headRow(d, q, cs, l.length)]), ...items(d, cs, ps)] : [() => `<div class="li-none">${U.empty(...d.none(q))}</div>`];
  // A list one comes back to is drawn as far as it was, so that Back finds the row and the scroll it had.
  const n = Math.min(b.items.length, Math.max(FIRST, deep.get(s) || 0)); F.put(t, b.items.slice(0, n).map(f => f())); deep.set(s, n);
  F.put(b.querySelector('.li-foot'), d.foot ? [`<div>${d.foot(q) || ''}</div>`] : []); aside(b, id, d, q, side, l); mark(id); fillUp(id); if (picks.get(id)?.size || picking.has(id) || edits.has(id)) bar(id);
}
// The rest of a long list comes in small steps: by itself up to FILL rows, so that the browser's own search finds them, and then as one scrolls.
function grow(b, by) { const t = b.querySelector('.li-t'), n = t.parts_.length, add = b.items.slice(n, n + by).map(f => f()); if (!add.length) return false; t.insertAdjacentHTML('beforeend', add.join('')); t.parts_.push(...add); deep.set(b.sig, n + add.length); mark(b.dataset.id); return true; }
const more = id => { const b = boxes.get(id), m = b?.querySelector('.li-main'); while (b && m.scrollTop + m.clientHeight > m.scrollHeight - AHEAD && grow(b, STEP)); };
let filling = 0; const fillUp = id => { cancelAnimationFrame(filling); const go = () => { const b = boxes.get(id); if (b?.isConnected && b.querySelector('.li-t').parts_.length < Math.min(FILL, b.items.length) && grow(b, STEP / 2)) filling = requestAnimationFrame(go); }; filling = requestAnimationFrame(go); };
const reach = (b, k) => { const i = walk?.keys.indexOf(k); while (i >= 0 && !row(b, k) && grow(b, STEP)); return row(b, k); }, row = (b, k) => b.querySelector(`.li-r[data-key="${CSS.escape(k)}"]`);
/** what is open and what is picked is shown on the rows as they stand: nothing is drawn again for it */
function mark(id) { const b = boxes.get(id), q = current(id), p = picks.get(id) || new Set(), open = !phone() && def(id).beside && q.open; b.classList.toggle('picking', p.size > 0 || picking.has(id)); b.querySelectorAll('.li-r').forEach(e => { const k = e.dataset.key, on = p.has(k); if (e.classList.contains('on') !== on) { e.classList.toggle('on', on); e.querySelector('.li-box')?.setAttribute('aria-checked', on); } e.classList.toggle('open', k === open); }); }

// ---------- beside the list: the filter, how it looks, or the row that is open ----------
function aside(b, id, d, q, side, l) {
  const a = b.querySelector('.li-side'); a.hidden = !side; if (!side) { a.innerHTML = ''; a.kind = ''; return; }
  const top = (name, extra = '') => `<div class="li-sidetop"><h2 class="d" tabindex="-1">${name}</h2>${extra}<button type="button" ${does('li-side', '')}>Close</button></div>`;
  if (side === 'filter') { const any = F.chosen(id, q).length > 0; if (a.kind !== side) { a.innerHTML = `<div class="li-st"></div><div class="fi" data-id="${esc(id)}"></div>`; a.setAttribute('aria-label', 'Filter'); } F.put(a.querySelector('.li-st'), [top('Filter', any ? `<button type="button" ${does('li-clear')}>Clear</button>` : '')]); F.fill(a.querySelector('.fi'), id); }
  else if (side === 'look') { if (a.kind !== side) a.innerHTML = '<div class="li-look"></div>'; a.setAttribute('aria-label', 'Sort and columns'); F.put(a.firstElementChild, [top('Sort and columns'), ...look(id)]); }
  else { const r = l.find(x => d.key(x) === q.open) || base(d).find(x => d.key(x) === q.open); if (!r) { a.hidden = true; b.classList.remove('sided'); return; } const w = where(id, q.open), go = (n, say) => step1(id, q.open, n) == null ? '' : `<button type="button" ${does('li-next', n)}>${say}</button>`;
    if (a.kind !== side) a.innerHTML = '<div class="li-beside"></div>'; a.setAttribute('aria-label', d.called ? d.called(r) : q.open);
    F.put(a.firstElementChild, [`<div class="li-sidetop"><span>${w ? `${w.n} of ${w.of}` : ''}</span>${go(-1, 'Previous')}${go(1, 'Next')}<button type="button" ${does('li-side', '')}>Close</button></div>`, `<div class="li-in">${d.beside(r)}</div>`, `<a class="btn main li-page" href="${esc(href(d.open(r)))}" ${does('li-open', q.open)}>${esc(d.openSay?.(r) || 'Open the full page')}</a>`]); }
  if (a.kind !== side) { a.kind = side; a.scrollTop = 0; }
}
function look(id) {
  const d = def(id), q = current(id), by = (q.sort || '').replace(/^-/, ''), down = q.sort?.[0] === '-', x = String(q.cols || '').split(','), one = (verb, a, on, say, kind = 'radio') => `<button type="button" class="fi-one" role="${kind}" ${does(verb, a)} aria-checked="${on}"><span>${esc(say)}</span></button>`, name = c => typeof c.name === 'function' ? c.name(2).replace(/^\d+ /, '').replace(/^./, m => m.toUpperCase()) : c.name;
  const set = (say, l, role = 'radiogroup') => l.length ? [`<div class="li-set" role="${role}" aria-label="${say}"><h3>${say}</h3>${l.join('')}</div>`] : [];
  return [...set('Sorted by', [one('li-by', '', !by, d.groups?.(plainQ({ who: q.who, group: q.group })).length ? 'What must happen first' : 'The usual order'), ...d.cols.filter(c => c.sort).map(c => one('li-by', c.key, by === c.key, `${name(c)}${by === c.key ? (down ? ', last first' : ', first to last') : ''}`))]),
    ...set('In groups', (d.groupings || []).map(([v, w], i) => one('li-group', v, (q.group || d.groupings[0][0]) === v, w))), ...(phone() ? [] : set('More columns', d.cols.filter(c => c.extra).map(c => one('li-col', c.key, x.includes(c.key), name(c), 'switch')), 'group')), ...(phone() ? [] : set('Rows', [['', 'Roomy'], ['close', 'Close together']].map(([v, w]) => one('li-rows', v, (own().rows || '') === v, w))))];
}
U.panel('list', id => now() === id && def(id) && ({ title: 'Sort', html: `<div class="li-look">${look(id).join('')}</div>`, foot: `<button type="button" class="btn main" ${does('close')}>Show the list</button>` }));
export const sideOf = id => sides.get(id) || '', side = (id, what) => { const q = current(id); what ? sides.set(id, what) : sides.delete(id); if (q.open) { delete q.open; APP.set({ q, step: what ? undefined : false }); } else APP.draw(); const e = boxes.get(id)?.querySelector(what ? '.li-side h2, .li-side button' : '.li-filter'); if (e && (what || !document.activeElement || document.activeElement === document.body)) e.focus({ preventScroll: true }); };

// ---------- the list as a road: Previous, Next ----------
// The order is the one the list had when it was last seen, also when a change has moved the bill since. After a reload, or from a link, there is none, and no buttons.
const road = (id, k) => walk?.id === id && walk.keys.includes(k) ? walk.keys : null, step1 = (id, k, by) => { const l = road(id, k); return l ? l[l.indexOf(k) + by] ?? null : null; };
export { step1 as step };
/** where a row stands: { n, of, title, hash }: "3 of 19", and the list to go back to */
export const where = (id, k) => { const l = road(id, k); return l ? { n: l.indexOf(k) + 1, of: l.length, title: title(id, walk.q) } : null; };

// ---------- picking several ----------
export const picked = id => { const p = picks.get(id); return !p ? [] : rows(id, current(id)).map(def(id).key).filter(k => p.has(k)).concat([...p].filter(k => !rows(id, current(id)).some(r => def(id).key(r) === k))); };
const bar = id => { const p = picks.get(id), d = def(id); if (!p?.size && !picking.has(id)) return edits.has(id) ? U.bar(d.change, [], ['li-change', id]) : U.bar(null); const all = rows(id, current(id)).map(d.key), away = [...(p || [])].filter(k => !all.includes(k)).length, n = p?.size || 0;
  U.bar(!n ? `Press the ${noun(id, 2)} you want` : `${n} picked${away ? `, ${away} not in this list` : ''}`, [...(n ? typeof d.pick === 'function' ? d.pick([...p]) : d.pick : []), ...(all.some(k => !p?.has(k)) ? [{ say: `Pick all ${all.length}`, press: ['li-all'], all: !n || !phone() }] : [])], ['li-done']); };
const pick = (id, ks, on) => { if (edits.delete(id)) APP.draw(); const p = picks.get(id) || new Set(); ks.forEach(k => on ? p.add(k) : p.delete(k)); picks.set(id, p); mark(id); bar(id); };
const done = id => { picks.delete(id); picking.delete(id); edits.delete(id); from = null; if (boxes.get(id)?.isConnected) mark(id); U.bar(null); };
// Another page: what was picked is let go, and its bar goes with it.
const watch = (el, id, s = el.closest('.view') || el) => new MutationObserver(() => { if (s.hidden && (picks.get(id)?.size || picking.has(id) || edits.has(id))) done(id); }).observe(s, { attributes: true, attributeFilter: ['hidden'] });
// On a phone: press and hold. The finger that held must not open the row when it lifts.
function hold(b, id) {
  let t = 0, at = null, swallow = false; const stop = () => { clearTimeout(t); at = null; };
  b.addEventListener('pointerdown', ev => { swallow = false; const r = ev.target.closest('.li-r'); if (!phone() || !r || !def(id).pick || ev.target.closest('.li-box')) return; at = [ev.clientX, ev.clientY]; t = setTimeout(() => { swallow = true; pick(id, [r.dataset.key], true); navigator.vibrate?.(10); }, 500); });
  b.addEventListener('pointermove', ev => { if (at && Math.hypot(ev.clientX - at[0], ev.clientY - at[1]) > 10) stop(); }); ['pointerup', 'pointercancel', 'scroll'].forEach(e => b.addEventListener(e, stop, true));
  b.addEventListener('contextmenu', ev => { if (phone() && ev.target.closest('.li-r')) ev.preventDefault(); });
  // With Cmd, Ctrl or Shift, or the middle button, a row is a link like any other: a new tab. Shift on a box takes the rows in between.
  b.addEventListener('click', ev => { if (swallow) { swallow = false; ev.preventDefault(); ev.stopPropagation(); } else if ((ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) && ev.target.closest('a[href]:not([href="#"])') && !b.classList.contains('picking')) ev.stopPropagation(); }, true);
}

// ---------- the list as a spreadsheet ----------
const bareText = h => { const t = document.createElement('template'); t.innerHTML = h; t.content.querySelectorAll('.sr,svg').forEach(x => x.remove()); return t.content.textContent.replace(/[\s\u00a0]+/g, ' ').trim(); };
/** sheet(id, keys?): the whole list as it stands, or only these: { name, rows, csv, text }. text is for pasting into Google Sheets */
export function sheet(id, keys) {
  const d = def(id), q = current(id), cs = colsOf(d, q), had = new Set((d.sheet || []).map(c => c[0])), extra = cs.filter(c => c.extra && !had.has(c.name) && !had.has(`${c.name}s`)), cols = d.sheet ? [...d.sheet, ...extra.map(c => [c.name, r => bareText(c.cell(r))])] : cs.map(c => [typeof c.name === 'function' ? noun(id, 1) : c.name, r => bareText(c.cell(r))]);
  const on = keys && new Set(keys), out = [cols.map(c => c[0]), ...rows(id, q).filter(r => !on || on.has(d.key(r))).map(r => cols.map(c => String(c[1](r) ?? '').replace(/[\t\r\n]+/g, ' ')))], safe = v => /^[=+@]/.test(v) ? `'${v}` : v;      // a cell that begins like a formula stays words
  return { name: `hiphi-${noun(id, 2).replace(/\W+/g, '-')}.csv`, rows: out, text: out.map(r => r.map(safe).join('\t')).join('\n'), csv: '\ufeff' + out.map(r => r.map(v => `"${safe(v).replace(/"/g, '""')}"`).join(',')).join('\r\n') };
}
export { sheet as export };
const some = id => { const l = picks.get(id)?.size ? picked(id) : null; return l; }, ofThem = id => { const l = some(id); return l ? `the ${l.length} picked` : ''; };      // while some are picked, a copy or a file is of those
const lines = id => { const d = def(id), q = current(id), c = d.cols.find(x => x.key === (q.sort || '').replace(/^-/, '')), p = ofThem(id);
  return [{ say: phone() ? 'Sort' : 'Sort and columns', now: c && typeof c.name === 'string' ? c.name : '', press: ['li-look', id] }, ...(d.pick ? [{ say: 'Pick several', press: ['li-several', id] }] : []), ...(d.change && !phone() ? [{ say: 'Change in the list', now: edits.has(id) ? 'On' : '', press: ['li-change', id] }] : []),
    { say: p ? `Copy ${p}` : 'Copy for Sheets or Excel', press: ['li-copy', id] }, { say: p ? `Download ${p}` : 'Download a spreadsheet', press: ['li-file', id] }, ...(d.more || []), ...(x => x ? [{ say: 'Rename this list', press: ['fi-rename', x.id] }, { say: 'Remove this list', press: ['fi-drop', x.id] }] : [])(F.isList(id, q))]; };

// ---------- what a press does ----------
const run = p => p && APP.verbs[p[0]]?.(p[1], p[2]), to = (id, k) => { const d = def(id), r = base(d).find(x => d.key(x) === k); if (r) run(d.open(r)); }, show = (id, k) => { sides.delete(id); change(id, { ...current(id), open: k }); }, focus = (id, k) => { const e = reach(boxes.get(id), k); if (e) { e.querySelector('.li-go').focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); } };
Object.assign(APP.verbs, {
  // A press opens the row beside the list on a laptop; on a phone, with Enter, and pressed again, its page. While several are picked it picks.
  'li-row': (k, _, el, ev) => { const id = now(), d = def(id); if (boxes.get(id).classList.contains('picking')) return APP.verbs['li-pick'](k, null, el, ev); !phone() && d.beside && !d.straight?.(base(d).find(r => d.key(r) === k)) && ev?.detail !== 0 && current(id).open !== k ? show(id, k) : to(id, k); },
  'li-open': k => to(now(), k), 'li-next': by => { const id = now(), k = step1(id, current(id).open, +by); if (k != null) { show(id, k); reach(boxes.get(id), k)?.scrollIntoView({ block: 'nearest' }); } },
  'li-side': what => side(now(), what), 'li-look': id => phone() ? APP.leaf('list', id) : side(id, 'look'),
  'li-who': w => { const id = now(); W.look(id, w); change(id, { ...plainQ(current(id)), who: w }); }, 'li-clear': () => { const id = now(); change(id, F.bare(def(id), current(id))); F.again(id); },
  'li-chip': i => { const id = now(), d = def(id), q = plainQ(current(id)), c = d.chips[i], ks = Object.keys(c.q), on = ks.every(k => q[k] === c.q[k]); change(id, on ? without(d, q, ks) : { ...q, ...c.q }); F.again(id); },
  // Three presses on one name: up, down, and back to the usual order.
  'li-sort': k => { const id = now(), q = plainQ(current(id)); q.sort = q.sort === k ? `-${k}` : q.sort === `-${k}` ? '' : k; change(id, q); },
  'li-by': k => { const id = now(), q = plainQ(current(id)); q.sort = !k ? '' : q.sort === k ? `-${k}` : k; change(id, q); if (APP.leafOpen) APP.redraw(); },
  'li-group': g => { const id = now(), d = def(id); change(id, { ...plainQ(current(id)), sort: '', group: g === d.groupings[0][0] ? '' : g }); if (APP.leafOpen) APP.redraw(); },
  'li-col': c => { const id = now(), q = plainQ(current(id)), x = String(q.cols || '').split(',').filter(Boolean); change(id, { ...q, cols: (x.includes(c) ? x.filter(y => y !== c) : [...x, c]).join(',') }); },
  'li-pick': (k, _, el, ev) => { const id = now(), on = !picks.get(id)?.has(k), a = walk.keys.indexOf(from), z = walk.keys.indexOf(k); pick(id, ev?.shiftKey && a >= 0 && z >= 0 ? walk.keys.slice(Math.min(a, z), Math.max(a, z) + 1) : [k], on); from = k; },
  'li-rows': v => { own().rows = v; saveMine(); APP.draw(); },
  'li-change': id => { edits.has(id) ? edits.delete(id) : (done(id), edits.add(id)); APP.draw(); bar(id); },
  'li-several': id => { if (edits.delete(id)) APP.draw(); picking.add(id); mark(id); bar(id); }, 'li-all': () => { const id = now(); pick(id, walk.keys, true); }, 'li-done': () => done(last),
  'li-copy': async id => { const x = sheet(id, some(id)); try { await navigator.clipboard.writeText(x.text); APP.tell(`Copied ${many(id, x.rows.length - 1)}. Paste into Google Sheets or Excel.`); } catch { APP.trouble({ plain: true, message: 'This browser did not let us copy. Download the spreadsheet instead.' }); } },
  'li-file': id => { const x = sheet(id, some(id)), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([x.csv], { type: 'text/csv;charset=utf-8' })); a.download = x.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); APP.tell(`${many(id, x.rows.length - 1).replace(/^./, m => m.toUpperCase())} in ${x.name}`); },
});
// ---------- the keyboard ----------
const free = () => now() && !APP.leafOpen, at = () => document.activeElement?.closest?.('.li-r')?.dataset.key || current(now()).open || null, onRow = () => free() && !!at() && !document.activeElement?.closest?.('button:not(.li-box),input,.li-side');
const move = by => ev => { ev?.preventDefault?.(); const id = now(), k = at(), l = walk.keys, i = k == null ? (by > 0 ? 0 : -1) : l.indexOf(k) + by, n = l[i]; if (n == null) return; if (current(id).open) show(id, n); focus(id, n); };
key('j', 'The next one in a list', move(1), { on: free }); key('k', 'The one before', move(-1), { on: free });
// keys.js leaves Space alone on a link, since there it presses. A row is a link that Space does not press, so the list hears it itself and only has it listed for Help.
key('Space', 'Open it beside the list, or close it', null, { always: true });
document.addEventListener('keydown', ev => { if (ev.key !== ' ' || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) || APP.menuOpen?.() || !onRow() || document.activeElement.closest('.li-box')) return; const id = now(), k = at(); if (phone() || !def(id).beside) return; ev.preventDefault(); current(id).open === k ? side(id, '') : show(id, k); focus(id, k); });
key('Enter', 'Open its page', () => { if (!document.activeElement?.closest?.('a')) to(now(), at()); }, { on: onRow });      // on the row itself the link does it
key('x', 'Pick it, to do one thing with several', () => { const id = now(); if (def(id).pick) APP.verbs['li-pick'](at()); }, { on: onRow });
document.addEventListener('keydown', ev => { const id = now(); if (ev.key !== 'Escape' || ev.defaultPrevented || !id || APP.leafOpen || /^(INPUT|TEXTAREA)$/.test(ev.target.tagName) && ev.target.value) return; if (picks.get(id)?.size || picking.has(id)) { ev.preventDefault(); done(id); } else if (edits.has(id)) { ev.preventDefault(); APP.verbs['li-change'](id); } else if (sides.get(id) || current(id).open && !phone()) { ev.preventDefault(); const k = current(id).open; side(id, ''); if (k) focus(id, k); } });

/** the element that scrolls, for the page's own scroller() */
export const scroller = id => boxes.get(id)?.querySelector('.li-main') || null;
export const LIST = { define, def, draw, rows, step: step1, where, picked, export: sheet, sheet, scroller, q: current, change, title, keepable, now, side, sideOf, base, per, noun, many };
