// Next Up 2: new bills, one at a time. Three answers: monitor it, work on it, not for us. The queue is the tracker's own (DB.triageQueue): the bills whose words match one of
// our coalitions. It is read once, a moment after the page is up, and again when it runs low.
// Everyone sorts the new bills of their own issues (Nate, 26 Dec 2026), by the same rule the card names a lead with (chosen): the lead of the issue we guess it is on (issues.owner_id); with none,
// whoever leads a coalition whose words matched it (campaigns.owner_id). What has no lead is for whoever approves testimony (the data's handle for Kris, so no name stands here), and for admins only if nobody does. Nobody else is asked to sort other people's, admins included: they find a bill by its number.
// A bill with no issue lead that matches two coalitions is on both leads' lists. The first answer stands: it leaves the other list, which says who did what, and nothing is written over it.
import { S, DB, DEMO } from '../staff6/data.js';
import { suggestIssue } from '../staff6/suggest_issue.js';
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { spaced } from './build.js';
import { mine, saveMine, saveStore, store } from './keep.js';
import { ROW } from './build.js';
import * as D from './data2.js';
import * as FETCH from './fetched.js';
import * as U from './ui.js';
import * as L from './links.js';
import { LIST } from './list.js';
const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s);

let full = false, readAt = 0, checked = 0, rows = null, reading = false, failed = false, last = null, cameBack = false; const done = [];
const camp = id => (S.campaigns || []).find(c => c.id === id), matched = c => (c.keywords || []).length > 0, leadOf = c => c && here(c.owner_id) ? c.owner_id : null;
const myCamps = () => (S.campaigns || []).filter(c => matched(c) && c.owner_id === S.me?.id);
const catches = () => { const on = (S.advocates || []).filter(a => a.is_active !== false), yes = on.filter(a => a.can_approve); return (yes.length ? yes : on.filter(a => a.is_admin)).some(a => a.id === S.me?.id); };
const orphans = () => catches() ? (S.campaigns || []).filter(c => matched(c) && !leadOf(c)) : [], may = () => myCamps().length > 0 || orphans().length > 0;
// whose lists a new bill is on. Empty: nobody leads it, so it is for whoever catches those.
const leads = r => { const g = guessed(r), iss = issueList().find(i => i.id === g), own = iss && here(iss.owner_id) ? iss.owner_id : null; return own ? [own] : (r.matches || []).map(m => leadOf(camp(m.campaign_id))).filter(Boolean); };
const onMine = r => { const l = leads(r); return l.length ? l.includes(S.me.id) : catches(); };
// An issue's lead may run no coalition, and the tracker's queue is cut by coalition. So they read every coalition's (each up to 400, not 400 between them) and keep their own here.
const ledIssue = () => issueList().some(i => i.owner_id === S.me?.id), reads = () => ledIssue() ? (S.campaigns || []).filter(matched) : [...myCamps(), ...orphans()];
const ours = r => (S.bills || []).some(b => b.id === r.id && b.tracked !== false), waits = r => !ours(r) && !(DEMO && store.sorted[r.id]) && !gone.has(String(r.id)) && !done.some(d => d.id === r.id), left = () => (rows || []).filter(waits);
// The order of the panel: from the bill that was pressed in the list, and what was put off stands last. Both are for this sitting only.
let front = null; const later = [], same = id => r => String(r.id) === String(id);
/** every new bill that is known here: this person's, and everyone's once they have been asked for (the page New to sort) */
const pool = () => [...(rows || []), ...every().filter(r => !(rows || []).some(same(r.id)))], every = () => [FETCHED.every, FETCHED.rest].filter(Boolean).flat(), FETCHED = {};
const queue = () => { const l = left().filter(r => !later.includes(String(r.id))), z = later.map(id => pool().find(same(id))).filter(r => r && waits(r)), f = front && pool().filter(waits).find(same(front)), i = l.indexOf(f); return !f ? [...l, ...z] : i < 0 ? [f, ...l, ...z.filter(r => r !== f)] : [...l.slice(i), ...l.slice(0, i), ...z]; };
export async function load() {
  if (reading || !(may() || ledIssue())) return; if (M.state().over) { rows = []; return count(); }                      // the session is over: what nobody sorted then is not new
  reading = true; failed = false; readAt = Date.now();
  // Three coalitions at a time: somebody who leads an issue reads every list, and each full one is about a second of the tracker's work (221).
  try { const got = [], lists = reads(), seen = new Set(); for (let i = 0; i < lists.length; i += 3) got.push(...await Promise.all(lists.slice(i, i + 3).map(c => DB.triageQueue(c.id, true))));
    full = got.some(l => l.length >= 400); rows = got.flat().filter(r => r && !seen.has(r.id) && seen.add(r.id) && onMine(r));
    rows.forEach(r => { if (!(DEMO && store.sorted[r.id])) takenBack(r.id); });      // the tracker's queue has it again: whoever answered took their answer back
    if (DEMO) { const day = store.queue[S.me.id] = store.queue[S.me.id] || dozen(rows); rows = day.map(id => rows.find(r => r.id === id)).filter(r => r && !store.sorted[r.id]); }      // a dozen, and the same dozen all day
    await since(); } catch (e) { console.warn('new bills', e?.message || e); failed = true; }
  reading = false; count(); M.refresh('fetched'); heard();
}
// ---------- what a teammate answered first ----------
const news = [], gone = new Set();      // news: { id, say, read }, shown in the panel; gone: off this list, because somebody else answered
const takenBack = id => { gone.delete(String(id)); const i = news.findIndex(n => n.id === id); if (i >= 0) news.splice(i, 1); };
// A line is said once. Read, it goes with the next answer or when the panel closes (never from under the eye), and the ones waiting get its room.
const forgetRead = () => { for (let i = news.length; i--;) if (news[i].read) news.splice(i, 1); };
// Closed with the questions answered and nothing saved: that is said, with the way back to them (round 2).
let working = null; const unsaved = () => { const r = working && queue().find(same(working)), d = r && pick(r.id); working = null; if (r && ['issue', 'lead', 'pos'].some(k => d[k] != null)) APP.tell(`${keyOf(r)} is not sorted yet`, { go: ['Back to it', 'sorton', String(r.id)] }); };
new MutationObserver(() => { if ($('#leaf').hidden) { front = null; if (working) unsaved(); } if ($('#leaf').hidden && news.some(n => n.read)) { forgetRead(); M.refresh('fetched'); } }).observe($('#leaf'), { attributes: true, attributeFilter: ['hidden'] });
// Who of us, not me, has answered for these bills: [{ id, by, choice, leads }]. The tracker keeps it in bill_triage (021), which anybody on the team may read. An answer that could not be read is an error: nothing is saved blind.
async function settled(ids) {
  if (!ids.length) return [];
  if (DEMO) return ids.filter(id => store.sortedBy[id] && store.sortedBy[id] !== S.me.id).map(id => ({ id, by: store.sortedBy[id], choice: store.sorted[id], leads: store.sorted[id] === 'skip' ? [] : S.assignments?.[id] || [] }));
  const read = async (table, cols, l) => { const out = []; for (let i = 0; i < l.length; i += 100) { const { data, error } = await S.supa.from(table).select(cols).in('bill_id', l.slice(i, i + 100)); if (error) throw error; out.push(...(data || [])); } return out; };
  const by = (await read('bill_triage', 'bill_id,decision,decided_by', ids)).filter(x => x.decided_by !== S.me.id), on = by.filter(x => x.decision !== 'skip').map(x => x.bill_id), who = on.length ? await read('bill_assignments', 'bill_id,advocate_id,is_lead', on) : [];
  return by.map(x => ({ id: x.bill_id, by: x.decided_by, choice: x.decision === 'skip' ? 'skip' : 'work', leads: who.filter(a => a.bill_id === x.bill_id && a.is_lead !== false).map(a => a.advocate_id) }));
}
const sentence = (x, number) => { const l = (x.leads || []).map(id => id === S.me.id ? 'You' : who(id)); return `${x.by ? who(x.by) : 'Somebody'} sorted ${number}: ${SAY[x.choice] || SAY.work}.${l.length ? ` ${M.list(l)} ${l.length > 1 || l[0] === 'You' ? 'lead' : 'leads'} it.` : ''}`; };
function tell(x, number) {
  if (gone.has(String(x.id))) return null; gone.add(String(x.id));
  const say = sentence(x, number); news.push({ id: x.id, say, read: false }); return say;
}
// What was on this list the last time and is not now, because somebody else answered it: said once. Kept on this device until it has been read.
async function since() {
  const was = mine().newSeen || {}, now = new Set(rows.map(r => String(r.id)));
  try { (await settled(Object.keys(was).filter(id => !now.has(id)))).forEach(x => tell(x, was[x.id])); } catch (e) { console.warn('who sorted', e?.message || e); return; }
  mine().newSeen = Object.fromEntries([...rows.map(r => [r.id, keyOf(r)]), ...news.filter(n => !n.read).map(n => [n.id, was[n.id]]).filter(x => x[1])]); saveMine();
}
// While the panel is open, a teammate may be sorting the same bills: asked again, at most every twenty seconds.
function look() {
  const off = (rows || []).filter(r => gone.has(String(r.id))), l = [...left(), ...off]; if (!l.length || Date.now() - checked < 2e4) return; checked = Date.now();
  // An answer can be taken back: then the bill is on this list again.
  settled(l.map(r => r.id)).then(got => { const back = off.filter(r => !got.some(x => x.id === r.id)); back.forEach(r => takenBack(r.id)); if (got.map(x => tell(x, keyOf(l.find(r => r.id === x.id)))).some(Boolean) || back.length) { count(); APP.redraw(); } }).catch(e => console.warn('who sorted', e?.message || e));
}
function newsLines() {
  const l = news.slice(0, 3); return l.length ? `<div class="p-news">${l.map(n => `<p data-news="${esc(n.id)}">${esc(n.say)}</p>`).join('')}</div>` : '';
}
// A line counts as read only once it is in sight: nothing lying over it (the answers stand fixed on a short phone, and covered three lines that were then never said again). Looked at when the panel has slid in.
const readNews = el => setTimeout(() => { const seen = mine().newSeen; let any = false;
  el.querySelectorAll('[data-news]').forEach(p => { const b = p.getBoundingClientRect(); if (!p.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2))) return; const n = news.find(x => String(x.id) === p.dataset.news); if (!n || n.read) return; n.read = true; any = true; if (seen) delete seen[n.id]; });
  if (any) { saveMine(); count(); } }, 500);
