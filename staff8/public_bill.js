// staff8 · public mode, one bill (R-431), at #/public/bill/<bill number>: staff7's public.js (R-398 part 1b; the settled design, sections
// 3, 5 and 10) in staff8's look. The writer fills in the nickname, the summary, up to five talking points and, if wanted, the ask and its
// last day, with a picture of the public page beside them. The rules (who may change a bill's public words, the bar, a waiting change,
// taking down) are the data layer's, reached through staff7/public_data.js, and every word here is public_data.js's.
// Typed words are kept as this person's draft on every change, so nothing typed is lost. The main button shows its toast at once and
// sends only after 10 seconds, unless Undo is pressed (design 3.6); leaving the page does not cancel it.
import { S, isLiveBill, heldFor, waitingPosition, publicPositionPending, hstToday, savePractice } from '../staff6/data.js';
import { hearingAhead } from '../staff6/model.js';
import { testimonyDue } from '../staff7/bill_words.js';
import { billName as nameWords, billNo } from '../staff7/steps.js';
import { bar, needsWords, barMet, sendPublicWords, discardDraftWords, draftWords, saveDraftWords, takeBackChange, takeDownWords, takeDownAsk, WAIT_ON_BILL,
  NOT_TRACKED, NO_BILL, NOT_ON_SITE_YET, POSITION_NOT_ON_SITE, SAVE_LATER, SAVED_FOR_TEAM, DISCARD, DISCARD_TOAST,
  TAKE_WORDS_DOWN, TAKE_WORDS_DOWN_HELP, WORDS_DOWN_TOAST, TAKE_ASK_DOWN, ASK_DOWN_TOAST, SHOW_ASK_THROUGH, ASK_THROUGH_HELP, ASK_LABEL, ASK_FIELD, ASK_HELP,
  ASK_EXPIRED, ASK_HEARING_LATE, NICKNAME_LABEL, NICKNAME_HELP, NICK_SHORT, SUMMARY_LABEL, SUMMARY_HELP, POINTS_LABEL, POINTS_HELP, ADD_POINT, REMOVE_POINT,
  pointLabel, charsLeft, CHANGE_ON_BILL, TAKE_BACK_BUTTON, SEE_PREVIEW, FOLD_BUTTON, foldLead, pubPositionWords, barRefusal, MONITOR_LINE, BAR_LABEL,
  sentBackLine, TAKEN_BACK_HELP, publicPositionLine, dockLine, sendLabel, adminFirst, sentToast, WORDS_ON_SITE_TOAST, SENT_ON_SITE, NOTHING_TO_SEND,
  AFTER_APPROVE, WAITING_FOR_YOU, OPEN_IT, OPEN_CHANGE_LINE } from '../staff7/public_data.js';
import { esc, ic, btn, billName } from './parts.js';
import { TEN, $, normNo, findBill, firstOf, WORD_KEYS, billWords, changeHref, trackerBill, publicWords, keep, repaint, shell, empty, side, preview, goBtn, dock, growAll, onPage,
  hearWords, waitWords, nowWords } from './public_parts.js';   // the last three: staff7's lines in staff8's day words (R-431 review WALKL-2)

const MAX_POINTS = 5, LIMIT = { nickname: 40, public_summary: 280, public_action: 280, point: 200 };
const TEXT = ['nickname', 'public_summary', 'public_action', 'public_action_until'];
const HERE = /^#\/public\/bill\//;
const ymd = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' });   // the Honolulu day, YYYY-MM-DD, as the date field keeps it

// A words state with every key present: null and missing both mean empty. `over` is a draft or a waiting change; only its own keys count.
const words = (base, over) => {
  const o = { ...base };
  for (const k of WORD_KEYS) if (over && over[k] !== undefined) o[k] = over[k];
  for (const k of TEXT) o[k] = String(o[k] ?? '');
  o.talking_points = (Array.isArray(o.talking_points) ? o.talking_points : []).map(x => String(x?.text ?? x ?? ''));
  return o;
};
// The words as they would publish: trimmed, blank points left out. This is what is compared, counted for the bar and sent.
const cleanOf = f => ({ nickname: String(f.nickname ?? '').trim(), public_summary: String(f.public_summary ?? '').trim(), talking_points: f.talking_points.map(x => String(x ?? '').trim()).filter(Boolean),
  public_action: String(f.public_action ?? '').trim(), public_action_until: String(f.public_action_until ?? '').trim() });

