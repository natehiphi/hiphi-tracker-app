// "Other possible action items" (Nate's words, R-439): the quiet list beside the to-do list. None of it has a day, nothing counts it, and nobody is shown it unasked.
// Worked out here each time it is drawn, so a line leaves by itself once the tracker knows the thing is done. A line appears only where it can be done from Next Up.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { write } from './links.js';
import { goneSay } from './awayui.js';
import { personOf } from './build.js';
import { S as db, heldFor } from '../staff6/data.js';
import * as U from './ui.js';
import { thanks, followUps, suggGone, askRests, isMuted } from './asks.js';
import './places.js';                                                                   // it sets K.place, which makes this panel a panel like the others

const { esc, does, line } = K, WEEK = 7 * 24, SHOWN = 3, POINTS = 3;
// A bill that has stopped, or that missed the last day of its committee, is nobody's to work on.
const alive = b => b.stage !== 'stopped' && b.stage !== 'law' && M.stands(b) !== 'stopped' && !(b.stage === 'second' && b.gate?.missed && !b.decided && !M.hearingsOf(b.number).length);      // also one we only monitor
const side = b => b.position != null && b.position !== 'm' && b.position !== 0;            // Neutral is not a side, and its page holds no talking points
const soonest = b => { const h = M.hearingsOf(b.number)[0]; return h ? h.at : 1e9; };
const inOrder = l => l.slice().sort((a, b) => soonest(a) - soonest(b) || a.number.localeCompare(b.number, 'en', { numeric: true }));
const since = t => M.dayOf(t) >= -1 ? M.day(t) : `on ${M.date(t)}`;
const atDay = t => M.dayOf(t) <= 1 ? M.day(t).replace(/^t/, 'T') : M.date(t);
const row = (id, bill, ...more) => ({ id, head: bill, more }), till = (r, last, asked) => r && Object.assign(r, { last, asked });      // last: the day it is for. asked: the job that “I asked them” marks as done

