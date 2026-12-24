// Next Up: the things a person can do. Every one is a call the staff app already makes (staff6/data.js DB), so the rules are the database's own.
// Each answers with a line for the log { say, back, ... } once it is saved, or throws words that can be shown as they are. Nothing here draws:
// app.js runs them one at a time and writes them down. `back` takes it back; where the tracker cannot, there is no `back`, and the words say so.
import { S as db, DB, DEMO, SESSION_YEAR, isLiveBill, heldFor } from '../staff6/data.js';
import { isDecision } from '../staff6/model.js';
import * as M from './m.js';
import { can } from './can.js';
import { ROW, POS, nameOfId, idOf, stands, missedTitle } from './build.js';
import { toMs, now, dayOf, date, ymd } from './time.js';
import { store, saveStore, mine as own, saveMine } from './keep.js';
import { how } from './reach.js';

const stop = say => { throw Object.assign(new Error(say), { plain: true }); }, TEN = 9.5 * 60e3, meId = () => db.me.id;
const job = id => { const j = M.anyJob(id); return !j ? stop('Somebody else has done this meanwhile.') : j.done ? stop(`${j.bill}: this is done already${j.by && j.by !== M.me() ? `, by ${j.by}` : ''}. Nothing was changed.`) : j; }, kept = o => JSON.parse(JSON.stringify(o));

// ---------- somebody was first ----------
const STEP = { draft: d => d.review_note ? 'It was sent back for a change' : 'It is being written again', review: d => `${nameOfId(d.submitted_by)} sent it to be approved`, second_review: d => `${nameOfId(d.approved_by)} approved it`, approved: d => `${nameOfId(d.second_approved_by || d.approved_by)} approved it`, filed: d => `${nameOfId(d.filed_by)} marked it as filed`, cancelled: () => 'Its hearing was cancelled' };
/** the letter's row is read again just before it is changed: two people at one letter never undo one another */
async function still(j) {
  if (DEMO || !j.d) return; const was = [j.d.status, j.d.review_note || ''].join('|'), l = await DB.reloadDrafts(j.b.id), d = l.find(x => x.id === j.d.id);
  if (!d) stop(`${j.bill}: this testimony is not there any more.`); if ([d.status, d.review_note || ''].join('|') !== was) stop(`${j.bill}: ${(STEP[d.status] || (() => 'It has changed'))(d)} a moment ago. Nothing was changed.`);
}
/** Before an Undo: the row as this change left it. If a teammate has done something since, theirs stands and nobody loses it. */
const LEFT = ['status', 'submitted_by', 'submitted_at', 'approved_by', 'second_approved_by', 'filed_by', 'filed_at', 'review_note'], mark = j => { if (DEMO) return null; const d = (db.drafts[j.b.id] || []).find(x => x.id === j.d.id); return d ? LEFT.map(k => d[k] ?? '').join('|') : null; };
async function mineYet(j, left) {
  if (DEMO) return; const d = (await DB.reloadDrafts(j.b.id)).find(x => x.id === j.d.id); if (!d) stop(`${j.bill}: this testimony is not there any more.`);
  if (LEFT.map(k => d[k] ?? '').join('|') !== left) stop(`${j.bill}: ${(STEP[d.status] || (() => 'It has changed'))(d)} since. It was not taken back.`);
}
const nice = async p => { try { return await p; } catch (e) { if (e && e.raced) stop(e.message); throw e; } };
const step = (j, action, note) => nice(DB.transition(j.b.id, j.d.id, action, note));
/** what this letter's row was, put back whole: only in the practice copy, where nobody was told */
const restore = (d, was) => { Object.keys(d).forEach(k => { if (!(k in was)) delete d[k]; }); Object.assign(d, was); };
const readBy = j => { if (!can.words || !j.d) return; const w = M.letter(j); if (w) (store.read[j.d.id] = store.read[j.d.id] || {})[meId()] = w.slice(); };

