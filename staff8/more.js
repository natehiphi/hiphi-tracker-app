// staff8 · More (#/more; R-431, rebuilt from staff7's piece 11 "Explore" and its More menu: staff7/more.js, work/R-398.md 20 Nov):
// every place staff8 has that no door leads to, one line each saying what it is for, in a few calm groups.
// Nate on the first Explore drawings (20 Nov): "far too busy, far too many options. Also many things repeat from the side menu." So nothing
// here repeats a door (Home, Calendar, Bills, Issues), each person sees only what they can use (an admin also sees Look over lead changes;
// Sort new bills shows only to someone who sorts), and a count shows only where it helps ("788 new bills to sort"), read from the same
// data the owning page reads. Nate, 8 Dec (R-431): "a More tab", on a laptop and a phone: staff7's More was a short menu; staff8's is this
// page, the newer decision. On a phone the bar is not shown, so this page also holds the search box (the frame lends it the bar's own
// box, with search.js's suggestions, in the [data-find] slot) and, under You, the person: the practice person switch (live: Sign out) and the old-app row.
// The box comes first on a phone, above the h1, so it is in sight the moment More opens, and the More tab pressed again goes straight to
// it (frame.js); Nate's five tabs stay as they are (R-431 review STRUCT-3).
// The groups' labels are small-capital kickers (.kick, 700), the one style Issues gives its groups, with no counts (R-431 review CR-7).
import { waitingChanges, DEMO } from '../staff6/data.js';
import { sorts, entryLine, hooks7 } from '../staff7/sort_data.js';
import { teamCounts, pendingUnits } from '../staff7/team_data.js';
import { esc, ic, avatar, row } from './parts.js';

// the sort queue is read after the first draw (sort_data.ensure): when it lands the page is drawn again, as the minute draws it (Home's
// today.js sets the same hook first; this is only in case it has not)
if (!hooks7.render) hooks7.render = () => { try { window.__staff8?.tick(); } catch { /* the minute's tick draws it */ } };

const n0 = n => Number(n).toLocaleString('en-US');
const safe = (f, dflt) => { try { return f(); } catch { return dflt; } };   // a count that cannot be read leaves its line as it is: the page still draws
// one row per bill for the public changes that wait (a bill's words and its position change are one row, one approval), as the Public words
// list counts them: the key of staff7/public_list.js line 43 (groupWaiting), which is a page module
const billKey = pc => (pc.kind === 'bill' || pc.kind === 'position') ? 'b:' + pc.target_id : 'x:' + pc.id;
const waitingRows = () => new Set(waitingChanges().map(billKey)).size;

/** teamLine(counts) -> what the Team row says: Home's Team line in the same words (today.js teamOf), or that no teammate is late. The counts
 *  are the ones Team's own page lists for this person, admin or not (lateSteps(me) and noLeadBills()); they leave out the person's own late
 *  steps (those are on Home), so the calm line says "No teammate", not "Nobody". */
function teamLine(c) {
  if (!c) return 'Steps that are late, and bills nobody leads';
  const out = [];
  if (c.late) out.push(`${n0(c.late)} of your teammates’ steps ${c.late === 1 ? 'is' : 'are'} late or due within a day`);
  if (c.noLead) out.push(`${n0(c.noLead)} ${c.noLead === 1 ? 'bill has' : 'bills have'} no lead`);
  return out.length ? out.join(' · ') : 'No teammate has a late step, and every bill has a lead';
}

