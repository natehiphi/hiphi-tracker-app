// Next Up 2: what it saves besides act.js (R-451). A value that several people may change is read again before it is changed, and an Undo puts back only what is still as we left it.
// In the practice copy nothing is asked and nothing is sent: the values live in this tab (store.two, keep.js), starting from `first`.
import * as M from './m.js';
import { S, DB, DEMO } from '../staff6/data.js';
import { store, saveStore } from './keep.js';
import { ask, forgetAll } from './fetched.js';
import { each } from './act.js';
const copy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
// The database gives the parts of a value back in an order of its own: two are the same when their parts are.
const flat = v => Array.isArray(v) ? v.map(flat) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, flat(v[k])])) : v ?? null;
export const alike = (a, b) => JSON.stringify(flat(a)) === JSON.stringify(flat(b));
const stop = message => { throw Object.assign(new Error(message), { plain: true }); }, two = () => store.two ||= {};
const fine = r => { if (r.error) throw r.error; return r.data; };

/** save({ on, say, bill, first, read, write, here, change }) -> the entry for APP.change, or null when nothing would change.
 *    on      what is changed, a name of its own: 'app:readiness'        say     what the line at the foot says
 *    first   the value the practice copy begins with                   change  old => new; it gets a copy, and may change that and give nothing back
 *    read()  the value as the database has it now                      write(v)  saves it        here(v)  puts it on the page */
export async function save({ on, say, bill, first, read, write, here, change }) {
  const get = async () => copy(DEMO ? on in two() ? two()[on] : first : await read());
  const put = async v => { if (!DEMO) await write(copy(v)); else { if (v === undefined) delete two()[on]; else two()[on] = copy(v); saveStore(); } here?.(copy(v)); };
  const old = await get(), work = copy(old), now = change(work) ?? work; if (alike(old, now)) return null;
  await put(now);
  return { on, say, bill, back: async () => { if (!alike(await get(), now)) stop('Somebody has changed this since. Nothing was taken back.'); await put(old); } };
}

/** the session the issues are made ready for, in the middle of a session too: the one after the day they are due (S.issuePrep, 6 November 2026: the session of 2027) */
export const prepYear = () => { const d = String(S.issuePrep?.due || ''); return /^\d{4}-\d\d/.test(d) ? +d.slice(0, 4) + (+d.slice(5, 7) > 4 ? 1 : 0) : +SESSION_YEAR + 1; };

// ---------- a person's own settings (advocates.prefs) ----------
const ownOn = key => `own:${S.me?.id}:${key}`;
/** own('palette'): this person's own setting, or undefined */
export const own = key => copy(DEMO && ownOn(key) in two() ? two()[ownOn(key)] : S.me?.prefs?.[key]);
/** setOwn('palette', old => 'sea', 'Colours changed') */
export const setOwn = (key, change, say) => {
  let all = {}; const mine = q => q.eq('id', S.me.id).select('id,prefs');      // the settings are one value: only this part of it is ours to change
  return save({ on: ownOn(key), say, first: S.me?.prefs?.[key], change,
    read: async () => { all = fine(await S.supa.from('advocates').select('prefs').eq('id', S.me.id).single()).prefs || {}; return all[key]; },
    write: async v => { const prefs = { ...all, [key]: v }; if (v === undefined) delete prefs[key]; if (!fine(await mine(S.supa.from('advocates').update({ prefs })))?.length) stop('That was not saved. Try again.'); all = prefs; },
    here: v => { const prefs = { ...(S.me.prefs || {}), [key]: v }; if (v === undefined) delete prefs[key]; S.me.prefs = prefs; } });
};

// ---------- the tracker's settings (app_settings), which admins change ----------
const HELD = { slack: 'slackCfg', calendar: 'calCfg', email: 'emailCfg', sync: 'syncCfg' }, got = new Map();      // the four that are loaded with the page
/** app('readiness'): the setting; null while it is being read, undefined when it could not be or is not there */
export const app = key => {
  if (DEMO) return copy(two()[`app:${key}`] ?? S[HELD[key]] ?? undefined); if (got.has(key)) return copy(got.get(key)); if (HELD[key]) return copy(S[HELD[key]] ?? undefined);
  return copy(ask(`app:${key}`, async () => fine(await S.supa.from('app_settings').select('value').eq('key', key).maybeSingle())?.value));
};
/** setApp('readiness', old => ({ ...old, days: true }), 'Session days are set') */
export const setApp = (key, change, say) => save({ on: `app:${key}`, say, first: S[HELD[key]] ?? undefined, change,
  read: async () => fine(await S.supa.from('app_settings').select('value').eq('key', key).maybeSingle())?.value,
  write: async v => { fine(await S.supa.from('app_settings').upsert({ key, value: v ?? {}, updated_at: new Date().toISOString() })); },
  here: v => { got.set(key, v); if (HELD[key]) S[HELD[key]] = v; } });

