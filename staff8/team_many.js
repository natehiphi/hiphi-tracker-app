// staff8 · Team, "Many at once" (R-431; staff7/team_many.js, R-398 piece 6 part 2): bills only. Filter by whose bills, issue and position,
// tick bills, then "Give N to…" or "Take N". One change is one group: each bill gets its own record, all with one group id, and ONE Undo
// puts every bill back. Addresses: #/team/many (the list), #/team/many/give (who should lead the ticked bills), #/team/many/done/<group>.
// The filters and the ticks are kept for the visit. The write is staff7's: setLeads(ids, to, leadGroupId()) and undoLeadChanges(recs).
import { S, advocate, POSITIONS, setLeads, undoLeadChanges, leadGroupId } from '../staff6/data.js';
import { posWords as posOf } from '../staff7/steps.js';
import { noLeadBills, ledBills, leadsOf, rowOf, sortRows, people, whileSaving, overseer, sameNick, leadMessages } from '../staff7/team_data.js';
import { backBar, btn, esc, ic, quiet, posPill } from './parts.js';
import { enc, pn, undoMs, plural, setLabel, teamTabs, msgBox, pickList, bindPick, gonePage } from './team_kit.js';

const CAP = 11;
const ui = { who: 'nolead', issue: '', pos: '', all: false, ticked: new Set(), pick: '', pickFor: '', done: Object.create(null) };
const bills = n => plural(n, 'bill', 'bills');

// ---------------------------------------------------------------------------------- the rows
const issueIdsOf = b => (S.billIssues || []).filter(x => x.bill_id === b.id).map(x => String(x.issue_id));
function baseRows() {
  if (ui.who !== 'nolead') { const a = advocate(ui.who); if (a && a.is_active !== false) return sortRows(ledBills(a).map(rowOf)); ui.who = 'nolead'; }
  return noLeadBills();
}
const filtered = base => base.filter(r => (!ui.issue || issueIdsOf(r.b).includes(ui.issue)) && (!ui.pos || r.b.position === ui.pos));
const mine = (r, me) => (S.assignments?.[r.id] || []).length === 1 && S.assignments[r.id][0] === me.id;
const joinNames = names => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
// HTML: each bill by its name and its number ("Disposable e-cigarette ban · HB 1523", BUILD.md section 1), the name's last word kept with
// its number, as on the rows; more than three end "and 4 more"
const numbered = r => `${esc(r.name)}&nbsp;<span class="bn-no">· ${esc(r.no)}</span>`;
const namesLine = rows => (rows.length <= 3 ? joinNames(rows.map(numbered)) : `${rows.slice(0, 3).map(numbered).join(', ')} and ${rows.length - 3} more`);
const lede = (n, who) => (who === 'nolead' ? (n ? `${plural(n, 'bill has', 'bills have')} no lead.` : 'Every bill has a lead.') : `${pn(advocate(who))} leads ${bills(n)}.`);

