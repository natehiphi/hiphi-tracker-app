// Next Up 2: getting the issues ready for the next session (R-451, home-43). Between two sessions Big Picture has one line for each issue: who owns it and what is still missing.
// The steps, who may do them and what is saved are Staff v6's (staff6/prep.js: issues, one part at a time; Mark ready is prep_state). Approving is in Setup. The step about the public page is left out (R-449).
import * as M from './m.js';
import * as C from './count.js';
import * as U from './ui.js';
import * as A from './act.js';
import { change } from './issuework.js';
import { S, DB, DEMO, heldFor } from '../staff6/data.js';
import { prepYear as next } from './data2.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
const { esc, does, line } = K, SHOWN = 8, iso = () => new Date().toISOString(), short = (t, n = 90) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')}…` : s; };
const live = () => (S.issues || []).filter(i => !i.archived_at && i.published_at), one = id => (S.issues || []).find(i => i.id === id), owner = i => i.owner_id ? M.nameOfId(i.owner_id) : '';
const helps = i => (S.issueHelpers || []).some(h => h.issue_id === i.id && h.advocate_id === M.meId()), owns = i => i.owner_id === M.meId(), works = i => M.admin() || owns(i) || helps(i), marks = i => M.admin() || owns(i);
const points = i => i.talking_points || [];
const KEEP = { keep: 'Keep it', merge: 'Join it with another', retire: 'Put it away' };
/** the five steps: what it is called when it is missing, whether it is done, what stands there */
const STEPS = [
  { key: 'wording', name: 'Name and description', miss: 'a look at its words', done: i => !!i.wording_checked_at, now: i => i.wording_checked_at ? 'Checked' : 'Not checked yet' },
  { key: 'goal', name: 'Our goal', miss: 'a goal', done: i => !!(i.goal || '').trim(), now: i => i.goal ? short(i.goal) : 'Not written yet' },
  { key: 'points', name: 'Talking points', miss: 'talking points', done: i => points(i).length >= 3, now: i => points(i).length ? `${points(i).length} of at least 3` : 'None yet' },
  { key: 'top', name: 'A top issue?', miss: 'top issue or not', done: i => !!i.top_pick, now: i => i.top_pick === 'yes' ? 'Yes' : i.top_pick === 'no' ? 'No' : 'Not answered yet' },
  { key: 'plan', name: 'Keep it, join it or put it away', miss: 'keep it, join it or put it away', done: i => !!i.proposal, now: i => i.proposal === 'merge' ? `Join it with ${one(i.proposal_into)?.name || 'another issue'}` : KEEP[i.proposal] || 'Not answered yet' }];
const stateOf = i => /^(approved|ready|sent_back)$/.test(i.prep_state || '') ? i.prep_state : STEPS.some(s => s.done(i)) ? 'started' : 'todo', ORDER = { sent_back: 0, started: 1, todo: 2, ready: 3, approved: 4 }, by = i => i.prep_by ? M.nameOfId(i.prep_by) : 'an admin';
const missing = i => STEPS.filter(s => !s.done(i)), says = i => { const k = stateOf(i), m = missing(i); return k === 'approved' ? 'Ready' : k === 'ready' ? 'Waits for an admin’s yes' : k === 'sent_back' ? `Sent back by ${by(i)}` : m.length === STEPS.length ? 'Not started' : m.length ? `Missing: ${M.list(m.map(s => s.miss))}` : 'All there, not marked ready'; };
const sorted = l => l.slice().sort((a, b) => ORDER[stateOf(a)] - ORDER[stateOf(b)] || a.name.localeCompare(b.name));
const rows = l => `<ul class="u-rows picture-bills prep-rows">${l.map(i => `<li data-i="${esc(i.slug || i.id)}"><button type="button" ${does('leaf', 'prep', i.id)}><b>${esc(i.name)}</b><span>${owner(i) ? `<strong>${esc(owns(i) ? 'You' : owner(i))}</strong>. ` : '<strong>No owner</strong>. '}${esc(says(i))}</span>${line('next', 24)}</button></li>`).join('')}</ul>`;
const mine = who => sorted(live().filter(i => who !== 'me' || owns(i) || helps(i)));
/** ready(who): the lines for Big Picture; '' when there is no issue */
export const ready = who => { const l = mine(who), n = l.filter(i => /^(ready|approved)$/.test(stateOf(i))).length, due = S.issuePrep?.due; if (!l.length) return ''; return `<p class="prep-say">${n} of ${l.length} ${l.length === 1 ? 'issue is' : 'issues are'} ready for ${next()}${due ? `. ${M.toT(`${due}T23:59:00-10:00`) < M.now() ? 'They were due' : 'Due'} ${esc(M.date(M.toT(`${due}T12:00:00-10:00`)))}` : ''}.</p>${rows(l.slice(0, SHOWN))}${l.length > SHOWN ? `<button type="button" class="picture-go picture-more" ${does('leaf', 'prep-all', who)}>See all ${l.length}</button>` : ''}`; };
// Between two sessions this is the work there is: one line on the first page and in "With you", for whoever owns issues that are not ready (round 1: "Nothing due" while 5 of 10 were late).
(APP.extra ||= []).push(() => { if (C.season().key !== 'between') return []; const l = live().filter(i => owns(i) && !/^(ready|approved)$/.test(stateOf(i))), due = S.issuePrep?.due, t = due && M.toT(`${due}T12:00:00-10:00`); if (!l.length) return [];
  return [{ id: 'prep', aside: true, title: `${l.length} of your issues still ${l.length === 1 ? 'needs' : 'need'} something`, say: due ? `${t < M.now() ? 'Due since' : 'Due'} ${M.date(t)}` : `To be ready for ${next()}`, label: 'See them', press: ['leaf', 'prep-all', 'me'] }]; });
