// Next Up 2: the first page (R-451, SHAPE.md). One job open, always in the same place; two more beside it; one line to everything that is with you. Nothing else stands here:
// what is new becomes a job, a line in "All with you" (withyou.js) or a line under your name.
// The open job is one page with fixed places: headline, bill, then the time and the buttons on the left and the paper on the right. Only the words change.
import * as M from './m.js';
import * as A from './act.js';
import * as C from './count.js';
import * as U from './ui.js';
import { S } from '../staff6/data.js';
import { KIT } from './kit.js';
import { APP } from './app.js';
import { write } from './links.js';
import { typed, mine as own, saveMine } from './keep.js';
import { can, hasPlan } from './can.js';
import { key } from './keys.js';
import * as W from './words.js';
import { how } from './reach.js';
import { soon } from './soon.js';
import { STAND_IN_HOURS } from '../staff6/model.js';
import { sinceBox, sinceWaits, lostBox } from './since.js';
import * as AWAY from './awayui.js';
import { followUps, askRests, isMuted, restDay } from './asks.js';
import { moves, withNumber } from './withyou.js';
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const { esc, does, line } = KIT, V = () => $('#v-next-up');
const tie = html => html.replace(/(\d) (AM|PM)/g, '$1&nbsp;$2').replace(/([A-Z][a-z]{2}) (\d+) (Jan|Feb|March|April|May|June|July|Aug|Sept|Oct|Nov|Dec)/g, '$1&nbsp;$2&nbsp;$3'), keep = s => tie(esc(s));   // a time or a date never breaks in two
const whole = html => html.replace(/\b[a-z]+-[a-z]+\b/gi, '<span class="nb">$&</span>');    // nor does a word with a hyphen
const phone = matchMedia('(max-width:999px)');
M.KIND.position = 'Choose our position';      // one word for it everywhere (FINDINGS 10)
let panel = null, timer = 0, shown = null, held = null, openAll = null, seenAt = 0;          // panel: the small choice open where the buttons were; held: a letter just approved, until the next is asked for; openAll: the paper that was opened to its end; seenAt: since when this job stands here

// ---------- the order ----------
const signs = j => /^(approve|second)$/.test(j.kind), flat = l => l.flatMap(j => [j, ...(j.more || [])]);
const holds = () => { if (held && (held.me !== M.me() || !(held.away || M.logOf().includes(held.e)) || !M.mine(M.me()).length || !M.anyJob(held.e.job))) held = null; return held; };
const signing = () => { const x = APP.openJob && M.anyJob(APP.openJob); return x && !x.done && /^(approve|second)$/.test(x.kind) && !M.has(x) && M.may(x) ? x : null; };
// Not now: until an hour, or for the rest of the day. The hour is kept beside the list of what was put down (keep.js, own().put), which each new day begins empty.
const backs = () => own().later || {}, wake = () => { const l = backs(); let any = false; Object.entries(l).forEach(([id, t]) => { const over = M.now() >= t; if (!over && M.isPut(id)) return; delete l[id]; any = true; if (over) M.pick(id); });
  // An ask put off for two weeks, or on a bill this person no longer pushes, lies at the end until then.
  flat(M.nextUp()).forEach(j => { if (M.asking(j) && !M.isPut(j.id) && j.id !== APP.openJob && (askRests(j.b) || isMuted(j.b))) { own().put.push(j.id); any = true; } }); if (any) saveMine(); };
/** when a job that was put down comes back: '11:00 AM', 'tomorrow', or '' */
export const backSays = id => { const b = M.isPut(id) && M.anyJob(id)?.b, r = b && askRests(b); return b && isMuted(b) ? 'when it has a hearing' : r ? `on ${M.date(M.toT(r))}` : sunk(id); };
const sunk = id => !M.isPut(id) ? '' : backs()[id] ? M.time(backs()[id]) : 'tomorrow';
const quarter = t => Math.ceil(t * 4) / 4, backAt = j => { const due = M.due(j).t, now = M.now(), t = quarter(due > now ? Math.min(now + 2, Math.max(due - 1, (now + due) / 2)) : now + 2); return due > now && t >= due ? null : t; };      // always before its own hour; null when there is no time left to put it down
/** what is with this person, in the order it is done (M.nextUp()).
 *  While one approval after another is read, the ones still to read follow at once, after what the Capitol closes within two hours. */
export function queue() {
  const all = M.nextUp();
  const left = run && run.me === M.me() && run.on ? all.filter(j => flat([j]).some(x => run.ids.includes(x.id))) : []; if (left.length < 2) return all;
  const hot = all.filter(M.closing); return [...hot, ...left.filter(j => !hot.includes(j)), ...all.filter(j => !hot.includes(j) && !left.includes(j))];      // an approval that closes soon is among them, by its hour
}
// Approvals follow one another in one run (testimony-5). The list is fixed when it begins, so "2 of 3" stays true while others come and go.
let run = null;
const runs = cur => { if (cur && signs(cur) && M.has(cur)) { if (!run || run.me !== M.me() || !run.ids.includes(cur.id)) run = { me: M.me(), ids: flat(M.nextUp()).filter(signs).sort((a, b) => M.due(a).t - M.due(b).t).map(j => j.id) }; run.on = true; } else if (run && !holds()) run.on = false; };
const nth = id => run && run.on && run.ids.length > 1 && run.ids.includes(id) ? `${run.ids.indexOf(id) + 1} of ${run.ids.length} to approve` : '';
const afterThis = id => { const i = run.ids.indexOf(id), x = [...run.ids.slice(i + 1), ...run.ids.slice(0, Math.max(i, 0))].find(x => M.inLine(x)); return x ? M.inLine(x) : null; };      // the one after it in the run, and after the last the ones that were skipped
// After an approval: what the Capitol closes soon, then the next one of the run, then the list.
const onAfter = (h, l) => { const f = l[0], n = run && run.me === M.me() && run.ids.includes(h.e.job) && afterThis(h.e.job); return n && !(f && !f.x && M.closing(f)) ? n : f; };
/** jobs that are no bill's step: a hearing that moved, a chair who did not answer, and what other pages put in (APP.extra). "with you" does not count them. */
export const extras = () => [...moves(), ...followUps(), ...APP.extra.flatMap(f => { try { return f() || []; } catch (e) { console.warn('extra', e?.message || e); return []; } })].map(x => ({ ...x, x: true, id: `x:${x.id}` }));
const extraOf = id => /^x:/.test(id || '') ? extras().find(x => x.id === id) || null : null;
const open = () => extraOf(APP.openJob) ? null : M.inLine(APP.openJob) || signing() || queue()[0] || null, openX = () => holds() ? null : extraOf(APP.openJob) || (open() ? null : extras().find(x => !x.aside) || null);
/** what stands open on the first page, for the list of all of it: a job, or one of the others */
export const current = () => openX() || (holds() ? queue()[0] : open()) || null;
/** the ones after the open one: jobs in their order, the others among them by their hour */
const coming = (cur, x) => { const l = queue().filter(j => j !== cur && !(j.more || []).includes(cur) && !(holds() && j.id === held.e.job)); extras().filter(e => !x || e.id !== x.id).forEach(e => { const t = e.until ?? 24, at = l.findIndex(j => !j.x && !M.closing(j) && !KIT.isLate(j) && M.due(j).t > t); l.splice(at < 0 ? l.length : at, 0, e); }); return l; };

