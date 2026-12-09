// staff8/letter.js · Testimony (R-430 spec section 6): one page per hearing's letter. The stepper runs 1 The notice · 2 Write · 3 Approval ·
// 4 File · 5 Filed; the stage the letter is at is open under it and the done stages open on a click to look back. Only the person who holds
// the current step (a step in ctx.steps()) sees a filled button; everyone else sees where it stands.
// Routes: #/do/<id> for the kinds write, resubmit, approve, second, file, missed and stale, and #/letter/<bill id or number>/<hearing id>.
// Every write is staff7's own (do_write.js, do_approve.js, do_file.js, do_missed.js), so the step list, Home and the Calendar change with it.
import { S, DB, DEMO, capitolUrl } from '../staff6/data.js';
import { draftHearing, billRoute, roomName, codesOf } from '../staff6/model.js';
import { billStep, shownStatus } from '../staff6/steps.js';
import { VERB, first, homeRows, laterRows, approverLine } from '../staff7/steps.js';
import { draftFor, testimonyDue } from '../staff7/bill_words.js';
import { sendStep, undoSend } from '../staff7/do_write.js';
import { approveStep, undoApprove, sendBackNow, writerOf } from '../staff7/do_approve.js';
import { fileStep, undoFile, setGoing, goingIds, goingToast, capitolOK } from '../staff7/do_file.js';
import { notFiledStep } from '../staff7/do_missed.js';
import { esc, btn, dayTime, posPill, stateOf, dueBox, stepper, backBar, billText, quiet, heldOf, isOffered, stepWhen, stepAt } from './parts.js';
import { STAGES, stageHtml, cmte, cap, nameOf, noOnly, nameOnly, letterHref } from './letter_stages.js';
import { plannedLetter } from './calendar_model.js';   // the steps' rule for whether a hearing's letter is planned at all (R-431 fix round, WALKL-1)

export { letterHref };
const KINDS = new Set(['write', 'resubmit', 'approve', 'second', 'file', 'missed', 'stale']);
const ms = t => (t == null ? null : new Date(t).getTime());
const num = b => String(b.bill_number || '').replace(/\s/g, '');

// ---- what this tab remembers about the letter pages (nothing is saved beyond the tab) ----
const mem = {
  look: null,                   // { key, stage }: the done stage being looked back at
  did: null,                    // { key, kind }: what I just did on this letter, so the page says what is next for me
  notes: Object.create(null),   // letter key -> the send-back note being typed (kept through Undo)
  how: Object.create(null),     // hearing id -> 'zoom' when the person said they testify on Zoom (attendance itself is the data layer's)
  sent: Object.create(null),    // letter key -> what the send returned (the note it cleared), so Take it back puts the letter back as it was sent from
  took: null,                   // { key, at }: the letter I just took back, and when, so the write stage says so (R-431 re-score P6)
  open: '',                     // the letter key whose send-back note is open (kept through a redraw in place)
  hash: '',
};

// ---- finding the letter a route names ----
const allHearings = b => [...(S.hearings || []), ...Object.values(S.draftHearings || {})].filter(h => h && h.bill_id === b.id);
function fromStepId(id) {   // "t-HB1523-<hearing id>" or "t-HB1523-<hearing id>-<draft id>": a step that is no longer open still names its letter
  const m = /^t-([A-Za-z]+\d+)-(.+)$/.exec(id || ''); if (!m) return null;
  const b = (S.bills || []).find(x => num(x) === m[1]); if (!b) return null;
  const hs = allHearings(b), h = hs.find(x => m[2] === String(x.id)) || hs.find(x => m[2].startsWith(x.id + '-')); if (!h) return null;
  const did = m[2] === String(h.id) ? '' : m[2].slice(String(h.id).length + 1);
  return { b, h, d: (did && (S.drafts[b.id] || []).find(x => String(x.id) === did)) || draftFor(h, b) };
}
function fromRoute(route) {
  if (route.name === 'do') {
    const s = route.step;
    if (!s) return fromStepId(route.id);
    if (!s.bill) return null;
    const d = s.draft ? (S.drafts[s.bill.id] || []).find(x => x.id === s.draft.id) || s.draft : null;
    const h = s.hearing || (d && draftHearing(d)); if (!h) return null;
    return { b: s.bill, h, d: d || draftFor(h, s.bill) };
  }
  const [bid, hid] = route.parts; if (!bid || !hid) return null;
  const want = bid.replace(/^\d{4}-/, '').replace(/\s/g, '').toLowerCase();
  const b = (S.bills || []).find(x => String(x.id) === bid) || (S.bills || []).find(x => num(x).toLowerCase() === want); if (!b) return null;
  let h = allHearings(b).find(x => String(x.id) === hid), d = null;
  if (!h) { d = (S.drafts[b.id] || []).find(x => String(x.id) === hid) || null; h = d && draftHearing(d); if (!h) return null; }   // a letter may also be named by its draft
  return { b, h, d: d || draftFor(h, b) };
}

