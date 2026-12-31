// Positions to publish (R-438; Nate, 22 Dec 2026: Kris can publish positions too). A person comes here to decide whether the public reads our changed side on a bill.
// When a teammate changes our position on a bill the public sees, the public keeps reading the old one until somebody who may approve publishes it. The database does the holding
// (public_position_follow, 204) and the publishing (publish_position, decide_public_change; docs/requests/R-438/sql/04_publish_position.sql in the backend lets the approver do both).
// Neither can be taken back there: a published side is changed again on the bill, and a change that was sent back is changed again by whoever made it. So no Undo is offered here, and the page says so.
import { S as db, DEMO, publicPositionPending, isLiveBill, barDone, barMet, practiceKept } from '../staff6/data.js';
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { can } from './can.js';
import { saveStore } from './keep.js';
import './places.js';                                                                   // it sets K.place, K.open and K.drafts

const { esc, does, line } = K, stop = say => { throw Object.assign(new Error(say), { plain: true }); };
// The public page's own words for each side (pub/kernel.js posInfo; "HIPHI is watching it" is pub/bill.js).
const READS = { strongly_support: 'HIPHI strongly supports', support: 'HIPHI supports', support_amend: 'HIPHI supports with changes', neutral: 'HIPHI has comments', oppose: 'HIPHI opposes', strongly_oppose: 'HIPHI strongly opposes', monitor: 'HIPHI is watching it' };
const reads = p => READS[p] || 'No side from HIPHI';
const decides = a => !!a && a.is_active !== false && !!(a.is_admin || a.can_approve);
export const may = () => can.positions && decides(db.me);
const deciders = () => M.list((db.advocates || []).filter(a => decides(a) && a.id !== db.me?.id).map(a => M.nameOfId(a.id)), 'or') || 'an admin';

// ---------- what waits ----------
// rows: what the tracker keeps of each change. The newest one that speaks of the side the bill has now.
let sent = [], readAt = 0, reading = false, unread = false;
const mineOf = id => (db.publicChanges || []).concat(sent).filter(x => x.kind === 'position' && x.target_id === id);
const waiting = id => mineOf(id).find(x => x.status === 'waiting') || null;
const sentBack = r => mineOf(r.id).filter(x => x.status === 'sent_back' && (x.fields?.position ?? null) === (r.position ?? null)).sort((a, b) => String(b.decided_at).localeCompare(String(a.decided_at)))[0] || null;
// What the public page needs before it can show a side (R-398): a short name, a summary and three talking points.
const lacks = r => { const next = { ...r, public_position: r.position ?? null }; if (barMet(next)) return ''; const d = barDone(next), n = 3 - d.points;
  return M.list([!d.nickname && 'a short name', !d.public_summary && 'a summary', n > 0 && (n === 3 ? '3 talking points' : `${n} more talking point${n > 1 ? 's' : ''}`)].filter(Boolean)); };
const item = b => { const r = b.raw, w = waiting(r.id), back = w ? null : sentBack(r); return { b, r, n: b.number, now: r.public_position ?? null, next: r.position ?? null, w, back, by: w ? w.proposed_by : r.position_changed_by ?? null, at: w ? w.proposed_at : null, lacks: lacks(r) }; };
const soonest = x => (x.b.stage === 'stopped' ? 1e9 : 0) + (M.hearingsOf(x.n)[0]?.at ?? 1e8);
const order = (a, b) => soonest(a) - soonest(b) || a.n.localeCompare(b.n, 'en', { numeric: true });
export const list = () => { if (!can.positions) return []; file(); return M.bills().filter(b => publicPositionPending(b.raw)).map(item).sort(order); };
const toDo = () => list().filter(x => !x.back);

// ---------- the practice copy: what the database does by itself on the real tracker ----------
const now = () => new Date().toISOString();
function file() {
  if (!DEMO) return;
  for (const b of db.bills || []) {
    const w = waiting(b.id); if (!isLiveBill(b)) continue;
    if (!publicPositionPending(b)) { if (w) Object.assign(w, { status: 'withdrawn', decided_at: now() }); continue; }
    const by = (db.advocates || []).find(a => a.id === b.position_changed_by), pos = b.position ?? null; if (w && w.fields.position === pos) continue;
    if (w) Object.assign(w, { fields: { position: pos }, proposed_by: by?.id ?? w.proposed_by, proposed_at: now() });
    else if (by && !by.is_admin && !lacks(b) && !sentBack(b)) (db.publicChanges ||= []).unshift(row(b, by.id, now()));
  }
}
const row = (b, by, at) => ({ id: `pc-next-${b.id}-${Date.parse(at)}`, kind: 'position', target_id: b.id, fields: { position: b.position ?? null }, before: { position: b.public_position ?? null }, proposed_by: by, proposed_at: at, status: 'waiting', decided_by: null, decided_at: null, note: null });
/** Two samples to try it on. Only what the public reads is made different: our own side stays as it is in the sample bills, so nobody's jobs change. The practice weeks have their own story and get none. */
export function practicePositions() {
  if (!DEMO || !can.positions || practiceKept() || window.HIPHI_WEEK) return;
  [['HB108', 'neutral', 'RK', 21], ['HB2121', 'support', 'KV', 3]].forEach(([n, was, ini, h]) => { const b = db.bills.filter(x => x.bill_number === n).sort((x, y) => y.session_year - x.session_year)[0], a = db.advocates.find(x => x.initials === ini);
    if (!b || !a || !isLiveBill(b) || b.public_position !== b.position || lacks(b)) return; b.public_position = was; (db.publicChanges ||= []).push(row(b, a.id, new Date(Date.now() - h * 36e5).toISOString())); });
}

