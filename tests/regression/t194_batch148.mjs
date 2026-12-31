// 第 148 批（v94.54）：露脸二次元角色眨眼动画（闭眼贴图材质切换，random 2.4–6.6s / 每次 0.13s / 18% 补眨；大厅 + 局内玩家/人机）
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

chk('源码：第 148 批眨眼系统接入（face_closed 贴图 + userData.blink + updateOperatorBlink + 大厅/局内调用）',
  /kind === 'face_closed'/.test(HTML) && /kind === 'face_closed'/.test(HTML) && /kind === 'face' \|\| kind === 'face_closed'/.test(HTML)
  && /userData\.blink = \{ head, openM: faceM, closedM: closedFaceM/.test(HTML)
  && /G\.updateOperatorBlink = function \(group, dt\)/.test(HTML)
  && /G\.updateOperatorBlink\(o\.g, dt\)/.test(HTML)
  && /G\.updateOperatorBlink\(pm, dt\)/.test(HTML)
  && /G\.updateOperatorBlink\(a\.mesh, dt\)/.test(HTML)
  && /anime \? opMat\('face_closed'/.test(HTML));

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
      out.animeIdx = animeIdx; out.tacIdx = tacIdx;
      const op = G.buildOperator({ gender: 'female', outfit: animeIdx, weapon: 'm4a1', menuOnly: true, seed: 3 });
      const bl = op.userData.blink;
      const countMeshes = (o) => { let n = 0; o.traverse(x => { if (x.isMesh) n++; }); return n; };
      const meshN0 = countMeshes(op);
      out.menuOnly = { anime: op.userData.anime, hasBlink: !!bl, hasHead: !!(bl && bl.head), mats6: !!(bl && Array.isArray(bl.mats) && bl.mats.length === 6), faceMat: !!(bl && bl.openM && bl.closedM) };
      out.headKept = !!(bl && bl.mats[4] === bl.openM && bl.head.material === bl.mats && bl.head.parent && bl.head.visible !== false);
      const oc = bl.openM.map.image, cc = bl.closedM.map.image;
      // 第 149 批：贴图升级为高清（桌面 64² / 手机 32²），按逻辑坐标 16 格中心取样
      const smp = (cv2, lx, ly) => Array.from(cv2.getContext('2d').getImageData(Math.floor(lx / 16 * cv2.width), Math.floor(ly / 16 * cv2.height), 1, 1).data);
      const opx = smp(oc, 3.5, 7.5);    // 睁眼：高光白
      const cpx = smp(cc, 3.5, 6.5);    // 闭眼：眼皮阴影肤色
      const cpx2 = smp(cc, 3.5, 7.5);   // 闭眼：深色睫毛线
      const opx2 = smp(oc, 3.5, 6.5);
      out.tex = { diffMap: bl.openM.map !== bl.closedM.map, w: oc.width, h: oc.height,
        open: opx, closed: cpx, lash: cpx2, open7: opx2,
        isWhiteOpen: opx[0] > 230 && opx[1] > 230 && opx[2] > 230, isDarkLash: cpx2[0] < 70 && cpx2[1] < 70 && cpx2[2] < 80,
        eyeChanged: opx2.join() !== cpx.join(),
        linear: bl.openM.map.magFilter === THREE.LinearFilter && bl.openM.map.minFilter === THREE.LinearMipmapLinearFilter };
      const opT = G.buildOperator({ gender: 'male', outfit: tacIdx, weapon: 'm4a1', menuOnly: true, seed: 4 });
      out.tactical = { idx: tacIdx, anime: opT.userData.anime, hasBlink: !!opT.userData.blink };

      const _rnd = Math.random; Math.random = () => 0.5;
      try {
        out.initial = { closed: bl.closed, openMat: bl.mats[4] === bl.openM, next: +bl.next.toFixed(2), inRange: bl.next >= 1.4 && bl.next <= 4.6 };
        bl.next = 0.05; bl.closed = false; bl.mats[4] = bl.openM; const blinks0 = bl.blinks || 0;
        let closedFrames = 0, closedMat = false;
        for (let i = 0; i < 80; i++) { G.updateOperatorBlink(op, 0.016); if (bl.closed) { closedFrames++; if (bl.mats[4] === bl.closedM) closedMat = true; } }
        out.cycle = { blinks: (bl.blinks || 0) - blinks0, closedFrames, closedDur: +(closedFrames * 0.016).toFixed(3), closedMat,
          openAfter: !bl.closed && bl.mats[4] === bl.openM, nextAfter: +bl.next.toFixed(2), nextOk: bl.next >= 2.4 && bl.next <= 6.6,
          sameMeshCount: countMeshes(op) === meshN0 };
        let guard = 0; while ((bl.blinks || 0) < blinks0 + 4 && guard++ < 5000) G.updateOperatorBlink(op, 0.05);
        out.multi = { blinks: (bl.blinks || 0) - blinks0, guard, ok: (bl.blinks || 0) >= blinks0 + 4 && guard < 5000 };
        // 18% 补眨：Math.random()<0.18 时 next=0.26
        Math.random = () => 0.05;
        bl.closed = false; bl.mats[4] = bl.openM; bl.next = 0.01; G.updateOperatorBlink(op, 0.02);
        out.doubleSched = { closed: bl.closed, next: +bl.next.toFixed(2), isDouble: Math.abs(bl.next - 0.26) < 0.001 };
        Math.random = () => 0.5;
        out.dtZero = G.updateOperatorBlink(op, 0) === true;
        out.dtMissing = G.updateOperatorBlink(op) === true;
        out.nullSafe = G.updateOperatorBlink(null, 0.1) === false && G.updateOperatorBlink(opT, 0.1) === false;
      } finally { Math.random = _rnd; }

      // updateMenu 会驱动全部大厅干员（含非二次元自动跳过）
      const orig = G.updateOperatorBlink; let calls = 0, animeCalls = 0;
      G.updateOperatorBlink = function (gr, dt) { calls++; if (gr && gr.userData && gr.userData.blink) animeCalls++; return orig(gr, dt); };
      g.updateMenu(0.016);
      G.updateOperatorBlink = orig;
      out.menuHook = { n: (g.menuOps || []).length, calls, animeCalls };

      // 开战训练场：玩家换成二次元角色重建模型 → updateWorldFx 驱动眨眼
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 90));
      g.player.outfit = animeIdx; if (g.player.ensureMesh) g.player.ensureMesh(); g.player.rebuildMesh();
      out.playerMesh = { has: !!(g.player.mesh && g.player.mesh.userData.blink), anime: !!(g.player.mesh && g.player.mesh.userData.anime) };
      const pbl = g.player.mesh && g.player.mesh.userData.blink;
      if (pbl) {
        pbl.next = 0.01; pbl.closed = false; pbl.mats[4] = pbl.openM;
        g.updateWorldFx(0.05);
        out.playerFxClosed = pbl.closed && pbl.mats[4] === pbl.closedM;
        g.updateWorldFx(0.3);
        out.playerFxOpen = !pbl.closed && pbl.mats[4] === pbl.openM;
      }
      // 人机模型路径：把二次元测试模型挂到首个人机上，updateWorldFx 也应推进
      if (g.trainAddBot) g.trainAddBot(1);
      const bot = (g.actors || []).find(a => a.isBot);
      if (bot) {
        const opB = G.buildOperator({ gender: 'male', outfit: animeIdx, weapon: 'm4a1', seed: 5 });
        const bbl = opB.userData.blink; bbl.next = 0.01; bbl.closed = false; bbl.mats[4] = bbl.openM;
        bot.mesh = opB; g.updateWorldFx(0.05);
        out.botFxClosed = bbl.closed && bbl.mats[4] === bbl.closedM;
      }
      out.ok = true;
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 大厅/干员模型：二次元露脸角色带 blink 状态（头盒 6 面材质索引 4 可切），合批后头部仍在；非二次元头盔角色不带 blink',
      R.menuOnly.anime && R.menuOnly.hasBlink && R.menuOnly.hasHead && R.menuOnly.mats6 && R.menuOnly.faceMat && R.headKept
      && R.tactical.anime === false && R.tactical.hasBlink === false, R);
    chk(tag + ' 闭眼贴图：face_closed 与 face 不同材质/贴图，高清贴图（桌面 64²/手机 32²，线性过滤）睁眼高光白 → 闭眼肤色眼皮 + 深色睫毛',
      R.tex.diffMap && R.tex.w === (cfg.m ? 32 : 64) && R.tex.h === R.tex.w && R.tex.isWhiteOpen && R.tex.isDarkLash && R.tex.eyeChanged && R.tex.linear, R.tex);
    chk(tag + ' 眨眼周期：next 归零闭眼 0.13s（切闭眼材质）→ 自动睁眼恢复睁眼材质，随机下次间隔 2.4–6.6s，不增减网格数',
      R.initial.closed === false && R.initial.openMat && R.initial.inRange
      && R.cycle.blinks === 1 && R.cycle.closedMat && R.cycle.closedDur >= 0.08 && R.cycle.closedDur <= 0.18
      && R.cycle.openAfter && R.cycle.nextOk && R.cycle.sameMeshCount, { init: R.initial, cycle: R.cycle });
    chk(tag + ' 多次循环稳定（连续 4 次眨眼）且 18% 概率安排 0.26s 补眨；dt=0/缺省/空对象安全',
      R.multi.ok && R.multi.blinks >= 4 && R.doubleSched.closed && R.doubleSched.isDouble && R.dtZero && R.dtMissing && R.nullSafe, { multi: R.multi, dbl: R.doubleSched, dz: R.dtZero, dm: R.dtMissing, ns: R.nullSafe });
    chk(tag + ' 大厅 updateMenu 驱动全部干员眨眼调用；局内 updateWorldFx 驱动玩家与人机模型眨眼（开/闭材质切换）',
      R.menuHook.n >= 1 && R.menuHook.calls === R.menuHook.n
      && R.playerMesh.has && R.playerMesh.anime && R.playerFxClosed && R.playerFxOpen && R.botFxClosed, { menu: R.menuHook, p: R.playerMesh, pc: R.playerFxClosed, po: R.playerFxOpen, bc: R.botFxClosed });
    await wait(100);
    await b.shot(DIR + 't194_menu_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 148 批结果：${pass}/${fail} ==`);
if (fail) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
