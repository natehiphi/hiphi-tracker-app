// staff8 · public mode, one waiting public change (R-431), at #/public/change/<id>: staff7's public_change.js (R-398 part 2, design
// section 8) in staff8's look. It shows one waiting change: a bill's words, its position, or both on one page (each part says whose it
// is). #/public/change/position-<bill number> shows an admin's own unpublished position (publishPosition).
// Approve, Send back and Publish toast at once and move on to the next waiting change (or Home); the decision itself runs 10 seconds
// later, unless Undo returns to the change (design 3.6). Before the toast, the page checks that what it was opened on is still what the
// public site shows (design 10.3): if not, it is drawn again and says so. The rules (who decides, the bar, a stale approve, a decided
// change) are the data layer's; the words are staff7/public_data.js's.
import { S, DB, advocate, isLiveBill, heldFor, waitingPosition, waitingChanges, pubPoints, hstToday, savePractice, positionIsMine } from '../staff6/data.js';
import { hearingAhead } from '../staff6/model.js';
import { testimonyDue, dateY } from '../staff7/bill_words.js';
import { billName as nameWords, billNo } from '../staff7/steps.js';
import { decidePublicChangeV7, publicStateOf, publishPosition, barMet, AFTER_APPROVE, AFTER_PUBLISH, HEAD_APPROVE, HEAD_PUBLISH, APPROVE_BUTTON, SEND_BACK_BUTTON,
  PUBLISH_BUTTON, SEND_BACK_NOTE_LABEL, SEND_BACK_NOTE_HELP, sendBackHears, ON_SITE_AFTER_APPROVE, PUBLISH_IN_10, SEND_BACK_IN_10, CANCEL, APPROVED_TOAST, SENT_BACK_TOAST,
  WORDS_ON_SITE_TOAST, barRefusal, pubPositionWords, ASK_LABEL, POINTS_LABEL, POINTS_NOW, POSITION_LABEL, CHANGE_NOW_HEAD, changeHead, partName, LEG_TITLE_ONLY,
  NOTHING_THERE, TAKEN_OUT, NO_LAST_DAY, NO_WORD_CHANGE, positionCheck, teamAlreadySees, posWord, CHANGE_NAMES,
  ASK_EXPIRED_CHANGE, CHANGED_HELP, ONLY_ADMIN, BILL_WORDS_LINK, BACK_PUBLIC, GONE_CHANGE, DECIDED_BY, CHANGED_SINCE, NOT_TRACKED, TAKEN_BACK_HELP, pointLabel,
  YES_WORD, NO_WORD, YOU_CHANGED_POS, NOW_LEGISLATURE, isFirstWords } from '../staff7/public_data.js';
import { esc, ic, btn, avatar, billName } from './parts.js';
import { TEN, $, txt, normNo, findBill, firstOf, same, WORD_KEYS, billWords, billHref, changeHref, trackerBill, publicWords, keep, repaint, shell, empty, side, preview, goBtn, dock, grow, growAll,
  hearWords, waitWords, sentThisWords, changedOursWords, ownSavedWords, itemName, topicLabel, fieldLabel } from './public_parts.js';   // staff7's lines in staff8's day words (R-431 review WALKL-2)

const POS = 'position-';
let cur = null, ctx = null;      // the page as drawn: { id, model, noteOpen, note, status }
let keptNote = null;              // a note typed before Undo, put back when the change is opened again
const pendings = new Map();       // a decision waiting out its 10 seconds, by its first change id

const EMPTY = { nickname: '', public_summary: '', talking_points: [], public_action: '', public_action_until: '' };
// A change's words, trimmed, blank points left out: what is compared and counted.
const fieldsOf = pc => { const f = pc.fields || {}; return { nickname: txt(f.nickname), public_summary: txt(f.public_summary), talking_points: (Array.isArray(f.talking_points) ? f.talking_points : []).map(x => txt(x?.text ?? x)).filter(Boolean),
  public_action: txt(f.public_action), public_action_until: txt(f.public_action_until) }; };

