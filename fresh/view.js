// The fresh design (R-451): the one screen. A view says which lines stand open; the head says it in one sentence; opening a line parts the road around it.
import { M, me, all, mine, things, cardBills, when, risk, walls, since, step, group } from './facts.js';
import * as Lay from './lay.js';
import * as Draw from './draw.js';
import * as Bill from './bill.js';
import * as Act from './act.js';
import { find, what, known } from './find.js';
import * as say from './say.js';

const $ = (s, r = document) => r.querySelector(s), { G } = Lay, { esc } = say;
export const V = { mode: null, back: null, scope: 'mine', on: null };      // mode: { kind: 'road' | 'set' | 'bill', key, id }, on: the line the hand or the keys are at
let el, raf = 0, told = '', fresh = false;
const own = () => V.scope === 'mine', pool = () => own() ? mine() : all(), home = () => things().length ? 'mine' : 'all';

/** which bills a view opens, and its answer in one sentence */
function setOf(key) {
  const [k] = key.split(':'), v = key.slice(k.length + 1);
  if (k === 'find') return find(v);
  if (k === 'due') { const l = things().filter(j => String(when(j)) === v); return { ns: l.flatMap(cardBills).map(b => b.number), h: l.length ? `${say.together(l)}.` : 'All done.', p: '' }; }
  return what(key, k === 'person' ? all() : pool(), own());
}

// ---------- the head: one sentence, whose bills, find ----------
function head(S) {
  const m = V.mode, th = things(), now = th.filter(M.isToday), go = (k, x) => `<button type="button" class="go" data-key="${k}">${x}</button>`; let h = '', p = '', b = '';
  if (m.kind === 'road' && V.scope === 'mine') {
    if (th.length) { const o = say.opening(th[0]); h = `${esc(me())}, ${o[0].toLowerCase()}${esc(o.slice(1)).replace(/\b([HS]B) (?=\d)/g, '$1\u00a0')}`; b = `<button type="button" class="b1" data-card="${esc(th[0].id)}">${say.press(th[0])}</button>`; const more = now.length - (M.isToday(th[0]) ? 1 : 0), rest = th.length - more - 1; p = [more ? `${more} more today` : '', rest ? `${rest} later` : ''].filter(Boolean).join(', '); if (p) p += '.'; if (fresh) p = 'Lines are bills, near days are wide.'; }
    else h = `${esc(me())}, nothing is with you now.`, p = mine().length ? `These are your ${say.many(mine().length, 'bill')}.` : 'You have no bills yet. Everyone’s shows them all.';
  } else if (m.kind === 'road' && V.scope === 'all') { const r = risk().length; h = `${th.length || mine().length ? '' : `${esc(me())}, nothing is with you now. `}${r} of ${all().length} bills at risk.`; const n = since().posted.length; p = n ? go('since', `${n} got a hearing since ${M.date(since().t).startsWith('Fri') ? 'Friday' : M.date(since().t)}`) : ''; }
  else if (m.kind === 'road') { const a = say.busiest(); h = a ? `${a.p === me() ? 'You have' : `${esc(a.p)} has`} the most to do: ${say.many(a.jobs.length, 'thing')}, ${a.today} today.` : 'Nobody has anything to do now.'; }
  else if (m.kind === 'set') { h = esc(S.h); p = `${esc(S.p || '')}${S.who ? ` ${out(`teammate/${(M.personOf(S.who)?.initials || '').toLowerCase()}`, `${S.who} in Next Up 2`)}` : S.leg ? ` ${out(`legislator/${S.leg.id}`, `${S.leg.last} in Next Up 2`)}` : ''}${S.none ? ` ${known().slice(0, 3).map(c => go(`find:${c.name.split(/[ ,]/)[0]}`, c.name.split(/[ ,]/)[0])).join(' ')} ${out('bills', 'All bills in Next Up 2')}` : ''}`; }
  const where = m.kind === 'bill' && V.back?.kind === 'set' ? 'Back' : 'The road';
  $('#say').className = m.kind === 'road' ? '' : 'with'; $('#say').innerHTML = `${m.kind === 'road' ? '' : `<button type="button" class="back">${where}</button>`}${h ? `<div><${m.kind === 'bill' ? 'p' : 'h1'} id="answer">${h}</${m.kind === 'bill' ? 'p' : 'h1'}>${p ? `<p>${p}</p>` : ''}</div>` : ''}${b}`;
  $('#scope').innerHTML = [['mine', 'My bills'], ['all', 'Everyone’s'], ['people', 'By person']].map(([k, t]) => `<button type="button" data-scope="${k}" aria-pressed="${V.scope === k}">${t}</button>`).join('');
  document.title = `${m.kind === 'bill' ? m.id : 'The road'}, practice`;
}
const out = (a, x) => `<a class="go" href="${esc(Bill.there(a))}" target="_blank" rel="noopener">${esc(x)}</a>`;

