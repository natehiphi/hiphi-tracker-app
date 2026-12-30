// The practice weeks (R-440): what is known at a stop, and how the practice day goes on from one stop to the next. No drawing and no browser here, so
// tests/nextup2_weeks_test.mjs can check it alone. `snap` is demo/snapshot.json, `wk` is demo/weeks.json (backend tools/build_weeks.js says how the hours are set).
const HR = 36e5, iso = t => new Date(t).toISOString(), copy = x => JSON.parse(JSON.stringify(x));
const SIDES = ['strongly_support', 'strongly_oppose', 'support', 'support_amend', 'oppose', 'neutral'];      // the job that makes the Google Docs makes none for a bill we only monitor
export const SNAPSHOT_DAY = '2026-03-16T09:00:00-10:00';                     // what the kept practice day is marked with (staff6/data.js DEMO_ASOF)
export const weeksOf = wk => Object.keys(wk.weeks), stopsOf = (wk, week) => wk.weeks[week].map(s => s.at);
export const fits = (snap, wk) => wk.from.built_at === snap.built_at && wk.from.activity === snap.activity.length && wk.from.hearings === snap.hearings.length;

const VERSION = /\s*\((?:HD|SD|CD|FD)\d+\)/g, tagOf = s => ((String(s || '').match(/\((HD|SD|CD|FD)(\d+)\)\s*$/) || []).slice(1).join('')) || null;
const kindNo = n => { const m = /^([A-Z]+)(\d+)$/.exec(n) || []; return [m[1], +m[2]]; };
/** the practice data as it stood at a stop: later actions, hearings, bills and results are not in it at all. `made`: the week's surprises (surprises.js); without them it is the record alone */
export function asOf(snap, wk, week, stop, made = []) {
  const steps = wk.weeks[week], t = steps[stop].at, state = {}, idOf = Object.fromEntries(made.map(s => [s.bill, snap.bills.find(b => b.bill_number === s.bill)?.id]));
  // A bill whose hearing is posted late, or called off, stands as it stood before: from then on its own record would say something else.
  const holds = made.filter(s => s.kind === 'late' ? t < s.at : s.kind === 'cancelled' && t >= s.at).map(s => [idOf[s.bill], s.kind === 'late' ? s.from : s.at]), held = (id, when) => holds.some(([b, from]) => b === id && when >= from);
  for (let i = 0; i <= stop; i++) Object.entries(steps[i].set).forEach(([id, x]) => { if (!held(id, steps[i].at)) state[id] = x; });
  const about = (h, kind) => made.find(s => s.kind === kind && idOf[s.bill] === h.bill_id && s.committee === h.committee && (!s.was || s.was === Date.parse(h.scheduled_at)));
  const bills = snap.bills.filter(b => state[b.id]).map(b => { const { final, ...r } = { ...b, ...state[b.id] }, tag = tagOf(b.description);
    // The words about a bill were taken from its last version. A version nobody has seen yet is not named, and its description is left out.
    if (tag && tag !== r.current_version) r.description = null; r.last_synced_at = iso(t); return r; });
  // Bills are numbered as they come in. Of the bills that are not ours only the number is known, so one above our highest so far has not come in yet.
  const top = {}; bills.forEach(b => { const [k, n] = kindNo(b.bill_number); top[k] = Math.max(top[k] || 0, n); });
  const here = n => { const [k, i] = kindNo(n); return i <= (top[k] || 0); }, have = new Set(bills.map(b => b.id)), ours = new Set(snap.bills.map(b => b.bill_number)), now = new Set(bills.map(b => b.bill_number));
  bills.forEach(b => { b.companions = (b.companions || []).filter(n => ours.has(n) ? now.has(n) : here(n)); });
  const hearings = snap.hearings.filter(h => have.has(h.bill_id) && wk.hearings[h.id][0] * HR <= t && !held(h.bill_id, wk.hearings[h.id][0] * HR)).flatMap(h => { let [on, off] = wk.hearings[h.id]; const start = Date.parse(h.scheduled_at), late = about(h, 'late'), gone = about(h, 'moved') || about(h, 'cancelled'), next = [];
    if (late && on * HR >= late.from) on = Math.max(on, late.at / HR); if (gone && t >= gone.at) { off = gone.at / HR; if (gone.to) next.push({ ...h, id: `${h.id}-moved`, scheduled_at: iso(gone.to), testimony_deadline: iso(gone.to - 24 * HR), notice_posted_at: iso(gone.at), description: null, stream_auto_url: null }); }
    return [{ ...h, status: off && off * HR <= t ? 'cancelled' : 'scheduled', notice_posted_at: iso(on * HR), stream_auto_url: start <= t - 24 * HR ? h.stream_auto_url : null }, ...next]; });
  const when = (a, i) => wk.known[i] === undefined ? Date.parse(a.occurred_at) : wk.known[i] * HR, activity = snap.activity.filter((a, i) => when(a, i) <= t && have.has(a.bill_id) && !held(a.bill_id, when(a, i)));
  const said = new Set(activity.map(a => `${a.bill_id}|${a.title}`)), can = new Set(hearings.map(h => h.id));
  // A result is known when its own line in the Capitol's record is, and never before its hearing is over.
  const lines = activity.filter(a => /recommend|deferred/i.test(a.title)), outcomes = snap.outcomes.filter(o => (can.has(o.hearing_id) || o.scheduled_at < SEASON) && Date.parse(o.scheduled_at) + HR <= t && Date.parse(o.reported_at) <= t
    && (said.has(`${o.bill_id}|${o.report}`) || lines.some(a => a.bill_id === o.bill_id && a.title.slice(0, 60) === String(o.report || '').slice(0, 60) && a.occurred_at === o.reported_at)));
  const index = snap.index.filter(b => here(b.bill_number)).map(b => ({ ...b, title: String(b.title || '').replace(VERSION, ''), description: b.description ? b.description.replace(VERSION, '') : b.description }));
  return { ...snap, asof: iso(t), bills, hearings, activity, outcomes, index, issues: snap.issues.map(i => ({ ...i, outlook: null })), assignments: snap.assignments.filter(a => have.has(a.bill_id)), billCampaigns: snap.billCampaigns.filter(a => have.has(a.bill_id)), billIssues: snap.billIssues.filter(a => have.has(a.bill_id)),
    listBills: (snap.listBills || []).filter(x => have.has(x.bill_id)), drafts: snap.drafts.filter(d => have.has(d.bill_id) && d.filed_at && Date.parse(d.filed_at) <= Math.min(t, steps[0].at)), people: [], followups: [], segments: [] };
}
const SEASON = '2026-01-01';

