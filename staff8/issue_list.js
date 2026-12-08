// staff8/issue_list.js · owner: the Issues builder (R-430 spec sections 1 and 8). The left column of Issues: whose issues (Mine · A teammate ·
// Everyone), Start a new issue (R-431: in staff8 itself, #/issues/new), a find box that narrows the list in place, The session as the first row,
// the Drafts group when there is a draft (R-398 piece 10: Mine and a teammate's, the drafts that person leads or started; Everyone's, every
// draft), then the issues in staff7's groups, each with its count and one line in spec section 1's marks. Looking never changes anything. The
// find box's words, the open folds and each list's scroll are kept for the tab (lui), so picking an issue or the minute's redraw never loses them.
import { esc, ic, btn, mark, avatar, row } from './parts.js';
import { issueHits, matchWords, norm } from '../staff7/find.js';
import { first } from '../staff7/steps.js';
import { advocate } from '../staff6/data.js';
import { lineOf, listHref, sessionHref, issueHref, listTitle, issueName, whenWords, n, draftsOf, missingOf } from './issue_model.js';

/** what the list keeps for this tab: q (the find box), top (each view's scroll), folds (groups opened or closed by hand), mates (the teammate list open), cur (the row last shown) */
export const lui = { q: '', top: {}, folds: {}, mates: false, cur: '' };
const viewKey = v => v.code || 'mine';
const FOLD_AT = 8, SHOW_FIRST = 6;   // a group of more than 8 shows its first 6 and "Show all N"

// one issue's row: its name, its one line (a mark, then quiet words), and on Everyone's and a teammate's list the lead's initials
function issueRow(x, view, ses, current, folded = false) {
  const l = lineOf(x, ses), lead = x.issue.owner_id ? advocate(x.issue.owner_id) : null;
  const showLead = view.kind !== 'mine' && lead && lead.is_active !== false && !(view.kind === 'person' && lead.id === view.person.id);
  const sub = `${mark(l.kind, l.lead)}${l.rest ? ` <span class="iss-rest">· ${esc(l.rest)}</span>` : ''}`;
  const right = showLead ? `${avatar(lead, { small: true })}<span class="vh">Led by ${esc(first(lead))}</span>` : '';
  return `<li data-issue="${esc(x.issue.id)}"${folded ? ' class="iss-x" hidden' : ''}>${row({ href: issueHref(view, x.issue.id), title: issueName(x.issue), sub, right, current })}</li>`;
}

// a draft's row: its name, "Draft" with its own mark (an open circle, never colour alone) and whether it is ready; the lead's initials as above
function draftRow(i, view, current) {
  const lead = i.owner_id ? advocate(i.owner_id) : null, ready = !missingOf(i).length;
  const showLead = view.kind !== 'mine' && lead && lead.is_active !== false && !(view.kind === 'person' && lead.id === view.person.id);
  const sub = `<span class="state st-mut iss-dmark">${ic('circle-dashed')}<span>Draft</span></span> <span class="iss-rest">· ${ready ? 'ready to publish' : 'only the team sees it'}</span>`;
  const right = showLead ? `${avatar(lead, { small: true })}<span class="vh">Led by ${esc(first(lead))}</span>` : '';
  return `<li data-issue="${esc(i.id)}" data-draft="1">${row({ href: issueHref(view, i.id), title: issueName(i), sub, right, current: String(i.id) === String(current.issue || '') })}</li>`;
}

/** listHTML({ view, m, ctx, current, h1 }) -> the left column's inside. current: { session } or { issue: id } (the row whose page shows); h1: the
 *  list's title is the page's h1 (on #/issues; an opened issue or the session has its own). */