/** Undo takes the letter back, not the message the tracker has already sent: this is who has it. Empty in the practice copy, where nobody is told. */
function heard(j, key) {
  // The approver's own testimony goes to the second lookers too, from the start, unless somebody else approves (R-439; the database's migration 212).
  if (DEMO) return ''; const act = (db.advocates || []).filter(a => a.is_active !== false && a.id !== meId()), me = (db.advocates || []).find(a => a.id === meId()), alone = !!me?.can_approve && !me.is_admin && !act.some(a => a.can_approve && !a.is_admin), l = act.filter(a => key === 'review_requested' ? a.is_admin || a.can_approve || a.is_reviewer && alone : key === 'second_review_requested' ? a.is_reviewer : key === 'filed' ? a.is_admin : a.id === j.d.submitted_by || j.b.leadIds.includes(a.id)).map(a => nameOfId(a.id)).filter(p => how(p, key));
  return l.length ? `Taken back. ${M.list(l)} ${l.length > 1 ? 'were' : 'was'} already told` : 'Taken back';
}
// ---------- letters ----------
export async function finish(id) {
  const j = job(id), b = j.b, k = j.kind, d = j.d, e = { finish: true, job: id, bill: b.number, kind: k, done: M.kind(j).done, on: `d:${d?.id || id}` };
  if (M.asking(j)) return askAll(j, e); await still(j); const was = d && kept(d), note = d && store.note[d.id], pair = d && kept({ begun: store.begun[id] || null, given: store.given[id] || null });
  const put = () => { if (!DEMO) return; restore(d, was); if (note) store.note[d.id] = note; else delete store.note[d.id]; if (pair.begun) store.begun[id] = pair.begun; if (pair.given) store.given[id] = pair.given; saveStore(); };
  if (k === 'file' || k === 'late' || k === 'check') { await step(j, 'file'); saveStore(); const left = mark(j); return Object.assign(e, { say: `${b.number} filed`, gone: heard(j, 'filed'), back: async () => { await mineYet(j, left); await step(j, 'unfile'); saveStore(); } }); }
  if (k === 'write' || k === 'fix') {
    const to = M.approver(j); readBy(j); await step(j, 'submit'); if (k === 'write' || !DEMO) delete store.note[d.id]; saveStore(); const left = mark(j);
    // Sending a fixed letter clears the approver's words in the tracker. Taking it back would leave a letter to fix with nobody's words on it, so there is no Undo.
    return Object.assign(e, { say: `${b.number} sent to ${to}`, done: `Sent to ${to}`, gone: heard(j, 'review_requested'), back: k === 'fix' && !DEMO ? null : async () => { await mineYet(j, left); await step(j, 'withdraw'); put(); } });
  }
  if (k === 'approve' || k === 'second') { readBy(j); await step(j, 'approve'); saveStore(); const left = mark(j); const next = !DEMO && (db.drafts[b.id] || []).find(x => x.id === d.id)?.status === 'second_review' ? 'second_review_requested' : 'approved';
    return Object.assign(e, { say: `${b.number} ${k === 'approve' ? 'approved' : 'looks good'}`, gone: heard(j, next), until: DEMO ? null : Date.now() + TEN, back: async () => { await mineYet(j, left); await step(j, 'unapprove'); saveStore(); } }); }
  stop('There is nothing to finish here.');
}
/** The hearing has begun and nobody said whether the testimony went in: no, it did not. The line on the bill is the one the staff app writes and reads. */
export async function notFiled(id) {
  const j = job(id), t = missedTitle(j.d); await still(j); await DB.addActivity(j.b.id, 'testimony', t); (db.v6NoFile = db.v6NoFile || new Set()).add(String(j.d.id));
  return { finish: true, job: id, bill: j.bill, kind: 'missed', on: `d:${j.d.id}`, done: 'It did not go in', say: `${j.bill}: the testimony did not go in`, back: DEMO ? async () => { db.v6NoFile.delete(String(j.d.id)); } : null };
}
/** Makes the letter's Google Doc. In the practice copy it is there at once; on the real tracker a job makes it, and it takes a few minutes. */
export async function make(id) {
  const j = job(id), h = j.h; if (!DEMO) { await DB.reloadDrafts(j.b.id); if ((db.drafts[j.b.id] || []).some(d => d.committee === j.code && d.status !== 'cancelled' && (d.hearing_id === h.id || !isDecision(h)))) return { quiet: true, made: true, bill: j.bill, say: `The testimony for ${j.bill} is ready` }; }
  await DB.draftNow(h); if (!DEMO) { own().making = Object.assign(own().making || {}, { [h.id]: Date.now() }); saveMine(); return { quiet: true, making: true, bill: j.bill, say: 'The testimony is being started. It will be here in a few minutes' }; }
  const d = db.drafts[j.b.id].at(-1); if (store.early[j.b.id]) { store.words[d.id] = store.early[j.b.id]; delete store.early[j.b.id]; } if (store.given[id]) store.given[d.id] = store.given[id]; else if (can.begin) store.begun[d.id] = { kind: 'write', by: meId() };
  saveStore(); return { quiet: true, made: true, job: d.id, bill: j.bill, say: `The testimony for ${j.bill} is ready` };
}
export const making = j => { const t = j && j.h && (own().making || {})[j.h.id]; return !!t && Date.now() - t < 20 * 60e3; };
/** what the tracker does next for the person it goes to, said only as far as it is known: their own alerts decide it */
const told = (who, key, old) => { const h = M.personOf(who) ? how(who, key, old) : ''; return h ? `. ${who} gets ${{ 'by email': 'an email', 'on Slack': 'a Slack message' }[h] || 'a message'}` : ''; };
const already = who => `Taken back. ${who} may already have been told`;
export async function askChange(id, para, text) {
  const j = job(id); await still(j); const was = kept(j.d), note = store.note[j.d.id], to = j.by || M.list(j.b.leads) || 'the writer'; readBy(j);
  await step(j, 'request_changes', text); store.note[j.d.id] = { by: M.me(), para, text, at: Date.now() }; saveStore();
  return { finish: true, job: id, bill: j.bill, kind: 'change', on: `d:${j.d.id}`, done: `Sent back to ${to}`, say: `${j.bill} sent back to ${to}${can.recall ? '' : told(to, 'changes_requested')}`, back: can.recall ? async () => { restore(j.d, was); if (note) store.note[j.d.id] = note; else delete store.note[j.d.id]; saveStore(); } : null };
}
/** The words of a letter, changed in here (practice copy). Sending it is a separate step, so this one is quiet. */
// right: somebody read it again after our position changed, and says it is what we want to say.
export async function letter(id, paras, right) { const j = job(id), was = store.words[j.d.id] || null, made = store.wrote[j.d.id]; store.words[j.d.id] = paras.slice(); delete store.wrote[j.d.id]; saveStore(); return { quiet: !right, bill: j.bill, on: `w:${j.d.id}`, say: right ? `${j.bill}, the testimony is right now` : `${j.bill}, testimony changed`, back: async () => { if (was) store.words[j.d.id] = was; else delete store.words[j.d.id]; if (made !== undefined) store.wrote[j.d.id] = made; saveStore(); } }; }
export async function reuse(n, paras) { const j = M.jobsFor(n).find(x => x.d && x.kind === 'write'); if (!j) stop('There is no testimony being written on this bill.'); const e = await letter(j.id, paras); return Object.assign(e, { quiet: false, say: `${n}, testimony now starts from the earlier one` }); }
export async function early(n, paras) { const b = M.bill(n), was = store.early[b.id] || null, c = M.stopName(M.nextStop(b) || b.at); store.early[b.id] = paras.slice(); saveStore(); return { bill: n, on: `y:${b.id}`, say: `${n}, draft testimony to ${c} saved`, back: async () => { if (was) store.early[b.id] = was; else delete store.early[b.id]; saveStore(); } }; }

