// staff8/issue_model.js · owner: the Issues builder (R-430 spec sections 1 and 8). What the Issues door and the issue page say, worked out
// from staff7's own Issues model (staff7/issues.js setFor, statesFor, sessionOf: the same sets, groups and counts as staff7) and the data
// layer's own facts. Functions only: nothing here draws a page or writes anything.
import { S, advocate } from '../staff6/data.js';
import { hearingAhead, stopOf, billRoute, roomName, wantsHearing, plainAction } from '../staff6/model.js';
import { setFor, statesFor, sessionOf, isDraftIssue, eCig, hearTxt, clean } from '../staff7/issues.js';
import { billsOfIssue, isAlive, isAmberRisk, riskDate, riskWhy, deadlineOf, amberWhy } from '../staff7/standing.js';
import { signalOf, clearedOf } from '../staff7/bill_cell.js';
import { placeOf } from '../staff7/place.js';
import { stoppedWhy, deadOrder } from '../staff7/issue_table.js';
import { dateWords, whenWords, daysTo, dayName } from '../staff7/words.js';
import { billName, billNo, first, cmteWords } from '../staff7/steps.js';
import { leadIds } from '../staff7/bill_words.js';
import { plainer } from '../staff7/bill_history.js';
import { CHAMBER_NAME } from '../stops.js';
// R-431: a new issue and its draft (R-398 piece 10) and an issue's edits, read through staff7's own helpers so the checklist here, Home's
// "Finish a new issue" and "Publish a new issue" steps (staff7/steps.js reads the same missingOf) and staff7's pages never disagree
import { checks, missingOf, billRows, closingLine, mayFill, mayRemove, doneCount } from '../staff7/issue_draft.js';
import { pointsOf, mayEditIssue } from '../staff7/issue_edit.js';
import { adminFirst, adminIsMe, adminWho, findClash, clashWords, NAME_MIN, NAME_MAX, DESC_MAX } from '../staff7/issue_new.js';

const HST = { timeZone: 'Pacific/Honolulu' };
const DAY = 864e5;
export const ymdOf = t => new Date(t).toLocaleDateString('en-CA', HST);
const clockOf = t => new Date(t).toLocaleTimeString('en-US', { ...HST, hour: 'numeric', minute: '2-digit' });
/** "and", never "&", in a committee's or a topic's name (spec section 1); an issue's name is HIPHI's own words, so it always says "e-cigarettes" (R-158, staff7's eCig). */
export const tidy = s => eCig(String(s ?? '')).replace(/\s&\s/g, ' and ');
// Who sees an issue's talking points (R-431 review STRUCT-1). The public issue page shows none (R-409 pick 10), but a bill put on
// the issue takes them when it has none (database trigger issue_bill_defaults, 091; staff6 setBillIssue in practice), and a
// bill's points reach the public in the testimony helper once the bill is public (pub/helper.js). One sentence, used everywhere.
export const ISSUE_POINTS_SEEN = 'The public site does not show them with the issue. A bill put on this issue gets them if it has none of its own, and the public sees a bill’s points once the bill is on the public site.';
export const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
/** "Mar 19": the date without its weekday. */
export const shortDate = d => dateWords(d).split(', ')[1] || dateWords(d);
const num = b => String(b.bill_number).replace(/\s/g, '');
export const byNum = (x, y) => num(x).localeCompare(num(y), 'en', { numeric: true });
const live = id => !!id && advocate(id)?.is_active !== false;
/** A person's first name, or "You". */
export const whoName = (id, me) => (me && id === me.id ? 'You' : first(advocate(id)));
export const issueName = i => tidy(i?.name || 'This issue');
/** A long issue name, cut at a word for "Back to ..." */
export const brief = (t, k = 26) => { t = String(t); if (t.length <= k) return t; const c = t.slice(0, k).replace(/\s+\S*$/, ''); return (c || t.slice(0, k)).replace(/[,;:.]+$/, '') + '…'; };

