// staff8 · public mode (R-431; Nate, 8 Dec: "a separate public mode", its own set of pages, as staff7 has). The ONE place in staff8
// that changes the public site (design rule S-8): every page here wears the mode mark (public_parts.js shell) with "Leave public mode".
//   #/public                    Public words: what waits for an admin, the bills the person still has to write for, their own changes
//                               of the last 30 days, and for an admin the issues and every public change of the last 30 days (this file)
//   #/public/bill/<bill number> one bill's public words (public_bill.js)
//   #/public/change/<id>        an admin approves, sends back or publishes a waiting change; position-<bill number> is the admin's
//                               own unpublished position (public_change.js)
//   #/public/issue/<issue id>   an admin puts an issue on the public site or takes it off (public_issue.js)
// The list's rows and counts are staff7's own (public_list.js waitingRows, toWriteRows, mineRows, decidedRows: the same functions
// Home counts with), so the numbers always match; the rules are the data layer's and the words are staff7/public_data.js's.
import { S, pubPoints, publicPositionPending } from '../staff6/data.js';
import { hearingAhead } from '../staff6/model.js';
import { billName as nameWords, billNo } from '../staff7/steps.js';
import { dateWords } from '../staff7/words.js';
import { recentEntries as practiceEntries } from '../staff7/admin_log.js';
import { DEMO } from '../staff6/data.js';
import { waitingRows, toWriteRows, mineRows, decidedRows } from '../staff7/public_list.js';   // the rows only; nothing of staff7's page is drawn
import { missingLine, readyLine, sentBackLine, saveDraftWords, draftWords, takeBackChange, TAKEN_BACK_HELP, TAKE_BACK_BUTTON, waitingState, APPROVED_STATE,
  WITHDRAWN_POSITION, positionChange, whatChanged, CHANGE_NAMES, NOTHING_WAITS, LIST_WAITING, LIST_TO_WRITE, LIST_YOURS, LIST_RECENT,
  LIST_RECENT_HELP, NO_RECENT, LIST_WAITING_HELP, LIST_TO_WRITE_HELP, LIST_YOURS_HELP, PUBLIC_WORDS_HEAD, TAKEN_BACK, firstWordsOf, isFirstWords } from '../staff7/public_data.js';
import { esc, ic, btn, quiet, avatar, pill } from './parts.js';
import { $, enc, normNo, findBill, firstOf, WORD_KEYS, billHref, changeHref, shell, empty, sentWords, dayOnly, itemName, fieldLabel } from './public_parts.js';
import { billPage } from './public_bill.js';
import { changePage } from './public_change.js';
import { issuePage, issueMissing, issueHref } from './public_issue.js';

let ctx = null;

export function page(rt, c) {
  ctx = c;
  const [kind, ...rest] = rt.parts, id = rest.join('/');
  if (!kind) return listPage();
  if (kind === 'bill' && id) return billPage(id, rt, c);
  if (kind === 'change' && id) return changePage(id, rt, c);
  if (kind === 'issue' && id) return issuePage(id, rt, c);
  if (!rest.length && findBill(kind)) return billPage(kind, rt, c);   // staff7's own address for a bill's public words (#/public/HB1523)
  return { title: 'Public words', gone: true, html: empty({ ctx: c, h1: 'That page is not in public mode.', links: [btn({ label: 'See all public words', kind: 'link', href: '#/public' })] }) };
}

