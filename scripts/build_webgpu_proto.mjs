#!/usr/bin/env node
// v96 M5：构建独立 WebGPU 最小真实原型（单个本地 HTML；不含任何 TaCZ 原始资源入库/公开构建）
// 用法：node scripts/build_webgpu_proto.mjs [--bundle .tacz-cache/bundles/v96-selected.bundle.json] [--gun m4a1] [--out dist-local/mission-action-webgpu-proto.html]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 && args[i + 1] ? args[i + 1] : def; };
const bundlePath = path.resolve(ROOT, opt('bundle', '.tacz-cache/bundles/v96-selected.bundle.json'));
const gunId = opt('gun', 'm4a1');
const outPath = path.resolve(ROOT, opt('out', 'dist-local/mission-action-webgpu-proto.html'));
if (!fs.existsSync(bundlePath)) { console.error('[webgpu-proto] 缺少 TaCZ bundle：' + bundlePath + '（需先在本地生成，不入库）'); process.exit(2); }
const full = JSON.parse(fs.readFileSync(bundlePath, 'utf8'));
const gdef = full.guns && full.guns[gunId];
if (!gdef) { console.error('[webgpu-proto] bundle 内没有枪械 ' + gunId); process.exit(2); }
const subset = { format: full.format || 'tacz-web-bundle/1', source: { pack: (full.source && full.source.pack) || 'tacz', subset: gunId }, guns: { [gunId]: gdef } };
const subsetJson = JSON.stringify(subset);
const coreSrc = fs.readFileSync(path.join(ROOT, 'src/g8_tacz_core.js'), 'utf8');
const entry = path.join(ROOT, 'src/webgpu_proto/entry.js');
const banner = 'const __TACZ_CORE_JSON__ = ' + JSON.stringify(coreSrc) + ';\n';
const res = await build({ entryPoints: [entry], bundle: true, format: 'esm', target: ['es2022'], minify: true, write: false, legalComments: 'none', banner: { js: banner }, logLevel: 'silent' });
const app = res.outputFiles[0].text;
const tpl = fs.readFileSync(path.join(ROOT, 'src/webgpu_proto/index.template.html'), 'utf8');
const html = tpl.replace('__TACZ_CORE_JSON__', () => JSON.stringify(coreSrc)).replace('__TACZ_SUBSET_JSON__', () => subsetJson.replace(/</g, '\\u003c')).replace('__WEBGPU_APP__', () => app.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, html);
console.log('[webgpu-proto] OK ' + outPath + ' (' + fs.statSync(outPath).size + ' bytes) · gun=' + gunId + ' · app=' + app.length + ' chars · three=' + JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/three/package.json'), 'utf8')).version);
