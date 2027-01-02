// Next Up 2, Setup: alerts and connections (R-451). Where hearing alerts go, the daily list, the words of the messages, who is told what; Slack with its test, the hearing calendar, YouTube.
// What is saved is what Staff v6 saves (staff6/setup.js, "Email and Slack" and "Connections"): app_settings slack, calendar, team_email, each read again before one part of it is changed, so two admins do not
// undo each other. Email to the public has no switch here: it stays off (rule 14 of the project), and the page only says so. A key can be written, never read back.
import * as M from './m.js';
import * as U from './ui.js';
import * as D from './data2.js';
import * as S2 from './setup_parts.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { ask, forgetAll } from './fetched.js';
import { S, DB, DEMO, SUPABASE_URL } from '../staff6/data.js';
import { TEMPLATE_KINDS, TOKENS } from '../staff6/model.js';
const { esc, does } = K, { stop, head, button, saying } = S2, same = 'That is how it is already. Nothing was saved.';
const small = (say, ...press) => button(say, press), acts = (...l) => l.some(Boolean) ? `<div class="s2-acts">${l.join('')}</div>` : '', note = t => `<p class="s2-under">${esc(t)}</p>`, sub = t => `<p class="u-sub">${esc(t)}</p>`;
const slack = () => D.app('slack') || {}, cal = () => D.app('calendar') || {}, keys = () => ask('setup:keys', () => DB.secretStatus());      // keys: which ones are set, never what they are
const setSlack = async (change, say) => await D.setApp('slack', old => change(old || {}), say) || stop(same);

// ---------- where alerts go ----------
// A bill we only monitor gives no alerts, whatever is chosen (migration 210), so Monitor is no choice here.
const MAIN = '#hearing-alerts-2027', POS = [['strongly_support', 'Strongly support'], ['support', 'Support'], ['support_amend', 'Support with changes'], ['strongly_oppose', 'Strongly oppose'], ['oppose', 'Oppose'], ['neutral', 'Neutral']];
const whoHears = l => { const any = k => k.some(x => l.includes(x)), w = [any(['strongly_support', 'support', 'support_amend']) ? 'support' : '', any(['strongly_oppose', 'oppose']) ? 'oppose' : '', l.includes('neutral') ? 'are neutral on' : ''].filter(Boolean); return w.length ? `To the lead and followers of each bill we ${M.list(w, 'or')}, in Slack` : 'To nobody yet: no position is chosen'; };
U.panel('setup-where', () => { const c = slack(), n = (S.campaigns || []).filter(x => x.slack_channel).length; return { title: 'Where hearing alerts go', sub: `To whoever leads or follows the bill, as a message in Slack${n ? `, and to the channel of its coalition. ${n} of ${S.campaigns.length} coalitions have one` : ''}.`,
  html: U.form('setup-where', { send: 'Save', then: () => APP.close(), ask: [{ key: 'pos', label: 'Alerts for bills with the position', kind: 'many', options: POS, value: c.positions || [], note: 'A bill we only monitor gives no alerts.' }, { key: 'main', label: 'The team’s channel', kind: 'text', value: c.main_channel || '', note: `The daily list of hearings goes there. Left empty, it is ${MAIN}.` }],
    save: v => { const main = v.main.trim() || MAIN; if (/\s/.test(main)) stop('A Slack channel has no spaces in its name, like #hearing-alerts-2027.'); return setSlack(old => ({ ...old, main_channel: main, positions: POS.map(p => p[0]).filter(p => v.pos.includes(p)) }), 'Where alerts go is saved'); } }) }; });

