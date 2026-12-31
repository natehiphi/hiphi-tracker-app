// Next Up 2: the coalitions (R-451). The list says who owns each, its hearings of the next seven days and how many of its bills need one. A coalition's page is built like a bill's:
// one sentence where it stands, what nobody has done yet and the button that takes it, then lines that already say their answer.
// Every number here is the length of a list that can be opened (count.js). What is saved: that you follow it (advocates.prefs.coalitions), an ask and a follow-up you take
// (bill_todos), a bill you lead (bill_assignments, act.js), with the same words and fields as Staff v6. Sharing, its public page and the box for a website are left out (R-449).
import * as M from './m.js';
import * as C from './count.js';
import * as D from './data2.js';
import * as U from './ui.js';
import * as L from './lines.js';
import * as LINKS from './links.js';
import { S, DB, DEMO } from '../staff6/data.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { LIST } from './list.js';
import { saveStore } from './keep.js';
import { ymd, dayT } from './time.js';

const { esc, does, line, nb } = K, few = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`, big = s => s.charAt(0).toUpperCase() + s.slice(1);
const stop = say => { throw Object.assign(new Error(say), { plain: true }); };
const SHOWN = 3, ROWS = 8, WEEK = 7;      // how many things to do, and how many rows of a line, stand there before "Show all"; the days that "this week" means here, as in v6 and in the filter of Bills
// The lines of the page. links.js knows two of them; an address with one of the others would not be found.
const NAMES = LINKS.LINES.coalition = { hearings: 'Hearings', bills: 'Bills', team: 'People', update: 'The update' };
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('coalitions.css', import.meta.url).href }));

// ---------- what a coalition is ----------
const camps = () => (S.campaigns || []).filter(c => !c.archived_at), slugOf = c => c.slug || M.slug(c.name), nameOf = c => c.public_name || c.name;
/** the short name the team uses, where it is one: HEAL. The others only say the long name in other words */
const shortOf = c => /^[A-Z]{2,6}$/.test(c.name || '') && c.name !== nameOf(c) ? c.name : '';
const callOf = c => shortOf(c) || nameOf(c);
const inIt = (c, b) => (S.billCampaigns?.[b.id] || []).includes(c.id), dead = b => /^(stopped|law)$/.test(b.stage), thisYear = b => b.year === M.state().year;
const helped = () => D.own('coalitions'), follows = c => { const v = helped(); return v === 'all' || Array.isArray(v) && v.includes(c.id); }, owns = c => !!c.owner_id && c.owner_id === M.meId();
const ownerOf = c => !c.owner_id ? 'Nobody' : owns(c) ? 'You' : M.nameOfId(c.owner_id), ownerSays = c => `${ownerOf(c)} ${owns(c) ? 'own' : 'owns'} it`;
const billOf = id => M.state().byId.get(id);
/** its hearings to come, the soonest first, each with the bills of this coalition that are heard */
const hearingsIn = l => { const on = new Set(l); return M.hearings().map(h => ({ h, bills: [...new Set(h.rows.map(r => billOf(r.bill_id)))].filter(b => on.has(b)) })).filter(x => x.bills.length).sort((a, b) => a.h.at - b.h.at); };
/** all: of this year. ours: alive, and we do more than monitor. week: its hearings within seven days */
const about = c => { const all = M.bills().filter(b => thisYear(b) && inIt(c, b)), ours = C.ours().filter(b => inIt(c, b)), hear = hearingsIn(ours);
  return { c, all, ours, hear, need: C.need(ours), week: hear.filter(x => M.dayOf(x.h.at) < WEEK), watch: all.filter(b => !dead(b) && b.position === 'm'), over: all.filter(dead) }; };
const rowsNow = LIST.per(() => camps().map(about)), mine = r => owns(r.c) || follows(r.c);
/** the list of these bills, with whatever else narrows it */
const billsAt = (c, more = '') => `#bills?who=all&coalition=${encodeURIComponent(slugOf(c))}${more}`;
const go = (href, html) => `<a class="coalitions-link" href="${esc(href)}" ${does('to', href)}>${html}</a>`;
const billHref = b => LINKS.write({ v: 'bill', a: b.number }), billName = b => `<b>${esc(b.name)}</b>, ${nb(esc(b.number))}`, NONE = '<span class="coalitions-none">None</span>';

