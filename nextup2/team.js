// Next Up 2: the team's day, and one teammate (R-451, SHAPE.md). The day: everything late or due today, whoever has it, in the order of the clock, each with a reminder and a way to take it over;
// beside it today's hearings with who goes, who is away, what waits to be read, and what went without testimony. A teammate: everything they have, so that somebody can cover for them.
import * as M from './m.js';
import * as A from './act.js';
import * as C from './count.js';
import * as U from './ui.js';
import * as AWAY from './awayui.js';
import { S } from '../staff6/data.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { back } from './lines.js';
import { button as nudge } from './nudge.js';
const { esc, does, line } = K, few = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, up = s => s[0].toUpperCase() + s.slice(1), way = () => { const b = back(); return b ? `<div class="ln-way">${b}</div>` : ''; };
/** how many are past the Capitol's deadline, and how many only behind our own day */
const lateSay = l => { const p = l.filter(M.isPast).length, b = l.filter(j => K.isLate(j) && !M.isPast(j)).length; return `${up([p && `${p} past the Capitol’s deadline`, b && `${b} late by our own day`].filter(Boolean).join(', '))}.`; };
const led = C.leads, page = b => `href="#bill/${esc(M.slug(b))}"`;
/** a card of Next Up can hold several bills, one email to one chair. Whoever covers sees each of them (R-440) */
const eachOf = j => [j, ...(j.more || [])], bill = j => `<a class="picture-name" ${page(j.bill)}><b>${esc(M.nameOf(j.bill))}</b>, <span class="nb">${esc(j.bill)}</span></a>`;
/** when it is due, and what is late said in words */
const clock = j => { const d = M.due(j); return M.dayOnly(d.t) ? up(M.day(d.t)) : M.dayOf(d.t) === 0 ? M.time(d.t) : M.when(d.t); };
const state = j => K.isLate(j) ? `<b class="team-late">${esc(M.lateSays(j, t => M.dayOf(t) ? M.when(t) : M.time(t)))}</b>` : M.closing(j) ? `<b class="team-late">${esc(M.left(j.cap))}</b>` : '';
// One word for both: somebody with too much to do is helped as well by giving a job to a third person.
const take = j => !M.has(j) && (M.canTake(j) || A.canGive(j)) ? `<button type="button" class="team-take" ${does('leaf', 'team-take', j.id)} aria-label="Take or give: ${esc(M.lowTitle(j))}, ${esc(j.bill)}">Take or give</button>` : '';
const open = j => `<button type="button" class="btn main small u-small picture-mine" ${does('job', j.id)}>Open it</button>`;
// Doing it yourself, giving it to somebody, handing over the bill: the same choices as everywhere (places.js, help).
U.panel('team-take', id => { const j = M.job(id); if (!j) return { title: 'This is done', html: '<p>Somebody has finished it since.</p>' }; if (M.has(j) && A.canGive(j)) return { title: 'Give it to somebody?', sub: `${M.nameOf(j.bill)}, ${j.bill}`, html: `<p class="team-now">${M.asking(j) || A.holds(j) ? `Only this ${M.asking(j) ? 'ask' : 'testimony'}.${M.isLead(j.b) ? ' You still lead the bill.' : ''}` : 'The whole bill goes to them, with everything on it.'}</p>${K.people('give', j.id, M.me(), AWAY.tileSay)}` };
  if (M.has(j)) return { title: 'This is with you now', sub: `${M.nameOf(j.bill)}, ${j.bill}`, html: `<button type="button" class="btn main" ${does('job', id)}>Open it${line('next', 28)}</button>` };
  // Given to somebody from here a moment ago: the panel answers with who has it now (round 1: it went on asking).
  const e = M.logOf().filter(x => x.kind === 'give' && x.job === id && x.tell && M.now() - x.at < .05).pop(); if (e && M.canUndo(e)) return { title: `${esc(e.tell.who)} has it`, sub: `${M.nameOf(j.bill)}, ${j.bill}`, html: `<p class="team-now">${esc(e.tell.who)} has not been told yet.</p>`, foot: `<button type="button" class="btn main" ${does('tellmate', id, e.tell.who)}>Tell ${esc(e.tell.who)}${line('next', 28)}</button><button type="button" class="btn second" ${does('undo', e.n)}>Undo</button>` };
  return { title: M.canTake(j) ? 'Take or give?' : 'Give it to somebody?', sub: `${M.nameOf(j.bill)}, ${j.bill}`, html: `<p class="team-now">${esc(M.holder(j) || 'Nobody')} ${K.isDoing(j)} by ${esc(M.when(M.due(j).t))}.</p>${K.askToo(j)}${K.help(j) || '<p>Only whoever leads the bill or an approver can take it over.</p>'}` }; });

