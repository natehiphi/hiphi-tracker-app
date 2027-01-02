// The line Testimony on a bill's page (R-451): what goes to the next hearing and who has it, what went in before, here and on the same bill in the other chamber, and the one after.
// The job itself stands in the field on top (billpage.js). What is there to do about it afterwards is here: take it back, mark it as not filed, none this time, the Capitol's confirmation.
import * as M from './m.js';
import { S, DB } from '../staff6/data.js';
import { isDecision } from '../staff6/model.js';
import * as A from './act.js';
import * as F from './fetched.js';
import * as W from './words.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { PAGE as P } from './page.js';
import { can } from './can.js';

const { esc, does, line, nb } = K, big = s => s.charAt(0).toUpperCase() + s.slice(1), cm = c => M.committee(c), who = p => p === M.me() ? 'You' : p;
const names = codes => M.stopName(codes);
// The testimony that is on its way: written, waiting for a yes, or to be filed.
const nowOf = n => { const j = M.job(n); return j && !M.asking(j) && j.kind !== 'position' && j.d ? j : null; };
const wants = b => b.position != null && b.position !== 'm' && b.stage !== 'stopped' && b.stage !== 'law';
const bandOf = j => K.band(j).text.replace(/\.$/, '').replace(new RegExp(`^${M.me()}\\b`), 'You');

// ---------- before: ours on this bill, and on the same one in the other chamber ----------
// Of this bill what is filed counts, once its hearing is over; of the other one everything that was worked on, because a colleague's draft there is what to read first. Older hearings arrive a moment later.
const over = p => !M.filedAhead(p.b).includes(p.p), when = p => p.h ? M.toT(p.h.scheduled_at) : p.t ?? -1e9;
export function earlier(n) {
  const b = M.bill(n); if (!b) return []; if (!M.DEMO) F.ask('drafts:hearings', async () => (await DB.loadDraftHearings(), true));
  const own = K.pastOf(b).map(p => ({ b, p, key: K.letterKey(n, p) })).filter(over), twins = b.twins.map(t => t.bill && M.bill(t.bill)).filter(x => x && x.year === b.year);
  const theirs = twins.flatMap(x => { const filed = x.past.map(p => ({ b: x, p, key: K.letterKey(x.number, p), other: true })), done = new Set(filed.map(y => y.p.draft.id));
    const at = (S.drafts?.[x.raw.id] || []).filter(d => !done.has(d.id) && (/^(review|second_review|approved)$/.test(d.status) || d.status === 'draft' && d.submitted_at)); return filed.concat(at.map(d => ({ b: x, d, other: true }))); });
  return own.concat(theirs).sort((x, y) => (y.p ? when(y.p) : M.now()) - (x.p ? when(x.p) : M.now()));
}
const STILL = { draft: 'being written', review: 'waits for approval', second_review: 'waits for the second approval', approved: 'approved, not filed yet' };
function before(n) {
  const l = earlier(n), missed = M.wentWithout(n).slice(0, 3), key = `earlier:${n}`, all = K.open.has(key), show = l.length > 4 && !all ? l.slice(0, 3) : l, first = l.find(x => x.p), start = nowOf(n)?.kind === 'write' && M.has(nowOf(n));
  const one = x => { const c = x.p ? x.p[0] : x.d.committee, of = `${names([c])}${x.other ? `, on ${x.b.number}` : ''}`, by = x.p ? x.p[2] : M.nameOfId(x.d.submitted_by || x.d.created_by) || '', doc = !x.p && K.web(x.d.doc_url), url = x.p && K.web(x.p.draft.filed_url);
    const say = x.p ? [x === first && 'Newest', `Filed ${x.p[4] ? 'today' : x.p[5] || x.p[1]}${by ? `, written by ${who(by).replace('You', 'you')}` : ''}`].filter(Boolean).join('. ') : big(STILL[x.d.status]);
    const body = `<b>${esc(of)}</b><span>${esc(say)}</span>`, open = x.p ? `<button type="button" class="billpage-go" ${does('leaf', 'past', x.key)}>${body}${line('next', 24)}</button>` : doc ? `<a class="billpage-go" href="${esc(doc)}" target="_blank" rel="noopener">${body}${K.out(24)}<span class="sr">, opens its Google Doc</span></a>` : `<button type="button" class="billpage-go" ${does('page', 'bill', x.b.number)}>${body}${line('next', 24)}</button>`;
    // To start from it: in practice it fills the testimony that is being written; on the real tracker both are Google Docs, and what is needed is copied by hand.
    const from = !x.p || !start ? '' : can.words && M.DEMO ? `<button type="button" class="p-quiet" ${does('billtestimony-from', x.key, n)}>Start from this</button>` : K.web(x.p.doc) ? `<a class="p-quiet" href="${esc(K.web(x.p.doc))}" target="_blank" rel="noopener">Open its Google Doc and copy what you need</a>` : '';
    return `<li>${open}${from || url ? `<div class="billpage-also">${from}${url ? `<a class="p-quiet" href="${esc(url)}" target="_blank" rel="noopener">Confirmation from the Capitol</a>` : ''}</div>` : ''}</li>`; };
  // Its hearing was cancelled: the words are there all the same, and the committee can set the hearing again.
  const off = M.bill(n).called.map(x => { const doc = K.web(x.doc), body = `<b>${esc(names([x.code]))}, hearing cancelled</b><span>${esc(x.state)}</span>`; return `<li>${doc ? `<a class="billpage-go" href="${esc(doc)}" target="_blank" rel="noopener">${body}${K.out(24)}<span class="sr">, opens its Google Doc</span></a>` : `<div class="billpage-go">${body}</div>`}</li>`; }).join('');
  if (!l.length && !missed.length && !off) return '';
  return `<section><h3>Earlier testimony</h3><ul class="billpage-rows">${off}${show.map(one).join('')}</ul>${show.length < l.length || all && l.length > 4 ? `<button type="button" class="billpage-more" aria-expanded="${all}" ${does('billpage-more', key)}>${all ? 'Show fewer' : `Show all ${l.length}`}${line('down', 24)}</button>` : ''}${missed.length ? `<p class="u-note">No testimony went in for ${missed.length > 1 ? 'these hearings' : 'this hearing'}: ${missed.map(x => `${esc(names([x.code]))}, ${nb(esc(M.date(x.at)))}`).join('; ')}.</p>` : ''}</section>`;
}

