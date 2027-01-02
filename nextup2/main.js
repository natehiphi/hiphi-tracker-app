// Next Up 2's entry (R-438). ?demo=1 is the practice copy; without it, the real database behind a sign-in. Which one it is, the data layer alone decides (DEMO).
import '../staff6/errlog.js';
import { S, DB, DEMO, hooks, savePractice } from '../staff6/data.js';
import { APP } from './app.js';
import * as M from './m.js';
import { load, look, looked, again } from './live.js';
import { needsSignIn, show, notTeammate, notYet, welcome } from './signin.js';
import { mayOpen } from './gate.js';
import { practiceDay, practicePerson } from './practice.js';
import { saveStore } from './keep.js';
// The order is CONTRACT.md's (R-451): the shared pieces, then each builder's files, then the ones that stay as they are, the search last.
import './kit.js';
import './awayui.js';      // before places.js: each needs the other, and it is places.js that has to run first of the two, which it does when this one asks for it
import './places.js';
import './page.js';
import './data2.js';
import './links.js';
import './keys.js';
import './count.js';
import './ui.js';
import './moremenu.js';
import './filter.js';
import './list.js';
import './lines.js';
import './next.js';
import './other.js';
import './withyou.js';
import './filing.js';
import './asks.js';
import './since.js';
import './happened.js';
import './picture_own.js';
import './picture_parts.js';
import './picture.js';
import './moved.js';
import './team.js';
import './nudge.js';
import './update.js';
import './prep.js';
import './bills.js';
import './letters.js';
import { load as newBills } from './sort.js';
import './picked.js';
import './issues.js';
import './billpage.js';
import './path.js';
import './issue.js';
import './billmenu.js';
import './billtestimony.js';
import './decides.js';
import './facts.js';
import './people.js';
import './week.js';
import './ahead.js';
import './heard.js';
import './talk.js';
import './coalitions.js';
import './supporters.js';
import './everyday.js';
import './me.js';
import './alerts.js';
import './help.js';
import './messages.js';
import { practicePositions } from './positions.js';
import './setup.js';
import './setup_session.js';
import './setup_team.js';
import './setup_leave.js';
import './setup_yes.js';
import './setup_records.js';
import './setup_connect.js';
import './setup_data.js';
import './plan.js';
import './theirs.js';
import './starts.js';
import { mount } from './search.js';

// The headings are fitted to their lines when they are drawn, so the letters' stylesheet (nextup2.html, data-letters) has to be in by then. It nearly always is; without an answer the page opens all the same.
const letters = () => { const l = document.querySelector('link[data-letters]'); return !l || l.media !== 'print' ? null : Promise.race([new Promise(ok => { l.addEventListener('load', ok); l.addEventListener('error', ok); }), new Promise(ok => setTimeout(ok, 3000))]); };
async function start() {
  if (!DEMO) { hooks.onAuth = () => location.reload(); hooks.onRecovery = () => show(); }        // set before init: a recovery link is read while the client starts
  hooks.render = () => {}; hooks.afterLoad = () => {}; hooks.toast = () => {};                    // staff6's own drawing does not run here
  await DB.init(); if (!DEMO && needsSignIn()) return show();
  if (!await mayOpen()) return notYet();        // before anything of the tracker is read
  const bad = await load(); if (!DEMO && (!S.me || S.me.is_active === false)) return notTeammate();
  if (DEMO) { practiceDay(); practicePerson(); practicePositions(); document.documentElement.classList.add('practice'); }
  await letters(); mount(document.querySelector('#find')); APP.boot(); const since = () => { const t = M.toT(looked()); return M.dayOf(t) ? M.when(t) : `at ${M.time(t)}`; }; if (!DEMO) { const w = welcome(); if (w) APP.tell(w); if (bad.length) APP.stale('Some of the tracker could not be read just now. Reload the page to try again.'); }
  setTimeout(newBills, DEMO ? 0 : 1500);
  const draw = why => M.refresh(why === 'clock' ? 'clock' : 'poll'), tick = async back => { if (DEMO) return draw('clock'); const r = await look(draw, () => APP.busy(), back); if (r === 'ok') APP.stale(); else if (r === 'stale' && navigator.onLine !== false && Date.now() - looked() > 2.5 * 6e4) APP.stale('The tracker is not answering.', since()); };
  setInterval(() => { if (document.visibilityState === 'visible') tick(false); }, 60e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(true); }); addEventListener('online', () => { APP.offline(false); tick(true); });
  APP.again = async () => { try { const bad = await again(), plan = await APP.views.plan.again(); M.refresh('poll'); return plan && !bad.length; } catch (e) { console.warn('again:', e?.message || e); return false; } };
  const gone = () => APP.offline(true, since()); addEventListener('offline', gone); if (navigator.onLine === false) gone();
  addEventListener('pagehide', () => { if (DEMO && !APP.fresh) { saveStore(); savePractice(); } }, true);
}
window.__nextup = { APP, M };      // for the tests
start().catch(e => { console.error(e); const m = document.querySelector('main') || document.body; document.documentElement.classList.add('failed'); m.innerHTML = `<div class="sorry"><h1 class="d">The page did not load</h1><p>${DEMO ? 'The practice copy could not be read.' : 'The tracker did not answer. Check your connection, then try again. Nothing you did is lost.'}</p><button class="btn main" type="button" onclick="location.reload()">Try again</button></div>`; document.documentElement.dataset.ready = '1'; });
