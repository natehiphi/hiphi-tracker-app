// Next Up: the words and presses of "I am away until" (R-440, away.js). Off (can.away), every function here answers with nothing.
import * as M from './m.js';
import * as AW from './away.js';
import { APP } from './app.js';
import { KIT as K } from './kit.js';
import { S } from '../staff6/data.js';
import { store, saveStore } from './keep.js';
import { build, approvers, reads } from './build.js';
import * as time from './time.js';

const esc = s => K.esc(s), does = (...a) => K.does(...a), name = id => M.nameOfId(id), WD = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' };
const on = () => M.can.away && !!S.me;
/** the day somebody is back: "Thursday", and past this week "Thursday 12 March" */
const dayName = until => { const t = time.dayT(until), [wd, ...d] = M.date(t).split(' '), far = M.dayOf(t) > 6; return far ? `${WD[wd] || wd} ${d.join(' ')}` : M.dayOf(t) === 0 ? 'today' : M.dayOf(t) === 1 ? 'tomorrow' : WD[wd] || wd; };
// whom you have it for: not somebody whose work was yours too before they left
const stood = j => on() && j?.for && !j.already.includes(S.me.id) && AW.awayOf(j.for);
/** "For Kevin, back Thursday": on every job somebody has for a teammate who is away */
export const forSay = j => { const r = stood(j); return r ? `For ${name(j.for)}, back ${dayName(r.until)}` : ''; };
/** the same in a list of many, where there is room for a name under the time and no more: the day is said when it is opened */
export const forShort = j => stood(j) ? `For ${name(j.for)}` : '';
const WHAT = k => /approve|second/.test(k) ? ['approval', 'approvals'] : /ask|vote/.test(k) ? ['ask', 'asks'] : /position|assign/.test(k) ? ['choice', 'choices'] : ['testimony', 'testimonies'];
/** "2 testimonies and 1 approval" */
const tally = jobs => { const c = new Map(); jobs.forEach(j => { const [one, many] = WHAT(j.kind); c.set(one, [(c.get(one)?.[0] || 0) + 1, many]); }); return M.list([...c].map(([one, [n, many]]) => `${n} ${n > 1 ? many : one}`)); };
/** what is still with somebody away, because nobody here can take it */
const waits = (jobs, p) => `${tally(jobs)} ${jobs.length > 1 ? 'wait' : 'waits'} for ${p === S.me.id ? 'you' : name(p)}, nobody here has ${jobs.length > 1 ? 'them' : 'it'}`;
/** who has their work now, by name: the people the jobs went to, else whoever was chosen for what comes up; and what stayed with them. yours: "your work" or "their work" */
const hasSay = (p, r, yours) => { const jobs = M.state().jobs.filter(j => !j.done && !j.soon), here = x => !AW.isAway(x), left = jobs.filter(j => j.ids.includes(p));
  const l = [...new Set(jobs.filter(j => j.for && j.fors.includes(p)).flatMap(j => j.ids))].filter(here), who = (l.length ? l : r.to && here(r.to) && !left.length ? [r.to] : []).map(x => x === S.me.id ? 'you' : name(x));
  const out = [who.length ? `${esc(M.list(who)).replace(/^you/, 'You')} ${who.length > 1 || who[0] === 'you' ? 'have' : 'has'} ${yours} work` : '', left.length ? esc(waits(left, p)) : ''].filter(Boolean);
  return out.join('. ') || `Nothing of ${yours.replace('your', 'yours').replace('their', 'theirs')} is waiting`; };