// ---------- the team's day ----------
/** late, or due today, each once, whoever has it, by the clock alone: it is a day's timetable, and what is late says so in its own row (round 1: 9:30, 10:00, 1:10, 2:00, 11:00 read as a mistake) */
export const day = () => { const seen = new Set(); return [...M.behind(), ...M.dueToday()].filter(j => !seen.has(j.id) && seen.add(j.id)).sort((a, b) => M.due(a).t - M.due(b).t || M.order(a, b)); };
const dayRow = j => `<li data-j="${esc(j.id)}"${K.isLate(j) ? ' class="late"' : ''}><span class="team-t">${esc(clock(j))}</span><span class="picture-what">${bill(j)}<span class="picture-why"><b>${M.has(j) ? 'You' : esc(M.holder(j) || 'Nobody')}</b> ${M.has(j) ? `to ${esc(M.lowTitle(j))}`.replace(/^to (.)/, (_, c) => `: ${c}`).replace(/^: /, 'have to ') : K.isDoing(j)}${state(j) ? `. ${state(j)}` : ''}</span></span><span class="picture-do">${M.has(j) ? `${A.canGive(j) ? `<button type="button" class="team-take" ${does('leaf', 'team-take', j.id)} aria-label="Give: ${esc(M.lowTitle(j))}, ${esc(j.bill)}">Give</button>` : ''}${open(j)}` : `${take(j)}${nudge(j)}`}</span></li>`;
const hearing = ({ hearing: h, bills }) => { const n = bills.length, w = h.at > M.now() ? M.goSay(h) || M.nobodyYet() : M.goers(h).length ? M.list(M.goers(h)) : ''; return `<li><button type="button" class="team-h" ${does('page', 'hearing', h.id)}><b>${M.time(h.at)}</b><span>${esc(up(M.roomSay(h)))}, ${n === 1 ? esc(M.nameOf(bills[0])) : few(n, 'bill')}${w ? `<br><em>${esc(w)}</em>` : ''}</span></button></li>`; };
const told = (h, l, how) => l.length ? `<h2>${h}</h2><ul class="team-side">${l.map(x => `<li><a class="team-h" ${page(x.bill)}><b>${esc(up(M.day(x.at)))}</b><span>${esc(M.nameOf(x.bill))}, <span class="nb">${esc(x.bill)}</span><br><em>${esc(how(x))}</em></span></a></li>`).join('')}</ul>` : '';
APP.page('picture/team', { of: 'picture', name: () => 'The team’s day', draw: () => {
  const l = day(), late = l.filter(K.isLate).length, heard = M.week('all', 0).filter(e => e.type === 'hearing' && M.dayOf(e.at) === 0), read = M.letters('all').filter(r => /approve|second/.test(r.job.kind)), gone = M.missedLately(), unsaid = M.notKnown(), out = AWAY.teamSay();
  const none = M.noLead().length;
  return `${way()}<div class="picture team u-wide"><h1 class="d">${l.length ? `${few(l.length, 'thing')} ${l.length === 1 ? 'is' : 'are'} late or due today` : 'Nothing is due today'}</h1>${late ? `<p class="picture-sub">${lateSay(l)}</p>` : ''}
    <div class="picture-two"><section>${l.length ? `<ul class="picture-rows team-rows">${l.map(dayRow).join('')}</ul>` : '<p class="moved-none">Whoever has something due soon stands on Big Picture.</p>'}</section>
    <aside>${out}<h2>Hearings today</h2>${heard.length ? `<ul class="team-side">${heard.map(hearing).join('')}</ul>` : '<p class="moved-none">No hearing of ours today.</p>'}${told('No testimony went in', gone, x => `It ${x.how}`)}${told('Not known if it went in', unsaid, x => x.how)}
    ${read.length || none ? `<h2>Also waiting</h2><ul class="team-side">${read.length ? `<li><button type="button" class="team-h" ${does('to', '#bills/testimony?who=all&state=approve,second')}><b>${read.length}</b><span>${read.length === 1 ? 'testimony waits' : 'testimonies wait'} for approval</span></button></li>` : ''}${none ? `<li><button type="button" class="team-h" ${does('to', '#bills?who=all&lead=nobody')}><b>${none}</b><span>${none === 1 ? 'bill has' : 'bills have'} no lead</span></button></li>` : ''}</ul>` : ''}</aside></div></div>`;
} });

// ---------- writing to a teammate ----------
// The tracker keeps messages on bills, where the whole team can read them. So the one question is which bill; there the box stands open with the name in it.
U.panel('team-write', p => { const on = [...new Set(C.withYou(p).flatMap(eachOf).map(j => j.bill).concat(led(p).map(b => b.number)))].slice(0, 8); return { title: `Write to ${p}`, html: `<p>A message stands on a bill, where the whole team can read it. Which bill is it about?</p>${on.length ? `<ul class="u-rows team-which">${on.map(n => `<li data-n="${esc(n)}"><button type="button" ${does('team-writeon', n, p)}><b>${esc(M.nameOf(n))}, <span class="nb">${esc(n)}</span></b><span></span>${line('next', 24)}</button></li>`).join('')}</ul>` : ''}<p><button type="button" class="picture-go" ${does('to', '#bills?who=all')}>Another bill${line('next', 24)}</button></p>` }; });
APP.verbs['team-writeon'] = (n, p) => { const k = `say:${n}`; if (!new RegExp(`@${p}\\b`, 'i').test(K.drafts[k] || '')) K.drafts[k] = `@${p} ${K.drafts[k] || ''}`; APP.to(`#bill/${M.slug(n)}/messages`); };

