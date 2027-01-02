// A hearing's page (R-438, R-451): when and where, who goes, and three lines: our bills in it with how the testimony stands, the talking points with a box for what was heard, and who decides next.
// What was heard is saved as a message to the team on the bill, so nothing new is kept anywhere. From its menu an admin sends somebody there, and a wrong video link is put right.   #hearing/<id>, #hearing/<id>/points
import { S, DB } from '../staff6/data.js';
import { soon } from './soon.js';
import * as M from './m.js';
import * as A from './act.js';
import * as L from './lines.js';
import * as U from './ui.js';
import * as time from './time.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { saveStore } from './keep.js';
import { letter } from './week.js';
import { outcome } from './road.js';
import { reach, reachWords, leftOut, how } from './reach.js';
import { isDecision } from '../staff6/model.js';

const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s), MARK = 'At the hearing: ', FEW = 8, STAYS = 2;      // STAYS: hours after its beginning in which somebody can still be sent
const up = s => s.charAt(0).toUpperCase() + s.slice(1), link = (kind, id, words) => `<button type="button" class="p-go" ${does('leaf', kind, id)}>${words}</button>`, many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const POSITION = { 2: 'We strongly support it', 1.5: 'We support it with changes', 1: 'We support it', 0: 'We are neutral on it', '-1': 'We oppose it', '-2': 'We strongly oppose it' };
const open = new Set(), key = (h, n) => `heard:${h.id}:${n}`;
// From the day before until two days after, and always for whoever said they are going.
const near = h => { const d = M.dayOf(h.at); return d <= 1 && d >= -2 || M.goingTo(h).includes(M.idOf(M.me())); };

// ---------- who a message reaches ----------
// The button says what pressing it will do: a lead of a bill nobody follows must not leave believing the team knows.
const saveWords = l => !l.length ? 'Save' : `Save and tell ${l.length > 2 ? `${l.length} people` : M.list(l)}`;
const whoOf = (n, hid, v) => K.whoRow(n, v, p => does('heardname', `${n}|${hid}`, p));

