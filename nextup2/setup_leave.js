// Next Up 2, Setup: somebody leaves, and everything they have goes to others (R-451; v6 has it in staff6/people.js, "Leaving or away?"). First the whole list, with a person for each part;
// then one press moves it, turns the account off and tells whoever got something. If a part fails on the way, what was moved goes back. One Undo takes all of it back, as long as this page stays open.
//   bills        led alone: set_bill_leads, one call for each new lead, who then gets one message from the tracker instead of one for each bill. Led by two: it would take the other lead off,
//                so only the leaver comes off (setOwner) and the other goes on alone
//   testimony    given to them or sent by them, and not in yet: goes with its bill (set_letter_holder)
//   coalitions, issues, to-dos on bills, hearings they said they go to
import * as M from './m.js';
import * as S2 from './setup_parts.js';
import { S, DB, DEMO } from '../staff6/data.js';
import { diedish } from '../staff6/model.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { saveStore } from './keep.js';
import { put } from './setup_team.js';
const { esc } = K, { few, stop, cap } = S2;
const person = id => (S.advocates || []).find(a => a.id === id) || null, name = id => M.nameOfId(id), live = id => { const a = person(id); return !!a && a.is_active !== false; }, words1 = b => `${b.nickname || M.bill(numOf(b))?.name || 'A bill'}, ${numOf(b).replace(' ', '\u00a0')}`, numOf = b => String(b.bill_number).replace(/^([A-Z]+)0*(\d)/, '$1 $2');
const OPEN = /^(draft|review|second_review|approved)$/, billOf = id => (S.bills || []).find(b => b.id === id), leadsOf = b => S.assignments?.[b.id] || [];

// ---------- what somebody has ----------
const ahead = d => { const h = (S.hearings || []).find(x => x.id === d.hearing_id); return !h || M.toT(h.scheduled_at) > M.now() - 24; };
/** has(a): everything that needs somebody else. Bills that have stopped keep the name, as a record of who worked on them */
export function has(a) {
  const l = (S.bills || []).filter(b => leadsOf(b).includes(a.id)), bills = l.filter(b => b.tracked !== false && !diedish(b));
  return { bills: bills.filter(b => !leadsOf(b).some(x => x !== a.id && live(x))), shared: bills.filter(b => leadsOf(b).some(x => x !== a.id && live(x))), stopped: l.length - bills.length,
    letters: Object.values(S.drafts || {}).flat().filter(d => OPEN.test(d.status) && billOf(d.bill_id) && ahead(d) && (d.held_by === a.id || d.submitted_by === a.id && !(d.held_by && live(d.held_by)))),
    coalitions: (S.campaigns || []).filter(c => c.owner_id === a.id), issues: (S.issues || []).filter(i => i.owner_id === a.id && !i.archived_at), todos: Object.values(S.todos || {}).flat().filter(t => t.assignee_id === a.id && !t.done && billOf(t.bill_id)),
    going: (S.hearings || []).filter(h => (S.attend?.[h.id] || []).includes(a.id) && M.toT(h.scheduled_at) > M.now()) };
}
const parts1 = h => [h.bills.length + h.shared.length && few(h.bills.length + h.shared.length, 'bill'), h.letters.length && few(h.letters.length, 'testimony', 'testimonies'), h.coalitions.length && few(h.coalitions.length, 'coalition'), h.issues.length && few(h.issues.length, 'issue'), h.todos.length && few(h.todos.length, 'to-do'), h.going.length && `${few(h.going.length, 'hearing')} to go to`].filter(Boolean);
export const words = h => M.list(parts1(h));

