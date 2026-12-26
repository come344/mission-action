// 第 72 批验收：生存模式「天际大都会」天空出现白色闪烁线条 —— 根因定位与修复
// 根因：64×32 像素天空贴图里用 1~3 像素画了亮白十字星 / 像素月亮，贴到半径 160m 的球面天穹上后 1 个像素≈1.4°天空（几十像素宽的白色长条）；
//      再叠加球面 UV 在上下极点汇聚 + Nearest 采样，抬头看天顶时就是放射状白色拉丝并随视角抖动闪烁。
// 修复：① 删除夜图天空贴图里的像素星点/十字亮星/像素月亮（星空交给 3D Points 星空，月亮交给程序化月面 Sprite）；
//      ② 天穹 UV 改为柱面水平色带投影（v 与顶点高度线性），天顶不再汇聚拉丝；
//      ③ 天穹不参与静态合批，保留 renderOrder=-5 / depthWrite=false 独立穹顶节点。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(name); } };

// 用 PIL 统计截图中“亮白像素”（三通道均 > 225，即旧版白色拉丝/白条的颜色）数量与占比
const PY = `import sys,json\nfrom PIL import Image\np=sys.argv[1]; x0,y0,x1,y1=map(int,sys.argv[2:6])\nim=Image.open(p).convert('RGB').crop((x0,y0,x1,y1)); px=im.load(); w,h=im.size\nn=0; vb=0\nfor y in range(h):\n for x in range(w):\n  r,g,b=px[x,y]\n  if r>225 and g>225 and b>225: n+=1\n  if r>245 and g>245 and b>245: vb+=1\nprint(json.dumps({'w':w,'h':h,'bright':n,'vbright':vb,'pct':round(100.0*n/(w*h),3)}))`;
const whiteStat = (file, box) => J(execFileSync('python3', ['-c', PY, file, ...box.map(String)], { encoding: 'utf8' }).trim());
// 统计“灰白大色块”像素（三通道 50~215 且色差小）：旧版夜空贴图里的方块云 / 亮星放大后就是这种大片浅色块
const PY2 = `import sys,json\nfrom PIL import Image\np=sys.argv[1]; x0,y0,x1,y1=map(int,sys.argv[2:6])\nim=Image.open(p).convert('RGB').crop((x0,y0,x1,y1)); px=im.load(); w,h=im.size\nn=0\nfor y in range(h):\n for x in range(w):\n  r,g,b=px[x,y]; mn=min(r,g,b); mx=max(r,g,b)\n  if mn>50 and mx<215 and mx-mn<45: n+=1\nprint(json.dumps({'w':w,'h':h,'gray':n,'pct':round(100.0*n/(w*h),3)}))`;
const grayStat = (file, box) => J(execFileSync('python3', ['-c', PY2, file, ...box.map(String)], { encoding: 'utf8' }).trim());