export function listHTML({ view, m, ctx, current = {}, h1 = false }) {
  const me = ctx.me, H = h1 ? 'h1' : 'h2', mate = view.kind === 'person';
  const mates = ctx.people.filter(a => a.id !== me?.id).sort((p, q) => String(p.full_name).localeCompare(String(q.full_name), 'en'));
  const seg = (label, href, on, id) => `<a class="iss-seg" id="${id}" href="${href}"${on ? ' aria-current="true"' : ''}>${esc(label)}</a>`;
  const open = lui.mates;
  let h = `<div class="iss-head"><div class="iss-hrow"><${H} class="iss-title" id="issListH">${esc(listTitle(view))}</${H}>${btn({ label: 'Start a new issue', kind: 'quiet', icon: 'plus', href: '#/issues/new', id: 'issNewGo' })}</div>`
    + `<div class="iss-who" role="group" aria-label="Whose issues">${seg('Mine', listHref({ code: '' }), view.kind === 'mine' && !view.bad, 'issMine')}`
    + `<button class="iss-seg" type="button" id="issMate" aria-expanded="${open}" aria-controls="issMates"${mate ? ' aria-current="true"' : ''}><span>${mate ? esc(first(view.person)) : 'A teammate'}</span>${ic('chevron-down', 'iss-chev')}</button>`
    + `${seg('Everyone', listHref({ code: 'everyone' }), view.kind === 'all', 'issAll')}</div>`
    + `<ul class="iss-mates" id="issMates" aria-label="Which teammate"${open ? '' : ' hidden'}>${mates.map(a => `<li><a href="${esc(listHref({ code: a.initials }))}"${mate && view.person.id === a.id ? ' aria-current="true"' : ''}>${avatar(a, { small: true })}<span>${esc(a.full_name)}</span></a></li>`).join('')}</ul>`
    + `<form class="iss-find" id="issFindForm" role="search"><label class="vh" for="issFind">Find an issue by its name or a bill number</label>${ic('search')}<input id="issFind" type="search" placeholder="Find an issue or a bill number" autocomplete="off" spellcheck="false" value="${esc(lui.q)}"><button class="iss-clear" type="button" id="issFindX" aria-label="Clear the words"${lui.q ? '' : ' hidden'}>${ic('x')}</button></form></div>`;
  if (view.bad) h += `<p class="iss-note-bad">Nobody on the team goes by “${esc(view.bad)}”. These are your issues.</p>`;
  const nx = m.ses.next, sline = nx ? `${nx.row.label} · ${whenWords(nx.row.date)}` : 'The session has ended';
  h += `<ul class="iss-rows iss-sess" id="issSessRow"><li>${row({ href: sessionHref(view), title: 'The session', sub: esc(sline), icon: 'flag', current: !!current.session })}</li></ul>`;
  const drafts = draftsOf(view, me);
  if (!m.rows.length && !drafts.length) {
    h += `<p class="iss-empty">${view.kind === 'mine' ? 'You are not on an issue yet.' : view.kind === 'person' ? `${esc(first(view.person))} is not on an issue yet.` : 'No issue has a bill this session.'}${view.kind !== 'all' ? ` <a href="${esc(listHref({ code: 'everyone' }))}">See everyone’s issues</a>` : ''}</p>`;
  }
  if (drafts.length) h += `<section class="iss-g" data-g="drafts" aria-labelledby="ig-drafts"><h3 class="kick iss-gh" id="ig-drafts">Drafts <span class="iss-n" data-n="${drafts.length}">· ${drafts.length}</span></h3><ul class="iss-rows" id="il-drafts">${drafts.map(i => draftRow(i, view, current)).join('')}</ul></section>`;
  for (const g of m.groups) {
    // a long group shows its first rows and "Show all N" (staff7 folds the same way); the issue being shown is never folded away
    const gkey = `${viewKey(view)}|${g.k}`, isCur = x => String(x.issue.id) === String(current.issue || '');
    const fold = g.k !== 'stopped' && g.rows.length > FOLD_AT && !lui.folds[gkey] && !g.rows.slice(SHOW_FIRST).some(isCur);
    const rows = g.rows.map((x, i) => issueRow(x, view, m.ses, isCur(x), fold && i >= SHOW_FIRST)).join('');
    const more = fold ? `<p class="iss-more">${btn({ label: `Show all ${g.rows.length}`, kind: 'link', attrs: `data-all="${esc(gkey)}" aria-controls="il-${g.k}" aria-expanded="false"` })}</p>` : '';
    const head = `<h3 class="kick iss-gh" id="ig-${g.k}">${esc(g.label)} <span class="iss-n" data-n="${g.rows.length}">· ${g.rows.length}</span></h3>`;
    if (g.k === 'stopped') {   // folded until opened (and open when the issue shown is in it, or it is the only group)
      const key = `${viewKey(view)}|stopped`, has = g.rows.some(x => String(x.issue.id) === String(current.issue || ''));
      const isOpen = has || m.groups.length === 1 || !!lui.folds[key];
      h += `<details class="iss-g iss-fold" data-g="${g.k}" data-key="${esc(key)}"${isOpen ? ' open' : ''}><summary>${head}${ic('chevron-down', 'iss-chev')}</summary><ul class="iss-rows" aria-labelledby="ig-${g.k}">${rows}</ul></details>`;
    } else h += `<section class="iss-g" data-g="${g.k}" aria-labelledby="ig-${g.k}">${head}<ul class="iss-rows" id="il-${g.k}">${rows}</ul>${more}</section>`;
  }
  h += `<p class="iss-none" id="issNone" role="status" hidden></p>`;
  return h;
}

