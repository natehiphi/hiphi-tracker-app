// The fresh design (R-451): the one screen. A view says which lines stand open; the head says it in one sentence; opening a line parts the road around it.
import { M, me, all, mine, onMine, things, cardBills, when, asksLater, risk, walls, since, step, later, group, ordered } from './facts.js';
import { typed } from '../nextup2/keep.js';
import * as Lay from './lay.js';
import * as Draw from './draw.js';
import * as Bill from './bill.js';
import * as Act from './act.js';
import { find, what, known } from './find.js';
import * as say from './say.js';

const $ = (s, r = document) => r.querySelector(s), { G } = Lay, { esc } = say;
export const V = { mode: null, back: null, scope: 'mine', on: null };      // mode: { kind: 'road' | 'set' | 'bill', key, id }, on: the line the hand or the keys are at
let el, raf = 0, told = '', fresh = false, shows = 0, page = '', going = null, pressed = null;      // pressed: the button whose work is going on. shows: how often a view was drawn. page: the bill as it was last drawn. going: where the browser's Back is taking us
const own = () => V.scope === 'mine', pool = () => own() ? onMine([...Act.finished().keys()]) : all(), home = () => things().length ? 'mine' : 'all';

/** which bills a view opens, in which order, and its answer in one sentence */
function setOf(key) {
  const [k] = key.split(':'), v = key.slice(k.length + 1), S = k === 'find' ? find(v) : k === 'due' ? due(v) : what(key, k === 'person' ? all() : k === 'hearings' || k === 'list' ? (own() ? mine() : all()) : pool(), own());
  return S.keep || S.words ? S : { ...S, ns: ordered(S.ns.map(M.bill).filter(Boolean)).map(b => b.number) };
}
/** several things with one deadline */
const due = v => { const l = things().filter(j => String(when(j)) === v); return { ns: l.flatMap(cardBills).map(b => b.number), h: l.length ? `${say.together(l)}.` : 'All done.', p: '' }; };

