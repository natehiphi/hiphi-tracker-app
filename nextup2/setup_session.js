// Next Up 2, Setup: the session (R-451). On top what is not ready, each line opening the thing itself; under it the session's days, how often bills come in, loading them, our list,
// the committee map, and the issues for the new session. What is asked and saved is what Staff v6's Session setup asks and saves (staff6/setup.js, staff6/prep.js); the checks are the database's own (readiness, 021 to 209).
import * as M from './m.js';
import * as U from './ui.js';
import * as D from './data2.js';
import * as S2 from './setup_parts.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { ask, forgetAll } from './fetched.js';
import { store } from './keep.js';
import { dayT, ymd } from './time.js';
import { S, DB, DEMO, SESSION_YEAR, SESSION_OVER, SUPABASE_URL } from '../staff6/data.js';
import { parseTrackerCsv } from '../staff6/model.js';
const { esc, does, line: icon } = K, { few, cap, stop, head, button, saying } = S2, fine = r => { if (r.error) throw r.error; return r.data; };
const count = (...x) => cap(few(...x)), first = (l, n = 8) => l.length > n ? `${l.slice(0, n).join(', ')} and ${l.length - n} more` : M.list(l);
const small = (say, ...press) => button(say, press), acts = (...l) => l.some(Boolean) ? `<div class="s2-acts">${l.join('')}</div>` : '', sub = t => `<p class="u-sub">${esc(t)}</p>`, note = t => `<p class="s2-under">${esc(t)}</p>`;
const same = 'That is how it is already. Nothing was saved.', day = d => M.date(dayT(String(d).slice(0, 10)));
/** the session one gets ready for: the next one, once this one is over */
const year = () => +SESSION_YEAR + (SESSION_OVER ? 1 : 0), today = () => ymd(M.now());

// ---------- what is not ready ----------
// The database checks most of it itself. What nobody can check from here is marked as done by hand (app_settings, readiness): the value is read again before it is saved, so nobody's marks are lost.
// Left out: what is only for the public page and for email to the public (R-449), and lines that ask for nothing.
const OUT = /^(email|public_copy|share_pages|counts_from)$/;
// The database's own names for them are for whoever built it. These are for the team.
const NAME = { advocates_auth: 'Everybody can sign in', approvers_in: 'Whoever approves has signed in once', advocates_slack: 'Slack knows everybody', team_reach: 'The tracker can reach everybody', slack: 'Slack is connected', calendar: 'The hearing calendar is connected', google_link: 'The hearing calendar works',
  coalition_owners: 'Every coalition has an owner', coalition_channels: 'Every coalition has a Slack channel', keywords: 'Every coalition has search words', slots: 'The committees’ meeting times are in', committees: 'Committees and chairs are up to date', deadlines: 'The session’s deadlines are in', next_calendar: 'The new session’s deadlines are in',
  sync: 'Bills come in from the Capitol', watermark: 'The source of the bills is up to date', outbox: 'Messages go out', notices: 'The mailbox for hearing notices', notice_received: 'A hearing notice has come by email', burst_syncs: 'Bills come in more often in the opening weeks', session_days: 'The session’s dates', bulk: 'The session’s bills are loaded',
  template: 'The testimony template has every field', rehearsal: 'One full rehearsal, from a notice to the calendar', invited: 'The app is in every coalition’s Slack channel', subscription: 'The mailbox gets the Capitol’s hearing notices', drive: 'The Drive folder for testimony', postmark_key: 'The mail service has its key', breakglass: 'A second admin, or a sealed sign-in', issue_prep: 'Issues are ready and approved' };
// While a check is not met its name says what is wrong, or what to do: “Everybody can sign in” over twelve names who cannot was read as good news (round 1). What only a person can tell is a thing to do.
const WRONG = { advocates_auth: 'Not everybody has signed in yet', approvers_in: 'Not everybody who approves has signed in yet', advocates_slack: 'Slack does not know everybody yet', team_reach: 'The tracker cannot reach everybody yet', slack: 'Slack is not connected', calendar: 'The hearing calendar is not connected', google_link: 'See that the hearing calendar works',
  coalition_owners: 'Some coalitions have no owner', coalition_channels: 'Some coalitions have no Slack channel', keywords: 'Some coalitions have no search words for their bills', slots: 'The committees’ meeting times are not in yet', committees: 'Committees and chairs are not up to date', deadlines: 'The session’s deadlines are not in yet', next_calendar: 'The new session’s deadlines are not in yet',
  sync: 'Bills are not coming in from the Capitol', watermark: 'The source of the bills is behind', outbox: 'Messages are not going out', notice_received: 'No hearing notice has come by email lately', burst_syncs: 'Let bills come in more often in the opening weeks', session_days: 'The session’s dates are not all written down', bulk: 'The session’s bills are not loaded yet',
  template: 'Check the testimony template', rehearsal: 'Do one full rehearsal, from a notice to the calendar', invited: 'Bring the app into every coalition’s Slack channel', subscription: 'Sign the mailbox up for the Capitol’s hearing notices', drive: 'Make the Drive folder for testimony', postmark_key: 'Check the key of the mail service', breakglass: 'Make a second admin, or keep a sealed sign-in', issue_prep: 'Not all issues are ready and approved', committees_next: 'The new committees and chairs are not in yet' };
