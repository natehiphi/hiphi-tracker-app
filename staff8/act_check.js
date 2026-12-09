// staff8/act_check.js · owner: the Other steps builder (R-430 spec section 7). Check your testimony (staff7/do_check.js: the position changed
// after the letter was approved) and Set position and issue (staff7/do_place.js: a bill someone tracked from Search and leads), in staff8's look.
import { S, DB, DEMO, POSITIONS, publicPositionPending, isLiveBill } from '../staff6/data.js';
import { billRoute, titleCaseTitle } from '../staff6/model.js';
import { hearingLine, billNo, dayTime, stepsFor, left } from '../staff7/steps.js';
import { holdFor, bindCheck, noteChange, dropChange } from '../staff7/do_check.js';
import { rankIssues } from '../staff7/bill_issues.js';
import { matchWords, norm } from '../staff7/find.js';
import { plain, eCig } from '../staff7/leg_data.js';
import { positionSavedNote } from '../staff7/public_data.js';
import { esc, btn, ic, posPill, posWords, backBar, box, person, leftExact, toneOf } from './parts.js';
import { approvedLines } from './letter_stages.js';   // who approved it and when, in the letter page's own words (R-431 F4)
import { enc, head, dayBox, body, errLine, catch7, goFresh, fresh, sbox } from './act_parts.js';

// ---------------------------------------------------------------------------------- Check your testimony
// the two sides a letter can argue (staff7/do_check.js SIDE); a position with no side (Comments, Monitor, none) is its own
const SIDE = { strongly_support: 'support', support: 'support', support_amend: 'support', strongly_oppose: 'oppose', oppose: 'oppose' };
const side = p => SIDE[p] || (p ? `other:${p}` : 'none');
const writtenTo = p => side(p) === 'support' ? 'to support the bill' : side(p) === 'oppose' ? 'to oppose the bill' : `for the position ${posWords(p)}`;
const nowSays = p => side(p) === 'oppose' ? 'HIPHI now opposes the bill' : side(p) === 'support' ? 'HIPHI now supports the bill' : `HIPHI’s position is now ${posWords(p)}`;