// The nearest hearing among the bills in the queue. The tracker loads hearings only for the bills we track, so these are asked for by themselves; without an answer the line stands without a date.
const soon = new Map();
async function heard() {
  const ids = left().map(r => r.id); soon.clear(); if (!ids.length) return;
  const take = l => l.forEach(h => { const t = M.toT(h.scheduled_at); if (h.status !== 'cancelled' && t > M.now() && !(soon.get(h.bill_id) <= t)) soon.set(h.bill_id, t); });
  if (DEMO) take((S.hearings || []).filter(h => ids.includes(h.bill_id)));
  else try { for (let i = 0; i < ids.length; i += 100) { const { data, error } = await S.supa.from('hearings').select('bill_id,scheduled_at,status').in('bill_id', ids.slice(i, i + 100)).gt('scheduled_at', new Date().toISOString()).order('scheduled_at').limit(1000); if (error) throw error; take(data || []); } } catch (e) { console.warn('hearings of new bills', e?.message || e); }
  if (soon.size) { count(); M.refresh('fetched'); }
}
// The practice day's dozen, spread over the queue: up to four of them are bills whose issue we can guess, every third one, so that both kinds are seen.
const dozen = l => { const known = l.filter(guessed).slice(0, 4), rest = l.filter(r => !known.includes(r)), even = rest.filter((r, i) => i % Math.ceil(rest.length / Math.max(1, 12 - known.length)) === 0), out = []; while (known.length || even.length) { if (known.length) out.push(known.shift()); out.push(...even.splice(0, 2)); } return out.map(r => r.id); };
export const count = () => { const l = left(); APP.sortMany = full; APP.sortNews = news.find(n => !n.read)?.say || ''; APP.toSort = l.length; APP.sortFirst = Math.min(...l.map(r => soon.get(r.id) ?? Infinity)); };
// Whole sentences where they fit; anything left out is one press away.
const cut = (t, n) => { if (t.length <= n + 20) return t; const i = t.slice(0, n).lastIndexOf('. '); return i > n * .4 ? t.slice(0, i + 1) : t.slice(0, n).replace(/[\s,;.]*\S*$/, '') + ' …'; };
let fullOf = null;
const keyOf = r => spaced(r.bill_number), name = r => M.titled(r), about = r => r.description && r.description !== r.title ? r.description : '', where = r => r.introduced_at ? `Introduced ${M.date(M.toT(r.introduced_at))}` : '';
const guessed = r => { try { return suggestIssue(r, { issues: S.issues, billIssues: S.billIssues, lookalikeId: r.lookalike?.id || r.lookalike || null })?.issue?.id ?? null; } catch { return null; } };

