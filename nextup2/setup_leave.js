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
import * as D from './data2.js';
const { esc } = K, { few, stop, cap, called } = S2;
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
const picked = {};      // id -> { all, 'b:<coalition>': id, 'x:<bill>': id for one bill by itself, … }
const fallback = a => (S.advocates || []).find(x => x.id !== a.id && live(x.id) && x.is_admin && x.initials === 'NT') || (S.me?.id !== a.id ? S.me : null) || (S.advocates || []).find(x => x.id !== a.id && live(x.id) && x.is_admin);
/** who follows the coalition: those who chose it first, then those who follow all of them */
const follow = (c, a) => (S.advocates || []).filter(x => x.id !== a.id && live(x.id)).map(x => [x.id, x.id === S.me?.id ? D.own('coalitions') : x.prefs?.coalitions]).filter(([, v]) => v === 'all' || Array.isArray(v) && v.includes(c.id)).sort((x, y) => (x[1] === 'all') - (y[1] === 'all') || name(x[0]).localeCompare(name(y[0]))).map(x => x[0]);
/** v6's suggestion: whoever has the coalition; when that is the leaver, whoever leads most of its other bills; then whoever follows it; else Nate */
function cover(c, a) {
  if (c && c.owner_id !== a.id && live(c.owner_id)) return [c.owner_id, `has the coalition already`]; if (!c) return [fallback(a)?.id, 'nobody else is on them']; const n = new Map();
  for (const b of S.bills || []) if (b.tracked !== false && (S.billCampaigns?.[b.id] || []).includes(c.id) && !diedish(b)) for (const id of leadsOf(b)) if (id !== a.id && live(id)) n.set(id, (n.get(id) || 0) + 1);
  const [id, k] = [...n].sort((x, y) => y[1] - x[1])[0] || []; if (id) return [id, `leads ${few(k, 'other bill')} of ${called(c)}`];
  const [one, ...more] = follow(c, a); return one ? [one, `follows ${called(c)}${more.length > 2 ? `, as ${more.length} others do` : more.length ? `, as ${M.list(more.map(name))} ${more.length > 1 ? 'do' : 'does'}` : ''}`] : [fallback(a)?.id, `nobody else is on ${called(c)}`];
}
const coalition = b => (S.campaigns || []).find(c => (S.billCampaigns?.[b.id] || []).includes(c.id)) || null;
const grouped = (l, key) => { const m = new Map(); l.forEach(x => { const k = key(x); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); }); return [...m]; };
const billsSay = (n, c) => `${few(n, 'bill')}${c ? `, ${called(c)}` : ' in no coalition'}`;
/** the parts, each with the person it goes to: { key, kind, say, items, to, why }. own(bill): whom this one bill was given to by itself */
export function plan(a) {
  const h = has(a), p = picked[a.id] || {}, l = [], may = id => live(id) && id !== a.id, own = b => may(p[`x:${b.id}`]) ? p[`x:${b.id}`] : null, to = (key, sug) => may(p[key]) ? p[key] : may(p.all) ? p.all : sug, add = (kind, key, say, items, [sug, why]) => l.push({ kind, key, say, items, sug, why, to: to(key, sug) });
  for (const [c, items] of grouped(h.bills, coalition)) add('bills', `b:${c?.id || 'none'}`, billsSay(items.length, c), items, cover(c, a));
  for (const c of h.coalitions) add('coalition', `c:${c.id}`, `The coalition ${called(c)}`, [c], cover(c, a));
  const helper = i => (S.issueHelpers || []).find(x => x.issue_id === i.id && x.advocate_id !== a.id && live(x.advocate_id))?.advocate_id || null;      // issues go together: those that somebody helps with to them, the rest to one person
  for (const [who, items] of grouped(h.issues, helper)) { const one = items.length === 1, it = one ? 'it' : 'them'; add('issue', `i:${who || 'none'}`, one ? `The issue ${items[0].name}` : few(items.length, 'issue'), items, who ? [who, `helps with ${it}`] : [fallback(a)?.id, `nobody else helps with ${it}`]); }
  const heir = b => leadsOf(b).find(x => x !== a.id && live(x)) || own(b) || l.find(x => x.kind === 'bills' && x.items.includes(b))?.to;      // who leads the bill afterwards
  for (const t of h.todos) { const b = billOf(t.bill_id); add('todo', `t:${t.id}`, `To do: ${t.title}`, [t], heir(b) ? [heir(b), 'leads the bill'] : [fallback(a)?.id, 'its bill has no lead']); }
  const letters = h.letters.map(d => { const b = billOf(d.bill_id); return { d, b, to: heir(b) || fallback(a)?.id }; });
  return { a, h, parts: l, own, letters, stay: h.shared.map(b => ({ b, to: leadsOf(b).filter(x => x !== a.id && live(x)) })) };
}
/** the same parts as they are handed over: bills that were given to somebody by themselves are parts of their own */
const split = p => p.parts.flatMap(x => { if (x.kind !== 'bills') return [x]; const m = grouped(x.items, b => p.own(b) || x.to); return m.map(([to, items]) => ({ ...x, to, items, say: m.length > 1 ? billsSay(items.length, coalition(items[0])) : x.say })); });
const gets = p => { const m = new Map(), add = (id, w, b) => { const g = m.get(id) || m.set(id, { words: [], bills: [] }).get(id); g.words.push(w); if (b) g.bills.push(b); };
  split(p).forEach(x => { if (x.kind === 'bills') { add(x.to, x.say); m.get(x.to).bills.push(...x.items); } else add(x.to, x.kind === 'todo' ? `a to-do on ${numOf(billOf(x.items[0].bill_id))}` : x.say.replace(/^The/, 'the'), x.kind === 'todo' ? billOf(x.items[0].bill_id) : null); });
  p.letters.forEach(x => add(x.to, `the testimony on ${numOf(x.b)}`, x.b)); return m; };

