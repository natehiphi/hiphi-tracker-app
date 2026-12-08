// staff8/home_guide.js · the Guide Home (R-430 spec section 5; A · Next up's layout): one sentence, one card per thing that needs you,
// an end to the list, the later line, then the folded Waiting on others and Suggested. A 320px rail beside it: This week, the team,
// what moved. Everything it says comes from today.js, the model the List Home draws from too.
import { esc } from './parts.js';
import { todayModel, headHTML, cardsHTML, laterHTML, sortHTML, foldsHTML, weekHTML, teamHTML, movedHTML } from './today.js';

/** railHTML(ctx) -> the rail's three groups (the List Home's overview shows the first two under its card). */
export function railHTML(ctx) {
  const mv = movedHTML(ctx);
  return `<section aria-labelledby="hgWeek"><h2 id="hgWeek">This week</h2>${weekHTML(ctx)}</section>`
    + `<section aria-labelledby="hgTeam"><h2 id="hgTeam">The team</h2>${teamHTML(ctx)}</section>`
    + `<section aria-labelledby="hgMoved"><h2 id="hgMoved">${esc(mv.title)}</h2>${mv.html}</section>`;
}
/** page(route, ctx) -> the Guide Home: a main column and a 320px rail (.two); one column on a phone, the cards first. */
export function page(route, ctx) {
  const t = todayModel(ctx);
  const main = headHTML(t) + (t.items.length ? cardsHTML(t.items) + `<p class="after">${esc(t.end)}</p>` : '') + laterHTML(t) + sortHTML(t) + foldsHTML(t);
  return { title: 'Home', html: `<div class="wrap home hg${t.calm ? ' calm' : ''}"><div class="two"><div class="home-main">${main}</div><aside class="rail" aria-label="This week, the team and what moved">${railHTML(ctx)}</aside></div></div>` };
}