// ---------- asking a chair ----------
const said = (answer, who, b, code, vote) => { const what = `${vote ? 'a vote' : 'a hearing'} on ${b.raw.bill_number}`; return answer === 'will_schedule' ? `${who} will schedule ${what} (${code}).` : answer === 'said_no' ? `${who} said no to ${what} (${code}).` : answer === 'left_message' ? `Left a message for ${who} about ${what} (${code}).` : `Asked for ${what} (${code}).`; };
const addNote = async (leg, billId, text, opts) => { const r = await DB.addLegNote(leg, billId, text, opts); if (!DEMO) (db.chairAsks = db.chairAsks || []).push(r); return r; }, dropNote = async r => { await DB.delLegNote(r.id, r.legislator_id); db.chairAsks = (db.chairAsks || []).filter(x => x.id !== r.id); };
const legRow = id => (db.legislators || []).find(l => String(l.id) === String(id))?.id ?? id;
/** somebody has asked this chair since the page was read: said, and nothing is done */
async function askedYet(b) {
  if (DEMO) return; await DB.chairAsks(); const l = (db.chairAsks || []).filter(n => n.bill_id === b.id && n.committee === b.code && !(b.ask && String(b.ask.missing).includes(String(n.legislator_id))) && Date.now() - new Date(n.created_at) < 36e5 * 24 * 60 && n.advocate_id !== meId()), last = l.at(-1);
  if (last && !b.ask) stop(`${b.number}: ${nameOfId(last.advocate_id)} asked for this ${M.day(M.toT(last.created_at))}. Nothing was changed.`);
}
/** who has this ask is read again before it is handed on: two people never hand it to two others */
async function holdsYet(b) {
  if (DEMO) return; const had = M.askTodo(b.raw), { data, error } = await db.supa.from('bill_todos').select('*').eq('bill_id', b.id).order('sort_order').order('created_at'); if (error) throw error; db.todos[b.id] = data || [];
  const t = M.askTodo(b.raw); if ((t?.assignee_id || null) !== (had?.assignee_id || null)) stop(`${b.number}: ${t?.assignee_id ? `${t.assignee_id === meId() ? 'You have' : `${nameOfId(t.assignee_id)} has`} this one now` : 'this was done or taken back'}. Somebody was first. Nothing was changed.`);
}
// byMail: it was asked in an email, so a chair the tracker has no address for has not been asked yet.
async function ask(j, e, byMail = M.mailed(j.id) && M.reach(j).email.length > 0) {
  const b = j.b, vote = j.kind === 'vote', t0 = b.ask?.at || 0; await askedYet(b);
  const all = M.chairsTo(b), to = byMail ? all.filter(l => l.email) : all, left = all.filter(l => !to.includes(l)), made = [], todo = M.askTodo(b.raw); if (!to.length) stop(`The Legislature has not named the chair of ${M.place(b)} yet, so there is nobody to ask.`);
  try { for (const l of to) made.push(await addNote(legRow(l.id), b.id, said('asked', l.name, b, b.code, vote), { answer: 'asked', committee: b.code })); if (todo && !left.length) await DB.updateTodo(b.id, todo.id, { done: true }); }
  catch (x) { for (const r of made) await dropNote(r).catch(() => {}); throw x; }
  const m = own().mailed[j.id]; delete own().mailed[j.id]; saveMine(); saveStore();
  return Object.assign(e, { more: left.length > 0, on: `a:${b.id}`, say: `${b.number}, ${vote ? 'vote' : 'hearing'} asked for${left.length ? `. ${M.list(left.map(l => l.name))} has no email here, so that is still to ask` : ''}`, back: async () => { for (const r of made) await dropNote(r); if (todo && !left.length) await DB.updateTodo(b.id, todo.id, { done: false }); if (m) { own().mailed[j.id] = m; saveMine(); } saveStore(); } });
}
/** One email may ask about several bills of the same chair. They are written down together and taken back together; if one does not go through, none does. */
async function askAll(j, e) {
  const byMail = M.mailed(j.id) && M.reach(j).email.length > 0, l = M.withIt(j), got = [], names = l.map(x => x.bill), undo = async () => { for (const x of got.slice().reverse()) await x.back(); };
  if (l.length < 2) return ask(j, e); try { for (const x of l) got.push(await ask(x, {}, byMail)); } catch (x) { await undo().catch(() => {}); throw x; }
  const was = (own().also || {})[j.id] || null; if (was) delete own().also[j.id]; saveMine(); return Object.assign(e, { more: got[0].more, on: got[0].on, say: `Hearings asked for on ${M.list(names)}${got[0].more ? `. ${got[0].say.split('. ').slice(1).join('. ')}` : ''}`, back: async () => { await undo(); if (was) { (own().also = own().also || {})[j.id] = was; saveMine(); } } });
}
export const also = (id, other) => { const o = own().also = own().also || {}, on = M.withIt(job(id)).some(x => x.id === other), l = o[id] && !Array.isArray(o[id]) ? o[id] : {}; o[id] = { ...l, [other]: !on }; const m = own().mailed[id]; if (m && m.ids) m.ids = on ? m.ids.filter(x => x !== other) : m.ids.concat(other); saveMine(); return !on; };
/** The email was opened, and it names these bills. Whether it was sent, only the person knows, so the job asks. */
export const mailed = (id, on) => { if (on === false) delete own().mailed[id]; else own().mailed[id] = { at: Date.now(), kind: job(id)?.kind, ids: M.mailed(id) && own().mailed[id].ids || (job(id) ? M.withIt(job(id)).map(x => x.id) : [id]) }; saveMine(); M.refresh('own'); };

/** Sent for approval, and something in it still has to change: it is yours to finish again, and leaves the approver's list. */
export async function recall(id) {
  const j = job(id), b = j.b; if (!M.canRecall(j)) stop(`${b.number}: somebody has it already, so it cannot be taken back. Ask them to send it back.`); await still(j); const was = kept(j.d), second = j.kind === 'second', had = second ? heard(j, 'second_review_requested').replace(/^Taken back\.? ?/, '') : '';
  await step(j, 'withdraw'); saveStore(); const left = mark(j); return { bill: b.number, on: `d:${j.d.id}`, say: `${b.number} is yours to finish again${second ? `. It has to be approved again${had ? `. ${had}` : ''}` : ''}`, back: second && !DEMO ? null : async () => { await mineYet(j, left); if (DEMO) restore(j.d, was); else await step(j, 'submit'); saveStore(); } };
}
/** Marked as filed, and it was not: the letter is approved and to file again, while there is still time before its hearing. */
export async function unfile(id) {
  const x = M.pastLetter(id); if (!x) stop('This testimony is not marked as filed any more.'); const b = M.bill(x.bill), d = x.past.draft, j = { b, d, bill: b.number }, url = d.filed_url || null, was = kept(d), own = (!d.filed_by || d.filed_by === meId()) && M.dayOf(x.past.t) === 0; if (!M.canUnfile(b, x.past)) stop(`${b.number}: only whoever filed it, its lead or an admin can change this, and only until the hearing.`);
  if (!DEMO) { const l = await DB.reloadDrafts(b.id), f = l.find(y => y.id === d.id); if (!f || f.status !== 'filed') stop(`${b.number}: somebody changed this a moment ago. It is not marked as filed any more.`); }
  await step(j, 'unfile'); saveStore(); const left = mark(j); return { bill: b.number, on: `d:${d.id}`, say: `${b.number} is still to file`,
    // Marking it again on the real tracker writes today's name and time on it, so that is offered only to whoever marked it today.
    back: !DEMO && !own ? null : async () => { await mineYet(j, left); if (DEMO) restore(d, was); else await nice(DB.transition(b.id, d.id, 'file', null, url)); saveStore(); } };
}

