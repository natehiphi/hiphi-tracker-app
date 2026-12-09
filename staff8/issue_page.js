// staff8/issue_page.js · owner: the Issues builder (R-430 spec section 8; R-431). One issue, beside the list (or full screen on a phone): its
// name and what we want, HIPHI's position, who leads and who helps, one status sentence with the one filled "Ask for a hearing" when an
// at-risk bill is mine, its bills grouped as on the Bills page (each with its next date and lead, each opening its bill page), About this
// issue (our goal and the issue's own talking points, team only; whether the public site shows it, with its link) and the team's notes.
// R-431 (Nate, 8 Dec: staff8 replaces staff7, nothing links out): the issue's lead or an admin changes the lead, the goal and the talking
// points here, an admin the words the public site shows (R-409 pick 9, with "Changed by"), and anyone on staff puts bills on it or takes them
// off. The same calls as staff7/issue_edit.js (DB.updateIssue, DB.setBillIssue, DB.setOwner, DB.updateBill), so the practice copy behaves
// the same and the live switch needs nothing new. Each save says what happened, with Undo where it can be taken back; a failed save keeps
// what was typed. What is open or typed lives in `eui`, so the minute's redraw keeps it; leaving the issue closes it (staff7 piece 10 fix
// round: "the bills editor closes when you leave"). The draft's own page (issue_new.js) uses the lead and the bills parts below.
import { esc, ic, btn, mark, posPill, posWords, avatar, toneOf, dayTime, stateMark, leftExact, billName as bnHTML, billText, isOffered, shownStep, nowOf, stepWhen } from './parts.js';
import { feedOf, addNote, deleteNote, shareUrl, onPublicSite } from '../staff7/issue_data.js';
import { S, DB, DEMO, advocate, SESSION_YEAR, isLiveBill } from '../staff6/data.js';
import { first, pastDue } from '../staff7/steps.js';
import { norm, matchWords } from '../staff7/find.js';
import { billsOfIssue } from '../staff7/standing.js';
import { addEntry, removeEntry, latestFor } from '../staff7/admin_log.js';
import { billGroups, statusOf, peopleOf, topicOf, issueName, tidy, n, whoName, billHref, ymdOf, isAlive, isAmberRisk, billNo, dateWords, clockOf, mayEditIssue, pointsOf, andList, ISSUE_POINTS_SEEN } from './issue_model.js';
import { daysTo } from '../staff7/words.js';
// The Bills page's own rows and groups (bills.js exports them "for Search and Issues"), read through a namespace so that a renamed export there
// falls back to this page's own rows instead of stopping the app from loading.
import * as billsPage from './bills.js';

/** what the page keeps for this tab: issues whose stopped bills were opened, whose notes show in full, and a note being written */
export const pui = { stopped: new Set(), all: new Set(), adding: '', text: '' };
/** the edits open on the issue shown: lead { sel, busy, err }, desc / goal / tp { text, busy, err }, bills { q } (Change the bills is on) */
export const eui = { id: '', lead: null, desc: null, goal: null, tp: null, bills: null };
const CLOSED = { lead: null, desc: null, goal: null, tp: null, bills: null };
const FIRST_NOTES = 3;
const enc = encodeURIComponent;
const FAIL = 'We could not save that. Try again.';
// the bill page's Next box words (bill_view.js dueLeft), kept here so this page never waits on that file
const dueLeft = at => `Due ${dayTime(at)} · ${leftExact(at)} left`;
const submit = h => h.replace('type="button"', 'type="submit"');
const focusId = id => { const e = document.getElementById(id); if (e) e.focus(); return !!e; };
const ptsOf = arr => (Array.isArray(arr) ? arr : []).map(x => String(x?.text ?? x ?? '').trim()).filter(Boolean);

/** editsFor(issue, me): the open edits belong to the issue drawn; what this person may not change is never open */
export function editsFor(issue, me) {
  const id = String(issue.id);
  if (eui.id !== id) Object.assign(eui, CLOSED, { id });
  if (!me?.is_admin) eui.desc = null;
  if (!mayEditIssue(issue, me)) Object.assign(eui, { lead: null, goal: null, tp: null });
}
// leaving the issue's page (for a bill, a step, public mode, another issue) closes what was open on it, so it is not open again on return
const onIssue = id => { const h = location.hash.split('?')[0]; return h === `#/issue/${enc(id)}` || h === `#/issue/${id}`; };
addEventListener('hashchange', () => { if (eui.id && !onIssue(eui.id)) Object.assign(eui, CLOSED, { id: '' }); });