// ---------- which issue, who leads it, what we say: chosen before anything is saved ----------
// Kept by the bill's id until it is saved. issue undefined: our guess; null: none. lead undefined: whoever has the issue.
const picks = new Map(), pick = id => picks.get(String(id)) || picks.set(String(id), {}).get(String(id));
const issueList = () => (S.issues || []).filter(i => !i.archived_at).sort((a, b) => a.name.localeCompare(b.name));
const here = id => (S.advocates || []).find(a => a.id === id && a.is_active !== false);      // somebody who is no longer active is nobody
/** what a save of this new bill would send, as the screen shows it now */
function chosen(r) {
  const d = pick(r.id), guess = issueList().some(i => i.id === guessed(r)) ? guessed(r) : null, iss = issueList().find(i => i.id === (d.issue === undefined ? guess : d.issue)) || null;
  const owner = iss && here(iss.owner_id) ? iss.owner_id : null;
  // Most new bills have no guess. Then it is whoever runs the coalition whose words it matched, not whoever happens to sort it. With two, the one this person runs: it is their list they are sorting.
  const hit = (r.matches || []).map(m => camp(m.campaign_id)).filter(Boolean), c0 = hit.find(c => c.owner_id === S.me.id) || hit.find(leadOf) || hit[0], runs = !owner ? leadOf(c0) : null, first = owner || runs || S.me.id, leadId = d.lead && here(d.lead) ? d.lead : first;
  return { d, guess, iss, owner, runs, camp: c0, first, leadId, send: { campaignId: c0?.id || (r.matches || [])[0]?.campaign_id || null, issueId: iss?.id || null, issueVia: !guess ? 'staff' : iss?.id === guess ? 'suggested' : 'changed', leadId, position: d.pos == null ? null : ROW[d.pos] } };
}
const forget = id => picks.delete(String(id));
const who = id => M.nameOfId(id);
// [who, why]: both are saved with the answer, so both are named for what they are (critic, 23 Dec: unlabelled, the issue read as a summary of the bill).
// A coalition's short name alone reads as nothing to somebody new (R-440). "General HIPHI" is the general list, not a coalition.
const coalition = c => (n => /coalition$|^general\b/i.test(n) ? n : `the ${n} coalition`)(L.campName(c));
const leadWords = c => [c.leadId === S.me.id ? 'You' : who(c.leadId), c.leadId === c.owner ? (c.owner === S.me.id ? ', since this is your issue' : ', who has this issue') : c.leadId === c.runs ? (c.runs === S.me.id ? `, since you run ${coalition(c.camp)}` : `, who runs ${coalition(c.camp)}`) : ''];
const pill = (on, attrs, words) => `<button type="button" aria-pressed="${on}" ${attrs}>${words}</button>`;
const ask = (title, pills, more) => `<div><p class="p-ask">${title}</p><div class="stand" role="group" aria-label="${title}">${pills}</div>${more || ''}</div>`;
function issueAsk(r, c) {
  const id = c.iss?.id || null, name = x => esc(x.name), g = issueList().find(i => i.id === c.guess);
  const list = c.d.others ? `<input class="p-select" type="search" autocomplete="off" list="sort-issues" data-newissue="${esc(r.id)}" data-key="others:${esc(r.id)}" aria-label="Another issue" placeholder="Type a word of its name"><datalist id="sort-issues">${issueList().map(i => `<option value="${name(i)}"></option>`).join('')}</datalist>` : '';
  return ask('Which issue?', `${g ? pill(id === g.id, does('newissue', r.id, g.id), name(g)) : ''}${c.iss && c.iss.id !== c.guess ? pill(true, does('newissue', r.id, c.iss.id), name(c.iss)) : ''}<button type="button" aria-expanded="${!!c.d.others}" ${does('newothers', r.id)}>Another issue</button>${pill(!id, does('newissue', r.id, ''), 'No issue')}`, list);
}
function leadAsk(r, c) {
  const first = c.first, words = c.owner ? (c.owner === S.me.id ? 'You, who have this issue' : `${esc(who(c.owner))}, who has this issue`) : c.runs && c.runs !== S.me.id ? `${esc(who(c.runs))}, who runs ${esc(coalition(c.camp))}` : 'You';
  return ask('Who leads it?', `${pill(c.leadId === first, does('newwho', r.id), words)}${first !== S.me.id && c.leadId !== S.me.id ? pill(false, does('newwho', r.id, M.me()), 'You') : ''}${c.leadId !== first ? pill(true, does('newwho', r.id, who(c.leadId)), c.leadId === S.me.id ? 'You' : esc(who(c.leadId))) : ''}<button type="button" aria-expanded="${!!c.d.people}" ${does('newpeople', r.id)}>Somebody else</button>`,
    c.d.people ? K.people('newwho', r.id, null, K.ledSay, p => M.idOf(p) === c.leadId) : '');
}
/** the three questions, in the panel where a new bill is worked on (also a bill added from search) */
function newAsk(r) {
  const c = chosen(r);
  return `<div class="p-new">${issueAsk(r, c)}${leadAsk(r, c)}${ask('Our position', [2, 1, -1, -2, 0, 'm'].map(p => pill(c.d.pos === p, does('newpos', r.id, p), `${M.POSITION[p]}${p === 'm' ? ', no testimony' : ''}`)).join(''))}</div>`;
}
// The sorting card says what Monitor it would save, and lets both be changed first.
function guessLine(r) {
  const c = chosen(r), n = c.iss ? c.iss.name : c.d.issue === null && c.guess ? 'None' : 'None yet';
  return `<div class="p-guess"><p>${c.iss && c.d.issue === undefined ? 'Likely issue' : 'Issue'}: <b>${esc(n)}</b><br>Lead: <b>${esc(leadWords(c)[0])}</b>${esc(leadWords(c)[1])}</p><button type="button" class="p-quiet" aria-expanded="${!!c.d.change}" aria-label="Change the issue or who leads it" data-key="guess:${esc(r.id)}" ${does('newchange', r.id)}>Change</button></div>${c.d.change ? `<div class="p-new">${issueAsk(r, c)}${leadAsk(r, c)}</div>` : ''}`;
}

