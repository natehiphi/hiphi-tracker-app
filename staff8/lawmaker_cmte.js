// staff8 · Lawmakers (R-431 LAWMAKERS): the committees. Read-only.
//   #/committees        every House and Senate committee with its chair and how many of our bills are in it now
//                       (staff7/more_committees.js: House first, then Senate, by name)
//   #/committee/<code>  one committee: its chair and vice chair, our bills in it now, its coming hearings and its members. This is the one
//                       page per committee: staff8's Search used to draw its own (#/search/committee/<code>), which now opens this one.
import { S } from '../staff6/data.js';
import { esc, ic, backBar, quiet, section, kv, row } from './parts.js';
import { billNo } from '../staff7/steps.js';
import { isAlive } from '../staff7/standing.js';
import { placeOf } from '../staff7/place.js';
import * as D from '../staff7/leg_data.js';
import { infoOf, billRowHTML, rowsStyle } from './bills.js';
import { lawPh, legHref, cmteHref, reach, enc } from './lawmaker_parts.js';

const CHAMBER = { S: 'Senate', H: 'House' };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const ROLE = { chair: 'Chair', vice_chair: 'Vice chair' };
const RANK = { chair: 0, vice_chair: 1 };

/** oursIn(code) -> our tracked bills that are in this committee now (the same rule as Search's committee page, R-430) */
const oursIn = code => (S.bills || []).filter(b => b.tracked !== false && isAlive(b) && (placeOf(b).cmte.codes || []).includes(code));
/** membersOf(code) -> [{ l, role }], the chair, the vice chair, then the members by surname */
export const membersOf = code => (S.committeeMembers || []).filter(x => x.committee === code).map(x => ({ l: D.legOf(x.legislator_id), role: x.role })).filter(x => x.l)
  .sort((a, b) => (RANK[a.role] ?? 2) - (RANK[b.role] ?? 2) || String(a.l.sort_name).localeCompare(String(b.l.sort_name), 'en'));
/** groups() -> [['House', [committee...]], ['Senate', [...]]] (staff7/more_committees.js:9-13) */
export function committeeGroups() {
  const all = Object.entries(S.committees || {}).map(([code, c]) => ({ ...c, code: c.code || code }));
  const of = ch => all.filter(c => c.chamber === ch).sort((a, b) => D.plain(a.name).localeCompare(D.plain(b.name)) || String(a.code).localeCompare(String(b.code)));
  return [['House', of('H')], ['Senate', of('S')]].filter(([, l]) => l.length);
}
const chairOf = c => { const m = membersOf(c.code).find(x => x.role === 'chair'); return m ? m.l.name : c.chair || ''; };

/** committeesPage(ctx) -> the list of every committee */
export function committeesPage(ctx) {
  const groups = committeeGroups(), n = new Map();
  for (const b of (S.bills || []).filter(x => x.tracked !== false && isAlive(x))) for (const k of placeOf(b).cmte.codes || []) n.set(k, (n.get(k) || 0) + 1);
  const rowOf = c => {
    const ch = chairOf(c), k = n.get(c.code) || 0;
    const sub = [ch ? `Chair ${esc(ch)}` : 'No chair listed', k ? plural(k, 'of our bills is in it now', 'of our bills are in it now').replace(/^1 of our bills is/, 'One of our bills is') : ''].filter(Boolean).join(' · ');
    return `<li>${row({ href: cmteHref(c.code), title: D.plain(c.name || c.code), no: c.code, sub, icon: 'landmark', right: ic('chevron-right') })}</li>`;
  };
  const body = groups.map(([name, list]) => section(name, `<ul class="law-crows">${list.map(rowOf).join('')}</ul>`, { count: list.length, id: 'law-c-' + name.toLowerCase() })).join('');
  return {
    title: 'Committees', name: 'Committees',
    html: `<div class="wrap reading law law-cmtes">${backBar(ctx)}<h1 class="page-h">Committees</h1><p class="lede">Every House and Senate committee this session. Open one to see our bills in it, its hearings and its members.</p>`
      + (body || quiet('No committees are loaded yet.')) + `</div>`,
    tick() {},
  };
}

