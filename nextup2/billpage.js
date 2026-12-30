// A bill's page: where it stands, whose move it is, and whether we have the votes. The same facts and words as its leaf,
// with room to see the whole road. (Prototype: billpage.js.)
import * as M from './m.js';
import * as AWAY from './awayui.js';
import { S } from '../staff6/data.js';
import { isDecision } from '../staff6/model.js';
import * as A from './act.js';
import * as F from './fetched.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as W from './words.js';
import { PAGE as P } from './page.js';
import { road, voteSay } from './road.js';
import { can } from './can.js';
import { pathFull, pathLine } from './path.js';
import { soon } from './soon.js';

const { esc, does, line, nb } = K;
const big = s => s.charAt(0).toUpperCase() + s.slice(1), cm = c => M.committee(c), who = p => p === M.me() ? 'You' : p;
const chev = '<svg class="bp-go" width="18" height="18" viewBox="0 0 32 32" aria-hidden="true"><path d="M12.500 8.500 20 16l-7.500 7.500" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// A link never leaves its chevron alone on a line.
const ends = t => { const w = String(t).split(' '), z = w.pop(); return `${w.length ? esc(w.join(' ')) + ' ' : ''}${nb(esc(z) + chev)}`; };
const link = (kind, id, text, cls) => `<button type="button" class="p-go ${cls || ''}" ${does('leaf', kind, id)}>${ends(text)}</button>`;
// A date never breaks between its day and its month.
const dated = t => esc(t).replace(/\b\w{3} \d+ \w+/g, x => nb(x)), tie = t => t.replace(/ and /g, ' and\u00a0');
// A chair the tracker does not have is said so, never an empty link.
const legName = id => { const l = id && M.legislator(id); return l ? link('legislator', l.id, l.name) : 'not listed yet'; };
const tell = n => `<button type="button" class="pg-link" ${does('bp-tell', n)}><i>${line('say', 24, 2.6)}</i>Tell the team</button>`;
// A long list shows its first part and a button for the rest.
const some = (key, l, max) => l.length > max + 1 && !K.open.has(key) ? l.slice(0, max) : l;
const moreBtn = (key, len, max) => len > max + 1 ? `<button type="button" class="bp-more" aria-expanded="${K.open.has(key)}" ${does('bp-more', key)}>${K.open.has(key) ? 'Show fewer' : `Show all ${len}`}${line('down', 24)}</button>` : '';
let was = null, opened = null;

// ---------- the name and what can be changed about it ----------
function head(n, b, pick) {
  const live = b.stage !== 'stopped', own = M.isLead(b), fol = M.follows(b), lead = b.leads.length ? M.leadSays(b) : 'Nobody leads';
  const pos = M.POSITION[b.position], down = line('down', 22, 3.2);
  return `<h1 class="d${b.name.length > 45 ? ' long' : ''}">${K.whole(b.name)} <span class="bp-num">${esc(n)}</span></h1><div class="bp-issue">${K.issueLine(n)}</div>${AWAY.billSay(n)}
    ${K.titleLine(n, 'bp-title')}
    <div class="bp-facts">${live ? `<button type="button" class="bp-ctl" data-key="pos" aria-expanded="${pick.side}" aria-label="${pos}, change our position" ${does('pickpos', n)}>${pos}${down}</button>` : `<span>${pos}</span>`}
    ${!live || !M.mayLead(b) ? `<span>${esc(lead)}</span>` : !b.leads.length && pick.free ? '' : `<button type="button" class="bp-ctl" data-key="lead" aria-expanded="${pick.lead}" aria-label="${esc(lead)}, change who leads" ${does('picklead', n)}>${esc(lead)}${down}</button>`}
    ${live && !own ? `${pick.lead || pick.free || !M.offersLead(b) ? '' : `<button type="button" class="bp-ctl" ${does('lead', n)}>${K.leadIt(b)}</button>`}<button type="button" class="bp-ctl" aria-pressed="${fol}" ${does('follow', n)}>${fol ? `Following${line('tick', 22, 3.4)}` : `Follow${line('plus', 22, 3.2)}`}</button>` : own ? '' : fol ? '<span>You follow it</span>' : ''}</div>`;
}

