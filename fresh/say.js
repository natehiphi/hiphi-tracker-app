// The fresh design (R-451): the words on the road. Plain and short, for somebody on the first day; what a step is called and when it is due are Next Up 2's own words (m.js).
import { M, me, when, cardBills, step, later, hearing, group, team } from './facts.js';

/** what the other app is called here: a newcomer has not heard of it */
export const NAME = 'Next Up 2', APP = `the full app, ${NAME}`;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const many = (n, w, p) => `${n} ${n === 1 ? w : p || `${w}s`}`;
export const up = s => s ? s[0].toUpperCase() + s.slice(1) : '';
export const names = (l, w = 'or') => { const x = l.includes(me()) ? ['you', ...l.filter(p => p !== me())] : l; return M.list(x, w); };
/** a time on the road: "10:00 AM" today, "1:00 PM tomorrow", "Fri 4:00 PM", and only the day when it is further off */
export const clock = t => M.dayOf(t) === 0 && !M.dayOnly(t) ? M.time(t) : M.dayOf(t) > 4 ? M.date(t) : M.when(t);
/** how long until then: "in 1 hour", "in 25 minutes" */
export const inTime = t => { const m = Math.round((t - M.now()) * 60), h = Math.floor(m / 60), r = m % 60; return m < 1 ? 'now' : m < 60 ? `in ${many(m, 'minute')}` : m > 55 && r > 54 ? `in ${many(h + 1, 'hour')}` : `in ${many(h, 'hour')}${r > 4 && h < 3 ? ` ${many(r, 'minute')}` : ''}`; };

// What a step is called on the road, on a button, and when somebody else does it.
const STEP = { file: ['File', 'File it', 'files it'], late: ['File', 'File it', 'files it'], check: ['Say if it went in', 'Say if it went in', 'says if it went in'], fix: ['Fix', 'Fix it', 'fixes it'], write: ['Write', 'Write it', 'writes it'], approve: ['Approve', 'Read and approve', 'approves it'],
  second: ['Give the second approval', 'Read it', 'gives the second approval'], ask: ['Ask for a hearing', 'See whom to ask', 'asks for the hearing'], vote: ['Ask for a vote', 'See whom to ask', 'asks for the vote'], position: ['Choose a position', 'Choose it', 'chooses our position'], assign: ['Choose a lead', 'Choose one', 'chooses who leads it'], no: ['Tell the team', 'Tell them', 'tells the team'] };
export const verb = j => STEP[j.kind][0], press = j => STEP[j.kind][1], does = j => STEP[j.kind][2];
/** the step with its bill: "File HB 2300", "Ask for a hearing on SB 11" */
export const task = j => `${verb(j)}${{ ask: ' on', vote: ' on', position: ' on', assign: ' for', second: ' to', check: ':', no: ' about' }[j.kind] || ''} ${spaced(j.bill)}`;
const early = j => /^(write|fix|approve|second)$/.test(j.kind);
/** by when. Late testimony is still taken until its hearing. Where our own time has gone and only the Capitol's is left, the step is not said to end with it: it still has to be approved and filed by then */
export const by = (j, clk = clock) => { const d = M.due(j); return j.kind === 'check' ? `heard ${clk(j.start)}` : j.late || j.kind === 'late' ? `late, taken until ${clk(j.cap)}` : d.whose === 'capitol' && early(j) ? `in time to file by ${clk(d.t)}` : `by ${clk(d.t)}`; };
/** a bill's number that never breaks over two lines */
export const spaced = n => esc(n).replace(' ', '\u00a0');
/** when, on the road: the dot stands at its hour, so the hour alone is enough there */
export const at = j => day(by(j).replace(/^(in time to file )?by /, '').replace('taken until', 'until'));
/** a day further off than this week stands on the road as on top of it: "23 March" */
const day = s => s.replace(/^[A-Z][a-z]{2} (?=\d+ [A-Z])/, '');
export const long = t => M.when(t);

