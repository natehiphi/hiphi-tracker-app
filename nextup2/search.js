// The one box, "Find or do anything" (R-438). find.js answers; this draws the answers so that most questions end in the list itself.
// On the phone it stands on top of a page of its own, #find (R-451): the answers fill that page once a word is typed, and the words stay in its address, so that Back brings them again.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { search, place } from './find.js';
import { DEMO } from '../staff6/data.js';
import * as F from './fetched.js';

const { esc } = K, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const LEAF = { other: 'other', nolead: 'nolead', sort: 'sort', help: 'help' }, SHOWN = 40;
const small = () => APP.phone.matches, onPage = () => small() && APP.at.v === 'find';
let wrap, box, list, found = [], at = -1, opened = false, quiet = false, told = 0, came = null;
// Bills that are not on our list arrive after the rest. asked: the words they were asked for; rows: what came back (null: on its way).
let outside = { asked: '', rows: null }, wait = 0, at0 = null;

// Asked as typed first. If nothing fits, the same question without its small words, then with fewer and fewer of its words:
// "who chairs transportation" finds the chair and "dental hygienist testimony" finds the bill and its letters. It gives up before it feels slow.
const SMALL = /^(who|whos|what|whats|when|where|which|how|does|do|did|it|its|be|next|heard|years?|last|show|find|open|we|our|us|has|have|about|from)$/i, OLD = /testimon|letter|earlier|last year|old/i;
const full = (x, q) => { const s = q.trim().toLowerCase().replace(/ & /g, ' and '), t = x.title.toLowerCase(); return x.type === 'committee' && (t === s || (s.includes(' ') && t.replace(/^(senate|house) /, '') === s)); };
function ask(q) {
  const start = performance.now(), late = () => performance.now() - start > 30;
  let r = search(q, { outside: outside.asked === q ? outside.rows : null });
  if (!r.length) {
    const typed = q.trim().split(/\s+/), w = typed.filter(x => !SMALL.test(x)).map(x => x.replace(/^(chair|bill|hearing|letter)s$/i, '$1')).slice(0, 7);
    if (w.length && w.join(' ') !== typed.join(' ')) r = search(w.join(' '));
    // only words that find something by themselves can help
    const some = !r.length && w.length > 1 ? w.filter(x => x.length > 2 && !late() && search(x).length) : [];
    for (let k = Math.min(some.length, w.length - 1); k > 0 && !r.length && !late(); k--) {
      const sets = []; for (let m = 1; m < 1 << some.length && !late(); m++) { const pick = some.filter((x, i) => m >> i & 1); if (pick.length === k) sets.push(search(pick.join(' '))); }
      r = sets.filter(x => x.length).sort((a, b) => a.length - b.length).flat();
    }
  }
  if (OLD.test(q)) r = r.flatMap(x => x.type !== 'bill' || late() ? [x] : [x, ...search(x.id + ' earlier').filter(l => l.type === 'letter' && l.id === x.id)]);
  const seen = new Set(); r = r.filter(x => { const k = x.type + x.id + (x.key || '') + x.title; if (seen.has(k)) return false; seen.add(k); return true; });
  return r.filter(x => full(x, q)).concat(r.filter(x => !full(x, q)));                     // a committee named in full comes first
}
// Before a word is typed: what people look for most, each with its answer already there. Your next hearing, who is behind, what is new, the words.
const starts = () => { const h = M.hearings().find(x => x.bills.some(M.mineToo)), n = h && h.bills.find(M.mineToo);
  return [n && { type: 'bill', id: n }, place('picture/team'), place('sort'), place('help')].filter(Boolean); };

