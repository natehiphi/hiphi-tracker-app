// Look 4 (R-412): the bill page (Mix-Bill testimony due, N7-Bill-After the day after a hearing). Built on today's page: the screen's loading,
// bars and wiring come from pub/bill.js screen(), the sentences and the follow from pub/v2/bill.js, every section from today's parts
// (recWhere, stanceInner, recCards); this file draws the look-4 layout around them and pub/l4/bill.css restyles them.
import { S, DEMO, esc, icon, nick, spaced, blurb, cleanDesc, posInfo, issuesOf, issueFollowed, hearingsOf, outcomeOf, OUTCOME_PLAIN, hearingText, countOk,
  didKind, dateLong, timeWord, hstDay, catOf, isResolution, CHAMBER_NAME } from '../core.js';
import { t } from '../i18n.js';
import { issueBand, CAPITOL } from '../art.js';
import { mailLabel, letterOn } from '../letters.js';
import { onListsLine } from '../mylists.js';
import { screen, lookup, mainButton as billMain, recWhere, stanceInner, recCards, sponsorLine, partnerSide, welcomeLine, friendCard, storyLine, headChips, readLink,
  plainHead, newbie, textIssue, wide, fold, arrived, situation, recTop, railInfo } from '../bill.js';
import { issueFor, goalFor, sentBefore } from '../v2/slide.js';
import { wordsFor, followHtml, issueLine } from '../v2/bill.js';
import { hero, actions, deadline, dueArgs, mainButton, secondButton, quietLink, roundButton, sectionHead } from './kit.js';
import { app, cmteStack } from '../core.js';
import { capitolUrl } from '../billtext.js';

const topicOf = b => { const i = issueFor(b); return i ? (catOf(i.category)?.name || i.name) : ''; };

// The hero's right side: Following (a quiet text button on the ocean, a check once on) and Share. Follow uses today's handlers (data-bl-followissue,
// data-bl-unfollowissue, data-bl-newfollow, data-v2-star), so the profile ask and the follow's moment are today's.
function followTop(b) {
  const iss = issuesOf(b), i = iss.length ? textIssue(b) || iss.find(issueFollowed) || iss[0] : null;
  const on = i ? issueFollowed(i) : S.watch.has(b.id);
  const attr = on ? (i ? { 'data-bl-unfollowissue': i.id } : { 'data-v2-star': '1' }) : newbie(b) ? { 'data-bl-newfollow': '1' } : i ? { 'data-bl-followissue': i.id } : { 'data-v2-star': '1' };
  const a = Object.entries({ ...attr, 'aria-pressed': on ? 'true' : 'false', 'aria-label': on ? t('Following. Press to stop following.') : t('Follow this bill') }).map(([k, v]) => `${k}="${esc(v)}"`).join(' ');
  return `<button type="button" class="l4-follow${on ? ' on' : ''}" ${a}>${icon(on ? 'check' : 'plus', { size: 18 })}<span>${on ? t('Following') : t('Follow')}</span></button>`;
}
function top(b) {
  return `<div class="l4-top has-back"><button type="button" class="l4-round" data-bl-back="1" aria-label="${esc(t('Back'))}">${icon('arrow-left', { size: 24 })}</button><span class="l4-top-gap"></span>
    ${followTop(b)}${roundButton('share', t('Share this bill'), { 'data-bl-share': '1' })}</div>`;
}

