// Week (R-451): the hearings of our bills, day by day, each with who goes and how our testimony stands. What is due stands under them when it is asked for, and weeks that have gone say what came of it.
// Its rows are a shared list (list.js): whose, the title, the filter and the list with its spreadsheet come from there. On a laptop the days are five columns, or the plain list (More); on a phone one day stands under another.
//   the address   #week?who=me|all &week=<its Monday, 2026-03-23> &due=1 (what is due) &as=list, and one key for each filter: needs, issue, chamber, coalition
import { S } from '../staff6/data.js';
import * as M from './m.js';
import * as A from './act.js';
import * as time from './time.js';
import * as TWO from './data2.js';
import * as U from './ui.js';
import * as L from './links.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { LIST } from './list.js';
import * as W from './whose.js';
import * as C from './count.js';
import { mine as own, saveMine } from './keep.js';
import { outcome } from './road.js';
import { happened, MANY } from './happened.js';
import { D } from './plan.js';

const { esc, does } = K, STAYS = 3;          // hours a hearing goes on being today's after it began
const up = s => s ? s[0].toUpperCase() + s.slice(1) : '', nb = s => `<span class="nb">${s}</span>`, count = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const tight = s => esc(s).replace(/(\d) ([AP]M)\b/g, '$1&nbsp;$2');
const whole = s => esc(s).replace(/e-cigarettes?/gi, x => nb(x));      // never broken at its hyphen
const clock = t => M.dayOnly(t) ? 'end of day' : M.time(t), hash = id => L.write({ v: 'hearing', a: id }), low = s => /^[A-Z][a-z]/.test(s) && !/^(Hawai|Medic|Native)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;

// ---------- which week ----------
const q = () => LIST.q('week'), isWeekend = () => time.monday() > 0;      // the page already shows the Monday to come
// The rows of the list are asked for before the list knows how it was left, so the week is read here from the address itself.
// Which week stands only in the address: the browser's Back returns to a week that was open, and the menu always opens this one (R-451: Week came back on an old week, and pressing it again changed nothing).
const weekKey = () => APP.at.v === 'week' ? APP.at.q.week : '';
const weekend = t => Math.floor((M.dayOf(t) - time.monday()) / 7), at = () => { const k = weekKey(); return /^\d{4}-\d\d-\d\d$/.test(k || '') ? Math.max(firstWeek().v, Math.min(lastWeek().v, weekend(time.dayT(k, 12)))) : 0; };
const lastWeek = LIST.per(() => ({ v: (s => { const end = Math.max(0, ...s.gates.map(g => g.last), ...s.hearings.map(h => h.at)); return Math.max(0, Math.min(40, weekend(end)), ...mineAll().map(e => weekend(e.at))); })(M.state()) })), firstWeek = LIST.per(() => ({ v: (s => { const t = s.hearings.filter(h => h.bills.some(n => M.bill(n)?.year === s.year)).map(h => h.at); return Math.max(-40, Math.min(0, weekend(Math.min(0, ...t)), ...mineAll().map(e => weekend(e.at)))); })(M.state()) }));
const monday = w => time.monday() + w * 7, ds = LIST.per(() => M.weekDays(at()));
const span = (w, more = 0) => { const a = time.dayMonth(time.T(monday(w), 0)), z = time.dayMonth(time.T(monday(w) + 4 + more, 0)); return `${a.n}${a.month === z.month ? '' : ` ${a.month}`} to ${z.n} ${z.month}`; };
const inWords = w => w === 0 ? (isWeekend() ? 'in the coming week' : 'this week') : w === 1 ? 'next week' : w === -1 ? 'last week' : `from ${span(w)}`;

// ---------- the hearings ----------
// Ours is a bill we do more than monitor. One we monitor, or have not chosen a position on, is left to the last line of the page, unless somebody goes there or has to choose (bill-43).
const jobsOf = LIST.per(() => { const m = new Map(); M.state().jobs.forEach(j => (m.get(j.bill) || m.set(j.bill, []).get(j.bill)).push(j)); return m; }), choosing = n => (jobsOf().get(n) || []).find(j => j.kind === 'position' && !j.done);
const oursIs = n => { const b = M.bill(n); return !!b && (b.position === 'm' ? b.past.length > 0 && at() < 0 : b.position != null || !!choosing(n) || M.mineToo(n)); };
const yoursIs = n => { const b = M.bill(n); return !!b && M.yoursBill(b) && (b.position !== 'm' || M.follows(b)); };
const monitorOn = () => !!TWO.own('showMonitor');
const everything = LIST.per(() => { const from = monday(at()), me = M.meId();
  return M.state().hearings.filter(h => M.dayOf(h.at) >= from && M.dayOf(h.at) < from + 7).map(h => { const all = h.bills.filter(n => M.bill(n)), ours = all.filter(oursIs), going = M.goingTo(h);
    return { h, id: h.id, at: h.at, day: Math.min(4, M.dayOf(h.at) - from), all, yours: all.filter(yoursIs), ours: ours.length ? ours : [], go: going.includes(me), watch: !ours.length && !all.some(yoursIs) && !going.length }; }).filter(r => r.all.length).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)); });
const watched = () => everything().filter(r => r.watch && !r.h.cancelled);
const over = h => h.at <= M.now(), ahead = r => !r.h.cancelled && !over(r.h);
// Each hearing named by its issue, for whoever asks for it: a column of the list, a line on the card.
const named = x => String(x.cols || '').split(',').includes('issue'), issuesOf = r => [...new Set((r.watch ? r.all : r.ours).flatMap(n => M.bill(n).issues.map(i => i.name)))];
const inCamp = (n, v) => (S.billCampaigns?.[M.bill(n).id] || []).includes(L.camps().find(c => c.slug === v || c.id === v)?.id), helps = LIST.per(() => { const on = C.helped(); return new Set(M.bills().filter(b => (S.billCampaigns?.[b.id] || []).some(id => on.has(id))).map(b => b.number)); }), slugOf = i => i.slug || M.slug(i.name), ofIssue = (n, v) => M.bill(n).issues.some(i => slugOf(i) === v), some = (v, f) => String(v).split(',').some(f);
/** the bills a hearing shows: yours, or all of ours, and of a filter only those it asks for */
function billsOf(r, x = q()) {
  let l = r.watch ? r.all : x.who === 'me' && !x.coalition ? (r.yours.length ? r.yours : r.ours.length ? r.ours : r.all) : r.ours.length ? r.ours : r.all;
  if (x.who === 'coalitions') l = l.filter(n => helps().has(n));
  if (x.issue) l = l.filter(n => some(x.issue, v => ofIssue(n, v))); if (x.coalition) l = l.filter(n => some(x.coalition, v => inCamp(n, v))); return l.length ? l : r.all;
}