// ---------- the move ----------
// Where a bill stands when there is no hearing to speak of.
const still = M.stillSays, idleSince = M.idleSince;
const standing = (b, a) => still(b) || (b.stage === 'final' ? 'In its last talks' : b.stage === 'floor' ? `Waiting for the ${b.chamber} vote` : b.stage === 'governor' ? 'With the Governor' : b.stage === 'law' ? 'It is law'
  : a.promised || a.heard || (M.lost(b.number) ? 'Hearing cancelled' : b.asked || b.refused || M.differ(b) ? M.askSays(b) : M.noneYet(b)));
const sits = b => b.stage === 'second' && b.at.length ? `<ul class="bp-who">${b.at.map(c => `<li>${link('committee', c, cm(c).full)}<span>Chair, ${legName(cm(c).chairId)}</span></li>`).join('')}</ul>` : '';
const heard = h => `<button type="button" class="bp-heard" ${does('leaf', 'hearing', h.id)}><span class="d">${K.heardDay(h)}</span><span class="bp-hour">${K.heardAt(h)}${chev}</span></button>`;

function move(n, b) {
  const w = M.moveOf(n), j = w.job, a = M.answer(n), h = M.hearingsOf(n)[0];
  if (b.stage === 'law') return `<section class="bp-move capitol" aria-label="Where it stands"><h2 class="d">It is law</h2></section>`;
  if (w.tone === 'stopped') return `<section class="bp-move stopped" aria-label="Where it stands"><h2 class="d">${b.year < M.state().year ? `Stopped in ${b.year}` : 'Stopped this year'}</h2>${K.livesOn(n, true)}${b.why ? `<p>${dated(b.why)}</p>` : ''}</section>`;
  // We only monitor it: where it is, and that nothing is asked of anybody.
  if (w.tone === 'watch') return `<section class="bp-move watch" aria-label="Where it stands">${h ? heard(h) : `<h2 class="d">${esc(standing(b, a))}</h2>`}<p>${K.ONLY}</p>${sits(b)}</section>`;
  // Nobody leads it: that is the one thing to settle, so the names stand in the field itself. It is nobody's colour, so an outline.
  if (!b.leads.length && w.tone === 'capitol') return `<section class="bp-move nobody" aria-label="Nobody leads it"><h2 class="d">Nobody leads it</h2><p>${h ? `${K.heardDay(h)}, ${K.heardAt(h)}` : dated(still(b) || K.needs(n) || a.where)}</p>${K.choices(n, false, true)}</section>`;
  if (w.tone === 'capitol') {
    const need = h ? '' : K.needs(n), extra = [a.moved, !h && a.lost].filter(Boolean);
    return `<section class="bp-move capitol" aria-label="At the Capitol">${h ? heard(h) : `<h2 class="d">${esc(standing(b, a))}</h2>`}${extra.map(x => `<p>${esc(x)}</p>`).join('')}${K.promised(n)}${K.filed(n)}${need ? `<p>${dated(need)}</p>` : ''}${sits(b)}</section>`;
  }
  const d = M.due(j);
  // Not on my list, and mine to sign off all the same: the buttons are here.
  const signs = w.tone === 'mate' && /^(approve|second)$/.test(j.kind) && M.may(j) ? `<div class="bp-do">${K.main(j, 32).replace('btn main', 'btn second')}<button type="button" class="btn second" ${does('job', j.id)}>Read the testimony${line('next', 28)}</button></div>` : '';
  if (w.tone === 'mate') return `<section class="bp-move mate" aria-label="A teammate’s move"><h2 class="d">${esc(M.holder(j))} ${K.isDoing(j)}</h2><div class="bp-by">${K.page(d.t)}<p>${(M.asking(j) ? [`By ${M.when(d.t)}`] : K.times(j)).map((x, i) => i ? esc(x) : `<b>${esc(x)}</b>`).join('<br>')}${M.asking(j) && M.lost(n) ? `<br>${esc(M.lostSays(n))}` : ''}</p></div>${K.askedFor(n)}${K.sentIt(j)}${M.asking(j) || j.kind === 'no' ? K.promised(n) : ''}${signs}${K.nudge(j)}${K.help(j)}${K.askToo(j)}${K.filed(n)}</section>`;
  const chairs = M.asking(j) ? M.chairsTo(b, 'all').filter(Boolean) : [], k = M.kind(j), lost = M.asking(j) && M.lost(n) ? M.lostSays(n) : '';
  const by = j.kind === 'no' ? `Stops ${M.date(j.cap)}` : j.kind === 'check' ? `Heard ${M.when(j.start)}` : j.late ? `Until ${M.when(d.t)}` : `By ${M.when(d.t)}`, then = /^(check|no)$/.test(j.kind) ? '' : K.after(j, true);
  const read = `<button type="button" class="btn main" ${does('job', j.id)}>${j.kind === 'check' ? 'Answer it' : 'Read the testimony'}${line('next', 28)}</button>`;
  const act = j.kind === 'position' ? K.positions('position', n) : j.kind === 'assign' ? K.choices(n, false, true)
    : M.asking(j) && M.mailed(j.id) ? K.sent(j, '', 'all')
    : j.nodoc || j.kind === 'no' ? K.main(j, 32, 'all')
    : k.out && j.kind !== 'check' && !M.turned(j) ? `${K.main(j, 32, 'all')}<button type="button" class="btn second" ${does('finish', j.id)}>${esc(k.second)}${line('tick')}</button>` : read;
  return `<section class="bp-move ${M.toneOf(j)}${M.asking(j) ? ' ask' : ''}" aria-label="Your move"><h2 class="d">${k.title}</h2><div class="bp-by">${K.pic(M.seen(j))}<p><b>${by}</b>${then ? `<br>${then}` : ''}</p></div>${can.words && K.sinceLine(j) ? `<p><b>${esc(K.sinceLine(j))}</b></p>` : ''}${lost ? `<p>${esc(lost)}</p>` : ''}${j.kind === 'no' ? K.promised(n) : ''}${K.askedFor(n)}${chairs.length ? `<ul class="bp-chairs">${chairs.map(l => `<li>${link('legislator', l.id, l.name)}${l.phone ? `<span>${K.copy(l.phone, 'the phone number ' + l.phone, true)}</span>` : ''}</li>`).join('')}</ul>` : ''}${M.asking(j) ? `<div class="bp-wrote">${K.promised(n)}${chairs.length ? K.talkBtn(chairs[0].id, n) : ''}</div>` : ''}${K.withIt(j)}<div class="bp-do">${act}</div>${j.one ? K.sentIt(j) : ''}${K.filed(n)}</section>`;
}

