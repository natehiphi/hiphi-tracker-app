// Look 4 (R-412): Issues, the Find tab. J5 (the first screen: one search box, the soonest deadline in the big slot, the others due soon,
// six topic tiles, HIPHI's lists, every bill and committees as quiet rows) and J7 (a search: one answer, the best match, "You can act now"
// with the one orange button, "Still moving", HIPHI's list, and the ones that did not advance folded last).
// The search itself is find.js's (its matching rules, its state S.fd, its live queries, its box wiring); this file draws what it finds and
// puts its painter in findHooks, as pub/rec/find.js does. Nothing here counts a search (no database change). The #/list/<slug>, issue
// and category pages stay find.js's own render (another builder takes them), drawn under the kit's tokens.
import { S, app, esc, icon, nick, plain, spaced, billPath, sessionInfo, issuesOf, stopOf, isResolution, dismissed, suggestionList, recommendations, noteShown, findBill } from '../core.js';
import { posInfo } from '../kernel.js';
import { skeleton, loadFail } from '../ui.js';
import F0, { parse, startSearch, capNote, issueMatches, peopleMatches, findHooks, wireSearch, offSeason, hiphis, shows, ensureHearings } from '../find.js';
import { stopped } from '../mybills.js';
import { pubNow, fromGroups, viaPartner, fromPath, pIssuePath, billsInfo } from '../partners.js';
import { testifyLabel } from '../letters.js';
import { t } from '../i18n.js';
import { loadMarks, issueMark } from '../art.js';
import { issuesMoving } from './topic.js';
import { dayShort } from '../v2/slide.js';
import { hero, deadline, deadlineState, dueArgs, dueLine, mainButton, quietLink, sectionHead, row, billRow, TILE_MARK, tileMarkUrl as markUrl } from './kit.js';
export { headerSuggest } from '../find.js';

const F = S.fd, DAY = 864e5;
const tile = c => `<a class="l4-tile" href="#/find/category/${esc(c.key)}">${TILE_MARK[c.key] ? `<img src="${esc(markUrl(TILE_MARK[c.key]))}" alt="" width="40" height="40" decoding="async">` : ''}<span>${esc(c.name)}</span></a>`;
const tiles = () => (S.cats || []).length ? `<div class="l4-tiles">${S.cats.map(tile).join('')}</div>` : '';
const section = (title, inner, sub = '') => `<section class="l4-section" aria-label="${esc(title)}">${sectionHead(title, sub)}${inner}</section>`;
const list = rows => `<div class="l4-list">${rows.join('')}</div>`;
const disc = ic => `<span class="l4f-disc" aria-hidden="true">${icon(ic, { size: 22 })}</span>`;
const quietRow = (title, sub, href) => `<a class="l4f-qrow" href="${esc(href)}"><span class="l4-row-text"><span class="l4-row-t">${esc(title)}</span>${sub ? `<span class="l4-row-s">${esc(sub)}</span>` : ''}</span><span class="l4-chev">${icon('chevron-right', { size: 20 })}</span></a>`;
const moreList = (rows, n, key, label) => {
  if (rows.length <= n || F.more['l4:' + key]) return list(rows);
  return `${list(rows.map((r, i) => i < n ? r : r.replace(/^<a /, '<a hidden ').replace(/^<div /, '<div hidden ')))}<div class="l4f-more">${quietLink(esc(label), { 'data-l4more': key })}</div>`;
};

