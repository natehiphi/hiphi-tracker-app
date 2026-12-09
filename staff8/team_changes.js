// staff8 · Team, the admins' look-over of lead changes (R-431; staff7/do_leads.js, R-398 piece 6 part 3). #/team/changes (staff7's
// #/do/leads comes here too). Every take or give already counts; an admin looks at each one and approves it, or puts it back (the earlier
// lead returns, both people are told). A group (many bills at once) is one row. A bill taken from, or given away by, an existing lead comes
// before one nobody led; then newest first. Admins only. The writes are staff7's: approveRecs / unapproveRecs / putBackRecs / unputBackRecs.
// Put back's buttons carry data-putback, never data-back: the frame answers any [data-back] click (and Escape) with Back.
import { S, advocate, leadsLiveOn } from '../staff6/data.js';
import { billName as nameOf, billNo } from '../staff7/steps.js';
import { pendingUnits, approveRecs, unapproveRecs, putBackRecs, unputBackRecs, putBackMessages, whileSaving } from '../staff7/team_data.js';
import { backBar, btn, esc, ic, avatar, dayTime } from './parts.js';
import { pn, plural, msgBox, gonePage } from './team_kit.js';

const HST = { timeZone: 'Pacific/Honolulu' }, DAY = 864e5;
const ymd = t => new Date(t).toLocaleDateString('en-CA', HST), clock = t => new Date(t).toLocaleTimeString('en-US', { ...HST, hour: 'numeric', minute: '2-digit' });
const ui = { open: new Set(), note: '' };
const bill = id => (S.bills || []).find(b => b.id === id);

// "today 9:40 AM" / "yesterday 4:32 PM" / "Fri 11:05 AM" (staff7/do_leads.js whenWords)
const whenWords = t => { const d = ymd(t), now = Date.now(); return d === ymd(now) ? `today ${clock(t)}` : d === ymd(now - DAY) ? `yesterday ${clock(t)}` : dayTime(t); };
const joinNames = ns => (ns.length <= 1 ? ns.join('') : ns.length === 2 ? ns.join(' and ') : `${ns[0]} and ${ns.length - 1} others`);
// "nobody led them" / "Patrick led it" / "Kevin and 2 others led them"
function ledWords(recs) {
  const ids = [...new Set(recs.flatMap(r => (r.from || []).filter(id => id !== r.to)))].map(advocate).filter(Boolean), many = recs.length > 1;
  return !ids.length ? `nobody led ${many ? 'them' : 'it'}` : `${joinNames(ids.map(pn))} led ${many ? 'them' : 'it'}`;
}
const units = () => pendingUnits().sort((x, y) => (y.unusual - x.unusual) || y.at - x.at);

function rowHTML(u, k) {
  const r0 = u.recs[0], by = advocate(r0.by), to = advocate(r0.to), took = by && to && by.id === to.id, many = u.recs.length > 1, open = ui.open.has(u.key);
  const b0 = bill(r0.bill_id), what = many ? `${u.recs.length} bills` : b0 ? `<b>${esc(nameOf(b0))}</b>&nbsp;<span class="bn-no">· ${esc(billNo(b0))}</span>` : 'a bill';
  const plain = many ? `${u.recs.length} bills` : b0 ? `${nameOf(b0)} ${billNo(b0)}` : 'a bill';
  const verb = took ? `${esc(pn(by))} took ${what}` : `${esc(pn(by))} gave ${what} to ${esc(pn(to))}`;
  const see = many ? ` · ${btn({ label: open ? `Hide the ${u.recs.length}` : `See the ${u.recs.length}`, kind: 'link', attrs: `data-see="${esc(u.key)}" aria-expanded="${open}"` })}` : '';
  const list = many && open ? `<ul class="team-lc-bills">${u.recs.map(r => { const b = bill(r.bill_id); return `<li>${b ? `${esc(nameOf(b))}&nbsp;<span class="bn-no">· ${esc(billNo(b))}</span>` : 'A bill'}</li>`; }).join('')}</ul>` : '';
  return `<li class="team-lc" data-unit="${k}">${avatar(by, { small: true })}<div class="team-lc-t"><p class="team-lc-1">${verb}</p><p class="team-lc-2">${esc(cap(whenWords(u.at)))} · ${esc(ledWords(u.recs))}${see}</p>${list}</div>`
    + `<div class="team-lc-a">${btn({ label: 'Approve', kind: 'quiet', attrs: `data-ok="${esc(u.key)}" aria-label="Approve: ${esc(pn(by))}, ${esc(plain)}"` })}${btn({ label: 'Put back', kind: 'quiet', attrs: `data-putback="${esc(u.key)}" aria-label="Put back: ${esc(pn(by))}, ${esc(plain)}"` })}</div></li>`;
}
const cap = s => String(s).replace(/^./, c => c.toUpperCase());