// ---------------------------------------------------------------------------------- whose issues: ?who= mine | everyone | <initials>
/** viewOf(q, me, people) -> { kind: 'mine'|'all'|'person', code (what ?who= says; '' for Mine), person, bad (initials nobody has) } */
export function viewOf(q, me, people) {
  const raw = String(q?.get('who') || '').trim().slice(0, 40), r = raw.toLowerCase();
  if (!raw || r === 'mine') return { kind: 'mine', code: '' };
  if (r === 'everyone' || r === 'all') return { kind: 'all', code: 'everyone' };
  const p = people.find(a => String(a.initials || '').toUpperCase() === raw.toUpperCase());
  if (!p) return { kind: 'mine', code: '', bad: raw };
  if (me && p.id === me.id) return { kind: 'mine', code: '' };
  return { kind: 'person', code: p.initials, person: p };
}
const s7who = v => (v.kind === 'all' ? { kind: 'all', code: 'all' } : v.kind === 'person' ? { kind: 'person', code: v.code, person: v.person } : { kind: 'mine', code: '' });
const qs = (v, extra = '') => { const q = new URLSearchParams(); if (v.code) q.set('who', v.code); const s = q.toString(); return s || extra ? `?${[s, extra].filter(Boolean).join('&')}` : ''; };
export const listHref = v => `#/issues${qs(v)}`;
export const sessionHref = v => `#/issues/session${qs(v)}`;
export const issueHref = (v, id) => `#/issue/${encodeURIComponent(id)}${qs(v)}`;
export const billHref = b => billRoute(b);
/** "Issues", "Kris’s issues", "Everyone’s issues": the list's title, and what Back calls it */
export const listTitle = v => (v.kind === 'all' ? 'Everyone’s issues' : v.kind === 'person' ? `${first(v.person)}’s issues` : 'Issues');

// ---------------------------------------------------------------------------------- the groups (staff7's six, in its order and with its counts)
// Spec section 1 names five; staff7 also keeps "Past committees" (Nate, 16 Nov: bills on the floor, in conference or with the Governor), so an
// issue there is never lost and every count matches staff7's issuesModel.
export const GROUPS = [['risk', 'At risk'], ['hearing', 'Hearing scheduled'], ['need', 'Needs a hearing'], ['cleared', 'Cleared the deadline'], ['past', 'Past committees'], ['stopped', 'Stopped this year']];
const byName = (x, y) => tidy(x.issue.name).localeCompare(tidy(y.issue.name), 'en', { numeric: true });
const whenKey = x => (['risk', 'hearing', 'need'].includes(x.k) ? x.st.at : null);
// staff7's order inside a group (its inGroup): the soonest date or hearing first, then by name
const inGroup = (rows, k) => rows.filter(x => x.k === k).sort((x, y) => { const a = whenKey(x), c = whenKey(y); return a == null || c == null ? byName(x, y) : (typeof a === 'string' ? String(a).localeCompare(String(c)) : a - c) || byName(x, y); });

/** listModel(view, me) -> { set, ses, rows, groups: [{ k, label, rows }], count, row (the session's next deadline row) }. rows: staff7's
 *  statesFor rows ({ issue, bills, k, st, second }), drafts left out, exactly as staff7's issuesModel counts them. */
export function listModel(view, me) {
  const set = setFor(s7who(view), me), ses = sessionOf(set);
  const rows = statesFor(set, ses).filter(x => !isDraftIssue(x.issue));
  const groups = GROUPS.map(([k, label]) => ({ k, label, rows: inGroup(rows, k) })).filter(g => g.rows.length);
  return { set, ses, rows, groups, count: rows.length, row: ses.next ? ses.next.row : null };
}
/** The issue #/issues opens on beside the list: an own at-risk issue when there is one (staff7's rule), else none (the session). */
export const firstPick = (m, view) => (view.kind === 'mine' ? (m.groups.find(g => g.k === 'risk')?.rows[0] || null) : null);

