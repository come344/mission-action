// 第 122 批（v94.28）→ 第 123 批（v94.29）修订验收：装甲模式 AH-64 武装直升机「地面登机 → 升空飞行打击」
// ① 源码：heli fly:true + alt:10.5 + vtol:true（地面停放，登机后起转升空）；jet 保持 fly:true alt:12.5
// ② 运行时：生成在地面（y≈0），无人闲置不升空；玩家登机后先起转再爬升到空中（y>5）并可前进；
//    玩家下车后自动降落回地面（air=false）；人机同样可以登机并升空
// ③ 双端（PC 键鼠 / 手机摇杆）无脚本错误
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1900))); if (ok) pass++; else { fail++; fails.push(n); } };

const heliM = HTML.match(/\{ id: 'heli', name: 'AH-64[\s\S]*?\},/);
const jetM = HTML.match(/\{ id: 'jet', name: '[^']*'[\s\S]*?\},/);
chk('源码：AH-64 直升机 fly:true + alt:10.5 + vtol:true（地面停放 / 登机后升空）',
  !!heliM && /fly: true/.test(heliM[0]) && /alt: 10\.5/.test(heliM[0]) && /vtol: true/.test(heliM[0]), heliM && heliM[0].slice(0, 260));
chk('源码：舰载机 jet 仍为 fly:true + alt 12.5，未被连带改动',
  !!jetM && /fly: true/.test(jetM[0]) && /alt: 12\.5/.test(jetM[0]) && !/vtol/.test(jetM[0]), jetM && jetM[0].slice(0, 260));
chk('源码：直升机描述为“垂直起降 / 地面登机 → 升空飞行打击”', !!heliM && /垂直起降/.test(heliM[0]) && /地面登机/.test(heliM[0]));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const R = J(await ev(`JSON.stringify((()=>{
      const g = G.Game, touch = ${cfg.m ? 'true' : 'false'};
      try { g.quitBattle(true); } catch (e) {}
      const out = { tests: [] };
      g.startBattle({ mode: 'armor', mapId: 'armorfield', diff: 1, ranked: false });
      g.frozenAI = false; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false; g.isTouch = touch;
      const p = g.player;
      const v = g.vehicles.find(x => x.alive && x.def.id === 'heli');
      if (!v) return { missing: true, n: g.vehicles.length };
      const y0 = v.pos.y, air0 = !!v.air, gr0 = G.vehGrounded(v);
      // 无人驾驶闲置 60 帧：不得升空
      for (let i = 0; i < 60; i++) g.updateVehicles(0.05);
      const idleY = v.pos.y, idleAir = !!v.air;
      // 玩家上车：先起转 0.55s 再爬升；前进 40 帧后应已在空中且确实向前移动
      p.alive = true; p.pos.set(v.pos.x, 0, v.pos.z); p.yaw = v.yaw + 2.1; v.yaw = 0.8; v.aimYaw = 0.1; p.pitch = 0.25;
      const ent = g.enterVehicle(p, v);
      const airAfterBoard = !!v.air, grAfterBoard = G.vehGrounded(v);
      const x0 = v.pos.x, z0 = v.pos.z;
      if (touch) { g.input.joyY = 1; g.input.joyX = 0; g.updatePlayerVehicle(0.016, p); }
      else { g.keys['KeyW'] = true; g.updatePlayerVehicle(0.016, p); }
      for (let i = 0; i < 40; i++) { g.updatePlayerVehicle(0.016, p); g.updateVehicles(0.05); }
      const yDrive = v.pos.y, airDrive = !!v.air, grDrive = G.vehGrounded(v);
      const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
      const fwd = (v.pos.x - x0) * fx + (v.pos.z - z0) * fz;
      if (touch) { g.input.joyY = 0; g.input.joyX = 0; } else { g.keys['KeyW'] = false; }
      // 下车：直升机自动降落回地面
      g.updatePlayerVehicle(0.016, p);
      g.exitVehicle(p, false);
      for (let i = 0; i < 200; i++) g.updateVehicles(0.05);
      const yLand = v.pos.y, airLand = !!v.air, grLand = G.vehGrounded(v);
      // 人机登机 → 同样升空飞行
      let botRes = { ok: false };
      const bot = g.actors.find(a => a.isBot && a.alive && !a.vehicle && a.team === v.team);
      if (bot) {
        bot.pos.set(v.pos.x, v.padY || 0, v.pos.z); bot.hp = Math.max(bot.hp, 60);
        const e2 = g.enterVehicle(bot, v);
        for (let i = 0; i < 80; i++) g.updateVehicles(0.05);
        botRes = { ent: !!e2, y: +v.pos.y.toFixed(2), air: !!v.air, driver: v.driver === bot, gr: G.vehGrounded(v) };
        try { g.exitVehicle(bot, true); } catch (e) {}
      }
      out.tests.push({
        y0: +y0.toFixed(2), air0, gr0, idleY: +idleY.toFixed(2), idleAir,
        ent: !!ent, airAfterBoard, grAfterBoard, yDrive: +yDrive.toFixed(2), airDrive, grDrive, fwd: +fwd.toFixed(2),
        yLand: +yLand.toFixed(2), airLand, grLand, botRes
      });
      try { g.quitBattle(true); } catch (e) {}
      return out;
    })())`));
    try { await b.shot(DIR + 't170_heli_vtol_' + (cfg.m ? 'mobile' : 'desktop') + '.png'); } catch (e) {}

    const t = R.tests && R.tests[0];
    chk(tag + ' 直升机停机坪生成在地面（y≈0），无人闲置不升空',
      !!t && Math.abs(t.y0) < 0.6 && Math.abs(t.idleY) < 0.6 && t.air0 === false && t.idleAir === false && t.gr0 === true, R);
    chk(tag + ' 玩家地面登机 → 起转升空（y>5、air=true、不再阻挡地面单位）并可前进',
      !!t && t.ent && t.airAfterBoard === true && t.yDrive > 5 && t.airDrive === true && t.grDrive === false && t.fwd > 0.3, t);
    chk(tag + ' 玩家下车后自动降落回地面（y≈0、air=false）',
      !!t && t.yLand < 0.6 && t.airLand === false && t.grLand === true, t);
    chk(tag + ' 人机登机 → 同样升空飞行打击（y>4、air=true）',
      !!t && t.botRes && t.botRes.ent && t.botRes.driver && t.botRes.air && t.botRes.y > 4, t && t.botRes);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 测试执行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}

await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log('\n==== t170 第123批（v94.29）直升机地面登机→升空：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fail) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
