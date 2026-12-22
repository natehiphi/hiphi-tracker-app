// staff8/act_ask.js · owner: the Other steps builder (R-430 spec section 7). The asks to a chair: Ask for a hearing (staff7/do_ask.js),
// Follow up with the chair, Decide what next and Ask the vice chair (do_followup.js), and the chair's reply (do_reply.js). The emails, the
// records and their Undo are staff7's own calls; this file draws them in staff8's look, one filled button each, and says what is next.
import { S, DB, DEMO, advocate } from '../staff6/data.js';
import { billRoute, billRef, chairIdsOf, chairMail } from '../staff6/model.js';
import { memoKey, billName, billNo, dayTime } from '../staff7/steps.js';
import { askById, askKey, dayWords, ymd, followTargets, phoneOf, companionAhead, viceIdsOf, setLeft, askedSentence, whoWords, WAIT_DAYS } from '../staff7/ask_data.js';
import { mailFor, askStep, undoAsk, linkOf, TOO_LONG } from '../staff7/do_ask.js';
import { followMail, viceMail, recordFollow, recordVice } from '../staff7/do_followup.js';
import { recordStep, undoRecord } from '../staff7/do_reply.js';
import { esc, btn, ic, posPill, dueBox, card, backBar, box, billName as billHTML } from './parts.js';
import { enc, names, firstOf, cmte, cmteOnly, daysWords, mem, head, dayBox, body, peopleBox, mailBlock, mailFoot, errLine, bindMail, finish, donePage, goFresh, sbox } from './act_parts.js';
import { legOf } from '../staff7/leg_data.js';
import { latestTalk, talkWhen } from './lawmaker_notes.js';

const me = () => S.me;
const bare = b => String(b.bill_number || '').replace(/\s/g, '').toUpperCase();
const dayOf = d => (d ? dayWords(String(d).slice(0, 10)) : '');
const isLead = b => (S.assignments?.[b.id] || []).includes(me()?.id);
const openBill = b => btn({ label: 'Open the bill', kind: 'link', href: billRoute(b) });
// R-431: both are staff8's own pages now. The public ask is the bill's public words in public mode, opened at the ask (as staff7's
// Suggested "Write the public ask" opens it); handing the ask on is Team's #/give/<ask key>.
const publicAsk = b => `#/public/bill/${enc(billRef(b))}?ask=1`;
const giveAsk = key => btn({ label: 'Give this ask to someone else', kind: 'link', href: `#/give/${enc(key)}` });
// the ask's committee deadline as the due box says it
const needsBy = (dl, decide = false) => dl && !dl.missed && dl.date ? dayBox({ head: decide ? 'Needs a vote by' : 'Needs a hearing by', big: dayOf(dl.date), sub: daysWords(dl.days) }) : '';
const isLong = (m, dr) => !!m && linkOf(m, dr).length > TOO_LONG;
// the team's ask-by time first (parts.js dueBox), and under it the day the committee must act, which dueBox does not know
const addSmall = (html, words) => words && !html.includes('<small>') ? html.replace(/<\/div>$/, `<small>${esc(words)}</small></div>`) : html;
const withDeadline = (html, dl, decide) => dl?.date && !dl.missed ? addSmall(html, `${decide ? 'Needs a vote by' : 'Needs a hearing by'} ${dayOf(dl.date)}`) : html;
// R-431 re-score L4: the newest talk with the chair (or chairs) about the ask's bill, in one line under why (lawmaker_notes.js latestTalk,
// the Log's own talks): whoever holds the ask sees the chair was already called, and the name opens the lawmaker's page, where the Log says
// what was said. staff7's ask pages and its bill page say nothing of talks, so this line is staff8's own, on the ask's pages only.
function talkLine(ids, bills) {
  const bs = bills.filter(Boolean), found = [...new Set(ids.filter(x => x != null).map(String))].map(id => { const l = legOf(id), t = l ? latestTalk(l, bs) : null; return t ? { l, t } : null; })
    .filter(Boolean).sort((x, y) => y.t.day.localeCompare(x.t.day) || y.t.at - x.t.at);
  if (!found.length) return '';
  const { l, t } = found[0], who = t.who === me()?.id ? 'You' : firstOf(advocate(t.who));
  return `<p class="act-talk">${ic('message-square')}<span>${esc(who)} talked with <a href="#/lawmaker/${esc(enc(l.id))}">${esc(legName(l.id))}</a>${bs.length > 1 ? ` about ${esc(billNo(t.bill))}` : ''} ${esc(talkWhen(t))}.</span></p>`;
}
const chairIds = a => (a.chairs || []).map(c => c.id);
// Live, a lawmaker's notes are read only when someone looks (staff6 DB.legNotes; the lawmaker page reads them on its first look, R-409 ENG-1).
// The ask's pages read their chairs' once, then draw again, so the talk line is true live and not only on the practice copy (where every
// note is already in memory). One try per lawmaker in this visit: a failed read leaves the line out rather than asking again and again.
const reading = new Set();
function readTalks(ids, ctx) {
  if (DEMO) return;
  const want = [...new Set(ids.filter(x => x != null).map(String))].filter(id => !S.legNotes?.[id] && !reading.has(id));
  if (!want.length) return;
  want.forEach(id => reading.add(id));
  Promise.all(want.map(id => Promise.resolve().then(() => DB.legNotes(id)).catch(() => null))).then(() => ctx.refresh());
}