// ---------- whose it is ----------
export async function begin(id) { const j = job(id); if (!can.begin) return null; const was = store.begun[id] || null; store.begun[id] = { kind: j.kind, by: meId() }; saveStore(); return { bill: j.bill, on: `d:${j.d?.id || id}`, say: `${j.bill} is with you now`, back: async () => { if (was) store.begun[id] = was; else delete store.begun[id]; saveStore(); } }; }
/** while others still read your letter: who files it when it comes back. Practice only; on the real tracker it comes back to whoever sent it. */
export async function fileNext(id, who) { const j = job(id), k = 'next:' + j.d.id, was = store.given[k] || null, to = idOf(who); if (to === meId()) delete store.given[k]; else store.given[k] = { kind: 'file', to, by: meId() }; saveStore(); return { bill: j.bill, on: `d:${j.d.id}`, say: to === meId() ? `You file ${j.bill}` : `${who} files ${j.bill} when it is approved`, back: async () => { if (was) store.given[k] = was; else delete store.given[k]; saveStore(); } }; }
/** can this job be handed over? On the real tracker a letter is with whoever leads the bill, and approving is with whoever may approve. */
export const canGive = j => j.kind !== 'no' && (can.give || M.asking(j) || j.kind === 'position' || (j.kind === 'write' && !j.d?.submitted_by));
/** A teammate's job, done by you. Practice: it is yours now. The real tracker has no place to say so, so it stands in both your lists, and the line says that. */
export async function take(id) {
  const j = job(id), was = M.holder(j); if (!M.canTake(j)) stop(`${j.bill}: this one cannot be taken over.`); const e = { job: id, bill: j.bill, kind: 'take', on: `d:${j.d?.id || id}` };
  // The admin's: the whole bill, and whoever takes it leads it. Testimony the admin sent themself would still come back to them, so that job is taken on as well.
  if (M.adminJob(j)) { const l = await lead(j.bill, M.me(), true), sent = j.d?.submitted_by && j.ids.includes(j.d.submitted_by) && /^(fix|file|late)$/.test(j.kind), g = !sent ? null : can.give ? await give(id, M.me()) : null, o = own();
    if (sent && !g) { (o.cover = o.cover || {})[id] = j.kind; saveMine(); }
    return { ...e, ...l, back: async () => { if (g) await g.back(); else if (sent) { delete own().cover?.[id]; saveMine(); } await l.back(); } }; }
  if (can.give) { const g = await give(id, M.me()); return { ...e, say: `${j.bill} is with you now`, back: g.back }; }
  const o = own(); (o.cover = o.cover || {})[id] = j.kind; saveMine(); return { ...e, say: `${j.bill} is in your Next Up on this device. ${was} still ${/ or /.test(was) ? 'have' : 'has'} it too`, back: async () => { delete own().cover[id]; saveMine(); } };
}
export async function give(id, who) {
  const j = job(id), to = idOf(who), e = { finish: true, job: id, bill: j.bill, kind: 'give', on: `d:${j.d?.id || id}`, done: `Given to ${who}`, say: `${j.bill} given to ${who}` };
  if (can.give) { const was = store.given[id] || null, had = store.begun[id] || null; store.given[id] = { kind: j.kind, to, by: meId() }; delete store.begun[id]; saveStore(); return Object.assign(e, { say: `${e.say}. ${who === M.me() ? 'It is' : `${who} sees it`} in ${who === M.me() ? 'your ' : ''}Next Up`, back: async () => { if (was) store.given[id] = was; else delete store.given[id]; if (had) store.begun[id] = had; saveStore(); } }); }
  if (M.asking(j)) {
    await holdsYet(j.b); await askedYet(j.b); const chairs = M.chairsOf(j.b).map(x => M.legislator(x)), name = chairs.length > 1 ? 'the chairs' : chairs[0]?.name || 'the chair', due = ymd(Math.max(now(), (j.team ?? j.cap) - 48)); let t = M.askTodo(j.b.raw); const prev = t && { assignee_id: t.assignee_id, due_date: t.due_date }, word = told(who, 'given', 'todo');
    if (!t) { await DB.addTodo(j.b.id, `Ask ${name} for a hearing on ${j.b.raw.bill_number} (${j.b.code})`); t = (db.todos[j.b.id] || []).at(-1); } try { await DB.updateTodo(j.b.id, t.id, { assignee_id: to, due_date: due }); } catch (x) { if (!prev) await DB.deleteTodo(j.b.id, t.id).catch(() => {}); throw x; }
    return Object.assign(e, { say: `${e.say}${word}`, gone: word && !DEMO ? already(who) : null, back: async () => {
      if (!DEMO) { const { data, error } = await db.supa.from('bill_todos').select('assignee_id,due_date,done').eq('id', t.id).maybeSingle(); if (error) throw error; if (!data || data.done || data.assignee_id !== to || (data.due_date || null) !== due) stop(`${j.bill}: ${data?.done ? 'it was done' : data && data.assignee_id === to ? 'somebody changed its day' : 'somebody gave it to somebody else'} since. It was not taken back.`); }
      if (prev) await DB.updateTodo(j.b.id, t.id, prev); else await DB.deleteTodo(j.b.id, t.id); } });
  }
  const l = await lead(j.bill, who); return Object.assign(e, { say: `${who} leads ${j.bill} now, and ${j.kind === 'position' ? 'chooses our side' : 'has its testimony'}`, back: l.back, gone: l.gone });
}
/** Nobody leads it: whoever is chosen does, and what is due on it is theirs. */
export async function assign(id, who) { const j = job(id); if (j.kind !== 'assign') stop(`${j.bill} has a lead now.`); const l = await lead(j.bill, who), you = who === M.me(); return { ...l, finish: true, job: id, kind: 'assign', done: `${you ? 'You lead' : `${who} leads`} it`, say: `${you ? 'You lead' : `${who} leads`} ${j.bill} now` }; }
// Any number of people can lead a bill in the practice copy. The tracker holds one: taking it, or handing it over, replaces whoever had it.
const alike = (a, b) => a.slice().sort().join() === b.slice().sort().join(), leadRows = async b => { const { data, error } = await db.supa.from('bill_assignments').select('advocate_id').eq('bill_id', b.id); if (error) throw error; return (data || []).map(r => r.advocate_id); };
/** who leads it, written whole. When only half of it went through, that is what is said. */
const putLeads = async (b, l) => { try { await DB.setOwner(b.id, l[0] || null); } catch (x) { if (/new owner was added/.test(x.message || '')) stop(`${nameOfId(l[0])} leads ${b.number} now, but whoever led it before could not be taken off. Try again.`); throw x; }
  if (l.length > 1) { const { error } = await db.supa.from('bill_assignments').upsert(l.slice(1).map(x => ({ bill_id: b.id, advocate_id: x, is_lead: true })), { onConflict: 'bill_id,advocate_id', ignoreDuplicates: true }); if (error) throw error; db.assignments[b.id] = l.slice(); } };
