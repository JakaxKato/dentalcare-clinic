const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { connectTestDB, dropTestDB, disconnectTestDB } = require('./testHelpers');
const Appointment = require('../models/Appointment');
const DentistProfile = require('../models/DentistProfile');
const DentistLeave = require('../models/DentistLeave');
const Service = require('../models/Service');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { DAY_CODES, getDateKeyInTimeZone } = require('../utils/appointmentSchedule');

let server;
let baseUrl;

test.before(async () => {
  try {
    await connectTestDB();
  } catch (err) {
    if (process.env.CI) throw err;
    return;
  }
  await Appointment.init();
  server = require('../server').listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}/api/appointments`;
});

test.beforeEach(async () => {
  if (server) await dropTestDB();
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await disconnectTestDB();
});

const dateKeyAfter = (days) => {
  const date = new Date(`${getDateKeyInTimeZone()}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const createUser = (name, role) => User.create({
  name,
  role,
  email: `${name}@example.test`,
  password: 'test-password-123',
});

const createBookingFixture = async () => {
  const [patient, dentist, service] = await Promise.all([
    createUser('patient', 'patient'),
    createUser('dentist', 'dentist'),
    Service.create({ title: 'Pemeriksaan', description: 'Layanan test', duration: 30 }),
  ]);
  await DentistProfile.create({ userId: dentist._id, availableDays: DAY_CODES });
  return { patient, dentistId: dentist._id, serviceId: service._id };
};

const request = async (path, { user, method = 'GET', body } = {}) => {
  const headers = {};
  if (user) headers.Authorization = `Bearer ${generateToken(user._id, user.role)}`;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, {
    method, headers, body: body && JSON.stringify(body),
  });
  return { status: response.status, json: await response.json() };
};

test('availability, booking, and rescheduling all respect dentist leave', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const [{ patient, dentistId, serviceId }, admin] = await Promise.all([
    createBookingFixture(),
    createUser('admin', 'admin'),
  ]);
  const firstDate = dateKeyAfter(1);
  const leaveDate = dateKeyAfter(2);
  await DentistLeave.create({ dentistId, startDate: leaveDate, endDate: leaveDate, reason: 'Sakit' });

  const availability = await request(`/availability?dentistId=${dentistId}&serviceId=${serviceId}&date=${leaveDate}`);
  assert.equal(availability.status, 200);
  assert.deepEqual(availability.json.data.slots, []);
  assert.ok(availability.json.data.leaveBlock);
  assert.equal(availability.json.data.leaveBlock.reason, undefined);
  const publicLeave = await fetch(new URL(`/api/dentist-leaves/check?dentistId=${dentistId}&date=${leaveDate}`, baseUrl));
  assert.equal(publicLeave.status, 200);
  assert.deepEqual((await publicLeave.json()).data, { onLeave: true });

  const body = { dentistId, serviceId, appointmentDate: leaveDate, appointmentTime: '10:00' };
  const denied = await request('', { user: patient, method: 'POST', body });
  assert.equal(denied.status, 409);
  const created = await request('', {
    user: patient, method: 'POST', body: { ...body, appointmentDate: firstDate },
  });
  assert.equal(created.status, 201);
  const path = `/${created.json.data._id}/reschedule`;

  const moveToLeave = await request(path, {
    user: admin, method: 'PUT', body: { appointmentDate: leaveDate, appointmentTime: '10:00' },
  });
  assert.equal(moveToLeave.status, 409);
  const unchanged = await Appointment.findById(created.json.data._id);
  assert.equal(unchanged.appointmentDate.toISOString().slice(0, 10), firstDate);

  const moveToWorkingDay = await request(path, {
    user: admin, method: 'PUT', body: { appointmentDate: dateKeyAfter(3), appointmentTime: '10:00' },
  });
  assert.equal(moveToWorkingDay.status, 200);
  assert.equal(moveToWorkingDay.json.data.appointmentDate.slice(0, 10), dateKeyAfter(3));
});

