// 第 123 批（v94.29）验收：
// ① 载具不能穿过载具（driveVehicle 地面分支：车身 3 圆互斥推出）
// ② 哨戒机枪射速强化（玩家 0.20→0.10s / 人机 0.34→0.18s），实测 1.2 秒内打出 ≥10 发
// ③ 天梯排行榜人机数据动态化（每分钟刷新桶，人机 RP 随时间平滑波动；同一分钟可复现）
// ④ 双端（PC / 手机）无脚本错误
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

chk('源码：driveVehicle 地面分支加入载具↔载具实体互斥（G.vehGrounded + 3 圆推出）',
  /第 123 批：载具实体碰撞 —— 地面载具之间也不能互相穿过/.test(HTML) && /G\.vehGrounded = function/.test(HTML));
chk('源码：哨戒机枪射速强化（玩家 0.10s / 人机 0.18s）',
  /interval: owner\.isBot \? 0\.18 : 0\.1/.test(HTML));
chk('源码：天梯榜人机 RP 动态化（stamp 含 60 秒刷新桶 + 平滑漂移）',
  /Math\.floor\(nowMs \/ 60000\)/.test(HTML) && /第 123 批：天梯人机数据动态化/.test(HTML));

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
      const g = G.Game;
      try { g.quitBattle(true); } catch (e) {}
      const out = {};
      g.startBattle({ mode: 'armor', mapId: 'armorfield', diff: 1, ranked: false });
      g.frozenAI = false; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      const p = g.player; p.alive = true;
      // ---------- ① 载具不能穿过载具 ----------
      const grounds = g.vehicles.filter(v => v.alive && v.def && !v.def.fly);
      const a = grounds[0], b2 = grounds.find(v => v !== a && v.def.radius <= 2.0) || grounds[1];
      const c = g.map.nav && g.map.nav.nearestOpen ? g.map.nav.nearestOpen(0, 0, 40) : { x: 0, z: 0 };
      a.pos.set(c.x, 0, c.z); a.yaw = 0; a.vel.x = 0; a.vel.z = 0; a.aimYaw = 0;
      b2.pos.set(c.x + 9, 0, c.z); b2.yaw = 0; b2.vel.x = 0; b2.vel.z = 0;
      let minD = 1e9, crossed = false, crossDz = null, minDzCorridor = 1e9;
      for (let i = 0; i < 160; i++) {
        g.driveVehicle(b2, 0.05, -1, 0);
        const dx = b2.pos.x - a.pos.x, dz = b2.pos.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        minD = Math.min(minD, d);
        if (Math.abs(dz) < 1.4) minDzCorridor = Math.min(minDzCorridor, d);   // 正对车头走廊内不允许有任何穿插
        if (dx < -0.5 && crossDz == null) { crossed = true; crossDz = Math.abs(dz); }
      }
      out.veh = { a: a.def.id, b: b2.def.id, minD: +minD.toFixed(2), crossed, crossDz: crossDz == null ? null : +crossDz.toFixed(2), corridor: +(minDzCorridor === 1e9 ? 0 : minDzCorridor).toFixed(2), dx: +(b2.pos.x - a.pos.x).toFixed(2) };
      // ---------- ② 哨戒机枪射速 ----------
      g.turrets = g.turrets || [];
      g.spawnTurret(p); const u = g.turrets[g.turrets.length - 1];
      const botA = g.actors.find(x => x.isBot && x.alive);
      g.spawnTurret(botA); const ub = g.turrets[g.turrets.length - 1];
      // 前 5 米放一个 9000 血敌人，1.2 秒统计命中发数
      const e = g.actors.find(x => x.isBot && x.alive && g.isEnemy(p, x));
      let shots = 0, intervalP = u.interval, intervalB = ub.interval;
      if (e) {
        e.maxHp = 9000; e.hp = 9000; e.alive = true; e.pos.set(u.x + 5, 0, u.z); e.vehicle = null;
        const oldLos = g.losBetween; g.losBetween = () => true;
        const origTake = e.takeDamage.bind(e);
        e.takeDamage = (dm, o, info) => { if (info && info.weapon === 'streak_turret') shots++; return origTake(dm, o, info); };
        u.cd = 0;
        for (let i = 0; i < 60; i++) g.updateTurrets(0.02);
        e.takeDamage = origTake; g.losBetween = oldLos;
        e.hp = Math.min(e.hp, 100);
      }
      out.sentry = { intervalP, intervalB, shots };
      // ---------- ③ 天梯人机数据动态 ----------
      const T0 = 1767000000000;
      const map = (ts) => G.getTierBoard(true, ts).list.filter(x => !x.isPlayer).map(x => [x.name, x.rp, x.tierLabel]);
      const A = map(T0), A2 = map(T0), B = map(T0 + 2 * 3600 * 1000), C = map(T0 + 2 * 3600 * 1000 + 5 * 60000);
      let diffAB = 0, diffBC = 0, sameAA = 0, tierOk = 0;
      for (let i = 0; i < A.length; i++) {
        if (A[i][1] === A2[i][1]) sameAA++;
        if (A[i][1] !== B[i][1]) diffAB++;
        if (B[i][1] !== C[i][1]) diffBC++;
        const tt = G.tierOf(B[i][1]);
        if (B[i][2] === tt.name + ' ' + tt.div) tierOk++;
      }
      out.ladder = { n: A.length, sameAA, diffAB, diffBC, tierOk };
      try { g.quitBattle(true); } catch (err) {}
      return out;
    })())`));
    try { await b.shot(DIR + 't171_batch123_' + (cfg.m ? 'mobile' : 'desktop') + '.png'); } catch (e) {}
    const v = R.veh || {}, s = R.sentry || {}, l = R.ladder || {};
    chk(tag + ' 载具不能穿过载具：' + (v.a || '?') + '/' + (v.b || '?') + ' 全程无穿插（最小圆心距 ' + v.minD + 'm ≥ 3.2m），仅能绕行（越过后侧偏 ' + v.crossDz + 'm）',
      !!v && v.minD >= 3.2 && (!v.crossed || v.crossDz > 1.2) && (v.corridor === 0 || v.corridor >= 3.2), v);
    chk(tag + ' 哨戒机枪射速强化：玩家 interval=' + s.intervalP + ' / 人机 interval=' + s.intervalB,
      s.intervalP === 0.1 && s.intervalB === 0.18, s);
    chk(tag + ' 哨戒机枪实测 1.2 秒命中 ' + s.shots + ' 发（旧 0.2s 射速约 6 发，要求 ≥10）', s.shots >= 10, s);
    chk(tag + ' 天梯人机数据动态：同一分钟可复现（' + l.sameAA + '/' + l.n + '），2 小时后 ' + l.diffAB + ' 名、5 分钟后 ' + l.diffBC + ' 名 RP 变化',
      l.n === 100 && l.sameAA === 100 && l.diffAB >= 20 && l.diffBC >= 10, l);
    chk(tag + ' 天梯人机段位随动态 RP 同步重算（' + l.tierOk + '/' + l.n + '）', l.tierOk === l.n, l);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 测试执行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}

await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log('\n==== t171 第123批（v94.29）：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fail) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
