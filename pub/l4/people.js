// Look 4 (R-412): "Your lawmakers" and one lawmaker's page, drawn with the kit (pub/l4/kit.js). No mockup exists for them, so this adds no
// design: today's calm-redesign pages (pub/rec/people.js, drawn through pub/people.js) are built first, exactly as today, and then laid out
// in look 4's parts: the deep-ocean hero with the white back button (and the lawmaker's photo and name), the one card's action riding over
// the ridge as the orange main button, plain rows (the kit's row classes), the closed cards as the topic page's folds. Nothing is retyped:
// every word, id, class and data-attribute that people.js's wire() and rec/people.js's wireRec() look for is today's, moved, not rebuilt
// (the address field, its privacy line, the suggestions, the email composer, the hello letter, "email_start", hiphi_districts, the directory).
import { esc, icon } from '../core.js';
import { t } from '../i18n.js';
import { hero, heroTop, actions } from './kit.js';
import base from '../people.js';

// today's row classes, in the kit's names (rec/kit.js wireKit looks at .rc-fold, [data-rc-showall] and li[hidden] only)
const ROWS = [[/\brc-row\b/g, 'l4-row'], [/\brc-lead\b/g, 'l4-mark'], [/\brc-rtext\b/g, 'l4-row-text'], [/\brc-rname\b/g, 'l4-row-t'],
  [/\brc-rstat warn\b/g, 'l4-row-s amber'], [/\brc-rstat\b/g, 'l4-row-s'], [/ rc-box\b/g, ''], [/\brc-link\b/g, 'rc-link l4-quiet']];
const rows = html => ROWS.reduce((h, [re, to]) => h.replace(re, to), html);

function lay(html, route) {
  const tpl = document.createElement('template'); tpl.innerHTML = html;
  const root = tpl.content.querySelector('.pp-rec'); if (!root) return html;
  const known = root.classList.contains('pp-rknown'), person = root.classList.contains('pp-rperson');
  const backA = root.querySelector(':scope > .rc-top a.rc-back'), head = root.querySelector('.rc-head');
  const h1 = head?.querySelector('h1'), lede = head?.querySelector('.rc-lede'), photo = head?.querySelector('.pp-photo'), dist = head?.querySelector('.pp-rdist'), yours = head?.querySelector('.pp-ryours');
  const aside = root.querySelector('.rc-cols > aside');
  const title = h1?.textContent || (root.querySelector('h1') ? '' : base.title(route));
  const name = backA?.querySelector('span')?.textContent || '';
  root.querySelector(':scope > .rc-top')?.remove(); head?.remove();
  // The card's own heading, sentence and hearing chip lead in the hero, over the button they are for (moved, not retyped); the button, its
  // "About 2 minutes" line, the composer and the other ways stay in the card under the ridge.
  const lead = aside?.querySelector('.rc-act, .rc-card'); let ask = '';
  if (lead) for (const sel of ['.rc-awhen', '.rc-ah', '.rc-atext']) { const el = lead.querySelector(sel); if (el) { el.classList.add('l4p-ask-' + sel.slice(4)); ask += el.outerHTML; el.remove(); } }
  const card = aside ? aside.innerHTML : ''; aside?.remove();
  const cols = root.querySelector('.rc-cols'); if (cols) cols.replaceWith(...cols.querySelectorAll(':scope > div'));
  const body = `${title ? `<div class="l4p-id">${photo ? `<span class="l4p-photo">${photo.outerHTML}</span>` : ''}<div class="l4p-name">${yours ? `<span class="l4-kicker">${esc(yours.textContent.trim())}</span>` : ''}<h1 class="l4-h1 l4p-h1">${esc(title)}</h1>${dist ? `<p class="l4-lede l4p-dist">${esc(dist.textContent)}</p>` : ''}</div></div>${lede ? `<p class="l4-lede l4p-lede">${esc(lede.textContent)}</p>` : ''}` : ''}${ask ? `<div class="l4p-ask">${ask}</div>` : ''}`;
  const top = heroTop({ back: backA ? { href: backA.getAttribute('href'), label: t('Back to {name}', { name }) } : null }).replace('<a class="l4-round"', '<a class="l4-round" data-back');
  const cls = `pp rc-pp pp-rec l4p${known ? ' pp-rknown' : ''}${person ? ' pp-rperson' : ''}`;
  return `<div class="${cls}">${hero({ top, body })}${card ? actions(card, t('Take part')) : ''}<div class="l4p-main${card ? '' : ' l4p-up'}">${rows(root.innerHTML)}</div></div>`;
}

export default {
  ...base,
  ownTop: true,
  render(route) { return lay(base.render(route), route); },
};
