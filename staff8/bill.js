// staff8/bill.js · owner: the Bill page builder (R-430 spec sections 1 and 8; R-431 BILLS). #/bill/<ref>: one bill, a reading page in A's look.
// The head (our name, the number, the official title, the tags), "Where it stands" (two plain lines, the track, the Next box: my one thing
// to do on it now), then two columns on a laptop and one on a phone: Hearings | Our testimony, Team notes | What the public sees, Latest
// from the Legislature across both, and the folded facts. The parts are drawn in bill_view.js and bill_track.js; this file routes, and
// answers the page's controls: the "Show all" lists, Try again, adding a team note, and (R-431, all in staff8 itself, nothing opens staff7):
//   · Change position or lead: open, pick, Save. The calls and the rules are staff7/bill_edit.js's (who may, a held position, the record
//     that makes "Check your testimony" follow, the history line, Undo), with one departure kept on purpose (R-431 CODE-2): staff7's bill
//     page sets the lead with DB.setOwner; this page sets it with the data layer's setLeads, the one call every other lead change in staff8
//     goes through (Team, Many at once, Track, Sort), so a lead changed here lands on the admins' "Look over lead changes" like a take or a
//     give on Team. On real data setLeads is the database's set_bill_leads, made by backend migration 205, which is not applied yet: 205
//     must be applied at the live switch before this page can save a lead there (until then the save is refused and the form says so).
//     205 writes no history row of its own, so the page's own "Lead changed" line is the only one (no double line).
//   · The bill's issues: chips that save at once (the data layer's setBillIssue, as staff8's own Set position and issue step does). A bill
//     nobody leads gets the issue's owner as its lead when it goes on (the database's 091, mirrored in data.js): the toast says so, and Undo
//     puts the lead back as well as the talking points (staff7 issue_edit.js snap, restore and extrasOf; R-431 CODE-1).
//   · Track, on the page of a bill nobody tracks (staff7's #/search/other/<no>): trackNow below (staff7/do_place.js trackIt, so its record
//     makes the Home step "Set position and issue" follow here too), with this page's own busy state, toast and Undo.
// staff7's bill_data.js asks for the Legislature's record once per bill ('loading' until it lands); staff7 redraws its own page when it
// does, staff8 does not hear that, so the page watches the answer and draws itself again in place when it comes.
import { S, DB, DEMO, DEMO_TL, SESSION_YEAR, capitolUrl, isLiveBill, publicPositionPending } from '../staff6/data.js';
import { billByRef, billKey, parseBillRef, titleCaseTitle } from '../staff6/model.js';
import { billNo, billName as nameWords, first } from '../staff7/steps.js';
import { cache, retry, refreshTimeline } from '../staff7/bill_data.js';
import { setLeads, undoLeads } from '../staff7/team_data.js';
import { noteChange, dropChange } from '../staff7/do_check.js';
import { trackIt } from '../staff7/do_place.js';
import { otherBillRow, dropIdx } from '../staff7/find.js';
import { eCig } from '../staff7/issues.js';
import { publicKeeps, positionSavedNote } from '../staff7/public_data.js';
import { esc, btn, backBar } from './parts.js';
import { on } from './switches.js';
import { ui, headHTML, whereHTML, hearingsHTML, testimonyHTML, notesHTML, publicHTML, legHTML, factsHTML,
  editHTML, issuesHTML, issueChips, trackedHTML, mayEdit, realLeads, editDirty, pubDiff, posLabel, heldOn, noteStay } from './bill_view.js';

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
      + `<div class="msg-acts">${btn({ label: 'Track this bill', kind: 'filled', icon: 'bookmark', id: 'b8TrackGo', attrs: `data-num="${esc(num)}" aria-describedby="b8TrackNote"` })}`
      + `${btn({ label: 'The Capitol’s page', kind: 'link', href: capitolUrl({ bill_number: num, session_year: r.year || undefined }), newTab: true })}</div>`
      + `<p class="b8-tracknote" id="b8TrackNote">You become its lead. You then set its position and issue.</p></div></div>`,
      bind: root => root.querySelector('#b8TrackGo')?.addEventListener('click', ev => trackNow(num, ctx, ev.currentTarget)) };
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
  if (ui.stay && ui.stay.id !== b.id) ui.stay = null;   // what a lead change left where it was is said on that bill's page only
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
  if (on('earlier-letters')) loadEarlier(b, ctx);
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
    // Undo says what it did, as the page's other Undos do (staff7 bill_edit.js; R-431 CODE-7)
    ctx.toast('Note added.', { undo: async () => {
      try { await DB.deleteMessage(m); if (here(b)) ctx.refresh(); ctx.toast('Put back.'); } catch { ctx.toast('We could not put that back.'); }
    } });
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
  // R-431 last pass (X8): a lead change says, under the lead, which open steps stay where they were (Team's done page's words), for this visit
  if (leadChanged) { noteStay(b, e.lead, ctx.me); const was = ui.stay, h0 = location.hash; if (was) addEventListener('hashchange', () => { if (ui.stay === was && location.hash !== h0) ui.stay = null; }, { once: true }); }
  if (here(b)) { ctx.refresh(); focusOn('b8EditGo'); }
  const undo = async () => {
    try {
      if (posDone) { await DB.updateBill(b.id, { position: prev.pos || null }); dropChange(b); }
      if (leadChanged) { const u = await undoLeads(recs); if (u?.refused) throw new Error(u.refused); if (ui.stay?.id === b.id) ui.stay = null; }   // the lead is back: nothing stays anywhere (the frame draws the page again)
      // practice: the rows this save added come back out of the history; live: Undo is another save, so it is recorded like one
      if (DEMO) rows.forEach(r => { const i = DEMO_TL.indexOf(r); if (i >= 0) DEMO_TL.splice(i, 1); });
      else if (leadChanged) await DB.addActivity(b.id, 'field_change', 'Lead changed', JSON.stringify({ field: 'lead', old: after || null, new: prev.leads[0] || null })).catch(() => {});
      await refreshTimeline(b); ctx.toast('Put back.');
    } catch { ctx.toast('We could not put that back.'); }
  };
  // Undo only when something was saved, and not for a lead change that replaced SEVERAL assigned leads (live, the list could not be put back exactly; staff7's rule)
  const canUndo = (posDone || leadChanged) && !(leadChanged && prev.leads.length > 1), opts = canUndo ? { undo } : {};
  const pubPending = posDone && isLiveBill(b) && publicPositionPending(b), pubLabel = posLabel(b.public_position || ''), admin = !!ctx.me?.is_admin;
  // R-431 F1: a letter approved before this change is now held, and the toast says so in the words the page says it (parts.js heldOf's line:
  // "Filing is held until you check it.", "…until James checks it." when the lead went to James in the same Save). A lead change alone moves the
  // check of a letter already held to the new lead (staff7's writerOf, the lead first), so its toast says the same line (R-431 re-score: "Lead: James."
  // told Nate nothing of the check James now has)
  const hd = posDone || leadChanged ? heldOn(b, ctx.me)[0] : null, hold = hd ? ` ${hd.line}` : '';
  if (!posDone && !leadChanged) ctx.toast('Saved. The position waits for an admin’s yes.');
  else if (pubPending) ctx.toast(`${leadChanged ? `${said}. ${publicKeeps(pubLabel, admin)}` : positionSavedNote(pubLabel, admin)}${hold}`, opts);
  else ctx.toast(held.includes('position') ? `${said}. The position waits for an admin’s yes.` : `${said}.${hold}`, opts);
}

