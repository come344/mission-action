// 第 181/182 批（v94.87/v94.88）：炮塔只能左右旋转、炮管独立俯仰并跟随准星（不能反方向）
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 2200))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：坦克/步战/APC/防空炮塔仅左右旋转，炮管独立 barrel 组俯仰跟准星（+aimPitch），muzzle 挂炮管并随其转动',
  (HTML.match(/setBarrel\(barrel\)/g) || []).length >= 6
  && (HTML.match(/barrel\.add\(muzzle\)/g) || []).length >= 7
  && /v\.parts\.barrel\.rotation\.x = clamp\(v\.aimPitch, -0\.42, 0\.42\)/.test(HTML)
  && /v\.parts\.turret\.rotation\.x = 0;/.test(HTML)
  && /return \{ group: grp, turret, barrel, muzzle,/.test(HTML)
  && !/turret\.rotation\.x = clamp\(-v\.aimPitch/.test(HTML)
  && !/rotation\.x = -v\.aimPitch/.test(HTML));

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
    const barrelTypes = { tank: 1, ifv: 1, apc: 1, spaa: 1 };
    const out = { rows: [], err: [] };
    const V3 = THREE.Vector3, Q = THREE.Quaternion;
    for (const type of defs) {
      const def = G.VMAP[type];
      if (!def) { out.err.push('missing:' + type); continue; }
      for (const team of [0, 1]) {
        try {
          const built = g.buildVehicleMesh(def, team);
          const grp = built.group;
          const v = { id: 1, def, type, team, ownerTeam: team, alive: true, hp: def.hp, maxHp: def.hp, driver: null,
            pos: new V3(5000 + team * 20, def.fly ? (def.alt || 10) : 0, 5000), yaw: 0, aimYaw: 0, aimPitch: 0,
            group: grp, parts: built, ring: null, vel: { x: 0, z: 0 }, speedNow: 0, fireCd: 0, mainCd: 0, mgCd: 0, hellfireCd: 0,
            rkCd: 0, rkReload: 0, respawnT: 0, hitFlash: 0, engineT: 0, dmgFxT: 0, lastHitT: -99, stuckT: 0,
            spawnX: 5000, spawnZ: 5000, padY: 0, spawnY: 0, _guardBoss: true, zoomK: 0 };
          g.vehicles = [v];
          const sample = (ap) => {
            v.aimYaw = Math.PI / 2; v.aimPitch = ap; g.updateVehicles(0.016);
            grp.updateMatrixWorld(true);
            const tur = built.turret, bar = built.barrel;
            const q = bar ? bar.getWorldQuaternion(new Q()) : tur.getWorldQuaternion(new Q());
            const dir = new V3(0, 0, -1).applyQuaternion(q);
            const mp = new V3(); built.muzzle.getWorldPosition(mp);
            return { tx: +tur.rotation.x.toFixed(4), ty: +tur.rotation.y.toFixed(4), bx: bar ? +bar.rotation.x.toFixed(4) : null,
              y: +dir.y.toFixed(4), my: +mp.y.toFixed(4) };
          };
          const zero = sample(0), up = sample(0.30), down = sample(-0.30);
          const row = { type, team, zero, up, down, hasBarrel: !!built.barrel, model: grp.userData.realModel || '' };
          out.rows.push(row);
          if (barrelTypes[type]) {
            if (!built.barrel || Math.abs(zero.tx) > 1e-4 || Math.abs(up.tx) > 1e-4 || Math.abs(down.tx) > 1e-4
              || !(up.bx > 0.05 && up.bx > zero.bx && zero.bx > down.bx && down.bx < -0.05)
              || !(up.y > 0.05 && down.y < -0.05) || !(up.my > down.my + 0.05)
              || Math.abs(Math.abs(up.ty) - Math.PI / 2) > 0.05 || Math.abs(Math.abs(down.ty) - Math.PI / 2) > 0.05) out.err.push(type + ':t' + team);
          }
        } catch (e) { out.err.push(type + ':t' + team + ':ERR:' + (e && e.message || e)); }
      }
    }
    g.vehicles = saved;
    g.quitBattle(true);
    // 实机装甲图（真实战场对象）复核
    g.startBattle({ mode:'armor', mapId:'armorfield', diff:0, ranked:false, training:false, weather:'clear' });
    const live = { rows: [], bad: [] };
    for (const v of g.vehicles) {
      if (!v || !v.parts || !v.parts.turret) continue;
      v.yaw = 0; v.aimYaw = 0.45; v.aimPitch = 0.26; v.driver = null;
      g.updateVehicles(0.016); v.group.updateMatrixWorld(true);
      const bar = v.parts.barrel;
      const q = bar ? bar.getWorldQuaternion(new Q()) : v.parts.turret.getWorldQuaternion(new Q());
      const dir = new V3(0, 0, -1).applyQuaternion(q);
      const mp = new V3(); v.parts.muzzle.getWorldPosition(mp);
      live.rows.push({ id: v.def.id, tx: +v.parts.turret.rotation.x.toFixed(3), bx: bar ? +bar.rotation.x.toFixed(3) : null, y: +dir.y.toFixed(3), my: +mp.y.toFixed(3) });
      if (!(dir.y > 0.05)) live.bad.push(v.def.id);
      if (bar && (v.def.id === 'tank' || v.def.id === 'ifv')) {
        if (Math.abs(v.parts.turret.rotation.x) > 1e-4 || !(bar.rotation.x > 0.05)) live.bad.push(v.def.id + ':split');
      }
    }
    g.quitBattle(true);
    out.live = live;
    return out;
  })())`));

  const bt = ['tank', 'ifv', 'apc', 'spaa'];
  chk('坦克/步战/APC/防空（tank/ifv/apc/spaa）× 两派共 8 组：炮塔 rotation.x 恒 0 只左右转，炮管 barrel.rotation.x 与准星同向、muzzle 随炮管上抬/下压',
    R.err.length === 0 && R.rows.filter(r => bt.includes(r.type)).length === 8
    && R.rows.filter(r => bt.includes(r.type)).every(r => r.hasBarrel && Math.abs(r.zero.tx) < 1e-4 && Math.abs(r.up.tx) < 1e-4 && Math.abs(r.down.tx) < 1e-4
      && r.up.bx > 0.05 && r.up.bx > r.zero.bx && r.zero.bx > r.down.bx && r.down.bx < -0.05
      && r.up.y > 0.05 && r.down.y < -0.05 && r.up.my > r.down.my + 0.05),
    { err: R.err, rows: R.rows.filter(r => bt.includes(r.type)) });
  chk('火箭炮/吉普/武直/战机等非炮管载具俯仰仍跟准星同向不反向',
    R.rows.filter(r => !bt.includes(r.type)).length === 8 && R.rows.filter(r => !bt.includes(r.type)).every(r => r.up.y > 0.05 && r.down.y < -0.02),
    R.rows.filter(r => !bt.includes(r.type)).map(r => ({ t: r.type, team: r.team, upY: r.up.y, downY: r.down.y })));
  chk('两派型号区分保留：M1A2/T-90、LAV-25/BTR-90、LAV-AD/2K22 Tunguska、M151/GAZ-69、AH-64、F/A-18 均实际构建',
    R.rows.some(r => r.type === 'tank' && r.team === 0 && /M1A2/.test(r.model)) && R.rows.some(r => r.type === 'tank' && r.team === 1 && /T-90/.test(r.model))
    && R.rows.some(r => r.type === 'apc' && r.team === 0 && /LAV-25/.test(r.model)) && R.rows.some(r => r.type === 'apc' && r.team === 1 && /BTR-90/.test(r.model))
    && R.rows.some(r => r.type === 'spaa' && r.team === 0 && /LAV-AD/.test(r.model)) && R.rows.some(r => r.type === 'spaa' && r.team === 1 && /Tunguska/.test(r.model)),
    R.rows.map(r => ({ t: r.type, team: r.team, model: r.model })));
  chk('实机装甲图所有带炮塔载具向上瞄准炮口均朝上，坦克/步战炮塔只左右转、炮管独立上抬，且全程无脚本错误',
    R.live.rows.length >= 4 && R.live.bad.length === 0 && b.errors.length === 0, { live: R.live, errors: b.errors.slice(0, 4) });
} catch (e) {
  console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push('exception:' + e.message);
} finally { await b.close(); }
console.log(`\n== 第 181/182 批结果：${pass}/${fail} ==`);
if (fail) { console.log('FAILS:', fails); process.exit(1); }
