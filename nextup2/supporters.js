// Next Up 2: the supporters, for admins only (R-451; the database closed them to everybody else, migration 190). The list with what has to be followed up on top, a person's page, somebody new,
// tags and follow-ups for several, saved groups, a file in and out, joining two and removing one. The saves are Staff v6's own (staff6/data.js): the same tables, functions and fields. Three things
// differ, each on purpose: Undo puts the same row back where v6 made a new one; a file or a form never sets anybody's yes to emails or to being quoted; and people who are here already are changed
// one by one, because import_people() fails on somebody without tags (049: array_agg of nothing is null, and the column may not be null).
// PERSONAL DATA. Nothing of a supporter goes into the address, a file's name, the page's title or the console: an address holds an id and nothing else, the words typed into the search stay in this
// file, a refusal of the database is written down without the row it was about, and street addresses are never kept or shown, only the districts they lie in.
import * as M from './m.js';
import * as T from './time.js';
import * as UI from './ui.js';
import * as L from './lines.js';
import * as LINKS from './links.js';
import * as F from './filter.js';
import { S, DB, DEMO, EMPTY_PF, islandOf } from '../staff6/data.js';
import { INTERESTS, ISLANDS, personName, parsePeopleCSV, geoSuggest, geoDistricts, looksLikeAddress } from '../staff6/model.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { LIST } from './list.js';

const { esc, does, line } = K, U = UI.U || UI, ID = 'supporters', $ = (s, r) => (r || document).querySelector(s);
const few = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many || one + 's'}`, big = s => s.charAt(0).toUpperCase() + s.slice(1), plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036fʻ’‘']/g, '').toLowerCase();
const stop = say => { throw Object.assign(new Error(say), { plain: true }); };

// ---------- what goes wrong, without the row it is about ----------
// The database answers a refusal with the row in `details`, and the frame writes what it is told to the console. So only the words and the code go on.
export const clean = x => x?.plain ? x : /^(22023|P0001)$/.test(x?.code) && /^\p{Lu}/u.test(x.message || '') ? Object.assign(new Error(x.message), { plain: true })
  : Object.assign(new Error(!x?.code || x.code === '42501' ? x?.message || 'No answer' : `the database refused it, ${x.code}`), { code: x?.code, status: x?.status });
const safe = fn => async (...a) => { try { return await fn(...a); } catch (x) { throw clean(x); } };
const save = fn => APP.change(safe(fn), { stay: true }), entry = (on, say, back) => ({ on: `supporter:${on}`, say, back: back ? safe(back) : null });

// What is typed into a form is kept in the browser's own store until it is saved (K.drafts), so that a reload loses nothing. A supporter's name, number or story must not lie there: the forms of
// this file, all of them named supporters-…, keep their words in this page only.
const held = {}, ours = k => typeof k === 'string' && k.startsWith('f:supporters-'), kept = K.drafts;
K.drafts = new Proxy(kept, { get: (o, k) => ours(k) ? held[k] : o[k], set: (o, k, v) => { if (ours(k)) held[k] = v; else o[k] = v; return true; }, has: (o, k) => ours(k) ? k in held : k in o, deleteProperty: (o, k) => { if (ours(k)) delete held[k]; else delete o[k]; return true; } });

// ---------- the people ----------
let titles = null; const titleLabel = k => titles?.titleLabel(k) || '';      // the words for "nurse", "kupuna" and so on: asked for when an admin opens the list, not by everybody at the start
let last = null, asking = null, failed = false;      // last: the list as it was read last. The app empties S.people when it reads everything again, and a page must not go blank for that
const have = () => { if (S.peopleLoaded) last = S.people; return last; }, person = id => (S.peopleLoaded ? S.people : last || []).find(p => String(p.id) === String(id)) || null;
function load() {
  if (M.admin() && !titles) { titles = { titleLabel: () => '' }; import('../pub/titles.js').then(t => { titles = t; M.refresh('fetched'); }, () => { titles = null; }); }
  if (!M.admin() || S.peopleLoaded || asking || failed) return;
  asking = DB.loadPeople().then(() => { asking = null; if (!S.peopleLoaded) return setTimeout(load, 300); M.refresh('fetched'); }, x => { asking = null; failed = true; console.warn('supporters', clean(x).message); M.refresh('fetched'); });
}
const nameOf = p => p ? personName(p) : 'Somebody', called = p => nameOf(p).split(/\s+/)[0];
/** as it is in the database now: a change is made to this, not to what was read a while ago */
const fresh = async id => { const p = DEMO ? person(id) : await DB.refreshPerson(id); return p || stop('This person has been removed from Supporters since.'); };
const lives = p => [p.island, p.house_district && `House ${p.house_district}`, p.senate_district && `Senate ${p.senate_district}`].filter(Boolean).join(', ');
const tagsAll = LIST.per(() => { const n = new Map(); (have() || []).forEach(p => (p.tags || []).forEach(t => n.set(t, (n.get(t) || 0) + 1))); return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0]); });
const at = iso => T.toT(iso), on = iso => iso ? T.date(at(iso)) : '';
const billOf = id => M.state().byId.get(id), admins = () => (S.advocates || []).filter(a => a.is_admin && a.is_active !== false);

// ---------- follow-ups ----------
const opens = () => (S.followups || []).filter(f => !f.done_at), dueT = f => f.due ? T.dayT(f.due) : null, late = f => f.due ? -T.dayOf(dueT(f)) : 0, soonest = (a, b) => (dueT(a) ?? 1e9) - (dueT(b) ?? 1e9), isMine = f => f.advocate_id === M.meId();
const followsOf = id => opens().filter(f => String(f.person_id) === String(id)).sort(soonest), nextOf = LIST.per(() => { const m = new Map(); opens().sort(soonest).forEach(f => { if (!m.has(f.person_id)) m.set(f.person_id, f); }); return m; });
const dueSays = f => !f.due ? 'No date' : late(f) > 0 ? `${few(late(f), 'day')} late` : late(f) > -2 ? big(T.day(dueT(f))) : T.date(dueT(f)), whose = f => isMine(f) ? '' : M.nameOfId(f.advocate_id) || '';
const putFollow = async (id, done_at) => { const { error } = await S.supa.from('people_followups').update({ done_at }).eq('id', id); if (error) throw error; };
const takeFollow = async ids => { if (!DEMO) for (const id of ids) { const { error } = await S.supa.from('people_followups').delete().eq('id', id); if (error) throw error; } S.followups = S.followups.filter(f => !ids.includes(f.id)); };
/** done, and Undo opens the same one again: its day, who has it and when it was made stay as they were */
const followDone = async id => { const f = opens().find(x => String(x.id) === String(id)); if (!f) stop('This follow-up is done already.'); await DB.doneFollowup(f.id);
  return entry(`follow:${f.id}`, `Followed up with ${nameOf(f.person || person(f.person_id))}`, async () => { if (!DEMO) await putFollow(f.id, null); if (!S.followups.some(x => x.id === f.id)) S.followups.push({ ...f, done_at: null }); }); };
const readFollows = async () => { const { data, error } = await S.supa.from('people_followups').select('*, person:people(id,name,email,phone)').is('done_at', null).order('due', { nullsFirst: false }); if (error) throw error; S.followups = data || []; };
// The save for several says only how many it made, and the list read after it also holds what another admin wrote in the same minute. So Undo takes ours only: for these people, for this admin, in
// these words, made by me. If the list does not come back (DB.bulkFollowup says nothing then), it is asked for once more; without it there is no Undo, because it would take nothing back.
const followNew = async (ids, v) => { const me = M.meId(), who = v.who || me, what = v.what.trim(), was = new Set(S.followups.map(f => f.id)), them = ids.length === 1 ? nameOf(person(ids[0])) : few(ids.length, 'supporter'), for1 = new Set(ids.map(String));
  await (ids.length === 1 ? DB.addFollowup(ids[0], who, what, v.due || null) : DB.bulkFollowup(ids, who, what, v.due || null));
  const mine = () => S.followups.filter(f => !was.has(f.id) && for1.has(String(f.person_id)) && f.advocate_id === who && f.what === what && f.created_by === me).map(f => f.id); let n = mine(); if (!n.length) { try { await readFollows(); n = mine(); } catch (x) { console.warn('supporters', clean(x).message); } }
  const say = `${who === me ? 'You follow' : `${M.nameOfId(who)} follows`} up with ${them}${v.due ? ` by ${T.date(T.dayT(v.due))}` : ''}`; return n.length ? entry(`follow:${n[0]}`, say, () => takeFollow(n)) : entry(`follow:${ids[0]}`, `${say}. It is saved, but the list did not load again: reload the page to see it`); };
APP.verbs['supporters-done'] = id => save(() => followDone(id)); APP.saves?.('supporters-done');
const doneBtn = (f, main) => `<button type="button" class="btn small ${main ? 'main' : 'second'}" ${does('supporters-done', f.id)} aria-label="Done: ${esc(f.what)}">Done</button>`;

// On the first page of the admin who took it, on its day. One left lying longer than a week stays in the list only: a first page that repeats itself is not read.
(APP.extra ||= []).push(() => {
  if (!M.admin()) return []; const l = opens().filter(f => isMine(f) && f.due && late(f) >= 0 && late(f) <= 7).sort(soonest); if (!l.length) return [];
  if (l.length > 3) return [{ id: 'supporters', title: `Follow up with ${l.length} supporters`, say: l.some(f => late(f) > 0) ? 'Some of it was due before today.' : 'All of it is due today.', until: T.EOD, label: 'See who', press: ['to', '#supporters?follow=mine'] }];
  return l.map(f => ({ id: `supporters:${f.id}`, title: `Follow up with ${nameOf(f.person || person(f.person_id))}`, say: f.what, until: T.EOD, label: 'Open their page', press: ['to', `#supporter/${f.person_id}`], acts: `<div class="acts">${callBtn(f.person || {})}<button type="button" class="btn main" ${does('supporters-done', f.id)}><span>I did it</span>${line('tick', 24, 3)}</button></div>` }));
});