// ---------------------------------------------------------------------------------- a committee and a stopped bill in words
const cmteOfPlace = p => tidy(p.cmte?.text || '');
// in a sentence a joint stop is said in words ("House Water and Land with House Public Safety"), not in its codes
const cmteSay = p => tidy(p.cmte?.joint ? p.cmte.names.join(' with ') : p.cmte?.text || '');
/** Why a stopped bill stopped, in the spec's words: { lead: 'No hearing', rest: 'in House Health (HLT)', deferred } */
export function stoppedOf(b, { say = false } = {}) {
  const p = placeOf(b), cm = say ? cmteSay(p) : cmteOfPlace(p), w = stoppedWhy(b);
  const deferred = signalOf(b, null) === 'dying';
  if (p.key === 'no_hearing') return { lead: 'No hearing', rest: cm ? `in ${cm}` : '', date: w.date, deferred };
  if (p.key === 'deferred') return { lead: p.line1, rest: cm ? `in ${cm}` : '', date: w.date, deferred: true };
  if (p.key === 'heard_stopped') return { lead: `Heard ${w.heard || ''}`.trim(), rest: `${cm ? `in ${cm}, ` : ''}no vote recorded`, date: w.date, deferred };
  if (p.key === 'vetoed' || p.key === 'failed_floor') return { lead: p.line1, rest: '', date: w.date, deferred };
  return { lead: 'Stopped', rest: cm ? `in ${cm}` : '', date: w.date, deferred };
}
const sentenceCase = s => String(s).replace(/^./, c => c.toLowerCase());
/** "today at 2:00 PM", "tomorrow at 10:00 AM", "Wed, Mar 18 at 1:00 PM" (Honolulu) */
export const atWords = t => { const d = daysTo(ymdOf(t)); return d === 0 ? `today at ${clockOf(t)}` : d === 1 ? `tomorrow at ${clockOf(t)}` : `${dateWords(ymdOf(t))} at ${clockOf(t)}`; };

// ---------------------------------------------------------------------------------- one issue's line in the list: { kind (a parts.js mark), lead, rest }
// The mark and its first words say the state (spec section 1's marks: a blue calendar for a hearing, never amber; a green check once the
// deadline is cleared; a grey clock that turns amber at 7 days; a red mark for heard and deferred); the rest is quiet.
export function lineOf(x, ses) {
  const st = x.st, b = st.bill, row = ses?.next?.row || null;
  // the mark's words stay short (a mark never wraps; it must fit a 320px phone): dates without the weekday, the rest after it
  if (x.k === 'risk') {
    if (st.why) { const d = String(st.at || '').slice(0, 10); return { kind: 'soon', lead: `${amberWhy(b) === 'conference' ? 'Must agree' : 'Vote needed'} by ${shortDate(d)}`, rest: whenLeft(d) }; }
    if (st.cell?.key === 'late') { const w = hearWords(st.h.scheduled_at); return { kind: 'hearing', lead: w.lead, rest: [w.rest, 'after its deadline'].filter(Boolean).join(' · ') }; }
    return { kind: 'soon', lead: `Needs a hearing by ${shortDate(st.dl.date)}`, rest: whenLeft(st.dl.date) };
  }
  if (x.k === 'hearing') {   // "before Thursday’s deadline" when the session's next deadline is this bill's own (staff7's words)
    const r = ses?.next?.row, before = !!r && (ses.touch.get(r.key) || []).some(y => y.id === b.id) && ymdOf(st.h.scheduled_at) < r.date;
    const w = hearWords(st.h.scheduled_at);
    return { kind: 'hearing', lead: w.lead, rest: [w.rest, before ? `before ${dayName(r.date)}’s deadline` : ''].filter(Boolean).join(' · ') };
  }
  if (x.k === 'need') {
    const cm = cmteOfPlace(placeOf(b)), d = st.cell?.key === 'unsure' ? null : st.cell?.key === 'until' ? stopOf(b).deadline?.date : st.dl?.date;
    return { kind: 'waiting', lead: d ? `Needs a hearing by ${shortDate(d)}` : 'Waiting for a hearing', rest: cm ? `in ${cm}` : '' };
  }
  if (x.k === 'cleared') { const cm = cmteOfPlace(placeOf(b)); return { kind: 'cleared', lead: row ? `Cleared ${dayName(row.date)}’s deadline` : 'Cleared the deadline', rest: cm ? `now in ${cm}` : '' }; }
  if (x.k === 'past') return { kind: 'cleared', lead: pastWords(b), rest: '' };
  // stopped: one bill says why; several say how many committees, as staff7 does ("Stopped in 3 committees")
  const dead = x.bills.filter(y => !isAlive(y)), deferred = dead.some(y => signalOf(y, row) === 'dying');
  if (dead.length === 1) { const s = stoppedOf(dead[0]); return { kind: s.deferred || deferred ? 'deferred' : 'stopped', lead: s.lead, rest: s.rest }; }
  const ws = dead.map(stoppedOf), same = ws.every(w => w.lead === ws[0].lead && w.rest === ws[0].rest);
  if (same && ws[0].rest) return { kind: deferred ? 'deferred' : 'stopped', lead: ws[0].lead, rest: ws[0].rest };
  const k = new Set(dead.flatMap(y => stoppedWhy(y).codes)).size;
  return { kind: deferred ? 'deferred' : 'stopped', lead: 'Stopped', rest: k ? `in ${n(k, 'committee', 'committees')}` : '' };
}
/** "3 days", "tomorrow", "today" to a date */
export const whenLeft = d => { if (!d) return ''; const k = daysTo(String(d).slice(0, 10)); return k < 0 ? '' : k === 0 ? 'today' : k === 1 ? 'tomorrow' : `${k} days`; };
/** a hearing as a mark's short words: "Hearing today 2:00 PM", "Hearing Wed 1:00 PM"; further off, "Hearing Mar 23" and the time after it */
export function hearWords(t) {
  const d = daysTo(ymdOf(t));
  return d >= 0 && d <= 6 ? { lead: `Hearing ${hearTxt(t)}`, rest: '' } : { lead: `Hearing ${shortDate(ymdOf(t))}`, rest: clockOf(t) };
}
/** a bill past its committees, in a few words */
export function pastWords(b) {
  const p = placeOf(b);
  return { floor: 'Waiting for the floor vote', conference: 'In conference', back: p.line1, governor: 'With the Governor', law: 'Signed into law', adopted: 'Adopted', ballot: 'Going to the voters' }[p.key] || p.line1;
}

