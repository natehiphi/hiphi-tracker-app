// Next Up 2: a talk with a legislator, written down in one panel that every page opens (R-451, FINDINGS 17). It asks who it was with first and fills nobody in by itself; then what they said, what it was
// about (a bill, an issue, or neither), the day, and who of us was there. After a talk about a bill it asks one thing more: where they stand on it, since a note alone never says so.
//   APP.leaf('talk', 'leg:206')   from somebody's own page   'bill:HB 1523'  'issue:<slug>'  'leg:206|bill:HB 1523'   'note:<id>' changes one   '' nothing known yet
// One meeting with several legislators is several rows in the tracker (one for each, with the same conversation_id) and one talk here. What is sent is what v6 sends.
import { S, DB, DEMO } from '../staff6/data.js';
import * as M from './m.js';
import * as A from './act.js';
import * as F from './fetched.js';
import * as U from './ui.js';
import { ymd, dayT, toT } from './time.js';
import { saveStore } from './keep.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';

const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], uniq = a => [...new Set(a)];
const stop = message => { throw Object.assign(new Error(message), { plain: true }); }, copy = x => x == null ? x : JSON.parse(JSON.stringify(x)), up = s => s.charAt(0).toUpperCase() + s.slice(1);
const nameOf = id => M.legislator(id)?.name || 'Somebody not listed any more', namesOf = l => M.list(l.map(nameOf)), dayWords = t => M.dayOf(t) >= -1 ? M.day(t) : M.date(t);

// ---------- the talks there are ----------
const gone = new Set();      // rows that were taken off a moment ago: a look at the tracker in between must not bring them back
const noteOf = id => M.state().notes.find(t => t.id === String(id)), keyOf = t => t.raw.conversation_id || t.id;
/** talks(f): newest first, a meeting with several of them once: a note as in M.notesAbout, with legs (who of them) and bills */
export function talks(f) {
  const m = new Map(); M.notesAbout(f).filter(t => !gone.has(t.id)).forEach(t => { const k = keyOf(t); m.has(k) ? m.get(k).push(t) : m.set(k, [t]); });
  return [...m.values()].map(l => ({ ...l[0], legs: uniq(l.map(t => t.leg)), bills: uniq(l.map(t => t.bill).filter(Boolean)) }));
}
// Who else was in the same meeting: their rows are read once for a page, in one request.
const others = (id, l) => {
  const ks = uniq(l.map(t => t.raw.conversation_id).filter(Boolean)), read = !DEMO && ks.length ? F.ask(`talk:with:${id}:${ks.length}:${ks[0]}`, () => DB.conversationRows(ks)) || [] : [], all = [...read, ...M.state().notes.map(t => t.raw)];
  return t => !t.raw.conversation_id ? [] : uniq(all.filter(r => r.conversation_id === t.raw.conversation_id && !gone.has(String(r.id))).map(r => String(r.legislator_id))).filter(x => x !== String(id) && M.legislator(x));
};

// When somebody last talked with each of them. The page holds only the talks that were opened, so the newest rows are asked for once, without their words, after the list is drawn.
const LAST = 'talk:last', part = async i => { const { data, error } = await S.supa.from('legislator_notes').select('id,legislator_id,advocate_id,met_on,created_at').order('created_at', { ascending: false }).order('id').range(i * 1000, i * 1000 + 999); if (error) throw error; return data || []; };
const lastRead = () => DEMO ? [] : F.ask(LAST, async () => { const out = []; for (let i = 0; i < 8; i++) { const l = await part(i); out.push(...l); if (l.length < 1000) break; } return out; });
export const askLastAgain = () => F.forgetAll(LAST);
/** lastTalks(): { state: 'ok' | 'wait' | 'lost', of(id) } -> { at, who } of the newest talk with a legislator, or undefined. The day of the talk, not the day it was written down */
export function lastTalks() {
  const read = lastRead(), m = new Map(), put = (leg, id, at, who) => { if (gone.has(String(id))) return; const x = m.get(String(leg)); if (!x || at > x.at) m.set(String(leg), { at, who }); };
  (read || []).forEach(r => put(r.legislator_id, r.id, r.met_on ? dayT(r.met_on, 12) : toT(r.created_at), M.nameOfId(r.advocate_id))); M.state().notes.forEach(t => put(t.leg, t.id, t.at, t.who));
  return { state: read === null ? 'wait' : read ? 'ok' : 'lost', of: id => m.get(String(id)) };
}
/** in words: "Tue 10 March, Kevin", "None yet". What is not known is not called none */
export const lastSays = (l, id) => { const x = l.of(id); return x ? `${up(dayWords(x.at))}, ${x.who === M.me() ? 'you' : x.who}` : { wait: '…', lost: 'Could not be loaded', ok: 'None yet' }[l.state]; };

