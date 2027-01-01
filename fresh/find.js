// The fresh design (R-451): find anything. One rule: a true answer, or a plain sentence that there is none and where to look. Every word of a question is used or named as not understood; none is dropped
// without a word. It matches words, numbers, days, people and committees (with the everyday words of Next Up 2, nextup2/everyday.js); it does not understand a question. tests/fresh_find.py asks it.
import { M, C, all, mine, things, cardBills, asksLater, picksLater, risk, riskOf, step, later, hearing, when, isLate, team, billsOf, workOf, since, became, approved, filed, walls, group, ends, ordered, next } from './facts.js';
import * as E from '../nextup2/everyday.js';
import { searchPractice } from '../nextup2/fetched.js';
import * as Full from './full.js';
import * as Done from './done.js';
import { dayOf, back } from './days.js';
import * as say from './say.js';

const plain = M.plain, few = l => l.map(b => b.number), many = say.many, year = () => M.state().year;
// ---------- answers are lists, in parts with a heading ----------
/** [[heading, bills]] -> what the page opens: each bill once, in the first part that has it */
const parts = l => { const ns = [], heads = new Map(); l.forEach(([h, bs]) => { const fresh = bs.filter(b => !ns.includes(b.number)); if (fresh.length && h) heads.set(fresh[0].number, h); ns.push(...few(fresh)); }); return { ns, heads, keep: true }; };
const living = () => `Of our ${all().length} bills that still move.`;

// ---------- words of a bill ----------
/** letters apart: one swapped, missing, doubled or wrong letter each count one */
export function apart(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
  return d[a.length][b.length];
}
let vocab = null; const words = () => vocab ??= [...new Set(all().flatMap(b => { const x = E.lineOf(b); return `${x.all} ${x.far}`.split(/[^a-z0-9-]+/); }).concat(M.people().map(plain), M.committees().flatMap(c => plain(c.name).split(/[\s,]+/).concat(plain(M.legislator(c.chairId)?.last || '')))))].filter(w => w.length > 3 && !/^\d/.test(w));
const near = w => { if (w.length < 5 || /\d/.test(w)) return ''; let best = ''; let d = w.length > 9 ? 3 : 2; for (const v of words()) { if (v[0] !== w[0] || Math.abs(v.length - w.length) > 2) continue; const x = apart(w, v); if (x < d) { d = x; best = v; } } return best; };
// A word is found from its start, which is right while somebody types and wrong for a short whole word: "bus" is not "business". Where one of ours has the short word itself, or its plural, only that counts.
const single = w => /(ss|us|is)$/.test(w) ? w : w.replace(/(us|ss|sh|ch|x)es$|([^s])s$/, '$1$2'), itself = (b, w) => { const x = E.lineOf(b); return new RegExp(`(^|[^a-z0-9])${w}(s|es)?($|[^a-z0-9])`).test(`${x.all} ${x.far}`); };
const short = w => { const s = single(w); return /^[a-z]{2,3}$/.test(s) && all().some(b => itself(b, s)) ? s : ''; };
/** does this bill say all of these words: in its name, its subject, what it would do, its committee or its lead */
const has = (b, w) => { const s = w.map(short).filter(Boolean), long = w.filter(x => !short(x)); return s.every(x => itself(b, x)) && (!long.length || E.finds(b, long)); };
/** ours that say it, their name first */
const byWords = w => { const l = all().filter(b => has(b, w)), head = l.filter(b => E.fits(E.lineOf(b).head, w)); return head.concat(l.filter(b => !head.includes(b))); };
/** what was left out of an answer about a subject: bills of the team that stopped or are only monitored, and the Legislature's others */
function leftOut(w, n) {
  const q = w.join(' '), here = new Set(all()), rest = M.bills().filter(b => b.year === year() && !here.has(b) && has(b, w)), gone = rest.filter(b => b.stage === 'stopped').length, watch = rest.length - gone, out = w.some(x => short(x)) ? 0 : searchPractice(q).length;
  const s = [gone && `${gone}${n ? ' more' : ''} ${gone === 1 ? 'has' : 'have'} stopped`, watch && `${watch}${n || gone ? ' more' : ''} we only monitor`, out && `${out === 40 ? '40 or more' : out} of the Legislature’s ${out === 1 ? 'is' : 'are'} not on our list`].filter(Boolean);
  return { any: s.length > 0, p: `Looked through our ${all().length} bills that still move.${s.length ? ` ${say.up(M.list(s))}.` : ''}`, to: !s.length ? [] : [[out ? Full.anywhere(q) : Full.words(q), w.some(short) ? `Look for “${q}”` : 'See those']] };
}

// ---------- one bill, one person, one chair ----------
const DO = { file: 'file the testimony', late: 'file the testimony', check: 'say if it went in', fix: 'fix the testimony', write: 'write the testimony', approve: 'approve the testimony', second: 'give the second approval', ask: 'ask for a hearing', vote: 'ask for a vote', position: 'choose our position', assign: 'choose who leads it', no: 'tell the team' };
/** where a bill is, who leads it, who must do what by when */
const answer = b => { const j = step(b) || later(b), who = j?.ids.map(M.nameOfId) || [], led = b.leads.length ? `${M.leadSays(b)} it` : 'Nobody leads it', late = j && isLate(j);
  return `${b.number} ${M.stillSays(b) ? 'waits for House and Senate to agree' : `is ${b.at.length ? `in ${M.place(b)}` : M.place(b).toLowerCase()}`}. ${say.up(led)}.${j ? ` ${who.length ? say.up(say.names(who)) : 'Somebody'} must ${DO[j.kind]}${late ? ',' : ''} ${say.by(j, M.when)}.` : ''}`; };
const then = b => { const h = hearing(b); return h ? `The hearing is ${M.when(h.at)}, ${M.roomSay(h)}.` : group(b) === 1 ? b.ask ? `${M.askSays(b)}. Without a hearing it stops ${M.date(b.gate.t)}.` : `It has no hearing, and without one it stops ${M.date(b.gate.t)}.` : ends(b) ? `It stops ${M.date(ends(b))} if nothing happens.` : ''; };
function person(p) {
  const x = team().find(y => y.p === p) || { jobs: [], today: 0, leads: 0 }, you = p === M.me(), a = x.jobs[0], now = [...new Set(x.jobs.flatMap(cardBills))], rest = ordered(billsOf(p).filter(b => !now.includes(b))), led = b => b.leads.includes(p), n = x.jobs.length, asks = asksLater(p).length, picks = picksLater(p).length, side = rest.filter(b => !led(b));
  return { ...parts([['To do', now], [now.length || side.length ? `${you ? 'You lead' : `${p} leads`}, nothing to do now` : '', rest.filter(led)], ['Led by somebody else, or by nobody yet', side]]), who: p, h: `${you ? 'You have' : `${p} has`} ${n ? `${many(n, 'thing')} to do${now.length !== n ? `, on ${now.length} bills` : ''}${x.today ? `, ${x.today} today` : ''}` : 'nothing to do now'}, and ${you ? 'lead' : 'leads'} ${x.leads ? many(x.leads, 'bill') : 'no bills'}.`,
    p: [a ? `First: ${say.verb(a).toLowerCase()} ${a.bill}, ${say.by(a, M.when)}.` : '', asks || picks ? `Later: ${M.list([asks && `${many(asks, 'hearing')} to ask for`, picks && `${many(picks, 'lead')} to choose`].filter(Boolean))}.` : ''].filter(Boolean).join(' '), to: [[Full.teammate(p), `${you ? 'Your page' : `${p}’s page, to write to them`}`]] };
}
/** several people at once: what each of them has to do, and the bills of all of them */
function people(W) {
  const now = [...new Set(W.flatMap(p => things(p).flatMap(cardBills)))], rest = ordered([...new Set(W.flatMap(billsOf))].filter(b => !now.includes(b))), n = p => things(p).length;
  return { ...parts([[rest.length ? 'To do' : '', ordered(now)], [now.length ? 'Nothing to do now' : '', rest]]), who: W[0], h: say.up(`${M.list(W.map(p => `${p === M.me() ? 'you have' : `${p} has`} ${n(p) ? `${many(n(p), 'thing')} to do` : 'nothing to do now'}`))}.`), p: 'Each line says who has the next step.', go: W.map(p => [`person:${p}`, p === M.me() ? 'Only yours' : `Only ${p}’s`]) };
}
/** a committee's chair, with how to reach them and the bills to ask for. Two committees of one name, or two people of one name, stand beside each other, each with their own bills */
function chair(ids) {
  const l = [...new Set(ids)].map(M.legislator).filter(Boolean), one = l.length === 1, last = x => l.filter(y => y.last === x.last).length > 1 ? x.name.replace(/^\S+ /, '') : x.last, X = l.map(x => { const bills = x.chairsAll?.length ? all().filter(b => b.stage === 'second' && b.at.some(c => x.chairsAll.includes(c))) : []; return { x, at: x.chairsAll?.length ? M.stopName(x.chairsAll) : '', bills, ask: bills.filter(b => group(b) === 1) }; });
  const there = ({ bills, ask }) => `${many(bills.length, 'bill')} of ours ${bills.length === 1 ? 'is' : 'are'} there, ${ask.length ? `${ask.length} still ${ask.length === 1 ? 'needs' : 'need'} a hearing` : 'none needs a hearing'}.`, { bills, ask } = X[0], rest = bills.filter(b => !ask.includes(b));
  return { ...parts(one ? [[ask.length && rest.length ? 'Need a hearing' : '', ordered(ask)], [ask.length && rest.length ? 'The others there' : '', ordered(rest)]] : X.map(y => [y.at, ordered(y.bills)])), legs: X.map(y => [y.x, one ? '' : y.bills.length ? there(y) : 'None of our bills are there now.']), h: `${X.map(({ x, at }) => `${x.name} ${at ? `chairs ${at}` : `sits in the ${x.chamber}`}`).join(', and ')}.`,
    p: !one ? '' : bills.length ? there(X[0]) : 'None of our bills are there now.', to: l.map(x => [Full.legislator(x.id), `Where ${last(x)} stands`]) };
}
const CHAIR = /^(committees?|comm|cmte|chairs?|chairman|chairwoman)$/, SIDE = /^(senate|house)$/, JOIN = /^(the|on|of|and|for)$/, REACH = /^(phone|telephone|numbers?|emails?|contact|call|office|address|reach|who|is|the|of|for|whats)$/;
/** a committee as people say it: its whole name, its letters, or some words of its name beside "committee", "chair", "House" or "Senate". "health committee" is two of them, one in the House and one in the Senate, and where a
 *  chamber has one of exactly this name no other of that chamber is meant. { l: the committees, side, rest: the question without them } */