// ---------- the list ----------
LIST.define('coalitions', {
  noun: ['coalition', 'coalitions'], rows: () => rowsNow(), key: r => slugOf(r.c), called: r => nameOf(r.c), order: 'name',
  title: (q, n) => n ? few(n, 'coalition') : 'Coalitions',
  cols: [
    { key: 'name', name: 'Coalition', phone: 1, cell: r => `<b>${esc(nameOf(r.c))}</b>${shortOf(r.c) ? `, ${nb(esc(shortOf(r.c)))}` : ''}`, sort: r => nameOf(r.c) },
    { key: 'week', name: 'Hearings in 7 days', width: 190, phone: 2, cell: (r, phone) => phone ? r.week.length ? few(r.week.length, 'hearing') : '' : r.week.length ? String(r.week.length) : NONE, sort: r => -r.week.length },
    { key: 'need', name: 'Bills that need one', width: 200, phone: 2, cell: (r, phone) => phone ? r.need.length ? `${few(r.need.length, 'bill')} ${r.need.length === 1 ? 'needs' : 'need'} ${r.week.length ? 'one' : 'a hearing'}` : '' : r.need.length ? `${r.need.length} of ${r.ours.length}` : NONE, sort: r => -r.need.length },
    { key: 'owner', name: 'Owner', width: 130, phone: 2, cell: (r, phone) => esc(phone ? ownerSays(r.c) : ownerOf(r.c)), sort: r => r.c.owner_id ? ownerOf(r.c) : '' },
    { key: 'alive', name: 'Bills alive', width: 120, extra: true, cell: r => String(r.ours.length), sort: r => -r.ours.length },
  ],
  // There are few of them, so all of them stand there, yours first. Whoever owns or follows all of them, or none, needs no headings.
  groups: () => { const n = rowsNow().filter(mine).length; return n && n < rowsNow().length ? [{ key: 'mine', name: 'You own or follow', test: mine }, { key: 'rest', name: 'The others', test: () => true }] : []; },
  open: r => ['to', `#coalition/${slugOf(r.c)}`],
  none: () => ['No coalition is set up yet.', ...(M.admin() ? ['Open Setup', ['go', 'setup']] : [])],
  sheet: [['Coalition', r => nameOf(r.c)], ['Short name', r => r.c.name], ['Owner', r => r.c.owner_id ? M.nameOfId(r.c.owner_id) : ''], ['Hearings in 7 days', r => String(r.week.length)], ['Bills that need a hearing', r => r.need.map(b => b.number).join(', ')], ['Bills alive', r => r.ours.map(b => b.number).join(', ')]],
});
APP.page('coalitions', { of: 'people', top: 'Coalitions', name: () => 'Coalitions', draw: el => LIST.draw(el, 'coalitions'), scroller: () => LIST.scroller('coalitions') });

