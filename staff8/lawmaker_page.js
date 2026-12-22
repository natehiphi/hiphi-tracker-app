// staff8 · Lawmakers (R-431 LAWMAKERS): one lawmaker's page (#/lawmaker/<id>), staff7/legislator.js in staff8's look.
// The page order is Nate's (R-398, 21 to 23 Nov): who they are and how to reach them on top (contacts compact; "the legislator page wastes a
// lot of space at the top with just contact info"), then the Mine · Everyone switch over "Now with <surname>" and "Our bills with them"
// (22 Nov: the view changes with who is looking, with the whole team's a tap away; the switch's words are R-409 FLOW-15's "Mine · Everyone"),
// then Notes ("Under Our bills", 23 Nov). Page style A, one column (23 Nov). Log a talk opens in place, one tap away (piece 14: "Both,
// reading first"). Where a lawmaker stands on each bill is set beside the bill, with Undo (legislator_stances, DB.setStance).
// Writes, each the same call staff7's page makes: DB.setStance (where they stand), DB.addLegNote (Log a talk, through lawmaker_notes.js).
// The practice-only extras (staffer, contact, cares about, Good to know) are memory only, with Undo, as staff7 keeps them.
// R-409 ENG-1 (a logged talk must show): live, a lawmaker's notes are loaded on the first look (DB.legNotes), so a saved talk appears; on the
// practice copy every note is already in memory and nothing is asked for.
// R-431 fix round, 8 Dec: WALKF-2, Log a talk lists "Now with them" first (the bills this page shows under "Now with <surname>"), then "Your
// bills with them", then "The team's other bills with them", each by name, and starts on the one bill now with them when there is one.
// WALKF-5: someone who leads none of the bills with them sees Everyone and the line under the switch says so; a pick they make is kept.
// CR-7: the groups of Our bills with them are labelled as Issues labels a list's groups (the small-capital kicker, " · N").
import { S, DB, DEMO } from '../staff6/data.js';
import { billRef, billByRef } from '../staff6/model.js';
import { askById } from '../staff7/ask_data.js';
import { esc, ic, btn, billName, posPill, quiet } from './parts.js';
import * as D from '../staff7/leg_data.js';
import { dateWords } from '../staff7/words.js';
import { lawPh, whoLine, cmteHref, seg, enc, firstName } from './lawmaker_parts.js';
import { notesHTML, talkFormHTML, keepTalk, readTalk, saveTalk, TALK, X, pinsOf, extras, today } from './lawmaker_notes.js';
import { loadLegInfo, hydrate, saveLegInfo, caresProblem } from './live.js';
import { on } from './switches.js';

const store = (k, v) => { try { if (v === undefined) return sessionStorage.getItem('law8.' + k); sessionStorage.setItem('law8.' + k, v); } catch { /* storage may be blocked */ } return null; };
// the page's state, kept for the tab; what is open resets when another lawmaker is opened (staff7/legislator.js:14, 138)
const P = { leg: null, view: store('view') === 'everyone' ? 'everyone' : 'mine', talk: false, stance: '', form: '', staff: false, all: false, lf: 'all', loading: false };
const billHref = b => '#/bill/' + enc(billRef(b));
const GROUPS = [['chair', 'Chairs the committee'], ['vice', 'Vice chair of the committee'], ['intro', 'Introduced it'], ['sit', 'In a committee they sit on']];

/** viewOf(l, me) -> { ob, none, view }: the viewer's bills with them and everyone's; someone who leads none sees Everyone */
export function viewOf(l, me) {
  const ob = D.ourBills(l, me), none = ob.yours === 0;
  return { ob, none, view: none ? 'everyone' : P.view };
}