// ---------------------------------------------------------------------------------- Ask for a hearing
// One step covers one committee and one deadline across its bills (staff7 steps.js): the email lists them all.
function whyAsk(s) {
  const a = s.ask, dl = a.st?.deadline, many = s.bills?.length > 1, n = s.bills?.length, what = a.decide ? 'vote on' : 'hear';
  // the committee in words, never its code (spec: plain words); a joint referral reads "House Water and Land with House Public Safety", one subject
  const where = cmteOnly(a.code), does = 'does';
  if (dl?.missed) return many ? `The committee deadline for these ${n} bills in ${where} was ${dayOf(dl.date)}.` : `The committee deadline for ${s.no} in ${where} was ${dayOf(dl.date)}.`;
  const by = dl?.date ? ` by ${dayOf(dl.date)}` : '';
  return many ? `These ${n} bills stop for the year if ${where} ${does} not ${what} them${by}.` : `${s.no} stops for the year if ${where} ${does} not ${what} it${by}.`;
}
// why it is this person's: the same sentences as Home's cards
function whyYou(s) {
  if (s.forWhom) {
    const t = s.ask.todo, by = advocate(t?.created_by), owner = (S.assignments?.[s.bill.id] || []).map(advocate).find(x => x && firstOf(x) === s.forWhom);
    return `${by && owner && by.id !== owner.id ? `${firstOf(by)} handed you this one for ${s.forWhom}.` : `${s.forWhom} asked you to do this one.`} ${s.forWhom} sees it when you have asked.`;
  }
  const bills = s.bills?.length > 1 ? s.bills.map(x => x.bill) : [s.bill];
  if (bills.every(isLead)) return bills.length > 1 ? 'It came to you because you lead these bills.' : `It came to you because you lead ${s.no}.`;
  return bills.length > 1 ? 'It came to you because these bills are on your list.' : `It came to you because ${s.no} is on your list.`;
}
const askHead = s => {
  const a = s.ask, many = s.bills?.length > 1;
  return { kicker: s.verb, title: many ? cmteOnly(a.code) : s.name, no: s.no,
    sub: many ? `<span>One email to ${(a.m?.n || 1) > 1 ? 'the chairs' : 'the chair'} for ${s.bills.length} bills</span>` : `${posPill(s.bill)}<span>Waiting in ${esc(cmteOnly(a.code))}</span>${openBill(s.bill)}` };
};