// ---------------------------------------------------------------------------------- the find box: narrows the list in place, never redraws it
function applyFind(list, m, q, ctx) {
  const words = matchWords(q).length ? q : '';
  const ids = words ? new Set(issueHits(m.rows.map(x => x.issue), words).map(i => String(i.id))) : null;
  if (ids) { const ws = matchWords(words); list.querySelectorAll('li[data-draft]').forEach(li => { const hay = ' ' + norm(li.querySelector('.row-t')?.textContent || ''); if (ws.every(alts => alts.some(a => hay.includes(' ' + a)))) ids.add(li.dataset.issue); }); }
  // while words are typed every match shows, folded or not; with none, a long group is folded again as it was
  list.querySelectorAll('li[data-issue]').forEach(li => { li.hidden = ids ? !ids.has(li.dataset.issue) : li.classList.contains('iss-x'); });
  list.querySelectorAll('.iss-g .iss-more').forEach(p => { p.hidden = !!ids; });
  let shown = 0;
  list.querySelectorAll('.iss-g').forEach(g => {
    const k = g.querySelectorAll('li[data-issue]:not([hidden])').length, c = g.querySelector('.iss-n');
    shown += k; g.hidden = !!ids && !k;
    if (c) c.textContent = ids ? `· ${k} of ${c.dataset.n}` : `· ${c.dataset.n}`;
    if (g.tagName === 'DETAILS') { if (ids && k) { if (!g.dataset.was) g.dataset.was = g.open ? '1' : '0'; g.open = true; } else if (!ids && g.dataset.was) { g.open = g.dataset.was === '1'; delete g.dataset.was; } }
  });
  const sess = list.querySelector('#issSessRow'); if (sess) sess.hidden = !!ids;
  const none = list.querySelector('#issNone');
  if (none) {
    none.hidden = !ids || shown > 0;
    none.innerHTML = ids && !shown ? `No issue in this list matches “${esc(q)}”. <a href="#/search?q=${encodeURIComponent(q)}">Search everything</a>` : '';
  }
  const x = list.querySelector('#issFindX'); if (x) x.hidden = !q;
}

const plainClick = e => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
/** bindList(list, { view, m, ctx, current, replace }): the find box, the teammate list, the fold, and the list's scroll kept. replace: an issue or
 *  the session is already open beside the list (a laptop), so picking another takes its place in Back's trail: Back and the X then leave
 *  the Issues pick for wherever the person came from, as the Calendar's picks do. */
