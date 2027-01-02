// Next Up 2: what can be done to an issue as a whole (R-451): who owns it and who helps, following it, our position on it, its words, its goal, where partners stand, a new issue, and getting it
// ready between two sessions. The panels for it stand here too; the page itself is issue.js, the list issues.js.
// Every save goes the way v6 sends it (staff6/data.js). What several people may change is read again first, and Undo puts back only what is still as we left it, as in data2.js.
import * as M from './m.js';
import * as A from './act.js';
import { S, DB, DEMO, heldFor } from '../staff6/data.js';
import { store, saveStore } from './keep.js';
import { ask, forgetAll } from './fetched.js';
import { prepYear } from './data2.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as U from './ui.js';

const { esc, does, line } = K, stamp = () => new Date().toISOString(), tidy = s => String(s || '').trim().replace(/\s+/g, ' ');
const copy = v => v == null ? null : JSON.parse(JSON.stringify(v)), alike = (a, b) => JSON.stringify(a) === JSON.stringify(b), stop = message => { throw Object.assign(new Error(message), { plain: true }); };
const part = (i, keys) => Object.fromEntries(keys.map(k => [k, copy(i[k])]));
export const live = () => (S.issues || []).filter(i => !i.archived_at), row = x => { const i = M.issueRow(x); return i && !i.archived_at ? i : null; }, must = x => row(x) || stop('That issue is not there any more.');
const slugOf = i => i.slug || M.slug(i.name), to = i => `#issue/${slugOf(i)}`;

// ---------- the practice copy keeps what was changed through a reload (store.two, keep.js); the real tracker needs none of it ----------
const kept = () => ((store.two ||= {}).issues ||= { rows: {}, made: [] });
const keep = (i, patch) => { if (!DEMO) return; const k = kept(); if (i) k.made.some(x => x.id === i.id) ? Object.assign(k.made.find(x => x.id === i.id), patch) : k.rows[i.id] = { ...k.rows[i.id], ...patch }; k.helpers = S.issueHelpers; k.cats = S.issueCats; if (S.ppDemo) k.partners = S.ppDemo; saveStore(); };
let done = false;
/** called before anything of an issue is drawn */
export function restore() {
  if (done || !DEMO || !S.issues?.length) return; done = true; const k = store.two?.issues; if (!k) return;
  k.made.forEach(i => { if (!S.issues.some(x => x.id === i.id)) S.issues.push(i); }); Object.entries(k.rows).forEach(([id, p]) => Object.assign(S.issues.find(x => x.id === id) || {}, p));
  if (k.helpers) S.issueHelpers = k.helpers; if (k.cats) S.issueCats = k.cats; if (k.partners) S.ppDemo = k.partners;
}

// ---------- one way to change an issue's row ----------
async function fresh(i, keys) {
  if (DEMO) return; const { data, error } = await S.supa.from('issues').select(keys.join(',')).eq('id', i.id).maybeSingle(); if (error) throw error; if (!data) stop('That issue is not there any more.'); Object.assign(i, data);
}
/** change(i, { goal }, 'The goal is saved') -> the entry for APP.change, or null when it says so already. A day that is only a stamp (…_at) goes along and is no reason to stop. */
export async function change(i, now, say) {
  const keys = Object.keys(now), told = keys.filter(k => !/_at$/.test(k)), seen = part(i, told); await fresh(i, keys);
  if (!alike(seen, part(i, told))) stop(`${i.name}: somebody changed this a moment ago. You see it as it is now, and nothing was saved.`);
  const was = part(i, keys), want = part(now, told); if (told.length && alike(part(i, told), want)) return null;
  const held = await DB.updateIssue(i.id, now) || [], wait = held.length > 0; if (!wait) keep(i, now); else saveStore();
  return { issue: i.name, on: `iss:${i.id}:${told[0] || keys[0]}`, say: wait ? 'Sent to an admin. It changes once they have said yes' : say, held: wait, back: wait ? null : async () => {
    await fresh(i, keys); if (!alike(part(i, told), want)) stop(`${i.name}: somebody has changed this since. It was not taken back.`); await DB.updateIssue(i.id, was); keep(i, was); } };
}

