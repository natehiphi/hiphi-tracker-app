// A bill's way through the session, as one line (R-438, Nate 25 Dec 2026: "Bills need to have a legislative pathway showing where they are within session").
// The same stops for every bill, so they are learnt once. Where a bill is comes only from what is already loaded, because the lists draw
// hundreds of them; what was decided at a stop, and when, opens from its name (facts.js, the panel "way"). Every size reads pathOf(), so they cannot disagree.
import * as F from './fetched.js';
import * as M from './m.js';
import { codesOf, carryWords } from '../staff6/model.js';
import { KIT as K } from './kit.js';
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

const SR = { skip: 'nothing recorded', done: 'done', now: 'here now', stopped: 'stopped here', ahead: 'not yet', after: 'never reached' };
/** by when the bill has to be through the stop it is at, in a few words, or why it does not move; '' when neither is known */
export function mustSay(b, s = pathOf(b).find(x => x.state === 'now')) {
  if (!s) return ''; const since = idleSince(b), on = s.by > 0 && s.by < Infinity ? M.date(s.by) : '';
  if (since) return `No movement since ${since}`; if (s.key === 'gov') return 'On the desk'; if (!on) return '';
  // With no committee named, the day is for REACHING the last one, not for being through it (Lateral; R-440).
  return s.key === 'talks' ? `Agree by ${on}` : !b.at.length && /lateral/.test(b.gate?.id || '') ? `Reach its last committee by ${on}` : `Pass by ${on}`;
}
/** the six stops for the bill's own page: a mark and a name each, and one more line only where it is now. A stop that is behind it opens what was decided there (facts.js) */
export function pathFull(n) {
  const b = soon.path && M.bill(n), all = b && pathOf(b); if (!all || !all.length) return '';
  // The history can show the talks that the row alone did not; without it nothing is claimed either way.
  const since = idleSince(b), hist = F.history(b), met = !!hist && hist.some(e => TALKS.test(e.text)), stops = all.map(s => s.state === 'skip' && met ? { ...s, state: 'done' } : s), at = s => s.state === 'now' || s.state === 'stopped';
  const say = s => s.state === 'now' ? M.stillSays(b) ? '' : mustSay(b, s) :      // not moved: the sentence over it says so
     s.state === 'stopped' ? 'Stopped here' : '', name = s => `${esc(s.name)}<span class="sr">, ${s.state === 'now' && since ? 'where it stood' : s.state === 'skip' && hist?.length ? 'not needed' : SR[s.state]}</span>`;
  const open = s => /^(done|now|stopped)$/.test(s.state) && s.chamber;
  return `<ol class="pa-full${since ? ' idle' : ''}" aria-label="Where it is in the session">${stops.map(s => `<li class="${s.state}"${at(s) ? ' aria-current="step"' : ''}><i aria-hidden="true"></i>${open(s) ? `<button type="button" class="pa-name" ${K.does('leaf', 'way', `${n}|${s.key}`)}>${name(s)}</button>` : `<p class="pa-name">${name(s)}</p>`}${say(s) ? `<p class="pa-say">${nb(esc(say(s)))}</p>` : ''}</li>`).join('')}</ol>`;
}
/** the same in one line, for a phone: a press opens every stop */
export function pathBar(n) {
  const b = soon.path && M.bill(n), l = b && pathOf(b); if (!l || !l.length) return ''; const s = l.find(x => x.state === 'now' || x.state === 'stopped'), must = s?.state === 'now' ? mustSay(b, s) : '', words = !s || s.state === 'stopped' ? pathWords(b, l) : `${s.chamber || s.name}${must ? `, ${must.charAt(0).toLowerCase()}${must.slice(1)}` : ''}`;
  return `<button type="button" class="pa-bar${idleSince(b) ? ' idle' : ''}" ${K.does('leaf', 'way', n)}><span class="pa-steps" aria-hidden="true">${l.map(x => `<i class="${x.state}"></i>`).join('')}</span><span class="pa-words">${esc(words)}</span><span class="sr">, see the whole way</span>${K.line('next', 24)}</button>`;
}