// ---------- what nobody has done yet ----------
/** who is offered an ask here (v6, push.js): whoever owns or follows the coalition, leads the bill, approves for everybody, or is an admin */
const mayAsk = (c, b) => owns(c) || follows(c) || M.isLead(b) || M.canApprove() || M.admin(), askerOf = b => M.askTodo(b.raw)?.assignee_id || null;
const dayAt = t => nb(esc(`${M.day(t)} at ${M.time(t)}`)), firstOf = b => M.hearingsOf(b.number).slice().sort((p, q) => p.at - q.at)[0];
/** a bill without a lead comes once: to lead it is to have its ask too. A follow-up is here only while nobody has it */
function work(x) {
  const out = [], until = b => M.askDay(b.number) ?? firstOf(b)?.at ?? b.gate?.t ?? Infinity;
  x.ours.filter(b => !b.leads.length).forEach(b => out.push({ kind: 'lead', b, t: until(b) }));
  C.noAsk(x.ours).filter(b => b.leads.length && b.code).forEach(b => out.push({ kind: 'ask', b, t: until(b) }));
  x.all.filter(b => !dead(b)).forEach(b => { const ask = M.askTodo(b.raw); (S.todos?.[b.id] || []).filter(t => !t.done && !t.assignee_id && t !== ask).forEach(t => out.push({ kind: 'todo', b, todo: t, t: t.due_date ? dayT(t.due_date) : Infinity })); });
  return out.sort((p, q) => p.t - q.t);
}
const dates = b => { const t = M.askDay(b.number), end = b.gate?.t; return t == null ? '' : `Ask by <b>${nb(esc(M.date(t)))}</b>${end != null && M.dayOf(end) !== M.dayOf(t) ? `, stops <b>${nb(esc(M.date(end)))}</b>` : ''}`; };
function item(c, w) {
  const { b } = w, n = b.number, take = (verb, words, ...a) => `<button type="button" class="btn second small u-small" ${does(verb, ...a)} aria-label="${esc(`${words}: ${w.kind === 'todo' ? w.todo.title : `${b.name}, ${n}`}`)}">${esc(words)}</button>`;
  let sub, end = '';
  if (w.kind === 'lead') { const h = firstOf(b); sub = [dates(b) || (h ? `Hearing <b>${dayAt(h.at)}</b>` : ''), 'Nobody leads it'].filter(Boolean).join('. '); if (M.mayLead(b)) end = take('lead', 'Take it', n, M.me()); }
  else if (w.kind === 'ask') {
    const id = askerOf(b), me = id ? id === M.meId() : M.isLead(b), who = id && !me && !b.leadIds.includes(id) ? `, ${M.nameOfId(id)} asks` : '';
    sub = [dates(b), esc(M.leadSays(b) + who)].filter(Boolean).join('. '); end = me ? '<span class="coalitions-yours">Yours to ask</span>' : mayAsk(c, b) ? take('coalitions-ask', 'I’ll ask', n) : '';
  } else { sub = [billName(b), w.t < Infinity ? `by <b>${nb(esc(M.date(w.t)))}</b>` : ''].filter(Boolean).join(', '); end = take('coalitions-todo', 'Take it', b.id, w.todo.id); }
  return `<li><a href="${esc(billHref(b))}" ${does('to', billHref(b))}><span class="coalitions-nm">${w.kind === 'todo' ? `<b>${esc(w.todo.title)}</b>` : billName(b)}</span><span>${sub}</span></a>${end}</li>`;
}
const more = (key, n, all) => `<button type="button" class="coalitions-more" data-key="${esc(key)}" aria-expanded="${all}" ${does('coalitions-more', key)}>${all ? 'Show fewer' : `Show all ${n}`}${line(all ? 'up' : 'down', 24)}</button>`;
const capped = (l, key, shown, each) => { const all = K.open.has(key); return `<ul class="coalitions-rows">${(all ? l : l.slice(0, shown)).map(each).join('')}</ul>${l.length > shown ? more(key, l.length, all) : ''}`; };
function todo(x) {
  const l = work(x); if (!l.length) return x.ours.length ? '<p class="coalitions-none">Every bill has a lead, no chair is left to ask, and no follow-up waits for somebody.</p>' : '';
  const n = k => l.filter(w => w.kind === k).length, asks = l.filter(w => w.kind === 'ask');
  const said = [asks.length && `${few(asks.length, 'bill')} nobody has asked about`, n('lead') && `${few(n('lead'), 'bill')} without a lead`, n('todo') && `${few(n('todo'), 'follow-up')} nobody has`].filter(Boolean);
  return `<section class="coalitions-todo" aria-label="To do"><h2>${esc(M.list(said))}</h2>${asks.length && !asks.some(w => mayAsk(x.c, w.b)) ? '<p>Follow the coalition to take an ask.</p>' : ''}${capped(l, `coalition:${slugOf(x.c)}`, SHOWN, w => item(x.c, w))}</section>`;
}