// ---------- who takes what ----------
const picked = {};      // id -> { all, 'b:<coalition>': id, … }
const fallback = a => (S.advocates || []).find(x => x.id !== a.id && live(x.id) && x.is_admin && x.initials === 'NT') || (S.me?.id !== a.id ? S.me : null) || (S.advocates || []).find(x => x.id !== a.id && live(x.id) && x.is_admin);
/** v6's suggestion: whoever has the coalition; when that is the leaver, whoever leads most of its other bills; else Nate */
function cover(c, a) {
  if (c && c.owner_id !== a.id && live(c.owner_id)) return [c.owner_id, `has the coalition already`]; if (!c) return [fallback(a)?.id, 'nobody else is on them']; const n = new Map();
  for (const b of S.bills || []) if (b.tracked !== false && (S.billCampaigns?.[b.id] || []).includes(c.id) && !diedish(b)) for (const id of leadsOf(b)) if (id !== a.id && live(id)) n.set(id, (n.get(id) || 0) + 1);
  const [id, k] = [...n].sort((x, y) => y[1] - x[1])[0] || []; return id ? [id, `leads ${few(k, 'other bill')} of ${c.name}`] : [fallback(a)?.id, `nobody else is on ${c.name}`];
}
const coalition = b => (S.campaigns || []).find(c => (S.billCampaigns?.[b.id] || []).includes(c.id)) || null;
const grouped = (l, key) => { const m = new Map(); l.forEach(x => { const k = key(x); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); }); return [...m]; };
/** the parts, each with the person it goes to: { key, kind, say, items, to, why } */
export function plan(a) {
  const h = has(a), p = picked[a.id] || {}, l = [], to = (key, sug) => live(p[key]) && p[key] !== a.id ? p[key] : live(p.all) && p.all !== a.id ? p.all : sug, add = (kind, key, say, items, [sug, why]) => l.push({ kind, key, say, items, sug, why, to: to(key, sug) });
  for (const [c, items] of grouped(h.bills, coalition)) add('bills', `b:${c?.id || 'none'}`, `${few(items.length, 'bill')}${c ? `, ${c.name}` : ' in no coalition'}`, items, cover(c, a));
  for (const c of h.coalitions) add('coalition', `c:${c.id}`, `The coalition ${c.name}`, [c], cover(c, a));
  const helper = i => (S.issueHelpers || []).find(x => x.issue_id === i.id && x.advocate_id !== a.id && live(x.advocate_id))?.advocate_id || null;      // issues go together: those that somebody helps with to them, the rest to one person
  for (const [who, items] of grouped(h.issues, helper)) { const one = items.length === 1, it = one ? 'it' : 'them'; add('issue', `i:${who || 'none'}`, one ? `The issue ${items[0].name}` : few(items.length, 'issue'), items, who ? [who, `helps with ${it}`] : [fallback(a)?.id, `nobody else helps with ${it}`]); }
  const heir = b => leadsOf(b).find(x => x !== a.id && live(x)) || l.find(x => x.kind === 'bills' && x.items.includes(b))?.to;      // who leads the bill afterwards
  for (const t of h.todos) { const b = billOf(t.bill_id); add('todo', `t:${t.id}`, `To do: ${t.title}`, [t], heir(b) ? [heir(b), 'leads the bill'] : [fallback(a)?.id, 'its bill has no lead']); }
  const letters = h.letters.map(d => { const b = billOf(d.bill_id); return { d, b, to: heir(b) || fallback(a)?.id }; });
  return { a, h, parts: l, letters, stay: h.shared.map(b => ({ b, to: leadsOf(b).filter(x => x !== a.id && live(x)) })) };
}
const gets = p => { const m = new Map(), add = (id, w, b) => { const g = m.get(id) || m.set(id, { words: [], bills: [] }).get(id); g.words.push(w); if (b) g.bills.push(b); };
  p.parts.forEach(x => { if (x.kind === 'bills') { add(x.to, x.say); m.get(x.to).bills.push(...x.items); } else add(x.to, x.kind === 'todo' ? `a to-do on ${numOf(billOf(x.items[0].bill_id))}` : x.say.replace(/^The/, 'the'), x.kind === 'todo' ? billOf(x.items[0].bill_id) : null); });
  p.letters.forEach(x => add(x.to, `the testimony on ${numOf(x.b)}`, x.b)); return m; };

// ---------- the move ----------
const db = () => S.supa, fine = r => { if (r.error) throw r.error; return r.data; }, same = (a, b) => a.slice().sort().join() === b.slice().sort().join();
async function leadsNow(ids) {
  if (DEMO) return Object.fromEntries(ids.map(id => [id, (S.assignments[id] || []).slice()])); const m = Object.fromEntries(ids.map(id => [id, []]));
  for (let i = 0; i < ids.length; i += 100) fine(await db().from('bill_assignments').select('bill_id,advocate_id').in('bill_id', ids.slice(i, i + 100))).forEach(r => m[r.bill_id]?.push(r.advocate_id)); return m;
}
const setLeads = async (ids, to, group) => { for (let i = 0; i < ids.length; i += 150) { const l = ids.slice(i, i + 150); if (!DEMO) fine(await db().rpc('set_bill_leads', { p_bill_ids: l, p_to: to, p_group: group })); l.forEach(id => { S.assignments[id] = to ? [to] : []; }); } };
const holder = async (d, to, expect) => { if (DEMO) { Object.assign(d, { held_by: to, held_at: to ? new Date().toISOString() : null }); return; } Object.assign(d, fine(await db().rpc('set_letter_holder', { p_draft: d.id, p_to: to, p_expect: expect || null }))); };
const owned = async (table, id) => DEMO ? null : fine(await db().from(table).select('owner_id').eq('id', id).maybeSingle())?.owner_id;
const ours = async (table, id, to) => DEMO || await owned(table, id) === to;