/** the first line of the page: what to do now, and what the clock says. "The Capitol closes" read as if the building shut (the walk of 31 December): testimony is due there */
export function opening(j) {
  const l = cardBills(j), on = l.length > 1 ? many(l.length, 'bill') : l[0].number, d = M.due(j), day = M.isToday(j), to = `by ${clock(d.t)}`;
  const what = { file: `File the testimony for ${on}.`, late: `File the testimony for ${on}.`, check: `Say if the testimony for ${on} went in.`, fix: `Fix the testimony for ${on}.`, write: `Write the testimony for ${on}.`, approve: `Read and approve the testimony for ${on}.`, second: `Give the testimony for ${on} its second approval.`,
    ask: `Ask for a hearing on ${on} ${to}.`, vote: `Ask for a vote on ${on} ${to}.`, position: `Choose our position on ${on} ${to}.`, assign: `Choose who leads ${on} ${to}.`, no: `Tell the team about ${on}.` }[j.kind];
  if (/^(check|ask|vote|position|assign|no)$/.test(j.kind)) return what; if (j.late || j.kind === 'late') return `${what} It is late, and taken until ${clock(j.cap)}.`;
  return d.whose === 'capitol' ? `${what.slice(0, -1)}, due ${j.kind === 'file' ? '' : 'at the Capitol '}${day ? inTime(d.t) : long(d.t)}.` : `${what} Our own deadline is ${clock(d.t)}.`;
}
/** several things with one deadline, as one line: "Ask for 2 hearings, choose 1 lead by Mon 23 March" */
export function together(l) {
  const n = {}; l.forEach(j => { n[j.kind] = (n[j.kind] || 0) + cardBills(j).length; });
  const W = { file: 'file %', late: 'file %', check: 'say if % went in', fix: 'fix %', write: 'write % testimonies', approve: 'approve %', second: 'give % second approvals', ask: 'ask for % hearings', vote: 'ask for % votes', position: 'choose % positions', assign: 'choose % leads', no: 'tell the team about %' };
  return `${up(Object.entries(n).map(([k, x]) => (x === 1 ? W[k].replace(/ies$/, 'y').replace(/(hearing|vote|position|lead|approval)s$/, '$1') : W[k]).replace('%', x)).join(', '))} ${by(l[0])}`;
}
/** the same above their lines on the road, where the bills' numbers stand beside it and say how many: "Ask for hearings, choose a lead 23 March" */
export function group1(l) {
  const n = {}; l.forEach(j => { n[j.kind] = (n[j.kind] || 0) + cardBills(j).length; }); const W = { file: 'file', late: 'file', check: 'say if they went in', fix: 'fix', write: 'write', approve: 'approve', second: 'give the second approval', ask: ['ask for a hearing', 'ask for hearings'], vote: ['ask for a vote', 'ask for votes'], position: ['choose a position', 'choose positions'], assign: ['choose a lead', 'choose leads'], no: 'tell the team' };
  return `${up(Object.entries(n).map(([k, x]) => Array.isArray(W[k]) ? W[k][x > 1 ? 1 : 0] : W[k]).join(', '))}${l[0].late ? ',' : ''} ${at(l[0])}`;
}

