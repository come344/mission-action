// 第 109 批（v94.15）手机端性能巡检与资源释放修复验收：
// ① 角色脚下阴影改为全局共享几何体/材质，修复大厅换人 / 每局退出残留 PlaneGeometry 的问题；
// ② 第一人称枪模切枪/重建时释放旧 viewRoot 的独占几何体与材质，高倍镜透明镜片几何体按尺寸缓存共享；
// ③ Perf 面板捕获主场景真实 draw calls / triangles（不再被 SMAA 后处理 pass 覆盖成 1 draw / 2 tri）；
// ④ 手机端 844×390 实测大厅、夜城、大都会、装甲 200×200 大图、大战场大图与连续切枪的资源稳定性。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, '使命行动.html');
const HTML = fs.readFileSync(FILE, 'utf8');
const url = pathToFileURL(FILE).href;
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：共享角色阴影 + 安全释放独占资源（几何体/材质/第一人称枪模）',
  /function blobShadowMesh\(\)/.test(HTML) && /_blobShadowGeo = new THREE\.PlaneGeometry\(1\.3, 1\.3\)/.test(HTML) && /_blobShadowMat = new THREE\.MeshBasicMaterial/.test(HTML)
  && /G\.disposeViewmodel = function/.test(HTML) && /G\.disposeViewmodel\(this\.viewRoot\)/.test(HTML)
  && /g\.type === 'PlaneGeometry'/.test(HTML) && /_scopeCylGeo/.test(HTML) && /_scopeCircleGeo/.test(HTML));
chk('源码：Perf 主场景统计在 render3D 内捕获（SMAA 后处理之前），并暴露给 snapshot',
  /_mainRenderInfo = \{ calls: _ri \? _ri\.calls : 0, triangles: _ri \? _ri\.triangles : 0 \}/.test(HTML)
  && /const mi = G\.Game && G\.Game\._mainRenderInfo/.test(HTML) && /drawCalls: mi \? mi\.calls/.test(HTML));

