// staff8 · Team (R-431; staff7/team.js, R-398 piece 6): teammates' steps that are late or due within a day, and the bills with a position
// that nobody leads. Pick a row and one sheet opens: for a late step, tell the holder or take the step; for a bill nobody leads, Take it or
// Give to (the issue's lead offered first). Everyone on staff can open it.
// Addresses: #/team (on a laptop the first row is open beside the list; on a phone the list is the page), #/team/step/<step id>,
// #/team/bill/<bill id>, #/team/give/<bill id> (its own page: the letter page's "Nobody leads X yet" opens it), #/team/done/<record id>.
// The other pages of this area are in their own files: Many at once (team_many.js), the admins' look-over of lead changes
// (team_changes.js), and giving an ask, Waiting on others and Suggested (team_more.js).
// Every write is the call staff7's page makes: setLeads / undoLeadChanges (staff6/data.js), tell / untell (staff7/team_data.js).
import { S, advocate, setLeads, undoLeadChanges, leadsLiveOn } from '../staff6/data.js';
import {
  lateSteps, noLeadBills, lateWords, messageWords, billFacts, overseer, sameNick, people, whileSaving, tell, untell, told, clockWords,
  stepIsLate, stepIsTeamLate, LATE_CAP, LEAD_CAP,
} from '../staff7/team_data.js';
import { checkSteps } from '../staff7/do_check.js';   // each person's Check your testimony (staff7's model: the letter's checker has it)
import { stepsFor } from '../staff7/steps.js';   // the steps model every Home reads: which steps would follow the lead (takeGives)
import { t6Fresh } from '../staff6/today.js';
import { backBar, btn, esc, ic, kv, quiet, avatar, billName, posPill, dayTime, stepWhen, toneOf, nowOf, nowWords, stepAt, leftExact, isOffered, heldOf, approvesOf } from './parts.js';
import { enc, pn, undoMs, billHref, setLabel, teamTabs, msgBox, pickList, bindPick, gonePage, groupHead, openSteps, stayHTML, giveMessages, nextOpen, nextWords } from './team_kit.js';
import { on } from './switches.js';
import { nextOf as billNext } from './bills.js';   // the Bills page's words for what a bill waits on, the same on every bill row (R-431 review WALKA-10)
import { manyPage } from './team_many.js';
import { changesPage } from './team_changes.js';
import { giveAskPage, waitingPage, suggestedPage } from './team_more.js';

const ui = { moreLate: false, moreLead: false, give: { bill: '', pick: '' }, done: Object.create(null) };
const one = (billId, toId) => setLeads([billId], toId, null, { skipSame: false });   // staff7/team.js: one bill, one record
const cap1 = s => String(s).replace(/^./, c => c.toUpperCase());
const DAY = 864e5;

// team-first (R-434): the moment a row's step can no longer be done, read off the words the row itself says (parts.js stepWhen), so the order
// always agrees with them: late and still accepted runs to its "until" (the hearing), "due now" to the Capitol's deadline, any other to its own
// time. null: past due with nothing left to accept, so no time is left to run out; those come after every step that can still be done. An ask for
// a hearing past its own time can still be sent, so it keeps that time and comes first.
function endOf(r, now) {
  const s = r.step, w = stepWhen(s, { me: r.holder });
  if (/^past due/.test(w)) { const a = stepAt(s); return s.kind === 'ask' && a != null ? new Date(a).getTime() : null; }
  const t = /^late\b/.test(w) ? s.until ?? s.hearing?.scheduled_at ?? stepAt(s) : nowOf(s) ? s.due : stepAt(s);
  const n = t == null ? NaN : new Date(t).getTime();
  return n > now ? n : null;
}