// ---------- saving ----------
const uuid = () => { try { return crypto.randomUUID(); } catch (e) { return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)); } }, legRow = id => S.legislators.find(l => String(l.id) === String(id))?.id ?? id;
const withWhom = ids => !ids?.length || ids.length === 1 && ids[0] === M.meId() ? [] : ids;
const add = async (leg, billId, body, opts) => { const r = await DB.addLegNote(legRow(leg), billId, body, opts); if (!DEMO) (S.chairAsks = S.chairAsks || []).push(r); return r; };
const drop = async r => { await DB.delLegNote(r.id, r.legislator_id); S.chairAsks = (S.chairAsks || []).filter(x => x.id !== r.id); };
/** who can have answered about a hearing for this bill: the chair of the committee that has it, or anybody of its chamber while no committee is named; not once it has a hearing, or they said it already */
const mayAnswer = (b, id) => !!b && b.stage === 'second' && !b.heard && !M.hearingsOf(b.number).length && (!b.at.length || !M.told(M.wordOf(b, id))) && (b.at.length ? M.chairsOf(b).includes(String(id)) : M.legislator(id)?.chamber === b.chamber);
// Our own sentence, only when they wrote none. act.js writes the same ones, and the rest of the app knows them by their words.
const ours = (answer, l, b, day) => { const at = b.at.length ? ` (${b.code})` : '', what = `a hearing on ${b.raw.bill_number}${at}`; return answer === 'will_schedule' ? `${l.name} will schedule ${what}${day ? `, on ${M.date(dayT(day, 12))}` : ''}.` : answer === 'said_no' ? `${l.name} said no to ${what}.` : `Asked for ${what}.`; };
/** save({ legs, text, bill, issue, day, inIt, answer, on }): one row for each of them. If one is refused, the ones already written are taken back */
export async function save({ legs, text, bill, issue, day, inIt, answer, on }) {
  const b = bill ? M.bill(bill) : null, code = b && b.at.length ? b.code : null, cid = uuid(), made = [], said = answer ? legs.filter(id => mayAnswer(b, id)) : [];
  // Asked, and somebody had it on their list: that is done now, and Undo opens it again.
  const todo = answer === 'asked' && said.length && b.at.length && M.chairsOf(b).every(id => said.includes(id) || M.wordOf(b, id)) ? M.askTodo(b.raw) : null;
  try {
    for (const id of legs) { const mine = said.includes(id); made.push(await add(id, b ? b.id : null, text || ours(answer, M.legislator(id), b, on), { issueId: issue || null, metOn: day, conversationId: cid, talkedWith: withWhom(inIt), ...(mine ? { answer, committee: code } : {}), ...(mine && answer === 'will_schedule' && on ? { promisedOn: on } : {}) })); }
    if (todo) await DB.updateTodo(b.id, todo.id, { done: true });
  } catch (x) { for (const r of made) await drop(r).catch(() => {}); throw x; }
  saveStore(); const id = String(made[0].id);
  return { bill: b ? b.number : undefined, note: id, on: `n:${id}`, say: `Your talk with ${namesOf(legs)} is written down${b ? `, about ${b.number}` : issue ? `, about ${M.issueOf(issue)}` : ''}`,
    back: async () => { for (const r of made) await drop(r); if (todo) await DB.updateTodo(b.id, todo.id, { done: false }); saveStore(); } };
}

