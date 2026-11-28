const test = require('node:test');
const assert = require('node:assert/strict');
const { connectTestDB, dropTestDB, disconnectTestDB } = require('./testHelpers');
const { createMidtransSignature } = require('../utils/payment');
const User = require('../models/User');
const Service = require('../models/Service');
const Appointment = require('../models/Appointment');
const Invoice = require('../models/Invoice');
const generateToken = require('../utils/generateToken');

let server;
let baseUrl;
let dbReady = false;
const SERVER_KEY = 'test-server-key-1234567890';

test.before(async () => {
  process.env.MIDTRANS_SERVER_KEY = SERVER_KEY;
  process.env.MIDTRANS_CLIENT_KEY = 'test-client-key';
  process.env.MIDTRANS_IS_PRODUCTION = 'false';
  try {
    await connectTestDB();
    dbReady = true;
  } catch (err) {
    if (process.env.CI) throw err;
    dbReady = false;
    return;
  }
  await Invoice.init();
  const app = require('../server');
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await disconnectTestDB();
});

test.beforeEach(async () => {
  if (!dbReady) return;
  await dropTestDB();
});

const skipIfNoDb = (t) => {
  if (!dbReady) {
    t.skip('MongoDB unavailable');
    return true;
  }
  return false;
};

// Helper: seed a patient, dentist, service, and a pending appointment with an
// order id, matching the shape the webhook expects.
async function seedAppointmentWithDp(orderId) {
  const patient = await User.create({
    name: 'Pasien Webhook',
    email: `patient_${Date.now()}@test.com`,
    password: 'password123',
    role: 'patient',
  });
  const dentist = await User.create({
    name: 'Dokter Webhook',
    email: `dentist_${Date.now()}@test.com`,
    password: 'password123',
    role: 'dentist',
  });
  const service = await Service.create({
    title: 'Pemeriksaan',
    description: 'Test service',
    priceRange: { min: 100000, max: 200000 },
    duration: 30,
  });
  const appointment = await Appointment.create({
    patientId: patient._id,
    dentistId: dentist._id,
    serviceId: service._id,
    appointmentDate: new Date('2026-07-01T09:00:00.000Z'),
    appointmentTime: '09:00',
    status: 'confirmed',
    downPayment: {
      amount: 30000,
      status: 'pending',
      orderId,
      provider: 'midtrans',
    },
  });
  return appointment;
}

function buildNotification(appt, overrides = {}) {
  const payload = {
    order_id: appt.downPayment.orderId,
    status_code: '200',
    gross_amount: String(appt.downPayment.amount),
    transaction_status: 'settlement',
    fraud_status: 'accept',
    transaction_id: `Tx-${appt.downPayment.orderId}`,
    signature_key: '',
  };
  payload.signature_key = createMidtransSignature({
    orderId: payload.order_id,
    statusCode: payload.status_code,
    grossAmount: payload.gross_amount,
    serverKey: SERVER_KEY,
  });
  // Keep the valid signature unless a test explicitly overrides it (e.g. to
  // simulate a tampered notification).
  return { ...payload, ...overrides };
}

const stubStatusApi = (t, appointment, getStatus) => {
  const localFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (url, options) => {
    if (String(url).startsWith(baseUrl)) return localFetch(url, options);
    assert.equal(String(url), `https://api.sandbox.midtrans.com/v2/${appointment.downPayment.orderId}/status`);
    return getStatus();
  });
};

const sendNotification = (payload) => fetch(`${baseUrl}/api/payments/notification`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
});

