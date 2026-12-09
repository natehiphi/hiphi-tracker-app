// staff8/kit.js · owner: the foundation (R-430 spec section 3, "Kit"). #/kit: every shared part in every state, at its real size on the
// paper, with the call that draws it. Builders and reviewers copy from here to stay consistent. Only the first button is "filled":
// the rest are shown side by side on purpose, which no real page does.
import { POSITIONS } from '../staff6/data.js';
import { esc, btn, pill, posPill, stateMark, STATE_KEYS, mark, clock, dueBox, card, stepper, person, avatar, billName, billText, dayTime, timeLeft, section, quiet, box, kv, row, tabs, backBar, ic } from './parts.js';

const item = (code, html, cls = '') => `<div class="kit-item${cls ? ' ' + cls : ''}"><code>${esc(code)}</code><div>${html}</div></div>`;
const grid = items => `<div class="kit-grid">${items.join('')}</div>`;
const H = 36e5;

/** page(route, ctx) -> the parts kit */
export function page(route, ctx) {
  const now = Date.now(), S = ctx.S;
  const b = S.bills.find(x => x.tracked !== false && x.nickname && x.position) || S.bills[0];
  const soon = { kind: 'file', at: now + 59 * 6e4, due: now + 5 * H }, calm = { kind: 'write', at: now + 26 * H, due: now + 30 * H }, far = { kind: 'ask', at: now + 8 * 24 * H, due: now + 8 * 24 * H };
  const late = { kind: 'resubmit', late: true, tone: 'late', at: now + 4 * H, until: now + 4 * H, due: now - 17 * H }, past = { kind: 'missed', at: now - 20 * H, due: now - 20 * H }, none = { kind: 'place', at: null };
  const stages = ['The notice', 'Write', 'Approval', 'File', 'Filed'];
  const sw = (name, note) => item(`--${name}${note ? ' · ' + note : ''}`, `<div class="kit-sw" style="background:var(--${name})"></div>`);
  const mate = ctx.people.find(a => a.id !== ctx.me?.id) || ctx.me;

  const html = `<div class="wrap kit">
    <p class="date">The parts kit</p>
    <h1 class="hello">Every part, in every state.</h1>
    <p class="lede">Copy the call under each one. Names in <code>code</code> are exports of staff8/parts.js or classes in staff8/base.css; colours, fonts and sizes come only from staff8/tokens.css.</p>

    <h2>Type</h2><p>Fraunces for headlines and the large time-left numbers; Source Sans 3 for everything else. One scale: 14, 16, 17, 20, 24, 28, 32, 44. A section has two headings only: <code>var(--h2)</code> (24) is THE section heading under a page’s h1, on every page; <code>var(--h3)</code> (20) is a folded section’s heading or a heading inside a box. A page’s own section heading says <code>font: var(--h2)</code> or <code>font: var(--h3)</code>, nothing else.</p>
    <div class="kit-type">
      ${item('h1.hello · 44 (32 on a phone)', '<p class="hello" style="margin:0;font-family:var(--serif);font-weight:500">You’re on top of it.</p>', 'wide')}
      ${item('h1 / h1.page-h · 32 (28 on a phone)', '<p style="font:500 var(--t-32)/var(--lh-tight) var(--serif)">Disposable e-cigarette ban</p>', 'wide')}
      ${item('.card-t · 28 (24 in a narrow column)', '<p style="font:600 var(--t-28)/1.2 var(--serif)">State program to forgive medical debt</p>', 'wide')}
      ${item('font: var(--h2) · .sec-h · 24: the section heading under a page’s h1', '<p style="font:var(--h2)">Waiting on others</p>', 'wide')}
      ${item('font: var(--h3) · a folded .sec-h, .box-h · 20', '<p style="font:var(--h3)">Where it stands</p>', 'wide')}
      ${item('p.lede · 20', '<p class="lede">One is due in 59 minutes. The other is due at 3:00 PM.</p>', 'wide')}
      ${item('body · 17', '<p>Senate Health and Human Services hears it tomorrow at 10:00 AM in room 225.</p>', 'wide')}
      ${item('.sub, .mut · 16', '<p class="sub">It came to you because you lead SB 3025.</p>', 'wide')}
      ${item('.kick · 14', '<p class="kick">File testimony</p>', 'wide')}
      ${item('.nw: a time, a room, a date or a bill number never breaks across lines (the frame wraps them after every draw)', '<p class="kit-narrow">House Health hears HB 1562 on Monday, March 16 at 1:10 PM in Room 329.</p>', 'wide')}
    </div>

    <h2>Colour</h2><p>Green is the one action colour. Coral is urgent only: due within hours, or past due. Amber is late but still accepted. Blue marks a scheduled hearing, grey a stopped bill. Never colour alone: a word or a shape says it too.</p>
    ${grid([sw('paper'), sw('paper-2'), sw('card'), sw('ink'), sw('mut'), sw('line'), sw('edge', 'field borders'), sw('green', 'action'), sw('gsoft'), sw('coral', 'urgent'), sw('csoft'), sw('gold', 'amber'), sw('ysoft'), sw('blue', 'hearing'), sw('bsoft'), sw('grey', 'stopped'), sw('ssoft')])}

    <h2>Buttons</h2><p>One filled button in view, a verb on every button, 44px tall at least. <code>btn({ label, kind, href | act, icon, big, disabled, loading, newTab, full })</code></p>
    ${grid([
      item("kind: 'filled'", btn({ label: 'Send for approval', kind: 'filled', act: 'kit' })),
      item("kind: 'hot' (the filled button, urgent)", btn({ label: 'File', kind: 'quiet', act: 'kit', attrs: 'style="background:var(--coral);color:var(--white);border-color:var(--coral)"' })),
      item("kind: 'quiet'", btn({ label: 'Send back', kind: 'quiet', act: 'kit' })),
      item("kind: 'link' (lines up with the text above it)", `<p class="sub">Two letters are waiting on others.</p>${btn({ label: 'Open the bill', kind: 'link', href: '#/kit' })}`),
      item('href: ctx.place(hash7): a staff7 address from staff7’s data modules (a row’s href) made staff8’s own place', btn({ label: 'Open Team', kind: 'link', href: ctx.place('#/team') })),
      item("quiet, icon: 'file-text'", btn({ label: 'Open the letter', kind: 'quiet', icon: 'file-text', act: 'kit' })),
      item('quiet, newTab: true', btn({ label: 'Open capitol.hawaii.gov', kind: 'quiet', href: '#/kit', newTab: true })),
      item('quiet, big: true', btn({ label: 'I filed it', kind: 'quiet', big: true, act: 'kit' })),
      item('disabled: true', btn({ label: 'Send back', kind: 'quiet', disabled: true })),
      item('loading: true', btn({ label: 'Sending', kind: 'quiet', loading: true })),
      item('.xbtn (Close)', `<button class="xbtn" type="button" aria-label="Close (sample)">${ic('x')}</button>`),
    ])}

    <h2>Position pills</h2><p>Every position in the data layer’s own words, each with its own shape. <code>posPill(bill)</code> or <code>pill(text, key)</code></p>
    ${grid([...POSITIONS.filter(p => p[0]).map(([k]) => item(`posPill('${k}')`, posPill(k))), item("posPill('')", posPill(''))])}
    <p style="margin-top:var(--s5)">Plain pills for a tag: <code>pill(text, tone)</code></p>
    ${grid(['plain', 'green', 'gold', 'coral', 'blue', 'grey'].map(t => item(`pill('…', '${t}')`, pill({ plain: 'Top priority', green: 'Filed', gold: 'Late', coral: 'Due today', blue: 'Hearing Thu', grey: 'Stopped' }[t], t))))}

    <h2>State marks</h2><p>One wording per testimony state, each a shape and a word. <code>stateMark(state, { label, small })</code></p>
    ${grid([...STATE_KEYS.map(k => item(`stateMark('${k}')`, stateMark(k))), item("stateMark('late', { label })", stateMark('late', { label: 'Late, still accepted until 1:10 PM' })), item("stateMark('filed', { small: true })", stateMark('filed', { small: true }))])}
    <p style="margin-top:var(--s5)">A bill’s or an issue’s standing: <code>mark(kind, words)</code></p>
    ${grid(['hearing', 'cleared', 'waiting', 'soon', 'risk', 'deferred', 'stopped'].map(k => item(`mark('${k}')`, mark(k))))}

    <h2>The clock</h2><p>A’s time-left block: the number in Fraunces, a word, the exact time under it. <code>clock(step)</code> reads step.at, step.until, step.late, step.tone, step.kind.</p>
    ${grid([item('due within hours (hot)', clock(soon)), item('tomorrow', clock(calm)), item('days away', clock(far)), item('late, still accepted (amber)', clock(late)), item('past due (red)', clock(past)), item('no time', clock(none))])}
    <p style="margin-top:var(--s5)">The due box of a step’s page: the team’s time first, the Capitol’s under it. <code>dueBox(step)</code> While a field has the focus the page is not drawn again, but the minute still draws every clock and due box again in place; a page’s own sentence that says the time left uses <code>leftSpan(t)</code> to move with them.</p>
    ${grid([item('hot', dueBox(soon)), item('calm', dueBox(calm)), item('late, still accepted', dueBox(late)), item('past due', dueBox(past))])}

    <h2>The card</h2><p>One thing that needs you: why it is yours, the time left, one button, at most one quiet link. <code>card({ step, kicker, title, no, href, pos, facts, reason, state, button, link })</code></p>
    ${item('hot: due within hours or past due', card({ step: soon, kicker: 'File testimony', title: 'State program to forgive medical debt', no: 'SB 3025', href: '#/kit', pos: posPill('support'), facts: 'Senate Health and Human Services (HHS) hears it tomorrow at 10:00 AM in room 225.', state: stateMark('ready'), reason: 'It came to you because you lead SB 3025.',
      button: btn({ label: 'File', kind: 'quiet', act: 'kit', attrs: 'style="background:var(--coral);color:var(--white);border-color:var(--coral)"' }), link: btn({ label: 'Open the bill', kind: 'link', href: '#/kit' }) }), 'wide')}
    ${item('calm', card({ step: calm, kicker: 'Write testimony', title: 'Let people cross during the countdown', no: 'HB 1523', pos: posPill('strongly_support'), facts: 'House Judiciary and Hawaiian Affairs (JHA) hears it Thu at 2:00 PM in room 325.', reason: 'A hearing was set this morning. It came to you because you lead HB 1523.',
      button: btn({ label: 'Send for approval', kind: 'quiet', act: 'kit' }), link: btn({ label: 'Open the bill', kind: 'link', href: '#/kit' }) }), 'wide')}
    ${item('amber: late, still accepted', card({ step: late, kicker: 'Resubmit testimony', title: 'Youth mental health app pilot', no: 'HB 1562', pos: posPill('support_amend'), facts: 'House Health (HLT) hears it today at 1:10 PM.', state: stateMark('sent-back'), reason: 'Kris sent it back with a note.',
      button: btn({ label: 'Resubmit', kind: 'quiet', act: 'kit' }) }), 'wide')}
    ${item('in a narrow column (a phone, the rail): it stacks by itself', `<div class="kit-narrow">${card({ step: soon, kicker: 'Approve testimony', title: 'Paid family and medical leave', no: 'HB 2360', pos: posPill('support'), facts: 'House Labor (LAB) hears it tomorrow at 9:00 AM.', reason: 'Kevin sent it for your approval.',
      button: btn({ label: 'Approve', kind: 'quiet', act: 'kit' }), link: btn({ label: 'Open the bill', kind: 'link', href: '#/kit' }) })}</div>`, 'wide')}

    <h2>The stepper</h2><p>A letter’s five stages. Done stages are checked and open on a click; the open stage is underlined. <code>stepper(stages, current, { viewing })</code></p>
    ${stages.map((_, i) => item(`stepper(stages, ${i})`, stepper(stages.map(l => ({ label: l, href: '#/kit' })), i), 'wide')).join('')}
    ${item('stepper(stages, 3, { viewing: 1 }): looking back at a done stage', stepper(stages.map(l => ({ label: l, href: '#/kit' })), 3, { viewing: 1 }), 'wide')}
    ${item('in a narrow column: only the open stage is named', `<div class="kit-narrow">${stepper(stages, 2)}</div>`, 'wide')}

    <h2>People and bill names</h2><p>The nickname leads, the number always follows. <code>billName(b)</code>, <code>billText(b)</code>, <code>person(a)</code>, <code>avatar(a)</code></p>
    ${grid([item('billName(b)', billName(b)), item('billName(b, { href })', billName(b, { href: '#/kit' })), item('billText(b)', esc(billText(b))), item('person(me)', person(ctx.me)), item('person(id, { small: true })', person(mate?.id, { small: true })), item('avatar(a)', avatar(mate)),
      item('dayTime(t)', esc(`${dayTime(now + 2 * H)} · ${dayTime(now + 26 * H)} · ${dayTime(now + 3 * 24 * H)} · ${dayTime(now + 9 * 24 * H)}`)), item('timeLeft(t)', esc(`${timeLeft(now + 59 * 6e4)} · ${timeLeft(now + 6 * H)} · ${timeLeft(now + 4 * 24 * H)}`))])}

    <h2>Sections, folds and the quiet line</h2><p><code>section(title, body, { count, fold, open })</code> and <code>quiet(text)</code></p>
    ${item("section('Hearings', body, { count: 2 })", section('Hearings', `<ul><li>${row({ href: '#/kit', title: 'Senate Health and Human Services', sub: 'Tomorrow 10:00 AM · room 225', icon: 'calendar', right: stateMark('ready', { small: true }) })}</li><li>${row({ href: '#/kit', title: 'House Finance', sub: 'Thu 2:00 PM · room 308', icon: 'calendar', right: stateMark('writing', { small: true }) })}</li></ul>`, { count: 2 }), 'wide')}
    ${item('an empty section', section('Team notes', quiet('No notes yet.')), 'wide')}
    ${item('fold: true (closed), then fold: true, open: true', section('Waiting on others', quiet('Nothing is waiting on others.'), { count: 0, fold: true }) + section('Suggested', `<ul><li>${row({ href: '#/kit', title: 'Follow up with the chair', sub: 'Tax liquor by alcohol content · HB 1991', icon: 'mail' })}</li></ul>`, { count: 1, fold: true, open: true }), 'wide')}

    <h2>Rows and tabs</h2><p>A line of a list that opens something, and the filter switch: a quiet segmented control, since it shows the same list another way (the bar’s lit door is the only ink pill). <code>row({ href, title, no, sub, icon, right, current, tone })</code>, <code>tabs(items)</code></p>
    ${item('tabs([{ label, href, on, count }])', tabs([{ label: 'Mine', href: '#/kit', on: true, count: 12 }, { label: 'Top priority', href: '#/kit' }, { label: 'All tracked', href: '#/kit', count: 148 }], { label: 'Sample filter' }), 'wide')}
    ${item('rows: plain, hot, amber, current', `<ul class="reading">
      <li>${row({ href: '#/kit', title: 'Approve testimony', sub: 'Let people cross during the countdown · HB 1523', icon: 'circle-check', right: 'tomorrow' })}</li>
      <li>${row({ href: '#/kit', title: 'File testimony', sub: 'State program to forgive medical debt · SB 3025', icon: 'file-text', right: '59 min', tone: 'hot' })}</li>
      <li>${row({ href: '#/kit', title: 'Resubmit testimony', sub: 'Youth mental health app pilot · HB 1562', icon: 'corner-up-left', right: 'Late · until 1:10 PM', tone: 'amber' })}</li>
      <li>${row({ href: '#/kit', title: 'Disposable e-cigarette ban', no: 'HB 1523', sub: 'House: passed Health. Now in Judiciary.', current: true, right: 'Thu 2:00 PM' })}</li></ul>`, 'wide')}

    <h2>Boxes and facts</h2><p>A’s titled box on a reading page, and a list of facts. <code>box(title, body, { note, tone })</code>, <code>kv(rows)</code></p>
    <div class="two"><div>
      ${box('Where it stands', kv([['Committee', 'Senate Health and Human Services (HHS)'], ['When', 'Tomorrow at 10:00 AM'], ['Where', 'Room 225 and on Zoom'], ['Position', posPill('support')]]), { note: 'from the Legislature' })}
      ${box('Next', `<p>File the testimony by today 10:00 AM.</p>`, { tone: 'hot' })}
      ${box('Filed', `<p>${stateMark('filed')} by Kris, today at 8:47 AM.</p>`, { tone: 'green' })}
    </div><aside class="rail"><div><h3>.rail: a headed group</h3><p>The right column of <code>.two</code>: 320px beside the main column, under it when the page is narrow.</p></div><div><h3>What moved since yesterday</h3><p><b>HB 455</b> passed House Labor with changes. Finance is next.</p></div></aside></div>

    <h2>The top row of an opened page</h2><p>Back to where you came from, and a Close X. The frame answers both, and Escape. <code>backBar(ctx)</code></p>
    ${item('backBar(ctx)', backBar(ctx), 'wide')}

    <h2>Fields</h2><p>A label on every control. Every field has one padding and one radius, so their words start at the same place.</p>
    ${grid([item('input[type=text]', '<label class="vh" for="kitT">A sample field</label><input type="text" id="kitT" placeholder="Add a note">'), item('select', '<label class="vh" for="kitS">A sample choice</label><select id="kitS"><option>Written only</option><option>In person</option><option>On Zoom</option></select>'), item('checkbox', '<label style="display:inline-flex;gap:var(--s2);align-items:center;min-height:var(--tap);font-weight:400"><input type="checkbox"> I’m going</label>')])}
    ${item('textarea', '<label class="vh" for="kitA">A sample note</label><textarea id="kitA" rows="3" placeholder="Say what to change. A note is required to send it back."></textarea>', 'wide')}

    <h2>The toast</h2><p>One line after an act, with Undo for 10 seconds when it can be taken back. It belongs to its page: going to another page closes it (the page an act opens itself keeps it). It never covers the filled button. <code>ctx.toast(text, { undo, ms })</code></p>
    ${grid([item("ctx.toast('Approved.', { undo })", btn({ label: 'Show a toast with Undo', kind: 'quiet', act: 'toast-undo' })), item("ctx.toast('Saved.')", btn({ label: 'Show a plain toast', kind: 'quiet', act: 'toast' }))])}

    <h2>Layout</h2><p><code>.wrap</code> (1180px, A’s padding), <code>.two</code> (a main column and a 320px rail), <code>.split</code> with <code>.split-list</code> and <code>.split-pane</code> (a list on the left, the picked thing on the right; one pane at a time under 900px, <code>.picked</code> shows the right one), <code>.reading</code> (a 680px measure). Lay a page out by its own column with <code>@container page (max-width: …)</code>: &lt;main&gt; and the split’s right pane are both containers named page, so the same page works full-width and beside the List Home’s list.</p>
    <p class="after">That is every part. If a page needs one that is not here, ask the foundation for it rather than drawing a look-alike.</p>
  </div>`;
  return {
    title: 'The parts kit', html,
    bind(root) {
      root.addEventListener('click', e => {
        const a = e.target.closest('[data-act]'); if (!a) return;
        if (a.dataset.act === 'toast-undo') ctx.toast('Approved. Kris can file it now.', { undo: () => ctx.toast('Undone. Nothing was sent.') });
        else if (a.dataset.act === 'toast') ctx.toast('Saved.');
      });
    },
  };
}