const nameOf = (r, ok) => ok ? NAME[r.key] || tidy(r.label) : WRONG[r.key] || `Not yet: ${tidy(r.label)}`;
// Where each is put right: a panel of this file, or another line of Setup. What has no place opens its own few words.
const LEAF = { session_days: 'setup-days', burst_syncs: 'setup-often', bulk: 'setup-load', issue_prep: 'setup-issues' };
const LINE = { advocates_auth: 'team', approvers_in: 'team', advocates_slack: 'team', team_reach: 'team', breakglass: 'team', coalition_owners: 'records', coalition_channels: 'records', keywords: 'records', slack: 'connect', calendar: 'connect', google_link: 'connect' };
const SHOW = { advocates_auth: 'signin', approvers_in: 'signin', advocates_slack: 'slack', team_reach: 'slack' }, placeOf = key => `#setup/${LINE[key]}${SHOW[key] ? `?show=${SHOW[key]}` : ''}`;      // the very people it is about, not everybody
const TODO = { deadlines: 'Claude loads them each December. Ask Claude if this stays open.', next_calendar: 'Claude loads them from the Legislature’s calendar. Ask Claude if this stays open.', slots: 'They come in with the bills. Ask Claude if this stays open.', committees: 'They come in with the bills. Ask Claude if this stays open.',
  committees_next: 'They come in once the Legislature has named them, in December or January. Ask Claude to look after 1 December.', sync: 'The last time failed, or was more than 8 hours ago. Ask Claude to look at it.', watermark: 'It has not moved for 12 hours. Ask Claude to look at it.', outbox: 'Messages are waiting to go out. Ask Claude to look at it.',
  notice_received: 'The Capitol’s own page is read as well, so no hearing is missed meanwhile. If none has come by the end of January, ask Claude to look at the mailbox.', template: 'It is a Google Doc in the team’s shared Drive. The tracker fills in these fields, each in double brackets, wherever the template has them: BILL_NUMBER, BILL_TITLE, COMMITTEE, COMMITTEE_NAME, CHAIR, VICE_CHAIR, DATE, HEARING_DATE, HEARING_TIME, ROOM, TESTIMONY_DEADLINE, POSITION, COALITION, ADVOCATE.',
  rehearsal: 'Take one afternoon in the week before the session opens. Ask Claude to put in a practice hearing, then do every step with it: write the testimony, approve it, file it, and see the hearing on the calendar.', drive: 'In the team’s shared Drive, the folder Testimony needs one for the new session, named with its year.', invited: 'In each coalition’s Slack channel, write /invite @HIPHI Bill Tracker.',
  subscription: 'The tracker’s mailbox has to be signed up for Hearing Notices on capitol.hawaii.gov. Ask Claude to do it.', google_link: 'Connect it under Alerts and connections. A hearing is then on the calendar within a few minutes.', burst_syncs: 'As a rule, until the middle of February.', issue_prep: 'Each owner marks their issues as ready. Then an admin approves them.',
  postmark_key: 'The mail service is called Postmark. Its key is kept in Supabase, where Claude cannot read it: look there for the line POSTMARK_SERVER_TOKEN.', breakglass: 'With only one admin, nobody can open Setup when that person is away. Make somebody you trust an admin as well, or keep the sign-in of an admin in HIPHI’s password manager and try it every 90 days.' };
// Where it can be looked at, for what is not in the tracker. The template's own address is a secret of the job that copies it, so this looks for it in Drive.
const AT = { template: ['Find it in Google Drive', 'https://drive.google.com/drive/search?q=TEMPLATE%20Testimony'], postmark_key: ['Open Supabase', `https://supabase.com/dashboard/project/${new URL(SUPABASE_URL).hostname.split('.')[0]}/functions/secrets`] };
// The database wrote its advice for the older screens, with arrows between the steps.
const tidy = t => cap(String(t || '').replace(/\s*[\u2192>]\s*/g, ', then ').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\uFE0F?/gu, '').trim());
const nameIn = ini => { const a = (S.advocates || []).find(x => String(x.initials || '').toUpperCase() === ini.trim().toUpperCase()); return a ? M.nameOfId(a.id) : ini.trim(); };
const listed = r => { const m = /^(?:\d+ )?[^:]+: (.+)$/.exec(String(r.detail || '').replace(/\s*\([^)]*\)/g, '')); return m ? m[1].split(/,\s*/).filter(Boolean) : []; }, people = r => listed(r).map(nameIn).sort((a, b) => a.localeCompare(b));
const coalition = n => { const c = (S.campaigns || []).find(x => x.name === n); return c ? S2.called(c) : n; };
// Who approves is needed first, so of many they are the ones named; the press opens all of them.
const whoNot = l => { if (l.length < 5) return M.list(l); const f = l.filter(n => (S.advocates || []).some(a => a.is_active !== false && M.nameOfId(a.id) === n && (a.is_admin || a.can_approve || a.is_reviewer))); return f.length ? `Among them ${M.list(f)}, who ${f.length === 1 ? 'approves' : 'approve'} testimony` : first(l, 4); };
/** what the database found, in the team's words. It wrote some of it for whoever built the tracker */
const DETAIL = { advocates_auth: r => whoNot(people(r)), advocates_slack: r => first(people(r), 4), team_reach: r => first(people(r), 4), coalition_owners: r => M.list(listed(r).map(coalition)), coalition_channels: r => M.list(listed(r).map(coalition)), keywords: r => few(+/^\d+/.exec(r.detail || '') || 0, 'coalition'), watermark: r => tidy(r.detail).replace(/^Watermark /, 'It last moved '), sync: r => tidy(r.detail).replace(/ FAILED$/, ', and it failed'),
  next_calendar: () => 'They have to be in by 1 December', burst_syncs: () => '', template: r => r.detail, google_link: r => /^Connect it under/.test(r.detail || '') ? '' : r.detail, postmark_key: r => /^Supabase >/.test(r.detail || '') ? '' : r.detail };
