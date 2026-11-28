const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildAvailableSlots,
  dateRangeUtc,
  getFirstBookableMinute,
  getDayCode,
  intervalsOverlap,
  isWithinWorkingHours,
} = require('../utils/appointmentSchedule');

const profile = {
  availableDays: ['Mon'],
  workingHours: { start: '09:00', end: '12:00' },
};

test('buildAvailableSlots respects duration and overlapping appointments', () => {
  const slots = buildAvailableSlots({
    profile,
    date: '2026-06-15',
    duration: 60,
    appointments: [{ appointmentTime: '10:00', serviceId: { duration: 30 } }],
  });

  assert.deepEqual(slots, ['09:00', '10:30', '11:00']);
});

test('buildAvailableSlots returns no slots outside available days', () => {
  assert.deepEqual(
    buildAvailableSlots({
      profile,
      date: '2026-06-16',
      duration: 30,
      appointments: [],
    }),
    []
  );
});

test('working hours include the service duration', () => {
  assert.equal(isWithinWorkingHours(profile, '11:00', 60), true);
  assert.equal(isWithinWorkingHours(profile, '11:30', 60), false);
});

test('interval overlap uses half-open time ranges', () => {
  assert.equal(intervalsOverlap('09:00', 60, '10:00', 30), false);
  assert.equal(intervalsOverlap('09:30', 60, '10:00', 30), true);
  assert.equal(getDayCode('2026-06-15'), 'Mon');
});

test('same-day slots exclude the current and earlier minutes in clinic time', () => {
  const now = new Date('2026-06-15T03:00:15Z'); // 10:00 in Jakarta
  const earliestMinute = getFirstBookableMinute('2026-06-15', now);
  assert.deepEqual(buildAvailableSlots({ profile, date: '2026-06-15', earliestMinute }), [
    '10:30', '11:00', '11:30',
  ]);
  assert.equal(getFirstBookableMinute('2026-06-16', now), 0);
  assert.equal(getFirstBookableMinute('2026-06-16', new Date('2026-06-15T17:00:00Z')), 1);
});

test('date ranges reject invalid calendar days', () => {
  assert.equal(dateRangeUtc('2026-02-30'), null);
  assert.equal(dateRangeUtc('2026-13-01'), null);
  assert.equal(dateRangeUtc('2028-02-29').start.toISOString(), '2028-02-29T00:00:00.000Z');
});

test('slot listing falls back to the default schedule when a dentist has no profile', () => {
  const slots = buildAvailableSlots({ profile: null, date: '2026-06-15' });
  assert.equal(slots[0], '09:00');
  assert.equal(slots.at(-1), '16:30');
});