// ---------- who may, as the database and v6 have it ----------
const helperIds = i => (S.issueHelpers || []).filter(h => h.issue_id === i.id).map(h => h.advocate_id);
export const owns = i => !!i.owner_id && i.owner_id === M.meId(), helps = i => helperIds(i).includes(M.meId()), follows = i => (S.issueFollowers?.[i.id] || []).includes(M.meId());
export const owner = i => i.owner_id ? M.nameOfId(i.owner_id) || '' : '', helpers = i => helperIds(i).map(id => M.nameOfId(id)).filter(Boolean).sort((a, b) => a.localeCompare(b));
/** the issue is this person's: they own it, help on it or follow it */
export const mine = i => owns(i) || helps(i) || follows(i), runs = i => M.admin() || owns(i), works = i => runs(i) || helps(i);
const admins = () => (S.advocates || []).filter(a => a.is_admin && a.is_active !== false).map(a => M.nameOfId(a.id)).filter(Boolean), adminSays = () => { const l = admins(); return l.length && l.length < 4 ? M.list(l).replace(/ and /, ' or ') : 'An admin'; };
const you = p => p === M.me() ? 'You' : p;

// ---------- owner, helpers, following, our position, the goal ----------
export const give = (x, who) => { const i = must(x), id = M.idOf(who); return change(i, { owner_id: id }, id === M.meId() ? `You own ${i.name} now` : `${who} owns ${i.name} now`); };
export async function help(x, who, on) {
  const i = must(x), id = M.idOf(who); if (helperIds(i).includes(id) === on) return null; const set = async v => { await (v ? DB.addIssueHelper(i.id, id) : DB.removeIssueHelper(i.id, id)); keep(); }; await set(on);
  return { issue: i.name, on: `isshelp:${i.id}:${id}`, say: on ? `${you(who)} ${id === M.meId() ? 'help' : 'helps'} on ${i.name} now` : `${you(who)} ${id === M.meId() ? 'do' : 'does'} not help on ${i.name} any more`, back: () => set(!on) };
}
export async function follow(x) { const i = must(x), on = !follows(i), set = async v => { await DB.followIssue(i.id, v); saveStore(); }; await set(on); return { issue: i.name, on: `issfol:${i.id}`, say: on ? `You follow ${i.name}. It is among your issues` : `You do not follow ${i.name} any more`, back: () => set(!on) }; }
export const POS = [['support', 'We support it', 'We support this issue'], ['oppose', 'We oppose it', 'We oppose this issue'], ['mixed', 'Some for, some against', 'We support some of its bills and oppose others'], ['', 'No position yet', 'This issue has no position now']];
export const posSays = i => (POS.find(p => p[0] === (i.stance || '')) || POS[3])[1];
const position = (x, v) => { const i = must(x); return change(i, { stance: v || null }, POS.find(p => p[0] === (v || ''))[2]); };
/** a bill whose own position goes against the issue's; with “some for, some against” none does */
export const against = (i, b) => { const p = typeof b.position === 'number' ? b.position : 0; return i.stance === 'support' && p < 0 ? 'We oppose this one' : i.stance === 'oppose' && p > 0 ? 'We support this one' : ''; };
const long = (t, n, what) => t.length > n ? stop(`${what} can have ${n} characters. This has ${t.length}.`) : t;
export const goal = (x, text) => change(must(x), { goal: long(String(text || '').trim(), 600, 'The goal') || null }, 'The goal is saved');