// ---------- our testimony: none this time, or nobody has said ----------
// Beside the hearing. Saying there will be none is offered while nothing has been sent on.
const begun = (b, r) => (S.drafts?.[b.id] || []).some(d => d.committee === r.committee && d.status !== 'cancelled' && (d.status !== 'draft' || d.review_note) && !(isDecision(r) && d.hearing_id !== r.id && d.status !== 'filed'));
function ourWord(n, b) {
  const l = M.testimonyHearings(n), many = l.length > 1;
  const each = l.map(r => { const none = M.noTestimony(n, r), t = M.toT(r.scheduled_at), of = many ? ` <span>${esc(cm(r.committee).full)}, ${esc(M.date(t))}</span>` : '';
    if (none) return `<div class="bp-none-now"><p><b>No testimony this time.</b>${of} ${none.why ? `${esc(none.why)} ` : ''}<span class="nb">${esc(who(none.who))}, ${esc(M.day(none.at))}</span></p><div class="soft"><button type="button" ${does('nt-back', n, r.id)}>Write it after all</button></div></div>`;
    if (begun(b, r) || !K.mayNone(n)) return '';
    return K.noT.open === `${n}|${r.id}` ? K.noForm(n, r.id) : `<div class="soft"><button type="button" ${does('nt-open', n, r.id)}>No testimony this time${many ? `, ${esc(M.date(t))}` : ''}</button></div>`; }).join('');
  // A chair said no and the team has not been told on the bill: no job, and the button is here.
  const no = M.tellTeam().find(x => x.bill === n), told = no ? `<div class="bp-no"><p><b>${esc(M.askSays(b))}.</b> The team has not been told here.</p><div class="soft"><button type="button" ${does('tellno', n)}>Tell the team</button></div></div>` : '';
  return told + each + M.unsaid(n).map(j => `<div class="bp-unsaid"><p><b>Nobody has said whether our testimony went in.</b> <span>Its hearing was ${esc(M.date(j.start))}</span></p>${M.may(j) ? `<div class="bp-do"><button type="button" class="btn ${M.has(j) ? 'main' : 'second'}" ${does('finish', j.id)}>Yes, it went in${line('tick')}</button><button type="button" class="btn second" ${does('notfiled', j.id)}>No, it did not</button></div>` : ''}</div>`).join('');
}
const withWord = (html, word) => word ? html.replace(/<\/section>$/, `<div class="bp-word">${word}</div></section>`) : html;
const without = n => M.wentWithout(n).map(x => ({ at: x.at, who: '', text: `No testimony went in for this hearing (${cm(x.code).full})` }));

