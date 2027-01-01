// The fresh design (R-451): what stands in the full app, Next Up 2, and not here. Where somebody looks for it one line says what it is and opens exactly that place, in a new tab. The addresses are Next Up 2's own
// (nextup2/links.js); tests/fresh_find.py opens every one of them. Also the few words of the Capitol that a newcomer asks about.
import { M, hearing } from './facts.js';

const bare = b => `bill/${b.number.replace(/\s/g, '')}`;
/** the lines of one bill there */
export const ON = { page: b => bare(b), messages: b => `${bare(b)}/messages`, points: b => `${bare(b)}/points`, decides: b => `${bare(b)}/decides`, facts: b => `${bare(b)}/facts`, testimony: b => `${bare(b)}/testimony`, going: b => hearing(b) ? `hearing/${hearing(b).id}` : bare(b) };
export const teammate = p => `teammate/${(M.personOf(p)?.initials || p).toLowerCase()}`, legislator = id => `legislator/${id}`, words = q => `bills?who=all&words=${encodeURIComponent(q)}&also=watch,stopped`, anywhere = q => `find?q=${encodeURIComponent(q)}`;

const DAY = 'today|tomorrow|this|week|monday|tuesday|wednesday|thursday|friday|day';
const AWAY = 'Say that you are away';
/** what somebody types or looks for: [the word that means it, what may stand beside it, what it is, where (b: the bill that was named, or null), what the link says] */
export const PLACES = [
  [/^(alerts?|notifications?|notify|reminders?|remind)$/, /^(email|slack|settings?|change|turn|off|on|set)$/, 'What reaches you by Slack or email is chosen in the full app.', () => 'me/alerts', 'Your alerts'],
  [/^(settings?|preferences|password|profile|account|signout|logout|login|sign|log)$/, /^(out|in|change|off|name|set)$/, 'Your settings are in the full app.', () => 'me', 'Your settings'],
  [/^(away|vacation|sick|holiday)$/, /^(on|off|leave|say|until)$/, 'That you are away is said in the full app.', () => 'me', AWAY],
  [/^(attend|attends|attending|attendance|going|goes|go)$/, new RegExp(`^(hearings?|${DAY}|somebody|nobody|anybody|anyone|someone)$`), 'Who goes to a hearing is written down in the full app.', b => b ? ON.going(b) : 'week?who=all', 'Hearings, and who goes'],
  [/^(vice)$/, /^(chairs?|chairman|committees?|senate|house)$/, 'The vice chairs are in the full app, with every member of a committee.', b => b ? ON.decides(b) : 'committees', 'Committees'],
  [/^(talking|points?)$/, /^(talking|points?)$/, 'Talking points are in the full app.', b => b ? ON.points(b) : 'bills/issues', 'Talking points, by issue'],
  [/^(messages?|inbox|unread|chat|comments?|remarks?)$/, /^(read|write|send|answer|reply|team)$/, 'Messages between teammates are written and answered in the full app.', b => b ? ON.messages(b) : 'me/messages', 'Messages'],
  [/^(votes?|voted|voting|stance|undecided|counts?)$/, /^(votes?|counts?|yes|no|senators?|legislators?|members?)$/, 'How a legislator votes, and where they stand, is in the full app.', b => b ? ON.decides(b) : 'legislators', 'Legislators'],
  [/^(introduced|introducers?|sponsors?|sponsored|history|versions?)$/, /^(bills?)$/, 'The history of a bill is in the full app.', b => b ? ON.facts(b) : 'bills?who=all', 'All bills'],
  [/^(earlier|past|old|previous|archive)$/, /^(testimony|testimonies|ones?|years?)$/, 'Earlier testimony is in the full app.', b => b ? ON.testimony(b) : 'bills/testimony?who=all&state=filed', 'All testimony that was filed'],
  [/^(sort|sorting|unsorted)$/, /^(new|bills?|to|ones?)$/, 'New bills are sorted in the full app.', () => 'bills/new', 'New bills to sort'],
  [/^(new|add|adding|track)$/, /^(bills?|track|to|list|ones?)$/, 'A bill is added in the full app: search its number there, open it, and press “Add it to our list”.', () => 'find', 'Search its number'],
  [/^(supporters?|contacts?|signups?)$/, /^(list|public)$/, 'Supporters are in the full app, for admins.', () => 'supporters', 'Supporters'],
  [/^(coalitions?|partners?|campaigns?)$/, /^(list)$/, 'Coalitions are in the full app.', () => 'coalitions', 'Coalitions'],
  [/^(issues?|subjects?|topics?)$/, /^(list)$/, 'Bills by issue are in the full app.', () => 'bills/issues', 'Issues'],
  [/^(legislators?|lawmakers?|senators?|representatives?|reps?|phone|office)$/, /^(list|phone|numbers?)$/, 'Every legislator is in the full app. Here, type a name.', () => 'legislators', 'Legislators'],
  [/^(committees?|chairs?)$/, /^(list|phone|numbers?)$/, 'Every committee is in the full app. Here, type its name.', () => 'committees', 'Committees'],
  [/^(calendar|outlook|schedule)$/, new RegExp(`^(hearings?|${DAY})$`), 'The calendar is in the full app.', () => 'week?who=all', 'The week'],
  [/^(help|manual|guide|instructions|shortcuts?|keys|tutorial)$/, /^(need|keyboard)$/, 'Each line is a bill, and time runs to the right.', () => 'me/help', 'Help'],
];
/** the place that is meant: one word names it, and every other word belongs to it */
export const placeOf = (w, who) => { const p = w.length ? PLACES.find(([key, also]) => w.some(x => key.test(x)) && w.every(x => key.test(x) || also.test(x))) || null : null; return who && p?.[4] === AWAY ? [p[0], p[1], 'Who is away stands beside each name in the full app.', () => 'team', 'The team'] : p; };

