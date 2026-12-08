// staff8/act.js · owner: the Other steps builder (R-430 spec sections 1 and 7). The steps that are not testimony, each on one page with
// the letter page's header and due box, one filled button and a done state that says what is next (with Undo):
//   #/do/<id>  Ask for a hearing (ask), Follow up (chairfu), Decide what next (decide), Check your testimony (check), Set position and issue (place)
//   #/ask/<key>  the chair's reply · #/vice/<key>?to=<legislator id>  ask the vice chair
// The pages are in act_ask.js (the asks) and act_check.js (check, place); what they share is in act_parts.js; the look is act.css.
// The data calls are staff7's own (do_ask.js, do_followup.js, do_reply.js, ask_data.js, do_check.js) and the data layer's (staff6/data.js).
import { askPage, followPage, decidePage, vicePage, replyPage } from './act_ask.js';
import { checkPage, placePage } from './act_check.js';
import { mem, sweep, donePage } from './act_parts.js';

const KIND = { ask: askPage, chairfu: followPage, decide: decidePage, check: checkPage };
// the page a hash names, as page() keys it below ('do:ask-SB11-2026', 'ask:<key>', 'vice:<key>')
function keyOf(h) {
  const m = /^#\/(do|ask|vice)\/([^?]*)/.exec(h || ''); if (!m) return '';
  try { return `${m[1]}:${m[2].split('/').filter(Boolean).map(decodeURIComponent).join('/')}`; } catch { return ''; }
}
// Leaving a step's page lets its done state go (an ask's stays for Back) and forgets the email typed for it. Added when this module
// loads, before the frame's own listener, so it runs before the next page is drawn.
addEventListener('hashchange', () => sweep(keyOf(location.hash)));

/** page(route, ctx) -> { title, html, bind?(root), name } or null (the frame's "That step is done or no longer yours.") */
export function page(route, ctx) {
  const key = `${route.name}:${route.id || ''}`;
  sweep(key);
  if (route.name === 'ask') return route.id ? replyPage(route.id, ctx) : null;
  if (route.name === 'vice') return route.id ? vicePage(route.id, ctx, route) : null;
  if (route.name !== 'do') return null;
  const s = route.step;
  if (s) {
    delete mem.done[key];   // open again (Undo put it back, or a teammate's change): the step itself, not its done state
    if (s.kind === 'place') return placePage(route.id, s, ctx);
    return KIND[s.kind]?.(s, ctx) || donePage(ctx, key);
  }
  // no longer open: Set position and issue stays drawn once both are set (as staff7's does); any other shows its done state when it
  // was done here, else the frame says "That step is done or no longer yours."
  if (/^pl-/.test(route.id)) return placePage(route.id, null, ctx) || donePage(ctx, key);
  return donePage(ctx, key);
}