// ---- the model of one letter, as the person looking sees it ----
function model(route, ctx) {
  const f = fromRoute(route); if (!f) return null;
  const { b, h, d } = f, me = ctx.me, key = `${b.id}|${h.id}`;
  const st = stateOf(d, b, h);
  const mine = ctx.steps().find(s => KINDS.has(s.kind) && s.bill?.id === b.id && s.hearing?.id === h.id && (!d || !s.draft || s.draft.id === d.id)) || null;
  const step = route.step && KINDS.has(route.step.kind) ? route.step : mine;
  const bs = st ? billStep(b, { viewer: me, d, h }) : null;   // the data layer's own reading: whose step it is, the team's time, the Capitol's
  const due = h.status === 'cancelled' ? null : testimonyDue(h);
  // a bill we only monitor, or with no position, with no letter sent: no testimony is planned, so no due box and nobody writes it (the stages
  // say the bill page's own words instead)
  const planned = plannedLetter(b, d, step);
  // the clock of the due box: my step's, or the same facts for whoever holds it
  // bill and draft: the rule (parts.js heldOf) reads them, so a held letter's box says "Held until checked" to everyone, never "File now" (R-431 X2)
  const clockOf = !planned ? null : step || (bs && !['filed', 'missed'].includes(st.base) ? { kind: bs.kind, bill: b, draft: d, hearing: h, at: bs.act?.at ?? bs.due ?? due, due: bs.due ?? due, until: bs.until ?? ms(h.scheduled_at), late: bs.act?.kind === 'late', tone: shownStatus(bs)?.tone || 'neutral', act: bs.act ? { kind: bs.act.kind } : null } : null);   // act: the team's time gone, so the due box says "Approve now" (R-431 F7)
  // held: HIPHI's position changed after this letter was approved (or sent for approval). One rule for every viewer (parts.js heldOf): at File
  // nobody is offered to file it, and every page says heldOf's line (R-431 F1, X1, X6)
  const hold = d ? heldOf({ bill: b, draft: d }, { me }) : null, heldAtFile = !!hold && st?.base === 'ready';
  const took = mem.took && mem.took.key === key && d?.status === 'draft' ? mem.took.at : null;   // taken back in this tab, and still not sent again
  return { b, h, d, st, step, bs, key, me, due, clockOf, planned, hold, heldAtFile, took, writer: d ? writerOf({ draft: d }) : null, cancelled: h.status === 'cancelled' || !st,
    held: !!step && (step.kind !== 'stale' || !!bs?.whose?.you),   // a "check testimony" step acts only where the stage is the person's own
    past: ms(h.scheduled_at) <= Date.now() };
}