// ---------- the daily list ----------
const clock = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? `${+m[1] % 12 || 12}:${m[2]} ${+m[1] < 12 ? 'AM' : 'PM'}` : t || ''; };
const daily = () => slack().daily || {}, dailySay = () => { const d = daily(); return d.enabled === false ? 'Off' : `Every day at ${clock(d.time || '07:00')}, ${d.days_ahead || 7} days ahead, in ${d.channel || slack().main_channel || MAIN}`; };
U.panel('setup-daily', () => { const d = daily(); return { title: 'The daily list of hearings', sub: 'One message in Slack with the hearings that are coming.', html: U.form('setup-daily', { send: v => v.on === 'no' ? 'Turn the daily list off' : 'Save', then: () => APP.close(),
  ask: [{ key: 'on', label: 'Send it', kind: 'one', options: [['yes', 'Every day'], ['no', 'Not at all']], value: d.enabled === false ? 'no' : 'yes' }, { key: 'time', label: 'At', kind: 'time', value: d.time || '07:00' }, { key: 'days', label: 'How many days ahead', kind: 'text', value: String(d.days_ahead || 7), note: '1 to 30' }, { key: 'channel', label: 'In the channel', kind: 'text', value: d.channel || '', note: 'Left empty, it is the team’s channel.' }, { key: 'none', label: 'When nothing is coming', kind: 'one', options: [['no', 'Send nothing'], ['yes', 'Say so']], value: d.post_when_empty ? 'yes' : 'no' }],
  save: v => { const n = Number(v.days || 7); if (!Number.isInteger(n) || n < 1 || n > 30) stop('The list can look 1 to 30 days ahead.'); return setSlack(old => ({ ...old, daily: { ...(old.daily || {}), enabled: v.on !== 'no', time: v.time || '07:00', days_ahead: n, channel: v.channel.trim() || null, post_when_empty: v.none === 'yes' } }), v.on === 'no' ? 'The daily list is off' : 'The daily list is saved'); } }) }; });

// ---------- the words of the messages ----------
const KIND = { hearing_alert: 'A hearing is set', hearing_rescheduled: 'A hearing is moved', hearing_cancelled: 'A hearing is cancelled', draft_thread: 'A draft is ready', reminder_morning: 'Testimony is due today', reminder_before: 'Testimony is due in a few hours', reminder_after: 'The deadline has passed', daily_head: 'The daily list, its first line', daily_empty: 'The daily list, when nothing is coming' };
const KINDS = TEMPLATE_KINDS.map(k => k[0]), own = k => String(slack().templates?.[k] || '').trim();
// The database has no words of its own to fall back on, whatever Staff v6 says: a message whose words are empty is refused by Slack and reaches nobody (migration 009, render_template; notify-send). So none is
// saved empty, and the words each message began with (migrations 009 and 010) can be put back. The practice copy knows two of them; the others stand there as they began.
const USUAL = {
  hearing_alert: '\u{1F4C5} *{{bill}}* · {{position}}{{priority}}{{owner}}\n{{title}}\n{{committee}} hearing · {{hearing}} · {{room}}\nWritten testimony due *{{deadline}}*\n<{{tracker}}|Open in tracker> · <{{pdf}}|Notice PDF>',
  hearing_rescheduled: '\u{1F501} *{{bill}}* · {{committee}} hearing moved to *{{hearing}}* · {{room}}\nWritten testimony now due *{{deadline}}*\n<{{tracker}}|Open in tracker>',
  hearing_cancelled: '\u274C *{{bill}}* · {{committee}} hearing on {{hearing}} was cancelled.', draft_thread: '\u{1F4DD} Draft ready{{owner_for}}: <{{draft}}|Google Doc> · <{{tracker}}|tracker>',
  reminder_morning: '\u23F0 *{{bill}}* · testimony due *today at {{deadline_time}}* \u2014 {{committee}} hearing {{hearing}}\nStatus: {{status}}\n<{{draft}}|Google Doc> · <{{tracker}}|Open in tracker>',
  reminder_before: '\u23F0 *{{bill}}* · testimony due in *{{hours}} hour(s)* ({{deadline_time}}) \u2014 {{committee}}\nStatus: {{status}}\n<{{draft}}|Google Doc> · <{{tracker}}|Open in tracker>',
  reminder_after: '\u26A0\uFE0F *{{bill}}* · the testimony deadline ({{deadline}}) has passed and it is not marked filed.\nLate testimony is usually still accepted - file it and press Mark filed.\n<{{draft}}|Google Doc> · <{{tracker}}|Open in tracker>',
  daily_head: '\u2600\uFE0F *Upcoming hearings, next {{days}} days* · {{date}}', daily_empty: '\u2600\uFE0F No hearings in the next {{days}} days on bills with a position.' };