const leadsBack = async (b, left, was) => { const l = await leadRows(b); if (!alike(l, left)) { db.assignments[b.id] = l; stop(`${b.number}: ${l.length ? `${M.list(l.map(nameOfId))} took the lead` : 'its lead was taken off'} since. It was not taken back.`); } await putLeads(b, was); };
const leadsNow = async b => { if (!DEMO) { const l = await leadRows(b), had = b.leadIds; if (!alike(l, db.assignments[b.id] || [])) { db.assignments[b.id] = l; stop(`${b.number}: ${l.length ? `${M.list(l.map(nameOfId))} took the lead` : 'it has no lead any more, since'} a moment ago. Nothing was changed.`); } return had; } return b.leadIds; };
const setLeadsHere = (b, l) => { db.assignments[b.id] = l; saveStore(); };
// instead: whoever leads it now hands it over. Otherwise, where several can lead, they lead it together.
const mayLead = b => { if (!M.mayLead(b)) stop(`${b.number}: only ${M.covers().join(', ').replace(/, ([^,]*)$/, ' or $1')} can take it over from ${M.list(b.leads)}.`); };
export async function lead(n, who, instead) {
  mayLead(M.bill(n)); const b = M.bill(n), id = idOf(who || M.me()), was = (await leadsNow(b)).slice(), you = id === meId(), too = can.leads && was.length && !instead;
  if (can.leads) { const f = db.follows.has(b.id); setLeadsHere(b, instead ? [id] : was.concat(id)); return { bill: n, led: true, on: `l:${b.id}`, say: `${you ? 'You lead' : `${who} leads`} ${n}${too ? ' too' : was.length ? `, not ${M.list(was.map(nameOfId))}` : ''}`, back: async () => { setLeadsHere(b, was); if (f) db.follows.add(b.id); } }; }
  await putLeads(b, [id]); return { bill: n, led: true, on: `l:${b.id}`, say: `${you ? 'You lead' : `${who} leads`} ${n}${was.length ? `, not ${M.list(was.map(nameOfId))}` : ''}`, gone: DEMO || you ? null : already(who), back: () => leadsBack(b, [id], was) };
}
export async function unlead(n, who) {
  mayLead(M.bill(n)); const b = M.bill(n), id = idOf(who || M.me()), was = (await leadsNow(b)).slice(), you = id === meId(), rest = was.filter(x => x !== id), say = `${you ? 'You no longer lead' : `${who} no longer leads`} ${n}`;
  if (can.leads) { setLeadsHere(b, rest); return { bill: n, led: true, on: `l:${b.id}`, say, back: async () => setLeadsHere(b, was) }; }
  await putLeads(b, rest); return { bill: n, led: true, on: `l:${b.id}`, say: rest.length ? say : `${say}. It has no lead now`, gone: DEMO || you ? null : already(who), back: () => leadsBack(b, rest, was) };
}
export async function follow(n, on) { const b = M.bill(n), set = async v => { await DB.follow(b.id, v); const l = db.followersBy[b.id] = (db.followersBy[b.id] || []).filter(x => x !== meId()); if (v) l.push(meId()); saveStore(); }; await set(on); return { bill: n, on: `f:${b.id}`, say: on ? `You follow ${n}` : `You no longer follow ${n}`, back: () => set(!on) }; }
/** A word to whoever has it: a message on the bill that names them, which reaches them the way they chose. */
/** Who of us will be in the room, the same line Staff v6 keeps. A sitting can be several rows (one to a bill): to go is to be on one of them, not to go is to be on none. */
export async function going(h, on) {
  const rows = on ? [h.rows[0].id] : h.rows.map(r => r.id).filter(r => (db.attend?.[r] || []).includes(meId())), set = async v => { for (const r of rows) await DB.attend(r, v); };
  await set(!!on); return { on: `att:${h.id}`, say: on ? 'You are going' : 'You are not going', back: () => set(!on) };
}
export const nudgedBy = who => how(who, 'chat');
/** the words of a nudge. They are shown before it goes, and these are what goes. */
export const nudgeSays = (j, to) => { const who = to || M.others(j)[0], a = M.personOf(who); return `@${String(a?.full_name || who).split(' ')[0]} ${j.kind === 'approve' && j.d?.submitted_by === meId() ? 'please approve my testimony' : M.lowTitle(j)}: ${j.bill}, ${j.b.name}. ${M.left(j.cap)}.`.replace(/\.\.$/, '.'); };
export async function nudge(id, to) { const j = job(id), who = to || M.others(j)[0], m = await DB.sendMessage(j.b.id, nudgeSays(j, who)), was = store.nudged[id]; store.nudged[id] = { kind: j.kind, who: (was?.kind === j.kind ? was.who : []).concat(idOf(who)) }; saveStore(); return { job: id, bill: j.bill, on: `m:${m.id}`, say: nudgedBy(who) ? `${who} was sent a message about ${j.bill}` : `Your message to ${who} is on ${j.bill}. Their alerts for messages are off`, back: DEMO ? async () => { await DB.deleteMessage(m); if (was) store.nudged[id] = was; else delete store.nudged[id]; saveStore(); } : null }; }
export const open = id => M.pick(id);
// A line is set aside whole: its other bills do not come up in its place.
export function notNow(id) { const o = own(), j = job(id), was = o.put.slice(), all = M.lineOfJob(id).map(x => x.id), ids = all.length ? all : [id]; o.put = o.put.filter(x => !ids.includes(x)).concat(ids); saveMine(); return { notNow: true, job: id, bill: j.bill, on: 'put', say: `${j.bill}, not now`, back: async () => { o.put = was; saveMine(); } }; }

// ---------- no testimony this time ----------
// A message on the bill in fixed words (build.js reads them back), sent the way every message is. Undo takes the message back.
const hearingRow = id => (db.hearings || []).find(h => String(h.id) === String(id)) || (db.draftHearings || {})[id] || stop('That hearing is not there any more.');
async function noneNote(n, rowId, words, more) {
  const b = M.bill(n), h = hearingRow(rowId), m = await DB.sendMessage(b.id, `${words}: ${M.spotSay(h)}.${more ? ` ${more}` : ''}`); saveStore();
  return { bill: n, on: `t:${b.id}:${h.id}`, back: async () => { await DB.deleteMessage(m); saveStore(); } };
}
export async function noTestimony(n, rowId, why) {
  const b = M.bill(n), h = hearingRow(rowId), had = M.noTestimony(n, h); if (had) stop(`${n}: ${had.who} already said so. Nothing was changed.`);
  await leadsNow(b); if (!M.isLead(b)) stop(`${n}: only the person who leads it can decide this. ${b.leads.length ? M.leadSays(b) : 'Nobody leads it yet'}. Nothing was changed.`);
  const e = await noneNote(n, rowId, M.NONE, String(why || '').replace(/\s+/g, ' ').trim()), j = M.jobsFor(n).find(x => x.kind === 'write' && x.h && x.h.committee === h.committee && x.h.scheduled_at === h.scheduled_at);
  return Object.assign(e, { finish: true, kind: 'none', job: j?.id || `new-${b.id}`, done: 'No testimony this time', say: `${n}: no testimony this time` });
}
export async function writeAfterAll(n, rowId) { return Object.assign(await noneNote(n, rowId, M.AFTER), { say: `${n}: the testimony is to be written after all` }); }

// ---------- a bill's own facts ----------
async function field(n, patch, say, waits) {
  const b = M.bill(n), key = Object.keys(patch)[0], base = { [key]: b.raw[key] ?? null }, r = await DB.saveBillFields(b.id, patch, base); if (r.conflicts.length) stop(`${n}: somebody changed this to “${waits.theirs(r.conflicts[0].theirs)}” a moment ago. Nothing was changed.`); saveStore();
  const held = (r.held || []).length; return { bill: n, on: `${key}:${b.id}`, held, say: held ? `${n}: ${waits.held}` : say, back: held ? null : async () => { const x = await DB.saveBillFields(b.id, base, patch); if (x.conflicts.length) stop(`${n}: somebody changed this to “${waits.theirs(x.conflicts[0].theirs)}” since. It was not taken back.`); saveStore(); } };
}
const says = v => M.POSITION[v == null ? null : POS[v]];
export async function position(n, p) {
  const b = M.bill(n), was = b.position, e = await field(n, { position: p == null ? null : ROW[p] }, `${n} is now “${M.POSITION[p]}”`, { theirs: says, held: `“${M.POSITION[p]}” waits for an admin to say yes` }), wrote = []; if (!e.held && can.words) M.jobsFor(n).filter(j => j.d && !j.ready && !(j.d.id in store.wrote) && was != null).forEach(j => { store.wrote[j.d.id] = was; wrote.push(j.d.id); }); Object.keys(store.wrote).forEach(k => { if (store.wrote[k] === p && (db.drafts[b.id] || []).some(d => d.id === k)) delete store.wrote[k]; }); saveStore();
  if (e.back) { const back = e.back; e.back = async () => { await back(); wrote.forEach(k => delete store.wrote[k]); saveStore(); }; } return Object.assign(e, { chose: true });
}
export const rename = (n, name) => field(n, { nickname: name || null }, `${n} is now “${name}”`, { theirs: v => v || 'no short name', held: `the name “${name}” waits for an admin to say yes` });

