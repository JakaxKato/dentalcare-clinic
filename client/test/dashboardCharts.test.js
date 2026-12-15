import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let vite;
let VisitChart;
let ServiceChart;

const asText = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

before(async () => {
  vite = await createServer({
    configFile: false,
    envFile: false,
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  ({ VisitChart, ServiceChart } = await vite.ssrLoadModule('/src/pages/admin/DashboardCharts.jsx'));
});

after(async () => { await vite?.close(); });

test('month-to-date on the first day renders both totals and a readable daily table', () => {
  const trend = [{ date: '2026-01-01', scheduled: 5, completed: 2 }];
  const html = renderToStaticMarkup(createElement(VisitChart, { trend }));
  assert.doesNotMatch(html, /NaN|Infinity/);
  assert.match(asText(html), /Terjadwal 5 Selesai 2/);
  assert.match(asText(html), /Tanggal Terjadwal Selesai 1 Jan 5 2/);
});

test('daily detail retains zero days and distinguishes the completed subset', () => {
  const trend = [
    { date: '2026-03-31', scheduled: 5, completed: 3 },
    { date: '2026-04-01', scheduled: 0, completed: 0 },
    { date: '2026-04-02', scheduled: 3, completed: 1 },
  ];
  const html = renderToStaticMarkup(createElement(VisitChart, { trend }));
  assert.match(asText(html), /1 Apr 0 0/);
  assert.match(asText(html), /Terjadwal 8 Selesai 4/);
});

test('empty series show a message and service bars include counts in text', () => {
  const trend = [{ date: '2026-01-01', scheduled: 0, completed: 0 }];
  assert.match(renderToStaticMarkup(createElement(VisitChart, { trend })), /Belum ada janji temu/);
  assert.match(renderToStaticMarkup(createElement(ServiceChart, { services: [] })), /Belum ada layanan/);
  const services = [{ serviceId: 't1', title: 'Scaling', count: 12 }];
  const html = renderToStaticMarkup(createElement(ServiceChart, { services }));
  assert.match(asText(html), /Scaling 12/);
});
