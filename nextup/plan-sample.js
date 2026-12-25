// My Plan, the practice copy only (R-443). This file and the practice copy are public, so nothing in here is HIPHI's own: the ideas, the steps, the goals and their
// numbers are made up for trying the page. The real list is read from the database, behind the sign-in, and never belongs in this repo.
// The shape is the one the database gives: ideas (stage g, r or e; front: one of the first six; builds: a goal's key), goals, and the one thing done every time.
const how = (time, when, bring, steps, say, done, more) => ({ time, when, bring, steps, say, done, deep: more ? [more] : [] });
const SAMPLE = 'This is a sample idea, for trying the page.';
const idea = (id, stage, front, title, short, builds, h) => ({ id, stage, front, active: true, title, short, builds, how: h });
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
    idea('G1', 'g', true, 'Say hello at the library', 'A short talk and a sign-up sheet.', 'sign-ups', how('1 hour', 'Any weekday', 'A pen and a sheet of paper', ['Ask the librarian for a quiet corner.', 'Say who you are in one sentence.', 'Pass the sheet around.'], 'Aloha, I live nearby. May I tell you one thing I care about?', 'Three people wrote their names.', SAMPLE)),
    idea('G2', 'g', true, 'Visit a canoe club', 'Meet the crew after practice.', 'sign-ups', how('2 hours', 'After practice', 'Cold water to share', ['Call the club first.', 'Stay for the clean-up.', 'Ask who would like to hear more.'], 'Mahalo for having me. What does your crew care about?', 'You know two names by heart.', SAMPLE)),
    idea('G3', 'g', true, 'Set up at a craft fair', 'One table, one afternoon.', 'sign-ups', how('Half a day', 'A weekend', 'A table, a cloth and tape', ['Reserve a table.', 'Ask a friend to come along.', 'Stand in front of the table, not behind it.'], 'Do you live around here?', 'The table is packed up and the sheet is full.', SAMPLE)),
    idea('G4', 'g', true, 'Have coffee with a neighborhood leader', 'Two cups and a few questions.', 'partners', how('45 minutes', 'Any morning', 'Good questions', ['Pick one person.', 'Ask more than you tell.', 'Agree on when you will talk again.'], 'What would you change on your street?', 'You have a second date to meet.', SAMPLE)),
    idea('G5', 'g', true, 'Ask five friends to bring a friend', 'Start with people you know.', 'sign-ups', how('30 minutes', 'This week', 'Your phone', ['Write down five names.', 'Call, do not text.', 'Say thank you twice.'], 'Who do you know that would enjoy this?', 'Ten people came.', SAMPLE)),
    idea('G6', 'g', true, 'Put up a flyer', 'At a laundromat or a gym.', 'sign-ups', how('1 hour', 'Once a month', 'Ten flyers and tape', ['Ask before you hang it.', 'Put it at eye level.', 'Take it down when it is old.'], 'May I leave this here for a month?', 'Ten flyers are up.', SAMPLE)),
    idea('G7', 'g', false, 'Stop by a night market', 'Walk around and talk story.', 'sign-ups', how('2 hours', 'A Friday night', 'Comfortable shoes', ['Go early.', 'Talk to the people who sell.', 'Come back next time.'], 'How is your night going?', 'You talked with ten people.', SAMPLE)),
    idea('G8', 'g', false, 'Join a beach clean-up', 'Help first, talk after.', 'partners', how('3 hours', 'A Saturday', 'Gloves', ['Sign up as a helper.', 'Work beside someone new.', 'Meet the host at the end.'], 'What brought you out today?', 'The beach is clean and you met the host.', SAMPLE)),
    idea('R1', 'r', true, 'Host a potluck', 'New people meet over food.', 'leaders', how('An evening', 'Once a month', 'One dish and name tags', ['Choose a place with shade.', 'Ask each person to bring one thing.', 'Let someone else say the welcome.'], 'Come hungry and bring a story.', 'Everyone met someone new.', SAMPLE)),
    idea('R2', 'r', true, 'Hold a practice night', 'Try speaking in front of friends.', 'testifiers', how('1 hour', 'Any evening', 'A timer', ['Sit in a circle.', 'Two minutes each.', 'Clap for everyone.'], 'There is no wrong way to say it.', 'Everyone spoke once.', SAMPLE)),
    idea('R3', 'r', true, 'Write a postcard together', 'Ten minutes, one message.', 'testifiers', how('10 minutes', 'At any meeting', 'Postcards and stamps', ['Hand out the cards.', 'Read one aloud.', 'Mail them the same day.'], 'Write it the way you would say it.', 'The cards are in the mail.', SAMPLE)),
    idea('R4', 'r', true, 'Take a walk with someone new', 'One person, one short walk.', 'leaders', how('30 minutes', 'Any afternoon', 'Water', ['Ask one person.', 'Walk somewhere they like.', 'Ask what they are good at.'], 'What do people ask you for help with?', 'You know what they would enjoy doing.', SAMPLE)),
    idea('R5', 'r', true, 'Explain how a bill becomes a law', 'One page and a few questions.', 'testifiers', how('20 minutes', 'Before the session', 'One page each', ['Draw it on paper.', 'Stop for questions.', 'Send them home with the page.'], 'It is less strange than it looks.', 'Someone explained it back to you.', SAMPLE)),
    idea('R6', 'r', true, 'Give two people a small project', 'They plan it, you help.', 'leaders', how('A month', 'Any time', 'Trust', ['Pick two people who get along.', 'Let them choose the project.', 'Check in once a week.'], 'It is yours. Call me if you get stuck.', 'They did it without you.', SAMPLE)),
    idea('R7', 'r', false, 'Tour the Capitol', 'See the rooms before the day.', 'testifiers', how('2 hours', 'A quiet week', 'Bus fare', ['Meet at the steps.', 'Find the hearing rooms.', 'Eat lunch together.'], 'This is your building too.', 'Everyone knows where to sit.', SAMPLE)),
    idea('R8', 'r', false, 'Have lunch with a partner group', 'Swap news and plans.', 'partners', how('1 hour', 'Once a season', 'Something to share', ['Invite one group.', 'Ask about their year.', 'Find one date that suits both.'], 'What are you working on?', 'You share one date.', SAMPLE)),
    idea('E1', 'e', true, 'Write testimony over lunch', 'Bring your own sandwich.', 'testifiers', how('1 hour', 'A hearing week', 'Laptops and chargers', ['Reserve a room.', 'Show one example.', 'Send it before you leave.'], 'Three sentences are plenty.', 'Everyone pressed send.', SAMPLE)),
    idea('E2', 'e', true, 'Ride together to a hearing', 'One car, four voices.', 'testifiers', how('Half a day', 'The day of a hearing', 'A full tank', ['Agree on a corner to meet.', 'Leave early.', 'Sit together.'], 'I have three seats left.', 'Four people were in the room.', SAMPLE)),
    idea('E3', 'e', true, 'Phone a friend about a bill', 'One bill, one call.', 'testifiers', how('10 minutes', 'When a hearing is set', 'The bill number', ['Choose one bill.', 'Say why it matters to you.', 'Ask them to write one line.'], 'Do you have two minutes for something I care about?', 'Your friend wrote one line.', SAMPLE)),
    idea('E4', 'e', true, 'Visit a legislator’s office', 'Say hello and leave a note.', 'legislators', how('30 minutes', 'Any weekday', 'A short note', ['Call to say you are coming.', 'Keep it short.', 'Leave the note, even if nobody is in.'], 'We live in your district and wanted to say hello.', 'They know your name.', SAMPLE)),
    idea('E5', 'e', true, 'Send a thank-you card', 'After a good vote.', 'legislators', how('10 minutes', 'After a vote', 'A card and a stamp', ['Say what they did.', 'Say what it means to you.', 'Sign it by hand.'], 'Mahalo for your vote.', 'The card is in the mail.', SAMPLE)),
    idea('E6', 'e', true, 'Ask a group to speak up', 'One page with their name on it.', 'partners', how('1 week', 'Before a hearing', 'A draft they can change', ['Ask who decides.', 'Give them a week.', 'Thank them in public.'], 'Would your group put its name to this?', 'Their name is on it.', SAMPLE)),
    idea('E7', 'e', false, 'Record a short video', 'Thirty seconds, one reason.', 'testifiers', how('30 minutes', 'Any time', 'A phone', ['Find good light.', 'Say one thing.', 'Keep the first take.'], 'Tell me like you would tell your auntie.', 'One video is saved.', SAMPLE)),
    idea('E8', 'e', false, 'Bring snacks to a hearing', 'It is a long wait.', 'testifiers', how('1 hour', 'The day of a hearing', 'Fruit and water', ['Ask how many are coming.', 'Pack one more.', 'Share with the row behind you.'], 'Have you eaten?', 'Nobody left early.', SAMPLE)),
  ],
};
// Four made-up people a coordinator signed up, one at each step, for the practice copy's Sign-ups. The numbers are 555 ones, which reach nobody. today: 'YYYY-MM-DD', and the days are counted back from it
export const people = today => {
  const ago = n => new Date(Date.parse(`${today}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
  return [['Kimo Sample', '01', 2, 'A made-up craft fair', true, true], ['Lani Example', '02', 9, 'A made-up library', true, false, 8], ['Keoni Madeup', '03', 16, 'A sample canoe club', false, true, 15, 6], ['Noe Pretend', '04', 30, 'A made-up night market', false, false, 29, 20, 12]]
    .map(([name, n, met, where, ok_call, ok_text, w, i, c]) => ({ id: `sample-person-${n}`, name, phone: `+180855501${n}`, email: '', zip: '96700', met: where, signed_on: ago(met), ok_call, ok_text, ok_email: false,
      welcomed_on: w ? ago(w) : '', invited_on: i ? ago(i) : '', invited_to: i ? 'A sample potluck' : '', came_on: c ? ago(c) : '', note: '', removed_at: null, created_at: `${ago(met)}T20:00:00.000Z` }));
};