let view = null, pending = null, ctx = null;   // view: the page as it is drawn (route id, bill, the form's fields, what it opened with); pending: the 10-second send

// The latest change of a bill's that an admin sent back: its words or its position (staff7 fix 2).
const waitingSentBack = id => (S.publicChanges || []).filter(x => (x.kind === 'bill' || x.kind === 'position') && x.target_id === id && x.status === 'sent_back').sort((a, b) => String(b.decided_at).localeCompare(String(a.decided_at)))[0] || null;
// The page's state for one bill, read fresh from the data: a waiting change by someone else makes the page read-only (design 10.2).
function openView(id, { unfolded = true, arrival = false } = {}) {
  const me = S.me, B0 = findBill(id);
  const v = { id, unfolded, arrival, bill: null, gone: !!B0, name: '', readOnly: false, other: '', mine: null, posMine: null, awaiting: null, sentBack: null, saved: null, fields: null };
  if (!B0 || B0.tracked === false || !me) return v;
  v.bill = B0; v.name = nameWords(B0);
  const w = heldFor('bill', B0.id), pw = waitingPosition(B0.id), base = words(publicWords(B0), null);
  // an admin's page for a change someone else sent says so, with its link; the admin decides it on that page (staff7 fix 7)
  if (me.is_admin && pw && pw.proposed_by !== me.id) v.awaiting = pw;
  if (w && w.proposed_by !== me.id) { v.readOnly = true; v.other = firstOf(w.proposed_by); v.awaiting = me.is_admin ? w : null; v.saved = words(base, w.fields); v.fields = v.saved; return v; }
  if (w) v.mine = w;
  if (pw && pw.proposed_by === me.id) v.posMine = pw;
  if (!w && !v.posMine) { const sb = waitingSentBack(B0.id); if (sb && sb.proposed_by === me.id) v.sentBack = sb; }
  v.saved = w ? words(base, w.fields) : base;
  const draft = draftWords(B0.id);
  v.fields = draft ? words(v.saved, draft) : words(v.saved, null);
  return v;
}
const reopen = () => { const old = view; view = openView(old.id, { unfolded: old.unfolded }); };
// Draw the page again from the view as it stands (after reopen(), or a change to the form's shape).
const paint = (focusId = 'pubH1', opts) => repaint(ctx, focusId, opts);

// What the page works out from the form: the words as they would publish, what changed since the page opened, and what the main button and its line say.
function state() {
  const v = view, B = v.bill, CF = cleanOf(v.fields), CS = cleanOf(v.saved), M = { ...B, ...CF }, live = isLiveBill(B);
  const changed = WORD_KEYS.filter(k => JSON.stringify(CF[k]) !== JSON.stringify(CS[k]));
  // the words that are there at all: what a send of words not yet public carries (all of them, changed or not)
  const filled = WORD_KEYS.filter(k => Array.isArray(CF[k]) ? CF[k].length > 0 : CF[k] !== '');
  const nickShort = CF.nickname.length > 0 && CF.nickname.length < 3;
  // the team's position the public does not see yet, and not already sent (staff7 fix 2); a position sent by this person is shown as waiting
  const posWait = waitingPosition(B.id), posPend = publicPositionPending(B) && !posWait, sentPos = !!posWait && posWait.proposed_by === S.me?.id;
  // Public words go once something changed; words not yet public go whenever the bar is met, changed or not, but not again while our words change waits (staff7 fix 5)
  const sendKeys = live || v.mine ? changed : filled;
  const keys = posPend ? [...sendKeys, 'position'] : sendKeys;
  const canSend = !v.readOnly && !pending && !nickShort && barMet(M) && (changed.length > 0 || (!live && !v.mine && filled.length > 0) || posPend);
  let line;
  if (v.readOnly) line = v.awaiting ? OPEN_CHANGE_LINE : WAIT_ON_BILL(v.other);
  else if (nickShort) line = NICK_SHORT;
  else line = dockLine({ me: S.me, b: M, changedKeys: keys, sent: !!v.mine || sentPos })
    || (live && !S.me?.is_admin ? SENT_ON_SITE : NOTHING_TO_SEND);   // the line is never blank
  const second = v.readOnly ? '' : !live ? SAVE_LATER : changed.length ? DISCARD : '';
  return { M, CF, CS, live, changed, nickShort, canSend, line, second };
}
// The preview's tag: "After you approve" for a change of someone else's, else "Not on the public site yet" when what it shows is not what the public sees (design 3.3).
function previewTag(s) {
  const v = view, B = v.bill, pub = cleanOf(words(publicWords(B), null));
  if (v.awaiting) return AFTER_APPROVE;
  const wordsDiffer = WORD_KEYS.some(k => JSON.stringify(s.CF[k]) !== JSON.stringify(pub[k])), posDiffer = isLiveBill(B) && (B.position ?? null) !== (B.public_position ?? null);
  // R-409 pick 10: on the site, words the same, only the position ahead: say so about the position alone
  if (isLiveBill(B) && !wordsDiffer && posDiffer) return POSITION_NOT_ON_SITE;
  return !isLiveBill(B) || wordsDiffer || posDiffer ? NOT_ON_SITE_YET : '';
}

