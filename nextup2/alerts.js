// Next Up 2: which alerts reach you, and where. The settings are the tracker's own (advocates.prefs.route, and beside it what the senders read: workflow, reminders, slack_dm); the rule that
// keeps them in step is staff7/me_alerts_data.js's (prefsFor, oldPlaces, write), written again here in short. Rows with no sender yet are not shown on the real tracker.
import { S, DB, DEMO } from '../staff6/data.js';
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { can } from './can.js';
import { store, saveStore } from './keep.js';
import { APP } from './app.js';
const { esc, does } = K;
const WF = ['review_requested', 'second_review_requested', 'draft_created', 'approved', 'changes_requested', 'filed', 'chat'], MORE = ['todo', 'hearing', 'issue', 'draft_moved'], KEYS = [...WF, 'deadlines', 'hearings', 'given', 'standin', 'admin'];
const signs = () => M.canApprove() || S.me?.is_reviewer;
// [key, what happens, the tracker's own keys, shown to]
const KINDS = [['due', 'Testimony is due', ['deadlines']], ['approve', 'A teammate needs your approval', ['review_requested', 'second_review_requested'], signs], ['comment', 'Your testimony is approved or sent back', ['changes_requested', 'approved', 'draft_created', 'filed']],
  ['hearing', 'A hearing is set, moved or cancelled', ['hearings']], ['chat', 'A teammate writes to you', ['chat']], ['given', 'Something is handed to you', ['given']]];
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
async function save(change) {
  const was = { slack_dm: S.me.slack_dm, prefs: S.me.prefs }, old = await fresh(), base = { ...old.prefs }; Object.assign(S.me, old); const route = Object.fromEntries(KEYS.map(k => [k, places(k)])); change(route);      // read again first, so what another screen or device saved meanwhile is kept
  const workflow = { ...(base.workflow || {}) }, reminders = times(); WF.forEach(k => { workflow[k] = route[k].length > 0; }); MORE.forEach(k => { workflow[k] = route.given.length > 0; }); if (route.deadlines.length && !timed(reminders)) Object.assign(reminders, { morning_on: true, before_on: true, after_on: true });
  const slack_dm = Object.values(route).some(a => a.includes('slack')) || route.deadlines.length > 0;
  try { await DB.saveMyPrefs({ slack_dm, prefs: { ...base, route, workflow, reminders } }); keepMine(); } catch (e) { Object.assign(S.me, was); throw e; } saveStore(); return { quiet: true, on: 'alerts', old };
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
  const sum = one ? `Everything${led ? ' on the bills you lead' : ''}, by ${NAME[one]}` : !n ? 'All off. Nothing reaches you.' : n === ks.length * ways.length ? `Everything${led ? ' on the bills you lead' : ''}, by ${email ? 'Slack and email' : 'Slack'}` : `${K.few(ks.filter(k => ways.some(w => on(k, w))).length, 'kind')} of ${ks.length}${led ? ', on bills you lead' : ''}`;
  const sw = (k, w) => { const v = on(k, w); return `<td><button type="button" role="switch" class="p-sw" aria-checked="${v}" aria-label="${esc(k[1])}, by ${NAME[w]}" ${does('alert', k[0], w)}><i></i><span>${v ? 'On' : 'Off'}</span></button></td>`; };
  return `<h2 class="p-h">Alerts</h2><p class="p-sum">${sum}</p>${choice() ? `<div class="p-for"><div class="p-which" role="group" aria-label="Which bills">${[['both', 'Bills I lead and follow'], ['lead', 'Bills I lead']].map(([k, t]) => `<button type="button" aria-pressed="${only() === k}" ${does('alertfor', k)}>${t}</button>`).join('')}</div>${led ? '<p>You still get alerts for a bill you follow if none of its leads would get them</p>' : ''}</div>` : ''}
    <table class="p-alerts${email ? '' : ' p-one-way'}"><thead><tr><td>${n ? `<button type="button" class="btn small second" ${does('alloff')}>Turn all off</button>` : ''}</td>${ways.map(w => `<th scope="col">${NAME[w]}</th>`).join('')}</tr></thead><tbody>${ks.map(k => `<tr><th scope="row">${esc(k[1])}</th>${ways.map(w => sw(k, w)).join('')}</tr>`).join('')}</tbody></table>`;
};
const quietly = async (fn, say) => { const e = await K.stay(fn); if (e) { document.getElementById('undo').hidden = true; APP.say(say); } };
Object.assign(APP.verbs, {
  alert: (k, w) => { const kind = KINDS.find(x => x[0] === k), v = !on(kind, w); return quietly(() => save(route => kind[2].forEach(x => { route[x] = ['slack', 'email'].filter(p => p === w ? v : route[x].includes(p)); })), `${kind[1]}, ${w}, ${v ? 'on' : 'off'}`); },
  alertfor: k => { if (only() === k) return; return quietly(async () => { await saveFor(k); return { quiet: true, on: 'alerts' }; }, k === 'lead' ? 'Alerts only for bills you lead' : 'Alerts for bills you lead and follow'); },
  alloff: () => K.stay(async () => { const { old } = await save(route => kinds().forEach(k => k[2].forEach(x => { route[x] = []; }))); return { on: 'alerts', say: 'All alerts are off', back: () => putBack(old) }; }, '.p-sw'),
});