// ---------- the road ----------
const STATE = { done: 'done', now: 'here now', ahead: 'not yet', stopped: 'stopped here' };
const namesOf = s => s.kind === 'committee' ? s.codes.map((c, i) => link('committee', c, (i ? 'with ' : '') + tie(cm(c).name))).join(' ')
  : `<span>${s.kind === 'floor' ? `${s.chamber} vote` : s.kind === 'talks' ? 'Final talks' : s.kind === 'unassigned' ? `${s.chamber} committee` : s.kind === 'end' ? 'Stopped' : 'Governor'}</span>`;
function stop(n, b, s) {
  let say;
  const votes = s.votes && nb(voteSay(s.votes)), on = s.at != null && nb(esc(M.date(s.at)));
  if (s.state === 'done') say = [nb(`${K.tickOn(18)}${s.at != null ? esc(M.date(s.at)) : 'Passed'}`), votes, s.changed && 'With changes'];
  else if (s.state === 'stopped') say = [s.kind !== 'end' && 'Stopped here', s.how === 'deferred' && `Put on hold${on ? ` ${on}` : ''}`, s.kind === 'end' && s.why && dated(s.why)];
  else if (s.state === 'now' && s.kind !== 'committee' && still(b)) say = [`<b>${still(b)}</b>`];
  else if (s.kind === 'talks') say = [s.by && !(s.state === 'now' && idleSince(b)) && `Agree by ${nb(M.date(s.by))}`];
  else if (s.kind === 'governor') say = [s.state === 'now' && '<b>On the desk</b>'];
  else if (s.state === 'now') {
    const a = M.answer(n), h = s.h;
    const first = h ? K.heardDay(h) : s.kind === 'floor' ? 'Waiting for the vote' : s.how === 'deferred' ? `Put on hold${on ? ` ${on}` : ''}`
      : a.promised ? esc(a.promised) : s.heard != null ? `Heard ${nb(esc(M.date(s.heard)))}` : M.lost(n) ? 'Hearing cancelled' : s.kind === 'unassigned' ? 'Not assigned yet' : 'No hearing yet';
    say = [`<b>${first}</b>`, h && `${nb(M.time(h.at))}, ${nb(esc(M.roomSay(h)))}`, h && F.putOff(n, h) && F.PUT_OFF, s.by && !idleSince(b) && `${!b.at.length && /lateral/.test(b.gate?.id || '') ? 'Must reach its last committee by' : 'Must pass by'} ${nb(M.date(s.by))}`];
  } else say = [s.kind === 'unassigned' && 'Not assigned yet', s.by && nb(`By ${M.date(s.by)}`)];
  // Our own testimony to this committee, one press from here.
  const p = s.past && s.past.length ? s.past[0] : null;
  if (p) say.push(`<button type="button" class="bp-ours" ${does('leaf', 'past', K.letterKey(n, p))} aria-label="Our testimony to ${esc(cm(p[0]).full)}, ${esc(p[5])}">Our testimony${chev}</button>`);
  return `<li class="${s.state} ${s.kind}${s.state === 'now' && idleSince(b) ? ' idle' : ''}"${s.state === 'now' ? ' aria-current="step"' : ''}><p class="bp-stop">${namesOf(s)}<span class="sr">, ${STATE[s.state]}</span></p>${say.filter(Boolean).map(x => `<p>${x}</p>`).join('')}</li>`;
}
// A long road keeps what is still to come in one quiet field, so the stops behind it and the one it is at have room.
function roadOf(n, b) {
  if (b.unknown) return '<section class="bp-road"><h2 class="pg-h">The road</h2><p>The practice copy does not hold where it stands. The real tracker shows it at once.</p></section>';
  const l = road(n), rest = l.filter(s => s.state === 'ahead'), fold = l.length > 6 && rest.length > 1;
  const later = fold ? `<li class="ahead rest">${rest.map(s => `<p><b>${namesOf(s)}</b><span class="sr">, not yet</span>${s.by ? ` ${nb(`by ${M.date(s.by)}`)}` : ''}</p>`).join('')}</li>` : '';
  const twins = b.twins.filter(t => t.bill && M.bill(t.bill)).slice(0, 2).map(t => K.twin(t.bill)).join('');
  const long = l.length - (fold ? rest.length - 1 : 0) > 6;                              // more stops than one line holds
  return `<section class="bp-road"><h2 class="pg-h">The road</h2>${!soon.path && M.farSay(b) ? `<p class="bp-far">${esc(M.farSay(b))}</p>` : ''}<ol class="${[fold && 'many', long && 'long'].filter(Boolean).join(' ')}">${l.filter(s => !fold || s.state !== 'ahead').map(s => stop(n, b, s)).join('')}${later}</ol>${twins}</section>`;
}

