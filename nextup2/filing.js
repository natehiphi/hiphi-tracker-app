// Next Up 2: filing, a step of its own (R-451): the PDF, the Capitol's page, its questions with our answers, and marking it filed with the confirmation link in the same press.
// The answers are v6's (staff6/filing.js). Nothing here files anything at the Capitol: a person does that, on its site.
import * as M from './m.js';
import * as A from './act.js';
import * as U from './ui.js';
import { S, DB } from '../staff6/data.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
const { esc, does, line, out } = K;
// The Capitol's form knows three positions.
const FORM = { strongly_support: 'Support', support: 'Support', support_amend: 'Support', strongly_oppose: 'Oppose', oppose: 'Oppose', neutral: 'Comments' }, ORG = 'Hawaiʻi Public Health Institute', SIGNED = 'HIPHI';
/** the coalitions a bill's testimony may be signed for; "General HIPHI" is ourselves, not a coalition */
export const coalitions = raw => (S.billCampaigns?.[raw.id] || []).map(id => (S.campaigns || []).find(c => c.id === id)).filter(c => c && c.slug !== 'general-hiphi' && c.name !== 'General HIPHI').map(c => ({ name: c.name, sign: String(c.public_name || c.name || '').trim() })).filter(c => c.sign);
const answer = (q, a, copy, note) => `<div class="fl-row"><dt>${esc(q)}</dt><dd><b>${esc(a)}</b>${note ? `<span>${esc(note)}</span>` : ''}</dd>${copy ? `<button type="button" class="btn second small" ${does('copy', copy)}><i>Copy</i><span class="sr">: ${esc(copy)}</span></button>` : ''}</div>`;
/** the Capitol's questions with our answers: also for the testimony page */
export function answers(j) {
  const raw = j.b.raw, h = j.h || null, pos = FORM[raw.position], l = coalitions(raw), way = formChoice(h);
  return `<dl class="fl">${answer('Position', pos || 'Ask the bill’s owner', pos)}${answer('Organization', ORG, ORG)}${answer('Signed with', SIGNED, SIGNED)}${l.map(c => answer(`Or for ${c.name}`, c.sign, c.sign)).join('')}${answer('How we testify', way.words, '', way.going ? 'Speaking by video instead? Choose Remote.' : 'Someone speaking? Choose In person, or Remote by video.')}</dl>`;
}
/** the Doc's own PDF, as it is at that moment */
export const pdfUrl = url => { const m = /docs\.google\.com\/document\/d\/([^/?#]+)/.exec(String(url || '')); return m ? `https://docs.google.com/document/d/${m[1]}/export?format=pdf` : ''; };
// The form's choice, from everybody who goes to any bill of the same sitting.
const formChoice = h => { const s = h && M.hearings().find(x => x.rows.some(r => r.id === h.id)), l = s ? M.goers(s) : [], w = l.map(p => p === 'You' ? 'you' : p); return l.length ? { going: true, words: `In person: ${M.list(w)} ${l.length > 1 || w[0] === 'you' ? 'are' : 'is'} going` } : { going: false, words: 'Written testimony only' }; };
const links = {}, bad = {};      // the confirmation link while it is being pasted, and what is wrong with it
U.panel('filing', id => {
  const j = M.job(id) || M.anyJob(id); if (!j || j.done || !/^(file|late)$/.test(j.kind)) return { title: 'It is filed', sub: j ? `${M.bill(j.bill).name}, ${j.bill}` : '', html: '<p class="p-none">There is nothing left to file here.</p>' };
  const url = j.doc || j.d?.doc_url, doc = K.web(url), pdf = pdfUrl(url), c = M.committee(j.code), h = j.h, page = M.DEMO ? `<button type="button" class="btn main" ${does('leaf', 'outside', j.id)}>Open the Capitol’s page${out(28)}</button>` : `<a class="btn main" href="${esc(K.CAPITOL)}" target="_blank" rel="noopener" ${does('opened', j.id)}>Open the Capitol’s page${out(28)}<span class="sr">, opens in a new tab</span></a>`;
  return { title: 'File the testimony', sub: `${M.bill(j.bill).name}, ${j.bill.replace(' ', '\u00a0')}, ${j.late ? 'late, until' : 'by'} ${M.when(j.cap)}`, html: `<ol class="fl-steps">
    <li><h2>Get the PDF</h2>${pdf ? `<div class="fl-two"><a class="btn second small" href="${esc(pdf)}" target="_blank" rel="noopener">Get the PDF</a>${doc ? `<a class="p-go" href="${esc(doc)}" target="_blank" rel="noopener">Open the Doc</a>` : ''}</div>` : `<p>${doc ? `<a class="p-go" href="${esc(doc)}" target="_blank" rel="noopener">Open the Doc</a> ` : ''}In the Doc: File, Download, PDF.</p>`}</li>
    <li><h2>Pick the hearing at the Capitol</h2><p>Sign in, press Submit Testimony, and pick <b>${esc(j.code)}</b>, ${esc(c?.full || '')}${h ? `, ${esc(M.when(M.toT(h.scheduled_at)))}` : ''}.</p>${page}</li>
    <li><h2>Answer its questions</h2>${answers(j)}</li>
    <li><h2>Mark it filed here</h2><label class="fl-link"><span>Confirmation link, if you have it</span><input type="url" inputmode="url" autocomplete="off" placeholder="https://" data-fl="${esc(id)}" value="${esc(links[id] || '')}"${bad[id] ? ' aria-invalid="true" aria-describedby="fl-bad"' : ''}></label>${bad[id] ? `<p class="u-miss" id="fl-bad" role="alert">${esc(bad[id])}</p>` : ''}<button type="button" class="btn main" ${does('fl-done', id)}>Mark as filed${line('tick', 28)}</button></li></ol>` };
});
// The link goes with the step that files it: the tracker has no later step that saves one. The save is the same one as Mark as filed on the first page.
const withLink = async (url, fn) => { if (!url) return fn(); const was = DB.transition; DB.transition = function (bill, id, action, note, link) { return was.call(DB, bill, id, action, note, action === 'file' && !link ? url : link); }; try { return await fn(); } finally { DB.transition = was; } };
APP.verbs['fl-done'] = async id => {
  const url = (links[id] || '').trim(); bad[id] = url && !/^https:\/\/[^\s]+\.[^\s]+$/i.test(url) ? 'The link must begin with https:// and have no spaces. Paste it again, or leave it empty.' : '';
  if (bad[id]) { APP.redraw(); document.querySelector('[data-fl]')?.focus(); return; }
  const e = await APP.change(() => withLink(url, () => A.finish(id)), { moment: 'finish', job: id }); if (e) { delete links[id]; if (APP.leafId === 'filing') APP.close(); }
};
APP.saves('fl-done');
document.addEventListener('input', ev => { const id = ev.target.dataset?.fl; if (id) links[id] = ev.target.value; });
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset?.fl) { ev.preventDefault(); APP.verbs['fl-done'](ev.target.dataset.fl); } });
