// The fresh design (R-451): find anything. It answers in one sentence and opens the lines it is about. It matches words, dates, people and committees, with the everyday words of Next Up 2
// (nextup2/everyday.js); it does not understand a question. When it has no answer it says so, and says which word is close.
import { M, all, mine, things, risk, step, later, hearing, when, team, billsOf, since, group, ends } from './facts.js';
import * as E from '../nextup2/everyday.js';
import * as say from './say.js';

const plain = M.plain, few = l => l.map(b => b.number), day0 = t => M.dayOf(t), DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** letters apart: one swapped, missing, doubled or wrong letter each count one */
export function apart(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
  return d[a.length][b.length];
}
let vocab = null; const words = () => vocab ??= [...new Set(all().flatMap(b => { const x = E.lineOf(b); return `${x.all} ${x.far}`.split(/[^a-z0-9-]+/); }).concat(M.people().map(plain), M.committees().flatMap(c => plain(c.name).split(/\s+/).concat(plain(M.legislator(c.chairId)?.last || '')))))].filter(w => w.length > 3 && !/^\d/.test(w));
const near = w => { if (w.length < 4 || /\d/.test(w)) return ''; let best = ''; let d = w.length > 7 ? 3 : 2; for (const v of words()) { if (v[0] !== w[0] || Math.abs(v.length - w.length) > 2) continue; const x = apart(w, v); if (x < d) { d = x; best = v; } } return best; };

/** the bills whose words say it: their name first, then their subject and what they would do. One of ours only */
function byWords(q) {
  const w = E.split(q); if (!w.length) return []; const l = all(), head = l.filter(b => E.fits(E.lineOf(b).head, w)), rest = l.filter(b => !head.includes(b) && E.finds(b, w)); return head.concat(rest);
}
/** the same, and where a word is not found, the word that is nearly the same */
function forgiving(q) {
  let l = byWords(q); if (l.length) return { l, note: '' };
  const w = E.split(q), fixed = w.map(x => all().some(b => E.finds(b, [x])) ? x : near(x) || x), wrong = w.map((x, i) => x !== fixed[i] ? [x, fixed[i]] : null).filter(Boolean); if (!wrong.length) return { l: [], note: '' };
  l = byWords(fixed.join(' ')); return { l, note: l.length ? `Nothing says “${wrong.map(x => x[0]).join(' ')}”, so this is “${wrong.map(x => x[1]).join(' ')}”.` : '', near: fixed.join(' ') };
}
/** a bill said by its number, with or without HB, or by words that fit only one */
function oneBill(s) { const m = /\b(?:(hb|sb)\s*)?0*(\d{1,4})\b/.exec(s); if (!m) return null; const l = all().filter(b => b.number.split(' ')[1] === m[2] && (!m[1] || b.number.toLowerCase().startsWith(m[1]))); return l.length ? l : null; }
const DO = { file: 'file the testimony', late: 'file the testimony', check: 'say if it went in', fix: 'fix the testimony', write: 'write the testimony', approve: 'approve the testimony', second: 'give the second approval', ask: 'ask for a hearing', vote: 'ask for a vote', position: 'choose our position', assign: 'choose who leads it', no: 'tell the team' };
/** where a bill is, who leads it, who must do what by when */
const answer = b => { const j = step(b) || later(b), who = j?.ids.map(M.nameOfId) || [], led = b.leads.length ? `${M.leadSays(b)} it` : 'Nobody leads it', late = j && (j.late || j.kind === 'late');
  return `${b.number} ${M.stillSays(b) ? 'waits for House and Senate to agree' : `is ${b.at.length ? `in ${M.place(b)}` : M.place(b).toLowerCase()}`}. ${say.up(led)}.${j ? ` ${who.length ? say.up(say.names(who)) : 'Somebody'} must ${DO[j.kind]}${late ? ',' : ''} ${say.by(j, M.when)}.` : ''}`; };