// ---------- the real tracker ----------
const COLS = 'id,position,public_position,is_public,tracked,nickname,public_summary,talking_points', got = r => { if (r.error) throw r.error; return r.data; }, rowsOf = () => db.supa.from('public_changes').select('*').eq('kind', 'position');
const keep = (ids, rows) => { const other = x => !(x.kind === 'position' && ids(x.target_id)); db.publicChanges = (db.publicChanges || []).filter(other).concat(rows.filter(x => x.status === 'waiting')); sent = sent.filter(other).concat(rows.filter(x => x.status !== 'waiting')); };
const take = l => l.forEach(x => { const b = db.bills.find(y => y.id === x.id); if (b) Object.assign(b, x); });
/** One bill, read again before anything is done to it: what a teammate did meanwhile stands. */
async function again(id) {
  if (DEMO) return; const [b, rows] = await Promise.all([db.supa.from('bills').select(COLS).eq('id', id).maybeSingle().then(got), rowsOf().eq('target_id', id).in('status', ['waiting', 'sent_back']).order('proposed_at', { ascending: false }).limit(10).then(got)]);
  if (b) take([b]); keep(x => x === id, rows || []);
}
/** Opening the panel reads what waits, and what was sent back since: the page's own look once a minute does not bring these. */
async function read() {
  if (DEMO || reading || Date.now() - readAt < 20e3) return; reading = true; const was = JSON.stringify(list().map(x => [x.n, x.now, x.next, x.w?.id, x.back?.id])) + unread;
  try {
    const [w, s] = await Promise.all([rowsOf().eq('status', 'waiting').order('proposed_at', { ascending: false }).limit(300).then(got), rowsOf().eq('status', 'sent_back').gte('decided_at', new Date(Date.now() - 120 * 864e5).toISOString()).order('decided_at', { ascending: false }).limit(300).then(got)]);
    const ids = [...new Set(w.concat(s).map(x => x.target_id))].filter(id => db.bills.some(b => b.id === id)); for (let i = 0; i < ids.length; i += 100) take(await db.supa.from('bills').select(COLS).in('id', ids.slice(i, i + 100)).then(got));
    keep(() => true, w.concat(s)); unread = false;
  } catch (e) { console.warn('positions to publish:', e?.message || e); unread = true; }
  reading = false; readAt = Date.now(); if (JSON.stringify(list().map(x => [x.n, x.now, x.next, x.w?.id, x.back?.id])) + unread !== was) M.refresh('fetched');
}

