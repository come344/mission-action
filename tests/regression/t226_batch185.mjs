// 第 185 批（v94.91）验收：自动战斗全地图防卡墙 + 载具 AI 前瞻避障（墙体 / 障碍 / 其他载具 / 地图边界）
// 覆盖：静态源码断言、载具阻挡探测、遇墙/遇车绕行不反向、人机载具直接驾驶不卡死、玩家自动战斗顶墙脱困字段。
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1600))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：载具 AI 前瞻阻挡探测 aiVehicleBlockedAt 存在，检查地图边界 / 静态碰撞体 / 其他存活贴地载具（含 0.55×tau 速度预测与 3 圆车身）',
  /aiVehicleBlockedAt\(v, x, z, tau\)/.test(HTML) && /map\.size \/ 2 - def\.radius \* 0\.8 - 0\.8/.test(HTML)
  && /colPointHit\(c, x, z, rad\)/.test(HTML) && /ov\.vel\.x \|\| 0\) \* k/.test(HTML) && /for \(let s = -1; s <= 1; s\+\+\)/.test(HTML));
chk('源码：载具方向决策 aiVehicleSteer 存在（5 点前瞻 / 12 候选方向 / 全堵刹停 / 卡住快速换边 / 大角度收油）',
  /aiVehicleSteer\(v, dt, dx, dz, magScale\)/.test(HTML) && /const fr = \[0\.16, 0\.32, 0\.52, 0\.76, 1\.0\]/.test(HTML)
  && /const angles = \[0, 24, -24, 48, -48, 76, -76, 112, -112, 150, -150, 180\]/.test(HTML)
  && /chosen\.bl >= 4/.test(HTML) && /_aiFlipT/.test(HTML) && /Math\.abs\(chosen\.deg\) >= 100 \? 0\.85 : 1/.test(HTML));
chk('源码：玩家自动载具 AI 与 bot 载具 AI 均接入 aiVehicleSteer，旧 stuckT 简单侧移移除，弃车阈值放宽（stuckT>2.8 / _aiDeadT>2.4）',
  (HTML.match(/this\.aiVehicleSteer\(v, dt, mx, mz\)/g) || []).length >= 2
  && /const stuck = v\.stuckT > 2\.8 \|\| \(v\._aiDeadT \|\| 0\) > 2\.4;/.test(HTML)
  && /v\.stuckT > 2\.8 \|\| \(v\._aiDeadT \|\| 0\) > 2\.4/.test(HTML)
  && !/v\.stuckT > 0\.7 && !v\._aiSideT/.test(HTML) && /this\.map\.nav\.nearestOpen\(bot\.vehPatrol\.x, bot\.vehPatrol\.z, 12\)/.test(HTML)
  && /v\._aiMoveCache = null; v\._aiSteerT = 0; v\._aiStuckT = 0; v\._aiDeadT = 0; v\._aiAvoidSide = 0; v\._aiFlipT = 0; v\._aiSideKeep = 0;/.test(HTML));