// How our testimony for one hearing of one bill stands. A bill can have two hearings, so it is matched to the hearing's own rows. todo: somebody still has to do something before it is in.
export function letter(n, h) {
  const b = M.bill(n), rows = h.rows.filter(r => r.bill_id === b.id).map(r => r.id), l = (jobsOf().get(n) || []).filter(j => !M.asking(j) && rows.includes(j.h?.id)), day = t => M.dayOf(t) === 0 ? `today, ${M.time(t)}` : M.date(t).split(' ').slice(0, M.dayOf(t) > -5 ? 1 : 3).join(' ');
  const p = b.past.find(x => rows.includes(x.h?.id)), sent = l.find(j => j.done === 'Filed'); if (p || sent) { const by = p ? p.filer : M.who(sent); return { filed: true, say: `Testimony filed${by && by !== 'Someone' ? ` by ${by === M.me() ? 'you' : by}` : ''}${p ? `, ${day(p.t)}` : ''}` }; }
  let j = l.find(x => !x.done); if (!j && !over(h) && b.position == null) j = choosing(n);     // one choice for the bill, however many hearings
  if (!j || over(h) && j.kind !== 'check') return b.position === 'm' ? { say: 'We only monitor it' } : M.noTestimony(n, h) ? { say: 'No testimony this time' } : !over(h) && b.position != null ? { say: 'Nobody writes testimony yet', todo: true } : over(h) || b.position == null ? null : { say: '' };
  const mine = M.has(j), who = M.holder(j), t = M.due(j).t, k = j.kind, short = !M.dayOnly(t) && t > M.now() && t - M.now() <= 2 ? `, ${M.left(t).replace(/ /g, '\u00a0')}` : '',
    due = M.dayOf(t) === M.dayOf(h.at) ? (M.dayOnly(t) ? 'the end of the day' : `${M.time(t)}${short}`) : M.dayOf(t) === 0 ? (M.dayOnly(t) ? 'the end of today' : `${M.when(t)}${short}`) : `${M.date(t).split(' ')[0]}${M.dayOnly(t) ? '' : ` ${M.time(t)}`}`, x = say => ({ say, todo: true, mine, job: mine ? j.id : '', its: j.id });      // what is due today says so under every day's heading: "Mon" was read as next Monday
  if (k === 'position') return x(`Waiting for ${mine ? 'you' : who || 'somebody'} to choose our position`);
  if (k === 'assign' || !who) return x('Nobody writes testimony yet');
  if (k === 'approve') return x(mine ? `You approve it by ${due}` : `With ${who} to approve`);
  if (k === 'second') return x(mine ? `Your second approval, by ${due}` : `With ${who} for second approval`);
  if (k === 'check') return x(mine ? 'Say if it was filed' : `${who} says if it was filed`);
  return x(mine ? `Your testimony${k === 'fix' ? ' to fix' : ''}, ${M.isPast(j) ? 'accepted until' : 'due'} ${due}` : `${who} ${k === 'fix' ? 'fixes' : /file|late/.test(k) ? 'files' : 'writes'} it by ${due}`);
}
const nobody = r => ahead(r) && !M.goUnread() && !M.goers(r.h).length, unfiled = r => ahead(r) && billsOf(r).some(n => { const b = M.bill(n); return b.position !== 'm' && letter(n, r.h)?.todo; });