// ---------- its words, and a new issue ----------
const also = i => (S.issueCats || []).filter(x => x.issue_id === i.id && x.category !== i.category).map(x => x.category).sort(), cats = () => (S.categories || []).map(c => [c.key, c.name]);
export const topics = i => [i.category, ...also(i)].map(k => cats().find(c => c[0] === k)?.[1]).filter(Boolean);
const named = (name, i) => { const n = tidy(name); if (n.length < 2) stop('Give the issue a name.'); long(n, 60, 'A name'); const other = live().find(x => x !== i && M.plain(x.name) === M.plain(n)); return other ? stop(`There is already an issue called “${other.name}”.`) : n; };
export async function words(x, v) {
  const i = must(x), name = named(v.name, i), description = long(tidy(v.description), 240, 'The description') || null, now = {}, extra = v.also.filter(c => c !== v.category).sort(), had = also(i);
  if (name !== i.name) now.name = name; if (description !== (i.description || null)) now.description = description; if (Object.keys(now).length) now.wording_checked_at = stamp(); if (v.category !== i.category) now.category = v.category;
  const e = Object.keys(now).length ? await change(i, now, 'The words are changed') : null; if (alike(extra, had)) return e;
  await DB.setIssueAlso(i.id, extra); keep(); return { issue: i.name, on: `iss:${i.id}:words`, say: e?.say || 'The topics are changed', back: e?.held ? null : async () => { if (e) await e.back(); await DB.setIssueAlso(i.id, had); keep(); } };
}
/** a change to its words that waits for an admin: { id, keys, mine }, or null. The talking points say so themselves (issue.js) */
const SAID = { name: 'name', description: 'description', category: 'topic', stance: 'position', outlook: 'words between sessions' };
export const waiting = i => { const p = heldFor('issue', i.id), l = p ? Object.keys(p.fields || {}).filter(k => SAID[k]).map(k => SAID[k]) : []; return l.length ? { id: p.id, says: M.list(l), mine: p.proposed_by === M.meId() && !p.fields.talking_points } : null; };
async function make(v, bill) {
  const name = named(v.name), i = await DB.createIssue({ name, description: long(tidy(v.description), 240, 'The description'), category: v.category, stance: v.stance }); if (DEMO) { kept().made.push(i); saveStore(); }
  let on = null, no = ''; if (bill) try { on = await A.moveIssue(bill, i.id); } catch (x) { no = `. ${bill} could not be put on it: try again on the bill’s page`; }
  // There is no way to delete an issue: taken back, it is put away (archived), as v4 and v6 do it.
  return { issue: i.name, slug: slugOf(i), on: `iss:${i.id}:new`, say: `${i.name} is an issue now${on ? `, with ${bill} on it` : ''}${no}`, more: !!no, back: async () => { if (on) await on.back(); const patch = { archived_at: stamp() }; await DB.updateIssue(i.id, patch); keep(i, patch); if (APP.at.v === 'issue' && APP.at.a === slugOf(i)) APP.go('bills/issues'); } };
}

// ---------- where partners stand ----------
export const PARTNER = [['support', 'Supports'], ['amend', 'Wants changes'], ['comments', 'Comments only'], ['oppose', 'Opposes'], ['unknown', 'Not known']];
const last = new Map(), PP = i => `is-pp:${i.id}`;      // what was read last stands there while it is read again
export const partners = i => { const l = ask(PP(i), () => DB.partnerPositions(i.id)); if (l) last.set(i.id, l); return l || last.get(i.id) || l; };
const again = i => { keep(); forgetAll(PP(i)); };
const partnerSays = r => `${r.partner_name}: ${PARTNER.find(p => p[0] === r.stance)?.[1].toLowerCase() || 'not known'}`;
async function partner(i, r, v) {
  const name = tidy(v.name); if (name.length < 2) stop('Write the partner’s name.'); const p = { id: r?.id, issue_id: i.id, partner_name: long(name, 120, 'A name'), stance: v.stance, source: r?.source || 'staff', session_year: r?.session_year || M.state().year, bill_id: v.bill || null, note: long(v.note.trim(), 2000, 'A note') };
  const s = await DB.savePartnerPosition(p); again(i); return { issue: i.name, on: `isspp:${s.id}`, say: partnerSays(s), back: async () => { await (r ? DB.savePartnerPosition({ ...r }) : DB.removePartnerPosition(s.id)); again(i); } };
}
async function dropPartner(i, r) { await DB.removePartnerPosition(r.id); again(i); return { issue: i.name, on: `isspp:${r.id}`, say: `${r.partner_name} is off the list`, back: async () => { await DB.savePartnerPosition({ ...r }, { insert: true }); again(i); } }; }