export function askPage(s, ctx) {
  const a = s.ask, m = mailFor(s), mk = memoKey(s), many = s.bills?.length > 1, plural = (a.m?.n || 1) > 1;
  const dr = mem.mail[mk] || (m ? { subject: m.subject, body: m.body } : { subject: '', body: '' });
  const H = askHead(s), due = s.at != null ? withDeadline(dueBox(s, { label: 'Ask by' }), a.st?.deadline, a.decide) : needsBy(a.st?.deadline, a.decide);
  const ids = (a.partial || a.waitOn) && a.m?.legId ? [a.m.legId] : chairIdsOf(a.code);
  const side = peopleBox(plural ? 'The chairs' : 'The chair', ids, a.code)
    + (many ? sbox('The bills', `<ul class="act-bills">${s.bills.map(x => `<li>${billHTML(x.bill, { href: billRoute(x.bill) })}<span>${posPill(x.bill)}</span></li>`).join('')}</ul>`) : '');
  const main = (m ? mailBlock(m, dr, { title: `Your email to the chair${plural ? 's' : ''}`, who: a.m?.who }) : `<p class="act-quiet">No chair is listed for ${esc(cmteOnly(a.code))} yet, so there is no one to write to.</p>`)
    + `<div id="footSlot">${mailFoot({ stage: mem.stage[mk] || 1, ok: !!m, long: isLong(m, dr), none: 'No chair is listed for this committee yet.' })}</div>${errLine()}`;
  readTalks([...ids, ...chairIdsOf(a.code)], ctx);
  const talk = talkLine([...ids, ...chairIdsOf(a.code)], many ? s.bills.map(x => x.bill) : [s.bill]);
  const html = `<div class="wrap act">${backBar(ctx)}${head({ ...H, due })}${body({ lede: `<p class="lede">${esc(whyAsk(s))}</p><p class="act-why">${esc(whyYou(s))}</p>${talk}`, side, main })}</div>`;
  return { title: `${s.verb} · ${many ? cmteOnly(a.code) : s.no}`, name: 'the ask', html, bind(root) {
    if (!m) return;
    bindMail(root, { ctx, key: mk, m, foot: (stage, long) => mailFoot({ stage, long }),
      // "Yes, sent" reads the step again at the click: if the bills in it are not the bills the email names, nothing is recorded (as staff7's askIt)
      record: async () => {
        const now = ctx.steps().find(x => x.id === s.id);
        if (!now) throw new Error('This ask is no longer open, so nothing was saved. Go back to Home.');
        if (memoKey(now) !== memoKey(s)) throw new Error('The bills in this ask changed while you were writing, so nothing was saved. Open it again to see the new email.');
        return { u: await askStep(now), now };
      },
      finish: ({ u, now }) => {
        const first = now.bills?.[0]?.bill || now.bill, after = askById(askKey(first, now.ask.code)), n = now.bills?.length || 1;
        const rem = after?.remindOn ? ` If there is no reply by ${dayWords(after.remindOn)}, we remind you to follow up.` : '';
        finish(ctx, `do:${s.id}`, { head: H, name: 'the ask', title: 'Asked.', keep: true, mailKey: mk, reverse: 'I have not sent it yet',
          sub: `Nothing else needs you on ${n > 1 ? `these ${n} bills` : now.no} until ${plural ? 'the chairs answer' : 'the chair answers'}.${rem}`,
          undo: () => undoAsk(u), undone: 'Put back. The ask is not recorded.' }, n > 1 ? `Asked. Recorded for ${n} bills.` : 'Asked. Recorded on the bill.');
      } });
  } };
}

