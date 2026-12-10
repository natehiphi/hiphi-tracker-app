// staff8 · Lawmakers (R-431 LAWMAKERS): staff7's Legislators area (R-398 pieces 12 to 14: legislators.js, leg_dir.js, legislator.js,
// more_committees.js) in staff8's look, on staff7's leg_data.js.
//   #/lawmakers                  a phone: the list (a find box, Mine, then House and Senate, or by committee); a laptop: the find box beside the Directory
//   #/lawmakers?view=directory   the Directory: everyone with their office phone and email (on a phone, a page of its own)
//   #/lawmaker/<id>              one lawmaker (lawmaker_page.js), beside the list on a laptop
//   #/committees, #/committee/<code>   every committee, and one committee with its members (lawmaker_cmte.js)
// Nate's decisions kept (work/R-398.md, 21 to 23 Nov): the list sits in the left column with the picked lawmaker on the right (21 Nov:
// "the legislator list is on the left menu as well"); find a lawmaker "a number of different ways" (name, district, town, committee,
// "chair"), grouped by why they matched; Group by Name or Committee; the Directory is what opens first ("a directory option that is what is
// opened when someone selects legislators from the more tab ... highly organized", 22 Nov), warm: "Who your bills are with now" on top, then
// everyone as cards By chamber, By island, By committee or A to Z, both the phone and Email on each in the quiet style (23 Nov), a
// leadership title in words with the chamber, and "3 of your bills" as a short tag. R-409 FLOW-15: the viewer's own are "Mine", never "Yours".
// R-431 fix round, 8 Dec (CR-3): on a laptop, while the Directory is open the left column keeps the find box and the Directory and Committees
// rows only, so each lawmaker shows once and the Directory's switch is the one grouping on screen; the list (and its Group by) comes back
// beside a picked lawmaker, where 21 Nov put it. "Who your bills are with now" is a plain card (--gsoft means a picked choice elsewhere).
// CR-10: on a phone the Directory is a phone book, one row each (name and district, the seat, then Call and Email as 44px buttons); the
// whole card is the lawmaker's own page. CR-7: a list's group labels are the small-capital kicker with " · N", as Issues draws them.
import { esc, ic, backBar, quiet, btn } from './parts.js';
import * as D from '../staff7/leg_data.js';
import { lawPh, legHref, reach, reachIcons, seg, pressed } from './lawmaker_parts.js';
import { lawmakerPane } from './lawmaker_page.js';
import { committeesPage, committeePage } from './lawmaker_cmte.js';
import { loadLegInfo } from './live.js';

// what the person typed and chose, kept for the tab (staff7/legislators.js:17); never saved anywhere
const U = { q: '', group: 'name', view: 'chamber' };
const DIR = '#/lawmakers?view=directory';
const VIEWS = [['chamber', 'By chamber'], ['island', 'By island'], ['committee', 'By committee'], ['az', 'A to Z']];
const NB = ' ';
const mineTitle = g => (g.key === 'yours' ? 'Mine' : g.title);
// what a lawmaker does, in one line: their first committee seat, chair first ("Chair, Senate Commerce and Consumer Protection"), as
// staff7's list says it (staff7/legislators.js:21), then a leadership title in words with the chamber (R-398, 23 Nov). A title never takes
// the seat's place: a chair is how staff find the person who can give a bill its hearing, and Mine is "the chairs of the committees that
// hold your bills now" (R-431 check, LAW-1).
const roleWords = l => [D.roleLine(l), D.leaderTitle(l)].filter(Boolean).join(' · ');

