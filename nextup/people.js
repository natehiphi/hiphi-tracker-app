// Legislators: the list of them all, the ones who matter to your bills first; the committees, yours first; and a page for each legislator, which answers "what do I need before I talk to them?"
// Real people: nothing here says where anybody stands or what they said. That is only ever what the team has written down.
import * as M from './m.js';
import * as F from './fetched.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { PAGE as P } from './page.js';
const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
let by = 'name', chamber = '', q = '', me = null, last = '', timer = 0;
const opened = new Set(), towns = t => { const a = String(t || '').split(', '); return a.length > 3 ? `${a.slice(0, 2).join(', ')} and more` : t; };   // a district can name a dozen places
const few = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`, nb = K.nb;
const short = l => l.chairs ? `Chairs ${M.committee(l.chairs).name}` : '';
const from = l => [l.town, l.island].filter(Boolean).join(', ');
// In January nobody may be on a committee yet: said once on a screen, quietly.
const unposted = () => !M.legs().some(l => l.on.length), NOTYET = 'Committees are not posted yet.';

// ---------- the list ----------
// Why somebody matters to you now, in the words of what you would do: "Ask for a hearing by Wed 25 March".
const WHY = { ask: 'Ask for a hearing', vote: 'Ask for a vote' };
const atWhen = t => nb((M.dayOf(t) <= 1 ? 'at ' : '') + M.when(t));
const why = (x, bill) => bill ? `<b>Hears ${nb(esc(bill))} ${atWhen(x.at)}</b>` : x.kind === 'hear' ? `<b>Hears it ${atWhen(x.at)}</b>` : `<b>${WHY[x.kind]} ${nb('by ' + M.when(x.at))}</b>`;
// One reason each: what is yours to ask, else the hearing that comes first. A hearing today or tomorrow is always said, and first. The rest is on their page.
const soon = x => x.kind === 'hear' && M.dayOf(x.at) <= 1;
const yourAsk = p => p.why.find(x => x.kind !== 'hear' && x.job && M.has(x.job));
const tile = p => { const l = M.legislator(p.id), a = yourAsk(p), tone = a ? M.toneOf(a.job) : 'shore', g = new Map(); p.why.forEach(x => { const k = x.kind + x.at; if (!g.has(k)) g.set(k, { x, bills: [] }); g.get(k).bills.push(x.bill); });
  const every = [...g.values()], asks = every.filter(y => y.x.kind !== 'hear').sort((x, y) => x.x.at - y.x.at), hears = every.filter(y => y.x.kind === 'hear').sort((x, y) => x.x.at - y.x.at), sum = l => l.reduce((n, y) => n + y.bills.length, 0);
  // One count, with the first day. What is heard today or tomorrow is said before it.
  const some = l => { const n = sum(l), y = l[0], ask = y.x.kind !== 'hear', v = sum(l.filter(z => z.x.kind === 'vote')), h = n - v, same = l.length === 1 || l.every(z => z.x.at === y.x.at), when = `${same ? '' : 'the first '}${ask ? nb('by ' + M.when(y.x.at).replace(/ (?=\d+:)/, '\n')).replace('\n', '</span> <span class="nb">') : atWhen(y.x.at)}`;
    return n === 1 ? `${why(y.x)}<br>${K.named(y.bills[0])}` : `<b>${ask ? `Ask for ${[h && (h > 1 ? `${h} hearings` : 'a hearing'), v && (v > 1 ? `${v} votes` : 'a vote')].filter(Boolean).join(' and ')}` : `Hears ${n} of your bills`}${same ? '' : ','} ${when}</b>`; };
  const first = hears[0] && soon(hears[0].x) ? hears : null, parts = asks.length ? [first && (sum(first) === 1 ? why(first[0].x, first[0].bills[0]) : some(first)), some(asks)] : [some(hears)];
  return `<button type="button" class="lg-tile ${tone}" ${does('page', 'legislator', p.id)}><b class="lg-nm">${esc(l.name)}</b><span class="lg-role">${esc(short(l) || M.roleOf(l))}</span>${parts.filter(Boolean).map(t => `<span class="lg-why">${t}</span>`).join('')}</button>`; };
// Everybody else: the name, what they chair, where they are from, and what we have with them.
function cell(l, hot, role, said) {
  if (role != null) return `<button type="button" class="lg-one bare" ${does('page', 'legislator', l.id)}><b>${esc(l.name)}</b>${role ? `<span>${role}</span>` : ''}</button>`;
  const n = M.theirBills(l.id).length, t = M.notesAbout(x => x.leg === l.id), where = by === 'island' && !q || /Molokaʻi/.test(l.town) ? towns(l.town) : [towns(l.town), l.island].filter(Boolean).join(', ');
  const have = [t.length && `<b>${few(t.length, 'note')}</b>`, n && `${n} of our bills`].filter(Boolean).join(', ');
  return `<button type="button" class="lg-one${hot.has(l.id) ? ' hot' : ''}" ${does('page', 'legislator', l.id)}><b>${esc(l.name)}</b><span class="lg-at">${short(l) ? `${esc(short(l))}<br>` : ''}${APP.phone.matches && by === 'name' && !q ? (l.island ? `${esc(l.island)}, ` : '') : where ? `${esc(where)}, ` : ''}${nb('district ' + l.district)}</span>${said ? `<span class="lg-said">${esc(said)}</span>` : `<span class="lg-have">${have}</span>`}</button>`;
}
const group = (title, sub, inner, cls) => inner.length ? `<section class="lg-group"><div class="lab"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div><div class="lg-grid ${cls || ''}">${inner.join('')}</div></section>` : '';
const none = (title, button) => `<div class="lg-none"><h1 class="d">${title}</h1>${button || ''}</div>`;
function listHtml() {
  if (!M.legs().length) return none('No legislators are listed yet');
  // Yours to ask first, soonest first; then those who only hear a bill of yours.
  const all = M.findLegs(chamber, q), m = M.matters().filter(p => M.legislator(p.id) && (!chamber || M.legislator(p.id).chamber === chamber)).sort((a, b) => !!yourAsk(b) - !!yourAsk(a) || (yourAsk(a) || a.why[0]).at - (yourAsk(b) || b.why[0]).at), hot = new Map(m.map(p => [p.id, p])), first = l => l.slice().sort((a, b) => hot.has(b.id) - hot.has(a.id)), at = x => hot.has(x.id) ? tile(hot.get(x.id)) : cell(x, hot);
  if (!all.length) return none(`Nobody fits “${esc(q)}”`, `<button type="button" class="btn small second" ${does('lgclear')}>Show everyone</button>`);
  const out = unposted() ? [`<p class="lg-note">${NOTYET}</p>`] : [];
  if (!q && by === 'name' && m.length) { const n = APP.phone.matches ? 3 : 4, few3 = !opened.has('hot') && m.length > n + 1; out.push(group('For your bills', '', (few3 ? m.slice(0, n) : m).map(tile), 'tiles') + (few3 ? `<button type="button" class="btn small second lg-rest" ${does('lgcom', 'hot')}>Show ${m.length - n} more</button>` : '')); }
  if (q) { const w = q.trim().toLowerCase(), hits = first(all); out.push(group(few(all.length, 'person', 'people'), '', hits.map(l => { if (hot.has(l.id)) return tile(hot.get(l.id)); const t = w.length > 2 && M.notesAbout(x => x.leg === l.id).find(x => x.text.toLowerCase().includes(w)); return cell(l, hot, null, t && t.said); }), all.length < 9 ? 'tiles' : '')); }
  else if (by === 'name') ['Senate', 'House'].forEach(c => { const l = all.filter(x => x.chamber === c); out.push(group(c, few(l.length, 'member'), l.map(x => cell(x, hot)))); });
  else M.ISLANDS.forEach(i => { const l = first(all.filter(x => x.island === i)); if (l.length) out.push(`<section class="lg-group"><div class="lab"><h2>${esc(i)}</h2><p>${i === 'Maui' ? 'with Molokaʻi and Lānaʻi<br>' : ''}${few(l.length, 'member')}</p></div><div><div class="lg-grid mixed">${l.map(at).join('')}</div></div></section>`); });
  return out.join('');
}
APP.views.legislators = { draw(el) {
  if (me !== M.me()) { me = M.me(); by = 'name'; chamber = ''; q = ''; }
  if (!$('.pg', el)) { el.innerHTML = `<h1 class="lg-title">Legislators</h1><div class="pick" role="group" aria-label="How to look through them">${[['name', 'By name'], ['island', 'By island']].map(([k, t]) => `<button type="button" data-of="by" ${does('lgby', k)}>${t}</button>`).join('')}<i></i>${chambers()}</div><div class="lg-find"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.600" cy="8.600" r="5.800" fill="none" stroke="currentColor" stroke-width="2.400"/><path d="m13 13 4.400 4.400" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/></svg><input type="text" id="lg-q" aria-label="Find a legislator by name, island, town or committee" placeholder="Name, town or committee" autocomplete="off" spellcheck="false"></div><div class="pg lg"></div>`;
    $('.pg', el).addEventListener('scroll', () => el.classList.toggle('pg-above', $('.pg', el).scrollTop > 2), { passive: true });
    $('#lg-q').addEventListener('input', ev => { q = ev.target.value; $('.pg', el).scrollTop = 0; APP.draw(); clearTimeout(timer); timer = setTimeout(() => APP.say(few(M.findLegs(chamber, q).length, 'person', 'people')), 500); });
    $('#lg-q').addEventListener('keydown', ev => { if (ev.key === 'Escape' && q) { ev.preventDefault(); APP.verbs.lgclear(); } }); }
  if ($('#lg-q').value !== q) $('#lg-q').value = q;
  $$('.pick button', el).forEach(b => b.setAttribute('aria-pressed', (b.dataset.of === 'by' ? by : chamber) === (b.dataset.a || '')));
  // On the phone only the search stays in place: the two rows of choices scroll away with the list.
  const html = (APP.phone.matches ? `<div class="pick" role="group" aria-label="How to look through them">${$('.pick', el).innerHTML}</div>` : '') + listHtml(), box = $('.pg', el); if (html === last && box.innerHTML) return; last = html;
  const f = document.activeElement, id = box.contains(f) ? [f.dataset.do, f.dataset.a, f.dataset.b].join() : '', y = box.scrollTop; box.innerHTML = html; box.scrollTop = y;
  if (id) { const t = $$('[data-do]', box).find(x => [x.dataset.do, x.dataset.a, x.dataset.b].join() === id); if (t) t.focus({ preventScroll: true }); }
} };
const chambers = () => [['', 'Both'], ['Senate', 'Senate'], ['House', 'House']].map(([k, t]) => `<button type="button" data-of="ch" ${does('lgin', k)}>${t}</button>`).join('');

