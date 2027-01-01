// The fresh design (R-451, stage 4), "The road": an experiment on the practice data. fresh.html loads this file only with ?demo=1; without it no part of the tracker is asked for at all.
import { S, DB, DEMO, hooks, savePractice } from '../staff6/data.js';
import * as M from '../nextup2/m.js';
import { load } from '../nextup2/live.js';
import { practiceDay, practicePerson } from '../nextup2/practice.js';
import { saveStore } from '../nextup2/keep.js';
import * as View from './view.js';
import { practice, full } from './bill.js';

if (!DEMO) throw new Error('This page works on the practice data only.');
hooks.render = () => {}; hooks.afterLoad = () => {}; hooks.toast = () => {};
const $ = s => document.querySelector(s);
await DB.init(); await load(); practiceDay(); practicePerson(); M.refresh('own');

// whose practice: the same tab goes on as somebody else, with what was done so far
const as = $('#as'); as.innerHTML = M.people().map(p => { const a = M.personOf(p), o = document.createElement('option'); o.value = a?.initials || ''; o.textContent = p; o.defaultSelected = p === M.me(); return o.outerHTML; }).join('');
as.addEventListener('change', () => { location.href = `${location.pathname}${practice(as.value)}`; });
// what this design leaves to the full app and belongs to no bill
const more = $('#more'); more.innerHTML = `<summary>More</summary><div><p>These open the full app, Next Up 2, in a new tab.</p><ul>${[['next-up', 'Next Up 2 itself'], ['me/messages', 'Messages from the team'], ['me/alerts', 'Alerts, by Slack or email'], ['me', 'Your settings'], ['find', 'Add a bill: search its number there'], ['bills/testimony?who=all&state=filed', 'Testimony that was filed'], ['legislators', 'Legislators and committees'], ['me/help', 'Help']].map(([a, x]) => `<li>${full(a, x)}</li>`).join('')}</ul></div>`; more.hidden = false;
addEventListener('click', e => { if (more.open && !more.contains(e.target)) more.open = false; }); more.addEventListener('keydown', e => { if (e.key === 'Escape' && more.open) { more.open = false; more.querySelector('summary').focus(); e.stopPropagation(); } });
addEventListener('pagehide', () => { saveStore(); savePractice(); });
// a link to Next Up 2 opens a tab that starts with a copy of this one's practice store: what was done here is written into it first
addEventListener('click', e => { if (e.target.closest?.('a[href^="nextup2.html"]')) saveStore(); }, true);

$('#wait').hidden = true; $('#top').hidden = false; $('#stage').hidden = false;
View.begin({ stage: $('#stage'), canvas: $('#stage canvas'), road: $('#road'), caps: $('#caps'), axis: $('#axis'), plate: $('#plate'), bill: $('#bill'), find: $('#find'), live: $('#live') });
let soon = 0; M.on(why => { if (why === 'fetched') { clearTimeout(soon); soon = setTimeout(View.again, 60); } });
// The times are said as what is left, and a step is late once its hour has passed: every minute the steps are worked out again, also when somebody comes back to a tab left open.
const tick = () => { if (document.hidden) return; M.refresh('clock'); View.minute(); }; setInterval(tick, 60e3); document.addEventListener('visibilitychange', tick);
window.__fresh = { V: View.V, S, M }; document.documentElement.dataset.ready = '1';

// The letters come from another address and nothing waits for them. Once they are here everything is measured again.
const css = $('[data-letters]'); if (css.media !== 'all') await new Promise(r => { css.addEventListener('load', r, { once: true }); css.addEventListener('error', r, { once: true }); });
await Promise.all(['400', '600', '700'].map(w => document.fonts.load(`${w} 16px "Nunito Sans"`))).catch(() => {}); View.again(); document.documentElement.dataset.letters = '1';