// ---------- what a job says ----------
const andMore = j => (n => n ? ` <span class="nb">and ${n} more</span>` : '')((j.more || []).filter(x => !M.isPut(x.id)).length);
const tone = j => { const t = M.toneOf(j); return t === 'now' || t !== 'mate' && t !== 'nobody' ? '' : ' ' + t; };
const { isLate } = KIT;
// Why it is first, or what its hour means: one line. The clock and the large words beside it say the rest.
function why(j) {
  const first = queue()[0] === j, late = isLate(j) || j.late, past = M.isPast(j), down = backSays(j.id);
  if (down) return `Put off until ${down.replace(/^(on|when) /, '')}`;
  if (j.kind === 'check') return 'Say so here, so nobody has to ask';
  if (M.asking(j)) return `${j.bill} stops on ${M.date(j.cap)} unless it gets a ${j.kind === 'vote' ? 'vote' : 'hearing'}`;
  if (j.forAsk) return `${j.bill} stops on ${M.date(j.cap)} unless it gets a ${j.forAsk === 'vote' ? 'vote' : 'hearing'}`;
  if (M.closing(j)) { const l = M.left(j.cap).replace(' left', ''); return past ? `${first ? 'First, because it' : 'It'} is accepted for only ${l} more` : first ? `First, because testimony is due in ${l}` : `Testimony is due in ${l}`; }
  // Past the Capitol's deadline, or only behind our own day: two things, and each is said as itself (round 1).
  if (past) return first ? 'Late, so it comes first' : 'Late, still accepted';
  if (late) { const d = M.dayOf(j.missed); return `Late by our own day, since ${d === 0 ? M.time(j.missed) : d > -7 ? LONG[M.date(j.missed).slice(0, 3)] : M.date(j.missed)}`; }
  const d = M.due(j); return d.whose === 'team' ? `The Capitol’s deadline is ${M.when(d.then)}` : M.isToday(j) ? `Due at the Capitol in ${M.left(d.t).replace(' left', '')}` : 'The Capitol’s deadline';
}
// The last three quarters of an hour: that late testimony is still taken, and until when. Before that it would only be more to read.
const lastHour = j => !j.late && j.h && /^(write|fix|approve|second|file)$/.test(j.kind) && j.cap > M.now() && j.cap - M.now() <= .75 ? `After ${M.time(j.cap)} it counts as late, accepted until ${M.when(M.toT(j.h.scheduled_at))}` : '';
// By when: the picture, one large line, and one line more; a second one only for what would surprise: a hearing that moved, a day off, whose approval is enough.
function times(j) {
  if (j.kind === 'check') return { big: `Its hearing was ${M.when(j.start)}`, note: [why(j)] };
  const d = M.due(j), ask = M.asking(j), late = isLate(j) || j.late, big = ask && j.gone ? 'Ask now' : `${ask ? 'Ask by' : M.isPast(j) ? 'Accepted until' : /position|assign/.test(j.kind) ? 'Choose by' : d.whose === 'team' ? signs(j) ? 'Approve by' : 'Send it by' : 'By'} ${M.when(d.t)}`;
  const more = [ask && (M.lost(j.bill) ? M.lostSays(j.bill) : j.gone ? 'The time to post a notice has passed. Only the chair can still fit it in' : ''), lastHour(j), j.missedIt != null && M.movedSays(j), M.has(j) && M.lookedAfter(j), j.from != null && M.movedSays(j), !M.closing(j) && M.offSays(d.t), M.has(j) && !(late && phone.matches) && M.oneSays(j)].find(Boolean);      // who looks at it after them says more than the day off: on a Friday both are true. With two hours left the day off says nothing any more
  return { big, note: [why(j), more].filter(Boolean) };
}
const face = (j, told) => j.kind !== 'check' && M.isToday(j) ? `<div class="pic">${KIT.clock(M.due(j).t, 0, told)}</div>` : page(j.kind === 'check' ? j.start : M.due(j).t);
function page(t) {
  const [wd, n] = M.date(t).split(' ');
  return `<div class="pic nx-page"><svg viewBox="0 0 92 100" aria-hidden="true"><path d="M0 30V18A18 18 0 0 1 18 0H74A18 18 0 0 1 92 18V30Z" class="top"/><path d="M0 30H92V82A18 18 0 0 1 74 100H18A18 18 0 0 1 0 82Z" fill="#fff"/><text x="46" y="22" class="wd">${wd}</text><text x="46" y="83" class="dn">${n}</text></svg></div>`;
}
const hears = j => M.hearingsOf(j.bill).find(h => h.rows.some(x => x.id === j.h?.id)) || M.hearingsOf(j.bill)[0];
const LONG = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const said = (big, note) => `<div class="say"><b>${keep(big)}</b>${note.map(x => `<span class="nx-note">${keep(x)}</span>`).join('')}</div>`;

// ---------- the paper beside the job ----------
const FIRST = 34, WHOLE = 64, count = s => (String(s).match(/[^\s\u00a0]*[\p{L}\p{N}][^\s\u00a0]*/gu) || []).length;
// The request stands whole on top, then the first lines, which fade; one press opens it all. A letter that is there to be approved is never cut.
function firstLines(html, id, most = FIRST, bare = false) {
  const t = document.createElement('template'); t.innerHTML = html; const w = $('.words', t.content); if (!w) return html;
  // Every request, each with the paragraph it is about right under it.
  const asks = [...w.querySelectorAll('.comment')], ask = asks[0], about = c => { let p = c.previousElementSibling; while (p?.matches('.comment')) p = p.previousElementSibling; return p?.matches('.marked') ? p : null; };
  const its = [...w.querySelectorAll('.marked')]; if (ask || its.length) { w.prepend(...new Set(asks.map(c => [c, about(c)]).flat().filter(Boolean).concat(its))); $$('.to', w).forEach(e => e.remove()); }
  if (bare || ask) $('.band', t.content)?.remove();      // "Kris asked for a change" is said by the request itself
  if (count(w.textContent) - asks.reduce((n, c) => n + count(c.textContent), 0) <= most) return t.innerHTML;      // short enough to stand there whole: nothing to open
  let n = 0, cut = false; [...w.querySelectorAll(':scope > :not(.comment), :scope > dl > *')].filter(e => e.tagName !== 'DL').forEach(e => {
    const mine = its.includes(e); if (cut && !mine) return e.remove(); const c = count(e.textContent), room = mine ? FIRST : FIRST - n; n += c;
    if (c > room + 8) { e.textContent = `${e.textContent.trim().split(/\s+/).slice(0, Math.max(room, 8)).join(' ')}…`; cut = true; } else if (n >= FIRST) cut = true;
  });
  const gone = cut && n > 0; if (!gone) return t.innerHTML; w.classList.add('nx-fades'); w.removeAttribute('tabindex'); w.dataset.do = 'nx-read'; w.dataset.a = id;
  w.insertAdjacentHTML('afterend', `<button type="button" class="nx-read" ${does('nx-read', id)}>Read it all${line('down', 24)}</button>`); return t.innerHTML;
}
const hearing = j => {
  const h = hears(j); if (!h) return ''; const go = M.goSay(h), none = !go && !M.goUnread() && h.at > M.now(), at = `Hearing ${keep(M.dayOf(h.at) === 0 ? M.time(h.at) : `${M.day(h.at)} ${M.time(h.at)}`)}, <span class="nb">${esc(M.roomSay(h))}</span>`;
  const under = h.was ? keep(M.movedFrom(h)) : go ? esc(go) : none ? esc(M.nobodyYet()) : esc(M.stopName(h.by));
  return `<div class="nx-hearing"><p><b>${at}</b><span>${under}</span></p>${none ? `<button type="button" class="btn small second" ${does('nx-going', h.id)}>I’m going<span class="sr"> to the ${M.time(h.at)} hearing, ${esc(M.roomSay(h))}</span></button>` : ''}</div>`;
};
// The bill has a newer version than the one this testimony was begun on (testimony-12): a fact and its day, and no word on what changed.
const versionDay = b => { const v = new RegExp(`\\b${b.current_version.replace(/\s/g, '')}\\b`), r = (S.activity || []).filter(x => x.bill_id === b.id && v.test(String(x.action || x.body || x.title || '').replace(/([HSC]D) (\d)/g, '$1$2'))).sort((x, y) => String(x.occurred_at || x.created_at).localeCompare(String(y.occurred_at || y.created_at)))[0]; return r ? M.toT(r.occurred_at || r.created_at) : null; };      // the first line of its record that names the version; none there: no day is said
const newer = j => { const d = j.d, b = j.b?.raw; if (!d || !b?.current_version || (d.version || null) === b.current_version || /^(filed|cancelled)$/.test(d.status)) return ''; const t = versionDay(b); return `<p class="nx-newer">A newer version of the bill came out${t != null ? ` ${keep(M.date(t))}` : ''}</p>`; };
function paper(j) {
  const all = openAll === j.id, roomy = !phone.matches && innerHeight > 840 && j.kind !== 'write', short = (html, bare) => all ? html : firstLines(html, j.id, roomy ? WHOLE : FIRST, bare);
  if (M.asking(j)) {
    const to = M.chairsTo(j.b), c = M.committee(j.b.at[0]);
    const who = to.length ? to.map(l => `<button type="button" class="band sea to-chair" ${does('leaf', 'legislator', l.id)}><span><b>${esc(l.name)}</b>chairs ${esc(M.committee(l.chairsAll.find(x => j.b.at.includes(x)) || l.chairs).full)}</span>${line('next', 24)}</button><div class="reach">${l.phone ? `<a href="tel:${esc(l.phone.replace(/[^\d+]/g, ''))}">${line('phone', 28, 2.4)}${esc(l.phone)}</a>` : ''}${l.email ? `<span>${line('mail', 28, 2.4)}${KIT.mail(l.email)}</span>` : ''}</div>`).join('') : `<div class="band sea to-chair"><span><b>No chair named yet</b>${esc(c.full)}</span></div>`;
    return `<div class="sheet${to.length > 1 ? ' nx-two' : ''}">${short(`<div class="paper">${who}<div class="words" tabindex="0" role="region" aria-label="The message to send">${M.mail(j).map(p => `<p>${whole(keep(p)).replace(/\n/g, '<br>')}</p>`).join('')}</div>${KIT.also(j, 1)}</div>`)}<button type="button" class="hear nx-copy" ${does('copy', M.mail(j).join('\n\n'))}><span><b>Copy the message</b></span><i>${line('sheets', 28, 2.2)}</i></button></div>`;
  }
  const b = j.b, bare = j.kind === 'position' || j.kind === 'assign';
  // No position yet, or nobody to write: what stands here is what the bill would do, not a letter.
  const page = bare ? `<div class="paper"><div class="band quiet"><span>What it would do</span>${KIT.web(b.raw.state_url) ? `<a class="k-diff" href="${esc(b.raw.state_url)}" target="_blank" rel="noopener"><b>Read the bill</b><span class="sr">, opens the Capitol’s site</span></a>` : ''}</div><div class="words" tabindex="0" role="region" aria-label="What the bill would do"><p>${whole(keep(b.about || b.name))}</p></div></div>` : letter(j);
  const uncut = signs(j) || panel?.kind === 'change' || KIT.shown.has(j.id), ask = phone.matches && !uncut && j.comment; let above = false;      // on the phone the request stands above the clock, once
  const points = j.kind === 'write' && (b.position && b.position !== 'm' || b.position === 0 && M.pointsOn(j.bill).list.length) ? `<button type="button" class="nx-points" ${does('nx-points', j.bill)}>Talking points${line('next', 24)}</button>` : '';
  const news = signs(j) ? KIT.notSeenOn?.(j.bill) || 0 : 0, talk = news ? `<button type="button" class="nx-newer nx-talk" ${does('word', j.bill)}><span><b>${news} ${news === 1 ? 'message' : 'messages'}</b> on this bill you have not read</span>${line('next', 22, 3)}</button>` : '';
  return `<div class="sheet${uncut ? '' : ' nx-short'}">${talk}${newer(j)}${uncut ? page : short((ask ? page.replace(/<div class="comment[^>]*>.*?<\/div>/gs, c => !above && c.includes(esc(ask.text)) ? (above = true, '') : c) : page).replace(/(Started[^<]*?\.) Not approved yet\./, '$1'), !!ask)}${points}${hearing(j)}</div>`;
}
// While a change is being asked for, each paragraph can be pressed to say which one is meant, and what is typed shows where it will stand.
function letter(j) {
  if (!panel || panel.kind !== 'change' || !can.words) return KIT.letter(j); let i = 0;
  return KIT.letter(Object.assign({}, j, { comment: panel.text.trim() || panel.para != null ? { by: M.me(), mine: true, para: panel.para, text: panel.text || '…' } : null }))
    .replace(/<p(?: class="marked")?>(.*?)<\/p>/gs, (_, t) => { const n = i++, on = panel.para === n; return `<button type="button" class="nx-par" ${does('nx-para', n)} aria-pressed="${on}"><span class="sr">Paragraph ${n + 1}.</span><span${on ? ' class="marked"' : ''}>${t}</span></button>`; });
}

