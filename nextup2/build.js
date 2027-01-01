// Next Up 2: the real rows (staff6/data.js: the live database, or the practice copy's snapshot) turned into what the screens ask about:
// bills, hearings, jobs, committees, legislators. Nothing here is kept: it is worked out again after every load, look and change.
//   A bill is keyed by its number, "HB 2121", and one from an earlier session by its number and year, "HB 2121 of 2026": numbers start again every session.
//   A job is one thing one of us has to do next. It is worked out from the letter's own row, the hearing, our position and what the chair was asked.
import { S as db, DEMO, SESSION_YEAR, SESSION_OVER, DEADLINE_ROWS, setOneApproval, setAskerFinishes, askerOf, heldFor, lateForOne, oneIsEnough, sparesSecond } from '../staff6/data.js';
import { stopOf, diedish, draftHearing, canFirstApprove, canSecondApprove, filerOf, chairAskOf, askBy, isDecision, legNotesAll, codesOf, legsForSponsors, roomName, companionsOf } from '../staff6/model.js';
import { stoppedAt, pathwayStops, hearingStream, isResolution } from '../stops.js';
import { toT, toMs, dayT, now, dayOf, year, date, ymd, weekday, dayMonth, time, offDay, holidayOf } from './time.js';
import { store, mine as own } from './keep.js';
import { notFiledLine, OLD } from './reach.js';
import { can, ONE_APPROVAL_HOURS } from './can.js';
import { cover, lapsed, isAway, tookFor } from './away.js';

const HR = 3600e3, uniq = a => [...new Set(a)], lazy = (o, k, f) => Object.defineProperty(o, k, { configurable: true, enumerable: true, get() { const v = f(); Object.defineProperty(o, k, { value: v, writable: true, configurable: true, enumerable: true }); return v; } });
export const spaced = n => String(n || '').replace(/^([A-Z]+)\s*0*(\d)/i, '$1 $2').toUpperCase();

// ---------- people: first names, and a letter more only where two share one ----------
let names = new Map(), ids = new Map();
function people() {
  const l = db.advocates || [], first = a => String(a.full_name || a.initials || 'Someone').trim().split(/\s+/)[0], n = {}; l.forEach(a => { n[first(a)] = (n[first(a)] || 0) + 1; });
  names = new Map(); ids = new Map(); l.forEach(a => { const f = first(a), last = String(a.full_name || '').trim().split(/\s+/).slice(1).pop(), s = n[f] > 1 && last ? `${f} ${last[0]}.` : f, one = ids.has(s) ? `${s} ${a.initials}` : s; names.set(a.id, one); ids.set(one, a.id); });
}
export const nameOfId = id => names.get(id) || 'Someone', idOf = name => ids.get(name) || null, active = id => { const a = (db.advocates || []).find(x => x.id === id); return !!a && a.is_active !== false; };
export const personOf = name => (db.advocates || []).find(a => a.id === idOf(name));