function committee(s) {
  const T = s.trim().split(/\s+/), L = M.committees().map(c => ({ c, n: plain(c.name).split(/[\s,]+/).filter(w => !JOIN.test(w)), side: plain(c.chamber), code: c.code.toLowerCase() })); let best = null;
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j <= T.length; j++) {
    const run = T.slice(i, j), side = run.find(x => SIDE.test(x)), said = run.some(x => CHAIR.test(x)), w = run.filter(x => !CHAIR.test(x) && !SIDE.test(x) && !JOIN.test(x)); if (!w.length || JOIN.test(run[0]) || JOIN.test(run.at(-1)) || best && (w.length < best.w || w.length === best.w && run.length <= best.n)) continue;
    const exact = x => x.n.length === w.length, hit = L.filter(x => (!side || x.side === side) && (w.length === 1 && w[0] === x.code && (T.length === 1 || !short(w[0])) || w.every(y => x.n.includes(y)) && (said || !!side || exact(x) && w.length > 1))), l = hit.filter(x => exact(x) || !hit.some(y => y.side === x.side && exact(y)));
    if (l.length) best = { w: w.length, n: run.length, l: l.map(x => x.c), rest: ` ${[...T.slice(0, i), ...T.slice(j)].join(' ')} ` };
  }
  return best;
}
function legislators(s) {
  const c = committee(s); if (c && !left(c.rest).filter(w => !REACH.test(w)).length) return c.l.map(x => x.chairId);
  const t = s.trim().split(/\s+/).filter(w => !CHAIR.test(w) && !REACH.test(w) && !/^(sen|senator|rep|representative|does|do|stands?|where|how|can|i|to|a|talk|write|get|hold|info)$/.test(w)).join(' '); if (t.length < 3) return null;
  const l = M.findLegs(null, '').filter(x => { const k = plain(x.last), w = t.split(/[\s-]+/), full = plain(x.name).split(/[\s-]+/); return t === k || full.includes(k) && w.every(y => full.includes(y)) && w.includes(k); }); return l.length ? l.sort((a, b) => (b.chairsAll?.length || 0) - (a.chairsAll?.length || 0)).map(x => x.id) : null;
}
/** who decides on one bill, and how to reach them */
const chairsOn = b => { const l = M.chairsOf(b).map(M.legislator).filter(Boolean); return !l.length ? null : { ns: [b.number], legs: l.map(x => [x, '']), h: `${M.list(l.map(x => `${x.name} chairs ${M.stopName(b.at.filter(c => (x.chairsAll || []).includes(c))) || 'the committee'}`))}, where ${b.number} is.`, p: '', to: [[Full.ON.decides(b), `Who votes next on ${b.number}`]] }; };

const does = (n, w) => `${n} ${n === 1 ? 'bill' : 'bills'} ${n === 1 ? w[0] : w[1]}`, HAVE = ['has a hearing', 'have a hearing'];
/** everything of a day: its hearings, what is due, and the bills that need a hearing by then */
function day(d, pool, who, only) {
  const inn = d.has, paper = only === 'testimony', heard = paper || only === 'due' ? [] : pool.filter(b => M.hearingsOf(b.number).some(h => inn(h.at))).sort((a, b) => hearing(a).at - hearing(b).at), stepOf = b => who ? M.jobsFor(b.number).find(j => M.has(j, who) && inn(when(j))) : step(b) || later(b);
  const due = only === 'hearing' ? [] : (who ? all() : pool).filter(b => { const j = stepOf(b); return j && inn(when(j)) && (!paper || openWork(b)) && (!who || M.has(j, who)); }).sort((a, b) => when(stepOf(a)) - when(stepOf(b))), wall = only || who ? [] : pool.filter(b => group(b) === 1 && inn(b.gate?.t)), up = say.up(d.name), you = who === M.me(), whom = who ? ` for ${you ? 'you' : who}` : '';
  const say1 = [heard.length && (who ? `${you ? `${heard.length} of your bills` : `${many(heard.length, 'bill')} that ${who} leads or works on`} ${heard.length === 1 ? HAVE[0] : HAVE[1]}` : does(heard.length, HAVE)), due.length && `${heard.length ? due.length : does(due.length, ['', '']).trim()} ${due.length === 1 ? 'has' : 'have'} ${paper ? 'testimony' : 'something'} due${whom}`, wall.length && `${heard.length || due.length ? wall.length : does(wall.length, ['', '']).trim()} ${wall.length === 1 ? 'needs' : 'need'} a hearing by then or ${wall.length === 1 ? 'stops' : 'stop'}`].filter(Boolean);
  const lead = new Map(heard.map(b => { const h = M.hearingsOf(b.number).find(x => inn(x.at)); return [b.number, `${d.a === d.z ? M.time(h.at) : M.when(h.at)}, ${M.roomSay(h)}`]; })), one = [heard, due, wall].filter(l => l.length).length < 2;
  const none = only === 'hearing' ? `no bill of ${you ? 'yours' : who ? `${who}’s` : 'ours'} has a hearing` : paper ? `no testimony is due${whom}` : only === 'due' ? `nothing is due${whom}` : 'no hearing of ours, and nothing is due';
  return { ...parts([[one ? '' : 'Hearings', heard], [one ? '' : d.a === d.z ? 'Due that day' : 'Due', due], [one ? '' : 'Need a hearing by then', ordered(wall)]]), lead, h: `${up}: ${say1.length ? M.list(say1) : none}.`, p: living(), to: who && !say1.length ? [[Full.teammate(who), `${you ? 'Your' : `${who}’s`} page`]] : paper || only === 'due' ? [] : [d.z > 6 ? ['ahead?who=all', 'All hearings ahead, with who goes'] : ['week?who=all', 'The week, with who goes']] };
}

