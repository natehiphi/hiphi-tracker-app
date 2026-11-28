// Look 4 (R-412): the single-issue page, drawn with the kit. No mockup exists for it, so this adds no design: today's content, order and words, in the
// pattern of the topic page (N4), the bill page (Mix-Bill) and the committee page (pub/l4/committee.js). Today's page (pub/rec/issue.js issuePage) still
// decides WHAT is shown and every sentence and state; this file renders it, reads the parts back and lays them out again with the kit, so a change
// to today's words reaches this page too. The action card keeps today's own nodes (their ids, classes and data-attributes), so rec/issue.js wire and
// bill.js wireBillParts keep working unchanged; only their look changes (topic.css). The row that only said "In the card above" is dropped: its bill is
// named in the card's first line.
import { S, esc, icon } from '../core.js';
import { t } from '../i18n.js';
import { hero, heroTop, roundButton, actions, deadline, dueArgs, sectionHead, row } from './kit.js';
import { model } from '../rec/issue.js';
import { billPath } from '../core.js';

const parse = html => { const d = document.createElement('div'); d.innerHTML = html; return d; };
const txt = (el, sel) => ((sel ? el?.querySelector(sel) : el)?.textContent || '').replace(/\s+/g, ' ').trim();
const KEY = 'hiphi_recfold2';   // today's folds remember their open state per person (rec/kit.js)
const opened = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
export const rememberFold = (name, open) => { try { const s = new Set(opened()); if (open) s.add(name); else s.delete(name); localStorage.setItem(KEY, JSON.stringify([...s])); } catch { /* closed next time */ } };

// Today's back link as the hero's round back button, with today's data-back behaviour.
function backTop(root, right) {
  const a = root.querySelector('a.bl-back'), href = a?.getAttribute('href') || '#/find', name = txt(a, 'span');
  return heroTop({ back: { href, label: !name || name === 'Back' ? t('Back') : t('Back to {name}', { name }) }, right }).replace('class="l4-round"', 'data-back class="l4-round"');
}
// Share and the ⋯ menu: today's handlers (data-rc-ishare, data-rc-imenu) and today's menu items.
function rightOf(root) {
  const sh = root.querySelector('[data-rc-ishare]'), menu = root.querySelector('#rc-imenu');
  return `${sh ? roundButton('share', t('Share'), { 'data-rc-ishare': sh.getAttribute('data-rc-ishare') }) : ''}${menu ? `<div class="bl-menuwrap l4i-menuwrap">${roundButton('ellipsis', t('More options'), { 'data-rc-imenu': '1', 'aria-expanded': 'false', 'aria-controls': 'rc-imenu' })}${menu.outerHTML}</div>` : ''}`;
}
// Today's rows (ul.rc-rows > li) as kit rows. Anything else in the li (a partner's line, a new-draft link) stays, under its row.
function rowsOf(ul, skip = () => false) {
  return [...ul.querySelectorAll(':scope > li')].map(li => {
    const a = li.querySelector('a.rc-row'); if (!a) return '';
    const o = { title: txt(a, '.rc-rname'), sub: txt(a, '.rc-rstat'), sub2: txt(a, '.rc-rpart'), tone: a.querySelector('.rc-rstat.warn, .rc-rstat .rc-warn') ? 'amber' : '', href: a.getAttribute('href'), mark: a.querySelector('.rc-lead')?.innerHTML || '' };
    if (skip(o)) return '';
    const extra = [...li.children].filter(c => c !== a).map(c => c.outerHTML).join('');
    return extra ? `<div class="l4i-rowx">${row(o)}${extra}</div>` : row(o);
  }).join('');
}
const fold = d => { const name = d.dataset.rcFold, open = d.hasAttribute('open'), ul = d.querySelector('ul.rc-rows'), prev = txt(d, '.rc-fp');
  return `<details class="l4t-fold l4i-fold" data-l4i-fold="${esc(name)}"${open ? ' open' : ''}><summary><span class="l4-row-text"><span class="l4-row-t">${esc(txt(d, '.rc-ft'))}</span>${prev ? `<span class="l4-row-s">${esc(prev)}</span>` : ''}</span><span class="l4-chev">${icon('chevron-down', { size: 20 })}</span></summary><div class="l4-list">${ul ? rowsOf(ul) : ''}</div></details>`; };