// ---------------------------------------------------------------------------------- the head: who leads, and Change the lead
export function whoHTML(issue, me) {
  const { lead, helpers } = peopleOf(issue), out = [];
  if (lead) out.push(`<span class="iss-p">${avatar(lead, { small: true })}<span>${me && lead.id === me.id ? 'You lead' : `${esc(first(lead))} leads`}</span></span>`);
  else out.push('<span class="iss-p iss-p-none">Nobody leads it yet</span>');
  if (helpers.length) {
    const names = helpers.map(a => (me && a.id === me.id ? 'you' : first(a))), j = names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    out.push(`<span class="iss-p"><span class="iss-avs">${helpers.slice(0, 3).map(a => avatar(a, { small: true })).join('')}</span><span>${esc(j.replace(/^./, c => c.toUpperCase()))} ${helpers.length === 1 && names[0] !== 'you' ? 'helps' : 'help'}</span></span>`);
  }
  return out.join('');
}
const errP = (id, on, words) => `<p class="iss-err" id="${id}" role="alert"${on ? '' : ' hidden'}>${on ? `${ic('circle-alert')}<span>${esc(words)}</span>` : ''}</p>`;
const formActs = (save, saveLabel, x, e) => `<div class="acts iss-fa">${submit(btn({ label: saveLabel, kind: 'quiet', icon: 'check', id: save, disabled: !!e.busy || !!e.same, loading: !!e.busy }))}${btn({ label: 'Cancel', kind: 'link', id: x })}</div>`;
/** leadParts(issue, me) -> { go: the "Change the lead" button, form: the open form } (the lead and admins only; staff7/issue_edit.js) */
export function leadParts(issue, me) {
  const can = mayEditIssue(issue, me), e = eui.lead;
  if (!can) return { go: '', form: '' };
  if (!e) return { go: btn({ label: 'Change the lead', kind: 'link', id: 'issLeadGo', attrs: 'aria-expanded="false" aria-controls="issLeadF"' }), form: '' };
  const people = (S.advocates || []).filter(a => a.is_active !== false || a.id === issue.owner_id).slice()
    .sort((x, y) => (y.id === me?.id) - (x.id === me?.id) || first(x).localeCompare(first(y), 'en'));
  const opts = (issue.owner_id ? '' : `<option value=""${e.sel ? '' : ' selected'}>Nobody yet</option>`)
    + people.map(a => `<option value="${esc(a.id)}"${e.sel === a.id ? ' selected' : ''}>${esc(first(a))}${a.id === me?.id ? ' (you)' : ''}</option>`).join('');
  const form = `<form class="iss-edit iss-lead-f" id="issLeadF" data-esc novalidate><label for="issLeadSel">Who leads this issue</label><select id="issLeadSel">${opts}</select>`
    + `<p class="iss-hint">On the real tracker the new lead is told by Slack or email. Only the lead or an admin can change it again. Each bill keeps its own position and lead; change those on the bill’s page.</p>`
    + formActs('issLeadSave', 'Save the lead', 'issLeadX', { ...e, same: e.sel === (issue.owner_id || '') }) + errP('issLeadErr', e.err, FAIL) + '</form>';
  return { go: '', form };
}

// the words the public site shows under the issue's name: everyone reads them; an admin changes them (R-409 pick 9, "Changed by")
function descHTML(issue, me) {
  const d = tidy(String(issue.description || '').replace(/\s+/g, ' ').trim()), e = eui.desc;
  if (e) return `<form class="iss-edit" id="issDescF" data-esc novalidate><label for="issDescIn">What we want, in a sentence or two. The public site shows these words under the name.</label>`
    + `<textarea id="issDescIn" rows="4" maxlength="1000">${esc(e.text)}</textarea>${formActs('issDescSave', 'Save the words', 'issDescX', e)}`
    + `${errP('issDescErr', !!e.err, e.err === 'empty' ? 'Write the words first. The public page needs them.' : FAIL)}</form>`;
  let h = d ? `<p class="iss-desc">${esc(d)}</p>` : '';
  if (me?.is_admin) {
    const log = latestFor(issue.id);
    h += `<p class="iss-pubw">${ic('globe')}<span>${d ? 'The public site shows these words.' : 'No words for the public site yet.'}</span>${btn({ label: d ? 'Change the words' : 'Write the words', kind: 'link', id: 'issDescGo' })}`
      + `${log ? `<span class="iss-by" id="issDescBy">Changed by ${esc(log.by)} · ${esc(dateWords(ymdOf(log.at)))}</span>` : ''}</p>`;
  }
  return h;
}

// ---------------------------------------------------------------------------------- where it stands, and my one move
// the steps of mine on this issue's bills: the ask for an at-risk bill (the one filled button), else my first other step on them (a quiet one)
function myMove(bills, ctx) {
  const on = (s, b) => s.bill?.id === b.id || (s.members || []).some(x => x.bill?.id === b.id);
  // a held letter's File step is offered to nobody (parts.js isOffered): its checker's Check your testimony is the move instead (R-431 last pass)
  const steps = ctx.steps().filter(isOffered), risk = bills.filter(b => isAlive(b) && isAmberRisk(b));
  const ask = steps.find(s => s.kind === 'ask' && risk.some(b => on(s, b)));
  if (ask) return { s: ask, filled: true };
  const other = steps.find(s => bills.some(b => on(s, b)));
  return other ? { s: other, filled: false } : null;
}
// the time beside my step's button, in Home's row words (today.js rowTime), so one step reads one way on Home, its letter and here: a late
// letter still accepted is amber "Late · until 1:10 PM" with the late mark, never "Due" (R-430 C-1); "Past due"; else its time and the
// exact time left, as the bill page's Next box says them. "Was due" only once the late window (s.until) is over.
// The rule's own times (parts.js): Check your testimony counts down to its letter's deadline (shownStep), and a step whose team time has gone
// says "Due now: the Capitol’s deadline is today 2:00 PM" in coral (stepWhen), as Home and its own page say it (R-431 last pass).
function dueHTML(s0) {
  const s = shownStep(s0), t = x => (x == null ? null : new Date(x).getTime()), now = Date.now(), at = t(s.at), until = t(s.until), was = s.due ?? s.at;
  const line = (text, hot) => `<span class="iss-due${hot ? ' hot' : ''}">${esc(text)}</span>`;
  if (s.kind === 'missed' || (until != null && until <= now)) return was == null ? '' : line(`Was due ${dayTime(was)}`, true);
  // late and past due are the rule's (stepWhen), so a Check your testimony past its letter's deadline with the hearing ahead is "Late · until"
  const w = stepWhen(s, { short: true }), late = /^late, still accepted until (.+)$/.exec(w);
  if (late) return `<span class="iss-due">${stateMark('late', { label: `Late · until ${late[1]}` })}</span>`;
  if (pastDue(s) || /^past due/.test(w)) return line('Past due', true);
  if (nowOf(s)) return line(stepWhen(s).replace(/^./, c => c.toUpperCase()), true);
  return at == null ? '' : line(dueLeft(at), toneOf(s) === 'hot');
}
function statusHTML(x, row, ctx) {
  const st = statusOf(x, row), mv = x.bills.length ? myMove(x.bills, ctx) : null;
  let acts = '';
  if (mv) {
    const s = mv.s, label = mv.filled ? s.verb : `${s.verb}${s.no ? ` · ${s.no}` : ''}`;
    acts = `<div class="acts iss-acts">${btn({ label, kind: mv.filled ? (toneOf(shownStep(s)) === 'hot' ? 'hot' : 'filled') : 'quiet', href: `#/do/${enc(s.id)}`, icon: mv.filled ? '' : 'arrow-right' })}${dueHTML(s)}</div>`;
  }
  const tone = x.k === 'risk' ? ' amber' : '';
  return `<section class="iss-status${tone}" aria-label="Where it stands">${st.kind ? `<p class="iss-state">${mark(st.kind, st.label)}</p>` : ''}<p class="iss-say">${esc(st.text)}</p>${acts}</section>`;
}