// ---------- what bills have in common: how it is asked, and how it is said ----------
const TEST = re => b => { const j = step(b); return !!j && re.test(j.kind); }, WAIT = { approve: /^(approve|second)$/, second: /^second$/, write: /^write$/, fix: /^fix$/, file: /^(file|late)$/ };
// [what is typed, its name, the bills, said of one, said of several]; rel: said before the verb ("that we support")
const FACTS = [
  [/\b(?:hearings? )?(?:(?:was|were|is|are|been|got|has|have) )*promised(?: (?:us|me|it))?(?: (?:(?:a|the) )?hearings?)?\b/, 'promised', b => !!b.promised && !hearing(b), 'was promised a hearing', 'were promised a hearing'],
  [/\b(?:nobody|no ?one) (?:has )?(?:asked|is asking)\b|\bnot (?:yet )?asked\b|\b(?:still )?to ask(?: for)?(?: (?:a )?hearings?)?\b|\b(?:whom? )?(?:(?:do|should|must) (?:i|we) )?ask(?: for (?:a )?hearings?)?\b|\b(?:chairs? )?(?:(?:to|should i|do i|must i|should we|do we) )?(?:call|contact|phone|email)(?: (?:the |a )?chairs?)?\b/, 'ask', b => group(b) === 1 && !b.ask, 'needs a hearing nobody has asked for', 'need a hearing nobody has asked for'],
  [/\b(?:we |already )?asked(?: for)?(?: (?:a )?hearings?)?\b/, 'asked', b => group(b) === 1 && !!b.ask, 'has a hearing asked for', 'have a hearing asked for'],
  [/\b(?:still )?(?:needs?|needing|without|no|(?:has|have) (?:no|not got)|lacks?|missing|awaiting|waiting for) (?:(?:a|an|any|its|their) )?hearings?\b|\b(?:not|never) (?:yet )?(?:been )?heard\b/, 'need', b => group(b) === 1, 'needs a hearing', 'need a hearing'],
  [/\b(?:at risk|in danger|(?:in )?trouble|slipping|risk|danger|urgent(?! care)|most urgent)\b/, 'risk', b => risk().some(r => r.b === b), 'is at risk', 'are at risk'],
  [/\b(?:testimony )?(?:is |are )?(?:late|overdue|behind|past due)(?: testimony)?\b/, 'late', b => { const j = step(b); return !!j && isLate(j); }, 'has late testimony', 'have late testimony'],
  [/\b(?:nobody|no ?one) (?:leads|is leading)\b|\b(?:no|without a?|needs? a?) ?lead\b|\bunassigned\b|\bwho leads nothing\b/, 'nolead', b => !b.leads.length, 'has no lead', 'have no lead'],
  [/\b(?:no|without a?|needs? a?) ?position\b/, 'nopos', b => b.position == null, 'has no position yet', 'have no position yet'],
  [/\b(?:that |which )?(?:we |do we )?strongly (?:support|supports|supported|supporting)\b/, 'for2', b => +b.position === 2, 'that we strongly support', '', true], [/\b(?:that |which )?(?:we |do we )?strongly (?:oppose|opposes|opposed|opposing|against)\b/, 'against2', b => +b.position === -2, 'that we strongly oppose', '', true],
  [/\b(?:that |which )?(?:we |do we )?(?:support|supports|supported|supporting)\b/, 'for', b => b.position > 0, 'that we support', '', true], [/\b(?:that |which )?(?:we |do we )?(?:oppose|opposes|opposed|opposing|against)\b/, 'against', b => b.position < 0, 'that we oppose', '', true],
  [/\b(?:testimony )?(?:for )?(?:a )?second approvals?\b/, 'second', TEST(WAIT.second), 'waits for a second approval', 'wait for a second approval'],
  [/\b(?:testimony )?(?:to approve|(?:(?:needs?|waits? for|waiting for|wait for) )?(?:(?:an|my|your|our|a|the) )?(?:approvals?|signatures?|sign off)|approves?)\b/, 'approve', TEST(WAIT.approve), 'waits for approval', 'wait for approval'],
  [/\b(?:testimony )?(?:not (?:yet )?written|to write|write|unwritten)\b(?: testimony)?/, 'write', TEST(WAIT.write), 'has testimony to write', 'have testimony to write'], [/\b(?:testimony )?(?:sent back|to fix|fix)\b(?: testimony)?/, 'fix', TEST(WAIT.fix), 'has testimony to fix', 'have testimony to fix'],
  [/\b(?:testimony )?(?:is |are )?(?:not (?:yet )?filed|unfiled|not (?:yet )?in)\b(?: testimony)?/, 'unfiled', b => !!openWork(b), 'has testimony that is not filed yet', 'have testimony that is not filed yet'],
  [/\b(?:testimony )?(?:to file|file|ready to file)\b(?: testimony)?/, 'file', TEST(WAIT.file), 'has testimony ready to file', 'have testimony ready to file'], [/\b(?:testimony )?(?:is |are |was |were )?filed\b(?: testimony)?/, 'filed', b => filed().includes(b), 'has its testimony filed', 'have their testimony filed'],
  [/\b(?:in |with |waiting for )?(?:the |a )?conference(?: committees?| talks?)?\b/, 'final', b => b.stage === 'final', 'waits for House and Senate to agree', 'wait for House and Senate to agree'],
  [/\b(?:waits? for |waiting for |with |to |on )?(?:the )?governor(?:s desk)?\b/, 'governor', b => C.governor([b]).length > 0, 'waits for the Governor', 'wait for the Governor'],
  [/\b(?:with changes|amended)\b/, 'changed', b => !!b.raw.current_version, 'was changed on its way', 'were changed on their way'],
  [/\b(?:has|have|having|with|got|gets?) (?:(?:a|an|their) )?hearings?\b|\bhearings?\b|\bheard\b/, 'have', b => group(b) === 0, ...HAVE],
  [/\btestimon(?:y|ies)\b/, 'testimony', b => !!openWork(b) || filed().includes(b), 'has testimony in the works or filed', 'have testimony in the works or filed'],
  [/\b(?:has |have )?crossed(?: over)?\b/, 'crossed', b => b.stage !== 'first', 'has crossed over to the other chamber', 'have crossed over to the other chamber'], [/\b(?:stuck |still |left )?in (?:a |its |their )?committees?\b/, 'incom', b => /^(first|second)$/.test(b.stage) && b.at.length > 0, 'is in a committee', 'are in a committee'],
  [/\b(?:has |have )?(?:passed|got through|through) (?:the )?house\b/, 'phouse', b => through(b, 'H'), 'has passed the House', 'have passed the House'], [/\b(?:has |have )?(?:passed|got through|through) (?:the )?senate\b/, 'psenate', b => through(b, 'S'), 'has passed the Senate', 'have passed the Senate'],
  [/\bhouse (?:bills?|measures?)\b|\bhbs?\b/, 'hb', b => b.number[0] === 'H', 'that began in the House', '', true], [/\bsenate (?:bills?|measures?)\b|\bsbs?\b/, 'sb', b => b.number[0] === 'S', 'that began in the Senate', '', true],
  [/\b(?:in |on )?(?:the )?house(?: side)?\b/, 'house', b => b.chamber === 'House', 'in the House', '', true], [/\b(?:in |on )?(?:the )?senate(?: side)?\b/, 'senate', b => b.chamber === 'Senate', 'in the Senate', '', true]];
/** a bill goes through the chamber it began in first, and is through the other when it waits for both to agree */
const through = (b, c) => b.number[0] === c ? b.stage !== 'first' : /^(final|governor|law)$/.test(b.stage);
const openWork = b => { const j = step(b); return j && /^(write|fix|approve|second|file|late)$/.test(j.kind) ? j : null; };
// What only holds a question together. "no", "not" and "without" are not among them: where they are left over, the question was not understood.
const FILLER = /^(what|whats|which|wich|so|into|onto|his|her|hers|he|she|again|who|whos|whose|whom|where|wheres|when|whens|how|hows|many|much|do|does|did|is|are|was|were|am|will|the|a|an|of|on|in|at|for|to|from|that|thats|this|these|those|there|here|still|have|has|had|our|ours|us|we|i|it|its|they|them|their|be|been|being|by|with|and|or|please|can|could|should|must|show|list|find|see|give|tell|get|got|me|my|mine|you|any|some|all|every|each|everything|everyones?|everybodys?|bills?|measures?|now|currently|right|yet|about|status|stands?|standing|doing|happening|next|first|then|leads?|led|leading|team|teams|moving|alive|living|due|happens?|coming|up|ahead|anything|something|needs?|s)$/;
// Words that stand in the names of a few bills by chance: they are never offered as what somebody was looking for.
const VAGUE = /^(over|under|out|off|numbers?|after|before|during|between|through|more|most|other|new|old|use|used|public|state|program|hawaii)$/;
const NOT = /^(no|not|none|never|without|except|but|nobody|nothing|non|dont|doesnt|didnt|isnt|arent|hasnt|havent|wont|cant)$/;
/** a word and its plural are one where the Legislature writes both */
const ONE = { 'e-cigarettes': 'e-cigarette' };
const left = s => E.split(s).filter(w => !FILLER.test(w)).map(w => ONE[w] || w);

// The plainest questions of all: how it goes, for the team or for whoever asks
const STAND = /^(?:(?:so )?(?:where|how) (?:do|does|are|is) (?:we|things|everything|it|it all|the team|the bills|our bills|all) (?:all )?(?:stand|standing|go|going|doing|look|looking)|hows (?:it|everything) (?:going|looking)|where are we(?: at)?|overview|summary|(?:the )?big picture|status|the state of things)(?: (?:now|today|right now|this week))?$/, MY = /^(?:where|how) (?:do|am) i (?:stand|standing|doing)(?: (?:now|today))?$/;
const TROUBLE = /^(?:(?:whats|what is|is anything|anything|any|is there any|where is(?: the)?|wheres(?: the)?) )?(?:the )?(?:in )?(?:troubles?|problems?|wrong|worrying|worries|on fire|burning|critical|emergency|emergencies|red flags?)$/;
/** the big picture in one sentence, and the bills at risk below it, each with its reason */
function stand() { const A = all(), n = g => A.filter(b => group(b) === g).length, r = what('risk'); return { ...r, h: `${r.ns.length} of our ${A.length} bills ${r.ns.length === 1 ? 'is' : 'are'} at risk.`, p: `${n(0)} have a hearing, ${n(1)} need one, and ${n(2)} need nothing from us now.${r.ns.length ? ' These are the ones at risk, and why.' : ''}`, none: false, go: [['all/hearings', 'The hearings'], ['deadlines', 'Who needs one by when'], ['people', 'Who has what']] }; }

