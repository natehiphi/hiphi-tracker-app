// staff8/bill_track.js · owner: the Bill page builder (R-430 spec section 8). "Where it stands": the bill's standing mark, its two plain
// lines and its progress track. Every fact is staff7's own reading of the data (place.js placeOf, standing.js, bill_tl.js timelineModel,
// which is built on path.js pathOf; bill_more.js remainingCmtes), so the bill reads here as it does on every other page. Words only:
// nothing here draws a page or writes anything.
import { stopOf, hearingAhead, roomName, isDecision, companionsOf, billByNum, wantsHearing } from '../staff6/model.js';
import { CHAMBER_NAME } from '../stops.js';
import { placeOf } from '../staff7/place.js';
import { isAlive, deadlineOf, isAtRisk, amberWhy, riskWhy } from '../staff7/standing.js';
import { timelineModel } from '../staff7/bill_tl.js';
import { remainingCmtes } from '../staff7/bill_more.js';
import { codesOf, cmteLabel } from '../staff7/bill_words.js';
import { dateWords } from '../staff7/words.js';
import { dayTime } from './parts.js';

// ---- words ----
/** and(text): the app says "and", never "&" (the Capitol's committee names carry it). */
export const and = s => String(s ?? '').replace(/\s*&\s*/g, ' and ');
const cap = s => String(s || '').replace(/^./, c => c.toUpperCase());
const own = b => /^S/i.test(String(b?.bill_number || '').trim()) ? 'Senate' : 'House';
const other = ch => ch === 'Senate' ? 'House' : 'Senate';
const chamberOf = n => (/^(House|Senate)\b/.exec(n) || [])[1] || '';
const noChamber = n => String(n).replace(/^(House|Senate)\s+/, '');

/** cmteFull(codes, b) -> "Senate Health and Human Services (HHS)"; a joint stop names each, the chamber once:
 *  "Senate Health and Human Services with Commerce and Consumer Protection (HHS/CPN)". The spec's one way to name a committee. */
export function cmteFull(codes, b) {
  const cs = codesOf(codes); if (!cs.length) return '';
  const names = cs.map(c => and(cmteLabel(c, b))), ch = names.map(chamberOf), same = ch.every(x => x && x === ch[0]);
  return `${names.map((n, i) => (same && i ? noChamber(n) : n)).join(' with ')} (${cs.join('/')})`;
}
/** cmteRow(codes, b) -> the short form for a list row: "Senate Health and Human Services (HHS)", a joint stop "Senate HHS/CPN". */
export function cmteRow(codes, b) {
  const cs = codesOf(codes); if (!cs.length) return '';
  if (cs.length === 1) return cmteFull(cs[0], b);
  const ch = cs.map(c => chamberOf(and(cmteLabel(c, b))));
  return `${ch.every(x => x && x === ch[0]) ? ch[0] + ' ' : ''}${cs.join('/')}`;
}
// the track's label: the committee without its chamber, "Health and Human Services (HHS)"; a joint stop is its codes, "HHS / CPN"
const cmteTrack = (codes, b) => { const cs = codesOf(codes); return cs.length > 1 ? cs.join(' / ') : `${noChamber(and(cmteLabel(cs[0], b)))} (${cs[0]})`; };

/** atWords(t) -> staff7's dayTime inside a sentence: "today at 1:10 PM", "tomorrow at 10:00 AM", "on Thu at 9:00 AM", "on Mon, Mar 23, at 5:00 PM". */
export function atWords(t) {
  const w = dayTime(t).replace(/ ([AP]M)$/, '\u00a0$1'); let m;   // "9:30 AM" is never split at the line's end
  if ((m = /^(today|tomorrow) (.+)$/.exec(w))) return `${m[1]} at ${m[2]}`;
  if ((m = /^(\w{3}, \w{3} \d{1,2}), (.+)$/.exec(w))) return `on ${m[1]}, at ${m[2]}`;
  if ((m = /^(\w{3}) (\d.+)$/.exec(w))) return `on ${m[1]} at ${m[2]}`;
  return w;
}

// "After this: Senate Ways and Means (WAM), then the Senate floor vote." ('' when the data cannot place the bill in a committee)
function afterWords(b, st) {
  const rest = remainingCmtes(b); if (!rest) return '';
  const ch = st.leg === 'second' ? other(own(b)) : own(b);
  if (!rest.length) return `After this: the ${ch} floor vote.`;
  return `After this: ${cmteFull(rest[0], b)}${rest.slice(1).map(r => `, then ${noChamber(cmteFull(r, b))}`).join('')}, then the ${ch} floor vote.`;
}

