const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash, randomBytes } = require('node:crypto');
const { connectTestDB, dropTestDB, disconnectTestDB } = require('./testHelpers');
const User = require('../models/User');

// Build the Express app and start it on an ephemeral port. Starting at the
// top of the file means every test shares one server instance; each test
// cleans its own data via dropTestDB. If MongoDB is unreachable (e.g. local
// dev without a running Mongo), we skip so the suite does not hang.
let server;
let baseUrl;
let dbReady = false;

test.before(async () => {
  try {
    await connectTestDB();
    dbReady = true;
  } catch (err) {
    if (process.env.CI) throw err;
    dbReady = false;
    return;
  }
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

test('register creates a patient and sets an auth cookie', async (t) => {
  if (skipIfNoDb(t)) return;
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Pasien',
      email: 'pasien@test.com',
      password: 'password123',
    }),
  });

  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.user.name, 'Test Pasien');
  // Cookie set on registration.
  const setCookie = res.headers.get('set-cookie') || '';
  assert.match(setCookie, /dc_access=/);
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
});

test('login returns the user and a cookie', async (t) => {
  if (skipIfNoDb(t)) return;
  const { email, password } = await createUser();

  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.user.email, email);
  assert.match(res.headers.get('set-cookie') || '', /dc_access=/);
});

test('me requires authentication', async (t) => {
  if (skipIfNoDb(t)) return;
  const res = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(res.status, 401);
});

test('me returns the current user when authenticated', async (t) => {
  if (skipIfNoDb(t)) return;
  const cookie = await loginCookie();

  const res = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: cookie },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.ok(body.data.email);

  const appointments = await fetch(`${baseUrl}/api/appointments/my-appointments`, {
    headers: { Cookie: cookie },
  });
  assert.equal(appointments.status, 200);
  assert.equal(appointments.headers.get('cache-control'), 'private, no-store');
});

test('a reset token supplied in the request body can reset the password once', async (t) => {
  if (skipIfNoDb(t)) return;
  const token = randomBytes(32).toString('hex');
  const user = await User.create({
    name: 'Pasien Reset',
    email: 'reset@example.test',
    password: 'test-original-password',
    resetPasswordTokenHash: createHash('sha256').update(token).digest('hex'),
    resetPasswordExpires: new Date(Date.now() + 60_000),
  });
  const reset = (password) => fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password }),
  });
  const passwords = ['test-new-password-one', 'test-new-password-two'];
  const responses = await Promise.all(passwords.map(reset));
  assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 400]);

  const winner = responses.findIndex(({ status }) => status === 200);
  const stored = await User.findById(user._id).select('+password +resetPasswordTokenHash');
  assert.equal(stored.resetPasswordTokenHash, undefined);
  assert.equal(await stored.matchPassword(passwords[winner]), true);
});

async function createUser() {
  const email = `user_${Date.now()}@test.com`;
  const password = 'password123';
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'User Test', email, password }),
  });
  assert.equal(res.status, 201);
  return { email, password };
}

async function loginCookie() {
  const { email, password } = await createUser();
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = res.headers.get('set-cookie');
  return setCookie.split(';')[0];
}