// ===================== 桌面端 1280×680 =====================
const d = await launch({ width: 1280, height: 680 });
const ev = d.ev, wait = d.wait;
try {
  await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await d.nav(url);
  for (let i = 0; i < 160; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动进入大厅无脚本错误', d.errors.length === 0, d.errors.slice(0, 4));

  // S1：夜图天空贴图不再包含亮白星点/像素月亮（旧版 1 像素=几十像素白色长条的来源）
  const s1 = J(await ev(`JSON.stringify((()=>{
    const out={};
    for (const id of ['megacity','night','casino','armorruins','metro']) {
      const m=G.buildMap(id,false);
      const cv=m.skyTex.image, c=cv.getContext('2d');
      const top=c.getImageData(0,0,64,10).data; // 天空上部 10 行（色带/云/星月区域）
      let bright=0, maxLum=0, white=0;
      for(let i=0;i<top.length;i+=4){const r=top[i],g=top[i+1],b=top[i+2]; const mn=Math.min(r,g,b); if(mn>200) bright++; if(mn>235) white++; maxLum=Math.max(maxLum,mn);}
      // 第 0~9 行只允许是纯水平色带：逐行统计与首像素不同的像素数（旧的星点/十字星/方块云都会让 rowVar>0）
      let rowVar=0;
      for(let y=0;y<10;y++){ const i0=(y*64)*4; for(let x=1;x<64;x++){ const i=(y*64+x)*4; if(Math.abs(top[i]-top[i0])+Math.abs(top[i+1]-top[i0+1])+Math.abs(top[i+2]-top[i0+2])>6) rowVar++; } }
      // 整张贴图统计纯白像素（#fafcff 等旧月亮/亮星核心）
      const all=c.getImageData(0,0,64,32).data; let allWhite=0;
      for(let i=0;i<all.length;i+=4){ if(all[i]>245&&all[i+1]>245&&all[i+2]>245) allWhite++; }
      out[id]={kind:m.meta.kind, topBright:bright, topWhite:white, rowVar, maxLum, allWhite, w:cv.width, h:cv.height};
      if(m.group.parent) m.group.parent.remove(m.group);
    }
    return out;
  })())`));
  chk('夜图天空贴图上部 10 行无亮白像素且为纯水平色带（像素十字星/像素月/方块云全部移除，rowVar=0，5 张夜/暗夜图通过）',
    ['megacity','night','casino','armorruins','metro'].every(k => s1[k] && s1[k].topWhite === 0 && s1[k].topBright === 0 && s1[k].rowVar === 0 && s1[k].allWhite === 0), s1);

  // S2：白天图仍保留像素太阳（确认只移除了夜图的星月，没有误伤白天天空）
  const s2 = J(await ev(`JSON.stringify((()=>{
    const out={};
    for (const id of ['desert','island','canyon']) {   // 第 73 批：雪地/装甲战场已改为阴天（无太阳），改用晴天图验证
      const m=G.buildMap(id,false); const cv=m.skyTex.image, c=cv.getContext('2d'); const W=cv.width,H=cv.height;
      // 第 80 批：高清天空太阳位于 x≈0.6875W、y≈0.156H，按比例取太阳区域统计暖色（圆盘+光晕）
      const x0=Math.floor(W*0.58),x1=Math.floor(W*0.80),y0=Math.floor(H*0.04),y1=Math.floor(H*0.30);
      const top=c.getImageData(x0,y0,x1-x0,y1-y0).data;
      let warm=0; for(let i=0;i<top.length;i+=4){const r=top[i],g=top[i+1],bb=top[i+2]; if(r>=225&&g>=190&&bb>=80&&bb<=225&&r>bb+15) warm++;}
      out[id]={kind:m.meta.kind, warm, domeParent:!!(m.skyDome&&m.skyDome.parent)};
      if(m.group.parent) m.group.parent.remove(m.group);
    }
    return out;
  })())`));
  chk('晴天地图（沙漠/海岛/峡谷）高清太阳仍正常绘制（太阳区域暖色像素 ≥150），且天穹节点保持独立', ['desert','island','canyon'].every(k => s2[k] && s2[k].warm >= 150 && s2[k].domeParent === true), s2);

  // S3：天穹 UV 改为柱面水平色带投影 + 不参与静态合批
  const s3 = J(await ev(`JSON.stringify((()=>{
    const out={};
    for (const id of ['megacity','night','desert']) {
      const m=G.buildMap(id,false); const g=m.skyDome.geometry, pos=g.attributes.position, uv=g.attributes.uv;
      const R=g.parameters.radius; let maxDiff=0, topV=0, eqV=0, botV=0; const ring=[];
      for(let i=0;i<pos.count;i++){
        const y=pos.getY(i), v=uv.getY(i); const exp=0.5+0.5*(y/R);
        maxDiff=Math.max(maxDiff, Math.abs(v-exp));
        if(y>0.999*R){ topV=Math.max(topV,Math.abs(v-1)); }
        if(Math.abs(y/R)<0.12){ eqV=Math.max(eqV,Math.abs(v-0.5)); }
        if(y<-0.999*R){ botV=Math.max(botV,Math.abs(v-0)); }
      }
      let skyTexMeshes=0, otherSkyMesh=0;
      m.group.traverse(o=>{ if(o.isMesh && o.material && o.material.map===m.skyTex){ skyTexMeshes++; if(o!==m.skyDome) otherSkyMesh++; } });
      out[id]={ maxDiff:+maxDiff.toFixed(5), topV:+topV.toFixed(4), eqV:+eqV.toFixed(4), botV:+botV.toFixed(4), parentIsGroup:m.skyDome.parent===m.group,
        ro:m.skyDome.renderOrder, fc:m.skyDome.frustumCulled, back:m.skyDome.material.side===THREE.BackSide, dw:m.skyDome.material.depthWrite===false, skyTexMeshes, otherSkyMesh };
      if(m.group.parent) m.group.parent.remove(m.group);
    }
    return out;
  })())`));
  chk('天穹 UV 为柱面线性投影：v = 0.5 + 0.5·y/R（误差<0.001），天顶 v=1 / 地平线 v=0.5 / 天底 v=0，不再向极点汇聚拉丝',
    ['megacity','night','desert'].every(k => s3[k].maxDiff < 0.001 && s3[k].topV < 0.001 && s3[k].eqV < 0.001 && s3[k].botV < 0.001), s3);
  chk('天穹不参与静态合批：skyDome 仍在 map.group 下（renderOrder=-5、frustumCulled=false、BackSide、depthWrite=false），且天空贴图仅此 1 个网格使用',
    ['megacity','night','desert'].every(k => s3[k].parentIsGroup && s3[k].ro === -5 && s3[k].fc === false && s3[k].back && s3[k].dw && s3[k].skyTexMeshes === 1 && s3[k].otherSkyMesh === 0), s3);

  // S4：生存模式·天际大都会 实机抬头（旧版白色拉丝重灾区）
  await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'surv',mapId:'megacity',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.pos.x=0; p.pos.z=28; p.yaw=0; p.pitch=0.75; p.spawnProtect=0; })()`);
  await wait(750);
  const s4 = J(await ev(`JSON.stringify((()=>{const g=G.Game,m=g.map,p=g.player; return {mode:g.mode,map:m.id,kind:m.meta.kind,domeParent:!!(m.skyDome&&m.skyDome.parent),domeRO:m.skyDome.renderOrder,
    stars:g.starField?g.starField.geometry.attributes.position.count:0, starIn:!!(g.starField&&g.starField.parent===g.scene), starPts:!!(g.starField&&g.starField.isPoints), starVis:!!(g.starField&&g.starField.visible),
    moon:!!(g.sunSprite&&g.sunSprite.material&&g.sunSprite.material.map===g._moonTx), bg:g.scene.background&&g.scene.background.getHexString(), pitch:+p.pitch.toFixed(2)};})())`));
  await d.shot(DIR + 't122_megacity_surv_sky.png');
  const w4 = whiteStat(DIR + 't122_megacity_surv_sky.png', [280, 105, 1000, 300]);
  chk('生存模式·天际大都会：天穹独立、3D 星空 360 点可见、程序化月亮 Sprite 保留、夜空底色 121426（未误删正常天象）',
    s4.mode === 'surv' && s4.map === 'megacity' && s4.domeParent && s4.domeRO === -5 && s4.stars === 360 && s4.starIn && s4.starPts && s4.starVis && s4.moon && s4.bg === '121426', s4);
  chk('生存模式·天际大都会 抬头实机截图：天空区域亮白像素几乎为 0（旧版同视角 >5000 个亮白拉丝像素），白色闪烁线条消失',
    w4.bright <= 30 && w4.pct < 0.05, w4);

  // S4b：连续小幅转视角 3 帧，白色像素数稳定不跳变（消除“一闪一闪”）
  const seq = [];
  for (let i = 1; i <= 3; i++) {
    await ev(`G.Game.player.yaw = ${ (0.28 * i).toFixed(2) }; G.Game.player.pitch = ${ (0.52 + i * 0.04).toFixed(2) };`);
    await wait(260);
    const f = `${DIR}t122_megacity_pan${i}.png`;
    await d.shot(f);
    seq.push(whiteStat(f, [280, 105, 1000, 300]));
  }
  const maxB = Math.max(...seq.map(s => s.bright));
  chk('连续 3 帧不同抬头角度：天空亮白像素均 ≤ 30 且无成片白条（旧版每帧数千），不会随转动闪烁跳白', seq.every(s => s.bright <= 30 && s.pct < 0.05) && maxB <= 30, seq);
  const g4seq = [];
  for (let i = 1; i <= 3; i++) { const f = `${DIR}t122_megacity_pan${i}.png`; g4seq.push(grayStat(f, [800, 10, 1275, 300])); }
  chk('抬头连续 3 帧右侧天空无灰白方块云（旧版方块云放大后占 3%+；新版夜空纯色带+3D 星点，灰白块 ≤ 1%）', g4seq.every(g => g.pct <= 1.0), g4seq);

  // S4c：回到出生点视角（旧版 mega 探针同视角约有 1286 个亮白像素，画面顶部被白色粗条占满）
  await ev(`(()=>{const p=G.Game.player; p.pos.x=-34; p.pos.z=-45; p.yaw=-2.496; p.pitch=0;})()`);
  await wait(600);
  await d.shot(DIR + 't122_megacity_surv_spawn.png');
  const w4c = whiteStat(DIR + 't122_megacity_surv_spawn.png', [280, 105, 1000, 300]);
  chk('天际大都会生存模式出生点视角：城市/队友/霓虹正常显示，顶部白色粗条消失（亮白像素 ≤ 60）', w4c.bright <= 60 && w4c.pct < 0.1, w4c);

  // S5：其它夜图（霓虹夜城）抬头同样干净，确认修复覆盖全部夜图
  await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'night',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.pos.x=0; p.pos.z=0; p.yaw=0; p.pitch=0.75; p.spawnProtect=0; })()`);
  await wait(700);
  await d.shot(DIR + 't122_night_tdm_sky.png');
  const w5 = whiteStat(DIR + 't122_night_tdm_sky.png', [280, 105, 1000, 300]);
  chk('霓虹夜城（night）抬头视角同样无白色拉丝（亮白像素 ≤ 30）', w5.bright <= 30 && w5.pct < 0.05, w5);
  const g5 = grayStat(DIR + 't122_night_tdm_sky.png', [800, 10, 1275, 300]);
  chk('霓虹夜城（night）抬头右侧天空无灰白方块云（旧版占 9%+；新版 ≤ 1%）', g5.pct <= 1.0, g5);
  chk('桌面端全程无脚本错误', d.errors.length === 0, d.errors.slice(0, 5));
} catch (e) { console.log('  FATAL desktop: ' + (e && e.stack || e)); fail++; fails.push('desktop fatal'); }
try { await d.close(); } catch (_) { }