// ---------- getting it ready between two sessions (091): six answers, then an admin's yes. The rules are v6's (staff6/prep.js), so both say the same of an issue ----------
export const between = () => M.season().over || M.ended(), next = prepYear;
const into = i => live().find(x => x.id === i.proposal_into)?.name || 'another issue';
export const STEPS = [
  { k: 'words', name: 'Name and description', ok: i => !!i.wording_checked_at, says: () => 'Checked' }, { k: 'outlook', name: 'What happened, and what to expect', ok: i => !!i.outlook_checked_at, says: i => i.outlook || 'Checked' },
  { k: 'goal', name: 'Our goal', ok: i => !!(i.goal || '').trim(), says: i => i.goal }, { k: 'points', name: 'At least three talking points', ok: i => (i.talking_points || []).length >= 3, says: i => `${i.talking_points.length} ready` },
  { k: 'top', name: 'One of our top issues?', ok: i => !!i.top_pick, says: i => i.top_pick === 'no' ? 'No' : 'Yes' }, { k: 'plan', name: 'Keep it, join it with another, or put it away', ok: i => !!i.proposal, says: i => i.proposal === 'merge' ? `Join it with ${into(i)}` : i.proposal === 'retire' ? 'Put it away' : 'Keep it' }];
const HELPER = /^(goal|points)$/;
/** { state: todo | ready | approved | sent_back, done, of, first } */
export const prep = i => { const n = STEPS.filter(s => s.ok(i)).length; return { state: /^(ready|approved|sent_back)$/.test(i.prep_state) ? i.prep_state : 'todo', done: n, of: STEPS.length, first: STEPS.find(s => !s.ok(i) && (runs(i) || HELPER.test(s.k))) || null, by: i.prep_by ? M.nameOfId(i.prep_by) : '', note: i.prep_note || '' }; };
const step = {
  words: x => change(must(x), { wording_checked_at: stamp() }, 'The name and the description are checked'), outlook: x => change(must(x), { outlook_checked_at: stamp() }, 'Checked'),
  yes: x => change(must(x), { top_pick: 'yes' }, M.admin() ? 'One of our top issues, once you approve the issue in Setup' : 'One of our top issues, once an admin says yes'), no: x => change(must(x), { top_pick: 'no' }, 'Not one of our top issues'),
  keep: x => change(must(x), { proposal: 'keep', proposal_into: null }, 'We keep it'), retire: x => change(must(x), { proposal: 'retire', proposal_into: null }, `It goes once ${M.admin() ? 'you approve the issue in Setup' : 'an admin says yes'}. Until then nothing changes`),
  ready: x => { const i = must(x); return change(i, { prep_state: 'ready' }, `${i.name} is ready for an admin’s yes`); }, unready: x => change(must(x), { prep_state: 'todo' }, 'Open again') };
async function review(x, what, note) {
  const i = must(x), ends = /^(merge|retire)$/.test(i.proposal || '') && what === 'approve', was = part(i, ['prep_state', 'prep_note', 'prep_by', 'prep_at']); await DB.reviewIssue(i.id, what, note || null); keep(i, part(i, ['prep_state', 'prep_note', 'prep_by', 'prep_at', 'archived_at']));
  return { issue: i.name, on: `iss:${i.id}:review`, say: what === 'approve' ? `Yes to ${i.name}` : `Sent back${owner(i) ? ` to ${owner(i)}` : ''} with your words`, back: ends || what !== 'approve' ? null : async () => { await DB.reviewIssue(i.id, 'undo'); keep(i, { ...part(i, ['prep_state', 'prep_by', 'prep_at']), prep_note: was.prep_note }); } };
}

