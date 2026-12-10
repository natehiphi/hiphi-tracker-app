// staff8 · Team's hand-off pages that Home and the ask page open (R-431):
//   #/give/<askKey>     give a chair ask to someone else (staff7/do_reply.js giveSheet, R-398 piece 5): one click on a person gives it,
//                       with a 10-second Undo. The write is staff7's own giveStep, and Undo is its undoRecord.
//   #/waiting/<id>      one row of Home's "Waiting on others" (staff7/home.js waitingSheet): who it waits on and by when, and, for testimony
//                       I sent that waits for its first approval, "Take it back" (staff7/take_back.js, R-413 B4; practice copy only, as there).
//   #/suggested/<id>    one row of Home's "Suggested" (staff7/home.js suggestedSheet): what it is and the page that does it. A follow-up with
//                       a supporter is done right here: the old app's Mark done with its Undo, and its Call and Email (staff6/today.js), since
//                       staff7 only pointed to the old app for it.
// Nothing here links to another app. The rows come from staff7/home.js homeModel, the same model Home reads.
import { S, DB } from '../staff6/data.js';
import { first, issueOf, hearingLine, stepsFor, homeRows, laterRows } from '../staff7/steps.js';
import { homeModel, waitText } from '../staff7/home.js';
import { askById, dayWords, whoWords } from '../staff7/ask_data.js';
import { giveStep, undoRecord } from '../staff7/do_reply.js';
import { undoSend } from '../staff7/do_write.js';   // Take it back is staff7's withdraw (take_back.js calls it), as the letter page's own Take it back is
import { backBar, btn, esc, ic, avatar, billName, timeLeft, stepWhen, isOffered, heldOf } from './parts.js';
import { enc, billHref, gonePage } from './team_kit.js';

// gave: ask key -> { title, sub }, the ask I just gave; followed: suggestion key -> { name, what }, the follow-up I just marked done.
// Each is shown at its own address until I leave it or press Undo.
const mem = { gave: Object.create(null), followed: Object.create(null) };

