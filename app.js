// ============================================================
// HIPHI Bill Tracker — staff app
// Views: Dashboard (view key 'portfolio') · Inbox · Table · Weekly memo · Triage  (+ bill drawer, add bills)
// Data: Supabase (RLS-protected). Demo mode: append ?demo=1
// ============================================================
const SUPABASE_URL = 'https://eivzjbnygscguqqiiuvh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_uvEtw8ru3zB9lDOxAjzrUA_JEFvKyul';
// What every email-settings save says when the settings could not be read (Z1-5).
const EMAIL_UNREAD = 'Couldn’t read the email settings. Reload, then save.';
// The email settings from their read (Z1-5): a read that failed is not "no row yet". The database counts a missing row as
// email on (email_enabled(), backend 020), so no row reads as on; a failed read counts as paused, and saveEmailSettings
// refuses every email save until a reload reads it, so a Save can never write a guess over the real switch.
const emailCfgOf = r => !r || r.error ? { err: EMAIL_UNREAD, cfg: { enabled: false } } : { err: '', cfg: r.data?.value || { enabled: false } }; // no row counts as paused, as the database's email_enabled() does since 145 (R-180)
import { billStop, COLUMNS, BOARD_EXPLAINER, CHAMBER_NAME, hearingStream, pathwayStops } from './stops.js';
import { ICONS, icon as lucide } from './icons.js';
// Issue and list icons (9/19): the public page shows Lucide icons, not emoji, so staff pick from a short list of
// names. Old emoji values still display (mapped) until they are re-saved.
const ICON_CHOICES = [['salad', 'Healthy food'], ['apple', 'Apple'], ['bike', 'Active living'], ['utensils', 'Meals'], ['thermometer-sun', 'Heat and climate'],
  ['waves', 'Ocean'], ['sun', 'Sun'], ['leaf', 'Leaf'], ['shield-check', 'Protection'], ['wine-off', 'No alcohol'], ['cigarette-off', 'No tobacco'], ['pill', 'Medicine'],
  ['smile', 'Smile (oral health)'], ['sprout', 'Sprout (farm to school)'], ['school', 'School'], ['baby', 'Keiki'], ['syringe', 'Vaccines'], ['stethoscope', 'Health care'],
  ['heart-pulse', 'Public health'], ['heart-handshake', 'Community care'], ['handshake', 'Partnership'], ['users', 'People'], ['house', 'Housing'], ['megaphone', 'Advocacy']];
const EMOJI_ICON = { '🥗': 'salad', '🌊': 'thermometer-sun', '🍺': 'shield-check', '🚭': 'cigarette-off', '🦷': 'smile', '🌱': 'sprout', '💉': 'syringe', '🤝': 'heart-handshake', '🏥': 'heart-pulse', '☀️': 'heart-pulse', '☀': 'heart-pulse', '🧒': 'baby' };
const iconName = (v, kind) => { const x = String(v || '').trim(); return ICONS[x] ? x : EMOJI_ICON[x] || EMOJI_ICON[x.replace(/\ufe0f/g, '')] || (kind === 'list' ? 'list-checks' : 'heart-pulse'); };
const iconSvg = (v, kind) => lucide(iconName(v, kind), { size: '1.1em' });
const iconPick = (attr, v, kind) => `<select ${attr} title="Icon on the public page">${ICON_CHOICES.map(([n, l]) => `<option value="${n}" ${iconName(v, kind) === n ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const DEMO = new URLSearchParams(location.search).has('demo');
// Sandbox: the real 2026 session frozen at Monday March 16, 2026, 9:00 HST
// (demo/snapshot.json, built by Bill-Tracker/tools/build_snapshot.js). The
// clock starts there and runs forward for the length of the visit, so
// countdowns tick but nothing new ever arrives.
const DEMO_ASOF = '2026-03-16T09:00:00-10:00';
if (DEMO) {
  const RD = Date, off = RD.now() - new RD(DEMO_ASOF).getTime();
  window.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(RD.now() - off); } static now() { return RD.now() - off; } };
}
const isMobile = () => matchMedia('(max-width:599px)').matches;
// One layout since 9/18 (Nate chose the Simple look). The pre-Simple tracker is git tag classic-2026-09-18.
// Auth email links (password recovery, magic link) come back with their payload
// in the URL hash. supabase-js clears that hash the instant the client is
// created, so read what we need synchronously, before DB.init() runs.
const HASH_Q = new URLSearchParams(location.hash.slice(1));
let RECOVERY = HASH_Q.get('type') === 'recovery';
// A spent or expired link returns #error=...&error_description=... instead.
// Surfacing it matters: without it the app showed a bare sign-in form, the link
// looked like it had done nothing, and clicking again burned the next token too.
const LINK_ERR = HASH_Q.get('error_description') || '';
// Own origin + path, so the GitHub Pages subpath is picked up automatically.
const APP_URL = location.origin + location.pathname;
// January flip: see JANUARY.md in the Bill-Tracker repo. Update SESSION_YEAR
// here, plus SESSION_OVER and DEADLINES in the Cards-view block below.
let SESSION_YEAR = 2026;   // overwritten from session_deadlines at load (applySessionDeadlines)

const STAGES = [
  ['introduced','Introduced'], ['first_triple','1st Triple'], ['first_lateral','1st Lateral'],
  ['first_decking','1st Decking'], ['first_floor','1st Floor vote'], ['first_crossover','Crossover'], ['second_triple','2nd Triple'],
  ['second_lateral','2nd Lateral'], ['second_decking','2nd Decking'], ['second_floor','2nd Floor vote'],
  ['second_crossover','Passed Both'], ['conference','Conference'], ['governor','Governor'],
  ['enacted','Law'], ['vetoed','Vetoed'], ['ballot','To the voters'], ['dead','Dead'],
];   // floor votes and ballot since R-072 (the classic app only needs their names until it retires)
const STAGE_LABEL = Object.fromEntries(STAGES);
const POSITIONS = [['','—'],['strongly_support','Strongly support'],['support','Support'],['support_amend','Support w/ amendments'],['strongly_oppose','Strongly oppose'],
  ['oppose','Oppose'],['monitor','Monitor'],['neutral','Comments (neutral)']];
const POS_CLS = { strongly_support: 'c-pos ps', support: 'c-pos ps', support_amend: 'c-pos ps', strongly_oppose: 'c-pos po', oppose: 'c-pos po', monitor: 'c-pos pm', neutral: 'c-pos pn' };
const LOG_TYPES = [['testimony','Testimony'],['coalition','Coalition'],['meeting','Meeting'],
  ['action_alert','Action alert'],['note','Note']];
const COLORS = ['#0E7C86','#5B7FBF','#B9713A','#7E5BA6','#3E8E63','#A65B7E'];

// ---------------- state ----------------
const S = {
  tripleF: false, syncRuns: [], selected: new Set(), sinceVisit: 0, sinceEvents: [], compStage: {},
  supa: null, session: null, me: null,
  advocates: [], bills: [], hearings: [], pulse: {}, campaigns: [], feed: [],
  assignments: {},           // bill_id -> [advocate_id]
  billCampaigns: {},         // bill_id -> [campaign_id]
  // Validated on read: a view name persisted by an older build (or by a
  // build where that view still existed) must not leave someone staring
  // at an empty page. Unknown names fall back.
  view: (v => ['portfolio','table','add','settings','help','triage','inbox','memo','lists','setup','legislators','emails','people','dead'].includes(v)
              ? v : 'portfolio')(new URLSearchParams(location.search).get('view') || localStorage.getItem('view')),   // ?view=add opens New bills: the walk-through kit's links (F7-2)
  owner: 'me', q: '', pri: '', pris: new Set(), camps: new Set(), lsts: new Set(), poss: new Set(), stands: new Set(), hearF: false, riskF: false, aliveF: false, filterOpen: false, stageF: '', camp: '',
  drawerBill: null, logType: 'testimony', sort: ['bill_number', 1],
  todos: {},   // bill_id -> [todo]
  drafts: {},  // bill_id -> [testimony draft]
  drawerOpen: { bill: null, pub: false, notes: false, details: false, team: false, todo: false },   // per bill: survives the re-render a save causes, resets when another bill opens
  committees: {},   // code -> {name, chair, vice_chair}; empty until the committees table exists
  deskOut: false,
};
const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = (msg, err) => {
  if (msg === LOOK_ONLY) return;   // a look-only refusal has already said so, with its link (F7-1)
  const d = document.createElement('div');
  d.className = 'toastmsg' + (err ? ' err' : ''); d.textContent = msg;
  $('#toast').append(d); setTimeout(() => d.remove(), 3600);
};
// A toast with an Undo button: mistakes are cheap, so nobody needs an "are you sure".
const toastUndo = (msg, undo) => {
  const d = document.createElement('div'); d.className = 'toastmsg undo';
  d.innerHTML = `<span>${esc(msg)}</span><button>Undo</button>`;
  d.querySelector('button').onclick = async () => { d.remove(); try { await undo(); } catch (e) { toast(e.message, true); } };
  $('#toast').append(d); setTimeout(() => d.remove(), 10000);
};
// A date-only value (2026-03-16) is a Hawaiʻi calendar day, not UTC midnight.
const asDate = d => new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? d + 'T12:00:00-10:00' : d);
const fmtDate = (d, opts) => d ? asDate(d).toLocaleString('en-US',
  { timeZone: 'Pacific/Honolulu', month: 'numeric', day: 'numeric', ...opts }) : '—';
const fmtDT = d => fmtDate(d, { weekday: 'short', hour: 'numeric', minute: '2-digit' }).replace(/^(\w{3}),/, '$1');   // "Wed 3/18, 1:00 PM": nobody should have to work out the weekday
const daysAgo = d => d ? Math.floor((Date.now() - new Date(d)) / 864e5) : null;
const effStage = b => b.stage_override || b.stage || 'introduced';
const advocate = id => S.advocates.find(a => a.id === id);
const owners = b => (S.assignments[b.id] || []).map(advocate).filter(Boolean);
const capitolUrl = b => {
  const m = (b.bill_number||'').match(/^([A-Z]+)(\d+)$/);
  return m ? `https://www.capitol.hawaii.gov/session/measure_indiv.aspx?billtype=${m[1]}&billnumber=${m[2]}&year=${b.session_year||SESSION_YEAR}`
           : (b.state_url || '#');
};
const AMENDED_RE = /as amended|\b[HSC]D\s*\d/i;
const sponsorText = b => {
  const sp = b.sponsors || []; if (!sp.length) return '\u2014';
  const names = sp.slice(0, 6).map((s, i) => i === 0 ? `<b>${esc(s.n)}</b>` : esc(s.n)).join(', ');
  return names + (sp.length > 6 ? ` +${sp.length - 6} more` : '');
};
const av = (a, cls='avatar') =>
  `<span class="${cls}" style="background:${a?.color || '#8FA1AD'}" title="${esc(a?.full_name||'')}">${esc(a?.initials || '?')}</span>`;

// ---------------- data layer ----------------
// Supabase answers one request with at most 1,000 rows (the project's API "Max rows"), whatever .limit() asks for, and
// says nothing when it cuts: .limit(2000) on 1,400 tracked bills quietly returns the first 1,000 by number, and 60 days
// of hearings in session (up to 4,000 rows) came back as the oldest 1,000, without the week ahead. So every load that
// can grow is read in pages. make(opts) builds the query afresh for each page, passes opts to select(), and orders by
// something unique, or a row can repeat or fall between two pages. A short first page is the whole answer and costs
// one request, exactly as before; only a full page asks how many there are and fetches the rest together. Asking for
// the total up front instead made every load count its rows a second time, which doubled the slowest query of Nate's
// sign-in (R-034). Resolves like one query: { data, error }. PAGE is the server's cap: lower it if "Max rows" is.
const PAGE = 1000;
async function allRows(make) {
  const first = await make().range(0, PAGE - 1);
  if (first.error || (first.data || []).length < PAGE) return first;
  const { count, error } = await make({ count: 'exact', head: true });
  if (error) return { ...first, data: null, error };
  const rest = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(count / PAGE) - 1) },
    (_, i) => make().range(PAGE * (i + 1), PAGE * (i + 2) - 1)));
  return rest.find(r => r.error) || { ...first, data: first.data.concat(...rest.map(r => r.data)) };
}
// Priority follows the position (R-175, Nate 10/5): strongly support is P1, every other position P2, no position none.
// It is not its own choice any more; the database sets it the same way (migration 143), and this keeps the screen in
// step with it, Undo included, without a reload.
const priorityOf = pos => !pos ? null : pos === 'strongly_support' ? 1 : 2;
const withPriority = p => 'position' in p ? { ...p, priority: priorityOf(p.position) } : p;
const DB = {
  async init() {
    if (DEMO) { await demoInit(); return; }
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm');
    S.supa = lookOnlyClient(createClient(SUPABASE_URL, SUPABASE_KEY));
    const { data } = await S.supa.auth.getSession();
    S.session = data.session;
    S.supa.auth.onAuthStateChange((e, sess) => {
      const had = !!S.session; S.session = sess;
      // A recovery link creates a real session, so without this branch boot()
      // would just load the app and never offer to set a new password.
      if (e === 'PASSWORD_RECOVERY') { RECOVERY = true; renderRecovery(); return; }
      if (!!sess !== had) boot();
    });
  },
  async login(email, password) {
    const { error } = await S.supa.auth.signInWithPassword({ email, password });
    if (error) throw error;
  },
  async sendRecovery(email) {
    // redirectTo must also be on the Supabase redirect allowlist, and Site URL
    // must point at this app - otherwise the link verifies, then bounces the
    // browser to a dead address and spends the token for nothing.
    const { error } = await S.supa.auth.resetPasswordForEmail(email, { redirectTo: STAFF_URL });   // back to the staff app, never this old address (F7-3)
    if (error) throw error;
  },
  async setPassword(password) {
    const { error } = await S.supa.auth.updateUser({ password });
    if (error) throw error;
  },
  logout() { DEMO ? location.reload() : S.supa.auth.signOut(); },
  async loadAll() {
    if (DEMO) return;
    // link my login to my advocate row (no-op after first time)
    const { data: myId, error: claimErr } = await S.supa.rpc('claim_advocate');
    if (claimErr) console.warn('claim_advocate:', claimErr.message);
    // One clock for the whole load, so every page of a paged query asks for the same window.
    const loadedAt = Date.now(), daysBack = d => new Date(loadedAt - d * 864e5).toISOString();
    const [adv, bills, asg, camps, bc, hear, pulse, feed, todos, drafts, comms, scfg, ccfg, ecfg, sycfg, dls, slots, fol, att, outc, msgs, reads, inb, scal, pls, plb, plf, legs, cms, cps, sts, als, segs, fups, mut] = await Promise.all([
      S.supa.from('advocates').select('*').order('full_name'),
      allRows(o => S.supa.from('bills').select('*', o).eq('tracked', true).order('bill_number').order('id')),
      allRows(o => S.supa.from('bill_assignments').select('bill_id,advocate_id', o).order('bill_id').order('advocate_id')),
      S.supa.from('campaigns').select('*').order('sort_order'),
      allRows(o => S.supa.from('bill_campaigns').select('bill_id,campaign_id', o).order('bill_id').order('campaign_id')),
      // Hearings of tracked bills only (R-152 B, as Staff v2's read): about a tenth of the rows on a peak day.
      allRows(o => S.supa.from('hearings').select('*, bills!inner(tracked)', o).eq('bills.tracked', true).gte('scheduled_at', daysBack(60)).order('id')),
      allRows(o => S.supa.from('bill_pulse').select('*', o).order('bill_id')),
      S.supa.from('activity_log').select('*').eq('source','team')
        .order('occurred_at', { ascending: false }).limit(25),
      allRows(o => S.supa.from('bill_todos').select('*', o).order('sort_order').order('created_at').order('id')),
      allRows(o => S.supa.from('testimony_drafts').select('*', o).order('created_at').order('id')),
      S.supa.from('committees').select('*'),
      S.supa.from('app_settings').select('value').eq('key', 'slack').maybeSingle(),
      S.supa.from('app_settings').select('value').eq('key', 'calendar').maybeSingle(),
      S.supa.from('app_settings').select('value').eq('key', 'email').maybeSingle(),
      S.supa.from('app_settings').select('value').eq('key', 'sync').maybeSingle(),
      S.supa.from('session_deadlines').select('*'),
      S.supa.from('committee_slots').select('*'),
      allRows(o => S.supa.from('bill_follows').select('advocate_id,bill_id', o).order('advocate_id').order('bill_id')),
      allRows(o => S.supa.from('hearing_attendance').select('hearing_id,advocate_id', o).order('hearing_id').order('advocate_id')),
      allRows(o => S.supa.from('hearing_outcomes').select('*', o).gte('scheduled_at', daysBack(14)).order('hearing_id')),
      allRows(o => S.supa.from('bill_messages').select('*', o).is('deleted_at', null).gte('created_at', daysBack(90)).order('created_at').order('id')),
      allRows(o => S.supa.from('bill_message_reads').select('*', o).order('advocate_id').order('bill_id')),
      S.supa.rpc('my_inbox', { p_limit: 300 }),
      S.supa.from('session_calendar').select('*'),
      S.supa.from('public_lists').select('*').is('archived_at', null).order('sort_order').order('created_at'),
      S.supa.from('public_list_bills').select('*').order('sort_order').order('added_at'),
      S.supa.rpc('list_follow_counts'),
      S.supa.from('legislators').select('*').eq('active', true).order('chamber').order('district'),
      allRows(o => S.supa.from('committee_members').select('*', o).order('session_year').order('committee').order('legislator_id')),
      S.supa.from('committee_counterparts').select('*'),
      allRows(o => S.supa.from('legislator_stances').select('*', o).order('bill_id').order('legislator_id')),
      S.supa.from('action_alerts').select('*').order('created_at', { ascending: false }).limit(200),
      S.supa.from('people_segments').select('*').order('name'),
      S.supa.from('people_followups').select('*, person:people(id,name,email,phone)').is('done_at', null).order('due', { nullsFirst: false }),
      allRows(o => S.supa.from('bill_mutes').select('advocate_id,bill_id', o).is('unmuted_at', null).order('advocate_id').order('bill_id')),
    ]);
    S.inbox = inb?.data || [];
    S.messages = {}; (msgs?.data || []).forEach(m => (S.messages[m.bill_id] ??= []).push(m));
    S.chatSeen = Object.fromEntries((reads?.data || []).map(r => [r.bill_id, r.seen_at]));
    S.slackCfg = scfg?.data?.value || null;
    S.calCfg = ccfg?.data?.value || null;
    ({ err: S.emailCfgErr, cfg: S.emailCfg } = emailCfgOf(ecfg));
    S.syncCfg = sycfg?.data?.value || {};
    applySessionDeadlines(dls?.data || []);
    S.sessionCal = scal?.data || [];
    S.alerts = als?.data || [];
    S.people = []; S.peopleLoaded = false; S.segments = segs?.data || []; S.followups = fups?.data || []; S.peopleNotes = {}; S.personTL = {};
    S.legislators = legs?.data || []; S.committeeMembers = cms?.data || []; S.counterparts = cps?.data || []; S.stances = sts?.data || []; S.legNotes = {};
    S.lists = pls?.data || []; S.listBills = plb?.data || []; S.listFollowers = Object.fromEntries((plf?.data || []).map(r => [r.list_id, Number(r.followers)]));
    S.slots = slots?.data || [];
    S.followersBy = {}; (fol?.data || []).forEach(r => (S.followersBy[r.bill_id] ??= []).push(r.advocate_id));
    S.attend = {}; (att?.data || []).forEach(r => (S.attend[r.hearing_id] ??= []).push(r.advocate_id));
    S.outcomes = Object.fromEntries((outc?.data || []).map(o => [o.hearing_id, o]));
    for (const r of [adv, bills, asg, camps, bc, hear, pulse, feed])
      if (r.error) throw r.error;
    S.advocates = adv.data; S.bills = bills.data; S.campaigns = camps.data; loadFilters();
    S.hearings = hear.data.map(({ bills: _b, ...h }) => h);
    S.assignments = {}; asg.data.forEach(r =>
      (S.assignments[r.bill_id] ??= []).push(r.advocate_id));
    S.billCampaigns = {}; bc.data.forEach(r =>
      (S.billCampaigns[r.bill_id] ??= []).push(r.campaign_id));
    // Additive feature: if migration 004 has not run on this database yet, the
    // rest of the app must still load. Same treatment as sync_runs below.
    S.todos = {};
    if (todos.error) console.warn('bill_todos:', todos.error.message);
    else todos.data.forEach(t => (S.todos[t.bill_id] ??= []).push(t));
    // Testimony drafts are made by the backend job (migration 005); the app
    // only links to them and lets staff mark one filed. Non-fatal as above.
    S.drafts = {};
    if (drafts.error) console.warn('testimony_drafts:', drafts.error.message);
    else drafts.data.forEach(d => (S.drafts[d.bill_id] ??= []).push(d));
    // Committee names and chairs (migration 007). Optional: without the table
    // the Next block shows the code and everything else still works.
    S.committees = {};
    if (comms.error) console.warn('committees:', comms.error.message);
    else comms.data.forEach(c => { S.committees[c.code] = c; });
    S.pulse = Object.fromEntries(pulse.data.map(p => [p.bill_id, p]));
    S.feed = feed.data;
    S.me = S.advocates.find(a => a.id === myId) ||
           S.advocates.find(a => a.email === S.session?.user?.email) || null;
    S.follows = new Set(Object.entries(S.followersBy).filter(([, ids]) => S.me && ids.includes(S.me.id)).map(([id]) => id));
    S.mutes = new Set((mut?.data || []).filter(r => S.me && r.advocate_id === S.me.id).map(r => r.bill_id));
    // Nothing owned or followed yet: the empty "My bills" page helps nobody.
    if (S.me && S.owner === 'me' && !S.bills.some(b => (S.assignments[b.id] || []).includes(S.me.id) || S.follows.has(b.id))) S.owner = 'all';
    // Freshness indicator data - never let this block the app
    try {
      const sr = await S.supa.from('sync_runs').select('finished_at,ok')
        .order('started_at', { ascending: false }).limit(10);
      S.syncRuns = sr.data || [];
    } catch { S.syncRuns = []; }
    // Companion stages for the "companion alive" chip (non-fatal)
    try {
      const nums = [...new Set(S.bills.flatMap(b => b.companions || []))];
      if (nums.length) {
        const ci = await allRows(o => S.supa.from('bills').select('bill_number,stage,stage_override', o)
          .in('bill_number', nums).order('id'));
        S.compStage = Object.fromEntries((ci.data || [])
          .map(r => [r.bill_number, r.stage_override || r.stage || 'introduced']));
      }
    } catch { S.compStage = {}; }
    // Official actions found since this person's previous visit (non-fatal)
    try {
      const ev = await S.supa.from('activity_log')
        .select('bill_id,title,occurred_at,created_at')
        .eq('source', 'auto').gt('created_at', new Date(S.sinceVisit).toISOString())
        .order('created_at', { ascending: false }).limit(200);
      S.sinceEvents = ev.data || [];
    } catch { S.sinceEvents = []; }
    // Everything that happened in the last 72 hours, every source (non-fatal)
    try {
      const rc = await S.supa.from('activity_log')
        .select('bill_id,title,details,occurred_at,type,advocate_id,source')
        .gt('occurred_at', new Date(Date.now() - 72 * 3600e3).toISOString())
        .order('occurred_at', { ascending: false }).limit(300);
      S.recentEvents = rc.data || [];
    } catch { S.recentEvents = []; }
  },
  async timeline(billId) {
    if (DEMO) return DEMO_TL.filter(t => t.bill_id === billId);
    const { data, error } = await S.supa.from('activity_log')
      .select('*').eq('bill_id', billId).order('occurred_at', { ascending: false }).limit(200);
    if (error) throw error; return data;
  },
  async addActivity(billId, type, title, details) {
    if (DEMO) { DEMO_TL.unshift({ bill_id: billId, advocate_id: S.me.id, type,
      title, details, occurred_at: new Date().toISOString(), source: 'team' }); return; }
    const { error } = await S.supa.from('activity_log').insert({
      bill_id: billId, advocate_id: S.me.id, type, title, details: details || null });
    if (error) throw error;
  },
  async updateBill(billId, patch) {
    patch = withPriority(patch);
    // Optimistic: patch local state first so the UI feels instant, but keep
    // a snapshot of just the touched keys so a rejected write can be undone.
    // Without this a failed save leaves the screen showing a value the
    // database never accepted.
    const b = S.bills.find(x => x.id === billId);
    const before = {};
    if (b) { for (const k of Object.keys(patch)) before[k] = b[k]; Object.assign(b, patch); }
    if (DEMO) return;
    const { error } = await S.supa.from('bills').update(patch).eq('id', billId);
    if (error) { if (b) Object.assign(b, before); throw error; }
  },
  async follow(billId, on) {
    S.follows ??= new Set(); if (on) S.follows.add(billId); else S.follows.delete(billId);
    if (DEMO) return;
    const r = on ? await S.supa.from('bill_follows').insert({ advocate_id: S.me.id, bill_id: billId })
                 : await S.supa.from('bill_follows').delete().eq('advocate_id', S.me.id).eq('bill_id', billId);
    if (r.error) { if (on) S.follows.delete(billId); else S.follows.add(billId); throw r.error; }
  },
  // Mute (migration 052): off my dashboard and out of my alerts until a hearing is scheduled. The server
  // refuses while a hearing is still ahead, and says so.
  async mute(billId, on) {
    S.mutes ??= new Set(); if (on) S.mutes.add(billId); else S.mutes.delete(billId);
    if (DEMO) return;
    const { error } = await S.supa.rpc('set_bill_mute', { p_bill: billId, p_muted: on });
    if (error) { if (on) S.mutes.delete(billId); else S.mutes.add(billId); throw error; }
  },
  async attend(hearingId, on) {
    S.attend ??= {}; const cur = S.attend[hearingId] || [];
    S.attend[hearingId] = on ? [...new Set([...cur, S.me.id])] : cur.filter(id => id !== S.me.id);
    if (DEMO) return;
    const r = on ? await S.supa.from('hearing_attendance').insert({ hearing_id: hearingId, advocate_id: S.me.id })
                 : await S.supa.from('hearing_attendance').delete().eq('hearing_id', hearingId).eq('advocate_id', S.me.id);
    if (r.error) { S.attend[hearingId] = cur; throw r.error; }
  },
  async setOwner(billId, advocateId) {
    S.assignments[billId] = advocateId ? [advocateId] : [];
    if (DEMO) return;
    await S.supa.from('bill_assignments').delete().eq('bill_id', billId);
    if (advocateId) {
      const { error } = await S.supa.from('bill_assignments')
        .insert({ bill_id: billId, advocate_id: advocateId, is_lead: true });
      if (error) throw error;
    }
  },
  async bulkUpdate(ids, patch) {
    patch = withPriority(patch);
    const before = new Map();
    ids.forEach(id => { const b = S.bills.find(x => x.id === id); if (!b) return;
      const snap = {}; for (const k of Object.keys(patch)) snap[k] = b[k];
      before.set(id, snap); Object.assign(b, patch); });
    if (DEMO) return;
    const { error } = await S.supa.from('bills').update(patch).in('id', ids);
    if (error) {                                  // undo every row we touched
      before.forEach((snap, id) => { const b = S.bills.find(x => x.id === id);
        if (b) Object.assign(b, snap); });
      throw error;
    }
  },
  async addToCampaign(ids, campaignId) {
    ids.forEach(id => { const arr = (S.billCampaigns[id] ??= []);
      if (!arr.includes(campaignId)) arr.push(campaignId); });
    if (DEMO) return;
    const rows = ids.map(id => ({ bill_id: id, campaign_id: campaignId }));
    const { error } = await S.supa.from('bill_campaigns')
      .upsert(rows, { onConflict: 'bill_id,campaign_id', ignoreDuplicates: true });
    if (error) throw error;
  },
  async toggleCampaign(billId, campaignId, on) {
    const arr = (S.billCampaigns[billId] ??= []);
    if (on) { if (!arr.includes(campaignId)) arr.push(campaignId); }
    else S.billCampaigns[billId] = arr.filter(c => c !== campaignId);
    if (DEMO) return;
    const q = on
      ? S.supa.from('bill_campaigns').upsert({ bill_id: billId, campaign_id: campaignId },
          { onConflict: 'bill_id,campaign_id', ignoreDuplicates: true })
      : S.supa.from('bill_campaigns').delete().eq('bill_id', billId).eq('campaign_id', campaignId);
    const { error } = await q;
    if (error) throw error;
  },
  async addTodo(billId, title) {
    const order = (S.todos[billId] || []).length;
    if (DEMO) {
      (S.todos[billId] ??= []).push({ id: crypto.randomUUID(), bill_id: billId, title,
        done: false, due_date: null, assignee_id: S.me?.id || null, sort_order: order,
        created_at: new Date().toISOString() });
      return;
    }
    const { data, error } = await S.supa.from('bill_todos').insert({
      bill_id: billId, title, sort_order: order,
      assignee_id: S.me?.id || null, created_by: S.me?.id || null }).select().single();
    if (error) throw error;
    (S.todos[billId] ??= []).push(data);
  },
  async updateTodo(billId, id, patch) {
    const t = (S.todos[billId] || []).find(x => x.id === id);
    if (!t) return;
    const prev = { ...t };
    Object.assign(t, patch);
    if (DEMO) return;
    const { error } = await S.supa.from('bill_todos').update(patch).eq('id', id);
    if (error) { Object.assign(t, prev); throw error; }
  },
  // Testimony workflow. The database function checks who may do what
  // (admin for first approval, Jess/Jaylen for the second, anyone to file)
  // and queues the emails; the browser only asks for a transition and then
  // nudges notify-send so those emails go out now rather than at the next
  // 30-minute sweep.
  async transition(billId, id, action, note, url) {
    const arr = S.drafts[billId] || [];
    const i = arr.findIndex(x => x.id === id);
    if (i < 0) return;
    if (DEMO) { demoTransition(arr[i], action, note, url); return; }
    const { data, error } = await S.supa.rpc('testimony_transition',
      { p_draft: id, p_action: action, p_note: note || null, p_url: url || null });
    if (error) throw error;
    arr[i] = data;
    // An approval can be undone for a few seconds (migration 058). Its messages wait out that window before the
    // outbox is nudged, so an Undo holds them before anyone is told; everything else goes at once.
    const tok = S.session?.access_token;
    if (tok) setTimeout(() => fetch(`${SUPABASE_URL}/functions/v1/notify-send`, { method: 'POST',
      headers: { Authorization: `Bearer ${tok}`, apikey: SUPABASE_KEY } }).catch(() => {}), action === 'approve' ? 12000 : 0);
  },
  async deleteTodo(billId, id) {
    const arr = S.todos[billId] || [];
    const i = arr.findIndex(x => x.id === id);
    if (i < 0) return;
    const [gone] = arr.splice(i, 1);
    if (DEMO) return;
    const { error } = await S.supa.from('bill_todos').delete().eq('id', id);
    if (error) { arr.splice(i, 0, gone); throw error; }
  },
  async companionInfo(nums) {
    if (DEMO) return S.bills.filter(b => nums.includes(b.bill_number));
    const { data, error } = await S.supa.from('bills')
      .select('id,bill_number,stage,stage_override,tracked,session_year,state_url')
      .in('bill_number', nums);
    if (error) throw error; return data;
  },
  async searchUntracked(q) {
    if (DEMO) { const ql = q.toLowerCase(), qn = ql.replace(/\s/g, ''); return (S.snapshot?.index || []).filter(b => b.bill_number.toLowerCase().includes(qn) || (b.title || '').toLowerCase().includes(ql)).slice(0, 40).map(b => ({ ...b, last_action: null, last_action_date: null })); }
    const safe = q.replace(/[%,()]/g, ' ').trim();
    const { data, error } = await S.supa.from('bills')
      .select('id,bill_number,title,last_action,last_action_date')
      .eq('tracked', false)
      .or(`bill_number.ilike.%${safe.replace(/\s/g,'')}%,title.ilike.%${safe}%`)
      .limit(15);
    if (error) throw error; return data;
  },
  async saveMyPrefs({ slack_dm, prefs }) {
    Object.assign(S.me, { slack_dm, prefs });
    if (DEMO) return;
    const { error } = await S.supa.from('advocates').update({ slack_dm, prefs }).eq('id', S.me.id);
    if (error) throw error;
  },
  async saveSlackSettings(cfg, coalitionChannels) {
    S.slackCfg = cfg;
    for (const [id, ch] of coalitionChannels) { const c = S.campaigns.find(x => x.id === id); if (c) c.slack_channel = ch; }
    if (DEMO) return;
    const { error } = await S.supa.from('app_settings').upsert({ key: 'slack', value: cfg, updated_at: new Date().toISOString() });
    if (error) throw error;
    for (const [id, ch] of coalitionChannels) {
      const { error: e2 } = await S.supa.from('campaigns').update({ slack_channel: ch }).eq('id', id);
      if (e2) throw e2;
    }
  },
  async setSecret(key, value) {
    if (DEMO) return 'saved';
    const { data, error } = await S.supa.rpc('set_secret', { p_key: key, p_value: value });
    if (error) throw error; return data;
  },
  async secretStatus() {
    if (DEMO) return { slack_bot_token: 57 };
    const { data, error } = await S.supa.rpc('secret_status');
    if (error) throw error; return data || {};
  },
  async connectCalendar() {
    if (DEMO) { toast('Sandbox: nothing to connect'); return; }
    const { data, error } = await S.supa.rpc('calendar_connect_state');
    if (error) throw error;
    location.href = `${SUPABASE_URL}/functions/v1/google-connect?state=${encodeURIComponent(data)}`;
  },
  // ---- opening weeks (migration 021) ----
  async readiness() {
    if (DEMO) return DEMO_READINESS;
    const { data, error } = await S.supa.rpc('readiness'); if (error) throw error; return data;
  },
  async saveReadinessManual(key, done, note) {
    const cur = { ...(S.readinessManual || {}) }; cur[key] = { done, note: note || '', by: S.me?.initials || null, at: new Date().toISOString() };
    S.readinessManual = cur;
    if (DEMO) return;
    const { error } = await S.supa.from('app_settings').upsert({ key: 'readiness', value: cur, updated_at: new Date().toISOString() });
    if (error) throw error;
  },
  async triageQueue(campaignId, matchedOnly) {
    if (DEMO) return demoTriageQueue(campaignId, matchedOnly).slice(0, 400);
    const { data, error } = await S.supa.rpc('triage_queue', { p_campaign: campaignId || null, p_matched_only: !!matchedOnly, p_limit: 400 });
    if (error) throw error; return data;
  },
  async triageCounts() {
    if (DEMO) { const q = demoTriageQueue(null, false); return { year: SESSION_YEAR, introduced: S.bills.length + (S.snapshot?.index || []).length, tracked: S.bills.length, undecided: q.length, suggested: q.filter(r => r.matches).length }; }
    const { data, error } = await S.supa.rpc('triage_counts'); if (error) throw error; return data;
  },
  async triageTrack(row, campaignId) {
    const camp = S.campaigns.find(c => c.id === campaignId);
    if (DEMO) {
      const b = { ...row, tracked: true, is_public: true, position: 'monitor', priority: 2, stage: 'introduced', referrals: [], sponsors: [], companions: row.companions || [], session_year: SESSION_YEAR, state_url: 'https://www.capitol.hawaii.gov', last_action: 'Introduced and Pass First Reading.', last_action_date: new Date().toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' }) };
      S.bills.push(b); S.bills.sort((a, b2) => a.bill_number.localeCompare(b2.bill_number));
      if (camp) { S.billCampaigns[b.id] = [camp.id]; if (camp.owner_id) S.assignments[b.id] = [camp.owner_id]; }
      S.demoTriaged.add(row.id); return b;
    }
    const { error } = await S.supa.rpc('triage_track', { p_bill: row.id, p_campaign: campaignId || null }); if (error) throw error;
    const { data } = await S.supa.from('bills').select('*').eq('id', row.id).single();
    if (data) { S.bills = S.bills.filter(x => x.id !== data.id).concat(data).sort((a, b2) => a.bill_number.localeCompare(b2.bill_number)); }
    if (camp) { S.billCampaigns[row.id] = [camp.id]; if (camp.owner_id && !(S.assignments[row.id] || []).length) S.assignments[row.id] = [camp.owner_id]; }
    return data;
  },
  async triageSkip(row) {
    if (DEMO) { S.demoTriaged.add(row.id); return; }
    const { error } = await S.supa.rpc('triage_skip', { p_bill: row.id }); if (error) throw error;
  },
  async triageUndo(row) {
    if (DEMO) { S.demoTriaged.delete(row.id); S.bills = S.bills.filter(b => b.id !== row.id); return; }
    const { error } = await S.supa.rpc('triage_undo', { p_bill: row.id }); if (error) throw error;
    if (row.tracked) { await S.supa.from('bills').update({ tracked: false }).eq('id', row.id); S.bills = S.bills.filter(b => b.id !== row.id); }
  },
  async saveCampaign(id, patch) {
    const c = S.campaigns.find(x => x.id === id); if (c) Object.assign(c, patch);
    if (DEMO) return;
    const { error } = await S.supa.from('campaigns').update(patch).eq('id', id); if (error) throw error;
  },
  async importTracker(rows, apply) {
    if (DEMO) throw new Error('The sandbox does not import; use the live app.');
    const { data, error } = await S.supa.rpc('import_tracker', { p_rows: rows, p_apply: !!apply }); if (error) throw error; return data;
  },
  // Start a GitHub workflow from Settings (admin-dispatch Edge Function).
  async dispatch(event, payload) {
    if (DEMO) throw new Error('The sandbox cannot start workflows.');
    const { data } = await S.supa.auth.getSession();
    const r = await fetch(`${SUPABASE_URL}/functions/v1/admin-dispatch`, { method: 'POST', headers: { authorization: `Bearer ${data.session?.access_token}`, apikey: SUPABASE_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ event, payload }) });
    const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
    if (!j.ok) throw new Error(j.error || 'could not start'); return j;
  },
  // ---- inbox (migration 032): everything addressed to me, read or unread ----
  async loadInbox() {
    if (DEMO) return S.inbox;
    const { data, error } = await S.supa.rpc('my_inbox', { p_limit: 300 }); if (error) throw error; S.inbox = data || []; return S.inbox;
  },
  async inboxMark(keys) {
    const set = new Set(keys); (S.inbox || []).forEach(i => { if (set.has(i.key)) i.unread = false; });
    if (DEMO || !keys.length) return;
    const { error } = await S.supa.rpc('inbox_mark', { p_keys: keys }); if (error) throw error;
  },
  async inboxUnmark(keys) {
    const set = new Set(keys); (S.inbox || []).forEach(i => { if (set.has(i.key)) i.unread = true; });
    if (DEMO || !keys.length) return;
    const { error } = await S.supa.rpc('inbox_unmark', { p_keys: keys }); if (error) throw error;
  },
  // ---- bill chat (migration 025) ----
  async sendMessage(billId, body) {
    const m = { id: 'm' + Date.now(), bill_id: billId, advocate_id: S.me?.id, body, created_at: new Date().toISOString() };
    if (!DEMO) { const { data, error } = await S.supa.from('bill_messages').insert({ bill_id: billId, advocate_id: S.me.id, body }).select().single(); if (error) throw error; Object.assign(m, data); }
    (S.messages[billId] ??= []).push(m); S.chatSeen[billId] = new Date().toISOString(); return m;
  },
  async deleteMessage(m) {
    if (!DEMO) { const { error } = await S.supa.from('bill_messages').update({ deleted_at: new Date().toISOString() }).eq('id', m.id); if (error) throw error; }
    S.messages[m.bill_id] = (S.messages[m.bill_id] || []).filter(x => x.id !== m.id);
  },
  async markChatSeen(billId) {
    S.chatSeen[billId] = new Date().toISOString();
    const keys = (S.inbox || []).filter(i => i.unread && i.kind === 'message' && i.bill_id === billId).map(i => i.key);
    if (keys.length) DB.inboxMark(keys).catch(() => {});
    if (DEMO) return;
    await S.supa.from('bill_message_reads').upsert({ advocate_id: S.me.id, bill_id: billId, seen_at: S.chatSeen[billId] });
  },

  // ---- people (CRM) ----
  async loadPeople() {
    if (S.peopleLoaded || S.peopleLoading) return; S.peopleLoading = true;
    try { const { data, error } = await allRows(o => S.supa.from('people_overview').select('*', o).order('last_active', { ascending: false, nullsFirst: false }).order('id')); if (error) throw error; S.people = data || []; S.peopleLoaded = true; }
    finally { S.peopleLoading = false; }
  },
  async ensurePerson(id) { if (personById(id)) return personById(id); if (DEMO) return null; return this.refreshPerson(id); },
  async bulkTag(ids, tag, add) { if (DEMO) { for (const id of ids) { const p = personById(id); p.tags = add ? [...new Set([...p.tags, tag])] : p.tags.filter(t => t !== tag); } return ids.length; } const { data, error } = await S.supa.rpc('people_bulk_tag', { p_ids: ids, p_tag: tag, p_add: add }); if (error) throw error; for (const id of ids) { const p = personById(id); if (p) p.tags = add ? [...new Set([...p.tags, tag])] : p.tags.filter(t => t !== tag); } return data; },
  async bulkFollowup(ids, advocateId, what, due) { if (DEMO) { for (const id of ids) S.followups.push({ id: Date.now() + Math.random(), person_id: id, advocate_id: advocateId, what, due: due || null, created_by: S.me.id, created_at: new Date().toISOString(), person: personById(id) }); return ids.length; } const { data, error } = await S.supa.rpc('people_bulk_followup', { p_ids: ids, p_advocate: advocateId, p_what: what, p_due: due || null }); if (error) throw error; const { data: f } = await S.supa.from('people_followups').select('*, person:people(id,name,email,phone)').is('done_at', null).order('due', { nullsFirst: false }); if (f) S.followups = f; return data; },
  async refreshPerson(id) { const { data, error } = await S.supa.from('people_overview').select('*').eq('id', id).maybeSingle(); if (error) throw error; const i = S.people.findIndex(p => p.id === id); if (data) { if (i >= 0) S.people[i] = data; else S.people.unshift(data); } else if (i >= 0) S.people.splice(i, 1); return data; },
  async savePerson(id, patch) {
    if (DEMO) { const p = personById(id); Object.assign(p, patch, { island: islandOf(patch.senate_district ?? p.senate_district) }); if (!p.has_account && 'action_alerts' in patch) p.action_optin = !!patch.action_alerts; return p; }
    const { error } = await S.supa.from('people').update({ ...patch, island: 'senate_district' in patch ? islandOf(patch.senate_district) : undefined, updated_at: new Date().toISOString() }).eq('id', id); if (error) throw error;
    return this.refreshPerson(id);
  },
  // R-341: through add_supporter (migration 190), the same call as Staff v2.
  async addPerson(fields) {
    if (DEMO) { const p = { id: 'p' + Date.now(), tags: [], interests: [], ...fields, source: 'manual', created_at: new Date().toISOString(), last_active: new Date().toISOString(), has_account: false, action_optin: !!fields.action_alerts, bill_ids: [], list_ids: [], actions: 0, testimonies: 0, emails_sent: 0, emails_opened: 0, emails_clicked: 0, score: 0, island: islandOf(fields.senate_district) }; S.people.unshift(p); S.personTL[p.id] = [{ at: p.created_at, kind: 'added', label: 'Added by hand' }]; return p; }
    const { data, error } = await S.supa.rpc('add_supporter', { p: { email: fields.email, name: fields.name ?? null, phone: fields.phone ?? null } }); if (error) throw error;
    if (!S.me?.is_admin) return { ok: true };   // the same answer whether or not they were already on the list
    if (!data?.id) throw new Error('That email is already in Supporters.');
    return this.refreshPerson(data.id);
  },
  async deletePerson(id) { if (!DEMO) { const { error } = await S.supa.from('people').delete().eq('id', id); if (error) throw error; } S.people = S.people.filter(p => p.id !== id); },
  async mergePeople(keep, drop) { if (DEMO) { const k = personById(keep), d = personById(drop); k.tags = [...new Set([...k.tags, ...d.tags])]; S.people = S.people.filter(p => p.id !== drop); return k; } const { error } = await S.supa.rpc('merge_people', { p_keep: keep, p_drop: drop }); if (error) throw error; S.people = S.people.filter(p => p.id !== drop); return this.refreshPerson(keep); },
  async importPeople(rows, note) { if (DEMO) { let added = 0, updated = 0, skipped = 0; for (const r of rows) { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email || '')) { skipped++; continue; } const ex = S.people.find(p => p.email.toLowerCase() === r.email.toLowerCase()); if (ex) { ex.tags = [...new Set([...ex.tags, ...(r.tags || [])])]; updated++; } else { await this.addPerson({ email: r.email.toLowerCase(), name: r.name || null, phone: r.phone || null, tags: r.tags || [], interests: r.interests || [], action_alerts: r.action_alerts ?? null }); S.people[0].source = 'import'; S.people[0].source_note = note; added++; } } return { added, updated, skipped }; }
    let tot = { added: 0, updated: 0, skipped: 0 };
    for (let i = 0; i < rows.length; i += 500) { const { data, error } = await S.supa.rpc('import_people', { p_rows: rows.slice(i, i + 500), p_source_note: note || null }); if (error) throw error; const r = data?.[0] || {}; tot = { added: tot.added + (r.added || 0), updated: tot.updated + (r.updated || 0), skipped: tot.skipped + (r.skipped || 0) }; }
    S.peopleLoaded = false; await this.loadPeople();
    return tot;
  },
  async personNotes(id) { if (DEMO) return S.peopleNotes[id] ??= []; const { data, error } = await S.supa.from('people_notes').select('*').eq('person_id', id).order('created_at', { ascending: false }); if (error) throw error; return S.peopleNotes[id] = data || []; },
  async addPersonNote(id, body) { if (DEMO) { (S.peopleNotes[id] ??= []).unshift({ id: Date.now(), person_id: id, advocate_id: S.me.id, body, created_at: new Date().toISOString() }); return; } const { error } = await S.supa.from('people_notes').insert({ person_id: id, advocate_id: S.me.id, body }); if (error) throw error; await this.personNotes(id); },
  async delPersonNote(noteId, id) { if (DEMO) { S.peopleNotes[id] = (S.peopleNotes[id] || []).filter(n => String(n.id) !== String(noteId)); return; } const { error } = await S.supa.from('people_notes').delete().eq('id', noteId); if (error) throw error; await this.personNotes(id); },
  async personTimeline(id) { if (DEMO) return S.personTL[id] ??= []; const { data, error } = await S.supa.rpc('person_timeline', { p_person: id }); if (error) throw error; return S.personTL[id] = data || []; },
  async addFollowup(personId, advocateId, what, due) { if (DEMO) { S.followups.push({ id: Date.now(), person_id: personId, advocate_id: advocateId, what, due: due || null, created_by: S.me.id, created_at: new Date().toISOString(), person: personById(personId) }); return; } const { data, error } = await S.supa.from('people_followups').insert({ person_id: personId, advocate_id: advocateId, what, due: due || null, created_by: S.me.id }).select('*, person:people(id,name,email,phone)').single(); if (error) throw error; S.followups.push(data); },
  async doneFollowup(id) { if (!DEMO) { const { error } = await S.supa.from('people_followups').update({ done_at: new Date().toISOString() }).eq('id', id); if (error) throw error; } S.followups = S.followups.filter(f => f.id !== id); },
  async saveSegment(seg) {
    if (DEMO) { if (seg.id) Object.assign(S.segments.find(x => x.id === seg.id), seg); else { seg.id = 's' + Date.now(); seg.created_by = S.me.id; S.segments.push(seg); } S.segments.sort((a, b) => a.name.localeCompare(b.name)); return seg; }
    const { data, error } = seg.id ? await S.supa.from('people_segments').update({ name: seg.name, filter: seg.filter }).eq('id', seg.id).select('*').single() : await S.supa.from('people_segments').insert({ name: seg.name, filter: seg.filter, created_by: S.me.id }).select('*').single(); if (error) throw error;
    const i = S.segments.findIndex(x => x.id === data.id); if (i >= 0) S.segments[i] = data; else S.segments.push(data); S.segments.sort((a, b) => a.name.localeCompare(b.name)); return data;
  },
  async deleteSegment(id) { if (!DEMO) { const { error } = await S.supa.from('people_segments').delete().eq('id', id); if (error) throw error; } S.segments = S.segments.filter(x => x.id !== id); },
  // ---- action alerts (email to followers) ----
  async alertAudience(billId, listId, segmentId) { if (DEMO) return segmentId ? segmentPeople(segmentId).filter(p => p.action_optin).length : billId ? 12 : 31; const { data, error } = await S.supa.rpc('alert_audience', { p_bill: billId || null, p_list: listId || null, p_segment: segmentId || null }); if (error) throw error; return data || 0; },
  async canAlert(billId, listId, segmentId) { if (DEMO) return true; const { data } = await S.supa.rpc('can_alert', { p_bill: billId || null, p_list: listId || null, p_segment: segmentId || null }); return !!data; },
  async saveAlert(a) {
    if (DEMO) { if (!a.id) { a.id = -Date.now(); a.status = 'draft'; a.created_at = new Date().toISOString(); a.author_id = S.me?.id; S.alerts.unshift(a); } else Object.assign(S.alerts.find(x => x.id === a.id) || {}, a); return a; }
    const row = { bill_id: a.bill_id || null, list_id: a.list_id || null, segment_id: a.segment_id || null, subject: a.subject, body: a.body, body_html: a.body_html || null, author_id: S.me?.id, updated_at: new Date().toISOString() };
    if (!a.id) { const { data, error } = await S.supa.from('action_alerts').insert(row).select('*').single(); if (error) throw error; S.alerts.unshift(data); return data; }
    const { data, error } = await S.supa.from('action_alerts').update({ subject: row.subject, body: row.body, body_html: row.body_html, updated_at: row.updated_at }).eq('id', a.id).select('*').single(); if (error) throw error;
    Object.assign(S.alerts.find(x => x.id === a.id) || {}, data); return data;
  },
  async alertStep(id, action, note) {
    if (DEMO) { const a = S.alerts.find(x => x.id === id); const next = { submit: 'submitted', approve: 'approved', unapprove: 'submitted', return: 'returned', send: 'sent', test: a.status }[action]; Object.assign(a, { status: next, review_note: action === 'return' ? note : a.review_note, sent_at: action === 'send' ? new Date().toISOString() : a.sent_at, recipients: action === 'send' ? 12 : a.recipients }); return a; }
    const { data, error } = await S.supa.rpc('action_alert_step', { p_id: id, p_action: action, p_note: note || null }); if (error) throw error;
    Object.assign(S.alerts.find(x => x.id === id) || {}, data);
    const tok = S.session?.access_token;   // nudge the outbox so DMs, tests and sends go now
    if (tok) fetch(`${SUPABASE_URL}/functions/v1/notify-send`, { method: 'POST', headers: { Authorization: `Bearer ${tok}`, apikey: SUPABASE_KEY } }).catch(() => {});
    return data;
  },
  async deleteAlert(id) { if (!DEMO) { const { error } = await S.supa.from('action_alerts').delete().eq('id', id); if (error) throw error; } S.alerts = S.alerts.filter(x => x.id !== id); },
  // ---- legislators: stances, notes ----
  async setStance(billId, legId, patch) {
    let row = S.stances.find(x => x.bill_id === billId && x.legislator_id === legId);
    if (!row) { row = { bill_id: billId, legislator_id: legId, stance: 'unknown', note: null, contact_id: null }; S.stances.push(row); }
    Object.assign(row, patch, { updated_by: S.me?.id, updated_at: new Date().toISOString() });
    if (DEMO) return;
    const { error } = await S.supa.from('legislator_stances').upsert({ bill_id: billId, legislator_id: legId, stance: row.stance, note: row.note, contact_id: row.contact_id, updated_by: S.me?.id, updated_at: row.updated_at }); if (error) throw error;
  },
  // The newest logged conversation for every legislator, in one request (the Legislators table's "Last contact").
  async legLatestNotes() {
    if (S.legLast) return S.legLast;
    if (DEMO) return (S.legLast = {});
    const { data, error } = await allRows(o => S.supa.from('legislator_notes').select('id,legislator_id,advocate_id,body,created_at', o).order('created_at', { ascending: false }).order('id')); if (error) throw error;
    const out = {}; for (const r of data || []) if (!out[r.legislator_id]) out[r.legislator_id] = r;
    return (S.legLast = out);
  },
  async legNotes(legId) {
    if (S.legNotes[legId]) return S.legNotes[legId];
    if (DEMO) return (S.legNotes[legId] = []);
    const { data, error } = await S.supa.from('legislator_notes').select('*').eq('legislator_id', legId).order('created_at', { ascending: false }).limit(50); if (error) throw error;
    return (S.legNotes[legId] = data || []);
  },
  async addLegNote(legId, billId, body) {
    const row = { legislator_id: legId, bill_id: billId || null, advocate_id: S.me?.id, body, created_at: new Date().toISOString(), id: 'tmp' + Date.now() };
    if (!DEMO) { const { data, error } = await S.supa.from('legislator_notes').insert({ legislator_id: legId, bill_id: billId || null, advocate_id: S.me?.id, body }).select('*').single(); if (error) throw error; Object.assign(row, data); }
    (S.legNotes[legId] ??= []).unshift(row); return row;
  },
  async delLegNote(id, legId) { if (!DEMO) { const { error } = await S.supa.from('legislator_notes').delete().eq('id', id); if (error) throw error; } S.legNotes[legId] = (S.legNotes[legId] || []).filter(n => n.id !== id); },
  async saveCounterparts(pairs) {
    S.counterparts = pairs;
    if (DEMO) return;
    const { error: e1 } = await S.supa.from('committee_counterparts').delete().neq('house_code', ''); if (e1) throw e1;
    if (pairs.length) { const { error } = await S.supa.from('committee_counterparts').insert(pairs); if (error) throw error; }
  },
  // ---- curated lists ----
  async createList({ title, description, icon }) {
    const base = title.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'list';
    let slug = base, i = 2; while (S.lists.some(l => l.slug === slug)) slug = `${base}-${i++}`;
    const row = { slug, title: title.trim(), description: (description || '').trim() || null, icon: (icon || '').trim() || null, owner_id: S.me?.id || null, is_published: false, sort_order: 100 + S.lists.length };
    if (DEMO) { const l = { id: 'demo-' + Date.now(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...row }; S.lists.push(l); return l; }
    const { data, error } = await S.supa.from('public_lists').insert(row).select('*').single(); if (error) throw error; S.lists.push(data); return data;
  },
  async updateList(id, patch) {
    const l = S.lists.find(x => x.id === id); if (!l) return; Object.assign(l, patch, { updated_at: new Date().toISOString() });
    if (DEMO) return;
    const { error } = await S.supa.from('public_lists').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id); if (error) throw error;
  },
  async archiveList(id) { await this.updateList(id, { archived_at: new Date().toISOString(), is_published: false }); S.lists = S.lists.filter(l => l.id !== id); },
  async addListBills(listId, billIds) {
    const have = new Set(S.listBills.filter(x => x.list_id === listId).map(x => x.bill_id));
    const ids = billIds.filter(id => !have.has(id) && S.bills.some(b => b.id === id && b.tracked !== false && b.is_public));
    if (!ids.length) return 0;
    const base = S.listBills.filter(x => x.list_id === listId).length;
    const rows = ids.map((bill_id, i) => ({ list_id: listId, bill_id, note: null, sort_order: 100 + base + i, added_at: new Date().toISOString() }));
    if (!DEMO) { const { error } = await S.supa.from('public_list_bills').insert(rows.map(({ added_at, ...r }) => r)); if (error) throw error; }
    S.listBills.push(...rows); return rows.length;
  },
  async removeListBill(listId, billId) {
    if (!DEMO) { const { error } = await S.supa.from('public_list_bills').delete().eq('list_id', listId).eq('bill_id', billId); if (error) throw error; }
    S.listBills = S.listBills.filter(x => !(x.list_id === listId && x.bill_id === billId));
  },
  async setListBill(listId, billId, patch) {
    const x = S.listBills.find(r => r.list_id === listId && r.bill_id === billId); if (!x) return; Object.assign(x, patch);
    if (!DEMO) { const { error } = await S.supa.from('public_list_bills').update(patch).eq('list_id', listId).eq('bill_id', billId); if (error) throw error; }
  },
  async setHearingStream(hearingId, url) {
    const h = S.hearings.find(x => x.id === hearingId); if (!h) return;
    if (!DEMO) { const { data, error } = await S.supa.rpc('set_hearing_stream', { p_hearing: hearingId, p_url: url || '' }); if (error) throw error; h.stream_url = data || null; }
    else h.stream_url = url || null;
  },
  async saveSessionCalendar(row) {
    S.sessionCal = [...(S.sessionCal || []).filter(c => c.session_year !== row.session_year), row];
    if (DEMO) return;
    const { error } = await S.supa.from('session_calendar').upsert({ ...row, updated_at: new Date().toISOString() }); if (error) throw error;
  },
  async saveSyncSettings(cfg) {
    S.syncCfg = cfg;
    if (DEMO) return;
    const { error } = await S.supa.from('app_settings').upsert({ key: 'sync', value: cfg, updated_at: new Date().toISOString() }); if (error) throw error;
  },
  // Email settings are one stored object, and its "enabled" keeps email to the public paused until Nate says so. A save
  // merges only the fields it is given into what is stored now, read fresh, so a form never writes back a stale or
  // guessed "enabled" (Z1-5); when the settings cannot be read, nothing is saved.
  async saveEmailSettings(patch) {
    if (S.emailCfgErr) throw new Error(EMAIL_UNREAD);
    if (DEMO) { S.emailCfg = { ...(S.emailCfg || {}), ...patch }; return; }
    const { data, error: rerr } = await S.supa.from('app_settings').select('value').eq('key', 'email').maybeSingle();
    if (rerr) throw new Error(EMAIL_UNREAD);
    const cfg = { ...(data?.value || {}), ...patch };
    const { error } = await S.supa.from('app_settings').upsert({ key: 'email', value: cfg, updated_at: new Date().toISOString() });
    if (error) throw error;
    S.emailCfg = cfg;
  },
  async saveCalendarSettings(cfg) {
    S.calCfg = cfg;
    if (DEMO) return;
    const { error } = await S.supa.from('app_settings').upsert({ key: 'calendar', value: cfg, updated_at: new Date().toISOString() });
    if (error) throw error;
  },
  async slackTest() {
    if (DEMO) return;
    const { error } = await S.supa.rpc('slack_test');
    if (error) throw error;
    const tok = S.session?.access_token;
    if (tok) await fetch(`${SUPABASE_URL}/functions/v1/notify-send`, { method: 'POST',
      headers: { Authorization: `Bearer ${tok}`, apikey: SUPABASE_KEY } }).catch(() => {});
  },
  async track(bill) {
    if (!DEMO) {
      const { error } = await S.supa.from('bills')
        .update({ tracked: true }).eq('id', bill.id);
      if (error) throw error;
    }
    bill.tracked = true; S.bills.push(bill);
    S.bills.sort((a,b) => a.bill_number.localeCompare(b.bill_number));
  },
};

// ---------------- look-only (F7-1, R-199) ----------------
// Nate's decision 12 (R-010) keeps this old app alive as a way back until his walk-through. Since R-199 it reads
// everything and changes nothing: Staff v2 at the main address is the one place a change is made, so two sets of rules
// can no longer write the same rows (backend CLAUDE.md rule 1; the F7 assessment found 9 of its 85 data functions had
// drifted from Staff v2's). Two layers:
// 1. every DB method that writes is replaced by a refusal that offers the same screen in the staff app. The original
//    never runs, so no screen state is changed first and nothing optimistic needs rolling back;
// 2. the Supabase client itself refuses insert, update, upsert and delete, and every database function that is not on
//    the read list, so a direct call missed in (1) still changes nothing.
// claim_advocate stays allowed: on a first sign-in it links the login to the person's team row, as Staff v2 does too.
// The refusal's message is LOOK_ONLY; toast() skips it because lookOnlyNote() has already said so with its link.
const LOOK_ONLY = 'This old app is look-only. Make the change in the staff app.';
const STAFF_URL = new URL('./', location.href).href;   // the folder: index.html is Staff v2 (R-010)
const STAFF_ROUTE = { portfolio: '#/', table: '#/bills', dead: '#/bills', add: '#/bills/new', triage: '#/bills/new', inbox: '#/inbox', memo: '#/bills/memo',
  lists: '#/outreach/lists', legislators: '#/legislators', emails: '#/outreach/emails', people: '#/outreach', settings: '#/me', setup: '#/setup', help: '#/help' };
// The same place in the staff app: the open bill, legislator or person, else this page's counterpart. The practice copy
// keeps its practice flags, so a practice visit stays a practice visit.
function staffHref(billId) {
  const b = S.bills.find(x => x.id === (billId || S.drawerBill));
  const h = b ? `#/bill/${String(b.bill_number).replace(/\s+/g, '')}` : S.legOpen ? `#/legislator/${S.legOpen}` : S.personOpen ? `#/person/${S.personOpen}` : STAFF_ROUTE[S.view] || '#/';
  const keep = [...new URLSearchParams(location.search)].filter(([k]) => ['demo', 'as', 'season'].includes(k));
  return STAFF_URL + (keep.length ? '?' + new URLSearchParams(keep) : '') + h;
}
function lookOnlyNote() {
  window.__lookOnly = (window.__lookOnly || 0) + 1;   // counted for the tests
  $('#toast .lo')?.remove();
  const d = document.createElement('div'); d.className = 'toastmsg lo'; d.setAttribute('role', 'status');
  d.innerHTML = `<span>${esc(LOOK_ONLY)}</span><a href="${esc(staffHref())}">Open it there</a>`;
  $('#toast').append(d); setTimeout(() => d.remove(), 8000);
}
const DB_READS = new Set(['init', 'login', 'sendRecovery', 'setPassword', 'logout', 'loadAll', 'timeline', 'companionInfo', 'searchUntracked', 'secretStatus',
  'readiness', 'triageQueue', 'triageCounts', 'loadInbox', 'loadPeople', 'ensurePerson', 'refreshPerson', 'personNotes', 'personTimeline', 'alertAudience',
  'canAlert', 'legLatestNotes', 'legNotes', 'applySessionDeadlines']);
for (const [k, f] of Object.entries(DB)) if (typeof f === 'function' && !DB_READS.has(k))
  DB[k] = k === 'markChatSeen' ? async () => {} : async () => { lookOnlyNote(); throw new Error(LOOK_ONLY); };   // "seen" marks itself on open: quietly skipped
const RPC_READS = new Set(['claim_advocate', 'my_inbox', 'list_follow_counts', 'triage_queue', 'triage_counts', 'secret_status', 'readiness', 'person_timeline',
  'districts_at', 'can_alert', 'alert_audience', 'address_suggest']);
function lookOnlyClient(c) {
  const no = () => { const r = Promise.resolve({ data: null, error: { message: LOOK_ONLY }, count: null, status: 403 });
    const q = new Proxy({}, { get: (_, k) => k === 'then' || k === 'catch' || k === 'finally' ? r[k].bind(r) : () => q }); return q; };
  const from = c.from.bind(c), rpc = c.rpc.bind(c);
  c.from = t => { const q = from(t); for (const m of ['insert', 'update', 'upsert', 'delete']) q[m] = no; return q; };
  c.rpc = (fn, ...a) => RPC_READS.has(fn) ? rpc(fn, ...a) : no();
  if (c.functions) c.functions.invoke = async () => ({ data: null, error: { message: LOOK_ONLY } });
  return c;
}
// After each draw: controls that would change something are switched off or handed to the staff app, so the screen
// says it is look-only before anyone tries (DESIGN.md B-7, B-3). Searching, filtering, sorting and opening things work.
const LO_KEEP = '#scopesel, .topq, .qbox, #addq, #t-matched, #memo-coal, #memo-who, #leg-q, #leg-ch, #leg-cm, #pp-q, #pp-island, #pp-sort, #pp-sd, #pp-hd, #pp-camp, #pp-list, #pp-tag, #pp-int, #pp-acct, #pp-active, #help-q, .fpanel input, .fpanel select, input[type=search]';
const LO_WRITE = '[data-act], [data-attend], [data-follow], [data-mute], [data-setstream], [data-ttrack], [data-tskip], [data-inboxtoggle], [data-iduptoggle], [data-inboxreply], [data-listt], #inbox-readall, #st-save-me, #st-test, #ln-create, #pp-add, #pp-import, #tedit';
const LO_WORDS = /^\s*[＋+✓✎]?\s*(save|mark filed|unmark filed|submit|approve|send|track|skip|add|create|import|merge|publish|unpublish|archive|delete|remove|follow|unfollow|mute|unmute|done|request changes|send back|connect|disconnect|tag|assign|claim|undo|i’m attending|paste a link|post|retire|restore|reply|new list|new alert|take it)\b/i;
const LO_SPOTS = '.drawer, .ldrawer, .pdrawer, .settings, .setupwrap, .modal, .sheet';
function lookOnlyPass() {
  const root = $('#app'); if (!root) return;
  root.querySelectorAll('input, select, textarea').forEach(el => { if (!el.matches(LO_KEEP)) { el.disabled = true; el.title = LOOK_ONLY; } });
  root.querySelectorAll('button').forEach(el => {
    if (el.closest('.lo-keep') || el.matches('[data-view], [data-dtab], [data-helpgo], #fopen, #logout, #logout2, #logout3, #railpin, .close')) return;
    if (!el.matches(LO_WRITE) && !LO_WORDS.test(el.textContent || '')) return;
    if (el.closest(LO_SPOTS)) { el.hidden = true; return; }   // a form or a bill's page: one line at its top says where to change it
    const box = el.closest('[data-bill], [data-inbox], [data-idup], .prow, .irow, .tcard, tr, li');
    if (box?.querySelector('.lo-go')) { el.hidden = true; return; }   // one link per row is enough (Track and Skip, Approve and Reply)
    const a = document.createElement('a'); a.className = (el.className || 'btn sm') + ' lo-go';
    const row = el.closest('[data-bill]'); a.href = staffHref(el.dataset.openbill || row?.dataset.bill);
    a.textContent = 'Change in the staff app'; a.onclick = e => e.stopPropagation();
    el.replaceWith(a);
  });
  root.querySelectorAll('.drawer, .ldrawer, .pdrawer, .settings').forEach(d => { if (d.querySelector('.lo-line')) return;
    const what = d.matches('.ldrawer') ? 'this legislator' : d.matches('.pdrawer') ? 'this person' : d.matches('.settings') ? (S.view === 'setup' ? 'Session setup' : 'your settings') : 'this bill';
    const p = document.createElement('p'); p.className = 'lo-line';
    p.innerHTML = `Look-only. To change ${what}, <a href="${esc(staffHref())}">open ${what} in the staff app</a>.`;
    (d.querySelector('.dhead, header, h1') || d.firstElementChild)?.after(p); });
  const bn = document.getElementById('lo-banner-go'); if (bn) bn.href = staffHref();
}
// Parts of a screen are also redrawn on their own (a drawer's tab, a list's "show more"), so the pass follows any change.
let loQueued = false;
new MutationObserver(() => { if (loQueued) return; loQueued = true; requestAnimationFrame(() => { loQueued = false; lookOnlyPass(); }); })
  .observe(document.getElementById('app') || document.body, { childList: true, subtree: true });

// ---------------- demo data: the mock training session ----------------
// ===SANDBOX=== the real session as it stood at DEMO_ASOF, from demo/snapshot.json.
// Bills, positions, owners, coalitions, committees, schedules and deadlines are
// real; stage, version, hearings and deadline deaths were recomputed for that
// day. Team activity (drafts, to-dos, follows) is seeded below so every button
// has something to press. Rebuild: node tools/build_snapshot.js in Bill-Tracker.
function snapshotScenario(snap) {
  const nowMs = Date.now();
  const bills = snap.bills.map(b => ({ ...b, internal_notes: null }));
  const tl = snap.activity.map(a => ({ bill_id: a.bill_id, type: a.type || 'status_auto', title: a.title, details: a.details, occurred_at: a.occurred_at, source: 'auto' }))
    .sort((x, y) => y.occurred_at.localeCompare(x.occurred_at));
  const since = tl.filter(a => new Date(a.occurred_at) > nowMs - 3 * 864e5).map(a => ({ bill_id: a.bill_id, title: a.title, occurred_at: a.occurred_at }));
  const assignments = {}; for (const r of snap.assignments) (assignments[r.bill_id] ??= []).push(r.advocate_id);
  const billCampaigns = {}; for (const r of snap.billCampaigns) (billCampaigns[r.bill_id] ??= []).push(r.campaign_id);
  const compStage = {}; for (const b of bills) compStage[b.bill_number] = b.stage;
  return { bills, hearings: snap.hearings, tl, since, pulse: {}, assignments, billCampaigns, compStage };
}
let DEMO_TL = [];
async function demoInit() {
  const snap = await (await fetch('demo/snapshot.json?v=20261123a', { cache: 'force-cache' })).json();   // bump v when the snapshot is rebuilt, or browsers keep the old copy
  S.snapshot = snap;
  S.advocates = snap.advocates.map(a => ({ ...a, color: a.color || '#0E7C86' }));
  S.me = S.advocates.find(a => a.is_admin) || S.advocates[0];
  const byIni = Object.fromEntries(S.advocates.map(a => [a.initials, a.id]));
  S.campaigns = snap.campaigns; loadFilters();
  S.slots = snap.slots;
  applySessionDeadlines(snap.deadlines);
  S.sessionCal = snap.calendar || [];
  S.alerts = [];
  S.people = (snap.people || []).map(x => ({ ...x })); S.peopleLoaded = true; S.segments = (snap.segments || []).map(x => ({ ...x })); S.followups = (snap.followups || []).map(x => ({ ...x, person: (snap.people || []).find(p => p.id === x.person_id) })); S.peopleNotes = {}; S.personTL = Object.fromEntries((snap.people || []).map(x => [x.id, x.timeline || []]));
  S.legislators = snap.legislators || []; S.committeeMembers = snap.committeeMembers || []; S.counterparts = snap.counterparts || []; S.stances = []; S.legNotes = {};
  S.lists = (snap.lists || []).map(l => ({ ...l })); S.listBills = (snap.listBills || []).map(x => ({ ...x })); loadFilters(); S.listFollowers = Object.fromEntries((snap.lists || []).map(l => [l.id, l.followers || 0]));
  S.slackCfg = { main_channel: '#hearing-alerts-2027', positions: ['strongly_support','support','support_amend','strongly_oppose','oppose','neutral'], workflow_dm: true, health_dm: true,
    reminder_defaults: { morning: '08:35', morning_on: true, hours_before: 1, before_on: true, after: '16:00', after_on: true },
    daily: { enabled: true, time: '07:00', days_ahead: 7, channel: null, post_when_empty: false },
    templates: { hearing_alert: '📅 *{{bill}}* · {{position}}{{priority}}{{owner}}\n{{title}}\n{{committee}} hearing · {{hearing}} · {{room}}\nWritten testimony due *{{deadline}}*\n<{{tracker}}|Open in tracker> · <{{pdf}}|Notice PDF>',
      draft_thread: '📝 Draft ready{{owner_for}}: <{{draft}}|Google Doc> · <{{tracker}}|tracker>' } };
  const sc = snapshotScenario(snap);
  S.bills = sc.bills; S.hearings = sc.hearings; S.pulse = sc.pulse;
  S.committees = Object.fromEntries(snap.committees.map(c => [c.code, c]));
  // A testimony draft on the soonest upcoming hearing, so the drawer section
  // and the Desk link have something to show in the sandbox.
  // Seeded on the first bill (same one the To do seed uses) so the drawer
  // always has a Testimony section to show; the committee is that bill's
  // soonest hearing if it has one, so the Desk link appears too when that
  // hearing is inside the 48-hour window.
  S.drafts = {};
  // F7-2 (R-199): the same practice testimony as Staff v2's practice copy (staff/data.js demoLoad), so the two can be
  // compared side by side on Nate's walk-through: drafts only for an actionable position, the one in review on a bill
  // with a position and a hearing ahead, each draft the bill owner's, returned drafts with their notes, and the drafts
  // HIPHI really filed earlier in 2026 from the snapshot. Kept in step by hand; the old app retires after the walk-through.
  const ACTIONABLE = ['strongly_support', 'strongly_oppose', 'support', 'support_amend', 'oppose', 'neutral'];
  const heardSoon = b => sc.hearings.some(h => h.bill_id === b.id && new Date(h.scheduled_at) > Date.now());
  const positioned = S.bills.filter(b => b.stage !== 'dead' && ACTIONABLE.includes(b.position));
  const anchor = positioned.find(b => b.priority === 1 && (sc.assignments[b.id] || []).includes(S.me.id) && heardSoon(b))
    || positioned.find(heardSoon) || positioned[0] || S.bills[0];
  if (anchor) {
    const b0 = anchor;
    const h0 = sc.hearings.filter(h => h.bill_id === b0.id && new Date(h.scheduled_at) > Date.now())
      .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))[0];
    // In review, from Kevin: the admin (you, in demo) gets Approve / Request changes.
    S.drafts[b0.id] = [{ id: 'dd1', bill_id: b0.id, committee: h0 ? h0.committee : (b0.committee || 'FIN'), hearing_id: h0?.id || null,
      status: 'review', submitted_by: byIni.KV, submitted_at: new Date(Date.now() - 3 * 36e5).toISOString(),
      doc_url: 'https://docs.google.com/document/d/demo/edit', created_at: new Date().toISOString(),
      version: b0.current_version || null }];
  }
  const NOTES = ['Cite the 2024 BRFSS numbers in paragraph two.', 'Lead with the fiscal note; the chair asked for it.',
    'Name the two amendments we want in the first paragraph.', 'Shorten it to one page and list the coalition sign-ons.'];
  let n = 2, approvedSeeded = false, noteN = 0;
  for (const h of sc.hearings.filter(h => new Date(h.scheduled_at) > new Date()
      && new Date(h.scheduled_at) - Date.now() < 7 * 864e5)) {
    const hb = S.bills.find(b => b.id === h.bill_id);
    if (!hb || !ACTIONABLE.includes(hb.position)) continue;
    if ((S.drafts[h.bill_id] || []).some(d => d.committee === h.committee)) continue;
    const owner = (sc.assignments[h.bill_id] || [])[0] || null;
    let st = ['filed', 'second_review', 'draft', 'approved'][(n - 2) % 4];
    if (!approvedSeeded && (sc.assignments[h.bill_id] || []).includes(S.me.id)) { st = 'approved'; approvedSeeded = true; }
    const ago = h => new Date(Date.now() - h * 36e5).toISOString();
    (S.drafts[h.bill_id] ??= []).push({ id: 'dd' + n++, bill_id: h.bill_id, committee: h.committee, hearing_id: h.id,
      status: st, doc_url: 'https://docs.google.com/document/d/demo' + n + '/edit',
      created_at: ago(30), submitted_by: st === 'draft' ? null : owner, submitted_at: st === 'draft' ? null : ago(20),
      approved_by: ['approved', 'filed', 'second_review'].includes(st) ? byIni.NT : null, approved_at: ago(10),
      second_approved_by: st === 'filed' ? byIni.JS : null, second_approved_at: ago(6),
      filed_by: st === 'filed' ? owner : null, filed_at: st === 'filed' ? ago(2) : null,
      version: S.bills.find(b => b.id === h.bill_id)?.current_version || null,
      review_note: st === 'draft' ? NOTES[noteN++ % NOTES.length] : null });
  }
  for (const d of snap.drafts || []) if (!(S.drafts[d.bill_id] || []).some(x => x.committee === d.committee)) (S.drafts[d.bill_id] ??= []).push({ ...d });
  S.assignments = sc.assignments; S.billCampaigns = sc.billCampaigns;
  // Versions and outcomes are in the snapshot; one follow and one attendance
  // are seeded so those panels have something to show.
  S.follows = new Set(); S.mutes = new Set(); S.followersBy = {}; S.attend = {}; S.outcomes = Object.fromEntries(snap.outcomes.map(o => [o.hearing_id, o]));
  S.demoTriaged = new Set();
  // Sandbox inbox: messages from others, the seeded workflow, and official actions on my bills.
  S.buildDemoInbox = () => { const mineIds = new Set(S.bills.filter(isMine).map(b => b.id)); const out = [];
    for (const [bid, list] of Object.entries(S.messages || {})) for (const m of list) if (m.advocate_id !== S.me.id) out.push({ key: 'm:' + m.id, kind: 'message', direct: true, priority: S.bills.find(b => b.id === bid)?.priority, bill_id: bid, bill_number: S.bills.find(b => b.id === bid)?.bill_number, title: (advocate(m.advocate_id)?.full_name || 'Someone') + ' wrote', body: m.body, at: m.created_at, tab: 'chat', unread: true });
    for (const d of Object.values(S.drafts).flat()) { const b = S.bills.find(x => x.id === d.bill_id); if (!b) continue;
      if (d.status === 'review' && S.me?.is_admin) out.push({ key: 'n:' + d.id, kind: 'testimony', direct: true, priority: b.priority, bill_id: b.id, bill_number: b.bill_number, title: `${advocate(d.submitted_by)?.full_name || 'Someone'} submitted testimony for your approval`, body: `${d.committee} hearing`, at: d.submitted_at || d.created_at, tab: 'details', unread: true });
      if (d.status === 'draft' && d.review_note && mineIds.has(b.id)) out.push({ key: 'n:r' + d.id, kind: 'testimony', direct: true, priority: b.priority, bill_id: b.id, bill_number: b.bill_number, title: 'Changes requested on your testimony', body: d.review_note, at: d.approved_at || d.created_at, tab: 'details', unread: true }); }
    for (const a of DEMO_TL) { const ab = S.bills.find(b => b.id === a.bill_id); if (!ab || (ab.position === 'monitor' && !S.follows.has(ab.id))) continue;
      if (mineIds.has(a.bill_id) && Date.now() - new Date(a.occurred_at) < 30 * 864e5 && a.source === 'auto') out.push({ key: 'a:' + a.bill_id + a.occurred_at + a.title.slice(0, 12), direct: false, priority: ab.priority, kind: /hearing|decision making|briefing/i.test(a.title) ? 'hearing' : 'status', bill_id: a.bill_id, bill_number: S.bills.find(b => b.id === a.bill_id)?.bill_number, title: a.title, body: a.details, at: a.occurred_at, tab: 'timeline', unread: Date.now() - new Date(a.occurred_at) < 7 * 864e5 }); }
    return out.sort((x, y) => String(y.at).localeCompare(String(x.at))).slice(0, 200); };
  S.messages = {}; S.chatSeen = {};
  if (anchor) { const kv = byIni.KV || S.advocates[1]?.id, ago = h => new Date(Date.now() - h * 36e5).toISOString();
    S.messages[anchor.id] = [
      { id: 'dm1', bill_id: anchor.id, advocate_id: kv, body: 'Chair’s office says they want the amended language before the hearing — can we get the CTFH letter attached to the draft?', created_at: ago(26) },
      { id: 'dm2', bill_id: anchor.id, advocate_id: S.me.id, body: 'Yes. @Kevin add it to the Doc and I’ll approve tonight.', created_at: ago(25) },
      { id: 'dm3', bill_id: anchor.id, advocate_id: kv, body: 'Done. Also SB2201 has the same section, worth a look.', created_at: ago(2) } ]; }
  const nowMs = Date.now();
  const upcoming = S.hearings.filter(h => new Date(h.scheduled_at) > nowMs && h.status !== 'cancelled').sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at));
  if (upcoming[0] && S.advocates[1]) S.attend[upcoming[0].id] = [S.advocates[1].id];
  // ...and a short thread on this week's first hearing, so the unread chip shows on the home page.
  const vis = upcoming.find(h => { const b = S.bills.find(x => x.id === h.bill_id); return b && b.position && b.position !== 'monitor'; });
  if (vis && !S.messages[vis.bill_id]) { const kv = byIni.KV || S.advocates[1]?.id;
    S.messages[vis.bill_id] = [{ id: 'dm4', bill_id: vis.bill_id, advocate_id: kv, body: 'Heads up: the chair asked for testimony to lead with the fiscal note. Who is attending?', created_at: new Date(nowMs - 5 * 36e5).toISOString() }]; }
  const unowned = S.bills.find(b => b.tracked && b.position && b.position !== 'monitor' && !(S.assignments[b.id] || []).length);
  if (unowned && S.me) { S.followersBy[unowned.id] = [S.me.id]; S.follows.add(unowned.id); }
  // Seed the To do section so the sandbox shows all three states: overdue,
  // upcoming, and finished.
  const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  S.todos = {};
  // Strongly supported bills get an email-blast task per scheduled hearing (the database adds it live, migration 027b).
  for (const h of S.hearings) { const b = S.bills.find(x => x.id === h.bill_id); if (!b || b.position !== 'strongly_support' || h.status !== 'scheduled' || new Date(h.scheduled_at) <= Date.now()) continue;
    const dt = new Date(h.scheduled_at), title = `Send an email blast for the ${h.committee} hearing ${dt.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', timeZone: 'Pacific/Honolulu' })}`;
    (S.todos[b.id] ??= []).push({ id: 'eb' + h.id, bill_id: b.id, title, done: false, due_date: new Date(h.testimony_deadline || dt - 864e5).toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' }), assignee_id: (S.assignments[b.id] || [])[0] || null, sort_order: -1, created_at: new Date().toISOString() }); }
  if (anchor) S.todos[anchor.id] = (S.todos[anchor.id] || []).concat([
    { id: 'td1', bill_id: anchor.id, title: 'Draft testimony for the next hearing',
      done: false, due_date: day(-2), assignee_id: S.advocates[0].id, sort_order: 0,
      created_at: new Date().toISOString() },
    { id: 'td2', bill_id: anchor.id, title: 'Confirm coalition sign-ons',
      done: false, due_date: day(4), assignee_id: S.advocates[1].id, sort_order: 1,
      created_at: new Date().toISOString() },
    { id: 'td3', bill_id: anchor.id, title: 'Send one-pager to committee staff',
      done: true, due_date: null, assignee_id: S.advocates[2].id, sort_order: 2,
      created_at: new Date().toISOString() },
  ]);
  S.compStage = sc.compStage; DEMO_TL = sc.tl;
  S.feed = sc.tl.filter(t => t.source === 'team');
  S.sinceVisit = Date.now() - 3*864e5;
  S.sinceEvents = sc.since;
  // Sandbox: the scripted "since" events double as the last-72-hours feed.
  S.recentEvents = [...sc.since.map(e => ({ ...e, source: 'auto', type: 'status_auto' })), ...DEMO_TL]
    .filter(e => e.occurred_at).sort((a, b) => String(b.occurred_at).localeCompare(String(a.occurred_at)));
  S.session = { user: { email: 'nate@hiphi.org' } };
  S.inbox = S.buildDemoInbox();
}

// ---------------- filtering ----------------
// Facets: within a group any selected value matches (P1 or P2); across groups
// every group must match (P1 AND Healthy eating). Flags are yes/no checks.
// Every option shows how many bills it would leave, counted against the other
// groups' selections, so nobody clicks into an empty list. One record of facts
// per bill per render keeps that cheap.
const POS_GROUP = { strongly_support: 'support', support: 'support', support_amend: 'support', strongly_oppose: 'oppose', oppose: 'oppose', neutral: 'neutral' };
let FACTS = new Map();
function factsOf(b) {
  let f = FACTS.get(b.id); if (f) return f;
  const now = Date.now(), dead = diedish(b), st = dead ? null : stopOf(b);
  f = { pri: b.priority || 0, pos: POS_GROUP[b.position] || 'monitor', posx: b.position || 'monitor', camps: S.billCampaigns[b.id] || [], triple: isTriple(b),
    lsts: (S.listBills || []).filter(x => x.bill_id === b.id).map(x => x.list_id),
    stand: dead ? 'dead' : st.column || (['governor', 'enacted'].includes(effStage(b)) ? 'done' : 'c'),
    risk: !!st && !SESSION_OVER && b.position !== 'monitor' && st.column === 'a' && !!st.deadline && !st.deadline.missed && st.deadline.days <= RISK_DAYS,
    hear: S.hearings.some(h => h.bill_id === b.id && h.status !== 'cancelled' && new Date(h.scheduled_at) > now && new Date(h.scheduled_at) - now < 7 * 864e5) };
  FACTS.set(b.id, f); return f;
}
const facets = () => [
  { key: 'pris', label: 'Priority', opts: [[1, 'P1'], [2, 'P2'], [3, 'P3']], has: (f, v) => f.pri === v },
  // every position the team can take, strongest first (Nate, 9/18: Strongly support and Strongly oppose were missing)
  { key: 'poss', label: 'Our position', opts: [['strongly_support', 'Strongly support'], ['support', 'Support'], ['support_amend', 'Support with amendments'], ['strongly_oppose', 'Strongly oppose'], ['oppose', 'Oppose'], ['neutral', 'Comments'], ['monitor', 'Monitor']], has: (f, v) => f.posx === v },
  { key: 'stands', label: 'Where it stands', opts: [['a', 'Needs a hearing'], ['b', 'Hearing scheduled'], ['c', 'Through committee'], ['done', 'Governor or law'], ['dead', 'Did not advance']], has: (f, v) => f.stand === v },
  { key: 'camps', label: 'Coalition', opts: S.campaigns.map(c => [c.id, c.name]), has: (f, v) => f.camps.includes(v) },
  { key: 'lsts', label: 'List', opts: (S.lists || []).map(l => [l.id, l.title]), has: (f, v) => f.lsts.includes(v) },
];
const FLAGS = [['riskF', 'At risk', 'no hearing yet and the deadline is a week away or less', f => f.risk], ['hearF', 'Hearing this week', 'a hearing in the next 7 days', f => f.hear], ['tripleF', 'Triple-referred', 'three committees in one chamber', f => f.triple],
  // Named for what stays, not what goes. Off by default: dead bills already sort to the bottom, so nothing vanishes unasked.
  ['aliveF', 'Still alive', 'leave out bills that died, were vetoed or missed a deadline', f => f.stand !== 'dead']];
function passes(b, skip) {
  const f = factsOf(b);
  for (const g of facets()) if (g.key !== skip && S[g.key].size && ![...S[g.key]].some(v => g.has(f, v))) return false;
  for (const [k, , , test] of FLAGS) if (k !== skip && S[k] && !(k === 'aliveF' && S.view === 'dead') && !test(f)) return false;
  return !S.stageF || effStage(b) === S.stageF;
}
// My bills: the ones I own or follow, less the ones I muted (a hearing unmutes them on the server).
const isOwner = b => !!S.me && (S.assignments[b.id] || []).includes(S.me.id);
const isMuted = b => !!S.mutes?.has(b.id);
const isMine = b => !!S.me && (isOwner(b) || !!S.follows?.has(b.id)) && !isMuted(b);
// The first hearing still ahead, which is what keeps a bill from being muted.
const hearingAhead = b => S.hearings.filter(h => h.bill_id === b.id && h.status === 'scheduled' && new Date(h.scheduled_at) > Date.now()).sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at))[0];
// The lens (whose bills) and the search box; the facets narrow this.
function lensBills(owner = S.owner) {
  let list = S.bills;
  if (owner === 'me' && S.me) list = list.filter(isMine);
  else if (owner && owner !== 'all' && owner !== 'me') list = list.filter(b => (S.assignments[b.id]||[]).includes(owner));
  if (S.q) { const q = S.q.toLowerCase(), qn = q.replace(/\s/g,'');
    list = list.filter(b => b.bill_number.toLowerCase().includes(qn) || (b.title||'').toLowerCase().includes(q)); }
  return list;
}
// One meaning for "My bills", "Everyone" and a teammate's count on every page: bills with a position. Monitor bills
// join only on All bills, when the "monitor" chip (or the Monitor position filter) asks for them. A search covers everything.
const monitorShown = () => !!S.q || (S.view === 'table' && (S.showMonitor || S.poss.has('monitor')));
const barBase = (owner = S.owner) => { const l = lensBills(owner); return monitorShown() ? l : l.filter(b => b.position !== 'monitor'); };
const monitorCount = () => lensBills().filter(b => b.position === 'monitor').length;
const facetCount = (base, key, test) => base.filter(b => passes(b, key) && test(factsOf(b))).length;
const FILTER_KEY = DEMO ? 'hiphi_filters_demo' : 'hiphi_filters';
function saveFilters() { try { localStorage.setItem(FILTER_KEY, JSON.stringify({ v: 2, pris: [...S.pris], poss: [...S.poss], stands: [...S.stands], camps: [...S.camps], lsts: [...S.lsts], riskF: S.riskF, hearF: S.hearF, tripleF: S.tripleF, aliveF: S.aliveF })); } catch {} }
function loadFilters() { try { S.showMonitor = !!localStorage.getItem('hiphi_showmon'); } catch {} try { const f = JSON.parse(localStorage.getItem(FILTER_KEY) || 'null'); if (!f) return;
  // before v2 the position filter had four grouped choices; "Support" meant every kind of support
  const GROUPED = { support: ['strongly_support', 'support', 'support_amend'], oppose: ['strongly_oppose', 'oppose'] };
  S.pris = new Set(f.pris || []); S.poss = new Set((f.poss || []).flatMap(v => f.v >= 2 ? [v] : GROUPED[v] || [v])); S.stands = new Set(f.stands || []); S.camps = new Set((f.camps || []).filter(id => S.campaigns.some(c => c.id === id)));
  S.lsts = new Set((f.lsts || []).filter(id => !S.lists || S.lists.some(l => l.id === id)));
  S.riskF = !!f.riskF; S.hearF = !!f.hearF; S.tripleF = !!f.tripleF; S.aliveF = !!f.aliveF; } catch {} }
function toggleFilter(spec) { const i = spec.indexOf(':'), k = i < 0 ? spec : spec.slice(0, i), raw = i < 0 ? '' : spec.slice(i + 1);
  if (FLAGS.some(([x]) => x === k)) S[k] = !S[k]; else if (k === 'stageF') S.stageF = ''; else { const v = k === 'pris' ? Number(raw) : raw; S[k].has(v) ? S[k].delete(v) : S[k].add(v); }
  saveFilters(); }
function clearFilters() { S.pris = new Set(); S.camps = new Set(); S.lsts = new Set(); S.poss = new Set(); S.stands = new Set(); S.tripleF = false; S.riskF = false; S.hearF = false; S.aliveF = false; S.stageF = ''; saveFilters(); }
function visibleBills() {
  const list = barBase().filter(b => passes(b));
  const [key, dir] = S.sort;
  // Dead bills always sort to the bottom, whichever column and direction (Nate, 9/18).
  return [...list].sort((a,b) => {
    const da = diedish(a) ? 1 : 0, db = diedish(b) ? 1 : 0; if (da !== db) return da - db;
    const va = key==='owner' ? (owners(a)[0]?.full_name||'') : key==='pulse'
      ? (S.pulse[a.id]?.last_team_touch||'') : (a[key] ?? '');
    const vb = key==='owner' ? (owners(b)[0]?.full_name||'') : key==='pulse'
      ? (S.pulse[b.id]?.last_team_touch||'') : (b[key] ?? '');
    return (va > vb ? 1 : va < vb ? -1 : 0) * dir;
  });
}

// ---------------- shared chrome ----------------
// Portfolio is the home page (Nate, 9/14). The other views stay available
// under "More" (Table is desktop-only: it never worked at phone width).
const MORE_VIEWS = [['table','All bills'],['legislators','Legislators'],['people','People'],['lists','Lists'],['emails','Emails'],['memo','Weekly memo'],['settings','My settings'],['setup','Session setup'],['help','Help']];
const lensName = () => S.owner === 'me' ? 'My bills' : S.owner === 'all' ? 'Everyone' : (advocate(S.owner)?.full_name || 'My bills');
const filterCount = () => S.pris.size + S.camps.size + S.lsts.size + S.poss.size + S.stands.size + (S.tripleF ? 1 : 0) + (S.riskF ? 1 : 0) + (S.hearF ? 1 : 0) + (S.aliveF && S.view !== 'dead' ? 1 : 0) + (S.stageF ? 1 : 0);
const activeFilters = () => [...facets().flatMap(g => g.opts.filter(([v]) => S[g.key].has(v)).map(([v, l]) => [`${g.key}:${v}`, g.label, l])), ...FLAGS.filter(([k]) => S[k] && !(k === 'aliveF' && S.view === 'dead')).map(([k, l]) => [k, '', l]), ...(S.stageF ? [['stageF', 'Stage', STAGE_LABEL[S.stageF] || S.stageF]] : [])];
const filterLabel = () => activeFilters().map(([, , l]) => l).join(' · ');
function filterSummary() {
  const who = S.owner === 'me' ? 'My bills' : S.owner === 'all' ? 'All tracked' : (advocate(S.owner)?.full_name || '');
  return [who, S.q ? `“${S.q}”` : null, S.pris.size ? [...S.pris].sort().map(p => 'P' + p).join(', ') : null,
    S.stageF ? (STAGE_LABEL[S.stageF] || S.stageF) : null, S.tripleF ? '3X' : null].filter(Boolean).join(' · ');
}
// Left rail (sandbox trial, or ?rail=1): every view one click away with its
// count, session facts at the foot. Collapsed to icons until hovered or
// pinned; wide screens only. The top bar keeps search; phones keep the tab bar.
const SIDE_RAIL = DEMO || new URLSearchParams(location.search).has('rail');
const RAIL_ITEMS = [['portfolio', '⌂', 'Dashboard', 'Home'], ['inbox', '✉', 'Inbox', 'Inbox'], ['add', '＋', 'New bills', 'New'], ['table', '▤', 'All bills', 'All'], ['legislators', '⚖', 'Legislators', 'Members'], ['people', '☺\ufe0e', 'People', 'People'], ['lists', '☰', 'Lists', 'Lists'], ['emails', '✉', 'Emails', 'Emails'], ['memo', '✎', 'Weekly memo', 'Memo'], ['settings', '⚙', 'My settings', 'Me'], ['setup', '⚒\ufe0e', 'Session setup', 'Setup'], ['help', '?', 'Help', 'Help']];
// Simple (Nate, 9/18: "too many menus", and the menu must never need to scroll): seven fixed items. Pages that
// belong together become tabs at the top of the page instead of separate menu items.
const PAGE_GROUPS = [
  // Outreach is what the public sees and receives: the people, the lists they follow, the emails they get.
  // The weekly memo is the team's own report on its bills, so it lives with the bills (Nate, 9/18).
  { key: 'bills', label: 'Bills', icon: '▤', short: 'Bills', views: [['table', 'Tracked bills'], ['add', 'New bills'], ['dead', 'Did not advance'], ['memo', 'Weekly memo']] },
  { key: 'outreach', label: 'Outreach', icon: '☺︎', short: 'Reach', views: [['people', 'People'], ['lists', 'Lists'], ['emails', 'Emails']] },
  { key: 'settings', label: 'Settings', icon: '⚙', short: 'Settings', views: [['settings', 'My settings'], ['setup', 'Session setup']] },
];
const groupOf = v => PAGE_GROUPS.find(g => g.views.some(([x]) => x === v));
const groupViews = g => g.views.filter(([v]) => (v !== 'setup' || S.me?.is_admin) && !(v === 'table' && isMobile()));
// the tabs above a grouped page (only when the group has more than one page to show)
function pageTabs() {
  const g = groupOf(S.view); if (!g) return '';
  const vs = groupViews(g); if (vs.length < 2) return '';
  const n = v => v === 'emails' ? alertsToReview().length : 0;
  return `<nav class="pagetabs" aria-label="${esc(g.label)}">${vs.map(([v, l]) => `<button data-view="${v}" class="${S.view === v ? 'on' : ''}" ${S.view === v ? 'aria-current="page"' : ''}>${esc(l)}${n(v) ? ` <span class="navn">${n(v)}</span>` : ''}</button>`).join('')}</nav>`;
}
const SIMPLE_MENU = [['portfolio'], ['inbox'], ['bills'], ['legislators'], ['outreach']], SIMPLE_FOOT = [['settings'], ['help']];
function railSimpleBtn(key, count) {
  const g = PAGE_GROUPS.find(x => x.key === key);
  if (!g) { const it = RAIL_ITEMS.find(([v]) => v === key); return it ? railBtns([key], count) : ''; }
  const first = groupViews(g)[0]?.[0] || g.views[0][0], on = g.views.some(([v]) => v === S.view), n = g.views.reduce((t, [v]) => t + count(v), 0);
  return `<button data-view="${first}" class="${on ? 'on' : ''}" title="${esc(g.label)}"><span class="ri" aria-hidden="true">${g.icon}<small class="rs">${esc(g.short)}</small></span><span class="rl">${esc(g.label)}</span>${n ? `<span class="rn">${n > 99 ? '99+' : n}</span>` : ''}</button>`;
}
const railBtns = (views, count) => RAIL_ITEMS.filter(([v]) => views.includes(v) && (v !== 'setup' || S.me?.is_admin)).map(([v, ic, l, short]) => { const n = count(v); return `<button data-view="${v}" class="${S.view === v ? 'on' : ''}" title="${l}"><span class="ri" aria-hidden="true">${ic}<small class="rs">${short}</small></span><span class="rl">${l}</span>${n ? `<span class="rn">${n > 99 ? '99+' : n}</span>` : ''}</button>`; }).join('');
const railSimpleNav = count => `<nav>${SIMPLE_MENU.map(([k]) => railSimpleBtn(k, count)).join('')}</nav>`;
function railHTML(freshTxt, stale) {
  if (!SIDE_RAIL) return '';
  const pinned = (localStorage.getItem('railPinned') ?? '1') === '1';   // open until someone collapses it
  document.body.classList.add('has-rail'); document.body.classList.toggle('rail-pinned', pinned);
  const count = v => v === 'inbox' ? inboxCount() : v === 'triage' ? (S.triageCounts?.undecided || 0) : v === 'emails' ? alertsToReview().length : 0;
  const ld = legislativeDay();
  return `<aside class="rail ${S.railQuiet ? 'quiet' : ''}" aria-label="Sections">
    <div class="rbrand"><span class="mark">☀</span><span class="rl">HIPHI Bill Tracker</span></div>
    ${railSimpleNav(count)}
    <div class="rfoot">
      <div class="rl rfacts"><b>${SESSION_YEAR} session</b>${ld ? `<br>${esc(ld.text)}` : ''}<br>${S.bills.filter(b => b.position && b.position !== 'monitor').length} bills tracked<br><span${stale ? ' class="hot"' : ''}>${esc(freshTxt)}</span></div>
      ${`<div class="rfootnav">${SIMPLE_FOOT.map(([k]) => railSimpleBtn(k, count)).join('')}</div>`}
      <button id="railpin" title="${pinned ? 'Collapse the menu' : 'Keep the menu open'}"><span class="ri" aria-hidden="true">${pinned ? '«' : '»'}</span><span class="rl">${pinned ? 'Collapse' : 'Keep open'}</span></button>
      ${''}
    </div>
  </aside>`;
}
// The filter bar. Whose bills (a segmented switch), four one-tap filters with
// live counts, and a Filters button for the rest. What is switched on shows
// underneath as pills that come off one at a time. Only on the pages that
// list bills.
const FILTER_VIEWS = ['portfolio', 'table', 'dead'];
function filterBarHTML() {
  if (!FILTER_VIEWS.includes(S.view)) return '';
  const base = barBase(), person = !['me', 'all'].includes(S.owner) ? advocate(S.owner) : null, n = filterCount();
  const quick = [...(S.view === 'table' ? [['aliveF', 'Still alive', FLAGS[3][2], FLAGS[3][3], 'aliveF', 'alive']] : []), ['pris:1', 'P1', 'top priority', f => f.pri === 1, 'pris', 'p1'], ...FLAGS.slice(0, 2).map(([k, l, tip, test], i) => [k, l, tip, test, k, i ? 'hear' : 'risk']), ['stands:a', 'Needs a hearing', 'in committee with nothing scheduled', f => f.stand === 'a', 'stands', 'need']];
  const isOn = spec => { const [k, v] = spec.split(':'); return v === undefined ? !!S[k] : S[k].has(k === 'pris' ? Number(v) : v); };
  return `<div class="fbar">
      <select class="scopesel" id="scopesel" aria-label="Whose bills"><option value="me" ${S.owner === 'me' ? 'selected' : ''}>My bills · ${barBase('me').length}</option><option value="all" ${S.owner === 'all' ? 'selected' : ''}>Everyone · ${barBase('all').length}</option>${S.advocates.filter(a => a.is_active !== false && a.id !== S.me?.id).map(a => `<option value="${a.id}" ${S.owner === a.id ? 'selected' : ''}>${esc(a.full_name)}</option>`).join('')}</select>
      <div class="seg" role="group" aria-label="Whose bills">
        <button data-owner="me" class="${S.owner === 'me' ? 'on' : ''}">My bills <i>${barBase('me').length}</i></button>
        <button data-owner="all" class="${S.owner === 'all' ? 'on' : ''}">Everyone <i>${barBase('all').length}</i></button>
        <details class="pillmenu lens"><summary class="${person ? 'on' : ''}">${person ? esc(person.full_name.split(' ')[0]) + ` <i>${base.length}</i>` : 'Teammate'} ▾</summary>
          <div class="menu">${S.advocates.filter(a => a.is_active !== false && a.id !== S.me?.id).map(a => `<button data-owner="${a.id}" class="${S.owner===a.id?'on':''}">${av(a, 'avatar sm')}<span>${esc(a.full_name)}</span></button>`).join('')}</div></details>
      </div>
      <div class="qwrap">
        <button class="fbtn ${S.filterOpen ? 'open' : ''} ${n ? 'has' : ''}" id="fopen" aria-expanded="${S.filterOpen}"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M4.5 8h7M7 12h2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>Filters${n ? `<i>${n}</i>` : ''}</button>
        ${groupMenuHTML(base)}${mutedMenuHTML()}
        <div class="qchips" role="group" aria-label="Quick filters">
          ${quick.map(([spec, label, tip, test, key, tone]) => { const on = isOn(spec), c = facetCount(base, key, test); return `<button class="qchip t-${tone} ${on ? 'on' : ''}" data-ft="${spec}" aria-pressed="${on}" ${!on && !c ? 'disabled' : ''} title="${esc(tip)}"><span class="qdot" aria-hidden="true">${on ? '✓' : ''}</span>${label}<i>${c}</i></button>`; }).join('')}
        </div>
        ${S.view === 'table' && !S.q && monitorCount() ? `<button class="qchip t-mon ${S.showMonitor ? 'on' : ''}" id="monchip" aria-pressed="${!!S.showMonitor}" title="Monitor bills are tracked without a position. They are left out of every count unless you include them here."><span class="qdot" aria-hidden="true">${S.showMonitor ? '✓' : '＋'}</span>${S.showMonitor ? 'including' : ''} monitor bills<i>${monitorCount()}</i></button>` : ''}
        ${S.view === 'table' ? `<button class="fbtn ${S.tableEdit ? 'on' : ''}" id="tedit" aria-pressed="${!!S.tableEdit}" title="Change owner, position and priority right in the table">${S.tableEdit ? '✓ Done editing' : '✎ Edit'}</button>` : ''}
        ${S.view==='table' ? '<button class="fbtn" id="csv">⬇ Export CSV</button>' : ''}
      </div>
    </div>`;
}
// Coalitions and lists, one tap from the bar (Nate, 9/18): the two ways the team groups bills, side by side.
// Each choice shows how many bills it leaves, and the menu stays open so several can be picked.
function groupMenuHTML(base) {
  const camps = S.campaigns.filter(c => S.camps.has(c.id) || base.some(b => (S.billCampaigns[b.id] || []).includes(c.id)));
  const lists = (S.lists || []).filter(l => S.lsts.has(l.id) || base.some(b => factsOf(b).lsts.includes(l.id)));
  if (!camps.length && !lists.length) return '';
  const picked = [...camps.filter(c => S.camps.has(c.id)).map(c => c.name), ...lists.filter(l => S.lsts.has(l.id)).map(l => l.title)];
  const opt = (key, id, label) => { const on = S[key].has(id), c = facetCount(base, key, f => f[key].includes(id));
    return `<button data-ft="${key}:${esc(id)}" data-keepmenu="1" class="${on ? 'on' : ''}" aria-pressed="${on}" ${!on && !c ? 'disabled' : ''}><span class="qdot" aria-hidden="true">${on ? '✓' : ''}</span><span class="gml">${esc(label)}</span><i>${c}</i></button>`; };
  const col = (title, key, rows, label, empty) => `<div class="gmcol"><div class="mh">${title}</div>${rows.length ? rows.map(r => opt(key, r.id, label(r))).join('') : `<div class="gmempty">${empty}</div>`}</div>`;
  return `<details class="pillmenu grpmenu" ${S.grpMenuOpen ? 'open' : ''}><summary class="fbtn ${picked.length ? 'has' : ''}">${picked.length === 1 ? esc(picked[0]) : picked.length ? `Coalitions &amp; lists<i>${picked.length}</i>` : 'Coalitions &amp; lists'} ▾</summary>
    <div class="menu gm">${col('Coalitions', 'camps', camps, c => c.name, 'None on these bills')}${col('Lists', 'lsts', lists, l => l.title, 'No bills here are on a list')}</div></details>`;
}
// Muted bills are hidden from My bills, never lost: one menu lists them with a way back.
function mutedMenuHTML() {
  if (S.owner !== 'me' || !S.mutes?.size) return '';
  const rows = S.bills.filter(b => S.mutes.has(b.id)).sort((a, b) => a.bill_number.localeCompare(b.bill_number));
  if (!rows.length) return '';
  return `<details class="pillmenu mutemenu"><summary class="fbtn">Muted<i>${rows.length}</i> ▾</summary>
    <div class="menu mm"><div class="mh">Off your dashboard, no alerts. A hearing brings a bill back.</div>
      ${rows.map(b => `<div class="mmrow"><button class="mmbill" data-bill-open="${b.id}"><b>${esc(billNum(b))}</b> <span>${esc(blurb(b, 60))}</span></button><button class="draftbtn" data-mute="${b.id}">Unmute</button></div>`).join('')}
    </div></details>`;
}
function filterPillsHTML() {
  if (!FILTER_VIEWS.includes(S.view)) return '';
  const act = activeFilters(); if (!act.length) return '';
  const shown = barBase().filter(b => passes(b)).length, of = barBase().length;
  return `<div class="fpills"><span class="fshow">Showing <b>${shown}</b> of ${of}</span>${act.map(([spec, group, label]) => `<span class="fpill">${group ? `<em>${esc(group)}:</em> ` : ''}${esc(label)}<button data-ft="${esc(spec)}" aria-label="Remove ${esc(label)}">×</button></span>`).join('')}<a id="clearf2">Clear all</a></div>`;
}
function filterPanelHTML() {
  if (!S.filterOpen || !FILTER_VIEWS.includes(S.view)) return '';
  const base = barBase(), shown = base.filter(b => passes(b)).length;
  const opt = (spec, label, c, on, tip = '') => `<button class="fopt ${on ? 'on' : ''}" data-ft="${esc(spec)}" ${!on && !c ? 'disabled' : ''} title="${esc(tip)}">${esc(label)} <i>${c}</i></button>`;
  return `<div class="fback" id="fclose"></div>
    <div class="fanchor"><div class="fpanel" role="dialog" aria-label="Filters">
      <div class="fphead"><b>Filters</b><span>Pick as many as you like. Inside a group it is “any of these”; across groups it is “all of these”.</span><button id="fclose2" aria-label="Close">×</button></div>
      <div class="fpbody">
        <div class="fgroup"><h4>Quick checks</h4><div class="fopts">${FLAGS.map(([k, l, tip, test]) => opt(k, l, facetCount(base, k, test), S[k], tip)).join('')}</div></div>
        ${facets().map(g => ({ ...g, opts: g.opts.filter(([v]) => !(g.key === 'poss' && v === 'monitor' && S.view === 'portfolio' && !S.poss.has('monitor'))) })).map(g => `<div class="fgroup"><h4>${g.label}${S[g.key].size ? ` <a data-fclear="${g.key}">clear</a>` : ''}</h4><div class="fopts">${g.opts.map(([v, l]) => opt(`${g.key}:${v}`, l, facetCount(base, g.key, f => g.has(f, v)), S[g.key].has(v))).join('')}</div></div>`).join('')}
        ${S.view==='table' ? `<div class="fgroup"><h4>Stage</h4><select id="stagef"><option value="">Any stage</option>${STAGES.map(([v,l])=>`<option ${S.stageF===v?'selected':''} value="${v}">${l}</option>`).join('')}</select></div>` : ''}
      </div>
      <div class="fpfoot"><button class="btn sm ghost" id="clearf" ${filterCount() ? '' : 'disabled'}>Clear all</button><button class="btn sm" id="fdone">Show ${shown} bill${shown === 1 ? '' : 's'}</button></div>
    </div></div>`;
}
// A joint referral ("HLT/HSH") is one stop heard by two committees at once: both chairs must agree to a
// hearing and both committees vote. Every lookup by committee code goes through codesOf so none is dropped.
const codesOf = code => String(code || '').split('/').map(c => c.trim()).filter(Boolean);
// "Health / Human Services & Homelessness". Not "and": the Senate has a committee called Health and Human Services.
const cmteName = code => codesOf(code).map(c => S.committees?.[c]?.name || c).join(' / ');
// ▶ the hearing's video: exact link if someone saved one, else the chamber's YouTube channel (joint committees share a chamber).
const streamOf = h => hearingStream(h, S.committees?.[codesOf(h.committee)[0]]?.chamber);
const streamLink = (h, cls = 'streamlink') => { const v = streamOf(h); return v ? `<a class="${cls}${v.state === 'live' ? ' live' : ''}" href="${esc(v.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="${esc(v.hint || v.channel)}">▶ ${v.label}</a>` : ''; };
const loadFolds = () => { try { return JSON.parse(localStorage.getItem('hiphi_folds') || '{}') || {}; } catch { return {}; } };
function chrome(inner) {
  const upcoming = S.hearings
    .filter(h => new Date(h.scheduled_at) > new Date())
    .sort((a,b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const in48 = upcoming.filter(h =>
    h.testimony_deadline && new Date(h.testimony_deadline) - Date.now() < 48*3600e3);
  const banner = in48.length ? `
    <div class="alert"><div class="ic">⏱</div>
      <div><b>${in48.length} bill${in48.length>1?'s':''} in the testimony window</b><br>
      <span style="font-size:12px;color:#E7B7AE">Deadlines computed from posted hearing notices</span></div>
      ${in48.slice(0,3).map(h => { const b = S.bills.find(x=>x.id===h.bill_id); return b ? `
        <span class="item"><b>${esc(b.bill_number)}</b> · ${esc(h.committee)} · testimony due ${fmtDT(h.testimony_deadline)}</span>` : ''; }).join('')}
    </div>` : '';
  const lastOk = (S.syncRuns || []).find(r => r.ok)?.finished_at;
  const latestFailed = (S.syncRuns || [])[0]?.ok === false;
  const hrs = lastOk ? Math.round((Date.now() - new Date(lastOk)) / 36e5) : null;
  const stale = !DEMO && (latestFailed || hrs == null || hrs > 36);
  const freshTxt = DEMO ? 'demo data'
    : hrs == null ? 'no sync recorded'
    : hrs < 1 ? 'data current'
    : hrs < 48 ? `data ${hrs}h old` : `data ${Math.round(hrs / 24)}d old`;
  return `${railHTML(freshTxt, stale)}
    <div class="top staff">
      <span class="logo"><span class="mark">☀</span>HIPHI Bill Tracker</span>
      <div class="viewtabs">
        <button data-view="portfolio" class="${S.view==='portfolio'?'on':''}"><span class="ti" aria-hidden="true">⌂</span>Dashboard</button>
        <button data-view="inbox" class="${S.view==='inbox'?'on':''}"><span class="ti" aria-hidden="true">✉</span>Inbox${(n => n ? ` <span class="navn">${n > 99 ? '99+' : n}</span>` : '')(inboxCount())}</button>
        <button data-view="add" class="${S.view==='add'?'on':''}"><span class="ti" aria-hidden="true">＋</span><span class="lg">New bills</span><span class="sm">New</span></button>
        <details class="more">
          <summary class="${MORE_VIEWS.some(([v]) => v === S.view) ? 'on' : ''}"><span class="ti" aria-hidden="true">☰</span>${MORE_VIEWS.find(([v]) => v === S.view)?.[1] || 'More'}<span class="lg"> ▾</span></summary>
          <div class="menu">
            ${[['bills'], ['legislators', 'Legislators'], ['outreach'], ['settings'], ['help', 'Help']].map(([k, l]) => { const g = PAGE_GROUPS.find(x => x.key === k); if (!g) return `<button data-view="${k}" class="${S.view === k ? 'on' : ''}">${l}</button>`; const v = groupViews(g)[0]?.[0] || g.views[0][0]; return `<button data-view="${v}" class="${g.views.some(([x]) => x === S.view) ? 'on' : ''}">${g.label}</button>`; }).join('')}
            <button id="logout2">Sign out</button>
          </div>
        </details>
      </div>
      <span class="sbox"><input type="text" class="qbox topq" placeholder="Search any bill…" value="${esc(S.q)}" aria-label="Search any bill"><button class="qclear" type="button" aria-label="Clear the search" title="Clear the search">✕</button></span>
      <span class="fresh ${SIDE_RAIL ? 'railhas' : ''}"${stale ? ' style="color:#C2483B;font-weight:600" title="The daily sync has not completed successfully recently - data may be stale"' : ''}>${SESSION_YEAR} session · ${(ld => ld ? `${ld.today ? 'day' : 'recess, day'} ${ld.day} of ${ld.of} · ` : '')(legislativeDay())}${S.bills.length} tracked · ${freshTxt}</span>
      <span class="who">${av(S.me)}<button id="logout">sign out</button></span>
    </div>
    <div class="controls">
      <span class="sbox"><input type="text" class="qbox rowq" placeholder="Search any bill…" value="${esc(S.q)}" aria-label="Search any bill"><button class="qclear" type="button" aria-label="Clear the search" title="Clear the search">✕</button></span>
      ${filterBarHTML()}
    </div>
    ${filterPillsHTML()}${filterPanelHTML()}
    ${inner}`;
}

function statusChip(b) {
  const st = effStage(b);
  const h = S.hearings.find(h => h.bill_id === b.id && new Date(h.scheduled_at) > new Date());
  if (h) {
    const urgent = h.testimony_deadline && new Date(h.testimony_deadline) - Date.now() < 48*3600e3;
    return `<span class="chipx c-hear">◷ Hearing ${fmtDT(h.scheduled_at)} · ${esc(h.committee)}</span>`;
  }
  const rk = riskOf(b);
  if (rk) return `<span class="chipx c-red" title="In committee with no hearing scheduled">⚠ At risk · needs ${esc(rk.committee || 'a')} hearing by ${fmtDate(rk.deadline.date)} (${rk.deadline.days}d)</span>`;
  const cls = st==='enacted' ? 'c-green' : 'c-gray';
  return `<span class="chipx ${cls}">${STAGE_LABEL[st]}</span>`;
}
function pulseCell(b) {
  const p = S.pulse[b.id], d = daysAgo(p?.last_team_touch);
  const dot = d==null ? 'd-n' : d<=3 ? 'd-g' : d<=7 ? 'd-a' : 'd-r';
  return `<span class="pulse"><span class="dot ${dot}"></span>${d==null?'never':d===0?'today':d+'d ago'}</span>`;
}

// ---------------- views ----------------
// ---------- the deadline board: three columns keyed to the session's current deadline ----------
// A bill's stage names the phase it is racing (introduced / 1st triple /
// 1st lateral / 1st decking ...). The session calendar (DEADLINES) has one
// date per phase. The board picks the next deadline on the calendar and
// sorts every live bill by where it stands against it: needs a hearing,
// hearing on the books, or already past that phase. When the date passes the
// board re-keys itself to the next deadline and the same bill can be back in
// column A, waiting for its next hearing. Triple-filing deadlines only bind
// 3-stop bills; everyone else is measured against the lateral that follows.
const STAGE_ORDER = Object.fromEntries(STAGES.map(([v], i) => [v, i]));
const BOARD_CAP = 8;
// "an HHS hearing", "a TRS hearing": committee codes are read letter by letter, so the article follows the first
// letter's sound (F, H, L, M, N, R, S, X and the vowels take "an"); FIN and WAM are said as words (F7-3).
const anCode = c => /^(FIN|WAM)\b/.test(c) ? 'a' : /^[AEFHILMNORSX]/.test(String(c)) ? 'an' : 'a';
function deadlineCalendar() {
  return Object.entries(DEADLINES).flatMap(([phase, arr]) => arr.map(([label, date]) => ({ phase, label, date })))
    .sort((a, b) => a.date.localeCompare(b.date));
}
function currentDeadline() {
  const now = Date.now();
  return deadlineCalendar().find(d => new Date(d.date + 'T23:59:59-10:00') > now) || null;
}
// The deadline a given bill is racing right now: the date for the phase its
// stage names (nextDeadline). A bill still in a committee phase whose date has
// already passed is flagged as missed rather than hidden.
function billDeadline(b) {
  return stopOf(b).deadline;
}
// Last regular meeting slot of a committee on or before a date (from the
// Capitol's published schedules, committee_slots), and the notice
// cutoff for it. A joint hearing is held in the lead (first) committee's slot. Null without a schedule.
// How far ahead the hearing notice must post. House Rule 11.5: 48 hours. The Senate (Rule 21): 72 hours for a bill's
// first Senate committee, 48 for later ones (the Public Access Room's guide). The House counts weekends and holidays
// (HR17, 2011); a floor waiver can shorten either, so the date is the latest a regular notice can go up (R-275).
const noticeHours = st => (st && st.chamber === 'S' && st.stop === 1 ? 72 : 48);
// The hours run through the weekend, but the clerks post notices on working days: a cutoff that lands on a Saturday or
// Sunday really means the Friday before, by the end of its office day (4:30 PM).
function noticeCutoff(at, st) {
  const t = new Date(at - noticeHours(st) * 3600e3);
  const dow = new Date(t.toLocaleString('en-US', { timeZone: 'Pacific/Honolulu' })).getDay();
  if (dow !== 0 && dow !== 6) return t;
  const fri = new Date(t.getTime() - (dow === 6 ? 1 : 2) * 864e5).toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' });
  return new Date(`${fri}T16:30:00-10:00`);
}
function lastSlotBefore(code, dateStr, slots, st) {
  const c = codesOf(code)[0];
  const mine = (slots || []).filter(s => s.code === c);
  if (!mine.length || !dateStr) return null;
  for (let i = 0; i <= 6; i++) {
    const d = new Date(dateStr + 'T12:00:00-10:00'); d.setUTCDate(d.getUTCDate() - i);
    const day = d.toISOString().slice(0, 10);
    const dow = new Date(day + 'T12:00:00-10:00').getUTCDay();
    const s = mine.filter(x => x.weekday === dow).sort((a, b) => b.start_time.localeCompare(a.start_time))[0];
    if (s) { const at = new Date(`${day}T${s.start_time.slice(0, 8)}-10:00`); return { at, noticeBy: noticeCutoff(at, st), room: s.room }; }
  }
  return null;
}

// "waiting in HHS · Chair Rep. Takayama": the person to call when a bill is stuck. A joint stop has a chair
// per committee and either one can hold the bill, so both are named.
function chairOf(code) {
  const cs = codesOf(code), legs = legsOf(code);
  const one = c => { const lg = legs.find(m => m.roles[c] === 'chair')?.l;
    if (lg) return `<a class="chairmail" data-leg="${lg.id}" onclick="event.stopPropagation()" title="Open the profile">${esc(legTitle(lg))} ${esc((lg.sort_name || '').split(',')[0] || lg.name.split(' ').pop())}</a>`;
    const m = chairMail(c); return m ? `<a class="chairmail" href="mailto:${esc(m.email)}" onclick="event.stopPropagation()" title="${esc(m.email)}">${esc(m.who)}</a>` : ''; };
  const found = cs.map(c => [c, one(c)]).filter(([, x]) => x);
  if (!found.length) return '';
  return cs.length === 1 ? ` · Chair ${found[0][1]}` : ` · Chairs ${found.map(([c, x]) => `${x} (${esc(c)})`).join(' and ')}`;
}
// The session on one line: every deadline as a gate, today's marker, and
// under each gate still ahead how many of these bills are racing it, how many
// of those have no hearing yet, and how many of those are P1. Gates already
// passed say how many bills stopped there.
const gateName = g => /^(first|second)_/.test(g.phase) && /^(Lateral|Decking|Triple filing)$/.test(g.label) ? `${g.phase.startsWith('first') ? 'First' : 'Second'} ${g.label.toLowerCase()}` : g.label;
function sessionGates(list) {
  const now = Date.now(), endOf = d => new Date(d + 'T23:59:59-10:00').getTime();
  const live = list.filter(b => b.position !== 'monitor' && !diedish(b)).map(b => ({ b, st: stopOf(b) }));
  const dead = list.filter(b => diedish(b) && b.position !== 'monitor');
  const tag = g => { const d = new Date(g.date + 'T12:00:00-10:00'); return `${g.label} ${d.getUTCMonth() + 1}/${d.getUTCDate()}/${String(d.getUTCFullYear()).slice(2)}`; };
  let nextSeen = false;
  return deadlineCalendar().map(g => { const past = endOf(g.date) < now, next = !past && !nextSeen; if (next) nextSeen = true;
    const racing = past ? [] : live.filter(x => x.st.deadline && !x.st.deadline.missed && x.st.deadline.date === g.date);
    const noHearing = racing.filter(x => x.st.column === 'a');
    return { ...g, name: gateName(g), past, next, days: Math.floor((endOf(g.date) - now) / 864e5), racing, noHearing,
      p1: noHearing.filter(x => x.b.priority === 1).length, stopped: past ? dead.filter(b => b.died_deadline === tag(g)).length : 0 }; });
}
function sessionTrack(gates) {
  if (!gates.length) return '';
  const now = Date.now(), sc = (S.sessionCal || []).find(c => c.session_year === SESSION_YEAR), ld = legislativeDay();
  const at = d => new Date(d + 'T23:59:59-10:00').getTime();
  const lastPast = gates.filter(g => g.past).slice(-1)[0], earlier = gates.filter(g => g.past).length - (lastPast ? 1 : 0);
  // Steps are evenly spaced, one per deadline, so each description sits under its own mark.
  // With nothing passed yet the first step is opening day. Today sits between the
  // last step behind us and the next one, in proportion to the dates.
  const steps = [...(lastPast ? [lastPast] : sc?.opening_day ? [{ name: 'Opening day', date: String(sc.opening_day).slice(0, 10), past: true, opening: true, racing: [], noHearing: [] }] : []), ...gates.filter(g => !g.past)];
  const n = steps.length, from = steps[0]?.past ? at(steps[0].date) : null, to = steps[1] ? at(steps[1].date) : null;
  const frac = from && to ? Math.max(0.04, Math.min(0.96, (now - from) / (to - from))) : 0, todayPct = (frac / n * 100).toFixed(2);
  return `<div class="strack" id="pf-track">
      <div class="sthead"><b>Where we are in the session</b><span>${ld ? esc(ld.text) + ' · ' : ''}one step per deadline${earlier > 0 ? ` · ${earlier} earlier deadline${earlier === 1 ? '' : 's'} already passed` : ''}</span></div>
      <div class="stscroll"><div class="stgrid" style="--n:${n}">
        <div class="stline"><div class="stfill" style="width:${todayPct}%"></div>${from ? `<span class="stnow" style="left:${todayPct}%">Today</span>` : ''}</div>
        ${steps.map(g => `<div class="stcol ${g.past ? 'past' : g.next ? 'upnext' : ''}"><i class="stnode" aria-hidden="true"></i><b>${esc(g.name)}</b>
          <span class="when">${fmtDate(g.date)} · ${g.past ? 'passed' : g.days <= 0 ? 'today' : g.days === 1 ? 'tomorrow' : `in ${g.days} days`}</span>
          ${g.opening ? '' : g.past ? (g.stopped ? `<span class="load">${g.stopped} of these bills stopped here</span>` : '')
            : g.racing.length ? `<span class="load"><b>${g.racing.length}</b> bill${g.racing.length === 1 ? '' : 's'} must be heard by then${g.noHearing.length ? `<br><span class="${g.days <= RISK_DAYS ? 'hot' : 'warm'}">${g.noHearing.length} ha${g.noHearing.length === 1 ? 's' : 've'} no hearing yet</span>${g.p1 ? ` · <span class="hot">${g.p1} P1</span>` : ''}` : '<br>all have hearings ✓'}</span>` : '<span class="load none">does not affect these bills</span>'}
        </div>`).join('')}
      </div></div>
    </div>`;
}
function pfBoard(list) {
  const cur = currentDeadline();
  if (SESSION_OVER || !cur) return { html: '', a: [], b: [], c: [], gates: [] };
  const gates = sessionGates(list);
  const now = Date.now();
  // Each live bill is placed by where it stands (stops.js): needs a hearing,
  // hearing scheduled or held, or through committee. Monitor bills, dead
  // bills and bills that missed their deadline stay off the board.
  const cols = { a: [], b: [], c: [] };
  for (const b of list) {
    if (b.position === 'monitor' || diedish(b)) continue;
    const st = stopOf(b);
    if (!st.column) continue;
    cols[st.column].push({ b, st, h: st.hearing, dl: st.deadline });
  }
  const { a, b: bcol, c } = cols;
  const days = d => Math.max(0, Math.floor((new Date(d + 'T23:59:59-10:00') - now) / 864e5));
  a.sort((x, y) => byPri(x, y) || (x.dl ? days(x.dl.date) : 999) - (y.dl ? days(y.dl.date) : 999) || x.b.bill_number.localeCompare(y.b.bill_number));
  bcol.sort((x, y) => byPri(x, y) || x.h.scheduled_at.localeCompare(y.h.scheduled_at));
  c.sort((x, y) => byPri(x, y) || (y.b.last_action_date || '').localeCompare(x.b.last_action_date || '') || x.b.bill_number.localeCompare(y.b.bill_number));
  const more = S.boardMore || {};
  const col = (key, rows, rowFn, empty) => {
    const C = COLUMNS[key], shown = more[key] ? rows : rows.slice(0, BOARD_CAP);
    return `<div class="panel bcol bcol-${key}" id="pf-board-${key}"><div class="ph"><span>${C.icon} ${C.title} <span class="cnt">${rows.length}</span></span><span class="psub">${C.sub}</span></div>
      ${rows.length ? `<div class="chips">${shown.map(rowFn).join('')}</div>` : `<div class="pempty">${empty}</div>`}
      ${rows.length > BOARD_CAP ? `<button class="pempty boardmore" data-boardmore="${key}">${more[key] ? 'Show fewer' : `…and ${rows.length - BOARD_CAP} more`}</button>` : ''}
    </div>`;
  };
  const who = b => owners(b)[0] ? av(owners(b)[0], 'avatar sm') : '';
  const pri = b => b.priority ? `<span class="pri">P${b.priority}</span>` : '';
  const stopn = st => st.stops ? `<span class="stopn">${CHAMBER_NAME[st.chamber]} · stop ${st.stop} of ${st.stops}</span>` : `<span class="stopn">${CHAMBER_NAME[st.chamber]}</span>`;
  const phaseLabel = st => st.phase === 'conference' ? 'Conference' : `${CHAMBER_NAME[st.chamber]} floor`;
  const board3 = `
    <div class="board3">
      ${col('a', a, ({ b, st, dl }) => `
        <div class="chip3 min ${posCls(b)}${priCls(b)}" data-bill="${b.id}">
          <span class="l1"><b>${esc(billNum(b))}</b>${pri(b)}</span>
          <span class="ldesc">${esc(blurb(b, 80))}</span>
          <span class="lnext">Needs ${st.committee ? anCode(st.committee) + ' ' + esc(st.committee) + ' hearing' : 'a committee referral'}</span>
          <span class="ldl ${dl && dl.days <= RISK_DAYS ? 'hot' : ''}">${dl ? `by ${fmtDate(dl.date)} · ${dl.days <= 0 ? 'today' : dl.days + 'd'}` : 'no deadline on the calendar'}</span>
        </div>`, 'Every live bill in committee has a hearing on the books. 🤙')}
      ${col('b', bcol, ({ b, st, h }) => `
        <div class="chip3 min ${posCls(b)}${priCls(b)}" data-bill="${b.id}">
          <span class="l1"><b>${esc(billNum(b))}</b>${pri(b)}</span>
          <span class="ldesc">${esc(blurb(b, 80))}</span>
          <span class="lnext">${st.hearingState === 'held' ? `${esc(h.committee)} heard it · waiting for the report` : `${esc(h.committee)} hearing${draftFor(b.id, h.committee)?.status === 'filed' ? ' · testimony filed' : ''}`}</span>
          <span class="ldl">${st.hearingState === 'held' ? `held ${fmtDate(h.scheduled_at)}` : fmtDT(h.scheduled_at)}</span>
        </div>`, 'No hearings on the books.')}
      ${col('c', c, ({ b, st }) => `
        <div class="chip3 min ${posCls(b)}${priCls(b)}" data-bill="${b.id}" title="${esc(b.last_action || '')}">
          <span class="l1"><b>${esc(billNum(b))}</b>${pri(b)}</span>
          <span class="ldesc">${esc(blurb(b, 80))}</span>
          <span class="lnext">Waiting for ${st.phase === 'conference' ? 'conference' : `the ${CHAMBER_NAME[st.chamber]} floor vote`}</span>
          <span class="ldl">${st.deadline && !st.deadline.missed ? `${esc(st.deadline.label)} ${fmtDate(st.deadline.date)} · ${st.deadline.days <= 0 ? 'today' : st.deadline.days + 'd'}` : ''}</span>
        </div>`, 'Nothing is through committee yet.')}
    </div>`;
  const html = `
    <div class="dashhead boardhead"><h1>Where every bill stands</h1>
      <span class="sub">Next deadline: <b>${esc(cur.label)}</b> · ${fmtDate(cur.date)} · <b>${days(cur.date)}d</b> away. Each bill shows the deadline it has to meet; bills re-sort as dates pass.</span></div>
    ${sessionTrack(gates)}
    <details class="boardhow"><summary>How to read this</summary><p>${BOARD_EXPLAINER}</p></details>
    ${board3}`;
  // Simple (Nate, 9/18): keep the cards moving left to right, and give the part above them one clear order:
  // the summary line (in the fold's title), one line of coming deadlines, then the three columns. No repeated tiles,
  // no separate timeline card, no loose "How to read this" link.
  const when = d => new Date(d + 'T12:00:00-10:00').toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric', timeZone: 'Pacific/Honolulu' });
  const inDays = n => n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
  const coming = gates.filter(g => !g.past && g.racing && g.racing.length).slice(0, 3);
  const simpleHtml = `<div class="bstand">
    ${coming.length ? `<div class="bscoming"><span class="tok">Coming deadlines</span>${coming.map(g => `<span class="bsdl ${g.days <= RISK_DAYS ? 'hot' : ''}"><b>${esc(g.name)}</b> ${when(g.date)} · ${inDays(g.days)} · ${g.racing.length} bill${g.racing.length === 1 ? '' : 's'} must be heard${g.noHearing.length ? `, ${g.noHearing.length} with no hearing yet` : ''}</span>`).join('')}</div>` : ''}
    ${board3}
  </div>`;
  return { html, simpleHtml, a, b: bcol, c, gates };
}

// The home page. In session: what is waiting on you, this week's hearings
// (each bill once), the dying-quietly radar, then folded/optional context.
// With text in the search box it becomes a search across every bill in the
// database, tracked or not, so anything can be added from here.
const dashTitle = () => S.owner === 'all' ? 'Team Dashboard' : `${esc((S.owner === 'me' ? S.me?.full_name : advocate(S.owner)?.full_name) || 'My').split(' ')[0]}’s Dashboard`;
function renderPortfolio(list) {
  const ids = new Set(list.map(b => b.id));
  const now = Date.now(), wk = now + 7*864e5, day = 864e5;
  const bill = id => S.bills.find(b => b.id === id);
  const me = S.me || {};
  const who = S.owner==='me' ? (S.me?.full_name || 'My') :
    S.owner==='all' ? 'Team' : (advocate(S.owner)?.full_name || '');
  const today = new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'Pacific/Honolulu'});
  const mobile = isMobile();
  const panel = (id, title, sub, rowsHtml, emptyMsg) => `
    <div class="panel" id="${id}"><div class="ph"><span>${title}</span><span class="psub">${sub}</span></div>
      ${rowsHtml || `<div class="pempty">${emptyMsg}</div>`}</div>`;
  const hrsLeft = d => Math.max(0, Math.round((new Date(d) - now)/36e5));
  const head = (h1, sub) => `<div class="dashhead"><h1>${h1}</h1><span class="sub">${sub}</span></div>`;

  // ---------- between sessions: results, open tasks, the January checklist ----------
  if (SESSION_OVER && S.q.trim().length < 2) {
    const alive = list.filter(b => b.position !== 'monitor');
    const byOutcome = o => alive.filter(b => dkOutcome(b) === o);
    const law = byOutcome('law'), vetoed = byOutcome('vetoed'), gov = byOutcome('governor'), died = byOutcome('died');
    const open = alive.filter(b => dkOutcome(b) === null);
    const byNum = (a, b) => a.bill_number.localeCompare(b.bill_number);
    const actOf = b => (b.last_action || '').match(/Act\s+\d+[^.]*/i)?.[0] || '';
    const todos = Object.entries(S.todos || {}).flatMap(([bid, arr]) => arr.filter(t => !t.done).map(t => ({ t, b: bill(bid) })))
      .filter(x => x.b && ids.has(x.b.id)).sort((x, y) => (x.t.due_date || '9999').localeCompare(y.t.due_date || '9999'));
    const stat = (v, l) => `<div class="stat"><div class="v">${v}</div><div class="l">${l}</div></div>`;
    // The once-a-year list lives in one place now: Staff v2's Session setup > Ready for session?, which checks most of
    // it by itself. The hand-written list here had gone stale (5 of 11 staff named, a removed test step; F7-3).
    const jan = [['The ' + (SESSION_YEAR + 1) + ' checklist is in the staff app', `<a href="${esc(STAFF_URL + (DEMO ? '?demo=1' : '') + '#/setup')}">Open Session setup, Ready for session?</a> It checks most items by itself.`]];
    return head(dashTitle(), `${today} · session adjourned sine die · the live desk returns when the ${SESSION_YEAR + 1} session convenes`) + `
      <div class="stats pf">
        ${stat(law.length, 'Signed into law')}${stat(vetoed.length, 'Vetoed')}${stat(died.length, 'Died / deferred')}${stat(open.length + gov.length, 'No final action')}
      </div>
      <div class="dash">
        <div>
          ${todos.length ? panel('pf-todo', '☑ Open tasks', 'from every bill in this lens', todos.slice(0, 12).map(({ t, b }) => `
            <div class="prow ${posCls(b)}" data-bill="${b.id}"><div class="pmain">${esc(t.title)}
              <div class="psmall">${esc(b.bill_number)} · ${esc(blurb(b, 70))}${t.due_date ? ' · due ' + fmtDate(t.due_date) : ''}</div></div>
              ${t.assignee_id && advocate(t.assignee_id) ? av(advocate(t.assignee_id)) : ''}</div>`).join(''), '') : ''}
          ${dkBand('✅', 'Signed into law', 'wins from this session', [...law].sort(byNum),
            b => dkRow(b, actOf(b) ? `<span style="flex:0 0 auto;color:#3E8E63;font-size:11px">${esc(actOf(b))}</span>` : ''))}
          ${dkBand('⛔', 'Vetoed', 'passed both chambers, then vetoed', [...vetoed].sort(byNum))}
        </div>
        <div>
          ${panel('pf-jan', '🗓 Before the ' + (SESSION_YEAR + 1) + ' session', 'the once-a-year setup, in order', jan.map(([what, where]) => `
            <div class="prow"><div class="pmain">${esc(what)}<div class="psmall">${where}</div></div></div>`).join(''), '')}
          ${dkBand('✖️', 'Died', 'missed a deadline, deferred, or failed a vote', [...died].sort(byNum),
            b => dkRow(b, `<span style="flex:0 0 auto;font-size:11px;color:var(--muted)">${esc(b.died_deadline ? `missed ${b.died_deadline}${b.died_at_stage ? ' at ' + (STAGE_LABEL[b.died_at_stage] || b.died_at_stage) : ''}` : (b.committee || ''))}</span>`))}
        </div>
      </div>`;
  }

  // ---------- search mode: every bill, not just this lens ----------
  const q = S.q.trim();
  if (q.length >= 2) {
    const ql = q.toLowerCase(), qn = ql.replace(/\s/g,'');
    // Number, title, summary, description, committee/referrals, owner, coalition, sponsor, position or stage.
    const hay = b => [b.bill_number, b.nickname, b.title, b.public_summary, b.description, b.committee, (b.referrals || []).join(' '),
      owners(b).map(a => a.full_name + ' ' + a.initials).join(' '), (S.billCampaigns[b.id] || []).map(id => S.campaigns.find(c => c.id === id)?.name).join(' '),
      (b.sponsors || []).map(x => typeof x === 'string' ? x : x.n || x.name || '').join(' '), POSITIONS.find(p => p[0] === b.position)?.[1], STAGE_LABEL[effStage(b)]].join(' | ').toLowerCase();
    const terms = ql.split(/\s+/).filter(Boolean);
    const hit = b => b.bill_number.toLowerCase().includes(qn) || terms.every(t => hay(b).includes(t));
    const tracked = S.bills.filter(hit).sort((a, b) => (diedish(a) - diedish(b)) || (a.priority || 9) - (b.priority || 9) || a.bill_number.localeCompare(b.bill_number)).slice(0, 30);
    const sa = S.searchAll || {};
    const untracked = sa.q === q ? (sa.rows || []) : null;
    const row = b => `<div class="prow" data-bill="${b.id}">
        <div class="pmain"><b>${esc(b.bill_number)}</b> ${esc(b.title||'')}
          <div class="psmall">${statusChip(b)}${owners(b)[0] ? ' · ' + esc(owners(b)[0].full_name) : ' · no owner'}${b.position ? ' · ' + esc(POSITIONS.find(p=>p[0]===b.position)?.[1]||'') : ''}</div></div>
        <span class="dkav">${owners(b)[0] ? av(owners(b)[0]) : ''}</span></div>`;
    return head(`Search: “${esc(q)}”`, `${tracked.length} tracked match${tracked.length===1?'':'es'} · ${untracked ? untracked.length + ' not tracked yet' : 'looking through every bill…'} · matches number, title, committee, owner, coalition, sponsor, position`) + `
      <div class="browse">Browse by coalition: ${S.campaigns.map(c => `<button class="fchip" data-browse="${c.id}">${esc(c.name)}</button>`).join('')}</div>
      <div class="dash one">
        <div>
          ${panel('pf-hits', '✓ Tracked', 'already on the tracker, any owner', tracked.map(row).join(''), 'No tracked bill matches.')}
          ${panel('pf-untracked', '＋ Not tracked yet', 'every measure in the session · tap Track to add it',
            q.length < 3 ? `<div class="pempty">Type at least 3 characters to search bills that are not tracked yet.</div>`
            : untracked === null ? `<div class="pempty">Searching…</div>`
            : untracked.map(r => `<div class="prow" data-track-row="${r.id}">
                <div class="pmain"><b>${esc(r.bill_number)}</b> ${esc(r.title||'')}
                  <div class="psmall">${esc(r.last_action||'')}${r.last_action_date ? ' · ' + fmtDate(r.last_action_date) : ''}</div></div>
                <button class="btn sm" data-track="${r.id}">Track</button>
                <a class="btn sm ghost" href="${esc(capitolUrl(r))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Capitol ↗</a>
              </div>`).join(''),
            'No untracked bill matches.')}
        </div>
      </div>`;
  }

  // Monitor-only bills are watched, not worked: they stay off the home page.
  list = list.filter(b => b.position !== 'monitor');
  const ids2 = new Set(list.map(b => b.id)); ids.clear(); list.forEach(b => ids.add(b.id));

  // ---------- waiting on you ----------
  // "You" is whoever the view is about: yourself on My bills and Everyone,
  // the teammate when the view is theirs. Filters apply: only bills in the
  // current list count, so P1 or a coalition narrows this too.
  const subject = (S.owner === 'me' || S.owner === 'all') ? me : (advocate(S.owner) || me);
  const subjectIsMe = subject.id === me.id, subjectName = subjectIsMe ? 'Yours' : `${esc((subject.full_name || '').split(' ')[0])}’s`;
  const isMine = b => (S.assignments[b.id]||[]).includes(subject.id);
  const hstDay = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' });
  const hearingFor = d => S.hearings.find(h => h.id === d.hearing_id) ||
    S.hearings.filter(h => h.bill_id === d.bill_id && h.committee === d.committee && new Date(h.scheduled_at) > new Date())
      .sort((a,b) => a.scheduled_at.localeCompare(b.scheduled_at))[0] || null;
  const waiting = Object.values(S.drafts).flat().filter(d => d.status !== 'cancelled' && ids.has(d.bill_id)).map(d => {
    const b = bill(d.bill_id); if (!b || b.position === 'monitor') return null;
    // mine: the next step is literally mine. others: someone else's step, visible to admins.
    let why = null, mine = false;
    if (d.status === 'review') { why = 'Waiting for admin approval'; mine = !!subject.is_admin; if (!mine && !me.is_admin) return null; }
    else if (d.status === 'second_review') { why = 'Needs a reviewer\u2019s approval (first testimony on this bill)'; mine = !!subject.is_reviewer; if (!mine && !me.is_admin) return null; }
    else if (d.status === 'approved') { why = 'Approved — file it at the Capitol'; mine = isMine(b) || d.submitted_by === subject.id; if (!mine && !me.is_admin) return null; }
    else if (d.status === 'draft' && d.review_note) { why = 'Sent back: ' + d.review_note; mine = d.submitted_by === subject.id || isMine(b); if (!mine && !me.is_admin) return null; }
    else if (d.status === 'draft' && !d.submitted_at) { why = 'Draft ready — write it, then submit for review'; mine = isMine(b); if (!mine && !me.is_admin) return null; }
    else return null;
    const h = hearingFor(d);
    return { d, b, why, h, mine, t: h?.testimony_deadline ? +new Date(h.testimony_deadline) : h ? +new Date(h.scheduled_at) : Infinity };
  }).filter(Boolean).sort((x,y) => byPri(x, y) || x.t - y.t);
  const waitingOthers = waiting.filter(x => !x.mine); const waitingMine = waiting.filter(x => x.mine);
  const WAIT_CAP = 8;
  // Situations beyond the testimony workflow, on the bills in this lens:
  // nobody attending, a draft for an old version, no draft yet, a P1 stuck
  // without a hearing as the deadline nears, no public ask on a bill about
  // to be heard, an unread chat. One card each, with the button that fixes it.
  const situations = [];
  for (const b of list) {
    if (b.position === 'monitor' || diedish(b)) continue;
    const ups = S.hearings.filter(h => h.bill_id === b.id && h.status !== 'cancelled' && new Date(h.scheduled_at) > now && new Date(h.scheduled_at) - now < 7 * day).sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at));
    for (const h of ups) {
      const dr = draftFor(b.id, h.committee);
      // Attendance is off the list for now (Nate, 9/17); the calendar and the bill page still show who is going.
      if (ATTEND_ASKS && !attendees(h).length) situations.push({ b, t: +new Date(h.scheduled_at), kind: 'attend', h, dr, verb: 'Attend the hearing', why: `No one has said they are attending the ${h.committee} hearing ${fmtDT(h.scheduled_at)}${h.room ? ' · ' + roomShort(h.room) : ''}`, btn: `<button class="btn sm pri" data-attend="${h.id}">I’m attending</button>` });
      if (!dr) situations.push({ b, t: +new Date(h.testimony_deadline || h.scheduled_at), kind: 'nodraft', h, dr, verb: 'No draft yet', why: `The ${h.committee} hearing is ${fmtDT(h.scheduled_at)} and no testimony draft exists. It is created from the notice within the hour; if it does not appear, ask Nate.`, btn: `<button class="btn sm ghost" data-bill-open="${b.id}">Open bill</button>` });
      else if (dr.status !== 'filed' && b.current_version && dr.version !== b.current_version) situations.push({ b, t: +new Date(h.testimony_deadline || h.scheduled_at), kind: 'stale', h, dr, verb: 'Check the draft', why: `Written for ${dr.version || 'the introduced bill'}; the bill is now ${b.current_version}. Make sure the testimony still fits before it goes in.`, btn: `<a class="btn sm pri" href="${esc(dr.doc_url)}" target="_blank" rel="noopener">Google Doc ↗</a>` });
      if (['strongly_support', 'strongly_oppose'].includes(b.position) && !(b.public_action || '').trim()) situations.push({ b, t: +new Date(h.scheduled_at), kind: 'ask', h, dr, verb: 'Write the public ask', why: `Hearing ${fmtDT(h.scheduled_at)} and the public page has no ask on this bill — supporters see the official title instead of what to say.`, btn: `<button class="btn sm pri" data-opentab="${b.id}" data-tab="public">Write the ask</button>` });
    }
    if (!ups.length && b.priority === 1) { const st = stopOf(b); if (st.column === 'a' && st.deadline && !st.deadline.missed && st.deadline.days <= 14 && st.committee) { const m = chairMail(st.committee); situations.push({ b, t: +new Date(st.deadline.date + 'T23:59:59-10:00'), kind: 'chair', st, verb: 'Call the chair', why: `P1 stuck in ${st.committee} — needs a hearing by ${fmtDate(st.deadline.date)} (${st.deadline.days}d)${m ? ' · ' + m.who : ''}`, btn: m ? `<a class="btn sm pri" href="mailto:${esc(m.email)}?subject=${encodeURIComponent('Request for a hearing on ' + b.bill_number)}">Email the chair${m.n > 1 ? 's' : ''}</a>` : `<button class="btn sm ghost" data-bill-open="${b.id}">Open bill</button>` }); } }
  }
  situations.sort((x, y) => byPri(x, y) || x.t - y.t);
  const SIT_CAP = 8, sitMore = (S.boardMore || {}).situations;
  const sitRow = ({ b, verb, why, btn }) => `
    <div class="prow wrow srow ${posCls(b)}${priCls(b)}" data-bill="${b.id}">
      ${btn}
      <div class="pmain"><b class="verb">${esc(verb)}</b> ${esc(billNum(b))}
        <div class="pdesc">${esc(blurb(b, 110))}</div>
        <div class="psmall">${why}</div></div>
      <span class="dkav">${owners(b)[0] ? av(owners(b)[0]) : ''}</span>
    </div>`;
  const situationsHtml = (sitMore ? situations : situations.slice(0, SIT_CAP)).map(sitRow).join('') + (situations.length > SIT_CAP ? `<button class="pempty boardmore" data-boardmore="situations">${sitMore ? 'Show fewer' : `…and ${situations.length - SIT_CAP} more`}</button>` : '');
  const verbOf = d => d.status === 'review' ? 'Approve testimony' : d.status === 'second_review' ? '2nd approval · testimony'
    : d.status === 'approved' ? 'File testimony' : d.review_note ? 'Revise testimony' : 'Write testimony';
  const waitRow = ({ d, b, why, h }) => { const soon = h?.testimony_deadline && hrsLeft(h.testimony_deadline) < 48; return `
    <div class="prow wrow ${posCls(b)}${priCls(b)}" data-bill="${b.id}">
      ${draftActionBtn(b, d.committee)}
      <div class="pmain"><b class="verb">${verbOf(d)}</b> ${esc(billNum(b))} · ${esc(d.committee)}
        <div class="pdesc">${esc(blurb(b, 110))}</div>
        <div class="psmall">${esc(why)}${h ? ` · hearing ${fmtDT(h.scheduled_at)}${h.testimony_deadline ? (inWhen(h.testimony_deadline) === 'passed' ? ' · testimony deadline passed' : ` · testimony due <b${soon ? ' class="hot"' : ''}>${inWhen(h.testimony_deadline)}</b>`) : ''}` : ''}</div></div>
      <span class="dkav">${owners(b)[0] ? av(owners(b)[0]) : ''}</span>
    </div>`; };
  // One list: your workflow steps ("Your step") and unclaimed situations ("Needs someone"),
  // by day, your steps first within a day. Reading (chat, notices) lives in the Inbox.
  const dayKey = t => t === Infinity ? '9999' : hstDay(t);
  // One row, three parts: the clock, the ask as a plain sentence with one
  // line of context under it, and the one button that does it.
  const hn = b => `<b class="abill">${esc(billNum(b).replace(/^(\D+)/, '$1 '))}</b>${b.priority === 1 ? ' <span class="pri">P1</span>' : ''}`;
  const first = id => esc((advocate(id)?.full_name || 'a teammate').split(' ')[0]);
  const askOfDraft = ({ d, b }) => d.status === 'review' ? `Review and approve ${first(d.submitted_by)}’s ${esc(d.committee)} testimony on ${hn(b)}`
    : d.status === 'second_review' ? `Give the second approval on the ${esc(d.committee)} testimony for ${hn(b)}`
    : d.status === 'approved' ? `File the approved ${esc(d.committee)} testimony for ${hn(b)} at the Capitol`
    : d.review_note ? `Revise your ${esc(d.committee)} testimony on ${hn(b)} and send it back for review`
    : `Write the ${esc(d.committee)} testimony for ${hn(b)}, then submit it for review`;
  const askOfSit = ({ b, kind, h, st, dr }) => kind === 'attend' ? `Someone needs to attend the ${esc(h.committee)} hearing on ${hn(b)} <span class="awhere">${fmtDT(h.scheduled_at)}${h.room ? ', ' + esc(roomShort(h.room)) : ''}</span>`
    : kind === 'nodraft' ? `${hn(b)} has a ${esc(h.committee)} hearing but no testimony draft yet`
    : kind === 'stale' ? `Check the ${esc(h.committee)} testimony for ${hn(b)}: the bill changed to ${esc(b.current_version)}`
    : kind === 'ask' ? `Write what the public should say about ${hn(b)} before its hearing`
    : `Ask the ${esc(st.committee)} chair to schedule a hearing for ${hn(b)}`;
  const hearingLine = h => h ? `${esc(h.committee)} hearing ${fmtDT(h.scheduled_at)}${h.room ? ', ' + esc(roomShort(h.room)) : ''}` : '';
  const ctxOfSit = ({ kind, h, st, dr }) => kind === 'attend' ? ''
    : kind === 'nodraft' ? `${hearingLine(h)} · the draft is made from the notice within the hour; if it does not appear, tell Nate`
    : kind === 'stale' ? `${hearingLine(h)} · the draft was written for ${esc(dr.version || 'the introduced bill')}`
    : kind === 'ask' ? `${hearingLine(h)} · the public page shows only the official title`
    : `P1 with no hearing · it must be heard by ${fmtDate(st.deadline.date)} (${esc(st.deadline.label)})`;
  const clock = (t, until) => { if (!t || t === Infinity) return '<div class="awhen none"><b>—</b><span>no date</span></div>';
    const ms = t - now, h = Math.abs(ms) / 36e5, txt = h < 1 ? `${Math.max(1, Math.round(Math.abs(ms) / 6e4))}m` : h < 48 ? `${Math.round(h)}h` : `${Math.round(h / 24)}d`;
    return `<div class="awhen ${ms < 0 ? 'over' : h < 24 ? 'hot' : h < 72 ? 'warm' : ''}" title="${fmtDT(new Date(t).toISOString())}"><b>${txt}</b><span>${ms < 0 ? 'overdue' : 'until ' + until}</span></div>`; };
  const topic = b => { const t = blurb(b, 400).replace(/[.…]+$/, ''); if (t.length <= 80) return t; const c = t.slice(0, 80); return c.slice(0, c.lastIndexOf(' ')).replace(/[,;:]$/, '').replace(/\s+(a|an|the|of|to|for|and|or|in|on|as|by|with|that)$/i, '') + '…'; };
  const actRow = ({ mine, b, t, until, ask, ctx, note, btn, extra = '' }) => `
    <div class="prow arow ${mine ? 'mine' : 'open srow'} ${t && t !== Infinity && t - now < 864e5 ? 'urgent' : ''}" data-bill="${b.id}">
      ${clock(t, until)}
      <div class="amain"><div class="aask">${ask}</div>
        ${note ? `<div class="anote">“${esc(note)}”</div>` : ''}
        <div class="actx sdesc">${esc(topic(b))}</div></div>
      <div class="abtn">${btn}</div>
    </div>`;
  const merged = [...waitingMine.map(x => ({ mine: true, t: x.t, pri: x.b.priority || 9, html: actRow({ mine: true, b: x.b, t: x.t, until: x.h?.testimony_deadline ? 'it’s due' : 'the hearing',
                      ask: askOfDraft(x), note: x.d.status === 'draft' ? x.d.review_note : '', ctx: hearingLine(x.h), btn: draftActionBtn(x.b, x.d.committee) }) })),
                  ...situations.map(x => ({ mine: false, t: x.t, pri: x.b.priority || 9, html: actRow({ mine: false, b: x.b, t: x.t, until: x.kind === 'attend' || x.kind === 'ask' ? 'the hearing' : x.kind === 'chair' ? 'the deadline' : 'it’s due',
                      ask: askOfSit(x), ctx: ctxOfSit(x), btn: x.btn }) }))]
    .sort((x, y) => dayKey(x.t).localeCompare(dayKey(y.t)) || (y.mine - x.mine) || x.pri - y.pri || x.t - y.t);
  // Two columns: what is yours, and what is open to anyone. Each shows five
  // rows, except that anything overdue or due inside 24 hours is never hidden.
  const DO_CAP = 5, urgentRow = x => x.t !== Infinity && x.t - now < 864e5;
  const byTime = (x, y) => dayKey(x.t).localeCompare(dayKey(y.t)) || x.pri - y.pri || x.t - y.t;
  const colHtml = (key, items, empty) => { const more = (S.boardMore || {})[key]; let room = Math.max(0, DO_CAP - items.filter(urgentRow).length);
    const shown = more ? items : items.filter(x => urgentRow(x) || room-- > 0);
    return items.length ? shown.map(x => x.html).join('') + (items.length > shown.length || more && items.length > DO_CAP ? `<button class="pempty boardmore" data-boardmore="${key}">${more ? 'Show fewer' : `Show all ${items.length} · ${items.length - shown.length} more`}</button>` : '') : `<div class="pempty">${empty}</div>`; };
  // Admins: action alerts waiting for a second pair of eyes are steps too.
  for (const a of alertsToReview()) merged.push({ mine: true, t: Infinity, pri: 0, html: `<div class="prow arow mine" data-alertopen="${a.id}"><div class="awhen none"><b>✉</b><span>to approve</span></div><div class="amain"><div class="aask">Approve ${esc(advocate(a.author_id)?.full_name?.split(' ')[0] || 'a teammate')}’s action alert to the followers of <b class="abill">${esc(alertTarget(a))}</b></div><div class="actx">“${esc(a.subject)}”</div></div><div class="abtn"><button class="btn sm">Review</button></div></div>` });
  for (const f of (S.followups || []).filter(f => !f.done_at && f.advocate_id === S.me?.id)) { const p = f.person || personById(f.person_id); if (!p) continue; const t = f.due ? new Date(f.due + 'T17:00:00-10:00').getTime() : Infinity;
    merged.push({ mine: true, t, pri: 1, html: `<div class="prow arow mine ${t !== Infinity && t - now < 864e5 ? 'urgent' : ''}" data-personopen="${p.id}">${clock(t, 'to do')}<div class="amain"><div class="aask">${esc(f.what)} · <b class="abill">${esc(personName(p))}</b></div><div class="actx">follow-up${p.phone ? ` · ${esc(p.phone)}` : ''} · ${esc(p.email)}</div></div><div class="abtn"><button class="btn sm">Open</button></div></div>` }); }
  const mineItems = merged.filter(x => x.mine).sort(byTime), openItems = merged.filter(x => !x.mine).sort(byTime);
  const waitingHtml = `<div class="actlist">
      <div class="acth">${subjectName} <span class="cnt">${mineItems.length}</span></div>${colHtml('mine', mineItems, 'Nothing is waiting on you. 🤙 Steps land here on their own: a draft is created about an hour after the Capitol posts a hearing notice, then it moves through review, approval and filing.')}
      <details class="actopen" id="fold-actopen" ${(S.folds ??= loadFolds()).actopen ? 'open' : ''}><summary class="acth open">Open to anyone <span class="cnt">${openItems.length}</span><small>anyone can take these</small></summary>${colHtml('open', openItems, 'Nothing unclaimed right now. Things that anyone can pick up appear here: a bill with no draft, a draft written for an older version, a P1 stuck without a hearing, a hearing with no public ask.')}</details>
      ${waitingOthers.length ? `<details class="actopen actothers" id="fold-actothers" ${(S.folds || {}).actothers ? 'open' : ''}><summary class="acth open">Waiting on others <span class="cnt">${waitingOthers.length}</span><small>the team’s open testimony steps</small></summary>${waitingOthers.slice(0, 12).map(waitRow).join('')}${waitingOthers.length > 12 ? `<div class="pempty">…and ${waitingOthers.length - 12} more</div>` : ''}</details>` : ''}
    </div>`;

  // ---------- this week: each bill once ----------
  const hUp = S.hearings.filter(h => ids.has(h.bill_id) && new Date(h.scheduled_at) > new Date())
    .sort((a,b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const due = hUp.filter(h => h.testimony_deadline && new Date(h.testimony_deadline) - now < 48*3600e3);
  // The calendar can page through weeks; the stats and "hearings this week" stay on the current one.
  const wkOff = S.weekOffset || 0;
  const mondayOf = t => { const d = new Date(hstDay(t) + 'T12:00:00-10:00'); const dow = (d.getUTCDay() + 6) % 7; return t - dow * 864e5; };
  // Every page is a calendar week (Mon–Sun), including the current one; earlier
  // days of this week stay visible, dimmed, so paging back and forward never skips a day.
  const wkStart = mondayOf(now + wkOff * 7 * 864e5), wkEnd = wkStart + 7 * 864e5;
  const inWindow = S.hearings.filter(h => ids.has(h.bill_id) && h.status !== 'cancelled' &&
      new Date(h.scheduled_at) >= new Date(hstDay(wkStart) + 'T00:00:00-10:00') && new Date(h.scheduled_at) < new Date(hstDay(wkEnd) + 'T00:00:00-10:00'))
    .sort((a,b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const weekByBill = new Map();
  for (const h of inWindow) if (!weekByBill.has(h.bill_id)) weekByBill.set(h.bill_id, h);
  const week = [...weekByBill.values()].sort((a,b) =>
    (a.testimony_deadline || a.scheduled_at).localeCompare(b.testimony_deadline || b.scheduled_at));
  const isNew = h => h.notice_posted_at && new Date(h.notice_posted_at).getTime() > S.sinceVisit;
  // Calendar layout: seven day blocks starting today (or the paged week), hearings under each.
  const dayLabel = iso => new Date(iso + 'T12:00:00-10:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'Pacific/Honolulu' });
  const all7 = [...Array(7)].map((_, i) => hstDay(wkStart + i * 864e5));
  const isWeekend = d => [0, 6].includes(new Date(d + 'T12:00:00-10:00').getDay());
  // Weekdays always; a weekend day only when something is actually scheduled on it.
  const days7 = all7.filter(d => !isWeekend(d) || week.some(h => hstDay(h.scheduled_at) === d));
  const weekRow = h => { const b = bill(h.bill_id); if (!b) return '';
    const dueSoon = h.testimony_deadline && hrsLeft(h.testimony_deadline) < 48;
    const past = h.testimony_deadline && new Date(h.testimony_deadline) < now;
    return `
    <div class="prow calrow ${posCls(b)}${priCls(b)}" data-bill="${b.id}">
      <span class="caltime">${new Date(h.scheduled_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Pacific/Honolulu' })}<span class="calwho">${owners(b)[0] ? av(owners(b)[0], 'avatar sm') : ''}</span></span>
      <div class="pmain"><div class="calhead"><b>${esc(billNum(b))}</b> <span class="cm">${esc(h.committee)} · ${esc(clean(h.room))}</span></div>
        <div class="calstatus">${draftChipBase(b)}${h.testimony_deadline ? (past ? '<span class="muted">testimony deadline passed</span>' : `<span>testimony due <b${dueSoon ? ' class="hot"' : ''}>${inWhen(h.testimony_deadline)}</b></span>`) : ''}</div></div>
    </div>`; };
  const clean = r => (r || 'room TBD').replace(/\s*via videoconference/i, '').replace(/^Conference Room\s+/i, 'Rm ');
  const railParts = iso => { const dt = new Date(iso + 'T12:00:00-10:00');
    return [dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Pacific/Honolulu' }), dt.getDate()]; };
  const weekHtml = (week.length || wkOff !== 0) ? `<div class="calweek" style="--ndays:${days7.length}">` + days7.map((d, i) => {
    const hs = week.filter(h => hstDay(h.scheduled_at) === d).sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at));
    const [dow, dom] = railParts(d);
    const isToday = d === hstDay(now), isPast = d < hstDay(now);
    return `<div class="calday${hs.length ? '' : ' nohear'}${isToday ? ' today' : ''}${isPast ? ' past' : ''}">
      <div class="calrail"><span class="dow">${dow}</span><span class="dom">${dom}</span>${isToday ? '<span class="tod">today</span>' : ''}${hs.length ? `<span class="cnt">${hs.length}</span>` : ''}</div>
      <div class="calbody">${hs.length ? hs.map(weekRow).join('') : '<div class="calnone">no hearings</div>'}</div></div>`; }).join('') + `</div>` : '';

  // ---------- recent hearings: what the committee did ----------
  const recentH = S.hearings.filter(h => ids.has(h.bill_id) && h.status !== 'cancelled' && new Date(h.scheduled_at) <= now && new Date(h.scheduled_at) > now - 7 * 864e5)
    .sort((x, y) => y.scheduled_at.localeCompare(x.scheduled_at));
  const recentHearingsHtml = recentH.length ? panel('pf-outcomes', '🏛 Recent hearings', 'what the committee did', recentH.slice(0, 10).map(h => { const b = bill(h.bill_id); const o = S.outcomes?.[h.id]; return `
      <div class="prow ${posCls(b)}" data-bill="${b.id}">
        <div class="pmain"><b>${esc(billNum(b))}</b> · ${esc(h.committee)} · ${fmtDT(h.scheduled_at)} ${o?.outcome ? `<span class="chipx ${OUTCOME_CLS[o.outcome] || 'c-gray'}">${OUTCOME_LABEL[o.outcome] || o.outcome}</span>` : '<span class="chipx c-gray">no report yet</span>'}
          <div class="psmall">${esc(o?.report ? o.report.slice(0, 110) : blurb(b, 90))}</div></div>
        ${owners(b)[0] ? av(owners(b)[0]) : ''}</div>`; }).join(''), '') : '';


  const board = pfBoard(list);

  const moved = list.filter(b => b.last_action_date && (now - new Date(b.last_action_date)) < 7*day);

  // Progress: testimony marked filed today, by anyone.
  const todayHst = hstDay(now);
  const filedToday = Object.values(S.drafts).flat().filter(d => d.status === 'filed' && d.filed_at && hstDay(d.filed_at) === todayHst).length;
  const due24 = merged.filter(urgentRow).length, overdue = merged.filter(x => x.t !== Infinity && x.t < now).length;
  const waitHead = `<div class="shead"><span class="bsumtitle">🎯 Action needed</span>
      <span class="bsum">
        <span class="bstat you"><b>${mineItems.length}</b><span>${subjectIsMe ? 'yours' : subjectName.toLowerCase()}<small>${subjectIsMe ? 'waiting on you' : 'waiting on ' + esc((subject.full_name || '').split(' ')[0])}</small></span></span>
        <span class="bstat any"><b>${openItems.length}</b><span>open to anyone<small>unclaimed</small></span></span>
        <span class="bstat dl ${due24 ? 'soon' : ''}"><b>${due24}</b><span>due in 24h<small>${overdue ? `${overdue} overdue` : 'none overdue'}</small></span></span>
        <span class="bstat done"><b>${filedToday}</b><span>filed today<small>by anyone</small></span></span>
      </span></div>`;
  const waitPanel = `<div class="panel sec-wait" id="pf-wait">${waitHead}${waitingHtml}</div>`;
  // Layout adapts: a short feed sits under the checklist instead of beside it.
  const stacked = false;
  const foldable = (id, title, count, inner, openByDefault, always = false) => !mobile && !always ? inner : `
    <details class="fold" id="fold-${id}" ${(S.folds ??= loadFolds())[id] ?? openByDefault ? 'open' : ''}>
      <summary><span>${title}</span>${count === '' ? '' : `<span class="chipx c-gray">${count}</span>`}</summary>${inner}</details>`;
  const legend = `<span class="legend"><i class="sw s"></i>support <i class="sw o"></i>oppose <i class="sw n"></i>comments</span>`;
  const wkLabel = wkOff === 0 ? 'This week' : wkOff === 1 ? 'Next week' : wkOff === -1 ? 'Last week'
    : 'Week of ' + new Date(hstDay(wkStart) + 'T12:00:00-10:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'Pacific/Honolulu' });
  const calNav = `<span class="calnav"><button data-week="-1" title="Previous week">‹</button>${wkOff ? '<button data-week="0">Today</button>' : ''}<button data-week="1" title="Next week">›</button></span>`;
  const calPanel = panel('pf-week', `◷ ${wkLabel} ${calNav}`, `${week.length} hearing${week.length === 1 ? '' : 's'}${(n => n ? ` · ${n} testimony due within 48 hours` : '')(hUp.filter(h => h.testimony_deadline && new Date(h.testimony_deadline) > now && new Date(h.testimony_deadline) - now < 48 * 36e5).length)}`, weekHtml,
      SESSION_OVER ? 'Session is over — hearings return when the next session convenes.' : 'No hearings on these bills this week. Hearings appear here as soon as the Capitol posts a notice, usually two days ahead; the draft and the Slack alert follow within the hour.');
  // The header names the deadline these bills are racing, by Staff v2's rule (sessionClock in staff/model.js): the first
  // one ahead that any of them must meet, else the next on the calendar. currentDeadline() named the budget bills' own
  // decking for every bill, so on 16 March it said "Budget decking today" while the board said Second triple filing (F7-3).
  const cur = SESSION_OVER ? null : (ahead => ahead.find(g => g.racing.length) || ahead[0] || null)(sessionGates(list).filter(g => !g.past));
  const dlDays = cur ? Math.max(0, Math.floor((new Date(cur.date + 'T23:59:59-10:00') - now) / 864e5)) : null;
  const openWeeks = (() => { const c = (DEADLINES.introduced || [])[0]; if (!c) return false; const cut = new Date(c[1] + 'T23:59:59-10:00').getTime(); return now > cut - 18 * 864e5 && now < cut + 3 * 864e5; })();
  if (openWeeks && !S.triageCounts && !S.triageCountsLoading) { S.triageCountsLoading = true; DB.triageCounts().then(c => { S.triageCounts = c; rerenderKeep(); }).catch(() => {}); }
  const banner = openWeeks ? `<div class="openbanner"><span><b>Opening weeks.</b> ${S.triageCounts ? `${S.triageCounts.introduced} bills introduced · <b>${S.triageCounts.undecided}</b> waiting for a decision · ${S.triageCounts.suggested} suggested · ${S.triageCounts.tracked} tracked` : 'Every new bill needs one decision: track it or skip it.'}</span><button class="btn sm" data-view="add">Open New bills</button></div>` : '';
  const todayHearings = S.hearings.filter(h => ids.has(h.bill_id) && h.status !== 'cancelled' && hstDay(h.scheduled_at) === hstDay(now)).sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at));
  const dueToday = hUp.filter(h => h.testimony_deadline && hstDay(h.testimony_deadline) === hstDay(now) && new Date(h.testimony_deadline) > now);
  const todayStrip = mobile && (todayHearings.length || dueToday.length) ? `<div class="todaystrip"><div class="th"><b>Today</b> · ${todayHearings.length} hearing${todayHearings.length === 1 ? '' : 's'}${dueToday.length ? ` · <span class="hot">${dueToday.length} testimony due</span>` : ''}</div>
      ${todayHearings.map(h => { const b = bill(h.bill_id); if (!b) return ''; const att = attendees(h); return `<div class="trow2" data-bill="${b.id}"><span class="tt">${new Date(h.scheduled_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Pacific/Honolulu' })}</span><span class="tb"><b>${esc(billNum(b))}</b> ${esc(h.committee)} · ${esc(roomShort(h.room))}${att.length ? ` · ${att.map(a => esc(a.initials)).join('/')} attending` : ATTEND_ASKS ? ' · <span class="hot">no one attending</span>' : ''}</span></div>`; }).join('')}
      ${dueToday.filter(h => !todayHearings.includes(h)).map(h => { const b = bill(h.bill_id); if (!b) return ''; return `<div class="trow2" data-bill="${b.id}"><span class="tt">${new Date(h.testimony_deadline).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Pacific/Honolulu' })}</span><span class="tb"><b>${esc(billNum(b))}</b> testimony due · ${esc(h.committee)} hearing tomorrow</span></div>`; }).join('')}
    </div>` : '';
  const stripShort = `${list.length} bill${list.length === 1 ? '' : 's'}${filterCount() ? ' match the filters' : ''}`;
  const nextDl = cur ? ` · next deadline: <b>${esc(cur.name)}</b> ${dlDays <= 0 ? 'today' : `in ${dlDays} day${dlDays === 1 ? '' : 's'}`}` : '';
  return head(dashTitle(), `${today} · ${stripShort}${nextDl}`) + firstRunHTML() + banner + todayStrip + `
    <div class="dash home">
      <div>${waitPanel}</div>
      ${recentHearingsHtml ? `<div>${recentHearingsHtml}</div>` : ''}
    </div>
    <div class="calwrap">${foldable('week', '◷ ' + wkLabel + ' ' + calNav, week.length, calPanel, false)}</div>
    ${board.html ? foldable('board', `<span class="bsumtitle">Where every bill stands</span><span class="foldsub">${board.a.length} need a hearing · ${board.b.length} scheduled · ${board.c.length} through committee</span>`, '', board.simpleHtml, false, true) : ''}
`;
}

// Bills > Did not advance (moved off the home page, 9/18): the bills that missed a deadline, were deferred or failed
// a vote this session, with why each one stopped. Follows the scope and filters like Tracked bills.
function renderDead(list) {
  const dead = list.filter(b => diedish(b)).sort((x, y) => (x.priority || 9) - (y.priority || 9) || x.bill_number.localeCompare(y.bill_number));
  return `<div class="dashhead"><h1>Did not advance</h1><span class="sub">${dead.length} bill${dead.length === 1 ? '' : 's'} stopped this session, and why</span></div>
    <div class="deadwrap"><div class="panel dead">${dead.length ? dead.map(b => `<div class="prow ${posCls(b)}" data-bill="${b.id}"><div class="pmain"><b>${esc(billNum(b))}</b> ${b.priority ? `<span class="pri">P${b.priority}</span>` : ''} <span class="chipx c-gray">${esc(b.died_at_stage ? (STAGE_LABEL[b.died_at_stage] || b.died_at_stage) : STAGE_LABEL[effStage(b)] || '')}</span><div class="pdesc">${esc(blurb(b, 120))}</div><div class="psmall">${whyDead(b)}</div></div>${owners(b)[0] ? av(owners(b)[0], 'avatar sm') : ''}</div>`).join('') : '<div class="pempty">No bill in this view has stopped. 🤙</div>'}</div></div>`;
}
function cell(b, c) {
  switch (c) {
    case 'sel': return `<td class="selcell"><input type="checkbox" data-selb="${b.id}" ${S.selected.has(b.id)?'checked':''}></td>`;
    case 'bill': return `<td><div class="bno">${esc(b.bill_number.replace(/^(\D+)/,'$1 '))}</div>
      <div class="bti">${`<span class="btt">${esc(b.nickname || b.public_summary || titleCaseSmart(b.title || ''))}</span>`}<div class="bsub">${esc(b.committee||'')}${b.referrals?.length?' · '+esc(b.referrals.join(', ')):''}</div></div></td>`;
    case 'status': return `<td>${statusChip(b)}</td>`;
    case 'coal': return `<td style="font-size:11.5px;color:var(--muted)">${(S.billCampaigns[b.id]||[])
      .map(cid => esc(S.campaigns.find(x=>x.id===cid)?.name||'')).join(', ')}</td>`;
    case 'owner': if (!S.tableEdit) { const o = advocate((S.assignments[b.id] || [])[0]); return `<td class="plain">${o ? esc(o.full_name) : '<span class="muted">—</span>'}</td>`; }
      return `<td><select data-own="${b.id}"><option value="">—</option>
      ${S.advocates.map(a=>`<option value="${a.id}" ${(S.assignments[b.id]||[])[0]===a.id?'selected':''}>${esc(a.full_name)}</option>`).join('')}</select></td>`;
    case 'position': if (!S.tableEdit) return `<td class="plain">${b.position ? `<span class="chipx ${POS_CLS[b.position] || 'c-gray'}">${esc(POSITIONS.find(p => p[0] === b.position)?.[1] || b.position)}</span>` : '<span class="muted">—</span>'}</td>`;
      return `<td><select data-pos="${b.id}">
      ${POSITIONS.map(([v,l])=>`<option value="${v}" ${(b.position||'')===v?'selected':''}>${l}</option>`).join('')}</select></td>`;
    // Read only, in edit mode too: the priority follows the position (R-175, Nate 10/5).
    case 'pri': return `<td class="plain" title="Follows the position">${b.priority ? `P${b.priority}` : '<span class="muted">—</span>'}</td>`;
    case 'last': return `<td class="lastc" style="font-size:12px;max-width:220px"><span class="lat"${` title="${esc(b.last_action || '')}"`}>${esc(b.last_action||'—')}</span>
      <div class="bsub">${fmtDate(b.last_action_date,{year:'2-digit'})}</div></td>`;
    case 'pulse': return `<td>${pulseCell(b)}</td>`;
  }
}
function billTable(list, cols) {
  const heads = { sel:['',''], bill:['bill_number','Bill / title'], status:['stage','Status'],
    coal:['','Coalitions'], owner:['owner','Owner'], position:['position','Position'],
    pri:['priority','Pri'], last:['last_action_date','Last action'], pulse:['pulse','Team pulse'] };
  if (!list.length) return `<div class="empty">No bills match these filters.</div>`;
  const allSel = list.length && list.every(b => S.selected.has(b.id));
  return `<div class="tablewrap"><table class="bills">
    <thead><tr>${cols.map(c => c === 'sel'
      ? `<th class="selcell"><input type="checkbox" id="selall" ${allSel?'checked':''} title="Select all shown"></th>`
      : `<th data-sort="${heads[c][0]}">${heads[c][1]}
      ${S.sort[0]===heads[c][0] ? (S.sort[1]>0?'▲':'▼') : ''}</th>`).join('')}</tr></thead>
    <tbody>${list.map(b => `<tr data-bill="${b.id}">${cols.map(c => cell(b, c)).join('')}</tr>`).join('')}</tbody></table></div>`;
}


function bulkBar() {
  const n = S.selected.size;
  if (!n) return '';
  // The selection survives filter changes, so a bulk action can reach bills
  // that scrolled out of view three filters ago. Rather than silently
  // dropping them (losing work) or silently writing them (the hazard), say
  // so and offer one click to trim.
  const vis = new Set(visibleBills().map(b => b.id));
  const hidden = [...S.selected].filter(id => !vis.has(id)).length;
  return `<div class="bulkbar">
    <b>${n} selected</b>
    <select id="bk-pos"><option value="">Set position…</option>
      ${POSITIONS.slice(1).map(([v,l]) => `<option value="${v}">${l}</option>`).join('')}</select>
    <select id="bk-own"><option value="">Assign owner…</option>
      ${S.advocates.map(a => `<option value="${a.id}">${esc(a.full_name)}</option>`).join('')}
      <option value="__none">Unassign</option></select>
    <select id="bk-camp"><option value="">Add to coalition…</option>
      ${S.campaigns.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
    ${(S.lists || []).length ? `<select id="bk-list"><option value="">Add to a list…</option>${S.lists.map(l => `<option value="${l.id}">${esc(l.title)}</option>`).join('')}</select>` : ''}
    <button class="clear" id="bk-clear">Clear selection</button>
  </div>` + (hidden ? `<div class="bulkwarn">
    <span><b>${hidden}</b> of these ${hidden === 1 ? 'is' : 'are'} hidden by the current
    filters. Bulk actions will still apply to all ${n}.</span>
    <button id="bk-trim">Limit to the ${n - hidden} shown</button>
  </div>` : '');
}
function renderTable(list) {
  const q = (S.q || '').trim();
  // Say out loud that a search is narrowing the table, and offer the way out when the scope is what hides the match.
  const elsewhere = q && S.owner !== 'all' ? (() => { const keep = S.owner; S.owner = 'all'; const n = barBase().filter(b => passes(b)).length; S.owner = keep; return n; })() : 0;
  const banner = q ? `<div class="qbanner">Showing bills that match <b>“${esc(q)}”</b> · ${list.length} found${elsewhere > list.length ? ` here, ${elsewhere} under Everyone <button class="linkbtn" data-scopeall="1">show everyone</button>` : ''} <button class="linkbtn qclear">clear the search</button></div>` : '';
  if (q && !list.length) return banner + `<div class="empty">Nothing ${S.owner === 'me' ? 'of yours' : S.owner === 'all' ? 'on the tracker' : 'of theirs'} matches “${esc(q)}”.${elsewhere ? ' It is there under Everyone.' : ' Bills that are not tracked yet are under New bills.'}</div>`;
  return `<div class="dashhead"><h1>Tracked bills</h1><span class="sub">${list.length} bill${list.length === 1 ? '' : 's'}${filterCount() ? ' match the filters' : ''}</span></div>` + banner + bulkBar() + billTable(list, ['sel','bill','owner','status','position','pri','last','pulse']);
}

// ---------------- Desk view ----------------
// Mini 9-square rail showing this bill's progress through key stages.
// Squares: done=teal, current=gold (dead=red), future=light gray.
const DK_RAIL_STAGES = ['introduced','first_lateral','first_decking','first_crossover',
  'second_lateral','second_decking','second_crossover','governor','enacted'];
const DK_RAIL_IDX = { introduced:0, first_triple:1, first_lateral:1, first_decking:2,
  first_crossover:3, second_triple:4, second_lateral:4, second_decking:5,
  second_crossover:6, conference:6, governor:7, enacted:8, vetoed:7, dead:null };
// The rail a bill actually walks: a triple-referred bill gets its Triple stop
// in that chamber (racing the Triple Filing date) before Lateral.
const railFor = b => { const r = ['introduced']; if ((b.origin_stops || 0) >= 3) r.push('first_triple');
  r.push('first_lateral', 'first_decking', 'first_crossover'); if ((b.second_stops || 0) >= 3) r.push('second_triple');
  r.push('second_lateral', 'second_decking', 'second_crossover', 'governor', 'enacted'); return r; };
const railIdx = (b, rail) => { let st = effStage(b);
  if (st === 'dead' && b.died_at_stage) st = b.died_at_stage;
  // Died before its first hearing: it was racing the Triple (or Lateral) date, so mark that stop.
  if (diedish(b) && st === 'introduced') st = rail.includes('first_triple') ? 'first_triple' : 'first_lateral';
  const alias = { conference: 'second_crossover', vetoed: 'governor', ballot: 'governor', dead: 'introduced', first_triple: 'first_lateral', second_triple: 'second_lateral',
    first_floor: 'first_crossover', second_floor: 'second_crossover' };
  if (!rail.includes(st)) st = alias[st] || 'introduced';
  return Math.max(0, rail.indexOf(st)); };
function dkRail(b) {
  const dead = diedish(b);
  const DK_RAIL_STAGES = railFor(b); const idx = railIdx(b, DK_RAIL_STAGES);
  const sq = (i) => {
    const cls = i < idx ? '#0E7C86' : (i === idx && !dead) ? '#C9A227' : (i === idx && dead) ? '#C2483B' : '#D7E0E4';
    return `<span style="display:inline-block;width:7px;height:7px;border-radius:1px;background:${cls};margin:0 1px"></span>`;
  };
  return `<span style="white-space:nowrap">${DK_RAIL_STAGES.map((_,i) => sq(i)).join('')}</span>`;
}
// Stage groups for the distribution bar
const DK_COMMITTEE = ['introduced','first_triple','first_lateral','first_decking',
  'second_triple','second_lateral','second_decking'];
const DK_CROSSED = ['first_crossover','second_crossover','conference'];
// True outcome of a bill, independent of the off-season blanket in diedish().
// Between sessions diedish() calls almost everything dead, which is right for
// the Cards view but useless here - the Desk needs to tell "the Governor
// vetoed it" apart from "it quietly never got a hearing".
const dkOutcome = b => {
  const st = effStage(b);
  if (st === 'enacted') return 'law';
  if (st === 'vetoed') return 'vetoed';
  if (st === 'governor') return 'governor';
  if (st === 'dead' || /deferred|failed to pass/i.test(b.last_action || '')) return 'died';
  return null;                       // still somewhere in the process
};
const DK_CAP = 10;                   // rows per band before "+N more"

// One row. Shared by every band in both season modes.
// Grid, not flex: each cell gets a fixed track so rows line up as columns.
// Under flex the title absorbed all slack, which pushed the rail and avatar
// to the far edge on wide screens and left `extra` at a different horizontal
// position in every band. Every cell is emitted even when empty — a missing
// cell shifts everything after it out of alignment.
function dkRow(b, extra = '') {
  const d = daysAgo(S.pulse[b.id]?.last_team_touch);
  const dot = d == null ? 'd-n' : d <= 3 ? 'd-g' : d <= 7 ? 'd-a' : 'd-r';
  const o = owners(b)[0];
  return `<div class="prow dkrow" data-bill="${b.id}">
    <span class="dksel"><input type="checkbox" data-selb="${b.id}" ${S.selected.has(b.id) ? 'checked' : ''} onclick="event.stopPropagation()"></span>
    <span class="dkid"><span class="bno">${esc(b.bill_number)}</span>${
      b.priority ? `<span class="chipx c-gray dkpri">P${b.priority}</span>` : ''}</span>
    <span class="dkt">${esc(b.title || '')}${draftChip(b)}</span>
    <span class="dkx">${extra}</span>
    <span class="dkrail">${dkRail(b)}</span>
    <span class="dkav">${o ? av(o) : ''}</span>
    <span class="pulse dkpulse" title="last team touch"><span class="dot ${dot}"></span></span>
  </div>`;
}
// A titled group of rows, capped, with an overflow line. Renders nothing when empty.
function dkBand(icon, title, sub, rows, rowFn) {
  if (!rows.length) return '';
  const shown = rows.slice(0, DK_CAP);
  return `<div class="panel" style="margin-bottom:8px">
    <div class="ph"><span>${icon} ${title}</span><span class="psub">${sub} · ${rows.length}</span></div>
    ${shown.map(rowFn || (b => dkRow(b))).join('')}
    ${rows.length > DK_CAP ? `<div class="pempty">…and ${rows.length - DK_CAP} more — see Table view</div>` : ''}
  </div>`;
}


// ---------------- Cards view (advocacy print) ----------------
let SESSION_OVER = DEMO ? false : true;   // set from the calendar at load: over once sine die has passed
// Official session calendar (LRB, 2026). One place to update each December.
// The sandbox uses the same calendar, frozen at DEMO_ASOF.
let DEADLINES = {   // fallback only; the real calendar comes from session_deadlines
  introduced:       [['Intro cutoff','2026-01-28']],
  first_triple:     [['Triple filing','2026-02-11']],
  first_lateral:    [['Lateral','2026-02-20']],
  first_decking:    [['Decking','2026-03-06']],
  first_crossover:  [['Crossover','2026-03-12']],
  second_triple:    [['Triple filing','2026-03-19']],
  second_lateral:   [['Lateral','2026-03-30']],
  second_decking:   [['Decking','2026-04-10']],
  second_crossover: [['Cross back','2026-04-16']],
  conference:       [['Final decking','2026-04-29'],['Fiscal','2026-05-01']],
  governor:         [['Sine die','2026-05-08']],
};
// The calendar lives in session_deadlines (one row per deadline; JANUARY.md).
// Maps the table's keys onto the phase buckets the app uses. Session year =
// the latest year in the table; the session is over once sine die has passed.
// Legislative day: the Legislature numbers only the days the chambers convene.
// session_calendar holds opening day, sine die and the weekdays that do not
// count (recess, holidays, closures). Null when the year has no calendar or
// today is outside the session, so a wrong number is never shown.
function legislativeDay(at = Date.now()) {
  const cal = (S.sessionCal || []).find(c => c.session_year === SESSION_YEAR); if (!cal || !cal.opening_day) return null;
  const off = new Set((cal.off_days || []).map(d => String(d).slice(0, 10)));
  const today = hstDayOf(at), end = cal.sine_die ? String(cal.sine_die).slice(0, 10) : null;
  if (today < String(cal.opening_day).slice(0, 10) || (end && today > end)) return null;
  let n = 0, total = 0, isDay = false;
  for (let d = new Date(String(cal.opening_day).slice(0, 10) + 'T12:00:00-10:00'); ; d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().slice(0, 10); if (end ? k > end : total > 80) break;
    const dow = new Date(k + 'T12:00:00-10:00').getUTCDay(); const counts = dow !== 0 && dow !== 6 && !off.has(k);
    if (counts) { total++; if (k <= today) n++; if (k === today) isDay = true; }
    if (!end && total >= 60) break;
  }
  return { day: n, of: total, today: isDay, text: isDay ? `Legislative day ${n} of ${total}` : `Recess · ${n} of ${total} legislative days done` };
}
const hstDayOf = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' });
function applySessionDeadlines(rows) {
  if (!rows || !rows.length) return;
  // A session becomes the current one eight days before it opens (the third Wednesday of January; 2027: 12 Jan), so its dates can be
  // loaded early (R-012). The database's current_session_year() has the same rule.
  const begun = y => Date.now() >= Date.UTC(y, 0, 7 + (3 - new Date(Date.UTC(y, 0, 1)).getUTCDay() + 7) % 7, 10);
  const all = rows.map(r => r.session_year), yr = Math.max(...(all.some(begun) ? all.filter(begun) : all));
  const mine = rows.filter(r => r.session_year === yr).sort((a, b) => a.deadline_date.localeCompare(b.deadline_date));
  const bucket = { intro_cutoff: 'introduced', final_decking: 'conference', fiscal: 'conference', sine_die: 'governor' };
  const dl = {};
  for (const r of mine) { const k = bucket[r.key] || r.key; (dl[k] ??= []).push([r.label, String(r.deadline_date).slice(0, 10)]); }
  if (Object.keys(dl).length >= 8) { DEADLINES = dl; SESSION_YEAR = yr; }
  const sine = mine.find(r => r.key === 'sine_die');
  SESSION_OVER = DEMO ? false : !!sine && Date.now() > new Date(sine.deadline_date + 'T23:59:59-10:00').getTime() + 864e5;
}
// Dying-quietly radar: committee stages where "no hearing scheduled" is the
// death signal, and the deadline each stage races. Bills still at Introduced
// race the lateral (or triple, if 3X) filing date.
const RADAR_DAYS = 14;
const RADAR_STAGES = ['introduced','first_triple','first_lateral','first_decking',
                      'second_triple','second_lateral','second_decking'];
// The referral path, one line per chamber, with the current stop marked.
// bills.referrals holds both chambers' committees in order; origin_stops
// says how many belong to the chamber the bill started in.
function referralPath(b) {
  const refs = b.referrals || []; if (!refs.length) return '—';
  const n = Math.min(b.origin_stops || refs.length, refs.length);
  const st = stopOf(b), origin = b.chamber || (b.bill_number?.startsWith('S') ? 'S' : 'H'), otherCh = origin === 'H' ? 'S' : 'H';
  // A dead bill stopped at the stop its death stage names: triple = first, decking = last, lateral = in between.
  const ds = st.phase === 'dead' ? (b.died_at_stage || '') : '';
  const deadLeg = /^first|^introduced/.test(ds) ? 'first' : /^second/.test(ds) ? 'second' : null;
  const deadIdx = list => /triple|introduced/.test(ds) ? 0 : /decking/.test(ds) ? list.length - 1 : list.length <= 2 ? 0 : 1;
  const line = (ch, list, leg) => list.length ? `<span class="refline"><span class="refch">${CHAMBER_NAME[ch]}</span>${list.map((c, i) => {
      if (ds) { const di = deadLeg === leg ? deadIdx(list) : -1; const cls = deadLeg === leg ? (i === di ? 'dead' : i < di ? 'past' : '') : (leg === 'first' && deadLeg === 'second' ? 'past' : ''); return `<span class="refstop ${cls}">${esc(c)}</span>`; }
      const here = st.leg === leg && st.phase === 'committee' && st.stop === i + 1;
      const past = st.leg !== leg ? (leg === 'first') : (st.phase !== 'committee' || st.stop > i + 1);
      return gl(esc(c), glossCommittee(c), `refstop ${here ? 'here' : past ? 'past' : ''}`); }).join('<span class="refarrow">→</span>')}</span>` : '';
  const second = refs.slice(n);
  return line(origin, refs.slice(0, n), 'first') + (second.length ? line(otherCh, second, 'second') : (st.leg === 'second' && st.phase === 'committee' ? `<span class="refline"><span class="refch">${CHAMBER_NAME[otherCh]}</span><span class="refstop muted">awaiting referral</span></span>` : ''));
}
// Where the bill stands (stops.js): leg, committee, position, deadline, hearing, board column.
function stopOf(b) {
  return billStop(b, { stage: effStage(b), hearings: S.hearings.filter(h => h.bill_id === b.id), outcomes: S.outcomes || {},
    deadlineFor: key => { const last = key === 'final_decking' ? (DEADLINES.conference || [])[0] : (DEADLINES[key] || []).slice(-1)[0]; return last ? { label: last[0], date: last[1] } : null; } });
}
// At risk: a live bill the team has a position on, sitting in committee with
// no hearing on the books, whose deadline is RISK_DAYS away or less.
const RISK_DAYS = 7;
const ATTEND_ASKS = false;   // "Someone needs to attend" rows in Action needed
function riskOf(b) {
  if (SESSION_OVER || b.position === 'monitor' || diedish(b)) return null;
  const st = stopOf(b);
  return st.column === 'a' && st.deadline && !st.deadline.missed && st.deadline.days <= RISK_DAYS ? st : null;
}
const atRisk = b => !!riskOf(b);
// The committee deadline a bill still has to make (null once it is through committee or has missed it).
const nextDeadline = b => { const st = stopOf(b); return st.phase === 'committee' && st.deadline && !st.deadline.missed ? st.deadline : null; };
// True triple referral: 3+ stops within a SINGLE chamber (joint committees
// count as one) — that is what races the Triple Filing deadline. Computed
// by the sync per chamber; the combined referrals list is display-only.
const isTriple = b => (b.origin_stops || 0) >= 3 || (b.second_stops || 0) >= 3;
const RAIL = [['introduced','Intro'],['first_lateral','1st\nLat'],['first_decking','1st\nDeck'],
  ['first_crossover','Cross'],['second_lateral','2nd\nLat'],['second_decking','2nd\nDeck'],
  ['conference','Conf'],['governor','Gov'],['enacted','Law']];
const RAIL_IDX = { introduced:0, first_triple:1, first_lateral:1, first_decking:2, first_crossover:3,
  second_triple:4, second_lateral:4, second_decking:5, second_crossover:5, conference:6, governor:7,
  enacted:8, vetoed:7, dead:null };
// "First Lateral 2/20/26" -> a sentence, for the Did not advance fold and the panel.
function whyDead(b) {
  const m = /^(.*?)\s+(\d+\/\d+\/\d+)$/.exec(b.died_deadline || '');
  if (m) return `Missed the ${esc(m[1])} deadline on ${m[2]}${b.committee ? ` while waiting in ${esc(b.committee)}` : ''}.`;
  if (b.died_deadline) return `Missed the ${esc(b.died_deadline)} deadline.`;
  if (/deferred/i.test(b.last_action || '')) return 'Deferred by the committee, which ends it for the year.';
  if (/failed to pass/i.test(b.last_action || '')) return 'Failed a floor vote.';
  return effStage(b) === 'vetoed' ? 'Vetoed by the Governor.' : 'Did not advance.';
}
const diedish = b => { const st = effStage(b);
  if (st === 'dead' || st === 'vetoed') return true;
  if (S.hearings.some(h => h.bill_id === b.id && new Date(h.scheduled_at) > new Date())) return false;
  if (/deferred|failed to pass/i.test(b.last_action || '')) return true;
  return SESSION_OVER && !['enacted','governor'].includes(st); };
// Companion-alive chip: my bill died but its cross-chamber twin is moving.
const compChip = (b, pv) => {
  if (!diedish(b)) return '';
  const alive = (b.companions || []).find(n => {
    const st = S.compStage[n];
    if (!st || st === 'dead' || st === 'vetoed') return false;
    return SESSION_OVER ? (st === 'enacted' || st === 'governor') : true;
  });
  if (!alive) return '';
  return pv
    ? `<span class="pv-tag" style="color:var(--pgreen);border-color:var(--pgreen)">COMPANION ${esc(alive)} ALIVE</span>`
    : `<span class="chipx c-green" style="font-size:9px" title="Companion bill is still moving — consider switching vehicles">${esc(alive)} ALIVE</span>`;
};
const tierOf = b => {
  const p = b.position;
  if ((p === 'support' || p === 'oppose') && b.priority === 1) return 0;   // strongly
  if (p === 'strongly_support' || p === 'support' || p === 'support_amend' || p === 'strongly_oppose' || p === 'oppose' || p === 'neutral') return 1;
  return 2;                                                                 // monitor / unset
};
const posLabel = b => {
  const strong = b.priority === 1 ? 'STRONGLY ' : '';
  return { strongly_support: 'STRONGLY SUPPORT', strongly_oppose: 'STRONGLY OPPOSE', support: strong + 'SUPPORT', support_amend: 'SUPPORT W/ AMENDMENTS',
    oppose: strong + 'OPPOSE', neutral: 'COMMENT', monitor: 'MONITOR' }[b.position] || 'MONITOR';
};
const headClass = b => {
  const p = b.position;
  if (tierOf(b) === 0) return p === 'oppose' ? 'solid-r' : 'solid-g';
  if (p === 'strongly_support') return 'solid-g';
  if (p === 'strongly_oppose') return 'solid-r';
  if (p === 'support' || p === 'support_amend') return 'hatch-g';
  if (p === 'oppose') return 'hatch-r';
  if (p === 'neutral') return 'hatch-t';
  return 'plain';
};
function pvRail(b) {
  const dead = diedish(b);
  let idx = RAIL_IDX[effStage(b)]; if (idx == null) idx = 0;
  return `<div class="pv-rail">${RAIL.map(([v,l], i) => `
    <div class="pv-stop ${i < idx ? 'done' : ''} ${i === idx && !dead ? 'now' : (i === idx ? 'done' : '')}">
      <span class="sq"></span><span class="sl">${l.replace('\n','<br>')}</span></div>`).join('')}</div>`;
}
function pvCard(b) {
  const camps = (S.billCampaigns[b.id]||[]).map(c => S.campaigns.find(x=>x.id===c)?.name).filter(Boolean);
  const filed = (S.pulse[b.id]?.testimony_count || 0) > 0;
  return `<div class="pv-card ${diedish(b) ? 'dead' : ''}" data-bill="${b.id}">
    <div class="pv-head ${headClass(b)}">${posLabel(b)}</div>
    ${diedish(b) ? '<div class="pv-stamp">DIED / STALLED</div>' : ''}
    <div class="pv-body">
      <div class="pv-meta"><span class="pv-bno">${esc(b.bill_number)}</span>
        ${b.priority ? `<span class="pv-tag ${b.priority===1?'hi':''}">${['','HIGH','MEDIUM','LOW'][b.priority]}</span>` : ''}
        ${isTriple(b) ? '<span class="pv-tag">TRIPLE REFERRAL</span>' : ''}
        ${compChip(b, true)}
        ${camps.map(c => `<span class="pv-tag coal">${esc(c)}</span>`).join('')}</div>
      <div class="pv-title">${esc(b.title||'')}</div>
      ${b.description ? `<div class="pv-desc">${esc(b.description)}</div>` : ''}
      <div class="pv-kv">
        <span class="k">Latest</span><span>${esc(b.last_action||'—')} <span class="date">${fmtDate(b.last_action_date,{year:'2-digit'})}</span></span>
        <span class="k">Committees</span><span>${esc((b.referrals||[]).join(', ') || b.committee || '—')}</span>
        ${filed ? `<span class="k">Testimony</span><span><span class="pv-tag">FILED</span></span>` : ''}
      </div>
      ${pvRail(b)}
    </div>
    <div class="pv-foot"><a href="${esc(capitolUrl(b))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Official page ↗</a>
      <span style="color:var(--ptealD)">Open in tracker ▸</span></div>
  </div>`;
}

// ---------------- settings: your Slack messages, and (admins) the alert rules ----------------
const WORKFLOW_KINDS = [['chat', 'Someone wrote in the chat on a bill I own, follow or took part in'], ['draft_created', 'A draft was created for one of my bills'],
  ['review_requested', 'Someone submitted testimony for my approval'],
  ['second_review_requested', 'A first-time testimony needs my second approval'],
  ['approved', 'Testimony I submitted was approved'],
  ['changes_requested', 'A reviewer asked me for changes'],
  ['filed', 'Someone marked testimony filed']];
const TEMPLATE_KINDS = [['hearing_alert', 'Hearing alert (per bill)'], ['hearing_rescheduled', 'Hearing moved'],
  ['hearing_cancelled', 'Hearing cancelled'], ['draft_thread', 'Draft ready (thread reply)'],
  ['reminder_morning', 'Reminder: morning of deadline'], ['reminder_before', 'Reminder: hours before'],
  ['reminder_after', 'Reminder: deadline passed'], ['daily_head', 'Daily list heading'], ['daily_empty', 'Daily list, nothing due']];
const TOKENS = '{{bill}} {{title}} {{position}} {{priority}} {{owner}} {{committee}} {{hearing}} {{room}} {{deadline}} {{deadline_time}} {{hours}} {{status}} {{draft}} {{tracker}} {{pdf}} {{days}} {{date}}';
function renderSettings() {
  const me = S.me || {}, prefs = me.prefs || {}, rem = prefs.reminders || {}, wf = prefs.workflow || {};
  const cfg = S.slackCfg || {}, dflt = cfg.reminder_defaults || {}, daily = cfg.daily || {}, tpl = cfg.templates || {};
  const v = (x, d) => x == null ? d : x;
  const chk = (id, on, label, hint) => `<label class="row"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${label}${hint ? `<span class="tok"> · ${hint}</span>` : ''}</span></label>`;
  const slackState = DEMO ? 'sandbox' : me.slack_user_id ? 'connected' : 'not matched yet - matched by email on the first message';
  const mine = `
    <section>
      <h2>How the tracker reaches you</h2>
      <div class="chan"><b>📥 Inbox</b><span>Always on. Everything that needs you lands there, whatever you choose below, and the red number counts it.</span></div>
      <div class="chan"><b>🔔 Nudges</b><span>The same things, pushed to you so you do not have to look. Pick where they go:</span></div>
      <label class="row"><input type="radio" name="st-nudge" id="st-dm" ${me.slack_dm !== false ? 'checked' : ''}><span>Slack direct message <span class="tok">· Slack account: ${esc(slackState)}</span></span></label>
      <label class="row"><input type="radio" name="st-nudge" id="st-dm-email" ${me.slack_dm === false ? 'checked' : ''}><span>Email to ${esc(me.email || 'my address')} instead${(S.emailCfg || {}).enabled === false ? ' <span class="tok hot">· an admin has paused all email, so these are held right now</span>' : ''} <span class="tok">· workflow steps only; deadline reminders are Slack-only</span></span></label>
      <p class="tok">Untick anything below and it stops nudging you. It still shows in the Inbox.</p>
      <h3>Testimony deadline reminders</h3>
      <p class="tok">Only for bills I own, and only while the testimony is not marked filed.</p>
      <label class="row"><input type="checkbox" id="st-mon" ${v(rem.morning_on, dflt.morning_on !== false) ? 'checked' : ''}><span>The morning of the deadline at</span>
        <input type="time" id="st-mont" value="${esc(v(rem.morning, dflt.morning || '08:35'))}"></label>
      <label class="row"><input type="checkbox" id="st-bef" ${v(rem.before_on, dflt.before_on !== false) ? 'checked' : ''}><span></span>
        <input type="number" id="st-befh" min="0.5" max="48" step="0.5" value="${esc(v(rem.hours_before, dflt.hours_before || 1))}"><span>hour(s) before the deadline</span></label>
      <label class="row"><input type="checkbox" id="st-aft" ${v(rem.after_on, dflt.after_on !== false) ? 'checked' : ''}><span>After the deadline has passed, at</span>
        <input type="time" id="st-aftt" value="${esc(v(rem.after, dflt.after || '16:00'))}"></label>
      <h3>Workflow messages</h3>
      ${WORKFLOW_KINDS.map(([k, l]) => chk('st-wf-' + k, wf[k] !== false, l)).join('')}
      <div class="btns"><button class="btn" id="st-save-me">Save my settings</button>
        <button class="btn ghost" id="st-test">Send me a test DM</button></div>
    </section>`;
  const admin = !me.is_admin ? '' : `
    <section id="st-email">
      <h2>Email <span class="tag a">admin</span></h2>
      ${S.emailCfgErr ? `<p class="tok hot">${esc(S.emailCfgErr)} Until then email counts as paused here.</p>` : ''}
      <p class="tok">${(S.emailCfg || {}).enabled === false ? '⏸ <b>All outgoing email is paused.</b> Alerts, reminders, digests and public hearing emails are held and never sent; Slack still works.' : '✅ Email is on.'}</p>
      ${chk('st-email-on', (S.emailCfg || {}).enabled !== false, 'Send email', 'switch off to hold every outgoing email; held messages are not sent later')}
      <label class="row"><span style="min-width:140px">Postal address</span><input id="st-email-postal" value="${esc((S.emailCfg || {}).postal || '')}" placeholder="707 Richards Street, Suite 300, Honolulu, HI 96813" autocomplete="off"></label>
      <p class="tok">Printed in the footer of every email to the public; the law requires a real mailing address. Blank uses the hiphi.org address.</p>
      <div class="btns"><button class="btn" id="st-save-email">Save email settings</button></div>
    </section>
    <section id="st-alerts">
      <h2>Hearing alerts <span class="tag a">admin</span></h2>
      <label class="row"><span style="min-width:140px">Main channel</span><input id="st-main" value="${esc(cfg.main_channel || '')}" placeholder="#hearing-alerts-2027"></label>
      <p class="tok">Alert on bills with these positions:</p>
      ${POSITIONS.filter(p => p[0]).map(([val, l]) => chk('st-pos-' + val, (cfg.positions || []).includes(val), l)).join('')}
      <h3>Coalition channels</h3>
      <p class="tok">Each bill also posts to its coalition's channel. Leave blank for main channel only. The app must be invited to private channels.</p>
      ${S.campaigns.map(c => `<label class="row chrow" data-chrow="${c.id}" ${c.slack_channel ? '' : 'hidden'}><span style="min-width:140px">${esc(c.name)}</span><input data-coal="${c.id}" value="${esc(c.slack_channel || '')}" placeholder="#channel-name"></label>`).join('')}
      ${S.campaigns.some(c => !c.slack_channel) ? `<label class="row"><span style="min-width:140px" class="tok">Add a channel for</span><select id="st-ch-add" style="width:auto"><option value="">choose a coalition…</option>${S.campaigns.filter(c => !c.slack_channel).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>` : ''}
      <h3>Daily hearings list</h3>
      <label class="row"><input type="checkbox" id="st-d-on" ${daily.enabled !== false ? 'checked' : ''}><span>Post every day at</span>
        <input type="time" id="st-d-time" value="${esc(daily.time || '07:00')}"><span>looking</span>
        <input type="number" id="st-d-days" min="1" max="30" value="${esc(daily.days_ahead || 7)}"><span>days ahead</span></label>
      <label class="row"><span style="min-width:140px">To channel</span><input id="st-d-chan" value="${esc(daily.channel || '')}" placeholder="(main channel)"></label>
      ${chk('st-d-empty', !!daily.post_when_empty, 'Post even when there are no hearings')}
      <h3>Other</h3>
      ${chk('st-wfdm', cfg.workflow_dm !== false, 'Workflow steps go to Slack DMs', 'off = everyone gets email')}
      ${chk('st-health', cfg.health_dm !== false, 'Pipeline health alerts DM the admins')}
      ${chk('st-quiet', cfg.quiet_dm !== false, 'DM the admins when a notice arrives that alerts nobody', 'no tracked bills, or none with a position')}
      <h3>Message wording</h3>
      <p class="tok">Tokens: ${esc(TOKENS)}. Slack formatting: *bold*, _italic_, &lt;url|label&gt;. A link whose token is empty disappears on its own.</p>
      ${TEMPLATE_KINDS.map(([k, l]) => `<label class="col"><span>${l}</span><textarea data-tpl="${k}">${esc(tpl[k] || '')}</textarea></label>`).join('')}
      <div class="btns"><button class="btn" id="st-save-admin">Save alert settings</button></div>
    </section>
    <section id="st-ready">
      <h2>Session readiness <span class="tag a">admin</span></h2>
      <p class="tok">Everything that has to be true before session opens (SESSION_START.md). Automatic rows re-check each time this page opens; tick the manual ones yourself. <button class="btn sm ghost" id="st-recheck">Re-check</button></p>
      <div id="readymount" class="ready"><div class="pempty">Checking…</div></div>
      ${(gaps => `<div class="rrow ${gaps.length ? 'bad warn' : 'ok'}"><span class="rstat">${gaps.length ? '⚠️' : '✅'}</span><span class="rlab">Public page content on the bills we push hardest<span class="rdet">${gaps.length ? `${gaps.length} strongly supported or opposed bill${gaps.length === 1 ? '' : 's'} without a one-line summary or an ask — the public page shows the official title instead` : 'every strongly supported or opposed bill has a summary and an ask'}</span>${gaps.length ? `<span class="rfix">Open each one → Public tab. ${gaps.slice(0, 40).map(b => `<a data-bill="${b.id}" style="cursor:pointer;margin-right:6px">${esc(b.bill_number)}${!b.public_summary ? '*' : ''}</a>`).join('')}${gaps.length > 40 ? ` +${gaps.length - 40} more` : ''}<br><span class="tok">* no summary either</span></span>` : ''}</span></div>`)(S.bills.filter(b => b.tracked && ['strongly_support', 'strongly_oppose'].includes(b.position) && !diedish(b) && (!(b.public_summary || '').trim() || !(b.public_action || '').trim())))}
      <h3>Import the session</h3>
      <p class="tok">When Open States publishes the new session, paste the CSV export link from <a href="https://open.pluralpolicy.com/data/session-csv" target="_blank" rel="noopener">open.pluralpolicy.com/data/session-csv ↗</a> (Hawaii, the new year). It loads every introduced measure with full histories; safe to re-run.</p>
      <label class="row"><span style="min-width:200px">Session year</span><input type="number" id="st-bulk-year" style="width:110px" value="${SESSION_OVER ? SESSION_YEAR + 1 : SESSION_YEAR}"></label>
      <label class="row"><span style="min-width:200px">CSV export URL</span><input id="st-bulk-url" placeholder="https://data.openstates.org/csv/latest/HI_${SESSION_YEAR + 1}_csv_….zip"><button class="btn sm" id="st-bulk-run">Import</button></label>
      <p class="tok" id="st-bulk-status"></p>
      <h3>Session days</h3>
      ${(yr => { const c = (S.sessionCal || []).find(x => x.session_year === yr) || {}; return `
      <p class="tok">Drives “Legislative day 27 of 58”. From the Public Access Room’s session calendar: opening day, adjournment, and every weekday the chambers do <b>not</b> convene (recess days, holidays, “Legislature closed”), one date per line. Weekends are skipped automatically. Or drop the calendar PDF in the inbox folder and Claude enters it.</p>
      <label class="row"><span style="min-width:200px">Session year</span><input type="number" id="st-sd-year" style="width:110px" value="${yr}" readonly></label>
      <label class="row"><span style="min-width:200px">Opening day</span><input type="date" id="st-sd-open" value="${esc(String(c.opening_day || '').slice(0, 10))}"></label>
      <label class="row"><span style="min-width:200px">Adjournment sine die</span><input type="date" id="st-sd-end" value="${esc(String(c.sine_die || '').slice(0, 10))}"></label>
      <label class="row" style="align-items:flex-start"><span style="min-width:200px">Recess days and holidays</span><textarea id="st-sd-off" rows="5" style="flex:1;max-width:260px;font-family:ui-monospace,monospace;font-size:12.5px" placeholder="2027-02-15&#10;2027-02-25">${esc((c.off_days || []).map(d => String(d).slice(0, 10)).join('\n'))}</textarea></label>
      <div class="btns"><button class="btn sm" id="st-sd-save">Save session days</button><span class="tok" id="st-sd-status">${(ld => ld ? esc(ld.text) : c.opening_day ? 'Saved. The count shows while the session is running.' : 'Not entered for ' + yr + '.')(legislativeDay())}</span></div>`; })(SESSION_OVER ? SESSION_YEAR + 1 : SESSION_YEAR)}
      <label class="row" style="margin-top:10px"><span style="min-width:200px">Hourly sync (opening weeks) until</span><input type="date" id="st-burst" value="${esc((S.syncCfg || {}).burst_until || '')}"><button class="btn sm" id="st-save-burst">Save</button><span class="tok">blank = four times a day</span></label>
    </section>
    <section id="st-coal">
      <h2>Coalitions <span class="tag a">admin</span></h2>
      <p class="tok">The owner gets every bill tracked under the coalition. Keywords feed the Triage suggestions: comma-separated, matched anywhere in the title or description (a fragment like <i>fluorid</i> catches fluoride and fluoridation).</p>
      <div class="coaltab">${S.campaigns.map(c => `<div class="coalrow" data-coal="${c.id}"><b>${esc(c.name)}</b>
        <select data-cowner><option value="">no owner</option>${S.advocates.filter(a => a.is_active).map(a => `<option value="${a.id}" ${c.owner_id === a.id ? 'selected' : ''}>${esc(a.full_name)}</option>`).join('')}</select>
        <input data-cchan value="${esc(c.slack_channel || '')}" placeholder="#slack-channel">
        <input data-ckw value="${esc((c.keywords || []).join(', '))}" placeholder="keywords, comma-separated">
        <input data-cpub value="${esc(c.public_name || '')}" placeholder="public name (what visitors see)">
        <label class="iconpick">${iconSvg(c.icon)}${iconPick('data-cicon', c.icon)}</label>
        <input data-cdesc value="${esc(c.description || '')}" placeholder="one friendly sentence for the public page tile"></div>`).join('')}</div>
      <div class="btns"><button class="btn" id="st-save-coal">Save coalitions</button></div>
    </section>
    <section id="st-counter">
      <h2>House ↔ Senate committee map <span class="tag a">admin</span></h2>
      <p class="tok">Used to guess the other chamber’s committees on a bill’s Pathway before the referral is posted (a companion bill’s real referral is used first). One pair per line, House code first: <code>HLT = HHS</code>. A House committee can map to several Senate ones and vice versa.</p>
      <textarea id="st-cp" rows="8" style="width:100%;max-width:420px;font-family:ui-monospace,monospace;font-size:12.5px">${esc((S.counterparts || []).map(p => `${p.house_code} = ${p.senate_code}`).join('\n'))}</textarea>
      <div class="btns"><button class="btn sm" id="st-cp-save">Save map</button><span class="tok">Codes: House ${esc(Object.values(S.committees || {}).filter(c => c.chamber === 'H').map(c => c.code).join(', '))} · Senate ${esc(Object.values(S.committees || {}).filter(c => c.chamber === 'S').map(c => c.code).join(', '))}</span></div>
    </section>
    <section id="st-embed">
      <h2>Put the tracker on your website <span class="tag a">admin</span></h2>
      <p class="tok">A compact table of the bills we have a public position on: bill, our position, where it stands. It reads the same public data as the public page, so internal notes, owners and drafts can never appear. Pick a coalition (or all), copy the code, and paste it into an HTML block on hiphi.org or a coalition site.</p>
      <label class="row"><span style="min-width:200px">Show</span><select id="st-emb-coal"><option value="">Every coalition</option>${S.campaigns.filter(c => c.is_public && c.slug).map(c => `<option value="${esc(c.slug)}">${esc(c.public_name || c.name)}</option>`).join('')}</select>
        <select id="st-emb-limit"><option value="">up to 50 bills</option><option value="10">10 bills</option><option value="25">25 bills</option><option value="200">all bills</option></select></label>
      <textarea id="st-emb-code" rows="5" readonly style="width:100%;font-family:ui-monospace,monospace;font-size:12px"></textarea>
      <div class="btns"><button class="btn sm" id="st-emb-copy">Copy the code</button><a class="btn sm ghost" id="st-emb-open" target="_blank" rel="noopener">Preview ↗</a></div>
    </section>
    <section id="st-import">
      <h2>Import the tracked list <span class="tag a">admin</span></h2>
      <p class="tok">Upload the <b>All Tracked Bills</b> CSV export from the team spreadsheet (columns: Bill Number, Coalition, Coalition Position). The bills in the file become the tracked list and anything else is untracked; Strongly Support becomes P1, everything else P2; the owner follows the coalition. You see a summary before anything changes.</p>
      <input type="file" id="st-csv" accept=".csv,text/csv"><div id="st-import-preview"></div>
    </section>
    <section id="st-conn">
      <h2>Connections <span class="tag a">admin</span></h2>
      <p class="tok">Keys are saved write-only: once saved they show as set, never shown again. Leave a field blank to keep what is there; type <b>clear</b> to remove it.</p>
      <h3>Google Calendar</h3>
      <p class="tok" id="st-cal-status">Checking…</p>
      <label class="row"><span style="min-width:140px">Client ID</span><input id="st-gid" placeholder="…apps.googleusercontent.com" autocomplete="off"></label>
      <label class="row"><span style="min-width:140px">Client secret</span><input id="st-gsec" type="password" placeholder="GOCSPX-…" autocomplete="new-password"></label>
      <p class="tok">The OAuth client must be a <b>Web application</b> with this authorised redirect URI:<br><code>${SUPABASE_URL}/functions/v1/google-connect</code></p>
      ${chk('st-cal-on', (S.calCfg || {}).enabled !== false, 'Create calendar events for hearings')}
      ${chk('st-cal-test', (S.calCfg || {}).include_test !== false, 'Include [TEST] hearings')}
      <div class="btns"><button class="btn ghost" id="st-save-google">Save Google keys</button>
        <button class="btn" id="st-connect-cal">Connect Google Calendar</button>
        <button class="btn ghost" id="st-save-cal">Save calendar settings</button></div>
      <h3>YouTube</h3>
      <p class="tok" id="st-yt-status"></p>
      <p class="tok">Hearing videos are matched from the chambers’ public feeds (newest 15 per chamber) with no key. A YouTube Data API key lets the daily sync search the last week of videos and lets Claude backfill the whole session. Google Cloud → the HIPHI project → APIs &amp; Services → Enable “YouTube Data API v3” → Credentials → Create API key. Type <i>clear</i> to remove it.</p>
      <label class="row"><span style="min-width:140px">API key</span><input id="st-ytkey" type="password" placeholder="AIza…" autocomplete="new-password"></label>
      <div class="btns"><button class="btn ghost" id="st-save-ytkey">Save YouTube key</button></div>
      <h3>Slack</h3>
      <p class="tok" id="st-slack-status"></p>
      <label class="row"><span style="min-width:140px">Bot token</span><input id="st-slacktok" type="password" placeholder="xoxb-…" autocomplete="new-password"></label>
      <div class="btns"><button class="btn ghost" id="st-save-slacktok">Save Slack token</button></div>
    </section>`;
  const SETUP_NAV = [['st-email', 'Email'], ['st-alerts', 'Hearing alerts'], ['st-ready', 'Session readiness'], ['st-coal', 'Coalitions'], ['st-counter', 'Committee map'], ['st-embed', 'Website embed'], ['st-import', 'Import'], ['st-conn', 'Connections']];
  if (S.view === 'setup') return `<div class="setupwrap">${admin ? `<nav class="setupnav" aria-label="Sections">${SETUP_NAV.map(([id, l]) => `<a data-jump="${id}">${l}</a>`).join('')}</nav>` : ''}<div class="settings"><h1>Session setup</h1><p class="tok" style="margin:-6px 0 14px">Admins only. Everything the season needs.</p>${admin || '<div class="pempty">Admins only.</div>'}</div></div>`;
  return `<div class="settings"><h1>My settings</h1><p class="tok" style="margin:-6px 0 14px">How the tracker reaches you.</p>${mine}</div>`;
}
function wireSettings() {
  if (!['settings', 'setup'].includes(S.view)) return;
  if ($('#st-save-me')) $('#st-save-me').onclick = async () => {
    const prefs = { ...(S.me.prefs || {}),
      reminders: { morning_on: $('#st-mon').checked, morning: $('#st-mont').value || '08:35',
        before_on: $('#st-bef').checked, hours_before: Number($('#st-befh').value) || 1,
        after_on: $('#st-aft').checked, after: $('#st-aftt').value || '16:00' },
      workflow: Object.fromEntries(WORKFLOW_KINDS.map(([k]) => [k, $('#st-wf-' + k).checked])) };
    try { await DB.saveMyPrefs({ slack_dm: $('#st-dm').checked, prefs }); toast('Saved'); render(); }
    catch (e) { toast(e.message, true); }
  };
  if ($('#st-test')) $('#st-test').onclick = async () => {
    try { await DB.slackTest(); toast('Test DM on its way'); } catch (e) { toast(e.message, true); }
  };
  const conn = $('#st-conn');
  if (conn) {
    const showStatus = async () => {
      try {
        const st = await DB.secretStatus();
        const cal = S.calCfg || {};
        $('#st-cal-status').innerHTML = st.google_calendar_refresh_token
          ? `✅ Connected${cal.calendar_id ? ' · calendar "' + esc(cal.name || 'HIPHI Hearings') + '" is set' : ' · calendar not created yet, press Connect again'}`
          : `Not connected. Keys: Client ID ${st.google_oauth_client_id ? 'set ✓' : 'missing'} · Client secret ${st.google_oauth_client_secret ? 'set ✓' : 'missing'}. Save both, then press Connect.`;
        $('#st-slack-status').textContent = st.slack_bot_token ? '✅ Bot token set' : 'No bot token saved.';
        $('#st-yt-status').textContent = st.youtube_api_key ? '✅ API key set · the daily sync searches the last week of videos' : 'No key saved · feed only (newest 15 videos per chamber).';
      } catch (e) { $('#st-cal-status').textContent = e.message; }
    };
    showStatus();
    const saveKeys = async pairs => {
      for (const [k, el] of pairs) {
        const v = $(el).value.trim(); if (!v) continue;
        await DB.setSecret(k, v.toLowerCase() === 'clear' ? '' : v); $(el).value = '';
      }
    };
    $('#st-save-ytkey').onclick = async () => {
      try { await saveKeys([['youtube_api_key', '#st-ytkey']]); toast('YouTube key saved'); showStatus(); } catch (e) { toast(e.message, true); } };
    $('#st-save-google').onclick = async () => {
      try { await saveKeys([['google_oauth_client_id', '#st-gid'], ['google_oauth_client_secret', '#st-gsec']]); toast('Google keys saved'); showStatus(); }
      catch (e) { toast(e.message, true); }
    };
    $('#st-save-slacktok').onclick = async () => {
      try { await saveKeys([['slack_bot_token', '#st-slacktok']]); toast('Slack token saved'); showStatus(); }
      catch (e) { toast(e.message, true); }
    };
    $('#st-connect-cal').onclick = async () => { try { await DB.connectCalendar(); } catch (e) { toast(e.message, true); } };
    // Session readiness
    const mountReadiness = async () => { const el = $('#readymount'); if (!el) return;
      try { const rows = await DB.readiness(); const bad = rows.filter(r => r.level === 'block' && r.ok === false).length, warn = rows.filter(r => r.level === 'warn' && r.ok === false).length, todo = rows.filter(r => r.level === 'manual' && !r.ok).length;
        el.innerHTML = `<div class="rsum ${bad ? 'bad' : 'ok'}">${bad ? `${bad} blocking issue${bad === 1 ? '' : 's'}` : 'Nothing blocking'}${warn ? ` · ${warn} warning${warn === 1 ? '' : 's'}` : ''}${todo ? ` · ${todo} manual item${todo === 1 ? '' : 's'} to tick` : ''}</div>` +
          rows.map(r => `<div class="rrow ${r.level} ${r.ok === true ? 'ok' : r.ok === false ? 'bad' : ''}"><span class="rstat">${r.level === 'manual' ? `<input type="checkbox" data-rman="${r.key}" ${r.ok ? 'checked' : ''}>` : r.ok === true ? '✅' : r.ok === false ? (r.level === 'block' ? '❌' : '⚠️') : 'ℹ️'}</span><span class="rlab">${esc(r.label)}${r.detail ? `<span class="rdet">${esc(r.detail)}</span>` : ''}${r.ok === false && r.fix ? `<span class="rfix">${esc(r.fix)}</span>` : ''}</span></div>`).join('');
        el.querySelectorAll('[data-rman]').forEach(cb => cb.onchange = async () => { try { await DB.saveReadinessManual(cb.dataset.rman, cb.checked); toast(cb.checked ? 'Ticked' : 'Unticked'); mountReadiness(); } catch (e) { toast(e.message, true); } });
      } catch (e) { el.innerHTML = `<div class="pempty">Could not check: ${esc(e.message)}</div>`; } };
    if ($('#readymount')) mountReadiness();
    $('#st-recheck') && ($('#st-recheck').onclick = () => { $('#readymount').innerHTML = '<div class="pempty">Checking…</div>'; mountReadiness(); });
    $('#st-bulk-run') && ($('#st-bulk-run').onclick = async () => { const url = $('#st-bulk-url').value.trim(), session = $('#st-bulk-year').value.trim();
      if (!/^https:\/\/data\.openstates\.org\/.+\.zip$/.test(url)) { toast('That does not look like an Open States CSV export link', true); return; }
      $('#st-bulk-run').disabled = true; $('#st-bulk-status').textContent = 'Starting…';
      try { await DB.dispatch('bulk-import', { url, session }); $('#st-bulk-status').innerHTML = `Import started for ${esc(session)}. It takes 10–30 minutes; the readiness row "${esc(session)} bills imported" turns green when it lands (re-check).`; toast('Import started'); }
      catch (e) { $('#st-bulk-status').textContent = e.message; toast(e.message, true); $('#st-bulk-run').disabled = false; } });
    $('#st-cp-save') && ($('#st-cp-save').onclick = async () => {
      const codes = new Set(Object.keys(S.committees || {})); const pairs = [], bad = [];
      for (const line of $('#st-cp').value.split('\n')) { const t = line.trim(); if (!t) continue; const m = /^([A-Z]{2,4})\s*[=→>-]+\s*([A-Z]{2,4})$/i.exec(t); if (!m) { bad.push(t); continue; }
        const h = m[1].toUpperCase(), sn = m[2].toUpperCase(); if (!codes.has(h) || !codes.has(sn)) { bad.push(t); continue; } if (!pairs.some(p => p.house_code === h && p.senate_code === sn)) pairs.push({ house_code: h, senate_code: sn }); }
      if (bad.length) return toast(`Not understood: ${bad.slice(0, 3).join(' · ')}`, true);
      try { await DB.saveCounterparts(pairs); toast(`${pairs.length} pairs saved`); } catch (e) { toast(e.message, true); } });
    $('#st-sd-save') && ($('#st-sd-save').onclick = async () => {
      const yr = Number($('#st-sd-year').value), open = $('#st-sd-open').value, end = $('#st-sd-end').value || null;
      const raw = $('#st-sd-off').value.split(/[\s,;]+/).map(x => x.trim()).filter(Boolean), bad = raw.filter(x => !/^\d{4}-\d{2}-\d{2}$/.test(x));
      if (!open) return toast('Enter the opening day', true);
      if (bad.length) return toast(`Not a date (use 2027-02-15): ${bad.slice(0, 3).join(', ')}`, true);
      try { await DB.saveSessionCalendar({ session_year: yr, opening_day: open, sine_die: end, off_days: [...new Set(raw)].sort() }); toast('Session days saved'); render(); } catch (e) { toast(e.message, true); } });
    const embCode = () => { const base = new URL('embed.html', location.href); base.search = ''; base.hash = ''; const c = $('#st-emb-coal').value, l = $('#st-emb-limit').value;
      if (c) base.searchParams.set('coalition', c); if (l) base.searchParams.set('limit', l);
      $('#st-emb-open').href = base.href + (DEMO ? (base.search ? '&' : '?') + 'demo=1' : '');
      $('#st-emb-code').value = `<iframe id="hiphi-tracker" src="${base.href}" title="HIPHI bill tracker" style="width:100%;border:0;min-height:420px" loading="lazy"></iframe>\n<script>addEventListener('message',function(e){if(e.data&&e.data.hiphiTrackerHeight)document.getElementById('hiphi-tracker').style.height=e.data.hiphiTrackerHeight+'px'})<\/script>`; };
    if ($('#st-emb-code')) { embCode(); $('#st-emb-coal').onchange = embCode; $('#st-emb-limit').onchange = embCode;
      $('#st-emb-copy').onclick = async () => { try { await navigator.clipboard.writeText($('#st-emb-code').value); toast('Code copied'); } catch { $('#st-emb-code').select(); toast('Press ⌘C to copy'); } }; }
    $('#st-save-burst') && ($('#st-save-burst').onclick = async () => { const until = $('#st-burst').value || null;
      try { await DB.saveSyncSettings({ ...(S.syncCfg || {}), burst_until: until }); toast(until ? `Hourly sync until ${until}` : 'Back to four syncs a day'); } catch (e) { toast(e.message, true); } });
    // Coalitions
    $('#st-save-coal') && ($('#st-save-coal').onclick = async () => {
      try { for (const row of document.querySelectorAll('.coalrow')) {
          const keywords = row.querySelector('[data-ckw]').value.split(',').map(x => x.trim()).filter(Boolean);
          await DB.saveCampaign(row.dataset.coal, { owner_id: row.querySelector('[data-cowner]').value || null, slack_channel: row.querySelector('[data-cchan]').value.trim() || null, keywords, icon: row.querySelector('[data-cicon]').value.trim() || null, description: row.querySelector('[data-cdesc]').value.trim() || null, public_name: row.querySelector('[data-cpub]').value.trim() || null }); }
        toast('Coalitions saved'); if (S.triage) S.triage.rows = null; } catch (e) { toast(e.message, true); } });
    // Import the tracked list from the spreadsheet export
    $('#st-csv') && ($('#st-csv').onchange = async () => { const f = $('#st-csv').files[0]; if (!f) return; const out = $('#st-import-preview');
      const rows = parseTrackerCsv(await f.text()); if (!rows.length) { out.innerHTML = '<p class="tok">No bill rows found. The header row must contain Bill Number, Coalition and Coalition Position.</p>'; return; }
      out.innerHTML = '<p class="tok">Checking…</p>';
      try { const r = await DB.importTracker(rows, false);
        const sum = r => `<b>${r.in_file}</b> bills in the file · ${r.in_db} found · <b>${r.newly_tracked}</b> newly tracked · ${r.owner_changes} owner changes · ${r.p1} P1, ${r.p2} P2${r.untrack.length ? ` · <b class="hot">${r.untrack.length} untracked</b> (${r.untrack.slice(0, 12).join(', ')}${r.untrack.length > 12 ? '…' : ''})` : ''}${r.missing.length ? ` · not in the database: ${r.missing.join(', ')}` : ''}${r.unknown_coalitions.length ? ` · <b class="hot">unknown coalitions: ${r.unknown_coalitions.join(', ')}</b> (add them under Coalitions first)` : ''}`;
        out.innerHTML = `<p class="tok">${sum(r)}</p><div class="btns"><button class="btn" id="st-import-apply" ${r.unknown_coalitions.length ? 'disabled' : ''}>Apply to the tracker</button></div>`;
        $('#st-import-apply').onclick = async () => { $('#st-import-apply').disabled = true; try { const a = await DB.importTracker(rows, true); out.innerHTML = `<p class="tok">Done. ${sum(a)}</p>`; toast('Tracked list updated — reloading'); setTimeout(() => location.reload(), 1200); } catch (e) { toast(e.message, true); $('#st-import-apply').disabled = false; } };
      } catch (e) { out.innerHTML = `<p class="tok hot">${esc(e.message)}</p>`; } });
    $('#st-ch-add') && ($('#st-ch-add').onchange = () => { const id = $('#st-ch-add').value; if (!id) return; const row = document.querySelector(`[data-chrow="${id}"]`); if (row) { row.hidden = false; row.querySelector('input').focus(); } $('#st-ch-add').querySelector(`option[value="${id}"]`).remove(); $('#st-ch-add').value = ''; });
    $('#st-save-email') && ($('#st-save-email').onclick = async () => {
      const on = $('#st-email-on').checked;
      const postal = ($('#st-email-postal')?.value || '').trim();
      // Only what this form changes (Z1-5): the postal address, and the switch with its who-and-when only when it moved.
      // The rest of the stored settings (Staff v2's sender and reply addresses) stays as it is.
      const moved = on !== ((S.emailCfg || {}).enabled !== false);
      try { await DB.saveEmailSettings({ postal, ...(moved ? { enabled: on, changed_at: new Date().toISOString(), changed_by: S.me?.initials || null } : {}) }); toast(on ? 'Email is on' : 'Email paused — nothing will be sent'); rerenderKeep(); }
      catch (e) { toast(e.message, true); }
    });
    $('#st-save-cal').onclick = async () => {
      try { await DB.saveCalendarSettings({ ...(S.calCfg || {}), enabled: $('#st-cal-on').checked, include_test: $('#st-cal-test').checked }); toast('Calendar settings saved'); }
      catch (e) { toast(e.message, true); }
    };
  }
  const sa = $('#st-save-admin');
  if (sa) sa.onclick = async () => {
    const cfg = { ...(S.slackCfg || {}),
      main_channel: $('#st-main').value.trim() || '#hearing-alerts-2027',
      positions: POSITIONS.filter(p => p[0] && $('#st-pos-' + p[0]).checked).map(p => p[0]),
      daily: { enabled: $('#st-d-on').checked, time: $('#st-d-time').value || '07:00',
        days_ahead: Number($('#st-d-days').value) || 7, channel: $('#st-d-chan').value.trim() || null,
        post_when_empty: $('#st-d-empty').checked },
      workflow_dm: $('#st-wfdm').checked, health_dm: $('#st-health').checked, quiet_dm: $('#st-quiet').checked,
      templates: { ...((S.slackCfg || {}).templates || {}),
        ...Object.fromEntries([...document.querySelectorAll('[data-tpl]')].map(t => [t.dataset.tpl, t.value])) } };
    const chans = [...document.querySelectorAll('[data-coal]')].map(i => [i.dataset.coal, i.value.trim() || null]);
    try { await DB.saveSlackSettings(cfg, chans); toast('Alert settings saved'); render(); }
    catch (e) { toast(e.message, true); }
  };
}

const SHORTCUTS = [
  ['/', 'Jump to search'], ['j / k', 'Next / previous bill on the page'], ['Enter or o', 'Open the highlighted bill'], ['Esc', 'Close the bill, a menu, or search'],
  ['f', 'Follow / unfollow the open bill'], ['a', 'I’m attending / not attending the open bill’s next hearing'],
  ['1 – 5', 'Bill tabs: Details (with the timeline), Pathway, Team, Public, Chat (with the team note)'], ['n / p', 'Next / previous week on the calendar'],
  ['g then p / i / n / t / l / m / s', 'Go to Dashboard, New bills, Inbox, All bills, Lists, Weekly memo, My settings'],
  ['e / Shift+A (Inbox)', 'Mark the highlighted item read / mark the whole list read'], ['t / s / u (New bills)', 'Track / skip the highlighted bill, undo the last decision'], ['1 – 9 (New bills)', 'Track as the nth coalition'], ['?', 'This help page'],
];
// Help is a reference, not a tutorial: what each page is for, how each part
// behaves, the Capitol's words in plain language, and the shortcuts.

// ============================================================
// People — the CRM. Accounts from the public page (linked on sign-up) and
// contacts imported or added by hand, with what they follow and do, the
// emails they opened, districts, tags, notes and follow-ups. A segment is a
// saved filter; an action alert can be sent to one.
// ============================================================
// The public profile's ways to help (R-165, pub/myprofile.js HELP_GROUPS), said about the supporter; 'story' is from
// before R-156 and 'quote' is asked beside the stories.
const INTERESTS = [['testify', 'Would testify at a hearing'], ['call', 'Would call or email legislators'], ['letter-editor', 'Would write a letter to the editor'],
  ['social', 'Would share posts on social media'], ['talk', 'Would talk with friends, family and coworkers'], ['group', 'Would bring it to their church, school or club'],
  ['rally', 'Would come to rallies and Capitol days'], ['meetings', 'Would go to community meetings'], ['host', 'Could host or help at an event'],
  ['translate', 'Could translate'], ['create', 'Could help with writing, design, photos or video'], ['volunteer', 'Wants to volunteer'], ['org', 'Could connect HIPHI with their organization'],
  ['story', 'Has a story to share'], ['quote', 'May be quoted']];
const ISLANDS = ['Oʻahu', 'Maui', 'Hawaiʻi', 'Kauaʻi'];
const islandOf = sd => sd >= 1 && sd <= 4 ? 'Hawaiʻi' : sd >= 5 && sd <= 7 ? 'Maui' : sd === 8 ? 'Kauaʻi' : sd >= 9 && sd <= 25 ? 'Oʻahu' : null;
const personById = id => (S.people || []).find(p => p.id === id);
const personName = p => p.name || (p.email || '').split('@')[0] || 'No name yet';   // no email: signed in with a number (R-155)
const EMPTY_PF = () => ({ q: '', tags: [], titles: [], interests: [], islands: [], house: [], senate: [], account: 'any', optin: false, bills: [], lists: [], campaigns: [], active_days: 0, acted: false });
const pfEmpty = f => !f.q && !f.tags.length && !f.interests.length && !f.islands.length && !f.house.length && !f.senate.length && f.account === 'any' && !f.optin && !f.bills.length && !f.lists.length && !f.campaigns.length && !f.active_days && !f.acted;
const pfClean = f => { const o = {}; for (const [k, v] of Object.entries(f)) if (Array.isArray(v) ? v.length : v && v !== 'any') o[k] = v; return o; };
// the same rules as people_match() in the database, so a saved segment reads the same here and when the alert is sent
function peopleMatch(p, f) {
  f = { ...EMPTY_PF(), ...(f || {}) };
  const q = f.q.trim().toLowerCase();
  if (q && !`${p.name || ''} ${p.email} ${p.phone || ''}`.toLowerCase().includes(q)) return false;
  if (f.tags.length && !f.tags.some(t => (p.tags || []).includes(t))) return false;
  if ((f.titles || []).length && !f.titles.some(t => (p.titles || []).includes(t))) return false;   // R-147, backend 127
  if (f.interests.length && !f.interests.some(t => (p.interests || []).includes(t))) return false;
  if (f.islands.length && !f.islands.includes(p.island)) return false;
  if (f.house.length && !f.house.map(Number).includes(p.house_district)) return false;
  if (f.senate.length && !f.senate.map(Number).includes(p.senate_district)) return false;
  if (f.account !== 'any' && (f.account === 'yes') !== !!p.has_account) return false;
  if (f.optin && !p.action_optin) return false;
  if (f.bills.length && !f.bills.some(id => (p.bill_ids || []).includes(id))) return false;
  if (f.lists.length && !f.lists.some(id => (p.list_ids || []).includes(id))) return false;
  if (f.campaigns.length && !(p.bill_ids || []).some(id => (S.billCampaigns[id] || []).some(c => f.campaigns.includes(c)))) return false;
  if (f.active_days && !(p.last_active && Date.now() - new Date(p.last_active) < f.active_days * 864e5)) return false;
  if (f.acted && !(p.actions > 0)) return false;
  return true;
}
const segmentPeople = id => { const sg = (S.segments || []).find(x => x.id === id); return sg ? (S.people || []).filter(p => peopleMatch(p, sg.filter)) : []; };
const whereOf = p => [p.island, p.senate_district ? `SD ${p.senate_district}` : '', p.house_district ? `HD ${p.house_district}` : ''].filter(Boolean).join(' · ');
const sortPeople = (rows, by) => rows.slice().sort((a, b) => by === 'score' ? (b.score || 0) - (a.score || 0) : by === 'newest' ? String(b.created_at).localeCompare(String(a.created_at)) : by === 'name' ? personName(a).localeCompare(personName(b)) : String(b.last_active || '').localeCompare(String(a.last_active || '')));

function renderPeople() {
  const v = S.peopleView ??= { f: EMPTY_PF(), sort: 'active', seg: null, billQ: '', sel: new Set() };
  if (!S.peopleLoaded && !DEMO) { DB.loadPeople().then(() => rerenderKeep()).catch(e => toast(e.message, true)); return `<div class="peoplewrap"><div class="dashhead"><h1>People</h1></div><div class="pempty">Loading people…</div></div>`; }
  const all = S.people || [], f = v.f;
  v.sel ??= new Set(); for (const id of [...v.sel]) if (!personById(id)) v.sel.delete(id);
  const rows = sortPeople(all.filter(p => peopleMatch(p, f)), v.sort);
  const tags = [...new Set(all.flatMap(p => p.tags || []))].sort();
  const sds = [...new Set(all.map(p => p.senate_district).filter(Boolean))].sort((a, b) => a - b), hds = [...new Set(all.map(p => p.house_district).filter(Boolean))].sort((a, b) => a - b);
  const seg = v.seg && (S.segments || []).find(x => x.id === v.seg);
  const changed = seg && JSON.stringify(pfClean(f)) !== JSON.stringify(pfClean({ ...EMPTY_PF(), ...seg.filter }));
  const opt = (val, label, cur) => `<option value="${esc(val)}" ${String(cur) === String(val) ? 'selected' : ''}>${esc(label)}</option>`;
  const billsPicked = f.bills.map(id => billById(id)).filter(Boolean);
  const row = p => `<div class="prow2 ${v.sel.has(p.id) ? 'sel' : ''}" data-personopen="${p.id}">
      <input type="checkbox" class="psel" data-psel="${p.id}" ${v.sel.has(p.id) ? 'checked' : ''} aria-label="select">
      <div class="ppn"><b>${esc(personName(p))}</b><span class="muted">${esc(p.email)}${p.phone ? ` · ${esc(p.phone)}` : ''}</span></div>
      <div class="ppw">${esc(whereOf(p)) || '<span class="muted">—</span>'}</div>
      <div class="ppc">${(p.bill_ids || []).length || '<span class="muted">—</span>'}</div>
      <div class="ppc">${p.actions || '<span class="muted">—</span>'}</div>
      <div class="ppc">${p.emails_sent ? `${p.emails_sent} · ${p.emails_opened}` : '<span class="muted">—</span>'}</div>
      <div class="ppl">${p.last_active ? fmtDate(p.last_active) : '—'}</div>
      <div class="ppt">${p.has_account ? '' : '<span class="chipx contact">contact</span>'}${p.action_optin ? '<span class="chipx ok">alerts</span>' : ''}${p.bounced_at ? '<span class="chipx hot">bounced</span>' : ''}${(p.tags || []).slice(0, 3).map(t => `<span class="chipx">${esc(t)}</span>`).join('')}</div>
    </div>`;
  const segChips = (S.segments || []).map(x => `<button class="segchip ${v.seg === x.id ? 'on' : ''}" data-seg="${x.id}" title="${esc(JSON.stringify(x.filter))}">${esc(x.name)} <small>${segmentPeople(x.id).length}</small></button>`).join('');
  return `<div class="peoplewrap">
    <div class="dashhead"><h1>People</h1><span class="sub">Everyone HIPHI knows, and what they follow and do.</span></div>
    <div class="segstrip">${segChips}${(S.segments || []).length ? '' : '<span class="tok">No saved segments yet. Filter below, then Save as segment.</span>'}</div>
    <div class="ifilters pfilters ${v.more ? 'open' : ''}">
      <input type="search" id="pp-q" placeholder="Name, email or phone…" value="${esc(f.q)}" autocomplete="off">
      <select id="pp-island"><option value="">Any island</option>${ISLANDS.map(i => opt(i, i, f.islands[0] || '')).join('')}</select>
      <select id="pp-sd" class="sec2"><option value="">Senate district</option>${sds.map(d => opt(d, `SD ${d}`, f.senate[0] || '')).join('')}</select>
      <select id="pp-hd" class="sec2"><option value="">House district</option>${hds.map(d => opt(d, `HD ${d}`, f.house[0] || '')).join('')}</select>
      <select id="pp-camp" class="sec2"><option value="">Follows a bill in…</option>${(S.campaigns || []).map(c => opt(c.id, c.name, f.campaigns[0] || '')).join('')}</select>
      <select id="pp-list" class="sec2"><option value="">Follows the list…</option>${(S.lists || []).map(l => opt(l.id, l.title, f.lists[0] || '')).join('')}</select>
      <span class="billpick sec2"><input id="pp-bill" list="pp-bills" placeholder="Follows bill… (HB1563)" value="${esc(v.billQ)}" autocomplete="off"><datalist id="pp-bills">${S.bills.filter(b => b.is_public).slice(0, 800).map(b => `<option value="${esc(b.bill_number)}">${esc(blurb(b, 50))}</option>`).join('')}</datalist>${billsPicked.map(b => `<span class="chipx t">${esc(b.bill_number)} <button class="x" data-unbill="${b.id}">✕</button></span>`).join('')}</span>
      <select id="pp-tag" class="sec2"><option value="">Any tag</option>${tags.map(t => opt(t, t, f.tags[0] || '')).join('')}</select>
      <select id="pp-int" class="sec2"><option value="">Any interest</option>${INTERESTS.map(([k, l]) => opt(k, l, f.interests[0] || '')).join('')}</select>
      <select id="pp-acct" class="sec2">${opt('any', 'Accounts and contacts', f.account)}${opt('yes', 'Accounts only', f.account)}${opt('no', 'Contacts only', f.account)}</select>
      <select id="pp-active" class="sec2"><option value="0">Any time</option>${[7, 30, 90].map(d => opt(d, `Active in ${d} days`, f.active_days)).join('')}</select>
      <label class="row sec2"><input type="checkbox" id="pp-optin" ${f.optin ? 'checked' : ''}> Opted in to action alerts</label>
      <label class="row sec2"><input type="checkbox" id="pp-acted" ${f.acted ? 'checked' : ''}> Took an action</label>
      <select id="pp-sort">${opt('active', 'Last active', v.sort)}${opt('score', 'Most engaged', v.sort)}${opt('newest', 'Newest', v.sort)}${opt('name', 'By name', v.sort)}</select>
      <span class="tok fcount">${rows.length} of ${all.length}</span>
      ${pfEmpty(f) ? '' : '<button class="linkbtn fclear" id="pp-clear">clear filters</button>'}
      <button class="linkbtn pfmore" id="pp-more">${v.more ? 'fewer filters' : 'more filters'}</button>
    </div>
    <div class="btns segbtns">
      ${pfEmpty(f) ? '' : seg && !changed ? `<span class="tok">Segment “${esc(seg.name)}”</span>` : seg && changed ? `<button class="btn sm" id="pp-segupdate">Update “${esc(seg.name)}”</button><button class="btn sm ghost" id="pp-segsave">Save as a new segment</button>` : `<button class="btn sm" id="pp-segsave">Save as segment</button>`}
      ${seg ? `<button class="btn sm ghost" data-alertnew="s:${seg.id}">✉ Email this segment</button><button class="linkbtn danger" id="pp-segdel">delete segment</button>` : ''}
      <span class="grow"></span>
      <button class="btn sm ghost" id="pp-add">＋ Add a person</button>
      ${S.me?.is_admin ? `<button class="btn sm ghost" id="pp-import">Import CSV</button><input type="file" id="pp-file" accept=".csv,text/csv" hidden><button class="btn sm ghost" id="pp-export">Export ${rows.length === all.length ? 'all' : 'these'} as CSV</button>` : ''}
    </div>
    ${v.sel.size ? `<div class="bulkbar"><b>${v.sel.size} selected</b>
      <input id="pb-tag" placeholder="tag…" list="pb-tags" autocomplete="off"><datalist id="pb-tags">${tags.map(t => `<option value="${esc(t)}">`).join('')}</datalist><button class="btn sm" id="pb-tagadd">Add tag</button><button class="btn sm ghost" id="pb-tagrm">Remove tag</button>
      <span class="sep"></span>
      <input id="pb-fup" placeholder="follow-up for each…" maxlength="300"><input type="date" id="pb-fupdue"><select id="pb-fupwho">${S.advocates.filter(x => x.is_active).map(x => `<option value="${x.id}" ${x.id === S.me?.id ? 'selected' : ''}>${esc(x.full_name.split(' ')[0])}</option>`).join('')}</select><button class="btn sm" id="pb-fupadd">Add follow-up</button>
      <span class="sep"></span><button class="linkbtn" id="pb-clear">clear selection</button></div>` : ''}
    <div class="ptable">
      <div class="prow2 head"><input type="checkbox" class="psel" id="pp-selall" ${rows.length && rows.slice(0, 500).every(p => v.sel.has(p.id)) ? 'checked' : ''} title="Select everyone shown"><div>Person</div><div>Where</div><div class="ppc" title="bills followed">Bills</div><div class="ppc" title="testimony, emails to chairs, hearings attended, shares">Actions</div><div class="ppc" title="emails sent · opened">Emails</div><div>Last active</div><div></div></div>
      ${rows.slice(0, 500).map(row).join('') || '<div class="pempty">Nobody matches.</div>'}
      ${rows.length > 500 ? `<div class="pempty">Showing the first 500 of ${rows.length}. Narrow the filters or export.</div>` : ''}
    </div>
  </div>`;
}
async function openPerson(id) { if (!personById(id)) { try { await DB.ensurePerson(id); } catch (e) { return toast(e.message, true); } } if (!personById(id)) return toast('That person is no longer in People', true); S.personOpen = id; render(); }
function wirePeople() {
  const v = S.peopleView, f = v.f;
  const keep = () => { const y = scrollY; render(); scrollTo(0, y); };
  const focusQ = () => { const n = $('#pp-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
  $('#pp-q').oninput = () => { f.q = $('#pp-q').value; clearTimeout(v.t); v.t = setTimeout(() => { keep(); focusQ(); }, 180); };
  const one = (id, key, conv = x => x) => { const el = $(id); if (el) el.onchange = () => { const val = el.value; f[key] = val ? [conv(val)] : []; keep(); }; };
  one('#pp-island', 'islands'); one('#pp-sd', 'senate', Number); one('#pp-hd', 'house', Number); one('#pp-camp', 'campaigns'); one('#pp-list', 'lists'); one('#pp-tag', 'tags'); one('#pp-int', 'interests');
  $('#pp-acct').onchange = () => { f.account = $('#pp-acct').value; keep(); };
  $('#pp-active').onchange = () => { f.active_days = Number($('#pp-active').value); keep(); };
  $('#pp-optin').onchange = () => { f.optin = $('#pp-optin').checked; keep(); };
  $('#pp-acted').onchange = () => { f.acted = $('#pp-acted').checked; keep(); };
  $('#pp-sort').onchange = () => { v.sort = $('#pp-sort').value; keep(); };
  $('#pp-bill').onchange = () => { const q = $('#pp-bill').value.trim().toUpperCase().replace(/\s+/g, ''); const b = S.bills.find(x => x.bill_number === q); if (b) { if (!f.bills.includes(b.id)) f.bills.push(b.id); v.billQ = ''; keep(); } else v.billQ = $('#pp-bill').value; };
  document.querySelectorAll('[data-unbill]').forEach(el => el.onclick = () => { f.bills = f.bills.filter(id => id !== el.dataset.unbill); keep(); });
  // selection and bulk actions
  const shown = () => sortPeople(S.people.filter(p => peopleMatch(p, f)), v.sort).slice(0, 500);
  document.querySelectorAll('[data-psel]').forEach(el => { el.onclick = e => e.stopPropagation(); el.onchange = () => { if (el.checked) v.sel.add(el.dataset.psel); else v.sel.delete(el.dataset.psel); keep(); }; });
  $('#pp-selall') && ($('#pp-selall').onchange = () => { const on = $('#pp-selall').checked; for (const p of shown()) { if (on) v.sel.add(p.id); else v.sel.delete(p.id); } keep(); });
  $('#pb-clear') && ($('#pb-clear').onclick = () => { v.sel.clear(); keep(); });
  const ids = () => [...v.sel];
  $('#pb-tagadd') && ($('#pb-tagadd').onclick = async () => { const tag = $('#pb-tag').value.trim(); if (!tag) return; try { const n = await DB.bulkTag(ids(), tag, true); toast(`Tagged ${n}`); keep(); } catch (e) { toast(e.message, true); } });
  $('#pb-tagrm') && ($('#pb-tagrm').onclick = async () => { const tag = $('#pb-tag').value.trim(); if (!tag) return; try { const n = await DB.bulkTag(ids(), tag, false); toast(`Removed from ${n}`); keep(); } catch (e) { toast(e.message, true); } });
  $('#pb-fupadd') && ($('#pb-fupadd').onclick = async () => { const what = $('#pb-fup').value.trim(); if (!what) return; if (!confirm(`Add “${what}” as a follow-up on ${v.sel.size} people for ${$('#pb-fupwho').selectedOptions[0].textContent}?`)) return; try { const n = await DB.bulkFollowup(ids(), $('#pb-fupwho').value, what, $('#pb-fupdue').value || null); toast(`${n} follow-ups added`); v.sel.clear(); keep(); } catch (e) { toast(e.message, true); } });
  $('#pp-clear') && ($('#pp-clear').onclick = () => { v.f = EMPTY_PF(); v.seg = null; keep(); });
  $('#pp-more') && ($('#pp-more').onclick = () => { v.more = !v.more; keep(); });
  document.querySelectorAll('[data-seg]').forEach(el => el.onclick = () => { const sg = S.segments.find(x => x.id === el.dataset.seg); if (v.seg === sg.id) { v.seg = null; v.f = EMPTY_PF(); } else { v.seg = sg.id; v.f = { ...EMPTY_PF(), ...JSON.parse(JSON.stringify(sg.filter)) }; if (Object.keys(pfClean(v.f)).some(k => !['q', 'islands'].includes(k))) v.more = true; } keep(); });
  $('#pp-segsave') && ($('#pp-segsave').onclick = async () => { const name = prompt('Name this segment (it shows on the Emails page too)'); if (!name || name.trim().length < 2) return; try { const sg = await DB.saveSegment({ name: name.trim(), filter: pfClean(f) }); v.seg = sg.id; toast('Segment saved'); keep(); } catch (e) { toast(e.message, true); } });
  $('#pp-segupdate') && ($('#pp-segupdate').onclick = async () => { const sg = S.segments.find(x => x.id === v.seg); try { await DB.saveSegment({ id: sg.id, name: sg.name, filter: pfClean(f) }); toast('Segment updated'); keep(); } catch (e) { toast(e.message, true); } });
  $('#pp-segdel') && ($('#pp-segdel').onclick = async () => { const sg = S.segments.find(x => x.id === v.seg); if (!confirm(`Delete the segment “${sg.name}”? People are not affected.`)) return; try { await DB.deleteSegment(sg.id); v.seg = null; keep(); } catch (e) { toast(e.message, true); } });
  $('#pp-add') && ($('#pp-add').onclick = async () => { const email = prompt('Email address of the person to add'); if (!email) return; const em = email.trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return toast('That is not an email address', true);
    const ex = S.people.find(p => p.email.toLowerCase() === em); if (ex) { S.personOpen = ex.id; return render(); }
    const name = prompt('Their name (optional)') || ''; try { const p = await DB.addPerson({ email: em, name: name.trim() || null, tags: [], interests: [] }); S.personOpen = p.id; toast('Added'); render(); } catch (e) { toast(e.message, true); } });
  $('#pp-export') && ($('#pp-export').onclick = () => { const rows = sortPeople(S.people.filter(p => peopleMatch(p, f)), v.sort); exportPeopleCSV(rows); });
  $('#pp-import') && ($('#pp-import').onclick = () => $('#pp-file').click());
  $('#pp-file') && ($('#pp-file').onchange = async () => { const file = $('#pp-file').files[0]; if (!file) return; const text = await file.text(); const { rows, cols } = parsePeopleCSV(text);
    if (!rows.length) return toast(`No rows with an email address found (columns: ${cols.join(', ')})`, true);
    if (!confirm(`Import ${rows.length} people from ${file.name}? Existing people are updated, never blanked; new ones are added as contacts. ${rows.filter(r => r.action_alerts).length} are marked as opted in to action alerts.`)) return;
    try { const r = await DB.importPeople(rows, file.name); toast(`Imported: ${r.added} added, ${r.updated} updated, ${r.skipped} skipped`); keep(); } catch (e) { toast(e.message, true); } });
}
// CSV in: any column order; we look for email, name (or first + last), phone, tags, interests, and an opt-in column (subscribed / opt in / action alerts)
function parsePeopleCSV(text) {
  const lines = []; let cur = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (inQ) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; } else field += c; }
    else if (c === '"') inQ = true; else if (c === ',') { cur.push(field); field = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; cur.push(field); lines.push(cur); cur = []; field = ''; } else field += c; }
  if (field || cur.length) { cur.push(field); lines.push(cur); }
  const head = (lines.shift() || []).map(h => h.trim().toLowerCase());
  const col = (...names) => head.findIndex(h => names.some(n => h === n || h.includes(n)));
  const ci = { email: col('email', 'e-mail'), name: col('full name', 'name'), first: col('first'), last: col('last', 'surname'), phone: col('phone', 'mobile', 'cell'), tags: col('tags', 'groups', 'labels'), interests: col('interests'), optin: col('opt', 'subscribed', 'action alerts', 'consent', 'status') };
  const yes = x => /^(yes|true|1|subscribed|opted?[ -]?in|active)$/i.test(String(x || '').trim());
  const rows = [];
  for (const l of lines) { if (ci.email < 0) break; const email = (l[ci.email] || '').trim(); if (!email.includes('@')) continue;
    const name = ci.name >= 0 && !(ci.name === ci.first) ? (l[ci.name] || '').trim() : [l[ci.first], l[ci.last]].filter(Boolean).join(' ').trim();
    rows.push({ email, name: name || null, phone: ci.phone >= 0 ? (l[ci.phone] || '').trim() || null : null,
      tags: ci.tags >= 0 ? (l[ci.tags] || '').split(/[;,|]/).map(x => x.trim()).filter(Boolean) : [], interests: ci.interests >= 0 ? (l[ci.interests] || '').split(/[;,|]/).map(x => x.trim().toLowerCase()).filter(x => INTERESTS.some(([k]) => k === x)) : [],
      action_alerts: ci.optin >= 0 ? yes(l[ci.optin]) : null }); }
  return { rows, cols: head };
}
function exportPeopleCSV(rows) {
  const q = x => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const head = ['name', 'email', 'phone', 'island', 'senate_district', 'house_district', 'account', 'action_alerts', 'bills_followed', 'actions', 'emails_sent', 'emails_opened', 'tags', 'interests', 'last_active', 'engagement'];
  const lines = [head.join(',')].concat(rows.map(p => [p.name, p.email, p.phone, p.island, p.senate_district, p.house_district, p.has_account ? 'yes' : 'no', p.action_optin ? 'yes' : 'no', (p.bill_ids || []).map(id => billById(id)?.bill_number || '').filter(Boolean).join(' '), p.actions, p.emails_sent, p.emails_opened, (p.tags || []).join('; '), (p.interests || []).join('; '), p.last_active ? String(p.last_active).slice(0, 10) : '', p.score].map(q).join(',')));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv' })); a.download = `hiphi-people-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
}

// The profile drawer: who they are, what they follow and did, notes, follow-ups, the editable details.
function personDrawerHTML(p) {
  const notes = S.peopleNotes[p.id], tl = S.personTL[p.id];
  if (!notes) DB.personNotes(p.id).then(() => rerenderKeep()).catch(() => {});
  if (!tl) DB.personTimeline(p.id).then(() => rerenderKeep()).catch(() => {});
  const bills = (p.bill_ids || []).map(id => billById(id)).filter(Boolean).sort((a, b) => (a.priority || 9) - (b.priority || 9) || a.bill_number.localeCompare(b.bill_number));
  const lists = (p.list_ids || []).map(id => (S.lists || []).find(l => l.id === id)).filter(Boolean);
  const fups = (S.followups || []).filter(f => f.person_id === p.id && !f.done_at);
  const ed = S.personEdit === p.id, a = S.pdAddr || {};
  const state = [p.has_account ? `Account since ${fmtDate(p.signed_up_at || p.created_at)}` : `Contact · ${p.source === 'import' ? `imported${p.source_note ? ' from ' + esc(p.source_note) : ''}` : 'added by hand'} ${fmtDate(p.created_at)}`,
    p.action_optin ? '✓ action alerts' : '✗ no action alerts', p.hearing_optin ? '✓ hearing alerts' : '', p.unsubscribed_at ? `unsubscribed ${fmtDate(p.unsubscribed_at)}` : '', p.bounced_at ? `<span class="hot">email bounced ${fmtDate(p.bounced_at)}</span>` : ''].filter(Boolean).join(' · ');
  const tlRow = e => `<div class="tlrow"><span class="tlwhen">${fmtDate(e.at)}</span><span class="tlk ${esc(e.kind)}">${e.kind === 'follow' ? '★' : e.kind === 'action' ? '✔' : e.kind === 'open' || e.kind === 'click' ? '✉' : e.kind === 'email' ? '✉' : e.kind === 'bounce' ? '⚠' : '•'}</span><span>${e.bill_id && billById(e.bill_id) ? `<a data-bill-open="${e.bill_id}">${esc(e.label)}</a>` : esc(e.label)}</span></div>`;
  const details = ed ? `<div class="pdform">
      <label class="row"><span>Name</span><input id="pd-name" value="${esc(p.name || '')}" maxlength="120"></label>
      <label class="row"><span>Phone</span><input id="pd-phone" value="${esc(p.phone || '')}" maxlength="40" placeholder="808-555-0100"></label>
      <label class="row legbox"><span>Districts</span><span class="grow"><input id="pd-addr" value="${esc(a.q ?? '')}" placeholder="Type an address to find the districts — the address itself is not kept" autocomplete="off">${a.results?.length && !a.picked ? `<div class="legsug">${a.results.map((x, i) => `<button data-pdpick="${i}"><span class="sk">📍</span>${esc(x.label)}</button>`).join('')}</div>` : ''}</span></label>
      <div class="tok pdd"><b id="pd-dist">${a.picked ? (a.sd ? `Senate ${a.sd} · House ${a.hd} · ${esc(islandOf(a.sd) || '')}` : 'unknown for that address') : p.senate_district ? `Senate ${p.senate_district} · House ${p.house_district} · ${esc(p.island || '')}` : 'unknown'}</b>${p.senate_district || a.picked ? ' · <button class="linkbtn" id="pd-distclear" type="button">clear</button>' : ''} <span class="muted">Only the districts are stored; street addresses stay private to the person.</span></div>
      <div class="tok">Interests</div><div class="pdchecks">${INTERESTS.map(([k, l]) => `<label class="row"><input type="checkbox" data-pdint="${k}" ${(p.interests || []).includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
      <label class="row"><span>Tags</span><input id="pd-tags" value="${esc((p.tags || []).join(', '))}" placeholder="volunteer, donor, media…"></label>
      ${p.has_account ? '' : `<label class="row"><input type="checkbox" id="pd-optin" ${p.action_alerts ? 'checked' : ''}> Opted in to action alerts (on the old list) </label>`}
      <div class="btns"><button class="btn sm" id="pd-save">Save</button><button class="btn sm ghost" id="pd-cancel">Cancel</button></div>
    </div>` : `<div class="pdfacts">
      ${def2('Where', whereOf(p) || '<span class="muted">unknown</span>')}
      ${def2('Interests', (p.interests || []).map(k => INTERESTS.find(x => x[0] === k)?.[1] || k).join(' · ') || '<span class="muted">none noted</span>')}
      ${def2('Tags', (p.tags || []).map(t => `<span class="chipx">${esc(t)}</span>`).join(' ') || '<span class="muted">none</span>')}
      <div class="btns"><button class="btn sm ghost" id="pd-edit">Edit details</button></div>
    </div>`;
  return `<div class="scrim" id="pscrim"></div>
  <div class="drawer v2 persondrawer">
    <div class="dhead"><button class="close" id="pclose">✕</button>
      <h2>${esc(personName(p))}</h2>
      <div class="sub"><a href="mailto:${esc(p.email)}">${esc(p.email)}</a>${p.phone ? ` · <a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>` : ''}</div>
      <div class="sub muted">${state}</div>
      <div class="pdstats"><span><b>${bills.length}</b> bills followed</span><span><b>${p.actions || 0}</b> actions${p.testimonies ? ` (${p.testimonies} testimony)` : ''}</span><span><b>${p.emails_sent || 0}</b> emails · <b>${p.emails_opened || 0}</b> opened · <b>${p.emails_clicked || 0}</b> clicked</span><span title="follows + actions×5 + clicks×2 + a quarter point per open"><b>${p.score || 0}</b> engagement</span></div>
    </div>
    <div class="dbody">
      <div class="sec">Details</div>${details}
      <div class="sec">Follows <span class="tok">${bills.length} bills${lists.length ? ` · ${lists.length} lists` : ''}</span></div>
      ${bills.length ? `<div class="pdbills">${bills.map(b => `<div class="lbill" data-bill-open="${b.id}"><b>${esc(billNum(b))}</b> <span class="muted">${esc(blurb(b, 70))}</span></div>`).join('')}</div>` : '<p class="muted">No bills yet.</p>'}
      ${lists.length ? `<div class="lchips">${lists.map(l => `<span class="chipx t">☰ ${esc(l.title)}</span>`).join('')}</div>` : ''}
      <div class="sec">Follow-ups <span class="tok">a task on this person, shown in Action needed for whoever owns it</span></div>
      ${fups.map(x => `<div class="pdfup"><span><b>${esc(x.what)}</b> · ${esc(advocate(x.advocate_id)?.full_name?.split(' ')[0] || '?')}${x.due ? ` · due ${fmtDate(x.due + 'T12:00:00-10:00')}` : ''}</span><button class="btn sm ghost" data-fupdone="${x.id}">Done</button></div>`).join('')}
      <div class="pdfupadd"><input id="pd-fup" placeholder="e.g. Call before the EDU hearing" maxlength="300"><input type="date" id="pd-fupdue"><select id="pd-fupwho">${S.advocates.filter(x => x.is_active).map(x => `<option value="${x.id}" ${x.id === S.me?.id ? 'selected' : ''}>${esc(x.full_name.split(' ')[0])}</option>`).join('')}</select><button class="btn sm" id="pd-fupadd">Add</button></div>
      <div class="sec">Notes <span class="tok">team only</span></div>
      <div class="chatadd"><textarea id="pd-note" rows="2" placeholder="e.g. Spoke 3/2 — will testify in person on HB 1563" maxlength="4000"></textarea><button class="btn sm" id="pd-noteadd">Add note</button></div>
      ${notes ? (notes.length ? notes.map(n => `<div class="lnote2"><div class="lnh"><b>${esc(advocate(n.advocate_id)?.full_name || 'Someone')}</b> <span class="muted">${fmtDate(n.created_at)}</span>${n.advocate_id === S.me?.id || S.me?.is_admin ? ` <button class="linkbtn" data-pnotedel="${n.id}">delete</button>` : ''}</div><div>${esc(n.body)}</div></div>`).join('') : '<p class="muted">No notes yet.</p>') : '<p class="muted">Loading…</p>'}
      <div class="sec">Timeline</div>
      <div class="pdtl">${tl ? (tl.length ? tl.slice(0, 60).map(tlRow).join('') : '<p class="muted">Nothing yet.</p>') : '<p class="muted">Loading…</p>'}</div>
      ${S.me?.is_admin ? `<div class="btns" style="margin-top:18px"><button class="linkbtn" id="pd-merge">Merge another person into this one…</button><button class="linkbtn danger" id="pd-delete">Delete this person</button></div>` : ''}
    </div>
  </div>`;
}
const def2 = (k, v) => `<div class="krow"><b>${k}</b><span>${v}</span></div>`;
function wirePersonDrawer() {
  document.querySelectorAll('[data-personopen]').forEach(el => el.onclick = () => openPerson(el.dataset.personopen));   // People rows and Action needed follow-ups
  const p = S.personOpen && personById(S.personOpen); if (!p) return;
  const close = () => { S.personOpen = null; S.personEdit = null; S.pdAddr = null; render(); };
  $('#pclose').onclick = close; $('#pscrim').onclick = close;
  document.querySelectorAll('.persondrawer [data-bill-open]').forEach(el => el.onclick = e => { e.stopPropagation(); S.personOpen = null; openDrawer(el.dataset.billOpen); });
  $('#pd-edit') && ($('#pd-edit').onclick = () => { S.personEdit = p.id; S.pdAddr = null; rerenderKeep(); });
  $('#pd-cancel') && ($('#pd-cancel').onclick = () => { S.personEdit = null; S.pdAddr = null; rerenderKeep(); });
  $('#pd-addr') && ($('#pd-addr').oninput = () => { const q = $('#pd-addr').value; S.pdAddr = { ...(S.pdAddr || {}), q, picked: false }; clearTimeout(S.pdT); S.pdT = setTimeout(async () => { if (!looksLikeAddress(q)) return; try { const results = await geoSuggest(q); if ((S.pdAddr || {}).q === q) { S.pdAddr.results = results; const box = $('#pd-addr')?.parentElement; const old = box?.querySelector('.legsug'); old && old.remove(); if (results.length && box) { box.insertAdjacentHTML('beforeend', `<div class="legsug">${results.map((x, i) => `<button data-pdpick="${i}"><span class="sk">📍</span>${esc(x.label)}</button>`).join('')}</div>`); wirePicks(); } } } catch {} }, 250); });
  const wirePicks = () => document.querySelectorAll('[data-pdpick]').forEach(el => el.onclick = async () => { const x = S.pdAddr.results[Number(el.dataset.pdpick)]; if (!x) return; try { const d = await geoDistricts(x); S.pdAddr = { q: '', results: [], picked: true, sd: d.senate || null, hd: d.house || null }; $('#pd-addr').value = ''; $('#pd-dist').textContent = d.found ? `Senate ${d.senate} · House ${d.house} · ${islandOf(d.senate) || ''}` : 'unknown for that address'; document.querySelector('#pd-addr')?.parentElement.querySelector('.legsug')?.remove(); } catch { toast('Could not look that up', true); } });
  wirePicks();
  $('#pd-distclear') && ($('#pd-distclear').onclick = () => { S.pdAddr = { q: '', results: [], picked: true, sd: null, hd: null }; $('#pd-addr').value = ''; $('#pd-dist').textContent = 'unknown'; });
  $('#pd-save') && ($('#pd-save').onclick = async () => { const a = S.pdAddr || {}; const patch = { name: $('#pd-name').value.trim() || null, phone: $('#pd-phone').value.trim() || null,
      interests: [...[...document.querySelectorAll('[data-pdint]')].filter(el => el.checked).map(el => el.dataset.pdint), ...(p.interests || []).filter(k => !INTERESTS.some(([i]) => i === k))], tags: $('#pd-tags').value.split(/[,;]/).map(x => x.trim()).filter(Boolean) };
    if (a.picked) { patch.senate_district = a.sd; patch.house_district = a.hd; }
    if ($('#pd-optin')) patch.action_alerts = $('#pd-optin').checked;
    try { await DB.savePerson(p.id, patch); S.personEdit = null; S.pdAddr = null; toast('Saved'); rerenderKeep(); } catch (e) { toast(e.message, true); } });
  $('#pd-fupadd') && ($('#pd-fupadd').onclick = async () => { const what = $('#pd-fup').value.trim(); if (!what) return; try { await DB.addFollowup(p.id, $('#pd-fupwho').value, what, $('#pd-fupdue').value || null); toast('Follow-up added'); rerenderKeep(); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-fupdone]').forEach(el => el.onclick = async () => { try { await DB.doneFollowup(isNaN(el.dataset.fupdone) ? el.dataset.fupdone : Number(el.dataset.fupdone)); rerenderKeep(); } catch (e) { toast(e.message, true); } });
  $('#pd-noteadd') && ($('#pd-noteadd').onclick = async () => { const body = $('#pd-note').value.trim(); if (!body) return; try { await DB.addPersonNote(p.id, body); toast('Note added'); rerenderKeep(); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-pnotedel]').forEach(el => el.onclick = async () => { try { await DB.delPersonNote(el.dataset.pnotedel, p.id); rerenderKeep(); } catch (e) { toast(e.message, true); } });
  $('#pd-merge') && ($('#pd-merge').onclick = async () => { const email = prompt(`Email of the duplicate to merge INTO ${personName(p)}. Its notes, follow-ups, tags and any account move here; the duplicate is deleted.`); if (!email) return; const d = S.people.find(x => x.email.toLowerCase() === email.trim().toLowerCase()); if (!d) return toast('No person with that email', true); if (d.id === p.id) return; if (!confirm(`Merge ${personName(d)} <${d.email}> into ${personName(p)}?`)) return; try { await DB.mergePeople(p.id, d.id); toast('Merged'); rerenderKeep(); } catch (e) { toast(e.message, true); } });
  $('#pd-delete') && ($('#pd-delete').onclick = async () => { if (!confirm(`Delete ${personName(p)} <${p.email}> from People? Their tracker account, if any, is not touched.`)) return; try { await DB.deletePerson(p.id); close(); } catch (e) { toast(e.message, true); } });
}

// ---- first-run checklist: five things a new teammate does once. Shown for the first 45 days (and in the sandbox),
// ticks itself as they do each one, and goes away for good when finished or dismissed.
const FR_KEY = DEMO ? 'hiphi_firstrun_demo' : 'hiphi_firstrun';
const frGet = () => { try { return JSON.parse(localStorage.getItem(FR_KEY) || '{}'); } catch { return {}; } };
const frSet = patch => { const o = { ...frGet(), ...patch }; try { localStorage.setItem(FR_KEY, JSON.stringify(o)); } catch {} return o; };
function firstRunMark() { const o = frGet(); if (o.dismissed) return; const p = {}; if (S.view === 'settings' && !o.settings) p.settings = 1; if (S.view === 'inbox' && !o.inbox) p.inbox = 1; if (S.view === 'help' && !o.help) p.help = 1; if (S.drawerBill && !o.bill) p.bill = 1; if (Object.keys(p).length) frSet(p); }
function firstRunHTML() {
  const o = frGet(), me = S.me; if (!me || o.dismissed) return '';
  const isNew = DEMO || (me.created_at && Date.now() - new Date(me.created_at) < 45 * 864e5); if (!isNew) return '';
  const mine = S.bills.filter(b => (S.assignments[b.id] || []).includes(me.id) || (S.followersBy?.[b.id] || []).includes(me.id)).length;
  const steps = [
    [!!o.settings, 'Check how the tracker reaches you', 'Slack messages and testimony reminders, in My settings', 'settings'],
    [mine >= 3, `Follow three bills you care about${mine ? ` · ${Math.min(mine, 3)} of 3` : ''}`, 'open a bill and press Follow; owned bills count', 'table'],
    [!!o.bill, 'Open one bill and read its Next box', 'it says what the bill needs and by when', null],
    [!!o.inbox, 'Look at your Inbox', 'the red number counts only what needs you', 'inbox'],
    [!!o.help, 'Read “Owning vs following” in Help', 'two minutes; it explains who is asked to do what', 'help'],
  ];
  const done = steps.filter(x => x[0]).length; if (done === steps.length) { frSet({ dismissed: 1 }); return ''; }
  const rowsHtml = steps.map(([ok, t, hint, view]) => `<div class="frrow ${ok ? 'ok' : ''}" ${view && !ok ? `data-view="${view}"` : ''}><span class="frc">${ok ? '✓' : ''}</span><span><b>${esc(t)}</b><small>${esc(hint)}</small></span></div>`).join('');
  return `<div class="frwrap"><details class="firstrun slim" id="firstrun" ${S.frOpen ? 'open' : ''}><summary><b>Getting started</b><span class="frbar" aria-hidden="true"><i style="width:${Math.round(done / steps.length * 100)}%"></i></span><span class="tok">${done} of ${steps.length} done</span></summary>${rowsHtml}</details><button class="linkbtn frhide" id="fr-dismiss" aria-label="Hide the getting started checklist">hide</button></div>`;
  return `<section class="firstrun"><div class="frh"><b>Getting started</b><span class="tok">${done} of ${steps.length} done</span><button class="linkbtn" id="fr-dismiss">hide this</button></div>
    ${steps.map(([ok, t, hint, view]) => `<div class="frrow ${ok ? 'ok' : ''}" ${view && !ok ? `data-view="${view}"` : ''}><span class="frc">${ok ? '✓' : ''}</span><span><b>${esc(t)}</b><small>${esc(hint)}</small></span></div>`).join('')}</section>`;
}
// Simple: Session setup and Help open as a list of section titles; a title opens its section. The open ones are
// remembered for the visit. Jump links, Help search and the page "?" buttons open what they point at.
const secKey = sec => sec.id || (sec.querySelector('h2')?.textContent || '').trim().slice(0, 40);
const syncSecAria = sec => { const b = sec.querySelector(':scope > h2 > .sfbtn'); if (b) b.setAttribute('aria-expanded', sec.classList.contains('open')); };
function foldSections() {
  if (!['setup', 'help'].includes(S.view)) return;
  S.secOpen ??= new Set();
  document.querySelectorAll('.setupwrap .settings > section, .settings.help > section').forEach(sec => {
    const h = sec.querySelector(':scope > h2'); if (!h) return;
    const q = S.view === 'help' && (S.helpQ || '').trim();
    const key = secKey(sec);   // read before the heading is rewrapped
    sec.classList.add('sfold'); sec.classList.toggle('open', q ? !sec.hidden : S.secOpen.has(key));
    let btn = h.querySelector(':scope > .sfbtn');
    if (!btn) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'sfbtn'; while (h.firstChild) btn.appendChild(h.firstChild); h.appendChild(btn); }
    btn.setAttribute('aria-expanded', sec.classList.contains('open'));
    btn.onclick = () => { const now = !sec.classList.contains('open'); if (now) S.secOpen.add(key); else S.secOpen.delete(key); sec.classList.toggle('open', now); btn.setAttribute('aria-expanded', now); };
  });
}
const openSection = el => { const sec = el?.closest('section.sfold') || (el?.matches?.('section.sfold') ? el : null); if (!sec) return; (S.secOpen ??= new Set()).add(secKey(sec)); sec.classList.add('open'); syncSecAria(sec); };
// Simple: panel and fold headings drop their colour emoji, so the page speaks with one icon style (the menu glyphs).
const LEAD_EMOJI = /^\s*(?:[\p{Extended_Pictographic}←-⇿⌀-⏿■-◿☀-➿](?:️|︎|‍[\p{Extended_Pictographic}])*\s*)+/u;
function plainIcons() {
  document.querySelectorAll('.ph > span:first-child, .bsumtitle, details.fold > summary > span:first-child, .pinnote > summary, .chan > b').forEach(el => {
    const t = el.firstChild; if (t && t.nodeType === 3 && LEAD_EMOJI.test(t.nodeValue)) t.nodeValue = t.nodeValue.replace(LEAD_EMOJI, '');
  });
}

// Every page opens the same way: the title, then the page tabs, then the filters, then the content.
function arrangeHeader() {
  const app = document.getElementById('app');
  const h1 = [...app.querySelectorAll('h1')].find(h => !h.closest('.rail, .top, .drawer, .scrim'));
  if (!h1) return;
  const head = h1.closest('.dashhead') || (h1.nextElementSibling?.matches('p.tok') ? h1.nextElementSibling : h1);
  const controls = app.querySelector(':scope > .controls');
  if (controls && h1.closest('.dashhead') && FILTER_VIEWS.includes(S.view)) controls.before(head);
  const tabs = app.querySelector('.pagetabs');
  if (tabs) head.after(tabs);
}
// Rows that open something on click can also be reached with Tab and opened with Enter or Space; fields without a
// visible label get a spoken one.
const ROW_SEL = '[data-bill]:not(a):not(button):not(select):not(input), [data-personopen]:not(button), [data-inbox], [data-idup], [data-alertopen]:not(button), [data-leg]:not(button), [data-view].frrow, [data-pwfold]';
const FIELD_NAMES = { 'leg-q': 'Search legislators by name, town, district or address', 'leg-ch': 'Chamber', 'leg-cm': 'Committee', 'pp-q': 'Search people', 'pp-island': 'Island', 'pp-sd': 'Senate district', 'pp-hd': 'House district', 'pp-camp': 'Coalition', 'pp-list': 'List', 'pp-tag': 'Tag', 'pp-int': 'Interest', 'pp-acct': 'Accounts or contacts', 'pp-active': 'Active in', 'pp-sort': 'Sort', 'addq': 'Search every introduced bill', 'help-q': 'Search Help', 'memo-who': 'Whose bills', 'memo-coal': 'Coalition', 'em-new': 'New alert about', 'inbox-q': 'Filter the Inbox', 'inbox-sort': 'Sort', 'st-mont': 'Morning reminder time', 'st-befh': 'Hours before the deadline', 'st-aftt': 'After-deadline reminder time', 'scopesel': 'Whose bills', 'stagef': 'Stage' };
function a11yPass() {
  document.querySelectorAll(ROW_SEL).forEach(el => { if (!el.hasAttribute('tabindex')) el.tabIndex = 0; if (!el.getAttribute('role') && el.tagName !== 'TR') el.setAttribute('role', 'button'); });
  document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea').forEach(el => {
    if ((el.labels && el.labels.length) || el.getAttribute('aria-label')) return;
    const name = FIELD_NAMES[el.id] || el.placeholder || el.title || (el.tagName === 'SELECT' ? el.options[0]?.textContent : '');
    if (name) el.setAttribute('aria-label', name.replace(/…$/, ''));
  });
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target; if (!(el instanceof Element) || !el.matches(ROW_SEL)) return;
  e.preventDefault(); e.stopImmediatePropagation(); el.click();
});
function renderHelp() {
  const row = (k, v) => `<div class="krow"><kbd>${esc(k)}</kbd><span>${esc(v)}</span></div>`;
  const def = (k, v) => `<div class="krow"><b>${k}</b><span>${v}</span></div>`;
  const sec = (id, title, inner) => `<section id="help-${id}"><h2>${title}</h2>${inner}</section>`;
  const nav = [['pages', 'Pages'], ['dash', 'The dashboard'], ['bill', 'A bill’s page'], ['own', 'Owning vs following'], ['testimony', 'Testimony'], ['auto', 'What happens on its own'], ['words', 'The Capitol’s words'], ['stages', 'Stages'], ['public', 'Public page & lists'], ['where', 'Where things live'], ['keys', 'Shortcuts']];
  return `<div class="settings help"><h1>Help</h1>
    <input type="search" id="help-q" placeholder="Search Help: a word, a page, a stage…" autocomplete="off" value="${esc(S.helpQ || '')}">
    <p class="tok" id="help-none" hidden>Nothing in Help mentions that. Try a shorter word.</p>
    <p class="helpnav" ${'hidden'}>${nav.map(([id, l]) => `<a data-jump="help-${id}">${l}</a>`).join(' · ')}</p>
    ${sec('pages', 'What each page is for', `
      ${def('Dashboard', 'Your day: what is waiting on you, this week’s hearings, and where every bill stands.')}
      ${def('Inbox', 'Messages, testimony steps and reminders that need you (the badge counts only these), plus official updates on your bills.')}
      ${def('New bills', 'Search any bill in the session and track it, or decide on the new ones that match your coalitions’ keywords.')}
      ${def('All bills', 'Every tracked bill as a table: sort, filter, tick several and change owner, position, priority, coalition or list at once. Export CSV.')}
      ${def('Legislators', 'Every senator and representative from the Capitol\u2019s pages: district and the places it covers, committees, contact, their record on our bills, and the team\u2019s notes. Refreshed daily.')}
      ${def('People', 'The CRM: everyone HIPHI knows. Accounts from the public page and imported contacts, with what they follow, what they did, which emails they opened, their districts (never their street address), tags, notes and follow-ups. Filter, save a segment, email it.')}
      ${def('Lists', 'Curated sets of public bills the public can follow with one tap.')}
      ${def('Emails', 'Action alerts to the public: written by an admin or the coalition owner about a bill or a list, sent from their own address to the followers who asked for them, after a second person approves. Hearing alerts need nobody: one email a day per person, bundled.')}
      ${def('Weekly memo', 'A memo that writes itself from the bills you own or follow (or everyone’s, or one coalition): hearings, movement, risk, how to help. Copy it; nothing is sent.')}
      ${def('Settings', 'My settings: how the tracker reaches you (Slack DMs, email, testimony reminders). Session setup (admins): the calendar, coalitions, connections, the embed.')}
      ${def('Session setup', 'Admins: the session calendar, the import, coalitions, connections, session days, the website embed.')}`)}
    ${sec('dash', 'The dashboard', `
      <p><b>Whose bills</b> (My bills, Everyone, a teammate) and the <b>filters</b> narrow every section on the page. Counts on the chips tell you what you would get before you click. What is on shows as tags under the bar; each × removes one.</p>
      ${def('Action needed', '<b>Yours</b> is the next step on a draft that belongs to you (write, revise, approve, file). <b>Open to anyone</b> is unclaimed: a bill with no draft, a draft written for an older version, a P1 stuck without a hearing, a hearing with no public ask. Take one and it is yours. Five rows show, plus anything due within 24 hours; the clock on the left says how long until it is due or the hearing starts. <b>Waiting on others</b> is the team’s open testimony steps, folded until you open it.')}
      ${def('This week', 'Hearings on these bills, Monday to Sunday, one card per bill: time, room, the draft’s state, who is attending, when testimony is due. Arrows page by week; n and p do too.')}
      ${def('Where every bill stands', 'Closed, it shows four figures: bills that need a hearing, bills with a hearing scheduled, bills through committee, and days to the next deadline with how many bills must be heard by then. Open, it adds the session steps (one per deadline, Today marked) and three columns of cards: bill, what it is about, what is needed next, and the date. Green edge = support, red = oppose, gold = comments.')}
      ${def('News on your bills', 'Official actions (referrals, votes, hearings posted) are in the Inbox under Updates.')}
      ${def('Did not advance', 'Bills that missed a deadline, were deferred or failed a vote, with why: Bills, then the Did not advance tab.')}`)}
    ${sec('bill', 'A bill’s page', `
      <p>Top: the plain summary, position, owner, coalition, Follow and Copy link. Then the stage rail, the last official action (click to read all of it) and the <b>Next</b> card: the hearing with time, room and video link, when testimony is due, the draft with its next step, and who is attending.</p>
      ${def('Details', 'Committee and chair, referrals in both chambers, sponsors, companion, the official description and title, the video link, the Capitol source. At the bottom, the <b>Timeline</b> fold: every official action and everything the team logged.')}
      ${def('Pathway', 'The pathway to victory: every committee the bill still has to get through, with its chair, vice chair and members. Committees already passed show their chair; the other chamber\u2019s committees are predicted from the companion bill or the House \u2194 Senate map in Session setup. Set a stance (yes, leaning, unknown, no) and a note per person; the header counts the votes. Team only.')}
      ${def('Team', 'Position, priority, owner, stage override, coalitions. Changes save as you make them.')}
      ${def('Public', 'Which lists the bill is on, the one-sentence summary and the ask the public sees, and whether it shows on the public page at all.')}
      ${def('Chat', 'The pinned team note (never public, context that should outlive the thread), tasks, and the team thread on this bill. Owners, followers and anyone @mentioned get a Slack DM; new messages also land in the Inbox.')}
      ${def('Hover or tap', 'Stage names, committee codes and the priority badge explain themselves when you hover, focus or tap them.')}`)}
    ${sec('own', 'Owning vs following', `
      <p>The <b>owner</b> is responsible: drafts are created for the owner, and the steps in Action needed are the owner’s (or the person who submitted the draft, or an approver). <b>Following</b> a bill puts it in My bills, your calendar and your Inbox, and gets you the chat DMs. It never gives you a task. Everyone can follow anything; only admins change owners in bulk.</p>`)}
    ${sec('testimony', 'Testimony: Write → Review → Approve → File', `
      <p>The hearing notice arrives and a draft Doc is created in Drive for the owner. The owner writes it and presses <b>Submit for review</b>. An admin approves it (a first-time testimony on a bill also needs a reviewer’s second approval). The owner files it at the Capitol and presses <b>Mark filed</b>. Every draft card shows those four steps with the current one lit. Written testimony is due 24 hours before the hearing. <b>Undo</b> is offered for ten seconds after Mark filed, I’m attending, Skip and removing a bill from a list.</p>`)}
    ${sec('auto', 'What happens on its own', `
      ${def('Bills', 'Synced from the Legislature four times a day (hourly in the opening weeks). Stage, committee, last action and versions are never typed by hand.')}
      ${def('Hearings', 'Read from the Capitol’s notice emails every 30 minutes during session. The card, the calendar event and the Slack alert follow within the hour.')}
      ${def('Drafts', 'Created from the notice about an hour later for bills with a position other than Monitor, in Drive under Testimony / year / coalition / bill.')}
      ${def('Video', 'Each hearing links to the chamber’s YouTube channel, and switches to the exact video once the chamber posts it. Staff can paste a link on the bill page.')}
      ${def('Deadline deaths', 'A bill still in committee when its deadline passes is marked as not advancing, with the deadline it missed.')}
      ${def('Email', 'Paused for now: nobody receives email from the tracker. Slack DMs are on.')}`)}
    ${sec('words', 'The Capitol’s words', `
      ${def('Legislative day', 'The Legislature counts only the days the chambers convene; recess days and holidays do not count. “Day 27 of 58.”')}
      ${def('Referral', 'The committees a bill must pass through in a chamber, in order. Triple-referred = three or more in one chamber.')}
      ${def('Triple filing', 'The last day a triple-referred bill can clear its first committee.')}
      ${def('Lateral', 'The last day a bill can clear any committee that is not the money committee.')}
      ${def('Decking', 'The last day a bill can clear the money committee (FIN in the House, WAM in the Senate) so it can be voted on.')}
      ${def('Crossover', 'The last day a bill can pass its first chamber and cross to the other one. The second-chamber dates repeat the same steps; “cross back” is the return trip.')}
      ${def('Conference', 'The two chambers negotiate one version. Final decking is the last day a conference draft can be agreed.')}
      ${def('Sine die', 'The last day of session.')}
      ${def('48-hour notice', 'A committee must announce a hearing at least two days before it, and three days for a bill’s first Senate committee. If the last regular meeting before a deadline is closer than that, the bill needs the chair’s help.')}`)}
    ${sec('stages', 'Stages', `
      ${[['Introduced','Filed, waiting for its first committee hearing'],['1st Triple','Triple-referred bill still at its first stop; it must be heard before the Triple Filing date'],['1st Lateral','In a non-final committee of its first chamber; it must be heard before the Lateral date'],['1st Decking','In the money committee (FIN or WAM) of its first chamber; it must be heard before the Decking date'],['Crossed over','Passed its first chamber, now in the other one'],['2nd Lateral / 2nd Decking','The same steps in the second chamber'],['Passed both','Passed both chambers; may need agreement on amendments'],['Conference','The two chambers are reconciling their versions'],['Governor','Waiting for signature or veto'],['Law','Signed, or became law without signature'],['Dead','Missed a deadline, was deferred, or failed a vote']].map(([k, v]) => def(k, v)).join('')}`)}
    ${sec('public', 'The public page and lists', `
      <p>The public page shows only bills marked <b>Show on public page</b>, with the plain summary and ask from the Public tab. Visitors pick issues, follow bills or a <b>list</b>, and get a five-minute way to testify. Following a list follows every bill on it, including ones you add later. At sign-in people choose whether to get hearing emails and whether HIPHI may see what they follow; those who say yes appear under Lists → Supporters. Everyone else’s follows are counts only.</p>
      <p>Share a bill with <code>${esc(STAFF_URL)}#/bill/HB1563</code> or a list with <code>…/track.html#list=keiki-health</code>. Session setup has the code to put the tracker on hiphi.org.</p>`)}
    ${sec('where', 'Where things live', `
      <p>Drafts: Google Drive, Testimony / year / coalition / bill. Alerts: Slack #hearing-alerts and the coalition channels; DMs for your own steps. Calendar: the HIPHI Hearings Google Calendar. Video: the Senate and House YouTube channels. Your DM and reminder choices: My settings. Questions: Nate.</p>`)}
    ${sec('keys', 'Keyboard shortcuts', `<div class="keys">${SHORTCUTS.map(([k, v]) => row(k, v)).join('')}</div><p class="tok">Shortcuts are off while you are typing in a field.</p>`)}
  </div>`;
}
// The spreadsheet export: a banner line, then a header with Bill Number /
// Coalition / Coalition Position; quoted fields with embedded newlines.
function parseTrackerCsv(text) {
  const rows = []; let row = [], field = '', q = false; text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += ch; }
  if (field || row.length) { row.push(field); rows.push(row); }
  const hi = rows.findIndex(r => r.includes('Bill Number')); if (hi < 0) return [];
  const h = rows[hi], ix = n => h.indexOf(n);
  return rows.slice(hi + 1).map(r => ({ num: (r[ix('Bill Number')] || '').replace(/\s+/g, '').toUpperCase(), coalition: (r[ix('Coalition')] || '').trim(), position: (r[ix('Coalition Position')] || '').trim() }))
    .filter(r => /^(HB|SB)\d+$/.test(r.num));
}
// ---------------- Inbox: what was addressed to you, and it stays ----------------
// Two piles. "Needs you" = direct items (messages, @mentions, testimony steps,
// reminders): only these count in the badge. "Updates" = official news on
// your bills, grouped by bill, never counted, and they clear themselves after
// a week. Anything can be marked read or unread; "Mark all read" clears the
// pile you are looking at, never the other one.
const INBOX_KINDS = [['message', 'Messages'], ['testimony', 'Testimony'], ['deadline', 'Deadlines'], ['hearing', 'Hearings'], ['status', 'Status'], ['system', 'System']];
const INBOX_ICON = { message: '✉\ufe0e', testimony: '✎\ufe0e', hearing: '⚖\ufe0e', status: '↗\ufe0e', deadline: '◷\ufe0e', system: '⚙\ufe0e' };
const unslack = t => String(t || '').replace(/<([^|>]+)\|([^>]+)>/g, '$2').replace(/<([^>]+)>/g, '$1').replace(/[*_]/g, '').replace(/\s+/g, ' ').trim();
const billById = id => S.bills.find(b => b.id === id);
const inboxCount = () => (S.inbox || []).filter(i => i.direct && i.unread).length;
function inboxRows() {
  const v = S.inboxView ??= { tab: 'needs', kind: '', unreadOnly: false, sort: 'new', q: '', group: true };
  let rows = (S.inbox || []).filter(i => v.tab === 'all' || (v.tab === 'needs' ? i.direct : !i.direct));
  if (v.kind) rows = rows.filter(i => i.kind === v.kind);
  if (v.unreadOnly) rows = rows.filter(i => i.unread);
  if (v.q.trim()) { const q = v.q.trim().toLowerCase(); rows = rows.filter(i => [i.bill_number, i.title, i.body].join(' ').toLowerCase().includes(q)); }
  const cmp = v.sort === 'pri' ? (x, y) => (x.priority || 9) - (y.priority || 9) || String(y.at).localeCompare(String(x.at))
    : v.sort === 'bill' ? (x, y) => String(x.bill_number || 'zzz').localeCompare(String(y.bill_number || 'zzz'), 'en', { numeric: true }) || String(y.at).localeCompare(String(x.at))
    : (x, y) => (y.unread - x.unread) || String(y.at).localeCompare(String(x.at));
  return rows.sort(cmp);
}
// One-tap actions on an Inbox row: reply to a message, approve or submit testimony, open the draft. Steps that need a
// word first (request changes, mark filed with a link) still open the bill, where the field is.
function inboxActs(i) {
  if (!i.bill_id || !billById(i.bill_id)) return '';
  if (i.kind === 'message') return `<span class="iacts"><button class="btn sm ghost" data-inboxreply="${i.bill_id}" data-inboxkey="${esc(i.key)}">Reply</button></span>`;
  if (i.kind !== 'testimony') return '';
  const d = (S.drafts[i.bill_id] || []).filter(x => x.status !== 'cancelled').sort((a, b) => ['review', 'second_review', 'approved', 'draft'].indexOf(a.status) - ['review', 'second_review', 'approved', 'draft'].indexOf(b.status))[0]; if (!d) return '';
  const quick = draftActions(d).filter(([act]) => act === 'approve' || act === 'submit');
  return `<span class="iacts" data-draft="${esc(d.id)}" data-inboxkey="${esc(i.key)}">${d.doc_url ? `<a class="btn sm ghost" href="${esc(d.doc_url)}" target="_blank" rel="noopener">Draft ↗</a>` : ''}${quick.map(([act, label, cls]) => `<button class="btn sm ${cls === 'pri' ? '' : 'ghost'}" data-act="${act}">${label}</button>`).join('')}</span>`;
}
function renderInbox() {
  const v = S.inboxView ??= { tab: 'needs', kind: '', unreadOnly: false, sort: 'new', q: '', group: true };
  const all = S.inbox || [], rows = inboxRows();
  const nNeeds = all.filter(i => i.direct && i.unread).length, nUpd = all.filter(i => !i.direct && i.unread).length;
  const ago = iso => { const h = (Date.now() - new Date(iso)) / 36e5; return h < 0 ? fmtDT(iso) : h < 1 ? 'just now' : h < 24 ? `${Math.round(h)}h ago` : h < 24 * 7 ? `${Math.round(h / 24)}d ago` : fmtDate(iso); };
  const item = i => { const b = i.bill_id && billById(i.bill_id); return `
      <div class="irow ${i.unread ? 'unread' : ''} ${b ? posCls(b) : ''}" data-inbox="${esc(i.key)}">
        <span class="iicon">${INBOX_ICON[i.kind] || '•'}</span>
        <div class="imain"><div class="il1">${i.bill_number ? `<b>${esc(i.bill_number)}</b>${i.priority === 1 ? ' <span class="pri">P1</span>' : ''} ` : ''}${esc(unslack(i.title))}</div>
          ${i.body ? `<div class="ibody">${esc(unslack(i.body).slice(0, 200))}</div>` : ''}</div>
        ${inboxActs(i)}
        <span class="iwhen">${ago(i.at)}</span>
        <button class="iread" data-inboxtoggle="${esc(i.key)}" title="${i.unread ? 'Mark read (e)' : 'Mark unread'}">${i.unread ? '✓' : '↺'}</button>
      </div>`; };
  // Updates read better grouped: one block per bill, newest first, one button to clear the block.
  const grouped = v.group && v.sort !== 'pri' && (v.tab === 'updates' || v.sort === 'bill');
  let body;
  if (!rows.length) body = `<div class="pempty">${v.unreadOnly || v.kind || v.q ? 'Nothing matches these filters.' : v.tab === 'needs' ? 'Nothing needs you. 🤙 Messages, @mentions, testimony steps and reminders land here.' : 'No updates. Official actions on the bills you own or follow land here for a week.'}</div>`;
  else if (grouped) { const by = new Map(); for (const i of rows) { const k = i.bill_id || 'none'; if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
    body = [...by.entries()].map(([k, list]) => { const b = k !== 'none' && billById(k); const un = list.filter(i => i.unread).length; return `
      <div class="igroup"><div class="ighead" ${b ? `data-bill="${b.id}"` : ''}><span><b>${esc(list[0].bill_number || 'General')}</b> ${b ? esc(blurb(b, 80)) : ''}</span><span class="igacts">${un ? `<span class="chipx c-teal">${un} new</span><button class="linkbtn" data-inboxgroup="${esc(k)}">mark read</button>` : ''}</span></div>${list.slice(0, 4).map(item).join('')}${list.length > 4 ? `<div class="igmore">${list.length - 4} earlier on this bill · open the Timeline tab</div>` : ''}</div>`; }).join(''); }
  else {
    const seen = new Map(), out = [];
    for (const i of rows.slice(0, 150)) { const k = `${i.kind}|${unslack(i.title || '')}|${unslack(i.body || '')}`; if (!seen.has(k)) { seen.set(k, [i]); out.push(k); } else seen.get(k).push(i); }
    body = out.map(k => { const list = seen.get(k); if (list.length < 3) return list.map(item).join('');
      const i = list[0], un = list.filter(x => x.unread), openG = (S.inboxOpenDup || new Set()).has(k);
      return `<div class="idup ${openG ? 'open' : ''}"><div class="irow ${un.length ? 'unread' : ''}" data-idup="${esc(k)}">
          <span class="iicon">${INBOX_ICON[i.kind] || '•'}</span>
          <div class="imain"><div class="il1"><b>${list.length} bills</b> ${esc(unslack(i.title))}</div>
            ${i.body ? `<div class="ibody">${esc(unslack(i.body).slice(0, 200))}</div>` : ''}
            <div class="ibills">${list.map(x => esc(x.bill_number || '')).join(' · ')}</div></div>
          <span class="iacts"><button class="btn sm ghost" data-idupopen="${esc(k)}">${openG ? 'Hide' : 'Show each'}</button></span>
          <span class="iwhen">${ago(i.at)}</span>
          <button class="iread" data-iduptoggle="${esc(k)}" title="${un.length ? 'Mark all read' : 'Marked read'}">${un.length ? '✓' : '↺'}</button>
        </div>${openG ? `<div class="idupitems">${list.map(item).join('')}</div>` : ''}</div>`; }).join('');
  }
  const unreadHere = rows.filter(i => i.unread).length;
  // Simple: the filter row appears once the list is long enough to need it, or when a filter is on.
  const showFilters = v.showFilters || v.q || v.unreadOnly || v.kind || (v.sort && v.sort !== 'new') || rows.length > 15;
  return `<div class="inbox">
    <div class="dashhead"><h1>Inbox</h1><span class="sub">What needs you, and news on your bills.</span></div>
    <div class="itabs">
      <button class="itab ${v.tab === 'needs' ? 'on' : ''}" data-inboxtab="needs">Needs you${nNeeds ? ` <span class="navn">${nNeeds}</span>` : ''}</button>
      <button class="itab ${v.tab === 'updates' ? 'on' : ''}" data-inboxtab="updates">Updates${nUpd ? ` <span class="navn quiet">${nUpd}</span>` : ''}</button>
      <button class="itab ${v.tab === 'all' ? 'on' : ''}" data-inboxtab="all">Everything</button>
      <span class="itools"><button class="btn sm ghost" id="inbox-readall" ${unreadHere ? '' : 'disabled'}>Mark ${unreadHere || ''} read</button></span>
    </div>
    ${showFilters ? '' : `<div class="ifmin"><span class="tok">${rows.length} shown</span><button class="linkbtn" id="inbox-showf">Filter or sort</button></div>`}
    <div class="ifilters" ${showFilters ? '' : 'hidden'}>
      <input type="search" id="inbox-q" placeholder="Filter by bill or words…" value="${esc(v.q)}">
      <label class="row"><input type="checkbox" id="inbox-unread" ${v.unreadOnly ? 'checked' : ''}><span>Unread only</span></label>
      <select id="inbox-sort" title="Sort"><option value="new" ${v.sort === 'new' ? 'selected' : ''}>Unread first, then newest</option><option value="pri" ${v.sort === 'pri' ? 'selected' : ''}>Priority (P1 first)</option><option value="bill" ${v.sort === 'bill' ? 'selected' : ''}>By bill</option></select>
      <span class="ikinds">${INBOX_KINDS.filter(([k]) => all.some(i => i.kind === k && (v.tab === 'all' || (v.tab === 'needs') === i.direct))).map(([k, l]) => `<button class="fchip ${v.kind === k ? 'on' : ''}" data-inboxf="${k}">${l}</button>`).join('')}</span>
      <span class="tok fcount">${rows.length} shown</span>${v.q || v.unreadOnly || v.kind ? '<button class="linkbtn fclear" id="inbox-clear">clear filters</button>' : ''}
    </div>
    <div class="ilist">${body}</div>
    <p class="tok" style="margin-top:10px">Keys: <kbd>j</kbd>/<kbd>k</kbd> move · <kbd>Enter</kbd> open · <kbd>e</kbd> mark read · <kbd>Shift</kbd>+<kbd>A</kbd> mark this list read. Testimony items clear themselves once the draft is filed; reminders clear after the hearing.</p>
  </div>`;
}
function wireInbox() {
  const v = S.inboxView;
  document.querySelectorAll('[data-inboxtab]').forEach(el => el.onclick = () => { v.tab = el.dataset.inboxtab; v.kind = ''; render(); });
  document.querySelectorAll('[data-inboxf]').forEach(el => el.onclick = () => { v.kind = v.kind === el.dataset.inboxf ? '' : el.dataset.inboxf; render(); });
  $('#inbox-showf') && ($('#inbox-showf').onclick = () => { v.showFilters = true; render(); $('#inbox-q')?.focus(); });
  const dupKeys = k => inboxRows().filter(i => `${i.kind}|${unslack(i.title || '')}|${unslack(i.body || '')}` === k);
  document.querySelectorAll('[data-idupopen], [data-idup]').forEach(el => el.onclick = e => { if (e.target.closest('[data-iduptoggle]')) return; e.stopPropagation(); const k = el.dataset.idupopen || el.dataset.idup; S.inboxOpenDup ??= new Set(); if (S.inboxOpenDup.has(k)) S.inboxOpenDup.delete(k); else S.inboxOpenDup.add(k); render(); });
  document.querySelectorAll('[data-iduptoggle]').forEach(el => el.onclick = async e => { e.stopPropagation(); const list = dupKeys(el.dataset.iduptoggle); const un = list.filter(i => i.unread).map(i => i.key); try { if (un.length) { await DB.inboxMark(un); toast(`${un.length} marked read`); } else { await DB.inboxUnmark(list.map(i => i.key)); toast(`${list.length} marked unread`); } render(); } catch (er) { toast(er.message, true); } });
  $('#inbox-clear') && ($('#inbox-clear').onclick = () => { v.q = ''; v.unreadOnly = false; v.kind = ''; render(); });
  $('#inbox-unread') && ($('#inbox-unread').onchange = () => { v.unreadOnly = $('#inbox-unread').checked; render(); });
  $('#inbox-sort') && ($('#inbox-sort').onchange = () => { v.sort = $('#inbox-sort').value; render(); });
  const q = $('#inbox-q'); if (q) { let t; q.oninput = () => { v.q = q.value; clearTimeout(t); t = setTimeout(() => { render(); const el = $('#inbox-q'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }, 200); }; }
  $('#inbox-readall') && ($('#inbox-readall').onclick = async () => { const keys = inboxRows().filter(i => i.unread).map(i => i.key); try { await DB.inboxMark(keys); toast(`${keys.length} marked read`); render(); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-inboxgroup]').forEach(el => el.onclick = async e => { e.stopPropagation(); const k = el.dataset.inboxgroup; const keys = inboxRows().filter(i => (i.bill_id || 'none') === k && i.unread).map(i => i.key); try { await DB.inboxMark(keys); render(); } catch (err) { toast(err.message, true); } });
  document.querySelectorAll('.iacts').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('[data-act], a') && el.dataset.inboxkey) DB.inboxMark([el.dataset.inboxkey]).catch(() => {}); }));
  document.querySelectorAll('[data-inboxreply]').forEach(el => el.onclick = async e => { e.stopPropagation(); DB.inboxMark([el.dataset.inboxkey]).catch(() => {}); await openDrawer(el.dataset.inboxreply); S.drawerOpen.chat = true; S.drawerOpen.tab = 'chat'; render(); const box = $('#d-chatnew'); if (box) { box.focus(); box.scrollIntoView({ block: 'center' }); } });
  document.querySelectorAll('[data-inboxtoggle]').forEach(el => el.onclick = async e => { e.stopPropagation(); const i = (S.inbox || []).find(x => x.key === el.dataset.inboxtoggle); if (!i) return; try { if (i.unread) await DB.inboxMark([i.key]); else await DB.inboxUnmark([i.key]); render(); } catch (err) { toast(err.message, true); } });
  document.querySelectorAll('[data-inbox]').forEach(el => el.onclick = async () => { const i = (S.inbox || []).find(x => x.key === el.dataset.inbox); if (!i) return;
    DB.inboxMark([i.key]).catch(() => {});
    if (!i.bill_id || !billById(i.bill_id)) { render(); return; }
    await openDrawer(i.bill_id); if (i.tab === 'chat') { S.drawerOpen.chat = true; S.drawerOpen.tab = 'chat'; } else if (i.tab) S.drawerOpen.tab = i.tab; render(); });
}
// ---------------- Weekly memo: the update that writes itself ----------------
// Built from the bill records for one coalition or all of them, so nobody
// rewrites the same update three times. Sections with nothing in them are
// left out. Copy as text (email, Slack) or formatted (Docs, Word).
function memoData() {
  const v = S.memoView ??= { who: 'me', coalition: '' }, now = Date.now(), wk = 7 * 864e5;
  // The memo is about the reader's bills: the ones they own or follow. "Everyone" is one choice away for a team or board memo.
  const mineB = isMine;
  const inScope = b => b.position !== 'monitor' && (v.who !== 'me' || mineB(b)) && (!v.coalition || (S.billCampaigns[b.id] || []).includes(v.coalition));
  const bills = S.bills.filter(inScope).sort((a, b) => (a.priority || 9) - (b.priority || 9) || a.bill_number.localeCompare(b.bill_number, 'en', { numeric: true }));
  const live = bills.filter(b => !diedish(b)), ids = new Set(bills.map(b => b.id));
  const short = b => { if (b.nickname) return b.nickname;   // the memo names a bill the way the team does
    const t = blurb(b, 400).replace(/[.…]+$/, ''); if (t.length <= 85) return t; const cut = t.slice(0, 85); return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '').replace(/\s+(a|an|the|of|to|for|and|or|in|on|as|by|with|that)$/i, '') + '…'; };
  const name = b => `${billNum(b).replace(/^(\D+)/, '$1 ')} (${short(b)})`;
  const gates = sessionGates(bills).filter(g => !g.past), g = gates[0], g2 = gates.find(x => x.racing.length);
  const when = x => x.days <= 0 ? 'today' : x.days === 1 ? 'tomorrow' : `${x.days} days`;
  const monday = (() => { const d = new Date(hstDayOf(now) + 'T12:00:00-10:00'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'Pacific/Honolulu' }); })();
  const coal = v.coalition ? S.campaigns.find(c => c.id === v.coalition) : null;
  const title = `${coal ? (coal.public_name || coal.name) + ': w' : 'W'}eek of ${monday}${g ? `, ${g.days <= 0 ? g.name + ' is today' : `${when(g)} to ${g.name.toLowerCase()}`}` : ''}`;
  const ld = legislativeDay();
  const intro = `${ld ? ld.text + '. ' : ''}${v.who === 'me' ? 'You own or follow' : 'We have a position on'} ${bills.length} bill${bills.length === 1 ? '' : 's'}${bills.filter(b => b.priority === 1).length ? ` (${bills.filter(b => b.priority === 1).length} top priority)` : ''}: ${live.length} still moving, ${bills.length - live.length} finished for the year.${g2 ? ` ${g2.racing.length} must clear committee by ${g2.name.toLowerCase()} on ${fmtDate(g2.date)}${g2.noHearing.length ? `; ${g2.noHearing.length} of those have no hearing yet` : ''}.` : ''}`;
  const sections = [];
  // hearings in the next seven days
  const hs = S.hearings.filter(h => ids.has(h.bill_id) && h.status !== 'cancelled' && new Date(h.scheduled_at) > now && new Date(h.scheduled_at) - now < wk).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  if (hs.length) sections.push(['Hearings this week', hs.map(h => { const b = billById(h.bill_id), d = draftFor(b.id, h.committee);
    return `${name(b)}: ${h.committee}, ${fmtDT(h.scheduled_at)}${h.room ? ', ' + roomShortMemo(h.room) : ''}. Testimony ${d ? (d.status === 'filed' ? 'filed' : d.status === 'approved' ? 'approved, not yet filed' : 'in progress') : 'not started'}${(!d || !['filed', 'approved'].includes(d.status)) && h.testimony_deadline && new Date(h.testimony_deadline) > now ? `, due ${fmtDT(h.testimony_deadline)}` : ''}.`; })]);
  // moved in the last seven days
  const sig = /pass(ed)? (second|third|final) reading|recommend(s|ed)? (that the measure be )?pass|reported from|transmitted to|received from|conference committee|enrolled|governor|became law|act \d+/i;
  const moved = live.filter(b => b.last_action_date && now - new Date(b.last_action_date + 'T12:00:00-10:00') < wk && sig.test(b.last_action || ''));
  if (moved.length) sections.push(['Moving', moved.slice(0, 12).map(b => `${name(b)}: ${(b.last_action || '').replace(/\s+/g, ' ').slice(0, 140)} (${fmtDate(b.last_action_date)}).`).concat(moved.length > 12 ? [`…and ${moved.length - 12} more.`] : [])]);
  // no hearing, deadline inside two weeks
  const risk = live.map(b => ({ b, st: stopOf(b) })).filter(x => x.st.column === 'a' && x.st.deadline && !x.st.deadline.missed && x.st.deadline.days <= 14).sort((x, y) => x.st.deadline.days - y.st.deadline.days || (x.b.priority || 9) - (y.b.priority || 9));
  if (risk.length) sections.push(['At risk: no hearing yet', risk.slice(0, 12).map(({ b, st }) => `${name(b)}: waiting in ${st.committee || 'the ' + CHAMBER_NAME[st.chamber] + ' for a referral'}; needs a hearing by ${fmtDate(st.deadline.date)} (${when(st.deadline)}).`).concat(risk.length > 12 ? [`…and ${risk.length - 12} more in the same position.`] : [])]);
  // stopped in the last seven days
  const died = bills.filter(b => { if (!diedish(b) || !b.died_deadline) return false; const m = /(\d+)\/(\d+)\/(\d+)$/.exec(b.died_deadline); if (!m) return false; const t = new Date(`20${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}T23:59:59-10:00`).getTime(); return now - t < wk && now >= t; });
  if (died.length) sections.push(['Did not advance this week', died.slice(0, 12).map(b => `${name(b)}: ${whyDead(b).replace(/<[^>]+>/g, '')}`).concat(died.length > 12 ? [`…and ${died.length - 12} more.`] : [])]);
  // what supporters can do: the public page shows an ask only through its date, so an undated ask is not one here (R-180)
  const today = hstDayOf(now), asks = live.filter(b => b.public_action && (DEMO || (b.public_action_until && b.public_action_until >= today)));
  if (asks.length) sections.push(['How you can help', asks.slice(0, 8).map(b => `${name(b)}: ${b.public_action.replace(/\s+/g, ' ').trim()}`)]);
  const foot = `Every bill, with hearing dates and how to testify: ${new URL('track.html', location.href).href.split('?')[0]}`;
  return { title, intro, sections, foot, empty: !sections.length };
}
const roomShortMemo = r => String(r || '').replace(/Conference Room/i, 'Rm').replace(/\s*&.*$/, '').trim();
const memoText = m => [m.title.toUpperCase(), '', m.intro, ...m.sections.flatMap(([h, items]) => ['', h.toUpperCase(), ...items.map(i => '• ' + i)]), '', m.foot].join('\n');
const memoHTML = m => `<h2>${esc(m.title)}</h2><p>${esc(m.intro)}</p>${m.sections.map(([h, items]) => `<h3>${esc(h)}</h3><ul>${items.map(i => `<li>${esc(i).replace(/^([A-Z]+ \d+(?: [A-Z]+\d+)?)/, '<b>$1</b>')}</li>`).join('')}</ul>`).join('')}<p>${esc(m.foot)}</p>`;
function renderMemo() {
  const v = S.memoView ??= { who: 'me', coalition: '' }, m = memoData();
  return `<div class="memowrap">
    <div class="dashhead"><h1>Weekly memo</h1><span class="sub">A weekly summary of your bills, ready to copy.</span></div>
    <div class="ifilters"><select id="memo-who"><option value="me" ${v.who === 'me' ? 'selected' : ''}>My bills (own or follow)</option><option value="all" ${v.who !== 'me' ? 'selected' : ''}>Everyone’s bills</option></select>
      <select id="memo-coal"><option value="">Every coalition</option>${S.campaigns.map(c => `<option value="${c.id}" ${v.coalition === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <button class="btn sm" id="memo-copy">Copy as text</button><button class="btn sm ghost" id="memo-copy-rich">Copy with formatting</button></div>
    <div class="memo" id="memo-body">${memoHTML(m)}${m.empty ? '<p class="tok">A quiet week for these bills: no hearings, no floor votes, nothing at risk inside two weeks.</p>' : ''}</div>
  </div>`;
}
function wireMemo() {
  $('#memo-who') && ($('#memo-who').onchange = () => { S.memoView.who = $('#memo-who').value; render(); });
  $('#memo-coal') && ($('#memo-coal').onchange = () => { S.memoView.coalition = $('#memo-coal').value; render(); });
  $('#memo-copy') && ($('#memo-copy').onclick = async () => { try { await navigator.clipboard.writeText(memoText(memoData())); toast('Memo copied'); } catch (e) { toast('Could not copy: ' + e.message, true); } });
  $('#memo-copy-rich') && ($('#memo-copy-rich').onclick = async () => { const m = memoData();
    try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([memoHTML(m)], { type: 'text/html' }), 'text/plain': new Blob([memoText(m)], { type: 'text/plain' }) })]); toast('Memo copied with formatting'); }
    catch { try { await navigator.clipboard.writeText(memoText(m)); toast('Copied as plain text'); } catch (e) { toast('Could not copy: ' + e.message, true); } } });
}
// ---------------- Legislators: profiles, the pathway to victory, stances ----------------
// Official facts come from the Capitol's pages (sync/legislators.js). Staff
// add a stance per bill and running notes; the public never sees those.
const STANCES = [['yes', 'Yes', 'st-yes'], ['leaning_yes', 'Leaning yes', 'st-lean'], ['unknown', 'Unknown', 'st-unk'], ['leaning_no', 'Leaning no', 'st-leanno'], ['no', 'No', 'st-no']];
// Searches ignore macrons and ʻokina: "kihei" finds Kīhei, "ewa" finds ‘Ewa.
const plain = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ʻ‘’`]/g, '').toLowerCase();
const legById = id => (S.legislators || []).find(l => l.id === Number(id));
const legTitle = l => l.chamber === 'S' ? 'Sen.' : 'Rep.';
// Everyone who votes at a stop. On a joint stop a legislator on both committees is listed once, with a role
// per committee (roles) and their highest role (role, committee) for sorting.
const legsOf = code => { const cs = codesOf(code), rank = { chair: 0, vice_chair: 1, member: 2 }, by = new Map();
  for (const m of S.committeeMembers || []) { if (!cs.includes(m.committee)) continue; const l = legById(m.legislator_id); if (!l) continue;
    const x = by.get(l.id); if (!x) { by.set(l.id, { ...m, l, roles: { [m.committee]: m.role } }); continue; }
    x.roles[m.committee] = m.role; if (rank[m.role] < rank[x.role]) { x.role = m.role; x.committee = m.committee; } }
  return [...by.values()].sort((a, b) => rank[a.role] - rank[b.role] || cs.indexOf(a.committee) - cs.indexOf(b.committee) || a.l.sort_name.localeCompare(b.l.sort_name)); };
const stanceOf = (billId, legId) => (S.stances || []).find(x => x.bill_id === billId && x.legislator_id === legId) || { stance: 'unknown', note: null, contact_id: null };
// Sponsor names on a bill ("SAN BUENAVENTURA", "Tarnas") matched to legislators by surname.
const legsForSponsors = b => { const out = []; for (const sp of b.sponsors || []) { const raw = String(sp.n || sp.name || sp).replace(/\(.*?\)/g, '').trim(); if (!raw) continue;
  const key = raw.toLowerCase().replace(/[^a-z ]/g, '').trim(); const hit = (S.legislators || []).find(l => { const sn = l.sort_name.toLowerCase().split(',')[0].replace(/[^a-z ]/g, '').trim(); return sn === key || key.endsWith(' ' + sn) || key === sn.split(' ').pop(); });
  if (hit && !out.some(x => x.id === hit.id)) out.push(hit); } return out; };
const legPhoto = (l, cls = 'lphoto') => l.photo_url ? `<img class="${cls}" src="${esc(l.photo_url)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls} none',textContent:'${esc((l.name || '?')[0])}'}))">` : `<span class="${cls} none">${esc((l.name || '?')[0])}</span>`;
const legChips = l => (S.committeeMembers || []).filter(m => m.legislator_id === l.id).sort((a, b) => ({ chair: 0, vice_chair: 1, member: 2 }[a.role]) - ({ chair: 0, vice_chair: 1, member: 2 }[b.role])).map(m => `<span class="chipx ${m.role === 'chair' ? 'c-teal' : m.role === 'vice_chair' ? 'c-navy' : 'c-gray'}" title="${esc(S.committees?.[m.committee]?.name || m.committee)}">${esc(m.committee)}${m.role === 'chair' ? ' · Chair' : m.role === 'vice_chair' ? ' · Vice' : ''}</span>`).join('');
const legMailto = (l, b) => { const ask = b && (b.public_action || '').trim(); const subj = b ? `${b.bill_number.replace(/^(\D+)/, '$1 ')}${ask ? ': ' + ask.slice(0, 60) : ''}` : 'From HIPHI';
  const body = b ? `Aloha ${legTitle(l)} ${l.name.split(' ').pop()},\n\nI am writing about ${b.bill_number.replace(/^(\D+)/, '$1 ')}, ${blurb(b, 120)}\n\n${ask ? ask + '\n\n' : ''}Mahalo,\nHawaiʻi Public Health Institute` : '';
  return `mailto:${l.email || ''}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`; };

// Address lookup for staff too: suggestions from the proxy as you type, then the point -> districts.
const looksLikeAddress = q => /\d/.test(q) && q.trim().length >= 3;
async function supaAnon() { if (S.supa) return S.supa; if (!S.supaAnon) { const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm'); S.supaAnon = createClient(SUPABASE_URL, SUPABASE_KEY); } return S.supaAnon; }
async function geoSuggest(q) { const { data, error } = await (await supaAnon()).rpc('address_suggest', { q, n: 8 }); if (error) throw error; return data || []; }
async function geoDistricts(pt) { if (pt.sd && pt.hd) return { found: true, senate: pt.sd, house: pt.hd }; const { data } = await (await supaAnon()).rpc('districts_at', { lat: pt.lat, lon: pt.lon }); const d = data?.[0]; return { found: !!(d?.sd || d?.hd), senate: d?.sd, house: d?.hd }; }
function renderLegislators() {
  const v = S.legView ??= { q: '', chamber: '', committee: '' };
  const q = plain(v.q.trim());
  const rows = (S.legislators || []).filter(l => (!v.chamber || l.chamber === v.chamber) && (!v.committee || (S.committeeMembers || []).some(m => m.committee === v.committee && m.legislator_id === l.id))
    && (!q || plain(`${l.name} ${l.sort_name} ${l.places || ''} ${l.chamber === 'S' ? 'senate' : 'house'} district ${l.district} ${l.title || ''}`).includes(q)))
    .sort((a, b) => a.chamber.localeCompare(b.chamber) || a.district - b.district);
  const card = l => `<button class="lcardm" data-leg="${l.id}">${legPhoto(l)}<span class="lm"><b>${esc(legTitle(l))} ${esc(l.name)}${l.party ? ` <small>(${esc(l.party)})</small>` : ''}</b><span class="ld">${l.chamber === 'S' ? 'Senate' : 'House'} District ${l.district}${l.title ? ` · ${esc(l.title)}` : ''}</span><span class="lp">${esc(l.places || '')}</span><span class="lc">${legChips(l)}</span></span></button>`;
  return `<div class="legwrap">
    <div class="dashhead"><h1>Legislators</h1><span class="sub">Every senator and representative.</span></div>
    <div class="ifilters legbox"><input type="search" id="leg-q" placeholder="Name, town, district, or a street address…" value="${esc(v.q)}" autocomplete="off">
      ${v.addr && v.addr.q === v.q.trim() && v.addr.results.length && !v.pick ? `<div class="legsug">${v.addr.results.map((x, i) => `<button data-addrpick="${i}"><span class="sk">📍</span>${esc(x.label)}${x.exact ? '' : ' <small>area</small>'}</button>`).join('')}</div>` : (looksLikeAddress(v.q) && v.addrLoading && !v.pick ? '<div class="legsug"><button disabled><span class="sk">…</span>Looking up addresses</button></div>' : '')}
      <select id="leg-ch"><option value="">Both chambers</option><option value="S" ${v.chamber === 'S' ? 'selected' : ''}>Senate</option><option value="H" ${v.chamber === 'H' ? 'selected' : ''}>House</option></select>
      <select id="leg-cm"><option value="">Any committee</option>${Object.values(S.committees || {}).filter(c => !v.chamber || c.chamber === v.chamber).sort((a, b) => a.code.localeCompare(b.code)).map(c => `<option value="${esc(c.code)}" ${v.committee === c.code ? 'selected' : ''}>${esc(c.code)} · ${esc(c.name)}</option>`).join('')}</select>
      <span class="tok fcount">${rows.length} of ${(S.legislators || []).length}</span>${v.q || v.chamber || v.committee ? '<button class="linkbtn fclear" id="leg-clear">clear filters</button>' : ''}</div>
    ${v.pick ? `<div class="panel legpick"><div class="ph"><span>📍 ${esc(v.pick.label)}</span><span class="psub">${esc(v.pick.matched || '')}</span><button class="linkbtn" id="leg-pickx" style="margin-left:auto">clear</button></div><div class="leggrid" style="padding:12px">${v.pick.ids.map(legById).filter(Boolean).map(card).join('') || '<div class="pempty">No match for that address.</div>'}</div></div>` : ''}
    <div class="leggrid">${rows.map(card).join('') || '<div class="pempty">No one matches.</div>'}</div>
  </div>`;
}
function wireLegislators() {
  const v = S.legView; const keepQ = () => { const y = scrollY; render(); scrollTo(0, y); const n = $('#leg-q'); if (n && document.activeElement !== n && v.focusQ) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
  $('#leg-q') && ($('#leg-q').oninput = () => { v.q = $('#leg-q').value; v.pick = null; v.focusQ = true; clearTimeout(v.t); v.t = setTimeout(async () => { keepQ();
    const q = v.q.trim(); if (looksLikeAddress(q) && !(v.addr && v.addr.q === q)) { v.addrLoading = true; try { const results = await geoSuggest(q); if (v.q.trim() === q) v.addr = { q, results }; } catch {} v.addrLoading = false; if (v.q.trim() === q) keepQ(); } }, 120); });
  document.querySelectorAll('[data-addrpick]').forEach(el => el.onclick = async () => { const x = v.addr.results[Number(el.dataset.addrpick)]; if (!x) return; toast('Finding the districts…');
    try { const j = await geoDistricts(x); v.pick = { label: 'Legislators for this address', matched: x.label, ids: j.found ? (S.legislators || []).filter(l => (l.chamber === 'S' && l.district === j.senate) || (l.chamber === 'H' && l.district === j.house)).map(l => l.id) : [] }; v.focusQ = false; render(); }
    catch (e) { toast('Could not look that up', true); } });
  $('#leg-pickx') && ($('#leg-pickx').onclick = () => { v.pick = null; v.q = ''; render(); });
  $('#leg-clear') && ($('#leg-clear').onclick = () => { v.q = ''; v.chamber = ''; v.committee = ''; v.pick = null; v.addr = null; render(); });
  $('#leg-ch') && ($('#leg-ch').onchange = () => { v.chamber = $('#leg-ch').value; v.focusQ = false; render(); });
  $('#leg-cm') && ($('#leg-cm').onchange = () => { v.committee = $('#leg-cm').value; v.focusQ = false; render(); });
}

// The profile: facts, committees, our bills in their committees, bills they introduced, stances, notes.
// long lists in a drawer: eight rows, the rest behind one tap
const foldRows = (rows, n = 8) => rows.length <= n + 3 ? rows.join('') : rows.slice(0, n).join('') + `<details class="morefold"><summary>Show all ${rows.length}</summary>${rows.slice(n).join('')}</details>`;
function legDrawerHTML(l) {
  const notes = S.legNotes[l.id];
  if (!notes) DB.legNotes(l.id).then(() => rerenderKeep()).catch(() => {});
  const mine = (S.committeeMembers || []).filter(m => m.legislator_id === l.id);
  const inCommittee = S.bills.filter(b => b.tracked !== false && b.position !== 'monitor' && !diedish(b) && (() => { const st = stopOf(b); return st.phase === 'committee' && st.committee && mine.some(m => codesOf(st.committee).includes(m.committee)); })()).slice(0, 12);
  const sponsored = S.bills.filter(b => b.tracked !== false && legsForSponsors(b).some(x => x.id === l.id)).slice(0, 12);
  const stances = (S.stances || []).filter(x => x.legislator_id === l.id && x.stance !== 'unknown').map(x => ({ ...x, b: billById(x.bill_id) })).filter(x => x.b);
  const billLine = b => `<div class="lbill" data-bill="${b.id}"><b>${esc(billNum(b))}</b> <span class="muted">${esc(blurb(b, 80))}</span>${(st => st ? ` <span class="chipx ${STANCES.find(x => x[0] === st.stance)[2]}">${STANCES.find(x => x[0] === st.stance)[1]}</span>` : '')(stances.find(x => x.bill_id === b.id))}</div>`;
  return `<div class="scrim" id="lscrim"></div>
  <div class="drawer v2 legdrawer">
    <div class="dhead"><button class="close" id="lclose">✕</button>
      <div class="lhero">${legPhoto(l, 'lphoto big')}<div><h2>${esc(legTitle(l))} ${esc(l.name)}${l.party ? ` <small>(${esc(l.party)})</small>` : ''}</h2>
        <div class="sub">${l.chamber === 'S' ? 'Senate' : 'House'} District ${l.district}${l.title ? ` · ${esc(l.title)}` : ''}</div>
        <div class="sub muted">${esc(l.places || '')}</div>
        <div class="lcontact">${l.email ? `<a class="btn sm ghost" href="mailto:${esc(l.email)}">✉ ${esc(l.email)}</a>` : ''}${l.phone ? `<a class="btn sm ghost" href="tel:${esc(l.phone)}">☎ ${esc(l.phone)}</a>` : ''}${l.room ? `<span class="tok">Room ${esc(l.room)}</span>` : ''}${l.capitol_url ? `<a class="btn sm ghost" href="${esc(l.capitol_url)}" target="_blank" rel="noopener">Capitol page ↗</a>` : ''}</div></div></div>
    </div>
    <div class="dbody">
      <div class="sec">Committees</div><div class="lchips">${legChips(l) || '<span class="muted">none this session</span>'}</div>
      <div class="sec">Our bills in their committees <span class="tok">live, non-monitor · ${inCommittee.length}</span></div>${foldRows(inCommittee.map(billLine)) || '<p class="muted">None right now.</p>'}
      <div class="sec">Bills of ours they introduced <span class="tok">${sponsored.length}</span></div>${foldRows(sponsored.map(billLine)) || '<p class="muted">None on the tracker.</p>'}
      ${stances.length ? `<div class="sec">Where they stand on our bills</div>${stances.map(x => `<div class="lbill" data-bill="${x.b.id}"><b>${esc(billNum(x.b))}</b> <span class="chipx ${STANCES.find(y => y[0] === x.stance)[2]}">${STANCES.find(y => y[0] === x.stance)[1]}</span> <span class="muted">${esc(x.note || '')}</span></div>`).join('')}` : ''}
      <div class="sec">Notes <span class="tok">team only · meetings, calls, what they said</span></div>
      <div class="chatadd"><textarea id="lnote-new" rows="2" placeholder="e.g. Met 2/24 — wants county match language on HB 1482" maxlength="4000"></textarea><button class="btn sm" id="lnote-add">Add note</button></div>
      ${notes ? (notes.length ? notes.map(n => { const a = advocate(n.advocate_id), b = n.bill_id && billById(n.bill_id); return `<div class="lnote"><div class="lnh"><b>${esc(a?.full_name || 'Someone')}</b> <span class="muted">${fmtDate(n.created_at)}</span>${b ? ` · <a data-bill-open="${b.id}">${esc(b.bill_number)}</a>` : ''}${a?.id === S.me?.id || S.me?.is_admin ? `<button class="msgdel" data-lnotedel="${esc(n.id)}" title="Delete">×</button>` : ''}</div><div>${esc(n.body)}</div></div>`; }).join('') : '<p class="muted">No notes yet.</p>') : '<p class="muted">Loading…</p>'}
    </div>
  </div>`;
}
function wireLegDrawer() {
  document.querySelectorAll('[data-leg]').forEach(el => el.onclick = e => { e.stopPropagation(); S.legOpen = Number(el.dataset.leg); render(); });
  const close = () => { S.legOpen = null; render(); };
  $('#lclose') && ($('#lclose').onclick = close); $('#lscrim') && ($('#lscrim').onclick = close);
  $('#lnote-add') && ($('#lnote-add').onclick = async () => { const body = $('#lnote-new').value.trim(); if (!body) return;
    try { await DB.addLegNote(S.legOpen, S.drawerBill || null, body); toast('Note added'); rerenderKeep(); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-lnotedel]').forEach(el => el.onclick = async () => { try { await DB.delLegNote(el.dataset.lnotedel, S.legOpen); rerenderKeep(); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('.legdrawer [data-bill], .legdrawer [data-bill-open]').forEach(el => el.onclick = e => { e.stopPropagation(); S.legOpen = null; openDrawer(el.dataset.bill || el.dataset.billOpen); });
  // stances on the pathway
  document.querySelectorAll('[data-stance]').forEach(el => el.onchange = async () => { const [bid, lid] = el.dataset.stance.split('|'); try { await DB.setStance(bid, Number(lid), { stance: el.value }); rerenderKeep(); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-pwnote]').forEach(el => el.onclick = () => { (S.pwNoteOpen ??= new Set()).add(el.dataset.pwnote); rerenderKeep(); document.querySelector(`[data-stnote="${el.dataset.pwnote}"]`)?.focus(); });
  document.querySelectorAll('[data-stnote]').forEach(el => el.onchange = async () => { const [bid, lid] = el.dataset.stnote.split('|'); try { await DB.setStance(bid, Number(lid), { note: el.value.trim() || null }); toast('Saved'); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-stcontact]').forEach(el => el.onchange = async () => { const [bid, lid] = el.dataset.stcontact.split('|'); try { await DB.setStance(bid, Number(lid), { contact_id: el.value || null }); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-pwfold]').forEach(el => el.onclick = () => { (S.pwOpen ??= {})[el.dataset.pwfold] = el.getAttribute('aria-expanded') !== 'true'; rerenderKeep(); });
}

// The pathway to victory on a bill: every committee stop with its chair,
// vice chair and members, a stance on each, and a vote count per committee.
function pathwayHTML(b) {
  const st = stopOf(b);
  const comp = (b.companions || []).map(n => S.bills.find(x => x.bill_number === String(n).replace(/\s/g, ''))).find(Boolean);
  const compRefs = comp && comp.chamber !== b.chamber ? (comp.referrals || []).slice(0, comp.origin_stops || undefined) : null;
  const stops = pathwayStops(b, st, S.counterparts || [], compRefs);
  if (!stops.length) return '<p class="muted">No committee referral yet, so no one to work on until the Capitol posts one.</p>';
  const stanceSel = l => { const x = stanceOf(b.id, l.id); return `<select class="stsel ${STANCES.find(y => y[0] === x.stance)[2]}" data-stance="${b.id}|${l.id}">${STANCES.map(([v, lab]) => `<option value="${v}" ${x.stance === v ? 'selected' : ''}>${lab}</option>`).join('')}</select>`; };
  // On a joint stop a leadership role names its committee ("Chair, HLT"), and someone on only one of the
  // two committees says which ("HSH only"); sitting on both is the normal case and needs no words.
  const roleText = (m, joint) => { const word = r => r === 'chair' ? 'Chair' : 'Vice Chair';
    if (!joint) return m.role === 'member' ? '' : word(m.role);
    const lead = Object.entries(m.roles).filter(([, r]) => r !== 'member').map(([c, r]) => `${word(r)}, ${c}`);
    return lead.length ? lead.join(' · ') : Object.keys(m.roles).length === 1 ? `${Object.keys(m.roles)[0]} only` : ''; };
  const person = (m, full, joint) => { const l = m.l, role = m.role, x = stanceOf(b.id, l.id), rt = roleText(m, joint); return `<div class="pw ${role} ${full ? 'full' : ''}">
      ${legPhoto(l, 'lphoto sm')}
      <div class="pwm"><a data-leg="${l.id}"><b>${esc(legTitle(l))} ${esc(l.name)}</b></a> <span class="muted">${[rt, l.party, `${l.chamber === 'S' ? 'SD' : 'HD'} ${l.district}`].filter(Boolean).map(esc).join(' · ')}</span>
        ${full ? `<div class="pwc">${l.email ? `<a class="linkbtn" href="${legMailto(l, b)}" title="${esc(l.email)}">Email</a>` : ''}${l.phone ? ` · <a class="linkbtn" href="tel:${esc(l.phone)}">${esc(l.phone)}</a>` : ''}${x.note || x.contact_id || S.pwNoteOpen?.has(b.id + '|' + l.id) ? '' : ` · <button class="linkbtn" data-pwnote="${b.id}|${l.id}">Add a note</button>`}</div>
        ${x.note || x.contact_id || S.pwNoteOpen?.has(b.id + '|' + l.id) ? `<div class="pwn"><input data-stnote="${b.id}|${l.id}" value="${esc(x.note || '')}" placeholder="Note for this bill: what they said, what they want" maxlength="300"><select data-stcontact="${b.id}|${l.id}" title="Our contact"><option value="">contact…</option>${S.advocates.filter(a => a.is_active !== false).map(a => `<option value="${a.id}" ${x.contact_id === a.id ? 'selected' : ''}>${esc(a.initials)}</option>`).join('')}</select></div>` : ''}` : (x.note ? `<div class="muted pwq">${esc(x.note)}</div>` : '')}
      </div>
      ${stanceSel(l)}
    </div>`; };
  const count = members => { const c = { yes: 0, lean: 0, unk: 0, leanno: 0, no: 0 }; for (const m of members) { const x = stanceOf(b.id, m.l.id).stance; c[{ yes: 'yes', leaning_yes: 'lean', unknown: 'unk', leaning_no: 'leanno', no: 'no' }[x]]++; }
    const n = members.length; return `<span class="pwcount" title="Yes ${c.yes} · leaning yes ${c.lean} · unknown ${c.unk} · leaning no ${c.leanno} · no ${c.no}">${c.yes + c.lean} for · ${c.leanno + c.no} against · ${c.unk} unknown of ${n}</span><span class="pwbar">${['yes', 'lean', 'unk', 'leanno', 'no'].map(k => `<i class="${k}" style="flex:${c[k]}"></i>`).join('')}</span>`; };
  const stopBlock = (s, i) => { const members = legsOf(s.committee), joint = codesOf(s.committee).length > 1;
    const chairs = members.filter(m => m.role === 'chair'), vices = members.filter(m => m.role === 'vice_chair'), rest = members.filter(m => m.role === 'member');
    const key = `${b.id}|${s.chamber}${s.stop}`, open = (S.pwOpen || {})[key] ?? (s.state === 'current' || s.state === 'next' && i === stops.findIndex(x => x.state === 'next'));
    const label = { passed: 'passed', current: 'now', next: 'next', predicted: s.from === 'companion' ? 'likely (from the companion bill)' : 'likely (mapped)' }[s.state];
    return `<div class="pwstop pws-${s.state}">
      <div class="pwh" data-pwfold="${key}" role="button" tabindex="0" aria-expanded="${open}"><span class="pwst" aria-hidden="true">${s.state === 'passed' ? '✓' : s.state === 'current' ? '●' : '○'}</span>
        <span class="pwt"><b>${esc(cmteName(s.committee))}</b><span class="pwmeta"><span class="code">${esc(s.committee)}</span>${joint ? ' · joint hearing' : ''} · ${CHAMBER_NAME[s.chamber]} stop ${s.stop} of ${s.of} · ${label}</span></span>
        ${members.length && s.state !== 'passed' ? `<span class="pwtally">${count(members)}</span>` : ''}<span class="lchev" aria-hidden="true">${open ? '▴' : '▾'}</span></div>
      ${s.state === 'passed' && !open ? `<div class="pwpassed">${chairs.map(m => `<a data-leg="${m.l.id}">${esc(legTitle(m.l))} ${esc(m.l.name)}</a>, chair${joint ? ` of ${esc(m.committee)}` : ''}`).join('; ') || ''}</div>` : ''}
      ${open ? `<div class="pwbody">
        ${chairs.map(m => person(m, true, joint)).join('')}
        ${vices.map(m => person(m, true, joint)).join('')}
        ${rest.length ? `<div class="pwmembers">${rest.map(m => person(m, false, joint)).join('')}</div>` : ''}
        ${!members.length ? '<p class="muted">No roster loaded for this committee yet.</p>' : ''}
      </div>` : ''}
    </div>`; };
  const intro = legsForSponsors(b);
  return `<div class="pathway">
    <p class="tok">Chairs decide whether a bill is heard; vice chairs run the room; members vote. Work the top of each stop first. Stances are team-only; the public sees names and contact only.</p>
    ${intro.length ? `<div class="pwintro"><b>Introduced by</b> ${intro.slice(0, 4).map(l => `<a data-leg="${l.id}">${esc(legTitle(l))} ${esc(l.name)}</a>`).join(', ')}${(b.sponsors || []).length > 4 ? ` <span class="muted">and ${(b.sponsors || []).length - 4} more · the first name is the lead introducer</span>` : ''}</div>` : ''}
    ${stops.map(stopBlock).join('')}
  </div>`;
}

// ---------------- Emails: action alerts to the public ----------------
// Two kinds of public email. Hearing alerts go out on their own (one a day
// per person, bundled) and need nobody. Action alerts are written here by an
// admin or the coalition owner, about a bill or a list, to its followers who
// opted in; every one needs a second person's approval; it goes out from the
// author's own address. Postmark reports opens, clicks and bounces back.
const ALERT_STATUS = { draft: ['Draft', 'c-gray'], returned: ['Sent back', 'c-red'], submitted: ['Waiting for approval', 'c-gold'], approved: ['Approved, not sent', 'c-teal'], sent: ['Sent', 'c-green'] };
const alertsToReview = () => (S.alerts || []).filter(a => a.status === 'submitted' && (S.me?.is_admin || S.me?.can_approve) && a.author_id !== S.me?.id);
const alertTarget = a => a.bill_id ? (billById(a.bill_id) ? billNum(billById(a.bill_id)) : 'a bill') : a.list_id ? ((S.lists || []).find(l => l.id === a.list_id)?.title || 'a list') : ((S.segments || []).find(x => x.id === a.segment_id)?.name || 'a segment');
// ---- rich text for action alerts (no library). The email is HTML, so the composer edits HTML; a small
// allowlist (p br b i u a ul ol li h3 blockquote, http/mailto links) keeps what mail clients render
// predictable, and the server re-cleans on save. body stays the plain-text twin for previews and the text part.
const RTE_TAGS = { P: 'p', DIV: 'p', BR: 'br', B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', A: 'a', UL: 'ul', OL: 'ol', LI: 'li', H1: 'h3', H2: 'h3', H3: 'h3', H4: 'h3', BLOCKQUOTE: 'blockquote' };
const escT = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function cleanHTML(html) {
  const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html');
  const walk = node => { let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { out += escT(n.nodeValue); continue; }
      if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') continue;
      const t = RTE_TAGS[n.tagName], inner = walk(n);
      if (!t) { out += inner; continue; }                                   // span, font, table cells…: keep the text only
      if (t === 'br') { out += '<br>'; continue; }
      if (t === 'a') { const href = (n.getAttribute('href') || '').trim(); out += /^(https?:\/\/|mailto:)/i.test(href) ? `<a href="${escT(href).replace(/"/g, '&quot;')}">${inner}</a>` : inner; continue; }
      if (['p', 'h3', 'blockquote', 'li'].includes(t) && !inner.replace(/<br>|&nbsp;|\s/g, '')) continue;   // empty blocks add nothing in email
      if (t === 'p' && /^<(p|ul|ol|h3|blockquote)>/.test(inner)) { out += inner; continue; }                 // nested wrappers from paste
      out += `<${t}>${inner}</${t}>`;
    }
    return out; };
  return walk(doc.body).replace(/(<br>)+$/, '');
}
function htmlToText(html) {
  const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html');
  const walk = node => { let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { out += n.nodeValue.replace(/\s+/g, ' '); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (tag === 'BR') { out += '\n'; continue; }
      if (tag === 'A') { const href = n.getAttribute('href') || '', t = walk(n).trim(); out += t && t !== href ? `${t} (${href})` : (t || href); continue; }
      if (tag === 'LI') { out += (n.parentNode.tagName === 'OL' ? `${[...n.parentNode.children].indexOf(n) + 1}. ` : '• ') + walk(n).trim() + '\n'; continue; }
      if (['P', 'H3', 'BLOCKQUOTE', 'UL', 'OL', 'DIV'].includes(tag)) { out += walk(n).replace(/^\n+|\n+$/g, '') + '\n\n'; continue; }
      out += walk(n);
    }
    return out; };
  return walk(doc.body).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
const textToHtml = text => String(text || '').trim().split(/\n{2,}/).map(par => `<p>${escT(par).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, '<br>')}</p>`).join('');
function rteHTML(id, html, editable) {
  const b = (cmd, label, title) => `<button type="button" data-rte="${cmd}" title="${title}">${label}</button>`;
  return `<div class="rte" id="${id}-wrap">
    <div class="rtebar" ${editable ? '' : 'hidden'}>${b('bold', '<b>B</b>', 'Bold (⌘B)')}${b('italic', '<i>I</i>', 'Italic (⌘I)')}${b('underline', '<u>U</u>', 'Underline (⌘U)')}<span class="sep"></span>${b('link', '🔗 Link', 'Add or edit a link (⌘K)')}${b('insertUnorderedList', '• List', 'Bulleted list')}${b('insertOrderedList', '1. List', 'Numbered list')}${b('heading', '<b>H</b> Heading', 'Small heading')}<span class="sep"></span>${b('removeFormat', 'Clear', 'Remove formatting')}</div>
    <div class="rteed" id="${id}" contenteditable="${editable ? 'true' : 'false'}" spellcheck="true">${html}</div>
  </div>`;
}
function wireRTE(id) {
  const ed = document.getElementById(id); if (!ed || ed.contentEditable !== 'true') return;
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch {}
  const wrap = ed.closest('.rte');
  const run = cmd => {
    ed.focus();
    if (cmd === 'link') return link();
    if (cmd === 'heading') { const blk = window.getSelection()?.anchorNode; const el = blk && (blk.nodeType === 1 ? blk : blk.parentElement)?.closest('h3'); return document.execCommand('formatBlock', false, el ? 'p' : 'h3'); }
    document.execCommand(cmd, false, null);
  };
  const link = () => {
    const sel = window.getSelection(); const node = sel?.anchorNode, a = node && (node.nodeType === 1 ? node : node.parentElement)?.closest('a');
    const url = prompt(a ? 'Change the link (leave it blank to remove the link)' : 'Link to which web address?', a ? a.getAttribute('href') : 'https://');
    if (url === null) return; let u = url.trim();
    if (u && u !== 'https://' && !/^(https?:\/\/|mailto:)/i.test(u)) u = (u.includes('@') && !u.includes('/') ? 'mailto:' : 'https://') + u;
    if (a) { if (!u || u === 'https://') a.replaceWith(document.createTextNode(a.textContent)); else a.setAttribute('href', u); return; }
    if (!u || u === 'https://') return;
    if (sel.isCollapsed) document.execCommand('insertHTML', false, `<a href="${escT(u).replace(/"/g, '&quot;')}">${escT(u)}</a>&nbsp;`);
    else document.execCommand('createLink', false, u);
  };
  wrap.querySelectorAll('[data-rte]').forEach(btn => {
    btn.onmousedown = e => e.preventDefault();                       // keep the selection in the editor
    btn.onclick = () => run(btn.dataset.rte);
    btn.addEventListener('touchend', e => { e.preventDefault(); run(btn.dataset.rte); });
  });
  ed.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); run('link'); } });
  ed.addEventListener('paste', e => {
    e.preventDefault();
    const h = e.clipboardData.getData('text/html'), t = e.clipboardData.getData('text/plain').trim();
    if (h) document.execCommand('insertHTML', false, cleanHTML(h));
    else if (/^https?:\/\/\S+$/.test(t)) document.execCommand('insertHTML', false, `<a href="${escT(t).replace(/"/g, '&quot;')}">${escT(t)}</a>`);
    else document.execCommand('insertText', false, t);
  });
  ed.addEventListener('click', e => { const a = e.target.closest('a'); if (a && (e.metaKey || e.ctrlKey)) { e.preventDefault(); window.open(a.href, '_blank', 'noopener'); } });
}
function alertTemplate(b, l, sg) {
  const who = S.me?.full_name?.split(' ')[0] || 'HIPHI';
  if (sg) return { subject: `A quick favor from HIPHI`, body: `Aloha,\n\n[What is happening and what would help, in a few sentences. Say which bill, the deadline, and the one thing to do.]\n\nMahalo,\n${who}` };
  if (b) { const h = S.hearings.filter(x => x.bill_id === b.id && x.status !== 'cancelled' && new Date(x.scheduled_at) > Date.now()).sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at))[0];
    return { subject: `${billNum(b).replace(/^(\D+)/, '$1 ')}: ${h ? `hearing ${fmtDT(h.scheduled_at)} — please testify` : 'a quick favor'}`,
      body: `Aloha,\n\nYou follow ${billNum(b).replace(/^(\D+)/, '$1 ')}, ${blurb(b, 160)}\n\n${h ? `It will be heard by ${h.committee} on ${fmtDT(h.scheduled_at)}${h.room ? ' in ' + roomShort(h.room) : ''}.${h.testimony_deadline ? ` Written testimony is due ${fmtDT(h.testimony_deadline)}.` : ''}\n\n` : ''}${(b.public_action || '').trim() ? b.public_action.trim() + '\n\n' : 'Here is what would help: [the ask, in one or two sentences]\n\n'}Two sentences in your own words are enough. The link below opens the bill with a five-minute way to testify.\n\nMahalo,\n${who}` }; }
  return { subject: `${l.title}: a quick favor from HIPHI`, body: `Aloha,\n\nYou follow HIPHI’s ${l.title} list.\n\n[What is happening and what would help, in a few sentences.]\n\nMahalo,\n${who}` };
}
function composerHTML(a) {
  const b = a.bill_id && billById(a.bill_id), l = a.list_id && (S.lists || []).find(x => x.id === a.list_id), sg = a.segment_id && (S.segments || []).find(x => x.id === a.segment_id);
  const editable = !a.id || ['draft', 'returned'].includes(a.status), me = S.me || {}, own = a.author_id === me.id;
  const au = a.author_id ? advocate(a.author_id) : me;
  return `<div class="panel composer" id="composer">
    <div class="ph"><span>✉ ${a.id ? 'Action alert' : 'New action alert'} · ${esc(alertTarget(a))}</span><span class="psub">${sg ? `to the people in “${esc(sg.name)}” who opted in to action alerts` : `to followers of ${b ? esc(billNum(b)) : esc(l?.title || '')} who asked for action alerts`} · <b id="cmp-aud">…</b> people</span><button class="close" id="cmp-close">✕</button></div>
    <div class="cbody">
      ${a.status && a.status !== 'draft' ? `<div class="cstate"><span class="chipx ${ALERT_STATUS[a.status][1]}">${ALERT_STATUS[a.status][0]}</span>${a.review_note ? ` <span class="hot">“${esc(a.review_note)}”</span>` : ''}${a.approved_by ? ` · approved by ${esc(advocate(a.approved_by)?.full_name || '')}` : ''}${a.sent_at ? ` · sent ${fmtDT(a.sent_at)} to ${a.recipients} · ${a.opens} opened · ${a.clicks} clicked${a.bounces ? ` · ${a.bounces} bounced` : ''}` : ''}</div>` : ''}
      <div class="crow"><span class="cl">From</span><span>${esc(au?.full_name || '')} &lt;${esc(au?.email || '')}&gt; <span class="muted">· replies come to you</span></span></div>
      <div class="crow"><span class="cl">Subject</span><input id="cmp-subject" value="${esc(a.subject || '')}" maxlength="150" ${editable ? '' : 'readonly'}></div>
      <div class="crow tall"><span class="cl">Message</span>${rteHTML('cmp-body', cleanHTML(a.body_html || textToHtml(a.body || '')), editable)}</div>
      <p class="tok">The email adds a button to the ${b ? 'bill' : l ? 'list' : 'tracker'}, your name, and the unsubscribe footer. Keep it short: what is happening, what to do, by when. Select words and press Link (or ⌘K) to link them; paste a web address to link it.</p>
      <div class="btns">
        ${editable ? `<button class="btn sm ghost" id="cmp-save">Save draft</button><button class="btn sm" id="cmp-submit">Submit for approval</button>` : ''}
        ${a.id && (own || me.is_admin) && a.status !== 'sent' ? `<button class="btn sm ghost" id="cmp-test">Send a test to me</button>` : ''}
        ${a.status === 'submitted' && me.is_admin && !own ? `<button class="btn sm" id="cmp-approve">Approve</button><button class="btn sm ghost" id="cmp-return">Send back with a note</button>` : ''}
        ${a.status === 'submitted' && own ? '<span class="tok">Waiting for another admin to approve.</span>' : ''}
        ${a.status === 'approved' && (own || me.is_admin) ? `<button class="btn sm pri" id="cmp-send">Send to <span id="cmp-aud2">…</span> people</button>` : ''}
        ${a.id && ['draft', 'returned'].includes(a.status) ? `<button class="linkbtn danger" id="cmp-delete">Delete</button>` : ''}
      </div>
    </div>
  </div>`;
}
function renderEmails() {
  const v = S.emailView ??= { open: null, q: '' };
  const cur = v.open && (v.open.id ? (S.alerts || []).find(a => a.id === v.open.id) || v.open : v.open);
  const rows = (S.alerts || []).slice().sort((a, b) => ({ submitted: 0, approved: 1, returned: 2, draft: 3, sent: 4 }[a.status] - { submitted: 0, approved: 1, returned: 2, draft: 3, sent: 4 }[b.status]) || String(b.created_at).localeCompare(String(a.created_at)));
  const row = a => `<div class="arow2 ${a.status}" data-alertopen="${a.id}">
      <span class="chipx ${ALERT_STATUS[a.status][1]}">${ALERT_STATUS[a.status][0]}</span>
      <span class="am"><b>${esc(a.subject)}</b><span class="muted">to followers of ${esc(alertTarget(a))} · from ${esc(advocate(a.author_id)?.full_name || '')} · ${fmtDate(a.updated_at || a.created_at)}${a.sent_at ? ` · ${a.recipients} sent · ${a.opens} opened · ${a.clicks} clicked` : ''}</span></span></div>`;
  const hearingNote = `<div class="panel hnote"><div class="ph"><span>🔔 Hearing alerts run on their own</span></div><div class="pempty" style="text-align:left">Anyone who ticked “email me when a hearing is scheduled” gets one email a day listing every hearing on their bills, with HIPHI’s position and ask when the bill has them. Nothing to do here${S.emailCfg?.enabled === false ? ' — <b>email is paused in Session setup, so nothing is going out yet</b>' : ''}.</div></div>`;
  return `<div class="emailswrap">
    <div class="dashhead"><h1>Emails to the public</h1><span class="sub">Action alerts to people who follow a bill or list.</span></div>
    ${cur ? composerHTML(cur) : `<div class="btns" style="margin-bottom:12px"><select id="em-new"><option value="">New alert about…</option><optgroup label="Bills you own or follow">${S.bills.filter(b => b.is_public && b.position !== 'monitor' && !diedish(b) && ((S.assignments[b.id] || []).includes(S.me?.id) || S.me?.is_admin)).sort((x, y) => (x.priority || 9) - (y.priority || 9) || x.bill_number.localeCompare(y.bill_number)).slice(0, 200).map(b => `<option value="b:${b.id}">${esc(billNum(b))} · ${esc(blurb(b, 50))}</option>`).join('')}</optgroup><optgroup label="Lists">${(S.lists || []).filter(l => l.is_published).map(l => `<option value="l:${l.id}">${esc(l.title)}</option>`).join('')}</optgroup><optgroup label="Segments of people">${(S.segments || []).map(x => `<option value="s:${x.id}">${esc(x.name)}</option>`).join('')}</optgroup></select></div>`}
    ${hearingNote}
    <div class="panel"><div class="ph"><span>Action alerts</span><span class="psub">${rows.length ? `${alertsToReview().length} waiting for your approval` : 'none yet'}</span></div>
      ${rows.length ? rows.map(row).join('') : '<div class="pempty">No action alerts yet. Pick a bill or list above to write the first one.</div>'}</div>
  </div>`;
}
function openComposer(alert) { S.emailView ??= { open: null }; S.emailView.open = alert; S.view = 'emails'; S.drawerBill = null; render(); document.getElementById('composer')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
function wireEmails() {
  const v = S.emailView ??= { open: null };
  document.querySelectorAll('[data-alertopen]').forEach(el => el.onclick = () => openComposer((S.alerts || []).find(a => a.id === Number(el.dataset.alertopen))));
  const newFrom = val => { const b = val.startsWith('b:') ? billById(val.slice(2)) : null, l = val.startsWith('l:') ? (S.lists || []).find(x => x.id === val.slice(2)) : null, sg = val.startsWith('s:') ? (S.segments || []).find(x => x.id === val.slice(2)) : null; if (!b && !l && !sg) return; openComposer({ bill_id: b?.id || null, list_id: l?.id || null, segment_id: sg?.id || null, ...alertTemplate(b, l, sg) }); };
  document.querySelectorAll('[data-alertnew]').forEach(el => el.onclick = e => { e.stopPropagation(); newFrom(el.dataset.alertnew); });
  $('#em-new') && ($('#em-new').onchange = () => { const val = $('#em-new').value; if (val) newFrom(val); });
  const cur = v.open; if (!cur) return;
  const aud = document.getElementById('cmp-aud'); if (aud) DB.alertAudience(cur.bill_id, cur.list_id, cur.segment_id).then(n => { aud.textContent = n; const a2 = $('#cmp-aud2'); if (a2) a2.textContent = n; }).catch(() => { aud.textContent = '?'; });
  wireRTE('cmp-body');
  const read = () => { const body_html = cleanHTML($('#cmp-body')?.innerHTML || ''); return { ...cur, subject: $('#cmp-subject')?.value.trim() || '', body_html, body: htmlToText(body_html) }; };
  const valid = a => a.subject.length >= 3 && a.body.length >= 20 ? (a.body_html.length > 40000 ? (toast('That is too long for an email — trim it', true), false) : true) : (toast('Give it a subject and at least a couple of sentences', true), false);
  const step = async (action, note) => { try { const a = await DB.alertStep(cur.id, action, note); v.open = a; toast({ submit: 'Submitted — an admin gets a DM to approve it', approve: 'Approved — the author can send it now', return: 'Sent back with your note', send: `In the next 4:30 pm email to ${a.recipients} people`, test: 'Test copy queued to your inbox' }[action]); render(); } catch (e) { toast(e.message, true); } };
  $('#cmp-close') && ($('#cmp-close').onclick = () => { v.open = null; render(); });
  $('#cmp-save') && ($('#cmp-save').onclick = async () => { const a = read(); if (!valid(a)) return; try { v.open = await DB.saveAlert(a); toast('Draft saved'); render(); } catch (e) { toast(e.message, true); } });
  $('#cmp-submit') && ($('#cmp-submit').onclick = async () => { const a = read(); if (!valid(a)) return; try { const saved = await DB.saveAlert(a); cur.id = saved.id; v.open = saved; await step('submit'); } catch (e) { toast(e.message, true); } });
  $('#cmp-test') && ($('#cmp-test').onclick = () => step('test'));
  $('#cmp-approve') && ($('#cmp-approve').onclick = () => step('approve'));
  $('#cmp-return') && ($('#cmp-return').onclick = () => { const note = prompt('What should change?'); if (note === null) return; step('return', note.trim()); });
  $('#cmp-send') && ($('#cmp-send').onclick = async () => { const n = $('#cmp-aud2')?.textContent || '?'; if (!confirm(`Send this to ${n} people from ${advocate(cur.author_id)?.email || 'your address'}? This cannot be undone.`)) return; await step('send'); });
  $('#cmp-delete') && ($('#cmp-delete').onclick = async () => { try { await DB.deleteAlert(cur.id); v.open = null; toast('Deleted'); render(); } catch (e) { toast(e.message, true); } });
}
// ---------------- Lists: curated sets of public bills the public can follow ----------------
// A list is not tied to a coalition. Following stays in sync: a bill added
// later joins every follower's bills (database trigger). Staff see follower
// counts, and the people who agreed to share their follows (Supporters).
const PUBLIC_APP = () => new URL('track.html', location.href).href.split('?')[0];
function renderLists() {
  const v = S.listView ??= { open: null, q: {} , supporters: null, supQ: '' };
  const lists = (S.lists || []).slice().sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
  const billsOf = l => S.listBills.filter(x => x.list_id === l.id).sort((a, b) => a.sort_order - b.sort_order || a.added_at.localeCompare(b.added_at)).map(x => ({ x, b: billById(x.bill_id) })).filter(r => r.b);
  const card = l => { const rows = billsOf(l), open = v.open === l.id, link = `${PUBLIC_APP()}#list=${l.slug}`, followers = S.listFollowers?.[l.id] || 0;
    const q = (v.q[l.id] || '').trim().toLowerCase(), qn = q.replace(/\s/g, '');
    const hits = q.length >= 2 ? S.bills.filter(b => b.is_public && b.tracked !== false && !rows.some(r => r.b.id === b.id) && (b.bill_number.toLowerCase().includes(qn) || (b.title || '').toLowerCase().includes(q) || (b.public_summary || '').toLowerCase().includes(q))).slice(0, 8) : [];
    return `<div class="panel lcard ${l.is_published ? '' : 'draft'}" id="list-${l.id}">
      <div class="lhead" data-lopen="${l.id}">
        <span class="licon">${iconSvg(l.icon, 'list')}</span>
        <span class="ltitle"><b>${esc(l.title)}</b><span class="lsub">${rows.length} bill${rows.length === 1 ? '' : 's'} · ${followers} following · ${l.is_published ? '<span class="live">published</span>' : '<span class="draft">draft, not visible yet</span>'}</span></span>
        <label class="switch" onclick="event.stopPropagation()"><input type="checkbox" data-lpub="${l.id}" ${l.is_published ? 'checked' : ''}><span>${l.is_published ? 'Published' : 'Publish'}</span></label>
        <span class="lchev">${open ? '▴' : '▾'}</span>
      </div>
      ${open ? `<div class="lbody">
        <div class="lgrid">
          <label>Title<input data-lfield="title" data-list="${l.id}" value="${esc(l.title)}" maxlength="80"></label>
          <label>Icon${iconPick(`data-lfield="icon" data-list="${l.id}"`, l.icon, 'list')}</label>
          <label class="wide">One friendly sentence<input data-lfield="description" data-list="${l.id}" value="${esc(l.description || '')}" maxlength="200" placeholder="What this list is for, in the public’s words"></label>
        </div>
        <div class="lshare"><span class="tok">Link: <a href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a></span><button class="btn sm ghost" data-lcopy="${esc(link)}">Copy link</button><button class="btn sm ghost" data-lembed="${esc(l.slug)}">Copy embed code</button>${l.is_published ? `<button class="btn sm ghost" data-alertnew="l:${l.id}">✉ Email followers</button>` : ''}${l.is_published ? '' : '<span class="tok warn">Publish to make the link work.</span>'}</div>
        <div class="lbills">${rows.length ? rows.map(({ x, b }, i) => `<div class="lrow" data-bill="${b.id}">
            <span class="lord"><button data-lmove="${l.id}|${b.id}|-1" ${i === 0 ? 'disabled' : ''} title="Move up">▲</button><button data-lmove="${l.id}|${b.id}|1" ${i === rows.length - 1 ? 'disabled' : ''} title="Move down">▼</button></span>
            <span class="lmain"><b>${esc(billNum(b))}</b> <span class="muted">${esc(blurb(b, 90))}</span>
              <input class="lnote" data-lnote="${l.id}|${b.id}" value="${esc(x.note || '')}" maxlength="160" placeholder="Optional note for the public: why this bill matters on this list"></span>
            <button class="lrm" data-lrm="${l.id}|${b.id}" title="Remove from this list">×</button></div>`).join('') : '<div class="pempty">No bills yet. Search below, or tick bills in the Table and choose “Add to a list”.</div>'}</div>
        <div class="ladd"><input type="search" data-lq="${l.id}" value="${esc(v.q[l.id] || '')}" placeholder="Add a bill: number or words (public bills only)">
          ${hits.length ? `<div class="lhits">${hits.map(b => `<button data-ladd="${l.id}|${b.id}"><b>${esc(billNum(b))}</b> ${esc(blurb(b, 80))}</button>`).join('')}</div>` : (q.length >= 2 ? '<div class="tok">No public bill matches.</div>' : '')}</div>
        <div class="lfoot"><span class="tok">${l.owner_id ? 'Curated by ' + esc(advocate(l.owner_id)?.full_name || 'HIPHI') : 'Curated by HIPHI'} · updated ${fmtDate(l.updated_at)}</span><button class="linkbtn danger" data-larchive="${l.id}">Archive this list</button></div>
      </div>` : ''}
    </div>`; };
  const sup = v.supporters;
  const supRows = sup ? sup.filter(r => !v.supQ || (r.email + ' ' + (r.name || '') + ' ' + r.bills.join(' ')).toLowerCase().includes(v.supQ.toLowerCase())) : [];
  return `<div class="listswrap">
    <div class="dashhead"><h1>Lists</h1><span class="sub">Sets of bills the public can follow.</span></div>
    <div class="panel lnew"><div class="ph"><span>＋ New list</span></div>
      <div class="lgrid"><label>Title<input id="ln-title" maxlength="80" placeholder="Keiki health 2027"></label><label>Icon${iconPick('id="ln-icon"', 'baby', 'list')}</label>
        <label class="wide">One friendly sentence<input id="ln-desc" maxlength="200" placeholder="The bills that decide what kids eat, breathe and can get care for this year."></label></div>
      <div class="btns"><button class="btn sm" id="ln-create">Create as a draft</button></div></div>
    ${lists.length ? lists.map(card).join('') : '<div class="pempty">No lists yet.</div>'}
    <div class="panel supporters"><div class="ph"><span>🙋 Who follows what</span><span class="psub">every follower, with the bills and lists they follow, lives on the <button class="linkbtn" data-view="people">People</button> page</span></div></div>
  </div>`;
}
function wireLists() {
  const v = S.listView;
  const keepOpen = (id, fn) => async () => { try { await fn(); } catch (e) { toast(e.message, true); } v.open = id; rerenderKeep(); };
  $('#ln-create') && ($('#ln-create').onclick = async () => { const title = $('#ln-title').value.trim(); if (title.length < 2) return toast('Give the list a title', true);
    try { const l = await DB.createList({ title, description: $('#ln-desc').value, icon: $('#ln-icon').value }); v.open = l.id; toast('List created as a draft'); render(); document.getElementById('list-' + l.id)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-lopen]').forEach(el => el.onclick = e => { if (e.target.closest('label, input')) return; v.open = v.open === el.dataset.lopen ? null : el.dataset.lopen; rerenderKeep(); });
  document.querySelectorAll('[data-lpub]').forEach(el => el.onchange = keepOpen(el.dataset.lpub, async () => { const l = S.lists.find(x => x.id === el.dataset.lpub); const on = el.checked;
    if (on && !S.listBills.some(x => x.list_id === l.id)) { el.checked = false; throw new Error('Add at least one bill before publishing'); }
    await DB.updateList(l.id, { is_published: on }); toast(on ? 'Published — the link works now' : 'Unpublished'); }));
  document.querySelectorAll('[data-lfield]').forEach(el => el.onchange = keepOpen(el.dataset.list, async () => { const val = el.value.trim(); if (el.dataset.lfield === 'title' && val.length < 2) throw new Error('Title is too short'); await DB.updateList(el.dataset.list, { [el.dataset.lfield]: val || null }); toast('Saved'); }));
  document.querySelectorAll('[data-lnote]').forEach(el => el.onchange = async () => { const [lid, bid] = el.dataset.lnote.split('|'); try { await DB.setListBill(lid, bid, { note: el.value.trim() || null }); toast('Note saved'); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-lrm]').forEach(el => el.onclick = e => { e.stopPropagation(); const [lid, bid] = el.dataset.lrm.split('|'); keepOpen(lid, async () => { await DB.removeListBill(lid, bid); toastUndo('Removed from the list', async () => { await DB.addListBills(lid, [bid]); v.open = lid; rerenderKeep(); }); })(); });
  document.querySelectorAll('[data-ladd]').forEach(el => el.onclick = () => { const [lid, bid] = el.dataset.ladd.split('|'); keepOpen(lid, async () => { await DB.addListBills(lid, [bid]); v.q[lid] = ''; })(); });
  document.querySelectorAll('[data-lmove]').forEach(el => el.onclick = e => { e.stopPropagation(); const [lid, bid, d] = el.dataset.lmove.split('|');
    keepOpen(lid, async () => { const rows = S.listBills.filter(x => x.list_id === lid).sort((a, b) => a.sort_order - b.sort_order || a.added_at.localeCompare(b.added_at)); const i = rows.findIndex(x => x.bill_id === bid), j = i + Number(d); if (j < 0 || j >= rows.length) return;
      [rows[i], rows[j]] = [rows[j], rows[i]]; for (let k = 0; k < rows.length; k++) if (rows[k].sort_order !== 100 + k) await DB.setListBill(lid, rows[k].bill_id, { sort_order: 100 + k }); })(); });
  document.querySelectorAll('[data-lq]').forEach(el => { let t; el.oninput = () => { v.q[el.dataset.lq] = el.value; clearTimeout(t); t = setTimeout(() => { v.open = el.dataset.lq; rerenderKeep(); const n = document.querySelector(`[data-lq="${el.dataset.lq}"]`); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); }; });
  document.querySelectorAll('[data-lcopy]').forEach(el => el.onclick = async () => { try { await navigator.clipboard.writeText(el.dataset.lcopy); toast('Link copied'); } catch { prompt('Copy this link', el.dataset.lcopy); } });
  document.querySelectorAll('[data-lembed]').forEach(el => el.onclick = async () => { const u = new URL('embed.html', location.href); u.search = ''; u.searchParams.set('list', el.dataset.lembed);
    const code = `<iframe id="hiphi-tracker" src="${u.href}" title="HIPHI bill list" style="width:100%;border:0;min-height:420px" loading="lazy"></iframe>\n<script>addEventListener('message',function(e){if(e.data&&e.data.hiphiTrackerHeight)document.getElementById('hiphi-tracker').style.height=e.data.hiphiTrackerHeight+'px'})<\/script>`;
    try { await navigator.clipboard.writeText(code); toast('Embed code copied'); } catch { prompt('Copy this code', code); } });
  document.querySelectorAll('[data-larchive]').forEach(el => el.onclick = async () => { const l = S.lists.find(x => x.id === el.dataset.larchive); if (!confirm(`Archive “${l.title}”? The public link stops working; people keep the bills they already follow.`)) return; try { await DB.archiveList(l.id); toast('Archived'); render(); } catch (e) { toast(e.message, true); } });
}
// ---------------- Triage: every introduced bill gets one decision ----------------
// Sandbox: keyword rules against the untracked index (titles + descriptions).
function demoTriageQueue(campaignId, matchedOnly) {
  const idx = (S.snapshot?.index || []).filter(b => !/^GM/.test(b.bill_number) && !S.demoTriaged?.has(b.id) && !S.bills.some(x => x.id === b.id));
  const rules = S.campaigns.filter(c => (c.keywords || []).length);
  const rows = idx.map(b => { const txt = ((b.title || '') + ' ' + (b.description || '')).toLowerCase();
    const matches = rules.map(c => ({ campaign_id: c.id, name: c.name, terms: c.keywords.filter(k => txt.includes(k.toLowerCase())) })).filter(m => m.terms.length);
    return { id: b.id, bill_number: b.bill_number, chamber: b.chamber, title: b.title, description: b.description || null, introduced_at: null, companions: [], matches: matches.length ? matches : null, lookalike: null }; });
  return rows.filter(r => (!campaignId || (r.matches || []).some(m => m.campaign_id === campaignId)) && (!matchedOnly || r.matches))
    .sort((a, b) => (b.matches ? 1 : 0) - (a.matches ? 1 : 0) || a.bill_number.localeCompare(b.bill_number));
}
const DEMO_READINESS = [
  { key: 'deadlines', level: 'block', label: '2026 session calendar loaded', ok: true, detail: '12 deadlines for 2026', fix: '' },
  { key: 'slots', level: 'block', label: 'Committee hearing schedules loaded', ok: true, detail: '91 meeting slots', fix: '' },
  { key: 'committees', level: 'block', label: 'Committees and chairs current', ok: true, detail: '33 committees with a chair', fix: '' },
  { key: 'advocates_auth', level: 'block', label: 'Every team member can sign in', ok: false, detail: '2 without an account: LR, RK', fix: 'Supabase → Authentication → Users → Add user (hiphi.org email).' },
  { key: 'slack', level: 'block', label: 'Slack connected', ok: true, detail: '#hearing-alerts-2027', fix: '' },
  { key: 'sync', level: 'block', label: 'Bill sync healthy', ok: true, detail: 'last run 6:10 AM ok', fix: '' },
  { key: 'email', level: 'info', label: 'Email', ok: null, detail: 'paused — nothing is sent', fix: '' },
  { key: 'template', level: 'manual', label: 'Testimony template Doc has every token', ok: false, detail: '', fix: 'Open the template; tokens are listed under Settings → Slack.' },
  { key: 'rehearsal', level: 'manual', label: 'Full rehearsal done', ok: false, detail: '', fix: 'One afternoon the week of January 4 with a [TEST] hearing.' },
];
async function loadTriage() {
  S.triage ??= { camp: null, matchedOnly: true, rows: null, counts: null, focus: 0, last: null };
  try {
    const [rows, counts] = await Promise.all([DB.triageQueue(S.triage.camp, S.triage.matchedOnly), DB.triageCounts()]);
    S.triage.rows = rows; S.triage.counts = counts; S.triage.focus = Math.min(S.triage.focus, Math.max(0, rows.length - 1));
  } catch (e) { S.triage.rows = []; toast('Could not load the triage queue: ' + e.message, true); }
  if (S.view === 'triage' || S.view === 'add') { const q = $('#addq'), val = q?.value || '', pos = q?.selectionStart; rerenderKeep(); const n = $('#addq'); if (n && val) { n.value = val; n.setSelectionRange(pos, pos); } }
}
function bestCampaign(r) {
  if (r.lookalike?.coalition) { const c = S.campaigns.find(x => x.name === r.lookalike.coalition); if (c) return c; }
  if (r.matches?.length) { const c = S.campaigns.find(x => x.id === r.matches[0].campaign_id); if (c) return c; }
  return S.campaigns.find(c => c.name === 'General HIPHI') || S.campaigns[0];
}
// Simple: the New bills instructions show on the first visit, then fold into a "How this works" link.
const triageSeen = () => { if (S.triageFirstVisit) return false; try { return !!localStorage.getItem('hiphi_triage_seen'); } catch { return true; } };
// close any open New bills "⋯" menu on an outside click or Escape
document.addEventListener('click', e => { if (!e.target.closest('details.tmore')) document.querySelectorAll('details.tmore[open]').forEach(d => { d.open = false; }); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('details.tmore[open]').forEach(d => { d.open = false; d.querySelector('summary')?.focus(); }); });
function renderTriage(embedded = false) {
  if (S.triageFirstVisit === undefined) { S.triageFirstVisit = !triageSeen(); try { localStorage.setItem('hiphi_triage_seen', '1'); } catch {} }
  const t = S.triage ??= { camp: null, matchedOnly: true, rows: null, counts: null, focus: 0, last: null };
  if (t.rows === null) loadTriage();
  const c = t.counts || {};
  const chips = `<div class="tchips">
      <button class="fchip ${!t.camp ? 'on' : ''}" data-tcamp="">All coalitions</button>
      ${S.campaigns.filter(x => (x.keywords || []).length).map(x => `<button class="fchip ${t.camp === x.id ? 'on' : ''}" data-tcamp="${x.id}">${esc(x.name)}${x.owner_id && advocate(x.owner_id) ? ` <span class="cnt">${esc(advocate(x.owner_id).initials)}</span>` : ''}</button>`).join('')}
      <label class="row tmatched"><input type="checkbox" id="t-matched" ${t.matchedOnly ? 'checked' : ''}><span>suggestions only</span></label></div>`;
  const hi = (text, terms) => { let out = esc(text || ''); for (const k of terms) { const re = new RegExp('(' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'); out = out.replace(re, '<mark>$1</mark>'); } return out; };
  const row = (r, i) => { const best = bestCampaign(r); const terms = (r.matches || []).flatMap(m => m.terms); return `
    <div class="trow ${i === t.focus ? 'kfocus' : ''}" data-tid="${r.id}" data-ti="${i}">
      <div class="tmain">
        <div class="tl1"><b>${esc(r.bill_number)}</b> <span class="ttitle">${hi(titleCaseHI(r.title), terms)}</span>${(r.companions || []).length ? ` <span class="chipx c-gray" title="companion">${esc(r.companions.join(', '))}</span>` : ''}</div>
        ${r.description ? `<div class="tdesc">${hi(r.description, terms)}</div>` : ''}
        <div class="tsig">${(r.matches || []).map(m => `<span class="chipx c-navy">${esc(m.name)}</span> <span class="tterms">${m.terms.map(esc).join(', ')}</span>`).join(' · ')}
          ${r.lookalike ? `<span class="tlook">Looks like <b>${esc(r.lookalike.bill_number)}</b> (${r.lookalike.session_year})${r.lookalike.coalition ? ' · ' + esc(r.lookalike.coalition) : ''}${r.lookalike.position ? ' · ' + esc(POSITIONS.find(p => p[0] === r.lookalike.position)?.[1] || r.lookalike.position) : ''}${r.lookalike.priority ? ' · P' + r.lookalike.priority : ''}</span>` : ''}
          ${!r.matches && !r.lookalike ? '<span class="muted">no keyword matched</span>' : ''}</div>
      </div>
      <div class="tacts">
        <button class="btn sm" data-ttrack="${r.id}" data-tcampid="${best.id}">Track as ${esc(best.name)}</button>
        ${`<button class="btn sm ghost" data-tskip="${r.id}">Skip</button>
        <details class="tmore"><summary title="Track as another coalition, or read it at the Capitol" aria-label="More choices for ${esc(r.bill_number)}">⋯</summary><div class="tmorebox"><select class="tsel" data-tsel="${r.id}" title="Track as another coalition"><option value="">other…</option>${S.campaigns.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><a class="btn sm ghost" href="https://www.capitol.hawaii.gov/session/measure_indiv.aspx?billtype=${esc(r.bill_number.replace(/\d+/, ''))}&billnumber=${esc(r.bill_number.replace(/\D+/, ''))}&year=${SESSION_YEAR}" target="_blank" rel="noopener">Capitol ↗</a></div></details>`}
      </div>
    </div>`; };
  const BATCH = 25; t.show ??= BATCH; t.done ??= 0;
  const campName = t.camp ? (S.campaigns.find(x => x.id === t.camp)?.name || 'this coalition') : 'all coalitions';
  const left = t.rows ? t.rows.length : 0, total = left + t.done;
  const progress = t.rows === null ? '' : `<div class="tprog"><div class="tprogbar"><span style="width:${total ? Math.round(t.done / total * 100) : 0}%"></span></div>
      <span><b>${t.done}</b> decided this sitting · <b>${left}${left >= 400 ? '+' : ''}</b> left ${t.matchedOnly ? 'among the suggestions' : 'undecided'} for ${esc(campName)}</span></div>`;
  const rows = t.rows === null ? '<div class="pempty">Loading the queue…</div>'
    : t.rows.length ? t.rows.slice(0, t.show).map(row).join('') + (t.rows.length > t.show ? `<button class="pempty boardmore" id="t-more">Show ${Math.min(BATCH, t.rows.length - t.show)} more · ${t.rows.length - t.show} further down the queue</button>` : '')
    : `<div class="tdone"><div class="tdonebig">🤙 Done${t.camp ? ` for ${esc(campName)}` : ''}</div><p>${t.done ? `You decided ${t.done} bill${t.done === 1 ? '' : 's'} this sitting. ` : ''}Nothing is waiting${t.matchedOnly ? ' among the suggestions. New bills show up here as they are introduced; untick “suggestions only” to look through every undecided bill' : ''}.</p></div>`;
  return `<div class="triage">
    <div class="dashhead ${embedded ? 'sub2' : ''}">${embedded ? '<h2 class="h1like">Decide on the new ones</h2>' : '<h1>New bills</h1>'}<span class="sub">${c.introduced != null ? `${c.introduced} bills introduced in ${c.year} · <b>${c.undecided}</b> undecided · ${c.suggested} suggested · ${c.tracked} tracked` : 'every introduced bill gets one decision: track it or skip it'}${t.last ? ` · <a data-tundo="${t.last.id}">undo ${esc(t.last.bill_number)}</a>` : ''}</span></div>
    ${triageSeen() && !t.how ? `<p class="boardhow short"><button class="linkbtn" id="t-how">How this works</button></p>` : `<p class="boardhow">`}${triageSeen() && !t.how ? '' : `Each row is a bill nobody has decided on. <b>Track</b> puts it on the tracker under that coalition with the coalition’s owner, Monitor, P2 — change any of that on the bill page later. <b>Skip</b> hides it for good (undo is one click). Keys: <kbd>j</kbd>/<kbd>k</kbd> move, <kbd>t</kbd> track, <kbd>s</kbd> skip, <kbd>u</kbd> undo.</p>`}
    ${chips}
    ${progress}
    <div class="tlist">${rows}</div>
  </div>`;
}
function wireTriage() {
  const t = S.triage; if (!t) return;
  document.querySelectorAll('[data-tcamp]').forEach(el => el.onclick = () => { t.camp = el.dataset.tcamp || null; t.rows = null; t.focus = 0; t.show = 25; render(); });
  document.querySelectorAll('details.tmore').forEach(d => d.addEventListener('toggle', () => { if (d.open) document.querySelectorAll('details.tmore[open]').forEach(o => { if (o !== d) o.open = false; }); }));
  document.querySelectorAll('.trow .tdesc').forEach(el => el.onclick = e => { e.stopPropagation(); el.classList.toggle('open'); });
  $('#t-how') && ($('#t-how').onclick = () => { t.how = true; rerenderKeep(); });
  $('#t-more') && ($('#t-more').onclick = () => { t.show = (t.show || 25) + 25; rerenderKeep(); });
  $('#t-matched') && ($('#t-matched').onchange = () => { t.matchedOnly = $('#t-matched').checked; t.rows = null; render(); });
  const act = async (id, fn) => { const r = (t.rows || []).find(x => x.id === id); if (!r) return;
    try { await fn(r); t.rows = t.rows.filter(x => x.id !== id); t.done = (t.done || 0) + 1; t.focus = Math.min(t.focus, Math.max(0, Math.min(t.rows.length, t.show || 25) - 1)); if (t.counts) { t.counts.undecided--; } rerenderKeep(); }
    catch (e) { toast(e.message, true); } };
  document.querySelectorAll('[data-ttrack]').forEach(el => el.onclick = () => act(el.dataset.ttrack, async r => { await DB.triageTrack(r, el.dataset.tcampid); t.last = { ...r, tracked: true }; if (t.counts) t.counts.tracked++; toast(`${r.bill_number} tracked as ${S.campaigns.find(c => c.id === el.dataset.tcampid)?.name || ''}`); }));
  document.querySelectorAll('[data-tsel]').forEach(el => el.onchange = () => { if (!el.value) return; act(el.dataset.tsel, async r => { await DB.triageTrack(r, el.value); t.last = { ...r, tracked: true }; if (t.counts) t.counts.tracked++; toast(`${r.bill_number} tracked as ${S.campaigns.find(c => c.id === el.value)?.name || ''}`); }); });
  document.querySelectorAll('[data-tskip]').forEach(el => el.onclick = () => act(el.dataset.tskip, async r => { await DB.triageSkip(r); t.last = { ...r, tracked: false }; toastUndo(`${r.bill_number} skipped`, async () => { await DB.triageUndo(r); t.last = null; t.rows = null; t.done = Math.max(0, (t.done || 0) - 1); render(); }); }));
  document.querySelectorAll('[data-tundo]').forEach(el => el.onclick = async () => { const r = t.last; if (!r) return; try { await DB.triageUndo(r); t.last = null; t.rows = null; t.done = Math.max(0, (t.done || 0) - 1); render(); toast(`${r.bill_number} is back in the queue`); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('.trow').forEach(el => el.onclick = e => { if (e.target.closest('button, select, a')) return; t.focus = Number(el.dataset.ti); document.querySelectorAll('.trow').forEach(x => x.classList.toggle('kfocus', x === el)); });
}
const titleCaseHI = t => String(t || '').replace(/^RELATING TO /i, 'Relating to ').replace(/\b([A-Z]{2,})\b/g, w => w.charAt(0) + w.slice(1).toLowerCase()).replace(/\bHawaii\b/g, 'Hawaiʻi');
function renderAdd() {
  // One page for bringing bills in: search every introduced measure, and
  // below it the queue of new bills nobody has decided on yet (the old Triage).
  return `<div class="addbill">
    <div class="dashhead"><h1>New bills</h1><span class="sub">Find any bill, or decide on new ones.</span></div>
    <input type="search" id="addq" placeholder="Search every introduced bill: SB123, e-cigarettes, school meals…">
    <div class="results" id="addresults"></div>
  </div>
  ${renderTriage(true)}`;
}

// ---------------- drawer ----------------
async function openDrawer(billId) {
  S.drawerBill = billId; render();
  const b = S.bills.find(x => x.id === billId);
  if (b?.companions?.length) {
    DB.companionInfo(b.companions).then(rows => {
      const el = $('#compmount'); if (!el) return;
      el.innerHTML = b.companions.map(num => {
        const r = rows.find(x => x.bill_number === num);
        if (!r) return esc(num);
        const st = r.stage_override || r.stage || 'introduced';
        const cls = st === 'enacted' ? 'c-green' : (st === 'dead' || st === 'vetoed') ? 'c-gray' : 'c-teal';
        const inApp = S.bills.find(x => x.id === r.id);
        const link = inApp ? `<a href="#" data-comp="${r.id}">${esc(num)}</a>`
          : `<a href="${esc(capitolUrl(r))}" target="_blank" rel="noopener">${esc(num)} ↗</a>`;
        return `<span class="comp">${link}<span class="chipx ${cls}">${STAGE_LABEL[st]||st}</span>${r.tracked ? '' : '<span class="chipx c-gray">not tracked</span>'}</span>`;
      }).join('');
      el.querySelectorAll('[data-comp]').forEach(a =>
        a.onclick = ev => { ev.preventDefault(); openDrawer(a.dataset.comp); });
    }).catch(() => {});
  }
  try {
    const tl = await DB.timeline(billId);
    const el = $('#tlmount'); if (el) el.innerHTML = timelineHTML(tl);
  } catch (e) { toast('Could not load timeline: ' + e.message, true); }
}
function timelineHTML(tlIn) {
  let tl = tlIn;
  if (!tl.length) return `<div style="color:var(--muted);font-size:12.5px">No activity yet.</div>`;
  // The whole history, newest first (the Timeline tab is the last one, so it
  // gets the room). Sandbox: nothing after the frozen date exists.
  // "Hearing notice posted - X" rows are the sync's own bookkeeping, dated when
  // the hearing was imported; the official "has scheduled a public hearing"
  // action already tells the story, so they stay out of the timeline.
  const shown = tl.filter(ev => !(ev.type === 'hearing_auto' && /^Hearing notice posted/.test(ev.title || '')));
  tl = shown;
  return `<div class="tlcap">${tl.length} entr${tl.length === 1 ? 'y' : 'ies'}, newest first. Entries the team logged show who wrote them.${DEMO ? ` · sandbox is frozen at ${fmtDate(DEMO_ASOF, { year: 'numeric' })}, later actions are not here` : ''}</div>` +
    `<div class="tl">${shown.map(ev => {
    const team = ev.source === 'team', a = advocate(ev.advocate_id);
    // The Capitol dates its actions but gives no time (they arrive stamped 8:00 AM), and every one says
    // "Official action - House"; the date and the chamber are the facts, on one line.
    const ch = !team && /^Official action\s*-\s*(House|Senate)$/i.exec(ev.details || '');
    return `<div class="ev ${team?'team':''}">
      <div class="when">${team ? `${fmtDT(ev.occurred_at)} · <b>${esc(a ? a.full_name : 'Team')}</b>` : `${fmtDate(ev.occurred_at, { weekday: 'short', year: '2-digit' }).replace(/^(\w{3}),/, '$1')}${ch ? ` · ${ch[1]}` : ''}`}</div>
      <div class="what">${esc(ev.title)}</div>
      ${ev.details && !ch ? `<div class="who">${esc(ev.details)}</div>` : ''}
    </div>`; }).join('')}</div>`;
}
// What the public page is actually showing for this bill right now.
// public_bills gates the action ask on public_action_until >= current_date,
// so an ask with a past date (or no date) silently shows nothing. Staff had
// no way to see that, because these fields had no interface at all.
const hiToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' });
function pubStateCls(b) {
  if (!b.tracked || !b.is_public) return 'pubstate off';
  if (!b.public_summary) return 'pubstate warn';
  if (b.public_action && (!b.public_action_until || b.public_action_until < hiToday()))
    return 'pubstate warn';
  return 'pubstate live';
}
function pubStateText(b) {
  if (!b.tracked) return 'Not tracked, so it does not appear on the public page.';
  if (!b.is_public) return 'Hidden from the public page.';
  if (!b.public_summary)
    return 'Live with no summary — visitors see the bill title and status only.';
  if (b.public_action && !b.public_action_until)
    return 'Action ask written but no expiry date, so it is NOT being shown. Set a date.';
  if (b.public_action && b.public_action_until < hiToday())
    return `Action ask expired ${fmtDate(b.public_action_until)} and is no longer shown.`;
  if (b.public_action)
    return `Summary live. Action ask runs through ${fmtDate(b.public_action_until)}.`;
  return 'Summary live. No action ask set.';
}

// One row per draft document, newest first. Only rendered when a draft
// exists - most bills never have one, and the drawer is long enough.
const DRAFT_LABEL = { draft: 'Draft', review: 'In review', second_review: 'Needs 2nd approval',
  approved: 'Approved', filed: 'Filed', cancelled: 'Hearing cancelled' };
const DRAFT_TAG = { draft: 'a', review: 'w', second_review: 'w', approved: 'g', filed: 't', cancelled: 'a' };
const dWhen = iso => iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'Pacific/Honolulu',
  weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
const nameOf = id => advocate(id)?.full_name || 'someone';
const listNames = (pred, sep) => S.advocates.filter(a => pred(a) && a.is_active !== false)
  .map(a => a.full_name).join(sep) || 'an admin';
// One line that says where the draft is and who it is waiting on.
function draftWho(d) {
  switch (d.status) {
    case 'review': return `Sent by ${nameOf(d.submitted_by)} ${dWhen(d.submitted_at)} \u00b7 waiting for ${listNames(a => a.is_admin, ' or ')}`;
    case 'second_review': return `Approved by ${nameOf(d.approved_by)} \u00b7 first testimony on this bill, needs ${listNames(a => a.is_reviewer, ' or ')}`;
    case 'approved': return `Approved by ${nameOf(d.second_approved_by || d.approved_by)} ${dWhen(d.second_approved_at || d.approved_at)} \u00b7 file it at the Capitol, then mark it filed`;
    case 'filed': return `Filed by ${nameOf(d.filed_by)} ${dWhen(d.filed_at)}`;
    case 'draft': return d.submitted_at ? 'Back to draft' : 'Write it in the Doc, then submit for review';
    default: return '';
  }
}
// Which buttons this user gets on this draft.
function draftActions(d) {
  const me = S.me || {};
  const mine = d.submitted_by && d.submitted_by === me.id;
  switch (d.status) {
    case 'draft': return [['submit', 'Submit for review', 'pri']];
    case 'review': return me.is_admin || (me.can_approve && !mine) ? [['approve', 'Approve', 'pri'], ['changes', 'Request changes']]   // 098: approvers (Kris) too
      : mine ? [['withdraw', 'Withdraw']] : [];
    case 'second_review': return me.is_reviewer ? [['approve', 'Approve', 'pri'], ['changes', 'Request changes']]
      : mine ? [['withdraw', 'Withdraw']] : [];
    case 'approved': return [['filed', 'Mark filed', 'pri']];
    case 'filed': return [['unfile', 'Unmark filed']];
    default: return [];
  }
}
// The one button on a due card is whatever the draft needs next. It opens
// the bill, where the real buttons live - one workflow, not two.
function draftActionBtn(b, committee) {
  const d = draftFor(b.id, committee), me = S.me || {};
  const [label, cls] = !d ? ['No draft yet', 'ghost']
    : d.status === 'draft' ? ['Submit for review', '']
    : d.status === 'review' ? (me.is_admin ? ['Approve', ''] : ['In review', 'ghost'])
    : d.status === 'second_review' ? (me.is_reviewer ? ['Approve', ''] : ['Needs 2nd approval', 'ghost'])
    : d.status === 'approved' ? ['Mark filed', '']
    : d.status === 'filed' ? ['Filed ✓', 'ghost'] : ['Open draft', 'ghost'];
  return `<button class="btn sm ${cls}" data-openbill="${b.id}">${label}</button>`;
}
// One way to say how long is left: "in 40h" under two days, "in 3d" beyond.
const inWhen = iso => { const ms = new Date(iso) - Date.now(); if (ms <= 0) return 'passed';   // callers say "deadline passed"
  const h = Math.round(ms / 36e5); return h < 48 ? `in ${h}h` : `in ${Math.ceil(ms / 864e5)}d`; };
// A bill number is easy to forget; every home-page row carries the plain-language
// summary (public summary, else the official description, else the title).
const blurb = (b, n = 90) => { const t = (b.public_summary || b.description || b.title || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : t; };
const priCls = b => b.priority === 1 ? ' p3' : '';   // class name kept; P1 rows are double height
// Default order everywhere on the home page: priority first, then the closest deadline.
const byPri = (x, y) => (x.b.priority || 9) - (y.b.priority || 9);
// "HB 1563 HD1": the draft the bill is currently on rides along with the number.
const billNum = b => b.bill_number + (b.current_version ? ' ' + b.current_version : '');
const roomShort = r => (r || 'room TBD').replace(/\s*via videoconference/i, '').replace(/^Conference Room\s+/i, 'Rm ');
// Legislators' addresses follow one pattern: rep/sen + last name @capitol.hawaii.gov.
// A joint stop gives every chair, comma-separated in one mailto, and "Rep. Takayama and Rep. Marten".
function chairMail(code) {
  // The committee roster knows who chairs it; the last word of the name broke on two-word surnames
  // ("San Buenaventura", "Dela Cruz") and sent email to an address that does not exist (9/19).
  const out = codesOf(code).map(k => S.committees?.[k]).filter(c => c?.chair).map(c => {
    const m = (S.committeeMembers || []).find(x => x.committee === c.code && x.role === 'chair'), lg = m && (S.legislators || []).find(l => l.id === m.legislator_id);
    const clean = c.chair.replace(/^(rep\.|sen\.|representative|senator)\s+/i, '').replace(/\s*(jr\.?|sr\.?|ii|iii|iv)$/i, '').trim();
    const surname = lg?.sort_name ? lg.sort_name.split(',')[0] : clean.split(/\s+/).pop();
    const last = surname.toLowerCase().replace(/[^a-z]/g, '');
    return { name: c.chair, last: surname, title: c.chamber === 'S' ? 'Sen.' : 'Rep.', email: lg?.email || `${c.chamber === 'S' ? 'sen' : 'rep'}${last}@capitol.hawaii.gov` }; });
  if (!out.length) return null;
  return { ...out[0], n: out.length, email: out.map(x => x.email).join(','), who: out.map(x => `${x.title} ${x.last}`).join(' and ') };
}
const attendees = h => (S.attend?.[h.id] || []).map(advocate).filter(Boolean);
const OUTCOME_LABEL = { passed: 'Passed', passed_amended: 'Passed with amendments', deferred: 'Deferred', recommitted: 'Recommitted' };
const OUTCOME_CLS = { passed: 'c-green', passed_amended: 'c-green', deferred: 'c-red', recommitted: 'c-gold' };
// Left-edge stripe by position: the same bill looks the same in every section.
const posCls = b => ({ strongly_support: 'pos-support', support: 'pos-support', support_amend: 'pos-support', strongly_oppose: 'pos-oppose', oppose: 'pos-oppose',
  neutral: 'pos-neutral', monitor: 'pos-monitor' }[b.position] || 'pos-none');
// Status priority for the one chip a Desk row can afford.
const DRAFT_RANK = { approved: 5, second_review: 4, review: 3, draft: 2, filed: 1 };
const unreadCount = b => (S.messages?.[b.id] || []).filter(m => m.advocate_id !== S.me?.id && (!S.chatSeen?.[b.id] || m.created_at > S.chatSeen[b.id])).length;
const chatChip = b => { const n = unreadCount(b); return n ? `<span class="chipx c-gold chatchip" title="${n} new message${n === 1 ? '' : 's'} in the chat">✉\ufe0e ${n} new</span>` : ''; };
function draftChip(b) { return draftChipBase(b) + chatChip(b); }
function draftChipBase(b) {
  const d = (S.drafts[b.id] || []).filter(x => x.status !== 'cancelled')
    .sort((x, y) => (DRAFT_RANK[y.status] || 0) - (DRAFT_RANK[x.status] || 0))[0];
  if (!d) return '';
  const label = d.status === 'filed' ? `Filed \u00b7 ${advocate(d.filed_by)?.initials || ''}`.trim()
    : d.status === 'approved' ? 'Approved, not filed' : DRAFT_LABEL[d.status];
  return `<span class="chipx dkdraft t-${DRAFT_TAG[d.status]}">${esc(label)}</span>`;
}
// Demo mode plays the same state machine locally so training can click through it.
function demoTransition(d, action, note, url) {
  const me = S.me, now = new Date().toISOString();
  const bad = m => { throw new Error(m); };
  if (action === 'submit') Object.assign(d, { status: 'review', submitted_by: me.id, submitted_at: now, review_note: null });
  else if (action === 'approve' && d.status === 'review') {
    if (!me.is_admin && !(me.can_approve && d.submitted_by !== me.id)) bad('The first approval is by an admin or an approver (not on testimony they sent)');
    const first = !Object.values(S.drafts).flat().some(x => x.bill_id === d.bill_id && x.id !== d.id && ['approved', 'filed'].includes(x.status));
    Object.assign(d, { status: first ? 'second_review' : 'approved', approved_by: me.id, approved_at: now, first_for_bill: first });
  } else if (action === 'approve' && d.status === 'second_review') {
    if (!me.is_reviewer) bad('The second approval is by a reviewer (Jess or Jaylen)');
    Object.assign(d, { status: 'approved', second_approved_by: me.id, second_approved_at: now });
  } else if (action === 'request_changes') Object.assign(d, { status: 'draft', review_note: note || null });
  else if (action === 'withdraw') d.status = 'draft';
  else if (action === 'file') Object.assign(d, { status: 'filed', filed_by: me.id, filed_at: now, filed_url: url || null });
  else if (action === 'unfile') Object.assign(d, { status: 'approved', filed_by: null, filed_at: null, filed_url: null });
  else if (action === 'unapprove') {   // as the server does (058): the approver, while nothing further has happened
    if (d.status === 'approved' && d.second_approved_by === me.id) Object.assign(d, { status: 'second_review', second_approved_by: null, second_approved_at: null });
    else if (['second_review', 'approved'].includes(d.status) && d.approved_by === me.id && !d.second_approved_by) Object.assign(d, { status: 'review', approved_by: null, approved_at: null, first_for_bill: null });
    else bad('This approval can no longer be undone.');
  }
  else bad('Unknown action');
}
function draftFor(billId, committee) {
  return (S.drafts[billId] || []).find(d => d.committee === committee && d.status !== 'cancelled');
}
function draftsHTML(b) {
  const list = (S.drafts[b.id] || []).slice().sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
  if (!list.length) return '';
  const ui = S.draftUI || {};
  return `<div class="sec">Testimony <span class="tag a">from hearing notices</span></div>
    <div class="drafts">${list.map(d => {
      const acts = d.status === 'cancelled' ? [] : draftActions(d);
      const form = ui.id === d.id ? (ui.mode === 'changes'
        ? `<div class="draftform"><input class="dfnote" placeholder="What should change?" aria-label="What should change">
             <button class="draftbtn pri" data-act="request_changes">Send</button><button class="draftbtn" data-act="cancelui">Cancel</button></div>`
        : `<div class="draftform"><input class="dfurl" placeholder="Capitol confirmation link (optional)" aria-label="Confirmation link">
             <button class="draftbtn pri" data-act="file">Filed</button><button class="draftbtn" data-act="cancelui">Cancel</button></div>`) : '';
      return `<div class="draftrow${d.status === 'cancelled' ? ' off' : ''}" data-draft="${esc(d.id)}">
      <span class="tag ${DRAFT_TAG[d.status] || 'a'}">${DRAFT_LABEL[d.status] || esc(d.status)}</span>
      <span class="draftc">${esc(d.committee)}</span>
      <a class="draftlink" href="${esc(d.doc_url)}" target="_blank" rel="noopener">Open draft \u2197</a>
      ${d.filed_url ? `<a class="draftlink" href="${esc(d.filed_url)}" target="_blank" rel="noopener">Confirmation \u2197</a>` : ''}
      ${d.status === 'approved' ? `<a class="draftlink" href="${esc(capitolUrl(b))}" target="_blank" rel="noopener">File at Capitol \u2197</a>` : ''}
      <span class="draftacts">${acts.map(([a, l, c]) => `<button class="draftbtn${c ? ' ' + c : ''}" data-act="${a}">${l}</button>`).join('')}</span>
      <span class="draftwho">${esc(draftWho(d))}</span>
      ${d.status === 'draft' && d.review_note ? `<span class="draftnote">Changes requested: ${esc(d.review_note)}</span>` : ''}
      ${form}
    </div>`; }).join('')}</div>`;
}

// Open items first, then finished ones. Overdue is called out in red, since a
// missed testimony deadline is the whole point of tracking these.
// ---------------- chat: the team talking inside the bill ----------------
function chatHTML(b) {
  const list = (S.messages[b.id] || []).slice().sort((x, y) => String(x.created_at).localeCompare(String(y.created_at)));
  const unread = unreadCount(b);
  const when = iso => { const d = new Date(iso), ms = Date.now() - d; return ms < 36e5 ? `${Math.max(1, Math.round(ms / 6e4))}m ago` : ms < 864e5 ? fmtDT(iso).replace(/^.*?, /, '') : fmtDT(iso); };
  const shown = S.drawerOpen.chatAll ? list : list.slice(-12);
  const linkBills = t => esc(t).replace(/\b([HS]B ?\d{1,4})\b/g, (m, n) => `<a data-jumpbill="${n.replace(/\s/g, '')}">${m}</a>`);
  const row = m => { const a = advocate(m.advocate_id), mine = m.advocate_id === S.me?.id, fresh = !mine && (!S.chatSeen[b.id] || m.created_at > S.chatSeen[b.id]); return `
    <div class="msg ${mine ? 'mine' : ''} ${fresh ? 'fresh' : ''}" data-msg="${esc(m.id)}">
      ${a ? av(a, 'avatar sm') : '<span class="avatar sm">?</span>'}
      <div class="msgb"><div class="msgh"><b>${esc(a?.full_name || 'Someone')}</b><span class="msgt">${when(m.created_at)}</span>${mine || S.me?.is_admin ? `<button class="msgdel" data-msgdel="${esc(m.id)}" title="Delete">✕</button>` : ''}</div>
        <div class="msgtext">${linkBills(m.body).replace(/\n/g, '<br>')}</div></div>
    </div>`; };
  return `<div class="sec">Chat${unread ? ` <span class="tag t">${unread} new</span>` : ''}${list.length ? ` <span class="tok">· owners, followers and anyone @mentioned get a Slack DM</span>` : ''}</div>
    <div class="chat" id="d-chat">
      ${list.length > shown.length ? `<button class="morelink" id="d-chatall">earlier messages (${list.length - shown.length})</button>` : ''}
      ${shown.map(row).join('') || '<div class="msgempty">No messages yet. Say something — the owners get a DM.</div>'}
      <div class="chatadd"><textarea id="d-chatnew" rows="1" placeholder="Message the team… (@Kevin to mention, Enter to send)" maxlength="4000"></textarea><button class="btn sm" id="d-chatsend">Send</button></div>
    </div>`;
}
function todosHTML(b) {
  const list = (S.todos[b.id] || []).slice().sort((x, y) =>
    (x.done - y.done) || (x.sort_order - y.sort_order) ||
    String(x.created_at).localeCompare(String(y.created_at)));
  const today = new Date().toISOString().slice(0, 10);
  const rows = list.map(t => {
    const over = !t.done && t.due_date && t.due_date < today;
    return `<div class="todorow" data-todo="${esc(t.id)}">
      <input type="checkbox" class="tdchk" ${t.done ? 'checked' : ''} aria-label="Mark done">
      <span class="tdtitle${t.done ? ' done' : ''}">${esc(t.title)}</span>
      <span class="tdmeta">
        <input type="date" class="tddue${over ? ' over' : ''}" value="${esc(t.due_date || '')}"
          title="${over ? 'Overdue' : 'Due date'}" aria-label="Due date">
        <select class="tdown" aria-label="Owner"><option value="">Anyone</option>
          ${S.advocates.map(a => `<option value="${a.id}" ${t.assignee_id === a.id ? 'selected' : ''}>${esc(a.full_name)}</option>`).join('')}</select>
      </span>
      <button class="tddel" title="Remove this task" aria-label="Remove task">\u2715</button>
    </div>`;
  }).join('');
  const open = list.filter(t => !t.done).length;
  // No tasks and not adding one: a single line, not an empty section.
  if (!list.length && !S.drawerOpen.todo)
    return `<button class="todoline" id="d-todoplus">+ Add a task</button>`;
  return `<div class="sec">To do${open ? ` <span class="tag a">${open} open</span>` : ''}</div>
    <div class="todos">${rows}
      <div class="todoadd">
        <input id="d-tdnew" placeholder="Add a task\u2026" maxlength="200">
        <button class="btn sm" id="d-tdadd">Add</button>
      </div></div>`;
}

// The stage calendar: the Desk rail's nine steps with their labels, plus
// one plain sentence - cleared / now / next - so a phone reader does not
// have to decode dots.

// The Capitol's words, explained where they appear (hover, keyboard focus, or a tap on a phone).
const STAGE_GLOSS = {
  introduced: 'Introduced. Waiting for its committee referrals and a first hearing.',
  first_triple: 'Triple filing: a bill sent to three or more committees has to clear its first one by this date, or it is dead.',
  first_lateral: 'Lateral: the bill has to reach its last committee in the chamber it started in by this date.',
  first_decking: 'Decking: the bill has to be filed for its final floor vote in the first chamber by this date.',
  first_crossover: 'Crossover: bills that passed their first chamber move to the other one. Anything left behind is dead.',
  second_triple: 'Triple filing in the second chamber: clear the first of three or more committees by this date.',
  second_lateral: 'Lateral in the second chamber: reach the last committee by this date.',
  second_decking: 'Decking in the second chamber: filed for the final floor vote by this date.',
  second_crossover: 'Cross back: a bill the second chamber amended returns to where it started, to agree or disagree.',
  conference: 'Conference: House and Senate negotiators settle the differences between the two versions.',
  governor: 'Passed both chambers. The Governor signs it, vetoes it, or lets it become law without a signature.',
  enacted: 'It is law.',
};
const glossStage = s => { const d = (DEADLINES[s] || []).map(([l, dt]) => `${l} ${fmtDate(dt + 'T12:00:00-10:00', { weekday: 'short', month: 'short' })}`).join(', '); return `${STAGE_GLOSS[s] || ''}${d ? ` Deadline: ${d}.` : ''}`; };
const glossCommittee = code => String(code || '').split('/').map(c => { const k = S.committees?.[c.trim()]; return k ? `${c.trim()}: ${k.name}${k.chair ? ` · chair ${k.chair}` : ''}` : ''; }).filter(Boolean).join(' — ');
const gl = (text, tip, cls = '') => tip ? `<span class="gl ${cls}" tabindex="0" data-gl="${esc(tip)}">${text}</span>` : (cls ? `<span class="${cls}">${text}</span>` : text);
const PRI_GLOSS = { 1: 'Priority 1: the team’s top tier. These lead every list and alert.', 2: 'Priority 2: active, behind the P1 bills.', 3: 'Priority 3: lowest tier we still take a position on.' };
function stageCalHTML(b) {
  const dead = diedish(b);
  const DK_RAIL_STAGES = railFor(b); const idx = railIdx(b, DK_RAIL_STAGES);
  const lab = s => STAGE_LABEL[s] || s;
  const steps = DK_RAIL_STAGES.map((s, i) => {
    const k = i < idx ? 'done' : i === idx ? (dead ? 'dead' : 'now') : 'todo';
    return `<span class="stp ${k} gl" tabindex="0" data-gl="${esc(glossStage(s))}"><i></i><b>${esc(lab(s))}</b></span>`;
  }).join('');
  const cleared = DK_RAIL_STAGES.slice(0, idx).map(lab);
  // Wide screens label every stage on the track, so the line under it only speaks when the bill stopped;
  // phones show no labels on the track, so there it always names the current stage.
  const line = dead ? `Stopped at ${lab(DK_RAIL_STAGES[idx])}.` : `Now: ${lab(DK_RAIL_STAGES[idx])}`;
  return `<div class="stagecal">${steps}</div><div class="stageline${dead ? ' stopped' : ''}">${esc(line)}</div>`;
}
// The next stage after the current one, for the Next block when no hearing
// is on the books.
function nextStageLabel(b) {
  if (diedish(b)) return null;
  const rail = railFor(b), idx = railIdx(b, rail);
  const s = rail[idx + 1];
  return s ? (STAGE_LABEL[s] || s) : null;
}

// The next thing on this bill's calendar: its soonest scheduled hearing,
// with the committee's full name and chair when the committees table has
// them, the room, the testimony deadline, and the draft if one exists.
function nextHTML(b) {
  const now = Date.now();
  const h = S.hearings.filter(x => x.bill_id === b.id && x.status !== 'cancelled' && new Date(x.scheduled_at) > now)
    .sort((x, y) => new Date(x.scheduled_at) - new Date(y.scheduled_at))[0];
  if (!h) {
    const ns = nextStageLabel(b);
    return `<div class="next"><div class="nextk">Next</div><div class="nextv">
      <b>${ns ? esc(ns) : 'No further steps'}</b>${ns ? ' - no hearing scheduled yet' : ''}
      </div></div>`;
  }
  const c = S.committees[h.committee];
  const dr = draftFor(b.id, h.committee);
  const due = h.testimony_deadline ? fmtDT(h.testimony_deadline) : null;
  return `<div class="next">
    <div class="nextk">Next</div>
    <div class="nextv">
      <b>${esc(c ? c.name : h.committee)}</b>${c ? ` <span class="code">${esc(h.committee)}</span>` : ''} hearing
      <div class="nextline">${fmtDT(h.scheduled_at)}${h.room ? ` · ${esc(h.room)}` : ''}</div>
      ${c && c.chair ? `<div class="nextline">Chair ${esc(c.chair)}${c.vice_chair ? ` · Vice Chair ${esc(c.vice_chair)}` : ''}</div>` : ''}
      ${due ? `<div class="nextline due">Testimony due ${due}</div>` : ''}
      ${dr ? `<div class="nextline"><a class="draftlink" href="${esc(dr.doc_url)}" target="_blank" rel="noopener">${dr.status === 'filed' ? 'Testimony filed' : dr.status === 'approved' ? 'Testimony approved, file it' : dr.status === 'review' || dr.status === 'second_review' ? 'Testimony in review' : 'Open testimony draft'} ↗</a></div>` : ''}
    </div></div>`;
}

// Simple's table titles: "RELATING TO THE UNIVERSITY OF HAWAII." -> "Relating to the University of Hawaiʻi."
// Every word capitalised (so names like Medicaid and Red Hill survive), the small words lower-case.
const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'with']);
const titleCaseSmart = t => t !== t.toUpperCase() ? t : t.toLowerCase().replace(/[a-z][a-z'’]*/g, (w, i) => i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).replace(/\bHawaii\b/g, 'Hawaiʻi');
const titleCaseTitle = t => t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase().replace(/\bhawaii\b/gi, 'Hawaii') : t;
// Write → Review → Approve → File: where a draft is, without a status word.
const DRAFT_STEPS = [['draft', 'Write'], ['review', 'Review'], ['approved', 'Approve'], ['filed', 'File']];
function draftJourney(d) {
  // the highlighted step is the one waiting to happen: an approved draft waits to be filed
  const idx = { draft: 0, review: 1, second_review: 1, approved: 3, filed: 4 }[d.status] ?? 0, done = d.status === 'filed';
  return `<span class="journey" title="${esc(DRAFT_LABEL[d.status] || d.status)}">${DRAFT_STEPS.map(([k, l], i) => `<i class="${done || i < idx ? 'done' : i === idx ? 'cur' : ''}">${l}${i === idx && d.status === 'second_review' ? ' 2/2' : ''}</i>`).join('<b></b>')}</span>`;
}
// "SAN BUENAVENTURA" -> "San Buenaventura", "LEE, M." -> "Lee, M.": capitals are hard to scan in a long list.
const sponsorName = n => String(n || '').toLowerCase().replace(/(^|[\s\-'.(])([a-z])/g, (m, a, c) => a + c.toUpperCase());
function drawerHTML(b) {
  // Four blocks and a tab row. Header: the one-second facts. Next: the
  // hearing, the deadline, and the testimony step with its button. Summary.
  // Tasks. Then Timeline · Details · Team · Public · Notes as tabs.
  if (S.drawerOpen.bill !== b.id)
    S.drawerOpen = { bill: b.id, tab: 'details', more: false, log: false, tlAll: false, todo: false };
  const open = S.drawerOpen;
  const now = Date.now();
  const owner = owners(b)[0];
  const coalitions = (S.billCampaigns[b.id] || []).map(id => S.campaigns.find(c => c.id === id)?.name).filter(Boolean);
  const notesHead = (b.internal_notes || '').trim().split('\n')[0].slice(0, 70);
  // old links and shortcuts land where the content moved (the Public tab folded into Team on 9/18)
  if (open.tab === 'notes') { open.tab = 'chat'; open.note = true; }
  if (open.tab === 'public') { open.tab = 'team'; open.pub = true; }
  const text = b.public_summary || b.description || '';
  const dead = diedish(b), st = effStage(b);
  const chips = [
    b.position ? `<span class="chipx ${POS_CLS[b.position] || 'c-gray'}">${esc(POSITIONS.find(p => p[0] === b.position)?.[1] || b.position)}</span>` : '<span class="chipx c-gray">no position</span>',
    owner ? `<span class="chipx c-gray who">${av(owner, 'avatar sm')}${esc(owner.full_name)}</span>` : '<span class="chipx c-gray">no owner</span>',
    ...coalitions.map(c => `<span class="chipx c-navy">${esc(c)}</span>`),
    ''].filter(Boolean).join('');
  const followBtn = isOwner(b)
      ? `<button class="dtool mute ${isMuted(b) ? 'on' : ''}" data-mute="${b.id}" aria-pressed="${isMuted(b)}" title="${isMuted(b) ? 'Muted: off your dashboard, no alerts. A hearing brings it back. Tap to unmute.' : 'Take it off your dashboard and stop its alerts. You stay the owner; a hearing brings it back.'}">${isMuted(b) ? '✓ Muted' : 'Mute'}</button>`
      : `<button class="dtool ${S.follows?.has(b.id) ? 'on' : ''}" data-follow="${b.id}" aria-pressed="${!!S.follows?.has(b.id)}">${S.follows?.has(b.id) ? '✓ Following' : 'Follow'}</button>`;

  // ---- Next: hearings ahead, each with its testimony row ----
  const ups = S.hearings.filter(x => x.bill_id === b.id && x.status !== 'cancelled' && new Date(x.scheduled_at) > now)
    .sort((x, y) => new Date(x.scheduled_at) - new Date(y.scheduled_at));
  const draftRow = d => {
    const acts = d.status === 'cancelled' ? [] : draftActions(d);
    const ui = S.draftUI || {};
    const form = ui.id === d.id ? (ui.mode === 'changes'
      ? `<div class="draftform"><input class="dfnote" placeholder="What should change?" aria-label="What should change"><button class="draftbtn pri" data-act="request_changes">Send</button><button class="draftbtn" data-act="cancelui">Cancel</button></div>`
      : `<div class="draftform"><input class="dfurl" placeholder="Capitol confirmation link (optional)" aria-label="Confirmation link"><button class="draftbtn pri" data-act="file">Filed</button><button class="draftbtn" data-act="cancelui">Cancel</button></div>`) : '';
    return `<div class="draftrow nx" data-draft="${esc(d.id)}">
      <span class="drlabel">Testimony</span>${d.status === 'cancelled' ? `<span class="tag ${DRAFT_TAG[d.status] || 'a'}">${DRAFT_LABEL[d.status] || esc(d.status)}</span>` : draftJourney(d)}
      <span class="draftwho">${esc(draftWho(d))}${d.version || b.current_version ? ` · written for ${esc(d.version || 'the introduced bill')}` : ''}${d.version !== (b.current_version || null) && b.current_version && d.status !== 'filed' ? ` <span class="hot">— bill is now ${esc(b.current_version)}, check the draft</span>` : ''}</span>
      <span class="draftacts">${acts.map(([a, l, c]) => `<button class="draftbtn${c ? ' ' + c : ''}" data-act="${a}">${l}</button>`).join('')}</span>
      <span class="dlinks"><a class="draftlink" href="${esc(d.doc_url)}" target="_blank" rel="noopener">Google Doc ↗</a>
        ${d.status === 'approved' ? `<a class="draftlink" href="${esc(capitolUrl(b))}" target="_blank" rel="noopener">File at Capitol ↗</a>` : ''}
        ${d.filed_url ? `<a class="draftlink" href="${esc(d.filed_url)}" target="_blank" rel="noopener">Confirmation ↗</a>` : ''}</span>
      ${d.status === 'draft' && d.review_note ? `<span class="draftnote">Changes requested: ${esc(d.review_note)}</span>` : ''}
      ${form}
    </div>`; };
  const seen = new Set();
  let nextHtml = '';
  if (dead) {
    nextHtml = `<div class="next"><div class="nextk">Next</div><div class="nextv"><b>${b.died_deadline ? `Died — missed ${esc(b.died_deadline)}${b.died_at_stage ? ' at ' + (STAGE_LABEL[b.died_at_stage] || b.died_at_stage) : ''}` : st === 'vetoed' ? 'Vetoed' : 'Died'}</b>
      <div class="nextline">${esc(b.last_action || '')} ${b.last_action_date ? `<span class="when">${fmtDate(b.last_action_date, { year: '2-digit' })}</span>` : ''}</div></div></div>`;
  } else if (st === 'enacted' || st === 'governor') {
    nextHtml = `<div class="next"><div class="nextk">Next</div><div class="nextv"><b>${st === 'enacted' ? 'Signed into law' : 'With the Governor'}</b>
      <div class="nextline">${esc(b.last_action || '')} ${b.last_action_date ? `<span class="when">${fmtDate(b.last_action_date, { year: '2-digit' })}</span>` : ''}</div></div></div>`;
  } else if (ups.length) {
    nextHtml = ups.map(h => { const known = codesOf(h.committee).some(k => S.committees?.[k]); const dr = draftFor(b.id, h.committee); if (dr) seen.add(dr.id);
      const dueSoon = h.testimony_deadline && new Date(h.testimony_deadline) - now < 48 * 3600e3 && new Date(h.testimony_deadline) > now;
      const duePast = h.testimony_deadline && inWhen(h.testimony_deadline) === 'passed';
      const att = attendees(h), meIn = att.some(a => a.id === S.me?.id), m = chairMail(h.committee);
      const room = (h.room || '').replace(/\s*via videoconference/i, '').replace(/^Conference Room\s+/i, 'Rm ');
      const row = (l, v, cls = '') => `<div class="nr ${cls}"><span class="nl">${l}</span><span class="nv">${v}</span></div>`;
      const v = streamOf(h);
      const overdue = duePast && dr && !['filed', 'cancelled'].includes(dr.status);
      return `<div class="next v4">
        <div class="nt">${esc(cmteName(h.committee))} ${codesOf(h.committee).length > 1 ? 'joint hearing' : 'hearing'}</div>
        <div class="nm">${fmtDT(h.scheduled_at)}${room ? ` · ${esc(room)}` : ''}${known ? ` · <span class="code">${esc(h.committee)}</span>` : ''}${v ? ` · ${streamLink(h)}` : ''}</div>
        ${h.testimony_deadline ? `<div class="nextline ${overdue ? 'hot' : dueSoon ? 'due' : ''}">${overdue ? `Overdue: testimony was due ${fmtDT(h.testimony_deadline)} and is not filed yet` : `Testimony ${duePast ? `was due ${fmtDT(h.testimony_deadline)}` : `due ${fmtDT(h.testimony_deadline)} · <b${dueSoon ? ' class="hot"' : ''}>${inWhen(h.testimony_deadline)}</b>`}`}</div>` : ''}
        ${dr ? draftRow(dr) : `<div class="nextline muted">No testimony draft yet${b.position && b.position !== 'monitor' ? ' — it is created automatically from the notice' : ' — Monitor bills get no draft'}</div>`}
        ${!ATTEND_ASKS && !att.length ? '' : `<div class="nextline attend"><span class="muted">Attending:</span> ${att.length ? att.map(a => esc(a.full_name)).join(', ') : '<span class="muted">no one yet</span>'}<button class="draftbtn ${meIn ? '' : 'pri'}" data-attend="${h.id}">${meIn ? 'Not attending' : 'I\u2019m attending'}</button></div>`}
      </div>`; }).join('');
  } else {
    const stp = stopOf(b); const dl = stp.deadline && !stp.deadline.missed ? stp.deadline : null;
    const sl = dl && stp.phase === 'committee' && stp.committee ? lastSlotBefore(stp.committee, dl.date, S.slots, stp) : null;
    nextHtml = `<div class="next"><div class="nextk">Next</div><div class="nextv"><b>${esc(stp.says)}</b>
      ${stp.phase === 'committee' && stp.committee ? `<div class="nextline">${CHAMBER_NAME[stp.chamber]} · <b>${esc(stp.committee)}</b>${chairOf(stp.committee)}${stp.stops ? ` · stop ${stp.stop} of ${stp.stops}` : ''}${dl ? ` · hearing needed before <b>${esc(dl.label)}</b> ${fmtDate(dl.date)} (${dl.days}d)` : ''}</div>` : ''}
      ${sl ? `<div class="nextline ${now > sl.noticeBy ? 'hot' : ''}">${now > sl.noticeBy ? 'Notice window for the last regular slot has closed — call the chair' : `Last regular slot ${fmtDT(sl.at)} · notice by ${fmtDT(sl.noticeBy)}`}</div>` : ''}
    </div></div>`;
  }
  const otherDrafts = (S.drafts[b.id] || []).filter(d => !seen.has(d.id) && d.status !== 'cancelled');
  const primary = (() => { const d = ups.map(h => draftFor(b.id, h.committee)).find(Boolean); if (!d) return null; const a = draftActions(d)[0]; return a ? { id: d.id, act: a[0], label: a[1] } : null; })();
  const tab = (k, l) => `<button class="dtab ${open.tab === k ? 'on' : ''}" data-dtab="${k}" role="tab" aria-selected="${open.tab === k}">${l}</button>`;
  const pane = (k, inner) => `<div class="dpane" data-pane="${k}" ${open.tab === k ? '' : 'hidden'}>${inner}</div>`;
  return `<div class="scrim" id="scrim"></div>
  <div class="drawer v2">
    <div class="dhead">
      <div class="dhtools">${followBtn}<button class="close" id="dclose" aria-label="Close">✕</button></div>
      <h2>${esc(b.bill_number.replace(/^(\D+)/,'$1 '))}${b.current_version ? ` <span class="ver" title="The draft the bill is currently on">${esc(b.current_version)}</span>` : ''}${b.priority ? ` ${gl('P' + b.priority, PRI_GLOSS[b.priority], 'pri')}` : ''}</h2>
      <div class="sub">${esc(b.nickname || b.public_summary || titleCaseTitle(b.title || ''))}</div>
      <div class="dchips">${chips}</div>
    </div>
    <div class="dbody">
      ${stageCalHTML(b)}
      ${b.last_action ? `<div class="lastact ${open.more ? '' : 'clamp'}" id="d-lastact" title="Click to expand"><span class="lal">Last action${b.last_action_date ? ` ${fmtDate(b.last_action_date, { year: '2-digit' })}` : ''}:</span> ${esc(b.last_action)}</div>` : ''}
      ${nextHtml}
      ${otherDrafts.length ? `<div class="drafts other">${otherDrafts.map(draftRow).join('')}</div>` : ''}
      ${(past => past.length ? `<div class="pastheard">${past.map(h => { const o = S.outcomes?.[h.id]; return `<div class="nextline"><b>${esc(h.committee)}</b> heard ${fmtDT(h.scheduled_at)} · ${o?.outcome ? `<span class="chipx ${OUTCOME_CLS[o.outcome] || 'c-gray'}">${OUTCOME_LABEL[o.outcome] || o.outcome}</span>` : '<span class="chipx c-gray">no report yet</span>'}${o?.report ? ` <span class="muted">${esc(o.report.slice(0, 90))}</span>` : ''} ${streamLink(h)}</div>`; }).join('')}</div>` : '')(S.hearings.filter(x => x.bill_id === b.id && x.status !== 'cancelled' && new Date(x.scheduled_at) <= now && new Date(x.scheduled_at) > now - 14 * 864e5).sort((x, y) => y.scheduled_at.localeCompare(x.scheduled_at)))}
      <div class="dtabs" role="tablist">${tab('details', 'Details')}${tab('timeline', 'Timeline')}${tab('pathway', 'Pathway')}${tab('team', 'Team')}${tab('chat', `Chat${(n => n ? ` <span class="navn">${n}</span>` : '')(unreadCount(b))}${notesHead ? ' •' : ''}`)}</div>
      ${pane('chat', `<details class="pinnote" id="d-notefold" ${open.note || notesHead ? 'open' : ''}><summary>Team note <span class="tok">${notesHead ? 'never public' : 'none yet · never public · context that should outlive the chat'}</span></summary>
          <div class="notes"><textarea id="d-notes" placeholder="Never public. Context for the team.">${esc(b.internal_notes||'')}</textarea>
          <button class="btn sm ghost" id="d-savenotes" style="margin-top:8px">Save note</button></div></details>
        ${todosHTML(b)}${chatHTML(b)}`)}
      ${pane('pathway', pathwayHTML(b))}
      ${pane('details', `<div class="kv dkv">
          <span class="k">Committee</span><span>${(st => st.committee ? `<b>${esc(cmteName(st.committee))}</b> <span class="code">${esc(st.committee)}</span>${chairOf(st.committee)}<span class="muted"> · ${CHAMBER_NAME[st.chamber]}${st.stops ? `, stop ${st.stop} of ${st.stops}` : ''}</span>` : st.phase === 'committee' ? `awaiting referral in the ${CHAMBER_NAME[st.chamber]}` : esc(st.says))(stopOf(b))}</span>
          <span class="k">Referrals</span><span>${referralPath(b)}</span>
          ${(b.sponsors || []).length ? `<span class="k">Sponsors</span><span>${(b.sponsors || []).slice(0, open.sponsAll ? 999 : 5).map((x, i) => i === 0 ? `<b>${esc(sponsorName(x.n))}</b>` : esc(sponsorName(x.n))).join(', ')}${b.sponsors.length > 5 && !open.sponsAll ? ` <button class="linkbtn" data-sponsall>and ${b.sponsors.length - 5} more</button>` : ''} <span class="muted">· the first is the lead introducer</span></span>` : ''}
          ${(b.companions || []).length ? `<span class="k">Companion</span><span class="complist" id="compmount">${(b.companions || []).map(esc).join(', ')}</span>` : ''}
          ${b.public_summary && b.title ? `<span class="k">Official title</span><span>${esc(titleCaseTitle(b.title))}</span>` : ''}
          ${b.description ? `<span class="k">Official description</span><span class="dlong">${esc(b.description)}</span>` : ''}
          ${(h => { const v = h && streamOf(h); return v ? `<span class="k">Hearing video</span><span>${streamLink(h)}<span class="muted"> · ${v.auto ? 'found automatically' : v.exact ? 'link set by staff' : v.search ? 'searches the ' + esc(v.channel) + ' channel for this hearing' : esc(v.channel) + ' channel; the stream appears shortly before the start'}</span> <button class="draftbtn" data-setstream="${h.id}">${v.exact ? 'Change' : 'Paste a link'}</button></span>` : ''; })(ups[0])}
          ${ups.map(h => { const a = attendees(h), meIn = a.some(x => x.id === S.me?.id); return `<span class="k">Attending ${esc(h.committee)}</span><span>${a.length ? esc(a.map(x => x.full_name).join(', ')) + ' ' : '<span class="muted">No one yet </span>'}<button class="draftbtn" data-attend="${h.id}">${meIn ? 'Not attending' : 'I\u2019m attending'}</button></span>`; }).join('')}
          <span class="k">Links</span><span class="dlinks2"><a href="${esc(capitolUrl(b))}" target="_blank" rel="noopener">Capitol page ↗</a><button class="draftbtn" data-copylink="${esc(b.bill_number)}">Copy a link to this bill</button></span>
        </div>`)}
      ${pane('timeline', `${open.log ? `<div class="logform">
          <div class="typechips">${LOG_TYPES.map(([v,l]) => `<button data-lt="${v}" class="${S.logType===v?'on':''}">${l}</button>`).join('')}</div>
          <input id="d-ltitle" aria-label="What happened" placeholder="${S.logType==='testimony'?'e.g. Testimony submitted — Support (written + oral)':'What happened?'}">
          <textarea id="d-ldetails" aria-label="Details" placeholder="Details (optional)"></textarea>
          <button class="btn sm" id="d-log">Add to timeline</button> <button class="draftbtn" id="d-logclose">Cancel</button>
        </div>` : `<button class="morelink" id="d-logopen">+ Log an action or add a note</button>`}
        <div id="tlmount" class="tlmount">Loading…</div>`)}
      ${pane('team', `<div class="teamgrid">
          <div><label>Position</label><select id="d-pos">${POSITIONS.map(([v,l])=>`<option value="${v}" ${(b.position||'')===v?'selected':''}>${l}</option>`).join('')}</select></div>
          <div><label>Priority</label><div title="Strongly support is P1, every other position P2">${b.priority ? `P${b.priority}` : '—'} <span class="muted">· follows the position</span></div></div>
          <div><label>Owner</label><select id="d-own"><option value="">—</option>${S.advocates.map(a=>`<option value="${a.id}" ${(S.assignments[b.id]||[])[0]===a.id?'selected':''}>${esc(a.full_name)}</option>`).join('')}</select></div>
          ${''}
        </div>
        ${`<details class="moredet" id="d-teammore" ${b.stage_override || open.teamMore ? 'open' : ''}><summary>More <span class="tok">stage override${b.stage_override ? ' · set' : ''}</span></summary><div class="teamgrid"><div><label>Stage override</label><select id="d-so"><option value="">Auto</option>${STAGES.map(([v,l])=>`<option value="${v}" ${b.stage_override===v?'selected':''}>${l}</option>`).join('')}</select></div></div></details>`}
        <p class="tok teamsave">Changes here save as you make them.${open.teamSaved && Date.now() - open.teamSaved < 6000 ? ' <span class="savedflash">✓ Saved</span>' : ''}</p>
        <div class="coalline"><span class="lbl">Coalitions</span> ${(S.billCampaigns[b.id] || []).map(id => S.campaigns.find(c => c.id === id)?.name).filter(Boolean).map(esc).join(', ') || '<span class="muted">none</span>'} <button class="linkbtn" data-coaledit>${open.coalEdit ? 'Done' : 'Edit'}</button></div>
        ${open.coalEdit ? `<div class="typechips">${S.campaigns.length
          ? S.campaigns.map(c => { const on = (S.billCampaigns[b.id] || []).includes(c.id);
              return `<button data-campt="${c.id}" class="${on ? 'on' : ''}" aria-pressed="${on}" title="${on ? 'Remove from' : 'Add to'} ${esc(c.name)}">${on ? '✓ ' : '+ '}${esc(c.name)}</button>`; }).join('')
          : '<span style="font-size:12px;color:var(--muted)">No coalitions set up yet — an admin can add them.</span>'}</div>` : ''}
        <details class="pubfold" id="d-pubfold" ${open.pub ? 'open' : ''}><summary>Public page <span class="tok${pubStateCls(b).includes('warn') ? ' warn' : ''}">${esc(pubStateText(b))}</span></summary>
        <div class="pubgrid">
          <label>Lists</label>
          <div class="typechips listchips">${(S.lists || []).length ? S.lists.map(l => { const on = S.listBills.some(x => x.list_id === l.id && x.bill_id === b.id); return `<button data-listt="${l.id}" class="${on ? 'on' : ''}" aria-pressed="${on}" ${!on && !(b.is_public && b.tracked !== false) ? 'disabled title="Make the bill public first"' : ''}>${on ? '✓ ' : '+ '}${esc(l.title)}${l.is_published ? '' : ' <small>draft</small>'}</button>`; }).join('') : '<span style="font-size:12px;color:var(--muted)">No lists yet — Outreach → Lists.</span>'}</div>
          <label>Email followers</label>
          <div class="typechips"><button data-alertnew="b:${b.id}" ${b.is_public && b.position !== 'monitor' ? '' : 'disabled title="Make the bill public first"'}>✉ Write an action alert</button><span class="tok" style="margin-left:8px">to the people following this bill who asked for action alerts · needs a second person’s approval</span></div>
          <label for="d-nick">Nickname <span class="tok" id="d-nick-n" style="margin-left:6px;font-weight:400">${(b.nickname || '').length} of 40</span></label>
          <input type="text" id="d-nick" maxlength="40" autocomplete="off" placeholder="A short everyday name people can say, like: Disposable e-cigarette ban" value="${esc(b.nickname || '')}">
          <label for="d-psum">Plain-language summary</label>
          <textarea id="d-psum" maxlength="280" placeholder="One sentence a neighbour would understand. No jargon, no bill numbers.">${esc(b.public_summary || '')}</textarea>
          <label for="d-pact">Take Action ask</label>
          <textarea id="d-pact" maxlength="280" placeholder="What should someone do today? Left blank, the hearing itself is the ask.">${esc(b.public_action || '')}</textarea>
          <div class="pubrow">
            <span><label for="d-puntil">Ask expires</label><input type="date" id="d-puntil" value="${esc(b.public_action_until || '')}"></span>
            <label class="pubchk"><input type="checkbox" id="d-ispub" ${b.is_public ? 'checked' : ''}> Show on public page</label>
          </div>
          <button class="btn sm" id="d-savepub">Save public copy</button>
        </div>
        </details>`)}

    </div>
  </div>`;
}

// ---------------- login ----------------
function renderLogin() {
  $('#app').innerHTML = `<div class="loginwrap"><div class="loginbox">
    <div class="logo"><span class="mark" style="width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,#12A0AC,#0E7C86);display:inline-flex;align-items:center;justify-content:center">☀</span>
      HIPHI Bill Tracker</div>
    <p>Hawaiʻi Public Health Institute · staff sign in (old app, look-only)</p>
    <label>Email</label><input id="l-email" type="email" autocomplete="username">
    <label>Password</label><input id="l-pass" type="password" autocomplete="current-password">
    <button class="btn" id="l-go">Sign in</button>
    <div class="loginerr" id="l-err"></div>
    <p class="loginnote">Forgot your password? <a href="${esc(STAFF_URL)}">Sign in at the staff app</a>, which can ask an admin for a new link.</p>
    <div class="loginnote" id="l-note"></div>
  </div></div>`;
  const go = async () => {
    $('#l-err').textContent = '';
    try { await DB.login($('#l-email').value.trim(), $('#l-pass').value); }
    catch (e) { $('#l-err').textContent = e.message || 'Sign-in failed'; }
  };
  $('#l-go').onclick = go;
  $('#l-pass').addEventListener('keydown', e => e.key === 'Enter' && go());
  if (LINK_ERR) $('#l-err').textContent = LINK_ERR + ' - each link works only once. Request a new one.';
  // Forgot your password? lives in the staff app (M1-6): the old app is look-only and its reset email could not be sent.
}

// Arrived from a reset link: the link already established a session, so the only
// thing left is choosing a new password.
function renderRecovery() {
  $('#app').innerHTML = `<div class="loginwrap"><div class="loginbox">
    <div class="logo"><span class="mark" style="width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,#12A0AC,#0E7C86);display:inline-flex;align-items:center;justify-content:center">\u2600</span>
      HIPHI Bill Tracker</div>
    <p>Choose a new password</p>
    <label>New password</label><input id="r-pass" type="password" autocomplete="new-password">
    <label>Confirm password</label><input id="r-pass2" type="password" autocomplete="new-password">
    <button class="btn" id="r-go">Save password</button>
    <div class="loginerr" id="r-err"></div>
  </div></div>`;
  const go = async () => {
    const a = $('#r-pass').value, b = $('#r-pass2').value;
    $('#r-err').textContent = '';
    if (a.length < 8) { $('#r-err').textContent = 'Use at least 8 characters.'; return; }
    if (a !== b) { $('#r-err').textContent = 'Those two passwords do not match.'; return; }
    const btn = $('#r-go');
    btn.disabled = true; btn.textContent = 'Saving...';
    try {
      await DB.setPassword(a);
      RECOVERY = false;
      history.replaceState(null, '', APP_URL);   // drop the recovery hash
      toast('Password updated');
      boot();
    } catch (err) {
      btn.disabled = false; btn.textContent = 'Save password';
      $('#r-err').textContent = err.message || 'Could not save the password.';
    }
  };
  $('#r-go').onclick = go;
  $('#r-pass2').addEventListener('keydown', e => e.key === 'Enter' && go());
}

// ---------------- render + events ----------------
function render() {
  firstRunMark();
  FACTS = new Map();
  document.body.classList.add('staffapp');
  if (isMobile() && S.view === 'table') S.view = 'portfolio';
  document.body.classList.add('simple'); document.body.dataset.page = S.view;   // not data-view: that attribute means "a menu button" to the click wiring
  const list = visibleBills();
  const body = S.view === 'portfolio' ? renderPortfolio(list)
    : S.view === 'settings' || S.view === 'setup' ? renderSettings()
    : S.view === 'triage' ? renderTriage()
    : S.view === 'inbox' ? renderInbox()
    : S.view === 'memo' ? renderMemo()
    : S.view === 'lists' ? renderLists()
    : S.view === 'legislators' ? renderLegislators()
    : S.view === 'emails' ? renderEmails()
    : S.view === 'people' ? renderPeople()
    : S.view === 'help' ? renderHelp()
    : S.view === 'add' ? renderAdd()
    : S.view === 'dead' ? renderDead(list) : renderTable(list);
  const b = S.bills.find(x => x.id === S.drawerBill);
  const HELP_FOR = { portfolio: 'help-dash', inbox: 'help-pages', add: 'help-pages', dead: 'help-pages', triage: 'help-pages', table: 'help-pages', legislators: 'help-pages', people: 'help-pages', lists: 'help-public', emails: 'help-public', memo: 'help-pages', settings: 'help-auto', setup: 'help-where' };
  const bodyHelp = pageTabs() + (HELP_FOR[S.view] ? body.replace('</h1>', ` <button class="helpq" data-helpgo="${HELP_FOR[S.view]}" title="What is this page? Opens Help at the right section" aria-label="Help for this page">?</button></h1>`) : body);
  const lg = S.legOpen && legById(S.legOpen), pp = S.personOpen && personById(S.personOpen);
  $('#app').innerHTML = chrome(bodyHelp) + (b ? drawerHTML(b) : '') + (lg ? legDrawerHTML(lg) : '') + (pp ? personDrawerHTML(pp) : '');
  arrangeHeader(); a11yPass();
  wire(); lookOnlyPass();
  foldSections(); plainIcons();
  if (b) DB.timeline(b.id).then(tl => { const el = $('#tlmount'); if (!el) return; el.innerHTML = timelineHTML(tl);
      const m = $('#d-tlmore'); if (m) m.onclick = () => { S.drawerOpen.tlAll = true; el.innerHTML = timelineHTML(tl); }; })
    .catch(()=>{});
}
function wire() {
  if (S.view === 'triage' || S.view === 'add') wireTriage();
  if (S.view === 'inbox') wireInbox();
  if (S.view === 'memo') wireMemo();
  if (S.view === 'lists') wireLists();
  if (S.view === 'legislators') wireLegislators();
  if (S.view === 'people') wirePeople();
  wireEmails();
  wireLegDrawer();
  wirePersonDrawer();
  document.querySelectorAll('.srow [data-attend], .todaystrip [data-attend]').forEach(el => el.onclick = async e => { e.stopPropagation();
    const on = !(S.attend?.[el.dataset.attend] || []).includes(S.me?.id);
    try { await DB.attend(el.dataset.attend, on); toastUndo(on ? 'Marked as attending' : 'No longer attending', async () => { await DB.attend(el.dataset.attend, !on); rerenderKeep(); }); rerenderKeep(); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-view]').forEach(el => el.onclick = () => {
    S.view = el.dataset.view; localStorage.setItem('view', S.view); S.drawerBill = null;
    S.q = '';   // a search belongs to the page it was typed on; carrying it along silently emptied other pages
    if (el.closest('.rail')) S.railQuiet = true;   // stay collapsed until the mouse leaves, so the page is not covered
    if (S.view === 'inbox') { const v = S.inboxView ??= { tab: 'needs', kind: '', unreadOnly: false, sort: 'new', q: '', group: true }; v.tab = el.dataset.inboxgo || 'needs'; v.kind = ''; }
    render();
    if (S.view === 'add') $('#addq')?.focus();
  });
  $('#logout') && ($('#logout').onclick = () => DB.logout());
  $('#logout2') && ($('#logout2').onclick = () => DB.logout());
  $('#logout3') && ($('#logout3').onclick = () => DB.logout());
  document.querySelectorAll('[data-listt]').forEach(el => el.onclick = async e => { e.stopPropagation(); const b = S.bills.find(x => x.id === S.drawerBill); if (!b) return; const lid = el.dataset.listt;
    const on = S.listBills.some(x => x.list_id === lid && x.bill_id === b.id);
    try { if (on) await DB.removeListBill(lid, b.id); else await DB.addListBills(lid, [b.id]); toast(on ? 'Removed from the list' : 'Added to the list'); rerenderKeep(); } catch (err) { toast(err.message, true); } });
  document.querySelectorAll('[data-setstream]').forEach(el => el.onclick = async e => { e.stopPropagation(); const h = S.hearings.find(x => x.id === el.dataset.setstream); if (!h) return;
    const url = prompt('Paste the YouTube address for this hearing (leave blank to go back to the channel link):', h.stream_url || ''); if (url === null) return;
    try { await DB.setHearingStream(h.id, url.trim()); toast(url.trim() ? 'Video link saved' : 'Back to the channel link'); render(); } catch (err) { toast(err.message, true); } });
  $('.rail') && ($('.rail').onmouseleave = () => { if (S.railQuiet) { S.railQuiet = false; $('.rail')?.classList.remove('quiet'); } });
  $('#railpin') && ($('#railpin').onclick = () => { const pinned = (localStorage.getItem('railPinned') ?? '1') === '1'; localStorage.setItem('railPinned', pinned ? '0' : '1'); S.railQuiet = !pinned ? false : true; render(); });
  document.querySelectorAll('[data-week]').forEach(el => el.onclick = e => {
    e.stopPropagation(); e.preventDefault(); const v = Number(el.dataset.week); S.weekOffset = v === 0 ? 0 : (S.weekOffset || 0) + v;
    rerenderKeep(isMobile() ? '#fold-week' : null, isMobile() ? 'fold-week' : 'pf-week');
  });
  document.querySelectorAll('details.fold, details.actopen').forEach(d => d.ontoggle = () => { S.folds ??= loadFolds(); S.folds[d.id.replace('fold-', '')] = d.open; try { localStorage.setItem('hiphi_folds', JSON.stringify(S.folds)); } catch {} });
  document.querySelectorAll('[data-boardmore]').forEach(el => el.onclick = e => {
    e.stopPropagation(); S.boardMore = S.boardMore || {}; const k = el.dataset.boardmore;
    S.boardMore[k] = !S.boardMore[k]; rerenderKeep(isMobile() ? '#fold-board' : null, 'pf-board-' + k);
  });
  document.querySelectorAll('[data-browse]').forEach(el => el.onclick = () => { S.q = ''; clearFilters(); S.camps = new Set([el.dataset.browse]); saveFilters(); S.owner = 'all'; render(); });
  $('#fr-dismiss') && ($('#fr-dismiss').onclick = e => { e.preventDefault(); e.stopPropagation(); frSet({ dismissed: 1 }); render(); });
  $('#firstrun') && ($('#firstrun').ontoggle = () => { S.frOpen = $('#firstrun').open; });
  document.querySelectorAll('[data-helpgo]').forEach(el => el.onclick = e => { e.stopPropagation(); S.view = 'help'; S.q = ''; S.drawerBill = null; S.helpQ = ''; (S.secOpen ??= new Set()).add(el.dataset.helpgo); render(); setTimeout(() => document.getElementById(el.dataset.helpgo)?.scrollIntoView({ block: 'start' }), 0); });
  const helpFilter = () => { const q = (S.helpQ || '').trim().toLowerCase(); let any = false;
    document.querySelectorAll('.settings.help section').forEach(sec => { const titleHit = !q || sec.querySelector('h2')?.textContent.toLowerCase().includes(q); let hit = false;
      sec.querySelectorAll('.krow, p, li').forEach(el => { const on = !q || titleHit || el.textContent.toLowerCase().includes(q); el.hidden = !on; if (on) hit = true; });
      sec.hidden = !(hit || titleHit); if (!sec.hidden) any = true;
      if (sec.classList.contains('sfold')) { sec.classList.toggle('open', q ? !sec.hidden : (S.secOpen || new Set()).has(secKey(sec))); syncSecAria(sec); } });
    const none = $('#help-none'); if (none) none.hidden = any; };
  if ($('#help-q')) { $('#help-q').oninput = () => { S.helpQ = $('#help-q').value; helpFilter(); }; if (S.helpQ) helpFilter(); }
  document.querySelectorAll('[data-jump]').forEach(el => el.onclick = () => { const t = document.getElementById(el.dataset.jump); if (!t) return;
    openSection(t);
    for (let d = t.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    if (t.tagName === 'DETAILS') t.open = true;
    t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  // Portfolio search reaches every bill: the untracked half comes from the
  // database, debounced, and the page re-renders when it lands.
  if (S.view === 'portfolio') {
    const q = S.q.trim();
    if (q.length >= 3 && S.searchAll?.q !== q) {
      S.searchAll = { q, rows: null };
      clearTimeout(S.searchTimer);
      S.searchTimer = setTimeout(async () => {
        try {
          const rows = await DB.searchUntracked(q);
          if (S.q.trim() === q) { S.searchAll = { q, rows }; rerenderBody(); }
        } catch (e) { toast(e.message, true); }
      }, 350);
    }
    document.querySelectorAll('[data-track]').forEach(btn => btn.onclick = async e => {
      e.stopPropagation();
      const r = (S.searchAll?.rows || []).find(x => x.id === btn.dataset.track); if (!r) return;
      btn.disabled = true;
      try { await DB.track(r); toast(r.bill_number + ' is now tracked — set position and owner'); S.searchAll.rows = S.searchAll.rows.filter(x => x.id !== r.id); openDrawer(r.id); }
      catch (err) { btn.disabled = false; toast(err.message, true); }
    });
  }
  $('#ftoggle') && ($('#ftoggle').onclick = () => { S.filtersOpen = !S.filtersOpen; render(); if (S.filtersOpen) $('#q')?.focus(); });
  document.querySelectorAll('[data-openbill]').forEach(el => el.onclick = e => {
    e.stopPropagation(); openDrawer(el.dataset.openbill);
  });
  document.querySelectorAll('.qclear').forEach(el => el.onclick = () => { S.q = ''; render(); document.querySelector('.qbox.' + (S.qFocus || 'topq'))?.focus(); });
  document.querySelectorAll('[data-scopeall]').forEach(el => el.onclick = () => { S.owner = 'all'; render(); });
  document.querySelectorAll('.qbox').forEach(el => el.oninput = e => { S.q = e.target.value; S.qFocus = el.classList.contains('topq') ? 'topq' : 'rowq'; rerenderBody(); });
  document.querySelectorAll('[data-owner]').forEach(el =>
    el.onclick = () => { S.owner = el.dataset.owner; render(); });
  $('#tedit') && ($('#tedit').onclick = () => { S.tableEdit = !S.tableEdit; rerenderKeep(); });
  $('#monchip') && ($('#monchip').onclick = () => { S.showMonitor = !S.showMonitor; try { localStorage.setItem('hiphi_showmon', S.showMonitor ? '1' : ''); } catch {} render(); });
  $('#scopesel') && ($('#scopesel').onchange = () => { S.owner = $('#scopesel').value; render(); });
  // Filters: every chip, option and pill is a toggle; the panel stays open and keeps its scroll.
  const filterRender = () => { const y = $('.fpbody')?.scrollTop || 0; render(); const el = $('.fpbody'); if (el) el.scrollTop = y; };
  document.querySelectorAll('[data-ft]').forEach(el => el.onclick = () => { S.grpMenuOpen = !!el.dataset.keepmenu; toggleFilter(el.dataset.ft); filterRender(); });
  $('.grpmenu') && $('.grpmenu').addEventListener('toggle', e => { S.grpMenuOpen = e.target.open; });
  document.querySelectorAll('[data-fclear]').forEach(el => el.onclick = () => { S[el.dataset.fclear] = new Set(); saveFilters(); filterRender(); });
  $('#fopen') && ($('#fopen').onclick = () => { S.filterOpen = !S.filterOpen; render(); });
  ['#fclose', '#fclose2', '#fdone'].forEach(id => $(id) && ($(id).onclick = () => { S.filterOpen = false; render(); }));
  $('#stagef') && ($('#stagef').onchange = e => { S.stageF = e.target.value; filterRender(); });
  $('#clearf') && ($('#clearf').onclick = () => { clearFilters(); filterRender(); });
  $('#clearf2') && ($('#clearf2').onclick = () => { clearFilters(); render(); });
  document.querySelectorAll('.pillmenu').forEach(d => d.addEventListener('toggle', () => { if (d.open) document.querySelectorAll('.pillmenu').forEach(o => { if (o !== d) o.open = false; }); }));
  document.addEventListener('click', e => { if (!e.target.closest('.pillmenu')) document.querySelectorAll('.pillmenu[open]').forEach(d => d.open = false); }, { once: true });
  $('#csv') && ($('#csv').onclick = exportCSV);
  $('#dk-out') && ($('#dk-out').onclick = () => { S.deskOut = !S.deskOut; render(); });
  document.querySelectorAll('[data-camp]').forEach(el =>
    el.onclick = () => { S.camp = el.dataset.camp; render(); });
  document.querySelectorAll('th[data-sort]').forEach(th => th.onclick = () => {
    const k = th.dataset.sort; if (!k) return;
    S.sort = S.sort[0] === k ? [k, -S.sort[1]] : [k, 1]; render();
  });
  document.querySelectorAll('tr[data-bill],.card[data-bill],.pv-card[data-bill],.prow[data-bill],.dk-tile[data-bill],.chip3[data-bill],.tlrow[data-bill]').forEach(el =>
    el.onclick = e => { if (e.target.closest('select,input,a,button')) return; openDrawer(el.dataset.bill); });
  $('#selall') && ($('#selall').onchange = e => {
    const vis = visibleBills().map(b => b.id);
    vis.forEach(id => e.target.checked ? S.selected.add(id) : S.selected.delete(id));
    render();
  });
  document.querySelectorAll('[data-selb]').forEach(el => {
    el.onclick = e => e.stopPropagation();
    el.onchange = () => { el.checked ? S.selected.add(el.dataset.selb) : S.selected.delete(el.dataset.selb); render(); };
  });
  const bulkGo = async (fn, msg) => { try { await fn(); toast(msg); render(); } catch (e) { toast(e.message, true); } };
  $('#bk-pos') && ($('#bk-pos').onchange = e => { const v = e.target.value; if (v)
    bulkGo(() => DB.bulkUpdate([...S.selected], { position: v }), `Position set on ${S.selected.size} bills`); });
  $('#bk-own') && ($('#bk-own').onchange = e => { const v = e.target.value; if (v)
    bulkGo(async () => { for (const id of S.selected) await DB.setOwner(id, v === '__none' ? null : v); },
      v === '__none' ? `Unassigned ${S.selected.size} bills` : `Owner set on ${S.selected.size} bills`); });
  $('#bk-list') && ($('#bk-list').onchange = e => { const v = e.target.value; if (v)
    bulkGo(async () => { const n = await DB.addListBills(v, [...S.selected]); const skipped = S.selected.size - n; if (skipped) toast(`${skipped} skipped: only public bills can go on a list`); }, `Added to ${esc(S.lists.find(l => l.id === v)?.title || 'the list')}`); });
  $('#bk-camp') && ($('#bk-camp').onchange = e => { const v = e.target.value; if (v)
    bulkGo(() => DB.addToCampaign([...S.selected], v), `Added ${S.selected.size} bills to coalition`); });
  $('#bk-clear') && ($('#bk-clear').onclick = () => { S.selected.clear(); render(); });
  $('#bk-trim') && ($('#bk-trim').onclick = () => {
    const vis = new Set(visibleBills().map(b => b.id));
    [...S.selected].forEach(id => vis.has(id) || S.selected.delete(id));
    render();
  });
  const upd = (sel, fn) => document.querySelectorAll(sel).forEach(el => {
    el.onclick = e => e.stopPropagation();
    el.onchange = e => fn(el, e).then(() => toast('Saved')).catch(err => toast(err.message, true));
  });
  upd('[data-pos]', el => DB.updateBill(el.dataset.pos, { position: el.value || null }));
  upd('[data-own]', el => DB.setOwner(el.dataset.own, el.value || null));
  document.querySelectorAll('[data-logt]').forEach(el => el.onclick = e => {
    e.stopPropagation(); S.logType = 'testimony'; openDrawer(el.dataset.logt);
  });
  wireDrawer(); wireAdd(); wireSettings();
}
function rerenderBody() {   // keep focus in the search box being typed in
  const y = window.scrollY; render(); window.scrollTo(0, y);
  const q = document.querySelector('.qbox.' + (S.qFocus || 'topq')) || document.querySelector('.qbox');
  if (q && q.checkVisibility()) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}
// Re-render without the page jumping: keep the scroll position, and reopen a
// menu the user was inside (the filter menu stays open between checkbox taps).
function rerenderKeep(openSel, anchorId) {
  // Anchor: keep the named element at the same place on screen, even though
  // the content above or inside it changes height (week paging, show more).
  const a = anchorId && document.getElementById(anchorId);
  const before = a ? a.getBoundingClientRect().top : null;
  const y = window.scrollY;
  render();
  if (openSel) { const d = document.querySelector(openSel); if (d) d.open = true; }
  const b = anchorId && document.getElementById(anchorId);
  if (a && b) {
    window.scrollBy(0, b.getBoundingClientRect().top - before);
    // Near the bottom of a page that just got shorter, the browser cannot
    // scroll far enough; add room below so the anchor stays put.
    const off = b.getBoundingClientRect().top - before;
    if (Math.abs(off) > 2) { $('#app').style.paddingBottom = (parseFloat($('#app').style.paddingBottom) || 0) + off + 'px'; window.scrollBy(0, off); }
  } else window.scrollTo(0, y);
}
function wireDrawer() {
  // ---- chat ----
  const chatBill = S.drawerBill;
  $('#d-chatopen') && ($('#d-chatopen').onclick = () => keep(() => { S.drawerOpen.chat = true; }) || setTimeout(() => $('#d-chatnew')?.focus(), 50));
  $('#d-chatall') && ($('#d-chatall').onclick = () => keep(() => { S.drawerOpen.chatAll = true; }));
  if ($('#d-chat') && chatBill && unreadCount({ id: chatBill })) DB.markChatSeen(chatBill).catch(() => {});
  const sendChat = async () => { const ta = $('#d-chatnew'); const body = (ta?.value || '').trim(); if (!body || !chatBill) return;
    ta.disabled = true; try { await DB.sendMessage(chatBill, body); keep(() => { S.drawerOpen.chat = true; }); setTimeout(() => { const el = $('#d-chat'); if (el) el.scrollTop = el.scrollHeight; $('#d-chatnew')?.focus(); }, 30); }
    catch (e) { toast(e.message, true); ta.disabled = false; } };
  $('#d-chatsend') && ($('#d-chatsend').onclick = sendChat);
  $('#d-chatnew') && ($('#d-chatnew').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); } });
  document.querySelectorAll('[data-msgdel]').forEach(el => el.onclick = async () => { const m = (S.messages[chatBill] || []).find(x => String(x.id) === el.dataset.msgdel); if (!m) return; try { await DB.deleteMessage(m); keep(() => {}); } catch (e) { toast(e.message, true); } });
  document.querySelectorAll('[data-jumpbill]').forEach(el => el.onclick = () => { const b = S.bills.find(x => x.bill_number === el.dataset.jumpbill); if (b) openDrawer(b.id); });
  // Mute works from the bill header and from the Muted menu in the filter bar, so it is wired with no bill open too.
  document.querySelectorAll('[data-mute]').forEach(el => el.onclick = async () => { const b = billById(el.dataset.mute); if (!b) return;
    const on = !isMuted(b), h = on && hearingAhead(b);
    if (h) { toast(`${billNum(b)} has a ${h.committee} hearing ${fmtDT(h.scheduled_at)}. You can mute it once that hearing is over.`, true); return; }
    try { await DB.mute(b.id, on); on ? toastUndo(`Muted ${billNum(b)}: off your dashboard and no alerts until it gets a hearing`, async () => { await DB.mute(b.id, false); rerenderKeep(); }) : toast(`${billNum(b)} is back on your dashboard`); rerenderKeep(); }
    catch (e) { toast(e.message, true); } });
  const b = S.bills.find(x => x.id === S.drawerBill); if (!b) return;
  $('#scrim').onclick = $('#dclose').onclick = () => { S.drawerBill = null; render(); };
  // render() rebuilds the drawer after every save; remember which editors
  // were open so a save does not fold the section the user is working in.
  const ps = $('#d-pubsec') || $('#d-pubfold'), ns = $('#d-notesec'), ds = $('#d-detsec');
  if (ps) ps.ontoggle = () => { S.drawerOpen.pub = ps.open; };
  if (ns) ns.ontoggle = () => { S.drawerOpen.notes = ns.open; };
  if (ds) ds.ontoggle = () => { S.drawerOpen.details = ds.open; };
  const ts = $('#d-teamsec'); if (ts) ts.ontoggle = () => { S.drawerOpen.team = ts.open; };
  const tp = $('#d-todoplus'); if (tp) tp.onclick = () => { S.drawerOpen.todo = true; render(); $('#d-tdnew')?.focus(); };
  const keep = fn => { const y = $('.dbody')?.scrollTop || 0; fn(); render(); const db = $('.dbody'); if (db) db.scrollTop = y; };
  $('[data-sponsall]') && ($('[data-sponsall]').onclick = () => keep(() => { S.drawerOpen.sponsAll = true; }));
  $('[data-coaledit]') && ($('[data-coaledit]').onclick = () => keep(() => { S.drawerOpen.coalEdit = !S.drawerOpen.coalEdit; }));
  document.querySelectorAll('[data-dtab]').forEach(el => el.onclick = () => keep(() => { S.drawerOpen.tab = el.dataset.dtab; }));
  $('#d-lastact') && ($('#d-lastact').onclick = () => keep(() => { S.drawerOpen.more = !S.drawerOpen.more; }));
  $('#d-teammore') && ($('#d-teammore').ontoggle = () => { S.drawerOpen.teamMore = $('#d-teammore').open; });
  $('#d-notefold') && ($('#d-notefold').ontoggle = () => { S.drawerOpen.note = $('#d-notefold').open; });
  $('#d-logopen') && ($('#d-logopen').onclick = () => { keep(() => { S.drawerOpen.log = true; }); $('#d-ltitle')?.focus(); });
  $('#d-logclose') && ($('#d-logclose').onclick = () => keep(() => { S.drawerOpen.log = false; }));
  document.querySelectorAll('[data-follow]').forEach(el => el.onclick = async () => {
    const on = !S.follows?.has(el.dataset.follow);
    try { await DB.follow(el.dataset.follow, on); toast(on ? 'Following — it shows in My bills now' : 'Unfollowed'); keep(() => {}); } catch (e) { toast(e.message, true); }
  });
  document.querySelectorAll('[data-opentab]').forEach(el => el.onclick = async e => { e.stopPropagation(); const id = el.dataset.opentab, tab = el.dataset.tab; await openDrawer(id); if (tab === 'chat') { S.drawerOpen.chat = true; } else S.drawerOpen.tab = tab; render(); });
  document.querySelectorAll('[data-bill-open]').forEach(el => el.onclick = e => { e.stopPropagation(); openDrawer(el.dataset.billOpen); });
  document.querySelectorAll('[data-copylink]').forEach(el => el.onclick = async () => {
    const url = `${STAFF_URL}#/bill/${el.dataset.copylink}`;   // the staff app's address, never this old one (F7-3)
    try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { prompt('Copy this link', url); }
  });
  document.querySelectorAll('.drawer [data-attend]').forEach(el => el.onclick = async () => {
    const on = !(S.attend?.[el.dataset.attend] || []).includes(S.me?.id);
    try { await DB.attend(el.dataset.attend, on); toastUndo(on ? 'Marked as attending' : 'No longer attending', async () => { await DB.attend(el.dataset.attend, !on); keep(() => {}); }); keep(() => {}); } catch (e) { toast(e.message, true); }
  });
  const save = (patch, msg) => DB.updateBill(b.id, patch)
    .then(() => { S.drawerOpen.teamSaved = Date.now(); toast(msg || 'Saved'); render(); })
    .catch(e => toast(e.message, true));
  $('#d-pos').onchange = e => save({ position: e.target.value || null });
  $('#d-so').onchange = e => save({ stage_override: e.target.value || null });
  $('#d-own').onchange = e => DB.setOwner(b.id, e.target.value || null)
    .then(() => { S.drawerOpen.teamSaved = Date.now(); toast('Owner updated'); render(); }).catch(er => toast(er.message, true));
  $('#d-savenotes').onclick = () => save({ internal_notes: $('#d-notes').value || null }, 'Notes saved');
  if ($('#d-nick')) $('#d-nick').oninput = e => { $('#d-nick-n').textContent = `${e.target.value.length} of 40`; };
  $('#d-savepub').onclick = () => {
    const action = $('#d-pact').value.trim(), until = $('#d-puntil').value;
    // An ask without an expiry never renders — public_bills requires
    // public_action_until >= current_date. Refuse rather than save something
    // that looks published and isn't.
    if (action && !until)
      return toast('An action ask needs an expiry date, or it will never show', true);
    if (action && until < hiToday())
      return toast('That expiry date has passed — the ask would not be shown', true);
    // The nickname names the bill everywhere on the public page; the database wants 3 to 60 characters.
    const nickname = $('#d-nick').value.trim().replace(/\s+/g, ' ');
    if (nickname && nickname.length < 3) return toast('A nickname needs at least 3 characters', true);
    save({
      nickname: nickname || null,
      public_summary: $('#d-psum').value.trim() || null,
      public_action: action || null,
      public_action_until: until || null,
      is_public: $('#d-ispub').checked,
    }, 'Public copy saved');
  };
  document.querySelectorAll('[data-campt]').forEach(el => el.onclick = async () => {
    const id = el.dataset.campt, on = !el.classList.contains('on');
    const nm = S.campaigns.find(c => c.id === id)?.name || 'coalition';
    el.disabled = true;
    try { await DB.toggleCampaign(b.id, id, on);
      S.drawerOpen.teamSaved = Date.now(); toast(on ? `Added to ${nm}` : `Removed from ${nm}`); render(); }
    catch (e) { el.disabled = false; toast(e.message, true); }
  });
  document.querySelectorAll('[data-lt]').forEach(el => el.onclick = () => {
    S.logType = el.dataset.lt;
    document.querySelectorAll('[data-lt]').forEach(x => x.classList.toggle('on', x === el));
  });
  document.querySelectorAll('[data-draft]').forEach(row => {
    const id = row.dataset.draft;
    row.querySelectorAll('[data-act]').forEach(btn => btn.onclick = async () => {
      const act = btn.dataset.act;
      // Two actions want a word from the user first: an inline field, not a prompt().
      if (act === 'changes' || act === 'filed') {
        S.draftUI = { id, mode: act }; render();
        document.querySelector(`[data-draft="${id}"] input`)?.focus(); return;
      }
      if (act === 'cancelui') { S.draftUI = null; render(); return; }
      const note = row.querySelector('.dfnote')?.value, url = row.querySelector('.dfurl')?.value;
      btn.disabled = true;
      try {
        await DB.transition(b.id, id, act, note, url);
        S.draftUI = null;
        const said = { submit: 'Sent for review — the approver gets a DM', approve: 'Approved — the owner gets a DM to file it', request_changes: 'Sent back with your note',
          withdraw: 'Back to draft', file: 'Marked filed', unfile: 'Unmarked' }[act] || 'Done';
        if (act === 'file') toastUndo(said, async () => { await DB.transition(b.id, id, 'unfile'); render(); }); else toast(said);
        if (act === 'file' && !DEMO) openDrawer(b.id); else render();
      } catch (e) { btn.disabled = false; toast(e.message, true); }
    });
  });
  document.querySelectorAll('[data-todo]').forEach(row => {
    const id = row.dataset.todo;
    row.querySelector('.tdchk').onchange = async e => {
      const el = e.target; el.disabled = true;
      try { await DB.updateTodo(b.id, id, { done: el.checked }); render(); }
      catch (err) { el.checked = !el.checked; el.disabled = false; toast(err.message, true); }
    };
    row.querySelector('.tddue').onchange = async e => {
      try { await DB.updateTodo(b.id, id, { due_date: e.target.value || null }); render(); }
      catch (err) { toast(err.message, true); }
    };
    row.querySelector('.tdown').onchange = async e => {
      try { await DB.updateTodo(b.id, id, { assignee_id: e.target.value || null }); render(); }
      catch (err) { toast(err.message, true); }
    };
    row.querySelector('.tddel').onclick = async () => {
      try { await DB.deleteTodo(b.id, id); toast('Task removed'); render(); }
      catch (err) { toast(err.message, true); }
    };
  });
  const addTodo = async () => {
    const inp = $('#d-tdnew'), title = inp.value.trim();
    if (!title) return toast('Type the task first', true);
    const btn = $('#d-tdadd'); btn.disabled = true;
    try { await DB.addTodo(b.id, title); inp.value = ''; render(); }
    catch (e) { btn.disabled = false; toast(e.message, true); }
  };
  // Absent when To do is collapsed to its one-line control.
  if ($('#d-tdadd')) {
    $('#d-tdadd').onclick = addTodo;
    $('#d-tdnew').addEventListener('keydown', e => e.key === 'Enter' && addTodo());
  }
  if ($('#d-log')) $('#d-log').onclick = async () => {
    const title = $('#d-ltitle').value.trim();
    if (!title) return toast('Add a short summary first', true);
    if (!S.me) return toast('Your login isn\'t linked to an advocate yet — ask your admin', true);
    try {
      await DB.addActivity(b.id, S.logType, title, $('#d-ldetails').value.trim());
      toast('Logged'); $('#d-ltitle').value = ''; $('#d-ldetails').value = '';
      const tl = await DB.timeline(b.id); $('#tlmount').innerHTML = timelineHTML(tl);
    } catch (e) { toast(e.message, true); }
  };
}
function wireAdd() {
  const q = $('#addq'); if (!q) return;
  const tri = document.querySelector('.triage'); const showTri = on => { if (tri) tri.hidden = !on; };
  let t; q.oninput = () => { clearTimeout(t); t = setTimeout(doSearch, 350); };
  async function doSearch() {
    const val = q.value.trim(), box = $('#addresults');
    if (val.length < 3) { box.innerHTML = ''; showTri(true); return; }
    showTri(false);
    box.innerHTML = '<div class="row" style="color:var(--muted)">Searching…</div>';
    try {
      const rows = await DB.searchUntracked(val);
      box.innerHTML = rows.length ? rows.map(r => `
        <div class="row"><span class="bno">${esc(r.bill_number)}</span>
          <span style="flex:1">${esc(r.title||'')}</span>
          <button class="btn sm" data-track="${r.id}">Track</button></div>`).join('')
        : '<div class="row" style="color:var(--muted)">No untracked bills match.</div>';
      box.querySelectorAll('[data-track]').forEach(btn => btn.onclick = async () => {
        const bill = rows.find(r => r.id === btn.dataset.track);
        try { await DB.track(bill); toast(bill.bill_number + ' is now tracked'); btn.textContent = '✓'; btn.disabled = true; }
        catch (e) { toast(e.message, true); }
      });
    } catch (e) { box.innerHTML = ''; toast(e.message, true); }
  }
}
function exportCSV() {
  const rows = [['Bill','Title','Coalitions','Owner','Stage','Position','Priority','Committee','Last action','Last action date']];
  visibleBills().forEach(b => rows.push([b.bill_number, b.title,
    (S.billCampaigns[b.id]||[]).map(c=>S.campaigns.find(x=>x.id===c)?.name).join('; '),
    owners(b).map(a=>a.full_name).join('; '), STAGE_LABEL[effStage(b)], b.position||'',
    b.priority||'', b.committee||'', b.last_action||'', b.last_action_date||'']));
  const csv = rows.map(r => r.map(c => `"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'hiphi-bill-tracker.csv'; a.click();
}

// ---------------- boot ----------------
async function boot() {
  try {
    if (!S.session) return renderLogin();
    if (RECOVERY && !DEMO) return renderRecovery();
    // Visit-session boundary (per device): reloads within 30 min keep the
    // same "since your last visit" baseline; first-ever visit starts at now.
    if (!DEMO) {
      const nowT = Date.now();
      const last = +localStorage.getItem('classic_lastVisit') || 0;
      if (!last) {
        localStorage.setItem('classic_lastVisit', String(nowT));
        localStorage.setItem('classic_prevVisit', String(nowT));
        S.sinceVisit = nowT;
      } else if (nowT - last > 30 * 60e3) {
        localStorage.setItem('classic_prevVisit', String(last));
        localStorage.setItem('classic_lastVisit', String(nowT));
        S.sinceVisit = last;
      } else S.sinceVisit = +localStorage.getItem('classic_prevVisit') || last;
    }
    $('#app').innerHTML = '<div class="boot">Loading your bills…</div>';
    await DB.loadAll();
    if (!S.me) toast('Signed in, but no matching advocate record — ask your admin', true);
    // Back from Google's consent screen: say how it went and open Settings.
    const calMsg = HASH_Q.get('calendar');
    if (calMsg) {
      S.view = 'settings'; history.replaceState(null, '', location.pathname + location.search);
      setTimeout(() => toast(calMsg.startsWith('error:') ? 'Google Calendar: ' + calMsg.slice(6) : 'Google Calendar ' + calMsg, calMsg.startsWith('error:')), 300);
    }
    // Emails link straight to a bill: app/#bill=HB123
    const want = (HASH_Q.get('bill') || '').replace(/\s+/g, '').toUpperCase();
    const target = want && S.bills.find(x => (x.bill_number || '').replace(/\s+/g, '').toUpperCase() === want);
    if (target) { S.drawerBill = target.id; history.replaceState(null, '', location.pathname + location.search); }
    render();
  } catch (e) {
    $('#app').innerHTML = `<div class="boot">Something went wrong: ${esc(e.message)}<br><br>
      <button class="btn" onclick="location.reload()">Retry</button></div>`;
  }
}
// Escape closes the bill drawer. Registered once here rather than in wireDrawer,
// which re-runs on every render and would stack a listener each time.
// ---------------- keyboard ----------------
let KEY_PENDING_G = false;
function kRows() { return [...document.querySelectorAll('.prow[data-bill], .chip3[data-bill], .tlrow[data-bill], tr[data-bill], .card[data-bill]')].filter(el => el.checkVisibility()); }
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if (e.key === 'Escape') {
    if (typing) { document.activeElement.blur(); return; }
    if (S.personOpen) { S.personOpen = null; S.personEdit = null; render(); return; }
    if (S.legOpen) { S.legOpen = null; render(); return; }
    if (S.drawerBill) { S.drawerBill = null; render(); return; }
    if (S.filterOpen) { S.filterOpen = false; render(); return; }
    const open = document.querySelector('.pillmenu[open], .viewtabs details[open]'); if (open) { open.open = false; return; }
    if (S.q) { S.q = ''; render(); }
    return;
  }
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (KEY_PENDING_G) { KEY_PENDING_G = false; const m = { p: 'portfolio', t: 'table', s: 'settings', h: 'help', i: 'add', n: 'inbox', m: 'memo', l: 'lists', e: 'legislators' }[k]; if (m) { S.view = m; S.drawerBill = null; localStorage.setItem('view', m); render(); } return; }
  if (k === 'g') { KEY_PENDING_G = true; setTimeout(() => { KEY_PENDING_G = false; }, 1200); return; }
  if (k === '/') { e.preventDefault(); const q = [...document.querySelectorAll('.qbox')].find(el => el.checkVisibility()); if (q) { q.focus(); q.select(); } return; }
  if (k === '?') { e.preventDefault(); S.view = 'help'; S.drawerBill = null; render(); return; }
  if (S.drawerBill) {
    const b = S.bills.find(x => x.id === S.drawerBill);
    if ('12345'.includes(k) && k) { const tab = ['details', 'timeline', 'pathway', 'team', 'chat'][Number(k) - 1]; document.querySelector(`[data-dtab="${tab}"]`)?.click(); return; }
    if (k === 'f') { document.querySelector('[data-follow]')?.click(); return; }
    if (k === 'a') { document.querySelector('[data-attend]')?.click(); return; }
    return;
  }
  if (k === 'n' || k === 'p') { const el = document.querySelector(`[data-week="${k === 'n' ? 1 : -1}"]`); if (el && el.checkVisibility()) el.click(); return; }
  if (S.view === 'inbox' && !S.drawerBill) {
    const rows = [...document.querySelectorAll('.irow')];
    if (k === 'j' || k === 'k') { e.preventDefault(); const cur = rows.findIndex(r => r.classList.contains('kfocus')); const nx = Math.max(0, Math.min(rows.length - 1, cur + (k === 'j' ? 1 : -1))); rows.forEach(r => r.classList.remove('kfocus')); rows[nx]?.classList.add('kfocus'); rows[nx]?.scrollIntoView({ block: 'nearest' }); return; }
    if (k === 'e') { document.querySelector('.irow.kfocus [data-inboxtoggle], .irow.kfocus [data-iduptoggle]')?.click(); return; }
    if (k === 'A') { document.querySelector('#inbox-readall')?.click(); return; }
    if (k === 'Enter') { document.querySelector('.irow.kfocus')?.click(); return; }
  }
  if (S.view === 'triage' && S.triage?.rows?.length) {
    const t = S.triage, rows = [...document.querySelectorAll('.trow')];
    if (k === 'j' || k === 'k') { e.preventDefault(); t.focus = Math.max(0, Math.min(rows.length - 1, t.focus + (k === 'j' ? 1 : -1))); rows.forEach((r, i) => r.classList.toggle('kfocus', i === t.focus)); rows[t.focus]?.scrollIntoView({ block: 'nearest' }); return; }
    const cur = rows[t.focus]; if (!cur) return;
    if (k === 't') { cur.querySelector('[data-ttrack]')?.click(); return; }
    if (k === 's') { cur.querySelector('[data-tskip]')?.click(); return; }
    if (k === 'u') { document.querySelector('[data-tundo]')?.click(); return; }
    if (/^[1-9]$/.test(k)) { const sel = cur.querySelector('[data-tsel]'); const opt = sel?.options[Number(k)]; if (opt) { sel.value = opt.value; sel.dispatchEvent(new Event('change')); } return; }
  }
  if (k === 'j' || k === 'k') {
    e.preventDefault(); const rows = kRows(); if (!rows.length) return;
    let i = rows.findIndex(r => r.classList.contains('kfocus'));
    rows.forEach(r => r.classList.remove('kfocus'));
    i = k === 'j' ? Math.min(rows.length - 1, i + 1) : Math.max(0, i - 1);
    rows[i].classList.add('kfocus'); rows[i].scrollIntoView({ block: 'nearest' }); return;
  }
  if (k === 'Enter' || k === 'o') { const r = document.querySelector('.kfocus[data-bill]'); if (r) { e.preventDefault(); openDrawer(r.dataset.bill); } }
});
DB.init().then(boot);
