// Look 4 (R-412, step 6): You (N3), and the help, sign-in, alerts and privacy pages that share More's module.
// Only #/more is drawn here; the other four are today's pages, served by pub/more.js, and take look 4's colours from kit.css.
// Today's You is pub/rec/you.js youView(). Its profile block (Get alerts, Make your profile, Sign in), its lawmakers line, Help row,
// the event row, the About fold and the partner card are NOT retyped: this screen asks youView() for its markup and takes those parts
// out of it, so the words and links are today's, character for character. The "After you acted" rows are the session page's
// own (pub/home.js recapView), taken the same way, so a row's words and its Your letter button are today's.
// The lei counts what the person did this session as the session page counts it: testimony, emails, legislator emails, hearings
// gone to (once the hearing has started) and shares, one flower each. There are no milestone chips here (the brief).
import { S, esc, icon, issuesLink, app, sessionInfo, myActions, anyHearing, followedIssues, spaced } from '../core.js';
import { t, tn } from '../i18n.js';
import { langPicker, wireLangPicker } from '../langpick.js';
import { myName } from '../myprofile.js';
import { issueMark, loadMarks, MARK } from '../art.js';
import { issuesOf } from '../core.js';
import { sessionWhere, wireKept } from '../myletters.js';
import { hero, heroTop, sectionHead, row, secondButton, quietLink, lei, leiCount } from './kit.js';
import more from '../more.js';
import * as rec from '../rec/you.js';
export * from '../more.js';

let marksOk = false;

// ---- the recap's rows, from today's session page (loaded once, then the screen draws again) ----
let home = null, homeLoad = null;
const loadHome = () => homeLoad ||= import('../home.js').then(m => { home = m.default; app.render(); }).catch(e => { console.error(e); });
function actedRows() {
  if (!home || !S.featured || !S.pool) return [];
  let doc; try { doc = new DOMParser().parseFromString(home.render({ name: 'recap' }), 'text/html'); } catch (e) { console.error(e); return []; }
  return [...doc.querySelectorAll('.hm-rcp .hm-impw, .hm-rcp .hm-imps > a.hm-imp')].map(w => {
    const a = w.matches('a') ? w : w.querySelector('a.hm-imp'); if (!a) return null;
    const num = a.querySelector('.hm-impr b')?.textContent || '', b = [...(S.pool?.bills || []), ...(S.bills || [])].find(x => spaced(x.bill_number) === num);
    return { href: a.getAttribute('href'), title: a.querySelector('.hm-impt')?.innerHTML || '', said: a.querySelector('.hm-impr')?.innerHTML || '',
      next: a.querySelector('.hm-impnext')?.innerHTML || '', letters: w.querySelector('.hm-implet')?.innerHTML || '', mark: b ? issueMark(issuesOf(b)[0], { size: 44 }) : '' };
  }).filter(Boolean);
}
// What the session page counts as an action: this year's, and "I plan to go" only once the hearing has started.
function counts() {
  const si = sessionInfo(), yr = si.phase === 'in' ? si.yr : si.recapYear, nActs = leiCount();
  const iss = followedIssues().length, nFol = iss || (S.bills || []).filter(b => !b.session_year || b.session_year === yr).length;
  return { yr, so: si.phase === 'in', actions: nActs, followed: nFol, ofIssues: !!iss };
}
const stat = (n, label) => `<div class="l4y-stat"><span class="l4y-n">${n}</span><span class="l4y-l">${esc(label)}</span></div>`;

// ---- today's parts, lifted from youView() ----
function parts() {
  const doc = new DOMParser().parseFromString(rec.youView(), 'text/html'), q = s => doc.querySelector(s);
  const rows = [...doc.querySelectorAll('.rc-rows > li:not(.yu-event)')].map(li => ({ href: li.querySelector('a')?.getAttribute('href') || '', name: li.querySelector('.rc-rname')?.innerHTML || '', text: li.querySelector('.rc-rstat')?.innerHTML || '' }))
    .filter(r => r.href !== '#/recap');   // "Your session" is this page's top now
  return { me: q('.yu-me')?.outerHTML || '', signin: q('.yu-in')?.outerHTML || '', group: [...doc.querySelectorAll('.pt-you')].map(x => x.outerHTML).join(''), rows,
    event: q('.yu-event')?.innerHTML || '', about: q('.yu-about')?.innerHTML || '', privacy: q('a.yu-fl[href="#/privacy"]')?.innerHTML || '', practice: q('[data-yu-practice]')?.outerHTML || '',
    src: q('.yu-src')?.innerHTML || '' };
}
const infoRow = r => `<a class="l4y-info" href="${esc(r.href)}"><span class="l4y-info-t"><span class="l4y-info-a">${r.name}</span><span class="l4y-info-b">${r.text}</span></span>${icon('chevron-right', { size: 20 })}</a>`;

