// My Plan (R-443): a coalition coordinator's own plan for the month. Three stages, six ideas each with the rest on tap, ideas of their own, their own numbers, and the
// year's goals. Any idea can be picked or taken out in any order. One thing is asked of everyone, every time, and it stands on every stage and at the end.
//   the page    the stage that is open, one row an idea, in its own colour (TONE); beside it the three stages with what is picked in each. The open one runs on into its own tab
//   the panel   the whole plan, to change, copy or print ('myplan'), and the paper it prints on
// A pick shows at once and is saved after. When a save fails the pick goes back and the page says so; words typed for a number are kept until they are saved.
// Who has this page is decided in can.js; what is read and saved, in keep.js.
import * as M from './m.js';
import * as time from './time.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { S, DEMO } from '../staff6/data.js';
import { plans, typed, mine, saveMine } from './keep.js';
import { can, planners, hasPlan } from './can.js';
import { nameOfId } from './build.js';
const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];

// Dates on picks and the month as a calendar are plan-dates.js. It is fetched where can.planDates is on, and after the first screen: with the switch off nothing asks for it
// nor changes. (When it is turned on for everybody: a plain import here, and its name on nextup2.html's list.) Until it is here, or when it does not come, D is these and says nothing.
const none = () => '', NONE = { stamp: () => 0, touch() {}, load: async () => {}, datesBetween: async () => [], among: () => [], words: none, setup() {}, view: () => 'list', toList() {}, settle() {}, renamed() {}, retry() {}, carry: (a, b) => { if (can.planDates) { (mine().planCarry ||= []).push([a, b]); saveMine(); } return 0; }, under: none, said: none, onDays: () => [], toggle: none, lead: none, chosen: () => false };
export let D = NONE; const datesIn = !can.planDates ? null : import('./plan-dates.js').then(m => { D = m; D.setup(forDates); if (APP.view === 'week' || APP.view === 'plan' || can.signups && APP.view === 'next-up') APP.redraw(); }).catch(e => console.warn('plan dates:', e?.message || e));

export const STAGES = [{ key: 'g', name: 'Get new sign-ups', short: 'Sign-ups' }, { key: 'r', name: 'Get them ready to act', short: 'Get ready' }, { key: 'e', name: 'Help them act', short: 'Act' }], TONE = ['today', 'later', 'far'], END = STAGES.length;
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const words = s => String(s).split(/\s+/).filter(Boolean).length, many = (n, one, more) => `${n} ${n === 1 ? one : more || one + 's'}`;
/** "2" beside an idea does not say 2 of what, and the box asks "How many times?": a number alone is read as "2 times", wherever a plan is shown. What is saved stays as it was typed, and words stay words */
export const times = v => /^\s*\d{1,3}\s*$/.test(v || '') ? many(+v, 'time') : v || '';
export const nb = s => esc(s).replace(/sign-ups?|must-do:?/gi, '<span class="nb">$&</span>');      // "sign-ups" and "must-do" are never broken at the hyphen

// ---------- the month: always its first day, as the database keeps it ----------
export const thisMonth = () => `${time.ymd(time.now()).slice(0, 7)}-01`, moved = (m, d) => { const n = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + d; return `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}-01`; };
const name = () => MONTHS[+month.slice(5, 7) - 1], year = () => month.slice(0, 4);
/** the month to build now, for somebody who has picked nothing yet: this one until the 15th, then the next. The admins' screen opens on it too (theirs.js). Whoever has a plan for this month still opens on that one: the month is in both titles */
export const monthToBuild = () => +time.ymd(time.now()).slice(8) <= 15 ? thisMonth() : moved(thisMonth(), 1);
// Where it opens: the month that was open last on this device, unless it is over; else this month if it has a plan; else the month to build now.
const firstMonth = () => { const now = thisMonth(), last = mine().planMonth; return last && last >= now ? last : plan.rows.some(r => r.month === now && !r.removed_at) ? now : monthToBuild(); };

// ---------- what is known ----------
let plan = null, state = 'none', whose = null, month = null, readAt = 0;                              // state: none, reading, ready, failed
let pos = 0, how = null, whole = false, adding = false, paper = false, ownFor = {}, fix = null; const more = new Set(), stay = new Set(), groups = new Set();         // pos: the stage that is open, or END. how: the idea whose steps are open. paper: the words to copy by hand. fix: the own idea that is being worded anew. stay: ideas taken out since the stage was opened; they keep their place, so that nothing else slides under the finger. groups: the headings under See more that are open
const idOf = r => r.idea_id || r.id, idea = id => plan.ideas.find(i => i.id === id), rowOf = id => plan.rows.find(r => r.month === month && idOf(r) === id);
// An idea of their own that is taken out stays in its month's list, with its words and its number, until the person removes it. A row is never deleted, so a removed one has a day in removed_at that no
// pick can have, and is out of sight on every device.
const REMOVED = '2000-01-01T00:00:00.000Z', gone = r => !!r.removed_at && r.removed_at < '2001';
const picked = r => !!r && !r.removed_at, live = () => plan.rows.filter(r => r.month === month && picked(r)), stageOf = r => r.idea_id ? idea(r.idea_id)?.stage : r.own_stage;
const cardOf = r => { const i = r.idea_id && idea(r.idea_id); return i ? { ...i, on: true, amount: r.amount || '' } : { id: r.id, own: true, on: picked(r), stage: r.own_stage, title: r.own_title, short: 'My own idea', builds: r.own_builds, amount: r.amount || '' }; };
const inOrder = l => l.slice().sort((a, b) => !!b.front - !!a.front || (a.sort || 0) - (b.sort || 0)), ideas = k => inOrder(plan.ideas.filter(i => i.stage === k));
const byAge = (a, b) => String(a.created_at || '~').localeCompare(String(b.created_at || '~')), owned = k => plan.rows.filter(r => r.month === month && !r.idea_id && r.own_stage === k && !gone(r)).sort(byAge).map(cardOf);
/** what is picked in a stage: the list's ideas in the list's order, then the person's own, oldest first */
const chosen = k => { const l = live().filter(r => stageOf(r) === k); return ideas(k).map(i => l.find(r => r.idea_id === i.id)).filter(Boolean).concat(l.filter(r => !r.idea_id).sort(byAge)).map(cardOf); };
/** the heading an idea stands under when the rest are asked for: a long list opens one heading at a time, so that nobody faces all of it. An idea with none comes before the headings. */
const groupOf = c => !c.own && !c.front && c.how?.group || '', groupKey = c => groupOf(c) && `${c.stage}|${groupOf(c)}`;
/** what can be picked: the first six, the rest when asked for, whatever is picked already or was just taken out, and their own. An idea that was retired shows only where it is in a plan. */
const cards = k => ideas(k).filter(i => picked(rowOf(i.id)) || stay.has(i.id) || i.active !== false && (i.front || more.has(k) && (!groupOf(i) || groups.has(groupKey(i))))).map(i => picked(rowOf(i.id)) ? cardOf(rowOf(i.id)) : i).concat(owned(k));
/** the goals and the must-do of the year that is open. A year that has none yet shows the next one's, else the last one's, and always by their own year. */
const ofYear = () => plan.years.find(y => !y.year || y.year >= +year()) || plan.years[plan.years.length - 1], goalYear = () => ofYear().year || year();
const total = () => live().filter(r => stageOf(r)).length, goal = k => ofYear().goals.find(g => g.key === k), builds = c => goal(c.builds) ? `Builds: ${goal(c.builds).name.toLowerCase()}` : '';
/** What Clear took out of this month and can be brought back, after a reload and on another device too. Clear marks its moment: removed_at ends on 999 millionths of a second there, and nowhere else. Such a set
 *  is what still has that moment, and any of it that was picked since and taken out again: what was made before it and went after it. The last one comes first; an earlier one is offered too if it was
 *  bigger. A set is offered until as much is picked anew. An idea taken out by itself is in no set: it stands in the list. */