// ---------- how to reach them ----------
const dial = s => String(s).replace(/[^\d+]/g, '');
const callBtn = p => p.phone && APP.phone.matches ? `<a class="btn second" href="tel:${esc(dial(p.phone))}">Call ${esc(p.phone)}</a>` : p.email ? `<a class="btn second" href="mailto:${esc(p.email)}">Email</a>` : p.phone ? `<p>${K.copy(p.phone, 'the phone number', true)}</p>` : '';
const reach = p => !p.phone && !p.email ? '<p class="supporters-none">No phone or email yet.</p>' : `<div class="supporters-reach">${p.phone ? APP.phone.matches ? `<a class="btn small second" href="tel:${esc(dial(p.phone))}">Call ${esc(p.phone)}</a>` : `<p>${K.copy(p.phone, 'the phone number', true)}</p>` : ''}${p.email ? `<p>${K.copy(p.email, 'the email address', true)}</p><a class="btn small second" href="mailto:${esc(p.email)}">Email</a>` : ''}</div>`;

// ---------- what they agreed to: shown as they gave it. No press in this file sets it ----------
const QUOTE = p => { const i = p.interests || []; return !i.includes('quote') ? 'Not agreed. Ask before you quote them.' : i.includes('quote-media') ? 'Yes, by name, also to the press' : i.includes('quote-name') ? 'Yes, by name' : 'Yes, by first name and island'; };
const mails = p => p.unsubscribed_at ? `Took back their yes on ${on(p.unsubscribed_at)}` : p.bounced_at ? `Emails to this address come back since ${on(p.bounced_at)}` : p.action_optin ? 'Said yes' : p.action_alerts === false ? 'Said no' : 'Has not said yes';
const isQuote = k => /^quote/.test(k), interestSays = k => big((INTERESTS.find(x => x[0] === k)?.[1] || '').replace(/^(Would|Could|Wants to) /, '')), canSet = k => !isQuote(k) && k !== 'story', helps = p => (p.interests || []).filter(canSet).map(interestSays).filter(Boolean);
const from = p => p.source === 'import' ? `From a list, ${on(p.created_at)}` : p.source === 'manual' ? `Added by ${(S.advocates || []).some(a => a.id === p.created_by) ? M.nameOfId(p.created_by) : 'the team'}, ${on(p.created_at)}` : `Signed up themselves, ${on(p.signed_up_at || p.created_at)}`;

// ---------- the filter, and the groups the team saved ----------
// A group is v6's: people_segments, a name and a filter in v6's own words. Here the filter is the address, so both are written one into the other.
const PF = { tag: 'tags', island: 'islands', house: 'house', senate: 'senate', interest: 'interests', title: 'titles', bill: 'bills', list: 'lists', coalition: 'campaigns' }, SEEN = [['30', 'Active in the last 30 days'], ['90', 'Active in the last 90 days'], ['365', 'Active in the last year']];
const pack = v => String(v).replace(/%/g, '%25').replace(/,/g, '%2C'), unpack = v => { try { return decodeURIComponent(v); } catch { return v; } }, split = v => String(v || '').split(',').filter(Boolean).map(unpack);
const toPf = (q, words) => { const f = {}; if (words.trim()) f.q = words.trim(); Object.entries(PF).forEach(([k, name]) => { const l = split(q[k]); if (l.length) f[name] = /^(house|senate)$/.test(k) ? l.map(Number) : l; }); if (q.account) f.account = q.account; if (q.said) f.optin = true; if (q.seen) f.active_days = +q.seen; if (q.acted) f.acted = true; return f; };
const fromPf = f => { const q = {}; Object.entries(PF).forEach(([k, name]) => { if (f[name]?.length) q[k] = f[name].map(pack).join(','); }); if (f.account && f.account !== 'any') q.account = f.account; if (f.optin) q.said = 'yes'; if (f.active_days) q.seen = String(f.active_days); if (f.acted) q.acted = 'yes'; return q; };
const sameF = (a, b) => { const k = f => JSON.stringify(Object.entries({ ...EMPTY_PF(), ...f }).map(([x, v]) => [x, Array.isArray(v) ? v.map(String).sort() : v]).sort()); return k(a) === k(b); };
const has = (name, f = x => x) => (p, v) => (p[name] || []).includes(f(unpack(v))), used = (name, say) => () => { const s = new Set(); (have() || []).forEach(p => (p[name] || []).forEach(x => s.add(x))); return [...s].map(x => [pack(x), say(x)]).filter(x => x[1]).sort((a, b) => a[1].localeCompare(b[1], 'en', { numeric: true })); };
const districts = (name, say) => () => [...new Set((have() || []).map(p => p[name]).filter(Boolean))].sort((a, b) => a - b).map(n => [String(n), `${say} ${n}`]);
const inCamp = LIST.per(() => new Map());      // which coalitions a supporter's bills belong to, worked out once for each drawing
const campsOf = p => { const m = inCamp(); if (!m.has(p.id)) m.set(p.id, new Set((p.bill_ids || []).flatMap(b => S.billCampaigns?.[b] || []))); return m.get(p.id); };
const filters = [
  { key: 'follow', name: 'To follow up', options: () => [['mine', 'Yours'], ['due', 'Due today or late'], ['any', 'Anybody’s']], test: (p, v) => followsOf(p.id).some(f => v === 'mine' ? isMine(f) : v === 'due' ? f.due && late(f) >= 0 : true) },
  { key: 'tag', name: 'Tag', many: true, options: () => tagsAll().map(t => [pack(t), t]), words: unpack, test: has('tags') },
  { key: 'island', name: 'Island', many: true, options: () => ISLANDS.map(i => [i, i]), test: (p, v) => p.island === v },
  { key: 'interest', name: 'They would', many: true, options: used('interests', k => ({ quote: 'May be quoted', story: 'Has a story to tell' })[k] || interestSays(k)), words: v => interestSays(v) || 'Something else', test: has('interests') },
  { key: 'said', name: 'Our emails', options: () => [['yes', 'Said yes to our emails']], test: p => !!p.action_optin },
  { key: 'acted', name: 'What they did', options: () => [['yes', 'Wrote or testified']], test: p => p.actions > 0 },
  { key: 'seen', name: 'Last active', options: () => SEEN, words: v => `Active in the last ${v} days`, test: (p, v) => !!p.last_active && Date.now() - new Date(p.last_active) < v * 864e5 },
  { key: 'house', name: 'House district', rare: true, many: true, options: districts('house_district', 'House'), words: v => `House ${v}`, test: (p, v) => p.house_district === +v },
  { key: 'senate', name: 'Senate district', rare: true, many: true, options: districts('senate_district', 'Senate'), words: v => `Senate ${v}`, test: (p, v) => p.senate_district === +v },
  { key: 'title', name: 'They are', rare: true, many: true, options: used('titles', titleLabel), words: v => titleLabel(v) || 'Something else', test: has('titles') },
  { key: 'bill', name: 'Follows a bill', rare: true, many: true, options: used('bill_ids', id => { const b = billOf(id); return b ? `${b.number}, ${b.name}` : ''; }), words: () => 'A bill of another year', test: has('bill_ids') },
  { key: 'coalition', name: 'Follows bills of a coalition', rare: true, many: true, options: () => (S.campaigns || []).filter(c => !c.archived_at).map(c => [String(c.id), c.public_name || c.name]), words: () => 'A coalition that is closed', test: (p, v) => campsOf(p).has(v) },
  { key: 'list', name: 'Follows a list', rare: true, many: true, options: used('list_ids', id => (S.lists || []).find(l => l.id === id)?.title || ''), words: () => 'A list', test: has('list_ids') },
  { key: 'account', name: 'Has an account', rare: true, options: () => [['yes', 'Yes'], ['no', 'No']], test: (p, v) => (v === 'yes') === !!p.has_account },
];
const groups = () => (S.segments || []), groupNow = q => { const f = toPf(q, typed); return q.follow ? null : groups().find(g => sameF(g.filter || {}, f)) || null; };
const count = g => { const q = fromPf(g.filter || {}), t = F.test(LIST.def(ID), q), w = plain(g.filter?.q); return (have() || []).filter(p => t(p) && (!w || hit(p, w))).length; };
const narrowed = q => Object.keys(q).some(k => !/^(sort|cols|open|group|who)$/.test(k)) || !!typed.trim();