// ---------------------------------------------------------------------------------- the rows: staff7's late list, read through the one rule
// (R-431 last pass, parts.js). staff7's list (team_data.js lateSteps: every other person's steps late or due within a day), less a File step
// whose letter is held (isOffered: nobody files it until it is checked, staff7/calendar.js:202), with each other person's Check your
// testimony that is late or due within a day instead (staff7's list leaves checks out, team_data.js NEVER_LATE). A check is held by its
// letter's checker (heldOf's, the person whose stepsFor has it) and timed at its letter's deadline (stepAt). { rows, held }: held is the
// File steps left out, so their address can say why.
function teamRows(me, now = Date.now()) {
  const all = lateSteps(me, now), rows = all.filter(r => isOffered(r.step)), held = all.filter(r => !isOffered(r.step));
  for (const a of people()) {
    if (a.id === me?.id) continue;   // my own check is on my Home, as my other steps are
    for (const s of checkSteps(a)) {
      const at = stepAt(s);
      if (at == null || at - now >= DAY || rows.some(r => r.id === s.id)) continue;
      const late = at <= now, start = s.hearing?.scheduled_at ? new Date(s.hearing.scheduled_at).getTime() : null;
      rows.push({ id: s.id, step: s, holder: a, late, at, until: late ? start : null });
    }
  }
  const byId = (x, y) => x.id.localeCompare(y.id, 'en', { numeric: true });
  // team-first: the step whose time runs out first on top (testers nudged a late one with hours left while another closed in 30 minutes)
  if (on('team-first')) { const end = new Map(rows.map(r => [r, endOf(r, now) ?? Number.MAX_SAFE_INTEGER])); rows.sort((x, y) => end.get(x) - end.get(y) || byId(x, y)); }
  else rows.sort((x, y) => (y.late - x.late) || (x.at ?? Infinity) - (y.at ?? Infinity) || byId(x, y));   // staff7's order
  // an approval is offered to several people (the approvers, and stand-ins in their window): staff7's list names whoever it met first, a
  // stand-in ("Jaylen has this"), where the letter page says "Kris or Nate approves it (Jaylen or Jess can stand in)". The row says the
  // rule's words (parts.js approvesOf, as the letter page asks it), with the main approvers' marks, and Tell goes to the first of them.
  // Tell goes to everyone the rule names, "Tell Kris and Nate" (R-431 re-score: it told Kris alone, and Nate, the other approver, never heard)
  for (const r of rows) {
    if (r.step?.kind === 'approve' && r.step.draft) { r.who = approvesOf(r.step, { me }); r.holder = r.who.main[0] || r.holder; }
    const main = r.who ? r.who.main.filter(a => a.id !== me?.id) : [];
    r.tell = main.length ? main : r.holder ? [r.holder] : [];
  }
  return { rows, held };
}
const andNames = as => (as.length <= 1 ? as.map(pn).join('') : `${as.slice(0, -1).map(pn).join(', ')} and ${pn(as[as.length - 1])}`);
// whether Take this step gives the viewer the step (R-431 re-score, the Team check). Take this step makes the viewer the bill's lead (staff6
// setLeads: the bill's assignments become [me]), and the steps model decides which steps follow the lead: an approval stays with its
// approvers, a second look with its reviewers, a letter's File step with the one who wrote it ("Kris still has File testimony"). staff7's
// sheet offered the button on every row, so Kevin "took" an approval he cannot give and moved the bill's lead. Asked of the model itself, as
// setLeads would leave it, then put back (staff7's stepsFor sets S.me the same way), never a list of kinds: no button where it gives nothing.
function takeGives(s, me) {
  const id = s?.bill?.id; if (!me || id == null) return false;
  const A = (S.assignments ??= {}), had = Object.prototype.hasOwnProperty.call(A, id), was = A[id];
  A[id] = [me.id];
  try { return stepsFor(me).some(x => x.id === s.id); } finally { if (had) A[id] = was; else delete A[id]; t6Fresh(); }
}
// a step's time on its row and in its sheet: parts.js stepWhen and toneOf, so Team says what Home, the bill page and the step's own page say
// ("late, still accepted until 1:10 PM", "due now, Capitol’s deadline 2:00 PM"; R-431 last pass X3, X7). staff7's words only if it has no time.
const toneCls = s => { const t = toneOf(s); return t === 'calm' ? '' : ` ${t}`; };
const rowWhen = r => stepWhen(r.step, { short: true }) || lateWords(r);
// the sheet's box gives way to the message under it (R-431 review CR-6: each fact once): the state alone, in parts.js dueBox's own heads
// ("Late, still accepted", "Past due", "Resubmit now"), or the time left; the message has stepWhen's whole phrase
function boxWords(s) {
  const w = stepWhen(s), at = stepAt(s);
  return /^late\b/.test(w) ? 'Late, still accepted' : /^past due/.test(w) ? 'Past due' : nowOf(s) ? nowWords(s) : at != null ? `Due in ${leftExact(at)}` : 'Due soon';
}
// the words Tell sends, as the viewer, to the person who has the step: the step and stepWhen's phrase, "Resubmit testimony for Youth mental
// health app pilot is late, still accepted until today 1:10 PM." (staff7's messageWords said "was due Sun 6:00 PM" for the same step). Never
// a held File step: those are not on the list.
const sayWords = r => { const w = stepWhen(r.step, { me: r.holder }); return w ? `${r.step.verb} for ${r.step.name} is ${w}.` : messageWords(r); };