// ---------------------------------------------------------------------------------- what the page is about
// The page's model: the bill (or the item, an issue or a list), its parts (words, position; each with its change, or null for an admin's own position), who may
// decide, and the public state it was opened on (seen). Read from the data every time the page is opened.
function build(id) {
  const me = S.me, m = { id, admin: !!me?.is_admin, bill: null, item: null, parts: [], gone: '', state: '', by: '', own: false, seen: null };
  if (!me) { m.gone = GONE_CHANGE; return m; }
  let pc = null;
  if (!id.startsWith(POS)) {
    pc = (S.publicChanges || []).find(x => x.id === id) || null;
    if (!pc) { m.gone = GONE_CHANGE; return m; }
    if (pc.kind === 'issue' || pc.kind === 'list') return buildItem(m, pc);
  }
  const bill = pc ? S.bills.find(x => x.id === pc.target_id) : findBill(id.slice(POS.length));
  if (!bill) { m.gone = GONE_CHANGE; return m; }
  m.bill = bill;
  if (bill.tracked === false) { m.gone = NOT_TRACKED; return m; }
  if (pc && pc.status !== 'waiting') {   // decided by someone else (or taken back by its writer): calm, never an error (design 10.8)
    m.state = pc.status === 'withdrawn' && pc.proposed_by === me.id ? 'taken' : 'decided';
    m.by = firstOf(pc.decided_by);
    return m;
  }
  const words = heldFor('bill', bill.id), pos = waitingPosition(bill.id);
  if (words) m.parts.push({ kind: 'words', pc: words });
  if (pos) m.parts.push({ kind: 'position', pc: pos });
  else if (positionIsMine(bill, me)) m.parts.push({ kind: 'position', pc: null });   // an admin's own unpublished position (not a teammate's)
  if (!m.parts.length) { m.gone = GONE_CHANGE; return m; }
  m.own = m.parts.every(p => !p.pc || p.pc.proposed_by === me.id);
  m.seen = publicStateOf(bill.id);
  return m;
}
function buildItem(m, pc) {
  const me = S.me, row = pc.kind === 'issue' ? (S.issues || []).find(x => x.id === pc.target_id) : (S.lists || []).find(x => x.id === pc.target_id);
  if (!row) { m.gone = GONE_CHANGE; return m; }
  m.item = { name: itemName(row), row };
  if (pc.status !== 'waiting') { m.state = pc.status === 'withdrawn' && pc.proposed_by === me.id ? 'taken' : 'decided'; m.by = firstOf(pc.decided_by); return m; }
  m.parts = [{ kind: 'item', pc }];
  m.own = pc.proposed_by === me.id;
  return m;
}
// The bill as it would be once the parts are approved: the words and the position each part would set (for the bar and the preview).
function mergedBill(m) {
  const B = S.bills.find(x => x.id === m.bill.id) || m.bill;
  let M = { ...B };
  for (const p of m.parts) {
    if (p.kind === 'words') { const F = fieldsOf(p.pc); for (const k of WORD_KEYS) if (k in p.pc.fields) M[k] = F[k]; }
    if (p.kind === 'position') M.public_position = p.pc ? p.pc.fields.position ?? null : B.position ?? null;
  }
  return M;
}
// The approve press is off while the bar is not met: the reason, in plain words (design 8). Null when it can be approved.
function offReason(m) {
  if (!m.bill || m.item) return null;
  const M = mergedBill(m);
  return barMet(M) ? null : barRefusal(M);
}
const asksExpired = m => m.parts.some(p => p.kind === 'words' && fieldsOf(p.pc).public_action && fieldsOf(p.pc).public_action_until && fieldsOf(p.pc).public_action_until < hstToday());