// a tracked companion of a stopped bill that is still moving (the team's work on the issue goes on there), or null
function aliveCompanion(b) {
  for (const n of [...new Set(companionsOf(b))]) { const c = billByNum(n, b.session_year); if (c && c.id !== b.id && c.tracked !== false && isAlive(c)) return c; }
  return null;
}

/** cmteNow(b) -> the committee codes that have the bill now: those of its coming hearing, else of the stop it waits at; [] when no committee has it */
export function cmteNow(b) {
  if (!isAlive(b)) return [];
  const h = hearingAhead(b); if (h) return codesOf(h.committee);
  const st = stopOf(b); return st.phase === 'committee' && st.committee ? codesOf(st.committee) : [];
}
/** stands(b) -> { mark, markWords, l1, l2, also }: the bill's standing as section 1's marks say it (a mark() kind: hearing, risk, waiting,
 *  soon, deferred, stopped, or null), then where it is now (l1) and what comes next or why it stopped (l2), in plain sentences.
 *  also: a tracked companion still moving, when this bill has stopped. */
export function stands(b) {
  const p = placeOf(b), st = stopOf(b);
  if (!isAlive(b)) {
    const cm = p.cmte.codes.length ? cmteFull(p.cmte.codes.join('/'), b) : '';
    let l2 = '';
    if (p.key === 'no_hearing') l2 = cm ? `No hearing in ${cm}.` : 'It was not heard in time.';   // spec section 1's stopped wording
    else if (p.key === 'deferred') { const d = (/^Deferred (.+)$/.exec(p.line1) || [])[1]; l2 = `Heard and deferred${cm ? ` in ${cm}` : ''}${d ? ` on ${d}` : ''}.`; }
    else if (p.key === 'heard_stopped') { const d = (/^Heard (.+), no vote recorded$/.exec(p.line1) || [])[1]; l2 = `Heard${cm ? ` in ${cm}` : ''}${d ? ` on ${d}` : ''}, with no vote recorded.`; }
    else if (p.key === 'vetoed') l2 = 'The Governor vetoed it.';
    else if (p.key === 'failed_floor') l2 = 'It failed a floor vote.';
    else if (cm) l2 = `It stopped in ${cm}.`;
    return { mark: p.key === 'deferred' ? 'deferred' : 'stopped', l1: `It stopped for the year${p.date ? ` on ${p.date}` : ''}.`, l2, also: aliveCompanion(b) };
  }
  const h = hearingAhead(b);
  if (h) {
    const room = roomName(h.room);
    return { mark: 'hearing', l1: `${cmteFull(h.committee, b)} ${isDecision(h) ? 'votes on it' : 'hears it'} ${atWords(h.scheduled_at)}${room ? ` in ${room}` : ''}.`, l2: afterWords(b, st) };
  }
  if (st.phase === 'committee') {
    if (p.key === 'not_referred' || !st.committee) return { mark: null, l1: 'It is not sent to a committee yet.', l2: '' };
    const cm = cmteFull(st.committee, b), ch = chamberOf(and(cmteLabel(codesOf(st.committee)[0], b))) || (st.leg === 'second' ? other(own(b)) : own(b));
    let l1;
    if (p.key === 'being_heard') l1 = `${cm} is hearing it today.`;
    else if (p.key === 'heard_held') l1 = `${cm} heard it. No vote is recorded yet.`;
    else if (p.key === 'passed_some') { const n = st.stop - 1; l1 = `It passed ${st.stops > n ? `${n} of ${st.stops}` : n} ${ch} ${n === 1 && st.stops <= n ? 'committee' : 'committees'} and waits for a hearing in ${cm}.`; }
    else if (p.key === 'crossed') l1 = `It crossed to the ${ch} and waits for a hearing in ${cm}.`;
    else l1 = `It waits for a hearing in ${cm}.`;
    const dl = deadlineOf(b), held = p.key === 'heard_held' || p.key === 'being_heard';
    if (amberWhy(b) === 'vote') return { mark: 'soon', markWords: 'Needs a vote soon', l1, l2: `${riskWhy(b)}.` };
    if (dl && isAtRisk(b)) return { mark: 'risk', l1, l2: `It stops for the year if ${codesOf(st.committee).join('/')} does not hear it by ${dateWords(dl.date)}.` };
    if (dl) return { mark: 'waiting', l1, l2: `It must be heard by ${dateWords(dl.date)}.` };
    if (!wantsHearing(b) && !held) return { mark: null, l1, l2: b.position === 'monitor' ? 'We monitor it, so we do not ask for a hearing.' : 'We oppose it, so we do not ask for a hearing.' };
    const d = st.deadline && !st.deadline.missed ? st.deadline : null;
    return { mark: held ? null : 'waiting', l1, l2: d ? `It must ${held ? 'pass' : 'be heard'} by ${dateWords(d.date)}.` : '' };
  }
  const ch = CHAMBER_NAME[st.chamber] || own(b), d = st.deadline && !st.deadline.missed ? st.deadline : null;
  if (st.phase === 'floor') return { mark: null, l1: `It passed its ${ch} committees and waits for the ${ch} floor vote.`, l2: d ? `The vote must happen by ${dateWords(d.date)}.` : '' };
  if (st.phase === 'conference') {
    const l1 = p.key === 'back' ? `It is back in the ${ch} to agree or disagree with the other chamber’s changes.` : 'It is in conference, where the House and Senate work out one version.';
    if (amberWhy(b) === 'conference') return { mark: 'soon', markWords: 'Needs agreement soon', l1, l2: `${riskWhy(b)}.` };
    return { mark: null, l1, l2: d ? `The House and Senate must agree by ${dateWords(d.date)}.` : '' };
  }
  if (st.phase === 'governor') return { mark: null, l1: 'It passed both chambers and is with the Governor.', l2: '' };
  if (st.phase === 'law') return { mark: null, l1: p.key === 'adopted' ? 'It was adopted.' : 'It was signed into law.', l2: '' };
  if (st.phase === 'ballot') return { mark: null, l1: 'It goes to the voters.', l2: '' };
  return { mark: null, l1: cap(p.line1) + '.', l2: '' };
}