// ---------- what is due soon (the bills Find would suggest, then every other hearing this week) ----------
const dueAt = h => h.testimony_deadline && Date.parse(h.testimony_deadline) > Date.now() ? Date.parse(h.testimony_deadline) : Date.parse(h.scheduled_at);
function dueList() {
  if (offSeason()) return { feat: null, rest: [], pick: null };
  const skip = dismissed(), now = Date.now(), ok = r => { const h = r.st?.hearing; return !!h && !skip.has(r.b.id) && Date.parse(h.scheduled_at) > now && Date.parse(h.scheduled_at) < now + 7 * DAY; };
  const seen = new Set(), all = [];
  const add = r => { if (seen.has(r.b.id)) return; seen.add(r.b.id); all.push({ r, b: r.b, h: r.st.hearing }); };
  const pickR = suggestionList(4).filter(ok)[0] || null;
  if (pickR) add(pickR);
  recommendations(200).filter(ok).forEach(add);
  all.sort((x, y) => dueAt(x.h) - dueAt(y.h));
  let feat = all[0] || null; const pick = pickR ? all.find(e => e.b.id === pickR.b.id) : null;
  if (feat && pick && dueAt(pick.h) === dueAt(feat.h)) feat = pick;   // a tie goes to HIPHI's pick, which keeps its label
  const rest = all.filter(e => e !== feat);
  noteShown([feat, ...rest.slice(0, 3)].filter(Boolean).map(e => e.r), 'find');
  return { feat, rest, pick };
}
const withChip = (html, on) => on ? html.replace('<span class="l4-row-text">', `<span class="l4-row-text"><span class="l4f-chip">${esc(t('HIPHI’s pick for you'))}</span>`) : html;
// "SB 3234 · HIPHI supports": the third line of a bill row, taken from the kit's own row so the words are one source.
const idLine = b => [spaced(b.bill_number), posInfo(b)?.text].filter(Boolean).join(' · ');
function featured(d) {
  const e = d.feat; if (!e) return '';
  const args = dueArgs(e.b); if (!deadlineState(args)) return '';
  const isPick = d.pick && d.pick.b.id === e.b.id;
  return `<a class="l4f-feat" href="${esc(billPath(e.b))}"><span class="l4f-kick">${esc(isPick ? t('HIPHI’s pick for you') : t('Soonest deadline'))}</span>
    <span class="l4f-featrow"><span class="l4f-feattext">${deadline(args)}<span class="l4f-featname">${esc(nick(e.b) || e.b.title || spaced(e.b.bill_number))}</span><span class="l4f-featnum">${esc(idLine(e.b))}</span></span>
    <span class="l4f-go" aria-hidden="true">${icon('arrow-right', { size: 24 })}</span></span></a>`;
}

// ---------- browse (J5) ----------
const openWords = si => si.nextOpen ? new Date(si.nextOpen + 'T12:00:00-10:00').toLocaleDateString('en-US', { timeZone: 'Pacific/Honolulu', weekday: 'long', month: 'long', day: 'numeric' }) : 'in January';
const PW = { asked: new Set(), busy: 0 };
function pwHave(ids) {
  const need = [...new Set(ids)].filter(id => id && !PW.asked.has(id));
  if (need.length) {
    need.forEach(id => PW.asked.add(id)); PW.busy++;
    const known = need.map(findBill).filter(Boolean), missing = need.filter(id => !findBill(id));
    (missing.length ? billsInfo(missing) : Promise.resolve(new Map()))
      .then(m => { const got = [...m.values()].filter(Boolean); got.forEach(b => { if (!findBill(b.id)) S.extra[b.id] = b; }); return ensureHearings([...known, ...got]); })
      .catch(e => console.error(e)).finally(() => { PW.busy--; paint(); });
  }
  return !PW.busy;
}
const STANCE_SAID = { support: 'supports it', oppose: 'opposes it', mixed: 'has mixed views on it' };
const pIssueRow = i => row({ title: i.name, sub: `From a partner: ${i.partner_name} ${STANCE_SAID[i.stance] || STANCE_SAID.mixed}`, href: pIssuePath(i.partner_slug, i.slug) });
function pwGroup(g) {
  const bills = g.bills.map(findBill).filter(Boolean).sort((x, y) => stopped(x) - stopped(y));
  const rows = [...bills.map(b => billRow(b)), ...g.issues.map(pIssueRow)]; if (!rows.length) return '';
  return `<section class="l4-section"><div class="l4-head"><h2><a class="l4f-hlink" href="${esc(fromPath(g.slug))}">${esc(g.name)}</a></h2>${g.about ? `<p>${esc(g.about)}</p>` : ''}</div>${list(rows.slice(0, 3))}</section>`;
}
function partnersFind() {
  const gs = fromGroups(), none = { top: '', foot: '' }; if (!gs.length) return none;
  if (!pwHave(gs.flatMap(g => [...g.bills, ...g.issues.flatMap(i => i.bill_ids || [])]))) return none;
  const via = viaPartner(), first = via ? gs.find(g => g.slug === via.slug) || null : null, rest = gs.filter(g => g !== first);
  return { top: first ? pwGroup(first) : '', foot: rest.map(pwGroup).join('') };
}
function browse() {
  const si = sessionInfo(), off = si.phase !== 'in', d = dueList(), pw = partnersFind(), lists = S.lists || [];
  const rows = d.rest.map(e => withChip(billRow(e.b, { count: true }), d.pick && d.pick.b.id === e.b.id));
  const voices = rows.length ? section(t('Needs voices this week'), moreList(rows, 2, 'voices', t('See more with a hearing this week'))) : '';
  const listsSec = lists.length ? section(t('Lists from HIPHI'), list(lists.map(l => row({ title: l.title, sub: S.listFollows?.has(l.id) ? 'You follow this list' : l.description || '', href: `#/list/${encodeURIComponent(l.slug)}`, mark: disc('list') }))),
    offSeason() ? 'Follow a list now and its bills come to you as HIPHI adds them.' : 'Follow a list to follow its bills, plus any HIPHI adds later.') : '';
  return `${off ? `<p class="l4f-off">The Legislature is on break until ${esc(openWords(si))}. You can still look up any ${si.recapYear} bill and see what happened to it.</p>` : ''}${pw.top}${voices}
    ${(S.cats || []).length ? section(t('Browse by topic'), tiles()) : ''}${listsSec}${pw.foot}
    <nav class="l4f-foot" aria-label="More to look up">${quietRow(t('Every bill HIPHI tracks'), '', '#/allbills')}${quietRow(t('Committees'), '', '#/committees')}
      <a class="l4f-pass" href="#/week">Pass this week’s asks on to a group</a></nav>`;
}