// ------------------------------------------------------------------ the top: who they are, how to reach them
function headHTML(l) {
  const seats = D.seatsOf(l.id), lead = D.leaderTitle(l);
  const held = seats.filter(s => s.role !== 'member').map(s => `${s.role === 'chair' ? 'Chair' : 'Vice chair'} of <a href="${esc(cmteHref(s.committee))}">${esc(D.cname(s.committee))}</a>`);
  const mem = seats.filter(s => s.role === 'member').map(s => `<a href="${esc(cmteHref(s.committee))}">${esc(D.cname(s.committee))}</a>`);
  const seatLine = [lead ? esc(lead) : '', ...held, mem.length ? `Member of ${mem.join(', ')}` : ''].filter(Boolean).join(' · ');
  return `<header class="law-head">${lawPh(l, 'lg')}<div class="law-hm"><p class="kick">${esc(whoLine(l))}</p><h1 class="page-h" id="lawH1">${esc(l.name)}</h1>`
    + `${D.towns(l) ? `<p class="law-towns">${esc(D.towns(l))}</p>` : ''}${seatLine ? `<p class="law-seats">${seatLine}</p>` : ''}</div></header>`;
}
function contactHTML(l) {
  const call = l.phone ? btn({ label: `Call ${l.phone}`, kind: 'quiet', href: D.phoneHref(l), icon: 'phone', attrs: `aria-label="Call ${esc(l.name)} at ${esc(l.phone)}"` }) : '';
  const mail = l.email ? btn({ label: 'Email', kind: 'quiet', href: `mailto:${l.email}`, icon: 'mail', attrs: `aria-label="Email ${esc(l.name)}"` }) : '';
  const talk = P.talk ? '' : btn({ label: 'Log a talk', kind: 'filled', act: 'law-talk', icon: 'notebook-pen', id: 'lawTalkBtn' });
  const room = l.room ? `<span class="law-room">${ic('map-pin')}<span>Room ${esc(l.room)}</span></span>` : '';
  const none = !l.phone && !l.email ? `<span class="law-mut">No office phone or email on file.</span>` : '';
  const src = `<p class="law-src">Phone, email and room are from the Capitol’s records.${/^https?:\/\//.test(l.capitol_url || '') ? ` ${btn({ label: 'Their page on the Capitol site', kind: 'link', href: l.capitol_url, newTab: true })}` : ''}</p>`;
  return `<div class="law-acts">${talk}${call}${mail}${room}${none}</div>${extras() ? staffHTML(l) : ''}${src}`;
}
function staffHTML(l) {
  const st = X.staff[l.id];
  if (P.staff) {
    const s = st || {};
    return `<form class="law-form law-staffform" data-form="staff"><p class="law-fl">Their staffer for health</p><div class="law-f3">`
      + `<div class="law-f"><label for="lawSN">Name</label><input id="lawSN" type="text" value="${esc(s.name || '')}" autocomplete="off"></div>`
      + `<div class="law-f"><label for="lawSP">Phone</label><input id="lawSP" type="tel" value="${esc(s.phone || '')}" autocomplete="off"></div>`
      + `<div class="law-f"><label for="lawSE">Email</label><input id="lawSE" type="email" value="${esc(s.email || '')}" autocomplete="off"></div></div>`
      + `<p class="law-err" id="lawSErr" role="alert" hidden></p><div class="law-fb"><button class="btn quiet" type="submit">Save</button>${btn({ label: 'Cancel', kind: 'link', act: 'law-staff-x' })}</div></form>`;
  }
  const bits = st ? [`<b>${esc(st.name)}</b>`, st.phone ? `<a href="tel:${esc(st.phone.replace(/[^\d+]/g, ''))}">${esc(st.phone)}</a>` : '', st.email ? `<a href="mailto:${esc(st.email)}">Email</a>` : ''].filter(Boolean).join(' · ') : '<span class="law-mut">Not added yet.</span>';
  return `<p class="law-staff"><span class="law-k">Their staffer for health</span> <span>${bits}</span> ${btn({ label: st ? 'Change' : 'Add', kind: 'link', act: 'law-staff', attrs: `aria-label="${st ? 'Change' : 'Add'} their staffer for health"` })}</p>`;
}