U.panel('prep-all', who => { const l = mine(who); return { title: 'Getting ready', sub: `${l.length} ${l.length === 1 ? 'issue' : 'issues'}`, html: rows(l) }; });

// ---------- one issue ----------
U.panel('prep', id => { const i = one(id); if (!i) return { title: 'This issue is not here', html: '' }; const k = stateOf(i), can = works(i), m = missing(i);
  return { title: i.name, sub: `${owner(i) ? `${owns(i) ? 'Yours' : `${owner(i)}’s`}` : 'No owner'}. ${says(i)}`, html: `${k === 'sent_back' && i.prep_note ? `<blockquote class="nudge-words">${esc(i.prep_note)}</blockquote>` : ''}<ul class="u-rows moved-list">${STEPS.map(s => `<li${s.done(i) ? '' : ' class="u-new"'}>${can ? `<button type="button" ${does('leaf', 'prep-step', `${id}|${s.key}`)}>` : '<div class="prep-still">'}<b>${s.name}</b><span>${esc(s.now(i))}</span>${can ? `${line('next', 24)}</button>` : '</div>'}</li>`).join('')}</ul>`,
    foot: !marks(i) || k === 'approved' ? '' : k === 'ready' ? `<button type="button" class="btn second" ${does('prep-mark', id, 'todo')}>Take back “ready”</button>` : m.length ? '' : `<button type="button" class="btn main" ${does('prep-mark', id, 'ready')}>Mark ready${line('next', 28)}</button>` }; });
// Several people get one issue ready, so nothing is written over: the row is read again first, and what a teammate changed meanwhile stops the save, here and for Undo (issuework.js).
const stop = m => { throw Object.assign(new Error(m), { plain: true }); }, same = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
const put = change;
// What stood in the box when somebody began to write. The page reads anew by itself meanwhile, and their words stay: only against this can be seen that a teammate changed it.
const base = new Map(), began = (arg, key, v) => { if (K.drafts[`f:prep:${arg}:${key}`] == null || !base.has(arg)) base.set(arg, v); return v; };
// The tracker keeps one waiting list for an issue, and a new one takes its place. So whoever writes the points sees the list that waits, and it goes along with theirs.
const waits = i => heldFor('issue', i.id)?.fields?.talking_points || null, inBox = i => (!M.admin() && waits(i)) || points(i);
const CHANGED = i => `${i.name}: somebody changed this a moment ago. Your words are still in the box, and nothing was saved.`;
const savePoints = async (i, text, arg) => { const shown = base.get(arg);
  const l = text.split('\n').map(x => A.okina(x.trim())).filter(Boolean), { most, long } = A.POINTS, over = l.findIndex(x => x.length > long);
  if (l.length > most) stop(`${most} talking points at most. There are ${l.length} here.`); if (over >= 0) stop(`Point ${over + 1} is too long: ${l[over].length} letters. ${long} at most.`);
  if (!DEMO) await DB.publicChanges().catch(() => {}); const w = waits(i);
  if (w && M.admin()) stop('A teammate’s change to these points waits for your yes, in Staff\u00a0v6. Answer it first, or it would be lost.');
  if (!same(w || points(i), shown)) stop(w ? `A teammate’s points wait for an admin’s yes since you began. They are: ${w.join(' / ')}` : CHANGED(i));
  if (w && same(w, l)) return null; if (w && same(points(i), l)) stop('These are the points as they are now. What waits stays until an admin answers it.');
  return put(i, { talking_points: l, talking_points_edited_at: iso() }, `${i.name}: the talking points are saved`); };