function options(base) {
  const iss = new Map(), pos = new Map();
  for (const r of base) { for (const id of issueIdsOf(r.b)) { const i = (S.issues || []).find(x => String(x.id) === id); if (i && !i.archived_at) iss.set(id, i.name); } if (r.b.position) pos.set(r.b.position, posOf(r.b)); }
  if (ui.issue && !iss.has(ui.issue)) ui.issue = ''; if (ui.pos && !pos.has(ui.pos)) ui.pos = '';
  const order = POSITIONS.map(p => p[0]);
  return { iss: [...iss].sort((a, b) => a[1].localeCompare(b[1], 'en')), pos: [...pos].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])) };
}
function filtersHTML(rows, o) {
  const who = [['nolead', 'No lead yet']].concat(people().map(a => [a.id, `${pn(a)} · ${leadsOf(a)}`]).filter(([id]) => leadsOf(advocate(id)) > 0 || id === ui.who));
  const sel = (id, label, opts, cur) => `<label class="team-f" for="${id}"><span>${label}</span><select id="${id}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const all = rows.length > 0 && rows.every(r => ui.ticked.has(r.id));
  // a filter with nothing to choose (no bills to narrow) and "Select all" with nothing to tick are left out, so an empty list stays calm
  return `<div class="team-tool">${sel('teamWho', 'Whose bills', who, ui.who)}${o.iss.length ? sel('teamIssue', 'Issue', [['', 'All issues'], ...o.iss], ui.issue) : ''}${o.pos.length ? sel('teamPos', 'Position', [['', 'All positions'], ...o.pos], ui.pos) : ''}`
    + `${rows.length ? `<label class="team-all"><input type="checkbox" id="teamAll"${all ? ' checked' : ''}><span>Select all ${rows.length}</span></label>` : ''}</div>`;
}
// one bill: the whole row is the tick box's label, so a tap anywhere on it ticks it
const rowHTML = (r, on) => {
  const ld = r.issue.lead, iss = sameNick(r.name, r.issue) ? (ld ? `${pn(ld)} leads the issue` : '') : `${r.issue.name}${ld ? ` · ${pn(ld)} leads it` : ''}`;
  return `<li><label class="team-m${on ? ' on' : ''}"><input type="checkbox" class="team-chk" data-id="${esc(r.id)}"${on ? ' checked' : ''}>`
    + `<span class="team-m-b"><b>${esc(r.name)}</b>&nbsp;<span class="bn-no">· ${esc(r.no)}</span></span><span class="team-m-i">${esc(iss)}</span><span class="team-m-p">${posPill(r.b)}</span><span class="team-m-w">${esc(r.next.words)}</span></label></li>`;
};
const footHTML = (n, take) => (n
  ? `<p class="team-picked" id="teamPicked">${bills(n)} picked</p>${btn({ label: `Give ${n} to…`, kind: 'filled', id: 'teamGiveN' })}${btn({ label: take ? `Take ${take}` : 'Take', kind: 'quiet', id: 'teamTakeN', disabled: !take })}${btn({ label: 'Clear the ticks', kind: 'link', id: 'teamClear' })}`
  : `<p class="team-picked" id="teamPicked">Tick the bills first.</p>${btn({ label: 'Give to…', kind: 'quiet', id: 'teamGiveN', disabled: true })}${btn({ label: 'Take', kind: 'quiet', id: 'teamTakeN', disabled: true })}`);

function listPage(ctx, base, rows) {
  const me = ctx.me, o = options(base), head = ui.who === 'nolead' ? 'No lead yet' : `${pn(advocate(ui.who))} leads`, shown = ui.all ? rows : rows.slice(0, CAP);
  const t = rows.filter(r => ui.ticked.has(r.id)), take = t.filter(r => !mine(r, me)).length;
  const more = rows.length > CAP ? `<p class="team-more"><span>${ui.all ? `Showing all ${rows.length}` : `Showing ${CAP} of ${rows.length}`}</span> ${btn({ label: ui.all ? 'Show fewer' : 'Show all', kind: 'link', id: 'teamShowAll' })}</p>` : '';
  const list = rows.length ? `<ul class="team-mrows" id="teamBody">${shown.map(r => rowHTML(r, ui.ticked.has(r.id))).join('')}</ul>${more}`
    : ui.who === 'nolead' && !ui.issue && !ui.pos ? quiet('To move a teammate’s bills to someone else, pick the teammate under Whose bills.', { icon: 'users' }) : quiet('No bills match.', { icon: 'circle-check' });
  const html = `<div class="wrap team">${backBar(ctx)}<header class="team-head"><div><h1 class="page-h">Team</h1><p class="lede">${esc(lede(base.length, ui.who))}</p></div>${teamTabs('many')}</header>`
    + `${filtersHTML(rows, o)}<section class="team-sec" aria-labelledby="teamManyH"><h2 class="kick" id="teamManyH">${esc(head)} <span class="count">${rows.length}</span></h2>${list}</section>`
    + `${rows.length ? `<div class="team-foot" id="teamFoot">${footHTML(t.length, take)}</div>` : ''}</div>`;
  return { title: 'Team · Many at once', name: 'the list', html, bind: root => bindList(root, ctx, rows) };
}

// ---------------------------------------------------------------------------------- give
// people who lead the issue for some of the ticked bills come first, most first; the viewer has Take
function givePeople(rows, me) {
  const n = new Map(); for (const r of rows) { const l = r.issue.lead; if (l) n.set(l.id, (n.get(l.id) || 0) + 1); }
  const all = people().filter(a => a.id !== me.id).sort((p, q) => (n.get(q.id) || 0) - (n.get(p.id) || 0) || leadsOf(p) - leadsOf(q) || pn(p).localeCompare(pn(q), 'en'));
  return { all, n };
}
function givePage(ctx, rows, t) {
  const me = ctx.me, { all, n } = givePeople(t, me), key = t.map(r => r.id).join(','), N = t.length;
  if (ui.pickFor !== key || !all.some(a => a.id === ui.pick)) { ui.pickFor = key; ui.pick = all[0] && n.get(all[0].id) ? all[0].id : ''; }
  const p = all.find(a => a.id === ui.pick);
  const html = `<div class="wrap reading team">${backBar(ctx)}<h1 class="page-h" id="teamGiveQ">Who should lead ${N === 1 ? 'this bill' : `these ${N} bills`}?</h1><p class="lede">${namesLine(t)}</p>`
    + pickList(all, ui.pick, { labelledby: 'teamGiveQ', flag: a => (n.get(a.id) ? `leads the issue for ${n.get(a.id)} of these` : '') })
    + `<div class="acts">${btn({ label: p ? `Give ${N} to ${pn(p)}` : `Give ${N} to…`, kind: 'filled', id: 'teamGiveGo', disabled: !p })}</div></div>`;
  return { title: `Give ${bills(N)}`, name: 'the pick', html, bind: root => {
    bindPick(root, (id, name) => { ui.pick = id; const gb = root.querySelector('#teamGiveGo'); gb.disabled = false; setLabel(gb, `Give ${N} to ${name}`); });
    root.querySelector('#teamGiveGo')?.addEventListener('click', e => { const to = advocate(ui.pick); if (to) apply(ctx, rows, to, e.currentTarget); });
  } };
}

// ---------------------------------------------------------------------------------- done
const doneTitle = d => (d.kind === 'give' ? `${pn(d.to)} leads ${d.n} more ${d.n === 1 ? 'bill' : 'bills'} now.` : `You lead ${d.n} more ${d.n === 1 ? 'bill' : 'bills'} now.`);
function donePage(ctx, d) {
  const w = overseer(ctx.me), look = w ? `${pn(w)} will look over the change.` : 'An admin will look over the change.';
  const sub = d.kind === 'give' ? `${pn(d.to)} gets one message listing ${d.n === 1 ? 'it' : 'them'}. ${look}` : `${look} Nothing else needs you.`;
  const html = `<div class="wrap reading team">${backBar(ctx)}<div class="team-done"><span class="team-tick">${ic('check')}</span><h1 class="page-h">${esc(doneTitle(d))}</h1><p class="lede">${namesLine(d.rows)}</p><p class="team-p">${esc(sub)}</p>${msgBox(leadMessages(d.recs))}`
    + `<div class="acts">${btn({ label: 'Open the list again', kind: 'quiet', href: '#/team/many' })}</div></div></div>`;
  return { title: 'Done', name: 'the change', html };
}

export function manyPage(rt, ctx) {
  const sub = rt.parts[1] || '', key = rt.parts.slice(2).join('/');
  const base = baseRows(), rows = filtered(base), ids = new Set(rows.map(r => r.id));
  for (const id of [...ui.ticked]) if (!ids.has(id)) ui.ticked.delete(id);
  if (sub === 'done') { const d = ui.done[key]; return d ? donePage(ctx, d) : gonePage(ctx, 'That change is not on this page any more.', ''); }
  if (sub === 'give') { const t = rows.filter(r => ui.ticked.has(r.id)); if (t.length) return givePage(ctx, rows, t); }   // nothing ticked: the list
  return listPage(ctx, base, rows);
}

// ---------------------------------------------------------------------------------- what the controls do
async function apply(ctx, rows, to, btnEl) {   // to: a teammate (give) or me (take)
  const me = ctx.me, picked = rows.filter(r => ui.ticked.has(r.id)), chosen = to.id === me.id ? picked.filter(r => !mine(r, me)) : picked;
  const res = await whileSaving(btnEl, to.id === me.id ? 'Taking' : 'Giving', setLeads(chosen.map(r => r.id), to.id, leadGroupId()));
  const { group, recs } = res;
  if (res.refused) { ctx.toast(res.refused, { ms: 6000 }); if (recs.length) ctx.refresh(); return; }   // some of the bills may have changed before the one that failed: the page shows them as they are now
  if (!recs.length) return;
  const d = { kind: to.id === me.id ? 'take' : 'give', to, n: recs.length, rows: chosen, recs };
  ui.done[group] = d; ui.ticked.clear();
  ctx.toast(d.kind === 'give' ? `${bills(d.n)} given to ${pn(to)}.` : doneTitle(d), { undo: () => undo(ctx, group), ms: undoMs() });
  ctx.go(`#/team/many/done/${enc(group)}`, { replace: true });
}
async function undo(ctx, group) {   // one Undo for the whole group
  const d = ui.done[group]; if (!d) return;
  const r = await undoLeadChanges(d.recs);
  if (r && r.refused) { ctx.toast(r.refused, { ms: 6000 }); return; }
  delete ui.done[group];
  ctx.go('#/team/many', { replace: true });
  ctx.toast('Put back. Nothing was changed.', { ms: 5000 });
}
function bindList(root, ctx, rows) {
  const me = ctx.me, $ = id => root.querySelector('#' + id), on = (id, fn) => $(id)?.addEventListener('click', fn);
  // a filter draws the list again in place; the focus stays on the filter that was changed (the frame keeps a focus the browser gave it; this
  // makes sure of it however the choice was made)
  const set = (id, k, extra) => $(id)?.addEventListener('change', e => { ui[k] = e.target.value; ui.all = false; if (extra) extra(); ctx.refresh(); document.getElementById(id)?.focus({ preventScroll: true }); });
  set('teamWho', 'who', () => { ui.issue = ''; ui.pos = ''; ui.ticked.clear(); }); set('teamIssue', 'issue'); set('teamPos', 'pos');
  on('teamShowAll', () => { ui.all = !ui.all; ctx.refresh(); });
  // ticks change the tint, the "Select all" box and the foot in place: nothing is drawn again, so the focus stays on the box
  const sync = () => {
    const t = rows.filter(r => ui.ticked.has(r.id)), take = t.filter(r => !mine(r, me)).length;
    root.querySelectorAll('.team-chk').forEach(c => { const o = ui.ticked.has(c.dataset.id); c.checked = o; c.closest('.team-m').classList.toggle('on', o); });
    const all = $('teamAll'); if (all) { all.checked = rows.length > 0 && t.length === rows.length; all.indeterminate = t.length > 0 && t.length < rows.length; }
    const f = $('teamFoot'); if (f) { f.innerHTML = footHTML(t.length, take); wireFoot(); }
  };
  const wireFoot = () => {
    on('teamGiveN', () => ctx.go('#/team/many/give'));
    on('teamTakeN', e => apply(ctx, rows, me, e.currentTarget));
    on('teamClear', () => { ui.ticked.clear(); sync(); $('teamAll')?.focus(); });
  };
  root.querySelectorAll('.team-chk').forEach(c => c.addEventListener('change', () => { if (c.checked) ui.ticked.add(c.dataset.id); else ui.ticked.delete(c.dataset.id); sync(); }));
  $('teamAll')?.addEventListener('change', e => { if (e.target.checked) rows.forEach(r => ui.ticked.add(r.id)); else rows.forEach(r => ui.ticked.delete(r.id)); sync(); });
  { const t = rows.filter(r => ui.ticked.has(r.id)), all = $('teamAll'); if (all) all.indeterminate = t.length > 0 && t.length < rows.length; }
  wireFoot();
}