// ---------------------------------------------------------------------------------- Follow up with the chair (or, on the last working day before the committee must announce, Call the chair's office)
const telOf = p => 'tel:' + String(p).replace(/[^\d+]/g, '');
const callPhone = a => { const c = followTargets(a).find(x => phoneOf(x)); return c ? phoneOf(c) : ''; };
const askedOn = a => `${posPill(a.b)}<span>Asked ${esc(cmte(a.code))} on ${esc(dayWords(a.askedAt))}</span>${openBill(a.b)}`;
export function followPage(s, ctx) {
  const a = askById(s.askKey); if (!a || a.ended || !a.due) return null;
  const key = a.followedAt ? `${s.id}@${a.followedAt}` : s.id;   // the step can come back under the same id (Call the chair's office): its email starts fresh
  const m = followMail(a), dr = mem.mail[key] || { subject: m.subject, body: m.body }, ts = followTargets(a), yes = !a.quiet.length, who = names(ts.map(c => c.who));
  const ph = a.callStep ? callPhone(a) : '', dl = a.deadline && !a.deadline.missed ? a.deadline : null, today = a.noticeDay === ymd(Date.now());
  const H = { kicker: s.verb, title: s.name, no: s.no, sub: askedOn(a) };
  readTalks(chairIds(a), ctx);
  // R-431 re-score P2: the step has no time of its own (staff7's chairSteps: at null), and Home does not count it among today's (today.js: only
  // what is due within a day), so its day box is the rule's for a step with no time (parts.js dueBox: "Follow up / When you can"), never
  // "Today", with the committee's need under it ("Needs a hearing by Mon, Mar 30")
  const due = addSmall(dueBox(s, { label: ph ? 'Call' : 'Follow up' }), dl ? `Needs a hearing by ${dayOf(dl.date)}` : a.noticeDay ? `Announced by ${dayWords(a.noticeDay)}` : '');
  const lede = ph
    ? `The committee must announce the hearing by ${dayWords(a.noticeDay)}${today ? ', which is today' : ''}, and ${who} ${yes ? 'has set no hearing yet' : 'has not answered your follow-up'}. A call to the office is the quickest way to get an answer.`
    : yes ? `${who} said yes, but no hearing is set yet. A short note often gets the date set.`
      : `${who} ${ts.length > 1 ? 'have' : 'has'} not answered since ${dayWords(Math.max(...ts.map(c => c.at)))}. A short second note often gets it scheduled.`;
  const handed = a.holder !== a.asker ? `<p class="act-why">${esc(`${firstOf(advocate(a.asker))} asked ${cmteOnly(a.code)} first. This ask is yours now.`)}</p>` : '';
  const pub = ph ? `<p class="act-also">${btn({ label: 'Ask partners and the public', kind: 'link', href: publicAsk(a.b) })}</p>` : '';
  const replied = btn({ label: 'The chair replied', kind: ph ? 'link' : 'quiet', href: `#/ask/${enc(a.key)}` });
  // the last chance: the call is the filled button, the email is the other way; otherwise the email is
  const foot = (stage, long) => ph && stage !== 2
    ? `<div class="act-foot" id="mailFoot">${btn({ label: `Call ${ph}`, kind: 'filled', icon: 'phone', href: telOf(ph) })}${btn({ label: 'Email them instead', kind: 'quiet', icon: 'mail', id: 'mailOpen' })}${replied}<p class="act-note">It opens your phone. Come back and record what they said.</p></div>`
    : mailFoot({ stage, ok: !!m.to, long, extra: replied });
  const main = mailBlock(m, dr, { title: ph ? 'Or email them again' : `Your follow-up to the chair${ts.length > 1 ? 's' : ''}`, who })
    + `<div id="footSlot">${foot(mem.stage[key] || 1, isLong(m, dr))}</div>${errLine()}`;
  const side = peopleBox(ts.length > 1 ? 'The chairs' : 'The chair', ts.map(c => c.id), a.code, { note: askedSentence(a) }) + `<p class="act-give">${giveAsk(a.key)}</p>`;
  const html = `<div class="wrap act">${backBar(ctx)}${head({ ...H, due })}${body({ lede: `<p class="lede">${esc(lede)}</p>${handed}${talkLine(chairIds(a), [a.b])}${pub}`, side, main })}</div>`;
  return { title: `${s.verb} · ${s.no}`, name: 'the follow-up', html, bind(root) {
    bindMail(root, { ctx, key, m, foot,
      record: async () => { const was = askById(a.key); if (!was || was.ended) throw new Error('This ask is no longer open, so nothing was saved. Go back to Home.'); return { u: await recordFollow(was), was }; },
      finish: ({ u, was }) => {
        const now = askById(a.key), day = ymd(Date.now()), last = !!now && now.noMore, p = callPhone(was);
        const again = last && now.callOn > day ? ` If there is no reply by ${dayWords(now.callOn)}, you get ${p ? 'Call the chair’s office' : 'Follow up with the chair'} on Home.` : ' If there is still no reply, call the office or ask partners and the public.';
        const sub = last ? `The committee must announce the hearing by ${dayWords(now.noticeDay)}${now.noticeDay === day ? ', which is today' : ''}.${again}`
          : `We remind you again on ${dayWords(now?.remindOn || was.clockOn)} if there is still no reply. Nothing else needs you on ${billNo(was.b)} until then.`;
        const more = last ? `<p class="act-also">${p ? btn({ label: `Call ${p}`, kind: 'quiet', icon: 'phone', href: telOf(p) }) : ''}${btn({ label: 'Ask partners and the public', kind: 'link', href: publicAsk(was.b) })}</p>` : '';
        finish(ctx, `do:${s.id}`, { head: H, name: 'the follow-up', title: 'Followed up.', sub, more, keep: true, mailKey: key, reverse: 'I have not sent it yet',
          undo: () => undoRecord(u), undone: 'Put back. The follow-up is not recorded.' }, 'Followed up. Recorded on the bill.');
      } });
  } };
}

