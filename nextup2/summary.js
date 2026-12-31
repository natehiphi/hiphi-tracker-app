// The practice weeks (R-440): how the week went, opened from the week line at the last stop. A person comes here to see which testimony went in and which did not.
// `tally` is a pure function (no browser, no Next Up), so tests/nextup_weekend.py can check it on made-up rows. It works from the practice day (drafts, hearings)
// and the two records weeks.js keeps in the tab: nu2weeks_lists (at each stop, whose list each testimony was on) and nu2weeks_did. It gives no score and names no fault.
const HR = 36e5, ms = s => s ? Date.parse(s) : NaN;
/** the Capitol's deadline for a hearing; 24 hours before it when none is posted */
export const dueOf = h => h.testimony_deadline ? ms(h.testimony_deadline) : ms(h.scheduled_at) - 24 * HR;
const GROUP = { write: 'write', fix: 'write', approve: 'approve', second: 'second', file: 'file', late: 'file', check: 'file' };

/** stops: the week's stops in time order. drafts: testimony rows, `none` true where somebody said there is to be none, `one` where one approval was enough (R-440). hearings: raw rows.
 *  bills: { id: { position, leadIds } }. lists: nu2weeks_lists. me: the id of the person who played.
 *  -> { rows: [{ id, bill_id, committee, at, due, how, filed, first, phase, on, posted, mine }] }, how: ontime | late | missed | off | none | ahead */
export function tally({ stops, drafts, hearings, bills, lists, me }) {
  const start = stops[0], end = stops.at(-1), by = new Map(hearings.map(h => [h.id, h])), seen = new Set(), rows = [];
  const taken = Object.keys(lists || {}).map(Number).sort((a, b) => a - b).map(i => ({ t: stops[i], l: lists[i] }));
  for (const d of drafts) {
    const h = by.get(d.hearing_id), b = bills[d.bill_id]; if (!h || !b) continue;
    const due = dueOf(h), at = ms(h.scheduled_at), filed = d.status === 'filed' ? ms(d.filed_at) : null;
    // already in, or already over, before the week began
    if (at <= start || (filed != null ? filed < start : due <= start)) continue;
    // a bill we no longer take a side on asks for nothing, unless somebody had already sent its testimony on
    if (filed == null && !d.submitted_at && (b.position == null || b.position === 'm')) continue;
    const off = h.status === 'cancelled'; if (d.status === 'cancelled' && !off) continue;
    const key = `${d.bill_id}|${d.committee}|${h.scheduled_at}`; if (seen.has(key)) continue; seen.add(key);
    const how = filed != null ? (filed <= due ? 'ontime' : 'late') : off ? 'off' : d.none ? 'none' : due > end ? 'ahead' : 'missed';
    const mineAt = taken.find(s => s.l.some(([id, , ids]) => id === d.id && ids.includes(me)));
    const before = x => x && ms(x) <= due;
    // where it had got to when the deadline passed, by its own times
    let phase = !before(d.submitted_at) ? 'write' : !before(d.approved_at) ? 'approve' : 'file';
    const of = (s, g) => (s.l.find(([id, kind]) => id === d.id && GROUP[kind] === g) || [])[2];
    const listOn = g => [...taken].reverse().filter(s => s.t <= due).map(s => of(s, g)).find(Boolean) || taken.filter(s => s.t > due).map(s => of(s, g)).find(Boolean);
    if (phase === 'file' && !d.one && !before(d.second_approved_at) && !listOn('file') && listOn('second')) phase = 'second';
    const on = listOn(phase) || (phase === 'write' ? b.leadIds : phase === 'file' && d.submitted_by ? [d.submitted_by] : []);
    rows.push({ id: d.id, bill_id: d.bill_id, committee: d.committee, at, due, how, filed, phase, on, first: mineAt ? mineAt.t : null,
      posted: ms(h.notice_posted_at) >= due, unmarked: how === 'missed' && d.status === 'approved',
      mine: !!mineAt || [d.submitted_by, d.approved_by, d.second_approved_by, d.filed_by].includes(me) || b.leadIds.includes(me) });
  }
  return { rows: rows.sort((a, b) => a.due - b.due || String(a.id).localeCompare(String(b.id))) };
}

