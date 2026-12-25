// My Plan, the practice copy only (R-443). This file and the practice copy are public, so nothing in here is HIPHI's own: the ideas, the steps, the goals and their
// numbers are made up for trying the page. The real list is read from the database, behind the sign-in, and never belongs in this repo.
// The shape is the one the database gives: ideas (stage g, r or e; front: one of the first six; builds: a goal's key), goals, and the one thing done every time.
const how = (time, when, bring, steps, say, done, more, who, expect) => ({ time, when, bring, steps, say, done, deep: more ? [more] : [], ...(who && { who, expect }) });
// They read the way real organizing does, in general terms: who to ask, how many, by when, and what a good day looks like. The places and the numbers are made up.
const SAMPLE = 'This is a sample idea, for trying the page. Its numbers are made up.';
const idea = (id, stage, front, title, short, builds, h) => ({ id, stage, front, active: true, title, short, builds, how: h });
/** ideas that stand under a heading once "See more" is open: the heading travels with the steps, as it does in the database */
const under = (group, l) => l.map(i => ({ ...i, how: { ...i.how, group } }));
// The made-up coordinators' plans, for whoever reads them as an admin: an idea and a number, or an idea of their own. One long, one short, some with nothing.
const own = (own_stage, own_title, own_builds, amount) => ({ own_stage, own_title, own_builds, amount });
const THEIRS = [
  [['G1', '2 a month'], ['G2', ''], own('g', 'Talk with my hula sisters', 'leaders', 'once a month'), ['E1', '1 a week']],
  [['G3', 'one Saturday'], ['R1', '5 people'], ['R2', ''], ['E2', 'before each hearing']],
  [],
  [['G4', 'every Tuesday'], own('e', 'Drive the aunties from the senior center to the Capitol and home again', 'testifiers', 'whenever there is a hearing')],
  [['G1', ''], ['G2', '1 a month'], ['G3', ''], ['G4', '3 a month'], ['R1', '10 people'], ['R3', ''], ['R4', 'weekly'], ['E1', ''], ['E3', '2 a month']],
  [['R2', 'on Fridays']],
  [],
  [['G2', '1 a month'], ['E4', '']],
  [],
  [],
  [own('r', 'Sit down with every volunteer who signed up at the harvest festival and ask what they want', 'leaders', 'two afternoons a week until all are done')],
  [['G1', '1 a week'], ['G2', '1 a month'], ['G3', 'twice'], ['G4', '2 a week'], ['G5', ''], ['G6', '1 a month'], ['R1', '3 people'], ['R2', 'monthly'], ['R3', ''], ['R4', 'weekly'], ['E1', ''], ['E2', 'each hearing'], ['E3', ''], ['E4', '1 a month'], own('e', 'Save seats in the gallery', '', '')],
  [],
  [['R4', '']],
];
// how much of it they have picked for the next month, so that a list with all kinds of gaps can be seen: most are at it, and six have not begun
const BEGUN = [4, 2, 0, 1, 5, 0, 0, 2, 0, 0, 1, 15, 0, 1];
/** what the coordinator at this place in the list picked, for this month and the next */
export const theirs = (month, at) => {
  const next = `${+month.slice(5, 7) === 12 ? +month.slice(0, 4) + 1 : month.slice(0, 4)}-${String(+month.slice(5, 7) % 12 + 1).padStart(2, '0')}-01`, row = (m, x) => ({ id: `${m}:${at}:${x[0] || 'own'}`, month: m, idea_id: null, own_stage: null, own_title: null, own_builds: null, removed_at: null, created_at: '', ...Array.isArray(x) ? { idea_id: x[0], amount: x[1] } : x });
  const l = THEIRS[at] || []; return [...l.map(x => row(month, x)), ...l.slice(0, BEGUN[at] || 0).map(x => row(next, x))];
};
// A few of their picks have a day, so that an admin can see how dates read. All made up: the place in the list, the idea, the day, the hours and where.
const DATED = [[0, 'G1', 'sat', '09:00', '12:00', 'A made-up library'], [0, 'E1', 22, '11:30', '13:00', ''], [1, 'G3', 'sat', '08:00', '14:00', 'A sample craft fair'], [4, 'G1', 8, '10:00', '', ''], [4, 'R1', 23, '17:30', '19:00', 'A made-up hall']];
/** the dates of the person at this place in the list, for this month and the next. 'sat': the month's first Saturday */
export const theirDates = (month, at) => {
  const next = `${+month.slice(5, 7) === 12 ? +month.slice(0, 4) + 1 : month.slice(0, 4)}-${String(+month.slice(5, 7) % 12 + 1).padStart(2, '0')}-01`, mine = theirs(month, at);
  return [month, next].flatMap(m => DATED.filter(d => d[0] === at && mine.some(r => r.month === m && r.idea_id === d[1])).map(([, idea, day, from, to, place]) => {
    const sat = 7 - new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1)).getUTCDay(), n = day === 'sat' ? sat : day;
    return { id: `${m}:${at}:${idea}:date`, pick_id: `${m}:${at}:${idea}`, on: `${m.slice(0, 8)}${String(n).padStart(2, '0')}`, from, to, place, removed_at: null, created_at: '' };
  }));
};
export const PLAN = {
  must: { title: 'Welcome sign-ups fast', line: 'Say aloha while they still remember you.' },
  goals: [
    { key: 'sign-ups', name: 'Sign-ups', short: '100 sign-ups', full: '100 sample sign-ups' },
    { key: 'testifiers', name: 'Testifiers', short: '20 testifiers', full: '20 people who testify' },
    { key: 'leaders', name: 'Leaders', short: '5 leaders', full: '5 people who lead' },
    { key: 'legislators', name: 'Legislators', short: '3 legislators', full: '3 legislators met' },
    { key: 'partners', name: 'Partners', short: '4 partners', full: '4 groups beside us' },
  ],
  ideas: [
    idea('G1', 'g', true, 'Speak at a library book club', 'Five minutes and a card.', 'sign-ups', how('1 hour', 'At their next meeting', 'A card and a pen for each person', ['Ask the person who runs it for five minutes.', 'Tell one short story, then hand each person a card.', 'Wait while they fill it in. Call each one within two days.'], 'I have a card for each of you. Would you fill it in with me now?', 'About half the room filled in a card.', SAMPLE, 'Whoever runs the club, then the readers in the room.', 'Some will say no. Most say yes to somebody sitting beside them.')),
    idea('G2', 'g', true, 'Ask a canoe club for ten minutes', 'A whole crew at once.', 'sign-ups', how('2 hours', 'After practice, two weeks from now', 'Cold water and 20 cards', ['Call the coach and agree on a day.', 'Ask one paddler to say why they care, before you speak.', 'Ask everyone to fill in a card before they go home.'], 'Your coach gave me ten minutes. May I ask you for one thing?', 'You have ten cards, and the coach would have you back.', SAMPLE, 'The coach first, then the paddlers.', 'A crew that hears it from one of its own.')),
    idea('G3', 'g', true, 'Sign people up at a craft fair', 'One shift, forty hellos.', 'sign-ups', how('Half a day', 'The first Saturday of the month', 'Two clipboards and a friend', ['Stand in front of the table, one of you on each side.', 'Say hello first, and ask one question.', 'Ask for their name and number before they walk on.'], 'Do you live around here? What would you change?', 'You talked with forty people and ten signed up.', SAMPLE, 'Anyone who slows down, and friends who come in pairs.', 'Four hellos for each card. That is a good day.')),
    idea('G4', 'g', true, 'Have coffee with a neighborhood leader', 'Get asked to their group.', 'partners', how('45 minutes', 'This week', 'Three questions', ['Pick one person others listen to.', 'Ask what their neighbors talk about most.', 'Ask to come to their next gathering, and agree on the day.'], 'Who else should I meet, and would you bring me along?', 'You have a day to meet their group.', SAMPLE, 'One person others go to for advice.', 'No cards yet. This is how the next room opens.')),
    idea('G5', 'g', true, 'Ask five friends to bring a friend', 'Five calls, five names.', 'sign-ups', how('30 minutes', 'By Friday', 'Five names on paper', ['Call, do not text.', 'Ask each one for one person, by name.', 'Agree on the day they will bring them.'], 'Who is one person you would bring on Saturday?', 'Three of the five said a name and a day.', SAMPLE, 'Five people who said yes to you before.', 'Two will not pick up. Try them again on Sunday.')),
    idea('G6', 'g', true, 'Sit with a sewing circle', 'Talk while hands are busy.', 'sign-ups', how('2 hours', 'Their next meeting', 'Something to mend and 10 cards', ['Ask the host if you may come and talk for ten minutes.', 'Ask what they worry about for their grandchildren.', 'Ask each person to fill in a card before the tea.'], 'What do you wish somebody would do about it?', 'Everybody was asked, and half signed up.', SAMPLE, 'The host, then each person at the table.', 'A slow start, and long talks once hands are busy.')),
    idea('G7', 'g', false, 'Walk a night market with a friend', 'Two clipboards, one hour.', 'sign-ups', how('1 hour', 'The next night market', 'Two clipboards and comfortable shoes', ['Start with the people who sell, before it is busy.', 'Ask one question and listen.', 'Ask for their name and number, then keep walking.'], 'What would make this town better for your kids?', 'You talked with twenty people and five signed up.', SAMPLE)),
    idea('G8', 'g', false, 'Join a beach clean-up', 'Help first, then ask.', 'partners', how('3 hours', 'Next Saturday', 'Gloves', ['Sign up as a helper and come early.', 'Work beside the host.', 'Ask for five minutes with the helpers at their next one.'], 'May I say a few words to your helpers next time?', 'You have a date with the host.', SAMPLE)),
    ...under('Groups that meet every week', [
      idea('G9', 'g', false, 'Visit an ukulele class at the break', 'Ten people, five minutes.', 'sign-ups', how('1 hour', 'Their next class', 'A pen and 10 cards', ['Ask the teacher a week before.', 'Say one sentence about why you came.', 'Ask each person to fill in a card before the music starts.'], 'May I ask you for one minute before you play?', 'Five of the ten filled in a card.', SAMPLE)),
      idea('G10', 'g', false, 'Speak after choir practice', 'Ask the director first.', 'partners', how('1 hour', 'A practice night', '15 cards', ['Call the director and ask for five minutes.', 'Bring somebody who sings with them.', 'Agree on when you will come back.'], 'Your friend asked me to come. May I tell you why?', 'You have eight cards and a day to come back.', SAMPLE)),
      idea('G11', 'g', false, 'Talk with a bowling league', 'Between two games.', 'sign-ups', how('2 hours', 'League night', 'Two clipboards', ['Ask the organizer which night is best.', 'Go from lane to lane, two of you.', 'Ask each team for one name.'], 'Who on your team always speaks up?', 'One name from each of six teams.', SAMPLE)),
    ]),
    ...under('Out and about', [
      idea('G12', 'g', false, 'Greet parents at a soccer game', 'Twenty hellos on the sideline.', 'sign-ups', how('2 hours', 'Saturday morning', 'A clipboard and oranges', ['Ask the coach before the game.', 'Walk the sideline, one parent at a time.', 'Ask for a name and a number.'], 'Which one is yours? What do you want for them?', 'You met twenty parents and six signed up.', SAMPLE)),
      idea('G13', 'g', false, 'Stand at the farmers market gate', 'Everybody walks past you.', 'sign-ups', how('2 hours', 'The next market day', 'Two clipboards', ['Ask the market first.', 'Two of you, one on each side of the gate.', 'One question, then the card.'], 'Good morning. May I ask you one question?', 'You talked with thirty people and eight signed up.', SAMPLE)),
      idea('G14', 'g', false, 'Bring coffee to a bus stop', 'They have ten minutes anyway.', 'sign-ups', how('1 hour', 'A weekday at 6:30 AM', 'Coffee and cups', ['Go on the same day each week.', 'Pour first, ask second.', 'Learn three names each time.'], 'Long day ahead? What would make it easier?', 'You know three names, and they know yours.', SAMPLE)),
    ]),
    idea('R1', 'r', true, 'Host a potluck', 'Each guest takes one job.', 'leaders', how('An evening', 'Two weeks from now', 'Name tags and a list of small jobs', ['Call each new person and ask them to come.', 'Ask everybody to say why they came.', 'Before they go, ask each one to take one job with a date.'], 'Which of these would you like to do, and by when?', 'Ten came, and six took a job.', SAMPLE)),
    idea('R2', 'r', true, 'Hold a practice night', 'Say it out loud twice.', 'testifiers', how('1 hour', 'The week before a hearing', 'A timer', ['Ask four people by name.', 'Two minutes each, then one thing that was good.', 'Everyone goes a second time.'], 'There is no wrong way to say it. Who goes first?', 'Four people spoke twice.', SAMPLE)),
    idea('R3', 'r', true, 'Write three sentences together', 'Their story, their words.', 'testifiers', how('20 minutes', 'Within a week of meeting them', 'Paper and a pen', ['Ask what happened, and write down their words.', 'Read it back to them.', 'Ask if they would say it at a hearing.'], 'That is it. You just wrote it.', 'They have three sentences and said yes or no.', SAMPLE)),
    idea('R4', 'r', true, 'Take a walk with someone new', 'Ask what they would lead.', 'leaders', how('30 minutes', 'Within two weeks of meeting them', 'Water', ['Ask one person who came twice.', 'Ask what people come to them for.', 'Ask them to run one small thing, with a date.'], 'I think you would be good at this. Would you try it once?', 'They said yes to one thing with a date.', SAMPLE)),
    idea('R5', 'r', true, 'Explain how a bill becomes a law', 'One page, ten minutes.', 'testifiers', how('20 minutes', 'At your next meeting', 'One page each', ['Draw it on paper.', 'Ask somebody to explain it back.', 'Agree on a day to watch a hearing together.'], 'Where on this page can we still change it?', 'Two people explained it back to you.', SAMPLE)),
    idea('R6', 'r', true, 'Give two people a small project', 'They plan it, you help.', 'leaders', how('A month', 'Start this week', 'One page to write on', ['Ask two people who get along.', 'Let them choose what and when.', 'Call each of them once a week.'], 'It is yours. What do you need from me?', 'They did it without you.', SAMPLE)),
    idea('R7', 'r', false, 'Tour the Capitol', 'Bring five first-timers.', 'testifiers', how('2 hours', 'A quiet week', 'Bus fare', ['Ask five people who have never been.', 'Find the hearing rooms and sit in one.', 'Ask each one which day they will come back.'], 'This is your building too. When will you come back?', 'Five people know where to go, and when.', SAMPLE)),
    idea('R8', 'r', false, 'Have lunch with a partner group', 'Pick one day together.', 'partners', how('1 hour', 'This month', 'Your calendar', ['Ask the person who decides.', 'Ask what they need this year.', 'Pick one day for something you do together.'], 'What could we do together that neither of us can do alone?', 'There is a day in both calendars.', SAMPLE)),
    ...under('One person at a time', [
      idea('R9', 'r', false, 'Call the day after they came', 'Ask how it was.', 'leaders', how('10 minutes', 'The next day', 'Your notes', ['Ask what they liked, and what was strange.', 'Ask them to come again, with a date.', 'Write down what they said.'], 'I kept thinking about what you said. Will you come on Tuesday?', 'They said yes to a day.', SAMPLE)),
      idea('R10', 'r', false, 'Pair a new person with a regular', 'Nobody comes alone twice.', 'leaders', how('15 minutes', 'Before their second time', 'Two phone numbers', ['Ask the regular first.', 'Introduce them by name.', 'Ask both how it went.'], 'You two should sit together. You are from the same town.', 'They came together.', SAMPLE)),
      idea('R11', 'r', false, 'Ask one person to run the door', 'A small job they can own.', 'leaders', how('10 minutes', 'A week before you meet', 'A list of names', ['Ask by name, not to the whole room.', 'Show them once.', 'Let them do it their way.'], 'You are good with people. Will you greet everyone on Tuesday?', 'They did it, and will do it again.', SAMPLE)),
    ]),
    ...under('A few people at once', [
      idea('R12', 'r', false, 'Read a bill at a kitchen table', 'One page, four people.', 'testifiers', how('1 hour', 'The week it is introduced', 'Four copies and a pen', ['Ask four people by name.', 'Read it out loud, one part each.', 'Ask what it would change for them.'], 'What does this sentence mean for your street?', 'Each person said what it means for them.', SAMPLE)),
      idea('R13', 'r', false, 'Hold a question hour', 'They ask, you listen.', 'testifiers', how('1 hour', 'The same evening each month', 'A list for what you cannot answer', ['Tell people a week before.', 'Write down each question.', 'Call back with the answers within three days.'], 'I do not know. I will find out and call you.', 'Everybody who asked got a call.', SAMPLE)),
      idea('R14', 'r', false, 'Cook the night before a hearing', 'Talk it through over dinner.', 'testifiers', how('2 hours', 'The night before', 'Rice and something for it', ['Ask everyone who will speak.', 'Each one says their first sentence out loud.', 'Agree on where and when to meet.'], 'What is the first thing you will say?', 'Everybody knows their first sentence.', SAMPLE)),
    ]),
    idea('E1', 'e', true, 'Write testimony over lunch', 'Send it before you leave.', 'testifiers', how('1 hour', 'Two days before the hearing', 'Laptops and one example', ['Ask eight people by name.', 'Read one example out loud.', 'Everybody sends theirs before the plates are cleared.'], 'Three sentences are plenty. Let us send yours now.', 'Six people pressed send.', SAMPLE)),
    idea('E2', 'e', true, 'Ride together to a hearing', 'Ask three people by name.', 'testifiers', how('Half a day', 'The day of a hearing', 'A full tank', ['Call three people the day it is posted.', 'Agree on the corner and the time.', 'Call again the night before.'], 'I have a seat for you. May I pick you up at eight?', 'Four of you were in the room.', SAMPLE)),
    idea('E3', 'e', true, 'Phone ten people about a bill', 'Ask each for one sentence.', 'testifiers', how('1 hour', 'The day a hearing is posted', 'Ten names and the bill number', ['Start with people who said yes before.', 'Say why you care, then ask.', 'Stay on the phone while they send it.'], 'Would you send one sentence with me right now?', 'Four of the ten sent a sentence.', SAMPLE)),
    idea('E4', 'e', true, 'Visit a legislator’s office', 'Bring two who live there.', 'legislators', how('30 minutes', 'A week from now', 'One page with one ask', ['Call for a time.', 'Agree on who says what.', 'Ask for one thing, and when they will answer.'], 'We live in your district. Can we count on you for this?', 'You know the answer, or the day it comes.', SAMPLE)),
    idea('E5', 'e', true, 'Send a thank-you card', 'Signed by three who spoke.', 'legislators', how('10 minutes', 'The day after a vote', 'A card and a stamp', ['Ask three people who spoke to sign it.', 'Say what the vote will change.', 'Mail it the same day.'], 'Mahalo. Here is what your vote changes for us.', 'The card is in the mail.', SAMPLE)),
    idea('E6', 'e', true, 'Ask a group to speak up', 'Their name, by Friday.', 'partners', how('1 week', 'A week before a hearing', 'A draft they can change', ['Call the person who decides.', 'Leave a draft, and agree on a day.', 'Call on that day.'], 'Would your group put its name to this by Friday?', 'Their page was sent on time.', SAMPLE)),
    idea('E7', 'e', false, 'Record a short video', 'One person, one reason.', 'testifiers', how('30 minutes', 'The week before a vote', 'A phone', ['Ask somebody whose story it is.', 'Ask one question and let them talk.', 'Ask who they will send it to.'], 'Tell me the way you would tell your auntie.', 'They sent it to five people.', SAMPLE)),
    idea('E8', 'e', false, 'Bring snacks to a hearing', 'Fed people stay to speak.', 'testifiers', how('1 hour', 'The day of a hearing', 'Fruit and water', ['Ask how many are coming, and pack one more.', 'Sit with whoever is there for the first time.', 'Ask each one when they will come again.'], 'Have you eaten? You are up soon.', 'Nobody left before they spoke.', SAMPLE)),
  ],
};
// Four made-up people a coordinator signed up, one at each step, for the practice copy's Sign-ups. The numbers are 555 ones, which reach nobody. today: 'YYYY-MM-DD', and the days are counted back from it
export const people = today => {
  const ago = n => new Date(Date.parse(`${today}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
  return [['Kimo Sample', '01', 2, 'A made-up craft fair', true, true], ['Lani Example', '02', 9, 'A made-up library', true, false, 8], ['Keoni Madeup', '03', 16, 'A sample canoe club', false, true, 15, 6], ['Noe Pretend', '04', 30, 'A made-up night market', false, false, 29, 20, 12]]
    .map(([name, n, met, where, ok_call, ok_text, w, i, c]) => ({ id: `sample-person-${n}`, name, phone: `+180855501${n}`, email: '', zip: '96700', met: where, signed_on: ago(met), ok_call, ok_text, ok_email: false,
      welcomed_on: w ? ago(w) : '', invited_on: i ? ago(i) : '', invited_to: i ? 'A sample potluck' : '', came_on: c ? ago(c) : '', note: '', removed_at: null, created_at: `${ago(met)}T20:00:00.000Z` }));
};
