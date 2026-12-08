// staff8/bill.js · owner: the Bill page builder (R-430 spec sections 1 and 8). #/bill/<ref>: one bill, a reading page in A's look.
// The head (our name, the number, the official title, the tags), "Where it stands" (two plain lines, the track, the Next box: my one thing
// to do on it now), then two columns on a laptop and one on a phone: Hearings | Our testimony, Team notes | What the public sees, Latest
// from the Legislature across both, and the folded facts. The parts are drawn in bill_view.js and bill_track.js; this file routes, and
// answers the page's few controls: the "Show all" lists, Try again, and adding a team note (practice memory, the way staff7 does).
// staff7's bill_data.js asks for the Legislature's record once per bill ('loading' until it lands); staff7 redraws its own page when it
// does, staff8 does not hear that, so the page watches the answer and draws itself again in place when it comes.
import { S, DB, capitolUrl } from '../staff6/data.js';
import { billByRef, billKey, parseBillRef, titleCaseTitle } from '../staff6/model.js';
import { billNo, billName as nameWords } from '../staff7/steps.js';
import { cache, retry } from '../staff7/bill_data.js';
import { esc, btn, backBar } from './parts.js';
import { ui, headHTML, whereHTML, hearingsHTML, testimonyHTML, notesHTML, publicHTML, legHTML, factsHTML } from './bill_view.js';

const enc = encodeURIComponent;
const spaced = n => String(n || '').replace(/^([A-Z]+)(\d)/, '$1 $2');   // "HB9999" -> "HB 9999"

// #/bill/HB1562 is this session's HB 1562; #/bill/2026/HB1562 names the year (staff6's billRef)
const refOf = parts => (/^\d{4}$/.test(parts[0] || '') ? parts.slice(0, 2).join('/') : parts[0] || '');

