// Next Up 2, Setup: personal data (R-451). Forgetting a person who asks for it, and how long things are kept. The database does both (forget_person, retention_*, migration 159); the periods are fixed there and
// only shown here. "Turn off a shared list" of v6 is for the public page and is not here (R-449).
import * as M from './m.js';
import * as U from './ui.js';
import * as S2 from './setup_parts.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { ask, forgetAll } from './fetched.js';
import { S, DB, DEMO } from '../staff6/data.js';
const { esc, does } = K, stop = message => { throw Object.assign(new Error(message), { plain: true }); }, count = (n, one, many) => `${n} ${n === 1 ? one : many || `${one}s`}`;
const small = (say, ...press) => `<button type="button" class="btn second small" ${does(...press)}>${esc(say)}</button>`, row = (...l) => `<div class="u-empty">${l.join('')}</div>`, note = t => `<p class="u-note">${esc(t)}</p>`;

// ---------- forget a person ----------
// Whose address it is stands nowhere but in this page's memory: in no draft, in no address, in no line of the log. It is let go as soon as they are forgotten, or the page is closed.
let who = { email: '', phone: '' }, found = null, done = '';
const digits = p => String(p || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), whom = () => [who.email, who.phone].filter(Boolean).join(' and ');
const TEAM = 'That is somebody of the team. Turn their account off under Team accounts instead.', WHY = { nothing: 'Write their email, their mobile number, or both.', phone: 'That is not a mobile number we can use. It has 10 digits, like (808) 555-0123.', email: 'That does not look like an email address.', team: TEAM };
/** what we can see of them here: supporters' records. Accounts, numbers and kept emails nobody may read, so the database counts those as it goes */
async function look() {
  const email = who.email.toLowerCase(), tel = digits(who.phone); if (!email && !tel) stop(WHY.nothing); if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) stop(WHY.email); if (tel && !/^[2-9]\d{2}[2-9]\d{6}$/.test(tel) || who.phone && !tel) stop(WHY.phone);
  if (email && (S.advocates || []).some(a => String(a.email || '').toLowerCase() === email)) stop(TEAM);
  if (!DEMO) { S.peopleLoaded = false; await DB.loadPeople(); if (!S.peopleLoaded) stop('The list of supporters is still being read. Try again in a moment.'); }
  const l = (S.people || []).filter(p => email && String(p.email || '').toLowerCase() === email || tel && digits(p.phone) === tel), ids = new Set(l.map(p => p.id));
  // The database empties a record by its email: one that only has this number stays, unless their account has it too.
  found = { l, byPhone: l.filter(p => String(p.email || '').toLowerCase() !== email).length, tasks: (S.followups || []).filter(f => ids.has(f.person_id)).length }; return { quiet: true, on: 'forget-look' };
}
const field = (k, name, type, hint) => `<div class="u-field"><label class="u-label" for="data-${k}">${name}</label><input type="${type}" id="data-${k}" data-forget="${k}" value="${esc(who[k])}" autocomplete="off" autocapitalize="off" spellcheck="false"${hint ? ` placeholder="${hint}"` : ''}></div>`;
U.panel('setup-forget', () => done ? { title: 'They are forgotten', html: `<p>${esc(done)}</p>${note('Now write back to them and say so. We promise an answer within 10 business days.')}${row(small('Forget somebody else', 'data-another'))}` }
  : { title: 'Forget a person', sub: 'For somebody who asks us to delete what we have about them.', html: `<div class="u-form">${field('email', 'Their email', 'email')}${field('phone', 'Their mobile number', 'tel')}${note('One of the two is enough.')}<button type="button" class="btn main u-send" ${does('data-look')}><span>See what goes</span></button></div>`,
    after: el => { el.querySelectorAll('[data-forget]').forEach(i => { i.oninput = () => { who[i.dataset.forget] = i.value.trim(); }; i.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); APP.verbs['data-look'](); } }; }); } });
APP.verbs['data-look'] = async () => { if (await APP.change(look, { stay: true })) APP.leaf('setup-forget-yes'); };
APP.verbs['data-another'] = () => { done = ''; APP.redraw(); };
const said = r => { const t = r.trail || {}, mails = (t.emails_unsent || 0) + (t.emails_sent_erased || 0), l = [r.accounts_deleted ? `${count(r.accounts_deleted, 'account')} deleted` : '', r.numbers_stopped ? `${count(r.numbers_stopped, 'number')} stopped` : '', r.supporter_records ? `${count(r.supporter_records, 'supporter record')} emptied` : '', mails ? `${count(mails, 'email')} erased` : '', t.opens_clicks_erased ? `${count(t.opens_clicks_erased, 'record of an opened email', 'records of opened emails')} erased` : ''].filter(Boolean); return l.length ? M.list(l) : 'We had nothing about them'; };
async function forget() {
  const r = await DB.forgetPerson(who.email, who.phone); if (!r?.ok) stop(WHY[r?.why] || 'It could not be done. Nothing was removed.');
  const say = said(r), ids = new Set((found?.l || []).filter(p => String(p.email || '').toLowerCase() === who.email.toLowerCase()).map(p => p.id)); if (!DEMO) { S.peopleLoaded = false; S.people = (S.people || []).filter(p => !ids.has(p.id)); S.followups = (S.followups || []).filter(f => !ids.has(f.person_id)); }
  done = `${say.charAt(0).toUpperCase()}${say.slice(1)}.${DEMO ? ' This is the practice copy: these numbers are made up, and nothing was changed.' : ''}`; who = { email: '', phone: '' }; found = null; return { on: 'forget', say: 'They are forgotten', back: null };
}
U.panel('setup-forget-yes', () => { if (!found) return { title: 'Forget a person', html: note('Nobody was looked up yet.') }; const n = found.l.length, mine = found.l.map(p => p.name).filter(Boolean);
  return { title: `Forget ${whom()}`, html: `${S2.facts([['Supporter record', n ? `${n === 1 ? 'One' : n}${mine.length ? `: ${M.list(mine)}` : ''}. It is emptied, and only “do not contact” stays, so that no list brings them back.` : 'None. A “do not contact” is kept, so that no list brings them back.'], ['Follow-ups and notes', found.tasks ? `${count(found.tasks, 'open follow-up')}, and every note about them` : 'Every note about them, if there is one'], ['Account and lists', 'Deleted, with all that is saved in it'], ['Texts', 'Their number gets none any more'], ['Emails', 'What we sent them is erased, and which ones they opened']])}${found.byPhone && !who.email ? note('We go by the number alone. If their supporter record has no account behind it, it is found only by its email: ask them for it.') : ''}${U.form('setup-forget-yes', { ask: [], note: 'There is no Undo. How many accounts, numbers and emails there were is said afterwards: nobody can look at them before.', send: 'Forget them for good', save: forget, then: () => APP.back() })}` }; });