// ---------- the panels ----------
const then = () => APP.close(), gone = { title: 'This issue is not here any more', html: '' }, may = i => runs(i) || !i.owner_id && M.admin();
const chips = (l, press) => `<div class="names" role="group">${l.map(p => `<button type="button" class="btn second small" ${does(...press(p))}>${esc(you(p))}</button>`).join('')}</div>`;
U.panel('issue-who', x => {
  const i = row(x); if (!i) return gone; const has = owner(i), l = helpers(i), rest = M.people().filter(p => p !== has && !l.includes(p)), open = K.open.has('iss-give'), more = K.open.has('iss-help');
  return { title: has ? `${you(has)} ${has === M.me() ? 'own' : 'owns'} it` : 'Nobody owns it', sub: i.name, html: `<div class="iss-panel">
    ${may(i) ? (open || !has ? `<h3>${has ? 'Give it to' : 'Who should own it?'}</h3>${chips(M.people().filter(p => p !== has), p => ['issue-give', slugOf(i), p])}` : `<p><button type="button" class="btn second small" ${does('unfold', 'iss-give')}>Give it to somebody else</button></p>`) : `<p>${has ? `${esc(has)} or an admin can give it to somebody else.` : `${esc(adminSays())} can give it to you.`}</p>`}
    <h3>Who helps</h3>${l.length ? `<ul class="iss-rows">${l.map(p => `<li><b>${esc(you(p))}</b>${runs(i) || p === M.me() ? `<button type="button" class="btn second small" ${does('issue-unhelp', slugOf(i), p)} aria-label="${esc(p)} does not help any more">Take off</button>` : ''}</li>`).join('')}</ul>` : '<p>Nobody yet.</p>'}
    ${runs(i) && rest.length ? (more ? `<p class="iss-ask">Who can help? They get a message in Slack.</p>${chips(rest, p => ['issue-help', slugOf(i), p])}` : `<p><button type="button" class="btn second small" ${does('unfold', 'iss-help')}>${line('plus', 22, 3)}Add somebody</button></p>`) : ''}</div>` };
});
const wordsForm = i => U.form(`iss-words:${i.id}`, { ask: [{ key: 'name', label: 'Name', kind: 'text', value: i.name, must: true, note: 'A policy people recognize, in everyday words' }, { key: 'description', label: 'What would change, in one sentence', kind: 'long', value: i.description || '' }, { key: 'category', label: 'Topic', kind: 'one', options: cats(), value: i.category, must: true }, { key: 'also', label: 'Also under', kind: 'many', options: cats(), value: also(i) }], send: 'Save the words', save: v => words(slugOf(i), v), then });
U.panel('issue-words', x => { const i = row(x); return i ? { title: 'Change the words', sub: i.name, html: wordsForm(i) } : gone; });
U.panel('issue-new', bill => { const b = bill && M.bill(bill); return { title: 'New issue', sub: b ? `For ${b.name}, ${b.number}. It goes on the new issue` : 'You own it, and can give it to somebody else', html: U.form(`iss-new:${b ? b.number : ''}`, { ask: [{ key: 'name', label: 'Name', kind: 'text', must: true, note: 'A policy people recognize, in everyday words' }, { key: 'description', label: 'What would change, in one sentence', kind: 'long' }, { key: 'stance', label: 'Our position', kind: 'one', options: POS.slice(0, 3).map(p => [p[0], p[1]]), must: true }, { key: 'category', label: 'Topic', kind: 'one', options: cats(), must: true }], send: 'Start this issue', save: v => make(v, b?.number), then: e => { APP.close(true); APP.to(`#issue/${e.slug}`); } }), after: U.typeIn }; });
U.panel('issue-partner', arg => {
  const [x, id] = String(arg).split('|'), i = row(x); if (!i) return gone; const r = id && (partners(i) || []).find(p => p.id === id), bs = M.billsOn(i.name);
  return { title: r ? r.partner_name : 'Where a partner stands', sub: i.name, html: `${U.form(`iss-pp:${i.id}:${r?.id || ''}`, { ask: [{ key: 'name', label: 'Partner', kind: 'text', value: r?.partner_name || '', must: true }, { key: 'stance', label: 'Where they stand', kind: 'one', options: PARTNER, value: r?.stance || '', must: true }, { key: 'bill', label: 'On what', kind: 'one', options: [['', 'The whole issue'], ...bs.map(b => [b.id, `${b.number}, ${b.name}`])], value: r?.bill_id || '' }, { key: 'note', label: 'A note, if there is something to know', kind: 'long', value: r?.note || '' }], send: r ? 'Save' : 'Add this partner', save: v => partner(i, r, v), then })}${r ? `<p class="iss-off"><button type="button" class="btn second small" ${does('issue-unpartner', slugOf(i), r.id)}>Take ${esc(r.partner_name)} off the list</button></p>` : ''}` };
});
/** Each step as it stands: a done one is a line with its answer and Change, one still to do has its own buttons. */
const small = (say, ...press) => `<button type="button" class="btn second small" ${does(...press)}>${esc(say)}</button>`;
const DO = {
  words: (i, x) => `<p><b>${esc(i.name)}</b>${i.description ? `<br>${esc(i.description)}` : ''}</p><p class="iss-acts">${small('It still says it right', 'issue-step', x, 'words')}${small('Change the words', 'leaf', 'issue-words', x)}</p>`,
  outlook: (i, x) => `${i.outlook && !K.open.has('iss-outlook') ? `<p>${esc(i.outlook)}</p><p class="iss-acts">${small('It still holds', 'issue-step', x, 'outlook')}${small('Change it', 'unfold', 'iss-outlook')}</p>` : U.form(`iss-outlook:${i.id}`, { ask: [{ key: 'text', label: 'What happened last session, and what do we expect?', kind: 'long', value: i.outlook || '', must: true }], send: 'Save', save: v => { const t = long(tidy(v.text), 300, 'This'), at = stamp(); return change(must(x), { outlook: t, outlook_edited_at: at, outlook_checked_at: at }, 'Saved'); }, then: () => { K.open.delete('iss-outlook'); K.open.delete('iss-step:outlook'); APP.redraw(); } })}`,
  goal: (i, x) => goalForm(i, () => { K.open.delete('iss-step:goal'); APP.redraw(); }), points: (i, x) => `<p>${(i.talking_points || []).length || 'None'} so far.</p><p class="iss-acts">${small('Write talking points', 'to', `${to(i)}/points`)}</p>`,
  top: (i, x) => `<p class="iss-acts">${small('Yes, a top issue', 'issue-step', x, 'yes')}${small('No', 'issue-step', x, 'no')}</p>`,
  plan: (i, x) => K.open.has('iss-merge') ? U.form(`iss-merge:${i.id}`, { ask: [{ key: 'into', label: 'Join it with', kind: 'one', options: live().filter(o => o !== i).map(o => [o.id, o.name]).sort((a, b) => a[1].localeCompare(b[1])), must: true }], note: 'Nothing changes until an admin says yes.', send: 'Join it with this one', save: v => change(must(x), { proposal: 'merge', proposal_into: v.into }, 'It is joined once an admin says yes'), then: () => { K.open.delete('iss-merge'); K.open.delete('iss-step:plan'); APP.redraw(); } })
    : `<p class="iss-acts">${small('Keep it', 'issue-step', x, 'keep')}${small('Join it with another', 'unfold', 'iss-merge')}${small('Put it away', 'issue-step', x, 'retire')}</p>` };