// ---------- one answer ----------
const short = (s, n) => s.length > n ? s.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : s;
const row = (title, answer, ...more) => `<span class="s-t">${title}</span>${answer ? `<b class="s-n">${answer}</b>` : ''}${more.filter(Boolean).map(x => `<span>${x}</span>`).join('')}`;
const billNm = n => `${whole(M.bill(n).name)}, ${K.num(n, 1)}`, whole = s => esc(s).replace(/e-cigarettes?/gi, x => `<span class="nb">${x}</span>`);     // never broken at its hyphen
const nextDate = () => { const g = M.gates()[0]; return g ? `${esc(g.name)}, ${M.date(g.t)}` : ''; };
const rows = {
  bill: (r, first) => { const b = M.bill(r.id), w = M.whose(r.id), holds = w.job && M.holder(w.job);
    return row(billNm(r.id), K.next ? K.next(r.id) : '', esc(M.answer(r.id).where), !first && esc(M.leadSays(b)), first && [M.POSITION[b.position], b.leads.length ? esc(M.leadSays(b).replace(/^You/, 'you')) : 'nobody leads', w.job && (w.tone === 'yours' ? 'your move' : holds && M.leadsOf(b) !== holds && `${esc(holds)} ${!/ or /.test(holds) ? 'has it' : w.job.kind === 'write' ? 'can start it' : 'can do it'}`)].filter(Boolean).join(', ')); },
  committee: r => { const c = M.committee(r.id); return row(esc(r.title), esc(c.phone), c.chair ? `${esc(c.chair)}, chair` : 'Chair not listed yet', esc(c.email)); },
  job: r => { const j = M.job(r.id); return row(esc(r.title), j ? M.byWords(j).replace(/^./, x => x.toUpperCase()) : '', billNm(r.bill)); },
  // A bill we do not track says so, and what pressing it leads to.
  untracked: r => row(`${esc(short(r.title, 90))}, <span class="nb">${esc(r.id)}</span>`, `Not on our list. ${esc(r.year || '')}`, esc(part(r.about, 140))),
  legislator: r => { const l = M.legislator(r.id), n = M.notesAbout(t => t.leg === r.id).length, y = M.yours(r.id), k = y.bills.length; return row(esc(r.title), esc(l.phone), [esc(r.sub), [l.town, l.island].filter(Boolean).map(esc).join(', ')].filter(Boolean).join('. '), k && `${y.chair ? 'Has' : 'Votes on'} your ${k > 3 ? `${k} bills` : esc(M.list(y.bills))}`, n && `${n} ${n === 1 ? 'note' : 'notes'}`); },
  issue: r => row(whole(r.title), esc(r.sub), 'Issue'),
  subject: r => row(esc(r.title), esc(r.sub), 'All bills on this, by issue'),
  note: r => row(esc(r.title), `Note about ${esc(r.sub)}`, esc(r.more)),
  hearing: r => row(esc(r.title), '', esc(r.sub), esc(r.more)),
  word: r => row(esc(r.title), r.more && esc(r.more), esc(r.sub)),
  letter: r => row(esc(r.title), '', [esc(r.sub), r.past && esc(M.committee(r.past[0]).full)].filter(Boolean).join(', ')),
  place: r => row(esc(r.title), r.id === 'picture/team' ? esc([...new Set(M.behind().map(j => M.who(j)).filter(Boolean))].join(', ')) || 'Nobody' : r.id === 'help' ? nextDate() : esc(r.sub)),
};
// A bill found by a word further on in its summary shows the part with that word.
const part = (s, n) => { const w = box.value.toLowerCase().split(/[^\p{L}\p{N}-]+/u).filter(x => x.length > 2), at = Math.min(...w.map(x => { const m = new RegExp(`(^|[^\\p{L}\\p{N}])${x}`, 'u').exec(String(s).toLowerCase()); return m ? m.index + m[1].length : -1; }).filter(i => i >= 0), 1e9); return at === 1e9 || at < n - 30 ? short(s, n) : '…' + short(s.slice(at - 45).replace(/^\S*\s/, ''), n); };
const plainRow = r => row(esc(r.title), '', r.sub && esc(r.sub));
// The colour of whose move it is. A committee, a word and a date are the Capitol's; a person is a teammate, or you.
const mover = n => K.toneOf ? K.toneOf(M.whose(n)) : 'sea';
const tone = r => r.type === 'bill' ? mover(r.id) : r.type === 'job' || r.type === 'do' ? mover(r.bill) : r.type === 'person' ? (r.id === M.me() ? 'p-now' : 'mate') : { committee: 'sea', word: 'sea', issue: 'sea', legislator: 'sea', note: 'sea', hearing: 'sea', letter: 's-done' }[r.type] || { 'picture/team': 'mate', team: 'mate', week: 'sea', help: 'sea', legislators: 'sea', 'bills/testimony': 's-done' }[r.id] || 'p-still';

