// The search engine behind the one box, "Find a bill, a person or a page" (R-438). It draws nothing: search(q) answers with a list of
// { type, id, title, ... } and search.js decides how each one looks. An action comes with run(), which the caller puts through APP.change.
import * as M from './m.js';
import { yearSay, wordsIn } from './fetched.js';
import * as A from './act.js';
import { APP } from './app.js';
import * as E from './everyday.js';
import * as L from './links.js';
import * as C from './count.js';
import { LIST } from './list.js';
import { KIT } from './kit.js';
import { S } from '../staff6/data.js';

const { plain } = M, { starts, lineOf } = E;
const stopped = b => b.stage === 'stopped';
const few = n => `${n || 'No'} bill${n === 1 ? '' : 's'}`;
const notesByLeg = () => { const m = new Map(); M.notesAbout(t => t.leg).forEach(t => { const k = String(t.leg); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }); return m; };

// ---------- the pages and panels that can be asked for ----------
const PLACES = [
  ['other', 'Other possible action items', () => '', 'other possible action items ideas what else spare time'],
  ['me/alerts', 'Alerts', () => 'Choose what reaches you, by Slack or email', 'alerts follow lead only notifications slack email settings change my address preferences remind reminders turn off'],
  ['picture/team', 'Who is behind', () => { const n = new Set(M.behind().flatMap(j => M.who(j) || [])).size; return n ? `${M.behind().length} ${M.behind().length === 1 ? 'job is' : 'jobs are'} behind` : 'Nobody is behind'; }, 'behind late team who nudge overdue day'],
  ['nolead', 'Bills with no lead', () => few(M.noLead().length), 'no lead nobody leading unassigned without lead'],
  ['sort', 'New bills to sort', () => APP.toSort ? `${APP.toSort} to go${APP.sortMany ? ', older ones may follow' : ''}` : APP.sortMany ? 'None in the newest 400' : 'None waiting', 'new bills sort triage watch decide'],
  ['help', 'Capitol words and dates', () => '', 'capitol words dates deadlines glossary calendar'],
  ['week', 'Hearings this week', () => '', 'hearings hearing week schedule calendar going to attending attend'],
  ['bills/testimony', 'All testimony', () => 'Where all testimony stands, and earlier ones', 'testimony letters all written approve approval waiting filed earlier past reuse'],
  ['legislators', 'Legislators', () => allOf(), 'legislators directory senate house where they stand'],
  ['committees', 'Committees', () => 'Chair, members, hearings and our bills', 'committees committee chairs chair members list'],
  ['ahead', 'Ahead', () => 'What comes after this week', 'what is ahead draft next letter coming up later next week month plan future upcoming prepare letters'],
  ['picture', 'Big Picture', () => 'Where we stand', 'big picture overview where do we stand risk at risk everybody'],
  ['bills/issues', 'Issues', () => 'Our bills by issue', 'issues issue topics subjects'],
  ['team', 'Team', () => 'Who we are, and what each has now', 'team teammates colleagues staff people more'],
  ['coalitions', 'Coalitions', () => '', 'coalitions coalition partners groups campaigns'],
  ['supporters', 'Supporters', () => 'For admins', 'supporters supporter contacts people public', () => !!APP.views.supporters?.top],
  ['me/messages', 'Messages', () => 'What teammates wrote to you', 'messages message inbox updates unread read'],
  ['views', 'My views', () => 'What each page opens with', 'my views view default start opens open with first yours everyone everybody team wide change pages settings'],
  ['colours', 'Colors', () => 'Choose your own', 'colours colors colour color palette theme look'], ['start', 'Getting started', () => 'The first steps, ticked by themselves', 'getting started new first steps checklist', () => !!KIT.starting?.()],
  ['me/help', 'Help and keys', () => 'How do I, and the keys', 'help how do keys keyboard shortcuts questions change text size font bigger larger zoom'],
  ['me', 'Your name', () => 'Away, alerts, help, sign out', 'me account profile away vacation sign out log out practice copy more'],
  ['setup', 'Setup', () => 'For admins', 'setup settings admin accounts configuration connections', () => M.admin()],
  ['bills', 'Which bills need a hearing', () => '', 'status bills need hearing cleared deadline lateral decking'],
];
const SETTINGS = /^(me|me\/alerts|me\/help|views|colours|setup)$/;
const allOf = () => 'Senate and House, and where they stand';      // no number: a seat with two people on file would make it wrong
const placeRow = p => ({ type: 'place', id: p[0], title: p[1], sub: p[2]() });
export const place = id => { const p = PLACES.find(x => x[0] === id && (!x[4] || x[4]())); return p ? placeRow(p) : null; };

