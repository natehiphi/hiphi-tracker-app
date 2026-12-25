// HIPHI Staff v2: derived logic (no DOM writes). A VERBATIM copy of the current staff app's pure helpers (app.js at
// commit ac1acb7: filters and facets, deadlines and risk, drafts and their steps, legislators and stances, the weekly
// memo, people search and CSV, inbox rows, alert helpers), with `export` added and the two UI calls in loadTriage
// routed through hooks. v2's own logic (Today, review queue) lives in the screen modules that use it.
import { $, DB, DEADLINES, DEADLINE_ROWS, DEMO, S, SESSION_OVER, SESSION_YEAR, SESSION_BOTH, inSession, newestOf, STAGE_LABEL, SUPABASE_KEY, SUPABASE_URL, advocate, billStop, effStage, esc, fmtDT, fmtDate, hearingStream, hooks, isMine } from './data.js';
import { changedSince, VB } from './data.js';   // R-316 W24: staleFromLine
import { CHAMBER_NAME, HELD_RE, isResolution, stoppedAt } from '../stops.js';
// R-316 W2: one rule on every staff screen. HIPHI never asks a chair to hear a bill it opposes (the public page already
// says "Ask the chair to hold it"), so Oppose and Strongly oppose bills get no hearing ask, no thanks for moving it, and
// are not counted "at risk" or "still need a hearing". Monitor bills never did; Comments bills are W59's question.
// R-316 W34: a bill's companions, one number each. The Capitol stores a few as one ("SB3044,SB3209"), which no reader
// matched; the public app has split them since R-079 (pub/core.js companionsOf, the same code).
export const companionsOf = b => (b?.companions || []).flatMap(c => String(c).split(/[,\s]+/))
  .map(c => c.trim().toUpperCase()).filter(c => /^[A-Z]+\d+$/.test(c) && c !== b.bill_number);
export const wantsHearing = b => !!b && !['monitor', 'oppose', 'strongly_oppose'].includes(b.position);
export const POS_GROUP = { strongly_support: 'support', support: 'support', support_amend: 'support', strongly_oppose: 'oppose', oppose: 'oppose', neutral: 'neutral' };
export let FACTS = new Map();
export function factsOf(b) {
  let f = FACTS.get(b.id); if (f) return f;
  const now = Date.now(), dead = diedish(b), st = dead ? null : stopOf(b);
  f = { pri: b.priority || 0, pos: POS_GROUP[b.position] || 'monitor', posx: b.position || 'monitor', camps: S.billCampaigns[b.id] || [], triple: isTriple(b), carry: isCarry(b),
    lsts: (S.listBills || []).filter(x => x.bill_id === b.id).map(x => x.list_id),
    stand: dead ? 'dead' : st.column || (['governor', 'enacted', 'ballot'].includes(effStage(b)) ? 'done' : 'c'),
    risk: !!st && !SESSION_OVER && wantsHearing(b) && st.column === 'a' && !!st.deadline && !st.deadline.missed && st.deadline.days <= RISK_DAYS,
    hear: S.hearings.some(h => h.bill_id === b.id && h.status !== 'cancelled' && new Date(h.scheduled_at) > now && new Date(h.scheduled_at) - now < 7 * 864e5) };
  FACTS.set(b.id, f); return f;
}
export const facets = () => [
  // No Priority facet since R-175 (Nate 10/5): priority follows the position, so P1 is "Strongly support" below.
  // every position the team can take, strongest first (Nate, 9/18: Strongly support and Strongly oppose were missing)
  { key: 'poss', label: 'Our position', opts: [['strongly_support', 'Strongly support'], ['support', 'Support'], ['support_amend', 'Support with amendments'], ['strongly_oppose', 'Strongly oppose'], ['oppose', 'Oppose'], ['neutral', 'Comments'], ['monitor', 'Monitor']], has: (f, v) => f.posx === v },
  { key: 'stands', label: 'Where it stands', opts: [['a', 'Needs a hearing'], ['b', 'Hearing scheduled'], ['c', 'Through committee'], ['done', 'Governor or law'], ['dead', 'Stopped']], has: (f, v) => f.stand === v },
  { key: 'camps', label: 'Coalition', opts: S.campaigns.map(c => [c.id, c.name]), has: (f, v) => f.camps.includes(v) },
  { key: 'lsts', label: 'List', opts: (S.lists || []).map(l => [l.id, l.title]), has: (f, v) => f.lsts.includes(v) },
];
export const FLAGS = [['riskF', 'At risk', 'no hearing yet and the deadline is a week away or less', f => f.risk], ['hearF', 'Hearing this week', 'a hearing in the next 7 days', f => f.hear], ['tripleF', 'Triple-referred', 'three committees in one chamber', f => f.triple], ['carryF', 'Carried over', 'introduced last year and carried over (R-388)', f => f.carry],
  // Named for what stays, not what goes. Off by default: dead bills already sort to the bottom, so nothing vanishes unasked.
  ['aliveF', 'Still alive', 'leave out bills that died, were vetoed or missed a deadline', f => f.stand !== 'dead']];