// ---------- the committees ----------
// A committee at a glance: who chairs it, when it next hears a bill of ours, and how many are there. Its members wait until asked for.
// Those that hold a bill you lead or follow come first, under their own heading.
function committees() {
  const ours = M.bills().filter(b => b.stage === 'second' && b.position !== 'm'), yours = M.bills().filter(b => b.stage === 'second' && (M.isLead(b) || M.follows(b))), hs = M.hearings().filter(h => h.bills.some(n => M.bill(n))).sort((a, b) => a.at - b.at);
  const all = M.committees().filter(c => c.members.length && (!chamber || c.chamber === chamber)).map(c => ({ c, n: ours.filter(b => b.at.includes(c.code)).length, y: yours.filter(b => b.at.includes(c.code)).length, k: ours.filter(b => b.at.includes(c.code) && (M.isLead(b) || M.follows(b))).length, h: hs.find(h => h.by.includes(c.code)), my: hs.find(h => h.by.includes(c.code) && h.bills.some(n => { const b = M.bill(n); return b && (M.isLead(b) || M.follows(b)); })) })).sort((a, b) => b.y - a.y || b.n - a.n || !!b.h - !!a.h || (a.c.full < b.c.full ? -1 : 1));
  if (!all.length) return none(NOTYET);
  const tail = t => { const w = t.split(' '), z = w.pop(); return `${esc(w.join(' '))} <span class="nb">${esc(z)}${line('next', 20)}</span>`; };     // the arrow never stands alone
  const row = ({ c, n, y, k, h: any, my }) => { const h = y ? my : any;      // beside your bills stands the hearing with one of them, not the committee's next one
     const chair = M.legislator(c.chairId), on = opened.has(c.code);
    return `<section class="lg-com${n || y ? '' : ' idle'}"><h3><button type="button" class="lg-cname" ${does('leaf', 'committee', c.code)}>${tail(c.full)}</button></h3>
      <p class="lg-chair">${chair ? `Chair <button type="button" class="lg-link" ${does('page', 'legislator', chair.id)}>${esc(chair.name)}</button>` : 'Chair not listed yet'}</p>
      ${h ? `<button type="button" class="lg-hear" ${does('leaf', 'hearing', h.id)}><span>${y ? 'Your next hearing' : 'Next hearing'}</span> <b>${esc(M.when(h.at))}</b></button>` : `<p class="lg-hear none">${y && any ? 'No hearing on yours' : 'No hearing set'}</p>`}
      <p class="lg-n">${n ? `<b>${n}</b> <span>of our bills</span>` : '<span>None of our bills</span>'}${k ? ` <span class="lg-yours">${k} yours</span>` : y ? ` <span class="lg-yours">${y} you monitor</span>` : ''}</p>
      <button type="button" class="lg-mem" aria-expanded="${on}" ${does('lgcom', c.code)}>${few(c.members.length, 'member')}${line('down', 20)}</button>
      ${on ? `<ul class="lg-who">${c.members.map(id => { const l = M.legislator(id), role = c.chairId === id ? 'Chair' : c.vice === id ? 'Vice chair' : ''; return l ? `<li><button type="button" class="lg-link" ${does('page', 'legislator', id)}>${esc(l.name)}</button>${role ? ` <span>${role}</span>` : ''}</li>` : ''; }).join('')}</ul>` : ''}</section>`; };
  const part = (title, l) => l.length ? `<section class="lg-group"><div class="lab"><h2>${title}</h2></div><div class="lg-coms">${l.map(row).join('')}</div></section>` : '', mine = all.filter(x => x.y), rest = all.filter(x => !x.y);
  return part('With your bills', mine) + part(mine.length ? 'Other committees' : 'All committees', rest);
}
let said = '';
APP.views.committees = { draw(el) {
  if (me !== M.me()) { me = M.me(); by = 'name'; chamber = ''; q = ''; }
  if (!$('.pg', el)) { el.innerHTML = `<h1 class="lg-title">Committees</h1><div class="pick" role="group" aria-label="Which chamber">${chambers()}</div><div class="pg lg"></div>`;
    $('.pg', el).addEventListener('scroll', () => el.classList.toggle('pg-above', $('.pg', el).scrollTop > 2), { passive: true }); }
  $$('.pick button', el).forEach(b => b.setAttribute('aria-pressed', chamber === (b.dataset.a || '')));
  const html = (APP.phone.matches ? `<div class="pick" role="group" aria-label="Which chamber">${$('.pick', el).innerHTML}</div>` : '') + committees(), box = $('.pg', el); if (html === said && box.innerHTML) return; said = html;
  const f = document.activeElement, id = box.contains(f) ? [f.dataset.do, f.dataset.a, f.dataset.b].join() : '', y = box.scrollTop; box.innerHTML = html; box.scrollTop = y;
  if (id) { const t = $$('[data-do]', box).find(x => [x.dataset.do, x.dataset.a, x.dataset.b].join() === id); if (t) t.focus({ preventScroll: true }); }
} };
const top = () => $$('#v-legislators .pg, #v-committees .pg').forEach(b => { b.scrollTop = 0; });
Object.assign(APP.verbs, { lgcom: c => { opened.has(c) ? opened.delete(c) : opened.add(c); APP.draw(); }, lgby: k => { by = k; top(); APP.draw(); }, lgin: k => { chamber = k || ''; top(); APP.draw(); }, lgclear: () => { q = ''; APP.draw(); $('#lg-q').focus(); },
  // From a stand just set: the note box, already about that bill.
  saidit: (n, id) => { K.aim('talk:' + id, 'bill', n); APP.draw(); K.land(`[data-draft="${CSS.escape('talk:' + id)}"]`); } });