// ---------------------------------------------------------------------------------- the page
export function billPage(id, rt, c) {
  ctx = c;
  if (!keep.on || !view || view.id !== id) {
    const again = view && view.id === id;   // the same bill drawn again (the toast's Undo, a resize): the fold stays as the person left it
    view = openView(id, { unfolded: again ? view.unfolded : rt.q.get('ask') !== '1', arrival: !again && rt.q.get('ask') === '1' });
  }
  const B = view.bill;
  if (!B) return { title: 'Public words', gone: true, html: empty({ ctx, h1: view.gone ? NOT_TRACKED : NO_BILL, links: [btn({ label: 'See all public words', kind: 'link', href: '#/public' })] }), tick() {} };
  return { title: `Public words · ${billWords(B)}`, name: `${billNo(B)}’s public words`, html: pageHTML(), bind, tick() {} };
}
function bind() { const root = $('pubRoot'); if (!root) return; root.addEventListener('input', onInput); root.addEventListener('click', onClick); refresh(); arrive(); }

function pageHTML() {
  const B = view.bill;
  return shell({ ctx, leave: trackerBill(B), cls: 'pub-bill',
    body: `<div class="pub-grid">${formHTML()}${side('')}</div>`, dock: '<div class="pub-dock-in" id="pubDockIn"></div>' });
}

