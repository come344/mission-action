// 第 80 批验收：
// ① 高清天空：默认均衡画质 1024×512、线性过滤、太阳/云/剪影正常（太阳与云的像素断言在 t122/t123/t124）。
// ② 装甲模式载具精细化：10 辆载具全部生成；轮毂随轮（wheels 数量翻倍）、炮塔/炮口/旋翼/LOD 齐全；
//    车轮随速度转动；合批与 LOD 无报错；桌面/手机近景截图。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'armor',mapId:'armorfield',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
    await wait(700);

    const info = J(await ev(`JSON.stringify((()=>{
      const g=G.Game; const vs=g.vehicles||[];
      const by={};
      for(const v of vs){
        const id=v.def&&v.def.id; by[id]=(by[id]||0)+1;
        let meshes=0; v.group.traverse(o=>{ if(o.isMesh) meshes++; });
        const wn=(v.parts&&v.parts.wheels)?v.parts.wheels.length:0;
        const first=v.parts&&v.parts.wheels&&v.parts.wheels[0];
        if(!by[id+'_detail']) by[id+'_detail']={ meshes, wheels:wn, turret:!!(v.parts&&v.parts.turret), muzzle:!!(v.parts&&v.parts.muzzle), rotor:!!(v.parts&&v.parts.rotor), lod:!!(v.group.userData&&v.group.userData.lod), wheelRot:first?+first.rotation.x.toFixed(3):null };
      }
      return { n:vs.length, by, errs:0 };
    })())`));
    chk(tag + ' 装甲模式生成 10 辆载具', info.n === 10, info.n);
    chk(tag + ' 五种载具类型齐全（tank/ifv/jeep/heli/mlrs）', ['tank','ifv','jeep','heli','mlrs'].every(k => info.by[k]), info.by);

    // 轮毂翻倍：轮胎 + 轮毂（tank 8轮→16，ifv/mlrs 6→12，jeep 4→8；heli 无轮）
    const expectW = { tank: 16, ifv: 12, jeep: 8, mlrs: 12, heli: 0 };
    for (const id of ['tank', 'ifv', 'jeep', 'mlrs', 'heli']) {
      const d = info.by[id + '_detail'];
      chk(tag + ' ' + id + ' 细节/部件齐全（轮毂数 ' + expectW[id] + '、炮塔/炮口/LOD）',
        d && d.wheels === expectW[id] && d.turret && d.muzzle && d.lod && (id === 'heli' ? d.rotor : true) && d.meshes >= (id === 'heli' ? 8 : 12), d);
    }

    // 车轮随速度转动（玩家驾驶、给前进输入，多帧加速后 rotation.x 变化）
    const rot = J(await ev(`JSON.stringify((()=>{
      const g=G.Game,p=g.player; const v=g.vehicles.find(x=>x.def.id==='tank');
      v.alive=true; v.driver=p; p.vehicle=v; v.pMoveX=0; v.pMoveZ=-1;
      const before=v.parts.wheels[0].rotation.x;
      for(let i=0;i<12;i++) g.updateVehicles(0.05);
      const after=v.parts.wheels[0].rotation.x;
      const sp=+v.speedNow.toFixed(2);
      v.driver=null; p.vehicle=null; v.pMoveZ=0;
      return { before:+before.toFixed(3), after:+after.toFixed(3), speed:sp, moved:Math.abs(after-before)>0.1 };
    })())`));
    chk(tag + ' 载具车轮随速度滚动（rotation.x 变化）', rot.moved, rot);

    // 炮塔随瞄准转动
    const tur = J(await ev(`JSON.stringify((()=>{
      const g=G.Game; const v=g.vehicles.find(x=>x.def.id==='tank');
      v.aimYaw=v.yaw+0.6; v.aimPitch=0.1;
      g.updateVehicles(0.05);
      return { y:+v.parts.turret.rotation.y.toFixed(3), x:+v.parts.turret.rotation.x.toFixed(3), bx:+(v.parts.barrel?v.parts.barrel.rotation.x:0).toFixed(3) };
    })())`));
    chk(tag + ' 炮塔可随瞄准角转动', Math.abs(tur.y) > 0.2 && Math.abs(tur.x) < 0.001 && Math.abs(tur.bx) > 0.02, tur);

    // 截图：第一人称站到坦克侧前方，无角色遮挡
    await ev(`(()=>{
      const g=G.Game,p=g.player; const v=g.vehicles.find(x=>x.def.id==='tank');
      const fx=-Math.sin(v.yaw), fz=-Math.cos(v.yaw);
      p.pos.set(v.pos.x+fx*8+(-fz)*3.5, 0, v.pos.z+fz*8+fx*3.5);
      p.vel.x=0;p.vel.z=0; p.yaw=Math.atan2(-(v.pos.x-p.pos.x),-(v.pos.z-p.pos.z)); p.pitch=-0.04; p.stance='stand';
      try{ G.S.settings.thirdPerson=false; }catch(e){}
      return 1;
    })()`);
    await wait(900);
    await b.shot(DIR + 't130_veh_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 天空截图：第一人称抬头（pitch 正为仰视）
    await ev(`(()=>{
      const g=G.Game,p=g.player;
      p.pos.set(0,0,0); p.vel.x=0;p.vel.z=0; p.yaw=0.6; p.pitch=0.62;
      try{ G.S.settings.thirdPerson=false; }catch(e){}
      return 1;
    })()`);
    await wait(700);
    await b.shot(DIR + 't130_sky_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 天空平视（地平线/云带）
    await ev(`(()=>{
      const g=G.Game,p=g.player;
      p.pos.set(0,0,0); p.vel.x=0;p.vel.z=0; p.yaw=0.6; p.pitch=0.02;
      return 1;
    })()`);
    await wait(600);
    await b.shot(DIR + 't130_hor_' + (cfg.m ? 'mb' : 'pc') + '.png');

    chk(tag + ' 全程无脚本错误（含合批/LOD/载具更新）', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { fail++; fails.push(tag + ' 异常 ' + e.message); console.log('  FAIL ' + tag + ' 异常 :: ' + e.message); }
  finally { await b.close(); }
}
console.log('\n==== t130 第80批：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);