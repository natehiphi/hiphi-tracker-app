// staff8/bill.js · owner: the Bill page builder (R-430 spec sections 1 and 8; R-431 BILLS). #/bill/<ref>: one bill, a reading page in A's look.
// The head (our name, the number, the official title, the tags), "Where it stands" (two plain lines, the track, the Next box: my one thing
// to do on it now), then two columns on a laptop and one on a phone: Hearings | Our testimony, Team notes | What the public sees, Latest
// from the Legislature across both, and the folded facts. The parts are drawn in bill_view.js and bill_track.js; this file routes, and
// answers the page's controls: the "Show all" lists, Try again, adding a team note, and (R-431, all in staff8 itself, nothing opens staff7):
//   · Change position or lead: open, pick, Save. The calls and the rules are staff7/bill_edit.js's (who may, a held position, the record
//     that makes "Check your testimony" follow, the history line, Undo); the lead is set through the data layer's setLeads, the one call
//     every lead change goes through, so it lands on the admins' "Look over lead changes" like a take or a give on Team.
//   · The bill's issues: chips that save at once (the data layer's setBillIssue, as staff8's own Set position and issue step does).
//   · Track, on the page of a bill nobody tracks (staff7's #/search/other/<no>): staff7/do_place.js trackIt itself, so its record makes
//     the Home step "Set position and issue" follow here too.
// staff7's bill_data.js asks for the Legislature's record once per bill ('loading' until it lands); staff7 redraws its own page when it
// does, staff8 does not hear that, so the page watches the answer and draws itself again in place when it comes.
import { S, DB, DEMO, DEMO_TL, SESSION_YEAR, capitolUrl, isLiveBill, publicPositionPending } from '../staff6/data.js';
import { billByRef, billKey, parseBillRef, titleCaseTitle } from '../staff6/model.js';
import { billNo, billName as nameWords, first } from '../staff7/steps.js';
import { cache, retry, refreshTimeline } from '../staff7/bill_data.js';
import { setLeads, undoLeads } from '../staff7/team_data.js';
import { noteChange, dropChange } from '../staff7/do_check.js';
import { trackIt, bindTrack } from '../staff7/do_place.js';
import { otherBillRow } from '../staff7/find.js';
import { eCig } from '../staff7/issues.js';
import { publicKeeps, positionSavedNote } from '../staff7/public_data.js';
import { esc, btn, backBar } from './parts.js';
import { catch7 } from './act_parts.js';
import { ui, headHTML, whereHTML, hearingsHTML, testimonyHTML, notesHTML, publicHTML, legHTML, factsHTML,
  editHTML, issuesHTML, issueChips, trackedHTML, mayEdit, realLeads, editDirty, pubDiff, posLabel } from './bill_view.js';

const spaced = n => String(n || '').replace(/^([A-Z]+)(\d)/, '$1 $2');   // "HB9999" -> "HB 9999"
const $ = id => document.getElementById(id);

// #/bill/HB1562 is this session's HB 1562; #/bill/2026/HB1562 names the year (staff6's billRef)
const refOf = parts => (/^\d{4}$/.test(parts[0] || '') ? parts.slice(0, 2).join('/') : parts[0] || '');