export function passes(b, skip) {
  const f = factsOf(b);
  for (const g of facets()) if (g.key !== skip && S[g.key].size && ![...S[g.key]].some(v => g.has(f, v))) return false;
  for (const [k, , , test] of FLAGS) if (k !== skip && S[k] && !(k === 'aliveF' && S.view === 'dead') && !test(f)) return false;
  return !S.stageF || effStage(b) === S.stageF;
}
export const hearingAhead = b => S.hearings.filter(h => h.bill_id === b.id && h.status === 'scheduled' && new Date(h.scheduled_at) > Date.now()).sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at))[0];
export function lensBills(owner = S.owner) {
  let list = S.bills;
  if (owner === 'me' && S.me) list = list.filter(isMine);
  else if (owner && owner !== 'all' && owner !== 'me') list = list.filter(b => (S.assignments[b.id]||[]).includes(owner));
  if (S.q) { const q = S.q.toLowerCase(), qn = q.replace(/\s/g,'');
    list = list.filter(b => b.bill_number.toLowerCase().includes(qn) || (b.title||'').toLowerCase().includes(q)); }
  return list;
}
export const codesOf = code => String(code || '').split('/').map(c => c.trim()).filter(Boolean);
export const cmteName = code => codesOf(code).map(c => S.committees?.[c]?.name || c).join(' / ');
export const streamOf = h => hearingStream(h, S.committees?.[codesOf(h.committee)[0]]?.chamber);
export function deadlineCalendar() {
  // A row that names its own bills (Budget decking and crossover for HB1800 and HB2095, migration 087) carries them.
  const rowOf = (label, date) => (DEADLINE_ROWS || []).find(r => r.label === label && String(r.deadline_date).slice(0, 10) === date);
  return Object.entries(DEADLINES).flatMap(([phase, arr]) => arr.map(([label, date]) => { const r = rowOf(label, date); return { phase, label, date, bills: r && (r.bills || []).length ? r.bills : null }; }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
// A deadline that names its own bills counts only for a list holding one of them (R-119: "Budget decking is today" led
// the Week view and the partner memo for everyone, when it only matters to the budget bill).
export const gateApplies = (g, list) => !g.bills || (list || []).some(b => g.bills.includes(String(b.bill_number).replace(/\s/g, '')));
export function currentDeadline(list = S.bills) {
  const now = Date.now();
  return deadlineCalendar().find(d => gateApplies(d, list) && new Date(d.date + 'T23:59:59-10:00') > now) || null;
}
export function billDeadline(b) {
  return stopOf(b).deadline;
}
// How far ahead the hearing notice must post. House Rule 11.5: 48 hours. The Senate (Rule 21): 72 hours for a bill's
// first Senate committee, 48 for later ones (the Public Access Room's guide). The House counts weekends and holidays
// (HR17, 2011); a floor waiver can shorten either, so the date is the latest a regular notice can go up (R-275).
export const noticeHours = st => (st && st.chamber === 'S' && st.stop === 1 ? 72 : 48);
// The hours run through the weekend, but the clerks post notices on working days: a cutoff that lands on a Saturday or
// Sunday really means the Friday before, by the end of its office day (4:30 PM).
export function noticeCutoff(at, st) {
  const t = new Date(at - noticeHours(st) * 3600e3);
  const dow = new Date(t.toLocaleString('en-US', { timeZone: 'Pacific/Honolulu' })).getDay();
  if (dow !== 0 && dow !== 6) return t;
  const fri = new Date(t.getTime() - (dow === 6 ? 1 : 2) * 864e5).toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' });
  return new Date(`${fri}T16:30:00-10:00`);
}
export function lastSlotBefore(code, dateStr, slots, st) {
  const c = codesOf(code)[0];
  const mine = (slots || []).filter(s => s.code === c);
  if (!mine.length || !dateStr) return null;
  for (let i = 0; i <= 6; i++) {
    const d = new Date(dateStr + 'T12:00:00-10:00'); d.setUTCDate(d.getUTCDate() - i);
    const day = d.toISOString().slice(0, 10);
    const dow = new Date(day + 'T12:00:00-10:00').getUTCDay();
    const s = mine.filter(x => x.weekday === dow).sort((a, b) => b.start_time.localeCompare(a.start_time))[0];
    if (s) { const at = new Date(`${day}T${s.start_time.slice(0, 8)}-10:00`); return { at, noticeBy: noticeCutoff(at, st), room: s.room }; }
  }
  return null;
}

// ---- the Capitol's deadline names, in a few plain words (R-005, DESIGN-AUDIT G-13) ----
// Staff use the Capitol's names with the Capitol and with each other, so the name stays and a few words ride along
// saying what a bill must do by that date. Same meanings as STAGE_GLOSS and Help's glossary, cut to a phrase:
// gateNeed(label, n) finishes "N bills must ... by then" (n === 1: "its"), gateGloss(label) follows a name or a day
// standing alone, as a whole sentence ("Second lateral: bills must reach their last committee"; Today's "Next deadline
// Thu 3/19: bills sent to 3 or more committees must clear their first committee", C-10). Checked against the Public Access Room's calendar:
// triple filing = a bill referred to three or more committees clears the first; lateral = it reaches its last
// committee; decking = it clears the last one, ready for the floor vote; crossover and cross back = that chamber's vote;
// final decking = conference drafts settled (Fiscal: the same for bills that spend money), said as "the House and Senate
// must agree", the conference season card's own words, rather than "settled in conference" (a Capitol word).
const GATE_WORDS = [
  [/triple/i, one => `clear ${one ? 'its' : 'their'} first committee`, 'bills sent to 3 or more committees must clear their first committee'],
  [/lateral/i, one => `clear ${one ? 'its' : 'their'} last committee`,   // R-371 (Nate): one wording, "must clear its last committee by Mon 3/30 (second lateral)"
    'bills must reach their last committee'],
  [/final decking/i, () => 'be agreed by the House and Senate', 'the House and Senate must agree on one version of each bill'],
  [/decking/i, one => `clear ${one ? 'its' : 'their'} last committee`, 'bills must clear their last committee'],
  [/cross ?back|second crossover/i, () => 'pass the second chamber', 'bills must pass the second chamber'],
  [/crossover/i, one => `pass ${one ? 'its' : 'their'} first chamber`, 'bills must pass their first chamber'],
  [/fiscal/i, () => 'be agreed by the House and Senate, if they spend money', 'the House and Senate must agree on bills that spend money'],
  [/sine die/i, null, 'the session’s last day'],
  [/intro/i, null, 'the last day to introduce bills'],
];
const gateWords = label => GATE_WORDS.find(([rx]) => rx.test(label || ''));
export const gateNeed = (label, n = 1) => { const w = gateWords(label); return w && w[1] ? w[1](n === 1) : 'be heard'; };
export const gateGloss = label => gateWords(label)?.[2] || '';
// R-277 ui-critic (C-15): someone who owns no bills and is not an admin (a coalition helper) reads a Capitol deadline as
// what it asks, "Bills must reach their last committee by Mon 3/30", not "Second lateral"; Help keeps the names.
export const plainDeadlines = () => !S.me?.is_admin && !(S.bills || []).some(b => (S.assignments?.[b.id] || []).includes(S.me?.id));
// R-371: the Capitol's name rides along in brackets, so "last committee", "second lateral" and "needs a hearing by" are one deadline.
// Only where the deadline itself is at hand (d.key says first or second); a bare label would be "(lateral)", half a name.
const capName = (label, d) => d?.key && gateWords(label)?.[1] ? ` (${gateName({ phase: d.key, label }).toLowerCase()})` : '';
export const plainGate = (label, day, d) => `Bills must ${gateNeed(label, 2)} by ${day}${capName(label, d)}`;
// A deadline as a heading in the staff screens, the one wording (R-352 FIX-2: My issues said "Must clear Second lateral",
// Who to ask "Must reach their last committee by Mon 3/30", All issues "past second lateral"): what it asks, with its day,
// "Must reach their last committee by Mon 3/30". The Capitol's name stays in the chair email, Help and the bar's tooltip.
export const gateHead = (label, day, d) => { const w = gateWords(label); return w && w[1] ? `Must ${w[1](false)} by ${day}${capName(label, d)}` : `${w?.[2] ? w[2][0].toUpperCase() + w[2].slice(1) : label}, ${day}`; };
// A bill's own deadline by its full name: { key: 'second_lateral', label: 'Lateral' } -> "Second lateral".
export const deadlineName = d => d ? gateName({ phase: d.key || '', label: d.label }) : '';
// A deadline's own name for a screen: B says what it is (the Capitol calls it Triple filing).
export const gateLabel = l => VB && l === 'Triple filing' ? 'Three-committee deadline' : l;
export const gateName = g => /^(first|second)_/.test(g.phase) && /^(Lateral|Decking|Triple filing)$/.test(g.label) ? `${g.phase.startsWith('first') ? 'First' : 'Second'} ${VB && g.label === 'Triple filing' ? 'three-committee deadline' : g.label.toLowerCase()}` : g.label;
export function sessionGates(list) {
  const now = Date.now(), endOf = d => new Date(d + 'T23:59:59-10:00').getTime();
  const live = list.filter(b => wantsHearing(b) && !diedish(b)).map(b => ({ b, st: stopOf(b) }));   // W2: not the bills HIPHI opposes
  const dead = list.filter(b => diedish(b) && b.position !== 'monitor');
  const tag = g => { const d = new Date(g.date + 'T12:00:00-10:00'); return `${g.label} ${d.getUTCMonth() + 1}/${d.getUTCDate()}/${String(d.getUTCFullYear()).slice(2)}`; };
  let nextSeen = false;
  return deadlineCalendar().filter(g => gateApplies(g, list)).map(g => { const past = endOf(g.date) < now, next = !past && !nextSeen; if (next) nextSeen = true;
    const racing = past ? [] : live.filter(x => x.st.deadline && !x.st.deadline.missed && x.st.deadline.date === g.date);
    const noHearing = racing.filter(x => x.st.column === 'a');
    return { ...g, name: gateName(g), past, next, days: Math.floor((endOf(g.date) - now) / 864e5), racing, noHearing,
      p1: noHearing.filter(x => x.b.priority === 1).length, stopped: past ? dead.filter(b => b.died_deadline === tag(g)).length : 0 }; });
}
export const railFor = b => { const r = ['introduced']; if ((b.origin_stops || 0) >= 3) r.push('first_triple');
  r.push('first_lateral', 'first_decking', 'first_crossover'); if ((b.second_stops || 0) >= 3) r.push('second_triple');
  r.push('second_lateral', 'second_decking', 'second_crossover', 'governor', 'enacted'); return r; };
export const railIdx = (b, rail) => { let st = effStage(b);
  if (st === 'dead' && b.died_at_stage) st = b.died_at_stage;
  // Died before its first hearing: it was racing the Triple (or Lateral) date, so mark that stop.
  if (diedish(b) && st === 'introduced') st = rail.includes('first_triple') ? 'first_triple' : 'first_lateral';
  // A bill waiting for its floor vote races Crossover (or the Cross back); an amendment for the ballot sits where the
  // Governor would (R-072).
  const alias = { conference: 'second_crossover', vetoed: 'governor', ballot: 'governor', dead: 'introduced', first_triple: 'first_lateral', second_triple: 'second_lateral',
    first_floor: 'first_crossover', second_floor: 'second_crossover' };
  if (!rail.includes(st)) st = alias[st] || 'introduced';
  return Math.max(0, rail.indexOf(st)); };
export const DK_COMMITTEE = ['introduced','first_triple','first_lateral','first_decking',
  'second_triple','second_lateral','second_decking'];
export const DK_CROSSED = ['first_crossover','second_crossover','conference'];
export const dkOutcome = b => {
  const st = effStage(b);
  if (st === 'enacted') return 'law';
  if (st === 'vetoed') return 'vetoed';
  if (st === 'governor' || st === 'ballot') return 'governor';
  if (st === 'dead' || HELD_RE.test(b.last_action || '')) return 'died';
  return null;                       // still somewhere in the process
};
export function legislativeDay(at = Date.now()) {
  const cal = (S.sessionCal || []).find(c => c.session_year === SESSION_YEAR); if (!cal || !cal.opening_day) return null;
  const off = new Set((cal.off_days || []).map(d => String(d).slice(0, 10)));
  const today = hstDayOf(at), end = cal.sine_die ? String(cal.sine_die).slice(0, 10) : null;
  if (today < String(cal.opening_day).slice(0, 10) || (end && today > end)) return null;
  let n = 0, total = 0, isDay = false;
  for (let d = new Date(String(cal.opening_day).slice(0, 10) + 'T12:00:00-10:00'); ; d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().slice(0, 10); if (end ? k > end : total > 80) break;
    const dow = new Date(k + 'T12:00:00-10:00').getUTCDay(); const counts = dow !== 0 && dow !== 6 && !off.has(k);
    if (counts) { total++; if (k <= today) n++; if (k === today) isDay = true; }
    if (!end && total >= 60) break;
  }
  return { day: n, of: total, today: isDay, text: isDay ? `Legislative day ${n} of ${total}` : `Recess · ${n} of ${total} legislative days done` };
}
export const hstDayOf = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' });

// ---- time, said one way on every screen (R-277 fix 3, W-6) ----
// The review found time left written about 10 ways ("<1h", "in 59m", "due in 28 min", "under an hour", "7h left") and a
// date about 10. Every screen now asks these few functions: a moment is "today 9:30 AM", "tomorrow 9:30 AM",
// "yesterday 1:10 PM", else "Tue 3/17, 9:30 AM"; time left is "28 min", "4 hours", "3 days", and past it "4 hours overdue"
// ("overdue", not "late": amber "late testimony" is the window the Capitol still takes it, A-5 as amended by R-250);
// a chip that must stay small says "28m", "4h", "3d". Always rounded down, never up (R-022): a day early is safe.
const clockOf = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Pacific/Honolulu' });
export function whenAt(t) {
  if (t == null || t === '') return '';
  const ms = new Date(t).getTime(), d = hstDayOf(ms), now = Date.now();
  if (d === hstDayOf(now)) return `today ${clockOf(ms)}`;
  if (d === hstDayOf(now + 864e5)) return `tomorrow ${clockOf(ms)}`;
  if (d === hstDayOf(now - 864e5)) return `yesterday ${clockOf(ms)}`;
  return fmtDT(new Date(ms).toISOString());
}
// "late testimony until 1:10 PM": today needs no day word, any other day does.
export const clockDay = t => whenAt(t).replace(/^today /, '');
// R-277 ui-critic (W-6): testimony past its written deadline that the Capitol still takes, said once, one way, without the
// missed deadline beside it ("Testimony was due yesterday 2:00 PM" next to "4h to file" read as a contradiction):
// "Late, still accepted until 2:00 PM today" / "... until 9:30 AM tomorrow" / "... until Fri 3/20, 9:30 AM".
export const lateLine = (until, { lower = false } = {}) => `${lower ? 'late' : 'Late'}, still accepted until ${timeFirst(until)}`;
// A time after "by" or "until", its clock first on the near days, the one helper for it (R-352 FIX-2: "By today 4:00 PM"
// beside "until 1:10 PM today"): "4:00 PM today", "9:30 AM tomorrow", "Fri 3/20, 9:30 AM".
export function timeFirst(t) { const w = whenAt(t), m = /^(today|tomorrow|yesterday) (.+)$/.exec(w); return m ? `${m[2]} ${m[1]}` : w; }
// R-370 (trial walk 11/11): the one way a deadline's moment is said in the deadline pattern (steps.js stepTime): the day word
// ("today", "tomorrow", else the weekday, with the date from a week out) and the clock without ":00" ("Tue 4 PM", "Wed 9:30 AM").
export function deadlineAt(t) {
  if (t == null || t === '') return '';
  const ms = new Date(t).getTime(), d = hstDayOf(ms), now = Date.now();
  const clock = clockOf(ms).replace(':00', '');
  if (d === hstDayOf(now)) return `today ${clock}`;
  if (d === hstDayOf(now + 864e5)) return `tomorrow ${clock}`;
  if (d === hstDayOf(now - 864e5)) return `yesterday ${clock}`;
  const day = new Date(ms).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Pacific/Honolulu' });
  return ms - now > 6 * 864e5 || ms < now ? `${day} ${new Date(ms).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', timeZone: 'Pacific/Honolulu' })} ${clock}` : `${day} ${clock}`;
}
// R-370 (fourth walk): our own draft, approval or file time, said short for "Late for our 9 AM draft time": the clock alone on
// today ("9 AM"), else the weekday and clock ("Tue 4 PM"), since "our yesterday 4 PM draft time" does not read.
export function teamTimeAt(t) {
  if (t == null || t === '') return '';
  const ms = new Date(t).getTime(), clock = clockOf(ms).replace(':00', '');
  return hstDayOf(ms) === hstDayOf(Date.now()) ? clock : `${new Date(ms).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Pacific/Honolulu' })} ${clock}`;
}
// R-370 (third walk): the Capitol's deadline, said one way everywhere ("Testimony due ..." is that phrase's tail): "today 2 PM",
// "tomorrow 9:30 AM", otherwise the weekday and date: "Wed 3/18, 9:30 AM". Reviewers read "Capitol closes" as the building closing.
export function capitolAt(t) {
  if (t == null || t === '') return '';
  const ms = new Date(t).getTime(), d = hstDayOf(ms), now = Date.now();
  if ([0, 1, -1].some(k => d === hstDayOf(now + k * 864e5))) return deadlineAt(t);
  const o = { timeZone: 'Pacific/Honolulu' };
  return `${new Date(ms).toLocaleDateString('en-US', { weekday: 'short', ...o })} ${new Date(ms).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', ...o })}, ${clockOf(ms).replace(':00', '')}`;
}
// The time between now and `t`: minutes rounded down ("28 min", "59 min"), hours to the nearest hour ("4h59m" reads "5 hours", not
// "4": R-370 second walk, a reviewer saw "in 4 hours" at 9 AM for a 2 PM close), days rounded down: "28 min" / "4 hours" / "3 days"
// (short: "28m" / "4h" / "3d"). It reads Date.now(), which the practice clock moves, so the page and this agree.
export function spanOf(t, { short = false } = {}) {
  const ms = Math.abs(new Date(t).getTime() - Date.now()), h = ms / 36e5;
  if (h < 1) { const m = Math.max(1, Math.floor(ms / 6e4)); return short ? `${m}m` : `${m} min`; }
  if (h < 48) { const n = Math.min(47, Math.max(1, Math.round(h))); return short ? `${n}h` : `${n} hour${n === 1 ? '' : 's'}`; }
  const n = Math.floor(h / 24); return short ? `${n}d` : `${n} days`;
}
// "28 min" before the moment, "4 hours overdue" after it.
export const timeLeft = t => new Date(t).getTime() > Date.now() ? spanOf(t) : `${spanOf(t)} overdue`;
// A deadline in one line: "due today 9:30 AM · 28 min", "was due yesterday 4:00 PM · 17 hours overdue".
export const dueLine = (t, verb = 'due') => t == null ? '' : `${new Date(t).getTime() > Date.now() ? verb : 'was ' + verb} ${whenAt(t)} · ${timeLeft(t)}`;
// How long ago: "just now", "5 min ago", "3 hours ago", "2 days ago", then the date (short: "3h ago", for a narrow column).
export const agoWords = (iso, { short = false } = {}) => { if (!iso) return ''; const ms = Date.now() - new Date(iso).getTime();
  return ms < 0 ? whenAt(iso) : ms < 6e4 ? 'just now' : ms < 7 * 864e5 ? `${spanOf(iso, { short })} ago` : short ? fmtDate(iso) : fmtDT(iso); };
// A room as the Capitol names it, without the videoconference note: "Room 430".
export const roomName = r => String(r || '').replace(/\s*(&|and|via)\s*videoconference/i, '').replace(/^Conference Room\s+/i, 'Room ').trim();
// A hearing in one line: "Tue 3/17, 9:30 AM · Room 430" (the committee, where wanted, goes before it).
export const hearingWhen = h => h ? [whenAt(h.scheduled_at), roomName(h.room)].filter(Boolean).join(' · ') : '';
export const RADAR_DAYS = 14;
export const RADAR_STAGES = ['introduced','first_triple','first_lateral','first_decking',
                      'second_triple','second_lateral','second_decking'];
export function stopOf(b) {
  return billStop(b, { stage: effStage(b), hearings: S.hearings.filter(h => h.bill_id === b.id), outcomes: S.outcomes || {},
    // Final decking and Fiscal share the conference bucket: the first is for non-fiscal bills, the second for bills with a
    // FIN or WAM referral (R-072).
    deadlineFor: key => { const alt = DEADLINE_ROWS.find(r => r.replaces === key && (r.bills || []).includes(b.bill_number));
      if (alt) return { label: alt.label, date: String(alt.deadline_date).slice(0, 10) };
      const last = key === 'final_decking' ? (DEADLINES.conference || [])[0] : key === 'fiscal' ? (DEADLINES.conference || [])[1] : (DEADLINES[key] || []).slice(-1)[0]; return last ? { label: last[0], date: last[1] } : null; } });
}
export const RISK_DAYS = 7;
export const ATTEND_ASKS = false;   // "Someone needs to attend" rows in Action needed
export function riskOf(b) {
  if (SESSION_OVER || !wantsHearing(b) || diedish(b)) return null;
  const st = stopOf(b);
  return st.column === 'a' && st.deadline && !st.deadline.missed && st.deadline.days <= RISK_DAYS ? st : null;
}
export const atRisk = b => !!riskOf(b);

// R-371 (Nate 12 Nov): one fact, one word. An issue's health is worked out here from its bills and nowhere else; My issues,
// All issues, Coalitions, search, the issue page and the bill page all read it (they said On track, At risk and Nothing at
// risk for the same issue). Four words: At risk / On track / Nothing moving / Done.
//   Done            a bill HIPHI supports became law (an issue HIPHI opposes is done when every bill of it stopped);
//   Nothing moving  no bill of it is alive this session;
//   At risk         a live bill on HIPHI's side still needs a hearing, its deadline is two weeks away or less (RADAR_DAYS, the
//                   window My issues always used; riskOf's 7 days stays the bills lists' own), and no bill on the issue is
//                   already past that deadline (then the issue is carried, On track);
//   On track        every other issue with a live bill. An issue HIPHI opposes is At risk once a bill of it has a hearing.
// `key` is verbs.js STATES.issue's (risk, ontrack, stopped, won, none); `word` is what the screen says.
export const HEALTH = { risk: 'At risk', ontrack: 'On track', stopped: 'Nothing moving', won: 'Done', none: 'No bills yet' };
const THROUGH_PHASES = new Set(['governor', 'law', 'ballot']);
export function issueHealth(i) {
  const bills = newestOf((S.billIssues || []).filter(x => x.issue_id === i.id).map(x => (S.bills || []).find(b => b.id === x.bill_id)).filter(b => b && inSession(b) && b.tracked !== false));
  const against = i.stance === 'oppose', going = bills.filter(b => !diedish(b) && !carryIdle(b)), idle = bills.filter(carryIdle), law = bills.some(b => effStage(b) === 'enacted');
  const out = key => ({ key, word: HEALTH[key], bills, going, idle });   // idle: carryovers not moving (R-388)
  if (!bills.length) return out('none');
  if (law) return out(against ? 'stopped' : 'won');
  if (!going.length) return out(against ? 'won' : 'stopped');
  if (against) return out(going.some(b => hearingAhead(b)) ? 'risk' : 'ontrack');
  let side = going.filter(b => b.position && b.position !== 'monitor' && !['strongly_oppose', 'oppose'].includes(b.position));
  if (!side.length) side = going.filter(b => !['strongly_oppose', 'oppose'].includes(b.position));
  const st = new Map(side.map(b => [b.id, stopOf(b)])), dl = b => { const d = st.get(b.id)?.deadline; return d && !d.missed ? d : null; };
  const needy = side.filter(b => wantsHearing(b) && st.get(b.id).column === 'a' && !hearingAhead(b) && dl(b) && dl(b).days <= RADAR_DAYS)
    .sort((x, y) => dl(x).date.localeCompare(dl(y).date));
  if (!needy.length || SESSION_OVER) return out('ontrack');
  const D = dl(needy[0]);
  const carried = side.some(b => { const d = dl(b); return d ? d.date > D.date : THROUGH_PHASES.has(st.get(b.id).phase); });
  return out(carried ? 'ontrack' : 'risk');
}
export const nextDeadline = b => { const st = stopOf(b); return st.phase === 'committee' && st.deadline && !st.deadline.missed ? st.deadline : null; };
export const isTriple = b => (b.origin_stops || 0) >= 3 || (b.second_stops || 0) >= 3;
export function whyDead(b) {
  const m = /^(.*?)\s+(\d+\/\d+\/\d+)$/.exec(b.died_deadline || '');
  // A failed floor vote, and a resolution not adopted by the end of the session, say so: neither missed a deadline in a
  // committee (R-072's every-bill test: 520 resolutions read "Missed the Sine die deadline ... while waiting in FIN").
  if (b.status_text === 'Failed a vote') return 'Failed a floor vote.';
  if (isResolution(b) && effStage(b) === 'dead') return 'Not adopted by the end of the session.';
  // Through its committees and stopped at the floor vote: not "waiting in" a committee (R-072).
  if (m && /_floor$/.test(b.died_at_stage || '')) return `Through committee, but no floor vote before the ${esc(m[1])} deadline on ${m[2]}.`;
  // Waiting in the committee it stopped in, not the last one on its list (HB1278: WLA, not WAM; R-077).
  const at = stoppedAt(b);
  if (m) return `Missed the ${esc(m[1])} deadline on ${m[2]}${at ? ` while waiting in ${esc(at.committee)}` : ''}.`;
  if (b.died_deadline) return `Missed the ${esc(b.died_deadline)} deadline.`;
  if (HELD_RE.test(b.last_action || '') && !/failed to pass/i.test(b.last_action || '')) return 'Deferred by the committee, which ends it for the year.';
  if (/failed to pass/i.test(b.last_action || '')) return 'Failed a floor vote.';
  return effStage(b) === 'vetoed' ? 'Vetoed by the Governor.' : 'Stopped.';
}
export const diedish = b => { const st = effStage(b);
  if (st === 'dead' || st === 'vetoed') return true;
  if (S.hearings.some(h => h.bill_id === b.id && new Date(h.scheduled_at) > new Date())) return false;
  if (HELD_RE.test(b.last_action || '')) return true;
  return SESSION_OVER && !['enacted','governor','ballot'].includes(st); };
// R-388 (Nate 13 Nov): a carryover is a bill introduced in the Legislature's first year (2025, 2027) that carried over into
// its second (2026, 2028) with the same number. The data files it under the second year, so it looked like a new bill and
// an issue whose only "live" bill was a 2025 bill in conference read On track. Nate: assume it will not be revived (nearly
// dead, not fully dead) until it moves in the new year: a hearing, a vote, a new draft.
// Which year it started in: Hawaiʻi's Legislature starts in odd years; in the second year Senate numbers start at SB 2001,
// and House numbers carry on from where the first year stopped (2026: HB 1504 was the first new one, from the
// Capitol data on 13 Nov). A 2028 cut-off goes here once that session's numbers start, or the intro_year column replaces it.
const HB_FIRST_NEW = { 2026: 1504 };
const CARRY_RE = /^Carried over to (?:the )?\d{4}/i;
export function introYear(b) {
  if (!b) return null;
  const y = +(b.session_year || SESSION_YEAR);
  if (b.intro_year) return +b.intro_year;
  if (y % 2) return y;                                     // the first year of a Legislature: nothing carries in
  if (CARRY_RE.test(b.last_action || '')) return y - 1;
  const m = /^(HB|SB)\s*(\d+)$/i.exec(String(b.bill_number || '').trim());
  if (!m) return y;                                        // resolutions and messages never carry over
  const n = +m[2];
  if (m[1].toUpperCase() === 'SB') return n < 2000 ? y - 1 : y;
  return HB_FIRST_NEW[y] && n < HB_FIRST_NEW[y] ? y - 1 : y;
}
// On for everyone since Nate's yes on 13 Nov (R-388: "Yes, turn on"); it began in the practice copy and trials.
const CARRY_ON = true;
export const isCarry = b => CARRY_ON && !!b && introYear(b) < +(b.session_year || SESSION_YEAR);
// "2025 carryover", the words Nate chose for the bill page; '' for a bill of this year.
export const carryWords = b => isCarry(b) ? `${introYear(b)} carryover` : '';
// It moved in the new year: a hearing set or held from 1 January, or a later action that is a vote, a report or a new
// draft. Being carried over, or re-referred in January, is not movement.
const MOVE_RE = /pass|report|reading|conference|agree|disagree|enrol|transmit|veto|signed|act \d|\b[HSC]D ?\d/i;
export function carryMoved(b) {
  if (!isCarry(b)) return true;
  const jan = `${+(b.session_year || SESSION_YEAR)}-01-01`;
  if ((S.hearings || []).some(h => h.bill_id === b.id && h.status !== 'cancelled' && String(h.scheduled_at || '') >= jan)) return true;
  const la = b.last_action || '';
  return String(b.last_action_date || '') >= jan && !CARRY_RE.test(la) && !/referred/i.test(la) && MOVE_RE.test(la);
}
// Carried over and not moving this year: alive on paper, but no issue's health counts it as alive.
export const carryIdle = b => isCarry(b) && !carryMoved(b) && !diedish(b) && effStage(b) !== 'enacted';
export const tierOf = b => {
  const p = b.position;
  if ((p === 'support' || p === 'oppose') && b.priority === 1) return 0;   // strongly
  if (p === 'strongly_support' || p === 'support' || p === 'support_amend' || p === 'strongly_oppose' || p === 'oppose' || p === 'neutral') return 1;
  return 2;                                                                 // monitor / unset
};
export const posLabel = b => {
  const strong = b.priority === 1 ? 'STRONGLY ' : '';
  return { strongly_support: 'STRONGLY SUPPORT', strongly_oppose: 'STRONGLY OPPOSE', support: strong + 'SUPPORT', support_amend: 'SUPPORT W/ AMENDMENTS',
    oppose: strong + 'OPPOSE', neutral: 'COMMENT', monitor: 'MONITOR' }[b.position] || 'MONITOR';
};
export const WORKFLOW_KINDS = [['chat', 'Someone wrote in the chat on a bill I own, follow or took part in'], ['draft_created', 'A draft was created for one of my bills'],
  ['review_requested', 'Someone submitted testimony for my approval'],
  ['second_review_requested', 'A first-time testimony needs my second approval'],
  ['approved', 'Testimony I submitted was approved'],
  ['changes_requested', 'Changes were asked for on my testimony'],
  ['filed', 'Someone marked testimony filed']];
export const TEMPLATE_KINDS = [['hearing_alert', 'Hearing alert (per bill)'], ['hearing_rescheduled', 'Hearing moved'],
  ['hearing_cancelled', 'Hearing cancelled'], ['draft_thread', 'Draft ready (thread reply)'],
  ['reminder_morning', 'Alert: morning of deadline'], ['reminder_before', 'Alert: hours before'],
  ['reminder_after', 'Alert: deadline passed'], ['daily_head', 'Daily list heading'], ['daily_empty', 'Daily list, nothing due']];
export const TOKENS = '{{bill}} {{title}} {{position}} {{priority}} {{owner}} {{committee}} {{hearing}} {{room}} {{deadline}} {{deadline_time}} {{hours}} {{status}} {{draft}} {{tracker}} {{pdf}} {{days}} {{date}}';
// The public profile's ways to help (R-165, pub/myprofile.js HELP_GROUPS), said about the supporter; 'story' is from
// before R-156 and 'quote' is asked beside the stories.
export const INTERESTS = [['testify', 'Would testify at a hearing'], ['call', 'Would call or email legislators'], ['letter-editor', 'Would write a letter to the editor'],
  ['social', 'Would share posts on social media'], ['talk', 'Would talk with friends, family and coworkers'], ['group', 'Would bring it to their church, school or club'],
  ['rally', 'Would come to rallies and Capitol days'], ['meetings', 'Would go to community meetings'], ['host', 'Could host or help at an event'],
  ['translate', 'Could translate'], ['create', 'Could help with writing, design, photos or video'], ['volunteer', 'Wants to volunteer'], ['org', 'Could connect HIPHI with their organization'],
  ['story', 'Has a story to share'], ['quote', 'May be quoted']];
export const ISLANDS = ['Oʻahu', 'Maui', 'Hawaiʻi', 'Kauaʻi'];
// A supporter signed in with a number only has no email (backend 128, R-155): '' or null, never shown, never a name.
export const personName = p => p.name || (p.email || '').split('@')[0] || 'No name yet';
export const whereOf = p => [p.island, p.senate_district ? `SD ${p.senate_district}` : '', p.house_district ? `HD ${p.house_district}` : ''].filter(Boolean).join(' · ');
export const sortPeople = (rows, by) => rows.slice().sort((a, b) => by === 'score' ? (b.score || 0) - (a.score || 0) : by === 'newest' ? String(b.created_at).localeCompare(String(a.created_at)) : by === 'name' ? personName(a).localeCompare(personName(b)) : String(b.last_active || '').localeCompare(String(a.last_active || '')));
export function parsePeopleCSV(text) {
  const lines = []; let cur = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (inQ) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; } else field += c; }
    else if (c === '"') inQ = true; else if (c === ',') { cur.push(field); field = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; cur.push(field); lines.push(cur); cur = []; field = ''; } else field += c; }
  if (field || cur.length) { cur.push(field); lines.push(cur); }
  const head = (lines.shift() || []).map(h => h.trim().toLowerCase());
  const col = (...names) => head.findIndex(h => names.some(n => h === n || h.includes(n)));
  const ci = { email: col('email', 'e-mail'), name: col('full name', 'name'), first: col('first'), last: col('last', 'surname'), phone: col('phone', 'mobile', 'cell'), tags: col('tags', 'groups', 'labels'), interests: col('interests'), optin: col('opt', 'subscribed', 'action alerts', 'consent', 'status') };
  const yes = x => /^(yes|true|1|subscribed|opted?[ -]?in|active)$/i.test(String(x || '').trim());
  const rows = [];
  for (const l of lines) { if (ci.email < 0) break; const email = (l[ci.email] || '').trim(); if (!email.includes('@')) continue;
    const name = ci.name >= 0 && !(ci.name === ci.first) ? (l[ci.name] || '').trim() : [l[ci.first], l[ci.last]].filter(Boolean).join(' ').trim();
    rows.push({ email, name: name || null, phone: ci.phone >= 0 ? (l[ci.phone] || '').trim() || null : null,
      tags: ci.tags >= 0 ? (l[ci.tags] || '').split(/[;,|]/).map(x => x.trim()).filter(Boolean) : [], interests: ci.interests >= 0 ? (l[ci.interests] || '').split(/[;,|]/).map(x => x.trim().toLowerCase()).filter(x => INTERESTS.some(([k]) => k === x)) : [],
      action_alerts: ci.optin >= 0 ? yes(l[ci.optin]) : null }); }
  return { rows, cols: head };
}
export function exportPeopleCSV(rows) {
  const q = x => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const head = ['name', 'email', 'phone', 'island', 'senate_district', 'house_district', 'account', 'action_alerts', 'bills_followed', 'actions', 'emails_sent', 'emails_opened', 'tags', 'interests', 'last_active', 'engagement'];
  const lines = [head.join(',')].concat(rows.map(p => [p.name, p.email, p.phone, p.island, p.senate_district, p.house_district, p.has_account ? 'yes' : 'no', p.action_optin ? 'yes' : 'no', (p.bill_ids || []).map(id => billById(id)?.bill_number || '').filter(Boolean).join(' '), p.actions, p.emails_sent, p.emails_opened, (p.tags || []).join('; '), (p.interests || []).join('; '), p.last_active ? String(p.last_active).slice(0, 10) : '', p.score].map(q).join(',')));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv' })); a.download = `hiphi-people-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
}