export const goalForm = (i, after) => U.form(`iss-goal:${i.id}`, { ask: [{ key: 'goal', label: `What do we want to win in ${next()}? One or two sentences`, kind: 'long', value: i.goal || '' }], send: 'Save the goal', save: v => goal(slugOf(i), v.goal), then: after });
U.panel('issue-prep', arg => {
  const i = row(arg); if (!i) return gone; const x = slugOf(i), p = prep(i), all = p.done === p.of, my = s => runs(i) || HELPER.test(s.k) && helps(i), ends = /^(merge|retire)$/.test(i.proposal || '');
  const one = s => { const ok = s.ok(i), key = `iss-step:${s.k}`, open = my(s) && p.state !== 'approved' && (!ok || K.open.has(key)); return `<li${ok ? ' class="ok"' : ''}><h3>${ok ? K.tickOn(24) : '<i class="iss-todo"></i>'}<span>${esc(s.name)}</span>${ok && my(s) && !open && p.state !== 'approved' ? small('Change', 'unfold', key) : ''}</h3>${open ? DO[s.k](i, x) : ok ? `<p>${esc(s.says(i))}</p>` : `<p>${owner(i) ? `${esc(owner(i))} answers this.` : 'Nobody owns it yet.'}</p>`}</li>`; };
  const yes = !M.admin() || p.state !== 'ready' ? '' : `<div class="iss-yes"><h3>Your yes</h3>${U.form(`iss-yes:${i.id}`, { ask: [], note: i.proposal === 'merge' ? `Your yes joins it with ${into(i)} at once: its ${M.billsOn(i.name).length} bills of this year and whoever follows it move there. That cannot be taken back.` : i.proposal === 'retire' ? 'Your yes takes this issue off the list at once.' : 'It is kept for the new session.', send: i.proposal === 'merge' ? 'Yes, join them now' : i.proposal === 'retire' ? 'Yes, put it away now' : 'Yes, it is ready', save: () => review(x, 'approve'), then: ends ? () => { APP.close(true); APP.go('bills/issues'); } : undefined })}${U.form(`iss-back:${i.id}`, { ask: [{ key: 'note', label: 'Or say what should change', kind: 'long', must: true }], send: owner(i) ? `Send it back to ${owner(i)}` : 'Send it back', save: v => review(x, 'send_back', v.note.trim()) })}</div>`;
  return { title: `Get it ready for ${next()}`, sub: i.name, html: `<div class="iss-panel">${p.state === 'sent_back' && p.note ? `<p class="iss-note"><b>${esc(p.by || 'An admin')} asked for a change:</b> ${esc(p.note)}</p>` : ''}${p.state === 'approved' ? `<p class="iss-note">${esc(p.by || 'An admin')} has said yes.</p>` : ''}${yes}<ol class="iss-steps">${STEPS.map(one).join('')}</ol></div>`,
    foot: p.state === 'approved' || p.state === 'ready' ? p.state === 'ready' && runs(i) ? small('Open it again', 'issue-step', x, 'unready') : '' : runs(i) ? all ? `<button type="button" class="btn main" ${does('issue-step', x, 'ready')}>It is ready${line('next', 28)}</button>` : `<p>${p.done} of ${p.of} are answered</p>` : '' };
});

