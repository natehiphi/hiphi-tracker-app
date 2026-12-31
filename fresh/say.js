// The fresh design (R-451): the words on the road. Plain and short, for somebody on the first day; what a step is called and when it is due are Next Up 2's own words (m.js).
import { M, me, when, cardBills, step, later, hearing, group, team } from './facts.js';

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
  second: ['Give the second approval', 'Read it', 'gives the second approval'], ask: ['Ask for a hearing', 'Ask', 'asks for the hearing'], vote: ['Ask for a vote', 'Ask', 'asks for the vote'], position: ['Choose a position', 'Choose it', 'chooses our position'], assign: ['Choose a lead', 'Choose one', 'chooses who leads it'], no: ['Tell the team', 'Tell them', 'tells the team'] };
export const verb = j => STEP[j.kind][0], press = j => STEP[j.kind][1], does = j => STEP[j.kind][2];
/** the step with its bill: "File HB 2300", "Ask for a hearing on SB 11" */
export const task = j => `${verb(j)}${{ ask: ' on', vote: ' on', position: ' on', assign: ' for', second: ' to', check: ':', no: ' about' }[j.kind] || ''} ${spaced(j.bill)}`;
const early = j => /^(write|fix|approve|second)$/.test(j.kind);
/** by when. Late testimony is still taken until its hearing. Where our own time has gone and only the Capitol's is left, the step is not said to end with it: it still has to be approved and filed by then */
export const by = (j, clk = clock) => { const d = M.due(j); return j.kind === 'check' ? `heard ${clk(j.start)}` : j.late || j.kind === 'late' ? `late, taken until ${clk(j.cap)}` : d.whose === 'capitol' && early(j) ? `in time to file by ${clk(d.t)}` : `by ${clk(d.t)}`; };
/** a bill's number that never breaks over two lines */
export const spaced = n => esc(n).replace(' ', '\u00a0');
/** when, on the road: the dot stands at its hour, so the hour alone is enough there */
export const at = j => by(j).replace(/^(in time to file )?by /, '');
export const long = t => M.when(t);
/** whose time it is, and the other one: ours is there to leave time for the next person, the Capitol's closes */
export const whose = j => { const d = M.due(j); return !j.h || j.late || j.kind === 'check' ? '' : d.whose === 'team' ? `our own time, the Capitol closes ${clock(j.cap)}` : /^(file|write|fix|approve|second)$/.test(j.kind) ? 'the Capitol closes then' : ''; };

/** the first line of the page: what to do now, and what the clock says */
export function opening(j) {
  const l = cardBills(j), on = l.length > 1 ? many(l.length, 'bill') : l[0].number, d = M.due(j), day = M.isToday(j);
  const what = { file: `File the testimony for ${on}.`, late: `File the testimony for ${on}.`, check: `Say if the testimony for ${on} went in.`, fix: `Fix the testimony for ${on}.`, write: `Write the testimony for ${on}.`, approve: `Read and approve the testimony for ${on}.`, second: `Give the testimony for ${on} its second approval.`,
    ask: `Ask for a hearing on ${on}.`, vote: `Ask for a vote on ${on}.`, position: `Choose our position on ${on}.`, assign: `Choose who leads ${on}.`, no: `Tell the team about ${on}.` }[j.kind];
  return `${what} ${j.kind === 'check' ? '' : j.late ? `It is late, and taken until ${clock(j.cap)}.` : d.whose === 'capitol' ? (day ? `The Capitol closes ${inTime(d.t)}.` : `The Capitol closes ${long(d.t)}.`) : `Our own time is ${clock(d.t)}.`}`.trim();
}
/** several things with one deadline, as one line: "Ask for 2 hearings, choose 1 lead by Mon 23 March" */
export function together(l, short) {
  const n = {}; l.forEach(j => { n[j.kind] = (n[j.kind] || 0) + cardBills(j).length; });
  const W = { file: 'file %', late: 'file %', check: 'say if % went in', fix: 'fix %', write: 'write % testimonies', approve: 'approve %', second: 'give % second approvals', ask: 'ask for % hearings', vote: 'ask for % votes', position: 'choose % positions', assign: 'choose % leads', no: 'tell the team about %' };
  return `${up(Object.entries(n).map(([k, x]) => (x === 1 ? W[k].replace(/ies$/, 'y').replace(/(hearing|vote|position|lead|approval)s$/, '$1') : W[k]).replace('%', x)).join(', '))}${short ? `, ${at(l[0])}` : ` ${by(l[0])}`}`;
}