// ---------------------------------------------------------------------------------- Decide what next (a chair said no)
const legName = id => { const l = (S.legislators || []).find(x => String(x.id) === String(id)) || {}; return `${l.chamber === 'S' ? 'Sen.' : 'Rep.'} ${String(l.sort_name || l.name || '').split(',')[0].trim()}`; };
const niceNo = b => String(b.bill_number || '').replace(/^([A-Za-z]+)\s*(\d+)/, '$1 $2');
const choice = ({ title, sub, href = '', act = '', icon = 'chevron-right', attrs = '' }) => {
  const inner = `<span class="act-ot"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${ic(icon)}`;
  return href ? `<li><a class="act-opt" href="${esc(href)}"${act ? ` data-act="${esc(act)}"` : ''}${attrs}>${inner}</a></li>` : `<li><button class="act-opt" type="button" data-act="${esc(act)}"${attrs}>${inner}</button></li>`;
};
// the email as the app wrote it for this ask (what was changed before it was sent is not kept): the same call as staff7's emailHTML
function sentMail(a) {
  const m = mailFor({ bill: a.b, ask: { code: a.code, m: chairMail(a.code), st: { deadline: a.deadline } } });
  const inner = m ? `<p class="act-to"><span class="act-lab">To</span><span class="act-ad">${esc(m.to.split(',').join(', '))}</span></p><p class="act-to"><span class="act-lab">Subject</span><span>${esc(m.subject)}</span></p><pre class="act-pre">${esc(m.body)}</pre><p class="act-hint">This is the app’s own wording. Changes made before it was sent are not kept here.</p>` : '<p class="act-quiet">No email is kept for this ask.</p>';
  return `<details class="act-fold"><summary>${ic('mail')}<span>See the email that was sent</span>${ic('chevron-down', 'chev')}</summary><div class="act-foldb">${inner}</div></details>`;
}
export function decidePage(s, ctx) {
  const a = askById(s.askKey); if (!a || a.ended || !a.decide) return null;
  readTalks(chairIds(a), ctx);
  const key = a.key, vices = viceIdsOf(a.code).filter(id => !a.chairs.some(c => c.id === String(id))).slice(0, 2), comp = companionAhead(a.b), noWho = names(a.noes.map(c => c.who));
  const H = { kicker: s.verb, title: s.name, no: s.no, sub: askedOn(a) };
  const viceHref = id => `#/vice/${enc(key)}?to=${enc(id)}`;
  const opts = [
    ...vices.map(id => ({ kind: 'vice', title: `Ask the vice chair, ${legName(id)}`, sub: 'Opens a written email for you to send', href: viceHref(id), lead: `${legName(id)} is the vice chair of ${cmteOnly(a.code)} and may be able to help. The email asks for help, never for a promise.`, label: 'Write to the vice chair' })),
    ...(comp ? [{ kind: 'companion', title: `Work on the companion, ${niceNo(comp.b)}`, sub: `It has a hearing ${dayTime(comp.h.scheduled_at)}`, act: 'companion', href: billRoute(comp.b), lead: `${niceNo(comp.b)}, the companion bill, has a hearing ${dayTime(comp.h.scheduled_at)}. Your testimony there carries the same idea.`, label: 'Open the companion' }] : []),
    { kind: 'public', title: 'Ask partners and the public', sub: 'Opens the bill’s public words at the ask', act: 'public', href: publicAsk(a.b), lead: 'Partners and the public can ask the committee too. The public ask, written in public mode, asks supporters to testify or show up.', label: 'Write the public ask' },
    { kind: 'leave', title: 'Leave it for now', sub: 'It stays on your list. You still hear if it is at risk or does not advance.', act: 'leave' },
  ];
  const best = opts[0], rest = opts.slice(1);
  const top = card({ kicker: 'Try this first', title: best.title, reason: esc(best.lead), clock: '', h: 2,
    button: btn({ label: best.label, kind: 'filled', href: best.href, attrs: best.act ? `data-act="${best.act}"` : '' }) });
  const main = `${top}<h2 class="act-sh act-or">Or</h2><ul class="act-opts" id="actOpts">${rest.map(choice).join('')}</ul>${sentMail(a)}`;
  const side = peopleBox(a.noes.length > 1 ? 'The chairs' : 'The chair', a.noes.map(c => c.id), a.code, { note: askedSentence(a) });
  const lede = `${noWho} said no to a hearing${a.noAt ? ` on ${dayWords(a.noAt)}` : ''}. There is still time to try another way${a.deadline?.date && !a.deadline.missed ? ` before ${dayOf(a.deadline.date)}` : ''}.`;
  const html = `<div class="wrap act">${backBar(ctx)}${head({ ...H, due: needsBy(a.deadline) })}${body({ lede: `<p class="lede">${esc(lede)}</p>${talkLine(chairIds(a), [a.b])}`, side, main })}</div>`;
  return { title: `${s.verb} · ${s.no}`, name: 'what next', html, bind(root) {
    const host = root.querySelector('.act');   // not root itself: <main> outlives this page, and a listener on it would pile up
    host?.addEventListener('click', ev => {
      const el = ev.target.closest('[data-act]'); if (!el) return;
      const now = askById(key); if (!now || now.ended) return;
      const act = el.dataset.act, mark = via => setLeft(key, { at: now.noAt, via }), unmark = () => setLeft(key, null);
      // The companion and the public ask open their page in this tab (the public ask is staff8's own since R-431): the choice is kept and
      // said in a toast with Undo, and ctx.go takes the toast along to that page (a link's own navigation would leave it behind, R-430
      // CHK-8). A click with a modifier key opens a new tab instead, and this page and its toast stay.
      const goWith = () => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button) return; ev.preventDefault(); ctx.go(el.getAttribute('href')); };
      const putBack = () => { unmark(); ctx.toast('Put back. Decide what next is on your list again.'); };
      if (act === 'public') { mark('public'); ctx.toast('Decided: ask partners and the public.', { undo: putBack }); goWith(); return; }
      if (act === 'companion') { mark('companion'); ctx.toast(`Decided: work on the companion, ${niceNo(comp.b)}.`, { undo: putBack }); goWith(); return; }
      if (act === 'leave') {
        mark('leave');
        finish(ctx, `do:${s.id}`, { head: H, name: 'what next', title: 'Left for now.', keep: true, sub: `${billNo(now.b)} stays on your list. You still hear if it is at risk or does not advance.`,
          undo: async () => unmark(), undone: 'Put back. Decide what next is on your list again.' }, 'Left for now.');
      }
    });
  } };
}

