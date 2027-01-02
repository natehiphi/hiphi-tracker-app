// Next Up 2: the filter, one for every list (R-451, SHAPE.md "Filter"). On a laptop it stands at the right and the list beside it changes at once; on a phone it is a page of its own that ends
// in "Show 15 bills". A line is a question and its answer; pressed, it opens its choices, each with the number of rows it would leave with the other filters on.
//   a filter, as a list defines it (list.js):
//     { key, name, options(): [[value, words]], test(r, value, q), many?, words?, rare?, add? }
//     many    several may be chosen: a row that fits any of them stays. Between two filters a row has to fit both
//     words   true: it is typed, not chosen. A function: what to call a value that is not among the options (an old address)
//     rare    stands under "More filters"
//     top     the choice that stands first whatever its number (No lead)
//     add     what it names is hidden until it is chosen ("Also show": stopped bills). Its numbers say how many more there would be
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as M from './m.js';
import * as UI from './ui.js';
import * as TWO from './data2.js';
import { LIST } from './list.js';

const { esc, does } = K, U = UI.U || UI, D = TWO.D || TWO, FEW = 7;      // FEW: more choices than this are sorted by number, cut, and get a box to type in
const split = v => String(v ?? '').split(',').filter(Boolean), defOf = (d, key) => (d.filters || []).find(f => f.key === key);
const valuesOf = (f, q) => f.words === true ? (String(q[f.key] || '').trim() ? [String(q[f.key]).trim()] : []) : split(q[f.key]);
const open = new Map(), whole = new Set(), typed = new Map();      // which line stands open, for each list; which of them show every choice; what is typed in its box
let naming = '', renaming = '';      // the list that is being given a name; the saved one that gets another

// ---------- the questions ----------
/** test(def, q, but): a function that says whether a row stays. but: a filter left out, to count what its choices would give */
export function test(d, q, but) {
  const all = []; const mine = d.whose?.[q.who]; if (mine) all.push(mine);
  (d.filters || []).forEach(f => { if (f.key === but) return; const v = valuesOf(f, q);
    if (f.add) { const off = f.options().map(o => o[0]).filter(x => !v.includes(x)); if (off.length) all.push(r => !off.some(x => f.test(r, x, q))); }
    else if (v.length === 1) all.push(r => f.test(r, v[0], q)); else if (v.length) all.push(r => v.some(x => f.test(r, x, q))); });
  return r => { for (const t of all) if (!t(r)) return false; return true; };
}
const say = (f, v) => f.words === true ? `“${v}”` : f.options().find(o => o[0] === v)?.[1] ?? (typeof f.words === 'function' ? f.words(v) : v);
/** chosen(id, q): what is on, in the order of the filters: [{ key, value, name, say }] */
export const chosen = (id, q) => (LIST.def(id)?.filters || []).flatMap(f => valuesOf(f, q).map(value => ({ key: f.key, value, name: f.name, say: say(f, value) })));
/** q with one choice pressed: on if it was off, off if it was on */
export const pressed = (d, q, key, value) => { const f = defOf(d, key), had = f ? valuesOf(f, q) : split(q[key]), on = had.includes(value), next = { ...q }, v = on ? had.filter(x => x !== value) : f?.many ? [...had, value] : [value]; if (v.length) next[key] = v.join(','); else delete next[key]; return next; };
/** q without any filter: whose, order and columns stay */
export const bare = (d, q) => { const n = { ...q }; (d.filters || []).forEach(f => delete n[f.key]); delete n.open; return n; };
/** a remembered list without what is gone since: a teammate who left, a deadline that has passed */
export const still = (d, q) => { const n = { ...q }; (d.filters || []).forEach(f => { if (!n[f.key] || f.words === true) return; const l = f.options().map(o => o[0]), v = split(n[f.key]).filter(x => l.includes(x)); if (v.length) n[f.key] = v.join(','); else delete n[f.key]; }); return n; };