// ---------------------------------------------------------------------------------- what a row says (staff7/public_list.js lines 20 to 39; private there)
const norm = v => Array.isArray(v) ? v.map(x => String(x?.text ?? x ?? '').trim()).filter(Boolean).join('\n') : String(v ?? '').trim();
// The bill's words that a change holds and that differ from what the public site shows. Only the public word keys (never is_public or a position).
const changedKeys = pc => Object.keys(pc.fields || {}).filter(k => WORD_KEYS.includes(k) && k in CHANGE_NAMES && norm(pc.fields[k]) !== norm(pc.before?.[k]));
function changeWords(pc, b) {
  if (pc.kind === 'position') return positionChange(pc.before?.position ?? b?.public_position ?? null, pc.fields?.position ?? null);
  if (pc.kind === 'issue' || pc.kind === 'list') return whatChanged(Object.keys(pc.fields || {}).map(k => fieldLabel(k)));   // an issue's category is its "Topic" (WALKA-9)
  if (isFirstWords(pc)) return firstWordsOf(pc);   // a bill's first public words are named once, by what was sent
  return whatChanged(changedKeys(pc).map(k => CHANGE_NAMES[k]));
}
// One row can hold a bill's words and its position: what changed, both parts, joined.
const changeWordsOf = (parts, b) => parts.map(pc => changeWords(pc, b)).filter(Boolean).join(' and ');
// What a change is about: its bill (name and number), or its issue or list.
function targetOf(pc) {
  if (pc.kind === 'bill' || pc.kind === 'position') { const b = S.bills.find(x => x.id === pc.target_id) || null; return { bill: b, name: b ? nameWords(b) : 'A bill', no: b ? billNo(b) : '' }; }
  const row = pc.kind === 'issue' ? (S.issues || []).find(x => x.id === pc.target_id) : (S.lists || []).find(x => x.id === pc.target_id);
  return { bill: null, name: row ? itemName(row) : '', no: '' };
}

// ---------------------------------------------------------------------------------- the rows
// One line of the list: the name (and the bill's number), what it is about, its state, and where it opens. A row with no page of its own is still.
function line({ href = '', name, no = '', meta = '', state = '', tone = '', who = null, act = '', prep = '' }) {
  const body = `<span class="pub-r-m"><span class="pub-r-t">${esc(name)}${no ? ` <span class="bn-no">· ${esc(no)}</span>` : ''}</span>`
    + (meta ? `<span class="pub-r-s">${who ? avatar(who, { small: true }) : ''}<span>${esc(meta)}</span></span>` : '')
    + (state ? `<span class="pub-r-st">${tone ? pill(state, tone) : esc(state)}</span>` : '') + `</span>`;
  const main = href ? `<a class="pub-r-a" href="${esc(href)}"${prep ? ` data-prep="${esc(prep)}"` : ''}>${body}${ic('chevron-right', 'pub-r-go')}</a>` : `<div class="pub-r-a is-still">${body}</div>`;
  return `<li class="pub-r">${main}${act}</li>`;
}
const list = rows => `<ul class="pub-rows">${rows.join('')}</ul>`;
// A group of the list: its label in the one style Issues' list uses (R-431 review CR-7; issue_list.js .iss-gh): a small-capital kicker with
// " · N". fold: closed until opened, as parts.js section() folds.
function group(title, body, { count = null, fold = false, id = '' } = {}) {
  const head = `<h2 class="kick pub-gh">${esc(title)}${count != null ? ` <span class="pub-n">· ${esc(count)}</span>` : ''}</h2>`;
  return fold
    ? `<details class="sec fold pub-g"${id ? ` id="${esc(id)}"` : ''}><summary>${head}${ic('chevron-down', 'chev')}</summary><div class="sec-b">${body}</div></details>`
    : `<section class="pub-g"${id ? ` id="${esc(id)}"` : ''}>${head}<div class="sec-b">${body}</div></section>`;
}
const help = t => `<p class="pub-help pub-sec-help">${esc(t)}</p>`;

