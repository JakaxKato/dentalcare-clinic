const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const { connectTestDB, dropTestDB, disconnectTestDB } = require('./testHelpers');
const Appointment = require('../models/Appointment');
const DentistLeave = require('../models/DentistLeave');
const Invoice = require('../models/Invoice');
const Service = require('../models/Service');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');

let server;
let baseUrl;
let admin, patient, otherPatient, dentist, otherDentist, service;

test.before(async () => {
  process.env.MIDTRANS_SERVER_KEY = '';
  process.env.MIDTRANS_CLIENT_KEY = '';
  process.env.DP_MIN_AMOUNT = '25000';
  try {
    await connectTestDB();
  } catch (error) {
    if (process.env.CI) throw error;
    return;
  }
  await dropTestDB();
  server = require('../server').listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  [admin, patient, otherPatient, dentist, otherDentist] = await User.insertMany(
    ['admin', 'patient', 'patient', 'dentist', 'dentist'].map((role, index) => ({
      role, name: role + index, email: `${role}${index}@example.test`, password: randomUUID(),
    }))
  );
  service = await Service.create({ title: 'Pemeriksaan', description: 'Layanan uji' });
});

test.beforeEach(async (t) => {
  if (!server) return;
  await Promise.all([Appointment.deleteMany({}), DentistLeave.deleteMany({}), Invoice.deleteMany({})]);
  // 1 July, 00:25 WIB. UTC is still in the previous month.
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-06-30T17:25:00Z') });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
    await dropTestDB();
  }
  await disconnectTestDB();
});

const request = async (path, user, expected = 200, body) => {
  const headers = {};
  if (user) headers.Authorization = `Bearer ${generateToken(user._id, user.role)}`;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(baseUrl + path, {
    headers, method: body ? 'PUT' : 'GET', body: body && JSON.stringify(body),
  });
  const json = await response.json();
  assert.equal(response.status, expected, `${path} returned ${response.status}`);
  return json;
};

const visit = (appointmentDate, appointmentTime, status, extra = {}) => ({
  patientId: patient._id, dentistId: dentist._id, serviceId: service._id,
  appointmentDate, appointmentTime, status, ...extra,
});

test('both charts use scheduled days, include completed visits in scheduled and fill empty days', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const other = await Service.create({ title: 'Kontrol', description: 'Layanan uji' });
  await Appointment.insertMany([
    visit('2026-06-24', '09:00', 'completed'),
    visit('2026-06-25', '09:00', 'completed'),
    visit('2026-06-30', '10:00', 'cancelled'),
    visit('2026-07-01', '10:00', 'pending'),
    visit('2026-07-01', '11:00', 'confirmed'),
    visit('2026-07-01', '12:00', 'completed', { serviceId: other._id }),
    visit('2026-07-02', '09:00', 'pending'),
  ]);
  const { data } = await request('/dashboard/admin?period=7d', admin);
  assert.equal(data.trend.length, 7);
  assert.deepEqual(data.trend[0], { date: '2026-06-25', scheduled: 1, completed: 1 });
  assert.deepEqual(data.trend[5], { date: '2026-06-30', scheduled: 0, completed: 0 });
  assert.deepEqual(data.trend[6], { date: '2026-07-01', scheduled: 3, completed: 1 });
  assert.deepEqual(data.topServices.map((s) => [s.title, s.count]), [['Pemeriksaan', 3], ['Kontrol', 1]]);
  const month = (await request('/dashboard/admin?period=month', admin)).data;
  assert.deepEqual(month.trend, [data.trend[6]]);
  assert.equal(month.topServices[0].count, 2);
  const rolling = (await request('/dashboard/admin?period=30d', admin)).data;
  assert.equal(rolling.trend.length, 30);
  assert.equal(rolling.topServices[0].count, 4);
  await request('/dashboard/admin?period=all', admin, 400);
});

test('action counts and paginated lists agree on active leave conflicts, pending visits and open balances', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  await User.collection.updateOne({ _id: patient._id }, { $set: { createdAt: new Date('2026-06-30T17:00:00Z') } });
  await User.collection.updateOne({ _id: otherPatient._id }, { $set: { createdAt: new Date('2026-06-30T16:59:59Z') } });
  await DentistLeave.create({ dentistId: dentist._id, startDate: '2026-06-30', endDate: '2026-07-02' });
  const visits = await Appointment.insertMany([
    visit('2026-06-30', '09:00', 'pending'),
    visit('2026-07-01', '09:00', 'pending'),
    visit('2026-07-01', '10:00', 'completed'),
    visit('2026-07-01', '11:00', 'cancelled'),
    visit('2026-07-02T08:00:00Z', '12:00', 'confirmed'),
    visit('2026-07-02', '13:00', 'confirmed', { dentistId: otherDentist._id }),
    visit('2026-07-03', '14:00', 'pending'),
  ]);
  await Invoice.insertMany(['unpaid', 'partial', 'cancelled', 'refunded', 'paid', 'unpaid'].map((paymentStatus, i) => ({
    invoiceNumber: 'TEST-' + i, appointmentId: visits[i]._id, dentistId: dentist._id, patientId: patient._id,
    total: i === 5 ? 0 : 100, amountPaid: i === 1 ? 25 : 0, paymentStatus,
  })));
  const { data } = await request('/dashboard/admin', admin);
  assert.deepEqual(data.actions, { pending: 2, leaveConflicts: 2, outstandingInvoices: 2 });
  const pending = await request('/appointments?attention=pending', admin);
  assert.deepEqual(pending.data.map((a) => a.appointmentTime), ['09:00', '14:00']);
  const leave = await request('/appointments?attention=leave&limit=1&page=2', admin);
  assert.equal(leave.count, 2);
  assert.equal(leave.data[0].appointmentTime, '12:00');
  const invoices = await request('/invoices?attention=outstanding', admin);
  assert.deepEqual(invoices.data.map((inv) => inv.invoiceNumber).sort(), ['TEST-0', 'TEST-1']);
  const stats = (await request('/appointments/stats', admin)).data;
  assert.equal(stats.todayCount, 3);
  assert.equal(stats.totalAppointments, 7);
  assert.equal(stats.newPatientsThisMonth, 1);
});

