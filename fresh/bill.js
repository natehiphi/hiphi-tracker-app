// The fresh design (R-451): one bill. Where it is, what comes next and who has it stand on top; its road runs through the middle; below are the one thing to do and what people said.
import { M, me, step, later, hearing, group, testimony, when, ends, things, cardBills } from './facts.js';
import { typed } from '../nextup2/keep.js';
import { G } from './lay.js';
import { road, voteSay } from '../nextup2/road.js';
import * as Act from './act.js';
import * as say from './say.js';
import { ON } from './full.js';

// Words typed and not sent yet are kept, through Back and a reload, until they are sent (keep.js). What should change goes by Next Up 2's own name for it, so it stands there too.
export const KEY = { wr: j => `words:${j.id}`, nt: j => `change:${j.id}` };
const { esc } = say, CAPITOL = 'https://www.capitol.hawaii.gov/';
const btn = (a, c, x, v = '') => `<button type="button" class="${c}" data-do="${a}"${v ? ` data-v="${esc(v)}"` : ''}>${x}</button>`, /** rel=opener for our own page: only then does the new tab start with what was done here (its practice store is copied) */
  out = (href, c, x) => `<a class="${c}" href="${esc(href)}" target="_blank" rel="${/^nextup2/.test(href) ? 'opener' : 'noopener'}">${x}</a>`;
/** how to reach a legislator: on a phone one touch calls or writes, and each stands by itself: a comma beside something to press floats */
export const contact = l => [l.room && `Room ${esc(l.room)}`, l.phone && `<a class="go" href="tel:${esc(l.phone.replace(/[^\d+]/g, ''))}">${esc(l.phone)}</a>`, l.email && `<a class="go" href="mailto:${esc(l.email)}">${esc(l.email)}</a>`].filter(Boolean).join(G.small ? ' ' : ', ');
const who = l => say.up(say.names(l.map(M.nameOfId))), short = t => M.date(t).replace(/^\w+ /, ''), you = p => p === me() ? 'you' : p || '';
/** the practice day in the address goes along, to somebody else's page and to Next Up 2 */
export const practice = as => `?demo=1&as=${encodeURIComponent(as)}${['season', 'day', 'late'].map(k => { const v = new URLSearchParams(location.search).get(k); return v ? `&${k}=${encodeURIComponent(v)}` : ''; }).join('')}`;
/** the same place in Next Up 2, as the same person, on the same day */
export const there = a => `nextup2.html${practice(M.personOf(me())?.initials || '')}#${a}`;
export const elsewhere = b => there(ON.page(b));
/** a link to a place in the full app. Its small arrow says that a new tab opens, and a screen reader hears it */
export const full = (a, x) => `<a class="go full" href="${esc(there(a))}" target="_blank" rel="opener" title="Opens ${say.NAME} in a new tab">${esc(x)}<span class="sr">, in ${say.NAME}, opens a new tab</span></a>`;

const stop = s => s.kind === 'floor' ? `Full ${s.chamber}` : s.kind === 'governor' ? 'Governor' : s.kind === 'talks' ? 'House and Senate agree' : s.kind === 'committee' ? M.stopName(s.codes) : 'A committee, not named yet';
// where a long word of a committee's name may break: the columns are narrow on a small laptop
const soft = s => esc(s).replace(/Transportation/g, 'Transpor\u00adtation').replace(/Homelessness/g, 'Homeless\u00adness').replace(/Environment/g, 'Environ\u00adment').replace(/Development/g, 'Develop\u00adment').replace(/Intergovernmental/g, 'Inter\u00adgovern\u00admental').replace(/Agriculture/g, 'Agri\u00adculture').replace(/Technology/g, 'Techno\u00adlogy').replace(/Protection/g, 'Protec\u00adtion');
/** how it went there. "With changes" is all that is said about amendments */
const went = s => [[s.changed ? 'With changes' : '', s.votes ? voteSay(s.votes).replace(/ /g, '\u00a0') : ''].filter(Boolean).join(', '), s.at != null ? short(s.at) : ''].filter(Boolean);