/** one bill in a few words: who does what next, by when; or how it stands */
export function brief(b) {
  const j = step(b), l = later(b), h = hearing(b), who = j && j.ids.map(M.nameOfId);
  if (j) return `${who.length ? up(names(who)) : 'Nobody yet'}: ${{ ask: 'ask', second: 'second approval' }[j.kind] || verb(j).toLowerCase()}${j.late ? ',' : ''} ${by(j)}`;
  if (h) return `Hearing ${clock(h.at)}`;
  if (M.stands(b) === 'needs') return b.ask ? `${M.askSays(b)}, stops ${M.date(b.gate.t)}` : l ? afterwards(l) : `No hearing, stops ${M.date(b.gate.t)}`;
  return M.stillSays(b) || (M.stands(b) === 'quiet' ? 'No hearing, and we oppose it' : M.place(b));
}
/** an ask that is not for this week: said as later, or it reads as a thing to do under "nothing to do now" */
const afterwards = l => { const w = l.ids.map(M.nameOfId), pick = l.kind === 'assign'; return !w.length ? `No lead yet: ask by ${clock(when(l))}` : `Later: ${names(w)} ${w.length > 1 || w[0] === me() ? pick ? 'choose a lead' : 'ask' : pick ? 'chooses a lead' : 'asks'} by ${clock(when(l))}`; };
/** who leads it, where that is somebody other than the one who has the next step: a name alone did not say why it stood there */
export const lead = b => { const j = step(b) || later(b); return !b.leads.length ? 'Nobody leads it' : j && j.ids.length === 1 && b.leads.length === 1 && M.nameOfId(j.ids[0]) === b.leads[0] ? '' : `${b.leads.includes(me()) ? 'You lead' : `${M.list(b.leads)} ${b.leads.length > 1 ? 'lead' : 'leads'}`} it`; };
export const full = b => `${b.number}, ${b.name}. ${brief(b)}. ${b.leads.length ? `${M.leadSays(b)} it` : 'Nobody leads it'}.`;
/** why it is at risk, in the words of the road: who, what, when. The dot stands at its hour, so the hour alone is enough */
export function danger(r) {
  const some = l => l.length ? M.any(l.map(p => p === me() ? 'You' : p)) : 'Nobody', who = some(r.who), j = r.why === 'nolead' && step(r.b), t = day(clock(r.until));
  if (r.why === 'nolead') return j?.kind === 'assign' ? `${some(j.ids.map(M.nameOfId))}: choose a lead ${t}` : `Nobody leads it: ask for a hearing ${t}`; if (r.why === 'ask') return `${who}: ask for a hearing ${t}`;
  return `${who}: ${r.job.kind === 'second' ? 'second approval' : verb(r.job).toLowerCase()}${r.job.late || r.job.kind === 'late' ? ', late, until' : ''} ${t}${behind(r) ? ', past our deadline' : ''}`;
}
/** testimony that is past our own deadline and still in time at the Capitol */
const behind = r => r.why === 'late' && r.job && !r.job.late && r.job.kind !== 'late';
/** the same in full, for the list of them: why, who, until when */
export function why(r) {
  const b = r.b, stops = b.gate && b.gate.t < Infinity ? `, or it stops ${M.date(b.gate.t)}` : '', who = r.who.length ? names(r.who) : 'somebody', j = r.job, d = j && (r.who.length > 1 || who === 'you' ? plural(j) : does(j)), t = clock(r.until);
  if (r.why === 'nolead') { const a = step(b); return `Nobody leads it, and it has no hearing. ${a?.kind === 'assign' ? `${up(names(a.ids.map(M.nameOfId)))} ${M.has(a) ? 'choose' : 'chooses'} a lead` : 'Somebody has to ask for one'} by ${t}${stops}`; }
  if (r.why === 'ask') return `Nobody has asked for a hearing. ${up(who)} ${who === 'you' || r.who.length !== 1 ? 'ask' : 'asks'} by ${t}${stops}`;
  return behind(r) ? `Our own deadline has passed. ${up(who)} ${d}, and the Capitol’s deadline is ${t}` : r.why === 'late' ? `Late at the Capitol. ${up(who)} ${d}, and it is taken until ${t}` : `Not filed yet. ${up(who)} ${d}, and the Capitol’s deadline is ${t}`;
}
/** where it is, what comes next and who has it: three short sentences at the top of a bill. bare: without what comes next, where that is the very next line (a phone) */
export function standing(b, bare) {
  const s = [], j = step(b), h = hearing(b), g = group(b), still = M.stillSays(b), day = b.gate && b.gate.t < Infinity ? M.date(b.gate.t) : '';
  s.push(still ? `${still}.` : /^(second|stopped)$/.test(b.stage) && b.at.length ? `In ${M.place(b)}.` : `${up(M.place(b))}.`);
  if (g === 0) s.push(`Hearing ${M.when(h.at)}, ${M.roomSay(h)}.`);
  else if (g === 1) s.push(b.ask ? `${M.askSays(b)}. Without a hearing it stops ${day}.` : `No hearing yet, and without one it stops ${day}.`);
  else if (M.stands(b) === 'quiet') s.push(`No hearing yet. We oppose it, so if it stops ${day} that is good news.`);
  else if (b.stage === 'final' && day) s.push(`House and Senate must agree by ${day}.`);
  else if (M.stands(b) === 'heard') s.push(`It was heard, and no vote is recorded. Without one it stops ${day}.`);
  const own = b.leads.includes(me()), leads = b.leads.length ? `${own ? 'You lead' : `${M.list(b.leads)} ${b.leads.length > 1 ? 'lead' : 'leads'}`} it` : 'Nobody leads it';
  const next = j && j.ids.length ? names(j.ids.map(M.nameOfId)) : '';
  const say1 = j && (!next || j.ids.length > 1 || next === 'you' ? plural(j) : does(j)).replace(/ it$/, /^(file|late|fix|write|approve)$/.test(j.kind) ? ' the testimony' : ' it');
  s.push(!j || bare ? `${leads}.` : `${leads}. Next: ${next ? `${next} ` : ''}${say1}, ${by(j)}.`);
  return s.join(' ');
}
const PLURAL = { files: 'file', fixes: 'fix', writes: 'write', approves: 'approve', gives: 'give', asks: 'ask', chooses: 'choose', says: 'say', tells: 'tell' };
/** "Jaylen or Jess approve it", "you file it" */
export const plural = j => does(j).replace(/^\w+/, w => PLURAL[w] || w);
/** after something was done: who has the bill now and by when */
export function hasNow(b) { const j = step(b); if (!j || !j.ids.length) return ''; const w = names(j.ids.map(M.nameOfId)); return `${up(w)} ${j.ids.length > 1 || w === 'you' ? plural(j) : does(j)} next, ${by(j, long)}.`; }
/** what comes after this one: "Next: give the second approval to HB 1591, by 10:00 AM tomorrow" */
export const after = j => { const l = cardBills(j), t = l.length > 1 ? together([j]) : `${task(j).replace(/\u00a0/g, ' ')}, ${by(j, M.when)}`; return `Next: ${t[0].toLowerCase()}${t.slice(1)}`; };
/** whether the Legislature sits: '' while it does */
export const season = () => { const s = M.season(); return !s.over ? '' : s.opens ? `The session opens ${M.date(s.opens)}.` : 'The session is over.'; };
/** whoever has the most to do, or null when nobody has anything */
export const busiest = () => { const a = team().sort((x, y) => y.jobs.length - x.jobs.length || y.today - x.today)[0]; return a?.jobs.length ? a : null; };
