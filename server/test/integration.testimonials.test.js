const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { connectTestDB, dropTestDB, disconnectTestDB } = require('./testHelpers');
const Appointment = require('../models/Appointment');
const Service = require('../models/Service');
const Testimonial = require('../models/Testimonial');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');

let server;
let baseUrl;

test.before(async () => {
  try {
    await connectTestDB();
  } catch (err) {
    if (process.env.CI) throw err;
    return;
  }
  await Testimonial.init();
  server = require('../server').listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}/api/testimonials`;
});

test.beforeEach(async () => {
  if (server) await dropTestDB();
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await disconnectTestDB();
});

const createUser = (name, role) => User.create({
  name,
  role,
  email: `${name}@example.test`,
  password: 'test-password-123',
});

const createVisits = async () => {
  const [patient, otherPatient, dentist, service] = await Promise.all([
    createUser('patient', 'patient'),
    createUser('other-patient', 'patient'),
    createUser('dentist', 'dentist'),
    Service.create({ title: 'Pemeriksaan', description: 'Layanan test' }),
  ]);
  const common = {
    dentistId: dentist._id,
    serviceId: service._id,
    appointmentDate: new Date('2025-01-15T00:00:00Z'),
    diagnosis: 'Catatan fiktif',
  };
  const [completed, pending, other] = await Appointment.insertMany([
    { ...common, patientId: patient._id, appointmentTime: '09:00', status: 'completed' },
    { ...common, patientId: patient._id, appointmentTime: '10:00', status: 'pending' },
    { ...common, patientId: otherPatient._id, appointmentTime: '11:00', status: 'completed' },
  ]);
  return { patient, completed, pending, other };
};

const request = async (path, { user, method = 'GET', body } = {}) => {
  const headers = {};
  if (user) headers.Cookie = `dc_access=${generateToken(user._id, user.role)}`;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, {
    method, headers, body: body && JSON.stringify(body),
  });
  return { status: response.status, json: await response.json() };
};

const review = { rating: 5, message: 'Proses booking mudah.' };

test('a testimonial linked to a visit requires a completed visit owned by the patient', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const { patient, completed, pending, other } = await createVisits();

  const eligible = await request('/eligible-appointments', { user: patient });
  assert.equal(eligible.status, 200);
  assert.deepEqual(eligible.json.data.map((visit) => visit._id), [String(completed._id)]);
  assert.equal(eligible.json.data[0].diagnosis, undefined);

  const submit = (appointmentId, user) => request('', { method: 'POST', user, body: { ...review, appointmentId } });
  assert.equal((await submit(completed._id)).status, 401);
  assert.equal((await submit(pending._id, patient)).status, 404);
  assert.equal((await submit(other._id, patient)).status, 404);
  assert.equal((await submit(completed._id, patient)).status, 201);
  const after = await request('/eligible-appointments', { user: patient });
  assert.deepEqual(after.json.data, []);
});

test('a patient with no visits can submit a general testimonial for moderation', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const [patient, dentist, admin] = await Promise.all([
    createUser('new-patient', 'patient'),
    createUser('dentist', 'dentist'),
    createUser('admin', 'admin'),
  ]);
  const submit = (user, body = review) => request('', { user, method: 'POST', body });
  assert.equal((await submit(undefined)).status, 401);
  assert.equal((await submit(dentist)).status, 403);
  assert.equal((await submit(patient, { ...review, appointmentId: 'invalid' })).status, 400);

  const before = await request('/my-testimonials', { user: patient });
  assert.equal(before.json.canSubmitGeneral, true);
  assert.deepEqual((await request('/eligible-appointments', { user: patient })).json.data, []);

  const created = await submit(patient);
  assert.equal(created.status, 201);
  assert.equal(created.json.data.isApproved, false);
  assert.equal(created.json.data.appointmentId, undefined);

  const after = await request('/my-testimonials', { user: patient });
  assert.equal(after.json.canSubmitGeneral, false);
  assert.deepEqual(after.json.data.map((item) => item._id), [created.json.data._id]);
  assert.deepEqual((await request('')).json.data, []);

  const path = `/${created.json.data._id}/approve`;
  assert.equal((await request(path, { user: admin, method: 'PUT' })).status, 200);
  const approved = (await request('')).json.data[0];
  assert.equal(approved.verifiedVisit, false);
  assert.equal(approved.patientId, undefined);
  assert.equal(approved.appointmentId, undefined);
});

test('each patient can keep one general testimonial, including existing unlinked reviews', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const patient = await createUser('patient', 'patient');
  const submit = () => request('', { user: patient, method: 'POST', body: review });
  const results = await Promise.all([submit(), submit()]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409]);
  const created = results.find(({ status }) => status === 201).json.data;
  assert.equal(await Testimonial.countDocuments({ patientId: patient._id }), 1);

  // A patient may retract a pending review and submit a replacement.
  assert.equal((await request(`/${created._id}`, { user: patient, method: 'DELETE' })).status, 200);
  assert.equal((await request('/my-testimonials', { user: patient })).json.canSubmitGeneral, true);

  await Testimonial.create({ ...review, patientId: patient._id, patientName: patient.name });
  assert.equal((await request('/my-testimonials', { user: patient })).json.canSubmitGeneral, false);
  assert.equal((await submit()).status, 409);
});

test('simultaneous reviews of one visit create one testimonial before moderation', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const { patient, completed } = await createVisits();
  const options = { method: 'POST', user: patient, body: { ...review, appointmentId: completed._id } };
  const responses = await Promise.all([request('', options), request('', options)]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
  assert.equal(await Testimonial.countDocuments({ appointmentId: completed._id }), 1);
  const publicList = await request('');
  assert.deepEqual(publicList.json.data, []);
});

test('cookie-authenticated admin can moderate reviews while the public sees only approved content and verification', async (t) => {
  if (!server) return t.skip('MongoDB unavailable');
  const { patient, completed } = await createVisits();
  const admin = await createUser('admin', 'admin');
  const verified = await Testimonial.create({
    ...review, patientName: patient.name, patientId: patient._id, appointmentId: completed._id,
  });
  const legacy = await Testimonial.create({ ...review, patientName: 'Pasien Fiktif', isApproved: true });

  assert.equal((await request('/admin', { user: patient })).status, 403);
  const adminList = await request('/admin', { user: admin });
  assert.equal(adminList.status, 200);
  assert.equal(adminList.json.data.length, 2);
  const pending = await request('/admin?status=pending&limit=1', { user: admin });
  assert.equal(pending.json.count, 1);
  assert.equal(pending.json.data[0]._id, String(verified._id));
  const older = await request('/admin?limit=1&page=2', { user: admin });
  assert.equal(older.json.page, 2);
  assert.equal(older.json.totalPages, 2);
  assert.equal(older.json.data[0]._id, String(verified._id));
  assert.equal((await request(`/${verified._id}/approve`, { user: admin, method: 'PUT', body: { isApproved: true } })).status, 200);

  const result = await request('');
  const byId = Object.fromEntries(result.json.data.map((item) => [item._id, item]));
  assert.equal(byId[verified._id].verifiedVisit, true);
  assert.equal(byId[verified._id].patientId, undefined);
  assert.equal(byId[verified._id].appointmentId, undefined);
  assert.equal(byId[legacy._id].verifiedVisit, false);
});
