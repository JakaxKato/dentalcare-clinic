import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let vite;
let api;
let appointmentService;

before(async () => {
  vite = await createServer({
    configFile: false,
    envFile: false,
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  api = (await vite.ssrLoadModule('/src/services/api.js')).default;
  ({ appointmentService } = await vite.ssrLoadModule('/src/services/index.js'));
});

after(async () => {
  await vite?.close();
});

const mockResponse = (t, data, checkRequest = () => {}) => {
  const previousAdapter = api.defaults.adapter;
  api.defaults.adapter = async (config) => {
    assert.equal(config.url, '/appointments/my-appointments');
    checkRequest(config);
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
  t.after(() => { api.defaults.adapter = previousAdapter; });
};

test('dashboard receives an array of appointments it can filter', async (t) => {
  const row = { _id: 'visit-1', status: 'confirmed' };
  mockResponse(t, { success: true, data: [row], page: 1, count: 1, totalPages: 1 });

  const appointments = await appointmentService.mine();
  assert.deepEqual(appointments.filter((visit) => visit.status === 'confirmed'), [row]);
});

test('appointment history keeps pagination metadata and forwards filters', async (t) => {
  const page = {
    success: true,
    data: [{ _id: 'visit-2', status: 'completed' }],
    page: 2,
    totalPages: 3,
    count: 41,
  };
  mockResponse(t, page, ({ params }) => {
    assert.deepEqual(params, { page: 2, status: 'completed' });
  });
  assert.deepEqual(await appointmentService.minePaged({ page: 2, status: 'completed' }), page);
});

test('the appointment request rejects a response without appointment data', async (t) => {
  mockResponse(t, '<html>Unexpected response</html>');
  await assert.rejects(appointmentService.mine(), /respons riwayat appointment tidak valid/i);
});
