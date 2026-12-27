// 第 93 批：TaCZ 核心（宽容 JSON / Bedrock 几何归一 / 动画采样 / 校验 / CLI bundle 构建）单测
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function loadCore() {
  const sandbox = { G: {}, window: {}, console, TextDecoder, Uint8Array, Map, Set, Math, JSON, Date, String, Number, Array, Object, Error };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/g8_tacz_core.js'), 'utf8'), sandbox);
  return sandbox.G.TaczCore;
}
const C = loadCore();

test('parseJSON：去 // 与 /* */ 注释、尾逗号、字符串内保留原样', () => {
  const r = C.parseJSON(`{
    // 行注释
    "a": 1, /* 块注释 */ "b": "http://x//y", "c": [1, 2, 3,],
  }`);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { a: 1, b: 'http://x//y', c: [1, 2, 3] });
  assert.equal(C.parseJSON('{ bad').ok, false);
});

test('normalizeGeometry：1.12 骨骼/立方体/逐面 UV 与 1.16 min/max 归一', () => {
  const raw = { format_version: '1.12.0', 'minecraft:geometry': [{ description: { texture_width: 128, texture_height: 64, identifier: 'demo' }, bones: [
    { name: 'root', pivot: [0, 0, 0] },
    { name: 'body', parent: 'root', pivot: [0, 8, 0], cubes: [{ origin: [0, 0, 0], size: [2, 4, 6], uv: { north: { uv: [0, 0], uv_size: [2, 4] } } }] }
  ] }] };
  const g = C.normalizeGeometry(raw, { warnings: [] });
  assert.equal(g.texW, 128); assert.equal(g.texH, 64); assert.equal(g.bones.length, 2);
  assert.equal(g.bones[1].parent, 'root'); assert.equal(g.bones[1].cubes[0].size[2], 6);
  const raw2 = { minecraft: { geometry: [] } };
  assert.equal(C.normalizeGeometry(raw2, {}), null);
});

test('normalizeAnimations：数组/时间映射/pre-post 关键帧、sound_effects 事件与 Molang 降级', () => {
  const raw = { format_version: '1.8.0', animations: {
    idle: { loop: true, bones: { root: { position: { '0.0': [0, 0, 0], '1.0': { pre: [0, 0, 0], post: [1, 2, 3] } }, rotation: { '0.0': ['query.foo', 0, 0], '0.5': [0, 90, 0] } } }, sound_effects: { '0.5': { effect: 'tacz:demo/step' } } },
    shoot: { bones: {}, sound_effects: {} }
  } };
  const n = C.normalizeAnimations(raw, { warnings: [] });
  const clip = n.clips.idle;
  assert.ok(clip); assert.equal(clip.loop, true); assert.ok(clip.length >= 1);
  const pos = clip.bones.root.position; assert.equal(pos.length, 2); assert.deepEqual(Array.from(pos[1].v), [1, 2, 3]);
  assert.equal(clip.events.length, 1); assert.equal(clip.events[0].effect, 'tacz:demo/step');
  assert.deepEqual(Array.from(C.sampleClip(clip, 0.5).bones.root.position), [0.5, 1, 1.5]);
  // 线性旋转插值（度）
  assert.ok(Math.abs(C.sampleClip(clip, 0.25).bones.root.rotation[1] - 45) < 1e-6);
});

test('validateGun：缺失模型报错、缺音效/缺贴图/未执行 Lua 给出警告', () => {
  const v0 = C.validateGun({ id: 'x' }); assert.equal(v0.ok, false); assert.ok(v0.errors.length >= 1);
  const v1 = C.validateGun({ id: 'x', model: { bones: [{}] }, texture: 'data:', anim: { clips: { idle: { length: 1, bones: {} } } }, sounds: { shoot: ['data:'] }, luaScript: 'tacz:x_sm' });
  assert.equal(v1.ok, true); assert.ok(v1.warnings.some(w => /Lua/.test(w)));
});