// Every row of one talk, as the tracker has it now, compared with what is on the page: a teammate, or your other device, may have been first.
const KEYS = ['body', 'met_on', 'bill_id', 'issue_id', 'answer', 'promised_on', 'talked_with'], asIs = r => JSON.stringify(KEYS.map(k => k === 'talked_with' ? (r[k] || []).slice().sort() : r[k] ?? null));
const homes = () => [...Object.values(S.legNotes || {}), S.demoNotes || [], S.chairAsks || []], putRow = row => homes().flat().filter(r => String(r.id) === String(row.id)).forEach(r => Object.assign(r, row));
async function rowsOf(t) {
  const cid = t.raw.conversation_id, held = M.state().notes.filter(x => cid ? x.raw.conversation_id === cid : x.id === t.id).map(x => x.raw), shown = asIs(t.raw); if (DEMO) return held;
  const { data, error } = await S.supa.from('legislator_notes').select('*').eq(cid ? 'conversation_id' : 'id', cid || t.raw.id); if (error) throw error;
  const now = (data || []).find(r => String(r.id) === t.id); if (!now) { take(new Set([t.id])); stop('This talk was removed a moment ago. Nothing was changed.'); }
  if (asIs(now) !== shown) { data.forEach(putRow); stop('This talk was changed a moment ago. You see it as it is now, and nothing was saved. What you typed is still in the box.'); } return data;
}
async function patchRow(r, patch) {
  if (DEMO) return putRow({ id: r.id, ...patch, edited_at: new Date().toISOString() });
  const { data, error } = await S.supa.from('legislator_notes').update(patch).eq('id', r.id).select('*'); if (error) throw error; if (!data?.length) stop('Only whoever wrote a talk down can change it. Nothing was changed.'); putRow(data[0]);
}
/** change(id, patch): the same correction on every row of the talk. The practice copy keeps the earlier words; the tracker has no place for them */
export async function change(id, patch) {
  const t = noteOf(id) || stop('That talk is not there any more.'), rows = (await rowsOf(t)).filter(r => r.advocate_id === M.meId()), was = rows.map(r => ({ ...Object.fromEntries(Object.keys(patch).map(k => [k, r[k] ?? (k === 'talked_with' ? [] : null)])), ...(DEMO ? { history: copy(r.history) || [] } : {}) })), done = [];
  if (!rows.length) stop('Only whoever wrote a talk down can change it. Nothing was changed.');
  const back = async () => { for (const i of done.slice().reverse()) await patchRow(rows[i], was[i]); saveStore(); };
  try { for (const [i, r] of rows.entries()) { await patchRow(r, DEMO && 'body' in patch && patch.body !== r.body ? { ...patch, history: [...(r.history || []), { body: r.body, at: r.edited_at || r.created_at }] } : patch); done.push(i); } } catch (x) { await back().catch(() => {}); throw x; }
  saveStore(); return { note: t.id, on: `n:${t.id}`, say: 'The talk is changed', back };
}

// ---------- removing ----------
// Nothing keeps a copy of a removed talk. So it goes from the page at once and from the tracker a few seconds later, and Undo in between only stops the clock (v6 does it so too).
// Whoever closes or leaves the page has made up their mind: what waits is sent then.
const HOLD = 13e3, held = new Map(), flush = () => [...held.values()].forEach(h => h.go());
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
/** takes rows off every list on this page, and gives back how to put them where they were */
function take(ids) {
  const was = homes().map(l => [l, l.slice()]); was.forEach(([l]) => { for (let i = l.length - 1; i >= 0; i--) if (ids.has(String(l[i].id))) l.splice(i, 1); }); S.convCache = {};
  return only => was.forEach(([l, old]) => old.forEach((r, i) => { if (ids.has(String(r.id)) && (!only || only.has(String(r.id))) && !l.some(x => x.id === r.id)) l.splice(Math.min(i, l.length), 0, r); }));
}
export const mayRemove = t => t.whoId === M.meId() || M.admin();
export async function remove(id) {
  const t = noteOf(id) || stop('That talk is not there any more.'); if (!mayRemove(t)) stop('Only whoever wrote a talk down, or an admin, can remove it.');
  const rows = await rowsOf(t), ids = new Set(rows.map(r => String(r.id))), put = take(ids), n = M.bill(rows.find(r => r.answer)?.bill_id)?.number, back = only => { put(only); ids.forEach(x => { if (!only || only.has(x)) gone.delete(x); }); }; ids.forEach(x => gone.add(x)); saveStore();
  if (!DEMO) {
    const left = new Set(ids), h = { t: 0, go: async () => { if (!held.delete(id)) return; clearTimeout(h.t);
      try { for (const r of rows) { await DB.delLegNote(r.id, r.legislator_id); left.delete(String(r.id)); } askLastAgain(); } catch (e) { back(left); M.refresh('own'); APP.trouble({ plain: true, message: 'The talk could not be removed. It is back.' }); } } }; h.t = setTimeout(h.go, HOLD); held.set(id, h);
  }
  return { on: `n:${id}`, say: `The talk is removed${n ? `, and with it what ${n} said about asking` : ''}`, until: DEMO ? undefined : Date.now() + HOLD - 500,
    back: async () => { if (!DEMO) { const h = held.get(id); if (!h) stop('It is gone already. Write it down again if you need it.'); clearTimeout(h.t); held.delete(id); } back(); saveStore(); } };
}