// ---------- saved lists ----------
const all = () => own('lists2') || [], next = l => String(l.reduce((n, x) => Math.max(n, +x.id || 0), 0) + 1);
/** lists('bills') -> [{ id, of, name, q }], in the order they were saved */
export const lists = id => all().filter(x => x.of === id);
/** the same name again takes the place of the one before */
export const saveList = (id, name, q) => setOwn('lists2', (l = []) => { const was = l.find(x => x.of === id && x.name === name); return was ? l.map(x => x === was ? { ...x, q } : x) : [...l, { id: next(l), of: id, name, q }]; }, `“${name}” is saved`);
/** another name for a saved list. Two of one kind never have the same: the chips could not be told apart */
export const renameList = (listId, name) => { name = String(name || '').trim().slice(0, 40); const x = all().find(l => String(l.id) === String(listId)); if (!x || !name) stop('Give the list a name.');
  if (all().some(l => l !== x && l.of === x.of && String(l.id) !== String(listId) && l.name.toLowerCase() === name.toLowerCase())) stop(`You have a list called “${name}” already.`);
  return setOwn('lists2', (l = []) => l.map(y => String(y.id) === String(listId) ? { ...y, name } : y), `The list is called “${name}” now`); };
export const dropList = listId => setOwn('lists2', (l = []) => l.filter(x => String(x.id) !== String(listId)), `“${all().find(x => String(x.id) === String(listId))?.name || 'The list'}” is gone from your lists`);

// ---------- read and not read ----------
// The tracker keeps it in two places: what is addressed to somebody (inbox_reads, by its key), and up to when a bill's messages were read (bill_message_reads). They are always changed together.
let builtFor = null;
// An admin's answer to words somebody suggested: the real tracker writes to them (migration 204, decide_public_change), and the practice copy did not, so a reason for sending something back seemed lost (round 2).
const answers = () => (S.publicChanges || []).filter(c => /^(approved|sent_back)$/.test(c.status) && c.kind === 'bill' && c.proposed_by === S.me?.id && c.decided_by && c.decided_by !== S.me.id).map(c => { const b = S.bills.find(x => x.id === c.target_id), n = String(b?.bill_number || '').replace(/^([A-Z]+)0*(\d)/, '$1 $2'), who = M.nameOfId(c.decided_by), yes = c.status === 'approved';
  return b && { key: `n:${c.id}:${c.status}`, kind: 'testimony', direct: true, priority: b.priority, bill_id: b.id, bill_number: b.bill_number, title: `${yes ? 'Approved' : 'Sent back'}: ${n}`, body: yes ? `${who} said yes to your change` : `${who} sent back your change: ${c.note || 'no reason was given'}`, at: c.decided_at, tab: 'details', unread: true }; }).filter(Boolean);
