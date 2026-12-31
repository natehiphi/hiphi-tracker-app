// Bills, Testimony: where all testimony stands and who has it (left), and all we ever wrote, to find and read (right).
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';

const { esc, does, line, nb } = K, $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
const FEW = 6, SHOWN = 60, few = n => `${n} ${n === 1 ? 'piece' : 'pieces'} of testimony`;
// "Testimony" has no plural, so what waits is counted in bills.
const onBills = l => { const n = new Set(l.map(r => r.bill)).size; return `Testimony on ${n} ${n === 1 ? 'bill' : 'bills'}`; };
const whole = s => esc(s).replace(/e-cigarettes?|Med-QUEST/gi, x => nb(x));
let at = null, me = null, timer = 0;
const holder = x => x.job?.kind === 'assign' ? 'Nobody yet' : x.job && M.has(x.job) ? 'You' : esc(x.who || 'No lead');

// ---------- this year's testimony ----------
const late = j => j.kind === 'late' || j.late;
const lead = j => j.kind === 'check' ? 'heard' : late(j) ? 'until' : 'by';
// In the list, a time that is the approver's says so, as on Next Up (R-450, B9).
const whose = j => /^(approve|second)$/.test(j.kind) && !late(j) ? 'approve by' : lead(j);
const stamp = r => M.when(r.job.kind === 'check' ? r.job.start : r.by);
const VERB = { write: 'Finish', fix: 'Fix', file: 'File', late: 'File', position: 'Choose our side on', assign: 'Choose who leads' };
// The one sentence at the top: what this person most needs to know. For everyone, the letter that is due first, whoever has it.
function sentence(rows, done, scope) {
  if (scope === 'all' && rows.length) {
    const x = rows.find(r => r.job.kind === 'check') || rows[0], n = nb(esc(x.bill)), has = x.job.kind === 'assign' ? 'nobody writes it yet' : M.has(x.job) ? 'with you' : x.who && 'with ' + x.who;
    return x.job.kind === 'check' ? `Was ${n} filed?` : `${n} is ${late(x.job) ? 'late, accepted' : 'due first,'} ${nb(`${late(x.job) ? 'until' : 'by'} ${esc(M.when(x.by))}`)}${has ? `, ${nb(esc(has))}` : ''}`;
  }
  const mine = rows.filter(r => M.has(r.job)), r = mine.find(x => x.job.kind === 'check') || mine[0];
  if (!r) return rows.length || M.letters('all').length ? 'No testimony waits for you' : done ? 'All testimony is filed' : 'No testimony to write now';
  const j = r.job, n = nb(esc(r.bill)), when = nb(`${lead(j)} ${esc(stamp(r))}`);
  if (j.kind === 'check') return `Was ${n} filed?`;
  if (j.kind === 'approve' || j.kind === 'second') { const c = mine.filter(x => x.job.kind === j.kind); return `${onBills(c)} waits for ${j.kind === 'approve' ? 'approval' : 'a second look'}, ${n}${c.length > 1 ? ' first' : ''}, ${when}`; }
  const today = mine.filter(x => x.job.kind !== 'check' && M.dayOf(x.by) <= 0), count = new Set(today.map(x => x.bill)).size;
  if (today.length > 1) return `${count > 1 ? `${onBills(today)} is` : `${few(today.length)} are`} yours today, ${n} first, ${when.replace(' today', '')}`;
  return `${VERB[j.kind]} ${n} ${when}`;
}
// For everyone, whatever waits for approval is told as well: that is where letters most often stand still.
function waiting(rows, scope) { const l = rows.filter(r => r.job.kind === 'approve'); return scope !== 'all' || !l.length || rows[0] === l[0] ? '' : `<p class="lt-also">${onBills(l)} waits for approval, ${nb(esc(l[0].bill))}${l.length > 1 ? ' first' : ''}, ${nb('by ' + esc(M.when(l[0].by)))}</p>`; }
const name = n => `<span class="ln-nm"><b>${whole(M.bill(n).name)}</b>, ${K.num(n, 1)}</span>`;
// The letter the sentence names stands open as a field, in the colour of whose move it is, the way the first job does in Next Up.
function openRow(r) {
  const j = r.job, mine = M.has(j), word = lead(j), when = w => nb(`${w} ${esc(stamp(r))}`), then = mine && j.kind !== 'check' ? K.after(j).replace(/Due in [^<]*(<br>)?/, '').replace(/<br>/g, '. ') : '';
  return `<div class="lt-open ${M.toneOf(j)}"><div><p class="lt-open-nm"><button type="button" class="p-go" ${does('leaf', 'bill', r.bill)}>${whole(M.bill(r.bill).name)}, ${K.num(r.bill, 1)}</button></p><p>${mine ? `<b>${when(whose(j).charAt(0).toUpperCase() + whose(j).slice(1))}</b>` : `${j.kind === 'assign' ? `Nobody yet. ${esc(M.holder(j))}` : esc(r.who || 'No lead')} ${K.isDoing(j)}, <b>${when(word)}</b>`}${then ? `<br>${then}` : ''}</p></div>${mine ? `<button type="button" class="btn main" ${does('job', j.id)}>Open it in Next Up${line('next', 28)}</button>` : ''}</div>`;
}
function row(r) {
  const j = r.job, mine = M.has(j);
  return `<button type="button" class="ln ${M.toneOf(j)}" ${mine ? does('job', j.id) : does('leaf', 'bill', r.bill)}><i></i><span class="lt-what">${name(r.bill)}${j.kind === 'position' ? ' <span class="lt-note">No position yet</span>' : ''}</span> <span class="lt-who">${holder(r)}</span> <span class="lt-when">${whose(j)} ${nb(esc(stamp(r)))}</span>${line('next', 22)}</button>`;
}
function filedRow(x) {
  return `<button type="button" class="ln done" ${does('leaf', 'past', K.letterKey(x.bill, x.past))}><i></i><span class="lt-what">${name(x.bill)}</span> <span class="lt-who">${x.who === M.me() ? 'You' : esc(x.who || '')}</span> <span class="lt-when"><b>${x.today ? 'today' : esc(x.at)}</b> <span>${esc(x.to)}</span></span>${line('next', 22)}</button>`;
}
const section = (title, n, inside, cls) => `<section class="lt-state ${cls || ''}" aria-label="${title}, ${n || 'none'}"><h2>${title}${n ? ` <b>${n}</b>` : ''}</h2><div class="lt-rows">${inside}</div></section>`;
const more = (key, n, first) => n > first ? `<button type="button" class="lt-more" data-key="${esc(key)}" ${does('ltmore', key)} aria-expanded="${K.open.has(key)}">${K.open.has(key) ? 'Show fewer' : first === FEW && n <= SHOWN ? `${n - FEW} more` : `Show all ${n}`}${line('down', 24)}</button>` : '';
const part = (l, key, first) => K.open.has(key) ? l : l.slice(0, first);
function year(scope) {
  const rows = M.letters(scope), done = M.filed(scope), out = [];
  // The group with the letter the sentence names stands first: your own soonest, or for everyone the soonest of all. One whose hearing has begun comes before any.
  const rank = r => (r.job.kind === 'check' ? -1e4 : 0) + (scope === 'all' || M.has(r.job) ? 0 : 1e4) + r.by, first = l => Math.min(...l.map(rank)), top = rows.slice().sort((a, b) => rank(a) - rank(b))[0], opens = top && (scope === 'all' || M.has(top.job)) ? top : null;
  M.STATES.map(s => [s, rows.filter(r => r.state === s)]).filter(g => g[1].length).sort((a, b) => first(a[1]) - first(b[1])).forEach(([s, l]) => {
    const key = 'lt:' + s, has = l.includes(opens), rest = has ? l.filter(r => r !== opens) : l;
    out.push(section(s, l.length, (has ? openRow(opens) : '') + part(rest, key, SHOWN).map(row).join('') + more(key, rest.length, SHOWN)));
  });
  if (done.length) out.push(section('Filed', done.length, part(done, 'lt:filed', FEW).map(filedRow).join('') + more('lt:filed', done.length, FEW)));
  const empty = !rows.length && !done.length && scope === 'mine';
  const far = rows.length + Math.min(done.length, FEW) > 3;             // nearer than that, the search itself is in sight
  return `<h1 class="d">${sentence(rows, done.length, scope)}</h1>${waiting(rows, scope)}${out.join('')}${far ? `<button type="button" class="btn small second lt-jump" ${does('ltjump')}>Find earlier testimony</button>` : ''}${empty ? `<button type="button" class="btn small second lt-all" ${does('lt-who', 'all')}>See everyone’s testimony</button>` : ''}`;
}