// ---------- the talks on a page ----------
const about = (t, but) => [...t.bills.filter(n => n !== but).map(n => `<button type="button" class="p-go" ${does('page', 'bill', n)}>${esc(n)}</button>`), t.issueId && M.issueOf(t.issueId) ? `<button type="button" class="p-go" ${does('page', 'issue', M.slug(M.issueOf(t.issueId)))}>${esc(M.issueOf(t.issueId))}</button>` : ''].filter(Boolean).join(', ');
/** list(l, { leg, bill }): the talks of a page, newest first. leg: on that legislator's page, so they are not named again. Your own opens the panel; an admin can take off anybody's */
export const list = (l, { leg, bill } = {}) => {
  const also = others(leg || bill || '', l), one = t => { const them = leg ? also(t) : uniq(t.legs.concat(also(t))), what = about(t, bill), own = M.canEditNote(t);
    return `<li>${leg || !them.length ? '' : `<p class="talk-who">${esc(namesOf(them))}</p>`}<p class="talk-said">${esc(t.said)}</p><p class="talk-by">${esc(M.noteBy(t))}${leg && them.length ? `. ${esc(namesOf(them))} ${them.length > 1 ? 'were' : 'was'} there too` : ''}${what ? `. About ${what}` : ''}</p>${own || mayRemove(t) ? `<button type="button" class="talk-open" ${own ? does('leaf', 'talk', `note:${t.id}`) : does('talk-gone', t.id)} aria-label="${own ? 'Change or remove' : 'Remove'} the talk of ${esc(dayWords(t.at))}">${own ? 'Change' : 'Remove'}</button>` : ''}</li>`; };
  return l.length ? `<ul class="talk-list">${l.map(one).join('')}</ul>` : '';
};

/** talks that could not be read: said, with a way to try again, or a page reads as if nobody had talked with them (round 2). key: as fetched.js asks for them, "talks:" and a bill or "leg:" and a legislator */
export const lost = key => `<p class="u-note">The talks could not be read just now. <button type="button" class="p-quiet" ${does('talk-again', key)}>Try again</button></p>`;
APP.verbs['talk-again'] = key => { F.forgetAll(key); APP.leafOpen ? APP.redraw() : APP.draw(); };
/** block('bill:HB 1523', talks): the button, the newest three talks and the rest behind one press: the same on a bill, on an issue and beside a member */
export const block = (arg, l, how = {}, none = 'Nobody has written down a talk yet.') => { const key = `talks:${arg}`, all = K.open.has(key), more = l.length > 4;
  return `<div class="talk-block"><button type="button" class="btn second small" ${does('leaf', 'talk', arg)}>Write down a talk</button>${l.length ? list(more && !all ? l.slice(0, 3) : l, how) : none ? `<p class="u-note">${esc(none)}</p>` : ''}${more ? `<button type="button" class="talk-open" data-key="${esc(key)}" aria-expanded="${all}" ${does('unfold', key)}>${all ? 'Show fewer' : `Show all ${l.length}`}</button>` : ''}</div>`; };

