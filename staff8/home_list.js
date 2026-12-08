// staff8/home_list.js · the List Home (R-430 spec section 5; staff7's frame on Home): the list on the left (To do, the later line,
// Waiting on others, Suggested), the picked thing on the right. The right opens on the overview: the greeting, the FIRST card only
// in A's large style, then This week and the team line. Everything it says comes from today.js, the Guide's own model.
import { esc, row, section } from './parts.js';
import { todayModel, headHTML, cardsHTML, todoRow, laterHTML, sortHTML, waitingRows, suggestedRows, weekHTML, teamHTML } from './today.js';

const dec = h => { try { return decodeURIComponent(h); } catch { return h; } };
/** listPane(ctx, activeHash) -> { html }: the left list. On a laptop the frame draws it beside '#/', '#/do/<id>' and '#/later' (the
 *  page goes in the right pane); activeHash is the address showing, and the row that opened it is marked (aria-current). */
export function listPane(ctx, activeHash) {
  const t = todayModel(ctx), cur = activeHash || '#/', onHome = /^#\/?(\?.*)?$/.test(cur);
  const openId = /^#\/do\//.test(cur) ? dec(cur.slice(5).split('?')[0]) : '';
  const inLater = /^#\/later/.test(cur) || (!!t.later && t.later.ids.has(openId));   // a later step that is open lights the later line
  let h = `<ul class="home-rows">${`<li>${row({ href: '#/', title: 'Overview', icon: 'house', current: onHome })}</li>`}</ul>`;
  // a quiet day is said once, by the heading beside the list: To do shows only when it holds a row or the later line (R-430 S10)
  const laterLine = laterHTML(t, { current: inLater, force: inLater });
  if (t.items.length || laterLine) h += `<h2 class="kick" id="hlTodo">To do</h2>`;
  if (t.items.length) h += `<ol class="home-rows" aria-labelledby="hlTodo" data-list="todo">${t.items.map(it => todoRow(it, cur)).join('')}</ol><p class="home-end">${esc(t.end)}</p>`;
  h += laterLine;
  if (t.waiting.length) h += `<h2 class="kick" id="hlWait">Waiting on others</h2>${waitingRows(t, cur)}`;
  if (t.suggested.length) h += section('Suggested', suggestedRows(t), { count: t.suggested.length, fold: true, id: 'homeSuggested', level: 2 });
  if (t.sort) h += `<ul class="home-rows hl-sort"><li>${row({ href: t.sort.href, title: t.sort.text, icon: 'layers' })}</li></ul>`;
  return { html: `<div class="home hl-list">${h}</div>` };
}
/** page(route, ctx) -> the List Home's overview (the right pane on a laptop). On a phone (ctx.phone) there is no split: this page is
 *  the whole screen, so the rest of the list follows the first card, and nothing is said twice. */
export function page(route, ctx) {
  const t = todayModel(ctx), firstUp = t.items.length ? cardsHTML(t.items.slice(0, 1)) : '';
  let rest = '';
  if (ctx.phone) {
    const more = t.items.slice(1);
    rest = (more.length ? `<h2 class="kick">Then</h2><ol class="home-rows" data-list="todo">${more.map(it => todoRow(it)).join('')}</ol>` : '')
      + (t.items.length ? `<p class="home-end">${esc(t.end)}</p>` : '') + laterHTML(t)
      + (t.waiting.length ? `<h2 class="kick" id="hlWait">Waiting on others</h2>${waitingRows(t)}` : '')
      + (t.suggested.length ? section('Suggested', suggestedRows(t), { count: t.suggested.length, fold: true, id: 'homeSuggested' }) : '') + sortHTML(t);
  }
  const more = `<div class="hl-more"><section aria-labelledby="hlWeek"><h2 class="kick" id="hlWeek">This week</h2>${weekHTML(ctx, { cap: ctx.phone ? 3 : 4, t, waiting: true })}</section>`
    + `<section aria-labelledby="hlTeam"><h2 class="kick" id="hlTeam">The team</h2>${teamHTML(ctx)}</section></div>`;
  return { title: 'Home', html: `<div class="wrap home hl${t.calm ? ' calm' : ''}">${headHTML(t)}${firstUp}${rest}${more}</div>` };
}