// ---------- the lines ----------
function hearings(x) {
  if (!x.hear.length) return `<p class="coalitions-none">${M.ended() ? esc(M.overSays()) : 'None of its bills has a hearing on the calendar'}.</p>`;
  return capped(x.hear, `coalition-hear:${slugOf(x.c)}`, ROWS, ({ h, bills }) => { const who = M.goSay(h) || M.nobodyYet(), href = LINKS.write({ v: 'hearing', a: h.id });
    return `<li><a href="${esc(href)}" ${does('to', href)}><span class="coalitions-nm"><b>${esc(big(M.day(h.at)))} at ${nb(esc(M.time(h.at)))}</b>, ${esc(M.stopName(h.by) || 'committee not named')}</span><span>${bills.length > 3 ? few(bills.length, 'bill') : bills.map(b => `${esc(b.name)}, ${nb(esc(b.number))}`).join('; ')}${who ? `. ${esc(who)}` : ''}</span></a></li>`; });
}
function bills(x) {
  const next = LIST.def('bills')?.cols.find(c => c.key === 'next'), l = next?.sort ? x.ours.map(b => [next.sort(b)[0], b]).sort((a, b) => a[0] - b[0]).map(y => y[1]) : x.ours, foot = [];
  if (l.length) foot.push([billsAt(x.c, '&group=issue'), 'See them in Bills, by issue']);
  if (x.watch.length) foot.push([billsAt(x.c, '&side=monitor'), `${few(x.watch.length, 'bill')} we only monitor`]);
  if (x.over.length) foot.push([billsAt(x.c, '&stage=stopped,law'), `${few(x.over.length, 'bill')} that stopped, or ${x.over.length === 1 ? 'is' : 'are'} law`]);
  return `${l.length ? capped(l, `coalition-bills:${slugOf(x.c)}`, ROWS, b => `<li><a href="${esc(billHref(b))}" ${does('to', billHref(b))}><span class="coalitions-nm">${billName(b)}</span><span>${[next ? next.cell(b) : '', esc(M.leadSays(b))].filter(Boolean).join('. ')}</span></a></li>`) : '<p class="coalitions-none">None of its bills is moving now.</p>'}
    ${foot.length ? `<ul class="coalitions-foot">${foot.map(([href, say]) => `<li>${go(href, `${esc(say)}${line('next', 24)}`)}</li>`).join('')}</ul>` : ''}`;
}
/** whoever follows it besides its owner, you first. Somebody who has left is not among them */
const followers = c => (S.advocates || []).filter(a => a.is_active !== false && a.id !== c.owner_id).filter(a => { const v = a.id === M.meId() ? helped() : a.prefs?.coalitions; return v === 'all' || Array.isArray(v) && v.includes(c.id); }).map(a => a.id === M.meId() ? 'You' : M.nameOfId(a.id)).sort((a, b) => (b === 'You') - (a === 'You') || a.localeCompare(b));
const leadsOf = x => { const g = new Map(); x.ours.forEach(b => (b.leads.length ? b.leads : ['']).forEach(p => g.set(p, (g.get(p) || 0) + 1))); return [...g].sort((a, b) => (a[0] === '') - (b[0] === '') || b[1] - a[1]); };
function team(x) {
  const f = followers(x.c), l = leadsOf(x), at = p => p ? M.personOf(p)?.initials || p : 'nobody';
  return `<dl class="u-facts"><div><dt>Owner</dt><dd>${esc(ownerOf(x.c))}${!x.c.owner_id && M.admin() ? `. ${go('#setup/records', 'Choose one in Setup')}` : ''}</dd></div><div><dt>Follow it</dt><dd>${esc(f.length ? M.list(f) : 'Nobody')}</dd></div>
    ${l.length ? `<div><dt>Lead its bills</dt><dd><ul class="coalitions-who">${l.map(([p, n]) => `<li>${go(billsAt(x.c, `&lead=${encodeURIComponent(at(p))}`), `${esc(!p ? 'Nobody' : p === M.me() ? 'You' : p)}, ${few(n, 'bill')}`)}</li>`).join('')}</ul></dd></div>` : ''}</dl>`;
}
// The words themselves, for partners or for staff, are the panel "update" (update.js): written from the record, copied, never sent.
const update = x => `<p class="coalitions-say">Its hearings, the bills that still need one and what moved, written out for partners. You read it, copy it and send it yourself: the tracker sends nothing.</p><p>${APP.places.update ? `<button type="button" class="btn main small" ${does('leaf', 'update', x.c.id)}>Write an update${line('next', 24)}</button>` : '<span class="coalitions-none">It cannot be written here yet.</span>'}</p>`;