// ---------- the panel ----------
// What was typed is kept by its box (K.drafts) until it is saved, also when the page is closed. With whom, on which day and about what is kept beside it and goes with it: words that came back
// alone, after a reload, could be saved for today though they were said yesterday (R-451).
const forms = new Map(), words = a => `said:${a}`, chosen = a => `said-with:${a}`, KEPT = ['legs', 'about', 'day', 'other', 'inIt', 'team', 'answer', 'on'], keep = () => { const s = forms.get(open); if (s && !s.asked && (K.drafts[words(open)] || '').trim()) K.drafts[chosen(open)] = JSON.stringify(Object.fromEntries(KEPT.map(k => [k, s[k]]))); }, done = a => { delete K.drafts[words(a)]; delete K.drafts[chosen(a)]; }, today = () => ymd(M.now()), yesterday = () => ymd(M.now() - 24); let open = '';      // open: what the panel was opened with
const issueRow = v => (S.issues || []).find(i => i.id === v || i.slug === v || M.slug(i.name) === v);
function begin(a) {
  const s = { legs: [], find: '', more: false, about: '', day: today(), other: false, inIt: [M.meId()], team: false, answer: '', on: '', note: null, asked: null };
  a.split('|').forEach(p => { const i = p.indexOf(':'), k = p.slice(0, i), v = p.slice(i + 1); if (k === 'leg') s.legs = v.split(',').filter(x => M.legislator(x)); if (k === 'bill' && M.bill(v)) s.about = `b:${M.bill(v).number}`; if (k === 'issue' && issueRow(v)) s.about = `i:${issueRow(v).id}`; if (k === 'note') s.note = v; });
  const t = s.note && noteOf(s.note); if (t) Object.assign(s, { legs: uniq(M.state().notes.filter(x => keyOf(x) === keyOf(t)).map(x => x.leg)), about: t.bill ? `b:${t.bill}` : t.issueId ? `i:${t.issueId}` : '', day: ymd(t.at), inIt: t.inIt.slice(), on: t.raw.promised_on ? String(t.raw.promised_on).slice(0, 10) : '' });
  s.other = ![today(), yesterday()].includes(s.day); s.team = s.inIt.length > 1 || s.inIt[0] !== M.meId();
  if ((K.drafts[words(a)] || '').trim() && K.drafts[chosen(a)]) try { const was = JSON.parse(K.drafts[chosen(a)]); Object.assign(s, was, { legs: was.legs.filter(x => M.legislator(x)) }); } catch { /* not ours: the form begins afresh */ }
  return s;
}
const st = () => forms.get(open) || forms.set(open, begin(open)).get(open), billOf = s => s.about.startsWith('b:') ? M.bill(s.about.slice(2)) : null, issueOf = s => s.about.startsWith('i:') ? s.about.slice(2) : null;
// A panel that was closed without a word written begins afresh the next time.
new MutationObserver(() => { if ($('#leaf').hidden) [...forms.keys()].forEach(k => { if (forms.get(k).asked || !(K.drafts[words(k)] || '').trim()) forms.delete(k); }); }).observe($('#leaf'), { attributes: true, attributeFilter: ['hidden'] });

const roleOn = (b, id) => { const c = b && b.at.map(x => M.committee(x)).find(x => x.members.includes(id)); return c ? c.chairId === id ? 'chair' : c.vice === id ? 'vice chair' : '' : ''; };
// Whom it is likely to have been, offered and never chosen: the chairs of the committee that has the bill, then who sits there; for an issue the chairs its bills wait on; else those with something to ask today.
function likely(s) {
  const b = billOf(s), i = issueOf(s); if (b) return uniq([...M.chairsOf(b), ...b.at.map(c => M.committee(c).vice), ...b.at.flatMap(c => M.committee(c).members)].filter(Boolean));
  if (i) return uniq(M.billsOn(M.issueOf(i)).flatMap(x => M.chairsOf(x))); return M.matters().map(p => p.id);
}
const found = s => { const q = M.plain(s.find).split(/\s+/)[0]; if (!q) return []; const l = M.findLegs('', s.find).map(x => x.id), first = l.filter(id => M.plain(nameOf(id)).split(/\s+/).some(w => w.startsWith(q))); return uniq([...first, ...l]); };      // names before towns and old notes
const person = (id, s, on) => { const r = roleOn(billOf(s), id); return `<button type="button" class="u-chip" aria-pressed="${on}" ${does('talk-who', id)}>${esc(nameOf(id))}${r ? `, ${r}` : ''}${on ? '<i class="talk-x" aria-hidden="true">×</i>' : ''}</button>`; };
const offers = s => { const typed = s.find.trim(), l = (typed ? found(s) : likely(s)).filter(id => !s.legs.includes(id) && M.legislator(id)).slice(0, typed ? 8 : 5); return l.length ? l.map(id => person(id, s, false)).join('') : typed ? `<p class="u-note">Nobody is called “${esc(typed)}”</p>` : ''; };
const who = s => { const pick = !s.legs.length || s.more; return `<div class="u-field" data-talk="who"><p class="u-label" id="talk-who">Who did you talk to?</p>${s.legs.length ? `<div class="u-chips" role="group" aria-labelledby="talk-who">${s.legs.map(id => person(id, s, true)).join('')}${pick ? '' : `<button type="button" class="talk-more" ${does('talk-more')}>Somebody else was there too</button>`}</div>` : ''}
  ${pick ? `<input type="text" id="talk-find" value="${esc(s.find)}" placeholder="Type a name, a town or a committee" aria-label="Find a legislator" autocomplete="off" spellcheck="false"><div class="u-chips talk-offers" role="group" aria-label="Choose">${offers(s)}</div>` : ''}<p class="u-miss" hidden>Choose who it was first</p></div>`; };