// ---------- the list ----------
const NEEDS = [['nobody', 'Nobody is going', nobody], ['letter', 'Testimony not filed', unfiled], ['us', 'Either of these', r => nobody(r) || unfiled(r)]];
const chamberOf = r => r.h.by.map(c => M.committee(c).chamber), one = v => v && !v.includes(',') ? v : '';
const filters = [
  { key: 'needs', name: 'What needs us', none: 'All', options: () => NEEDS, test: (r, v) => !!NEEDS.find(x => x[0] === v)?.[2](r) },
  { key: 'issue', name: 'Issue', many: true, words: v => M.issueOf(v) || v, options: () => (S.issues || []).filter(i => !i.archived_at).map(i => [slugOf(i), i.name]).sort((a, b) => a[1].localeCompare(b[1])), test: (r, v) => (r.watch ? r.all : r.ours.concat(r.yours)).some(n => ofIssue(n, v)) },
  { key: 'coalition', name: 'Coalition', many: true, options: () => L.camps().map(c => [L.campSlug(c), L.campName(c)]), test: (r, v) => r.all.some(n => inCamp(n, v)) },
  { key: 'chamber', name: 'Chamber', options: () => [['House', 'House'], ['Senate', 'Senate']], test: (r, v) => chamberOf(r).includes(v) },
];
function title(x, n) {
  const w = at(), extra = monitorOn() ? LIST.rows('week', x).filter(r => r.watch).length : 0, k = n - extra, topic = one(x.issue) ? M.issueOf(x.issue) : '', camp = one(x.coalition) ? filters[2].options().find(o => o[0] === x.coalition)?.[1] : '', what = `${topic && topic.length <= 34 ? `${low(topic)} ` : ''}${k === 1 ? 'hearing' : 'hearings'}`;
  const that = x.needs === 'nobody' ? ' that nobody is going to' : x.needs === 'letter' ? ' with testimony not filed' : x.needs ? ' that need us' : '', whose = camp ? `${camp}: ` : `${C.whose(x.who)} `;
  return `${k ? `${whose}${k} ${what}${that}` : `No ${what}${camp ? ` for ${camp}` : x.who === 'me' ? ' of yours' : x.who === 'coalitions' ? ' on your coalitions’ bills' : ''}${that}`} ${inWords(w)}${extra ? `, and ${extra} we monitor` : ''}`;
}
const wordsOf = (r, f = letter) => { const l = billsOf(r).map(n => f(n, r.h)).filter(x => x?.say), todo = l.find(x => x.mine && x.todo) || l.find(x => x.todo) || l[0]; return !todo ? '' : l.length > 1 && l.every(x => x.filed) ? `All ${l.length} filed` : `${todo.say}${l.length > 1 ? `, and ${l.length - 1} more` : ''}`; };
const goes = r => r.h.cancelled ? 'Hearing cancelled' : over(r.h) ? M.goers(r.h).join(', ') : M.goSay(r.h) || M.nobodyYet(), names = r => { const l = billsOf(r); return `${M.bill(l[0]).name}, ${l[0]}${l.length > 1 ? ` and ${l.length - 1} more` : ''}`; };
const goBtn = r => `<button type="button" class="wk-me" ${does('weekgo', r.id)}>I’m going<span class="sr"> to the ${M.time(r.at)} hearing, ${esc(M.roomSay(r.h))}</span></button>`;
LIST.define('week', {
  noun: ['hearing', 'hearings'], rows: () => everything().filter(r => !r.watch || monitorOn() && !r.h.cancelled), key: r => r.id, called: r => `${M.when(r.at)}, ${M.stopName(r.h.by)}`, whose: { me: r => r.watch ? r.all.some(n => M.yoursBill(M.bill(n))) : r.go || r.yours.length > 0, coalitions: r => r.all.some(n => helps().has(n)) }, offers: w => LIST.def('bills').offers(w), title, order: 'when',
  cols: [
    { key: 'when', name: 'Hearing', width: 'clamp(170px,18vw,256px)', phone: 1, cell: r => `<b>${up(M.time(r.at))}</b>, ${esc(M.stopName(r.h.by))}`, sort: r => r.at },
    { key: 'room', name: 'Room', width: 74, cell: r => esc(r.h.room || 'Not set'), sort: r => r.h.room || '' },
    { key: 'bills', name: 'Our bills', cell: r => esc(names(r)), sort: names },
    { key: 'letter', name: 'Testimony', width: 'clamp(190px,20vw,290px)', phone: 2, cell: r => esc(wordsOf(r)), sort: wordsOf },
    { key: 'who', name: 'Who goes', width: 'clamp(150px,17vw,244px)', phone: 2, cell: r => esc(goes(r)), edit: r => !ahead(r) || r.go ? '' : `<span class="wk-goes"><span>${esc(M.goSay(r.h) || (M.nobodyYet() && 'Nobody yet'))}</span>${goBtn(r)}</span>`, sort: r => nobody(r) ? '' : goes(r) },
    { key: 'issue', name: 'Issue', width: 230, extra: true, cell: r => esc(issuesOf(r).join(', ')), sort: r => issuesOf(r)[0] || '' },
  ],
  groups: () => ds().map((d, i) => ({ key: String(i), name: `${d.today ? 'Today, ' : ''}${d.name} ${d.n} ${d.month}`, test: r => r.day === i })),
  filters, open: r => ['to', hash(r.id)], none: x => { const e = nothing(x); return [e.say, ...e.go.flat()]; },
  foot: () => { const mine = LIST.def('week').whose[q().who], n = watched().filter(r => !mine || mine(r)).length;      // under Yours only one's own: the team's nine stood there for everybody
     return n ? `<button type="button" class="li-rest wk-watch" aria-expanded="${monitorOn()}" ${does('weekmonitor')}>${monitorOn() ? `Hide the ${count(n, 'hearing', 'hearings')} on bills we only monitor` : `Show ${n} more that nobody goes to, on bills we only monitor`}<i class="fi-chev"></i></button>` : ''; },
  sheet: [['Date', r => M.date(r.at)], ['Time', r => up(M.time(r.at))], ['Committee', r => r.h.by.map(c => M.committee(c).full).join(' and ')], ['Room', r => r.h.room || ''], ['Bills', r => billsOf(r).map(n => `${n} ${M.bill(n).name}`).join('; ')], ['Testimony', r => billsOf(r).map(n => { const l = letter(n, r.h); return l?.say ? `${n}: ${l.say}` : ''; }).filter(Boolean).join('; ')], ['Who goes', goes]],
});
const asList = () => !APP.phone.matches && (q().as === 'list' || !!q().sort);
const CHIPS = [{ say: 'Nobody is going', q: { needs: 'nobody' } }, { say: 'Testimony not filed', q: { needs: 'letter' } }]; Object.defineProperty(LIST.def('week'), 'chips', { get: () => at() < 0 ? [] : CHIPS.slice(M.goUnread() ? 1 : 0) });      // in a week that has gone nobody can go any more; and who goes is not counted while it could not be read
Object.defineProperty(LIST.def('week'), 'more', { get: () => [!APP.phone.matches && (asList() ? { say: 'As a calendar', press: ['weekas', ''] } : { say: 'As a list', press: ['weekas', 'list'] }), { say: 'Put hearings in my calendar', press: ['leaf', 'cal', 'week'] }, { say: named(q()) ? 'Hide the issues' : 'Name each hearing’s issue', press: ['weekissue', ''] }, { say: 'Session dates', press: ['leaf', 'help', 'dates'] }].filter(Boolean) });

// ---------- your own dates, from My Plan (R-443) ----------
// Only for somebody who has a plan, and only on their own page: a plan is not the team's to read. Under Everyone too, so that a hearing and a date of their own can be seen together. For anybody without a plan the list is empty, and nothing is asked for (plan-dates.js).
// A coordinator works weekends, and the five days here are the Capitol's, so Saturday and Sunday stand under them when there is something on them.
const mineOf = { who: '', by: null, of: null, list: [], failed: false };
function readMine() {
  if (mineOf.who !== M.me()) Object.assign(mineOf, { who: M.me(), of: null, list: [], failed: false });
  const k = D.stamp(), who = mineOf.who; if (mineOf.of === k && mineOf.by === D) return; mineOf.of = k; mineOf.by = D;      // by: the file with the dates comes a moment after the page
  const done = (list, failed) => { if (mineOf.who !== who || mineOf.of !== k) return; const same = failed === mineOf.failed && JSON.stringify(list) === JSON.stringify(mineOf.list); Object.assign(mineOf, { list, failed }); if (!same && APP.view === 'week') APP.draw(); };
  D.datesBetween('0000', '9999').then(l => done(l, false), () => { done(mineOf.list, true); });
}
// the hour of each is worked out when it is asked for, because the hours here are counted from today's midnight, and a page can stay open past one
const mineAll = () => mineOf.list.map(d => { const [h, m] = d.from.split(':').map(Number); return { ...d, type: 'plan', at: time.dayT(d.on, d.from ? h + m / 60 : 0) }; }), mineOn = d => mineAll().filter(e => M.dayOf(e.at) === d), hourOf = s => { const [h, m] = s.split(':').map(Number); return M.time(h + m / 60); };
const mineCard = e => `<button type="button" class="wk-mine" ${does('planat', e.id)}><b class="wk-time">${e.from ? up(hourOf(e.from)) : 'Any time'}</b><span class="wk-name">${whole(e.title)}</span>${e.to ? `<span>Until ${hourOf(e.to)}</span>` : ''}${e.place ? `<span>${whole(e.place)}</span>` : ''}<span class="wk-from">From My Plan${q().who === 'me' ? '' : '. Only you see it here'}</span></button>`;
// d: the Saturday, as a day. At the weekend itself what is left of it comes first, above the week that begins on Monday.
const weekendOf = (d, now = false) => { const l = [d, d + 1].filter(x => !now || x >= 0).map(x => [x, mineOn(x)]).filter(([, c]) => c.length); return l.length ? `<div class="wk-end${now ? ' wk-first' : ''}">${l.map(([x, c]) => { const t = time.dayMonth(time.T(x, 0)); return `<section aria-labelledby="we${x}"><h2 id="we${x}">${t.wd} ${t.n}${x === 0 ? ' <span class="wk-tag">Today</span>' : ''}</h2><div>${c.map(mineCard).join('')}</div></section>`; }).join('')}</div>` : ''; };