// ---------- something to begin from ----------
// When testimony is begun and none of ours stands above, the newest one on a bill of the same issue is worth a look: it opens to be read and copied.
function likeIt(n, b) {
  const j = nowOf(n) || M.jobsFor(n).find(x => x.kind === 'write' && !x.done); if (!j || j.kind !== 'write' || earlier(n).some(x => x.p)) return '';
  const l = b.issues.flatMap(i => M.bills().filter(x => x.number !== n && x.issues.some(y => y.id === i.id))).flatMap(x => K.pastOf(x).map(p => ({ b: x, p, key: K.letterKey(x.number, p) }))).filter(x => x.p.p !== undefined || x.p[0]).sort((x, y) => when(y.p) - when(x.p)), x = l[0]; if (!x) return '';
  return `<p class="bp-like">Newest on the same issue: <button type="button" class="billpage-link1" ${does('leaf', 'past', x.key)}>${esc(x.b.number)}, by ${esc(x.p[2] === M.me() ? 'you' : x.p[2] || 'somebody')}</button></p>`;
}

// ---------- none this time, or nobody has said ----------
// Offered while nothing has been sent on.
const begun = (b, r) => (S.drafts?.[b.id] || []).some(d => d.committee === r.committee && d.status !== 'cancelled' && (d.status !== 'draft' || d.review_note) && !(isDecision(r) && d.hearing_id !== r.id && d.status !== 'filed'));
function ourWord(n, b) {
  const l = M.testimonyHearings(n), many = l.length > 1;
  const each = l.map(r => { const none = M.noTestimony(n, r), t = M.toT(r.scheduled_at), of = many ? ` <span>${esc(cm(r.committee).full)}, ${esc(M.date(t))}</span>` : '';
    if (none) return `<div class="billpage-word"><p><b>No testimony this time.</b>${of} ${none.why ? `${esc(none.why)} ` : ''}<span class="nb">${esc(who(none.who))}, ${esc(M.day(none.at))}</span></p><button type="button" class="p-quiet" ${does('nt-back', n, r.id)}>Write it after all</button></div>`;
    if (begun(b, r) || !K.mayNone(n)) return '';
    return K.noT.open === `${n}|${r.id}` ? `<div class="billpage-word">${K.noForm(n, r.id)}</div>` : `<button type="button" class="p-quiet" ${does('nt-open', n, r.id)}>No testimony this time${many ? `, ${esc(M.date(t))}` : ''}</button>`; });
  return { offer: each.filter(x => x.startsWith('<button') || x.includes('nx-none')).join(''), said: M.unsaid(n).map(j => `<div class="billpage-word bp-unsaid"><p><b>Nobody has said whether our testimony went in.</b> The hearing was ${esc(M.date(j.start))}.</p>${M.may(j) ? `<div class="u-foot"><button type="button" class="btn small ${M.has(j) ? 'main' : 'second'}" ${does('finish', j.id)}>Yes, it went in${line('tick', 24)}</button><button type="button" class="btn small second" ${does('notfiled', j.id)}>No, it did not</button></div>` : ''}</div>`).join('') + each.filter(x => !x.startsWith('<button') && !x.includes('nx-none')).join('') };
}

