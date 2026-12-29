// 第 77 批验收：
// ① 玩家与人机出生无敌（spawnProtect）期间脚下显示贴合人物的金色光圈（半径刚好圈住角色，不太大），
//    保护结束 / 阵亡 / 上载具后消失；
// ② 翻越分两档：普通障碍（≤2.325m，第 101 批由 1.55m ×1.5）自动/空格翻越；更高的薄障碍（2.345~2.925m，由 1.95m ×1.5）
//    需玩家按跳跃（空格 / 手机跳跃键）触发「跳撑翻越」；更高 / 过厚 / 太远的障碍仍然不能翻。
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

// 纯函数级：构造只含单个障碍的假地图，确定性验证翻越档位
const unitCases = `(()=>{
  const G=window.G;
  const box=(top,depth,z=-1,w=4)=>({shape:'box',minx:-w/2,maxx:w/2,minz:z-depth/2,maxz:z+depth/2,top,h:top,miny:0});
  const map=(cols)=>({size:60,colliders:cols});
  const a={pos:{x:0,z:0}};
  const out={};
  // 矮箱 1.0m：两档都能翻，且不是 high
  const low=G.findVault(map([box(1.0,0.5)]),a,0,-1);
  out.lowOk=!!low; out.lowHigh=low?!!low.high:null;
  const low2=G.findVault(map([box(1.0,0.5)]),a,0,-1,true);
  out.lowOk2=!!low2;
  // 第 101 批：自动档上限 1.55→2.325m —— 2.3m 薄障碍自动翻越成功且不算高障碍
  const midAuto=G.findVault(map([box(2.3,0.4)]),a,0,-1);
  out.midAutoOk=!!midAuto; out.midAutoHigh=midAuto?!!midAuto.high:null; out.midAutoPeak=midAuto?+midAuto.peak.toFixed(2):0;
  // 第 101 批：跳撑档 2.345~2.925m —— 2.5m 薄墙自动档拒绝；跳跃档接受并标记 high，弧线更高、时长更长
  const highAuto=G.findVault(map([box(2.5,0.4)]),a,0,-1);
  out.highAutoNull=(highAuto===null);
  const high=G.findVault(map([box(2.5,0.4)]),a,0,-1,true);
  out.highOk=!!high; out.highFlag=high?!!high.high:null;
  out.highPeak=high?+high.peak.toFixed(2):0; out.highDur=high?+high.dur.toFixed(2):0;
  out.highCross=high?(high.tz < -1.2 && high.tx===0):false;
  // 接近 2.925m 上限的 2.9m 薄墙仍可跳撑翻越；超过上限的 3.0m 跳跃也不能翻
  out.nearCap=(!!G.findVault(map([box(2.9,0.4)]),a,0,-1,true));
  out.tooHigh=(G.findVault(map([box(3.0,0.4)]),a,0,-1,true)===null);
  // 高但太厚（2.0m 厚集装箱）：不能跳翻
  out.thickHigh=(G.findVault(map([box(2.5,2.0)]),a,0,-1,true)===null);
  // 高但离得太远（1.4m 外，超过高障碍贴身距离 1.15m）：不被吸过去
  out.farHigh=(G.findVault(map([box(2.5,0.4,-1.7)]),a,0,-1,true)===null);
  // 悬空障碍（miny>0.5，如门楣）不能翻
  const lintel={shape:'box',minx:-2,maxx:2,minz:-1.2,maxz:-0.8,top:2.6,h:0.6,miny:2.0};
  out.lintel=(G.findVault(map([lintel]),a,0,-1,true)===null);
  // 圆柱障碍同样适用高障碍档
  const cyl={shape:'cyl',x:0,z:-1,r:0.35,top:2.5,h:2.5,miny:0};
  const hc=G.findVault(map([cyl]),a,0,-1,true);
  out.cylHigh=!!hc && !!hc.high;
  out.capAuto=G.VAULT_MAX_H; out.capJump=G.VAULT_MAX_H_JUMP;
  return JSON.stringify(out);
})()`;

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const u = J(await ev(unitCases));
    chk(tag + ' 翻越上限提升一半：auto 2.325m / jump 2.925m（原 1.55 / 1.95 ×1.5）',
      Math.abs(u.capAuto - 2.325) < 1e-9 && Math.abs(u.capJump - 2.925) < 1e-9, u);
    chk(tag + ' 矮障碍（1.0m）普通翻越正常且不算高障碍', u.lowOk && u.lowOk2 && u.lowHigh === false, u);
    chk(tag + ' 2.3m 薄障碍纳入自动翻越普通档（不再需要按跳跃）', u.midAutoOk && u.midAutoHigh === false, u);
    chk(tag + ' 超出自动档的 2.5m 薄墙自动翻越不触发（需玩家按跳跃）', u.highAutoNull === true, u);
    chk(tag + ' 2.5m 稍高薄障碍按跳跃后可「跳撑翻越」（high 标记 / 高弧线 / 越过墙沿落点）',
      u.highOk && u.highFlag && u.highPeak >= 2.7 && u.highDur >= 0.58 && u.highCross, u);
    chk(tag + ' 2.9m 薄墙接近上限仍可跳撑翻越', u.nearCap, u);
    chk(tag + ' 超过 2.925m 的高墙（3.0m）跳跃也不能翻', u.tooHigh, u);
    chk(tag + ' 高障碍过厚（集装箱）不能跳翻', u.thickHigh, u);
    chk(tag + ' 高障碍距离过远不触发（需贴身）', u.farHigh, u);
    chk(tag + ' 悬空门楣类障碍不能翻越', u.lintel, u);
    chk(tag + ' 圆柱形高障碍同样支持跳撑翻越', u.cylHigh, u);

    // 开局（第三人称便于截图看到自己脚下光圈）
    await ev(`(()=>{ try{ G.S.settings.thirdPerson=true; }catch(e){} const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.frozenAI=true; return 1;})()`);
    await wait(1400);

    const ring0 = J(await ev(`JSON.stringify((()=>{
      const g=G.Game, R=g._protRings;
      if(!R) return {noPool:true};
      const p=g.player;
      const geo=R.rings[0].geometry.parameters;
      const uniq=[p].concat(g.actors.filter(a=>a!==p));
      const protectedN=uniq.filter(a=>a && a.alive && (a.spawnProtect||0)>0 && !a.vehicle).length;
      const vis=R.rings.filter(r=>r.visible).length;
      // 找到贴在玩家身上的那个环（池顺序玩家第一，但可见环按序占用，直接按距离找）
      let mine=null;
      for(const r of R.rings){ if(!r.visible) continue; const d=Math.hypot(r.position.x-p.pos.x,r.position.z-p.pos.z); if(d<0.7){ mine={x:+r.position.x.toFixed(2),z:+r.position.z.toFixed(2),y:+r.position.y.toFixed(2),d:+d.toFixed(2),hex:'#'+r.material.color.getHexString(),op:+r.material.opacity.toFixed(2),scale:+r.scale.x.toFixed(3)}; break; } }
      return {n:R.rings.length, inner:geo.innerRadius, outer:geo.outerRadius, protectedN, vis, mine,
        playerProt:+(p.spawnProtect||0).toFixed(2), playerAlive:p.alive};
    })())`));
    chk(tag + ' 无敌光圈对象池已创建（≥32 个，共享几何体）', !ring0.noPool && ring0.n >= 32, ring0);
    chk(tag + ' 光圈尺寸刚好圈住人物（内 0.42 / 外 0.60m，不做大圈）', ring0.inner === 0.42 && ring0.outer === 0.6, ring0);
    chk(tag + ' 所有出生保护中的玩家与人机脚下都有光圈（可见数=保护人数）', ring0.vis >= 1 && ring0.vis === ring0.protectedN, ring0);
    chk(tag + ' 玩家脚下有金色光圈且贴地、贴合（距离<0.7m，金色 #ffcf4d）',
      !!ring0.mine && ring0.mine.hex === '#ffcf4d' && ring0.mine.y <= 0.08 && ring0.mine.d < 0.7, ring0);
    await b.shot(DIR + 't127_rings_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 只保留玩家保护：人机光圈应全部消失，仅剩玩家 1 个
    await ev(`(()=>{const g=G.Game; for(const a of g.actors){ if(a!==g.player) a.spawnProtect=0; } g.player.spawnProtect=2.5; return 1;})()`);
    // 第 104 批：低帧率软件渲染下固定等待可能还没跑到下一帧，轮询等待光圈数收敛（最多 2 秒）
    for(let i=0;i<20;i++){ const v=await ev(`G.Game._protRings?G.Game._protRings.rings.filter(r=>r.visible).length:-1`); if(v===1) break; await wait(100); }
    const onlyP = J(await ev(`JSON.stringify((()=>{const R=G.Game._protRings; const vis=R.rings.filter(r=>r.visible).length;
      const r0=R.rings.find(r=>r.visible); const p=G.Game.player;
      return {vis, atPlayer:r0?Math.hypot(r0.position.x-p.pos.x,r0.position.z-p.pos.z)<0.7:false};})())`));
    chk(tag + ' 人机保护结束后其光圈消失，仅剩玩家光圈', onlyP.vis === 1 && onlyP.atPlayer, onlyP);

    // 玩家保护结束 → 0 个光圈
    await ev(`G.Game.player.spawnProtect=0;`);
    for(let i=0;i<20;i++){ const v=await ev(`G.Game._protRings?G.Game._protRings.rings.filter(r=>r.visible).length:-1`); if(v===0) break; await wait(100); }
    const none = J(await ev(`JSON.stringify({vis:G.Game._protRings.rings.filter(r=>r.visible).length})`));
    chk(tag + ' 玩家无敌结束后光圈消失', none.vis === 0, none);

    // 阵亡即使残留保护时间也不显示
    await ev(`(()=>{const p=G.Game.player; p.alive=false; p.spawnProtect=2; return 1;})()`);
    for(let i=0;i<20;i++){ const v=await ev(`G.Game._protRings?G.Game._protRings.rings.filter(r=>r.visible).length:-1`); if(v===0) break; await wait(100); }
    const dead = J(await ev(`JSON.stringify({vis:G.Game._protRings.rings.filter(r=>r.visible).length})`));
    chk(tag + ' 玩家阵亡后不显示光圈', dead.vis === 0, dead);
    await ev(`(()=>{const p=G.Game.player; p.alive=true; p.hp=100; p.spawnProtect=3; return 1;})()`);
    await wait(300);

    // 实战接线：玩家在 2.5m 薄墙前按跳跃 → updatePlayer 直接进入跳撑翻越（vaultT>0、弧线峰值>2.7）
    const integ = J(await ev(`(()=>{
      const g=G.Game,p=g.player;
      g.subState='playing'; g.playerLocked=false; g.paused=false; g.frozenAI=true;
      p.alive=true; p.hp=100; p.onGround=true; p.vaultT=0; p.vaultCd=0; p.medT=0; p.slideT=0; p.vehicle=null;
      p.pos.set(0,0,0); p.yaw=0; p.pitch=0; p.vel.x=0; p.vel.z=0; p.stance='stand';
      const fake={shape:'box',minx:-2,maxx:2,minz:-1.2,maxz:-0.8,top:2.5,h:2.5,miny:0};
      const saved=g.map.colliders; g.map.colliders=[fake];
      g.input.jump=true; g.input.slide=false;
      let err=null;
      try { g.updatePlayer(0.016); } catch(e){ err=String(e&&e.stack||e); }
      const out={err, vaultT:+p.vaultT.toFixed(3), peak:+p.vaultPeak.toFixed(2), top:+p.vaultTop.toFixed(2), jumpCleared:g.input.jump===false};
      g.map.colliders=saved;
      p.vaultT=0; p.pos.set(0,0,0); p.pos.y=0; p.onGround=true; p.vy=0;
      return JSON.stringify(out);
    })()`));
    chk(tag + ' 障碍前按跳跃真实进入翻越动作（无异常、vaultT 启动、高弧线）',
      !integ.err && integ.vaultT > 0 && integ.peak >= 2.7 && integ.top > 2.345, integ);

    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { fail++; fails.push(tag + ' 异常 ' + e.message); console.log('  FAIL ' + tag + ' 异常 :: ' + e.message); }
  finally { await b.close(); }
}
console.log('\n==== t127 第77批：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