// ---------- how long things are kept ----------
const kept = () => ask('setup:kept', () => DB.retentionStatus()), kinds = r => r.kinds || [], sum = (r, k) => kinds(r).reduce((n, x) => n + (+x[k] || 0), 0);
/** what the clean-up would take in its next night: numbers nobody confirmed wait until texts really go out (159) */
const tonight = r => kinds(r).filter(x => +x.due > 0 && (x.kind !== 'unconfirmed_numbers' || r.texts_live)), when = x => `${x.period}${+x.due ? `. ${count(+x.due, 'record is', 'records are')} past it` : ''}${+x.soon ? `${+x.due ? ', ' : '. '}${x.soon} more within 30 days` : ''}`;
const keepSay = r => `The nightly clean-up is ${r.on ? 'on' : 'off'}`, again = e => { forgetAll('setup:kept'); return e; };
U.panel('setup-keep', () => { const r = kept(); if (r === null) return { title: 'How long things are kept', html: note('Reading it.') }; if (!r) return { title: 'How long things are kept', html: note('It could not be read just now. Close this and try again in a moment.') };
  return { title: 'How long things are kept', sub: `${keepSay(r)}. ${r.on ? 'Each night it deletes what is past its time.' : 'What is past its time is counted, and stays.'}`, html: `${S2.facts(kinds(r).map(x => [String(x.label).replace(/'/g, '’'), when(x)]))}${note(`${r.last_run ? `Last counted ${M.when(M.toT(r.last_run))}. ` : ''}The times are fixed and cannot be changed here.${r.texts_live ? '' : ' Numbers nobody confirmed stay until texts really go out.'}`)}${row(small('Count again', 'data-count'), r.on ? small('Turn the clean-up off', 'data-clean') : small('Turn the clean-up on', 'leaf', 'setup-clean'))}` }; });
const clean = async (on, say) => { await DB.retentionSet(on); return again({ on: 'retention', say, back: async () => { await DB.retentionSet(!on); again(); } }); };
APP.saves('data-clean'); APP.verbs['data-clean'] = async () => { if (await APP.change(() => clean(false, 'The nightly clean-up is off'), { stay: true })) APP.redraw(); };
APP.verbs['data-count'] = async () => { if (await APP.change(async () => { await DB.retentionCount(); return again({ on: 'count', say: 'Counted again. Nothing was deleted', back: null }); }, { stay: true })) APP.redraw(); };
U.panel('setup-clean', () => { const r = kept(); if (!r) return { title: 'Turn the clean-up on', html: note('Reading what would go.') }; const l = tonight(r), n = l.reduce((t, x) => t + +x.due, 0);
  return { title: 'Turn the clean-up on', html: `${S2.facts(l.length ? l.map(x => [String(x.label).replace(/'/g, '’'), `${count(+x.due, 'record')} would go tonight`]) : [['Tonight', 'Nothing would go. Nothing is past its time.']])}${U.form('setup-clean', { ask: [], note: 'From then on, each night deletes what is past its time. What is deleted does not come back; the clean-up itself can be turned off again.', send: n ? `Turn it on, and delete ${count(n, 'record')} tonight` : 'Turn it on', save: () => clean(true, 'The nightly clean-up is on'), then: () => APP.back() })}` }; });

export const line = { key: 'data', name: 'Personal data', say: () => { const r = kept(); return r ? keepSay(r) : 'Forget a person, and how long things are kept'; },
  draw: () => { const r = kept(), n = r ? sum(r, 'due') : 0; return `<p class="u-sub">When somebody asks us to forget them, it is done here.</p>${S2.rows([['Forget a person', 'Their record, account, texts and emails', ['leaf', 'setup-forget']], ['How long things are kept', r ? `${keepSay(r)}${n ? `. ${count(n, 'record is', 'records are')} past their time` : ''}` : r === null ? 'Reading it' : 'Could not be read just now', ['leaf', 'setup-keep']]])}`; } };