// ---------------------------------------------------------------------------------- Ask the vice chair (from Decide what next): #/vice/<ask key>?to=<legislator id>
// which vice chair: the one asked for, else the first who is not already one of the ask's chairs (staff7's viceOf)
const viceOf = (a, q) => { const ids = viceIdsOf(a.code).filter(id => !a.chairs.some(c => c.id === String(id))), want = q?.get('to'); return ids.find(id => String(id) === want) ?? ids[0] ?? null; };
export function vicePage(key, ctx, route) {
  const dk = `vice:${key}`, a = askById(key), vid = a && !a.ended && a.saidNo ? viceOf(a, route.q) : null;
  if (vid == null) return donePage(ctx, dk);
  delete mem.done[dk];   // the ask stands open at a no again (Undo): the email page, not the done one
  readTalks([vid, ...chairIds(a)], ctx);
  const m = viceMail(a, vid), dr = mem.mail[dk] || { subject: m.subject, body: m.body }, noWho = names(a.noes.map(c => c.who));
  const H = { kicker: 'Ask the vice chair', title: billName(a.b), no: billNo(a.b), sub: askedOn(a) };
  const main = mailBlock(m, dr, { title: 'Your email to the vice chair', who: m.who }) + `<div id="footSlot">${mailFoot({ stage: mem.stage[dk] || 1, ok: !!m.to, long: isLong(m, dr) })}</div>${errLine()}`;
  const html = `<div class="wrap act">${backBar(ctx)}${head({ ...H, due: needsBy(a.deadline) })}${body({ lede: `<p class="lede">${esc(`${noWho} said no${a.noAt ? ` on ${dayWords(a.noAt)}` : ''}. ${m.who}, the vice chair of ${cmteOnly(a.code)}, may be able to help.`)}</p>${talkLine([vid, ...chairIds(a)], [a.b])}`, side: peopleBox('The vice chair', [vid], a.code), main })}</div>`;
  return { title: `Ask the vice chair · ${billNo(a.b)}`, name: 'the vice chair ask', html, bind(root) {
    bindMail(root, { ctx, key: dk, m, foot: (stage, long) => mailFoot({ stage, long }),
      record: async () => { const was = askById(key); if (!was || was.ended || !was.saidNo) throw new Error('This ask is no longer open, so nothing was saved. Go back to Home.'); return { u: await recordVice(was, vid), was }; },
      finish: ({ u, was }) => finish(ctx, dk, { head: H, name: 'the vice chair ask', title: 'Asked the vice chair.', keep: true, mailKey: dk, reverse: 'I have not sent it yet',
        sub: `Nothing else needs you on ${billNo(was.b)} until ${m.who} answers. If there is no reply in ${WAIT_DAYS} working days, we remind you.`,
        undo: () => undoRecord(u), undone: 'Put back. The ask to the vice chair is not recorded.' }, 'Asked the vice chair. Recorded on the bill.') });
  } };
}