// Bills and issues in one list: the ones before them now first.
function subjects(s) {
  const opt = (v, w) => `<option value="${esc(v)}"${v === s.about ? ' selected' : ''}>${esc(w)}</option>`, bill = b => opt(`b:${b.number}`, `${b.number}, ${b.name}`), set = (name, l) => l.length ? `<optgroup label="${esc(name)}">${l.join('')}</optgroup>` : '';
  const all = M.season().over ? M.bills() : M.live(), on = s.legs.flatMap(id => M.legislator(id)?.on || []), near = all.filter(b => b.at.some(c => on.includes(c))), rest = all.filter(b => !near.includes(b)), b = billOf(s), lost = b && !all.includes(b) ? [b] : [];
  return `${opt('', 'No bill or issue')}${set('This one', lost.map(bill))}${set('Bills with them now', near.map(bill))}${set('Issues', (S.issues || []).filter(i => !i.archived_at || s.about === `i:${i.id}`).sort((x, y) => x.name.localeCompare(y.name)).map(i => opt(`i:${i.id}`, i.name)))}${set(near.length ? 'Our other bills' : 'Our bills', rest.map(bill))}`;
}
const chip = (press, on, w) => `<button type="button" class="u-chip" aria-pressed="${on}" ${press}>${esc(w)}</button>`, ANSWERS = [['will_schedule', 'Will hold a hearing'], ['said_no', 'Said no'], ['asked', 'Asked, no answer yet']];
const named = s => `<label class="talk-on"><span>On which day, if they said</span><input type="date" id="talk-on" value="${esc(s.on)}"></label>`;
const answer = s => { const b = billOf(s), l = s.note ? [] : s.legs.filter(id => mayAnswer(b, id)); if (!l.length) { s.answer = ''; return ''; }
  return `<div class="u-field"><p class="u-label" id="talk-ans">Did ${esc(namesOf(l))} answer about a hearing for ${K.nb(esc(b.number))}?</p><div class="u-chips" role="group" aria-labelledby="talk-ans">${ANSWERS.map(([k, w]) => chip(does('talk-answer', k), s.answer === k, w)).join('')}</div>${s.answer === 'will_schedule' && M.can.promised ? named(s) : ''}</div>`; };
const when = s => `<div class="u-field"><p class="u-label" id="talk-when">When?</p><div class="u-chips" role="group" aria-labelledby="talk-when">${chip(does('talk-day', today()), !s.other && s.day === today(), 'Today')}${chip(does('talk-day', yesterday()), !s.other && s.day === yesterday(), 'Yesterday')}${chip(does('talk-day', 'other'), s.other, 'Another day')}</div>${s.other ? `<input type="date" id="talk-day" value="${esc(s.day)}" max="${today()}" aria-label="The day of the talk">` : ''}</div>`;
const team = s => !M.can.notes ? '' : `<div class="u-field"><p class="u-label" id="talk-team">Who of us was there?</p><div class="u-chips" role="group" aria-labelledby="talk-team">${s.team ? [M.me(), ...M.people().filter(p => p !== M.me())].map(p => chip(does('talk-in', M.idOf(p)), s.inIt.includes(M.idOf(p)), p === M.me() ? 'You' : p)).join('') : `${chip(does('talk-in', M.meId()), true, 'You')}<button type="button" class="talk-more" ${does('talk-team')}>Somebody else too</button>`}</div></div>`;
const earlier = t => { const l = (t.raw.history || []).slice().reverse(); return l.length ? `<details class="talk-was"><summary>Earlier wording</summary>${l.map(x => `<p>${esc(x.body)}<br><span>${esc(up(dayWords(toT(x.at))))}</span></p>`).join('')}</details>` : ''; };

