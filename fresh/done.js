// The fresh design (R-451): what has been done, for Find. "What did Nate approve", "filed today", "which bills died last week" ask for something that is over; the road shows what is still to do, so these
// used to be answered with the opposite. Who wrote, approved and filed a testimony, and when, stands on the testimony itself; the day a bill stopped is the deadline it did not get past.
import { M, C, all, hearing } from './facts.js';
import { back } from './days.js';
import * as say from './say.js';

const many = say.many, name = id => id ? M.nameOfId(id) : '', DID = { filed: ['filed', 'file'], approved: ['approved', 'approve'], wrote: ['written', 'write'] };
/** everything done on the testimony of these bills this year, the newest first: [{ b, verb, who, t, ahead, id }]. t: null where the data has no hour. ahead: for a hearing that is still to come */
export function deeds(bills = all()) {
  const out = [], year = M.state().year;
  bills.forEach(b => {
    const now = new Set(M.filedAhead(b).map(p => p.draft.id)), seen = new Map(b.past.filter(p => +p[1] === year).map(p => [p.draft.id, p.draft])); M.jobsFor(b.number).forEach(j => { if (j.d && j.d.id && !j.soon && j.kind !== 'write' && !seen.has(j.d.id)) { seen.set(j.d.id, j.d); now.add(j.d.id); } });
    seen.forEach((d, id) => { const put = (verb, by, at) => by && out.push({ b, verb, who: name(by), t: at ? M.toT(at) : null, ahead: now.has(id), id }); put('wrote', d.submitted_by, d.submitted_at); put('approved', d.approved_by, d.approved_at); put('approved', d.second_approved_by, d.second_approved_at); if (d.status === 'filed') put('filed', d.filed_by, d.filed_at); });
  });
  return out.sort((x, y) => (y.t ?? -1e9) - (x.t ?? -1e9));
}
/** which of the three somebody asks about: as done, not as still to do. asks: it is about who did it or when, not about what stands now ("filed" alone is the list of what is in) */
export function verbOf(s) {
  if (/\b(?:not|no|never|nobody|nothing|without|isnt|arent|hasnt|havent|unfiled|to (?:be )?(?:file|approve|write|filed|approved|written))\b/.test(s)) return '';
  const did = /\bdid\b|\b(?:has|have) (?!been\b|to\b|testimony\b|its\b|their\b|a\b)\w+\b/.test(s), m = /\b(filed|approved|wrote|written)\b/.exec(s) || did && /\b(file|approve|write)\b/.exec(s); return !m ? '' : m[1][0] === 'f' ? 'filed' : m[1][0] === 'a' ? 'approved' : 'wrote';
}
export const WORDS = /\b(?:filed?|approved?|wrote|written|write|did|get|got|by|testimon(?:y|ies)|ones?)\b/g;
const day = t => t == null ? '' : M.dayOf(t) === 0 ? `today, ${M.time(t)}` : M.date(t), you = p => p === M.me() ? 'you' : p, names = l => say.up(M.list([...new Set(l)].map(you).sort((a, b) => (b === 'you') - (a === 'you'))));
/** the answer to it: { verb, who: [names], d: the days or null, only: a test of a bill, about: how that is said } */
export function answer({ verb, who = [], d = null, only = null, about = '' }) {
  const mine = x => x.verb === verb && (!who.length || who.includes(x.who)) && (!d || d.has(x.t)) && (!only || only(x.b)), l = deeds().filter(mine), one = new Map(); l.forEach(x => { if (!one.has(x.id)) one.set(x.id, []); one.get(x.id).push(x); });
  const ids = [...one.values()], n = ids.length, bills = [...new Set(l.map(x => x.b))], ahead = ids.filter(x => x[0].ahead).length, gone = new Set(deeds(M.bills().filter(b => b.year === M.state().year && !all().includes(b))).filter(mine).map(x => x.id)).size, when = d ? d.name : 'this year', [done, todo] = DID[verb];
  const line = b => { const t = ids.filter(x => x[0].b === b), x = t[0], h = x[0].ahead ? '' : ', for an earlier hearing'; return `${names(x.map(y => y.who))} ${verb === 'wrote' ? 'wrote' : done} it${x[0].t == null ? '' : `${M.dayOf(x[0].t) === 0 ? ' ' : ' on '}${day(x[0].t)}`}${h}${t.length > 1 ? `, and ${t.length - 1} before` : ''}`; };
  const near = bills.filter(b => ids.find(x => x[0].b === b)[0].ahead), rest = bills.filter(b => !near.includes(b)), subj = who.length ? names(who) : '', last = !n && deeds().filter(x => x.verb === verb && (!who.length || who.includes(x.who)) && x.t != null)[0];
  return { ns: [...near, ...rest].map(b => b.number), keep: true, heads: new Map(near.length && rest.length ? [[near[0].number, 'For a hearing ahead'], [rest[0].number, 'Earlier this year']] : []), words: new Map(bills.map(b => [b.number, line(b)])), none: !n,
    h: n ? `${subj ? `${subj} ${verb === 'wrote' ? 'wrote' : done} ${many(n, 'testimony', 'testimonies')}` : `${many(n, 'testimony', 'testimonies')} ${n === 1 ? 'was' : 'were'} ${done}`}${about} ${when}${!d && ahead && ahead < n ? `, ${ahead} of them for a hearing ahead` : ''}.` : subj ? `${subj} did not ${todo} a testimony${about} ${when}.` : `No testimony${about} was ${done} ${when}.`,
    p: [n ? `${bills.length < n ? `On ${many(bills.length, 'bill')}, each` : 'Each line'} with who did it and when.` : last ? `The last one ${last.who === M.me() && subj ? 'you' : last.who} ${verb === 'wrote' ? 'wrote' : done} was for ${last.b.number}, ${day(last.t)}.` : '', gone ? `${gone} more ${gone === 1 ? 'was' : 'were'} on bills that have stopped.` : ''].filter(Boolean).join(' '), to: [['bills/testimony?who=all&state=filed', 'All testimony that was filed']] };
}
/** who did it on one bill: on its testimony for the hearing ahead, else the last one before */
export function onBill(b, verb) {
  const l = deeds([b]).filter(x => x.verb === verb), now = l.filter(x => x.ahead), t = now.length ? now : l.filter(x => x.id === l[0]?.id), [done, todo] = DID[verb], open = M.jobsFor(b.number).find(j => /^(write|fix|approve|second|file|late)$/.test(j.kind) && !j.soon);
  const did = verb === 'wrote' ? 'wrote' : done, at = x => x.t == null ? '' : `, ${day(x.t)}`; if (now.length) return `${names(now.map(x => x.who))} ${did} the testimony for ${b.number}${at(now[0])}.${open?.kind === 'second' && verb === 'approved' ? ' It still needs a second approval.' : ''}`;
  return `${open ? `Nobody has ${done} the testimony for ${b.number} yet.` : `There is no testimony for ${b.number} to ${todo} now.`}${t.length ? ` ${names(t.map(x => x.who))} ${did} the one before${at(t[0])}.` : ''}`;
}