// ---------- the three answers ----------
const SAY = { watch: 'we monitor it', work: 'on our list', skip: 'not for us' };
async function choose(id, choice) {
  const r = pool().find(same(id)); if (!r) return null; const n = keyOf(r), after = queue().filter(x => x !== r)[0]; forgetRead();
  // Somebody else with this bill on their list may have answered while it was on screen: theirs stands, and their choice of lead is not written over.
  const [other] = await settled([r.id]); if (other) { forget(r.id); const say = tell(other, n); count(); if (say) APP.say(say); APP.redraw(); return null; }
  const send = choice === 'skip' ? null : { ...chosen(r).send, ...(choice === 'watch' ? { position: 'monitor' } : null) };
  const under = send && issueList().find(i => i.id === send.issueId)?.name;      // the issue may be our guess: it is said, so that a wrong one is seen while Undo is there
  if (!send) await DB.triageSkip(r); else await DB.triageTrackTeam(r, send);
  done.push({ id: r.id, choice }); front = after ? after.id : null; FETCH.forgetAll('new:lately'); forget(r.id); if (DEMO) { store.sorted[r.id] = choice; store.sortedBy[r.id] = S.me.id; if (choice !== 'skip') store.added[r.id] = 1; } saveStore(); count();
  return { fresh: r.id, bill: n, sorted: true, on: `t:${r.id}`, say: `${n}, ${SAY[choice]}${send && under ? `, under ${under}` : ''}${send ? `. ${send.leadId === S.me.id ? 'You lead' : `${who(send.leadId)} leads`} it` : ''}`, back: async () => {
    if (choice === 'skip') await DB.triageUndo(r); else { const u = await DB.triageTrackTeamUndo(r); if (u && u.undone === false) throw Object.assign(new Error(`${n} has changed since. It stays on the list.`), { plain: true }); }
    done.splice(done.findIndex(d => d.id === r.id), 1); delete store.sorted[r.id]; delete store.sortedBy[r.id]; delete store.added[r.id]; if (APP.leafOpen) front = r.id; FETCH.forgetAll('new:lately'); saveStore(); count(); } };
}