/** committeePage(code, ctx) -> one committee, or null when there is no such committee */
export function committeePage(code0, ctx) {
  const key = String(code0 || '').replace(/\s/g, '').toUpperCase(), c = S.committees?.[key] || S.committees?.[code0];
  if (!c) {
    return { title: 'Committee not found', html: `<div class="wrap reading law">${backBar(ctx)}<h1 class="page-h">We could not find that committee.</h1><p class="lede">The link may be old or mistyped.</p><p class="acts"><a class="btn quiet" href="#/committees">See every committee</a></p></div>` };
  }
  const k = c.code || key, ch = CHAMBER[c.chamber] || '', name = D.plain(c.name || k);
  const ours = oursIn(k).map(b => infoOf(b)).sort((x, y) => (x.next.t ?? Infinity) - (y.next.t ?? Infinity) || billNo(x.b).localeCompare(billNo(y.b), 'en', { numeric: true }));
  // coming hearings: one line per sitting (the same time and room), linked to the hearing's own page
  const now = Date.now(), sits = new Map();
  for (const h of S.hearings || []) {
    if (h.status !== 'scheduled' || Date.parse(h.scheduled_at) <= now || !String(h.committee || '').split('/').includes(k)) continue;
    const s = `${h.scheduled_at}|${h.room || ''}`; if (!sits.has(s)) sits.set(s, { h, n: 0 }); sits.get(s).n++;
  }
  const hs = [...sits.values()].sort((a, b) => a.h.scheduled_at.localeCompare(b.h.scheduled_at));
  const when = t => new Date(t).toLocaleString('en-US', { timeZone: 'Pacific/Honolulu', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const mem = membersOf(k), chair = mem.find(x => x.role === 'chair'), vice = mem.find(x => x.role === 'vice_chair');
  const personLink = (x, text) => x ? `<a href="${esc(legHref(x.l))}">${esc(x.l.name)}</a>` : esc(text || 'None listed');
  const memRow = x => `<li class="law-m">${lawPh(x.l)}<div class="law-mm"><p><a class="law-mn" href="${esc(legHref(x.l))}">${esc(x.l.name)}</a></p><p class="law-mut">${esc([ROLE[x.role] || 'Member', D.partyWord(x.l), `District ${x.l.district}`].filter(Boolean).join(' · '))}</p></div>${reach(x.l)}</li>`;
  const html = `<div class="wrap reading law law-cmte">${backBar(ctx)}<p class="kick">${esc(ch ? `${ch} committee` : 'Committee')}</p><h1 class="page-h">${esc(name)} <span class="bn-no">· ${esc(k)}</span></h1>`
    + `<div class="law-facts">${kv([['Chair', personLink(chair, c.chair)], ['Vice chair', personLink(vice, c.vice_chair)]])}</div>`
    + section('Our bills in it now', ours.length ? `<div class="bl-rows" style="${rowsStyle(ours)}">${ours.map(x => billRowHTML(x)).join('')}</div>` : quiet('None of the team’s bills is in this committee now.'), { count: ours.length })
    + section('Coming hearings', hs.length ? `<ul class="law-hear">${hs.map(s => `<li><a class="row" href="#/hearing/${enc(s.h.id)}"><span class="row-i">${ic('calendar')}</span><span class="row-m"><span class="row-t">${esc(when(s.h.scheduled_at))}</span><span class="row-s">${esc([s.h.room ? `Room ${String(s.h.room).replace(/^(conference )?room\s*/i, '')}` : '', plural(s.n, 'of our bills', 'of our bills').replace(/^1 of our bills$/, 'One of our bills')].filter(Boolean).join(' · '))}</span></span><span class="row-r">${ic('chevron-right')}</span></a></li>`).join('')}</ul>` : quiet('No hearing is scheduled.'), { count: hs.length })
    + section('Members', mem.length ? `<ul class="law-ms">${mem.map(memRow).join('')}</ul>` : quiet('No members are listed.'), { count: mem.length })
    + `</div>`;
  return { title: `${name} (${k})`, name: `${ch ? ch + ' ' : ''}${name}`, html, tick() {} };
}
