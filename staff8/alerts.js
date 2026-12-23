// staff8 · My alerts (R-431; R-398 piece 8), #/alerts: where the tracker's alerts reach me. One choice at the top (Slack, Email or Both: Nate's
// "One choice, kinds behind a fold", 20 Nov), a test message, and behind folds each kind of alert and, for a person who leads bills, the times of
// the three deadline alerts (Nate, 20 Nov: "There should be an option for staff to pick when alerts arrive"). Every change saves as it is made
// (no Save button), says so in a toast with a 10-second Undo, and a failed save puts the control back and says so beside it.
// Rebuilt in staff8's look from staff7/me_alerts.js. The data, the rule that keeps slack_dm and the route in step, the test and every write are
// staff7/me_alerts_data.js's, reused as they are, so the practice copy behaves as staff7's does and the live switch needs nothing new.
// Nothing is sent from the practice copy (DB.alertTest answers from memory), and the page says so before and after the test.
// Quiet hours for every alert: Nate's "Yes, at the switch" (20 Nov), a database change; not on this page until then.
import { S } from '../staff6/data.js';
import * as D from '../staff7/me_alerts_data.js';
import { esc, btn, ic, backBar } from './parts.js';
import { on } from './switches.js';

// ---- the words (copied from staff7/me_alerts.js lines 13-35, so the two apps say one thing one way; change both together) ----
// They follow what the senders really do while email to the team is off (migrations 154 and 199): a kind routed to Email only is HELD, "not
// reached"; a kind routed to Both still reaches Slack. Nate kept these "not turned on yet" words until email is on (R-409 pick 11).
const EMAIL_OFF_BOTH = 'Email to the team is not turned on yet. Until {turns} it on, these alerts reach you by Slack only.';
const EMAIL_OFF_EMAIL = 'Email to the team is not turned on yet. Until {turns} it on, email-only alerts are held and do not reach you. Pick Both to get them by Slack meanwhile.';
const EMAIL_OFF_KIND = 'Email to the team is not turned on yet. Until {turns} it on, these are held and do not reach you. Tick Slack too to get them meanwhile.';
const TEST_HELD = 'The test email was held, because email to the team is not turned on yet. Until {turns} it on, email-only alerts do not reach you.';
// who turns team email on: a staffer is told "Nate turns"; an admin looking at the page is told "you turn" (staff7 fix round, 20 Nov)
const said = (t, me = S.me) => t.replace('{turns}', me && me.is_admin ? 'you turn' : 'Nate turns');
const TEST_HELD_BUTTON = 'Send a test to Slack';
const TEST_BOTH_HELD = 'The test email was held: email to the team is not turned on yet.';
const TEST_NONE = 'No place is picked, so the test goes to Slack.';
const NONE_PICKED = 'No place is picked. Alerts will sit on Home until you open the tracker.';
const LEDE = 'Choose where the tracker’s alerts reach you, then send yourself a test. Every step also stays on Home.';
const MIXED = 'Different for each kind, set below. Picking Slack, Email or Both sets every kind to it.';
const PRACTICE = 'Practice copy: nothing is sent from here.';
const ERR_TEST = 'The test could not be queued. Try again. If it fails twice, message Nate.';
const ERR_KIND = 'Not saved, so that kind still goes where it did. Try again. If it fails twice, message Nate.';
const ERR_TIMES = 'Not saved, so your deadline times are as they were. Try again. If it fails twice, message Nate.';
const ERR_TIME = 'Not changed: a time is needed.';
const ERR_HOURS = 'Use a number of hours from 0.5 to 48.';
const NO_DEADLINES = 'No deadline alerts. Testimony due on your bills will show on Home only.';
const NAME = { slack: 'Slack', email: 'email', 'slack,email': 'Slack and email' };
const nameOf = ps => NAME[ps.join(',')] || '';
// R-431 re-score L3, P4: while email to the team is off, the pick's toast says what the page says under the choice (Email: held; Both:
// Slack only for now), never "reach you by email". The choice saved is the person's own, as picked; once email is on the toasts are as before.
const SAVED_EMAIL_OFF = { email: 'Saved. Email is not on yet, so these alerts are held. Pick Both to get them in Slack now.', 'slack,email': 'Saved. Alerts reach you by Slack; email starts when {turns} it on.' };
const savedWords = (want, mixed, me) => {
  const off = !D.teamEmailOn() && SAVED_EMAIL_OFF[want.join(',')];   // the same flag that puts the email-off words under Email and Both
  return off ? said(off, me) : mixed ? `Saved. Every kind now goes to ${nameOf(want)}.` : `Saved. Alerts reach you by ${nameOf(want)}.`;
};

