// Next Up: new bills, one at a time. Three answers: monitor it, work on it, not for us. The queue is the tracker's own (DB.triageQueue): the bills whose words match one of
// our coalitions, for an admin all of them, for somebody who runs a coalition its own. It is read once, a moment after the page is up, and again when it runs low.
import { S, DB, DEMO } from '../staff6/data.js';
import { suggestIssue } from '../staff6/suggest_issue.js';
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { spaced } from './build.js';
import { saveStore, store } from './keep.js';
import { ROW } from './build.js';
const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s);

let cap = 0, rows = null, reading = false, failed = false, last = null, cameBack = false; const done = [];
const camps = () => (S.campaigns || []).filter(c => c.owner_id === S.me?.id && (c.keywords || []).length).map(c => c.id), may = () => M.admin() || camps().length > 0;
const ours = r => (S.bills || []).some(b => b.id === r.id && b.tracked !== false), left = () => (rows || []).filter(r => !ours(r) && !(DEMO && store.sorted[r.id]) && !done.some(d => d.id === r.id));
export async function load() {
  if (reading || !may()) return; if (M.state().over) { rows = []; return count(); }                      // the session is over: what nobody sorted then is not new
  reading = true; failed = false;
  try { const seen = new Set(), got = await Promise.all(M.admin() ? [DB.triageQueue(null, true)] : camps().map(id => DB.triageQueue(id, true))); rows = got.flat().filter(r => r && !seen.has(r.id) && seen.add(r.id)); if (DEMO) { const day = store.queue[S.me.id] = store.queue[S.me.id] || dozen(rows); rows = day.map(id => rows.find(r => r.id === id)).filter(r => r && !store.sorted[r.id]); }      // a dozen, and the same dozen all day
    cap = rows.length >= 400 && M.admin() ? Number((await DB.triageCounts()).suggested) - rows.length : 0; } catch (e) { console.warn('new bills', e?.message || e); failed = true; }
  reading = false; count(); M.refresh('fetched'); heard();
}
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
export const count = () => { const l = left(); APP.sortMany = cap > 0; APP.toSort = l.length + Math.max(0, cap); APP.sortFirst = Math.min(...l.map(r => soon.get(r.id) ?? Infinity)); };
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
  // Most new bills have no guess. Then it is whoever runs the coalition whose words it matched, not whoever happens to sort it.
  const camp = (S.campaigns || []).find(c => c.id === (r.matches || [])[0]?.campaign_id), runs = !owner && camp && here(camp.owner_id) ? camp.owner_id : null, first = owner || runs || S.me.id, leadId = d.lead && here(d.lead) ? d.lead : first;
  return { d, guess, iss, owner, runs, camp, first, leadId, send: { campaignId: (r.matches || [])[0]?.campaign_id || null, issueId: iss?.id || null, issueVia: !guess ? 'staff' : iss?.id === guess ? 'suggested' : 'changed', leadId, position: d.pos == null ? null : ROW[d.pos] } };
}
const forget = id => picks.delete(String(id));
const who = id => M.nameOfId(id);
// [who, why]: both are saved with the answer, so both are named for what they are (critic, 23 Dec: unlabelled, the issue read as a summary of the bill).
const leadWords = c => [c.leadId === S.me.id ? 'You' : who(c.leadId), c.leadId === c.owner ? (c.owner === S.me.id ? ', since this is your issue' : ', who has this issue') : c.leadId === c.runs ? (c.runs === S.me.id ? `, since you run ${c.camp.name}` : `, who runs ${c.camp.name}`) : ''];
const pill = (on, attrs, words) => `<button type="button" aria-pressed="${on}" ${attrs}>${words}</button>`;
const ask = (title, pills, more) => `<div><p class="p-ask">${title}</p><div class="stand" role="group" aria-label="${title}">${pills}</div>${more || ''}</div>`;
function issueAsk(r, c) {
  const id = c.iss?.id || null, name = x => esc(x.name), g = issueList().find(i => i.id === c.guess);
  const list = c.d.others ? `<select class="p-select" data-newissue="${esc(r.id)}" data-key="others:${esc(r.id)}" aria-label="Another issue"><option value="">Choose an issue</option>${issueList().map(i => `<option value="${esc(i.id)}"${i.id === id ? ' selected' : ''}>${name(i)}</option>`).join('')}</select>` : '';
  return ask('Which issue?', `${g ? pill(id === g.id, does('newissue', r.id, g.id), name(g)) : ''}${c.iss && c.iss.id !== c.guess ? pill(true, does('newissue', r.id, c.iss.id), name(c.iss)) : ''}<button type="button" aria-expanded="${!!c.d.others}" ${does('newothers', r.id)}>Another issue</button>${pill(!id, does('newissue', r.id, ''), 'No issue')}`, list);
}
function leadAsk(r, c) {
  const first = c.first, words = c.owner ? (c.owner === S.me.id ? 'You, who have this issue' : `${esc(who(c.owner))}, who has this issue`) : c.runs && c.runs !== S.me.id ? `${esc(who(c.runs))}, who runs ${esc(c.camp.name)}` : 'You';
  return ask('Who leads it?', `${pill(c.leadId === first, does('newwho', r.id), words)}${c.leadId !== first ? pill(true, does('newwho', r.id, who(c.leadId)), c.leadId === S.me.id ? 'You' : esc(who(c.leadId))) : ''}<button type="button" aria-expanded="${!!c.d.people}" ${does('newpeople', r.id)}>Somebody else</button>`,
    c.d.people ? K.people('newwho', r.id, null, p => { const n = M.working().filter(b => M.isLead(b, p)).length; return n ? K.few(n, 'bill') : 'No bills'; }, p => M.idOf(p) === c.leadId) : '');
}
/** the three questions, in the panel where a new bill is worked on (also a bill added from search) */
function newAsk(r) {
  const c = chosen(r);
  return `<div class="p-new">${issueAsk(r, c)}${leadAsk(r, c)}${ask('Our position', [2, 1, -1, -2, 0, 'm'].map(p => pill(c.d.pos === p, does('newpos', r.id, p), `${M.POSITION[p]}${p === 'm' ? ', no testimony' : ''}`)).join(''))}</div>`;
}
// The sorting card says what Monitor it would save, and lets both be changed first.
function guessLine(r) {
  const c = chosen(r), n = c.iss ? c.iss.name : c.d.issue === null && c.guess ? 'None' : 'None yet';
  return `<div class="p-guess"><p>Issue: <b>${esc(n)}</b><br>Lead: <b>${esc(leadWords(c)[0])}</b>${esc(leadWords(c)[1])}</p><button type="button" class="p-quiet" aria-expanded="${!!c.d.change}" aria-label="Change the issue or who leads it" data-key="guess:${esc(r.id)}" ${does('newchange', r.id)}>Change</button></div>${c.d.change ? `<div class="p-new">${issueAsk(r, c)}${leadAsk(r, c)}</div>` : ''}`;
}