const detail = r => r.ok !== true && DETAIL[r.key] ? tidy(DETAIL[r.key](r)) : tidy(r.detail);
let marked = false;      // something was marked by hand in this visit: the mark is newer than the check
/** every check as { key, name, say, ok, urgent, hand, wait, fix }; null while the database is asked, undefined when it gave no answer. all: with the two that the database cannot make */
const checks = (all = true) => {
  const l = ask('setup:ready', async () => await DB.readiness() || []); if (l === null) return null; if (!l?.length) return undefined; const mine = DEMO || marked ? D.app('readiness') || {} : {}, rows = l.filter(r => !OUT.test(r.key) && !(r.level === 'info' && r.ok !== false)).map(r => ({ ...r, ok: r.level === 'manual' && mine[r.key] ? !!mine[r.key].done : r.ok })).map(r => ({ ...r, say: detail(r) }));
  // Whoever approves has to be able to, and next year's chairs are others than this year's (staff6/setup.js).
  const seen = all && ask('setup:signed', () => DB.teamLogins()); if (seen) {
    const by = new Map(seen.map(x => [x.advocate_id, x])), not = (S.advocates || []).filter(a => a.is_active !== false && !by.get(a.id)?.last_sign_in_at), names = l => l.map(a => M.nameOfId(a.id)).sort((a, b) => a.localeCompare(b)), auth = rows.find(r => r.key === 'advocates_auth' && r.ok !== true), out = not.filter(a => a.is_admin || a.can_approve || a.is_reviewer);
    // One line for whoever has not signed in, and its number is that of the list it opens (setup_team.js). The database counts only those without an account.
    if (auth) { if (not.length) Object.assign(auth, { title: `${few(not.length, 'person has', 'people have')} not signed in yet`, say: whoNot(names(not)) }); } else if (out.length) rows.push({ key: 'approvers_in', level: 'warn', ok: false, say: M.list(names(out)) });
  }
  if (all && SESSION_OVER) { const n = (S.committeeMembers || []).filter(m => +m.session_year === year()).length; rows.push({ key: 'committees_next', label: `Committees and chairs of ${year()}`, title: n >= 100 ? '' : `The committees and chairs of ${year()} are not in yet`, level: today() >= `${year()}-01-01` ? 'block' : 'warn', ok: n >= 100, say: n >= 100 ? `${n} members` : n ? `${n} members so far` : 'None yet' }); }
  return rows.map(r => { const wait = r.ok !== true && !!r.expected && today() < String(r.expected).slice(0, 10); return { key: r.key, name: r.title || nameOf(r, r.ok === true), ok: r.ok === true, hand: r.level === 'manual', wait, urgent: r.level === 'block' && r.ok === false && !wait, fix: TODO[r.key] || tidy(r.fix), say: wait ? `Not due before ${day(r.expected)}` : r.say, rank: r.level === 'block' ? 0 : r.level === 'warn' ? 1 : 2 }; }).sort((a, b) => a.rank - b.rank);
};
const open = () => (checks() || []).filter(r => !r.ok && !r.wait), urgent = all => (checks(all) || []).filter(r => r.urgent), oneCheck = key => (checks() || []).find(r => r.key === key);
const pressOf = r => r.hand || !LEAF[r.key] && !LINE[r.key] ? ['leaf', 'setup-check', r.key] : LEAF[r.key] ? ['leaf', LEAF[r.key]] : SHOW[r.key] ? ['to', placeOf(r.key)] : ['ln-open', LINE[r.key]];
const checklist = () => {
  const l = checks(), again = acts(small('Check again', 'session-check')); if (l === null) return sub('Checking what is ready.'); if (!l) return `${sub('What is ready could not be read just now.')}${again}`;
  const o = open(), u = urgent().length, good = l.filter(r => r.ok).length, later = l.filter(r => r.wait).length;
  return `${sub(!o.length ? 'Everything is ready.' : `${o.length === 1 ? 'One thing is' : `${o.length} things are`} not ready yet${u ? `, ${u} of them urgent` : ''}.`)}${S2.rows([...o.map(r => [r.name, r.say || (r.hand ? 'Not marked as done' : ''), pressOf(r), { need: r.urgent ? 'Urgent' : '' }]), ...(good || later ? [[good ? 'Already in order' : 'Not due yet', good ? `${few(good, 'thing')}${later ? `. ${later} more ${later === 1 ? 'is' : 'are'} not due yet` : ''}` : few(later, 'thing'), ['leaf', 'setup-checks']]] : [])])}${again}`;
};
APP.verbs['session-check'] = () => { marked = false; forgetAll('setup:'); APP.redraw(); APP.say('Checking again'); };
/** what was just saved may have put a check right, and taking it back may undo that: the database is asked again */
const recheck = e => { forgetAll('setup:ready'); const back = e.back; if (back) e.back = async () => { await back(); forgetAll('setup:ready'); }; return e; };
U.panel('setup-checks', () => { const l = checks() || [], some = f => S2.rows(l.filter(f).map(r => [r.name, r.say, ['leaf', 'setup-check', r.key]])); const good = l.some(r => r.ok); return { title: good ? 'Already in order' : 'Not due yet', html: `${good ? some(r => r.ok) : ''}${l.some(r => r.wait) ? `${good ? head('Not due yet') : ''}${some(r => r.wait)}` : ''}` }; });
U.panel('setup-check', key => {
  const r = oneCheck(key); if (!r) return null; const go = LEAF[key] ? small('Open it', 'leaf', LEAF[key]) : LINE[key] ? small('Open it', 'to', placeOf(key)) : '';
  return { title: r.name, sub: r.ok ? 'In order' : r.wait ? r.say : r.urgent ? 'Urgent' : 'Not ready yet', html: `${r.say && !r.wait ? `<p>${esc(r.say)}</p>` : ''}${!r.ok && r.fix ? note(r.fix) : ''}${acts(go, AT[key] && !r.ok ? `<a class="btn small second" href="${esc(AT[key][1])}" target="_blank" rel="noopener">${esc(AT[key][0])}</a>` : '')}`, foot: r.hand ? `<button type="button" class="btn ${r.ok ? 'second' : 'main'}" ${does('session-mark', key, r.ok ? '' : '1')}>${r.ok ? 'Mark as not done' : `Mark as done${icon('next', 28)}`}</button>` : '' };
});
APP.saves('session-mark'); APP.verbs['session-mark'] = async (key, on) => {
  const r = oneCheck(key); if (!r) return;
  const e = await K.stay(() => D.setApp('readiness', old => ({ ...(old || {}), [key]: { done: !!on, note: old?.[key]?.note || '', by: S.me?.initials || null, at: new Date().toISOString() } }), `${r.name}: marked as ${on ? 'done' : 'not done'}`)); if (e) { marked = true; APP.back(); APP.redraw(); }
};
// What stops the session, or the bills from coming in, does not wait until somebody opens Setup: it is a job in an admin's Next Up. Once the session has begun, only what has stopped counts.
const begun = () => { const c = calOf(+SESSION_YEAR); return !SESSION_OVER && (!c?.opening_day || dayT(c.opening_day, 0) <= M.now()); }, STOPPED = { outbox: 'Messages have stopped going out' };      // that the tracker does not read the Capitol any more is said by Big Picture (picture.js), once
APP.extra.push(() => { if (!M.admin()) return []; const on = begun(), l = urgent(false).filter(r => !on || STOPPED[r.key]); if (!l.length) return [];
  return [{ id: 'setup-ready', title: on ? STOPPED[l[0].key] : `Get ready for the ${year()} session`, say: on ? l[0].fix : `${few(l.length, 'urgent thing is', 'urgent things are')} not ready yet: ${first(l.map(r => `“${r.name}”`), 2)}`, label: 'Open the list', press: ['to', '#setup/session'] }]; });