const words = k => own(k) || (DEMO ? USUAL[k] : ''), usual = k => words(k) === USUAL[k], wordsSay = () => { const none = KINDS.filter(k => !words(k)).length, n = KINDS.filter(k => words(k) && !usual(k)).length; return none ? `${none} of ${KINDS.length} without words, and those do not go out` : n ? `${n} of ${KINDS.length} in our own words` : 'All in the usual words'; };
U.panel('setup-words', () => ({ title: 'The words of the messages', sub: `${wordsSay()}.`, html: S2.rows(KINDS.map(k => [KIND[k] || k, !words(k) ? 'No words: it does not go out' : usual(k) ? 'The usual words' : 'Our own words', ['leaf', 'setup-word', k]])) }));
APP.verbs['connect-usual'] = k => { K.drafts[`f:setup-word:${k}:text`] = USUAL[k]; APP.redraw(); APP.say('The usual words are in the box'); };
const FIELDS = [...TOKENS.match(/{{\w+}}/g), '{{owner_for}}'], strange = t => [...new Set((t.match(/{{[^}]*}}?|{\w+}/g) || []).filter(x => !FIELDS.includes(x)))];
U.panel('setup-word', k => !KINDS.includes(k) ? null : { title: KIND[k] || k, sub: 'A message in Slack', html: `${U.form(`setup-word:${k}`, { send: 'Save these words', then: () => APP.back(), ask: [{ key: 'text', label: 'Its words', kind: 'long', value: words(k), note: '*bold*, _italic_ and <link|words> work as in Slack.' }],
  save: v => { if (!v.text.trim()) stop('Without words this message does not go out. Write some, or put the usual words in the box.'); const no = strange(v.text); if (no.length) stop(`${M.list(no)} ${no.length === 1 ? 'is nothing' : 'are nothing'} the tracker can fill in, so the message would have a gap there. The fields that work are listed below.`); return setSlack(old => ({ ...old, templates: { ...Object.fromEntries(KINDS.map(x => [x, ''])), ...(old.templates || {}), [k]: v.text } }), 'The words are saved'); } })}${acts(!usual(k) || K.drafts[`f:setup-word:${k}:text`] != null && K.drafts[`f:setup-word:${k}:text`] !== USUAL[k] ? small('Put the usual words in the box', 'connect-usual', k) : '')}${head('Filled in by the tracker')}${note(TOKENS)}` });

// ---------- the switches: each saves at once, with Undo ----------
const SW = {
  steps: { say: 'Each step of testimony, to whoever is next', on: () => slack().workflow_dm !== false, key: 'workflow_dm', told: ['Steps of testimony go out in Slack', 'Steps of testimony go out by email, not in Slack'] },
  health: { say: 'Admins, when something of the tracker stops', on: () => slack().health_dm !== false, key: 'health_dm', told: ['Admins are told when something stops', 'Admins are not told when something stops'] },
  quiet: { say: 'Admins, when a hearing notice reaches nobody', on: () => slack().quiet_dm !== false, key: 'quiet_dm', told: ['Admins are told of a notice that reaches nobody', 'Admins are not told of a notice that reaches nobody'] },
  mail: { say: 'By email, whoever Slack cannot find', does: 'On: they get their messages by email. Off: their messages go to the next person Slack can reach.', on: () => D.app('team_email')?.enabled === true, told: ['Email to the team is on', 'Email to the team is off'], save: (v, say) => D.setApp('team_email', () => ({ enabled: v, changed_by: S.me?.full_name || null, changed_at: new Date().toISOString() }), say) },
  events: { say: 'Hearings go on the calendar', on: () => cal().enabled !== false, told: ['Hearings go on the calendar', 'Hearings do not go on the calendar'], save: (v, say) => D.setApp('calendar', old => ({ ...(old || {}), enabled: v }), say) },
  tests: { say: 'Practice hearings too, marked [TEST]', on: () => cal().include_test !== false, told: ['Practice hearings go on the calendar too', 'Practice hearings stay off the calendar'], save: (v, say) => D.setApp('calendar', old => ({ ...(old || {}), include_test: v }), say) },
};
const switches = l => S2.switches(l.map(k => ({ name: SW[k].say, say: SW[k].does, on: SW[k].on(), press: ['connect-switch', k] })));
APP.verbs['connect-switch'] = async k => { const x = SW[k], v = !x.on(), say = x.told[v ? 0 : 1]; return K.stay(() => x.save ? x.save(v, say) : setSlack(old => ({ ...old, [x.key]: v }), say)); };
APP.saves('connect-switch'); const TOLD = ['steps', 'health', 'quiet', 'mail'];
U.panel('setup-told', () => ({ title: 'Who else is told', html: switches(TOLD) }));