// What somebody finished today, for an admin: from the tracker's own rows of who did what and when, so it is there for everybody's work. Closed, one line.
const today = (at, by, id) => at && by === id && M.dayOf(M.toT(at)) === 0 && M.toT(at) <= M.now() ? M.toT(at) : null;
const didToday = id => { const l = [], by = new Map(M.bills().map(b => [String(b.id), b])), add = (b, t, say) => { if (b && t != null) l.push({ b, t, say }); };
  Object.entries(S.drafts || {}).forEach(([k, ds]) => (ds || []).forEach(d => { const b = by.get(String(k)); add(b, today(d.submitted_at, d.submitted_by, id), 'sent for approval'); add(b, today(d.approved_at, d.approved_by, id), 'approved'); add(b, today(d.second_approved_at, d.second_approved_by, id), 'approved'); add(b, today(d.filed_at, d.filed_by, id), 'filed'); }));
  (S.chairAsks || []).concat(M.DEMO ? S.demoNotes || [] : []).filter(r => r.answer === 'asked').forEach(r => add(by.get(String(r.bill_id)), today(r.created_at, r.advocate_id, id), `asked ${M.legislator(String(r.legislator_id))?.name || 'the chair'}`)); return l.sort((a, b) => b.t - a.t); };
const doneSay = p => { const l = M.admin() ? didToday(M.idOf(p)) : []; return l.length ? `<details class="moved-fold team-done"><summary><b>${l.length}</b> done today${line('down', 24)}</summary><ul class="team-side">${l.map(x => `<li><a class="team-h" ${page(x.b.number)}><b>${esc(M.time(x.t))}</b><span>${esc(x.b.name)}, <span class="nb">${esc(x.b.number)}</span><br><em>${esc(up(x.say))}</em></span></a></li>`).join('')}</ul></details>` : ''; };

// ---------- one teammate ----------
const ROLES = [['can_approve', 'approves testimony'], ['is_reviewer', 'gives a second approval'], ['is_admin', 'is an admin']];
const card = (j, p, me) => { const l = eachOf(j); return `<li data-j="${esc(j.id)}"${K.isLate(j) ? ' class="late"' : ''}><span class="picture-what"><b class="team-what">${esc(M.kind(j).title)}</b><span class="picture-why">${state(j) || esc(up(M.dayOf(M.due(j).t) <= 0 ? `by ${clock(j)} today` : `by ${clock(j)}`))}</span>${l.map(x => `<span class="team-bill">${bill(x)}${l.length > 1 && !me ? take(x) : ''}</span>`).join('')}</span><span class="picture-do">${me ? open(j) : `${l.length > 1 ? '' : take(j)}${M.dueNow(j) || C.atRisk().some(r => r.job === j) ? nudge(j, p) : ''}`}</span></li>`; };
APP.page('teammate', { of: 'people', name: a => a, draw: (el, at) => {
  const p = at.a, me = p === M.me(), l = C.withYou(p), late = l.filter(K.isLate).length, k = led(p), roles = ROLES.filter(([x]) => M.personOf(p)?.[x]).map(x => x[1]), who = M.personOf(p)?.initials || p, on = l.flatMap(eachOf).length, unsaid = M.notKnown().filter(x => x.about(p) && !x.job.ids.includes(M.idOf(p)));
  return `${way()}<div class="picture team"><h1 class="d">${me ? 'You' : esc(p)}</h1><p class="picture-sub">${l.length ? `${few(l.length, 'job')}${on > l.length ? ` on ${on} bills` : ''}${late ? `, ${late} late` : ''}.` : `${up(K.freeSay(p))}.`} ${k.length ? `Leads <a class="picture-door" href="#bills?who=all&amp;lead=${esc(who)}">${few(k.length, 'bill')}</a>.` : 'Leads no bills.'}${roles.length ? ` ${up(M.list(roles))}.` : ''}</p>${me ? `<p><a class="picture-go" href="#next-up/all">All with you${line('next', 24)}</a></p>` : `<p><button type="button" class="picture-go" ${does('leaf', 'team-write', p)}>Write to ${esc(p)}${line('next', 24)}</button></p>${AWAY.section(M.idOf(p))}`}
    ${l.length ? `<ul class="picture-rows team-cards">${l.map(j => card(j, p, me)).join('')}</ul>` : ''}${told('Not known if it went in', unsaid, x => x.how)}${me ? '' : doneSay(p)}</div>`;
} });