// ---------- a hearing on its day ----------
const moved = h => { if (!h.was) return ''; const was = h.was, same = M.dayOf(was.at) === M.dayOf(h.at), near = Math.abs(M.dayOf(was.at) - M.dayOf(h.at)) < 5; return `<span class="wk-moved">Moved from ${esc(same ? '' : near ? `${M.date(was.at).split(' ')[0]} ` : `${M.date(was.at)}, `)}${clock(was.at)}${was.room && was.room !== h.room ? `, ${esc(M.roomSay(was))}` : ''}</span>`; };
const inHearing = r => { const x = q(), l = billsOf(r, x), rest = r.watch ? [] : r.ours.filter(n => !l.includes(n)), tag = named(x) || x.issue && x.issue.includes(',');
  return l.map(n => { const s = letter(n, r.h), did = over(r.h) ? outcome(r.h, n) : '', b = M.bill(n), of = (x.issue ? b.issues.find(i => some(x.issue, v => slugOf(i) === v)) : b.issues[0])?.name || '';
    return `<div class="wk-bill" data-bill="${esc(n)}"><a class="wk-name" href="${esc(L.write({ v: 'bill', a: n }))}" ${does('to', L.write({ v: 'bill', a: n }))}><b>${whole(b.name)}</b>, ${nb(esc(n))}</a>${tag && of && of !== b.name ? `<span class="wk-letter wk-issue">${whole(of)}</span>` : ''}${did ? `<span class="wk-letter wk-did">${esc(did)}</span>` : ''}${!s?.say ? '' : s.job ? `<button type="button" class="wk-letter yours" ${does('job', s.job)}>${behind(M.job(s.job))}${tight(s.say)}</button>` : `<span class="wk-letter">${s.filed ? K.tickOn(18) : ''}${s.its && M.job(s.its) ? behind(M.job(s.its)) : ''}${tight(s.say)}</span>`}${r.h.cancelled || !M.follows(b) || x.who !== 'me' ? '' : '<span class="wk-letter">You follow it</span>'}</div>`; }).join('') + (rest.length ? `<p class="wk-letter wk-rest">Also ours: ${rest.length > 3 ? `${rest.length} more bills` : rest.length > 1 ? M.list(rest.map(n => nb(esc(n)))) : `${whole(M.bill(rest[0]).name)}, ${nb(esc(rest[0]))}`}</p>` : ''); };
// Testimony of mine on it that is late, or due today: the whole card carries the colour that says so in Next Up, and its line says it in words.
const urgent = r => ahead(r) && billsOf(r).some(n => { const s = letter(n, r.h), j = s?.job && M.job(s.job); return !!j && !j.done && !!j.d && (K.isLate(j) || M.dayOf(M.due(j).t) <= 0); });
function hearing(r) {
  const h = r.h, off = h.cancelled, going = r.go, foot = off || r.watch || over(h) && M.now() - h.at > STAYS ? '' : (l => l ? `<div class="wk-who">${l}</div>` : '')(`${going ? `<button type="button" class="wk-you" ${does('to', hash(h.id))}>${esc(M.goSay(h) || 'You are going')}<span class="sr">, open the hearing to change it</span></button>` : M.goSay(h) || M.goUnread() ? `<span>${esc(M.goSay(h) || M.nobodyYet())}</span>` : ''}${going || over(h) ? '' : `<button type="button" class="wk-me" ${does('weekgo', h.id)}>I’m going<span class="sr"> to the ${M.time(h.at)} hearing, ${esc(M.roomSay(h))}</span></button>`}`);
  return `<article class="wk-hear${urgent(r) ? ' wk-urgent' : ''}${off ? ' wk-off' : ''}${over(h) ? ' wk-over' : ''}${r.watch ? ' wk-watched' : ''}" data-hearing="${esc(h.id)}"><a class="wk-open" href="${esc(hash(h.id))}" ${does('to', hash(h.id))}><span class="wk-time">${off ? `<s>${up(clock(h.at))}</s>` : up(clock(h.at))}</span>${off ? `<span class="wk-moved">${M.stillOn(h) ? 'Taken off the hearing' : 'Hearing cancelled'}</span>` : moved(h)}<span class="wk-where">${esc(M.stopName(h.by))}, ${nb(esc(M.roomSay(h)))}</span></a><div class="wk-bills">${inHearing(r)}</div>${foot}</article>`;
}
// The day a chair named, until the Capitol posts it, and the session's own deadline: both are of that day, and nobody's to do.
const promise = e => `<button type="button" class="wk-date" data-bills="${esc(e.bill)}" ${does('leaf', 'bill', e.bill)}><b>${esc(e.head)}</b><span>${whole(M.bill(e.bill).name)}, ${nb(esc(e.bill))}</span><span>${esc(e.what)}</span></button>`;
const gateSay = g => !g ? '' : /triple/.test(g.id) ? 'A bill sent to three committees must be through the first one' : up(g.rule || ''), dated = d => `<button type="button" class="wk-date" ${does(...(g => g && M.gates().some(x => x.id === g.id) ? ['weekgate', g.id] : ['leaf', 'help', d.event])(M.allGates().find(x => x.name === d.event && M.dayOf(x.t) === M.dayOf(d.t))))}><b>${esc(gateSay(M.allGates().find(x => x.name === d.event)) || `${d.event} deadline`)}</b><span>${esc(d.event)} deadline</span></button>`;