// ---------- the three answers ----------
const SAY = { watch: 'we monitor it', work: 'on our list', skip: 'not for us' };
async function choose(id, choice) {
  const r = rows.find(x => String(x.id) === String(id)); if (!r) return null; const n = keyOf(r);
  const send = choice === 'skip' ? null : { ...chosen(r).send, ...(choice === 'watch' ? { position: 'monitor' } : null) };
  if (!send) await DB.triageSkip(r); else await DB.triageTrackTeam(r, send);
  done.push({ id: r.id, choice }); forget(r.id); if (DEMO) { store.sorted[r.id] = choice; if (choice !== 'skip') store.added[r.id] = 1; } saveStore(); count();
  return { fresh: r.id, bill: n, sorted: true, on: `t:${r.id}`, say: `${n}, ${SAY[choice]}${send ? `. ${send.leadId === S.me.id ? 'You lead' : `${who(send.leadId)} leads`} it` : ''}`, back: async () => {
    if (choice === 'skip') await DB.triageUndo(r); else { const u = await DB.triageTrackTeamUndo(r); if (u && u.undone === false) throw Object.assign(new Error(`${n} has changed since. It stays on the list.`), { plain: true }); }
    done.splice(done.findIndex(d => d.id === r.id), 1); delete store.sorted[r.id]; delete store.added[r.id]; saveStore(); count(); } };
}

