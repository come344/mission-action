// 第 181 批（v94.87）历史回归：炮管/炮塔俯仰与 aimPitch 同号不反向（第 182 批起坦克/步战/APC/防空改由 barrel 独立俯仰）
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1800))); if (ok) pass++; else { fail++; fails.push(n); } };
chk('源码：炮塔/炮管俯仰与 aimPitch 同号，无 -v.aimPitch / -0.16 - clamp 残留',
  /v\.parts\.barrel\.rotation\.x = clamp\(v\.aimPitch, -0\.42, 0\.42\)/.test(HTML)
  && /v\.parts\.turret\.rotation\.x = clamp\(v\.aimPitch, -0\.45, 0\.45\)/.test(HTML)
  && /v\.parts\.turret\.rotation\.x = 0\.16 \+ clamp\(v\.aimPitch, -0\.2, 0\.38\)/.test(HTML)
  && /turret\.rotation\.x = 0\.16;/.test(HTML)
  && !/turret\.rotation\.x = clamp\(-v\.aimPitch/.test(HTML)
  && !/turret\.rotation\.x = -0\.16 - clamp/.test(HTML));
const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  const R = JSON.parse(await ev(`JSON.stringify((()=>{
    const g=G.Game; g.startBattle({mode:'armor',mapId:'armorfield',diff:0,ranked:false,training:false,weather:'clear'});
    const out={rows:[],bad:[]}; const V3=THREE.Vector3,Q=THREE.Quaternion;
    for(const v of g.vehicles){ if(!v||!v.parts||!v.parts.turret) continue; v.yaw=0;v.aimYaw=0;v.driver=null;
      const sm=(ap)=>{v.aimPitch=ap;g.updateVehicles(0.016);v.group.updateMatrixWorld(true);
        const q=(v.parts.barrel||v.parts.turret).getWorldQuaternion(new Q()); const d=new V3(0,0,-1).applyQuaternion(q);
        return {y:+d.y.toFixed(3),tx:+v.parts.turret.rotation.x.toFixed(3),bx:v.parts.barrel?+v.parts.barrel.rotation.x.toFixed(3):null};};
      const up=sm(0.26),down=sm(-0.26); out.rows.push({id:v.def.id,up,down});
      if(!(up.y>0.05&&down.y<-0.02)) out.bad.push(v.def.id);
    }
    g.quitBattle(true); return out;
  })())`));
  chk('实机装甲图带炮塔载具向上瞄炮口朝上、向下瞄朝下，无反向', R.rows.length>=4 && R.bad.length===0, R);
  chk('全程无脚本错误', b.errors.length===0, b.errors.slice(0,3));
} finally { await b.close(); }
console.log(`\n== 第 181 批历史回归：${pass}/${fail} ==`);
if (fail) { console.log('FAILS:', fails); process.exit(1); }