// ---------- one bill ----------
// A committee can meet twice on a bill, or decide on a later day, and each is a hearing of its own: when this one has nothing, what was filed or is still to do
// with the same committee is said, with its own day, before anything says there is none.
const DOING = /^(write|fix|approve|second|file|late|check)$/;
const filed = (n, p, on) => `<p>Testimony filed by ${p.filer === M.me() ? 'you' : esc(p.filer)}${on}. ${link('past', K.letterKey(n, p), 'Read it').replace('p-go', 'p-go hd-open')}</p>`;
const doing = (j, x) => `<p>${x?.say ? esc(x.say) : K.does2(j)}${M.has(j) ? `. <button type="button" class="p-go hd-open" ${does('job', j.id)}>Open it</button>` : ''}</p>`;
function testimony(h, n) {
  const b = M.bill(n), rows = h.rows.filter(r => r.bill_id === b.raw.id), ids = rows.map(r => r.id), codes = rows.map(r => r.committee), jobs = M.jobsFor(n).filter(j => !j.done && DOING.test(j.kind));
  const own = b.past.find(x => ids.includes(x.h?.id)); if (own) return filed(n, own, `, ${K.nb(esc(M.when(own.t)))}`);
  const job = jobs.find(j => ids.includes(j.h?.id)); if (job) return doing(job, letter(n, h));
  if (M.noTestimony(n, h)) return '<p>No testimony from us this time</p>';
  const at = p => p.h ? time.toT(p.h.scheduled_at) : p.t;
  const before = b.past.filter(p => codes.includes(p[0]) && +p[1] === +M.state().year && at(p) <= h.at).sort((x, y) => at(y) - at(x))[0]; if (before) return filed(n, before, ` for ${esc(M.date(at(before)))}`);
  const open = jobs.find(j => codes.includes(j.h?.committee)); if (open) return doing(open);
  return h.at <= M.now() ? '<p>No testimony from us went in</p>' : b.position == null ? '' : '<p>Nobody writes testimony for it yet</p>';
}
// "For decision only" is each bill's own row's word: one sitting can hear some bills and only decide on others.
const deciding = (h, n) => h.rows.filter(r => r.bill_id === M.bill(n).raw.id).every(isDecision);
const heardOn = (h, n) => M.talk(n).filter(t => t.text.startsWith(MARK.trim()) && t.at >= h.at - 72 && t.at < h.at + 72);
function said(h, n, one) {
  const k = key(h, n), v = K.drafts[k] || '', l = heardOn(h, n), id = `hd-say-${n.replace(/\W/g, '')}`, to = reach(n, v);
  return `<div class="hd-say">${l.length ? `<ol class="p-tell">${l.map(t => `<li class="${t.who === M.me() ? 'own' : ''}"><p class="p-by">${esc(M.saidBy(t))}</p><p>${esc(t.text)}</p>${t.who === M.me() ? `<button type="button" class="p-back" ${does('untell', t.id)}>Take it back</button>` : ''}</li>`).join('')}</ol>` : ''}<label for="${id}">What did you hear${one ? '' : ` on ${esc(n)}`}?</label><p class="p-reach" id="${id}-to">${esc(reachWords(to))}</p><textarea id="${id}" rows="4" aria-describedby="${id}-to" data-draft="${esc(k)}">${esc(v)}</textarea>${whoOf(n, h.id, v)}<button type="button" class="btn second hd-save" ${does('heardsave', n, h.id)}>${esc(saveWords(to.gets))}</button></div>`;
}
// ---------- the lines ----------
const oursIn = h => { const l = h.bills.filter(n => M.bill(n)), rank = n => M.bill(n).position === 'm' ? 1 : 0; return { all: l.sort((a, b) => rank(a) - rank(b)), full: h.cancelled ? [] : l.filter(n => !rank(n)), watched: h.cancelled ? l : l.filter(rank) }; };
const onlyDecides = (h, all) => all.length ? all.every(n => deciding(h, n)) : h.decision;
const nameOf = n => `<h3 tabindex="-1">${link('bill', n, K.named(n))}</h3>`;
function billsLine(h) {
  const { all, full, watched } = oursIn(h), mixed = !onlyDecides(h, all);
  return full.map(n => { const b = M.bill(n), o = h.at <= M.now() ? outcome(h, n) : ''; return `<section class="hd-bill" data-bill="${esc(n)}" aria-label="${esc(b.name)}, ${esc(n)}">${nameOf(n)}${o ? `<p class="hd-did">${esc(o)}</p>` : ''}<p>${POSITION[b.position] || 'We have not chosen our position'}${mixed && deciding(h, n) ? '. For decision only' : ''}</p>${testimony(h, n)}</section>`; }).join('')
    + watched.map(n => `<p class="hd-watch">${link('bill', n, K.named(n))}${h.cancelled ? '' : `<span>We only monitor it${mixed && deciding(h, n) ? '. For decision only' : ''}</span>`}</p>`).join('') + (all.length ? '' : '<p>None of our bills are in this hearing.</p>');
}
// In the room: what we say on each bill, and under it what was heard. Many bills: their numbers lead to each.
function pointsLine(h) {
  const { full } = oursIn(h); if (!full.length) return '<p>We have no position on a bill in this hearing.</p>';
  return `${full.length > 1 ? `<div class="hd-jump" role="group" aria-label="Our bills in this hearing">${full.map(n => `<button type="button" ${does('heardjump', n)}>${esc(n)}<span class="sr">, ${esc(M.bill(n).name)}</span></button>`).join('')}</div>` : ''}${full.map(n => `<section class="hd-bill" data-bill="${esc(n)}" aria-label="${esc(M.bill(n).name)}, ${esc(n)}">${nameOf(n)}<p>${POSITION[M.bill(n).position] || 'We have not chosen our position'}</p>${K.sayIt(n, '') || '<p>No talking points yet</p>'}${near(h) || heardOn(h, n).length ? said(h, n, full.length === 1) : ''}</section>`).join('')}`;
}
// ---------- who decides: each member once, the chair first, with where they stand on our bills in this hearing ----------
// For is yes or leaning yes, against is no or leaning no, as somebody of ours wrote it down. Only bills we have a position on are counted.
const counted = h => oursIn(h).full.filter(n => M.bill(n).position != null), standsOf = (h, id) => { const v = counted(h).map(n => M.stance(n, id)?.v || 0); return { yes: v.filter(x => x > 0).length, no: v.filter(x => x < 0).length }; };
const members = h => { const seen = new Set(); return h.by.map(c => { const x = M.committee(c), rank = id => x.chairId === id ? 0 : x.vice === id ? 1 : 2; return { c, x, l: [...new Set([x.chairId, x.vice, ...x.members])].filter(id => id != null && M.legislator(id) && !seen.has(id) && seen.add(id)).map(id => ({ id, rank: rank(id) })).sort((a, b) => a.rank - b.rank) }; }); };
const tally = s => [s.yes ? `for ${s.yes}` : '', s.no ? `against ${s.no}` : ''].filter(Boolean).join(', ');
const decidesSay = h => { const l = members(h).flatMap(g => g.l), known = l.filter(m => { const s = standsOf(h, m.id); return s.yes || s.no; }), chairs = h.by.map(c => M.legislator(M.committee(c).chairId)?.name).filter(Boolean), of = known.length ? `We know where ${known.length} of ${l.length} stand` : 'Nobody has written down where they stand'; return !l.length ? 'The tracker has no list of its members' : `${chairs.length ? `${M.list(chairs)} ${chairs.length > 1 ? 'chair' : 'chairs'} it. ` : ''}${of}`; };
function decidesLine(h) {
  const bills = counted(h), groups = members(h), n = groups.reduce((t, g) => t + g.l.length, 0), all = open.has(`all:${h.id}`) || n <= FEW + 1; let left = all ? Infinity : FEW;
  const who = m => { const s = standsOf(h, m.id), t = tally(s), k = `${h.id}|${m.id}`, on = open.has(k), l = M.legislator(m.id);
    return `<li class="hd-member"><div><a class="hd-leg" href="#legislator" ${does('leaf', 'legislator', m.id)}>${esc(l.name)}</a><span>${['Chair', 'Vice chair', ''][m.rank]}</span></div>${bills.length ? `<button type="button" class="hd-stand" aria-expanded="${on}" ${does('heardfold', k)}><span>${t ? `On our bills: <b>${t}</b>` : 'Not known'}</span><span class="sr">, where ${esc(l.name)} stands</span>${line(on ? 'up' : 'down', 22)}</button>` : ''}${on ? bills.map(b => { const v = M.stance(b, m.id)?.v || 0; return `<div class="hd-five"><p>${K.named(b)}</p><div role="group" aria-label="Where ${esc(l.name)} stands on ${esc(b)}">${[2, 1, 0, -1, -2].map(x => `<button type="button" aria-pressed="${x === v}" ${does('heardstance', `${b}|${m.id}`, x)}>${M.STANCE[x]}</button>`).join('')}</div></div>`; }).join('') : ''}</li>`; };
  const chair = g => { const l = M.legislator(g.x.chairId); return l ? `<p class="hd-call">${l.phone ? `<a href="tel:${esc(String(l.phone).replace(/[^\d+]/g, ''))}">${esc(l.phone)}</a>` : ''}${l.email ? `<a href="mailto:${esc(l.email)}">${esc(l.email)}</a>` : ''}<button type="button" class="btn second small" ${does('talkto', g.x.chairId, `on:${oursIn(h).all.join(',')}`)}>Write down a talk</button></p>` : ''; };
  // Two committees that sit together share members: each stands once, under the first. The second says so, with its chair and vice chair by name; "no list" is only for a committee that has none.
  const also = g => { const here = new Set(g.l.map(m => m.id)), up = [...new Set([g.x.chairId, g.x.vice, ...g.x.members])].filter(id => id != null && M.legislator(id) && !here.has(id)), lead = [[g.x.chairId, 'chairs it'], [g.x.vice, 'is vice chair']].filter(([id]) => up.includes(id)), rest = up.length - lead.length, name = id => `<a class="hd-leg" href="#legislator" ${does('leaf', 'legislator', id)}>${esc(M.legislator(id).name)}</a>`;
    return !g.l.length && !up.length ? '<p>The tracker has no list of its members.</p>' : !up.length ? '' : `<p class="hd-also">${lead.map(([id, say]) => `${name(id)} ${say}`).join(', ')}${lead.length ? '. ' : ''}${rest ? `${g.l.length ? `${rest} more ${rest === 1 ? 'member is' : 'members are'}` : rest === 1 ? 'The other member is' : `The other ${rest} are`} in the list above.` : lead.length > 1 ? 'Both are in the list above.' : 'They are in the list above.'}</p>`; };
  return `${n && bills.length && !groups.some(g => g.l.some(m => tally(standsOf(h, m.id)))) ? '<p>No one has recorded where they stand on these bills.</p>' : ''}${groups.map(g => { const l = g.l.slice(0, left); left -= l.length; return `<section class="hd-group"><h3>${link('committee', g.c, esc(g.x.full))}</h3>${chair(g)}${l.length ? `<ul class="hd-members">${l.map(who).join('')}</ul>` : ''}${also(g)}</section>`; }).join('')}${all ? '' : `<button type="button" class="btn second small hd-all" ${does('heardall', h.id)}>Show all ${n}${line('down', 22)}</button>`}`;
}