// A number the team does not track: calm, with Search; a bill the practice copy knows from the Capitol's list says so and offers staff7's Track.
function missing(ref, ctx) {
  const r = parseBillRef(ref), num = r.num, known = num && (S.snapshot?.index || []).find(x => billKey(x.bill_number) === num);
  if (known) {
    const title = String(known.title || '').trim().replace(/\.$/, '');
    return { title: spaced(num), name: spaced(num), html: `<div class="wrap bill8">${backBar(ctx)}<div class="msg"><h1>${esc(spaced(num))} is not one we track.</h1>`
      + `<p>${title ? `The Legislature calls it “${esc(titleCaseTitle(title))}”. ` : ''}The team does not follow it, so this app has no page for it.</p>`
      + `<div class="msg-acts">${btn({ label: 'Track it in staff7', kind: 'quiet', icon: 'bookmark', href: ctx.staff7(`#/search/other/${enc(num)}`) })}`
      + `${btn({ label: 'The Capitol’s page', kind: 'link', href: capitolUrl({ bill_number: num, session_year: r.year || undefined }), newTab: true })}</div></div></div>` };
  }
  return { title: 'Bill not found', name: num ? spaced(num) : 'the bill', html: `<div class="wrap bill8">${backBar(ctx)}<div class="msg"><h1>We could not find that bill.</h1>`
    + `<p>${num ? `No bill the team tracks has the number ${esc(spaced(num))}${r.year ? ` in ${esc(r.year)}` : ''}.` : 'The address names no bill.'} Search finds bills by number or by words.</p>`
    + `<div class="msg-acts">${btn({ label: num ? `Search for ${spaced(num)}` : 'Search', kind: 'quiet', icon: 'search', href: num ? `#/search?q=${enc(num)}` : '#/search' })}</div></div></div>` };
}

export function page(route, ctx) {
  const ref = refOf(route.parts), b = ref ? billByRef(ref) : null;
  if (!b) return missing(ref, ctx);
  const html = `<div class="wrap bill8" data-bill="${esc(b.id)}">${backBar(ctx)}${headHTML(b, ctx)}${whereHTML(b, ctx)}`
    + `<div class="bill-grid">${hearingsHTML(b)}${testimonyHTML(b, ctx)}${notesHTML(b)}${publicHTML(b, ctx)}${legHTML(b)}</div>${factsHTML(b)}</div>`;
  return { title: b.nickname ? `${nameWords(b)} · ${billNo(b)}` : billNo(b), name: billNo(b), html, bind: root => bind(root, b, ctx) };
}

// ---- the page's controls. root (<main>) outlives every draw, so the listeners go on the page's own div, which each draw replaces ----
function bind(root, b, ctx) {
  const el = root.querySelector('.bill8[data-bill]'); if (!el) return;
  el.addEventListener('click', e => {
    const t = e.target.closest('[data-toggle]');
    if (t) { toggle(el, t); return; }
    if (e.target.closest('[data-retry]')) { retry(b); ctx.refresh(); }
  });
  const form = el.querySelector('form[data-note]');
  if (form) {
    const input = form.querySelector('input'), go = form.querySelector('[data-submit]');
    input.addEventListener('input', () => { if (input.value) ui.typed.set(b.id, input.value); else ui.typed.delete(b.id); go.disabled = !input.value.trim(); });
    form.addEventListener('submit', e => { e.preventDefault(); addNote(b, ctx, input, go); });
  }
  watch(b, ctx);
}

// "Show all" / "Show fewer": the rows are already drawn, so only their hidden flags change; the choice is kept for redraws
function toggle(el, t) {
  const k = t.dataset.toggle, open = !ui.open.has(k), box = el.querySelector(`#${t.getAttribute('aria-controls')}`);
  if (open) ui.open.add(k); else ui.open.delete(k);
  if (box) { box.querySelectorAll('[data-more]').forEach(x => { x.hidden = !open; }); box.querySelectorAll('[data-less]').forEach(x => { x.hidden = open; }); }
  t.setAttribute('aria-expanded', String(open));
  t.setAttribute('aria-label', open ? `Show fewer ${t.dataset.what}` : `${t.dataset.all} ${t.dataset.what}`);
  const span = t.querySelector('span'); if (span) span.textContent = open ? 'Show fewer' : t.dataset.all;
}

// A team note: the data layer's own call (practice memory in practice, the bill's conversation live), with Undo
let sending = false;
async function addNote(b, ctx, input, go) {
  const text = input.value.trim(); if (!text || sending) return;
  sending = true; go.disabled = true; go.setAttribute('aria-busy', 'true');
  try {
    const m = await DB.sendMessage(b.id, text);
    ui.typed.delete(b.id);
    ctx.toast('Note added.', { undo: () => DB.deleteMessage(m) });
    ctx.refresh();
  } catch {
    go.removeAttribute('aria-busy'); go.disabled = false;
    ctx.toast('The note could not be added. Try again.');
  } finally { sending = false; }
}

// The Legislature's record lands after the first draw: draw again in place when it does (only while this bill is still showing).
// The note's caret is put back where it was, since the redraw makes a new field.
let poll = 0, pollFor = null;
function watch(b, ctx) {
  if (cache.get(b.id) !== 'loading' || (poll && pollFor === b.id)) return;
  clearInterval(poll); pollFor = b.id;   // another bill's watch (the person moved on before its record came) gives way
  const hash = location.hash, start = Date.now();
  poll = setInterval(() => {
    const c = cache.get(b.id), gone = location.hash !== hash || !document.querySelector(`.bill8[data-bill="${CSS.escape(String(b.id))}"]`);
    if (c === 'loading' && !gone && Date.now() - start < 30000) return;
    clearInterval(poll); poll = 0; pollFor = null;
    if (gone || c === 'loading') return;
    const a = document.activeElement, sel = a && a.id === 'b8Note' ? [a.selectionStart, a.selectionEnd] : null;
    ctx.refresh();
    const n = sel && document.getElementById('b8Note'); if (n) { try { n.setSelectionRange(sel[0], sel[1]); } catch { /* the caret stays at the end */ } }
  }, 120);
}
