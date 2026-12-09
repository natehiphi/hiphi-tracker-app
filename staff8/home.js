// staff8/home.js · Home (R-430 spec section 5). Routes '#/' and '#/later'. '#/' is the Guide or the List Home, by ctx.homeVariant;
// '#/later' is the full list the one quiet later line opens: every open step of mine, grouped by day, each a row that opens its step.
import { pastDue, dayTime } from '../staff7/steps.js';
import { esc, backBar, quiet, row, toneOf, shownStep, isOffered, nowOf } from './parts.js';
import * as guide from './home_guide.js';
import * as list from './home_list.js';
import { todayModel } from './today.js';

const HST = { timeZone: 'Pacific/Honolulu' };
const ymd = t => new Date(t).toLocaleDateString('en-CA', HST);
const clockOf = t => new Date(t).toLocaleTimeString('en-US', { ...HST, hour: 'numeric', minute: '2-digit' });
const and = s => String(s || '').replace(/\s*&\s*/g, ' and ');

function laterPage(ctx) {
  // beside the List Home's list (a laptop), the urgent steps are already rows on the left: this page holds the rest (R-430 S6)
  const shown = ctx.inPane && ctx.homeVariant === 'list' ? new Set(todayModel(ctx).items.filter(i => i.step).map(i => i.id)) : null;
  // a held letter's File step is offered to nobody (parts.js isOffered): whoever checks it has Check your testimony, as on Home (R-431 X2)
  const open = ctx.steps().filter(isOffered), steps = shown ? open.filter(s => !shown.has(s.id)) : open, today = ymd(Date.now()), groups = new Map();
  const put = (key, label, s, t) => { if (!groups.has(key)) groups.set(key, { key, label, rows: [] }); groups.get(key).rows.push({ s, t }); };
  for (const s of steps.map(shownStep)) {   // a Check your testimony is timed by its letter's deadline, as on Home (R-431 F2)
    if (pastDue(s)) put('0', s.late && s.until != null ? 'Late, still accepted' : 'Past due', s, s.at ?? 0);
    else if (s.at == null) put('9', 'No due time', s, Infinity);
    else { const d = ymd(s.at), w = dayTime(s.at);   // "today 10:00 AM", "tomorrow 9:00 AM", "Wed 2:00 PM", "Mon, Mar 23, 5:00 PM"
      const label = d === today ? 'Today' : /^tomorrow/.test(w) ? 'Tomorrow' : new Date(s.at).toLocaleDateString('en-US', { ...HST, weekday: 'long', month: 'long', day: 'numeric' });
      put('1' + d, label, s, s.at); }
  }
  // a step that can still be done late is its own group only when it is the amber kind; the rest of "past due" keeps its words
  const sorted = [...groups.values()].sort((x, y) => x.key.localeCompare(y.key));
  for (const g of sorted) g.rows.sort((x, y) => x.t - y.t);
  const line = ({ s }) => { const tone = toneOf(s), href = s.href ? ctx.place(s.href) : `#/do/${encodeURIComponent(s.id)}`;   // a step that names its own place (a new issue) opens staff8's page for it (R-431)
    // a step whose team time has gone says "Now", as Home's rows and its own page (parts.js nowOf, R-431 X3)
    return `<li data-id="${esc(s.id)}">${row({ href, title: s.verb, sub: esc(`${and(s.name)} · ${s.no}`), right: esc(s.late && s.until != null ? `until ${clockOf(s.until)}` : nowOf(s) ? 'Now' : s.at != null && !pastDue(s) ? clockOf(s.at) : s.at != null ? `was ${dayTime(s.at)}` : ''), tone: tone === 'calm' ? '' : tone })}</li>`; };
  const n = steps.length;
  const body = n ? sorted.map((g, i) => `<section class="hlt-g" aria-labelledby="hlt${i}"><h2 class="kick" id="hlt${i}">${esc(g.label)}</h2><ul class="home-rows">${g.rows.map(line).join('')}</ul></section>`).join('')
    : quiet('You have no open steps.', { icon: 'check' });
  return { title: 'Your steps', name: 'your steps',
    html: `<div class="wrap reading home hlt">${backBar(ctx)}<h1 class="page-h">Your steps</h1><p class="lede">${n ? `${n === 1 ? (shown && shown.size ? 'One more step' : 'One open step') : `${n} ${shown && shown.size ? 'more' : 'open'} steps`}, the soonest first.` : shown && shown.size ? 'Nothing more is open.' : 'Nothing is open.'}</p>${body}</div>` };
}

/** page(route, ctx) -> { title, html, bind?(root), tick?(), name? } */
export function page(route, ctx) {
  if (route.name === 'later') return laterPage(ctx);
  return (ctx.homeVariant === 'list' ? list : guide).page(route, ctx);
}
