// Next Up: help. How to do the few things there are, this year's dates on a line, each with what it means, then the words that have no day of their own.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { S } from '../staff6/data.js';
const { esc, line } = K;
// [word, what it means, which of the session's deadlines it is]
const TERMS = [['Crossover', 'The day a bill must leave the chamber it started in, or it stops for the year.', 'first_crossover'], ['Lateral', 'The day a bill must reach its last committee.', 'lateral'], ['Triple filing', 'The day a bill with three committees must have cleared the first.', 'triple'],
  ['Decking', 'The day a bill must be through its last committee, with its final wording printed for the vote.', 'decking'], ['Cross back', 'The day a bill must leave the second chamber and go back to the one it started in.', 'second_crossover'], ['Conference', 'House and Senate members meet to agree on one version.', 'final_decking'],
  ['Late testimony', 'Testimony sent after the deadline. It is often accepted until the hearing starts.'], ['Second look', 'Someone’s first testimony on a bill is read by a second person before it is filed.'], ['Monitor', 'We watch the bill and write no letter.'], ['Lead', 'The person who writes the letters for a bill and asks for its hearings.'],
  ['Deferred', 'The committee set the bill aside. That almost always ends it for the year.'], ['Decision making', 'A later meeting where a committee votes on bills it has already heard. It still takes testimony.'], ['HD1, SD1, CD1', 'Versions of a bill: the first House draft, the first Senate draft, the conference draft.'], ['Sine die', 'The last day of the session.', 'sine_die']];
const kin = (id, k) => k === id || (k === 'lateral' && /lateral/.test(id)) || (k === 'triple' && /triple/.test(id)) || (k === 'decking' && /decking/.test(id) && id !== 'final_decking');
const dates = () => { const l = M.allGates().map(g => ({ t: g.t, name: g.name, id: g.id, also: g.last && g.last !== g.t ? (/triple/.test(g.id) ? `In the Senate, ${M.date(g.last)}.` : g.id === 'final_decking' ? `Money bills have until ${M.date(g.last)}.` : `The last of them, ${M.date(g.last)}.`) : '' })), y = M.state().year, c = (S.sessionCal || []).filter(x => x.session_year >= y); c.forEach(x => { const at = d => M.toT(`${d}T22:00:00Z`); if (x.opening_day) l.push({ t: at(x.opening_day), name: x.session_year > y || M.season().over ? 'The Legislature opens' : 'Opening day', id: 'opens' }); if (x.sine_die && x.session_year === y) l.push({ t: at(x.sine_die), name: 'Sine die', id: 'sine_die' }); }); return l.sort((a, b) => a.t - b.t); };
const whenOf = k => { const d = dates().filter(x => kin(x.id, k)), n = d.find(x => x.t >= M.now()) || d[d.length - 1]; return !n ? '' : n.t >= M.now() ? `Next: ${M.date(n.t)}` : `This year: ${M.date(n.t)}`; };
APP.words = TERMS.map(([w, m, k]) => [w, m, k || '']); APP.wordWhen = w => { const t = TERMS.find(x => x[0] === w); return t && t[2] ? whenOf(t[2]) : ''; };

const HOW = () => [
  ['Write a letter and get it filed', ['Next Up shows <b>Write the letter</b> as soon as a hearing is set for a bill you lead.', 'Press <b>Make the letter</b>, then <b>Open the letter</b>. It opens in Google Docs with the bill and the committee filled in. The words are yours.', `Press <b>Send to ${esc(M.approver(null).replace('an approver', 'an approver'))}</b>. When it is approved it comes back to you as <b>File it</b>.`, 'Press <b>File at the Capitol</b>, file it there with your own Capitol account, then press <b>Mark as filed</b>.']],
  ['Hand something to somebody else', [M.can.give ? 'On the job, press <b>Give to someone</b> and choose who.' : 'A letter goes with its bill. On the job, press <b>Hand over the bill</b> and choose who leads it from now on.', 'If a bill has no lead, open it and press <b>Lead this bill</b>.']],
  ['Ask a chair for a hearing', ['Next Up shows <b>Ask for a hearing</b> when a bill’s last day is near. <b>Ahead</b> lists them all.', 'The email is written for you and opens in your own mail. Change what you like and send it.', 'Then press <b>Mark as asked</b>. When the chair answers, write it on the bill, under <b>Talks with legislators</b>.']],
  ['See how one bill is doing', ['Search its number or a word from its name. Its panel says where it is, whose turn it is and by when.']],
  ['Take something back', ['<b>Undo</b> is on the line that says what you did. It says so when something cannot be taken back.']],
];
function help(word) {
  const used = new Set(), at = w => word && word === w ? ' class="p-here" tabindex="-1"' : '', said = word && TERMS.find(w => w[0] === word), near = said && said[2] ? whenOf(said[2]) : '';
  const stops = dates().map(s => { const w = TERMS.find(x => x[2] && kin(s.id, x[2])), first = w && !used.has(w[0]); if (w) used.add(w[0]); return { ...s, w: first ? w : null }; }); const i = stops.findIndex(s => s.t >= M.now()); stops.splice(i < 0 ? stops.length : i, 0, { now: true });
  return { title: said ? esc(said[0]) : 'Help', tone: 'sea', sub: said ? `<span class="p-when">${esc(said[1])}</span>${near ? `<br>${esc(near)}` : ''}` : '', after: said ? K.fit(['t7', 't6'], 1) : null,
    html: `${said ? '' : `<div class="p-folds p-how">${HOW().map(([t, l], k) => K.fold('how:' + k, t, () => `<ol>${l.map(x => `<li>${x}</li>`).join('')}</ol>`)).join('')}</div>`}<h2 class="p-h">This session’s dates</h2><ol class="p-dates">${stops.map(s => s.now ? `<li class="now" style="--gap:10px"><i></i><b>Today</b><div><b>${M.date(M.now())}</b></div></li>` : `<li class="${s.t < M.now() ? 'gone' : ''}" style="--gap:10px"><i>${s.t < M.now() ? line('tick', 18, 4) : ''}</i><b class="nb">${esc(M.date(s.t))}</b><div${at(s.w && s.w[0])}><b>${esc(s.name)}</b>${s.w && s.w[0] !== word ? `<p>${esc(s.w[1])}</p>` : ''}${s.also ? `<p>${esc(s.also)}</p>` : ''}</div></li>`).join('')}</ol>
      <h2 class="p-h">Capitol words</h2><dl class="p-words">${TERMS.filter(w => !used.has(w[0])).map(w => `<div${at(w[0])}><dt>${esc(w[0])}</dt><dd>${esc(w[1])}</dd></div>`).join('')}</dl>` };
}
K.place('help', () => help()); K.place('word', help);