const FAILED = '<p class="s-none">Bills that are not on our list could not be searched just now. Type again to try again.</p>';
// keepAt: a late arrival must not move the answer somebody has chosen
function draw(keepAt) {
  const q = box.value.trim(), had = keepAt && at >= 0 && found[at], all = q ? ask(q) : starts(), pending = q && outside.asked === q && !outside.rows, failed = q && outside.asked === q && outside.failed;
  found = all.slice(0, SHOWN);
  // the bills that are not ours are not to be lost behind forty that are
  const extra = all.slice(SHOWN).filter(x => x.type === 'untracked').slice(0, 5); if (extra.length) found.push(...extra);
  at = q && found.length ? 0 : -1; if (had) { const i = found.findIndex(x => x.type === had.type && x.id === had.id && x.title === had.title); if (i >= 0) at = i; }
  const out = opened && !(small() && !q); list.hidden = !out; box.setAttribute('aria-expanded', out);      // on the phone the page itself is there until a word is typed
  list.innerHTML = found.length ? found.map((r, i) => `<button type="button" role="option" tabindex="-1" id="s-${i}" class="s-r ${tone(r)}${q && !i ? ' first' : ''}" data-do="pick" data-a="${i}" aria-selected="${i === at}"><span class="s-m">${(rows[r.type] || plainRow)(r, q && !i)}</span>${r.type === 'do' ? K.line('tick', 28) : K.line('next', 24)}</button>`).join('') + (all.length > found.length ? `<p class="s-none">${all.length - found.length} more. Type more words.</p>` : '') + (failed ? FAILED : '') : failed ? FAILED : `<p class="s-none">${pending ? 'Looking at the Capitol’s other bills' : `Nothing for “${esc(q)}”. Try a bill’s number, a person or a committee.`}</p>`;
  if (!keepAt) list.scrollTop = 0; mark(); clearTimeout(told); if (opened && q && !pending) told = setTimeout(() => APP.say(found.length ? `${all.length} found` : 'Nothing found'), 500);
}
function mark() { $$('[role=option]', list).forEach((e, i) => { const on = i === at; e.setAttribute('aria-selected', on); if (on) e.scrollIntoView({ block: 'nearest' }); }); at >= 0 ? box.setAttribute('aria-activedescendant', 's-' + at) : box.removeAttribute('aria-activedescendant'); }
// The bills that are not on our list: asked a moment after the last key, and dropped if the words have changed by then.
function fetchOutside() {
  const q = box.value.trim(); clearTimeout(wait);
  const words = q.split(/\s+/).filter(w => !/^(the|a|an|for|of|to|is|in|bill|bills|on|with|and|my|from)$/i.test(w)).join(' ');
  if (words.length < 3 || /^(lead|follow|give)\s/i.test(q)) { outside = { asked: '', rows: null }; return; }
  const y = outside = { asked: q, rows: null };
  wait = setTimeout(async () => { let l = []; try { l = await (DEMO ? F.searchPractice(words) : F.searchLive(words)); } catch (e) { y.failed = true; console.warn('search', e?.message || e); } if (outside !== y || box.value.trim() !== q) return; y.rows = l || []; if (opened) draw(true); }, 200);
}
function show(on) {
  wrap.classList.toggle('open', on && !!(box.value || !small()));
  if (on === opened) return; opened = on;
  if (on) draw(); else { list.hidden = true; box.setAttribute('aria-expanded', false); box.removeAttribute('aria-activedescendant'); }
}
// Closed, and the keyboard goes back to where it was.
function leave() {
  box.value = ''; show(false);
  if (onPage()) { APP.set({ q: {} }); show(true); return quietly(); }
  const back = came && document.contains(came) && came.getClientRects().length ? came : null;
  if (back && back !== box) back.focus({ preventScroll: true }); else box.blur();
}

