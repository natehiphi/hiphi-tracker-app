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
  lateSteps, noLeadBills, lateWords, whatWords, messageWords, billFacts, leadMessages, overseer, sameNick, people, whileSaving, tell, untell, told, clockWords,
  stepIsLate, stepIsTeamLate, LATE_CAP, LEAD_CAP,
} from '../staff7/team_data.js';
import { backBar, btn, esc, ic, kv, quiet, avatar, billName, posPill, dayTime, timeLeft } from './parts.js';
import { enc, pn, undoMs, billHref, setLabel, teamTabs, msgBox, pickList, bindPick, gonePage, groupHead } from './team_kit.js';
import { nextOf as billNext } from './bills.js';   // the Bills page's words for what a bill waits on, the same on every bill row (R-431 review WALKA-10)
import { manyPage } from './team_many.js';
import { changesPage } from './team_changes.js';
import { giveAskPage, waitingPage, suggestedPage } from './team_more.js';

const ui = { moreLate: false, moreLead: false, give: { bill: '', pick: '' }, done: Object.create(null) };
const one = (billId, toId) => setLeads([billId], toId, null, { skipSame: false });   // staff7/team.js: one bill, one record
const cap1 = s => String(s).replace(/^./, c => c.toUpperCase());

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
// a late step: what it is, across the row's whole width (two lines at most), then who has it and how late on one line, "Kris has this · 19 hours
// late" (R-431 review CR-4: rows near staff7's height). Late and still accepted is amber; late with nothing left to wait for is coral; the words
// say it either way.
function lateRow(r, sel) {
  const s = r.step, h = r.holder, tone = r.late ? (r.until != null ? ' amber' : ' hot') : '';
  return `<a class="row team-row" href="#/team/step/${enc(r.id)}"${sel ? ' aria-current="true"' : ''}><span class="row-i">${h ? avatar(h, { small: true }) : ic('user')}</span>`
    + `<span class="row-m"><span class="row-t">${esc(s.verb)} · ${esc(s.name)}&nbsp;<span class="bn-no">· ${esc(s.no)}</span></span>`
    + `<span class="row-s">${h ? `${esc(pn(h))} has this` : 'Nobody has this'} · <span class="team-when${tone}">${r.late ? ic('clock') : ''}${esc(lateWords(r))}</span></span></span></a>`;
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
// the line under Team says what to do here; each count is said once, in its group's label (R-431 review CR-6)
const headline = (n, m) => (n ? 'Pick a step to tell the teammate or take it over.' : m ? 'Pick a bill to take it or give it to a teammate.' : 'Nothing needs the team today.');
function listHTML(ctx, rows, leads, lateSel, leadSel) {
  const now = Date.now(), ownLate = ctx.steps().filter(s => stepIsTeamLate(s, now) && stepIsLate(s, now)).length;
  return `<section class="team-sec" aria-labelledby="teamLateH">${groupHead('teamLateH', 'Late or due within a day', rows.length)}${rows.length ? group(rows, LATE_CAP, ui.moreLate, 'teamMoreLate', lateRow, lateSel) : quiet('Nothing is late.', { icon: 'circle-check' })}</section>`
    + `<section class="team-sec" aria-labelledby="teamLeadH">${groupHead('teamLeadH', 'No lead yet', leads.length)}${leads.length ? group(leads, LEAD_CAP, ui.moreLead, 'teamMoreLead', leadRow, leadSel) : quiet('Every bill has a lead.', { icon: 'circle-check' })}</section>`
    + (ownLate ? `<p class="team-fnote">${ownLate === 1 ? 'Your own late step is on' : `Your own ${ownLate} late steps are on`} <a href="#/">Home</a>.</p>` : '');
}

// ---------------------------------------------------------------------------------- the sheets (H: the heading's level, 1 when the sheet is the page)
const leadOfIssue = s => { const i = s.issue?.id != null ? (S.issues || []).find(x => x.id === s.issue.id) : null; const a = i?.owner_id ? advocate(i.owner_id) : null; return a && a.is_active !== false ? a : null; };
// the Issue row: the issue's name and who leads it; when the issue is named what the bill is, only "Patti leads this issue"
const issueLine = (name, lead, billNm) => (sameNick(billNm, { name }) ? (lead ? `${esc(pn(lead))} leads this issue` : '<span class="team-mut">No one leads this issue</span>')
  : `${esc(name)}${lead ? ` <span class="team-mut">· ${esc(pn(lead))} leads this issue</span>` : ''}`);
const sheetTop = (H, kick, title, b) => `${kick ? `<p class="kick">${esc(kick)}</p>` : ''}<h${H} class="team-h"${H === 1 ? '' : ' id="teamSheetH"'}>${esc(title)}</h${H}><p class="team-bill">${billName(b, { href: billHref(b) })}</p>`;

// the box under a step's heading says only how late ("19 hours late"); the message below it says when it was due and until when the Capitol
// still takes it, so the sheet says each fact once (R-431 review CR-6 and its check). The message is the words Tell sends (staff7/team_data.js
// messageWords), so the box is the one that gives way. With nobody to tell there is no message, so the box keeps staff7's whole words.
function stepSheet(r, me, H) {
  const s = r.step, h = r.holder, t = told.get(r.id), at = r.at;
  const title = h ? `${pn(h)}’s move: ${s.verb}` : s.verb;
  const strong = r.late ? (at != null ? `${timeLeft(at)} late` : 'Past due') : at != null ? `Due in ${timeLeft(at)}` : 'Due soon';
  const due = `<div class="team-due${r.late ? (r.until != null ? ' amber' : ' hot') : ''}">${r.late ? ic('clock') : ''}<p><strong>${esc(strong)}</strong>${h ? '' : ` <span>${esc(whatWords(r))}</span>`}</p></div>`;
  const facts = kv([['HIPHI’s position', posPill(s.bill)], s.hearing?.scheduled_at ? ['Hearing', esc(cap1(dayTime(s.hearing.scheduled_at)))] : null, ['Issue', issueLine(s.issue.name, leadOfIssue(s), s.name)]]);
  const say = !h ? '<p class="team-p">Nobody has this step yet.</p>'
    : `<div class="team-say">${avatar(me, { small: true })}<div><p class="team-say-who">${esc(pn(me))}</p><p class="team-say-msg">${esc(messageWords(r))}</p><p class="team-fnote" id="teamToldLine">${t ? `${esc(pn(h))} was told ${esc(clockWords(t.at))}.` : `${esc(pn(h))} has not been told yet.`}</p></div></div>`;
  const acts = h
    ? `<div class="acts">${t ? `<span class="team-told">${ic('check')}<span>Told ${esc(clockWords(t.at))}</span></span>${btn({ label: 'Undo', kind: 'link', id: 'teamUntell', attrs: `aria-label="Undo telling ${esc(pn(h))}"` })}` : btn({ label: `Tell ${pn(h)}`, kind: 'filled', id: 'teamTell' })}`
      + `${btn({ label: 'Take this step', kind: 'quiet', id: 'teamTakeStep' })}${btn({ label: 'Open the bill', kind: 'link', href: billHref(s.bill) })}</div>`
      + `<p class="team-fnote">${esc(pn(h))} gets this in Slack. If you take the step, ${esc(pn(h))} is told too.${leadsLiveOn() ? '' : ' On the practice copy nothing is sent.'}</p>`
    : `<div class="acts">${btn({ label: 'Take this step', kind: 'filled', id: 'teamTakeStep' })}${btn({ label: 'Open the bill', kind: 'link', href: billHref(s.bill) })}</div><p class="team-fnote">If you take the step, you lead the bill.</p>`;
  return sheetTop(H, s.issue?.name && !sameNick(s.name, s.issue) ? s.issue.name : '', title, s.bill) + due + facts + say + acts;
}
function billSheet(x, H) {
  const f = billFacts(x.b), i = f.issue;
  const facts = kv([['HIPHI’s position', posPill(x.b)], ['Issue', issueLine(i.name, i.lead, x.name)], ['Where it stands', esc(f.stands)], f.next ? ['Next', esc(f.next)] : null]);
  return sheetTop(H, 'A bill with no lead', 'Nobody leads this bill.', x.b) + facts + '<p class="team-p">Take it to lead it yourself, or give it to a teammate.</p>'
    + `<div class="acts">${btn({ label: 'Take it', kind: 'filled', id: 'teamTakeIt' })}${btn({ label: 'Give to…', kind: 'quiet', href: `#/team/give/${enc(x.id)}` })}</div>`;
}
const doneTitle = d => (d.kind === 'give' ? `${pn(d.to)} leads ${d.bill.name} now.` : d.kind === 'step' ? `You have ${d.verb} on ${d.bill.name} now.` : `You lead ${d.bill.name} now.`);
function doneSheet(d, me, nextHref, H) {
  const b = d.bill, who = overseer(me), look = who ? `${pn(who)} will look over the change.` : 'An admin will look over the change.';
  const sub = d.kind === 'give' ? `${look} ${pn(d.to)} is told.` : d.kind === 'step' ? `${look} ${d.holder ? `${pn(d.holder)} is told.` : 'Nothing else needs you.'}` : `${look} Nothing else needs you.`;
  return `<div class="team-done"><span class="team-tick">${ic('check')}</span><h${H} class="team-h"${H === 1 ? '' : ' id="teamSheetH"'}>${esc(doneTitle(d))}</h${H}><p class="team-bill">${billName(b.b, { href: billHref(b.b) })}</p><p class="team-p">${esc(sub)}</p>${msgBox(leadMessages([d.rec]))}`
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
  const rows = lateSteps(me), leads = noLeadBills();
  if (kind === 'give') { const x = leads.find(y => y.id === key); return x ? givePage(x, ctx) : gonePage(ctx, 'That bill has a lead now.', 'Someone took it, or it has stopped.'); }
  if (kind && !['step', 'bill', 'done'].includes(kind)) return gonePage(ctx, 'That is not a page of Team.', '');
  let r = null, x = null, d = null;
  if (kind === 'step') { r = rows.find(y => y.id === key); if (!r) return gonePage(ctx, 'That step is not late any more.', 'It may have been done, or someone took it.'); }
  else if (kind === 'bill') { x = leads.find(y => y.id === key); if (!x) return gonePage(ctx, 'That bill has a lead now.', 'Someone took it, or it has stopped.'); }
  else if (kind === 'done') { d = ui.done[key]; if (!d) return gonePage(ctx, 'That change is not on this page any more.', ''); }
  else if (!phone) { if (rows[0]) r = rows[0]; else if (leads[0]) x = leads[0]; }   // a laptop: the first row is open beside the list
  const alone = phone && !!kind;   // a phone: the picked sheet is the whole page
  const H = alone ? 1 : 2, nextHref = leads[0] ? `#/team/bill/${enc(leads[0].id)}` : '';
  const sheet = r ? stepSheet(r, me, H) : x ? billSheet(x, H) : d ? doneSheet(d, me, nextHref, H) : '';
  if (r && rows.indexOf(r) >= LATE_CAP) ui.moreLate = true;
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
  return { title, name: alone ? (r ? 'the step' : x ? 'the bill' : 'Team') : 'Team', html, bind: root => bind(root, ctx, { r, x }) };
}

// ---------------------------------------------------------------------------------- what the buttons do
function afterDone(ctx, rec, d) {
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
    on('teamTell', () => { if (told.has(r.id)) return; tell(r, me); ctx.refresh(); });   // once per step: a second click finds it told already
    on('teamUntell', () => { untell(r.id); ctx.refresh(); });
    on('teamTakeStep', async e => {
      const s = r.step, bill = { b: s.bill, id: s.bill.id, name: s.name, no: s.no }, from = [...(S.assignments?.[s.bill.id] || [])].map(advocate).filter(Boolean);
      const res = await whileSaving(e.currentTarget, 'Taking', one(s.bill.id, me.id));
      if (res.refused) return ctx.toast(res.refused, { ms: 6000 });
      const rec = res.recs[0];
      let msgId = null;
      // live, the database tells the old lead itself (Slack); this in-memory note is the practice copy's (staff7/team.js)
      if (r.holder && !leadsLiveOn()) {
        const m = { id: 'tm-' + Date.now().toString(36), bill_id: s.bill.id, advocate_id: me.id, body: `@${pn(r.holder)} ${pn(me)} took ${s.verb} for ${s.name}.`, created_at: new Date().toISOString(), to: r.holder.id };
        (S.messages ??= {})[m.bill_id] ??= []; S.messages[m.bill_id].push(m); msgId = m.id;
      }
      afterDone(ctx, rec, { kind: 'step', rec, bill, from, to: me, verb: s.verb, holder: r.holder, stepId: r.id, msgId });
    });
  }
  if (x) on('teamTakeIt', async e => {
    const res = await whileSaving(e.currentTarget, 'Taking', one(x.id, me.id));
    if (res.refused) return ctx.toast(res.refused, { ms: 6000 });
    afterDone(ctx, res.recs[0], { kind: 'take', rec: res.recs[0], bill: x, from: [], to: me });
  });
}