// ---------------------------------------------------------------------------------- the bills, in the Bills page's groups
// Drawn with the Bills page's own row (bills.js billRowHTML: number, our name, position, a plain status line, the next date, the lead) in its
// groups (Hearing this week, Hearing after this week, Moving, no hearing date yet, Became law or adopted, Stopped or quiet), empty ones left out.
const shared = () => Array.isArray(billsPage.GROUPS) && ['infoOf', 'billRowHTML', 'rowsStyle'].every(k => typeof billsPage[k] === 'function');
const noCmp = (x, y) => billNo(x.b).localeCompare(billNo(y.b), 'en', { numeric: true });
const RANK = { soon: 0, waiting: 1, hearing: 1, cleared: 2, stopped: 2 };
const SORT = {   // the Bills page's order inside a group, if bills.js ever stops exporting its own SORT
  week: (x, y) => (x.next.t ?? 0) - (y.next.t ?? 0) || noCmp(x, y),
  later: (x, y) => (x.next.t ?? 0) - (y.next.t ?? 0) || noCmp(x, y),
  moving: (x, y) => (RANK[x.next.kind] ?? 3) - (RANK[y.next.kind] ?? 3) || (x.next.t ?? Infinity) - (y.next.t ?? Infinity) || noCmp(x, y),
  passed: noCmp,
  stopped: (x, y) => isAlive(y.b) - isAlive(x.b) || String(y.b.last_action_date || '').localeCompare(String(x.b.last_action_date || '')) || noCmp(x, y),
};
function sharedGroups(bills) {
  const infos = bills.map(b => billsPage.infoOf(b)), sort = billsPage.SORT || SORT;
  return billsPage.GROUPS.map(g => ({ g: g.key, label: g.title, rows: infos.filter(x => x.group === g.key).sort(sort[g.key] || noCmp) })).filter(x => x.rows.length);
}
const sharedList = rows => `<div class="bl-rows" style="${esc(billsPage.rowsStyle(rows))}">${rows.map(x => billsPage.billRowHTML(x, { href: billHref(x.b) })).join('')}</div>`;
// this page's own row: only if the Bills page's is not there
function ownRow(r) {
  const lead = r.lead ? advocate(r.lead) : null;
  const next = `${r.next.kind ? mark(r.next.kind, r.next.words) : `<span class="ib-plain">${esc(r.next.words)}</span>`}${r.next.rest ? `<span class="ib-rest">${esc(r.next.rest)}</span>` : ''}`;
  return `<li><a class="iss-bill" href="${esc(billHref(r.b))}"><span class="ib-no">${esc(r.no)}</span>`
    + `<span class="ib-main"><span class="ib-name">${esc(r.name)}</span> ${posPill(r.b)}<span class="ib-where">${esc(r.where)}</span></span>`
    + `<span class="ib-next">${next}</span>`
    + `<span class="ib-lead">${lead ? `${avatar(lead, { small: true })}<span>${esc(r.leadWords)}</span>` : `<span class="ib-none">${esc(r.leadWords)}</span>`}</span></a></li>`;
}
function billsHTML(issue, bills, me, row) {
  if (!bills.length) return `<p class="quietline">${ic('circle-dashed')}<span>No bill is on this issue this session.</span></p>`;
  const own = !shared(), gs = own ? billGroups(issue, bills, me, row) : sharedGroups(bills);
  return gs.map(g => {
    const head = `<h3 class="kick iss-gh">${esc(g.label)} <span class="iss-n">· ${g.rows.length}</span></h3>`;
    const list = own ? `<ul class="iss-bills">${g.rows.map(ownRow).join('')}</ul>` : sharedList(g.rows);
    if (g.g !== 'stopped') return `<div class="iss-bg">${head}${list}</div>`;
    const open = gs.length === 1 || pui.stopped.has(String(issue.id));   // folded beside the bills still moving; open when it is all there is
    return `<details class="iss-bg iss-fold" data-stopped="${esc(issue.id)}"${open ? ' open' : ''}><summary>${head}${ic('chevron-down', 'iss-chev')}</summary>${list}</details>`;
  }).join('');
}