// ---------- drawing ----------
const sign = e => [e.tagName, e.dataset.do, e.dataset.a, e.dataset.b, e.dataset.fi].join('|');
/** put(box, parts): each part is one element. Only what changed is drawn again, so the keyboard, what is being typed and the scroll stay where they are */
export function put(box, parts) {
  const was = box.parts_, e = box.contains(document.activeElement) ? document.activeElement : null, k = e && sign(e), turn = was && was.length === box.children.length ? parts.flatMap((h, i) => h === was[i] ? [] : [i]) : null;
  if (!turn || turn.length > 40) box.innerHTML = parts.join('');
  else { while (box.children.length > parts.length) box.lastElementChild.remove(); turn.forEach(i => { const t = document.createElement('template'); t.innerHTML = parts[i]; const n = t.content.firstElementChild; i < box.children.length ? box.children[i].replaceWith(n) : box.append(n); }); }
  box.parts_ = parts.slice(); if (e && !box.contains(e)) [...box.querySelectorAll(e.tagName)].find(x => sign(x) === k)?.focus({ preventScroll: true });
}
const chev = '<i class="fi-chev"></i>', plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036fʻ’‘']/g, '').toLowerCase();
function choices(id, d, f, q) {
  const on = valuesOf(f, q), left = LIST.base(d).filter(test(d, q, f.key)), n = v => { let c = 0; if (f.apart) { const t = test(d, { ...q, [f.key]: v }); for (const r of LIST.base(d)) if (t(r)) c++; return c; } for (const r of left) if (f.test(r, v, q)) c++; return c; };      // apart: choosing it also lets rows in that another rule hides, so its number is that of the list it opens
  let l = f.options().filter(o => !o[2] || on.includes(o[0])).map(([v, w]) => ({ v, w, n: n(v), on: on.includes(v) })).filter(o => o.n || o.on); const many = l.length > FEW; if (many) l = l.map((o, i) => ({ ...o, i })).sort((a, b) => b.on - a.on || (b.v === f.top) - (a.v === f.top) || b.n - a.n || a.i - b.i);
  const key = `${id}:${f.key}`, t = plain(typed.get(key) || ''), found = t ? l.filter(o => plain(o.w).includes(t)) : l, shown = whole.has(key) || t || found.length <= FEW + 1 ? found : found.slice(0, FEW);
  const row = o => `<button type="button" class="fi-one" ${does('fi-set', f.key, o.v)} aria-pressed="${o.on}"><span>${esc(o.w)}</span><em>${f.add ? '+' : ''}${o.n}</em></button>`;
  return `<div class="fi-box" role="group" aria-label="${esc(f.name)}">${many ? `<input type="search" data-fi="${esc(key)}" value="${esc(typed.get(key) || '')}" placeholder="Type to find one" aria-label="Find in ${esc(f.name)}" autocomplete="off">` : ''}${shown.map(row).join('') || `<p>${t ? 'None of that name' : 'Nothing to choose here now'}</p>`}${shown.length < found.length ? `<button type="button" class="fi-more" ${does('fi-all', key)}>${found.length - shown.length} more${chev}</button>` : ''}</div>`;
}
function line(id, d, f, q) {
  if (f.words === true) return `<div class="fi-line fi-typed"><label><span>${esc(f.name)}</span><input type="search" data-fi="${esc(id)}" data-words="${esc(f.key)}" autocomplete="off" maxlength="80"></label></div>`;      // its words are put in by fill(), never drawn over a hand that types
  const v = valuesOf(f, q), on = open.get(id) === f.key, answer = !v.length ? (f.add ? '' : f.none || 'Any') : v.length > 2 ? `${v.length} chosen` : v.map(x => say(f, x)).join(' or ');
  return `<div class="fi-line${on ? ' on' : ''}"><button type="button" class="fi-name" ${does('fi-fold', f.key)} aria-expanded="${on}"><span>${esc(f.name)}</span><b class="${v.length ? '' : 'none'}">${esc(answer)}</b>${chev}</button>${on ? choices(id, d, f, q) : ''}</div>`;
}
const same = (a, b) => { const k = o => JSON.stringify(Object.entries(o || {}).filter(([x, v]) => v && x !== 'open').sort()); return k(a) === k(b); };
export const lists = id => D.lists?.(id) || [];
/** which saved list this is, if any */
export const isList = (id, q) => lists(id).find(l => same(l.q, q)) || null;
const newName = (id, x) => U.form(`fi-name:${x.id}`, { ask: [{ key: 'name', label: 'Its new name', kind: 'text', value: x.name, must: true }], send: 'Save the name', save: v => D.renameList(x.id, v.name), then: () => { renaming = ''; again(id); } });
function saved(id, q) {
  const l = lists(id), on = open.get(id) === ':lists', any = Object.keys(q).length > (q.who ? 1 : 0), out = [];
  if (l.length) out.push(`<div class="fi-line${on ? ' on' : ''}"><button type="button" class="fi-name" ${does('fi-fold', ':lists')} aria-expanded="${on}"><span>Your saved lists</span><b class="none">${l.length}</b>${chev}</button>${on ? `<div class="fi-box">${l.map(x => renaming === String(x.id) ? `<div class="fi-form">${newName(id, x)}</div>` : `<div class="fi-own"><button type="button" class="fi-one" ${does('fi-load', x.id)} aria-pressed="${same(x.q, q)}"><span>${esc(x.name)}</span></button><button type="button" class="fi-ren" ${does('fi-rename', x.id)} aria-label="Give the list ${esc(x.name)} another name">Rename</button><button type="button" class="fi-drop" ${does('fi-drop', x.id)} aria-label="Remove the list ${esc(x.name)}">Remove</button></div>`).join('')}</div>` : ''}</div>`);
  const d = LIST.def(id), old = (d.earlier?.() || []).filter(x => !l.some(y => y.name === x.name || same(y.q, x.q))), was = open.get(id) === ':earlier';      // d.earlier(): lists somebody saved in the app before, [{ id, name, q }]
  if (old.length) out.push(`<div class="fi-line${was ? ' on' : ''}"><button type="button" class="fi-name" ${does('fi-fold', ':earlier')} aria-expanded="${was}"><span>Saved in Staff v6</span><b class="none">${old.length}</b>${chev}</button>${was ? `<div class="fi-box">${old.map(x => `<button type="button" class="fi-one" ${does('fi-early', x.id)} aria-pressed="${same(x.q, q)}"><span>${esc(x.name)}</span></button>`).join('')}</div>` : ''}</div>`);
  if (naming === id) out.push(`<div class="fi-line fi-form">${U.form(`fi-save:${id}`, { ask: [{ key: 'name', label: 'What do you call this list?', kind: 'text', value: LIST.title(id, q).slice(0, 40), must: true }], send: 'Save this list', save: v => D.saveList(id, String(v.name).trim().slice(0, 40), LIST.keepable(d, q, true)), then: () => { naming = ''; again(id); } })}</div>`);
  else if (any && !isList(id, q)) out.push(l.length < 8 ? `<div class="fi-line"><button type="button" class="fi-save" ${does('fi-save', id)}>Save this list${chev}</button></div>` : '<div class="fi-line"><p class="fi-note">You have eight saved lists. Remove one to save another.</p></div>');
  return out;
}
/** the lines, one for each filter; the same on a laptop and on a phone */
function lines(id) {
  const d = LIST.def(id), q = LIST.q(id), all = d.filters || [], rare = all.filter(f => f.rare), on = rare.some(f => valuesOf(f, q).length || open.get(id) === f.key) || whole.has(`${id}:rare`);
  const off = APP.phone.matches && chosen(id, q).length ? [`<div class="fi-line"><button type="button" class="fi-save" ${does('li-clear')}>Take all filters off</button></div>`] : [];      // on a laptop it stands beside the panel's title
  return [...all.filter(f => !f.rare).map(f => line(id, d, f, q)), ...(!rare.length ? [] : on ? rare.map(f => line(id, d, f, q)) : [`<div class="fi-line"><button type="button" class="fi-name" ${does('fi-all', `${id}:rare`)} aria-expanded="false"><span>More filters</span><b class="none"></b>${chev}</button></div>`]), ...off, ...saved(id, q)];
}
/** fill(box, id): the lines into a box that is on the page */
export function fill(box, id) { put(box, lines(id)); const q = LIST.q(id); box.querySelectorAll('[data-words]').forEach(i => { if (document.activeElement !== i || !i.kept_) i.value = q[i.dataset.words] || ''; i.kept_ = true; }); }
/** the panel's lines and its last button say what is true now, wherever the panel stands */
export function again(id) { document.querySelectorAll(`.fi[data-id="${CSS.escape(id)}"]`).forEach(b => fill(b, id)); document.querySelectorAll('.fi-show').forEach(b => { b.textContent = show(id); }); }
const show = id => { const n = LIST.rows(id, LIST.q(id)).length; return n ? `Show ${LIST.many(id, n)}` : `No ${LIST.noun(id, 0)} like that`; };
// On a phone: a page of its own, by way of the panel every page uses, so Back and Esc close it.
// Only over the list it narrows: its presses mean the list one is looking at.
U.panel('filter', id => LIST.now() === id && LIST.def(id) && ({ title: 'Filter', html: `<div class="fi" data-id="${esc(id)}"></div>`, foot: `<button type="button" class="btn main fi-show" ${does('close')}>${esc(show(id))}</button>`, after: el => { const b = el.querySelector('.fi'); if (b) fill(b, id); } }));
/** open(id): the filter of a list that is on the page */
const openIt = id => { open.delete(id); naming = renaming = ''; APP.phone.matches ? APP.leaf('filter', id) : LIST.side(id, 'filter'); };
export { openIt as open };
export const F = { open: openIt, chosen, test, pressed, bare, still, put, fill, again, lists, isList };