// ---- the header: the bill, its position, the hearing in one line, and the due box ----
const LABEL_BY = { 'not-started': 'Send for approval by', writing: 'Send for approval by', 'sent-back': 'Resubmit by', approval: 'Approve by', second: 'Second look by', ready: 'File by' };
function hearingLine(m) {
  const { h } = m, code = codesOf(h.committee).join('/'), room = roomName(h.room);
  if (h.status === 'cancelled') return `${cmte(h.committee)} (${code}) cancelled this hearing. No new date yet.`;
  return `${cmte(h.committee)} (${code}) ${m.past ? 'heard' : 'hears'} it ${dayTime(h.scheduled_at)}${room ? ` in ${room}` : ''}.`;
}
// The due box of a letter that sits with someone else (R-431 re-score P1). At a hand-on stage (approval, second look, file) it is worded by
// who is looking: whoever holds the step (an approver, a stand-in in their window, the filer) keeps "Approve by" in its tone; everyone else
// (the writer who sent it, a teammate) reads a calm box, who has it and when they act, with staff7's waiting line under it (staff7/home.js
// waitingSheet), never an act-now box they cannot act on. Its time and words are the rule's (parts.js stepAt, stepWhen). A letter held at File
// keeps the rule's amber box for everyone (X2); one held while it waits for approval is still the approvers' to approve or send back (nobody
// has Check your testimony yet), so it reads as any waiting letter; a letter nobody holds keeps its own box (anyone may give it to someone).
// The write stages too (R-431 re-score P1, its check): after the writer takes a letter back, an approver read a coral "Send for approval now" over
// "Being written. Kevin or Patti is writing · due now" with only Open the letter to press; whoever is not writing it reads "With Kevin or Patti".
const SEND = ['send it for approval', 'sends it for approval'];
const HAND_ON = { 'not-started': SEND, writing: SEND, 'sent-back': ['resubmit it', 'resubmits it'], approval: ['approve', 'approves'], second: ['give it a second look', 'gives it a second look'], ready: ['file it', 'files it'] };
const WAIT_LINE = 'Nothing for you to do. It comes back to you if it needs you.';   // staff7's words (staff7/home.js waitingSheet)
function withWho(m) {   // who has the letter, when the box is the calm one; '' when it is not
  if (!HAND_ON[m.st.base] || (m.step && m.held) || m.bs?.whose?.you || m.bs?.nobody || m.heldAtFile) return '';
  const names = m.st.base === 'approval' ? approverLine(m.d, m.h, m.me).main : m.bs?.whose?.words || '';
  return names && !/\byou\b/i.test(names) ? names : '';
}
function withBox(m, names) {
  const c = m.clockOf, many = /,| or | and /.test(names), [them, one] = HAND_ON[m.st.base], at = stepAt(c), when = stepWhen(c, { me: m.me });
  // its own time still ahead: "They approve by today 11:00 AM"; else the rule's own words ("Due now: the Capitol's deadline is today 10:00 AM")
  const big = at != null && /^due (?!now)/.test(when) ? `${many ? 'They' : cap(names)} ${many ? them : one} by ${dayTime(at)}` : cap(when || 'No time set yet');
  return `<div class="due calm lt-with"><span>${esc(`With ${names}`)}</span><b>${esc(big)}</b><small>${esc(WAIT_LINE)}</small></div>`;
}
function head(m) {
  const { b, st, step, d } = m;
  let due = '', who = '';
  if (m.cancelled) due = '';
  else if (st.base === 'filed') due = `<div class="lt-done"><span>Filed</span><b>${esc(d?.filed_at ? cap(dayTime(d.filed_at)) : 'On record')}</b>${d?.filed_by ? `<i>by ${esc(nameOf(d.filed_by, m.me))}</i>` : ''}</div>`;
  else if (st.base === 'missed') due = `<div class="lt-done past"><span>The hearing started</span><b>${esc(cap(dayTime(m.h.scheduled_at)))}</b></div>`;
  else if (m.clockOf && (who = withWho(m))) due = withBox(m, who);
  else if (m.clockOf) due = dueBox(m.clockOf, m.clockOf.late || (m.clockOf.at != null && m.clockOf.at <= Date.now()) ? {} : { label: LABEL_BY[st.base] || 'Due' });
  // the kicker names the act and the committee, so this page and the bill's own page (the same h1) are told apart at a glance (R-430 review S3)
  const kick = `${step && m.held && !m.heldAtFile ? VERB[step.kind] || 'Testimony' : 'Testimony'} · ${cmte(m.h.committee)}`;   // a held letter is nobody's to file
  const hear = m.h.status !== 'cancelled' && (S.hearings || []).some(x => x.id === m.h.id) ? ` <a href="#/calendar/hearing/${encodeURIComponent(m.h.id)}">Open the hearing</a>` : '';   // Watch it live, the notice and "I'm going" live there (S8)
  return `<header class="lt-head"><div class="lt-id"><p class="kick">${esc(kick)}</p>
    <h1 class="page-h">${esc(nameOnly(b))} <span class="lt-no">· ${esc(noOnly(b))}</span></h1>
    <p class="lt-facts">${posPill(b)} <span>${esc(hearingLine(m))}</span>${hear} <a href="${esc(billRoute(b))}">Open the bill</a></p></div>${due}</header>`;
}

