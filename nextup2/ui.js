// Next Up 2: the shared pieces (R-451, CONTRACT.md): the words on top of a page, a panel, a menu, a form, an empty place, Nudge, the bar for many, and one Undo for many.
// tops, menu, form, empty and nudge give back html; panel registers one for APP.leaf; bar draws itself. `html` is put in as it is, all other words are escaped here.
import * as M from './m.js';
import * as C from './count.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { basis } from './keep.js';
const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const down = '<svg class="u-down" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.500 6 4.500 4.500L12.500 6" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// ---------- the words on top ----------
/** tops(): the pages that belong together, the open one marked. Nothing when there is only one. A page that puts them in its own html gets no second row from the frame. */
export const tops = () => { const l = APP.tops(), w = APP.phone.matches && APP.at.v !== 'find' && APP.backName(); if (l.length > 1 && w) return `<div class="u-tops"><button type="button" ${does('pageback')}>${line('back', 24, 3)}<span class="u-way">${esc(w)}</span></button></div>`; return l.length < 2 ? '' : `<nav class="u-tops" aria-label="${esc(APP.placeName())}">${l.map(x => `<a href="${esc(x.href)}" ${does('go', x.key)}${x.on ? ' aria-current="page"' : ''}>${esc(x.say)}${x.n ? ` <span>${x.n}</span>` : ''}</a>`).join('')}</nav>`; };

APP.topsHtml = tops;

// ---------- a panel ----------
/** panel('talk', arg => ({ title, sub?, html, foot?, after?(el) })): opened with APP.leaf('talk', arg). foot: html that stays in sight at the foot, one dark button */
export const panel = (id, draw) => K.place(id, arg => { const p = draw(arg) || { title: 'This is not here any more', html: '' };
  return { title: esc(p.title), sub: p.sub ? esc(p.sub) : '', tone: 'none u-panel', html: `${p.html || ''}${p.foot ? `<div class="p-foot u-foot">${p.foot}</div>` : ''}`, after: p.after }; });
/** after: typeIn puts the cursor into the first field on a laptop, in a panel that is opened to type something (round 2). On a phone the keyboard would hide the rest. */
export const typeIn = () => { if (!APP.phone.matches) setTimeout(() => { const i = document.querySelector('#leaf input[type=text],#leaf textarea'); if (i && document.activeElement?.id === 'leaf-title') i.focus({ preventScroll: true }); }, 60); };
/** a panel of today's, drawn as a page. head: false leaves its title out, for a page that says it itself */
export const asPage = (id, arg, { title, sub, head = true } = {}) => { const p = APP.places[id](arg); return { html: `${head ? `<h1 class="d">${title || p.title}</h1>` : ''}${sub ?? p.sub ? `<p class="u-sub">${sub ?? p.sub}</p>` : ''}<div class="u-was leaf-body">${p.html}</div>`, after: p.after }; };