export function page(rt, ctx) {
  if (rt.name === 'give') return giveAskPage(rt, ctx);
  if (rt.name === 'waiting') return waitingPage(rt, ctx);
  if (rt.name === 'suggested') return suggestedPage(rt, ctx);
  const a = rt.parts[0] || '';
  if (a === 'many') return manyPage(rt, ctx);
  if (a === 'changes') return changesPage(rt, ctx);
  return onePage(rt, ctx);
}

// ---------------------------------------------------------------------------------- the list
// a late step: what it is, across the row's whole width (two lines at most), then who has it and when on one line, "Kris has this · late, still
// accepted until 1:10 PM" (R-431 review CR-4: rows near staff7's height). The time and its colour are the rule's (rowWhen, toneOf): amber
// when late and still accepted, coral when due within hours, to be done now or past due.
function lateRow(r, sel) {
  const s = r.step, h = r.holder, tone = toneCls(s), many = r.who?.main?.length ? r.who.main.slice(0, 2) : null;
  const mark = many ? `<span class="row-i team-avs">${many.map(a => avatar(a, { small: true })).join('')}</span>` : `<span class="row-i">${h ? avatar(h, { small: true }) : ic('user')}</span>`;
  return `<a class="row team-row" href="#/team/step/${enc(r.id)}"${sel ? ' aria-current="true"' : ''}>${mark}`
    + `<span class="row-m"><span class="row-t">${esc(s.verb)} · ${esc(s.name)}&nbsp;<span class="bn-no">· ${esc(s.no)}</span></span>`
    + `<span class="row-s">${r.who ? esc(r.who.words) : h ? `${esc(pn(h))} has this` : 'Nobody has this'} · ${whenHTML(rowWhen(r), tone)}</span></span></a>`;
}
// the time on its row: one block that starts a line of its own when it does not fit after the name, and wraps inside on a phone ("late, still
// accepted until tomorrow 10:00 AM" is wider than a phone's row); the clock icon is held to the first word, so it never ends a line alone
function whenHTML(words, tone) {
  const [w1, ...rest] = String(words).split(' '), more = rest.length ? ` ${esc(rest.join(' '))}` : '';
  return `<span class="team-when${tone}">${tone ? `<span class="team-w1">${ic('clock')}${esc(w1)}</span>${more}` : esc(words)}</span>`;
}
function leadRow(x, sel) {
  const i = x.issue;
  return `<a class="row team-row" href="#/team/bill/${enc(x.id)}"${sel ? ' aria-current="true"' : ''}><span class="row-i">${ic(i.icon || 'circle')}</span>`
    + `<span class="row-m"><span class="row-t">${esc(x.name)}&nbsp;<span class="bn-no">· ${esc(x.no)}</span></span><span class="row-s">${sameNick(x.name, i) ? '' : `${esc(i.name)} · `}${esc(billNext(x.b).words)}</span></span></a>`;
}
// a group's rows: the first `cap` show, the rest wait behind "N more" (open when the picked row is among them)
function group(list, cap, open, id, rowFn, selId) {
  const lis = list.map((x, k) => `<li${k < cap || open ? '' : ' hidden data-extra'}>${rowFn(x, x.id === selId)}</li>`).join(''), n = list.length - cap;
  return `<ul class="team-rows" id="${id}L">${lis}</ul>${n > 0 ? `<p class="team-more">${btn({ label: open ? 'Show fewer' : `Show ${n} more`, kind: 'link', id, attrs: `aria-expanded="${open}" data-n="${n}"` })}</p>` : ''}`;
}
// team-first: sorted by time left, a late step can sit below the first five; it is never folded behind "Show more" (B-14)
const lateCap = rows => (on('team-first') ? Math.max(LATE_CAP, rows.findLastIndex(r => r.late) + 1) : LATE_CAP);
// the line under Team says what to do here; each count is said once, in its group's label (R-431 review CR-6)
const headline = (n, m) => (n ? (on('team-first') ? 'Soonest deadline first. Pick a step to tell the teammate or take it over.' : 'Pick a step to tell the teammate or take it over.') : m ? 'Pick a bill to take it or give it to a teammate.' : 'Nothing needs the team today.');
function listHTML(ctx, rows, leads, lateSel, leadSel) {
  const now = Date.now(), ownLate = ctx.steps().filter(s => isOffered(s) && stepIsTeamLate(s, now) && stepIsLate(s, now)).length;   // never a held File step
  return `<section class="team-sec" aria-labelledby="teamLateH">${groupHead('teamLateH', 'Late or due within a day', rows.length)}${rows.length ? group(rows, lateCap(rows), ui.moreLate, 'teamMoreLate', lateRow, lateSel) : quiet('Nothing is late.', { icon: 'circle-check' })}</section>`
    + `<section class="team-sec" aria-labelledby="teamLeadH">${groupHead('teamLeadH', 'No lead yet', leads.length)}${leads.length ? group(leads, LEAD_CAP, ui.moreLead, 'teamMoreLead', leadRow, leadSel) : quiet('Every bill has a lead.', { icon: 'circle-check' })}</section>`
    + (ownLate ? `<p class="team-fnote">${ownLate === 1 ? 'Your own late step is on' : `Your own ${ownLate} late steps are on`} <a href="#/">Home</a>.</p>` : '');
}