// ---------- the page ----------
function clock(h) {
  const d = M.dayOf(h.at); if (h.at > M.now()) return d < 1 ? `It starts in ${M.left(h.at).replace(/ left$/, '')}` : d === 1 ? 'That is tomorrow' : `That is in ${d} days`;
  return M.now() - h.at < 3 ? `It began at ${M.time(h.at)}` : d === 0 ? 'It is over' : d === -1 ? 'It was yesterday' : `It was ${-d} days ago`;
}
const dueSay = (h, full) => { if (h.at <= M.now() || !full.length) return ''; if (onlyDecides(h, full)) return 'For decision only'; const l = full.filter(n => M.bill(n).position != null), sent = l.filter(n => M.letterIn(n, h)).length, none = l.filter(n => !M.letterIn(n, h) && M.noTestimony(n, h)).length; return !l.length ? '' : sent && sent + none === l.length ? 'Our testimony is filed' : h.due > M.now() ? `Testimony is due ${M.when(h.due)}` : 'The deadline for testimony has passed. It is accepted until the hearing starts'; };
const gone = (title, words, button) => `<div class="pg-lost"><h1 class="d">${esc(title)}</h1>${words ? `<p>${esc(words)}</p>` : ''}${button}</div>`;
const toWeek = `<button type="button" class="btn main" ${does('go', 'week')}>Open Week${line('next', 28)}</button>`;
// An address can outlive its hearing: it was called off, or moved, and the new one has another address.
function missing(id) {
  const m = id.match(/^(.*?)-(\d{7,})/), at = m && time.toT(+m[2] * 6e4), moved = m && M.state().hearings.find(h => !h.cancelled && h.was && h.by.join('-') === m[1] && Math.abs(h.was.at - at) < .02);
  return moved ? gone('This hearing was moved', `It is now ${M.date(moved.at)}, ${M.time(moved.at)}, ${M.roomSay(moved)}.`, `<button type="button" class="btn main" ${does('athearing', moved.id)}>Open it${line('next', 28)}</button>`) : gone('That hearing is not on the calendar', '', toWeek);
}
function draw(el, at) {
  const id = at.a, h = M.hearing(id) || M.hearing(`${id}-off`); if (!h) return `<div class="ln-page"><div class="ln-way">${L.back()}</div>${missing(id)}</div>`;
  APP.otherSitting(h.id); const { all, full, watched } = oursIn(h), over = h.at <= M.now(), date = `${M.dayOf(h.at) === 0 ? 'Today, ' : ''}${M.date(h.at)}, ${M.time(h.at)}`, points = full.reduce((n, b) => n + M.pointsOn(b).list.length, 0), notes = full.reduce((n, b) => n + heardOn(h, b).length, 0), only = onlyDecides(h, all);
  const live = !h.cancelled && h.stream && K.web(h.stream.url), out = (href, words, icon, cls = '') => `<a class="btn second small ${cls}" href="${esc(href)}" target="_blank" rel="noopener">${esc(words)}<span class="sr">, opens in a new tab</span>${line(icon, 22)}</a>`;
  const say = h.cancelled ? `<b>${M.stillOn(h) && !over ? 'Our bills were taken off this hearing, which still takes place.' : 'This hearing was called off.'}</b> It was <s>${esc(date)}</s>, ${esc(M.roomSay(h))}.` : `<b>${esc(date)}, ${esc(M.roomSay(h))}.</b> ${[clock(h), over && only ? 'For decision only' : dueSay(h, full), h.was ? M.movedFrom(h) : ''].filter(Boolean).map(x => `${esc(x)}.`).join(' ')}`;
  const lines = [{ key: 'bills', name: all.length === 1 ? 'Our bill' : 'Our bills', say: () => all.length === 1 && full.length ? `${M.bill(all[0]).name}. ${plain(testimony(h, all[0]))}`.replace(/\. $/, '') : full.length ? `${short(full)}${watched.length ? `. ${watched.length} more we only monitor` : ''}` : watched.length === 1 && !h.cancelled ? `${M.bill(watched[0]).name}. We only monitor it` : watched.length ? `${short(watched)}${h.cancelled ? '' : `. We only monitor ${watched.length === 2 ? 'both' : 'them'}`}` : 'None in this hearing', draw: () => billsLine(h) },
    ...(h.cancelled || !full.length ? [] : [{ key: 'points', name: near(h) ? 'Talking points and notes' : 'Talking points', say: () => [points ? many(points, 'point', 'points') : 'None yet', notes ? many(notes, 'note from the room', 'notes from the room') : near(h) ? 'What did you hear?' : ''].filter(Boolean).join('. '), draw: () => pointsLine(h) }]),
    ...(h.cancelled ? [] : [{ key: 'decides', name: M.now() - h.at < 3 ? 'Who decides next' : 'Who decided', say: () => decidesSay(h), draw: () => decidesLine(h) }])];
  L.page(el, { kind: 'hearing', a: id, name: M.stopName(h.by), html: say.replace(/(\d) ([AP]M)\b/g, '$1&nbsp;$2'), first: near(h) && over ? 'points' : 'bills', lines, job: h.cancelled || M.now() - h.at >= 3 ? '' : `<div class="hd-going">${K.going(h, { verb: 'heardgoing' })}</div>`,
    facts: [live ? out(h.stream.url, h.stream.label, 'play', 'hd-live') : '', K.web(h.notice) ? out(h.notice, 'The Capitol’s notice', 'out') : '', h.cancelled ? '' : U.menu(`hearing:${h.id}`, 'This hearing', () => moreLines(h), { small: true })].filter(Boolean) });
}
const plain = x => { const t = document.createElement('template'); t.innerHTML = x; t.content.querySelectorAll('button,svg').forEach(e => e.remove()); return t.content.textContent.replace(/\s+/g, ' ').replace(/[ .]+$/, '').trim(); }, short = l => { const n = l.map(b => M.bill(b).name); return n.length > 3 ? `${n.slice(0, 2).join(', ')} and ${n.length - 2} more` : M.list(n); };
const moreLines = h => [{ say: 'Send someone', press: ['leaf', 'hearingsend', h.id], admin: true, on: M.now() - h.at < STAYS }, { say: 'Put in my calendar', press: ['leaf', 'cal', h.id], on: h.at > M.now() }, { say: h.stream ? 'Wrong video link' : 'Add the video link', press: ['leaf', 'hearingvideo', h.id], on: true }].filter(x => x.on);