// ---------- a search (J7) ----------
const HELP_RE = /\b(testify\w*|testimony|hearings?|how)\b/, LAW_RE = /\b(senators?|representatives?|represents?|legislators?|lawmakers?|my rep)\b/;
function places(q) {
  const s = plain(q), out = [];
  if (LAW_RE.test(s)) out.push(row({ title: 'Your lawmakers', sub: 'Find who represents you', href: '#/legislators', mark: disc('landmark') }));
  if (HELP_RE.test(s)) out.push(row({ title: 'How to testify', sub: 'Help with hearings and testimony', href: '#/help', mark: disc('circle-help') }));
  return out;
}
const whoRows = q => peopleMatches(q).map(p => { const code = /^#\/committee\/(.+)$/.exec(p.href)?.[1];
  return row({ title: code ? (S.committees?.[code]?.name || p.title.replace(/\s*\([A-Z0-9]+\)$/, '')) : p.title, sub: p.sub, href: p.href, mark: disc(p.icon || 'landmark') }); });
const catsFor = P => (P.words || []).length ? (S.cats || []).filter(c => P.words.every(w => w.pre.test(plain(c.name)))) : [];
const listsFor = P => (P.words || []).length ? (S.lists || []).filter(l => P.words.every(w => w.pre.test(plain(`${l.title} ${l.description || ''}`)))) : [];
function pIssueMatches(q) {
  const dd = pubNow(), P = parse(q); if (!dd?.issues?.length || P.num) return [];
  const ws = P.words.filter(w => w.w.length > 2); if (!ws.length) return [];
  const hits = dd.issues.filter(i => ws.every(w => w.pre.test(plain(`${i.name} ${i.description || ''}`)))).slice(0, 6);
  return hits.length && pwHave(hits.flatMap(i => i.bill_ids || [])) ? hits : [];
}
// One bill row in a search (J6/J7): the kit's billRow; a bill with no nickname and no sentence of its own shows its number and kind
// ("SCR 100 · Resolution") and the Legislature's title as it wrote it (two lines at most, by CSS), never the number twice. Not recased:
// lowercasing an ALL-CAPS title also lowercased place names ("kailua"), and the Legislature's own titles stay as written.
const sentence = s => String(s || '').replace(/\s+/g, ' ').trim().replace(/[.;]+$/, '');
function srow(b, o = {}) {
  if (nick(b) || b.hiphi_summary || b.description) return billRow(b, o);
  const num = spaced(b.bill_number), title = sentence(b.title) || num, p = posInfo(b), line = dueLine(deadlineState(dueArgs(b)), !!o.count);
  return row({ title, sub: line, tone: line ? 'amber' : '', sub2: [num, isResolution(b) ? t('Resolution') : t('Bill'), p?.text].filter(Boolean).join(' · '), href: o.href || billPath(b), mark: issueMark(issuesOf(b)[0], { size: 44 }) });
}
let SHOWN = null;   // how many bills the results below actually list: the count in the hero says the same number
const countText = (res, P) => { const n = SHOWN ?? res.total ?? res.length; return !n ? t('No bills match') : n === 1 ? t('1 bill matches') : `${n}${res.more && SHOWN == null ? '+' : ''} ${t('bills match')}`; };
function fold(key, title, bills, open) {
  const uniq = [...new Set(bills.map(b => nick(b) || spaced(b.bill_number)))], names = uniq.slice(0, 3).join(', ') + (uniq.length > 3 || bills.length > uniq.length ? ` ${t('and others')}` : '');
  return `<details class="l4f-fold" data-l4fold="${esc(key)}"${open || F.more['l4f:' + key] ? ' open' : ''}><summary><span class="l4-row-text"><span class="l4-row-t">${esc(title)} · ${bills.length}</span><span class="l4-row-s">${esc(names)}</span></span><span class="l4-chev">${icon('chevron-down', { size: 20 })}</span></summary>${moreList(bills.map(b => srow(b)), 10, 'g-' + key, `${t('Show all')} ${bills.length}`)}</details>`;
}
// J7: under the deadline block the bill's row does not say the deadline again; it says when the hearing is.
const actRow = x => { const r = billRow(x.b, { href: undefined }), d = dayShort(x.h.scheduled_at);
  return r.replace(/(<span class="l4-row-t">[\s\S]*?<\/span>)<span class="l4-row-s amber">[^<]*<\/span>/, `$1<span class="l4-row-s">${esc(`${t('Hearing')} ${d}`)}</span>`); };