// ---------- a menu ----------
const menus = new Map(); let shown = null;      // shown: the id of the open one
/** menu('more:HB 1523', 'More', () => [{ say, now?, press, admin?, away? }], { small }): seven lines at most, each with its present value on the right */
export const menu = (id, words, lines, { small = false } = {}) => { menus.set(id, lines); return `<button type="button" class="btn second small u-open${small ? ' u-small' : ''}" aria-haspopup="menu" aria-expanded="${shown === id}" ${does('u-menu', id)}><span>${esc(words)}</span>${down}</button>`; };
const button = () => $$('[data-do=u-menu]').find(b => b.dataset.a === shown && b.getClientRects().length), box = () => { let m = $('#u-menu'); if (!m) { m = document.createElement('div'); m.id = 'u-menu'; m.setAttribute('role', 'menu'); m.hidden = true; document.body.append(m); } return m; };
const linesOf = id => { const l = (menus.get(id)?.() || []).filter(x => x && (!x.admin || M.admin())); if (l.length > 7) console.warn(`the menu ${id} has ${l.length} lines, seven are the most`); return l.filter(x => !x.away).concat(l.filter(x => x.away)); };
export const shutMenu = back => { if (!shown) return; const b = button(); shown = null; const m = box(); m.hidden = true; m.innerHTML = ''; document.documentElement.classList.remove('u-menu-on'); $$('[data-do=u-menu]').forEach(x => x.setAttribute('aria-expanded', 'false')); if (back && b) b.focus({ preventScroll: true }); };
APP.menuOpen = () => !!shown;
APP.verbs['u-menu'] = (id, b, el, ev) => {
  if (shown === id) return shutMenu(true); shutMenu(); const l = linesOf(id); if (!l.length) return; shown = id; el.setAttribute('aria-expanded', 'true'); const m = box();
  m.innerHTML = l.map((x, i) => `<button type="button" role="menuitem"${x.away && i && !l[i - 1].away ? ' class="u-away"' : ''} ${does(...x.press)}><span>${esc(x.say)}${x.admin ? ' <i>admin</i>' : ''}</span>${x.now ? `<em>${esc(x.now)}</em>` : ''}</button>`).join('');
  m.setAttribute('aria-label', el.textContent.trim()); m.hidden = false; document.documentElement.classList.add('u-menu-on');
  if (APP.phone.matches) m.removeAttribute('style');
  else { const r = el.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, under = r.bottom + 6 + h <= innerHeight - 8; m.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`; m.style.top = `${under ? r.bottom + 6 : Math.max(8, r.top - 6 - h)}px`; }
  if (!ev?.detail) $('button', m).focus({ preventScroll: true });      // opened with the keyboard: it goes on in the menu
};
// A press on a line: the menu goes first and its button has the focus again, so that whatever opens next knows where to go back to.
document.addEventListener('click', ev => {
  if (!shown) return; const inside = ev.target.closest?.('#u-menu'); if (inside) { if (ev.target.closest('[role=menuitem]')) shutMenu(true); return; }
  if (ev.target.closest?.('[data-do=u-menu]')?.dataset.a === shown) return; shutMenu();
  if (APP.phone.matches) { ev.preventDefault(); ev.stopPropagation(); }      // on a phone that press only puts the sheet away
}, true);
document.addEventListener('keydown', ev => {
  if (!shown) return; const l = $$('#u-menu [role=menuitem]'), i = l.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i < 0 ? l.length - 1 : i - 1, Home: 0, End: l.length - 1 }[ev.key];
  if (ev.key === 'Escape' || ev.key === 'Tab') { shutMenu(true); if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); } return; }
  if (to != null) { ev.preventDefault(); ev.stopImmediatePropagation(); l[(to + l.length) % l.length].focus({ preventScroll: true }); }
}, true);
addEventListener('resize', () => shutMenu()); addEventListener('popstate', () => shutMenu());

// ---------- a form ----------
const forms = new Map(), keyOf = (id, key) => `f:${id}:${key}`, list = v => { try { return JSON.parse(v || '[]'); } catch { return []; } };
const valueOf = (id, x) => { const v = K.drafts[keyOf(id, x.key)]; return x.kind === 'many' ? (v === undefined ? x.value || [] : list(v)) : v === undefined ? x.value ?? '' : v; };
const valuesOf = id => Object.fromEntries((forms.get(id)?.ask || []).map(x => [x.key, valueOf(id, x)])), empty1 = v => Array.isArray(v) ? !v.length : !String(v ?? '').trim();
const sendSays = id => { const f = forms.get(id); return typeof f.send === 'function' ? f.send(valuesOf(id)) : f.send; };
// shared: a text the whole team keeps. What was typed earlier may have been begun from words that a teammate has changed since: then theirs stand above the box, and the first Save asks (round 2).
const told = new Map(), changed = (id, x) => { const k = keyOf(id, x.key), v = K.drafts[k], from = x.shared && v !== undefined ? basis('d:' + k) : null, now = String(x.value ?? ''); return from != null && from !== now && String(v).trim() !== now ? now : null; };
const LONG = 6, field = (id, x) => {
  const v = valueOf(id, x), n = `data-f="${esc(id)}" data-key="${esc(x.key)}"`, own = `id="${esc(keyOf(id, x.key))}" ${n}${x.note ? ` aria-describedby="${esc(keyOf(id, x.key))}:n"` : ''}${x.must ? ' aria-required="true"' : ''}`;
  const chip = ([k, words]) => { const on = x.kind === 'many' ? v.includes(String(k)) : String(v) === String(k); return `<button type="button" class="u-chip" aria-pressed="${on}" ${does('u-pick', keyOf(id, x.key), k)}>${esc(words)}</button>`; };
  const chips = x.kind === 'many' || x.kind === 'one' && x.options.length <= LONG, body = chips ? `<div class="u-chips" role="group" aria-labelledby="${esc(keyOf(id, x.key))}:l" ${n}>${x.options.map(chip).join('')}</div>`
    : x.kind === 'one' ? `<select ${own}>${x.must && empty1(v) ? '<option value="">Choose</option>' : ''}${x.options.map(([k, w]) => `<option value="${esc(k)}"${String(v) === String(k) ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select>`
    : x.kind === 'long' ? `<textarea rows="4" ${own}>${esc(v)}</textarea>` : `<input type="${{ date: 'date', time: 'time', link: 'url' }[x.kind] || 'text'}" autocomplete="off" value="${esc(v)}" ${own}>`;
  return `<div class="u-field">${(t => t == null ? '' : `<div class="u-theirs"><p><b>As it stands now</b></p><p>${t ? esc(t).replace(/\n/g, '<br>') : 'Nothing: somebody took it away'}</p></div>`)(changed(id, x))}${chips ? `<p class="u-label" id="${esc(keyOf(id, x.key))}:l">${esc(x.label)}</p>` : `<label class="u-label" for="${esc(keyOf(id, x.key))}">${esc(x.label)}</label>`}${body}${x.note ? `<p class="u-note" id="${esc(keyOf(id, x.key))}:n">${esc(x.note)}</p>` : ''}<p class="u-miss" hidden></p></div>`;
};
/** form('talk:12', { ask: [{ key, label, kind, value?, options?, must?, note?, shared? }], note?, send, save(values), then?(entry) }). kind: text long one many date time link.
 *  What is typed is kept until it is saved. ask: [] with a note and a send that names the step is the question before a step that cannot be taken back. */
export const form = (id, f) => { forms.set(id, f); return `<form class="u-form" data-form="${esc(id)}" novalidate>${f.ask.map(x => field(id, x)).join('')}${f.note ? `<p class="u-note">${esc(f.note)}</p>` : ''}<button type="submit" class="btn main u-send"><span>${esc(sendSays(id))}</span>${line('next', 28)}</button></form>`; };
const drop = id => (forms.get(id)?.ask || []).forEach(x => { told.delete(keyOf(id, x.key)); delete K.drafts[keyOf(id, x.key)]; }); APP.dropForm = drop;
const formEl = id => $$('[data-form]').find(e => e.dataset.form === id && e.getClientRects().length), says = id => { const b = formEl(id) && $('.u-send span', formEl(id)); if (b) b.textContent = sendSays(id); };
async function send(id) {
  const f = forms.get(id), el = formEl(id); if (!f || !el || APP.resting()) return; const v = valuesOf(id), miss = f.ask.find(x => x.must && empty1(v[x.key]));
  $$('.u-miss', el).forEach(p => { p.hidden = true; });
  if (miss) { const at = $$('[data-f]', el).find(x => x.dataset.key === miss.key), p = $('.u-miss', at.closest('.u-field')); p.textContent = miss.options ? 'Choose one first' : 'This is still empty'; p.hidden = false; APP.say(`${miss.label}. ${p.textContent}`); return (at.matches('div') ? $('button', at) : at).focus(); }
  const seen = () => (forms.get(id)?.ask || []).forEach(x => { const t = changed(id, x); if (t != null) told.set(keyOf(id, x.key), t); }), news = f.ask.find(x => { const t = changed(id, x); return t != null && told.get(keyOf(id, x.key)) !== t; });
  if (news) { seen(); APP.trouble({ plain: true, message: 'Somebody has changed this since you began. It stands above your words. Save again to put yours in its place.' }); return $('textarea, input', formEl(id))?.focus(); }
  const e = await APP.change(() => f.save(v), { stay: true, el: $('.u-send', el) }); if (!e) return seen();
  // What was typed on while it saved is not in what was saved: it stays in the box, and the form stays open for it (round 2).
  const on = f.ask.filter(x => /^(long|text)$/.test(x.kind)).map(x => { const k = keyOf(id, x.key), t = String(K.drafts[k] ?? ''), was = String(v[x.key] ?? ''); return !t.trim() || t === was ? null : [k, x.shared || x.value || !t.startsWith(was) ? t : t.slice(was.length).trim(), x]; }).filter(x => x && x[1]);
  drop(id); if (on.length) { on.forEach(([k, t, x]) => { if (x.shared) basis('d:' + k, String(v[x.key] ?? '')); K.drafts[k] = t; }); APP.redraw(); const b = formEl(id) && $$('[data-f]', formEl(id)).find(y => y.dataset.key === on[0][2].key); if (b) { b.focus({ preventScroll: true }); b.setSelectionRange?.(b.value.length, b.value.length); } return; }
  if (f.then) f.then(e); else APP.redraw();
}
document.addEventListener('submit', ev => { const id = ev.target.dataset?.form; if (id == null) return; ev.preventDefault(); send(id); });
const typedIn = ev => { const { f, key } = ev.target.dataset || {}; if (f == null || !forms.has(f)) return; const x = forms.get(f).ask.find(y => y.key === key); if (x?.shared && K.drafts[keyOf(f, key)] === undefined) basis('d:' + keyOf(f, key), String(x.value ?? '')); K.drafts[keyOf(f, key)] = ev.target.value; const p = $('.u-miss', ev.target.closest('.u-field')); if (p) p.hidden = true; says(f); }; document.addEventListener('input', typedIn); document.addEventListener('change', typedIn);
APP.verbs['u-pick'] = (k, v, el) => {
  const id = el.closest('[data-form]').dataset.form, x = forms.get(id).ask.find(y => keyOf(id, y.key) === k), was = valueOf(id, x);
  K.drafts[k] = x.kind === 'many' ? JSON.stringify(was.map(String).includes(v) ? was.map(String).filter(y => y !== v) : [...was.map(String), v]) : v;
  const now = valueOf(id, x); $$('button', el.parentElement).forEach(b => b.setAttribute('aria-pressed', x.kind === 'many' ? now.includes(b.dataset.b) : now === b.dataset.b)); $('.u-miss', el.closest('.u-field')).hidden = true; says(id);
};

// ---------- small ones ----------
/** empty('No food bill has a hearing yet.', 'See the 15 that need one', press), and a second way on where one is not enough: its words and its press */
export const empty = (say, label, press, other, press2) => `<div class="u-empty"><p>${esc(say)}</p>${[[label, press], [other, press2]].map(([w, p]) => w && p ? `<button type="button" class="btn second small" ${does(...p)}>${esc(w)}${line('next', 24)}</button>` : '').join('')}</div>`;
/** nudge(j, 'Patti'): the button, or who has reminded them and when, for everybody */
export const nudge = (j, p, named) => { const r = j.reminded?.[p]; return r && C.nudged?.(j, p) ? `<span class="u-nudged">${K.tickOn ? K.tickOn(22) : ''}Nudged ${esc(M.dayOf(r.at) ? M.when(r.at) : M.time(r.at).replace(/ [AP]M$/, ''))} by ${esc(r.mine ? 'you' : r.by)}</span>` : `<button type="button" class="btn second small u-small" ${does('leaf', 'nudge', `${j.id}|${p}`)} aria-label="Nudge ${esc(p)}"><span>Nudge${named ? `<span class="nudge-name"> ${esc(p)}</span>` : ''}</span></button>`; };

/** bar('3 picked', [{ say, press }], donePress): the dark bar at the foot. bar(null) takes it away; another page does so too. On a phone two of them stand there and the rest are under More */
export function bar(say, l = [], done) {
  let b = $('#u-bar'); if (say == null) { if (b) b.hidden = true; document.documentElement.classList.remove('u-bar-on'); return; }
  if (!b) { b = document.createElement('div'); b.id = 'u-bar'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'What to do with these'); $('#page').append(b); }
  const one = x => `<button type="button" ${does(...x.press)}>${esc(x.say)}</button>`, few = APP.phone.matches && l.length > 3, all = l.filter(x => x.all), acts = l.filter(x => !x.all);
  b.innerHTML = `<b>${esc(say)}</b><div class="u-acts">${(few ? acts.slice(0, 2) : acts).map(one).join('')}${few && acts.length > 2 ? menu('u-bar', 'More', () => acts.slice(2)) : ''}</div><div class="u-end">${all.map(one).join('')}${done ? one({ say: 'Done', press: done }) : ''}</div>`; b.hidden = false; document.documentElement.classList.add('u-bar-on');
}
APP.left = () => { bar(null); shutMenu(); };      // app.js calls it when another page opens

/** many(n => `Lead is Patti on ${n} bills`, bills, b => A.lead(b, 'Patti')) -> one entry with one Undo. Saved one after another; where one fails, the others stand and the line says why */
export async function many(say, items, fn) {
  const done = [], half = []; let why = null, n = 0;      // half: one that was saved only in part. It is not counted, and Undo takes that part back too
  for (const x of items) { try { const e = await fn(x); n++; if (e) done.push(e); } catch (x1) { why ||= x1; if (x1?.half) half.push(x1.half); if (!x1?.plain && x1?.code !== 'P0001') break; } }      // what is no refusal is the connection: the rest would fail as well
  if (why && !done.length && !half.length) throw why; if (!done.length && !half.length) return null;
  const words = typeof say === 'function' ? say(done.length) : say, reason = why && (why.plain || why.code === 'P0001' ? why.message : 'The tracker did not answer.');
  return { on: `many:${done.map(e => e.on).join()}`, say: why ? `${n} of ${items.length} saved. ${reason}` : words, more: !!why, back: done.some(e => !e.back) ? null : async () => { for (const e of [...half, ...done.slice().reverse()]) await e.back(); } };
}