// ---------------------------------------------------------------------------------- the list
function rowHTML(l, { picked, note } = {}) {
  const on = picked != null && String(picked) === String(l.id);
  const sub = note ? `District ${l.district} · ${note}` : [`District ${l.district}`, roleWords(l)].filter(Boolean).join(' · ');
  return `<a class="law-r" href="${esc(legHref(l))}" data-id="${esc(l.id)}"${on ? ' aria-current="true"' : ''}>${lawPh(l)}<span class="law-rm"><span class="law-rn">${esc(l.name)}</span><span class="law-rs">${esc(sub)}</span></span></a>`;
}
const groupHTML = (key, title, rows, n, lv, why = '') => `<section class="law-g" id="law-g-${esc(key)}" aria-labelledby="law-gh-${esc(key)}"><h${lv} class="kick law-gh" id="law-gh-${esc(key)}">${esc(title)} <span class="law-n">· ${n}</span></h${lv}>${why ? `<p class="law-why">${esc(why)}</p>` : ''}<div class="law-rows">${rows}</div></section>`;
function groupsHTML(me, picked, lv) {
  const f = D.findLegs(U.q);
  if (f.q) {
    return f.total ? f.groups.map(g => groupHTML(g.key, g.title, g.items.map(i => rowHTML(i.l, { picked, note: i.note })).join(''), g.items.length, lv)).join('')
      : `<div class="law-nomatch">${quiet(`No lawmaker matches “${U.q.trim()}”.`, { icon: 'search' })}<p class="law-mut">Try a name, a district number, a town or a committee.</p></div>`;
  }
  const why = D.yoursSource(me) === 'contacts' ? 'The lawmakers you keep in touch with.' : 'The chairs of the committees that hold your bills now.';
  return D.listGroups(me, U.group).filter(g => g.items.length).map(g => groupHTML(g.key, mineTitle(g), g.items.map(l => rowHTML(l, { picked })).join(''), g.items.length, lv, g.key === 'yours' ? why : '')).join('');
}
function ctlHTML(me) {
  const f = D.findLegs(U.q);
  if (f.q) return `<p class="law-found"><span>${f.total} found</span>${btn({ label: 'Clear the words', kind: 'link', act: 'law-clear' })}</p>`;
  const by = `<div class="law-by"><span class="law-k" id="lawByL">Group by</span>${seg([{ key: 'name', label: 'Name', on: U.group === 'name' }, { key: 'committee', label: 'Committee', on: U.group === 'committee' }], { label: 'Group the lawmakers by', name: 'group' })}</div>`;
  if (U.group !== 'name') return by;
  const gs = D.listGroups(me, 'name').filter(g => g.items.length);
  return by + `<p class="law-jump"><span class="law-k">Jump to</span>${gs.map(g => `<button class="btn link" type="button" data-jump="law-g-${esc(g.key)}">${esc(mineTitle(g))}</button>`).join('')}</p>`;
}
function listHTML(me, { picked = null, dirOn = false, h1 = false, rows = true } = {}) {
  const lv = h1 ? 1 : 2, total = D.allLegs().length;
  return `<div class="law-list"><h${lv} class="law-lt">Lawmakers</h${lv}>`
    + `<form class="law-find" id="lawFind" role="search" action="#"><label class="vh" for="lawIn">Find a lawmaker by name, district, town or committee</label>${ic('search')}`
    + `<input id="lawIn" type="search" value="${esc(U.q)}" placeholder="Name, district, town or committee" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">`
    + `<button class="law-x" type="button" id="lawClear" aria-label="Clear the words"${U.q ? '' : ' hidden'}>${ic('x')}</button></form>`
    + `<p class="vh" id="lawLive" role="status" aria-live="polite"></p>`
    + `<nav class="law-places" aria-label="Lawmakers and committees"><a class="law-r law-pl" href="${DIR}"${dirOn ? ' aria-current="true"' : ''}><span class="law-ph law-phi" aria-hidden="true">${ic('list')}</span><span class="law-rm"><span class="law-rn">Directory</span><span class="law-rs">Phones and emails for all ${total}</span></span></a>`
    + `<a class="law-r law-pl" href="#/committees"><span class="law-ph law-phi" aria-hidden="true">${ic('landmark')}</span><span class="law-rm"><span class="law-rn">Committees</span><span class="law-rs">Every House and Senate committee and its members</span></span></a></nav>`
    + (rows ? `<div id="lawCtl">${ctlHTML(me)}</div><div id="lawGroups">${groupsHTML(me, picked, lv + 1)}</div>` : '') + `</div>`;
}