const CLEARED = /\.\d{3}999(?=Z|\+)/, clearing = () => new Date().toISOString().replace('Z', '999Z');
const cleared = () => {
  const at = r => Date.parse(r.removed_at), out = plan.rows.filter(r => r.month === month && r.removed_at && !gone(r) && stageOf(r) && (was.get(r) || going.has(r))), sets = []; let most = total();
  [...new Set(out.filter(r => CLEARED.test(r.removed_at)).map(at))].sort((a, b) => b - a).forEach(t => { const l = out.filter(r => at(r) === t || at(r) > t && Date.parse(r.created_at) < t); if (l.length > most) { most = l.length; sets.push([t, l]); } }); return sets;
};
const perGoal = () => { const n = {}; STAGES.forEach(s => chosen(s.key).forEach(c => { n[c.builds] = (n[c.builds] || 0) + 1; })); return n; };
/** a goal in the same words on the page, on paper and in the copied text. The last two have room for what it says in brackets too: whom it is different for */
const inFull = g => [g.short, /\(.+\)$/.exec(g.full || '')?.[0]].filter(Boolean).join(' ');
/** picks that name no goal, which can be so for an own idea: said beside the goals, so that the picks add up */
const other = () => { const n = perGoal(); return total() - ofYear().goals.reduce((a, g) => a + (n[g.key] || 0), 0); };
const numberKey = r => `plan:${r.month}:${idOf(r)}`, ownKey = k => `plan:own:${k}`;
// What a number said where it is saved when the person began to type over it, and what was sent since. Kept with the words until they are saved. If something else is saved there by then, it is newer: it
// came from another device, and the words from here are not written over it.
const over = () => mine().planOver ||= {}, letGo = k => { typed(k, ''); delete over()[k]; saveMine(); };

// ---------- reading ----------
/** A plan that cannot be read never holds up the rest of Next Up: it is read when this page opens, and says so here. A row that is here already stays the same row, so that Undo and a save on its way still mean it.
 *  lost: the answer to a save was lost, and what is there is looked up. A number is then not sent again by itself: it waits for the connection or the next letter. */
async function load(quiet, lost) {
  const who = S.me?.id, from = tick; let newer = null; if (!quiet) state = 'reading'; readAt = Date.now();
  try {
    await datesIn; let slow = false; const dates = D.load().catch(e => console.warn('plan dates:', e?.message || e)), [p] = await Promise.all([plans.read(), Promise.race([dates, new Promise(ok => setTimeout(() => { slow = true; ok(); }, 1500))])]); if (who !== S.me?.id) return;
    const here = plan ? plan.rows : [], ours = r => going.has(r) || dirty.has(r) || (touched.get(r) || 0) > from, same = r => k => k.month === r.month && idOf(k) === idOf(r);      // ours: what is on its way from here, or was saved since the question was asked, is newer than what was read
    plan = { ...p, rows: p.rows.map(r => { const k = here.find(same(r)); if (k && ours(k)) return k; if (k && k.id !== r.id) D.renamed(k.id, r.id); const x = k ? Object.assign(k, r) : r; was.set(x, { ...r }); return x; }).concat(here.filter(k => ours(k) && !p.rows.some(same(k)))) };
    if (!month) { month = firstMonth(); pos = placed(); } state = 'ready'; finish(); dates.then(() => { if (who !== S.me?.id) return; if (slow) calm(); D.retry(); });      // dates that are slow to come do not hold up the plan
    Object.keys(mine().typed).forEach(k => { if (/^d:(own|owngoal|number|fix|fixgoal|pld|pls):/.test(k)) typed(k, ''); });      // until 24 December these were kept a second time, and never let go, so signing out asked about words that were saved
    // a number typed here and not saved, from before a reload or a save that failed. An emptied one counts too
    plan.rows.forEach(r => { const k = numberKey(r), o = over()[k], t = typed(k); if (!o || ours(r) || !picked(r)) return; if (t !== r.amount && o.includes(r.amount)) { r.amount = t; if (lost) stuck.add(r); else later(r); return; } letGo(k); stuck.delete(r); if (t !== r.amount) newer = [cardOf(r).title, t]; });
    if (lost) STAGES.forEach(({ key }, i) => { const t = typed(ownKey(key)); if (t && plan.rows.some(r => picked(r) && r.month === month && r.own_stage === key && r.own_title === t)) { typed(ownKey(key), ''); if (pos === i) adding = false; } });      // an own idea that was saved after all
  } catch (e) { console.warn('plan:', e?.message || e); if (!quiet) state = 'failed'; if (lost) return false; }
  if (quiet && !lost) calm(); else show(); if (newer) APP.tell(`${newer[0]}: this is the newer number, from your other device.${newer[1] ? ` Here it was “${newer[1]}”.` : ''}`); return true;
}

// ---------- saving ----------
const was = new WeakMap(), going = new Map(), dirty = new Map();                                         // was: a row as it is saved. going: its save on the way. dirty: a number that waits until the person stops typing
let tick = 0; const touched = new WeakMap(), touch = r => touched.set(r, ++tick);                            // when a row was last sent or answered, so that a reading that began before that does not undo it
/** Sends what changed, one save after another for the same row. If it fails, what changed goes back to how it is saved. A number is not taken back: its words stay in the box.
    An own idea that never got there is not on the list, since its words are back in their box, and nothing more is sent for it. */
function send(r, change) {
  touch(r); const picking = change.removed_at !== undefined; if (picking) D.touch(); const p = (going.get(r) || Promise.resolve()).catch(() => {}).then(() => gone(r) && !was.get(r) ? { ...r } : plans.save({ ...r }, change)).then(s => {
    was.set(r, { ...s }); if (r.idea_id && s.id !== r.id) { D.renamed(r.id, s.id); r.id = s.id; calm(); } if (picking && !change.removed_at) D.retry(); r.created_at = s.created_at; const k = numberKey(r); if (change.amount !== undefined && typed(k) === change.amount) letGo(k);
    if (change.amount === undefined && !over()[k] && (s.amount || '') !== (r.amount || '')) { r.amount = s.amount; calm(); }      // picked on another device already, with a number
  }, e => { const w = was.get(r); if (picking) D.touch(); if (change.removed_at !== undefined && r.removed_at === change.removed_at) r.removed_at = w ? w.removed_at : r.idea_id ? new Date().toISOString() : REMOVED; if (change.amount !== undefined) stuck.add(r); throw e; }).finally(() => { if (going.get(r) === p) going.delete(r); touch(r); if (pos === END) calm(); });
  going.set(r, p); return p;
}
const stuck = new Set();                                                                                 // numbers that could not be saved: tried again when the connection is back, or with the next letter typed
const failed = x => { show(); APP.trouble(x); };
const offline = () => { if (DEMO || navigator.onLine !== false) return false; APP.trouble({ unsent: true, plain: true }); return true; };      // a plan can be read offline, not changed
const flush = r => { if (!dirty.has(r)) return null; clearTimeout(dirty.get(r)); dirty.delete(r); stuck.delete(r); const o = over()[numberKey(r)], v = r.amount || ''; if (o && !o.includes(v)) { o.push(v); saveMine(); } return send(r, { amount: v }).catch(failed); };
const later = r => { clearTimeout(dirty.get(r)); dirty.set(r, setTimeout(() => flush(r), 700)); }, flushAll = () => [...dirty.keys()].forEach(flush);
addEventListener('pagehide', flushAll); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAll(); });
addEventListener('online', () => { if (stuck.size) load(true); });                                      // read first: another device may have saved a newer number meanwhile. What is still ours to save is then sent

// ---------- an own idea, worded anew ----------
// The words of a pick cannot be changed in the database: only its number, and that it was taken out. So the idea is saved anew, with its number, and then the old one is removed. What is written is kept by the
// old idea's id: { title, goal }, and from Save on { to, as }: the row it is saved as, and with which words. It is let go when the old one is removed. So a lost answer, a reload or a closed page between
// the two leaves neither the words nowhere nor the idea there twice: whenever the plan is read, what is half done is finished. both: the old one could not be removed, and the person has seen the two side by side.
const fixes = () => mine().planFix ||= {}, keepFix = (id, d) => { if (d) fixes()[id] = d; else delete fixes()[id]; saveMine(); }, rowBy = id => plan.rows.find(r => r.id === id);
const swaps = new Set(), waiting = new Set(), goalNow = k => ofYear().goals.some(g => g.key === k) ? k : '', brief = t => t.length > 44 ? `${t.slice(0, 42).trim()}…` : t;      // swaps: the old ideas whose new words are on their way. waiting: those whose Save waits for the save before it. goalNow: a goal that is one of the year's
/** Save was pressed for the words in fixes()[id]. One save at a time: while the idea itself, or its words before these, are still on their way, this one waits for the answer, with its box open. Cancel, or
 *  another letter, takes that Save back, so that nothing is saved that nobody pressed Save for. Taken out or cleared meanwhile, the idea keeps the words for its next Edit. If that
 *  save fails, the words go to where they can be sent from: see lost, and planadd */