// ===================== 手机端 844×390 =====================
const m = await launch({ width: 844, height: 390, mobile: true });
const evm = m.ev, waitm = m.wait;
try {
  await evm(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await m.nav(url);
  for (let i = 0; i < 160; i++) { if (await evm('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await waitm(100); }
  await evm(`(()=>{ const g=G.Game; g.startBattle({mode:'surv',mapId:'megacity',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.pos.x=0; p.pos.z=28; p.yaw=0; p.pitch=0.72; p.spawnProtect=0; })()`);
  await waitm(900);
  const m1 = J(await evm(`JSON.stringify((()=>{const g=G.Game,map=g.map,p=g.player; const el=document.getElementById('touch'); const cs=el?getComputedStyle(el):null; return {mode:g.mode,map:map.id,domeParent:!!(map.skyDome&&map.skyDome.parent),domeRO:map.skyDome.renderOrder,stars:g.starField?g.starField.geometry.attributes.position.count:0,moon:!!(g.sunSprite&&g.sunSprite.material&&g.sunSprite.material.map===g._moonTx),touchDisp:cs?cs.display:'none',pitch:+p.pitch.toFixed(2)};})())`));
  await m.shot(DIR + 't122_mobile_megacity_sky.png');
  // 手机端 HUD/触屏按钮占位较多，取两块纯天空区域（HUD 右侧 + 迷你地图与 HUD 之间）统计亮白像素
  const wa = whiteStat(DIR + 't122_mobile_megacity_sky.png', [540, 20, 660, 155]);
  const wb = whiteStat(DIR + 't122_mobile_megacity_sky.png', [160, 50, 300, 170]);
  const wm = { bright: wa.bright + wb.bright, pct: Math.max(wa.pct, wb.pct), wa, wb };
  chk('手机端 844×390 生存模式·天际大都会：天穹独立 + 360 星 + 月亮正常，抬头截图纯天空区域无白色拉丝（亮白像素 ≤ 15）',
    m1.mode === 'surv' && m1.map === 'megacity' && m1.domeParent && m1.domeRO === -5 && m1.stars === 360 && m1.moon && wm.bright <= 15 && wm.pct < 0.05, { m1, wm });
  chk('手机端全程无脚本错误', m.errors.length === 0, m.errors.slice(0, 5));
} catch (e) { console.log('  FATAL mobile: ' + (e && e.stack || e)); fail++; fails.push('mobile fatal'); }
try { await m.close(); } catch (_) { }

console.log(`\n==== t122 第72批专项：${pass} PASS / ${fail} FAIL ====`);
if (fails.length) console.log('FAILED: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