// ---------- the head: one sentence, whose bills, find ----------
const go = (k, x) => `<button type="button" class="go" data-key="${esc(k)}">${x}</button>`;
/** which word on top is the one shown now: none while an answer or a bill is */
const tabOf = m => m.kind === 'road' ? V.scope : m.kind === 'set' && /^(hearings|list)$/.test(m.key) ? m.key : '';
const TABS = [['mine', 'My bills'], ['all', 'Everyone’s'], ['people', 'People'], ['hearings', 'Hearings', 'all/hearings'], ['list', 'List', 'all/list', 'A list of all bills by name']];
function head(S) {
  const m = V.mode, th = things(); let h = '', p = '', b = '', links = '';
  if (m.kind === 'road' && V.scope === 'mine') {
    if (th.length) { const o = say.opening(th[0]); h = `${esc(me())}, ${o[0].toLowerCase()}${esc(o.slice(1)).replace(/\b([HS]B) (?=\d)/g, '$1\u00a0')}`; b = `<button type="button" class="b1" data-card="${esc(th[0].id)}">${say.press(th[0])}</button>`; }
    else { const n = pool().length, asks = asksLater(), next = asks.filter(j => M.dayOf(when(j)) === M.dayOf(when(asks[0]))).length, mail = M.unread().find(t => all().includes(M.bill(t.bill)));
      h = n || !say.season() ? `${esc(me())}, nothing is with you now.` : `${esc(me())}, no bills are moving now.`;
      p = asks.length ? `Later: ask for ${say.many(asks.length, 'hearing')}, ${next === asks.length ? '' : next > 1 ? `the first ${next} ` : 'the first '}by ${say.clock(when(asks[0]))}.` : n === 1 ? 'This is your one bill.' : n ? `These are your ${n} bills.` : say.season() || 'You have no bills yet: somebody on the team gives you one to lead.';
      links = `${!n && !say.season() ? '<button type="button" class="go" data-scope="all">See everyone’s</button>' : ''}${mail ? `<button type="button" class="go" data-open="${esc(mail.bill)}">${esc(mail.who)} wrote about ${say.spaced(mail.bill)}</button>` : ''}`; }
  } else if (m.kind === 'road' && V.scope === 'all') { const r = risk().length, n = all().length, x = `${r} of ${n} bills at risk.`, got = since().posted.length; h = !n ? 'No bills are moving now.' : `${th.length || onMine().length ? '' : `${esc(me())}, nothing is with you now. `}${x}`;
    p = [fresh && !G.small && n && home() === 'all' ? SHORT : '', say.season()].filter(Boolean).join(' '); links = got ? go('since', `New ${got === 1 ? 'hearing' : 'hearings'} since ${M.date(since().t).startsWith('Fri') ? 'Friday' : M.date(since().t)}`) : ''; }
  else if (m.kind === 'road') { const a = say.busiest(); h = a ? `${a.p === me() ? 'You have' : `${esc(a.p)} has`} the most to do: ${say.many(a.jobs.length, 'thing')}, ${a.today} today.` : 'Nobody has anything to do now.'; }
  else if (m.kind === 'set') { h = esc(S.h); const L = S.legs || []; p = L.length > 1 ? L.map(([x, t]) => `<b>${esc(x.name)}:</b> ${esc(t)} ${Bill.contact(x)}`).join('</p><p>') : `${esc(S.p || '')}${L.length ? ` ${Bill.contact(L[0][0])}` : ''}`; links = `${(S.go || []).map(([k, x]) => go(k, esc(x))).join('')}${(S.to || []).map(([a, x], i, l) => Bill.full(a, i === l.length - 1 && !/full app/.test(x) ? `${x}, in the full app` : x)).join('')}${S.none && !(S.to || []).length && !(S.go || []).length ? known().slice(0, 3).map(c => go(`find:${c.name.split(/[ ,]/)[0]}`, c.name.split(/[ ,]/)[0])).join('') : ''}`; }
  const where = m.kind === 'bill' && V.back?.kind === 'set' ? 'Back' : 'The road', H = m.kind === 'bill' ? 'p' : 'h1', tab = tabOf(m);
  $('#say').className = m.kind === 'road' || tab ? '' : 'with'; $('#say').innerHTML = `${m.kind === 'road' || tab ? '' : `<button type="button" class="back">${where}</button>`}${h ? `<div><${H} id="answer">${h}</${H}>${p ? `<p>${p}</p>` : ''}${links ? `<p class="links">${links}</p>` : ''}</div>` : ''}${b}`;
  $('#scope').innerHTML = TABS.map(([k, t, key, aria]) => `<button type="button" ${key ? `data-key="${key}"` : `data-scope="${k}"`}${aria ? ` aria-label="${aria}"` : ''} aria-pressed="${tab === k}">${t}</button>`).join('');
  document.title = `${m.kind === 'bill' ? m.id : tab ? TABS.find(x => x[0] === tab)[1] : 'The road'}, practice`;
}
/** how to read the picture, on the first visit, where one lands. On a phone it stands with the picture, which lies below the list and has no days along its top to tell the rest */
const SHORT = 'Each line is a bill.', HOW = 'Each line is a bill, and time runs to the right.';
/** a view by its key, as the words on a page name it: "risk", "mine/hearings", "people" */
function goTo(key) { const m = /^(mine|all)\/(.+)$/.exec(key); if (key === 'people') return show({ kind: 'road', scope: 'people' }); if (key.startsWith('find:')) el.find.value = key.slice(5); else if (m) el.find.value = ''; show(m ? { kind: 'set', key: m[2], scope: m[1] } : { kind: 'set', key }); }