// ---------- an admin sends somebody, or takes them off (home-20, bill-40) ----------
// Somebody is marked on one of the hearing's rows, and going means marked on any of them: the database sends a message for every row an admin puts a teammate on, so it is one row, that of the bill we care most about.
const rowFor = h => { const n = oursIn(h).full[0]; return h.rows.find(r => n && r.bill_id === M.bill(n).raw.id) || h.rows[0]; };
const which = h => `${M.dayOf(h.at) === 0 ? 'today' : M.date(h.at)}, ${M.time(h.at)}, ${M.roomSay(h)}`, told = p => how(p, 'hearing_assigned', 'hearing'), attend = async (rows, on, id) => { await A.each(rows, r => DB.attend(r, on, id), r => DB.attend(r, !on, id)); saveStore(); };
const send = (h, p) => { const id = M.idOf(p), row = rowFor(h).id, by = told(p); return attend([row], true, id).then(() => ({ on: `att:${h.id}:${id}`, say: `${p} is going: ${which(h)}. ${by ? `They are told ${by}` : 'Their alerts for this are off, so nobody tells them'}`, // The message that they go is on its way by then: taken back, they are told as Take off tells them, or they would come for nothing (round 2).
    back: async () => { await attend([row], false, id); const n = offBill(h), m = by ? await tellOff(h, p) : null; if (by) setTimeout(() => APP.tell(`${p} is off it again. ${m ? `A message on ${n} tells them` : 'The message may already have gone, so say it yourself'}`)); } })); };
