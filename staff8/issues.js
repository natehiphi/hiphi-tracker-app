// staff8/issues.js · owner: the Issues builder (R-430 spec sections 1 and 8). Issues: staff7's structure in staff8's look. The list on the left
// (Mine · A teammate · Everyone; The session as the first row; the issues in their groups, with counts and section 1's marks; a find box) and
// the picked thing on the right: an issue (issue_page.js) or the session (issue_session.js). #/issues opens on my at-risk issue when I have
// one (staff7's rule), else on the session. On a phone the list is the page, and a picked issue or the session opens full screen with Back.
// Routes: #/issues (?who=mine|everyone|<initials>), #/issues/session, #/issue/<id>. Looking never changes anything here (a team note aside).
import { esc, ic, backBar } from './parts.js';
import { S } from '../staff6/data.js';
import { viewOf, listModel, firstPick, rowFor, listTitle, issueName, brief, listHref } from './issue_model.js';
import { listHTML, bindList } from './issue_list.js';
import { issueHTML, bindIssue } from './issue_page.js';
import { sessionHTML, bindSession } from './issue_session.js';

const EVERYONE = new URLSearchParams('who=everyone');

// an issue opened by an address that no longer finds it: said calmly in the pane, with the list still beside it
const goneHTML = view => `<header class="iss-top"><p class="kick">Issue</p><h1 class="iss-h" id="issPaneH">We could not find that issue.</h1>`
  + `<p class="iss-desc">It may have been archived, or the link is old.</p></header><p class="iss-staff7">${ic('arrow-left')}<a href="${esc(listHref(view))}">See ${view.kind === 'mine' ? 'your' : view.kind === 'all' ? 'everyone’s' : `${esc(String(view.person.full_name).split(' ')[0])}’s`} issues</a></p>`;

/** page(route, ctx): #/issues, #/issues/session, #/issue/<id>; null for anything else (the frame's "We could not find that page.") */
export function page(route, ctx) {
  const me = ctx.me, phone = ctx.phone;
  let kind = '';
  if (route.name === 'issues') kind = !route.parts.length ? 'list' : route.parts.length === 1 && route.parts[0] === 'session' ? 'session' : '';
  else if (route.name === 'issue') kind = route.parts.length === 1 ? 'issue' : '';
  if (!kind) return null;

  let view = viewOf(route.q, me, ctx.people), m = listModel(view, me);
  let issue = null, x = null, dl = m.row;
  if (kind === 'issue') {
    issue = (S.issues || []).find(i => String(i.id) === String(route.parts[0]) && !i.archived_at) || null;
    if (issue) {
      x = m.rows.find(r => String(r.issue.id) === String(issue.id)) || null;
      if (!x && !route.q.get('who')) {   // someone else's issue, opened by its address: shown beside everyone's list, where it is
        const all = viewOf(EVERYONE, me, ctx.people), m2 = listModel(all, me), x2 = m2.rows.find(r => String(r.issue.id) === String(issue.id));
        if (x2) { view = all; m = m2; x = x2; dl = m2.row; }
      }
      if (!x) { x = rowFor(issue, me); dl = x.row || m.row; }
    }
  }

  // what shows beside the list on #/issues (a laptop): my at-risk issue, else the session
  const pick = kind === 'list' && !phone ? firstPick(m, view) : null;
  const opened = kind !== 'list';
  const showsSession = kind === 'session' || (kind === 'list' && !phone && !pick);
  const current = showsSession ? { session: true } : kind === 'issue' && issue ? { issue: issue.id } : pick ? { issue: pick.issue.id } : {};

  // the pane: nothing on a phone's list (the list is the page there)
  let pane = '';
  if (kind === 'issue') pane = backBar(ctx) + (issue ? issueHTML({ x, ctx, row: dl, h1: true }) : goneHTML(view));
  else if (kind === 'session') pane = backBar(ctx) + sessionHTML({ view, m, ctx, h1: true });
  else if (!phone) pane = pick ? issueHTML({ x: pick, ctx, row: m.row, h1: false }) : sessionHTML({ view, m, ctx, h1: false });

  // the list: on a phone an opened page is full screen, so its list is not drawn at all
  const list = phone && opened ? '' : listHTML({ view, m, ctx, current, h1: kind === 'list' });
  const lt = listTitle(view);
  const title = kind === 'issue' ? (issue ? issueName(issue) : 'Issue not found') : kind === 'session' ? 'The session' : lt;
  const name = kind === 'issue' ? (issue ? brief(issueName(issue)) : 'the issue') : kind === 'session' ? 'the session' : lt;
  const paneX = kind === 'issue' ? (issue ? x : null) : pick;

  return {
    title, name,
    html: `<div class="split iss${opened ? ' picked' : ''}"><aside class="split-list iss-list" id="issList" aria-label="${esc(lt)}">${list}</aside>`
      + `<section class="split-pane iss-pane" id="issPane"${pane ? ' aria-labelledby="issPaneH"' : ''}>${pane ? `<div class="wrap">${pane}</div>` : ''}</section></div>`,
    bind(root) {
      const l = root.querySelector('#issList'), p = root.querySelector('#issPane');
      if (l && list) bindList(l, { view, m, ctx, current, replace: opened && !phone });
      if (!p || !pane) return;
      if (paneX) bindIssue(p, { x: paneX, ctx });
      else if (showsSession) bindSession(p);
    },
  };
}