const due = h => h.testimony_deadline ? Date.parse(h.testimony_deadline) : Date.parse(h.scheduled_at) - 24 * HR;
/** the practice day as it begins on the week's Monday, in the shape staff6/data.js keeps one: who leads what, and the testimony filed before that day */
export function begin(snap, wk, week, made = []) {
  const w = asOf(snap, wk, week, 0, made), t = stopsOf(wk, week)[0], group = (rows, k) => { const o = {}; rows.forEach(r => (o[r.bill_id] ??= []).push(k(r))); return o; };
  const day = { v: 1, asof: SNAPSHOT_DAY, clock: t, drafts: group(w.drafts, d => copy(d)), todos: {}, attend: {}, messages: {}, followersBy: {}, assignments: group(snap.assignments, a => a.advocate_id), leadChanges: [], billCampaigns: group(snap.billCampaigns, a => a.campaign_id), issueFollowers: {}, demoNotes: [], tl: [], bills: {} };
  // Testimony that was due by noon on that Monday went in before the week began, and so did what was for a hearing already held: nobody starts with something that is already lost, or all but,
  // and nobody is told that testimony was missed in weeks they did not play.
  const people = snap.advocates.filter(a => a.is_active !== false), yes = people.filter(a => a.can_approve || a.is_admin);
  w.hearings.filter(h => h.status !== 'cancelled' && (Date.parse(h.scheduled_at) <= t || due(h) <= stopsOf(wk, week)[1])).forEach(h => { const b = w.bills.find(x => x.id === h.bill_id), who = (day.assignments[b.id] || [])[0];
    if (!SIDES.includes(b.position) || !who || (day.drafts[b.id] || []).some(d => d.committee === h.committee)) return; const back = n => iso(Math.min(due(h), t) - n * HR), ok = (yes.find(a => a.id !== who) || {}).id;
    (day.drafts[b.id] ??= []).push({ ...blank(h, b), id: `was-${h.id}`, status: 'filed', created_at: back(30), submitted_by: who, submitted_at: back(20), approved_by: ok, approved_at: back(10), filed_by: who, filed_at: back(3) }); });
  return goOn(day, w, t);
}
const blank = (h, b) => ({ id: `wk-${h.id}`, bill_id: b.id, committee: h.committee, hearing_id: h.id, status: 'draft', doc_url: `https://docs.google.com/document/d/demo-${b.bill_number}-${String(h.committee).replace(/\W/g, '-')}/edit`, version: b.current_version || null, review_note: null, submitted_by: null, submitted_at: null, approved_by: null, approved_at: null, second_approved_by: null, second_approved_at: null, filed_by: null, filed_at: null, filed_url: null });
/** the same day, gone on to a later stop. What people did stays. The tracker's own jobs do what they do every day: a Google Doc for each new hearing on a bill
 *  where we take a side, and testimony whose hearing was moved follows it to the new time. Ids come from the hearing, so doing it twice changes nothing. */
