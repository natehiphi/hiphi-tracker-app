// Next Up 2: a reminder to a teammate (R-451, SHAPE.md "Nudge"): the words and where they go, then Send. After that everybody sees who sent it and when, for two hours (NUDGE in count.js),
// and nobody sends a second one meanwhile. The words, the message and its Undo are act.js's.
import * as M from './m.js';
import * as A from './act.js';
import * as C from './count.js';
import * as U from './ui.js';
import * as AWAY from './awayui.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
const { esc, does } = K;

/** who can be reminded of a job: whoever has it, but not me, and nobody who is away */
export const reachable = j => j && !M.has(j) ? M.others(j).filter(p => !M.isAway(M.idOf(p))) : [];
/** button(j): Nudge with the name on it, or who has reminded them already. '' when there is nobody to remind. who: whose row it stands on, when several have the job */
export const button = (j, who) => {
  const l = reachable(j), p = who ? l.find(x => x === who) : l.find(x => C.nudged(j, x)) || l[0]; if (!p) return '';
  return U.nudge(j, p, true);      // on a phone the name stands in the row already (picture.css)
};
// On a bill's page and in its panel, as high as the buttons beside it. Late, or in the last two hours, it is the thing to do: the dark button. Before that a teammate's job has none.
const hot = j => K.isLate(j) || j.cap - M.now() <= C.HOURS;
K.nudge = j => !M.dueNow(j) ? '' : hot(j) ? button(j).replace('btn second small u-small', 'btn main small') : button(j).replace('btn second small u-small', 'btn second small');
// The first of several is chosen; another is one press away. What they were told lately is said here too, so nobody is reminded twice.
U.panel('nudge', a => {
  const [id, p = '', gave] = String(a || '').split('|'), j = M.job(id) || M.anyJob(id); if (!j) return { title: 'This is done', html: '<p>Somebody has finished it since. There is nothing to remind anybody of.</p>' };
  if (M.has(j)) return { title: 'This is with you now', html: `<button type="button" class="btn main" ${does('job', j.id)}>Open it${K.line('next', 28)}</button>` };
  const l = reachable(j), who = l.includes(p) ? p : l[0], r = who && C.nudged(j, who), more = who ? M.toNudge(j, who).length - 1 : 0; if (!who) return { title: `${M.holder(j) || 'Nobody'} is away`, sub: `${M.nameOf(j.bill)}, ${j.bill}`, html: `<p>${AWAY.awaySay(p) || 'A reminder would not be read.'}</p>${K.help(j)}` };
  if (gave) return { title: `Tell ${who}`, sub: `${M.nameOf(j.bill)}, ${j.bill}`, html: `<div class="nudge-panel"><div><p class="u-label">What it says</p><blockquote class="nudge-words">${esc(A.gaveSays(j, who))}</blockquote></div></div>`, foot: `<button type="button" class="btn main" ${does('nudge-gave', id, who)}>Send to ${esc(who)}${K.line('next', 28)}</button>` };
  const others = l.length > 1 ? `<div class="u-field"><p class="u-label" id="nudge-to">To</p><div class="u-chips" role="group" aria-labelledby="nudge-to">${l.map(x => `<button type="button" class="u-chip" aria-pressed="${x === who}" ${does('nudge-to', id, x)}>${esc(x)}</button>`).join('')}</div></div>` : '';
  return { title: `Nudge ${who}`, sub: `${M.nameOf(j.bill)}, ${j.bill}`,
    html: `<div class="nudge-panel">${others}${r ? `<p class="nudge-had">${K.tick(28)}<b>${r.mine ? 'You' : esc(r.by)} reminded ${esc(who)} at ${M.time(r.at)}.</b></p><p>Give it a little time. From ${M.time(r.at + C.NUDGE)} on you can send another one.</p>`
      : `<div><p class="u-label">What it says</p><blockquote class="nudge-words">${esc(A.nudgeSays(j, who))}</blockquote>${more ? `<p class="u-note">It names ${more === 1 ? 'one more thing' : `${more} more things`} ${esc(who)} has due the same day, so that one message is enough.</p>` : ''}</div>
      <div><p class="u-label">Where it goes</p><p>${A.nudgedBy(who) ? `To ${esc(who)} ${esc(A.nudgedBy(who))}, and on the bill, where the team can read it.` : `On the bill, where the team can read it. ${esc(who)} has switched off alerts for messages, so nothing else reaches them.`}</p></div>`}</div>`,
    foot: r ? '' : `<button type="button" class="btn main" ${does('nudge-send', id, who)}>Send to ${esc(who)}${K.line('next', 28)}</button>` };
});
// "Tell Patti" beside Undo, after a job was handed on: the same panel, so that nothing goes out unread.
APP.verbs.tellmate = (id, who) => { document.getElementById('undo').hidden = true; APP.leaf('nudge', `${id}|${who}|gave`); };
APP.saves('nudge-gave');
APP.verbs['nudge-gave'] = async (id, who) => { const j = M.job(id); if (j && await APP.change(() => A.tell(j.bill, A.gaveSays(j, who)), { stay: true })) APP.close(); };
APP.verbs['nudge-to'] = (id, who) => { APP.back(); APP.leaf('nudge', `${id}|${who}`); };
// The panel closes on its own answer, and the row it was opened from says "Nudged 9:02 by you".
APP.saves('nudge-send');
APP.verbs['nudge-send'] = async (id, who) => { if (await APP.change(() => A.nudge(id, who), { stay: true })) APP.close(); };
