// staff8/issue_new.js · owner: the Issues builder (R-431). Start a new issue (#/issues/new) and a draft issue's own page (#/issue/<id> of a draft;
// Home's "Finish a new issue" and "Publish a new issue" open it): R-398 piece 10, rebuilt in staff8's look from staff7/issue_new.js and
// issue_draft.js, with their words and rules. Nate's decisions (work/R-398.md, 20 Nov, and the piece's fix round, 21 Nov): anyone on staff starts an
// issue; the form asks only the name, the topic and a description; the goal and the talking points are written on the draft's page, which lists what
// is missing before it goes public (a description, a goal, at least three talking points, a bill: the four things the database needs); "You will
// lead it"; Nate is named as who publishes, and reads "you"; an admin publishes only in public mode ("Open in public mode to publish", the one filled
// button on a ready draft); Remove this draft, with Undo, hides the record rather than erasing it; Escape closes the form with the words kept.
// Writes: DB.createIssue and DB.updateIssue here; the lead and the bills through issue_page.js (DB.updateIssue, DB.setBillIssue), as staff7 does.
import { esc, ic, btn, billText } from './parts.js';
import { S, DB, DEMO } from '../staff6/data.js';
import { first } from '../staff7/steps.js';
import { billsOfIssue } from '../staff7/standing.js';
import { issueName, topicOf, topics, rowFor, peopleOf, checks, missingOf, billRows, closingLine, mayFill, mayRemove, doneCount, pointsOf, adminFirst, adminIsMe, findClash, clashWords, NAME_MIN, NAME_MAX, DESC_MAX, tidy, ISSUE_POINTS_SEEN } from './issue_model.js';
import { eui, editsFor, whoHTML, leadParts, billsSecHTML, bindEdits } from './issue_page.js';

const enc = encodeURIComponent;
const submit = h => h.replace('type="button"', 'type="submit"');
const focusId = id => { const e = document.getElementById(id); if (e) e.focus(); return !!e; };
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const errHTML = (id, words, extra = '') => `<p class="iss-err" id="${id}" role="alert"${words ? '' : ' hidden'}>${words ? `${ic('circle-alert')}<span>${esc(words)}${extra}</span>` : ''}</p>`;

// ---------------------------------------------------------------------------------- the form: Start a new issue
const blank = () => ({ name: '', cat: '', desc: '', descOpen: false, err: { name: '', cat: '', clash: null }, busy: false });
/** the form's words, kept for the tab: a redraw, Back or Escape never loses them; a save empties them (staff7 pageState) */
export const nst = blank();

// The description can wait, so it folds behind one named control (DESIGN B-12) and Save as draft is in view on a laptop on arrival (R-431
// review CR-2: it sat at y=878 on a 1280x800 screen; the intro is one line for the same reason). Words already in it (kept after Escape, or
// put back by Undo) show it open.
const descField = () => `<div class="iss-f" id="issNewDescF"><label for="issNewDesc">Description <span class="iss-req iss-wait">Can wait</span></label>`
  + `<textarea id="issNewDesc" rows="3" maxlength="${DESC_MAX}" aria-describedby="issNewDescHint">${esc(nst.desc)}</textarea>`
  + `<p class="iss-hint" id="issNewDescHint">One sentence on what would change. Needed before it goes public; the public sees it then.</p></div>`;
const descHTML = () => (nst.descOpen || nst.desc ? descField()
  : `<div class="iss-f iss-descgo" id="issNewDescF">${btn({ label: 'Add a description (can wait)', kind: 'link', icon: 'plus', id: 'issNewDescGo' })}</div>`);