// A letter filed before: found by its bill, issue, year, committee or writer. The words inside are in Google Docs and are not searched.
const letterRow = x => ({ type: 'letter', id: x.bill, key: x.key, title: `${x.year} testimony, ${M.nameOf(x.bill)}`, sub: `${x.num}${x.who && x.who !== 'Someone' ? `, ${x.who}` : ''}`, past: x.past });

// ---------- plain questions ----------
const hearingRow = h => ({ type: 'hearing', id: h.id, title: `${h.cancelled ? 'Cancelled, ' : ''}${M.when(h.at)}, ${M.roomSay(h)}`, sub: h.bills.map(n => `${M.nameOf(n)}, ${n}`).join('; '), more: [M.stopName(h.by), h.cancelled ? '' : M.goSay(h) || M.nobodyYet()].filter(Boolean).join('. ') });
// A hearing somebody goes to counts also when we only monitor its bill: "who is going" must not answer "nobody" while a colleague is on the way.
const coming = () => M.hearings().filter(h => h.bills.some(n => M.bill(n)?.position !== 'm') || M.goers(h).length).sort((a, b) => a.at - b.at), up = x => x && x[0].toUpperCase() + x.slice(1);
/** what a plain question opens, with its number: the number is the length of the very list behind it, so the two cannot differ */
function asked(q) {
  const x = E.question(q); if (!x) return [];
  if (x.going) { const l = coming().filter(h => M.dayOf(h.at) < 7), n = l.filter(h => !M.goers(h).length).length; return [{ type: 'ask', id: x.to, going: true, title: x.title, sub: !l.length ? 'No hearing in the next seven days' : !n ? `Somebody goes to each of the ${l.length} in the next seven days` : `${l.length} in the next seven days, nobody is going to ${n === l.length ? 'any of them' : n} yet` }]; }
  // "who has the most to do": the answer is a name. Counted as on Big Picture, behind it; those with as much stand together.
  if (x.most) { const all = M.people().map(p => [p, C.withYou(p).length]).filter(y => y[1]).sort((a, b) => b[1] - a[1]), n = all[0]?.[1], top = all.filter(y => y[1] === n).map(y => y[0]), you = p => p === M.me() ? 'you' : p, due = top.length === 1 ? C.today(top[0]).length : 0, next = all.slice(top.length, top.length + 2);
    return [{ type: 'ask', id: x.to, title: !n ? 'Nobody has anything due' : `${up(M.list(top.map(you)))} ${top.length > 1 || top[0] === M.me() ? 'have' : 'has'} the most to do: ${n} ${n === 1 ? 'job' : 'jobs'}${top.length > 1 ? ' each' : ''}${due ? `, ${due} due today` : ''}`, sub: next.length ? `Then ${M.list(next.map(([p, k]) => `${you(p)} with ${k}`))}` : '' }]; }
  if (x.to) return [{ type: 'ask', id: x.to, title: x.title, sub: x.who ? 'It asks which bill it is about' : '', who: x.who }];
  const row = (f, that) => { const n = LIST.rows('bills', f).length, mine = f.who === 'all' && n ? LIST.rows('bills', { ...f, who: 'me' }).length : 0, whose = f.who === 'me' ? 'Your ' : '';
    return { type: 'ask', id: `#bills?${new URLSearchParams(f).toString().replace(/%2C/g, ',')}`, n, title: up(`${whose}${x.topic ? `${x.topic.length > 40 ? '' : /^[A-Z]{2}/.test(x.topic) ? x.topic : x.topic.toLowerCase()} ` : ''}bills`) + (that.length ? ` that ${that.join(' and ')}` : ''), sub: `${n || 'None'}${mine ? `, ${mine === n ? 'all' : mine} of them yours` : ''}` }; };
  if (x.loose && !['have', 'need'].some(hearing => LIST.rows('bills', { ...x.q, hearing }).length)) return [];      // "language before the hearing" is no question about bills
  if (x.q.words && !LIST.rows('bills', { who: 'all', words: x.q.words, also: 'watch,stopped' }).length) return [];      // about something we have no bill on: the question was not understood
  const l = [row(x.q, x.that)]; if (x.q.hearing === 'have' && !l[0].n) l.push(row({ ...x.q, hearing: 'need' }, ['need a hearing']));      // nothing has one yet: the ones that need one
  return l;
}

