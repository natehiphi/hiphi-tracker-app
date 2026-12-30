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
import { reach, reachWords, leftOut } from './reach.js';
import { isDecision } from '../staff6/model.js';

const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s), MARK = 'At the hearing: ';
const up = s => s.charAt(0).toUpperCase() + s.slice(1), link = (kind, id, words) => `<button type="button" class="p-go" ${does('leaf', kind, id)}>${words}</button>`;
const SIDE = { 2: 'We strongly support it', 1.5: 'We support it with changes', 1: 'We support it', 0: 'We are neutral on it', '-1': 'We oppose it', '-2': 'We strongly oppose it' };
const open = new Set();
const key = (h, n) => `heard:${h.id}:${n}`;
// From the day before until two days after, and always for whoever said they are going.
const near = h => { const d = M.dayOf(h.at); return d <= 1 && d >= -2 || M.goingTo(h).includes(M.idOf(M.me())); };

// ---------- who a message reaches ----------
// The button says what pressing it will do: a lead of a bill nobody follows must not leave believing the team knows.
const saveWords = l => !l.length ? 'Save' : `Save and tell ${l.length > 2 ? `${l.length} people` : M.list(l)}`;
const whoOf = (n, hid, v) => K.whoRow(n, v, p => does('heardname', `${n}|${hid}`, p));

// ---------- one bill ----------
// A committee can meet twice on a bill, or decide on a later day, and each is a hearing of its own: when this one has nothing, what was filed or is still to do
// with the same committee is said, with its own day, before anything says there is none.
const DOING = /^(write|fix|approve|second|file|late|check)$/;
const filed = (n, p, on) => `<p>Testimony filed by ${p.filer === M.me() ? 'you' : esc(p.filer)}${on}. ${link('past', K.letterKey(n, p), 'Read it').replace('p-go', 'p-go hd-open')}</p>`;
const doing = j => `<p>${K.does2(j)}${M.has(j) ? `. <button type="button" class="p-go hd-open" ${does('job', j.id)}>Open it</button>` : ''}</p>`;
function testimony(h, n) {
  const b = M.bill(n), rows = h.rows.filter(r => r.bill_id === b.raw.id), ids = rows.map(r => r.id), codes = rows.map(r => r.committee), jobs = M.jobsFor(n).filter(j => !j.done && DOING.test(j.kind));
  const own = b.past.find(x => ids.includes(x.h?.id)); if (own) return filed(n, own, '');
  const job = jobs.find(j => ids.includes(j.h?.id)); if (job) return doing(job);
  if (M.noTestimony(n, h)) return '<p>No testimony from us this time</p>';
  const at = p => p.h ? time.toT(p.h.scheduled_at) : p.t;
  const before = b.past.filter(p => codes.includes(p[0]) && +p[1] === +M.state().year && at(p) <= h.at).sort((x, y) => at(y) - at(x))[0]; if (before) return filed(n, before, ` for ${esc(M.date(at(before)))}`);
  const open = jobs.find(j => codes.includes(j.h?.committee)); if (open) return doing(open);
  return h.at <= M.now() ? '<p>No testimony from us went in</p>' : b.position == null ? '' : '<p>Nobody writes testimony for it yet</p>';
}
// "For decision only" is each bill's own row's word: one sitting can hear some bills and only decide on others.
const deciding = (h, n) => h.rows.filter(r => r.bill_id === M.bill(n).raw.id).every(isDecision);
function members(h, n) {
  const k = `${h.id}|${n}`, on = open.has(k), seen = new Set();
  return `<div class="hd-fold"><button type="button" class="hd-stand" aria-expanded="${on}" ${does('heardfold', k)}>Where members stand${line(on ? 'up' : 'down', 24)}</button>${on ? h.by.map(c => { const x = M.committee(c), role = id => x.chairId === id ? 0 : x.vice === id ? 1 : 2;
    const rows = x.members.filter(id => !seen.has(id) && seen.add(id) && M.legislator(id)).sort((a, b) => role(a) - role(b));
    return rows.length ? `<h3>${esc(x.full)}</h3>${rows.map(id => K.standRow(`${link('legislator', id, esc(M.legislator(id).name))}${role(id) < 2 ? `<p>${role(id) ? 'Vice chair' : 'Chair'}</p>` : ''}`, n, id)).join('')}` : ''; }).join('') : ''}</div>`;
}
function said(h, n, one) {
  const k = key(h, n), v = K.drafts[k] || '', l = M.talk(n).filter(t => t.text.startsWith(MARK.trim()) && t.at >= h.at - 72 && t.at < h.at + 72), id = `hd-say-${n.replace(/\W/g, '')}`, to = reach(n, v);
  return `<div class="hd-say">${l.length ? `<ol class="p-tell">${l.map(t => `<li class="${t.who === M.me() ? 'own' : ''}"><p class="p-by">${esc(M.saidBy(t))}</p><p>${esc(t.text)}</p>${t.who === M.me() ? `<button type="button" class="p-back" ${does('untell', t.id)}>Take it back</button>` : ''}</li>`).join('')}</ol>` : ''}<label for="${id}">What did you hear${one ? '' : ` on ${esc(n)}`}?</label><p class="p-reach" id="${id}-to">${esc(reachWords(to))}</p><textarea id="${id}" rows="4" aria-describedby="${id}-to" data-draft="${esc(k)}">${esc(v)}</textarea>${whoOf(n, h.id, v)}<button type="button" class="btn ${one ? 'main' : 'second'} hd-save" ${does('heardsave', n, h.id)}>${esc(saveWords(to.gets))}</button></div>`;
}
function bill(h, n, one, mixed) {
  const b = M.bill(n), o = h.at <= M.now() ? outcome(h, n) : '';
  return `<section class="hd-bill" data-bill="${esc(n)}" aria-label="${esc(b.name)}, ${esc(n)}"><h2 class="d" tabindex="-1">${link('bill', n, K.named(n))}</h2>${o ? `<p class="hd-did">${esc(o)}</p>` : ''}<p class="hd-side">${SIDE[b.position] || 'We have not chosen our side'}</p>${mixed && deciding(h, n) ? '<p class="hd-did">For decision only</p>' : ''}${testimony(h, n)}${K.sayIt(n, '<h3>Talking points</h3>')}${members(h, n)}${said(h, n, one)}</section>`;
}