// ---------- what is due, and what else happened ----------
const FOR = { file: 'to file', late: 'to file', check: 'to say if it was filed', fix: 'to fix', write: 'to finish', approve: 'to approve', second: 'for second approval', ask: 'to ask for a hearing', vote: 'to ask for a vote', position: 'to choose our position', assign: 'to choose who leads it' };
const unfolded = new Set(); let reading = '';
const caresFor = who => n => { const b = M.bill(n); return who === 'me' ? M.yoursBill(b) : b.position !== 'm' || b.past.length > 0; }, fits = (n, x) => (!x.issue || some(x.issue, v => ofIssue(n, v))) && (!x.coalition || some(x.coalition, v => inCamp(n, v))) && (!x.chamber || M.bill(n).chamber === x.chamber) && (x.who !== 'coalitions' || helps().has(n));
/** everything with a time by which it must be done, and on the days that have gone what came of our bills and what was filed */
const dues = LIST.per(() => ({ v: (() => { const x = q(), w = at(), from = monday(w), who = x.who === 'me' && !x.coalition ? 'me' : 'all', cares = caresFor(who), me = M.me(), on = e => Object.assign(e, { day: Math.min(4, M.dayOf(e.at) - from) }), gone = w > 0 ? { list: [], state: '' } : happened(cares, from, w < 0 ? from + 7 : Math.min(0, from + 5)); reading = gone.state;
  const own = w < 0 ? M.bills().filter(b => who === 'all' || M.yoursBill(b) || b.past.some(p => p.filer === me)).flatMap(b => b.past.filter(p => M.dayOf(p.t) >= from && M.dayOf(p.t) < from + 7 && (who === 'all' || p.filer === me || M.yoursBill(b))).map(p => ({ type: 'filed', at: p.t, bill: b.number, who: p.h && p.t > time.toT(p.h.scheduled_at) ? p[2] : p.filer }))) : M.week(who === 'me' ? 'mine' : 'all', w).filter(e => e.type === 'job' || e.type === 'capitol');
  return own.map(on).concat(gone.list.map(on)).filter(e => fits(e.bill, x)).sort((a, b) => a.at - b.at); })() }));
/** what is due this week, for Ahead: n is the number on "What is due", so what is still to do; mine of them wait for you, and done are done already. The rest is with teammates, on bills you lead or follow. */
export const dueThisWeek = who => { const l = M.week(who === 'me' ? 'mine' : 'all', 0).filter(e => e.type === 'job' || e.type === 'capitol'), done = l.filter(e => e.job?.done); return { n: l.length - done.length, done: done.length, mine: l.filter(e => e.job && !e.job.done && M.has(e.job)).length }; };
const promises = LIST.per(() => { const x = q(), w = at(); return w < 0 ? [] : M.week(x.who === 'me' && !x.coalition ? 'mine' : 'all', w).filter(e => e.type === 'event' && e.kind === 'promised' && fits(e.bill, x)); });
// Hearings still to be asked for are many, and alike: a day's fold into one line, everyone's always, yours when a day holds more than three. So do four or more of one kind that happened on a day.
const toAsk = e => !(e.follow || []).length && (e.type === 'job' ? !e.job.done && M.asking(e.job) : e.type === 'capitol' && !e.asked && M.asking(e.job));
function folded(l, day) {
  const x = q(), who = x.who, out = [], asks = l.filter(toAsk), kinds = new Map(); l.filter(e => e.type === 'event').forEach(e => kinds.set(e.kind, (kinds.get(e.kind) || []).concat(e)));
  const fold = (kind, list, words) => { const key = `${who}${at()}|${day}|${kind}`, on = unfolded.has(key); out.push(`<button type="button" class="wk-due1 wk-fold${kind === 'asks' ? ' wk-asks' : ''} ${kind === 'asks' ? (who === 'me' && list.every(e => M.has(e.job)) ? list[0].tone : 'mate') : ''}" aria-expanded="${on}" ${does('weekfold', key)}><b>${words}</b>${K.line(on ? 'up' : 'down', 22, 3)}</button>`, ...(on ? list.map(due) : [])); };
  const foldAsks = asks.length > (who === 'me' ? 3 : 1); l.filter(e => !(foldAsks && toAsk(e)) && !(e.type === 'event' && kinds.get(e.kind).length > 3)).forEach(e => out.push(due(e)));
  if (foldAsks) { const n = asks.length, v = asks.filter(e => e.job.kind === 'vote').length, yours = asks.filter(e => M.has(e.job)).length; fold('asks', asks, `${n} ${v === n ? (n > 1 ? 'votes' : 'vote') : v ? 'hearings and votes' : 'hearings'} to ask for${who !== 'me' && yours ? `, ${nb(`${yours} yours`)}` : ''}`); }
  kinds.forEach((list, kind) => { if (list.length > 3) fold(kind, list, esc(MANY[kind](list.length))); }); return out.join('');
}
// The same two words as everywhere (M.lateSays): the Capitol's deadline has passed, or a time of our own.
const behind = j => !K.isLate(j) ? '' : `<b>${M.isPast(j) ? 'Late' : 'Late by our own day'}.</b> `;
const by = (e, late) => `${late ? 'Until' : 'By'} ${M.dayOf(e.at) > M.dayOf(ds()[4].t) ? `${esc(M.date(e.at).split(' ')[0])} ` : ''}${clock(e.at)}`;
function due(e) {
  const b = M.bill(e.bill), name = `<span class="wk-name">${whole(b.name)}, ${nb(esc(e.bill))}</span>`, card = (cls, press, top, what) => `<button type="button" class="wk-due1 ${cls}" data-bills="${esc(e.bill)}" ${does(...press)}><b class="wk-when">${top}</b>${name}${what ? `<span>${what}</span>` : ''}</button>`, bill = ['leaf', 'bill', e.bill];
  if (e.type === 'event') return card(e.mate ? 'mate' : 'cap', bill, esc(e.head), esc(e.what || ''));
  if (e.type === 'filed') return card('done', bill, up(clock(e.at)), `${e.who === M.me() ? 'You' : esc(e.who)} filed testimony`);
  if (e.type === 'capitol') return card('cap', bill, by(e), `${M.asking(e.job) ? `Stops unless it gets a ${e.job.kind === 'vote' ? 'vote' : 'hearing'}${e.asked ? `. ${esc(M.askSays(b))}` : ''}` : 'The Capitol’s deadline'}${e.follow ? '. You follow it' : ''}`);
  const j = e.job, mine = M.has(j), d = j.done ? null : M.due(j), then = d && d.then != null ? `. The Capitol’s deadline is ${nb(M.dayOf(d.then) === M.dayOf(d.t) ? clock(d.then) : esc(M.when(d.then)))}` : '';
  const what = j.done ? `${mine ? '' : `${esc(M.who(j) || 'No lead')}, `}${mine ? esc(j.done) : esc(String(j.done).toLowerCase())}` : `${behind(j)}${mine ? esc(M.kind(j).title) : `${esc(M.holder(j) || 'No lead')}, ${FOR[j.kind]}`}${then}`;
  return card(j.done ? 'done' : e.tone, mine && !j.done && !j.soon ? ['job', j.id] : bill, j.done ? (j.at != null && M.dayOf(j.at) === M.dayOf(e.at) ? up(clock(j.at)) : esc(String(j.done))) : by(e, j.kind === 'late' || j.late), what);
}

