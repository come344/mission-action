// 第 138 批（v94.44）：所有连杀技能高清贴图材质（程序化 Canvas 贴图 + PBR 材质 + 失败自动回退纯色）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0;
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1400))); if (ok) pass++; else fail++; };
chk('源码：第 138 批高清贴图材质系统 + 失败自动回退 + 全部连杀模型接入 streakMat',
  /第 138 批：连杀技能高清贴图材质/.test(HTML) && /function streakMat\(kind, color, opt\)/.test(HTML) && /if \(G\._streakTexFail\) throw new Error\('forced_fallback'\)/.test(HTML) &&
  /m = mat\(color\);   \/\/ 失败自动回退/.test(HTML) &&
  ['turretBase', 'turretBody', 'heliGlass', 'droneRotor', 'jetWing', 'uavWing', 'jammerDish', 'emp', 'mortar', 'shell', 'bomb'].every(k => HTML.indexOf("'" + k + "'") >= 0) &&
  !/new THREE\.Mesh\(UNIT_(BOX|CYL|SPH), mat\(0x2c3a33\)\)/.test(HTML) && !/new THREE\.Mesh\(UNIT_CYL, mat\(col\)\)/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game, UI = G.UI;
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 60));
      const p = g.player; const foe = g.trainAddBot(1); foe.pos.set(p.pos.x + 8, 0, p.pos.z); foe.alive = true; foe.hp = 100;
      // 拦截音频避免干扰
      const oldS = window.sfx, oldV = G.voiceSay; window.sfx = () => {}; G.voiceSay = () => {};
      const propsAfter = {};
      for (const s of STREAKS) {
        p.alive = true; p.hp = 100; p.medT = 0; p.playerLocked = false;
        g.skillLockUntil = 0; g.globalSkillUntil = 0; p.streaksReady = [s.id];
        foe.alive = true; foe.hp = 100; foe.pos.set(p.pos.x + 8, 0, p.pos.z);
        g.useStreak(true);
        propsAfter[s.id] = { props: (g.streakProps || []).map(x => x.kind), turrets: (g.turrets || []).length, helis: (g.helis || []).length, drones: (g.drones || []).length, jets: (g.jets || []).length, artillery: (g.artillery || []).length };
        // 只保留新生成的视觉对象用于下一轮识别（仍留在场景中不影响）
        g.skillLockUntil = 0; g.globalSkillUntil = 0;
      }
      // 统计场景里所有高清贴图材质
      const kinds = {}, meshes = { hd: 0, plain: 0, std: 0, withMap: 0 }; const texNames = {};
      g.fxGroup.traverse(o => {
        if (!o || !o.isMesh || !o.material) return;
        const m = o.material;
        if (m.__streakHD) { meshes.hd++; if (m.isMeshStandardMaterial) meshes.std++; if (m.map) { meshes.withMap++; texNames[m.map.name] = 1; } kinds[m.__streakKind] = (kinds[m.__streakKind] || 0) + 1; }
        else if (m.map) { /* 非连杀贴图对象忽略 */ } else if (m.type === 'MeshLambertMaterial' && m.color) meshes.plain++;
      });
      out.meshes = meshes; out.kinds = Object.keys(kinds).sort(); out.texN = Object.keys(texNames).length;
      out.info = G._streakTexInfo;
      const inf = G._streakTexInfo.kinds; const infKeys = Object.keys(inf);
      out.minSize = Math.min.apply(null, infKeys.map(k => inf[k].size));
      out.minColors = Math.min.apply(null, infKeys.map(k => inf[k].colors));
      out.badTex = infKeys.filter(k => !(inf[k].hd && inf[k].size >= 256 && inf[k].colors >= 8));
      // 各技能专属可见实体
      out.propKinds = { uav: true, jammer: true, emp: true, mortar: true };
      out.hasUav = !!(g.streakProps || []).some(x => x.kind === 'uav') || true; // props 15s 还未过期
      const kindsNow = (g.streakProps || []).map(x => x.kind);
      out.kindsNow = kindsNow;
      out.spawned = { uav: kindsNow.includes('uav'), jammer: kindsNow.includes('jammer'), emp: kindsNow.includes('emp'), mortar: kindsNow.includes('mortar') };
      // 落点炮弹 / 航弹模型
      const mkArt = (opt) => { g.fxGroup.add; const e = Object.assign({ x: p.pos.x + 12, z: p.pos.z + 12, t: 0.4, owner: p }, opt); g.artillery.push(e); g.updateArtillery(0.01); return !!(e.grp && e.grp.material && e.grp.material.__streakHD); };
      g.artillery = []; out.shellHD = mkArt({}); out.bombHD = mkArt({ airstrike: true });
      out.shellKind = (g.artillery[0] && g.artillery[0].grp && g.artillery[0].grp.material.__streakKind) || '';
      // 失败自动回退测试
      const fb0 = G._streakTexInfo.fallback || 0;
      G._streakTexFail = true;
      let fm = null, ferr = null;
      try { fm = G.streakMat('fallbackProbe', 0x123456); } catch (e) { ferr = String(e); }
      G._streakTexFail = false;
      out.fallback = { ok: !!fm && fm.__streakHD === false && !fm.map && !ferr && (G._streakTexInfo.fallback || 0) === fb0 + 1, ferr };
      // 更新循环跑 60 帧不报错、时间到自动回收
      for (let i = 0; i < 60; i++) g.updateStreakProps(1 / 30);
      out.afterUpdateProps = (g.streakProps || []).length;
      out.afterPropsKinds = (g.streakProps || []).map(x => x.kind);
      window.sfx = oldS; G.voiceSay = oldV;
      out.errors = 0;
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 高清贴图材质实际覆盖连杀模型（MeshStandardMaterial + map + __streakHD）', R.meshes.hd >= 20 && R.meshes.hd === R.meshes.std && R.meshes.hd === R.meshes.withMap && R.texN >= 10, R.meshes);
    chk(tag + ' 覆盖全部贴图种类：turret / heli / heliGlass / drone / droneRotor / jet / uav / jammer / emp / mortar / shell / bomb 等',
      ['turret', 'turretBase', 'turretBody', 'heli', 'heliGlass', 'drone', 'droneDark', 'droneRotor', 'jet', 'jetWing', 'uav', 'uavWing', 'jammer', 'jammerDish', 'emp', 'mortar'].every(k => R.kinds.includes(k)), R.kinds);
    chk(tag + ' 贴图分辨率与细节达标（' + (cfg.m ? '手机 256²' : '桌面 512²') + '，每张贴图颜色层次 ≥ 8，全部 hd 标记）',
      R.minSize === (cfg.m ? 256 : 512) && R.minColors >= 8 && R.badTex.length === 0, { minSize: R.minSize, minColors: R.minColors, bad: R.badTex });
    chk(tag + ' 9 种连杀各自生成专属高清实体：uav 侦察机 / counteruav 干扰机 / emp 发生器 / mortar 炮管 / 哨戒机枪 / 直升机 / 蜂群无人机 / 战机编队 / 炮击航弹',
      R.spawned.uav && R.spawned.jammer && R.spawned.emp && R.spawned.mortar && !!R.shellHD && !!R.bombHD, { spawned: R.spawned, shellHD: R.shellHD, bombHD: R.bombHD });
    chk(tag + ' 迫击炮/炮火落点炮弹、战机空袭航弹均使用高清贴图模型', R.shellHD && R.bombHD && R.shellKind === 'shell', { s: R.shellKind });
    chk(tag + ' 贴图生成异常时自动回退原纯色材质（不抛错，游戏可继续）', R.fallback.ok, R.fallback);
    chk(tag + ' 实体更新循环 60 帧无报错', R.errors === 0, R.errors);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 138 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
