// The practice weeks (R-440): opens Next Up's practice copy on one of three real weeks of 2026, and moves it on from stop to stop (9 AM, noon, 3 PM).
//   ?week=2026-02-09   which week. Without it, the week this tab is in, or a page to choose one.   &as=KR   whose page, as in the plain practice copy.
//   &mates=0           nobody else does anything (for the tests).
//   &shared=name       one record for several people, kept by tools/practice_share.mjs on this computer. Only on a local address; the published page has none.
// Alone, the app plays the teammates between two stops (mates.js); with a shared record nobody is played. The week's surprises are in surprises.js.
// It changes nothing in Next Up. Before Next Up loads, this file puts three things in place, on this page only: the practice data as it stood at the stop
// (instead of the file), a store of its own (so the plain practice copy in the same tab stays as it was), and a clock that never runs past the stop.
// Then the page of nextup2.html is taken over as it is, and its own entry, main.js, starts it.
import { weeksOf, stopsOf, fits, asOf, begin, goOn, changes, put } from './world.js';
import { surprisesOf, AWAY } from './surprises.js';

const real = window.sessionStorage, q = new URLSearchParams(location.search), HR = 36e5, KEEP = 'nu2weeks:', ON = 'nu2weeks_on', DAY = 'hiphi5_practice', read = k => { try { return JSON.parse(real.getItem(k) || 'null'); } catch { return null; } };
const local = /^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname), shared = local && /^[\w-]{1,40}$/.test(q.get('shared') || '') ? q.get('shared') : null, api = `/practice/${shared}`;
// Without demo, Next Up is the real tracker. This page never is.
if (!q.has('demo')) { q.set('demo', '1'); history.replaceState(history.state, '', `${location.pathname}?${q}${location.hash}`); }
const json = async (u, o) => { const r = await fetch(u, { cache: 'no-cache', ...o }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const say = t => new Date(t).toLocaleString('en-US', { timeZone: 'Pacific/Honolulu', hour: 'numeric', hourCycle: 'h12' }).replace('12 PM', 'noon'), dayName = (t, o) => new Date(t).toLocaleDateString('en-GB', { timeZone: 'Pacific/Honolulu', weekday: 'short', day: 'numeric', month: 'long', ...o }).replace(',', '');
const ABOUT = { '2026-01-26': ['The opening days', 'Hundreds of new bills, and the first hearings.'], '2026-02-09': ['The first big deadline', 'House bills sent to three committees must pass the first one by Wednesday, Senate bills by Thursday.'], '2026-03-02': ['The heaviest week', 'Every bill must be through its last committee by Friday.'] };

// What has not reached a shared record yet, oldest first. It goes in order, again and again until the record has it, and it lies in the tab too, so a reload does not drop it.
// Every answer is read: the browser allows about 64 KB of `keepalive` sends whose answers were never read, and after that it refused each further one (R-440).
const get = window.fetch.bind(window), BOX = `nu2weeks_unsent:${shared}`, pend = (shared && read(BOX)) || [];
let going = null, again = 0, tries = 0, deaf = false;
const hold = () => { try { if (pend.length) real.setItem(BOX, JSON.stringify(pend)); else real.removeItem(BOX); } catch { /* a full or blocked store: held for this visit only */ } };
const pass = async () => {
  clearTimeout(again);
  while (pend.length) {
    const body = pend[0];
    try { const r = await get(api, { method: 'POST', body, keepalive: !tries && new Blob([body]).size < 6e4, signal: AbortSignal.timeout(8000) }); await r.text(); if (!r.ok) throw new Error(`the shared record said ${r.status}`); pend.shift(); tries = 0; hold(); }
    catch (e) { console.warn('not sent to the shared record:', e.message); again = setTimeout(flush, Math.min(500 * ++tries, 3000)); break; }
  }
};
const flush = () => going ||= pass().finally(() => { going = null; told(); });
/** the bar says so for as long as something is not through, and no longer */
function told() {
  const bar = document.querySelector('#wk'); if (!bar) return; let p = bar.querySelector('.wk-unsent');
  const words = tries && pend.length ? 'Not sent yet: your latest work. Keep this tab open and it goes by itself. What you sent before is safe.' : deaf ? 'The shared record does not answer. Your own work is sent. What others do comes in later.' : '';
  if (!words) return p?.remove(); if (!p) { p = document.createElement('p'); p.className = 'wk-said wk-unsent'; p.setAttribute('role', 'status'); bar.append(p); } if (p.textContent !== words) p.textContent = words;
}

// The start page: pick a week, pick who you are, start (R-440, step 5). Nobody is picked unless the address says. `only`: a shared record has its week already.
async function choose(wk, { was, only, asked }) {
  const weeks = weeksOf(wk), snap = await json('demo/snapshot.json'), e = v => String(v).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const people = snap.advocates.filter(a => a.is_active !== false).map(a => ({ id: a.initials, name: a.full_name.trim().split(/\s+/)[0] })).sort((a, b) => a.name.localeCompare(b.name));
  const as = people.find(p => [p.id, p.name].some(x => x.toLowerCase() === (q.get('as') || '').toLowerCase()))?.id;
  const link = (week, who) => { const u = new URLSearchParams(q); u.delete('choose'); u.set('week', week); u.set('as', who); return `?${u}`; };
  const stands = !only && weeks.includes(was?.week) && read(KEEP + DAY) && people.find(p => p.id === was.as), at = stands && stopsOf(wk, was.week)[was.go ?? was.stop];
  const radio = (name, value, on, words) => `<label><input type="radio" name="${name}" value="${value}"${on ? ' checked' : ''}><span>${words}</span></label>`;
  document.body.innerHTML = `<main class="wk-pick"><h1>Practice weeks</h1>
    <p class="wk-how">Do your own work in Next Up, on a real week of the 2026 session. Each day stops at 9 AM, noon and 3 PM, and a button at the top takes you on. On Friday you see how the week went. The app plays your teammates. Nothing is sent, and nobody sees it. A few surprises are made up, and they say so.</p>
    ${stands ? `<a class="wk-goon" href="${link(was.week, was.as)}"><b>Go on with ${ABOUT[was.week][0].replace(/^The/, 'the')}</b><span>${dayName(at, { month: 'short' })}, ${say(at)}, ${e(stands.name)}’s page</span></a>` : ''}
    <form novalidate>${only ? '' : `<fieldset class="wk-weeks"><legend>${stands ? 'Or pick a week' : 'Pick a week'}</legend>${weeks.map(w => radio('week', w, w === asked, `<b>${ABOUT[w][0]}</b><i>From ${dayName(`${w}T12:00:00-10:00`, { year: 'numeric' })}. ${ABOUT[w][1]}</i>`)).join('')}</fieldset>`}
    <fieldset class="wk-who"><legend>Who are you?</legend><div>${people.map(p => radio('as', p.id, p.id === as, e(p.name))).join('')}</div><p class="wk-away" hidden></p></fieldset>
    ${stands ? '<p class="wk-erase">Starting a week erases the one you have under way.</p>' : ''}<p class="wk-need" role="alert"></p><button type="submit"${stands ? '' : ' class="wk-main"'}>Start</button></form></main>`;
  const form = document.querySelector('form'), picked = n => form.querySelector(`input[name=${n}]:checked`)?.value, need = form.querySelector('.wk-need');
  // Somebody who is away all week in a week cannot be played in it.
  const away = () => { const w = only || picked('week'), gone = (AWAY[w] || []); form.querySelectorAll('input[name=as]').forEach(i => { i.disabled = gone.includes(i.value); if (i.disabled) i.checked = false; }); const p = form.querySelector('.wk-away'); p.hidden = !gone.length; p.textContent = gone.length ? `${people.filter(x => gone.includes(x.id)).map(x => x.name).join(' and ')} is away all of this week, so play somebody else.` : ''; };
  away(); form.addEventListener('change', () => { away(); need.textContent = ''; });
  form.addEventListener('submit', ev => { ev.preventDefault(); const w = only || picked('week'), who = picked('as'); if (!w || !who) { need.textContent = !w && !who ? 'Pick a week and who you are.' : !w ? 'Pick a week.' : 'Pick who you are.'; form.querySelector(`input[name=${w ? 'as' : 'week'}]:not(:disabled)`).focus(); return; } location.href = link(w, who); });
  document.documentElement.dataset.ready = '1';
}
// The page's own store. It answers like sessionStorage, and lies under names of its own in the tab.
function ownStore(root, kept) {
  const s = Object.create({ getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; }, setItem(k, v) { this[k] = String(v); kept(k, this[k]); }, removeItem(k) { delete this[k]; kept(k, null); }, clear() { Object.keys(this).forEach(k => this.removeItem(k)); }, key(i) { return Object.keys(this)[i] ?? null; }, get length() { return Object.keys(this).length; } });
  Object.entries(root).forEach(([k, v]) => { s[k] = typeof v === 'string' ? v : JSON.stringify(v); }); Object.defineProperty(window, 'sessionStorage', { value: s, configurable: true }); return s;
}
async function start() {
  if (pend.length) await flush();      // left over from before a reload: it goes in first, so the record that is read below has it
  const wk = await json('demo/weeks.json'), weeks = weeksOf(wk), was = read(ON), rec = shared ? await json(api) : null;
  const asked = weeks.includes(q.get('week')) ? q.get('week') : null, week = rec ? rec.week : asked ?? was?.week, as = (q.get('as') || '').toUpperCase();
  // Straight in only when it is known which week and who. An address that asks for somebody who is away that week asks again; on a shared record it opens, to see what lies with them.
  if (!weeks.includes(week) || !as || (q.has('choose') && !rec) || (asked && !rec && AWAY[week]?.includes(as))) return choose(wk, { was, only: rec?.week, asked });
  const snap = await json('demo/snapshot.json'); if (!fits(snap, wk)) throw new Error('weeks.json was made from another snapshot: run node tools/build_weeks.js in the backend');
  const stops = stopsOf(wk, week), old = !rec && was?.week === week && read(KEEP + DAY) ? was : null, stop = Math.min(rec ? rec.stop : old ? old.go ?? old.stop : 0, stops.length - 1); let root = {}, clock = stops[stop], seen = 0; const made = surprisesOf(week);
  if (old) { Object.keys(real).filter(k => k.startsWith(KEEP)).forEach(k => { root[k.slice(KEEP.length)] = read(k); }); if (stop === old.stop) clock = Math.max(clock, root[DAY].clock || 0); }
  else { root[DAY] = begin(snap, wk, week, made); if (!rec) Object.keys(real).filter(k => k.startsWith(KEEP)).forEach(k => real.removeItem(k)); }
  // What people did at a stop goes in before the next stop comes, so everybody's page is worked out the same way.
  const theirs = i => { if (rec) rec.steps.filter(s => s.stop === i).forEach(s => { put(root, s.changes); seen = Math.max(seen, s.n); }); }; if (!old) theirs(0);
  for (let i = old ? old.stop + 1 : 1; i <= stop; i++) { goOn(root[DAY], asOf(snap, wk, week, i, made), stops[i]); theirs(i); }
  const to = old?.to > stop ? Math.min(old.to, stops.length - 1) : null, world = asOf(snap, wk, week, stop, made), end = Math.min(stops[stop + 1] ?? Infinity, stops[stop - stop % 3] + 11 * HR) - 6e4; if (rec) clock += Math.max(0, Date.now() - rec.since); root[DAY].clock = Math.min(clock, end);
  root.hiphi8_practice_nolead = root.nu2_practice_open = '1'; root.nu2_practice ??= {};      // the made-up gaps of the plain practice day are not wanted here

  // The clock: time goes on while somebody works, and stands still just before the next stop.
  const RD = Date, t0 = RD.now(), room = end - root[DAY].clock, now = () => played ?? Math.min(RD.now(), t0 + room); let played = null; window.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(now()); } static now() { return now(); } };
  window.fetch = (u, o) => /(^|\/)demo\/snapshot\.json/.test(String(u?.url || u)) ? Promise.resolve({ ok: true, status: 200, json: async () => world }) : get(u, o);

  // Kept in this tab, or, with a shared record, sent to it: only what changed, so two people's work does not lie over each other.
  const base = JSON.parse(JSON.stringify(root)), me = Math.random().toString(36).slice(2); let nth = 0; const bare = (k, v) => { const x = v == null ? {} : JSON.parse(v); if (k === DAY) delete x.clock; return x; }; if (base[DAY]) delete base[DAY].clock;
  const send = (k, v) => { if (v == null || typeof base[k] === 'string') return; const x = bare(k, v), c = changes(base[k] ?? {}, x, [k]); if (!c.length || (k.startsWith('nu2:since:') && c.every(y => y.p.length === 2 && y.p[1] === 'seen'))) return;      // "seen" is written at every draw: sent alone, open pages kept each other drawing for ever. It goes with the next real change
     base[k] = x; pend.push(JSON.stringify({ id: `${me}.${++nth}`, stop, who: window.__nextup?.M?.me?.() || '', at: new Date().toISOString(), changes: c, from: me })); hold(); flush(); };
  const tab = (k, v) => { if (v == null) real.removeItem(KEEP + k); else try { real.setItem(KEEP + k, v); } catch { /* a full or blocked store: kept for this visit only */ } };
  ownStore(root, shared ? send : tab); if (!shared) { real.setItem(ON, JSON.stringify({ week, stop })); Object.entries(root).forEach(([k, v]) => tab(k, JSON.stringify(v))); }
  window.HIPHI_WEEK = { week, stop, stops, hearings: world.hearings, name: ABOUT[week][0], begins: dayName(stops[0], { weekday: undefined }) };

  // Next Up's own page, as it is today.
  const page = new DOMParser().parseFromString(await (await get('nextup2.html', { cache: 'no-cache' })).text(), 'text/html'), sheets = [...page.querySelectorAll('link[rel=preconnect], link[rel=stylesheet]')].map(l => document.importNode(l, true)), ours = document.querySelector('link[href="nextup2/weeks.css"]');
  await Promise.all(sheets.map(l => new Promise(ok => { if (l.rel !== 'stylesheet' || /fonts\./.test(l.href)) ok(); else l.onload = l.onerror = ok; ours.before(l); })));
  if (to) document.documentElement.dataset.moving = '1'; document.documentElement.classList.add('weeks'); document.body.className = page.body.className; document.body.innerHTML = page.body.innerHTML; document.body.querySelectorAll('script').forEach(s => s.remove()); bar();
  await import('./main.js'); while (document.documentElement.dataset.ready !== '1') await new Promise(ok => setTimeout(ok, 30));
  hear(); if (shared) return follow(); const viewing = window.__nextup.M.personOf(window.__nextup.M.me())?.initials; real.setItem(ON, JSON.stringify({ ...read(ON), as: viewing }));
  // Taken once, as the stop first opens: a reload after some of it was done must not take it off the record.
  keep('nu2weeks_lists', l => l?.[stop] ? l : { ...l, [stop]: window.__nextup.M.state().jobs.filter(j => !j.done && !j.soon && j.d).map(j => [j.d.id, j.kind, j.ids]) }); if (to) return moveOn(to);

  function keep(k, f) { window.sessionStorage.setItem(k, JSON.stringify(f(JSON.parse(window.sessionStorage.getItem(k) || 'null')))); }
  /** what a person knows from outside the tracker: who is away, each morning, and what reached whoever leads a bill, for a day */
  function hear() {
    const M = window.__nextup.M, gone = (AWAY[week] || []).map(i => M.people().find(p => M.personOf(p)?.initials === i)).filter(p => p && p !== M.me()); const l = (gone.length && stop % 3 === 0 ? [{ say: `${gone.join(' and ')} is away all week.` }] : []).concat(made.filter(n => n.kind === 'news' && n.at <= stops[stop] && stops[stop] - n.at < 24 * HR && M.bill(M.spaced(n.bill))?.leadIds.includes(M.personOf(M.me())?.id))); if (!l.length) return;
    const p = document.createElement('p'); p.className = 'wk-said'; p.setAttribute('role', 'status'); p.textContent = l.map(n => n.say).join(' '); document.querySelector('#wk').append(p);
  }
  /** the hours up to the next stop: the teammates work, then the page loads again at that stop. Further than one stop: it goes on by itself, so nobody's noon is skipped. */
  async function moveOn(goal) {
    const root = document.documentElement; root.dataset.moving = '1'; document.querySelectorAll('#wk button').forEach(b => { b.disabled = true; }); const line = document.querySelector('#wk b'); line.textContent = `Going on to ${dayName(stops[goal], { month: 'short' })}, ${say(stops[goal])}`; await new Promise(ok => setTimeout(ok, 60));
    const [{ play }, act, { S, DB, savePractice }] = await Promise.all([import('./mates.js'), import('./act.js'), import('../staff6/data.js')]), ahead = now() - Date.now();      // staff6 sets its own clock by this one, so the two differ
    if (q.get('mates') !== '0') try { const did = await play({ M: window.__nextup.M, act, S, DB, savePractice, from: stops[stop], to: stops[stop + 1], away: AWAY[week], news: made.filter(n => n.kind === 'news' && n.at === stops[stop]), at: t => { played = t + ahead; } }); keep('nu2weeks_did', l => [...(l || []), ...did.map(x => [stop, ...x])]); } catch (e) { console.error('the teammates:', e); }
    real.setItem(ON, JSON.stringify({ ...read(ON), week, stop, go: stop + 1, to: goal })); history.replaceState(null, '', `${location.pathname}${location.search}#next-up`); location.reload();
  }

  function bar() {
    const el = document.createElement('div'), next = stops[stop + 1], over = stop % 3 === 2; el.id = 'wk'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Practice week');
    const day = stops.findIndex((t, i) => i > stop && i % 3 === 0), go = (to, words) => `<button type="button" data-to="${to}">${words}</button>`;
    el.innerHTML = `<b>${dayName(stops[stop], { month: 'short' })}, ${say(stops[stop])}</b><span>${next ? 'Practice week. New things come in only when you move on.' : 'Practice week. This was its last stop.'}</span>${shared ? '' : `${next && !over ? go(stop + 1, `Go to ${say(next)}`) : ''}${day > 0 ? go(day, 'Next day') : ''}${next ? '' : '<button type="button" data-sum>See how the week went</button>'}`}`;
    el.addEventListener('click', ev => { const s = ev.target.closest('[data-sum]'); if (s) { if (window.__nextup) import('./summary.js').then(m => m.open(s)); return; } const b = ev.target.closest('[data-to]'); if (!b) return; moveOn(+b.dataset.to); }); document.body.prepend(el); told();
  }
  /** What the others did comes in by itself, as on the real tracker. A new stop loads the page again. */
  async function follow() {
    const [{ S, DEMO_TL }, { store }, { joined }, { count }] = await Promise.all([import('../staff6/data.js'), import('./keep.js'), import('./practice.js'), import('./sort.js')]), M = window.__nextup.M, wait = ms => new Promise(ok => setTimeout(ok, ms));
    for (;;) { await wait(1200); if (pend.length || window.__nextup.APP.busy()) continue; let r; try { r = await (await get(`${api}?since=${seen}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) })).json(); deaf = false; told(); } catch { deaf = true; told(); continue; } if (r.stop !== stop) { await flush(); if (pend.length) continue; location.reload(); return; } if (pend.length) continue;
      const mine = r.steps.filter(s => s.from === me), l = r.steps.filter(s => s.from !== me); r.steps.forEach(s => { seen = Math.max(seen, s.n); }); if (!l.length || mine.length === r.steps.length) continue;
      const here = { nu2_practice: store, [DAY]: new Proxy(S, { get: (o, k) => k === 'tl' ? DEMO_TL : k === 'bills' ? Object.fromEntries(o.bills.map(b => [b.id, b])) : o[k] }) };
      l.forEach(s => { put(base, s.changes); const c = s.changes.filter(c => here[c.p[0]]); put(here, c); joined();
        // A new bill somebody put on the list, and what the team says of it; and one they took off again.
        c.forEach(({ p, v, gone }) => { if (p[0] === DAY && p[1] === 'bills' && p.length === 3 && v) Object.assign(S.bills.find(b => b.id === p[2]) || {}, v); if (p[0] === 'nu2_practice' && p[1] === 'added' && p.length === 3 && gone && !store.removed[p[2]]) { S.bills = S.bills.filter(b => b.id !== p[2]); S.demoTriaged?.delete(p[2]); } }); }); count(); S.follows = new Set(Object.entries(S.followersBy).filter(([, ids]) => ids.includes(S.me.id)).map(([id]) => id)); M.refresh('poll'); }
  }
}
start().catch(e => { console.error(e); document.body.innerHTML = '<main class="wk-pick"><h1>The practice week did not load</h1><p>Reload the page to try again.</p></main>'; document.documentElement.dataset.ready = '1'; });