// ---------- the page ----------
/** where it stands, in one sentence. Each number opens the list it counts */
function stands(x) {
  const n = x.ours.length, need = x.need.length, risk = C.atRisk(x.ours).length, w = x.week.length, next = x.hear[0] && dayAt(x.hear[0].h.at);
  if (!n) return `${M.ended() ? `${esc(M.overSays())}. ` : ''}${!x.all.length ? 'No bill is in it yet this year.' : x.all.length === 1 ? 'Its one bill is not moving now.' : `None of its ${x.all.length} bills is moving now.`}`;
  const lead = need ? `${go(billsAt(x.c, '&hearing=need'), n === 1 ? 'Its one bill' : `${need} of its ${n} bills`)} ${need === 1 ? 'needs' : 'need'} a hearing` : n === 1 ? 'Its one bill needs no hearing now' : `None of its ${n} bills needs a hearing now`;
  return `${lead}${risk ? `, and ${go(billsAt(x.c, '&risk=1'), n === 1 ? 'it is at risk' : `${risk} ${risk === 1 ? 'is' : 'are'} at risk`)}` : ''}. ${w ? `${few(w, 'hearing')} in the next seven days, ${w > 1 ? 'the first ' : ''}${next}.` : next ? `The next hearing is ${next}.` : 'No hearing is on the calendar.'}`;
}
const facts = c => [`<span class="coalitions-fact">${esc(ownerSays(c))}</span>`, ...(owns(c) ? [] : [`<button type="button" class="btn second small u-small" aria-pressed="${follows(c)}" ${does('coalitions-follow', slugOf(c))}>${follows(c) ? `Following${line('tick', 20, 3.2)}` : 'Follow'}</button>`])];
APP.page('coalition', { of: 'people', name: a => { const c = LINKS.coalitionOf(a); return c ? callOf(c) : 'Coalition'; }, draw: (el, at) => {
  const c = LINKS.coalitionOf(at.a); if (!c) { el.innerHTML = `<div class="ln-page"><div class="ln-way">${L.back()}</div>${U.empty('This coalition is not here any more.', 'See all coalitions', ['go', 'coalitions'])}</div>`; return; }
  const x = about(c), f = followers(c), counts = [[x.ours.length, 'alive'], [x.watch.length, 'we monitor'], [x.over.length, 'stopped or law']].filter(p => p[0]).map(p => p.join(' ')).join(', ');
  L.page(el, { kind: 'coalition', a: at.a, name: nameOf(c), num: shortOf(c), html: stands(x), facts: facts(c), under: todo(x), first: x.hear.length ? 'hearings' : 'bills', lines: [
    { key: 'hearings', name: NAMES.hearings, say: () => !x.hear.length ? 'None on the calendar' : x.week.length === x.hear.length ? `${x.week.length} in the next seven days` : `${x.hear.length} on the calendar, ${x.week.length || 'none'} in the next seven days`, draw: () => hearings(x) },
    { key: 'bills', name: NAMES.bills, say: () => counts || 'None yet', draw: () => bills(x) },
    { key: 'team', name: NAMES.team, say: () => `${ownerSays(c)}, ${!f.length ? 'nobody follows it' : f.length > 2 ? `${f.length} people follow it` : `${M.list(f)} ${f.length === 1 && f[0] !== 'You' ? 'follows' : 'follow'} it`}`, draw: () => team(x) },
    { key: 'update', name: NAMES.update, say: () => 'For partners, ready to copy', draw: () => update(x) },
  ] });
} });

// ---------- what is saved ----------
/** Follow. 'all' stays 'all' when one is switched on; switched off, it becomes the list of all the others (v6, setSupport) */
const follow = (c, on) => D.setOwn('coalitions', was => { const l = was === 'all' ? camps().map(x => x.id) : Array.isArray(was) ? was : []; return !on ? l.filter(id => id !== c.id) : was === 'all' ? was : [...new Set([...l, c.id])]; },
  on ? `You follow ${callOf(c)}. Its bills are in Bills, under Your coalitions` : `You no longer follow ${callOf(c)}`);
