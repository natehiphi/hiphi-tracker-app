// A bill's real way through the Capitol, stop by stop: the committees it has been through, the votes of the full House and
// Senate, where it is now and what is still ahead with the day it has to be through. Nothing is guessed: a vote count, a day
// or "with changes" stands only when a committee's report or the bill's history says so, and committees nobody has assigned
// yet are not named. (Prototype: model.js road(n), which used sample votes.)
import { S, DB } from '../staff6/data.js';
import { codesOf } from '../staff6/model.js';
import * as M from './m.js';
import * as F from './fetched.js';
import { toT } from './time.js';

const share = (a, b) => a.some(x => b.includes(x));
const LETTER = { House: 'H', Senate: 'S' };

// Every hearing of the bill: those already loaded and, once fetched, all the older ones, each with the committee's report.
function records(b) {
  const got = F.ask(`hear:${b.id}`, () => DB.billHearings(b.id)) || {}, rows = new Map(), outs = new Map();
  (S.hearings || []).filter(h => h.bill_id === b.id).concat(got.hearings || []).forEach(h => rows.set(h.id, h));
  Object.values(S.outcomes || {}).concat(got.outcomes || []).filter(o => o.bill_id === b.id).forEach(o => outs.set(o.hearing_id, o));
  return { rows: [...rows.values()], outs: [...outs.values()] };
}

// "7 Ayes: ...; Noes: none" or "5 Aye(s): ...; 0 No(es): none" -> [7, 0]. A report without a line for the noes gives the ayes alone: [15, null].
export function tally(report) {
  const t = String(report || ''), a = t.match(/(\d+)\s+Aye(?:s|\(s\))?:/i), n = t.match(/(\d+)\s+No(?:es|\(es\)|e)?:/i);
  return a ? [+a[1], n ? +n[1] : /\bNo(?:es|\(es\)):\s*none/i.test(t) ? 0 : null] : null;
}

/** the vote in words: "13 to 0", or "15 ayes" where the report does not say how many were against */
export const voteSay = v => !v ? '' : v[1] == null ? `${v[0]} ${v[0] === 1 ? 'aye' : 'ayes'}` : `${v[0]} to ${v[1]}`;

// A report counts the votes of the one committee it names, also when two sat together: that is not the count of both, nor of the other one.
const votesOf = (codes, text) => { const x = String(text || '').match(/\bon\s+([A-Z][A-Z/, ]*?)\s+(?:has |have )?recommend/); return codes.length > 1 || (x && !share(x[1].split(/[\/,\s]+/), codes)) ? null : tally(text); };

// A committee can hear a bill one day and vote on another. The record then hangs the same report on both hearings, and only the last day is where it was decided.
const day = s => Math.floor((Date.parse(s) - 36e6) / 864e5);      // the day in Hawaiʻi, ten hours behind
const later = o => !!o.report && Object.values(S.outcomes || {}).some(x => x.bill_id === o.bill_id && x.report === o.report && day(x.scheduled_at) > day(o.scheduled_at));

/** what was decided on one bill at one hearing, in words, or '' when no report says so, or when it was decided on a later day */
export function outcome(h, n) {
  const b = M.bill(n), ids = b ? h.rows.filter(r => r.bill_id === b.id).map(r => r.id) : [], o = Object.values(S.outcomes || {}).find(x => ids.includes(x.hearing_id) && x.outcome); if (!o || later(o)) return '';
  const v = votesOf(h.by, o.report), how = o.outcome === 'deferred' ? 'Put on hold' : o.outcome === 'passed_amended' ? 'Passed with changes' : /^passed/.test(o.outcome) ? 'Passed' : ''; return how && `${how}${v ? `, ${voteSay(v)}` : ''}`;
}