// ---------------------------------------------------------------------------------- the sheets (H: the heading's level, 1 when the sheet is the page)
const leadOfIssue = s => { const i = s.issue?.id != null ? (S.issues || []).find(x => x.id === s.issue.id) : null; const a = i?.owner_id ? advocate(i.owner_id) : null; return a && a.is_active !== false ? a : null; };
// the Issue row: the issue's name and who leads it; when the issue is named what the bill is, only "Patti leads this issue"
const issueLine = (name, lead, billNm) => (sameNick(billNm, { name }) ? (lead ? `${esc(pn(lead))} leads this issue` : '<span class="team-mut">No one leads this issue</span>')
  : `${esc(name)}${lead ? ` <span class="team-mut">· ${esc(pn(lead))} leads this issue</span>` : ''}`);
const sheetTop = (H, kick, title, b) => `${kick ? `<p class="kick">${esc(kick)}</p>` : ''}<h${H} class="team-h"${H === 1 ? '' : ' id="teamSheetH"'}>${esc(title)}</h${H}><p class="team-bill">${billName(b, { href: billHref(b) })}</p>`;

// the box under a step's heading says only the state ("Late, still accepted", "Resubmit now", "Due in 59 min"); the message below it says the
// step's time in stepWhen's whole phrase, so the sheet says each fact once (R-431 review CR-6 and its check). The message is the words Tell
// sends (sayWords), so the box is the one that gives way. With nobody to tell there is no message, so the box keeps the whole phrase.
function stepSheet(r, me, H) {
  const s = r.step, h = r.holder, t = told.get(r.id), tone = toneCls(s), to = r.tell?.length ? r.tell : h ? [h] : [], names = andNames(to), many = to.length > 1;
  const take = takeGives(s, me);   // never a button that moves the bill's lead and leaves the step where it was
  const title = h && !r.who ? `${pn(h)}’s move: ${s.verb}` : s.verb;   // an approval is several people's: the sheet says whose in the rule's words
  const strong = h ? boxWords(s) : cap1(stepWhen(s) || boxWords(s));
  const due = `<div class="team-due${tone}">${tone ? ic('clock') : ''}<p><strong>${esc(strong)}</strong></p></div>`;
  const facts = kv([r.who ? ['Whose it is', esc(r.who.words)] : null, ['HIPHI’s position', posPill(s.bill)], s.hearing?.scheduled_at ? ['Hearing', esc(cap1(dayTime(s.hearing.scheduled_at)))] : null, ['Issue', issueLine(s.issue.name, leadOfIssue(s), s.name)]]);
  const say = !h ? '<p class="team-p">Nobody has this step yet.</p>'
    : `<div class="team-say">${avatar(me, { small: true })}<div><p class="team-say-who">${esc(pn(me))}</p><p class="team-say-msg">${esc(sayWords(r))}</p><p class="team-fnote" id="teamToldLine">${t ? `${esc(names)} ${many ? 'were' : 'was'} told ${esc(clockWords(t.at))}.` : `${esc(names)} ${many ? 'have' : 'has'} not been told yet.`}</p></div></div>`;
  const acts = h
    ? `<div class="acts">${t ? `<span class="team-told">${ic('check')}<span>Told ${esc(clockWords(t.at))}</span></span>${btn({ label: 'Undo', kind: 'link', id: 'teamUntell', attrs: `aria-label="Undo telling ${esc(names)}"` })}` : btn({ label: `Tell ${names}`, kind: 'filled', id: 'teamTell' })}`
      + `${take ? btn({ label: 'Take this step', kind: 'quiet', id: 'teamTakeStep' }) : ''}${btn({ label: 'Open the bill', kind: 'link', href: billHref(s.bill) })}</div>`
      + `<p class="team-fnote">${esc(names)} ${many ? 'get' : 'gets'} this in Slack.${take ? ` If you take the step, ${esc(names)} ${many ? 'are' : 'is'} told too.` : ''}${leadsLiveOn() ? '' : ' On the practice copy nothing is sent.'}</p>`
    : `<div class="acts">${take ? btn({ label: 'Take this step', kind: 'filled', id: 'teamTakeStep' }) : ''}${btn({ label: 'Open the bill', kind: 'link', href: billHref(s.bill) })}</div>${take ? '<p class="team-fnote">If you take the step, you lead the bill.</p>' : ''}`;
  return sheetTop(H, s.issue?.name && !sameNick(s.name, s.issue) ? s.issue.name : '', title, s.bill) + due + facts + say + acts;
}
// Next: the bill's real next open step (the steps model, nobody's step included: a bill with no lead has no one to hold it), in stepWhen's
// words; with none open the row is left out. staff7 guessed it from the stage (team_data.js billFacts: "Write testimony, due Sun 1:10 PM"),
// which could name a step that is not open (R-431 last pass, the TEAM check).
function billSheet(x, H) {
  const f = billFacts(x.b), i = f.issue, nx = nextOpen(openSteps([x.id], { orphans: true }), x.id);
  const facts = kv([['HIPHI’s position', posPill(x.b)], ['Issue', issueLine(i.name, i.lead, x.name)], ['Where it stands', esc(f.stands)], nx ? ['Next', esc(cap1(nextWords(nx)) + '.')] : null]);
  return sheetTop(H, 'A bill with no lead', 'Nobody leads this bill.', x.b) + facts + '<p class="team-p">Take it to lead it yourself, or give it to a teammate.</p>'
    + `<div class="acts">${btn({ label: 'Take it', kind: 'filled', id: 'teamTakeIt' })}${btn({ label: 'Give to…', kind: 'quiet', href: `#/team/give/${enc(x.id)}` })}</div>`;
}
// "You have <step> now" only when the steps model gives the viewer the step after the change (d.mine); else the lead is all that moved
const doneTitle = d => (d.kind === 'give' ? `${pn(d.to)} leads ${d.bill.name} now.` : d.kind === 'step' && d.mine ? `You have ${d.verb} on ${d.bill.name} now.` : `You lead ${d.bill.name} now.`);
function doneSheet(d, me, nextHref, H) {
  const b = d.bill, who = overseer(me), look = who ? `${pn(who)} will look over the change.` : 'An admin will look over the change.';
  const sub = d.kind === 'give' ? `${look} ${pn(d.to)} is told.` : d.kind === 'step' && d.mine ? `${look} ${d.holder ? `${pn(d.holder)} is told.` : 'Nothing else needs you.'}` : `${look} Nothing else needs you.`;
  return `<div class="team-done"><span class="team-tick">${ic('check')}</span><h${H} class="team-h"${H === 1 ? '' : ' id="teamSheetH"'}>${esc(doneTitle(d))}</h${H}><p class="team-bill">${billName(b.b, { href: billHref(b.b) })}</p><p class="team-p">${esc(sub)}</p>${stayHTML(d.after, d.to, me)}${msgBox(giveMessages([d.rec], d.after))}`
    + `${nextHref ? `<div class="acts">${btn({ label: 'Open the next bill with no lead', kind: 'quiet', href: nextHref })}</div>` : ''}</div>`;
}