// ---------- the testimony we wrote before ----------
// The words as they are looked for: no marks over letters, no ʻokina. Each plain letter remembers where it came from, so it can be marked where it stands.
const flat = s => { let t = ''; const from = []; [...String(s)].reduce((i, c) => { const p = c.normalize('NFD').replace(/[\u0300-\u036fʻ‘’'.]/g, '').toLowerCase(); for (const x of p) { t += x; from.push(i); } return i + c.length; }, 0); return { t, from }; };
const STOP = /^(the|a|an|of|on|for|in|and|to|letters?|testimony|bill|about|by|from|we|said|wrote)$/;
function marked(s, q) {
  s = String(s ?? '');
  const words = flat(q).t.split(/\s+/).filter(w => w && !STOP.test(w)), { t, from } = flat(s), on = [];
  words.forEach(w => { for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + w.length)) on.push([from[i], from[i + w.length - 1] + 1]); });
  let out = '', end = 0; on.sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (b <= end) return; a = Math.max(a, end); out += `${esc(s.slice(end, a))}<mark>${esc(s.slice(a, b))}</mark>`; end = b; });
  return (out + esc(s.slice(end))).replace(/e-cigarettes?|Med-QUEST/gi, x => nb(x));
}
const hit = (x, q) => `<button type="button" class="lt-hit" ${does('leaf', 'past', x.key)}><span class="lt-hit-nm"><b>${marked(M.bill(x.bill).name, q)}</b>, ${nb(marked(x.num || x.bill, q))}</span> <span class="lt-hit-by">${marked(x.year, q)}, by ${x.who === M.me() ? 'you' : marked(x.who || 'somebody', q)}, for ${marked(M.committee(x.codes[0])?.full || x.codes[0], q)}${x.codes.length > 1 ? ` and ${x.codes.length - 1} more` : ''}</span></button>`;
function hits(q) {
  // Before a word is typed, the earlier years come first: this year's stand beside them already.
  const found = M.pastLetters(q), now = String(M.state().year), l = q.trim() ? found : found.filter(x => x.year < now).concat(found.filter(x => x.year >= now));
  if (!l.length) return q.trim() ? `<div class="lt-nothing"><p>No testimony with those words</p><button type="button" class="btn small second" ${does('ltclear')}>Clear</button></div>` : '<div class="lt-nothing"><p>No testimony has been filed yet</p></div>';
  return part(l, 'lt:past', FEW).map(x => hit(x, q)).join('') + more('lt:past', l.length, FEW);
}

// ---------- drawing ----------
const sign = x => [x.tagName, x.dataset.do, x.dataset.a, x.dataset.b].join();
// Replaces one part only when it has changed, and puts the keyboard back on the same control.
function put(el, html) {
  if (el.was === html && el.firstChild) return; el.was = html;
  const f = document.activeElement, had = el.contains(f) ? sign(f) : null; el.innerHTML = html;
  if (had) { const t = $$('[data-do]', el).find(x => sign(x) === had); if (t) t.focus({ preventScroll: true }); }
}
function draw(box, scope) {
  if (me !== M.me()) { if (me !== null) { delete K.drafts['lt:find']; [...K.open].filter(k => k.startsWith('lt:')).forEach(k => K.open.delete(k)); } me = M.me(); }
  if (!$('.lt-year', box)) {
    box.innerHTML = `<div class="lt-year"></div><section class="lt-past" aria-labelledby="lt-h"><h2 class="pg-h" id="lt-h">Find earlier testimony</h2><div class="lt-find"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.8" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="m13 13 4.4 4.4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><input type="text" id="lt-q" aria-label="Find earlier testimony by bill, committee, year or person" placeholder="Bill, committee, year, person" autocomplete="off" spellcheck="false"><button type="button" class="lt-x" ${does('ltclear')} aria-label="Clear the words">${line('close', 22)}</button></div><div class="lt-hits"></div></section>`;
    const input = $('#lt-q', box);
    input.addEventListener('input', () => { K.drafts['lt:find'] = input.value; K.open.delete('lt:past'); found(box); clearTimeout(timer); timer = setTimeout(() => { const n = M.pastLetters(input.value).length; APP.say(n ? `${few(n)} found` : 'No testimony with those words'); }, 500); });
    input.addEventListener('keydown', ev => { if (ev.key === 'Escape' && input.value) { ev.preventDefault(); ev.stopPropagation(); APP.verbs.ltclear(); } });
  }
  at = box; put($('.lt-year', box), year(scope)); found(box);
}
function found(box) {
  const q = K.drafts['lt:find'] || '', input = $('#lt-q', box); if (input.value !== q) input.value = q;
  $('.lt-x', box).hidden = !q; put($('.lt-hits', box), hits(q));
}
Object.assign(APP.verbs, {
  ltmore: key => { K.open.has(key) ? K.open.delete(key) : K.open.add(key); APP.draw(); const b = at && $(`[data-key="${CSS.escape(key)}"]`, at); if (b) b.focus({ preventScroll: true }); },
  ltclear: () => { delete K.drafts['lt:find']; K.open.delete('lt:past'); found(at); $('#lt-q', at).focus(); },
  // On the phone the search stands under this year's letters: one press goes to it.
  ltjump: () => { const i = $('#lt-q', at); $('.lt-past', at).scrollIntoView({ block: 'start', behavior: APP.calm.matches ? 'auto' : 'smooth' }); i.focus({ preventScroll: true }); },
});
// ---------- the page ----------
// Whose it is stands in the address, #bills/testimony?who=all, so that a link opens what was meant; without one it opens as it was left.
let shown = 'me', by = null;
APP.views['bills/testimony'] = { draw(el, at) {
  if (by !== M.me()) { by = M.me(); shown = 'me'; } if (at.q.who) shown = at.q.who === 'all' ? 'all' : 'me';
  if (!$('.bl', el)) el.innerHTML = `<div class="foot pick" role="group" aria-label="Whose testimony">${[['me', 'Yours'], ['all', 'Everyone']].map(([k, t]) => `<button type="button" data-of="who" ${does('lt-who', k)}>${t}</button>`).join('')}</div><div class="bl lt"></div>`;
  $$('.pick button', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.a === shown)); draw($('.bl', el), shown === 'all' ? 'all' : 'mine');
} };
APP.verbs['lt-who'] = who => { APP.set({ q: { who } }); $('.pick [aria-pressed=true]', $(`#v-bills-testimony`, document))?.focus({ preventScroll: true }); };