// ---------------------------------------------------------------------------------- Change the bills (staff7/issue_edit.js, R-398 piece 9 gap C)
// A field to find a bill, "Put it on" for each find, "Take off" on each bill, "Done". A bill may sit on more than one issue (DB.setBillIssue adds
// or removes the one pair), so a bill on another issue is ADDED here, not moved. Anyone on staff may do it.
const inSession = b => b.tracked !== false && (!b.session_year || +b.session_year === +SESSION_YEAR);
const compact = s => norm(s).replace(/ /g, '');
const issuesOfBill = b => (S.billIssues || []).filter(x => x.bill_id === b.id).map(x => (S.issues || []).find(i => i.id === x.issue_id)).filter(i => i && !i.archived_at);
// bills that match what was typed (a number, or any words of the name), not already on this issue; an exact number first (staff7 findBills)
function findBills(issue, q) {
  const ws = matchWords(q); if (!ws.length) return null;
  const on = new Set((S.billIssues || []).filter(x => x.issue_id === issue.id).map(x => x.bill_id)), cq = compact(q);
  return (S.bills || []).filter(b => inSession(b) && !on.has(b.id)).map(b => {
    const no = compact(b.bill_number), hay = ` ${norm(`${b.bill_number} ${billText(b)} ${b.title || ''} ${b.nickname || ''}`)} ${no} ${String(b.bill_number).replace(/\D/g, '')}`;
    return { b, ok: ws.every(alts => alts.some(a => hay.includes(' ' + a))), t: no === cq || String(b.bill_number).replace(/\D/g, '') === cq ? 0 : 1 };
  }).filter(x => x.ok).sort((x, y) => x.t - y.t || String(x.b.bill_number).localeCompare(String(y.b.bill_number), 'en', { numeric: true })).slice(0, 6).map(x => x.b);
}
const putBtn = b => `<button class="btn quiet" type="button" data-put="${esc(b.id)}">${ic('plus')}<span>Put it on</span><span class="vh">: ${esc(billNo(b))}</span></button>`;
const offBtn = b => `<button class="btn quiet" type="button" data-off="${esc(b.id)}"><span>Take off</span><span class="vh">: ${esc(billNo(b))}</span></button>`;
function resultsHTML(issue, q) {
  const hits = findBills(issue, q); if (!hits) return '';
  if (!hits.length) return '<p class="iss-hint">No bill we track matches that, or it is already on this issue.</p>';
  return `<ul class="iss-on iss-res">${hits.map(b => {
    const on = issuesOfBill(b).map(i => tidy(i.name));
    return `<li><span class="iss-on-m">${bnHTML(b)}<span class="iss-on-s">${b.position ? `Our position: ${esc(posWords(b.position))}` : 'No position yet'} · ${on.length ? `Also on ${esc(andList(on))}` : 'On no issue yet'}</span></span>${putBtn(b)}</li>`;
  }).join('')}</ul>`;
}
function editorHTML(issue, bills) {
  const q = eui.bills?.q || '';
  const put = `<div class="iss-put" id="issPut" data-esc><label for="issPutIn">Put a bill on this issue</label><p class="iss-hint" id="issPutHint">Type its number or words from its name.</p>`
    + `<div class="iss-find iss-put-f">${ic('search')}<input id="issPutIn" type="text" autocomplete="off" spellcheck="false" aria-describedby="issPutHint" value="${esc(q)}"></div>`
    + `<div id="issPutRes" aria-live="polite">${resultsHTML(issue, q)}</div></div>`;
  const sorted = bills.slice().sort((x, y) => isAlive(y) - isAlive(x) || billNo(x).localeCompare(billNo(y), 'en', { numeric: true }));
  const on = sorted.length
    ? `<h3 class="kick iss-gh" id="issOnH">On this issue <span class="iss-n">· ${sorted.length}</span></h3><ul class="iss-on" id="issOnList" aria-labelledby="issOnH">${sorted.map(b =>
      `<li><span class="iss-on-m">${bnHTML(b)}<span class="iss-on-s">${esc(posWords(b.position))}${isAlive(b) ? '' : ' · Stopped this year'}</span></span>${offBtn(b)}</li>`).join('')}</ul>`
    : `<p class="quietline">${ic('circle-dashed')}<span>No bill is on this issue yet.</span></p>`;
  return put + on;
}
/** billsSecHTML(issue, bills, me, row) -> the Bills section: the Bills page's rows, or (Change the bills is on) the editor */
export function billsSecHTML(issue, bills, me, row) {
  const alive = bills.filter(isAlive).length, on = !!eui.bills;
  const count = bills.length ? (alive === bills.length ? String(bills.length) : `${alive} of ${bills.length} alive`) : '';
  const tool = on ? btn({ label: 'Done', kind: 'quiet', icon: 'check', id: 'issBillsDone' }) : btn({ label: 'Change the bills', kind: 'quiet', id: 'issBillsGo', attrs: 'aria-expanded="false"' });
  return `<section class="iss-sec" id="issBills" aria-labelledby="issBillsH"><div class="iss-sec-top"><h2 class="iss-sec-h" id="issBillsH">Bills <span class="count">${esc(count)}</span></h2>${tool}</div>`
    + `${on ? editorHTML(issue, bills) : billsHTML(issue, bills, me, row)}</section>`;
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const snap = b => ({ owner: (S.assignments[b.id] || []).slice(), tp: b.talking_points ?? null, at: b.talking_points_edited_at ?? null });
// What the database does when a bill goes on an issue (a lead for a bill nobody leads, the issue's points for a bill with none) is not undone
// by taking the bill off again, so Undo writes the old values back. A bill on the public site holds a non-admin's change to its points for an
// admin (data.js HELD_COLS), so the copy cannot be taken back then: restore answers true and the toast says so (staff7 restore).
async function restore(b, s, me) {
  if ((S.assignments[b.id] || []).join() !== s.owner.join()) await DB.setOwner(b.id, s.owner[0] || null);
  if (same(b.talking_points, s.tp)) return false;
  if (!me?.is_admin && isLiveBill(b)) return true;
  await DB.updateBill(b.id, { talking_points: s.tp, talking_points_edited_at: s.at });
  return false;
}
// what the page must SAY after a put-on: who now leads the bill and that it uses the issue's points; '' when neither happened
function extrasOf(b, s0, me) {
  const o = (S.assignments[b.id] || [])[0], lead = !s0.owner.length && o ? advocate(o) : null, pts = !same(b.talking_points, s0.tp) && ptsOf(b.talking_points).length > 0;
  const l = lead ? (me && lead.id === me.id ? 'You now lead it' : `${first(lead)} now leads it`) : '';
  return l && pts ? `${l}, and it uses the issue’s talking points.` : l ? `${l}.` : pts ? 'It uses the issue’s talking points.' : '';
}
/** moveBill(issue, b, on, ctx) -> true when saved. "Put HB 797 on X." / "Took HB 1563 off X.", with Undo (staff7 moveBill's words) */
export async function moveBill(issue, b, on, ctx) {
  const me = ctx.me, s0 = snap(b), wasAlive = isAlive(b), nm = issueName(issue), no = billNo(b);
  const others = on ? issuesOfBill(b).filter(i => i.id !== issue.id).map(i => tidy(i.name)) : [];
  try { await DB.setBillIssue(b.id, issue.id, on); }
  catch { ctx.toast(on ? 'We could not put that bill on the issue. Try again.' : 'We could not take that bill off the issue. Try again.'); return false; }
  const extra = on ? extrasOf(b, s0, me) : '', none = !on && wasAlive && !billsOfIssue(issue).some(isAlive);
  const msg = (on ? `Put ${no} on ${nm}.` : `Took ${no} off ${nm}.`) + (extra ? ` ${extra}` : '') + (on && !isAlive(b) ? ' It stopped this year.' : '')
    + (others.length ? ` It stays on ${andList(others)} too.` : '') + (none ? ' It has no live bills now.' : '');
  ctx.refresh();
  ctx.toast(msg, { undo: async () => {
    await DB.setBillIssue(b.id, issue.id, !on);
    const kept = await restore(b, s0, me);
    ctx.toast(kept ? `Put back. ${no} keeps the talking points it copied; change them on the bill’s page.` : 'Put back.');
  } });
  return true;
}

// ---------------------------------------------------------------------------------- About this issue: our goal, its points, the public site
function goalHTML(issue, can) {
  const e = eui.goal, g = tidy(String(issue.goal || '').trim());
  if (e) return `<form class="iss-edit" id="issGoalF" data-esc novalidate><label for="issGoalIn">The goal for this session. Only the team sees it.</label><textarea id="issGoalIn" rows="3" maxlength="1000">${esc(e.text)}</textarea>`
    + `${formActs('issGoalSave', 'Save the goal', 'issGoalX', e)}${errP('issGoalErr', e.err, FAIL)}</form>`;
  return `${g ? `<p class="iss-text">${esc(g)}</p>` : '<p class="iss-none-w">None written yet.</p>'}${can ? `<p class="iss-go">${btn({ label: g ? 'Change the goal' : 'Write a goal', kind: 'link', id: 'issGoalGo' })}</p>` : ''}`;
}
const ptsList = pts => `<ul class="iss-pts">${pts.map(t => `<li>${esc(tidy(t))}</li>`).join('')}</ul>`;
function pointsHTML(issue, bills, can) {
  const e = eui.tp, pts = pointsOf(issue);
  if (e) return `<form class="iss-edit" id="issTpF" data-esc novalidate><label for="issTpIn">Talking points: 3 to 5 short points, one on each line.</label><p class="iss-hint" id="issTpHint">${esc(ISSUE_POINTS_SEEN)}</p><textarea id="issTpIn" rows="6" aria-describedby="issTpHint">${esc(e.text)}</textarea>`
    + `${formActs('issTpSave', 'Save the points', 'issTpX', e)}${errP('issTpErr', !!e.err, e.err === 'count' ? 'Write 3 to 5 points, one on each line, or none.' : FAIL)}</form>`;
  const go = can ? `<p class="iss-go">${btn({ label: pts.length ? 'Change the points' : 'Write the issue’s own', kind: 'link', id: 'issTpGo' })}</p>` : '';
  if (pts.length) return ptsList(pts) + go;
  // none of its own: the first bill that has some, said as a bill's (staff7: "From HB 1523 · ...")
  const src = [...bills.filter(isAlive), ...bills.filter(b => !isAlive(b))].find(b => ptsOf(b.talking_points).length);
  const bp = src ? ptsOf(src.talking_points) : [];
  return (src ? `<p class="iss-none-w">None of its own yet. ${esc(billNo(src))} has ${n(bp.length, 'point', 'points')}:</p>${ptsList(bp)}` : '<p class="iss-none-w">None written yet.</p>') + go;
}
function aboutHTML(issue, bills, me) {
  const can = mayEditIssue(issue, me);
  const pub = onPublicSite(issue)
    ? `<p class="iss-text">Shown on the public site.</p><div class="acts iss-acts-s">${btn({ label: 'Copy the link', kind: 'link', icon: 'link', id: 'issCopy' })}${me?.is_admin ? btn({ label: 'Change it in public mode', kind: 'link', id: 'issPubGo', href: `#/public/issue/${enc(issue.id)}` }) : ''}</div>`
    : '<p class="iss-text">Not shown on the public site.</p>';
  return `<section class="iss-sec" aria-labelledby="issAboutH"><h2 class="iss-sec-h" id="issAboutH">About this issue</h2><dl class="iss-kv">`
    + `<div id="issGoal"><dt>Our goal <span class="iss-to">Team only</span></dt><dd>${goalHTML(issue, can)}</dd></div>`
    + `<div id="issTp"><dt>Talking points <span class="iss-to">Team only</span></dt><dd>${pointsHTML(issue, bills, can)}</dd></div>`
    + `<div id="issPub"><dt>Public site</dt><dd>${pub}</dd></div></dl></section>`;
}

// ---------------------------------------------------------------------------------- the team's notes: on the issue itself and on its bills, newest first
const when = t => { const d = daysTo(ymdOf(t)); return d === 0 ? `today ${clockOf(t)}` : d === -1 ? `yesterday ${clockOf(t)}` : dateWords(ymdOf(t)); };
function notesList(issue, bills, me, f) {
  const items = [
    ...(f.notes || []).map(x => ({ t: x.created_at, who: x.advocate_id, body: x.body, b: null, id: x.id })),
    ...(f.msgs || []).map(x => ({ t: x.created_at, who: x.advocate_id, body: x.body, b: bills.find(b => b.id === x.bill_id) || null, id: x.id })),
  ].filter(x => x.t && String(x.body || '').trim()).sort((p, q) => String(q.t).localeCompare(String(p.t)));
  if (!items.length) return '<p class="quietline">No notes yet.</p>';
  const all = pui.all.has(String(issue.id)), more = items.length - FIRST_NOTES;
  const li = (x, i) => { const a = advocate(x.who);
    return `<li class="iss-nt"${i >= FIRST_NOTES && !all ? ' hidden' : ''}>${avatar(a, { small: true })}<div><p class="iss-nt-h"><b>${esc(whoName(x.who, me))}</b><span aria-hidden="true"> · </span>${x.b ? `<a href="${esc(billHref(x.b))}">${esc(billNo(x.b))}</a>` : '<span>This issue</span>'}<span aria-hidden="true"> · </span><span>${esc(when(x.t))}</span></p><p class="iss-nt-b">${esc(tidy(x.body)).replace(/\n/g, '<br>')}</p></div></li>`; };
  return `<ul class="iss-nts" id="issNoteList">${items.map(li).join('')}</ul>${more > 0 ? `<p class="iss-more">${btn({ label: all ? 'Show fewer' : `Show all ${items.length}`, kind: 'link', id: 'issNotesAll', attrs: `aria-expanded="${all}" aria-controls="issNoteList" data-all="Show all ${items.length}"` })}</p>` : ''}`;
}
function addHTML(issue) {
  if (pui.adding !== String(issue.id)) return `<p class="iss-add">${btn({ label: 'Add a note', kind: 'quiet', icon: 'plus', id: 'issNoteOpen' })}</p>`;
  return `<form class="iss-add-f" id="issNoteForm"><label for="issNoteIn">A note about this issue. Only the team sees it.</label><textarea id="issNoteIn" rows="3" maxlength="4000">${esc(pui.text)}</textarea>`
    + `<div class="acts">${btn({ label: 'Add the note', kind: 'quiet', id: 'issNoteGo', disabled: !pui.text.trim() })}${btn({ label: 'Cancel', kind: 'link', id: 'issNoteX' })}</div>`
    + `${DEMO ? '<p class="iss-hint">Practice copy: a note stays in this tab only.</p>' : ''}</form>`;
}
function notesBody(issue, bills, me) {
  const f = feedOf(issue, bills);
  if (f === 'loading') return '<p class="quietline" aria-busy="true">Loading the team’s notes.</p>';
  if (f === 'failed') return `<p class="quietline">We could not load the notes. ${btn({ label: 'Try again', kind: 'link', id: 'issNotesRetry' })}</p>`;
  return notesList(issue, bills, me, f) + (f.notesOK ? addHTML(issue) : '');
}

// ---------------------------------------------------------------------------------- the page
/** issueHTML({ x, ctx, row, h1 }) -> the issue's page (inside the pane's .wrap). x: { issue, bills, k, st } (a listModel row, or rowFor);
 *  row: the deadline the list beside it reads (so the two never disagree); h1: the issue's name is the page's h1 (else an h2 beside the list's h1). */
export function issueHTML({ x, ctx, row, h1 = true }) {
  const issue = x.issue, me = ctx.me, H = h1 ? 'h1' : 'h2', topic = topicOf(issue);
  editsFor(issue, me);
  const lead = leadParts(issue, me);
  const head = `<header class="iss-top"><p class="kick">Issue${topic ? ` · ${esc(topic)}` : ''}</p><${H} class="iss-h" id="issPaneH">${esc(issueName(issue))}</${H}>${descHTML(issue, me)}`
    + `<div class="iss-tags">${issue.stance ? posPill(issue.stance) : ''}${whoHTML(issue, me)}${lead.go}</div>${lead.form}</header>`;
  const notes = `<section class="iss-sec" aria-labelledby="issNotesH"><h2 class="iss-sec-h" id="issNotesH">Team notes</h2><div id="issNotes" data-issue="${esc(issue.id)}">${notesBody(issue, x.bills, me)}</div></section>`;
  return head + statusHTML(x, row, ctx) + billsSecHTML(issue, x.bills, me, row) + aboutHTML(issue, x.bills, me) + notes;
}

// ---------------------------------------------------------------------------------- the edits' behaviour (shared with the draft's page)
const GO_OF = { lead: 'issLeadGo', desc: 'issDescGo', goal: 'issGoalGo', tp: 'issTpGo', bills: 'issBillsGo' };
const FORM_OF = { issLeadF: 'lead', issDescF: 'desc', issGoalF: 'goal', issTpF: 'tp', issPut: 'bills' };
let escCtx = null;   // the page drawn last: Escape closes its open edit (the frame leaves Escape to a page that has [data-esc])
function closeEdit(key, ctx) { eui[key] = null; ctx.refresh(); if (!focusId(GO_OF[key])) focusId('issPaneH'); }
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || !escCtx) return;
  const open = Object.keys(FORM_OF).map(id => document.getElementById(id)).filter(Boolean); if (!open.length) return;
  const el = open.find(f => f.contains(document.activeElement)) || open[0];
  if (eui[FORM_OF[el.id]]?.busy) return;
  e.preventDefault(); e.stopPropagation(); closeEdit(FORM_OF[el.id], escCtx);
});
// save(key, issue, patch, ctx, { words, undo, saved, failFocus }): one edit saved through DB.updateIssue; it stays open with what was typed if it fails
async function save(key, issue, patch, ctx, { words, undo = null, saved = null, failFocus }) {
  const e = eui[key]; if (!e || e.busy) return;
  e.busy = true; e.err = false; ctx.refresh();
  try { await DB.updateIssue(issue.id, patch); }
  catch { e.busy = false; e.err = true; ctx.refresh(); focusId(failFocus); return; }
  saved?.();
  if (eui[key] === e) eui[key] = null;   // the person may have moved to another issue while it saved
  ctx.refresh();
  if (!focusId(GO_OF[key])) focusId('issPaneH');
  ctx.toast(words, undo ? { undo } : {});
}
async function copyLink(issue, ctx, from) {
  const url = shareUrl(issue);
  try { await navigator.clipboard.writeText(url); ctx.toast('Link copied.'); return; } catch { /* the older way, below */ }
  let done = false;
  try { const t = document.createElement('textarea'); t.value = url; t.setAttribute('readonly', ''); t.className = 'vh'; document.body.appendChild(t); t.select(); done = document.execCommand('copy'); t.remove(); } catch { done = false; }
  from?.focus();
  ctx.toast(done ? 'Link copied.' : `We could not copy the link. It is ${url}`);
}