/** one bill in a few words: who does what next, by when; or how it stands */
export function brief(b) {
  const j = step(b), l = later(b), h = hearing(b), who = j && j.ids.map(M.nameOfId);
  if (j) return `${who.length ? up(names(who)) : 'Nobody yet'}: ${j.kind === 'ask' ? 'ask' : verb(j).toLowerCase()}${j.late ? ',' : ''} ${by(j)}`;
  if (h) return `Hearing ${clock(h.at)}`;
  if (M.stands(b) === 'needs') return b.ask ? `${M.askSays(b)}, stops ${M.date(b.gate.t)}` : l ? `${l.ids.length ? up(names(l.ids.map(M.nameOfId))) : 'No lead'}: ask by ${clock(when(l))}` : `No hearing, stops ${M.date(b.gate.t)}`;
  return M.stillSays(b) || (M.stands(b) === 'quiet' ? 'No hearing, and we oppose it' : M.place(b));
}
export const lead = b => !b.leads.length ? 'no lead' : b.leads.includes(me()) ? 'yours' : M.list(b.leads);
export const full = b => `${b.number}, ${b.name}. ${brief(b)}. ${b.leads.length ? `${M.leadSays(b)} it` : 'Nobody leads it'}.`;
/** why it is at risk, with who and until when: the team's line */
export function danger(r) {
  const who = r.who.length ? M.any(r.who.map(p => p === me() ? 'You' : p)) : '';
  if (r.why === 'nolead') return `No lead: ask by ${clock(r.until)}`; if (r.why === 'ask') return `${who || 'Nobody'}: ask by ${clock(r.until)}`;
  return `${who || 'Nobody'}: ${verb(r.job).toLowerCase()}${r.job.late || r.job.kind === 'late' ? `, late, taken until ${clock(r.until)}` : ` by ${clock(r.until)}`}`;
}
/** where it is, what comes next and who has it: three short sentences at the top of a bill */
export function standing(b) {
  const s = [], j = step(b), h = hearing(b), g = group(b), still = M.stillSays(b), day = b.gate && b.gate.t < Infinity ? M.date(b.gate.t) : '';
  s.push(still ? `${still}.` : /^(second|stopped)$/.test(b.stage) && b.at.length ? `In ${M.place(b)}.` : `${up(M.place(b))}.`);
  if (g === 0) s.push(`Hearing ${M.when(h.at)}, ${M.roomSay(h)}.`);
  else if (g === 1) s.push(b.ask ? `${M.askSays(b)}. Without a hearing it stops ${day}.` : `No hearing yet, and without one it stops ${day}.`);
  else if (M.stands(b) === 'quiet') s.push(`No hearing yet. We oppose it, so if it stops ${day} that is good news.`);
  else if (b.stage === 'final' && day) s.push(`House and Senate must agree by ${day}.`);
  else if (M.stands(b) === 'heard') s.push(`It was heard, and no vote is recorded. Without one it stops ${day}.`);
  const own = b.leads.includes(me()), leads = b.leads.length ? `${own ? 'You lead' : `${M.list(b.leads)} ${b.leads.length > 1 ? 'lead' : 'leads'}`} it` : 'Nobody leads it';
  const next = j && j.ids.length ? names(j.ids.map(M.nameOfId)) : '';
  s.push(!j ? `${leads}.` : !next ? `${leads}. Next: ${plural(j)}, ${by(j)}.` : `${leads}. Next: ${next} ${j.ids.length > 1 || next === 'you' ? plural(j) : does(j)}, ${by(j)}.`);
  return s.join(' ');
}
const PLURAL = { files: 'file', fixes: 'fix', writes: 'write', approves: 'approve', gives: 'give', asks: 'ask', chooses: 'choose', says: 'say', tells: 'tell' };
/** "Jaylen or Jess approve it", "you file it" */
export const plural = j => does(j).replace(/^\w+/, w => PLURAL[w] || w);
/** after something was done: who has the bill now and by when */
export function hasNow(b) { const j = step(b); if (!j || !j.ids.length) return ''; const w = names(j.ids.map(M.nameOfId)); return `${up(w)} ${j.ids.length > 1 || w === 'you' ? plural(j) : does(j)} next, ${by(j, long)}.`; }
/** whoever has the most to do, or null when nobody has anything */
export const busiest = () => { const a = team().sort((x, y) => y.jobs.length - x.jobs.length || y.today - x.today)[0]; return a?.jobs.length ? a : null; };
