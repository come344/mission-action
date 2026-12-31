// 第 121 批（v94.27）验收：
// ① 载具为实体：玩家 / 人机均无法穿过地面载具（G.vehicleResolve + moveActorBody + updatePlayer）
// ② 连杀技能冷却平衡：玩家 5 秒个人冷却 + 2.5 秒全局节奏锁；人机 9–15 秒个人冷却；人机连杀奖励从随机池随机抽取
// ③ 新增 5 个连杀技能：9 杀电磁脉冲(F1) / 11 杀蜂群无人机(F2) / 13 杀迫击炮齐射(F3) / 15 杀炮火支援(F3) / 17 杀战机空袭(F3)
// ④ 航母登舰梯：蓝鲸军港航母甲板为可行走高处平台（y=8.4），南舷左右 2 部梯子；玩家可攀爬上下，人机可走梯子上甲板并登舰载机
// ⑤ 小地图：未开枪不显示敌方目标；开火瞬间短暂闪现 0.45 秒后立刻消失；雷达扫描（脉冲 / 无人侦察机）全部显示
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 1900))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：连杀表 9 技能（新增 5 个：电磁脉冲/蜂群无人机/迫击炮齐射/炮火支援/战机空袭）+ 冷却常量平衡',
  /id: 'emp'[^\n]*kills: 9[^\n]*key: 'F1'/.test(HTML) && /id: 'drones'[^\n]*kills: 11[^\n]*key: 'F2'/.test(HTML)
  && /id: 'mortar'[^\n]*kills: 13[^\n]*key: 'F3'/.test(HTML) && /id: 'arty'[^\n]*kills: 15[^\n]*key: 'F3'/.test(HTML)
  && /id: 'airstrike'[^\n]*kills: 17[^\n]*key: 'F3'/.test(HTML)
  && /G\.SKILL_CD = 5;/.test(HTML) && /G\.SKILL_GLOBAL_CD = 2\.5;/.test(HTML)
  && /G\.BOT_SKILL_CD_MIN = 9; G\.BOT_SKILL_CD_MAX = 15;/.test(HTML)
  && /G\.BOT_STREAK_POOL = \['sentry', 'heli', 'drones', 'emp', 'mortar', 'arty', 'airstrike'\]/.test(HTML));
chk('源码：载具实体碰撞（G.vehicleResolve 接入 moveActorBody / updatePlayer，飞行载具不挡地面角色）',
  /G\.vehicleResolve = function \(game, x, z, r, actor\)/.test(HTML) && /if \(!v\.alive \|\| !v\.def \|\| !G\.vehGrounded\(v\)\) continue;/.test(HTML)
  && /out = G\.vehicleResolve\(actor\.game, out\.x, out\.z, rr, actor\)/.test(HTML)
  && /const vr = G\.vehicleResolve\(this, r\.x, r\.z, _br, p\)/.test(HTML));