// ---------- for this hearing ----------
/** which of ours a draft began as. Only while it is worked on, and with no word on what has changed since */
const startedFrom = d => { const x = d.from_draft_id && /^(draft|review|second_review)$/.test(d.status) && Object.values(S.drafts || {}).flat().find(y => y.id === d.from_draft_id); return x ? `<p class="u-note">Started from our testimony to ${esc(names([x.committee]))}.</p>` : ''; };
// Who it waits for is said before this; when that is you, the others who could do it are worth a word.
// The names are those the job on top has (M.others, M.holder): the writer is never one of them, as nobody gives the second approval to their own testimony.
const readBy = j => { const l = j.done ? [] : M.others(j), all = (M.has(j) ? ['You'] : []).concat(l); return j.kind === 'second' && all.length ? `${M.any(all)} can give it.` : j.kind === 'approve' && M.has(j) && l.length ? `${M.any(l)} can approve it too.` : ''; };
function current(n, b) {
  const j = nowOf(n), h = M.hearingsOf(n)[0], day = h && (M.dayOf(h.at) < 2 && M.dayOf(h.at) >= 0 ? `For ${M.day(h.at)}’s hearing.` : `For the hearing on ${M.date(h.at)}.`), filed = K.filed(n);
  if (!j) return !h ? '' : filed ? `<p class="billpage-lead"><b>${nb(esc(day))}</b></p>` : '';
  // Approved, on the real tracker: only what changed since the approval counts, not since this person last looked. The words are read for it, once.
  const filing = can.words && !M.DEMO && K.passed(j); if (filing && j.doc) W.glance(j.d); const ch = (!filing || W.sinceApproval(j.d)) && M.changes(j), next = M.filesNext(j);
  const diff = ch ? `<button type="button" class="p-quiet" ${does('billtestimony-changes', n, j.id)}>${M.DEMO ? `${esc(ch.by)} changed ${ch.n} ${ch.n === 1 ? 'paragraph' : 'paragraphs'}` : `${ch.n} ${ch.n === 1 ? 'paragraph' : 'paragraphs'} changed since ${filing ? 'it was approved' : 'you last looked'}`}. Show changes</button>` : '';
  return `<p class="billpage-lead"><b>${nb(esc(day || 'Now.'))}</b> ${esc(bandOf(j))}. ${esc(readBy(j))}${next ? ` ${esc(who(next))} ${next === M.me() ? 'file' : 'files'} it after that.` : ''}</p>${startedFrom(j.d)}${K.askedFor(n)}
    <div class="billpage-also"><button type="button" class="p-quiet" ${does('leaf', 'past', `${n}|now`)}>Read it</button>${diff}</div>${M.has(j) && j.one || !M.has(j) ? K.sentIt(j) : ''}`;
}