// ---------- showing a view ----------
const avail = () => Math.max(G.small ? 520 : 430, Math.floor(innerHeight - el.stage.getBoundingClientRect().top - scrollY - .5));
function tall(h) { G.H = Math.round(h); el.stage.style.height = `${G.H}px`; Draw.size(); }
/** push: the address changes and the page goes to its top. Without it the same view is drawn again: after a refresh, a new size or the letters' arrival */
export function show(m, push = true) {
  const was = V.mode, same = !push && was?.kind === m.kind; if (m.scope) V.scope = m.scope; V.mode = m; if (m.kind !== 'bill') V.back = m; if (push) told = '';
  if (push && was && fresh) { fresh = false; try { localStorage.setItem('fresh-road', '1'); } catch { /* it is said again next time */ } }
  if (push && was) history.pushState(null, '', address(m)); Lay.clockIn(); G.small = innerWidth <= 760; document.body.dataset.view = m.kind; document.body.dataset.scope = V.scope;
  const S = m.kind === 'set' ? setOf(m.key) : null; head(S); G.W = el.stage.clientWidth; el.plate.hidden = true; el.road.hidden = m.kind === 'bill'; el.bill.hidden = m.kind !== 'bill'; el.caps.replaceChildren(); el.axis.replaceChildren(); let L;
  if (m.kind === 'bill') { V.on = m.id; const typed = same ? keep() : null; el.bill.innerHTML = Bill.page(M.bill(m.id), told); if (typed) typed(); L = fit(); options(L); }
  else { const make = () => m.kind === 'set' ? Lay.set(S.ns) : V.scope === 'people' ? Lay.people() : Lay.road(V.scope, Act.finished(), rowsH); let rowsH; tall(avail()); L = make(); if (L.rows.length) { options(L); rowsH = L.rows.reduce((h, n) => h + optionOf(n).offsetHeight, 0); L = make(); } if (L.need > G.H + 1) { tall(L.need); L = make(); } if (V.on && !L.s.has(V.on)) V.on = null; options(L); words(L); captions(L); days(L); }
  Draw.light(m.kind === 'bill' ? null : V.on, false); Draw.move(L); if (push && was && scrollY) scrollTo(0, 0);
}
/** the gap in the road is as tall as what is in it */
function fit() {
  const top = G.small ? 22 : innerHeight <= 760 ? 26 : 56; el.bill.style.top = `${top}px`; tall(Math.max(avail(), el.bill.offsetHeight + top + (G.small ? 40 : 60)));
  const w = $('.way', el.bill), at = $('.at', w) || $('.now', w), r = el.stage.getBoundingClientRect(); return Lay.bill(V.mode.id, w.getBoundingClientRect().top - r.top + 13, at.getBoundingClientRect().left - r.left + 8, top + el.bill.offsetHeight + (G.small ? 14 : 34));
}
/** what somebody was typing stays, and so does the place in it, when the same bill is drawn again */
function keep() { const l = [...el.bill.querySelectorAll('input,textarea,select')].map(e => [e.id, e.value, e === document.activeElement ? [e.selectionStart, e.selectionEnd] : null]), id = document.activeElement?.id; return () => { l.forEach(([k, v, at]) => { const e = document.getElementById(k); if (!e || v === '') return; e.value = v; if (at) { e.focus({ preventScroll: true }); try { e.setSelectionRange(...at); } catch { /* a list has no place in it */ } } }); if (id === 'bt' || id === 'was') document.getElementById(id)?.focus({ preventScroll: true }); }; }