// ---------- one person ----------
// What waits on them comes first and largest: a hearing or a vote only they can set, with the last day it helps to ask and the way to ask. A teammate's is told, not offered.
function ask(x, id, big) {
  const j = x.job, mine = !!j && M.has(j), may = !!j && (M.may ? M.may(j) : mine), b = x.bill, l = mine && !x.done && x.with || [], t = x.vote ? 'vote' : 'hearing', free = !j && !b.leads.length, other = M.chairsTo(b, id).filter(l => l && l.id !== id), tone = x.done ? 'capitol' : mine ? M.toneOf(j) : j ? 'mate' : 'nobody';
  const said = M.wordOf(b, id), says = said === 'will_schedule' ? `Promised a ${t}` : said === 'said_no' ? `Said no to a ${t}` : x.done ? 'Asked, no answer yet' : mine ? `Yours: ask for ${l.length > 1 ? `${l.length} hearings` : `a ${t}`}` : free ? 'Nobody leads it' : !j ? `Ask for a ${t}` : `${esc(M.holder(j))} will ask`, act = !may || x.done ? (free ? `<button type="button" class="btn small second" ${does('lead', b.number)}>Lead this bill</button>` : '') : K.quiet(j, M.mailed(j.id) ? K.sent(j, '', id) : `${K.main(j, 32, id)}<button type="button" class="btn second" ${does('finish', j.id)}>${esc(M.kind(j).second)}${line('tick', 32)}</button>`);
  return `<section class="pn-ask ${tone}${big ? ' big' : ''}">${big ? `<h3>${says}</h3>` : ''}<div class="pn-say">${big ? '' : `<h3>${says}</h3>`}${(l.length > 1 ? l.map(y => y.bill) : [b.number]).map(n => `<p class="pn-bill"><button type="button" class="p-go" ${does('leaf', 'bill', n)}>${K.named(n)}</button></p>`).join('')}${other.length ? `<p class="pn-with">Chaired together with ${other.map(l => `<button type="button" class="p-go" ${does('leaf', 'legislator', l.id)}>${nb(esc(l.name))}</button>`).join(' and ')}</p>` : ''}${big ? '' : `<p>${x.done ? `Stops ${M.date(x.stops)}` : `${free ? 'Ask for a ' + t + ' by' : 'By'} ${M.when(x.by)}`}</p>`}</div>${big ? `<div class="pn-by">${K.page(x.done ? x.stops : x.by)}<p><b>${x.done ? `Stops ${M.date(x.stops)}` : `By ${M.when(x.by)}`}</b><br>${x.done ? 'without an answer' : `Or it stops ${M.date(x.stops)}`}</p></div>` : ''}${act ? `<div class="pn-do">${act}</div>` : ''}</section>`;
}
// The sheet: each of our bills with them, what happens to it next, and where they stand on it.
// On the phone each bill has one button that says the stand in words; it opens the five choices.
let standing = null;
const added = (key, n, id) => P.just === key && M.stance(n, id) ? `<button type="button" class="pn-add" ${does('saidit', n, id)}>${line('pen', 24, 2.6)}What did they say?</button>` : '';
// What was last heard from them on this bill, in the words of whoever wrote it down. A line the tracker made by itself is said already.
const OWN = /^(Asked for a (hearing|vote)|Left a message|.{3,60} (will schedule|said no to)) [^.]*\.?$/;
const lastOn = (n, id) => { const t = M.notesAbout(t => t.leg === id && t.bill === n && !OWN.test(t.said.trim()))[0]; return t ? `<p class="pn-last">${esc(t.who === M.me() ? 'You' : t.who)}, ${nb(esc(M.dayOf(t.at) >= -1 ? M.day(t.at) : M.date(t.at)))}: ${esc(t.said)}</p>` : ''; };
const about = (x, says, id) => `<button type="button" class="p-go" ${does('leaf', 'bill', x.bill.number)}><b>${esc(x.bill.name)}</b>, ${K.num(x.bill.number, 1)}</button><p>${says}${x.bill.position < 0 ? '. We oppose it' : ''}</p>${id ? lastOn(x.bill.number, id) : ''}`;
const sheetRow = (x, id, says) => { const n = x.bill.number, key = `${n}|${id}`;
  if (!APP.phone.matches) return P.row(`${about(x, says, id)}${added(key, n, id)}`, n, id);
  const s = M.stance(n, id), v = s ? s.v : 0, on = standing === key, set = s ? `${s.who === M.me() ? 'You' : s.who || 'Somebody'}, ${M.dayOf(s.at) >= -1 ? M.day(s.at) : M.date(s.at).replace(/^\w+ /, '')}` : '';
  return `<div class="ct-row pn-row${v ? '' : ' one'}"><div class="ct-who">${about(x, says, id)}</div><button type="button" class="pn-stand${v ? ' set' : ''}" aria-expanded="${on}" ${does('pnstand', key)}><span><b>${M.STANCE[v]}</b>${set ? ` <span>${esc(set)}</span>` : ''}</span>${line('down', 20)}</button>${on ? `<div class="pn-five" role="group" aria-label="Where they stand on ${esc(n)}">${[2, 1, 0, -1, -2].map(k => `<button type="button" aria-pressed="${k === v}" ${does('pnpick', key, k)}>${M.STANCE[k]}</button>`).join('')}</div>` : ''}${added(key, n, id)}</div>`; };
