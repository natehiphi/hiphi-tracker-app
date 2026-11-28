// Look 4 (R-412): the committee list and one committee's page, drawn with the kit (pub/l4/kit.js). No mockup exists for them (Nate 28 Nov:
// "clicking on a committee doesn't look right"), so this adds no design: today's content, order and words, in the pattern of the topic page
// (N4) and the bill page (Mix-Bill). Today's pages (pub/rec/committees.js recList and recDetail) still decide WHAT is shown, who is first, every
// sentence and every state; this file reads what they draw and lays it out again with the kit's parts, so a change to today's words or
// order reaches this page too. The hearing's testimony button keeps today's address (the bill's /testify).
import { S, esc, icon, retryReference } from '../core.js';
import { app } from '../kernel.js';
import { t } from '../i18n.js';
import { hero, heroTop, actions, deadline, mainButton, secondButton, quietLink, sectionHead, row, billRow } from './kit.js';
import { backRow, dueOf, byDue } from '../rec/act.js';
import { recList, recDetail, hearingsAt, ours } from '../rec/committees.js';
import { cmteFailed, cmteFail, billsAt } from '../committees.js';
import { billPath } from '../core.js';
import base from '../committees.js';

const SHOW = 6;
const parse = html => { const d = document.createElement('div'); d.innerHTML = html; return d; };
const txt = (el, sel) => ((sel ? el?.querySelector(sel) : el)?.textContent || '').replace(/\s+/g, ' ').trim();

// Today's back row ("Committees", "Your lawmakers", or the page behind) as the hero's round back button, with today's data-back behaviour.
function backTop(def, label) {
  const a = parse(backRow(def, label)).querySelector('a'), href = a?.getAttribute('href') || def, name = txt(a, 'span') || label;
  return heroTop({ back: { href, label: name === 'Back' ? t('Back') : t('Back to {name}', { name }) } }).replace('class="l4-round"', 'data-back class="l4-round"');
}
// Today's rows (.rc-row) as the data a kit row takes. The photo, when there is one, is the row's mark.
const rowsOf = root => [...root.querySelectorAll('a.rc-row')].map(a => ({ title: txt(a, '.rc-rname'), sub: txt(a, '.rc-rstat'), tone: a.querySelector('.rc-rstat.warn') ? 'amber' : '', href: a.getAttribute('href'), mark: a.querySelector('.rc-lead')?.innerHTML || '' }));
// Rendered rows (HTML strings), the first n shown and the rest behind "Show all N" (today's recMore, in the kit's words).
function list(items, n, key) {
  if (!items.length) return '';
  return `<div class="l4-list" id="l4c-more-${key}">${items.map((h, i) => i < n ? h : h.replace(/^<(a|div)/, '<$1 hidden')).join('')}</div>`
    + (items.length > n ? `<button type="button" class="l4c-all" data-l4c-all="${key}" aria-expanded="false" aria-controls="l4c-more-${key}">${esc(t('Show all {n}', { n: items.length }))}${icon('chevron-down', { size: 20 })}</button>` : '');
}
// A closed fold: its title, a one-line preview of what is inside, and the rows (today's recFold).
const fold = (name, f, inner) => `<details class="l4c-fold" data-l4c-fold="${esc(name)}"><summary><span class="l4-row-text"><span class="l4-row-t">${esc(f.title)}</span>${f.prev ? `<span class="l4-row-s">${esc(f.prev)}</span>` : ''}</span><span class="l4-chev">${icon('chevron-down', { size: 20 })}</span></summary><div class="l4c-fin">${inner}</div></details>`;
const foldsOf = root => [...root.querySelectorAll('details[data-rc-fold]')].map(d => ({ name: d.dataset.rcFold, title: txt(d, '.rc-ft'), prev: txt(d, '.rc-fp'), note: txt(d, '.cmt-anote'), rows: rowsOf(d) }));
const shell = (cls, top, body, below = '', acts = '') => `<div class="l4c ${cls}">${hero({ top, body })}${acts}<div class="l4c-main${acts ? ' has-actions' : ''}">${below}</div></div>`;
const foldsHtml = fs => fs.length ? `<div class="l4c-folds">${fs.map(f => fold(f.name, f, `${f.note ? `<p class="l4c-note">${esc(f.note)}</p>` : ''}${list(f.rows.map(r => row(r)), f.name === 'cmt-agenda' ? 8 : 400, f.name)}`)).join('')}</div>` : '';

function listPage() {
  const root = parse(recList()), back = backTop('#/legislators', 'Your lawmakers'), h1 = txt(root, 'h1') || 'Committees';
  const wk = root.querySelector('#cmt-wk')?.closest('section');
  // They did not load: said under the page's name, with Try again (today's cmteFail).
  if (!wk) return shell('l4c-list', back, `<h1 class="l4-h1 l4c-h1">${esc(h1)}</h1>`, cmteFail('the committees', 'h2'));
  const lede = txt(root, '.rc-lede'), rows = rowsOf(wk);
  const sec = `<section class="l4-section l4c-sec">${sectionHead(txt(wk, 'h2'))}${rows.length ? list(rows.map(r => row(r)), SHOW, 'wk') : `<p class="l4c-none">${esc(txt(wk, '.cmt-none'))}</p>`}</section>`;
  return shell('l4c-list', back, `<h1 class="l4-h1 l4c-h1">${esc(h1)}</h1>${lede ? `<p class="l4-lede l4c-lede">${esc(lede)}</p>` : ''}`, `${sec}${foldsHtml(foldsOf(root))}`);
}