export function changesPage(rt, ctx) {
  const me = ctx.me;
  // someone who is not an admin (an old link, or staff7's #/do/leads typed in) is told plainly whose page this is, not that a step went away
  if (!me?.is_admin) return gonePage(ctx, 'Only admins look over lead changes.', 'A lead change you make counts at once, and an admin looks it over. Your open steps are on Home.', { title: 'Lead changes', home: true });
  const us = units(), note = ui.note;
  const html = !us.length
    ? `<div class="wrap reading team">${backBar(ctx)}<div class="team-done"><span class="team-tick">${ic('check')}</span><h1 class="page-h">All lead changes are looked over.</h1><p class="team-p">Nothing else needs you here.</p>${note}</div></div>`
    : `<div class="wrap reading team">${backBar(ctx)}<h1 class="page-h">Look over ${plural(us.length, 'lead change', 'lead changes')}</h1><p class="lede">These already count. Approve them, or put one back.</p>${note}`
      + `<ul class="team-lcs">${us.map(rowHTML).join('')}</ul><div class="acts">${btn({ label: `Approve all ${us.length}`, kind: 'filled', id: 'teamApproveAll' })}</div></div>`;
  return { title: 'Lead changes', name: 'the lead changes', html, bind: root => bind(root, ctx) };
}

function bind(root, ctx) {
  const me = ctx.me, find = k => pendingUnits().find(u => u.key === k), fail = words => ctx.toast(words, { ms: 6000 });
  // Live, the database has no un-approve, so an approval offers no Undo there; the practice copy keeps its Undo (staff7/do_leads.js)
  const approve = async (us, words, el) => {
    const recs = us.flatMap(u => u.recs), r = await whileSaving(el, 'Approving', approveRecs(recs, me));
    if (r && r.refused) return fail(r.refused);
    ui.note = ''; ctx.toast(words, { undo: leadsLiveOn() ? null : () => { unapproveRecs(recs); }, ms: 10000 }); ctx.refresh();
  };
  root.querySelectorAll('[data-see]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.see; if (ui.open.has(k)) ui.open.delete(k); else ui.open.add(k); ctx.refresh(); }));
  root.querySelectorAll('[data-ok]').forEach(b => b.addEventListener('click', () => { const u = find(b.dataset.ok); if (u) approve([u], u.recs.length > 1 ? `Approved ${u.recs.length} bills.` : 'Approved.', b); }));
  root.querySelectorAll('[data-putback]').forEach(b => b.addEventListener('click', async () => {
    const u = find(b.dataset.putback); if (!u) return; const recs = u.recs, msgs = putBackMessages(recs, me);
    const r = await whileSaving(b, 'Putting back', putBackRecs(recs, me));   // live: all of them or none (one transaction); the database's own words when it refuses
    if (r && r.refused) return fail(r.refused);
    ui.note = msgBox(msgs);
    ctx.toast(recs.length > 1 ? `Put back ${recs.length} bills.` : 'Put back.', { undo: leadsLiveOn() ? null : () => { unputBackRecs(recs); ui.note = ''; }, ms: 10000 });
    ctx.refresh();
  }));
  root.querySelector('#teamApproveAll')?.addEventListener('click', e => { const us = units(); if (us.length) approve(us, `Approved ${plural(us.length, 'lead change', 'lead changes')}.`, e.currentTarget); });
}