// ---------- the session's days ----------
const COLS = 'session_year,opening_day,sine_die,off_days', short = d => d ? String(d).slice(0, 10) : null;
const pick = c => c ? { session_year: +c.session_year, opening_day: short(c.opening_day), sine_die: short(c.sine_die), off_days: (c.off_days || []).map(short) } : undefined;
const calOf = y => DEMO && store.two?.[`cal:${y}`] || pick((S.sessionCal || []).find(c => +c.session_year === y));
const real = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;
const daysSay = () => { const c = calOf(year()); return c?.opening_day ? `Opens ${day(c.opening_day)}${c.sine_die ? `, ends ${day(c.sine_die)}` : ''}, ${few(c.off_days.length, 'day')} off` : 'Not written down yet'; };
async function saveDays(y, v) {
  const off = [...new Set(String(v.off || '').split(/[\s,;]+/).filter(Boolean))].sort(), bad = off.filter(d => !real(d)); if (bad.length) stop(`Not a date: ${first(bad, 3)}. Write a day like ${y}-02-15.`); if (v.end && v.end < v.open) stop('The last day is before the opening day.');
  const had = !!calOf(y)?.opening_day, e = await D.save({ on: `cal:${y}`, say: `The dates of the ${y} session are saved`, first: calOf(y), change: () => ({ session_year: y, opening_day: v.open, sine_die: v.end || null, off_days: off }),
    read: async () => pick(fine(await S.supa.from('session_calendar').select(COLS).eq('session_year', y).maybeSingle()) || undefined), write: async c => { fine(await S.supa.from('session_calendar').upsert({ ...c, updated_at: new Date().toISOString() })); },
    here: c => { S.sessionCal = [...(S.sessionCal || []).filter(x => +x.session_year !== y), ...(c ? [c] : [])]; } });
  if (!e) stop(same); if (!had) e.back = null; return recheck(e);      // the first time there is nothing to go back to
}
U.panel('setup-days', () => { const y = year(), c = calOf(y) || {}; return { title: `The dates of the ${y} session`, sub: 'From the calendar of the Public Access Room. They say which day of the session it is.', html: U.form(`setup-days-${y}`, { send: 'Save the dates', then: () => APP.close(), save: v => saveDays(y, v),
  ask: [{ key: 'open', label: 'Opening day', kind: 'date', value: c.opening_day || '', must: true }, { key: 'end', label: 'Last day', kind: 'date', value: c.sine_die || '' }, { key: 'off', label: 'Weekdays without a meeting', kind: 'long', value: (c.off_days || []).join('\n'), note: `Recess days and holidays, one on each line, like ${y}-02-15. Weekends are left out by themselves.` }] }) }; });

// ---------- how often bills come in, and loading a whole session ----------
const until = () => D.app('sync')?.burst_until || '', often = d => d && real(d) && d >= today() ? `8 times a day until ${day(d)}` : '4 times a day';
U.panel('setup-often', () => ({ title: 'How often bills come in', sub: `Now ${often(until())}.`, html: U.form('setup-often', { send: v => `Save: ${often(v.until)}`, then: () => APP.close(),
  ask: [{ key: 'until', label: '8 times a day until', kind: 'date', value: until(), note: 'For the opening weeks, when many bills come in: as a rule until the middle of February. Left empty, it is 4 times a day.' }],
  save: async v => recheck(await D.setApp('sync', old => ({ ...(old || {}), burst_until: v.until || null }), `Bills come in ${often(v.until)}`) || stop(same)) }) }));
