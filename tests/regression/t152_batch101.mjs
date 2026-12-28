// 第 101 批（v94.7）验收：翻越障碍高度上限整体提升一半
//  - 普通/自动翻越档：1.55m → 2.325m（×1.5）；2.3m 薄障碍可由自动档/空格翻越
//  - 跳撑翻越档：1.95m → 2.925m（×1.5）；2.345~2.925m 薄障碍需按跳跃，2.9m 仍可、3.0m 不可
//  - 厚障碍（>1.35m）、贴身高墙距离（>1.15m）、悬空门楣（miny>0.5）继续拒绝；真实 updatePlayer 接线验证
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };

const unitCases = `(()=>{
  const G=window.G;
  const box=(top,depth,z=-1,w=4)=>({shape:'box',minx:-w/2,maxx:w/2,minz:z-depth/2,maxz:z+depth/2,top,h:top,miny:0});
  const map=(cols)=>({size:60,colliders:cols});
  const a={pos:{x:0,z:0}};
  const out={};
  out.capAuto=G.VAULT_MAX_H; out.capJump=G.VAULT_MAX_H_JUMP;
  const low=G.findVault(map([box(1.0,0.4)]),a,0,-1);
  out.lowOk=!!low; out.lowHigh=low?!!low.high:null;
  // 第 101 批：2.3m 薄障碍进入普通档（旧 1.55 上限会被拒绝）
  const mid=G.findVault(map([box(2.3,0.4)]),a,0,-1);
  out.midOk=!!mid; out.midHigh=mid?!!mid.high:null; out.midPeak=mid?+mid.peak.toFixed(2):0;
  out.midCross=mid?(mid.tz < -1.5 && mid.tx === 0):false;
  // 2.5m：自动档拒绝，跳跃档接受并标记 high
  out.highAutoNull=(G.findVault(map([box(2.5,0.4)]),a,0,-1)===null);
  const high=G.findVault(map([box(2.5,0.4)]),a,0,-1,true);
  out.highOk=!!high; out.highFlag=high?!!high.high:null;
  out.highPeak=high?+high.peak.toFixed(2):0; out.highDur=high?+high.dur.toFixed(2):0;
  out.highCross=high?(high.tz < -1.5 && high.tx === 0):false;
  // 接近新上限 2.9m 可跳撑；超过新上限 3.0m 不可
  const near=G.findVault(map([box(2.9,0.4)]),a,0,-1,true);
  out.nearOk=!!near && !!near.high; out.nearPeak=near?+near.peak.toFixed(2):0;
  out.overCap=(G.findVault(map([box(3.0,0.4)]),a,0,-1,true)===null);
  // 厚 / 远 / 悬空 / 圆柱
  out.thick=(G.findVault(map([box(2.5,2.0)]),a,0,-1,true)===null);
  out.far=(G.findVault(map([box(2.5,0.4,-1.7)]),a,0,-1,true)===null);
  const lintel={shape:'box',minx:-2,maxx:2,minz:-1.2,maxz:-0.8,top:2.6,h:0.6,miny:2.0};
  out.lintel=(G.findVault(map([lintel]),a,0,-1,true)===null);
  const elevated={shape:'box',minx:-2,maxx:2,minz:-1.2,maxz:-0.8,top:3.0,h:2.0,miny:1.0};
  out.elevated=(G.findVault(map([elevated]),a,0,-1,true)===null);
  const cyl={shape:'cyl',x:0,z:-1,r:0.35,top:2.5,h:2.5,miny:0};
  const hc=G.findVault(map([cyl]),a,0,-1,true);
  out.cylHigh=!!hc && !!hc.high;
  return JSON.stringify(out);
})()`;