// ---------- showing a view ----------
const avail = () => Math.max(G.small ? 520 : 430, Math.floor(innerHeight - el.stage.getBoundingClientRect().top - scrollY - .5));
function tall(h) { G.H = Math.round(h); el.stage.style.height = `${G.H}px`; Draw.size(); }
/** push: the address changes and the page goes to its top. Without it the same view is drawn again: after a refresh, a new size or the letters' arrival */
export function show(m, push = true) {
  const was = V.mode, same = !push && was?.kind === m.kind; shows++; document.body.classList.toggle('again', !push && !!was); if (m.scope) V.scope = m.scope; V.mode = m; if (m.kind !== 'bill') V.back = m; if (push) told = '';
  if (push && was && fresh) { fresh = false; try { localStorage.setItem('fresh-road', '1'); } catch { /* it is said again next time */ } }
  // the same view pressed again is no step; and what one goes back to is where one was on it
  if (push && was && address(m) !== here()) { const from = here(); history.replaceState({ ...history.state, y: scrollY }, ''); history.pushState({ from }, '', address(m)); } Lay.clockIn(); G.small = innerWidth <= 760; document.body.dataset.view = m.kind; document.body.classList.toggle('found', m.kind === 'set' && !tabOf(m)); document.body.dataset.scope = V.scope;
  const S = m.kind === 'set' ? setOf(m.key) : null; head(S); G.W = el.stage.clientWidth; el.plate.hidden = true; el.road.hidden = m.kind === 'bill'; el.bill.hidden = m.kind !== 'bill'; el.caps.replaceChildren(); el.axis.replaceChildren(); let L;
  if (m.kind === 'bill') { V.on = m.id; const back = same ? keep() : null; el.bill.innerHTML = page = Bill.page(M.bill(m.id), told); if (back) back(); L = fit(); options(L); }
  else { const make = () => m.kind === 'set' ? Lay.set(S, high) : V.scope === 'people' ? Lay.people() : Lay.road(V.scope, Act.finished(), rowsH); let rowsH, high; document.documentElement.style.setProperty('--head', `${$('#top').offsetHeight}px`); tall(avail()); L = make(); if (m.kind === 'set') { options(L); high = new Map(L.labels.map(l => [l.n, optionOf(l.n).offsetHeight])); L = make(); } if (L.rows.length) { options(L); rowsH = L.rows.reduce((h, n) => h + optionOf(n).offsetHeight, 0); L = make(); } if (L.need > G.H + 1) { tall(L.need); L = make(); } if (V.on && !L.s.has(V.on)) V.on = null; options(L); words(L); captions(L); days(L); }
  Draw.light(m.kind === 'bill' ? null : V.on, false); Draw.move(L); if (push && was && scrollY) scrollTo(0, 0);
}
/** the gap in the road is as tall as what is in it */
function fit() {
  grow(); const top = G.small ? 22 : innerHeight <= 760 ? 26 : 56; el.bill.style.top = `${top}px`; tall(Math.max(avail(), el.bill.offsetHeight + top + (G.small ? 40 : 60)));
  const w = $('.way', el.bill), at = $('.at', w) || $('.now', w), r = el.stage.getBoundingClientRect(); return Lay.bill(V.mode.id, w.getBoundingClientRect().top - r.top + 13, at.getBoundingClientRect().left - r.left + 8, top + el.bill.offsetHeight + (G.small ? 14 : 34));
}
/** the box is as tall as its words: none is cut in half at its foot */
function grow() { const e = $('#wr'); if (!e) return; const h = e.offsetHeight; e.style.height = 'auto'; e.style.height = `${Math.max(e.offsetHeight, e.scrollHeight)}px`; return e.offsetHeight !== h; }
/** what somebody was typing stays, and so does the place in it, when the same bill is drawn again */
function keep() { const l = [...el.bill.querySelectorAll('input,textarea,select')].map(e => [e.id, e.value, e === document.activeElement ? [e.selectionStart, e.selectionEnd] : null]), id = document.activeElement?.id; return () => { l.forEach(([k, v, at]) => { const e = document.getElementById(k); if (!e || v === '') return; e.value = v; if (at) { e.focus({ preventScroll: true }); try { e.setSelectionRange(...at); } catch { /* a list has no place in it */ } } }); if (id === 'bt' || id === 'was') document.getElementById(id)?.focus({ preventScroll: true }); }; }