// ---------- Slack, the calendar, YouTube ----------
const wait = 'Checking', lost = 'Could not be read just now', of = f => { const k = keys(); return k === null ? wait : !k ? lost : f(k); };
const slackSay = () => of(k => k.slack_bot_token ? 'Connected' : 'Not connected'), calSay = () => of(k => k.google_calendar_refresh_token ? DEMO || cal().calendar_id ? 'Connected' : 'Connected, but the calendar is not made yet' : 'Not connected'), tubeSay = () => of(k => k.youtube_api_key ? 'Searches all videos of the week' : 'Finds the newest 15 videos of each chamber');
U.panel('setup-slack', () => ({ title: 'Slack', sub: `${slackSay()}.`, html: `${of(k => k.slack_bot_token ? note('The test comes to you alone, as a message from the tracker.') : note('Without it no alert goes out. It needs the key of the tracker’s Slack app: ask Claude to set it up with you.'))}${acts(keys()?.slack_bot_token ? small('Send me a test message', 'connect-test') : '', small(keys()?.slack_bot_token ? 'Change the key' : 'Put in the key', 'leaf', 'setup-keys', 'slack'))}` }));
APP.saves('connect-test'); APP.verbs['connect-test'] = () => APP.change(async () => { await saying(DB.slackTest()); return { on: 'slack-test', say: DEMO ? 'On the real tracker a test message would now come to you in Slack' : 'A test message is on its way to you in Slack', back: null }; }, { stay: true });
U.panel('setup-calendar', () => { const k = keys() || {}, on = !!k.google_calendar_refresh_token, able = on || k.google_oauth_client_id && k.google_oauth_client_secret;
  return { title: 'Google Calendar', sub: `${calSay()}.`, html: `${switches(['events', 'tests'])}${note(on ? `Hearings go to the calendar “${cal().name || 'HIPHI Hearings'}”. ${DEMO || cal().calendar_id ? 'To see whether it works, look there for the next hearing. If it stays empty, connect it again.' : 'Connect it again, and the calendar is made.'}` : able ? 'Connect it, and each hearing we follow goes there by itself. Google asks you to sign in, then brings you back here.' : 'It needs two keys from Google first: ask Claude to set it up with you.')}${acts(able ? small(on ? 'Connect again' : 'Connect', 'connect-calendar') : '', small(able ? 'Change the keys' : 'Put in the keys', 'leaf', 'setup-keys', 'google'))}` }; });
// Connecting leaves the page for Google's own sign-in, which comes back by itself.
APP.verbs['connect-calendar'] = () => DEMO ? APP.tell('The practice copy has no calendar to connect') : APP.change(async () => { await saying(DB.connectCalendar()); return null; }, { stay: true });
U.panel('setup-youtube', () => ({ title: 'YouTube', sub: `${tubeSay()}.`, html: `${note('The videos of hearings are found there. Without a key only the newest 15 of the House and of the Senate are looked at each day; with one, all of the week.')}${acts(small(keys()?.youtube_api_key ? 'Change the key' : 'Put in a key', 'leaf', 'setup-keys', 'youtube'))}` }));