// ------------------------------------------------------------------ Mine · Everyone, Now with them, Our bills with them
function switchHTML(l, me) {
  const { ob, none, view } = viewOf(l, me);
  return `<div class="law-sw"><span class="law-k" id="lawShowL">Showing</span>${seg([{ key: 'mine', label: 'Mine', count: ob.yours, on: view === 'mine', disabled: none }, { key: 'everyone', label: 'Everyone', count: ob.team, on: view === 'everyone' }], { label: 'Showing the bills', name: 'view' })}</div>`
    + (none ? `<p class="law-mut law-none">You lead none of the bills with them, so this shows the whole team’s.</p>` : '');
}
// R-431 re-score L4: the bill of the place the person came from (Back's place, the frame's trail): a step about a bill (an ask, a follow-up,
// a letter step), the chair's reply or the vice chair ask, a letter, a bill page. Log a talk starts on it when it is one of the bills with
// them (lawmaker_notes.js talkFormHTML), so a chair called from SB 11's ask is logged about SB 11 without a press.
export function cameFrom(ctx) {
  let h = ''; try { h = ctx.backHref ? String(ctx.backHref() || '') : ''; } catch { return []; }
  let p; try { p = h.replace(/^#\/?/, '').split('?')[0].split('/').filter(x => x !== '').map(decodeURIComponent); } catch { return []; }
  const [name, ...rest] = p, id = rest.join('/');
  if (name === 'bill') { const b = billByRef(/^\d{4}$/.test(rest[0] || '') ? rest.slice(0, 2).join('/') : rest[0] || ''); return b ? [b] : []; }
  if (name === 'do') { const s = ctx.step?.(id); return s ? [s.bill, ...(s.bills || []).map(x => x.bill), ...(s.members || []).map(x => x.bill)].filter(Boolean) : []; }
  if (name === 'ask' || name === 'vice' || name === 'give') { const a = askById(id); return a?.b ? [a.b] : []; }
  if (name === 'letter') { const b = (S.bills || []).find(x => String(x.id) === rest[0]); return b ? [b] : []; }
  return [];
}
// the bills under "Now with <surname>" as this person sees them now (Mine or Everyone); Log a talk lists them first (WALKF-2)
const nowBills = (l, me) => [...new Set(D.nowItems(l, viewOf(l, me).view === 'everyone' ? 'team' : 'yours', me).filter(it => it.kind !== 'followup' && it.b).map(it => it.b))];
function nowHTML(l, me, ctx) {
  const { view } = viewOf(l, me), team = view === 'everyone';
  // follow-ups are said once, in Notes, so they are not listed here (staff7/legislator.js:39)
  const items = D.nowItems(l, team ? 'team' : 'yours', me).filter(it => it.kind !== 'followup');
  const who = it => team ? ` · ${esc(it.kind === 'need' ? (it.who === 'No lead' ? 'Nobody leads it yet' : `${firstName(it.who)} leads it`) : `${firstName(it.who)} asked`)}` : '';
  const chair = D.seatsOf(l.id).find(s => s.role === 'chair')?.committee || '';
  const li = it => it.kind === 'ask'
    ? `<li><span class="law-ni">${ic('gavel')}</span><div><p>${billName(it.b, { href: billHref(it.b) })}</p><p class="law-mut">No answer yet to our ask for a hearing${who(it)}</p></div></li>`
    : `<li><span class="law-ni">${ic('clock')}</span><div><p>${billName(it.b, { href: billHref(it.b) })}</p><p class="law-mut">We support it, and it needs a hearing in ${esc(D.cfull(chair))} by <span class="nw">${esc(dateWords(it.by))}</span>${who(it)}</p><p>${btn({ label: 'Ask for a hearing', kind: 'link', href: ctx.place('#/ask/' + enc(it.askKey)) })}</p></div></li>`;
  return `<section class="law-sec" aria-labelledby="lawNowH"><h2 class="law-h2" id="lawNowH">Now with ${esc(D.surnameOf(l))}</h2>`
    + (items.length ? `<ul class="law-now">${items.map(li).join('')}</ul>` : quiet(`Nothing needs ${team ? 'the team' : 'you'} with them now.`)) + `</section>`;
}
function stanceCell(l, b) {
  const no = D.billLabel(b).no;
  if (P.stance === b.id) {
    return `<label class="law-k" for="lawSt">Where ${esc(D.surnameOf(l))} stands on ${esc(no)}</label><div class="law-stx"><select id="lawSt" data-stance-sel="${esc(b.id)}">${D.STANCE_OPTS.map(([v, t]) => `<option value="${v}"${D.stanceValue(l, b) === v ? ' selected' : ''}>${t}</option>`).join('')}</select>${btn({ label: 'Cancel', kind: 'link', act: 'law-stance-x' })}</div>`;
  }
  const v = D.stanceOf(l, b), set = v === 'Not known';
  return `<span class="law-k">Where they stand</span> <b class="law-sv${set ? ' unk' : ''}">${esc(v)}</b> ${btn({ label: set ? 'Set' : 'Change', kind: 'link', act: 'law-stance', attrs: `data-bill="${esc(b.id)}" aria-label="${set ? 'Set' : 'Change'} where ${esc(l.name)} stands on ${esc(no)}"` })}`;
}
function billsHTML(l, me) {
  const { ob, view } = viewOf(l, me), team = view === 'everyone';
  const groups = GROUPS.map(([k, w]) => [k, w, ob[k].filter(b => team || D.isYours(b, me))]).filter(g => g[2].length);
  const n = groups.reduce((a, g) => a + g[2].length, 0);
  const lead = b => { const w = D.leadName(b); return w === 'No lead' ? 'Nobody leads it yet' : D.isYours(b, me) ? 'You lead it' : `${firstName(w)} leads it`; };
  const rows = bs => bs.map(b => `<li class="law-b" data-bill="${esc(b.id)}"><div class="law-bm"><p class="law-bn">${billName(b, { href: billHref(b) })} ${posPill(b)}</p><p class="law-mut">${esc(D.whereWords(b))}${team ? ` · ${esc(lead(b))}` : ''}</p></div><div class="law-bs">${stanceCell(l, b)}</div></li>`).join('');
  const group = ([k, w, bs], i) => `<details class="law-bg" data-g="${k}"${i === 0 || bs.some(b => b.id === P.stance) ? ' open' : ''}><summary><h3 class="kick law-gh law-bgh">${esc(w)} <span class="law-n">· ${bs.length}</span></h3>${ic('chevron-down', 'chev')}</summary><ul class="law-bills">${rows(bs)}</ul></details>`;
  return `<section class="law-sec" aria-labelledby="lawBillsH"><h2 class="law-h2" id="lawBillsH" tabindex="-1">Our bills with them <span class="count">${n}</span></h2>`
    + (n ? groups.map(group).join('') : quiet(team ? 'No bill the team tracks is with them now.' : 'You lead none of the bills with them.')) + `</section>`;
}

/** lawmakerPane(l, ctx, { h1 }) -> { html, bind(el) }: the page for one lawmaker, drawn on its own (a phone) or beside the list */
export function lawmakerPane(l, ctx) {
  const me = ctx.me || S.me;
  if (P.leg !== l.id) { Object.assign(P, { leg: l.id, talk: !!(TALK[l.id]?.body || '').trim(), stance: '', form: '', staff: false, all: false, lf: 'all' }); }   // words typed before they left are still there (S-11)
  // log-talk (R-434, task T15): ?talk=1 is the bill page's Log a talk. It opens the form once per arrival: the mark is kept on this history
  // entry, so the minute's redraw, refresh(), Back to here, Cancel and Save never open it again, and pressing the link again (a new entry) does.
  // Words already typed stay, with the bill they were about; with no words, the bill the person came from is chosen.
  const linked = on('log-talk') && /[?&]talk=1(&|$)/.test(location.hash), arrive = linked && !history.state?.talkOpened;
  if (arrive) {
    try { history.replaceState({ ...(history.state || {}), talkOpened: 1 }, ''); } catch { /* it may open again on a redraw */ }
    P.talk = true; if (!(TALK[l.id]?.body || '').trim()) delete TALK[l.id];
  }
  // a bill the team does not track is not in "our bills", but the link says the talk is about it, so the list holds it
  const talkBills = () => { const now = nowBills(l, me), from = cameFrom(ctx); if (!linked) return { now, from };
    const have = new Set([...now, ...D.ourBills(l, me).all].map(b => String(b.id))); return { now: [...now, ...from.filter(b => !have.has(String(b.id)))], from }; };
  // R-409 ENG-1: live, this lawmaker's notes are read on the first look, so their talks (and one just saved) show; never on the practice copy
  if (!DEMO && !S.legNotes?.[l.id] && !P.loading) { P.loading = true; Promise.resolve().then(() => DB.legNotes(l.id)).then(() => { P.loading = false; ctx.refresh(); }, () => { P.loading = false; }); }
  // live (R-432): the team extras (migration 206) are read once; the page draws them in when the table answers, and never shows them when it is not there yet
  if (!DEMO) { loadLegInfo(() => ctx.refresh()); hydrate(X); }
  const html = `${headHTML(l)}${contactHTML(l)}<div id="lawTalkBox">${P.talk ? talkFormHTML(l, TALK[l.id], talkBills()) : ''}</div>`
    + `<div class="law-main">${switchHTML(l, me)}${nowHTML(l, me, ctx)}${billsHTML(l, me)}${P.loading ? quiet('Reading the team’s notes…', { icon: 'clock' }) : notesHTML(l, P)}</div>`;
  // after the frame's own focus on the heading and its scroll to the top: the form comes into view, and on a laptop the cursor is in "What was
  // said" (on a phone that would throw the keyboard over the form before the person has seen it)
  const show = el => requestAnimationFrame(() => { const f = el?.querySelector('#lawTalk'); if (!f) return;
    f.scrollIntoView({ block: ctx.phone ? 'start' : 'nearest' }); if (!ctx.phone) f.querySelector('#lawTalkBody')?.focus({ preventScroll: true }); });
  return { html, bind: el => { bindPane(el, l, ctx); if (arrive) show(el); } };
}

// ------------------------------------------------------------------ what the page does
function bindPane(el, l, ctx) {
  if (!el) return;
  // draw again in place (the frame keeps the scroll), then put the focus where the person's next step is
  const redo = sel => { ctx.refresh(); const e = sel && document.querySelector(sel); if (e) e.focus(); };
  const surname = D.surnameOf(l);
  const talkForm = () => el.querySelector('#lawTalk');
  const openTalk = () => { P.talk = true; redo('#lawTalkBody'); document.querySelector('#lawTalk')?.scrollIntoView?.({ block: 'nearest' }); };
  const closeTalk = () => { delete TALK[l.id]; P.talk = false; redo('#lawTalkBtn'); };
  // log-talk (R-434): after Save the person sees the talk where teammates will, in the Log; an older day can sit under "Show all", so that opens
  const showSaved = body => {
    const find = () => [...document.querySelectorAll('.law-notes .law-eb')].find(p => p.textContent === D.eCig(body))?.closest('.law-e');
    let row = find(); if (!row) { P.all = true; redo('#lawTalkBtn'); row = find(); }
    row?.scrollIntoView({ block: 'center' });   // the middle: the toast sits along the bottom
  };
  const closeForm = () => { const was = P.form; P.form = ''; redo(was === 'line' ? '[data-act="law-line"]' : was === 'cares' ? '[data-act="law-cares"]' : was === 'contact' ? '[data-act="law-contact"]' : '#lawNotesH'); };

  el.addEventListener('click', e => {
    const t = e.target.closest('button, a'); if (!t || !el.contains(t)) return;
    if (t.dataset.view) { if (t.disabled) return; P.view = t.dataset.view; store('view', P.view); redo(`[data-view="${P.view}"]`); return; }
    if (t.dataset.lf) { P.lf = t.dataset.lf; redo(`[data-lf="${P.lf}"]`); return; }
    if (t.dataset.kind) {   // the kind of talk: one tap, a second tap takes it off; kept with the words (no redraw, so nothing typed moves)
      const on = t.getAttribute('aria-pressed') === 'true';
      t.closest('.law-kind').querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-pressed', 'false'));
      t.setAttribute('aria-pressed', String(!on)); if (talkForm()) keepTalk(l, talkForm()); return;
    }
    const act = t.dataset.act || '';
    if (act === 'law-talk') { openTalk(); return; }
    if (act === 'law-talk-x') { closeTalk(); return; }
    if (act === 'law-stance') { P.stance = t.dataset.bill; redo('#lawSt'); return; }
    if (act === 'law-stance-x') { const id = P.stance; P.stance = ''; redo(`[data-act="law-stance"][data-bill="${CSS.escape(id)}"]`); return; }
    if (act === 'law-staff') { P.staff = true; redo('#lawSN'); return; }
    if (act === 'law-staff-x') { P.staff = false; redo('[data-act="law-staff"]'); return; }
    if (act === 'law-all') { P.all = !P.all; P.lf = 'all'; redo('[data-act="law-all"]'); return; }
    if (act === 'law-goto') { const h = document.getElementById('lawBillsH'); if (h) { h.scrollIntoView?.({ block: 'start' }); h.focus({ preventScroll: true }); } return; }
    if (act === 'law-line') { P.form = 'line'; redo('#lawLine'); return; }
    if (act === 'law-cares') { P.form = 'cares'; redo('#lawCareT'); return; }
    if (act === 'law-contact') { P.form = 'contact'; redo('#lawCt'); return; }
    if (act === 'law-form-x') { closeForm(); return; }
    if (act === 'law-pin-x') {
      const all = pinsOf(l), i = all.findIndex(p => p.id === t.dataset.id); if (i < 0) return;
      const [gone] = all.splice(i, 1);
      ctx.toast('Removed the line.', { undo: () => { all.splice(Math.min(i, all.length), 0, gone); } });
      redo('[data-act="law-line"]');
    }
  });

  // the details of the bills keep their own open state; the stance's select saves when it changes, with a 10-second Undo
  el.addEventListener('change', async e => {
    const st = e.target.closest('#lawSt'); if (!st) return;
    const b = (S.bills || []).find(x => x.id === st.dataset.stanceSel); if (!b) return;
    const prev = D.stanceValue(l, b), v = st.value, word = (D.STANCE_OPTS.find(x => x[0] === v) || [])[1] || v, no = D.billLabel(b).no;
    P.stance = '';
    try { await DB.setStance(b.id, l.id, { stance: v }); } catch { ctx.toast('It did not save. Try again.'); redo(`[data-act="law-stance"][data-bill="${CSS.escape(b.id)}"]`); return; }
    ctx.toast(`Saved: ${surname}, ${word} on ${no}.`, { undo: () => DB.setStance(b.id, l.id, { stance: prev }) });
    redo(`[data-act="law-stance"][data-bill="${CSS.escape(b.id)}"]`);
  });
  el.addEventListener('input', e => { const f = e.target.closest('#lawTalk'); if (f) keepTalk(l, f); });
  el.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (e.target.closest('#lawSt')) { e.preventDefault(); e.stopPropagation(); const id = P.stance; P.stance = ''; redo(`[data-act="law-stance"][data-bill="${CSS.escape(id)}"]`); return; }
    if (e.target.closest('#lawTalk')) { e.preventDefault(); e.stopPropagation(); closeTalk(); return; }
    if (e.target.closest('[data-form="staff"]')) { e.preventDefault(); e.stopPropagation(); P.staff = false; redo('[data-act="law-staff"]'); return; }
    if (e.target.closest('.law-notes [data-form]')) { e.preventDefault(); e.stopPropagation(); closeForm(); }
  });

  el.addEventListener('submit', async e => {
    const f = e.target.closest('form[data-form]'); if (!f) return;
    e.preventDefault();
    const kind = f.dataset.form, $ = id => f.querySelector('#' + id);
    if (kind === 'talk') {
      const d = readTalk(f), err = $('lawTalkErr'); err.hidden = true;
      if (!d.body.trim()) { err.textContent = 'Write what was said first.'; err.hidden = false; $('lawTalkBody').focus(); return; }
      if (d.date && d.date > today()) { err.textContent = 'A talk cannot be in the future. Pick today or an earlier day.'; err.hidden = false; $('lawTalkDate').focus(); return; }
      const sv = $('lawTalkSave'); sv.disabled = true; sv.setAttribute('aria-busy', 'true');
      try {
        const { undo, fuFailed } = await saveTalk(l, d, DB);
        P.talk = false; P.all = false; P.lf = 'all';
        ctx.toast(fuFailed ? `Saved the talk with ${surname}, but the follow-up date did not save.` : `Saved the talk with ${surname}.`, { undo: DEMO ? undo : null, ...(fuFailed ? { ms: 8000 } : {}) });
        redo('#lawTalkBtn');
        if (on('log-talk')) showSaved(d.body.trim());
      } catch (x) { sv.disabled = false; sv.removeAttribute('aria-busy'); err.textContent = (x && x.message) || 'It did not save. Try again.'; err.hidden = false; }
      return;
    }
    if (kind === 'staff') {
      const v = { name: $('lawSN').value.trim(), phone: $('lawSP').value.trim(), email: $('lawSE').value.trim() };
      if (!v.name) { const er = $('lawSErr'); er.textContent = 'Write the staffer’s name first.'; er.hidden = false; $('lawSN').focus(); return; }
      const was = X.staff[l.id], cols = s => ({ health_aide_name: s?.name || null, health_aide_phone: s?.phone || null, health_aide_email: s?.email || null });
      if (!DEMO) { try { await saveLegInfo(l.id, cols(v)); } catch (x) { const er = $('lawSErr'); er.textContent = (x && x.message) || 'It did not save. Try again.'; er.hidden = false; return; } }   // live: nothing shows as saved until the database has it (R-432)
      X.staff[l.id] = v; P.staff = false;
      const back = () => { if (was) X.staff[l.id] = was; else delete X.staff[l.id]; };
      ctx.toast(`Saved ${firstName(v.name)} as their staffer for health.`, { undo: async () => { if (!DEMO) { try { await saveLegInfo(l.id, cols(was)); } catch { ctx.toast('It could not be put back. Try again.'); return; } } back(); if (!DEMO) redo('[data-act="law-staff"]'); } });
      redo('[data-act="law-staff"]'); return;
    }
    if (kind === 'line') {
      const text = $('lawLine').value.trim().slice(0, 200); if (!text) { $('lawLine').focus(); return; }
      const all = pinsOf(l), row = { id: 'p' + Date.now(), text, who: S.me?.id, day: today() }; all.unshift(row); P.form = '';
      ctx.toast('Saved the line.', { undo: () => { const i = all.indexOf(row); if (i >= 0) all.splice(i, 1); } });
      redo('[data-act="law-line"]'); return;
    }
    if (kind === 'contact') {
      const was = X.contact[l.id], v = $('lawCt').value, idOf = n => (S.advocates || []).find(a => a.full_name === n)?.id ?? null;   // live keeps the teammate's id (owner_advocate_id)
      if (!DEMO) { try { await saveLegInfo(l.id, { owner_advocate_id: idOf(v) }); } catch (x) { ctx.toast((x && x.message) || 'It did not save. Try again.'); return; } }
      X.contact[l.id] = v; P.form = '';
      ctx.toast(v ? `${firstName(v)} keeps in touch with ${surname} now.` : `No one keeps in touch with ${surname} now.`, { undo: async () => { if (!DEMO) { try { await saveLegInfo(l.id, { owner_advocate_id: idOf(was || '') }); } catch { ctx.toast('It could not be put back. Try again.'); return; } } if (was === undefined) delete X.contact[l.id]; else X.contact[l.id] = was; if (!DEMO) redo('[data-act="law-contact"]'); } });
      redo('[data-act="law-contact"]'); return;
    }
    if (kind === 'cares') {
      const was = X.cares[l.id], v = { tags: $('lawCareT').value.split(',').map(x => x.trim()).filter(Boolean), text: $('lawCareN').value.trim() };
      const cols = c => ({ care_tags: c?.tags || [], care_line: c?.text || null });
      if (!DEMO) {
        const bad = caresProblem(v.tags, v.text); if (bad) { ctx.toast(bad); return; }
        try { await saveLegInfo(l.id, cols(v)); } catch (x) { ctx.toast((x && x.message) || 'It did not save. Try again.'); return; }
      }
      X.cares[l.id] = v; P.form = '';
      ctx.toast('Saved what they care about.', { undo: async () => { if (!DEMO) { try { await saveLegInfo(l.id, cols(was)); } catch { ctx.toast('It could not be put back. Try again.'); return; } } if (was) X.cares[l.id] = was; else delete X.cares[l.id]; if (!DEMO) redo('[data-act="law-cares"]'); } });
      redo('[data-act="law-cares"]');
    }
  });
}