// ---------- what can be done: the buttons, or the small choice that takes their place ----------
const about = j => !can.words ? (w => w ? `They get your words ${w} at once` : 'They see your words with the testimony')(j ? how(j.by, 'changes_requested') : 'on Slack') : panel.para == null ? `About the whole testimony${(M.DEMO ? M.letter(j) : W.peek(j.d?.id)?.v) ? '. Press a paragraph to point at it.' : ''}` : `About paragraph ${panel.para + 1}`;
// "Not now, or not me": one line, and what it can mean in the shared menu. Each line says what comes of it before it is pressed.
const elseLines = id => { const j = M.inLine(id) || M.job(id); if (!j) return []; const today = M.isToday(j), alone = queue().length + extras().length < 2, give = A.canGive(j), put = M.has(j) && !alone;
  return [put && backAt(j) != null && { say: 'Later today', now: `Back at ${M.time(backAt(j))}`, press: ['nx-pause', id] }, put && !today && { say: 'Tomorrow', now: '', press: ['notnow', id] }, M.asking(j) && M.has(j) && { say: 'Later', now: `Back ${M.date(restDay(j.b))}`, press: ['ask-later', id] },
    give && { say: M.asking(j) || A.holds(j) ? 'Give to someone' : 'Hand over the bill', press: ['nx-give', id] }, j.kind === 'write' && j.h && KIT.mayNone(j.bill) && { say: 'No testimony this time', press: ['nt-open', j.bill, j.h.id] }, M.asking(j) && { say: 'Stop pushing this bill', now: 'Only for you', press: ['ask-mute', j.bill] }].filter(Boolean); };
const elseWise = j => { if (!elseLines(j.id).length) return ''; const id = `nn:${j.id}`; U.menu(id, '', () => elseLines(j.id)); return `<button type="button" class="nx-else" aria-haspopup="menu" aria-expanded="false" ${does('u-menu', id)}>${M.has(j) ? 'Not now, or not me' : 'Not me'}${line('next', 22, 3)}</button>`; };
function acts(j) {
  const k = M.kind(j), small = panel && panel.kind, by = j.by === M.me() ? 'yourself' : esc(j.by);
  if (small === 'give') return `<div class="choose"><b>Give it to</b><p class="about">${M.asking(j) || A.holds(j) ? `Only this ${M.asking(j) ? 'ask' : 'testimony'}.${M.isLead(j.b) ? ' You still lead the bill.' : ''}` : 'The whole bill goes to them, with everything on it.'}</p>${KIT.people('give', j.id, M.me(), AWAY.tileSay)}<div class="soft">${A.canLetGo(j) ? `<button type="button" ${does('nx-letgo', j.id)}>${M.isLead(j.b) ? 'Leave it to whoever opens it first' : `Give it back to ${esc(M.list(j.b.leads))}`}</button>` : ''}<button type="button" data-do="nx-cancel">Cancel</button></div></div>`;
  if (j.kind === 'write' && j.h && KIT.mayNone(j.bill) && KIT.noT.open === `${j.bill}|${j.h.id}`) return KIT.noForm(j.bill, j.h.id);
  if (small === 'change') return `<div class="choose"><label for="nx-words"><b>What should change?</b></label><textarea id="nx-words" rows="3" maxlength="600" aria-describedby="nx-about">${esc(panel.text)}</textarea>
    <p class="about" id="nx-about">${about(j)}</p>
    <button type="button" class="btn main" ${does('nx-send', j.id)}${panel.text.trim() ? '' : ' disabled'}>Send back to ${by}${line('tick')}</button><div class="soft"><button type="button" data-do="nx-cancel">Cancel</button></div></div>`;
  const from = typeof j.gave === 'string' && j.gave !== M.me() ? `${j.gave} gave it to you` : j.held != null && M.has(j) && (!M.isLead(j.b) || j.b.leads.length > 1) && j.d?.submitted_by !== M.meId() ? `It has been with you since ${M.when(j.held)}` : '', too = M.others(j), shares = too.length && j.any && M.can.begin && A.holds(j) && !signs(j);
  const shared = from || shares ? `<p class="nx-shared">${esc(from || `${M.any(too)} can do it too. Whoever opens it first has it`)}</p>` : '', skip = nth(j.id) && afterThis(j.id) ? `<button type="button" class="nx-else" ${does('nx-skip', j.id)}>Skip</button>` : '', soft = (h => h ? `<div class="soft">${h}</div>` : '')(skip + elseWise(j)) + shared;
  if (j.kind === 'position') return `<div class="choose">${KIT.positions('position', j.bill, true)}</div>${soft}`;
  if (j.kind === 'assign') return `<div class="choose">${KIT.people('assign', j.id, null, KIT.ledSay)}</div>${soft}`;
  if (M.asking(j) && M.mailed(j.id)) return KIT.sent(j);
  const second = j.kind === 'check' ? `<button type="button" class="btn second" ${does('notfiled', j.id)}>${esc(k.second)}</button>` : j.nodoc || (M.asking(j) && !M.chairsTo(j.b).length) || (k.out === 'letter' && !M.DEMO && !j.doc) ? '' : k.out ? `<button type="button" class="btn second" ${does('finish', j.id)}>${esc(k.second)}${line('tick')}</button>` : `<button type="button" class="btn second" ${does('nx-change', j.id)}>${esc(k.second)}</button>`;
  // Filing is a step of its own: the PDF, the Capitol's page, its questions with our answers (filing.js).
  const filing = k.out === 'capitol' && !j.nodoc ? KIT.main(j, 28) : '';
  // The letter argues for a side we have left: it is opened first, and the step that sends it on is a quiet one.
  if (M.turned(j)) { const files = k.out === 'capitol', quiet = files ? `<button type="button" ${does('finish', j.id)}>${esc(k.second)}</button>` : `<button type="button" ${does('main', j.id)}>${esc(k.main)}</button>`;
    return `<div class="acts">${KIT.reread(j)}${files ? filing.replace('btn main', 'btn second') : second}</div>${AWAY.nobodySay(j)}<div class="soft">${quiet}${skip}${elseWise(j)}</div>${shared}`; }
  // Opened from its bill's page by somebody who may approve it, while it is with a teammate: the dark button means yours, so here it is outlined (R-450, B12).
  const main = filing || KIT.main(j), theirs = signs(j) && !M.has(j);
  return `<div class="acts">${theirs ? main.replace('btn main', 'btn second') : main}${second}</div>${AWAY.nobodySay(j)}${soft}`;
}

