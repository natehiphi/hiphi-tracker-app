// Next Up 2: one job open, always in the same place; the others beside it in the order they are due; what is done in the left margin.
// The open job is one page with fixed places: headline, bill, then the time and the buttons on the left and the letter on the right. Only the words change.
import * as M from './m.js';
import * as A from './act.js';
import { S } from '../staff6/data.js';
import { KIT } from './kit.js';
import { APP } from './app.js';
import { typed } from './keep.js';
import { can, hasPlan } from './can.js';
import * as W from './words.js';
import { how } from './reach.js';
import { soon } from './soon.js';
import { STAND_IN_HOURS } from '../staff6/model.js';
import { sinceBox, sinceWaits, fitSince } from './since.js';
import * as AWAY from './awayui.js';
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const { esc, does, line } = KIT, V = () => $('#v-next-up');
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const tie = html => html.replace(/(\d) (AM|PM)/g, '$1&nbsp;$2').replace(/([A-Z][a-z]{2}) (\d+) (Jan|Feb|March|April|May|June|July|Aug|Sept|Oct|Nov|Dec)/g, '$1&nbsp;$2&nbsp;$3'), keep = s => tie(esc(s));   // a time or a date never breaks in two
const day = t => `${M.day(t)} ${M.time(t)}`;                                             // "tomorrow 9:30 AM"
const whole = html => html.replace(/\b[a-z]+-[a-z]+\b/gi, '<span class="nb">$&</span>'), named = n => whole(KIT.named(n));    // nor does a word with a hyphen
const phone = matchMedia('(max-width:999px)');
let panel = null, timer = 0, shown = null, read = 0, held = null, unfold = false;          // panel: the small choice open where the buttons were; read: the letter's type size; held: a letter just approved, until the next is asked for

// ---------- what a job says ----------
// After an approval nothing new slides in under the pointer: the field says what was approved and waits.
const holds = () => { if (held && (held.me !== M.me() || !(held.away || M.logOf().includes(held.e)) || !M.mine(M.me()).length || !M.anyJob(held.e.job))) held = null; return held; };
// Somebody who may sign off testimony that is not on their list opens it here too (an admin, from the bill, a panel or search).
const signing = () => { const x = APP.openJob && M.anyJob(APP.openJob); return x && !x.done && /^(approve|second)$/.test(x.kind) && !M.has(x) && M.may(x) ? x : null; };
const open = () => M.inLine(APP.openJob) || signing() || M.nextUp()[0] || null;
// The others on a job's line, and how the line is named under its title: "HB 12 and 2 more".
const andMore = j => (n => n ? ` <span class="nb">and ${n} more</span>` : '')((j.more || []).length);
const tone = j => { const t = M.toneOf(j); return t === 'now' ? '' : ' ' + t; };
// Yours within two hours: how long is left, on its card and at the top of the phone (R-450). The order of the jobs does not change for it.
const close = j => { const t = M.due(j).t; return j.kind !== 'check' && t > M.now() && t - M.now() <= 2 ? M.left(t) : ''; };
const { isLate } = KIT;
// By when: the picture, one large line, and one line more. The Capitol's own closing time is the one other time there is.
function times(j) {
  const d = M.due(j), ask = M.asking(j), late = j.behind && j.kind !== 'late' && j.missed != null ? `${isLate(j) ? 'Late. ' : ''}It was${M.whyBehind(j).replace('Was', '')}` : '', team = d.whose === 'team', [wd, ...date] = M.date(d.t).split(' ');
  if (j.kind === 'check') return { late: '', big: `Its hearing was ${M.when(j.start)}`, note: 'Say so here, so nobody has to ask', brief: ['Heard', M.day(j.start)] };
  return {
    late, left: close(j),
    big: ask && j.gone ? 'Ask now' : `${ask ? 'Ask by' : j.late ? 'Until' : /position|assign/.test(j.kind) ? 'Choose by' : team ? (/approve|second/.test(j.kind) ? 'Approve by' : 'Send it by') : 'By'} ${M.when(d.t)}`,
    note: (j.forAsk ? `${j.bill} stops on ${M.date(j.cap)} unless it gets a ${j.forAsk === 'vote' ? 'vote' : 'hearing'}` : ask ? `${M.lost(j.bill) ? M.lostSays(j.bill) + '\n' : j.gone ? 'The time to post a notice has passed. Only the chair can still fit it in\n' : ''}${j.bill} stops on ${M.date(j.cap)} unless it gets a ${j.kind === 'vote' ? 'vote' : 'hearing'}` : j.late ? 'Late, but the Capitol still accepts it' : team ? `The Capitol’s deadline is ${M.when(d.then)}${j.from != null ? `\n${M.movedSays(j)}` : ''}` : M.isToday(j) ? `The Capitol closes in ${M.left(d.t).replace(' left', '')}${late ? '\n' + late : ''}` : late ? `${late}\nThis is the Capitol’s deadline` : 'The Capitol’s deadline') + (o => o ? '\n' + o : '')(j.missedIt != null && M.movedSays(j)) + (o => o ? '\n' + o : '')(lastHour(j)) + (o => o ? '\n' + o : '')(M.offSays(d.t)) + (o => o ? '\n' + o : '')(M.has(j) ? M.lookedAfter(j) || M.oneSays(j) : ''),
    // five days off or more, a weekday alone is read as this week's: then the date stands with it (R-440)
    brief: M.dayOnly(d.t) ? [`By ${wd}`, date.slice(0, 2).join(' ')] : [`${M.isToday(j) ? 'Today' : M.dayOf(d.t) > 4 ? `${wd} ${date.slice(0, 2).join(' ')}` : wd} ${j.late ? 'until' : 'by'}`, M.time(d.t)],
  };
}
// In the Capitol's last hour the open piece says what comes after it, or the deadline reads as the end (R-440).
const lastHour = j => !j.late && j.h && /^(write|fix|approve|second|file)$/.test(j.kind) && j.cap > M.now() && j.cap - M.now() <= 1 ? `After ${M.time(j.cap)} it counts as late, accepted until ${M.when(M.toT(j.h.scheduled_at))}` : '';
// A clock on what is due today, a calendar page on what is due later: round is now, square can wait.
const face = (j, told) => j.kind !== 'check' && M.isToday(j) ? `<div class="pic">${KIT.clock(M.due(j).t, 0, told)}</div>` : page(j.kind === 'check' ? j.start : M.due(j).t);
function page(t) {
  const [wd, n] = M.date(t).split(' ');
  return `<div class="pic nx-page"><svg viewBox="0 0 92 100" aria-hidden="true"><path d="M0 30V18A18 18 0 0 1 18 0H74A18 18 0 0 1 92 18V30Z" class="top"/><path d="M0 30H92V82A18 18 0 0 1 74 100H18A18 18 0 0 1 0 82Z" fill="#fff"/><text x="46" y="22" class="wd">${wd}</text><text x="46" y="83" class="dn">${n}</text></svg></div>`;
}
const hears = j => M.hearingsOf(j.bill).find(h => h.rows.some(x => x.id === j.h?.id)) || M.hearingsOf(j.bill)[0], heard = j => { const h = hears(j); return h ? `Hearing ${keep(day(h.at))}, <span class="nb">${esc(M.roomSay(h))}</span>` : ''; }, moved = h => h && h.was ? `<span class="nx-was">${keep(M.movedFrom(h))}</span>` : '';
const said = (t, note) => `<div class="say"><b>${keep(t.big)}</b>${t.left && !/closes in /.test(note || '') ? `<span class="nx-left">${t.left}</span>` : ''}${note ? `<span class="nx-note">${(x => t.late ? x.replace(keep(t.late), '<strong>$&</strong>') : x)(keep(note).replaceAll('\n', '<br>'))}</span>` : ''}</div>`;

// Today's hearing with none of us in the room is said on the job's own card (R-450). One press answers it, as in Week.
const alone = (h, when) => h && M.dayOf(h.at) === 0 && h.at > M.now() && !M.goUnread() && !M.goers(h).length ? `<div class="nx-lone"><p>${when ? `${M.time(h.at)} hearing` : ''}<b>${esc(M.nobodyYet())}</b></p><button type="button" class="btn small second" ${does('nx-going', h.id)}>I’m going<span class="sr"> to the ${M.time(h.at)} hearing, ${esc(M.roomSay(h))}</span></button></div>` : '';

// On a laptop it stands under the time, where there is room, and not under the testimony, where it covered the last lines (R-451).
const beside = j => phone.matches || panel || M.asking(j) ? '' : alone(hears(j), true);

