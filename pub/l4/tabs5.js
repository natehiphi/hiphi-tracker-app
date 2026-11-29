// Look 4, try-it (R-418, Nate 29 Nov): the five-tab bar's raised "Speak up" button, behind ?look4=1&tabs=5 only (pub/app.js T5). The button's
// address is #/speak; this screen is never seen when there is an ask: it finds the soonest open ask and swaps its own address for that bill's
// page (replace, so Back does not bounce through #/speak). The bill page's one orange button is the ask itself, as on Home.
//   1. What Home's one orange button points at. Not a second ranking: this draws pub/l4/home.js's own render and reads the bill it links
//      (its heading link) when its state is a testimony due, late testimony or a bill waiting for a hearing.
//   2. Nothing due on what they follow (or they follow nothing, or the break): the soonest open ask across HIPHI's bills, chosen as Find's
//      top slot is (pub/l4/find.js dueList: the same bills, the hearing in the next 7 days, soonest first).
//   3. Nothing anywhere: a short page in look 4's style, with Home's quiet-state words. The button stays in place, drawn quieter (mark()).
import { S, app, esc, billPath, dismissed, suggestionList, recommendations } from '../core.js';
import { offSeason } from '../find.js';
import { t } from '../i18n.js';
import { quietLink } from './kit.js';

const DAY = 864e5, ready = () => !!(S.featured && S.pool);
const dueAt = h => h.testimony_deadline && Date.parse(h.testimony_deadline) > Date.now() ? Date.parse(h.testimony_deadline) : Date.parse(h.scheduled_at);

// { where: '#/bill/HB2121', kind: 'mine' | 'any' } or null
async function resolve() {
  const home = (await import('./home.js')).default;
  let html = ''; try { html = home.render({ name: 'home' }) || ''; } catch (e) { console.error(e); }
  const tpl = document.createElement('template'); tpl.innerHTML = html;
  const lead = tpl.content.querySelector('.l4h[data-l4h]'), href = tpl.content.querySelector('a.l4h-name')?.getAttribute('href');
  if (lead && ['due', 'late', 'ask'].includes(lead.dataset.l4h) && href) return { where: href, kind: 'mine' };
  if (offSeason()) return null;
  const skip = dismissed(), now = Date.now(), ok = r => { const h = r.st?.hearing; return !!h && !skip.has(r.b.id) && Date.parse(h.scheduled_at) > now && Date.parse(h.scheduled_at) < now + 7 * DAY; };
  const all = [...suggestionList(4).filter(ok).slice(0, 1), ...recommendations(200).filter(ok)];
  all.sort((x, y) => dueAt(x.st.hearing) - dueAt(y.st.hearing));   // (a tie keeps HIPHI's pick first: sort is stable)
  return all[0] ? { where: billPath(all[0].b), kind: 'any' } : null;
}

let last = { at: 0, v: undefined };
async function cached() { if (Date.now() - last.at > 20000 || last.v === undefined) last = { at: Date.now(), v: await resolve() }; return last.v; }

// Called after every draw of a screen with tabs: the button is plain sky when there is something of theirs to do, a paler sky (quiet) when not.
export async function mark() {
  const el = document.querySelector('.tabs .tab-speak'); if (!el || !ready()) return;
  const r = await cached(), now = document.querySelector('.tabs .tab-speak');
  if (now) { now.classList.toggle('quiet', !r || r.kind !== 'mine'); now.dataset.speak = r ? r.kind : 'none'; }
}

const nothing = () => `<section class="l4-nothing"><h1 class="l4-title">${esc(t('You’re all caught up'))}</h1>
  <p>${esc(t('Nothing needs you right now. When one of the bills on your issues has a hearing, a simple way to help shows up here.'))}</p>
  <p>${quietLink(esc(t('Browse issues')), { href: '#/find' })}</p></section>`;

let none = false;
export default {
  tab: 'speak', tabs: true, ownTop: false, title: () => t('Speak up'),
  render() { return none ? nothing() : '<div class="l4h-wait" aria-busy="true"></div>'; },
  async wire() {
    if (none || !ready()) return;
    const r = await resolve(); if (!/^#\/speak/.test(location.hash)) return;
    if (r) app.go(r.where, { replace: true }); else { none = true; last = { at: Date.now(), v: null }; app.render(); none = false; }
  },
};
