#!/usr/bin/env node
/* 第 93 批：TaCZ 枪包 → tacz-web-bundle/1 离线构建器
 *   用法: node tools/tacz/build-bundle.mjs --pack <tacz_default_gun 目录> --out <bundle.json> [--guns m4a1,ak47] [--report <轻量报告.json>]
 *   资源许可：TaCZ 官方默认包 assets 为 CC BY-NC-ND 4.0；生成的 bundle 仅用于本机 dist-local 构建，禁止提交公开仓库。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function arg(name, def) { const i = process.argv.indexOf('--' + name); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def; }
const PACK = arg('pack', process.env.TACZ_PACK || '');
const OUT = arg('out', 'dist-local/tacz-default.bundle.json');
const REPORT = arg('report', '');
const GUNS_ARG = arg('guns', process.env.TACZ_GUNS || 'm4a1');
const DEFAULTS = arg('defaults', '');
const ATT_PER_SLOT = Math.max(0, Math.min(6, parseInt(arg('attachments', '3'), 10) || 3));
if (!PACK) { console.error('缺少 --pack <TaCZ 枪包目录>（或环境变量 TACZ_PACK）'); process.exit(2); }
const PACK_DIR = path.resolve(PACK);
if (!fs.existsSync(PACK_DIR)) { console.error('枪包目录不存在:', PACK_DIR); process.exit(2); }

// 在沙箱中加载共享核心（UBJSON 解析/归一化逻辑与浏览器运行时完全一致）
const coreSrc = fs.readFileSync(path.join(ROOT, 'src/g8_tacz_core.js'), 'utf8');
const sandbox = { G: {}, window: {}, console, TextDecoder, Uint8Array, Map, Set, Math, JSON, Date, String, Number, Array, Object, Error };
vm.createContext(sandbox);
vm.runInContext(coreSrc, sandbox);
const CORE = sandbox.G.TaczCore;
if (!CORE) { console.error('无法加载 TaczCore'); process.exit(2); }

const readText = (p) => fs.readFileSync(p, 'utf8');
function walk(dir, base, out) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, ent.name), rel = base ? base + '/' + ent.name : ent.name;
    if (ent.isDirectory()) walk(fp, rel, out);
    else out.set(rel, fp);
  }
  return out;
}
const files = walk(PACK_DIR, '', new Map());
function findRel(suffix) { const want = suffix.replace(/^\/+/, ''); if (files.has(want)) return files.get(want); for (const [rel, fp] of files) { if (rel.endsWith('/' + want) || rel === want) return fp; } return null; }
function nsPath(ns, kind) { // data/<ns>/... 或 assets/<ns>/...
  const c = kind.replace('{ns}', ns);
  return findRel(c);
}
function parsePakJSON(fp, warnings) {
  if (!fp) return null;
  const r = CORE.parseJSON(readText(fp));
  if (!r.ok) { if (warnings) warnings.push(path.basename(fp) + ': ' + r.error); return null; }
  return r.value;
}
const dataUrl = (fp, mime) => 'data:' + mime + ';base64,' + fs.readFileSync(fp).toString('base64');
function refParts(ref) { const r = CORE.splitRef(ref || 'tacz:'); return { ns: r.ns || 'tacz', path: r.path || '' }; }
function refPath(ref, kind) {
  if (!ref || typeof ref !== 'string') return null;
  const r = refParts(ref), rp = r.path;
  const kinds = {
    geo: ['assets/{ns}/geo_models/{path}.json'], tex: ['assets/{ns}/textures/{path}.png'],
    gunDisplay: ['assets/{ns}/display/guns/{path}.json', 'assets/{ns}/display/{path}.json'],
    gunData: ['data/{ns}/data/guns/{path}.json'],
    attDisplay: ['assets/{ns}/display/attachments/{path}.json', 'assets/{ns}/display/{path}.json'],
    attData: ['data/{ns}/data/attachments/{path}.json'],
    anim: ['assets/{ns}/animations/{path}.animation.json', 'assets/{ns}/animations/{path}.json']
  };
  for (const k of (kinds[kind] || [])) { const fp = findRel(k.replace('{ns}', r.ns).replace('{path}', rp)); if (fp) return fp; }
  return null;
}
function soundFile(ref) {
  const r = refParts(ref); if (!r.path) return null;
  for (const c of ['assets/' + r.ns + '/tacz_sounds/' + r.path + '.ogg', 'assets/' + r.ns + '/tacz_sounds/' + r.path + '.wav', 'assets/' + r.ns + '/sounds/' + r.path + '.ogg']) {
    const fp = findRel(c); if (fp) return fp;
  }
  return null;
}
function sharedAnimFile(ref, isDefault) {
  const r = refParts(ref); const rp = isDefault ? r.path.replace(/_default$/, '') + '_default' : r.path;
  const cands = [];
  if (DEFAULTS) cands.push(path.join(DEFAULTS, rp + '.animation.json'), path.join(DEFAULTS, path.basename(rp) + '.animation.json'));
  const fp = findRel('assets/' + r.ns + '/animations/' + rp + '.animation.json') || findRel('assets/' + r.ns + '/animations/' + rp + '.json');
  if (fp) return fp;
  for (const c of cands) if (fs.existsSync(c)) return c;
  return null;
}
function gltfAnimFile(ref) {
  const r = refParts(ref); if (!r.path) return null;
  return findRel('assets/' + r.ns + '/animations/' + r.path + '.gltf') || findRel('assets/' + r.ns + '/animations/' + r.path + '.glb');
}
function indexGunFile(id) {
  const direct = findRel('data/tacz/index/guns/' + id + '.json'); if (direct) return direct;
  for (const [rel, fp] of files) if (new RegExp('(^|/)data/[^/]+/index/guns/' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.json$').test(rel)) return fp;
  return null;
}
function nsOf(fp) { const m = /(?:^|[\\/])data[\\/]([^\\/]+)[\\/]index[\\/]guns[\\/]/.exec(fp || ''); return m ? m[1] : 'tacz'; }
const bundle = { format: CORE.FORMAT, source: { pack: path.basename(PACK_DIR), builtAt: new Date().toISOString(), license: 'TaCZ gun-pack assets: local use only; verify each pack license', gltfAnimations: [], unresolvedSounds: [] }, guns: {}, events: {}, soundData: {}, attachments: {}, warnings: [] };
// 同一音效/附件在多把枪、多个事件中大量复用：JSON 用引用去重，运行时注册时再水合，避免手机端解析超大重复 Base64。
const soundRef = (du) => { const h = createHash('sha1').update(du).digest('hex'); bundle.soundData[h] = du; return { $sound: h }; };
let guns = GUNS_ARG.split(',').map(s => s.trim()).filter(Boolean);
if (GUNS_ARG === 'all') guns = [...files.keys()].map(rel => /(?:^|\/)data\/[^/]+\/index\/guns\/([^/]+)\.json$/.exec(rel)).filter(Boolean).map(m => m[1]).sort();
for (const id of guns) {
  const warnings = [];
  try {
    const idxP = indexGunFile(id), NS = nsOf(idxP);
    const idx = parsePakJSON(idxP, warnings) || {};
    const dispP = refPath(idx.display || (NS + ':' + id + '_display'), 'gunDisplay');
    const dataP = refPath(idx.data || (NS + ':' + id + '_data'), 'gunData');
    const display = parsePakJSON(dispP, warnings); const data = parsePakJSON(dataP, warnings);
    if (!display) { bundle.warnings.push(id + ': 缺少 display'); continue; }
    // 模型 + 贴图（主模型/LOD）
    const resolveRefPath = (ref, kind) => refPath(ref, kind);
    const modelP = resolveRefPath(display.model, 'geo');
    const geoRaw = parsePakJSON(modelP, warnings);
    const model = geoRaw ? CORE.normalizeGeometry(geoRaw, { warnings }) : null;
    if (!model) { bundle.warnings.push(id + ': 模型缺失/无法解析'); continue; }
    const texP = resolveRefPath(display.texture, 'tex');
    const texture = texP ? dataUrl(texP, 'image/png') : '';
    let lod = null;
    if (display.lod && display.lod.model) {
      const lp = resolveRefPath(display.lod.model, 'geo'); const lr = parsePakJSON(lp, warnings);
      if (lr) { const lm = CORE.normalizeGeometry(lr, { warnings }); const ltp = display.lod.texture ? resolveRefPath(display.lod.texture, 'tex') : null; lod = { model: lm, texture: ltp ? dataUrl(ltp, 'image/png') : texture }; }
    }
    // 动画（枪自身 + 共享默认动画合并）
    const clips = {}; const animWarnings = [];
    const animPaths = [];
    if (display.animation) {
      const ap = sharedAnimFile(display.animation, false);
      if (ap) animPaths.push(ap);
      else { const gp = gltfAnimFile(display.animation); if (gp) { bundle.source.gltfAnimations.push(id + ':' + display.animation); warnings.push('glTF 动画暂未支持：' + display.animation); } }
    }
    if (display.use_default_animation) { const ap = sharedAnimFile(NS + ':' + String(display.use_default_animation), true); if (ap && !animPaths.includes(ap)) animPaths.push(ap); }
    for (const ap of animPaths) {
      const raw = parsePakJSON(ap, warnings); if (!raw) continue;
      const norm = CORE.normalizeAnimations(raw, { warnings: animWarnings });
      for (const cn of Object.keys(norm.clips)) if (!clips[cn]) clips[cn] = norm.clips[cn];
    }
    // 音效：display.sounds + 动画事件 sound_effects
    const sounds = {};
    for (const [k, v] of Object.entries(display.sounds || {})) {
      const fp = soundFile(v); if (fp) sounds[k] = [soundRef(dataUrl(fp, 'audio/ogg'))];
      else if (!bundle.source.unresolvedSounds.includes(v)) bundle.source.unresolvedSounds.push(v);
    }
    const events = {}; let eventWarned = 0;
    for (const ap of animPaths) {
      const raw = parsePakJSON(ap, warnings); if (!raw || !raw.animations) continue;
      for (const cn of Object.keys(raw.animations || {})) {
        const se = raw.animations[cn] && raw.animations[cn].sound_effects; if (!se) continue;
        for (const tk of Object.keys(se)) {
          const arr = Array.isArray(se[tk]) ? se[tk] : [se[tk]];
          for (const e of arr) {
            const ef = e && typeof e === 'object' ? e.effect : e; if (typeof ef !== 'string' || !ef) continue;
            if (events[ef] || bundle.events[ef]) continue;
            const fp = soundFile(ef);
            if (fp) { const du = dataUrl(fp, 'audio/ogg'); events[ef] = [soundRef(du)]; bundle.events[ef] = events[ef]; }
            else { if (!bundle.source.unresolvedSounds.includes(ef)) bundle.source.unresolvedSounds.push(ef); if (eventWarned++ < 4) warnings.push(id + ': 事件音效引用无对应 ogg（已忽略）: ' + ef); }
          }
        }
      }
    }
    // 配件（按 index type 归类；限制每槽数量控制 bundle 体积；只附加当前游戏改造可用的瞄具类）
    const attachments = {};
    const allow = Array.isArray(data && data.allow_attachment_types) ? data.allow_attachment_types : [];
    const AT_PREFER = String(arg('att-prefer', process.env.TACZ_ATT_PREFER || 'scope_acog_ta31,scope_standard_8x,sight_rmr_dot,muzzle_silencer_phantom_s1,muzzle_silencer_socom_rc1,muzzle_silencer_knight_qd,grip_vertical_ranger,grip_cobra,grip_cqr,extended_mag_1,extended_mag_2,laser_compact,laser_lopro,laser_ngal,oem_stock_tactical,oem_stock_heavy')).split(',').map(s => s.trim()).filter(Boolean);
    const typeToKind = (t, aid) => ({ scope: 'scope', sight: 'scope', muzzle: 'muzzle', grip: 'grip', stock: 'stock', laser: 'laser', extended_mag: 'extended_mag', mag_extended: 'extended_mag', mag_standard: 'extended_mag' })[t] || (/^scope|^sight/.test(aid) ? 'scope' : /^muzzle/.test(aid) ? 'muzzle' : /^grip/.test(aid) ? 'grip' : /^stock/.test(aid) ? 'stock' : /laser/.test(aid) ? 'laser' : /extended_mag/.test(aid) ? 'extended_mag' : '');
    const attIdxDir = path.join(PACK_DIR, 'data', NS, 'index', 'attachments');
    if (ATT_PER_SLOT > 0 && fs.existsSync(attIdxDir)) {
      const attFiles = fs.readdirSync(attIdxDir).filter(f => f.endsWith('.json'));
      const prefRank = (f) => { const i = AT_PREFER.indexOf(f.replace(/\.json$/, '')); return i < 0 ? 999 + f.charCodeAt(0) : i; };
      const attIds = attFiles.sort((a, b) => prefRank(a) - prefRank(b));
      for (const af of attIds) {
        const aid = af.replace(/\.json$/, '');
        const idxP = path.join(attIdxDir, af); const ai = parsePakJSON(idxP, warnings); if (!ai) continue;
        const kind = typeToKind(ai.type || '', aid); if (!kind) continue;
        if (allow.length && !allow.includes(kind)) continue;
        if (!attachments[kind]) attachments[kind] = [];
        if (attachments[kind].length >= ATT_PER_SLOT) continue;
        const adDisp = parsePakJSON(refPath(ai.display || (NS + ':' + aid + '_display'), 'attDisplay'), warnings); if (!adDisp) continue;
        const amP = resolveRefPath(adDisp.model, 'geo'); const ar = parsePakJSON(amP, warnings); const am = ar ? CORE.normalizeGeometry(ar, { warnings }) : null;
        const atP = resolveRefPath(adDisp.texture, 'tex');
        const aref = NS + ':' + aid;
        if (!bundle.attachments[aref]) bundle.attachments[aref] = { id: aid, name: aid, slot: kind, display: adDisp, data: parsePakJSON(refPath(ai.data || (NS + ':' + aid + '_data'), 'attData'), warnings) || null, model: am, texture: atP ? dataUrl(atP, 'image/png') : '', sounds: (() => { const out = {}; for (const [sk, sr] of Object.entries(adDisp.sounds || {})) { const sf = soundFile(sr); if (sf) out[sk] = soundRef(dataUrl(sf, 'audio/ogg')); else if (!bundle.source.unresolvedSounds.includes(sr)) bundle.source.unresolvedSounds.push(sr); } return out; })() };
        attachments[kind].push({ $attachment: aref });
      }
    }
    const gunName = (idx.name || id).replace(/^tacz\.gun\./, '').replace(/\.name$/, '');
    bundle.guns[id] = { id, name: gunName, type: idx.type || '', index: idx, display, data, model, texture, lod, anim: { clips, warnings: animWarnings }, sounds, events, attachments, luaScript: display.state_machine || '', warnings };
    const st = { bones: model.bones.length, cubes: model.bones.reduce((a, b) => a + b.cubes.length, 0), clips: Object.keys(clips).length, sounds: Object.keys(sounds).length, events: Object.keys(events).length, att: Object.fromEntries(Object.entries(attachments).map(([k, v]) => [k, v.length])) };
    console.log('[bundle] ' + id + ' →', JSON.stringify(st));
  } catch (e) { bundle.warnings.push(id + ': ' + String(e && e.stack || e)); console.error('[bundle] ' + id + ' 失败:', e.message); }
}
if (!Object.keys(bundle.guns).length) { console.error('未生成任何枪械数据'); process.exit(1); }
bundle.source.convertedGuns = Object.keys(bundle.guns).length;
bundle.source.bedrockGuns = Object.values(bundle.guns).filter(g => Object.keys(g.anim && g.anim.clips || {}).length > 0).length;
bundle.source.gunsWithSounds = Object.values(bundle.guns).filter(g => Object.keys(g.sounds || {}).length > 0).length;
const outPath = path.isAbsolute(OUT) ? OUT : path.join(ROOT, OUT);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(bundle));
const stat = fs.statSync(outPath);
if (REPORT) {
  const reportPath = path.isAbsolute(REPORT) ? REPORT : path.join(ROOT, REPORT);
  const rows = Object.values(bundle.guns).map(g => ({ id: g.id, name: g.name, bones: g.model.bones.length, cubes: g.model.bones.reduce((a, b) => a + b.cubes.length, 0), clips: Object.keys(g.anim && g.anim.clips || {}).length, sounds: Object.keys(g.sounds || {}).length, events: Object.keys(g.events || {}).length, attachments: Object.values(g.attachments || {}).reduce((a, x) => a + x.length, 0), warnings: g.warnings || [] }));
  const report = { generatedAt: new Date().toISOString(), source: bundle.source, bundleBytes: stat.size, guns: rows, warnings: bundle.warnings };
  fs.mkdirSync(path.dirname(reportPath), { recursive: true }); fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
  console.log('[bundle] report', reportPath, 'gltf=' + bundle.source.gltfAnimations.length, 'unresolvedSounds=' + bundle.source.unresolvedSounds.length);
}
console.log('[bundle] written', outPath, (stat.size / 1024 / 1024).toFixed(2) + ' MB', 'guns=' + Object.keys(bundle.guns).length, 'warnings=' + bundle.warnings.length);