// ---------- a bill joins our list, or leaves it again ----------
// The tracker makes whoever adds it its lead, so somebody has it from the first day. It has no position until somebody chooses one, and it is private to the team until then.
export async function track(n, raw, o) {
  if (!raw) stop('That bill is not in the tracker.'); if (M.bills().some(b => b.id === raw.id)) return null;
  // Bill numbers start again every session: the row is read again, so what is added is the bill that was on the screen.
  if (!DEMO) { const { data, error } = await db.supa.from('bills').select('id,bill_number,session_year').eq('id', raw.id).maybeSingle(); if (error) throw error; if (!data || M.spaced(data.bill_number) !== String(n).replace(/ of \d+$/, '') || +data.session_year !== +(String(n).match(/ of (\d+)$/) || [, SESSION_YEAR])[1]) stop(`${n} is not the bill that was looked up. Nothing was added. Search for it again.`); }
  const lead = (o || {}).leadId || meId(); await DB.triageTrackTeam(raw, { position: null, ...(o || {}), leadId: lead }); if (DEMO) { store.added[raw.id] = 1; delete store.removed[raw.id]; } saveStore();
  return { bill: n, sorted: true, on: `t:${raw.id}`, say: `${n} is on our list. ${lead === meId() ? 'You lead it' : `${nameOfId(lead)} leads it`}`, back: async () => { const r = await DB.triageTrackTeamUndo(raw); if (r && r.undone === false) stop(`${n} has changed since. It stays on the list.`); delete store.added[raw.id]; saveStore(); } };
}

export async function untrack(n) {
  const b = M.bill(n) || stop('That bill is not on our list.'), raw = b.raw; if (!M.canDrop(n)) stop(`${n} has testimony on its way, or the public can see it. It stays on the list.`);
  if (!DEMO) { const r = await DB.billNow(b.id, ['is_public', 'tracked']), l = await DB.reloadDrafts(b.id); if (r) Object.assign(raw, r); if (raw.is_public || l.some(d => !/^(draft|cancelled)$/.test(d.status))) stop(`${n}: ${raw.is_public ? 'the public can see it now' : 'it has testimony on its way now'}. It stays on the list.`); if (r && r.tracked === false) stop(`${n} was taken off our list already.`); }
  const hs = (db.hearings || []).filter(h => h.bill_id === raw.id);
  await DB.untrack(raw.id); if (DEMO) { store.removed[raw.id] = 1; delete store.added[raw.id]; } saveStore();
  return { bill: n, on: `t:${raw.id}`, say: `We do not track ${n} any more`, back: async () => {
    if (!DEMO) { const { error } = await db.supa.from('bills').update({ tracked: true }).eq('id', raw.id); if (error) throw error; }
    delete store.removed[raw.id]; if (!db.bills.some(x => x.id === raw.id)) db.bills.push(raw); db.hearings.push(...hs.filter(h => !db.hearings.some(x => x.id === h.id))); saveStore(); } };
}

// ---------- which issue it is on ----------
// Putting a bill on an issue can do two more things (migration 091): the issue's owner leads a bill nobody leads, and a bill with no
// talking points gets a copy of the issue's. Both are said when they happen, and Undo takes them back too.
const sameSet = (a, b) => a.slice().sort().join() === b.slice().sort().join();
const issuesOn = b => db.billIssues.filter(x => x.bill_id === b.id).map(x => x.issue_id), wordsNow = raw => ({ talking_points: raw.talking_points || null, talking_points_edited_at: raw.talking_points_edited_at || null }), samePoints = (a, b) => JSON.stringify(a.talking_points || []) === JSON.stringify(b.talking_points || []);
/** the bill's issues, leads and talking points as the tracker has them now, put on the page */
async function readIssues(b) {
  if (!DEMO) {
    const [a, l, r] = await Promise.all([db.supa.from('bill_issues').select('bill_id,issue_id,added_via').eq('bill_id', b.id), leadRows(b), db.supa.from('bills').select('talking_points,talking_points_edited_at').eq('id', b.id).maybeSingle()]);
    if (a.error) throw a.error; if (r.error) throw r.error;
    db.billIssues = db.billIssues.filter(x => x.bill_id !== b.id).concat(a.data || []); db.assignments[b.id] = l; if (r.data) Object.assign(b.raw, r.data);
  }
  return { issues: issuesOn(b), leads: (db.assignments[b.id] || []).slice(), words: wordsNow(b.raw) };
}
export async function moveIssue(n, to) {
  const b = M.bill(n) || stop('That bill is not on our list.'), from = b.issues[0] || null, iss = to ? (db.issues || []).find(x => x.id === to && !x.archived_at) || stop('That issue is not there any more.') : null;
  if ((from?.id || null) === (to || null)) return null;
  const shown = issuesOn(b), via = db.billIssues.find(x => x.bill_id === b.id && x.issue_id === from?.id)?.added_via, was = await readIssues(b);
  if (!sameSet(shown, was.issues)) stop(`${n}: somebody changed its issue a moment ago. Nothing was changed.`);
  const added = !!to && !was.issues.includes(to);
  try { if (added) await DB.setBillIssue(b.id, to, true); if (from) await DB.setBillIssue(b.id, from.id, false); }
  catch (x) { if (added) await DB.setBillIssue(b.id, to, false).catch(() => {}); db.assignments[b.id] = was.leads; Object.assign(b.raw, was.words); await readIssues(b).catch(() => {}); throw x; }
  const left = await readIssues(b).catch(() => ({ issues: issuesOn(b), leads: (db.assignments[b.id] || []).slice(), words: wordsNow(b.raw) })); saveStore();
  const led = added && !sameSet(was.leads, left.leads) && left.leads[0], copied = added && !samePoints(was.words, left.words);
  const e = { bill: n, on: `bi:${b.id}`, say: [iss ? `${n} is on “${iss.name}” now` : `${n} is off “${from.name}”. It has no issue now`, led ? `${led === meId() ? 'You lead' : `${nameOfId(led)} leads`} it, since nobody did` : '', copied ? `It got the issue’s talking points${isLiveBill(b.raw) ? ', and the public page shows them' : ''}` : ''].filter(Boolean).join('. ') };
  e.back = async () => {
    const now = await readIssues(b); if (!sameSet(now.issues, left.issues) || !sameSet(now.leads, left.leads) || !samePoints(now.words, left.words)) stop(`${n} has changed since. It was not taken back.`);
    if (from) await DB.setBillIssue(b.id, from.id, true, { via }); if (added) await DB.setBillIssue(b.id, to, false);
    // Putting the old issue back can hand out a lead or points again, so both are set last, to what they were.
    const mid = await readIssues(b);
    if (!sameSet(mid.leads, was.leads)) { if (DEMO) db.assignments[b.id] = was.leads.slice(); else await putLeads(b, was.leads); }
    if (!samePoints(mid.words, was.words)) { if (DEMO) Object.assign(b.raw, was.words); else { const held = await DB.updateBill(b.id, was.words); if ((held || []).length) e.gone = 'The talking points it got stay until an admin says yes'; } }
    saveStore();
  };
  return e;
}