// ---------- the two answers ----------
// A bill that was just decided keeps its place in the open panel, with what was done where its buttons stood. Otherwise the next bill slides up, and a second press on the same spot publishes that one too:
// it did, up to a second later (24 Dec 2026), and there is no Undo. K.open forgets it when the panel closes.
const decided = new Map(), keepPlace = (x, how) => { decided.set(x.n, { ...x, how }); K.open.add('posdid:' + x.n); }, stays = n => K.open.has('posdid:' + n) ? decided.get(n) : null;
const find = n => list().find(x => x.n === n), gone = n => stop(`${n} was settled a moment ago. Nothing more was changed.`), moved = n => stop(`${n}: our position was changed again a moment ago. Look at it before you decide.`);
async function publish(n, seen) {
  const b = M.bill(n), id = b.raw.id; await again(id); const x = find(n); if (!x) gone(n); if ((x.next ?? '') !== (seen || '')) moved(n); if (x.lacks) stop(`${n} still needs ${x.lacks} before the public can read our position.`);
  if (DEMO) { Object.assign(x.r, { public_position: x.next, public_published_at: now(), public_published_by: db.me.id }); if (x.w) Object.assign(x.w, { status: 'approved', decided_by: db.me.id, decided_at: now() }); }
  else { got(await db.supa.rpc('publish_position', { p_bill: id, p_expected: x.next })); x.r.public_position = x.next; keep(y => y === id, []); await again(id).catch(e => console.warn('positions:', e?.message || e)); }
  keepPlace(x, { published: true }); saveStore(); return { bill: n, position: 'published', on: `public:${id}`, say: `Published. On ${n} the public now reads “${reads(x.next)}”` };
}
async function sendBack(n, seen) {
  const b = M.bill(n), id = b.raw.id, key = 'posback:' + n, note = String(K.drafts[key] || '').trim(); if (!note) stop('Write why first, so whoever changed it knows what to do.'); await again(id); const x = find(n); if (!x || !x.w) gone(n); if ((x.next ?? '') !== (seen || '')) moved(n);
  const done = { status: 'sent_back', decided_by: db.me.id, decided_at: now(), note }, w = x.w;
  if (!DEMO) { got(await db.supa.rpc('decide_public_change', { p_id: w.id, p_approve: false, p_note: note })); keep(y => y === id, [{ ...w, ...done }]); } else Object.assign(w, done);
  delete K.drafts[key]; K.open.delete(key); const who = w.proposed_by && w.proposed_by !== db.me.id ? ` to ${M.nameOfId(w.proposed_by)}` : ''; keepPlace(x, { back: note, to: who }); saveStore();
  return { bill: n, position: 'back', on: `public:${id}`, say: `${n} went back${who}. The public still reads “${reads(x.now)}”` };
}

// ---------- the panel ----------
const you = id => id === db.me?.id ? 'You' : M.nameOfId(id);
const said = x => { const h = M.hearingsOf(x.n)[0], by = x.w && x.by ? `${you(x.by)} changed it ${M.when(M.toT(x.at))}` : x.by ? `${you(x.by)} changed it` : 'Our position was changed'; return esc(h ? `${by}. Hearing ${M.when(h.at)}` : by); };
const pair = (x, a = 'The public reads now', b = 'It would read') => `<dl class="ps-pair"><div><dt>${a}</dt><dd>${esc(reads(x.now))}</dd></div><div class="ps-new"><dt>${b}</dt><dd>${esc(reads(x.next))}</dd></div></dl>`;
const stands = x => `The public keeps reading “${esc(reads(x.now))}”. The team’s position stays “${esc(M.POSITION[x.b.position])}” until somebody changes it on the bill.`;
const backBox = x => { const key = 'posback:' + x.n, who = x.by && x.by !== db.me.id ? M.nameOfId(x.by) : '', id = `ps-${esc(x.r.id)}`, text = K.drafts[key] || ''; return `<div class="ps-back"><label for="${id}">${who ? `Why? ${esc(who)} gets these words` : 'Why?'}</label><textarea id="${id}" rows="2" maxlength="500" aria-describedby="${id}-s" data-draft="${esc(key)}">${esc(text)}</textarea>
  <p id="${id}-s">${stands(x)} There is no Undo.</p><div class="ps-do"><button type="button" class="btn small main" ${does('posbackgo', x.n, x.next || '')}${text.trim() ? '' : ' disabled'}>Send back${who ? ` to ${esc(who)}` : ''}</button><button type="button" class="btn small second" ${does('posback', x.n)}>Cancel</button></div></div>`; };