const b = await launch({ width: 844, height: 390, mobile: true, seed: 0x109C0FFE });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 360; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('手机端启动加载完成且无脚本错误', await ev('!!(window.G&&G.Game&&G.Game.renderer)') && b.errors.length === 0, b.errors.slice(0, 3));
  await wait(350);

  // 1) 大厅 4 名干员阴影全部共享同一份几何体与材质（旧版每次 new PlaneGeometry + new Material 且释放判断失效）
  const sh = JSON.parse(await ev(`JSON.stringify((()=>{
    const g = G.Game, arr = [];
    g.menuScene.traverse(o=>{ if(o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters && Math.abs((o.geometry.parameters.width||0)-1.3)<0.01) arr.push(o); });
    return { n:arr.length, ug:new Set(arr.map(o=>o.geometry)).size, um:new Set(arr.map(o=>o.material)).size, touch:!!g.isTouch };
  })())`));
  chk('大厅 4 名干员脚下阴影共用 1 份 PlaneGeometry 与 1 份材质（不再每人生成独立副本）', sh.touch && sh.n >= 4 && sh.ug === 1 && sh.um === 1, sh);

  // 2) 连续回大厅换人 8 次：几何体数量不随换人增长（旧的阴影/瞄具镜片残留会持续增加）
  const mem0 = JSON.parse(await ev(`JSON.stringify(G.Game.renderer.info.memory)`));
  for (let i = 0; i < 8; i++) { await ev('G.Game.randomizeMenuSquad()'); await wait(150); }
  await wait(250);
  const mem1 = JSON.parse(await ev(`JSON.stringify(G.Game.renderer.info.memory)`));
  chk('大厅连续 8 次随机换人后 GPU 几何体数量稳定（增长 ≤ 12，无脚下阴影几何体泄漏）', mem1.geometries - mem0.geometries <= 12, { before: mem0, after: mem1 });

  // 3) 大厅 Perf 主场景统计：draw/tri 为真实值而非后处理 1 / 2
  const perfLobby = JSON.parse(await ev('JSON.stringify(G.Perf.snapshot())'));
  chk('大厅 Perf 快照输出主场景真实 Draw/Tri（Draw > 50, Tri > 1000，修复后处理覆盖成 1/2 的问题）',
    perfLobby.drawCalls > 50 && perfLobby.triangles > 1000, { draw: perfLobby.drawCalls, tri: perfLobby.triangles });

  // 4) 强制手机均衡 60 帧档（省电开启、自动分辨率），依次进入 4 类地图并检查主场景真实统计/动态分辨率边界/无报错
  await ev(`(()=>{ const st=G.S.settings, g=G.Game; st.quality='mid'; st.fpsCap='60'; st.res='auto'; st.powerSave=true; g.refreshGfx(); return 1; })()`);
  const cases = [
    { mode: 'tdm', map: 'night', label: '夜城', minDraw: 120, minTri: 4000 },
    { mode: 'tdm', map: 'megacity', label: '大都会', minDraw: 120, minTri: 5000 },
    { mode: 'armor', map: 'armorsolar', label: '装甲·曜日光伏站', minDraw: 200, minTri: 25000 },
    { mode: 'war', map: 'island', label: '大战场·海岛', minDraw: 200, minTri: 20000 }
  ];
  const metrics = [];
  for (const c of cases) {
    await ev(`(()=>{ const g=G.Game; if(g.state==='battle') g.quitBattle(true); g.startBattle({mode:${JSON.stringify(c.mode)},mapId:${JSON.stringify(c.map)},diff:1,ranked:false}); g.frozenAI=false; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
    await wait(1400);
    const r = JSON.parse(await ev(`JSON.stringify((()=>{ const g=G.Game, p=G.Perf.snapshot(); return { map:g.cfg.mapId, mode:g.cfg.mode, draw:p.drawCalls, tri:p.triangles, heap:p.heapMB, hasStart:G.Perf.marks.some(m=>m.name==='battleStart:${c.mode}'), hasMap:G.Perf.marks.some(m=>m.name==='mapBuild:${c.map}${c.mode==='war'?'#war':''}'&&typeof m.extra==='number'), scale:g._perf?+g._perf.scale.toFixed(3):null, pr:+g.renderer.getPixelRatio().toFixed(3), mem:g.renderer.info.memory, alive:!!g.player }; })())`));
    metrics.push({ label: c.label, ...r });
    chk('手机端 ' + c.label + '：主场景 Draw/Tri 真实可读、地图构建/开战标记齐全、60 帧档动态分辨率在 [0.42,1]、无脚本错误',
      r.mode === c.mode && r.map === c.map && r.draw >= c.minDraw && r.tri >= c.minTri && r.hasStart && r.hasMap && r.alive && r.scale >= 0.42 && r.scale <= 1 && r.pr >= 0.4 && r.pr <= 1.01 && b.errors.length === 0, r);
  }
  console.log('  METRICS ' + JSON.stringify(metrics));

  // 5) 第一人称枪模连续重建 6 次：旧 viewRoot 的合批枪身/火光/瞄具独占资源被释放，GPU 几何体数量不增长
  await ev(`(()=>{ const g=G.Game; g.quitBattle(true); g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; return 1; })()`);
  await wait(900);
  await ev('G.Game.buildViewmodel()'); await wait(180);
  const vm0 = JSON.parse(await ev('JSON.stringify(G.Game.renderer.info.memory)'));
  for (let i = 0; i < 6; i++) { await ev('G.Game.buildViewmodel()'); await wait(90); }
  await wait(250);
  const vm1 = JSON.parse(await ev('JSON.stringify(G.Game.renderer.info.memory)'));
  chk('第一人称枪模连续重建 6 次后 GPU 几何体数量稳定（增长 ≤ 8，旧枪模几何体已释放）', vm1.geometries - vm0.geometries <= 8, { before: vm0, after: vm1 });

  chk('手机端性能巡检全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 5));
} catch (e) {
  console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push('exception:' + e.message);
} finally { try { await b.close(); } catch (_) { } }

console.log(`\n==== t160 第109批（v94.15）：${pass} PASS / ${fail} FAIL ====`);
if (fails.length) console.log('FAILED: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