const quietly = () => { quiet = true; box.focus({ preventScroll: true }); quiet = false; };
function pick(i) {
  const r = found[i]; if (!r) return; if (!small()) { show(false); box.value = ''; }      // on the phone the answers stay under whatever is opened, for the way back
  // closing a panel comes back here: to the box without opening the list; on the phone to the answers, without the keyboard coming up
  const home = () => { if (small()) box.blur(); else quietly(); };
  const leaf = (id, arg) => { home(); APP.leaf(id, arg); };
  if (r.type === 'do') { if (APP.phone.matches) home(); return APP.change(r.run, { stay: true, tell: true }); }
  if (APP.phone.matches) box.blur();
  if (r.type === 'job') return r.other ? leaf('bill', r.bill) : APP.go('next-up', r.id);      // Next Up holds only your own list
  if (r.type === 'letter') return leaf('past', r.key);
  if (r.type === 'note') return leaf('legislator', r.id);
  if (r.type === 'issue') return APP.open('issue', r.id);
  if (r.type === 'subject') return APP.to(`#bills?who=all&subject=${encodeURIComponent(r.id)}&group=issue`);
  if (r.type === 'how') return leaf('help', r.id);
  if (r.type === 'word') return APP.places.word ? leaf('word', r.id) : leaf('help');
  if (r.type === 'place') return LEAF[r.id] || APP.under.some(x => x.id === r.id) ? leaf(LEAF[r.id] || r.id) : APP.go(r.id);
  leaf(r.type, r.id);
}

const GLASS = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.8" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="m13 13 4.4 4.4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
export function mount(el) {
  if (!el) return; wrap = el;
  el.innerHTML = `<label class="sr" for="find-box">Find or do anything</label>${GLASS}<input id="find-box" type="text" role="combobox" aria-expanded="false" aria-controls="find-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Find or do anything"><button type="button" class="find-x" aria-label="Clear">${K.line('close', 24)}</button><div id="find-list" role="listbox" aria-label="Answers" hidden></div>`;
  box = $('input', el); list = $('#find-list', el); APP.verbs.pick = i => pick(+i);
  APP.phone.addEventListener('change', () => show(false)); show(false);
  $('.find-x', el).addEventListener('click', () => leave());
  box.addEventListener('input', () => { opened = true; wrap.classList.toggle('open', !!(box.value || !small())); if (onPage()) APP.set({ q: { q: box.value.trim() } }); fetchOutside(); draw(); });
  box.addEventListener('focus', ev => { if (ev.relatedTarget && !wrap.contains(ev.relatedTarget)) came = ev.relatedTarget; if (quiet) return; show(true); });
  box.addEventListener('click', () => show(true));
  // On the phone the keyboard can be put away while the answers stay; they close by the button, by Escape or by going elsewhere.
  box.addEventListener('blur', () => { if (!APP.phone.matches) show(false); });
  list.addEventListener('mousedown', ev => ev.preventDefault());                          // the box keeps the keyboard while the mouse picks
  list.addEventListener('mousemove', ev => { const o = ev.target.closest('[role=option]'), i = o ? +o.dataset.a : -1; if (o && i !== at) { at = i; $$('[role=option]', list).forEach((e, k) => e.setAttribute('aria-selected', k === at)); box.setAttribute('aria-activedescendant', 's-' + at); } });
  box.addEventListener('keydown', ev => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
    if (d) { ev.preventDefault(); if (!opened) return show(true); if (found.length) { at = at < 0 ? (d > 0 ? 0 : found.length - 1) : (at + d + found.length) % found.length; mark(); } }
    else if (ev.key === 'Enter' && opened) { ev.preventDefault(); if (at >= 0) pick(at); }
    else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); leave(); }
  });
  document.addEventListener('keydown', ev => { if (ev.key === '/' || ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k')) quiet = false; }, true);   // asked for by key: the list opens
  M.on(() => { if (opened) draw(true); });
  // Another page, or this one again: the box holds what the address holds.
  APP.onDraw.push(() => { if (small() ? !onPage() : at0 === APP.at.v) { if (small() && opened) { box.value = ''; show(false); } return; } at0 = APP.at.v; if (APP.at.v !== 'find') return; const q = APP.at.q.q || ''; if (box.value.trim() !== q) { box.value = q; fetchOutside(); } if (q || small()) { show(true); draw(true); } if (!small()) box.focus({ preventScroll: true }); });
}