function waitingRow({ pc, parts }) {
  const t = targetOf(pc), h = t.bill ? hearingAhead(t.bill) : null;
  const meta = [firstOf(pc.proposed_by), changeWordsOf(parts, t.bill), sentWords(pc.proposed_at), h ? `Hearing ${dayOnly(h.scheduled_at)}` : ''].filter(Boolean).join(' · ');   // staff8's day words (R-431 review WALKL-2)
  return line({ href: changeHref(pc.id), name: t.name, no: t.no, meta, who: pc.proposed_by });
}
function writeRow({ b, own }) {
  const miss = missingLine(b);
  return line({ href: own ? changeHref('position-' + normNo(b.bill_number)) : billHref(b), name: nameWords(b), no: billNo(b),
    meta: publicPositionPending(b) ? positionChange(b.public_position, b.position) : '', state: miss || readyLine(S.me), tone: miss ? '' : 'green' });
}
// The person's own change: its state in the row's own words. A sent back or taken back row opens the bill's public words with the person's words there.
// A row with a words change still waiting has Take back; a position change cannot be taken back (change the position back instead).
function mineRow({ pc, parts }) {
  const t = targetOf(pc), what = changeWordsOf(parts, t.bill), meta = [what, sentWords(pc.proposed_at)].filter(Boolean).join(' · ');
  let state = '', href = '', act = '';
  if (pc.status === 'waiting') {
    state = waitingState();
    const words = parts.find(x => x.kind === 'bill' && x.status === 'waiting');
    if (words) act = btn({ label: TAKE_BACK_BUTTON, kind: 'quiet', attrs: `data-take="${esc(words.id)}" aria-label="${esc(`${TAKE_BACK_BUTTON}: ${t.name}${t.no ? ' · ' + t.no : ''}`)}"` });
  } else if (pc.status === 'sent_back') { state = sentBackLine(pc); href = t.bill ? billHref(t.bill) : ''; }
  else if (pc.status === 'approved') state = APPROVED_STATE;
  else { state = pc.kind === 'position' ? WITHDRAWN_POSITION : TAKEN_BACK; href = t.bill ? billHref(t.bill) : ''; }
  return line({ href, name: t.name, no: t.no, meta, state, act, prep: href ? pc.id : '' });
}
// "Taken down by Kris · Wed, Mar 11": who decided it, and the day in Honolulu (R-409 pick 9). A bill's row opens its public words; an issue's or a list's is still.
function recentRow(pc) {
  const t = targetOf(pc), who = firstOf(pc.decided_by);
  const verb = pc.status === 'approved' ? 'Approved' : pc.status === 'sent_back' ? 'Sent back' : (pc.status === 'taken_down' || pc.taken_down) ? 'Taken down' : TAKEN_BACK;
  return line({ href: t.bill ? billHref(t.bill) : '', name: t.name, no: t.no, meta: `${verb} by ${who} · ${dateWords(pc.decided_at)}` });
}
// R-409 critic 1: an admin's own change to a published issue's words reaches the public site with nobody approving it, so it is listed too
// (staff7/admin_log.js keeps it in memory only on the practice copy). The database keeps no record of who changed an issue's words (no column or
// table for it), so live the list shows the decided public changes only, never a partial record that empties on reload (R-432).
const recentEntries = () => DEMO ? practiceEntries() : [];
function issueWordsRow(en) {
  const is = (S.issues || []).find(x => x.id === en.issueId);
  return line({ href: `#/issue/${enc(en.issueId)}`, name: is ? itemName(is) : 'An issue', meta: `What we want changed by ${en.by} · ${dateWords(en.at)}` });
}
const recentList = () => [...decidedRows().map(pc => ({ t: pc.decided_at, html: recentRow(pc) })), ...recentEntries().map(en => ({ t: en.at, html: issueWordsRow(en) }))]
  .sort((a, b) => String(b.t).localeCompare(String(a.t))).map(x => x.html);
// An admin's issues: the drafts (ready to publish, or what each still needs) and, folded, the ones on the public site. Each opens its public-mode page.
const joinAnd = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
function issueRow(i) {
  const m = i.published_at ? [] : issueMissing(i);
  return line({ href: issueHref(i.id), name: itemName(i), state: i.published_at ? 'On the public site' : m.length ? `Needs ${joinAnd(m)}` : 'Ready to publish', tone: !i.published_at && !m.length ? 'green' : '' });
}

