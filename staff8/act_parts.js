// staff8/act_parts.js · owner: the Other steps builder (R-430 spec section 7). What the act pages share: their head (the letter page's:
// a kicker, the bill's name and number, the position, the due box), the email with "Open in my mail app" then "Did you send it?", the
// done state that says what is next, and the page's memory (the words typed, which footer shows, what was just done).
import { S, DEMO } from '../staff6/data.js';
import { codesOf } from '../staff6/model.js';
import { homeRows, laterRows, cmteWords } from '../staff7/steps.js';
import { plain, legOf, cfull } from '../staff7/leg_data.js';
import { linkOf, TOO_LONG } from '../staff7/do_ask.js';
import { wireToast as wire7 } from '../staff7/parts.js';
import { esc, btn, ic, box, backBar, isOffered } from './parts.js';

export const enc = encodeURIComponent;
export const names = l => l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
export const firstOf = a => String(a?.full_name || '').split(' ')[0] || 'Someone';
/** "House Water and Land with House Public Safety (WAL/PBS)": the committee in words ("and", never "&"), its code after it */
export const cmte = code => `${plain(cmteWords(code))} (${code})`;
export const cmteOnly = code => plain(cmteWords(code));
export const daysWords = n => n == null ? '' : n <= 0 ? 'today' : n === 1 ? 'in 1 day' : `in ${n} days`;

// ---------------------------------------------------------------------------------- memory
// The words typed into an email and which footer shows are kept for the tab (a reload or Back keeps them, as staff7's S-11); what was
// just done lives only in this page's memory, with its Undo.
const SK = 'hiphi8_act';
const mk = () => Object.create(null);   // keyed by step ids and ask keys: any name must be an ordinary key
const saved = (() => { try { return JSON.parse(sessionStorage.getItem(SK)) || {}; } catch { return {}; } })();
export const mem = { mail: Object.assign(mk(), saved.mail), stage: Object.assign(mk(), saved.stage), done: mk(), busy: new Set() };
const keep = () => { try { sessionStorage.setItem(SK, JSON.stringify({ mail: mem.mail, stage: mem.stage })); } catch { /* it still works in memory */ } };
export const setMail = (k, v) => { mem.mail[k] = v; keep(); };
export const setStage = (k, n) => { if (n === 2) mem.stage[k] = 2; else delete mem.stage[k]; keep(); };
const forget = k => { delete mem.mail[k]; delete mem.stage[k]; keep(); };
/** sweep(key): this page is being drawn. A done state belongs to its own page: leaving that page forgets the email typed for it, and a
 *  done state that only stood in for a sheet still there (the chair's reply) goes. A step's done state stays, so Back finds it again. */
export function sweep(key) {
  for (const k of Object.keys(mem.done)) if (k !== key) { const d = mem.done[k]; if (d.mailKey) forget(d.mailKey); if (!d.keep) delete mem.done[k]; }
}

// ---------------------------------------------------------------------------------- the head
const nw = h => h.replace(/\b(e-cigarettes?)\b/gi, '<span class="act-nw">$1</span>');
/** head({ kicker, title, no, sub, due }): the top of every act page, as the letter page's. sub and due are html. */
export const head = ({ kicker, title, no = '', sub = '', due = '' }) =>
  `<header class="act-h"><div class="act-ht"><p class="kick">${esc(kicker)}</p><h1 class="page-h">${nw(esc(title))}${no ? ` <em>${esc(no)}</em>` : ''}</h1>${sub ? `<p class="act-sub">${sub}</p>` : ''}</div>${due}</header>`;
/** dayBox: the due box (base.css .due) for a step whose time is a day, not a time: "Needs a hearing by / Mon, Mar 30 / in 14 days".
 *  parts.js dueBox always prints a time of day, which a committee deadline does not have. */
export const dayBox = ({ head: h, big, sub = '', small = '', tone = 'calm' }) =>
  `<div class="due ${tone}"><span>${esc(h)}</span><b>${esc(big)}</b>${sub ? `<i>${esc(sub)}</i>` : ''}${small ? `<small>${esc(small)}</small>` : ''}</div>`;
/** the body: the sentence that says why (left, first), the side (who, which bills), the work (the email, the choice) and its footer */
export const body = ({ lede = '', side = '', main = '' }) => `<div class="act-body${side ? '' : ' one'}"><div class="act-lede">${lede}</div>${side ? `<div class="act-side">${side}</div>` : ''}<div class="act-main">${main}</div></div>`;