export function bindList(list, { view, m, ctx, current = {}, replace = false }) {
  if (!list) return;
  const key = viewKey(view), inp = list.querySelector('#issFind'), form = list.querySelector('#issFindForm');
  if (lui.q) applyFind(list, m, lui.q, ctx);
  // the words are the list's own, not a form waiting to be sent: the minute's redraw may draw them again (it keeps them in lui.q)
  inp?.addEventListener('input', () => { lui.q = inp.value; inp.defaultValue = inp.value; applyFind(list, m, inp.value, ctx); });
  if (replace) list.addEventListener('click', e => {
    const a = e.target.closest('a.row'); if (!a || !plainClick(e)) return;
    e.preventDefault(); ctx.go(a.getAttribute('href'), { replace: true });
  });
  inp?.addEventListener('keydown', e => {
    if (e.key === 'Escape' && inp.value) { e.preventDefault(); inp.value = ''; inp.defaultValue = ''; lui.q = ''; applyFind(list, m, '', ctx); }
  });
  form?.addEventListener('submit', e => {   // Enter opens the first issue the words found
    e.preventDefault();
    const a = [...list.querySelectorAll('li[data-issue]:not([hidden]) a.row')].find(x => !x.closest('[hidden]') && !x.closest('details:not([open])'));
    if (a && lui.q) ctx.go(a.getAttribute('href'));
  });
  list.querySelector('#issFindX')?.addEventListener('click', () => { inp.value = ''; inp.defaultValue = ''; lui.q = ''; applyFind(list, m, '', ctx); inp.focus(); });
  // A teammate: a short list of names opens under the three choices; a name is a link, so Back works
  const mb = list.querySelector('#issMate'), ml = list.querySelector('#issMates');
  const setMates = on => { lui.mates = on; if (ml) ml.hidden = !on; mb?.setAttribute('aria-expanded', String(on)); };
  mb?.addEventListener('click', () => { setMates(ml.hidden); if (!ml.hidden) (ml.querySelector('[aria-current]') || ml.querySelector('a'))?.focus(); });
  ml?.addEventListener('click', e => { if (e.target.closest('a')) lui.mates = false; });
  ml?.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); setMates(false); mb.focus(); } });
  mb?.addEventListener('keydown', e => { if (e.key === 'Escape' && !ml.hidden) { e.preventDefault(); setMates(false); } });
  list.querySelectorAll('#issMine, #issAll').forEach(a => a.addEventListener('click', () => { lui.mates = false; }));
  // the fold remembers being opened or closed by hand (not while the find box opened it)
  list.querySelectorAll('details.iss-fold').forEach(d => d.addEventListener('toggle', () => { if (!d.dataset.was) lui.folds[d.dataset.key] = d.open; }));
  // "Show all N": the rest of a long group, in place, and kept open for the tab
  list.querySelectorAll('[data-all]').forEach(bt => bt.addEventListener('click', () => {
    const g = bt.closest('.iss-g'), firstHidden = g.querySelector('li.iss-x');
    lui.folds[bt.dataset.all] = true;
    g.querySelectorAll('li.iss-x').forEach(li => { li.classList.remove('iss-x'); li.hidden = false; });
    bt.closest('.iss-more').remove();
    firstHidden?.querySelector('a')?.focus();
  }));
  // the list's own scroll (a laptop's list scrolls by itself beside the page): kept for each view, and the row being shown brought into view when it changes
  const cur = current.session ? 'session' : String(current.issue || '');
  if (lui.top[key] != null) list.scrollTop = lui.top[key];
  if (cur && cur !== lui.cur && list.scrollHeight > list.clientHeight + 1) {
    const a = list.querySelector('a.row[aria-current]'), lr = list.getBoundingClientRect(), r = a?.getBoundingClientRect();
    if (r && (r.top < lr.top || r.bottom > lr.bottom)) list.scrollTop += r.top - lr.top - lr.height / 3;
  }
  lui.cur = cur;
  list.addEventListener('scroll', () => { lui.top[key] = list.scrollTop; }, { passive: true });
}
export { n };