// Nobody who may approve is here. Who may approve is not widened (Nate's to decide): it is said, so that nobody writes "to Kris" and waits.
const either = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} or ${l.at(-1)}` : l[0];
/** writer: whose testimony ('' for anybody's). h: its hearing; with none, said of the deadlines while they are away */
function nobody(writer, h) {
  const d = { submitted_by: writer }, may = [...new Set([...approvers(d, h), ...reads(d, h)])]; if (!may.length || !may.every(AW.isAway)) return '';
  const who = may.map(x => x === S.me.id ? 'you' : name(x)), until = dayName(may.map(x => AW.awayOf(x).until).sort()[0]);
  const late = !h || (h.testimony_deadline && time.toT(h.testimony_deadline) > time.now()) ? S.advocates.filter(a => a.is_active !== false && a.is_reviewer && a.id !== writer && !AW.isAway(a.id)).map(a => name(a.id)) : [];
  return `${M.list(who).replace(/^you/, 'You')} ${who.length > 1 || who[0] === 'you' ? 'are' : 'is'} away until ${until}${late.length ? `. Only ${either(late)} can approve before then, in the last six hours before ${h ? 'the' : 'a'} deadline` : '; nobody can approve before then'}`;
}
/** on testimony that needs an approval nobody here can give */
export function nobodySay(j) {
  if (!on() || j.done || !/^(write|fix|approve)$/.test(j.kind)) return '';
  const t = nobody(j.kind === 'approve' ? j.d?.submitted_by : M.meId(), j.h); return t ? `<p class="nx-nobody">${esc(t)}.</p>` : '';
}
/** "Away until Thursday", for Team and a person's page */
export const awaySay = p => { const r = on() && AW.awayOf(M.idOf(p)); if (!r) return ''; return `Away until ${dayName(r.until)}. ${hasSay(M.idOf(p), r, 'their')}`; };
/** on a bill's page: a lead who is away, and testimony somebody reads in an approver's place */
export function billSay(n) {
  if (!on()) return ''; const b = M.bill(n), jobs = M.state().jobs.filter(j => !j.done && !j.soon && j.b === b && j.for);
  const who = [...new Set([...b.leadIds.filter(AW.isAway), ...jobs.flatMap(j => j.fors)])];
  return who.map(p => { const has = [...new Set(jobs.filter(j => j.fors.includes(p)).flatMap(j => j.ids))].filter(x => !AW.isAway(x)).map(x => x === S.me.id ? 'you' : name(x)), mine = p === S.me.id;
    return `<p class="nx-awaysay"><b>${mine ? 'You are' : `${esc(name(p))} is`} away until ${esc(dayName(AW.awayOf(p).until))}.</b> ${has.length ? `${esc(M.list(has)).replace(/^you/, 'You')} ${has.length > 1 || has[0] === 'you' ? 'have' : 'has'} the work on this bill` : ''}</p>`; }).join('');
}

// ---------- the form: a day, a name, what goes to whom, one press ----------
let form = null;      // { p: whose, until, to }
// the days they can be back: working days of the next three weeks
const days = () => { const l = []; for (let i = 1; l.length < 12 && i < 30; i++) { const t = time.T(M.dayOf(M.NOW()) + i, 12), y = time.ymd(t), w = time.weekday(t) % 7; if (w !== 0 && w !== 6 && !M.holidayOf(y)) l.push([y, `${WD[M.date(t).split(' ')[0]]} ${M.date(t).split(' ').slice(1).join(' ')}`]); } return l; };
const theirs = id => M.state().jobs.filter(j => !j.done && !j.soon && j.ids.includes(id));
const others = p => M.people().map(n => M.idOf(n)).filter(id => id !== p && !AW.isAway(id));
// who can be named. Somebody else saying an admin is out may only name whoever can take over the bills that admin leads alone (away.js); the admin may name anybody.
const boss = p => !!S.advocates.find(a => a.id === p)?.is_admin && p !== S.me.id, offered = p => others(p).filter(id => !boss(p) || AW.covering(id));
/** the name already chosen: whoever also leads the most of the bills with work open. Nobody: nobody */
const obvious = p => { const bills = [...new Set(theirs(p).map(j => j.b))], n = id => bills.filter(b => b.leadIds.includes(id)).length; const l = offered(p).map(id => [n(id), id]).sort((a, b) => b[0] - a[0]); return l[0]?.[0] && l[0][0] !== l[1]?.[0] ? l[0][1] : ''; };
/** what would go to whom, by name: the page works the team's jobs out as if it were so, and then as they are */
export function preview(p, until, to) {
  const before = theirs(p), had = store.away?.[p]; (store.away ||= {})[p] = { until, to, by: S.me.id, did: {} };
  let after; try { after = build().jobs; } finally { if (had) store.away[p] = had; else delete store.away[p]; }
  const counts = new Map(), leads = new Map(), stays = [];
  // Never somebody who is away themselves. What is left with nobody here is said too.
  before.forEach(j => { const a = after.find(x => x.id === j.id && x.kind === j.kind && !x.done), l = a ? a.ids.filter(x => x !== p && !AW.isAway(x)) : []; if (!l.length) { if (a?.ids.length) stays.push(j); return; } const who = M.list(l.map(x => x === S.me.id ? 'you' : name(x)));
    if (!/approve|second/.test(j.kind) && l.every(x => j.b.leadIds.includes(x)) && !(l.length === 1 && l[0] === to)) { if (!leads.has(who)) leads.set(who, new Set()); leads.get(who).add(j.bill); }
    else { const c = counts.get(who) || counts.set(who, new Map()).get(who), [one, many] = WHAT(j.kind); c.set(one, [(c.get(one)?.[0] || 0) + 1, many]); } });
  const out = [...counts].map(([who, c]) => { const l = [...c].map(([one, [n, many]]) => `${n} ${n > 1 ? many : one}`), total = [...c.values()].reduce((s, x) => s + x[0], 0); return `${M.list(l)} ${total > 1 ? 'go' : 'goes'} to ${who}.`; });
  leads.forEach((bills, who) => { const l = [...bills], two = who.includes(' and '); out.push(`${M.list(l)} ${l.length > 1 ? 'go' : 'goes'} to ${who}, who also ${two || who === 'you' ? 'lead' : 'leads'} ${l.length > 1 ? 'them' : 'it'}.`); });
  if (stays.length) out.push(`${waits(stays, p)}.`);
  return out;
}
/** who gets what comes up: the one chosen, or what happens when nobody is; and where approvals go when the one chosen cannot give them */
function meanwhile(p, to) {
  const say = id => id === S.me.id ? 'you' : esc(name(id)), who = id => S.advocates.find(a => a.id === id) || {}, signs = a => !!a.is_admin || !!a.can_approve, last = AW.lastResort(p), signer = AW.lastResort(p, true), P = who(p), T = who(to);
  const out = [`What comes up meanwhile goes ${to ? `to ${say(to)} too` : `to somebody already on the bill${last ? `, or to ${say(last)} if there is no one` : ''}`}.`];
  const Say = id => say(id).replace(/^you/, 'You'), goes = signer ? `go to ${say(signer)}` : `wait for ${p === S.me.id ? 'you' : say(p)}`;
  if (signs(P) && !(to && signs(T))) out.push(!to ? `Approvals ${goes}.` : T.is_reviewer ? `${Say(to)} can approve only when a deadline is close, so until then approvals ${goes}.` : `${Say(to)} cannot approve testimony, so approvals ${goes}.`);
  else if (P.is_reviewer && !signs(P) && to && !T.is_reviewer) out.push(`${Say(to)} cannot give a second look, so those stay with whoever else can.`);
  if (boss(p)) out.push(`Only somebody who approves can take over the bills ${say(p)} leads alone.`);
  return out.join(' ');
}
/** under your own name (me.js), and on a teammate's page under Team (places.js) */
export function section(p) {
  if (!on() || !p) return ''; const me = p === S.me.id, who = name(p), r = AW.awayOf(p);
  const P = S.advocates.find(a => a.id === p), out = r && (P?.is_admin || P?.can_approve) ? nobody('', null) : '';
  if (r) return `<div class="nx-awaybox"><p><b>${me ? 'You are' : `${esc(who)} is`} away until ${esc(dayName(r.until))}.</b> ${hasSay(p, r, me ? 'your' : 'their')}.${out ? ` ${esc(out)}.` : ''}${r.by && r.by !== p ? ` Set by ${r.by === S.me.id ? 'you' : esc(name(r.by))}.` : ''}</p><button type="button" class="btn small second" ${does('away-back', p)}>${me ? 'I am back' : `${esc(who)} is back`}</button></div>`;
  if (form?.p !== p) return `<button type="button" class="btn small second nx-awayopen" ${does('away-open', p)}>${me ? 'I am away until…' : `${esc(who)} is out`}</button>`;
  const pre = preview(p, form.until, form.to), opts = (l, v) => l.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
  return `<form class="nx-awaybox" onsubmit="return false" aria-label="${me ? 'I am away' : `${esc(who)} is out`}"><label>${me ? 'I am away until' : `${esc(who)} is out until`}<select data-away="until" id="away-until">${opts(days(), form.until)}</select></label><label>Who takes ${me ? 'your' : 'their'} work?<select data-away="to" id="away-to">${opts([['', 'Nobody in particular'], ...offered(p).map(id => [id, id === S.me.id ? 'You' : name(id)])], form.to)}</select></label>
    <div class="nx-awaypre" role="status">${pre.length ? pre.map(x => `<p>${esc(x)}</p>`).join('') : `<p>Nothing is waiting for ${me ? 'you' : esc(who)} now.</p>`}<p class="soft-say">${meanwhile(p, form.to)} ${me ? 'You keep' : `${esc(who)} keeps`} leading ${me ? 'your' : 'their'} bills.</p></div>
    <button type="button" class="btn main" ${does('away-set', p)}>${me ? 'I am away' : `${esc(who)} is out`}${K.line('tick')}</button><button type="button" class="nx-awaycancel" ${does('away-cancel')}>Cancel</button></form>`;
}
const redraw = id => { APP.redraw(); requestAnimationFrame(() => id && document.getElementById(id)?.focus({ preventScroll: true })); };
document.addEventListener('change', ev => { const k = ev.target?.dataset?.away; if (!k || !form) return; form[k] = ev.target.value; redraw(ev.target.id); });
APP.verbs['away-open'] = p => { form = { p, until: days()[0][0], to: obvious(p) }; redraw('away-until'); };
APP.verbs['away-cancel'] = () => { form = null; redraw(); };
APP.verbs['away-set'] = p => { if (form?.p !== p) return; const { until, to } = form, me = p === S.me.id; form = null;
  return APP.change(async () => { const back = AW.set(p, until, to); return { on: `away:${p}`, say: `${me ? 'You are' : `${name(p)} is`} away until ${dayName(until)}`, back: async () => back() }; }, { stay: true }); };
APP.verbs['away-back'] = p => APP.change(async () => { const back = AW.end(p); return back && { on: `away:${p}`, say: p === S.me.id ? 'You are back' : `${name(p)} is back`, back: async () => back() }; }, { stay: true });

// ---------- on Next Up: said once to whoever got work, and to whoever is back ----------
const DID = { write: b => `sent ${b} for approval`, fix: b => `fixed ${b} and sent it for approval`, approve: b => `approved ${b}`, second: b => `gave ${b} its second look`, file: b => `filed ${b}`, late: b => `filed ${b}`, check: b => `said ${b} did not go in`, ask: b => `asked for a hearing on ${b}`, vote: b => `asked for a vote on ${b}`, change: b => `sent ${b} back to be fixed` };
export function notes() {
  if (!on()) return ''; const me = S.me.id, out = [], mine = AW.awayOf(me), back = AW.returned(me);
  if (mine) out.push(`<div class="nx-awaynote">${section(me)}</div>`);
  if (back) { const l = Object.values(back.did || {}).filter(x => x && x.by !== me).sort((a, b) => a.at - b.at); out.push(`<div class="nx-awaynote"><h2>While you were away</h2>${l.length ? `<ul>${l.map(x => `<li>${esc(name(x.by))} ${esc((DID[x.kind] || (b => `worked on ${b}`))(x.bill))}</li>`).join('')}</ul>` : '<p>Nothing was done for you.</p>'}<p>What is still open is yours again.</p><button type="button" class="btn small second" ${does('away-seen', me)}>OK</button></div>`); }
  Object.entries(AW.records()).forEach(([p, r]) => { if (p === me || !AW.active(r) || r.saw?.[me]) return; const jobs = theirs(me).filter(j => j.for && j.fors.includes(p) && !j.already.includes(me)); if (!jobs.length && r.to !== me) return;
    out.push(`<div class="nx-awaynote"><p><b>${esc(name(p))} is away until ${esc(dayName(r.until))}.</b> ${jobs.length ? `You have ${esc(tally(jobs))} of theirs now.` : `What comes up for them comes to you${['can_approve', 'is_admin'].some(k => S.advocates.find(a => a.id === p)?.[k] && !S.me[k]) ? ', except approvals' : ''}.`}</p><button type="button" class="btn small second" ${does('away-saw', p)}>OK</button></div>`); });
  return out.join('');
}
APP.verbs['away-saw'] = p => { const r = AW.records()[p]; if (!r) return; (r.saw ||= {})[S.me.id] = true; saveStore(); M.refresh('own'); };
APP.verbs['away-seen'] = p => { const r = AW.records()[p]; if (!r) return; r.seen = true; saveStore(); M.refresh('own'); };