// What is under the card: today's sections in today's order.
function restOf(rest, lead) {
  if (!rest) return '';
  return [...rest.children].map(el => {
    if (el.matches('section.rc-sec') && el.querySelector('#rc-ibills-h')) {
      const rows = rowsOf(el.querySelector('ul.rc-rows') || document.createElement('ul'), o => lead && o.href === billPath(lead) && /^In the card/.test(o.sub)), note = txt(el, '.rc-note');
      return `<section class="l4-section l4i-sec" aria-labelledby="rc-ibills-h"><div class="l4-head"><h2 id="rc-ibills-h">${esc(txt(el, 'h2'))}</h2>${note ? `<p>${esc(note)}</p>` : ''}</div><div class="l4-list">${rows}</div></section>`;
    }
    if (el.matches('.rc-folds')) return `<div class="l4i-folds">${[...el.querySelectorAll('details[data-rc-fold]')].map(fold).join('')}</div>`;
    if (el.matches('ul.rc-rows')) return `<div class="l4-list l4i-record">${rowsOf(el)}</div>`;
    return `<div class="l4i-keep">${el.outerHTML}</div>`;   // "Where HB 1563 is now" (bill.js recWhere): today's own part
  }).join('');
}

// The page, or null when today's page is not the issue page (the address of an old coalition, which redirects).
export function issuePage(html, r, i) {
  const root = parse(html).firstElementChild; if (!root?.classList.contains('rc-iss')) return null;
  const m = i ? model(i) : { state: 'x' }, lead = m.state === 'ready' ? m.lead?.b : null;
  const name = root.querySelector('h1.bl-nick'), lede = root.querySelector('.bl-lede'), chip = txt(root, '.bl-rhrow .chip'), fp = root.querySelector('.rc-fwrap, .bl-rhrow > .rc-fpill');
  const card = root.querySelector('.rc-iact, section.rc-what'), rest = root.querySelector('.rc-irest'), pic = root.querySelector('.cm-art');
  const dl = lead ? deadline(dueArgs(lead)) : '';
  const body = `<div class="l4i-id"><h1 class="l4-h1 l4t-h1">${name?.innerHTML || esc(i?.name || '')}</h1>${lede ? `<p class="l4-lede l4t-lede">${lede.innerHTML}</p>` : ''}${chip ? `<span class="l4-kicker">${esc(chip)}</span>` : ''}</div>`
    + `${fp ? `<div class="l4i-follow">${fp.outerHTML}</div>` : ''}${dl}${pic ? `<div class="l4-hero-pic l4-billpic" aria-hidden="true">${pic.innerHTML}</div>` : ''}`;
  let acts = '';
  if (card) {
    const c = card.cloneNode(true);
    c.querySelectorAll('.btn.primary').forEach(b => b.classList.add('l4-main'));
    if (dl) {   // the hero's block says it, day first: drop the card's own due line, whichever state's markup it is
      c.querySelectorAll('p.due, p.bl-rwhen').forEach(p => p.remove());
      c.querySelectorAll('p, div').forEach(p => { if ([...p.children].every(k => k.tagName === 'SPAN') && /^Needs a hearing by\b/.test(p.textContent.trim())) p.remove(); });
    }
    // The one main button goes right under the hero (as the bill page does), with its small time line under it; the rest of the card follows.
    const btn = c.querySelector('.btn.primary.l4-main'), main = c.querySelector('.bl-slot') ? null : btn, mt = main?.nextElementSibling?.matches('p.bl-rmore') ? main.nextElementSibling : null;
    let first = '';
    if (main) { const w = document.createElement('div'); w.className = 'l4-mainwrap'; w.append(main); if (mt) { mt.classList.add('l4-note'); w.append(mt); } first = w.outerHTML; }
    acts = actions(first + c.outerHTML, t('Speak up'));
  }
  const kind = root.dataset.shape ? ` l4i-s${root.dataset.shape}` : '';
  return `<div class="rc-iss l4i l4t${kind}"${root.dataset.shape ? ` data-shape="${esc(root.dataset.shape)}"` : ''}>${hero({ top: backTop(root, rightOf(root)), body })}${acts}<div class="l4t-main l4i-main${card ? ' has-actions' : ''}">${restOf(rest, lead)}${!card && !rest ? [...root.children].filter(c => !c.matches('.bl-top, .bl-head')).map(c => c.outerHTML).join('') : ''}</div></div>`;
}
