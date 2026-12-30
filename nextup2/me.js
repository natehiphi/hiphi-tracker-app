// Next Up 2: what stands behind your own name (R-451): messages, alerts, help, being away, Setup for admins, the practice copy, signing out, and how old the Capitol data is.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { DB, S } from '../staff6/data.js';
import { hasPlan, planners } from './can.js';
import * as AWAY from './awayui.js';
import { unsent, forgetMine } from './keep.js';
const { esc, does, line } = K, place = K.place;
const week = window.HIPHI_WEEK;      // the practice weeks (weeks.js, R-440)
/** "Capitol data 2 hours ago": always the last line, so that whoever doubts a date can see how old it is */
export const dataAge = () => { const r = (S.syncRuns || []).find(x => x.ok && x.finished_at); if (M.DEMO || !r) return M.DEMO ? 'Capitol data as it was on the practice day' : 'When the Capitol data last came is not known'; const m = Math.max(0, Math.round((Date.now() - Date.parse(r.finished_at)) / 6e4)); return `Capitol data ${m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 2880 ? `${Math.round(m / 60)} hour${Math.round(m / 60) === 1 ? '' : 's'} ago` : `${Math.round(m / 1440)} days ago`}`; };
const row = (say, now, press) => `<div class="p-fold"><button type="button" class="p-line" ${does(...press)}><span><b>${esc(say)}</b>${now ? `<br><span class="u-note">${esc(now)}</span>` : ''}</span>${line('next', 24)}</button></div>`;
// One and the same thing as a panel, behind the name, and as the page #me.
const mine = () => {
  const n = M.unread().length, people = !M.DEMO || hasPlan() && !S.me.is_admin ? '' /* the made-up coordinator: from anybody else's page there is no way back to them */ : `<h2 class="p-h">See it as somebody else</h2><div class="names">${M.people().map(p => `<a class="man${p === M.me() ? ' self' : ''}" href="${K.asWho(p)}"${p === M.me() ? ' aria-current="true"' : ''}><b>${esc(p)}</b><span>${K.jobsOf(p)}</span></a>`).join('')}</div>`;
  const under = APP.under.filter(x => x.may()).map(x => row(x.name, x.say?.(), ['leaf', x.id])), theirs = planners().length ? row('Coordinators’ plans', '', ['moreplans']) : '';
  return `<div class="p-top"></div><div class="p-folds">${row('Messages', n ? `${n} not read` : 'All read', ['go', 'me/messages'])}${row('Alerts', 'What reaches you, by Slack or email', ['go', 'me/alerts'])}${row('Help and keys', 'How do I, Capitol words and dates', ['go', 'me/help'])}${under.join('')}${theirs}${M.admin() ? row('Setup', 'For admins', ['go', 'setup']) : ''}</div>${AWAY.section(S.me?.id)}${people}
    <div class="p-folds">${M.DEMO ? `${week ? `<div class="p-fold"><a class="p-line" href="?demo=1&amp;choose=1&amp;as=${encodeURIComponent(S.me?.initials || '')}">Choose another practice week${line('next', 24)}</a></div>` : ''}<div class="p-fold"><button type="button" class="p-line" ${does('startover')}>Start the practice ${week ? 'week' : 'day'} again${line('next', 24)}</button></div>` : `<div class="p-fold"><a class="p-line" href="${M.practise()}" target="_blank" rel="noopener">Try things in the practice copy<span class="sr">, in a new tab</span>${line('out', 24)}</a></div><div class="p-fold"><button type="button" class="p-line" ${does('signout')}>${sure && unsent() ? 'Sign out and lose the words you have not sent' : 'Sign out'}${line('next', 24)}</button></div>`}</div><p class="u-note me-age">${esc(dataAge())}</p>`;
};
const title = () => esc(M.DEMO ? M.me() : S.me?.full_name || M.me()), sub = () => M.DEMO ? `This is the practice copy: last session’s bills ${week ? `in a week that began on ${week.begins}` : 'on a Monday in March'}. Nothing is sent, and nobody else sees what you do.` : '';
place('me', () => ({ title: title(), tone: 'yours', sub: sub(), html: mine() }));
APP.page('me', { of: '', name: () => M.me(), draw: () => `<h1 class="d">${title()}</h1>${sub() ? `<p class="u-sub">${sub()}</p>` : ''}<div class="u-was leaf-body">${mine()}</div>` });
// Somebody else may use this computer next, so what was typed here goes too. If there are words nobody has sent, the button says so first.
let sure = false;
APP.verbs.signout = () => { const l = unsent(); if (l && !sure) { sure = true; return APP.redraw(); } forgetMine(); DB.logout(); };
APP.verbs.startover = () => { try { Object.keys(sessionStorage).filter(k => /^(nu2|hiphi)/.test(k)).forEach(k => sessionStorage.removeItem(k)); } catch { /* a blocked store starts fresh anyway */ } S.practiceCleared = true; APP.fresh = true; location.reload(); };