// R-434 alerts-few (task T17): "only tell me when testimony is due" was five boxes unticked one by one. One press at the top of the kinds fold
// (inside it: Nate's "One choice, kinds behind a fold"), for a person who has the deadlines row.
const FEW = 'Only testimony deadlines', ALL_ON = 'Turn on every kind';   // not "back on": a kind the person had off before the press comes on too
// said as what a press will do, since the boxes below are still ticked (ui-critic, run 5)
const FEW_REST = 'Turns the other kinds off: they show on Home only, even testimony sent back to you.';
const FEW_APPROVER = 'Turns the other kinds off: they show on Home only, even testimony waiting for your approval and bills close to their last chance for a hearing.';
const NONE_WRITER = 'Testimony sent back to you will sit on Home until you open the tracker.';   // for a person who approves nothing
const FEW_ON = 'Only testimony deadlines are ticked.';   // "ticked", not "reach you": an email-only tick is held while team email is off (the row says so)
const FEW_TIMES_OFF = 'Your deadline times are all off now. A press turns them back on.', TIMES_BACK = 'Your three deadline times are on again.';
const ERR_FEW = 'Not saved, so each kind still goes where it did. Try again. If it fails twice, message Nate.';
const timesOff = me => { const r = D.reminders(me); return !(r.morning_on || r.before_on || r.after_on); };
// rowSig, not rowPlaces: a testimony row with only some of its keys on still alerts, so it does not count as off
const onlyDeadlines = me => D.kindsFor(me).every(r => (D.rowSig(me, r) !== '') === (r.k === 'deadlines'));

