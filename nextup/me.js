// Next Up: what stands behind your own name: alerts, the practice copy, and signing out. Help is under More in the menu.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { DB, S } from '../staff6/data.js';
import { hasPlan } from './can.js';
import * as AWAY from './awayui.js';
import { unsent, forgetMine } from './keep.js';
const { esc, does, line } = K, place = K.place;
const week = window.HIPHI_WEEK;      // the practice weeks (weeks.js, R-440)
place('me', () => {
  const who = S.me?.full_name || M.me(), people = !M.DEMO || hasPlan() && !S.me.is_admin ? '' /* the made-up coordinator: from anybody else's page there is no way back to them */ : `<h2 class="p-h">See it as somebody else</h2><div class="names">${M.people().map(p => `<a class="man${p === M.me() ? ' self' : ''}" href="${K.asWho(p)}"${p === M.me() ? ' aria-current="true"' : ''}><b>${esc(p)}</b><span>${K.jobsOf(p)}</span></a>`).join('')}</div>`;
  const alerts = K.alerts ? K.alerts() : '';
  return { title: esc(M.DEMO ? M.me() : who), tone: 'yours', sub: M.DEMO ? `This is the practice copy: last session’s bills ${week ? `in a week that began on ${week.begins}` : 'on a Monday in March'}. Nothing is sent, and nobody else sees what you do.` : '', html: `<div class="p-top"></div>${AWAY.section(S.me?.id)}${alerts}${people}
    <div class="p-folds">${M.DEMO ? `${week ? `<div class="p-fold"><a class="p-line" href="?demo=1&amp;choose=1&amp;as=${encodeURIComponent(S.me?.initials || '')}">Choose another practice week${line('next', 24)}</a></div>` : ''}<div class="p-fold"><button type="button" class="p-line" ${does('startover')}>Start the practice ${week ? 'week' : 'day'} again${line('next', 24)}</button></div>` : `<div class="p-fold"><a class="p-line" href="${M.practise()}" target="_blank" rel="noopener">Try things in the practice copy<span class="sr">, in a new tab</span>${line('out', 24)}</a></div><div class="p-fold"><button type="button" class="p-line" ${does('signout')}>${sure && unsent() ? 'Sign out and lose the words you have not sent' : 'Sign out'}${line('next', 24)}</button></div>`}</div>` };
});
// Somebody else may use this computer next, so what was typed here goes too. If there are words nobody has sent, the button says so first.
let sure = false;
APP.verbs.signout = () => { const l = unsent(); if (l && !sure) { sure = true; return APP.redraw(); } forgetMine(); DB.logout(); };
APP.verbs.startover = () => { try { Object.keys(sessionStorage).filter(k => /^(nextup|hiphi)/.test(k)).forEach(k => sessionStorage.removeItem(k)); } catch { /* a blocked store starts fresh anyway */ } S.practiceCleared = true; APP.fresh = true; location.reload(); };