// ---------- supporters ----------
const personName = p => p.name || (p.email || '').split('@')[0] || 'No name yet';
/** the supporters a search finds; every word has to be somewhere in what is known of them. "sd 12" alone is that district */
export const supporters = q => {
  const s = plain(q), d = /^(sd|hd|senate|house)(?: district)? (\d{1,2})$/.exec(s), l = S.people || []; if (d) return l.filter(p => +(d[1][0] === 's' ? p.senate_district : p.house_district) === +d[2]);
  const w = String(q).toLowerCase().normalize('NFD').replace(/[\u0300-\u036fʻ‘’']/g, '').split(/\s+/).filter(Boolean); if (w.join('').length < 3) return [];
  return l.filter(p => { const h = [p.name, p.email, p.phone, p.island, ...(p.tags || [])].filter(Boolean).join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036fʻ‘’']/g, ''); return w.every(x => x.includes('@') || /^\d{3,}$/.test(x) ? h.includes(x) : new RegExp(`(^|[^a-z0-9])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(h)); });
};

// ---------- things to do ----------
const has = (kind, id) => !!APP[kind][id];      // a panel or a press that another page brings: offered only where it is there
/** what can be done from here with nothing typed */
export const DO = () => [has('places', 'talk') && { type: 'act', id: 'talk', title: 'Write down a talk', press: ['leaf', 'talk', ''] }, has('places', 'update') && { type: 'act', id: 'update', title: 'Write an update', press: ['leaf', 'update', ''] }, M.can.away && { type: 'act', id: 'away', title: 'I am away', press: ['away-me'] },
  { type: 'act', id: 'cal', title: 'Put hearings in my calendar', sub: 'This week’s, as one file', press: ['leaf', 'cal', 'week'] }, { type: 'act', id: 'issue', title: 'New issue', press: ['leaf', 'issue-new', ''] }].filter(Boolean);
// What only an admin does, by the words people have for it. Each opens the very place in Setup.
const ADMIN = [['add', 'Add a person', 'new teammate staff account somebody joins hire invite', ['setup-add']], ['signin', 'Make a sign-in link', 'signin sign in login log in password cannot get in account', ['to', '#setup/team?show=signin']], ['leave', 'Somebody leaves the team', 'leaving hand over turn off account remove person quit', ['to', '#setup/team']],
  ['days', 'The session’s days', 'session days dates deadlines calendar recess holidays crossover', ['leaf', 'setup-days']], ['map', 'Committee map', 'committee map pairs house senate same subject counterparts', ['leaf', 'setup-map']], ['approve', 'Changes that wait for your yes', 'approve approval publish proposed changes issues ready', ['to', '#setup/yes']],
  ['join', 'Join two issues', 'join merge combine issues issue double duplicate', ['to', '#setup/records?show=issues']], ['coalition', 'Change a coalition', 'coalitions coalition words name owner rename', ['to', '#setup/records?show=coalitions']], ['alerts', 'Alerts for the team', 'slack alerts connections daily message email google calendar youtube who is told gets told hears about notified notification', ['to', '#setup/connect']],
  ['forget', 'Forget a person', 'forget person erase privacy request supporter data', ['leaf', 'setup-forget']], ['keep', 'How long things are kept', 'retention keep kept old data clean up', ['leaf', 'setup-keep']]];
const admin = words => M.admin() ? ADMIN.filter(([, t, w]) => E.fits(plain(`${t} ${w} setup`), words)).map(([id, title, , press]) => ({ type: 'act', id: `setup-${id}`, title, sub: 'Setup, for admins', press })) : [];
// A coalition by the name everybody sees or by the short one the team uses: "ctfh", "tobacco-free", "heal".
const coalitions = words => L.camps().filter(c => E.fits(plain(`${L.campName(c)} ${c.name} coalition`), words) && !words.every(w => starts('coalitions', w))).map(c => ({ type: 'coalition', id: L.campSlug(c), title: L.campName(c), sub: L.campShort(c) ? `A coalition, ${L.campShort(c)} for short` : 'A coalition', short: plain(c.name) }));
/** ...and with the bill, the legislator or the thing to do that was typed. Each opens something or is one press with an Undo; nothing is sent from here */
function things(s, out) {
  const l = [], act = (id, title, press, sub = '') => l.push({ type: 'act', id, title, sub, press }), b = M.bills().find(x => plain(x.number) === s.replace(/^(?:un)?mute /, '')), sure = s.length > 3;
  if (b && has('verbs', 'mute') && (/^(?:un)?mute /.test(s) || M.yoursBill(b))) act('mute', `${S.mutes?.has(b.raw.id) ? 'Take back the mute of' : 'Mute'} ${b.number}`, ['mute', b.number], 'For you only');
  if (b && plain(b.number) === s) { if (has('places', 'talk')) act('talk', `Write down a talk about ${b.number}`, ['leaf', 'talk', `bill:${b.number}`]); if (!stopped(b) && !M.isLead(b)) act('follow', `${M.follows(b) ? 'Stop following' : 'Follow'} ${b.number}`, ['follow', b.number]); if (!stopped(b) && !b.leads.length && M.mayLead(b)) act('lead', `Lead ${b.number}`, ['lead', b.number]); }
  const legs = out.filter(x => x.type === 'legislator'); if (legs.length && legs.length < 3) { const g = M.legislator(legs[0].id), name = `${g.name.split(' ')[0]} ${g.last}`;      // "Sen. San Buenaventura": a last name can be two words
    if (has('places', 'talk')) act('talk', `Write down a talk with ${name}`, ['leaf', 'talk', `leg:${g.id}`]);
    const ask = M.state().jobs.find(j => !j.done && j.kind === 'ask' && M.has(j) && M.chairsOf(j.b).map(String).includes(String(g.id))); // One that can still wait is not on Next Up, so it is asked from the bill's own page.
    if (ask) act('ask', `Ask ${name} for a hearing`, M.mine(M.me()).some(j => j.id === ask.id || (j.more || []).some(m => m.id === ask.id)) ? ['job', ask.id] : ['page', 'bill', ask.bill], `${M.nameOf(ask.bill)}, ${ask.bill}`); }
  if (sure) DO().filter(x => E.fits(plain(`${x.title} ${{ talk: 'note call called met meeting spoke log conversation', update: 'report partners email newsletter summary', away: 'say that vacation leave sick out holiday off until back', cal: 'calendar put in outlook google phone hearings export', issue: 'create add start topic' }[x.id]}`), E.split(s))).forEach(x => { if (!l.some(y => y.id === x.id)) l.push(x); });
  // "I am sick today", "away on Friday": said of oneself, whatever else stands beside it.
  if (M.can.away && /\b(away|sick|ill|vacation|holiday|day off|off (?:today|tomorrow|until|on|next|this)|on leave|out (?:today|tomorrow|until|on|next|this))\b/.test(s) && (/\b(i|im|i’m|i'm|am|me|my|say)\b/.test(s) || /^(away|sick|ill|vacation|off|out|on leave)\b/.test(s)) && !/^who\b/.test(s)) { const i = l.findIndex(y => y.id === 'away'); if (i >= 0) l.splice(i, 1); l.push({ ...DO().find(x => x.id === 'away'), said: true }); }
  if (sure) l.push(...admin(E.split(s)));
  return l;
}

/** search(q, { outside, older, part }): every answer to what was typed. outside: rows of bills that are not on our list, when they have arrived; older: messages from before the last 90 days.
 *  part: only a few of the words that were typed, tried by themselves (search.js): then no question is read into them and no supporter looked up. */
export function search(q, opt = {}) {
  const s = plain(q); if (!s) return [];
  const placed = p => !p[4] || p[4]();
  const small = E.SMALL, words = E.split(q); if (!words.length) return PLACES.filter(p => placed(p) && plain(p[1]).startsWith(s)).map(placeRow);      // "bills" is a page, and too small a word to look for
  const has = t => E.fits(t, words), own = t => words.every(w => starts(t, w)), hit = text => has(plain(text)), out = [], me = M.me(), bills = M.bills(), asks = opt.part ? [] : asked(q);
  // Somebody is to be told something: a message stands on a bill, so the answer is that person's "Write to". The other words are the message, and are not looked for.
  const tell = !opt.part && /^(?:tell|message|write to|text|email) (\p{L}+)\b/u.exec(s), whom = tell && M.people().find(p => p !== M.me() && plain(p) === tell[1]);
  if (whom && APP.places['team-write']) return [{ type: 'act', id: 'write', title: `Write to ${whom}`, sub: 'It asks which bill it is about', press: ['leaf', 'team-write', whom] }, { type: 'person', id: whom, title: whom, sub: '' }];
  // What is due, and what is on in a room or on a day: asked the way people ask it.
  const on = { today: 0, tomorrow: 1 }[(s.match(/\b(today|tomorrow)\b/) || [])[1]], off = /cancel|\bcalled? off\b/.test(s), isDue = /\b(due|deadlines?|do)\b/.test(s) && (on != null || /\b(week|next|now)\b/.test(s)), room = (s.match(/\broom\s*(\d+)/) || s.match(/^(\d{3})$/) || [])[1];
  // "medicaid hearings tomorrow" asks for some of that day's hearings, not for all of them: what else was typed must be in one of its bills, or in the name of its committee.
  const extra = room || off ? [] : words.filter(w => !/^(hearings?|today|tomorrow|moved|our|we|what|which|when|are|any|there|have|do|does|week|this|next)$/.test(w)), aboutIt = h => !extra.length || h.bills.some(n => M.bill(n) && (x => E.fits(`${x.all} ${x.far}`, extra))(lineOf(M.bill(n)))) || E.fits(plain(M.stopName(h.by)), extra);
  if (isDue) M.mine(me).filter(j => on == null ? M.dayOf(M.due(j).t) < 5 : on ? M.dayOf(M.due(j).t) === 1 : M.isToday(j)).forEach(j => out.push({ type: 'job', id: j.id, bill: j.bill, title: M.kind(j).title, sub: `${M.nameOf(j.bill)}, ${j.bill}` }));
  if (room || (/\bhearings?\b/.test(s) && on != null) || off || /\bmoved\b/.test(s)) M.state().hearings.filter(h => h.at > M.now() - (off ? 72 : 0) && (room ? h.room === room || String(+h.room) === room : off ? h.cancelled && !M.stillOn(h) : /moved/.test(s) ? h.was : !h.cancelled && M.dayOf(h.at) === on) && aboutIt(h)).sort((a, b) => !!a.cancelled - !!b.cancelled || a.at - b.at)
    .forEach(h => out.push(hearingRow(h)));
  // None of that day's hearings is about it: that is the answer, and under it what there is.
  if (!out.length && extra.length && on != null && !opt.part && /\bhearings?\b/.test(s) && !isDue) { const about = search(extra.join(' '), { ...opt, part: true }); if (about.length) return [{ type: 'act', id: 'none', title: `No hearing of ours ${on ? 'tomorrow' : 'today'} is about ${extra.join(' ')}`, sub: 'All hearings of this week', press: ['to', '#week?who=all'] }, ...about]; }
  if (asks[0]?.going) coming().filter(h => M.dayOf(h.at) < 7).sort((a, b) => !!M.goers(b).length - !!M.goers(a).length || a.at - b.at).slice(0, 8).forEach(h => out.push(hearingRow(h)));      // the ones somebody goes to first: that was the question
  if (out.length && (isDue || room || asks[0]?.going)) return [...asks, ...out];
  // Do it: "lead HB 2121", "follow HB 2121", "give HB 2121 to" somebody. Only what the tracker can really do.
  const byNum = n => bills.find(b => plain(b.number) === n);
  const v = s.match(/^(lead|follow|track|take)\s+([hs]c?[br]\d+)(?:\s+over)?$/) || (m => m && [m[0], 'take', m[1]])(s.match(/^take over\s+([hs]c?[br]\d+)$/)), vb = v && byNum(v[2]);
  if (vb && /lead|take/.test(v[1]) && !M.isLead(vb) && M.mayLead(vb)) out.push({ type: 'do', id: 'lead', bill: vb.number, title: `Lead ${vb.number}`, sub: !M.can.leads && vb.leads.length ? `${vb.name}. You would take it over from ${M.list(vb.leads)}` : vb.name, run: () => A.lead(vb.number) });
  if (vb && v[1] === 'follow' && !M.isLead(vb) && !M.follows(vb)) out.push({ type: 'do', id: 'follow', bill: vb.number, title: `Follow ${vb.number}`, sub: vb.name, run: () => A.follow(vb.number, true) });
  if (v) words.splice(0, words.length, v[2]);
  // A bill's number among other words, "who leads SB 11", "change position HB 2444": that bill is the first answer, and its page has what was asked for.
  const inIt = v || opt.part ? [] : [...new Set(s.match(/\b[hs]c?[br]\d+\b/g) || [])].filter(n => n !== s).map(byNum).filter(Boolean);
  const g = s.match(/^give\s+([hs]c?[br]\d+)(?:\s+to)?(?:\s+(.+))?$/), who = g?.[2] && M.people().find(p => p !== me && plain(p).startsWith(g[2])), gb = g && byNum(g[1]);
  if (gb) words.splice(0, words.length, g[1]);      // the bill that was named, not every bill with one of these words in it
  if (who && gb) {
    const j = M.mine(me).find(x => x.bill === gb.number && A.canGive(x));
    if (j) out.push({ type: 'do', id: 'give', bill: gb.number, title: `${A.holds(j) || M.asking(j) ? 'Give' : 'Hand over'} ${gb.number} to ${who}`, sub: `${M.kind(j).title}, ${gb.name}`, run: () => A.give(j.id, who) });
    // Where one job cannot be handed over by itself, handing it over is handing over the bill.
    else if (M.isLead(gb) && !gb.leads.includes(who)) out.push({ type: 'do', id: 'give', bill: gb.number, title: `Give ${gb.number} to ${who}`, sub: `${gb.name}. ${who} leads it then, not ${M.list(gb.leads.map(p => p === me ? 'you' : p))}`, run: () => A.lead(gb.number, who, true) });
    // Somebody else's: whoever may change who leads it on its page may do it here, and it says from whom it goes. Otherwise it says why not.
    else if (!stopped(gb) && !gb.leads.includes(who)) out.push(M.mayLead(gb) ? { type: 'do', id: 'give', bill: gb.number, title: gb.leads.length ? `Give ${gb.number} to ${who}` : `Let ${who} lead ${gb.number}`, sub: `${gb.name}. ${gb.leads.length ? `${M.list(gb.leads)} ${gb.leads.length > 1 ? 'lead' : 'leads'} it now. ${who} leads it then` : 'Nobody leads it now'}`, run: () => A.lead(gb.number, who, true) }
      : { type: 'act', id: 'give', title: `${gb.number} is not yours to give`, sub: `${M.leadSays(gb)}. Open it to see who can`, press: ['page', 'bill', gb.number] });
    else if (gb.leads.includes(who)) out.push({ type: 'act', id: 'give', title: `${who} leads ${gb.number} already`, sub: gb.name, press: ['page', 'bill', gb.number] });
  }
  M.mine(me).forEach(j => { const k = M.kind(j); if (hit(`${k.title} ${k.main} ${k.second || ''} ${j.kind === 'file' || j.kind === 'late' ? 'filed testimony' : ''}`) && !hit(M.nameOf(j.bill))) out.push({ type: 'job', id: j.id, bill: j.bill, title: k.title, sub: `${M.nameOf(j.bill)}, ${j.bill}` }); });
  // Somebody else's, which you may do too: named by what it is and by its bill, so that one word alone does not list everybody's.
  if (M.may) M.state().jobs.filter(j => !j.done && !j.soon && !M.has(j) && M.may(j)).forEach(j => { const k = M.kind(j), bill = `${j.bill} ${M.nameOf(j.bill)}`; if (hit(`${k.title} ${k.main} ${bill}`) && !hit(bill)) out.push({ type: 'job', id: j.id, bill: j.bill, other: true, title: k.title, sub: `${M.nameOf(j.bill)}, ${j.bill}` }); });
  // Bills: the number asked for, then the ones we work on, the ones we only watch, the stopped; in each your own before other people's, then a match in the number or the name
  // before one further in, and the word that was typed before one that means the same (FINDINGS 6: what is alive stands above what has stopped).
  const found = [];
  bills.forEach(b => { const x = lineOf(b); if (has(x.all) || has(x.far)) found.push([b, plain(b.number) === s ? 0 : 1, stopped(b) ? 2 : b.position === 'm' ? 1 : 0, M.yoursBill(b) ? 0 : 1, has(x.head) ? 0 : has(x.all) ? 1 : 2, own(x.all) || own(x.far) ? 0 : 1]); });
  found.sort((a, b) => { for (let i = 1; i < 6; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; });
  // A whole issue stands above its bills and says how it stands: yours first, then those named as typed.
  const issues = M.issueNames().filter(x => hit(x) || (words.length > 1 && hit(x + ' issue talking points'))).map(x => { const l = M.billsOn(x); return [x, l, l.some(M.yoursBill) || M.issueRow(x)?.owner_id === M.meId() ? 0 : 1, plain(x).startsWith(s) ? 0 : 1]; });
  if (inIt.length && !g) { found.splice(0, found.length, ...inIt.map(b => [b]), ...found.filter(([b]) => !inIt.includes(b))); }
  // An issue with nothing alive comes after the bills, unless it is the very thing asked for.
  const put = ([x, l]) => out.push({ type: 'issue', id: M.slug(x), title: x, sub: M.issueStands(l, { over: M.ended() }).short }), up = ([x, l]) => l.some(b => !stopped(b)) || plain(x) === s || !found.some(([b]) => !stopped(b));
  issues.sort((a, b) => a[2] - b[2] || a[3] - b[3]).filter(up).forEach(put);
  found.forEach(([b]) => out.push({ type: 'bill', id: b.number, title: b.name, sub: b.number }));
  issues.filter(x => !up(x)).forEach(put);
  if (!opt.part || s.length > 2) coalitions(words).forEach(x => out.push(x));
  // Earlier letters. "Last year's testimony" alone means the ones on my own bills.
  if (/earlier|past|last|\bold\b|testimon|letter|\b20\d\d\b/.test(s)) {
    const about = words.filter(w => !/^(earlier|past|last|old|years?|testimon\w*|letters?|from)$/.test(w));
    const all = M.pastLetters(about.join(' ')), mine = about.length ? all : all.filter(x => { const b = M.bill(x.bill); return b && M.isLead(b); });
    mine.slice(0, 20).forEach(x => out.push(letterRow(x)));
  }
  // Bills that are not on our list.
  // They were asked for word by word as fetched.js cuts them, so they are looked at with the same words: "health/care" is two, "children's" is "children" (R-451).
  const asking = /^[hs]c?[br]\d+$/.test(s) ? [s] : wordsIn(q).map(plain).filter(w => !small.test(w)), fits = text => { const t = plain(text); return asking.every(w => starts(t, w)); };
  // The ones named so come first, and among those the ones that still move (round 2: "Water fluoridation" stood behind two that only mention fluoride).
  const moves = r => /^(dead|vetoed|enacted|law)$/.test(r.stage || '') ? 1 : 0, titled = r => asking.every(w => starts(plain(`${r.bill_number} ${M.titled(r)}`), w)) ? 0 : 1;
  const seen = new Set(); (opt.outside || []).slice().sort((a, b) => titled(a) - titled(b) || moves(a) - moves(b)).forEach(r => { const n = M.spaced(r.bill_number); if (M.bill(n) || seen.has(n) || !fits(`${r.bill_number} ${r.title || ''} ${r.description || ''}`)) return; seen.add(n); out.push({ type: 'untracked', id: n, title: M.titled(r), sub: n, about: r.description || '', year: yearSay(r) }); });
  // A whole subject: its bills, by issue.
  M.subjects().forEach(c => { if (hit(`${c.name} bills subject`) && words.some(w => starts(plain(c.name), w))) out.unshift({ type: 'subject', id: c.key, title: c.name, sub: `${c.n} alive` }); });
  // Legislators by name, island or town; then the notes about them by any of their words. Everybody at once is a page, not an answer.
  const everyone = /^(legislators?|senators?|representatives?|reps?|members?)$/.test(s), notes = notesByLeg(); if (everyone) out.unshift(place('legislators')); if (/^(committees?|chairs?)$/.test(s)) out.unshift(place('committees'));
  if (!everyone) M.legs().filter(l => hit(`${l.name} ${l.name.replace('Sen.', 'Senator').replace('Rep.', 'Representative')} legislator member ${l.island} ${l.town} district ${l.district}`) || (words.length > 1 && hit(`${l.name} senator representative notes ${(notes.get(String(l.id)) || []).map(t => `${t.text} ${t.bill || ''}`).join(' ')}`)))
    .map(l => [l, l.chairsAll.length && M.yours(l.id).chair ? 0 : 1]).sort((a, b) => a[1] - b[1]).forEach(([l]) => out.push({ type: 'legislator', id: l.id, title: l.name, sub: M.roleOf(l) }));
  if (s.length > 3) notes.forEach((l, id) => { const who = M.legislator(id); if (!who) return; const name = plain(who.name); if (words.every(w => /^(notes?|said|sen|rep|sample)$/.test(w) || starts(name, w))) return;
    l.filter(t => hit(`${t.text} ${t.bill || ''} ${t.bill ? M.nameOf(t.bill) : ''} ${who.name} note notes said`)).forEach(t => out.push({ type: 'note', id, title: t.said, sub: who.name, more: M.noteBy(t) })); });
  M.committees().filter(c => hit(`${c.code} ${c.full} chair committee phone email ${c.chair || ''}`)).forEach(c => out.push({ type: 'committee', id: c.code, title: c.full, sub: [c.chair ? `${c.chair}, chair` : 'Chair not listed yet', c.phone].filter(Boolean).join(', ') }));
  // Supporters, for admins only (the database keeps them from everybody else). Found by name, email, phone, island or district; what a row says is never more than the name, the place and when they were last heard of.
  if (M.admin() && !opt.part) supporters(q).slice(0, 40).forEach(p => out.push({ type: 'supporter', id: p.id, title: personName(p), sub: [[p.island, p.senate_district ? `Senate ${p.senate_district}` : '', p.house_district ? `House ${p.house_district}` : ''].filter(Boolean).join(', '), p.last_active ? `active ${M.date(M.toT(p.last_active))}` : ''].filter(Boolean).join('. ') || 'Supporter' }));
  // What the team wrote on bills, in the last 90 days (what is read at the start), and older ones once they were asked for. Nothing is marked as read because it was found.
  if (s.length > 2) M.state().messages.filter(t => hit(`${t.text} ${t.who}`)).sort((x, y) => y.at - x.at).concat((opt.older || []).filter(t => hit(`${t.text} ${t.who}`))).forEach(t => out.push({ type: 'message', id: t.bill, key: t.id, title: t.text, who: t.who, at: t.at, sub: M.bill(t.bill) ? `${M.nameOf(t.bill)}, ${t.bill}` : t.bill }));
  M.people().filter(p => hit(p + ' team')).forEach(p => { const n = M.jobCount(p); out[plain(p) === s ? 'unshift' : 'push']({ type: 'person', id: p, title: p, sub: `${n ? n + (n > 1 ? ' jobs' : ' job') : 'Nothing'} waiting, ${(n => n ? `leads ${few(n)}` : 'leads no bills')(C.leads(p).length)}` }); });
  // A panel under More whose name was typed comes before the many bills that only mention the word.
  APP.under.filter(x => x.may() && hit(x.name + ' ' + x.words)).forEach(x => out[hit(x.name) ? 'unshift' : 'push'](placeRow([x.id, x.name, x.say])));
  PLACES.forEach(p => { if (placed(p) && hit(p[1] + ' ' + p[3]) && !out.some(x => x.type === 'place' && x.id === p[0])) out.push(placeRow(p)); });
  // Whoever is called what was typed comes first, a colleague or a legislator, then the committees of that name: "chang", "finance". Only something to do that was asked for stands above.
  const called = x => x.type === 'person' ? plain(x.title) : x.type === 'legislator' ? plain(x.title).replace(/^(sen|rep) /, '') : x.type === 'committee' ? plain(`${x.id} ${x.title.replace(/^(Senate|House) /, '')} ${M.committee(x.id).chair || ''}`).replace(/ (sen|rep) /, ' ') : '';
  // The very number that was typed comes first, also when it is not on our list; and words for a setting find the setting, unless a bill is named so.
  const settings = !found.some(([b]) => has(lineOf(b).head)), set = x => settings && SETTINGS.test(x.id) && (p => p && words.every(w => starts(plain(`${p[1]} ${p[3]}`), w)))(PLACES.find(p => p[0] === x.id));
  const rank = x => x.type === 'do' ? 0 : x.type === 'coalition' ? x.short === s || plain(x.title) === s ? 1 : words.every(w => plain(x.title).split(' ').includes(w)) && words.length > 1 ? 2 : 4 : x.type === 'untracked' && plain(x.id) === s ? 1 : x.type === 'place' && (plain(x.title).startsWith(s) || set(x)) ? 1 : !words.some(w => starts(called(x), w)) ? 4 : x.type === 'person' && plain(x.title) === s ? 1 : x.type === 'committee' ? 3 : 2;
  out.splice(0, out.length, ...out.map((x, i) => [rank(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]));
  // "how do I file": the steps, first. Two words or more that are all in one of them, "ask chair": beside the other answers, second, so that Return still opens what it opened (R-440: new people did not find Help).
  const ways = words.filter(w => !/^(how|do|i|can|does|you|we|it|a|an|the|my|our|something)$/.test(w)), how = /^how\b/.test(s) || !out.length, topics = !ways.length || !how && ways.length < 2 ? [] : (APP.hows || []).filter(([, t, w]) => ways.every(x => starts(plain(`${t} ${w}`), x.replace(/(ing|s)$/, '')))).map(([k, t]) => ({ type: 'how', id: 'how:' + k, title: t, sub: 'How to' }));
  if (how) out.unshift(...topics); else out.splice(1, 0, ...topics.slice(0, 2));
  (APP.words || []).forEach(w => { if (hit(w[0]) || (words.length === 1 && plain(w[0]).startsWith(s))) out.push({ type: 'word', id: w[0], title: w[0], sub: w[1], more: w[2] }); });
  // What one can do comes last (search.js), unless its whole name was typed, or two words of one of Setup's.
  if (!opt.part) { const named = x => x.said || plain(x.title) === s || x.id !== 'issue' && s.length > 3 && plain(x.title).endsWith(` ${s}`) && DO().some(y => y.title === x.title) || /^setup-/.test(x.id) && ways.length > 1 && ways.every(w => starts(plain(x.title), w)); things(s, out).forEach(x => named(x) ? out.unshift(x) : out.push(x)); }
  // A question about the whole list that was understood to its last word, "bills at risk", is answered by its list: a stopped bill that only has one of those words in it is no answer beside it.
  const whole = asks.length && !E.question(q).topic && !E.question(q).loose && !/stopped/.test(asks[0].id);
  return [...asks, ...(whole ? out.filter(x => x.type !== 'bill' || !stopped(M.bill(x.id))) : out)];
}
