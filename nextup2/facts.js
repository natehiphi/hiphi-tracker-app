// The line "History and facts" on a bill's page (R-451): what the Capitol's record says about it, each version with its day, who introduced it, and everything that has happened, newest first.
// A fact that is empty is left out. That a version came with changes is said; what changed is not (Nate, 25 Dec 2026): the text itself is one press away.
// Here is also the panel "way": what was decided at each stop of its way through the session.
import * as M from './m.js';
import * as F from './fetched.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as U from './ui.js';
import { STAGE_LABEL } from '../staff6/data.js';
import { road, voteSay } from './road.js';
import { mustSay, pathOf, pathWords } from './path.js';

const { esc, does, line, nb } = K, big = s => s.charAt(0).toUpperCase() + s.slice(1), cm = c => M.committee(c), who = p => p === M.me() ? 'You' : p;
const day = t => M.dayOf(t) >= -1 && M.dayOf(t) <= 1 ? M.day(t) : M.date(t);
const link = (press, words) => `<button type="button" class="billpage-link1" ${does(...press)}>${esc(words)}</button>`;

// ---------- versions ----------
// The Capitol keeps each draft as a page of its own, all named alike: SB3025_.HTM, SB3025_SD1_.HTM. So every version opens its own words.
const OLDER = true, NAME = { H: 'House draft', S: 'Senate draft', F: 'Floor draft', C: 'Conference draft' }, DRAFT = /\b([HSFC])\.?D\.?\s?(\d{1,2})\b/g;
const textOf = (b, v) => { const m = /^([A-Z]+)(\d+)$/.exec(String(b.raw.bill_number || '').toUpperCase().replace(/\s/g, '')); return m ? `https://www.capitol.hawaii.gov/sessions/session${b.year}/bills/${m[1]}${m[2]}_${v ? `${v}_` : ''}.HTM` : ''; };
/** [{ v: 'HD1', name, at }], as they came: its own chamber's, the other's, the floor's, the last talks' */
export function versions(b, hist) {
  const seen = new Map([['', { v: '', name: 'As introduced', at: null }]]), add = (k, at) => { const [, l, d] = k.match(/^(.)D(\d+)$/); if (!seen.has(k)) seen.set(k, { v: k, name: `${NAME[l]} ${d} (${k})`, at }); else if (at != null) seen.get(k).at = at; };
  (hist || []).forEach(e => { if (!e.who && /amended|draft/i.test(e.text)) for (const m of e.text.matchAll(DRAFT)) add(`${m[1]}D${+m[2]}`, e.at); if (!e.who && /^introduced|first reading/i.test(e.text)) seen.get('').at = e.at; });      // newest first, so what stays is the day it is first named
  const now = String(b.raw.current_version || '').toUpperCase().replace(/\s/g, ''); if (/^[HSFC]D\d+$/.test(now)) add(now, null);
  const order = b.own === 'Senate' ? ' SHFC' : ' HSFC', l = [...seen.values()].sort((x, y) => order.indexOf(x.v[0] || ' ') - order.indexOf(y.v[0] || ' ') || +x.v.slice(2) - +y.v.slice(2)); return l.map(x => ({ ...x, now: x.v === now, first: !x.v }));
}
function drafts(b) {
  const l = versions(b, F.history(b)); if (b.unknown) return '';
  return `<section><h3>Versions</h3><ul class="facts-ver">${l.slice().reverse().map(x => { const u = x.now || OLDER ? textOf(b, x.v) : '', say = [x.now && !x.first && 'the newest', !x.first && 'With changes', x.at != null && M.date(x.at)].filter(Boolean).map(big).join(', ');
    return `<li><b>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(x.name)}<span class="sr">, its text, opens in a new tab</span>${K.out(20)}</a>` : esc(x.name)}</b> <span>${esc(say)}</span></li>`; }).join('')}</ul></section>`;
}

// ---------- the facts ----------
/** what the bill does, in one short line: the team's own words, else the first sentence of the Capitol's */
export const whatOf = b => { const t = String(b.about || b.raw.description || '').replace(/\s+/g, ' ').trim(); if (!t || M.plain(t) === M.plain(b.name) || M.plain(t) === M.plain(b.raw.title || '')) return ''; const one = /^.{20,}?[.!?](?=\s|$)/.exec(t)?.[0] || t; return one.length > 190 ? `${one.slice(0, 180).replace(/[\s,;]+\S*$/, '')}…` : one; };
const few = (key, l, max) => l.length > max + 1 && !K.open.has(key) ? l.slice(0, max) : l, more = (key, len, max) => len > max + 1 ? ` <button type="button" class="billpage-link1" aria-expanded="${K.open.has(key)}" ${does('billpage-more', key)}>${K.open.has(key) ? 'Show fewer' : `and ${len - max} more`}</button>` : '';
const same = (a, b) => M.plain(a).replace(/[^a-z0-9]+/g, '') === M.plain(b).replace(/[^a-z0-9]+/g, '');
const official = b => { const t = String(b.raw.title || '').trim().replace(/\.$/, ''); return !t ? '' : t === t.toUpperCase() ? `Relating to ${M.titled(b.raw)}`.replace(/^Relating to (?!.)/, '') : t; };
function introduced(b) {
  const key = `from:${b.number}`, l = b.from.map(id => M.legislator(id)).filter(Boolean), names = b.introducers; if (!l.length && !names.length) return '';
  return l.length ? `${few(key, l, 5).map(x => link(['page', 'legislator', x.id], x.name)).join(', ')}${more(key, l.length, 5)}` : `${esc(few(key, names, 5).map(x => x === x.toUpperCase() ? big(x.toLowerCase()) : x).join(', '))}${more(key, names.length, 5)}`;
}
/** what stands about the bill, in words: [[name, html]] */
export function facts(n) {
  const b = M.bill(n), r = b.raw, u = F.readUrl(r), desc = String(r.description || '').trim(), sum = String(r.public_summary || '').trim(), twins = b.twins.map(t => t.bill && M.bill(t.bill) ? `${link(['page', 'bill', t.bill], t.bill)}, ${esc(M.bill(t.bill).name)}. ${esc(M.answer(t.bill).where)}` : esc(t.n)).filter(Boolean);
  const alive = x => x.stage !== 'stopped' && x.stage !== 'law', now = M.bills().filter(x => x !== b && alive(x) && !M.stillSays(x) && M.plain(x.name) === M.plain(b.name) && x.issues.some(i => b.issues.some(y => y.id === i.id)) && !b.twins.some(t => t.bill === x.number));      // the one that moves now, when this one rests (round 2)
  const hand = r.stage_override && STAGE_LABEL[r.stage_override], must = /^(second|floor|final)$/.test(b.stage) && !b.unknown && b.gate && b.gate.t < Infinity ? `${esc(mustIs(b))} by ${nb(esc(M.date(b.gate.t)))}${b.gate.name ? ` (${esc(b.gate.name)})` : ''}` : '';
  return [
    ['Stage', b.unknown ? 'The practice copy does not hold it. The real tracker shows it at once.' : `${esc(pathWords(b))}${hand ? `<br><small>Set by hand to “${esc(hand)}”. The Capitol’s record says “${esc(STAGE_LABEL[r.stage] || r.stage || 'nothing')}”.</small>` : ''}${M.admin() && APP.phone.matches ? `<br>${link(['leaf', 'billmenu-stage', n], 'Correct the stage')}` : ''}`],
    [b.at.length > 1 ? 'Committees' : 'Committee', b.stage === 'second' && b.at.map(c => { const l = cm(c).chairId && M.legislator(cm(c).chairId); return `${link(['page', 'committee', c], `${cm(c).chamber || ''} ${cm(c).name}`.trim())}, ${l ? `chaired by ${link(['page', 'legislator', l.id], l.name)}` : 'its chair is not listed yet'}`; }).join('<br>')],
    ['Deadline', must], ['What it does', sum && whatOf(b) !== sum && esc(sum)],
    [sum ? 'In the Capitol’s words' : 'What it does', desc && whatOf(b) !== desc && !same(desc, sum) && !same(desc, r.title) && `${esc(desc)}${sum ? '' : ' <small>(the Capitol’s words)</small>'}`],
    ['Official title', official(b) && !same(official(b), b.name) && esc(official(b))], ['Introduced by', introduced(b)],
    [`The same bill in the ${b.own === 'House' ? 'Senate' : 'House'}`, twins.join('<br>')],
    ['Moving this year', (!alive(b) || M.stillSays(b) || !/^(needs|set)$/.test(M.stands(b)) || b.twins.some(t => (x => x && (!alive(x) || M.stillSays(x)))(t.bill && M.bill(t.bill)))) && now.map(x => `${link(['page', 'bill', x.number], x.number)}, ${esc(x.name)}. ${esc(M.answer(x.number).where)}`).join('<br>')],
    ['Last action', r.last_action && `${esc(String(r.last_action).replace(/\s*&\s*/g, ' and '))}${r.last_action_date ? ` <small>${nb(esc(M.date(M.toT(`${String(r.last_action_date).slice(0, 10)}T12:00:00-10:00`))))}</small>` : ''}`],
    ['At the Capitol', u && `<a class="billpage-link1" href="${esc(u)}" target="_blank" rel="noopener">Read the bill<span class="sr">, opens in a new tab</span>${K.out(20)}</a>`],
  ].filter(x => x[1]);
}
// What the Capitol's word asks for, before the word itself.
const mustIs = b => b.stage === 'final' ? 'The House and the Senate must agree' : b.stage === 'floor' ? `Must pass the ${b.chamber}` : !b.at.length && /lateral/.test(b.gate?.id || '') ? 'Must reach its last committee' : b.heard ? 'Must pass this committee' : b.at.length > 1 ? 'Must pass these committees' : 'Must have a hearing and pass this committee';

// ---------- everything that has happened ----------
// The Capitol writes its committees as three letters. The first time one is named in a line it opens that committee, with its full name for whoever hears or points at it.
const coded = t => { const seen = new Set(); return esc(t).replace(/\b[A-Z]{3}\b/g, c => { const x = !seen.has(c) && CODES().has(c) && cm(c); if (!x || !x.full) return c; seen.add(c); return `<button type="button" class="billpage-link1" title="${esc(x.full)}" ${does('page', 'committee', c)}>${c}<span class="sr">, ${esc(x.full)}</span></button>`; }); };
const CODES = () => new Set(M.committees().map(c => c.code));
const without = n => M.wentWithout(n).map(x => ({ at: x.at, who: '', text: `No testimony went in for this hearing (${cm(x.code).full})` }));
function history(n, b) {
  const got = F.history(b), key = `hist:${n}`, l = got === null ? null : (got || []).concat(without(n)).sort((x, y) => y.at - x.at), all = K.open.has(key);
  if (l === null) return '<p class="u-note" role="status">Getting it</p>'; if (got === undefined) return '<p class="u-note">The history could not be read just now. It is tried again in half a minute.</p>';
  if (!l.length) return '<p class="u-note">Nothing is written down yet.</p>';
  return `<dl class="p-hist">${(all || l.length < 11 ? l : l.slice(0, 8)).map(x => `<div><dt>${esc(big(M.dayOf(x.at) >= -1 ? M.when(x.at) : M.date(x.at)))}</dt><dd>${x.who ? `${esc(who(x.who))}: ${esc(x.text)}` : coded(x.text)}</dd></div>`).join('')}</dl>${l.length < 11 ? '' : `<button type="button" class="billpage-more" aria-expanded="${all}" ${does('billpage-more', key)}>${all ? 'Show fewer' : `Show all ${l.length}`}${line('down', 24)}</button>`}`;
}
export function say(n) {
  const b = M.bill(n), done = pathOf(b).filter(s => s.state === 'done' && s.chamber).pop(), r = done && road(n).filter(x => x.state === 'done' && x.chamber === done.chamber && x.at != null).pop();
  if (b.stage === 'stopped' || b.stage === 'law' || !done) return b.raw.last_action_date ? `Last action ${day(M.toT(`${String(b.raw.last_action_date).slice(0, 10)}T12:00:00-10:00`))}` : 'What the Capitol’s record says';
  return `Passed the ${done.key[0] === 'v' ? done.chamber : `${done.chamber} committees`}${r ? ` ${M.dayOf(r.at) >= -1 ? M.day(r.at) : `on ${M.date(r.at)}`}` : ''}`;
}
export const draw = n => { const b = M.bill(n); return `<div class="billpage-part"><dl class="u-facts">${facts(n).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>${drafts(b)}<section><h3>History</h3>${history(n, b)}</section></div>`; };

// ---------- the way through the session, stop by stop ----------
const KIND = { c: ['committee', 'unassigned'], v: ['floor'] }, stopsOf = (n, k) => { const b = M.bill(n), other = b.own === 'House' ? 'Senate' : 'House', ch = k[1] === '1' ? b.own : other; return road(n).filter(s => k === 'talks' ? s.kind === 'talks' : k === 'gov' ? s.kind === 'governor' : KIND[k[0]].includes(s.kind) && s.chamber === ch || s.kind === 'end' && s.chamber === ch); };
function stop(n, b, s) {
  const votes = s.votes && voteSay(s.votes), on = s.at != null ? M.date(s.at) : '', still = M.stillSays(b); let l;
  if (s.state === 'done') l = [s.how === 'deferred' ? 'Put on hold' : `Passed${on ? ` on ${on}` : ''}${votes ? `, ${votes}` : ''}`, s.changed && 'With changes'];
  else if (s.state === 'stopped') l = ['Stopped here', s.how === 'deferred' && `Put on hold${on ? ` on ${on}` : ''}`, s.why];
  else if (s.state === 'now') { const h = s.h, a = M.answer(n); l = [still || (h ? `${K.heardDay(h)}, ${M.time(h.at)}, ${M.roomSay(h)}` : s.kind === 'floor' ? 'Waiting for the vote' : s.kind === 'talks' ? 'The two are agreeing on one version' : s.kind === 'governor' ? 'On the desk' : s.how === 'deferred' ? `Put on hold${on ? ` on ${on}` : ''}` : a.promised || (s.heard != null ? `Heard on ${M.date(s.heard)}, no vote yet` : M.lost(n) ? 'Hearing cancelled' : s.kind === 'unassigned' ? 'Not assigned yet' : 'No hearing yet')), h && F.putOff(n, h) && F.PUT_OFF, !still && mustSay(b)]; }
  else l = [s.kind === 'unassigned' ? 'Not assigned yet' : 'Still to come', s.by && `Has to be through by ${M.date(s.by)}`];
  const p = s.past?.[0], name = s.kind === 'committee' ? s.codes.map(c => link(['page', 'committee', c], cm(c).full || cm(c).name)).join(' and ') : esc(s.kind === 'floor' ? `Vote of the full ${s.chamber}` : s.kind === 'talks' ? 'Conference' : s.kind === 'governor' ? 'The Governor' : s.kind === 'end' ? 'Stopped' : `${s.chamber} committee`);
  return `<li class="${s.state}"><b>${name}</b>${l.filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}${p ? `<button type="button" class="p-quiet" ${does('leaf', 'past', K.letterKey(n, p))}>Our testimony, ${esc(p[5] || p[1])}</button>` : ''}</li>`;
}
U.panel('way', arg => {
  const [n, key] = String(arg).split('|'), b = M.bill(n); if (!b) return null; const l = pathOf(b), one = key && l.find(s => s.key === key), part = s => { const x = stopsOf(n, s.key); return x.length ? `<ul class="facts-way">${x.map(y => stop(n, b, y)).join('')}</ul>` : `<p class="u-note">${s.state === 'skip' ? 'Nothing in the record says that a conference was held.' : s.state === 'after' ? 'It never got here.' : 'Still to come.'}</p>`; };
  return { title: one ? one.name : 'Its way through the session', sub: `${b.name}, ${n}`, html: one ? `${part(one)}<button type="button" class="p-quiet" ${does('leaf', 'way', n)}>See the whole way</button>` : `${M.farSay(b) ? `<p>${esc(M.farSay(b))}.</p>` : ''}${l.map(s => `<h3>${esc(s.name)}</h3>${part(s)}`).join('')}` };
});