/** groups(ctx) -> [{ id, title, rows: [{ href, icon, title, sub } | { person }] }]: only what this person can use. */
export function groups(ctx) {
  const me = ctx.me, admin = !!me?.is_admin;
  const work = [{ href: '#/team', icon: 'users', title: 'Team', sub: teamLine(safe(() => teamCounts(me), null)) }];
  if (admin) {
    const n = safe(() => pendingUnits().length, 0);
    work.push({ href: '#/team/changes', icon: 'user-check', title: 'Look over lead changes',
      sub: n ? `${n0(n)} ${n === 1 ? 'change waits' : 'changes wait'} for you to approve or put back` : 'Approve or put back a teammate’s change of lead' });
  }
  if (safe(() => sorts(me), false)) {
    const e = safe(() => entryLine(me), null);   // null until the queue lands; then { n, text: "788 to sort" | "400+ to sort" }
    work.push({ href: '#/sort', icon: 'inbox', title: 'Sort new bills',
      sub: e && e.n ? `${String(e.text).replace(/ to sort$/, '')} new ${e.n === 1 ? 'bill' : 'bills'} to sort` : 'New bills that match your coalitions’ words' });
  }
  const nPub = admin ? safe(waitingRows, 0) : 0;
  const you = [{ href: '#/alerts', icon: 'bell', title: 'My alerts', sub: 'Where the tracker’s alerts reach you, and when' }];
  // R-432: the old app stays one tap away on the live page until 15 Feb 2027 (staff6 is the live fallback while the team settles in)
  if (!DEMO && Date.now() < Date.parse('2027-02-15T00:00:00-10:00')) you.push({ href: 'staff6.html', icon: 'external-link', title: 'Open the old app', sub: 'The earlier version of the tracker, in this tab, until 15 February' });
  if (ctx.phone && me) you.push({ person: me });   // a phone does not show the bar's person button: its menu opens from here too
  return [
    { id: 'work', title: 'Your work', rows: work },
    { id: 'public', title: 'What the public sees', rows: [{ href: '#/public', icon: 'globe', title: 'Public words',
      sub: nPub ? `${n0(nPub)} ${nPub === 1 ? 'change waits' : 'changes wait'} for you to approve` : 'What the public site says about our bills and issues' }] },
    { id: 'capitol', title: 'People at the Capitol', rows: [
      { href: '#/lawmakers', icon: 'user', title: 'Lawmakers', sub: 'How to reach each lawmaker, and our bills with them' },
      { href: '#/committees', icon: 'landmark', title: 'Committees', sub: 'Each committee, its members and our bills there' }] },
    { id: 'you', title: 'You', rows: you },
    { id: 'help', title: 'Help', rows: [
      // named as the page it opens names itself (help.js's h1) and as the person menu names it
      { href: '#/help', icon: 'circle-help', title: 'Help', sub: 'How to do the main jobs, step by step, and where things are' },
      { href: '#/help/words', icon: 'book-open', title: 'Capitol words', sub: 'What the Capitol’s words mean, in plain language' }] },
  ];
}

const go = () => ic('chevron-right');
const personRow = a => `<button type="button" class="row more-me" data-menu aria-haspopup="dialog" aria-expanded="false"><span class="row-i">${avatar(a, { small: true })}</span>`
  + `<span class="row-m"><span class="row-t">${esc(a.full_name || 'You')}</span><span class="row-s">${DEMO ? 'Practice person · switch to someone else' : 'Your menu · Sign out'}</span></span><span class="row-r">${go()}</span></button>`;
const rowHTML = r => r.person ? personRow(r.person) : row({ href: r.href, icon: r.icon, title: r.title, sub: esc(r.sub), right: go() });

export function page(rt, ctx) {
  const gs = groups(ctx);
  return {
    title: 'More', name: 'More',
    html: `<div class="wrap more">${ctx.phone ? '<div class="more-find" data-find></div>' : ''}`
      + `<header class="more-head"><h1 class="page-h">More</h1><p class="lede">Everything else in the tracker, one place each.</p></header>`
      + `<div class="more-groups">${gs.map(g => `<section class="more-g" aria-labelledby="more-g-${g.id}"><h2 class="kick more-gh" id="more-g-${g.id}">${esc(g.title)}</h2>`
        + `<ul class="more-list">${g.rows.map(r => `<li>${rowHTML(r)}</li>`).join('')}</ul></section>`).join('')}</div></div>`,
  };
}