// ---------- who decides next ----------
// Left out for a bill we only monitor and for one that is over.
function votes(n, b) {
  const h2 = '<h2 class="pg-h">Who decides next</h2>';
  if (b.position === 'm' || b.stage === 'stopped' || b.stage === 'law') return '';
  const d = M.deciders(n);
  if (!d) return still(b) ? '' : `<section class="bp-votes">${h2}<p class="bp-instead">${esc(b.stage === 'governor' ? 'The Governor' : M.answer(n).where)}.</p></section>`;
  // Until somebody's stand is known there is no count to show, only who they are.
  const c = P.count(n), f = M.callFirst(n), seen = new Set(), against = b.position < 0;
  let call = ''; const w = M.whose(n), asking = w.tone === 'yours' && M.asking(w.job), l = f && M.legislator(f.id);
  // While a hearing is still yours to ask for, the call to make is in the field at the top: one first step, not two.
  if (l && !asking) {
    const com = cm(f.code).name, v = f.stance ? f.stance.v : 0;
    call = `<div class="bp-call"><div><p class="bp-first">${link('legislator', f.id, `Call ${l.name} first`)}</p><p>${f.role === 'Chair' ? `Chairs ${esc(com)}` : f.role ? `Vice chair, ${esc(com)}` : `Sits on ${esc(com)}`}, ${v ? M.STANCE[v].toLowerCase() : 'stand unknown'}</p></div>${l.phone ? `<p class="bp-phone">${K.copy(l.phone, 'the phone number ' + l.phone, true)}</p>` : ''}${K.talkBtn(f.id, n)}</div>`;
  }
  // Somebody who sits on both stands once: where they are chair or vice chair, else in the first. Those nobody has asked fold away once they are many, so the known ones are what you read.
  const home = new Map(); d.groups.forEach(g => g.members.forEach(m => { const x = home.get(m.id); if (!x || (m.role && !x.role)) home.set(m.id, { code: g.code, role: m.role }); }));
  const sheet = d.groups.map(g => {
    const own = g.members.filter(m => home.get(m.id).code === g.code && !seen.has(m.id) && seen.add(m.id) && M.legislator(m.id)), key = `more:${n}|${g.code}`, quiet = own.filter(m => !m.role && !m.stance && P.just !== `${n}|${m.id}`), fold = quiet.length > 3, all = K.open.has(key), rows = fold && !all ? own.filter(m => !quiet.includes(m)) : own;
    if (!own.length) return '';
    const won = d.groups.length > 1 && b.position && !c.none ? g.members.filter(m => m.side === 'with').length : null, also = g.members.filter(m => home.get(m.id).code !== g.code && M.legislator(m.id));
    return `<h3>${link('committee', g.code, cm(g.code).full)}${won == null ? '' : `<span>${won} of ${g.members.length} with us</span>`}</h3>${rows.map(m => { const at = `${n}|${m.id}`; const who = `${link('legislator', m.id, M.legislator(m.id).name)}${m.role ? `<p>${m.role}</p>` : ''}`; if (APP.phone.matches && !m.stance) return K.standRow(who, n, m.id); return P.row(`${who}${P.just === at && M.stance(n, m.id) ? `<button type="button" class="bp-add" ${does('bp-said', n, m.id)}>${line('pen', 22, 2.6)}What did they say?</button>` : ''}`, n, m.id); }).join('')}${fold ? `<button type="button" class="bp-more" aria-expanded="${all}" ${does('bp-more', key)}>${all ? 'Show fewer' : `${quiet.length} more, not asked yet`}${line('down', 24)}</button>` : ''}${also.length ? `<p class="bp-both">${M.list(also.map(m => nb(esc(M.legislator(m.id).name))))} ${also.length === 1 ? 'sits' : 'sit'} here too</p>` : ''}`;
  }).join('');
  return `<section class="bp-votes">${c.none ? `${h2}<p class="bp-note">${c.rest}. Nobody knows yet where they stand.</p>` : `<h2 class="bp-count"><span class="d">${c.big} ${c.say}</span> <span>${c.rest}</span></h2>`}${against ? '<p class="bp-note">We oppose it, so a no is with us.</p>' : ''}${call}<div class="bp-sheet">${APP.phone.matches && c.none ? '' : P.heads('')}${sheet}</div></section>`;
}