/** newHTML(ctx) -> the form's page (inside the pane's .wrap, under the back bar) */
export function newHTML() {
  const e = nst.err, nameErr = e.name || (e.clash ? clashWords(e.clash).trim() : '');
  const use = e.clash ? ` <a href="#/issue/${enc(e.clash.id)}" id="issNewUse">Use that one</a>` : '';
  const tops = topics().map(c => `<label class="iss-topic"><input type="radio" name="issCat" value="${esc(c.key)}"${nst.cat === c.key ? ' checked' : ''}><span>${esc(c.name)}</span></label>`).join('');
  return `<header class="iss-top"><p class="kick">New issue</p><h1 class="iss-h" id="issPaneH">Start a new issue</h1>`
    + `<p class="iss-desc">Name it and pick its topic. You add the goal, talking points and bills next.</p></header>`
    + `<form class="iss-form" id="issNewF" novalidate>`
    + `<div class="iss-f"><label for="issNewName">Name <span class="iss-req">Required</span></label>`
    + `<input id="issNewName" type="text" maxlength="${NAME_MAX}" autocomplete="off" placeholder="Free school meals for every student" value="${esc(nst.name)}" aria-describedby="${nameErr ? 'issNewNameErr ' : ''}issNewNameHint"${nameErr ? ' aria-invalid="true"' : ''}>`
    + errHTML('issNewNameErr', nameErr, use)
    + `<p class="iss-hint" id="issNewNameHint">A policy people recognize, in everyday words. The public will follow it by this name.</p></div>`
    + `<fieldset class="iss-f iss-topics${e.cat ? ' bad' : ''}" id="issNewTopic"${e.cat ? ' aria-describedby="issNewCatErr"' : ''}><legend>Topic <span class="iss-req">Required</span></legend><div class="iss-tops">${tops}</div>${errHTML('issNewCatErr', e.cat)}</fieldset>`
    + descHTML()
    + `<div class="acts iss-new-acts">${submit(btn({ label: 'Save as draft', kind: 'filled', id: 'issNewSave', disabled: nst.busy, loading: nst.busy }))}</div>`
    + `<p class="iss-hint" id="issNewWho">You will lead it. Only the team sees a draft until ${adminIsMe() ? 'you publish' : `${esc(adminFirst())} publishes`} it.${DEMO ? ' Practice copy: the draft stays in this tab only.' : ''}</p></form>`;
}

async function saveNew(ctx) {
  if (nst.busy) return;
  const nm = nst.name.trim().replace(/\s+/g, ' '), clash = nm.length >= NAME_MIN ? findClash(nm) : null;
  nst.err = { name: nm.length < NAME_MIN ? 'Give the issue a name.' : '', cat: nst.cat ? '' : 'Choose a topic.', clash };
  if (nst.err.name || nst.err.clash || nst.err.cat) {   // drawn again from the words kept, then the first field with a problem takes the focus
    ctx.refresh();
    if (nst.err.name || nst.err.clash) focusId('issNewName'); else document.querySelector('#issNewF input[name="issCat"]')?.focus();
    return;
  }
  nst.busy = true; ctx.refresh();
  let issue;
  try { issue = await DB.createIssue({ name: nm, description: nst.desc, category: nst.cat }); }
  catch { nst.busy = false; ctx.refresh(); ctx.toast('We could not save the draft. Your words are still here.'); return; }
  const kept = { name: nst.name, cat: nst.cat, desc: nst.desc };
  Object.assign(nst, blank());
  // the draft's own page takes the form's place in Back's trail (Back then leaves for where the person came from, not an empty form)
  ctx.go(`#/issue/${enc(issue.id)}`, { replace: true });
  ctx.toast(adminIsMe() ? 'Saved as a draft.' : `Saved as a draft. ${adminFirst()} has been told.`, { undo: async () => {
    // a draft just made is taken away as Remove this draft does (hidden, never erased), and the words go back in the form
    await DB.updateIssue(issue.id, { archived_at: new Date().toISOString() });
    Object.assign(nst, blank(), kept);
    ctx.go('#/issues/new', { replace: true });
    ctx.toast('Took the draft away. Your words are back in the form.');
  } });
}

