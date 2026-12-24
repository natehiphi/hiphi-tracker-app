// The rules of the careful run's own count (tools/practice_expect.mjs), on a made-up week small enough to work out by hand.   node tests/nextup_careful_test.mjs
import { expect, seenAt, stillBefore, deadlineOf, hasSide, supports, HR, DAY } from '../tools/practice_expect.mjs';
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const T = (d, h) => Date.parse(`${d}T${h}:00-10:00`), iso = t => new Date(t).toISOString(), H = t => t / HR;
const week = '2026-02-09', stops = [T('2026-02-09', '09:00'), T('2026-02-09', '12:00'), T('2026-02-09', '15:00'), T('2026-02-10', '09:00'), T('2026-02-13', '15:00')];
const bill = (id, position, more) => ({ id, bill_number: id, position, tracked: true, chamber: 'H', stage: 'first_triple', committee: 'HLT', referrals: ['HLT', 'FIN'], ...more });
const hearing = (id, bill_id, start, more) => ({ id, bill_id, committee: 'HLT', scheduled_at: iso(start), testimony_deadline: null, ...more });
const snap = { advocates: [{ id: 'k', initials: 'KR', can_approve: true }, { id: 'n', initials: 'NT', is_admin: true }, { id: 'l', initials: 'LR' }], assignments: [{ bill_id: 'HB1', advocate_id: 'l' }, { bill_id: 'HB6', advocate_id: 'k' }],
  bills: [bill('HB1', 'support'), bill('HB2', 'monitor'), bill('HB3', 'oppose'), bill('HB4', 'support'), bill('HB5', 'support'), bill('HB6', 'support', { committee: 'FIN', referrals: ['FIN'] }), bill('HB7', 'oppose', { committee: 'FIN' })],
  hearings: [hearing('a', 'HB1', T('2026-02-11', '14:00')), hearing('b', 'HB2', T('2026-02-11', '14:00')), hearing('c', 'HB3', T('2026-02-10', '08:00')), hearing('d', 'HB4', T('2026-02-12', '14:00')), hearing('e', 'HB5', T('2026-02-13', '14:00'))],
  deadlines: [{ key: 'first_triple', deadline_date: '2026-02-11', gates: ['first_triple'], chamber: 'H', bills: null, replaces: null }] };
const wk = { weeks: { [week]: stops.map((at, i) => ({ at, set: i ? {} : Object.fromEntries(snap.bills.map(b => [b.id, {}])) })) },
  hearings: { a: [H(T('2026-02-09', '12:00')), 0], b: [H(stops[0]), 0], c: [H(stops[0]), 0], d: [H(stops[0]), H(T('2026-02-10', '09:00'))], e: [H(stops[0]), 0] } };
const made = [{ week, kind: 'moved', bill: 'HB5', committee: 'HLT', was: T('2026-02-13', '14:00'), at: T('2026-02-09', '15:00'), to: T('2026-02-13', '08:30') }];
const e = expect(snap, wk, week, made), by = Object.fromEntries(e.testimony.map(x => [x.bill, x]));
ok(hasSide('oppose') && !hasSide('monitor') && !hasSide(null) && supports('support') && !supports('support_amend'), 'what counts as a side');
ok(deadlineOf({ scheduled_at: iso(stops[1]), testimony_deadline: null }) === stops[1] - DAY, 'no deadline written: 24 hours before');
ok(by.HB1 && by.HB1.first === 1 && by.HB1.deadline === T('2026-02-10', '14:00') && by.HB1.leads[0] === 'LR', 'known from the stop its notice is up, with its lead');
ok(!by.HB2, 'monitor: no testimony');
ok(!by.HB3 && e.filedBefore.includes('HB3|HLT'), 'due by noon on the Monday: filed the week before');
ok(!by.HB4 && e.calledOff.map(x => x.bill).join() === 'HB4', 'called off: not expected');
ok(by.HB5 && by.HB5.moved && by.HB5.hearing === T('2026-02-13', '08:30') && by.HB5.deadline === T('2026-02-12', '08:30'), 'a move is followed to the new deadline');
ok(seenAt(snap.hearings[0], [H(stops[0]), 0], 'HB1', [{ kind: 'late', bill: 'HB1', committee: 'HLT', from: stops[0], at: stops[2] }], stops[1]).length === 0, 'a late notice is not known before it goes up');
const ch = Object.fromEntries(e.chairs.map(c => [c.bill, c]));
ok(ch.HB6 && ch.HB6.leads[0] === 'KR' && ch.HB6.askBy === T('2026-02-08', '17:00'), 'we support it, no hearing, a deadline: ask, 3 days before');
ok(!ch.HB7, 'we oppose it: no ask');
ok(!ch.HB5, 'its hearing is posted: no ask');
ok(ch.HB1 && ch.HB1.first === 0, 'the notice is not up yet at the first stop: an ask is expected then');
ok(!stillBefore({ key: 'first_triple' }, { committee: 'FIN', referrals: ['HLT', 'FIN'] }) && !stillBefore({ key: 'first_lateral' }, { committee: 'FIN', referrals: ['HLT', 'FIN'] }) && stillBefore({ key: 'first_decking' }, { committee: 'FIN', referrals: ['FIN'] }), 'a deadline already passed is not one to ask for');
console.log(`${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
