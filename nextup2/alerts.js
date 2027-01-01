// Next Up 2: which alerts reach you, and where. The settings are the tracker's own (advocates.prefs.route, and beside it what the senders read: workflow, reminders, slack_dm); the rule that
// keeps them in step is staff7/me_alerts_data.js's (prefsFor, oldPlaces, write), written again here in short. Rows with no sender yet are not shown on the real tracker.
import { S, DB, DEMO } from '../staff6/data.js';
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { can } from './can.js';
import { store, saveStore } from './keep.js';
import { APP } from './app.js';
import * as LN from './lines.js';
const { esc, does } = K;
const WF = ['review_requested', 'second_review_requested', 'draft_created', 'approved', 'changes_requested', 'filed', 'chat'], MORE = ['todo', 'hearing', 'issue', 'draft_moved'], KEYS = [...WF, 'deadlines', 'hearings', 'given', 'standin', 'admin'];
const signs = () => M.canApprove() || S.me?.is_reviewer;
// [key, what happens, the tracker's own keys, shown to]
const KINDS = [['due', 'Testimony is due', ['deadlines']], ['approve', 'A teammate needs your approval', ['review_requested', 'second_review_requested'], signs], ['comment', 'Your testimony is approved or sent back', ['changes_requested', 'approved', 'draft_created', 'filed']],
  ['hearing', 'A hearing is set, moved or cancelled', ['hearings']], ['chat', 'A teammate writes to you', ['chat']], ['given', 'Something is handed to you', ['given']], ['standin', 'A step comes to you because somebody cannot be reached', ['standin']], ['admin', 'Something only an admin can settle', ['admin'], () => M.admin() || M.canApprove()]];
const kinds = () => KINDS.filter(k => !k[3] || k[3]());

const team = () => (S.slackCfg || {}).reminder_defaults || {}, times = () => { const r = (S.me.prefs || {}).reminders || {}, d = team(), v = (x, y) => x == null ? y : x; return { morning_on: v(r.morning_on, d.morning_on !== false), morning: v(r.morning, d.morning || '08:35'), before_on: v(r.before_on, d.before_on !== false), hours_before: v(r.hours_before, d.hours_before || 1), after_on: v(r.after_on, d.after_on !== false), after: v(r.after, d.after || '16:00') }; };
const timed = r => r.morning_on || r.before_on || r.after_on;
// A kind nobody has ever ticked shows what the older settings mean, so nothing changes until somebody picks.
function before(k) {
  const wf = (S.me.prefs || {}).workflow || {}, one = [S.me.slack_dm !== false ? 'slack' : 'email']; if (k === 'standin' || k === 'admin') return one; if (!timed(times()) && WF.every(x => wf[x] === false)) return [];
  return k === 'deadlines' ? (S.me.slack_dm !== false && timed(times()) ? ['slack'] : []) : k === 'given' ? (MORE.every(x => wf[x] === false) ? [] : one) : wf[k] === false ? [] : one;
}
// the practice copy keeps them for its own day, through a reload, like everything else there (practice.js reads them again)
const keepMine = () => { if (DEMO) (store.alerts = store.alerts || {})[S.me.id] = { slack_dm: S.me.slack_dm, prefs: S.me.prefs, ...(S.me.alerts_for ? { alerts_for: S.me.alerts_for } : {}) }; };
const places = k => { const r = ((S.me.prefs || {}).route || {})[k]; return Array.isArray(r) ? r.filter(p => p === 'slack' || p === 'email') : before(k); }, on = (kind, w) => kind[2].every(k => places(k).includes(w));
const fresh = async () => { if (DEMO) return { slack_dm: S.me.slack_dm, prefs: { ...(S.me.prefs || {}) } }; const { data, error } = await S.supa.from('advocates').select('slack_dm,prefs').eq('id', S.me.id).single(); if (error) throw error; return { slack_dm: data.slack_dm, prefs: data.prefs || {} }; };
async function save(change, times2) {
  const was = { slack_dm: S.me.slack_dm, prefs: S.me.prefs }, old = await fresh(), base = { ...old.prefs }; Object.assign(S.me, old); const route = Object.fromEntries(KEYS.map(k => [k, places(k)])); change(route);      // read again first, so what another screen or device saved meanwhile is kept
  const workflow = { ...(base.workflow || {}) }, reminders = { ...times(), ...times2 }; if (times2 && !timed(reminders)) route.deadlines = [];      // the last of the three is off: then nothing says that testimony is due, and the row above says so too
  WF.forEach(k => { workflow[k] = route[k].length > 0; }); MORE.forEach(k => { workflow[k] = route.given.length > 0; }); if (route.deadlines.length && !timed(reminders)) Object.assign(reminders, { morning_on: true, before_on: true, after_on: true });
  const slack_dm = Object.values(route).some(a => a.includes('slack')) || route.deadlines.length > 0;
  try { await DB.saveMyPrefs({ slack_dm, prefs: { ...base, route, workflow, reminders } }); keepMine(); } catch (e) { Object.assign(S.me, was); throw e; } saveStore(); K.ticked?.('settings'); return { quiet: true, on: 'alerts', old };
}
// Taking it back puts back these settings only, onto whatever else is saved by then.
const putBack = async old => { const now = await fresh(), prefs = { ...now.prefs }; ['route', 'workflow', 'reminders'].forEach(k => { if (k in old.prefs) prefs[k] = old.prefs[k]; else delete prefs[k]; }); await DB.saveMyPrefs({ slack_dm: old.slack_dm, prefs }); keepMine(); saveStore(); };