const then = b => { const h = hearing(b); return h ? `The hearing is ${M.when(h.at)}, ${M.roomSay(h)}.` : group(b) === 1 ? `It has no hearing, and without one it stops ${M.date(b.gate.t)}.` : ends(b) ? `It stops ${M.date(ends(b))} if nothing happens.` : ''; };
const person = p => { const x = team().find(y => y.p === p) || { jobs: [], today: 0, leads: 0 }, you = p === M.me(), a = x.jobs[0]; return { ns: few(billsOf(p)), who: p, h: `${you ? 'You lead' : `${p} leads`} ${x.leads ? say.many(x.leads, 'bill') : 'no bills'} and ${you ? 'have' : 'has'} ${x.jobs.length ? `${say.many(x.jobs.length, 'thing')} to do${x.today ? `, ${x.today} today` : ''}` : 'nothing to do now'}.`, p: a ? `First: ${say.verb(a).toLowerCase()} ${a.bill}, ${say.by(a, M.when)}.` : '' }; };
/** a committee's chair, with how to reach them and the bills to ask for */
function chair(ids, s) {
  const l = ids.map(M.legislator).filter(Boolean), one = l[0], at = one.chairsAll?.length ? M.stopName(one.chairsAll) : '', bills = [...new Set(l.flatMap(x => x.chairsAll?.length ? all().filter(b => b.stage === 'second' && b.at.some(c => x.chairsAll.includes(c))) : []))], ask = bills.filter(b => group(b) === 1);
  return { ns: few(ask.length ? ask : bills), leg: one, h: `${one.name} ${at ? `chairs ${at}` : `sits in the ${one.chamber}`}.`, p: `${[one.room && `Room ${one.room}`, one.phone, one.email].filter(Boolean).join(', ')}. ${ask.length ? `${say.many(ask.length, 'bill')} there still ${ask.length === 1 ? 'needs' : 'need'} a hearing.` : bills.length ? `${say.many(bills.length, 'bill')} of ours ${bills.length === 1 ? 'is' : 'are'} there, none to ask for.` : 'None of our bills are there now.'}` };
}
function legislators(s) {
  const t = s.replace(/\b(chairs?|sen|senator|rep|representative|of|the|who|is|whos|contact|for|phone|email|call|committee on)\b/g, ' ').replace(/\s+/g, ' ').trim(); if (!t || t.length < 3) return null;
  const c = M.committees().filter(x => { const n = plain(x.name), f = plain(x.full); return t === f || t === n && (/ /.test(n) || /\b(chairs?|committee)\b/.test(s)) || t === `${n} committee` || t === `${f} committee` || t === x.code.toLowerCase(); }); if (c.length) return c.map(x => x.chairId);
  const all0 = M.findLegs(null, '').filter(l => { const k = plain(l.last), w = t.split(/[\s-]+/), full = plain(l.name).split(/[\s-]+/); return t === k || full.includes(k) && w.every(x => full.includes(x)) && w.includes(k); }); return all0.length ? all0.sort((a, b) => (b.chairsAll?.length || 0) - (a.chairsAll?.length || 0)).map(l => l.id) : null;
}
const dayAsked = s => { if (/\b(today|tonight|now)\b/.test(s)) return [0, 0, 'today']; if (/\btomorrow\b/.test(s)) return [1, 1, 'tomorrow']; if (/\bthis week\b/.test(s)) return [0, 4, 'this week']; const i = DAYS.findIndex(d => new RegExp(`\\b${d}\\b`).test(s)); if (i < 0) return null; const t0 = M.now(); for (let n = 0; n < 7; n++) if (new RegExp(`^${DAYS[i].slice(0, 3)}`, 'i').test(M.date(t0 + n * 24))) return [n, n, `on ${say.up(DAYS[i])}`]; return null; };

