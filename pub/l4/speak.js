// Look 4 (R-424, Nate 29 Nov): the raised "Speak up" tab (pub/app.js TABS_L4) always opens this page, "Take action", at #/speak. It no longer
// jumps to one bill. The tab is one sky blue in every state, so there is no quiet look to mark.
//   1. The person's own items, in Home's order and words (pub/l4/home.js takeAction(): the same deck Home draws, not a second ranking). The
//      first is drawn big like Home's lead, with the page's ONE orange button; the next two are rows; "See all (N)" opens the rest in place.
//   2. Nothing of theirs needs them (or they follow nothing): HIPHI's open asks this week, as rows (top 3, then "See all"), no orange button.
//   3. Nothing anywhere (or the Legislature on break): the "You're all caught up" words and a Browse issues link.
// A bill opened from here lights Speak up because this screen's tab is 'speak' (app.js go() stores the lit tab in history.state.from).
import { S, esc, dismissed, suggestionList, recommendations } from '../core.js';
import { offSeason } from '../find.js';
import { t } from '../i18n.js';
import { takeAction, wireRoot } from './home.js';
import { hero, actions, sectionHead, quietLink, billRow } from './kit.js';

const DAY = 864e5, ready = () => !!(S.featured && S.pool), TOP = 3;
const dueAt = h => h.testimony_deadline && Date.parse(h.testimony_deadline) > Date.now() ? Date.parse(h.testimony_deadline) : Date.parse(h.scheduled_at);

// HIPHI's open asks, soonest first: HIPHI's own pick for the week, then every recommendation with a hearing in the next 7 days, as Find's top slot.
// STAND-IN until R-425 (the internal HIPHI priority algorithm Nate is designing) replaces this ranking: when it lands, change only this function.
function hiphiList() {
  if (offSeason()) return [];
  const skip = dismissed(), now = Date.now(), ok = r => { const h = r.st?.hearing; return !!h && !skip.has(r.b.id) && Date.parse(h.scheduled_at) > now && Date.parse(h.scheduled_at) < now + 7 * DAY; };
  const all = [...suggestionList(4).filter(ok).slice(0, 1), ...recommendations(200).filter(ok)];
  all.sort((x, y) => dueAt(x.st.hearing) - dueAt(y.st.hearing));   // (a tie keeps HIPHI's pick first: sort is stable)
  const seen = new Set(); return all.filter(r => !seen.has(r.b.id) && seen.add(r.b.id)).map(r => r.b);
}

// the first TOP rows, then the rest folded behind "See all (N)" (shown in place, no new address)
const list = (rows, n = rows.length, top = TOP) => `<div class="l4-list">${rows.slice(0, top).join('')}</div>${rows.length > top
  ? `<div class="l4-list l4s-more" data-s-more hidden>${rows.slice(top).join('')}</div><p class="l4s-all">${quietLink(esc(t('See all ({n})', { n })), { 'data-s-all': '', 'aria-expanded': 'false' })}</p>` : ''}`;

const page = ({ body = '', main = '', lead = '', state }) =>
  `<div class="l4s${state === 'mine' ? ' l4h' : ''}" data-l4s="${state}">${hero({ top: '', body })}${lead}<div class="l4s-main">${main}</div></div>`;

export default {
  tab: 'speak', tabs: true, ownTop: () => true, title: () => t('Take action'),
  render() {
    const ta = ready() && takeAction(); if (!ta) return '<div class="l4h-wait" aria-busy="true"></div>';
    const head = (h1, lede) => `<h1 class="l4-h1">${esc(h1)}</h1><p class="l4-lede">${esc(lede)}</p>`;
    if (ta.lead) {
      const p = ta.lead, n = ta.rows.length + 1;
      const body = `${head(t('Take action'), t('Your bills that need you most, soonest first.'))}${p.dl}<div class="l4h-words">${p.nameLink.replace(/<(\/?)h1/g, '<$1h2')}<p class="l4-lede">${p.lede}</p></div>`;
      const act = actions(`<div class="l4h-go">${p.before || ''}${p.go}${p.note ? `<span class="l4-note">${esc(p.note)}</span>` : ''}</div>`, t('Take action'));
      const rows = ta.rows.map(r => r.html);
      return page({ state: 'mine', body, lead: act, main: rows.length ? `<section class="l4-section">${sectionHead(t('Also needs you'))}${list(rows, n, TOP - 1)}</section>` : '' });
    }
    const bills = hiphiList();
    if (!bills.length) return page({ state: 'none', body: head(t('You’re all caught up'), t('Nothing needs you right now. When one of the bills on your issues has a hearing, a simple way to help shows up here.')),
      main: `<p>${quietLink(esc(t('Browse issues')), { href: '#/find' })}</p>` });
    return page({ state: 'hiphi', body: head(t('Take action'), t('Nothing on your issues needs you right now.')),
      main: `<section class="l4-section">${sectionHead(t('Top of HIPHI’s list this week'), t('Bills with a hearing soon where a voice helps.'))}${list(bills.map(b => billRow(b, { count: true })), bills.length)}</section>` });
  },
  wire() {
    const root = document.querySelector('#main .l4s'); if (!root) return;
    wireRoot(root);
    root.querySelectorAll('[data-s-all]').forEach(btn => btn.addEventListener('click', () => {
      root.querySelectorAll('[data-s-more]').forEach(el => { el.hidden = false; }); btn.closest('p')?.remove();
    }));
  },
};
