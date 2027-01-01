// Next Up 2, Setup: the team's accounts (R-451). The list first; a name opens what that person may do, their sign-in, whether Slack reaches them, their name and email, and leaving (setup_leave.js).
// The saves are v6's (staff6/people.js): team_save takes the whole person, so the row is read again just before and only what was pressed is changed on it.
import * as M from './m.js';
import * as U from './ui.js';
import * as S2 from './setup_parts.js';
import { S, DB, DEMO, STAFF_URL } from '../staff6/data.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { ask, forgetAll } from './fetched.js';
import { has, words as holds, back as takenBack } from './setup_leave.js';
const { esc } = K, { few, cap, stop } = S2;

export const person = id => (S.advocates || []).find(a => a.id === id) || null, name = a => M.nameOfId(a.id), on = a => a.is_active !== false, me = a => a.id === S.me?.id;
const byName = (a, b) => a.full_name.localeCompare(b.full_name), all = () => (S.advocates || []).slice().sort(byName);

// ---------- who has signed in, and whom Slack reaches: read when the page is opened, and again after a change ----------
const last = {}, read = (key, fn) => { const v = ask(`setup:${key}`, fn); if (v) last[key] = Object.fromEntries(v.map(x => [x.advocate_id, x])); return last[key] || v; };      // null: on its way, undefined: could not be read
const logins = () => read('logins', () => DB.teamLogins()), reach = () => read('reach', () => DB.teamReach()), again = () => forgetAll('setup:');
const inYet = a => !!logins()?.[a.id]?.last_sign_in_at, day = t => M.date(M.toT(t)), noSlack = a => { const x = reach()?.[a.id]; return !!x && !/^(slack|email|off)$/.test(x.reach); };
const signed = a => { const l = logins(); if (l === null) return 'Looking up the sign-in'; if (!l) return 'The sign-in could not be looked up'; const x = l[a.id]; return x?.last_sign_in_at ? `Signed in ${day(x.last_sign_in_at)}` : x?.link_made_at ? 'Has a link, not signed in yet' : 'Not signed in yet'; };
const slackSays = a => { const x = reach()?.[a.id]; if (!x) return reach() === null ? 'Looking it up' : 'This could not be looked up just now'; const n = x.not_reached ? `. ${cap(few(x.not_reached, 'message'))} did not reach them in the last 30 days` : '';
  return x.reach === 'slack' ? `Slack reaches them${n}` : x.reach === 'email' ? `They get the tracker’s messages by email${n}` : `${x.reach === 'unknown' ? 'Nobody has looked them up in Slack yet' : found.has(a.id) ? 'Slack did not find them: their Slack profile needs the same email address as here' : cap(x.why || 'Slack does not reach them')}. What is meant for them goes to the next person it can reach${n}`; };
const slackShort = a => ({ unknown: 'Not looked up yet', none: 'Slack did not find them' })[reach()?.[a.id]?.reach] || 'Slack does not reach them';
const found = new Set();      // whom the last look in Slack did not find
const may = a => [a.is_admin && 'Admin', a.can_approve && 'approves testimony', a.is_reviewer && 'gives the second approval'].filter(Boolean), maySays = a => cap(may(a).join(', '));

// ---------- the saves ----------
const KEYS = ['full_name', 'initials', 'email', 'is_admin', 'is_reviewer', 'can_approve', 'is_active'], alike = (a, b, l) => l.every(k => (a[k] ?? '') === (b[k] ?? ''));
const fresh = async id => { if (DEMO) return person(id); const { data, error } = await S.supa.from('advocates').select('*').eq('id', id).maybeSingle(); if (error) throw error; if (!data) stop('That person is not on the team list any more.'); Object.assign(person(id) || {}, data); return data; };
/** put(id, { is_admin: true }): the whole person as the tracker has them now, with this changed on it. An answer that is lost half way is looked up: what is said is what stands */
export async function put(id, patch) {
  const a = await fresh(id), want = { ...Object.fromEntries(KEYS.map(k => [k, a[k]])), ...patch };
  try { await S2.saying(DB.teamSave(id, { ...want, initials: want.initials || '', email: want.email || '', is_active: want.is_active !== false })); }
  catch (e) { const now = e.plain ? null : await fresh(id).catch(() => null); if (!now || !alike(now, want, Object.keys(patch))) throw e; }
}
const change = async (id, patch, say) => {
  const a = await fresh(id), l = Object.keys(patch), was = Object.fromEntries(l.map(k => [k, a[k] ?? (/^(full_name|email|initials)$/.test(k) ? '' : k === 'is_active')])); if (alike(was, patch, l)) return null; await put(id, patch); again();
  return { on: `team:${id}:${l.join()}`, say, back: async () => { const now = await fresh(id); if (!alike(now, patch, l)) stop('Somebody has changed this since. Nothing was taken back.'); await put(id, was); again(); } };
};
const ROLE = { is_admin: ['is an admin now', 'is no admin any more'], can_approve: ['approves testimony now', 'no longer approves testimony'], is_reviewer: ['gives the second approval now', 'no longer gives the second approval'] };
const TAKEN = (ini, self) => (S.advocates || []).find(x => x.id !== self && String(x.initials || '').toUpperCase() === ini);
/** A new person is one save. Nobody approves until it is switched on for them, so that is not sent: it is a second step in the database, and when only that one failed the page said that nothing had been saved.
 *  An answer that is lost on the way, and a second press after it, are looked up by the address: who is on the list with this name is on the team */