/** bindEdits(root, { issue, bills, ctx }): Change the lead, the public words, the goal, the points, Change the bills, Copy the link, Escape */
export function bindEdits(root, { issue, ctx }) {
  const me = ctx.me; escCtx = ctx;
  root.addEventListener('click', ev => {
    const t = ev.target.closest('button, a'); if (!t || !root.contains(t)) return;
    const open = (key, val, focus) => { eui[key] = val; ctx.refresh(); focusId(focus); };
    switch (t.id) {
      case 'issLeadGo': return open('lead', { sel: issue.owner_id || '', busy: false, err: false }, 'issLeadSel');
      case 'issDescGo': return open('desc', { text: String(issue.description || ''), busy: false, err: false }, 'issDescIn');
      case 'issGoalGo': return open('goal', { text: String(issue.goal || ''), busy: false, err: false }, 'issGoalIn');
      case 'issTpGo': return open('tp', { text: pointsOf(issue).join('\n'), busy: false, err: false }, 'issTpIn');
      case 'issBillsGo': return open('bills', { q: '' }, 'issPutIn');
      case 'issLeadX': return closeEdit('lead', ctx);
      case 'issDescX': return closeEdit('desc', ctx);
      case 'issGoalX': return closeEdit('goal', ctx);
      case 'issTpX': return closeEdit('tp', ctx);
      case 'issBillsDone': return closeEdit('bills', ctx);
      case 'issCopy': return void copyLink(issue, ctx, t);
      default: break;
    }
    const put = t.dataset.put, off = t.dataset.off;
    if (!put && !off) return;
    const b = (S.bills || []).find(x => String(x.id) === String(put || off)); if (!b || t.disabled) return;
    t.disabled = true;
    moveBill(issue, b, !!put, ctx).then(ok => {
      if (!ok) { t.disabled = false; return; }
      if (put && eui.bills) { eui.bills.q = ''; const f = document.getElementById('issPutIn'); if (f) { f.value = ''; const r = document.getElementById('issPutRes'); if (r) r.innerHTML = ''; f.focus(); } }
      else if (!focusId('issPutIn')) focusId('issBillsGo');
    });
  });
  root.addEventListener('input', ev => {
    const t = ev.target;
    if (t.id === 'issDescIn' && eui.desc) { eui.desc.text = t.value; if (eui.desc.err) { eui.desc.err = false; const p = document.getElementById('issDescErr'); if (p) p.hidden = true; } }
    else if (t.id === 'issGoalIn' && eui.goal) { eui.goal.text = t.value; }
    else if (t.id === 'issTpIn' && eui.tp) { eui.tp.text = t.value; if (eui.tp.err) { eui.tp.err = false; const p = document.getElementById('issTpErr'); if (p) p.hidden = true; } }
    else if (t.id === 'issPutIn' && eui.bills) { eui.bills.q = t.value; const r = document.getElementById('issPutRes'); if (r) r.innerHTML = resultsHTML(issue, t.value); }
  });
  root.addEventListener('change', ev => {
    if (ev.target.id !== 'issLeadSel' || !eui.lead) return;
    eui.lead.sel = ev.target.value; eui.lead.err = false;
    const s = document.getElementById('issLeadSave'); if (s && !eui.lead.busy) s.disabled = eui.lead.sel === (issue.owner_id || '');
    const p = document.getElementById('issLeadErr'); if (p) p.hidden = true;
  });
  root.addEventListener('submit', ev => {
    const f = ev.target; if (!FORM_OF[f.id]) return;
    ev.preventDefault();
    if (f.id === 'issLeadF') {
      const e = eui.lead; if (!e || e.sel === (issue.owner_id || '')) return;
      const prev = issue.owner_id || null, to = e.sel || null, who = to ? advocate(to) : null;
      const words = to && me && to === me.id ? 'You now lead this issue.' : `${who ? first(who) : 'Nobody'} now leads this issue.`;
      // an admin can always change it back; a lead who hands it on cannot (live, the database refuses), so no Undo is offered then (staff7)
      return void save('lead', issue, { owner_id: to }, ctx, { failFocus: 'issLeadSel',
        words: me?.is_admin ? words : `${words} Only ${who ? first(who) : 'an admin'}${who ? ' or an admin' : ''} can change it now.`,
        undo: me?.is_admin ? async () => { await DB.updateIssue(issue.id, { owner_id: prev }); ctx.toast('Put back.'); } : null });
    }
    if (f.id === 'issDescF') {
      const e = eui.desc; if (!e) return;
      const t = e.text.trim(); if (!t || !me?.is_admin) { e.err = 'empty'; ctx.refresh(); focusId('issDescIn'); return; }   // the public page needs words; admins only
      const before = issue.description ?? null; let entry = null;
      return void save('desc', issue, { description: t }, ctx, { words: 'Saved. The public site now shows these words.', failFocus: 'issDescIn',
        saved: () => { entry = addEntry({ issueId: issue.id, by: first(me), at: new Date().toISOString(), before, after: t }); },
        undo: async () => { await DB.updateIssue(issue.id, { description: before }); removeEntry(entry); ctx.toast('Put back. The public site shows the words it had.'); } });
    }
    if (f.id === 'issGoalF') {
      const e = eui.goal; if (!e) return;
      const t = e.text.trim(), prev = issue.goal ?? null;
      return void save('goal', issue, { goal: t || null }, ctx, { words: t ? 'Goal saved.' : 'Goal cleared.', failFocus: 'issGoalIn', undo: async () => { await DB.updateIssue(issue.id, { goal: prev }); ctx.toast('Put back.'); } });
    }
    if (f.id === 'issTpF') {
      const e = eui.tp; if (!e) return;
      const pts = e.text.split('\n').map(s => s.trim()).filter(Boolean);
      if (pts.length && (pts.length < 3 || pts.length > 5)) { e.err = 'count'; ctx.refresh(); focusId('issTpIn'); return; }
      const prev = { talking_points: issue.talking_points ?? null, talking_points_edited_at: issue.talking_points_edited_at ?? null };
      return void save('tp', issue, { talking_points: pts.length ? pts : null, talking_points_edited_at: new Date().toISOString() }, ctx, { words: pts.length ? 'Talking points saved.' : 'Talking points cleared.', failFocus: 'issTpIn', undo: async () => { await DB.updateIssue(issue.id, prev); ctx.toast('Put back.'); } });
    }
  });
  // the bills editor's find field: Enter puts the first bill found on the issue (it is not a form that is sent)
  root.querySelector('#issPutIn')?.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); root.querySelector('#issPutRes [data-put]')?.click(); } });
}