// ---------- the move ----------
const db = () => S.supa, fine = r => { if (r.error) throw r.error; return r.data; }, same = (a, b) => a.slice().sort().join() === b.slice().sort().join();
async function leadsNow(ids) {
  if (DEMO) return Object.fromEntries(ids.map(id => [id, (S.assignments[id] || []).slice()])); const m = Object.fromEntries(ids.map(id => [id, []]));
  for (let i = 0; i < ids.length; i += 100) fine(await db().from('bill_assignments').select('bill_id,advocate_id').in('bill_id', ids.slice(i, i + 100))).forEach(r => m[r.bill_id]?.push(r.advocate_id)); return m;
}
const setLeads = async (ids, to, group) => { for (let i = 0; i < ids.length; i += 150) { const l = ids.slice(i, i + 150); if (!DEMO) fine(await db().rpc('set_bill_leads', { p_bill_ids: l, p_to: to, p_group: group })); l.forEach(id => { S.assignments[id] = to ? [to] : []; }); } };
const holder = async (d, to, expect) => { if (DEMO) { Object.assign(d, { held_by: to, held_at: to ? new Date().toISOString() : null }); return; } Object.assign(d, fine(await db().rpc('set_letter_holder', { p_draft: d.id, p_to: to, p_expect: expect || null }))); };
// Who has it, as the database says it now. The page's own copy is set right with it.
const COL = { campaigns: 'owner_id', issues: 'owner_id', bill_todos: 'assignee_id', testimony_drafts: 'held_by', advocates: 'is_active' }, copy = { campaigns: () => S.campaigns, issues: () => S.issues, bill_todos: () => Object.values(S.todos || {}).flat(), testimony_drafts: () => Object.values(S.drafts || {}).flat(), advocates: () => S.advocates };
async function now(table, ids) {
  const k = COL[table], here = id => (copy[table]() || []).find(x => x.id === id); if (!DEMO) for (let i = 0; i < ids.length; i += 100) fine(await db().from(table).select(`id,${k}`).in('id', ids.slice(i, i + 100))).forEach(r => { const x = here(r.id); if (x) x[k] = r[k]; });
  return new Map(ids.map(id => [id, here(id)?.[k] ?? null]));
}
const goes = async (h, a) => { if (DEMO) return (S.attend?.[h.id] || []).includes(a.id); const on = !!fine(await db().from('hearing_attendance').select('advocate_id').eq('hearing_id', h.id).eq('advocate_id', a.id).maybeSingle()), l = (S.attend[h.id] || []).filter(x => x !== a.id); S.attend[h.id] = on ? [...l, a.id] : l; return on; };

