// Next Up 2: People. Legislators and committees as lists that can be searched and narrowed, a page for each that begins with what to do about them, and the team with who leads what.
// Coalitions and supporters have files of their own; a talk is written down in talk.js.
// Real people: nothing here says where anybody stands or what they said. That is only ever what the team has written down.
import { S, DEMO } from '../staff6/data.js';
import { geoSuggest, geoDistricts } from '../staff6/model.js';
import * as M from './m.js';
import * as C from './count.js';
import * as F from './fetched.js';
import * as T from './talk.js';
import * as U from './ui.js';
import { awayOf } from './away.js';
import { dayT } from './time.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { PAGE as P } from './page.js';
import { LIST } from './list.js';
import * as L from './lines.js';
import * as E from './everyday.js';
import * as D from './data2.js';
import { nothing } from './whose.js';
const { esc, does, line, nb } = K, $ = (s, r) => (r || document).querySelector(s), up = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const few = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`, towns = t => { const a = String(t || '').split(', '); return a.length > 3 ? `${a.slice(0, 2).join(', ')} and more` : t; };   // a district can name a dozen places
const alive = b => b.stage !== 'stopped' && b.stage !== 'law', ours = b => alive(b) && b.position !== 'm', isYours = M.yoursBill, chairs = l => l.chairsAll.map(c => M.committee(c).name);
// In January nobody may be on a committee yet: said once on a screen, quietly.
const unposted = () => !M.legs().some(l => l.on.length), NOTYET = 'Committees are not posted yet.';
const raw = LIST.per(() => new Map(S.legislators.map(l => [String(l.id), l]))), PARTY = { D: 'Democrat', R: 'Republican' }, party = id => PARTY[raw().get(id)?.party] || raw().get(id)?.party || '';
// It takes its place only once it is there: the Capitol's server can take long, or never answer, and an empty grey box says nothing.
const came = new Set(), photo = (l, cls = '') => K.web(l.photo) ? `<img class="people-photo ${cls}${came.has(l.photo) ? '' : ' wait'}" src="${esc(l.photo)}" alt="" decoding="async">` : '';
document.addEventListener('load', ev => { const c = ev.target.classList; if (c?.contains('people-photo')) { came.add(ev.target.getAttribute('src')); c.remove('wait'); } }, true);
document.addEventListener('error', ev => { if (ev.target.classList?.contains('people-photo')) ev.target.remove(); }, true);      // the Capitol's picture did not come: the name is enough
const digits = p => String(p).replace(/[^\d+]/g, ''), roomNo = r => String(r).replace(/^(conference )?room\s*/i, ''), isle = l => l.island === 'Maui' && /Molokaʻi/.test(l.town) ? 'Maui County' : l.island;
const talkBtn = (id, n, cls = 'small second') => `<button type="button" class="btn ${cls}" ${does('talkto', id, n)}>Write down a talk</button>`;

// ---------- why somebody matters now, in the words of what you would do ----------
const matter = LIST.per(() => new Map(M.matters().filter(p => M.legislator(p.id)).map(p => [p.id, p])));
// Who hears bills of ours within seven days: everybody on the committee, with the hearing that comes first.
const week = LIST.per(() => { const m = new Map(); M.hearings().filter(h => M.dayOf(h.at) < 7).sort((a, b) => a.at - b.at).forEach(h => { const l = h.bills.filter(n => M.bill(n) && ours(M.bill(n))); if (l.length) h.by.forEach(c => M.committee(c).members.forEach(id => { const x = m.get(id) || m.set(id, { at: h.at, bills: new Set() }).get(id); l.forEach(n => x.bills.add(n)); })); }); return m; });
const at = t => `<b>${nb(esc(M.when(t)))}</b>`, hears = (l, t, whose) => `${at(t).replace(/>[a-z]/, up)}, ${l.length === 1 ? `hears ${nb(esc(l[0]))}` : `the first of ${l.length} of ${whose} bills`}`;      // the day first: it is what one looks for, and what a narrow column must not cut off
// A chair one has asked still matters to one's bills: now one waits for the answer (round 2: they were gone from Yours the moment they were asked).
const waiting = LIST.per(() => { const m = new Map(); M.unanswered().filter(x => x.done === 'asked').forEach(x => M.chairsOf(x.bill).filter(id => { const w = M.wordOf(x.bill, id); return w && !M.told(w); }).forEach(id => (m.get(String(id)) || m.set(String(id), []).get(String(id))).push(x))); return m; });
const nows = LIST.per(() => new Map()), nowOf = l => nows().get(l.id) || nows().set(l.id, nowIs(l)).get(l.id);
function nowIs(l) {
  const p = matter().get(l.id), all = p?.why.filter(x => x.kind !== 'hear') || [], asks = all.filter(x => x.mine), hear = p?.why.filter(x => x.kind === 'hear') || [];
  if (asks.length && !(hear.length && hear[0].at < asks[0].at)) { const v = asks.filter(x => x.kind === 'vote').length, h = asks.length - v; return { t: asks[0].at, ask: true, html: `<b>By ${nb(esc(M.when(asks[0].at)))}</b>, ask for ${[h && (h > 1 ? `${h} hearings` : 'a hearing'), v && (v > 1 ? `${v} votes` : 'a vote')].filter(Boolean).join(' and ')}` }; }
  if (hear.length) return { t: hear[0].at, html: hears([...new Set(hear.map(x => x.bill))], hear[0].at, 'your') };
  const y = waiting().get(String(l.id)); if (y) return { t: y[0].stops, waits: true, html: `<b>Asked</b> about ${y.length > 1 ? `${y.length} bills` : nb(esc(y[0].bill.number))}, no answer yet` };
  // A bill you follow: somebody else asks, or nobody yet. Told, and not asked of you.
  if (all.length) { const v = all.every(x => x.kind === 'vote'), n = all.length, who = [...new Set(all.flatMap(x => M.askers(M.bill(x.bill))))]; return { t: all[0].at, theirs: true, html: `<b>By ${nb(esc(M.when(all[0].at)))}</b>, ${who.length ? `${esc(who.length > 2 ? 'teammates' : M.list(who))} ${who.length > 1 ? 'ask' : 'asks'}` : 'nobody asks yet'} for ${n > 1 ? `${n} ${v ? 'votes' : 'hearings'}` : v ? 'a vote' : 'a hearing'}` }; }
  const w = week().get(l.id); if (w) return { t: null, html: hears([...w.bills], w.at, 'our') }; const n = M.theirBills(l.id).length; return { t: null, html: n ? `${few(n, 'bill')} of ours with them` : '' };
}
const last = LIST.per(() => T.lastTalks()), said = l => T.lastSays(last(), l.id), role = l => l.chairs ? `Chairs ${M.list(chairs(l))}` : '';

// ---------- the box above a list: a name, a town, a committee, or the address somebody lives at ----------
// What is typed narrows the list and is part of its address, as every filter is. A street address never is: it is looked up, shown and forgotten.
let rest = 0, home = null, asked = 0;      // home: what the address box says now: { note } or { list } or { two, say }
const isHome = E.isAddress, half = E.halfAddress;      // half: one that is still being typed, "1250 P", "1130 N N"
const homeHtml = () => !home ? '' : home.note ? `<p>${esc(home.note)}</p>` : home.list ? `<ul>${home.list.map((a, i) => `<li><button type="button" ${does('people-home', i)}>${esc(a.label)}</button></li>`).join('')}</ul>` : `<p>${esc(home.say)}</p><ul>${home.two.map(l => `<li><button type="button" ${does('to', `#legislator/${l.id}`)}><b>${esc(l.name)}</b> ${esc([role(l), `${l.chamber} district ${l.district}`].filter(Boolean).join(', '))}</button></li>`).join('')}</ul>`;
const showHome = x => { home = x; const b = $('.view:not([hidden]) .people-sug'); if (b) { b.innerHTML = homeHtml(); b.hidden = !x; if (x?.two || x?.note) APP.say(b.textContent); } };
function look(v) {
  clearTimeout(rest); const n = ++asked; if (DEMO) return showHome({ note: 'The practice copy looks up no addresses. Type the town instead.' });
  rest = setTimeout(async () => { let l; try { l = await geoSuggest(v); } catch (e) { if (n === asked) showHome({ note: 'The address could not be looked up. Try again, or type the town.' }); return; } if (n === asked) showHome(l.length ? { list: l } : { note: 'No address in Hawaiʻi begins like that.' }); }, 250);
}
APP.verbs['people-home'] = async i => {
  const a = home?.list?.[i], n = ++asked; if (!a) return; showHome({ note: 'Looking up who serves this address' });
  try { const d = await geoDistricts(a), two = d.found ? M.legs().filter(l => String(l.district) === String(l.chamber === 'Senate' ? d.senate : d.house)).sort((x, y) => x.chamber < y.chamber ? 1 : -1) : []; if (n !== asked) return; showHome(two.length ? { two, say: `${a.label}: Senate district ${d.senate}, House district ${d.house}` } : { note: 'No districts were found for this address.' }); $('.view:not([hidden]) .people-sug button')?.focus({ preventScroll: true }); }
  catch (e) { if (n === asked) showHome({ note: 'The address could not be looked up. Try again, or type the town.' }); }
};
function search(el, id, label, hint) {
  const m = $('.li-main', el); let i = $('.people-find input', m);
  if (!i) {
    $('.li-head', m).insertAdjacentHTML('afterend', `<div class="people-find" role="search"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.600" cy="8.600" r="5.800" fill="none" stroke="currentColor" stroke-width="2.400"/><path d="m13 13 4.400 4.400" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/></svg><input type="text" id="people-q-${id}" aria-label="${esc(label)}" placeholder="${esc(hint)}" autocomplete="off" spellcheck="false"><div class="people-sug" hidden></div></div>`); i = $('.people-find input', m);
    // Searched among everybody, also when only yours were shown: who looks for a name wants to find it. Emptied, the list is as it was.
    const put = v => { const q = { ...LIST.q(id) }; if (v === (q.words || '')) return; delete q.open; if (v) { if (q.who === 'me') { i.was = 'me'; q.who = 'all'; } q.words = v; } else { delete q.words; if (i.was) q.who = i.was; i.was = ''; } LIST.change(id, q); APP.say(LIST.many(id, LIST.rows(id).length)); };
    i.addEventListener('input', () => { const v = i.value.trim(); clearTimeout(rest); if (id === 'legislators' && (isHome(v) || half(v))) { put(''); return isHome(v) ? look(v) : showHome(null); } asked++; if (home) showHome(null); rest = setTimeout(() => put(v), 180); });
    i.addEventListener('keydown', ev => { if (ev.key === 'Escape' && i.value) { ev.preventDefault(); ev.stopPropagation(); i.value = ''; clearTimeout(rest); showHome(null); put(''); } else if (ev.key === 'Enter') { ev.preventDefault(); const f = $('.people-sug:not([hidden]) button', m) || $('.li-go', m); if (!f) return; const only = LIST.rows(id).length === 1 && !home; only ? APP.verbs['li-open'](LIST.def(id).key(LIST.rows(id)[0])) : f.focus(); } });
  }
  if (document.activeElement !== i && !home) i.value = LIST.q(id).words || '';
}
const forget = () => { asked++; home = null; document.querySelectorAll('.people-find').forEach(b => { $('.people-sug', b).hidden = true; $('.people-sug', b).innerHTML = ''; if (isHome($('input', b).value.trim())) $('input', b).value = ''; }); };

// ---------- the legislators ----------
const hits = LIST.per(() => new Map()), fits = v => hits().get(v) || hits().set(v, new Set(M.findLegs('', v).map(l => l.id))).get(v);
const WHERE = () => M.ISLANDS.map(i => [i, i === 'Maui' ? 'Maui, Molokaʻi, Lānaʻi' : i]), comName = c => M.committee(c).name;
const legTitle = (q, n) => {
  const who = q.chamber === 'Senate' ? ['senator', 'senators'] : q.chamber === 'House' ? ['representative', 'representatives'] : ['legislator', 'legislators'], what = q.chairs ? ['chair', 'chairs'] : who, one = n === 1, bare = !Object.keys(q).some(k => !/^(who|sort|group|cols|open)$/.test(k)); if (!n && bare && q.who === 'me') return 'Your legislators';      // the sentence under it says why there are none
  const that = q.hears ? `${one ? 'hears' : 'hear'} our bills this week` : q.who === 'me' ? `${one ? 'matters' : 'matter'} to your bills now` : q.talk === 'none' ? `nobody has talked with` : ''; return `${bare && q.who !== 'me' ? 'All ' : ''}${n || 'No'} ${what[one ? 0 : 1]}${that ? ` ${that}` : ''}`;
};
LIST.define('legislators', {
  noun: ['legislator', 'legislators'], key: l => l.id, called: l => l.name, rows: () => M.findLegs('', ''), whose: { me: l => matter().has(l.id) || waiting().has(String(l.id)) }, title: legTitle, order: 'now',
  cols: [
    { key: 'name', name: 'Name', phone: 1, sort: l => l.sort, cell: (l, phone) => `<b>${esc(l.name)}</b>${l.chairs ? `${phone ? '<br>' : ', '}${esc(phone ? role(l) : role(l).replace(/^C/, 'c'))}` : ''}` },
    { key: 'now', name: 'With our bills', width: 'clamp(216px,26.8vw,388px)', phone: 2, sort: l => /now/.test(LIST.q('legislators').sort || '') || LIST.q('legislators').who === 'me' ? nowOf(l).t ?? (week().get(l.id)?.at) : null, cell: l => nowOf(l).html },
    { key: 'talk', name: 'Last talk', width: 'clamp(120px,13vw,184px)', phone: 2, sort: l => { const x = last().of(l.id); return x ? -x.at : null; }, cell: (l, phone) => phone ? (last().of(l.id) ? `Last talk ${esc(said(l).replace(/^(Today|Yesterday)/, w => w.toLowerCase()))}` : '') : esc(said(l)) },
    { key: 'from', name: 'From', width: 'clamp(150px,14.5vw,208px)', sort: l => [M.ISLANDS.indexOf(l.island), l.chamber, +l.district], cell: l => `${esc(isle(l) || '')}, ${nb(`district ${esc(l.district)}`)}` },
    { key: 'on', name: 'Committees', width: 300, extra: true, sort: l => l.on.map(comName).join(), cell: l => esc(l.on.map(comName).join(', ')) },
    { key: 'party', name: 'Party', width: 120, extra: true, sort: l => party(l.id), cell: l => esc(party(l.id)) }, { key: 'phone', name: 'Phone', width: 140, extra: true, cell: l => esc(l.phone) }, { key: 'room', name: 'Room', width: 90, extra: true, sort: l => roomNo(l.room), cell: l => esc(roomNo(l.room)) },
  ],
  groupings: [['', 'What must happen first'], ['island', 'Island'], ['chamber', 'Chamber']],
  groups: q => q.group === 'island' ? WHERE().map(([k, name]) => ({ key: k, name, test: l => l.island === k })) : q.group !== 'chamber' && q.who === 'me' ? [{ key: 'hear', name: 'They hear a bill of yours', test: l => !nowOf(l).ask && !nowOf(l).waits && !nowOf(l).theirs }, { key: 'ask', name: 'Yours to ask', test: l => nowOf(l).ask }, { key: 'waits', name: 'Asked, no answer yet', test: l => nowOf(l).waits }, { key: 'theirs', name: 'Asked by others, for a bill you follow', test: () => true }] : q.words || q.hears ? [] : ['Senate', 'House'].map(c => ({ key: c, name: c, test: l => l.chamber === c })),
  chips: [{ say: q => q.who === 'me' ? 'Hear your bills this week' : 'Hear our bills this week', q: { hears: 'week' } }, { say: 'Chairs', q: { chairs: '1' } }, { say: 'No talk yet', q: { talk: 'none' } }],
  filters: [
    { key: 'words', name: 'Words', words: true, test: (l, v) => fits(v).has(l.id) },
    { key: 'chamber', name: 'Chamber', options: () => [['Senate', 'Senate'], ['House', 'House']], test: (l, v) => l.chamber === v },
    { key: 'island', name: 'Island', many: true, options: WHERE, test: (l, v) => l.island === v },
    { key: 'on', name: 'Committee', many: true, words: v => comName(v) || v, options: () => M.committees().filter(c => c.members.length).map(c => [c.code, `${c.name}, ${c.chamber}`]).sort((a, b) => a[1].localeCompare(b[1])), test: (l, v) => l.on.includes(v) },
    { key: 'chairs', name: 'Chairs', none: 'Everybody', options: () => [['1', 'Chairs a committee'], ['ours', 'Chairs one that has a bill of ours']], test: (l, v) => v === 'ours' ? l.chairsAll.some(c => M.working().some(b => b.stage === 'second' && b.at.includes(c))) : l.chairsAll.length > 0 },
    { key: 'hears', name: 'Hears our bills', options: () => [['week', 'Within seven days']], test: (l, v, q) => q?.who === 'me' ? [...(week().get(l.id)?.bills || [])].some(n => M.yoursBill(M.bill(n))) : week().has(l.id) },
    // What could not be loaded is not called "none".
    { key: 'talk', name: 'Last talk', options: () => [['month', 'In the last 30 days'], ['old', 'Longer ago'], ['none', 'None yet']], test: (l, v) => { const x = last().of(l.id); return v === 'none' ? !x && last().state === 'ok' : !!x && (M.now() - x.at < 30 * 24) === (v === 'month'); } },
    { key: 'party', name: 'Party', rare: true, options: () => [...new Set(M.legs().map(l => raw().get(l.id)?.party).filter(Boolean))].sort().map(p => [p, PARTY[p] || p]), test: (l, v) => raw().get(l.id)?.party === v },
  ],
  open: l => ['to', `#legislator/${l.id}`], beside: l => {
    const p = matter().get(l.id), w = week().get(l.id), why = p ? p.why.slice(0, 5).map(x => `<li><button type="button" class="p-go" ${does('page', 'bill', x.bill)}>${K.named(x.bill)}</button><br>${x.kind === 'hear' ? 'Hears it' : `${x.mine ? 'Ask' : `${esc(M.list(M.askers(M.bill(x.bill))) || 'Nobody')} ${M.askers(M.bill(x.bill)).length > 1 ? 'ask' : 'asks'}`} for a ${x.kind === 'vote' ? 'vote' : 'hearing'} by`} ${at(x.at)}</li>`).join('') + (p.why.length > 5 ? `<li>And ${p.why.length - 5} more on the page</li>` : '') : w ? [...w.bills].slice(0, 5).map(n => `<li><button type="button" class="p-go" ${does('page', 'bill', n)}>${K.named(n)}</button><br>Hears it ${at(M.hearingsOf(n).find(h => h.by.some(c => l.on.includes(c)))?.at ?? w.at)}</li>`).join('') : '';
    return `<div class="people-top">${photo(l)}<div><h2>${esc(l.name)}</h2><p>${esc(l.on.length ? M.roleOf(l) : l.chamber)}</p></div></div>${why ? `<ul class="people-why">${why}</ul>` : ''}<dl>${why ? '' : `<dt>With our bills</dt><dd>${nowOf(l).html || 'Nothing now'}</dd>`}<dt>Last talk</dt><dd>${esc(said(l))}</dd><dt>From</dt><dd>${esc([towns(l.town), isle(l)].filter(Boolean).join(', '))}</dd>${l.phone ? `<dt>Phone</dt><dd>${K.copy(l.phone, 'the phone number ' + l.phone, true)}</dd>` : ''}${l.email ? `<dt>Email</dt><dd>${K.copy(l.email, 'the email address ' + l.email, true)}</dd>` : ''}</dl><p>${talkBtn(l.id)}</p>`; },
  none: q => !M.legs().length ? ['No legislators are listed yet.'] : q.words ? [`Nobody fits “${q.words}”.`, 'See everybody', ['li-clear']] : q.talk === 'none' && last().state !== 'ok' ? [last().state === 'wait' ? 'Looking up the last talks.' : 'The last talks could not be loaded. Reload the page to try again.', 'See everybody', ['li-clear']] : Object.keys(q).some(k => !/^(who|sort|group|cols|open)$/.test(k)) ? ['Nobody is like that.', 'Take the filters off', ['li-clear']] : nothing('legislators', 'Nobody hears your bills in the next days, or has to be asked about them.'),
  foot: () => unposted() && M.legs().length ? `<p class="u-note">${NOTYET}</p>` : last().state === 'lost' ? '<p class="u-note">The last talks could not be loaded. Reload the page to try again.</p>' : '',
  sheet: [['Name', l => l.name], ['Chamber', l => l.chamber], ['District', l => l.district], ['Island', l => l.island], ['Towns', l => l.town], ['Party', l => party(l.id)], ['Chairs', l => chairs(l).join(', ')], ['Committees', l => l.on.map(comName).join(', ')], ['Phone', l => l.phone], ['Email', l => l.email], ['Room', l => roomNo(l.room)], ['Last talk', l => said(l)]],
});
APP.page('legislators', { of: 'people', top: 'Legislators', name: () => 'Legislators', draw: el => { LIST.draw(el, 'legislators'); search(el, 'legislators', 'Find a legislator by name, island, town, committee or street address', APP.phone.matches ? 'Name, town or address' : 'Name, town, committee or address'); }, scroller: () => LIST.scroller('legislators'), leave: forget });

// ---------- the committees ----------
// A committee at a glance: who chairs it, when it next hears a bill of ours, and how many are there. Beside your bills stands the hearing with one of them.
const coms = LIST.per(() => { const hs = M.hearings().filter(h => h.bills.some(n => M.bill(n))).sort((a, b) => a.at - b.at), here = M.bills().filter(b => b.stage === 'second');
  return M.committees().filter(c => c.members.length).map(c => { const l = here.filter(b => b.at.includes(c.code)), n = l.filter(ours), mine = l.filter(isYours), any = hs.filter(h => h.by.includes(c.code)), my = any.find(h => h.bills.some(x => M.bill(x) && isYours(M.bill(x)))); return { c, code: c.code, n: n.length, y: mine.length, k: n.filter(isYours).length, h: mine.length ? my : any[0], any: any[0] }; }).sort((a, b) => b.k - a.k || b.y - a.y || b.n - a.n || a.c.full.localeCompare(b.c.full)); });
const count = x => [x.n ? `${x.n} of our bills` : '', x.k ? `${x.k} yours` : x.y ? `${x.y} you monitor` : ''].filter(Boolean).join(', ') || 'None', chairOf = x => M.legislator(x.c.chairId);
LIST.define('committees', {
  noun: ['committee', 'committees'], key: x => x.code, called: x => x.c.full, rows: () => coms(), whose: { me: x => x.k > 0 }, order: 'bills',
  title: (q, n) => !n && q.who === 'me' && !Object.keys(q).some(k => !/^(who|sort|group|cols|open)$/.test(k)) ? 'Your committees' : `${q.who === 'me' || Object.keys(q).some(k => !/^(who|sort|group|cols|open)$/.test(k)) ? '' : 'All '}${n || 'No'} ${q.chamber ? `${q.chamber} ` : ''}${n === 1 ? 'committee' : 'committees'}${q.who === 'me' ? ` ${n === 1 ? 'has' : 'have'} a bill of yours` : q.hears ? ` ${n === 1 ? 'hears' : 'hear'} our bills this week` : q.bills ? ` ${n === 1 ? 'has' : 'have'} a bill of ours` : ''}`,
  cols: [
    { key: 'name', name: 'Committee', phone: 1, sort: x => x.c.full, cell: x => `<b>${esc(x.c.full)}</b>` },
    { key: 'next', name: 'Next hearing', width: 'clamp(150px,16.5vw,236px)', phone: 2, sort: x => x.h?.at, cell: (x, phone) => x.h ? `${phone ? 'Hearing ' : ''}${at(x.h.at)}` : phone ? '' : x.any ? 'None on yours' : 'None set' },
    { key: 'bills', name: 'Our bills there', width: 'clamp(130px,15vw,208px)', phone: 2, sort: x => [-x.k, -x.y, -x.n], cell: x => esc(count(x) === 'None' ? 'None of our bills' : count(x)) },
    { key: 'chair', name: 'Chair', width: 'clamp(130px,20vw,276px)', phone: 2, sort: x => chairOf(x)?.sort, cell: (x, phone) => { const l = chairOf(x); return esc(l ? l.name : phone ? '' : 'Not listed yet'); } },
    { key: 'members', name: 'Members', width: 110, extra: true, sort: x => x.c.members.length, cell: x => String(x.c.members.length) },
  ],
  groupings: [['', 'Those with our bills first'], ['chamber', 'Chamber']], groups: q => q.group === 'chamber' ? ['Senate', 'House'].map(c => ({ key: c, name: c, test: x => x.c.chamber === c })) : q.who === 'me' || q.words || q.bills || q.hears ? [] : [{ key: 'y', name: 'With your bills', test: x => x.k > 0 }, { key: 'n', name: 'With other bills of ours', test: x => x.n > 0 }, { key: '', name: 'The others', test: () => true }],
  chips: [{ say: 'Hear our bills this week', q: { hears: 'week' } }, { say: 'Have a bill of ours', q: { bills: '1' } }],
  filters: [{ key: 'words', name: 'Words', words: true, test: (x, v) => { const t = M.plain(`${x.c.full} ${x.c.name} ${x.code} ${x.c.chamber} ${x.c.members.map(id => M.legislator(id)?.name || '').join(' ')}`); return M.plain(v).split(/\s+/).every(w => t.includes(w)); } },
    { key: 'chamber', name: 'Chamber', options: () => [['Senate', 'Senate'], ['House', 'House']], test: (x, v) => x.c.chamber === v }, { key: 'hears', name: 'Hearing on our bills', options: () => [['week', 'Within seven days']], test: x => !!x.any && M.dayOf(x.any.at) < 7 }, { key: 'bills', name: 'Our bills', options: () => [['1', 'Has one']], test: x => x.n > 0 }],
  open: x => ['to', `#committee/${x.code}`], beside: x => { const l = chairOf(x); return `<h2>${esc(x.c.full)}</h2><dl><dt>Next hearing</dt><dd>${x.h ? `<button type="button" class="p-go" ${does('leaf', 'hearing', x.h.id)}>${esc(M.when(x.h.at))}</button>` : x.any ? 'None on yours' : 'None set'}</dd><dt>Our bills there</dt><dd>${esc(count(x))}</dd><dt>Chair</dt><dd>${l ? `<button type="button" class="p-go" ${does('page', 'legislator', l.id)}>${esc(l.name)}</button>` : 'Not listed yet'}</dd>${l?.phone ? `<dt>Phone</dt><dd>${K.copy(l.phone, 'the phone number ' + l.phone, true)}</dd>` : ''}</dl><h3>${few(x.c.members.length, 'member')}</h3>${members(x.c)}`; },
  none: q => unposted() ? [NOTYET] : q.words ? [`No committee fits “${q.words}”.`, 'See all committees', ['li-clear']] : Object.keys(q).some(k => !/^(who|sort|group|cols|open)$/.test(k)) ? ['No committee is like that.', 'Take the filters off', ['li-clear']] : nothing('committees', 'No committee has a bill of yours right now.'),
});
const members = c => `<ul class="people-members">${c.members.map(id => { const l = M.legislator(id), r = c.chairId === id ? 'Chair' : c.vice === id ? 'Vice chair' : ''; return l ? `<li><button type="button" class="p-go" ${does('page', 'legislator', id)}>${esc(l.name)}</button>${r ? ` <span>${r}</span>` : ''}</li>` : ''; }).join('')}</ul>`;
APP.page('committees', { of: 'people', top: 'Committees', name: () => 'Committees', draw: el => { LIST.draw(el, 'committees'); search(el, 'committees', 'Find a committee by its name or a member', 'Committee or member'); }, scroller: () => LIST.scroller('committees') });

// ---------- a page of one of them: what both share ----------
// Where they stand in the list one came from, and the ones before and after.
const way = (id, k) => { const w = LIST.where(id, k), go = (n, say) => { const x = LIST.step(id, k, n); return x == null ? '' : `<button type="button" ${does('to', LIST.def(id).open(LIST.base(LIST.def(id)).find(r => LIST.def(id).key(r) === x))[1])}>${say}</button>`; }; return `<div class="people-way">${w && !APP.phone.matches ? `<span>${w.n} of ${w.of}</span>${go(-1, 'Previous')}${go(1, 'Next')}` : ''}</div>`; };
const lost = (el, say, k, all) => { el.innerHTML = `<div class="ln-page"><div class="ln-way">${L.back()}</div><h1 class="d">${say}</h1><p class="u-foot"><button type="button" class="btn main" ${does('go', k)}>${all}${line('next', 28)}</button></p></div>`; };
/** the number and the address, each with its press: call and write on a phone, copy and Gmail on a laptop */
function reach(l, n) {
  if (!l.phone && !l.email) return ['<p class="p-none">No phone or email is listed yet.</p>', talkBtn(l.id, n)];
  if (APP.phone.matches) return [l.phone ? `<a class="btn small second" href="tel:${esc(digits(l.phone))}"><span class="nb">${esc(l.phone)}</span>${line('phone', 24)}</a>` : '', l.email ? `<a class="btn small second" href="mailto:${esc(l.email)}" aria-label="Email ${esc(l.email)}">Email${line('mail', 24)}</a>` : '', talkBtn(l.id, n)].filter(Boolean);
  const mail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(l.email)}`;
  return [l.phone ? K.copy(l.phone, 'the phone number ' + l.phone, true) : '', l.email ? K.copy(l.email, 'the email address ' + l.email, true) : '', l.email ? `<a class="btn small second" href="${esc(mail)}" target="_blank" rel="noopener" data-do="mailto">Email${line('out', 24)}<span class="sr">, opens your email in a new tab</span></a>` : '', talkBtn(l.id, n)].filter(Boolean);
}

// ---------- what somebody can do for a bill, and where they stand on it ----------
// What waits on them comes first and largest: a hearing or a vote only they can set, with the last day it helps to ask and the way to ask. A teammate's is told, not offered.
function ask(x, id, big) {
  const j = x.job, mine = !!j && M.has(j), may = !!j && (M.may ? M.may(j) : mine), b = x.bill, l = mine && !x.done && x.with || [], t = x.vote ? 'vote' : 'hearing', free = !j && !b.leads.length, other = M.chairsTo(b, id).filter(l => l && l.id !== id), tone = x.done ? 'capitol' : mine ? M.toneOf(j) : j ? 'mate' : 'nobody';
  const said = M.wordOf(b, id), says = said === 'will_schedule' ? `Promised a ${t}` : said === 'said_no' ? `Said no to a ${t}` : x.done ? 'Asked, no answer yet' : mine ? `Yours: ask for ${l.length > 1 ? `${l.length} hearings` : `a ${t}`}` : free ? 'Nobody leads it' : !j ? `Ask for a ${t}` : `${esc(M.holder(j))} will ask`, act = !may || x.done ? (free ? `<button type="button" class="btn small second" ${does('lead', b.number)}>Lead this bill</button>` : '') : K.quiet(j, M.mailed(j.id) ? K.sent(j, '', id) : `${K.main(j, 32, id)}<button type="button" class="btn second" ${does('finish', j.id)}>${esc(M.kind(j).second)}${line('tick', 32)}</button>`);
  return `<section class="pn-ask ${tone}${big ? ' big' : ''}">${big ? `<h3>${says}</h3>` : ''}<div class="pn-say">${big ? '' : `<h3>${says}</h3>`}${(l.length > 1 ? l.map(y => y.bill) : [b.number]).map(n => `<p class="pn-bill"><button type="button" class="p-go" ${does('page', 'bill', n)}>${K.named(n)}</button></p>`).join('')}${other.length ? `<p class="pn-with">Chaired together with ${other.map(l => `<button type="button" class="p-go" ${does('page', 'legislator', l.id)}>${nb(esc(l.name))}</button>`).join(' and ')}</p>` : ''}${big ? '' : `<p>${x.done ? `Stops ${M.date(x.stops)}` : `${free ? 'Ask for a ' + t + ' by' : 'By'} ${M.when(x.by)}`}</p>`}</div>${big ? `<div class="pn-by">${K.page(x.done ? x.stops : x.by)}<p><b>${x.done ? `Stops ${M.date(x.stops)}` : `By ${M.when(x.by)}`}</b><br>${x.done ? 'without an answer' : `Or it stops ${M.date(x.stops)}`}</p></div>` : ''}${act ? `<div class="pn-do">${act}</div>` : ''}</section>`;
}
// The sheet: each of our bills with them, what happens to it next, and where they stand on it.
// Each bill has one button that says the stand in words; it opens the five choices.
let standing = null;
const added = (key, n, id) => P.just === key && M.stance(n, id) ? `<button type="button" class="pn-add" ${does('saidit', n, id)}>${line('pen', 24, 2.6)}What did they say?</button>` : '';
// What was last heard from them on this bill, in the words of whoever wrote it down. A line the tracker made by itself is said already.
const OWN = /^(Asked for a (hearing|vote)|Left a message|.{3,60} (will schedule|said no to)) [^.]*\.?$/;
const lastOn = (n, id) => { const t = M.notesAbout(t => t.leg === id && t.bill === n && !OWN.test(t.said.trim()))[0]; return t ? `<p class="pn-last">${esc(t.who === M.me() ? 'You' : t.who)}, ${nb(esc(M.dayOf(t.at) >= -1 ? M.day(t.at) : M.date(t.at)))}: ${esc(t.said)}</p>` : ''; };
const about = (x, says, id) => `<button type="button" class="p-go" ${does('page', 'bill', x.bill.number)}><b>${esc(x.bill.name)}</b>, ${K.num(x.bill.number, 1)}</button><p>${says}${x.bill.position < 0 ? '. We oppose it' : ''}</p>${id ? lastOn(x.bill.number, id) : ''}`;
const sheetRow = (x, id, says) => { const n = x.bill.number, key = `${n}|${id}`;
  const s = M.stance(n, id), v = s ? s.v : 0, on = standing === key, set = s ? `${s.who === M.me() ? 'You' : s.who || 'Somebody'}, ${M.dayOf(s.at) >= -1 ? M.day(s.at) : M.date(s.at).replace(/^\w+ /, '')}` : '';
  return `<div class="ct-row pn-row${v ? '' : ' one'}"><div class="ct-who">${about(x, says, id)}</div><button type="button" class="pn-stand${v ? ' set' : ''}" aria-expanded="${on}" ${does('pnstand', key)}><span><b>${M.STANCE[v]}</b>${set ? ` <span>${esc(set)}</span>` : ''}</span>${line('down', 20)}</button>${on ? `<div class="pn-five" role="group" aria-label="Where they stand on ${esc(n)}">${[2, 1, 0, -1, -2].map(k => `<button type="button" aria-pressed="${k === v}" ${does('pnpick', key, k)}>${M.STANCE[k]}</button>`).join('')}</div>` : ''}${added(key, n, id)}</div>`; };
// The same on a bill's page, for somebody nobody has asked yet: one line, and the five choices under it when it is pressed.
K.standRow = (who, n, id) => { const key = `${n}|${id}`, on = standing === key; return `<div class="ct-row pn-row one"><div class="ct-who">${who}</div><button type="button" class="pn-stand" aria-expanded="${on}" ${does('pnstand', key)}><span><b>Unknown</b></span>${line('down', 20)}</button>${on ? `<div class="pn-five" role="group" aria-label="Where ${esc(M.legislator(id).name)} stands">${[2, 1, 0, -1, -2].map(k => `<button type="button" aria-pressed="${!k}" ${does('pnpick', key, k)}>${M.STANCE[k]}</button>`).join('')}</div>` : ''}</div>`; };
const backTo = key => { const b = $(`.view:not([hidden]) [data-do=pnstand][data-a="${CSS.escape(key)}"]`); if (b) b.focus({ preventScroll: true }); };
APP.verbs.pnstand = key => { standing = standing === key ? null : key; APP.draw(); backTo(key); };
APP.verbs.pnpick = async (key, v) => { standing = null; await APP.verbs.stance(key, v); APP.draw(); backTo(key); };
// ---------- one legislator ----------
APP.verbs.saidit = (n, id) => APP.leaf('talk', `leg:${id}|bill:${n}`);      // from a stand just set
// A finance chair has sixty bills in front of them: the first part is shown, the rest is a press away.
let whose = null, more = {};
const more1 = (key, label) => `<button type="button" class="btn small second pn-all" aria-expanded="${!!more[key]}" ${does('pnmore', key)}>${label}</button>`;
APP.verbs.pnmore = k => { more[k] = !more[k]; APP.draw(); };
// Our testimony for what they hear today or tomorrow, when it is yours to finish, comes before any request that can wait.
const TODO = { file: 'file the testimony', late: 'file the testimony', fix: 'fix the testimony', write: 'finish the testimony', approve: 'approve the testimony', second: 'look at the testimony', check: 'say whether the testimony was filed', position: 'choose our position', assign: 'choose who leads it' };
const letter = n => { const j = M.job(n); return j && !M.asking(j) && j.kind !== 'no' && M.has(j) ? j : null; }, until = j => `${j.kind === 'late' || j.late ? 'Until' : 'By'} ${M.when(M.due(j).t)}`;
const today = (n, id) => { const j = letter(n), s = M.stance(n, id); return `<section class="pn-ask big pn-today ${M.toneOf(j)}"><div class="pn-say"><h3>Yours: ${esc(M.lowTitle(j))}</h3><p class="pn-bill"><button type="button" class="p-go" ${does('page', 'bill', n)}>${K.named(n)}</button></p><p><b>${nb(until(j))}</b>${s && s.v ? `. ${M.STANCE[s.v]}` : ''}</p></div><button type="button" class="btn main" ${does('job', j.id)}>Open it in Next Up${line('next', 28)}</button></section>`; };
// Where they stand on a bill they hear soon, and whether our testimony for it is in.
const ready = (n, id) => { const j = M.job(n), s = M.stance(n, id), stand = s && s.v ? M.STANCE[s.v] : 'We do not know where they stand'; return `${stand}. ${!j ? (M.bill(n).past.some(p => p[4]) ? 'Our testimony is filed.' : '') : M.asking(j) || j.kind === 'no' ? '' : M.has(j) ? `You still have to ${TODO[j.kind] || 'write the testimony'}.` : M.holder(j) ? `${esc(M.holder(j))} ${K.isDoing(j)}.` : ''}`; };

APP.page('legislator', { of: 'people', name: a => M.legislator(String(a))?.name || 'Legislator', draw: (el, at1) => {
  const id = String(at1.a || ''), l = M.legislator(id); if (!l) return lost(el, `No legislator here is called “${esc(id)}”`, 'legislators', 'See all legislators');
  if (whose !== id) { whose = id; more = {}; standing = null; }
  const read = F.legTalks(id), talks = T.talks(t => t.leg === id), r = M.raise(id), in1 = new Set();      // the bills that go in one email are one card
  const asks = r.asks.filter(x => { if (in1.has(x.bill.number)) return false; if (x.job && !x.done && M.has(x.job)) { x.with = M.withIt(x.job); x.with.forEach(y => in1.add(y.bill)); } return true; });
  const day = x => x.h ? x.h.at : x.by || 9e3, rows = r.asks.concat(r.votes, r.rest).sort((x, y) => day(x) - day(y)), all = rows.length, many = all > 8, mine = asks.filter(x => x.job && M.has(x.job) && !x.done), first = mine[0] || (many ? null : asks[0]), others = (many ? mine : asks).filter(x => x !== first), yours = mine.reduce((n, x) => n + (x.with?.length || 1), 0);
  // The sentence: what they can do for us. A vote today or tomorrow comes before everything else there is to raise.
  const wait = r.asks.filter(x => !x.done), h = r.votes[0], kinds = new Set(wait.map(x => x.vote)), near = !!h && M.dayOf(h.h.at) <= 1, same = near ? r.votes.filter(x => x.h.at === h.h.at) : [];
  const watched = M.bills().filter(b => b.position === 'm' && b.stage === 'second' && b.at.some(c => l.on.includes(c))).map(b => ({ bill: b }));      // those we monitor stand behind their count
  const answer = near ? `Hears ${same.length > 1 ? few(same.length, 'bill') + ' of ours' : nb(esc(h.bill.number))} at ${nb(M.when(h.h.at))}` : wait.length ? `${few(wait.length, 'bill')} ${wait.length === 1 ? 'needs' : 'need'} ${kinds.size > 1 ? 'a hearing or a vote' : kinds.has(true) ? 'a vote' : 'a hearing'} from them` : h ? (r.votes.length > 1 ? `Hears ${few(r.votes.length, 'bill')} of ours, the first ${nb(M.when(h.h.at))}` : `Hears ${nb(esc(h.bill.number))} ${nb(M.when(h.h.at))}`) : all ? `${few(all, 'bill')} of ours ${all === 1 ? 'is' : 'are'} with them` : M.season().over ? 'The session is over. Nothing of ours is waiting on them' : watched.length ? `We only monitor ${watched.length > 1 ? `the ${watched.length} bills` : 'the one bill'} with them` : 'None of our bills are with them';
  const due = same.filter(x => letter(x.bill.number)), told = near ? same.filter(x => !due.includes(x)) : h && r.votes.length === 1 && !wait.length ? r.votes : [];
  // With many bills only yours are cards; what a teammate will ask of them is told in a line each.
  const theirs = many ? asks.filter(x => !x.done && x !== first && !mine.includes(x) && M.askers(x.bill).length && !M.askIsMine(x.bill)) : [];
  const also = theirs.slice(0, 3).map(x => `<p><button type="button" class="p-go" ${does('page', 'bill', x.bill.number)}>${esc(M.askerTo(x.bill))} for ${x.vote ? 'a vote' : 'a hearing'} on <b>${nb(esc(x.bill.number))}</b> ${nb('by ' + M.date(x.by))}</button></p>`).join('') + (theirs.length > 3 ? `<p>And ${theirs.length - 3} more below</p>` : '');
  const answered = x => ({ will_schedule: `Promised ${x.vote ? 'a vote' : 'a hearing'}`, said_no: `Said no to ${x.vote ? 'a vote' : 'a hearing'}` }[M.wordOf(x.bill, id)] || '');
  const say = x => x.h ? `Hears it ${nb((M.dayOf(x.h.at) <= 1 ? 'at ' : '') + M.when(x.h.at))}, ${esc(M.roomSay(x.h))}` : answered(x) && !M.hearingsOf(x.bill.number).length && x.bill.stage === 'second' ? answered(x) : x.by ? (x.done ? `Asked for ${x.vote ? 'a vote' : 'a hearing'}, no answer yet` : `${M.askIsMine(x.bill) || !M.askers(x.bill).length ? 'Ask for' : `${esc(M.list(M.askers(x.bill)))} will ask for`} ${x.vote ? 'a vote' : 'a hearing'} ${nb('by ' + M.date(x.by))}`) : String(K.next(x.bill.number) || M.answer(x.bill.number).where).replace(/by \w+ \d+ \w+/, t => nb(t));
  const sheet = (list, fn) => list.map(x => sheetRow(x, id, fn(x))).join('');
  const bills = () => {
    const cards = more.asks ? others : others.slice(0, 4), shown = many ? rows.slice(0, 5) : rows, lead = new Map(); rows.slice(shown.length).forEach(x => { const k = M.isLead(x.bill) ? M.me() : x.bill.leads[0] || ''; if (!lead.has(k)) lead.set(k, []); lead.get(k).push(x); });      // past the first five, a chair's bills fold under whoever leads them
    const rank = k => !k ? 0 : k === M.me() ? 1 : 2, folds = [...lead.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map(k => { const m = lead.get(k), on = !!more['lead:' + k]; return `<button type="button" class="pn-fold" aria-expanded="${on}" ${does('pnmore', 'lead:' + k)}><span><b>${!k ? 'Nobody leads' : k === M.me() ? 'You lead' : `${esc(k)} leads`}</b> ${m.length} more</span>${line('down', 24)}</button>${on ? sheet(m, say) : ''}`; }).join('');
    return `${due.slice(1).map(x => today(x.bill.number, id)).join('')}${told.length ? `<div class="pn-near">${told.map(x => `<p><button type="button" class="p-go" ${does('page', 'bill', x.bill.number)}>${K.named(x.bill.number)}</button><br>${ready(x.bill.number, id)}</p>`).join('')}</div>` : ''}${due.length && first ? ask(first, id, true) : ''}${also ? `<div class="pn-also">${also}</div>` : ''}${others.length ? `<div class="pn-more">${cards.map(x => ask(x, id)).join('')}</div>${others.length > 4 ? more1('asks', more.asks ? 'Show fewer' : `Show ${others.length - 4} more requests`) : ''}` : ''}
      ${rows.length || watched.length ? `<section class="pn-sheet"><h3>Where they stand</h3>${sheet(shown, say)}${folds}${watched.length ? `${more1('watch', more.watch ? 'Hide the bills we monitor' : `Show ${few(watched.length, 'bill')} we monitor`)}${more.watch ? sheet(watched, x => `We monitor it. ${String(K.next(x.bill.number))}`) : ''}` : ''}</section>` : '<p class="u-note">None of our bills are with a committee they sit on.</p>'}`;
  };
  const intro = M.introduced(id), sits = l.on.slice().sort((a, b) => (b === l.chairs) - (a === l.chairs)), fact = (t, v) => v ? `<div><dt>${t}</dt><dd>${v}</dd></div>` : '';
  const wrote = D.ready.known ? D.known(id) : [];
  const about = () => `${D.ready.known ? knownPart(id, wrote) : ''}<dl class="u-facts">${l.chairsAll.map(c => { const h = heldBy(c)[0]; return h ? fact(l.chairsAll.length > 1 ? `Last heard a bill of ours, ${esc(M.committee(c).name)}` : 'Last heard a bill of ours', `<button type="button" class="p-go" ${does('to', `#committee/${c}`)}>${nb(esc(M.date(h.at)))}</button>`) : ''; }).join('')}${fact('Party', esc(party(id)))}${fact('Serves', esc(`${l.chamber} district ${l.district}`))}${fact('Towns', esc([l.town, isle(l)].filter(Boolean).join(', ')))}${fact('Room', esc(roomNo(l.room)))}${K.web(l.page) ? fact('Capitol', `<a class="billpage-link1" href="${esc(l.page)}" target="_blank" rel="noopener">Their page there<span class="sr">, opens in a new tab</span>${K.out(20)}</a>`) : ''}</dl>
    <h3>Committees</h3>${sits.length ? `<ul class="people-members">${sits.map(c => { const x = M.committee(c); return `<li><button type="button" class="p-go" ${does('page', 'committee', c)}>${esc(x.name)}</button>${x.chairId === id ? ' <span>Chair</span>' : x.vice === id ? ' <span>Vice chair</span>' : ''}</li>`; }).join('')}</ul>` : `<p class="p-none pn-nocom">${unposted() ? NOTYET : 'No committees are listed for them.'}</p>`}
    ${intro.length ? `<section class="pn-intro"><h3>Introduced</h3><ul class="u-rows">${(more.intro ? intro : intro.slice(0, 12)).map(b => billRow(b, b.stage === 'stopped' ? 'Stopped' : '')).join('')}</ul>${intro.length > 12 ? more1('intro', more.intro ? 'Show fewer' : `Show all ${intro.length}`) : ''}</section>` : ''}`;
  const from = [APP.phone.matches ? towns(l.town) : l.town, isle(l)].filter(Boolean).join(', ');
  L.page(el, { kind: 'legislator', a: id, name: l.name, way: way('legislators', id), facts: [...reach(l), P.link()], first: all || watched.length ? 'bills' : 'talks', job: due.length ? today(due[0].bill.number, id) : first ? ask(first, id, true) : '',
    html: `<span class="people-role">${esc([l.on.length ? M.roleOf(l) : '', from, l.room ? `Room ${roomNo(l.room)}` : ''].filter(Boolean).join('. '))}</span>${answer}`,
    lines: [
      { key: 'bills', name: 'Bills', say: () => all ? `${few(all, 'bill')} of ours${yours ? `, ${yours} for you to ask` : ''}` : watched.length ? `${few(watched.length, 'bill')} we monitor` : 'None with them now', draw: bills },
      { key: 'talks', name: 'Talks', say: () => read === undefined && !talks.length ? 'Could not be loaded' : read === null && !talks.length ? '…' : talks.length ? `Last ${talks[0].who === M.me() ? 'you' : talks[0].who}, ${M.dayOf(talks[0].at) >= -1 ? M.day(talks[0].at) : M.date(talks[0].at)}` : 'None yet', draw: () => `${APP.phone.matches ? `<p>${talkBtn(id)}</p>` : ''}${read === undefined ? T.lost(`leg:${id}`) : ''}${T.list(talks, { leg: id }) || (read === undefined ? '' : `<p class="u-note">${read === null ? 'Looking up the talks.' : 'Nobody has written down a talk with them yet.'}</p>`)}` },
      { key: 'about', name: 'About', say: () => [wrote.length ? `${few(wrote.length, 'thing')} we know` : '', party(id), few(l.on.length, 'committee')].filter(Boolean).join(', '), draw: about }] });
  $('.ln-head>div', el)?.insertAdjacentHTML('afterbegin', photo(l));
} });
// What the team knows that holds from week to week, first under About: by its six parts, each line with who wrote it. A part nobody has written in is only a choice in the box.
const knownPart = (id, l) => `<section class="pn-known"><h3>What we know</h3>${l.length ? `<dl>${D.KNOWN.map(([k, name]) => { const x = l.filter(y => y.part === k); return x.length ? `<div><dt>${name}</dt>${x.map(y => `<dd><p>${esc(y.text)}</p><p class="pn-by1">${esc(y.by === M.meId() ? 'You' : M.nameOfId(y.by) || 'Somebody')}, ${nb(esc(M.date(y.edited || y.at)))}${D.mayKnown(y) ? ` <button type="button" class="p-quiet" ${does('leaf', 'known', `${id}|${y.id}`)}>Change<span class="sr">: ${esc(y.text)}</span></button>` : ''}</p></dd>`).join('')}</div>` : ''; }).join('')}</dl>` : '<p class="p-none">Nobody has written anything down yet: how to work with them, who on our team knows them, what they care about.</p>'}<p><button type="button" class="btn small second" ${does('leaf', 'known', id)}>${line('plus', 22, 3)}Add what you know</button></p></section>`;
U.panel('known', arg => { const [id, k] = String(arg).split('|'), l = M.legislator(id), x = k && D.known(id).find(y => y.id === k); if (!l || !D.ready.known || k && (!x || !D.mayKnown(x))) return null;
  return { title: x ? 'Change what we know' : 'What do you know?', sub: l.name, html: `${U.form(`known:${arg}`, { ask: [{ key: 'part', label: 'What is it about?', kind: 'one', value: x?.part || '', must: true, options: D.KNOWN.map(([key, name]) => [key, name]) }, { key: 'text', label: 'In a sentence or two', kind: 'long', value: x?.text || '', must: true }], note: 'Only the team sees it. Write what they have said or done in public life, and work contacts only.', send: 'Save', save: v => D.setKnown(id, k, v), then: () => APP.close() })}${x ? `<p><button type="button" class="p-quiet" ${does('knownoff', id, k)}>Take it off</button></p>` : ''}` }; });
APP.verbs.knownoff = async (id, k) => { if (await APP.change(() => D.setKnown(id, k, null), { stay: true })) APP.close(); }; APP.saves('knownoff');
APP.verbs.mailto = () => {};                                                             // the link itself opens Gmail


// ---------- one committee ----------
const billRow = (b, say) => `<li><button type="button" ${does('page', 'bill', b.number)}><span class="people-bill"><b>${esc(b.name)}</b>, ${K.num(b.number, 1)}</span><span>${say}</span>${line('next', 24)}</button></li>`;
APP.page('committee', { of: 'people', name: a => M.committee(a)?.full || a, draw: (el, x) => {
  const code = String(x.a || '').toUpperCase(), c = M.committee(code); if (!c || !c.members.length && !M.bills().some(b => b.at.includes(code))) return lost(el, `No committee here is called “${esc(x.a)}”`, 'committees', 'See all committees');
  const l = M.legislator(c.chairId), hs = M.hearings().filter(h => h.by.includes(code)).sort((a, b) => a.at - b.at), here = M.bills().filter(b => b.stage === 'second' && b.at.includes(code)), our = here.filter(ours), watched = here.filter(b => !ours(b)), next = hs.find(h => h.bills.some(n => our.some(b => b.number === n))), heard = next ? next.bills.filter(n => our.some(b => b.number === n)) : [], need = our.filter(b => M.stands(b) === 'needs');
  const r = l ? M.raise(l.id).asks.filter(y => y.bill.at.includes(code)) : [], mine = r.filter(y => y.job && !y.done && M.has(y.job)); if (mine[0]) mine[0].with = M.withIt(mine[0].job); const noTalks = l && F.legTalks(l.id) === undefined, talks = l ? T.talks(t => t.leg === l.id) : [], held = heldBy(code), isHeld = opened.has(`held:${code}`);
  const sentence = [next ? `Hears ${heard.length === 1 ? nb(esc(heard[0])) : `${heard.length} of our bills`} ${nb(`${M.dayOf(next.at) <= 1 ? 'at ' : ''}${esc(M.when(next.at))}`)}, ${esc(M.roomSay(next))}.` : '', need.length ? `${next ? '' : `${few(our.length, 'bill')} of ours ${our.length === 1 ? 'is' : 'are'} here. `}${need.length === our.length && !next ? (need.length === 1 ? 'It needs' : 'All need') : need.length === 1 ? 'One needs' : `${need.length} need`} a hearing.` : !next ? (our.length ? `${few(our.length, 'bill')} of ours ${our.length === 1 ? 'is' : 'are'} here.` : 'None of our bills are here now.') : ''].filter(Boolean).join(' ');
  const hear = h => `<li><button type="button" ${does('leaf', 'hearing', h.id)}><b>${esc(M.when(h.at))}</b><span>${esc(M.roomSay(h))}. ${few(h.bills.length, 'bill')} of ours</span>${line('next', 24)}</button></li>`, part = (t, h) => h ? `<section><h2>${t}</h2>${h}</section>` : '', sorted = our.slice().sort((a, b) => isYours(b) - isYours(a) || (M.hearingsOf(a.number)[0]?.at ?? a.gate?.t ?? 9e5) - (M.hearingsOf(b.number)[0]?.at ?? b.gate?.t ?? 9e5)), all = opened.has(code);
  L.page(el, { kind: 'committee', a: code, name: c.full, html: `<span class="people-role">${l ? `Chair <button type="button" class="p-go" ${does('page', 'legislator', l.id)}>${esc(l.name)}</button>` : 'Chair not listed yet'}</span>${sentence}`, facts: [...(l ? reach(l, `at:${code}`) : []), P.link()], way: way('committees', code), lines: [],
    job: mine[0] ? ask(mine[0], l.id, true) : next ? `<button type="button" class="pn-ask capitol people-hear" ${does('leaf', 'hearing', next.id)}><b>${esc(up(M.when(next.at)))}</b><span>${heard.length === 1 ? K.named(heard[0]) : `${heard.length} of our bills`}, ${esc(M.roomSay(next))}</span></button>` : '',
    under: `<div class="people-two"><div>${part('Our bills there', sorted.length ? `<ul class="u-rows">${(all ? sorted : sorted.slice(0, 12)).map(b => billRow(b, `${b.leads.length ? '' : 'Nobody leads it. '}${esc(up(String(K.next(b.number) || M.answer(b.number).where)))}`)).join('')}</ul>${sorted.length > 12 ? `<button type="button" class="btn small second pn-all" aria-expanded="${all}" ${does('people-more', code)}>${all ? 'Show fewer' : `Show all ${sorted.length}`}</button>` : ''}` : '')}${watched.length ? `<p class="u-note">${few(watched.length, 'bill')} we only monitor ${watched.length === 1 ? 'is' : 'are'} there too: ${watched.slice(0, 6).map(b => `<button type="button" class="p-go" ${does('page', 'bill', b.number)}>${esc(b.number)}</button>`).join(', ')}${watched.length > 6 ? ` and ${watched.length - 6} more` : ''}.</p>` : ''}
      ${part('Hearings coming', hs.length ? `<ul class="u-rows">${hs.map(hear).join('')}</ul>` : '')}${held.length ? `<section class="people-held"><button type="button" class="pn-fold" aria-expanded="${isHeld}" ${does('people-more', `held:${code}`)}><span><b>Hearings held</b>, the last on ${nb(esc(M.date(held[0].at)))}</span>${line('down', 24)}</button>${isHeld ? `<ul class="u-rows">${held.map(h => `<li><button type="button" ${does('leaf', 'hearing', h.id)}><b>${esc(M.date(h.at))}</b><span>${h.bills.length > 3 ? few(h.bills.length, 'bill') + ' of ours' : h.bills.map(n => M.bill(n) ? K.named(n) : esc(n)).join(', ')}</span>${line('next', 24)}</button></li>`).join('')}</ul>${DEMO ? '' : '<p class="u-note">Hearings of the last 60 days. Older ones stand on each bill, under What happened.</p>'}` : ''}</section>` : ''}</div><div>${part(few(c.members.length, 'member'), members(c))}${part('Talks with the chair', (noTalks ? T.lost(`leg:${l.id}`) : '') + (talks.length ? T.list(talks.slice(0, 3), { leg: l.id }) + (talks.length > 3 ? `<button type="button" class="p-go" ${does('to', `#legislator/${l.id}/talks`)}>All ${talks.length} talks</button>` : '') : ''))}</div></div>` });
} });
const opened = new Set(); APP.verbs['people-more'] = k => { opened.has(k) ? opened.delete(k) : opened.add(k); APP.draw(); };
// The hearings it has held on bills of ours, the latest first: when it last sat on them was only in Week, page by page.
const heldBy = code => { const m = new Map(); M.bills().forEach(b => M.pastHearings(b.number).forEach(h => { if (!h.cancelled && h.by.includes(code)) m.set(h.id, h); })); return [...m.values()].sort((a, b) => b.at - a.at); };

// ---------- the team ----------
// Who leads what: how many bills, on which issues, and what is with each of them now.
const roles = a => [a?.is_admin && 'admin', a?.can_approve && 'approves testimony', a?.is_reviewer && 'gives the second approval'].filter(Boolean).join(', ');
APP.page('team', { of: 'people', top: 'Team', name: () => 'Team', draw: el => {
  const live = M.working(), l = [M.me(), ...M.people().filter(p => p !== M.me())].filter(Boolean), free = LIST.rows('bills', { who: 'all', lead: 'nobody' }).length, link = (h, w) => `<button type="button" class="p-go" ${does('to', h)}>${w}</button>`;
  const row = p => { const a = M.personOf(p), bs = live.filter(b => b.leads.includes(p)), m = new Map(); bs.forEach(b => b.issues.forEach(i => m.set(i.name, (m.get(i.name) || 0) + 1))); const on = [...m].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(x => x[0]), away = awayOf(M.idOf(p)), n = C.withYou(p).length;
    // What is theirs and can wait is said as well: "nothing now" read as free (round 2).

    return `<li><div><button type="button" class="p-go people-name" ${does('page', 'teammate', p)}>${esc(p)}${p === M.me() ? ' (you)' : ''}</button><p>${esc(up([roles(a), away ? `away, back ${M.date(dayT(away.until, 12))}` : ''].filter(Boolean).join(', ')))}</p></div><p>${bs.length ? link(`#bills?who=all&lead=${encodeURIComponent(a?.initials || p)}`, `Leads ${few(bs.length, 'bill')}`) : 'Leads no bills'}</p><p class="people-on">${on.slice(0, 3).map(i => APP.phone.matches ? esc(i) : link(`#issue/${M.slug(i)}`, esc(i))).join(', ')}${on.length > 3 ? ` and ${on.length - 3} more` : ''}</p><p>${n ? `${few(n, 'job')} now` : esc(up(K.freeSay(p)))}</p></li>`; };
  el.innerHTML = `<h1 class="d">Team</h1><p class="u-sub">${few(l.length, 'person', 'people')}. ${free ? `${link('#bills?who=all&lead=nobody', `${few(free, 'bill')} ${free === 1 ? 'has' : 'have'} no lead`)}.` : 'Every bill has a lead.'}</p><ul class="people-team">${l.map(row).join('')}</ul>`;
} });

// ---------- the words on top, on a phone ----------
// Five words do not fit in a line there, and shorter ones would not say what they open. So they stand in two lines and none is cut (people.css). Find, in the bar below, stays the way back.
const FIVE = ['legislators', 'committees', 'team', 'coalitions', 'supporters'], on5 = () => APP.phone.matches && FIVE.includes(APP.at?.v) && !APP.at.a, backName = APP.backName;
APP.backName = () => on5() ? '' : backName();
APP.onDraw.push(() => document.documentElement.classList.toggle('people-tops', on5()));