// ---------------------------------------------------------------------------------- the lead and the helpers of an issue
export function peopleOf(issue) {
  const lead = live(issue.owner_id) ? advocate(issue.owner_id) : null;
  const helpers = (S.issueHelpers || []).filter(h => h.issue_id === issue.id && live(h.advocate_id) && h.advocate_id !== issue.owner_id).map(h => advocate(h.advocate_id)).filter(Boolean);
  return { lead, helpers: [...new Map(helpers.map(a => [a.id, a])).values()] };
}
/** the topic's name ("Climate and Environment"), or '' */
export const topicOf = issue => tidy((S.categories || []).find(c => c.key === issue.category)?.name || '');

// ---------------------------------------------------------------------------------- one bill on the issue page, as a row of the Bills page
const GROUP_WORDS = { hear: 'Hearing scheduled', moving: 'Moving, no hearing date yet', stopped: 'Stopped or quiet' };
/** billRow(b, issue, me, row) -> { b, g: 'hear'|'moving'|'stopped', no, name, where, next: { kind, words, rest }, lead, at, rank } */
export function billRow(b, issue, me, row) {
  const alive = isAlive(b), h = alive ? hearingAhead(b) : null, st = stopOf(b), p = placeOf(b), cm = cmteOfPlace(p);
  const leadId = leadIds(b, issue)[0] || null;
  const base = { b, no: billNo(b), name: billName(b), lead: leadId, leadWords: leadId ? whoName(leadId, me) : 'No lead yet' };
  if (!alive) {
    const s = stoppedOf(b);
    return { ...base, g: 'stopped', where: `${s.lead}${s.rest ? ` ${s.rest}` : ''}`, next: { kind: s.deferred ? 'deferred' : 'stopped', words: s.date ? `Stopped ${s.date}` : 'Stopped', rest: '' }, rank: 9 };
  }
  if (h) {
    const late = st.deadline?.date && ymdOf(h.scheduled_at) > String(st.deadline.date).slice(0, 10) && st.phase === 'committee';
    const where = `In ${tidy(cmteWords(h.committee)) || cm || 'committee'}${st.stops > 1 && st.stop ? `, committee ${st.stop} of ${st.stops}` : ''}`;
    const w = hearWords(h.scheduled_at);
    return { ...base, g: 'hear', where, next: { kind: 'hearing', words: w.lead, rest: [w.rest, late ? 'after its deadline' : roomName(h.room) ? tidy(roomName(h.room)) : ''].filter(Boolean).join(' · ') }, at: new Date(h.scheduled_at).getTime(), h, rank: 0 };
  }
  const where = st.phase === 'committee' ? `${p.line1}${cm ? ` · ${cm}` : ''}` : p.line1;
  if (isAmberRisk(b)) { const aw = amberWhy(b), d = riskDate(b); return { ...base, g: 'moving', where, next: { kind: 'soon', words: `${aw === 'conference' ? 'Must agree' : aw === 'vote' ? 'Vote needed' : 'Needs a hearing'} by ${shortDate(d)}`, rest: whenLeft(d) }, at: d, rank: 1 }; }
  const dl = deadlineOf(b);
  if (dl) return { ...base, g: 'moving', where, next: { kind: 'waiting', words: `Needs a hearing by ${shortDate(dl.date)}`, rest: whenLeft(dl.date) }, at: dl.date, rank: 2 };
  if (row && clearedOf(b, row) === 'yes') return { ...base, g: 'moving', where, next: { kind: 'cleared', words: `Cleared ${dayName(row.date)}’s deadline`, rest: '' }, rank: 3 };
  if (st.phase !== 'committee') {
    const d = st.deadline && !st.deadline.missed ? st.deadline.date : null;
    const words = st.phase === 'floor' ? (d ? `Floor vote by ${shortDate(d)}` : 'Waiting for the floor vote') : st.phase === 'conference' ? (d ? `Must agree by ${shortDate(d)}` : 'In conference') : pastWords(b);
    return { ...base, g: 'moving', where: pastWords(b), next: { kind: '', words, rest: '' }, rank: 4 };
  }
  if (!wantsHearing(b)) return { ...base, g: 'moving', where, next: { kind: '', words: 'Not asking for a hearing', rest: '' }, rank: 6 };
  const d = st.deadline && !st.deadline.missed ? st.deadline.date : null;
  return { ...base, g: 'moving', where, next: { kind: '', words: d ? `Has until ${shortDate(d)}` : 'Waiting for a hearing', rest: '' }, at: d, rank: 5 };
}
/** The issue's bills in the Bills page's groups: [{ g, label, rows }] (empty groups left out). */
export function billGroups(issue, bills, me, row) {
  const rs = bills.map(b => billRow(b, issue, me, row));
  const dead = deadOrder(bills).map(b => rs.find(r => r.b === b)).filter(Boolean);
  const sorted = {
    hear: rs.filter(r => r.g === 'hear').sort((x, y) => x.at - y.at || byNum(x.b, y.b)),
    moving: rs.filter(r => r.g === 'moving').sort((x, y) => x.rank - y.rank || String(x.at ?? '9999').localeCompare(String(y.at ?? '9999')) || byNum(x.b, y.b)),
    stopped: dead,
  };
  return ['hear', 'moving', 'stopped'].map(g => ({ g, label: GROUP_WORDS[g], rows: sorted[g] })).filter(x => x.rows.length);
}

