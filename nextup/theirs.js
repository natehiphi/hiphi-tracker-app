// Coordinators' plans (R-443): an admin comes here to read what a coordinator chose for a month, so as to help. Two panels, from More or from the admin's own My Plan:
//   plans    the coordinators by name, and which of the three stages have a pick for the month (Nate, 24 Dec 2026: "Show the stages")
//   planof   one coordinator's month, as they built it
// It is for reading only, and there is nothing in it to compare people by: no counts and no goals met. A plan is its coordinator's own, and what they took out again is not shown.
// Whose plans these are is decided in can.js, and read in keep.js.
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { plans } from './keep.js';
import { planners } from './can.js';
import { D, STAGES, TONE, MONTHS, both, nb, moved, thisMonth, monthToBuild, mustOf, sheet, onPaper, times } from './plan.js';
const { esc, does, line } = K;

let got = null, state = 'none', month = null, listed = null, readAt = 0, turn = 0;                                   // state: none, reading, ready, failed. turn: the reading that was asked for last. listed: the list's month; another one that was opened in somebody's plan is that plan's only
const name = () => MONTHS[+month.slice(5, 7) - 1], here = () => /^plan(s|of)$/.test(APP.leafId || '');
const draw = () => { if (here()) APP.redraw(); };
async function load(quiet) {
  const n = ++turn; if (!quiet) state = 'reading'; readAt = Date.now();
  try { const g = await plans.theirs(planners().map(p => p.id), thisMonth()); if (n !== turn) return; got = g; state = 'ready'; } catch (e) { console.warn('plans:', e?.message || e); if (n !== turn) return; if (!quiet) state = 'failed'; }
  draw();
}
/** read afresh whenever it is opened from the menu, so that a plan is never an old one without a word; and again when it is drawn a minute later */
const ready = () => { month ||= monthToBuild(); if (state === 'none') load(); else if (state === 'ready' && Date.now() - readAt > 6e4) load(true); return state === 'ready'; };
const none = () => month < thisMonth() ? 'No picks' : 'No picks yet';
/** Seen at a glance down a list of 14: the three stages by the names and colours they have in My Plan, always in the same places. One with a pick has its colour and a tick, one without is only its name, and a
 *  screen reader hears it in words. How many are picked is not said. */
const either = l => l.join(', ').replace(/, ([^,]+)$/, ' or $1');
const inStages = id => STAGES.map(s => picks(id).some(r => stageOf(r) === s.key));
const stands = id => {
  const has = inStages(id), of = x => STAGES.filter((s, i) => has[i] === x).map(s => s.short); if (!has.includes(true)) return `<span class="pl-has"><i aria-hidden="true"></i>${none()}</span>`;
  return `<span class="sr">Picks in ${both(of(true))}.${of(false).length ? ` ${month < thisMonth() ? 'None' : 'None yet'} in ${either(of(false))}.` : ''}</span><span class="pl-in" aria-hidden="true">${STAGES.map((s, i) => `<span class="${TONE[i]}${has[i] ? ' on' : ''}"><i>${has[i] ? line('tick', 14, 4) : ''}</i>${nb(s.short)}</span>`).join('')}</span>`;
};
const wait = () => state === 'failed' ? `<p>The plans could not be read. Nothing in them is lost.</p><button type="button" class="btn main" ${does('plansagain')}>Try again</button>` : '<p class="p-none pl-wait" role="status">Getting the plans</p>';
const when = () => `<div class="pl-when" role="group" aria-label="Month"><button type="button" ${does('plansmonth', -1)} aria-label="Month before">${line('back', 24)}</button><b aria-live="polite">${name()} ${month.slice(0, 4)}</b><button type="button" ${does('plansmonth', 1)} aria-label="Month after">${line('next', 24)}</button></div>${month === monthToBuild() && month !== thisMonth() ? `<p class="pl-why">${name()} is the month they are building now.</p>` : ''}${got?.dates === null ? '<p class="pl-why">The dates in these plans could not be read just now.</p>' : ''}`;