// ---------- the panel ----------
const CHOICE = [['watch', 'Monitor it', 'sea', 'no testimony'], ['work', 'Work on it', 'today'], ['skip', 'Not for us', 'p-still']];
// What a bill came up for, as the word stands in it: "fluoridation", not our search word "fluorid". A search word that only sits inside another one ("oral health" in "behavioral health") is no reason,
// and is not said (R-440). A word that is not in the words we have here is said as it is.
export const mentions = (r, k) => { const t = `${r.title || ''} ${r.description || ''}`, w = k.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), m = new RegExp(`(?<![\\p{L}ʻ’'])${w}[\\p{L}ʻ’']*`, 'iu').exec(t); return m ? (m[0].length === k.trim().length ? k.trim() : m[0].toLowerCase().replace(/[ʻ’']+$/, '')) : t.toLowerCase().includes(k.trim().toLowerCase()) ? '' : k.trim(); };
// The answers and the count stand on the foot of the leaf at a fixed size; only the words above them change.
const tally = () => { const e = M.logOf().filter(x => x.sorted && x.fresh).pop(), n = APP.toSort; return `<div class="p-tally">${n ? `<p><strong>${n}</strong> to go</p>` : ''}${e && M.canUndo(e) ? `<p class="p-said">${K.tick(24)}${esc(e.say)}</p><button type="button" class="p-put" ${does('putback', e.n)}>${line('back', 24)}<span>${APP.phone.matches && e.bill ? `Put ${esc(e.bill)} back` : 'Put it back'}</span></button>` : ''}</div>`; };
K.place('sort', () => {
  // Chosen to work on: its issue, lead and position are asked here. Nothing is saved until the button at the foot.
  const w = K.placing && left().find(x => String(x.id) === String(K.placing)); if (w) return { title: esc(name(w)), tone: 'today', after: K.fit(['t6', 't5b', 't5', 't4'], 3), sub: `<span class="p-when">Not on our list yet, <b class="num">${esc(keyOf(w))}</b></span>`, html: `<div class="p-top">${newAsk(w)}</div><div class="p-foot"><button type="button" class="btn main" ${does('sortnext', w.id)}>${left().length > 1 ? 'Next bill' : 'Done'}${line('next', 28)}</button></div>` };
  const r = left()[0]; if (!r) { const n = done.length; return { title: reading || (!rows && !failed && may()) ? 'Looking for new bills' : failed ? 'The new bills did not load' : n ? 'All sorted' : 'No new bills to sort', tone: n ? 'leaf' : 'stopped', sub: failed ? 'Close this and open it again in a minute.' : n ? `You sorted ${n}.` : reading ? '' : 'Bills that match our words show up here as they are introduced. For any other bill, search its number and add it.', after: null, html: `<div class="p-top">${tally()}</div>` }; }
  const u = K.readUrl ? K.readUrl(r) : '', why = [...new Set((r.matches || []).flatMap(m => m.terms || []).map(k => mentions(r, k)).filter(Boolean))].slice(0, 3);
  // The Legislature's own words can stop part way: then they end in dots.
  const raw = about(r), all = !raw || /[.!?…]$/.test(raw.trim()) ? raw : `${raw.trim().length > 390 ? raw.trim().replace(/\s+\S*$/, '') : raw.trim()} …`, most = APP.phone.matches ? 190 : 300, brief = cut(all, most), open = fullOf === r.id;
  return { title: `${esc(name(r))}, <span class="nb">${esc(keyOf(r))}</span>`, tone: 'none', sub: `${esc(open ? all : brief)}${brief !== all ? ` <button type="button" class="p-full" aria-expanded="${open}" ${does('sortfull', r.id)}>${open ? 'Show less' : 'Read all of it'}</button>` : ''}<br><span class="p-facts">${where(r) ? `<span>${esc(where(r))}</span>` : ''}${u ? `<a class="p-go" href="${esc(u)}" target="_blank" rel="noopener"><b>Read the bill</b>${line('next', 20)}<span class="sr">, opens in a new tab</span></a>` : ''}</span>${why.length ? `<br><span class="p-why">Came up because it mentions ${esc(M.list(why))}</span>` : ''}`,
    html: `${guessLine(r)}<div class="p-three">${CHOICE.map(([k, t, c, small], i) => `<button type="button" class="${c}${small ? ' p-monitor' : ''}" ${does('sort', r.id, k)}>${small ? `<span><b class="p-big">${t}</b><small>${small}</small></span>` : `<b class="p-big">${t}</b>`}<kbd aria-hidden="true">${i + 1}</kbd></button>`).join('')}</div>${tally()}`,
    after: el => { K.fit(['t6', 't5b', 't5', 't4'], 3)(el); if (last && last !== r.id && !APP.calm.matches) [$('#leaf-title'), $('.leaf-sub', el)].forEach((x, i) => x && x.animate([{ opacity: 0, transform: `translateX(${cameBack ? -48 : 48}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * 40, easing: APP.EASE, fill: 'backwards' })); last = r.id; cameBack = false; } };
});
const redo = (id, f) => { f(pick(id)); APP.redraw(); }, more = () => { if (left().length < 5 && rows && rows.length >= 400) load(); };
document.addEventListener('change', ev => { const x = ev.target.dataset?.newissue; if (x && ev.target.value) redo(x, d => { d.issue = ev.target.value; d.others = false; }); });
Object.assign(APP.verbs, {
  sort: async (id, choice) => { const r = left()[0]; if (!r) return; if (choice === 'work') { K.placing = String(r.id); APP.redraw(); return $('#leaf-title').focus({ preventScroll: true }); } await K.stay(() => choose(id, choice)); more(); },
  sortnext: async id => { if (!await K.stay(() => choose(id, 'work'))) return; K.placing = null; more(); if (!left().length) return APP.close(); APP.redraw(); $('#leaf-title').focus({ preventScroll: true }); },
  newchange: id => redo(id, d => { d.change = !d.change; }), newothers: id => redo(id, d => { d.others = !d.others; }), newpeople: id => redo(id, d => { d.people = !d.people; }),
  newissue: (id, i) => redo(id, d => { d.issue = i || null; d.others = false; }),
  newwho: (id, p) => redo(id, d => { d.lead = p ? M.idOf(p) : undefined; d.people = false; }),
  newpos: (id, p) => redo(id, d => { const v = p === 'm' ? 'm' : +p; d.pos = d.pos === v ? null : v; }),
  sortfull: id => { fullOf = String(fullOf) === String(id) ? null : (left()[0] || {}).id; APP.redraw(); const b = $('.p-full'); if (b) b.focus({ preventScroll: true }); },
  putback: async n => { cameBack = true; K.placing = null; await APP.undo(n); $('#leaf-title')?.focus({ preventScroll: true }); },
});
// places.js draws these for a bill added from search. They go on KIT, not exports: places.js must run before this file (it makes K.place).
Object.assign(K, { newAsk, chosen, forgetNew: forget, issueList });