test('next visit and dentist schedule honor clinic time, legacy dates, status, assignment and payment state', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const empty = (await request('/dashboard/patient', patient)).data;
  assert.equal(empty.nextVisit, null);
  await Appointment.insertMany([
    visit('2026-07-02', '09:00', 'pending'),
    visit('2026-07-01', '09:00', 'confirmed', { downPayment: { status: 'paid' } }),
    visit('2026-07-01T08:00:00Z', '08:30', 'pending', { downPayment: { status: 'pending', snapToken: randomUUID() } }),
    visit('2026-07-01', '08:00', 'cancelled'),
    visit('2026-07-01', '07:00', 'completed'),
    visit('2026-07-01', '00:24', 'confirmed'),
    visit('2026-07-01', '06:00', 'pending', { patientId: otherPatient._id, dentistId: otherDentist._id }),
  ]);
  const { data } = await request(`/dashboard/patient?patientId=${otherPatient._id}`, patient);
  assert.equal(data.today, '2026-07-01');
  assert.deepEqual([data.totalCount, data.upcomingCount, data.completedCount], [6, 3, 1]);
  assert.equal(data.nextVisit.appointmentTime, '08:30');
  assert.equal(data.nextVisit.canPayDp, true);
  assert.equal(data.nextVisit.downPayment.snapToken, undefined);
  assert.equal(data.upcoming[1].canPayDp, false);
  assert.equal(data.nextVisit.dentistId.name, dentist.name);
  const depositPath = `/payments/appointment/${data.nextVisit._id}/dp`;
  assert.equal((await request(depositPath, patient)).data.canPayDp, true);
  assert.equal((await request(depositPath, dentist)).data.canPayDp, false);
  const schedule = (await request(`/dashboard/dentist?dentistId=${otherDentist._id}`, dentist)).data;
  assert.deepEqual(schedule.appointments.map((a) => a.appointmentTime), ['00:24', '07:00', '08:00', '08:30', '09:00']);
  assert.equal(schedule.appointments[0].patientId.name, patient.name);
  assert.equal(schedule.appointments[0].downPayment, undefined);
  process.env.NODE_ENV = 'production';
  try {
    assert.equal((await request('/dashboard/patient', patient)).data.nextVisit.canPayDp, false);
    assert.equal((await request(depositPath, patient)).data.canPayDp, false);
  } finally {
    process.env.NODE_ENV = 'test';
  }
});

test('dashboard roles, attention filters and appointment detail/action IDs are checked by the server', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const appointment = await Appointment.create(visit('2026-07-01', '09:00', 'pending'));
  const path = `/appointments/${appointment._id}`;
  await request('/dashboard/admin', null, 401);
  await request('/dashboard/admin', dentist, 403);
  await request('/dashboard/admin', patient, 403);
  await request('/dashboard/patient', dentist, 403);
  await request('/dashboard/dentist', patient, 403);
  await request('/appointments?attention=leave', dentist, 403);
  await request('/invoices?attention=outstanding', patient, 403);
  await request(path, patient);
  await request(path, dentist);
  for (const user of [otherPatient, otherDentist]) {
    await request(path, user, 403);
    await request(`${path}/status`, user, 403, { status: 'confirmed' });
    await request(`/payments/appointment/${appointment._id}/dp`, user, 403);
  }
  await request(`${path}/odontogram`, otherDentist, 403, { odontogram: [] });
  await request(`/appointments/patient/${patient._id}/odontogram`, otherDentist, 403);
});

test('invoice and chart shortcuts cannot expose another dentist’s visit for the same patient', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const [assigned, other] = await Appointment.insertMany([
    visit('2026-06-25', '09:00', 'completed', { odontogram: [{ fdi: '11' }] }),
    visit('2026-06-26', '09:00', 'completed', { dentistId: otherDentist._id, odontogram: [{ fdi: '12' }] }),
  ]);
  await Invoice.insertMany([assigned, other].map((row, i) => ({
    invoiceNumber: 'TEST-' + i, appointmentId: row._id, dentistId: row.dentistId, patientId: patient._id,
  })));
  const chartPath = `/appointments/patient/${patient._id}/odontogram`;
  assert.equal((await request(chartPath, dentist)).data.odontogram[0].fdi, '11');
  assert.equal((await request(chartPath, patient)).data.odontogram[0].fdi, '12');
  const invoicePath = `/invoices?appointmentId=${other._id}`;
  assert.equal((await request(invoicePath, patient)).count, 1);
  assert.equal((await request(invoicePath, otherPatient)).count, 0);
  assert.equal((await request(invoicePath, dentist)).count, 0);
  assert.equal((await request(invoicePath, otherDentist)).count, 1);
  await request('/invoices?appointmentId=invalid', dentist, 400);
});