function options(L) {
  // on a phone the rows stand above the road: the keys and a screen reader take them first, in the order they stand in
  const of = new Map(L.labels.map(l => [l.n, l])), seen = L.kind === 'people' || L.kind === 'set' ? L.labels.map(l => l.n) : L.kind === 'bill' ? [] : [...new Set([...L.rows, ...L.B.filter(b => (L.s.get(b.number)?.a ?? 0) > .02).map(b => b.number)])];
  el.road.replaceChildren(...seen.map((n, i) => { const e = document.createElement('div'), l = of.get(n); e.id = `o${i}`; e.role = 'option'; e.dataset.n = n; e.setAttribute('aria-selected', V.on === n); e.setAttribute('aria-label', l?.aria || (l?.head ? `${l.head}. ` : '') + (l?.many ? `${say.together(l.jobs)}. ` : '') + say.full(M.bill(n))); if (l) { e.className = `on${l.hot ? ' hot' : ''}${l.row >= 0 ? ' row' : ''}${l.set ? ' set' : ''}${V.on === n ? ' cur' : ''} ${l.cls || ''}`; e.innerHTML = l.html; } return e; }));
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
  const c = L.captions(), big = c.filter(x => !x.low), low = c.filter(x => x.low); L.said = new Set(c.map(x => x.key));
  c.forEach(x => { const e = document.createElement('button'); e.type = 'button'; e.className = `cap${x.low ? ' low' : ''}`; e.dataset.key = x.key; e.innerHTML = x.html; el.caps.append(e); if (G.small) { const l = x.low ? low : big; e.style.left = `${16 + l.indexOf(x) * (G.W - 32) / l.length}px`; e.style.top = `${L.capY + (x.low ? 76 : 0)}px`; return; } const out = () => x.x + e.offsetWidth - 4 > G.W; if (out() && x.brief) e.innerHTML = x.brief; e.style.left = `${out() ? x.x - 24 - e.offsetWidth : x.x}px`; e.style.top = `${x.top ?? Math.max(L.axisY + 30, x.mid != null ? x.mid - e.offsetHeight / 2 : x.bottom - e.offsetHeight)}px`; });
  (L.titles || []).forEach(x => { const e = document.createElement('h2'); e.className = 'head'; e.textContent = x.text; e.style.top = `${x.y}px`; el.caps.append(e); });
  // a day's line stops where words stand on it
  const r0 = el.stage.getBoundingClientRect(); L.gaps = G.small ? [] : [...el.caps.querySelectorAll('.cap')].map(e => { const r = e.querySelector('span').getBoundingClientRect(), q = e.getBoundingClientRect(); return [q.left - r0.left, r.right - r0.left + 4, q.top - r0.top, q.bottom - r0.top]; });
  // the numbers at the ends say what a ring and a bar are, where there are any; a list and a phone have none beside the lines
  if (!L.B.length || L.kind === 'road' && !G.small) return; const k = document.createElement('p'); k.className = 'key'; k.innerHTML = L.kind === 'people' ? '<i></i>to do' : `${G.small && L.kind === 'road' ? `<span>${HOW}</span>` : ''}<i></i>to do<i class="r"></i>hearing<i class="s"></i>stops without one`; el.caps.append(k);
}
/** the days on top, near ones first; a day that would touch another one is left out, the days on which bills stop before the others */
function days(L) {
  if (L.kind === 'set' && !L.B.length) return;      // an answer without a bill has no road to show
  const t0 = M.now() - (M.now() % 24), at = n => t0 + n * 24, sh = t => { const [w, d, m] = M.date(t).split(' '); return `${d} ${G.small ? m.slice(0, 3) : m}`; }, wk = n => M.date(at(n) + 12).split(' ')[0], work = [1, 2, 3, 4].filter(n => !/^S/.test(wk(n)));
  const put = (t, s, gate, l) => { const e = document.createElement('span'); e.textContent = s; if (gate) e.className = 'gate'; el.axis.append(e); return { e, w: e.offsetWidth, x: l ? Lay.xOf(t) : Lay.xOf(t) - e.offsetWidth / 2 }; }, used = [], lay1 = d => { used.push([d.x, d.x + d.w]); d.e.style.left = `${d.x}px`; }, W = L.walls.length ? L.walls : M.gates().map(g => ({ id: g.id, t: g.t, list: [] })); el.axis.style.top = L.kind === 'set' && !G.small ? 'var(--head)' : `${L.axisY}px`;
  lay1(put(M.now(), 'Today', true, true)); let right = G.W - 4;
  // a day whose number stands nowhere else carries it here, unless each of its bills stands open with its name. A name that would not stand over its own line any more is left out
  W.slice().sort((a, b) => b.t - a.t).forEach(w => { const d = put(w.t, `${sh(w.t)}${!G.small && L.kind === 'road' && w.list.length && !L.said?.has(`wall:${w.id}`) && !w.list.every(b => L.open.has(b.number)) ? `: ${w.list.length} ${w.list.length === 1 ? 'needs' : 'need'} a hearing` : ''}`, L.walls.length > 0), x = d.x; d.x = Math.min(x, right - d.w); if (d.x < used[0][1] + 8 || x - d.x > d.w * .48) { d.e.remove(); return; } right = d.x - 7; lay1(d); d.e.dataset.gate = w.id; if (w.list.length) d.e.dataset.key = `wall:${w.id}`; });
  const rest = work.slice(0, L.kind === 'road' && !G.small ? 0 : L.kind === 'road' ? 1 : 3).map(n => put(at(n), wk(n), false, true));
  rest.forEach(d => { d.x = Math.min(d.x, G.W - 4 - d.w); if (used.some(u => d.x < u[1] + 6 && d.x + d.w > u[0] - 6)) d.e.remove(); else lay1(d); });
}