// ---- what is next for me, after I acted on this letter ----
function nextBlock(m, ctx) {
  if (!mem.did || mem.did.key !== m.key || (m.step && m.held)) return '';
  const open = ctx.steps().filter(isOffered), nx = homeRows(open)[0] || laterRows(open)[0], when = nx ? stepWhen(nx, { me: m.me }) : '';   // never a held File step (the rule)
  if (!nx) return `<div class="lt-next"><p class="kick">Next for you</p><p class="lt-next-t">Nothing else is waiting on you.</p><div class="acts">${btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' })}</div></div>`;
  const href = nx.href && /^(finish|publish)$/.test(nx.kind) ? ctx.place(nx.href) : '#/do/' + encodeURIComponent(nx.id);   // a new issue to finish or publish: its own page, #/issue/<id> (R-431)
  return `<div class="lt-next"><p class="kick">Next for you</p><p class="lt-next-t"><b>${esc(nx.verb)}</b> · ${esc(nx.name)}${nx.no ? ` <span class="bn-no">· ${esc(nx.no)}</span>` : ''}${when ? ` <span class="mut">· ${esc(when)}</span>` : ''}</p>
    <div class="acts">${btn({ label: `Next step: ${nx.verb}`, kind: 'filled', href })}${btn({ label: 'Go to Home', kind: 'link', href: '#/' })}</div></div>`;
}

/** page(route, ctx) -> { title, html, bind, name } or null (the frame then says the step is done, or that the page was not found) */
export function page(route, ctx) {
  let m; try { m = model(route, ctx); } catch (e) { console.error(e); m = null; }
  if (!m) return null;
  const path = route.hash.split('?')[0];
  const title = `${m.step && m.held && !m.heldAtFile ? VERB[m.step.kind] : 'Testimony'} · ${billText(m.b)}`;
  if (m.cancelled) {
    mem.hash = route.hash; mem.look = null;
    return { title, name: `the ${noOnly(m.b)} letter`, html: `<div class="wrap lt" data-letter="${esc(m.key)}">${backBar(ctx)}${head(m)}<section class="lt-pane">${quiet('This hearing was cancelled with no new date yet, so there is no letter to write for it.', { icon: 'calendar' })}
      <div class="acts">${btn({ label: 'Open the bill', kind: 'quiet', href: billRoute(m.b) })}</div></section></div>` };
  }
  const cur = m.st.stage, q = route.q.get('stage');
  if (route.hash !== mem.hash) {   // a letter page just opened: nothing is being looked back at, unless the link names a done stage (?stage=2)
    if (mem.did && mem.did.key !== m.key) mem.did = null;
    mem.look = q != null && /^[1-5]$/.test(q) && +q - 1 < cur ? { key: m.key, stage: +q - 1 } : null; mem.hash = route.hash; mem.open = '';
  }
  const view = mem.look && mem.look.key === m.key && mem.look.stage < cur ? mem.look.stage : cur;
  const steps = stepper(STAGES.map((label, i) => ({ label, href: `${path}?stage=${i + 1}` })), cur, { viewing: view, label: 'The letter’s stages' });
  const html = `<div class="wrap lt" data-letter="${esc(m.key)}" data-stage="${cur + 1}" data-view="${view + 1}" data-state="${esc(m.st.key)}"${m.step && m.held ? ' data-mine="1"' : ''}>${backBar(ctx)}${head(m)}${steps}
    <section class="lt-pane" aria-labelledby="ltH">${stageHtml(m, view, { ctx, mem, looking: view !== cur })}${view === cur ? nextBlock(m, ctx) : ''}</section></div>`;
  return { title, html, name: `the ${noOnly(m.b)} letter`, bind: root => bind(root, m, ctx, { path, looking: view !== cur }) };
}

// ---- the acts ----
// practice copy: the draft goes back exactly as it was (staff8 runs only in the practice copy, where a draft is an object in this tab's memory)
const snap = d => { const was = { ...d }; return () => { for (const k of Object.keys(d)) if (!(k in was)) Reflect.deleteProperty(d, k); Object.assign(d, was); }; };
const liveDraft = m => (m.d ? (S.drafts[m.b.id] || []).find(x => x.id === m.d.id) || m.d : null);
const stepOf = m => ({ ...(m.step || {}), id: m.step?.id || `t-${num(m.b)}-${m.h.id}`, bill: m.b, hearing: m.h, draft: liveDraft(m) });

