// Next Up 2, Setup: what waits for an admin's yes (R-451): positions to publish (positions.js has their panel), and the short names, talking points and other shared words a teammate changed.
// The database holds such a change (public_changes, 197) and decides it (decide_public_change): neither a yes nor a no can be taken back there, and the page says so before the press.
import * as M from './m.js';
import * as U from './ui.js';
import * as S2 from './setup_parts.js';
import { S, DB, DEMO, waitingChanges } from '../staff6/data.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { ask, forgetAll } from './fetched.js';
import { saveStore } from './keep.js';
import { prepYear } from './data2.js';
const { esc } = K, { few, stop, cap } = S2, same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// ---------- what a change is, in words ----------
const WORDS = { bill: { nickname: 'Short name', talking_points: 'Talking points', public_summary: 'Summary', public_action: 'What we ask people to do', public_action_until: 'The last day of the ask', is_public: 'On the public page' },
  issue: { name: 'Name', description: 'What it is about', talking_points: 'Talking points', stance: 'Our position', category: 'Subject', outlook: 'Between sessions', recommended: 'Ticked for newcomers', first_visit: 'Shown to newcomers', icon: 'Picture' },
  list: { title: 'Name', description: 'What it is about', is_published: 'On the public page', icon: 'Picture', slug: 'Address' } };
const say = (kind, k) => WORDS[kind]?.[k] || k.replace(/_/g, ' '), low = s => s.replace(/^./, c => c.toLowerCase()), SIDE = { support: 'We support it', oppose: 'We oppose it', mixed: 'Some for, some against' };
const row = c => (c.kind === 'bill' ? S.bills : c.kind === 'issue' ? S.issues : S.lists || [])?.find(x => x.id === c.target_id) || null, num = b => String(b.bill_number).replace(/^([A-Z]+)0*(\d)/, '$1 $2');
const of = c => { const r = row(c); return !r ? 'something that is gone' : c.kind === 'bill' ? num(r) : r.name || r.title; }, place = c => { const r = row(c); return !r ? null : c.kind === 'bill' ? ['page', 'bill', num(r)] : c.kind === 'issue' ? ['page', 'issue', r.slug || M.slug(r.name)] : null; };
const value = (k, v) => v == null || v === '' || Array.isArray(v) && !v.length ? 'Nothing' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : k === 'stance' ? SIDE[v] || String(v) : /_until$/.test(k) ? M.date(M.toT(`${v}T22:00:00Z`)) : String(v);
const keys = c => Object.keys(c.fields || {}), what = c => M.list(keys(c).map((k, i) => i ? low(say(c.kind, k)) : say(c.kind, k))), by = c => M.nameOfId(c.proposed_by);
const many = c => keys(c).length > 1 || keys(c)[0] === 'talking_points', them = c => many(c) ? 'them' : 'it';
export const list = () => { samples(); return waitingChanges().filter(c => c.kind !== 'position'); };
const line1 = c => { const k = keys(c), v = k.length === 1 && typeof c.fields[k[0]] === 'string' ? `: “${value(k[0], c.fields[k[0]])}”` : ''; return `${by(c)}, ${M.when(M.toT(c.proposed_at))}${v.length > 90 ? `${v.slice(0, 88)}…”` : v}`; };

/** Two samples to try it on, in the practice copy, from the first moment somebody asks what waits: made when Setup's page was drawn, the number on its line and the first page were wrong until then. Nothing in them
 *  is new wording, only a bill's own words, one longer and one shorter. Once in a day: answered or not, they are not made again. What a teammate changed on the same day stands beside them, on
 *  another bill: it took their place before, and Kevin's went without an answer (round 2) */
let sampled = !DEMO;
function samples() {
  if (sampled || !M.bills().length) return; sampled = true; const had = (S.publicChanges || []).filter(c => c.kind === 'bill'); if (window.HIPHI_WEEK || had.some(c => String(c.id).startsWith('pc-setup-'))) return; const who = (S.advocates || []).find(a => a.initials === 'KV') || S.advocates[0], l = M.bills().filter(b => b.raw?.nickname && b.raw.talking_points?.length > 1 && b.stage !== 'stopped' && !had.some(c => c.target_id === b.raw.id)).slice(0, 2); if (l.length < 2) return;
  const put = (b, fields, h) => (S.publicChanges ||= []).push({ id: `pc-setup-${b.raw.id}`, kind: 'bill', target_id: b.raw.id, fields, before: Object.fromEntries(Object.keys(fields).map(k => [k, b.raw[k] ?? null])), proposed_by: who.id, proposed_at: new Date(Date.now() - h * 36e5).toISOString(), status: 'waiting', decided_by: null, decided_at: null, note: null });
  put(l[0], { nickname: `${l[0].raw.nickname} bill` }, 3); put(l[1], { talking_points: l[1].raw.talking_points.slice(0, -1) }, 20);
}

