// 第 81 批验收：
// ① 高清天空：三层云（高空卷云 / 中层积云 / 低空碎云）纵向分布、五段渐变天顶更深、太阳双层光晕；阴天 / 夜景兼容；低画质纹理 512。
// ② 装甲载具细化：五种载具生成、细节网格数提升、轮毂 / 炮塔 / LOD 齐全、车轮转、炮塔转、无报错；桌面 / 手机双端。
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

// ---------- 天空纹理离屏探测 ----------
const b0 = await launch({ width: 1280, height: 680, mobile: false });
try {
  await b0.nav(url);
  for (let i = 0; i < 240; i++) { if (await b0.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b0.wait(100); }
  chk('天空环境：启动无脚本错误', b0.errors.length === 0, b0.errors.slice(0, 3));

  const probe = (meta, quality) => b0.ev(`(()=>{
    try{ G.S.settings.quality = ${JSON.stringify(quality)}; }catch(e){}
    const t = G.pixelSky(${JSON.stringify(meta)});
    const cv = t.image, c = cv.getContext('2d'), W = cv.width, H = cv.height;
    const d = c.getImageData(0,0,W,H).data;
    const band = (yA, yB) => { let cols = 0;
      for (let x = 0; x < W; x++) { let cnt = 0;
        for (let y = Math.floor(H*yA); y < Math.floor(H*yB); y++) {
          const i=(y*W+x)*4, r=d[i],g=d[i+1],b=d[i+2];
          const mx=Math.max(r,g,b), mn=Math.min(r,g,b);
          if(mx>172 && (mx-mn)<52) cnt++;
        }
        if(cnt>0) cols++;
      }
      return cols;
    };
    const lum = (yK) => { let s=0; const y=Math.floor(H*yK);
      for(let x=0;x<W;x+=8){const i=(y*W+x)*4; s+=(d[i]+d[i+1]+d[i+2])/3;} return s/(W/8); };
    // 太阳邻域亮度与暖色
    const sx=Math.floor(W*0.6875), sy=Math.floor(H*0.156);
    let sr=0,sg=0,sb=0,n=0;
    for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const y=sy+dy,x=sx+dx;if(y<0||x<0||y>=H||x>=W)continue;const i=(y*W+x)*4;sr+=d[i];sg+=d[i+1];sb+=d[i+2];n++;}
    return { W, H, high:band(0.10,0.26), mid:band(0.22,0.36), low:band(0.36,0.44),
      topLum:+lum(0.05).toFixed(1), midLum:+lum(0.50).toFixed(1),
      sun:{ r:+(sr/n).toFixed(0), g:+(sg/n).toFixed(0), b:+(sb/n).toFixed(0) } };
  })()`);

  const sunny = await probe({ sky:0x8fb6d9, kind:'harbor', gnd:0x8c949a, overcast:false }, 'high');
  chk('晴天：高空卷云层有云（0.10–0.26H）', sunny.high >= 3, sunny.high);
  chk('晴天：中层积云层有云（0.22–0.36H）', sunny.mid >= 3, sunny.mid);
  chk('晴天：低空碎云层有云（0.36–0.44H）', sunny.low >= 2, sunny.low);
  chk('晴天：天顶比中部更深（五段渐变纵深）', sunny.topLum < sunny.midLum - 4, { top: sunny.topLum, mid: sunny.midLum });
  chk('晴天：太阳圆盘暖亮存在', sunny.sun.r > 190 && sunny.sun.r >= sunny.sun.g && sunny.sun.g > sunny.sun.b, sunny.sun);

  const over = await probe({ sky:0x8ea1ad, kind:'factory', gnd:0x6f7566, overcast:true }, 'high');
  chk('阴天：云幕覆盖中层与低空', over.mid >= 3 && over.low >= 3, { mid: over.mid, low: over.low });

  const night = await probe({ sky:0x1c2340, kind:'metro', gnd:0x22262e, overcast:false }, 'high');
  chk('夜景：生成天空不报错且纹理有效', night.W > 0 && night.H > 0, { W: night.W, H: night.H });

  const low = await probe({ sky:0x8fb6d9, kind:'harbor', gnd:0x8c949a, overcast:false }, 'low');
  chk('低画质：天空纹理降为 256 宽省电（第 83 批：天穹改为轻量渐变，低画质/省电 256、均衡 512）', low.W === 256, low.W);
} catch (e) { fail++; fails.push('天空探测异常 ' + e.message); console.log('  FAIL 天空探测异常 :: ' + e.message); }
finally { await b0.close(); }

// ---------- 装甲载具双端 ----------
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
      return { n:vs.length, by };
    })())`));
    chk(tag + ' 装甲模式生成 10 辆载具', info.n === 10, info.n);
    chk(tag + ' 五种载具类型齐全（tank/ifv/jeep/heli/mlrs）', ['tank','ifv','jeep','heli','mlrs'].every(k => info.by[k]), info.by);

    const expectW = { tank: 16, ifv: 12, jeep: 8, mlrs: 12, heli: 0 };
    const minMesh = { tank: 20, ifv: 18, jeep: 16, mlrs: 18, heli: 12 };
    for (const id of ['tank', 'ifv', 'jeep', 'mlrs', 'heli']) {
      const d = info.by[id + '_detail'];
      chk(tag + ' ' + id + ' 细节件齐全（轮毂 ' + expectW[id] + '、炮塔/炮口/LOD、网格≥' + minMesh[id] + '）',
        d && d.wheels === expectW[id] && d.turret && d.muzzle && d.lod && d.meshes >= minMesh[id] && (id === 'heli' ? d.rotor : true), d);
    }

    const rot = J(await ev(`JSON.stringify((()=>{
      const g=G.Game,p=g.player; const v=g.vehicles.find(x=>x.def.id==='tank');
      v.alive=true; v.driver=p; p.vehicle=v; v.pMoveX=0; v.pMoveZ=-1;
      const before=v.parts.wheels[0].rotation.x;
      for(let i=0;i<12;i++) g.updateVehicles(0.05);
      const after=v.parts.wheels[0].rotation.x;
      v.driver=null; p.vehicle=null; v.pMoveZ=0;
      return { moved:Math.abs(after-before)>0.1 };
    })())`));
    chk(tag + ' 载具车轮随速度滚动', rot.moved, rot);

    const tur = J(await ev(`JSON.stringify((()=>{
      const g=G.Game; const v=g.vehicles.find(x=>x.def.id==='tank');
      v.aimYaw=v.yaw+0.6; v.aimPitch=0.1; g.updateVehicles(0.05);
      return { y:+v.parts.turret.rotation.y.toFixed(3), x:+v.parts.turret.rotation.x.toFixed(3), bx:+(v.parts.barrel?v.parts.barrel.rotation.x:0).toFixed(3) };
    })())`));
    chk(tag + ' 炮塔可随瞄准角转动', Math.abs(tur.y) > 0.2 && Math.abs(tur.x) < 0.001 && Math.abs(tur.bx) > 0.02, tur);

    // 截图：坦克近景 + 天空抬头
    await ev(`(()=>{
      const g=G.Game,p=g.player; const v=g.vehicles.find(x=>x.def.id==='tank');
      const fx=-Math.sin(v.yaw), fz=-Math.cos(v.yaw);
      p.pos.set(v.pos.x+fx*8+(-fz)*3.5, 0, v.pos.z+fz*8+fx*3.5);
      p.vel.x=0;p.vel.z=0; p.yaw=Math.atan2(-(v.pos.x-p.pos.x),-(v.pos.z-p.pos.z)); p.pitch=-0.04; p.stance='stand';
      try{ G.S.settings.thirdPerson=false; }catch(e){}
      return 1;
    })()`);
    await wait(900);
    await b.shot(DIR + 't132_veh_' + (cfg.m ? 'mb' : 'pc') + '.png');
    await ev(`(()=>{ const g=G.Game,p=g.player; p.pos.set(0,0,0); p.vel.x=0;p.vel.z=0; p.yaw=0.6; p.pitch=0.62; return 1; })()`);
    await wait(700);
    await b.shot(DIR + 't132_sky_' + (cfg.m ? 'mb' : 'pc') + '.png');

    chk(tag + ' 全程无脚本错误（含合批/LOD/载具更新）', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { fail++; fails.push(tag + ' 异常 ' + e.message); console.log('  FAIL ' + tag + ' 异常 :: ' + e.message); }
  finally { await b.close(); }
}
console.log('\n==== t132 第81批：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