// ---------- committees and legislators ----------
const HOUSE = { H: 'House', S: 'Senate' }, plainName = s => String(s || '').replace(/\s*&\s*/g, ' and ');
const isleOf = (ch, d) => ch === 'S' ? (d < 5 ? 'Hawaiʻi Island' : d < 8 ? 'Maui' : d === 8 ? 'Kauaʻi' : 'Oʻahu') : (d < 9 ? 'Hawaiʻi Island' : d < 15 ? 'Maui' : d < 18 ? 'Kauaʻi' : 'Oʻahu');
let cmtes = {}, legs = {};
/** The members and chairs of one session only. Last session's rows stay in the tracker beside the new ones, and nobody may be asked for a hearing because of a chair they no longer hold. */
export const posted = () => (db.committeeMembers || []).length > 0;
function capitol() {
  legs = {}; cmtes = {}; const dated = (db.committeeMembers || []).filter(m => m.session_year); const year = Math.max(+SESSION_YEAR, ...dated.map(m => +m.session_year)); if (dated.length) db.committeeMembers = db.committeeMembers.filter(m => !m.session_year || +m.session_year === year);      // the newest list there is: new chairs are posted before the session opens
  (db.legislators || []).filter(l => l.active !== false).forEach(l => { legs[l.id] = { id: String(l.id), chamber: HOUSE[l.chamber], district: l.district, island: isleOf(l.chamber, l.district), town: plainName(l.places), name: `${l.chamber === 'S' ? 'Sen.' : 'Rep.'} ${l.name}`, last: String(l.sort_name || l.name).split(',')[0], sort: l.sort_name || l.name, phone: l.phone || '', email: l.email || '', room: l.room || '', photo: l.photo_url || '', page: l.capitol_url || '', on: [], chairs: null, chairsAll: [] }; });
  Object.values(db.committees || {}).forEach(c => { cmtes[c.code] = { code: c.code, chamber: HOUSE[c.chamber], name: plainName(c.name), full: `${HOUSE[c.chamber]} ${plainName(c.name)}`, chair: c.chair && !dated.length && posted() ? `${c.chamber === 'S' ? 'Sen.' : 'Rep.'} ${String(c.chair).replace(/^(rep\.|sen\.|representative|senator)\s+/i, '')}` : '', chairId: null, phone: '', email: '', members: [] }; });
  const rank = { chair: 0, vice_chair: 1 };
  (db.committeeMembers || []).slice().sort((a, b) => (rank[a.role] ?? 2) - (rank[b.role] ?? 2)).forEach(m => { const c = cmtes[m.committee], l = legs[m.legislator_id]; if (!c || !l) return; c.members.push(l.id); if (!l.on.includes(c.code)) l.on.push(c.code);
    if (m.role === 'chair' && !c.chairId) { Object.assign(c, { chairId: l.id, chair: l.name, phone: l.phone, email: l.email }); l.chairs = l.chairs || c.code; l.chairsAll.push(c.code); } if (m.role === 'vice_chair') c.vice = c.vice || l.id; });
}
/** several committees sitting together: 'Health with Labor', 'Health, Labor with Finance' */
export const together = l => l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} with ${l[l.length - 1]}`;
/** cm('HHS') or cm('HHS/CPN'): always answers, also for a committee the Legislature has not listed yet */
export const cm = (code, ch) => {
  if (cmtes[code]) return cmtes[code]; const cs = codesOf(code);
  if (cs.length > 1) { const l = cs.map(c => cm(c, ch)); return { ...l[0], code, name: together(l.map(c => c.name)), full: `${l[0].chamber} ${together(l.map(c => c.name))}`, members: uniq(l.flatMap(c => c.members)) }; }
  const old = OLD[code]; if (old) return { code, chamber: HOUSE[old[0]], name: old.slice(1), full: `${HOUSE[old[0]]} ${old.slice(1)}`, chair: '', chairId: null, phone: '', email: '', members: [] };      // a committee of earlier years
  return { code: code || '', chamber: HOUSE[ch] || ch || '', name: code || 'committee', full: `${HOUSE[ch] || ch || ''} ${code || 'committee'}`.trim(), chair: '', chairId: null, phone: '', email: '', members: [] };
};
export const allCommittees = () => Object.values(cmtes).filter(c => c.members.length || (db.bills || []).some(b => (b.referrals || []).some(r => codesOf(r).includes(c.code))));
export const legislators = () => legs;

// ---------- bills ----------
export const POS = { strongly_support: 2, support_amend: 1.5, support: 1, neutral: 0, oppose: -1, strongly_oppose: -2, monitor: 'm' }, ROW = { 2: 'strongly_support', 1.5: 'support_amend', 1: 'support', 0: 'neutral', '-1': 'oppose', '-2': 'strongly_oppose', m: 'monitor' };
// The job that makes the Google Doc keeps the position it wrote at the top. When we are on another side by now, the letter may say the opposite of what we want.
const MADE = { 'Strongly support': 2, 'Support with amendments': 1.5, Support: 1, Comments: 0, Oppose: -1, 'Strongly oppose': -2 };
const madeFor = (d, b) => { const p = MADE[(d.header || {})['{{POSITION}}']]; return p === undefined || (b.position !== 'm' && Math.sign(p) === Math.sign(b.position)) ? undefined : p; };
const KEEP = /\b(snap|ebt|dui|fda|wic|hiv|ems|doe|doh|dhs|uh|eutf|ers|dna|hmsa|aed|cpr|covid(?:-19)?|lgbtq|ada|usda|act 46)\b/gi;
/** a name for a bill nobody here has named yet: its title without "Relating to", in ordinary letters */
// Some descriptions reach the tracker cut off in the middle of a word: they end with their last whole sentence, or say that there is more.
const entire = s => { const t = String(s || '').trim(); if (t.length < 200 || /[.!?…)"”’]$/.test(t)) return t; const i = Math.max(t.lastIndexOf('. '), t.lastIndexOf('; ')); return i > t.length * .4 ? `${t.slice(0, i)}.` : t.replace(/[\s,;]*\S*$/, '') + ' …'; };
// The Capitol writes titles in capitals only. In ordinary letters names keep theirs (R-440: "The university of Hawaiʻi" stood on a card and in an email to a chair).
const NAMED = /\b(university of hawaii|native hawaiians?|hawaiians?|honolulu|maui|kauai|molokai|waikiki|manoa|hilo|kona|kohala|kapolei|lahaina|mauna kea|red hill|pearl harbor|medicaid|medicare|alzheimer|parkinson|united states|congress|americans?|america|japan)\b/g;
const capital = x => x.replace(/\b(?!of\b)[a-z]/g, c => c.toUpperCase());
export const titled = b => { let t = String(b.title || '').replace(/\s+/g, ' ').trim().replace(/\.$/, '').replace(/^relating to\s+/i, ''); if (t === t.toUpperCase()) t = t.toLowerCase().replace(NAMED, capital).replace(KEEP, x => x.toUpperCase()); t = t.replace(/\bhawaii\b/gi, 'Hawaiʻi').replace(/\bkauai\b/gi, 'Kauaʻi').replace(/\bmolokai\b/gi, 'Molokaʻi').replace(/\b(oahu)\b/gi, 'Oʻahu').replace(/\bkupuna\b/gi, 'kūpuna'); return t ? t[0].toUpperCase() + t.slice(1) : spaced(b.bill_number); };
export const gateId = k => String(k || '').replace(/_senate$/, '').replace(/^fiscal$/, 'final_decking');
const YEAR = () => !DEMO ? +SESSION_YEAR : (db.bills || []).some(b => +b.session_year === +SESSION_YEAR) ? +SESSION_YEAR : Math.max(0, ...(db.bills || []).map(b => +b.session_year || 0)) || +SESSION_YEAR;
export const keyOf = (b, y = YEAR()) => +b.session_year && +b.session_year !== y ? `${spaced(b.bill_number)} of ${b.session_year}` : spaced(b.bill_number);
const STAGE = { committee: 'second', floor: 'floor', conference: 'final', governor: 'governor', law: 'law', ballot: 'law' };
function billOf(raw, y, rowsOf) {
  // A Legislature sits for two years, the first of them odd: bills carry over from 2025 to 2026, never from 2026 to 2027. So a bill of an earlier one that did not become law
  // is over, also when nobody has marked it so yet.
  const st = stopOf(raw), dead = diedish(raw) || (+raw.session_year > 0 && +raw.session_year < y - (y % 2 ? 0 : 1) && STAGE[st.phase] !== 'law'), stage = dead ? 'stopped' : STAGE[st.phase] || 'stopped', gone = stage === 'stopped' ? stoppedAt(raw) : null, code = stage === 'second' ? st.committee : stage === 'stopped' ? gone?.committee || st.committee || raw.committee || '' : '', at = codesOf(code);
  const cmte = at.length && cmtes[at[0]] ? cmtes[at[0]].chamber : null, d = st.deadline, lead = (db.assignments?.[raw.id] || []).filter(active);
  const b = { id: raw.id, raw, st, number: keyOf(raw, y), num: spaced(raw.bill_number), year: +raw.session_year || y, own: HOUSE[raw.chamber] || 'House', chamber: cmte || HOUSE[gone?.chamber || st.chamber] || 'House', leg: st.leg, name: String(raw.nickname || '').trim() || titled(raw), named: !!String(raw.nickname || '').trim(), about: entire(raw.public_summary || raw.description || titled(raw)), stage, code, at, tracked: true,
    position: raw.position == null ? null : POS[raw.position] ?? null, leads: lead.map(nameOfId), leadIds: lead, followers: (db.followersBy?.[raw.id] || []).filter(active).map(nameOfId), gate: d ? { id: gateId(d.key), key: d.key, name: d.label, t: dayT(d.date), missed: d.missed } : null, needs: null, heard: null, asked: false, promised: false, refused: false, ask: null };
  // The practice copy holds only the number and the words of a bill that was not ours: where it stands is not known there, so nothing is said about it.
  b.unknown = DEMO && !!db.demoTeamTracked?.has(raw.id) && !at.length; if (b.unknown) b.gate = null;
  if (db.follows?.has(raw.id) && db.me && !b.followers.includes(nameOfId(db.me.id))) b.followers.push(nameOfId(db.me.id));
  b.short = b.name; b.issues = (db.billIssues || []).filter(x => x.bill_id === raw.id).map(x => (db.issues || []).find(i => i.id === x.issue_id)).filter(Boolean); b.issue = b.issues[0]?.name || null;
  if (stage === 'second' && st.hearingState === 'held') b.heard = { at: toT(st.hearing.scheduled_at), room: roomOf(st.hearing), by: at };
  if (stage === 'second' && st.hearingState === 'decided') b.decided = st.decided;
  // What was asked or promised before the hearing was about the hearing. Once it is held, the vote is still to be asked for: without this a kept promise read as "Vote promised", and nobody was told to ask.
  if (at.length && stage === 'second') { const a = chairAskOf(raw, code, b.heard ? { since: toMs(b.heard.at) } : {}); if (a) { b.ask = { by: nameOfId(a.by), byId: a.by, at: toT(a.at), answer: a.answer, partial: !!a.partial, missing: (a.missing || []).map(String), each: eachSaid(a.rows), get no() { return Object.keys(this.each).filter(id => this.each[id].word === 'said_no'); }, asked: a.rows.some(n => !n.answer || /^(asked|left_message)$/.test(n.answer)), text: a.last?.body || '' }; const all = !a.partial;
    const named = Object.values(b.ask.each).map(x => x.day).filter(Boolean).sort().at(-1); b.promised = all && a.answer === 'will_schedule' ? (named ? toMs(dayT(named, 12)) : true) : false;      // the day a chair named (legislator_notes.promised_on, 217); two chairs, the later one
    b.refused = a.answer === 'said_no'; b.asked = all && /^(asked|left_message)$/.test(a.answer); } }
  // A chair can promise a hearing before the Capitol has named the committee (R-440). The note then carries no committee, so chairAskOf reads it once the named committee's chair is who said it.
  // Each legislator's newest yes or no counts, so a promise taken back by a later no is no longer said.
  if (!at.length && stage === 'second') { const each = new Map(); legNotesAll().filter(n => n.bill_id === raw.id && !n.committee && /^(will_schedule|said_no)$/.test(n.answer) && legs[n.legislator_id]?.chamber === b.chamber).sort((x, y) => String(x.created_at).localeCompare(String(y.created_at))).forEach(n => { each.delete(n.legislator_id); each.set(n.legislator_id, n); });
    const n = [...each.values()].filter(n => n.answer === 'will_schedule').pop(); if (n) b.promised = n.promised_on ? toMs(dayT(String(n.promised_on).slice(0, 10), 12)) : true; }
  lazy(b, 'askT', () => { const a = st.deadline ? askBy(st) : null; return a ? { t: a.notice && !a.passed ? toT(a.at) : b.gate ? b.gate.t : null, notice: !!a.notice && !a.passed, passed: a.passed } : { t: b.gate ? b.gate.t : null, notice: false, passed: false }; });
  lazy(b, 'path', () => stage !== 'second' ? [] : pathwayStops(raw, st, db.counterparts || []).filter(x => x.state === 'next' && x.chamber === st.chamber).map(x => codesOf(x.committee)));
  lazy(b, 'then', () => b.path[0] || []);
  lazy(b, 'all', () => pathwayStops(raw, st, db.counterparts || []));
  lazy(b, 'from', () => legsForSponsors(raw).map(l => String(l.id)));
  lazy(b, 'introducers', () => (raw.sponsors || []).map(s => s.n || s.name).filter(Boolean));
  lazy(b, 'twins', () => uniq(companionsOf(raw)).map(n => ({ n: spaced(n), bill: rowsOf(n, raw.session_year) })));
  lazy(b, 'twin', () => b.twins[0]?.n || null);
  lazy(b, 'why', () => stage === 'stopped' ? whyOf(b) : ''); lazy(b, 'over', () => stage === 'stopped' ? overOf(raw) : null);
  lazy(b, 'past', () => pastOf(raw)); lazy(b, 'called', () => calledOff(raw));
  lazy(b, 'log', () => []);
  b.early = can.early ? store.early[raw.id] || null : null;
  return b;
}
/** each chair's own last word, when, and who of us heard it */
const eachSaid = rows => { const o = {}; rows.forEach(n => { o[String(n.legislator_id)] = { word: n.answer || 'asked', at: toT(n.created_at), by: nameOfId(n.advocate_id), id: String(n.id), day: n.answer === 'will_schedule' && n.promised_on ? String(n.promised_on).slice(0, 10) : null }; }); return o; };
/** the day a stopped bill stopped, when the tracker knows it */
const DIED = /^(.*?)\s+(\d+)\/(\d+)\/(\d+)$/, overOf = r => { const m = DIED.exec(r.died_deadline || ''); return m ? dayT(`20${m[4].slice(-2)}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`) : null; };
function whyOf(b) {
  const r = b.raw, m = DIED.exec(r.died_deadline || ''), where = b.at.length ? ` in ${b.chamber} ${together(b.at.map(c => cm(c).name))}` : '';
  if (r.stage === 'vetoed') return 'The Governor vetoed it'; if (r.status_text === 'Failed a vote' || /failed to pass/i.test(r.last_action || '')) return 'It lost a vote of the full House or Senate';
  if (m) { const t = overOf(r); return /_floor$|crossover|conference/.test(r.died_at_stage || '') ? `It did not get its vote by ${date(t)}` : `It did not get through${where ? where.slice(3) : ' its committee'} by ${date(t)}`; }
  if (/deferred the measure(?!\s+until)|measure be deferred(?!\s+until)/i.test(r.last_action || '')) return `The committee put it aside${where}`;
  return isResolution(r) ? 'It was not adopted before the session ended' : `The session ended before it passed`;
}
// Earlier letters: [committee, year, writer, number then, filed today, when], as the prototype has them, with the Google Doc and the Capitol's copy.
/** letters whose hearing was cancelled: somebody wrote them, and the committee can set the hearing again, so the bill still says where they are */
function calledOff(raw) {
  const all = db.drafts?.[raw.id] || []; return all.map(d => ({ d, h: draftHearing(d) })).filter(({ d, h }) => h && h.status === 'cancelled' && (d.submitted_at || d.review_note || d.approved_at) && toT(h.scheduled_at) > now() - 14 * 24 && !all.some(x => x !== d && x.committee === d.committee && x.created_at > d.created_at && draftHearing(x)?.status !== 'cancelled'))
    .map(({ d }) => ({ code: d.committee, doc: d.doc_url || '', state: d.approved_at ? 'The testimony was approved' : d.submitted_at && !d.review_note ? 'The testimony was waiting for approval' : 'The testimony was started' }));
}
function pastOf(raw) {
  return (db.drafts?.[raw.id] || []).filter(d => d.status === 'filed').map(d => { const h = draftHearing(d), t = toT(d.filed_at || h?.scheduled_at || d.updated_at), y = h ? year(toT(h.scheduled_at)) : year(t); const p = [d.committee, String(y), nameOfId(d.submitted_by || d.filed_by || d.approved_by), null, dayOf(t) === 0, date(t)]; return Object.assign(p, { t, doc: d.doc_url || '', url: d.filed_url || '', draft: d, h, filer: nameOfId(d.filed_by || d.submitted_by || d.approved_by) }); }).sort((a, b) => b.t - a.t);
}

// ---------- hearings: one for each committee, time and room, with our bills in it ----------
export const roomOf = h => roomName(h?.room).replace(/^Room\s+/i, '');
const spotOf = h => `${h.committee}@${h.scheduled_at}@${h.room || ''}`, HWHEN = 14 * 24 * HR;
function hearingsOf(byId, Y) {
  const rows = (db.hearings || []).filter(h => byId.has(h.bill_id)), g = new Map(), offs = rows.filter(h => h.status === 'cancelled');
  const same = (h, x) => x.bill_id === h.bill_id && x.committee === h.committee && x.id !== h.id && Math.abs(new Date(x.scheduled_at) - new Date(h.scheduled_at)) < HWHEN;
  rows.forEach(h => {
    const off = h.status === 'cancelled'; if (off && rows.some(x => x.status !== 'cancelled' && same(h, x) && x.scheduled_at !== h.scheduled_at)) return;      // moved, not lost: the new one says where from
    const k = spotOf(h) + off; if (!g.has(k)) { const posted = h.notice_posted_at ? new Date(h.notice_posted_at).getTime() : null, old = off || (posted != null && Date.now() - posted > 3 * 24 * HR) ? null : offs.filter(x => same(h, x) && (posted != null || Date.now() - new Date(x.scheduled_at) < 3 * 24 * HR)).sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at))[0];
      const o = { id: `${codesOf(h.committee).join('-')}-${Math.round(new Date(h.scheduled_at).getTime() / 6e4)}${off ? '-off' : ''}`, at: toT(h.scheduled_at), room: roomOf(h), by: codesOf(h.committee), code: h.committee, bills: [], rows: [], was: old ? { at: toT(old.scheduled_at), room: roomOf(old) } : null, cancelled: off, decision: isDecision(h), due: h.testimony_deadline ? toT(h.testimony_deadline) : toT(h.scheduled_at) - 24, notice: h.notice_url || '' };
      lazy(o, 'stream', () => hearingStream(h, (cmtes[o.by[0]]?.chamber || '')[0] || null)); if (g.has(k)) return; g.set(k, o); }
    const o = g.get(k); o.rows.push(h); const n = byId.get(h.bill_id).number; if (!o.bills.includes(n)) o.bills.push(n);
  });
  const seen = {}; return [...g.values()].map(o => { seen[o.id] = (seen[o.id] || 0) + 1; if (seen[o.id] > 1) o.id += `-${seen[o.id]}`; return o; }).sort((a, b) => a.at - b.at);
}

// ---------- working days: weekends and the session calendar's days off do not count ----------
const offs = () => new Set((db.sessionCal || []).flatMap(c => (c.off_days || []).map(d => String(d).slice(0, 10))));
/** workday(d, n): the day that is n working days after day d (before it, when n is below 0); days as time.dayOf counts them */
export const workday = (d, n) => { const off = offs(), step = Math.sign(n); for (let left = Math.abs(n), i = 0; left && i < 200; i++) { d += step; const t = d * 24 + 12, w = weekday(t); if (w !== 0 && w !== 6 && !off.has(ymd(t))) left--; } return d; };

// ---------- "No testimony this time": a message on the bill, in fixed words the app reads back ----------
export const NONE = 'No testimony this time', AFTER = 'Write the testimony after all';
/** which hearing a message is about: its committee and its time, as they are written into the message */
export const spotSay = h => { const t = toT(h.scheduled_at), x = dayMonth(t); return `${h.committee}, ${x.wd} ${x.n} ${x.month} ${time(t)}`; };
/** null, or {who, at, why} when somebody has said this hearing gets none. The newest of the two messages counts. */
export function noneFor(billId, h) {
  const key = spotSay(h), l = (db.messages?.[billId] || []).filter(m => !m.deleted_at && [NONE, AFTER].some(w => String(m.body || '').startsWith(`${w}: ${key}.`))).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))), m = l.at(-1);
  return m && m.body.startsWith(NONE) ? { who: nameOfId(m.advocate_id), at: toT(m.created_at), why: m.body.slice(`${NONE}: ${key}.`.length).trim(), m } : null;
}

// ---------- jobs ----------
// When to hand a letter on, so the next person has time: the app's own times (staff6/steps.js handTime, copied so that its screens do not load with it).
const HAND = { write: 12, fix: 12, approve: 4, second: 3 }, CHOOSE = 12;      // a side, or a lead, for a hearing that is posted: in time for somebody to write
const hst = ms => { const d = new Date(ms - 10 * HR); return { ymd: d.toISOString().slice(0, 10), h: d.getUTCHours(), m: d.getUTCHours() * 60 + d.getUTCMinutes() }; }, at = (ymd, h) => new Date(`${ymd}T${String(h).padStart(2, '0')}:00:00-10:00`).getTime();
// Our own times never fall on a weekend or a State holiday: they move back to the last working day before, late that day (Nate, 26 Dec 2026). The Capitol's deadline never moves.
const DAY_END = { 4: 18, 3: 19 }, before = d => hst(at(d, 12) - 24 * HR).ymd;
export function handTime(due, hours) {
  let d = hst(handAt(due, hours)).ymd; if (!offDay(d)) return handAt(due, hours);
  while (offDay(d)) d = before(d); return at(d, DAY_END[hours] || 16);
}
/** why a day is not that day: '' for a working day */
export const offName = ms => { const d = hst(ms).ymd, h = holidayOf(d), wd = new Date(`${d}T00:00:00Z`).getUTCDay(); return h || (wd % 6 ? '' : 'the weekend'); };
/** the same moment, moved back off a day nobody works */
export const workingDay = ms => { let d = hst(ms).ymd; while (offDay(d)) { d = before(d); ms -= 24 * HR; } return ms; };
function handAt(due, hours) {
  const t = due - hours * HR, c = hst(t);
  if (hours < 5) { const last = hours === 4 ? 18 : 19; if (c.h < 8) return at(hst(t - 24 * HR).ymd, last); return c.m > last * 60 ? at(c.ymd, last) : t; }
  return c.m <= 16 * 60 && c.h >= 8 ? t : at(hst(due - 24 * HR).ymd, 16);
}
/** the line on a bill that says a letter was not filed: the staff app writes and reads the same one */
export const missedTitle = d => notFiledLine(d.committee, draftHearing(d)?.scheduled_at);
/** somebody said it did not go in: this visit, or the line on the bill, however old (db.noFiled: every such line of this session, read by live.js) */
export const missed = d => { if (db.v6NoFile?.has(String(d.id))) return true; const t = missedTitle(d); return [...(db.noFiled || []), ...(db.feed || []), ...(db.recentEvents || [])].some(e => e.bill_id === d.bill_id && e.title === t); };
const ASK_TODO = /^Ask (?:the chairs?|(?:Rep|Sen)\. .+?) for a hearing on (\S+)/;
export const askTodo = raw => (db.todos?.[raw.id] || []).find(t => !t.done && ASK_TODO.test(t.title || '')) || null;
/** Who has this testimony now, as the tracker keeps it (testimony_drafts.held_by, 214): given to them, or begun by them. The tracker keeps one name, and not for which step, so the newest word counts:
 *  once somebody else has sent it for approval, it is theirs. (Staff v6 sends without looking at who has it.) */
export const heldNow = d => d?.held_by && active(d.held_by) && (!d.submitted_at || d.held_by === d.submitted_by || new Date(d.held_at) > new Date(d.submitted_at)) ? d.held_by : null;
export const HELD = /^(write|fix|file|late|check)$/;
// Taken up while somebody it stood with was away (R-440, away.js; the real tracker, can.away): the claim says for whom. Once they are back it is theirs again, though the tracker still has the other name.
const tookUp = (d, b) => !DEMO && can.away && heldNow(d) ? tookFor(d, heldNow(d), writers(d, b)) : null;
/** who has it now, as every list and page here says it */
export const holderNow = (d, b) => { const c = tookUp(d, b); return c && lapsed(c) ? null : heldNow(d); };
// Its last change was who has it, not what somebody asked for: then nobody knows when it was sent back, and no time is said.
const touched = d => !!d.held_at && !!d.updated_at && Math.abs(new Date(d.updated_at) - new Date(d.held_at)) < 5000;
const signOff = () => (db.advocates || []).filter(a => a.is_active !== false);
/** who could approve this letter now, by id; who could give the second approval */
// Whoever asked for the change may always finish it (askerOf, staff6/data.js), a second approver too.
setAskerFinishes(() => can.askerFinishes);
export const approvers = (d, h) => signOff().filter(a => a.id === askerOf(d) || canFirstApprove(a, d, h)).map(a => a.id), seconds = d => signOff().filter(a => canSecondApprove(a, d)).map(a => a.id);
/** whose list testimony goes to when it is sent for approval: whoever approves, never the writer; near its deadline (near) the second approvers' too. The Send button names these people. */
export function reads(d, h, near) {
  // A fixed version goes to whoever asked for the change, and to nobody else's list; near its deadline it is on the usual lists too, in case they do not come.
  // Somebody who asked and is away does not hold it up: then it goes the usual way.
  const back = askerOf(d); if (back && !isAway(back)) return near ? uniq([back, ...usual(d, h, near)]) : [back];
  return usual(d, h, near);
}
function usual(d, h, near) {
  const not = a => a.id !== d.submitted_by, pick = f => signOff().filter(a => f(a) && not(a)).map(a => a.id), rev = pick(a => a.is_reviewer), l = uniq([...pick(a => a.can_approve), ...(near ? rev : [])]);
  if (l.length) return l; const stand = can.reviewersStandIn && rev.length ? rev : pick(a => a.is_admin); return stand.length ? stand : approvers(d, h);
}
// Late testimony with one approval (R-440). The rule itself is in staff6/data.js, beside the practice copy's own approvals; the number is in can.js.
// On the real tracker, once the change is applied, the number has to be read from the database's own setting (app_settings, testimony, one_approval_hours).
setOneApproval(() => can.oneApproval ? ONE_APPROVAL_HOURS : null);
/** approved for good, or late enough that its one approval is */
export const ready = d => d.status === 'approved' || oneIsEnough(d);
/** it goes to the Capitol with one approval, and the bill's first testimony otherwise needs two */
export const byOne = d => can.oneApproval && !d.second_approved_at && (oneIsEnough(d) || (d.status === 'approved' && !!d.first_for_bill));
export { lateForOne, sparesSecond };
// The first draft of a letter stands with whoever sent it, else with the people who lead the bill. Nobody else gets a job from a bill (Nate, 21 and 23 Dec).
const writers = (d, b) => d?.submitted_by && active(d.submitted_by) ? [d.submitted_by] : uniq(b.leadIds);

// Who asked for the change, and at which paragraph: known only for the words this person sent themself, and only while the letter still carries those words.
const askedIn = d => { const n = store.note[d.id]; return n && (DEMO || n.text === d.review_note) ? n : null; };

/** its testimony deadline is 6 hours away or less (or past): the second approvers may then read and approve it too */
export const near = h => !!h?.testimony_deadline && toT(h.testimony_deadline) - now() <= 6;
// The words a nudge asks with: for one piece, and in a list of several that ask the same. from: who sends it, who may be asking about their own testimony.
const ASKS = { approve: ['approve', 'approve'], second: ['give a second look to', 'take a second look'], file: ['file', 'file'], late: ['file', 'file'], check: ['say if testimony went in on', 'say if testimony went in'], write: ['write the testimony for', 'write the testimony'], fix: ['fix the testimony for', 'fix the testimony'], ask: ['ask for a hearing on', 'ask for a hearing'], vote: ['ask for a vote on', 'ask for a vote'], position: ['choose our side on', 'choose our side'], assign: ['choose who leads', 'choose who leads'] }, MINE = ['approve my testimony on', 'approve my testimony'], SEE = ['see', 'see'];
export const nudgeVerbs = (j, from) => j.kind === 'approve' && j.d?.submitted_by === from ? MINE : ASKS[j.kind] || SEE;
// The same words read back, so that a nudge is known as one (m.js became): each bill it names and what it asks for it. [] for every other message. Written by act.js nudgeSays, in three ways:
// "@Kris please approve HB 1, its name, by 2:00 PM today." · "please approve: HB 1 by .., HB 2 by .." · "please: approve HB 1 by .., file HB 2 by ..". The longest words first: "approve my testimony on" is not "approve".
const READ = [...Object.entries(ASKS).filter(([k]) => k !== 'late'), ['approve', MINE], ['no', SEE]].sort((a, b) => b[1][0].length - a[1][0].length), NUMBER = '([A-Z]{2,3} \\d+)(?!\\d)';
export function nudgeAsks(text) {
  const rest = /^@\S+ please(?=[ :])(.*)$/s.exec(text || '')?.[1]; if (rest == null) return [];
  if (rest.startsWith(': ')) return [...rest.matchAll(new RegExp(`(?:^: |, )(${READ.map(([, v]) => v[0]).join('|')}) ${NUMBER}`, 'g'))].map(m => ({ bill: m[2], kind: READ.find(([, v]) => v[0] === m[1])[0] }));
  const w = rest.slice(1), many = READ.find(([, v]) => w.startsWith(`${v[1]}: `)); if (many) return [...w.matchAll(new RegExp(`[:,] ${NUMBER}`, 'g'))].map(m => ({ bill: m[1], kind: many[0] }));
  const it = READ.find(([, v]) => w.startsWith(`${v[0]} `)), n = it && new RegExp(`^${NUMBER}, `).exec(w.slice(it[1][0].length + 1)); return n ? [{ bill: n[1], kind: it[0] }] : [];
}
// Whether a message reminded this person of this job. It names them first and says please; one message may name several bills.
const reminds = (m, j, id) => { const a = db.advocates.find(x => x.id === id), first = String(a?.full_name || nameOfId(id)).split(' ')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), v = nudgeVerbs(j, m.advocate_id), bill = `${j.bill}(?!\\d)`;
  return m.advocate_id !== id && new RegExp(`^@${first}(?![A-Za-z]) please`).test(m.body) && (new RegExp(`${v[0]} ${bill}`).test(m.body) || (m.body.includes(`please ${v[1]}: `) && new RegExp(bill).test(m.body))); };

// When the testimony job came to them: a reminder written before that was about an earlier round (sent back and sent again), and must not hide Nudge from the whole team (R-440).
const cameAt = j => { const d = j.d || {}, v = j.kind === 'approve' ? d.submitted_at : j.kind === 'second' ? d.approved_at : /^(file|late)$/.test(j.kind) ? d.second_approved_at || d.approved_at : null; return j.kind === 'fix' ? j.comment?.at ?? null : v ? toT(v) : null; };

function jobsOf(bills, hearings) {
  const out = [], tell = [], T0 = now(), today = dayOf(T0);
  const everyone = () => signOff().map(a => a.id);
  // Who was reminded of what is read from the team's own messages, so that every teammate sees it, not only the sender (R-440). It stands until the next working day, when Nudge is offered again.
  const pings = Object.values(db.messages || {}).flat().filter(m => !m.deleted_at && /^@\S+ please/.test(m.body || '') && workday(dayOf(toT(m.created_at)), 1) > today).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  // Who settles what has nobody: whoever approves; admins only when nobody does.
  const deciders = () => { const l = signOff().filter(a => a.can_approve).map(a => a.id); return l.length ? l : signOff().filter(a => a.is_admin).map(a => a.id); };
  const add = (b, kind, who, more) => {
    // Testimony to write, or a chair to ask, on a bill nobody leads: the one thing to do is choose who leads it. Said once for a bill.
    if (!who.length && !more.done && /^(write|fix|ask|vote)$/.test(kind) && !(!DEMO && can.give && holderNow(more.d, b))) { if (out.some(j => !j.done && j.kind === 'assign' && j.b === b)) return null; more = { ...more, forAsk: /^(ask|vote)$/.test(kind) ? kind : null }; kind = 'assign'; who = deciders(); }
    const j = Object.assign({ id: '', bill: b.number, b, kind, ids: who, team: null, cap: null, approved: null, comment: null, done: null, soon: false, behind: false, late: false }, more);
    if (!DEMO && !j.done && can.give && HELD.test(kind) && holderNow(j.d, b)) { j.ids = [heldNow(j.d)]; j.held = toT(j.d.held_at); j.claim = tookUp(j.d, b); }
    if (!j.done && !j.held) { const g0 = store.given[j.id], g = g0 && g0.kind === kind ? g0 : store.given['next:' + j.id], s = store.begun[j.id]; if (can.give && g && (g.kind === kind || (g.kind === 'file' && /^(late|check)$/.test(kind)) || (g.kind === 'late' && kind === 'check'))) { if (j.old) j.had = [g.to]; else j.ids = [g.to]; j.gave = nameOfId(g.by); } else if (can.begin && s && s.kind === kind && !lapsed(s)) { j.ids = [s.by]; j.claim = s; }
      // Taken on for a teammate: on the real tracker the database keeps it with them too, so it is with both, and every screen says so.
      // It holds through the steps that follow: a letter that is made gets its own id, and one to file can turn late. Approving stays with whoever may.
      else if (!DEMO && db.me && /^(write|fix|file|late|check|ask|vote)$/.test(kind) && (own().cover?.[j.id] || (j.h && own().cover?.['new-' + j.h.id])) && j.ids.length && !j.ids.includes(db.me.id)) { j.ids = [...j.ids, db.me.id]; j.cover = true; } }
    // Whose list it is (ids) is one thing, who may do it (may) another.
    j.may = /^(position|assign)$/.test(kind) ? everyone() : uniq([...j.ids, ...(more.may || [])]);
    cover(j);      // somebody away is stood in for, whatever the job (away.js)
    // Testimony more than three working days off waits under Later.
    j.later = !j.done && kind === 'write' && !!j.h && !j.late && dayOf(toT(j.h.scheduled_at)) > workday(today, 3);
    // Nobody is behind on what could not have been done: a hearing posted after the time to hand a letter on, or after the Capitol's deadline.
    const up = j.h && (j.h.notice_posted_at || j.h.created_at) ? toT(j.h.notice_posted_at || j.h.created_at) : -1e9, dl = j.h?.testimony_deadline ? toT(j.h.testimony_deadline) : j.cap;
    const hand = HAND[kind] || (/^(position|assign)$/.test(kind) && j.h ? CHOOSE : 0);
    if (hand && !j.done && !j.late) { const ms = toMs(j.cap), t = toT(handTime(ms, hand)), raw = handAt(ms, hand), off = !!offName(raw);
      // Posted after the time to write, moved back off a day nobody works: judged once for every step of the hearing, or the writer is told nobody is late and the approver is behind for it (R-440).
      const w = handAt(ms, HAND.write), moved = toT(handTime(ms, HAND.write));
      if (offName(w) && up >= moved) j.missedIt = moved;        // nobody could have met it, so nobody is late, and the page says why
      else if (t > T0) { j.team = t; if (off) j.from = toT(raw); }      // moved off a day nobody works, and said so where the time stands
      else if (up < t) { const came = j.kind === 'fix' ? j.comment?.at : j.kind === 'approve' ? toT(j.d?.submitted_at) : j.kind === 'second' ? toT(j.d?.approved_at) : null; j.behind = true; j.missed = came != null && came > t ? null : t; } }      // nothing came in for a write: a time of yesterday is still said (null counts as 0, which is today)
    if (j.late && !j.done && (hand || kind === 'late') && up < dl) j.behind = true;   // the Capitol's own deadline has passed, and it is still taken until the hearing: also when only the filing is left (R-440: Team said "Nobody is behind now")
    if (!j.done && kind === 'file' && j.cap - T0 < 2 && j.cap > T0) j.behind = false;
    j.any = !j.done && j.ids.length > 1; j.by = j.byId ? nameOfId(j.byId) : j.ids.length ? nameOfId(j.ids[0]) : b.leads[0] || null; j.reminded = {}; const came = cameAt(j); if (!j.done) pings.forEach(m => (j.had || j.ids).forEach(id => { if (!(came != null && toT(m.created_at) < came) && reminds(m, j, id)) j.reminded[nameOfId(id)] = { by: nameOfId(m.advocate_id), mine: m.advocate_id === db.me?.id, at: toT(m.created_at) }; })); j.nudged = Object.keys(j.reminded); out.push(j); return j;
  };
  const upOf = new Map(); hearings.filter(h => !h.cancelled).forEach(h => h.rows.forEach(r => { if (!upOf.has(r.bill_id)) upOf.set(r.bill_id, []); upOf.get(r.bill_id).push([h, r]); }));
  bills.forEach(b => {
    const raw = b.raw, ds = (db.drafts?.[b.id] || []).filter(d => d.status !== 'cancelled'), mon = b.position === 'm'; let open = 0;
    const deciding = () => b.leadIds.filter(active).length ? [b.leadIds.filter(active)[0]] : deciders(), filer = d => { const id = filerOf(d); return id && active(id) ? [id] : deciding(); };
    ds.forEach(d => {
      const h = draftHearing(d); if (!h || h.status === 'cancelled') return; const start = toT(h.scheduled_at), cap = h.testimony_deadline ? toT(h.testimony_deadline) : start - 24;
      const from = { d, h, code: d.committee, start, doc: d.doc_url || '', approved: d.approved_by ? nameOfId(d.approved_by) : null, byId: d.submitted_by && active(d.submitted_by) ? d.submitted_by : b.leadIds[0] || null, sent: d.submitted_at ? toT(d.submitted_at) : null, seen: d.second_approved_by ? nameOfId(d.second_approved_by) : null };
      if (d.status === 'filed') { if (start > T0 - 8 * 24) add(b, 'file', [d.filed_by || d.submitted_by].filter(Boolean), { ...from, id: d.id, cap, done: 'Filed', at: toT(d.filed_at || h.scheduled_at) }); return; }
      if (b.position == null || (mon && !d.submitted_at && !d.review_note)) return;
      // Asked about for a week. After that it is on nobody's list, and the bill's page keeps the question, with both answers.
      if (ready(d) && start < T0 - 168) { if (b.year === YEAR() && !missed(d) && !db.noFiledUnread) add(b, 'check', [], { ...from, id: d.id, cap: start + 48, over: true, old: true, had: uniq([...filer(d), ...(DEMO && /^(file|late)$/.test(store.given[d.id]?.kind) ? [store.given[d.id].to] : [])]), may: uniq([...filer(d), ...b.leadIds, ...deciders(), ...signOff().filter(a => a.is_admin).map(a => a.id)]) }); return; }
      // Only testimony for a hearing still ahead stands in for asking a chair: one that is over must not hide that the bill needs its next hearing, or its vote.
      if (start < T0 - (ready(d) ? 168 : 48)) return; if (start > T0) open++;
      const late = cap <= T0, over = start <= T0, note = askedIn(d), keep = { ...from, id: d.id, cap: late ? start : cap, late: late && !over, over, asked: note && d.status !== 'draft' ? { ...note, at: toT(note.at) } : null, wrote: store.wrote[d.id] ?? madeFor(d, b), one: byOne(d) };
      if (d.status === 'draft' && !d.review_note && noneFor(b.id, h)) return;
      if (over) { if (ready(d) && !missed(d)) add(b, 'check', filer(d), { ...keep, cap: Math.max(start + 48, T0 + 12) }); return; }           // the hearing has begun and nobody said whether it was filed
      if (d.status === 'draft') add(b, d.review_note ? 'fix' : 'write', writers(d, b), { ...keep, ready: !d.submitted_at && !d.review_note && !store.words[d.id], comment: d.review_note ? { by: note?.by || '', para: note?.para ?? null, text: d.review_note, at: note?.at != null ? toT(note.at) : touched(d) ? null : toT(d.updated_at || d.approved_at || Date.now()) } : null });
      else if (d.status === 'review') {
        // The approver's list; in the last six hours the second approvers' too. Never the writer's.
        const may = approvers(d, h), w = d.submitted_by, ids = reads(d, h, near(h));
        add(b, 'approve', ids, { ...keep, may, fixed: !!note, alsoOwn: may.includes(w) && !ids.includes(w) }); }
      else if (d.status === 'second_review' && !ready(d)) { const s = seconds(d), o = s.filter(x => x !== d.submitted_by); add(b, 'second', o.length ? o : s, { ...keep, may: o.length ? o : s }); }
      // Approved; or it was waiting for the second approval, and is so late now that its one approval is enough.
      else if (ready(d)) add(b, late ? 'late' : 'file', filer(d), keep);
    });
    if (b.stage !== 'second' && !upOf.has(b.id)) return;
    // A hearing with no letter yet. With no position, choosing one comes first.
    const met = new Set();
    (upOf.get(b.id) || []).filter(([, r]) => toT(r.scheduled_at) > T0).forEach(([h, r]) => {
      // one meeting posted twice is one job
      const one = `${r.committee}@${r.scheduled_at}`; if (met.has(one)) return; met.add(one);
      if (b.position != null && noneFor(b.id, r)) { open++; return; }
      if (mon || (b.position != null && (ds.some(d => d.committee === r.committee && (d.hearing_id === r.id || !h.decision || d.status !== 'filed')) || (h.decision && ds.some(d => d.committee === r.committee))))) return;
      if (b.position == null && out.some(j => j.id === `position-${b.id}`)) return;       // one choice for the bill, however many hearings it has
      const cap = h.due, late = cap <= T0; open++;
      if (b.position == null) add(b, 'position', b.leadIds.length ? b.leadIds : deciders(), { id: `position-${b.id}`, h: r, cap: late ? h.at : cap, late, code: r.committee });
      else add(b, 'write', writers(null, b), { id: `new-${r.id}`, h: r, cap: late ? h.at : cap, late, code: r.committee, nodoc: true, ready: true });
    });
    // No hearing, and we want one: somebody has to ask the chair. More than a week off, it waits in Ahead, Bills and Week.
    const s = stands(b); if (!/^(needs|heard|open)$/.test(s) || !b.gate) return; b.needs = b.gate.t; if (open) return;
    // No side yet, and the day to ask for a hearing is a week off or less: nobody can ask until we have one, so choosing it is work (R-440).
    if (s === 'open') { const a = b.askT, last = a.notice ? a.t : b.gate.t, owners = uniq(b.issues.map(i => i.owner_id)).filter(x => x && active(x));
      if (b.at.length && !b.unknown && !b.gate.missed && dayOf(last) - today <= 7 && heldFor('bill', b.id)?.fields?.position === undefined && !out.some(j => j.id === `position-${b.id}`)) add(b, 'position', b.leadIds.length ? b.leadIds : owners.length ? owners : deciders(), { id: `position-${b.id}`, code: b.code, cap: b.gate.t, team: a.notice ? a.t : null, forAsk: b.heard ? 'vote' : 'ask' });      // a bill already heard is waiting for a vote
      return; }
    const vote = s === 'heard', todo = askTodo(raw), a = b.askT, who = todo?.assignee_id && active(todo.assignee_id) ? [todo.assignee_id] : b.leadIds;
    // the last day to ask: the notice has to go up by then
    const last = a.notice ? a.t : b.gate.t, days = dayOf(last) - today;
    const j = { id: `ask-${b.id}-${b.at.join('-')}`, code: b.code, cap: b.gate.t, team: a.notice ? a.t : null, gone: a.passed, gave: todo && !b.leadIds.includes(todo.assignee_id) ? true : null, todo, may: everyone() };
    // Once a chair has been asked to hear or vote on a bill, asking them again is never anybody's job (Nate, 26 Dec 2026): not after some days, not as the last day nears, not when a day they named
    // goes by. The bill's page keeps what was asked and said. Another committee's chair is a first ask (asks are read by committee), and so is a vote after a hearing (read from the hearing on).
    // A vote is asked for from 8 AM the working day after the hearing, never on the day.
    const early = vote && b.heard && T0 < workday(dayOf(b.heard.at), 1) * 24 + 8;
    const done = b.asked || b.promised || b.refused;
    if (done) add(b, vote ? 'vote' : 'ask', [b.ask.byId].filter(Boolean), { ...j, done: b.promised ? 'Promised' : b.refused ? 'Refused' : 'Asked', at: b.ask.at, byId: b.ask.byId });
    // A chair said no, and the bill can still stop: not a job any more. It is kept for the quiet list and the panel until the team has been told on the bill.
    if (b.refused) { const no = Math.max(...b.ask.no.map(id => b.ask.each[id].at)), ids = uniq([...b.leadIds, b.ask.byId]).filter(x => x && active(x)); if (!(db.messages?.[b.id] || []).some(m => !m.deleted_at && toT(m.created_at) >= no && (ids.includes(m.advocate_id) || /said no/i.test(m.body || '')))) tell.push({ id: `no-${b.id}-${b.at.join('-')}`, bill: b.number, b, kind: 'no', ids, may: everyone(), code: b.code, cap: b.gate.t, byId: b.ask.byId, by: nameOfId(b.ask.byId), done: null, soon: false, late: false, team: null }); }
    if (!done && !early) add(b, vote ? 'vote' : 'ask', who, { ...j, soon: days > 7 });
  });
  // One meeting listed twice gives one job.
  const seen = new Set(), jobs = out.filter(j => { if (j.done || !j.h) return true; const k = `${j.b.id}|${j.kind}|${j.code}|${j.h.scheduled_at}`; return seen.has(k) ? false : !!seen.add(k); });
  return { jobs, tell };
}
/** Where a bill stands. needs: no hearing, and it stops without one. set: a hearing is coming. heard: it had one, and no vote is recorded. open: we have no position yet. quiet: we oppose it, so no hearing is good
 *  news. watch: we only monitor it. new: no committee yet. floor: through its committees, waiting for the full House or Senate. final: in its last talks. governor, law, stopped: as they say. */
let coming = new Map();
export function stands(b) {
  if (b.stage !== 'second') return b.stage; if (b.position === 'm') return 'watch'; if (coming.get(b.id)) return 'set';
  if (!b.at.length) return 'new'; if (b.position == null) return 'open'; if (b.position < 0) return 'quiet'; if (b.heard) return 'heard'; if (b.decided) return 'floor'; return b.gate && b.gate.missed ? 'stopped' : 'needs';
}

// ---------- notes, stances, messages ----------
const STANCE = { yes: 2, leaning_yes: 1, leaning_no: -1, no: -2 }, noteOf = (n, byId) => ({ id: String(n.id), raw: n, leg: String(n.legislator_id), who: nameOfId(n.advocate_id), whoId: n.advocate_id, at: n.met_on ? dayT(n.met_on, 12) : toT(n.created_at), made: toT(n.created_at), bill: byId.get(n.bill_id)?.number || null, billId: n.bill_id || null, issueId: n.issue_id || null, text: String(n.body || ''), said: String(n.body || '').replace(/\b([HS][BCR]{1,2})\s?(\d+) \([A-Z]{2,4}(?:\/[A-Z]{2,4})*\)/g, '$1 $2'), answer: n.answer || null, day: n.promised_on ? dayT(n.promised_on, 12) : null, edited: n.edited_at ? toT(n.edited_at) : null, inIt: n.talked_with?.length ? n.talked_with : [n.advocate_id] });
/** a message that names the whole team in a row reads as "@Everyone", which is how it was typed (act.js, tell) */
const everyone = text => text.replace(/(?:@[\p{L}.]+(?:\s+|$)){6,}/gu, x => { const all = (db.advocates || []).filter(a => a.is_active !== false).length, l = new Set(x.trim().split(/\s+/)); return l.size >= all - 1 ? `@Everyone${/\s$/.test(x) ? ' ' : ''}` : x; });
const named = text => { const out = []; for (const a of db.advocates || []) { if (a.is_active === false) continue; const n = nameOfId(a.id).replace(/\.$/, ''); if (/@everyone(?![A-Za-z])/i.test(text) || new RegExp(`@(${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|${a.initials || '\u0000'})(?![A-Za-z])`, 'i').test(text)) out.push(nameOfId(a.id)); } return out; };
export { named };

/** build() -> everything the screens ask about, from the rows as they are now */
export function build() {
  people(); capitol(); const y = YEAR(), byId = new Map(), find = (n, yr) => { const k = String(n).replace(/\s/g, '').toUpperCase(); return (db.bills || []).find(x => x.bill_number === k && +x.session_year === +yr) ? byId.get((db.bills || []).find(x => x.bill_number === k && +x.session_year === +yr).id)?.number || null : null; };
  const bills = (db.bills || []).filter(b => b.tracked !== false).map(raw => billOf(raw, y, find)); bills.forEach(b => byId.set(b.id, b));
  const hearings = hearingsOf(byId, y); coming = new Map(); hearings.forEach(h => { if (!h.cancelled && h.at > now()) h.rows.forEach(r => coming.set(r.bill_id, true)); });
  const { jobs, tell } = jobsOf(bills, hearings), notes = legNotesAll().map(n => noteOf(n, byId)), stances = {}, messages = []; let k = 0;
  (db.stances || []).forEach(s => { const b = byId.get(s.bill_id); if (b && STANCE[s.stance]) stances[`${b.number}|${s.legislator_id}`] = { v: STANCE[s.stance], who: nameOfId(s.updated_by), at: toT(s.updated_at || Date.now()) }; });
  Object.values(db.messages || {}).flat().filter(m => !m.deleted_at && byId.has(m.bill_id)).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))).forEach(m => messages.push({ id: String(m.id), raw: m, n: k++, bill: byId.get(m.bill_id).number, billId: m.bill_id, who: nameOfId(m.advocate_id), to: named(m.body || ''), at: toT(m.created_at), text: everyone(String(m.body || '')) }));
  return { year: y, over: SESSION_OVER, bills, byId, byKey: new Map(bills.map(b => [b.number, b])), hearings, jobs, tell, notes, stances, messages, gates: gatesOf() };
}
// The session's deadlines in order, one for each step: the days on the line at the top of Bills and in Help.
const RULE = { first_triple: 'a bill sent to three committees must be through the first one', second_triple: 'a bill sent to three committees must be through the first one', first_lateral: 'every bill must reach its last committee', second_lateral: 'every bill must reach its last committee', first_decking: 'every bill must be through its last committee', second_decking: 'every bill must be through its last committee', first_crossover: 'the full House or Senate must have voted', second_crossover: 'the full House or Senate must have voted', final_decking: 'House and Senate must agree on one version' };
function gatesOf() {
  const g = new Map(); (DEADLINE_ROWS || []).filter(r => !r.replaces && RULE[gateId(r.key)]).forEach(r => { const id = gateId(r.key), t = dayT(r.deadline_date); if (r.key === 'fiscal') { if (g.get(id)) g.get(id).last = t; return; } if (!g.has(id)) g.set(id, { id, name: { first_crossover: 'Crossover', second_crossover: 'Cross back', final_decking: 'Conference' }[id] || r.label, t, last: t, rule: RULE[id], leg: id.split('_')[0] }); else { const x = g.get(id); x.t = Math.min(x.t, t); x.last = Math.max(x.last, t); } });
  return [...g.values()].sort((a, b) => a.t - b.t);
}
export const seasonOf = () => { const cal = (db.sessionCal || []).slice().sort((a, b) => a.session_year - b.session_year), next = cal.find(c => dayT(c.opening_day, 0) > now()); return { over: SESSION_OVER || (!!next && !cal.some(c => dayT(c.opening_day, 0) <= now() && dayT(c.sine_die) >= now())), opens: next ? dayT(next.opening_day, 10) : null }; };