/** inbox() -> everything addressed to this person, newest first: S.inbox. The practice copy's is made for whoever the page is opened as, with what was read there before a reload */
export const inbox = () => {
  if (DEMO && S.buildDemoInbox && builtFor !== S.me?.id) { builtFor = S.me?.id; const l = two().inbox || {}; S.inbox = [...answers(), ...S.buildDemoInbox()].sort((a, b) => String(b.at).localeCompare(String(a.at))); S.inbox.forEach(i => { if (i.key in l) i.unread = !l[i.key]; }); }
  return S.inbox || [];
};
// A teammate's message that is not among them (older than the inbox goes back, or the inbox was not read yet) is known from the bill's own messages.
const said = k => { const id = String(k).slice(2), b = /^m:/.test(k) && Object.keys(S.messages || {}).find(x => (S.messages[x] || []).some(m => String(m.id) === id)), m = b && S.messages[b].find(m => String(m.id) === id); return m ? { key: k, kind: 'message', bill_id: m.bill_id || b, at: m.created_at, unread: null } : null; };
const rowsOf = keys => { const l = inbox().filter(i => keys.includes(i.key)), has = new Set(l.map(i => i.key)); return l.concat(keys.filter(k => !has.has(k)).map(said).filter(Boolean)); }, billsOf = l => [...new Set(l.filter(i => i.kind === 'message' && i.bill_id).map(i => i.bill_id))];
const until = async (billId, at) => { if (!DEMO) fine(await S.supa.from('bill_message_reads').upsert({ advocate_id: S.me.id, bill_id: billId, seen_at: at })); else (store.read[`chat-${billId}`] ||= {})[S.me.id] = at; S.chatSeen[billId] = at; };
const flag = async (keys, read) => { const on = [], off = []; rowsOf(keys).forEach(i => (i.unread === null || i.unread === read ? on : off).push(i.key)); if (on.length) { const was = (S.inbox || []).map(i => [i, i.unread]); try { await (read ? DB.inboxMark(on) : DB.inboxUnmark(on)); } catch (x) { was.forEach(([i, u]) => { i.unread = u; }); throw x; } } if (DEMO) { const l = two().inbox ||= {}; on.forEach(k => { l[k] = read; }); } return on; };
const turn = async (keys, read, say) => {
  const l = rowsOf(keys), bills = billsOf(l), was = bills.map(b => [b, DEMO && store.read[`chat-${b}`]?.[S.me.id] || S.chatSeen?.[b]]);
  // Not read again: the bill is read up to just before the first of these.
  const at = b => read ? new Date(M.DEMO ? Math.max(...(S.messages[b] || []).map(m => Date.parse(m.created_at)), 0) : Date.now()).toISOString() : new Date(Math.min(...l.filter(i => i.bill_id === b).map(i => Date.parse(i.at || i.created_at || i.occurred_at) || Date.now())) - 1).toISOString();
  const done = await flag(keys, read); for (const b of bills) await until(b, at(b)); if (DEMO) saveStore();
  return !done.length && !bills.length ? null : { on: 'read', say, back: async () => { await flag(done, !read); for (const [b, t] of was) await until(b, t || new Date(0).toISOString()); if (DEMO) saveStore(); } };
};
/** seen(['m:12']) and unseen([...]): the keys of S.inbox */
export const seen = keys => turn(keys, true, keys.length === 1 ? 'Marked as read' : `${keys.length} marked as read`);
export const unseen = keys => turn(keys, false, keys.length === 1 ? 'Marked as not read' : `${keys.length} marked as not read`);

// ---------- bills and coalitions (bill_campaigns), one or many (v6: DB.addToCampaign, DB.toggleCampaign) ----------
const campRow = (id, c) => ({ bill_id: id, campaign_id: c }), campHere = (id, c, on) => { const l = (S.billCampaigns ||= {})[id] ||= []; S.billCampaigns[id] = on ? [...new Set([...l, c])] : l.filter(x => x !== c); };
async function putCamps(ids, c, on) {
  const t = () => S.supa.from('bill_campaigns'), add = async l => fine(await t().upsert(l.map(id => campRow(id, c)), { onConflict: 'bill_id,campaign_id', ignoreDuplicates: true }));
  if (!ids.length) return; if (!DEMO) { if (on) await add(ids); else await each(ids, async id => fine(await t().delete().eq('bill_id', id).eq('campaign_id', c)), id => add([id])); }      // one after the other: when a later one is refused, the first ones go back in
  ids.forEach(id => campHere(id, c, on)); if (DEMO) saveStore();      // the page changes only once it is saved
}
/** setCoalition([bill ids], campaign id, true, 'Three bills are in Keiki now'): only the ones that change are written, and Undo puts back only those. null: nothing would change */
export async function setCoalition(ids, c, on, say) {
  const l = ids.filter(id => (S.billCampaigns?.[id] || []).includes(c) !== on); if (!l.length) return null;
  await putCamps(l, c, on); return { on: `camp:${c}:${l.join()}`, say, back: () => putCamps(l, c, !on) };
}

// ---------- new bills: what was answered lately, by whoever answered (bill_triage, 021: anybody on the team may read it) ----------
/** sortedLately(20) -> [{ id, choice: 'track' | 'skip', by, at, raw }], newest first. raw: the bill's number and title */
export async function sortedLately(most = 20) {
  if (DEMO) return Object.entries(store.sorted).map(([id, x]) => ({ id: isNaN(id) ? id : +id, choice: x === 'skip' ? 'skip' : 'track', by: store.sortedBy[id] || null, at: null, raw: null })).reverse().slice(0, most);
  const l = fine(await S.supa.from('bill_triage').select('bill_id,decision,decided_by,decided_at').order('decided_at', { ascending: false }).limit(most)) || [], ids = l.map(x => x.bill_id);
  const b = ids.length ? fine(await S.supa.from('bills').select('id,bill_number,title,nickname,tracked').in('id', ids)) || [] : [];
  return l.map(x => ({ id: x.bill_id, choice: x.decision === 'skip' ? 'skip' : 'track', by: x.decided_by, at: x.decided_at, raw: b.find(y => y.id === x.bill_id) || null })).filter(x => x.raw);
}