// ---------- legislators ----------
// A note of a talk: what was said, when, and on which bill. promised: a chair said there will be a hearing (true, or the day they named), so nobody asks twice.
export async function note(t) {
  const l = M.legislator(t.leg), b = t.bill ? M.bill(t.bill) : null, code = b && b.at.length ? b.code : null, vote = b && stands(b) === 'heard', yes = !!t.promised, no = !!t.refused, dayNamed = t.promised > 0 && t.promised !== true ? t.promised : null;
  // What somebody wrote themselves stays as they wrote it: “only if we keep it short” never becomes a flat promise. The sentence is ours only when they wrote none.
  const words = l => t.text ? [t.text, yes && dayNamed != null ? `(${date(dayNamed)})` : ''].filter(Boolean).join(' ') : yes ? said('will_schedule', l.name, b, code, vote).replace(/\.$/, dayNamed != null ? `, on ${date(dayNamed)}.` : '.') : no ? said('said_no', l.name, b, code, vote) : '', made = [];
  const opts = { metOn: t.at != null && dayOf(t.at) < 0 ? ymd(t.at) : null, ...(t.issueId ? { issueId: t.issueId } : {}), ...(yes || no ? { answer: yes ? 'will_schedule' : 'said_no', committee: code } : {}) };
  // Who said it is the one it is written on. Both chairs only when whoever writes it down says both did.
  const to = t.legs || [String(t.leg)]; try { for (const id of to) { const r = await addNote(legRow(id), b ? b.id : null, words(t.legs ? M.legislator(id) : l), opts); if (DEMO && t.who) { r.advocate_id = idOf(t.who) || r.advocate_id; if (!(db.demoNotes || []).includes(r)) (db.demoNotes = db.demoNotes || []).unshift(r); } made.push(r); } }
  catch (x) { for (const r of made) await dropNote(r).catch(() => {}); throw x; }
  const was = b && store.promised[b.id]; if (b && yes) { if (dayNamed != null) store.promised[b.id] = toMs(dayNamed); else delete store.promised[b.id]; } saveStore();
  return { bill: b ? b.number : undefined, note: String(made[0].id), on: `n:${made[0].id}`, say: t.text && b && (yes || no) ? `Note saved on ${l.name}: ${yes ? `will h${vote ? 'old a vote on' : 'ear'}` : 'said no to'} ${b.number}` : yes ? `${b.number}: ${made.length > 1 ? 'both chairs' : l.name} promised a ${vote ? 'vote' : 'hearing'}${dayNamed != null ? ` for ${date(dayNamed)}` : ''}` : `Note saved on ${l.name}${b ? `, about ${b.number}` : ''}`, back: async () => { for (const r of made) await dropNote(r); if (b && yes) { if (was) store.promised[b.id] = was; else delete store.promised[b.id]; } saveStore(); } };
}
export async function editNote(id, t) { const n = M.state().notes.find(x => x.id === String(id)) || stop('That note is not there any more.'), r = n.raw, was = { body: r.body, met_on: r.met_on ?? null, bill_id: r.bill_id ?? null }, patch = { body: t.text }; if (t.at != null) patch.met_on = ymd(t.at); if ('bill' in t) patch.bill_id = t.bill ? M.bill(t.bill).id : null; const put = async p => { await DB.updateLegNote(r.id, p); Object.assign(r, p); saveStore(); }; await put(patch); return { note: String(id), on: `n:${id}`, say: 'Note changed', back: () => put(was) }; }
export async function dropNoteOf(id) { const n = M.state().notes.find(x => x.id === String(id)) || stop('That note is not there any more.'); await dropNote(n.raw); saveStore(); return { on: `n:${id}`, say: 'Note taken off', back: DEMO ? async () => { (db.demoNotes = db.demoNotes || []).unshift(n.raw); saveStore(); } : null }; }
const SAYS = { 2: 'yes', 1: 'leaning_yes', 0: 'unknown', '-1': 'leaning_no', '-2': 'no' };
export async function stance(n, leg, v) { const b = M.bill(n), l = M.legislator(leg), was = M.stance(n, leg)?.v || 0; if (was === v) return null;
  // Read again first: a teammate may have written a stand, or a note beside it, since this page was opened.
  const same = async (x, end) => { if (DEMO) return; const { data, error } = await db.supa.from('legislator_stances').select('*').eq('bill_id', b.id).eq('legislator_id', legRow(leg)).maybeSingle(); if (error) throw error; const i = db.stances.findIndex(s => s.bill_id === b.id && String(s.legislator_id) === String(leg)); if (data) { if (i < 0) db.stances.push(data); else db.stances[i] = data; } const s = data?.stance || 'unknown'; if (s !== SAYS[x]) { const k = Object.keys(SAYS).find(z => SAYS[z] === s); stop(`${data?.updated_by && data.updated_by !== meId() ? nameOfId(data.updated_by) : 'Somebody'} wrote “${M.STANCE[k] || s}” for ${l.name} ${end}`); } };
  await same(was, 'a moment ago. Nothing was changed.'); const set = async x => { await DB.setStance(b.id, legRow(leg), { stance: SAYS[x] }); if (DEMO) store.stands[`${b.id}|${leg}`] = db.stances.find(s => s.bill_id === b.id && String(s.legislator_id) === String(leg)); saveStore(); }; await set(v); return { bill: n, leg, on: `s:${n}|${leg}`, say: `${l.name}, ${M.STANCE[v].toLowerCase()} on ${n}`, back: async () => { await same(v, 'since. It was not taken back.'); await set(was); } }; }