// ---------- beside it: the team, the letters, who introduced it ----------
const teamOf = n => `<section class="bp-team"><h2 class="pg-h">The team</h2>${K.talkOf(n)}${K.sayBox(n)}</section>`;
function testOf(n, b) {
  const j = M.job(n), now = j && !M.asking(j) && j.kind !== 'position' && j.d ? j : null, past = K.pastOf(b);
  // Approved, on the real tracker: only what changed since the approval counts, not since this person last looked. The words are read for it, once.
  const filing = now && can.words && !M.DEMO && K.passed(now); if (filing && now.doc) W.glance(now.d);
  const ch = now && (!filing || W.sinceApproval(now.d)) && M.changes(now);
  const this_ = past.filter(p => p[4] || +p[1] >= M.state().year), old = past.filter(p => !this_.includes(p));
  const one = p => K.sheet(K.letterKey(n, p), p[4] ? 'Filed today' : p[5] || p[1], cm(p[0]).name, `${p[3] ? p[3] + ', ' : ''}${who(p[2])}`);
  const to = b.stage === 'second' && M.nextStop(b) && b.position && b.position !== 'm' ? M.nextStop(b).map(c => cm(c).name).join(' and ') : '';
  const next = !to ? '' : can.early ? `<button type="button" class="p-one-said" ${does('leaf', 'early', n)}><span>${b.early ? 'Draft saved' : 'Start it'}</span> <b>Next testimony</b> <span>${esc(to)}</span>${line('next', 24)}</button>` : `<p class="bp-later"><b>Next testimony:</b> ${esc(to)}. Made when a hearing is set.</p>`;
  // Like the rows under it, this one says which committee it goes to. No third text: whose move it is can take the whole width of a phone.
  const goes = now && soon.path && now.h ? M.head(n, now)[0][1].replace(/^(House|Senate) /, '') : '';
  const cur = now ? K.sheet(n + '|now', K.band(now).text.replace(/\.$/, '').replace(new RegExp(`^${M.me()}\\b`), 'You'), goes || 'The testimony now', '') : '';
  const diff = ch ? `<button type="button" class="bp-diff" ${does('bp-changes', n, now.id)}>${M.DEMO ? `${esc(ch.by)} changed ${ch.n} ${ch.n === 1 ? 'paragraph' : 'paragraphs'}` : `${ch.n} ${ch.n === 1 ? 'paragraph' : 'paragraphs'} changed since ${filing ? 'it was approved' : 'you last looked'}`}. <b>Show changes</b></button>` : '';
  return `<section class="bp-test"><h2 class="pg-h">Testimony</h2>${M.wentWithout(n).slice(0, 3).map(x => `<p class="bp-none">No testimony went in for this hearing: ${esc(cm(x.code).full)}, ${esc(M.date(x.at))}.</p>`).join('')}${cur || next || past.length ? `${cur || next || this_.length ? `<div class="p-said-list">${cur}${diff}${this_.map(one).join('')}${next}</div>` : ''}${old.length ? `<h3>Earlier years</h3><div class="p-said-list">${old.map(one).join('')}</div>` : ''}` : '<p class="bp-none">No testimony on this bill yet.</p>'}</section>`;
}
function fromOf(n, b) {
  const from = b.from.map(id => M.legislator(id)).filter(Boolean), names = from.length ? '' : b.introducers.join(', '), fk = `from:${n}`;
  return `${from.length || names ? `<section class="bp-from"><h2 class="pg-h">Introduced by</h2>${from.length ? `<div class="p-said-list">${some(fk, from, 4).map(l => `<button type="button" class="p-one-said" ${does('leaf', 'legislator', l.id)}><span></span><b>${esc(l.name)}</b> <span></span>${line('next', 24)}</button>`).join('')}</div>${moreBtn(fk, from.length, 4)}` : `<p class="bp-none">${esc(names)}</p>`}</section>` : ''}`;
}
const side = (n, b) => `${teamOf(n)}\n    ${testOf(n, b)}\n    ${fromOf(n, b)}`;