// ---------------------------------------------------------------------------------- R-431: the bill's issues
function openIssues(b, ctx) {
  ui.edit = null; ui.iss = { id: b.id, q: '' };
  ctx.refresh(); focusOn('b8IssIn'); $('b8Iss')?.scrollIntoView({ block: 'nearest' });
}
function closeIssues(ctx) { ui.iss = null; ctx.refresh(); focusOn('b8IssGo'); }
// A pick, on or off (the data layer's setBillIssue). Putting a bill on an issue does what the database does (091, mirrored in data.js): a
// bill nobody leads gets the issue's owner as its lead, and a bill with no talking points gets the issue's. Taking it off again undoes
// neither, so Undo writes the old lead and points back (staff7 issue_edit.js snap, restore and extrasOf, copied here as staff8's
// issue_page.js has them; R-431 CODE-1: Undo used to leave the issue's owner as the lead, so the bill left Team's "nobody leads" list).
const sameJSON = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
const snap = b => ({ owner: (S.assignments?.[b.id] || []).slice(), tp: b.talking_points ?? null, at: b.talking_points_edited_at ?? null });
// The lead can always be put back. The talking points of a bill on the public site are held for an admin when someone else changes them
// (data.js HELD_COLS), so the copy cannot be taken back then: restore answers true, and the toast says so.
async function restore(b, s, me) {
  if ((S.assignments?.[b.id] || []).join() !== s.owner.join()) await DB.setOwner(b.id, s.owner[0] || null, 'all');
  if (sameJSON(b.talking_points, s.tp)) return false;
  if (!me?.is_admin && isLiveBill(b)) return true;
  await DB.updateBill(b.id, { talking_points: s.tp, talking_points_edited_at: s.at });
  return false;
}
// what the toast says after a put-on: who now leads the bill and that it uses the issue's points ('' when neither happened)
function extrasOf(b, s0, me) {
  const o = (S.assignments?.[b.id] || [])[0], lead = !s0.owner.length && o ? (S.advocates || []).find(a => a.id === o) : null;
  const pts = !sameJSON(b.talking_points, s0.tp) && !!(b.talking_points || []).length;
  const l = lead ? (me && lead.id === me.id ? 'You now lead it' : `${first(lead)} now leads it`) : '';
  return l && pts ? `${l}, and it uses the issue’s talking points.` : l ? `${l}.` : pts ? 'It uses the issue’s talking points.' : '';
}
async function toggleIssue(b, chip, ctx) {
  const issue = (S.issues || []).find(i => String(i.id) === chip.dataset.issue); if (!issue) return;
  const on = chip.getAttribute('aria-pressed') !== 'true', s0 = snap(b), me = ctx.me, nm = eCig(issue.name), no = billNo(b), id = chip.id;
  const others = on ? (S.billIssues || []).filter(x => x.bill_id === b.id && x.issue_id !== issue.id).map(x => (S.issues || []).find(i => i.id === x.issue_id)).filter(Boolean).map(i => eCig(i.name)) : [];
  chip.disabled = true; chip.setAttribute('aria-busy', 'true');
  try { await DB.setBillIssue(b.id, issue.id, on); }
  catch { chip.disabled = false; chip.removeAttribute('aria-busy'); ctx.toast(on ? 'We could not put it on that issue. Try again.' : 'We could not take it off that issue. Try again.'); return; }
  const extra = on ? extrasOf(b, s0, me) : '';
  if (here(b)) { ctx.refresh(); focusOn(id); }
  ctx.toast(`${no} is ${on ? 'on' : 'off'} ${nm}.${extra ? ` ${extra}` : ''}${others.length ? ` It stays on ${others.join(', ')} too.` : ''}`, { undo: async () => {
    try {
      await DB.setBillIssue(b.id, issue.id, !on);
      const kept = await restore(b, s0, me);
      if (here(b)) ctx.refresh();
      ctx.toast(kept ? `Put back. ${no} keeps the talking points it copied; change them in public mode.` : 'Put back.');
    } catch { ctx.toast('We could not put that back.'); }
  } });
}