// ---------- the days ----------
/** nothing in this week: why, and where to go. say is one sentence, go up to two ways on */
function nothing(x) {
  const w = at(), end = lastWeek().v, season = M.season(), h = M.hearings(), filtered = LIST.def('week').filters.some(f => x[f.key]), others = x.who !== 'all' && !x.coalition ? LIST.rows('week', { ...x, who: 'all' }).filter(r => !r.watch).length : 0, go = [];
  if (filtered) return { say: 'No hearing is like that.', go: [['Take the filters off', ['li-clear']]] };
  if (x.who === 'me' && !x.coalition && !W.any()) { const [say, ...ways] = W.nothing('week'); return { say, go: [ways.slice(0, 2), ways.slice(2)] }; }
  const next = h.find(y => weekend(y.at) > w && weekend(y.at) <= end && y.bills.some(n => M.bill(n) && (x.who === 'me' ? yoursIs(n) : oursIs(n) && (x.who !== 'coalitions' || helps().has(n)))));
  if (next) go.push([`The next one is ${M.date(next.at)}`, ['weekto', String(weekend(next.at))]]); if (others) go.push([`See everyone’s ${others}`, ['li-who', 'all']]);
  if (season.over && !h.length) return { say: season.opens ? `No hearings are on the calendar. The session opens ${M.date(season.opens)}.` : 'No hearings are on the calendar. The session is over.', go };
  return { say: w < 0 ? (x.who === 'me' ? 'No hearing was on a bill of yours.' : 'None of our bills had a hearing.') : !h.length ? 'No hearings are posted yet. They are usually posted a few days ahead.' : w > 0 ? 'Nothing is posted yet. Hearings are usually posted a few days ahead.' : x.who === 'all' ? 'None of our bills has a hearing.' : x.who === 'me' ? 'None of your bills has a hearing.' : 'None of your coalitions’ bills has a hearing.', go: go.length || w <= 0 ? go : [['See what is ahead', ['to', '#ahead']]] };
}
// What is due stands under its own day too, as one line: a day said "No hearing" while testimony was due that morning (round 2). The line opens all of it.
const dueOn = i => { const l = dues().v.filter(e => e.day === i && leftToDo([e])), n = l.length; return n ? `<button type="button" class="wk-duein" ${does('weekdue', i)}>${n} due${M.dayOnly(l[0].at) ? '' : `, ${n > 1 ? 'the first ' : ''}by ${tight(clock(l[0].at))}`}</button>` : ''; };
function days() {
  const teams = new Set(q().who !== 'all' ? LIST.rows('week', { ...q(), who: 'all' }).filter(r => !r.watch).map(r => r.day) : []);      // "No hearing" was read as nobody's
  const x = q(), w = at(), phone = APP.phone.matches, rows = LIST.rows('week', x), list = x.due ? dues().v : [], given = promises(), d5 = ds(), from = monday(w), whole5 = rows.length + given.length + list.length + d5.filter(d => d.event).length + [0, 1, 2, 3, 4].flatMap(i => mineOn(from + i)).length;
  const day = (d, i) => { const l = [...rows.filter(r => r.day === i).map(r => [r.at, hearing(r)]), ...given.filter(e => e.day === i).map(e => [e.at, promise(e)]), ...mineOn(from + i).map(e => [e.at, mineCard(e)])].sort((a, b) => a[0] - b[0]).map(y => y[1]), dl = list.filter(e => e.day === i), n = rows.some(r => r.day === i && !r.h.cancelled);
    return `<section class="wk-day${d.today ? ' on' : ''}" aria-labelledby="wd${i}" style="--d:${i + 1}">${d.today ? '<div class="wk-ground"></div>' : ''}<div class="wk-head"><h2 id="wd${i}">${d.name} ${d.n}</h2>${d.today ? '<span class="wk-tag">Today</span>' : ''}${d.off ? `<span class="wk-tag">${n ? 'No floor session' : 'Recess day'}</span>` : ''}</div><div class="wk-cell">${d.event ? dated(d) : ''}${l.join('') || (d.event || d.off || !whole5 ? '' : `<p class="wk-empty">${teams.has(i) ? x.who === 'me' ? 'None of yours' : 'None of these' : 'No hearing'}</p>`)}${x.due || w < 0 ? '' : dueOn(i)}</div>${x.due && (dl.length || !phone) ? `<div class="wk-cell due">${phone ? '<h3 tabindex="-1">Due</h3>' : dl.length ? `<h3>${d.name} ${d.n}</h3>` : ''}${folded(dl, i)}</div>` : ''}</section>`; };
  const end = weekendOf(from + 5), head = x.due && !phone ? `<h2 class="wk-duehead" tabindex="-1">${list.length ? dueSay(w) : w < 0 ? 'Nothing else happened with these bills' : 'Nothing is due'}</h2>` : '', empty = rows.length ? '' : (e => `<div class="wk-none"><p>${esc(e.say)}</p>${e.go.length ? `<div>${e.go.map(([say, press]) => `<button type="button" class="btn second small" ${does(...press)}>${esc(say)}${K.line('next', 24)}</button>`).join('')}</div>` : ''}</div>`)(nothing(x));
  dues();      // says in `reading` whether what happened could be read
  const first = isWeekend() && !w ? weekendOf(time.monday() - 2, true) : '', notes = [isWeekend() && !w && 'It is the weekend. These are the days from Monday.', (x.due || w < 0) && reading === 'fail' && 'What the Capitol did on these days could not be read just now.', x.due && reading === 'wait' && w < 0 && 'Getting that week', mineOf.failed && 'The dates in your plan could not be read just now.'].filter(Boolean).map(s => `<p class="wk-note">${s}</p>`).join('');
  if (!whole5) return `${first}${notes}${empty}${end}`;
  // On a phone today comes first. What has gone by stays within reach, under its own heading.
  const now = Math.max(0, d5.findIndex(d => d.today)), before = phone && !w && now ? d5.map((d, i) => i).filter(i => i < now && (rows.some(r => r.day === i) || list.some(e => e.day === i) || d5[i].event)) : [];
  return `${first}${notes}${empty}<div class="wk-in">${d5.map((d, i) => phone && !w && i < now ? '' : day(d, i)).join('')}${head}</div>${end}${before.length ? `<h2 class="wk-before">Earlier this week</h2><div class="wk-in">${before.map(i => day(d5[i], i)).join('')}</div>` : ''}`;
}
const dueSay = w => w < 0 ? 'What else happened' : dues().v.some(e => e.type === 'event') ? 'What is due, and what happened' : 'What is due';
// What is filed or done, or has happened, is not due any more: the number is what is left to do.
const leftToDo = l => l.filter(e => e.type === 'capitol' || e.type === 'job' && !e.job.done).length;
const bar = () => { const w = at(), l = dues().v, n = w < 0 ? l.length : leftToDo(l), unknown = /^(wait|fail)$/.test(reading), on = !!q().due, extra = [2, 1].find(i => mineOn(monday(w) + 4 + i).length) || 0;
  return `${asList() ? '' : `<button type="button" class="wk-due" aria-pressed="${on}" ${does('weekdue')}>${w < 0 ? 'What else happened' : 'What is due'} ${w < 0 && unknown ? '' : `<em>${n}</em>`}${on ? '<i class="li-x" aria-hidden="true">×</i>' : ''}</button>`}<div class="wk-step" role="group" aria-label="Which week">${w ? `<button type="button" class="wk-now" ${does('weekto', 0)}>This week</button>` : ''}<button type="button" class="wk-arrow" ${does('weekto', '-')} aria-label="The week before"${w <= firstWeek().v ? ' hidden' : ''}>${K.line('back', 28)}</button><b class="wk-span">${span(w, extra)}</b><button type="button" class="wk-arrow" ${does('weekto', '+')} aria-label="The week after"${w >= lastWeek().v ? ' hidden' : ''}>${K.line('next', 28)}</button></div>`; };