function saveFix(id) {
  const r = rowBy(id), d = fixes()[id], here = fix === id, same = d && !d.to && d.title.trim() === r?.own_title && d.goal === goalNow(r.own_builds); if (!d || !picked(r) || same) { if (d && !d.to && (same || !r || gone(r))) keepFix(id, null); if (here) fix = null; show(); if (here) focusOn(['planedit', id]); return; }
  const t = d.title.trim(), g = d.goal; if (!t) return;
  if (!was.get(r)) { const on = going.get(r); if (on && !waiting.has(id)) { waiting.add(id); show(); on.then(() => { if (waiting.delete(id)) saveFix(id); }, () => { waiting.delete(id); calm(); }); } return; }
  // Save was pressed before with other words, and nobody knows whether those were saved: that is looked up first
  if (d.to && (t !== d.as[0] || g !== d.as[1])) { if (waiting.has(id)) return; const to = d.to; waiting.add(id); show(); load(true, true).then(read => { const on = waiting.delete(id); if (read && on) return saveFix(fixes()[to] ? to : id); show(); if (on) APP.trouble({ plain: true, message: 'The tracker is not answering, so the new words are not saved. Try again in a moment.' }); }); return; }
  d.title = t; d.to ||= uuid(); d.as = [t, g]; saveMine(); if (here) fix = null; reword(r, d); show(); if (here) { focusOn(['planedit', d.to]); land(d.to); } APP.say('Your idea is changed');
}
/** what is in the box has changed, or the box is closed: a Save that waits is not for these words */
const unwait = () => { if (waiting.delete(fix)) $$('#v-plan .pl-fix .btn').forEach(b => { b.textContent = 'Save'; }); };
function reword(r, d) {
  const id = r.id, n = newRow({ id: d.to, month: r.month, own_stage: r.own_stage, own_title: d.title, own_builds: d.goal || (goalNow(r.own_builds) ? null : r.own_builds), amount: r.amount || '', created_at: new Date().toISOString() });
  swaps.add(id); plan.rows.push(n); r.removed_at = REMOVED;
  // x: an older one that could not be removed yet. It goes when these words are there, as it would have for the words in between
  const kept = () => { Object.values(fixes()).forEach(x => { if (x.to === id) Object.assign(x, d); }); return drop(id, true); }, lost = async x => {
    if (fix === n.id) fix = id; const w = lastWords(n); if (w) [d.title, d.goal] = w; r.removed_at = null; if ((n.amount || '') !== (r.amount || '')) { letGo(numberKey(n)); r.amount = n.amount; later(r); }
    n.removed_at = REMOVED; plan.rows = plan.rows.filter(k => k !== n); swaps.delete(id); saveMine(); if (fix === id) { show(); $('#pl-fix')?.focus({ preventScroll: true }); }
    await load(true, true); if (d.to && rowBy(d.to)) return;      // it was saved after all, and is finished
    if ((!fix || fix === id) && APP.view === 'plan' && picked(r) && month === r.month && STAGES[pos]?.key === r.own_stage) { fix = id; return failed(x); }
    show(); APP.trouble({ plain: true, message: `“${brief(d.title)}” was not saved. Press Edit at “${brief(r.own_title)}” to try again.` });
  };
  send(n, { removed_at: null }).then(kept, x => n.removed_at && !gone(n) && going.get(n) ? going.get(n).then(kept, () => lost(x)) : lost(x));      // cleared or taken out meanwhile: that is a save of its own, and makes the row
}
/** the old one goes. say: look it up and tell the person if it stays. When it is tried again after a reading, nobody is waiting for it, and it does not read again: two that fail would keep each other going */
function drop(id, say) {
  const r = rowBy(id), d = fixes()[id], done = () => { if (d?.to && rowBy(d.to) && D.carry(id, d.to)) calm(); if (r) { letGo(numberKey(r)); stuck.delete(r); } keepFix(id, null); }; if (!r) return done(); swaps.add(id); r.removed_at = REMOVED;
  return send(r, { removed_at: REMOVED }).then(done, async () => { if (say) await load(true, true); if (!picked(r)) return say && done(); if (d) { d.both = true; saveMine(); } if (!say) calm(); else APP.trouble({ plain: true, message: `“${brief(r.own_title)}” is still in your plan beside the new words. Tap it to take it out.` }); }).finally(() => swaps.delete(id));
}
/** after a reading: the new words are there, so the old ones go; or they are not, and they stay in their box for when Edit is pressed */
const finish = () => Object.entries(fixes()).forEach(([id, d]) => {
  if (swaps.has(id)) return; const r = rowBy(id), n = d.to && rowBy(d.to); if (!n) { if (d.to) { delete d.to; delete d.as; saveMine(); } if (!r || gone(r)) keepFix(id, null); return; }
  if (!picked(n) && d.both) return keepFix(id, null);      // of the two they saw, they took out the new one: the old one is theirs to keep
  if (d.title !== d.as[0] || d.goal !== d.as[1]) { if (picked(n) && !fixes()[n.id]) keepFix(n.id, { title: d.title, goal: d.goal }); [d.title, d.goal] = d.as; saveMine(); if (fix === id) fix = n.id; } else if (fix === id) fix = null;      // written on since
  drop(id);
});
/** An idea was not saved, and was being worded anew meanwhile: the words that were in its box, if any */
const lastWords = r => { const d = fixes()[r.id]; if (d) keepFix(r.id, null); return d?.title.trim() ? [d.title, d.goal] : null; };

// ---------- changing ----------
/** draws this page again, and an open panel with it */
const show = () => { if (APP.view === 'plan') APP.redraw(); };
/** the same for what the person did not do just now. It waits while they type, so that no letter lands in the wrong place, and while they press, so that the button is still there when they let go */
let owed = false, down = false; const writing = () => !!document.activeElement?.closest?.('[data-plan]'), soon = () => { if (owed) setTimeout(() => { if (owed && !down && !writing()) { owed = false; show(); } }, 200); }, calm = () => { owed = true; soon(); };
addEventListener('pointerdown', () => { down = true; }, true); ['pointerup', 'pointercancel'].forEach(k => addEventListener(k, () => { down = false; soon(); }, true)); document.addEventListener('focusout', soon);
/** What was taken out is back by hand: its message goes, and its Undo with it once that is saved. told: what is said of a month, which goes when another month is opened */
let outs = [], told = ''; const hush = is => { if (is) APP.verbs.hush(); }, backIn = () => { outs = outs.filter(({ e, rows }) => { if (!rows.every(picked)) return true; hush($('#undo:not([hidden]) [data-do=undo]')?.dataset.a === String(e.n)); if (rows.some(r => going.has(r))) return true; M.forget(e); return false; }); };
/** Undo for what was taken out, or removed (to: how it stood before). It is the app's own line, so the keyboard's Undo works too, and a screen reader is told of it: the line is far from the list. */
const undoable = (what, rows, to = null, invited = '') => { const say = invited ? `${what}. ${invited}` : what, e = M.commit({ kind: 'plan', say, on: `plan:${rows.map(idOf).join()}`, back: async () => { e.say = what;
  const l = rows.filter(to ? gone : r => !picked(r) && !gone(r)), one = rows.length === 1 && rows[0]; if (month !== rows[0].month) { month = rows[0].month; settle(); } if (to) pos = STAGES.findIndex(s => s.key === stageOf(one)); l.forEach(r => { r.removed_at = to; }); await Promise.all(l.map(r => send(r, { removed_at: to }))); setTimeout(() => { const a = document.activeElement; if (!a || a === document.body) focusOn(one ? ['planpick', idOf(one)] : null); if (one) land(idOf(one)); }, 30);
} }); if (!to) outs.push({ e, rows }); APP.undoLine(e); APP.say(APP.phone.matches ? say : `${say}. To undo, press ${/Mac/.test(navigator.platform) ? 'Command' : 'Control'} Z`); return e; };
/** by its name: after two in a row the line says which one its Undo brings back */
const outOf = r => `Taken out: ${brief(cardOf(r).title)}`;
function takeOut(rows, say, at = new Date().toISOString(), from = 'it') {      // from: what somebody was invited to, in the message
  rows.forEach(r => { r.removed_at = at; if (r.idea_id) stay.add(r.idea_id); if (how === idOf(r)) how = null; }); const e = undoable(say, rows, null, D.outWith(rows.map(r => r.id), from));
  rows.forEach(r => send(r, { removed_at: at }).catch(x => { M.forget(e); failed(x); }));
}
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
const newRow = x => ({ id: uuid(), month, idea_id: null, own_stage: null, own_title: null, own_builds: null, amount: '', removed_at: null, ...x });

