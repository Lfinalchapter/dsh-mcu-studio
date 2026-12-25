import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { API_BASE, API_PATHS, createWebHandler } from '../lib/routes.js';
import { McuStudioService } from '../lib/service.js';
import { FakeAdapter, fakeEnvironment } from './helpers.js';

test('web route handlers speak JSON, enforce methods, and survive malformed bodies', async (t) => {
  const service = new McuStudioService({
    config: { idleReleaseSeconds: 0 },
    discoverEnvironmentImpl: async () => fakeEnvironment(),
    adapterFactory: (options) => new FakeAdapter(options),
  });
  await service.init();
  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
    if (pathname === API_PATHS[0]) return createWebHandler(service, API_PATHS[0])(request, response);
    if (pathname === API_PATHS[2]) return createWebHandler(service, API_PATHS[2])(request, response);
    if (pathname === API_PATHS[4]) return createWebHandler(service, API_PATHS[4])(request, response);
    response.writeHead(404, { 'content-type': 'application/json' });
    response.end('{"ok":false,"error":{"code":"NOT_FOUND","message":"接口不存在。"}}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await service.dispose();
  });
  const base = `http://127.0.0.1:${server.address().port}${API_BASE}`;

  const initial = await fetch(`${base}/state?after=0`);
  assert.equal(initial.status, 200);
  assert.match(initial.headers.get('content-type'), /application\/json/);
  assert.equal(initial.headers.get('cache-control'), 'no-store');
  const body = await initial.json();
  assert.equal(body.ok, true);
  assert.equal(body.state.environment.ready, true);
  assert.ok(Array.isArray(body.events));

  const wrongMethod = await fetch(`${base}/connect`);
  assert.equal(wrongMethod.status, 405);
  const wrongBody = await wrongMethod.json();
  assert.equal(wrongBody.ok, false);
  assert.equal(wrongBody.error.code, 'METHOD_NOT_ALLOWED');

  const badJson = await fetch(`${base}/connect`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{oops',
  });
  assert.equal(badJson.status, 400);
  assert.equal((await badJson.json()).error.code, 'INVALID_JSON');

  const upload = await fetch(`${base}/images`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'app.bin', base64: Buffer.from([1, 2, 3]).toString('base64') }),
  });
  assert.equal(upload.status, 200);
  const uploaded = await upload.json();
  assert.equal(uploaded.image.requiresBaseAddress, true);

  const connected = await fetch(`${base}/connect`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ targetConfig: 'fake', speedKHz: 1000 }),
  });
  assert.equal(connected.status, 200);
  assert.equal((await connected.json()).state.connection.status, 'ready');

  const stateAgain = await (await fetch(`${base}/state?after=${body.lastSeq}`)).json();
  assert.ok(stateAgain.events.every((event) => event.seq > body.lastSeq));
  assert.ok(stateAgain.events.length > 0);
});