// ---------------------------------------------------------------------------------- the page
export function changePage(id, rt, c) {
  ctx = c;
  if (!keep.on || !cur || cur.id !== id) {
    // the note is put back on every drawing of that change until another change is opened or it is decided (the toast's Undo draws twice)
    const kept = keptNote && keptNote.id === id ? keptNote : null; if (!kept) keptNote = null;
    cur = { id, model: build(id), noteOpen: !!kept, note: kept ? kept.note : '', status: '' };
  }
  const m = cur.model, about = m.bill ? billWords(m.bill) : m.item ? m.item.name : '';
  const title = `${h1Of(m)}${about ? ' · ' + about : ''}`;
  if (m.gone || m.state || !m.admin) return { title, name: 'the public change', gone: !!(m.gone || m.state), html: emptyHTML(m, about), tick() {} };
  return { title, name: 'the public change', html: pageHTML(m, about), bind, tick() {} };
}
// A page that holds two changes (a bill's words and its position) says so, on its h1 and its button (R-431 review WALKA-8); one keeps its words.
const TWO_APPROVE = 'Approve two changes', TWO_PUBLISH = 'Publish two changes', APPROVE_BOTH = 'Approve both';
const headOf = m => m.parts.length > 1 ? (m.own ? TWO_PUBLISH : TWO_APPROVE) : m.own ? HEAD_PUBLISH : HEAD_APPROVE;
const goLabel = m => m.own ? PUBLISH_BUTTON : m.parts.length > 1 ? APPROVE_BOTH : APPROVE_BUTTON;
// A change already decided says so on its h1, and one taken back by its writer says that (R-431 review WALKA-5); someone who is not an
// admin, or a change no longer here, keeps "Approve a public change"; else the page's own head.
const h1Of = m => m.state === 'decided' ? DECIDED_BY(m.by) : m.state === 'taken' ? 'Taken back' : m.gone || !m.admin ? HEAD_APPROVE : headOf(m);
const leaveOf = m => m.bill ? trackerBill(m.bill) : '#/';
function bind() { const root = $('pubRoot'); if (!root) return; root.addEventListener('input', onInput); root.addEventListener('click', onClick); growAll(); }

function pageHTML(m, about) {
  return shell({ ctx, leave: leaveOf(m), cls: 'pub-change', body: `<div class="pub-grid${m.item ? ' pub-one' : ''}">${formHTML(m)}${m.item ? '' : side(previewHTML(m))}</div>`,
    dock: `<div class="pub-dock-in" id="pubDockIn">${dockHTML(m)}</div>` });
}
// Not an admin, or the change is gone or decided: a calm line and the ways on (design 8, 10.8).
function emptyHTML(m, about) {
  const links = [m.bill && !m.gone ? btn({ label: BILL_WORDS_LINK, kind: 'link', href: billHref(m.bill) }) : '', btn({ label: BACK_PUBLIC, kind: 'link', href: '#/public' })].filter(Boolean);
  let lines;
  if (m.gone) lines = [m.gone];
  else if (m.state) lines = m.state === 'taken' ? [TAKEN_BACK_HELP.replace(/^Taken back\.\s*/, '')] : [];   // the h1 says it (h1Of)
  else { const mine = m.parts.map(p => p.pc).find(x => x && x.proposed_by === S.me?.id); lines = [ONLY_ADMIN, mine ? waitWords(mine) : '']; }
  return empty({ ctx, h1: h1Of(m), lines, links, about, leave: leaveOf(m) });
}

function formHTML(m) {
  const B = m.bill, multi = m.parts.length > 1, out = [];
  out.push(`<p class="kick">Public change</p><h1 class="page-h" id="pubH1" tabindex="-1">${esc(headOf(m))}</h1>`);
  out.push(`<p class="pub-about">${B ? billName(B) : esc(m.item.name)}</p>`);
  const h = B ? hearingAhead(B) : null;
  if (h) out.push(`<p class="pub-hear">${ic('calendar')}<span>${esc(hearWords(h.scheduled_at, new Date(testimonyDue(h)).toISOString()))}</span></p>`);
  out.push(`<div class="pub-note${cur.status ? '' : ' is-none'}" id="pcStatus" role="status">${cur.status ? `${ic('info')}<span>${esc(cur.status)}</span>` : ''}</div>`);
  for (const p of m.parts) out.push(partHTML(m, p, multi));
  if (asksExpired(m)) out.push(`<p class="pub-note">${ic('info')}<span>${esc(ASK_EXPIRED_CHANGE)}</span></p>`);
  if (cur.noteOpen) out.push(noteHTML(m));
  return `<section class="pub-form">${out.join('')}</section>`;
}