// The block after a hearing (N7): what the committee did at the hearing that has passed, "Good news" over the outcome and the day and committee.
function resultBlock(b, x) {
  const now = Date.now(), h = x.hs.filter(h => h.status !== 'cancelled' && Date.parse(h.scheduled_at) <= now).sort((a, c) => Date.parse(c.scheduled_at) - Date.parse(a.scheduled_at))[0];
  const o = h && outcomeOf(h); if (!o?.outcome || now - Date.parse(h.scheduled_at) > 14 * 864e5) return '';
  const good = /passed/.test(o.outcome), word = OUTCOME_PLAIN[o.outcome] || 'Decided', [first, ...rest] = (good ? word : word.replace(/\s*\(.*$/, '')).split(' ');
  const day = new Date(h.scheduled_at).toLocaleDateString('en-US', { timeZone: 'Pacific/Honolulu', weekday: 'short', month: 'short', day: 'numeric' }).replace(',', ',');
  const cm = S.committees?.[String(h.committee || '').split('/')[0]];
  return `<div class="l4-dl l4-result" data-dl="result"><div class="l4-dl-label">${esc(good ? t('Good news') : t('The committee decided'))}</div>
    <div class="l4-dl-when"><span class="l4-dl-day">${esc(first)}</span>${rest.length ? `<span class="l4-dl-time">${esc(rest.join(' '))}</span>` : ''}</div>
    <div class="l4-dl-count">${esc(day)}${cm?.name ? ` · ${esc([CHAMBER_NAME[cm.chamber], cm.name, /Committee$/.test(cm.name) ? '' : 'Committee'].filter(Boolean).join(' '))}` : ''}</div></div>`;
}

function heroOf(b, x) {
  const num = spaced(b.bill_number), name = goalFor(b) ? '' : '', n = nick(b), topic = topicOf(b);
  const h1 = n || plainHead(b), sum = n && (b.hiphi_summary || cleanDesc(b.description)) ? blurb(b, 160) : '';
  const res = x.act ? '' : resultBlock(b, x), block = res || (x.act || x.waiting || x.st.hearingState === 'scheduled' ? deadline(dueArgs(b)) : '');
  const pic = `<div class="l4-hero-pic l4-billpic">${issueBand(issueFor(b), DEMO) || CAPITOL}</div>`;
  return hero({ top: top(b), body: `${block}<div class="l4-bill-id"><div class="l4-kicker">${esc([num, topic].filter(Boolean).join(' · '))}</div>
    <h1 class="l4-h1${n ? '' : ' l4-plain'}" id="l4-title">${esc(h1)}</h1>${sum ? `<p class="l4-lede">${esc(sum)}</p>` : ''}</div>${pic}` });
}

// The buttons under the hero. The main one is today's (same handler); the second is the email walkthrough; then the hearing and who has acted.
function actionsOf(b, x) {
  const h = x.act?.h, w = wordsFor(b, x), main = billMain(b, x), parts = [];
  const sent = h && didKind(b, h, 'testimony'), mailed = h && didKind(b, h, 'email');
  if (w.done && h) parts.push(w.done.replace('class="v2-done', 'class="l4-done v2-done'));
  if (main) {
    const note = h && !sent && x.kind === 'testify' ? `<span class="l4-note">${esc(sentBefore() ? t('About 3 minutes') : t('About 10 minutes the first time'))}</span>` : '';
    // Early draw: Look 4's real button is 52px tall, the shared stand-in 48px, so it grows to match (R-423, B-7).
    parts.push(`<div class="l4-mainwrap">${x.pending ? main.replace('height:48px', 'height:52px') : main}${note}</div>`);
  }
  if (h && !sent && !mailed && !x.differs && x.kind === 'testify') {
    parts.push(secondButton(mailLabel(b, 'email|' + h.id, t('Send a quick email · 2 min')), { 'data-mailwalk': x.k }));
  }
  if (!h && x.pending) parts.push('<p class="l4-say" aria-busy="true" style="display:flex;flex-direction:column;gap:12px"><span class="skel" style="display:block;height:16px"></span><span class="skel" style="display:block;height:16px"></span><span class="skel" style="display:block;height:16px;width:55%;align-self:center"></span></p>');   // early draw: the line that goes with the ask waits for the lawmakers; three bars take its 72px (three 24px lines on a phone and a laptop)
  else if (!h && w.say) parts.push(`<p class="l4-say">${esc(w.say)}</p>`);
  if (h && !sent) {
    const voices = countOk((S.voices || {})[h.id]);
    parts.push(`<div class="l4-facts"><span>${esc(hearingText(h))}</span>${voices ? `<span>${esc(t('{n} people have acted on this hearing through HIPHI', { n: voices }))}</span>` : ''}</div>`);
  }
  if (!parts.length) return '';
  return actions(parts.join(''), t('Speak up'));
}

function sideRow(b, x) {
  const p = posInfo(b), mon = b.hiphi_position === 'monitor', pw = partnerSide(b);
  const title = p ? p.text : mon ? t('HIPHI is watching this bill') : t('About this bill');
  const sub = p ? t('Why, and the bill itself') : t('What it does, and the bill itself');
  const name = nick(b), lede = name && (b.hiphi_summary || cleanDesc(b.description)) ? blurb(b, 320) : '';
  const note = b.sandbox_untracked ? `<div class="notice info bl-note">${icon('info')}<div>This bill is not on HIPHI’s list, so the sandbox has only its number and title. The live tracker shows every bill in full.</div></div>` : '';
  return `<details class="l4-fold l4-side" ${fold(b, 'l4side')}><summary><span class="l4-row-text"><span class="l4-row-t">${esc(title)}</span><span class="l4-row-s">${esc(sub)}</span></span>${icon('chevron-down', { size: 20, cls: 'l4-chev' })}</summary>
    <div class="l4-foldbody">${note}${lede ? `<p class="bl-lede">${esc(lede)}</p>` : ''}<div class="bl-rhrow">${headChips(b, x)}${readLink(b)}</div>${issueLine(b)}${pw}${sponsorLine(b)}${onListsLine(b)}</div></details>`;
}

// The ten steps as pills (Mix-Bill): done in ocean, the current one larger in sky blue (amber when the bill stopped), the rest sand.
function stepBar(b, x) {
  const r = railInfo(b, x), n = r.names.length, at = i => x.law || i < r.idx ? 'done' : i === r.idx ? (x.stopped ? 'stop' : 'now') : 'next';
  const label = x.law ? t('All {n} steps are done.', { n }) : t('Step {a} of {n}. {d} steps are done, {a} is {w}, {l} are still to come.', { a: r.idx + 1, n, d: r.idx, w: x.stopped ? t('where it stopped') : t('happening now'), l: n - r.idx - 1 });
  return `<div class="l4-steps" role="img" aria-label="${esc(label)}">${r.names.map((_, i) => `<span class="l4-pill ${at(i)}"></span>`).join('')}</div>
    <div class="l4-ends"><span>${esc(t('Introduced'))}</span><span>${esc(isResolution(b) ? t('Adopted') : t('Law'))}</span></div>`;
}
// Two or three committees heard together: one heading line ("In two Senate committees, together") and the committees as a sentence under it
// ("Health and Human Services, with Commerce and Consumer Protection. Passed the House."), from today's cmteStack data, in place of the stacked list.
// A committee name that opens the committee page (Nate 29 Nov); plain words when the app has no page for the code. Inline links are underlined (l4-cmlink, bill.css).
const cmLink = n => S.committees?.[n.code] ? `<a class="l4-cmlink" href="#/committee/${esc(n.code)}">${esc(n.name)}</a>` : esc(n.name);
// "Who decides next": today's chair row puts "Chair, <committee>" inside the lawmaker's link, and a link cannot hold a link, so the committee line moves under the row
// and its name becomes its own link.
const chairLinks = html => html.replace(/<li class="bl-chair">([\s\S]*?)<\/li>/g, (whole, inner) => {
  const code = (inner.match(/data-bl-chair="([^"]*)"/) || [])[1], m = inner.match(/<span class="bl-role">Chair, ([^<]*)<\/span>/);
  if (!code || !m || !S.committees?.[code]) return whole;
  const label = m[1], line = `<p class="l4-chairof">${esc(t('Chair'))}, <a class="l4-cmlink" href="#/committee/${esc(code)}">${label}</a></p>`;
  return `<li class="bl-chair">${inner.replace(m[0], '').replace(/(<\/a>|<\/div>)(\s*<div class="btnrow">)/, `$1${line}$2`)}</li>`;
});
function oneLine(html, b, x) {
  const r = railInfo(b, x), s = r.steps[r.idx], st = s?.kind === 'cmte' && !x.law ? cmteStack(s.code) : null; if (!st) return html;
  const [a, ...more] = st.names.map(cmLink), names = more.length ? `${a}, with ${more.join(' and ')}` : a;
  return html.replace(/(<p class="bl-rnow"><small>[^<]*<\/small>)<span class="bl-cmh">([^<]*?):?<\/span>(?:<span class="bl-stag">[^<]*<\/span>)?<span class="bl-cms"[^>]*>(?:<span class="bl-cm"[^>]*>[\s\S]*?<\/span>)+<\/span>/, '$1$2')
    .replace(/<p class="bl-rsay">/, `<p class="bl-rsay">${names}. `);
}
const withBar = (html, b, x) => oneLine(html, b, x).replace(/<div class="bl-rail[\s\S]*?<\/ol><\/div>/, `<div class="l4-bar">${stepBar(b, x)}</div>`);

function page(num, b, x) {
  arrived(b);
  const stance = x.live ? `<section class="l4-sec l4-stance bl-stance bl-rstance" aria-labelledby="bl-stance-h">${stanceInner(b, x, { said: true })}</section>` : '';
  return `<div class="bl-page l4-bill">${heroOf(b, x).replace('<header class="l4-hero">', '<header class="l4-hero bl-head" role="group" aria-labelledby="l4-title">')}${actionsOf(b, x)}
    <div class="l4-bmain">${welcomeLine(b)}${friendCard(b, x)}${storyLine(b)}
      ${sideRow(b, x)}
      <section class="l4-sec l4-where">${withBar(recWhere(b, x), b, x)}</section>
      ${stance}
      <section class="l4-sec l4-more" aria-labelledby="l4-more-h"><h2 id="l4-more-h">${esc(t('More about this bill'))}</h2><div class="bl-rfolds">${chairLinks(recCards(b, x))}</div></section>
      <div class="l4-tail">${quietLink(`${icon('list-plus', { size: 20 })}${esc(t('Add to a list'))}`, { 'data-bl-addto': '1' })}
        ${quietLink(`${icon('landmark', { size: 20 })}${esc(t('Capitol bill page'))}${icon('external-link', { size: 16 })}`, { href: capitolUrl(b), target: '_blank', rel: 'noopener', 'data-ab-go': 'capitol' })}
        ${quietLink(`${icon('printer', { size: 20 })}${esc(t('Print this page'))}`, { 'data-bl-print': '1' })}</div>
    </div></div>`;
}

const base = screen(page);
export default {
  ownTop: true,
  get tab() { return base.tab; }, tabs: true, title: base.title, render: base.render, bar: () => '',
  wire(route) {
    base.wire(route);
    const root = document.querySelector('.bl-page.l4-bill'), b = root && lookup(String(route.num || '').replace(/\s/g, '').toUpperCase(), +route.year || 0); if (!root || !b) return;
    root.querySelectorAll('[data-v2-star]').forEach(el => el.addEventListener('click', async () => { if (el.getAttribute('aria-busy') === 'true') return; el.setAttribute('aria-busy', 'true'); const { flipFollow } = await import('../bill.js'); await flipFollow(b); app.render(); }));
  },
};