chk('源码：玩家自动战斗顶墙脱困（_autoEscT / _autoBlockT 8 向探测）与人机交火顶墙脱困（_wallEscT / _combatBlockT）已接入且复活清零',
  /_autoEscT/.test(HTML) && /_autoBlockT/.test(HTML) && /_wallEscT/.test(HTML) && /_combatBlockT/.test(HTML)
  && /if \(p\._wallEscT > 0\)|_wallEscT > 0/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(url);
    for (let i = 0; i < 280; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const out = J(await ev(`JSON.stringify((()=>{
      const g = G.Game, o = {};
      g.startBattle({ mode: 'armor', mapId: 'armorfield', diff: 1, ranked: false, training: false });
      g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = false;
      g.player.autoBattle = false; g.player.smart = false; g.player.autoPath = false; g.player._vehScanT = 1e9;
      const vs = g.vehicles || [], map = g.map, cols = map.colliders || [];
      o.vehN = vs.length;
      // 找一个地面载具作模板
      const v0 = vs.find(v => v.def && !v.def.fly);
      o.base = v0 ? v0.def.id : null;
      // 1) 阻挡探测：建筑碰撞体中心 / 地图外 / 开阔停机坪
      const c = cols.find(c => c.shape !== 'cyl' && c.top >= 1.5 && (c.miny || 0) < 1.0 && (c.maxx - c.minx) >= 3 && (c.maxz - c.minz) >= 3
        && c.minx > -map.size / 2 + 20 && c.maxx < map.size / 2 - 8 && c.minz > -map.size / 2 + 10 && c.maxz < map.size / 2 - 10 && c.x < -20);
      let fake = v0 ? { def: v0.def, pos: { x: 0, y: 0, z: 0 }, yaw: 0, heading: 0, vel: { x: 0, z: 0 }, speedNow: 5, stuckT: 0, team: v0.team } : null;
      o.col = c ? { x: +(c.x || 0).toFixed(1), z: +(c.z || 0).toFixed(1) } : null;
      o.hitCol = !!(fake && c && g.aiVehicleBlockedAt(fake, c.x, c.z, 0.4));
      o.hitEdge = !!(fake && g.aiVehicleBlockedAt(fake, 9999, 0, 0.2));
      // 在 v0 原位（停机坪净空）测试不误判
      o.freePad = !!(v0 && !g.aiVehicleBlockedAt(v0, v0.pos.x, v0.pos.z, 0.05));
      // 与其他载具重叠必判阻挡
      const ov = vs.find(v => v !== v0 && v.def && !v.def.fly && v.alive);
      o.hitVeh = !!(fake && ov && g.aiVehicleBlockedAt(fake, ov.pos.x, ov.pos.z, 0.05));
      // 2) 开阔直行：搜索一个前方 20m 无阻挡且周围无车的开阔点
      let open = null;
      if (fake) {
        fake._aiMoveCache = null; fake._aiSteerT = 0; fake._aiStuckT = 0; fake._aiDeadT = 0; fake._aiAvoidSide = 0; fake._aiFlipT = 0; fake._aiSideKeep = 0;
        for (let r = 5; r <= 55 && !open; r += 4) for (let a = 0; a < 16 && !open; a++) {
          const ang = a * Math.PI / 8, x = Math.cos(ang) * r, z = Math.sin(ang) * r;
          if (Math.abs(x) > 80 || Math.abs(z) > 80) continue;
          let ok = true; for (let d = 1; d <= 20; d += 3) if (g.aiVehicleBlockedAt(fake, x + d, z, d / 5)) { ok = false; break; }
          if (ok) open = { x, z };
        }
        if (open) {
          fake.pos.x = open.x; fake.pos.z = open.z; fake.speedNow = 5; fake.stuckT = 0; fake._aiMoveCache = null; fake._aiSteerT = 0; fake._aiStuckT = 0; fake._aiDeadT = 0;
          const r1 = g.aiVehicleSteer(fake, 0.016, 1, 0);
          o.open = { ok: Math.abs(r1.x - 1) < 1e-3 && Math.abs(r1.z) < 1e-3, x: +r1.x.toFixed(3), z: +r1.z.toFixed(3) };
        }
      }
      // 3) 遇墙绕行：把车放在盒状建筑左侧外 7m，朝 +x 直冲建筑，必须立即偏转而不是直行/反向 180 退化
      if (fake && c) {
        let wx = null;
        for (let off = 7; off <= 13 && !wx; off += 1) { const x = c.minx - off, z = c.z; if (Math.abs(x) > map.size / 2 - 4) continue; if (!g.aiVehicleBlockedAt(fake, x, z, 0.05)) wx = { x, z }; }
        if (wx) {
          fake.pos.x = wx.x; fake.pos.z = wx.z; fake.speedNow = 6; fake.stuckT = 0; fake._aiMoveCache = null; fake._aiSteerT = 0; fake._aiStuckT = 0; fake._aiDeadT = 0; fake._aiAvoidSide = 0; fake._aiSideKeep = 0;
          const rw = g.aiVehicleSteer(fake, 0.016, 1, 0);
          const deg = Math.atan2(rw.z, rw.x) * 180 / Math.PI;
          o.wall = { ok: Math.abs(deg) > 10 && Math.abs(rw.x) + Math.abs(rw.z) > 0.5, deg: +deg.toFixed(1), x: +rw.x.toFixed(2), z: +rw.z.toFixed(2), cache: fake._aiMoveCache ? fake._aiMoveCache.deg : null };
        }
      }
      // 4) 人机直接驾驶地面载具：清空敌对关系后按巡逻目标直行，遇障碍应绕行、不弃车
      if (v0) {
        for (const a of g.actors) a.team = 0;
        const bot = g.actors.find(a => a.isBot && a.alive);
        if (bot && g.enterVehicle(bot, v0)) {
          v0.hp = 999999; v0.maxHp = 999999; v0.team = 0; v0.ownerTeam = 0;
          bot.vehTarget = null; bot.vehPatrolT = 99;
          const tp = map.nav && map.nav.nearestOpen ? (map.nav.nearestOpen(-55, 0, 14) || { x: -55, z: 0 }) : { x: -55, z: 0 };
          bot.vehPatrol = { x: tp.x, z: tp.z };
          const sx = v0.pos.x, sz = v0.pos.z; let maxDead = 0, still = true, stuckEv = 0;
          for (let i = 0; i < 450; i++) { g.updateBotVehicle(v0, 1 / 30); maxDead = Math.max(maxDead, v0._aiDeadT || 0); if ((v0._aiStuckT || 0) > 0.55) stuckEv++; }
          const moved = Math.hypot(v0.pos.x - sx, v0.pos.z - sz);
          o.botDrive = { moved: +moved.toFixed(1), driver: v0.driver === bot, still: v0.driver === bot, maxDead: +maxDead.toFixed(2), stuckEv, type: v0.def.id };
        }
      }
      // 5) 玩家自动载具 AI 在装甲模式激活（智能战斗开关）
      g.player.autoBattle = false; g.player.smart = false; g.player.autoPath = false;
      const off1 = g.playerAutoVehicleOn(g.player);
      g.player.smart = true; const on1 = g.playerAutoVehicleOn(g.player);
      g.player.smart = false; g.player.autoBattle = true; const on2 = g.playerAutoVehicleOn(g.player);
      o.autoVeh = { off: off1, on: on1, onBattle: on2 };
      return o;
    })())`));
    chk(tag + ' 装甲图 armorfield 生成 10 台载具，且存在地面载具', out.vehN === 10 && !!out.base, out);
    chk(tag + ' aiVehicleBlockedAt：建筑碰撞体中心 / 地图外越界 / 与友车重叠均判阻挡；停机坪净空不误判',
      out.hitCol === true && out.hitEdge === true && out.hitVeh === true && out.freePad === true, out);
    chk(tag + ' aiVehicleSteer 开阔直行：前方 20m 无阻挡时直接按原方向输出（不抖动、不偏转）',
      !!(out.open && out.open.ok), out.open);
    chk(tag + ' aiVehicleSteer 遇墙绕行：朝建筑直冲时立即选出侧向绕行方向（偏转 >10°，非直线/非全停）',
      !!(out.wall && out.wall.ok), out.wall);
    chk(tag + ' 人机直接驾驶地面载具 15s：绕障持续前进 ≥8m、未长时间无法移动（_aiDeadT<1.6）、未弃车',
      !!(out.botDrive && out.botDrive.moved >= 8 && out.botDrive.still === true && out.botDrive.maxDead < 1.6), out.botDrive);
    chk(tag + ' 玩家自动载具 AI 开关：智能/自动战斗关闭时 false，开启后 true',
      out.autoVeh && out.autoVeh.off === false && out.autoVeh.on === true && out.autoVeh.onBattle === true, out.autoVeh);
    await b.shot(DIR + 't226_armorfield_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 720, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