// ---------------------------------------------------------------------------------- the issue's one status sentence
/** statusOf(x, row) -> { kind (the mark), label (the mark's words), text (one sentence) }. x: a listModel row, or { issue, bills } for an issue
 *  outside the list (its state is worked out the same way). */
export function statusOf(x, row) {
  const bills = x.bills || [];
  if (!bills.length) return { kind: '', label: '', text: 'No bill is on this issue this session.' };
  const alive = bills.filter(isAlive), st = x.st, b = st?.bill, no = b ? billNo(b) : '';
  const others = alive.length > 1;
  if (x.k === 'risk') {
    const left = d => { const w = whenLeft(d); return w === 'today' || w === 'tomorrow' ? ` (${w})` : w ? ` (${w} from now)` : ''; };
    if (st.why) {   // Nate, 18 Nov: a conference or vote bill near its deadline is at risk too (staff7/standing.js amberWhy)
      const d = String(st.at || '').slice(0, 10);
      return { kind: 'soon', label: 'At risk', text: amberWhy(b) === 'conference' ? `The House and Senate must agree on ${no} by ${dateWords(d)}${left(d)}.` : `${no} needs a committee vote by ${dateWords(d)}${left(d)}.` };
    }
    if (st.cell?.key === 'late') return { kind: 'soon', label: 'At risk', text: `${no} has a hearing ${atWords(st.h.scheduled_at)}, after its ${shortDate(String(stopOf(b).deadline?.date || '').slice(0, 10))} deadline.` };
    const cm = cmteSay(placeOf(b));
    return { kind: 'soon', label: 'At risk', text: `${no} needs a hearing${cm ? ` in ${cm}` : ''} by ${dateWords(st.dl.date)}${left(st.dl.date)}, or ${others ? 'it' : 'this issue'} stops for the year.` };
  }
  if (x.k === 'hearing') {
    const h = st.h, cm = tidy(cmteWords(h.committee)), room = roomName(h.room);
    const more = alive.filter(y => y !== b && hearingAhead(y)).length;
    return { kind: 'hearing', label: 'Hearing scheduled', text: `${no} has a hearing ${atWords(h.scheduled_at)}${cm ? ` in ${cm}` : ''}${room ? `, ${tidy(room)}` : ''}.${more ? ` ${more === 1 ? 'One more of its bills has' : `${more} more of its bills have`} a hearing set.` : ''}` };
  }
  if (x.k === 'need') {
    const need = alive.filter(y => deadlineOf(y)).sort((p, q) => deadlineOf(p).date.localeCompare(deadlineOf(q).date) || byNum(p, q));
    if (need.length > 1) return { kind: 'waiting', label: 'Needs a hearing', text: `${need.length} of its bills are waiting for a hearing. The first deadline is ${dateWords(deadlineOf(need[0]).date)}, for ${billNo(need[0])}.` };
    const one = need[0] || b, d = deadlineOf(one)?.date || (st.cell?.key === 'until' ? stopOf(one).deadline?.date : null), cm = cmteSay(placeOf(one));
    return { kind: 'waiting', label: 'Needs a hearing', text: `${billNo(one)} is waiting for a hearing${cm ? ` in ${cm}` : ''}${d ? `, by ${dateWords(d)}` : ''}.` };
  }
  if (x.k === 'cleared') {
    const cm = cmteSay(placeOf(b));
    return { kind: 'cleared', label: 'Cleared the deadline', text: `${no} cleared ${row ? `${dayName(row.date)}’s` : 'the'} deadline${cm ? ` and now waits in ${cm}` : ''}.` };
  }
  if (x.k === 'past') return { kind: 'cleared', label: 'Past committees', text: `${no} is past its committees: ${sentenceCase(pastWords(b))}.` };
  // stopped
  const last = deadOrder(bills)[0], s = stoppedOf(last, { say: true }), w = stoppedWhy(last);
  const why = `${s.lead}${s.rest ? ` ${s.rest}` : ''}`;
  return { kind: s.deferred ? 'deferred' : 'stopped', label: 'Stopped this year', text: `${bills.length === 1 ? `Its only bill, ${billNo(last)},` : `Its last bill, ${billNo(last)},`} stopped for the year${w.date ? ` on ${w.date}` : ''}: ${sentenceCase(why)}.` };
}
/** an issue that is not in the list being shown (someone else's, opened by its address): its state worked out as staff7 does */
export function rowFor(issue, me) {
  const bills = billsOfIssue(issue);
  if (!bills.length) return { issue, bills, k: '', st: null };
  const set = [{ issue, bills }], ses = sessionOf(set), x = statesFor(set, ses)[0];
  return { ...x, row: ses.next ? ses.next.row : null };
}