/** bindNew(root, ctx): the form's words kept as they are typed; Add a description opens its field; Escape leaves with them kept; Save as draft */
export function bindNew(root, ctx) {
  const f = root.querySelector('#issNewF'); if (!f) return;
  const name = f.querySelector('#issNewName');
  name.addEventListener('input', () => {
    nst.name = name.value;
    if (!nst.err.name && !nst.err.clash) return;
    nst.err.name = ''; nst.err.clash = null;
    const p = f.querySelector('#issNewNameErr'); p.hidden = true; p.innerHTML = '';
    name.removeAttribute('aria-invalid'); name.setAttribute('aria-describedby', 'issNewNameHint');
  });
  f.addEventListener('input', ev => { if (ev.target.id === 'issNewDesc') nst.desc = ev.target.value; });   // the field may open later
  f.addEventListener('click', ev => {   // Add a description (can wait): the field takes the control's place, with the cursor in it
    if (!ev.target.closest('#issNewDescGo')) return;
    nst.descOpen = true; const w = f.querySelector('#issNewDescF'); if (w) w.outerHTML = descField(); focusId('issNewDesc');
  });
  f.addEventListener('change', ev => {
    if (ev.target.name !== 'issCat') return;
    nst.cat = ev.target.value;
    if (!nst.err.cat) return;
    nst.err.cat = ''; const p = f.querySelector('#issNewCatErr'); p.hidden = true; p.innerHTML = '';
    const fs = f.querySelector('#issNewTopic'); fs.classList.remove('bad'); fs.removeAttribute('aria-describedby');
  });
  f.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !ev.defaultPrevented && !ev.isComposing && !nst.busy) { ev.preventDefault(); ctx.back(); } });
  f.addEventListener('submit', ev => { ev.preventDefault(); saveNew(ctx); });
}