// A number the team does not track. A bill the Capitol's list knows (this session's) says so and offers Track, here (R-431; staff7's
// Search page for a bill nobody tracks, do_place.js: "Track it, and you lead it", anyone on staff); any other number is calm, with Search.
function missing(ref, ctx) {
  const r = parseBillRef(ref), num = r.num, thisYear = !r.year || +r.year === +SESSION_YEAR;
  const known = num && thisYear ? otherBillRow(num) : null;
  if (known === 'loading') {
    waitOther(num, ctx);
    return { title: spaced(num), name: spaced(num), html: `<div class="wrap bill8">${backBar(ctx)}<div class="msg" aria-busy="true"><h1>Looking for ${esc(spaced(num))}.</h1><p>One moment.</p></div></div>` };
  }
  if (known) {
    const title = String(known.title || '').trim().replace(/\.$/, '');
    return { title: spaced(num), name: spaced(num), html: `<div class="wrap bill8" data-other="${esc(num)}">${backBar(ctx)}<div class="msg"><h1>${esc(spaced(num))} is not one we track.</h1>`
      + `<p>${title ? `The Legislature calls it “${esc(titleCaseTitle(title))}”. ` : ''}Nobody on the team tracks this bill.</p>`
      + `<div class="msg-acts">${btn({ label: 'Track this bill', kind: 'filled', icon: 'bookmark', id: 'trackGo', attrs: `data-num="${esc(num)}" aria-describedby="b8TrackNote"` })}`
      + `${btn({ label: 'The Capitol’s page', kind: 'link', href: capitolUrl({ bill_number: num, session_year: r.year || undefined }), newTab: true })}</div>`
      + `<p class="b8-tracknote" id="b8TrackNote">You become its lead. You then set its position and issue.</p></div></div>`,
      bind: root => root.querySelector('#trackGo')?.addEventListener('click', ev => trackNow(num, ctx, ev.currentTarget)) };
  }
  return { title: 'Bill not found', name: num ? spaced(num) : 'the bill', html: `<div class="wrap bill8">${backBar(ctx)}<div class="msg"><h1>We could not find that bill.</h1>`
    + `<p>${num ? `No bill the team tracks has the number ${esc(spaced(num))}${r.year ? ` in ${esc(r.year)}` : ''}.` : 'The address names no bill.'} Search finds bills by number or by words.</p>`
    + `<div class="msg-acts">${btn({ label: num ? `Search for ${spaced(num)}` : 'Search', kind: 'quiet', icon: 'search', href: num ? `#/search?q=${encodeURIComponent(num)}` : '#/search' })}</div></div></div>` };
}
// live data only: the row of a bill nobody tracks is read once (staff7 find.js); draw again when it lands, if the person is still here
let otherPoll = 0;
function waitOther(num, ctx) {
  if (otherPoll) return;
  const hash = location.hash, start = Date.now();
  otherPoll = setInterval(() => {
    const gone = location.hash !== hash, still = otherBillRow(num) === 'loading';
    if (still && !gone && Date.now() - start < 30000) return;
    clearInterval(otherPoll); otherPoll = 0;
    if (!gone) ctx.refresh();
  }, 150);
}

export function page(route, ctx) {
  const ref = refOf(route.parts), b = ref ? billByRef(ref) : null;
  if (!b) return missing(ref, ctx);
  if (ui.edit && (ui.edit.id !== b.id || !mayEdit(b, ctx.me))) ui.edit = null;   // a form open on another bill, or one this person may not use, is dropped
  if (ui.iss && ui.iss.id !== b.id) ui.iss = null;
  const html = `<div class="wrap bill8" data-bill="${esc(b.id)}">${backBar(ctx)}${headHTML(b, ctx)}${trackedHTML(b, ctx)}${editHTML(b, ctx)}${issuesHTML(b)}${whereHTML(b, ctx)}`
    + `<div class="bill-grid">${hearingsHTML(b)}${testimonyHTML(b, ctx)}${notesHTML(b)}${publicHTML(b, ctx)}${legHTML(b)}</div>${factsHTML(b)}</div>`;
  return { title: b.nickname ? `${nameWords(b)} · ${billNo(b)}` : billNo(b), name: billNo(b), html, bind: root => bind(root, b, ctx) };
}

// ---- the page's controls. root (<main>) outlives every draw, so the listeners go on the page's own div, which each draw replaces ----
const here = b => !!document.querySelector(`.bill8[data-bill="${CSS.escape(String(b.id))}"]`);   // a save that ends after the person moved on must not draw or focus that page
const focusOn = id => { const e = $(id); if (e) e.focus({ preventScroll: true }); };
function bind(root, b, ctx) {
  const el = root.querySelector('.bill8[data-bill]'); if (!el) return;
  el.addEventListener('click', e => {
    const t = e.target.closest('[data-toggle]');
    if (t) { toggle(el, t); return; }
    if (e.target.closest('[data-retry]')) { retry(b); ctx.refresh(); return; }
    if (e.target.closest('#b8EditGo')) { ui.edit ? closeEdit(ctx) : openEdit(b, ctx); return; }
    if (e.target.closest('#b8Cancel')) { closeEdit(ctx); return; }
    if (e.target.closest('#b8IssGo')) { ui.iss ? closeIssues(ctx) : openIssues(b, ctx); return; }
    if (e.target.closest('#b8IssDone')) { closeIssues(ctx); return; }
    const chip = e.target.closest('.b8-chip[data-issue]');
    if (chip && !chip.disabled) toggleIssue(b, chip, ctx);
  });
  const form = el.querySelector('form[data-note]');
  if (form) {
    const input = form.querySelector('input'), go = form.querySelector('[data-submit]');
    input.addEventListener('input', () => { if (input.value) ui.typed.set(b.id, input.value); else ui.typed.delete(b.id); go.disabled = !input.value.trim(); });
    form.addEventListener('submit', e => { e.preventDefault(); addNote(b, ctx, input, go); });
  }
  const ed = el.querySelector('#b8Edit');
  if (ed) {
    const sync = () => { const e = ui.edit; if (!e) return; const s = $('b8Save'); if (s && !e.busy) s.disabled = !editDirty(b); const pn = $('b8PosSave'); if (pn) pn.hidden = !pubDiff(b, e.pos); };
    ed.addEventListener('change', ev => { const e = ui.edit; if (!e) return; if (ev.target.name === 'b8pos') e.pos = ev.target.value; else if (ev.target.id === 'b8Lead') e.lead = ev.target.value; sync(); });
    ed.addEventListener('submit', ev => { ev.preventDefault(); saveEdit(b, ctx); });
    ed.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !ui.edit?.busy) { ev.preventDefault(); ev.stopPropagation(); closeEdit(ctx); } });
  }
  const find = el.querySelector('#b8IssIn');
  if (find) {
    find.addEventListener('input', () => { if (ui.iss) ui.iss.q = find.value; const box = $('b8IssChips'); if (box) box.innerHTML = issueChips(b); });
    el.querySelector('#b8Iss').addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeIssues(ctx); } });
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

