// A bill's way through the session, as one line (R-438, Nate 25 Dec 2026: "Bills need to have a legislative pathway showing where they are within session").
// The same stops for every bill, so they are learnt once. Where a bill is comes only from what is already loaded, because the lists draw
// hundreds of them; the bill's own page adds the days the history knows, from road(n). Both sizes read pathOf(), so they cannot disagree.
import * as M from './m.js';
import { codesOf } from '../staff6/model.js';
import { KIT as K } from './kit.js';
import { road } from './road.js';
import { soon } from './soon.js';

const { esc } = K, nb = K.nb, share = (a, b) => a.some(x => b.includes(x));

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

/** The stops of one bill: {key, name, chamber, state: done|now|stopped|ahead|after, by, done, of}. 'after' is past where it stopped. */
export function pathOf(b) {
  if (!b || b.unknown) return [];
  const reso = /^[HS]C?R/.test(b.num), single = /^[HS]R /.test(b.num), own = b.own, other = own === 'House' ? 'Senate' : 'House', stopped = b.stage === 'stopped';
  const gate = id => { const g = !reso && !stopped && M.allGates().find(x => x.id === id); return g ? g.t : null; };
  const stops = [{ key: 'c1', name: `${own} committees`, chamber: own, by: gate('first_decking') }, { key: 'v1', name: `${own} vote`, chamber: own, by: gate('first_crossover') },
    ...(single ? [] : [{ key: 'c2', name: `${other} committees`, chamber: other, by: gate('second_decking') }, { key: 'v2', name: `${other} vote`, chamber: other, by: gate('second_crossover') }, { key: 'talks', name: 'Final talks', by: gate('final_decking') }]),
    ...(reso ? [] : [{ key: 'gov', name: b.stage === 'law' ? 'Law' : 'Governor', by: null }])];
  const at = here(b, b.chamber === own), i = stops.findIndex(s => s.key === at);
  stops.forEach((s, k) => { s.state = !at || k < i ? 'done' : k === i ? (stopped ? 'stopped' : 'now') : stopped ? 'after' : 'ahead'; });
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
  if (s.key === 'gov') return 'With the Governor';
  if (s.key[0] !== 'c') return s.name;
  return !b.at.length ? `${s.name}, not assigned yet` : s.of > 1 && s.done != null ? `${s.name}, ${['1st', '2nd', '3rd'][s.done] || `${s.done + 1}th`} of ${s.of}` : s.name;
}

/** six small marks and the words, for a line of a list or the top of a panel */
export const pathLine = n => {
  const b = soon.path && M.bill(n), l = b && pathOf(b); if (!l || !l.length) return '';
  return `<span class="pa-line"><span class="pa-marks" aria-hidden="true">${l.map(s => `<b class="${s.state}"></b>`).join('')}</span><span class="pa-words">${esc(pathWords(b, l))}</span></span>`;
};

// A date never breaks between its day and its month.
const dated = t => esc(t).replace(/\b\w{3} \d+ \w+/g, x => nb(x));
const SR = { done: 'done', now: 'here now', stopped: 'stopped here', ahead: 'not yet', after: 'never reached' };

// What is true at the stop the bill is at.
function nowSay(b, s, past) {
  const n = b.number, by = s.by != null && `${s.key === 'talks' ? 'Agree' : 'Must pass'} by ${nb(M.date(s.by))}`;
  if (s.key === 'gov') return ['On the desk'];
  if (s.key === 'talks') return ['Agreeing on one version', by];
  if (s.key[0] === 'v') return ['Waiting for the vote', by];
  const h = M.hearingsOf(n)[0], a = M.answer(n), hold = past && past.find(x => x.state === 'now' && x.how === 'deferred');
  const status = h ? `Hearing ${nb(esc(M.date(h.at)))}` : hold ? `Put on hold${hold.at != null ? ` ${nb(esc(M.date(hold.at)))}` : ''}` : a.promised ? dated(a.promised)
    : b.heard ? `Heard ${nb(esc(M.date(b.heard.at)))}, no vote yet` : M.lost(n) ? 'Hearing cancelled' : !b.at.length ? 'Not assigned yet' : 'No hearing yet';
  return [s.of > 1 && s.done != null && `${s.done || 'None'} of ${s.of} committees done`, status, by];
}

/** the whole line, for the bill's own page */
export function pathFull(n) {
  const b = soon.path && M.bill(n), stops = b && pathOf(b); if (!stops || !stops.length) return '';
  const past = road(n);                                        // the days, once the history is here
  const dayOf = s => { const x = past.filter(p => p.state === 'done' && p.chamber === s.chamber && p.kind === (s.key[0] === 'c' ? 'committee' : 'floor') && p.at != null).pop(); return s.chamber && x ? nb(esc(M.date(x.at))) : ''; };
  const item = s => {
    const say = s.state === 'done' ? [b.stage !== 'law' && s.key === 'talks' ? 'Agreed' : dayOf(s)]
      : s.state === 'now' ? nowSay(b, s, past)
      : s.state === 'stopped' ? ['Stopped here', b.why && dated(b.why)]
      : s.state === 'after' ? [] : [s.key === 'talks' ? 'If the two versions differ' : s.by != null && `by ${nb(M.date(s.by))}`];
    return `<li class="${s.state}"${s.state === 'now' || s.state === 'stopped' ? ' aria-current="step"' : ''}><i aria-hidden="true">${s.state === 'done' ? K.tickOn(14) : ''}</i><p class="pa-name">${esc(s.name)}<span class="sr">, ${SR[s.state]}</span></p>${say.filter(Boolean).map(x => `<p class="pa-say">${x}</p>`).join('')}</li>`;
  };
  return `<ol class="pa-full" aria-label="Where it is in the session">${stops.map(item).join('')}</ol>`;
}
