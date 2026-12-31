// The search engine behind the one box, "Find or do anything" (R-438). It draws nothing: search(q) answers with a list of
// { type, id, title, ... } and search.js decides how each one looks. An action comes with run(), which the caller puts through APP.change.
import * as M from './m.js';
import { yearSay, wordsIn } from './fetched.js';
import * as A from './act.js';
import { APP } from './app.js';

const { plain } = M;
const stopped = b => b.stage === 'stopped';
// 734 bills are read into one line of plain words each, once: the rows are new objects after every change, so an old line cannot be read by mistake.
const lines = new WeakMap();
const lineOf = b => { let x = lines.get(b); if (!x) lines.set(b, x = { head: plain(`${b.number} ${b.name}`), far: plain(`${b.number} ${b.name} ${b.about || ''} ${b.raw.description || ''} ${b.raw.title || ''}`), all: plain(`${b.number} ${b.name} ${b.short} ${b.issues.map(i => i.name).join(' ')} ${b.leads.join(' ') || 'no lead'} ${M.place(b)} ${b.at.join(' ')}`) }); return x; };
// A word is found from its start, never inside another ("ways" is not in "pathways"); a number also after the letters of a bill, "756" in "hb756".
const looks = new Map();
const starts = (t, w) => { let x = looks.get(w); if (!x) { const k = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); if (looks.size > 500) looks.clear(); looks.set(w, x = new RegExp(`${/^\d/.test(k) ? '(^|\\D)' : '(^|[^a-z0-9])'}${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)); } return x.test(t); };
const few = n => `${n || 'No'} bill${n === 1 ? '' : 's'}`;
const notesByLeg = () => { const m = new Map(); M.notesAbout(t => t.leg).forEach(t => { const k = String(t.leg); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }); return m; };

// ---------- the pages and panels that can be asked for ----------
const PLACES = [
  ['other', 'Other possible action items', () => '', 'other possible action items ideas what else spare time'],
  ['me/alerts', 'Alerts', () => 'Choose what reaches you, by Slack or email', 'alerts follow lead only notifications slack email settings remind reminders turn off'],
  ['picture/team', 'Who is behind', () => { const n = new Set(M.behind().flatMap(j => M.who(j) || [])).size; return n ? `${M.behind().length} ${M.behind().length === 1 ? 'job is' : 'jobs are'} late` : 'Nothing is late'; }, 'behind late team who nudge overdue day'],
  ['nolead', 'Bills with no lead', () => few(M.noLead().length), 'no lead nobody leading unassigned without lead'],
  ['sort', 'New bills to sort', () => APP.toSort ? `${APP.toSort} to go${APP.sortMany ? ', older ones may follow' : ''}` : APP.sortMany ? 'None in the newest 400' : 'None waiting', 'new bills sort triage watch decide'],
  ['help', 'Capitol words and dates', () => '', 'help words dates deadlines glossary calendar'],
  ['week', 'Hearings this week', () => '', 'hearings hearing week schedule calendar going to attending attend'],
  ['bills/testimony', 'All testimony', () => 'Where all testimony stands, and earlier ones', 'testimony letters all written approve approval waiting filed earlier past reuse'],
  ['legislators', 'Legislators', () => allOf(), 'legislators directory senate house where they stand'],
  ['committees', 'Committees', () => 'Chair, members, hearings and our bills', 'committees committee chairs chair members list'],
  ['ahead', 'What is ahead', () => '', 'ahead draft next letter coming up later next week month plan future upcoming prepare letters'],
  ['picture', 'Big Picture', () => 'Where we stand', 'big picture overview where do we stand risk at risk everybody'],
  ['bills/issues', 'Issues', () => 'Our bills by issue', 'issues issue topics subjects'],
  ['team', 'Team', () => 'Who we are, and what each has now', 'team teammates colleagues staff people more'],
  ['coalitions', 'Coalitions', () => '', 'coalitions coalition partners groups campaigns'],
  ['supporters', 'Supporters', () => 'Not in here yet', 'supporters supporter contacts people public'],
  ['me/messages', 'Messages', () => 'What teammates wrote to you', 'messages message inbox updates unread read'],
  ['me/help', 'Help and keys', () => 'How do I, and the keys', 'help how do keys keyboard shortcuts questions'],
  ['me', 'Your name', () => 'Away, alerts, help, sign out', 'me account profile away vacation sign out log out practice copy more'],
  ['setup', 'Setup', () => 'For admins', 'setup settings admin accounts configuration connections', () => M.admin()],
  ['bills', 'Which bills need a hearing', () => '', 'status bills need hearing cleared deadline lateral decking'],
];
const allOf = () => 'Senate and House, and where they stand';      // no number: a seat with two people on file would make it wrong
const placeRow = p => ({ type: 'place', id: p[0], title: p[1], sub: p[2]() });
export const place = id => { const p = PLACES.find(x => x[0] === id && (!x[4] || x[4]())); return p ? placeRow(p) : null; };

// A letter filed before: found by its bill, issue, year, committee or writer. The words inside are in Google Docs and are not searched.
const letterRow = x => ({ type: 'letter', id: x.bill, key: x.key, title: `${x.year} testimony, ${M.nameOf(x.bill)}`, sub: `${x.num}${x.who && x.who !== 'Someone' ? `, ${x.who}` : ''}`, past: x.past });

/** search(q, { outside }): every answer to what was typed. outside: rows of bills that are not on our list, when they have arrived. */
export function search(q, opt = {}) {
  const s = plain(q); if (!s) return [];
  const small = /^(the|a|an|for|of|to|is|in|bill|bills|on|with|and|my|from)$/, words = s.split(/[\s/]+/).filter(w => !small.test(w) && /[\p{L}\p{N}]/u.test(w)); if (!words.length) return [];
  const has = t => words.every(w => starts(t, w)), hit = text => has(plain(text)), out = [], me = M.me(), bills = M.bills();
  // What is due, and what is on in a room or on a day: asked the way people ask it.
  const on = { today: 0, tomorrow: 1 }[(s.match(/\b(today|tomorrow)\b/) || [])[1]], off = /cancel|\bcalled? off\b/.test(s), isDue = /\b(due|deadlines?|do)\b/.test(s) && (on != null || /\b(week|next|now)\b/.test(s)), room = (s.match(/\broom\s*(\d+)/) || s.match(/^(\d{3})$/) || [])[1];
  if (isDue) M.mine(me).filter(j => on == null ? M.dayOf(M.due(j).t) < 5 : on ? M.dayOf(M.due(j).t) === 1 : M.isToday(j)).forEach(j => out.push({ type: 'job', id: j.id, bill: j.bill, title: M.kind(j).title, sub: `${M.nameOf(j.bill)}, ${j.bill}` }));
  if (room || (/\bhearings?\b/.test(s) && on != null) || off || /\bmoved\b/.test(s)) M.state().hearings.filter(h => h.at > M.now() - (off ? 72 : 0) && (room ? h.room === room || String(+h.room) === room : off ? h.cancelled && !M.stillOn(h) : /moved/.test(s) ? h.was : !h.cancelled && M.dayOf(h.at) === on)).sort((a, b) => !!a.cancelled - !!b.cancelled || a.at - b.at)
    .forEach(h => out.push({ type: 'hearing', id: h.id, title: `${h.cancelled ? 'Cancelled, ' : ''}${M.when(h.at)}, ${M.roomSay(h)}`, sub: h.bills.map(n => `${M.nameOf(n)}, ${n}`).join('; '), more: M.stopName(h.by) }));
  if (out.length && (isDue || room)) return out;
  // Do it: "lead HB 2121", "follow HB 2121", "give HB 2121 to" somebody. Only what the tracker can really do.
  const byNum = n => bills.find(b => plain(b.number) === n);
  const v = s.match(/^(lead|follow|track)\s+([hs]c?[br]\d+)$/), vb = v && byNum(v[2]);
  if (vb && v[1] === 'lead' && !M.isLead(vb) && M.mayLead(vb)) out.push({ type: 'do', id: 'lead', bill: vb.number, title: `Lead ${vb.number}`, sub: !M.can.leads && vb.leads.length ? `${vb.name}. You would take it over from ${M.list(vb.leads)}` : vb.name, run: () => A.lead(vb.number) });
  if (vb && v[1] === 'follow' && !M.isLead(vb) && !M.follows(vb)) out.push({ type: 'do', id: 'follow', bill: vb.number, title: `Follow ${vb.number}`, sub: vb.name, run: () => A.follow(vb.number, true) });
  if (v) words.splice(0, words.length, v[2]);
  const g = s.match(/^give\s+([hs]c?[br]\d+)\s+(?:to\s+)?(.+)$/), who = g && M.people().find(p => p !== me && plain(p).startsWith(g[2])), gb = g && byNum(g[1]);
  if (who && gb) {
    const j = M.mine(me).find(x => x.bill === gb.number && A.canGive(x));
    if (j) out.push({ type: 'do', id: 'give', bill: gb.number, title: `${A.holds(j) || M.asking(j) ? 'Give' : 'Hand over'} ${gb.number} to ${who}`, sub: `${M.kind(j).title}, ${gb.name}`, run: () => A.give(j.id, who) });
    // Where one job cannot be handed over by itself, handing it over is handing over the bill.
    else if (M.isLead(gb) && !gb.leads.includes(who)) out.push({ type: 'do', id: 'give', bill: gb.number, title: `Give ${gb.number} to ${who}`, sub: `${gb.name}. ${who} leads it then, not ${M.list(gb.leads.map(p => p === me ? 'you' : p))}`, run: () => A.lead(gb.number, who, true) });
  }
  M.mine(me).forEach(j => { const k = M.kind(j); if (hit(`${k.title} ${k.main} ${k.second || ''} ${j.kind === 'file' || j.kind === 'late' ? 'filed testimony' : ''}`) && !hit(M.nameOf(j.bill))) out.push({ type: 'job', id: j.id, bill: j.bill, title: k.title, sub: `${M.nameOf(j.bill)}, ${j.bill}` }); });
  // Somebody else's, which you may do too: named by what it is and by its bill, so that one word alone does not list everybody's.
  if (M.may) M.state().jobs.filter(j => !j.done && !j.soon && !M.has(j) && M.may(j)).forEach(j => { const k = M.kind(j), bill = `${j.bill} ${M.nameOf(j.bill)}`; if (hit(`${k.title} ${k.main} ${bill}`) && !hit(bill)) out.push({ type: 'job', id: j.id, bill: j.bill, other: true, title: k.title, sub: `${M.nameOf(j.bill)}, ${j.bill}` }); });
  // Bills: the number asked for, then your own before other people's; a match in the number or the name before one further in;
  // then the ones we work on, the ones we only watch, the stopped.
  const found = [];
  bills.forEach(b => { const x = lineOf(b); if (has(x.all) || has(x.far)) found.push([b, plain(b.number) === s ? 0 : 1, M.yoursBill(b) ? 0 : 1, has(x.head) ? 0 : has(x.all) ? 1 : 2, stopped(b) ? 2 : b.position === 'm' ? 1 : 0]); });
  found.sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[3] - b[3] || a[4] - b[4]);
  // A whole issue stands above its bills and says how it stands: yours first, then those named as typed.
  const issues = M.issueNames().filter(x => hit(x) || (words.length > 1 && hit(x + ' issue talking points'))).map(x => { const l = M.billsOn(x); return [x, l, l.some(M.yoursBill) || M.issueRow(x)?.owner_id === M.meId() ? 0 : 1, plain(x).startsWith(s) ? 0 : 1]; });
  // An issue with nothing alive comes after the bills, unless it is the very thing asked for.
  const put = ([x, l]) => out.push({ type: 'issue', id: M.slug(x), title: x, sub: M.issueStands(l, { over: M.ended() }).short }), up = ([x, l]) => l.some(b => !stopped(b)) || plain(x) === s || !found.some(([b]) => !stopped(b));
  issues.sort((a, b) => a[2] - b[2] || a[3] - b[3]).filter(up).forEach(put);
  found.forEach(([b]) => out.push({ type: 'bill', id: b.number, title: b.name, sub: b.number }));
  issues.filter(x => !up(x)).forEach(put);
  // Earlier letters. "Last year's testimony" alone means the ones on my own bills.
  if (/earlier|past|last|\bold\b|testimon|letter|\b20\d\d\b/.test(s)) {
    const about = words.filter(w => !/^(earlier|past|last|old|years?|testimon\w*|letters?|from)$/.test(w));
    const all = M.pastLetters(about.join(' ')), mine = about.length ? all : all.filter(x => { const b = M.bill(x.bill); return b && M.isLead(b); });
    mine.slice(0, 20).forEach(x => out.push(letterRow(x)));
  }
  // Bills that are not on our list.
  // They were asked for word by word as fetched.js cuts them, so they are looked at with the same words: "health/care" is two, "children's" is "children" (R-451).
  const asked = wordsIn(q).map(plain).filter(w => !small.test(w)), fits = text => { const t = plain(text); return asked.every(w => starts(t, w)); };
  const seen = new Set(); (opt.outside || []).forEach(r => { const n = M.spaced(r.bill_number); if (M.bill(n) || seen.has(n) || !fits(`${r.bill_number} ${r.title || ''} ${r.description || ''}`)) return; seen.add(n); out.push({ type: 'untracked', id: n, title: M.titled(r), sub: n, about: r.description || '', year: yearSay(r) }); });
  // A whole subject: its bills, by issue.
  M.subjects().forEach(c => { if (hit(`${c.name} bills subject`) && words.some(w => starts(plain(c.name), w))) out.unshift({ type: 'subject', id: c.key, title: c.name, sub: `${c.n} alive` }); });
  // Legislators by name, island or town; then the notes about them by any of their words. Everybody at once is a page, not an answer.
  const everyone = /^(legislators?|senators?|representatives?|reps?|members?)$/.test(s), notes = notesByLeg(); if (everyone) out.unshift(place('legislators')); if (/^(committees?|chairs?)$/.test(s)) out.unshift(place('committees'));
  if (!everyone) M.legs().filter(l => hit(`${l.name} ${l.name.replace('Sen.', 'Senator').replace('Rep.', 'Representative')} legislator member ${l.island} ${l.town} district ${l.district}`) || (words.length > 1 && hit(`${l.name} senator representative notes ${(notes.get(String(l.id)) || []).map(t => `${t.text} ${t.bill || ''}`).join(' ')}`)))
    .map(l => [l, l.chairsAll.length && M.yours(l.id).chair ? 0 : 1]).sort((a, b) => a[1] - b[1]).forEach(([l]) => out.push({ type: 'legislator', id: l.id, title: l.name, sub: M.roleOf(l) }));
  if (s.length > 3) notes.forEach((l, id) => { const who = M.legislator(id); if (!who) return; const name = plain(who.name); if (words.every(w => /^(notes?|said|sen|rep|sample)$/.test(w) || starts(name, w))) return;
    l.filter(t => hit(`${t.text} ${t.bill || ''} ${t.bill ? M.nameOf(t.bill) : ''} ${who.name} note notes said`)).forEach(t => out.push({ type: 'note', id, title: t.said, sub: who.name, more: M.noteBy(t) })); });
  M.committees().filter(c => hit(`${c.code} ${c.full} chair committee phone email ${c.chair || ''}`)).forEach(c => out.push({ type: 'committee', id: c.code, title: c.full, sub: [c.chair ? `${c.chair}, chair` : 'Chair not listed yet', c.phone].filter(Boolean).join(', ') }));
  M.people().filter(p => hit(p + ' team')).forEach(p => { const n = M.jobCount(p); out[plain(p) === s ? 'unshift' : 'push']({ type: 'person', id: p, title: p, sub: `${n ? n + (n > 1 ? ' jobs' : ' job') : 'Nothing'} waiting, leads ${M.working().filter(b => M.isLead(b, p)).length || 'no bills'}` }); });
  // A panel under More whose name was typed comes before the many bills that only mention the word.
  APP.under.filter(x => x.may() && hit(x.name + ' ' + x.words)).forEach(x => out[hit(x.name) ? 'unshift' : 'push'](placeRow([x.id, x.name, x.say])));
  PLACES.forEach(p => { if ((!p[4] || p[4]()) && hit(p[1] + ' ' + p[3]) && !out.some(x => x.type === 'place' && x.id === p[0])) out.push(placeRow(p)); });
  // Whoever is called what was typed comes first, a colleague or a legislator, then the committees of that name: "chang", "finance". Only something to do that was asked for stands above.
  const called = x => x.type === 'person' ? plain(x.title) : x.type === 'legislator' ? plain(x.title).replace(/^(sen|rep) /, '') : x.type === 'committee' ? plain(`${x.id} ${x.title.replace(/^(Senate|House) /, '')} ${M.committee(x.id).chair || ''}`).replace(/ (sen|rep) /, ' ') : '';
  const rank = x => x.type === 'do' ? 0 : !words.some(w => starts(called(x), w)) ? 4 : x.type === 'person' && plain(x.title) === s ? 1 : x.type === 'committee' ? 3 : 2;
  out.splice(0, out.length, ...out.map((x, i) => [rank(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]));
  // "how do I file": the steps, first. Two words or more that are all in one of them, "ask chair": beside the other answers, second, so that Return still opens what it opened (R-440: new people did not find Help).
  const ways = words.filter(w => !/^(how|do|i|can|does|you|we|it|a|an|the|my|our|something)$/.test(w)), how = /^how\b/.test(s) || !out.length, topics = !ways.length || !how && ways.length < 2 ? [] : (APP.hows || []).filter(([, t, w]) => ways.every(x => starts(plain(`${t} ${w}`), x.replace(/(ing|s)$/, '')))).map(([k, t]) => ({ type: 'how', id: 'how:' + k, title: t, sub: 'How to' }));
  if (how) out.unshift(...topics); else out.splice(1, 0, ...topics.slice(0, 2));
  (APP.words || []).forEach(w => { if (hit(w[0]) || (words.length === 1 && plain(w[0]).startsWith(s))) out.push({ type: 'word', id: w[0], title: w[0], sub: w[1], more: w[2] }); });
  return out;
}