document.addEventListener('input', ev => { const b = ev.target.closest?.('.ps-back'); if (b) b.querySelector('[data-do=posbackgo]').disabled = !ev.target.value.trim(); });
// The buttons say the same words on every bill, so a screen reader hears which bill, and what would be published.
const button = (x, kind, verb, words, more) => `<button type="button" class="btn small ${kind}" ${does(verb, x.n, x.next || '')} aria-label="${esc(`${words}, ${x.n}${more ? `, ${more}` : ''}`)}">${words}</button>`;
const answers = x => `<div class="ps-do">${x.lacks ? `<button type="button" class="btn small main" ${does('leaf', 'bill', x.n)} aria-label="${esc(`Open the bill, ${x.n}`)}">Open the bill</button>` : button(x, 'main', 'pubpos', 'Publish it', reads(x.next))}${x.w ? button(x, 'second', 'posback', 'Send it back') : ''}</div>`;
const done = x => x.how.published ? `${pair(x, 'The public read', 'The public reads now')}<p class="ps-did" tabindex="-1">${K.tick(24)}Published</p>` : `${pair(x)}<div class="ps-back"><p class="ps-did" tabindex="-1">${K.tick(24)}Sent back${esc(x.how.to)}</p><p class="ps-words">${esc(x.how.back)}</p><p>${stands(x)}</p></div>`;
const one = x => `<section class="ps-one" data-bill="${esc(x.n)}"><h2><button type="button" ${does('leaf', 'bill', x.n)}>${K.named(x.n)}${line('next', 22)}</button></h2><p class="ps-by">${said(x)}</p>${x.how ? done(x) : `${pair(x)}${x.lacks ? `<p class="ps-lacks">It cannot be published yet. The public page needs ${esc(x.lacks)} first.</p>` : ''}${x.w && K.open.has('posback:' + x.n) ? backBox(x) : answers(x)}`}</section>`;
const row2 = (x, ...say) => `<button type="button" class="p-one-said ot-row" ${does('leaf', 'bill', x.n)}><span class="ot-what"><b>${K.named(x.n)}</b>${say.map(t => `<span>${esc(t)}</span>`).join('')}</span>${line('next', 24)}</button>`;
const settled = x => row2(x, `${you(x.back.decided_by)} sent it back ${M.when(M.toT(x.back.decided_at))}${x.back.note ? `: “${x.back.note}”` : ''}`, `The public reads “${reads(x.now)}”`);
K.place('positions', first => {
  const all = list();
  if (!may()) { const own = all.filter(x => x.by === db.me?.id && !x.back); return { title: 'Positions to publish', tone: 'none', sub: `${esc(deciders())} can publish a changed position.`, html: own.length ? `<h2 class="p-h">You changed</h2><div class="p-said-list">${own.map(x => row2(x, `The public still reads “${reads(x.now)}”`, `Waiting: “${reads(x.next)}”`)).join('')}</div>` : '' }; }
  queueMicrotask(read); const wait = all.filter(x => !x.back), just = [...decided.keys()].filter(n => stays(n) && !wait.some(x => x.n === n)).map(stays), back = all.filter(x => x.back && !just.some(y => y.n === x.n));
  return { title: wait.length ? 'Positions to publish' : just.length ? 'All decided' : 'No position waits', tone: 'none', after: K.fit(['t5b', 't5', 't4'], 2),
    sub: wait.length ? 'Our position changed on these bills. The public page changes the moment you publish, and there is no Undo. To change it later, change our position on the bill.' : 'When a teammate changes our position on a bill the public can see, it waits here for a yes.',
    html: `${unread ? '<p class="ps-lacks">The newest changes could not be read just now. Close this and open it again in a minute.</p>' : ''}${wait.concat(just).sort((a, b) => (b.n === first) - (a.n === first) || order(a, b)).map(one).join('')}${back.length ? `<h2 class="p-h">Sent back</h2><div class="p-said-list">${back.map(settled).join('')}</div>` : ''}` };
});
Object.assign(APP.verbs, {
  pubpos: async (n, seen) => { if (await K.stay(() => publish(n, seen))) there(n); },
  posback: n => { const k = 'posback:' + n, on = !K.open.has(k); on ? K.open.add(k) : K.open.delete(k); K.again(on ? `[data-draft="${CSS.escape(k)}"]` : `[data-do=posback][data-a="${CSS.escape(n)}"]`); },
  posbackgo: async (n, seen) => { if (await K.stay(() => sendBack(n, seen))) there(n); },
});
// The keyboard stays on the bill that was decided, on the words that say so.
const there = n => { const e = APP.leafId === 'positions' && document.querySelector(`.ps-one[data-bill="${CSS.escape(n)}"] .ps-did`); if (e) e.focus({ preventScroll: true }); };

// ---------- where it is met ----------
/** The line on a bill's own page, for everybody: what the public still reads, and who it waits for. */
K.publicLine = n => {
  if (!can.positions) return ''; const x = find(n); if (!x) return ''; const still = `The public still reads “${esc(reads(x.now))}”.`;
  if (x.back) return `<p class="bp-public">${esc(you(x.back.decided_by))} sent this change back${x.back.note ? `: “${esc(x.back.note)}”` : '.'} ${still}</p>`;
  if (x.lacks) return `<p class="bp-public">${still} Before it can change, the public page needs ${esc(x.lacks)}.</p>`;
  return `<p class="bp-public">${still} ${may() ? `<button type="button" ${does('leaf', 'positions', n)}>Publish the change or send it back${line('next', 20)}</button>` : `The change waits for ${esc(deciders())}.`}</p>`;
};
APP.toPublish = () => may() ? toDo().length : 0;
// The tracker's message that a position waits opens nextup.html#public, and the same address works here (04_publish_position.sql).
APP.under.push({ id: 'positions', at: 'public', on: () => can.positions, name: 'Positions to publish', may, say: () => { const n = APP.toPublish(); return n ? `${n} ${n === 1 ? 'waits' : 'wait'} for a yes` : 'None waits now'; }, words: 'positions position publish public side support oppose changed waiting approve yes' });