/** sbox(title, html): parts.js box() with this page's own h2 (the part's own level-2 heading is the 28px page size, too loud in a side box) */
export const sbox = (title, html) => box('', `<h2 class="act-sh">${esc(title)}</h2>${html}`);

// ---------------------------------------------------------------------------------- the people asked
const title7 = l => (l.chamber === 'S' ? 'Sen. ' : 'Rep. ') + l.name;
// which of the committee's seats this legislator holds there: "Chair, House Water and Land"
const RANK = { chair: 0, vice_chair: 1 };   // a chair of one committee and a member of the other: the chair's seat is the one that matters here
const seatIn = (l, code, role) => { const m = (S.committeeMembers || []).filter(x => String(x.legislator_id) === String(l.id) && codesOf(code).includes(x.committee) && (!role || x.role === role)).sort((x, y) => (RANK[x.role] ?? 2) - (RANK[y.role] ?? 2))[0];
  return m ? `${m.role === 'chair' ? 'Chair' : m.role === 'vice_chair' ? 'Vice chair' : 'Member'}, ${cfull(m.committee)}` : ''; };
/** peopleBox(title, ids, code, note): the chairs (or the vice chair) with their seat, office, phone and email: the quiet pair, never a button.
 *  Each name opens the lawmaker's own page in staff8 (#/lawmaker/<id>, R-431), as staff7's ask page links each chair to theirs
 *  (staff7/do_ask.js chairBlock) and as the Calendar's committee names do. */
export function peopleBox(title, ids, code, { note = '' } = {}) {
  const ls = [...new Set(ids.map(String))].map(legOf).filter(Boolean);
  if (!ls.length) return sbox(title, `<p class="act-quiet">No one is listed for ${esc(cmteOnly(code))} yet.</p>`);
  const one = l => { const tel = String(l.phone || '').trim(), mail = String(l.email || '').trim();
    return `<li class="act-who"><a class="act-nm" href="#/lawmaker/${esc(enc(l.id))}"><b>${esc(title7(l))}</b></a>${seatIn(l, code) ? `<span>${esc(seatIn(l, code))}</span>` : ''}${l.room ? `<span>Room ${esc(l.room)}</span>` : ''}`
      + `${tel || mail ? `<span class="act-reach">${tel ? `<a href="tel:${esc(tel.replace(/[^\d+]/g, ''))}">${ic('phone')}${esc(tel)}</a>` : ''}${mail ? `<span class="act-ad">${ic('mail')}${esc(mail)}</span>` : ''}</span>` : ''}</li>`; };
  return sbox(title, `<ul class="act-people">${ls.map(one).join('')}</ul>${note ? `<p class="act-quiet">${esc(note)}</p>` : ''}`);
}

// ---------------------------------------------------------------------------------- the email: the app writes it, the person may change it, sends it from their own mail, and says so here
/** mailBlock(m, dr, { title, phones }): To, Subject and Message. m: { to, who? } from staff7's mail functions; dr: the words to show. */
export function mailBlock(m, dr, { title = 'Your email', who = '', phones = '' } = {}) {
  const to = m.to.split(',').filter(Boolean);
  return `<section class="act-mail" aria-labelledby="mailH"><h2 class="act-sh" id="mailH">${esc(title)}</h2>`
    + `<p class="act-to"><span class="act-lab">To</span><span>${who ? `<b>${esc(who)}</b> ` : ''}<span class="act-ad">${esc(to.join(', '))}</span></span></p>`
    + (phones ? `<p class="act-to"><span class="act-lab">Or call</span><span>${phones}</span></p>` : '')
    + `<p class="act-field"><label class="act-lab" for="mailSubj">Subject</label><input type="text" id="mailSubj" value="${esc(dr.subject)}" autocomplete="off" spellcheck="true"></p>`
    + `<p class="act-field"><label class="act-lab" for="mailBody">Message</label><textarea id="mailBody" rows="10" spellcheck="true">${esc(dr.body)}</textarea></p>`
    + `<p class="act-hint">You can change the words before it opens.</p></section>`;
}
/** the footer under the email: "Open in my mail app" (the one filled button), then "Did you send it?" once it has opened */
export function mailFoot({ stage = 1, ok = true, long = false, extra = '', none = 'No email is listed for them yet.' } = {}) {
  if (!ok) return `<div class="act-foot" id="mailFoot">${btn({ label: 'Open in my mail app', kind: 'filled', icon: 'mail', disabled: true })}${extra}<p class="act-note">${esc(none)}</p></div>`;
  if (stage === 2) return `<div class="act-foot act-ask" id="mailFoot" role="group" aria-labelledby="sentQ"><p class="act-q" id="sentQ">Did you send it?</p>${btn({ label: 'Yes, sent', kind: 'filled', id: 'mailYes' })}${btn({ label: 'Not yet', kind: 'quiet', id: 'mailNo' })}</div>`;
  return `<div class="act-foot" id="mailFoot">${btn({ label: long ? 'Copy the message' : 'Open in my mail app', kind: 'filled', icon: long ? 'copy' : 'mail', id: 'mailOpen' })}${extra}`
    + `<p class="act-note">${long ? 'It is too long for some mail apps: paste it into your mail.' : 'It opens your own mail. You send it from there.'} ${btn({ label: 'I already sent it', kind: 'link', id: 'mailAlready' })}</p></div>`;
}
export const errLine = () => '<p class="act-err" id="actErr" role="alert" hidden></p>';