test('CLI tools/tacz/build-bundle.mjs：合成官方格式枪包 → tacz-web-bundle/1（几何/动画/音效事件/校验）', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tacz_pack_'));
  const pack = path.join(tmp, 'demo_gun');
  const wr = (rel, content) => { const p = path.join(pack, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, typeof content === 'string' || Buffer.isBuffer(content) ? content : JSON.stringify(content)); };
  wr('data/tacz/index/guns/demo_gun.json', { name: 'demo', display: 'tacz:demo_gun_display', data: 'tacz:demo_gun_data', type: 'rifle' });
  wr('data/tacz/data/guns/demo_gun_data.json', { rpm: 600, ammo_amount: 30, allow_attachment_types: ['scope'] });
  wr('assets/tacz/display/guns/demo_gun_display.json', { model: 'tacz:gun/demo_geo', texture: 'tacz:gun/uv/demo', animation: 'tacz:demo', use_default_animation: 'rifle', sounds: { shoot: 'tacz:demo/demo_shoot', shoot_3p: 'tacz:demo/demo_shoot_3p' } });
  wr('assets/tacz/geo_models/gun/demo_geo.json', { format_version: '1.12.0', 'minecraft:geometry': [{ description: { texture_width: 32, texture_height: 32 }, bones: [{ name: 'root', pivot: [0, 0, 0] }, { name: 'body', pivot: [0, 8, 0], cubes: [{ origin: [0, 0, 0], size: [2, 3, 12], uv: { north: { uv: [0, 0], uv_size: [2, 3] } } }] }] }] });
  wr('assets/tacz/textures/gun/uv/demo.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  wr('assets/tacz/animations/demo.animation.json', { format_version: '1.8.0', animations: { static_idle: { loop: true, bones: { root: { rotation: { '0.0': [0, 0, 0] } } } }, shoot: { bones: { root: { rotation: { '0.0': [0, 0, 0], '0.1': [-10, 0, 0] } } }, sound_effects: { '0.0': { effect: 'tacz:demo/demo_fire' } } } } });
  wr('assets/tacz/tacz_sounds/demo/demo_shoot.ogg', Buffer.from('OggSfake1'));
  wr('assets/tacz/tacz_sounds/demo/demo_shoot_3p.ogg', Buffer.from('OggSfake2'));
  wr('assets/tacz/tacz_sounds/demo/demo_fire.ogg', Buffer.from('OggSfake3'));
  const out = path.join(tmp, 'out.bundle.json');
  execFileSync(process.execPath, [path.join(ROOT, 'tools/tacz/build-bundle.mjs'), '--pack', pack, '--guns', 'demo_gun', '--out', out], { stdio: 'pipe' });
  const b = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(b.format, 'tacz-web-bundle/1');
  const g = b.guns.demo_gun; assert.ok(g);
  assert.equal(g.model.bones.length, 2);
  assert.equal(g.anim.clips.loop === undefined, true);
  assert.equal(g.anim.clips.static_idle.loop, true);
  assert.equal(g.sounds.shoot.length, 1); assert.ok(g.sounds.shoot[0].$sound);
  assert.ok(b.soundData[g.sounds.shoot[0].$sound].startsWith('data:audio/ogg;base64,'));
  assert.ok(g.events['tacz:demo/demo_fire'] && g.events['tacz:demo/demo_fire'][0].$sound);
  assert.ok(b.soundData[g.events['tacz:demo/demo_fire'][0].$sound].startsWith('data:audio/ogg'));
  // 同一事件的枪级与包级引用必须共享同一个声音池键，不能重复存 Base64。
  assert.equal(g.events['tacz:demo/demo_fire'][0].$sound, b.events['tacz:demo/demo_fire'][0].$sound);
  assert.equal(C.validateGun(g).ok, true);
  fs.rmSync(tmp, { recursive: true, force: true });
});
