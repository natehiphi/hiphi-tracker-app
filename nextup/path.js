// A bill's way through the session, as one line (R-438, Nate 25 Dec 2026: "Bills need to have a legislative pathway showing where they are within session").
// The same stops for every bill, so they are learnt once. Where a bill is comes only from what is already loaded, because the lists draw
// hundreds of them; the bill's own page adds the days the history knows, from road(n). Both sizes read pathOf(), so they cannot disagree.
import * as M from './m.js';
import { codesOf, carryWords } from '../staff6/model.js';
import { KIT as K } from './kit.js';
import { road } from './road.js';
import * as F from './fetched.js';
import { soon } from './soon.js';

const { esc } = K, nb = K.nb, share = (a, b) => a.some(x => b.includes(x));

const idleSince = M.idleSince;
// A bill the second chamber passes unchanged goes straight to the Governor, so talks are only behind it when the record names conferees, their committee or its draft.
// Not "conference" alone: every hearing is in a "Conference Room".
const TALKS = /\bconferees?\b|conference committee|\bCD ?\d/i;
const talked = b => TALKS.test(`${b.raw.last_action || ''} ${b.raw.current_version || ''}`);

// The key of the stop a bill is at, or where it stopped; '' when it is law.
function here(b, first) {
  const own = first ? '1' : '2', raw = b.raw || {};
  if (b.stage === 'law') return '';
  if (b.stage === 'governor') return 'gov';
  if (b.stage === 'final') return 'talks';
  if (b.stage === 'floor') return 'v' + own;
  if (b.stage === 'second') return 'c' + own;
  if (raw.stage === 'vetoed') return 'gov';
  if (/conference/.test(raw.died_at_stage || '')) return 'talks';
  return (!b.at.length && /_floor$|crossover/.test(raw.died_at_stage || '') ? 'v' : 'c') + own;
}

/** The stops of one bill: {key, name, chamber, state: done|skip|now|stopped|ahead|after, by, done, of}. 'after' is past where it stopped; 'skip' is talks that nothing loaded shows were held. */
export function pathOf(b) {
  if (!b || b.unknown) return [];
  const reso = /^[HS]C?R/.test(b.num), single = /^[HS]R /.test(b.num), own = b.own, other = own === 'House' ? 'Senate' : 'House', stopped = b.stage === 'stopped';
  const gate = id => { const g = !reso && !stopped && M.allGates().find(x => x.id === id); return g ? g.t : null; };
  const stops = [{ key: 'c1', name: `${own} committees`, chamber: own, by: gate('first_decking') }, { key: 'v1', name: `${own} vote`, chamber: own, by: gate('first_crossover') },
    ...(single ? [] : [{ key: 'c2', name: `${other} committees`, chamber: other, by: gate('second_decking') }, { key: 'v2', name: `${other} vote`, chamber: other, by: gate('second_crossover') }, { key: 'talks', name: 'Final talks', by: gate('final_decking') }]),
    ...(reso ? [] : [{ key: 'gov', name: b.stage === 'law' ? 'Law' : 'Governor', by: null }])];
  const at = here(b, b.chamber === own), i = stops.findIndex(s => s.key === at);
  stops.forEach((s, k) => { s.state = !at || k < i ? 'done' : k === i ? (stopped ? 'stopped' : 'now') : stopped ? 'after' : 'ahead'; });
  stops.forEach(s => { if (s.key === 'talks' && s.state === 'done' && !talked(b)) s.state = 'skip'; });
  const s = stops[i];
  if (s && s.key[0] === 'c') {
    const l = (b.all || []).filter(x => x.chamber === s.chamber[0] && x.state !== 'predicted'), n = l.findIndex(x => share(codesOf(x.committee), b.at));
    s.of = l.length; s.done = n < 0 ? null : n;
    if (s.state === 'now') s.by = M.gateOf(b).t < Infinity ? M.gateOf(b).t : null;
  }
  return stops;
}

// Where it is, in a few words: the words carry the meaning and the marks only repeat it.
export function pathWords(b, stops = pathOf(b)) {
  if (b.stage === 'law') return /^[HS]C?R/.test(b.num) ? 'Adopted' : 'It is law';
  const s = stops.find(x => x.state === 'now' || x.state === 'stopped'); if (!s) return '';
  if (s.state === 'stopped') return `Stopped at ${s.key === 'gov' ? 'the Governor' : s.name}`;
  if (idleSince(b)) return `${s.key === 'gov' ? 'With the Governor' : s.name}, ${carryWords(b.raw)}`;
  if (s.key === 'gov') return 'With the Governor';
  if (s.key[0] !== 'c') return s.name;
  return !b.at.length ? `${s.name}, not assigned yet` : s.of > 1 && s.done != null ? `${s.name}, ${['1st', '2nd', '3rd'][s.done] || `${s.done + 1}th`} of ${s.of}` : s.name;
}