// ---------- the one after ----------
function next(n, b) {
  const to = b.stage === 'second' && wants(b) && M.nextStop(b) ? names(M.nextStop(b)) : ''; if (!to) return '';
  const l = can.early ? null : earlier(n).find(x => x.p && K.web(x.p.doc));
  return `<section><h3>The next one</h3>${can.early ? `<ul class="billpage-rows"><li><button type="button" class="billpage-go" ${does('leaf', 'early', n)}><b>${esc(to)}, no hearing yet</b><span>${b.early ? 'Your draft is saved. Open it' : 'Begin it now'}</span>${line('next', 24)}</button></li></ul>`
    : `<p class="u-note">${esc(to)}. Made when a hearing is set.${l ? ' It begins as the newest one we have on this bill.' : ''}</p>`}</section>`;
}

/** the line in a few words */
export function say(n) {
  const b = M.bill(n), j = nowOf(n), r = M.testimonyHearings(n)[0], none = r && M.noTestimony(n, r), ahead = M.filedAhead(b)[0], l = earlier(n).filter(x => x.p);
  return M.unsaid(n).length ? 'Nobody has said whether it went in' : ahead ? `Filed by ${who(ahead.filer).replace('You', 'you')}, ${M.when(ahead.t)}` : j ? bandOf(j).replace(/\. Waiting for /, ', it waits for ') : none ? 'None this time' : r && wants(b) ? 'Not started yet' : l.length ? `${l.length} earlier ${l.length === 1 ? 'one' : 'ones'}` : wants(b) ? 'None yet' : 'None';
}
export function draw(n) {
  const b = M.bill(n), now = current(n, b), filed = K.filed(n), { said: word, offer } = ourWord(n, b), was = before(n), then = next(n, b), like = likeIt(n, b);
  return `<div class="bp-test billpage-part">${now || filed || word ? `<section>${now}${filed}${word}</section>` : ''}${was}${like}${then}${offer ? `<p>${offer.startsWith('<div') ? '' : offer}</p>${offer.startsWith('<div') ? offer : ''}` : ''}${now || filed || word || was || then || offer ? '' : `<p class="u-note">${b.position === 'm' ? 'We only monitor it, so there is no testimony.' : b.stage === 'stopped' || b.stage === 'law' ? 'We have no testimony on this bill.' : 'No testimony on this bill yet.'}</p>`}</div>`;
}

// ---------- filed, with the Capitol's confirmation ----------
// The link is a box of its own above "Mark as filed", empty most of the time, and it never holds up filing. It goes with the step that files, since the tracker has no later one that saves it.
const linkOf = id => String(K.drafts[`filed:${id}`] || '').trim(), LINK = /^https:\/\/\S+$/i;
/** the box, or the small press that opens it */
export const linkBox = j => !/^(file|late)$/.test(j.kind) || !j.d ? '' : !K.open.has(`filed:${j.id}`) && !linkOf(j.id) ? `<button type="button" class="p-quiet" ${does('billtestimony-link', j.id)}>Add the Capitol’s confirmation link<span class="bp-onlynow">It can only be added before you mark it as filed</span></button>`
  : `<div class="billpage-link"><label for="billpage-filed">Confirmation link, if the Capitol gave one</label><input id="billpage-filed" type="url" autocomplete="off" placeholder="https://" data-draft="${esc(`filed:${j.id}`)}" value="${esc(K.drafts[`filed:${j.id}`] || '')}"></div>`;
Object.assign(APP.verbs, {
  'billtestimony-link': id => { K.open.add(`filed:${id}`); APP.draw(); document.getElementById('billpage-filed')?.focus(); },
  'billtestimony-filed': async id => {
    const j = M.job(id), url = linkOf(id); if (!j) return; if (url && !LINK.test(url)) { APP.trouble({ plain: true, message: 'The confirmation link must start with https:// and have no spaces. Paste it again, or leave it empty.' }); return document.getElementById('billpage-filed')?.focus(); }
    const e = await APP.change(() => A.finish(id, url), { stay: true }); if (e) { delete K.drafts[`filed:${id}`]; K.open.delete(`filed:${id}`); } return e;
  },
  'billtestimony-from': (key, n) => APP.verbs.reuse(key, n),
  'billtestimony-changes': (n, id) => { K.shown.add(id); APP.leaf('past', `${n}|now`); },
});
APP.saves('billtestimony-filed');