// ---------- the groups ----------
function chairs(led) {
  const mine = new Set(led.filter(b => b.position !== 'm').map(b => b.number));
  const onList = new Set(followUps().map(x => x.bill));                                  // no answer for days, or a no: that is a line of its own on Next Up
  return M.asks('all').filter(x => mine.has(x.bill.number) && !onList.has(x.bill.number) && !askRests(x.bill) && !isMuted(x.bill)).map(x => {
    const b = x.bill, n = b.number, j = M.jobsFor(n).find(M.asking), to = M.chairsTo(b).filter(Boolean);
    if (!to.length) return null;                                                          // no chair named yet: nobody to ask
    const who = esc(M.list(to.map(l => l.name))), what = x.vote ? 'vote' : 'hearing';
    // Once it is on the to-do list it is not here too.
    if (x.done === 'asked') return j && !j.soon || !b.ask || !M.askIsMine(b) ? null : till(row(n, K.named(n), `${esc(b.ask.by === M.me() ? 'You' : b.ask.by)} asked for a ${what} ${esc(since(b.ask.at))}. No answer yet.${b.gate && M.dayOf(b.gate.t) === 0 ? ` Without a ${what} it stops today.` : ''}`), b.gate?.t);
    if (x.done || !j || !j.soon || !M.has(j)) return null;
    const r = M.reach(j); return r.email.length || r.phone.length ? till(row(n, K.named(n), `Ask ${who} for a ${what} by ${esc(M.date(x.by))}`), x.by, j.id) : null;
  }).filter(Boolean);
}
// A chair said no, and the team has not been told. The rules may say which; until they do, the job the tracker makes for it does.
function tell() {
  const from = M.tellTeam ? M.tellTeam() : M.state().jobs.filter(j => j.kind === 'no' && !j.done);
  const bills = from.map(x => typeof x === 'string' ? M.bill(x) : x.b || (typeof x.bill === 'string' ? M.bill(x.bill) : x.bill) || x);
  return [...new Set(bills)].filter(b => b && b.number && b.ask && M.isLead(b) && b.position !== 'm' && alive(b)).map(b => row(b.number, K.named(b.number), `${esc(M.eachSays(b))}. The team has not been told.`));
}
// Your bills heard in the next seven days, by sitting, while nobody has said they are going. One person there is enough, and the tracker has no way to say "not me".
const sittings = mine => M.hearings().filter(h => h.at - M.now() <= WEEK).map(h => ({ h, bills: h.bills.filter(n => mine.has(n)) })).filter(x => x.bills.length);
function going(mine) {
  // Somebody away does not count as going (away.js): the line comes back to the lead.
  return M.goUnread() ? [] : sittings(mine).filter(x => M.goingTo(x.h).every(id => goneSay(id, x.h.at))).map(({ h, bills }) => {
    return Object.assign(row(h.id, `${esc(atDay(h.at))}, ${esc(M.time(h.at))}, ${esc(M.roomSay(h))}`, bills.map(n => K.named(n)).join('<br>'), 'Nobody has said they are going'), { today: M.dayOf(h.at) === 0, last: h.at });
  });
}
function members(mine) {
  const seen = new Set(), out = [];
  sittings(mine).forEach(({ h, bills }) => bills.forEach(n => {
    const d = M.deciders(n); if (!d) return;
    d.groups.filter(g => h.by.includes(g.code)).forEach(g => {
      const key = `${n}|${g.code}`, sit = g.members.filter(m => M.legislator(m.id)), none = sit.filter(m => !m.stance || !m.stance.v); if (seen.has(key) || !none.length) return; seen.add(key);
      out.push(till(row(key, K.named(n), `Not written down for ${none.length} of ${sit.length} members of ${esc(M.committee(g.code).full)}`), h.at));
    });
  }));
  return out;
}
// How many the bill has, its issue's where it has none of its own, with those still waiting for an admin's yes. Staff write them: nothing here does.
function points(led) {
  return inOrder(led.filter(side)).map(b => {
    const n = b.number, x = M.pointsOn(n), has = x.list.length + (x.issue ? M.pointsWaiting('issue', x.issue, x.list) : M.pointsWaiting('bill', b.raw, x.list)).length;
    return has < POINTS ? row(n, K.named(n), `${has} of ${POINTS} written`) : null;
  }).filter(Boolean);
}
// A name that waits for an admin's yes has been written.
const names = led => inOrder(led.filter(b => !b.named && !heldFor('bill', b.id)?.fields?.nickname)).map(b => row(b.number, K.named(b.number), 'It has only its official title'));
// Bills still without our position: its lead's, or where it has none, whoever leads its issue. Nobody is asked to ask for a hearing until a side is chosen (R-440).
function ourSide() {
  const me = M.meId(), mine = b => b.leads.length ? M.isLead(b) : b.issues.some(i => i.owner_id === me), onMyList = b => M.jobsFor(b.number).some(j => j.kind === 'position' && !j.done && M.has(j));
  return inOrder(M.bills().filter(b => b.position == null && alive(b) && !b.unknown && mine(b) && !onMyList(b) && heldFor('bill', b.id)?.fields?.position === undefined)).map(b => { const h = M.hearingsOf(b.number)[0], t = M.askDay(b.number); return row(b.number, K.named(b.number), h ? `Hearing ${esc(atDay(h.at))}, ${esc(M.time(h.at))}` : b.heard ? `Heard ${esc(M.date(b.heard.at))}, no vote recorded` : !b.at.length ? 'No committee yet' : t != null ? `Ask for a hearing by ${esc(M.date(t))}` : 'No hearing set'); });
}
function noLead() {
  const me = M.meId(), all = !!personOf(M.me())?.can_approve, helps = i => i.owner_id === me || (db.issueHelpers || []).some(h => h.issue_id === i.id && h.advocate_id === me);
  const onMyList = b => M.jobsFor(b.number).some(j => j.kind === 'assign' && !j.soon && M.has(j));
  return inOrder(M.noLead().filter(b => alive(b) && (all || b.issues.some(helps)) && !onMyList(b))).map(b => { const h = M.hearingsOf(b.number)[0]; return row(b.number, K.named(b.number), h ? `Heard ${esc(atDay(h.at))}, ${esc(M.time(h.at))}` : 'No hearing set'); });
}

// The hearing we asked for is posted: a word of thanks. The mail opens with its address and its subject, and the words are the person's own.
const mahalo = () => thanks().map(x => Object.assign(row(x.key, K.named(x.b.number), `To ${esc(M.list(x.chairs.map(l => l.name)))}. The hearing is ${esc(M.when(x.h.at))}`), { href: x.href, key: x.key }));
// Done, or not this one: such a line stays away for good; put off, it is back in two weeks. The mark names what the line is about (this hearing, this bill), so the next one comes up again.
const keyOf = (g, r) => r.key || `nu:${g}:${r.id}`;