test('patient history filters on the server before pagination and returns only owned appointments', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const [{ patient, dentistId, serviceId }, otherPatient] = await Promise.all([
    createBookingFixture(),
    createUser('other-patient', 'patient'),
  ]);
  const common = { dentistId, serviceId, appointmentDate: dateKeyAfter(1) };
  await Appointment.insertMany([
    { ...common, patientId: patient._id, appointmentTime: '09:00', status: 'completed' },
    { ...common, patientId: patient._id, appointmentTime: '10:00', status: 'completed' },
    { ...common, patientId: patient._id, appointmentTime: '11:00', status: 'confirmed' },
    { ...common, patientId: otherPatient._id, appointmentTime: '12:00', status: 'completed' },
  ]);

  const page = await request('/my-appointments?status=completed&limit=1&page=2', { user: patient });
  assert.equal(page.status, 200);
  assert.equal(page.json.count, 2);
  assert.equal(page.json.totalPages, 2);
  assert.deepEqual(page.json.data.map((row) => [row.appointmentTime, row.patientId]), [
    ['09:00', String(patient._id)],
  ]);
  const invalidStatus = await request('/my-appointments?status=unknown', { user: patient });
  assert.equal(invalidStatus.status, 400);
});

test('two concurrent requests cannot book overlapping times for the same dentist', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const [{ patient, dentistId, serviceId }, otherPatient] = await Promise.all([
    createBookingFixture(),
    createUser('other-patient', 'patient'),
  ]);
  const longService = await Service.create({ title: 'Perawatan', description: 'Layanan test', duration: 45 });
  const appointmentDate = dateKeyAfter(1);

  const responses = await Promise.all([
    request('', {
      user: patient, method: 'POST', body: { dentistId, serviceId: longService._id, appointmentDate, appointmentTime: '10:00' },
    }),
    request('', {
      user: otherPatient, method: 'POST', body: { dentistId, serviceId, appointmentDate, appointmentTime: '10:30' },
    }),
  ]);

  assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
  assert.equal(await Appointment.countDocuments({ dentistId, appointmentDate }), 1);
});

test('changing a service duration preserves reserved time for existing bookings', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const { patient, dentistId, serviceId } = await createBookingFixture();
  const appointmentDate = dateKeyAfter(1);
  await Service.findByIdAndUpdate(serviceId, { duration: 60 });
  const body = { dentistId, serviceId, appointmentDate, appointmentTime: '10:00' };
  const created = await request('', { user: patient, method: 'POST', body });
  assert.equal(created.status, 201);

  await Service.findByIdAndUpdate(serviceId, { duration: 30 });
  const availability = await request(`/availability?dentistId=${dentistId}&serviceId=${serviceId}&date=${appointmentDate}`);
  assert.equal(availability.json.data.slots.includes('10:30'), false);
  assert.equal(availability.json.data.slots.includes('11:00'), true);

  const booked = await request('', { user: patient, method: 'POST', body: { ...body, appointmentTime: '10:30' } });
  assert.equal(booked.status, 409);
  const adjacent = await request('', { user: patient, method: 'POST', body: { ...body, appointmentTime: '11:00' } });
  assert.equal(adjacent.status, 201);
});

test('only assigned staff can look up reschedule slots using the booked duration', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const [{ patient, dentistId, serviceId }, admin, otherDentist] = await Promise.all([
    createBookingFixture(),
    createUser('admin', 'admin'),
    createUser('other-dentist', 'dentist'),
  ]);
  await Service.findByIdAndUpdate(serviceId, { duration: 60 });
  const appointmentDate = dateKeyAfter(1);
  const body = { dentistId, serviceId, appointmentDate, appointmentTime: '10:00' };
  const created = await request('', { user: patient, method: 'POST', body });
  assert.equal(created.status, 201);
  await Service.findByIdAndUpdate(serviceId, { duration: 30 });

  const path = `/${created.json.data._id}/reschedule-availability?date=${appointmentDate}`;
  assert.equal((await request(path)).status, 401);
  assert.equal((await request(path, { user: otherDentist })).status, 403);
  const result = await request(path, { user: admin });
  assert.equal(result.status, 200);
  assert.equal(result.json.data.duration, 60);
  assert.equal(result.json.data.slots.includes('10:00'), true);
  assert.equal(result.json.data.slots.includes('16:30'), false);
});

