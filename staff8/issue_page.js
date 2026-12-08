// staff8/issue_page.js · owner: the Issues builder (R-430 spec section 8). One issue, beside the list (or full screen on a phone): its name, what
// we want, HIPHI's position, who leads and who helps, one status sentence with the one filled "Ask for a hearing" when an at-risk bill is mine,
// its bills grouped as on the Bills page (each with its next date and lead, each opening its bill page) and the team's notes. Looking never
// changes anything; the only write is a team note, kept in this tab on the practice copy (staff7/issue_data.js addNote).
import { esc, ic, btn, mark, posPill, avatar, toneOf, dayTime, stateMark } from './parts.js';
import { feedOf, addNote, deleteNote } from '../staff7/issue_data.js';
import { DEMO, advocate } from '../staff6/data.js';
import { first, pastDue } from '../staff7/steps.js';
import { dueLeft } from './bill_view.js';
import { billGroups, statusOf, peopleOf, topicOf, issueName, tidy, n, whoName, billHref, ymdOf, isAlive, isAmberRisk, billNo, dateWords, clockOf } from './issue_model.js';
import { daysTo } from '../staff7/words.js';
// The Bills page's own rows and groups (bills.js exports them "for Search and Issues"), read through a namespace so that a renamed export there
// falls back to this page's own rows instead of stopping the app from loading.
import * as billsPage from './bills.js';

/** what the page keeps for this tab: issues whose stopped bills were opened, whose notes show in full, and a note being written */
export const pui = { stopped: new Set(), all: new Set(), adding: '', text: '' };
const FIRST_NOTES = 3;
const enc = encodeURIComponent;

// ---------------------------------------------------------------------------------- the head
function whoHTML(issue, me) {
  const { lead, helpers } = peopleOf(issue), out = [];
  if (lead) out.push(`<span class="iss-p">${avatar(lead, { small: true })}<span>${me && lead.id === me.id ? 'You lead' : `${esc(first(lead))} leads`}</span></span>`);
  else out.push('<span class="iss-p iss-p-none">Nobody leads it yet</span>');
  if (helpers.length) {
    const names = helpers.map(a => (me && a.id === me.id ? 'you' : first(a))), j = names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    out.push(`<span class="iss-p"><span class="iss-avs">${helpers.slice(0, 3).map(a => avatar(a, { small: true })).join('')}</span><span>${esc(j.replace(/^./, c => c.toUpperCase()))} ${helpers.length === 1 && names[0] !== 'you' ? 'helps' : 'help'}</span></span>`);
  }
  return out.join('');
}

// the steps of mine on this issue's bills: the ask for an at-risk bill (the one filled button), else my first other step on them (a quiet one)
function myMove(bills, ctx) {
  const on = (s, b) => s.bill?.id === b.id || (s.members || []).some(x => x.bill?.id === b.id);
  const steps = ctx.steps(), risk = bills.filter(b => isAlive(b) && isAmberRisk(b));
  const ask = steps.find(s => s.kind === 'ask' && risk.some(b => on(s, b)));
  if (ask) return { s: ask, filled: true };
  const other = steps.find(s => bills.some(b => on(s, b)));
  return other ? { s: other, filled: false } : null;
}
// the time beside my step's button, in Home's row words (today.js rowTime), so one step reads one way on Home, its letter and here: a late
// letter still accepted is amber "Late · until 1:10 PM" with the late mark, never "Due" (R-430 C-1); "Past due"; else its time and the
// exact time left, as the bill page's Next box says them. "Was due" only once the late window (s.until) is over.
function dueHTML(s) {
  const t = x => (x == null ? null : new Date(x).getTime()), now = Date.now(), at = t(s.at), until = t(s.until), was = s.due ?? s.at;
  const line = (text, hot) => `<span class="iss-due${hot ? ' hot' : ''}">${esc(text)}</span>`;
  if (s.kind === 'missed' || (until != null && until <= now)) return was == null ? '' : line(`Was due ${dayTime(was)}`, true);
  if (s.late && until != null) return `<span class="iss-due">${stateMark('late', { label: `Late · until ${daysTo(ymdOf(until)) === 0 ? clockOf(until) : dayTime(until)}` })}</span>`;
  if (pastDue(s)) return line('Past due', true);
  return at == null ? '' : line(dueLeft(at), toneOf(s) === 'hot');
}