U.panel('setup-load', () => ({ title: 'Load the session’s bills', sub: 'Once a session, when Open States has them.', html: `<p><a href="https://open.pluralpolicy.com/data/session-csv" target="_blank" rel="noopener">Find the link at Open States</a></p>${U.form('setup-load', { send: v => `Load the bills of ${v.year || year()}`, then: () => APP.close(),
  note: 'It takes 10 to 30 minutes and adds every bill with its history. Loading twice does no harm, but uses part of our free monthly GitHub minutes.', ask: [{ key: 'year', label: 'Which session', kind: 'text', value: String(year()), must: true }, { key: 'url', label: 'The link', kind: 'link', must: true, note: 'It begins with https://data.openstates.org and ends in .zip' }],
  save: async v => { const url = v.url.trim(), session = v.year.trim(); if (!/^20\d\d$/.test(session)) stop('Write the session as a year, like 2027.'); if (!/^https:\/\/data\.openstates\.org\/.+\.zip$/.test(url)) stop('That is not a link from Open States. It begins with https://data.openstates.org and ends in .zip.');
    if (DEMO) stop('The practice copy cannot load bills. Nothing was started.'); await saying(DB.dispatch('bulk-import', { url, session })); return { on: 'load', say: `The bills of ${session} are being loaded. The list in Setup says when they are in`, back: null }; } })}` }));

// ---------- our list, from the team's spreadsheet ----------
// A step without a way back: import_tracker is asked first what would change (p_apply false) and changes nothing; the second press sends the same rows with p_apply true.
let file = null;      // { name, rows, r, bad }: what was chosen, only as long as this page is open
/** the practice copy cannot ask the database, so it counts for itself what the same file would do */
const guess = rows => {
  const mine = S.bills.filter(b => b.tracked !== false && (!b.session_year || +b.session_year === +SESSION_YEAR)), by = new Map(mine.map(b => [b.bill_number, b])), all = new Set([...by.keys(), ...(S.snapshot?.index || []).map(b => b.bill_number)]), l = [...new Map(rows.map(r => [r.num, r])).values()], known = l.filter(r => all.has(r.num)), camp = r => (S.campaigns || []).find(c => c.name === (r.coalition || 'General HIPHI')), leads = r => by.has(r.num) ? S.assignments[by.get(r.num).id] || [] : [];
  return { in_file: l.length, in_db: known.length, newly_tracked: known.filter(r => !by.has(r.num)).length, owner_changes: known.filter(r => { const o = camp(r)?.owner_id, now = leads(r); return o && !(now.length === 1 && now[0] === o); }).length, missing: l.filter(r => !all.has(r.num)).map(r => r.num), unknown_coalitions: [...new Set(l.filter(r => !camp(r)).map(r => r.coalition || 'General HIPHI'))], untrack: mine.filter(b => !l.some(r => r.num === b.bill_number)).map(b => b.bill_number).sort() };
};
const preview = rows => DEMO ? guess(rows) : saying(DB.importTracker(rows, false)), told = r => [r.in_db, r.newly_tracked, r.untrack.length, r.owner_changes].join();
async function choose(f) {
  if (!f) return; const x = file = { name: f.name, rows: null }; APP.redraw();
  try { x.rows = parseTrackerCsv(await f.text()); if (!x.rows.length) x.bad = 'No bills were found in this file. Its first row needs the words Bill Number, Coalition and Coalition Position.'; else x.r = await preview(x.rows); }
  catch (e) { console.warn('the list:', e?.message || e); x.bad = 'The file could not be checked just now. Nothing was changed. Choose it again.'; } if (file === x) APP.redraw();
}
async function replace() {
  if (DEMO) stop('The practice copy shows what would change. It cannot replace the list.'); const x = file, now = await preview(x.rows);
  if (told(now) !== told(x.r)) { x.r = now; stop('Our list has changed since the file was checked. Nothing was replaced. The new numbers are on the page now.'); }
  const r = await saying(DB.importTracker(x.rows, true)); file = null; forgetAll('setup:'); setTimeout(() => APP.again?.(), 0); return { on: 'list', say: `Our list is replaced: ${few(r.newly_tracked, 'bill')} new on it, ${r.untrack.length || 'none'} off it`, back: null };
}
const changes = () => {
  const { r, bad, name } = file; if (bad) return `<p><b>${esc(name)}</b></p>${note(bad)}`; if (!r) return note('Checking the file.');
  const gone = r.untrack.length, facts = S2.facts([['Leave our list', gone ? `${count(gone, 'bill')}: ${first(r.untrack)}` : 'None'], ['New on our list', count(r.newly_tracked, 'bill')], ['Get another lead', r.owner_changes ? `${count(r.owner_changes, 'bill')}: the owner of the coalition leads alone, and nobody else any more` : 'None'], ['Set as the file says', `Position, priority and coalition of ${few(r.in_db, 'bill')}. Their other coalitions go.`], ...(r.missing.length ? [['Not known here', first(r.missing)]] : [])]);
  if (r.unknown_coalitions.length) return `${facts}${note(`The tracker does not know ${r.unknown_coalitions.length === 1 ? 'the coalition' : 'the coalitions'} ${M.list(r.unknown_coalitions)}. Add ${r.unknown_coalitions.length === 1 ? 'it' : 'them'} under Issues and coalitions, or change the file. Until then nothing can be replaced.`)}`;
  return `${sub(`With ${name}, ${few(gone, 'bill')} would leave our list.`)}${facts}${r.in_db ? `<div class="s2-go">${U.form('setup-list', { ask: [], note: 'There is no Undo. The bills of the file are also marked for the public page, as this import has always done.', send: `Replace our list: ${gone} off, ${r.newly_tracked} on`, save: replace, then: () => APP.close() })}</div>` : note('None of its bills are known here, so nothing can be replaced.')}`;
};
U.panel('setup-list', () => ({ title: 'Replace our list of bills', sub: 'With the bills of the team’s spreadsheet. First you see what would change.', html: `<div class="u-form"><div class="u-field"><label class="u-label" for="session-file">The file “All Tracked Bills”, saved as CSV</label><input type="file" id="session-file" accept=".csv,text/csv"></div></div>${file ? changes() : ''}`,
  after: el => { const i = el.querySelector('#session-file'); if (i) i.onchange = () => choose(i.files[0]); } }));