// ---------- the answer ----------
const COLS = { bill: 'nickname,talking_points,public_summary,public_action,public_action_until,is_public', issue: 'name,description,talking_points,stance,category,outlook,recommended,first_visit,icon', list: 'title,description,is_published,icon,slug' }, TABLE = { bill: 'bills', issue: 'issues', list: 'public_lists' };
/** The change and the thing itself, read again: the teammate may have changed it since, another admin may have answered, and on an issue the database would let an old list of points win. */
async function again(id, seen) {
  if (!DEMO) await DB.publicChanges(); const c = (S.publicChanges || []).find(x => x.id === id); if (!c || c.status !== 'waiting') stop('Somebody has answered this already. Nothing more was changed.');
  if (!same(c.fields, seen.fields)) stop(`${by(c)} changed it again a moment ago. Look at it before you answer.`); const r = row(c);
  if (r && !DEMO) { const { data, error } = await S.supa.from(TABLE[c.kind]).select(COLS[c.kind]).eq('id', r.id).maybeSingle(); if (error) throw error; if (data) Object.assign(r, data); }
  return c;
}
// What it was written against is not what stands now. On a bill the database refuses a yes then (204); on an issue or a list it would go through, so the page says it and asks for one more press.
const moved = c => { const r = row(c); return !!r && Object.keys(c.before || {}).some(k => k in r && !same(r[k], c.before[k])); };
async function decide(id, yes, note, seen) {
  const c = await again(id, seen); if (yes && moved(c) && !seen.moved) stop(`${of(c)} has changed since ${by(c)} wrote this. You see it as it is now. Nothing was saved.`);
  await S2.saying(DB.decidePublicChange(id, yes, note)); saveStore(); return { on: `yes:${id}`, say: yes ? `Yes. ${what(c)} of ${of(c)} ${many(c) ? 'are' : 'is'} changed` : `Sent back to ${by(c)}. Nothing was changed on ${of(c)}`, bill: c.kind === 'bill' ? of(c) : undefined };
}

// ---------- the page and its panel ----------
const positions = () => APP.under.find(x => x.id === 'positions' && x.may()), toPublish = () => positions() && APP.toPublish?.() || 0, count = () => toPublish() + list().length + readyOnes().length;
// An issue that its owner has marked as ready waits for a yes as well (setup_session.js has its panel).
const readyOnes = () => (S.issues || []).filter(i => !i.archived_at && i.published_at && i.prep_state === 'ready'), readyPress = () => { const l = readyOnes(); return l.length === 1 ? ['leaf', 'setup-prep', l[0].id] : ['leaf', 'setup-owner', 'ready']; }, owners = l => M.list([...new Set(l.filter(i => i.owner_id).map(i => M.nameOfId(i.owner_id)))]);
/** the rows of the page: [what it is, whose and since when, what a press opens] */
const all = () => { const l = list(), n = toPublish(), r = readyOnes(); return [...(n ? [['Positions to publish', `${n} ${n === 1 ? 'bill' : 'bills'}`, ['leaf', 'positions']]] : []), ...(r.length ? [[r.length === 1 ? `${r[0].name}, ready for ${prepYear()}` : `Issues that are ready for ${prepYear()}`, r.length === 1 ? owners(r) : few(r.length, 'issue'), readyPress()]] : []), ...l.map(c => [`${what(c)}, ${of(c)}`, line1(c), ['leaf', 'setup-yes', c.id]])]; };
export const line = { key: 'yes', name: 'Waiting for your yes', say: () => { const n = count(); return n ? `${n} ${n === 1 ? 'waits' : 'wait'} for you` : 'Nothing waits'; }, mark: () => count() || '',
  draw: () => { if (!DEMO) ask('setup:yes', () => DB.publicChanges().then(() => true)); const l = list(), n = toPublish(), r = readyOnes();
    return n || l.length || r.length ? S2.rows(all()) : U.empty('Nothing waits for you. A teammate’s new short name or talking point comes here first.', 'See all our bills', ['go', 'bills']); } };
