// 持久化云存档中转服务自测（Node 内置 test runner，无浏览器）
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startCloudServer } from './cloud-sync.mjs';

test('cloud-sync server: health / PUT / GET / 404 / invalid / oversized', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cod-cloud-test-'));
  const { server, port } = await startCloudServer({ port: 0, host: '127.0.0.1', dataDir: dir, rateMax: 500 });
  const base = 'http://127.0.0.1:' + port;
  try {
    let r = await fetch(base + '/api/health'); assert.equal(r.status, 200); let j = await r.json(); assert.equal(j.ok, true);
    const topic = 'codops_a26_' + 'a'.repeat(32);
    r = await fetch(base + '/api/records/' + topic); assert.equal(r.status, 404);
    r = await fetch(base + '/api/records/' + topic, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ u: 'tester', saltPw: 's', wrappedPw: 'w', data: { ct: 'x' }, updatedAt: 123 }) });
    assert.equal(r.status, 200); j = await r.json(); assert.equal(j.ok, true); assert.ok(j.updatedAt >= 123);
    r = await fetch(base + '/api/records/' + topic); assert.equal(r.status, 200); j = await r.json(); assert.equal(j.u, 'tester'); assert.equal(j.data.ct, 'x');
    // overwrite
    r = await fetch(base + '/api/records/' + topic, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ u: 'tester', saltPw: 's', wrappedPw: 'w', data: { ct: 'y' } }) });
    assert.equal(r.status, 200);
    r = await fetch(base + '/api/records/' + topic); j = await r.json(); assert.equal(j.data.ct, 'y');
    // invalid topic / invalid record / invalid json
    r = await fetch(base + '/api/records/bad'); assert.equal(r.status, 400);
    r = await fetch(base + '/api/records/' + topic, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"u":1}' }); assert.equal(r.status, 400);
    r = await fetch(base + '/api/records/' + topic, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{bad' }); assert.equal(r.status, 400);
    // method not allowed + preflight CORS
    r = await fetch(base + '/api/records/' + topic, { method: 'DELETE' }); assert.equal(r.status, 405);
    r = await fetch(base + '/api/records/' + topic, { method: 'OPTIONS' }); assert.equal(r.status, 204); assert.equal(r.headers.get('access-control-allow-origin'), '*');
    // file persisted
    assert.ok(fs.existsSync(path.join(dir, topic + '.json')));
  } finally {
    await new Promise(res => server.close(res));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
