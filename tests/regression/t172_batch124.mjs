// 第 124 批（v94.30）验收：
// ① 武直 / 战机 2 号键火箭巢改为左键按住连发：每舱 12 发、300 发/分（0.2s/发）、打空换弹 4 秒
// ② 运行时实测（armornaval 航母甲板上的 jet 与 heli）：3s 内恰好 12 发，间隔 0.2s；6s 时仍在换弹（无新弹）；
//    7.6s 时换弹完成继续连发（≥17 发）
// ③ 双端（PC / 手机）无脚本错误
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

chk('源码：G.ROCKET_POD = { mag: 12, interval: 0.2, reload: 4, rpm: 300 }（12 发 / 300 发/分 / 换弹 4s）',
  /G\.ROCKET_POD = \{ mag: 12, interval: 0\.2, reload: 4, rpm: 300 \};/.test(HTML));
chk('源码：2 号键火箭巢连发门控（rkCd / rkReload / rkAmmo），不再使用旧 mainCd 单发冷却',
  /if \(\(v\.rkCd \|\| 0\) > 0 \|\| \(v\.rkReload \|\| 0\) > 0\) return false;/.test(HTML)
  && /v\.rkAmmo = Math\.max\(0, \(v\.rkAmmo == null \? pod\.mag : v\.rkAmmo\) - 1\); v\.rkCd = pod\.interval;/.test(HTML)
  && /if \(v\.rkAmmo <= 0\) v\.rkReload = pod\.reload;/.test(HTML));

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
      g.startBattle({ mode: 'armor', mapId: 'armornaval', diff: 1, ranked: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false; g.isTouch = ${cfg.m ? 'true' : 'false'};
      const p = g.player;
      const out = {};
      const runPod = (v, label) => {
        if (!v) return { label, missing: true };
        p.alive = true; p.pos.set(v.pos.x, v.padY || 0, v.pos.z);
        const ent = g.enterVehicle(p, v);
        v.selWeapon = 2;
        let simT = 0; const shots = [];
        const orig = g.spawnVehShot.bind(g);
        g.spawnVehShot = function (vv, kind, o, d) { if (kind === 'rocket' && vv === v) shots.push(+simT.toFixed(2)); return orig.apply(g, arguments); };
        p.fireHeld = true;
        const dt = 0.02; let s3 = null, s6 = null;
        for (let i = 0; i < 380; i++) {
          g.updateVehicles(dt); simT += dt;
          if (i === 149) s3 = { n: shots.length, ammo: v.rkAmmo, reload: +(v.rkReload || 0).toFixed(2) };
          if (i === 299) s6 = { n: shots.length, ammo: v.rkAmmo, reload: +(v.rkReload || 0).toFixed(2) };
        }
        const s76 = { n: shots.length, ammo: v.rkAmmo, reload: +(v.rkReload || 0).toFixed(2) };
        p.fireHeld = false; g.spawnVehShot = orig;
        try { g.exitVehicle(p, false); } catch (e) {}
        const gaps = []; for (let i = 1; i < Math.min(12, shots.length); i++) gaps.push(+(shots[i] - shots[i - 1]).toFixed(2));
        return { label, ent: !!ent, s3, s6, s76, gaps, first: shots.slice(0, 12), mag: G.ROCKET_POD };
      };
      out.jet = runPod(g.vehicles.find(x => x.alive && x.def.id === 'jet'), 'jet');
      out.heli = runPod(g.vehicles.find(x => x.alive && x.def.id === 'heli'), 'heli');
      try { g.quitBattle(true); } catch (e) {}
      return out;
    })())`));
    try { await b.shot(DIR + 't172_pod_' + (cfg.m ? 'mobile' : 'desktop') + '.png'); } catch (e) {}

    for (const key of ['jet', 'heli']) {
      const r = R[key] || {};
      const gapsOk = !!r.gaps && r.gaps.length >= 10 && r.gaps.every(g2 => g2 >= 0.18 && g2 <= 0.22);
      chk(tag + ' ' + key + '：3 秒内恰好连发 12 发（300 发/分，间隔 0.2s）、打空后剩余换弹 ' + (r.s3 && r.s3.reload) + 's',
        !!r && r.ent && r.s3 && r.s3.n === 12 && r.s3.ammo === 0 && gapsOk && r.s3.reload > 2.9 && r.s3.reload < 3.6, r);
      chk(tag + ' ' + key + '：6 秒时仍在 4 秒换弹中（不发射）', !!r.s6 && r.s6.n === 12 && r.s6.reload > 0 && r.s6.reload < 1.0, r.s6);
      chk(tag + ' ' + key + '：7.6 秒时换弹完成回到 12 发弹舱并继续连发（累计 ' + (r.s76 && r.s76.n) + ' 发）',
        !!r.s76 && r.s76.n >= 17 && r.s76.n <= 20, r.s76);
    }
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 测试执行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}

await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log('\n==== t172 第124批（v94.30）火箭巢连发：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fail) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