function options(L) {
  const of = new Map(L.labels.map(l => [l.n, l])), seen = L.kind === 'people' ? L.labels.map(l => l.n) : L.kind === 'bill' ? [] : L.B.filter(b => (L.s.get(b.number)?.a ?? 0) > .02).map(b => b.number);
  el.road.replaceChildren(...seen.map((n, i) => { const e = document.createElement('div'), l = of.get(n); e.id = `o${i}`; e.role = 'option'; e.dataset.n = n; e.setAttribute('aria-selected', V.on === n); e.setAttribute('aria-label', l?.aria || (l?.jobs && l.jobs.flatMap(cardBills).length > 1 ? `${say.together(l.jobs)}. ` : '') + say.full(M.bill(n))); if (l) { e.className = `on${l.hot ? ' hot' : ''}${l.row >= 0 ? ' row' : ''}${l.set ? ' set' : ''}${V.on === n ? ' cur' : ''} ${l.cls || ''}`; e.innerHTML = l.html; } return e; }));
  el.road.setAttribute('aria-label', `${L.kind === 'people' ? 'The team, by person' : L.kind === 'set' ? $('#answer')?.textContent || 'Bills' : `${seen.length} bills, each a line`}. Up and down move along them, Enter opens one.`); active();
}
const optionOf = n => [...el.road.children].find(e => e.dataset.n === n) || null, active = () => { const e = V.on && optionOf(V.on); if (e) el.road.setAttribute('aria-activedescendant', e.id); else el.road.removeAttribute('aria-activedescendant'); };
/** the words stand above their own line, beside their dot where there is room; the road bends only after the last of them */
function words(L) {
  const left = G.small ? 16 : 40, most = G.W * .66; let end = 0;
  let y = 4; L.rows.forEach(n => { const e = optionOf(n); e.style.transform = `translate(0,${y}px)`; y += e.offsetHeight; });
  L.labels.forEach(l => { const e = optionOf(l.n); if (l.row >= 0) return; const w = e.offsetWidth, h = e.offsetHeight, x = l.dot == null ? l.x ?? left : Math.max(left, Math.min(l.dot + 15, most - w)); end = Math.max(end, x + w); e.style.transform = `translate(${Math.round(x)}px,${Math.round(l.y - h - (l.person ? 12 : 5))}px)`; });
  L.bend(Math.max(G.W * .42, Math.min(most, end + 14)));
}
function captions(L) {
  const c = L.captions(); c.forEach((x, i) => { const e = document.createElement('button'); e.type = 'button'; e.className = 'cap'; e.dataset.key = x.key; e.innerHTML = x.html; el.caps.append(e); if (G.small) { e.style.left = `${16 + i * (G.W - 32) / c.length}px`; e.style.top = `${L.capY}px`; return; } e.style.left = `${x.x}px`; e.style.top = `${x.top ?? (x.mid != null ? x.mid - e.offsetHeight / 2 : x.bottom - e.offsetHeight)}px`; });
  // a day's line stops where words stand on it
  const r0 = el.stage.getBoundingClientRect(); L.gaps = G.small ? [] : [...el.caps.children].map(e => { const r = e.querySelector('span').getBoundingClientRect(), q = e.getBoundingClientRect(); return [q.left - r0.left, r.right - r0.left + 4, q.top - r0.top, q.bottom - r0.top]; });
  const k = document.createElement('p'); k.className = 'key'; k.innerHTML = L.kind === 'people' ? '<i></i>to do' : `<i></i>to do<i class="r"></i>hearing<i class="s"></i>stops`; el.caps.append(k);
}
/** the days on top, near ones first; a day that would touch another one is left out, the days on which bills stop before the others */
function days(L) {
  const t0 = M.now() - (M.now() % 24), at = n => t0 + n * 24, sh = t => { const [w, d, m] = M.date(t).split(' '); return `${d} ${G.small ? m.slice(0, 3) : m}`; }, wk = n => M.date(at(n) + 12).split(' ')[0], work = [1, 2, 3, 4].filter(n => !/^S/.test(wk(n)));
  const put = (t, s, gate, l) => { const e = document.createElement('span'); e.textContent = s; if (gate) e.className = 'gate'; el.axis.append(e); return { e, w: e.offsetWidth, x: l ? Lay.xOf(t) : Lay.xOf(t) - e.offsetWidth / 2 }; }, used = [], lay1 = d => { used.push([d.x, d.x + d.w]); d.e.style.left = `${d.x}px`; }; el.axis.style.top = `${L.axisY}px`;
  lay1(put(M.now(), 'Today', true, true)); let right = G.W - 4; const stops = L.walls.length ? L.walls.map(w => w.t) : M.gates().map(g => g.t);
  stops.slice().sort((a, b) => b - a).forEach(t => { const d = put(t, sh(t), L.walls.length > 0); d.x = Math.min(d.x, right - d.w); if (d.x < used[0][1] + 8) { d.e.remove(); return; } right = d.x - 7; lay1(d); });
  const rest = work.slice(0, L.kind === 'road' ? 1 : 3).map(n => put(at(n), wk(n), false, true)); if (L.kind === 'road' && own()) { const b = L.B.filter(x => L.s.get(x.number).a > .02 && M.stands(x) === 'final').at(-1); if (b) rest.push(put(b.gate.t, sh(b.gate.t))); }
  rest.forEach(d => { d.x = Math.min(d.x, G.W - 4 - d.w); if (used.some(u => d.x < u[1] + 6 && d.x + d.w > u[0] - 6)) d.e.remove(); else lay1(d); });
}