const field = (inner, cls = '') => `<div class="pub-f${cls ? ' ' + cls : ''}">${inner}</div>`;
function formHTML() {
  const v = view, B = v.bill, F = v.fields, s = state(), M = s.M, ro = v.readOnly ? ' readonly' : '';
  const chg = k => s.changed.includes(k) ? ' pub-chg' : '';
  const h = hearingAhead(B), hd = h ? hearWords(h.scheduled_at, new Date(testimonyDue(h)).toISOString()) : '';
  const nick = field(`<label class="pub-lab" for="pNick">${esc(NICKNAME_LABEL)}</label><p class="pub-help" id="pNickH">${esc(NICKNAME_HELP)}</p>`
    + `<input id="pNick" class="pub-in${chg('nickname')}" type="text" maxlength="${LIMIT.nickname}" value="${esc(F.nickname)}" aria-describedby="pNickH cNick wNick"${ro}>`
    + `<p class="pub-warn" id="wNick" hidden></p><p class="pub-count" id="cNick" hidden></p>`);
  const sum = field(`<label class="pub-lab" for="pSum">${esc(SUMMARY_LABEL)}</label><p class="pub-help" id="pSumH">${esc(SUMMARY_HELP)}</p>`
    + `<textarea id="pSum" class="pub-in${chg('public_summary')}" rows="3" maxlength="${LIMIT.public_summary}" aria-describedby="pSumH cSum"${ro}>${esc(F.public_summary)}</textarea><p class="pub-count" id="cSum" hidden></p>`);
  const pointBoxes = F.talking_points.map((p, i) => `<div class="pub-pt"><label class="pub-lab pub-lab-s" for="pPt${i}">${esc(pointLabel(i + 1))}</label>`
    + `<textarea id="pPt${i}" class="pub-in${ptChg(i)}" data-pt="${i}" rows="2" maxlength="${LIMIT.point}" aria-describedby="cPt${i}"${ro}>${esc(p)}</textarea><p class="pub-count" id="cPt${i}" hidden></p>`
    + (v.readOnly ? '' : `<p class="pub-ptfoot">${btn({ label: REMOVE_POINT, kind: 'link', attrs: `data-rm="${i}" aria-label="${esc(REMOVE_POINT)} ${esc(pointLabel(i + 1).toLowerCase())}"` })}</p>`) + `</div>`).join('');
  const addBtn = !v.readOnly && F.talking_points.length < MAX_POINTS ? `<p class="pub-ptfoot">${btn({ label: ADD_POINT, kind: 'quiet', icon: 'plus', id: 'pubAddPt' })}</p>` : '';
  const ptsPart = needsWords(M) ? `<div class="pub-f" role="group" aria-labelledby="pubPtsLab"><p class="pub-lab" id="pubPtsLab">${esc(POINTS_LABEL)}</p><p class="pub-help" id="pubPtsH">${esc(POINTS_HELP)}</p>${pointBoxes}${addBtn}</div>` : '';
  const fields = `<div class="pub-fields" id="pubFields"${v.unfolded ? '' : ' hidden'}>${nick}${sum}${ptsPart}<div class="pub-f pub-bar" id="pubBarBox"></div></div>`;
  const fold = `<p class="pub-fold"${v.unfolded ? ' hidden' : ''}><span>${esc(foldLead(M))}</span> ${btn({ label: FOLD_BUTTON, kind: 'link', id: 'pubUnfold', attrs: 'aria-expanded="false" aria-controls="pubFields"' })}</p>`;
  const ask = `<section class="pub-box pub-ask" aria-labelledby="pubAskH"><h2 class="pub-h2" id="pubAskH">${esc(ASK_FIELD)}</h2>${hd ? `<p class="pub-hear">${ic('calendar')}<span>${esc(hd)}</span></p>` : ''}`
    + field(`<label class="pub-lab" for="pAsk">${esc(ASK_LABEL)}</label><p class="pub-help" id="pAskH">${esc(ASK_HELP)}</p>`
      + `<textarea id="pAsk" class="pub-in${chg('public_action')}" rows="2" maxlength="${LIMIT.public_action}" aria-describedby="pAskH cAsk"${ro}>${esc(F.public_action)}</textarea><p class="pub-count" id="cAsk" hidden></p>`)
    + field(`<label class="pub-lab" for="pUntil">${esc(SHOW_ASK_THROUGH)}</label><p class="pub-help" id="pUntilH">${esc(ASK_THROUGH_HELP)}</p>`
      + `<input id="pUntil" class="pub-in pub-date${chg('public_action_until')}" type="date" value="${esc(F.public_action_until)}" aria-describedby="pUntilH wUntil"${ro}><p class="pub-warn" id="wUntil" hidden></p>`)
    + (s.live && B.public_action && !v.readOnly ? `<p class="pub-acts">${btn({ label: TAKE_ASK_DOWN, kind: 'quiet', id: 'pubAskDown' })}</p>` : '') + `</section>`;
  const down = s.live && !v.readOnly ? `<section class="pub-box pub-down" aria-label="${esc(TAKE_WORDS_DOWN)}"><p class="pub-acts">${btn({ label: TAKE_WORDS_DOWN, kind: 'quiet', id: 'pubDown' })}</p><p class="pub-help">${esc(TAKE_WORDS_DOWN_HELP)}</p></section>` : '';
  const st = [`<p class="pub-st1">${ic(s.live ? 'globe' : 'eye')}<span>${esc(nowWords(B))}</span></p>`];
  if (v.awaiting) st.push(`<p class="pub-st2"><span>${esc(WAITING_FOR_YOU)}</span>${btn({ label: OPEN_IT, kind: 'quiet', href: changeHref(v.awaiting.id), id: 'pubOpenChange' })}</p>`);
  else if (v.readOnly) st.push(`<p class="pub-st2"><span>${esc(WAIT_ON_BILL(v.other))}</span></p>`);
  else {
    if (v.mine) st.push(`<p class="pub-st2"><span>${esc(waitWords(v.mine))}</span>${btn({ label: TAKE_BACK_BUTTON, kind: 'quiet', id: 'pubTake' })}</p>`);
    if (v.posMine) st.push(`<p class="pub-st2"><span>${esc(waitWords(v.posMine))}</span></p>`);
    if (v.sentBack) st.push(`<p class="pub-st2 pub-back">${ic('undo-2')}<span>${esc(sentBackLine(v.sentBack))}</span></p>`);
  }
  const status = `<div class="pub-status" role="status" id="pubStatus">${st.join('')}</div>`;
  const pos = `<p class="pub-pos"><span>${esc(publicPositionLine(B))}</span> <a href="${esc(trackerBill(B))}" id="pubPosLink">${esc(CHANGE_ON_BILL)}</a></p>`;
  const wordsBox = `<section class="pub-box" aria-labelledby="pubWordsH"><h2 class="pub-h2" id="pubWordsH">HIPHI’s words</h2>${fold}${fields}</section>`;
  return `<section class="pub-form"><p class="kick">A bill’s public words</p><h1 class="page-h" id="pubH1" tabindex="-1">${billName(B)}</h1>${pos}${status}${wordsBox}${ask}${down}</section>`;
}
const ptChg = i => { const v = view; return String(v.fields.talking_points[i] ?? '').trim() !== String(v.saved.talking_points[i] ?? '').trim() ? ' pub-chg' : ''; };