// ---------------------------------------------------------------------------------- the session, for a set of issues (staff7's session sheet)
// Hearings and the Capitol's hearing notices are said under Next 7 days, so a "move" leaves them out (staff7/issues.js reads the same two patterns).
const HEARING_ACT = /^(?:Hearing|Decision making) (?:set|moved|cancelled)|^Taken off|^Hearing notice/i;
const HEARING_RAW = /has scheduled a public hearing|to be heard by|will hold a public decision making|has rescheduled|deleted from the meeting|^Meeting scheduled on|hours? notice|day notice/i;
const isMove = b => !HEARING_ACT.test(plainAction(String(b.last_action || ''))[0]) && !HEARING_RAW.test(String(b.last_action || ''));
/** what moved, in plain words: "Sent to 3 Senate committees", "Passed second reading" */
export function movedWords(b) {
  const t = String(b.last_action || '').trim(), pl = t ? plainAction(t)[0] : '', m = /^Referred to (.+)$/.exec(pl);
  if (m) { const codes = m[1].split(/\s*[,/]\s*/).filter(Boolean), ch = CHAMBER_NAME[stopOf(b).chamber]; return tidy(codes.length === 1 ? `Sent to ${cmteWords(codes[0])}` : `Sent to ${codes.length} ${ch ? ch + ' ' : ''}committees`); }
  if (!t) return 'Introduced';
  return tidy(clean(plainer(t, b) || pl));
}
/** weekOf(ses) -> { hearings: [{ h, b }] (the next 7 days, alive bills), risk: [bills], moved: [bills] (the last 7 days), alive, total } */
export function weekOf(ses) {
  const byId = new Map(ses.bills.filter(x => isAlive(x.b)).map(x => [x.b.id, x.b])), seen = new Set(), bills = ses.bills.map(x => x.b);
  const hearings = (S.hearings || []).filter(h => { if (h.status !== 'scheduled' || !byId.has(h.bill_id)) return false; const d = daysTo(ymdOf(h.scheduled_at)), k = `${h.bill_id}|${h.scheduled_at}`; if (d < 0 || d > 6 || seen.has(k)) return false; seen.add(k); return true; })
    .map(h => ({ h, b: byId.get(h.bill_id) })).sort((x, y) => new Date(x.h.scheduled_at) - new Date(y.h.scheduled_at) || byNum(x.b, y.b));
  const risk = bills.filter(b => isAlive(b) && isAmberRisk(b)).sort((x, y) => String(riskDate(x)).localeCompare(String(riskDate(y))) || byNum(x, y));
  const moved = bills.filter(b => b.last_action_date && daysTo(String(b.last_action_date).slice(0, 10)) >= -6 && daysTo(String(b.last_action_date).slice(0, 10)) <= 0 && isMove(b))
    .sort((x, y) => String(y.last_action_date).localeCompare(String(x.last_action_date)) || byNum(x, y));
  return { hearings, risk, moved, alive: bills.filter(isAlive).length, total: bills.length };
}
/** the issue a bill is on, within a set */
export const issueOfBill = (set, b) => (set.find(x => x.bills.some(y => y.id === b.id)) || {}).issue || null;