/** find(q) -> { ns: the bills to open, h: the answer, p: how it was meant, one: go there at once on Enter, none, view } */
export function find(q) {
  const s = ` ${plain(q).replace(/[?!.,“”"]/g, ' ').replace(/\s+/g, ' ').trim()} `, t = s.trim(), is = r => r.test(s), my = is(/ (my|me|i|mine) /), nums = oneBill(s), d = dayAsked(s); if (!t) return { ns: [], h: '', p: '' };
  // a bill by its number, also inside a question
  if (nums && !d && !is(/ by /)) return nums.length === 1 ? { ns: few(nums), h: answer(nums[0]), p: then(nums[0]), one: nums[0].number } : { ns: few(nums), h: `${say.many(nums.length, 'bill')} have that number.`, p: '' };
  if (nums === null && /^(hb|sb)?\s*\d{1,4}$/.test(t) && !byWords(t).length) return none(q, `${t.toUpperCase().replace(/^(HB|SB)\s*/, '$1 ')} is not one of our bills.`);
  // people and how much they have
  if (is(/ (who has the most|who is (busy|busiest|swamped)|whos (busy|busiest)|the most to do|too much|who has what|who needs help) /)) { const a = team()[0]; const top = team().slice().sort((x, y) => y.jobs.length - x.jobs.length)[0] || a; return { ns: few(billsOf(top.p)), h: `${top.p === M.me() ? 'You have' : `${top.p} has`} the most to do: ${say.many(top.jobs.length, 'thing')}, ${top.today} today.`, p: 'By person shows everybody.', who: top.p, view: 'people' }; }
  const p = M.people().find(x => new RegExp(` ${plain(x)}s? `).test(s) && (plain(x) !== 'may' || t === 'may' || is(/ may(s| leads?| has| have)? /))); const rest = p ? s.replace(new RegExp(` ${plain(p)}s? `), ' ').replace(/\b(what|does|do|has|have|is|the|bills?|leads?|led|by|to|of|with|for|show|jobs|work|working|on)\b/g, ' ').trim() : '';
  if (p && !rest) return person(p);
  if (/^(show )?my bills$/.test(t)) return person(M.me());
  if (is(/ what (should|do|must) i (do|have)( now| next| today)? /) || is(/ my (jobs|work|tasks|list) /)) return { ...person(M.me()), ns: few(things().flatMap(j => [j.b, ...(j.more || []).map(x => x.b)])) };
  // risk, what changed, no lead
  if (is(/ (at risk|in danger|in trouble|slipping) /)) { const l = risk().filter(r => !my || mine().includes(r.b)); return { ns: l.map(r => r.b.number), h: `${say.many(l.length, 'bill')} ${l.length === 1 ? 'is' : 'are'} at risk.`, p: l[0] ? `First ${l[0].b.number}, ${say.danger(l[0]).replace(/^(You|Nobody|No lead)\b/, w => w.toLowerCase())}.` : '' }; }
  if (is(/ (changed|moved|happened|whats new|what is new|since) /)) return { ...what('since') };
  if (is(/ (no lead|without a lead|nobody leads|no one leads|unassigned) /)) { const l = all().filter(b => !b.leads.length); return { ns: few(l), h: `${say.many(l.length, 'bill')} ${l.length === 1 ? 'has' : 'have'} no lead.`, p: '' }; }
  // a day: what is due then, or which hearings
  if (d) { const [a, z, name] = d, inDay = x => day0(x) >= a && day0(x) <= z; let topic = E.split(s.replace(/\b(today|tonight|now|tomorrow|this|week|what|whats|which|is|are|due|hearings?|heard|testimony|to|do|file|filed|have|has|on|when|deadlines?|my|me|i|we|our|there|any|does|need|needs|show|bills?)\b/g, ' ').replace(new RegExp(`\\b(${DAYS.join('|')})\\b`, 'g'), ' '));
    if (!topic.length) { const pool = my ? mine() : all();
      if (is(/ (hearings?|heard) /)) { const l = pool.filter(b => { const h = hearing(b); return h && inDay(h.at); }); return { ns: few(l), h: l.length ? `${say.many(l.length, 'bill')} ${l.length === 1 ? 'has' : 'have'} a hearing ${name}.` : `None of ${my ? 'your' : 'our'} bills has a hearing ${name}.`, p: '', none: !l.length }; }
      const l = pool.filter(b => { const j = step(b); return j && j.ids.length && inDay(when(j)) && (!my || M.has(j)) && (!is(/ testimony /) || j.h && j.kind !== 'position'); }), j = l.map(step).sort((x, y) => when(x) - when(y))[0]; return { ns: few(l), h: l.length ? `${say.many(l.length, is(/ testimony /) ? 'testimony' : 'thing', is(/ testimony /) ? 'testimonies' : 'things')} ${l.length === 1 ? 'is' : 'are'} due ${name}.` : `Nothing is due ${name}.`, p: j ? `First ${j.bill}: ${say.names(j.ids.map(M.nameOfId))}, ${say.by(j, M.when)}.` : '', none: !l.length }; } }
  // a chair, a senator or a representative, a committee
  const legs = legislators(t); if (legs) return chair(legs, t);
  // the questions Next Up 2 knows: need a hearing, by a day, wait for approval, a side, a chamber
  const k = E.question(q); if (k?.q) { const l = byFacts(k.q); if (l) return l.length ? { ns: few(l), h: `${say.many(l.length, 'bill')}${k.topic ? ` on ${k.topic}` : ''} ${l.length === 1 ? M.list(k.that).replace(/^(have|need|are|wait)\b/, w => ({ have: 'has', need: 'needs', are: 'is', wait: 'waits' })[w]) : M.list(k.that)}.`.replace(/ \./, '.'), p: '' } : none(q, `No bill of ours ${k.topic ? `on ${k.topic} ` : ''}fits that.`); }
  // words, and before a word is mended, a name with one letter wrong
  const p2 = !byWords(t).length && M.people().find(x => x.length > 3 && apart(plain(x), t) === 1); if (p2) return { ...person(p2), p: `Nobody is called “${q.trim()}”, so this is ${p2}.` };
  const ask = s.replace(/\b(who|whos|what|whats|where|wheres|when|whens|which|how|is|are|was|does|do|did|has|have|leads?|led|the|a|an|our|we|about|bills?|on|for|of|hearings?|status|show|me|find|testimony|stand|stands|going|doing|dead|alive|happening|writing|writes|wrote|write|still|yet|it|its|need|needs|please|can|i|we)\b/g, ' ').replace(/\s+/g, ' ').trim(), r = forgiving(t), r2 = r.l.length || !ask || ask === t ? r : forgiving(ask), l = r2.l;
  if (l.length === 1) return { ns: few(l), h: answer(l[0]), p: [r2.note, then(l[0])].filter(Boolean).join(' '), one: l[0].number };
  if (l.length) return { ns: few(l), h: `${say.many(l.length, 'bill')} for “${(r2.note ? r2.near : r2 === r ? q.trim() : ask) || ask}”.`, p: r2.note };
  const last = M.findLegs(null, '').find(x => x.last.length > 4 && apart(plain(x.last), legName(t)) === 1); if (last) { const c = chair([last.id], t); return { ...c, p: `Nobody is called “${q.trim()}”, so this is ${last.last}. ${c.p}` }; }
  // some of the words, rather than an empty page
  const w = E.split(ask || t).filter(x => x.length > 3), some = w.map(x => ({ x, l: byWords(x) })).filter(x => x.l.length).sort((a, b) => a.l.length - b.l.length)[0]; if (some) return { ns: few(some.l), h: `No bill has all of that. ${say.many(some.l.length, 'bill')} ${some.l.length === 1 ? 'has' : 'have'} “${some.x}”.`, p: '' };
  return none(q);
}
const legName = t => t.replace(/\b(chair|sen|senator|rep|representative)\b/g, '').trim();
const none = (q, h) => ({ ns: [], none: true, h: h || `No answer for “${q.trim()}”.`, p: 'This finds words, not meaning. Try a bill’s number, a name, or one plain word.' });
function byFacts(f) {
  const known = ['who', 'risk', 'by', 'hearing', 'testimony', 'lead', 'side', 'chamber', 'subject', 'issue', 'words']; if (Object.keys(f).some(k => !known.includes(k))) return null; const sub = f.subject && M.subjects().find(c => c.key === f.subject);
  return all().filter(b => (f.who !== 'me' || mine().includes(b)) && (!f.risk || risk().some(r => r.b === b)) && (!f.by || (group(b) === 1 && f.by.split(',').includes(b.gate?.id))) && (!f.hearing || (f.hearing === 'have' ? group(b) === 0 : group(b) === 1)) && (!f.testimony || M.jobsFor(b.number).some(j => !j.soon && (f.testimony === 'approve' ? /^(approve|second)$/ : f.testimony === 'file' ? /^(file|late)$/ : /^(write|fix)$/).test(j.kind)))
    && (!f.lead || (f.lead === 'nobody' ? !b.leads.length : b.leads.some(p => (M.personOf(p)?.initials || p) === f.lead))) && (!f.side || (/oppose/.test(f.side) ? b.position < 0 : f.side === 'monitor' ? b.position === 'm' : b.position > 0)) && (!f.chamber || b.chamber === f.chamber) && (!sub || M.inSubject(b, sub.key)) && (!f.issue || b.issues.some(i => i.slug === f.issue || M.slug(i.name) === f.issue)) && (!f.words || byWords(f.words).includes(b)));
}
/** a stretch of the road, opened by its number: what its end says */
export function what(key, pool = all(), own = false) {
  const [k, v] = key.split(':'), of = own ? ' of your' : '';
  if (k === 'have') { const l = pool.filter(b => group(b) === 0); return { ns: few(l), h: `${l.length}${of} ${l.length === 1 ? 'bill has' : 'bills have'} a hearing.`, p: 'The rings are the hearings.' }; }
  if (k === 'wall') { const l = pool.filter(b => group(b) === 1 && b.gate?.id === v), one = l.length === 1; return { ns: few(l), h: `${l.length}${of} ${one ? 'bill stops' : 'bills stop'}${l[0] ? ` ${M.date(l[0].gate.t)}` : ''} without a hearing.`, p: 'The dot is the last day to ask for one.' }; }
  if (k === 'still') { const l = pool.filter(b => M.stands(b) === 'final'); return { ns: few(l), h: `${l.length}${of} ${l.length === 1 ? 'bill has' : 'bills have'} not moved since last year.`, p: l.length ? `House and Senate must agree by ${M.date(Math.min(...l.map(b => b.gate.t)))}.` : '' }; }
  if (k === 'risk') { const l = risk(); return { ns: l.map(r => r.b.number), h: `${say.many(l.length, 'bill')} ${l.length === 1 ? 'is' : 'are'} at risk.`, p: 'What closes first is first.' }; }
  if (k === 'since') { const x = since(), back = x.moved.filter(m => m.head === 'Sent back').length, o = x.moved.length - back; return { ns: [...new Set([...few(x.posted), ...x.moved.map(m => m.b.number)])], h: `${say.many(x.posted.length, 'bill')} got a hearing since ${M.date(x.t).split(' ')[0] === 'Fri' ? 'Friday' : M.date(x.t)}.`, p: [back ? `${say.many(back, 'testimony', 'testimonies')} ${back === 1 ? 'was' : 'were'} sent back` : '', o ? `${say.many(o, 'bill')} moved` : ''].filter(Boolean).join(', ') + (back + o ? '.' : '') }; }
  if (k === 'person') return person(v);
  return { ns: [], h: '', p: '', none: true };
}
export const known = () => M.subjects();