// The database tells only whoever is put on a hearing. Whoever is taken off again before it is told by a message that names them, on the bill they were put on: they would come for nothing otherwise.
const offBill = h => h.at > M.now() ? oursIn(h).full[0] || null : null, chats = p => how(p, 'chat');
const tellOff = async (h, p) => { const n = offBill(h); return n && chats(p) ? A.tell(n, `@${p} you do not need to go to this hearing any more: ${M.stopName(h.by)}, ${M.date(h.at)}, ${M.time(h.at)}`).catch(() => null) : null; };
const takeOff = async (h, p) => { const id = M.idOf(p), rows = M.sittingRows(h).filter(r => (S.attend?.[r.id] || []).includes(id)).map(r => r.id), by = told(p), n = offBill(h); await attend(rows, false, id);
  const m = await tellOff(h, p);
  return { on: `att:${h.id}:${id}`, say: `${p} is off the hearing ${which(h)}${m ? `. A message on ${n} tells them` : h.at > M.now() ? '. Nobody tells them, so say it yourself' : ''}`, back: async () => { await attend(rows, true, id); if (m) await A.untell(m.message).catch(() => {}); if (by) setTimeout(() => APP.tell(`${p} is going again, and is told ${by}`)); } }; };
U.panel('hearingsend', id => {
  const h = M.hearing(id); if (!h || !M.admin() || h.cancelled || M.now() - h.at >= STAYS) return null; const going = M.goingTo(h).filter(i => i !== M.meId()).map(M.nameOfId).filter(p => p && p !== 'Someone'), leads = p => oursIn(h).full.filter(n => M.bill(n).leads.includes(p)), rest = M.people().filter(p => p !== M.me() && !going.includes(p)).sort((a, b) => leads(b).length - leads(a).length || a.localeCompare(b));
  // How they hear of it is said once, and beside a name only where it is another way.
  const ways = rest.map(told), usual = ways.slice().sort((a, b) => ways.filter(x => x === b).length - ways.filter(x => x === a).length)[0], way = x => x ? `told ${x}` : 'not told: these alerts are off for them';
  const row = (p, words, act) => `<li><div><b>${esc(p)}</b>${words ? `<span>${esc(words)}</span>` : ''}</div>${act}</li>`;
  return { title: 'Send someone', sub: `${M.stopName(h.by)}, ${which(h)}`, html: `${going.length ? `<h3>Going</h3>${offBill(h) ? `<p>Whoever you take off is told by a message on ${esc(offBill(h))}.</p>` : ''}<ul class="hd-send">${going.map(p => row(p, '', `<button type="button" class="btn second small" ${does('heardoff', h.id, p)}>Take off<span class="sr"> ${esc(p)}</span></button>`)).join('')}</ul><h3>Not going yet</h3>` : ''}${rest.length ? `<p>Whoever you send is ${way(usual)}.</p><ul class="hd-send">${rest.map(p => { const l = leads(p); return row(p, [l.length ? `Leads ${l.length > 2 ? `${l.length} of these bills` : M.list(l)}` : '', told(p) === usual ? '' : up(way(told(p)))].filter(Boolean).join('. '), `<button type="button" class="btn second small" ${does('heardsend', h.id, p)}>Send<span class="sr"> ${esc(p)}</span></button>`); }).join('')}</ul>` : '<p>Everyone on the team is already going to this hearing.</p>'}` };
});