// The three things a side bill needs, as a tick list, or the Monitor line (design 5). A screen reader hears each by its own words, then
// whether it is there ("A nickname, done"), as the letter's stepper says its stages (R-431 re-score P7); the tick alone is drawn.
function barInner(M) {
  if (!needsWords(M)) return `<p class="pub-help">${esc(MONITOR_LINE)}</p>`;
  return `<p class="pub-lab" id="pubBarLab">${esc(BAR_LABEL)}</p><ul class="pub-ticks" aria-labelledby="pubBarLab">`
    + bar(M).list.map(x => `<li class="${x.done ? 'is-done' : 'is-todo'}"><span class="pub-tick" aria-hidden="true">${ic(x.done ? 'check' : 'circle')}</span><span>${esc(x.label)}</span><span class="vh">${x.done ? ', done' : ', not yet'}</span></li>`).join('') + `</ul>`;
}
// The preview: a picture of the public page, from the words as they are written now (design 3.3).
const previewInner = (M, tag) => preview({ kicker: billNo(view.bill), tag, title: M.nickname || nameWords(view.bill), pos: pubPositionWords(M.position), sum: M.public_summary,
  askLabel: ASK_LABEL, ask: M.public_action, listHead: M.talking_points.filter(Boolean).length ? POINTS_LABEL : '', list: M.talking_points.filter(Boolean) });
// The docked row: the line that says what the press does, the main button (off until something changed and the bar is met) and the second button.
// Off, its reason also shows under the buttons on a phone (R-431 review F10); not while a press counts down, when the toast says what is happening.
function dockInner(s) {
  const second = s.second ? btn({ label: s.second, kind: 'quiet', id: 'pubSecond' }) : '';
  return dock('pubLine', s.line, `${goBtn(sendLabel(S.me), 'pubGo', !s.canSend, 'pubLine')}${second}${btn({ label: SEE_PREVIEW, kind: 'link', id: 'pubSeePrev' })}`, !s.canSend && !pending);
}