function youScreen() {
  if (!marksOk) { marksOk = true; loadMarks().then(() => app.render()); }
  loadHome(); rec.youCss?.();
  const c = counts(), p = parts(), first = (myName() || '').trim().split(/\s+/)[0], acted = actedRows(), iss = followedIssues();
  const greeting = first ? t('Aloha, {name}', { name: first }) : t('Aloha');
  const top = heroTop({ greeting }).replace('<div class="l4-top">', `<div class="l4-top"><span class="l4y-logo" aria-hidden="true">${MARK}</span>`);
  const body = `<h1 class="l4y-h1">${c.so ? t('Your {y} session so far', { y: c.yr }) : t('Your {y} session', { y: c.yr })}</h1>
    <div class="l4y-stats">${stat(c.actions, c.actions === 1 ? t('action') : t('actions'))}${stat(c.followed, c.ofIssues ? (c.followed === 1 ? t('issue followed') : t('issues followed')) : (c.followed === 1 ? t('bill followed') : t('bills followed')))}</div>`;
  const flowers = Math.min(7, c.actions);
  const leiSay = c.actions ? `<b>${tn(flowers, 'flower')} so far.</b> ${t('Each time you speak up, one more opens.')}` : t('Each time you speak up, a flower opens.');
  return `<div class="l4y">${hero({ top, body })}
    <div class="l4y-main">
    <section class="l4-section"><div class="l4-head"><h2>${t('Your lei')}</h2></div>${lei(flowers)}<p class="l4y-lei">${leiSay}</p></section>
    ${acted.length ? `<section class="l4-section">${sectionHead(t('After you acted'))}<div class="l4-list">${acted.slice(0, 3).map(r => `<div class="l4y-act"><a class="l4-row" href="${esc(r.href)}">${r.mark ? `<span class="l4-mark">${r.mark}</span>` : ''}<span class="l4-row-text"><span class="l4-row-t">${r.title}</span><span class="l4-row-s">${r.said}</span>${r.next ? `<span class="l4-row-s">${r.next}</span>` : ''}</span><span class="l4-chev">${icon('chevron-right', { size: 20 })}</span></a>${r.letters ? `<div class="l4y-let">${r.letters}</div>` : ''}</div>`).join('')}</div>${acted.length > 3 ? quietLink(t('See all {n}', { n: acted.length }), { href: '#/recap' }) : ''}</section>` : ''}
    <section class="l4-section l4y-profile">${p.me}${p.signin}${p.group}</section>
    ${iss.length ? `<section class="l4-section">${sectionHead(t('Your issues'))}<div class="l4-list">${iss.map(i => row({ title: i.name, href: `#/issue/${i.slug}`, mark: issueMark(i, { size: 44 }) })).join('')}</div>${quietLink(`${t('Follow more issues')} ›`, { href: '#/find' })}</section>` : `<section class="l4-section">${quietLink(`${t('Follow more issues')} ›`, { href: '#/find' })}</section>`}
    <nav class="l4y-infos" aria-label="${esc(t('You'))}">${p.rows.map(infoRow).join('')}<button type="button" class="l4y-info l4y-again" data-l4y-again><span class="l4y-info-t"><span class="l4y-info-a">${t('See the first visit again')}</span><span class="l4y-info-b">${t('What you follow stays as it is.')}</span></span>${icon('chevron-right', { size: 20 })}</button>${p.event ? `<div class="l4y-event">${p.event}</div>` : ''}</nav>
    ${issuesLink() ? `<div class="l4y-keep">${secondButton(t('Send my issues to a friend'), { 'data-mr-keep': '1' })}<span class="l4-note">${t('A link that follows your issues on any phone. No account needed.')}</span></div>` : ''}
    <nav class="l4y-foot" aria-label="${esc(t('About this tracker'))}">
      <button type="button" class="l4-quiet" data-yu-about aria-expanded="${!!S.yuAbout}" aria-controls="yu-about">${t('About HIPHI')}</button><span aria-hidden="true">·</span>
      <a class="l4-quiet" href="#/privacy">${p.privacy}</a>
      <a class="l4-quiet" href="#/groups">${t('For advocacy groups')}</a>${p.practice ? p.practice.replace('class="yu-fl"', 'class="l4-quiet"') : ''}
    </nav>
    <div class="l4y-about" id="yu-about"${S.yuAbout ? '' : ' hidden'}>${p.about}</div>
    ${langPicker('mr-lang')}
    <div class="l4y-where">${sessionWhere()}<p class="l4y-src">${p.src}</p></div>
    </div></div>`;
}
function wireYou() {
  const root = document.querySelector('#main .l4y'); if (!root) return;
  wireLangPicker(); wireKept(root);
  const b = root.querySelector('[data-yu-about]'), box = root.querySelector('#yu-about');
  if (b && box) b.onclick = () => { S.yuAbout = !S.yuAbout; b.setAttribute('aria-expanded', String(S.yuAbout)); box.hidden = !S.yuAbout; };
  // R-418: the first visit again, from the welcome; start.js is asked for at the tap (nothing new is fetched before it).
  root.querySelector('[data-l4y-again]')?.addEventListener('click', async () => { try { (await import('../start.js')).replayBegin(); app.go('#/start/1'); } catch (e) { console.error(e); } });
  root.querySelector('[data-mr-keep]')?.addEventListener('click', async () => { (await import('../askfriend.js')).askFriend({ mine: true }); });
}

export default {
  ...more,
  ownTop: route => (route?.name || 'more') === 'more',
  render(route) { return route?.name === 'more' || !route?.name ? youScreen() : more.render(route); },
  wire(route) { return route?.name === 'more' || !route?.name ? wireYou() : more.wire(route); },
};