// ---------- the paper beside the job ----------
let whole1 = null;                                                                        // the letter that is unfolded on the phone
function paper(j) {
  if (M.asking(j)) {
    const to = M.chairsTo(j.b), c = M.committee(j.b.at[0]), r = M.reach(j);
    const who = to.length ? to.map(l => `<button type="button" class="band sea to-chair" ${does('leaf', 'legislator', l.id)}><span><b>${esc(l.name)}</b>chairs ${esc(M.committee(l.chairsAll.find(x => j.b.at.includes(x)) || l.chairs).full)}</span>${line('next', 24)}</button><div class="reach">${l.phone ? `<a href="tel:${esc(l.phone.replace(/[^\d+]/g, ''))}">${line('phone', 28, 2.4)}${esc(l.phone)}</a>` : ''}${l.email ? `<span>${line('mail', 28, 2.4)}${esc(l.email)}</span>` : ''}</div>`).join('') : `<div class="band sea to-chair"><span><b>No chair named yet</b>${esc(c.full)}</span></div>`;
    return `<div class="sheet${to.length > 1 ? ' nx-two' : ''}">${`<div class="paper">${who}<div class="words" tabindex="0" role="region" aria-label="The message to send">${M.mail(j).map(p => `<p>${whole(keep(p)).replace(/\n/g, '<br>')}</p>`).join('')}</div>${KIT.also(j, 2)}</div>`}<button type="button" class="hear nx-copy" ${does('copy', M.mail(j).join('\n\n'))}><span><b>Copy the message</b></span><i>${line('sheets', 28, 2.2)}</i></button></div>`;
  }
  const h = hears(j), b = j.b;
  // No position yet, or nobody to write: what stands here is what the bill would do, not a letter.
  const page = j.kind === 'position' || j.kind === 'assign' ? `<div class="paper"><div class="band quiet"><span>What it would do</span>${KIT.web(b.raw.state_url) ? `<a class="k-diff" href="${esc(b.raw.state_url)}" target="_blank" rel="noopener"><b>Read the bill</b><span class="sr">, opens the Capitol’s site</span></a>` : ''}</div><div class="words" tabindex="0" role="region" aria-label="What the bill would do"><p>${whole(keep(b.about || b.name))}</p></div></div>` : letter(j);
  const fold = phone.matches && can.words && !/k-doc/.test(page) && !j.nodoc && j.kind !== 'position' && j.kind !== 'assign' && !j.comment && !M.changes(j) && !(panel && panel.kind === 'change') && whole1 !== j.id;      // words that changed are never folded away
  return `<div class="sheet${fold ? ' nx-fold' : ''}">${fold ? page.replace(/<\/div>\s*$/, `<button type="button" class="nx-read" ${does('nx-read', j.id)}>Read the whole testimony${line('down', 24)}</button></div>`) : page}${h ? `<button type="button" class="hear" ${does('leaf', 'hearing', h.id)}><span><b>${heard(j)}</b>${esc(M.stopName(h.by))}${moved(h)}</span>${line('next', 24)}</button>${phone.matches ? alone(h) : ''}` : ''}</div>`;
}
// While a change is being asked for, each paragraph can be pressed to say which one is meant, and what is typed shows where it will stand.
function letter(j) {
  if (!panel || panel.kind !== 'change' || !can.words) return KIT.letter(j); let i = 0;
  return KIT.letter(Object.assign({}, j, { comment: panel.text.trim() || panel.para != null ? { by: M.me(), mine: true, para: panel.para, text: panel.text || '…' } : null }))
    .replace(/<p(?: class="marked")?>(.*?)<\/p>/gs, (_, t) => { const n = i++, on = panel.para === n; return `<button type="button" class="nx-par" ${does('nx-para', n)} aria-pressed="${on}"><span class="sr">Paragraph ${n + 1}.</span><span${on ? ' class="marked"' : ''}>${t}</span></button>`; });
}

// ---------- what can be done: the buttons, or the small choice that takes their place ----------
const about = j => !can.words ? (w => w ? `They get your words ${w} at once` : 'They see your words with the testimony')(j ? how(j.by, 'changes_requested') : 'on Slack') : panel.para == null ? `About the whole testimony${(M.DEMO ? M.letter(j) : W.peek(j.d?.id)?.v) ? '. Press a paragraph to point at it.' : ''}` : `About paragraph ${panel.para + 1}`;
function acts(j, alone) {
  const k = M.kind(j), small = panel && panel.kind, by = j.by === M.me() ? 'yourself' : esc(j.by);
  if (small === 'give') return `<div class="choose"><b>Give it to</b>${KIT.people('give', j.id, M.me(), AWAY.tileSay)}<div class="soft">${A.canLetGo(j) ? `<button type="button" ${does('nx-letgo', j.id)}>${M.isLead(j.b) ? 'Leave it to whoever opens it first' : `Give it back to ${esc(M.list(j.b.leads))}`}</button>` : ''}<button type="button" data-do="nx-cancel">Cancel</button></div></div>`;
  if (j.kind === 'write' && j.h && KIT.mayNone(j.bill) && KIT.noT.open === `${j.bill}|${j.h.id}`) return KIT.noForm(j.bill, j.h.id);
  if (small === 'change') return `<div class="choose"><label for="nx-words"><b>What should change?</b></label><textarea id="nx-words" rows="3" maxlength="600" aria-describedby="nx-about">${esc(panel.text)}</textarea>
    <p class="about" id="nx-about">${about(j)}</p>
    <button type="button" class="btn main" ${does('nx-send', j.id)}${panel.text.trim() ? '' : ' disabled'}>Send back to ${by}${line('tick')}</button><div class="soft"><button type="button" data-do="nx-cancel">Cancel</button></div></div>`;
  // Said only when it is so: somebody else can begin this one too.
  const too = M.others(j), from = typeof j.gave === 'string' && j.gave !== M.me() ? `${j.gave} gave it to you` : j.held != null && M.has(j) && (!M.isLead(j.b) || j.b.leads.length > 1) && j.d?.submitted_by !== M.meId() ? `It has been with you since ${M.when(j.held)}` : '', shared = too.length || from ? `<p class="nx-shared">${esc([from, too.length ? `${M.any(too)} can do it too${j.any && M.can.begin && A.holds(j) && !/^(approve|second)$/.test(j.kind) ? '. Whoever opens it first has it' : ''}` : ''].filter(Boolean).join('. '))}</p>` : '', give = A.canGive(j), l = [j.kind === 'write' && j.h && KIT.mayNone(j.bill) ? `<button type="button" ${does('nt-open', j.bill, j.h.id)}>No testimony this time</button>` : '', give ? `<button type="button" ${does('nx-give', j.id)}>${M.asking(j) || A.holds(j) ? 'Give to someone' : 'Hand over the bill'}</button>` : '', alone ? '' : `<button type="button" ${does('notnow', j.id)}>Not now</button>`].join(''), soft = `${l ? `<div class="soft">${l}</div>` : ''}${shared}`;
  if (j.kind === 'position') return `<div class="choose">${KIT.positions('position', j.bill, true)}</div>${soft}`;
  if (j.kind === 'assign') return `<div class="choose">${KIT.people('assign', j.id, null, p => AWAY.tileSay(p, true) || KIT.few(M.working().filter(b => M.isLead(b, p)).length, 'bill'))}</div>${soft}`;
  if (M.asking(j) && M.mailed(j.id)) return KIT.sent(j);
  const second = j.kind === 'check' ? `<button type="button" class="btn second" ${does('notfiled', j.id)}>${esc(k.second)}</button>` : j.nodoc || (M.asking(j) && !M.chairsTo(j.b).length) || (k.out === 'letter' && !M.DEMO && !j.doc) ? '' : k.out ? `<button type="button" class="btn second" ${does('finish', j.id)}>${esc(k.second)}${line('tick')}</button>` : `<button type="button" class="btn second" ${does('nx-change', j.id)}>${esc(k.second)}</button>`;
  // The letter argues for a side we have left: it is opened first, and the step that sends it on is a quiet one.
  if (M.turned(j)) { const files = k.out === 'capitol', quiet = files ? `<button type="button" ${does('finish', j.id)}>${esc(k.second)}</button>` : `<button type="button" ${does('main', j.id)}>${esc(k.main)}</button>`;
    return `<div class="acts">${KIT.reread(j)}${files ? KIT.main(j).replace('btn main', 'btn second') : second}</div>${AWAY.nobodySay(j)}<div class="soft">${quiet}${l}</div>${shared}`; }
  // Opened from its bill's page by somebody who may approve it, while it is with a teammate: the dark button means yours, so here it is outlined (R-450, B12).
  const main = KIT.main(j), theirs = /^(approve|second)$/.test(j.kind) && !M.has(j);
  return `<div class="acts">${theirs ? main.replace('btn main', 'btn second') : main}${second}</div>${AWAY.nobodySay(j)}
    ${soft}`;
}

// ---------- the three sizes of a job: open, folded, and a row when many wait ----------
// The other bills on this line stand under it, each one press away.
const mateLine = j => { const l = M.lineOfJob(j.id).slice(1); return l.length ? `<p class="nx-mates"><span>Also waiting</span>${l.map(x => `<button type="button" ${does('nx-open', x.id)} aria-label="${esc(M.titleOf(x))}, ${esc(M.bill(x.bill).name)}, ${esc(x.bill)}">${esc(x.bill)}</button>`).join('')}</p>` : ''; };
// Somebody new writing their first testimony needs to know what the bill does, and where the points are (R-440): the bill's page's own line, two lines at most.
const aboutBill = j => { const b = M.bill(j.bill); return `<div class="nx-about">${b.about && b.about !== b.name ? `<p>${esc(b.about)}</p>` : ''}${b.position && b.position !== 'm' || b.position === 0 && M.pointsOn(j.bill).list.length ? `<button type="button" ${does('nx-points', j.bill)}>Talking points</button>` : ''}</div>`; };
const opened = (j, alone, told) => { const t = times(j); return `<article class="fld job open${tone(j)}${panel ? ' nx-choosing' : ''}" data-k="job:${j.id}"><div class="g"></div><div class="in"><div class="head"><h1 class="d" tabindex="-1">${M.kind(j).title}</h1><p class="name" data-name><button type="button" ${does('leaf', 'bill', j.bill)}>${whole(esc(M.bill(j.bill).name))}, <span class="nb"><b>${esc(j.bill)}</b>${line('next', 24, 3)}</span></button></p>${forWhom(j)}${j.kind === 'write' ? aboutBill(j) : ''}${mateLine(j)}</div><div class="doing"><div class="time">${face(j, told && !panel)}${said(t, t.note)}</div>${beside(j)}${acts(j, alone)}</div>${paper(j)}</div></article>`; };
// The whole field answers a press; the button in it is what the keyboard and a screen reader use, and the words lie above it.
const title = j => `<h2 class="d"><button type="button" class="cover" ${does('nx-open', j.id)} aria-label="${M.kind(j).title}, ${esc(M.bill(j.bill).name)}, ${esc(j.bill)}">${M.kind(j).title}</button></h2>`;
const field = (j, cls, inner) => `<article class="fld job${tone(j)}${cls}" ${does('nx-open', j.id)} data-k="job:${j.id}"><div class="g"></div><div class="in">${title(j)}${inner}</div></article>`;
const folded = (j, cls) => { const t = times(j); return field(j, cls, `<p class="name" data-name>${named(j.bill)}${andMore(j)}</p>${whom(j)}<div class="time">${face(j)}${said(t, M.asking(j) ? (M.due(j).whose === 'team' ? `Stops ${M.date(j.cap)}` : 'or it stops') : j.late ? 'Late, but still accepted' : (n => `${isLate(j) && !n.startsWith('Late') ? 'Late. ' : ''}${n}`)(t.note.split('\n')[0]))}</div>`); };
// Two letters for one bill: each says for whom it is.
const forCode = j => j.h && M.nextUp().some(x => x !== j && x.bill === j.bill && x.kind === j.kind) ? `<p class="nx-whom">For ${esc(M.committee(j.code).full)}</p>` : '', whom = j => forCode(j) + forWhom(j);
// Done for somebody who is away: whose, and when they are back (away.js).
const forWhom = j => (t => t ? `<p class="nx-whom nx-for">${esc(t)}</p>` : '')(AWAY.forSay(j));
// In a list of many, whose it is stands under the time: a line of its own in the narrow column wrapped to three and printed over the next row (R-440).
const row = j => { const { brief: t, left } = times(j), f = AWAY.forShort(j); return field(j, ' nx-row', `<p class="name">${whole(esc(M.bill(j.bill).name))}, <b class="num">${esc(j.bill)}</b>${andMore(j)}</p>${forCode(j)}<p class="by">${isLate(j) ? '<span class="nx-left">Late.</span>' : ''}<span>${t[0]}</span><b>${t[1]}</b>${left ? `<span class="nx-left">${left}</span>` : ''}${f ? `<span class="nx-for">${esc(f)}</span>` : ''}</p>`); };