/** track(b) -> the stops of the bill's road, condensed the way A draws it: the chamber the bill is in now shows each committee and its
 *  floor vote, the other chamber is one stop. [{ label, sub, s: 'done'|'now'|'todo'|'x', said, title }]. A stopped bill ends where it stopped. */
export function track(b) {
  const m = timelineModel(b), p = placeOf(b), chambers = m.groups.filter(g => g.cap);
  const active = chambers.find(g => g.stops.some(x => x.s === 'now' || x.s === 'x'));
  const h = hearingAhead(b), hc = h ? codesOf(h.committee) : [];
  const out = [];
  for (const g of m.groups) {
    if (g.cap && g !== active) {   // a chamber the bill is not in: all behind it, or all ahead of it
      const done = g.stops.every(x => x.s === 'done'), fl = g.stops.find(x => x.k === 'floor');
      out.push({ label: g.cap, sub: done ? cap(fl?.sub || 'passed') : '', s: done ? 'done' : 'todo', said: `The ${g.cap}`, title: '' });
      continue;
    }
    for (const x of g.stops) {
      let label = x.t, sub = '', title = '', said = x.said;
      if (x.k === 'cmte') { label = cmteTrack(x.codes.join('/'), b); title = cmteFull(x.codes.join('/'), b); said = title; }
      else if (x.k === 'floor') { label = `${g.cap} vote`; said = `The ${g.cap} floor vote`; }
      else if (x.k === 'general' && g.cap) { label = g.cap; sub = x.s === 'todo' ? '' : and(x.t); said = `The ${g.cap}, ${and(x.t)}`; }
      if (x.s === 'done') sub = sub || cap(x.sub);
      else if (x.s === 'x') sub = `Stopped${p.date ? ` ${p.date}` : ''}`;
      else if (x.s === 'now') {
        if (x.k === 'cmte' && h && x.codes.some(c => hc.includes(c))) sub = `Hearing ${dayTime(h.scheduled_at)}`;
        else if (x.k === 'cmte') sub = p.key === 'heard_held' ? 'Heard, no vote yet' : p.key === 'being_heard' ? 'Being heard today' : 'Needs a hearing';
        else if (x.k === 'final') sub = p.key === 'back' ? 'Agree or disagree' : 'In conference';
        else if (x.k === 'floor') sub = 'Waiting for the vote';
        else sub = sub || 'Now';
      }
      out.push({ label: and(label), sub, s: x.s, said: and(said), title });
    }
  }
  return out;
}