/** the to-dos of one bill as the database has them now: somebody else may have been first */
const fresh = async b => { if (DEMO) return; const { data, error } = await S.supa.from('bill_todos').select('*').eq('bill_id', b.id).order('sort_order').order('created_at'); if (error) throw error; S.todos[b.id] = data || []; };
const rowOf = (b, id) => (S.todos?.[b.id] || []).find(t => String(t.id) === String(id)), kept = () => { if (DEMO) saveStore(); };
/** Undo changes only what is still as it was left */
const same = async (b, id, left) => { await fresh(b); const t = rowOf(b, id); if (!t || t.done || Object.keys(left).some(k => (t[k] || null) !== left[k])) stop(`${b.number}: ${t?.done ? 'it was done' : t && t.assignee_id !== left.assignee_id ? 'somebody else has it' : 'it was changed'} since. It was not taken back.`); };

/** I'll ask. An ask is a to-do on the bill that Staff v6 and Next Up know by its words, one for each bill. Taken by oneself it is due on the day to ask by. The lead stays the lead */
async function takeAsk(n) {
  const b = M.bill(n); if (!b || !b.code || M.stands(b) !== 'needs' || b.ask) stop(`${n} needs no hearing asked for now.`);
  const me = M.meId(), had = askerOf(b); await fresh(b); const has = askerOf(b); if (has !== had) stop(`${n}: ${has === me ? 'you have' : has ? `${M.nameOfId(has)} has` : 'nobody has'} this ask now. Nothing was changed.`);
  if (!DEMO) { await DB.chairAsks(); const l = (S.chairAsks || []).filter(x => x.bill_id === b.id && x.committee === b.code && x.advocate_id !== me && Date.now() - new Date(x.created_at) < 60 * 864e5).at(-1); if (l) stop(`${n}: ${M.nameOfId(l.advocate_id)} asked for this ${M.day(M.toT(l.created_at))}. Nothing was changed.`); }
  const chairs = M.chairsTo(b).filter(Boolean), who = chairs.length > 1 ? 'the chairs' : chairs[0]?.name || 'the chair', by = b.askT, due = by?.t != null && !by.passed ? ymd(by.t) : null, now = { assignee_id: me, due_date: due };
  let t = M.askTodo(b.raw); const was = t && { assignee_id: t.assignee_id, due_date: t.due_date };
  if (!t) { await DB.addTodo(b.id, `Ask ${who} for a hearing on ${b.raw.bill_number} (${b.code})`); t = S.todos[b.id].at(-1); }
  try { await DB.updateTodo(b.id, t.id, now); }
  catch (e) { if (!was) await DB.updateTodo(b.id, t.id, { done: true }).catch(() => stop(`You have the ask on ${n} now, but the day to ask by was not saved.`)); throw e; }
  kept(); return { on: `todo:${t.id}`, bill: n, say: `You ask for a hearing on ${n}${due ? `, by ${M.date(by.t)}` : ''}`, back: async () => { await same(b, t.id, now); await DB.updateTodo(b.id, t.id, was || { done: true }); kept(); } };
}
/** Take it: a follow-up that nobody has */
async function takeTodo(billId, id) {
  const b = M.bills().find(x => String(x.id) === String(billId)), me = M.meId(); if (!b) stop('This bill is not on our list any more.'); await fresh(b); const t = rowOf(b, id);
  if (!t || t.done || t.assignee_id) stop(`${!t || t.done ? 'This was done' : `${t.assignee_id === me ? 'You have' : `${M.nameOfId(t.assignee_id)} has`} this one`} already. Nothing was changed.`);
  await DB.updateTodo(b.id, t.id, { assignee_id: me }); kept();
  return { on: `todo:${t.id}`, bill: b.number, say: `“${t.title}” is yours`, back: async () => { await same(b, t.id, { assignee_id: me }); await DB.updateTodo(b.id, t.id, { assignee_id: null }); kept(); } };
}
const change = fn => APP.change(fn, { stay: true });
Object.assign(APP.verbs, {
  'coalitions-follow': slug => { const c = LINKS.coalitionOf(slug); return c && change(() => follow(c, !follows(c))); },
  'coalitions-ask': n => change(() => takeAsk(n)), 'coalitions-todo': (b, id) => change(() => takeTodo(b, id)),
  'coalitions-more': key => { K.open.has(key) ? K.open.delete(key) : K.open.add(key); APP.draw(); document.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true }); },
});
['coalitions-follow', 'coalitions-ask', 'coalitions-todo'].forEach(v => APP.saves(v));
