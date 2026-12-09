// staff8 · public mode, one issue (R-431), at #/public/issue/<issue id>: staff7's public_issue.js (R-398 piece 10 part D) in staff8's
// look. This is the one place an issue goes on the public site or comes off it; nothing on a tracker page can do either (S-8).
//   - Only an admin may be here. Anyone else sees that only the admin publishes, and a way back.
//   - A draft that is ready: the words to read once more on the left, a picture of the public page on the right, and the docked
//     "Publish to the public site". A draft that is not ready says what it still needs, the way the database does (issue_missing,
//     migration 091), and the button stays off.
//   - Publishing is at once (the person pressing it is the admin who decides), with Undo for 10 seconds. A published issue's page has
//     "Take it off the public site", with Undo. Nothing is deleted.
//   - The write is one update of the issue's row, the same one staff7 makes (DB.updateIssue: published_at, and prep_state approved with
//     the two "checked" stamps). The database (issues_prep_guard) checks the person is an admin and that nothing is missing.
import { S, DB, isLiveBill } from '../staff6/data.js';
import { billName as nameWords, billNo } from '../staff7/steps.js';
import { eCig } from '../staff7/issues.js';
import { adminFirst, PUBLISH_BUTTON } from '../staff7/public_data.js';
// The page's words and the rule of what an issue still needs are staff7's own exports, reused (never copied). staff7/public_issue.js is a
// staff7 page module, but nothing of its drawing is used, and everything it imports is already loaded in staff8 (issue_model.js loads issue_edit.js).
import { issueMissing, ISSUE_PUBLISH_LINE, TAKE_OFF, TAKE_OFF_LINE, BACK_TO_ISSUE, GOAL_LINE, CHANGE_WORDS } from '../staff7/public_issue.js';
import { pointsOf } from '../staff7/issue_edit.js';
import { ISSUE_POINTS_SEEN, tidy } from './issue_model.js';   // an issue's talking points as plain strings; tidy: "and", never "&"
import { esc, ic, btn } from './parts.js';
import { TEN, $, enc, firstOf, repaint, shell, empty, side, preview, goBtn, dock } from './public_parts.js';

export { issueMissing };   // the list (public.js) says what each draft still needs with the same rule
// private in staff7/public_issue.js (lines 24 to 33), so copied here
const POINTS_HELP = ISSUE_POINTS_SEEN;   // R-431 review STRUCT-1: staff7's line said they show under the issue; they do not (R-409 pick 10)
const NUM = { 3: 'three', 4: 'four', 5: 'five' };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const joinAnd = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
const issueOf = id => (S.issues || []).find(x => String(x.id) === String(id)) || null;
const topicName = i => (S.categories || []).find(c => c.key === i.category)?.name || '';   // the public site's own spelling ("Food & Nutrition")
// the topic as staff read it everywhere else in staff8 ("Food and Nutrition", issue_model.js tidy); only the preview keeps the site's spelling (R-431 review WALKA-9)
const topicWords = i => tidy(topicName(i));
const billsOn = i => (S.billIssues || []).filter(x => x.issue_id === i.id).map(x => (S.bills || []).find(b => b.id === x.bill_id)).filter(Boolean);
// what the public would really see of its bills: tracked, on the public site, not archived
const publicBillsOn = i => billsOn(i).filter(b => isLiveBill(b) && !b.archived_at);
export const issueHref = id => `#/public/issue/${enc(id)}`;
const toIssue = id => `#/issue/${enc(id)}`;

// What the database would say is missing (issue_missing, 091) is staff7's issueMissing, imported above.
export const needsLine = m => `It needs ${joinAnd(m)} before it can be published.`;
const startedLine = i => {
  const who = firstOf(i.created_by || i.owner_id, 'Someone'), m = issueMissing(i);
  if (m.length) return `${who} started it as a draft. ${needsLine(m)}`;
  const n = pointsOf(i).length, b = billsOn(i).length;
  return `${who} started it as a draft. It has a goal, ${NUM[n] || n} talking points and ${plural(b, 'bill', 'bills')}.`;
};

let ctx = null, at = '';   // at: the issue the page shows

export function issuePage(id, rt, c) {
  ctx = c; at = id;
  const i = issueOf(id), me = S.me;
  if (!i || i.archived_at) return { title: 'Public words', gone: true, html: empty({ ctx, h1: 'That issue is not here.', links: [btn({ label: 'See all public words', kind: 'link', href: '#/public' })] }), tick() {} };
  const name = tidy(i.name);   // as the issue page names it ("and", never "&"); only the preview keeps eCig(i.name), the site's own (WALKA-9)
  if (!me?.is_admin) return { title: `Public words · ${name}`, name: 'the issue’s public page', html: empty({ ctx, h1: `Only ${adminFirst() || 'an admin'} publishes an issue.`, about: name, leave: toIssue(id),
    links: [btn({ label: BACK_TO_ISSUE, kind: 'quiet', href: toIssue(id), attrs: 'data-issue-back' })] }), tick() {} };
  return { title: `Public words · ${name}`, name: 'the issue’s public page', html: reviewHTML(i, name), bind, tick() {} };
}