// The same on a bill's page, for somebody nobody has asked yet: one line, and the five choices under it when it is pressed.
K.standRow = (who, n, id) => { const key = `${n}|${id}`, on = standing === key; return `<div class="ct-row pn-row one"><div class="ct-who">${who}</div><button type="button" class="pn-stand" aria-expanded="${on}" ${does('pnstand', key)}><span><b>Unknown</b></span>${line('down', 20)}</button>${on ? `<div class="pn-five" role="group" aria-label="Where ${esc(M.legislator(id).name)} stands">${[2, 1, 0, -1, -2].map(k => `<button type="button" aria-pressed="${!k}" ${does('pnpick', key, k)}>${M.STANCE[k]}</button>`).join('')}</div>` : ''}</div>`; };
const backTo = key => { const b = $(`.view:not([hidden]) [data-do=pnstand][data-a="${CSS.escape(key)}"]`); if (b) b.focus({ preventScroll: true }); };
APP.verbs.pnstand = key => { standing = standing === key ? null : key; APP.draw(); backTo(key); };
APP.verbs.pnpick = async (key, v) => { standing = null; await APP.verbs.stance(key, v); APP.draw(); backTo(key); };
// A finance chair has sixty bills in front of them: the first part is shown, the rest is a press away.
let whose = null, more = {};
const more1 = (key, label) => `<button type="button" class="btn small second pn-all" aria-expanded="${!!more[key]}" ${does('pnmore', key)}>${label}</button>`;
APP.verbs.pnmore = k => { more[k] = !more[k]; APP.draw(); };
const digits = p => String(p).replace(/[^\d+]/g, ''), roomNo = r => String(r).replace(/^(conference )?room\s*/i, '');
function reach(l) {
  if (!l.phone && !l.email) return '<div class="pn-call none"><p class="p-none">No phone or email is listed yet.</p></div>';
  if (APP.phone.matches) return `<div class="pn-call">${l.phone ? `<a class="btn small second" href="tel:${esc(digits(l.phone))}"><span class="nb">${esc(l.phone)}</span>${line('phone', 24)}</a>` : ''}${l.email ? `<a class="btn small second" href="mailto:${esc(l.email)}" aria-label="Email ${esc(l.email)}">Email${line('mail', 24)}</a>` : ''}${K.talkBtn(l.id)}</div>`;
  const mail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(l.email)}`;
  return `<div class="pn-call${l.email.length > 28 ? ' long' : ''}">${l.phone ? `<p class="p-phone">${K.copy(l.phone, 'the phone number ' + l.phone, true)}</p>` : ''}${l.email ? `<p>${K.copy(l.email, 'the email address ' + l.email, true)}</p><a class="btn small second" href="${esc(mail)}" target="_blank" rel="noopener" data-do="mailto">Email${line('out', 24)}<span class="sr">, opens Gmail in a new tab</span></a>` : ''}${K.talkBtn(l.id)}</div>`;
}
APP.views.legislator = { draw(el) {
  const id = String(APP.arg || ''), l = M.legislator(id);
  if (!l) return P.draw(el, P.back('Legislators'), `<div class="pg-lost"><h1 class="d">No legislator here is called “${esc(id)}”</h1><button type="button" class="btn main" ${does('go', 'legislators')}>See all legislators${line('next', 28)}</button></div>`);
  if (whose !== id) { whose = id; more = {}; standing = null; }
  const talks = F.legTalks(id), r = M.raise(id), notes = M.notesAbout(t => t.leg === id), intro = M.introduced(id), in1 = new Set(), asks = r.asks.filter(x => { if (in1.has(x.bill.number)) return false; if (x.job && !x.done && M.has(x.job)) { x.with = M.withIt(x.job); x.with.forEach(y => in1.add(y.bill)); } return true; });
  // The bills that go in one email are one card.
  const mine = asks.filter(x => x.job && M.has(x.job) && !x.done), many = r.asks.length + r.votes.length + r.rest.length > 8, first = mine[0] || (many ? null : asks[0]), others = (many ? mine : asks).filter(x => x !== first);
  // Those we monitor: kept apart, behind their count.
  const watched = M.bills().filter(b => b.position === 'm' && b.stage === 'second' && b.at.some(c => l.on.includes(c))).map(b => ({ bill: b }));
  // The one large line: what they can do for us.
  const wait = r.asks.filter(x => !x.done), h = r.votes[0], kinds = new Set(wait.map(x => x.vote)), all = r.asks.length + r.votes.length + r.rest.length;
  // A vote today or tomorrow comes before everything else there is to raise.
  const near = h && M.dayOf(h.h.at) <= 1, same = near ? r.votes.filter(x => x.h.at === h.h.at) : [];
  const answer = near ? `Hears ${same.length > 1 ? few(same.length, 'bill') + ' of ours' : nb(esc(h.bill.number))} at ${nb(M.when(h.h.at))}` : wait.length ? `${few(wait.length, 'bill')} ${wait.length === 1 ? 'needs' : 'need'} ${kinds.size > 1 ? 'a hearing or a vote' : kinds.has(true) ? 'a vote' : 'a hearing'} from them` : h ? (r.votes.length > 1 ? `Hears ${few(r.votes.length, 'bill')} of ours, the first ${nb(M.when(h.h.at))}` : `Hears ${nb(esc(h.bill.number))} ${nb(M.when(h.h.at))}`) : all ? `${few(all, 'bill')} of ours ${all === 1 ? 'is' : 'are'} with them` : M.season().over ? 'The session is over. Nothing of ours is waiting on them' : 'None of our bills are with them';
  // Under a hearing that is close: which bill, where they stand, and whether our testimony is in.
  const DO = { file: 'file the testimony', late: 'file the testimony', fix: 'fix the testimony', write: 'finish the testimony', approve: 'approve the testimony', second: 'look at the testimony', check: 'say whether the testimony was filed', position: 'choose our side', assign: 'choose who leads it' };
  const ready = n => { const j = M.job(n), s = M.stance(n, id), stand = s && s.v ? M.STANCE[s.v] : 'We do not know where they stand'; return `${stand}. ${!j ? (M.bill(n).past.some(p => p[4]) ? 'Our testimony is filed.' : '') : M.asking(j) || j.kind === 'no' ? '' : M.has(j) ? `You still have to ${DO[j.kind] || 'write the testimony'}.` : M.holder(j) ? `${esc(M.holder(j))} ${K.isDoing(j)}.` : ''}`; };
  // Our testimony for it, when it is yours to finish, comes before any request that can wait: a field of its own.
  const letter = n => { const j = M.job(n); return j && !M.asking(j) && j.kind !== 'no' && M.has(j) ? j : null; }, until = j => `${j.kind === 'late' || j.late ? 'Until' : 'By'} ${M.when(M.due(j).t)}`;
  const due = same.filter(x => letter(x.bill.number)), told = near ? same.filter(x => !due.includes(x)) : h && r.votes.length === 1 && !wait.length ? r.votes : [];
  const today = due.map(x => { const j = letter(x.bill.number), s = M.stance(x.bill.number, id); return `<section class="pn-ask big pn-today ${M.toneOf(j)}"><div class="pn-say"><h3>Yours: ${esc(M.lowTitle(j))}</h3><p class="pn-bill"><button type="button" class="p-go" ${does('leaf', 'bill', x.bill.number)}>${K.named(x.bill.number)}</button></p><p><b>${nb(until(j))}</b>${s && s.v ? `. ${M.STANCE[s.v]}` : ''}</p></div><button type="button" class="btn main" ${does('job', j.id)}>Open it in Next Up${line('next', 28)}</button></section>`; }).join('');
  const near1 = told.length ? `<div class="pn-near">${told.map(x => `<p><button type="button" class="p-go" ${does('leaf', 'bill', x.bill.number)}>${K.named(x.bill.number)}</button><br>${ready(x.bill.number)}</p>`).join('')}</div>` : '';
  const small = APP.phone.matches, room = l.room && !small ? `<p>Room ${esc(roomNo(l.room))}</p>` : '', where = [small ? towns(l.town) : l.town, l.island === 'Maui' && /Molokaʻi/.test(l.town) ? 'Maui County' : l.island, small ? '' : `${l.chamber} district ${l.district}`, small && l.room ? `room\u00a0${roomNo(l.room)}` : ''].filter(Boolean).join(', ');
  const head = `<header class="pn-head"><div><h1 class="d">${esc(l.name)}</h1>${l.on.length ? `<p class="pn-role">${esc(M.roleOf(l))}</p>` : ''}<p>${esc(where)}</p>${room}</div>${reach(l)}</header>`;
  const answered = x => ({ will_schedule: `Promised ${x.vote ? 'a vote' : 'a hearing'}`, said_no: `Said no to ${x.vote ? 'a vote' : 'a hearing'}` }[M.wordOf(x.bill, id)] || ''), say = x => x.h ? `Hears it ${atWhen(x.h.at)}, ${esc(M.roomSay(x.h))}` : answered(x) && !M.hearingsOf(x.bill.number).length && x.bill.stage === 'second' ? answered(x) : x.by ? (x.done ? `Asked for ${x.vote ? 'a vote' : 'a hearing'}, no answer yet` : `${M.askIsMine(x.bill) || !M.askers(x.bill).length ? 'Ask for' : `${esc(M.list(M.askers(x.bill)))} will ask for`} ${x.vote ? 'a vote' : 'a hearing'} ${nb('by ' + M.date(x.by))}`) : String(K.next(x.bill.number) || M.answer(x.bill.number).where).replace(/by \w+ \d+ \w+/, t => nb(t));
  const day = x => x.h ? x.h.at : x.by || 9e3, rows = r.asks.concat(r.votes, r.rest).sort((x, y) => day(x) - day(y));
  // With many bills only yours are cards; what a teammate will ask of them is told in a line each.
  const others2 = many ? asks.filter(x => !x.done && x !== first && !mine.includes(x) && M.askers(x.bill).length && !M.askIsMine(x.bill)) : [];
  const told2 = others2.slice(0, 3).map(x => `<p><button type="button" class="p-go" ${does('leaf', 'bill', x.bill.number)}>${esc(M.askerTo(x.bill))} for ${x.vote ? 'a vote' : 'a hearing'} on <b>${nb(esc(x.bill.number))}</b> ${nb('by ' + M.date(x.by))}</button></p>`).join('') + (others2.length > 3 ? `<p>And ${others2.length - 3} more below</p>` : '');
  const cards = more.asks ? others : others.slice(0, 4), shown = many ? rows.slice(0, 5) : rows, introduced = more.intro ? intro : intro.slice(0, 12);
  const sheet = (list, fn) => list.map(x => sheetRow(x, id, fn(x))).join('');
  // Past the first five, a chair's bills fold under whoever leads them.
  const by = new Map(); rows.slice(shown.length).forEach(x => { const k = M.isLead(x.bill) ? M.me() : x.bill.leads[0] || ''; if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
  const rank = k => !k ? 0 : k === M.me() ? 1 : 2, folds = [...by.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map(k => { const l = by.get(k), on = !!more['lead:' + k];
    return `<button type="button" class="pn-fold" aria-expanded="${on}" ${does('pnmore', 'lead:' + k)}><span><b>${!k ? 'Nobody leads' : k === M.me() ? 'You lead' : `${esc(k)} leads`}</b> ${l.length} more</span>${line('down', 24)}</button>${on ? sheet(l, say) : ''}`; }).join('');
  const committees = l.on.slice().sort((a, b) => (b === l.chairs) - (a === l.chairs)).map(c => { const x = M.committee(c); return `<button type="button" class="p-one-said pn-com" ${does('leaf', 'committee', c)}><b>${esc(x.name)}</b> <span>${x.chairId === id ? 'Chair' : x.vice === id ? 'Vice chair' : ''}</span>${line('next', 24)}</button>`; }).join('');
  P.draw(el, P.back('Legislators') + P.link(), `${head}<div class="pg-two"><div class="pn-main"><h2 class="d pn-answer${rows.length ? '' : ' none'}">${answer}</h2>${near1}${today}${APP.phone.matches && notes[0] ? `<button type="button" class="pn-note1" ${does('pnnotes')}><span><b>Last note</b> ${esc(notes[0].who === M.me() ? 'You' : notes[0].who)}, ${nb(esc(M.dayOf(notes[0].at) >= -1 ? M.day(notes[0].at) : M.date(notes[0].at)))}</span><span class="pn-words">${esc(notes[0].said)}</span></button>` : ''}${first ? ask(first, id, true) : ''}${told2 ? `<div class="pn-also">${told2}</div>` : ''}${others.length ? `<div class="pn-more">${cards.map(x => ask(x, id)).join('')}</div>${others.length > 4 ? more1('asks', more.asks ? 'Show fewer' : `Show ${others.length - 4} more requests`) : ''}` : ''}
    ${rows.length || watched.length ? `<section class="pn-sheet">${APP.phone.matches ? '<h2 class="pg-h">Where they stand</h2>' : P.heads('<h2 class="pg-h">Where they stand</h2>')}${sheet(shown, say)}${folds}${watched.length ? `${more1('watch', more.watch ? 'Hide the bills we monitor' : `Show ${few(watched.length, 'bill')} we monitor`)}${more.watch ? sheet(watched, x => `We monitor it. ${String(K.next(x.bill.number))}`) : ''}` : ''}</section>` : ''}
    ${intro.length ? `<section class="pn-intro"><h2 class="pg-h">Introduced</h2><div class="p-said-list">${introduced.map(b => `<button type="button" class="p-one-said" ${does('leaf', 'bill', b.number)}><span><b>${esc(b.name)}</b>, ${K.num(b.number, 1)}</span> <span>${b.stage === 'stopped' ? 'Stopped' : ''}</span>${line('next', 24)}</button>`).join('')}</div>${intro.length > 12 ? more1('intro', more.intro ? 'Show fewer' : `Show all ${intro.length}`) : ''}</section>` : ''}</div>
    <aside class="pn-side"><section class="pn-notes"><h2 class="pg-h">Notes</h2>${talks === undefined ? '<p class="p-none">The notes could not be loaded. Try again in a minute.</p>' : ''}${K.talkBox('talk:' + id, { leg: id })}${K.notesOf(notes, 'leg')}</section><section><h2 class="pg-h">Committees</h2>${committees ? `<div class="p-said-list">${committees}</div>` : `<p class="p-none pn-nocom">${unposted() ? NOTYET : 'No committees are listed for them.'}</p>`}</section></aside></div>`);
} };
APP.verbs.pnnotes = () => { const s = $('.view:not([hidden]) .pn-notes'); if (s) { s.scrollIntoView({ block: 'start', behavior: APP.calm.matches ? 'auto' : 'smooth' }); const h = $('h2', s); h.tabIndex = -1; h.focus({ preventScroll: true }); } };
APP.verbs.mailto = () => {};                                                             // the link itself opens Gmail
