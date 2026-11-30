// Look 4 (R-412): Home in its states. Mockups: Mix-Home (testimony due), K1 (the last day), K2 (deadline passed, hearing ahead), K3 (a bill waiting
// for a hearing), K4 (nothing due) and N6 (good news after a hearing). One thing to do, no carousel: the soonest of what today's calm Home would
// lead with (pub/calm/home.js: the testimony due, then late testimony, then a hearing ask, merged by when each runs out), drawn in the ocean hero
// with the deadline block, then "Also this week" and "Waiting for a hearing" as plain rows, then the lei. When nothing is due, good news a person
// helped bring about (calmParts.goodNews) leads (N6), else "You're all caught up" (K4).
// What this does not draw (it hands the page to today's calm Home instead, which still works under look 4): someone who follows nothing yet,
// the Legislature on break (the off-season Home), and the session recap (#/recap). Not drawn here yet: the plan-to-go slide, the friend reminder
// slide, the "Mahalo" slide right after sending (the next state shows at once) and the newcomer's story card.
import { S, app, esc, nick, billPath, openActions, settledOn, followedIssues, issueBills, followsAnything, sessionInfo, hiT, hstDay, testimonyDraft, issuesOf,
  codesOf, agrees, asSentence, chairContacts, myActions, dateLong, timeWord, dayWord, DEMO, suggestionList, recommendations, dismissed, issueFollowed, alive, HST } from '../core.js';
import { btn } from '../ui.js';
import { t, tn } from '../i18n.js';
import { actionCard, wireActions, wireNudge, testimonyTime } from '../actions.js';
import { issueBand, issueMark, loadMarks, HELLO, MARK } from '../art.js';
import { reduced } from '../fx.js';
import { GOAL } from '../calm/goals.js';
import { what } from '../mybills.js';
import calm from '../calm/home.js';
import { calmParts as P, wireExtras } from '../home.js';
import { posInfo, icon } from '../kernel.js';
import { hero, actions, deadline, deadlineState, dueLine, quietLink, sectionHead, row, lei, leiCount } from './kit.js';

export * from '../calm/home.js';