// ---------- opening, going back ----------
export function open(n) { if (V.mode.kind === 'road' && V.scope === 'people') { show({ kind: 'set', key: n === 'nobody' ? 'find:no lead' : `person:${n}` }); return $('#answer')?.focus?.(); }
  const l = V.mode.kind === 'road' && Draw.laid().labels.find(x => x.n === n), some = l?.jobs?.flatMap(cardBills); if (some?.length > 1) return show({ kind: 'set', key: `due:${when(l.jobs[0])}` }); show({ kind: 'bill', id: n }); $('#bt').focus({ preventScroll: true }); }
export function card(id) { const j = things().find(x => x.id === id); if (!j) return; const l = cardBills(j); if (l.length > 1) return show({ kind: 'set', key: `due:${when(j)}` }); show({ kind: 'bill', id: l[0].number }); $('#bt').focus({ preventScroll: true }); }
export function back() { const n = V.mode.kind === 'bill' ? V.mode.id : null, t = n && V.back ? V.back : { kind: 'road' }; if (t.kind === 'road') el.find.value = ''; V.on = n; show(t); el.road.focus({ preventScroll: true }); if (V.on) point(V.on); }

// ---------- doing something on a bill ----------
const said = t => { el.live.textContent = ''; setTimeout(() => { el.live.textContent = t; }, 60); };
async function did(p) { const r = await p; if (r.sorry) { const e = $('.err', el.bill); if (e) { e.textContent = r.sorry; Draw.move(fit()); } return; } if (!r.e || V.mode.kind !== 'bill') return; told = ''; show(V.mode, false); const w = $('#was'); if (w) { w.focus({ preventScroll: true }); near(w); } else $('#wr')?.focus(); said(`${r.e.say}. ${say.hasNow(M.bill(V.mode.id))}`); }
const near = e => { const r = e.getBoundingClientRect(); if (r.top < 8 || r.bottom > innerHeight - 8) scrollBy({ top: r.top - 90, behavior: 'instant' }); };
export async function undo(e) { const r = await Act.undo(e); if (r.sorry) return said(r.sorry); if (!r.bill) return; show({ kind: 'bill', id: r.bill }, V.mode.id !== r.bill || V.mode.kind !== 'bill'); told = `Taken back. ${r.bill} is as it was.`; show(V.mode, false); $('#was')?.focus({ preventScroll: true }); said(told); }
const wrong = (t, f) => { $('.err', el.bill).textContent = t; $(f)?.focus(); Draw.move(fit()); };
function act(k, v) {
  const b = M.bill(V.mode.id), j = step(b);
  if (k === 'undo') return undo(Act.last(b.number)); if (k === 'next') return card(v); if (!j) return;
  if (k === 'approve') return did(Act.approve(j)); if (k === 'filed') return did(Act.filed(j)); if (k === 'asked') return did(Act.asked(j)); if (k === 'start') return did(Act.start(j)); if (k === 'position') return did(Act.position(b.number, +v));
  if (k === 'send') { const t = $('#wr').value.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean); return t.length ? did(Act.send(j, t)) : wrong('Write something first.', '#wr'); }
  if (k === 'copy') return copy(M.letter(j) || []);
}
/** the words, to paste at the Capitol. Where the browser does not let a page copy, they are selected instead */
async function copy(l) { const e = $('[data-do=copy]', el.bill); try { await navigator.clipboard.writeText(l.join('\n\n')); e.textContent = 'Copied'; said('Copied'); } catch { getSelection().selectAllChildren($('#words')); wrong('This browser did not let the page copy. The words are selected: copy them now.'); } }