function bind(root, m, ctx, { path, looking }) {
  const wrap = root.querySelector('.lt'); if (!wrap) return;
  // the toast stays clear of the foot wherever the foot is: pinned to the window's bottom, or at its own place once the page is scrolled to
  // its end. letter.css lifts the toast by --lt-foot-up (how far the foot's top is above the window's bottom); when the foot sits high
  // enough for the toast to fit under it, the toast keeps its usual place (data-clear).
  const footEl = wrap.querySelector('.lt-foot');
  if (footEl) {
    const tell = () => {
      if (!footEl.isConnected) { removeEventListener('scroll', tell); removeEventListener('resize', tell); return; }
      const r = footEl.getBoundingClientRect(), under = innerHeight - r.bottom;
      if (under >= (ctx.phone ? 160 : 112) || r.bottom <= 0) footEl.dataset.clear = '1'; else footEl.removeAttribute('data-clear');
      document.documentElement.style.setProperty('--lt-foot-up', `${Math.max(0, Math.ceil(innerHeight - r.top))}px`);
    };
    tell(); addEventListener('scroll', tell, { passive: true }); addEventListener('resize', tell);
    if (typeof ResizeObserver === 'function') new ResizeObserver(tell).observe(footEl);
  }
  const err = wrap.querySelector('#ltErr');
  const fail = e => { const t = (e && e.message) || 'It did not go. Try again.'; if (err) { err.textContent = t; err.hidden = false; } else ctx.toast(t); };
  const busy = (b, on) => { b.disabled = on; b.classList.toggle('is-loading', on); if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); };
  let going = false;
  // run(button, fn): one write at a time. A refusal because someone else acted first draws the page again from the data.
  const run = async (b, fn) => {
    if (going) return; going = true; if (err) err.hidden = true; busy(b, true);
    try { await fn(); } catch (e) { busy(b, false); going = false; if (e && e.raced) { ctx.toast(e.message); ctx.refresh(); } else fail(e); return; }
    going = false; ctx.refresh();
  };
  const did = kind => { mem.did = { key: m.key, kind }; };
  const undid = () => { mem.did = null; };

  // the stepper: a done stage has its own address (?stage=2), so the browser's Back returns to the stage the letter is at (R-430 review
  // WALKH-10). Going from one done stage to another takes its place in Back's trail, so looking around never piles pages up.
  const toNow = () => { if (ctx.backHref() === path) ctx.back(); else ctx.go(path, { replace: true }); };
  wrap.querySelector('.stepper')?.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const n = +new URLSearchParams(a.getAttribute('href').split('?')[1] || '').get('stage') - 1; if (!(n >= 0)) return;
    e.preventDefault(); if (n < m.st.stage) ctx.go(`${path}?stage=${n + 1}`, { replace: looking }); else toNow();
  });

  const box = wrap.querySelector('#ltBack'), note = wrap.querySelector('#ltNote'), bad = wrap.querySelector('#ltNoteErr');
  const showBack = (on, focus = true) => {
    if (!box) return; box.hidden = !on; wrap.querySelector('#ltActsA').hidden = on; wrap.querySelector('#ltActsB').hidden = !on;
    if (on) box.dataset.esc = '1'; else box.removeAttribute('data-esc');
    mem.open = on ? m.key : '';
    if (!focus) return;
    if (on) { box.scrollIntoView({ block: 'nearest' }); note.focus({ preventScroll: true }); } else wrap.querySelector('[data-act="back-open"]')?.focus();
  };
  note?.addEventListener('input', () => { mem.notes[m.key] = note.value; note.removeAttribute('aria-invalid'); if (bad) bad.hidden = true; });

  wrap.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const act = b.dataset.act, s = stepOf(m), d = s.draft, W = m.writer ? first(m.writer) : 'the writer';
    if (act === 'look-now') { if (looking && /[?&]stage=/.test(location.hash)) toNow(); else { mem.look = null; ctx.refresh(); } }
    else if (act === 'open-doc') {
      if (DEMO) ctx.toast('In the practice copy the letter does not open.'); else if (d?.doc_url) window.open(d.doc_url, '_blank', 'noopener');
    }
    else if (act === 'pdf') ctx.toast('In the practice copy the PDF does not download.');
    else if (act === 'capitol') {
      // the one exit (File's row 2): a new tab on the Capitol's own site and nowhere else; the practice copy opens nothing. The foot's
      // filled button is always "I filed it" (spec 6.4; R-431 fix round, WALKL-5), so nothing here redraws.
      if (DEMO) ctx.toast('In the practice copy the Capitol’s page does not open.');
      else { const url = capitolUrl(m.b); if (capitolOK(url)) window.open(url, '_blank', 'noopener'); else { fail(new Error('The Capitol’s page address could not be built for this bill.')); return; } }
    }
    else if (act === 'copy') {
      const text = b.dataset.copy, lab = b.querySelector('span'), hand = () => ctx.toast(`Copying is blocked in this browser. Select it instead: ${text}`);
      const done = () => { if (!lab) return; lab.textContent = 'Copied'; setTimeout(() => { if (lab.isConnected) lab.textContent = 'Copy'; }, 2000); };
      try { navigator.clipboard.writeText(text).then(done, hand); } catch { hand(); }
    }
    else if (act === 'start') run(b, async () => {   // makes the letter's Google Doc from HIPHI's template (the practice copy: a stand-in, a moment later)
      await DB.draftNow(m.h); ctx.toast('The letter’s Google Doc is made. Write it there.');
    });
    else if (act === 'send') run(b, async () => {
      const again = !!d?.review_note, u = await sendStep(s); mem.sent[m.key] = u; did('sent'); if (mem.took?.key === m.key) mem.took = null;
      ctx.toast(`${noOnly(m.b)} ${again ? 'resubmitted' : 'sent'} for approval.`,   // the toast names its bill (WALKH-7); it closes when the person goes to another page (frame.js draw)
        { undo: async () => { await undoSend(u); undid(); } });
    });
    else if (act === 'take-back') run(b, async () => {
      // the send cleared the approver's note; what it returned still holds it, so the letter goes back to the state it was sent from: the note
      // and the Resubmit step, as the toast's Undo does (R-430 review WALKH-5). After a reload the note is no longer known to this tab.
      const u = mem.sent[m.key], back = snap(d);
      await undoSend(u && u.draftId === d.id ? u : { billId: m.b.id, draftId: d.id, noteWas: d.review_note || null }); undid();
      mem.took = { key: m.key, at: Date.now() };   // the write stage says "You took it back today 9:00 AM." (R-431 re-score P6)
      ctx.toast('Taken back. You can change it and send it again.', { undo: () => { back(); if (mem.took?.key === m.key) mem.took = null; } });
    });
    else if (act === 'approve') run(b, async () => {
      const u = await approveStep(s); did('approved');
      ctx.toast(liveDraft(m)?.status === 'second_review' ? 'Approved. It goes on for a second look.' : `Approved. ${cap(W)} can file it now.`, { undo: async () => { await undoApprove(u); undid(); } });
    });
    else if (act === 'back-open') showBack(true);
    else if (act === 'back-cancel') { Reflect.deleteProperty(mem.notes, m.key); note.value = ''; showBack(false); }
    else if (act === 'back-send') {
      const text = (note?.value || '').trim();
      if (!text) { note.setAttribute('aria-invalid', 'true'); if (bad) bad.hidden = false; note.focus(); return; }
      run(b, async () => {
        // staff7 holds a send back for its 10 seconds; here it goes through at once and Undo puts the practice draft back exactly as it was
        const back = snap(d); await sendBackNow(s, text); Reflect.deleteProperty(mem.notes, m.key); did('back');
        ctx.toast(`Sent back to ${W}.`, { undo: () => { back(); mem.notes[m.key] = text; undid(); } });
      });
    }
    else if (act === 'file' || act === 'yes-filed') run(b, async () => {
      const u = await fileStep(s); did('filed');
      ctx.toast(act === 'file' ? 'Filed.' : 'Recorded: it was filed.', { undo: async () => { await undoFile(u); undid(); } });
    });
    else if (act === 'not-filed') run(b, async () => { await notFiledStep(s); did('recorded'); ctx.toast('Recorded: it was not filed.'); });   // one line on the bill's timeline; it cannot be taken off again
    else if (act === 'how') run(b, async () => {
      const v = b.dataset.how, was = goingIds(m.h).includes(m.me.id), on = v !== 'written', wasHow = mem.how[m.h.id];
      if (on !== was) await setGoing(m.h, on, m.me.id);
      if (v === 'zoom') mem.how[m.h.id] = 'zoom'; else Reflect.deleteProperty(mem.how, m.h.id);
      if (on !== was) ctx.toast(goingToast(m.h, on, m.me.id), { undo: async () => { await setGoing(m.h, was, m.me.id); if (wasHow) mem.how[m.h.id] = wasHow; else Reflect.deleteProperty(mem.how, m.h.id); } });
    });
  });
  // Escape closes the send-back note first (the frame leaves Escape alone while [data-esc] is on the page)
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape' && box && !box.hidden) { e.preventDefault(); e.stopPropagation(); showBack(false); } });
  if (box && (mem.notes[m.key] || mem.open === m.key)) { note.value = mem.notes[m.key] || ''; showBack(true, false); }   // Undo of a send back comes back with the words typed
}
