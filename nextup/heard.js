// The hearing itself, for whoever goes or watches (R-438, Nate's yes 25 Dec 2026). One page: when and where, our bills in it with our side, the testimony and the
// talking points, where the members stand, and a box for what was heard. It is saved as a message to the team on the bill, so nothing new is kept anywhere.
import { soon } from './soon.js';
import * as M from './m.js';
import * as A from './act.js';
import * as time from './time.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { PAGE } from './page.js';
import { outcome } from './road.js';

const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s), MARK = 'At the hearing: ';
const up = s => s.charAt(0).toUpperCase() + s.slice(1), link = (kind, id, words) => `<button type="button" class="p-go" ${does('leaf', kind, id)}>${words}</button>`;
const SIDE = { 2: 'We strongly support it', 1.5: 'We support it with changes', 1: 'We support it', 0: 'We are neutral on it', '-1': 'We oppose it', '-2': 'We strongly oppose it' };
const open = new Set();
const key = (h, n) => `heard:${h.id}:${n}`;
// From the day before until two days after, and always for whoever said they are going.
const near = h => { const d = M.dayOf(h.at); return d <= 1 && d >= -2 || M.goingTo(h).includes(M.idOf(M.me())); };

// ---------- who a message reaches ----------
// The same people as the message box on a bill's page (places.js): the leads, the followers, whoever wrote there in the last 30 days, and anybody named with @.
const reach = (n, typed) => { const b = M.bill(n), me = M.me(), l = [...new Set([...b.leads, ...b.followers, ...M.talk(n).filter(t => M.now() - t.at < 720).map(t => t.who), ...M.namedIn(typed || '')])].filter(p => p !== me && p !== 'Someone');
  return l.length ? `Goes by Slack or email to ${M.list(l)}, and anyone you name with @.` : 'Nobody else gets this yet. Name someone with @ and it goes to them by Slack or email.'; };

// ---------- one bill ----------
function testimony(h, n) {
  const b = M.bill(n), ids = h.rows.filter(r => r.bill_id === b.raw.id).map(r => r.id), p = b.past.find(x => ids.includes(x.h?.id));
  if (p) return `<p>Testimony filed by ${p.filer === M.me() ? 'you' : esc(p.filer)}. ${link('past', K.letterKey(n, p), 'Read it')}</p>`;
  const j = M.jobsFor(n).find(j => !j.done && /^(write|fix|approve|second|file|late|check)$/.test(j.kind) && ids.includes(j.h?.id));
  if (j) return `<p>${K.does2(j)}${M.has(j) ? `. <button type="button" class="p-go" ${does('job', j.id)}>Open it</button>` : ''}</p>`;
  if (M.noTestimony(n, h)) return '<p>No testimony from us this time</p>';
  return h.at <= M.now() ? '<p>No testimony from us went in</p>' : b.position == null ? '' : '<p>Nobody writes testimony for it yet</p>';
}
function members(h, n) {
  const k = `${h.id}|${n}`, on = open.has(k), seen = new Set();
  return `<div class="hd-fold"><button type="button" class="hd-stand" aria-expanded="${on}" ${does('heardfold', k)}>Where members stand${line(on ? 'up' : 'down', 24)}</button>${on ? h.by.map(c => { const x = M.committee(c), role = id => x.chairId === id ? 0 : x.vice === id ? 1 : 2;
    const rows = x.members.filter(id => !seen.has(id) && seen.add(id) && M.legislator(id)).sort((a, b) => role(a) - role(b));
    return rows.length ? `<h3>${esc(x.full)}</h3>${rows.map(id => K.standRow(`${link('legislator', id, esc(M.legislator(id).name))}${role(id) < 2 ? `<p>${role(id) ? 'Vice chair' : 'Chair'}</p>` : ''}`, n, id)).join('')}` : ''; }).join('') : ''}</div>`;
}
function said(h, n, one) {
  const k = key(h, n), v = K.drafts[k] || '', l = M.talk(n).filter(t => t.text.startsWith(MARK.trim()) && t.at >= h.at - 72 && t.at < h.at + 72), id = `hd-say-${n.replace(/\W/g, '')}`;
  return `<div class="hd-say">${l.length ? `<ol class="p-tell">${l.map(t => `<li class="${t.who === M.me() ? 'own' : ''}"><p class="p-by">${esc(M.saidBy(t))}</p><p>${esc(t.text)}</p>${t.who === M.me() ? `<button type="button" class="p-back" ${does('untell', t.id)}>Take it back</button>` : ''}</li>`).join('')}</ol>` : ''}<label for="${id}">What did you hear?</label><textarea id="${id}" rows="4" data-draft="${esc(k)}">${esc(v)}</textarea><button type="button" class="btn ${one ? 'main' : 'second'} hd-save" ${does('heardsave', n, h.id)}>Save and tell the team</button><p class="p-reach">${esc(reach(n, v))}</p></div>`;
}
function bill(h, n, one) {
  const b = M.bill(n), o = h.at <= M.now() ? outcome(h, n) : '';
  return `<section class="hd-bill" data-bill="${esc(n)}" aria-label="${esc(b.name)}, ${esc(n)}"><h2 class="d" tabindex="-1">${link('bill', n, K.named(n))}</h2>${o ? `<p class="hd-did">${esc(o)}</p>` : ''}<p class="hd-side">${SIDE[b.position] || 'We have not chosen our side'}</p>${testimony(h, n)}${K.sayIt(n, '<h3>Talking points</h3>')}${members(h, n)}${said(h, n, one)}</section>`;
}