// ---------- with others: how many and with whom, which opens Bills; and, where there is room, each bill and until when, which opens that bill ----------
const signs = j => /^(approve|second)$/.test(j.kind), till = j => j.kind === 'check' ? `Heard ${keep(M.when(j.start))}` : `${signs(j) ? 'Approve by' : 'By'} ${keep(M.when(M.due(j).t))}`;      // Did it go in? has no deadline, only a hearing that is over
// What waits for approval has two times, and each says whose it is (R-450).
const thenYou = j => signs(j) && M.filesNext(j) === M.me() ? `<span>You file by ${keep(M.when(j.cap))}</span>` : '';
// On one line, where the bills are not named, the first of each (R-451): the approver's comes first and is the one that can be missed.
const firstBy = jobs => { const one = jobs.length === 1, by = l => keep(`by ${M.when(Math.min(...l))}`), first = one ? '' : ' the first', a = jobs.every(signs) ? `${one ? '' : ','}${first} ${by(jobs.map(j => M.due(j).t))}` : '', f = jobs.every(j => M.filesNext(j) === M.me()) ? `${a ? '. You' : ', then you'} file${first} ${by(jobs.map(j => j.cap))}` : ''; return a || f ? `<span class="nx-then">${a}${f}</span>` : ''; };
function mates(cls, room) {
  const w = M.waiting(), jobs = w.flatMap(g => g.jobs).sort((a, b) => M.due(a).t - M.due(b).t); if (!jobs.length) return '';
  const who = [...new Set(w.map(g => g.who))], plainly = who.length < 3 && !who.some(x => / or /.test(x)), names = plainly ? who.join(' and ') : jobs.every(j => /approve|second/.test(j.kind)) ? 'waiting for approval' : 'with the team';
  return `<div class="fld mate others${cls}" data-k="mates"><div class="g"></div><div class="in"><button type="button" class="cover" ${jobs.every(j => /approve|second/.test(j.kind)) ? does('approvals', 'mine') : does('go', 'bills')}><b>${jobs.length}</b><span>${plainly ? `with ${names}${w.length === 1 ? ' ' + w[0].what : ''}` : names}${firstBy(jobs)}${(t => t ? `<br><span class="nx-gone">${esc(t)}</span>` : '')(jobs.map(j => AWAY.approveSay(j, true)).find(Boolean))}</span></button>${cls ? '' : `<div class="theirs">${jobs.map(j => `<button type="button" ${does('leaf', 'bill', j.bill)}><span class="what">${named(j.bill)}</span>${room ? face(j) : ''}<span class="till">${room ? `<b>${till(j)}</b>${who.length > 1 ? `<span>${esc(M.who(j))}</span>` : ''}` : who.length > 1 ? `${esc(M.who(j))}, ${till(j).replace(/^[ABH]/, x => x.toLowerCase())}` : till(j)}${thenYou(j)}</span></button>`).join('')}</div>`}</div></div>`;
}

// ---------- just approved: what happened, who has it now, and the next one when you ask for it ----------
const nextSay = j => !j ? '' : j.done ? `${j.ids.length ? esc(M.who(j)) : 'Somebody'} filed it` : j.kind === 'second' ? M.secondAway(j).length ? 'It waits for a second look' : `${esc(M.who(j))} takes a second look next` : `${M.has(j) ? 'You file' : `${esc(M.who(j) || 'Somebody')} files`} it next`;
function after(e) { const j = M.anyJob(e.job); return e.then ? e.then : e.kind === 'file' || e.kind === 'late' ? 'The team can see it' : (e.kind === 'approve' || e.kind === 'second') && j && !j.done ? nextSay(j) + (w => w ? `. ${w}` : '')(M.oneSays(j) || AWAY.secondSay(j, true)) : ''; }
// The letter stays where it is. The way on lies just under where Approve was: near the hand, but not where a second press of Approve would land.
function resting(h, next) {
  const j = M.anyJob(h.e.job);
  return `<article class="fld job open done nx-held" data-k="job:${j.id}"><div class="g"></div><div class="in"><div class="head"><h1 class="d" tabindex="-1">${esc(h.e.done)}</h1><p class="name" data-name><button type="button" ${does('leaf', 'bill', j.bill)}>${whole(esc(M.bill(j.bill).name))}, <span class="nb"><b>${esc(j.bill)}</b>${line('next', 24, 3)}</span></button></p></div><div class="doing"><div class="time"><div class="pic">${KIT.tick(100)}</div><div class="say"><b>${nextSay(j)}</b>${(w => w ? `<span class="nx-note">${esc(w)}</span>` : '')(M.oneSays(j) || AWAY.secondSay(j, true))}</div></div>${beside(j)}<div class="acts"><i></i><button type="button" class="btn main" data-do="nx-next">Next: ${esc(M.lowTitle(next))}, ${keep(esc(next.bill))}${line('next', 28)}</button></div>${M.canUndo(h.e) ? `<div class="soft"><button type="button" ${does('undo', h.e.n)}>Undo</button></div>` : ''}</div>${paper(j)}</div></article>`;
}