// ---------- bills that stopped ----------
/** only bills we do more than monitor; and the same list in Next Up 2 */
const OURS = '&side=strongly_support,support,support_amend,oppose,strongly_oppose,neutral,none';
export const stoppedAt = (ours, words = '', p = '') => `bills?who=all&stage=stopped${ours ? OURS : ''}${p ? `&lead=${M.personOf(p)?.initials || p}` : ''}${words ? `&words=${encodeURIComponent(words)}` : ''}`;
/** ours that stopped and the ones we only monitored: [ours, the others] */
export const stopped = (test = () => true) => { const l = M.bills().filter(b => b.year === M.state().year && b.stage === 'stopped' && test(b)); return [l.filter(b => b.position !== 'm'), l.filter(b => b.position === 'm')]; };
/** which bills stopped, in the whole year or in the days somebody names, of everybody's or of those one person leads. They have no line here, so a few are named and the list is in the full app */
export function died(s, w, has, p = '') {
  const d = back(s), q = w.join(' '), about = `${p ? ` that ${p === M.me() ? 'you lead' : `${p} leads`}` : ''}${q ? ` with “${q}”` : ''}`, [a0, o0] = stopped(b => (!w.length || has(b, w)) && (!p || b.leads.includes(p))), inn = b => !d || b.over != null && M.dayOf(b.over) >= d.a && M.dayOf(b.over) <= d.z, a = a0.filter(inn), o = o0.filter(inn), n = a.length, last = d && !n && a0.filter(b => b.over != null).sort((x, y) => y.over - x.over)[0];
  return { ns: [], none: true, h: `${n ? many(n, 'bill of ours', 'of our bills') : 'No bill of ours'}${about} ${n > 1 ? 'have' : 'has'} stopped ${d ? d.name : 'this year'}.`,
    p: [n && n <= 6 ? `${M.list(a.map(b => b.number))}.` : '', last ? `The last ones stopped ${M.date(last.over)}: ${a0.filter(b => b.over != null && M.dayOf(b.over) === M.dayOf(last.over)).length}.` : '', !o.length ? '' : n ? `So ${o.length === 1 ? 'has' : 'have'} ${o.length} that we only monitored.` : `${o.length} that we only monitored ${o.length === 1 ? 'has' : 'have'}.`, 'They have no line here.'].filter(Boolean).join(' '),
    to: a0.length + o0.length ? [a0.length && [stoppedAt(true, q, p), `${d ? 'All' : 'See'} ${a0.length === 1 ? 'the one' : `the ${a0.length}`} of ours${d ? ' this year' : ''}`], o0.length && [stoppedAt(false, q, p), `All ${a0.length + o0.length}, with those we monitored`]].filter(Boolean) : [] };
}