// ---------------------------------------------------------------------------------- the page
function listPage() {
  const me = S.me, admin = !!me?.is_admin;
  const wait = waitingRows(me).map(waitingRow), write = toWriteRows(me).map(writeRow), mine = mineRows().map(mineRow), recent = admin ? recentList() : [];
  const issues = admin ? (S.issues || []).filter(i => !i.archived_at).sort((a, b) => String(a.name).localeCompare(String(b.name))) : [];
  const drafts = issues.filter(i => !i.published_at), live = issues.filter(i => i.published_at);
  // an admin sees Waiting for you first; a lead sees Bills to write first (design 9). The admin's record of the last 30 days comes last, folded.
  const parts = [
    admin && wait.length ? group(LIST_WAITING, help(LIST_WAITING_HELP) + list(wait), { count: wait.length, id: 'pubWaiting' }) : '',
    write.length ? group(LIST_TO_WRITE, help(LIST_TO_WRITE_HELP) + list(write), { count: write.length, id: 'pubToWrite' }) : '',
    mine.length ? group(LIST_YOURS, help(LIST_YOURS_HELP) + list(mine), { count: mine.length, id: 'pubYours' }) : '',
    admin && drafts.length ? group('Issues not on the public site yet', help('A draft goes on the public site from its own page here, once it has everything it needs.') + list(drafts.map(issueRow)), { count: drafts.length, id: 'pubDrafts' }) : '',
    admin && live.length ? group('Issues on the public site', list(live.map(issueRow)), { count: live.length, fold: true, id: 'pubLive' }) : '',
    admin ? group(LIST_RECENT, help(LIST_RECENT_HELP) + (recent.length ? list(recent) : quiet(NO_RECENT)), { count: recent.length || null, fold: true, id: 'pubRecent' }) : '',
  ].filter(Boolean);
  const nothing = !wait.length && !write.length && !mine.length;
  const body = `<h1 class="page-h" id="pubH1" tabindex="-1">${esc(PUBLIC_WORDS_HEAD)}</h1>`
    + `<p class="lede">What the public site says about our bills and issues. Nothing here reaches the public site until an admin publishes it.</p>`
    + (nothing ? quiet(NOTHING_WAITS, { icon: 'check' }) : '') + parts.join('');
  return { title: PUBLIC_WORDS_HEAD, name: 'Public words', html: shell({ ctx, leave: '#/more', cls: 'pub-list', body }), bind };   // More: where Public words lives
}
function bind() { $('pubRoot')?.addEventListener('click', onClick); }

// ---------------------------------------------------------------------------------- the presses on the list
// Take back: the writer's words stay on the bill (kept as the person's draft, so they are there to edit), and the change is withdrawn.
function onClick(e) {
  const take = e.target.closest('[data-take]');
  if (take) return takeBack(take.dataset.take);
  const link = e.target.closest('[data-prep]');
  if (link) { const pc = (S.publicChanges || []).find(x => x.id === link.dataset.prep); if (pc) prepDraft(pc, false); }
}
// The words a change holds, on top of the bill's words as the public site has them (what a writer sees when they open the bill).
function wordsOf(b, pc) {
  const F = { nickname: b.nickname ?? '', public_summary: b.public_summary ?? '', talking_points: pubPoints(b), public_action: b.public_action ?? '', public_action_until: b.public_action_until ?? '' };
  for (const k of Object.keys(F)) if (k in (pc.fields || {})) F[k] = pc.fields[k];
  return F;
}
// A sent back or taken back change's words are kept on the bill for its writer, unless the bill already has a draft.
function prepDraft(pc, force) {
  const b = pc.kind === 'bill' ? S.bills.find(x => x.id === pc.target_id) : null;
  if (!b || (!force && draftWords(b.id))) return;
  saveDraftWords(b.id, wordsOf(b, pc));
}
async function takeBack(id) {
  const pc = (S.publicChanges || []).find(x => x.id === id); if (!pc) return;
  prepDraft(pc, true);   // the words it held are kept for the writer, before the change is withdrawn
  let r;
  try { r = await takeBackChange(id); } catch (e) { r = { refused: (e && e.message) || 'It did not go.' }; }
  ctx.toast(r.refused || TAKEN_BACK_HELP, { ms: 6000 });
  ctx.refresh();
  $('pubH1')?.focus({ preventScroll: true });
}