U.panel('talk', a => {
  open = a || ''; if (st().asked && !$('#leaf:not([hidden]) :is(.talk-four,#talk-said)')) forms.delete(open);      // closed at the question after a talk was saved: opened again it is the next talk, not that question
  const s = st(), t = s.note && noteOf(s.note); keep(); if (s.asked) return stand(s); if (s.note && !t) return { title: 'This talk is not here any more', html: '' };
  // Somebody else's talk can be read here, not changed: the tracker would refuse it.
  if (t && !M.canEditNote(t)) return { title: 'A talk', sub: `With ${namesOf(s.legs)}`, html: `<p class="talk-said">${esc(t.said)}</p><p class="talk-by">${esc(M.noteBy(t))}</p>`, foot: mayRemove(t) ? `<button type="button" class="btn second" ${does('talk-gone', t.id)}>Remove this talk</button>` : '' };
  return { title: t ? 'Change this talk' : 'Write down a talk', sub: t ? `With ${namesOf(s.legs)}` : '',
    html: `<div class="u-form talk">${t ? '' : who(s)}
      <div class="u-field" data-talk="said"><label class="u-label" for="talk-said">What did they say?</label><textarea id="talk-said" rows="4" maxlength="4000" data-draft="${esc(words(open))}">${esc(K.drafts[words(open)] ?? (t ? t.text : ''))}</textarea><p class="u-miss" hidden>Write what they said first</p></div>
      <div class="u-field"><label class="u-label" for="talk-about">What was it about?</label><select id="talk-about"${t ? '' : ' aria-describedby="talk-next"'}>${subjects(s)}</select>${t ? '' : '<p class="u-note" id="talk-next">With a bill chosen, you are asked next where they stand.</p>'}</div>
      ${answer(s)}${t && t.answer === 'will_schedule' && M.can.promised ? `<div class="u-field"><p class="u-label">They promised a hearing</p>${named(s)}</div>` : ''}${when(s)}${team(s)}${t ? earlier(t) : ''}</div>`,
    foot: `<button type="button" class="btn main" ${does('talk-save')}>${t ? 'Save the change' : 'Save for the team'}${line('next', 28)}</button>${t ? `<button type="button" class="btn second" ${does('talk-gone', t.id)}>Remove this talk</button>` : ''}` };
});
// The one question after a talk about a bill. What is known already is marked; no answer changes nothing.
const FOUR = [2, 1, -1, -2];
function stand(s) {
  const n = s.asked, many = s.legs.length > 1, row = id => { const v = M.stance(n, id)?.v || 0; return `<div class="u-field">${many ? `<p class="u-label">${esc(nameOf(id))}</p>` : ''}<div class="u-chips talk-four" role="group" aria-label="Where ${esc(nameOf(id))} stands on ${esc(n)}">${FOUR.map(x => chip(does('talk-stand', id, x), x === v, M.STANCE[x])).join('')}</div></div>`; };
  return { title: many ? `Where do they stand on ${n}?` : `Where does ${nameOf(s.legs[0])} stand on ${n}?`, sub: `${M.bill(n)?.name || n}. ${s.note ? 'The talk is changed.' : 'Your talk is saved.'}`, html: `<div class="u-form talk">${s.legs.map(row).join('')}</div>`, foot: `<button type="button" class="btn ${s.told ? 'main' : 'second'}" ${does('talk-end')}>${s.told ? 'Done' : s.note ? 'Leave it as it is' : 'They did not say'}</button>` };
}