const words = (k, v, other) => Array.isArray(v) && v.length ? `<ul>${v.map(x => `<li>${other && !other.includes(x) ? `<b>${esc(x)}</b>` : esc(x)}</li>`).join('')}</ul>` : `<p>${esc(value(k, v))}</p>`;
const seen = new Map();      // what the panel showed, so that an answer is an answer to that
U.panel('setup-yes', id => {
  const c = (S.publicChanges || []).find(x => x.id === id); if (!c || c.status !== 'waiting') return { title: 'This is answered', sub: 'It does not wait any more.', html: '' };
  const r = row(c), go = place(c), name = by(c), off = moved(c), dead = off && c.kind === 'bill'; seen.set(id, { fields: JSON.parse(JSON.stringify(c.fields)), moved: off });
  const pair = k => { const now = r ? r[k] : c.before?.[k], next = c.fields[k], pts = Array.isArray(next), gone = pts ? (now || []).filter(x => !next.includes(x)).length : 0, fresh = pts ? next.filter(x => !(now || []).includes(x)).length : 0;
    const n = pts ? cap([fresh && `${fresh} new`, gone && `${gone} taken off`, !fresh && !gone && 'in another order'].filter(Boolean).join(', ')) : '';
    return `<section>${keys(c).length > 1 ? S2.head(say(c.kind, k), n) : n ? `<p class="s2-p s2-first">${esc(n)}.</p>` : ''}<div class="s2-two"><div><h3>Now</h3>${words(k, now, pts ? next : null)}</div><div><h3>${esc(name)} wants</h3>${words(k, next, pts ? now || [] : null)}</div></div></section>`; };
  return { title: `${what(c)}, ${of(c)}`, sub: `${name} changed ${them(c)} ${M.when(M.toT(c.proposed_at))}.`, html: `${off ? `<p class="s2-says">${esc(`${of(c)} has changed since ${name} wrote this.${dead ? ` You can only send it back, so that ${name} looks again.` : ' A yes puts these words in the place of what is there now.'}`)}</p>` : ''}${keys(c).map(pair).join('')}
    <div class="s2-acts">${dead ? '' : S2.button('Yes, change it', ['setup-yesgo', id], { main: true })}${go ? S2.button(c.kind === 'bill' ? 'Open the bill' : 'Open the issue', go) : ''}</div>${dead ? '' : `<p class="s2-p s2-under">Everybody sees the new words at once, and ${esc(name)} is told. There is no Undo: to change it later, change the words themselves.</p>`}
    ${S2.head(dead ? 'Send it back' : 'Or send it back')}<div class="s2-go">${U.form(`setup-no:${id}`, { ask: [{ key: 'why', label: `Why? ${name} gets these words`, kind: 'long', must: true }], send: `Send it back to ${name}`, save: v => decide(id, false, v.why.trim().slice(0, 400), seen.get(id)), then: () => APP.back() })}</div>` };
});
APP.verbs['setup-yesgo'] = async id => { if (await APP.change(() => decide(id, true, '', seen.get(id)), { stay: true })) APP.back(); };
APP.saves('setup-yesgo');
// What waits is not among the things the app reads at the start. An admin's first page asks for it, and again after five minutes: the minute's own look does not bring it.
let askedAt = 0, asking = false; const sign = () => JSON.stringify(list().map(c => [c.id, c.fields]));
const lookFor = () => { if (DEMO || asking || Date.now() - askedAt < 3e5) return; asking = true; const was = sign(); DB.publicChanges().catch(e => console.warn('changes that wait:', e?.message || e)).then(() => { asking = false; askedAt = Date.now(); if (sign() !== was) M.refresh('fetched'); }); };
// On an admin's first page: one job, however many wait, with what it is about on the paper beside it, where a press on a line opens that change at once, as in Setup; a phone has no room for a list there, and “See them” opens it. Positions alone are no job: they have a line of their own under the name.
const sheet = (head, html) => `<div class="sheet"><div class="paper"><div class="band quiet"><span>${esc(head)}</span></div><div class="words">${html}</div></div></div>`;
APP.extra.push(() => { if (M.admin()) lookFor(); const l = M.admin() ? list() : [], r = M.admin() ? readyOnes() : []; if (!l.length && !r.length) return [];
  const c = l[0], k = toPublish(), n = l.length + r.length + k, sent = waitingChanges().filter(x => x.kind === 'position'), whose = M.list([...new Set([...l, ...(k ? sent : [])].map(by).concat(r.filter(i => i.owner_id).map(i => M.nameOfId(i.owner_id))))]);      // the number is that of the page it opens, positions too
  if (!l.length && n === 1) return [{ id: `yes:${r[0].id}`, title: `${r[0].name} for ${prepYear()}: yes or no?`, say: `${whose || 'Its owner'} marked it as ready`, until: null, label: 'Look at it', press: readyPress() }];
  return [n === 1 ? { id: `yes:${c.id}`, title: `${what(c)} of ${of(c)}: yes or no?`, say: `${by(c)} changed ${them(c)}`, until: null, label: 'Look at it', press: ['leaf', 'setup-yes', c.id], paper: sheet(`${by(c)} wants`, keys(c).map(x => words(x, c.fields[x])).join('')) }
    : { id: 'yes', title: `${n} ${!r.length ? 'changes' : l.length || k ? 'things' : 'issues'} wait for your yes`, say: k > sent.length ? '' : `From ${whose || 'the team'}`, until: null, label: 'See them', press: ['to', '#setup/yes'], paper: APP.phone.matches ? '' : sheet('What waits', `<ul class="u-rows s2-waits">${all().slice(0, 4).map(([a, b, p]) => `<li><button type="button" ${K.does(...p)}><b>${esc(a)}</b><span>${esc(b)}</span>${K.line('next', 24)}</button></li>`).join('')}</ul>`) }]; });