// ---- what the page remembers while it is open (what a person saved is in S.me.prefs, never here) ----
const fresh = () => ({ kinds: null, times: false, test: null, err: '', timesErr: false, typedHours: null, hoursBad: false, timeBad: '', announce: false });
let ui = fresh(), left = true, ctxNow = null, lastTeam = null;
// leaving the page forgets its open folds and the test's answer; the frame's own redraws (Undo, a resize) keep them
addEventListener('hashchange', () => { if (!/^#\/alerts(?:[/?]|$)/.test(location.hash)) left = true; });

// ---- drawing ----
const note = (icon, words, cls = '') => `<p class="al-line${cls ? ' ' + cls : ''}">${ic(icon)}<span>${esc(words)}</span></p>`;
const errLine = (words, id = '') => `<p class="al-line err" role="alert"${id ? ` id="${id}"` : ''}>${ic('circle-alert')}<span>${esc(words)}</span></p>`;

function choicesHTML(me, o, teamEmail) {
  const one = (val, label, icon, words) => {
    const id = val.replace(',', '-');
    return `<label class="al-choice${o.pick === val ? ' on' : ''}" for="alR-${id}"><input type="radio" name="alWhere" id="alR-${id}" value="${val}"${o.pick === val ? ' checked' : ''}${words ? ` aria-describedby="alRn-${id}"` : ''}>`
      + `<span class="al-ct">${ic(icon)}<span>${label}</span></span>${words ? `<span class="al-cn" id="alRn-${id}">${esc(words)}</span>` : ''}</label>`;
  };
  return `<div class="al-choices" role="radiogroup" aria-labelledby="alWhereH">${one('slack', 'Slack', 'message-square')}`
    + `${one('email', 'Email', 'mail', teamEmail ? '' : said(EMAIL_OFF_EMAIL, me))}${one('slack,email', 'Both', 'bell', teamEmail ? '' : said(EMAIL_OFF_BOTH, me))}</div>`;
}
const stillWord = o => (o.pick ? `to ${nameOf(o.pick.split(','))}` : 'where they went before');
function statusHTML(o) {
  if (ui.err === 'pick') return errLine(`Not saved, so alerts still go ${stillWord(o)}. Pick again. If it fails twice, message Nate.`);
  if (o.mixed) return note('info', MIXED);
  if (o.none) return note('info', NONE_PICKED);
  return '';
}
const reachHTML = me => `<p class="al-reach">${esc(D.slackLinked(me)
  ? `Slack: your account is linked. Email goes to ${me.email || 'your address'}.`
  : `Slack: the tracker finds you by your email the first time it messages you. Send a test to check. Email goes to ${me.email || 'your address'}.`)}</p>`;

// the test's words for what happened at each place it went to (staff7/me_alerts.js testWords, unchanged)
function testWords(t) {
  const r = t.res, email = r.email, has = p => p in r;
  const prefix = t.none ? TEST_NONE + ' ' : '';
  if (has('email') && !has('slack') && email === 'held') return { icon: 'info', text: prefix + said(TEST_HELD), again: TEST_HELD_BUTTON, slackOnly: true };
  const ok = ['slack', 'email'].filter(p => r[p] === 'queued'), held = has('email') && email === 'held', to = nameOf(ok);
  if (t.practice) return { icon: 'info', text: `${prefix}Practice copy: a test would be on its way to ${to}.${held ? ' ' + TEST_BOTH_HELD : ''} Nothing is sent.`, again: 'Send another' };
  if (held) return { icon: 'info', text: `${prefix}Test on its way to ${to}. ${TEST_BOTH_HELD}`, again: 'Send another' };
  return { icon: 'circle-check', text: `${prefix}Test on its way to ${to}. It comes from HIPHI Bill Tracker. If it has not arrived in a minute, message Nate in Slack.`, again: 'Send another' };
}
function testHTML() {
  const t = ui.test;
  if (!t || (t.busy && !t.res)) {
    return btn({ label: 'Send me a test message', kind: 'filled', icon: 'send', id: 'alTest', loading: !!t?.busy })
      + (D.practiceWords() ? `<p class="al-practice">${ic('info')}<span>${esc(PRACTICE)}</span></p>` : '');
  }
  if (t.fail) return `<div class="al-box err" id="alBox">${ic('circle-alert')}<div><p>${esc(ERR_TEST)}</p>${btn({ label: 'Send another', kind: 'link', id: 'alAgain' })}</div></div>`;
  const w = testWords(t);
  return `<div class="al-box${w.icon === 'circle-check' ? ' ok' : ''}" id="alBox">${ic(w.icon)}<div><p>${esc(w.text)}</p>${btn({ label: w.again, kind: 'link', id: 'alAgain', loading: !!t.busy })}</div></div>`;
}

function fewHTML(me) {
  if (!on('alerts-few') || !D.leadsBills(me)) return '';
  const body = onlyDeadlines(me)
    ? `${note('info', FEW_ON)}${timesOff(me) ? note('info', NO_DEADLINES, 'muted') : ''}${btn({ label: ALL_ON, kind: 'link', id: 'alAll' })}`
    : `${btn({ label: FEW, id: 'alFew' })}<p class="al-fewn">${esc([D.isApprover(me) ? FEW_APPROVER : FEW_REST, timesOff(me) ? FEW_TIMES_OFF : ''].filter(Boolean).join(' '))}</p>`;
  return `<div class="al-few">${body}${ui.err === 'few' ? errLine(ERR_FEW) : ''}</div>`;
}

function kindsHTML(me, teamEmail) {
  const fewOn = on('alerts-few');   // the rows below name their own `on`
  const rows = D.kindsFor(me).map(r => {
    const on = D.rowPlaces(me, r), sig = D.rowSig(me, r);
    const line = !on.length && sig !== 'mixed' ? note('info', fewOn && r.k === 'approvals' && !D.isApprover(me) ? NONE_WRITER : r.none || D.NONE_GENERIC, 'muted')
      : !teamEmail && on.length === 1 && on[0] === 'email' ? note('info', said(EMAIL_OFF_KIND, me), 'muted') : '';
    const chip = p => {
      const w = p === 'slack' ? 'Slack' : 'Email', id = `alC-${r.k}-${p}`;
      return `<label class="al-chip${on.includes(p) ? ' on' : ''}" for="${id}"><input type="checkbox" id="${id}" data-k="${r.k}" data-p="${p}"${on.includes(p) ? ' checked' : ''} aria-label="${esc(r.t)}: ${w}"><span>${w}</span></label>`;
    };
    return `<li class="al-kind" data-kind="${r.k}"><div class="al-kt"><span class="al-kn" id="alK-${r.k}">${esc(r.t)}</span><span class="al-ks">${esc(r.s)}</span>${line}</div>`
      + `<div class="al-kc" role="group" aria-labelledby="alK-${r.k}">${chip('slack')}${chip('email')}</div></li>`;
  }).join('');
  return `<details class="sec fold al-fold" id="alKindsF"${ui.kinds ? ' open' : ''}><summary><h2 class="sec-h">Choose for each kind</h2>${ic('chevron-down', 'chev')}</summary>`
    + `<div class="sec-b">${fewHTML(me)}<p class="al-hint">Tick where each kind reaches you. A row with nothing ticked stays on Home only.</p>${ui.err === 'kind' ? errLine(ERR_KIND) : ''}<ul class="al-kinds" role="list">${rows}</ul></div></details>`;
}

function timesHTML(me) {
  const r = D.reminders(me), allOff = !(r.morning_on || r.before_on || r.after_on);
  const hours = ui.typedHours != null ? ui.typedHours : r.hours_before;
  const list = D.REM.map(([k, label]) => {
    const on = !!r[k + '_on'];
    const sw = `<button class="al-sw" type="button" role="switch" id="alS-${k}" data-rem="${k}" aria-checked="${on}" aria-labelledby="alRL-${k}"><span class="al-swt" aria-hidden="true"><span class="al-swk">${ic('check')}</span></span></button>`;
    let field, err = '';
    if (k === 'before') {
      field = `<input class="al-in al-num${ui.hoursBad ? ' bad' : ''}" type="number" id="alHours" data-remv="hours_before" min="0.5" max="48" step="0.5" inputmode="decimal" value="${esc(hours)}" aria-labelledby="alRL-before alUnit"${ui.hoursBad ? ' aria-invalid="true" aria-describedby="alHoursErr"' : ''}${on ? '' : ' disabled'}>`
        + `<span class="al-unit" id="alUnit">${Number(hours) === 1 ? 'hour' : 'hours'} before</span>`;
      if (ui.hoursBad) err = errLine(ERR_HOURS, 'alHoursErr');
    } else {
      field = `<input class="al-in al-time${ui.timeBad === k ? ' bad' : ''}" type="time" id="${k === 'morning' ? 'alMorning' : 'alAfter'}" data-remv="${k}" value="${esc(r[k])}" aria-labelledby="alRL-${k}"${ui.timeBad === k ? ` aria-invalid="true" aria-describedby="alTimeErr-${k}"` : ''}${on ? '' : ' disabled'}>`;
      if (ui.timeBad === k) err = errLine(ERR_TIME, `alTimeErr-${k}`);
    }
    return `<li class="al-rem${on ? '' : ' off'}">${sw}<span class="al-remlab" id="alRL-${k}">${esc(label)}</span><span class="al-remf">${field}</span>${err}</li>`;
  }).join('');
  return `<details class="sec fold al-fold" id="alTimesF"${ui.times ? ' open' : ''}><summary><h2 class="sec-h">When deadline alerts arrive<span class="al-sum">${esc(D.timesSummary(me))}</span></h2>${ic('chevron-down', 'chev')}</summary>`
    + `<div class="sec-b"><p class="al-hint">For bills you lead. Saves as soon as you change it. Other alerts arrive when the thing happens.</p><ul class="al-rems" role="list">${list}</ul>`
    + `${ui.timesErr ? errLine(ERR_TIMES) : ''}${D.sameAsTeam(me) ? '' : `<p class="al-teamtimes">${btn({ label: 'Use the team’s times', kind: 'link', id: 'alTeam', icon: 'rotate-ccw' })}</p>`}`
    + `${allOff ? note('info', NO_DEADLINES, 'muted') : ''}</div></details>`;
}

function bodyHTML() {
  const me = S.me, o = D.overall(me), teamEmail = D.teamEmailOn(), leads = D.leadsBills(me);
  if (ui.kinds === null && o.mixed) ui.kinds = true;   // the kinds differ: the fold opens by itself, and stays open (staff7)
  const ch = esc((S.slackCfg || {}).main_channel || '#hearing-alerts');
  return `<section class="al-sec al-where" aria-labelledby="alWhereH"><h2 class="al-h" id="alWhereH">Where should alerts reach you?</h2><p class="al-hint">Saves as soon as you pick.</p>`
    + `${choicesHTML(me, o, teamEmail)}${statusHTML(o)}${reachHTML(me)}<div class="al-test" id="alTestSlot">${testHTML()}</div></section>`
    + `<div class="al-folds">${kindsHTML(me, teamEmail)}${leads ? timesHTML(me) : ''}</div>`
    + `<section class="al-sec al-teamline" aria-labelledby="alTeamH"><h2 class="al-h sm" id="alTeamH">The same for the whole team</h2><p>Whatever you pick, the morning list of hearings goes to ${ch} in Slack for everyone.</p></section>`;
}

// ---- doing ----
// draw({ focus, keep }): the page's own part drawn again in place. The control that had the focus has it again (by its id). keep: a time or
// hours field being typed in is moved into the new drawing as it is, so the caret and the half-typed words stay under the fingers.
function draw({ focus = '', keep = false } = {}) {
  const root = document.getElementById('alRoot'), body = root && root.querySelector('.al-body'); if (!body) return;
  const a = document.activeElement, had = focus || (a && body.contains(a) ? a.id : '');
  const field = keep && a && body.contains(a) && a.matches('input[data-remv]') ? a : null;
  body.innerHTML = bodyHTML();
  if (field) {
    const nu = document.getElementById(field.id);
    if (nu && nu !== field) {
      for (const n of ['class', 'aria-invalid', 'aria-describedby']) { const v = nu.getAttribute(n); if (v == null) field.removeAttribute(n); else field.setAttribute(n, v); }
      field.disabled = nu.disabled; nu.replaceWith(field);
    }
  }
  const live = document.getElementById('alLive'), box = document.querySelector('#alBox p');
  if (live && ui.announce && box) { const t = box.textContent; ui.announce = false; live.textContent = ''; requestAnimationFrame(() => { live.textContent = t; }); }
  const again = had && document.getElementById(had);
  if (again && !again.disabled && again !== document.activeElement) again.focus({ preventScroll: true });
}
// Save, say so with a 10-second Undo; or put the control back and say why beside it. fn saves and returns what Undo needs.
// A save that lands clears the test's answer (it was about where alerts went before), but only a test begun before this save began: R-431
// WALKF-1, a test pressed within a second of a pick lost its answer when that pick's save landed after it. Each save is numbered, and kept in
// `inflight` until it lands, so runTest can wait for it and stamp itself with the saves begun so far (ui.test.from).
let saves = 0; const inflight = new Set();
async function commit(fn, msg, errKind, undo, { keep = false, focus = '' } = {}) {
  const n = ++saves, p = (async () => fn())(); inflight.add(p);
  let before;
  try { before = await p; } catch { if (errKind === 'times') ui.timesErr = true; else ui.err = errKind; draw(); return; } finally { inflight.delete(p); }
  ui.err = ''; ui.timesErr = false; if (!(ui.test && ui.test.from >= n)) ui.test = null; draw({ keep, focus });
  if (document.getElementById('alRoot') && ctxNow) ctxNow.toast(msg, { undo: () => undo(before) });   // the person has left: saved, and no toast on another page
}
// Undo: what was saved goes back; the frame then draws the page again from it
const undoer = restore => async before => {
  try { await restore(before); } catch { /* the controls show what is saved */ }
  Object.assign(ui, { err: '', timesErr: false, test: null, timeBad: '', hoursBad: false, typedHours: null });
  ctxNow?.toast('Undone.', { ms: 4000 });
};
const undoPick = undoer(D.restore), undoTimes = undoer(D.restoreReminders);

// Arrow keys walk through the radios and each one changes: a burst is one save, one toast, and Undo goes back to before the burst (staff7).
// A typed time or a stepped number is saved the same way once the fingers stop. later(k, go) waits 600 ms; flush() saves at once whatever still
// waits, which the test does first, so a test pressed right after a pick goes where the person just picked (R-431 WALKF-1).
const waiting = new Map();
const drop = k => { clearTimeout(waiting.get(k)?.t); waiting.delete(k); };
const later = (k, go) => { drop(k); waiting.set(k, { go, t: setTimeout(() => { waiting.delete(k); go(); }, 600) }); };
const flush = () => { for (const [k, w] of [...waiting]) { drop(k); w.go(); } };
function pick(val) { later('pick', () => savePick(val)); }
function savePick(val) {
  const me = S.me, was = D.overall(me), want = val.split(',');
  if (!was.mixed && was.pick === val) return;   // the burst came back to where it started: nothing to save
  commit(() => D.saveRoute(D.routeFor(me, want)), savedWords(want, was.mixed, me), 'pick', undoPick);
}
function tickKind(k, p, on) {
  const me = S.me, row = D.KINDS.find(r => r.k === k); if (!row) return;
  const route = D.routeWith(me, row, p, on), want = D.PLACES.filter(x => route[row.keys[0]].includes(x));
  commit(() => D.saveRoute(route), `Saved. ${row.t}: ${want.length ? 'by ' + nameOf(want) : 'on Home only'}.`, 'kind', undoPick);
}
// One save for every shown kind (a hidden row keeps its saved value). Only deadlines: that row stays where it goes (Slack if nowhere: the top
// choice cannot name a place then). Back on: every kind goes where deadlines goes. saveRoute's rule switches the deadline times on when all
// three are off, so the toast says so; Undo puts them off again.
function fewKinds(only) {
  const me = S.me, row = D.KINDS.find(r => r.k === 'deadlines'), had = D.rowPlaces(me, row), want = had.length ? had : ['slack'];
  const route = only ? D.allRoutes(me) : D.routeFor(me, want), by = nameOf(want);
  if (only) D.kindsFor(me).forEach(r => r.keys.forEach(k => { route[k] = r === row ? [...want] : []; }));
  // email to the team off: an email-only tick is held and Both is Slack only for now, in the page's own words
  const held = !D.teamEmailOn() && want.includes('email');
  let msg = !only ? savedWords(want, true, me) : held && want.length === 1 ? `Saved. ${said(EMAIL_OFF_KIND, me)}`
    : held ? said('Saved. Only testimony deadlines reach you, by Slack; email starts when {turns} it on.', me) : `Saved. Only testimony deadlines reach you, by ${by}.`;
  if (timesOff(me)) msg += ' ' + TIMES_BACK;
  commit(() => D.saveRoute(route), msg, 'few', undoPick, { focus: only ? 'alAll' : 'alFew' });   // the pressed control is replaced by the other one
}
const remMsg = {
  morning: (r, on) => (on ? `Saved. Morning alert on at ${D.hhmm(r.morning)}.` : 'Saved. Morning alert off.'),
  before: (r, on) => (on ? `Saved. Alert ${D.hoursWord(r.hours_before)} before it is due is on.` : 'Saved. Alert shortly before it is due is off.'),
  after: (r, on) => (on ? `Saved. Alert at ${D.hhmm(r.after)} if it is not filed is on.` : 'Saved. Alert after the deadline is off.'),
};
function saveRem(change, msg, opts) {
  ui.timeBad = '';
  const rem = { ...D.reminders(S.me), ...change };
  commit(() => D.saveReminders(rem), typeof msg === 'function' ? msg(rem) : msg, 'times', undoTimes, opts);
}
// a time typed or a number stepped is saved once the fingers stop (a time field reports each part as it is typed): one save, one Undo
function fieldChanged(t) {
  const k = t.dataset.remv, v = t.value;
  drop('rem');
  if (k === 'hours_before') {
    if (!D.validHours(v)) { ui.typedHours = v; ui.hoursBad = true; draw({ keep: true }); return; }   // the typed words stay, with the reason beside them
    ui.typedHours = null; ui.hoursBad = false;
    later('rem', () => saveRem({ hours_before: Number(v) }, r => `Saved. Alert ${D.hoursWord(r.hours_before)} before it is due.`, { keep: true }));
  } else if (!v) { ui.timeBad = k; draw({ focus: t.id }); }   // a cleared time is not saved: the saved time comes back, and why is said beside it
  else later('rem', () => saveRem({ [k]: v }, r => (k === 'morning' ? `Saved. Morning alert at ${D.hhmm(r.morning)}.` : `Saved. Alert at ${D.hhmm(r.after)} if it is not filed.`), { keep: true }));
}
async function runTest(only) {
  flush();   // a pick (or a time) still waiting for the fingers to stop is saved now
  const keep = ui.test && ui.test.res ? ui.test : null, from = saves;
  ui.test = { ...(keep || {}), busy: true, from }; draw({ focus: keep ? 'alAgain' : 'alTest' });
  await Promise.allSettled([...inflight]);   // then the places are read once what was just picked is saved (a refused save leaves them as they were)
  const me = S.me; let ps = only || D.usedPlaces(me); const none = !ps.length; if (none) ps = ['slack'];
  const res = {};
  try { for (const p of ps) res[p] = await D.testTo(p); } catch { ui.test = { fail: true, from }; draw({ focus: 'alAgain' }); return; }
  ui.test = { res, none, practice: D.practiceWords(), from }; ui.announce = true; draw({ focus: 'alAgain' });
}

function bind(root) {
  const el = root.querySelector('#alRoot'); if (!el) return;
  // the folds' open state is the page's (so a save, which draws the page's part again, keeps them as the person left them)
  el.addEventListener('toggle', e => { const d = e.target; if (d.id === 'alKindsF') ui.kinds = d.open; else if (d.id === 'alTimesF') ui.times = d.open; }, true);
  el.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('input[name="alWhere"]')) pick(t.value);
    else if (t.matches('input[data-k]')) tickKind(t.dataset.k, t.dataset.p, t.checked);
    else if (t.matches('input[data-remv]')) fieldChanged(t);
  });
  el.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'alHours' && ui.hoursBad && D.validHours(t.value)) { ui.hoursBad = false; ui.typedHours = t.value; t.classList.remove('bad'); t.removeAttribute('aria-invalid'); t.removeAttribute('aria-describedby'); document.getElementById('alHoursErr')?.remove(); }
  });
  el.addEventListener('click', e => {
    const lab = e.target.closest('.al-remlab'); if (lab && el.contains(lab)) { document.getElementById('alS-' + lab.id.slice(5))?.click(); return; }   // the words beside a switch toggle it
    const b = e.target.closest('button'); if (!b || !el.contains(b) || b.hasAttribute('data-back')) return;
    if (b.id === 'alTest' || b.id === 'alAgain') { if (b.getAttribute('aria-busy') === 'true') return; runTest(b.id === 'alAgain' && ui.test?.res && testWords(ui.test).slackOnly ? ['slack'] : undefined); }
    else if (b.dataset.rem) { const k = b.dataset.rem, on = b.getAttribute('aria-checked') !== 'true'; saveRem({ [k + '_on']: on }, r => remMsg[k](r, on)); }
    else if (b.id === 'alFew' || b.id === 'alAll') fewKinds(b.id === 'alFew');
    else if (b.id === 'alTeam') saveRem(D.teamTimes(), 'Saved. Deadline alerts use the team’s times.');
  });
}

/** page(route, ctx): My alerts. Nothing on it moves with the clock, so the minute leaves it alone (tick). */
export function page(rt, ctx) {
  if (left) { ui = fresh(); left = false; }
  ctxNow = ctx;
  if (!S.me) return null;
  lastTeam = D.teamEmailOn();
  D.loadTeamEmail().then(on => { if (on !== lastTeam) { lastTeam = on; draw(); } }).catch(() => { /* the page says what it knew */ });
  const html = `<div class="wrap reading al-page" id="alRoot">${backBar(ctx)}<h1 class="page-h">My alerts</h1><p class="lede">${esc(LEDE)}</p>`
    + `<div class="al-body">${bodyHTML()}</div><div class="vh" role="status" id="alLive"></div></div>`;
  return { title: 'My alerts', name: 'My alerts', html, bind, tick() {} };
}