async function add(p) {
  try { return await S2.saying(DB.teamSave(null, { ...p, is_admin: false, is_reviewer: false, is_active: true })); }
  catch (e) { if (DEMO) throw e; const { data: a } = await S.supa.from('advocates').select('*').eq('email', p.email).maybeSingle().then(r => r, () => ({})); if (!a || a.full_name !== p.full_name || a.initials !== p.initials) throw e; if (!person(a.id)) S.advocates = [...(S.advocates || []), a]; return a.id; }
}
/** initials nobody else has: "JM" is taken, so Julie Mejia is offered JMM */
export function initials(full, self) {
  const w = full.trim().toUpperCase().replace(/[^A-Z\s]/g, '').split(/\s+/).filter(Boolean), f = w[0] || '', l = w[w.length - 1] || '', base = w.length > 1 ? f[0] + l[0] : f.slice(0, 2); if (!base || !TAKEN(base, self)) return base;
  return [base + l[0], f[0] + l.slice(0, 2), f.slice(0, 2) + l[0], ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(x => x.length === 1 ? base.slice(0, 2) + x : x).find(x => /^[A-Z]{2,3}$/.test(x) && !TAKEN(x, self)) || base;
}
function checked(v, self) {
  const full_name = v.name.trim().replace(/\s+/g, ' '), email = v.email.trim().toLowerCase(), ini = v.initials.trim().toUpperCase(), t = TAKEN(ini, self), free = t && initials(full_name, self);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) stop('That email address is not whole. It looks like name@hiphi.org.'); if (!/^[A-Z]{1,3}$/.test(ini)) stop('Initials are one to three letters, like KV.');
  if (t) stop(`${ini} is ${name(t)}’s.${free && !TAKEN(free, self) ? ` ${free} is free.` : ''}`); const same = (S.advocates || []).find(x => x.id !== self && String(x.email || '').toLowerCase() === email); if (same) stop(`${email} is ${name(same)}’s address.`);
  return { full_name, email, initials: ini };
}

// ---------- the list ----------
// The choices always have their line, also before the sign-ins are looked up: names that move down under a finger open somebody else.
const kinds = () => { const l = all(), act = l.filter(on), not = logins() ? act.filter(a => !inYet(a)).length : 0, miss = act.filter(noSlack).length, off = l.length - act.length, at = APP.at.q?.show;
  return [['all', 'Everybody', act.length], ['signin', 'Not signed in', not], ['slack', 'Not reached by Slack', miss], ['off', 'Turned off', off]].filter(x => x[0] === 'all' || x[2] || x[0] === at); };
const linkFor = a => a.email && !me(a) ? S2.button('Sign-in link', ['setup-who', a.id, 'link'], { label: `Make a sign-in link for ${name(a)}` }) : '';
// Everybody is called here as everywhere in the app; the whole name stands on their own page.
const row = (a, k) => [`${name(a)}${me(a) ? ' (you)' : ''}`, !on(a) ? 'Cannot sign in' : [maySays(a), cap([a.email && k !== 'slack' && signed(a), noSlack(a) && k !== 'slack' && 'not reached by Slack'].filter(Boolean).join(', ')), k === 'slack' && slackShort(a)].filter(Boolean).join('. '), ['setup-who', a.id], { need: on(a) && !a.email && 'No email address yet', side: k === 'signin' && linkFor(a) }];
const slack = () => { const l = all().filter(on), r = reach(), n = r && l.filter(a => !noSlack(a)).length; return `${S2.head('Slack', r ? `Slack reaches ${n === l.length ? 'everybody' : `${n} of ${l.length}`}.${n === l.length ? '' : ' What is meant for the others goes to the next person it can reach: an owner of the bill’s coalition, then an admin.'}` : r === null ? 'Looking up whom Slack reaches.' : 'Whom Slack reaches could not be looked up just now.')}
  <div class="s2-acts">${S2.button('Look everybody up in Slack', ['setup-slack'])}</div><p class="s2-p s2-under">It looks for each email address. Nobody gets a message.</p>`; };