// ---------- a question ----------
const none = (h, more = {}) => ({ ns: [], none: true, h, p: `Looked through our ${all().length} bills that still move. This finds words, not meaning.`, ...more });
/** find(q) -> { ns: the bills to open, heads: a heading above one of them, h: the answer, p: what was searched and left out, to: [[place in Next Up 2, words]], go: [[view here, words]], one: go there at once on Enter, none } */
export function find(q) {
  const typed = q.trim(), s0 = ` ${plain(q).replace(/[?!,“”"():;]/g, ' ').replace(/\s+/g, ' ').trim()} `.replace(/^ (?:show|tell|give|find) me /, ' ').replace(/ this (?:year|session) /g, ' ').replace(/\btom+or+ow/g, 'tomorrow').replace(/\b(today|tomorrow|week|(?:sun|mon|tues|wednes|thurs|fri|satur)day)s\b/g, '$1'), t = s0.trim(), is = r => r.test(s0); if (!t) return { ns: [], h: '', p: '' };
  const my = is(/ (?:my|mine|me) /), mineToo = my || is(/ i /) && !is(/ can i /);
  // a word of the Capitol, asked for as a word
  const m0 = /^(?:what (?:is|are|does|do)|whats|define|meaning of|explain) (?:a |an |the )?(.+?)(?: mean| means)?$/.exec(t) || /^(.+) (?:means?|meaning)$/.exec(t), w0 = m0 && Full.MEANS.find(([r]) => r.test(m0[1])); if (w0) return { ns: [], h: w0[1], p: '', go: w0[2] ? [w0[2]] : [], to: [['me/help', 'Help']] };
  if (STAND.test(t)) return stand(); if (MY.test(t)) return person(M.me()); if (TROUBLE.test(t)) return what('risk');
  if (/^how (?:do|can|to|does)\b/.test(t) && !/\bbills?\b.*\b(?:do|have)\b/.test(t)) { const l = legislators(s0.trim()); return l ? chair(l) : none('How things are done stands in the full app.', { p: '', to: [['me/help', 'Help']] }); }
  // a day first, or "30 March" is bill 30
  const d = dayOf(s0), s1 = d ? ` ${d.rest.replace(/\s+/g, ' ').trim()} ` : s0;
  if (d?.not) return none(`There is no ${d.not.replace(/[a-z]{3,}/g, say.up)} this year.`, { p: '' });
  const r0 = /\broom (\d+)\b/.exec(s1); if (r0) { const l = all().filter(b => M.hearingsOf(b.number).some(h => String(h.room).replace(/^0+/, '') === r0[1].replace(/^0+/, '') && (!d || M.dayOf(h.at) >= d.a && M.dayOf(h.at) <= d.z))); return { ...hearings(l), h: `${l.length ? does(l.length, HAVE) : 'No bill of ours has a hearing'} in room ${r0[1]}${d ? ` ${d.name}` : ''}.` }; }
  const bare = /^\d{1,4}(?:(?:,| and| )+ ?\d{1,4})+$/.test(t) && !d ? t.match(/\d+/g).flatMap(n => all().filter(b => b.number.split(' ')[1] === String(+n)).map(b => b.number)) : []; if (bare.length > 1) return { ns: [...new Set(bare)], keep: true, h: `${M.list([...new Set(bare)])}.`, p: living() };
  const several = [...new Set([...s1.matchAll(/\b([hs]b) ?0*(\d{1,4})\b/g)].map(m => `${m[1].toUpperCase()} ${m[2]}`))]; if (several.length > 1) { const l = several.filter(n => all().some(b => b.number === n)), no = several.filter(n => !l.includes(n)); return { ns: l, keep: true, none: !l.length, h: l.length ? `${M.list(l)}.` : `${M.list(several)} are not among our bills that still move.`, p: l.length && no.length ? `${M.list(no)} ${no.length === 1 ? 'is' : 'are'} not among our bills that still move.` : '', to: no.length ? [[Full.anywhere(no[0]), `Look for ${no[0]}`]] : [] }; }
  const num = /\b(?:([hs]b) ?)?0*(\d{1,4})\b/.exec(s1), named = num ? M.bills().filter(b => b.year === year() && b.number.split(' ')[1] === num[2] && (!num[1] || b.number.toLowerCase().startsWith(num[1]))) : [], ours = named.filter(b => all().includes(b)), b1 = ours.length === 1 ? ours[0] : null;
  const s2 = num ? s1.replace(num[0], ' ') : s1, w2 = left(s2), goes = /^(?:who|whos|is anybody|is anyone|is somebody|am i|where)\b/.test(t) || !num;
  // who decides on one bill, by name and with a phone number: not the list of all committees
  const on1 = b1 && w2.length && w2.every(w => CHAIR.test(w) || REACH.test(w)) && chairsOn(b1); if (on1) return on1;
  const news = is(/\b(?:whats|what is|anything|something) new\b/), place = !news && (goes || !w2.every(w => /^go/.test(w))) && Full.placeOf(w2, /^(?:who|whos|is)\b/.test(t)); if (place && !(d && d.past)) { const b = b1 || (named.length === 1 ? named[0] : null), p1 = /message|write/.test(s2) && M.people().find(x => s2.includes(` ${plain(x)} `)); const a = p1 ? Full.teammate(p1) : place[3](b); return { ns: b1 ? [b1.number] : [], none: !b1, h: place[2], p: '', to: [[a, b && !p1 && a !== place[3](null) ? `${place[4].split(',')[0]} of ${b.number}` : place[4]]] }; }
  // a bill by its number, also inside a question
  if (num && (num[1] || ours.length || /^\d+$/.test(t))) {
    const who = named[0]; if (b1) {
      const verb = Done.verbOf(t), known = /^(hearings?|heard?|writes|files|approves|asks|testimon\w*|late|lead|stops?|stopped|dead|going|goes|committee|deadlines?|to|must|who)$/, more = []; let w = w2.filter(x => !known.test(x));
      const say1 = (re, f) => { if (w.some(x => re.test(x))) { w = w.filter(x => !re.test(x)); more.push(f()); } }; if (verb) w = w.filter(x => !/^(filed?|approved?|wrote|written|write)$/.test(x)); else w = w.filter(x => !/^(approv\w*|file|write|unfiled|not|yet)$/.test(x));
      say1(/^(positions?|support\w*|oppos\w*|against)$/, () => b1.position == null ? 'We have no position yet.' : `Our position: ${M.POSITION[b1.position].toLowerCase()}.`); say1(/^(risk|danger|trouble|urgent)$/, () => { const r = riskOf(b1); return r ? `It is at risk. ${say.why(r)}.` : 'It is not at risk now.'; }); say1(/^(ask|asked|promised)$/, () => b1.ask ? `${group(b1) === 1 ? '' : `${M.askSays(b1)}. `}${b1.ask.by === M.me() ? 'You' : b1.ask.by} asked.` : hearing(b1) ? 'It has a hearing already.' : 'Nobody has asked for a hearing.');
      const h1 = `${answer(b1)} ${verb ? Done.onBill(b1, verb) : ''}`; w = w.filter(x => !M.people().some(y => plain(y) === x && (h1.includes(y) || y === M.me())));
      return { ns: [b1.number], one: b1.number, h: verb ? Done.onBill(b1, verb) : answer(b1), p: [...more, verb ? answer(b1) : '', then(b1), w.length ? `It cannot say more about “${w.join(' ')}”.` : ''].filter(Boolean).join(' '), to: [[Full.ON.page(b1), `All of ${b1.number}`]] }; }
    if (ours.length > 1) return { ns: few(ours), h: `${many(ours.length, 'bill')} of ours have the number ${num[2]}.`, p: '' };
    if (who) return none(`${who.number}, ${who.name}, ${who.stage === 'stopped' ? 'has stopped this year' : 'is a bill that we only monitor'}.`, { p: 'The lines are our bills that still move.', to: [[Full.ON.page(who), `Open ${who.number}`]] });
    return none(num[1] ? `${num[1].toUpperCase()} ${num[2]} is not one of our bills.` : `No bill of ours has the number ${num[2]}.`, { p: '', to: [[Full.anywhere(`${num[1] || ''}${num[2]}`), 'Look among all the Legislature’s bills']] });
  }
  // who is meant. "waiting on Kris" is what Kris has to do; the other way round ("what is Kris waiting for") is not
  const W = M.people().filter(x => new RegExp(` ${plain(x)}s? `).test(s1) && (plain(x) !== 'may' || t === 'may' || is(/ may(s| leads?| has| have)? /))), p = W[0], names = ['me', ...W.map(plain)].join('|');
  const cutNames = x => W.reduce((y, n) => y.replace(new RegExp(` ${plain(n)}s? `, 'g'), ' '), x.replace(new RegExp(` (?:is |are )?(?:waiting|waits?|stuck|sitting|pending) (?:on|for|with|at) (?=(?:${names}) )`), ' ')).replace(/\bwork(?:s|ing)? (?:on|for)\b/, ' '), s3 = cutNames(s1);
  // what was done, and by whom: never answered with what is still to do
  const verb = Done.verbOf(t), past = verb && back(s0); if (verb && (past || !d && (p || verb === 'wrote' || / (?:who|did|i|we|you|me) /.test(s0)))) { const w = left(cutNames(` ${(past ? past.rest : s0).replace(/\s+/g, ' ').trim()} `).replace(Done.WORDS, ' ').replace(/ (?:me|my|mine|i) /g, ' ')), on = w.filter(x => byWords([x]).length), no = w.filter(x => !on.includes(x)), x = Done.answer({ verb, who: W.length ? W : mineToo ? [M.me()] : [], d: past || null, only: on.length ? b => has(b, on) : null, about: on.length ? ` for “${on.join(' ')}”` : '' }); return no.length ? { ...x, p: `${unknown(no)} ${x.p}` } : x; }
  // what has been
  if (d?.past || is(/\b(?:since|changed|moved|happened|(?:whats|what is|anything|something) new|news|did (?:i|we|you) do|(?:i|we) did|have (?:i|we) done)\b/)) { const x = what('since'); return d?.past || /\b(?:did|done)\b/.test(t) || /\bsince \w/.test(t) && !/\bsince friday\b/.test(t) ? none('This page looks ahead only.', { p: `It knows what is new since ${sinceSay()}.`, go: [['since', `New since ${sinceSay()}`]], to: [['picture', 'What happened before']] }) : x; }
  if (/^(?:the |our |all |next )?(?:deadlines?|last days?)$/.test(t)) return what('deadlines');
  if (is(/\b(?:who has the most|busy|busiest|swamped|the most to do|too much|who (?:has|leads|does) what|who needs help|most work)\b/)) { const top = say.busiest(); return !top ? none('Nobody has anything to do now.') : { ...person(top.p), h: `${top.p === M.me() ? 'You have' : `${top.p} has`} the most to do: ${many(top.jobs.length, 'thing')}, ${top.today} today.`, go: [['people', 'See everybody']] }; }
  if (/^(?:when is |whens |what is |whats )?(?:the |our |my )?next hearing$/.test(t)) { const l = mineToo ? mine() : all(), b = l.filter(hearing).sort((x, y) => hearing(x).at - hearing(y).at)[0]; return !b ? none('No hearing is set.') : { ...hearings(l.filter(x => hearing(x)?.at === hearing(b).at)), h: `The next hearing is ${M.when(hearing(b).at)}, ${M.roomSay(hearing(b))}.`, go: [['hearings', 'All hearings ahead']] }; }
  const todo = is(/\bwhat (?:should|do|must|can) i (?:do|have)\b|\bto do\b|\btodos?\b|\b(?:jobs?|tasks?)\b|\bwhat(?:s| is) (?:next|first)\b|\bwork\b|^ now $/);
  // the bills that are no lines here
  if (/\b(?:passed|became law|law|signed|enacted|survived|made it|won)\b/.test(s3) && !left(s3.replace(/\b(?:passed|became|law|signed|enacted|survived|made it|won|this|year|session)\b/g, ' ')).length) { const y = C.every(year()), law = C.law(y).length, f = all().filter(b => b.stage === 'final'), g = C.governor(y).length; return { ns: few(ordered(f)), none: !f.length, h: `${law ? does(law, ['is', 'are']) : 'None of our bills is'} law yet this year.`, p: [d ? `It cannot say what passed ${d.name}.` : '', g ? `${does(g, ['waits', 'wait'])} for the Governor.` : '', f.length ? `${does(f.length, ['has', 'have'])} passed both House and Senate, which still have to agree on one version.` : ''].filter(Boolean).join(' '), to: law ? [['bills?who=all&stage=law', 'See those']] : [] }; }
  const dead = /\b(?:dead|died|stopped|killed|failed|lost)\b/; if (dead.test(s3)) return Done.died(s0, left(cutNames(` ${(back(s0)?.rest || s0).replace(/\s+/g, ' ').trim()} `).replace(dead, ' ').replace(/\b(?:this|year|session)\b/g, ' ')), has, p || (my ? M.me() : ''));
  if (/\b(?:we )?(?:only )?(?:monitor|monitored|monitoring|watch|watching)\b/.test(s3) && !left(s3.replace(/\b(?:only|monitor|monitored|monitoring|watch|watching)\b/g, ' ')).length) { const n = M.watched().filter(b => b.year === year()).length; return none(`We only monitor ${many(n, 'bill')} that still ${n === 1 ? 'moves' : 'move'}.`, { p: 'They have no line here.', to: [['bills?who=all&side=monitor', 'See them']] }); }
  if (/^(?:show )?(?:how many )?(?:all |every |our |the |list |everyones? |everybodys? )*(?:bills?|everything|all|list)(?: (?:do we have|are there|have we))?$/.test(t)) return what('list');
  if (/^(?:show )?(?:my|all my) (?:bills?|list)$/.test(t)) return what('list', mine(), true);
  // a chair, a senator or a representative, a committee by its whole name
  const legs = !d && !p && legislators(s1.trim()); if (legs) return chair(legs);
  // what is left is taken apart: each fact that is asked for, then the words
  let s = s3; const on = [], stop = /\b(?:stops?|stopping|expires?|dying|dies?)\b/; if (stop.test(s) && !left(s.replace(stop, ' ')).length) s = s.replace(stop, ' need a hearing ');
  const com = committee(s); if (com) { const at = com.l.map(c => c.code); s = com.rest; on.push(['', 'committee', b => b.stage === 'second' && b.at.some(c => at.includes(c)), `in ${M.list(com.l.map(c => c.full), 'or')}`, '', true, com.l]); }
  // a word that only repeats what was understood ("testimony Jess has to approve") is used up with it, or it would be looked for in the bills
  if (!/\bhouse (?:bill )?\w*(?:less|hold)/.test(s)) for (const f of FACTS) { if (!f[0].test(s)) continue; if (!(f[1] === 'have' && on.some(x => /^(need|ask|asked|promised)$/.test(x[1])) || f[1] === 'testimony' && on.some(x => /^(second|approve|write|fix|file|filed|unfiled|late)$/.test(x[1])))) on.push(f); s = s.replace(f[0], ' ').replace(/\s+/g, ' '); }
  s = s.replace(/\bapproved\b|\bdecided?\b|\bdecisions?\b/, () => { on.push(['', 'approved', b => approved().some(x => x.b === b), 'has approved testimony', 'have approved testimony']); return ' '; });
  const w = left(s.replace(todo ? /\b(?:to do|todos?|jobs?|tasks?|work|next|first)\b/g : /$^/, ' ').replace(/\b(?:deadlines?|due)\b/g, d ? ' ' : '$&').replace(mineToo ? / (?:i|my|me|mine) /g : /$^/, ' ')), kinds = on.map(x => x[1]), who = p || (mineToo && (my || !w.length || on.length || d) ? M.me() : '');
  // a word that turns the question round and was not understood: the rest would be the opposite of the answer
  const turn = w.filter(x => NOT.test(x)); if (turn.length) return none(`No answer for “${typed}”.`, { p: `It does not understand “${turn[0]}” here.`, go: [['list', `All ${all().length} bills by name`]] });
  // one thing alone has a fuller answer of its own
  if (!w.length) {
    if (d && W.length < 2 && (!on.length || on.length === 1 && /^(have|testimony)$/.test(kinds[0]))) return day(d, who ? (who === M.me() ? mine() : billsOf(who)) : all(), who, kinds.includes('have') ? 'hearing' : kinds.includes('testimony') ? 'testimony' : todo || who || kinds.length || /\b(?:due|deadlines?)\b/.test(s0) ? 'due' : '');
    if (!on.length && !d && W.length > 1) return people(W);
    if (!on.length && !d && (who || todo)) return person(who || M.me());
    if (on.length === 1 && !d && kinds[0] === 'committee') return chair(on[0][6].map(c => c.chairId));
    if (on.length === 1 && !d && OWN[kinds[0]] && (!p || W.length === 1 && HAND.test(kinds[0]))) return OWN[kinds[0]](who);
    if (!on.length) { const x = Full.MEANS.find(([r]) => r.test(t)); return x ? { ns: [], h: x[1], p: '', go: x[2] ? [x[2]] : [], to: [['me/help', 'Help']] } : none(`No answer for “${typed}”.`); }
  }
  // put together: every fact, the day, whose, and the words
  const ws = W.length ? W : who ? [who] : [], hand = ws.length ? kinds.find(k => WAIT[k]) : '', whose = b => !ws.length || ws.some(x => hand ? workOf(b, WAIT[hand], x) : x === M.me() && !todo ? mine().includes(b) : billsOf(x).includes(b)), gone = kinds.some(k => /^(filed|approved)$/.test(k)), ask = kinds.includes('ask') || kinds.includes('asked');
  const inDay = b => !d || (ask ? d.has(M.askDay(b.number)) : kinds.includes('need') ? d.has(b.gate?.t) : gone ? M.hearingsOf(b.number).some(h => d.has(h.at)) : group(b) === 1 && !kinds.includes('have') && d.z === M.dayOf(b.gate?.t ?? 1e9) || M.hearingsOf(b.number).some(h => d.has(h.at)) || !kinds.includes('have') && d.has((j => j && when(j))(step(b) || later(b))));
  const pool = all().filter(b => on.every(f => f[2](b)) && whose(b) && inDay(b)), called = ws.map(x => x === M.me() ? 'you' : x);
  const rel = on.filter(f => f[5]).map(f => f[3]).sort((a, b) => /^in /.test(b) - /^in /.test(a)), main = on.filter(f => !f[5]), whoSays = hand || !ws.length ? '' : who === M.me() && ws.length < 2 ? 'of yours' : `that ${M.list(called, 'or')} ${ws.includes(M.me()) ? 'lead or work' : 'leads or works'} on`;
  const dayWord = d ? ask ? `, and the last day to ask is ${d.name}` : gone ? `for a hearing ${d.name}` : kinds.includes('need') && d.a !== d.z && !d.name.startsWith('by') ? `or ${pool.length === 1 ? 'stops' : 'stop'} ${/week/.test(d.name) ? '' : 'in '}${d.name}` : kinds.includes('need') || group0(pool, d) ? `${d.name.startsWith('by') ? '' : 'by '}${d.name} or ${pool.length === 1 ? 'stops' : 'stop'}` : d.name : '';
  const line = (l, x = '') => `${l.length ? many(l.length, 'bill') : whoSays === 'of yours' ? 'No bill of yours' : 'No bill of ours'}${[x, l.length || whoSays !== 'of yours' ? whoSays : '', rel.length ? M.list(rel).replace(/,? (?:and )?that/g, ' that') : ''].filter(Boolean).map(y => ` ${y}`).join('').replace(/( that .+?) that (we \w+)/, `$1, and $2${main.length || d ? ',' : ''}`).replace(/(?<! began) in (the (?:House|Senate))$/, main.length || d || x ? ' in $1' : l.length > 1 ? ' are in $1' : ' is in $1')}${main.length || d ? ` ${M.list(main.map(f => l.length > 1 ? f[4] : f[3]).concat(d && !main.length ? [group0(pool, d) ? (l.length > 1 ? 'need a hearing' : 'needs a hearing') : l.length > 1 ? 'have a hearing or something due' : 'has a hearing or something due'] : []))}${hand ? ` with ${M.list(called, 'or')}` : ''}${dayWord ? `${dayWord[0] === ',' ? '' : ' '}${dayWord}` : ''}` : ''}.`;
  const term = !on.length && !who && !d && !byWords(w).length && Full.MEANS.find(([r]) => r.test(t) || r.test(w.join(' '))); if (term) return { ns: [], h: term[1], p: '', go: term[2] ? [term[2]] : [], to: [['me/help', 'Help']] };
  // "chairs to call this week": the bills to ask for, and whom to call for them
  if (!w.length && ask && pool.length && /\b(?:chairs?|call|contact|phone|email)\b/.test(s0)) { const c = [...new Set(pool.flatMap(b => M.chairsOf(b)))].map(M.legislator).filter(Boolean); return { ns: few(ordered(pool)), legs: c.length <= 4 ? c.map(x => [x, `${M.list(few(pool.filter(b => M.chairsOf(b).includes(x.id))))}.`]) : [], h: line(pool), p: c.length <= 4 ? '' : `They are with ${c.length} chairs. Each bill has its chair’s phone and email.` }; }
  if (!w.length) return pool.length ? { ns: few(ordered(pool)), h: line(pool), p: living() } : { ...none(line([])), p: living() };
  return about(w, pool, { line, alone: !on.length && !who && !d, typed });
}
const openKind = k => k.some(x => /^(approve|second|write|fix|file|late|testimony)$/.test(x)), HAND = /^(approve|second|write|fix|file|testimony)$/, group0 = (l, d) => d.date && l.length > 0 && l.every(b => group(b) === 1 && M.dayOf(b.gate.t) === d.z);