// who can be picked: every active teammate but the viewer (who has Take it), the issue's lead first
function givePeople(x, me) {
  const ld = x.issue.lead, all = people().filter(a => a.id !== me.id).sort((p, q) => String(p.full_name).localeCompare(String(q.full_name), 'en'));
  return ld && ld.id !== me.id ? [ld, ...all.filter(a => a.id !== ld.id)] : all;
}
// Give to, for one bill: a page of its own (Team's "Give to…" and the letter page's "Nobody leads X yet" both open it)
function givePage(x, ctx) {
  const me = ctx.me, i = x.issue, list = givePeople(x, me);
  if (ui.give.bill !== x.id) ui.give = { bill: x.id, pick: i.lead && i.lead.id !== me.id ? i.lead.id : '' };
  if (!list.some(a => a.id === ui.give.pick)) ui.give.pick = '';
  const p = list.find(a => a.id === ui.give.pick);
  const html = `<div class="wrap reading team">${backBar(ctx)}${sameNick(x.name, i) ? '' : `<p class="kick">${esc(i.name)}</p>`}<h1 class="page-h" id="teamGiveQ">Who should lead ${esc(x.name)}?</h1><p class="team-bill">${billName(x.b, { href: billHref(x.b) })}</p>`
    + pickList(list, ui.give.pick, { labelledby: 'teamGiveQ', flag: a => (i.lead && i.lead.id === a.id ? 'leads this issue' : '') })
    + `<div class="acts">${btn({ label: p ? `Give to ${pn(p)}` : 'Give to…', kind: 'filled', id: 'teamGive', disabled: !p })}</div></div>`;
  return { title: `Give ${x.name} · ${x.no}`, name: 'the bill', html, bind: root => {
    bindPick(root, (id, name) => { ui.give.pick = id; const gb = root.querySelector('#teamGive'); gb.disabled = false; setLabel(gb, `Give to ${name}`); });
    root.querySelector('#teamGive')?.addEventListener('click', async e => {
      const to = advocate(ui.give.pick); if (!to) return;
      const from = [...(S.assignments?.[x.id] || [])].map(advocate).filter(a => a && a.id !== to.id);
      const r = await whileSaving(e.currentTarget, 'Giving', one(x.id, to.id));
      if (r.refused) return ctx.toast(r.refused, { ms: 6000 });
      afterDone(ctx, r.recs[0], { kind: 'give', rec: r.recs[0], bill: x, from, to });
    });
  } };
}