function reviewHTML(i, name) {
  const live = !!i.published_at, m = issueMissing(i), pts = pointsOf(i), all = billsOn(i), pub = publicBillsOn(i), topic = topicWords(i);
  const status = live
    ? `<p class="pub-st1">${ic('globe')}<span><b>On the public site</b></span></p><p class="pub-st2"><span>The public can find and follow it now. The words below are the words they see.</span></p>`
    : `<p class="pub-st1">${ic('eye')}<span>Not on the public site yet</span></p><p class="pub-st2"><span>${esc(startedLine(i))}</span></p>`;
  const hidden = all.length - pub.length;
  const note = hidden > 0 ? `<p class="pub-st2"><span>${esc(`${plural(hidden, 'bill on it is', 'bills on it are')} not on the public site, so the public will not see ${hidden === 1 ? 'it' : 'them'} listed.`)}</span></p>` : '';
  const noneYet = t => `<span class="pub-none">${esc(t)}</span>`;
  const left = `<section class="pub-form"><p class="kick">Issue${topic ? ` · ${esc(topic)}` : ''}</p><h1 class="page-h" id="pubH1" tabindex="-1">${esc(name)}</h1>`
    + `<div class="pub-status" role="status" id="piStatus">${status}${note}</div>`
    + `<section class="pub-box" aria-label="The words the public sees">`
    + `<h2 class="pub-h2">Topic</h2><p class="pub-t">${topic ? esc(topic) : noneYet('None chosen')}</p>`
    + `<h2 class="pub-h2">Description</h2><p class="pub-t">${(i.description || '').trim() ? esc(eCig(i.description.trim())) : noneYet('None written')}</p>`
    + `<h2 class="pub-h2">Talking points</h2><p class="pub-help">${esc(POINTS_HELP)}</p>`
    + (pts.length ? `<ol class="pub-ol">${pts.map(p => `<li>${esc(eCig(p))}</li>`).join('')}</ol>` : `<p class="pub-t">${noneYet('None written')}</p>`)
    + `</section><p class="pub-goal">${esc(GOAL_LINE)} <a id="piChange" href="${esc(toIssue(i.id))}">${esc(CHANGE_WORDS)}</a></p></section>`;
  const docked = live
    ? dock('pubLine', TAKE_OFF_LINE, btn({ label: TAKE_OFF, kind: 'quiet', id: 'piOff', attrs: 'aria-describedby="pubLine"' }))
    : dock('pubLine', m.length ? needsLine(m) : ISSUE_PUBLISH_LINE, goBtn(PUBLISH_BUTTON, 'piGo', m.length > 0, 'pubLine'), m.length > 0);   // off: its reason under the buttons on a phone (F10)
  return shell({ ctx, leave: toIssue(i.id), cls: 'pub-issue', body: `<div class="pub-grid">${left}${side(previewHTML(i, topicName(i), pub))}</div>`, dock: `<div class="pub-dock-in" id="pubDockIn">${docked}</div>` });
}
// The picture of the public issue page (pub/rec/issue.js): the name, the topic, the one sentence, its bills the public sees, and the follow row. Not pressable.
// R-409 pick 10: no talking points here, because the public issue page does not show them.
const previewHTML = (i, topic, pub) => preview({ kicker: 'Issue', title: eCig(i.name), pos: topic, sum: (i.description || '').trim() ? eCig(i.description.trim()) : '',
  listHead: 'Bills', list: pub.map(b => `${b.nickname || nameWords(b)} · ${billNo(b)}`), none: 'No bill on it is on the public site yet.',
  foot: `<div class="pub-pv-follow" aria-hidden="true"><b>Follow this issue</b><span>to hear when its bills move</span></div>` });

function bind() {
  $('pubRoot')?.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'piGo') publish(); else if (b.id === 'piOff') takeOff();
  });
}
const here = id => at === id && !!$('pubRoot') && location.hash.startsWith('#/public/issue/');
const paint = focus => repaint(ctx, focus);

// What publishing writes, as staff7 does it: the admin's approval of the whole issue, so its prep steps count as done. `prev` is what Undo puts back.
const KEYS = ['published_at', 'prep_state', 'wording_checked_at', 'outlook_checked_at', 'proposal', 'proposal_into'];
async function publish() {
  const i = issueOf(at); if (!i || !S.me?.is_admin || i.published_at) return;
  const m = issueMissing(i);
  if (m.length) { ctx.toast(needsLine(m), { ms: 6000 }); return; }   // as the database would say it
  const prev = Object.fromEntries(KEYS.map(k => [k, i[k] ?? null])), now = new Date().toISOString();
  const go = $('piGo'); if (go) go.setAttribute('aria-disabled', 'true');
  try { await DB.updateIssue(i.id, { published_at: now, prep_state: 'approved', wording_checked_at: i.wording_checked_at || now, outlook_checked_at: i.outlook_checked_at || now, proposal: 'keep', proposal_into: null }); }
  catch (e) { ctx.toast((e && e.message) || 'It did not go. The issue is still a draft.', { ms: 6000 }); if (go) go.setAttribute('aria-disabled', 'false'); return; }
  const name = tidy(i.name);
  ctx.toast(`Published. The public can find and follow ${name}.`, { ms: TEN, undo: async () => {
    await DB.updateIssue(i.id, { ...prev, published_at: null });   // the frame draws the page again after an Undo, and says so if it could not be undone
  } });
  if (here(i.id)) paint('piOff');
}
async function takeOff() {
  const i = issueOf(at); if (!i || !S.me?.is_admin || !i.published_at) return;
  const was = i.published_at;
  try { await DB.updateIssue(i.id, { published_at: null }); }
  catch (e) { ctx.toast((e && e.message) || 'It did not go. It is still on the public site.', { ms: 6000 }); return; }
  ctx.toast(`${tidy(i.name)} is off the public site.`, { ms: TEN, undo: async () => { await DB.updateIssue(i.id, { published_at: was }); } });
  if (here(i.id)) paint('piGo');
}