function statusHTML(x, row, ctx) {
  const st = statusOf(x, row), mv = x.bills.length ? myMove(x.bills, ctx) : null;
  let acts = '';
  if (mv) {
    const s = mv.s, label = mv.filled ? s.verb : `${s.verb}${s.no ? ` · ${s.no}` : ''}`;
    acts = `<div class="acts iss-acts">${btn({ label, kind: mv.filled ? (toneOf(s) === 'hot' ? 'hot' : 'filled') : 'quiet', href: `#/do/${enc(s.id)}`, icon: mv.filled ? '' : 'arrow-right' })}${dueHTML(s)}</div>`;
  }
  const tone = x.k === 'risk' ? ' amber' : '';
  return `<section class="iss-status${tone}" aria-label="Where it stands">${st.kind ? `<p class="iss-state">${mark(st.kind, st.label)}</p>` : ''}<p class="iss-say">${esc(st.text)}</p>${acts}</section>`;
}

// ---------------------------------------------------------------------------------- the bills, in the Bills page's groups
// Drawn with the Bills page's own row (bills.js billRowHTML: number, our name, position, a plain status line, the next date, the lead) in its
// groups (Hearing this week, Hearing after this week, Moving, no hearing date yet, Became law or adopted, Stopped or quiet), empty ones left out.
const shared = () => Array.isArray(billsPage.GROUPS) && ['infoOf', 'billRowHTML', 'rowsStyle'].every(k => typeof billsPage[k] === 'function');
// the Bills page's order inside a group (bills.js keeps its SORT to itself for now; it is used when exported)
const noCmp = (x, y) => billNo(x.b).localeCompare(billNo(y.b), 'en', { numeric: true });
const RANK = { soon: 0, waiting: 1, hearing: 1, cleared: 2, stopped: 2 };
const SORT = {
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
/** issueHTML({ x, view, ctx, row, h1 }) -> the issue's page (inside the pane's .wrap). x: { issue, bills, k, st } (a listModel row, or rowFor);
 *  row: the deadline the list beside it reads (so the two never disagree); h1: the issue's name is the page's h1 (else an h2 beside the list's h1). */
export function issueHTML({ x, ctx, row, h1 = true }) {
  const issue = x.issue, me = ctx.me, H = h1 ? 'h1' : 'h2', topic = topicOf(issue), desc = tidy(String(issue.description || '').replace(/\s+/g, ' ').trim());
  const alive = x.bills.filter(isAlive).length;
  const head = `<header class="iss-top"><p class="kick">Issue${topic ? ` · ${esc(topic)}` : ''}</p><${H} class="iss-h" id="issPaneH">${esc(issueName(issue))}</${H}>${desc ? `<p class="iss-desc">${esc(desc)}</p>` : ''}`
    + `<div class="iss-tags">${issue.stance ? posPill(issue.stance) : ''}${whoHTML(issue, me)}</div></header>`;
  const bills = `<section class="iss-sec" aria-labelledby="issBillsH"><h2 class="iss-sec-h" id="issBillsH">Bills <span class="count">${x.bills.length ? esc(alive === x.bills.length ? String(x.bills.length) : `${alive} of ${x.bills.length} alive`) : ''}</span></h2>${billsHTML(issue, x.bills, me, row)}</section>`;
  const notes = `<section class="iss-sec" aria-labelledby="issNotesH"><h2 class="iss-sec-h" id="issNotesH">Team notes</h2><div id="issNotes" data-issue="${esc(issue.id)}">${notesBody(issue, x.bills, me)}</div></section>`;
  const more = `<p class="iss-staff7">${ic('external-link')}<a href="${esc(ctx.staff7(`#/issue/${enc(issue.id)}`))}">Change the lead, the bills or the talking points in staff7</a></p>`;
  return head + statusHTML(x, row, ctx) + bills + notes + more;
}

/** bindIssue(root, { x, ctx }): the stopped fold, the notes (Show all, Add a note), and the notes drawn in when they finish loading */
export function bindIssue(root, { x, ctx }) {
  const issue = x.issue, id = String(issue.id), me = ctx.me, box = root.querySelector('#issNotes');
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