// ---------------------------------------------------------------------------------- the page
function onePage(rt, ctx) {
  const me = ctx.me, [kind = '', ...rest] = rt.parts, key = rest.join('/'), phone = ctx.phone;
  const { rows, held } = teamRows(me), leads = noLeadBills();
  if (kind === 'give') { const x = leads.find(y => y.id === key); return x ? givePage(x, ctx) : gonePage(ctx, 'That bill has a lead now.', 'Someone took it, or it has stopped.'); }
  if (kind && !['step', 'bill', 'done'].includes(kind)) return gonePage(ctx, 'That is not a page of Team.', '');
  let r = null, x = null, d = null;
  if (kind === 'step') { r = rows.find(y => y.id === key); if (!r) { const own = ctx.steps().find(s => s.id === key && isOffered(s)); if (own) return ownPage(ctx, own);
    return stepGone(ctx, held.find(y => y.id === key)?.step || ctx.steps().find(s => s.id === key && !isOffered(s)), me); } }   // the held one: another's, or my own
  else if (kind === 'bill') { x = leads.find(y => y.id === key); if (!x) return gonePage(ctx, 'That bill has a lead now.', 'Someone took it, or it has stopped.'); }
  else if (kind === 'done') { d = ui.done[key]; if (!d) return gonePage(ctx, 'That change is not on this page any more.', ''); }
  else if (!phone) { if (rows[0]) r = rows[0]; else if (leads[0]) x = leads[0]; }   // a laptop: the first row is open beside the list
  const alone = phone && !!kind;   // a phone: the picked sheet is the whole page
  const H = alone ? 1 : 2, nextHref = leads[0] ? `#/team/bill/${enc(leads[0].id)}` : '';
  const sheet = r ? stepSheet(r, me, H) : x ? billSheet(x, H) : d ? doneSheet(d, me, nextHref, H) : '';
  if (r && rows.indexOf(r) >= lateCap(rows)) ui.moreLate = true;
  if (x && leads.indexOf(x) >= LEAD_CAP) ui.moreLead = true;
  const title = r && kind ? `${r.step.verb} · ${r.step.name}` : x && kind ? `${x.name} · ${x.no}` : d ? 'Done' : 'Team';
  let html;
  if (alone) html = `<div class="wrap reading team">${backBar(ctx)}<article class="team-sheet alone">${sheet}</article></div>`;
  else {
    const list = listHTML(ctx, rows, leads, r ? r.id : '', x ? x.id : '');
    const none = !rows.length && !leads.length ? '<div class="team-calm"><p class="team-p">Every step is on time, and every bill has a lead. New late steps and bills with no lead show here as they come.</p></div>' : '';
    html = `<div class="wrap team">${backBar(ctx)}<header class="team-head"><div><h1 class="page-h">Team</h1><p class="lede">${esc(headline(rows.length, leads.length))}</p></div>${teamTabs('one')}</header>`
      + (phone ? `<div class="team-list">${list}</div>${none}` : `<div class="team-cols"><div class="team-list">${list}</div>${sheet ? `<article class="team-sheet" aria-labelledby="teamSheetH">${sheet}</article>` : none}</div>`) + '</div>';
  }
  return { title, name: alone ? (r ? 'the step' : x ? 'the bill' : 'Team') : 'Team', html, bind: root => { bind(root, ctx, { r, x }); if (on('team-first')) showPicked(root, ctx, phone ? (rt.q?.get('leads') && !kind ? 'leads' : '') : x && kind ? x.id : ''); } };
}