// ---------------------------------------------------------------------------------- Give this ask
const person = id => (S.advocates || []).find(a => a.id === id);
export function giveAskPage(rt, ctx) {
  const key = rt.parts.join('/'), a = askById(key), me = ctx.me, g = mem.gave[key];
  if (!a || a.ended) return gonePage(ctx, 'That ask is closed.', 'The hearing was set, the chair said no, or the bill stopped. Your open steps are on Home.', { title: 'Give this ask', home: true });
  const b = a.b, issue = issueOf(b), top = `${issue?.name ? `<p class="kick">${esc(issue.name)}</p>` : ''}`;
  if (g) return { title: 'Give this ask', name: 'the ask',
    html: `<div class="wrap reading team">${backBar(ctx)}<div class="team-done"><span class="team-tick">${ic('check')}</span><h1 class="page-h">${esc(g.title)}</h1><p class="team-bill">${billName(b, { href: billHref(b) })}</p><p class="team-p">${esc(g.sub)}</p>`
      + `${nextCard(ctx)}</div></div>` };
  const iss = (S.issues || []).find(i => i.id === issue?.id), led = new Set(S.assignments?.[b.id] || []), ownerId = iss?.owner_id;
  const people = (S.advocates || []).filter(x => x.is_active !== false && x.id !== a.holder);
  const sub = id => (led.has(id) && id === ownerId ? 'Leads this bill and this issue' : led.has(id) ? 'Leads this bill' : id === ownerId ? 'Leads this issue' : '');
  const leads = people.filter(x => sub(x.id)).sort((x, y) => (led.has(y.id) ? 1 : 0) - (led.has(x.id) ? 1 : 0)), rest = people.filter(x => !sub(x.id));
  const card = x => `<li><button class="team-who" type="button" data-to="${esc(x.id)}" aria-label="Give this ask to ${esc(first(x))}${sub(x.id) ? `, ${esc(sub(x.id).toLowerCase())}` : ''}">${avatar(x, { small: true })}`
    + `<span class="team-who-n"><b>${esc(x.id === me?.id ? 'You' : first(x))}</b>${sub(x.id) ? `<span class="team-who-l">${esc(sub(x.id))}</span>` : ''}</span><span class="team-who-go">${ic('chevron-right')}</span></button></li>`;
  const d = a.deadline && !a.deadline.missed ? a.deadline : null;
  const strip = d ? `<div class="team-due">${ic('clock')}<p><strong>Needs a hearing by ${esc(dayWords(String(d.date).slice(0, 10)))}</strong> <span>in ${d.days} ${d.days === 1 ? 'day' : 'days'}</span></p></div>` : '';
  const html = `<div class="wrap reading team">${backBar(ctx)}${top}<h1 class="page-h">Give this ask</h1><p class="team-bill">${billName(b, { href: billHref(b) })}</p>${strip}`
    + `<h2 class="team-h2" id="teamAskQ">Who should take this ask over?</h2><p class="team-fnote">Asked of ${esc(whoWords(a))}. Pick a person and it is theirs at once; Undo is there for 10 seconds.</p>`
    + `<ul class="team-pick" aria-labelledby="teamAskQ">${leads.map(card).join('')}${rest.map(card).join('')}</ul><p class="team-err" id="teamAskErr" role="alert" hidden></p></div>`;
  return { title: 'Give this ask', name: 'the ask', html, bind: root => {
    let busy = false, leaving = false;
    root.querySelectorAll('[data-to]').forEach(bt => bt.addEventListener('click', () => {
      const ask = askById(key); if (!ask || busy || leaving) return; busy = true;
      try {
        const to = bt.dataset.to, p = person(to), mine = to === S.me?.id, who = mine ? 'You' : first(p), before = ctx.backHref();
        const u = giveStep(ask, to), day = dayWords(ask.askedAt), chair = whoWords(ask);
        const title = `${who} ${mine ? 'have' : 'has'} this ask now.`;
        const words = { title, sub: mine ? `You wait on ${chair}’s reply to the ${day} email. If there is no reply, you get the step Follow up with the chair.`
          : `${who} waits on ${chair}’s reply to the ${day} email. If there is no reply, ${who} gets the step Follow up with the chair. In the practice copy no message is sent.` };
        const done = () => { mem.gave[key] = words; ctx.toast(title, { undo: async () => { await undoRecord(u); delete mem.gave[key]; }, ms: 10000 }); };
        // R-431 final fix F8: this page is often opened from the step the ask made for me (Follow up with the chair, Decide what next). Once the
        // ask is someone else's that step is gone, and Back would open "That step is done". So the done page takes the step's place in Back's
        // trail: Back goes where the step's Back went (Home, or the tab it was opened from). Back goes there first; the moment the frame has
        // drawn the step's address, this page replaces it, and is drawn again in the same moment, so the step's page is never seen.
        const was = /^#\/do\/([^?]+)/.exec(before);
        let sid = ''; try { sid = was ? decodeURIComponent(was[1]) : ''; } catch { sid = ''; }
        if (sid && !stepsFor(ctx.me).some(s => s.id === sid)) {
          leaving = true;
          let fired = false;
          const on = () => { fired = true; done(); if (location.hash === before) { ctx.go(rt.hash, { replace: true }); ctx.go(rt.hash); } };
          addEventListener('hashchange', on, { once: true });
          // Back never arrived (it always does; this is the safety net): the done page is drawn here instead, and nothing waits for a later page
          setTimeout(() => { if (!fired) { removeEventListener('hashchange', on); leaving = false; done(); ctx.refresh(); } }, 1500);
          ctx.back();
          return;
        }
        done(); ctx.refresh();
      } catch (e) { const err = root.querySelector('#teamAskErr'); if (err) { err.textContent = (e && e.message) || 'It did not save. Try again.'; err.hidden = false; } }
      finally { busy = false; }
    }));
  } };
}
// staff7's "Next step" on its done page (staff7/done.js: the first of homeRows, else of laterRows), in the look and words of the letter page's
// own "Next for you" (staff8/letter.js nextBlock): never a held File step (parts.js isOffered), its time in stepWhen's words. With nothing
// open, "Go to Home" alone.
function nextCard(ctx) {
  const open = ctx.steps().filter(isOffered), nx = homeRows(open)[0] || laterRows(open)[0], when = nx ? stepWhen(nx, { me: ctx.me }) : '';
  if (!nx) return `<div class="team-next"><p class="kick">Next for you</p><p class="team-next-t">Nothing else is waiting on you.</p><div class="acts">${btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' })}</div></div>`;
  const href = nx.href && /^(finish|publish)$/.test(nx.kind) ? ctx.place(nx.href) : '#/do/' + enc(nx.id);   // a new issue to finish or publish: its own page
  return `<div class="team-next"><p class="kick">Next for you</p><p class="team-next-t"><b>${esc(nx.verb)}</b> · ${esc(nx.name)}${nx.no ? ` <span class="bn-no">· ${esc(nx.no)}</span>` : ''}${when ? ` <span class="team-mut">· ${esc(when)}</span>` : ''}</p>`
    + `<div class="acts">${btn({ label: `Next step: ${nx.verb}`, kind: 'filled', href })}${btn({ label: 'Go to Home', kind: 'link', href: '#/' })}</div></div>`;
}
/** The "X has this ask now" and "Followed up with X." pages are for the visit that made them: leaving forgets them, so a later visit to a give
 *  address offers the people again */