// ---------- the list ----------
let typed = '';      // what is in the search box: a name, most often. It stays in this variable
const digits = s => s.replace(/\D/g, ''), hit = (p, w) => { const all = plain(`${p.name || ''} ${p.email || ''}`), tel = digits(p.phone || ''); return w.split(/\s+/).every(x => all.includes(x)) || digits(w).length > 2 && !/[a-z@]/.test(w) && tel.includes(digits(w)); };
const rowsNow = () => { const w = plain(typed.trim()), next = nextOf(); return (have() || []).filter(p => !w || hit(p, w)).map((p, i) => [next.has(p.id) ? dueT(next.get(p.id)) ?? 1e8 : 1e9, p.last_active ? -new Date(p.last_active) : 0, i, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).map(x => x[3]); };
const followCell = (p, small) => { const f = nextOf().get(p.id); return !f ? '' : `<b class="${late(f) >= 0 && f.due ? 'supporters-now' : ''}">${esc(dueSays(f))}</b> ${whose(f) ? `${esc(whose(f))}: ` : ''}${esc(f.what)}${small ? '' : followsOf(p.id).length > 1 ? `, and ${followsOf(p.id).length - 1} more` : ''}`; };
const title = (q, n) => { const all = (have() || []).length, k = nextOf().size; if (typed.trim()) return `${few(n, 'supporter')} found`; if (q.follow && !Object.keys(q).some(x => PF[x])) return `${few(n, 'supporter')} to follow up with`; return narrowed(q) ? `${n.toLocaleString('en-US')} of ${few(all, 'supporter')}` : `${few(n, 'supporter')}${k ? `, ${k} to follow up with` : ''}`; };
LIST.define(ID, {
  page: ID, noun: ['supporter', 'supporters'], rows: rowsNow, key: p => String(p.id), called: nameOf, title, filters,
  cols: [
    { key: 'name', name: 'Name', width: 'minmax(130px,1fr)', phone: 1, cell: p => `<b>${esc(nameOf(p))}</b>`, sort: p => p.name || p.email || '' },
    { key: 'follow', name: 'To follow up', width: 'minmax(150px,1.5fr)', phone: 2, cell: followCell, sort: p => nextOf().has(p.id) ? dueT(nextOf().get(p.id)) ?? 1e8 : null },
    { key: 'lives', name: 'Lives in', width: 'minmax(218px,1fr)', phone: 2, cell: (p, small) => small && nextOf().has(p.id) ? '' : esc(lives(p)), sort: p => p.island ? [p.island, p.house_district || 0] : null },
    { key: 'tags', name: 'Tags', width: 'minmax(90px,1fr)', cell: p => esc((p.tags || []).join(', ')), sort: p => (p.tags || []).join(', ') },
    { key: 'seen', name: 'Last active', width: 124, cell: p => p.last_active ? esc(on(p.last_active)) : '', sort: p => p.last_active ? at(p.last_active) : null },
    { key: 'email', name: 'Email', width: 260, extra: true, cell: p => esc(p.email || ''), sort: p => p.email || '' },
    { key: 'phone', name: 'Phone', width: 140, extra: true, cell: p => esc(p.phone || ''), sort: p => p.phone || '' },
    { key: 'said', name: 'Our emails', width: 170, extra: true, cell: p => esc(p.unsubscribed_at ? 'Took it back' : p.action_optin ? 'Said yes' : p.action_alerts === false ? 'Said no' : ''), sort: p => p.action_optin ? 0 : 1 },
    { key: 'acted', name: 'Wrote or testified', width: 170, extra: true, cell: p => p.actions ? few(p.actions, 'time') : '', sort: p => -(p.actions || 0) || null },
  ],
  groups: q => q.follow || !LIST.base(LIST.def(ID)).filter(p => nextOf().has(p.id)).some(F.test(LIST.def(ID), q)) ? [] : [{ key: 'follow', name: 'To follow up', test: p => nextOf().has(p.id) }, { key: 'rest', name: q.sort ? 'Everybody else' : 'Everybody else, last active first', test: () => true }],
  chips: [{ say: 'Said yes to our emails', q: { said: 'yes' } }, { say: 'Wrote or testified', q: { acted: 'yes' } }],
  open: p => ['to', `#supporter/${p.id}`], beside: p => besideOf(p),
  pick: [{ say: 'Tag', press: ['supporters-many', 'tag'] }, { say: 'Add a follow-up', press: ['supporters-many', 'follow'] }, { say: 'Download', press: ['supporters-many', 'out'] }],
  more: [{ say: 'Import a list', press: ['leaf', 'supporters-in'] }],
  none: q => typed.trim() ? ['Nobody of that name, email or phone number.', 'Clear the search', ['supporters-clear']] : narrowed(q) ? ['Nobody fits all of that.', 'Take the filters off', ['li-clear']] : ['Nobody is in Supporters yet.', 'Add somebody you met', ['leaf', 'supporters-add']],
  foot: () => 'Only admins see this list. Street addresses are not kept here, only the districts.',
  sheet: [['Name', p => p.name || ''], ['Email', p => p.email || ''], ['Phone', p => p.phone || ''], ['Island', p => p.island || ''], ['Senate district', p => p.senate_district || ''], ['House district', p => p.house_district || ''], ['Has an account', p => p.has_account ? 'yes' : 'no'], ['Said yes to our emails', p => p.action_optin ? 'yes' : 'no'],
    ['Bills followed', p => (p.bill_ids || []).map(id => billOf(id)?.number).filter(Boolean).join('; ')], ['Wrote or testified', p => p.actions || 0], ['Emails received', p => p.emails_sent || 0], ['Emails opened', p => p.emails_opened || 0], ['Tags', p => (p.tags || []).join('; ')], ['Interests', p => (p.interests || []).join('; ')], ['Last active', p => String(p.last_active || '').slice(0, 10)]],
});
const besideOf = p => { const l = followsOf(p.id), f = l[0]; return `<h2>${esc(nameOf(p))}</h2><p class="supporters-say">${sentence(p)}</p>${reach(p)}<dl>${f ? `<dt>To follow up</dt><dd><b>${esc(dueSays(f))}</b>${whose(f) ? `, ${esc(whose(f))}` : ''}<br>${esc(f.what)}<br>${doneBtn(f)}</dd>` : ''}${p.tags?.length ? `<dt>Tags</dt><dd>${esc(p.tags.join(', '))}</dd>` : ''}${helps(p).length ? `<dt>They would</dt><dd>${helps(p).map(esc).join('<br>')}</dd>` : ''}<dt>Our emails</dt><dd>${esc(mails(p))}</dd></dl>`; };

// The search box and the two buttons stand in the title's row and are never drawn again, so a hand that types is not disturbed.
const GLASS = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.600" cy="8.600" r="5.800" fill="none" stroke="currentColor" stroke-width="2.400"/><path d="m13 13 4.400 4.400" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/></svg>';
function tools(el) {
  const m = $('.li-main', el); if (!m) return; let b = $('.supporters-tools', m);
  if (!b) { $('.li-head', m).insertAdjacentHTML('afterend', `<div class="supporters-tools"><label class="supporters-find" role="search">${GLASS}<input type="text" id="supporters-q" aria-label="Find a supporter by name, email or phone number" placeholder="Name, email or phone" autocomplete="off" spellcheck="false"></label><button type="button" class="btn second small" ${does('leaf', 'supporters-groups')}></button><button type="button" class="btn second small" ${does('leaf', 'supporters-add')}>Add somebody you met</button></div>`); b = $('.supporters-tools', m); }
  const i = $('input', b); if (i.value !== typed && document.activeElement !== i) i.value = typed; const g = groupNow(LIST.q(ID)), say = g ? `Group: ${g.name}` : groups().length ? `Saved groups, ${groups().length}` : 'Saved groups', to = $('button', b); if (to.textContent !== say) to.textContent = say; to.setAttribute('aria-pressed', !!g);
}
let wait = 0; document.addEventListener('input', ev => { if (ev.target.id !== 'supporters-q') return; clearTimeout(wait); wait = setTimeout(() => { typed = ev.target.value; $('.li-main', ev.target.closest('.li'))?.scrollTo(0, 0); APP.draw(); }, 140); });
APP.verbs['supporters-clear'] = () => { typed = ''; const i = $('#supporters-q'); if (i) { i.value = ''; i.focus(); } APP.draw(); };
const NOT = `<div class="u-pg supporters-closed"><h1 class="d">Only admins see the supporters</h1><p class="u-sub">Their names and contact details stay with the admins. You can still add somebody you met.</p><button type="button" class="btn main" ${does('leaf', 'supporters-add')}><span>Add somebody you met</span>${line('next', 28)}</button></div>`;
const shut = el => { el.innerHTML = `<div class="supporters-way">${L.back()}</div>${NOT}`; }, waiting = el => { el.innerHTML = `<div class="supporters-way">${L.back()}</div><div class="u-pg">${failed ? `<h1 class="d">The supporters did not load</h1>${U.empty('The tracker did not answer.', 'Try again', ['supporters-load'])}` : '<h1 class="d">Supporters</h1><p class="u-sub" role="status">Getting the list…</p>'}</div>`; };
APP.verbs['supporters-load'] = () => { failed = false; load(); APP.draw(); };
APP.page(ID, { of: 'people', get top() { return M.admin() ? 'Supporters' : ''; }, name: () => 'Supporters', draw: el => { if (!M.admin()) return shut(el); load(); if (!have()) return waiting(el); LIST.draw(el, ID); tools(el); }, scroller: () => LIST.scroller(ID) });

// ---------- a person's page ----------
const did = p => p.testimonies ? `Testified ${p.testimonies === 1 ? 'once' : few(p.testimonies, 'time')}` : p.actions ? `Wrote to legislators ${p.actions === 1 ? 'once' : few(p.actions, 'time')}` : 'Has not written or testified yet';
const sentence = p => `${esc(lives(p) || 'We do not know where they live')}. ${esc(did(p))}${p.last_active ? `, last active ${esc(on(p.last_active))}` : ''}.`;
let shown = '', got = {};      // whose page is open, and what of it is still being looked up: notes and history are asked for when it opens
function look(id) {
  if (shown === id) return; shown = id; got = {}; if (DEMO) { got = { notes: 1, tl: 1 }; return; }
  const ask = (k, f) => f.then(() => { if (shown === id) got[k] = 1; }, x => { if (shown === id) got[k] = 'bad'; console.warn('supporters', clean(x).message); }).then(() => shown === id && M.refresh('fetched')); ask('notes', DB.personNotes(id)); ask('tl', DB.personTimeline(id));
}
const notes = id => S.peopleNotes?.[id] || [], tl = id => S.personTL?.[id] || [], still = (k, say) => got[k] === 'bad' ? '<p class="supporters-none">This did not load. Go back and open the page again.</p>' : got[k] ? say() : '<p class="supporters-none" role="status">Looking…</p>', stillSay = (k, f) => got[k] === 'bad' ? 'Did not load' : got[k] ? f() : 'Looking…';
const leafBtn = (say, id, arg, kind = 'second') => `<button type="button" class="btn small ${kind}" ${does('leaf', id, arg)}>${say}</button>`;
const followLine = p => { const l = followsOf(p.id); return `${l.length ? `<ul class="supporters-l">${l.map(f => `<li><div><b>${esc(f.what)}</b><span>${esc(dueSays(f))}${whose(f) ? `. ${esc(whose(f))} has it` : ''}</span></div>${doneBtn(f)}</li>`).join('')}</ul>` : ''}<p class="supporters-do">${leafBtn(l.length ? 'Add another' : 'Add a follow-up', 'supporters-follow', p.id)}</p>`; };
const notesLine = p => `${still('notes', () => { const l = notes(p.id); return `<div class="supporters-write">${U.form(`supporters-note:${p.id}`, { ask: [{ key: 'body', label: 'What did you hear or agree?', kind: 'long', must: true }], send: 'Save the note', save: safe(v => noteNew(p.id, v.body.trim())) })}</div>${l.length ? `<ul class="supporters-l">${l.map(n => `<li><div><p>${esc(n.body)}</p><span>${esc(M.nameOfId(n.advocate_id) || 'A teammate')}, ${esc(on(n.created_at))}</span></div>${n.advocate_id === M.meId() ? `<button type="button" class="link" ${does('leaf', 'supporters-note-off', `${p.id}|${n.id}`)} aria-label="Remove your note of ${esc(on(n.created_at))}">Remove</button>` : ''}</li>`).join('')}</ul>` : ''}`; })}`;
const noteNew = async (id, body) => { const was = new Set(notes(id).map(n => n.id)); await DB.addPersonNote(id, body); const n = notes(id).find(x => !was.has(x.id) && x.body === body); return entry(`note:${id}`, `Your note on ${nameOf(person(id))} is saved`, n && (() => DB.delPersonNote(n.id, id))); };
const dd = (dt, v) => v ? `<div><dt>${dt}</dt><dd>${v}</dd></div>` : '', stories = p => [...(p.story ? [['', p.story]] : []), ...Object.entries(p.stories || {}).filter(x => x[1])];
const follows = p => (p.bill_ids || []).map(id => [billOf(id), p.bill_stances?.[id]]).filter(x => x[0]);
const factsLine = p => `<dl class="u-facts">${dd('Lives in', esc(lives(p)) || 'Not known')}${dd('Tags', esc((p.tags || []).join(', ')) || 'None')}${dd('They are', esc((p.titles || []).map(titleLabel).filter(Boolean).join(', ')))}${dd('They would', helps(p).map(esc).join('<br>'))}${dd('What they wrote about it', esc(p.help_note || ''))}${stories(p).map(([i, t]) => dd(`Their story${i ? ` on ${esc((S.issues || []).find(x => x.id === i)?.name || 'an issue')}` : ''}`, esc(t))).join('')}</dl><p class="supporters-do">${leafBtn('Change name, phone or tags', 'supporters-edit', p.id)}${leafBtn('Change the districts', 'supporters-lives', p.id)}</p>`;
const agreedLine = p => `<dl class="u-facts">${dd('Our emails', esc(mails(p)))}${dd('Hearing alerts', p.hearing_optin ? 'Said yes' : 'Has not said yes')}${dd('Being quoted', esc(QUOTE(p)))}${dd('Where they came from', `${esc(from(p))}${p.source === 'import' && p.source_note ? `<br>${esc(p.source_note)}` : ''}`)}${dd('Their own account', p.has_account ? 'Yes' : 'No')}</dl><p class="u-note supporters-note">Only they can change what they agreed to.</p>`;
let whole = '';      // whose whole history stands open
const historyLine = p => { const l = tl(p.id), b = follows(p), all = whole === p.id, SHOWN = 8; return `${b.length ? `<h3>Bills they follow</h3><ul class="supporters-bills">${b.map(([x, s]) => `<li><a href="${esc(LINKS.write({ v: 'bill', a: x.number }))}" ${does('to', LINKS.write({ v: 'bill', a: x.number }))}><b>${esc(x.name)}</b>, ${K.nb(esc(x.number))}</a>${s === 'support' ? '. They are for it' : s === 'oppose' ? '. They are against it' : ''}</li>`).join('')}</ul>` : ''}${still('tl', () => !l.length ? '<p class="supporters-none">Nothing yet.</p>' : `<h3>What happened</h3><ol class="supporters-tl">${(all ? l : l.slice(0, SHOWN)).map(e => `<li><time>${esc(on(e.at))}</time><span>${esc(e.label)}</span></li>`).join('')}</ol>${!all && l.length > SHOWN ? `<p class="supporters-do"><button type="button" class="btn small second" ${does('supporters-all', p.id)}>Show all ${l.length}</button></p>` : ''}`)}`; };
APP.verbs['supporters-all'] = id => { whole = id; APP.draw(); };
const way = id => { const w = LIST.where(ID, id), go = (n, say) => { const k = LIST.step(ID, id, n); return k == null ? '' : `<button type="button" ${does('to', `#supporter/${k}`)}>${say}</button>`; }; return `<div class="supporters-road">${w && !APP.phone.matches ? `<span>${w.n} of ${w.of}</span>${go(-1, 'Previous')}${go(1, 'Next')}` : ''}${U.menu(`supporters:${id}`, 'More', () => [{ say: 'Change name, phone or tags', press: ['leaf', 'supporters-edit', id] }, { say: 'Change the districts', press: ['leaf', 'supporters-lives', id] }, { say: 'Join with another entry', press: ['leaf', 'supporters-join', id] }, { say: 'Remove from Supporters', press: ['leaf', 'supporters-off', id], away: true }], { small: true })}</div>`; };
APP.page('supporter', { of: 'people', name: () => 'A supporter', way: id => nameOf(person(id)), leave: () => { shown = ''; whole = ''; joined = null; }, draw: el => {
  if (!M.admin()) return shut(el); load(); const id = String(APP.at.a), p = person(id); if (!p && !have()) return waiting(el);
  if (!p) { el.innerHTML = `<div class="supporters-way">${L.back()}</div><div class="u-pg"><h1 class="d">Not in Supporters any more</h1>${U.empty('They were removed, or joined with another entry.', 'See all supporters', ['to', '#supporters'])}</div>`; return; }
  look(id); const l = followsOf(id), f = l[0];
  L.page(el, { kind: 'supporter', a: id, name: nameOf(p), way: way(id), html: sentence(p), facts: [reach(p)],
    job: f ? `<div class="supporters-job"><p><b class="${f.due && late(f) >= 0 ? 'supporters-now' : ''}">${esc(dueSays(f))}${whose(f) ? `, ${esc(whose(f))}` : ''}</b>${esc(f.what)}</p>${doneBtn(f, true)}</div>` : '',
    lines: [
      { key: 'talks', name: 'Notes', say: () => stillSay('notes', () => { const n = notes(id); return n.length ? `${few(n.length, 'note')}, the last ${on(n[0].created_at)}` : 'None yet'; }), draw: () => notesLine(p) },
      { key: 'follow', name: 'To follow up', say: () => l.length ? `${dueSays(l[0])}${l.length > 1 ? `, and ${l.length - 1} more` : ''}` : 'Nothing', draw: () => followLine(p) },
      { key: 'facts', name: 'About them', say: () => p.tags?.length ? p.tags.join(', ') : lives(p) || 'Not much yet', draw: () => factsLine(p) },
      { key: 'agreed', name: 'What they agreed to', say: () => p.unsubscribed_at ? 'Took back their yes to emails' : p.action_optin ? 'Yes to our emails' : 'No yes to our emails', draw: () => agreedLine(p) },
      { key: 'history', name: 'History', say: () => stillSay('tl', () => tl(id).length ? `${on(tl(id)[0].at)}: ${tl(id)[0].label}` : 'Nothing yet'), draw: () => historyLine(p) },
    ], first: 'talks' });
} });

// ---------- somebody new: for everybody on the team ----------
const MAILOK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/, ASKS = 'They get our emails only if they say yes themselves.';
U.panel('supporters-add', () => ({ title: 'Add somebody you met', html: U.form('supporters-add', { ask: [{ key: 'email', label: 'Their email address', kind: 'text', must: true }, { key: 'name', label: 'Their name', kind: 'text' }, { key: 'phone', label: 'Their phone number', kind: 'text' }], note: ASKS, send: 'Add them', save: safe(personNew),
  then: e => e.id ? APP.to(`#supporter/${e.id}`) : APP.close() }) }));
// Adding is one step and reading them back another: when only the second fails, they are in, and the page has to say so.
const byMail = async email => { const { data, error } = await S.supa.from('people_overview').select('*').eq('email', email.toLowerCase()).maybeSingle(); if (error) throw error; if (data && S.peopleLoaded && !S.people.some(p => p.id === data.id)) S.people.unshift(data); return data; };
async function personNew(v) {
  const email = v.email.trim(), name = v.name.trim(), phone = v.phone.trim(); if (!MAILOK.test(email)) stop('That is not an email address yet. It looks like name@example.com.');
  if (!M.admin()) { await DB.addPerson({ email, name: name || null, phone: phone || null }); return entry('new', `Thank you. The admins have them now. ${ASKS}`); }      // the same words whether they were there before or not: whoever may not see the list does not learn it here
  if (!have()) { await DB.loadPeople(); have(); } const was = (have() || []).find(p => plain(p.email) === plain(email)); if (was) stop(`${nameOf(was)} is in Supporters already with that email address.`);
  let p = null; try { p = await DB.addPerson({ email, name: name || null, phone: phone || null }); } catch (x) { if (clean(x).plain || x?.code) throw x; p = await byMail(email).catch(() => stop('The tracker did not answer, so it is not certain that they are in. Press again: nobody is added twice.')); if (!p) throw x; }
  if (!p?.id) stop('That did not come back. Look for them in the list before you add them again.');
  const isNew = !p.created_at || Math.abs(Date.now() - new Date(p.created_at)) < 6e5; return { ...entry(`person:${p.id}`, isNew ? `${nameOf(p)} is in Supporters` : `${nameOf(p)} was in Supporters already`, isNew ? () => DB.deletePerson(p.id) : null), id: p.id };
}
APP.under?.push({ id: 'supporters-add', at: 'add-supporter', on: () => !!S.me, name: 'Add somebody you met', may: () => !!S.me, say: () => 'A new supporter', words: 'supporter supporters contact person met new add somebody people names' });

// ---------- a follow-up and a tag, for one or for several ----------
let several = [];      // who was picked when the panel was opened
APP.verbs['supporters-many'] = what => { several = LIST.picked(ID); if (several.length) APP.leaf(`supporters-${what}`, 'several'); };
const over = () => { APP.close(); APP.verbs['li-done'](); }, them = arg => arg === 'several' ? several : [arg];
U.panel('supporters-follow', arg => { const ids = them(arg), l = admins(); if (!ids.length || !M.admin()) return null;
  return { title: `Follow up with ${ids.length === 1 ? nameOf(person(ids[0])) : few(ids.length, 'supporter')}`, html: U.form(`supporters-follow:${arg}`, { ask: [{ key: 'what', label: 'What needs doing?', kind: 'text', must: true }, { key: 'due', label: 'By when', kind: 'date' }, ...(l.length > 1 ? [{ key: 'who', label: 'Who does it', kind: 'one', value: M.meId(), options: l.map(a => [a.id, a.id === M.meId() ? 'You' : M.nameOfId(a.id)]) }] : [])],
    note: 'On its day it is on the first page of whoever does it. Without a day it is only in this list.', send: 'Add the follow-up', save: safe(v => followNew(ids, v)), then: () => arg === 'several' ? over() : APP.close() }) }; });
/** the tags of these people as they are now: whoever got the tag from somebody else in the meantime keeps it when this is undone */
const tagsNow = async ids => { if (DEMO) return; for (let i = 0; i < ids.length; i += 100) { const { data, error } = await S.supa.from('people_overview').select('id,tags').in('id', ids.slice(i, i + 100)); if (error) throw error; data.forEach(r => { const p = person(r.id); if (p) p.tags = r.tags || []; }); } };
const tagMany = async (ids, v) => { const tag = v.new.trim().replace(/\s+/g, ' ') || v.tag, put = v.how !== 'off'; if (!tag) stop('Choose a tag, or write a new one.'); if (!put && v.new.trim() && !tagsAll().includes(tag)) stop(`Nobody has the tag “${tag}”.`);
  await tagsNow(ids); const who = ids.filter(id => (person(id)?.tags || []).includes(tag) !== put); if (!who.length) stop(put ? `They all have the tag “${tag}” already.` : `None of them has the tag “${tag}”.`); await DB.bulkTag(who, tag, put);
  return entry(`tag:${who.length === 1 ? who[0] : tag}`, `“${tag}” is ${put ? 'on' : 'off'} ${few(who.length, 'supporter')}${who.length < ids.length ? `. ${ids.length - who.length} ${put ? 'had it already' : 'did not have it'}` : ''}`, () => DB.bulkTag(who, tag, !put)); };
U.panel('supporters-tag', () => !several.length ? null : ({ title: `Tag ${few(several.length, 'supporter')}`, html: U.form('supporters-tag', { ask: [{ key: 'how', label: 'What do you want to do?', kind: 'one', value: 'on', options: [['on', 'Put a tag on'], ['off', 'Take a tag off']] }, ...(tagsAll().length ? [{ key: 'tag', label: 'Which tag', kind: 'one', options: tagsAll().length > 6 ? [['', 'Choose'], ...tagsAll().map(t => [t, t])] : tagsAll().map(t => [t, t]) }] : []), { key: 'new', label: tagsAll().length ? 'Or a new one' : 'The tag', kind: 'text' }], send: v => v.how === 'off' ? 'Take it off' : 'Put it on', save: safe(v => tagMany(several, { tag: '', ...v })), then: over }) }));

// ---------- one person: name, phone, tags, what they would do, districts ----------
const alike = (a, b) => JSON.stringify(Array.isArray(a) ? a.slice().sort() : a ?? null) === JSON.stringify(Array.isArray(b) ? b.slice().sort() : b ?? null);
/** patch: what is to be, seen: what stood there when the form was opened. Somebody else's change in between is not overwritten; lists are merged, so only what was pressed here changes */
async function change(id, patch, seen, say) {
  const now = await fresh(id), out = {}, was = {};
  for (const [k, v] of Object.entries(patch)) { let to = v; if (Array.isArray(v)) { const off = seen[k].filter(x => !v.includes(x)), add = v.filter(x => !seen[k].includes(x)); to = [...(now[k] || []).filter(x => !off.includes(x)), ...add.filter(x => !(now[k] || []).includes(x))]; } else if (!alike(now[k], seen[k])) stop('Somebody else has just changed this. Look at it again.'); if (!alike(to, now[k])) { out[k] = to; was[k] = now[k] ?? (Array.isArray(v) ? [] : null); } }
  if (!Object.keys(out).length) stop('Nothing is different yet.'); await DB.savePerson(id, out);
  return entry(`person:${id}`, say(out), async () => { const p = await fresh(id); if (Object.keys(out).some(k => !alike(p[k], out[k]))) stop('Somebody else has changed this since. Change it by hand.'); await DB.savePerson(id, was); });
}
U.panel('supporters-edit', id => { const p = M.admin() && person(id); if (!p) return null; const all = [...new Set([...tagsAll(), ...(p.tags || [])])], mine = (p.interests || []).filter(canSet);
  return { title: nameOf(p), html: U.form(`supporters-edit:${id}`, { ask: [{ key: 'name', label: 'Name', kind: 'text', value: p.name || '' }, { key: 'phone', label: 'Phone', kind: 'text', value: p.phone || '' }, ...(all.length ? [{ key: 'tags', label: 'Tags', kind: 'many', value: p.tags || [], options: all.map(t => [t, t]) }] : []), { key: 'new', label: all.length ? 'A new tag' : 'Tag', kind: 'text' }, { key: 'interests', label: 'They told you they would', kind: 'many', value: mine, options: INTERESTS.filter(x => canSet(x[0])).map(x => [x[0], interestSays(x[0])]) }],
    note: 'The email address stays as it is. What they agreed to is theirs to change.', send: 'Save', then: () => APP.close(),
    save: safe(v => { const add = v.new.trim().replace(/\s+/g, ' '), tags = [...new Set([...(v.tags || []), ...(add ? [add] : [])])], kept = (p.interests || []).filter(x => !mine.includes(x)); return change(id, { name: v.name.trim() || null, phone: v.phone.trim() || null, tags, interests: [...kept, ...v.interests] }, { name: p.name, phone: p.phone, tags: p.tags || [], interests: p.interests || [] }, () => `${v.name.trim() || nameOf(p)} is changed`); }) }) }; });
// The address is only for the lookup: it is sent to our own database to find the districts (the same two functions as v6) and forgotten when the panel closes. What is saved is two numbers.
let places = null, nPlaces = 0; const upTo = (n, say) => [['', 'Not known'], ...Array.from({ length: n }, (_, i) => [String(i + 1), `${say} ${i + 1}`])];
U.panel('supporters-lives', id => { const p = M.admin() && person(id); if (!p) return null;
  return { title: 'Where they live', sub: 'Only the districts are kept.', html: `${DEMO ? '' : `<form class="supporters-place" data-place="${esc(id)}"><label class="u-label" for="supporters-addr">Look it up from an address</label><div><input type="text" id="supporters-addr" autocomplete="off" spellcheck="false"><button type="submit" class="btn small second">Look it up</button></div><div class="supporters-places" role="status">${placesHtml(id)}</div></form>`}${U.form(`supporters-lives:${id}`, { ask: [{ key: 'house', label: 'House district', kind: 'one', value: String(p.house_district || ''), options: upTo(51, 'House') }, { key: 'senate', label: 'Senate district', kind: 'one', value: String(p.senate_district || ''), options: upTo(25, 'Senate') }], send: 'Save the districts', then: () => { places = null; APP.close(); },
    save: safe(v => { const patch = {}; if (String(p.house_district || '') !== v.house) patch.house_district = +v.house || null; if (String(p.senate_district || '') !== v.senate) patch.senate_district = +v.senate || null; return change(id, patch, p, () => `${nameOf(p)} lives in ${[v.senate && islandOf(+v.senate), v.house && `House ${v.house}`, v.senate && `Senate ${v.senate}`].filter(Boolean).join(', ') || 'a district we do not know'}`); }) })}` }; });
const placesHtml = id => !places || places.id !== id ? '' : places.say ? `<p class="u-note">${esc(places.say)}</p>` : `<ul>${places.l.map((x, i) => `<li><button type="button" ${does('supporters-place', i)}>${esc(x.label || x.address || x.name || '')}</button></li>`).join('')}</ul>`;
const showPlaces = id => { const b = $('#leaf .supporters-places'); if (b) b.innerHTML = placesHtml(id); };
document.addEventListener('submit', async ev => { const id = ev.target.dataset?.place; if (id == null) return; ev.preventDefault(); const q = $('#supporters-addr').value.trim(), n = ++nPlaces; if (!looksLikeAddress(q)) { places = { id, say: 'Write the house number and the street.' }; return showPlaces(id); }
  places = { id, say: 'Looking…' }; showPlaces(id); let l = null; try { l = await geoSuggest(q); } catch (x) { console.warn('supporters', clean(x).message); } if (n !== nPlaces) return; places = l?.length ? { id, l } : { id, say: l ? 'No address like that. Choose the districts below.' : 'The lookup did not answer. Try again, or choose the districts below.' }; showPlaces(id); });
APP.verbs['supporters-place'] = async i => { const { id, l } = places || {}, pt = l?.[+i]; if (!pt) return; let d = null; try { d = await geoDistricts(pt); } catch (x) { console.warn('supporters', clean(x).message); }
  if (!d?.found) { places = { id, say: 'No districts were found for it. Choose them below.' }; return showPlaces(id); } K.drafts[`f:supporters-lives:${id}:house`] = String(d.house || ''); K.drafts[`f:supporters-lives:${id}:senate`] = String(d.senate || ''); places = { id, say: `House ${d.house || 'not known'}, Senate ${d.senate || 'not known'}. Save them below.` }; APP.redraw(); };

// ---------- what cannot be taken back asks first, and names what goes ----------
const step = (id, note, send, fn, then) => U.form(id, { ask: [], note, send, save: safe(fn), then });
U.panel('supporters-note-off', arg => { const [id, n] = String(arg).split('|'), x = notes(id).find(y => String(y.id) === n); return x && { title: 'Remove your note?', html: `<blockquote class="supporters-quote">${esc(x.body)}</blockquote>${step('supporters-note-off', 'It is gone for everybody, and cannot be brought back.', 'Remove the note', async () => { await DB.delPersonNote(x.id, id); return entry(`note:${id}`, 'Your note is removed'); }, () => APP.close())}` }; });
U.panel('supporters-off', id => { const p = M.admin() && person(id); if (!p) return null; const n = notes(id).length, f = followsOf(id).length, more = [n && few(n, 'note'), f && few(f, 'follow-up')].filter(Boolean).join(' and ');
  return { title: `Remove ${nameOf(p)}?`, html: step(`supporters-off:${id}`, `${more ? `${big(more)} will go too. ` : ''}It cannot be brought back.${p.has_account ? ' They have an account of their own, and that stays.' : ''} If a file you import later has their email address, they are added again.`, `Remove ${nameOf(p)}`, async () => { const say = nameOf(p); await DB.deletePerson(p.id); S.followups = S.followups.filter(x => x.person_id !== p.id); return entry(`person:${id}`, `${say} is removed from Supporters`); }, () => APP.to('#supporters')) }; });
// Two entries for one person. The one that is open is kept, or the other one; what the database does with each field is said before (merge_people: notes and follow-ups move, tags are put together, empty fields are filled, the other email address goes).
let joined = null, joinWords = '';
const twins = p => { const w = plain(joinWords.trim()), l = (have() || []).filter(x => x.id !== p.id); return w ? l.filter(x => hit(x, w)).slice(0, 8) : l.filter(x => p.name && plain(x.name) === plain(p.name) || p.phone && digits(x.phone || '').slice(-7) === digits(p.phone).slice(-7) || p.email && x.email && plain(x.email).split('@')[0] === plain(p.email).split('@')[0]).slice(0, 8); };
const twinRows = p => { const l = twins(p); return l.length ? `<ul class="u-rows">${l.map(x => `<li><button type="button" ${does('supporters-twin', x.id)}><b>${esc(nameOf(x))}</b><span>${esc(x.email || x.phone || '')}</span>${line('next', 24)}</button></li>`).join('')}</ul>` : `<p class="u-note">${joinWords.trim() ? 'Nobody like that.' : 'Nobody has the same name or phone number. Look for the other entry by name.'}</p>`; };
U.panel('supporters-join', id => { const p = M.admin() && person(id), d = joined && person(joined.id); if (!p) return null;
  if (!d) return { title: `Join ${nameOf(p)} with…`, sub: 'Two entries for the same person become one.', html: `<label class="u-label" for="supporters-twinq">Find the other entry</label><input type="text" class="supporters-in" id="supporters-twinq" autocomplete="off" spellcheck="false" value="${esc(joinWords)}"><div class="supporters-twins">${twinRows(p)}</div>` };
  const [k, o] = joined.other ? [d, p] : [p, d], gone = !!o.unsubscribed_at && !k.unsubscribed_at || o.action_alerts === false && k.action_alerts !== false && !k.has_account, yes = !gone && !!o.action_optin && !k.action_optin && k.action_alerts == null, goes = [o.email && plain(o.email) !== plain(k.email) && `the address ${o.email}`, o.phone && k.phone && digits(o.phone).slice(-7) !== digits(k.phone).slice(-7) && `the phone number ${o.phone}`].filter(Boolean), who = x => `<b>${esc(nameOf(x))}</b><span>${esc([x.email, x.phone].filter(Boolean).join(', ') || 'No contact details')}</span>`;
  return { title: 'Make these two one?', html: `<ul class="supporters-two"><li><i>Stays</i>${who(k)}</li><li><i>Goes</i>${who(o)}</li></ul><p class="supporters-do"><button type="button" class="btn small second" ${does('supporters-swap')}>Keep the other one</button><button type="button" class="btn small second" ${does('supporters-twin', '')}>Choose somebody else</button></p>${
    gone ? `<p class="u-note supporters-stop">${esc(nameOf(o))} said no to our emails at ${esc(o.email || 'the other address')}, and that would be lost. Keep the other one.</p>`
    : step(`supporters-join:${k.id}:${o.id}`, `Notes, follow-ups and tags of both are kept, and what is empty is filled in.${goes.length ? ` ${big(M.list(goes))} ${goes.length > 1 ? 'go' : 'goes'}.` : ''}${yes ? ` The yes to our emails was given for that address, and it would move to ${k.email || 'the other one'}.` : ''} It cannot be taken back.`, 'Join them', async () => { await DB.mergePeople(k.id, o.id); S.followups.forEach(f => { if (f.person_id === o.id) { f.person_id = k.id; f.person = { id: k.id, name: k.name, email: k.email, phone: k.phone }; } }); shown = ''; return { ...entry(`person:${k.id}`, `${nameOf(k)} is one entry now`), id: k.id }; }, e => { joined = null; joinWords = ''; if (String(APP.at.a) !== String(e.id)) return APP.to(`#supporter/${e.id}`); APP.close(); APP.draw(); })}` }; });
APP.verbs['supporters-twin'] = id => { joined = id ? { id } : null; APP.redraw(); }; APP.verbs['supporters-swap'] = () => { joined.other = !joined.other; APP.redraw(); };
document.addEventListener('input', ev => { if (ev.target.id !== 'supporters-twinq') return; joinWords = ev.target.value; const p = person(APP.at.a), b = $('#leaf .supporters-twins'); if (p && b) b.innerHTML = twinRows(p); });

// ---------- saved groups ----------
const small = s => s.charAt(0).toLowerCase() + s.slice(1), words = g => [...F.chosen(ID, fromPf(g.filter || {})).map(x => x.key === 'interest' && canSet(x.value) ? `would ${small(x.say)}` : /^(said|seen|acted|interest)$/.test(x.key) ? small(x.say) : x.say), ...(g.filter?.q ? [`“${g.filter.q}”`] : [])].join(', ').replace(/^\p{Ll}/u, m => m.toUpperCase()) || 'Everybody';
U.panel('supporters-groups', () => { if (!M.admin() || !have()) return null; const q = LIST.now() === ID ? LIST.q(ID) : {}, l = groups(), now = groupNow(q), can = narrowed(q) && !now, n = LIST.rows(ID, q).length;
  return { title: 'Saved groups', sub: l.length ? '' : 'A group is a filter with a name. Whoever fits it is in it, today and later.', html: `${l.length ? `<ul class="supporters-l supporters-groups">${l.map(g => `<li${g === now ? ' class="on"' : ''}><button type="button" ${does('supporters-group', g.id)}${g === now ? ' aria-current="true"' : ''}><b>${esc(g.name)}</b><span>${few(count(g), 'supporter')}. ${esc(words(g))}</span></button>${U.menu(`supporters-g:${g.id}`, 'Change', () => [{ say: 'Give it another name', press: ['leaf', 'supporters-group-name', g.id] }, ...(can ? [{ say: `Make it the ${few(n, 'supporter')} in the list now`, press: ['supporters-group-set', g.id] }] : []), { say: 'Remove the group', press: ['leaf', 'supporters-group-off', g.id], away: true }], { small: true })}</li>`).join('')}</ul>` : ''}${
    can ? `<h3>Save what you see as a group</h3>${U.form('supporters-group', { ask: [{ key: 'name', label: `A name for these ${few(n, 'supporter')}`, kind: 'text', must: true }], note: q.follow ? '“To follow up” is not kept in a group, the other filters are.' : '', send: 'Save the group', save: safe(async v => { const g = await DB.saveSegment({ name: v.name.trim(), filter: toPf(q, typed) }); return entry(`group:${g.id}`, `“${g.name}” is saved for the admins`, () => DB.deleteSegment(g.id)); }), then: () => APP.close() })}` : now ? '' : '<p class="u-note">To make one, filter the list first and come back here.</p>'}` }; });
const group = id => groups().find(g => String(g.id) === String(id)), use = f => { typed = f.q || ''; const i = $('#supporters-q'); if (i) i.value = typed; LIST.change(ID, fromPf(f)); };
APP.verbs['supporters-group'] = id => { const g = group(id); if (!g) return; use(g === groupNow(LIST.q(ID)) ? {} : g.filter || {}); APP.close(true); };      // the list first: it hands its filter over the step that the panel takes back
APP.verbs['supporters-group-set'] = id => save(async () => { const g = group(id), was = { id: g.id, name: g.name, filter: g.filter }; await DB.saveSegment({ id: g.id, name: g.name, filter: toPf(LIST.q(ID), typed) }); return entry(`group:${id}`, `“${was.name}” is now what the list shows`, () => DB.saveSegment(was)); }); APP.saves?.('supporters-group-set');
U.panel('supporters-group-name', id => { const g = group(id); return g && { title: 'Another name', html: U.form(`supporters-group-name:${id}`, { ask: [{ key: 'name', label: 'Name of the group', kind: 'text', value: g.name, must: true }], send: 'Save', save: safe(async v => { const was = { id: g.id, name: g.name, filter: g.filter }; await DB.saveSegment({ ...was, name: v.name.trim() }); return entry(`group:${id}`, `The group is called “${v.name.trim()}” now`, () => DB.saveSegment(was)); }), then: () => APP.back() }) }; });
U.panel('supporters-group-off', id => { const g = group(id); return g && { title: `Remove “${g.name}”?`, html: step(`supporters-group-off:${id}`, `The ${few(count(g), 'supporter')} in it stay in Supporters. Emails that were written to this group go with it, sent or not, and that cannot be taken back.`, 'Remove the group', async () => { await DB.deleteSegment(g.id); return entry(`group:${id}`, `The group “${g.name}” is removed`); }, () => APP.close()) }; });
// "Save this list" under the filter means a group here: one place to save, for all admins, instead of a list of one's own beside it.
const saveList = APP.verbs['fi-save']; APP.verbs['fi-save'] = (id, ...a) => id === ID ? APP.leaf('supporters-groups') : saveList(id, ...a);

// ---------- a file out ----------
const saveFile = APP.verbs['li-file']; APP.verbs['li-file'] = (id, ...a) => { if (id !== ID) return saveFile(id, ...a); several = []; APP.leaf('supporters-out', ''); };
U.panel('supporters-out', arg => { if (!M.admin() || LIST.now() !== ID) return null; const ids = arg === 'several' ? several : null, n = ids ? ids.length : LIST.rows(ID).length;
  return { title: `Download ${few(n, 'supporter')}`, html: '<p class="u-sub">The file has their names, email addresses, phone numbers and districts.</p><p class="u-note supporters-note">Keep it to yourself, and delete it when you are done with it.</p>', foot: `<button type="button" class="btn main" ${does('supporters-file', arg)}><span>Download the file</span>${line('next', 28)}</button>` }; });
APP.verbs['supporters-file'] = arg => { const x = LIST.sheet(ID, arg === 'several' ? several : undefined), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([x.csv], { type: 'text/csv;charset=utf-8' })); a.download = x.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); arg === 'several' ? over() : APP.close(); APP.tell(`${few(x.rows.length - 1, 'supporter')} in ${x.name}`); };

// ---------- a file in: what it will do stands there before it does it ----------
// v6's own reader (parsePeopleCSV) takes the columns apart. The text is cut into records first, as that reader does, so that a row that is left out can be named by its line in the file.
let file = null;      // { text, note, add: [row], change: [{ p, row, patch }], same, skipped: [{ line, why }], optin, place }, and once it was sent: was, mails, done, unsure
const records = text => { const out = []; let cur = '', q = false, n = 1, start = 1; for (let i = 0; i < text.length; i++) { const c = text[i]; if (c === '"') q = !q; if (!q && (c === '\n' || c === '\r')) { if (c === '\r' && text[i + 1] === '\n') i++; out.push({ line: start, text: cur }); start = ++n; cur = ''; continue; } if (c === '\n') n++; cur += c; } if (cur.trim()) out.push({ line: start, text: cur }); return out; };
function review(text, note) {
  const recs = records(text.replace(/^\ufeff/, '')), head = recs.shift() || { text: '' }, cols = parsePeopleCSV(head.text + '\n').cols, out = { text, note, add: [], change: [], same: 0, skipped: [], optin: false, place: cols.some(h => /address|street/.test(h) && !/e-?mail/.test(h)) }, mail = cols.findIndex(h => /e-?mail/.test(h)); if (!cols.some(h => /e-?mail/.test(h))) stop('The first line has no column called “email”. Add one, and try again.');
  const by = new Map((have() || []).filter(p => p.email).map(p => [p.email.toLowerCase(), p])), seen = new Map();
  for (const r of recs) { if (!r.text.trim()) continue; const row = parsePeopleCSV(`${head.text}\n${r.text}`).rows[0]; if (!row) { const w = parsePeopleCSV(`${r.text}\n`).cols[mail]; out.skipped.push({ line: r.line, why: w ? `“${w}” is not an email address` : 'No email address' }); continue; }
    if (!MAILOK.test(row.email)) { out.skipped.push({ line: r.line, why: `“${row.email}” is not an email address` }); continue; } const e = row.email.toLowerCase(); if (seen.has(e)) { out.skipped.push({ line: r.line, why: `The same email address as line ${seen.get(e)}` }); continue; } seen.set(e, r.line);
    if (row.action_alerts !== null || row.interests.some(isQuote)) out.optin = true; const it = { email: row.email, name: row.name, phone: row.phone, tags: row.tags, interests: row.interests.filter(canSet), action_alerts: null }, p = by.get(e); if (!p) { out.add.push(it); continue; }
    const patch = {}, more = (k, l) => { const add = l.filter(x => !(p[k] || []).includes(x)); if (add.length) patch[k] = [...(p[k] || []), ...new Set(add)]; }; if (!p.name && it.name) patch.name = it.name; if (!p.phone && it.phone) patch.phone = it.phone; more('tags', it.tags); more('interests', it.interests); Object.keys(patch).length ? out.change.push({ p, patch }) : out.same++; }
  return out;
}
const gets = ({ p, patch }) => [patch.name && `name ${patch.name}`, patch.phone && `phone ${patch.phone}`, patch.tags && `tag ${patch.tags.filter(t => !(p.tags || []).includes(t)).join(', ')}`, patch.interests && patch.interests.filter(t => !(p.interests || []).includes(t)).map(k => interestSays(k).toLowerCase()).join(', ')].filter(Boolean).join('; ');
const part = (say, l, row, open) => !l.length ? '' : `<details class="supporters-part"${open ? ' open' : ''}><summary><b>${l.length.toLocaleString('en-US')}</b> ${say}${K.line('next', 20)}</summary><ul>${l.slice(0, 50).map(x => `<li>${row(x)}</li>`).join('')}${l.length > 50 ? `<li>and ${(l.length - 50).toLocaleString('en-US')} more</li>` : ''}</ul></details>`;
U.panel('supporters-in', () => { if (!M.admin()) return null; const f = file; load();
  if (!f) return { title: 'Import a list', sub: 'You see what will happen before anything is saved.', html: `<div class="supporters-file"><label class="btn main" for="supporters-file"><span>Choose a file</span>${line('next', 28)}</label><input type="file" id="supporters-file" accept=".csv,text/csv,text/plain" class="sr"><p class="u-note">A spreadsheet saved as CSV. Its first line names the columns: email, and if you have them name, phone and tags.</p><label class="u-label" for="supporters-paste">Or paste the rows</label><textarea id="supporters-paste" rows="5" spellcheck="false"></textarea><p class="supporters-do"><button type="button" class="btn small second" ${does('supporters-read')}>Look at these rows</button></p></div>` };
  const n = f.add.length + f.change.length, send = [f.add.length && `Add ${f.add.length.toLocaleString('en-US')}`, f.change.length && `${f.add.length ? 'change' : 'Change'} ${f.change.length.toLocaleString('en-US')}`].filter(Boolean).join(' and ');
  return { title: f.add.length ? few(f.add.length, 'new supporter') : n ? `Something new on ${few(n, 'supporter')}` : 'Nothing new in this list', sub: 'Nothing is saved yet.', html: `${part('will be added', f.add, r => `<b>${esc(r.name || r.email)}</b><span>${esc([r.name && r.email, r.phone, r.tags.join(', ')].filter(Boolean).join(', '))}</span>`, f.add.length < 9)}${part('here already will get something new', f.change, x => `<b>${esc(nameOf(x.p))}</b><span>${esc(gets(x))}</span>`, f.change.length < 9)}${f.same ? `<p class="supporters-same"><b>${f.same.toLocaleString('en-US')}</b> here already, with nothing new</p>` : ''}${part('left out', f.skipped, s => `<b>Line ${s.line}</b><span>${esc(s.why)}</span>`, true)}${f.optin || f.place ? `<p class="u-note supporters-note">${[f.optin && 'The list also says who agreed to emails or to being quoted. That is not taken over: only they can say so.', f.place && 'Street addresses are not taken over: only the districts are kept here.'].filter(Boolean).join(' ')}</p>` : ''}${
    n ? step('supporters-in', 'What stands here already is never written over.', send, readIn, e => { if (e.more) return APP.redraw(); file = null; APP.close(); }) : ''}<p class="supporters-do"><button type="button" class="btn small second" ${does('supporters-again')}>Choose another file</button></p>` }; });
// A long list goes in 500 at a time, so it can stop half way, and what is in cannot be sent again (049). After every failure the people are read again: the page says how many are in, and what is left
// is worked out anew from the file. Undo takes back everything this file has brought, also what an earlier press brought.
const readPeople = async () => { while (S.peopleLoading) await new Promise(r => setTimeout(r, 100)); S.peopleLoaded = false; await DB.loadPeople(); if (!S.peopleLoaded) throw new Error('No answer'); };
async function readIn() {
  let f = file; f.was ||= new Set((have() || []).map(p => p.id)); f.mails ||= new Set(f.add.map(r => r.email.toLowerCase())); f.done ||= [];
  const again = () => { const { was, mails, done } = f; return file = Object.assign(review(f.text, f.note), { was, mails, done }); }, brought = () => (have() || []).filter(p => !f.was.has(p.id) && f.mails.has((p.email || '').toLowerCase())).map(p => p.id);
  if (f.unsure) { await readPeople(); f = again(); }
  let why = null; if (f.add.length) { try { await DB.importPeople(f.add, f.note); } catch (x) { why = clean(x); try { await readPeople(); } catch { f.unsure = true; stop('The tracker did not answer, so it is not certain who is in. Press again: it looks first, and nobody is added twice.'); } f = again(); if (!f.add.length) why = null; } }
  const ids = brought(), before = f.change.map(({ p, patch }) => [p.id, patch, Object.fromEntries(Object.keys(patch).map(k => [k, p[k] ?? (/tags|interests/.test(k) ? [] : null)]))]);
  if (!why) for (const x of before) { try { await DB.savePerson(x[0], x[1]); f.done.push(x); } catch (e) { why = clean(e); break; } } const did1 = f.done.slice(); if (why && !ids.length && !did1.length) throw why; if (why) f = again();
  const left = f.add.length + f.change.length, say = [ids.length && `${few(ids.length, 'supporter')} added`, did1.length && `${few(did1.length, 'supporter')} changed`].filter(Boolean).join(', ') || 'Nothing in the list was new any more';
  return { ...entry('import', why ? `${say}. ${left.toLocaleString('en-US')} did not go through: press again for the rest` : say, ids.length || did1.length ? async () => { for (const id of ids) await DB.deletePerson(id); for (const [id, , old] of did1) await DB.savePerson(id, old); if (file?.text === f.text) { file = review(f.text, f.note); } } : null), more: !!why };
}
const read = (text, note) => { try { file = review(text, note); } catch (x) { APP.trouble(clean(x)); return; } APP.redraw(); };
APP.verbs['supporters-read'] = () => { const t = $('#supporters-paste').value; if (!t.trim()) return $('#supporters-paste').focus(); if (!have()) return APP.trouble({ plain: true, message: 'The supporters are still loading. Try again in a moment.' }); read(t, 'Pasted list'); }; APP.verbs['supporters-again'] = () => { file = null; APP.redraw(); };
document.addEventListener('change', async ev => { if (ev.target.id !== 'supporters-file') return; const f = ev.target.files?.[0]; if (!f) return; if (!have()) return APP.trouble({ plain: true, message: 'The supporters are still loading. Try again in a moment.' }); read(await f.text(), f.name); });