// The way back is noted before a step is sent, because a step can be carried out and only its answer be lost. So each way back looks first at what stands: where nothing has moved it does nothing,
// and what somebody else has changed since stays theirs. It answers with the names of those, and the page says so.
async function hand(a, p, keep) {
  const undo = [], at = `leave:${a.id}`, all = p.h.bills.concat(p.h.shared), first = name(a.id), go = async (back, step) => { undo.push(back); await step(); };
  // Read again before anything moves: a lead somebody added, or a coalition that was given to somebody else in the meantime, would be taken away without a word.
  const lead1 = await leadsNow(all.map(b => b.id)), other = all.filter(b => !same(lead1[b.id], leadsOf(b))), taken = []; other.forEach(b => { S.assignments[b.id] = lead1[b.id]; });
  for (const [table, l, say] of [['campaigns', p.h.coalitions, called], ['issues', p.h.issues, i => i.name], ['bill_todos', p.h.todos, t => `“${t.title}”`]]) { if (!l.length) continue; const m = await now(table, l.map(x => x.id)); taken.push(...l.filter(x => m.get(x.id) !== a.id).map(say)); }
  const n = other.length + taken.length; if (n) stop(`${M.list([...other.map(numOf), ...taken])}: who ${taken.length ? 'has' : 'leads'} ${n === 1 ? 'it' : 'them'} changed a moment ago. Look at the list again. Nothing was moved.`);
  // One lead takes the leaver's place. Adding the one and taking off the other are two steps of the database: whatever got through, the leads go back to who they were.
  const swap = (b, to) => { const was = leadsOf(b).slice(), extra = was.includes(to) ? null : to; return go(async () => { const l = (await leadsNow([b.id]))[b.id], out = extra && l.includes(extra) ? extra : null; S.assignments[b.id] = l; if (!same(l, was)) { if (extra && !out && !l.includes(a.id)) return [numOf(b)]; await DB.setOwner(b.id, a.id, out); } if (same(S.assignments[b.id], was)) S.assignments[b.id] = was; return null; }, () => DB.setOwner(b.id, to, a.id)); };
  const one = (table, x, to, had, say, save) => go(async () => { const v = (await now(table, [x.id])).get(x.id); if (v === had) return null; if (v !== to) return [say]; await save(had, to); return null; }, () => save(to, had)), parts = split(p);
  try {
    for (const [to, l] of grouped(parts.filter(x => x.kind === 'bills'), x => x.to)) {
      const bills = l.flatMap(x => x.items), ids = bills.filter(b => leadsOf(b).length === 1).map(b => b.id), group = ids.length > 1 ? crypto.randomUUID() : null;
      if (ids.length) await go(async () => { const m = await leadsNow(ids), mine = ids.filter(id => same(m[id], [to])), gone = ids.filter(id => !mine.includes(id) && !same(m[id], [a.id])); ids.forEach(id => { if (!mine.includes(id)) S.assignments[id] = m[id]; }); if (mine.length) await setLeads(mine, a.id, group); return gone.length ? gone.map(id => numOf(billOf(id))) : null; }, () => setLeads(ids, to, group));
      for (const b of bills.filter(x => !ids.includes(x.id))) await swap(b, to);      // somebody who is turned off stands beside them: that name stays as it is
    }
    for (const { b, to } of p.stay) await swap(b, to[0]);
    for (const x of parts) {
      const i = x.items[0], to = x.to;
      if (x.kind === 'coalition') await one('campaigns', i, to, a.id, called(i), v => DB.saveCampaign(i.id, { owner_id: v }));
      if (x.kind === 'issue') for (const s of x.items) await one('issues', s, to, a.id, s.name, v => DB.updateIssue(s.id, { owner_id: v }));
      if (x.kind === 'todo') await one('bill_todos', i, to, a.id, `“${i.title}”`, v => DB.updateTodo(i.bill_id, i.id, { assignee_id: v }));
    }
    for (const { d, b, to } of p.letters) await one('testimony_drafts', d, to, d.held_by || null, `the testimony on ${numOf(b)}`, (v, expect) => holder(d, v, expect));
    for (const h of p.h.going) await go(async () => { if (!await goes(h, a)) await DB.attend(h.id, true, a.id); return null; }, () => DB.attend(h.id, false, a.id));
    if (!keep) await go(async () => { if ((await now('advocates', [a.id])).get(a.id) === false) await put(a.id, { is_active: true }); return null; }, () => put(a.id, { is_active: false }));
  } catch (e) {
    const left = [], theirs = []; for (const f of undo.reverse()) { try { theirs.push(...await f() || []); } catch (x) { left.push(x); console.warn('hand over, putting back:', x?.message || x); } } saveStore();
    const why = e.plain || e.code === 'P0001' ? ` ${String(e.message).replace(/\.$/, '')}.` : ' The tracker did not answer.';
    stop(left.length ? `This stopped half way, and ${few(left.length, 'part')} could not be put back.${why} Reload the page: the list then shows what ${first} still has.` : theirs.length ? `This stopped, and everything is back where it was, except ${M.list(theirs)}: somebody has changed ${theirs.length === 1 ? 'that' : 'those'} since.${why}` : `Nothing was handed over: everything is where it was.${why} Try again.`);
  }
  // Whoever got something is told once, on one of the bills they have now. Nobody is told about their own press.
  const told = [], untold = [];
  for (const [id, g] of gets(p)) {
    if (id === S.me?.id) continue; const c = parts.find(x => x.kind === 'coalition' && x.to === id)?.items[0], is = parts.filter(x => x.kind === 'issue' && x.to === id).flatMap(x => x.items.map(y => y.id));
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
const pick = (a, key, now, words, first) => `<select class="s2-pick" data-leave="${esc(a.id)}" data-key="${esc(key)}" aria-label="${esc(words)}">${first ? `<option value="">${esc(first)}</option>` : ''}${people(a).map(x => `<option value="${esc(x.id)}"${x.id === now ? ' selected' : ''}>${esc(M.nameOfId(x.id))}${x.id === S.me?.id ? ' (you)' : ''}</option>`).join('')}</select>`;
document.addEventListener('change', ev => { const { leave: id, key } = ev.target.dataset || {}; if (!id) return; const v = ev.target.value; if (key === 'all') picked[id] = v ? { all: v } : {}; else (picked[id] ||= {})[key] = v; APP.redraw();
  requestAnimationFrame(() => [...document.querySelectorAll('#leaf select[data-leave]')].find(x => x.dataset.key === key && x.getClientRects().length)?.focus({ preventScroll: true })); });      // the next choice goes on from this one, with the keys too
const why = (x, p) => { const n = x.kind === 'bills' ? x.items.filter(b => (p.own(b) || x.to) !== x.to).length : 0; return n ? `${n} of them to somebody else` : x.to === x.sug ? cap(x.why) : 'Your choice'; };
// Under "Which 7" every bill can go to somebody of its own. What is open there stays open while people are chosen.
const seen = new Set(); document.addEventListener('toggle', ev => { const k = ev.target.dataset?.which; if (k) ev.target.open ? seen.add(k) : seen.delete(k); }, true);
const which = (a, x, p) => { const bills = x.kind === 'bills', k = `${a.id}|${x.key}`; return !bills && x.items.length < 2 ? '' : `<details class="s2-which" data-which="${esc(k)}"${seen.has(k) ? ' open' : ''}><summary>Which ${x.items.length === 1 ? 'one' : x.items.length}</summary><ul>${x.items.map(y => `<li>${esc(bills ? words1(y) : y.name)}${bills && x.items.length > 1 ? pick(a, `x:${y.id}`, p.own(y) || x.to, `Who gets ${words1(y)}`) : ''}</li>`).join('')}</ul></details>`; };
S2.step('setup-leave', id => {
  const a = person(id); if (!a || a.is_active === false || a.id === S.me?.id) return null; const p = plan(a), first = name(id), n = parts1(p.h), known = [...gets(p).keys()].filter(x => x !== S.me?.id).map(name);
  const li = p.parts.map(x => `<li><div><b>${esc(x.say)}</b>${which(a, x, p)}</div><div>${pick(a, x.key, x.to, `Who gets ${x.say}`)}<span>${esc(why(x, p))}</span></div></li>`)
    .concat(p.stay.map(({ b, to }) => `<li><b>${esc(words1(b))}</b><span>Stays with ${esc(M.list(to.map(name)))}, who ${to.length > 1 ? 'lead' : 'leads'} it too</span></li>`), p.letters.map(({ b, to }) => `<li><b>Testimony on ${esc(words1(b))}</b><span>To ${esc(name(to))}, with the bill</span></li>`), p.h.going.map(h => `<li><b>${esc(`${h.committee} hearing, ${M.when(M.toT(h.scheduled_at))}`)}</b><span>${esc(first)} no longer goes</span></li>`));
  return { title: `Hand over ${first}’s work`, sub: n.length ? `${first} has ${M.list(n)}. This is who gets it.` : `${first} has nothing that needs somebody else.`,
    html: `${p.parts.length > 1 ? `<div class="s2-all"><b>Everything to</b>${pick(a, 'all', picked[id]?.all, 'Who gets everything', 'Whoever is suggested')}</div>` : ''}${li.length ? `<ul class="s2-moves s2-give">${li.join('')}</ul>` : ''}`,
    ask: [{ key: 'after', label: `${first}’s account`, kind: 'one', value: 'off', options: [['off', 'Turn it off'], ['keep', 'Leave it on']] }],
    note: `${known.length ? `${M.list(known)} ${known.length === 1 ? 'gets' : 'get'} a message on one of the bills. ` : ''}${p.h.stopped ? `${cap(few(p.h.stopped, 'stopped bill'))} ${p.h.stopped === 1 ? 'keeps' : 'keep'} ${first}’s name. ` : ''}You can take it all back as long as this page stays open.`,
    send: v => v.after === 'keep' ? `Hand it all over` : `Hand it all over and turn ${first} off`, save: v => hand(a, plan(a), v.after === 'keep') };
});
