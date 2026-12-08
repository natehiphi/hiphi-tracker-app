// staff8/home_guide.js · the Guide Home (R-430 spec section 5; A · Next up's layout): one sentence, the first thing that needs you as a
// card and every one after it as a compact row under "Then" (so a busy day fits one screen), an end to the list, the later line, then
// Waiting on others (open when something in it is needed within a day) and the folded Suggested. A 320px rail beside it: This week, the team,
// what moved. Everything it says comes from today.js, the model the List Home draws from too.
import { esc } from './parts.js';
import { todayModel, headHTML, cardsHTML, thenHTML, laterHTML, sortHTML, foldsHTML, waitSoon, weekHTML, teamHTML, movedHTML } from './today.js';

/** railHTML(ctx, t) -> the rail's three groups. t (todayModel): This week leaves out what the cards and rows beside it already say. */
export function railHTML(ctx, t = null) {
  const mv = movedHTML(ctx);
  return `<section aria-labelledby="hgWeek"><h2 id="hgWeek">This week</h2>${weekHTML(ctx, { t, waiting: !!t && !!waitSoon(t) })}</section>`
    + `<section aria-labelledby="hgTeam"><h2 id="hgTeam">The team</h2>${teamHTML(ctx)}</section>`
    + `<section aria-labelledby="hgMoved"><h2 id="hgMoved">${esc(mv.title)}</h2>${mv.html}</section>`;
}
/** page(route, ctx) -> the Guide Home: a main column and a 320px rail (.two); one column on a phone, the cards first. */
export function page(route, ctx) {
  const t = todayModel(ctx);
  const main = headHTML(t) + (t.items.length ? cardsHTML(t.items.slice(0, 1)) + thenHTML(t.items.slice(1)) + `<p class="after">${esc(t.end)}</p>` : '') + laterHTML(t) + sortHTML(t) + foldsHTML(t, { guide: true });
  return { title: 'Home', html: `<div class="wrap home hg${t.calm ? ' calm' : ''}"><div class="two"><div class="home-main">${main}</div><aside class="rail" aria-label="This week, the team and what moved">${railHTML(ctx, t)}</aside></div></div>` };
}