// ---------- nothing left to do ----------
// The clock again, with no time running out: its hands make a tick, and it comes up over the edge like the sun.
function sun() {
  const at = (h, r) => { const a = h / 6 * Math.PI; return `${(50 + r * Math.sin(a)).toFixed(2)} ${(50 - r * Math.cos(a)).toFixed(2)}`; };
  let t = ''; for (let i = 0; i < 12; i++) t += `M${at(i, 44)}L${at(i, i % 3 ? 41.5 : 39)}`;
  return `<div class="dawn" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50"/><path class="marks" d="${t}"/><path class="hands" pathLength="1" d="M${at(10.35, 16)}L50 50L${at(1.35, 33)}"/></svg></div>`;
}
// Whoever may finish it can do so from here, and need not find the same button on the bill (R-440: the second lead of a bill nudged the first, who came an hour after the deadline).
const takes = j => M.canTake(j) && !M.adminJob(j) && !(panel && panel.id === j.id) ? AWAY.backSay() || `<div class="soft"><button type="button" ${does('takeover', j.id)}>Do it yourself</button></div>` : '';
const passedSays = j => `${esc(j.bill)}: ${M.notYet(j)}. Accepted late until ${keep(M.when(j.cap))}`;
// Handed on with the time nearly out is not done. Until it is filed the page says who has it and how long is left, in their gold.
function out(j) {
  const was = M.passed(M.stillOut(), j), does2 = { approve: 'approves it', second: 'takes a second look', file: 'files it', late: 'files it', fix: 'fixes it' }[j.kind] || 'has it';
  // With several who can approve, the sender picks one. Whoever was reminded already is named, with who did it, and Nudge stands for the others: one reminder to one of them is no reason to hide it (R-440).
  const w = M.who(j), all = M.others(j), told = all.filter(p => j.reminded?.[p]), left = all.filter(p => !j.reminded?.[p] && !M.isAway(M.idOf(p))), one = panel?.id === j.id && left.includes(panel.to) ? panel.to : left[0];
  // Several of theirs due at the same hour are all named here, as the nudge below asks for them all (R-440).
  const sign = x => /^(approve|second)$/.test(x.kind), same = !M.can.away ? [] : [...new Map(M.state().jobs.filter(x => !x.done && !x.soon && x.b !== j.b && x.cap === j.cap && x.d && j.d && sign(x) === sign(j) && !M.has(x) && x.ids.includes(j.ids[0])).map(x => [x.bill, x])).values()];
  const also = same.length ? `<p class="nx-mates"><span>Due at the same time</span>${same.map(x => `<button type="button" ${does('leaf', 'bill', x.bill)} aria-label="${esc(M.bill(x.bill).name)}, ${esc(x.bill)}">${esc(x.bill)}</button>`).join('')}</p>` : '';
  const gone = AWAY.approveSay(j) ? AWAY.nobodySay(j) : '';
  return `<article class="fld job open mate nx-out" data-k="job:${j.id}"><div class="g"></div><div class="in"><div class="head"><h1 class="d" tabindex="-1">${M.others(j).length < 2 ? `${esc(w)} has it` : j.kind === 'approve' ? 'Waiting for approval' : j.kind === 'second' ? 'Waiting for a second look' : `With ${esc(w)}`}</h1><p class="name" data-name><button type="button" ${does('leaf', 'bill', j.bill)}>${whole(esc(M.bill(j.bill).name))}, <span class="nb"><b>${esc(j.bill)}</b>${line('next', 24, 3)}</span></button></p>${also}</div><div class="doing"><div class="time"><div class="pic">${KIT.clock(j.cap)}</div><div class="say"><b>${M.shutToday(j) ? `N${M.notYet(j).slice(1)}` : j.late ? `Late, until <span class="nb">${esc(M.time(j.cap))}</span>` : M.left(j.cap)}</b><span class="nx-note">${M.shutToday(j) ? `Accepted late until ${keep(M.when(j.cap))}${/file|late/.test(j.kind) ? '' : '<br>'}` : ''}${/file|late/.test(j.kind) ? (M.shutToday(j) ? '' : 'Not filed yet') : gone ? '' : M.others(j).length > 1 && /approve|second/.test(j.kind) ? `${esc(w)} can ${does2.replace(/^(approve|take)s/, '$1')}${M.filesNext(j) === M.me() ? ', then you file it' : ''}` : `${esc(w)} ${does2} before ${M.filesNext(j) === M.me() ? 'you can file it' : 'it can be filed'}`}${M.shutToday(j) ? '' : `${gone && !/file|late/.test(j.kind) ? '' : '<br>'}The Capitol closes at ${keep(M.time(j.cap))}`}</span></div></div>${gone}<div class="acts">${told.map(p => `<p class="btn second nx-told">${j.reminded[p].mine ? KIT.nudged(p) : esc(M.remindedSays(j, p))}${line('tick')}</p>`).join('')}${!left.length ? '' : panel && panel.kind === 'nudge' && panel.id === j.id ? `<div class="choose nx-words">${left.length > 1 ? `<label class="nx-to">To <select class="p-select" data-nudgeto>${left.map(p => `<option${p === one ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></label>` : ''}<p>“${esc(A.nudgeSays(j, one))}”</p><button type="button" class="btn main" ${does('nudge1', j.id, one)}>Send to ${esc(one)}${line('tick')}</button><div class="soft"><button type="button" data-do="nx-cancel">Cancel</button></div></div>` : `<button type="button" class="btn main" ${does('nx-nudge', j.id)}>Nudge ${esc(one)}${line('next', 28)}</button>`}${takes(j)}</div>${was ? `<p class="nx-shared">${passedSays(was)}</p>` : ''}</div></div></article>`;
}
// Asked is not answered. While the bill can still stop, the page says so, in the Capitol's blue, because the next move is the chair's.
function waits(x, more) {
  const b = x.bill, n = b.number, all = M.chairsOf(b), left = all.filter(id => !M.told(M.wordOf(b, id))), c = M.legislator(left[0] || all[0]), some = left.length < all.length;
  return `<article class="fld job open sea nx-out" data-k="job:${n}"><div class="g"></div><div class="in"><div class="head"><h1 class="d" tabindex="-1">${esc(M.askSays(b))}</h1><p class="name" data-name><button type="button" ${does('leaf', 'bill', n)}>${whole(esc(b.name))}, <span class="nb"><b>${esc(n)}</b>${line('next', 24, 3)}</span></button></p></div><div class="doing"><div class="time">${page(x.stops)}<div class="say"><b>${keep(`Stops ${M.date(x.stops)}`)}</b><span class="nx-note">Unless it gets a ${x.vote ? 'vote' : 'hearing'}${some ? `<br>${esc(M.eachSays(b))}` : ''}</span></div></div><div class="acts"><button type="button" class="btn main" ${does('answer', n)}>${!some ? 'Write down the answer' : left.length ? 'Write down their answer' : 'Change their answer'}${line('next', 28)}</button></div><div class="soft">${c ? `<button type="button" ${does('leaf', 'legislator', c.id)}>${esc(c.name)}${c.phone ? `, ${esc(c.phone)}` : ''}</button>` : ''}${more ? `<button type="button" ${does('togate', b.gate.id)}>${more} more asked, no answer yet</button>` : ''}</div></div></div></article>`;
}
/** practice only: this person has nothing to do on the practice morning, so the page says who has (R-441: Nate's list is empty since Kris leads the bills without a coalition) */
// The made-up coordinator (?as=CC) is on nobody else's list, so a way to Kris's day has no way back: My Plan is offered in its place (R-443's testers, 26 Dec 2026).
const elsewhere = () => { if (hasPlan() && !S.me.is_admin) return `<p class="nx-try"><a class="btn main" href="#plan">Open My Plan${line('next', 28)}</a></p>`; const x = M.busiest(); return !x ? '' : `<p class="nx-try"><a class="btn main" href="${KIT.asWho(x.who)}">See ${esc(x.who)}’s day</a><span>In this practice copy, ${esc(x.who)} has the most to do: ${x.n === 1 ? 'one job' : `${x.n} jobs`}.</span></p>`; };
// Testimony that waits for the approver and will be yours to approve too once its deadline is near (the second lookers, R-103). Said, so that "on top of it" is not read as nothing waiting (R-440).
function yoursLater() {
  const me = M.personOf(M.me()); if (!me?.is_reviewer || me.is_admin || me.can_approve) return '';
  const from = j => M.toT(j.h.testimony_deadline) - STAND_IN_HOURS, l = M.state().jobs.filter(j => !j.done && j.kind === 'approve' && j.ids.length && !M.has(j) && !M.may(j) && j.d?.submitted_by !== M.meId() && j.h?.testimony_deadline && from(j) > M.now()).sort((a, b) => from(a) - from(b));
  if (!l.length) return ''; const who = [...new Set(l.flatMap(j => j.ids))].map(M.nameOfId), one = l.length === 1;
  return `<p class="nx-rest"><button type="button" class="nx-yours" ${does('approvals')}>${l.length} ${one ? 'waits' : 'wait'} for ${esc(who.length > 2 ? 'others' : M.list(who, 'or'))}. You can approve ${one ? 'it' : from(l[0]) === from(l[l.length - 1]) ? 'them' : 'the first'} from ${keep(M.when(from(l[0])))}</button></p>`;
}
const goes = h => M.goers(h).includes('You');      // not on the days you are away, as the hearing's own page says
/** today's or tomorrow's hearing you were going to, called off: what said "You are going" does not simply vanish (R-440) */
const calledOff = () => M.state().hearings.filter(h => h.cancelled && !M.stillOn(h) && M.goingTo(h).includes(M.meId()) && (M.dayOf(h.at) === 0 || M.dayOf(h.at) === 1)).map(h => `<button type="button" class="nx-later nx-goes nx-off" ${does('leaf', 'hearing', h.id)}>Called off${M.dayOf(h.at) ? ' tomorrow' : ''}: ${keep(M.time(h.at))}, ${esc(M.roomSay(h))}</button>`).join('')
  + M.movedAway().filter(({ was, h }) => [was, h.at].some(t => M.dayOf(t) === 0 || M.dayOf(t) === 1)).map(({ was, h }) => `<button type="button" class="nx-later nx-goes nx-off" ${does('leaf', 'hearing', h.id)}>Moved: ${M.dayOf(was) === 0 ? '' : M.dayOf(was) === 1 ? 'tomorrow’s ' : `${keep(M.date(was))}, `}${keep(M.time(was))} is now ${M.dayOf(h.at) === 0 ? (M.dayOf(was) === 0 ? '' : 'today, ') : M.dayOf(h.at) === 1 ? 'tomorrow, ' : `${keep(M.date(h.at))}, `}${keep(M.time(h.at))}, ${esc(M.roomSay(h))}</button>`).join('');
// Where each stands, in a few words from what is already worked out: a list of names does not say what is at risk (R-440).
function stateOf(b) { const n = b.number, h = M.hearingsOf(n)[0], a = M.answer(n), t = M.askDay(n); return h ? `Hearing ${M.when(h.at)}` : b.stage !== 'second' ? a.where : b.position == null ? 'No position yet' : b.refused || b.asked ? M.askSays(b) : a.promised || a.heard || (!b.at.length ? 'No committee yet' : t != null ? `Ask by ${M.date(t)}` : M.noneYet(b)); }
function ending() {
  const late = M.stillOut()[0], asked = late ? [] : M.unanswered(), hang = asked[0];
  const sea = M.season(), days = sea.opens == null ? 0 : M.dayOf(sea.opens), rest = sea.over ? (days > 0 ? `The Legislature opens ${days === 1 ? 'tomorrow' : `on ${keep(M.date(sea.opens))}, in ${days} days`}` : 'The session has ended') : '';
  // People you signed up may still wait for you: then the day is not over, and My Plan says who (R-443). Nothing waits: nothing changes.
  const plan = late || hang || rest ? null : APP.views.plan?.waits?.();
  // With a message unread the day is not said to be done (R-440: "You are on top of it" over a colleague's request for that same day).
  const read = M.unread().length, sorts = !late && !hang && !rest && !plan && toSort(), quiet = read ? `No testimony to do. ${read} ${read === 1 ? 'message' : 'messages'} to read.` : rest || M.missedLately().concat(M.notKnown()).some(x => x.mine) ? 'Nothing to do today' : sorts ? 'Nothing due today' : 'You are on top of it';
  // A hearing you said you are going to is yours here too, whoever leads its bills; one of today's that you go to comes first (R-440).
  const ours = M.hearings().filter(h => goes(h) || h.bills.some(M.mineToo)), next = ours.find(h => goes(h) && M.dayOf(h.at) === 0) || ours[0];
  const led = next ? next.bills.filter(M.mineToo) : [], heard = led.length ? led : next ? next.bills.slice(0, 3) : [], unsaid = next && !led.length ? next.bills.length - heard.length : 0;
  const cap = (M.billRows('mine').find(r => r.tone === 'capitol') || { bills: [] }).bills.filter(b => !heard.includes(b.number) && !(hang && b === hang.bill)), others = late && M.waiting().flatMap(g => g.jobs).length === 1 ? '' : mates(' nx-flat');
  // One bill: where it is on its way, drawn as the stops on a line.
  const way = (b, here) => { const a = M.answer(b.number); return `<ol class="nx-way">${M.journey(b).map(s => `<li class="${s.state}"${s.state === 'now' ? ' aria-current="step"' : ''}><i>${s.state === 'done' ? line('tick', 24, 3.4) : ''}</i><span>${s.state === 'now' ? `<b>${esc(a.where)}</b>${here ? '' : a.next ? `Hearing ${keep(a.next)}` : a.promised ? keep(a.promised) : a.heard ? keep(a.heard) : b.ask?.answer === 'said_no' ? `The chair said no.${a.needs ? ` It needs a hearing by ${esc(a.needs)}` : ''}` : M.askDay(b.number) != null && !b.asked ? `Ask for a hearing ${keep(`by ${M.date(M.askDay(b.number))}`)}` : a.needs ? `Needs a hearing by ${esc(a.needs)}` : 'No hearing set'}` : s.name}</span></li>`).join('')}</ol>`; };
  const hearing = !next ? '' : `<div class="fld sea nx-soon" ${does('leaf', 'hearing', next.id)} data-k="soon"><div class="g"></div><div class="in"><h2 class="d"><button type="button" class="cover" ${does('leaf', 'hearing', next.id)}>Hearing ${keep(day(next.at))}</button></h2><p class="room">${esc(M.roomSay(next))}${goes(next) ? '. <b>You are going</b>' : ''}</p>${heard.map(n => `<p>${named(n)}</p>`).join('')}${unsaid ? `<p>and ${unsaid} more</p>` : ''}${!cap.length && heard.length === 1 ? way(M.bill(heard[0]), true) : ''}</div></div>`;
  const list = !cap.length ? '' : cap.length === 1 ? `<div class="fld sea nx-only" ${does('leaf', 'bill', cap[0].number)} data-k="only"><div class="g"></div><div class="in"><h2 class="d"><button type="button" class="cover" ${does('leaf', 'bill', cap[0].number)}>${esc(cap[0].name)}, <span class="nb">${cap[0].number}</span></button></h2>${way(cap[0])}</div></div>`
    : `<div class="fld sea nx-list" data-k="list"><div class="g"></div><div class="in"><h2 class="d">${cap.length} more of your bills are at the Capitol</h2><div class="bills" tabindex="-1">${cap.map(b => `<button type="button" ${does('leaf', 'bill', b.number)}><span>${named(b.number)}<span class="nx-state">${esc(stateOf(b))}</span></span>${line('next', 24)}</button>`).join('')}</div></div></div>`;
  const side = [calledOff(), hearing, others, next ? list : list.replace(' more of', ' of')].filter(Boolean);
  return { cls: 'nx-ended', cols: side.length ? 'minmax(0,1fr) minmax(360px,36%)' : 'minmax(0,1fr)', pic: late || hang ? 112 : 0, html: `${late ? out(late) : hang ? waits(hang, asked.filter(x => x.stops === hang.stops && !x.vote === !hang.vote).length - 1) : `<article class="fld job open${plan ? '' : ' done'}${rest && !side.length ? ' nx-quiet' : ''}" data-k="all"><div class="g"></div>${plan ? '' : sun()}<div class="in"><h1 class="d${read && !plan ? ' nx-unread' : ''}" tabindex="-1">${plan ? esc(plan.title) : quiet}</h1>${rest ? '' : yoursLater()}${rest ? `<p class="nx-rest">${rest}</p>${M.DEMO ? '' : `<p class="nx-try"><a class="btn main" href="${M.practise()}" target="_blank" rel="noopener">Try a busy day<span class="sr">, opens the practice copy in a new tab</span>${line('out')}</a><span>Last session’s bills, on a Monday in March. Nothing is sent.</span></p>`}` : ''}${plan ? plan.html : sorts ? `<p class="nx-try"><button type="button" class="btn main" ${does('leaf', 'sort')}>Sort ${APP.sortMany ? 'new bills' : many(APP.toSort, 'new bill', 'new bills')}${line('next', 28)}</button>${APP.sortFirst < Infinity ? `<span>First hearing ${keep(M.date(APP.sortFirst))}</span>` : ''}</p>` : !rest && M.DEMO ? elsewhere() : ''}</div></article>`}${side.length ? `<div class="nx-after">${side.join('')}</div>` : ''}` };
}

// ---------- the stage ----------
// Two places that never move: the open job, and one column beside it with the others in the order they are due and, under them, what is with a teammate.
// Your jobs lie over one another where their colours differ; two of the same colour have a gap between them.
function stage(tall) {
  const all = M.mine(M.me()), h = holds(), cur = h ? null : open(); if (!h && !cur) return ending();
  // The job at hand and up to four lines more. The rest wait under one line; nothing due today ever does.
  const others = M.nextUp().filter(j => j !== cur && !(j.more || []).includes(cur)), near = others.filter(j => !j.later).slice(0, 4), shows = others.filter(j => near.includes(j) || M.isToday(j) || j.kind === 'check'), hidden = others.filter(j => !shows.includes(j));
  const rest = unfold ? shows.concat(hidden) : shows, many = phone.matches ? rest.length > 0 : rest.length > 2, small = matchMedia('(max-width:1360px),(max-height:840px)').matches, over = h ? 'leaf' : M.toneOf(cur);
  const next4 = hidden.slice().sort((a, b) => M.due(a).t - M.due(b).t)[0], later = hidden.length ? `<button type="button" class="nx-later" data-do="nx-later" aria-expanded="${unfold}">${unfold ? 'Show fewer' : `Later: ${hidden.length} more, the next by ${keep(M.when(M.due(next4).t))}`}</button>` : '';
  const pic = phone.matches ? 72 : Math.max(small ? 92 : 112, Math.min(tall - (small ? 508 : 592), 248)), gold = mates(many ? ' nx-line' : '', !rest.length);
  // On the day, a hearing you are going to stands in one quiet line beside your work too: the tile for it is drawn only when nothing is open.
  const there = M.hearings().find(h => M.dayOf(h.at) === 0 && goes(h)), going = calledOff() + (there ? `<button type="button" class="nx-later nx-goes" ${does('leaf', 'hearing', there.id)}>You are going: ${keep(M.time(there.at))}, ${esc(M.roomSay(there))}</button>` : '');
  const lap = (j, i) => (M.toneOf(j) === over ? ' nx-own' : '') + (!i ? '' : M.toneOf(rest[i - 1]) === M.toneOf(j) ? ' nx-gap' : ' nx-under');
  const side = many ? `<div class="nx-rows">${rest.map((j, i) => row(j).replace('data-k=', `style="z-index:${rest.length - i}" data-k=`)).join('')}</div>` : rest.map((j, i) => folded(j, lap(j, i)).replace('data-k=', `style="z-index:${rest.length - i}" data-k=`)).join('');
  const html = `<div class="nx-one">${h ? resting(h, M.job(next(true))) : opened(cur, all.length < 2, pic >= 100)}</div>${phone.matches && pressing() ? urgent() : ''}${side || going || gold || later ? `<div class="nx-side${rest.length || later || going ? '' : ' nx-theirs'}" style="--over:var(--${over})">${side}${later}${going}${gold}</div>` : ''}`;
  return { cls: many ? 'nx-many' : side || going || gold || later ? '' : 'nx-alone', cols: side || going || gold || later ? 'minmax(0,1fr) var(--col)' : 'minmax(0,1fr)', html, cur, pic };
}

// ---------- the left margin ----------
// Whose these are, said once, in the same shape as the gold field: 3 with you, 2 with Malia.
// On the phone the first screen holds only the open job, so a teammate's last two hours are also said up here, in one line.
// One under two hours is said first; else one that passed today.
const count = () => { const n = M.nextUp().length, j = phone.matches && (holds() || open()) && pressing(), hot = j && (M.shutToday(j) || j.cap - M.now() <= 2 ? j : theirs().find(M.shutToday)), shut = hot && M.shutToday(hot), at = holds() ? null : open(), own = phone.matches && M.nextUp().filter(x => x !== at && !(x.more || []).includes(at) && close(x)).sort((a, b) => M.due(a).t - M.due(b).t)[0];
  return n ? `<b>${n}</b>with you${own ? `<button type="button" class="nx-hot nx-mine" ${does('nx-open', own.id)}><span><b>${esc(own.bill)}</b>: ${close(own)}</span></button>` : ''}${hot ? `<button type="button" class="nx-hot" ${does('leaf', 'team')}><span><b>${esc(shut ? hot.bill : M.others(hot)[0])}</b>: ${shut ? M.notYet(hot) : `${esc(hot.bill)}, ${M.left(hot.cap)}`}</span></button>` : ''}` : ''; };
function past() {
  const word = e => /^Hearings asked for on /.test(e.say || '') ? e.say : e.kind === 'ask' ? `${e.bill}, hearing asked for` : e.kind === 'vote' ? `${e.bill}, vote asked for` : e.say, h = holds();
  const undo = e => M.canUndo(e) ? `<button type="button" ${does('undo', e.n)} aria-label="Undo, ${esc(e.say)}">Undo</button>` : '';
  // Somebody given a job and nudged about it since has been told (R-440).
  const untold = e => e.tell && !M.anyJob(e.tell.id)?.reminded?.[e.tell.who], saidNow = e => e.tell && !untold(e) ? word(e).replace(`. ${e.tell.who} has not been told`, '') : word(e);
  const tell = e => untold(e) ? `<button type="button" ${does('tellmate', e.tell.id, e.tell.who)}>Tell ${esc(e.tell.who)}</button>` : '';
  const done = M.doneToday().filter(e => !h || e !== h.e).slice(-3).reverse(), set = M.logOf().filter(e => e.notNow && e.who === M.me()).pop(), note = set && M.canUndo(set) && M.isPut(set.job) ? set : null;
  return (note ? `<div class="fld note"><div class="g"></div><div class="in"><b>${esc(note.bill)}</b><span>Not now</span>${undo(note)}</div></div>` : '') +
    done.map((e, i) => `<div class="fld done${i ? ' older' : ''}" data-k="done:${e.n}"><div class="g"></div><div class="in">${i ? '' : KIT.tick(28)}<b>${esc(saidNow(e))}</b>${!i && after(e) ? `<span>${esc(after(e))}</span>` : ''}${tell(e)}${undo(e)}</div></div>`).join('');
}
// A teammate whose time runs out today is said out loud, in their own gold, not in small grey.
// Only what touches you: a bill you lead, work you handed on, or testimony that will come to you to approve. Everybody's late work is behind the Team button.
// Approving is the approver's (Kris). An admin may approve any letter, but hears of a late one only when no approver can take it: a letter the approver wrote.
const willRead = j => M.goesTo(j, j.ids[0]).includes(M.me());
const toRead = j => /^(write|fix)$/.test(j.kind) && willRead(j);
// Approved and not filed is lost without a word: whoever approved it, and whoever approves, is told with the rest (R-440). By the Capitol's clock: ours may not call it behind yet.
const unfiled = j => !j.done && /^(file|late)$/.test(j.kind) && !M.has(j) && j.ids.length > 0 && j.cap > M.now() && (j.behind || M.dayOf(j.cap) <= 0) && (j.d?.approved_by === M.meId() || j.d?.second_approved_by === M.meId() || !!M.personOf(M.me())?.can_approve);
// Where one passed today, everything of yours still out stands with it, so what closes tonight comes before it though our own clock does not call it behind yet.
const outWithPassed = () => (l => l.some(M.shutToday) ? l : [])(M.stillOut());
const theirs = () => [...new Set(M.behind().filter(j => !M.has(j) && (j.by === M.me() || M.isLead(j.b) || toRead(j))).concat(M.state().jobs.filter(unfiled), outWithPassed()))].sort(M.outFirst), pressing = () => { const j = theirs()[0]; return j && (M.dayOf(j.cap) <= 0 || M.shutToday(j)) ? j : null; };
function urgent() {
  const j = pressing(), was = M.passed(theirs(), j), block = holds() || open() ? [] : M.stillOut(), told = was && (was === block[0] || was === M.passed(block, block[0])), names = [...new Set(theirs().filter(x => x !== j && x !== was).map(x => M.others(x)[0]))].filter(n => n && (!j || n !== M.others(j)[0])), n = names.length;
  // Each with the bill it is about, as in the line above it (R-450, B8).
  const late = p => { const x = theirs().find(x => x !== j && x !== was && M.others(x)[0] === p); return `${p}, ${x.bill.replace(' ', '\u00a0')},`; };
  const only = n === 1 && theirs().find(x => x !== j && x !== was && M.others(x)[0] === names[0]);
  const more = n ? `<button type="button" class="nx-too" ${does('leaf', 'team')}>${only ? `${esc(names[0])}: ${esc(only.bill)} ${only.late ? 'until' : 'by'} ${esc(M.when(only.cap))}` : `${esc(n > 2 ? `${late(names[0])} and ${n - 1} more` : names.map(late).join(' and '))} ${theirs().every(x => x.late || x.behind) ? `${n > 1 ? 'are' : 'is'} behind` : `${n > 1 ? 'have' : 'has'} work due today`}${j ? ' too' : ''}`}</button>` : '';
  if (j && !holds() && !open() && j.id === M.stillOut()[0]?.id) return more;        // the large block says it already
  return j ? `<div class="fld mate nx-urgent" ${does('leaf', 'team')} data-k="urgent"><div class="g"></div><div class="in"><button type="button" class="cover" ${does('leaf', 'team')}><b>${M.shutToday(j) ? `${esc(j.bill)}: ${M.notYet(j)}` : j.late ? `${esc(j.bill)}, late until <span class="nb">${esc(M.time(j.cap))}</span>` : `${esc(j.bill)}, ${M.left(j.cap).replace(/^\d+ \S+/, '<span class="nb">$&</span>')}`}</b></button><span>${M.shutToday(j) ? `Accepted late until ${keep(M.when(j.cap))}` : `${esc(M.others(j)[0])} ${KIT.isDoing(j)}${M.filesNext(j) === M.me() ? ', then yours to file' : ''}`}</span><span class="nx-what">${whole(esc(M.bill(j.bill).name))}</span>${was && !told ? `<span class="nx-more-late">${passedSays(was)}</span>` : ''}${more ? `<span class="nx-more-late">${more.replace(/<[^>]*>/g, '')}</span>` : ''}</div></div>` : more;
}
// What is written to you and not read, one quiet line each above your work, on the same rule as the number at the top, so the two never differ. A bare number was not opened all week (R-440).
// "and 3 more" opens the first one that is not spelled out above it, on a bill none of those lines is about when there is one.
const beyond = (l, n) => (l.slice(n).find(t => !l.slice(0, n).some(x => x.bill === t.bill)) || l[n])?.bill || '';
function mail() {
  const l = M.unread(), more = l.length - 3;
  return l.slice(0, 3).map(t => `<button type="button" class="nx-msg" ${does('word', t.bill)}><span><b>${esc(t.who)} wrote to you${M.dayOf(t.at) < 0 ? ` ${M.dayOf(t.at) === -1 ? 'yesterday' : `on ${keep(M.date(t.at))}`}` : ''} about ${keep(esc(t.bill))}:</b> ${esc(M.lineSays(t))}</span></button>`).join('') + (l.length ? `<button type="button" class="nx-msg nx-msg-more" data-n="${l.length}" ${does('word', beyond(l, 3))}${more > 0 ? '' : ' hidden'}><span>and ${more} more</span></button>` : '');
}
// New bills to sort, on a day with nothing due: the card says so with a button, and the quiet line under what was done is left out. "You are on top of it" stood over eleven of them on somebody's first day (R-440).
const toSort = () => !!(APP.places.sort && APP.toSort) && !M.unread().length;
// Quiet lines under what was done: what waits for the approver (an admin's to know, not to do), new bills to sort, and last of all the other things that could be done.
function foot() {
  const wait = M.admin() ? M.state().jobs.filter(j => !j.done && j.kind === 'approve' && j.ids.length && !M.has(j)) : [], all = [...new Set(wait.flatMap(j => j.ids))].map(M.nameOfId), signers = all.filter(p => M.personOf(p)?.can_approve), who = signers.length ? signers : all;
  const first = APP.toSort && APP.sortFirst < Infinity ? APP.sortFirst : null;
  const missed = M.missedLately(), gone = missed.filter(x => x.mine);      // several: as many as Team lists behind this button, not only one's own (R-440)
  const unsaid = M.notKnown().filter(x => x.mine && !M.has(x.job));      // whoever has the question has it as their job
  return (unsaid.length ? `<button type="button" class="nx-gone" ${unsaid.length === 1 ? does('leaf', 'bill', unsaid[0].bill) : does('leaf', 'team')}><b>Not known if it went in</b> <br>${unsaid.length === 1 ? `${esc(unsaid[0].bill)}${unsaid[0].job.ids.length ? `, with ${esc(M.list(unsaid[0].job.ids.map(M.nameOfId)))}` : ''}` : `${unsaid.length} bills`}</button>` : '')
    + (gone.length ? `<button type="button" class="nx-gone" ${gone.length === 1 ? does('leaf', 'bill', gone[0].bill) : does('leaf', 'team')}>${gone.length === 1 ? `<b>No testimony went in</b> <br>on ${esc(gone[0].bill)}, heard ${keep(M.day(gone[0].at))}` : `<b>No testimony went in</b> <br>on ${missed.length} bills`}</button>` : '')
    + (wait.length && APP.places.team ? `<button type="button" ${does('approvals')}>${wait.length} ${wait.length === 1 ? 'waits' : 'wait'} for ${esc(who.length > 2 ? 'others' : M.list(who, 'or'))} <br>to approve</button>` : '')
    + ($('#v-next-up .nx-try [data-a=sort]') ? '' : APP.places.sort && APP.toSort ? `<button type="button" ${does('leaf', 'sort')}>${APP.sortMany ? 'New bills' : many(APP.toSort, 'new bill', 'new bills')} to sort${first ? `, <br> first hearing ${keep(M.date(first))}` : ''}</button>` : APP.places.sort && APP.sortNews ? `<button type="button" ${does('leaf', 'sort')}>${esc(APP.sortNews)}</button>` : '')
    + (APP.toPublish?.() ? `<button type="button" ${does('leaf', 'positions')}>${many(APP.toPublish(), 'position', 'positions')} to publish</button>` : '')
    + (APP.places.other ? `<button type="button" class="nx-other" ${does('leaf', 'other')}>Other possible action items</button>` : '');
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
  const by = was.kind === 'approve' && d?.approved_by !== was.by && j.approved ? `${j.approved} approved it` : was.kind === 'second' && j.seen ? `${j.seen} gave it a second look` : was.kind === 'second' && j.one ? 'It needs no second look now' : d?.status === 'draft' ? 'It was sent back to be changed' : 'It is not with you any more';
  held = { e: { job: was.id, bill: was.bill, done: by, n: 0 }, me: M.me(), then: [], away: true }; APP.openJob = null; APP.rest(700); APP.say(`${was.bill}: ${by}`);
}
const top = () => M.logOf().reduce((n, e) => Math.max(n, e.n || 0), 0);
function draw(el) {
  if (el.offsetParent) gone();
  clearTimeout(timer); timer = 0; const cur = holds() ? null : open() || (panel && panel.kind === 'nudge' && M.stillOut()[0]) || null; if (panel && (!cur || panel.id !== cur.id || panel.me !== M.me())) panel = null;
  if (cur && KIT.noT.open && !KIT.noT.open.startsWith(cur.bill + '|')) KIT.noT.open = null;
  if (!$('.stage', el)) el.innerHTML = '<div class="side"><p class="nx-count"></p><div class="nx-loud"></div><div class="past"></div><div class="foot"></div></div><div class="stage"></div>';
  if (!$('.nx-mail', el)) $('.nx-loud', el).insertAdjacentHTML('beforebegin', '<div class="nx-mail"></div>'); put($('.nx-mail', el), mail());
  put($('.nx-count', el), count()); if (M.can.away) { if (!$('.nx-awaynotes', el)) $('.nx-count', el).insertAdjacentHTML('afterend', '<div class="nx-awaynotes"></div>'); put($('.nx-awaynotes', el), AWAY.notes(!phone.matches)); } put($('.nx-loud', el), phone.matches && pressing() && (holds() || open()) ? '' : urgent()); put($('.past', el), past()); put($('.foot', el), foot());
  if (soon.since) { if (!$('.nx-since', el)) $('.past', el).insertAdjacentHTML('afterend', '<div class="nx-since"></div>'); const at = $('.nx-since', el); if (!sinceWaits(at)) put(at, sinceBox()); }
  const s = $('.stage', el), x = stage(s.clientHeight), key = M.me() + '|' + (cur ? cur.id + cur.kind : ''), words = $('.words', s), at = words && shown === key ? words.scrollTop : null;
  s.className = 'stage ' + x.cls; s.style.gridTemplateColumns = x.cols; s.style.setProperty('--pic', (x.pic || 0) + 'px');
  const list = $('.nx-rows', s), down = list ? list.scrollTop : 0, fresh = put(s, x.html) || s.querySelector('.filed'); put($('.foot', el), foot()); fit(el, shown === key); if (shown !== key) APP.makeRoom?.(); shown = key;
  const rows = $('.nx-rows', s); if (rows && !phone.matches) { rows.classList.toggle('nx-tall', rows.clientHeight / rows.children.length >= 130); if (fresh) rows.scrollTop = down; edge(rows); }   // a row is as tall as its words; what does not fit is scrolled to, and the foot fades while there is more (R-450)
  onShow = cur ? { id: cur.id, me: M.me() } : null; last = cur && cur.d ? { id: cur.id, kind: cur.kind, bill: cur.bill, me: M.me(), by: cur.d.approved_by, n: top() } : null;
  const w = $('.words', s); if (fresh) { if (w && at != null) w.scrollTop = at; showComment(w); } edge(w); edge($('.theirs', s));
}
// The comment is read without scrolling: if its paragraph is far down, the letter is already turned to it.
function showComment(w) { const c = w && $('.comment', w); if (!c) return; const m = ($('.marked', w) || c).getBoundingClientRect(), r = c.getBoundingClientRect(), b = w.getBoundingClientRect(); if (r.bottom > b.bottom - 12 || r.top < b.top) w.scrollTop += Math.min(r.bottom - b.bottom + 28, m.top - b.top - 12); }
const edge = w => { if (w) w.classList.toggle('nx-more', w.scrollHeight - w.scrollTop - w.clientHeight > 6); };
document.addEventListener('scroll', ev => { if (ev.target.classList && ev.target.matches('.words,.theirs,.nx-rows') && V().contains(ev.target)) edge(ev.target); }, true);

// The places are fixed, so what has to give is the size of the words: a long name steps down the type scale until its place holds it.
function fit(el, same) {
  if (phone.matches) return fitMail(el);
  const size = v => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(v)), steps = ['--t4', '--t3', '--t2', '--t1'].map(size), px = e => parseFloat(getComputedStyle(e).fontSize);
  const full = e => !!e && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1), down = (n, over) => { n.style.fontSize = ''; steps.forEach(v => { if (v < px(n) && over()) n.style.fontSize = v + 'px'; }); };
  const gold = $('.nx-side>.others', el), tiles = $$('.nx-side>.job', el), o = $('.job.open', el), h = o && $('h1', o), n = o && $('.name', o);
  if (gold && tiles.length) { gold.classList.remove('nx-line'); if ($('.theirs', gold) && tiles.some(t => t.clientHeight < parseFloat(getComputedStyle(el).getPropertyValue('--tile')))) gold.classList.add('nx-line'); } // the bills are named only where the jobs keep their room
  tiles.forEach(t => { const c = $('.in', t); t.classList.remove('nofact', 'nopic'); $('.name', t).style.fontSize = ''; if (full(c)) t.classList.add('nofact'); down($('.name', t), () => full(c)); if (full(c)) t.classList.add('nopic'); });
  if (n) {
    const head = $('.head', o), doing = $('.doing', o); h.style.fontSize = h.style.whiteSpace = ''; [size('--t6'), size('--t5b')].forEach(v => { if (h.scrollWidth > h.clientWidth + 1) h.style.fontSize = v + 'px'; }); if (h.scrollWidth > h.clientWidth + 1) h.style.whiteSpace = 'normal';      // two chairs in one title take two lines
    if (o.matches('.nx-out')) { n.style.fontSize = ''; ['--t6', '--t5b', '--t5'].map(size).forEach(v => { if (v < px(h) && n.getBoundingClientRect().bottom > $('.time', o).getBoundingClientRect().top - 8) h.style.fontSize = v + 'px'; }); }
    down(n, () => n.getBoundingClientRect().bottom > head.getBoundingClientRect().bottom - 8);
    o.classList.remove('nx-tight', 'nx-tighter'); ['nx-tight', 'nx-tighter'].forEach(k => { if (full(doing) || full($('.time', doing))) o.classList.add(k); });
    // The letter is set as large as its page holds; while a change is being written it keeps the size it had.
    const sheet = $('.sheet', o), w = $('.words', o), least = size('--t2'); if (!sheet) ; else if (!(same && panel && read)) { read = least + (sheet.clientWidth >= 860 ? 7 : sheet.clientWidth >= 600 ? 5 : sheet.clientWidth >= 540 ? 3 : 1); sheet.style.setProperty('--read', read + 'px'); while (read > least && full(w)) sheet.style.setProperty('--read', --read + 'px'); } else sheet.style.setProperty('--read', read + 'px');
  }

  const p = $('.past', el), side = $('.side', el); $$('.fld', p).forEach(t => t.hidden = false);
  const low = () => p.getBoundingClientRect().bottom > $('.foot', side).getBoundingClientRect().top - 16; for (let l = $$('.older', p); l.length && low(); ) l.pop().hidden = true;
  if (soon.since) fitSince(side);
  // A margin that is too full gives way from the least to the most needed, so that nothing under it is pushed off a page that does not scroll (R-440): what was done earlier, what the late card adds
  // to how long and who, the height of the count and of the done tile, and then messages are counted and not spelled out. What still does not fit is reached by scrolling the margin.
  const { said, spell } = letters(side), foot = $('.foot', side), spills = () => foot.getBoundingClientRect().bottom > side.getBoundingClientRect().bottom + 12;
  const y = side.scrollTop; side.classList.remove('nx-crowded', 'nx-brief', 'nx-over'); let told = said.length; if (told) spell(told);
  for (const l = $$('.older', p).filter(t => !t.hidden); l.length && spills(); ) l.pop().hidden = true;
  ['nx-brief', 'nx-crowded'].forEach(k => { if (spills()) side.classList.add(k); }); while (told > 1 && spills()) spell(--told);
  if (spills()) { side.classList.add('nx-over'); side.scrollTop = y; }
}
/** the messages above the work, and how many of them are spelled out */
function letters(side) {
  const said = $$('.nx-msg:not(.nx-msg-more)', side), rest = $('.nx-msg-more', side);
  return { said, spell: n => { said.forEach((x, i) => x.hidden = i >= n); rest.hidden = +rest.dataset.n <= n; rest.firstChild.textContent = `and ${rest.dataset.n - n} more`; rest.dataset.a = beyond(M.unread(), n); } };
}
// On the phone the open job's buttons stay in the first screen. What gives way, in this order: the line on what the bill does (it stands on the bill's page, and among the facts until the testimony is begun), messages (the first is
// spelled out, the others are counted beside it), and, only when not even the first button would be seen, first what is new since the last visit, which then stands under the job, and last the count at the top (R-440).
// The count is not left out when a mark stands beside it, yours or a teammate's with little time left: then the messages stand under the job too, and the two marks stay (R-451).
function fitMail(el) {
  const side = $('.side', el), o = $('.job.open', el), { said, spell } = letters(side); side.classList.remove('nx-crowded', 'nx-brief', 'nx-newslow', 'nx-maillow'); o?.classList.remove('nx-lean'); if (said.length) spell(said.length);
  const l = $$('.job.open .acts>.btn', el).filter(x => x.offsetParent), bar = $('nav'); if (!l.length || !bar) return;
  let down = 0; for (let x = l[0].parentElement; x; x = x.parentElement) down += x.scrollTop;      // where they stand before anybody scrolls
  const low = b => b.getBoundingClientRect().bottom + down > bar.getBoundingClientRect().top - 8, last = l[l.length - 1];
  if (low(last)) o.classList.add('nx-lean'); if (said.length > 1 && low(last)) { side.classList.add('nx-crowded'); spell(1); } if (low(l[0])) side.classList.add('nx-newslow'); if (low(l[0])) side.classList.add($('.nx-hot', side) ? 'nx-maillow' : 'nx-brief');
}

// ---------- motion ----------
const ground = e => $('.g', e);
const look = e => { const g = ground(e), s = getComputedStyle(g); return { r: g.getBoundingClientRect(), c: s.backgroundColor, q: s.borderRadius }; };
// from says where a field comes from when it had another name before: the done tile comes from the job, and back again.
function move(ms, from, gone) {
  const was = {}; $$('[data-k]', V()).forEach(e => { was[e.dataset.k] = look(e); }); draw(V()); if (APP.calm.matches) return; from = from || {};
  $$('[data-k]', V()).forEach(e => {
    const k = e.dataset.k, a0 = was[from[k] || k], isOpen = e.matches('.open'), words = e.matches('.nx-held') ? $$('.head,.doing', e) : $$(':scope>.in,:scope>.dawn', e);   // the letter just approved stays where it is
    if (!a0 || e.matches('.nx-after .fld')) { if (e.matches('.nx-after .fld,.others')) e.animate([{ opacity: 0, transform: 'translateX(72px)' }, { opacity: 0, transform: 'translateX(72px)', offset: .3 }, { opacity: 1, transform: 'none' }], { duration: ms, easing: APP.EASE }); return; }
    const a = Object.assign({}, a0), b = look(e), p = e.getBoundingClientRect(), hold = gone < 0 && e.matches('.job:not(.open):not(.nx-row)') && a.r.left < b.r.left;
    const ins = r => [r.top - p.top, p.right - r.right, p.bottom - r.bottom, r.left - p.left].map(v => v.toFixed(1) + 'px').join(' ');
    if (gone > 0 && isOpen && k !== 'all' && a.r.width < b.r.width) a.r = { left: b.r.left, top: b.r.top, bottom: b.r.bottom, right: a.r.right };   // the next job already lies under the one that leaves
    if (k === 'all') a.r = { left: b.r.left, top: b.r.top, bottom: b.r.bottom, right: a.r.right };                       // the done job is the ending: it only makes room
    if (gone < 0 && isOpen) a.c = b.c;                                                                                    // undone: yours again at once, then it grows back over the others
    if (hold) b.r = { left: a.r.left, top: b.r.top, bottom: b.r.bottom, right: b.r.right };
    if (!hold && ins(a.r) === ins(b.r)) { if (a.c !== b.c) ground(e).animate([{ backgroundColor: a.c }, { backgroundColor: b.c }], { duration: ms }); if (!isOpen) return; }
    else {
      const frames = [{ inset: ins(a.r), backgroundColor: a.c, borderRadius: a.q }, { inset: ins(b.r), backgroundColor: b.c, borderRadius: b.q }];
      if (b.r.height - a.r.height > 200) frames.splice(1, 0, { inset: ins({ top: b.r.top, bottom: b.r.bottom, left: (a.r.left + b.r.left) / 2, right: (a.r.right + b.r.right) / 2 }), offset: .35 });
      if (gone > 0 && isOpen && a.c !== b.c) { frames.forEach(f => { delete f.backgroundColor; }); ground(e).animate([{ backgroundColor: a.c }, { backgroundColor: a.c, offset: .5 }, { backgroundColor: b.c }], { duration: ms }); }   // it arrives in its own coral, then deepens: now this one
      ground(e).animate(frames, { duration: ms, easing: APP.EASE });
    }
    if (k === 'all') return dawn(e, ms);
    if (e.matches('.nx-side>.job,.nx-rows>.job')) ground(e).animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], { duration: ms, pseudoElement: '::before' });   // no shadow on it until it lies under the open job
    words.forEach(x => x.animate([{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: 1 }], { duration: ms }));
  });
}
function dawn(e, ms) {
  $('.in', e).animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms });
  $('.dawn svg', e).animate([{ transform: 'translate(-50%,60%)' }, { transform: 'translate(-50%,0)' }], { duration: ms, easing: APP.EASE });
  $('.hands', e).animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 1, offset: .4 }, { strokeDashoffset: 0 }], { duration: ms + 60, easing: 'ease-out' });
}
// On the phone the page is one long column: what opens, and what was just done, is brought under the header unless its heading is in sight.
const up = () => { const v = V(), o = $('.stage .open', v), h = o && $('h1,.filed', o); if (!phone.matches || !h) return; const a = v.getBoundingClientRect(), t = h.getBoundingClientRect(); if (t.top < a.top + 8 || t.bottom > a.top + a.height * .55) v.scrollTop += o.getBoundingClientRect().top - a.top; };
const settle = (ms, from, gone) => { move(ms, from, gone); const h = $('h1', V()); if (h && !APP.leafOpen) h.focus({ preventScroll: true }); up(); };
// What opens next: after something is done, what is due today comes first, even if it was set aside; after Not now, what has not been set aside.
const next = today => { const l = M.nextUp(), j = (today && l.filter(M.isToday).sort((a, b) => M.due(a).t - M.due(b).t)[0]) || l[0]; return j ? j.id : null; };

function play(moment, id, fn) {
  const mates = M.lineOfJob(id).slice(1).map(x => x.id), onward = () => mates.find(x => M.inLine(x)) || next(true);      // when one of a line is done, the next of the line takes its place
  const from = held ? {} : null; held = null;
  const was = $('.job.open', V()), here = was && was.dataset.k === 'job:' + id, still = was && was.dataset.k.slice(4); panel = null;
  const e = fn(); if (!e) { draw(V()); return e; }
  if (moment === 'undo') { APP.openJob = id; settle(380, from || { ['job:' + id]: 'done:' + e.n }, -1); return e; }
  if (moment === 'notnow') { APP.openJob = next(); settle(380); return e; }
  if (!here) { APP.openJob = M.job(still) ? still : onward(); settle(380, { ['done:' + e.n]: 'job:' + id }); return e; }    // done from the search: the open job stays open
  if ((e.kind === 'approve' || e.kind === 'second') && M.mine(M.me()).length) { held = { e, me: M.me(), then: mates }; APP.openJob = null; settle(260); const b = $('[data-do=nx-next]', V()); if (b) b.focus({ preventScroll: true }); return e; }
  APP.openJob = onward(); const go = () => { timer = 0; if (APP.view !== 'next-up') return; const end = !open(); settle(400, end ? { all: 'job:' + id } : { ['done:' + e.n]: 'job:' + id }, 1); };
  if (APP.calm.matches) { go(); return e; }
  clearTimeout(timer); if (!open() && M.stillOut().length) { settle(400, {}, 1); return e; }           // sent, but not filed: nothing turns green
  was.classList.add('done'); $('.in', was).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, fill: 'forwards' });
  const f = document.createElement('div'); f.className = 'filed'; f.innerHTML = `<span class="d">${esc(e.done)}</span>${KIT.tick(148)}`; was.appendChild(f); f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
  $('.stage', V()).was = null; timer = setTimeout(go, 240); return e;
}

// ---------- the presses only this screen has ----------
const redo = sel => { draw(V()); const f = $(sel, V()); if (f) f.focus({ preventScroll: true }); };
const cancel = () => { const k = panel && panel.kind; if (!k) return; panel = null; redo(`[data-do=nx-${k}]`); };
Object.assign(APP.verbs, {
  'nx-nudge': id => { panel = { id, me: M.me(), kind: 'nudge' }; redo('.nx-words .btn'); },
  nudge1: async (id, who) => { const was = panel; panel = null; if (!await APP.change(() => A.nudge(id, who), { stay: true }) && was && !panel) { panel = was; APP.redraw(); } },      // refused: whom you chose is still chosen (R-440)
  'nx-read': id => { whole1 = id; redo('.sheet .words'); },
  'nx-going': async id => { if (await APP.change(() => A.going(M.hearing(id), true), { stay: true })) $('.open .hear', V())?.focus({ preventScroll: true }); },
  'nx-next': () => { const h = holds(); held = null; APP.openJob = (h?.then || []).find(x => M.inLine(x)) || next(true); APP.rest(400); settle(400, h ? { ['done:' + h.e.n]: 'job:' + h.e.job } : {}, 1); },
  'nx-open': id => { const h = holds(), was = open(); held = null; if (was && was.id !== id) APP.picked(was.id, id); APP.openJob = id; A.open(id); panel = null; APP.rest(400); settle(380, h ? { ['done:' + h.e.n]: 'job:' + h.e.job } : {}); },
  'nx-later': () => { unfold = !unfold; redo('.nx-later'); },
  'nt-open': (n, row) => { KIT.noT.open = `${n}|${row}`; KIT.noT.why = ''; APP.draw(); const i = document.querySelector('.view:not([hidden]) .nx-why, .nx-why'); if (i) i.focus(); },
  'nt-cancel': (n, row) => { KIT.noT.open = null; APP.draw(); const b = [...document.querySelectorAll(`[data-do=nt-open][data-b="${CSS.escape(row)}"]`)].find(x => x.getClientRects().length); if (b) b.focus({ preventScroll: true }); },
  'nt-save': (n, row) => { const why = KIT.noT.why, job = M.jobsFor(n).find(x => x.kind === 'write' && String(x.h?.id) === String(row))?.id, open = APP.view === 'next-up' && job; APP.change(async () => { const e = await A.noTestimony(n, row, why); KIT.noT.open = null; return e; }, open ? { moment: 'finish', job } : { stay: true }); },
  'nt-back': (n, row) => APP.change(() => A.writeAfterAll(n, row), { stay: true }),
  'nx-letgo': id => { panel = null; const j = M.job(id); APP.change(() => A.letGo(id), j && M.isLead(j.b) ? { stay: true } : { moment: 'finish', job: id }); },
  'nx-give': id => { panel = { id, me: M.me(), kind: 'give' }; redo('.names button'); },
  'nx-change': id => { KIT.shown.delete(id); panel = { id, me: M.me(), kind: 'change', text: typed('change:' + id), para: null }; redo('#nx-words'); },
  'nx-points': n => { APP.leaf('bill', n); KIT.land('.p-points button'); },
  'nx-para': i => { panel.para = panel.para === +i ? null : +i; redo('#nx-words'); const t = $('#nx-words', V()); t.setSelectionRange(t.value.length, t.value.length); },   // point, then write; pressed again, it is the whole letter
  'nx-cancel': cancel,
  'nx-send': id => { const t = panel.text.trim(), p = panel.para; if (t) APP.change(async () => { const e = await A.askChange(id, p, t); typed('change:' + id, ''); return e; }, { moment: 'finish', job: id }); },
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

// When what opened a leaf is gone by the time it closes, carry on from the open job.
let leafWas = false; ['click', 'keydown'].forEach(k => { window.addEventListener(k, () => { leafWas = APP.leafOpen; }, true); window.addEventListener(k, () => { if (leafWas && !APP.leafOpen && APP.view === 'next-up' && document.activeElement === document.body) { const h = $('h1', V()); if (h) h.focus({ preventScroll: true }); } }); });

APP.views['next-up'] = { shown: () => (onShow && onShow.me === M.me() && M.inLine(onShow.id) ? onShow.id : null), draw, play, up, resting: () => !!holds(), end: () => { const was = !!held; held = null; return was; } };