/** the marks are the ones of the road: a dot is something to do, a ring a hearing, a bar where it stops; what is done has a tick. The large one is where the bill is now */
function steps(b) {
  const h = hearing(b), j = step(b), t = testimony(b), l = later(b), row = [], my = j && (M.has(j) || /^(approve|second)$/.test(j.kind) && M.may(j)), st = (c, a, x) => row.push(`<li class="${c}${/^at/.test(c) && my ? ' me' : ''}"><strong>${a}</strong> <span>${x}</span></li>`), now = () => `${who(j.ids)}, ${say.by(j, M.when)}`;
  if (t) {
    const d = t.d || {}, n = id => esc(say.up(you(M.nameOfId(id)))), k = j?.kind, at = t.at, cap = t.j ? t.j.late ? `late, taken until ${M.when(t.j.cap)}` : `by ${M.when(t.cap)}` : '';
    st(at > 0 ? 'ok' : 'at', at > 0 ? 'Written' : k === 'fix' ? 'Fix' : 'Write', at > 0 ? n(d.submitted_by) : now());
    st(at > 1 ? 'ok' : at === 1 ? 'at' : '', at > 1 ? 'Approved' : k === 'second' ? 'Second approval' : 'Approve', at > 1 ? n(d.second_approved_by || d.approved_by) : at === 1 ? now() : esc(`by ${say.names(M.goesTo(t.j, d.submitted_by || t.j.ids[0])) || 'an approver'}`));
    st(at > 2 ? 'ok' : at === 2 ? 'at' : '', at > 2 ? 'Filed' : 'File', at > 2 ? `${n(d.filed_by)}${t.past?.t != null ? `, ${M.day(t.past.t)}` : ''}` : at === 2 ? now() : cap);
    st(at > 2 ? 'at ring' : 'ring', 'Hearing', `${M.when(t.start)}, ${M.roomSay(t.sit)}`);
  } else if (h) { if (j) st('at', say.verb(j), now()); st(j ? 'ring' : 'at ring', 'Hearing', `${M.when(h.at)}, ${M.roomSay(h)}`); }
  else if (group(b) === 1) { const a = j || l; if (a?.kind === 'assign') st('at', 'Choose a lead', j ? now() : `${a.ids.length ? `${who(a.ids)}, ` : ''}by ${say.clock(when(a))}`); else st(b.ask ? 'ok' : a ? 'at' : '', b.ask ? 'Asked' : 'Ask', b.ask ? `${esc(say.up(you(b.ask.by)))}, ${short(b.ask.at)}` : a ? `${a.ids.length ? `${who(a.ids)}, ` : ''}by ${say.clock(when(a))}` : ''); st(b.ask || !a ? 'at ring' : 'ring', 'Hearing', b.promised ? 'promised, no day yet' : 'none yet'); st('bar', 'Stops', `${M.date(b.gate.t)}, without one`); }
  else st('at ring', M.stands(b) === 'final' ? 'Waiting' : 'No hearing', M.stands(b) === 'final' ? 'no talks yet' : 'none yet');
  return row.join('');
}
function way(b) {
  const l = road(b.number), done = l.filter(s => s.state === 'done'), ahead = l.filter(s => s.state === 'ahead'), here = `<li class="now"><i class="g"></i><ol class="steps">${steps(b)}</ol>${G.small ? '' : `<b>${esc(M.place(b))}</b>`}${!G.small && b.gate && b.gate.t < Infinity && b.stage !== 'final' ? `<span>must be through by ${M.date(b.gate.t)}</span>` : ''}</li>`;
  if (G.small) return `<ol class="way" aria-label="Its road">${here}<li class="line"><b>Before</b> ${done.length ? done.map(s => esc(stop(s))).join(', ') : 'nothing yet'}</li>${b.gate && b.gate.t < Infinity && b.stage !== 'final' ? `<li class="line here"><b>Now</b> ${esc(M.place(b))}, must be through by ${M.date(b.gate.t)}</li>` : ''}<li class="line"><b>Then</b> ${ahead.length ? ahead.map(s => `${esc(stop(s))}${s.by ? ` by ${short(s.by)}` : ''}`).join(', ') : 'nothing more'}</li></ol>`;
  return `<ol class="way" aria-label="Its road">${done.map(s => `<li class="done"><i class="g open"></i><b>${soft(stop(s))}</b><span>${went(s).join('<br>')}</span></li>`).join('')}${here}${ahead.map(s => `<li class="ahead"><i class="g${s.by ? '' : ' open'}"></i><b>${soft(stop(s))}</b><span>${s.by ? `by ${short(s.by)}` : 'signs it, or not'}</span></li>`).join('')}</ol>`;
}