// ---------------------------------------------------------------------------------- a draft's own page
/** what is typed and not yet saved on the draft drawn (txt), which lines are open for changing (edit), which said "Saved", which failed */
export const dui = { id: '', txt: {}, edit: {}, saved: {}, tpN: 3, err: {} };
const dreset = id => { if (dui.id !== id) Object.assign(dui, { id, txt: {}, edit: {}, saved: {}, tpN: 3, err: {} }); };
const DFAIL = 'We could not save that. Your words are still here.';
const KEYS = ['desc', 'goal', 'tp', 'bill'];
const tick = on => `<span class="iss-tick${on ? ' on' : ''}" aria-hidden="true">${ic(on ? 'circle-check' : 'circle')}</span><span class="vh">${on ? 'Done: ' : 'Not done: '}</span>`;
const savedTag = k => `<span class="iss-saved" id="issDSaved-${k}"${dui.saved[k] ? '' : ' hidden'}>${ic('check')}<span>Saved</span></span>`;
const errTag = k => errHTML(`issDErr-${k}`, dui.err[k] ? DFAIL : '');
const ckRow = (k, title, done, body, act = '') => `<div class="iss-ck${done ? ' done' : ''}" id="issCk-${k}"><div class="iss-ck-h">${tick(done)}<h3 id="issCkH-${k}">${esc(title)}</h3>${savedTag(k)}${act}</div><div class="iss-ck-b">${body}</div></div>`;
const textVal = (k, issue) => dui.txt[k] ?? String(issue[k === 'desc' ? 'description' : 'goal'] || '');
const changeBtn = (k, what) => btn({ label: 'Change', kind: 'link', id: `issDChange-${k}`, attrs: `data-k="${k}" aria-label="Change ${esc(what)}"` });
function textRow(k, issue, me, done, title, hint, max, rows) {
  const can = mayFill(issue, me), val = textVal(k, issue), editing = !!dui.edit[k] || !done;
  let body = hint && editing && can ? `<p class="iss-hint" id="issDHint-${k}">${esc(hint)}</p>` : '', act = '';
  if (!can) body += val.trim() ? `<p class="iss-text">${esc(tidy(val))}</p>` : '<p class="iss-none-w">Not written yet.</p>';
  else if (editing) body += `<textarea id="issD-${k}" rows="${rows}" maxlength="${max}" aria-labelledby="issCkH-${k}"${hint ? ` aria-describedby="issDHint-${k}"` : ''}>${esc(val)}</textarea>${errTag(k)}`;
  else { body += `<p class="iss-text">${esc(tidy(val))}</p>`; act = changeBtn(k, title.toLowerCase()); }
  return ckRow(k, title, done, body, act);
}
const tpField = (i, v) => `<div class="iss-tp"><label for="issD-tp-${i}">Talking point ${i + 1}</label><input id="issD-tp-${i}" type="text" maxlength="200" autocomplete="off" value="${esc(v)}"></div>`;
const ptsList = pts => `<ul class="iss-pts">${pts.map(t => `<li>${esc(tidy(t))}</li>`).join('')}</ul>`;
function tpRow(issue, me, done) {
  const can = mayFill(issue, me), pts = dui.txt.tp ?? pointsOf(issue), editing = !!dui.edit.tp || !done;
  // R-409 pick 10 (27 Nov): the public issue page shows no talking points, but a bill put on the issue takes them (091), so the
  // hint says both (ISSUE_POINTS_SEEN, R-431 review STRUCT-1)
  let body = editing && can ? `<p class="iss-hint">Up to five, each under 200 characters. ${esc(ISSUE_POINTS_SEEN)}</p>` : '', act = '';
  if (!can) body += pts.length ? ptsList(pts) : '<p class="iss-none-w">Not written yet.</p>';
  else if (editing) {
    const k = Math.min(5, Math.max(3, dui.tpN, pts.length));
    body += `<div class="iss-tpl" id="issTpList">${Array.from({ length: k }, (_, i) => tpField(i, pts[i] || '')).join('')}</div>${errTag('tp')}${k < 5 ? `<p class="iss-go">${btn({ label: 'Add another', kind: 'link', icon: 'plus', id: 'issTpAdd' })}</p>` : ''}`;
  } else { body += ptsList(pts); act = changeBtn('tp', 'the talking points'); }
  return ckRow('tp', 'At least three talking points', done, body, act);
}
// a bill on it: the bills are named here; they are put on or taken off in the Bills section below (opened from here while there is none)
function billRowHTML(issue, done) {
  const bs = billRows(issue).map(x => (S.bills || []).find(b => b.id === x.bill_id)).filter(Boolean);
  const body = bs.length ? `<p class="iss-text">${bs.length === 1 ? '1 bill' : `${bs.length} bills`}: ${bs.map(b => esc(billText(b))).join(', ')}</p><p class="iss-hint">Change them under Bills, below.</p>`
    : `<p class="iss-hint">Put a bill on it so the team and the public can follow it.</p>${eui.bills ? '' : `<p class="iss-go">${btn({ label: 'Put a bill on it', kind: 'quiet', icon: 'plus', id: 'issDBillGo' })}</p>`}`;
  return ckRow('bill', 'A bill on it', done, body);
}
const closeHTML = issue => { const ok = !missingOf(issue).length; return `<p class="iss-close${ok ? ' ok' : ''}" id="issClose">${ok ? ic('circle-check') : ''}<span>${esc(closingLine(issue))}</span></p>`; };
// the admin's way in to public mode, only on a ready draft; nothing on this page publishes (S-8: only public mode changes the public site)
function readyHTML(issue, me) {
  if (!me?.is_admin || missingOf(issue).length) return '';
  return `${btn({ label: 'Open in public mode to publish', kind: 'filled', id: 'issPublishGo', href: `#/public/issue/${enc(issue.id)}`, big: true })}<p class="iss-hint">Nothing changes on the public site until you publish there.</p>`;
}
function checkHTML(issue, me) {
  const c = checks(issue), can = mayFill(issue, me), lead = peopleOf(issue).lead;
  const intro = can ? '<p class="iss-hint iss-ck-intro">Each line saves as you leave it.</p>'
    : `<p class="iss-hint iss-ck-intro">${lead ? `${esc(first(lead))} leads this draft and fills these in.` : 'Its lead fills these in.'} You can read them here.</p>`;
  const rm = mayRemove(issue, me) ? `<p class="iss-rm">${btn({ label: 'Remove this draft', kind: 'link', icon: 'trash-2', id: 'issDRemove' })}</p>` : '';
  return `<section class="iss-check" id="issCheck" aria-labelledby="issCheckH"><div class="iss-check-h"><h2 class="iss-sec-h" id="issCheckH">Before it goes public</h2><p class="iss-count" id="issCount">${doneCount(issue)} of 4 done</p></div>${intro}`
    + textRow('desc', issue, me, c.desc, 'A description', 'One sentence on what would change. The public sees it once it is published.', 240, 3)
    + textRow('goal', issue, me, c.goal, 'A goal for 2027', 'What we want to win. Only the team sees it.', 600, 4)
    + tpRow(issue, me, c.tp) + billRowHTML(issue, c.bill)
    + closeHTML(issue) + rm + `</section><div class="iss-ready" id="issReady">${readyHTML(issue, me)}</div>`;
}

