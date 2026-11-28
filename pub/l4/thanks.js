// Look 4's Mahalo (?look4=1, R-412 step 2). Mockups: J4-Done (someone with a profile), N2-Done-Ask (no profile yet: the ask under the thank-you).
// helper.js calls V4.done(x, today) with today's own Mahalo markup (doneScreen / mailDoneScreen) and draws what comes back, so every word,
// the phone and email ask (alerts.js, drawn by helper.js's emailAsk), the follow's sentence with its Undo, the friend card, the story ask,
// the milestone chips and every data-hp button are today's, character for character. This file only re-sets them in look 4's layout: the
// ocean hero (close button, flower, "Mahalo, <name>!", the chip, the sentence), then the ask under it when there is one, "What happens next",
// the lei, the friend card. The bar is helper.js's own (Done, "Ask a friend to speak up", "Not now" with the ask's button); l4/thanks.css
// stacks it. Without this file (its import failed) or with look 4 off, the Mahalo is today's.
import { esc, icon } from '../kernel.js';
import { t } from '../i18n.js';
import { HP, V4 } from '../helper.js';
import { hero, lei } from './kit.js';

// The stylesheet comes with this module (pub/app.js's CSS list does not name it yet; see the report's "shared changes").
const CSS_HREF = 'pub/l4/thanks.css';
if (![...document.querySelectorAll('link[rel="stylesheet"]')].some(l => (l.getAttribute('href') || '').startsWith(CSS_HREF))) {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CSS_HREF; document.head.appendChild(l);
}

const FLOWER = `<svg class="l4t-flower" viewBox="-14 -14 28 28" aria-hidden="true">${[0, 72, 144, 216, 288].map(r => `<ellipse cx="0" cy="-6.6" rx="4.6" ry="6.6" fill="#F68B2C" transform="rotate(${r})"/>`).join('')}${[0, 72, 144, 216, 288].map(r => `<ellipse cx="0" cy="-6.2" rx="1.7" ry="4.2" fill="#FBB368" transform="rotate(${r})"/>`).join('')}<circle r="2.8" fill="#F4B223"/></svg>`;
const SPOTS = [[49, 24.5], [91, 32], [133, 36.5], [175, 38], [217, 36.5], [259, 32], [301, 24.5]];

// The lei with the flower that just opened shown on a soft halo (the halo breathes once, gently; Reduce Motion shows it still: thanks.css).
function leiBlock(x) {
  const total = 7, n = Math.min(total, HP.earned().filter(([k]) => k !== 'follow' && k !== 'stance').length);
  if (!n) return '';
  const fresh = !!x.milesShown?.length, [cx, cy] = SPOTS[n - 1];
  let svg = lei(n, { total });
  if (fresh) svg = svg.replace('<g transform=', `<circle class="l4t-halo" cx="${cx}" cy="${cy}" r="21" fill="#FCE3C8"/><g transform=`);
  const said = n === 1 ? t('1 flower so far.') : t('{n} flowers so far.', { n });
  return `<section class="l4t-lei" aria-label="${esc(t('Your lei'))}">${svg}<p><b>${esc(said)}</b>${fresh ? ` ${esc(t('This one opened just now.'))}` : ''}</p></section>`;
}

V4.done = (x, today) => {
  const tpl = document.createElement('template'); tpl.innerHTML = today;
  const kids = [...tpl.content.children], heroEl = kids.find(k => k.classList.contains('hp-hero'));
  if (!heroEl) return null;   // an unfamiliar Mahalo: leave today's as it is
  const pick = sel => heroEl.querySelector(sel);
  const h = pick('.hp-mahalo'), lede = pick('.hp-lede'), told = pick('.hp-told');
  const chips = [...heroEl.querySelectorAll('.hp-miles .chip')].map(c => `<span class="l4t-chip">${c.innerHTML}</span>`).join('');
  const extra = [...heroEl.children].filter(k => !k.matches('.hp-badge, .hp-mahalo, .hp-lede, .hp-miles, .hp-told')).map(k => k.outerHTML).join('');   // the practice note
  const top = `<div class="l4t-top"><button type="button" class="l4-round" data-hp="close" aria-label="${esc(t('Close'))}">${icon('x', { size: 24 })}</button>${FLOWER}</div>`;
  const body = `<div class="l4t-title"><h1 class="l4-h1 l4t-h1" id="hp-done-t" tabindex="-1">${h ? h.innerHTML : 'Mahalo!'}</h1>${chips ? `<div class="l4t-chips" aria-label="${esc(t('Milestones you just earned'))}">${chips}</div>` : ''}</div>
    ${extra}${lede ? `<p class="l4-lede l4t-lede">${lede.innerHTML}</p>` : ''}${told ? `<p class="l4-lede l4t-lede">${told.innerHTML}</p>` : ''}`;
  const rest = kids.filter(k => k !== heroEl);
  const friend = rest.filter(k => k.matches('.hp-friend, .hp-friended')), others = rest.filter(k => !friend.includes(k));
  const ni = others.findIndex(k => k.matches('.hp-next'));
  const before = ni < 0 ? [] : others.slice(0, ni), next = ni < 0 ? null : others[ni], after = ni < 0 ? others : others.slice(ni + 1);
  const nextHtml = next ? `<div class="l4t-next"><span class="l4t-mark">${icon('landmark', { size: 22 })}</span><div>${next.innerHTML.replace(/<h3\b/, '<h2').replace(/<\/h3>/, '</h2>')}</div></div>` : '';
  const html = [before.length ? `<div class="l4t-asks">${before.map(k => k.outerHTML).join('')}</div>` : '', before.length ? '' : leiBlock(x), nextHtml, before.length ? leiBlock(x) : '',
    friend.length ? `<div class="l4t-friend">${friend.map(k => k.outerHTML.replace(/<h3\b/, '<h2').replace(/<\/h3>/, '</h2>')).join('')}</div>` : '', after.length ? `<div class="l4t-after">${after.map(k => k.outerHTML).join('')}</div>` : ''].join('');
  return `<div class="l4t">${hero({ top, body })}<div class="l4t-main${before.length ? ' has-ask' : ''}">${html}</div></div>`;
};