export function parseTrackerCsv(text) {
  const rows = []; let row = [], field = '', q = false; text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += ch; }
  if (field || row.length) { row.push(field); rows.push(row); }
  const hi = rows.findIndex(r => r.includes('Bill Number')); if (hi < 0) return [];
  const h = rows[hi], ix = n => h.indexOf(n);
  return rows.slice(hi + 1).map(r => ({ num: (r[ix('Bill Number')] || '').replace(/\s+/g, '').toUpperCase(), coalition: (r[ix('Coalition')] || '').trim(), position: (r[ix('Coalition Position')] || '').trim() }))
    .filter(r => /^(HB|SB)\d+$/.test(r.num));
}
export const unslack = t => String(t || '').replace(/<([^|>]+)\|([^>]+)>/g, '$2').replace(/<([^>]+)>/g, '$1').replace(/[*_]/g, '').replace(/\s+/g, ' ').trim();
export const billById = id => S.bills.find(b => b.id === id);
// The bill's own share page on the public site (b/HB2121, or b/2026/HB2121 for an earlier session; R-110, R-117): pasted
// into a text or a post it previews with the bill's name, and the friend's arrival counts as a share. With an ask
// (R-169), the page for that ask: b/HB2121-testify previews "Speak up by Wed, Mar 18: ..." and opens the testimony
// walkthrough. Without one, b/HB2121 carries the bill's ask of the moment (the public site's share pages job).
// The practice copy (in session) links the practice copy's own pages (b/demo/, R-169), which preview its in-session cards.
// The year is in every link staff share too (C5-2, R-199): b/2026/HB2121, so next session's HB 2121 never takes it over.
export const sharePageUrl = (b, ask = '') => `${PUBLIC_APP().replace(/track\.html$/, '')}b/${DEMO && !SESSION_OVER ? 'demo/' : b.session_year ? b.session_year + '/' : ''}${String(b.bill_number).replace(/\s/g, '')}${ask ? `-${ask}` : ''}`;
// The public's response to a bill (R-117): follows (follower_counts, the public page's own number, Z1-7) and the actions people with accounts marked
// (public_action_counts). Staff only, counts only, nothing personal. '' when nobody has.
export const publicResponse = b => (S.pubCounts || {})[b.id] || null;
// Where the ask written on the Public tab reaches people (X10-3, R-180 wave 3): the public page at once, and by email only inside a
// follower's hearing alert that has not gone yet (the 4:30 pm daily email, migration 109: the first one after the hearing was set).
// Once that has gone, the ask reaches people by email only as a supporter email. The ask is never sent anywhere else.
export function next430(from) { const d = new Date(from - 10 * 36e5); d.setUTCHours(16, 30, 0, 0); let t = d.getTime() + 10 * 36e5; if (t <= from) t += 864e5; return t; }
export function askReach(b) {
  const h = hearingAhead(b), n = publicResponse(b)?.followers || 0, now = Date.now(), lines = [];
  lines.push(b.is_public && b.tracked !== false ? (liveAsk(b) ? 'On the public page now.' : 'Nothing on the public page yet.') : 'Not on the public page yet: turn on “On the public page” above.');
  const open = h && (!h.testimony_deadline || new Date(h.testimony_deadline) > now);
  if (S.emailCfg && S.emailCfg.enabled === false) return { lines: [...lines, 'Email to the public is off for now, so nothing goes out by email yet.'], again: false };
  if (!h || !open) return { lines: [...lines, 'By email: only as a supporter email, since no hearing alert is coming.'], again: true };
  const gone = h.created_at ? next430(Date.parse(h.created_at)) <= now : false;
  if (!gone) { const t = next430(now), same = new Date(t - 10 * 36e5).toISOString().slice(0, 10) === new Date(now - 10 * 36e5).toISOString().slice(0, 10);
    return { lines: [...lines, `By email: in ${same ? 'tonight’s' : 'tomorrow’s'} hearing alert, to ${n === 1 ? '1 follower' : `${n} followers`}.`], again: false }; }
  return { lines: [...lines, 'The hearing alert already went. To reach people by email now, send it as a supporter email.'], again: true };
}
// v4 (R-269, C-15): the public's counts say whose they are ("Public: …") and "plan to attend", so they never read as the
// team's own "going" and "testimony filed" beside them on the hearing page.
// The public's response in Outreach's words and order ("Public: 43 followers · 5 testified · 4 emailed · 2 plan to attend"),
// one wording for one fact on the Public tab, the hearing page and This week's asks (C-15; it said "43 follow").
export function publicWords(b) {
  const c = publicResponse(b); if (!c) return '';
  const n = x => Number(x).toLocaleString();
  const parts = [c.followers ? `${n(c.followers)} ${c.followers === 1 ? 'follower' : 'followers'}` : '', c.testimonies ? `${n(c.testimonies)} testified` : '', c.emails ? `${n(c.emails)} emailed` : '',
    c.attending ? `${n(c.attending)} ${c.attending === 1 ? 'plans' : 'plan'} to attend` : '', c.shares ? `${n(c.shares)} shared` : ''].filter(Boolean);
  return parts.length ? `Public: ${parts.join(' · ')}` : '';
}
// The share kit (R-117): the bill's share page and a ready message, the ask from the Public tab, the deadline, the link.
// A hearing ahead links the testimony page, which opens the walkthrough (R-169); otherwise the bill's ask of the moment.
// v4 (R-269, C-15): the message goes to the public, so the number is spaced and has no draft code ("HB 2121", not "HB2121 HD2")
// and the hearing is not named by its committee code ("The HHS/CPN hearing"): the link's page names the committee in words.
export function shareKit(b, h) {
  const num = String(b.bill_number || '').replace(/^([A-Z]+)\s*(\d)/, '$1 $2');
  const link = sharePageUrl(b, h && new Date(h.scheduled_at) > Date.now() ? 'testify' : ''), name = b.nickname ? `${b.nickname} (${num})` : num;
  const ask = liveAsk(b).replace(/([^.!?])$/, '$1.') || `Please speak up on ${name}.`;
  const when = h && h.testimony_deadline && new Date(h.testimony_deadline) > Date.now() ? ` Testimony is due ${fmtDT(h.testimony_deadline)}.` : h && new Date(h.scheduled_at) > Date.now() ? ` The hearing is ${fmtDT(h.scheduled_at)}.` : '';
  return { link, message: `${ask}${when} It takes a few minutes: ${link}` };
}
// R-316 W32 (A-18): the tracker's own notes ("Hearing notice received ... no alerts sent", kind 'system') are updates, not
// something to answer; its health alerts stay in To answer, since an admin has to act on them.
// V26: the deadline reminders are no longer listed in the Inbox (they live on the step, steps.js "Reminder sent"), so they
// are not counted in the sidebar's number or the phone's bell either: the count equals Messages' (inbox.js messagesCount).
const toAnswer = i => i.direct && i.kind !== 'deadline' && !(i.kind === 'system' && !/^Bill Tracker health/i.test(i.title || ''));
export const inboxCount = () => (S.inbox || []).filter(i => toAnswer(i) && i.unread).length;
export function inboxRows() {
  const v = S.inboxView ??= { tab: 'needs', kind: '', unreadOnly: false, sort: 'new', q: '', group: true };
  let rows = (S.inbox || []).filter(i => v.tab === 'all' || (v.tab === 'needs' ? toAnswer(i) : !toAnswer(i)));
  if (v.kind) rows = rows.filter(i => i.kind === v.kind);
  if (v.unreadOnly) rows = rows.filter(i => i.unread);
  if (v.q.trim()) { const q = v.q.trim().toLowerCase(); rows = rows.filter(i => [i.bill_number, i.title, i.body].join(' ').toLowerCase().includes(q)); }
  const cmp = v.sort === 'pri' ? (x, y) => (x.priority || 9) - (y.priority || 9) || String(y.at).localeCompare(String(x.at))
    : v.sort === 'bill' ? (x, y) => String(x.bill_number || 'zzz').localeCompare(String(y.bill_number || 'zzz'), 'en', { numeric: true }) || String(y.at).localeCompare(String(x.at))
    : (x, y) => (y.unread - x.unread) || (y.direct - x.direct) || String(y.at).localeCompare(String(x.at));   // what needs you before news (Everything)
  return rows.sort(cmp);
}
// ---- the weekly memo (memo.js). Two audiences (R-022, wave 3 #19). The team's keeps where our testimony stands, in
// plain words. The partners' can go to a coalition as it is: HIPHI's position on every line, the Capitol's steps in
// plain words (plainAction, never its raw sentence cut mid-name), the coalition's public name, a link to each bill's
// public page and the public ask - and nothing internal (no testimony steps, owners or priorities).
// "At risk" is riskOf() (RISK_DAYS, 7 days), the same as Bills and Today; it used to mean 14 days here. The bills
// racing the deadline after it have their own heading, named for its day ("Needs a hearing by Mon 3/30").
export const MEMO_SAYS = { strongly_support: 'HIPHI strongly supports', support: 'HIPHI supports', support_amend: 'HIPHI supports with changes',
  strongly_oppose: 'HIPHI strongly opposes', oppose: 'HIPHI opposes', neutral: 'HIPHI is commenting' };   // the public page's words (pub/core.js POS_SAYS)
