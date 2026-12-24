// The practice weeks' surprises (R-440): made up, few, and always the same, so every run meets the same ones. The weeks have real ones too (hearings posted an hour before
// they begin on 11 and 13 February, one called off on 4 March); these are the kinds the plan asks for that the record does not have at a useful hour.
//   late       the notice of a hearing goes up at `at` instead of its real hour. Until then the bill stands as it stood before.
//   moved      at `at` the hearing gets the time `to`, and with it another deadline
//   cancelled  at `at` it is called off, and the bill goes no further that week
//   news       something a person hears outside the tracker, by phone or in the building: it is said on the week line to whoever leads the bill. A teammate the app plays writes it down.
// They are about real bills, so the words say that they are made up, and name no legislator.
const T = (day, h) => Date.parse(`${day}T${h}:00-10:00`);
export const SURPRISES = [
  { week: '2026-01-26', kind: 'late', bill: 'HB814', committee: 'HLT', from: T('2026-01-26', '12:00'), at: T('2026-01-28', '15:00') },
  { week: '2026-02-09', kind: 'moved', bill: 'HB2340', committee: 'HED', was: T('2026-02-13', '14:00'), at: T('2026-02-11', '15:00'), to: T('2026-02-13', '08:30') },
  { week: '2026-02-09', kind: 'cancelled', bill: 'HB1780', committee: 'EDN', was: T('2026-02-12', '14:00'), at: T('2026-02-12', '09:00') },
  { week: '2026-02-09', kind: 'news', does: 'said no', bill: 'HB1512', at: T('2026-02-10', '12:00'), say: 'Made up for practice: the committee’s office called. There will be no hearing on HB 1512 this session.' },
  { week: '2026-03-02', kind: 'news', does: 'turned', bill: 'HB2233', at: T('2026-03-02', '15:00'), say: 'Made up for practice: HB 2233 was rewritten and now does the opposite of what we asked for. Our side and its testimony may have to change.' },
];
/** who is not there at all, by week */
export const AWAY = { '2026-03-02': ['NT'] };
export const surprisesOf = week => SURPRISES.filter(s => s.week === week);