// Each step of the Undo answers with the names of what somebody else has changed since: theirs stays, and the page says so.
async function hand(a, p, keep) {
  const undo = [], at = `leave:${a.id}`, all = p.h.bills.concat(p.h.shared), first = name(a.id);
  // Read again before anything moves: a lead somebody added in the meantime would be taken off without a word.
  const now = await leadsNow(all.map(b => b.id)), other = all.filter(b => !same(now[b.id], leadsOf(b))); if (other.length) { other.forEach(b => { S.assignments[b.id] = now[b.id]; }); stop(`${M.list(other.map(numOf))}: who leads ${other.length === 1 ? 'it' : 'them'} changed a moment ago. Look at the list again. Nothing was moved.`); }
  const swap = async (b, to) => { const back = await DB.setOwner(b.id, to, a.id); undo.push(async () => { await back(); return null; }); };
  try {
    for (const [to, l] of grouped(p.parts.filter(x => x.kind === 'bills'), x => x.to)) {
      const bills = l.flatMap(x => x.items), ids = bills.filter(b => leadsOf(b).length === 1).map(b => b.id), group = ids.length > 1 ? crypto.randomUUID() : null;
      if (ids.length) { await setLeads(ids, to, group); undo.push(async () => { const n = await leadsNow(ids), mine = ids.filter(id => same(n[id], [to])), gone = ids.filter(id => !mine.includes(id)); gone.forEach(id => { S.assignments[id] = n[id]; }); if (mine.length) await setLeads(mine, a.id, group); return gone.length ? gone.map(id => numOf(billOf(id))) : null; }); }
      for (const b of bills.filter(x => !ids.includes(x.id))) await swap(b, to);      // somebody who is turned off stands beside them: that name stays as it is
    }
    for (const { b, to } of p.stay) await swap(b, to[0]);
    for (const x of p.parts) {
      const i = x.items[0], to = x.to;
      if (x.kind === 'coalition') { await DB.saveCampaign(i.id, { owner_id: to }); undo.push(async () => { if (!await ours('campaigns', i.id, to)) return [i.name]; await DB.saveCampaign(i.id, { owner_id: a.id }); return null; }); }
      if (x.kind === 'issue') for (const s of x.items) { await DB.updateIssue(s.id, { owner_id: to }); undo.push(async () => { if (!await ours('issues', s.id, to)) return [s.name]; await DB.updateIssue(s.id, { owner_id: a.id }); return null; }); }
      if (x.kind === 'todo') { await DB.updateTodo(i.bill_id, i.id, { assignee_id: to }); undo.push(async () => { await DB.updateTodo(i.bill_id, i.id, { assignee_id: a.id }); return null; }); }
    }
    for (const { d, b, to } of p.letters) { const had = d.held_by || null; await holder(d, to, had);
      undo.push(async () => { try { await holder(d, had, to); return null; } catch (e) { if (!/ has this testimony/.test(e.message || '')) throw e; return [`the testimony on ${numOf(b)}`]; } }); }
    for (const h of p.h.going) { await DB.attend(h.id, false, a.id); undo.push(async () => { await DB.attend(h.id, true, a.id); return null; }); }
    if (!keep) { await put(a.id, { is_active: false }); undo.push(async () => { await put(a.id, { is_active: true }); return null; }); }
  } catch (e) {
    const left = []; for (const f of undo.reverse()) { try { await f(); } catch (x) { left.push(x); console.warn('hand over, putting back:', x?.message || x); } } saveStore();
    const why = e.plain || e.code === 'P0001' ? ` ${String(e.message).replace(/\.$/, '')}.` : ' The tracker did not answer.';
    stop(left.length ? `This stopped half way, and ${few(left.length, 'part')} could not be put back.${why} Reload the page: the list then shows what ${first} still has.` : `Nothing was handed over: everything is where it was.${why} Try again.`);
  }
  // Whoever got something is told once, on one of the bills they have now. Nobody is told about their own press.
  const told = [], untold = [];
  for (const [id, g] of gets(p)) {
    if (id === S.me?.id) continue; const c = p.parts.find(x => x.kind === 'coalition' && x.to === id)?.items[0], is = p.parts.filter(x => x.kind === 'issue' && x.to === id).flatMap(x => x.items.map(y => y.id));
    const b = g.bills[0] || (S.bills || []).find(x => x.tracked !== false && (c && (S.billCampaigns?.[x.id] || []).includes(c.id) || (S.billIssues || []).some(y => is.includes(y.issue_id) && y.bill_id === x.id))); if (!b) { untold.push(name(id)); continue; }
    try { const m = await DB.sendMessage(b.id, `@${name(id)} ${first} ${keep ? 'has handed work over' : 'has left the team'}, so you now have ${M.list(g.words)}. You find it under Next Up and Bills.`); told.push(name(id)); undo.push(async () => { await DB.deleteMessage(m); return null; }); } catch (e) { console.warn('hand over, telling:', e?.message || e); untold.push(name(id)); }
  }
  saveStore(); delete picked[a.id];
  const say = `${keep ? `${first}’s work is handed over` : `${first} is turned off and the work is handed over`}${untold.length ? `. ${M.list(untold)} ${untold.length === 1 ? 'was' : 'were'} not told: do that yourself` : told.length ? `. ${M.list(told)} ${told.length === 1 ? 'was' : 'were'} told` : ''}`;
  const e = { on: at, say, more: untold.length > 0 }; e.back = async () => {      // backwards, one part after another; what has gone back is not done twice if the connection breaks in between
    e.left ||= []; while (undo.length) { const x = await undo[undo.length - 1](); undo.pop(); if (x) e.left.push(...x); } saveStore();
    e.gone = e.left.length ? `Taken back, except ${M.list(e.left)}: somebody has changed ${e.left.length === 1 ? 'that' : 'those'} since` : '';
  }; entries.set(a.id, e); return e;
}
const entries = new Map();
/** the number of the hand-over that can still be taken back, or 0 */
export const back = id => { const e = entries.get(id); return e && M.canUndo(e) ? e.n : 0; };