/** a day under the pointer: which deadline it is, and how many bills stop there */
function gate(e) { const id = e.target.dataset?.gate, g = id && M.gates().find(x => x.id === id); if (!g) return; const n = walls(pool()).find(w => w.id === id)?.list.length || 0, r = e.target.getBoundingClientRect(), s = el.stage.getBoundingClientRect();
  el.plate.innerHTML = `<b>${M.date(g.t)}</b><i>By then ${esc(g.rule)}.${n ? ` ${n} of ${own() ? 'your' : 'our'} bills ${n === 1 ? 'has' : 'have'} no hearing yet, and ${n === 1 ? 'stops' : 'stop'} then without one.` : ''}</i>`; el.plate.hidden = false; el.plate.style.left = `${Math.max(6, Math.min(G.W - el.plate.offsetWidth - 6, r.left - s.left))}px`; el.plate.style.top = `${r.bottom - s.top + 4}px`; }

// ---------- opening, going back ----------
export function open(n) { if (V.mode.kind === 'road' && V.scope === 'people') { show({ kind: 'set', key: n === 'nobody' ? 'find:no lead' : `person:${n}` }); return $('#answer')?.focus?.(); }
  const l = V.mode.kind === 'road' && Draw.laid().labels.find(x => x.n === n); if (l?.many) return show({ kind: 'set', key: `due:${when(l.jobs[0])}` }); show({ kind: 'bill', id: n }); $('#bt').focus({ preventScroll: true }); }
/** a line without a name, pressed: the lines are too near each other for a hand, so its group opens as a list of names, at this one */
function near1(n) { const b = M.bill(n), g = group(b); V.on = n; show({ kind: 'set', key: g === 0 ? 'hearings' : g === 1 ? `wall:${b.gate.id}` : 'rest' }); el.road.focus({ preventScroll: true }); inSight(n); }
export function card(id) { const j = things().find(x => x.id === id); if (!j) return; const l = cardBills(j); if (l.length > 1) return show({ kind: 'set', key: `due:${when(j)}` }); show({ kind: 'bill', id: l[0].number }); $('#bt').focus({ preventScroll: true }); }
export function back() { if (going) return; const n = V.mode.kind === 'bill' ? V.mode.id : null, t = n && V.back ? V.back : { kind: 'road' };
  // where that is the page before this one, it is the browser's own step back: else Back and The road went to and fro between two pages
  if (history.state?.from === address(t)) { going = { on: n }; history.back(); return; } if (t.kind === 'road') el.find.value = ''; V.on = n; show(t); there(); }
const there = () => { el.road.focus({ preventScroll: true }); if (V.on) point(V.on); };

// ---------- doing something on a bill ----------
const said = t => { el.live.textContent = ''; setTimeout(() => { el.live.textContent = t; }, 60); };
async function did(p, ...gone) { const e0 = pressed, was0 = e0?.innerHTML; if (e0) { e0.innerHTML = 'One moment'; e0.setAttribute('aria-busy', 'true'); } const r = await p; if (e0?.isConnected) { e0.innerHTML = was0; e0.removeAttribute('aria-busy'); } if (r.e) gone.forEach(k => typed(k, '')); if (r.sorry) { const e = $('.err', el.bill); if (e) { e.textContent = r.sorry; Draw.move(fit()); see(e); } return; } if (!r.e || V.mode.kind !== 'bill') return; told = ''; show(V.mode, false); const w = $('#was'); if (w) { w.focus({ preventScroll: true }); near(w); } else $('#wr')?.focus(); said(`${r.e.say}. ${say.hasNow(M.bill(V.mode.id))}`); }
const near = e => { const r = e.getBoundingClientRect(); if (r.top < 8 || r.bottom > innerHeight - 8) scrollBy({ top: r.top - 90, behavior: 'instant' }); };
export async function undo(e) { const r = await Act.undo(e); if (r.sorry) return said(r.sorry); if (!r.bill) return; show({ kind: 'bill', id: r.bill }, V.mode.id !== r.bill || V.mode.kind !== 'bill'); told = `Taken back. ${r.bill} is as it was.`; show(V.mode, false); $('#was')?.focus({ preventScroll: true }); said(told); }
const see = e => e.scrollIntoView({ block: 'nearest', behavior: 'instant' }), wrong = (t, f) => { const e = $('.err', el.bill); e.textContent = t; $(f)?.focus({ preventScroll: true }); Draw.move(fit()); see(e.closest('.acts,.one') || e); };
function act(k, v) {
  const b = M.bill(V.mode.id), j = step(b) || (k === 'asked' ? later(b) : null);
  if (k === 'undo') return undo(Act.last(b.number)); if (k === 'next') return card(v); if (!j) return;
  if (k === 'approve') return did(Act.approve(j), Bill.KEY.nt(j)); if (k === 'filed') return did(Act.filed(j)); if (k === 'asked') return did(Act.asked(j)); if (k === 'start') return did(Act.start(j)); if (k === 'position') return did(Act.position(b.number, +v));
  if (k === 'send') { const t = $('#wr').value.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean); return t.length ? did(Act.send(j, t), Bill.KEY.wr(j)) : wrong('Write something first.', '#wr'); }
  if (k === 'copy') return copy(M.letter(j) || []);
}
/** the words, to paste at the Capitol. Where the browser does not let a page copy, they are selected instead */
async function copy(l) { const e = $('[data-do=copy]', el.bill); try { await navigator.clipboard.writeText(l.join('\n\n')); e.textContent = 'Copied'; said('Copied'); } catch { getSelection().selectAllChildren($('#words')); wrong('This browser did not let the page copy. The words are selected: copy them now.'); } }