// team-first: a laptop opening a bill nobody leads (Home's second Team link) has its row under the late steps, so the page scrolls just far
// enough to show it; a phone (#/team?leads=1) goes to the group "No lead yet" itself. Once per opening, marked on the history entry (as log-talk marks its own):
// the minute's redraw and Back leave the reader where they are, and pressing the link again is a new entry, so it shows again.
function showPicked(root, ctx, id) {
  if (!id || history.state?.leadShown === id) return;
  try { history.replaceState({ ...(history.state || {}), leadShown: id }, ''); } catch { /* it may scroll once more on a redraw */ }
  // worked out from the row's place on the page, not from where the page is now: it may still be gliding up from the link pressed on Home
  setTimeout(() => {
    if (ctx.phone) { root.querySelector('#teamLeadH')?.scrollIntoView({ block: 'start', behavior: 'instant' }); return; }
    const row = root.querySelector('.team-list a.team-row[aria-current="true"]'); if (!row) return;
    // the whole group when that keeps the open sheet's top in view, so the next bill is not cut in half; else the picked row
    const need = e => Math.ceil(e.getBoundingClientRect().bottom + scrollY + 16 - innerHeight), list = root.querySelector('#teamMoreLeadL'), sheet = root.querySelector('.team-sheet');
    const top = list && sheet && need(list) <= sheet.getBoundingClientRect().top + scrollY ? need(list) : need(row);
    if (top > 0) scrollTo({ top, behavior: 'instant' });
  }, 0);
}