// Redraws the parts that change as the person types: the marks, the counts, the warnings, the bar, the preview and the dock. The fields keep focus.
function refresh() {
  if (!$('pubRoot') || !view?.bill) return;
  const s = state(), v = view, on = (id, c) => { const el = $(id); if (el) el.classList.toggle('pub-chg', c); };
  on('pNick', s.changed.includes('nickname')); on('pSum', s.changed.includes('public_summary')); on('pAsk', s.changed.includes('public_action')); on('pUntil', s.changed.includes('public_action_until'));
  v.fields.talking_points.forEach((p, i) => on(`pPt${i}`, ptChg(i) !== ''));
  count('cNick', v.fields.nickname.length, LIMIT.nickname); count('cSum', v.fields.public_summary.length, LIMIT.public_summary); count('cAsk', v.fields.public_action.length, LIMIT.public_action);
  v.fields.talking_points.forEach((p, i) => count(`cPt${i}`, p.length, LIMIT.point));
  warn('wNick', s.nickShort ? NICK_SHORT : ''); warn('wUntil', untilWarn());
  const nick = $('pNick'); if (nick) nick.setAttribute('aria-invalid', s.nickShort ? 'true' : 'false');
  const box = $('pubBarBox'); if (box) box.innerHTML = barInner(s.M);
  const card = $('pubCard'); if (card) card.innerHTML = previewInner(s.M, previewTag(s));
  const dk = $('pubDockIn');
  if (dk) { const had = document.activeElement?.id, inDock = dk.contains(document.activeElement); dk.innerHTML = dockInner(s); if (inDock && had) $(had)?.focus({ preventScroll: true }); }
  growAll();
}
// A count shows only near its limit: the last fifth of it (P-4).
function count(id, n, max) { const el = $(id); if (!el) return; const left = max - n, show = left <= Math.ceil(max * 0.2); el.hidden = !show; el.textContent = show ? charsLeft(left) : ''; }
function warn(id, msg) { const el = $(id); if (!el) return; el.textContent = msg; el.hidden = !msg; }
function untilWarn() {
  const u = view.fields.public_action_until, h = view.bill ? hearingAhead(view.bill) : null;
  if (u && u < hstToday()) return ASK_EXPIRED;
  return u && h && ymd(h.scheduled_at) > u ? ASK_HEARING_LATE : '';
}
// Arriving from the ask step (?ask=1): the ask is where the person lands, the rest folded above it (design 5).
function arrive() {
  const a = $('pAsk');
  if (view.arrival && a && !view.unfolded) { view.arrival = false; requestAnimationFrame(() => { a.scrollIntoView({ block: 'center' }); a.focus({ preventScroll: true }); }); }
}

// ---------------------------------------------------------------------------------- typing (every change is kept as the draft)
function keepDraft() { if (view.bill && !view.readOnly) saveDraftWords(view.bill.id, cleanOf(view.fields)); }
function onInput(e) {
  const t = e.target, F = view?.fields; if (!F || !view.bill || view.readOnly) return;
  if (t.id === 'pNick') F.nickname = t.value;
  else if (t.id === 'pSum') F.public_summary = t.value;
  else if (t.id === 'pAsk') {
    const was = F.public_action.trim(); F.public_action = t.value;
    const h = hearingAhead(view.bill);   // the first typed ask fills the date with the hearing's day; after that the date is the person's
    if (!was && t.value.trim() && !F.public_action_until && h) { F.public_action_until = ymd(h.scheduled_at); const u = $('pUntil'); if (u) u.value = F.public_action_until; }
  }
  else if (t.id === 'pUntil') F.public_action_until = t.value;
  else if (t.dataset.pt !== undefined) F.talking_points[+t.dataset.pt] = t.value;
  else return;
  keepDraft(); refresh();
}

