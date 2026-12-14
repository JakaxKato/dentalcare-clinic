import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingReturnState, initialBooking, reconcileTime, updateBooking, formatVisitDate } from '../src/utils/booking.js';

const visit = {
  dentistId: 'doctor',
  serviceId: 'consultation',
  appointmentDate: '2026-12-28',
  appointmentTime: '10:00',
  complaint: 'Private note',
};

test('login handoff keeps only the visit selection, excluding medical notes', () => {
  const { booking } = bookingReturnState(visit, visit.appointmentTime);
  assert.equal('complaint' in booking, false);
  assert.deepEqual(initialBooking(new URLSearchParams(), booking, '2026-12-28'), {
    ...visit, complaint: '',
  });
});

test('new service or dentist links and expired drafts discard the previous slot', () => {
  for (const [query, today] of [['service=new', '2026-12-27'], ['dentist=new', '2026-12-27'], ['', '2026-12-29']]) {
    const form = initialBooking(new URLSearchParams(query), visit, today);
    assert.equal(form.appointmentTime, '');
    assert.equal(form.appointmentDate, '');
    if (query) assert.equal(form[query.split('=')[0] + 'Id'], 'new');
  }
});

test('changing selection resets the slot, editing a note keeps it', () => {
  for (const field of ['dentistId', 'serviceId', 'appointmentDate']) {
    assert.equal(updateBooking(visit, field, 'new').appointmentTime, '');
  }
  assert.equal(updateBooking(visit, 'complaint', 'new').appointmentTime, '10:00');
});

test('a taken slot is cleared without dropping other visit details', () => {
  assert.deepEqual(reconcileTime(visit, ['11:00']), { ...visit, appointmentTime: '' });
  assert.equal(reconcileTime(visit, ['10:00']), visit);
});

test('visit date uses the clinic time zone', () => {
  assert.equal(formatVisitDate('2026-12-27T18:30:00Z'), '28 Desember 2026');
});