/** bindMail(root, { ctx, key, m, record, finish, foot }): typing is kept; Open in my mail app (in the practice copy it opens nothing) asks
 *  Did you send it?; Yes, sent records it with `record()` and hands the result to `finish(u, before)`. foot(stage, long) draws the footer. */
export function bindMail(root, { ctx, key, m, record, finish, foot }) {
  const slot = root.querySelector('#footSlot'), err = root.querySelector('#actErr'), ta = root.querySelector('#mailBody'), sj = root.querySelector('#mailSubj');
  const cur = () => ({ subject: sj ? sj.value : '', body: ta ? ta.value : '' });
  const isLong = () => !!m && linkOf(m, cur()).length > TOO_LONG;
  // the message grows with its words, so the page scrolls and the field never holds a second scrollbar
  const fit = () => { if (!ta) return; ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + ta.offsetHeight - ta.clientHeight}px`; };
  let long = isLong();
  const draw = focus => { slot.innerHTML = foot(mem.stage[key] || 1, long); wire(); if (focus) root.querySelector(focus)?.focus(); };
  const typed = () => { setMail(key, cur()); fit(); if ((mem.stage[key] || 1) !== 2 && isLong() !== long) { long = isLong(); draw(); } };
  if (ta) { fit(); ta.addEventListener('input', typed); document.fonts?.ready?.then(fit); }
  if (sj) sj.addEventListener('input', typed);
  const fail = e => { err.textContent = (e && e.message) || 'It did not save. Try again.'; err.hidden = false; };
  function wire() {
    err.hidden = true;
    const open = root.querySelector('#mailOpen'), yes = root.querySelector('#mailYes'), no = root.querySelector('#mailNo'), already = root.querySelector('#mailAlready');
    open?.addEventListener('click', () => {
      if (DEMO) { setStage(key, 2); draw('#mailYes'); ctx.toast(long ? 'In the practice copy nothing is copied.' : 'In the practice copy your mail app does not open.'); return; }
      if (long) { navigator.clipboard?.writeText(cur().body).then(() => { setStage(key, 2); draw('#mailYes'); }, () => fail(new Error('Copying is blocked in this browser. Select the message and copy it by hand.'))); return; }
      const a = document.createElement('a'); a.href = linkOf(m, cur()); a.target = '_blank'; a.rel = 'noopener'; a.click();   // the mail app or a new tab: this page stays
      setStage(key, 2); draw('#mailYes');
    });
    already?.addEventListener('click', () => { setStage(key, 2); draw('#mailYes'); });
    no?.addEventListener('click', () => { setStage(key, 1); draw('#mailOpen'); });
    yes?.addEventListener('click', async () => {
      if (mem.busy.has(key)) return; mem.busy.add(key); err.hidden = true;
      yes.disabled = true; yes.classList.add('is-loading'); yes.setAttribute('aria-busy', 'true'); yes.querySelector('span').textContent = 'Saving';
      try { finish(await record()); }
      catch (e) { yes.disabled = false; yes.classList.remove('is-loading'); yes.removeAttribute('aria-busy'); yes.querySelector('span').textContent = 'Yes, sent'; fail(e); yes.focus(); }
      finally { mem.busy.delete(key); }
    });
  }
  wire();
}

// ---------------------------------------------------------------------------------- done
/** finish(ctx, key, rec, words): the step is done. Its done state shows on its own page (or rec.go opens the next one), and the toast says
 *  `words` with Undo for 10 seconds. rec: { head, title, sub, more, reverse, undo, undone, keep, mailKey, name, go }. rec.undo() takes the
 *  data back (staff7's own undo call); then the step shows again. rec.reverse: a link on the done state that does the same, while it shows. */
export function finish(ctx, key, rec, words) {
  const undo = rec.undo ? async () => {
    await rec.undo(); delete mem.done[key];
    if (rec.mailKey) setStage(rec.mailKey, 1);
    ctx.toast(rec.undone || 'Put back. Nothing was recorded.');
  } : null;
  mem.done[key] = { ...rec, undoNow: undo };
  if (rec.go) goFresh(ctx, rec.go); else ctx.refresh();
  if (words) ctx.toast(words, { undo });
}
/** goFresh(ctx, hash, opts): open a page right after a change. The frame keeps the open steps until refresh() or the minute and go() does
 *  not clear them, so the new page would be drawn from the steps as they were before the change. This draws it again at once with fresh
 *  ones, in the same event (nothing is painted between), and puts the focus back on its heading as the frame's own draw did. */
export function goFresh(ctx, hash, opts) {
  if ((location.hash || '#/') === hash) { ctx.refresh(); return; }
  addEventListener('hashchange', () => fresh(ctx), { once: true });   // added after the frame's own listener, so it runs after its draw
  ctx.go(hash, opts);
}
export function fresh(ctx) {
  ctx.refresh();
  const a = document.activeElement;
  if (!a || a === document.body) [...document.querySelectorAll('main h1')].find(h => h.getClientRects().length)?.focus({ preventScroll: true });
}
/** donePage(ctx, key) -> the page of a step just done: its head, a green check, what happened and what is next (the next step, the one filled button) */
export function donePage(ctx, key) {
  const d = mem.done[key]; if (!d) return null;
  const open = ctx.steps().filter(isOffered), nx = homeRows(open)[0] || laterRows(open)[0];   // never a held File step (parts.js isOffered, R-431)
  const go = nx ? (nx.href && /^(finish|publish)$/.test(nx.kind) ? ctx.place(nx.href) : `#/do/${enc(nx.id)}`) : '';   // a new issue: its own page in staff8 (R-431)
  const next = d.next != null ? d.next : nx
    ? `<p class="kick">Next up</p>${btn({ label: nx.verb, kind: 'filled', href: go, icon: 'arrow-right' })}<p class="act-nx">${esc(nx.name)}${nx.no ? ` <span class="bn-no">· ${esc(nx.no)}</span>` : ''}</p>`
    : `<p class="act-nx">Nothing else needs you right now.</p>${btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' })}`;
  const html = `<div class="wrap act act-isdone">${backBar(ctx)}${head(d.head)}`
    + `<section class="act-done" aria-labelledby="doneH"><div class="act-tick">${ic('check')}</div><h2 id="doneH">${esc(d.title)}</h2>${d.sub ? `<p class="act-dsub">${esc(d.sub)}</p>` : ''}${d.more || ''}`
    + `${d.reverse && d.undoNow ? `<p class="act-rev">${btn({ label: d.reverse, kind: 'link', id: 'actReverse' })}</p>` : ''}<div class="act-next">${next}</div></section></div>`;
  return { title: d.title.replace(/\.$/, ''), name: d.name, html, bind(root) {
    root.querySelector('#actReverse')?.addEventListener('click', async ev => {
      const b = ev.currentTarget; b.disabled = true;
      try { await d.undoNow(); } catch (e) { b.disabled = false; ctx.toast((e && e.message) || 'It could not be undone.'); return; }
      ctx.refresh();
    });
  } };
}

// ---------------------------------------------------------------------------------- staff7's own toast, caught
// A few staff7 handlers keep their data change (and its Undo) to themselves and say it in staff7's toast (staff7/parts.js), which staff8
// does not draw. While one runs, a hidden stand-in with staff7's toast ids sits first in the page, so staff7's toast and its Undo land
// there; done() takes it away (the frame's own toast is shadowed only until then) and hands back the words and Undo.
export function catch7() {
  const box7 = document.createElement('div'); box7.hidden = true;
  box7.innerHTML = '<div id="toast"><span id="toastMsg"></span><button type="button" id="toastUndo" hidden></button></div>';
  document.body.prepend(box7); wire7();   // staff7's Undo handler goes on the stand-in's button
  const msg = box7.querySelector('#toastMsg'), ub = box7.querySelector('#toastUndo');
  return { box: box7, done() { box7.remove(); return { text: msg.textContent || '', undo: ub.hidden ? null : () => ub.click() }; } };
}