function detailPage(route) {
  const code = route.code, c = (S.committees || {})[code], root = parse(recDetail(route)), back = backTop('#/committees', 'Committees');
  if (!c && cmteFailed()) return shell('l4c-one', back, '', cmteFail('this committee'));
  if (!c) return shell('l4c-one', back, `<h1 class="l4-h1 l4c-h1">${esc(txt(root, 'h1'))}</h1><p class="l4-lede l4c-lede">${esc(txt(root, '.rc-empty p'))}</p>`, secondButton(esc(t('Committees')), { href: '#/committees' }));
  const eye = txt(root, '.rc-eye'), lede = txt(root, '.rc-lede'), next = hearingsAt(code)[0], card = root.querySelector('.rc-act');
  // The one hearing: the day-first deadline block in the hero; today's button and its time line under it, at today's address.
  let dl = '', acts = '';
  if (next && card) {
    dl = deadline({ due: next.h.testimony_deadline || '', hearing: next.h.scheduled_at }) || `<p class="l4-kicker l4c-when">${esc(txt(card, '.rc-awhen span'))}</p>`;
    const say = txt(card, '.rc-ah');   // today's card title ("Speak up for Youth mental health app pilot"): the hero names the bill, as Find's soonest-deadline block does
    dl += `${say ? `<h2 class="l4c-say">${esc(say)}</h2>` : ''}<p class="l4c-atext">${esc(txt(card, '.rc-atext'))}</p>`;
    const btn = card.querySelector('a.btn'), more = txt(card, '.rc-amore');
    // The written deadline has passed: the bill page's words for that state (pub/actions.js testifyLabel), not "Help me write testimony".
    const late = !(next.h.testimony_deadline && Date.parse(next.h.testimony_deadline) > Date.now());
    if (btn) acts = actions(`<div class="l4-mainwrap">${mainButton(esc(late ? t('Send late testimony') : txt(btn)), { href: btn.getAttribute('href') })}${more ? `<span class="l4-note">${esc(more)}</span>` : ''}</div>`, t('Speak up'));
  }
  const body = `<div class="l4c-id">${eye ? `<div class="l4-kicker">${esc(eye)}</div>` : ''}<h1 class="l4-h1 l4c-h1">${esc(txt(root, 'h1'))}</h1>${lede ? `<p class="l4-lede l4c-lede">${esc(lede)}</p>` : ''}</div>${dl}`;
  const nextLine = root.querySelector('.cmt-next, .loadfail.inline')?.outerHTML || '';
  const [chair, mail] = [...root.querySelectorAll('.rc-hrow a.rc-link')];
  const people = (chair ? row({ title: txt(chair, 'span'), href: chair.getAttribute('href'), mark: icon('user', { size: 24 }) }) : '')
    + (mail ? quietLink(`${icon('mail', { size: 20 })}<span>${esc(txt(mail, 'span'))}</span>`, { href: mail.getAttribute('href'), 'aria-label': mail.getAttribute('aria-label'), class: 'l4c-mail' }) : '');
  // HIPHI's bills here: the kit's one bill row, in today's order (by what is due).
  const bills = billsAt(code).filter(ours).map(b => ({ b, due: dueOf(b, code) })).sort(byDue);
  const sec = root.querySelector('#cmt-bills')?.closest('section');
  const here = `<section class="l4-section l4c-sec">${sectionHead(txt(sec, 'h2'))}${bills.length ? list(bills.map(x => billRow(x.b, { href: billPath(x.b) })), SHOW, 'bills')
    : `<p class="l4c-none">${esc(txt(sec, '.rc-empty p'))}</p>${quietLink(esc(txt(sec, '.cmt-all')), { href: '#/allbills' })}`}</section>`;
  return shell('l4c-one', back, body, `${nextLine ? `<div class="l4c-next">${nextLine}</div>` : ''}${people ? `<div class="l4c-people">${people}</div>` : ''}${here}${foldsHtml(foldsOf(root))}`, acts);
}

export default {
  ...base,
  tab: 'find',   // Issues lists Committees, so they belong under it (the lawmaker pages stay under You)
  ownTop: true,
  render(route) { return route.name === 'committee' ? detailPage(route) : listPage(); },
  wire() {
    const main = document.getElementById('main') || document;
    main.querySelectorAll('[data-l4c-all]').forEach(b => b.onclick = () => {
      const box = document.getElementById('l4c-more-' + b.dataset.l4cAll), rest = box ? [...box.querySelectorAll(':scope > [hidden]')] : [];
      rest.forEach(el => { el.hidden = false; }); b.remove(); rest[0]?.focus?.({ preventScroll: true });
    });
    main.querySelectorAll('[data-cmt-next]').forEach(el => el.onclick = () => { delete S.cmteNext[el.dataset.cmtNext]; app.render(); });
    main.querySelector('[data-reref]')?.addEventListener('click', retryReference);
  },
};