// ---------------------------------------------------------------------------------- drafts (R-398 piece 10)
/** draftsOf(view, me) -> the drafts a list shows in its Drafts group (staff7/issues.js draftsOf): Mine and a teammate's, the drafts that person
 *  leads or started; Everyone's, every draft. Newest first. A draft has no standing yet, so it is never in the groups below it. */
export function draftsOf(view, me) {
  const id = view.kind === 'person' ? view.person.id : me?.id;
  return (S.issues || []).filter(i => isDraftIssue(i) && (view.kind === 'all' || (!!id && (i.owner_id === id || i.created_by === id))))
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')) || tidy(a.name).localeCompare(tidy(b.name), 'en', { numeric: true }));
}
/** "a goal and three talking points": what a draft still needs, in one phrase */
export const andList = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
/** the topics a new issue may take, in the data's own order, with "and" for "&" */
export const topics = () => (S.categories || []).slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map(c => ({ key: c.key, name: tidy(c.name) }));
export { isDraftIssue, checks, missingOf, billRows, closingLine, mayFill, mayRemove, doneCount, pointsOf, mayEditIssue, adminFirst, adminIsMe, adminWho, findClash, clashWords, NAME_MIN, NAME_MAX, DESC_MAX };
export { whenWords, dateWords, clockOf, isAlive, isAmberRisk, riskWhy, riskDate, hearingAhead, billName, billNo };