// ---------------------------------------------------------------------------------- the Directory
// a town line: the first three towns whole, then "and 4 more", never cut mid-word; while finding, a town that matches comes first (staff7/leg_dir.js:232-237)
function townsLine(l, q = '') {
  const t = (l.places || '').split(/,\s*/).map(x => D.plain(x.replace(/^and\s+/i, '')).trim()).filter(Boolean), w = D.normQ(q).replace(/^district\s*/, '');
  const hit = w && !/^\d+$/.test(w) ? t.findIndex(x => D.normQ(x).includes(w)) : -1;
  if (hit >= 3) t.unshift(...t.splice(hit, 1));
  return t.length > 3 ? `${t.slice(0, 3).join(', ')} and${NB}${t.length - 3}${NB}more` : t.join(', ');
}
function mineBlock(me, ids, lv) {
  const src = D.yoursSource(me), mine = D.yoursIds(me);
  if (ids || !src || !mine.size) return '';   // while the box holds words, the cards below are the answer
  const cache = new Map(), ob = l => (cache.get(l.id) || (cache.set(l.id, D.ourBills(l, me)), cache.get(l.id)));
  const legs = D.allLegs().filter(l => mine.has(l.id)).sort((a, b) => ob(b).yours - ob(a).yours || a.district - b.district);
  const head = src === 'chairs' ? 'Who your bills are with now' : 'People you keep in touch with';
  const card = l => {
    const sent = src === 'chairs' ? D.chairLine(l, me) : ob(l).yours > 0 ? `Has a say on ${ob(l).yours} of your bills.` : roleWords(l);
    return `<li class="law-mc" data-href="${esc(legHref(l))}">${lawPh(l)}<div class="law-mct"><p class="law-cn"><a href="${esc(legHref(l))}">${esc(l.name)}</a></p>${sent ? `<p class="law-mut">${esc(sent)}</p>` : ''}${reach(l)}</div></li>`;
  };
  return `<section class="law-mine" aria-labelledby="lawMineH"><h${lv} class="law-mh" id="lawMineH">${head}</h${lv}>${src === 'chairs' ? '<p class="law-mut">The chairs of the committees holding your bills.</p>' : ''}<ul class="law-mcs">${legs.map(card).join('')}</ul></section>`;
}
function dirCard(r, view, me, cache, q, lv, phone = false) {
  const l = r.l, ob = cache.get(l.id) || (cache.set(l.id, D.ourBills(l, me)), cache.get(l.id)), more = D.seatsOf(l.id).length - 1;
  const seat = view === 'committee' ? r.seats : (D.roleLine(l) ? D.roleLine(l) + (more > 0 ? ` and${NB}${more}${NB}more` : '') : '');
  const lead = D.leaderTitle(l), dist = `${view === 'chamber' ? '' : (l.chamber === 'S' ? 'Senate ' : 'House ')}District ${l.district}`;
  if (phone) {   // CR-10: one row: the name and district, their first seat (and any leadership title), then Call and Email as two 44px buttons
    const line = [view === 'committee' ? r.seats : D.roleLine(l), lead].filter(Boolean).join(' · ');
    const tag = ob.yours > 0 ? ` <span class="law-tag" aria-label="Has a say on ${ob.yours} of your bills">${ob.yours} of your bills</span>` : '';
    return `<li class="law-dr" data-href="${esc(legHref(l))}"><div class="law-drm"><h${lv} class="law-drn"><a href="${esc(legHref(l))}">${esc(l.name)}</a> <span class="law-drd">· ${esc(dist)}</span></h${lv}>`
      + `${line || tag ? `<p class="law-drs">${esc(line)}${tag}</p>` : ''}</div>${reachIcons(l)}</li>`;
  }
  const where = `${D.partyWord(l)} · ${dist}`, t = townsLine(l, q);
  return `<li class="law-card" data-href="${esc(legHref(l))}">${lawPh(l)}<div class="law-ct"><h${lv} class="law-cn"><a href="${esc(legHref(l))}">${esc(l.name)}</a></h${lv}>`
    + `<p class="law-cd">${esc(where)}</p>${t ? `<p class="law-mut">${esc(t)}</p>` : ''}${lead ? `<p class="law-cl">${esc(lead)}</p>` : ''}${seat ? `<p class="law-mut">${esc(seat)}</p>` : ''}`
    + `${ob.yours > 0 ? `<p class="law-tag" aria-label="Has a say on ${ob.yours} of your bills">${ob.yours} of your bills</p>` : ''}</div>${reach(l)}</li>`;
}
function dirBody(me, ids, lv, phone = false) {
  const secs = D.directorySections(U.view, ids), cache = new Map(), q = ids ? U.q : '';
  if (!secs.length) return `<div class="law-nomatch">${quiet('No one matches.', { icon: 'search' })}<p class="law-mut">Try a name, a district number, a town or a committee.</p></div>`;
  return secs.map(s => `<section class="law-ds" aria-labelledby="law-ds-${esc(s.key)}"><h${lv} class="kick law-gh law-dsh" id="law-ds-${esc(s.key)}">${esc(s.title)} <span class="law-n">· ${s.count}</span></h${lv}><ul class="${phone ? 'law-drows' : 'law-cards'}">${s.rows.map(r => dirCard(r, U.view, me, cache, q, lv + 1, phone)).join('')}</ul></section>`).join('');
}
const countText = (ids, total) => ids ? `${ids.size} of ${total}` : `${total} in all`;
function dirHTML(me, { h1 = false, phone = false } = {}) {
  const lv = h1 ? 1 : 2, f = D.findLegs(U.q), ids = f.q ? f.ids : null, total = D.allLegs().length;
  // a phone has its own find box here (the list is a page of its own there); it shares the words with the list's box
  const find = phone ? `<form class="law-find" id="lawDirFind" role="search" action="#"><label class="vh" for="lawDirIn">Find by name, district, town or committee</label>${ic('search')}<input id="lawDirIn" type="search" value="${esc(U.q)}" placeholder="Name, district, town or committee" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></form>` : '';
  return `<div class="law-dir"><h${lv} class="page-h law-dh" id="lawDirH">Directory</h${lv}><p class="lede">Everyone in the Senate and House, and the quickest way to reach each one.</p>${find}`
    + `<div id="lawDirMine">${mineBlock(me, ids, lv + 1)}</div>`
    + `<div class="law-dbar">${seg(VIEWS.map(([k, w]) => ({ key: k, label: w, on: U.view === k })), { label: 'Show the directory', name: 'dview' })}<span class="law-mut" id="lawDirN">${countText(ids, total)}</span></div>`
    + `<div id="lawDirBody">${dirBody(me, ids, lv + 1, phone)}</div></div>`;
}

