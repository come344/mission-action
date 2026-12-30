// 第 122 批（v94.28）验收：装甲模式 AH-64 武装直升机改为地面停放 / 地面行驶
// ① 源码：heli 定义 fly:false 且不再有 alt 飞行高度；jet 仍保持飞行
// ② 运行时：生成在地面（y≈0），无人驾驶闲置不升空；玩家上车行驶不抬升，且能前进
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

// 抽取载具表中的 heli / jet 定义片段（避开连杀技能里的同名 id）
const heliM = HTML.match(/\{ id: 'heli', name: 'AH-64[\s\S]*?\},/);
const jetM = HTML.match(/\{ id: 'jet', name: '[^']*'[\s\S]*?\},/);
chk('源码：AH-64 直升机改为 fly:false 且移除 alt 飞行高度（地面停放 / 行驶）',
  !!heliM && /fly: false/.test(heliM[0]) && !/alt:/.test(heliM[0]), heliM && heliM[0].slice(0, 260));
chk('源码：舰载机 jet 仍为 fly:true + alt 飞行高度，未被连带改地面',
  !!jetM && /fly: true/.test(jetM[0]) && /alt: 12\.5/.test(jetM[0]), jetM && jetM[0].slice(0, 260));
chk('源码：直升机描述不再宣称“越障飞行”，改为地面机动',
  !!heliM && /地面机动武装直升机/.test(heliM[0]) && !/可越障飞行/.test(heliM[0]));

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
      const y0 = v.pos.y;
      // 无人驾驶闲置 60 帧：不得升空
      for (let i = 0; i < 60; i++) g.updateVehicles(0.05);
      const idleY = v.pos.y;
      // 上车并前进 40 帧：高度保持地面，且确实向前移动
      p.alive = true; p.pos.set(v.pos.x, 0, v.pos.z); p.yaw = v.yaw + 2.1; v.yaw = 0.8; v.aimYaw = 0.1; p.pitch = 0.25;
      const ent = g.enterVehicle(p, v);
      const x0 = v.pos.x, z0 = v.pos.z;
      if (touch) { g.input.joyY = 1; g.input.joyX = 0; g.updatePlayerVehicle(0.016, p); }
      else { g.keys['KeyW'] = true; g.updatePlayerVehicle(0.016, p); }
      for (let i = 0; i < 40; i++) { g.updatePlayerVehicle(0.016, p); g.updateVehicles(0.05); }
      const yDrive = v.pos.y;
      const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
      const fwd = (v.pos.x - x0) * fx + (v.pos.z - z0) * fz;
      if (touch) { g.input.joyY = 0; g.input.joyX = 0; } else { g.keys['KeyW'] = false; }
      g.updatePlayerVehicle(0.016, p);
      out.tests.push({ y0: +y0.toFixed(2), idleY: +idleY.toFixed(2), yDrive: +yDrive.toFixed(2), fwd: +fwd.toFixed(2), ent: !!ent, fly: !!v.def.fly });
      try { g.quitBattle(true); } catch (e) {}
      return out;
    })())`));
    try { await b.shot(DIR + 't170_heli_ground_' + (cfg.m ? 'mobile' : 'desktop') + '.png'); } catch (e) {}

    const t = R.tests && R.tests[0];
    chk(tag + ' 直升机生成在地面（y≈0），无人闲置不升空',
      !!t && Math.abs(t.y0) < 0.6 && Math.abs(t.idleY) < 0.6 && t.fly === false, R);
    chk(tag + ' 玩家上车后可前进且全程不抬升（y≤0.8）',
      !!t && t.ent && t.fwd > 0.3 && t.yDrive <= 0.8, t);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 测试执行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}

await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log('\n==== t170 第122批（v94.28）：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fail) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