// ---------- the panel ----------
const CHOICE = [['watch', 'Monitor it', 'sea', 'no testimony'], ['work', 'Work on it', 'today'], ['skip', 'Not for us', 'p-still']];
// What a bill came up for, as the word stands in it: "fluoridation", not our search word "fluorid". A search word that only sits inside another one ("oral health" in "behavioral health") is no reason,
// and is not said (R-440). A word that is not in the words we have here is said as it is.
export const mentions = (r, k) => { const t = `${r.title || ''} ${r.description || ''}`, w = k.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), m = new RegExp(`(?<![\\p{L}ʻ’'])${w}[\\p{L}ʻ’']*`, 'iu').exec(t); return m ? (m[0].length === k.trim().length ? k.trim() : m[0].toLowerCase().replace(/[ʻ’']+$/, '')) : t.toLowerCase().includes(k.trim().toLowerCase()) ? '' : k.trim(); };
// The answers and the count stand on the foot of the leaf at a fixed size; only the words above them change.
// A full list was cut at its newest 400, and this person's own may lie past them: then a count of theirs is what was found, not all there is (R-440).
const OLDER = 'older ones may follow';
const tally = put => { const e = M.logOf().filter(x => x.sorted && x.fresh).pop(), n = APP.toSort; return `<div class="p-tally">${n ? `<p><strong>${n}</strong> to go${full ? `, ${OLDER}` : ''}</p>` : ''}${put ? `<button type="button" class="p-quiet p-later" ${does('sortlater', put.id)}>Decide later</button>` : ''}${e && M.canUndo(e) && (APP.phone.matches || $('#undo').hidden) ? `${APP.phone.matches ? `<p class="p-said">${K.tick(24)}${esc(e.say)}</p>` : ''}<button type="button" class="p-put" ${does('putback', e.n)}>${line('back', 24)}<span>${e.bill ? `Put ${esc(e.bill)} back` : 'Put it back'}</span></button>` : ''}</div>`; };
K.place('sort', () => {
  look();
  // Chosen to work on: its issue, lead and position are asked here. Nothing is saved until the button at the foot.
  working = null; const w = K.placing && queue().find(same(K.placing)); if (w) return { title: esc(name(w)), tone: 'today', after: K.fit(['t6', 't5b', 't5', 't4'], 3), sub: `<span class="p-when">Not on our list yet, <b class="num">${esc(keyOf(w))}</b></span>`, html: `<div class="p-top">${newAsk(w)}</div><div class="p-foot"><button type="button" class="btn main" ${does('sortnext', w.id)}>${queue().length > 1 ? 'Save, next bill' : 'Save'}${line('next', 28)}</button></div>`, ...(working = w.id, {}) };
  const r = queue()[0]; if (!r) { const n = done.length; return { title: reading || (!rows && !failed && (may() || ledIssue())) ? 'Looking for new bills' : failed ? 'The new bills did not load' : full ? 'Nothing to sort in the newest 400' : n ? 'All sorted' : 'No new bills to sort', tone: n ? 'leaf' : 'stopped', sub: failed ? 'Close this and open it again in a minute.' : full && !reading ? `${n ? `You sorted ${n}. ` : ''}Only the newest 400 bills for each coalition were looked at, so ${OLDER}. For any other bill, search its number and add it.` : n ? `You sorted ${n}.` : reading ? '' : may() ? 'New bills that match your words show up here as they are introduced. For any other bill, search its number and add it.' : 'Each new bill is sorted by whoever leads its issue. For any other bill, search its number and add it.', after: readNews, html: `<div class="p-top">${newsLines()}${tally()}</div>` }; }
  const u = K.readUrl ? K.readUrl(r) : '', why = [...new Set((r.matches || []).flatMap(m => m.terms || []).map(k => mentions(r, k)).filter(Boolean))].slice(0, 3);
  // The Legislature's own words can stop part way: then they end in dots.
  const raw = about(r), all = !raw || /[.!?…]$/.test(raw.trim()) ? raw : `${raw.trim().length > 390 ? raw.trim().replace(/\s+\S*$/, '') : raw.trim()} …`, most = APP.phone.matches ? 190 : 300, brief = cut(all, most), open = fullOf === r.id;
  return { news: newsLines(), title: `${esc(name(r))}, <span class="nb">${esc(keyOf(r))}</span>`, tone: 'none', sub: `${esc(open ? all : brief)}${brief !== all ? ` <button type="button" class="p-full" aria-expanded="${open}" ${does('sortfull', r.id)}>${open ? 'Show less' : 'Read all of it'}</button>` : ''}<br><span class="p-facts">${where(r) ? `<span>${esc(where(r))}</span>` : ''}${u ? `<a class="p-go" href="${esc(u)}" target="_blank" rel="noopener"><b>Read the bill</b>${line('next', 20)}<span class="sr">, opens in a new tab</span></a>` : ''}</span>${why.length ? `<br><span class="p-why">Came up because it mentions ${esc(M.list(why))}</span>` : ''}`,
    html: `${guessLine(r)}<div class="p-three">${CHOICE.map(([k, t, c, small], i) => `<button type="button" class="${c}${small ? ' p-monitor' : ''}" ${does('sort', r.id, k)}>${small ? `<span><b class="p-big">${t}</b><small>${small}</small></span>` : `<b class="p-big">${t}</b>`}<kbd aria-hidden="true">${i + 1}</kbd></button>`).join('')}</div>${tally(queue().length > 1 && r)}`,
    after: el => { K.fit(['t6', 't5b', 't5', 't4'], 3)(el); readNews(el); if (last && last !== r.id && !APP.calm.matches) [$('#leaf-title'), $('.leaf-sub', el)].forEach((x, i) => x && x.animate([{ opacity: 0, transform: `translateX(${cameBack ? -48 : 48}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * 40, easing: APP.EASE, fill: 'backwards' })); last = r.id; cameBack = false; } };
});
const redo = (id, f) => { f(pick(id)); APP.redraw(); };
// A full list is read again when few are left, so that older bills come up as room is made: at most once a minute, and at once when none are left. It used to be read after every answer (R-440).
const more = () => { const n = left().length; if (full && n < 5 && (!n || Date.now() - readAt >= 6e4)) load(); };
// The issue is typed, or chosen from what the typing leaves (round 2: about ninety in a plain list). Another issue never takes the lead away from you while you look at the next question.
const stayMine = (id, d) => { const r = queue().find(same(id)) || (S.bills || []).find(x => String(x.id) === String(id)); if (r && d.lead === undefined && chosen(r).leadId === S.me.id) d.lead = S.me.id; };
const byName = ev => { const x = ev.target.dataset?.newissue, t = M.plain(ev.target.value || ''), l = x && t ? issueList() : [], i = l.find(y => M.plain(y.name) === t) || ev.type === 'change' && (h => h.length === 1 && h[0])(l.filter(y => M.plain(y.name).includes(t))); if (i) redo(x, d => { stayMine(x, d); d.issue = i.id; d.others = false; }); };
document.addEventListener('input', byName); document.addEventListener('change', byName);
Object.assign(APP.verbs, {
  // The bill that was pressed, not whatever is first by now: a teammate's answer can take one away under the hand.
  sort: async (id, choice) => { const r = queue().find(same(id)); if (!r) return APP.redraw(); if (choice === 'work') { K.placing = String(r.id); APP.redraw(); return $('#leaf-title').focus({ preventScroll: true }); } await K.stay(() => choose(id, choice)); more(); },
  sortnext: async id => { if (!await K.stay(() => choose(id, 'work'))) { if (gone.has(String(id))) { K.placing = null; APP.redraw(); } return; } K.placing = null; more(); if (!queue().length) return APP.close(); APP.redraw(); $('#leaf-title').focus({ preventScroll: true }); },
  // Nothing is saved: the bill goes behind the others, and comes up again after them. The list has it under its own name until then.
  sortlater: id => { const r = queue().find(same(id)), i = later.indexOf(String(id)), next = queue().find(x => x !== r); if (!r || !next) return; if (i >= 0) later.splice(i, 1); later.push(String(id)); front = next.id; APP.redraw(); APP.tell(`${keyOf(r)} comes up again after the others`); $('#leaf-title')?.focus({ preventScroll: true }); },
  sorton: id => { front = id; K.placing = String(id); APP.leaf('sort'); },
  sortat: id => { front = id; K.placing = null; APP.leaf('sort'); },
  newchange: id => redo(id, d => { d.change = !d.change; }), newothers: id => { redo(id, d => { d.others = !d.others; }); $('#leaf [data-newissue]')?.focus(); }, newpeople: id => redo(id, d => { d.people = !d.people; }),
  newissue: (id, i) => redo(id, d => { stayMine(id, d); d.issue = i || null; d.others = false; }),
  newwho: (id, p) => redo(id, d => { d.lead = p ? M.idOf(p) : undefined; d.people = false; }),
  newpos: (id, p) => redo(id, d => { const v = p === 'm' ? 'm' : +p; d.pos = d.pos === v ? null : v; }),
  sortfull: id => { fullOf = String(fullOf) === String(id) ? null : (queue()[0] || {}).id; APP.redraw(); const b = $('.p-full'); if (b) b.focus({ preventScroll: true }); },
  putback: async n => { cameBack = true; K.placing = null; await APP.undo(n); $('#leaf-title')?.focus({ preventScroll: true }); },
});
// places.js draws these for a bill added from search. They go on KIT, not exports: places.js must run before this file (it makes K.place).
// Adding a bill from search: if a teammate put it on the list meanwhile, theirs stands. What counts is whether it is on the list now: a bill taken off again keeps its old answer (DB.untrack only
// un-tracks it), and "not for us" does not stop it either, since whoever searched for the bill means to add it. When it does stop, it is said on screen and the bill is read again, to show as it stands.
// -> the words for that, or '' when it is not on the list. Not known which: an error, so the press says it did not go through and nothing is saved blind. Once it is on the list, nothing that fails after saves over it.
const onList = async id => { if (DEMO) return ours({ id }); const { data, error } = await S.supa.from('bills').select('tracked').eq('id', id).maybeSingle(); if (error) throw error; return !!data?.tracked; };
const taken = async f => {
  if (!await onList(f.id)) return '';
  let say = `${keyOf(f)} is on our list already.`;
  try { const [x] = await settled([f.id]); if (x && x.choice !== 'skip') say = sentence(x, keyOf(f)); } catch (e) { console.warn('who sorted', e?.message || e); }
  if (!DEMO) await APP.again?.(); return say;
};
Object.assign(K, { newAsk, chosen, forgetNew: forget, issueList, taken });

// ---------- the page: New to sort, on the same list as Bills (R-451) ----------
// Yours are the ones this person is asked about. Everyone's are read only when somebody asks for them: every coalition's queue is up to 400 bills, three at a time (221). An answer is saved the same
// way from either; if somebody answered meanwhile, theirs stands.
const NEW = 'bills/new', wide = async () => { const l = (S.campaigns || []).filter(matched), got = []; for (let i = 0; i < l.length; i += 3) got.push(...await Promise.all(l.slice(i, i + 3).map(c => DB.triageQueue(c.id, true)))); FETCHED.full = got.some(x => x.length >= 400); const seen = new Set(); return FETCHED.every = got.flat().filter(r => r && !seen.has(r.id) && seen.add(r.id)); };
// Not read, and nothing on its way: said as it is, in both views, with a way to try again (round 1: "on their way" stood there for good).
const unread = q => !reading && !M.state().over && (q.who === 'me' ? failed : !FETCHED.every && FETCH.ask('new:every', wide) === undefined);
APP.verbs.newagain = () => { FETCH.forgetAll('new:'); load(); APP.draw(); };
const readFor = q => { if (M.state().over) return; if (q.who === 'all') FETCH.ask('new:every', wide); if (/rest/.test(q.also || '')) FETCH.ask('new:rest', async () => { const l = await DB.triageQueue(null, false); return FETCHED.rest = l.filter(r => !(r.matches || []).length); }); };
const lately = () => (FETCH.ask('new:lately', () => D.sortedLately(20)) || []).map(x => ({ ...x, raw: x.raw || pool().find(same(x.id)) || (S.bills || []).find(same(x.id)) || (S.snapshot?.index || []).find(same(x.id)) })).filter(x => x.raw);
const items = () => { const mineToo = new Set(left().map(r => String(r.id)));
  return [...pool().filter(waits).map(r => ({ key: `n:${r.id}`, r, fresh: true, later: later.includes(String(r.id)), mine: mineToo.has(String(r.id)), loose: !(r.matches || []).length })), ...lately().map(x => ({ key: `d:${x.id}`, r: x.raw, x, mine: x.by === S.me.id }))]; };
const reasons = r => [...new Set((r.matches || []).flatMap(m => m.terms || []).map(k => mentions(r, k)).filter(Boolean))].slice(0, 3), likely = LIST.per(() => new Map()), issueFor = r => { const m = likely(); if (!m.has(r.id)) m.set(r.id, issueList().find(i => i.id === guessed(r)) || null); return m.get(r.id); };
const by = x => x.by === S.me.id ? 'you' : who(x.by) || 'somebody', DONE = { skip: 'Not for us', track: 'On our list' }, whenDone = x => x.at ? `, ${M.date(M.toT(x.at))}` : '';
const listOf = r => { const l = leads(r).map(id => id === S.me.id ? 'You' : who(id)).filter(Boolean); return l.length ? M.list([...new Set(l)]) : 'Nobody'; };
const whyCell = i => i.x ? `${DONE[i.x.choice]}, by ${esc(by(i.x))}${esc(whenDone(i.x))}` : soon.get(i.r.id) ? `Hearing <b>${esc(M.date(soon.get(i.r.id)))}</b>` : i.loose ? 'None of our words' : reasons(i.r).length ? `Mentions ${esc(M.list(reasons(i.r)))}` : '';
const code = r => { const m = /^(\D+)(\d+)/.exec(r.bill_number); return m ? [m[1].trim(), +m[2]] : r.bill_number; }, campsWith = () => (S.campaigns || []).filter(c => matched(c) && !c.archived_at);
LIST.define(NEW, {
  noun: ['new bill', 'new bills'], rows: items, key: i => i.key, called: i => `${name(i.r)}, ${keyOf(i.r)}`, whose: { me: i => i.mine }, start: 'me', counts: i => i.fresh, silent: w => w === 'all' && !FETCHED.every, order: 'why',
  title: q => { const n = LIST.rows(NEW, q).filter(i => i.fresh).length, all = q.who !== 'me'; return unread(q) && !n ? 'The new bills did not load' : unread(q) ? `Your ${n} new ${n === 1 ? 'bill' : 'bills'} to sort. The team’s did not load` : n ? `${all ? 'Everyone’s ' : ''}${n} new ${n === 1 ? 'bill' : 'bills'} to sort` : reading || all && !FETCHED.every && !M.state().over ? 'Looking for new bills' : all ? 'No new bills to sort' : 'No new bills for you to sort'; },
  cols: [
    { key: 'bill', name: 'Bill', phone: 1, cell: i => `<b>${esc(name(i.r))}</b>, <span class="nb">${esc(keyOf(i.r))}</span>`, sort: i => code(i.r) },
    { key: 'why', name: 'Why it came up', width: 290, phone: 2, cell: whyCell, sort: i => i.x ? [1, 0] : [0, soon.get(i.r.id) ?? 9e9] },
    { key: 'issue', name: 'Likely issue', width: 320, cell: i => i.x ? '' : esc(issueFor(i.r)?.name || 'None yet'), sort: i => i.x ? null : issueFor(i.r)?.name || null },
    { key: 'list', name: 'On whose list', width: 150, extra: true, cell: i => i.x ? '' : esc(listOf(i.r)), sort: i => i.x ? null : listOf(i.r) },
    { key: 'in', name: 'Introduced', width: 130, extra: true, cell: i => i.r.introduced_at ? esc(M.date(M.toT(i.r.introduced_at))) : '', sort: i => i.r.introduced_at ? -Date.parse(i.r.introduced_at) : null },
  ],
  groups: q => q.words ? [] : [{ key: 'new', name: 'To sort', test: i => i.fresh && !i.later }, { key: 'later', name: 'Put off until later', test: i => i.fresh }, { key: 'done', name: 'Sorted lately', test: () => true }],
  filters: [
    { key: 'words', name: 'Words', words: true, test: (i, v) => { const t = M.slug(`${i.r.title || ''} ${i.r.description || ''} ${i.r.bill_number} ${keyOf(i.r)}`); return M.slug(v).split('-').filter(Boolean).every(w => t.startsWith(w) || t.includes(`-${w}`)); } },
    { key: 'coalition', name: 'Coalition', many: true, options: () => campsWith().map(c => [L.campSlug(c), L.campName(c)]), test: (i, v) => (i.r.matches || []).some(m => { const c = camp(m.campaign_id); return c && (c.slug === v || c.id === v); }) },
    { key: 'issue', name: 'Likely issue', many: true, options: () => [...issueList().map(x => [x.slug || M.slug(x.name), x.name]), ['none', 'None yet']], test: (i, v) => { const x = i.fresh && issueFor(i.r); return v === 'none' ? i.fresh && !x : !!x && (x.slug || M.slug(x.name)) === v; } },
    { key: 'list', name: 'On whose list', none: 'Anyone', many: true, options: () => [...M.people().map(p => [M.personOf(p)?.initials || p, p === M.me() ? 'You' : p]), ['nobody', 'Nobody']], test: (i, v) => { const l = i.fresh ? leads(i.r) : []; return i.fresh && (v === 'nobody' ? !l.length : l.some(id => M.personOf(who(id))?.initials === v)); } },
    { key: 'chamber', name: 'Began in', rare: true, options: () => [['H', 'House'], ['S', 'Senate']], test: (i, v) => i.r.bill_number.startsWith(v) },
    { key: 'also', name: 'Also show', add: true, many: true, options: () => [['rest', 'Bills with none of our words']], test: i => i.fresh && i.loose },
  ],
  open: i => i.x ? ['leaf', 'sorted', String(i.x.id)] : ['sortat', String(i.r.id)],
  above: q => q.who === 'me' && left().length ? `<button type="button" class="btn main small" ${does('leaf', 'sort')}>${left().length > 1 ? 'Sort them one at a time' : 'Sort it'}</button>` : '',
  none: q => Object.keys(q).some(k => !/^(who|sort|group|cols|open)$/.test(k)) ? ['No new bill is like that.', 'Take the filters off', ['li-clear']] : unread(q) ? ['They could not be read just now.', 'Try again', ['newagain']] : reading || q.who !== 'me' && !FETCHED.every && !M.state().over ? ['The new bills are on their way.'] : [`${may() || ledIssue() ? 'New bills that match your words show up here as they are introduced.' : 'Each new bill is sorted by whoever leads its issue.'} For any other bill, search its number and add it.`, q.who === 'me' ? 'See everyone’s new bills' : 'See all our bills', q.who === 'me' ? ['li-who', 'all'] : ['go', 'bills']],
  foot: q => unread(q) && LIST.rows(NEW, q).length ? `<button type="button" class="li-rest" ${does('newagain')}>Try again<i class="fi-chev"></i></button>` : (q.who === 'me' ? full : FETCHED.full) ? `<p class="u-note">Only the newest 400 bills for each coalition were looked at, so ${OLDER}.</p>` : '',
  sheet: [['Bill', i => keyOf(i.r)], ['Title', i => i.r.title || ''], ['Stands', i => i.x ? DONE[i.x.choice] : 'To sort'], ['Mentions', i => i.x ? '' : reasons(i.r).join(', ')], ['Likely issue', i => i.x ? '' : issueFor(i.r)?.name || ''], ['On whose list', i => i.x ? '' : listOf(i.r)], ['Introduced', i => (i.r.introduced_at || '').slice(0, 10)]],
});
// An answer, looked at again: what was said, by whom, and the way back. A bill on our list can be put back by whoever put it there, or an admin, as long as nothing was done with it since (the database says which).
const mayBack = x => x.choice === 'skip' || x.by === S.me.id || M.admin();
U.panel('sorted', id => { const x = lately().find(same(id)); if (!x) return { title: 'It is among the new bills again', sub: 'Whoever sorts it next sees it there.', html: '' };
  return { title: esc(name(x.raw)), sub: `${keyOf(x.raw)}, ${DONE[x.choice].replace(/^./, c => c.toLowerCase())}. ${by(x).replace(/^./, c => c.toUpperCase())} sorted it${whenDone(x).replace(/^, /, ' on ')}.`, html: '',
    foot: `${mayBack(x) ? `<button type="button" class="btn main" ${does('sortback', String(id))}>Put it back among the new ones${line('back', 24)}</button>` : ''}${x.choice === 'skip' ? '' : `<button type="button" class="btn second" ${does('to', L.write({ v: 'bill', a: keyOf(x.raw) }))}>Open the bill</button>`}` }; });
APP.verbs.sortback = async id => {
  const x = lately().find(same(id)); if (!x) return; const r = x.raw, n = keyOf(r), was = store.sorted[r.id], one = l => (l || []).length < 2, camps = S.billCampaigns?.[r.id] || [], lead = S.assignments?.[r.id] || [], iss = (S.billIssues || []).filter(i => i.bill_id === r.id), row = (S.bills || []).find(same(r.id));
  const again = { campaignId: camps[0] || null, issueId: iss[0]?.issue_id || null, issueVia: iss[0]?.added_via || 'staff', leadId: lead[0] || null, position: row?.position || null };
  const e = await APP.change(async () => {
    if (x.choice === 'skip') await DB.triageUndo({ id: r.id }); else { const u = await DB.triageTrackTeamUndo({ id: r.id }); if (u && u.undone === false) throw Object.assign(new Error(`${n} has changed since. It stays on our list. Its own page can take it off.`), { plain: true }); }
    const i = done.findIndex(d => d.id === r.id); if (i >= 0) done.splice(i, 1); takenBack(r.id); delete store.sorted[r.id]; const whoDid = store.sortedBy[r.id]; delete store.sortedBy[r.id]; delete store.added[r.id]; saveStore(); FETCH.forgetAll('new:'); count();
    return { on: `t:${r.id}`, say: `${n} is among the new bills again`, back: x.choice !== 'skip' && !(one(camps) && one(lead) && one(iss)) ? null : async () => {
      if (x.choice === 'skip') await DB.triageSkip(r); else await DB.triageTrackTeam(r, again); if (DEMO) { store.sorted[r.id] = was; store.sortedBy[r.id] = whoDid; if (x.choice !== 'skip') store.added[r.id] = 1; } saveStore(); FETCH.forgetAll('new:'); count(); } };
  }, { stay: true });
  if (e) { APP.close(true); if (!DEMO) load(); }
};
APP.saves('sortback');
APP.page(NEW, { of: 'bills', top: 'New to sort', name: () => 'New to sort', n: () => APP.toSort || 0, draw: el => { LIST.draw(el, NEW); readFor(LIST.q(NEW)); look(); }, scroller: () => LIST.scroller(NEW) });