// The page under its head, in the order the work needs it (R-438). While a hearing is posted and we have a side, what goes into the testimony
// stands first; otherwise what to say comes first and the testimony already filed comes after the road.
function inOrder(n, b) {
  const live = b.stage !== 'stopped', say = live ? K.sayIt(n, '<h2 class="pg-h">Talking points</h2>') : '', who = votes(n, b);
  const tail = (first, team = '') => `<div class="pg-two bp-low"><div class="bp-main">${first}${foot(n, b)}</div><aside class="bp-side">${team}${fromOf(n, b)}</aside></div>`;
  if (live && b.stage !== 'law' && b.position && b.position !== 'm' && M.hearingsOf(n).length) return `<div class="bp-pair bp-low"><div class="bp-side">${testOf(n, b)}</div><div class="bp-main">${say}</div></div>
    <div class="bp-next bp-low"><div class="bp-side">${teamOf(n)}</div><div class="bp-main">${who}</div></div>${roadOf(n, b)}${tail('')}`;
  // With nothing to say and nobody to decide, a row of its own would leave the team beside a blank: it goes down beside the testimony.
  const bare = !say && !who, row = bare ? '' : `<div class="pg-two bp-low"><div class="bp-main">${say}${who}</div><aside class="bp-side">${teamOf(n)}</aside></div>`;
  return `${row}${roadOf(n, b)}${tail(`<div class="bp-side">${testOf(n, b)}</div>`, bare ? teamOf(n) : '')}`;
}

function history(n, b) {
  const got = F.history(b), key = `hist:${n}`, l = got === null ? null : without(n).length ? (got || []).concat(without(n)).sort((a, b) => b.at - a.at) : got;
  if (l === null) return '<p class="bp-none" role="status">Getting it</p>';
  if (!l || !l.length) return `<p class="bp-none">${l ? 'Nothing is written down yet.' : 'The history could not be read just now.'}</p>`;
  return `<dl class="p-hist">${some(key, l, 20).map(x => `<div><dt>${esc(big(M.dayOf(x.at) >= -1 ? M.when(x.at) : M.date(x.at)))}</dt><dd>${x.who ? `${esc(who(x.who))}: ` : ''}${esc(x.text)}</dd></div>`).join('')}</dl>${moreBtn(key, l.length, 20)}`;
}
function foot(n, b) {
  const notes = M.notesOn(n), over = b.stage === 'stopped';
  return `<div class="p-folds">${K.fold('notes:' + n, `Talks with legislators${notes.length ? `, ${notes.length}` : ''}`, () => `<div class="bp-notes">${over ? '' : K.talkBox('talk:' + n, { bill: n })}${K.notesOf(notes, 'bill') || (over ? '<p class="bp-none">No notes.</p>' : '')}</div>`)}${K.fold('history:' + n, 'History', () => history(n, b))}</div>
    ${!M.canDrop(n) ? '' : b.leads.some(p => p !== M.me()) ? `<div class="p-folds bp-drop">${K.fold('drop:' + n, 'Stop tracking this bill', () => `<p>${esc(M.list(b.leads.filter(p => p !== M.me())))} ${b.leads.filter(p => p !== M.me()).length > 1 ? 'lead' : 'leads'} it. It leaves everybody’s list.</p><button type="button" class="btn small second" ${does('untrack', n)}>Stop tracking it</button>`)}</div>` : `<p class="bp-six"><button type="button" class="p-line" ${does('untrack', n)}>Stop tracking this bill</button></p>`}`;
}

// The bill's own text and status page at the Capitol, in a tab of its own.
const text = raw => { const u = F.readUrl(raw); return u ? `<a class="p-go bp-text" href="${esc(u)}" target="_blank" rel="noopener">${nb('Read the bill' + chev)}<span class="sr">, opens in a new tab</span></a>` : ''; };

// ---------- a bill we do not track ----------
function untracked(el, n) {
  const f = F.outside(n), num = String(n).replace(/ of \d+$/, ''), old = f === undefined && M.bills().filter(b => b.num === num).sort((a, b) => b.year - a.year)[0]; was = 'new:' + n;
  if (!f) return P.draw(el, P.back('Bills'), `<div class="bp-new">${f === null ? `<h1 class="d">${esc(num)}</h1><p role="status">Looking for it</p>` : old ? `<h1 class="d long">There is no ${esc(num)} this session</h1><p>We worked on ${esc(old.number)}: ${esc(old.name)}.</p><button type="button" class="btn main" ${does('page', 'bill', old.number)}>Open ${esc(old.number)}${line('next', 28)}</button>` : `<h1 class="d long">There is no bill ${esc(num)} here</h1><p>Check the number, or look for a word from its title.</p><button type="button" class="btn main" ${does('go', 'bills')}>See all bills${line('next', 28)}</button>`}</div>`);
  const name = f.nickname || M.titled(f), cs = f.committee ? String(f.committee).split(/[\/,]/).map(x => x.trim()).filter(Boolean) : [];
  P.draw(el, P.back('Bills') + P.link(), `<div class="bp-new"><h1 class="d${name.length > 45 ? ' long' : ''}">${K.whole(name)} <span class="bp-num">${esc(num)}</span></h1>${f.description ? `<p class="bp-about">${esc(f.description)}</p>` : ''}<p>${cs.length ? `${esc(M.stopName(cs))}. ` : ''}We do not track it.</p><button type="button" class="btn main" ${does('track', n)}>Start tracking${line('plus', 28)}</button>${text(f)}</div>`);
}