export function checkPage(s, ctx) {
  const hd = holdFor(s.bill, s.draft) || s.hold; if (!hd) return null;
  const d = s.draft, was = hd.waiting ? 'Sent for approval' : 'Approved';
  const H = { kicker: s.verb, title: s.name, no: s.no, sub: `${posPill(s.bill)}<span>${esc(plain(hearingLine(s.hearing)))}</span>${btn({ label: 'Open the bill', kind: 'link', href: billRoute(s.bill) })}` };
  // the team's word is Today; the Capitol's deadline under it, with the time left once it is within hours. Its time is that deadline, the
  // one Home's row and the bill page count down to (parts.js stepAt), and its colour is theirs: toneOf, coral within 4 hours (R-431 F2)
  const dueMs = s.due ? new Date(s.due).getTime() : null, now = Date.now(), soon = dueMs != null && dueMs > now && dueMs - now < 12 * 36e5;
  const due = dayBox({ head: 'Check it', big: 'Today', sub: soon ? `${leftExact(dueMs)} left` : '', tone: dueMs == null ? 'calm' : toneOf(s),   // the rule's tone: coral within hours, amber once late
    small: dueMs != null ? `The Capitol’s deadline ${dueMs <= now ? 'was' : 'is'} ${dayTime(s.due)}` : '' });
  const lede = `<p class="lede">${esc(`${was} when HIPHI’s position was ${posWords(hd.from)}. It is now ${posWords(hd.to)}.`)}</p>`
    + `<p class="act-why">${esc(hd.cross ? `It was written ${writtenTo(hd.from)}. ${nowSays(hd.to)}, so it cannot be filed as written.` : 'The letter still argues for the same side. Read it, then keep it or change it.')}</p>`;
  const letter = sbox('The letter', `<p class="act-doc">${ic('file-text')}<span><b>${esc(s.name)}</b><small>${esc(approvedLines(d, ctx.me).join(' ') || (hd.waiting ? 'It waits for approval.' : ''))}</small></span>${btn({ label: 'Open the letter', kind: 'quiet', id: 'ckDoc', icon: 'external-link' })}</p>`);
  const main = `${letter}<div class="act-foot" id="ckFoot">${btn({ label: 'Change the letter', kind: 'filled', id: 'ckChange' })}${hd.cross ? '' : btn({ label: 'Keep it as written', kind: 'quiet', id: 'ckKeep' })}`
    + `<p class="act-note">Changing it sends it back to writing, then to approval again.${hd.cross ? '' : ' Keeping it lets it be filed as it is.'}</p></div>${errLine()}`;
  const html = `<div class="wrap act">${backBar(ctx)}${head({ ...H, due })}${body({ lede, main })}</div>`;
  return { title: `${s.verb} · ${s.no}`, name: 'the check', html, bind(root) {
    const err = root.querySelector('#actErr');
    root.querySelector('#ckDoc')?.addEventListener('click', () => ctx.toast(DEMO ? 'In the practice copy the letter does not open.' : 'The letter opens in Google Docs.'));
    root.querySelector('#ckChange')?.addEventListener('click', async ev => {
      const b = ev.currentTarget; err.hidden = true; b.disabled = true;
      try { const back = await sendBack(s, hd), tid = `t-${String(s.bill.bill_number).replace(/\s/g, '')}-${s.hearing.id}`;
        const st = ctx.me ? stepsFor(ctx.me).find(x => x.id === tid) : null;   // its writing step, when it is mine; else the letter's own page
        goFresh(ctx, st ? `#/do/${enc(tid)}` : `#/letter/${enc(s.bill.id)}/${enc(s.hearing.id)}`);
        ctx.toast(`Sent back to writing.${st ? ` It is on your list as ${st.verb}.` : ''}`, { undo: () => { back(); ctx.go(`#/do/${enc(s.id)}`, { replace: true }); ctx.toast('Put back. Check your testimony is on your list again.'); } });
      } catch (e) { b.disabled = false; err.textContent = (e && e.message) || 'It did not go. Try again.'; err.hidden = false; }
    });
    root.querySelector('#ckKeep')?.addEventListener('click', () => keepIt(s, ctx));
  } };
}
// "Change the letter": back to writing, quietly (no one is asked to review it until it is sent again). The same change as staff7's own
// (do_check.js sendBack, which it does not export): a waiting letter is withdrawn by the data layer; an approved one has no database
// action that takes it back, so on the practice copy it is put back to writing here. Returns the Undo.
async function sendBack(s, hd) {
  const d = (S.drafts?.[s.bill.id] || []).find(x => x.id === s.draft.id); if (!d) throw new Error('The letter could not be found.');
  const was = { ...d }, note = `The position changed to ${posWords(hd.to)} after this was approved. Change the testimony to match it, then send it for approval again.`;
  if (d.status === 'approved') {
    if (!DEMO) throw new Error('An approved letter cannot be sent back from here yet. Ask an admin to undo its approval.');
    Object.assign(d, { status: 'draft', review_note: note, approved_by: null, approved_at: null, second_approved_by: null, second_approved_at: null, first_for_bill: null });
  } else { await DB.transition(s.bill.id, d.id, 'withdraw'); if (DEMO) d.review_note = note; }
  return () => Object.assign(d, was);
}
// "Keep it as written" is kept in staff7/do_check.js's own record, which has no setter to import: its button handler is the one way to
// write it. A stand-in #keepBtn takes that handler; the handler sends the page Home (as staff7 does) and says it in staff7's toast, which
// catch7 hands to staff8's, with staff7's own Undo.
function keepIt(s, ctx) {
  const c = catch7(), b = document.createElement('button'); b.type = 'button'; b.id = 'keepBtn'; c.box.append(b);
  try { bindCheck(s, { rerender: () => ctx.refresh() }); b.click(); }   // this page has no #chgBtn, #openDoc or #pdfBtn for it to find
  catch (e) { c.done(); ctx.toast('It could not be kept. Try again.'); console.error(e); return; }
  addEventListener('hashchange', () => { const t = c.done(); fresh(ctx); ctx.toast('Kept as written. It can be filed now.', { undo: t.undo ? () => { t.undo(); ctx.toast('Put back. Check your testimony is on your list again.'); } : null }); }, { once: true });
}