const stay = f => (...a) => APP.change(() => f(...a), { stay: true });
Object.assign(APP.verbs, {
  'issue-take': stay(x => give(x, M.me())), 'issue-give': stay(async (x, who) => { const e = await give(x, who); K.open.delete('iss-give'); return e; }), 'issue-help': stay(async (x, who) => { const e = await help(x, who, true); K.open.delete('iss-help'); return e; }), 'issue-unhelp': stay((x, who) => help(x, who, false)),
  'issue-follow': stay(follow), 'issue-position': stay(position), 'issue-withdraw': stay(async id => { const p = (S.publicChanges || []).find(c => c.id === id); await DB.withdrawPublicChange(id); saveStore(); return { on: `pc:${id}`, say: 'Your change is taken back', back: null, issue: p?.target_id }; }),
  'issue-unpartner': async (x, id) => { const i = must(x), r = (partners(i) || []).find(p => p.id === id); if (r && await APP.change(() => dropPartner(i, r), { stay: true })) APP.close(); },
  'issue-step': stay(async (x, what) => { const e = await step[what](x); K.open.delete(`iss-step:${{ yes: 'top', no: 'top', keep: 'plan', retire: 'plan' }[what] || what}`); return e; }),
});
['issue-take', 'issue-give', 'issue-help', 'issue-unhelp', 'issue-follow', 'issue-position', 'issue-withdraw', 'issue-unpartner', 'issue-step'].forEach(v => APP.saves(v));