const ofList = r => r.idea_id && got.ideas.find(i => i.id === r.idea_id), stageOf = r => r.idea_id ? ofList(r)?.stage : r.own_stage, picks = id => got.rows.filter(r => r.advocate_id === id && r.month === month && stageOf(r));
/** in the order the coordinator sees them: the list's own order, then the ideas they wrote, oldest first */
const inStage = (id, k) => { const at = r => { const i = ofList(r); return i ? [0, i.front ? 0 : 1, i.sort || 0, ''] : [1, 0, 0, String(r.created_at || '')]; }; return picks(id).filter(r => stageOf(r) === k).map(r => [at(r), r]).sort(([a], [b]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3].localeCompare(b[3])).map(([, r]) => r); };
const ofYear = () => got.years.find(y => !y.year || y.year >= +month.slice(0, 4)) || got.years[got.years.length - 1], goal = k => ofYear().goals.find(g => g.key === k);
/** what is said of a pick: its title, the line under it, the goal it builds, and how many or how often */
const said = r => { const i = ofList(r), g = goal(i ? i.builds : r.own_builds); return [i ? i.title : r.own_title, i ? i.short.replace(/\.?$/, '.') : 'Their own idea.', g ? `Builds: ${g.name.toLowerCase()}` : '', times(r.amount), D.among(got.dates, r.id).map(D.words)]; };
const pick = r => { const [title, short, builds, amount, days] = said(r); return `<li><div><b>${nb(title)}</b><span>${nb(short)}${builds ? ` <span class="nb">${esc(builds)}</span>` : ''}</span>${days.map(w => `<span class="pld-said">${esc(w)}</span>`).join('')}</div>${amount ? `<b class="pl-said">${esc(amount)}</b>` : ''}</li>`; };
/** What is open here is what the browser's Print gives, and never the admin's own plan behind it (R4-1): one coordinator's month as a sheet with their name on it, or the list. As on the screen, nothing on it is counted. */
const paper = (title, html, dense) => sheet('pl-read', `<h1>${esc(title)}${month ? ` <span>${month.slice(0, 4)}</span>` : ''}</h1>${html || `<section><p>${state === 'failed' ? 'The plans could not be read.' : 'The plans were not here yet. Print again when they are.'}</p></section>`}`, dense);
const theirSheet = id => `${mustOf(ofYear())}${picks(id).length ? STAGES.map((s, i) => onPaper(i, inStage(id, s.key).map(said).map(([t, short, builds, n, days]) => [t, builds ? `${short} ${builds}.` : short, n, days]), 'No picks here.')).join('') : `<section><p>${none()}.</p></section>`}`;
const listSheet = () => `<section><ul class="pl-who">${planners().map(p => { const l = STAGES.filter((s, i) => inStages(p.id)[i]).map(s => s.short); return `<li><b>${esc(p.full_name)}</b><span>${l.length ? both(l) : none()}</span></li>`; }).join('')}</ul></section>`;

APP.places.plans = () => { if (listed) month = listed; const ok = ready(); listed = month; const title = `Coordinators’ ${name()} plans`; return { title, tone: 'yours pl-reading', after: () => paper(title, ok && listSheet()), sub: 'To read, so you can help. Only they can change them.', html: !ok ? wait() : `${when()}<div class="p-list pl-people">${planners().map(p => `<button type="button" class="p-row p-still" ${does('leaf', 'planof', p.id)}><b class="p-name">${esc(p.full_name)}</b>${stands(p.id)}${line('next', 24)}</button>`).join('')}</div>` }; };
APP.places.planof = id => { const ok = ready(), p = planners().find(x => x.id === id); if (!p) { const gone = '<p>This person does not have My Plan any more.</p>'; return { title: 'No plan here', tone: 'yours pl-reading', after: () => paper('No plan here', gone), html: gone }; }
  const title = `${p.full_name}’s ${name()} plan`; return { title: esc(title), tone: 'yours pl-reading', after: () => paper(title, ok && theirSheet(id), ok && picks(id).length > 10), html: !ok ? wait() : `${when()}${picks(id).length ? `<div class="pl-do"><button type="button" class="btn second" ${does('planprint')}>Print</button></div>` + STAGES.map((s, i) => { const l = inStage(id, s.key); return `<h2 class="p-h">${i + 1}. ${nb(s.name)}</h2>${l.length ? `<ul class="pl-lines read">${l.map(pick).join('')}</ul>` : '<p class="p-none">No picks here.</p>'}`; }).join('') : `<p>${none()}. They build it themselves, in My Plan.</p>`}` }; };
/** From More it opens on the month to build now, as a coordinator's own page does before anything is picked; from the admin's own My Plan, on the month that page shows. The month is in the title, so that nobody reads one for another */
const afresh = m => { state = 'none'; month = listed = m || monthToBuild(); };
Object.assign(APP.verbs, {
  moreplans: () => { afresh(); APP.fromMore('plans'); },
  readplans: m => { afresh(m); APP.leaf('plans'); },
  plansmonth: d => { month = moved(month, +d); if (APP.leafId === 'plans') listed = month; draw(); },
  plansagain: () => { state = 'none'; draw(); },
});
