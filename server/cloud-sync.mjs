#!/usr/bin/env node
/* ============================================================
 * 《使命行动》持久化云存档中转服务（零依赖 Node.js）
 * - 仅保存客户端已用 AES-GCM 加密的账号记录，不接触明文密码 / 明文存档
 * - 文件原子写入：DATA_DIR/<topic>.json
 * - API：
 *   GET  /api/health
 *   GET  /api/records/:topic   -> 200 record | 404
 *   PUT  /api/records/:topic   -> body: account record JSON (<= 2 MiB)
 * - 环境变量：PORT(8787) HOST(0.0.0.0) DATA_DIR(./data) RATE_MAX(120/min)
 * ============================================================ */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MAX_BODY = 2 * 1024 * 1024;
const TOPIC_RE = /^[A-Za-z0-9_-]{8,80}$/;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store'
};

function send(res, code, obj, extra) {
  const body = JSON.stringify(obj);
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) }, CORS, extra || {}));
  res.end(body);
}
function clientIp(req) { return String((req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown'); }

export function createCloudServer(opts = {}) {
  const dataDir = path.resolve(opts.dataDir || process.env.DATA_DIR || path.join(__dirname, 'data'));
  fs.mkdirSync(dataDir, { recursive: true });
  const rateMax = Math.max(10, parseInt(opts.rateMax || process.env.RATE_MAX || '120', 10) || 120);
  const buckets = new Map();
  const allow = (ip, isWrite) => {
    const now = Date.now(); const win = 60 * 1000;
    let a = buckets.get(ip); if (!a) { a = []; buckets.set(ip, a); }
    while (a.length && now - a[0] > win) a.shift();
    if (a.length >= rateMax) return false;
    if (isWrite && a.filter(t => t.write).length >= Math.max(10, Math.floor(rateMax / 3))) return false;
    a.push({ t: now, write: !!isWrite });
    if (buckets.size > 5000) buckets.clear();
    return true;
  };
  const readRecord = async topic => {
    try { const txt = await fs.promises.readFile(path.join(dataDir, topic + '.json'), 'utf8'); return JSON.parse(txt); }
    catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  };
  const writeRecord = async (topic, rec) => {
    const file = path.join(dataDir, topic + '.json');
    const tmp = path.join(dataDir, '.' + topic + '.' + process.pid + '.' + Date.now() + '.tmp');
    await fs.promises.writeFile(tmp, JSON.stringify(rec), 'utf8');
    await fs.promises.rename(tmp, file);
  };
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return; }
      const u = new URL(req.url || '/', 'http://localhost');
      const pathname = u.pathname;
      if (req.method === 'GET' && (pathname === '/api/health' || pathname === '/health')) return send(res, 200, { ok: true, service: 'mission-action-cloud-sync', version: 1, time: Date.now() });
      if (pathname === '/' && req.method === 'GET') { res.writeHead(200, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, CORS)); res.end('mission-action cloud-sync server\nGET /api/records/:topic\nPUT /api/records/:topic\n'); return; }
      const m = pathname.match(/^\/api\/records\/([^/]+)$/);
      if (!m) return send(res, 404, { ok: false, error: 'not_found' });
      const topic = decodeURIComponent(m[1]);
      if (!TOPIC_RE.test(topic)) return send(res, 400, { ok: false, error: 'invalid_topic' });
      if (!allow(clientIp(req), req.method === 'PUT')) return send(res, 429, { ok: false, error: 'rate_limited' });
      if (req.method === 'GET') {
        const rec = await readRecord(topic);
        if (!rec) return send(res, 404, { ok: false, error: 'record_not_found' });
        return send(res, 200, rec);
      }
      if (req.method === 'PUT') {
        let size = 0; const chunks = [];
        for await (const ch of req) { size += ch.length; if (size > MAX_BODY) { req.destroy(); return send(res, 413, { ok: false, error: 'payload_too_large' }); } chunks.push(ch); }
        let rec;
        try { rec = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch (e) { return send(res, 400, { ok: false, error: 'invalid_json' }); }
        if (!rec || typeof rec !== 'object' || !rec.u || !rec.saltPw || !rec.wrappedPw || !rec.data || typeof rec.data !== 'object') return send(res, 400, { ok: false, error: 'invalid_record' });
        // 记录加服务器写入时间（客户端只读业务字段；兼容直接 JSON record）
        const out = Object.assign({}, rec, { _serverUpdatedAt: Date.now() });
        await writeRecord(topic, out);
        return send(res, 200, { ok: true, topic, updatedAt: out._serverUpdatedAt, bytes: Buffer.byteLength(JSON.stringify(out)) });
      }
      return send(res, 405, { ok: false, error: 'method_not_allowed' });
    } catch (e) {
      try { send(res, 500, { ok: false, error: 'internal_error', message: String(e.message || e) }); } catch (e2) { }
    }
  });
  server.dataDir = dataDir;
  return server;
}

export function startCloudServer(opts = {}) {
  const rawPort = opts.port != null ? opts.port : (process.env.PORT != null ? process.env.PORT : 8787);
  const port = Number.isFinite(parseInt(rawPort, 10)) ? parseInt(rawPort, 10) : 8787;
  const host = opts.host || process.env.HOST || '0.0.0.0';
  const server = createCloudServer(opts);
  return new Promise(resolve => server.listen(port, host, () => resolve({ server, port: server.address().port, host, dataDir: server.dataDir })));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  startCloudServer().then(({ server, port, host, dataDir }) => {
    console.log('[cloud-sync] listening http://' + host + ':' + port + '  data=' + dataDir);
  }).catch(e => { console.error('[cloud-sync] failed', e); process.exit(1); });
}