// ---------------------------------------------------------------------------------- Set position and issue (#/do/pl-<number>)
// It stays drawn once both are set (staff7: the page never turns into "done" under the person's hands); Done goes back.
const bare = n => String(n || '').replace(/\s/g, '').toUpperCase();
const billOf = id => { const k = String(id).replace(/^pl-/, ''); return (S.bills || []).find(b => bare(b.bill_number) === k) || null; };
const nameOf = b => eCig(b.nickname || titleCaseTitle(b.title || '') || billNo(b)).replace(/\.$/, '');
// strongest support first, then the two that take no side, then oppose (staff7's order on this page), in the data layer's words
const ORDER = ['strongly_support', 'support', 'support_amend', 'monitor', 'neutral', 'oppose', 'strongly_oppose'].filter(k => POSITIONS.some(p => p[0] === k));
const LIMIT = 8;
const q = { id: null, q: '' };   // the words typed, kept through a redraw
const live = () => (S.issues || []).filter(i => !i.archived_at);
const issuesOf = b => (S.billIssues || []).filter(x => x.bill_id === b.id).map(x => x.issue_id);
function listOf(b) {
  const picked = new Set(issuesOf(b)), ws = matchWords(q.q);
  let all = live(); if (q.q.trim()) all = ws.length ? all.filter(i => { const h = ' ' + norm(eCig(i.name)); return ws.every(alts => alts.some(a => h.includes(' ' + a))); }) : [];
  all = rankIssues(b, all, picked);   // picked, then related to the bill, then the person's own, then A to Z (staff7's one helper)
  return { shown: all.slice(0, LIMIT), total: all.length, picked };
}
function chips(b) {
  const { shown, total, picked } = listOf(b), searching = !!q.q.trim();
  return (shown.length ? `<ul class="act-chips" aria-label="Issues">${shown.map(i => `<li><button type="button" class="act-chip" id="plIss-${esc(i.id)}" data-issue="${esc(i.id)}" aria-pressed="${picked.has(i.id)}">${picked.has(i.id) ? ic('check') : ic('plus')}<span>${esc(eCig(i.name))}</span></button></li>`).join('')}</ul>`
    : '<p class="act-quiet">No issue matches that. Try other words.</p>')
    + (total > LIMIT ? `<p class="act-hint">Showing ${LIMIT} of ${total} ${searching ? 'issues that match' : 'issues'}. Search to find ${searching ? 'it' : 'another'}.</p>` : '');
}
export function placePage(id, s, ctx) {
  const b = billOf(id); if (!b || b.tracked === false) return null;
  if (q.id !== b.id) Object.assign(q, { id: b.id, q: '' });
  const set = !!b.position && issuesOf(b).length > 0, leads = (S.assignments?.[b.id] || []).includes(S.me?.id);
  const H = { kicker: 'Set position and issue', title: nameOf(b), no: billNo(b), sub: `${posPill(b)}${leads ? `<span>${person(S.me, { small: true })} leads it</span>` : ''}${btn({ label: 'Open the bill', kind: 'link', href: billRoute(b) })}` };
  const lede = `<p class="lede">${esc(set ? 'Its position and issue are set, so it is on the team’s lists now. You can still change them here.' : 'Two picks put it on the team’s lists. Each one saves at once.')}</p>`
    + `<p class="act-why">${esc('Not sure? Pick Monitor. An admin can change it later.')}</p>`;
  const pos = `<fieldset class="act-set"><legend class="act-sh">Position</legend><div class="act-opts act-grid" id="plPos">${ORDER.map(k => `<label class="act-opt act-radio"><input type="radio" name="plPos" id="plPos-${k}" value="${k}"${b.position === k ? ' checked' : ''}><span class="act-ot"><b>${esc(posWords(k))}</b></span></label>`).join('')}</div></fieldset>`;
  const iss = `<section class="act-set" aria-labelledby="plIssH"><h2 class="act-sh" id="plIssH">Issue</h2><p class="act-field"><label class="act-lab" for="plFind">Find an issue</label><input type="search" id="plFind" autocomplete="off" spellcheck="false" placeholder="Search the issues by name or words" value="${esc(q.q)}"></p><div id="plChips">${chips(b)}</div></section>`;
  const main = `${pos}${iss}<div class="act-foot">${btn({ label: 'Done', kind: 'filled', id: 'plDone', icon: 'check' })}<p class="act-note">${esc(set ? 'Both are saved. Done goes back to where you were.' : 'Each pick is saved already. Done goes back to where you were.')}</p></div>`;
  const html = `<div class="wrap act">${backBar(ctx)}${head(H)}${body({ lede, main })}</div>`;
  return { title: `Set position and issue · ${billNo(b)}`, name: 'position and issue', html, bind(root) {
    root.querySelector('#plPos')?.addEventListener('change', ev => { if (ev.target.name === 'plPos') savePosition(b, ev.target.value, ctx); });
    root.querySelector('#plFind')?.addEventListener('input', ev => { q.q = ev.target.value; root.querySelector('#plChips').innerHTML = chips(b); });
    root.querySelector('#plDone')?.addEventListener('click', () => ctx.back());   // every pick is saved already: Done only goes back
    root.querySelector('#plChips')?.addEventListener('click', ev => { const c = ev.target.closest('[data-issue]'); if (c && !c.disabled) toggleIssue(b, c, ctx); });
  } };
}
// a position, saved at once (the data layer's updateBill, and staff7's record of the change, so a letter already approved is checked)
async function savePosition(b, v, ctx) {
  const prev = b.position || null; let held = [];
  try { held = (await DB.updateBill(b.id, { position: v })) || []; } catch { ctx.toast('We could not save that. Try again.'); ctx.refresh(); return; }
  if (held.includes('position')) { ctx.toast('Saved. The position waits for an admin’s yes.'); ctx.refresh(); return; }
  noteChange(b, prev, v);
  const pub = isLiveBill(b) && publicPositionPending(b);
  ctx.refresh();
  ctx.toast(pub ? positionSavedNote(posWords(b.public_position || ''), !!S.me?.is_admin) : `Position: ${posWords(v)}.`, { undo: async () => {
    await DB.updateBill(b.id, { position: prev }); dropChange(b); ctx.toast('Put back.');
  } });
}
// an issue, on or off (the data layer's setBillIssue). Putting a bill on an issue gives a bill with no talking points the issue's (the
// database does it, and data.js mirrors it); Undo puts the bill's own back, as staff7's issue_edit.js restore does for a bill not yet public.
async function toggleIssue(b, chip, ctx) {
  const issue = (S.issues || []).find(i => String(i.id) === chip.dataset.issue); if (!issue) return;
  const on = chip.getAttribute('aria-pressed') !== 'true', tp = b.talking_points ?? null, at = b.talking_points_edited_at ?? null, nm = eCig(issue.name), no = billNo(b);
  chip.disabled = true;
  try { await DB.setBillIssue(b.id, issue.id, on); } catch { chip.disabled = false; ctx.toast(on ? 'We could not put it on that issue. Try again.' : 'We could not take it off that issue. Try again.'); return; }
  const copied = on && JSON.stringify(b.talking_points ?? null) !== JSON.stringify(tp);
  ctx.refresh();
  ctx.toast(`${no} is ${on ? 'on' : 'off'} ${nm}.${copied ? ' It uses the issue’s talking points.' : ''}`, { undo: async () => {
    await DB.setBillIssue(b.id, issue.id, !on);
    if (copied && !isLiveBill(b)) await DB.updateBill(b.id, { talking_points: tp, talking_points_edited_at: at });
    ctx.toast('Put back.');
  } });
}