// ---------------------------------------------------------------------------------- the page
/** page(route, ctx): #/lawmakers, #/lawmaker/<id>, #/committees, #/committee/<code> */
export function page(rt, ctx) {
  if (rt.name === 'committees') return rt.parts.length ? null : committeesPage(ctx);
  if (rt.name === 'committee') return rt.parts.length === 1 ? committeePage(rt.parts[0], ctx) : null;
  // live (R-432): Mine is the lawmakers whose team contact is me (migration 206), so the list reads the team's extras once, as a lawmaker's
  // page does, and draws again when they answer; on the practice copy and once read this does nothing
  loadLegInfo(() => ctx.refresh?.());
  const me = ctx.me, phone = ctx.phone;
  if (rt.name === 'lawmaker') {
    if (rt.parts.length !== 1) return null;
    const l = D.legOf(rt.parts[0]);
    if (!l) return { title: 'Lawmaker not found', html: `<div class="wrap reading law">${backBar(ctx)}<h1 class="page-h">We could not find that lawmaker.</h1><p class="lede">The link may be old, or they are no longer in the Legislature.</p><p class="acts"><a class="btn quiet" href="#/lawmakers">See every lawmaker</a></p></div>` };
    const pane = lawmakerPane(l, ctx);
    return {
      title: l.name, name: l.name, tick() {},
      html: `<div class="split law picked"><aside class="split-list law-col" id="lawList" aria-label="Lawmakers">${phone ? '' : listHTML(me, { picked: l.id })}</aside>`
        + `<section class="split-pane" id="lawPane" aria-labelledby="lawH1"><div class="wrap law-page">${backBar(ctx)}${pane.html}</div></section></div>`,
      bind(root) { const list = root.querySelector('#lawList'); if (!phone && list) { bindList(list, ctx, { onPick: true }); keepInView(list); } pane.bind(root.querySelector('#lawPane')); },
    };
  }
  if (rt.name !== 'lawmakers' || rt.parts.length) return null;
  const dir = rt.q.get('view') === 'directory';
  if (phone && dir) {   // a phone: the Directory is a page of its own, with Back to where it was opened from
    return { title: 'Directory · Lawmakers', name: 'the Directory', tick() {},
      html: `<div class="split law picked"><aside class="split-list law-col" id="lawList" aria-label="Lawmakers"></aside><section class="split-pane" id="lawPane" aria-labelledby="lawDirH"><div class="wrap law-page">${backBar(ctx)}${dirHTML(me, { h1: true, phone })}</div></section></div>`,
      bind(root) { bindDir(root.querySelector('#lawPane'), ctx); } };
  }
  // the list is the page (a phone), or the list with the Directory beside it (a laptop)
  return {
    title: 'Lawmakers', name: 'Lawmakers', tick() {},
    html: `<div class="split law"><aside class="split-list law-col" id="lawList" aria-label="Lawmakers">${phone ? backBar(ctx) : ''}${listHTML(me, { dirOn: !phone, h1: true, rows: phone })}</aside>`
      + `<section class="split-pane" id="lawPane"${phone ? '' : ' aria-labelledby="lawDirH"'}>${phone ? '' : `<div class="wrap law-page">${backBar(ctx)}${dirHTML(me)}</div>`}</section></div>`,
    bind(root) { bindList(root.querySelector('#lawList'), ctx, {}); if (!phone) bindDir(root.querySelector('#lawPane'), ctx); },
  };
}