const MEMO_TESTIMONY = { draft: 'being written', review: 'waiting for approval', second_review: 'waiting for second approval', approved: 'ready to file', filed: 'filed' };
const memoDay = d => fmtDate(d, { weekday: 'short' }).replace(',', '');   // "Mon 3/30"
// ---- the partner update in partners' words (R-277 fix 7, W-3) ----
// It is pasted into partner emails, and it carried about 18 committee codes, the legislative day and "3 days to second
// triple filing" (C-15: codes are for staff screens, never a public screen or email). For partners a committee is its
// name ("the Senate Health and Human Services committee"), a Capitol deadline says what bills must do by it, and the
// legislative day is left out. The team's memo keeps the words staff use. Dates stay absolute: an email is read later.
export function cmtePlain(code) {
  const cs = codesOf(code).map(c => S.committees?.[c] ? { ch: S.committees[c].chamber === 'S' ? 'Senate' : 'House', name: S.committees[c].name } : { ch: '', name: c });
  if (!cs.length) return 'a committee';
  if (cs.length === 1) return `the ${cs[0].ch ? cs[0].ch + ' ' : ''}${cs[0].name} committee`;
  const one = cs.every(c => c.ch === cs[0].ch), names = cs.map(c => c.name), list = names.length === 2 ? `${names[0]}, and ${names[1]}` : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
  return one ? `${cs.length === 2 ? 'two' : cs.length === 3 ? 'three' : cs.length} ${cs[0].ch ? cs[0].ch + ' ' : ''}committees: ${list}` : `the ${cs.map(c => `${c.ch} ${c.name}`.trim()).join(' and ')} committees`;
}
// Any committee code in a sentence, spelled out ("in HHS" -> "in the Senate Health and Human Services committee"), and
// a Capitol deadline's name said as what it asks ("Missed the Second lateral deadline" -> "Missed the deadline to reach
// its last committee").
const CODE_RX = /\b([A-Z]{2,4}(?:\/[A-Z]{2,4})*)\b/g;
export const partnerWords = t => String(t || '')
  .replace(/\bthe ((?:(?:first|second) )?(?:triple filing|lateral|decking)|(?:first |second )?crossover|cross ?back|final decking)\b( deadline)?/gi, (m, g) => `the deadline to ${gateNeed(g, 1)}`)
  .replace(/\b((?:first|second) (?:triple filing|lateral|decking))\b/gi, (m, g) => `the deadline to ${gateNeed(g, 1)}`)
  .replace(CODE_RX, (m, c) => codesOf(c).every(x => S.committees?.[x]) ? cmtePlain(c) : m);