const gameCases = `(()=>{
  const g=G.Game,p=g.player;
  const reset=()=>{ p.alive=true; p.hp=p.maxHp; p.onGround=true; p.pos.set(0,0,0); p.pos.y=0; p.yaw=0; p.pitch=0; p.vel.x=0; p.vel.z=0; p.stance='stand'; p.vaultT=0; p.vaultCd=0; p.medT=0; p.slideT=0; p.slideCd=0; p.vehicle=null; p.vy=0; g.input.jump=false; g.input.slide=false; };
  g.subState='playing'; g.playerLocked=false; g.paused=false; g.frozenAI=true;
  const saved=g.map.colliders;
  const mk=(top,depth=0.4)=>({shape:'box',minx:-2,maxx:2,minz:-1-depth/2,maxz:-1+depth/2,top,h:top,miny:0,kind:'solid'});
  const out={};
  // ① 2.3m 薄障碍：真实 findVault + startVault + tickVault 全程落地
  g.map.colliders=[mk(2.3,0.4)]; reset();
  const v=G.findVault(g.map,p,0,-1);
  out.autoFound=!!v; out.autoHigh=v?!!v.high:null; out.autoPeak=v?+v.peak.toFixed(2):0;
  if(v){ reset(); p.vaultCd=0; const st=p.startVault(v); for(let i=0;i<24;i++) p.tickVault(0.05);
    out.autoLanded=st && p.vaultT===0 && p.onGround && Math.abs(p.pos.z-v.tz)<0.02 && Math.abs(p.pos.y)<0.01;
    out.autoDest=v?+v.tz.toFixed(2):0; }
  // ② 2.5m 薄墙前按跳跃：updatePlayer 直接进入跳撑翻越
  g.map.colliders=[mk(2.5,0.4)]; reset(); g.input.jump=true;
  let err=null; try{ g.updatePlayer(0.016); }catch(e){ err=String(e&&e.stack||e); }
  out.jumpVaultT=+p.vaultT.toFixed(3); out.jumpPeak=+p.vaultPeak.toFixed(2); out.jumpTop=+p.vaultTop.toFixed(2); out.jumpErr=err; out.jumpCleared=(g.input.jump===false);
  // ③ 3.0m 薄墙前按跳跃：不翻越，只走普通跳跃（vy>0）
  g.map.colliders=[mk(3.0,0.4)]; reset(); g.input.jump=true;
  try{ g.updatePlayer(0.016); }catch(e){ err=String(e&&e.stack||e); }
  out.overVaultT=+p.vaultT.toFixed(3); out.overVy=+p.vy.toFixed(2); out.overJumped=(p.onGround===false && p.vaultT===0);
  g.map.colliders=saved; reset();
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
    chk(tag + ' 常量：普通档上限 2.325m / 跳撑档上限 2.925m（原 1.55 / 1.95 各 ×1.5）',
      Math.abs(u.capAuto - 2.325) < 1e-9 && Math.abs(u.capJump - 2.925) < 1e-9, u);
    chk(tag + ' 1.0m 矮障碍普通翻越正常且不算高障碍', u.lowOk && u.lowHigh === false, u);
    chk(tag + ' 2.3m 薄障碍可由普通档自动翻越（非高障碍、弧线 2.48m、越过墙沿落点）',
      u.midOk && u.midHigh === false && u.midPeak >= 2.4 && u.midCross, u);
    chk(tag + ' 2.5m 薄墙超出普通档：不按跳跃不翻越', u.highAutoNull === true, u);
    chk(tag + ' 2.5m 薄墙按跳跃触发跳撑翻越（high 标记、弧线 ≥2.7m、时长 0.6–0.8s、越过落点）',
      u.highOk && u.highFlag && u.highPeak >= 2.7 && u.highDur >= 0.6 && u.highDur <= 0.81 && u.highCross, u);
    chk(tag + ' 2.9m 薄墙接近新上限仍可跳撑翻越（弧线 ≥3.1m）', u.nearOk && u.nearPeak >= 3.1, u);
    chk(tag + ' 3.0m 超过新上限（2.925m）跳跃也不能翻越', u.overCap, u);
    chk(tag + ' 2.5m 高障碍过厚（2.0m 集装箱）仍不能跳翻', u.thick, u);
    chk(tag + ' 2.5m 高障碍距离过远（1.4m 外）不触发', u.far, u);
    chk(tag + ' 悬空门楣 / 高位障碍（miny>0.5）不能翻', u.lintel && u.elevated, u);
    chk(tag + ' 2.5m 圆柱形障碍同样支持跳撑翻越', u.cylHigh, u);

    // 实战接线：开始一局训练战斗后注入假障碍，验证真实 updatePlayer / tickVault
    await ev(`(()=>{ try{ G.S.settings.thirdPerson=true; }catch(e){} const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.frozenAI=true; return 1;})()`);
    await wait(900);
    const gc = J(await ev(gameCases));
    chk(tag + ' 实战：2.3m 薄障碍普通档 findVault 命中（peak≥2.45）并完整翻越落地',
      gc.autoFound && gc.autoHigh === false && gc.autoPeak >= 2.45 && gc.autoLanded, gc);
    chk(tag + ' 实战：2.5m 薄墙前按跳跃 updatePlayer 直接进入跳撑翻越（弧线峰值≥2.7、清除跳跃输入）',
      !gc.jumpErr && gc.jumpVaultT > 0 && gc.jumpPeak >= 2.7 && gc.jumpTop > 2.345 && gc.jumpCleared, gc);
    chk(tag + ' 实战：3.0m 高墙前按跳跃不翻越，只触发普通跳跃（vy>0、vaultT=0）',
      !gc.jumpErr && gc.overVaultT === 0 && gc.overJumped && gc.overVy > 0, gc);

    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { fail++; fails.push(tag + ' 异常 ' + e.message); console.log('  FAIL ' + tag + ' 异常 :: ' + e.message); }
  finally { await b.close(); }
}
console.log('\n==== t152 第101批：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);