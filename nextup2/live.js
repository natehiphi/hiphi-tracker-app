// Next Up 2: reading the tracker, whole and then once a minute. staff6's own look (DB.pollChanges) brings letters and to-dos; this adds the other things a teammate changes while
// the page is open: who leads what, messages, what a chair was asked. Everything else (hearings, stages) comes with a whole load, after a longer time or when the window comes back.
import { S, DB, DEMO, ASK_COLS, allRows } from '../staff6/data.js';
import { can } from './can.js';
import { read as whoIsAway } from './awaydb.js';
let last = Date.now(), whole = Date.now(), at = new Date().toISOString(), going = false, came = false;      // came: who is away was read, too late to be drawn with the rest
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const looked = () => last;
// staff6's loader turns a part it could not read into an empty list, and names it (S.loadFailed). Here an empty list would be a wrong answer: "nobody has asked", "there is no letter".
// So a part that failed keeps what was read before. MUST: without these the page cannot say what to do, so the first time it does not open without them.
const KEEP = { 'to-dos': ['todos'], 'testimony drafts': ['drafts'], committees: ['committees'], legislators: ['legislators', 'committeeMembers', 'counterparts', 'stances'], 'session deadlines': [], 'chat messages': ['messages', 'chatSeen'], follows: ['followersBy', 'follows'], 'what changed lately': ['sinceEvents', 'recentEvents'], 'the session calendar': ['sessionCal'], 'committee slots': ['slots'], issues: ['issues', 'billIssues'], 'who is going': ['attend'] };
// The committees' meeting days are among them: the last day to ask is counted from them, and without them it came out days too late (round 1).
const MUST = ['to-dos', 'testimony drafts', 'committees', 'committee slots', 'legislators', 'session deadlines', 'asks'];
// sinceVisit: staff6's loader also asks for what the Capitol did since your last visit, for its own Today. Nothing here shows it, and left at 0 it asks for the whole log since 1970, which the database
// gives up on after 8 seconds: every page waited for that, and then said that a part of the tracker could not be read. So it asks from now on, which is answered at once.
/** load(): everything, read again. -> the names of the parts that could not be read (they stand as they were). Throws when there is nothing to stand on. */
export async function load() {
  const first = !S.bills?.length, was = Object.fromEntries(Object.values(KEEP).flat().map(k => [k, S[k]])), asks = S.chairAsks; if (!DEMO) S.sinceVisit = Date.now(); await DB.loadAll(); if (DEMO) { await DB.chairAsks(); return []; } if (!S.me) return [];
  const bad = (S.loadFailed || []).filter(k => k in KEEP); if (!first) bad.forEach(k => KEEP[k].forEach(x => { if (was[x] !== undefined) S[x] = was[x]; }));
  // Who is going, never read yet: an empty list would read as "nobody is going" (R-440).
  if (!bad.includes('who is going')) S.attendRead = true; S.attendUnread = !S.attendRead;
  // The same for the messages: never read yet is not "nobody has written" (round 1).
  if (!bad.includes('chat messages')) S.talkRead = true; S.talkUnread = !S.talkRead;
  // "It did not go in" is a line on the bill, and staff6 reads only the newest few. Every one of this year's and last year's is read here (on New Year's Day a note of the day before was forgotten), or a bill would ask again after a week. Not read: then nothing old is asked.
  const reading = S.supa.from('activity_log').select('bill_id,title,occurred_at').eq('source', 'team').eq('type', 'testimony').like('title', 'Testimony not filed for%').gte('occurred_at', `${new Date().getFullYear() - 1}-01-01T10:00:00Z`).limit(1000).then(r => r, error => ({ error }));
  // Who is away (R-440). Not read: what was read before stands, and never read yet, everybody's work stays their own and the page says that a part is missing.
  const away = can.away ? whoIsAway().then(() => '', e => { console.warn('who is away:', e?.message || e); return 'bad'; }) : '';
  try { await DB.chairAsks(); } catch (e) { console.warn('chair asks:', e?.message || e); if (asks) S.chairAsks = asks; bad.push('asks'); }
  const slow = pause(6000), no = await Promise.race([reading, slow.then(() => ({ error: 'slow' }))]); const miss = await Promise.race([away, slow.then(() => 'slow')]); if (miss) bad.push('who is away'); if (miss === 'slow') away.then(x => { came = !x; });
  if (!no.error) S.noFiled = no.data || []; S.noFiledUnread = !S.noFiled;
  if (first && bad.some(k => MUST.includes(k))) throw new Error('could not read: ' + bad.join(', ')); return bad;
}
/** again(): everything at once, whoever is typing: after an answer was lost, what is on the page must be what was saved */
export async function again() { for (let i = 0; going && i < 50; i++) await new Promise(r => setTimeout(r, 200)); going = true; try { const from = new Date(Date.now() - 5e3).toISOString(), bad = await load(); whole = last = Date.now(); at = from; return bad; } finally { going = false; } }
// A whole load takes a while, and somebody may save something meanwhile. What was saved is newer than what was read, so it is read once more before anything is drawn. Four seconds at most: the next look brings it too.
const pause = ms => new Promise(r => setTimeout(r, ms));
const newer = async busy => { for (let i = 0; i < 40 && busy(); i++) await pause(100); await Promise.race([DB.pollChanges().catch(e => console.warn('newer:', e?.message || e)), pause(4000)]); };
/** look(draw, busy, back): reads what is new; draw() when anything is. busy() true: somebody is typing or saving, so a whole load waits. It answers 'ok', or 'stale' when it could not read. */
export async function look(draw, busy, back) {
  if (DEMO || !S.session || going || document.visibilityState !== 'visible') return ''; going = true;
  try {
    const age = Date.now() - whole; if ((age > 15 * 6e4 || (back && age > 5 * 6e4)) && !busy()) { const from = new Date(Date.now() - 5e3).toISOString(), bad = await load(); await newer(busy); draw(); if (bad.length) return 'stale'; whole = last = Date.now(); at = from; return 'ok'; }
    const since = at, next = new Date(Date.now() - 5e3).toISOString(); let changed = await DB.pollChanges();
    const [away, lead, say, gone, asks] = await Promise.all([can.away ? whoIsAway().then(news => ({ news }), error => ({ error })) : {}, allRows(o => S.supa.from('bill_assignments').select('bill_id,advocate_id,is_lead', o).order('bill_id').order('advocate_id')), S.supa.from('bill_messages').select('*').gt('created_at', since).order('created_at'), S.supa.from('bill_messages').select('id,bill_id').gt('deleted_at', new Date(Date.parse(since) - 3e5).toISOString()), S.supa.from('legislator_notes').select(ASK_COLS).not('answer', 'is', null).or(`created_at.gt.${since},edited_at.gt.${since}`)]);
    if (away.news || came) changed = true; came = false;
    if (!lead.error) { const m = {}; (lead.data || []).forEach(r => (m[r.bill_id] = m[r.bill_id] || []).push(r.advocate_id)); const key = o => Object.keys(o).filter(k => o[k].length).sort().map(k => [k, [...o[k]].sort()]); if (!same(key(m), key(S.assignments || {}))) { S.assignments = m; changed = true; } }
    if (!say.error) for (const r of say.data || []) { const l = S.messages[r.bill_id] = S.messages[r.bill_id] || []; if (!r.deleted_at && !l.some(x => x.id === r.id)) { l.push(r); changed = true; } }
    // a message taken back (Undo of "No testimony this time" is one) goes here too. Its time is the other person's own clock, so five minutes further back are read
    if (!gone.error) for (const r of gone.data || []) { const l = S.messages[r.bill_id] || [], i = l.findIndex(x => x.id === r.id); if (i >= 0) { l.splice(i, 1); changed = true; } }
    // a corrected answer, or the day a chair named, comes as the same row again: every copy the page holds is put right
    if (!asks.error) for (const r of asks.data || []) { const l = [...(S.chairAsks || []), ...Object.values(S.legNotes || {}).flat()].filter(x => x.id === r.id), old = l.filter(x => !same(ASK_COLS.split(',').map(k => x[k] ?? null), ASK_COLS.split(',').map(k => r[k] ?? null))); if (!l.length) (S.chairAsks = S.chairAsks || []).push(r); old.forEach(x => Object.assign(x, r)); if (!l.length || old.length) changed = true; }
    if (changed) draw(); else draw('clock'); const bad = lead.error || say.error || gone.error || asks.error || away.error; if (bad) throw bad;           // the next look starts from the same moment, so nothing in between is missed
    at = next; last = Date.now(); return 'ok';
  } catch (e) { console.warn('look:', e?.message || e); return 'stale'; } finally { going = false; }
}