// a step of my own reached by a saved or shared Team address (Team lists only other people's steps, staff7 lateSteps): it is not gone, it is
// mine, so the page says so with its time in the rule's words and opens it (R-431 re-score, last reader: an approver read "That step is not
// late any more" for an approval due today 11:00 AM, the first card on their own Home)
const ownPage = (ctx, s) => ({ title: s.verb, name: 'the step',
  html: `<div class="wrap reading team">${backBar(ctx)}<div class="msg"><h1>${esc(`This step is yours: ${s.verb}`)}</h1>`
    + `<p>${esc(`${s.name} · ${s.no}${stepWhen(s) ? `, ${stepWhen(s)}` : ''}. It is on your Home.`)}</p>`
    + `<p class="msg-acts">${btn({ label: 'Open it', kind: 'filled', href: `#/do/${enc(s.id)}` })}</p></div></div>` });
// a step's address that is not on the list: a File step whose letter is held says so in heldOf's words (its Check your testimony is listed
// instead, and nobody is told to file it; R-431 last pass X5); any other is gone
function stepGone(ctx, s, me) {
  const hd = s ? heldOf(s, { me }) : null;
  if (!hd) return gonePage(ctx, 'That step is not late any more.', 'It may have been done, or someone took it.');
  const why = 'HIPHI’s position changed after this letter was approved.', mine = hd.who === 'you';
  // the checker's own step is on their Home (as every step of mine is); anyone else's is on this list; an admin's check is nobody's step yet
  const where = mine ? ' Your step, Check your testimony, is on Home.' : hd.checker ? ` Team lists ${hd.who}’s step, Check your testimony.` : '';
  return gonePage(ctx, hd.line, why + where, { title: 'Filing is held', home: mine });
}

// ---------------------------------------------------------------------------------- what the buttons do
function afterDone(ctx, rec, d) {
  d.after ??= openSteps([d.bill.id]);   // the bill's open steps right after the change: which stay with someone else, and the real next one (F3)
  ui.done[rec.id] = d;
  ctx.toast(doneTitle(d), { undo: () => undoMove(ctx, rec), ms: undoMs() });
  ctx.go(`#/team/done/${enc(rec.id)}`, { replace: true });   // the done page takes the sheet's place, so Back goes where the sheet's Back went
}
async function undoMove(ctx, rec) {
  const d = ui.done[rec.id]; if (!d) return;
  const r = await undoLeadChanges([rec]);
  if (r && r.refused) { ctx.toast(r.refused, { ms: 6000 }); return; }
  if (d.msgId) S.messages[d.bill.b.id] = (S.messages[d.bill.b.id] || []).filter(m => m.id !== d.msgId);
  delete ui.done[rec.id];
  ctx.go(d.kind === 'step' ? `#/team/step/${enc(d.stepId)}` : `#/team/bill/${enc(d.bill.id)}`, { replace: true });
  ctx.toast('Put back. Nothing was changed.', { ms: 5000 });
}
function bind(root, ctx, { r, x }) {
  const me = ctx.me, on = (id, fn) => root.querySelector('#' + id)?.addEventListener('click', fn);
  for (const [id, k] of [['teamMoreLate', 'moreLate'], ['teamMoreLead', 'moreLead']]) {
    const b = root.querySelector('#' + id); if (!b) continue;
    b.addEventListener('click', () => { ui[k] = !ui[k]; root.querySelectorAll(`#${id}L [data-extra]`).forEach(li => { li.hidden = !ui[k]; }); b.setAttribute('aria-expanded', String(ui[k])); setLabel(b, ui[k] ? 'Show fewer' : `Show ${b.dataset.n} more`); });
  }
  // a laptop: a pick beside the list takes the last pick's place, so Back still goes where Team's Back went
  if (!ctx.phone) root.querySelectorAll('.team-list a.team-row').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault(); ctx.go(a.getAttribute('href'), { replace: true });
  }));
  if (r) {
    // once per step: a second click finds it told already. staff7's tell keeps the note and its Undo; the note says the sheet's words (sayWords)
    on('teamTell', () => { if (told.has(r.id)) return; const m = tell(r, me); if (m) m.body = `${(r.tell?.length ? r.tell : [r.holder]).map(a => '@' + pn(a)).join(' ')} ${sayWords(r)}`; ctx.refresh(); });
    on('teamUntell', () => { untell(r.id); ctx.refresh(); });
    on('teamTakeStep', async e => {
      const s = r.step, bill = { b: s.bill, id: s.bill.id, name: s.name, no: s.no }, from = [...(S.assignments?.[s.bill.id] || [])].map(advocate).filter(Boolean);
      const res = await whileSaving(e.currentTarget, 'Taking', one(s.bill.id, me.id));
      if (res.refused) return ctx.toast(res.refused, { ms: 6000 });
      const rec = res.recs[0], after = openSteps([s.bill.id]), mine = after.some(e => e.s.id === s.id && e.holders.some(a => a.id === me.id));
      let msgId = null;
      // live, the database tells the old lead itself (Slack); this in-memory note is the practice copy's (staff7/team.js). Only a step that
      // moved is "took": the button is offered only where it does (takeGives), and the done page says what really happened (d.mine)
      if (mine && r.holder && !leadsLiveOn()) {
        const m = { id: 'tm-' + Date.now().toString(36), bill_id: s.bill.id, advocate_id: me.id, body: `@${pn(r.holder)} ${pn(me)} took ${s.verb} for ${s.name}.`, created_at: new Date().toISOString(), to: r.holder.id };
        (S.messages ??= {})[m.bill_id] ??= []; S.messages[m.bill_id].push(m); msgId = m.id;
      }
      afterDone(ctx, rec, { kind: 'step', rec, bill, from, to: me, verb: s.verb, holder: r.holder, stepId: r.id, msgId, after, mine });
    });
  }
  if (x) on('teamTakeIt', async e => {
    const res = await whileSaving(e.currentTarget, 'Taking', one(x.id, me.id));
    if (res.refused) return ctx.toast(res.refused, { ms: 6000 });
    afterDone(ctx, res.recs[0], { kind: 'take', rec: res.recs[0], bill: x, from: [], to: me });
  });
}