// Whose the part is, when it was sent, and what it changes: two cards per changed thing (the public site now, the change).
function partHTML(m, p, multi) {
  const pc = p.pc, own = !pc || pc.proposed_by === S.me?.id, who = pc ? firstOf(pc.proposed_by) : '';
  const head = multi ? `<h2 class="pub-h2 pub-part-h">${esc(partName(who, p.kind === 'position' ? 'the position' : 'the words', own))}</h2>` : '';
  const body = p.kind === 'position' ? positionBody(m, p) : p.kind === 'item' ? itemBody(m, p) : wordsBody(m, p, who, own);
  return `<div class="pub-part">${head}${sentLine(p)}${body}</div>`;
}
function sentLine(p) {
  const pc = p.pc, mine = !pc || pc.proposed_by === S.me?.id;
  const a = mine ? S.me : advocate(pc.proposed_by);
  const who = mine ? 'You' : firstOf(pc.proposed_by);
  let text;
  if (p.kind === 'position' && !pc) text = YOU_CHANGED_POS;
  else if (p.kind === 'position') text = changedOursWords(who, pc.proposed_at);
  else text = mine ? ownSavedWords(pc.proposed_at) : sentThisWords(who, pc.proposed_at);
  const rest = text.startsWith(who) ? text.slice(who.length) : ` ${text}`;
  return `<p class="pub-sent">${a ? avatar(a, { small: true }) : ''}<span><b>${esc(who)}</b>${esc(rest)}</span></p>`;
}