// ---------- the page ----------
function draw(el) {
  readMine(); const x = q(); if (x.coalition && x.who === 'me') APP.set({ q: { ...x, who: 'all' } });      // a coalition's bills are asked for whole, whoever leads them
  LIST.draw(el, 'week'); const m = own().lists?.week; if (m?.week) { delete m.week; saveMine(); }      // another day it opens on its own week
  const main = el.querySelector('.li-main'), list = asList(); if (!main.querySelector('.wk')) main.querySelector('.li-head').insertAdjacentHTML('afterend', '<div class="wk-go"></div><div class="wk"></div>');
  el.closest('.view').classList.toggle('as-list', list); const put = (s, h) => { const e = main.querySelector(s); if (e.was_ !== h) { e.innerHTML = h; e.was_ = h; } }; put('.wk-go', bar()); put('.wk', list ? '' : days());
}
const page = () => document.querySelector('#v-week'), focus = s => page()?.querySelector(s)?.focus({ preventScroll: true }), change = more => LIST.change('week', { ...q(), ...more });
Object.assign(APP.verbs, {
  weekto: v => { const was = at(), w = Math.max(firstWeek().v, Math.min(lastWeek().v, v === '+' ? was + 1 : v === '-' ? was - 1 : +v)); if (w === was) return; change({ week: w ? time.ymd(time.T(monday(w), 12)) : '' });
    if (!document.activeElement || document.activeElement === document.body) focus('.wk-arrow:not([hidden])'); APP.say(`${span(w)}. ${LIST.title('week', q())}`);
    if (!APP.calm.matches) page().querySelectorAll('.wk').forEach(e => e.animate([{ opacity: 0, transform: `translateX(${w > was ? 28 : -28}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: APP.EASE })); },
  // What was asked for is where the page goes on, for the keyboard as for the eye; closed again, it is the button.
  weekdue: i => { const day = i !== undefined && i !== ''; change({ due: q().due && !day ? '' : '1' }); const small = APP.phone.matches, h = q().due && page().querySelector(small ? `${day ? `[aria-labelledby=wd${i}] ` : ''}.wk-cell.due h3` : '.wk-duehead'); if (!h) return focus('.wk-due'); h.focus({ preventScroll: true }); h.scrollIntoView({ block: small ? 'nearest' : 'start', behavior: APP.calm.matches ? 'auto' : 'smooth' }); },
  // A deadline opens Ahead at its own line, where the bills that stop or must pass by then are named (round 2: it opened a list of dates without one bill).
  weekgate: id => { const who = q().who === 'me' && !q().coalition ? 'me' : 'all'; APP.to(`#ahead?who=${who}`); requestAnimationFrame(() => { const l = document.querySelector(`#v-ahead [data-do=togate][data-a="${CSS.escape(id)}"]`); if (l) { l.focus({ preventScroll: true }); l.scrollIntoView({ block: 'center' }); } }); },
  weekissue: () => { change({ cols: named(q()) ? '' : 'issue' }); focus('.li-main .u-open'); },
  weekas: v => { change({ as: v, sort: '' }); focus('.li-main .u-open'); },
  weekfold: k => { unfolded.has(k) ? unfolded.delete(k) : unfolded.add(k); APP.draw(); },
  // The same press as on the hearing's own page, with the same Undo; the person is left on the hearing.
  weekgo: async id => { if (await APP.change(() => A.going(M.hearing(id), true), { stay: true })) focus(asList() ? `.li-r[data-key="${CSS.escape(id)}"] .li-go` : `[data-hearing="${CSS.escape(id)}"] .wk-open`); },
  weekmonitor: () => APP.change(() => TWO.setOwn('showMonitor', v => !v, monitorOn() ? 'Hearings on bills we only monitor are hidden' : 'Hearings on bills we only monitor are shown'), { stay: true }),
});
APP.saves('weekgo'); APP.saves('weekmonitor');
APP.page('week', { of: 'week', name: () => 'Week', top: 'Week', draw, scroller: () => LIST.scroller('week') });

// ---------- a file for a phone's or Google's calendar (bill-46) ----------
// Made here, in the browser: nothing is sent, and nobody else sees it. A file is not a feed, so it says itself that times can change. The words are ours for ourselves, so no address of the public page.
const stamp = t => new Date(time.toMs(t)).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''), safe = s => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
/** the lines of one hearing: when testimony is due, while it still is, and the hearing itself. One hearing has one name in a calendar, so that a second file changes it and does not double it */
export function events(h, bills = h.bills.filter(oursIs)) {
  if (h.cancelled || over(h)) return []; const l = bills.length ? bills : h.bills, id = h.rows[0].id, b = M.bill(l[0]), what = `${b.name} (${l[0]})${l.length > 1 ? ` and ${l.length - 1} more` : ''}`, link = `${location.href.split('#')[0].split('?')[0]}${hash(h.id)}`, say = `${l.map(n => `${n} ${M.bill(n).name}`).join('\n')}\nTimes can change: check the bill before you go.\n${link}`;
  const one = (uid, t, mins, sum, desc, place, alarm) => ['BEGIN:VEVENT', `UID:${uid}@bills.hiphi.org`, `DTSTAMP:${stamp(M.now())}`, `DTSTART:${stamp(t)}`, `DTEND:${stamp(t + mins / 60)}`, `SUMMARY:${safe(sum)}`, `DESCRIPTION:${safe(desc)}`, ...(place ? [`LOCATION:${safe(place)}`] : []), `URL:${link}`, ...(alarm ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(sum)}`, `TRIGGER:${alarm}`, 'END:VALARM'] : []), 'END:VEVENT'];
  const testify = h.due > M.now() && l.some(n => M.bill(n).position != null && M.bill(n).position !== 'm' && !letter(n, h)?.filed && !M.noTestimony(n, h));
  return [...(testify ? one(`${id}-due`, h.due, 15, `Testimony due: ${what}`, say, '', '-PT2H') : []), ...one(`${id}-hearing`, h.at, 60, `Hearing: ${what}`, `${h.by.map(c => M.committee(c).full).join(' and ')}\n${say}`, `Hawaiʻi State Capitol, ${M.roomSay(h)}`, '')];
}
// A line of such a file is at most 75 bytes long; a longer one goes on in the next, after a space.
const fold = s => { const out = []; let l = ''; for (const c of s) { if (new TextEncoder().encode(l + c).length > (out.length ? 74 : 75)) { out.push(l); l = ''; } l += c; } return [...out, l].join('\r\n '); };
export const calendar = l => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HIPHI//Bill Tracker//EN', 'CALSCALE:GREGORIAN', ...l.flat(), 'END:VCALENDAR'].map(fold).join('\r\n');
// 'week': the hearings as Week shows them now; 'week:all' and 'week:coalitions': those, whoever looks.
const weekOf = id => /^week/.test(id || ''), whoseFile = id => id.split(':')[1] || LIST.q('week').who;
const forFile = id => weekOf(id) ? LIST.rows('week', id === 'week' ? LIST.q('week') : { who: whoseFile(id) }).filter(r => !r.watch && ahead(r)).map(r => [r.h, billsOf(r, id === 'week' ? q() : { who: whoseFile(id) })]) : [M.hearing(id)].filter(h => h && !h.cancelled && !over(h)).map(h => [h, undefined]);
U.panel('cal', id => { const l = forFile(id).map(([h, b]) => [h, events(h, b)]), dueToo = l.filter(x => x[1].some(s => /^UID:.*-due@/.test(s))).length, who = weekOf(id) ? whoseFile(id) : '', few = k => forFile(k).length;
  // Nothing of one's own: said as it is, with the hearings there are and whose they are.
  const ways = l.length || !who ? [] : [who !== 'coalitions' && LIST.def('week').offers('coalitions') && few('week:coalitions') && [`Your coalitions’ ${few('week:coalitions')}`, 'week:coalitions'], who !== 'all' && few('week:all') && [`Everyone’s ${few('week:all')}`, 'week:all']].filter(Boolean);
  const none = who === 'me' ? M.hearings().some(h => h.bills.some(n => M.bill(n) && yoursIs(n)) && weekend(h.at) === at()) ? `Your hearings ${inWords(at())} are over.` : `None of your bills has a hearing ${inWords(at())}.` : who === 'coalitions' ? 'None of your coalitions’ hearings is still to come.' : 'No hearing of this week is still to come.';
  return { title: weekOf(id) ? 'Put hearings in my calendar' : 'Put in my calendar', sub: l.length && who ? `${C.whose(who)} ${count(l.length, 'hearing', 'hearings')} ${inWords(at())}` : '', html: !l.length ? `<p>${who ? none : 'This hearing is over, or was called off.'}</p>${ways.length ? `<div class="wk-calways">${ways.map(([say, to]) => `<button type="button" class="btn second small" ${does('leaf', 'cal', to)}>${esc(say)}${K.line('next', 24)}</button>`).join('')}</div>` : ''}` : `<ul class="wk-cal">${l.map(([h]) => `<li><b>${esc(up(M.when(h.at)))}</b> ${esc(M.stopName(h.by))}, ${esc(M.roomSay(h))}</li>`).join('')}</ul><p>${dueToo ? `The file holds ${l.length === 1 ? 'the hearing' : `the ${l.length} hearings`} and ${dueToo === 1 ? 'the time its testimony is due' : `the ${dueToo} times testimony is due`}, with a reminder two hours before. ` : ''}Open it on your phone or laptop and your calendar takes it in.</p><p>Times can change, and the file does not follow them: check the bill before you go. If you see the team’s “HIPHI Hearings” calendar, they may be there already.</p>`,
    foot: l.length ? `<button type="button" class="btn main" ${does('weekfile', id)}>Save the file${K.line('next', 28)}</button>` : '' }; });
APP.verbs.weekfile = id => { const l = forFile(id), a = document.createElement('a'), name = weekOf(id) ? `hiphi-hearings-${time.ymd(time.T(Math.max(0, monday(at())), 12))}.ics` : `hiphi-hearing-${time.ymd(l[0]?.[0].at || 0)}.ics`; if (!l.length) return;
  a.href = URL.createObjectURL(new Blob([calendar(l.map(([h, b]) => events(h, b)))], { type: 'text/calendar;charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); APP.close(); APP.tell(`${count(l.length, 'hearing', 'hearings')} in ${name}`); };