// ---------- what the team tells one another ----------
// The tracker sends a message to the people on the bill as soon as it is written, so taking it off the bill does not call it back.
const OUT = 'Taken off the bill. People may already have it';
export async function tell(n, text) { const b = M.bill(n), m = await DB.sendMessage(b.id, text), to = M.namedIn(text).filter(p => p !== M.me()); saveStore(); return { bill: n, message: String(m.id), on: `m:${m.id}`, say: to.length ? DEMO || to.every(p => how(p, 'chat')) ? `${M.list(to)} will see it` : `Your message is on ${n}. ${M.list(to.filter(p => !how(p, 'chat')))} ${to.filter(p => !how(p, 'chat')).length > 1 ? 'have' : 'has'} alerts for messages off` : `Message left on ${n}`, gone: DEMO ? '' : OUT, back: async () => { await DB.deleteMessage(m); saveStore(); } }; }
export async function untell(id) { const t = M.state().messages.find(x => x.id === String(id)) || stop('That message is not there any more.'); await DB.deleteMessage(t.raw); saveStore(); return { bill: t.bill, on: `m:${id}`, say: DEMO ? 'Message taken back' : OUT, back: DEMO ? async () => { (db.messages[t.billId] = db.messages[t.billId] || []).push(t.raw); saveStore(); } : null }; }
export async function seen(n) { const l = M.unread().filter(t => t.bill === n); if (!l.length) return; await DB.markChatSeen(l[0].billId).catch(() => {}); if (DEMO) (store.read[`chat-${l[0].billId}`] ||= {})[meId()] = l[0].raw.created_at; saveStore();      // the practice copy forgets what was read at each new stop, unless its own store has it
  M.refresh('own'); }

// ---------- issues: the team's own talking points, in the order they are said (five at most, 200 letters each: the database's rule) ----------
export const POINTS = { most: 5, long: 200 }, WAITS = 'It waits for an admin to say yes';
/** The tracker keeps one waiting list for each bill or issue, and a new one takes its place. So a point from anyone but an admin joins the list that waits already, or the first would be lost without a word. */
// The tracker writes these six words with their ʻokina as it saves (migration 139). They are written so before they are sent: what is stored is then what was sent, and nobody takes the difference for a teammate's change.
const OKINA = { Hawaii: 'Hawaiʻi', Oahu: 'Oʻahu', Kauai: 'Kauaʻi', Molokai: 'Molokaʻi', Waianae: 'Waiʻanae', Pomaikai: 'Pōmaikaʻi' };
export const okina = t => String(t).replace(/(?<![\p{L}\p{N}_])(Hawaii|Oahu|Kauai|Molokai|Waianae|Pomaikai)(?![\p{L}\p{N}_])/gu, w => OKINA[w]);
const waitingList = async (kind, id) => { if (db.me?.is_admin) return null; if (!DEMO) await DB.publicChanges().catch(() => {}); return heldFor(kind, id)?.fields?.talking_points?.slice() || null; };
async function points(name, say, fn, adds) {
  const i = (db.issues || []).find(x => x.name === name) || stop('That issue is not there any more.'), seen = (i.talking_points || []).slice(), alikeTo = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
  // The whole list is written at once, so it is read again first. A new point joins whatever is there now; to change one, it must still be the one that was shown.
  const nowPoints = async () => { if (DEMO) return (i.talking_points || []).slice(); const { data, error } = await db.supa.from('issues').select('talking_points').eq('id', i.id).maybeSingle(); if (error) throw error; return (data?.talking_points || []).slice(); };
  const was = await nowPoints(); if (!alikeTo(was, seen)) { i.talking_points = was; if (!adds) stop(`${name}: a teammate changed the talking points. You see them as they are now, and nothing else was changed.`); }
  // The yes to a waiting list puts that whole list in place. So an admin answers it first, and anyone else's list starts from it, with what came onto the page since.
  if (db.me?.is_admin) { if (!DEMO) await DB.publicChanges().catch(() => {}); if (heldFor('issue', i.id)?.fields?.talking_points) stop(`${name}: a teammate’s change to these points waits for your yes, in Staff\u00a0v6. Answer it first, or yours would be lost.`); }
  const waits = await waitingList('issue', i.id); if (waits && !adds) stop(`${name}: a new talking point waits for an admin. Once they have said yes or no, you can change the others.`);
  const old = waits ? heldFor('issue', i.id).before?.talking_points || [] : [], l = waits ? waits.concat(was.filter(t => !waits.includes(t) && !old.includes(t))) : was.slice(); fn(l); if (l.length > POINTS.most) stop(waits ? `${name} has ${POINTS.most} talking points already, with the ones that wait for an admin.` : `${name} has ${POINTS.most} talking points already. Take one off first.`);
  // From anyone but an admin the tracker may keep the change back without saying so, so it is read again: only what is there now is called added.
  const kept = async v => { if (DEMO || db.me?.is_admin) return false; const n = await nowPoints().catch(() => null); if (!n || alikeTo(n, v)) return false; i.talking_points = n; await DB.publicChanges().catch(() => {}); return true; };
  const put = async v => { const held = await DB.updateIssue(i.id, { talking_points: v }), back = await kept(v); saveStore(); return back || (held || []).length; }, held = await put(l);
  return { issue: name, on: `i:${i.id}`, say: held ? `${say}. ${WAITS}` : say, back: held ? null : async () => { const n = await nowPoints(); if (!alikeTo(n, l)) { i.talking_points = n; stop(`${name}: a teammate changed the talking points since. It was not taken back.`); } await put(was); } };
}
/** A point of the bill's own. On a bill the public sees, it shows there too; from anyone but an admin the tracker keeps it until an admin says yes. */
export async function addToBill(n, text) {
  const b = M.bill(n), r = b.raw, alikeTo = (x, y) => JSON.stringify(x || []) === JSON.stringify(y || []), on = r.talking_points_edited_at ?? null;
  const read = async () => { if (DEMO) return (r.talking_points || []).slice(); const { data, error } = await db.supa.from('bills').select('talking_points').eq('id', b.id).maybeSingle(); if (error) throw error; return (data?.talking_points || []).slice(); };
  const was = await read(), waits = await waitingList('bill', b.id), l = (waits || was).concat(okina(text)); if (l.length > POINTS.most) { r.talking_points = was; stop(waits ? `${n} has ${POINTS.most} talking points already, with the ones that wait for an admin.` : `${n} has ${POINTS.most} talking points already. Take one off first.`); }
  const kept = async v => { if (DEMO || db.me?.is_admin) return false; const x = await read().catch(() => null); if (!x || alikeTo(x, v)) return false; r.talking_points = x; await DB.publicChanges().catch(() => {}); return true; };
  const put = async (v, at) => { const held = await DB.updateBill(b.id, { talking_points: v.length ? v : null, talking_points_edited_at: at }), back = await kept(v); saveStore(); return back || (held || []).length; }, held = await put(l, new Date().toISOString());
  return { bill: n, on: `p:${b.id}`, say: `${n}, talking point added${held ? `. ${WAITS}` : isLiveBill(r) ? '. The public page shows it too' : ''}`, back: held ? null : async () => { const x = await read(); if (!alikeTo(x, l)) { r.talking_points = x; stop(`${n}: a teammate changed the talking points since. It was not taken back.`); } await put(was, on); } };
}
export const addPoint = (name, text) => points(name, 'Talking point added', l => l.push(okina(text)), true), editPoint = (name, i, text) => points(name, 'Talking point changed', l => { l[i] = okina(text); }), dropPoint = (name, i) => points(name, 'Talking point removed', l => l.splice(i, 1)), movePoint = (name, i, to) => points(name, to === 0 ? 'Moved to the top' : to < i ? 'Moved up' : 'Moved down', l => l.splice(to, 0, l.splice(i, 1)[0]));