// ---------- the right video (bill-38) ----------
const VIDEO = /^https:\/\/([\w-]+\.)*(youtube\.com|youtu\.be|olelo\.org|capitol\.hawaii\.gov)(\/|$)/i, NOT = 'Use a https link from YouTube, ʻŌlelo or the Capitol.';
const setVideo = async (h, url) => { if (url && !VIDEO.test(url)) throw Object.assign(new Error(NOT), { plain: true }); const was = h.rows.map(r => [r.id, r.stream_url || '']); if (was.every(x => x[1] === url)) return null;
  await A.each(was, x => DB.setHearingStream(x[0], url), x => DB.setHearingStream(...x)); return { on: `video:${h.id}`, say: url ? 'The video link is changed, for everybody' : 'The hearing has the chamber’s own channel again', back: () => A.each(was, x => DB.setHearingStream(...x), x => DB.setHearingStream(x[0], url)) }; };
U.panel('hearingvideo', id => { const h = M.hearing(id); if (!h || h.cancelled) return null; return { title: h.stream ? 'Wrong video link' : 'Add the video link', sub: `${M.stopName(h.by)}, ${which(h)}`, html: U.form(`video:${h.id}`, { ask: [{ key: 'url', label: 'The link to this hearing’s video', kind: 'link', value: h.rows.find(r => r.stream_url)?.stream_url || '', note: `${NOT} Leave it empty for the chamber’s own channel.` }], send: 'Save the link', save: v => setVideo(h, String(v.url || '').trim()), then: () => APP.close() }) }; });