export const line = { key: 'team', name: 'Team accounts',
  say: () => { const l = all().filter(on), a = l.filter(x => x.is_admin).length; return `${few(l.length, 'person', 'people')}, ${few(a, 'admin')}`; },
  draw: () => { const l = kinds(), k = S2.shown(l), rows = all().filter(a => k === 'off' ? !on(a) : on(a) && (k === 'all' || (k === 'signin' ? !inYet(a) : noSlack(a))));
    return `<div class="s2-acts s2-first">${S2.button('Add a person', ['setup-add'])}</div>${S2.choose(l)}${rows.length ? S2.rows(rows.map(a => row(a, k))) : U.empty(k === 'signin' ? 'Everybody has signed in.' : k === 'slack' ? 'Slack reaches everybody.' : 'Nobody is turned off.', 'Show everybody', ['s2-show', ''])}${k === 'off' ? '' : slack()}`; } };

// ---------- one person ----------
const whole = a => a.full_name && a.full_name !== name(a) ? `${a.full_name}. ` : '';
let added = null;      // the person just added takes the place of the empty form
const links = new Map();      // the link that was made, for as long as the panel is open: it is a key to somebody's account, so nothing keeps it
const others = () => M.list(all().filter(a => a.is_admin && on(a) && !me(a)).map(name), 'or');
const roles = a => { const p = k => ['setup-may', a.id, k], first = !a.email && 'Add an email address first: this goes with a sign-in.', own = me(a) && (others() ? `Your own can only be taken away by ${others()}.` : 'You are the only admin. Make somebody you trust one too.');
  return S2.switches([{ name: 'Admin', say: 'Opens Setup, and can take over or give away any work.', on: a.is_admin, press: p('is_admin'), why: own || first }, { name: 'Approves testimony', say: 'Testimony comes to them before it is filed.', on: a.can_approve, press: p('can_approve'), why: first }, { name: 'Gives the second approval', say: 'For the first testimony on a bill.', on: a.is_reviewer, press: p('is_reviewer'), why: first }]); };
const message = (a, r) => { const link = r.continue_link || r.link; return `Aloha ${name(a)},\n\nHere is your link to the HIPHI Bill Tracker, the team’s app:\n${link}\n\nOpen it${r.continue_link ? ', press Continue,' : ''} and choose a password, and you are in. The link works once, and only for about an hour. From then on, sign in at ${STAFF_URL} with ${r.email || a.email} and your password.\n\n${S.me ? name(S.me) : ''}`.trim(); };
const link = a => { const r = links.get(a.id); if (!r) return ''; return `<p class="s2-p s2-under">Send this to ${esc(name(a))} yourself, by email. Not in Slack: its preview can use the link up. Whoever opens it is signed in as ${esc(name(a))}.</p><div class="s2-link" id="s2-link" tabindex="-1">${esc(message(a, r))}</div><div class="s2-acts">${S2.button('Copy the message', ['setup-copy', a.id, 'message'], { main: true })}${S2.button('Copy only the link', ['setup-copy', a.id, 'link'])}</div>`; };
const sign = a => `${S2.head('Sign-in', a.email ? `${signed(a)}.` : 'They need an email address first.')}${a.email && !me(a) ? `<div class="s2-acts">${S2.button(links.has(a.id) ? 'Make a new link' : 'Make a sign-in link', ['setup-link', a.id])}</div>${link(a) || '<p class="s2-p s2-under">For somebody new, and for a forgotten password.</p>'}` : ''}`;
const leaving = a => { if (me(a)) return ''; const h = has(a), w = holds(h), again = takenBack(a.id);
  return `${S2.head('Leaving', again ? `${name(a)}’s work was handed over. As long as this page stays open, you can take it all back.` : w ? `${name(a)} has ${w}.` : `${name(a)} has nothing that needs somebody else.`)}<div class="s2-acts">${again ? S2.button('Take it all back', ['undo', again]) : ''}${again && !w ? '' : S2.button(w ? 'Hand over the work' : 'Turn the account off', ['leaf', w ? 'setup-leave' : 'setup-off', a.id])}</div>`; };
const form = a => { const locked = a && logins()?.[a.id]?.has_login; return U.form(`setup-who:${a?.id || 'new'}`, { ask: [{ key: 'name', label: 'Name', kind: 'text', value: a?.full_name || '', must: true }, ...(locked ? [] : [{ key: 'email', label: 'Email address', kind: 'text', value: a?.email || '', must: true, note: 'Their hiphi.org address: they sign in with it, and Slack finds them by it.' }]), { key: 'initials', label: 'Initials', kind: 'text', value: a?.initials || '', must: true, note: 'One to three letters.' }],
  note: locked ? `They sign in with ${a.email}. The address of an account cannot be changed here.` : a ? '' : 'What they may do and their sign-in link come next.', send: a ? 'Save' : 'Add to the team', save: async v => {
    const p = checked({ email: a?.email || '', ...v }, a?.id); if (a) { const e = await change(a.id, p, 'Saved'); return e || { quiet: true, on: `team:${a.id}`, say: 'Nothing was different' }; }
    added = await add(p); again(); return { on: `team:${added}`, say: `${p.full_name} is on the team. Next, make a sign-in link` }; }, then: a ? () => APP.back() : null }); };