// ---------- the page ----------
function clock(h) {
  const d = M.dayOf(h.at); if (h.at > M.now()) return d < 1 ? `Starts in ${M.left(h.at).replace(/ left$/, '')}` : d === 1 ? 'Tomorrow' : `In ${d} days`;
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
  APP.otherSitting(h.id);
  const rank = n => M.bill(n).position === 'm' ? 1 : 0, ours = h.bills.filter(n => M.bill(n)).sort((a, b) => rank(a) - rank(b)), full = h.cancelled ? [] : ours.filter(n => !rank(n)), watched = h.cancelled ? ours : ours.filter(rank);
  const date = `${M.date(h.at)}, ${M.time(h.at)}`, only = ours.length ? ours.every(n => deciding(h, n)) : h.decision;
  PAGE.draw(el, PAGE.back('Week'), `<div class="hd"><div class="hd-left"><div class="hd-head">${h.cancelled ? `<p class="hd-off">${M.stillOn(h) && h.at > M.now() ? 'Taken off this hearing, which still takes place' : 'This hearing was called off'}</p>` : h.was ? `<p class="hd-off">${esc(M.movedFrom(h))}</p>` : ''}<h1 class="d">${h.cancelled ? `<s>${esc(date)}</s>` : esc(date)}</h1>${h.cancelled ? '' : `<p class="hd-clock">${esc(clock(h))}</p>`}<p class="hd-room">${esc(up(M.roomSay(h)))}</p><p>${h.by.map(c => link('committee', c, esc(M.committee(c).full))).join(' and ')}</p>${only ? '<p>For decision only</p>' : ''}${!h.cancelled && h.stream && K.web(h.stream.url) ? `<a class="btn second hd-live" href="${esc(h.stream.url)}" target="_blank" rel="noopener">${esc(h.stream.label)}<span class="sr">, opens YouTube in a new tab</span>${line('play', 28)}</a>` : ''}${h.cancelled || M.now() - h.at >= 3 ? '' : `<div class="hd-going">${K.going(h, { verb: 'heardgoing', quiet: true })}</div>`}</div>${full.length > 1 ? `<div class="hd-jump" role="group" aria-label="Our bills in this hearing">${full.map(n => `<button type="button" ${does('heardjump', n)}>${esc(n)}<span class="sr">, ${esc(M.bill(n).name)}</span></button>`).join('')}</div>` : ''}</div>
    <div class="hd-bills">${full.map(n => bill(h, n, full.length === 1, !only)).join('')}${watched.map(n => `<p class="hd-watch">${link('bill', n, K.named(n))}${h.cancelled ? '' : `<span>We only monitor it${!only && deciding(h, n) ? '. For decision only' : ''}</span>`}</p>`).join('')}${ours.length ? '' : '<p>None of our bills are in this hearing.</p>'}</div></div>`);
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
    heardgoing: async (id, on) => { if (await APP.change(() => A.going(M.hearing(id), on), { stay: true })) { APP.draw(); $('#v-hearing [data-do=heardgoing]')?.focus({ preventScroll: true }); } },
    // A name goes into the box as if typed, so the words are kept and the button says who it now goes to.
    heardname: (key2, p) => { const [n, id] = key2.split('|'), f = $(`#v-hearing [data-draft="${CSS.escape(`heard:${id}:${n}`)}"]`); if (!f) return; f.value = `${f.value.replace(/@\w*$/, '').replace(/\s*$/, '')} @${p} `.trimStart(); f.dispatchEvent(new Event('input', { bubbles: true })); f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); },
    heardsave: async (n, id) => {
      const h = M.hearing(id), k = key(h, n), t = (K.drafts[k] || '').trim(), field = () => $(`#v-hearing [data-draft="${CSS.escape(k)}"]`); if (!t) return field()?.focus();
      const to = reach(n, t), { gets } = to;      // who gets it, as the button said it
      const told = gets.length ? `Told ${M.list(gets)}.` : 'Nobody else was told.';
      const save = async () => { const e = await A.tell(n, MARK + t); return e && { ...e, say: [`Saved on ${n}.`, told, leftOut(to)].filter(Boolean).join(' ') }; };
      if (!await APP.change(save, { stay: true })) return;      // not saved: the words stay in the box
      const all = (K.drafts[k] || '').trim(), more = all.startsWith(t) ? all.slice(t.length).trim() : all; if (more) K.drafts[k] = more; else delete K.drafts[k];      // what was typed on while it saved stays (R-440)
      APP.draw(); $(`#v-hearing .hd-bill[data-bill="${CSS.escape(n)}"] [data-do=untell]`)?.focus({ preventScroll: true });
    },
  });
  document.addEventListener('input', ev => { const k = ev.target.dataset?.draft; if (!k?.startsWith('heard:')) return; const [, id, n] = k.split(':'), say = ev.target.closest('.hd-say'), to = reach(n, ev.target.value), t = document.createElement('div');
    t.innerHTML = whoOf(n, id, ev.target.value); say.querySelector('.p-reach').textContent = reachWords(to); say.querySelector('.p-who').innerHTML = t.firstChild.innerHTML; say.querySelector('.hd-save').textContent = saveWords(to.gets); });
}