const CH = { S: 'Senate', H: 'House' }, NUM = ['', 'One', 'Two', 'Three', 'Four', 'Five'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const spaced = b => (b.bill_number || '').replace(/^([A-Z]+)(\d+)$/, '$1 $2');
const name = b => nick(b) || what(b, 200);
// The kit's billRow puts "SB 2175 · HIPHI supports" under every bill; Home's rows say their own due line, so the number goes in the same place (a twin has the same short name).
const idLine = b => [spaced(b), posInfo(b)?.text].filter(Boolean).join(' · ');

// ---- which Home: this one, or today's ----
const ready = () => !!(S.featured && S.pool);
// While the first draw is early (S.early: the pool is not in yet) the calm Home draws the between-sessions and recap cases; in session it waits.
const handsOver = route => (ready() || S.early) && (route?.name === 'recap' || !followsAnything() || sessionInfo().phase !== 'in');

// ---- what there is to do (the same choices as calm/home.js dueAll, lateAll, deckOf) ----
const dueAll = () => { const week = Date.now() + 7 * 864e5;
  return P.twinCards(openActions(S.bills, S.hearings).filter(x => !x.late && !settledOn(x.b, x.h) && x.h.testimony_deadline && Date.parse(x.h.testimony_deadline) < week)
    .sort((x, y) => x.h.testimony_deadline.localeCompare(y.h.testimony_deadline))); };
const lateAll = () => openActions(S.bills, S.hearings).filter(x => x.late && !settledOn(x.b, x.h)).sort((x, y) => x.h.scheduled_at.localeCompare(y.h.scheduled_at));
function deckOf(due, late, asks) {
  const on = kind => x => ({ kind, x, b: x.b, t: kind === 'ask' ? hiT(x.st.deadline.date) : Date.parse(kind === 'late' ? x.h.scheduled_at : x.h.testimony_deadline) });
  const timed = [...due.map(on('due')), ...(due.length ? [] : late.map(on('late'))), ...asks.map(on('ask'))].sort((x, y) => x.t - y.t);
  return due.length ? [...timed, ...late.map(on('late'))] : timed;
}
const looseBills = () => S.bills.filter(b => S.direct?.has(b.id) && !S.viaIssues?.has(b.id) && S.watch?.has(b.id));
const issueFor = b => followedIssues().find(i => issueBills(i).includes(b.id)) || issuesOf(b)[0] || null;
// The heading says the goal (calm/goals.js); a person who sees it differently from HIPHI, or an issue with no line yet, gets the name.
const goalOf = b => { const i = issueFor(b); return (agrees(b) !== false && i && GOAL[i.slug]) || (i ? i.name : name(b)); };
const whoHears = code => { const cs = codesOf(code), ch = CH[S.committees?.[cs[0]]?.chamber] || '';
  return cs.length > 1 ? `${NUM[cs.length] || cs.length} ${ch ? ch + ' ' : ''}committees` : `The ${ch ? ch + ' ' : ''}committee`; };
const dayLong = iso => { const d = dayWord(iso);
  if (/^today/.test(d)) return 'today'; if (/^tomorrow/.test(d)) return 'tomorrow';
  return Date.parse(iso) - Date.now() < 6 * 864e5 ? new Date(iso).toLocaleDateString('en-US', { timeZone: HST, weekday: 'long' }) : 'on ' + new Date(iso).toLocaleDateString('en-US', { timeZone: HST, month: 'short', day: 'numeric' }); };
const picture = b => `<div class="l4h-pic">${(b && issueBand(issueFor(b), DEMO)) || HELLO.replace('<svg class="art art-hello"', '<svg class="art art-hello" preserveAspectRatio="xMidYMax slice"')}</div>`   // the quiet state draws the welcome's ʻohana (K4-Home-Quiet);
const mark = b => issueMark(issueFor(b), { size: 44 });

// The action card's own buttons are written once, in actions.js; the hero takes its main button from the card's HTML (as calm/home.js cardParts does).
function cardGo(b, h, why) {
  const tpl = document.createElement('template'); tpl.innerHTML = actionCard(b, h, { focus: true, why, twin: S.hmTwins?.get(b.id) || null, heading: 'h2' });
  const a = tpl.content.querySelector('.acard'), col = a?.querySelector('.btncol'); if (!col) return { go: '', before: '' };
  col.querySelector('[data-moreways]')?.remove();
  const SAID = '.acband, .acrow, .achead, .acwhat, p.meta, p.ask, p.why, p.due, p.proof, p.note, .suggestbar';
  // The card's done box (loud, on its own) becomes the bill page's quiet line: the same words and Undo, drawn as l4-done (pub/l4/bill.js).
  const before = []; let done = ''; for (const el of a.children) { if (el === col) break;
    if (el.matches('.donebox')) { const u = el.querySelector('[data-undo]'), say = el.querySelector(':scope > span')?.textContent || '';
      done = `<p class="l4-done v2-done" role="status">${icon('circle-check')}<span>${esc(say)}</span>${u ? u.outerHTML : ''}</p>`; }
    else if (!el.matches(SAID)) before.push(el.outerHTML); }
  return { go: col.innerHTML.trim(), before: done + before.join(''), mailed: !!done };
}

// ---- the model: which state, and what each part says ----
function model() {
  const due = dueAll(), late = lateAll(), asks = P.oneIdeaAsks(due), deck = deckOf(due, late, asks), lead = deck[0] || null;
  const m = { deck, lead, kind: lead ? lead.kind : '' };
  if (lead) return m;
  const g = P.goodNews().find(x => ['passed', 'law', 'heard', 'held'].includes(x.kind));
  if (g) { m.kind = 'good'; m.g = g; return m; }
  m.kind = 'quiet'; return m;
}
function lateWas(h) { const d = h.testimony_deadline || h.scheduled_at; return hstDay(Date.now()) === hstDay(d) ? `${t('today')} ${timeWord(d)}` : `${dateLong(d)} ${t('at')} ${timeWord(d)}`; }

function heroParts(m) {
  if (m.kind === 'due' || m.kind === 'late') {
    const { b, h } = m.lead.x, late = m.kind === 'late', n = codesOf(h.committee).length;
    const hears = `${whoHears(h.committee)} ${n > 1 ? 'hear' : 'hears'} it ${dayLong(h.scheduled_at)}.`;
    const opp = /oppose/.test(b.hiphi_position || ''), differs = agrees(b) === false;
    const ask = late ? 'You can still send testimony.' : differs ? 'You see this one differently from HIPHI, and you can still tell them what you think.' : b.hiphi_action ? esc(b.hiphi_action) : `A short note from you can help ${opp ? 'stop it' : 'it pass'}.`;
    const g = P.goodNews().find(x => x.b.id === b.id), why = g ? asSentence(P.momentText(g)).replace(/([^.!?])$/, '$1.') + ' ' : '';
    const { go, before, mailed } = cardGo(b, h, g ? P.momentText(g) : undefined);
    const note = late ? 'It will be marked late and may not be read before the vote.' : cap(testimonyTime().replace(/ min\b/, ' minutes'));
    return { b, dl: deadline({ due: h.testimony_deadline || h.scheduled_at, hearing: h.scheduled_at }), kicker: spaced(b), h1: goalOf(b), lede: `${esc(why)}${esc(hears)} ${late ? esc(ask) : ask}`, go, before, note, email: mailed ? null : { b, h }, art: picture(b) };
  }
  if (m.kind === 'ask') {
    const { b, st } = m.lead.x, chairs = chairContacts(st.committee).length > 1 ? 'chairs' : 'chair';
    return { b, dl: deadline({ needsBy: String(st.deadline.date).slice(0, 10) }), kicker: '', h1: t('{name} needs a hearing', { name: name(b) }), lede: esc(t('Ask the committee chair to schedule one.')),
      go: btn(`Ask the ${chairs} for a hearing`, { kind: 'primary', icon: 'mail', full: true, href: billPath(b), attrs: { 'data-hm-ask': b.bill_number, 'data-hm-act': '1' } }), note: t('About 2 minutes'), art: picture(b) };
  }
  if (m.kind === 'good') {
    const g = m.g, K = { passed: [t('Passed'), g.amended ? t('with changes') : ''], law: [t('Became law'), ''], heard: [t('Got a hearing'), ''], held: [t('Put on hold'), ''] }[g.kind];
    const when = new Date(g.h ? g.h.scheduled_at : g.at), day = when.toLocaleDateString('en-US', { timeZone: HST, weekday: 'short', month: 'short', day: 'numeric' });
    const cm = g.h ? P.who(g.h.committee) : '', count = [day, cm && (/Committee$/.test(cm) ? cm : `${cm} ${t('Committee')}`)].filter(Boolean).join(' · ');
    const dl = `<div class="l4-dl" data-dl="good"><div class="l4-dl-label">${esc(t('Good news'))}</div><div class="l4-dl-when"><span class="l4-dl-day">${esc(K[0])}</span>${K[1] ? `<span class="l4-dl-time">${esc(K[1])}</span>` : ''}</div><div class="l4-dl-count">${esc(count)}</div></div>`;
    return { b: g.b, dl, kicker: spaced(g.b), h1: name(g.b), lede: esc(P.momentText(g)), go: btn(t('Share the good news'), { kind: 'primary', full: true, attrs: { 'data-l4-share': g.b.id } }),
      note: t('Send this bill to someone who cares about it.'), art: picture(g.b), label: t('Spread the word') };
  }
  const iss = followedIssues(), ids = new Set(iss.flatMap(issueBills)), bs = S.bills.filter(x => ids.has(x.id)), over = bs.length && !bs.some(alive) && !looseBills().some(alive);
  return { dl: '', kicker: '', h1: over ? (iss.length > 1 ? t('Your issues are done for this year') : t('Your issue is done for this year')) : t('You’re all caught up'),
    lede: esc(over ? t('Bills that did not pass can come back next session. Other bills are still moving and need voices.')
      : t('Nothing needs you right now. When one of the bills on your issues has a hearing, a simple way to help shows up here.')), go: '', art: picture(null) };
}

// ---- rows ----
// One look-4 row for a deck entry (Home's "Also this week" and "Waiting" rows, and the Take action page's rows, R-424): same words either way.
function rowOf(e) {
  if (e.kind === 'ask') { const { b, st } = e.x;
    return { sub: `${t('Needs a hearing by')} ${dateLong(st.deadline.date + 'T12:00:00-10:00')}`, html: row({ title: name(b), sub: `${t('Needs a hearing by')} ${dateLong(st.deadline.date + 'T12:00:00-10:00')}`, sub2: idLine(b), href: billPath(b), mark: mark(b) }) }; }
  const sub = e.kind === 'late' ? `${t('Deadline passed')} ${lateWas(e.x.h)}` : dueLine(deadlineState({ due: e.x.h.testimony_deadline, hearing: e.x.h.scheduled_at }), true);
  return { sub, html: row({ title: name(e.b), sub, sub2: idLine(e.b), tone: 'amber', href: billPath(e.b), mark: mark(e.b) }) };
}
function otherRows(m) { return m.deck.filter(e => e !== m.lead && (e.kind === 'due' || e.kind === 'late')).map(rowOf); }
const waitingRows = m => m.deck.filter(e => e !== m.lead && e.kind === 'ask').map(e => { const { b, st } = e.x;
  return row({ title: name(b), sub: `${t('Needs a hearing by')} ${dateLong(st.deadline.date + 'T12:00:00-10:00')}`, sub2: idLine(b), href: billPath(b), mark: mark(b) }); });
// One flower for each hearing they sent testimony or an email on, or each bill they wrote their legislators about.
const flowers = () => Math.min(7, leiCount());
// Asks on issues they do not follow with a hearing this week (calm/home.js alsoDue): Find's "Needs voices this week".
function alsoDue() {
  const skip = dismissed(), now = Date.now(), week = now + 7 * 864e5;
  const ok = r => { const h = r.st?.hearing; return !!h && !skip.has(r.b.id) && Date.parse(h.scheduled_at) > now && Date.parse(h.scheduled_at) < week && !issuesOf(r.b).some(issueFollowed); };
  return suggestionList(4).some(ok) || recommendations(200).some(ok);
}

// The bill's name (and its number line) is one link to the bill's page (Nate 29 Nov); the orange button stays the one main action. No bill named (quiet): plain words.
const nameLink = p => { const k = p.kicker ? `<div class="l4-kicker">${esc(p.kicker)}</div>` : '', h = `<h1 class="l4-h1">${esc(p.h1)}</h1>`;
  return p.b ? `<a class="l4h-name" href="${esc(billPath(p.b))}">${k}${h}</a>` : k + h; };
// What the orange button points at (pub/l4/speak.js, the Speak up tab): { href, kind: 'due' | 'late' | 'ask' } from the same model Home draws, or null.
export function askTarget() {
  if (!ready() || handsOver({ name: 'home' })) return null;
  const m = model(); return m.lead && ['due', 'late', 'ask'].includes(m.kind) ? { href: billPath(m.lead.b), kind: m.kind } : null;
}
// The Take action page (pub/l4/speak.js, R-424): the person's own items in Home's order, the first drawn as Home's lead, the rest as rows.
// null until the data is in. Marks are loaded here too, so the rows' issue marks fill in.
export function takeAction() {
  if (!ready()) return null;
  if (!marksAsked) { marksAsked = true; loadMarks().then(() => { if (document.querySelector('#main .l4s')) app.render(); }); }
  const due = dueAll(), deck = deckOf(due, lateAll(), P.oneIdeaAsks(due)), lead = deck[0] || null;
  state = { deck, lead, kind: lead ? lead.kind : '' };
  const p = lead && ['due', 'late', 'ask'].includes(lead.kind) ? heroParts(state) : null;
  return { lead: p && { kind: lead.kind, ...p, nameLink: nameLink(p) }, rows: deck.slice(1).map(rowOf) };
}
let marksAsked = false, state = null;
function render(route) {
  if (handsOver(route)) { state = null; return calm.render(route); }
  if (!ready()) return '<div class="l4h-wait" aria-busy="true"></div>';
  if (!marksAsked) { marksAsked = true; loadMarks().then(() => { if (document.querySelector('#main .l4h')) app.render(); }); }
  const m = state = model(), p = heroParts(m), nm = P.myName(), fin = P.welcomed() && P.finNow();
  const hi = fin ? (nm ? t('Mahalo, {name}!', { name: nm }) : t('Mahalo for joining in!')) : `${t('Aloha')}${nm ? `, ${nm}` : ''}`;
  const top = `<div class="l4-top"><span class="l4-round l4h-logo" role="img" aria-label="Hawaiʻi Public Health Institute">${MARK}</span><div class="l4-greet">${esc(hi)}</div></div>`;
  const body = `${p.dl}<div class="l4h-words">${nameLink(p)}<p class="l4-lede">${p.lede}</p></div>${p.art}`;
  const second = p.email ? btn(t('Send a quick email · 2 min'), { kind: 'secondary', full: true, attrs: { 'data-mailwalk': `${p.email.b.id}|${p.email.h.id}` } }) : '';
  const act = p.go ? actions(`<div class="l4h-go">${p.before || ''}${p.go}${p.note ? `<span class="l4-note">${esc(p.note)}</span>` : ''}</div>${second}`, p.label || t('Speak up')) : '';
  const others = otherRows(m), waits = waitingRows(m);
  const lastDay = m.lead?.kind === 'due' && deadlineState({ due: m.lead.x.h.testimony_deadline })?.kind === 'last';
  const todayOnly = lastDay && others.length && others.every(r => /today/i.test(r.sub));
  const sections = [];
  if (others.length) sections.push(`<section class="l4-section">${sectionHead(todayOnly ? t('Also today') : t('Also this week'))}<div class="l4-list">${others.map(r => r.html).join('')}</div></section>`);
  if (waits.length) sections.push(`<section class="l4-section">${m.kind === 'ask' ? sectionHead(t('Also waiting for a hearing')) : sectionHead(t('Waiting for a hearing'), t('Open one to ask the chair for a hearing.'))}<div class="l4-list">${waits.join('')}</div></section>`);
  if (m.kind === 'quiet') {
    const rows = [...followedIssues().map(i => row({ title: i.name, href: `#/issue/${i.slug}`, mark: issueMark(i, { size: 44 }) })), ...looseBills().map(b => row({ title: name(b), sub2: idLine(b), href: billPath(b), mark: mark(b) }))];
    sections.push(`<section class="l4-section">${sectionHead(t('Your issues'))}<div class="l4-list">${rows.join('')}</div>${alsoDue() ? `<p class="l4h-more">${quietLink(t('See what needs voices this week'), { href: '#/find', 'data-hm-voices': '' })}</p>` : ''}</section>`);
  }
  const n = flowers();
  sections.push(`<section class="l4-section l4h-lei">${sectionHead(t('Your lei'))}${lei(n)}<p><b>${esc(n === 0 ? t('No flowers yet.') : `${tn(n, 'flower')} ${t('so far.')}`)}</b> ${esc(t('Each time you speak up, one more opens.'))}</p></section>`);
  return `<div class="l4h" data-l4h="${m.kind}">${hero({ top, body })}${act}<div class="l4h-main">${sections.join('')}</div></div>`;
}

function wire(route) {
  if (handsOver(route)) { calm.wire?.(route); return; }
  const root = document.querySelector('#main .l4h'); if (!root) return;
  wireRoot(root); P.finFx?.();
  wireRest(root);
}
// The orange button, the nudge and the letter buttons: shared by Home and the Take action page (the page's root is any element holding them).
export function wireRoot(root) {
  wireActions(root); wireNudge(root); wireExtras(root);
  // The letter buttons open the three-screen letter (app.openLetter2) the moment it exists, as Home does under ?v2=1 (calm/home.js wireWeek).
  root.querySelectorAll('[data-helper], [data-mailwalk]').forEach(el => {
    const was = el.onclick, email = el.hasAttribute('data-mailwalk'), [bid, hid] = email ? el.dataset.mailwalk.split('|') : [el.dataset.bill, el.dataset.helper];
    el.onclick = e => { const b = S.bills.find(x => x.id === bid) || state?.lead?.b;
      if (!(app.openLetter2 && b)) return was?.call(el, e);
      app.openLetter2(b, email ? 'email' : 'testimony', !email && testimonyDraft(S.hearings.find(x => x.id === hid)) ? { resume: true } : undefined); };
  });
}
function wireRest(root) {
  // "See what needs voices this week": Find, then down to its heading.
  root.querySelectorAll('[data-hm-voices]').forEach(el => el.addEventListener('click', () => { const t0 = performance.now(), tick = () => { const h = document.getElementById('fd-voices-h');
    if (h) { h.setAttribute('tabindex', '-1'); h.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); h.focus({ preventScroll: true }); return; }
    if (performance.now() - t0 < 6000 && /^#\/find/.test(location.hash)) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
  // Good news is shown once (put aside when seen, as calm Home does); "Share the good news" opens the share sheet with today's words.
  const g = state?.g; if (g) P.seeMoment(g);
  root.querySelectorAll('[data-l4-share]').forEach(el => el.onclick = async () => { if (!g) return;
    const how = await (await import('../askfriend.js')).askFriend({ b: g.b, h: g.h || null, did: g.did, acted: true, law: g.kind === 'law' }); if (how) app.render(); });
}

export default { tab: 'home', tabs: true, ownTop: route => ready() && !handsOver(route), title: route => calm.title(route), render, wire };