// ---- the cards ----
const none = t => `<span class="pub-none">${esc(t)}</span>`;
function pair(label, L, R, who, own, cls = '') {
  return `<div class="pub-pair"><h3 class="pub-lab">${esc(label)}</h3><div class="pub-cards">`
    + `<div class="pub-c is-now"><p class="pub-c-h">${esc(CHANGE_NOW_HEAD)}</p><div class="pub-c-b${cls}">${L}</div></div>`
    + `<div class="pub-c is-new"><p class="pub-c-h">${esc(changeHead(who, own))}</p><div class="pub-c-b${cls}">${R}</div></div></div></div>`;
}
// Word by word: the words that changed are struck through on the left and underlined on the right; the rest is plain (design 8).
const tokens = s => String(s).split(/(\s+)/).filter(x => x !== '');
function diff(a, b) {
  const x = tokens(a), y = tokens(b), n = x.length, k = y.length, T = [];
  for (let i = 0; i <= n; i++) T.push(new Uint16Array(k + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = k - 1; j >= 0; j--) T[i][j] = x[i] === y[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const xs = new Array(n).fill(false), ys = new Array(k).fill(false);
  let i = 0, j = 0;
  while (i < n && j < k) { if (x[i] === y[j]) { i++; j++; } else if (T[i + 1][j] >= T[i][j + 1]) xs[i++] = true; else ys[j++] = true; }
  while (i < n) xs[i++] = true;
  while (j < k) ys[j++] = true;
  const join = (t, s) => { for (let q = 1; q < t.length - 1; q++) if (/^\s+$/.test(t[q]) && s[q - 1] && s[q + 1]) s[q] = true; };   // a space between two changed words is changed too
  join(x, xs); join(y, ys);
  const html = (t, s, tag) => t.map((w, q) => s[q] ? `<${tag}>${esc(w)}</${tag}>` : esc(w)).join('');
  return { l: html(x, xs, 'del'), r: html(y, ys, 'ins') };
}
// A text thing: its marks when the public site shows words; the Legislature's title only when it does not (design 8).
function textPair(label, a, b, live, who, own) {
  const d = live && (a || b) ? diff(a, b) : null;
  const L = !live ? none(LEG_TITLE_ONLY) : !a ? none(NOTHING_THERE) : d.l;
  const R = !b ? none(TAKEN_OUT) : live ? d.r : esc(b);
  return pair(label, L, R, who, own);
}
function datePair(label, a, b, live, who, own) {
  const L = !live ? none(LEG_TITLE_ONLY) : a ? esc(dateY(a)) : none(NO_LAST_DAY);
  const R = b ? esc(dateY(b)) : none(NO_LAST_DAY);
  return pair(label, L, R, who, own);
}
// A bill's first words: the public site shows only the Legislature's title, so the words are named once, not as before and after cards.
function firstBody(p, who, own) {
  const F = fieldsOf(p.pc), rows = [];
  if (F.nickname) rows.push([CHANGE_NAMES.nickname, esc(F.nickname)]);
  if (F.public_summary) rows.push([CHANGE_NAMES.public_summary, esc(F.public_summary)]);
  if (F.talking_points.length) rows.push([CHANGE_NAMES.talking_points, `<ul>${F.talking_points.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`]);
  if (F.public_action) rows.push([CHANGE_NAMES.public_action, esc(F.public_action)]);
  if (F.public_action_until) rows.push([CHANGE_NAMES.public_action_until, esc(dateY(F.public_action_until))]);
  return `<p class="pub-line">${esc(NOW_LEGISLATURE)}</p><div class="pub-c is-new pub-first"><h3 class="pub-lab">${esc(changeHead(who, own))}</h3>`
    + rows.map(([k, v]) => `<div class="pub-kv"><p class="pub-c-h">${esc(k)}</p><div class="pub-c-b">${v}</div></div>`).join('') + `</div>`;
}
function wordsBody(m, p, who, own) {
  if (isFirstWords(p.pc)) return firstBody(p, who, own);
  const B = m.bill, live = isLiveBill(B), F = fieldsOf(p.pc), base = live ? publicWords(B) : EMPTY, has = k => k in p.pc.fields, out = [];
  for (const k of ['nickname', 'public_summary']) if (has(k) && txt(base[k]) !== F[k]) out.push(textPair(CHANGE_NAMES[k], txt(base[k]), F[k], live, who, own));
  if (has('talking_points')) {
    const A = base.talking_points, Bp = F.talking_points, n = Math.max(A.length, Bp.length);
    for (let i = 0; i < n; i++) if (txt(A[i]) !== txt(Bp[i])) out.push(textPair(pointLabel(i + 1), txt(A[i]), txt(Bp[i]), live, who, own));
  }
  if (has('public_action') && txt(base.public_action) !== F.public_action) out.push(textPair(CHANGE_NAMES.public_action, txt(base.public_action), F.public_action, live, who, own));
  if (has('public_action_until') && txt(base.public_action_until) !== F.public_action_until) out.push(datePair(CHANGE_NAMES.public_action_until, txt(base.public_action_until), F.public_action_until, live, who, own));
  return out.length ? out.join('') : `<p class="pub-help">${esc(NO_WORD_CHANGE)}</p>`;
}
// A position: the cards, then the two lines (the team's and the words' check), then the talking points once (design 7, 8).
function positionBody(m, p) {
  const B = m.bill, live = isLiveBill(B), own = !p.pc || p.pc.proposed_by === S.me?.id, who = p.pc ? firstOf(p.pc.proposed_by) : '';
  const was = live ? B.public_position ?? null : null, now = p.pc ? p.pc.fields.position ?? null : B.position ?? null;
  const L = live ? `<span class="pub-big">${esc(posWord(was))}</span>` : none(LEG_TITLE_ONLY);
  const R = `<span class="pub-big">${esc(posWord(now))}</span>`;
  let out = pair(POSITION_LABEL, L, R, who, own);
  out += `<p class="pub-line">${esc(teamAlreadySees(posWord(B.position)))}</p>`;
  if (live) out += `<p class="pub-line">${esc(positionCheck(posWord(was)))}</p>`;
  if (!m.parts.some(q => q.kind === 'words' && 'talking_points' in q.pc.fields)) out += pointsNow(B);   // the talking points, once: here, not in the preview
  return out;
}
function pointsNow(B) {
  const pts = pubPoints(B);
  return `<div class="pub-pts"><h3 class="pub-lab">${esc(POINTS_NOW)}</h3>${pts.length ? `<ul>${pts.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="pub-help">${esc(NOTHING_THERE)}</p>`}</div>`;
}
// An issue's or a list's change: its fields, the same two cards (no bar, design 8).
const norm = v => Array.isArray(v) ? v.map(x => txt(x?.text ?? x)).filter(Boolean).join('\n') : (typeof v === 'boolean' ? String(v) : txt(v));
function itemBody(m, p) {
  const pc = p.pc, row = m.item.row, before = pc.before || {}, who = firstOf(pc.proposed_by), own = pc.proposed_by === S.me?.id, out = [];
  for (const k of Object.keys(pc.fields || {})) {
    const a = before[k] ?? row?.[k] ?? null, b = pc.fields[k] ?? null;
    if (norm(a) === norm(b)) continue;
    const label = fieldLabel(k);
    // a topic is picked whole, so it shows by its name ("Food and Nutrition"), never its key, and without a word-by-word mark (WALKA-9)
    if (k === 'category') { const ta = a && (topicLabel(a) || a), tb = b && (topicLabel(b) || b); out.push(pair(label, ta ? esc(ta) : none(NOTHING_THERE), tb ? esc(tb) : none(TAKEN_OUT), who, own)); continue; }
    if (typeof a === 'boolean' || typeof b === 'boolean') out.push(pair(label, esc(a ? YES_WORD : NO_WORD), esc(b ? YES_WORD : NO_WORD), who, own));
    else out.push(textPair(label, norm(a), norm(b), true, who, own));
  }
  return out.join('') || `<p class="pub-help">${esc(NO_WORD_CHANGE)}</p>`;
}

// The preview on the right, drawn with the change applied and tagged "After you approve" (design 3.3).
function previewHTML(m) {
  const B = m.bill, live = isLiveBill(B);
  let W = { ...(live ? publicWords(B) : EMPTY), talking_points: [...(live ? publicWords(B).talking_points : [])] }, pos = live ? B.public_position ?? null : B.position ?? null;
  for (const p of m.parts) {
    if (p.kind === 'words') { const F = fieldsOf(p.pc); for (const k of WORD_KEYS) if (k in p.pc.fields) W[k] = F[k]; }
    if (p.kind === 'position') pos = p.pc ? p.pc.fields.position ?? null : B.position ?? null;
  }
  const ask = W.public_action && !(W.public_action_until && W.public_action_until < hstToday()) ? W.public_action : '';
  const hasWords = m.parts.some(p => p.kind === 'words');   // a position-only change leaves the talking points to the left column
  return preview({ kicker: billNo(B), tag: m.own ? AFTER_PUBLISH : AFTER_APPROVE, title: W.nickname || nameWords(B), pos: pubPositionWords(pos), sum: W.public_summary,
    askLabel: ASK_LABEL, ask, listHead: hasWords && W.talking_points.length ? POINTS_LABEL : '', list: W.talking_points });
}

// The send back note, in place (design 8): it opens under the cards, and the dock turns to Send back and Cancel.
function noteHTML(m) {
  const c = m.parts.map(p => p.pc).find(Boolean), name = c ? firstOf(c.proposed_by) : '';
  return `<div class="pub-box pub-sendnote"><label class="pub-lab" for="pcNote">${esc(SEND_BACK_NOTE_LABEL)}</label><p class="pub-help" id="pcNoteH">${esc(SEND_BACK_NOTE_HELP)}</p>`
    + `<textarea id="pcNote" class="pub-in" rows="2" maxlength="400" aria-describedby="pcNoteH pcNoteHear">${esc(cur.note)}</textarea>`
    + `<p class="pub-help" id="pcNoteHear">${esc(sendBackHears(name))}</p></div>`;
}
// The docked row: the line that says what the press does, the main button (off, with its reason, when the bar is not met) and Send back (design 8).
function dockHTML(m) {
  if (cur.noteOpen) return dock('pcLine', SEND_BACK_IN_10, `${btn({ label: SEND_BACK_BUTTON, kind: 'filled', id: 'pcSendBack', attrs: 'aria-describedby="pcLine"' })}${btn({ label: CANCEL, kind: 'quiet', id: 'pcCancel' })}`);
  const off = offReason(m), own = m.own;
  const second = own ? '' : btn({ label: SEND_BACK_BUTTON, kind: 'quiet', id: 'pcSendOpen' });
  return dock('pcLine', off || (own ? PUBLISH_IN_10 : ON_SITE_AFTER_APPROVE), `${goBtn(goLabel(m), 'pcGo', !!off, 'pcLine')}${second}`, !!off);   // off: its reason under the buttons on a phone (F10)
}

// ---------------------------------------------------------------------------------- the presses
function onInput(e) { if (e.target.id === 'pcNote') { cur.note = e.target.value.slice(0, 400); grow(e.target); } }
function onClick(e) {
  const b = e.target.closest('button'); if (!b || !cur) return;
  const act = { pcGo: press, pcSendOpen: openNote, pcCancel: closeNote, pcSendBack: pressBack }[b.id];
  if (act) act();
}
function press() { if (!cur.model.admin) return; decideNow(cur.model.own ? 'publish' : 'approve', ''); }
function pressBack() { decideNow('back', cur.note.trim()); }
function openNote() { cur.noteOpen = true; repaint(ctx, 'pcNote', { scroll: true }); }
function closeNote() { keptNote = null; cur.noteOpen = false; cur.note = ''; repaint(ctx, 'pcSendOpen'); }

// Approve, Send back or Publish: the toast comes at once and the page moves on; the decision runs in 10 seconds unless Undo returns to the change.
function decideNow(kind, note) {
  const m = cur.model;
  if (m.gone || m.state || !m.admin) return;
  if (kind !== 'back' && offReason(m)) return;
  keptNote = null;
  // the page is only decided on what it was opened on: if the public site or a part moved since, it is drawn again and nothing is decided (design 10.3)
  const moved = m.parts.some(p => p.pc && p.pc.status !== 'waiting') || (m.seen && !same(publicStateOf(m.bill.id), m.seen));
  if (moved) {
    const still = m.parts.every(p => !p.pc || p.pc.status === 'waiting');
    cur.model = build(m.id); cur.noteOpen = false; cur.note = ''; cur.status = still ? CHANGED_HELP : ''; repaint(ctx, 'pubH1');
    return;
  }
  const ids = m.parts.map(p => p.pc ? p.pc.id : POS + normNo(m.bill.bill_number));
  const key = ids[0], next = nextChange(ids), back = changeHref(m.id);
  const run = () => decide(m, kind, note);
  const t = setTimeout(() => settle(key), TEN);
  pendings.set(key, { ids, t, run, back, note, id: m.id });
  const msg = kind === 'back' ? SENT_BACK_TOAST : kind === 'publish' ? WORDS_ON_SITE_TOAST : APPROVED_TOAST;
  // the change decided gives its place in Back's trail to the page it moves on to, and Undo gives it back, so Back never returns to a
  // change already decided (R-431 review WALKA-5)
  const undo = () => { const p = pendings.get(key); if (!p) return; clearTimeout(p.t); pendings.delete(key); keptNote = p.note ? { id: p.id, note: p.note } : null; ctx.go(p.back, { replace: true }); };
  // the toast is raised with the move, so the frame keeps it (and its Undo) on the page the person lands on
  ctx.toast(msg, { undo, ms: TEN });
  ctx.go(next ? changeHref(next.id) : '#/', { replace: true });
}
// The next waiting change that no page and no pending decision holds (the order of Waiting for you).
function nextChange(ids) {
  const held = new Set(ids);
  for (const p of pendings.values()) p.ids.forEach(x => held.add(x));
  return waitingChanges().find(x => !held.has(x.id)) || null;
}
// A decision that has waited its 10 seconds: it runs now. A refusal is said in a toast; then Home or Public words is drawn again so its numbers match.
function settle(key, quiet = false) {
  const p = pendings.get(key); if (!p) return;
  clearTimeout(p.t); pendings.delete(key);
  const done = err => { if (quiet) return; if (err) ctx.toast(err, { ms: 6000 }); if (/^#?\/?(public\/?)?(\?.*)?$/.test(location.hash)) ctx.refresh(); };
  let r;
  try { r = p.run(); } catch (e) { r = (e && e.message) || 'It did not go.'; }
  if (r && typeof r.then === 'function') r.then(done, e => done((e && e.message) || 'It did not go.')); else done(r);
}
addEventListener('pagehide', () => { if (!pendings.size) return; [...pendings.keys()].forEach(k => settle(k, true)); savePractice(); });   // a decision still counting down is sent now, so leaving never cancels it (design 3.6)

// Runs the decision. Returns a refusal in plain words, or '' when it went.
async function decide(m, kind, note) {
  const approve = kind !== 'back';
  if (m.item) return DB.decidePublicChange(m.parts[0].pc.id, approve, note).then(() => '', e => (e && e.message) || 'It did not go.');
  const B = m.bill;
  let seenNow = m.seen;
  for (const p of m.parts) {
    if (p.pc) {
      const r = await decidePublicChangeV7(p.pc.id, approve, note, seenNow);
      if (r.refused) return refusal(r.refused, B, p);
      if (approve) seenNow = publicStateOf(B.id);   // the position is judged on the words as they now are
    } else if (approve) {   // an admin's own unpublished position
      if (!same(publicStateOf(B.id), seenNow)) return CHANGED_SINCE;
      const r = await publishPosition(B.id);
      if (r.refused) return refusal(r.refused, B, p);
    }
  }
  return '';
}
function refusal(r, B, p) {
  if (r !== 'bar') return r;
  const fresh = S.bills.find(x => x.id === B.id) || B;
  return barRefusal(p.kind === 'position' ? { ...fresh, public_position: p.pc ? p.pc.fields.position : fresh.position } : { ...fresh, ...p.pc.fields });
}
