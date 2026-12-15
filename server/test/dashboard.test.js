const test = require('node:test');
const assert = require('node:assert/strict');
const { getClinicDay, getClinicMonthStart } = require('../utils/appointmentSchedule');
const { getChartDays } = require('../utils/dashboard');

test('clinic midnight rolls calendar keys, visit days and user timestamps over in WIB', () => {
  const before = getClinicDay(new Date('2025-12-31T16:59:59.999Z'));
  const after = getClinicDay(new Date('2025-12-31T17:00:00.000Z'));
  assert.deepEqual([before.key, before.time], ['2025-12-31', '23:59']);
  assert.deepEqual([after.key, after.time], ['2026-01-01', '00:00']);
  assert.equal(after.start.toISOString(), '2026-01-01T00:00:00.000Z');
  assert.equal(getClinicMonthStart(after.key).toISOString(), '2025-12-31T17:00:00.000Z');
  assert.deepEqual(getChartDays('month', after), ['2026-01-01']);
  assert.equal(getChartDays('7d', after)[0], '2025-12-26');
});

test('rolling windows include today and handle leap days without local timezone arithmetic', () => {
  const today = getClinicDay(new Date('2024-03-01T02:00:00Z'));
  const days = getChartDays('30d', today);
  assert.equal(days.length, 30);
  assert.equal(days[0], '2024-02-01');
  assert.deepEqual(days.slice(-2), ['2024-02-29', '2024-03-01']);
  assert.throws(() => getChartDays('90d', today), /tidak valid/);
});