chk('源码：航母甲板平台 + 2 部登舰梯（B.platforms / B.ladders + 玩家与人机攀爬）',
  /B\.platforms\.push\(\{ minx: dxC - 0\.8 - 30\.5/.test(HTML) && /B\.ladders\.push\(\{ x: lx, z: lz, y0: 0, y1: deckH, topX: lx, topZ: lz - 1\.8 \}\)/.test(HTML)
  && /G\.playerLadder = function \(map, p, dt, wx, wz\)/.test(HTML) && /G\.groundY = function \(map, x, z, y\)/.test(HTML)
  && /ladders: B\.ladders \|\| \[\], platforms: B\.platforms \|\| \[\]/.test(HTML));
chk('源码：小地图敌方可见规则 G.minimapEnemyShow（仅开火 0.45 秒 / 侦察兵 5 秒 / 雷达扫描全显），已移除固定 24m 与 2.6 秒旧显示',
  /G\.minimapEnemyShow = function \(p, a\)/.test(HTML) && /const win = \(gm\.hasPerk && gm\.hasPerk\('scout'\)\) \? 5 : 0\.45;/.test(HTML)
  && /const show = enemy \? G\.minimapEnemyShow\(p, a\) : true;/.test(HTML)
  && !/if \(d < 24\) show = true;/.test(HTML) && !/G_\.time - a\.lastFireT < 2\.6/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ================= A. 连杀 / 载具实体 / 小地图（团队死斗·沙漠小镇） =================
    const A = J(await ev(`JSON.stringify((()=>{
      const out = {};
      const g = G.Game;
      g.startBattle({ mode: 'tdm', mapId: 'desert', diff: 1, ranked: false, training: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false; g.isTouch = false;
      const p = g.player, S = G.S;
      S.settings.sfx = false; S.settings.autoPath = false; S.settings.autoBattle = false; S.settings.smart = false; S.settings.smartADS = false; S.settings.smartFire = false;
      const bots = g.actors.filter(a => a.isBot);
      const K = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }));

      // ---- ③ 连杀表 9 技能 + 解锁门槛 ----
      out.streaks = G.STREAKS.map(s => ({ id: s.id, k: s.kills, key: s.key }));
      p.streaksReady = [];
      out.ready = {};
      for (const ks of [3, 5, 7, 8, 9, 11, 13, 15, 17]) { p.streak = ks; g.checkPlayerStreaks(p); if ([8, 9, 11, 13, 15, 17].includes(ks)) out.ready['r' + ks] = p.streaksReady.slice(); }

      // ---- ② 冷却 & 新增 5 技能效果 ----
      const resetStreak = () => { p.streaksReady = []; p.uavT = 0; p.counterUavT = 0; p.scanT = 0; p.alive = true; p.vehicle = null; p.medT = 0; p.blindT = 0; g.skillLockUntil = 0; g.globalSkillUntil = 0; for (const q of bots) q.alive = false; };
      resetStreak();
      g.time = 50;
      const e1 = bots[0], e2 = bots[1];
      for (const q of [e1, e2]) { q.alive = true; q.team = 1; q.hp = q.maxHp; q.blindT = 0; q.spawnProtect = 0; q.pos.set(p.pos.x + 6 + (q === e2 ? 3 : 0), 0, p.pos.z + 1); }
      p.streaksReady = ['emp'];
      const r0 = (g.empRings || []).length;
      K('F1');
      out.emp = { rings: (g.empRings || []).length - r0, scanT: p.scanT, blind: e1.blindT, hpLost: +(e1.maxHp - e1.hp).toFixed(1), lock: +(g.skillLockUntil - g.time).toFixed(2), glock: +(g.globalSkillUntil - g.time).toFixed(2), ready: p.streaksReady.slice(), banner: document.getElementById('banner').innerText };
      // 冷却期间立刻再按 F2（蜂群无人机）应被拒绝
      p.streaksReady = ['drones'];
      g.time += 0.3;
      const d0 = (g.drones || []).length;
      K('F2');
      out.cdBlock = { added: (g.drones || []).length - d0, ready: p.streaksReady.slice(), toast: (document.getElementById('toast') || {}).textContent || '' };
      // 冷却结束后再按 F2 成功释放 6 架无人机
      g.time += 5.0;
      K('F2');
      out.drones = { added: (g.drones || []).length - d0, ready: p.streaksReady.slice(), banner: document.getElementById('banner').innerText };
      // 迫击炮齐射 / 炮火支援 / 战机空袭
      p.streaksReady = ['mortar']; g.time += 5.2; const a0 = g.artillery.length; K('F3');
      out.mortar = { added: g.artillery.length - a0, banner: document.getElementById('banner').innerText };
      p.streaksReady = ['arty']; g.time += 5.2; const a1 = g.artillery.length; K('F3');
      out.arty = { added: g.artillery.length - a1, banner: document.getElementById('banner').innerText };
      p.streaksReady = ['airstrike']; g.time += 5.2; const a2 = g.artillery.length, j0 = (g.jets || []).length; K('F3');
      out.air = { added: g.artillery.length - a2, jets: (g.jets || []).length - j0, banner: document.getElementById('banner').innerText };

      // ---- ② 人机连杀随机抽取 + 冷却 ----
      out.botPool = G.BOT_STREAK_POOL.slice();
      const bb = bots[2]; bb.botStreaks.length = 0;
      const draws = [];
      for (let i = 0; i < 30; i++) { bb.botStreaks.length = 0; draws.push(G.botStreakReward(bb, 3)); }
      out.botRand = { allPool: draws.every(x => out.botPool.indexOf(x) >= 0), uniq: [...new Set(draws)].length, noAt4: G.botStreakReward(bb, 4), pushed: bb.botStreaks.length };
      // 人机释放哨戒机枪 + 个人冷却 9~15 秒
      const bb2 = bots[3]; bb2.alive = true; bb2.team = 1; bb2.botStreaks = ['sentry']; bb2.streakCd = 0; bb2.blindT = 0; bb2.pos.set(p.pos.x + 22, 0, p.pos.z);
      p.alive = true; p.hp = p.maxHp; g.time += 20; g.globalSkillUntil = 0;
      const tu0 = (g.turrets || []).length;
      bb2.updateBotSkills(0.1, true, p);
      out.botSentry = { added: (g.turrets || []).length - tu0, cd: +(bb2.streakCd || 0).toFixed(2), gLock: +(g.globalSkillUntil - g.time).toFixed(2), queue: bb2.botStreaks.length };

      // ---- ① 载具实体碰撞 ----
      const fake = { alive: true, def: { id: 'tank', radius: 2.0, fly: false }, yaw: 0, pos: { x: 0, y: 0, z: -5 }, padY: 0 };
      const fakeFly = { alive: true, def: { id: 'heli', radius: 2.15, fly: true }, yaw: 0, pos: { x: 0, y: 10.5, z: -5 }, padY: 0 };
      const origV = g.vehicles;
      g.vehicles = [fake];
      out.vehUnit = { pushed: G.vehicleResolve(g, 0, -3.5, 0.45, { pos: { y: 0 } }), botBlocked: G.moveActorBody(g.map, { game: g, pos: { x: 0, y: 0, z: 0 }, stance: 'stand' }, 0, -5, 0.45) };
      p.alive = true; p.vehicle = null; p.pos.set(0, 0, 0); p.yaw = 0; p.onGround = true; p.stance = 'stand'; p.vaultT = 0; p.slideT = 0; p.medT = 0; p.vy = 0;
      g.keys['KeyW'] = true;
      for (let i = 0; i < 60; i++) g.updatePlayer(0.05);
      g.keys['KeyW'] = false;
      out.vehPlayer = { z: +p.pos.z.toFixed(2), blocked: p.pos.z > -4.7 };
      g.vehicles = [fakeFly]; p.pos.set(0, 0, 0); p.yaw = 0; g.keys['KeyW'] = true;
      for (let i = 0; i < 12; i++) g.updatePlayer(0.05);
      g.keys['KeyW'] = false;
      out.vehFly = { z: +p.pos.z.toFixed(2) };
      g.vehicles = origV;

      // ---- ⑤ 小地图敌方可见规则 ----
      const mmB = bots[4];
      mmB.alive = true; mmB.team = 1; mmB.lastFireT = -99; mmB.pos.set(p.pos.x + 12, 0, p.pos.z);   // 近距 12m 但未开枪
      p.pos.set(0, 0, 0); p.scanT = 0; p.uavT = 0; g.time = 200;
      out.mm = {};
      out.mm.idle = G.minimapEnemyShow(p, mmB);                     // 近距未开枪 → 不显示
      mmB.pos.set(p.pos.x + 45, 0, p.pos.z);
      out.mm.idleFar = G.minimapEnemyShow(p, mmB);
      mmB.lastFireT = 199.9; out.mm.fire = G.minimapEnemyShow(p, mmB);      // 开火瞬间显示
      mmB.lastFireT = 199.5; out.mm.gone = G.minimapEnemyShow(p, mmB);      // 0.5 秒后立刻消失
      mmB.lastFireT = 199.9; p.scanT = 5; out.mm.scan = G.minimapEnemyShow(p, mmB);
      p.scanT = 0; p.uavT = 5; mmB.lastFireT = -99; out.mm.uav = G.minimapEnemyShow(p, mmB);
      p.uavT = 0;
      return out;
    })())`));

    chk(tag + ' 连杀表 11 技能齐全（3/3/5/5/7/7/9/11/13/15/17 杀；F1/F2/F3 分类；第 142 批追加 flamer / laser）',
      A.streaks.length === 11 && A.streaks.map(s => s.id).join(',') === 'uav,counteruav,sentry,heli,emp,drones,mortar,arty,airstrike,flamer,laser'
      && A.streaks[4].k === 9 && A.streaks[4].key === 'F1' && A.streaks[5].k === 11 && A.streaks[5].key === 'F2'
      && A.streaks[6].k === 13 && A.streaks[7].k === 15 && A.streaks[8].k === 17 && A.streaks[6].key === 'F3' && A.streaks[7].key === 'F3' && A.streaks[8].key === 'F3'
      && A.streaks[9].id === 'flamer' && A.streaks[9].k === 5 && A.streaks[9].key === 'F2' && A.streaks[10].id === 'laser' && A.streaks[10].k === 7 && A.streaks[10].key === 'F3', A.streaks);
    chk(tag + ' 新增 5 技能按连杀门槛解锁：9 电磁脉冲 / 11 蜂群无人机 / 13 迫击炮 / 15 炮火 / 17 空袭',
      A.ready.r8.join(',') === 'uav,counteruav,sentry,flamer,heli,laser' && A.ready.r9.includes('emp') && !A.ready.r9.includes('drones')
      && A.ready.r11.includes('drones') && A.ready.r13.includes('mortar') && A.ready.r15.includes('arty') && A.ready.r17.includes('airstrike'), A.ready);
    chk(tag + ' 电磁脉冲（F1）：致盲+伤害 16m 内敌人、标记全场 10 秒，释放后进入 5 秒个人冷却与 2.5 秒全局锁',
      A.emp.rings >= 1 && A.emp.scanT > 9 && A.emp.blind > 1.5 && A.emp.hpLost > 20 && Math.abs(A.emp.lock - 5) < 0.1 && Math.abs(A.emp.glock - 2.5) < 0.1 && A.emp.ready.length === 0 && /电磁脉冲/.test(A.emp.banner), A.emp);
    chk(tag + ' 冷却期间再按 F2 被拒绝（蜂群无人机未消耗），5 秒冷却结束后成功释放 6 架无人机',
      A.cdBlock.added === 0 && A.cdBlock.ready.includes('drones') && /冷却/.test(A.cdBlock.toast) && A.drones.added === 6 && !A.drones.ready.includes('drones') && /蜂群无人机/.test(A.drones.banner), { block: A.cdBlock, ok: A.drones });
    chk(tag + ' 迫击炮齐射（F3）落 10 发炮弹、炮火支援（F3）落 8 发炮弹、战机空袭（F3）投 12 枚航弹 + 3 架战机',
      A.mortar.added === 10 && A.arty.added === 8 && A.air.added === 12 && A.air.jets === 3 && /迫击炮/.test(A.mortar.banner) && /炮火/.test(A.arty.banner) && /空袭/.test(A.air.banner), { m: A.mortar, a: A.arty, air: A.air });
    chk(tag + ' 人机连杀奖励随机：3 连杀从 7 技能池随机抽取（多次抽取出现多种技能），非门槛连杀不发；人机释放哨戒机枪后进入 9–15 秒冷却 + 2.5 秒全局锁',
      A.botRand.allPool && A.botRand.uniq >= 3 && A.botRand.noAt4 === null && A.botSentry.added === 1 && A.botSentry.cd >= 9 && A.botSentry.cd <= 15 && Math.abs(A.botSentry.gLock - 2.5) < 0.1 && A.botSentry.queue === 0,
      { rand: A.botRand, sentry: A.botSentry });
    chk(tag + ' 载具实体：G.vehicleResolve / moveActorBody 把角色推出车身；玩家向坦克前进被挡在车身外（不能穿过）',
      A.vehUnit.pushed.z > -2.1 && A.vehUnit.pushed.z < -1.4 && A.vehUnit.botBlocked.z > -4.2 && A.vehPlayer.blocked === true && A.vehPlayer.z > -4.7, { unit: A.vehUnit, player: A.vehPlayer });
    chk(tag + ' 飞行载具（直升机 / 战机）不阻挡地面角色行走', A.vehFly.z < -2.0, A.vehFly);
    chk(tag + ' 小地图：未开枪不显示敌方（含 12m 近距），开火瞬间显示、0.45 秒后立刻消失，脉冲扫描 / 无人侦察机全显',
      A.mm.idle === false && A.mm.idleFar === false && A.mm.fire === true && A.mm.gone === false && A.mm.scan === true && A.mm.uav === true, A.mm);

    // ================= B. 航母登舰梯（装甲模式·蓝鲸军港 200×200） =================
    const B = J(await ev(`JSON.stringify((()=>{
      const out = {};
      const g = G.Game;
      g.startBattle({ mode: 'armor', mapId: 'armornaval', diff: 1, ranked: false, training: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false; g.isTouch = false;
      const p = g.player, S = G.S;
      S.settings.sfx = false; S.settings.autoPath = false; S.settings.autoBattle = false; S.settings.smart = false; S.settings.smartADS = false; S.settings.smartFire = false;
      for (const a of g.actors) if (a.isBot) { a.alive = false; a.vehicle = null; }
      out.mapId = g.map.baseId || g.map.id;
      const ls = g.map.ladders || [], pls = g.map.platforms || [];
      out.nL = ls.length; out.nP = pls.length; out.deckY = pls.length ? pls[0].y : 0;
      out.l0 = ls.length ? { x: ls[0].x, z: ls[0].z, y1: ls[0].y1, topZ: ls[0].topZ } : null;
      const L = ls[0];
      // ---- 玩家：走到梯脚自动向上攀爬到甲板 ----
      p.alive = true; p.vehicle = null; p.hp = p.maxHp; p.medT = 0; p.vaultT = 0; p.slideT = 0; p._ladder = null; p.onGround = true; p.vy = 0;
      p.pos.set(L.x, 0, L.z + 1.0); p.yaw = dirToYaw(L.x - p.pos.x, L.z - p.pos.z);
      g.keys['KeyW'] = true; g.input.jump = false;
      let topped = false, steps = 0;
      for (let i = 0; i < 160; i++) { g.updatePlayer(0.05); steps = i; if (p.pos.y >= L.y1 - 0.03 && p.onGround) { topped = true; break; } }
      g.keys['KeyW'] = false;
      out.pUp = { topped, y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), onGround: p.onGround, steps, ladder: p._ladder == null };
      // 甲板上行走：高度保持 8.4，不被地面墙碰撞体（船体）卡住或掉落
      p.yaw = dirToYaw(1, 0); g.keys['KeyW'] = true;
      for (let i = 0; i < 12; i++) g.updatePlayer(0.05);
      g.keys['KeyW'] = false;
      out.pDeckWalk = { x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), onGround: p.onGround };
      // 玩家沿梯子下到地面
      p.pos.set(L.topX, L.y1, L.topZ); p.onGround = true; p.yaw = dirToYaw(L.x - L.topX, L.z - L.topZ); p._ladder = null;
      g.keys['KeyW'] = true;
      let bottomed = false;
      for (let i = 0; i < 160; i++) { g.updatePlayer(0.05); if (p.pos.y <= 0.03 && p.onGround) { bottomed = true; break; } }
      g.keys['KeyW'] = false;
      out.pDown = { bottomed, y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), ladder: p._ladder == null };
      // 舰载机只能站在甲板上登机（甲板正下方地面不能隔空登机）
      const jets = (g.vehicles || []).filter(v => v.type === 'jet' && (v.padY || 0) > 2);
      const jet = jets[0] || null;
      out.jet = { n: jets.length, padY: jet ? jet.padY : -1, ground: null, deck: null };
      if (jet) {
        p.vehicle = null; p.pos.set(jet.spawnX, 0, jet.spawnZ);
        const fg = g.findNearVehicle(p, 5.2); out.jet.ground = fg ? fg.type : null;
        p.pos.set(jet.spawnX, jet.padY, jet.spawnZ);
        const fd = g.findNearVehicle(p, 5.2); out.jet.deck = fd ? fd.type : null;
      }
      // ---- 人机：走到最近梯子 → 自动爬梯上甲板 ----
      const b = g.actors.find(a => a.isBot);
      b.alive = true; b.vehicle = null; b.hp = b.maxHp; b.stance = 'stand'; b.slideT = 0; b.vaultT = 0; b.onGround = true;
      b.pos.set(L.x, 0, L.z + 0.8); b.vel.x = 0; b.vel.z = 0; b.target = null; b.seesTarget = false; b._climbBot = null;
      b.vehGoal = { x: jet ? jet.spawnX : 0, z: jet ? jet.spawnZ : 0, veh: jet, until: g.time + 120 }; b.vehCd = 0; b.vehCheckT = g.time + 9999;
      let botTopped = false;
      for (let i = 0; i < 160; i++) { g.updateVehicles(0.05); if (b.pos.y >= 8.0 && b.onGround) { botTopped = true; break; } }
      out.bUp = { botTopped, y: +b.pos.y.toFixed(2), x: +b.pos.x.toFixed(2), z: +b.pos.z.toFixed(2), onGround: b.onGround, climbing: b._climbBot != null };
      // 人机上到甲板后走到舰载机旁可正常登机
      if (jet) {
        b.vehGoal = { x: jet.spawnX, z: jet.spawnZ, veh: jet, until: g.time + 120 };
        b.pos.set(jet.spawnX + 1.6, jet.padY, jet.spawnZ + 1.2); b.onGround = true; g.frozenAI = false;
        g.updateVehicles(0.05);
        out.bBoard = { vehicle: b.vehicle ? b.vehicle.type : null, driver: jet.driver === b };
        if (b.vehicle) { g.exitVehicle(b, true); }
      }
      return out;
    })())`));
    try { await b.shot(DIR + 't169_carrier_' + (cfg.m ? 'mobile' : 'desktop') + '.png'); } catch (e) {}

    chk(tag + ' 蓝鲸军港航母：甲板平台 y=8.4 已登记、2 部登舰梯存在', B.mapId === 'armornaval' && B.nL === 2 && B.nP === 1 && Math.abs(B.deckY - 8.4) < 0.01 && Math.abs(B.l0.y1 - 8.4) < 0.01 && B.l0.z > -46 && B.l0.topZ < -46, { id: B.mapId, nL: B.nL, nP: B.nP, deckY: B.deckY, l0: B.l0 });
    chk(tag + ' 玩家朝梯脚走自动攀爬登上甲板（y 0→8.4 且落地站稳），甲板上可正常行走不掉落不卡船体',
      B.pUp.topped && Math.abs(B.pUp.y - 8.4) < 0.05 && B.pUp.onGround && B.pDeckWalk.y > 8.35 && B.pDeckWalk.x > B.l0.x + 0.3, { up: B.pUp, walk: B.pDeckWalk });
    chk(tag + ' 玩家沿梯子可从甲板下到地面（y 8.4→0）', B.pDown.bottomed && B.pDown.y < 0.05, B.pDown);
    chk(tag + ' 舰载机只能站在飞行甲板上登机（甲板下方地面不可隔空登机）', B.jet.n === 2 && B.jet.ground === null && B.jet.deck === 'jet', B.jet);
    chk(tag + ' 人机自动走梯子爬上航母甲板（y→8.0+），并在甲板舰载机旁正常登机',
      B.bUp.botTopped && B.bUp.y >= 8.0 && B.bUp.onGround && B.bUp.climbing === false && (!B.bBoard || B.bBoard.driver === true), { up: B.bUp, board: B.bBoard });
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk(tag + ' 流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 121 批验收：${pass} 通过 / ${fail} 失败 ==`);
if (fails.length) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