// What one committee did with the bill, from its report, else from the line in the history.
function decided(codes, rec, hist) {
  const mine = x => share(codesOf(x.committee), codes), now = Date.now();
  const out = rec.outs.filter(o => mine(o) && o.outcome).sort((x, y) => String(y.scheduled_at).localeCompare(String(x.scheduled_at)))[0];
  const held = rec.rows.filter(h => mine(h) && h.status !== 'cancelled' && new Date(h.scheduled_at).getTime() <= now).sort((x, y) => String(y.scheduled_at).localeCompare(String(x.scheduled_at)))[0];
  if (out) return { how: out.outcome === 'deferred' ? 'deferred' : /^passed/.test(out.outcome) ? 'passed' : '', changed: out.outcome === 'passed_amended', votes: votesOf(codes, out.report), at: toT(out.scheduled_at || out.reported_at), heard: held ? toT(held.scheduled_at) : null };
  const r = { how: '', changed: false, votes: null, at: held ? toT(held.scheduled_at) : null, heard: held ? toT(held.scheduled_at) : null };
  for (const e of hist || []) {                                                        // newest first
    const x = e.text.match(/committee(?:\(s\))? on\s+([A-Z][A-Z/, ]*?)\s+(?:has |have )?recommend(?:\(s\)|s)?[^.]*?that the measure be (PASSED|deferred(?!\s+until))([^.]*)/i)
      || e.text.match(/Reported from\s+([A-Z][A-Z/]*)[^.]*(?:\.\s*Com\.[^,]*)?.*?recommending (passage)([^.]*(?:\.[^.]*)?)/i);
    if (!x || !share(x[1].split(/[\/,\s]+/), codes)) continue;
    const off = /^deferred/i.test(x[2]);
    return { how: off ? 'deferred' : 'passed', changed: !off && /with amendments|(?<!un)amended/i.test(x[3] || ''), votes: votesOf(codes, e.text), at: r.at ?? e.at, heard: r.heard };
  }
  return r;
}

// The vote of the full House or Senate. Which of the two it was is told by where the bill was sent next.
function floorVote(chamber, hist) {
  const to = chamber === 'House' ? 'Senate' : 'House';
  const e = (hist || []).find(x => /Third Reading/i.test(x.text) && new RegExp(`Transmitted to (the )?${to}`, 'i').test(x.text));
  if (!e) return { at: null, votes: null };
  const a = e.text.match(/Ayes?,\s*(\d+)/), n = e.text.match(/Noes?,\s*(\d+)/);
  return { at: e.at, votes: a && n ? [+a[1], +n[1]] : null, changed: /as amended/i.test(e.text) };
}