if (soon.hearing) {
  K.heardBtn = h => !h.cancelled && near(h) ? `<button type="button" class="btn second hd-go" ${does('athearing', h.id)}>At the hearing${line('next', 28)}</button>` : '';
  const back = s => $(`#v-hearing ${s}`)?.focus({ preventScroll: true });
  Object.assign(APP.verbs, {
    athearing: id => APP.open('hearing', id),
    heardfold: k => { open.has(k) ? open.delete(k) : open.add(k); APP.draw(); }, heardall: id => { open.add(`all:${id}`); APP.draw(); document.querySelectorAll('#v-hearing .hd-leg')[FEW]?.focus({ preventScroll: true }); },
    heardstance: async (k, v) => { const [n, id] = k.split('|'); if (await APP.change(() => A.stance(n, M.legislator(id).id, +v), { stay: true })) back(`[data-do=heardstance][data-a="${CSS.escape(k)}"][data-b="${v}"]`); },
    heardjump: n => { const s = $(`#v-hearing .hd-bill[data-bill="${CSS.escape(n)}"]`); if (!s) return; s.scrollIntoView({ block: 'start', behavior: APP.calm.matches ? 'auto' : 'smooth' }); $('h3', s).focus({ preventScroll: true }); },
    heardgoing: async (id, on) => { if (await APP.change(() => A.going(M.hearing(id), on), { stay: true })) back('[data-do=heardgoing]'); },
    heardsend: async (id, p) => { if (await APP.change(() => send(M.hearing(id), p), { stay: true, tell: true })) APP.redraw(); }, heardoff: async (id, p) => { if (await APP.change(() => takeOff(M.hearing(id), p), { stay: true, tell: true })) APP.redraw(); },
    // A name goes into the box as if typed, so the words are kept and the button says who it now goes to.
    heardname: (key2, p) => { const [n, id] = key2.split('|'), f = $(`#v-hearing [data-draft="${CSS.escape(`heard:${id}:${n}`)}"]`); if (!f) return; f.value = `${f.value.replace(/@\w*$/, '').replace(/\s*$/, '')} @${p} `.trimStart(); f.dispatchEvent(new Event('input', { bubbles: true })); f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); },
    heardsave: async (n, id) => {
      const h = M.hearing(id), k = key(h, n), t = (K.drafts[k] || '').trim(), field = () => $(`#v-hearing [data-draft="${CSS.escape(k)}"]`); if (!t) return field()?.focus();
      const to = reach(n, t), { gets } = to;      // who gets it, as the button said it
      const told = gets.length ? `Told ${M.list(gets)}.` : 'Nobody else was told.';
      const save = async () => { const e = await A.tell(n, MARK + t); return e && { ...e, say: [`Saved on ${n}.`, told, leftOut(to)].filter(Boolean).join(' ') }; };
      if (!await APP.change(save, { stay: true })) return;      // not saved: the words stay in the box
      const all = (K.drafts[k] || '').trim(), more = all.startsWith(t) ? all.slice(t.length).trim() : all; if (more) K.drafts[k] = more; else delete K.drafts[k];      // what was typed on while it saved stays (R-440)
      APP.draw(); $(`#v-hearing .hd-bill[data-bill="${CSS.escape(n)}"] [data-do=untell]`)?.focus({ preventScroll: true });
    },
  });
  ['heardstance', 'heardgoing', 'heardsend', 'heardoff', 'heardsave'].forEach(v => APP.saves(v));
  APP.page('hearing', { of: 'week', name: () => 'Hearing', draw });
  document.addEventListener('input', ev => { const k = ev.target.dataset?.draft; if (!k?.startsWith('heard:')) return; const [, id, n] = k.split(':'), say = ev.target.closest('.hd-say'), to = reach(n, ev.target.value), t = document.createElement('div');
    t.innerHTML = whoOf(n, id, ev.target.value); say.querySelector('.p-reach').textContent = reachWords(to); say.querySelector('.p-who').innerHTML = t.firstChild.innerHTML; say.querySelector('.hd-save').textContent = saveWords(to.gets); });
}