// The Capitol's step in plain words. The vote count goes first: it is where the old memo cut a name in half at 140
// characters ("…Representative(s) Garrett, Am"). A sentence plainAction has no words for is kept whole when short, or
// cut at a word.
function memoStep(t) {
  const s = String(t || '').replace(/\s+/g, ' ').replace(/[.;]?\s*(The votes were|\bAyes?[,:(]|\bAye\(s\)).*$/i, '').trim().replace(/\.$/, '');
  if (/Passed Final Reading/i.test(s)) return /amend/i.test(s) ? 'Passed final reading, amended' : 'Passed final reading';
  const [p] = plainAction(s);
  if (p !== s && !p.endsWith('…')) return p;
  return s.length <= 140 ? s : s.slice(0, 139).replace(/\s\S*$/, '').replace(/[,;:]$/, '') + '…';
}
export function memoData() {
  const v = S.memoView ??= { who: 'me', coalition: '', audience: 'team' }, partners = v.audience === 'partners', now = Date.now(), wk = 7 * 864e5;
  // The team's memo is about the reader's bills, the ones they own or follow ("Everyone" is one choice away). A partner
  // memo is about the coalition, whoever owns the bills, and only the ones where HIPHI has taken a position.
  const mine = !partners && v.who === 'me';
  const inScope = b => (partners ? !!MEMO_SAYS[b.position] : b.position !== 'monitor') && (!mine || isMine(b)) && (!v.coalition || (S.billCampaigns[b.id] || []).includes(v.coalition));
  const bills = S.bills.filter(inScope).sort((a, b) => (a.priority || 9) - (b.priority || 9) || a.bill_number.localeCompare(b.bill_number, 'en', { numeric: true }));
  const live = bills.filter(b => !diedish(b)), ids = new Set(bills.map(b => b.id));
  const short = b => { if (b.nickname) return b.nickname;   // the memo names a bill the way the team does
    const t = blurb(b, 400).replace(/[.…]+$/, ''); if (t.length <= 85) return t; const cut = t.slice(0, 85); return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '').replace(/\s+(a|an|the|of|to|for|and|or|in|on|as|by|with|that)$/i, '') + '…'; };
  // One line of the memo: the bill, HIPHI's position, then what the section says about it. A partner's line links the
  // bill's public page, where the bill is on it.
  // A bill with testimony open links its testify page (b/HB2121-testify, the walkthrough), not the plain bill page: the
  // memo carried no ask, and partners landed where they could not act (R-267).
  const line = (b, text, ask = '') => ({ num: billNum(b).replace(/^(\D+)/, '$1 '), name: short(b), text: `${MEMO_SAYS[b.position] ? MEMO_SAYS[b.position] + '. ' : ''}${text}`,
    href: partners && b.is_public && b.tracked !== false ? sharePageUrl(b, ask) + via : '' });
  // R-316 W45: the partner update's links say where they came from, so its visits count apart from a friend's link.
  const via = `?utm_source=partner-update&utm_campaign=${(S.campaigns.find(c => c.id === v.coalition)?.slug || 'all').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'all'}`;   // the share page: a partner's text previews with the bill's name (R-117)
  const more = (n, what = 'more') => n > 0 ? [`…and ${n} ${what}.`] : [];
  const when = x => x.days <= 0 ? 'today' : x.days === 1 ? 'tomorrow' : `${x.days} days`;
  const monday = (() => { const d = new Date(hstDayOf(now) + 'T12:00:00-10:00'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'Pacific/Honolulu' }); })();
  const coal = v.coalition ? S.campaigns.find(c => c.id === v.coalition) : null, coalName = coal ? coal.public_name || coal.name : '';
  const clock = sessionClock(bills), g = sessionGates(bills).find(x => !x.past);
  const title = partners ? `${coal ? coalName + ': w' : 'W'}eek of ${monday}`   // R-277 fix 7: the deadline is explained in the intro
    : `${coal ? coalName + ': w' : 'W'}eek of ${monday}${g ? `, ${g.days <= 0 ? g.name + ' is today' : `${when(g)} to ${g.name.toLowerCase()}`}` : ''}`;
  const ld = legislativeDay(), p1 = bills.filter(b => b.priority === 1).length;
  // The next two deadlines, as Bills shows them (decision 3).
  // R-316 W33: not "clear committee" for a floor or conference deadline. R-336 V35: this note sat inside the template
  // string, so "// R-316 W33: ..." was pasted into every copied memo; it lives out here now.
  const race = (x, then) => `${x.racing}${then ? '' : ` must ${gateNeed(x.name, x.racing)}`} by ${x.name.toLowerCase()} on ${memoDay(x.date)}${x.noHearing.length ? ` (${x.noHearing.length} with no hearing yet)` : ''}`;
  const races = clock && clock.racing ? ` ${race(clock)}${clock.then ? `, and ${race(clock.then, true)}` : ''}.` : '';
  // Partners: "The next Capitol deadline is Thu 3/19: by then 1 of these bills must clear its first committee (it has a hearing)."
  const racePlain = x => `by ${memoDay(x.date)}, ${x.racing === 1 ? '1 of these bills' : `${x.racing} of these bills`} must ${gateNeed(x.name, x.racing)}${x.noHearing.length ? ` (${x.noHearing.length} with no hearing yet)` : ''}`;
  const racesPlain = clock && clock.racing ? ` Capitol deadlines next: ${racePlain(clock)}${clock.then ? `; ${racePlain(clock.then)}` : ''}.` : '';
  const who = partners ? `HIPHI has a position on ${bills.length} bill${bills.length === 1 ? '' : 's'}${coal ? ` in ${coalName}` : ''}` : `${v.who === 'me' ? 'You own or follow' : 'We have a position on'} ${bills.length} bill${bills.length === 1 ? '' : 's'}${p1 ? ` (${p1} top priority)` : ''}`;
  const intro = partners ? `${who}: ${live.length} still moving, ${bills.length - live.length} stopped.${racesPlain}`   // no legislative day for partners (W-3)
    : `${ld ? ld.text + '. ' : ''}${who}: ${live.length} still moving, ${bills.length - live.length} stopped.${races}`;
  const sections = [];
  // hearings in the next seven days. The team reads where our testimony stands; partners read when theirs is due.
  const hs = S.hearings.filter(h => ids.has(h.bill_id) && h.status !== 'cancelled' && new Date(h.scheduled_at) > now && new Date(h.scheduled_at) - now < wk).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  if (hs.length) sections.push(['Hearings this week', hs.map(h => { const b = billById(h.bill_id), d = draftFor(b.id, h.committee), open = h.testimony_deadline && new Date(h.testimony_deadline) > now;
    const at = `${h.committee} hearing ${fmtDT(h.scheduled_at)}${h.room ? ', ' + roomName(h.room) : ''}.`;
    const atP = `Heard by ${cmtePlain(h.committee)} on ${fmtDT(h.scheduled_at)}${h.room ? ', ' + roomName(h.room) : ''}.`;   // R-277 fix 7
    if (partners) return open ? line(b, `${atP} Written testimony is due ${fmtDT(h.testimony_deadline)}: please submit yours, the link shows how.`, 'testify') : line(b, atP);
    return line(b, `${at} ${d ? `Our testimony is ${MEMO_TESTIMONY[d.status] || 'started'}` : 'No testimony started yet'}${(!d || !['filed', 'approved'].includes(d.status)) && open ? `, due ${fmtDT(h.testimony_deadline)}` : ''}.`); })]);
  // moved in the last seven days
  const sig = /pass(ed)? (second|third|final) reading|recommend(s|ed)? (that the measure be )?pass|reported from|transmitted to|received from|conference committee|enrolled|governor|became law|act \d+/i;
  const moved = live.filter(b => b.last_action_date && now - new Date(b.last_action_date + 'T12:00:00-10:00') < wk && sig.test(b.last_action || ''));
  if (moved.length) sections.push(['Moving', moved.slice(0, 12).map(b => line(b, `${(partners ? partnerWords : String)(memoStep(b.last_action))} (${fmtDate(b.last_action_date)}).`)).concat(more(moved.length - 12))]);
  // no hearing yet: at risk (riskOf, a week or less), then the bills racing the next deadline after that
  const waiting = live.map(b => ({ b, st: stopOf(b) })).filter(x => x.st.column === 'a' && x.st.deadline && !x.st.deadline.missed && !SESSION_OVER);
  const where = st => partners ? (st.committee ? `Waiting in ${cmtePlain(st.committee)}` : `Waiting to be sent to a ${CHAMBER_NAME[st.chamber] || ''} committee`.replace('a  ', 'a '))   // R-277 fix 7
    : st.committee ? `Waiting in ${st.committee}` : `Waiting for a ${CHAMBER_NAME[st.chamber] || 'committee'} referral`;
  const risk = waiting.filter(x => riskOf(x.b)).sort((x, y) => x.st.deadline.days - y.st.deadline.days || (x.b.priority || 9) - (y.b.priority || 9));
  if (risk.length) sections.push(['At risk: no hearing yet', risk.slice(0, 12).map(({ b, st }) => line(b, `${where(st)}; needs a hearing by ${memoDay(st.deadline.date)} (${when(st.deadline)}).`)).concat(more(risk.length - 12, 'more in the same position'))]);
  const later = waiting.filter(x => !riskOf(x.b)), next = later.map(x => x.st.deadline.date).sort()[0];
  const racing = later.filter(x => x.st.deadline.date === next).sort((x, y) => (x.b.priority || 9) - (y.b.priority || 9) || x.b.bill_number.localeCompare(y.b.bill_number, 'en', { numeric: true }));
  if (racing.length) sections.push([`Needs a hearing by ${memoDay(next)}`, racing.slice(0, 12).map(({ b, st }) => line(b, `${where(st)}.`)).concat(more(racing.length - 12, 'more in the same position'))]);
  // stopped in the last seven days
  const died = bills.filter(b => { if (!diedish(b) || !b.died_deadline) return false; const m = /(\d+)\/(\d+)\/(\d+)$/.exec(b.died_deadline); if (!m) return false; const t = new Date(`20${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}T23:59:59-10:00`).getTime(); return now - t < wk && now >= t; });
  if (died.length) sections.push(['Stopped this week', died.slice(0, 12).map(b => line(b, (t => partners ? partnerWords(t) : t)(whyDead(b).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')))).concat(more(died.length - 12))]);
  // what supporters (and partners) can do: the ask on each bill's public page, which shows an ask only through its date
  // (an undated ask is not shown there, so it is not one here either; R-180)
  const today = hstDayOf(now), asks = live.filter(b => b.public_action && (DEMO || (b.public_action_until && b.public_action_until >= today)));
  if (asks.length) sections.push(['How you can help', asks.slice(0, 8).map(b => ({ ...line(b, b.public_action.replace(/\s+/g, ' ').trim()), text: b.public_action.replace(/\s+/g, ' ').trim() }))]);
  // The foot points a partner at the coalition's own public page (a coalition's slug opens it, pub/find.js).
  const foot = partners && coal?.slug ? { text: `Every ${coalName} bill, with hearing dates and how to testify:`, href: `${PUBLIC_APP()}#/issue/${encodeURIComponent(coal.slug)}` }
    : { text: 'Every bill, with hearing dates and how to testify:', href: PUBLIC_APP() };
  return { title, intro, sections, foot, partners, empty: !sections.length };
}
// Both copies come from the same lines. In plain text a partner's link goes on its own line under the bill; for email
// the bill number is the link. A line is an object; "…and 3 more" is a plain string.
const memoLineText = i => typeof i === 'string' ? '• ' + i : `• ${i.num} (${i.name}): ${i.text}${i.href ? `\n  ${i.href}` : ''}`;
const memoLineHTML = i => typeof i === 'string' ? `<li>${esc(i)}</li>`
  : `<li>${i.href ? `<a href="${esc(i.href)}" target="_blank" rel="noopener"><b>${esc(i.num)}</b></a>` : `<b>${esc(i.num)}</b>`} (${esc(i.name)}): ${esc(i.text)}</li>`;
export const memoText = m => [m.title.toUpperCase(), '', m.intro, ...m.sections.flatMap(([h, items]) => ['', h.toUpperCase(), ...items.map(memoLineText)]), '', `${m.foot.text} ${m.foot.href}`].join('\n');
export const memoHTML = m => `<h2>${esc(m.title)}</h2><p>${esc(m.intro)}</p>${m.sections.map(([h, items]) => `<h3>${esc(h)}</h3><ul>${items.map(memoLineHTML).join('')}</ul>`).join('')}<p>${esc(m.foot.text)} <a href="${esc(m.foot.href)}" target="_blank" rel="noopener">${esc(m.foot.href)}</a></p>`;
export const STANCES = [['yes', 'Yes', 'st-yes'], ['leaning_yes', 'Leaning yes', 'st-lean'], ['unknown', 'Unknown', 'st-unk'], ['leaning_no', 'Leaning no', 'st-leanno'], ['no', 'No', 'st-no']];
export const plain = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ʻ‘’`]/g, '').toLowerCase();
export const legById = id => (S.legislators || []).find(l => l.id === Number(id));
export const legTitle = l => l.chamber === 'S' ? 'Sen.' : 'Rep.';
export const legsOf = code => { const cs = codesOf(code), rank = { chair: 0, vice_chair: 1, member: 2 }, by = new Map();
  for (const m of S.committeeMembers || []) { if (!cs.includes(m.committee)) continue; const l = legById(m.legislator_id); if (!l) continue;
    const x = by.get(l.id); if (!x) { by.set(l.id, { ...m, l, roles: { [m.committee]: m.role } }); continue; }
    x.roles[m.committee] = m.role; if (rank[m.role] < rank[x.role]) { x.role = m.role; x.committee = m.committee; } }
  return [...by.values()].sort((a, b) => rank[a.role] - rank[b.role] || cs.indexOf(a.committee) - cs.indexOf(b.committee) || a.l.sort_name.localeCompare(b.l.sort_name)); };
export const stanceOf = (billId, legId) => (S.stances || []).find(x => x.bill_id === billId && x.legislator_id === legId) || { stance: 'unknown', note: null, contact_id: null };
export const legsForSponsors = b => { const out = []; for (const sp of b.sponsors || []) { const raw = String(sp.n || sp.name || sp).replace(/\(.*?\)/g, '').trim(); if (!raw) continue;
  const key = raw.toLowerCase().replace(/[^a-z ]/g, '').trim(); const hit = (S.legislators || []).find(l => { const sn = l.sort_name.toLowerCase().split(',')[0].replace(/[^a-z ]/g, '').trim(); return sn === key || key.endsWith(' ' + sn) || key === sn.split(' ').pop(); });
  if (hit && !out.some(x => x.id === hit.id)) out.push(hit); } return out; };
export const legPhoto = (l, cls = 'lphoto') => l.photo_url ? `<img class="${cls}" src="${esc(l.photo_url)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls} none',textContent:'${esc((l.name || '?')[0])}'}))">` : `<span class="${cls} none">${esc((l.name || '?')[0])}</span>`;
export const looksLikeAddress = q => /\d/.test(q) && q.trim().length >= 3;
export async function supaAnon() { if (S.supa) return S.supa; if (!S.supaAnon) { const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm'); S.supaAnon = createClient(SUPABASE_URL, SUPABASE_KEY); } return S.supaAnon; }
export async function geoSuggest(q) { const { data, error } = await (await supaAnon()).rpc('address_suggest', { q, n: 8 }); if (error) throw error; return data || []; }
export async function geoDistricts(pt) { if (pt.sd && pt.hd) return { found: true, senate: pt.sd, house: pt.hd }; const { data } = await (await supaAnon()).rpc('districts_at', { lat: pt.lat, lon: pt.lon }); const d = data?.[0]; return { found: !!(d?.sd || d?.hd), senate: d?.sd, house: d?.hd }; }
export const ALERT_STATUS = { draft: ['Draft', 'c-gray'], returned: ['Sent back', 'c-red'], submitted: ['Waiting for approval', 'c-gold'], approved: ['Approved, not sent', 'c-teal'], sent: ['Sent', 'c-green'] };
// Who approves (098, R-103, Nate 9/30): an admin or an approver (Kris) gives a testimony its first approval and approves
// supporter emails; from 6 hours before the testimony deadline a reviewer (Jess, Jaylen) can stand in for the first
// approval. An approver or a stand-in never approves what they sent, and the second approval comes from someone other than
// the first. The database (testimony_transition, action_alert_step) enforces the same rules; these decide what screens offer.
export const STAND_IN_HOURS = 6;
export const approves = a => !!a && a.is_active !== false && (!!a.is_admin || !!a.can_approve);
const dueMs = h => h?.testimony_deadline ? new Date(h.testimony_deadline).getTime() : null;   // as the database: no deadline, no stand-in
export const standingIn = (a, h) => !!a?.is_reviewer && !a.is_admin && !a.can_approve && dueMs(h) != null && dueMs(h) - Date.now() <= STAND_IN_HOURS * 3600e3;
export const canFirstApprove = (a, d, h) => !!a && (!!a.is_admin || ((!!a.can_approve || standingIn(a, h)) && d?.submitted_by !== a.id));
export const canSecondApprove = (a, d) => !!a?.is_reviewer && d?.approved_by !== a.id;
// R-316 W20 (C-10, G3-5): who can give the first approval, said one way on every screen: "Kris or Nate; Jess or Jaylen can
// stand in until 3:00 PM" (a second approver may stand in from 6 hours before the deadline). The sender is left out unless
// an admin; "you" first when you are one of them.
export function approverWords(d, h, meId = S.me?.id) {
  const act = (S.advocates || []).filter(a => a.is_active !== false), nm = a => a.id === meId ? 'you' : a.full_name.split(' ')[0];
  const or = xs => xs.length < 2 ? (xs[0] || '') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`;
  const order = xs => [...xs.filter(a => a.id === meId), ...xs.filter(a => a.id !== meId)].map(nm);
  const main = act.filter(a => a.is_admin || (a.can_approve && a.id !== d?.submitted_by));
  const stand = act.filter(a => a.is_reviewer && !a.is_admin && !a.can_approve && a.id !== d?.submitted_by), due = dueMs(h);
  let s = or(order(main)) || 'an admin';
  if (stand.length && due != null && due > Date.now()) {
    const open = due - Date.now() <= STAND_IN_HOURS * 3600e3;
    s += `; ${or(order(stand))} can stand in${open ? '' : ` from ${whenAt(new Date(due - STAND_IN_HOURS * 3600e3).toISOString())}`}`;   // the deadline is said above it
  }
  return s;
}
export const alertsToReview = () => (S.alerts || []).filter(a => a.status === 'submitted' && approves(S.me) && a.author_id !== S.me?.id);
export const alertTarget = a => a.bill_id ? (billById(a.bill_id) ? billNum(billById(a.bill_id)) : 'a bill') : a.list_id ? ((S.lists || []).find(l => l.id === a.list_id)?.title || 'a list') : ((S.segments || []).find(x => x.id === a.segment_id)?.name || 'a segment');
export const RTE_TAGS = { P: 'p', DIV: 'p', BR: 'br', B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', A: 'a', UL: 'ul', OL: 'ol', LI: 'li', H1: 'h3', H2: 'h3', H3: 'h3', H4: 'h3', BLOCKQUOTE: 'blockquote' };
export const escT = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export function cleanHTML(html) {
  const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html');
  const walk = node => { let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { out += escT(n.nodeValue); continue; }
      if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') continue;
      const t = RTE_TAGS[n.tagName], inner = walk(n);
      if (!t) { out += inner; continue; }                                   // span, font, table cells…: keep the text only
      if (t === 'br') { out += '<br>'; continue; }
      if (t === 'a') { const href = (n.getAttribute('href') || '').trim(); out += /^(https?:\/\/|mailto:)/i.test(href) ? `<a href="${escT(href).replace(/"/g, '&quot;')}">${inner}</a>` : inner; continue; }
      if (['p', 'h3', 'blockquote', 'li'].includes(t) && !inner.replace(/<br>|&nbsp;|\s/g, '')) continue;   // empty blocks add nothing in email
      if (t === 'p' && /^<(p|ul|ol|h3|blockquote)>/.test(inner)) { out += inner; continue; }                 // nested wrappers from paste
      out += `<${t}>${inner}</${t}>`;
    }
    return out; };
  return walk(doc.body).replace(/(<br>)+$/, '');
}
export function htmlToText(html) {
  const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html');
  const walk = node => { let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { out += n.nodeValue.replace(/\s+/g, ' '); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (tag === 'BR') { out += '\n'; continue; }
      if (tag === 'A') { const href = n.getAttribute('href') || '', t = walk(n).trim(); out += t && t !== href ? `${t} (${href})` : (t || href); continue; }
      if (tag === 'LI') { out += (n.parentNode.tagName === 'OL' ? `${[...n.parentNode.children].indexOf(n) + 1}. ` : '• ') + walk(n).trim() + '\n'; continue; }
      if (['P', 'H3', 'BLOCKQUOTE', 'UL', 'OL', 'DIV'].includes(tag)) { out += walk(n).replace(/^\n+|\n+$/g, '') + '\n\n'; continue; }
      out += walk(n);
    }
    return out; };
  return walk(doc.body).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
export const textToHtml = text => String(text || '').trim().split(/\n{2,}/).map(par => `<p>${escT(par).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, '<br>')}</p>`).join('');
export function alertTemplate(b, l, sg) {
  const who = S.me?.full_name?.split(' ')[0] || 'HIPHI';
  if (sg) return { subject: `A quick favor from HIPHI`, body: `Aloha,\n\n[What is happening and what would help, in a few sentences. Say which bill, the deadline, and the one thing to do.]\n\nMahalo,\n${who}` };
  if (b) { const h = S.hearings.filter(x => x.bill_id === b.id && x.status !== 'cancelled' && new Date(x.scheduled_at) > Date.now()).sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at))[0];
    return { subject: `${billNum(b).replace(/^(\D+)/, '$1 ')}: ${h ? `hearing ${fmtDT(h.scheduled_at)} — please testify` : 'a quick favor'}`,
      body: `Aloha,\n\nYou follow ${billNum(b).replace(/^(\D+)/, '$1 ')}, ${blurb(b, 160)}\n\n${h ? `It will be heard by ${h.committee} on ${fmtDT(h.scheduled_at)}${h.room ? ' in ' + roomShort(h.room) : ''}.${h.testimony_deadline ? ` Written testimony is due ${fmtDT(h.testimony_deadline)}.` : ''}\n\n` : ''}${(b.public_action || '').trim() ? b.public_action.trim() + '\n\n' : 'Here is what would help: [the ask, in one or two sentences]\n\n'}Two sentences in your own words are enough. The link below opens the bill with a five-minute way to testify.\n\nMahalo,\n${who}` }; }
  return { subject: `${l.title}: a quick favor from HIPHI`, body: `Aloha,\n\nYou follow HIPHI’s ${l.title} list.\n\n[What is happening and what would help, in a few sentences.]\n\nMahalo,\n${who}` };
}
export const PUBLIC_APP = () => new URL('track.html', location.href).href.split('?')[0];
export async function loadTriage() {
  S.triage ??= { camp: null, matchedOnly: true, rows: null, counts: null, focus: 0, last: null };
  try {
    const [rows, counts] = await Promise.all([DB.triageQueue(S.triage.camp, S.triage.matchedOnly), DB.triageCounts()]);
    S.triage.rows = rows; S.triage.counts = counts; S.triage.focus = Math.min(S.triage.focus, Math.max(0, rows.length - 1));
  } catch (e) { S.triage.rows = []; hooks.toast('Could not load the triage queue: ' + e.message, true); }
  if (S.view === 'triage' || S.view === 'add') { const q = $('#addq'), val = q?.value || '', pos = q?.selectionStart; hooks.render(); const n = $('#addq'); if (n && val) { n.value = val; n.setSelectionRange(pos, pos); } }
}
export const triageSeen = () => { if (S.triageFirstVisit) return false; try { return !!localStorage.getItem('hiphi_triage_seen'); } catch { return true; } };
export const titleCaseHI = t => String(t || '').replace(/^RELATING TO /i, 'Relating to ').replace(/\b([A-Z]{2,})\b/g, w => w.charAt(0) + w.slice(1).toLowerCase()).replace(/\bHawaii\b/g, 'Hawaiʻi');
export const hiToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' });
// The ask the public page is showing: public_bills shows public_action through its public_action_until (and never
// without one), counted here in Hawaiʻi days. An ask past its date is no ask (Z1-3 part 4): Today asks for the next one,
// and "This week's asks", the share kit and a new supporter email leave its old words out.
export const liveAsk = b => { const t = String(b?.public_action || '').trim(); return t && b.public_action_until && b.public_action_until >= hiToday() ? t : ''; };
export function pubStateCls(b) {
  if (!b.tracked || !b.is_public) return 'pubstate off';
  if (!b.public_summary) return 'pubstate warn';
  if (b.public_action && (!b.public_action_until || b.public_action_until < hiToday()))
    return 'pubstate warn';
  return 'pubstate live';
}
export function pubStateText(b) {
  if (!b.tracked) return 'Not tracked, so it does not appear on the public page.';
  if (!b.is_public) return 'Hidden from the public page.';
  if (!b.public_summary)
    return 'Live with no summary — visitors see the bill title and status only.';
  if (b.public_action && !b.public_action_until)
    return 'Public ask written but no end date, so it is NOT being shown. Set a date.';
  if (b.public_action && b.public_action_until < hiToday())
    return `Public ask ended ${fmtDate(b.public_action_until)} and is no longer shown.`;
  if (b.public_action)
    return `Summary live. Public ask runs through ${fmtDate(b.public_action_until)}.`;
  return 'Summary live. No public ask yet.';
}

// Staff v6 (R-336, V19): steps.js testimonyState is the one source of a testimony's state (Writing · With an approver ·
// Second look · Ready to file · Filed, and Missed); the word lists here and in today.js/hearing.js stay until each screen
// switches to it.
export const DRAFT_LABEL = { draft: 'Draft', review: 'Waiting for approval', second_review: 'Waiting for second approval',   // R-277 W-2, C-15
  approved: 'Approved', filed: 'Filed', cancelled: 'Hearing cancelled' };
export const DRAFT_TAG = { draft: 'a', review: 'w', second_review: 'w', approved: 'g', filed: 't', cancelled: 'a' };
export const dWhen = iso => iso ? whenAt(iso) : '';   // R-277 fix 3: the one way to say a moment
export const nameOf = id => advocate(id)?.full_name || 'someone';
// R-316 W28 (G3-8): someone turned off keeps the bills, coalitions and issues they held until an admin hands them on, so
// wherever their name still shows as an owner, a helper or the next to act it says so: "Lauren (turned off)". Names that
// record who did something (a chat's author, who approved or filed) stay plain. Each takes a person or their id;
// teamFirst is today.js's `first` ("Someone" when nobody is found), teamName keeps the whole name ("May Rose").
const advOf = x => x && typeof x === 'object' ? x : advocate(x);
export const offTag = x => advOf(x)?.is_active === false ? ' (turned off)' : '';
export const teamFirst = x => { const a = advOf(x); return a ? (String(a.full_name || '').split(' ')[0] || 'Someone') + offTag(a) : 'Someone'; };
export const teamName = x => { const a = advOf(x); return a ? (a.full_name || 'Someone') + offTag(a) : 'Someone'; };
// R-316 W28 (fresh-eyes): where a turned-off person still shows as the OWNER (of a bill, a coalition or an issue), the name
// also says it needs handing on, so those screens agree with Slipping's "No owner (was Lauren’s, turned off)": "Lauren
// (turned off), needs a new owner". The phrase is said here only; ownerFirst and ownerName are teamFirst and teamName with it.
export const newOwnerTag = x => offTag(x) ? ', needs a new owner' : '';
export const ownerFirst = x => teamFirst(x) + newOwnerTag(x);
export const ownerName = x => teamName(x) + newOwnerTag(x);
// R-316 W20 (T-3): who files approved testimony, one rule on every screen (Today, the bill page, Review, the hearing page):
// whoever sent it for approval while they are on the team, else the bill's owner (named "(turned off)" when they are off,
// so someone hands it on), else nobody in particular. An id or null.
export const filerOf = d => { const s = advocate(d?.submitted_by); return s && s.is_active !== false ? s.id : (S.assignments?.[d?.bill_id] || [])[0] || null; };
// R-316 W24 (G1-8): an out-of-date draft says so in ONE line, the warning, on Review and the bill page alike (Nate's
// review: it was two lines in a row, "Started from ... Since then: ..." over "The bill is now SD1; this draft was written
// for HD1"). Fresh-eyes: the version is THIS draft's (one already brought up to SD1 from HD1 testimony is written for SD1,
// and what changed counts from there), where it came from is said in passing, and the bill page's "check it before it
// goes out" is said on both: "This draft was written for HD1 (from HIPHI’s JHA testimony); the bill is now HD2. Check it
// before it goes out. What changed: ...". '' when the draft is written for the bill as it is now.
export function staleLine(b, d) {
  const cur = b?.current_version || null;
  if (!cur || (d.version || null) === cur) return '';
  const src = d.from_draft_id ? Object.values(S.drafts || {}).flat().find(x => x.id === d.from_draft_id) : null;
  const from = d.from_draft_id ? ` (from HIPHI’s ${src?.committee || 'earlier'} testimony)` : '';
  const notes = changeNotes(b, d.version || null);
  return `This draft was written for ${d.version || 'the bill as introduced'}${from}; the bill is now ${cur}. Check it before it goes out.${notes ? ' ' + notes : ''}`;
}
// data.js changedSince names each draft in full ("House draft 2 (HD2): Took out the money."). Right after "the bill is now
// HD2" that said HD2 twice around two colons ("What changed: House draft 2 (HD2): ..."). A note on the draft just named is
// "What changed: Took out the money."; notes on other or several drafts each lead with the short name ("In HD2: ... In SD1: ...").
const DRAFT_HEAD = /(?:House|Senate|Conference committee|Floor) draft \d+ \(((?:HD|SD|CD|FD)\d+)\): /g;
function changeNotes(b, from) {
  const all = changedSince(b, from); if (!all) return '';
  const vs = [...all.matchAll(DRAFT_HEAD)].map(m => m[1]);
  if (vs.length > 1 || (vs.length === 1 && vs[0] !== b.current_version)) return all.replace(DRAFT_HEAD, 'In $1: ');
  return `What changed: ${all.replace(DRAFT_HEAD, '')}`;
}
export const listNames = (pred, sep) => S.advocates.filter(a => pred(a) && a.is_active !== false)
  .map(a => a.full_name).join(sep) || 'an admin';
export function draftWho(d) {
  switch (d.status) {
    case 'review': return `Sent by ${nameOf(d.submitted_by)} ${dWhen(d.submitted_at)} \u00b7 waiting for ${listNames(a => a.is_admin || (a.can_approve && a.id !== d.submitted_by), ' or ')}`;
    case 'second_review': return `Approved by ${nameOf(d.approved_by)} \u00b7 first testimony on this bill, needs ${listNames(a => a.is_reviewer, ' or ')}`;
    case 'approved': return `Approved by ${nameOf(d.second_approved_by || d.approved_by)} ${dWhen(d.second_approved_at || d.approved_at)} \u00b7 file it at the Capitol, then mark it filed`;
    case 'filed': return `Filed by ${nameOf(d.filed_by)} ${dWhen(d.filed_at)}`;
    case 'draft': return d.review_note ? 'Sent back' : d.submitted_at ? 'Back to draft' : 'Write it in the Doc, then send it for approval';   // v4 (R-269, C-15): one name
    default: return '';
  }
}
// The hearing a draft is for: its own row, else its committee's next sitting (the same choice as today.js hearingFor).
// The stand-in rule reads its testimony deadline.
export const draftHearing = d => { const own = d.hearing_id && ((S.hearings || []).find(h => h.id === d.hearing_id) || S.draftHearings?.[d.hearing_id]);
  const next = (S.hearings || []).filter(h => h.bill_id === d.bill_id && h.committee === d.committee && h.status !== 'cancelled' && new Date(h.scheduled_at) > Date.now())
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0] || null;
  return own && own.status === 'cancelled' ? next || own : own || next; };   // R-316 W24: a cancelled sitting gives way to the next
// R-316 W24 (G1-2): the sitting a hearing was moved from: the same bill and committee, cancelled, within two weeks of it.
// Said for 3 days after the new notice posted ("Moved from Mon 2/9"); the app never guesses a date.
export function movedFrom(h) {
  if (!h || h.status === 'cancelled') return null;
  const posted = h.notice_posted_at ? new Date(h.notice_posted_at).getTime() : null;
  if (posted != null && Date.now() - posted > 3 * 864e5) return null;
  const t = new Date(h.scheduled_at).getTime();
  const old = (S.hearings || []).filter(x => x.bill_id === h.bill_id && x.committee === h.committee && x.status === 'cancelled' && x.id !== h.id && Math.abs(new Date(x.scheduled_at).getTime() - t) < 14 * 864e5)
    .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at))[0];
  if (!old || (posted == null && Date.now() - new Date(old.scheduled_at).getTime() > 3 * 864e5)) return null;
  return new Date(old.scheduled_at).toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric', timeZone: 'Pacific/Honolulu' }).replace(',', '');
}
// Approve and Request changes go to the same people as on the Review screen (canFirstApprove, canSecondApprove). The
// bill page is where the Slack review message sends them, and it offered Approve to admins only, so Kris (an approver)
// and a reviewer standing in near the deadline found nothing to press there (X10-1, R-103).
export function draftActions(d, h = draftHearing(d)) {
  const me = S.me || {};
  const mine = d.submitted_by && d.submitted_by === me.id;
  switch (d.status) {
    case 'draft': return [['submit', 'Send for approval', 'pri']];   // R-277 W-2, C-15: the writer's button
    case 'review': return canFirstApprove(me, d, h) ? [['approve', 'Approve', 'pri'], ['changes', 'Send back']]
      : mine ? [['withdraw', 'Withdraw']] : [];
    case 'second_review': return canSecondApprove(me, d) ? [['approve', 'Approve', 'pri'], ['changes', 'Send back']]
      : mine ? [['withdraw', 'Withdraw']] : [];
    case 'approved': return [['filed', 'Mark filed', 'pri']];
    case 'filed': return [['unfile', 'Undo filed']];   // R-277 fix 12: one name (C-15)
    default: return [];
  }
}
export const blurb = (b, n = 90) => { const t = (b.public_summary || b.description || b.title || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : t; };
export const priCls = b => b.priority === 1 ? ' p3' : '';   // class name kept; P1 rows are double height
export const byPri = (x, y) => (x.b.priority || 9) - (y.b.priority || 9);
// An earlier session's bill says so ("HB5 (2026)"), so two bills of one number are never two identical rows (R-152 B).
export const billNum = b => b.bill_number + (b.current_version ? ' ' + b.current_version : '') + yearTag(b);
// R-271 (Nate 10/13): staff remember a bill by its nickname, not its number. Where a bill is listed, its nickname leads
// in bold and its number follows, smaller and grey (\`bn-num\`); a bill with no nickname (one we only monitor) is named by
// its number and its plain summary, as before. \`billSay\` is the same in plain words, for labels, titles and toasts.
export const billTag = (b, n = 80) => b.nickname ? `<b class="bn-nick">${esc(b.nickname)}</b> <span class="bn-num">${esc(billNum(b))}</span>`
  : `<b class="bn-num0">${esc(billNum(b))}</b> <span class="bn-sum">${esc(blurb(b, n))}</span>`;
// Staff v6 (D15): toasts, sheet titles and labels name a bill the way staff and chairs say it, its nickname and its number
// with its space and no draft code: "Easier local food buying for schools (SB 659)", not "(SB659 HD1)". The same words as
// steps.js sayWords; the code stays in About this bill and the filing card.
const spacedNum = b => `${String(b.bill_number || '').replace(/^([A-Z]+)\s*(\d)/, '$1 $2')}${yearTag(b)}`;
export const billSay = b => b ? (b.nickname ? `${b.nickname} (${spacedNum(b)})` : spacedNum(b)) : '';
export const roomShort = r => r ? roomName(r) : 'room TBD';   // R-277 fix 3: "Room 430" everywhere, not "Rm 430" here and "Room 430" there
export function chairMail(code) {
  // The committee roster knows who chairs it; the last word of the name broke on two-word surnames
  // ("San Buenaventura", "Dela Cruz") and sent email to an address that does not exist (9/19).
  const out = codesOf(code).map(k => S.committees?.[k]).filter(c => c?.chair).map(c => {
    const m = (S.committeeMembers || []).find(x => x.committee === c.code && x.role === 'chair'), lg = m && (S.legislators || []).find(l => l.id === m.legislator_id);
    const clean = c.chair.replace(/^(rep\.|sen\.|representative|senator)\s+/i, '').replace(/\s*(jr\.?|sr\.?|ii|iii|iv)$/i, '').trim();
    const surname = lg?.sort_name ? lg.sort_name.split(',')[0] : clean.split(/\s+/).pop();
    const last = surname.toLowerCase().replace(/[^a-z]/g, '');
    return { name: c.chair, last: surname, title: c.chamber === 'S' ? 'Sen.' : 'Rep.', email: lg?.email || `${c.chamber === 'S' ? 'sen' : 'rep'}${last}@capitol.hawaii.gov` }; });
  if (!out.length) return null;
  // Said as a list, "Sen. Lee, Sen. Chang and Sen. Richards": "and" only before the last (Nate 25 Oct walk 1)
  const ws = out.map(x => `${x.title} ${x.last}`), who = ws.length < 2 ? ws[0] : `${ws.slice(0, -1).join(', ')} and ${ws[ws.length - 1]}`;
  return { ...out[0], n: out.length, email: out.map(x => x.email).join(','), who };
}
// R-316 W3 (practice copy until Nate's yes and migration 183): every ask to a chair is a conversation with the chair,
// saved with its answer (asked, will_schedule, said_no, left_message) and the committee it was asked in. A reply is a new
// row, so the first row says who asked and when, the newest says where it stands. One record for every screen: each
// teammate's row, the push board, Holding our bills, Slipping, the chair's Last contact and What changed.
export const ASK_LOG = () => true;   // live at Nate's yes 10/22, migration 183 applied (R-316 W3)
export const ASK_ANSWERS = [['asked', 'Asked for a hearing', 'send'], ['will_schedule', 'Will schedule', 'calendar-check'], ['said_no', 'Said no', 'circle-x'], ['left_message', 'Left a message', 'voicemail']];
const ASK_REPLY = { asked: 'no reply yet', left_message: 'left a message', will_schedule: 'will schedule', said_no: 'said no' };
export const chairIdsOf = code => codesOf(code).map(k => (S.committeeMembers || []).find(m => m.committee === k && m.role === 'chair')?.legislator_id).filter(Boolean);
// Every conversation the app holds: the practice copy's, each legislator page's, and the chair asks loaded at sign-in.
export function legNotesAll() {
  const seen = new Set(), out = [];
  for (const n of [...(S.demoNotes || []), ...Object.values(S.legNotes || {}).flat(), ...(S.chairAsks || [])]) if (n && !seen.has(String(n.id))) { seen.add(String(n.id)); out.push(n); }
  return out;
}
// A conversation counts as an ask only when it was saved as one (V24): with its answer (recordAsk, logAsk, "This was an
// ask for a hearing" ticked on Log a talk), or, from before migration 183, in the words the old Mark asked wrote ("Asked
// for a hearing on HB 756 (HLT)."). A talk with the chair that is not an ask is the team's history, not an ask.
const ASK_BODY = /^\s*(Asked for (a hearing|hearings|a vote|decision making) on|Left a message for)\b/i;   // "decision making": notes saved before 23 Oct
export const isAskNote = n => !!n && (!!n.answer || ASK_BODY.test(String(n.body || '')));
// The ask to this committee's chair on this bill: who asked first and when, and the newest answer. A row that names
// another committee is a different ask. A joint committee (HHS/CPN) is asked when each chair is: with only some asked,
// it says which are still to ask (`partial`, `missing`: their legislator ids), so asking Sen. San Buenaventura never marks
// Sen. Keohokalole asked (V24). `chairId`: one chair's own ask (Holding our bills, Get hearings' per-chair lines).
// `since` (Next Up, ms): only what was asked or answered from then on, so a hearing's own ask does not count for the vote after it.
export function chairAskOf(b, code, { chairId = null, since = null } = {}) {
  const all = chairIdsOf(code), ids = new Set(chairId ? all.filter(id => id === chairId) : all); if (!ids.size || !b) return null;
  const rows = legNotesAll().filter(n => n.bill_id === b.id && ids.has(n.legislator_id) && (!n.committee || !code || n.committee === code) && isAskNote(n) && (since == null || new Date(n.created_at).getTime() >= since))
    .sort((x, y) => String(x.created_at).localeCompare(String(y.created_at)));
  if (!rows.length) return null;
  const first = rows[0], asked = new Set(rows.map(n => n.legislator_id)), missing = [...ids].filter(id => !asked.has(id));
  // Each chair's own newest word: one chair of a joint committee saying "will schedule" answers for that chair only, so
  // the ask stays open for the other ("no reply yet", with its follow-up clock from that chair's own last word: Kevin's
  // HB 756, CPN/HHS). Both say they will schedule: answered. Either says no: said no.
  const each = new Map(); for (const n of rows) each.set(n.legislator_id, n);
  const word = n => n.answer || 'asked', per = [...each.values()];
  let last = rows.at(-1), answer = word(last), waitOn = null;
  if (per.length > 1) {
    const quiet = per.filter(n => !['will_schedule', 'said_no'].includes(word(n)));
    if (per.some(n => word(n) === 'said_no')) { last = per.filter(n => word(n) === 'said_no').at(-1); answer = 'said_no'; }
    else if (!quiet.length) { last = per.sort((x, y) => String(x.created_at).localeCompare(String(y.created_at))).at(-1); answer = 'will_schedule'; }
    else if (quiet.length < per.length) { last = quiet.sort((x, y) => String(x.created_at).localeCompare(String(y.created_at))).at(-1); answer = word(last); waitOn = quiet.map(n => n.legislator_id); }
  }
  return { by: first.advocate_id, at: new Date(first.created_at).getTime(), answer, last, n: first, rows, ...(waitOn ? { waitOn } : {}), ...(missing.length ? { partial: true, missing } : {}) };
}
// A joint committee with one chair answered says whose reply is still awaited ("no reply yet from Sen. San Buenaventura").
const chairWho = id => { const l = legById(id); return l ? `${legTitle(l)} ${String(l.sort_name || l.name || '').split(',')[0]}` : ''; };
export const askReply = a => { const w = ASK_REPLY[a?.answer] || ASK_REPLY.asked, who = (a?.waitOn || []).map(chairWho).filter(Boolean);
  return who.length ? `${w} ${a.answer === 'left_message' ? 'for' : 'from'} ${who.join(' and ')}` : w; };
// The two emails Nate approves (W3), used everywhere a chair is asked: the hearing request (one bill, or one email listing
// all of a chair's bills) and, for a bill heard but not voted on, the request to schedule decision making. Each address
// is remembered with its bills and committee, so a click on it anywhere can ask "Did you send it?" (chairask.js).
export const ASK_MAILS = new Map();
const longDay = d => new Date(String(d).length === 10 ? d + 'T12:00:00-10:00' : d).toLocaleDateString('en-US', { timeZone: 'Pacific/Honolulu', weekday: 'long', month: 'long', day: 'numeric' });
// `to`: one chair of a joint committee ({ who, email, legId }, Holding our bills); `codes`: each bill's own committee.
// `followUp` (Staff v6, spec 6: no reply after 3 working days): the same approved email again, its subject starting
// "Following up: " so the office sees it is not a new request; the words Nate approved are otherwise unchanged.
export function chairAskMail(code, bills, { dl = null, heardAt = null, to = null, codes = null, followUp = false } = {}) {
  const m = to ? { ...chairMail(code), ...to } : chairMail(code); if (!m || !m.email || !bills.length) return null;
  const me = S.me?.full_name || '', one = bills.length === 1;
  const line = b => `${b.bill_number}${blurb(b, 100) ? ` (${blurb(b, 100)})` : ''}`;
  const by = dl ? ` before the ${dl.label} deadline on ${longDay(dl.date)}` : '';
  const sign = `\n\nMahalo,\n${me}${me ? '\n' : ''}Hawaiʻi Public Health Institute`;
  let subject, body;
  if (heardAt) {
    subject = `Request for decision making on ${bills[0].bill_number}`;
    body = `Aloha ${m.who},\n\nMahalo for hearing ${line(bills[0])} on ${longDay(heardAt)}. On behalf of the Hawaiʻi Public Health Institute, I respectfully ask you to schedule it for decision making${by}.${sign}`;
  } else if (one) {
    subject = `Request for a hearing on ${bills[0].bill_number}`;
    body = `Aloha ${m.who},\n\nOn behalf of the Hawaiʻi Public Health Institute, I respectfully ask you to schedule a hearing on ${line(bills[0])}${by}.${sign}`;
  } else {
    subject = `Request for hearings on ${bills.map(b => b.bill_number).join(', ')}`;
    body = `Aloha ${m.who},\n\nOn behalf of the Hawaiʻi Public Health Institute, I respectfully ask you to schedule hearings on these bills${by}:\n\n${bills.map(b => '- ' + line(b)).join('\n')}${sign}`;
  }
  if (followUp) subject = `Following up: ${subject}`;
  const href = `mailto:${m.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  ASK_MAILS.set(href, { items: bills.map((b, i) => ({ id: b.id, code: codes?.[i] || code, legs: to?.legId ? [to.legId] : null })), who: m.who, decide: !!heardAt });
  return { href, m };
}
// R-316 W28 (G3-8): someone turned off is not going anywhere, so they leave the going lists and counts.
export const attendees = h => (S.attend?.[h.id] || []).map(advocate).filter(a => a && a.is_active !== false);
export const OUTCOME_LABEL = { passed: 'Passed', passed_amended: 'Passed with amendments', deferred: 'Deferred', recommitted: 'Recommitted' };
export const DRAFT_RANK = { approved: 5, second_review: 4, review: 3, draft: 2, filed: 1 };
export const unreadCount = b => (S.messages?.[b.id] || []).filter(m => m.advocate_id !== S.me?.id && (!S.chatSeen?.[b.id] || m.created_at > S.chatSeen[b.id])).length;
// R-316 W49: a decision-making sitting (the committee votes, often days after its hearing) is named so, and never borrows
// the draft filed for the earlier hearing: the draft job makes one Doc per bill and committee, so that Doc is the
// hearing's, and its Undo filed would undo the hearing's filing. A rescheduled hearing still keeps its draft.
export const isDecision = h => /decision making/i.test(h?.description || '');
export function sittingDraft(h, billId) {
  const own = (S.drafts?.[billId] || []).find(d => d.hearing_id && d.hearing_id === h.id && d.status !== 'cancelled'); if (own) return own;
  const d = draftFor(billId, h.committee);
  return d && isDecision(h) && d.hearing_id && d.hearing_id !== h.id ? null : d || null;
}
// The draft filed for that earlier hearing, so the sitting can say "HIPHI filed for the 2/12 hearing".
export function earlierFiled(h, billId) {
  if (!isDecision(h)) return null; const d = draftFor(billId, h.committee);
  return d && d.status === 'filed' && d.hearing_id && d.hearing_id !== h.id ? d : null;
}
export function draftFor(billId, committee) {
  return (S.drafts[billId] || []).find(d => d.committee === committee && d.status !== 'cancelled');
}
// R-316 W23 (C-4): a bill's testimony step for a hearing and when it is really due, the one rule behind Bills' Next column
// and My issues' rows, so the two screens can never disagree (HB2121 filed and HB1573 to revise by Wednesday no longer look
// alike). Monitor bills, and bills with no position, have no step: they keep the hearing.
const STEP_WORD = { review: 'Approve', second_review: '2nd approval', approved: 'File' };
export function testStep(b, h) {
  if (!h || !b.position || b.position === 'monitor') return null;
  const d = draftFor(b.id, h.committee); if (d?.status === 'cancelled') return null;
  if (d?.status === 'filed') return { w: 'Filed', at: null };
  const due = h.testimony_deadline || new Date(new Date(h.scheduled_at) - 864e5).toISOString();
  // Past the deadline with the hearing still ahead, the Capitol still takes late testimony (W38: HB1562 lost its step word).
  const open = new Date(due) > Date.now();
  return { w: !d ? 'No draft yet' : d.status === 'draft' ? (d.review_note ? 'Revise' : 'Write') : STEP_WORD[d.status] || 'Draft', at: open ? due : null,
    late: !open && new Date(h.scheduled_at) > Date.now() };
}
// The step's word once the deadline has passed: "File late", or "Write · late".
export const lateWord = ts => ts.w === 'File' ? 'File late' : `${ts.w} · late`;
// What still needs doing sorts first, by when it is due (late ones by their hearing); filed and stepless ones after.
export const stepKey = (ts, h) => ts?.at ? '0' + ts.at : ts?.late ? '0' + h.scheduled_at : '1' + h.scheduled_at;
export const STAGE_GLOSS = {
  introduced: 'Introduced. Waiting for its committee referrals and a first hearing.',
  first_triple: `${VB ? 'Three-committee deadline' : 'Triple filing'}: a bill sent to three or more committees has to clear its first one by this date, or it is dead.`,
  first_lateral: 'Lateral: the bill has to reach its last committee in the chamber it started in by this date.',
  first_decking: 'Decking: the bill has to clear its last committee and be filed for its floor vote in the first chamber by this date.',
  first_floor: 'Through committee in the first chamber: the full chamber has to pass it by Crossover.',
  first_crossover: 'Crossover: bills that passed their first chamber move to the other one. Anything left behind is dead.',
  second_triple: `${VB ? 'Three-committee deadline' : 'Triple filing'} in the second chamber: clear the first of three or more committees by this date.`,
  second_lateral: 'Lateral in the second chamber: reach the last committee by this date.',
  second_decking: 'Decking in the second chamber: clear the last committee and be filed for the floor vote by this date.',
  second_floor: 'Through committee in the second chamber: the full chamber has to pass it by the Cross back date.',
  second_crossover: 'Cross back: a bill the second chamber amended returns to where it started, to agree or disagree.',
  conference: 'Conference: House and Senate negotiators settle the differences between the two versions.',
  governor: 'Passed both chambers. The Governor signs it, vetoes it, or lets it become law without a signature.',
  enacted: 'It is law (a resolution: adopted).',
  ballot: 'A constitutional amendment the Legislature passed: the voters decide in November.',
};
export const glossStage = s => { const d = (DEADLINES[s] || []).map(([l, dt]) => `${l} ${fmtDate(dt + 'T12:00:00-10:00', { weekday: 'short', month: 'short' })}`).join(', '); return `${STAGE_GLOSS[s] || ''}${d ? ` Deadline: ${d}.` : ''}`; };
export const glossCommittee = code => String(code || '').split('/').map(c => { const k = S.committees?.[c.trim()]; return k ? `${c.trim()}: ${k.name}${k.chair ? ` · chair ${k.chair}` : ''}` : ''; }).filter(Boolean).join(' — ');
export function nextStageLabel(b) {
  if (diedish(b)) return null;
  const rail = railFor(b), idx = railIdx(b, rail);
  const s = rail[idx + 1];
  return s ? (STAGE_LABEL[s] || s) : null;
}

export const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'with']);
export const titleCaseSmart = t => t !== t.toUpperCase() ? t : t.toLowerCase().replace(/[a-z][a-z'’]*/g, (w, i) => i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).replace(/\bHawaii\b/g, 'Hawaiʻi');
export const titleCaseTitle = t => t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase().replace(/\bhawaii\b/gi, 'Hawaii') : t;
export const DRAFT_STEPS = [['draft', 'Write'], ['review', 'Review'], ['approved', 'Approve'], ['filed', 'File']];
export const sponsorName = n => String(n || '').toLowerCase().replace(/(^|[\s\-'.(])([a-z])/g, (m, a, c) => a + c.toUpperCase());

// ============================================================================
// The session clock and the suggestion feed (Nate, 9/19)
// ============================================================================

// The next deadline these bills are racing, and how they stand against it. This is the only portfolio number that
// earns a place on Today: "2 have no hearing yet" is not a statistic, it is the work. The full five-bucket
// breakdown stays on Bills, where every count is one click from the rows it describes.
// It also carries the deadline after (`then`, decision 3 of R-022): in the week of 16 March the nearest deadline bound 4
// team bills and the next one 51, 37 of them with no hearing, so the nearest alone hid the bigger job.
export function sessionClock(list) {
  if (SESSION_OVER) return null;
  const ahead = sessionGates(list).filter(g => !g.past);
  const i = ahead.findIndex(x => x.racing.length), g = i >= 0 ? ahead[i] : ahead[0];
  if (!g) return null;
  const g2 = ahead.slice((i >= 0 ? i : 0) + 1).find(x => x.racing.length) || null;
  const shape = x => ({ name: x.name, label: x.label, phase: x.phase, date: x.date, days: x.days, racing: x.racing.length, p1: x.p1,
    noHearing: x.noHearing.map(y => y.b) });
  return { ...shape(g), then: g2 ? shape(g2) : null };
}
// When the notice for a bill's last chance must go up: a committee must post a hearing 48 or 72 hours ahead (Help), so a
// bill that dies Thursday really has until the notice for its committee's last slot, often Tuesday (R-022).
export function noticeByFor(st) {
  if (!st?.committee || !st.deadline?.date) return null;
  const ls = lastSlotBefore(st.committee, st.deadline.date, S.slots, st);
  return ls && ls.noticeBy > Date.now() - 864e5 ? ls.noticeBy : null;
}
// R-316 W1: when to ask a chair for a hearing by. A chair can only hear a bill whose notice posts 48 (or 72) hours before
// the committee's last regular meeting before the deadline, so that notice time is the ask's real deadline, not the
// deadline day (Kevin's SB2175 said "14 days left" with 9 days to its notice). With no meeting slot known it falls back to
// the deadline. `passed`: the notice time is gone, so only the chair can help now (Help's 48-hour notice entry).
export function askBy(st) {
  if (!st?.deadline?.date) return null;
  const dl = new Date(st.deadline.date + 'T23:59:59-10:00').getTime(), ls = st.committee ? lastSlotBefore(st.committee, st.deadline.date, S.slots, st) : null;
  const nb = ls ? new Date(ls.noticeBy).getTime() : null;
  return nb == null ? { at: dl, dl, notice: null, passed: false } : nb > Date.now() ? { at: nb, dl, notice: nb, passed: false } : { at: dl, dl, notice: nb, passed: true };
}
const askDay = t => new Date(t).toLocaleDateString('en-US', { timeZone: 'Pacific/Honolulu', weekday: 'short', month: 'numeric', day: 'numeric' }).replace(',', '');
// One wording on every screen (W1): the chip "9d to ask" and the line "notice by Wed 3/25". `d`: calendar days to the ask-by day.
export function askWords(st) {
  const a = askBy(st); if (!a) return null;
  // Counted as Today's urgency mark counts (spanOf: "8d", "30h", rounded down), so one bill says one number everywhere.
  const d = Math.floor((a.at - Date.now()) / 864e5), left = spanOf(a.at), chip = a.passed ? 'Notice time passed' : `${spanOf(a.at, { short: true })} to ask`;
  const line = a.passed ? `the notice time passed ${askDay(a.notice)}: only the chair can help now` : a.notice ? `notice by ${askDay(a.notice)}` : `${deadlineName(st.deadline)} ${askDay(a.at)}`;
  return { a, d, chip, left, line, day: a.notice && !a.passed ? askDay(a.notice) : askDay(a.dl) };
}

// ---- suggestions ----
// Today's promise is a list you can clear, so a suggestion must never look like a task that is due. These are
// generated from a bill's own pathway, capped, kept out of the badge count, and every one of them can be done,
// put off for a fortnight, or refused for that bill for good. Each carries the reason it was raised: the app does
// not know whether Kevin already called the chair, and saying what it does know is how someone spots that.
export const SUGGEST_CAP = 5;
const SUG_RANK = { chair: 1, summary: 2, thank: 3, position: 4, update: 5 };
const wk = 7 * 864e5;

export const suggState = () => (S.me?.prefs?.sugg) || {};
// 'done' and 'never' are permanent for that key; 'later' lapses after a fortnight so a bill that really does need
// attention comes back rather than disappearing for the session.
export function suggHidden(key) {
  const s = suggState()[key];
  if (!s) return false;
  if (s.state === 'later') return Date.now() - (s.at || 0) < 14 * 864e5;
  return true;
}
export async function setSugg(key, state) {
  const sugg = { ...suggState(), [key]: { state, at: Date.now() } };
  await DB.patchPrefs({ sugg });
}

// A favourable committee report in the last week: the moment a thank-you actually lands.
const PASSED = /recommend(s|ed)? (that the measure be )?pass|passed with amendments|pass(ed)? second reading|reported from/i;

export function suggestions(bills, { cap = SUGGEST_CAP, skip = () => false } = {}) {
  if (SESSION_OVER) return [];
  const now = Date.now(), out = [];
  const add = s => { if (!suggHidden(s.key) && !skip(s.b)) out.push({ ...s, rank: SUG_RANK[s.kind] || 9 }); };
  for (const b of bills) {
    if (diedish(b) || b.position === 'monitor') continue;
    const st = stopOf(b), ahead = hearingAhead(b), name = b.nickname || blurb(b, 60);

    // 1. Waiting in committee with a deadline in sight and nobody has asked for a hearing.
    // R-316 W3: asked by anyone is done for everyone (the record, not each person's own Done).
    if (!ahead && wantsHearing(b) && st.column === 'a' && st.committee && st.deadline && !st.deadline.missed && !(ASK_LOG() && chairAskOf(b, st.committee))) {
      const m = chairMail(st.committee), two = m && m.n > 1, w3 = ASK_LOG() ? chairAskMail(st.committee, [b], { dl: st.deadline }) : null;
      add({ kind: 'chair', key: `sg:chair:${b.id}:${st.deadline.date}`, b,
        title: `Ask the chair${two ? 's' : ''} of ${st.committee} for a hearing`,
        why: `No hearing yet · ${st.deadline.label} deadline ${fmtDate(st.deadline.date)}, ${st.deadline.days <= 0 ? 'today' : st.deadline.days + ' days'}${noticeByFor(st) ? ` · the notice has to post by ${fmtDate(noticeByFor(st), { weekday: 'short' }).replace(',', '')}` : ''}${m ? ` · ${m.who}` : ''}`,
        urgent: st.deadline.days <= RISK_DAYS,
        act: m ? { label: `Email the chair${two ? 's' : ''}`, href: w3 ? w3.href : `mailto:${m.email}?subject=${encodeURIComponent('Request for a hearing on ' + b.bill_number)}&body=${encodeURIComponent(`Aloha ${m.who},\n\nThe Hawaiʻi Public Health Institute asks you to schedule a hearing on ${b.bill_number}${name ? ` (${name})` : ''} before the ${st.deadline.label} deadline on ${fmtDate(st.deadline.date)}.\n\nMahalo,\n${(S.me?.full_name || '').split(' ')[0]}`)}`, ext: true }
          : { label: 'Open the bill', href: billRoute(b) },
        log: { type: 'meeting', title: `Asked ${m ? m.who : 'the chair'} for a hearing` } });
    }

    // 2. Public, but the public page can only show the Capitol's own title. 69 of 248 position bills were in this
    //    state when the nicknames were loaded; that backlog was filled on 9/19, so the rule now fires only on a
    //    bill made public before anyone has written its summary - which is exactly when it should.
    if (b.is_public && !String(b.public_summary || '').trim()) {
      add({ kind: 'summary', key: `sg:sum:${b.id}`, b, title: 'Write a plain summary for the public page',
        why: 'The public page shows supporters only the official title',
        act: { label: 'Write it', href: billRoute(b, 'public') },
        log: null });
    }

    // 3. A committee just sent it on. Thanking the chair is the cheapest relationship work there is.
    if (wantsHearing(b) && b.last_action_date && now - new Date(b.last_action_date + 'T12:00:00-10:00') < wk && PASSED.test(b.last_action || '')) {
      // Name the committee that actually moved it, from the Capitol's own sentence ("The committee(s) on HHS
      // recommend(s)…"). Without a code we cannot say whose chair to thank, so the suggestion is not made.
      const mv = /committee\(?s?\)? on ([A-Z][A-Z/]*)/.exec(b.last_action || '');
      const prev = mv && chairMail(mv[1]);
      if (prev) add({ kind: 'thank', key: `sg:thx:${b.id}:${b.last_action_date}`, b,
        title: `Thank ${prev.who} for moving it`,
        // The Capitol's sentence, cut at the end of a clause rather than mid-word ("…The votes were").
        why: `${fmtDate(b.last_action_date)}: ${(t => t.length <= 96 ? t : t.slice(0, 96).replace(/[\s,.;:]+\S*$/, '') + '…')(String(b.last_action || '').replace(/\s+/g, ' ').replace(/\.\s+The votes were.*$/i, '.').trim())}`,
        act: { label: 'Send a thank you', href: `mailto:${prev.email}?subject=${encodeURIComponent('Mahalo for hearing ' + b.bill_number)}`, ext: true },
        log: { type: 'meeting', title: `Thanked ${prev.who}` } });
    }

    // 4. Tracked, moving, and the team has never said where it stands.
    if (!b.position && b.tracked) {
      add({ kind: 'position', key: `sg:pos:${b.id}`, b, title: 'Decide where the team stands',
        why: 'Tracked, but it has no position, so it is in nobody\'s list and no supporter sees it',
        act: { label: 'Open the bill', href: billRoute(b) }, log: null });
    }

    // 5. A hearing far enough ahead to be worth telling supporters about. Only when email is switched on: while it
    //    is paused there is nothing to draft towards.
    if (ahead && S.emailCfg?.enabled !== false && b.is_public && String(b.public_action || '').trim()) {
      const days = (new Date(ahead.scheduled_at) - now) / 864e5;
      if (days >= 5 && days <= 21 && !(S.alerts || []).some(a => a.bill_id === b.id && a.status !== 'cancelled'))
        add({ kind: 'update', key: `sg:upd:${b.id}:${ahead.id}`, b, title: 'Tell supporters the hearing is coming',
          why: `${ahead.committee} hearing ${fmtDate(ahead.scheduled_at)} · ${Math.round(days)} days · no alert drafted`,
          act: { label: 'Draft the email', href: '#/email/new' },
          log: { type: 'coalition', title: 'Drafted a supporter update' } });
    }
  }
  // Best first inside each kind, then one kind after another. Sorting by kind alone filled the whole feed with
  // chair emails (23 bills were waiting on a hearing when this was first run), which is a firehose, not a
  // suggestion. Urgency decides the order inside a kind: a deadline three days away comes before one three weeks
  // away. When one kind really is all there is, the round robin gives up and fills the page from it.
  const urgency = s => s.kind === 'chair' ? (stopOf(s.b).deadline?.days ?? 999) : 500;
  const best = out.sort((a, c) => urgency(a) - urgency(c) || (a.b.priority || 9) - (c.b.priority || 9)
    || a.b.bill_number.localeCompare(c.b.bill_number, 'en', { numeric: true }));
  const byKind = new Map();
  for (const s of best) { if (!byKind.has(s.kind)) byKind.set(s.kind, []); byKind.get(s.kind).push(s); }
  const kinds = [...byKind.keys()].sort((a, c) => (SUG_RANK[a] || 9) - (SUG_RANK[c] || 9));
  const seen = new Set(), picked = [], cursor = new Map(), taken = new Map(), PER_KIND = 2;
  let moved = true;
  while (picked.length < cap && moved) {
    moved = false;
    for (const k of kinds) {
      if (picked.length >= cap || (taken.get(k) || 0) >= PER_KIND) continue;
      const arr = byKind.get(k); let i = cursor.get(k) || 0;
      while (i < arr.length && seen.has(arr[i].b.id)) i++;
      cursor.set(k, i + 1);
      if (i >= arr.length) continue;
      seen.add(arr[i].b.id); picked.push(arr[i]); taken.set(k, (taken.get(k) || 0) + 1); moved = true;
    }
  }
  for (const k of kinds) for (const s of byKind.get(k)) {
    if (picked.length >= cap) break;
    if (!seen.has(s.b.id)) { seen.add(s.b.id); picked.push(s); }
  }
  return picked;
}

// ---- the Capitol's actions in plain words (moved from today.js, R-022: Today's "what changed" and the weekly memo
// both use it) ----
const clipPlain = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : s; };
export const OUT_PLAIN = { passed: c => `Passed ${c}`, passed_amended: c => `Passed ${c} with amendments`, deferred: c => `Deferred by ${c}`, recommitted: c => `Sent back to ${c}` };
export function plainAction(t) {
  const s = String(t || '').replace(/\s+/g, ' ').trim(), cm = x => String(x).replace(/\s+/g, '').replace(/,/g, '/');
  let m;
  if ((m = /committee(?:\(s\))? on\s+([A-Z/, ]+?)\s+recommend(?:s|\(s\))? that the measure be PASSED, WITH AMENDMENTS/i.exec(s))) return [`Passed ${cm(m[1])} with amendments`, 1];
  if ((m = /committee(?:\(s\))? on\s+([A-Z/, ]+?)\s+recommend(?:s|\(s\))? that the measure be PASSED/i.exec(s))) return [`Passed ${cm(m[1])}`, 1];
  if ((m = /committee(?:\(s\))? on\s+([A-Z/, ]+?)\s+deferred/i.exec(s))) return [`Deferred by ${cm(m[1])}`, 1];
  if ((m = /(?:on\s+([A-Z/, ]+?)\s+has scheduled a public hearing on|to be heard by\s+([A-Z/, ]+?)\s+on\s+\w+,)\s*(\d\d)-(\d\d)-(\d\d)\s+(\d{1,2}:\d\d\s*[AP]M)/i.exec(s))) {
    const wd = new Date(`20${m[5]}-${m[3]}-${m[4]}T12:00:00-10:00`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Pacific/Honolulu' });
    return [`Hearing set: ${cm(m[1] || m[2])} ${wd} ${+m[3]}/${+m[4]}, ${m[6].replace(/\s*([AP]M)/i, ' $1')}`, 2]; }
  if ((m = /on\s+([A-Z/, ]+?)\s+will hold a public decision making on\s*(\d\d)-(\d\d)/i.exec(s))) return [`Decision making set: ${cm(m[1])} ${+m[2]}/${+m[3]}`, 2];
  // R-316 W24 (G1-2): the Capitol's words for a moved or dropped sitting (sync/lib.js reads the same ones), ranked above
  // "Hearing set", so What changed leads with the move and never with the cancelled time.
  const wdOf = (mm, dd, yy) => new Date(`20${String(yy).slice(-2)}-${mm}-${dd}T12:00:00-10:00`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Pacific/Honolulu' });
  const tm = x => x.replace(/\s*([AP])M?$/i, ' $1M').toUpperCase();
  if ((m = /committee(?:\(s\))? on\s+([A-Z/, ]+?)\s+has rescheduled its (?:public )?(hearing|decision making|briefing) to\s*(\d\d)-(\d\d)-(\d{2,4})\s+(\d{1,2}:\d\d\s?[AP]M?)/i.exec(s)))
    return [`${/decision/i.test(m[2]) ? 'Decision making' : 'Hearing'} moved: ${cm(m[1])} to ${wdOf(m[3], m[4], m[5])} ${+m[3]}/${+m[4]}, ${tm(m[6])}`, 1];
  if ((m = /committee(?:\(s\))? on\s+([A-Z/, ]+?)\s+(?:has )?deleted the measure from (?:the )?(?:public hearing|decision making|hearing) scheduled on\s*(\d\d)-(\d\d)-(\d{2,4})/i.exec(s)))
    return [`Taken off ${cm(m[1])} ${wdOf(m[2], m[3], m[4])} ${+m[2]}/${+m[3]}`, 1];
  if ((m = /deleted from the meeting scheduled on (?:[A-Za-z]+,? )?(\d\d)-(\d\d)-(\d{2,4})/i.exec(s))) return [`Taken off the hearing ${wdOf(m[1], m[2], m[3])} ${+m[1]}/${+m[2]}`, 1];
  if ((m = /^Meeting scheduled on (?:[A-Za-z]+,? )?(\d\d)-(\d\d)-(\d{2,4}).*has been cancel+ed/i.exec(s))) return [`Hearing cancelled: ${wdOf(m[1], m[2], m[3])} ${+m[1]}/${+m[2]}`, 1];
  if (/transmitted to (the )?governor/i.test(s)) return ['Sent to the Governor', 1];
  if (/veto/i.test(s)) return ['Vetoed', 1];
  if ((m = /\bAct\s+(\d{2,3})\b/.exec(s))) return [`Became law: Act ${m[1]}`, 1];
  if (/Passed Third Reading/i.test(s)) return [/amended/i.test(s) ? 'Passed third reading, amended' : 'Passed third reading', 1];
  if ((m = /Reported from\s+([A-Z/]+)/i.exec(s))) return [`Reported out of ${m[1]}`, 2];
  if (/Passed Second Reading/i.test(s)) return [/amended/i.test(s) ? 'Passed second reading, amended' : 'Passed second reading', 3];
  if ((m = /Received from (House|Senate)/i.exec(s))) return [`Arrived from the ${m[1]}`, 3];
  if ((m = /referred to (?:the committee\(s\) on\s+)?([A-Z]{2,4}(?:\s*[,/]\s*[A-Z]{2,4})*)/i.exec(s))) return [`Referred to ${m[1].replace(/\s*,\s*/g, ', ')}`, 4];
  if (/conferee/i.test(s)) return ['Conference committee named', 3];
  if (/carried over/i.test(s)) return ['Carried over to the next session', 5];
  if (/hours? notice|day notice/i.test(s)) return ['Hearing notice posted', 6];
  return [clipPlain(s.replace(/\.$/, ''), 90), 5];
}

// Bill numbers start again at HB 1 every session (R-152 B, the year-proofing the public page got in R-110): in 2027 the
// tracked bills include 2026's, so a number alone can mean two bills. #/bill/HB2121 is the current session's bill and an
// earlier session's is #/bill/2026/HB2121. Never build a bill link by hand: billRoute(b[, tab]) adds the year, billRef(b)
// is the same without the "#/bill/" (for ?from=), billByNum(num, year) finds the bill (the year named, else the current
// session's, else the newest), and parseBillRef reads "2026/HB2121" back.
export const billKey = n => String(n || '').replace(/\s/g, '').toUpperCase();
export const billYearPart = b => b && b.session_year && +b.session_year !== +SESSION_YEAR ? `${b.session_year}/` : '';
// " (2026)" after a bill's number when it is not the current session's, and on every bill while two sessions share the lists (R-012).
export const yearTag = b => b && b.session_year && (SESSION_BOTH || +b.session_year !== +SESSION_YEAR) ? ` (${b.session_year})` : '';
export const billRef = b => billYearPart(b) + billKey(b.bill_number);
export const billRoute = (b, tab = '') => `#/bill/${billRef(b)}${tab && tab !== 'overview' ? '/' + tab : ''}`;
export function parseBillRef(str) {
  const m = /^(?:(\d{4})\/)?([A-Za-z]+\s?\d+)$/.exec(String(str || '').trim());
  return m ? { year: m[1] || '', num: billKey(m[2]) } : { year: '', num: billKey(str) };
}
export function billByNum(num, year = '') {
  const n = billKey(num), c = (S.bills || []).filter(b => billKey(b.bill_number) === n);
  if (!c.length) return null;
  if (year) return c.find(b => +b.session_year === +year) || null;
  return c.find(b => !b.session_year || +b.session_year === +SESSION_YEAR) || c.slice().sort((a, b) => (b.session_year || 0) - (a.session_year || 0))[0];
}
export const billByRef = ref => { const r = parseBillRef(ref); return billByNum(r.num, r.year); };

// A bill number typed into a search (HB1523, "hb 1523", or just 1523 when only one tracked bill has it) opens the bill:
// B-2's budget is two steps from a number in hand to its page, and a results page in between made it four (R-022).
export function exactBill(q) {
  const t = String(q || '').trim().toUpperCase().replace(/\s+/g, '');
  let m = /^(HB|SB|HR|SR|HCR|SCR|GM)(\d{1,4})$/.exec(t);
  if (m) return billByNum(m[1] + m[2]);
  // A bare number: only the current session's bills count, so last year's twin never makes it "ambiguous" (R-152 B).
  if ((m = /^(\d{1,4})$/.exec(t))) { const hits = S.bills.filter(b => b.bill_number.replace(/\D/g, '') === m[1] && (!b.session_year || +b.session_year === +SESSION_YEAR)); return hits.length === 1 ? hits[0] : null; }
  return null;
}

// R-365 B (critic 9): where a live bill is on its way, in plain words instead of "Stop 4 of 8": "Committee 2 of 3, then the
// full Senate". m is tracker.js trackerModel(b) (passed in so model.js does not import the tracker). '' when it is not live.
const CHN_B = { H: 'House', S: 'Senate' };
export function vbWhereWords(m) {
  if (!VB || !m || m.place?.state !== 'live' || m.cur == null || m.cur < 0) return '';
  const stops = m.stops || [], s = stops[m.cur]; if (!s) return '';
  const thenOf = x => !x ? '' : x.kind === 'vote' ? `the full ${CHN_B[x.group] || 'chamber'}` : x.kind === 'conf' ? 'conference' : x.kind === 'gov' ? 'the Governor'
    : `${CHN_B[x.group] || ''} committees`.trim();
  let say, after;
  if (s.kind === 'cmte' || s.kind === 'cmtes') {
    const run = stops.filter(x => x.group === s.group && (x.kind === 'cmte' || x.kind === 'cmtes')), n = run.length, at = run.indexOf(s);
    say = n > 1 ? `Committee ${at + 1} of ${n}` : `Its only ${CHN_B[s.group] || ''} committee`.replace('  ', ' ');
    after = stops[stops.indexOf(run[n - 1]) + 1];
  } else if (s.kind === 'vote') { say = `Waiting for a vote of the full ${CHN_B[s.group] || 'chamber'}`; after = stops[m.cur + 1]; }
  else if (s.kind === 'conf') { say = 'In conference'; after = stops[m.cur + 1]; }
  else if (s.kind === 'gov') return 'On the Governor’s desk';
  else return '';
  const t = thenOf(after);
  return t ? `${say}, then ${t}` : say;
}