// ---------- the keys ----------
// What is typed here is a password. It is in no draft, in no address and in no message: it stays in this box until it is saved, and is gone when the panel closes.
const KEY = { slack: [['slack_bot_token', 'Key of the Slack app', 'It begins with xoxb-']], google: [['google_oauth_client_id', 'Client ID', 'It ends in .apps.googleusercontent.com'], ['google_oauth_client_secret', 'Client secret', 'It begins with GOCSPX-']], youtube: [['youtube_api_key', 'Key for YouTube', 'From Google Cloud: YouTube Data API v3, Credentials, API key. It begins with AIza']] };
U.panel('setup-keys', of1 => { const l = KEY[of1]; if (!l) return null; const k = keys() || {};
  return { title: l.length > 1 ? 'The keys' : 'The key', sub: `${l.length > 1 ? 'They' : 'It'} can be put in, but never looked at again.`, html: `<div class="u-form">${l.map(([id, name, hint]) => `<div class="u-field"><label class="u-label" for="connect-${id}">${esc(name)}, ${k[id] ? 'set' : 'not set'}</label><input type="password" id="connect-${id}" data-connect="${id}" autocomplete="new-password" aria-describedby="connect-${id}-n"><p class="u-note" id="connect-${id}-n">${esc(hint)}.</p></div>`).join('')}${of1 === 'google' ? `${note('Google also asks for the address it comes back to:')}<p class="s2-link">${esc(`${SUPABASE_URL}/functions/v1/google-connect`)}</p>` : ''}${note('Left empty, the old one stays. The word clear takes it away.')}<button type="button" class="btn main u-send" ${does('connect-keys', of1)}><span>Save</span>${K.line('next', 28)}</button></div>` }; });
APP.saves('connect-keys'); APP.verbs['connect-keys'] = async of1 => {
  const l = KEY[of1].map(([id, name]) => ({ id, name, box: document.getElementById(`connect-${id}`) })).filter(x => x.box?.value.trim()); if (!l.length) return APP.trouble({ plain: true, message: 'Nothing is typed yet.' });
  const e = await APP.change(async () => { const done = []; let why = null;
    for (const x of l) { const v = x.box.value.trim(); try { await saying(DB.setSecret(x.id, v.toLowerCase() === 'clear' ? '' : v)); done.push(x.name); x.box.value = ''; } catch (e1) { why = e1; break; } }
    if (!done.length) throw why; forgetAll('setup:'); return { on: 'keys', say: why ? `${M.list(done)}: saved. The other one was not. Try it again` : `${M.list(done)}: saved`, back: null, bad: !!why }; }, { stay: true });
  if (e && !e.bad) APP.back(); else if (e) APP.redraw();
};

// ---------- the line ----------
const mailOut = () => S.emailCfgErr ? 'Whether email to the public is on could not be read just now.' : (D.app('email') || {}).enabled === false ? 'Email to the public is off. Nothing goes to anybody outside the team.' : 'Email to the public is on. It should be off: ask Claude.';
const missing = () => { const k = keys(); return k ? [k.slack_bot_token ? '' : 'Slack', k.google_calendar_refresh_token ? '' : 'the hearing calendar'].filter(Boolean) : []; };
const lead = () => { const m = missing(); return keys() === null ? 'Checking what is connected.' : !keys() ? 'What is connected could not be read just now.' : m.length ? `${m.map((x, i) => i ? x : x.charAt(0).toUpperCase() + x.slice(1)).join(' and ')} ${m.length === 1 ? 'is' : 'are'} not connected.` : 'Slack and the hearing calendar are connected.'; };
export const line = { key: 'connect', name: 'Alerts and connections', mark: () => missing().length ? String(missing().length) : '', say: () => lead().replace(/\.$/, ''),
  draw: () => `${sub(lead())}${S2.rows([['Where hearing alerts go', whoHears(slack().positions || []), ['leaf', 'setup-where']], ['The daily list of hearings', dailySay(), ['leaf', 'setup-daily']], ['The words of the messages', wordsSay(), ['leaf', 'setup-words']], ['Who else is told', `${TOLD.filter(k => SW[k].on()).length} of ${TOLD.length} on`, ['leaf', 'setup-told']]])}${head('Connections')}${S2.rows([['Slack', slackSay(), ['leaf', 'setup-slack']], ['Google Calendar', calSay(), ['leaf', 'setup-calendar']], ['YouTube', tubeSay(), ['leaf', 'setup-youtube']]])}<p class="u-note">${esc(mailOut())}</p>` };