/** six small marks and the words, for a line of a list or the top of a panel */
export const pathLine = n => {
  const b = soon.path && M.bill(n), l = b && pathOf(b); if (!l || !l.length) return '';
  return `<span class="pa-line"><span class="pa-marks${idleSince(b) ? ' idle' : ''}" aria-hidden="true">${l.map(s => `<b class="${s.state}"></b>`).join('')}</span><span class="pa-words">${esc(pathWords(b, l))}</span></span>`;
};

// A date never breaks between its day and its month.
const dated = t => esc(t).replace(/\b\w{3} \d+ \w+/g, x => nb(x));
const SR = { skip: 'no talks', done: 'done', now: 'here now', stopped: 'stopped here', ahead: 'not yet', after: 'never reached' };

// What is true at the stop the bill is at: which committee, when it is heard, and by when that committee has to pass it.
const ORD = ['1st', '2nd', '3rd'];
// With no committee named, the day is for REACHING the last one, not for being through it (Lateral; R-440).
const mustBy = b => !b.at.length && /lateral/.test(b.gate?.id || '') ? 'Must reach its last committee by' : 'Must pass by';
function nowSay(b, s, past) {
  const n = b.number, on = s.by != null && nb(M.date(s.by)), at = s.key[0] === 'c' && b.at.length, many = at && b.at.length > 1;
  // The stop already names the chamber, so the committee goes without it.
  const com = at && `<b>${esc(M.stopName(b.at).replace(/^(House|Senate) /, ''))}${s.of > 1 && s.done != null ? `, ${nb(`${ORD[s.done] || `${s.done + 1}th`} of ${s.of}`)}` : ''}</b>`;
  const since = idleSince(b);
  // Carried over with no committee yet, the Lateral rule is still the one to say (R-440).
  if (since) return [com, `No movement since ${since}`, s.by > 0 && (mustBy(b) !== 'Must pass by' ? `${mustBy(b)} ${on}` : `The ${b.year} deadline ${s.key === 'talks' ? 'to agree' : s.key[0] === 'v' ? 'for this vote' : at ? `for ${many ? 'these committees' : 'this committee'}` : 'for this step'} is ${on}`)];
  if (s.key === 'gov') return ['On the desk'];
  if (s.key === 'talks') return ['Agreeing on one version', on && `Agree by ${on}`];
  if (s.key[0] === 'v') return ['Waiting for the vote', on && `Must pass by ${on}`];
  const h = M.hearingsOf(n)[0], a = M.answer(n), hold = past && past.find(x => x.state === 'now' && x.how === 'deferred');
  const status = h ? `Hearing ${nb(esc(M.date(h.at)))}, ${nb(M.time(h.at))}, ${nb(esc(M.roomSay(h)))}` : hold ? `Put on hold${hold.at != null ? ` ${nb(esc(M.date(hold.at)))}` : ''}` : a.promised ? dated(a.promised)
    : b.heard ? `Heard ${nb(esc(M.date(b.heard.at)))}, no vote yet` : M.lost(n) ? 'Hearing cancelled' : !b.at.length ? 'Not assigned yet' : 'No hearing yet';
  return [com, status, on && (at ? `${many ? 'These committees' : 'This committee'} must pass it by ${on}` : `${mustBy(b)} ${on}`)];
}

/** the whole line, for the bill's own page */
export function pathFull(n) {
  const b = soon.path && M.bill(n), stops = b && pathOf(b); if (!stops || !stops.length) return '';
  const past = road(n), since = idleSince(b);                   // the days, once the history is here
  const hist = F.history(b), met = !!hist && hist.some(e => TALKS.test(e.text));
  const dayOf = s => { const x = past.filter(p => p.state === 'done' && p.chamber === s.chamber && p.kind === (s.key[0] === 'c' ? 'committee' : 'floor') && p.at != null).pop(); return s.chamber && x ? nb(esc(M.date(x.at))) : ''; };
  const item = s => {
    // The history can show the talks that the row alone did not; without it nothing is claimed either way.
    const state = s.state === 'skip' && met ? 'done' : s.state, none = state === 'skip' && hist && hist.length;
    const say = state === 'done' ? [b.stage !== 'law' && s.key === 'talks' ? 'Agreed' : dayOf(s)]
      : state === 'skip' ? [none && 'Not needed']
      : state === 'now' ? nowSay(b, s, past)
      : state === 'stopped' ? ['Stopped here']
      : state === 'after' ? [] : [s.key === 'talks' ? 'If the two versions differ' : !since && s.by != null && `by ${nb(M.date(s.by))}`];
    const sr = state === 'skip' ? (none ? '' : 'nothing recorded') : state === 'now' && since ? 'where it stood' : SR[state];
    return `<li class="${state}"${state === 'now' || state === 'stopped' ? ' aria-current="step"' : ''}><i aria-hidden="true">${state === 'done' ? K.tickOn(14) : ''}</i><p class="pa-name">${esc(s.name)}${sr ? `<span class="sr">, ${sr}</span>` : ''}</p>${say.filter(Boolean).map(x => `<p class="pa-say">${x}</p>`).join('')}</li>`;
  };
  return `<ol class="pa-full${since ? ' idle' : ''}" aria-label="Where it is in the session">${stops.map(item).join('')}</ol>`;
}
