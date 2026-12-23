// Next Up: new bills, one at a time. Three answers: monitor it, work on it, not for us. The queue is the tracker's own (DB.triageQueue): the bills whose words match one of
// our coalitions, for an admin all of them, for somebody who runs a coalition its own. It is read once, a moment after the page is up, and again when it runs low.
import { S, DB, DEMO } from '../staff6/data.js';
import { suggestIssue } from '../staff6/suggest_issue.js';
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { spaced } from './build.js';
import { saveStore, store } from './keep.js';
const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s);

let cap = 0, rows = null, reading = false, failed = false, sorting = false, last = null, cameBack = false; const done = [];
const camps = () => (S.campaigns || []).filter(c => c.owner_id === S.me?.id && (c.keywords || []).length).map(c => c.id), may = () => M.admin() || camps().length > 0;
const ours = r => (S.bills || []).some(b => b.id === r.id && b.tracked !== false), left = () => (rows || []).filter(r => !ours(r) && !done.some(d => d.id === r.id));
export async function load() {
  if (reading || !may()) return; if (M.state().over) { rows = []; return count(); }                      // the session is over: what nobody sorted then is not new
  reading = true; failed = false;
  try { const seen = new Set(), got = await Promise.all(M.admin() ? [DB.triageQueue(null, true)] : camps().map(id => DB.triageQueue(id, true))); rows = got.flat().filter(r => r && !seen.has(r.id) && seen.add(r.id)); if (DEMO) { const day = store.queue[S.me.id] = store.queue[S.me.id] || rows.filter((r, i) => i % Math.ceil(rows.length / 12) === 0).map(r => r.id); rows = rows.filter(r => day.includes(r.id) && !store.sorted[r.id]); }      // a dozen, and the same dozen all day
    cap = rows.length >= 400 && M.admin() ? Number((await DB.triageCounts()).suggested) - rows.length : 0; } catch (e) { console.warn('new bills', e?.message || e); failed = true; }
  reading = false; count(); M.refresh('fetched');
}
const count = () => { APP.sortMany = cap > 0; APP.toSort = left().length + Math.max(0, cap); };
// Whole sentences where they fit; anything left out is one press away.
const cut = (t, n) => { if (t.length <= n + 20) return t; const i = t.slice(0, n).lastIndexOf('. '); return i > n * .4 ? t.slice(0, i + 1) : t.slice(0, n).replace(/[\s,;.]*\S*$/, '') + ' …'; };
let fullOf = null;
const keyOf = r => spaced(r.bill_number), name = r => M.titled(r), about = r => r.description && r.description !== r.title ? r.description : '', where = r => r.introduced_at ? `Introduced ${M.date(M.toT(r.introduced_at))}` : '';
const known = r => { let i = null; try { i = suggestIssue(r, { issues: S.issues, billIssues: S.billIssues, lookalikeId: r.lookalike?.id || r.lookalike || null }); } catch { /* no guess is fine */ } const id = i?.issue?.id ?? i?.id ?? i?.issue_id ?? null; return { campaignId: (r.matches || [])[0]?.campaign_id || null, issueId: id, issueVia: 'suggested' }; };

// ---------- the three answers ----------
const SAY = { watch: 'we monitor it', work: 'on our list', skip: 'not for us' };
async function choose(id, choice) {
  const r = rows.find(x => String(x.id) === String(id)); if (!r) return null; const n = keyOf(r);
  if (choice === 'skip') await DB.triageSkip(r); else await DB.triageTrackTeam(r, { position: choice === 'watch' ? 'monitor' : null, ...known(r) });
  done.push({ id: r.id, choice }); if (DEMO) { store.sorted[r.id] = choice; if (choice !== 'skip') store.added[r.id] = 1; } saveStore(); count();
  return { fresh: r.id, bill: n, sorted: true, on: `t:${r.id}`, say: `${n}, ${SAY[choice]}`, back: async () => {
    if (choice === 'skip') await DB.triageUndo(r); else { const u = await DB.triageTrackTeamUndo(r); if (u && u.undone === false) throw Object.assign(new Error(`${n} has changed since. It stays on the list.`), { plain: true }); }
    done.splice(done.findIndex(d => d.id === r.id), 1); delete store.sorted[r.id]; delete store.added[r.id]; saveStore(); count(); } };
}