// ---------------------------------------------------------------------------------- R-431: the position and the lead
// Step 1 opens the form in place under the head (the issue chips give way: one thing open at a time), step 2 is the pick, step 3 is Save.
function openEdit(b, ctx) {
  if (!mayEdit(b, ctx.me)) return;
  ui.iss = null; ui.edit = { id: b.id, pos: b.position || '', lead: realLeads(b)[0] || '', err: '', busy: false };
  ctx.refresh();
  const on = document.querySelector('#b8Edit input:checked') || $('b8Lead'); if (on) on.focus({ preventScroll: true });
  $('b8Edit')?.scrollIntoView({ block: 'nearest' });
}
function closeEdit(ctx) { ui.edit = null; ctx.refresh(); focusOn('b8EditGo'); }
async function saveEdit(b, ctx) {
  const e = ui.edit; if (!e || e.busy || !editDirty(b)) return;
  const prev = { pos: b.position || '', leads: realLeads(b) }, posChanged = e.pos !== prev.pos, leadChanged = e.lead !== (prev.leads[0] || ''), rows = [];
  e.busy = true; e.err = ''; ctx.refresh();
  let held = [], posDone = false, recs = [];
  const failed = why => { e.busy = false; e.err = why || 'x'; if (here(b)) { ctx.refresh(); focusOn('b8Save'); } };   // the form stays open, with the focus on Save
  try {
    if (posChanged) { held = (await DB.updateBill(b.id, { position: e.pos || null })) || []; posDone = !held.includes('position'); }
    if (leadChanged) {
      // the data layer's setLeads (practice: in memory, now; live: the database's set_bill_leads, which may refuse in its own words)
      let r; try { r = await setLeads([b.id], e.lead || null); } catch (x) { r = { refused: String(x?.message || ''), recs: [] }; }
      if (r?.refused || !(r?.recs || []).length) {
        if (posDone) await DB.updateBill(b.id, { position: prev.pos || null }).catch(() => {});   // nothing half-saved: the position goes back too
        return failed(held.includes('position') ? 'held' : (r?.refused && r.refused.length > 4 ? r.refused : 'x'));
      }
      recs = r.recs;
    }
  } catch { return failed('x'); }
  // the history: a lead change is recorded here; the real database records a position change itself, so only the practice copy writes that row, to show it (staff7 bill_edit.js)
  const rec = async (field, old, nw) => { try { await DB.addActivity(b.id, 'field_change', field === 'lead' ? 'Lead changed' : 'Position changed', JSON.stringify({ field, old: old || null, new: nw || null })); if (DEMO) rows.push(DEMO_TL[0]); } catch { /* the save stands; the history line is only a record of it */ } };
  if (posDone) noteChange(b, prev.pos, e.pos);   // when the position changed and what it was: testimony approved before it gets "Check your testimony"
  if (posDone && DEMO) await rec('position', prev.pos, e.pos);
  if (leadChanged) await rec('lead', prev.leads[0] || '', e.lead);
  await refreshTimeline(b);
  const after = e.lead, leadName = e.lead ? first((S.advocates || []).find(a => a.id === e.lead)) : 'Nobody';
  const said = [posDone ? `Position: ${posLabel(e.pos)}` : '', leadChanged ? `Lead: ${leadName}` : ''].filter(Boolean).join(' · ');
  ui.edit = null;
  if (here(b)) { ctx.refresh(); focusOn('b8EditGo'); }
  const undo = async () => {
    try {
      if (posDone) { await DB.updateBill(b.id, { position: prev.pos || null }); dropChange(b); }
      if (leadChanged) { const u = await undoLeads(recs); if (u?.refused) throw new Error(u.refused); }
      // practice: the rows this save added come back out of the history; live: Undo is another save, so it is recorded like one
      if (DEMO) rows.forEach(r => { const i = DEMO_TL.indexOf(r); if (i >= 0) DEMO_TL.splice(i, 1); });
      else if (leadChanged) await DB.addActivity(b.id, 'field_change', 'Lead changed', JSON.stringify({ field: 'lead', old: after || null, new: prev.leads[0] || null })).catch(() => {});
      await refreshTimeline(b); ctx.toast('Put back.');
    } catch { ctx.toast('We could not put that back.'); }
  };
  // Undo only when something was saved, and not for a lead change that replaced SEVERAL assigned leads (live, the list could not be put back exactly; staff7's rule)
  const canUndo = (posDone || leadChanged) && !(leadChanged && prev.leads.length > 1), opts = canUndo ? { undo } : {};
  const pubPending = posDone && isLiveBill(b) && publicPositionPending(b), pubLabel = posLabel(b.public_position || ''), admin = !!ctx.me?.is_admin;
  if (!posDone && !leadChanged) ctx.toast('Saved. The position waits for an admin’s yes.');
  else if (pubPending) ctx.toast(leadChanged ? `${said}. ${publicKeeps(pubLabel, admin)}` : positionSavedNote(pubLabel, admin), opts);
  else ctx.toast(held.includes('position') ? `${said}. The position waits for an admin’s yes.` : `${said}.`, opts);
}