// ---------- drawing ----------
const box = s => $(`#v-plan ${s}`), scroller = () => APP.phone.matches ? box('.pl') : box('.pl-list') || box('.pl');
const find = s => s && $$('#page [data-do], #page [data-plan]').find(x => (x.dataset.plan || x.dataset.do) === s[0] && x.dataset.a === (s[1] ?? undefined) && x.getClientRects().length), focusOn = s => { const t = find(s) || $('#v-plan h1'); if (t) t.focus({ preventScroll: true }); return t; };
/** the thing that was pressed stays where it is while the page grows or shrinks around it; if it is gone, the page stays where it is */
const steady = (s, fn) => { const a = find(s), y = a ? a.getBoundingClientRect().top : 0; fn(); show(); const b = find(s), c = scroller(); focusOn(s); if (a && b && c) c.scrollTop += b.getBoundingClientRect().top - y; };
/** a row, whole, in what can be seen; if it is taller than that, from its top */
const reveal = el => { const c = scroller(); if (!el || !c) return; const r = el.getBoundingClientRect(), b = c.getBoundingClientRect(), top = b.top + 8, foot = b.bottom - 12; if (r.bottom > foot) c.scrollTop += Math.min(r.bottom - foot, r.top - top); else if (r.top < top) c.scrollTop -= top - r.top; };
/** the same, once more when the phone's keyboard has gone and the bar below is back in its place */
const land = id => { reveal(rowEl(id)); if (document.documentElement.classList.contains('typing')) setTimeout(() => reveal(rowEl(id)), 320); };
const rowEl = id => $$('#v-plan :is(.pl-row,.pl-fix)').find(x => x.dataset.id === id);
const pop = id => { const t = rowEl(id) && $('.pl-tick', rowEl(id)); if (t && !APP.calm.matches) t.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 260, easing: APP.EASE }); };