const H = (a, s = '') => `<h2>${a}</h2>${s ? `<p class="sub">${s}</p>` : ''}`, para = l => (l || []).map(p => `<p>${esc(p)}</p>`).join('');
const letter = j => { const l = M.letter(j), f = Object.fromEntries(M.head(j.bill, j)); return `<div class="words" id="words" tabindex="0" role="region" aria-label="The testimony"><p class="to">To ${esc(f.To || '')}${f.Position ? `. Our position: ${esc(f.Position.toLowerCase())}` : ''}</p>${l ? para(l) : '<p>The words are not here yet.</p>'}</div>`; };
const note = j => { const c = j.comment || j.asked; return c ? `<p class="note"><b>${esc(say.up(you(c.by)) || 'Asked for')}:</b> ${esc(c.text)}</p>` : ''; };
const chairs = b => M.chairsOf(b).map(M.legislator).filter(Boolean), chairOf = (c, b) => { const at = b.at.filter(x => (c.chairsAll || []).includes(x)); return at.length ? `chair of ${esc(M.stopName(at))}` : 'chair'; };
const reach = b => { const l = chairs(b); return l.length ? `<div class="note calm">${l.map(c => `<p><b>${esc(c.name)}</b>, ${chairOf(c, b)}.${G.small ? '<br>' : ' '}${contact(c)}</p>`).join('')}</div>` : ''; };
/** asking is done by phone or email, not here: the button only notes it, for every chair that decides */
const asking = (b, main) => { const n = chairs(b).length; return `<p class="sub">Nothing is sent from here. Call or write to ${n > 1 ? 'the chairs' : 'the chair'}, then note it for the team.</p><div class="acts">${btn('asked', main ? 'b1' : 'b2', n > 1 ? `I asked ${n === 2 ? 'both' : `all ${n}`} chairs` : 'I asked the chair')}${sorry}</div>`; };
/** a bill that nobody leads: what to do about it does not stand here, so where it does */
const nobody = b => b.leads.length ? '' : `<p class="sub">Nobody leads it. ${full(ON.page(b), 'Lead it, or name somebody')}</p>`;
/** when it is due, said as whose time it is: the Capitol's, after which it still takes it as late; ours is there to leave time for the next person. The heading above says one of them, so that one is not said again.
 *  Ours has passed only where somebody could have met it (missed): work that came back after that time is not behind */
const times = (j, t) => { if (!t?.cap) return ''; const late = j.late || t.cap <= M.now(), d = M.due(j), it = /^(position|assign)$/.test(j.kind) ? 'Testimony' : 'It', ours = d.whose === 'team' ? `${M.when(d.t)} is our own deadline. ` : j.behind && j.missed != null ? 'Our own deadline has passed. ' : '';
  return late ? `It was due at the Capitol ${M.when(t.cap)}, and is still taken until ${M.when(j.cap)}.` : `${ours}${ours || it === 'Testimony' ? `${it} is due at the Capitol by ${M.when(t.cap)}. ` : ''}After that it counts as late, and is taken until ${M.when(t.start)}.`; };
const sorry = '<p class="err" role="alert"></p>', kept = t => `<span class="kept"${t ? '' : ' hidden'}>Not sent yet, kept here</span>`;