export function road(n) {
  const b = M.bill(n); if (!b) return [];
  const rec = records(b), hist = F.history(b), own = b.own, other = own === 'House' ? 'Senate' : 'House';
  const reso = /^[HS]C?R/.test(b.num), single = /^[HS]R /.test(b.num), stage = b.stage, stopped = stage === 'stopped', raw = b.raw;
  const all = b.all || [], listOf = ch => all.filter(x => x.chamber === LETTER[ch] && x.state !== 'predicted');
  const gate = id => M.allGates().find(g => g.id === id), by = id => !reso && !stopped && gate(id) ? gate(id).t : null;
  const past = codes => b.past.filter(p => share(codesOf(p[0]), codes));
  const committee = (codes, chamber, state, more) => {
    const d = decided(codes, rec, hist);
    return Object.assign({ kind: 'committee', codes, chamber, state, at: d.at, heard: d.heard, how: d.how, votes: d.votes, changed: d.changed, past: past(codes) }, more);
  };
  // A committee's day: the last one in its chamber has its own, and with three or more the earlier ones an earlier one.
  const dueOf = (chamber, i, len) => { const leg = chamber === own ? 'first' : 'second'; return by(`${leg}_${i === len - 1 ? 'decking' : len >= 3 && i < len - 2 ? 'triple' : 'lateral'}`); };
  const done = ch => listOf(ch).map(x => committee(codesOf(x.committee), ch, 'done'));
  const floor = (ch, state) => Object.assign({ kind: 'floor', chamber: ch, state, by: state === 'done' ? null : by(ch === own ? 'first_crossover' : 'second_crossover') }, state === 'done' ? floorVote(ch, hist) : {});
  // The stops of one chamber from the one the bill is at: done, this one, those still ahead.
  const leg = (ch, state) => {
    const l = listOf(ch), at = b.at, i = l.findIndex(x => share(codesOf(x.committee), at));
    const out = l.slice(0, Math.max(0, i)).map(x => committee(codesOf(x.committee), ch, 'done'));
    if (at.length) out.push(committee(at, ch, state, state === 'now' ? { h: M.hearingsOf(n)[0] || null, by: M.gateOf(b).t < Infinity ? M.gateOf(b).t : null } : { why: b.why }));
    else if (state === 'now') out.push({ kind: 'unassigned', chamber: ch, state: 'now', by: M.gateOf(b).t < Infinity ? M.gateOf(b).t : null });
    // A stopped bill goes no further, so nothing is shown ahead of it.
    if (state === 'now') l.slice(i + 1).forEach((x, k) => out.push({ kind: 'committee', codes: codesOf(x.committee), chamber: ch, state: 'ahead', by: dueOf(ch, i + 1 + k, l.length), past: [] }));
    return out;
  };
  // The other chamber, before the bill gets there: named only when the Legislature has referred it.
  const beyond = () => {
    const l = listOf(other), out = l.map((x, i) => ({ kind: 'committee', codes: codesOf(x.committee), chamber: other, state: 'ahead', by: dueOf(other, i, l.length), past: [] }));
    if (!l.length) out.push({ kind: 'unassigned', chamber: other, state: 'ahead', by: by('second_decking') });
    out.push(floor(other, 'ahead')); return out;
  };
  const governor = state => reso ? [] : [{ kind: 'governor', state, by: null }];
  const both = () => [...done(own), floor(own, 'done'), ...(single ? [] : [...done(other), floor(other, 'done')])];

  if (stage === 'law') return [...both(), ...governor('done')];
  if (stage === 'governor') return [...both(), ...governor('now')];
  if (stage === 'final') return [...both(), { kind: 'talks', state: 'now', by: by('final_decking') }, ...governor('ahead')];
  if (stage === 'floor') return b.chamber === own
    ? [...done(own), floor(own, 'now'), ...(single ? [] : beyond()), ...governor('ahead')]
    : [...done(own), floor(own, 'done'), ...done(other), floor(other, 'now'), ...governor('ahead')];
  if (stage === 'second') return b.chamber === own
    ? [...leg(own, 'now'), floor(own, 'ahead'), ...(single ? [] : beyond()), ...governor('ahead')]
    : [...done(own), floor(own, 'done'), ...leg(other, 'now'), floor(other, 'ahead'), ...governor('ahead')];

  // Stopped. Where it stopped decides what it is known to have got through.
  const end = { state: 'stopped', why: b.why };
  if (raw.stage === 'vetoed') return [...both(), Object.assign({ kind: 'governor' }, end)];
  if (/conference/.test(raw.died_at_stage || '')) return [...both(), Object.assign({ kind: 'talks' }, end)];
  if (b.at.length) return b.chamber === own ? leg(own, 'stopped') : [...done(own), floor(own, 'done'), ...leg(other, 'stopped')];
  const second = b.chamber !== own, ch = second ? other : own;
  if (/_floor$|crossover/.test(raw.died_at_stage || '')) return [...(second ? [...done(own), floor(own, 'done')] : []), ...done(ch), Object.assign({ kind: 'floor', chamber: ch }, end)];
  // Otherwise only what a report or the history shows it passed.
  const out = [];
  for (const c of [own, other]) {
    const l = done(c).filter(s => s.how === 'passed'), v = floorVote(c, hist); out.push(...l);
    if (v.at != null) out.push(floor(c, 'done'));
  }
  out.push(Object.assign({ kind: 'end' }, end)); return out;
}