// ---------- the page ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (t, o) => new Date(t).toLocaleString('en-US', { timeZone: 'Pacific/Honolulu', ...o });
const clock = t => fmt(t, { hour: 'numeric', minute: '2-digit', hourCycle: 'h12' }).replace(':00', '').replace('12 PM', 'noon');
const day = t => `${fmt(t, { weekday: 'short' })} ${fmt(t, { day: 'numeric' })} ${fmt(t, { month: 'short' })}`, when = t => `${day(t)}, ${clock(t)}`;
const list = l => l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;

async function facts() {
  const [{ S }, { nameOfId, byOne }] = await Promise.all([import('../staff6/data.js'), import('./build.js')]), M = window.__nextup.M, W = window.HIPHI_WEEK;
  const all = M.state().bills, bills = Object.fromEntries(all.map(b => [b.id, b])), hearings = W.hearings, by = new Map(hearings.map(h => [h.id, h]));
  const drafts = Object.values(S.drafts).flat().map(d => { const b = bills[d.bill_id], h = by.get(d.hearing_id); return { ...d, one: byOne(d), none: !!(b && h && M.noTestimony(b.number, { ...h })) }; });
  const lists = JSON.parse(window.sessionStorage.getItem('nu2weeks_lists') || '{}'), me = S.me.id;
  const { rows } = tally({ stops: W.stops, drafts, hearings, bills, lists, me });
  return { rows, bills, M, W, me, nameOfId };
}