// ---------- the hand and the keys ----------
export function point(n, x, y, keys) {
  if (V.on !== n || keys) { V.on = n; el.road.querySelectorAll('.cur,[aria-selected=true]').forEach(e => { e.classList.remove('cur'); e.setAttribute('aria-selected', false); }); const e = n && optionOf(n); if (e) { e.classList.toggle('cur', e.classList.contains('on')); e.setAttribute('aria-selected', true); } active(); Draw.light(n, !!keys || el.road.matches(':focus-visible')); }
  const e = n && optionOf(n); if (!n || x == null || !e || e.querySelector('.nick') || V.scope === 'people' && V.mode.kind === 'road') { el.plate.hidden = true; return; }
  const b = M.bill(n); el.plate.innerHTML = `<b>${say.spaced(n)}</b> ${esc(b.name)}<i>${esc(say.brief(b))}, ${esc(say.lead(b))}</i>${keys === 'tap' ? `<button type="button" data-open="${n}">Open it</button><button type="button" data-key="${group(b) === 0 ? 'have' : group(b) === 1 ? `wall:${b.gate.id}` : 'still'}">See all beside it</button>` : ''}`; el.plate.classList.toggle('tap', keys === 'tap'); el.plate.hidden = false;
  const w = el.plate.offsetWidth, h = el.plate.offsetHeight; el.plate.style.left = `${Math.max(6, Math.min(G.W - w - 6, x + 14))}px`; el.plate.style.top = `${y + h + 22 > G.H ? y - h - 14 : y + 18}px`;
}
function under(e) {
  const o = e.target.closest?.('.on'); if (o) return o.dataset.n; if (V.scope === 'people' && V.mode.kind === 'road') return null; const r = el.stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, L = Draw.laid(); let best = null, d = G.small ? 16 : 9; if (y < L.axisY + 26) return null;
  L.s.forEach((q, n) => { const c = Draw.lineAt(n); if (!c || c.a < .3 || x > c.end + 8) return; const k = Math.abs(Draw.yOn(c, Math.min(x, c.end)) - y); if (k < d) { d = k; best = n; } }); return best;
}
function hand() {
  el.road.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (V.mode.kind === 'bill') return; const n = under(e), r = el.stage.getBoundingClientRect(); el.road.classList.toggle('hit', !!n); point(n, e.clientX - r.left, e.clientY - r.top); }); });
  el.road.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); if (V.mode.kind !== 'bill' && !el.plate.classList.contains('tap')) point(null); });
  // a fingertip covers several lines: the first touch says what it would open
  el.road.addEventListener('click', e => { const n = under(e); if (!n) { el.plate.hidden = true; return; } if ((G.small || e.pointerType === 'touch') && !optionOf(n)?.classList.contains('on')) { const r = el.stage.getBoundingClientRect(); return point(n, e.clientX - r.left, e.clientY - r.top, 'tap'); } open(n); });
  el.road.addEventListener('focus', () => { if (el.road.matches(':focus-visible') && V.mode.kind !== 'bill') step1(0, true); }); el.road.addEventListener('blur', e => { if (!el.plate.contains(e.relatedTarget)) el.plate.hidden = true; Draw.light(V.on, false); });
  el.road.addEventListener('keydown', e => { const K = e.key, by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[K]; if (by) step1(by); else if (K === 'Home') step1(-1e4); else if (K === 'End') step1(1e4); else if (K === 'Enter' || K === ' ') { const n = V.on || first(); if (n) open(n); } else return; e.preventDefault(); });
  el.stage.addEventListener('click', e => { if (V.mode.kind === 'bill' && (e.target === el.stage || e.target.tagName === 'CANVAS')) back(); });
  document.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; const d = t.dataset; if (d.scope) { el.find.value = ''; V.on = null; show({ kind: 'road', scope: d.scope }); $(`[data-scope=${d.scope}]`).focus(); } else if (d.key) { if (d.key.startsWith('find:')) el.find.value = d.key.slice(5); show({ kind: 'set', key: d.key }); el.road.focus({ preventScroll: true }); } else if (d.card) card(d.card); else if (d.open) open(d.open); else if (d.do) act(d.do, d.v); else if (t.classList.contains('back')) back(); });
  el.bill.addEventListener('submit', e => { e.preventDefault(); const j = step(M.bill(V.mode.id)), k = e.target.dataset.form; if (!j) return; if (k === 'back') { const t = $('#nt').value.trim(); return t ? did(Act.sendBack(j, t)) : wrong('Say what should change first.', '#nt'); } if (k === 'lead') { const w = $('#ld').value; return w ? did(Act.assign(j, w)) : wrong('Choose a person first.', '#ld'); } });
}
const line = () => [...el.road.children].map(e => e.dataset.n), first = () => { const l = line(), j = V.mode.kind === 'road' && own() && things()[0]; return j && l.includes(j.bill) ? j.bill : l[0]; };
function step1(by, stay) { const l = line(), at = l.indexOf(V.on); if (!l.length) return; if (at === 0 && by === -1 && V.mode.key?.startsWith('find:')) return el.find.focus(); const n = at < 0 ? first() : l[Math.max(0, Math.min(l.length - 1, at + by))], q = Draw.laid().s.get(n), o = optionOf(n), x = q ? Math.min(q.end, G.W * .4) : 60, y = q && !(o?.classList.contains('row')) ? Draw.yOn(Draw.lineAt(n) || q, x) : (o?.getBoundingClientRect().top || 0) - el.stage.getBoundingClientRect().top + 30; point(n, x, y, true); const r = el.stage.getBoundingClientRect(); if (y + r.top > innerHeight - 90 || y + r.top < 60) scrollBy({ top: y + r.top - innerHeight / 2, behavior: 'instant' }); }
function keys() {
  el.find.addEventListener('input', () => { const q = el.find.value; if (!q.trim()) { if (V.mode.kind !== 'road') show({ kind: 'road' }); return; } const m = { kind: 'set', key: `find:${q}` }, was = V.mode.key?.startsWith('find:'); if (was) history.replaceState(null, '', address(m)); V.on = null; show(m, !was); said($('#answer')?.textContent || ''); });
  el.find.addEventListener('keydown', e => { if (e.key === 'Enter' && el.find.value.trim()) { const r = find(el.find.value); if (r.one || r.ns.length === 1 && !r.leg && !r.who) open(r.one || r.ns[0]); else if (r.ns.length) el.road.focus(); } else if (e.key === 'ArrowDown' && V.mode.kind !== 'bill') { el.road.focus(); step1(0); e.preventDefault(); } });
  addEventListener('keydown', e => { const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName); if (e.key === '/' && !typing) { el.find.focus(); el.find.select(); e.preventDefault(); } if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !typing && Act.last()) { undo(); e.preventDefault(); } if (e.key === 'Escape') { if (!el.plate.hidden && el.plate.classList.contains('tap')) el.plate.hidden = true; else if (V.mode.kind !== 'road') back(); } });
}

