// Next Up 2: what is kept outside the database.
//   mine   this person's own small things on this device: what they set aside today, which email was opened, words typed and not sent yet
//   store  the practice copy's own store, for what the database cannot hold yet (can.js): a letter's words, who began a job.
//          It lives beside the practice copy's other changes, in this tab, and is empty on the real tracker.
import { S, DEMO, savePractice, allRows } from '../staff6/data.js';
import { can } from './can.js';
const K = 'nu2_practice', read = (s, k) => { try { return JSON.parse(s.getItem(k) || 'null'); } catch { return null; } }, write = (s, k, v) => { try { s.setItem(k, JSON.stringify(v)); } catch { /* a full or blocked store: kept for this visit only */ } };
const EMPTY = { words: {}, read: {}, note: {}, begun: {}, given: {}, early: {}, nudged: {}, alerts: {}, wrote: {}, stands: {}, sorted: {}, sortedBy: {}, added: {}, removed: {}, queue: {}, plans: {}, dates: {}, signups: {}, sided: {}, away: {} };
export const store = Object.assign(JSON.parse(JSON.stringify(EMPTY)), DEMO ? read(sessionStorage, K) : null);
// A bill put on the list in practice is kept whole, as it is now: the snapshot does not have it.
// What Setup changes stays in this tab as well: new or changed accounts, a coalition's words, joined or put-away issues. Only what is no longer as the practice day began is kept.
// Not in the practice week, whose record several people share: there one person's whole list would lie over another's.
const LISTS = ['campaigns', 'issues', 'billIssues'], ACCOUNT = ['id', 'full_name', 'initials', 'email', 'is_admin', 'can_approve', 'is_reviewer', 'is_active'], account = a => Object.fromEntries(ACCOUNT.map(k => [k, a[k] ?? null])); let began = null;
// My Plan's made-up coordinators are no accounts of the team: practice.js puts them in on every load. Kept here, one came back without their plan, and a reload took My Plan away.
const madeUp = a => /^0{8}-0{4}-4000-8000-0{10}/.test(a.id);
export function setupKept() {
  if (!DEMO || window.HIPHI_WEEK) return; began = { ...Object.fromEntries(LISTS.map(k => [k, JSON.stringify(S[k])])), people: new Map((S.advocates || []).map(a => [a.id, JSON.stringify(account(a))])) };
  const x = store.setup || {}; LISTS.forEach(k => { if (x[k]) S[k] = x[k]; }); (x.people || []).filter(p => !madeUp(p)).forEach(p => { const a = S.advocates.find(a => a.id === p.id); if (a) Object.assign(a, p); else S.advocates.push({ prefs: {}, ...p }); });
  addEventListener('pagehide', () => { if (!S.practiceCleared) saveStore(); });
}
const setupNow = () => ({ ...Object.fromEntries(LISTS.filter(k => JSON.stringify(S[k]) !== began[k]).map(k => [k, S[k]])), people: (S.advocates || []).filter(a => !madeUp(a)).map(account).filter(a => began.people.get(a.id) !== JSON.stringify(a)) });
export const saveStore = () => { if (!DEMO) return; if (began) store.setup = setupNow(); Object.keys(store.added).forEach(id => { const b = (S.bills || []).find(x => x.id === id); if (b) store.added[id] = b; }); write(sessionStorage, K, store); savePractice(); };
const box = () => DEMO ? sessionStorage : localStorage, key = () => `nu2:${S.me?.id || 'nobody'}`;
let who = null, own = null, last = null; const copy = x => JSON.parse(JSON.stringify(x)), kept = () => Object.assign({ put: [], day: '', mailed: {}, typed: {} }, read(box(), key()));
export const mine = () => { if (who !== key()) { who = key(); own = kept(); last = copy(own); } return own; };
/** signing out on purpose: no words of this person's stay on the computer, only the ids of what they took over for a teammate. (A sign-in that ran out keeps it: the same person comes back to it.) */
export const unsent = () => Object.values(mine().typed || {}).some(v => String(v || '').trim()) || waiting.all().length > 0, forgetMine = () => { const cover = mine().cover; waiting.all().forEach(o => waiting.drop(o.row.id)); try { box().removeItem(key()); } catch { /* nothing was kept */ } if (cover && Object.keys(cover).length) write(box(), key(), { cover }); who = own = last = null; };
// Two tabs of one person keep one copy. Each writes only what it changed since it last wrote, name by name, and takes the rest as the other left it: the words typed in one were lost to a press in the other (round 1).
const plain = x => !!x && typeof x === 'object' && !Array.isArray(x), alike = (a, b) => JSON.stringify(a) === JSON.stringify(b), lay = (to, from) => { Object.keys(to).forEach(k => { if (!(k in from)) delete to[k]; }); Object.entries(from).forEach(([k, v]) => { plain(v) && plain(to[k]) ? lay(to[k], v) : to[k] = v; }); };
const only = (now, was, there) => { const out = { ...there }; new Set([...Object.keys(now), ...Object.keys(was)]).forEach(k => { if (alike(now[k], was[k])) return; if (!(k in now) || now[k] === undefined) return void delete out[k]; out[k] = plain(now[k]) && (plain(was[k]) || was[k] === undefined) ? only(now[k], was[k] || {}, plain(out[k]) ? out[k] : {}) : now[k]; }); return out; };
export const saveMine = () => { const o = mine(), all = only(o, last, kept()); try { box().setItem(key(), JSON.stringify(all)); } catch { return; /* a full or blocked store: kept for this visit only */ } lay(o, copy(all)); last = copy(all); };
/** My Plan's dates that are not saved yet, each under a name of its own, and read anew each time: two tabs share them, and neither writes over the other's. held: for a store that is full or blocked, this visit only */
const held = new Map(), nameOf = id => `${key()}:date:${id}`;
export const waiting = {
  get: id => held.get(nameOf(id)) || read(box(), nameOf(id)),
  set: (id, x) => { try { box().setItem(nameOf(id), JSON.stringify(x)); held.delete(nameOf(id)); } catch { held.set(nameOf(id), x); } },
  drop: id => { held.delete(nameOf(id)); try { box().removeItem(nameOf(id)); } catch { /* it was not kept */ } },
  all: () => { let l = [...held.keys()]; try { l = l.concat(Object.keys(box())); } catch { /* blocked */ } const from = nameOf(''); return [...new Set(l)].filter(k => k.startsWith(from)).map(k => waiting.get(k.slice(from.length))).filter(Boolean); },
};
// Words typed and not sent: kept through a reload and a lost sign-in, and let go once they are sent.
export const typed = (k, v) => { const t = mine().typed; if (v === undefined) return t[k] || ''; if (v) t[k] = v; else delete t[k]; saveMine(); return v; };
/** The words in this box were sent, or given up: its copy goes. Not when another tab keeps other words under the same name: those were not sent (round 2). */
export const untype = (k, was) => { const o = mine(), there = kept().typed?.[k], f = o.from ||= {}; if (k in f) delete f[k]; if (there && was !== undefined && there !== was) { o.typed[k] = there; saveMine(); return true; } if (o.typed[k] || there || k in (last.from || {})) { delete o.typed[k]; saveMine(); } };
/** The saved text that a draft was begun from. A teammate may save another one before the draft is taken up again: then the box shows theirs, and the first Save asks (round 2: it went over theirs without a word). */
export const basis = (k, v) => { const f = mine().from ||= {}; if (v === undefined) return k in f ? f[k] : null; if (f[k] !== v) { f[k] = v; saveMine(); } return v; };
/** What is being saved just now, and the words in it: { key, t, at }. It stays when no answer comes, so that the next visit can look whether they arrived. */
export const sending = x => { const o = mine(); if (x === undefined) return o.sending || null; if (!x && !o.sending) return null; o.sending = x; saveMine(); return x; };
// My Plan (R-443): one row a pick, as the table has it (plan_picks, migration 211). A pick that is taken out keeps its row and its number, with the time in removed_at.
//   read()             the ideas, each year's goals and the one thing done every time (oldest year first), and every row of the person who is here
//   theirs(ids, month) the same list, and what these people have picked, for an admin to read. month: the one we are in, for the practice copy's made-up plans
//   save(row, change)  writes only what changed, and gives back the row as it now stands. A row that is not there yet is made: the same idea in the same month is one row,
//                      whichever device made it
// The practice copy's list is made up, and its plans stay in this tab. The real list is HIPHI's own: it is read behind the sign-in and never belongs in a file here.
const one = (a, b) => a.id === b.id || !!a.idea_id && a.idea_id === b.idea_id && a.month === b.month;
let missed = 0; const sample = () => import(missed ? `./plan-sample.js?again=${missed}` : './plan-sample.js').catch(e => { missed++; throw e; });      // a browser remembers a file it could not get, so Try again asks by another address
const practice = {
  read: async () => { const { must, goals, ideas } = (await sample()).PLAN; return { ideas, years: [{ must, goals }], rows: (store.plans[S.me.id] || []).map(r => ({ ...r })) }; },
  theirs: async (ids, month) => { const { PLAN: { must, goals, ideas }, theirs, theirDates } = await sample(); return { ideas, years: [{ must, goals }], rows: ids.flatMap((id, i) => (store.plans[id] || theirs(month, i)).filter(r => !r.removed_at).map(r => ({ ...r, advocate_id: id }))), dates: ids.flatMap((id, i) => store.plans[id] ? store.dates[id] || [] : theirDates(month, i)) }; },
  save: async (row, change) => { const l = store.plans[S.me.id] ||= [], at = new Date().toISOString(); let r = l.find(x => one(x, row)); if (!r) l.push(r = { ...row, created_at: at }); Object.assign(r, change, { updated_at: at }); saveStore(); return { ...r }; },
};
// The dates of picks (R-443, plan-dates.js), one row a date: { id, pick_id, on, from, to, place, removed_at, created_at }. A date that is removed keeps its row, with the time in removed_at.
//   read()             every date of the person who is here
//   save(row, change)  writes only what changed, and gives back the row as it now stands; a row that is not there yet is made
const practiceDates = {
  read: async () => (store.dates[S.me.id] || []).map(r => ({ ...r })),
  save: async (row, change) => { const l = store.dates[S.me.id] ||= []; let r = l.find(x => x.id === row.id); if (!r) l.push(r = { ...row, created_at: row.created_at || new Date().toISOString() }); Object.assign(r, change); saveStore(); return { ...r }; },
};
// The people a coordinator has signed up (R-443, signups.js), one row a person: the practice copy's only. A coordinator who has no list yet starts with four made-up people; the admin who tries the
// page starts with none. A person who is removed keeps their row, with the time in removed_at.
export const signups = {
  read: async today => { const me = S.me.id; if (!store.signups[me] && !S.me.is_admin) { const { people } = await sample(); store.signups[me] ||= people(today); saveStore(); } return (store.signups[me] || []).map(r => ({ ...r })); },
  save: async (row, change) => { const l = store.signups[S.me.id] ||= []; let r = l.find(x => x.id === row.id); if (!r) l.push(r = { ...row }); Object.assign(r, change); saveStore(); return { ...r }; },
};
// In the database a person writes only their own picks, and whose a pick is, its month and its idea are set once. So a row is made once, and after that only its number and
// removed_at are sent. (An upsert would send the rest again, and is refused.) An answer that does not come in 15 seconds counts as lost: the page then looks up what was saved.
const soon = q => AbortSignal.timeout ? q.abortSignal(AbortSignal.timeout(15000)) : q, got = r => { if (r.error) throw r.status === 401 ? Object.assign(r.error, { status: 401 }) : r.error; return r.data; };      // 401: the sign-in ran out
const PICK = 'id,month,idea_id,own_stage,own_title,own_builds,amount,removed_at,created_at', there = new Set(); let list = null;      // there: the picks known to be in the database. list: the ideas and the goals, read once a visit
const known = async () => {
  const me = S.me.id, from = t => S.supa.from(t); if (list?.of === me) return list;
  const [ideas, years] = await Promise.all([
    soon(from('plan_ideas').select('id,stage,sort,front,title,short,builds,how,active').order('sort')).then(got),
    soon(from('plan_years').select('year,must_title,must_line,goals').order('year')).then(got).then(l => l.map(y => ({ year: y.year, must: { title: y.must_title, line: y.must_line }, goals: y.goals }))),
  ]);
  if (!ideas.length || !years.length) throw new Error('the list came back empty');      // what the database gives somebody who may not read it any more: it is not an empty plan
  return list = { of: me, ideas, years };
};
const real = {
  read: async () => {
    const [{ ideas, years }, rows] = await Promise.all([known(), allRows(o => soon(S.supa.from('plan_picks').select(PICK, o).eq('advocate_id', S.me.id).order('id'))).then(got)]);      // by name: an admin may read everybody's
    rows.forEach(r => there.add(r.id)); return { ideas, years, rows };
  },
  theirs: async ids => {
    const theirDates = !can.planDates ? [] : allRows(o => soon(S.supa.from('plan_dates').select(DATE, o).in('advocate_id', ids).is('removed_at', null).order('id'))).then(got).then(l => l.map(fromTable)).catch(e => { console.warn('plan dates:', e?.message || e); return null; });      // null: they could not be read, and the plans can
    let [{ ideas, years }, rows, dates] = await Promise.all([known(), allRows(o => soon(S.supa.from('plan_picks').select(`${PICK},advocate_id`, o).in('advocate_id', ids).is('removed_at', null).order('id'))).then(got), theirDates]);
    if (rows.some(r => r.idea_id && !ideas.some(i => i.id === r.idea_id))) { list = null; ({ ideas, years } = await known()); }      // an idea that came to the list during this visit
    return { ideas, years, rows, dates };
  },
  save: async (row, change) => {
    const me = S.me.id, picks = () => S.supa.from('plan_picks'), answer = q => soon(q.select(PICK)).single();
    const alter = () => { const q = picks().update(change).eq('advocate_id', me); return answer(row.idea_id ? q.eq('month', row.month).eq('idea_id', row.idea_id) : q.eq('id', row.id)); };
    const make = () => answer(picks().insert({ id: row.id, advocate_id: me, month: row.month, idea_id: row.idea_id || null, own_stage: row.own_stage || null, own_title: row.own_title || null, own_builds: row.own_builds || null, amount: row.amount || '', removed_at: row.removed_at || null, ...change }));
    let r = there.has(row.id) ? await alter() : await make(); if (r.error?.code === '23505') r = await alter();      // 23505: it is there already, from another device or from a save whose answer was lost
    const s = got(r); there.add(s.id); return s;
  },
};
export const plans = DEMO ? practice : real;
// The same for dates, in the table plan_dates (migration 223 in the backend repo). It calls the day `day` and the hours `starts` and
// `ends`, a clock time or nothing. Whose a date is and its month are set once; the database checks both against the pick it is on.
const DATE = 'id,pick_id,day,starts,ends,place,removed_at,created_at,updated_at', dated = new Set(), hm = t => (t || '').slice(0, 5);      // dated: the dates known to be in the database
const fromTable = r => { const { day, starts, ends, ...x } = r; return { ...x, on: day, from: hm(starts), to: hm(ends) }; };
const toTable = c => { const o = {}; if ('on' in c) o.day = c.on; if ('from' in c) o.starts = c.from || null; if ('to' in c) o.ends = c.to || null; ['pick_id', 'place', 'removed_at'].forEach(k => { if (k in c) o[k] = c[k]; }); return o; };
const realDates = {
  read: async () => { const l = await allRows(o => soon(S.supa.from('plan_dates').select(DATE, o).eq('advocate_id', S.me.id).order('id'))).then(got); l.forEach(r => dated.add(r.id)); return l.map(fromTable); },
  save: async (row, change) => {
    const me = S.me.id, table = () => S.supa.from('plan_dates'), answer = q => soon(q.select(DATE)).single(), whole = toTable({ ...row, ...change });
    const alter = c => answer(table().update(c).eq('id', row.id).eq('advocate_id', me)), make = () => answer(table().insert({ id: row.id, advocate_id: me, month: `${row.on.slice(0, 7)}-01`, ...whole }));
    let r = dated.has(row.id) ? await alter(toTable(change)) : await make(); if (r.error?.code === '23505') r = await alter(whole);      // 23505: it is there already, from a save whose answer was lost
    const s = got(r); dated.add(s.id); return fromTable(s);
  },
};
export const dates = DEMO ? practiceDates : realDates;