// ---------- messages from before the last 90 days, for Find ----------
/** the newest 50 with the longest of these words in them; one that was taken back is not among them */
export const olderMessages = async q => { if (DEMO) return []; const w = String(q).split(/[^\p{L}\p{N}-]+/u).sort((a, b) => b.length - a.length)[0]; return !w || w.length < 3 ? [] : fine(await S.supa.from('bill_messages').select('id,bill_id,advocate_id,body,created_at').is('deleted_at', null).ilike('body', `%${w}%`).order('created_at', { ascending: false }).limit(50)) || []; };

// ---------- what the team knows about a legislator ----------
// The six parts of v6's profile. The real tracker has no table for them yet (v6 shows them in its practice copy only; the draft is docs/requests/R-451/sql/legislator_known.sql), so ready.known is on in the practice copy alone.
export const KNOWN = [['how', 'How to work with them', 'How they like to be approached'], ['knows', 'Who on our team knows them', 'You, or who, and from where'], ['cares', 'What they care about', 'The issues they champion, and why'], ['history', 'History with HIPHI', 'What we asked before, and what they did for our bills'], ['office', 'Their office', 'An aide’s name and work phone or email. Never a personal one'], ['watch', 'What to watch out for', 'What they have said or done in public life']];
const knownRows = id => (two().known ||= {})[id] || [], putKnown = (id, l) => { if (!DEMO) stop('This waits for a change to the database.'); (two().known ||= {})[id] = l; saveStore(); };
/** known(legislator id) -> [{ id, part, text, by, at, edited }], newest first */
export const known = id => knownRows(id).slice().sort((a, b) => b.at - a.at);
export const mayKnown = x => x.by === M.meId() || M.admin();
/** One line written, changed or taken off. Each person changes only their own, an admin any; Undo puts back that one line and leaves what others wrote since. */
export function setKnown(id, line, v) {
  const l = knownRows(id), was = line ? l.find(x => x.id === line) : null, text = String(v?.text || '').trim(), name = M.legislator(id)?.name || 'them'; if (line && !was) stop('Somebody has taken this off since.'); if (was && !mayKnown(was)) stop('Only whoever wrote it can change it.');
  if (v && !text) stop('Write what you know first.'); if (text.length > 600) stop(`This is ${text.length} letters long. 600 is the most.`);
  const x = v ? { ...(was || { id: `k${Date.now().toString(36)}${l.length}`, by: M.meId(), at: M.now() }), part: v.part, text, ...(was ? { edited: M.now() } : {}) } : null, key = (x || was).id; putKnown(id, [...l.filter(y => y.id !== key), ...(x ? [x] : [])]);
  return { on: `known:${key}`, say: !v ? `Taken off what we know about ${name}` : was ? `Changed: what we know about ${name}` : `Added to what we know about ${name}`, back: () => putKnown(id, [...knownRows(id).filter(y => y.id !== key), ...(was ? [was] : [])]) };
}

/** What waits for a change to the database: on in the practice copy only. Each builder adds the name of theirs: D.ready.followups */
export const ready = new Proxy({}, { get: (o, k) => k in o ? o[k] : DEMO });

/** my own talks of the last ten minutes with exactly these words, asked of the tracker itself: whether one arrived although its answer was lost (app.js, gotIn). Rows, newest first */
export async function talksSaying(text) { const { data, error } = await S.supa.from('legislator_notes').select('id,body,advocate_id,created_at').eq('advocate_id', S.me.id).gt('created_at', new Date(Date.now() - 6e5).toISOString()).order('created_at', { ascending: false }); if (error) throw error; return (data || []).filter(r => String(r.body || '').trim() === text); }
/** whether my own words of a moment ago are in a bill's history ('wrote', its number), among a supporter's notes, or a follow-up (app.js, arrived). What is found is read again for the page too */
export async function wroteIt(kind, id, text, from) {
  const me = S.me.id, since = new Date(from).toISOString();
  if (kind === 'wrote') { const b = M.bill(id); if (!b) return false; const title = text.split('\n')[0].trim().slice(0, 200), l = fine(await S.supa.from('activity_log').select('id,title,occurred_at,created_at').eq('bill_id', b.id).eq('advocate_id', me).eq('title', title).order('id', { ascending: false }).limit(5)) || []; forgetAll(`log:${b.id}`); return l.some(r => !r.created_at || r.created_at >= since || Date.parse(r.created_at) >= from); }
  if (kind === 'supporters-note') return ((await DB.personNotes(id)) || []).some(n => n.advocate_id === me && String(n.body || '').trim() === text && Date.parse(n.created_at) >= from);
  const l = fine(await S.supa.from('people_followups').select('id,person_id,what,created_at').eq('created_by', me).eq('what', text).order('created_at', { ascending: false }).limit(5)) || []; return l.some(f => Date.parse(f.created_at) >= from);
}