// ---------------------------------------------------------------------------------- R-431: the bill's issues
function openIssues(b, ctx) {
  ui.edit = null; ui.iss = { id: b.id, q: '' };
  ctx.refresh(); focusOn('b8IssIn'); $('b8Iss')?.scrollIntoView({ block: 'nearest' });
}
function closeIssues(ctx) { ui.iss = null; ctx.refresh(); focusOn('b8IssGo'); }
// A pick, on or off (the data layer's setBillIssue). Putting a bill on an issue gives a bill with no talking points the issue's (the
// database does it and data.js mirrors it); Undo puts the bill's own back for a bill not yet public (staff7 issue_edit.js restore).
async function toggleIssue(b, chip, ctx) {
  const issue = (S.issues || []).find(i => String(i.id) === chip.dataset.issue); if (!issue) return;
  const on = chip.getAttribute('aria-pressed') !== 'true', tp = b.talking_points ?? null, at = b.talking_points_edited_at ?? null, nm = eCig(issue.name), no = billNo(b), id = chip.id;
  const others = on ? (S.billIssues || []).filter(x => x.bill_id === b.id && x.issue_id !== issue.id).map(x => (S.issues || []).find(i => i.id === x.issue_id)).filter(Boolean).map(i => eCig(i.name)) : [];
  chip.disabled = true; chip.setAttribute('aria-busy', 'true');
  try { await DB.setBillIssue(b.id, issue.id, on); }
  catch { chip.disabled = false; chip.removeAttribute('aria-busy'); ctx.toast(on ? 'We could not put it on that issue. Try again.' : 'We could not take it off that issue. Try again.'); return; }
  const copied = on && JSON.stringify(b.talking_points ?? null) !== JSON.stringify(tp);
  if (here(b)) { ctx.refresh(); focusOn(id); }
  ctx.toast(`${no} is ${on ? 'on' : 'off'} ${nm}.${copied ? ' It uses the issue’s talking points.' : ''}${others.length ? ` It stays on ${others.join(', ')} too.` : ''}`, { undo: async () => {
    await DB.setBillIssue(b.id, issue.id, !on);
    if (copied && !isLiveBill(b)) await DB.updateBill(b.id, { talking_points: tp, talking_points_edited_at: at });
    ctx.toast('Put back.');
  } });
}