addEventListener('hashchange', e => {
  const to = String(e.newURL || '');
  if (!to.includes('#/give/')) mem.gave = Object.create(null);
  if (!to.includes('#/suggested/')) mem.followed = Object.create(null);
});

// ---------------------------------------------------------------------------------- Waiting on others
export function waitingPage(rt, ctx) {
  const id = rt.parts.join('/'), m = homeModel(ctx.me, ctx.steps()), w = m.waiting.find(x => x.id === id);
  if (!w) return gonePage(ctx, 'That is not waiting on anyone now.', 'It may have been approved, sent back or taken back. Your open steps are on Home.', { title: 'Waiting on others', home: true });
  const letter = w.kind === 'letter' && w.b && w.h, hd = letter ? heldLetter(w, ctx.me) : null;
  if (hd && hd.who === 'you') return mineToCheck(ctx, w, hd);   // it waits on me, not on others: never "Waiting on …" to the checker
  const line = hd ? heldWait(w, hd) : w.kind === 'public' || w.kind === 'ask' ? w.line : waitText(w);
  // the heading is the bill's name as words (no staff8 page makes its h1 a link); the bill page is the quiet "Open the bill" beside the button
  const name = w.b ? billName(w.b) : esc(w.name || '');
  const take = canTakeBack(w, ctx.me);
  const open = (letter ? btn({ label: 'Open the testimony', kind: 'quiet', href: `#/letter/${enc(w.b.id)}/${enc(w.h.id)}` })
    : w.href ? btn({ label: w.kind === 'ask' ? 'Open the ask' : w.b ? 'Open its public words' : /^#\/issue\//.test(w.href) ? 'Open the issue' : 'Open it', kind: 'quiet', href: ctx.place(w.href) }) : '')
    + (w.b ? btn({ label: 'Open the bill', kind: 'link', href: billHref(w.b) }) : '');
  // staff7's order (R-413 fix): the testimony first, "Take it back" last, so the two are not crowded together
  const html = `<div class="wrap reading team">${backBar(ctx)}<p class="kick">Waiting on others</p><h1 class="page-h">${name}</h1><p class="lede">${esc(line)}</p>`
    + `${w.h ? `<p class="team-p">${esc(hearingLine(w.h))}</p>` : ''}<p class="team-p">Nothing for you to do. It comes back to you if it needs you.</p>`
    + `${open ? `<div class="acts">${open}</div>` : ''}`
    + `${take ? `<div class="team-takeback"><div class="acts">${btn({ label: 'Take it back', kind: 'quiet', id: 'teamTakeBack', icon: 'undo-2' })}</div><p class="team-fnote">You can change it and send it again. The approver is not told.</p></div>` : ''}</div>`;
  return { title: 'Waiting on others', name: 'the step', html, bind: root => bindTakeBack(root, ctx, w, id) };
}
// ---- a letter held for a position change (R-431 last pass, parts.js heldOf): an approved letter waits on whoever checks it, not on an approver
// (a letter still waiting for approval keeps its approver's words: its approval step stays offered, as in staff7). heldWait says it as
// staff7's waitText does, "Waiting on James to check it · needed in 59 min"; the checker themself is sent to the step instead (mineToCheck).
function heldLetter(w, me) {
  const hd = heldOf({ bill: w.b, draft: liveDraft(w) || w.d }, { me });
  return hd && !hd.hold?.waiting ? hd : null;
}
const needWords = at => (at == null ? '' : new Date(at).getTime() > Date.now() ? `needed in ${timeLeft(at)}` : `needed ${timeLeft(at)} ago`);   // staff7/home.js waitNeed
const heldWait = (w, hd) => `Waiting on ${hd.who} to check it${w.at != null ? ` · ${needWords(w.at)}` : ''}`;
// the checker opens the letter's waiting row (an old link, or a list that still has it): heldOf's line, and their own step, Check your testimony
function mineToCheck(ctx, w, hd) {
  const ck = ctx.steps().find(s => s.kind === 'check' && s.bill?.id === w.b.id && String(s.hearing?.id) === String(w.h.id));
  const go = ck ? btn({ label: 'Check your testimony', kind: 'filled', href: `#/do/${enc(ck.id)}` }) : btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' });
  return { title: 'Filing is held', name: 'the step', gone: true,
    html: `<div class="wrap reading team">${backBar(ctx)}<div class="msg"><h1>${esc(hd.line)}</h1><p>${esc(`${rowName(w)}: HIPHI’s position changed after this letter was approved. It waits on you, not on others.`)}</p><p class="msg-acts">${go}</p></div></div>` };
}
const rowName = w => `${w.name || ''}${w.no ? ` · ${w.no}` : ''}`;

// R-413 B4 (staff7/take_back.js): the sender takes back testimony that waits for its first approval (a second look keeps the first approval on
// the letter, so it is not offered then). Live too (R-432): it is DB.transition(..., 'withdraw'), the same testimony_transition call staff6's Withdraw
// makes (migrations 008 and 058: the sender, while the letter waits in review), so nothing new is needed on the database.
const liveDraft = w => (w.b && w.d ? (S.drafts?.[w.b.id] || []).find(x => String(x.id) === String(w.d.id)) || null : null);
function canTakeBack(w, me) {
  if (!w || w.kind !== 'letter' || !w.b || !w.h || !me) return false;
  const d = liveDraft(w); return !!d && d.status === 'review' && !!d.submitted_by && d.submitted_by === me.id;
}
function bindTakeBack(root, ctx, w, id) {
  const tb = root.querySelector('#teamTakeBack'); if (!tb) return;
  let busy = false;
  tb.addEventListener('click', async () => {
    const d = liveDraft(w); if (busy || !d || !canTakeBack(w, ctx.me)) return;
    busy = true; tb.disabled = true;
    const billId = w.b.id, hearingId = w.h.id, draftId = d.id;
    try { await undoSend({ billId, draftId, noteWas: d.review_note || null }); }   // staff7/take_back.js: the same take-back the send's Undo runs, pressed later
    catch (e) { busy = false; tb.disabled = false; ctx.toast((e && e.message) || 'It could not be taken back.', { ms: 6000 }); return; }
    // the letter is mine again: its page takes this one's place (this row is gone now, so Back skips it and goes where this page's Back went)
    ctx.go(`#/letter/${enc(billId)}/${enc(hearingId)}`, { replace: true });
    // Undo sends it again through the letter page's own send, the call staff7/do_write.js makes (DB.transition 'submit'), so the data layer hears
    // a send, never a copy put back in memory (R-431 review CODE-5). If it was sent again already, the toast says why nothing changed.
    ctx.toast('Taken back. You can change it and send it again.', { undo: async () => {
      try { await DB.transition(billId, draftId, 'submit'); }
      catch (e) { ctx.toast((e && e.message) || 'It could not be sent again. Open the testimony and send it from there.', { ms: 6000 }); return; }
      ctx.go(`#/waiting/${enc(id)}`, { replace: true });
    } });
  });
}

// ---------------------------------------------------------------------------------- Suggested
export function suggestedPage(rt, ctx) {
  const id = rt.parts.join('/'), did = mem.followed[id];
  if (did) return followedPage(ctx, did);
  const m = homeModel(ctx.me, ctx.steps()), x = m.suggested.find(y => y.id === id);
  if (!x) return gonePage(ctx, 'That suggestion is gone.', 'It may be done already. Your open steps are on Home.', { title: 'Suggested', home: true });
  const bill = x.b ? `<p class="team-bill">${billName(x.b, { href: billHref(x.b) })}</p>` : x.name ? `<p class="team-bill">${esc(x.name)}</p>` : '';
  const f = x.kind === 'followup' ? followupOf(id) : null;
  // each kind opens the page of this app that does it: the public ask and the public words in public mode, a teammate's question on the bill's
  // team notes; a follow-up with a supporter is marked done here, with the old app's Call and Email beside it
  const act = x.kind === 'rally' ? btn({ label: 'Write the public ask', kind: 'filled', href: ctx.place(x.href) })
    : x.kind === 'publicwrite' ? btn({ label: 'Open Public words', kind: 'filled', href: ctx.place(x.href || '#/public') })
    : x.kind === 'reply' && x.b ? btn({ label: 'Answer in the bill’s team notes', kind: 'filled', href: billHref(x.b) })
    : f ? btn({ label: 'Mark done', kind: 'filled', id: 'teamFuDone' }) + reach(f)
    : x.href ? btn({ label: 'Open it', kind: 'filled', href: ctx.place(x.href) }) : '';
  const html = `<div class="wrap reading team">${backBar(ctx)}<p class="kick">Suggested</p><h1 class="page-h">${esc(x.verb)}</h1>${bill}<p class="lede">${esc(x.text || '')}</p>${act ? `<div class="acts">${act}</div>` : ''}</div>`;
  return { title: x.verb || 'Suggested', name: 'the suggestion', html, bind: root => bindFollowup(root, ctx, id, f) };
}
// A follow-up with a supporter: the record behind Home's row "fu:<id>" (staff6/today5.js todayItems), the supporter's name as Home says it, and
// the old app's Call and Email (staff6/today.js, the follow-up row; the phone and the mail app open them, nothing is sent from here)
const followupOf = key => { const k = /^fu:(.+)$/.exec(String(key)); return k ? (S.followups || []).find(f => String(f.id) === k[1] && !f.done_at) || null : null; };
const supporterName = f => { const p = f.person || {}; return p.name || p.email || 'a supporter'; };
function reach(f) {
  const p = f.person || {}, who = supporterName(f), tel = String(p.phone || '').replace(/[^\d+]/g, '');
  return (tel ? btn({ label: 'Call', kind: 'quiet', icon: 'phone', href: `tel:${tel}`, attrs: `aria-label="Call ${esc(who)}"` }) : '')
    + (p.email ? btn({ label: 'Email', kind: 'quiet', icon: 'mail', href: `mailto:${p.email}`, attrs: `aria-label="Email ${esc(who)}"` }) : '');
}
// the follow-up I just marked done, at its own address until I leave it (as Give this ask's done page)
const followedPage = (ctx, d) => ({ title: 'Follow-up done', name: 'the suggestion',
  html: `<div class="wrap reading team">${backBar(ctx)}<div class="team-done"><span class="team-tick">${ic('check')}</span><h1 class="page-h">${esc(`Followed up with ${d.name}.`)}</h1>`
    + `${d.what ? `<p class="lede">${esc(d.what)}</p>` : ''}<p class="team-p">It is off your list on Home.</p><div class="acts">${btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' })}</div></div></div>` });
function bindFollowup(root, ctx, id, f) {
  const b = root.querySelector('#teamFuDone'); if (!b || !f) return;
  b.addEventListener('click', async () => {
    if (b.disabled) return; b.disabled = true;
    const here = location.hash;
    try { await DB.doneFollowup(f.id); }   // the old app's own Mark done on this row (staff6/today.js ACTS.fu), so the live switch needs nothing new
    catch (e) { b.disabled = false; ctx.toast((e && e.message) || 'It did not save. Try again.', { ms: 6000 }); return; }
    mem.followed[id] = { name: supporterName(f), what: f.what || '' };
    // there is no "not done" call, so Undo adds the same follow-up back, as the old app does; it returns under a new key, and this page follows it
    ctx.toast('Follow-up done.', { undo: async () => {
      await DB.addFollowup(f.person_id, f.advocate_id, f.what, f.due); delete mem.followed[id];
      const nf = [...(S.followups || [])].reverse().find(y => !y.done_at && y.person_id === f.person_id && y.advocate_id === f.advocate_id && y.what === f.what);
      if (nf && location.hash === here) ctx.go(`#/suggested/${enc('fu:' + nf.id)}`, { replace: true });
    }, ms: 10000 });
    ctx.refresh();
  });
}