test('a competing reschedule keeps the original booking when the new slot is taken', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const [{ patient, dentistId, serviceId }, admin] = await Promise.all([
    createBookingFixture(),
    createUser('admin', 'admin'),
  ]);
  const appointmentDate = dateKeyAfter(1);
  const body = { dentistId, serviceId, appointmentDate, appointmentTime: '09:00' };
  const created = await request('', { user: patient, method: 'POST', body });
  const id = created.json.data._id;
  const target = { appointmentDate, appointmentTime: '11:00' };
  const [move, booking] = await Promise.all([
    request(`/${id}/reschedule`, { user: admin, method: 'PUT', body: target }),
    request('', { user: patient, method: 'POST', body: { ...body, ...target } }),
  ]);

  assert.ok(
    (move.status === 200 && booking.status === 409) ||
    (move.status === 409 && booking.status === 201),
  );
  const stored = await Appointment.findById(id);
  assert.equal(stored.appointmentTime, move.status === 200 ? '11:00' : '09:00');
  assert.equal(await Appointment.countDocuments({ dentistId, appointmentDate, appointmentTime: '11:00' }), 1);

  const placedId = move.status === 200 ? id : booking.json.data._id;
  const cancelled = await request(`/${placedId}/status`, { user: patient, method: 'PUT', body: { status: 'cancelled' } });
  assert.equal(cancelled.status, 200);
  const rebooked = await request('', { user: patient, method: 'POST', body: { ...body, ...target } });
  assert.equal(rebooked.status, 201);
});

test('existing active bookings keep their coverage after the catalog changes', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const { migrateLegacyBookings } = require('../utils/bookingReservations');
  const { patient, dentistId, serviceId } = await createBookingFixture();
  await Service.findByIdAndUpdate(serviceId, { duration: 45 });
  const appointmentDate = dateKeyAfter(1);
  const common = {
    dentistId, serviceId, patientId: patient._id,
    appointmentDate: new Date(`${appointmentDate}T08:00:00Z`),
  };
  const [legacy, overlapping] = await Appointment.insertMany([
    { ...common, appointmentTime: '10:00', status: 'confirmed' },
    { ...common, appointmentTime: '10:30', status: 'confirmed' },
  ]);

  assert.deepEqual(await migrateLegacyBookings(), { migrated: 1, conflicts: 1, invalidTimes: 0 });
  assert.deepEqual(await migrateLegacyBookings(), { migrated: 0, conflicts: 0, invalidTimes: 0 });
  await Service.findByIdAndUpdate(serviceId, { duration: 30 });

  const preserved = await Appointment.findById(legacy._id).select('+reservationDay +reservedMinutes');
  assert.equal(preserved.appointmentDate.getTime(), common.appointmentDate.getTime());
  assert.equal(preserved.durationMinutes, 45);
  assert.equal(preserved.reservationDay, appointmentDate);
  assert.equal(preserved.reservedMinutes.length, 45);
  const conflict = await Appointment.findById(overlapping._id);
  assert.equal(conflict.status, 'confirmed');
  assert.equal(conflict.durationMinutes, 45);

  const availability = await request(`/availability?dentistId=${dentistId}&serviceId=${serviceId}&date=${appointmentDate}`);
  assert.equal(availability.json.data.slots.includes('11:00'), false);
  assert.equal(availability.json.data.slots.includes('11:30'), true);
});

test('MongoDB itself rejects reservations sharing a dentist, day, and occupied minute', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const { patient, dentistId, serviceId } = await createBookingFixture();
  const appointmentDate = dateKeyAfter(1);
  const common = { patientId: patient._id, dentistId, serviceId, appointmentDate, reservationDay: appointmentDate };

  await Appointment.create({ ...common, appointmentTime: '10:00', reservedMinutes: [600, 601] });
  await assert.rejects(
    Appointment.create({
      ...common,
      appointmentDate: new Date(`${appointmentDate}T08:00:00Z`),
      appointmentTime: '10:01',
      reservedMinutes: [601, 602],
    }),
    { code: 11000 },
  );
  await Appointment.create({ ...common, appointmentTime: '10:02', reservedMinutes: [602, 603] });
});