// ---------- the committee map: which committee of the other chamber takes a bill on ----------
// The table is emptied and filled again in a second request, as v6 does it. When the second one fails, the old map is sent again, so that nobody is left with an empty one.
const canon = l => (l || []).map(p => ({ house_code: p.house_code, senate_code: p.senate_code })).sort((a, b) => `${a.house_code} ${a.senate_code}`.localeCompare(`${b.house_code} ${b.senate_code}`)), sayPair = p => `${p.house_code} = ${p.senate_code}`, has = (l, p) => l.some(x => sayPair(x) === sayPair(p));
const map = () => { if (DEMO && store.two?.map) S.counterparts = store.two.map; return canon(S.counterparts); }, table = () => S.supa.from('committee_counterparts'), fill = async l => { if (l.length) fine(await table().insert(canon(l))); }, empty = async () => { fine(await table().delete().neq('house_code', '')); }, readMap = async () => canon(fine(await table().select('house_code,senate_code')));
const KEPT = 'session-map', kept = () => { try { return DEMO ? null : JSON.parse(K.drafts[KEPT] || 'null'); } catch { return null; } };      // the old map, if it could not even be put back: it stays on this device until it is
// It is kept before the table is emptied, not after: an emptying can be carried out and only its answer be lost, and then nobody would have the old map any more. What stands is read before anything is
// claimed or sent again. back: an Undo puts the map from before in the place of the changed one, and says so in its own words when it fails.
async function putMap(pairs, old, back) {
  if (old.length) K.drafts[KEPT] = JSON.stringify(old);
  try { await empty(); await fill(pairs); } catch (e) {
    console.warn('the committee map:', e?.message || e); try { if (!D.alike(await readMap(), canon(old))) { await empty(); await fill(old); } } catch (e2) { console.warn('the old committee map:', e2?.message || e2); stop('The tracker stopped answering half way. The committee map may be empty now: open it, and press “Put the old map back” if it is.'); }
    delete K.drafts[KEPT]; stop(back ? 'That could not be taken back. The map is still the changed one.' : 'The new map could not be saved. The old one is back, nothing has changed.');
  }
  delete K.drafts[KEPT];
}
const saveMap = async (pairs, seen, say) => { let had = seen, back = false; const e = await D.save({ on: 'map', say, first: seen, read: async () => had = await readMap(), write: v => putMap(v || [], had, back), here: v => { S.counterparts = v || []; }, change: old => { if (!D.alike(old, seen)) { S.counterparts = old; stop('Somebody has changed the committee map since. Nothing was saved. The page shows it as it is now.'); } return canon(pairs); } });
  if (e?.back) { const undo = e.back; e.back = async () => { back = true; await undo(); }; } return e; };
let drawn = null;      // { text, pairs, seen }: what was typed, on its way to the second question
function readPairs(text) {
  const codes = new Set([...Object.keys(S.committees || {}), ...map().flatMap(p => [p.house_code, p.senate_code])]), pairs = [], bad = [];      // a committee that is on the map already may stay, also when the list of committees no longer has it
  String(text || '').split('\n').map(t => t.trim()).filter(Boolean).forEach(t => { const m = /^([A-Z]{2,4})\s*[=→>-]+\s*([A-Z]{2,4})$/i.exec(t), p = m && { house_code: m[1].toUpperCase(), senate_code: m[2].toUpperCase() }; if (!p || !codes.has(p.house_code) || !codes.has(p.senate_code)) bad.push(t); else if (!has(pairs, p)) pairs.push(p); });
  if (bad.length) stop(`Not understood: ${first(bad, 3)}. Write two committees like HLT = HHS, the House first.`); return canon(pairs);
}
U.panel('setup-map', () => {
  const now = map(), old = kept(), codes = c => Object.values(S.committees || {}).filter(x => x.chamber === c).map(x => x.code).sort().join(', ');
  return { title: 'Which House and Senate committees match', sub: 'From this map the tracker guesses who takes a bill on, until the Capitol says so.', html: `${old ? acts(`<p>The last change stopped half way. The map from before, ${few(old.length, 'pair')}, is kept here.</p>`, small('Put the old map back', 'session-mapback')) : ''}${U.form('setup-map', { send: 'See what changes', then: () => APP.leaf('setup-map-yes'),
    ask: [{ key: 'map', label: 'One pair on each line, the House first', kind: 'long', value: drawn?.text ?? now.map(sayPair).join('\n'), note: `House: ${codes('H')}. Senate: ${codes('S')}.` }], save: v => { const pairs = readPairs(v.map); if (D.alike(pairs, now)) stop('The map is as it was. Change a line first.'); drawn = { text: v.map, pairs, seen: now }; return { quiet: true, on: 'map-look' }; } })}` };
});
S2.step('setup-map-yes', () => { if (!drawn) return null; const { pairs, seen } = drawn, more = pairs.filter(p => !has(seen, p)), less = seen.filter(p => !has(pairs, p));
  return { title: 'What changes on the map', says: `${count(more.length, 'pair')} new, ${less.length || 'none'} gone. ${count(pairs.length - more.length, 'pair stays', 'pairs stay')} as ${pairs.length - more.length === 1 ? 'it is' : 'they are'}.`, moves: [...more.map(p => [sayPair(p), 'New']), ...less.map(p => [sayPair(p), 'Gone'])], note: 'The whole map is replaced at once. If that fails, the old one is put back.', send: `Replace the map: ${more.length} new, ${less.length} gone`, save: () => saveMap(pairs, seen, `The committee map is saved, ${few(pairs.length, 'pair')}`), then: () => { drawn = null; APP.close(); } }; });