// ---------- the page ----------
function clock(h) {
  if (h.at > M.now()) return `Starts in ${M.left(h.at).replace(/ left$/, '')}`;
  return M.now() - h.at < 3 ? `It began at ${M.time(h.at)}` : `It was ${M.day(h.at)}`;
}
const gone = (title, words, button) => `<div class="pg-lost"><h1 class="d">${esc(title)}</h1>${words ? `<p>${esc(words)}</p>` : ''}${button}</div>`;
const toWeek = `<button type="button" class="btn main" ${does('go', 'week')}>Open Week${line('next', 28)}</button>`;
// An address can outlive its hearing: it was called off, or moved, and the new one has another address.
function missing(id) {
  const m = id.match(/^(.*?)-(\d{7,})/), at = m && time.toT(+m[2] * 6e4), moved = m && M.state().hearings.find(h => !h.cancelled && h.was && h.by.join('-') === m[1] && Math.abs(h.was.at - at) < .02);
  return moved ? gone('This hearing was moved', `It is now ${M.date(moved.at)}, ${M.time(moved.at)}, ${M.roomSay(moved)}.`, `<button type="button" class="btn main" ${does('athearing', moved.id)}>Open it${line('next', 28)}</button>`) : gone('That hearing is not on the calendar', '', toWeek);
}
function page(el, id) {
  const h = M.hearing(id) || M.hearing(`${id}-off`);
  if (!h) return PAGE.draw(el, PAGE.back('Week'), missing(id));
  const rank = n => M.bill(n).position === 'm' ? 1 : 0, ours = h.bills.filter(n => M.bill(n)).sort((a, b) => rank(a) - rank(b)), full = h.cancelled ? [] : ours.filter(n => !rank(n)), watched = h.cancelled ? ours : ours.filter(rank);
  const date = `${M.date(h.at)}, ${M.time(h.at)}`;
  PAGE.draw(el, PAGE.back('Week'), `<div class="hd"><div class="hd-head">${h.cancelled ? '<p class="hd-off">This hearing was called off</p>' : h.was ? `<p class="hd-off">${esc(M.movedFrom(h))}</p>` : ''}<h1 class="d">${h.cancelled ? `<s>${esc(date)}</s>` : esc(date)}</h1>${h.cancelled ? '' : `<p class="hd-clock">${esc(clock(h))}</p>`}<p class="hd-room">${esc(up(M.roomSay(h)))}</p><p>${h.by.map(c => link('committee', c, esc(M.committee(c).full))).join(' and ')}</p>${h.decision ? '<p>For decision only</p>' : ''}${!h.cancelled && h.stream && K.web(h.stream.url) ? `<a class="btn second hd-live" href="${esc(h.stream.url)}" target="_blank" rel="noopener">${esc(h.stream.label)}<span class="sr">, opens YouTube in a new tab</span>${line('play', 28)}</a>` : ''}${full.length > 1 ? `<div class="hd-jump" role="group" aria-label="Our bills in this hearing">${full.map(n => `<button type="button" ${does('heardjump', n)}>${esc(n)}<span class="sr">, ${esc(M.bill(n).name)}</span></button>`).join('')}</div>` : ''}</div>
    <div class="hd-bills">${full.map(n => bill(h, n, full.length === 1)).join('')}${watched.map(n => `<p class="hd-watch">${link('bill', n, K.named(n))}${h.cancelled ? '' : '<span>We only monitor it</span>'}</p>`).join('')}${ours.length ? '' : '<p>None of our bills are in this hearing.</p>'}</div></div>`);
}

if (soon.hearing) {
  K.heardBtn = h => !h.cancelled && near(h) ? `<button type="button" class="btn second hd-go" ${does('athearing', h.id)}>At the hearing${line('next', 28)}</button>` : '';
  APP.views.hearing = { draw: page };
  // app.js knows no address of this shape: it lands on the page for unknown ones, which hands it on to the section of its own. (#hearing/<id>)
  const lost = APP.views.lost, was = lost.draw, all = APP.draw;
  APP.draw = () => { const s = $('#v-hearing'); if (s) s.hidden = true; all(); };
  lost.draw = el => { const m = String(APP.arg || '').match(/^hearing\/(.+)$/i); if (!m) return was.call(lost, el); el.hidden = true; const s = $('#v-hearing'); s.hidden = false; page(s, m[1]); setTimeout(() => { if (!s.hidden) document.title = 'Hearing, HIPHI'; }); };
  Object.assign(APP.verbs, {
    athearing: id => APP.open('lost', `hearing/${id}`),
    heardfold: k => { open.has(k) ? open.delete(k) : open.add(k); APP.draw(); $(`#v-hearing [data-do=heardfold][data-a="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); },
    heardjump: n => { const s = $(`#v-hearing .hd-bill[data-bill="${CSS.escape(n)}"]`); if (!s) return; s.scrollIntoView({ block: 'start', behavior: APP.calm.matches ? 'auto' : 'smooth' }); $('h2', s).focus({ preventScroll: true }); },
    heardsave: async (n, id) => {
      const h = M.hearing(id), k = key(h, n), t = (K.drafts[k] || '').trim(), field = () => $(`#v-hearing [data-draft="${CSS.escape(k)}"]`); if (!t) return field()?.focus();
      if (!await APP.change(() => A.tell(n, MARK + t), { stay: true })) return;      // not saved: the words stay in the box
      delete K.drafts[k]; APP.draw(); $(`#v-hearing .hd-bill[data-bill="${CSS.escape(n)}"] [data-do=untell]`)?.focus({ preventScroll: true });
    },
  });
  document.addEventListener('input', ev => { const k = ev.target.dataset?.draft; if (k?.startsWith('heard:')) ev.target.closest('.hd-say').querySelector('.p-reach').textContent = reach(k.split(':')[2], ev.target.value); });
}