function resultsBody(q, res) {
  const P = parse(q); SHOWN = null;
  if (P.num) {
    if (!res.length) return `<p class="l4f-empty">${esc(`No bill has the number “${q}”.`)}</p>${quietLink(esc(t('See every bill HIPHI tracks')), { href: '#/allbills' })}`;
    SHOWN = res.length;
    return `${section(t('Bills'), moreList(res.map(b => srow(b)), 10, 'n-' + P.key, `${t('Show all')} ${res.length}`))}${capNote(res)}`;
  }
  const bills = res.filter(b => !/^GM/i.test(b.bill_number));
  const cats = catsFor(P), direct = issueMatches(q), seen = new Set(direct.map(i => i.id)), iss = [...direct];
  for (const b of bills) if (!stopped(b) && hiphis(b) && shows(b, P)) for (const i of issuesOf(b)) if (!seen.has(i.id)) { seen.add(i.id); iss.push(i); }
  const pl = places(q), who = whoRows(q), pw = pIssueMatches(q), ls = listsFor(P);
  let live = bills.filter(b => !stopped(b)), gone = bills.filter(stopped);
  if (pl.length && res.fewer) { live = []; gone = []; }
  SHOWN = live.length + gone.length;
  if (!cats.length && !iss.length && !who.length && !live.length && !gone.length && !pl.length && !pw.length && !ls.length)
    return `<p class="l4f-empty">${esc(`Nothing matches “${q}”. Try one word, like e-cigarettes, a bill number like HB 1563, or a lawmaker’s name.`)}</p>${section(t('Browse by topic'), tiles())}`;
  // The one best match: a topic when a topic's name has the words, else the first issue.
  let best = '';
  if (cats[0]) { const c = cats[0], n = issuesMoving(c.key);   // the topic page's own count, in its words ("9 issues moving"); off season it draws none
    best = row({ title: c.name, sub: c.description || '', sub2: n ? `${t('Topic')} · ${n === 1 ? t('1 issue moving') : t('{n} issues moving', { n })}` : t('Topic'), href: `#/find/category/${c.key}`, mark: TILE_MARK[c.key] ? `<img src="${esc(markUrl(TILE_MARK[c.key]))}" alt="" width="44" height="44">` : '' }); }
  else if (iss[0]) best = row({ title: iss[0].name, sub: iss[0].description || '', sub2: t('Issue'), href: `#/issue/${iss[0].slug}` });
  // Names first (Nate 29 Nov): words that match a lawmaker's or a committee's name put that person or committee in Best match, and the rest of "People and committees"
  // sits directly under it, above the bills. (peopleMatches is empty for a bill number, which stays bill-first above.) The topic or issue it displaces goes down to "Issues".
  const nameFirst = who.length > 0, bestWho = nameFirst ? who[0] : '', whoRest = nameFirst ? who.slice(1) : [];
  const topicRow = nameFirst && best ? [best] : [];
  if (nameFirst) best = bestWho;
  const otherIss = cats[0] ? [] : iss.slice(nameFirst ? 0 : 1, 7);   // J7 is one answer: a topic that matches is the answer, so its issues are not listed again
  const now = Date.now(), hearingOf = b => { const st = stopOf(b); return st.hearingState === 'scheduled' && st.hearing && Date.parse(st.hearing.scheduled_at) > now ? st.hearing : null; };
  const act = live.map(b => ({ b, h: hearingOf(b) })).filter(x => x.h).sort((x, y) => dueAt(x.h) - dueAt(y.h));
  // The card holds only the bills due at the deadline its heading names; the other bills with a hearing follow as plain rows with their own day-first lines.
  const first = act[0], card = first ? act.filter(x => dueAt(x.h) === dueAt(first.h)) : [], cardIds = new Set(card.map(x => x.b.id));
  const later = act.filter(x => !cardIds.has(x.b.id)).map(x => x.b), actIds = new Set(act.map(x => x.b.id)), moving = [...later, ...live.filter(b => !actIds.has(b.id))];
  let actHtml = '';
  if (card.length) { const a = card[0], late = !!a.h.testimony_deadline && Date.parse(a.h.testimony_deadline) <= now;
    actHtml = `<section class="l4-section" aria-label="${esc(t('You can act now'))}"><div class="l4-head"><h2>${esc(t('You can act now'))} · ${card.length}</h2></div><div class="l4f-act">${deadline(dueArgs(a.b))}${list(card.map(x => actRow(x)))}
      <div class="l4f-actbtn">${mainButton(esc(testifyLabel(a.b, a.h, late)), { 'data-helper': a.h.id, 'data-bill': a.b.id })}<span class="l4-note">${esc(t('About 10 minutes the first time'))}</span></div></div></section>`; }
  return `${best ? `<section class="l4-section" aria-label="${esc(t('Best match'))}"><h2 class="l4f-small">${esc(t('Best match'))}</h2>${best}</section>` : ''}
    ${whoRest.length ? section('People and committees', list(whoRest)) : ''}
    ${pl.length ? `<div class="l4-section">${list(pl)}</div>` : ''}${actHtml}
    ${moving.length ? section(`${t('Still moving')} · ${moving.length}`, moreList(moving.map(b => srow(b)), 10, 'm-' + P.key, `${t('Show all')} ${moving.length}`)) : ''}
    ${otherIss.length || topicRow.length ? section(t('Issues'), list([...topicRow, ...otherIss.map(i => row({ title: i.name, sub: i.description || '', href: `#/issue/${i.slug}` }))]))  : ''}
    ${ls.length ? section(ls.length === 1 ? t('A list from HIPHI') : t('Lists from HIPHI'), list(ls.map(l => row({ title: l.title, sub: `${t('Picked by HIPHI')}${l.bills ? ` · ${l.bills} ${l.bills === 1 ? t('bill') : t('bills')}` : ''}`, href: `#/list/${encodeURIComponent(l.slug)}`, mark: disc('list') })))) : ''}
    ${!nameFirst && who.length ? section('People and committees', list(who)) : ''}${pw.length ? section('From our partners', list(pw.map(pIssueRow))) : ''}
    ${gone.length ? fold('gone', t('Did not advance this year'), gone, !cats.length && !iss.length && !moving.length && !act.length) : ''}${capNote(res)}`;
}
function results(q) {
  const P = parse(q), ready = F.key === P.key && !F.busy;
  if (ready && F.err) return loadFail({ inline: true, what: 'the results', id: 'fd-err', cls: 'fd-err', retry: { 'data-retry': '1' } });
  if (!ready || !F.res) return F.shown ? `<div class="fd-stale" inert>${resultsBody(F.shown.q, F.shown.res)}</div>` : skeleton(3);
  F.shown = { q, res: F.res };
  return resultsBody(q, F.res);
}

// ---------- the page ----------
function page(q) {
  q = (q || '').trim();
  if (q !== F.cur) F.cur = q;
  if (q) startSearch(q);
  const busy = !!(q && F.busy), d = dueList(), main = q ? results(q) : browse();
  const top = `<div class="l4f-bar"><button type="button" class="l4-round l4f-back" aria-label="${esc(t('Back'))}">${icon('arrow-left', { size: 24 })}</button>
    <form class="fd-search l4f-form" role="search" action="#" novalidate>
      <h1 class="l4f-h1"><label for="q">Find issues and bills</label></h1>
      <div class="l4f-pill fd-box${busy ? ' busy' : ''}">${icon('search', { size: 22 })}<span class="fd-spin" aria-hidden="true">${icon('loader-circle')}</span>
        <input id="q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" aria-label="Search issues and bills"
          placeholder="${matchMedia('(max-width: 359px)').matches ? 'e-cigarettes or HB 1563' : 'Try e-cigarettes, HB 1563 or a name'}" value="${esc(q)}">
        <button type="button" class="l4f-clear fd-clear" aria-label="Clear search"${q ? '' : ' hidden'}><span>${icon('x', { size: 14 })}</span></button></div>
    </form></div>`;
  return `<div class="fd l4f${q ? ' is-q' : ''}" data-page="find">${hero({ top, body: `${featured(d)}<p class="l4f-count" id="l4f-count"${q ? '' : ' hidden'}>${q && F.res ? esc(countText(F.res, parse(q))) : ''}</p>` })}
    <p class="sr" role="status" id="fd-status"></p>
    <div class="l4f-main" id="fd-results">${main}</div></div>`;
}
const said = () => !F.cur ? '' : F.busy ? 'Searching' : F.err ? 'Search did not work' : F.res ? `Results for “${F.cur}”` : '';
function paint() {
  if (document.body.dataset.screen !== 'find') return;
  const box = document.getElementById('fd-results'); if (!box) { app.render(); return; }
  box.innerHTML = F.cur ? results(F.cur) : browse();
  wireResults(box, true);
  document.querySelector('.l4f')?.classList.toggle('is-q', !!F.cur);
  const c = document.getElementById('l4f-count'); if (c) { c.hidden = !F.cur; c.textContent = F.cur && F.res && !F.busy ? countText(F.res, parse(F.cur)) : ''; }
  document.querySelector('.fd-box')?.classList.toggle('busy', !!(F.cur && F.busy) || F.pending);
  const st = document.getElementById('fd-status'); if (st) st.textContent = said();
}
findHooks.paint = paint;
function wireResults(box, links) {
  if (!box) return;
  box.querySelectorAll('[data-l4more]').forEach(b => b.addEventListener('click', () => { F.more['l4:' + b.dataset.l4more] = true; box.querySelectorAll('[hidden]').forEach(x => { if (x.matches('.l4-row')) x.hidden = false; }); b.parentElement.remove(); }));
  box.querySelectorAll('[data-l4fold]').forEach(d => d.addEventListener('toggle', () => { F.more['l4f:' + d.dataset.l4fold] = d.open; }));
  box.querySelectorAll('[data-helper]').forEach(el => el.onclick = () => app.openHelper(el.dataset.bill, el.dataset.helper));
  box.querySelectorAll('[data-retry]').forEach(el => el.onclick = () => { F.cache.delete(F.key); F.key = null; if (F.cur) startSearch(F.cur); paint(); });
  if (links) box.querySelectorAll('a[href^="#/"]').forEach(a => a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); app.go(a.getAttribute('href')); }));
}

export default {
  tab: 'find',
  ownTop: r => r?.name === 'find',
  title: r => F0.title(r),
  render(r) { return r.name === 'find' ? page(r.q) : F0.render(r); },
  wire(r) {
    if (r.name !== 'find') { F0.wire(r); return; }
    const root = document.querySelector('.l4f'); if (!root) return;
    wireSearch(); wireResults(document.getElementById('fd-results'), false);
    loadMarks().then(() => paint());   // the first draw comes before marks.json: draw the rows once more when it is in (issueMark answers '' until then)
    root.querySelector('.l4f-back')?.addEventListener('click', () => root.querySelector('.fd-clear')?.click());
    const st = document.getElementById('fd-status'); if (st) st.textContent = said();
    if (S.fdFocus) { root.querySelector(S.fdFocus)?.focus({ preventScroll: true }); S.fdFocus = null; }
    // The round search buttons (topic page, Every bill) come here as #/find?focus=1: the field is focused, then the mark leaves the address.
    if (/[?&]focus=1(&|$)/.test(location.hash)) {
      const f = () => document.getElementById('q')?.focus({ preventScroll: true }); f(); setTimeout(f, 120);   // after the router's own move of focus to the page
      try { const h = location.hash.replace(/([?&])focus=1&?/, '$1').replace(/[?&]$/, ''); history.replaceState(history.state, '', h); } catch { /* ignore */ }
    }
  },
};