// ---------------------------------------------------------------------------------- the chair's reply: #/ask/<ask key> (anyone on staff can record it; the newest word of each chair wins)
const OPTS = [['will_schedule', 'Will schedule', 'Nothing more needs you until the hearing is set'], ['said_no', 'Said no', 'See what you can still do'], ['left_message', 'No answer yet', `We remind you again in ${WAIT_DAYS} working days`]];
const pick = { key: '', chair: '', ans: '' };   // what is picked, kept through a redraw
const youOr = id => (id === me()?.id ? 'you' : firstOf((S.advocates || []).find(x => x.id === id)));
const when = t => (ymd(t) === ymd(Date.now()) ? 'today' : dayWords(t));
// a chair's recorded word: a shape and the words, never colour alone
const said = c => c.answer === 'will_schedule' ? ['check', 'act-yes', `${c.who} will schedule it`] : c.answer === 'said_no' ? ['circle-x', 'act-no', `${c.who} said no`] : c.answer === 'left_message' ? ['phone', '', `No reply yet from ${c.who}`] : null;
const saidLine = c => { const w = said(c); return w ? `<li class="act-said ${w[1]}">${ic(w[0])}<span><b>${esc(w[2])}</b> <span class="mut">· ${c.answer === 'left_message' ? 'reminder restarted' : 'recorded'} ${esc(when(c.at))} by ${esc(youOr(c.by))}</span></span></li>` : ''; };
const radio = (name, value, on, title, sub, off = false) => `<label class="act-opt act-radio"><input type="radio" name="${name}" value="${esc(value)}"${on ? ' checked' : ''}${off ? ' disabled' : ''}><span class="act-ot"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></label>`;
const chairSeat = c => cmteOnly((S.committeeMembers || []).find(m => String(m.legislator_id) === c.id && (m.role === 'chair' || m.role === 'vice_chair'))?.committee || '');