// ---------- what a press does ----------
const miss = k => { const f = $(`#leaf [data-talk=${k}]`), p = $('.u-miss', f); p.hidden = false; APP.say(p.textContent); $('input,textarea', f)?.focus(); p.scrollIntoView({ block: 'nearest' }); };
const redraw = sel => { APP.redraw(); if (sel) $(`#leaf ${sel}`)?.focus({ preventScroll: true }); }, end = () => { forms.delete(open); APP.back(); }, press = fn => APP.change(fn, { stay: true, el: $('#leaf [data-do=talk-save]') });
// What is typed on while it is being saved is not lost: it stays in the box, as the next talk or as the same one, changed again.
const typedOn = text => { const now = String($('#talk-said')?.value ?? '').trim(); return !now || now === text ? '' : now; }, goOn = left => { K.drafts[words(open)] = left; redraw('#talk-said'); };
Object.assign(APP.verbs, {
  'talk-who': id => { const s = st(), on = s.legs.includes(id); s.legs = on ? s.legs.filter(x => x !== id) : [...s.legs, id]; s.find = ''; s.more = false; redraw(!s.legs.length ? '#talk-find' : on || s.legs.length > 1 ? '[data-do=talk-more]' : '#talk-said'); },
  'talk-more': () => { st().more = true; redraw('#talk-find'); }, 'talk-team': () => { st().team = true; redraw('[data-do=talk-in]'); },
  'talk-in': id => { const s = st(), l = s.inIt.includes(id) ? s.inIt.filter(x => x !== id) : [...s.inIt, id]; if (l.length) s.inIt = l; redraw(); },      // somebody was there: the last name stays
  'talk-day': d => { const s = st(); s.other = d === 'other'; if (!s.other) s.day = d; redraw(s.other ? '#talk-day' : ''); }, 'talk-answer': k => { const s = st(); s.answer = s.answer === k ? '' : k; redraw(); },
  'talk-save': async () => {
    const key = words(open), s = st(), t = s.note && noteOf(s.note), text = String($('#talk-said')?.value ?? K.drafts[key] ?? '').trim(), b = billOf(s), issue = issueOf(s); $$('#leaf .u-miss').forEach(p => { p.hidden = true; });
    if (!s.legs.length) return miss('who'); if (!text && !s.answer) return miss('said'); if (s.day > today() || !s.day) s.day = today();
    if (!t) { const e = await press(() => save({ legs: s.legs, text, bill: b?.number, issue, day: s.day, inIt: s.inIt, answer: s.answer, on: s.on })); if (!e) return; const on = typedOn(text); if (on) { s.answer = ''; s.on = ''; return goOn(on.startsWith(text) ? on.slice(text.length).trim() : on); } done(open); if (!b) return end(); s.asked = b.number; return redraw('.u-chip'); }
    const r = t.raw, was = t.text, day = v => v ? String(v).slice(0, 10) : null, patch = { body: text }, in1 = withWhom(s.inIt), same = (x, y) => JSON.stringify((x || []).slice().sort()) === JSON.stringify((y || []).slice().sort());
    if (s.day !== ymd(t.at)) patch.met_on = s.day; if ((b?.id || null) !== (r.bill_id || null)) patch.bill_id = b?.id || null; if (issue !== (r.issue_id || null)) patch.issue_id = issue; if (M.can.notes && !same(in1, r.talked_with)) patch.talked_with = in1;
    if (t.answer === 'will_schedule' && (s.on || null) !== day(r.promised_on)) { patch.promised_on = s.on || null; const w = A.dayedWords(t.id, text, r.promised_on ? dayT(day(r.promised_on), 12) : null, s.on ? dayT(s.on, 12) : null); if (w != null) patch.body = w; }      // our own sentence names the new day at once; somebody's own words stay
    const e = Object.keys(patch).length === 1 && text === r.body ? true : await press(() => change(t.id, patch)); if (!e) return; const on = typedOn(text); if (on) return goOn(on); done(open);
    // Other words may mean another answer: a talk corrected from "for it" to "against it" left them standing where they were (R-451). The day or who was there changes nothing about that.
    if (b && text !== was) { s.asked = b.number; return redraw('.u-chip'); } end();
  },
  'talk-stand': async (id, v) => { const s = st(), n = s.asked, e = M.stance(n, id)?.v === +v || await press(() => A.stance(n, id, +v)); if (!e) return; s.told = true; s.legs.length > 1 ? redraw() : end(); },
  'talk-end': end,
  'talk-gone': async id => { const mine = APP.leafOpen && open === `note:${id}`, e = await APP.change(() => remove(id), { stay: true }); if (e && mine) { done(open); end(); } },
  // Every "Write down a talk" beside somebody's number opens this panel, with them, and with the bill it stands on: the one heard there, or the one thing of yours they have to answer.
  talkto: (id, n) => { const from = /^on:/.test(n || '') ? n.slice(3).split(',').filter(Boolean) : n && !/^at:/.test(n) ? [n] : M.raise(id).asks.filter(x => x.mine && !x.done).map(x => x.bill.number); APP.leaf('talk', `leg:${id}${from.length === 1 ? `|bill:${from[0]}` : ''}`); },
});
['talk-save', 'talk-gone', 'talk-stand'].forEach(v => APP.saves(v));
// Typing a name changes only what is offered, so the hand stays in the box. A choice in the list, and a day, are kept as they are made.
document.addEventListener('input', ev => { if (ev.target.id !== 'talk-find') return; const s = st(); s.find = ev.target.value; $('#leaf .talk-offers').innerHTML = offers(s); $('#leaf [data-talk=who] .u-miss').hidden = true; });
document.addEventListener('keydown', ev => { if (ev.target.id !== 'talk-find' || ev.key !== 'Enter') return; ev.preventDefault(); if (st().find.trim()) $('#leaf .talk-offers button')?.click(); });
document.addEventListener('change', ev => { const k = /^talk-(about|day|on)$/.exec(ev.target.id || '')?.[1]; if (!k) return; const s = st(); s[k] = ev.target.value; keep(); if (k === 'about') redraw(); });
// The words are in the store a moment after each key (app.js): what was chosen goes in beside them.
document.addEventListener('input', ev => { if (ev.target.id === 'talk-said') { K.drafts[words(open)] = ev.target.value; keep(); } });