const typing = id => { const e = document.activeElement; return e?.dataset?.plan === 'number' && e.dataset.a === id; };      // the box somebody is in shows what they typed
const number = (c, label) => `<input class="pl-n" type="text" maxlength="40" autocomplete="off" enterkeyhint="done" value="${esc(typing(c.id) ? c.amount : times(c.amount))}" placeholder="How many times?" aria-label="${esc(`How many times: ${label}`)}" data-plan="number" data-a="${esc(c.id)}" data-box="number:${esc(c.id)}" data-keep="plan:${month}:${esc(c.id)}">`;
// The steps under an idea: what fits in a glance first (about 55 words), the rest and what to say one press further.
function steps(c) {
  const h = c.how || {}, l = h.steps || [], meta = [h.time, h.when].filter(Boolean).join(' · '); let n = 0, used = words(meta) + words(h.who || '') + words(h.many || '') + 5; while (n < l.length && used + words(l[n]) <= 56) used += words(l[n++]); n = Math.max(n, 1); const rest = l.length - n, part = (t, s) => s ? `<h3>${t}</h3><p>${esc(s)}</p>` : '';
  const say = whole ? 'Show less' : rest > 0 ? `See ${many(rest, 'more step', 'more steps')} and what to say` : 'What to say and more';
  return `<div class="pl-box" id="pl-how">${!c.on && builds(c) ? `<p class="pl-goal">${nb(builds(c))}</p>` : ''}<p class="pl-meta">${esc(meta)}</p>${h.who ? `<p class="pl-who"><b>Who to ask:</b> ${nb(h.who)}</p>` : ''}${h.many ? `<p class="pl-who"><b>How many:</b> ${nb(h.many)}</p>` : ''}<ol>${(whole ? l : l.slice(0, n)).map(s => `<li>${nb(s)}</li>`).join('')}</ol>${whole ? part('What to say', h.say && `“${h.say}”`) + part('What to expect', h.expect) + part('Done when', h.done) + part('Bring', h.bring) + ((h.deep || []).length ? `<h3>Good to know</h3>${h.deep.map(d => `<p>${nb(d)}</p>`).join('')}` : '') : ''}<button type="button" class="link" ${does('planwhole', c.id)} aria-expanded="${whole}">${say}</button></div>`;
}
/** the ideas of a stage as they stand on the page: under their headings once the rest are asked for */
function listed(k) {
  const l = cards(k), all = more.has(k) ? ideas(k).filter(i => i.active !== false && groupOf(i)) : [], keys = [...new Set(all.map(groupKey))]; if (!keys.length) return l.map(row).join('');
  const mine_ = l.filter(c => c.own), head = g => { const n = all.filter(i => groupKey(i) === g).length; return `<h2 class="pl-group"><button type="button" ${does('plangroup', g)} aria-expanded="${groups.has(g)}"><span>${nb(g.slice(2))}</span><small>${many(n, 'idea')}</small>${line('next', 22)}</button></h2>`; };
  return l.filter(c => !c.own && !keys.includes(groupKey(c))).map(row).join('') + keys.map(g => head(g) + l.filter(c => groupKey(c) === g).map(row).join('')).join('') + (mine_.length ? `<h2 class="pl-group">My own ideas</h2>${mine_.map(row).join('')}` : '');
}
const goalOf = (id, key, now) => `<label class="sr" for="${id}">Goal it helps (optional)</label><select id="${id}" ${key}><option value="">Goal it helps (optional)</option>${ofYear().goals.map(g => `<option value="${esc(g.key)}"${now === g.key ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select>`;
/** An idea of their own is 90 letters at most. The box took no more, without a word, and the end of it was gone (25 December) */
const FULL = 'That’s all that fits: 90 letters.', full = v => `<p class="pl-full">${String(v || '').length < 90 ? '' : FULL}</p>`;
const fixing = (c, d = fixes()[c.id]) => `<div class="pl-own pl-fix" data-id="${esc(c.id)}"><label class="sr" for="pl-fix">My own idea</label><input id="pl-fix" type="text" maxlength="90" autocomplete="off" enterkeyhint="done" value="${esc(d.title)}" data-plan="fix" data-box="fix:${esc(c.id)}">${goalOf('pl-fixg', `data-plan="fixgoal" data-box="fixgoal:${esc(c.id)}"`, d.goal)}<button type="button" class="btn main small" ${does('planfix')}>${waiting.has(c.id) ? 'Saving' : 'Save'}</button><button type="button" class="link" ${does('planedit', c.id)}>Cancel</button>${full(d.title)}</div>`;
function row(c) {
  if (c.on && fix === c.id && fixes()[c.id]) return fixing(c);
  const open = how === c.id && !c.own;
  return `<article class="pl-row${c.on ? ' on' : ''}" data-id="${esc(c.id)}"><button type="button" class="pl-pick" aria-pressed="${!!c.on}" ${does('planpick', c.id)}><i class="pl-tick">${line(c.on ? 'tick' : 'plus', 24, 3.2)}</i><b>${nb(c.title)}</b><small>${nb(c.on ? builds(c) || c.short : c.own ? [c.short, builds(c), times(c.amount).replace(/^./, x => x.toUpperCase())].filter(Boolean).join('. ') : c.short)}</small></button>${c.on ? number(c, c.title) + D.under(rowOf(c.id).id) : ''}${c.own ? c.on ? `<button type="button" class="pl-how" ${does('planedit', c.id)} aria-label="${esc(`Edit: ${c.title}`)}">Edit</button>` : `<button type="button" class="pl-how" ${does('planforget', c.id)} aria-label="${esc(`Delete for good: ${c.title}`)}">Delete</button>` : `<button type="button" class="pl-how" ${does('planhow', c.id)} aria-expanded="${open}"${open ? ' aria-controls="pl-how"' : ''} aria-label="${open ? 'Close' : 'How to'}: ${esc(c.title)}">${open ? 'Close' : 'How to'}</button>`}${open ? steps(c) : ''}</article>`;
}
export const mustOf = y => `<p class="pl-must"><b>${nb(`The one must-do: ${y.must.title.replace(/^./, x => x.toLowerCase())}.`)}</b> ${nb(y.must.line)}</p>`;
const must = () => mustOf(ofYear());
// A goal is the year's. A full dot says that something picked this month builds it, not that it is reached: a tick would.
const goals = () => { const n = perGoal(); return `<div class="pl-goals"><b>${goalYear()} goals</b><ul aria-label="${goalYear()} goals">${ofYear().goals.map(g => `<li${n[g.key] ? ' class="on"' : ''}><i aria-hidden="true"></i><span>${nb(g.short)}${n[g.key] ? `<span class="sr">, ${name()} builds this</span>` : ''}</span></li>`).join('')}</ul></div>`; };
const chips = () => { const n = perGoal(); return `<ul class="pl-chips" aria-label="The goals this month builds">${ofYear().goals.map(g => `<li${n[g.key] ? ' class="on"' : ''}><b>${nb(g.short)}</b><span>${n[g.key] ? many(n[g.key], 'pick') : 'Nothing yet'}</span></li>`).join('')}${other() ? `<li class="on"><b>Other</b><span>${many(other(), 'pick')}</span></li>` : ''}</ul>`; };
// the list of people is of every month, so beside it there is no month to change and nothing about one
const rail = () => { if (D.view() === 'people') return `${D.toggle()}${must()}`; const n = total(); return `${D.toggle()}<div class="pl-month" role="group" aria-label="Month"><button type="button" ${does('planmonth', -1)} aria-label="Month before">${line('back', 24)}</button><b aria-live="polite">${name()} <span>${year()}</span></b><button type="button" ${does('planmonth', 1)} aria-label="Month after">${line('next', 24)}</button></div>${n && pos !== END ? `<button type="button" class="link pl-see" ${does('plansee')}>See my plan</button>` : ''}${planners().length ? `<button type="button" class="link pl-see pl-theirs" ${does('readplans', month)}>Coordinators’ plans</button>` : ''}${pos === END ? '' : goals()}${must()}`; };
const tabs = () => `<div class="pl-tabs" role="group" aria-label="The three stages">${STAGES.map((s, i) => `<button type="button" class="${TONE[i]}" ${does('planstage', i)}${pos === i ? ' aria-current="step"' : ''}>${nb(s.short)}</button>`).join('')}</div>`;
const own = k => !adding ? '' : `<div class="pl-own"><label class="sr" for="pl-own">My own idea</label><input id="pl-own" type="text" maxlength="90" autocomplete="off" enterkeyhint="done" placeholder="My idea" value="${esc(typed(ownKey(k)))}" data-plan="own" data-box="own:${k}" data-keep="${ownKey(k)}">${goalOf('pl-owng', `data-plan="owngoal" data-box="owngoal:${k}"`, ownFor[k])}<button type="button" class="btn main small" ${does('planadd')}>Add it</button>${full(typed(ownKey(k)))}</div>`;
const offer = () => cleared().map(([t, l]) => ` <button type="button" class="link" ${does('planback', t)}>Bring back my ${l.length === 1 ? 'pick' : `${l.length} picks`}</button>`).join('');
function choosing() {
  const s = STAGES[pos], k = s.key, rest = ideas(k).filter(i => !i.front && i.active !== false && !picked(rowOf(i.id)) && (more.has(k) || !stay.has(i.id))).length, next = STAGES[pos + 1];
  return `${tabs()}<h1 class="d" tabindex="-1">${nb(s.name)}</h1>${D.lead() || `<p class="pl-lead">${month > thisMonth() ? `Today is ${MONTHS[+thisMonth().slice(5, 7) - 1]} ${+time.ymd(time.now()).slice(8)}. Build your ${name()}: tap` : `Build your ${name()}. Tap`} any you like.${DEMO ? ' <span class="nb">These are samples.</span>' : ''}${offer()}</p>`}${pos ? '' : must()}<div class="pl-list">${listed(k)}${own(k)}</div>
    <div class="pl-foot">${rest ? `<button type="button" class="link" ${does('planmore')} aria-expanded="${more.has(k)}">${more.has(k) ? 'Show fewer' : `See ${rest} more`}</button>` : ''}<button type="button" class="link" ${does('planown')} aria-expanded="${adding}">Add my own idea</button><button type="button" class="btn main" ${does('planstage', pos + 1)}><span class="pl-long">${next ? `Next: ${nb(next.name.toLowerCase())}` : `Finish my ${name()}`}</span><span class="pl-short">${next ? 'Next' : 'Finish'}</span>${line('next', 28)}</button></div>${pos ? must() : ''}`;
}
/** what the finish says of the saving, and only what is so */
const stands = () => { const l = plan.rows.filter(r => r.month === month); return l.some(r => stuck.has(r) && picked(r)) ? '. A number is not saved yet.' : l.some(r => going.has(r) || dirty.has(r)) ? '. Saving it now.' : DEMO ? '.' : ', and saved.'; };
const finished = () => { const n = total(); return `${tabs()}<h1 class="d" tabindex="-1">${n ? `You built your ${name()}.` : `Your ${name()} is still open.`}</h1><p class="pl-lead">${n ? `Chosen by you${stands()}${readers()}${DEMO ? ' In this practice copy it stays in this tab only.' : ''}` : `Go back to any stage and pick what fits.${offer()}`}</p>${chips()}<div class="pl-foot">${n ? `<button type="button" class="btn main" ${does('plansee')}>Print or copy my plan${line('next', 28)}</button>` : ''}<button type="button" class="${n ? 'link' : 'btn main'}" ${does('planstage', 0)}>Keep choosing</button></div>${must()}`; };
/** Who can read this plan, by name, so that nobody has to guess whether it is their supervisor. It stands beside every stage, and at the end. */
export const both = l => l.join(', ').replace(/, ([^,]+)$/, ' and $1');
const readers = () => { const l = can.theirPlans ? S.advocates.filter(a => a.is_admin && a.is_active !== false && a.id !== S.me.id).map(a => nameOfId(a.id)) : []; return l.length ? `${DEMO ? ' When this is real,' : ''} ${esc(both(l))}, ${l.length > 1 ? 'the admins' : 'an admin'}, can read your plan, to help you.` : ''; };
// In the calendar no stage is the open one.
const side = () => `${STAGES.map((s, i) => { const l = chosen(s.key), here = pos === i && D.view() === 'list'; return `<section class="fld ${TONE[i]}"><div class="g"></div><div class="in"><h2><button type="button" class="cover" ${does('planstage', i)}${here ? ' aria-current="step"' : ''}><i aria-hidden="true">${i + 1}</i><span>${nb(s.name)}</span></button></h2>${l.length ? `<ul>${l.map(c => `<li><b>${nb(c.title)}</b><span data-number="${esc(c.id)}">${esc(times(c.amount))}</span></li>`).join('')}</ul>` : ''}</div></section>`; }).join('')}${D.view() === 'people' ? '' : `${goals()}${total() ? `<div class="pl-after">${pos === END ? '' : `<button type="button" class="link" ${does('plansee')}>See my plan</button>`}<button type="button" class="link" ${does('planclear')}>Clear ${name()}</button></div>` : ''}${pos !== END && readers() ? `<p class="pl-readers">${readers().trim()}${DEMO ? ' In this practice copy nobody else can.' : ''}</p>` : ''}`}`;      // beside the list of people, Clear and who can read the plan would seem to be about them
// No count of picks or goals: Nate, 24 Dec, "Hide them". The words open the same plan as they do beside the list on a laptop.
const bar = () => `${total() ? `<button type="button" class="pl-peek" ${does('plansee')}>See my plan</button>` : ''}<button type="button" class="btn main" ${does('planstage', pos + 1)}>${pos < END - 1 ? 'Next' : 'Finish'}${line('next', 28)}</button>`;

const put = new WeakMap(), sign = e => e ? [e.tagName, e.dataset.do, e.dataset.a, e.dataset.b, e.dataset.box].join() : '';
/** writes a part of the page only when it is not the same any more, and keeps the place in the list and the control that has the keyboard */
function set(el, html) {
  if (put.get(el) === html) return; const a = document.activeElement, f = el.contains(a) ? sign(a) : null, at = f && a.type === 'text' ? [a.selectionStart, a.selectionEnd] : null, l = $('.pl-list', el), y = l ? l.scrollTop : 0; el.innerHTML = html; put.set(el, html); const n = $('.pl-list', el); if (n && y) n.scrollTop = y;
  if (f) { const t = $$('button, input, select, h1', el).find(x => sign(x) === f); if (t) { t.focus({ preventScroll: true }); if (at && t.type === 'text') t.setSelectionRange(...at); } }
}
const wait = () => state === 'failed' ? `<h1 class="d" tabindex="-1">Your plan could not be read.</h1><p class="pl-lead">Nothing in it is lost. The rest of Next Up works as always.</p><div class="pl-foot"><button type="button" class="btn main" ${does('planagain')}>Try again</button></div>` : '<h1 class="d" tabindex="-1">My Plan</h1><p class="pl-lead pl-wait" role="status">Getting your plan</p>';
const begin = () => { whose = S.me?.id; plan = month = null; state = 'none'; pos = 0; ownFor = {}; settle(); };
/** For the front page (next.js asks, at each drawing): the one thing of My Plan that waits for this person, { title, html }, or null. The first people to try it read "You are on top of it" while
 *  somebody waited for an aloha, or a month stood empty (25 December). The first time, it reads the plan and then has the front page drawn again. An admin is told of their people only: the empty
 *  month of somebody who is trying the page out is no job */
let fronting = false;
const front = () => {
  if (!can.planFront || !hasPlan()) return null; if (whose !== S.me.id) begin();
  if (!plan) { if (!fronting) { fronting = true; load(true).finally(() => { fronting = false; if (plan && APP.view === 'next-up' && front()) APP.redraw(); }); } return null; }
  const m = monthToBuild(), of = MONTHS[+m.slice(5, 7) - 1];
  return D.front?.(S.me.is_admin, plan.rows.some(r => r.month === m && picked(r)) ? null : { title: `Your ${of} is still open`, html: `<p class="nx-try"><button type="button" class="btn main" ${does('planbuild')}>Build your ${of}</button><span>Start with how you’ll get new sign-ups.</span></p>` }) || null;
};
function draw(el) {
  if (whose !== S.me?.id) begin();
  if (state === 'none') load(); else if (state === 'ready' && Date.now() - readAt > 6e4 && !going.size) load(true);      // somebody with two devices sees the other one's picks
  if (!$('.pl', el)) { el.innerHTML = '<div class="pl"><div class="side pl-rail"></div><section class="fld pl-main"><div class="g"></div><div class="in"></div></section><aside class="pl-side" aria-label="Your month so far"></aside></div><div class="pl-bar"></div>'; }
  const ready = state === 'ready', cal = ready && D.view() !== 'list', main = $('.pl-main', el).classList; el.classList.toggle('pl-off', !ready); main.toggle('done', ready && !cal && pos === END); main.toggle('pld-main', cal); TONE.forEach((t, i) => main.toggle(t, !cal && i === pos));
  set($('.pl-rail', el), ready ? rail() : ''); set($('.pl-main>.in', el), !ready ? wait() : cal ? D.calendar(must()) : pos === END ? finished() : choosing()); set($('.pl-side', el), ready ? side() : ''); set($('.pl-bar', el), ready && !cal && pos !== END ? bar() : ''); print(); edges(box('.pl-list'));
}
/** another month, or another person: nothing is left open from the one before */
const settle = () => { D.settle(); how = fix = null; whole = adding = paper = false; more.clear(); stay.clear(); groups.clear(); pos = placed(); };
/** where the person was in this month: a finished plan opens as finished */
const placed = () => { const p = month && mine().planAt?.[month] || 0; return p === END && !total() ? 0 : p; };

// ---------- the whole plan: in the panel, on paper, as text ----------
const titled = () => `${M.me()}’s ${name()} plan`;
APP.places.myplan = () => state !== 'ready' ? { title: 'My Plan', html: '' } : ({ title: esc(titled()), tone: 'yours pl-mine', sub: must(), html: `${total() ? `<div class="pl-do"><button type="button" class="btn main" ${does('planprint')}>Print</button><button type="button" class="btn second" ${does('plancopy')}>Copy as text</button></div>` : ''}${paper ? `<label class="sr" for="pl-text">The plan as text</label><textarea id="pl-text" class="pl-text" readonly>${esc(text())}</textarea>` : ''}${STAGES.map((s, i) => { const l = chosen(s.key);
  return `<h2 class="p-h">${i + 1}. ${nb(s.name)}</h2>${l.length ? `<ul class="pl-lines">${l.map(c => `<li${c.amount.length > 20 ? ' class="long"' : ''}><div><b>${nb(c.title)}</b><span>${nb(c.short.replace(/\.?$/, '.'))}${builds(c) ? ` <span class="nb">${esc(builds(c))}</span>` : ''}</span>${D.said(rowOf(c.id).id)}</div>${number(c, c.title)}<button type="button" class="pl-x" ${does('plandrop', c.id)} aria-label="${esc(`Remove ${c.title}`)}">${line('close', 24)}</button></li>`).join('')}</ul>` : '<p class="p-none">Nothing picked here yet. That’s OK.</p>'}`; }).join('')}<h2 class="p-h">The goals this builds</h2>${chips()}` });
/** The room that the line about what was just done takes at the foot of See my plan, by its own height: plan.css ends the list above it (R5-2). The sign-in page takes the line away, and the observer may still call after that */
const room = () => { const u = $('#undo'); if (!u) return; const h = u.classList.contains('stay') ? 0 : u.offsetHeight; if (h) document.body.style.setProperty('--said', `calc(${h + 12}px + max(20px, env(safe-area-inset-bottom)))`); };
new ResizeObserver(room).observe($('#undo'));
/** A panel opens with the keyboard on its heading, above the part that scrolls: the keys that scroll a page scroll that part from there too (R5-1) */
addEventListener('keydown', ev => {
  const b = ev.target.closest?.('#leaf:is(.pl-mine,.pl-reading) .leaf-head') && $('#leaf .leaf-body'); if (!b || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey || (ev.key === ' ' && ev.target.closest('button'))) return;
  const page = b.clientHeight * .875, by = { ArrowDown: 40, ArrowUp: -40, PageDown: page, PageUp: -page, ' ': ev.shiftKey ? -page : page, End: b.scrollHeight, Home: -b.scrollHeight }[ev.key]; if (by) { ev.preventDefault(); b.scrollBy(0, by); }
});
const text = () => { const n = perGoal(), out = [`${titled()} (${year()})`, '', `The one must-do: ${ofYear().must.title.replace(/^./, x => x.toLowerCase())}. ${ofYear().must.line}`]; STAGES.forEach((s, i) => { const l = chosen(s.key); out.push('', `${i + 1}. ${s.name}`, ...l.length ? l.flatMap(c => [`- ${c.title}${c.amount ? ` (${times(c.amount)})` : ''}${goal(c.builds) ? ` [builds: ${goal(c.builds).name.toLowerCase()}]` : ''}`, ...D.onDays(rowOf(c.id).id).map(w => `    ${w}`)]) : ['- Nothing this month']); });
  out.push('', 'The goals this builds:', ...ofYear().goals.map(g => `- ${inFull(g)}: ${n[g.key] ? many(n[g.key], 'pick') : 'nothing yet'}`), ...other() ? [`- Other: ${many(other(), 'pick')}`] : []); return out.join('\n'); };
// The paper is always ready behind the page, so the browser's own Print works too. plan.css shows it only when printing, and prints what is open: what an admin is reading (pl-read, from theirs.js), else the
// person's own plan while My Plan is open (pl-paper). Many picks go in two columns: any plan stays on one page.
export const sheet = (id, html, dense) => { let p = document.getElementById(id); if (!p) { p = document.createElement('div'); p.id = id; document.body.append(p); } p.className = `pl-sheet${dense ? ' dense' : ''}`; set(p, html); };
/** one stage on paper. l: [title, the line under it, how many or how often, the words of each date] for each pick. none: what is said when there is nothing */
export const onPaper = (i, l, none) => `<section><h2>${i + 1}. ${esc(STAGES[i].name)}</h2>${l.length ? `<ul>${l.map(([t, small, n, days = []]) => `<li><div><b>${nb(t)}</b><small>${nb(small)}</small>${days.map(w => `<em>${esc(w)}</em>`).join('')}</div><span>${esc(n)}</span></li>`).join('')}</ul>` : `<p>${none}</p>`}</section>`;
function print() {
  if (state !== 'ready') return sheet('pl-paper', ''); const n = perGoal();
  sheet('pl-paper', `<h1>${esc(titled())} <span>${year()}</span></h1>${must()}${STAGES.map((s, i) => onPaper(i, chosen(s.key).map(c => [c.title, [c.short.replace(/\.?$/, '.'), builds(c) && `${builds(c)}.`].filter(Boolean).join(' '), times(c.amount), D.onDays(rowOf(c.id).id)]), 'Nothing picked here yet.')).join('')}<section><h2>The goals this builds</h2><div class="pl-five${other() ? ' six' : ''}">${ofYear().goals.map(g => `<div${n[g.key] ? ' class="on"' : ''}><b>${esc(inFull(g))}</b><span>${n[g.key] ? many(n[g.key], 'pick') : 'Nothing yet'}</span></div>`).join('')}${other() ? `<div class="on"><b>Other</b><span>${many(other(), 'pick')}</span></div>` : ''}</div></section>`, total() > 10);
}
addEventListener('beforeprint', () => { if (APP.view === 'plan') print(); });

// The list says that there is more above or below it.
const edges = l => { if (!l) return; l.classList.toggle('above', l.scrollTop > 2); l.classList.toggle('below', l.scrollTop + l.clientHeight < l.scrollHeight - 2); };
document.addEventListener('scroll', ev => { if (ev.target.classList?.contains('pl-list')) edges(ev.target); }, true);

// ---------- what a press does ----------
const top = () => { [box('.pl'), box('.pl-list')].forEach(x => { if (x) x.scrollTop = 0; }); };
Object.assign(APP.verbs, {
  planpick: id => { if (offline()) return; const r = rowOf(id), i = idea(id);
    if (picked(r)) return D.chosen(r.id) || steady(['planpick', id], () => takeOut([r], outOf(r)));
    const n = r || newRow({ idea_id: i.id }); if (!r) plan.rows.push(n); n.removed_at = null; steady(['planpick', id], () => {}); pop(id); land(id); send(n, { removed_at: null }).then(backIn, failed); backIn(); D.chosen(n.id); },
  planforget: id => { if (offline()) return; const r = rowOf(id), at = r?.removed_at; if (!at) return; r.removed_at = REMOVED; const e = undoable(`“${brief(r.own_title)}” is deleted`, [r], at);      // by its words, so that it is not taken for the next one that is added
    show(); focusOn(['planown']); send(r, { removed_at: REMOVED }).catch(x => { M.forget(e); failed(x); }); },
  planhow: id => { steady(['planhow', id], () => { how = how === id ? null : id; whole = false; }); if (how) land(id); },
  planwhole: id => { steady(['planwhole', id], () => { whole = !whole; }); },
  // The rest of the list appears in its own order, and the keyboard goes to the first idea that was not there before.
  planmore: () => { const k = STAGES[pos].key, had = $$('#v-plan .pl-row').map(x => x.dataset.id); if (more.has(k)) { more.delete(k); stay.clear(); groups.clear(); } else more.add(k); show(); const el = $$('#v-plan .pl-row').find(x => !had.includes(x.dataset.id)); if (el) { $('.pl-pick', el).focus({ preventScroll: true }); reveal(el); } else { const g = more.has(k) && $('#v-plan .pl-group button'); if (g) { g.focus({ preventScroll: true }); reveal(g); } else focusOn(['planmore']); } },
  plangroup: g => steady(['plangroup', g], () => { groups.has(g) ? groups.delete(g) : groups.add(g); }),
  planown: () => { adding = !adding; show(); const f = adding && $('#pl-own'); if (f) { f.focus({ preventScroll: true }); if (f.value) f.select(); reveal(f.parentElement); } else focusOn(['planown']); },      // words kept from before are replaced by what is typed next: typed behind them they stood there twice (26 December)
  planadd: () => { const f = $('#pl-own'); let t = f.value.trim(); if (!t) return f.focus(); if (offline()) return; const k = STAGES[pos].key; let g = $('#pl-owng').value; const r = newRow({ own_stage: k, own_title: t, own_builds: g || null, created_at: new Date().toISOString() }); plan.rows.push(r); typed(ownKey(k), ''); ownFor[k] = ''; adding = false; show(); focusOn(APP.phone.matches ? ['planown'] : ['number', r.id]); land(r.id); pop(r.id); APP.say('Added to your plan'); send(r, { removed_at: null }).catch(async x => {
    const w = lastWords(r); if (w) [t, g] = w; if (fix && !picked(rowBy(fix))) fix = null;      // it was worded anew before the answer came: those are the words that go back
    if (!typed(ownKey(k))) { typed(ownKey(k), t); ownFor[k] = g; if (month === r.month && STAGES[pos]?.key === k) adding = true; return failed(x); }
    const read = await load(true, true); if (!read || !picked(r)) APP.trouble({ plain: true, message: read ? `“${t}” was not saved. Add it again.` : `“${t}” may not be saved. Look for it when the connection is back.` });      // the next one is being typed already: its words stay
  }); D.chosen(r.id); },
  planedit: id => { const r = rowOf(id), d = fixes()[id]; if (fix === id) { unwait(); fix = null; keepFix(id, d?.to ? { ...d, title: d.as[0], goal: d.as[1] } : null); show(); focusOn(['planedit', id]); return; } if (!picked(r)) return; flush(r); if (!d || d.both) keepFix(id, { title: r.own_title, goal: goalNow(r.own_builds) }); fix = id; show(); const f = $('#pl-fix'); f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); reveal(f.parentElement); },
  planfix: () => { const d = fixes()[fix], f = $('#pl-fix'); if (!d || !f) return; Object.assign(d, { title: f.value, goal: $('#pl-fixg').value }); saveMine(); if (!f.value.trim()) f.focus(); else if (!offline()) saveFix(fix); },
  planstage: i => { D.toList(); pos = +i; mine().planAt = { ...mine().planAt, [month]: pos }; saveMine(); how = fix = null; whole = adding = false; stay.clear(); show(); top(); focusOn(null); },
  planmonth: d => { flushAll(); hush(told && $('#undo:not([hidden]) b')?.textContent === told); told = ''; month = moved(month, +d); mine().planMonth = month; saveMine(); settle(); show(); top(); focusOn(['planmonth', String(d)]); },
  plansee: () => { flushAll(); paper = false; if ($('#undo').hidden) document.body.style.removeProperty('--said'); APP.draw(); APP.leaf('myplan'); },
  // In the panel the next one down takes the keyboard, so that several can be taken out one after another.
  plandrop: id => { if (offline()) return; const r = rowOf(id); if (!picked(r)) return; const i = $$('#leaf .pl-x').findIndex(x => x.dataset.a === id); takeOut([r], outOf(r)); show(); const l = $$('#leaf .pl-x'); const to = l[Math.min(i, l.length - 1)]; (to || $('#leaf-title')).focus({ preventScroll: true }); room(); to?.closest('li').scrollIntoView({ block: 'nearest' }); },
  planclear: () => { if (offline()) return; const l = live(); if (!l.length) return; takeOut(l, `${name()} is cleared`, clearing(), 'something in it'); show(); if (APP.phone.matches) top();      // the page is short now, and Bring back stands at its top
    // on the smallest phones the Undo line would lie over it: the page goes up by that much
    const x = APP.phone.matches && $$('#v-plan [data-do=planback]').find(e => e.offsetParent), line = $('#undo').getBoundingClientRect(), over = x && line.height ? x.getBoundingClientRect().bottom + 8 - line.top : 0; if (over > 0) box('.pl').scrollTop += over;
    const u = $('#undo [data-do=undo]'); (u || $('#v-plan h1')).focus({ preventScroll: true }); },
  planback: t => { if (offline()) return; const l = cleared().find(s => s[0] === +t)?.[1]; if (!l) return; l.forEach(r => { r.removed_at = null; }); show(); focusOn(null); told = l.length === 1 ? 'Your pick is back' : `Your ${l.length} picks are back`; APP.tell(told); Promise.all(l.map(r => send(r, { removed_at: null }).catch(failed))).then(backIn); backIn(); },
  planprint: () => { print(); window.print(); },
  plancopy: async () => { try { await navigator.clipboard.writeText(text()); APP.tell('Copied'); } catch { paper = true; show(); const t = $('#pl-text'); if (t) { t.focus(); t.select(); } APP.tell('Your plan is selected. Copy it now'); } },
  planagain: () => { state = 'none'; show(); },
  planbuild: () => { D.toList(); forDates.at(monthToBuild()); APP.go('plan'); },
});
// A number is saved when the person stops typing, or leaves the box. Its words stand beside the stage as they are typed.
document.addEventListener('input', ev => { const e = ev.target, note = e.maxLength === 90 && e.parentElement.querySelector('.pl-full'), says = e.value?.length < 90 ? '' : FULL; if (note && note.textContent !== says) { note.textContent = says; if (says) APP.say(says); } });
document.addEventListener('input', ev => { const e = ev.target; if (e.dataset?.plan === 'fix' && fixes()[fix]) { fixes()[fix].title = e.value; saveMine(); unwait(); } if (e.dataset?.plan !== 'number' || !plan) return; const r = rowOf(e.dataset.a); if (!r) return; const o = over(), k = numberKey(r); if (!o[k]) { o[k] = [r.amount || '']; saveMine(); } r.amount = e.value; $$('#v-plan [data-number]').filter(x => x.dataset.number === e.dataset.a).forEach(x => { x.textContent = times(e.value); }); later(r); });
document.addEventListener('change', ev => { const e = ev.target; if (e.dataset?.plan === 'owngoal') ownFor[e.dataset.box.split(':')[1]] = e.value; if (e.dataset?.plan === 'fixgoal' && fixes()[fix]) { fixes()[fix].goal = e.value; saveMine(); unwait(); } });
// "2 times" is typed as "2". Whoever comes to it, with the Tab key or a press, has the whole number selected, so that what they type takes its place: with the words taken out under them the caret stood
// behind the 2, and a 3 was saved as 23 (25 December). The next press puts the caret where it is pressed. pressed: what was pressed last, until a key is. first: the box, until the press that opened it is over
let pressed = null, first = null; addEventListener('pointerdown', ev => { pressed = ev.target; }, true); addEventListener('keydown', () => { pressed = null; }, true);
document.addEventListener('focusin', ev => { const e = ev.target, r = e.dataset?.plan === 'number' && plan && rowOf(e.dataset.a); if (r && e.value !== (r.amount || '')) { e.value = r.amount || ''; if (pressed === e) first = e; else e.select(); } });
document.addEventListener('click', ev => { if (ev.target === first && first.selectionStart === first.selectionEnd) first.select(); first = null; });
document.addEventListener('focusout', ev => { if (ev.target.dataset?.plan !== 'number' || !plan) return; const r = rowOf(ev.target.dataset.a); if (r) { flush(r); if (document.hasFocus()) ev.target.value = times(r.amount); }      // another window came in front: they are still in the box
  if (APP.leafOpen) APP.draw(); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !ev.isComposing && ev.target.closest?.('.pl-own')) { ev.preventDefault(); if (ev.target.closest('.pl-fix')) return APP.verbs.planedit(fix); adding = false; show(); focusOn(['planown']); return; } if (ev.key !== 'Enter' || ev.isComposing) return; const k = ev.target.dataset?.plan; if (k === 'own' || k === 'fix') { ev.preventDefault(); APP.verbs[k === 'own' ? 'planadd' : 'planfix'](); } else if (k === 'number' && APP.phone.matches) ev.target.blur(); });
// ---------- a press that comes twice ----------
// Many people press twice, some of them slowly. Save on a date closes its form, the ideas below slide up, and the second press picked one that nobody had chosen; nothing said so, and it stood on the printout
// (a tester, 25 December). So for a moment after a press, the same spot takes no press for a control that has only just come to lie there. Another spot, the same button again (one that switches on and off after half a second), whatever lay
// there before, the keyboard (detail 0), and whoever has typed since work at once. The page's own guard (app.js, PRESS) is for what somebody else changed, and leaves out what the person did.
// did: the last press, when, where and on what, and near: which controls could be pressed around it before the page changed
let did = null; document.addEventListener('input', ev => { if (ev.target.type !== 'checkbox') did = null; }, true);      // a name opened, a word typed, and Save on the same spot: it did nothing (a tester's robot, 26 December). A tick is a press, and no typing
const HOLD = 1200, TWICE = 500, SPOT = 40, STEP = 8, CONTROL = '[data-do],a[href],button,label,input[type=checkbox]';
const controlAt = e => { const c = e?.closest?.(CONTROL); return c && (c.closest('label')?.control || c); }, called = c => c.dataset.do ? `${c.dataset.do}|${c.dataset.a || ''}|${c.dataset.b || ''}` : c.id || c.getAttribute('href') || c.dataset.box || c.textContent;
const around = (x, y) => { const l = []; for (let a = -SPOT; a <= SPOT; a += STEP) for (let b = -SPOT; b <= SPOT; b += STEP) { const c = controlAt(document.elementFromPoint(x + a, y + b)); if (c) l.push([x + a, y + b, called(c)]); } return l; };
addEventListener('click', ev => {
  const c = ev.detail > 0 && controlAt(ev.target), ours = APP.view === 'plan' || /^(plan|sign)/.test(c?.dataset?.do); if (!c) return; const { clientX: x, clientY: y, timeStamp: t } = ev, k = called(c);
  // What switches something on and off counts the two halves of a double click once: an idea was picked and taken out again in one go (two of two, 26 December). Each press starts the half second anew
  if (did && k === did.k && t - did.last < TWICE && c.matches('[aria-pressed],[aria-expanded]')) { did.last = t; ev.preventDefault(); ev.stopImmediatePropagation(); return; }
  // Next, and Next again, are two steps, unless they are one double click
  const steps = ev.detail === 1 && did && [k, did.k].every(s => s.startsWith('planstage|'));
  if (did && t - did.t < HOLD && Math.hypot(x - did.x, y - did.y) <= SPOT && k !== did.k && !steps && !did.near.some(([a, b, n]) => n === k && Math.hypot(a - x, b - y) <= STEP)) { ev.preventDefault(); ev.stopImmediatePropagation(); return; }
  did = ours ? { t, last: t, x, y, k, near: around(x, y) } : null;
}, true);
// What plan-dates.js is told: what is picked this month, in the order of the stages.
// at: another page opens a month here (Week, by a date on it), before this page has been seen or after
const forDates = { month: () => month, show, full, picks: () => STAGES.flatMap(s => chosen(s.key).map(c => ({ id: rowOf(c.id).id, title: c.title, stage: s.key }))),
  picksIn: m => STAGES.flatMap(s => plan.rows.filter(r => (!m || r.month === m) && picked(r) && stageOf(r) === s.key).map(r => ({ id: r.id, title: cardOf(r).title, stage: s.key }))),      // of any month, or of all
  // a pressed day looks for an idea: the list
  choose: () => { if (pos === END) pos = 0; adding = false; show(); top(); focusOn(null); },
  // their own idea, written on a day of the calendar. lost: it could not be saved
  stages: STAGES.map(s => [s.key, s.name]),
  addOwn: (k, t, lost) => { const r = newRow({ own_stage: k, own_title: t, created_at: new Date().toISOString() }); plan.rows.push(r); send(r, { removed_at: null }).catch(x => { lost(); failed(x); }); return r.id; },
  // A date that goes to another month needs its idea in that month's plan. { row, made: it was not there, or had been taken out, amount: its number before, saved: the promise that it is there }. If it cannot
  // be saved it is as it was; and where the answer was lost it is taken out again there too, or an idea nobody sees here would stand in that month. A number of its own stays, unless one comes with the idea
  into: (id, m, amount) => { const r = rowBy(id); let x = plan.rows.find(k => k.month === m && (r.idea_id ? k.idea_id === r.idea_id : !k.idea_id && k.own_title === r.own_title && k.own_stage === r.own_stage)); if (x && picked(x)) return { row: x, made: false, amount: x.amount || '', saved: Promise.resolve(going.get(x)) };
    const kept = x && { removed_at: x.removed_at, amount: x.amount || '' }, n = amount || kept?.amount || ''; if (!x) plan.rows.push(x = newRow({ month: m, idea_id: r.idea_id, own_stage: r.own_stage, own_title: r.own_title, own_builds: r.own_builds, amount: n, created_at: new Date().toISOString() })); x.removed_at = null; x.amount = n;
    return { row: x, made: true, amount: kept?.amount || '', saved: send(x, kept && kept.amount !== n ? { removed_at: null, amount: n } : { removed_at: null }).catch(e => { stuck.delete(x);
      if (e?.code || e?.status === 401) { if (kept) Object.assign(x, kept); else plan.rows = plan.rows.filter(k => k !== x); throw e; }
      const back = kept || { removed_at: x.idea_id ? new Date().toISOString() : REMOVED }; was.set(x, { ...x, removed_at: null }); Object.assign(x, back); send(x, back).catch(() => stuck.delete(x)); throw e; }) }; },
  numberOf: id => rowBy(id)?.amount || '', titleOf: id => { const r = rowBy(id); return r ? cardOf(r).title : ''; }, timesOf: id => times(rowBy(id)?.amount), isIn: id => { const r = rowBy(id); return picked(r) && STAGES.some(s => s.key === stageOf(r)); },
  // one more or one less in its month, without a word: whoever asks says it. An own idea that has gone to another month is not left standing in this one's list
  put: (id, on, amount) => { const r = rowBy(id); if (!r || picked(r) === on) return Promise.resolve(); const to = { removed_at: on ? null : r.idea_id ? new Date().toISOString() : REMOVED }; if (amount !== undefined && amount !== (r.amount || '')) to.amount = amount; Object.assign(r, to); return send(r, to); },
  offline: () => offline(), calm: () => calm(), idea: id => plan && rowBy(id)?.idea_id || null,
  // once the pick itself is saved, the id it is saved under. Another device may have picked the same idea first; or the pick was lost here, and picked again since
  saved: async (id, idea, m) => { if (!plan) return id; const r = rowBy(id) || idea && plan.rows.find(r => r.idea_id === idea && r.month === m); if (r) await going.get(r); if (!r || !was.get(r)) throw new Error('its pick is not saved'); return r.id; },
  at: m => { if (whose !== S.me?.id) { whose = S.me?.id; plan = null; state = 'none'; pos = 0; ownFor = {}; } if (state === 'ready') flushAll(); month = mine().planMonth = m; saveMine(); if (state === 'ready') settle(); } };
APP.views.plan = { draw, scroller, waits: front, again: () => state === 'ready' ? load(true, true) : true };