// ---------- what a press does ----------
const go = (id, q) => { LIST.change(id, q); again(id); };
Object.assign(APP.verbs, {
  'fi-open': id => LIST.sideOf(id) === 'filter' && !APP.phone.matches ? LIST.side(id, '') : openIt(id),
  'fi-fold': key => { const id = LIST.now(); open.get(id) === key ? open.delete(id) : open.set(id, key); naming = renaming = ''; again(id); },
  'fi-all': key => { whole.add(key); again(LIST.now()); },
  'fi-set': (key, value) => { const id = LIST.now(), q = LIST.q(id); go(id, pressed(LIST.def(id), q, key, value)); },
  'fi-save': id => { naming = id; open.delete(id); again(id); document.querySelector('.fi-form input')?.focus(); },
  'fi-load': k => { const id = LIST.now(), l = lists(id).find(x => String(x.id) === String(k)); if (l) go(id, isList(id, LIST.q(id))?.id === l.id ? { who: LIST.q(id).who } : still(LIST.def(id), l.q)); },      // a second press goes back to the usual list
  'fi-early': k => { const id = LIST.now(), x = (LIST.def(id).earlier?.() || []).find(l => String(l.id) === k); if (x) go(id, { ...x.q }); },
  'fi-rename': k => { const id = LIST.now(); if (LIST.sideOf(id) !== 'filter' && !APP.leafOpen) openIt(id); renaming = String(k); open.set(id, ':lists'); again(id); const i = [...document.querySelectorAll('.fi-form input')].find(e => e.getClientRects().length); i?.focus(); i?.select(); i?.closest('.fi-form')?.scrollIntoView({ block: 'nearest' }); },
  'fi-drop': async k => { const id = LIST.now(); await APP.change(() => D.dropList(k), { stay: true }); again(id); },
});
APP.saves?.('fi-drop');
// Typing: in a line's own box only its choices change, at once. The words of the list wait until the hand rests, because the whole list follows them.
let rest = 0;
document.addEventListener('input', ev => {
  const i = ev.target, k = i.dataset?.fi; if (!k) return; const id = LIST.now(); clearTimeout(rest);
  if (i.dataset.words) { rest = setTimeout(() => { const q = { ...LIST.q(id) }; i.value.trim() ? q[i.dataset.words] = i.value.trim() : delete q[i.dataset.words]; go(id, q); }, 180); return; }
  typed.set(k, i.value); const at = i.selectionStart; again(id); const j = document.querySelector(`.fi-box [data-fi="${CSS.escape(k)}"]`); if (j) { j.focus(); j.setSelectionRange(at, at); }
});
M.on(() => { const id = LIST.now(); if (id && document.querySelector('.fi')) queueMicrotask(() => again(id)); });      // a list that was saved or taken away