const seen = new Map();
/** a word that nothing here knows is named, and the rest is answered */
const unknown = l => `It does not know ${M.list(l.map(x => `“${x}”`), 'or')}, so that is left out here.`;
/** the words somebody typed, from the first that counts to the last, as they typed them */
const phrase = (typed, w) => { const T = typed.replace(/[?!,“”"]/g, ' ').split(/\s+/).filter(Boolean), on = T.map(x => w.some(y => y.split(' ').includes(plain(x)) || y === plain(x))), a = on.indexOf(true), z = on.lastIndexOf(true); return a < 0 ? w.join(' ') : T.slice(a, z + 1).join(' ').toLowerCase(); };
/** the same question without these words, to press */
const without = (typed, l) => typed.split(/\s+/).filter(x => !l.includes(plain(x.replace(/[?!,“”"]/g, '')))).join(' ');
/** words, alone or with other facts: ours that say them, a word with a letter wrong, and what was left out */
function about(w, pool, { line, alone, typed }) {
  const known = w.filter(x => byWords([x]).length), lost = w.filter(x => !known.includes(x)), inTeam = x => { if (!seen.has(x)) seen.set(x, M.bills().some(b => b.year === year() && has(b, [x])) || searchPractice(x).length > 0); return seen.get(x); }; let l = pool.filter(b => has(b, w)), note = '', use = w;
  // before a word is mended: a colleague's or a legislator's name with one letter wrong, and a word that only bills have which are no lines here
  if (alone && lost.length && !lost.some(inTeam)) {
    const t = w.join(' '), p = M.people().find(x => x.length > 3 && apart(plain(x), t) === 1); if (p) { const x = person(p); return { ...x, p: `Nobody is called “${typed}”, so this is ${p}. ${x.p}`.trim() }; }
  }
  if (lost.length && !lost.some(inTeam)) { const fixed = w.map(x => known.includes(x) ? x : near(x) || x), wrong = w.map((x, i) => x !== fixed[i] ? [x, fixed[i]] : null).filter(Boolean), l2 = wrong.length === lost.length ? pool.filter(b => has(b, fixed)) : []; if (l2.length) { l = l2; use = fixed; note = `Nothing says “${wrong.map(x => x[0]).join(' ')}”, so this is “${wrong.map(x => x[1]).join(' ')}”. `; } }
  const said = use.join(' ');
  if (l.length) { const o = leftOut(use, l.length); l = byWords(use).filter(b => l.includes(b)); return l.length === 1 && alone ? { ns: few(l), one: l[0].number, h: answer(l[0]), p: `${note}${then(l[0])} ${o.any ? o.p.replace(/^Looked[^.]+\. ?/, '') : ''}`.trim(), to: o.to } : { ns: few(l), h: line(l, `for “${said}”`), p: note + o.p, to: o.to }; }
  if (alone && lost.length) { const t = w.join(' ').replace(/\b(chair|sen|senator|rep|representative)\b/g, '').trim(), x = M.findLegs(null, '').find(y => y.last.length > 4 && apart(plain(y.last), t) === 1); if (x) { const c = chair([x.id]); return { ...c, p: `Nobody is called “${t}”, so this is ${x.last}. ${c.p}` }; } }
  const o = leftOut(w, 0), bad = lost.length ? lost : w, q2 = bad.map(x => `“${x}”`);
  // a word that no bill of ours has, beside something that was understood. Where the Legislature's other bills are about it, it is what somebody looks for, so nothing else is shown as the answer: the rest is one press away.
  // Where nobody writes about it ("signature"), it is only a word that Find does not know: the rest is answered, and the word is named
  if (!alone) {
    const rest = pool.filter(b => !known.length || has(b, known)), q3 = without(typed, lost), on = known.length ? `for “${known.join(' ')}”` : ''; if (!lost.length) return none(line([], `for “${said}”`), { p: living() });
    return lost.some(x => topic(x) && inTeam(x)) ? none(`No bill of ours says ${M.list(q2, 'or')}.`, { p: `Without ${lost.length > 1 ? 'those words' : 'that word'}: ${line(rest, on).replace(/^No/, 'no')}`, go: rest.length && q3 ? [[`find:${q3}`, `See ${rest.length === 1 ? 'it' : `those ${rest.length}`}`]] : [], to: o.any && w.length === lost.length ? o.to : [] }) : { ns: few(ordered(rest)), none: !rest.length, h: line(rest, on), p: `${unknown(lost)} ${living()}` };
  }
  // some of the words, but no bill with all of them: bills that only have "over" or "schools" would look like the answer, so each word is offered with its number, and none of its bills is shown
  const one = known.filter(x => !VAGUE.test(x)).map(x => [x, byWords([x]).length]).sort((a, b) => a[1] - b[1]).slice(0, 3), q = phrase(typed, w);
  if (w.length > 1 && known.length) return none(`No bill of ours has all of “${q}”.`, { p: [one.length ? `${M.list(one.map(([x, n], i) => `${i ? n : does(n, ['has', 'have'])} “${x}”`))}${lost.length ? `, none has ${M.list(q2, 'or')}` : ''}.` : `None has ${M.list(q2, 'or')}.`, o.any ? o.p.replace(/^Looked[^.]+\. ?/, '') : ''].filter(Boolean).join(' '), go: one.map(([x, n]) => [`find:${x}`, `${n === 1 ? 'The one' : `The ${n}`} with “${x}”`]), to: o.any ? o.to : [[Full.anywhere(said), 'Look everywhere']] });
  return none(w.length > 1 ? `No bill of ours has all of “${q}”.` : `None of our bills says “${said}”.`, { p: o.p, to: o.any ? o.to : [[Full.anywhere(said), 'Look everywhere']] });
}
/** could a bill be about it: not the words of a question, which stand in hundreds of bills by chance */
const topic = x => !VAGUE.test(x) && !/^(waiting|waits?|chairs?|call|contact|morning|afternoon|evening|office|phone|email|somebody|someone|person|people|help|important|big|biggest|long|time|soon|early|late|work|done|ready|open|closed|final|start|started|end|ended|last|left|new|plan|problem|issue|update|updates?|report|week|month|year|day|days|salary|sign|signed|signature|name|names|number)$/.test(x);

// ---------- one fact alone: a fuller answer ----------
// w: whose, a name or ''. The reader's own are theirs as on My bills
const of = w => w === M.me() ? mine() : w ? billsOf(w) : all(), withSay = w => !w ? '' : ` with ${w === M.me() ? 'you' : w}`, papers = (n, a, b) => `${n ? many(n, 'testimony', 'testimonies') : 'No testimony'} ${n > 1 ? b : a}`, handed = (k, w) => all().filter(b => workOf(b, WAIT[k], w)), EARLIER = [['bills/testimony?who=all&state=filed', 'All testimony that was filed']];
const pos = (f, v) => w => { const l = of(w).filter(f); return { ns: few(ordered(l)), none: !l.length, h: `We ${v} ${l.length ? l.length : 'none'} of ${w ? 'your' : 'our'} ${of(w).length} bills that still move.`, p: '' }; };
const OWN = { for2: pos(b => +b.position === 2, 'strongly support'), against2: pos(b => +b.position === -2, 'strongly oppose'), for: pos(b => b.position > 0, 'support'), against: pos(b => b.position < 0, 'oppose'),
  have: w => what('hearings', of(w), !!w), need: w => needs(of(w), !!w), risk: w => what('risk', of(w), !!w), nolead: () => what('nolead'),
  final() { const l = all().filter(b => b.stage === 'final'), by = [...new Set(l.filter(ends).sort((a, b) => ends(a) - ends(b)).map(b => M.date(ends(b))))].map(d => [d, l.filter(b => ends(b) && M.date(ends(b)) === d).length]); return { ns: few(ordered(l)), none: !l.length, h: `${l.length ? many(l.length, 'bill') : 'No bill of ours'} ${l.length > 1 ? 'wait' : 'waits'} for House and Senate to agree on one version.`, p: by.length ? `${M.list(by.map(([d, n]) => `${n} by ${d}`))}, or ${l.length === 1 ? 'it stops' : 'they stop'}.` : '' }; },
  late(w) { const pool = of(w), l = pool.filter(b => step(b) && isLate(step(b))), own = pool.filter(b => { const j = step(b); return j && !isLate(j) && j.behind && /^(write|fix|approve|second|file)$/.test(j.kind); }), n = l.length, m = own.length;
    return { ...parts([['Late at the Capitol', l], ['Past our own deadline, in time at the Capitol', own]]), none: !n && !m, h: `${n ? `Testimony for ${n === 1 ? l[0].number : many(n, 'bill')} is late` : 'No testimony is late'}.`, p: `${n ? `It is still taken until the hearing${n === 1 ? `, ${M.when(step(l[0]).cap)}` : ''}. ` : ''}${m ? `${M.list(few(own))} ${m === 1 ? 'is' : 'are'} past our own deadline, and still in time at the Capitol.` : ''}`.trim() }; },
  asked(w) { const l = of(w).filter(b => group(b) === 1 && b.ask), yes = l.filter(b => b.promised), no = l.filter(b => b.refused), wait = l.filter(b => !b.promised && !b.refused), n = l.length; return { ...parts([['Promised', yes], ['Waits for the chair’s answer', wait], ['The chair said no', no]]), none: !n, h: `We asked for a hearing on ${n ? many(n, 'bill') : 'no bill'} that ${n === 1 ? 'has' : 'have'} none yet.`, p: say.up(M.list([yes.length && `${yes.length} ${yes.length === 1 ? 'was' : 'were'} promised one`, wait.length && `${wait.length} ${wait.length === 1 ? 'waits' : 'wait'} for the chair’s answer`, no.length && `${no.length} ${no.length === 1 ? 'was' : 'were'} turned down`].filter(Boolean))) + (n ? '.' : '') }; },
  promised(w) { const l = of(w).filter(b => b.promised && !hearing(b)), n = l.length; return { ns: few(ordered(l)), none: !n, legs: n === 1 ? chairsOn(l[0])?.legs : [], h: n === 1 ? `${M.list(M.chairsOf(l[0]).map(M.legislator).filter(Boolean).map(x => x.name)) || 'The chair'} promised a hearing for ${l[0].number}.` : n ? `${n} bills were promised a hearing.` : 'No bill of ours that needs a hearing was promised one.', p: n ? `${n === 1 ? 'It is' : 'They are'} not on the calendar yet.` : '', go: [['find:asked', 'Where we asked']] }; },
  approve(w) { const l = handed('approve', w), one = l.filter(b => workOf(b, /^approve$/, w)), two = l.filter(b => !one.includes(b)), ok = approved().length;
    return { ...parts([[two.length && one.length ? 'First approval' : '', one], [two.length && one.length ? 'Second approval' : '', two]]), none: !l.length, h: !one.length && two.length ? `${papers(two.length, 'waits', 'wait')} for a second approval${withSay(w)}, none for a first one.` : `${papers(one.length, 'waits', 'wait')} for approval${withSay(w)}${two.length ? `, ${two.length} for a second one` : ''}.`, p: '', go: [ok && ['find:approved', `${ok} ${ok === 1 ? 'is' : 'are'} approved`], w === M.me() && ['find:what did i approve', 'What you approved']].filter(Boolean) }; },
  second(w) { const l = handed('second', w), n = l.length; return { ns: few(ordered(l)), none: !n, h: `${papers(n, 'waits', 'wait')} for a second approval${withSay(w)}.`, p: 'Our first testimony on a bill is approved by two people.' }; },
  approved(w) { const l = approved().filter(x => of(w).includes(x.b)); return { ns: l.map(x => x.b.number), words: new Map(l.map(x => [x.b.number, x.say])), h: `${many(l.length, 'testimony', 'testimonies')} for a hearing ahead ${l.length === 1 ? 'is' : 'are'} approved.`, p: 'Each line says who approved it.', none: !l.length, go: [['find:approval', 'What waits for approval']] }; },
  // somebody's testimony is what they have to do, and also what they wrote that is at somebody else now
  testimony(w) { const on = all().filter(openWork), now = w ? on.filter(b => workOf(b, PAPER, w)) : on, sent = w ? on.filter(b => !now.includes(b) && M.jobsFor(b.number).some(j => PAPER.test(j.kind) && j.by === w)) : [], f = filed().filter(b => of(w).includes(b) || Done.deeds([b]).some(x => x.ahead && x.who === w && x.verb !== 'approved')), you = w === M.me(), n = now.length, m = sent.length, name = you ? 'you' : w;
    return { ...parts([[w ? `With ${name} now` : 'In the works', ordered(now)], [`Written by ${name}, with somebody else now`, ordered(sent)], ['Filed', f]]), none: !n && !m && !f.length, h: `${papers(n, 'is', 'are')} ${w ? `with ${name}` : 'in the works'}, ${m ? `${m} that ${you ? 'you' : w} wrote ${m === 1 ? 'is' : 'are'} with somebody else, ` : ''}${m ? 'and ' : ''}${f.length || 'none'} ${f.length === 1 || !f.length ? 'is' : 'are'} filed.`, p: 'For hearings ahead.', go: w ? [[`find:what did ${you ? 'i' : w.toLowerCase()} write`, `Everything ${you ? 'you' : w} wrote this year`]] : [], to: w ? [] : EARLIER }; },
};
const PAPER = /^(write|fix|approve|second|file|late)$/;
['write', 'fix', 'file', 'filed'].forEach(k => { OWN[k] = w => { const l = k === 'filed' ? filed().filter(b => of(w).includes(b)) : handed(k, w), n = l.length; return { ns: few(ordered(l)), none: !n, h: `${papers(n, '', '').trim()} ${k === 'filed' ? `for a hearing ahead ${n > 1 ? 'are' : 'is'} filed` : `${n > 1 ? 'are' : 'is'} ${k === 'write' ? 'to be written' : k === 'fix' ? 'sent back, to be fixed' : 'approved and ready to file'}`}${w && k !== 'filed' ? ` by ${w === M.me() ? 'you' : w}` : ''}.`, p: living(), to: k === 'filed' ? EARLIER : [] }; }; });

// ---------- a stretch of the road, by its name ----------
const sinceSay = () => { const d = M.date(since().t); return d.startsWith('Fri') ? 'Friday' : d; }, yours = own => own ? ' of your' : '';
/** hearings by day, each with its hour and room in front: [bills] */
function hearings(l) { const on = l.filter(hearing).sort((a, b) => hearing(a).at - hearing(b).at || (hearing(a).id < hearing(b).id ? -1 : 1)), days = new Map(); on.forEach(b => { const k = M.dayOf(hearing(b).at); if (!days.has(k)) days.set(k, []); days.get(k).push(b); });
  return { ...parts([...days].map(([k, x]) => [`${k === 0 ? 'Today, ' : k === 1 ? 'Tomorrow, ' : ''}${M.date(hearing(x[0]).at)}`, x])), lead: new Map(on.map(b => [b.number, `${M.time(hearing(b).at)}, ${M.roomSay(hearing(b))}`])), words: new Map(on.map(b => { const j = step(b), more = M.hearingsOf(b.number)[1]; return [b.number, `${M.stopName(hearing(b).by)}.${j ? ` ${say.brief(b)}.` : filed().includes(b) ? ' Testimony filed.' : ''}${more ? ` Heard again ${M.when(more.at)}.` : ''}`]; })), p: '', to: [['week?who=all', 'Who goes']] }; }
const needs = (pool, own) => { const W = walls(pool), n = W.reduce((t, w) => t + w.list.length, 0); return { ...parts(W.map(w => [`By ${M.date(w.t)}`, ordered(w.list)])), none: !n, h: `${n ? `${n}${yours(own)} ${n === 1 ? 'bill needs' : 'bills need'}` : `No bill of ${own ? 'yours' : 'ours'} needs`} a hearing.`, p: 'Without one by its day a bill stops for the year. The dot is the last day to ask for it.' }; };
export function what(key, pool = all(), own = false) {
  const [k, v] = key.split(':'), N = l => `${l.length}${yours(own)} ${l.length === 1 ? 'bill' : 'bills'}`;
  if (k === 'hearings' || k === 'have') { const x = hearings(pool), n = x.ns.length, his = own ? 0 : mine().filter(hearing).length; return { ...x, none: !n, h: n ? `${N(x.ns)} ${n === 1 ? 'has' : 'have'} a hearing, the next ${M.when(hearing(M.bill(x.ns[0])).at)}.` : `None of ${own ? 'your' : 'our'} bills has a hearing.`, go: own ? [['all/hearings', 'Everyone’s']] : his && his < n ? [['mine/hearings', `Only your ${his}`]] : [] }; }
  // every name, in the order of what comes next
  if (k === 'list') { const l = pool.slice().sort((a, b) => next(a) - next(b) || (a.number < b.number ? -1 : 1)), of = b => { const d = M.dayOf(next(b)); return d <= 0 ? 'Today' : d === 1 ? 'Tomorrow' : d < 5 ? 'This week' : d < 12 ? 'Next week' : 'Later'; }, H = new Map(); l.forEach(b => { const h = group(b) === 2 ? 'Nothing to do now' : of(b); if (!H.has(h)) H.set(h, []); H.get(h).push(b); }); const rest = H.get('Nothing to do now'); H.delete('Nothing to do now'); if (rest) H.set('Nothing to do now', rest); const gone = Done.stopped()[0].length, watch = M.watched().filter(b => b.year === year()).length;
    return { ...parts([...H]), none: !l.length, h: own && !l.length ? 'You lead no bills.' : own ? `Your ${many(l.length, 'bill')}, what comes next first.` : `All ${many(l.length, 'bill')} that still move, what comes next first.`, p: own ? '' : [gone ? `${gone} more have stopped.` : '', watch ? `${watch} others that still move we only monitor.` : ''].filter(Boolean).join(' '), go: own ? [['all/list', `All ${all().length}`]] : mine().length ? [['mine/list', `Only your ${mine().length}`]] : [], to: own ? [] : [gone && [Done.stoppedAt(true), `The ${gone} that stopped`], watch && ['bills?who=all&side=monitor', `The ${watch} we monitor`], ['find', 'Add a bill']].filter(Boolean) }; }
  if (k === 'deadlines') { const l = walls(all()); return { ...parts(l.map(w => [`By ${M.date(w.t)}`, ordered(w.list)])), h: l.length ? `${M.list(l.map((w, i) => `${i ? w.list.length : many(w.list.length, 'bill')} ${i ? '' : w.list.length === 1 ? 'needs a hearing ' : 'need a hearing '}by ${M.date(w.t)}`))}.` : 'No bill of ours has a deadline ahead.', p: l.length ? 'Without one it stops for the year.' : '' }; }
  if (k === 'wall') { const l = pool.filter(b => group(b) === 1 && b.gate?.id === v), one = l.length === 1; return { ns: few(l), h: `${N(l)}${!own && l.every(b => b.position > 0) ? ' we support' : ''} ${one ? 'needs' : 'need'} a hearing${l[0] ? ` by ${M.date(l[0].gate.t)}` : ''}.`, p: `Without one ${one ? 'it stops' : 'they stop'} for the year. The dot is the last day to ask for it.` }; }
  // the ones that ask nothing of anybody now: each with its own last day, for they do not all have the same one
  if (k === 'rest' || k === 'still') { const l = pool.filter(b => group(b) === 2), wait = l.filter(b => M.stands(b) === 'final' && ends(b)), days = [...new Set(wait.sort((a, b) => a.gate.t - b.gate.t).map(b => M.date(b.gate.t)))].map(d => [d, wait.filter(b => M.date(b.gate.t) === d).length]), no = l.filter(b => M.stands(b) === 'quiet');
    return { ns: few(l), h: `${N(l)} ${l.length === 1 ? 'needs' : 'need'} nothing from us now.`, p: [days.length ? `House and Senate must agree on ${days.length > 1 ? M.list(days.map(([d, n]) => `${n} by ${d}`)) : `${wait.length} by ${days[0][0]}`}.` : '', no.length ? `We oppose ${no.length > 2 ? `${no.length} others` : M.list(few(no))}, so ${no.length > 1 ? 'they' : 'it'} may stop.` : ''].filter(Boolean).join(' ') }; }
  if (k === 'risk') { const l = risk().filter(r => !own || pool.includes(r.b)); return { ns: l.map(r => r.b.number), keep: true, none: !l.length, words: new Map(l.map(r => [r.b.number, say.why(r)])), h: `${many(l.length, 'bill')}${own ? ' of yours' : ''} ${l.length === 1 ? 'is' : 'are'} at risk.`, p: 'Each line says why. The one with the least time comes first.' }; }
  if (k === 'nolead') { const l = all().filter(b => !b.leads.length), n = l.length; return { ns: few(l), none: !n, h: `${many(n, 'bill')} ${n === 1 ? 'has' : 'have'} no lead.`, p: n ? 'Open one to see who chooses, or to take it.' : '' }; }
  if (k === 'since') { const x = since(), also = x.moved.length, ok = approved().filter(y => y.when >= x.t).length; return { ns: few(x.posted), words: new Map(x.posted.map(b => [b.number, hearing(b) ? `Hearing ${say.clock(hearing(b).at)}` : ''])), none: !x.posted.length, h: `${many(x.posted.length, 'bill')} got a hearing since ${sinceSay()}.`, p: also || ok ? 'Also:' : '', go: [also && ['moved', movedSays(x.moved)], ok && ['find:approved', `${many(ok, 'testimony', 'testimonies')} approved`]].filter(Boolean) }; }
  if (k === 'moved') { const x = since(), l = x.moved; return { ns: [...new Set(l.map(m => m.b.number))], words: new Map(l.map(m => [m.b.number, became(m)])), h: `Since ${sinceSay()}: ${movedSays(l) || 'nothing else moved'}.`, p: '' }; }
  if (k === 'person') return person(v);
  return { ns: [], h: '', p: '', none: true };
}
const movedSays = l => { const back = l.filter(m => m.head === 'Sent back').length, o = l.length - back; return [back ? `${many(back, 'testimony', 'testimonies')} sent back` : '', o ? `${many(o, 'bill')} moved` : ''].filter(Boolean).join(', '); };
export const known = () => M.subjects();