/** draftHTML({ issue, ctx, h1 }) -> a draft's page: its name and the Draft mark, who leads (Change the lead), "Before it goes public", its bills */
export function draftHTML({ issue, ctx, h1 = true }) {
  const me = ctx.me, H = h1 ? 'h1' : 'h2', topic = topicOf(issue), bills = billsOfIssue(issue);
  dreset(String(issue.id)); editsFor(issue, me);
  const lead = leadParts(issue, me), row = bills.length ? rowFor(issue, me).row || null : null;
  const head = `<header class="iss-top"><p class="kick">Issue${topic ? ` · ${esc(topic)}` : ''}</p><${H} class="iss-h" id="issPaneH">${esc(issueName(issue))}</${H}>`
    + `<p class="iss-draft">${ic('circle-dashed')}<span><b>Draft</b> · not on the public site</span></p>`
    + `<div class="iss-tags">${whoHTML(issue, me)}${lead.go}</div>${lead.form}</header>`;
  return head + checkHTML(issue, me) + (bills.length || eui.bills ? billsSecHTML(issue, bills, me, row) : '');
}

// the ticks, the count, the closing line and the admin's button, drawn again in place (a redraw would take the cursor out of the next field)
function update(issue, me) {
  const c = checks(issue);
  for (const k of KEYS) {
    const r = document.getElementById(`issCk-${k}`); if (!r) continue;
    r.classList.toggle('done', c[k]);
    const t = r.querySelector('.iss-tick'); if (t) { t.classList.toggle('on', c[k]); t.innerHTML = ic(c[k] ? 'circle-check' : 'circle'); }
    const s = r.querySelector('.iss-tick + .vh'); if (s) s.textContent = c[k] ? 'Done: ' : 'Not done: ';
  }
  const cnt = document.getElementById('issCount'); if (cnt) cnt.textContent = `${doneCount(issue)} of 4 done`;
  const cl = document.getElementById('issClose'); if (cl) cl.outerHTML = closeHTML(issue);
  const rd = document.getElementById('issReady'); if (rd) rd.innerHTML = readyHTML(issue, me);
}
const showErr = (k, on) => { const e = document.getElementById(`issDErr-${k}`); if (!e) return; e.hidden = !on; e.innerHTML = on ? `${ic('circle-alert')}<span>${esc(DFAIL)}</span>` : ''; };
// each line saves as the person leaves it, through DB.updateIssue (a draft's words are never held for an admin; only a published issue's are)
async function saveField(k, issue, blk, ctx) {
  const key = k === 'desc' ? 'description' : k === 'goal' ? 'goal' : 'talking_points';
  let v;
  if (k === 'tp') { const p = [...blk.querySelectorAll('#issTpList input')].map(i => i.value.trim()).filter(Boolean); v = p.length ? p : null; }
  else v = (blk.querySelector(`#issD-${k}`)?.value || '').trim() || null;
  if (same(v, issue[key])) return;   // nothing changed since the last save
  const patch = { [key]: v }; if (k === 'tp') patch.talking_points_edited_at = new Date().toISOString();
  try { await DB.updateIssue(issue.id, patch); }
  catch { dui.err[k] = true; showErr(k, true); ctx.toast(DFAIL); return; }   // the typed words stay in the field
  dui.err[k] = false; showErr(k, false); delete dui.txt[k]; dui.saved[k] = true;
  const tag = document.getElementById(`issDSaved-${k}`); if (tag) tag.hidden = false;
  update(issue, ctx.me);
}
function addPoint(blk) {
  const l = blk.querySelector('#issTpList'); if (!l) return;
  const k = l.children.length; if (k >= 5) return;
  l.insertAdjacentHTML('beforeend', tpField(k, '')); dui.tpN = k + 1;
  if (k + 1 >= 5) blk.querySelector('#issTpAdd')?.closest('.iss-go')?.remove();
  focusId(`issD-tp-${k}`);
}
// Remove this draft: archived (kept, hidden) and its bills taken off, with Undo; then Issues (staff7 removeDraft, its words)
async function removeDraft(issue, ctx) {
  const rows = billRows(issue).map(x => (S.bills || []).find(b => b.id === x.bill_id)).filter(Boolean), nm = issueName(issue);
  const onNone = rows.filter(b => !(S.billIssues || []).some(x => x.bill_id === b.id && x.issue_id !== issue.id && (S.issues || []).some(i => i.id === x.issue_id && !i.archived_at)));
  const was = issue.archived_at ?? null;
  try {
    await DB.updateIssue(issue.id, { archived_at: new Date().toISOString() });
    for (const b of rows) await DB.setBillIssue(b.id, issue.id, false);
  } catch {
    try { for (const b of rows) await DB.setBillIssue(b.id, issue.id, true); if (issue.archived_at) await DB.updateIssue(issue.id, { archived_at: was }); } catch { /* the page is drawn again from what the data says */ }
    ctx.toast('We could not remove the draft. Nothing changed.'); ctx.refresh(); return;
  }
  const k = onNone.length;
  const words = !rows.length ? `Removed the draft ${nm}.`
    : k === rows.length ? `Removed the draft ${nm}. ${k === 1 ? 'Its 1 bill is' : `Its ${k} bills are`} on no issue now.`
    : k ? `Removed the draft ${nm}. ${k === 1 ? '1 of its bills is' : `${k} of its bills are`} on no issue now.`
    : `Removed the draft ${nm}. ${rows.length === 1 ? 'Its bill stays on its other issue.' : 'Its bills stay on their other issues.'}`;
  ctx.go('#/issues', { replace: true });
  ctx.toast(words, { undo: async () => {
    await DB.updateIssue(issue.id, { archived_at: was });
    for (const b of rows) await DB.setBillIssue(b.id, issue.id, true);
    ctx.toast(`Put back the draft ${nm}.`);
  } });
}
const keyOf = t => (t.id === 'issD-desc' ? 'desc' : t.id === 'issD-goal' ? 'goal' : /^issD-tp-/.test(t.id || '') ? 'tp' : '');

