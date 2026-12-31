// 第 149 批（v94.55）：① 二次元角色头发摆动（hairG 独立毛束组，大厅+局内随移动/风轻摆）；② 角色贴图高清细腻化（桌面 64²/手机 32²，布纹/皮革/金属/皮肤色阶）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests/screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1600))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：第 149 批接入（hairSway 毛束组 + updateOperatorHair + 大厅/局内调用 + opTexN 高清贴图 + 线性过滤 + menuOnly 保留头部）',
  /hairSway/.test(HTML) && /o\.material === hairM/.test(HTML)
  && /G\.updateOperatorHair = function \(group, dt, speed\)/.test(HTML)
  && /G\.updateOperatorHair\(o\.g, dt,/.test(HTML)
  && /G\.updateOperatorHair\(pm, dt,/.test(HTML)
  && /G\.updateOperatorHair\(a\.mesh, dt,/.test(HTML)
  && /function opTexN\(\)/.test(HTML) && /\(_PIX_TOUCH \|\| lowQ\) \? 32 : 64/.test(HTML)
  && /tex\.magFilter = THREE\.LinearFilter; tex\.minFilter = THREE\.LinearMipmapLinearFilter/.test(HTML)
  && /skipGroups: \[parts\.head\]/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game;
      const animeIdx = G.OUTFITS.findIndex(o => o.anime);
      const tacIdx = G.OUTFITS.findIndex(o => !o.anime);
      const op = G.buildOperator({ gender: 'female', outfit: animeIdx, weapon: 'm4a1', menuOnly: true, seed: 3 });
      const hs = op.userData.hair;
      const head = op.userData.parts && op.userData.parts.head;
      const countMeshes = (o) => { let n = 0; o.traverse(x => { if (x.isMesh) n++; }); return n; };
      out.hair = {
        has: !!(hs && hs.grp), name: hs && hs.grp && hs.grp.name, parentHead: !!(hs && hs.grp && head && hs.grp.parent === head),
        children: hs && hs.grp ? hs.grp.children.length : -1, allMesh: hs && hs.grp ? hs.grp.children.every(c => c.isMesh) : false,
        hairMeshN: hs && hs.grp ? countMeshes(hs.grp) : 0, headMeshN: head ? countMeshes(head) : 0,
        blinkOk: !!(op.userData.blink && op.userData.blink.head && op.userData.blink.openM && op.userData.blink.closedM),
        totalMeshN: countMeshes(op)
      };
      let maxIdle = 0, maxRun = 0;
      if (hs && hs.grp) {
        hs.grp.rotation.set(0, 0, 0);
        for (let i = 0; i < 80; i++) { G.updateOperatorHair(op, 0.03, 0); maxIdle = Math.max(maxIdle, Math.abs(hs.grp.rotation.x), Math.abs(hs.grp.rotation.z)); }
        for (let i = 0; i < 80; i++) { G.updateOperatorHair(op, 0.03, 6.5); maxRun = Math.max(maxRun, Math.abs(hs.grp.rotation.x), Math.abs(hs.grp.rotation.z)); }
      }
      const r1x = hs && hs.grp ? hs.grp.rotation.x : 0, r1z = hs && hs.grp ? hs.grp.rotation.z : 0;
      if (hs) { hs.phase = 0; hs.t = 0; }
      const ret0 = G.updateOperatorHair(op, 0, 0), r2x = hs && hs.grp ? hs.grp.rotation.x : 0;
      if (hs) hs.t = 0;
      const retRun = G.updateOperatorHair(op, 0, 6.5), r3x = hs && hs.grp ? hs.grp.rotation.x : 0;
      out.sway = {
        maxIdle: +maxIdle.toFixed(4), maxRun: +maxRun.toFixed(4), runStronger: maxRun > maxIdle * 1.4,
        changedBySpeed: Math.abs(r3x - r2x) > 0.01, dtZeroRet: ret0, runRet: retRun,
        finite: [hs.grp.rotation.x, hs.grp.rotation.z].every(v => Number.isFinite(v)),
        nullSafe: G.updateOperatorHair(null, 0.1, 1) === false
      };
      const opT = G.buildOperator({ gender: 'male', outfit: tacIdx, weapon: 'm4a1', menuOnly: true, seed: 4 });
      out.tacticalNoHair = !opT.userData.hair && G.updateOperatorHair(opT, 0.1, 5) === false;

      // 高清材质：分辨率与细节（颜色种类/亮度方差），各类服装皮肤材质非纯色块
      const touch = window.matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
      const expN = touch ? 32 : 64;
      const stats = (tex) => {
        const cv = tex.image, c2 = cv.getContext('2d'), d = c2.getImageData(0, 0, cv.width, cv.height).data;
        const set = new Set(); let sum = 0, sum2 = 0, n = cv.width * cv.height;
        for (let i = 0; i < d.length; i += 4) { set.add((d[i] >> 2) << 12 | (d[i + 1] >> 2) << 6 | (d[i + 2] >> 2)); const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; sum += y; sum2 += y * y; }
        const mean = sum / n, sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
        return { w: cv.width, h: cv.height, colors: set.size, sd: +sd.toFixed(2), lin: tex.magFilter === THREE.LinearFilter && tex.minFilter === THREE.LinearMipmapLinearFilter, aniso: tex.anisotropy, mip: tex.generateMipmaps === true };
      };
      const specs = [['uni', 0x556b2f, 0xd8d0b0, 1], ['vest', 0x4a4636, 0xb89b62, 2], ['skin', 0xf0c8a0, 0xc02828, 3], ['face', 0xf0c8a0, 0x3fb8ff, 19], ['face_closed', 0xf0c8a0, 0x3fb8ff, 19], ['helm', 0x3c4a32, 0xb89b62, 4], ['visor', 0x1c2c34, 0x37a7c8, 5], ['boot', 0x2a2824, 0x111111, 6], ['glove', 0x24221e, 0x3a3630, 7]];
      const mats = {};
      for (const [k, a, bb, sd] of specs) { const t = G.opPixelTex(k, a, bb, sd); mats[k] = Object.assign({ same: t === G.opPixelTex(k, a, bb, sd), avgOk: !!(t.__avg && Math.abs(t.__avg[0] - ((a >> 16 & 255) / 255)) < 0.01) }, stats(t)); }
      out.mats = mats; out.expN = expN;
      out.allRes = Object.values(mats).every(m => m.w === expN && m.h === expN && m.lin && m.mip && m.aniso === (touch ? 4 : 8) && m.same && m.avgOk);
      out.allDetailed = ['uni', 'vest', 'skin', 'face', 'helm', 'visor', 'boot', 'glove'].every(k => mats[k].colors >= 12 && mats[k].sd >= 1.5);
      out.faceDiff = G.opPixelTex('face', 0xf0c8a0, 0x3fb8ff, 19).image !== G.opPixelTex('face_closed', 0xf0c8a0, 0x3fb8ff, 19).image;

      // 大厅 updateMenu 驱动全部干员头发摆动
      const origH = G.updateOperatorHair; let calls = 0, hairCalls = 0;
      G.updateOperatorHair = function (gr, dt, sp) { calls++; if (gr && gr.userData && gr.userData.hair) hairCalls++; return origH(gr, dt, sp); };
      g.updateMenu(0.016);
      G.updateOperatorHair = origH;
      out.menuHook = { n: (g.menuOps || []).length, calls, hairCalls };

      // 局内：训练场玩家换成二次元角色 → updateWorldFx 驱动头发摆动
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 90));
      g.player.outfit = animeIdx; if (g.player.ensureMesh) g.player.ensureMesh(); g.player.rebuildMesh();
      const pm = g.player.mesh, ph = pm && pm.userData.hair;
      out.playerHair = { has: !!(ph && ph.grp), anime: !!(pm && pm.userData.anime), blinkStill: !!(pm && pm.userData.blink) };
      if (ph && ph.grp) {
        const x0 = ph.grp.rotation.x, z0 = ph.grp.rotation.z;
        g.updateWorldFx(0.05);
        out.playerHair.moved = Math.abs(ph.grp.rotation.x - x0) + Math.abs(ph.grp.rotation.z - z0) > 0.002;
        out.playerHair.speedTracks = (g.player.speedNow = 0, G.updateOperatorHair(pm, 0.03, 0), Math.abs(ph.grp.rotation.x))
          !== (G.updateOperatorHair(pm, 0, 6.5), Math.abs(ph.grp.rotation.x));
      }
      if (g.trainAddBot) g.trainAddBot(1);
      const bot = (g.actors || []).find(a => a.isBot);
      if (bot) {
        const opB = G.buildOperator({ gender: 'male', outfit: animeIdx, weapon: 'm4a1', seed: 5 });
        const bh = opB.userData.hair; bot.mesh = opB; bot.speedNow = 5;
        const bx0 = bh && bh.grp ? bh.grp.rotation.x : 0, bz0 = bh && bh.grp ? bh.grp.rotation.z : 0;
        g.updateWorldFx(0.05);
        out.botHair = { has: !!(bh && bh.grp), moved: !!(bh && bh.grp) && Math.abs(bh.grp.rotation.x - bx0) + Math.abs(bh.grp.rotation.z - bz0) > 0.002 };
      }
      out.ok = true;
      return JSON.parse(JSON.stringify(out));
    })()`);

    chk(tag + ' 二次元角色头发独立毛束组 hairSway（挂于 head、合批为少量网格、眨眼/头部仍正常）；非二次元角色无头发状态',
      R.hair.has && R.hair.name === 'hairSway' && R.hair.parentHead && R.hair.children === 1 && R.hair.allMesh && R.hair.hairMeshN === 1
      && R.hair.blinkOk && R.tacticalNoHair, R.hair);
    chk(tag + ' 头发摆动：移动速度越大摆幅越强（>1.4×），相同时间不同速度姿态不同，dt=0/空对象安全且数值有限',
      R.sway.maxIdle > 0.015 && R.sway.runStronger && R.sway.changedBySpeed && R.sway.dtZeroRet === true && R.sway.runRet === true && R.sway.finite && R.sway.nullSafe, R.sway);
    chk(tag + ' 高清角色贴图：桌面 64² / 手机 32²、线性过滤+mipmap、各向异性 8x/4x、按底色缓存 __avg、同参复用缓存',
      R.allRes, { expN: R.expN, mats: R.mats });
    chk(tag + ' 材质细节：军服/背心/皮肤/脸/头盔/护目镜/战靴/手套均有丰富色阶与亮度层次（非旧版纯色/粗像素），睁眼/闭眼贴图独立',
      R.allDetailed && R.faceDiff, R.mats);
    chk(tag + ' 大厅 updateMenu 驱动全部干员头发摆动；局内 updateWorldFx 驱动玩家与人机头发摆动',
      R.menuHook.n >= 1 && R.menuHook.calls === R.menuHook.n && R.menuHook.hairCalls >= 1
      && R.playerHair.has && R.playerHair.anime && R.playerHair.blinkStill && R.playerHair.moved && R.playerHair.speedTracks
      && R.botHair && R.botHair.has && R.botHair.moved, { menu: R.menuHook, p: R.playerHair, b: R.botHair });
    await wait(100);
    await b.shot(DIR + 't195_menu_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 149 批结果：${pass}/${fail} ==`);
if (fail) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