// ---------- the hand and the keys ----------
export function point(n, x, y, keys) {
  if (V.on !== n || keys) { V.on = n; el.road.querySelectorAll('.cur,[aria-selected=true]').forEach(e => { e.classList.remove('cur'); e.setAttribute('aria-selected', false); }); const e = n && optionOf(n); if (e) { e.classList.toggle('cur', e.classList.contains('on')); e.setAttribute('aria-selected', true); } active(); Draw.light(n, !!keys || el.road.matches(':focus-visible')); }
  const e = n && optionOf(n); if (!n || x == null || !e || e.querySelector('.nick') || V.scope === 'people' && V.mode.kind === 'road') { el.plate.hidden = true; return; }
  const b = M.bill(n); el.plate.innerHTML = `<b>${say.spaced(n)}</b> ${esc(b.name)}<i>${esc([say.brief(b), say.lead(b)].filter(Boolean).join('. '))}</i>`; el.plate.hidden = false;
  const w = el.plate.offsetWidth, h = el.plate.offsetHeight; el.plate.style.left = `${Math.max(6, Math.min(G.W - w - 6, x + 14))}px`; el.plate.style.top = `${y + h + 22 > G.H ? y - h - 14 : y + 18}px`;
}
function under(e) {
  const o = e.target.closest?.('.on'); if (o) return o.dataset.n; const r = el.stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, L = Draw.laid(); let best = null, d = G.small ? 16 : 9; if (y < L.axisY + 26) return null;
  // by person the whole bar with its dots is one thing to press, like the name above it
  if (L.kind === 'people') { const l = L.labels.find(z => Math.abs(z.y - y) <= 15); return l ? l.n : null; }
  L.s.forEach((q, n) => { if (L.kind === 'set' && !optionOf(n)) return; const c = Draw.lineAt(n); if (!c || c.a < .3 || x > c.end + 8) return; const k = Math.abs(Draw.yOn(c, Math.min(x, c.end)) - y); if (k < d) { d = k; best = n; } }); return best;
}
function hand() {
  el.road.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (V.mode.kind === 'bill') return; const n = under(e), r = el.stage.getBoundingClientRect(); el.road.classList.toggle('hit', !!n); point(n, e.clientX - r.left, e.clientY - r.top); }); });
  el.road.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); if (V.mode.kind !== 'bill') point(null); });
  el.road.addEventListener('click', e => { const n = under(e); if (n) optionOf(n)?.classList.contains('on') ? open(n) : near1(n); });
  el.road.addEventListener('focus', () => { if (el.road.matches(':focus-visible') && V.mode.kind !== 'bill') step1(0, true); }); el.road.addEventListener('blur', e => { if (!el.plate.contains(e.relatedTarget)) el.plate.hidden = true; Draw.light(V.on, false); });
  el.road.addEventListener('keydown', e => { const K = e.key, by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[K]; if (by) step1(by); else if (K === 'Home') step1(-1e4); else if (K === 'End') step1(1e4); else if (K === 'Enter' || K === ' ') { const n = V.on || first(); if (n) open(n); }
    // typing on goes on finding: the words went nowhere, and their first space opened a bill
    else { if (K.length === 1 && K !== '/' && !e.metaKey && !e.ctrlKey && !e.altKey) { el.find.focus(); el.find.select(); } return; } e.preventDefault(); });
  el.stage.addEventListener('click', e => { if (V.mode.kind === 'bill' && (e.target === el.stage || e.target.tagName === 'CANVAS')) back(); });
  el.axis.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') gate(e); }); el.axis.addEventListener('pointerout', () => { el.plate.hidden = true; });
  // The second click of a double click lands on what has just been drawn under it: on the empty ground, which goes back, or on the next thing to do. It is not meant for that, so it does nothing. Pressing the same button twice (Back, Back) is meant.
  const on = e => { const x = e.target.closest?.('button,a,[data-n]'), d = x?.dataset; return x ? `${x.className}|${d.do || d.key || d.scope || d.n || ''}` : e.target.id || e.target.tagName; }; let last = null;
  addEventListener('click', e => { if (!e.detail) return; const k = on(e); if (last && last.k !== k && shows !== last.shows && e.timeStamp - last.t < 500 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) { e.preventDefault(); e.stopImmediatePropagation(); return; } last = { k, t: e.timeStamp, x: e.clientX, y: e.clientY, shows }; }, true);
  el.bill.addEventListener('input', e => { const j = step(M.bill(V.mode.id)), k = Bill.KEY[e.target.id]; if (!j || !k) return; const v = e.target.value, same = e.target.id === 'wr' && v === (M.letter(j) || []).join('\n\n'); typed(k(j), same ? '' : v); const n = $('.kept', el.bill); if (n) n.hidden = same || !v; if (e.target.id === 'wr' && grow()) Draw.move(fit()); });
  document.addEventListener('click', e => { const t = e.target.closest('button,[data-key]'); if (!t) return; const d = t.dataset; pressed = d.do || t.type === 'submit' ? t : null; if (d.scope) { el.find.value = ''; V.on = null; show({ kind: 'road', scope: d.scope }); $(`#scope [data-scope=${d.scope}]`).focus(); } else if (d.key) { V.on = null; goTo(d.key); const s = $(`#scope [data-key="${d.key}"]`); (s && t.closest('#scope') ? s : el.road).focus({ preventScroll: true }); } else if (d.card) card(d.card); else if (d.open) open(d.open); else if (d.do) act(d.do, d.v); else if (t.classList.contains('back')) back(); });
  el.bill.addEventListener('submit', e => { e.preventDefault(); const j = step(M.bill(V.mode.id)), k = e.target.dataset.form; if (!j) return; if (k === 'back') { const t = $('#nt').value.trim(); return t ? did(Act.sendBack(j, t), Bill.KEY.nt(j)) : wrong('Say what should change first.', '#nt'); } if (k === 'lead') { const w = $('#ld').value; return w ? did(Act.assign(j, w)) : wrong('Choose a person first.', '#ld'); } });
}
const line = () => [...el.road.children].map(e => e.dataset.n), first = () => { const l = line(), j = V.mode.kind === 'road' && own() && things()[0]; return j && l.includes(j.bill) ? j.bill : l[0]; };
function inSight(n) { const q = Draw.laid().s.get(n), r = el.stage.getBoundingClientRect(); if (!q) return; const y = q.ys[0] + r.top; if (y > innerHeight - 90 || y < $('#top').offsetHeight + 70) scrollBy({ top: y - innerHeight / 2, behavior: 'instant' }); }
function step1(by, stay) { const l = line(), at = l.indexOf(V.on); if (!l.length) return; if (at === 0 && by === -1 && V.mode.key?.startsWith('find:')) return el.find.focus(); const n = at < 0 ? first() : l[Math.max(0, Math.min(l.length - 1, at + by))], q = Draw.laid().s.get(n), o = optionOf(n), x = q ? Math.min(q.end, G.W * .4) : 60, y = q && !(o?.classList.contains('row')) ? Draw.yOn(Draw.lineAt(n) || q, x) : (o?.getBoundingClientRect().top || 0) - el.stage.getBoundingClientRect().top + 30; point(n, x, y, true); const r = el.stage.getBoundingClientRect(); if (y + r.top > innerHeight - 90 || y + r.top < (V.mode.kind === 'set' && !G.small ? $('#top').offsetHeight + 70 : 60)) scrollBy({ top: y + r.top - innerHeight / 2, behavior: 'instant' }); }
function keys() {
  el.find.addEventListener('input', () => { const q = el.find.value; if (!q.trim()) { if (V.mode.kind !== 'road') show({ kind: 'road' }); return; } const m = { kind: 'set', key: `find:${q}` }, was = V.mode.key?.startsWith('find:'); if (was) history.replaceState(history.state, '', address(m)); V.on = null; show(m, !was); said($('#answer')?.textContent || ''); });
  el.find.addEventListener('keydown', e => { if (e.key === 'Enter' && el.find.value.trim()) { const r = find(el.find.value); if (r.one || r.ns.length === 1 && !r.legs && !r.who) open(r.one || r.ns[0]); else if (r.ns.length) el.road.focus(); } else if (e.key === 'ArrowDown' && V.mode.kind !== 'bill') { el.road.focus(); step1(0); e.preventDefault(); } });
  addEventListener('keydown', e => { const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName); if (e.key === '/' && !typing) { el.find.focus(); el.find.select(); e.preventDefault(); } if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !typing && Act.last()) { undo(); e.preventDefault(); } if (e.key === 'Escape') { if (typing && el.bill.contains(document.activeElement)) $('#bt').focus({ preventScroll: true }); else if (V.mode.kind !== 'road') back(); } });
}