/** bindDraft(root, { issue, ctx, route }): the lead and the bills (issue_page.js), each line saved as it is left, Change, Add another, Remove */
export function bindDraft(root, { issue, ctx, route }) {
  const me = ctx.me;
  bindEdits(root, { issue, ctx });
  // Home's Finish and Publish steps open this page at #/do/fi-<id> or #/do/pi-<id>: the address becomes the draft's own at once, so the page
  // stays here when the step goes away (its last missing line filled, or the draft published) instead of "That step is done".
  if (/^#\/do\//.test(route?.hash || '')) ctx.go(`#/issue/${enc(issue.id)}`, { replace: true });
  const blk = root.querySelector('#issCheck'); if (!blk) return;
  blk.addEventListener('click', ev => {
    const t = ev.target.closest('button, a'); if (!t) return;
    if (t.id === 'issDBillGo') { eui.bills = { q: '' }; ctx.refresh(); focusId('issPutIn'); return; }
    if (t.id === 'issDRemove') { removeDraft(issue, ctx); return; }
    if (t.id === 'issTpAdd') { addPoint(blk); return; }
    const k = t.dataset.k; if (!k) return;
    dui.edit[k] = true; ctx.refresh(); focusId(k === 'tp' ? 'issD-tp-0' : `issD-${k}`);
  });
  if (!mayFill(issue, me)) return;
  blk.addEventListener('input', ev => {   // what is typed is kept, so a redraw never takes it away
    const k = keyOf(ev.target); if (!k) return;
    if (k === 'tp') dui.txt.tp = [...blk.querySelectorAll('#issTpList input')].map(i => i.value).filter(v => v.trim());
    else dui.txt[k] = ev.target.value;
    dui.edit[k] = true; dui.saved[k] = false;
    const s = document.getElementById(`issDSaved-${k}`); if (s) s.hidden = true;
  });
  blk.addEventListener('focusout', ev => {
    const k = keyOf(ev.target); if (!k) return;
    if (k === 'tp' && blk.querySelector('#issTpList')?.contains(ev.relatedTarget)) return;   // moving between the points is not leaving them
    saveField(k, issue, blk, ctx);
  });
}