// ---------- the panel ----------
const CHOICE = [['watch', 'Monitor it', 'sea', 'no letter'], ['work', 'Work on it', 'today'], ['skip', 'Not for us', 'p-still']];
// The answers and the count stand on the foot of the leaf at a fixed size; only the words above them change.
const tally = () => { const e = M.logOf().filter(x => x.sorted && x.fresh).pop(), n = APP.toSort; return `<div class="p-tally">${n ? `<p><strong>${n}</strong> to go</p>` : ''}${e && M.canUndo(e) ? `<p class="p-said">${K.tick(24)}${esc(e.say)}</p><button type="button" class="p-put" ${does('putback', e.n)}>${line('back', 24)}<span>Put it back</span></button>` : ''}</div>`; };
K.place('sort', () => {
  // Chosen to work on: it is on the list, so it gets its position and its lead here, before the next one.
  const b = K.placing && M.bill(K.placing); if (b) return { title: esc(b.name), tone: 'today', after: K.fit(['t6', 't5b', 't5', 't4'], 3), sub: `<span class="p-when">On our list, <b class="num">${esc(b.number)}</b></span>`, html: `<div class="p-top">${K.choices(K.placing, true, true)}</div><div class="p-foot"><button type="button" class="btn main" ${does('sortnext')}>${left().length ? 'Next bill' : 'Done'}${line('next', 28)}</button></div>${b.position == null && !b.leads.length ? tally() : ''}` };
  const r = left()[0]; if (!r) { const n = done.length; return { title: reading || (!rows && !failed && may()) ? 'Looking for new bills' : failed ? 'The new bills did not load' : n ? 'All sorted' : 'No new bills to sort', tone: n ? 'leaf' : 'stopped', sub: failed ? 'Close this and open it again in a minute.' : n ? `You sorted ${n}.` : reading ? '' : 'Bills that match our words show up here as they are introduced. For any other bill, search its number and add it.', after: null, html: `<div class="p-top">${tally()}</div>` }; }
  const u = K.readUrl ? K.readUrl(r) : '', why = [...new Set((r.matches || []).flatMap(m => m.terms || []))].slice(0, 3);
  // The Legislature's own words can stop part way: then they end in dots.
  const raw = about(r), all = !raw || /[.!?…]$/.test(raw.trim()) ? raw : `${raw.trim().length > 390 ? raw.trim().replace(/\s+\S*$/, '') : raw.trim()} …`, most = APP.phone.matches ? 190 : 300, brief = cut(all, most), open = fullOf === r.id;
  return { title: `${esc(name(r))}, <span class="nb">${esc(keyOf(r))}</span>`, tone: 'none', sub: `${esc(open ? all : brief)}${brief !== all ? ` <button type="button" class="p-full" aria-expanded="${open}" ${does('sortfull', r.id)}>${open ? 'Show less' : 'Read all of it'}</button>` : ''}<br><span class="p-facts">${where(r) ? `<span>${esc(where(r))}</span>` : ''}${u ? `<a class="p-go" href="${esc(u)}" target="_blank" rel="noopener"><b>Read the bill</b><span class="sr">, opens in a new tab</span></a>` : ''}</span>${why.length ? `<br><span class="p-why">Came up because it mentions ${esc(M.list(why))}</span>` : ''}`,
    html: `<div class="p-three">${CHOICE.map(([k, t, c, small], i) => `<button type="button" class="${c}${small ? ' p-monitor' : ''}" ${does('sort', r.id, k)}>${small ? `<span><b class="p-big">${t}</b><small>${small}</small></span>` : `<b class="p-big">${t}</b>`}<kbd aria-hidden="true">${i + 1}</kbd></button>`).join('')}</div>${tally()}`,
    after: el => { K.fit(['t6', 't5b', 't5', 't4'], 3)(el); if (last && last !== r.id && !APP.calm.matches) [$('#leaf-title'), $('.leaf-sub', el)].forEach((x, i) => x && x.animate([{ opacity: 0, transform: `translateX(${cameBack ? -48 : 48}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * 40, easing: APP.EASE, fill: 'backwards' })); last = r.id; cameBack = false; } };
});
Object.assign(APP.verbs, {
  sort: async (id, choice) => { sorting = true; const r = left()[0], n = r && keyOf(r), e = await K.stay(() => choose(id, choice)); sorting = false; if (e && choice === 'work') { K.placing = n; APP.redraw(); $('#leaf-title').focus({ preventScroll: true }); } if (left().length < 5 && rows && rows.length >= 400) load(); },
  sortnext: () => { K.placing = null; if (!left().length) return APP.close(); APP.redraw(); $('#leaf-title').focus({ preventScroll: true }); },
  sortfull: id => { fullOf = String(fullOf) === String(id) ? null : (left()[0] || {}).id; APP.redraw(); const b = $('.p-full'); if (b) b.focus({ preventScroll: true }); },
  putback: async n => { cameBack = true; K.placing = null; await APP.undo(n); $('#leaf-title')?.focus({ preventScroll: true }); },
});