// ---------- the address keeps the place ----------
const address = m => `${location.pathname}${location.search}#${m.kind === 'bill' ? m.id.replace(' ', '-') : `${V.scope}${m.kind === 'set' ? `/${encodeURIComponent(m.key)}` : ''}`}`;
const typedIn = m => m.key?.startsWith('find:') ? m.key.slice(5) : '';
const here = () => `${location.pathname}${location.search}${location.hash}`;
function fromAddress() { let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch { /* not one of ours */ } const b = M.bill(h.replace('-', ' ')); if (b && (all().includes(b) || onMine().includes(b))) return { kind: 'bill', id: b.number }; const m = /^(mine|all|people)(?:\/(.+))?$/.exec(h); return !m ? { kind: 'road', scope: home() } : m[2] ? { kind: 'set', key: m[2], scope: m[1] } : { kind: 'road', scope: m[1] }; }
/** drawn again where one is: the tracker's facts changed, the window did, or a minute went by */
export const again = () => { if (!V.mode) return; const at = document.activeElement, key = V.mode.kind === 'bill' && at?.dataset?.do && el.bill.contains(at) ? `[data-do="${at.dataset.do}"]${at.dataset.v ? `[data-v="${at.dataset.v}"]` : ''}` : '', sorry = V.mode.kind === 'bill' ? $('.err', el.bill)?.textContent : ''; show(V.mode, false);
  // older hearings arrive a moment after a bill opens: what the page had just answered, and the button the keys were on, stay
  const e = sorry && $('.err', el.bill); if (e) { e.textContent = sorry; Draw.move(fit()); } if (key) $(key, el.bill)?.focus({ preventScroll: true }); };
/** a minute went by, and the steps were worked out again. A bill is drawn again only when its words changed: somebody may be reading, marking or typing on it */
export const minute = () => { if (!V.mode) return; if (V.mode.kind !== 'bill' || Bill.page(M.bill(V.mode.id), told) !== page) again(); };
export function begin(parts) {
  el = parts; Draw.canvas(el.canvas); V.scope = home(); V.back = { kind: 'road' }; hand(); keys(); 
  // how to read the picture is said once, in the place of the counts, until something was opened
  try { fresh = !localStorage.getItem('fresh-road'); } catch { fresh = true; } history.scrollRestoration = 'manual'; const m0 = fromAddress(); el.find.value = typedIn(m0); show(m0, false); history.replaceState(history.state, '', address(V.mode)); if (history.state?.y) scrollTo(0, history.state.y);
  addEventListener('popstate', () => { const m = fromAddress(); el.find.value = typedIn(m); const g = going; going = null; V.on = g ? g.on : null; told = ''; show(m, false); scrollTo(0, history.state?.y || 0); if (g) there(); });
  let t = 0, w = innerWidth; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (G.small && innerWidth === w) return; w = innerWidth; Draw.forget(); again(); }, 80); });
}