// The initials follow the name until somebody types them.
const suggest = el => { const n = el.querySelector('[data-key=name]'), i = el.querySelector('[data-key=initials]'); if (!n || !i) return; let own = !!i.value && i.value !== initials(n.value); i.addEventListener('input', () => { own = !!i.value; }); n.addEventListener('input', () => { if (own) return; i.value = initials(n.value); K.drafts['f:setup-who:new:initials'] = i.value; }); };
U.panel('setup-who', arg => {
  const id = arg === 'new' ? added : arg, a = id && person(id); if (arg === 'new' && !a) return { title: 'Add a person', html: form(null), after: suggest }; if (!a) return null;
  if (!on(a)) return { title: name(a), sub: `${whole(a)}Turned off: cannot sign in. Notes and approvals keep the name.`, html: `<div class="s2-acts s2-first">${takenBack(a.id) ? S2.button('Turn on and take all the work back', ['undo', takenBack(a.id)], { main: true }) : ''}${S2.button(takenBack(a.id) ? 'Only turn the account back on' : 'Turn the account back on', ['setup-on', a.id], { main: !takenBack(a.id) })}</div>` };
  return { title: name(a), sub: `${whole(a)}${a.email || 'No email address yet'}${a.initials ? `, ${a.initials}` : ''}`, html: `<div class="s2-acts s2-first">${S2.button('Change name, email or initials', ['leaf', 'setup-name', a.id])}</div>${S2.head('What they may do')}${roles(a)}${sign(a)}${S2.head('Slack', `${slackSays(a)}.`)}${leaving(a)}` };
});
U.panel('setup-name', id => { const a = person(id); return a && { title: name(a), sub: 'Name, email and initials', html: form(a) }; });
S2.step('setup-off', id => { const a = person(id); return a && on(a) && !me(a) ? { title: `Turn ${name(a)} off?`, says: `${name(a)} cannot sign in any more and gets no messages. Notes, approvals and stopped bills keep the name.`, note: 'You can turn the account back on at any time.', send: `Turn ${name(a)} off`, save: () => change(id, { is_active: false }, `${name(a)} is turned off`) } : null; });

const copy = async (t, say) => { try { await navigator.clipboard.writeText(t); APP.tell(say); } catch { const e = document.querySelector('#s2-link'); if (e) { getSelection().selectAllChildren(e); e.focus({ preventScroll: true }); } APP.trouble({ plain: true, message: 'This browser did not let us copy. The words are selected: copy them yourself.' }); } };
Object.assign(APP.verbs, {
  'setup-who': (id, then) => { links.clear(); APP.leaf('setup-who', id); if (then === 'link') { const b = document.querySelector('#leaf [data-do=setup-link]'); if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'center' }); } } },
  'setup-add': () => { added = null; links.clear(); APP.leaf('setup-who', 'new'); },
  'setup-may': (id, key) => { const a = person(id), v = !a[key]; return K.stay(() => change(id, { [key]: v }, `${name(a)} ${ROLE[key][v ? 0 : 1]}`)); },
  'setup-on': id => K.stay(() => change(id, { is_active: true }, `${name(person(id))} can sign in again`)),
  // Nothing is sent: the link is shown here, and whoever made it sends it.
  'setup-link': async id => { const a = person(id), e = await K.stay(async () => { links.set(id, DEMO ? { continue_link: `${STAFF_URL}#/link/practice-only`, email: a.email } : await DB.teamLink(id)); again(); return { on: `link:${id}`, say: DEMO ? 'A link for practice: it opens nothing' : 'The link is made. It works once, for about an hour' }; }); if (e) document.querySelector('#s2-link')?.scrollIntoView({ block: 'nearest' }); },
  'setup-copy': (id, what) => { const a = person(id), r = links.get(id); if (r) copy(what === 'link' ? r.continue_link || r.link : message(a, r), what === 'link' ? 'The link is copied. Send it by email' : 'The message is copied. Paste it into an email'); },
  'setup-slack': () => K.stay(async () => { const l = await DB.slackReach(), no = l.filter(x => !x.matched); found.clear(); no.forEach(x => found.add(x.advocate_id)); again(); return { on: 'slack-look', say: no.length ? `Slack found ${l.length - no.length} of ${l.length}. Not found: ${M.list(no.map(x => M.nameOfId(x.advocate_id)))}` : 'Slack found everybody' }; }),
});
['setup-may', 'setup-on', 'setup-link', 'setup-slack'].forEach(APP.saves);