export function groups() {
  const led = M.bills().filter(b => alive(b) && M.isLead(b)), mine = new Set(led.filter(b => b.position !== 'm').map(b => b.number));
  return [['chairs', 'Chairs to ask', chairs(led)], ['tell', 'Tell the team', tell()], ['side', 'Our position to choose', ourSide()], ['going', 'Who is going', going(mine)], ['thanks', 'Thank the chair', mahalo()], ['members', 'Where members stand', members(mine)],
    ['points', 'Talking points', points(led)], ['names', 'Short names', names(led)], ['nolead', 'Bills with no lead', noLead()]].map(([key, title, rows]) => ({ key, title, rows: rows.filter(r => !suggGone(keyOf(key, r))) })).filter(g => g.rows.length);
}

// ---------- the panel ----------
const away = (g, r) => { const k = keyOf(g.key, r), id = `ot:${k}`, d = r.last > 0 && r.last < Infinity ? M.dayOf(r.last) : 99; return U.menu(id, 'Put away', () => [r.asked ? { say: 'I asked them', now: (l => l.length ? `About ${M.list(l)} too` : '')((j => j ? M.withIt(j).filter(x => x !== j).map(x => x.bill) : [])(M.anyJob?.(r.asked) || M.job(r.asked))), press: ['finish', r.asked] } : { say: 'Done', now: '', press: ['sugg', k, 'done'] }, { say: 'Not this one', now: '', press: ['sugg', k, 'never'] }, d > 14 ? { say: 'In two weeks', now: '', press: ['sugg', k, 'later'] } : d > 7 && { say: 'In one week', now: '', press: ['sugg', k, 'week'] }].filter(Boolean), { small: true }); };      // never put off past its own last day (round 2)
const line1 = (g, r) => { const said = `<span class="ot-what"><b>${r.head}</b>${r.more.map(x => `<span>${x}</span>`).join('')}</span>`; return `<li class="ot-li">${r.href ? `<a class="p-one-said ot-row" href="${esc(r.href)}" target="_blank" rel="noopener">${said}${line('out', 24)}<span class="sr">, opens your email</span></a>` : `<button type="button" class="p-one-said ot-row" ${does('other-open', g.key, r.id)}>${said}${line('next', 24)}</button>`}${away(g, r)}</li>`; };
const group = g => { const key = 'other:' + g.key, all = K.open.has(key); return `<section class="ot-group" data-group="${g.key}"><h2 class="p-h">${g.title}</h2><ul class="p-said-list">${(all ? g.rows : g.rows.slice(0, SHOWN)).map(r => line1(g, r)).join('')}</ul>${g.rows.length > SHOWN ? `<button type="button" class="p-quiet" data-key="${key}" aria-expanded="${all}" ${does('unfold', key)}>${all ? 'Show fewer' : `Show all ${g.rows.length}`}</button>` : ''}</section>`; };
K.place('other', () => { const l = groups(); return { title: 'Other possible action items', sub: l.some(g => g.rows.some(r => r.today)) ? 'Nobody is going yet to a hearing today that has a bill of yours. The rest can wait.' : 'None of these has to be done today.', tone: 'none', after: K.fit(['t5b', 't5', 't4'], 2), html: l.length ? l.map(group).join('') : '<p class="p-none ot-none">Nothing else right now.</p>' }; });

// ---------- each line opens the place where it is done ----------
const onPage = sel => queueMicrotask(() => { const f = document.querySelector(sel); if (f) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'center' }); } });
const bill = (n, sel) => { APP.open('bill', n); onPage(`#v-bill ${sel}`); }, small = (id, arg, sel) => { APP.leaf(id, arg); onPage(`#leaf ${sel}`); };
const OPEN = {
  // Asked already: what they answered, in the panel for a talk. Still to ask: the button that writes to them.
  chairs: n => M.bill(n).asked ? APP.verbs.answer(n) : bill(n, '.bp-do .btn'),
  tell: n => APP.verbs.tellno(n),
  going: id => { APP.open('hearing', id); onPage('#v-hearing [data-do=heardgoing]'); },
  // The first member nobody has written down yet; the next one is one press away on the bill.
  members: key => {
    const [n, code] = key.split('|'), g = M.deciders(n)?.groups.find(x => x.code === code), m = g && g.members.find(x => M.legislator(x.id) && (!x.stance || !x.stance.v));
    m ? small('member', `${m.id}|${n}`, '[data-do=stance]') : APP.verbs.to(write({ v: 'bill', a: n, line: 'decides' }));
  },
  side: n => bill(n, ':is([data-do=position], [data-do=u-menu])'),
  points: n => { APP.verbs.to(write({ v: 'bill', a: n, line: 'points' })); onPage('#v-bill [data-do=newpoint]'); },
  names: n => small('billmenu-name', n, 'input'),
  nolead: n => small('billmenu-lead', n, '[data-do=togglelead]'),
};
APP.verbs['other-open'] = (k, id) => OPEN[k](id);