export function replyPage(key, ctx) {
  const dk = `ask:${key}`; if (mem.done[dk]) return donePage(ctx, dk);
  const a = askById(key); if (!a || a.ended) return null;
  readTalks(chairIds(a), ctx);
  const cands = a.quiet.length ? a.quiet : a.chairs, answered = a.chairs.filter(c => !a.quiet.includes(c));
  if (pick.key !== key || !cands.some(c => c.id === pick.chair)) Object.assign(pick, { key, chair: cands.length > 1 ? '' : cands[0].id, ans: '' });   // two chairs: nobody is chosen until the person picks
  const seenAt = Object.fromEntries(cands.map(c => [c.id, c.at]));   // each chair's word as this page showed it: a newer one at the click is a teammate's
  const cur = cands.find(c => c.id === pick.chair), held =a.holder !== a.asker ? ` ${a.holder === me()?.id ? 'You have' : `${firstOf((S.advocates || []).find(x => x.id === a.holder))} has`} this ask now.` : '';
  const H = { kicker: 'The chair’s reply', title: billName(a.b), no: billNo(a.b), sub: `${posPill(a.b)}<span>Waiting in ${esc(cmte(a.code))}</span>${openBill(a.b)}` };
  const lines = [...answered, ...a.quiet.filter(c => c.answer === 'left_message')].map(saidLine).join('');
  const whoQ = cands.length > 1 ? `<fieldset class="act-set"><legend class="act-sh">Who replied?</legend><div class="act-opts">${cands.map(c => radio('rpChair', c.id, c.id === pick.chair, c.who, chairSeat(c))).join('')}</div></fieldset>` : '';
  const whatQ = `<fieldset class="act-set" id="rpWhat"${cur ? '' : ' disabled'}><legend class="act-sh" id="rpQ">${esc(cur ? `What did ${cur.who} say?` : 'What did they say?')}</legend>${cur ? '' : '<p class="act-hint" id="rpFirst">Pick who replied first.</p>'}<div class="act-opts">${OPTS.map(([k, t, sub]) => radio('rpAns', k, pick.ans === k, t, sub, !cur)).join('')}</div></fieldset>`;
  const main = `${whoQ}${whatQ}<div class="act-foot" id="rpFoot">${btn({ label: 'Save the reply', kind: 'filled', id: 'rpSave', disabled: !(cur && pick.ans) })}${giveAsk(key)}</div>${errLine()}${sentMail(a)}`;
  const side = peopleBox(a.chairs.length > 1 ? 'The chairs' : 'The chair', a.chairs.map(c => c.id), a.code);
  const lede = `<p class="lede">${esc(askedSentence(a) + held)}</p>${lines ? `<ul class="act-saids">${lines}</ul>` : ''}${talkLine(chairIds(a), [a.b])}`;
  const html = `<div class="wrap act">${backBar(ctx)}${head({ ...H, due: needsBy(a.deadline) })}${body({ lede, side, main })}</div>`;
  return { title: `The chair’s reply · ${billNo(a.b)}`, name: 'the chair’s reply', html, bind(root) {
    const save = root.querySelector('#rpSave'), err = root.querySelector('#actErr'), what = root.querySelector('#rpWhat');
    const sync = () => { save.disabled = !(pick.chair && pick.ans); };
    root.querySelectorAll('input[name=rpChair]').forEach(r => r.addEventListener('change', () => {
      pick.chair = r.value; const c = cands.find(x => x.id === pick.chair);
      what.disabled = false; what.querySelectorAll('input').forEach(i => { i.disabled = false; });
      root.querySelector('#rpQ').textContent = `What did ${c.who} say?`; root.querySelector('#rpFirst')?.remove(); sync();
    }));
    root.querySelectorAll('input[name=rpAns]').forEach(r => r.addEventListener('change', () => { pick.ans = r.value; sync(); }));
    save.addEventListener('click', async () => {
      if (save.disabled || mem.busy.has(dk)) return; mem.busy.add(dk); err.hidden = true;
      save.disabled = true; save.classList.add('is-loading'); save.setAttribute('aria-busy', 'true');
      try { await reply(ctx, key, pick.chair, pick.ans, H, seenAt[pick.chair]); Object.assign(pick, { key: '', chair: '', ans: '' }); }
      catch (e) { save.disabled = false; save.classList.remove('is-loading'); save.removeAttribute('aria-busy'); err.textContent = (e && e.message) || 'It did not save. Try again.'; err.hidden = false; }
      finally { mem.busy.delete(dk); }
    });
  } };
}
// a reply, recorded (staff7's recordStep, the same row the old app reads); each answer says what is next, with Undo
async function reply(ctx, key, chairId, answer, H, seen) {
  const was = askById(key); if (!was || was.ended) throw new Error('This ask is no longer open, so nothing was saved. Go back to Home.');
  const c = was.chairs.find(x => x.id === chairId); if (!c) throw new Error('That chair is not on this ask.');
  const clash = c.at !== seen && c.by !== me()?.id && c.answer !== 'asked' ? c : null;   // two people at once: the newest word wins, and the one who came second is told
  const u = await recordStep(was, c, answer), now = askById(key), dk = `ask:${key}`, name = billNo(was.b);
  const clashWords = clash ? ` ${firstOf((S.advocates || []).find(x => x.id === clash.by))} had recorded “${OPTS.find(o => o[0] === clash.answer)?.[1].toLowerCase()}”; yours replaces it.` : '';
  const undo = () => undoRecord(u), undone = 'Put back. The reply is not recorded.';
  if (answer === 'said_no' && now.decide && now.holder === me()?.id) {   // a no is the step Decide what next for the one who holds the ask
    goFresh(ctx, `#/do/${enc('dc-' + key)}`);
    ctx.toast(`Recorded: ${c.who} said no.${clashWords}`, { undo: async () => { await undo(); if (/^#\/do\/dc-/.test(location.hash)) ctx.go(`#/ask/${enc(key)}`, { replace: true }); ctx.toast(undone); } });
    return;
  }
  let title, sub;
  if (answer === 'will_schedule') {
    const other = now.quiet.length ? names(now.quiet.map(x => x.who)) : '';
    title = now.answer === 'will_schedule' && now.chairs.length > 1 ? `${whoWords(now)} will schedule it.` : `${c.who} will schedule it.`;
    sub = other ? `${other} ${now.quiet.length > 1 ? 'have' : 'has'} not answered yet. Nothing else needs you on ${name} until ${now.quiet.length > 1 ? 'they answer' : 'the chair answers'}.`
      : `Nothing needs you now. When the hearing is set you get the step Write testimony.${now.remindOn ? ` If none is set by ${dayWords(now.remindOn)}, we ask you to follow up.` : ''}`;
  } else if (answer === 'said_no') { title = `Recorded: ${c.who} said no.`; sub = `${now.holder === me()?.id ? 'You decide' : `${firstOf((S.advocates || []).find(x => x.id === now.holder))} decides`} what to try next.`; }
  else { title = 'Saved: no answer yet.'; sub = `We remind you again on ${dayWords(now.clockOn)} if there is still no reply.`; }
  finish(ctx, dk, { head: H, name: 'the chair’s reply', title, sub: sub + clashWords, keep: false, undo, undone }, answer === 'left_message' ? 'Saved.' : 'Recorded.');
}