APP.saves('session-mapback'); APP.verbs['session-mapback'] = async () => { const old = kept(); if (!old) return; const e = await APP.change(async () => {
  const now = await readMap(); if (now.length) { S.counterparts = now; delete K.drafts[KEPT]; stop('The map is filled again already. Nothing was changed.'); } await fill(old); S.counterparts = old; delete K.drafts[KEPT]; return { on: 'map', say: `The old map is back, ${few(old.length, 'pair')}`, back: null }; }, { stay: true }); if (e || !kept()) APP.redraw(); };

// ---------- the issues for the new session ----------
// Each owner's part is theirs (Big Picture between two sessions: prep.js, the panel 'prep'). Here an admin sees who still has work, says yes, or asks for changes.
const issues = () => (S.issues || []).filter(i => !i.archived_at && i.published_at), one = id => (S.issues || []).find(i => i.id === id), ownerOf = i => i.owner_id ? M.nameOfId(i.owner_id) : '', state = i => i.prep_state || 'todo', byName = (a, b) => a.name.localeCompare(b.name), openIssue = i => ['page', 'issue', i.slug || M.slug(i.name)];
const billsOf = i => { const on = new Set((S.billIssues || []).filter(x => x.issue_id === i.id).map(x => x.bill_id)); return S.bills.filter(b => on.has(b.id) && (!b.session_year || +b.session_year === year())); };
const lacks = i => [['a look at its words', i.wording_checked_at], ['a goal', (i.goal || '').trim()], ['three talking points', (i.talking_points || []).length >= 3], ['keep it, join it or put it away', i.proposal]].filter(p => !p[1]).map(p => p[0]);
const stands = i => ({ approved: 'Approved', ready: 'Waits for your yes', sent_back: 'Changes were asked for' })[state(i)] || (l => l.length === 4 ? 'Not begun' : l.length ? `Missing: ${M.list(l)}` : 'All there, not marked as ready')(lacks(i)), rowsOf = l => S2.rows(l.map(i => [i.name, `${ownerOf(i) || 'No owner'}. ${stands(i)}`, ['leaf', 'setup-prep', i.id]]));
const waits = () => issues().filter(i => state(i) === 'ready').sort(byName), approved = () => issues().filter(i => state(i) === 'approved').sort(byName), untold = () => [...new Set(issues().filter(i => i.owner_id && !i.owner_told_at && i.owner_id !== S.me?.id).map(i => i.owner_id))];
const issuesSay = () => { const n = issues().length, w = waits().length; return !n ? 'No issues yet' : `${approved().length} of ${n} approved${w ? `, ${w} ${w === 1 ? 'waits' : 'wait'} for your yes` : ''}`; };
/** an issue we want to lead with, and no bill for it: said only once bills of that session are in, before that none has one */
const topAlone = () => { const y = D.prepYear(), of = new Set(S.bills.filter(b => +b.session_year === y).map(b => b.id)), has1 = new Set((S.billIssues || []).filter(x => of.has(x.bill_id)).map(x => x.issue_id)); return of.size ? issues().filter(i => (i.recommended || i.top_pick === 'yes') && !has1.has(i.id)).sort(byName) : []; };
U.panel('setup-issues', () => {
  const l = issues(), w = waits(), top = topAlone(), yes = approved().length, t = untold(), due = S.issuePrep?.due, part = (h, html) => `${head(h)}${html}`;
  const who = [...new Set(l.map(i => i.owner_id || ''))].map(id => { const all = l.filter(i => (i.owner_id || '') === id); return { id, all: all.length, done: all.filter(i => /^(ready|approved)$/.test(state(i))).length }; }).filter(x => x.done < x.all).sort((a, b) => !b.id - !a.id || a.done / a.all - b.done / b.all || b.all - a.all);
  return { title: `Issues for ${D.prepYear()}`, sub: `${issuesSay()}.${due ? ` ${dayT(due) < M.now() ? 'They were due' : 'Due'} ${day(due)}.` : ''}`, html: `${w.length ? part('Wait for your yes', rowsOf(w)) : ''}${top.length ? part('Top issues with no bill yet', S2.rows(top.map(i => [i.name, ownerOf(i) || 'No owner', openIssue(i)]))) : ''}${who.length || yes ? part('Everybody’s issues', S2.rows([...who.map(x => [x.id ? M.nameOfId(x.id) : 'Nobody owns them', x.id ? `${x.done} of ${x.all} ready` : count(x.all, 'issue'), ['leaf', 'setup-owner', x.id]]), ...(yes ? [['Approved', count(yes, 'issue'), ['leaf', 'setup-owner', 'approved']]] : [])])) : ''}${t.length ? acts(small(`Tell ${t.length === 1 ? M.nameOfId(t[0]) : `the ${t.length} owners`}`, 'leaf', 'setup-tell')) : ''}` };
});
U.panel('setup-owner', id => { const ORDER = { sent_back: 0, todo: 1, ready: 2, approved: 3 }, l = id === 'approved' ? approved() : id === 'ready' ? waits() : issues().filter(i => (i.owner_id || '') === (id || '')).sort((a, b) => ORDER[state(a)] - ORDER[state(b)] || byName(a, b)); return { title: id === 'approved' ? 'Approved' : id === 'ready' ? 'Issues that wait for your yes' : id ? `${M.nameOfId(id)}’s issues` : 'Issues nobody owns', sub: count(l.length, 'issue'), html: rowsOf(l) }; });
const into = i => i.proposal === 'merge' ? one(i.proposal_into) : null, PLAN = { keep: 'It stays as it is', merge: 'It is joined with', retire: 'It is put away' };
/** what a yes does, in full: joining it or putting it away happens at once and has no way back (review_issue, 091) */
const yesSays = i => { const n = billsOf(i).length, to = into(i)?.name || 'the other issue', told = i.owner_id && i.owner_id !== S.me?.id ? ` ${ownerOf(i)} is told in Slack.` : ''; return i.proposal === 'merge' ? [`${i.name} is joined with ${to}, which stays. ${n ? `${count(n, 'bill')} of ${year()} and everybody` : 'Everybody'} who follows it move there; its goal and talking points stay behind. There is no Undo.${told}`, `Approve, and join it with ${to}`] : i.proposal === 'retire' ? [`${i.name} is put away${n ? `, with ${few(n, 'bill')} of ${year()} on it` : ''}. There is no Undo here; it can be brought back under Issues and coalitions.${told}`, 'Approve, and put it away'] : [`It stays as it is, with the words above.${told}`, 'Approve']; };
/** the owner may have changed the proposal since this was drawn, and a yes carries it out: so it is read again first */
async function review(id, action, words, say) {
  const i = one(id) || stop('That issue is not here any more.'), KEYS = ['prep_state', 'proposal', 'proposal_into', 'archived_at'];
  if (!DEMO) { const now = fine(await S.supa.from('issues').select(KEYS.join()).eq('id', id).maybeSingle()) || stop('That issue is not here any more.'); if (KEYS.some(k => (now[k] ?? null) !== (i[k] ?? null))) { Object.assign(i, now); stop(`${i.name} was changed a moment ago. Nothing was done. Look at it again first.`); } }
  const last = /^(merge|retire)$/.test(i.proposal || ''); await saying(DB.reviewIssue(id, action, words || null)); return recheck({ issue: i.name, on: `prep:${id}`, say, back: action === 'approve' && !last ? async () => { await DB.reviewIssue(id, 'undo'); } : null });
}
U.panel('setup-prep', id => {
  const i = one(id); if (!i) return null; const k = state(i), [will, press] = yesSays(i), pts = (i.talking_points || []).map(p => /[.!?]$/.test(p) ? p : `${p}.`);
  return { title: i.name, sub: `${ownerOf(i) ? `${ownerOf(i)} owns it` : 'Nobody owns it'}. ${stands(i)}.`, html: `${k === 'sent_back' && i.prep_note ? note(`Asked for: ${i.prep_note}`) : ''}${S2.facts([['What it is', i.description || 'Not written yet'], [`Our goal for ${D.prepYear()}`, i.goal || 'Not written yet'], ['Talking points', pts.join(' ') || 'None yet'], [`In ${D.prepYear()}`, i.proposal ? `${PLAN[i.proposal]}${i.proposal === 'merge' ? ` ${into(i)?.name || 'another issue'}` : ''}` : 'Not said yet'], ['Bills', count(billsOf(i).length, 'bill')]])}${k === 'ready' ? `<div class="s2-go">${U.form(`setup-yes:${id}`, { ask: [], note: will, send: press, save: () => review(id, 'approve', null, `${i.name} is approved`), then: () => APP.back() })}</div>` : ''}${acts(k === 'ready' ? small('Ask for changes', 'leaf', 'setup-back', id) : '', k !== 'approved' && APP.places.prep ? small(k === 'ready' ? 'Change it yourself' : 'Fill in what is missing', 'leaf', 'prep', id) : '', small('Open the issue', ...openIssue(i)))}` };
});
U.panel('setup-back', id => { const i = one(id); if (!i) return null; const who = ownerOf(i) || 'the owner'; return { title: `Ask ${who} for changes`, sub: i.name, html: U.form(`setup-back:${id}`, { send: `Send it to ${who}`, ask: [{ key: 'note', label: 'What should change?', kind: 'long', must: true, note: `${cap(who)} gets it in Slack and sees it on the issue. It cannot be taken back.` }], save: v => review(id, 'send_back', v.note.trim(), `${cap(who)} is asked to change ${i.name}`), then: () => { APP.back(); APP.back(); } }) }; });
S2.step('setup-tell', () => { const t = untold(); return !t.length ? null : { title: 'Tell the owners', says: 'Each gets one message in Slack, with the names of their issues and what is needed.', moves: t.map(id => [M.nameOfId(id), few(issues().filter(i => i.owner_id === id).length, 'issue')]), note: 'It cannot be taken back.', send: `Send ${few(t.length, 'message')}`,
  save: async () => { const n = +await saying(DB.tellIssueOwners()) || 0, at = new Date().toISOString(); issues().filter(i => t.includes(i.owner_id)).forEach(i => { i.owner_told_at ||= at; }); return { on: 'tell', say: `${count(n, 'owner is', 'owners are')} told in Slack`, back: null }; } }; });

// ---------- the line ----------
const ours = () => S.bills.filter(b => +b.session_year === year()).length;
export const line = { key: 'session', name: 'Session', mark: () => urgent().length > 0, say: () => { const n = open().length, u = urgent().length; return checks() ? n ? `${few(n, 'thing is', 'things are')} not ready yet${u ? `, ${u} urgent` : ''}` : 'Everything is ready' : `${year()}. ${daysSay()}`; },
  draw: () => `${checklist()}${head(`The ${year()} session`)}${S2.rows([['Session dates', daysSay(), ['leaf', 'setup-days']], ['How often bills come in', often(until()), ['leaf', 'setup-often']], ['Bills loaded', ours() ? `${few(ours(), 'bill')} of ${year()}` : `None of ${year()} yet`, ['leaf', 'setup-load']], ['Replace our list of bills', 'From the team’s spreadsheet', ['leaf', 'setup-list']], ['Which House and Senate committees match', count(map().length, 'pair'), ['leaf', 'setup-map']], [`Issues for ${D.prepYear()}`, issuesSay(), ['leaf', 'setup-issues']]])}` };