// ---------- the open job ----------
const mateLine = j => { const l = M.lineOfJob(j.id).slice(1).filter(x => !M.isPut(x.id)); return l.length ? `<p class="nx-mates">${M.asking(j) ? 'Also' : 'Then'} ${keep(l[0].bill)}${l.length > 1 ? ` and ${l.length - 1} more` : ''}</p>` : ''; };      // the others of its kind, one after the other; each is a row in "All with you"
const nameLine = n => `<p class="name" data-name><button type="button" ${does('leaf', 'bill', n)}>${whole(esc(M.bill(n).name))}, <span class="nb"><b>${esc(n)}</b>${line('next', 24, 3)}</span></button></p>`;
const forCode = j => j.h && M.nextUp().some(x => x !== j && x.bill === j.bill && x.kind === j.kind) ? `<p class="nx-whom">For ${esc(M.committee(j.code).full)}</p>` : '', whom = j => forCode(j) + forWhom(j);
const forWhom = j => (t => t ? `<p class="nx-whom nx-for">${esc(t)}</p>` : '')(AWAY.forSay(j));
const field = (id, cls, head, time, does2, right) => `<article class="fld job open${cls}" data-k="job:${esc(id)}"><div class="g"></div><div class="in"><div class="head">${head}</div><div class="doing"><div class="time">${time}</div>${does2}</div>${right || ''}</div></article>`;
const opened = (j, told) => { const t = times(j), n = nth(j.id), ask = phone.matches && !signs(j) && panel?.kind !== 'change' && j.comment; return field(j.id, `${tone(j)}${panel ? ' nx-choosing' : ''}`, `<h1 class="d" tabindex="-1">${M.kind(j).title}</h1>${nameLine(j.bill)}${n ? `<p class="nx-run">${n}</p>` : ''}${whom(j)}${mateLine(j)}${ask ? `<p class="comment nx-asked">${KIT.asker(j) ? `<b>${esc(KIT.asker(j))} asked for a change:</b> ` : ''}${esc(ask.text)}</p>` : ''}`, `${face(j, told && !panel && !/^(position|assign)$/.test(j.kind))}${said(t.big, t.note)}`, acts(j) + (inHand() ? `<div class="nx-hand">${allLine()}${yellow()}</div>` : ''), paper(j)); };
// On a phone how much there is, and what is about to close, stand above the testimony and not under it (round 2).
const inHand = () => phone.matches && !panel;
// A job that is no bill's: its title, what it is about, and its one or two buttons.
const openedX = x => field(x.id, ' nx-x', `<h1 class="d" tabindex="-1">${esc(x.title)}</h1>${x.bill ? nameLine(x.bill) : ''}`, `${x.page != null ? page(x.page) : ''}${said(x.big || x.say || '', x.big ? [x.say].flat().filter(Boolean) : [])}`, x.acts || `<div class="acts"><button type="button" class="btn main" ${does(...x.press)}>${esc(x.label || 'Open it')}${line('next', 28)}</button></div>`, x.paper || '');
const nextSay = (j, safe = esc) => !j ? '' : j.done ? `${j.ids.length ? safe(M.who(j)) : 'Somebody'} filed it` : j.kind === 'second' ? M.secondAway(j).length ? 'It waits for the second approval' : `${safe(M.who(j))} gives the second approval next` : `${M.has(j) ? 'You file' : `${safe(M.who(j) || 'Somebody')} files`} it next`;
// Nothing else is with this person: the job leaves at once, so the line under it says who has it now.
APP.onward = e => /^(approve|second)$/.test(e.kind) && !M.mine(M.me()).length ? nextSay(M.anyJob(e.job), x => x) : '';

// ---------- beside it: the next ones, the line to all of it, and a teammate's last two hours ----------
const dayWord = t => { const d = M.dayOf(t); return d <= 0 ? M.time(t) : d === 1 ? 'Tomorrow' : M.date(t).split(' ').slice(0, 2).join(' '); };
const card = j => {
  if (j.x) return `<article class="nx-card" data-j="${esc(j.id)}"><p class="nx-at">${j.at ? esc(j.at) : j.until != null ? M.dayOnly(j.until) && M.dayOf(j.until) <= 0 ? 'Today' : keep(dayWord(j.until)) : 'When you can'}</p><h2><button type="button" class="cover" ${does('nx-open', j.id)}>${esc(j.title)}</button></h2><p class="nx-of">${esc([j.say].flat()[0] || '')}</p></article>`;
  const down = backSays(j.id), hot = !down && M.closing(j), t = M.due(j).t, at = hot ? M.left(j.cap) : down ? `Put off until ${down.replace(/^(on|when) /, '')}` : j.kind === 'check' ? 'Heard' : `${M.isPast(j) ? 'Late, accepted until ' : isLate(j) ? 'Late, due ' : ''}${dayWord(t)}`;
  return `<article class="nx-card${hot ? ' hot' : ''}" data-j="${esc(j.id)}"><p class="nx-at">${keep(at)}</p><h2><button type="button" class="cover" ${does('nx-open', j.id)}>${M.kind(j).title}</button></h2><p class="nx-of">${whole(esc(M.bill(j.bill).name))}, <span class="nb">${esc(j.bill)}</span>${andMore(j)}${hot ? `, <span class="nb">by ${M.time(j.cap)}</span>` : ''}</p>${whom(j)}</article>`;
};
// While approvals are read one after the other the count of them stands above, and several can be one job here: then the line says both numbers.
const allLine = () => { const l = C.withYou(), n = l.length, d = C.today().length, on = new Set(flat(l).map(j => j.bill)).size; return `<button type="button" class="nx-all" ${does('leaf', 'withyou')}>${n ? withNumber(n, d, run?.on && run.ids.length > n && on > n ? `${n} ${n === 1 ? 'job' : 'jobs'} on ${on} bills` : n, true) : KIT.todosDue() || 'All with you'}${line('next', 22, 3)}</button>`; };
const willRead = j => M.goesTo(j, j.ids[0]).includes(M.me());
const toRead = j => /^(write|fix)$/.test(j.kind) && willRead(j);
/** approved, due today and not filed by whoever has it: whoever approved it, or may, is told */
export const unfiled = j => !j.done && /^(file|late)$/.test(j.kind) && !M.has(j) && j.ids.length > 0 && j.cap > M.now() && (j.behind || M.dayOf(j.cap) <= 0) && (j.d?.approved_by === M.meId() || j.d?.second_approved_by === M.meId() || !!M.personOf(M.me())?.can_approve);
const outWithPassed = () => (l => l.some(M.shutToday) ? l : [])(M.stillOut());
const theirs = () => [...new Set(M.behind().filter(j => !M.has(j) && (M.admin() || j.by === M.me() || M.isLead(j.b) || toRead(j))).concat(M.state().jobs.filter(unfiled), outWithPassed()))].sort(M.outFirst), pressing = () => { const j = theirs()[0]; return j && (M.dayOf(j.cap) <= 0 || M.shutToday(j) || j.cap - M.now() <= C.HOURS) ? j : null; };
/** the testimony of teammates that touches you and is behind: a bill you lead, work you handed on, or what will come to you to approve */
export const behindYou = () => theirs();
// One yellow line, only when a teammate has under two hours left, or missed the Capitol's hour today, and only where you may do something about it.
const yellow = () => { const j = pressing(), shut = j && M.shutToday(j); return j && (shut || j.cap - M.now() <= C.HOURS) && !(j.id === M.stillOut()[0]?.id && $('.nx-out')) ? `<button type="button" class="nx-yellow" ${does('leaf', 'behind', j.id)}><span><b>${esc(M.others(j)[0] || M.who(j))}: testimony for ${esc(j.bill)}</b>, ${shut ? M.notYet(j) : M.left(j.cap)}</span></button>` : ''; };
// Your own that closes within two hours and is not the open one: on the phone it stands above the job.
const VERB = { file: 'File', late: 'File', fix: 'Fix', write: 'Write', approve: 'Approve', second: 'Approve', position: 'Position on', assign: 'Who leads' };
const pill = j => j ? `<button type="button" class="nx-pill" ${does('nx-open', j.id)}><span>${VERB[j.kind] || M.kind(j).title} ${esc(j.bill)}, <b>${M.left(j.cap)}</b></span>${line('next', 24, 3)}</button>` : '';
const beyond = (l, n) => (l.slice(n).find(t => !l.slice(0, n).some(x => x.bill === t.bill)) || l[n])?.bill || '';
const mail = most => { const l = M.unread(), more = l.length - most; return l.slice(0, most).map(t => `<button type="button" class="nx-msg" ${does('word', t.bill)}><span><b>${esc(t.who)} wrote:</b> ${esc(M.lineSays(t))}</span></button>`).join('') + (l.length && more > 0 ? `<button type="button" class="nx-msg nx-msg-more" ${does('word', beyond(l, most))}><span>and ${more} more</span></button>` : ''); };

// ---------- just approved: what happened, who has it now, and the next one when you ask for it ----------
// The letter stays where it is. The way on lies just under where Approve was: near the hand, but not where a second press of Approve would land.
function resting(h, next) {
  const j = M.anyJob(h.e.job), n = next && nth(next.id), say = !next ? '' : next.x ? next.title : `${n ? `${n.replace(' to approve', '')}, ` : ''}${M.lowTitle(next)}, ${next.bill}`;
  return field(j.id, ' done nx-held', `<h1 class="d" tabindex="-1">${esc(h.e.done)}</h1>${nameLine(j.bill)}`, `<div class="pic">${KIT.tick(100)}</div>${said(nextSay(j), [M.oneSays(j) || AWAY.secondSay(j, true)].filter(Boolean))}`, `<div class="acts"><i></i><button type="button" class="btn main" data-do="nx-next">Next: ${keep(say)}${line('next', 28)}</button></div>${M.canUndo(h.e) ? `<div class="soft"><button type="button" ${does('undo', h.e.n)}>Undo</button></div>` : ''}`, paper(j));
}