/** the one thing to do on this bill, or who does it; what was done here just now can be taken back in the same place */
function doing(b, told) {
  const j = step(b), t = testimony(b), h = hearing(b), e = Act.last(b.number), nx = things()[0], was = !e && !told ? '' : `<div class="was" id="was" tabindex="-1"><p><b>${esc(told || `${e.say}.`)}</b> ${told ? '' : btn('undo', 'go', 'Undo')}</p>${nx && !told && !cardBills(nx).includes(b) ? `<p>${btn('next', 'go', esc(say.after(nx)).replace(/\b([HS]B) (?=\d)/g, '$1\u00a0'), nx.id)}</p>` : ''}</div>`;
  if (!j) {
    if (t?.past) return was + H('Testimony is filed', `Nothing more to do before the hearing, ${M.when(h ? h.at : t.start)}.`);
    const l = later(b); if (b.ask) return was + H(`${esc(M.askSays(b))}`, `Without a hearing it stops ${M.date(b.gate.t)}.`) + reach(b) + nobody(b);
    if (l) return was + H(`${l.ids.length ? who(l.ids) : 'Somebody'} ${(l.ids.length === 1 && !M.has(l) ? say.does(l) : say.plural(l)).replace('the hearing', 'a hearing')} by ${say.clock(when(l))}`, `There is still time: it is not for this week. Without a hearing it stops ${M.date(b.gate.t)}.`) + reach(b) + (M.has(l) && M.asking(l) ? asking(b) : '') + nobody(b);
    return was + H('Nothing to do now', M.stands(b) === 'quiet' ? 'If it does get a hearing, we write testimony against it.' : M.stands(b) === 'final' ? 'House and Senate have to meet first.' : '') + nobody(b);
  }
  const mine = M.has(j), k = j.kind, by = say.by(j, M.when), w = M.nameOfId(j.d?.submitted_by) || j.by || M.list(b.leads) || 'the writer';
  if (/^(approve|second)$/.test(k) && (mine || M.may(j))) return was + H(`${w === me() ? 'Your' : `${esc(w)}’s`} testimony, to ${k === 'second' ? 'approve a second time' : 'approve'} ${by}`, `${mine ? '' : `It is with ${esc(say.names(j.ids.map(M.nameOfId)))}, and you can approve it too. `}${times(j, t)}`) + letter(j) + (G.small ? said(b) : '') +
    `<form class="one" data-form="back">${btn('approve', 'b1', 'Approve it')}<div class="giveback"><label for="nt">Or give the testimony back to ${esc(w)}, to change something</label><input id="nt" type="text" autocomplete="off" placeholder="What should change" value="${esc(typed(KEY.nt(j)))}"><button class="b2">Send it back</button></div>${sorry}</form>`;
  if (!mine) return was + H(`${who(j.ids) || 'Nobody yet'} ${j.ids.length > 1 ? say.plural(j) : say.does(j)}, ${by}`, `${times(j, t)}${b.leads.length ? ' Nothing for you to do.' : ''}`.trim()) + (k === 'fix' ? note(j) : '') + (j.d && k !== 'write' ? letter(j) : k === 'ask' ? reach(b) : '') + nobody(b);
  if (k === 'file' || k === 'late') return was + H(`File the testimony, ${by}`, `${times(j, t)}${M.nameOfId(j.d?.approved_by) ? ` ${esc(say.up(you(M.nameOfId(j.d.approved_by))))} approved it.` : ''}`) + letter(j) + `<div class="acts">${out(CAPITOL, 'b1', 'File it at the Capitol<span class="sr">, opens in a new tab</span>')}${btn('copy', 'b2', 'Copy the words')}${btn('filed', 'b2', 'Mark it as filed')}${sorry}</div><p class="sub">This is practice: look at the Capitol’s site, but do not file there.</p>`;
  if (k === 'check') return was + H('Did the testimony go in?', `The hearing was ${M.when(j.start)}.`) + `<div class="acts">${btn('filed', 'b1', 'Yes, it is filed')}${out(elsewhere(b), 'b2', `No: open it in ${say.APP}`)}${sorry}</div>`;
  if (k === 'fix' || k === 'write') { const to = M.approver(j); return was + H(`${k === 'fix' ? 'Fix' : 'Write'} the testimony, ${by}`, times(j, t)) + (k === 'fix' ? note(j) : '') + (j.nodoc ? `<div class="acts">${btn('start', 'b1', 'Start the testimony')}${sorry}</div>` : `<label class="sr" for="wr">The testimony</label><textarea id="wr" rows="8">${esc(typed(KEY.wr(j)) || (M.letter(j) || []).join('\n\n'))}</textarea><div class="acts">${btn('send', 'b1', `Send it to ${esc(to)}`)}${kept(typed(KEY.wr(j)))}${sorry}</div>`); }
  if (k === 'position') return was + H(`Choose our position, ${by}`, times(j, { cap: h?.due, start: h?.at })) + `<div class="acts">${[['1', 'Support'], ['2', 'Strongly support'], ['-1', 'Oppose'], ['-2', 'Strongly oppose']].map(([v, x]) => btn('position', 'b2', x, v)).join('')}${sorry}</div>`;
  if (k === 'ask' || k === 'vote') return was + H(`Ask for ${k === 'vote' ? 'a vote' : 'a hearing'}, ${by}`, `Without ${k === 'vote' ? 'a vote' : 'a hearing'} it stops ${M.date(b.gate.t)}.`) + reach(b) + asking(b, true);
  if (k === 'assign') return was + H(`Choose who leads it, ${by}`, ends(b) ? `Nobody has asked for a hearing. Without one it stops ${M.date(b.gate.t)}.` : 'Whoever leads it writes the testimony.') + `<form class="one" data-form="lead"><label for="ld">Who leads it</label><select id="ld"><option value="">Choose a person</option>${M.people().map(p => `<option value="${esc(p)}">${esc(p === me() ? `${p} (you)` : p)}</option>`).join('')}</select><button class="b1">Give it to them</button>${sorry}</form>`;
  return was + H(say.verb(j), by) + `<div class="acts">${out(elsewhere(b), 'b1', `Open it in ${say.APP}`)}</div>`;
}
/** what teammates wrote about it, and what came of talks with legislators. It is answered in the full app, and that stands right here: the only box nearby gives a testimony back */
function said(b) {
  const l = M.talk(b.number), notes = [...new Map(M.notesOn(b.number).map(m => [`${M.noteBy(m)}|${m.text}`, m])).values()], more = l.length > 3 ? l.length - 3 : 0; if (!l.length && !notes.length) return '';
  return `<section class="said"><h3>What people said</h3>${l.slice(-3).map(m => `<p><b>${esc(M.saidBy(m))}:</b> ${esc(m.text)}</p>`).join('')}${notes.slice(0, 2).map(m => `<p><b>${esc(M.noteBy(m))}:</b> ${esc(m.text)} ${M.canEditNote(m) && m.leg ? full(`legislator/${m.leg}/talks`, 'Correct it') : ''}</p>`).join('')}${l.length ? `<p>${full(ON.messages(b), `Answer them${more ? `, or read ${more} more` : ''}`)}</p>` : ''}</section>`;
}
function side(b) {
  const d = [], j = step(b), mine = j && M.has(j), h = hearing(b), earlier = b.past.filter(p => !M.filedAhead(b).includes(p)), to = (a, x) => `<li>${full(a, x)}</li>`;
  const ch = !(j?.kind === 'ask' || later(b) || b.ask) && group(b) < 2 && chairs(b); if (ch?.length) d.push(`<h3>${ch.length > 1 ? 'Chairs' : 'Chair'}</h3>${ch.map(c => `<p>${esc(c.name)}${G.small ? ' ' : ', '}${contact({ phone: c.phone })}</p>`).join('')}`);
  if (earlier.length) { const p = earlier.slice().sort((x, y) => y.t - x.t)[0]; d.push(`<h3>Earlier testimony</h3><p>${earlier.length}, the last by ${esc(you(p[2] || p.filer))}, ${short(p.t)}</p>`); }
  // what this design does not do, each at its own place
  return `${G.small && /^(approve|second)$/.test(j?.kind) && (mine || M.may(j)) ? '' : said(b)}${d.join('')}<h3>More, in the full app</h3><ul class="more">${[M.talk(b.number).length ? '' : to(ON.messages(b), 'Write to the team about it'), h ? to(ON.going(b), 'Say that you go, or see who does') : '', mine ? to(ON.page(b), 'Give this step to somebody else') : '', to(ON.decides(b), 'Who votes next, and where they stand'), earlier.length ? to(ON.testimony(b), 'Read earlier testimony') : '', to(ON.points(b), 'Talking points'), to(ON.facts(b), 'History and facts')].join('')}</ul>`;
}
export function page(b, told) {
  const pos = b.position == null ? 'We have no position yet.' : b.position === 'm' ? 'We only monitor it.' : `Our position: ${esc(M.POSITION[b.position].toLowerCase())}.`;
  return `<div class="in"><h1 id="bt" tabindex="-1"><span>${say.spaced(b.number)}</span> ${esc(b.name)}</h1><p class="is">${esc(say.standing(b, G.small))}</p><p class="what">${esc(b.about)} ${pos}</p><div class="body">${way(b)}<div class="work"><div class="do">${doing(b, told)}</div><div class="side">${side(b)}</div></div></div></div>`;
}