APP.views.bill = { draw(el) {
  const n = APP.arg, b = M.bill(n); if (!b) return untracked(el, n);
  if (can.leads === false || !M.DEMO) F.billTalks(b);
  const w = M.whose(n), j = w.job, live = b.stage !== 'stopped', free = !b.leads.length && live && b.position !== 'm';
  const siding = K.open.has('pos:' + n) || (b.position == null && live && !(w.tone === 'yours' && j.kind === 'position')), inField = free && w.tone === 'capitol' && b.stage !== 'law', picking = !inField && (K.open.has('lead:' + n) || (free && !siding));
  // To ask a chair is the tallest card of all: on a phone the bill's progress stands over it in one line, and spelled out under it (R-450, B13).
  // On the phone what to do stands straight under the name; the rest about the bill comes after it.
  const all = head(n, b, { side: siding, lead: picking, free: inField }), cutAt = all.indexOf('</div>') + 6, top = all.slice(0, cutAt), rest = all.slice(cutAt);
  const card = withWord(move(n, b), ourWord(n, b)), tracked = was === 'new:' + n; was = n;
  P.draw(el, P.back('Bills') + P.link() + (live ? tell(n) : ''), `<div class="pg-two bp-top"><div class="bp-head">${top}${APP.phone.matches ? `${/^<section class="bp-move \w+ ask"/.test(card) ? `<div class="bp-at">${pathLine(n)}</div>` : ''}</div>${card}${pathFull(n)}<div class="bp-head">` : ''}${rest}${siding || picking ? `<div class="bp-pick">${K.choices(n, siding, picking)}</div>` : ''}${K.publicLine?.(n) || ''}<p class="bp-about">${b.about ? esc(b.about) + ' ' : ''}${text(b.raw)}</p></div>${APP.phone.matches ? '' : card}</div>
    ${APP.phone.matches ? '' : pathFull(n)}${soon.order ? inOrder(n, b) : `${roadOf(n, b)}<div class="pg-two bp-low"><div class="bp-main">${live ? K.sayIt(n, '<h2 class="pg-h">Talking points</h2>') : ''}${votes(n, b)}${foot(n, b)}</div><aside class="bp-side">${side(n, b)}</aside></div>`}`);
  K.foldTitle(el, n);
  // Opened from a link: the keyboard starts in the page, so it scrolls at once.
  if (!el.hidden && !APP.leafOpen && was !== opened && document.activeElement === document.body) { const h = el.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } opened = n;
  if (tracked) { const h = el.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  // What a teammate wrote is in front of you now, so it counts as read.
  if (!el.hidden && !APP.leafOpen && M.unread().some(t => t.bill === n)) queueMicrotask(() => A.seen(n));
} };
Object.assign(APP.verbs, {
  // From a stand just set: the note box, already set to that legislator.
  'bp-said': (n, id) => { K.open.add('notes:' + n); K.aim('talk:' + n, 'leg', id); APP.draw(); K.land(`[data-draft="${CSS.escape('talk:' + n)}"]`); },
  // The whole box comes into view, names and Send with it.
  'bp-tell': n => { const t = document.querySelector(`#v-bill [data-draft="${CSS.escape('say:' + n)}"]`); if (t) { t.focus({ preventScroll: true }); t.closest('.p-say').scrollIntoView({ block: 'nearest' }); } },
  'bp-more': key => { K.open.has(key) ? K.open.delete(key) : K.open.add(key); APP.draw(); const x = document.querySelector(`#v-bill [data-do=bp-more][data-a="${CSS.escape(key)}"]`); if (x) x.focus({ preventScroll: true }); },
  'bp-changes': (n, id) => { K.shown.add(id); APP.leaf('past', n + '|now'); },
});