// ---------------------------------------------------------------------------------- what the list and the Directory do, in place
// The find box narrows the list and the Directory as the person types, without drawing the page again (the box keeps its focus and caret).
function redrawFind(ctx) {
  const $ = id => document.getElementById(id), me = ctx.me, f = D.findLegs(U.q), total = D.allLegs().length;
  const picked = document.querySelector('#lawList .law-rows .law-r[aria-current]')?.dataset.id || null, lv = +(document.querySelector('#lawList .law-lt')?.tagName.slice(1) || 1);
  if ($('lawGroups')) $('lawGroups').innerHTML = groupsHTML(me, picked, lv + 1);
  if ($('lawCtl')) $('lawCtl').innerHTML = ctlHTML(me);
  if ($('lawClear')) $('lawClear').hidden = !U.q;
  if ($('lawLive')) $('lawLive').textContent = f.q ? (f.total ? `${f.total} found` : 'No lawmaker matches.') : '';
  const dlv = +($('lawDirH')?.tagName.slice(1) || 2), ids = f.q ? f.ids : null;
  if ($('lawDirMine')) $('lawDirMine').innerHTML = mineBlock(me, ids, dlv + 1);
  if ($('lawDirBody')) $('lawDirBody').innerHTML = dirBody(me, ids, dlv + 1, ctx.phone);
  if ($('lawDirN')) $('lawDirN').textContent = countText(ids, total);
  for (const id of ['lawIn', 'lawDirIn']) { const b = $(id); if (b && b !== document.activeElement && b.value !== U.q) b.value = U.q; }
}
function bindFindBox(box, ctx) {
  if (!box) return;
  box.addEventListener('input', () => { U.q = box.value; redrawFind(ctx); });
  box.addEventListener('keydown', e => { if (e.key === 'Escape' && box.value) { e.preventDefault(); e.stopPropagation(); box.value = ''; U.q = ''; redrawFind(ctx); } });
  // Enter opens the first lawmaker found (the list's first row, else the Directory's first card)
  box.closest('form')?.addEventListener('submit', e => {
    e.preventDefault();
    const a = document.querySelector('#lawGroups .law-r'), h = a ? a.getAttribute('href') : document.querySelector('#lawDirBody [data-href]')?.dataset.href;
    if (U.q.trim() && h) ctx.go(h);
  });
}
// a laptop: the picked lawmaker's row stays in sight in the list column (one opened from search or a link may sit far down the list)
function keepInView(list) {
  const r = list.querySelector('.law-rows .law-r[aria-current]'); if (!r) return;
  const a = list.getBoundingClientRect(), b = r.getBoundingClientRect(), top = Math.max(a.top, 0), bot = Math.min(a.bottom, innerHeight);
  if (b.top < top || b.bottom > bot) list.scrollTop += b.top - top - Math.max(0, (bot - top - b.height) / 3);
}
function bindList(el, ctx, { onPick = false } = {}) {
  if (!el) return;
  bindFindBox(el.querySelector('#lawIn'), ctx);
  el.addEventListener('click', e => {
    const t = e.target.closest('button, a'); if (!t || !el.contains(t)) return;
    if (t.id === 'lawClear' || t.dataset.act === 'law-clear') { U.q = ''; const b = el.querySelector('#lawIn'); if (b) { b.value = ''; b.focus(); } redrawFind(ctx); return; }
    if (t.dataset.group) { U.group = t.dataset.group; pressed(el.querySelector('.law-by'), 'group', U.group); redrawFind(ctx); el.querySelector(`[data-group="${U.group}"]`)?.focus(); return; }
    if (t.dataset.jump) { const g = document.getElementById(t.dataset.jump); if (g) { g.scrollIntoView({ block: 'start' }); g.querySelector('.law-r')?.focus({ preventScroll: true }); } return; }
    // beside the list, one lawmaker takes another's place, so Back still goes to where the list was opened from (as Issues does)
    if (onPick && t.matches('.law-rows .law-r')) { e.preventDefault(); ctx.go(t.getAttribute('href'), { replace: true }); }
  });
}
function bindDir(el, ctx) {
  if (!el) return;
  bindFindBox(el.querySelector('#lawDirIn'), ctx);
  el.addEventListener('click', e => {
    const t = e.target.closest('[data-dview]');
    if (t) { U.view = t.dataset.dview; pressed(t.closest('.law-seg'), 'dview', U.view); const f = D.findLegs(U.q), lv = +(document.getElementById('lawDirH')?.tagName.slice(1) || 2); el.querySelector('#lawDirBody').innerHTML = dirBody(ctx.me, f.q ? f.ids : null, lv + 1, ctx.phone); return; }
    if (e.target.closest('a, button')) return;   // the name, the phone and Email keep their own job
    const c = e.target.closest('.law-card, .law-mc, .law-dr'); if (c && c.dataset.href && !getSelection()?.toString()) ctx.go(c.dataset.href);   // a click anywhere on a card opens the lawmaker
  });
}