// ---------- the address keeps the place ----------
const address = m => `${location.pathname}${location.search}#${m.kind === 'bill' ? m.id.replace(' ', '-') : `${V.scope}${m.kind === 'set' ? `/${encodeURIComponent(m.key)}` : ''}`}`;
function fromAddress() { let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch { /* not one of ours */ } const b = M.bill(h.replace('-', ' ')); if (b && all().includes(b)) return { kind: 'bill', id: b.number }; const m = /^(mine|all|people)(?:\/(.+))?$/.exec(h); return !m ? { kind: 'road', scope: home() } : m[2] ? { kind: 'set', key: m[2], scope: m[1] } : { kind: 'road', scope: m[1] }; }
/** drawn again where one is: the tracker's facts changed, the window did, or a minute went by */
export const again = () => { if (!V.mode) return; const at = document.activeElement, key = V.mode.kind === 'bill' && at?.dataset?.do && el.bill.contains(at) ? `[data-do="${at.dataset.do}"]${at.dataset.v ? `[data-v="${at.dataset.v}"]` : ''}` : '', sorry = V.mode.kind === 'bill' ? $('.err', el.bill)?.textContent : ''; show(V.mode, false);
  // older hearings arrive a moment after a bill opens: what the page had just answered, and the button the keys were on, stay
  const e = sorry && $('.err', el.bill); if (e) { e.textContent = sorry; Draw.move(fit()); } if (key) $(key, el.bill)?.focus({ preventScroll: true }); };
export function begin(parts) {
  el = parts; Draw.canvas(el.canvas); V.scope = home(); V.back = { kind: 'road' }; hand(); keys(); 
  // how to read the picture is said once, in the place of the counts, until something was opened
  try { fresh = !localStorage.getItem('fresh-road'); } catch { fresh = true; } show(fromAddress(), false);
  addEventListener('popstate', () => { const m = fromAddress(); el.find.value = m.key?.startsWith('find:') ? m.key.slice(5) : ''; V.on = null; told = ''; show(m, false); });
  let t = 0, w = innerWidth; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (G.small && innerWidth === w) return; w = innerWidth; Draw.forget(); again(); }, 80); });
}