function page({ rows, bills, M, W, me, nameOfId }) {
  const own = rows.filter(r => r.mine), of = (l, how) => l.filter(r => r.how === how), end = W.stops.at(-1);
  const who = ids => !ids.length ? 'on nobody’s list' : ids.length === 1 ? `on ${ids[0] === me ? 'your' : `${nameOfId(ids[0])}’s`} list` : `on the lists of ${list([...ids].sort(i => i === me ? -1 : 1).map(i => i === me ? 'you' : nameOfId(i)))}`;
  const title = r => { const b = bills[r.bill_id]; return `<b>${esc(b.name)}</b> <span class="wk-num">${esc(b.num || b.number)}</span>`; };
  const hearing = r => `${esc(M.committee(r.committee).full.replace(/\s*&\s*/g, ' and '))}, hearing ${when(r.at)}`;
  const row = (r, more = []) => `<li data-how="${r.how}"><p>${title(r)}</p><p class="wk-sub">${hearing(r)}</p>${more.map(x => `<p>${x}</p>`).join('')}</li>`;
  const you = r => r.first == null ? 'It was never on your list.' : `You first saw it ${when(r.first)}.`, HOW = { write: 'It was not written yet', approve: 'It was not approved yet', second: 'It still needed a second approval', file: 'It was approved, and not filed' };
  const story = r => [`${r.how === 'late' ? `Due ${when(r.due)}, and went in ${when(r.filed)}.` : `Due ${when(r.due)}.`} ${HOW[r.phase]}${r.on.length === 1 && r.on[0] === me ? '' : `, ${who(r.on)}`}. ${you(r)}`];
  // Nobody could have been in time with what reached them after the deadline, so it stands apart and is not called missed.
  const after = r => (r.how === 'missed' || r.how === 'late') && (r.posted || r.first != null && r.first > r.due), reached = r => [`Due ${when(r.due)}. ${r.posted ? 'The hearing was posted after that.' : you(r)} ${r.how === 'late' ? `It went in ${when(r.filed)}.` : 'It did not go in.'}`];
  const part = (head, l, more) => l.length ? `<h2>${head}</h2><ul>${l.map(r => row(r, more?.(r))).join('')}</ul>` : '';
  const tooLate = own.filter(after), missed = of(own, 'missed').filter(r => !after(r)), late = of(own, 'late').filter(r => !after(r)), inTime = of(own, 'ontime'), ahead = of(own, 'ahead'), not = own.filter(r => r.how === 'off' || r.how === 'none');
  const counted = missed.length + late.length + inTime.length, n = (x, one, many) => `${x} ${x === 1 ? one : many}`, wait = of(rows, 'ahead').length, went = (a, b, c) => `${a} went in on time, ${b} went in late and ${n(c, 'was', 'were')} missed`;
  const first = !counted ? 'You had no testimony due this week.' : missed.length || late.length ? `Of your ${counted} due this week, ${went(inTime.length, late.length, missed.length)}.` : `All ${counted === 1 ? 'of your testimony' : `${counted} of yours`} due this week went in on time.`;
  const team = rows.filter(r => !after(r)), teamLate = rows.filter(after).length;
  return `<div class="wk-in">
    <button type="button" class="wk-back" data-back>Back to the week</button>
    <h1 tabindex="-1">How the week went</h1>
    <p class="wk-lead">${esc(W.name)}, from ${esc(W.begins)}. ${esc(M.me())}’s page.</p><p class="wk-first">${first}${tooLate.length ? ` ${tooLate.length} more reached you after the deadline.` : ''}</p>
    <p class="wk-team">The whole team: ${went(of(team, 'ontime').length, of(team, 'late').length, of(team, 'missed').length)}.${teamLate ? ` ${teamLate} more came up after the deadline.` : ''}</p>
    <div class="wk-acts"><button type="button" class="wk-main" data-another>Play another week</button><button type="button" data-again>Play this week again</button></div>
    <p class="wk-sub">Playing again, this week or another, erases what you did in this one.</p>
    ${part('Missed', missed, story)}${part('Went in late', late, story)}${part('Reached you after the deadline', tooLate, reached)}${part('Went in on time', inTime)}${part('Not counted', not, r => [r.how === 'off' ? 'The hearing was called off.' : 'It was decided that there would be no testimony this time.'])}
    <h2>Still ahead</h2><p class="wk-after">${wait ? `${n(wait, 'has a deadline', 'have deadlines')} after ${day(end)}, ${clock(end)}. ${wait === 1 ? 'It is' : 'They are'} not counted here.` : `No testimony is waiting on a deadline after ${day(end)}, ${clock(end)}.`}</p>${ahead.length ? `<details><summary>${ahead.length === 1 ? 'The one that is yours' : `The ${ahead.length} that are yours`}</summary><ul>${ahead.map(r => row(r, [`Due ${when(r.due)}.`])).join('')}</ul></details>` : ''}</div>`;
}

let box = null, from = null;
const behind = () => [...document.querySelectorAll('#wk, #page, #leaf')];
function shut() {
  if (!box) return; box.remove(); box = null; delete document.documentElement.dataset.summary; behind().forEach(e => { e.inert = false; }); from?.focus();
}
const back = () => { if (history.state?.wkSum) history.back(); else shut(); };
export async function open(button) {
  if (box) return; const f = await facts(); if (box) return; from = button;
  box = document.createElement('main'); box.id = 'wk-sum'; box.innerHTML = page(f); behind().forEach(e => { e.inert = true; }); document.documentElement.dataset.summary = '1'; document.body.append(box);
  history.pushState({ ...history.state, wkSum: true }, '');
  box.addEventListener('click', ev => {
    if (ev.target.closest('[data-back]')) return back();
    if (ev.target.closest('[data-another]')) { const q = new URLSearchParams(location.search); q.delete('week'); q.set('choose', '1'); q.set('as', f.M.personOf(f.M.me())?.initials || ''); location.href = `${location.pathname}?${q}`; }
    if (ev.target.closest('[data-again]')) import('./app.js').then(({ APP }) => APP.verbs.startover());
  });
  box.querySelector('h1').focus();
}
if (typeof window !== 'undefined') {
  addEventListener('popstate', () => { if (box && !history.state?.wkSum) shut(); });
  addEventListener('keydown', ev => { if (box && ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); back(); } }, true);
}