APP.saves('prep-mark'); APP.verbs['prep-mark'] = async (id, to) => { const i = one(id); if (i && await APP.change(() => put(i, { prep_state: to }, to === 'ready' ? `${i.name} is marked ready` : `${i.name} is not marked ready any more`), { stay: true })) APP.redraw(); };
APP.saves('prep-look'); APP.verbs['prep-look'] = async id => { const i = one(id); if (i && await APP.change(() => put(i, { wording_checked_at: iso() }, `${i.name}: its words are checked`), { stay: true })) APP.back(); };
U.panel('prep-step', arg => { const [id, key] = String(arg || '').split('|'), i = one(id), s = STEPS.find(x => x.key === key); if (!i || !s) return { title: 'This issue is not here', html: '' }; const f = o => U.form(`prep:${arg}`, { send: 'Save', then: () => APP.back(), ...o });
  return { title: s.name, sub: i.name, html: key === 'wording' ? `<p><b>${esc(i.name)}</b></p><p class="prep-text">${esc(i.description || 'No description yet.')}</p><p>Do these words still say it right? They are changed on the issue’s own page.</p><button type="button" class="btn main" ${does('prep-look', id)}>They are right${line('next', 28)}</button>`
    : key === 'goal' ? f({ ask: [{ key: 'goal', label: `What do we want to reach in ${next()}?`, kind: 'long', value: began(arg, 'goal', i.goal || ''), note: 'One or two sentences. Only staff see it.' }], save: v => { const g = v.goal.trim(); if (g.length > 600) stop(`The goal is too long: ${g.length} letters. 600 at most.`); if ((i.goal || '') !== base.get(arg)) stop(CHANGED(i)); return put(i, { goal: g || null }, `${i.name}: the goal is saved`); } })
      : key === 'points' ? f({ ask: [{ key: 'points', label: 'Talking points, one on each line', kind: 'long', value: began(arg, 'points', inBox(i).slice()).join('\n'), note: `Three to five, of ${A.POINTS.long} letters at most. ${!M.admin() && waits(i) ? 'These wait for an admin’s yes.' : 'You write them; nothing is filled in for you.'}` }], save: v => savePoints(i, v.points, arg) })
        : key === 'top' ? f({ ask: [{ key: 'top', label: `Should we lead with it in ${next()}?`, kind: 'one', options: [['yes', 'Yes'], ['no', 'No']], value: i.top_pick || '', must: true, note: 'An admin confirms it.' }], save: v => put(i, { top_pick: v.top }, `${i.name}: ${v.top === 'yes' ? 'a top issue' : 'not a top issue'}`) })
          : f({ ask: [{ key: 'plan', label: `What happens to it in ${next()}?`, kind: 'one', options: Object.entries(KEEP), value: i.proposal || '', must: true, note: 'Nothing changes until an admin says yes.' }, { key: 'into', label: 'If it is joined, with which? That one stays', kind: 'one', options: [['', 'Not joined'], ...live().filter(x => x.id !== i.id).sort((a, b) => a.name.localeCompare(b.name)).map(x => [x.id, x.name])], value: i.proposal_into || '' }],
            save: v => { if (v.plan === 'merge' && !v.into) throw Object.assign(new Error('Choose the issue it is joined with.'), { plain: true }); return put(i, { proposal: v.plan, proposal_into: v.plan === 'merge' ? v.into : null }, `${i.name}: ${KEEP[v.plan].toLowerCase()}`); } }) }; });