/** bindIssue(root, { x, ctx }): the edits, the stopped fold, the notes (Show all, Add a note), and the notes drawn in when they finish loading */
export function bindIssue(root, { x, ctx }) {
  const issue = x.issue, id = String(issue.id), me = ctx.me, box = root.querySelector('#issNotes');
  bindEdits(root, { issue, ctx });
  root.querySelector('details[data-stopped]')?.addEventListener('toggle', e => { if (e.target.open) pui.stopped.add(id); else pui.stopped.delete(id); });
  if (!box) return;
  const redraw = () => { box.innerHTML = notesBody(issue, x.bills, me); wire(); };
  function wire() {
    const all = box.querySelector('#issNotesAll');
    all?.addEventListener('click', () => {
      const on = all.getAttribute('aria-expanded') !== 'true';
      if (on) pui.all.add(id); else pui.all.delete(id);
      all.setAttribute('aria-expanded', String(on)); all.querySelector('span').textContent = on ? 'Show fewer' : all.dataset.all;
      box.querySelectorAll('.iss-nt').forEach((li, i) => { li.hidden = !on && i >= FIRST_NOTES; });
    });
    box.querySelector('#issNotesRetry')?.addEventListener('click', () => { import('../staff7/issue_data.js').then(m => { m.retryFeed(issue); redraw(); wait(); }); });
    box.querySelector('#issNoteOpen')?.addEventListener('click', () => { pui.adding = id; pui.text = ''; redraw(); box.querySelector('#issNoteIn')?.focus(); });
    const t = box.querySelector('#issNoteIn'), go = box.querySelector('#issNoteGo');
    if (!t) return;
    t.addEventListener('input', () => { pui.text = t.value; if (go) go.disabled = !t.value.trim(); });
    const close = () => { pui.adding = ''; pui.text = ''; redraw(); box.querySelector('#issNoteOpen')?.focus(); };
    t.addEventListener('keydown', e => { if (e.key === 'Escape' && !t.value.trim()) { e.preventDefault(); close(); } });
    box.querySelector('#issNoteX')?.addEventListener('click', close);
    box.querySelector('#issNoteForm')?.addEventListener('submit', e => e.preventDefault());
    go?.addEventListener('click', async () => {
      const body = t.value.trim(); if (!body) return;
      go.disabled = true;
      try {
        const note = await addNote(issue, body);
        pui.adding = ''; pui.text = ''; redraw(); box.querySelector('#issNoteOpen')?.focus();
        ctx.toast(DEMO ? 'Note added. On the practice copy it stays in this tab.' : 'Note added.', { undo: () => deleteNote(issue, note) });
      } catch { go.disabled = false; ctx.toast('We could not add the note. Try again.'); }
    });
  }
  // the notes are read once per issue (staff7/issue_data.js): while they load, look again shortly and draw them in, on this page only
  function wait(k = 0) {
    if (!box.querySelector('[aria-busy="true"]')) return;
    setTimeout(() => { if (!box.isConnected) return; const f = feedOf(issue, x.bills); if (f === 'loading' && k < 60) wait(k + 1); else redraw(); }, 120);
  }
  wire(); wait();
}
export { n };