let email = DEMO; if (!DEMO) DB.teamEmail && setTimeout(() => S.supa && DB.teamEmail().then(v => { email = !!v; }, () => {}), 4000);      // email to the team has its own switch; while it is off no email column is shown
// Which bills (advocates.alerts_for, 215): 'follow', the bills you lead and the ones you follow, or 'lead'. A practice trial begun before the column was there has no such choice.
const only = () => S.me.alerts_for === 'lead' ? 'lead' : 'both', choice = () => can.onlyMine && (DEMO || 'alerts_for' in S.me);
async function saveFor(k) {
  if (DEMO) { S.me.alerts_for = k; keepMine(); return saveStore(); }      // each person's own choice, also where the whole team practises on one record (R-440)
  const v = k === 'lead' ? 'lead' : 'follow', { data, error } = await S.supa.from('advocates').update({ alerts_for: v }).eq('id', S.me.id).select('alerts_for'); if (error) throw error; if (!data?.length) throw new Error('nothing was saved'); S.me.alerts_for = data[0].alerts_for;
}
K.alerts = () => {
  const ks = kinds(), ways = email ? ['slack', 'email'] : ['slack'], n = ks.reduce((t, k) => t + ways.filter(w => on(k, w)).length, 0), led = only() === 'lead', NAME = { slack: 'Slack', email: 'Email' };
  const all = w => ks.every(k => on(k, w)), none = w => !ks.some(k => on(k, w)), one = ways.find(w => all(w) && ways.every(x => x === w || none(x)));
  const sum = one ? `Everything${led ? ' on the bills you lead' : ''}, by ${NAME[one]}` : !n ? 'All off. Nothing reaches you.' : n === ks.length * ways.length ? `Everything${led ? ' on the bills you lead' : ''}, by ${email ? 'Slack and email' : 'Slack'}` : `${ks.filter(k => ways.some(w => on(k, w))).length} of ${ks.length} kinds${led ? ', on bills you lead' : ''}`;
  const sw = (k, w) => { const v = on(k, w); return `<td><button type="button" role="switch" class="p-sw" aria-checked="${v}" aria-label="${esc(k[1])}, by ${NAME[w]}" ${does('alert', k[0], w)}><i></i><span>${v ? 'On' : 'Off'}</span></button></td>`; };
  const quick = `<div class="p-which al-quick" role="group" aria-label="All of them">${[...ways.map(w => [`Everything by ${w === 'slack' ? 'Slack' : 'email'}`, one === w, ['allon', w]]), ['Only in here', !n, ['alloff']]].map(([t, v, press]) => `<button type="button" aria-pressed="${v}" ${does(...press)}>${t}</button>`).join('')}</div>`;
  return `<p class="p-sum">${sum}${saved ? ', saved' : ''}</p>${quick}${choice() ? `<div class="p-for"><div class="p-which" role="group" aria-label="Which bills">${[['both', 'Bills I lead and follow'], ['lead', 'Bills I lead']].map(([k, t]) => `<button type="button" aria-pressed="${only() === k}" ${does('alertfor', k)}>${t}</button>`).join('')}</div>${led ? '<p>You still get alerts for a bill you follow if none of its leads would get them</p>' : ''}</div>` : ''}
    <table class="p-alerts${email ? '' : ' p-one-way'}"><thead><tr><td></td>${ways.map(w => `<th scope="col">${NAME[w]}</th>`).join('')}</tr></thead><tbody>${ks.map(k => `<tr><th scope="row">${esc(k[1])}</th>${ways.map(w => sw(k, w)).join('')}</tr>`).join('')}</tbody></table>${email ? '' : '<p class="u-note">Email to the team is switched off, so alerts come by Slack.</p>'}${remind()}${tests()}`;
};
// ---------- when to be reminded that testimony is due (setup-10, testimony-43) ----------
const LINES = [['morning', 'In the morning, what is due that day', 'time'], ['before', 'Before the deadline', 'hours'], ['after', 'After the deadline, if nobody marked it as filed', 'time']], FIELD = { morning: 'morning', before: 'hours_before', after: 'after' };
const dueOn = () => places('deadlines').length > 0;
const remind = () => { const r = times(), due = dueOn(); return `<h2 class="p-h">When to remind me of testimony</h2><div class="al-times">${LINES.map(([k, say, kind]) => { const v = due && !!r[`${k}_on`], id = `al-${k}`; return `<div class="al-line"><label for="${id}">${say}</label>${kind === 'time' ? `<input type="time" id="${id}" data-remind="${k}" value="${esc(r[FIELD[k]])}"${v ? '' : ' disabled'}>` : `<span class="al-hours"><input type="number" id="${id}" data-remind="${k}" min="0.5" max="48" step="0.5" inputmode="decimal" value="${esc(String(r[FIELD[k]]))}"${v ? '' : ' disabled'}> hours before</span>`}<button type="button" role="switch" class="p-sw" aria-checked="${v}" aria-label="${esc(say)}" ${does('remind', k)}><i></i><span>${v ? 'On' : 'Off'}</span></button></div>`; }).join('')}</div><p class="u-note">Hawaiʻi time. If several of you lead a bill, only whoever has the testimony is reminded.</p>`; };
const setTimes = (say, t2) => K.stay(async () => { const wasOff = !dueOn(), { old } = await save(route => { if (wasOff && LINES.some(([k]) => t2[`${k}_on`])) route.deadlines = ['slack']; }, t2); return { on: 'alerts', say, back: () => putBack(old) }; });
document.addEventListener('change', ev => {
  const k = ev.target?.dataset?.remind; if (!k) return; const v = ev.target.value, line = LINES.find(x => x[0] === k);
  if (line[2] === 'hours') { const h = Number(v); if (!v || !(h >= .5 && h <= 48) || h * 2 % 1) { APP.trouble({ plain: true, message: 'Use a number of hours from 0.5 to 48, in halves.' }); return APP.redraw(); } return setTimes(`Reminded ${h} ${h === 1 ? 'hour' : 'hours'} before`, { hours_before: h }); }
  if (!/^\d\d:\d\d$/.test(v)) return APP.redraw(); setTimes(`${line[0] === 'morning' ? 'In the morning' : 'After the deadline'}: ${M.time(M.toT(`2026-01-05T${v}:00-10:00`))}`, { [FIELD[k]]: v });
});
// ---------- a test, to see that it arrives (setup-11) ----------
const tests = () => `<h2 class="p-h">Send me a test</h2><div class="al-tests">${[['slack', 'By Slack'], ...(email ? [['email', 'By email']] : [])].map(([w, t]) => `<button type="button" class="btn small second" ${does('alerttest', w)}>${t}</button>`).join('')}</div>`;
// A switch that was turned says at the top that it is kept: nothing else in sight did (R-451).
let saved = false;
const quietly = async (fn, say) => { const e = await K.stay(fn); if (e) { document.getElementById('undo').hidden = true; saved = true; APP.redraw(); saved = false; APP.say(say); } };
Object.assign(APP.verbs, {
  alert: (k, w) => { const kind = KINDS.find(x => x[0] === k), v = !on(kind, w); return quietly(() => save(route => kind[2].forEach(x => { route[x] = ['slack', 'email'].filter(p => p === w ? v : route[x].includes(p)); })), `${kind[1]}, ${w}, ${v ? 'on' : 'off'}`); },
  alertfor: k => { if (only() === k) return; return quietly(async () => { await saveFor(k); return { quiet: true, on: 'alerts' }; }, k === 'lead' ? 'Alerts only for bills you lead' : 'Alerts for bills you lead and follow'); },
  allon: w => K.stay(async () => { const { old } = await save(route => kinds().forEach(k => k[2].forEach(x => { route[x] = [w]; }))); return { on: 'alerts', say: `Everything by ${w === 'slack' ? 'Slack' : 'email'}`, back: () => putBack(old) }; }),
  // Turned on while none of them was: only this one, and the row "Testimony is due" with it.
  remind: k => { const r = times(), on = dueOn() && r[`${k}_on`], none = !dueOn(), t2 = Object.fromEntries(LINES.map(([x]) => [`${x}_on`, x === k ? !on : !none && !!r[`${x}_on`]])); return setTimes(on ? 'That reminder is off' : 'That reminder is on', t2); },
  // It can only say that it is on its way: whether it arrived, the person sees.
  alerttest: w => APP.change(async () => { const a = await DB.alertTest(w); return { on: 'alerts', say: DEMO ? 'The practice copy sends nothing. On the real tracker a test would come now' : a === 'held' ? 'Email to the team is switched off, so the test waits. An admin can turn it on' : w === 'slack' ? 'The test is on its way. Look in Slack' : 'The test is on its way. Look in your email' }; }, { stay: true, tell: true }),
  alloff: () => K.stay(async () => { const { old } = await save(route => kinds().forEach(k => k[2].forEach(x => { route[x] = []; }))); return { on: 'alerts', say: 'All alerts are off', back: () => putBack(old) }; }, '.p-sw'),
});
/** is email to the team switched on? For Help, which says what the tracker sends by itself */
export const teamEmail = () => email;
APP.page('me/alerts', { of: '', name: () => 'Alerts', draw: () => `${LN.back()}<h1 class="d">Alerts</h1><div class="u-was leaf-body al-page">${K.alerts()}</div>` });
['remind', 'allon', 'alerttest'].forEach(v => APP.saves(v));
