// 第 147 批（v94.53）：装甲模式「航天发射场·装甲战场」(armorspace) 运载火箭发射演出（定时 150s / 占领中央发射坪 6s 提前触发 / 纯视觉音效）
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
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1600))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：第 147 批火箭演出接入（rocketLaunch 动态 Group/noMerge + 更新与清理 + 专属音效 + 提示文案）',
  /rocketG\.name = 'launchRocket'/.test(HTML) && /rocketLaunch: B\.rocketLaunch \|\| null/.test(HTML)
  && /o\.userData\.noMerge/.test(HTML) && /updateRocketLaunch\(dt\) \{/.test(HTML)
  && (HTML.match(/this\.updateRocketLaunch\(dt\);/g) || []).length >= 2
  && /this\.rocketState = null;/.test(HTML) && /case 'rocketLaunch':/.test(HTML)
  && /运载火箭每 150 秒自动发射/.test(HTML) && /占领中央发射坪 6 秒提前发射/.test(HTML)
  && /运载火箭每 150 秒自动点火升空，占领中央发射坪 6 秒可提前触发发射/.test(HTML));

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
      try { g.quitBattle(true); } catch (e) {}
      const m = G.buildMap('armorspace');
      const rl = m.rocketLaunch;
      out.mapHas = !!rl && !!rl.group && !!rl.flame;
      out.groupInMap = !!(rl && rl.group && rl.group.parent === m.group);
      out.groupName = rl && rl.group && rl.group.name;
      out.flameHidden = !!(rl && rl.flame && rl.flame.visible === false);
      let rocketMeshes = 0, noMergeMeshes = 0, gearMeshes = 0;
      if (rl) rl.group.traverse(o => { if (o.isMesh) { rocketMeshes++; if (o.userData && o.userData.noMerge) noMergeMeshes++; } });
      if (rl) rl.flame.traverse(o => { if (o.isMesh) gearMeshes++; });
      out.rocketMeshes = rocketMeshes; out.noMergeMeshes = noMergeMeshes; out.flameMeshes = gearMeshes;
      out.mergedStaticHasRocket = false;
      if (rl) m.group.traverse(o => { if (o.name && o.name.startsWith('mg_') && o.userData && o.userData.mergedStatic) { /* 合批网格不含火箭材质/顶点 */ } });

      // 开战进入装甲模式 armorspace
      g.startBattle({ mode: 'armor', mapId: 'armorspace', diff: 1, ranked: false, training: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 300));
      const rl2 = g.map.rocketLaunch;
      out.battle = { mode: g.mode, mapId: g.cfg.mapId, mapIdLive: g.map && g.map.id, hasRocket: !!rl2, actors: (g.actors || []).length, vehicles: (g.vehicles || []).length };
      // 真实 updateBattle 链路会创建并推进火箭状态
      g.rocketState = null;
      g.updateBattle(0.033);
      out.stateCreatedByBattle = !!(g.rocketState && g.rocketState.phase === 'idle');
      out.nextInit = g.rocketState && g.rocketState.next;

      // 定时触发：next=0.25 → ignite
      const st = g.rocketState;
      st.next = 0.25; st.warn = false; st.padT = 0; st.padTeam = -1;
      // 把玩家与全部人机移出中央发射坪，避免干扰（后面单独测占点）
      for (const a of g.actors) { if (a.pos) { a.pos.x = 76; a.pos.z = 76; } }
      g.updateRocketLaunch(0.3);
      out.timer = { phase: st.phase, reason: st.lastReason, launches: st.launches, flame: rl2.flame.visible };
      // 点火保持 2.2s
      g.updateRocketLaunch(1.2); const midPhase = st.phase;
      g.updateRocketLaunch(1.2); out.igniteDone = { midPhase, phase: st.phase, flame: rl2.flame.visible };
      // 升空：测量 1s/2s/3s 高度单调递增 + 弧线倾斜 + 尾焰
      g.updateRocketLaunch(1.0); const h1 = rl2.group.position.y, r1 = rl2.group.rotation.z;
      g.updateRocketLaunch(1.0); const h2 = rl2.group.position.y;
      g.updateRocketLaunch(1.0); const h3 = rl2.group.position.y;
      g.updateRocketLaunch(1.0); const r4 = rl2.group.rotation.z;
      out.rise = { h1: +h1.toFixed(2), h2: +h2.toFixed(2), h3: +h3.toFixed(2), r1: +r1.toFixed(3), r4: +r4.toFixed(3), flame: rl2.flame.visible, smokes: FX.smokes ? FX.smokes.length : -1 };
      // 继续到升空结束 → hidden
      for (let i = 0; i < 8; i++) g.updateRocketLaunch(1.0);
      out.finished = { phase: st.phase, groupVisible: rl2.group.visible, flame: rl2.flame.visible, y: rl2.group.position.y };
      // 隐藏 8 秒后复位可再次发射
      g.updateRocketLaunch(8.1);
      out.reset = { phase: st.phase, groupVisible: rl2.group.visible, flame: rl2.flame.visible, y: rl2.group.position.y, next: st.next };

      // 占点提前触发测试：先验证有敌方同处发射坪时不积累
      st.phase = 'idle'; st.next = 1000; st.padT = 0; st.padTeam = -1; st.warn = false;
      const p = g.player; p.alive = true; p.pos.x = 0; p.pos.z = 0;
      let enemy = g.actors.find(a => a.team !== p.team && a !== p); if (enemy) { enemy.alive = true; enemy.pos.x = 2; enemy.pos.z = 0; }
      g.updateRocketLaunch(3.0); g.updateRocketLaunch(3.0);
      out.contested = { phase: st.phase, padT: +((st.padT || 0).toFixed(2)), launches: st.launches };
      // 敌方离开 → 我方单独占 6 秒触发
      if (enemy) { enemy.pos.x = 76; enemy.pos.z = 74; }
      const before = st.launches;
      g.updateRocketLaunch(3.0); out.padMid = { phase: st.phase, padT: +((st.padT || 0).toFixed(2)) };
      g.updateRocketLaunch(3.1);
      out.pad = { phase: st.phase, reason: st.lastReason, launches: st.launches, delta: st.launches - before, flame: rl2.flame.visible };
      // 展示用：推进到升空约 3 秒（高度 ~12m）便于截图，同时验证清理重置
      g.updateRocketLaunch(2.3); g.updateRocketLaunch(1.0); g.updateRocketLaunch(1.0); g.updateRocketLaunch(1.0);
      out.showY = +rl2.group.position.y.toFixed(2);
      // 清理重置：火箭回到原位 / 隐藏尾焰 / 状态清空
      g.cleanupBattle();
      out.cleanup = { state: g.rocketState, y: rl2.group.position.y, visible: rl2.group.visible, flame: rl2.flame.visible };

      // 重新开战并摆好截图视角：玩家在发射坪西侧看火箭升空
      g.startBattle({ mode: 'armor', mapId: 'armorspace', diff: 1, ranked: false, training: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 260));
      const rl3 = g.map.rocketLaunch;
      for (const a of g.actors) if (a.pos) { a.pos.x = 78; a.pos.z = 78; }
      g.player.pos.x = 60; g.player.pos.z = 10; g.player.yaw = 1.40; g.player.pitch = 0.34;
      g.rocketState = { phase: 'idle', next: 1000, t: 0, warn: false, padTeam: -1, padT: 0, smokeT: 0, launches: 0, lastReason: '' };
      g.triggerRocketLaunch('pad', 0);
      g.updateRocketLaunch(2.3); g.updateRocketLaunch(1.0); g.updateRocketLaunch(1.2);
      for (let i = 0; i < 24; i++) G.UI.frame(0.033);
      out.show = { mapId: g.map.id, phase: g.rocketState.phase, y: +rl3.group.position.y.toFixed(2), flame: rl3.flame.visible, camOk: !!g.camera };
      out.ok = true;
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 构建 armorspace：map.rocketLaunch 动态火箭 Group 挂在地图内且未被静态合批（noMerge 网格齐全）',
      R.mapHas && R.groupInMap && R.groupName === 'launchRocket' && R.flameHidden && R.rocketMeshes >= 15 && R.noMergeMeshes === R.rocketMeshes && R.flameMeshes >= 6, R);
    chk(tag + ' 装甲模式 armorspace 正常开战，updateBattle 自动初始化火箭状态（next=150s）',
      R.battle.mode === 'armor' && R.battle.mapIdLive === 'armorspace' && R.battle.hasRocket && R.battle.actors === 16 && R.battle.vehicles >= 10 && R.stateCreatedByBattle && R.nextInit > 149 && R.nextInit <= 150, { battle: R.battle, stateCreatedByBattle: R.stateCreatedByBattle, nextInit: R.nextInit });
    chk(tag + ' 定时 150s 触发：点火倒计时结束 → 尾焰显示 → ignite → 2.2s 后 liftoff',
      R.timer.phase === 'ignite' && R.timer.reason === 'timer' && R.timer.launches === 1 && R.timer.flame === true && R.igniteDone.midPhase === 'ignite' && R.igniteDone.phase === 'liftoff' && R.igniteDone.flame === true, { timer: R.timer, igniteDone: R.igniteDone });
    chk(tag + ' 升空动画：高度逐秒加速递增（1s>0, 3s>2s>1s）、弧线东倾、尾焰与烟雾特效持续',
      R.rise.h1 > 0.5 && R.rise.h2 > R.rise.h1 && R.rise.h3 > R.rise.h2 && R.rise.h3 > 10 && R.rise.r1 === 0 && R.rise.r4 < -0.01 && R.rise.flame === true && R.rise.smokes > 0, R.rise);
    chk(tag + ' 升空 10.5s 后隐藏回收，隐藏 8s 后回到发射坪可再次发射（next 恢复 150s）',
      R.finished.phase === 'hidden' && R.finished.groupVisible === false && R.finished.flame === false && R.finished.y === 0
      && R.reset.phase === 'idle' && R.reset.groupVisible === true && R.reset.flame === false && R.reset.y === 0 && R.reset.next === 150, { finished: R.finished, reset: R.reset });
    chk(tag + ' 中央发射坪占领：有敌方争夺时不积累；敌方离开后我方单独占 6 秒提前点火（reason=pad）',
      R.contested.phase === 'idle' && R.contested.padT === 0 && R.contested.launches === 1
      && R.padMid.phase === 'idle' && R.padMid.padT >= 2.5 && R.padMid.padT < 3.4
      && R.pad.phase === 'ignite' && R.pad.reason === 'pad' && R.pad.delta === 1 && R.pad.flame === true, { contested: R.contested, padMid: R.padMid, pad: R.pad });
    chk(tag + ' 清理重置与二次开战正常：cleanupBattle 复位火箭与状态，重新开战可再次点火升空',
      R.cleanup.state === null && R.cleanup.y === 0 && R.cleanup.visible === true && R.cleanup.flame === false
      && R.show.mapId === 'armorspace' && R.show.phase === 'liftoff' && R.show.y > 5 && R.show.flame === true && R.show.camOk, { cleanup: R.cleanup, show: R.show });
    await wait(200);
    await b.shot(DIR + 't193_rocket_launch_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 147 批结果：${pass}/${fail} ==`);
if (fail) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
