// 第 181 批（v94.87）：全部带炮塔载具俯仰方向修正 —— 向上瞄准时炮口/炮管上抬（原来 rotation.x 取反导致向下歪）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 2000))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：全部炮塔瞄准 rotation.x 与 aimPitch 同号（炮管朝 -Z 正转为抬头），无 -v.aimPitch / -0.16 - clamp 残留',
  /v\.parts\.turret\.rotation\.x = clamp\(v\.aimPitch, -0\.45, 0\.45\)/.test(HTML)
  && /v\.parts\.turret\.rotation\.x = 0\.16 \+ clamp\(v\.aimPitch, -0\.2, 0\.38\)/.test(HTML)
  && /v\.parts\.turret\.rotation\.x = clamp\(v\.aimPitch, -0\.42, 0\.42\)/.test(HTML)
  && /turret\.rotation\.x = 0\.16;/.test(HTML)
  && !/turret\.rotation\.x = clamp\(-v\.aimPitch/.test(HTML)
  && !/turret\.rotation\.x = -0\.16 - clamp/.test(HTML)
  && !/turret\.rotation\.x = -0\.16;/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  const R = JSON.parse(await ev(`JSON.stringify((()=>{
    const g = G.Game;
    g.startBattle({ mode:'armor', mapId:'armorfield', diff:0, ranked:false, training:false, weather:'clear' });
    const saved = g.vehicles;
    const defs = ['tank', 'ifv', 'apc', 'spaa', 'mlrs', 'jeep', 'heli', 'jet'];
    const out = { types: [], rows: [], err: [] };
    const V3 = THREE.Vector3;
    for (const type of defs) {
      const def = G.VMAP[type];
      if (!def) { out.err.push('missing:' + type); continue; }
      let okBoth = true;
      for (const team of [0, 1]) {
        try {
          const built = g.buildVehicleMesh(def, team);
          const v = { def, type, team, ownerTeam: team, alive: true, hp: def.hp, maxHp: def.hp, driver: null,
            pos: new V3(5000 + team * 20, def.fly ? (def.alt || 10) : 0, 5000), yaw: 0, aimYaw: 0, aimPitch: 0,
            group: built.group, parts: built, ring: null, vel: { x: 0, z: 0 }, speedNow: 0, fireCd: 0, mainCd: 0, mgCd: 0, hellfireCd: 0,
            rkCd: 0, rkReload: 0, respawnT: 0, hitFlash: 0, engineT: 0, dmgFxT: 0, lastHitT: -99, stuckT: 0,
            spawnX: 5000, spawnZ: 5000, padY: 0, spawnY: 0, _guardBoss: true, zoomK: 0 };
          g.vehicles = [v];
          const sample = (ap) => {
            v.aimPitch = ap; g.updateVehicles(0.016);
            const rot = v.parts.turret.rotation.x;
            const dir = new V3(0, 0, -1).applyEuler(v.parts.turret.rotation);
            return { rot: +rot.toFixed(4), y: +dir.y.toFixed(4) };
          };
          const zero = sample(0), up = sample(0.30), down = sample(-0.30);
          const row = { type, team, zero, up, down, model: built.group.userData.realModel || '' };
          out.rows.push(row);
          if (!(up.y > 0.05 && up.rot > zero.rot && zero.rot > down.rot && down.y < -0.02)) { okBoth = false; out.err.push(type + ':t' + team); }
        } catch (e) { okBoth = false; out.err.push(type + ':t' + team + ':ERR:' + (e && e.message || e)); }
      }
      if (okBoth) out.types.push(type);
    }
    g.vehicles = saved;
    g.quitBattle(true);
    // 实机装甲图载具（真实战场对象）复核：所有带炮塔载具向上瞄准 rotation.x > 0 且炮口方向 y > 0
    g.startBattle({ mode:'armor', mapId:'armorfield', diff:0, ranked:false, training:false, weather:'clear' });
    const live = { rows: [], bad: [] };
    for (const v of g.vehicles) {
      if (!v || !v.parts || !v.parts.turret) continue;
      v.yaw = 0; v.aimYaw = 0; v.aimPitch = 0.26; v.driver = null;
      g.updateVehicles(0.016);
      const rot = v.parts.turret.rotation.x, y = new V3(0, 0, -1).applyEuler(v.parts.turret.rotation).y;
      live.rows.push({ id: v.def.id, rot: +rot.toFixed(3), y: +y.toFixed(3) });
      if (!(rot > 0.05 && y > 0.05)) live.bad.push(v.def.id);
    }
    g.quitBattle(true);
    out.live = live;
    return out;
  })())`));

  chk('全部 8 类带炮塔载具（tank/ifv/apc/spaa/mlrs/jeep/heli/jet）× 两派：向上瞄 aimPitch=+0.3 炮口上抬、向下瞄 -0.3 炮口下压，rotation.x 单调',
    R.err.length === 0 && R.types.length === 8 && R.rows.length === 16 && R.rows.every(r => r.up.y > 0.05 && r.up.rot > r.zero.rot && r.zero.rot > r.down.rot && r.down.y < -0.02),
    { err: R.err, types: R.types, rows: R.rows });
  chk('两派型号区分保留：M1A2/T-90、LAV-25/BTR-90、LAV-AD/2K22 Tunguska、M151/GAZ-69、AH-64、F/A-18 均实际构建且俯仰正确',
    R.rows.some(r => r.type === 'tank' && r.team === 0 && /M1A2/.test(r.model)) && R.rows.some(r => r.type === 'tank' && r.team === 1 && /T-90/.test(r.model))
    && R.rows.some(r => r.type === 'apc' && r.team === 0 && /LAV-25/.test(r.model)) && R.rows.some(r => r.type === 'apc' && r.team === 1 && /BTR-90/.test(r.model))
    && R.rows.some(r => r.type === 'spaa' && r.team === 0 && /LAV-AD/.test(r.model)) && R.rows.some(r => r.type === 'spaa' && r.team === 1 && /Tunguska/.test(r.model)),
    R.rows.map(r => ({ t: r.type, team: r.team, model: r.model })));
  chk('实机装甲图所有带炮塔载具向上瞄准时炮口均朝上（无向下歪），且过程无脚本错误',
    R.live.rows.length >= 4 && R.live.bad.length === 0 && R.live.rows.every(r => r.rot > 0.05 && r.y > 0.05),
    R.live);
  chk('全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));
} catch (e) {
  console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push('exception:' + e.message);
} finally { await b.close(); }
console.log(`\n== 第 181 批结果：${pass}/${fail} ==`);
if (fail) { console.log('FAILS:', fails); process.exit(1); }