// ---------------------------------------------------------------------------------- the buttons
function onClick(e) {
  const b = e.target.closest('button'); if (!b || !view?.bill) return;
  if (b.dataset.rm !== undefined) return removePoint(+b.dataset.rm);
  const act = { pubGo: press, pubSecond: second, pubTake: takeBack, pubDown: takeDown, pubAskDown: takeAskDown, pubUnfold: unfold, pubAddPt: addPoint, pubSeePrev: seePreview }[b.id];
  if (act) act();
}
// The main button: the toast comes at once; the words go only after 10 seconds, unless Undo cancels them (design 3.6).
function press() {
  const s = state(); if (!s.canSend) return;
  const bid = view.bill.id, fields = cleanOf(view.fields);
  saveDraftWords(bid, fields);   // kept while the 10 seconds run
  const t = setTimeout(() => finish(bid, fields), TEN);
  pending = { bid, fields, t };
  ctx.toast(S.me?.is_admin ? WORDS_ON_SITE_TOAST : sentToast(adminFirst() || 'an admin'), { undo: () => { clearTimeout(t); if (pending && pending.t === t) pending = null; }, ms: TEN });
  paint('pubGo');
}
// Sends the words now: refused in plain words, or the draft is discarded and the page drawn from the bill again.
async function finish(bid, fields) {
  if (pending && pending.bid === bid) pending = null;
  const B = S.bills.find(x => x.id === bid);
  let r;
  try { r = await sendPublicWords(bid, fields); } catch (e) { r = { refused: (e && e.message) || 'It did not go.' }; }
  if (r.refused) ctx.toast(r.refused === 'bar' ? barRefusal({ ...B, ...fields }) : r.refused, { ms: 6000 });
  else discardDraftWords(bid);
  if (view?.bill?.id === bid && $('pubRoot') && onPage(HERE)) { reopen(); paint('pubGo'); }
}
function second() { const s = state(); if (s.second === DISCARD) return discard(); if (s.second === SAVE_LATER) return saveLater(); }
function saveLater() { saveDraftWords(view.bill.id, cleanOf(view.fields)); ctx.toast(SAVED_FOR_TEAM, { ms: 6000 }); refresh(); }
// The toast draws its own Undo button, so the word is not said twice ("… Undo" in staff7's lines).
const noUndo = s => String(s).replace(/\s*Undo$/, '');
// Discard changes: the form goes back to what it opened with; Undo puts the draft back (the frame draws the page again after an Undo).
function discard() {
  const bid = view.bill.id, undo = discardDraftWords(bid);
  ctx.toast(noUndo(DISCARD_TOAST), { undo: () => { undo(); }, ms: TEN });
  reopen(); paint('pubH1');
}
async function takeBack() {
  const w = view.mine; if (!w) return;
  let r;
  try { r = await takeBackChange(w.id); } catch (e) { r = { refused: (e && e.message) || 'It did not go.' }; }
  if (r.refused) { ctx.toast(r.refused, { ms: 6000 }); return paint('pubTake'); }
  saveDraftWords(view.bill.id, cleanOf(words(publicWords(view.bill), w.fields)));   // the words it held are kept here
  ctx.toast(TAKEN_BACK_HELP, { ms: 6000 });
  reopen(); paint('pubH1');
}
function takeDown() {
  const bid = view.bill.id, prev = cleanOf(view.fields);
  saveDraftWords(bid, prev);
  const undo = takeDownWords(bid);
  ctx.toast(noUndo(WORDS_DOWN_TOAST), { undo: () => { undo(); }, ms: TEN });
  reopen(); paint('pubH1');
}
function takeAskDown() {
  const bid = view.bill.id, prev = cleanOf(view.fields), undo = takeDownAsk(bid);
  view.fields.public_action = ''; view.fields.public_action_until = ''; saveDraftWords(bid, cleanOf(view.fields));
  ctx.toast(noUndo(ASK_DOWN_TOAST), { undo: () => { undo(); saveDraftWords(bid, prev); }, ms: TEN });
  reopen(); paint('pubH1');
}
function unfold() { view.unfolded = true; paint('pNick', { scroll: true }); }
function addPoint() { const F = view.fields; if (F.talking_points.length >= MAX_POINTS) return; F.talking_points.push(''); paint(`pPt${F.talking_points.length - 1}`, { scroll: true }); }
function removePoint(i) { view.fields.talking_points.splice(i, 1); keepDraft(); paint(i > 0 ? `pPt${i - 1}` : 'pubAddPt', { scroll: true }); }
function seePreview() { const c = $('pubCard'); if (c) { c.scrollIntoView({ block: 'start' }); c.focus({ preventScroll: true }); } }

// A press still counting down when the page is left is sent now, so leaving never cancels it (design 3.6).
addEventListener('pagehide', () => { if (!pending) return; const p = pending; clearTimeout(p.t); pending = null; finish(p.bid, p.fields); savePractice(); });