const invoiceRequest = (path, actor, role, method, body) => fetch(`${baseUrl}/api/invoices${path}`, {
  method,
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${generateToken(actor, role)}`,
  },
  body: JSON.stringify(body),
});

test('webhook marks a settlement as paid', async (t) => {
  if (skipIfNoDb(t)) return;
  const appt = await seedAppointmentWithDp(`DP-${Date.now()}`);
  const payload = buildNotification(appt);
  stubStatusApi(t, appt, () => Response.json(payload));

  const res = await fetch(`${baseUrl}/api/payments/notification`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);

  const updated = await Appointment.findById(appt._id);
  assert.equal(updated.downPayment.status, 'paid');
  assert.ok(updated.downPayment.paidAt);
});

test('webhook retries later if Midtrans cannot confirm the state', async (t) => {
  if (skipIfNoDb(t)) return;
  const appt = await seedAppointmentWithDp('DP-provider-unavailable');
  stubStatusApi(t, appt, () => new Response(null, { status: 503 }));

  assert.equal((await sendNotification(buildNotification(appt))).status, 503);
  const updated = await Appointment.findById(appt._id);
  assert.equal(updated.downPayment.status, 'pending');
});

test('repeat and delayed notifications apply only the current Midtrans amount to an invoice', async (t) => {
  if (skipIfNoDb(t)) return;
  const appt = await seedAppointmentWithDp('DP-delayed-notifications');
  const inv = await Invoice.create({
    invoiceNumber: 'INV-TEST-0001',
    appointmentId: appt._id,
    patientId: appt.patientId,
    dentistId: appt.dentistId,
    total: 100000,
    amountPaid: 20000,
    paymentStatus: 'partial',
    paymentMethod: 'Tunai',
  });
  const settled = buildNotification(appt);
  let providerState = settled;
  stubStatusApi(t, appt, () => Response.json(providerState));

  assert.equal((await sendNotification(settled)).status, 200);
  const paid = await Appointment.findById(appt._id);
  assert.equal(paid.downPayment.status, 'paid');

  const delayedPending = buildNotification(appt, { transaction_status: 'pending' });
  const receipts = await Promise.all([
    sendNotification(settled),
    sendNotification(delayedPending),
  ]);
  assert.deepEqual(receipts.map(({ status }) => status), [200, 200]);
  const afterPending = await Appointment.findById(appt._id);
  assert.equal(afterPending.downPayment.status, 'paid');
  assert.equal(afterPending.downPayment.paidAt.getTime(), paid.downPayment.paidAt.getTime());
  assert.equal((await Invoice.findById(inv._id)).amountPaid, 50000);

  providerState = { ...settled, transaction_status: 'partial_refund', refund_amount: '12000.00' };
  assert.equal((await sendNotification(providerState)).status, 200);
  assert.equal((await sendNotification(settled)).status, 200);

  const refunded = await Appointment.findById(appt._id);
  const invoiceAfterRefund = await Invoice.findById(inv._id);
  assert.equal(refunded.downPayment.status, 'partially_refunded');
  assert.equal(refunded.downPayment.refundedAmount, 12000);
  assert.equal(invoiceAfterRefund.amountPaid, 38000);
  assert.equal(invoiceAfterRefund.downPaymentApplied, 18000);
  assert.equal(invoiceAfterRefund.paymentMethod, 'Tunai');
});

test('an invoice created after a partial refund applies the remaining deposit', async (t) => {
  if (skipIfNoDb(t)) return;
  const appt = await seedAppointmentWithDp('DP-refunded-before-invoice');
  const provider = buildNotification(appt, { transaction_status: 'partial_refund', refund_amount: '12000.00' });
  stubStatusApi(t, appt, () => Response.json(provider));
  assert.equal((await sendNotification(provider)).status, 200);

  const token = generateToken(appt.dentistId, 'dentist');
  const response = await fetch(`${baseUrl}/api/invoices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ appointmentId: appt._id }),
  });
  assert.equal(response.status, 201);
  const { data } = await response.json();
  assert.equal(data.amountPaid, 18000);
  assert.equal(data.downPaymentApplied, 18000);
  assert.equal(data.paymentStatus, 'partial');
});

test('concurrent invoice creation stores only one invoice per visit', async (t) => {
  if (skipIfNoDb(t)) return;
  const appt = await seedAppointmentWithDp('DP-invoice-race');
  const create = () => invoiceRequest('', appt.dentistId, 'dentist', 'POST', { appointmentId: appt._id });

  const responses = await Promise.all([create(), create()]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
  assert.equal(await Invoice.countDocuments({ appointmentId: appt._id }), 1);
});

test('a stale admin payment form cannot apply the amount from before a refund', async (t) => {
  if (skipIfNoDb(t)) return;
  const appt = await seedAppointmentWithDp('DP-open-invoice-form');
  const admin = await User.create({
    name: 'Admin Test', email: 'admin@example.test', password: 'test-password-123', role: 'admin',
  });
  const settlement = buildNotification(appt);
  let provider = settlement;
  stubStatusApi(t, appt, () => Response.json(provider));
  assert.equal((await sendNotification(settlement)).status, 200);

  const response = await invoiceRequest('', appt.dentistId, 'dentist', 'POST', { appointmentId: appt._id });
  assert.equal(response.status, 201);
  const { data: openedInvoice } = await response.json();

  provider = { ...settlement, transaction_status: 'partial_refund', refund_amount: '12000.00' };
  assert.equal((await sendNotification(provider)).status, 200);

  const path = `/${openedInvoice._id}/payment`;
  const stale = await invoiceRequest(path, admin._id, 'admin', 'PUT', {
    amountPaid: openedInvoice.amountPaid,
    expectedDownPaymentRevision: openedInvoice.downPaymentRevision,
    paymentMethod: 'Transfer',
  });
  assert.equal(stale.status, 409);
  const current = await Invoice.findById(openedInvoice._id);
  assert.equal(current.amountPaid, 18000);

  const fresh = await invoiceRequest(path, admin._id, 'admin', 'PUT', {
    expectedDownPaymentRevision: current.downPaymentRevision,
    paymentMethod: 'Transfer',
  });
  assert.equal(fresh.status, 200);
  assert.equal((await fresh.json()).data.amountPaid, 18000);
});

test('webhook rejects an invalid signature', async (t) => {
  if (skipIfNoDb(t)) return;
  const appt = await seedAppointmentWithDp(`DP-${Date.now()}-bad`);
  const payload = buildNotification(appt, { signature_key: 'invalid' });

  const res = await fetch(`${baseUrl}/api/payments/notification`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  assert.equal(res.status, 401);
});

test('webhook rejects an unknown order id', async (t) => {
  if (skipIfNoDb(t)) return;
  const payload = buildNotification(
    { downPayment: { orderId: `DP-unknown-${Date.now()}`, amount: 30000 } },
    { status_code: '200' }
  );
  // Recompute signature for the unknown order.
  payload.signature_key = createMidtransSignature({
    orderId: payload.order_id,
    statusCode: '200',
    grossAmount: '30000',
    serverKey: SERVER_KEY,
  });

  const res = await fetch(`${baseUrl}/api/payments/notification`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  assert.equal(res.status, 404);
});