// ---------- the panel: what goes to whom, before anything does ----------
const people = a => (S.advocates || []).filter(x => x.id !== a.id && live(x.id)).sort((x, y) => x.full_name.localeCompare(y.full_name));
const pick = (a, key, now, words, first) => `<select class="s2-pick" data-leave="${esc(a.id)}" data-key="${esc(key)}" aria-label="${esc(words)}">${first ? `<option value="">${esc(first)}</option>` : ''}${people(a).map(x => `<option value="${esc(x.id)}"${x.id === now ? ' selected' : ''}>${esc(x.full_name)}${x.id === S.me?.id ? ' (you)' : ''}</option>`).join('')}</select>`;
document.addEventListener('change', ev => { const { leave: id, key } = ev.target.dataset || {}; if (!id) return; const v = ev.target.value; if (key === 'all') picked[id] = v ? { all: v } : {}; else (picked[id] ||= {})[key] = v; APP.redraw(); });
const why = x => x.to === x.sug ? cap(x.why) : 'Your choice';
const which = x => x.kind !== 'bills' && x.items.length < 2 ? '' : `<details class="s2-which"><summary>Which ${x.items.length === 1 ? 'one' : x.items.length}</summary><ul>${x.items.map(y => `<li>${esc(x.kind === 'bills' ? words1(y) : y.name)}</li>`).join('')}</ul></details>`;
S2.step('setup-leave', id => {
  const a = person(id); if (!a || a.is_active === false || a.id === S.me?.id) return null; const p = plan(a), first = name(id), n = parts1(p.h), known = [...gets(p).keys()].filter(x => x !== S.me?.id).map(name);
  const li = p.parts.map(x => `<li><div><b>${esc(x.say)}</b>${which(x)}</div><div>${pick(a, x.key, x.to, `Who gets ${x.say}`)}<span>${esc(why(x))}</span></div></li>`)
    .concat(p.stay.map(({ b, to }) => `<li><b>${esc(words1(b))}</b><span>Stays with ${esc(M.list(to.map(name)))}, who ${to.length > 1 ? 'lead' : 'leads'} it too</span></li>`), p.letters.map(({ b, to }) => `<li><b>Testimony on ${esc(words1(b))}</b><span>To ${esc(name(to))}, with the bill</span></li>`), p.h.going.map(h => `<li><b>${esc(`${h.committee} hearing, ${M.when(M.toT(h.scheduled_at))}`)}</b><span>${esc(first)} no longer goes</span></li>`));
  return { title: `Hand over ${first}’s work`, sub: n.length ? `${first} has ${M.list(n)}. This is who gets it.` : `${first} has nothing that needs somebody else.`,
    html: `${p.parts.length > 1 ? `<div class="s2-all"><b>Everything to</b>${pick(a, 'all', picked[id]?.all, 'Who gets everything', 'Whoever is suggested')}</div>` : ''}${li.length ? `<ul class="s2-moves s2-give">${li.join('')}</ul>` : ''}`,
    ask: [{ key: 'after', label: `${first}’s account`, kind: 'one', value: 'off', options: [['off', 'Turn it off'], ['keep', 'Leave it on']] }],
    note: `${known.length ? `${M.list(known)} ${known.length === 1 ? 'gets' : 'get'} a message on one of the bills. ` : ''}${p.h.stopped ? `${cap(few(p.h.stopped, 'stopped bill'))} ${p.h.stopped === 1 ? 'keeps' : 'keep'} ${first}’s name. ` : ''}You can take it all back as long as this page stays open.`,
    send: v => v.after === 'keep' ? `Hand it all over` : `Hand it all over and turn ${first} off`, save: v => hand(a, plan(a), v.after === 'keep') };
});