/** the Capitol's words, in ours: short, for the first day */
export const MEANS = [
  [/^late testimony$/, 'Late testimony comes after the Capitol’s deadline. It is still taken until the hearing.'],
  [/^(hearings?|public hearings?)$/, 'At a hearing a committee listens to testimony on a bill. Without one a bill stops for the year.', ['hearings', 'See the hearings ahead']],
  [/^(testimony|testimonies|testify)$/, 'Testimony is what we write to a committee before its hearing. It is due there 24 hours before, for one Senate committee 48.', ['find:testimony', 'See our testimony']],
  [/^second approval$/, 'Our first testimony on a bill is approved by two people before it is filed.', ['find:second approval', 'See what waits for one']],
  [/^(approval|approve)$/, 'Somebody else reads a testimony and approves it before it is filed.', ['find:approval', 'See what waits for approval']],
  [/^(lead|leads|leading)$/, 'Whoever leads a bill writes its testimony and asks for its hearings.'],
  [/^(positions?)$/, 'Our position says whether we support or oppose a bill.'],
  [/^(monitor|monitored|monitoring)$/, 'A bill we monitor is one we watch and send no testimony on. It has no line here.'],
  [/^(chairs?|chairman|chairwoman)$/, 'The chair of a committee decides whether a bill gets a hearing.'],
  [/^(at risk|risk)$/, 'At risk means: testimony that is not in and is nearly due or past a deadline, or a last day to ask for a hearing that is close.', ['risk', 'See the bills at risk']],
  [/^(deadlines?|lateral|decking|triple filing|crossover|cross back)$/, 'By each of the Legislature’s deadlines a bill must be through its committee, or it stops for the year.', ['find:deadlines', 'See which bills need a hearing by when']],
  [/^(conference|final)$/, 'In conference House and Senate agree on one version of a bill.', ['find:conference', 'See the bills that wait for it']],
  [/^(file|filed|filing)$/, 'To file testimony is to hand it in on the Capitol’s website.'],
  [/^(stops?|stopped|dead|dies)$/, 'A bill that is not through its committee by a deadline stops for the year.', ['find:deadlines', 'See which bills need a hearing by when']],
];