// ---------------------------------------------------------------------------------- R-431: Track a bill nobody tracks
// staff7/do_place.js trackIt does it (DB.track, then the lead through setLeads, then its own record "tracked from Search by me", which is
// what makes the Home step "Set position and issue" appear); that record has no setter to import, so its own function is the one way to
// write it. It talks through staff7's toast when it fails: a stand-in (act_parts.js catch7) hands those words to staff8's toast.
let tracking = false;
async function trackNow(num, ctx, go) {
  if (tracking) return; tracking = true;
  const c = catch7();
  try { await trackIt(num); } catch (e) { console.error(e); }
  const said = c.done(); tracking = false;
  const b = (S.bills || []).find(x => billKey(x.bill_number) === num && x.tracked !== false);
  if (!b) { if (go?.isConnected) { go.disabled = false; go.removeAttribute('aria-busy'); go.classList.remove('is-loading'); } ctx.toast(said.text || 'We could not track that bill. Try again.'); return; }
  ui.tracked.set(b.id, Date.now());
  ctx.refresh(); focusOn('b8Tracked');
  ctx.toast(`HIPHI now tracks ${billNo(b)}. You lead it.`, { undo: () => untrackNow(num, b, ctx) });
}
// Undo, for the toast's 10 seconds (staff7: one Undo on the page for 10 seconds): staff7's own undo (the lead record, then untrack), reached
// the one way it can be, through the handler bindTrack puts on a #trackUndo button; a stand-in button takes it.
async function untrackNow(num, b, ctx) {
  const c = catch7(), u = document.createElement('button'); u.type = 'button'; u.id = 'trackUndo'; u.dataset.num = num; c.box.append(u);
  const msg = c.box.querySelector('#toastMsg'), gone = () => !(S.bills || []).some(x => x.id === b.id && x.tracked !== false);
  try { bindTrack(); u.click(); } catch (e) { console.error(e); }
  for (let i = 0; i < 160 && !gone() && !msg.textContent; i++) await new Promise(r => setTimeout(r, 50));   // staff7's undo is not awaited there: wait for what it did or said
  const said = c.done();
  if (!gone()) throw new Error(said.text || 'We could not undo that. Try again.');
  ui.tracked.delete(b.id);
  ctx.toast('Not tracked again.');
}

// The Legislature's record lands after the first draw: draw again in place when it does (only while this bill is still showing).
// The note's caret is put back where it was, since the redraw makes a new field.
let poll = 0, pollFor = null;
function watch(b, ctx) {
  if (cache.get(b.id) !== 'loading' || (poll && pollFor === b.id)) return;
  clearInterval(poll); pollFor = b.id;   // another bill's watch (the person moved on before its record came) gives way
  const hash = location.hash, start = Date.now();
  poll = setInterval(() => {
    const c = cache.get(b.id), gone = location.hash !== hash || !here(b);
    if (c === 'loading' && !gone && Date.now() - start < 30000) return;
    clearInterval(poll); poll = 0; pollFor = null;
    if (gone || c === 'loading') return;
    const a = document.activeElement, sel = a && a.id === 'b8Note' ? [a.selectionStart, a.selectionEnd] : null;
    ctx.refresh();
    const n = sel && $('b8Note'); if (n) { try { n.setSelectionRange(sel[0], sel[1]); } catch { /* the caret stays at the end */ } }
  }, 120);
}