// ---------- nothing left to do ----------
function sun() {
  const at = (h, r) => { const a = h / 6 * Math.PI; return `${(50 + r * Math.sin(a)).toFixed(2)} ${(50 - r * Math.cos(a)).toFixed(2)}`; };
  let t = ''; for (let i = 0; i < 12; i++) t += `M${at(i, 44)}L${at(i, i % 3 ? 41.5 : 39)}`;
  return `<div class="dawn" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50"/><path class="marks" d="${t}"/><path class="hands" pathLength="1" d="M${at(10.35, 16)}L50 50L${at(1.35, 33)}"/></svg></div>`;
}
const takes = j => M.canTake(j) && !M.adminJob(j) && !(panel && panel.id === j.id) ? AWAY.backSay() || `<div class="soft"><button type="button" ${does('takeover', j.id)}>Take it over</button></div>` : '';
const passedSays = j => `${esc(j.bill)}: ${M.notYet(j)}. Accepted late until ${keep(M.when(j.cap))}`;
// Handed on with the time nearly out is not done. Until it is filed the page says who has it and how long is left, in their gold.
function out(j) {
  const was = M.passed(M.stillOut(), j), does2 = { approve: 'approves it', second: 'gives the second approval', file: 'files it', late: 'files it', fix: 'fixes it' }[j.kind] || 'has it';
  const w = M.who(j), all = M.others(j), told = all.filter(p => j.reminded?.[p]), left = all.filter(p => !j.reminded?.[p] && !M.isAway(M.idOf(p))), one = panel?.id === j.id && left.includes(panel.to) ? panel.to : left[0];
  const sign = x => /^(approve|second)$/.test(x.kind), same = !M.can.away ? [] : [...new Map(M.state().jobs.filter(x => !x.done && !x.soon && x.b !== j.b && x.cap === j.cap && x.d && j.d && sign(x) === sign(j) && !M.has(x) && x.ids.includes(j.ids[0])).map(x => [x.bill, x])).values()];
  const also = same.length ? `<p class="nx-mates"><span>Due at the same time</span>${same.map(x => `<button type="button" ${does('leaf', 'bill', x.bill)} aria-label="${esc(M.bill(x.bill).name)}, ${esc(x.bill)}">${esc(x.bill)}</button>`).join('')}</p>` : '';
  const gone = AWAY.approveSay(j) ? AWAY.nobodySay(j) : '';
  return `<article class="fld job open mate nx-out" data-k="job:${j.id}"><div class="g"></div><div class="in"><div class="head"><h1 class="d" tabindex="-1">${M.others(j).length < 2 ? `${esc(w)} has it` : j.kind === 'approve' ? 'Waiting for approval' : j.kind === 'second' ? 'Waiting for the second approval' : `With ${esc(w)}`}</h1><p class="name" data-name><button type="button" ${does('leaf', 'bill', j.bill)}>${whole(esc(M.bill(j.bill).name))}, <span class="nb"><b>${esc(j.bill)}</b>${line('next', 24, 3)}</span></button></p>${also}</div><div class="doing"><div class="time"><div class="pic">${KIT.clock(j.cap)}</div><div class="say"><b>${M.shutToday(j) ? `N${M.notYet(j).slice(1)}` : j.late ? `Accepted until <span class="nb">${esc(M.time(j.cap))}</span>` : M.left(j.cap)}</b><span class="nx-note">${M.shutToday(j) ? `Accepted late until ${keep(M.when(j.cap))}${/file|late/.test(j.kind) ? '' : '<br>'}` : ''}${/file|late/.test(j.kind) ? (M.shutToday(j) ? '' : 'Not filed yet') : gone ? '' : M.others(j).length > 1 && /approve|second/.test(j.kind) ? `${esc(w)} can ${does2.replace(/^(approve|give)s/, '$1')}${M.filesNext(j) === M.me() ? ', then you file it' : ''}` : `${esc(w)} ${does2} before ${M.filesNext(j) === M.me() ? 'you can file it' : 'it can be filed'}`}${M.shutToday(j) ? '' : `${gone && !/file|late/.test(j.kind) ? '' : '<br>'}${j.late ? 'Past the Capitol’s deadline' : `The Capitol’s deadline is ${keep(M.time(j.cap))}`}`}</span></div></div>${gone}<div class="acts">${told.map(p => `<p class="btn second nx-told">${j.reminded[p].mine ? KIT.nudged(p) : esc(M.remindedSays(j, p))}${line('tick')}</p>`).join('')}${!left.length ? '' : panel && panel.kind === 'nudge' && panel.id === j.id ? `<div class="choose nx-words">${left.length > 1 ? `<label class="nx-to">To <select class="p-select" data-nudgeto>${left.map(p => `<option${p === one ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></label>` : ''}<p>“${esc(A.nudgeSays(j, one))}”</p><button type="button" class="btn main" ${does('nudge1', j.id, one)}>Send to ${esc(one)}${line('tick')}</button><div class="soft"><button type="button" data-do="nx-cancel">Cancel</button></div></div>` : `<button type="button" class="btn main" ${does('nx-nudge', j.id)}>Nudge ${esc(one)}${line('next', 28)}</button>`}${takes(j)}</div>${was ? `<p class="nx-shared">${passedSays(was)}</p>` : ''}</div></div></article>`;
}
const elsewhere = () => `<p class="nx-try"><a class="btn main" href="#plan">Open My Plan${line('next', 28)}</a></p>`;
function yoursLater() {
  const me = M.personOf(M.me()); if (!me?.is_reviewer || me.is_admin || me.can_approve) return '';
  const from = j => M.toT(j.h.testimony_deadline) - STAND_IN_HOURS, l = M.state().jobs.filter(j => !j.done && j.kind === 'approve' && j.ids.length && !M.has(j) && !M.may(j) && j.d?.submitted_by !== M.meId() && j.h?.testimony_deadline && from(j) > M.now()).sort((a, b) => from(a) - from(b));
  if (!l.length) return ''; const who = [...new Set(l.flatMap(j => j.ids))].map(M.nameOfId), one = l.length === 1;
  return `<p class="nx-rest"><button type="button" class="nx-yours" ${does('approvals')}>${l.length} ${one ? 'waits' : 'wait'} for ${esc(who.length > 2 ? 'others' : M.list(who, 'or'))}. You can approve ${one ? 'it' : from(l[0]) === from(l[l.length - 1]) ? 'them' : 'the first'} from ${keep(M.when(from(l[0])))}</button></p>`;
}
const goes = h => M.goers(h).includes('You');      // not on the days you are away, as the hearing's own page says
// Beside open work, today's hearing you said you would go to: one quiet line (R-440).
const goesLine = () => { const l = M.hearings().filter(h => M.dayOf(h.at) === 0 && h.at + 1 > M.now() && goes(h)); return l.length ? `<button type="button" class="nx-goes" ${does('leaf', 'hearing', l[0].id)}>You are going: ${keep(M.time(l[0].at))}, ${esc(M.roomSay(l[0]))}${l.length > 1 ? `, and ${l.length - 1} more` : ''}</button>` : ''; };
/** the chairs you will ask, with more than a week to go: soonest first */
export const asksLater = () => M.state().jobs.filter(j => !j.done && j.soon && M.asking(j) && M.has(j)).sort((a, b) => M.due(a).t - M.due(b).t);
// Which ones, by name on a laptop, where there is room (theme 7: a manager's page said only a number).
const first3 = l => { const x = l.slice(0, 3).map(j => phone.matches ? j.bill : `${M.bill(j.bill).name}, ${j.bill}`), more = l.length - x.length; return phone.matches ? M.list(more ? [...x, `${more} more`] : x) : `${x.join('; ')}${more ? `; and ${more} more` : ''}`; };
// What comes next on a day with nothing due: the next hearing that is yours, and the first day something has to be asked for.
function ahead() {
  // A hearing where nothing is left for you to do comes after a day by which you have to ask for one (round 1).
  const toDo = h => goes(h) || C.withYou().some(j => flat([j]).some(x => h.bills.includes(x.bill))), ours = M.hearings().filter(h => goes(h) || h.bills.some(M.mineToo)), h = ours.find(h => goes(h) && M.dayOf(h.at) === 0) || ours[0], out = [];
  const asks = asksLater(), day = asks[0] && M.dayOf(M.due(asks[0]).t), same = asks.filter(j => M.dayOf(M.due(j).t) === day);
  if (h) { const l = h.bills.filter(M.mineToo), n = l.length; out.push({ t: goes(h) && M.dayOf(h.at) === 0 ? -2e9 : toDo(h) ? h.at : 1e8 + h.at, at: M.dayOf(h.at) > 1 ? M.date(h.at) : `${M.dayOf(h.at) ? 'Tomorrow ' : ''}${M.time(h.at)}`, title: `Hearing, ${M.roomSay(h)}`, say: `${n ? `${M.bill(l[0]).name}, ${l[0]}${n > 1 ? `, and ${n - 1} more` : ''}` : ''}${goes(h) ? `${n ? '. ' : ''}You are going` : ''}`, press: ['leaf', 'hearing', h.id] }); }
  // The number on the card is the number of rows it opens.
  if (same.length) out.push({ t: M.due(same[0]).t, at: M.date(M.due(same[0]).t), title: asks.length > 1 ? `Ask for ${asks.length} hearings` : M.titleOf(same[0]), say: asks.length > 1 ? `${asks.length === same.length ? 'All of them' : same.length === 1 ? 'The first' : same.length} by this day: ${first3(same)}` : `${M.bill(same[0].bill).name}, ${same[0].bill}`, press: asks.length > 1 ? ['leaf', 'asks'] : ['leaf', 'bill', same[0].bill] });
  // Whoever runs the team has no chair of their own to ask: theirs is the next day by which bills of the team must be asked for and nobody has (theme 7).
  const g = !same.length && M.admin() && !M.season().over ? C.byGate(C.unasked()).find(g => g.t < Infinity) : null;
  if (g) out.push({ t: g.t, at: M.date(g.t), title: `${g.list.length} of the team’s bills ${g.list.length === 1 ? 'needs' : 'need'} a hearing`, say: 'Nobody has asked the chair yet', press: ['to', '#ahead?who=all'] });
  extras().filter(x => x.aside).forEach(x => out.unshift({ t: phone.matches ? 1e9 : -1e9, at: x.say, title: x.title, say: '', press: x.press }));
  return out.sort((a, b) => a.t - b.t).map(x => `<article class="nx-card"><p class="nx-at">${keep(x.at)}</p><h2><button type="button" class="cover" ${does(...x.press)}>${esc(x.title)}</button></h2>${x.say ? `<p class="nx-of">${esc(x.say)}</p>` : ''}</article>`);
}
function ending() {
  const late = M.stillOut()[0], sea = M.season(), days = sea.opens == null ? 0 : M.dayOf(sea.opens), rest = !sea.over ? '' : days > 0 ? `The session opens ${days === 1 ? 'tomorrow' : keep(M.date(sea.opens).replace(/ \d{4}$/, ''))}` : 'The session has ended';
  if (late) return { html: out(late), cards: ahead(), pic: 112 };
  // People you signed up may still wait for you: then the day is not over, and My Plan says who (R-443). Nothing waits: nothing changes.
  const plan = rest ? null : APP.views.plan?.waits?.(), l = M.unread(), t = l[0], sorts = !rest && !plan && !t && !!(APP.places.sort && APP.toSort), risk = rest || plan ? [] : C.atRisk(), yours = risk.filter(r => r.who.includes(M.me()) || M.isLead(r.b)).length;
  const title = plan ? esc(plan.title) : rest ? 'Nothing due' : 'Nothing due today', main = (press, words) => `<p class="nx-try"><button type="button" class="btn main" ${does(...press)}>${words}${line('next', 28)}</button></p>`;
  const at = risk.length ? `<p class="nx-rest">${risk.length} of our bills ${risk.length === 1 ? 'is' : 'are'} at risk${yours ? yours === risk.length ? ', and yours' : `, ${yours} of them yours` : `, ${risk.length === 1 ? 'not' : 'none'} yours`}</p>` : '';
  // The chair you asked last has not answered: the day is not as empty as it looks, and the bill stops without one (round 2).
  const wait = rest || plan ? null : M.unanswered().filter(x => x.done === 'asked' && x.bill.ask && M.dayOf(x.stops) <= 14)[0], asked = wait ? `<p class="nx-rest">${esc(wait.bill.ask.by === M.me() ? 'You' : wait.bill.ask.by)} asked for <span class="nb">${esc(wait.bill.number)}</span> ${esc((d => M.dayOf(d) >= -1 ? M.day(d) : `on ${M.date(d)}`)(wait.bill.ask.at))}, no answer yet. It stops ${keep(M.date(wait.stops))}. <button type="button" class="nx-yours" ${does('answer', wait.bill.number)}>Write down the answer</button></p>` : '';
  const prep = rest ? extras().find(x => x.aside) : null, gov = sea.over && C.season().key === 'governor' ? C.governor(C.every(C.season().year, 'me')).length : 0;
  const strip = phone.matches && t && l.length === 1 ? `<button type="button" class="comment nx-strip" ${does('word', t.bill)}><span><b>${esc(t.who)}:</b> ${esc(M.lineSays(t))}</span></button>` : '';
  const said = strip || (t ? `<div class="nx-letter"><p class="comment"><b>${esc(t.who)} wrote:</b> ${esc(M.lineSays(t))}</p><p>About ${esc(M.bill(t.bill).name)}, <span class="nb">${esc(t.bill)}</span></p><p class="nx-letter-do"><button type="button" class="btn small second" ${does('word', t.bill)}>Answer ${esc(t.who)}</button>${l.length > 1 ? `<button type="button" class="nx-else" ${does('go', 'me/messages')}>${l.length - 1} more</button>` : ''}</p></div>` : '');
  const body = plan ? plan.html : rest ? `<p class="nx-rest">${rest}${gov ? `. ${gov} of your bills ${gov === 1 ? 'waits' : 'wait'} for the Governor` : ''}</p>${prep ? `<p class="nx-rest">${esc(prep.title)}, ${esc(prep.say.replace(/^[DT]/, x => x.toLowerCase()))}</p>${main(prep.press, esc(prep.label))}` : M.DEMO ? '' : days <= 0 ? main(['go', 'picture'], 'See the Big Picture') : `<p class="nx-try"><a class="btn main" href="${M.practise()}" target="_blank" rel="noopener">Try a busy day<span class="sr">, opens in a new tab</span>${line('out')}</a></p>`}`
    : `${yoursLater()}${asked || at}${sorts ? main(['leaf', 'sort'], APP.sortMany ? 'Sort new bills' : `Sort ${APP.toSort} new ${APP.toSort === 1 ? 'bill' : 'bills'}`) : hasPlan() && !S.me.is_admin ? elsewhere() : main(['go', 'picture'], 'See the Big Picture')}`;
  const quiet = (!t || !!strip) && !plan; return { cards: rest ? [] : ahead(), pic: 0, html: `<article class="fld job open${plan ? '' : ' done'}${quiet ? ' nx-quiet' : ''}" data-k="all"><div class="g"></div>${quiet ? sun() : ''}<div class="in"><h1 class="d" tabindex="-1">${title}</h1>${body}${said}</div></article>` };
}

// ---------- the page ----------
function stage(tall) {
  const h = holds(), x = openX(), cur = h || x ? null : open(), rest = !h && !x && !cur, end = rest ? ending() : null, l = rest ? [] : coming(cur, x), hot = phone.matches && !h ? l.find(j => !j.x && M.closing(j)) : null, after = l.filter(j => j !== hot), next = after.slice(0, phone.matches ? 1 : 2);
  const small = matchMedia('(max-width:1360px),(max-height:840px)').matches, pic = phone.matches ? innerHeight > 760 && !hot && !panel ? 104 : 74 : end ? end.pic : Math.max(small ? 84 : 104, Math.min(tall - (small ? 470 : 576), 180));
  // A job that is no bill's (what waits for an admin's yes) with nothing after it: the next dates stand beside it, as on a day with nothing due.
  const html = `<div class="nx-one">${h ? resting(h, onAfter(h, l)) : x ? openedX(x) : cur ? opened(cur, pic >= 170) : end.html}</div><div class="nx-side">${(end ? end.cards.slice(0, phone.matches ? 1 : 2) : x && !next.length ? ahead().slice(0, phone.matches ? 1 : 2) : next.map(card)).join('')}${cur && inHand() ? '' : allLine()}${end ? '' : goesLine()}${phone.matches ? '' : lostBox()}${phone.matches && !end ? '' : yellow()}</div>`;
  return { cls: rest ? 'nx-ended' : '', html, cur, x, pic, hot };
}

// ---------- draw ----------
// What has not changed is left alone. In what has, a button that is still there stays the same button, so focus comes back to it,
// also after a leaf that it opened is closed.
const sign = b => [b.dataset.do, b.dataset.a, b.dataset.b].join('|');
function put(el, html) {
  if (el.was === html) return false; const had = document.activeElement, mine = el.contains(had) && had.dataset.do ? had : null, old = new Map($$('button[data-do]', el).map(b => [sign(b), b]));
  el.was = html; el.innerHTML = html;
  $$('button[data-do]', el).forEach(b => { const o = old.get(sign(b)); if (!o) return; old.delete(sign(b)); [...o.attributes].forEach(a => { if (!b.hasAttribute(a.name)) o.removeAttribute(a.name); }); [...b.attributes].forEach(a => o.setAttribute(a.name, a.value)); o.replaceChildren(...b.childNodes); b.replaceWith(o); });
  if (mine && document.contains(mine)) mine.focus({ preventScroll: true }); return true;
}
// Somebody else finished the open job, or it left this list, while it was being read: the page says so and waits, as after an approval of one's own.
// Without this the next testimony slid in under the pointer, and a press meant for the first approved the second, unread (R-440, the first practice week).
let last = null, onShow = null;
function gone() {
  const was = last; if (!was || held || panel || was.me !== M.me() || (APP.openJob && APP.openJob !== was.id) || M.inLine(was.id) || !/^(approve|second)$/.test(was.kind) || M.logOf().some(e => e.job === was.id && e.n > was.n)) return;
  const j = M.anyJob(was.id), d = j && j.d; if (!j || !M.mine(M.me()).length) return;
  const by = was.kind === 'approve' && d?.approved_by !== was.by && j.approved ? `${j.approved} approved it` : was.kind === 'second' && j.seen ? `${j.seen} gave the second approval` : was.kind === 'second' && j.one ? 'It needs no second approval now' : d?.status === 'draft' ? 'It was sent back to be changed' : 'It is not with you any more';
  held = { e: { job: was.id, bill: was.bill, done: by, n: 0 }, me: M.me(), then: [], away: true }; APP.openJob = null; APP.rest(700); APP.say(`${was.bill}: ${by}`);
}
const top = () => M.logOf().reduce((n, e) => Math.max(n, e.n || 0), 0);
const PARTS = '<div class="nx-awaynotes"></div><div class="nx-top"></div><div class="stage"></div><div class="nx-low"></div>';
function draw(el) {
  wake(); if (el.offsetParent) gone(); el.classList.add('nx2');
  clearTimeout(timer); timer = 0; const cur0 = holds() ? null : open() || (panel && panel.kind === 'nudge' && M.stillOut()[0]) || null; if (panel && (!cur0 || panel.id !== cur0.id || panel.me !== M.me())) { if (panel.kind === 'change' && panel.me === M.me() && panel.text.trim() && !signs(M.inLine(panel.id) || {})) { const id = panel.id; setTimeout(() => { if (APP.leafId !== 'sooner') APP.leaf('sooner', id); }); } panel = null; }
  if (cur0 && KIT.noT.open && !KIT.noT.open.startsWith(cur0.bill + '|')) KIT.noT.open = null;
  if (!holds()) runs(openX() ? null : open()); else if (run) run.on = run.ids.includes(held.e.job);
  if (!$('.stage', el)) el.innerHTML = PARTS;
  const s = $('.stage', el), x = stage(s.clientHeight), cur = x.cur, k = M.me() + '|' + (cur ? cur.id + cur.kind : x.x ? x.x.id : ''), words = $('.words', s), at = words && shown === k ? words.scrollTop : null;
  put($('.nx-awaynotes', el), M.can.away ? AWAY.notes(true) : ''); put($('.nx-top', el), pill(x.hot));
  s.className = 'stage ' + x.cls; s.style.setProperty('--pic', (x.pic || 0) + 'px');
  const fresh = put(s, x.html) || s.querySelector('.filed'), low = $('.nx-low', el);
  if (phone.matches) { let b = $('.nx-since', low); if (!b) { low.innerHTML = '<div class="nx-loud"></div><div class="nx-mail"></div><div class="nx-since"></div>'; b = $('.nx-since', low); } put($('.nx-loud', low), x.cls === 'nx-ended' || x.cur && inHand() ? '' : yellow()); put($('.nx-mail', low), x.cls === 'nx-ended' ? '' : mail(1)); if (soon.since && !sinceWaits(b)) put(b, sinceBox()); } else if (low.innerHTML) low.innerHTML = '';
  fit(el); if (shown !== k) { APP.makeRoom?.(); seenAt = performance.now(); } shown = k;
  onShow = cur ? { id: cur.id, me: M.me() } : null; last = cur && cur.d ? { id: cur.id, kind: cur.kind, bill: cur.bill, me: M.me(), by: cur.d.approved_by, n: top() } : null;
  const w = $('.words', s); if (w?.tabIndex === 0 && w.scrollHeight <= w.clientHeight + 1) w.removeAttribute('tabindex'); if (fresh) { if (w && at != null) w.scrollTop = at; showComment(w); } edge(w);
}
function showComment(w) { const c = w && $('.comment', w); if (!c) return; const m = ($('.marked', w) || c).getBoundingClientRect(), r = c.getBoundingClientRect(), b = w.getBoundingClientRect(); if (r.bottom > b.bottom - 12 || r.top < b.top) w.scrollTop += Math.min(r.bottom - b.bottom + 28, m.top - b.top - 12); }
const edge = w => { if (w) w.classList.toggle('nx-more', w.scrollHeight - w.scrollTop - w.clientHeight > 6); };
document.addEventListener('scroll', ev => { if (ev.target.classList && ev.target.matches('.words') && V().contains(ev.target)) edge(ev.target); }, true);

// The places are fixed, so what has to give is the size of the words: a long headline steps down the type scale until its place holds it, and in a low window the picture stands beside the words.
function fit(el) {
  if (phone.matches) return; const o = $('.job.open', el), h = o && $('h1', o), doing = o && $('.doing', o); if (!h) return;
  const size = v => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(v)), full = e => !!e && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
  h.style.fontSize = h.style.whiteSpace = ''; [size('--t5b'), size('--t5')].forEach(v => { if (h.scrollWidth > h.clientWidth + 1) h.style.fontSize = v + 'px'; }); if (h.scrollWidth > h.clientWidth + 1) h.style.whiteSpace = 'normal';      // two chairs in one title take two lines
  o.classList.remove('nx-tight', 'nx-tighter'); if (doing) ['nx-tight', 'nx-tighter'].forEach(k => { if (full(doing) || full($('.time', doing))) o.classList.add(k); });
}

// ---------- motion ----------
// The new job comes in from the side it waited on; the ground changes colour under it. What only changed its words does not move.
function move(ms, gone) {
  const was = $('.job.open', V()), k0 = was?.dataset.k, c0 = was && getComputedStyle($('.g', was)).backgroundColor; draw(V()); if (APP.calm.matches) return;
  const o = $('.job.open', V()); if (!o || o.dataset.k === k0 && !o.matches('.done')) return; const c1 = getComputedStyle($('.g', o)).backgroundColor;
  if (c0 && c0 !== c1) $('.g', o).animate([{ backgroundColor: c0 }, { backgroundColor: c1 }], { duration: ms }); if (o.dataset.k === 'all') return dawn(o, ms); if (o.dataset.k === k0) return;
  $$('.head,.doing,.sheet', o).forEach(e => e.animate([{ opacity: 0, transform: `translateX(${gone < 0 ? -24 : 24}px)` }, { opacity: 1, transform: 'none' }], { duration: ms, easing: APP.EASE }));
}
function dawn(e, ms) {
  $('.in', e).animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms }); if (!$('.dawn', e)) return;
  $('.dawn svg', e).animate([{ transform: 'translate(-50%,60%)' }, { transform: 'translate(-50%,0)' }], { duration: ms, easing: APP.EASE });
  $('.hands', e).animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 1, offset: .4 }, { strokeDashoffset: 0 }], { duration: ms + 60, easing: 'ease-out' });
}
// On the phone the page is one long column: what opens, and what was just done, is brought under the header unless its heading is in sight.
const up = () => { const v = V(), o = $('.stage .open', v), h = o && $('h1,.filed', o); if (!phone.matches || !h) return; const a = v.getBoundingClientRect(), t = h.getBoundingClientRect(); if (t.top < a.top + 8 || t.bottom > a.top + a.height * .55) v.scrollTop += o.getBoundingClientRect().top - a.top; };
const settle = (ms, gone) => { move(ms, gone); const h = $('h1', V()); if (h && !APP.leafOpen) h.focus({ preventScroll: true }); up(); };
/** what opens next is what the list says is next (FINDINGS 1) */
const next = () => { const j = queue()[0]; return j ? j.id : null; };

// What was done stays for a moment with the name of what comes next, so that the next job is not taken for the last one (FINDINGS 22). An approval waits until the next one is asked for.
const MOMENT = 1200;
function play(moment, id, fn) {
  const mates = M.lineOfJob(id).slice(1).map(x => x.id), onward = () => mates.find(x => M.inLine(x)) || next();      // when one of a line is done, the next of the line takes its place
  held = null; const was = $('.job.open', V()), here = was && was.dataset.k === 'job:' + id, still = was && was.dataset.k.slice(4); panel = null;
  const e = fn(); if (!e) { draw(V()); return e; }
  const tell = () => { if (!phone.matches && !e.more && !e.unread) APP.undoLine(e); };      // done, and Undo: one place and one form, on both sizes (FINDINGS 12)
  if (moment === 'undo') { APP.openJob = id; settle(300, -1); return e; }
  if (moment === 'notnow') { APP.openJob = null; wake(); APP.openJob = mates.find(x => M.inLine(x) && !M.isPut(x)) || next(); settle(300); tell(); return e; }
  if (!here) { APP.openJob = M.job(still) || extraOf(still) ? still : onward(); settle(300); tell(); return e; }    // done from somewhere else: the open job stays open
  if ((e.kind === 'approve' || e.kind === 'second') && M.mine(M.me()).length) { held = { e, me: M.me(), then: mates }; APP.openJob = null; settle(260); const b = $('[data-do=nx-next]', V()); if (b) b.focus({ preventScroll: true }); return e; }
  APP.openJob = onward(); tell(); const go = () => { timer = 0; if (APP.view === 'next-up') settle(340, 1); }, x1 = openX(), n1 = x1 ? null : open(), then = x1 ? x1.title : n1 ? `${M.lowTitle(n1)}, ${n1.bill}` : '';
  if (APP.calm.matches) { go(); return e; }
  clearTimeout(timer); if (!open() && M.stillOut().length) { settle(340, 1); return e; }           // sent, but not filed: nothing turns green
  was.classList.add('done'); $('.in', was).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, fill: 'forwards' });
  const f = document.createElement('div'); f.className = 'filed'; f.innerHTML = `<span class="d">${esc(e.done)}</span>${e.tell ? `<p class="nx-then">${esc(e.tell.who)} has not been told</p>` : ''}${then ? `<p class="nx-then">Next: ${keep(then).replace(/([HS]B) (\d)/g, '$1&nbsp;$2')}</p>` : ''}${KIT.tick(148)}`; was.appendChild(f); f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
  $('.stage', V()).was = null; timer = setTimeout(go, then ? MOMENT : 320); return e;
}

// ---------- somebody approved it first, and what should change is typed already ----------
// The words stay, and go to whoever wrote the testimony as a message on the bill, if that is still wanted (round 1: they vanished with the box).
const writer = j => (p => p && p !== M.me() ? p : j.b.leads.find(x => x !== M.me()) || '')(j.d?.submitted_by ? M.nameOfId(j.d.submitted_by) : '');
U.panel('sooner', id => { const j = M.anyJob(id), t = typed('change:' + id), to = j && writer(j), by = j && (j.seen || j.approved); if (!j || !t && document.activeElement?.id !== 'nx-late') return { title: 'Nothing is left to send', html: '' };
  return { title: `${by && by !== M.me() ? `${esc(by)} approved it first` : 'It is not with you any more'}`, sub: `${esc(M.bill(j.bill).name)}, ${esc(j.bill)}`, html: `<div class="u-field"><label class="u-label" for="nx-late">Your words are here still. Nobody has seen them</label><textarea id="nx-late" rows="5" maxlength="600" data-keep="change:${esc(id)}">${esc(t)}</textarea><p class="u-note">As a message on the bill, the team can read them.</p></div>`,
    foot: `<button type="button" class="btn main" ${does('nx-tell', id)}>Send ${to ? `to ${esc(to)}` : 'as a message'}${line('next', 28)}</button><button type="button" class="btn second" ${does('nx-letwords', id)}>Leave it</button>` }; });
APP.saves('nx-tell');

// ---------- the presses only this screen has ----------
const redo = sel => { draw(V()); const f = $(sel, V()); if (f) f.focus({ preventScroll: true }); };
const cancel = () => { const k = panel && panel.kind; if (!k) return; panel = null; redo(k === 'give' ? '.nx-else[data-do=u-menu]' : `[data-do=nx-${k}]`); };
const shutWhile = async (sel, fn) => { const b = $(sel); if (b) b.readOnly = true; try { return await fn(); } finally { if (b) b.readOnly = false; } };
// An approval that has just come up takes no press for a second: a double press once approved the next one, unread.
const openNow = (id, gone) => { APP.openJob = id; panel = null; const j = M.inLine(id); APP.rest(j && signs(j) ? 1000 : 400); settle(300, gone); };
Object.assign(APP.verbs, {
  'nx-nudge': id => { panel = { id, me: M.me(), kind: 'nudge' }; redo('.nx-words .btn'); },
  nudge1: async (id, who) => { const was = panel; panel = null; if (!await APP.change(() => A.nudge(id, who), { stay: true }) && was && !panel) { panel = was; APP.redraw(); } },      // refused: whom you chose is still chosen (R-440)
  'nx-read': id => { openAll = id; redo('.sheet .words'); },
  'nx-going': async id => { if (await APP.change(() => A.going(M.hearing(id), true), { stay: true })) $('.open h1', V())?.focus({ preventScroll: true }); },
  'nx-next': () => { const h = holds(), l = h ? coming(null, null) : [], to = h && onAfter(h, l)?.id; held = null; openNow(to || next(), 1); if (h && M.canUndo(h.e) && $('#undo').hidden) { APP.undoLine(h.e); if (phone.matches) $('#undo').classList.add('small'); } },      // what was just approved can still be taken back while the next one is open (round 2)
  'nx-skip': id => { const j = afterThis(id); if (j) openNow(j.id, 1); },
  'nx-open': id => { const was = open(); held = null; if (was && was.id !== id && !/^x:/.test(id)) APP.picked(was.id, id); if (!/^x:/.test(id)) A.open(id); openNow(id); },
  'nx-pause': id => { const t = backAt(M.inLine(id)); APP.change(() => { const e = A.notNow(id), back = e.back, l = own().later ||= {}; e.ids.forEach(x => { l[x] = t; }); saveMine(); return { ...e, say: `${e.say.replace(/, not now$/, '')} ${e.ids.length > 1 ? 'come' : 'comes'} back at ${M.time(t)}`, back: async () => { e.ids.forEach(x => { delete backs()[x]; }); await back(); } }; }, { moment: 'notnow', job: id }); },
  'nt-open': (n, row) => { KIT.noT.open = `${n}|${row}`; KIT.noT.why = ''; APP.draw(); const i = document.querySelector('.view:not([hidden]) .nx-why, .nx-why'); if (i) i.focus(); },
  'nt-cancel': (n, row) => { KIT.noT.open = null; APP.draw(); const b = [...document.querySelectorAll(`[data-do=nt-open][data-b="${CSS.escape(row)}"], .nx-else[data-do=u-menu]`)].find(x => x.getClientRects().length); if (b) b.focus({ preventScroll: true }); },
  'nt-save': (n, row) => { const why = KIT.noT.why, job = M.jobsFor(n).find(x => x.kind === 'write' && String(x.h?.id) === String(row))?.id, open = APP.view === 'next-up' && job; APP.change(async () => { const e = await A.noTestimony(n, row, why); KIT.noT.open = null; return e; }, open ? { moment: 'finish', job } : { stay: true }); },
  'nt-back': (n, row) => APP.change(() => A.writeAfterAll(n, row), { stay: true }),
  'nx-letgo': id => { panel = null; const j = M.job(id); APP.change(() => A.letGo(id), j && M.isLead(j.b) ? { stay: true } : { moment: 'finish', job: id }); },
  'nx-give': id => { panel = { id, me: M.me(), kind: 'give' }; redo('.names button'); },
  'nx-change': id => { KIT.shown.delete(id); panel = { id, me: M.me(), kind: 'change', text: typed('change:' + id), para: null }; redo('#nx-words'); },
  'nx-points': n => APP.verbs.to(write({ v: 'bill', a: n, line: 'points' })),
  'nx-para': i => { panel.para = panel.para === +i ? null : +i; redo('#nx-words'); const t = $('#nx-words', V()); t.setSelectionRange(t.value.length, t.value.length); },   // point, then write; pressed again, it is the whole letter
  'nx-cancel': cancel,
  'nx-tell': async id => { const j = M.anyJob(id), t = typed('change:' + id).trim(), to = j && writer(j); if (!t) return; if (await shutWhile('#nx-late', () => APP.change(() => A.tell(j.bill, `${to ? `@${String(M.personOf(to)?.full_name || to).split(' ')[0]} ` : ''}${t}`), { stay: true }))) { typed('change:' + id, ''); APP.close(); } },
  'nx-letwords': id => { typed('change:' + id, ''); APP.close(); },
  // The box is shut while it saves: what was typed on meanwhile was neither sent nor kept (round 2).
  'nx-send': id => { const t = panel.text.trim(), p = panel.para; if (t) shutWhile('#nx-words', () => APP.change(async () => { const e = await A.askChange(id, p, t); typed('change:' + id, ''); return e; }, { moment: 'finish', job: id })); },
  notfiled: id => APP.change(() => A.notFiled(id), { moment: 'finish', job: id }),
});
document.addEventListener('change', ev => { if (ev.target.matches?.('[data-nudgeto]') && panel?.kind === 'nudge') { panel.to = ev.target.value; redo('[data-nudgeto]'); } });
document.addEventListener('input', ev => { if (ev.target.classList?.contains('nx-why')) KIT.noT.why = ev.target.value; });
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.classList?.contains('nx-why')) { ev.preventDefault(); ev.target.closest('.nx-none').querySelector('.btn').click(); } });
document.addEventListener('input', ev => {                                                // the words appear in the letter, under their paragraph, as they are typed
  if (ev.target.id !== 'nx-words' || !panel) return; panel.text = ev.target.value; typed('change:' + panel.id, panel.text); const c = $('.sheet .comment.mine', V()), t = panel.text.trim(), page = $('.sheet .paper', V());
  if (c && t) c.lastChild.data = ' ' + panel.text; else { const at = $('.words', page).scrollTop; page.outerHTML = letter(M.job(panel.id)); $('.words', V()).scrollTop = at; }
  const w = $('.words', V()); $('[data-do=nx-send]', V()).disabled = !t; showComment(w); edge(w); $('.stage', V()).was = null;
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && panel && APP.view === 'next-up' && !APP.leafOpen && V().contains(ev.target)) { ev.preventDefault(); cancel(); } });

// ---------- the keys ----------
// J and K open the next job and the one before it, in the order of "All with you". The heading has the focus, so a screen reader follows. Looking through them approves, sends, files and takes over nothing (home-47).
const mouse = matchMedia('(hover:hover) and (pointer:fine)');
// At an end it says so; an Undo that stands there is not written over.
const step = by => { if (!mouse.matches || panel) return false; if (holds()) { if (by > 0) APP.verbs['nx-next'](); return; } const l = coming(null, null), x = openX(), cur = x || open(), i = cur ? l.findIndex(j => j.id === cur.id || (j.more || []).some(m => m.id === cur.id)) : -1, to = l[i + by]; if (!cur || !to) { const say = by > 0 ? 'That is the last one' : 'That is the first one'; if ($('#undo').hidden) APP.tell(say); else APP.say(say); return; } openNow(to.id, by); };
key('j', 'The next job on Next Up', () => step(1), { on: 'next-up' }); key('k', 'The job before it', () => step(-1), { on: 'next-up' });
// While an approval is open. Approve is Shift and A, never a plain a: a letter meant for another window once approved two (19 Sep 2026).
const reading = () => { const j = APP.view === 'next-up' && mouse.matches && !holds() && !panel && !openX() && open(); return j && signs(j) ? j : null; }, press = s => { const b = $(`.open .acts ${s}, .open .soft ${s}`, V()); if (b) b.click(); return !!b; };
key('A', 'Shift and A: approve what is open', ev => !ev.shiftKey || ev.repeat ? false : performance.now() - seenAt > 1000 ? press('.btn:is([data-do=main],[data-do=finish])') : APP.tooSoon(), { on: () => !!reading() });
key('r', 'Ask for a change', () => press('[data-do=nx-change]'), { on: () => !!reading() });
key('o', 'Open its Google Doc', () => { const j = reading(), url = KIT.web(j.doc || j.d?.doc_url); if (M.DEMO) APP.leaf('outside', `doc:${j.id}`); else if (url) window.open(url, '_blank', 'noopener'); else return false; }, { on: () => !!reading() });
key('ArrowRight', 'Skip to the next approval', () => press('[data-do=nx-skip]'), { on: () => !!reading() });

// When what opened a leaf is gone by the time it closes, carry on from the open job.
let leafWas = false; ['click', 'keydown'].forEach(k => { window.addEventListener(k, () => { leafWas = APP.leafOpen; }, true); window.addEventListener(k, () => { if (leafWas && !APP.leafOpen && APP.view === 'next-up' && document.activeElement === document.body) { const h = $('h1', V()); if (h) h.focus({ preventScroll: true }); } }); });

APP.views['next-up'] = { shown: () => (onShow && onShow.me === M.me() && M.inLine(onShow.id) ? onShow.id : null), draw, play, up, resting: () => !!holds(), end: () => { const was = !!held; held = null; return was; } };