// ---------------------------------------------------------------------------------- R-431: Track a bill nobody tracks
// This page's own busy state, toast and Undo (R-431 CODE-4: no stand-in toast, no stand-in button). Track itself is staff7/do_place.js
// trackIt: DB.track, then the lead through setLeads, then do_place.js's private record "tracked from Search by me", which is what makes
// the Home step "Set position and issue" appear (R-398 gap E, step 4). That record has no setter to import (do_place.js is staff7's and
// stays untouched), so calling DB.track and setLeads here alone would lose the Home step. trackIt raises no toast when it works and finds
// no button of its own on this page (this one is #b8TrackGo); when it fails it says so in staff7's toast, which this page's own toast
// replaces at once. Undo is the data layer's own calls, in the order do_place.js's undo makes them: the lead back (undoLeads), then
// DB.untrack. (The record stays; it counts only for a bill that is tracked, that the person leads and that has no position and issue.)
let tracking = false;
async function trackNow(num, ctx, go) {
  if (tracking) return; tracking = true;
  const busy = on => { if (!go?.isConnected) return; go.disabled = on; if (on) go.setAttribute('aria-busy', 'true'); else go.removeAttribute('aria-busy'); };
  busy(true);
  const had = new Set((S.leadChanges || []).map(r => r.id));
  try { await trackIt(num); } catch (e) { console.error(e); }
  tracking = false;
  const b = (S.bills || []).find(x => billKey(x.bill_number) === num && x.tracked !== false);
  // it worked only if the bill is tracked and this person now leads it: trackIt untracks again when the lead is refused, and if that untrack
  // fails too the bill stays tracked with nobody leading it; staff7 then says it could not track it, and so does this page (never "You lead it")
  if (!b || !(S.assignments?.[b.id] || []).includes(ctx.me?.id)) { busy(false); ctx.toast('We could not track that bill. Try again.'); return; }
  // the lead record trackIt made, for Undo: the practice copy keeps each one in S.leadChanges; live the database keeps them, and Undo needs
  // only the bill and who led it before (nobody: nobody tracked it)
  const made = (S.leadChanges || []).filter(r => !had.has(r.id) && r.bill_id === b.id), recs = made.length ? made : [{ bill_id: b.id, from: [], group: null }];
  ui.tracked.set(b.id, Date.now());
  ctx.refresh(); focusOn('b8Tracked');
  ctx.toast(`HIPHI now tracks ${billNo(b)}. You lead it.`, { undo: () => untrackNow(b, recs, ctx) });
}
// Undo, for the toast's 10 seconds (staff7: one Undo on the page for 10 seconds). A refusal throws its words: the frame's toast says them.
async function untrackNow(b, recs, ctx) {
  const u = await undoLeads(recs); if (u?.refused) throw new Error('We could not undo that. Try again.');
  try { await DB.untrack(b.id); } catch { throw new Error('We could not undo that. Try again.'); }
  dropIdx();   // staff7 find.js: Search reads the team's bills again (do_place.js does the same)
  ui.tracked.delete(b.id);
  ctx.refresh();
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
    redraw(ctx);
  }, 120);
}
function redraw(ctx) {
  const a = document.activeElement, sel = a && a.id === 'b8Note' ? [a.selectionStart, a.selectionEnd] : null;
  ctx.refresh();
  const n = sel && $('b8Note'); if (n) { try { n.setSelectionRange(sel[0], sel[1]); } catch { /* the caret stays at the end */ } }
}
// Letters to borrow from can sit on bills and hearings the first load left out (an earlier session's): live data reads them once, quietly
// (the practice copy reads nothing; a failure changes and says nothing). A page drawn after it landed already has them, so it waits for none.
let earlier = null, earlierDone = false;
function loadEarlier(b, ctx) {
  if (earlierDone) return;
  earlier ??= DB.loadDraftHearings().catch(() => false).finally(() => { earlierDone = true; });
  earlier.then(got => { if (got && here(b)) redraw(ctx); });
}
