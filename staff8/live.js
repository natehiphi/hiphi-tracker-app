// staff8 · live.js (R-432): the calls staff8 needs on the real database that staff7's modules only ever made in memory on the practice copy.
// staff6/data.js and staff7/ stay as they are; each function here answers only when !DEMO, in the data layer's style: S.supa, plain-word errors,
// nothing faked. A table the database does not have yet (migration 206 and the "set aside" read are the two) hides its part of the page quietly.
import { S, DEMO } from '../staff6/data.js';

// 42P01 = Postgres "undefined_table"; PGRST205 / PGRST200 = PostgREST "not in the schema cache"; a 404 from the REST path says the same
const missing = e => !!e && (['42P01', 'PGRST205', 'PGRST200'].includes(e.code) || /does not exist|schema cache|Could not find/i.test(e.message || '') || e.status === 404);
const plain = (e, fallback) => (e && e.message && !/^(JWT|PGRST|\d{5})/.test(e.message) ? e.message : fallback);

// ---------------------------------------------------------------------------------- a lawmaker's team extras (migration 206: legislator_team_info)
// The staffer for health, our contact person and what they care about. One small table (about 100 rows), read whole once per visit, so every
// lawmaker's page and the "Yours" list can use it (staff7/leg_data.js reads S.legTeamInfo). 'unknown' until read; 'absent' when the table is not
// there yet (the extras stay hidden, no message); 'failed' on any other error (hidden now, tried again at the next lawmaker page).
const T = { state: DEMO ? 'ready' : 'unknown', loading: null };
export const legInfoReady = () => DEMO || T.state === 'ready';
/** loadLegInfo(done) -> reads the table once; done() runs only when it newly answered, so the page draws the extras in */
export function loadLegInfo(done) {
  if (DEMO || T.state === 'ready' || T.state === 'absent' || T.loading) return;
  T.loading = (async () => {
    const { data, error } = await S.supa.from('legislator_team_info').select('*');
    if (error) { T.state = missing(error) ? 'absent' : 'failed'; return; }
    S.legTeamInfo = Object.fromEntries((data || []).map(r => [r.legislator_id, r]));
    T.state = 'ready';
    if (done) done();
  })().catch(() => { T.state = 'failed'; }).finally(() => { T.loading = null; });
}
/** hydrate(X) -> puts what the table holds into the page's per-lawmaker memory (staffer, contact name, cares about) */
export function hydrate(X) {
  const name = id => (S.advocates || []).find(a => a.id === id)?.full_name;
  for (const [id, r] of Object.entries(S.legTeamInfo || {})) {
    if (r.health_aide_name) X.staff[id] = { name: r.health_aide_name, phone: r.health_aide_phone || '', email: r.health_aide_email || '' }; else delete X.staff[id];
    if (r.owner_advocate_id && name(r.owner_advocate_id)) X.contact[id] = name(r.owner_advocate_id); else delete X.contact[id];
    if ((r.care_tags || []).length || r.care_line) X.cares[id] = { tags: [...(r.care_tags || [])], text: r.care_line || '' }; else delete X.cares[id];
  }
}
/** saveLegInfo(legId, patch) -> upserts only the columns in patch (the database stamps who and when); throws plain words */
export async function saveLegInfo(legId, patch) {
  if (DEMO) return;
  if (T.state !== 'ready') throw new Error('This is not ready on the real tracker yet.');
  const { data, error } = await S.supa.from('legislator_team_info').upsert({ legislator_id: legId, ...patch }, { onConflict: 'legislator_id' }).select().single();
  if (error) throw new Error(plain(error, 'It did not save. Try again.'));
  (S.legTeamInfo ??= {})[legId] = data;
}
/** the table's limits, said before the call so the person is not shown a database message (migration 206 checks) */
export function caresProblem(tags, text) {
  if (tags.length > 8) return 'Add at most 8 topics.';
  if (tags.join('').length > 240) return 'The topics are too long. Shorten them.';
  if (text.length > 300) return 'Keep it to 300 characters or fewer.';
  return '';
}

// ---------------------------------------------------------------------------------- "Not for us" this week (bill_triage: decision, decided_by, decided_at; 021)
// triage_skip stamps who and when in bill_triage, and triage_undo deletes the row, so the table is the true list of what is set aside now.
// Admins read it (staff read policy); the page lists the last 7 days. The bills' words come from one read of `bills` for those ids.
const A = { rows: null, loading: false, stamp: null };
/** setAsideLive(local, done) -> the rows to list live: the database's, plus this visit's own that the read may not hold yet. Starts the read when
 *  this visit's set-asides changed since the last one (a new Not for us, or an Undo), and calls done() when it lands. */
export function setAsideLive(local, done) {
  const stamp = String(local.length);
  if (!A.loading && A.stamp !== stamp) {
    A.loading = true; A.stamp = stamp;
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    (async () => {
      const { data, error } = await S.supa.from('bill_triage').select('bill_id, decided_by, decided_at').eq('decision', 'skip').gte('decided_at', since).order('decided_at', { ascending: false }).limit(200);
      if (error) throw error;
      const ids = (data || []).map(r => r.bill_id);
      const bills = ids.length ? (await S.supa.from('bills').select('id, bill_number, title, nickname').in('id', ids)).data || [] : [];
      A.rows = (data || []).map(r => { const b = bills.find(x => x.id === r.bill_id); return b ? { billId: r.bill_id, no: b.bill_number, r: { title: b.title, nickname: b.nickname }, by: r.decided_by || '', at: new Date(r.decided_at).getTime() } : null; }).filter(Boolean);
    })().catch(() => { A.rows = A.rows || []; }).finally(() => { A.loading = false; if (done) done(); });
  }
  const have = new Set((A.rows || []).map(x => x.billId));
  return [...local.filter(x => !have.has(x.billId)), ...(A.rows || [])].sort((a, b) => b.at - a.at);
}
