#!/usr/bin/env node
/* 第 93 批：TaCZ 枪包 → tacz-web-bundle/1 离线构建器
 *   用法: node tools/tacz/build-bundle.mjs --pack <tacz_default_gun 目录> --out <bundle.json> [--guns m4a1,ak47]
 *   资源许可：TaCZ 官方默认包 assets 为 CC BY-NC-ND 4.0；生成的 bundle 仅用于本机 dist-local 构建，禁止提交公开仓库。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function arg(name, def) { const i = process.argv.indexOf('--' + name); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def; }
const PACK = arg('pack', process.env.TACZ_PACK || '');
const OUT = arg('out', 'dist-local/tacz-default.bundle.json');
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
function soundFile(ref) {
  if (typeof ref !== 'string' || !ref.startsWith('tacz:')) return null;
  const rp = ref.slice(5);
  for (const c of ['assets/tacz/tacz_sounds/' + rp + '.ogg', 'assets/tacz/tacz_sounds/' + rp + '.wav', 'assets/tacz/sounds/' + rp + '.ogg']) {
    const fp = findRel(c); if (fp) return fp;
  }
  return null;
}
function sharedAnimFile(ns, pathNoExt) {
  const cands = [];
  if (DEFAULTS) cands.push(path.join(DEFAULTS, pathNoExt + '.animation.json'), path.join(DEFAULTS, path.basename(pathNoExt) + '.animation.json'));
  const fp = findRel('assets/' + ns + '/animations/' + pathNoExt + '.animation.json') || findRel('assets/' + ns + '/animations/' + pathNoExt + '.json');
  if (fp) return fp;
  for (const c of cands) if (fs.existsSync(c)) return c;
  return null;
}

const bundle = { format: CORE.FORMAT, source: { pack: path.basename(PACK_DIR), builtAt: new Date().toISOString(), license: 'TaCZ default pack assets: CC BY-NC-ND 4.0 (local use only)' }, guns: {}, events: {}, warnings: [] };
const guns = GUNS_ARG.split(',').map(s => s.trim()).filter(Boolean);
for (const id of guns) {
  const warnings = [];
  try {
    const idx = parsePakJSON(findRel('data/tacz/index/guns/' + id + '.json'), warnings) || {};
    const dispP = findRel('assets/tacz/display/guns/' + id + '_display.json');
    const dataP = findRel('data/tacz/data/guns/' + id + '_data.json');
    const display = parsePakJSON(dispP, warnings); const data = parsePakJSON(dataP, warnings);
    if (!display) { bundle.warnings.push(id + ': 缺少 display'); continue; }
    // 模型 + 贴图（主模型/LOD）
    const resolveRefPath = (ref, kind) => { // tacz:gun/m4a1_geo → assets/tacz/geo_models/gun/m4a1_geo.json
      if (!ref || typeof ref !== 'string') return null;
      const rp = ref.startsWith('tacz:') ? ref.slice(5) : ref;
      if (kind === 'geo') return findRel('assets/tacz/geo_models/' + rp + '.json');
      if (kind === 'tex') return findRel('assets/tacz/textures/' + rp + '.png');
      return null;
    };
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
    if (display.animation) { const rp = display.animation.startsWith('tacz:') ? display.animation.slice(5) : display.animation; const ap = sharedAnimFile('tacz', rp); if (ap) animPaths.push(ap); }
    if (display.use_default_animation) { const rp = String(display.use_default_animation).replace(/_default$/, '') + '_default'; const ap = sharedAnimFile('tacz', rp); if (ap && !animPaths.includes(ap)) animPaths.push(ap); }
    for (const ap of animPaths) {
      const raw = parsePakJSON(ap, warnings); if (!raw) continue;
      const norm = CORE.normalizeAnimations(raw, { warnings: animWarnings });
      for (const cn of Object.keys(norm.clips)) if (!clips[cn]) clips[cn] = norm.clips[cn];
    }
    // 音效：display.sounds + 动画事件 sound_effects
    const sounds = {};
    for (const [k, v] of Object.entries(display.sounds || {})) {
      const fp = soundFile(v); if (fp) sounds[k] = [dataUrl(fp, 'audio/ogg')];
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
            if (fp) { const du = dataUrl(fp, 'audio/ogg'); events[ef] = [du]; bundle.events[ef] = [du]; }
            else if (eventWarned++ < 4) { warnings.push(id + ': 事件音效引用无对应 ogg（已忽略）: ' + ef); }
          }
        }
      }
    }
    // 配件（按 index type 归类；限制每槽数量控制 bundle 体积；只附加当前游戏改造可用的瞄具类）
    const attachments = {};
    const allow = Array.isArray(data && data.allow_attachment_types) ? data.allow_attachment_types : [];
    const AT_PREFER = String(arg('att-prefer', process.env.TACZ_ATT_PREFER || 'scope_acog_ta31,scope_standard_8x,sight_rmr_dot,muzzle_silencer_phantom_s1,muzzle_silencer_socom_rc1,muzzle_silencer_knight_qd,grip_vertical_ranger,grip_cobra,grip_cqr,extended_mag_1,extended_mag_2,laser_compact,laser_lopro,laser_ngal,oem_stock_tactical,oem_stock_heavy')).split(',').map(s => s.trim()).filter(Boolean);
    const typeToKind = (t) => ({ scope: 'scope', sight: 'scope', muzzle: 'muzzle', grip: 'grip', stock: 'stock', laser: 'laser', extended_mag: 'extended_mag', mag_extended: 'extended_mag', mag_standard: 'extended_mag' })[t] || '';
    const attIdxDir = path.join(PACK_DIR, 'data/tacz/index/attachments');
    if (ATT_PER_SLOT > 0 && fs.existsSync(attIdxDir)) {
      const attFiles = fs.readdirSync(attIdxDir).filter(f => f.endsWith('.json'));
      const prefRank = (f) => { const i = AT_PREFER.indexOf(f.replace(/\.json$/, '')); return i < 0 ? 999 + f.charCodeAt(0) : i; };
      const attIds = attFiles.sort((a, b) => prefRank(a) - prefRank(b));
      for (const af of attIds) {
        const aid = af.replace(/\.json$/, '');
        const idxP = path.join(attIdxDir, af); const ai = parsePakJSON(idxP, warnings); if (!ai) continue;
        const kind = typeToKind(ai.type || ''); if (!kind) continue;
        if (allow.length && !allow.includes(kind)) continue;
        if (!attachments[kind]) attachments[kind] = [];
        if (attachments[kind].length >= ATT_PER_SLOT) continue;
        const adDisp = parsePakJSON(findRel('assets/tacz/display/attachments/' + aid + '_display.json'), warnings); if (!adDisp) continue;
        const amP = resolveRefPath(adDisp.model, 'geo'); const ar = parsePakJSON(amP, warnings); const am = ar ? CORE.normalizeGeometry(ar, { warnings }) : null;
        const atP = resolveRefPath(adDisp.texture, 'tex');
        attachments[kind].push({ id: aid, name: aid, slot: kind, display: adDisp, data: parsePakJSON(findRel('data/tacz/data/attachments/' + aid + '_data.json'), warnings) || null, model: am, texture: atP ? dataUrl(atP, 'image/png') : '' });
      }
    }
    const gunName = (idx.name || id).replace(/^tacz\.gun\./, '').replace(/\.name$/, '');
    bundle.guns[id] = { id, name: gunName, type: idx.type || '', index: idx, display, data, model, texture, lod, anim: { clips, warnings: animWarnings }, sounds, events, attachments, luaScript: display.state_machine || '', warnings };
    const st = { bones: model.bones.length, cubes: model.bones.reduce((a, b) => a + b.cubes.length, 0), clips: Object.keys(clips).length, sounds: Object.keys(sounds).length, events: Object.keys(events).length, att: Object.fromEntries(Object.entries(attachments).map(([k, v]) => [k, v.length])) };
    console.log('[bundle] ' + id + ' →', JSON.stringify(st));
  } catch (e) { bundle.warnings.push(id + ': ' + String(e && e.stack || e)); console.error('[bundle] ' + id + ' 失败:', e.message); }
}
if (!Object.keys(bundle.guns).length) { console.error('未生成任何枪械数据'); process.exit(1); }
const outPath = path.isAbsolute(OUT) ? OUT : path.join(ROOT, OUT);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(bundle));
const stat = fs.statSync(outPath);
console.log('[bundle] written', outPath, (stat.size / 1024 / 1024).toFixed(2) + ' MB', 'guns=' + Object.keys(bundle.guns).length, 'warnings=' + bundle.warnings.length);