export function goOn(day, w, t) {
  day.clock = t; const pos = b => { const mine = day.bills[b.id]; return mine && 'position' in mine ? mine.position : b.position; }, off = new Set(w.hearings.filter(h => h.status === 'cancelled').map(h => h.id));
  w.hearings.filter(h => h.status !== 'cancelled' && Date.parse(h.scheduled_at) > t).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)).forEach(h => {
    const b = w.bills.find(x => x.id === h.bill_id); if (!b || day.bills[b.id]?.tracked === false || !SIDES.includes(pos(b))) return; const l = day.drafts[b.id] ??= [], same = l.filter(d => d.committee === h.committee && d.status !== 'cancelled');
    const moved = same.find(d => off.has(d.hearing_id)); if (moved) { if (!same.some(d => d.hearing_id === h.id)) moved.hearing_id = h.id; return; }
    if (!same.length) l.push({ ...blank(h, b), created_at: h.notice_posted_at }); if (!l.length) delete day.drafts[b.id]; });
  return day;
}

// ---------- two copies of a practice day: what changed, and putting it into another one ----------
// A list whose rows have ids is compared row by row, any other list as a bag of rows, so two people's changes to one list both stay.
const plain = x => x && typeof x === 'object' && !Array.isArray(x), keyed = l => Array.isArray(l) && l.length > 0 && l.every(x => plain(x) && x.id != null), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** changes(a, b): the steps that turn a into b: { p: path, v: value } sets, { p, gone: 1 } takes away, { p, add } and { p, cut } change a bag. "#x" in a path is the row with the id x. */
// A store's own lists (p.length 1) go entry by entry also the first time: sent whole, the first save of one person would lie over what the others have in the same list.
export function changes(a, b, p = [], out = []) {
  if (same(a, b)) return out;
  if (plain(a) && plain(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (b[k] === undefined) { if (a[k] !== undefined) out.push({ p: [...p, k], gone: 1 }); } else if (a[k] === undefined && Array.isArray(b[k]) && b[k].length) changes([], b[k], [...p, k], out); else if (a[k] === undefined && p.length === 1 && plain(b[k])) changes({}, b[k], [...p, k], out); else if (a[k] === undefined) out.push({ p: [...p, k], v: copy(b[k]) }); else changes(a[k], b[k], [...p, k], out); return out; }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (p[1] === 'words') { out.push({ p, v: copy(b) }); return out; }      // the paragraphs of a testimony: their order counts and two can be the same, so they are sent whole
    if ((keyed(a) || !a.length) && (keyed(b) || !b.length)) { a.forEach(x => { if (!b.some(y => y.id === x.id)) out.push({ p: [...p, `#${x.id}`], gone: 1 }); }); b.forEach(y => { const x = a.find(z => z.id === y.id); x ? changes(x, y, [...p, `#${y.id}`], out) : out.push({ p: [...p, `#${y.id}`], v: copy(y) }); }); return out; }
    const left = a.map(x => JSON.stringify(x)), add = []; b.forEach(y => { const i = left.indexOf(JSON.stringify(y)); i < 0 ? add.push(copy(y)) : left.splice(i, 1); }); if (left.length) out.push({ p, cut: left.map(x => JSON.parse(x)) }); if (add.length) out.push({ p, add }); return out; }
  out.push({ p, v: copy(b) }); return out;
}
/** puts the steps into a copy, in place: rows that are already there stay the same objects, so a page that shows them goes on */
export function put(root, steps) {
  for (const s of steps) { let o = root; const p = s.p.slice(), last = p.pop(), bag = s.add || s.cut; const step = (o, k, list) => { if (k[0] === '#' && Array.isArray(o)) return o.find(x => String(x.id) === k.slice(1)); return o[k] ?? (o[k] = list ? [] : {}); };
    for (let i = 0; i < p.length && o; i++) o = step(o, p[i], (p[i + 1] ?? last)[0] === '#'); if (!o) continue;
    if (bag) { const l = last === undefined ? o : (o[last] ??= []); (s.cut || []).forEach(x => { const i = l.findIndex(y => same(x, y)); if (i >= 0) l.splice(i, 1); }); (s.add || []).forEach(x => { if (!l.some(y => same(x, y))) l.push(copy(x)); }); }
    else if (last[0] === '#' && Array.isArray(o)) { const i = o.findIndex(x => String(x.id) === last.slice(1)); if (s.gone) { if (i >= 0) o.splice(i, 1); } else if (i >= 0) Object.assign(o[i], copy(s.v)); else o.push(copy(s.v)); }
    else if (s.gone) delete o[last]; else o[last] = copy(s.v); }
  return root;
}
