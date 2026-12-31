// Next Up 2: what stands behind your own name (R-451): messages, alerts, help, being away, Setup for admins, the practice copy, signing out, and how old the Capitol data is.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { DB, S } from '../staff6/data.js';
import { hasPlan, planners } from './can.js';
import * as AWAY from './awayui.js';
import * as UI from './ui.js';
import * as D from './data2.js';
import { DEFAULT_PALETTE, PALETTES } from '../staff6/palettes.js';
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
  return `<div class="p-top"></div><div class="p-folds">${row('Messages', n ? `${n} not read` : 'All read', ['go', 'me/messages'])}</div><div class="me-away">${AWAY.section(S.me?.id)}</div><div class="p-folds">${row('Alerts', 'What reaches you, by Slack or email', ['go', 'me/alerts'])}${row('Colours', chosen().name, ['leaf', 'colours'])}${K.starting?.() ? row('Getting started', K.starting(), ['leaf', 'start']) : ''}${row('Help and keys', 'How do I, Capitol words and dates', ['go', 'me/help'])}${under.join('')}${theirs}${M.admin() ? row('Setup', 'For admins', ['go', 'setup']) : ''}</div>${people}
    <div class="p-folds">${M.DEMO ? `${week ? `<div class="p-fold"><a class="p-line" href="?demo=1&amp;choose=1&amp;as=${encodeURIComponent(S.me?.initials || '')}">Choose another practice week${line('next', 24)}</a></div>` : ''}<div class="p-fold"><button type="button" class="p-line" ${does('startover')}>Start the practice ${week ? 'week' : 'day'} again${line('next', 24)}</button></div>` : `<div class="p-fold"><a class="p-line" href="${M.practise()}" target="_blank" rel="noopener">Try things in the practice copy<span class="sr">, in a new tab</span>${line('out', 24)}</a></div><div class="p-fold"><button type="button" class="p-line" ${does('signout')}>${sure && unsent() ? 'Sign out and lose the words you have not sent' : 'Sign out'}${line('next', 24)}</button></div>`}</div><p class="u-note me-age">${esc(dataAge())}</p>`;
};
const title = () => esc(M.DEMO ? M.me() : S.me?.full_name || M.me()), sub = () => M.DEMO ? `This is the practice copy: last session’s bills ${week ? `in a week that began on ${week.begins}` : 'on a Monday in March'}. Nothing is sent, and nobody else sees what you do.` : '';
place('me', () => ({ title: title(), tone: 'yours', sub: sub(), html: mine() }));
APP.page('me', { of: '', name: () => M.me(), draw: () => `<h1 class="d">${title()}</h1>${sub() ? `<p class="u-sub">${sub()}</p>` : ''}<div class="u-was leaf-body">${mine()}</div>` });
// Somebody else may use this computer next, so what was typed here goes too. If there are words nobody has sent, the button says so first.
let sure = false;
APP.verbs.signout = () => { const l = unsent(); if (l && !sure) { sure = true; return APP.redraw(); } forgetMine(); DB.logout(); };
APP.verbs.startover = () => { try { Object.keys(sessionStorage).filter(k => /^(nu2|hiphi)/.test(k)).forEach(k => sessionStorage.removeItem(k)); } catch { /* a blocked store starts fresh anyway */ } S.practiceCleared = true; APP.fresh = true; location.reload(); };

// ---------- colours ----------
// The same choice as in Staff v6 (prefs.palette, its ids), put onto Next Up's own colours: whose move it is keeps four colours that can be told apart, and words on them stay readable. Offered are the
// ones whose accent is not a yellow or a green, for those are a teammate's and what is done. Whoever chose one of the others in v6 keeps it there, and has the usual colours here.
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => `#${a.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')}`, mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v * p + y[i] * (1 - p))); };
const light = h => rgb(h).map(v => v / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((t, v, i) => t + v * [.2126, .7152, .0722][i], 0); export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const until = (c, on, to, least) => { let x = c; for (let i = 0; i < 40 && contrast(x, on) < least; i++) x = mix(x, to, .94); return x; }, hue = h => { const [r, g, b] = rgb(h), m = Math.max(r, g, b), d = m - Math.min(r, g, b); return d ? ((m === r ? (g - b) / d : m === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360 : 0; };
const VARS = ['now', 'today', 'later', 'far', 'sea', 'on-sea', 'shore', 'leaf', 'on-leaf', 'ink', 'ink-lift', 'quiet', 'field', 'field-lift', 'line', 'warm'];
/** the colours of one palette, by the names style.css has for them; null: the usual ones */
export const colours = id => {
  const p = PALETTES.find(x => x.id === id); if (!p || p.id === DEFAULT_PALETTE) return null; const [page, , act, wash, leaf, accent, ink] = p.sw, now = until(accent, ink, '#ffffff', 4.8), field = mix(page, ink, .97), sea = until(act, '#ffffff', '#000000', 6.5);
  return { now, today: mix(now, '#ffffff', .78), later: mix(now, '#ffffff', .52), far: mix(now, '#ffffff', .28), sea, 'on-sea': mix(sea, '#ffffff', .06), shore: mix(sea, '#ffffff', .15), leaf: until(leaf, '#ffffff', '#000000', 5.2), 'on-leaf': '#f4fbf5', ink, 'ink-lift': mix(ink, '#ffffff', .82), quiet: until(mix(ink, '#ffffff', .68), field, ink, 5.4), field, 'field-lift': mix(field, ink, .96), line: mix(ink, '#ffffff', .1), warm: mix(now, '#ffffff', .1) };
};
export const offered = PALETTES.filter(p => p.id === DEFAULT_PALETTE || (h => h < 25 || h > 300)(hue(p.sw[5])));
const chosen = () => offered.find(p => p.id === D.own('palette')) || offered[0], USUAL = 'The usual ones';
offered.forEach((p, i) => { if (p.id === DEFAULT_PALETTE) offered[i] = { ...p, name: USUAL }; });
let worn = null; const wear = () => { const id = chosen().id; if (id === worn) return; worn = id; const c = colours(id) || {}, st = document.documentElement.style; VARS.forEach(v => c[v] ? st.setProperty(`--${v}`, c[v]) : st.removeProperty(`--${v}`)); };
const strip = p => { const c = colours(p.id) || { now: '#EF6735', sea: '#0E5478', leaf: '#2C7551' }; return `<span class="me-strip" aria-hidden="true">${[c.now, '#F4C030', c.sea, c.leaf].map(x => `<i style="background:${x}"></i>`).join('')}</span>`; };
(UI.U || UI).panel('colours', () => ({ title: 'Colours', sub: 'For you only, on every device you sign in on. Yours, a teammate’s, at the Capitol, done: they mean the same in each.',
  html: `<div class="p-top"></div><div role="radiogroup" aria-label="Colours" class="me-pals">${offered.map(p => `<button type="button" role="radio" class="me-pal" aria-checked="${p.id === chosen().id}" ${does('palette', p.id)}>${strip(p)}<b>${esc(p.name)}</b></button>`).join('')}</div>` }));
APP.verbs.palette = id => { if (id === chosen().id) return; return K.stay(() => D.setOwn('palette', () => id, `Colours: ${offered.find(p => p.id === id).name}`)); };
APP.onDraw.push(() => { if (S.me) wear(); });
