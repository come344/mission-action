// 第 84 批验收：
// ① 新增「临河古镇」地图（84×84）：钟楼（四面钟面）、镇政厅、联排商铺、民居、石板广场 + 喷泉、长椅、路灯、摊位、沙袋与行道树等合理建筑，加入排位地图池；
// ② 排位匹配成功文案改为「匹配成功！已用时 X 秒，即将进入战斗」；
// ③ 通行证弹窗标题「战地通行证」改为「通行证」。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ③ 通行证标题 ----------
    const bp = J(await ev(`JSON.stringify((()=>{ G.UI.openPass(); const t=document.getElementById('modal').innerText; const h=(document.querySelector('#modal h3, #modal .mTitle, #modalTitle')||{}).textContent||''; G.UI.closeModal&&G.UI.closeModal(); return { head:t.split('\\n')[0]||'', hasNew:t.includes('通行证'), hasOld:t.includes('战地通行证'), h }; })())`));
    chk(tag + ' 通行证弹窗标题为「🎫 通行证」，不再出现「战地通行证」', bp.hasOld === false && /通行证/.test(bp.head) && bp.hasNew, bp);

    // ---------- ①-a 地图元数据 / 排位池 ----------
    const meta = J(await ev(`JSON.stringify((()=>{ const m=G.MMAPD.oldtown; return { exists:!!m, name:m&&m.name, size:m&&m.size, kind:m&&m.kind, desc:m&&m.desc, inStd:G.STD_MAPS.some(x=>x.id==='oldtown'), inArmor:G.ARMOR_MAPS.includes('oldtown'), inWar:G.WAR_MAPS.includes('oldtown'), stdN:G.STD_MAPS.length, mapsN:G.MAPS.length }; })())`));
    chk(tag + ' 新地图「临河古镇」(oldtown, 84×84, urban) 已注册且进入常规/排位地图池 STD_MAPS（第 86 批起同时加入大战场池 WAR_MAPS，非装甲池）', meta.exists && meta.name === '临河古镇' && meta.size === 84 && meta.kind === 'urban' && meta.inStd && !meta.inArmor && meta.inWar, meta);
    const rankSrc = await ev(`G.UI.startRankedMatch.toString()`);
    chk(tag + ' 排位匹配（标准模式）从 G.STD_MAPS 抽图 + 文案已改为「即将进入战斗」', /G\.STD_MAPS/.test(rankSrc) && rankSrc.includes('即将进入战斗') && !rankSrc.includes('即将进入战场'), { len: rankSrc.length });
    const dp = J(await ev(`JSON.stringify((()=>{ G.UI.openDeploy('tdm', {}); const txt=(document.getElementById('mapChips')||{}).innerText||''; return { has:txt.includes('临河古镇'), n:(document.querySelectorAll('#mapChips .chip')||[]).length }; })())`));
    chk(tag + ' 部署页地图列表包含「临河古镇」', dp.has, dp);
    await ev(`(()=>{ G.UI.closeModal && G.UI.closeModal(); return 1; })()`);

    // ---------- ①-b 进入临河古镇，检查合理建筑 ----------
    await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'oldtown',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
    await wait(800);
    const m = J(await ev(`JSON.stringify((()=>{
      const g=G.Game, m=g.map; const byKind={}; let emissive={}; let meshN=0;
      m.colliders.forEach(c=>{ const k=c.kind||'solid'; byKind[k]=(byKind[k]||0)+1; });
      let hasClockMat=false, hasLake=false, hasLampMat=false;
      m.group.traverse(o=>{ if(o.isMesh){ meshN++; const mm=o.material; if(mm&&mm.emissive){ const e=mm.emissive.getHex(); if(e===0xfff0c0) hasClockMat=true; if(e===0xffcf66) hasLampMat=true; if(e===0x2a5c7a) hasLake=true; } } });
      const roofs = m.colliders.filter(c=>c.kind==='roof').length;
      const walls = m.colliders.filter(c=>c.kind==='wall' && c.top>=4.2).length;
      const tower = m.colliders.find(c=>Math.abs(c.x-0)<1.2 && Math.abs(c.z-19.5)<1.2 && c.top>13);
      const fountain = m.colliders.find(c=>c.shape==='cyl' && Math.hypot(c.x,c.z)<0.6 && c.r>2.2 && c.h<1.0);
      // 出生点不被任何碰撞体占据（y 0.2~1.6 区间）
      const allSpawns=[].concat(m.spawns.a||[], m.spawns.b||[], m.spawns.c||[]);
      const stuck = allSpawns.filter(s=>m.colliders.some(c=>{ if((c.miny||0)>1.4||c.maxy<1.3) return false; if(c.shape==='cyl') return Math.hypot(s.x-c.x,s.z-c.z)<c.r+0.3; return s.x>c.minx-0.3&&s.x<c.maxx+0.3&&s.z>c.minz-0.3&&s.z<c.maxz+0.3; }));
      return { id:m.baseId, size:m.size, colliders:m.colliders.length, meshN, byKind, roofs, walls, towerTop: tower? +tower.top.toFixed(1):0, fountain:!!fountain, hasClockMat, hasLampMat, hasLake,
        spawns: allSpawns.length, stuck: stuck.length, zones:(m.zones||[]).length, sites:(m.sites||[]).length, district:m.districtPlaced||0, clouds:m.clouds?m.clouds.children.length:0 };
    })())`));
    chk(tag + ' 地图构建成功：84 米、碰撞体 ≥130、静态网格合批后 ≤130 个 Mesh、2D 云片正常', m.id === 'oldtown' && m.size === 84 && m.colliders >= 130 && m.meshN > 5 && m.meshN <= 130 && m.clouds >= 4, { col: m.colliders, mesh: m.meshN, clouds: m.clouds });
    chk(tag + ' 合理建筑：正规屋顶 ≥10 栋（含自动街区）、带门/窗墙段 ≥80、钟楼 13m+、喷泉圆柱碰撞体、钟面/路灯发光材质、水面材质', m.roofs >= 10 && m.walls >= 80 && m.towerTop >= 13 && m.fountain && m.hasClockMat && m.hasLampMat && m.hasLake, { roofs: m.roofs, walls: m.walls, tower: m.towerTop, f: m.fountain, c: m.hasClockMat, l: m.hasLampMat, w: m.hasLake });
    chk(tag + ' 对局要素齐全：A/B 出生点各 8（共 16）、无出生点卡在碰撞体内、占领点 5 个 + 据点 ≥2', m.spawns === 16 && m.stuck === 0 && m.zones === 5 && m.sites >= 2, { sp: m.spawns, stuck: m.stuck, z: m.zones, s: m.sites });
    await b.shot(DIR + `t135_${cfg.m ? 'mb' : 'pc'}_oldtown.png`);

    // ---------- ② 排位匹配成功文案（真实跑一次匹配，5~20 秒）----------
    await ev(`(()=>{ const S=G.S; S.rp=720; G.syncRank && G.syncRank(); G.UI.endBattle && 0; return 1; })()`);
    // 先回到大厅界面再匹配
    await ev(`(()=>{ try { G.Game.endBattle && G.Game.endBattle('test'); } catch(e){} G.UI.showScreen && G.UI.showScreen('menu'); return 1; })()`);
    await wait(300);
    await ev(`(()=>{ G.UI.startRankedMatch(); return 1; })()`);
    let stTxt = '', waited = 0;
    for (let i = 0; i < 95; i++) { await wait(300); waited += 0.3; stTxt = await ev(`(document.querySelector('#mmOv .mmState')||{}).textContent||''`); if (/匹配成功/.test(stTxt)) break; }
    chk(tag + ' 排位匹配成功提示为「匹配成功！已用时 N 秒，即将进入战斗」（不再出现「进入战场」）', /匹配成功/.test(stTxt) && /即将进入战斗/.test(stTxt) && !/进入战场/.test(stTxt), { waited: +waited.toFixed(1), stTxt });
    // 等待自动进场（成功后停留约 1.35s）
    let entered = false;
    for (let i = 0; i < 20; i++) { await wait(250); entered = await ev(`!!(G.Game.cfg && G.Game.cfg.ranked && G.Game.state==='battle')`); if (entered) break; }
    chk(tag + ' 匹配成功后自动进入排位对局', entered, { entered });

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk(tag + ' 执行异常', false, String(e && e.stack || e)); }
  finally { await b.close(); }
}
console.log(`\n===== t135_batch84: ${pass} pass / ${fail} fail =====`);
if (fail) console.log('FAILS: ' + fails.join(' || '));
process.exit(fail ? 1 : 0);