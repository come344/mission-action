// v94 → v95 可复现性能对比：相同种子/视口/云港大战场，整帧统计、GC 后堆与 8 次进退资源稳定性。
// SwiftShader 数据只用于同环境对照，不冒充真实硬件 FPS、手机发热或续航。
import { launch } from '../lib/cdp.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BASELINE = path.join(ROOT, 'dist-local/v94-baseline.html');
const CURRENT = path.join(ROOT, '使命行动.html');
const sha256Of = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
let pass = 0, fail = 0, skip = 0; const failures = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 4000))); if (ok) pass++; else { fail++; failures.push(name); } };
if (!fs.existsSync(BASELINE) || !fs.existsSync(CURRENT)) {
  console.log('  SKIP v94/v95 性能对比 :: 需要 dist-local/v94-baseline.html 与公开构建'); skip++;
  console.log(`\n[t150] pass=${pass} fail=${fail} skip=${skip}`); process.exit(0);
}
const runs = {};
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
try {
  for (const cfg of [{ tag: 'desktop', width: 1280, height: 680, mobile: false }, { tag: 'mobile', width: 844, height: 390, mobile: true }]) {
    for (const ver of [{ tag: 'v94', file: BASELINE }, { tag: 'v95', file: CURRENT }]) {
      ver.sha256 = sha256Of(ver.file);
      const key = ver.tag + '_' + cfg.tag, b = await launch({ width: cfg.width, height: cfg.height, mobile: cfg.mobile, seed: 0x88C0FFEE });
      try {
        await b.nav(pathToFileURL(ver.file).href + '?t150=' + key);
        let ready = false; for (let i = 0; i < 400; i++) { if (await b.ev('!!(window.G&&G.Game&&G.Game.renderer&&G.MMAPD&&G.MMAPD.skyport)')) { ready = true; break; } await b.wait(100); }
        chk(key + ' 页面与 WebGL 初始化', ready && b.errors.length === 0, b.errors.slice(0, 4));
        await b.send('HeapProfiler.collectGarbage').catch(() => {});
        const heapBefore = await b.ev('performance.memory?performance.memory.usedJSHeapSize:null');
        const sample = await b.ev(`(async()=>{
          const g=G.Game;window.__resetRandom&&__resetRandom(0x88C0FFEE);const t=performance.now();
          g.startBattle({mode:'war',mapId:'skyport',diff:1,ranked:false,training:false});const startMs=performance.now()-t;
          g.subState='playing';g.countdown=0;g.playerLocked=false;g.paused=false;g.frozenAI=false;if(g.player)g.player.protectT=9999;
          const frames=[],original=g.loop.bind(g),oldAuto=g.renderer.info.autoReset;g.renderer.info.autoReset=false;g.renderer.info.reset();
          g.loop=function(now){const r=g.renderer.info.render;frames.push({now,calls:r.calls||0,triangles:r.triangles||0});g.renderer.info.reset();return original(now);};
          await new Promise(res=>{const poll=()=>frames.length>=75?res():setTimeout(poll,25);poll();});g.loop=original;g.renderer.info.autoReset=oldAuto;
          const f=frames.slice(5),intervals=f.slice(1).map((x,i)=>x.now-f[i].now).filter(x=>x>0),sorted=intervals.slice().sort((a,b)=>a-b);
          return {mode:g.mode,map:g.mapId,state:g.state,actors:g.actors.length,vehicles:(g.vehicles||[]).length,startMs,frames:f.length,frameAvgMs:intervals.reduce((a,x)=>a+x,0)/(intervals.length||1),frameP95Ms:sorted[Math.floor((sorted.length-1)*.95)]||0,drawCalls:f.map(x=>x.calls),triangles:f.map(x=>x.triangles),backend:G.RenderCore?G.RenderCore.backend:(g.renderer.capabilities.isWebGL2?'webgl2':'webgl1'),renderCore:!!G.RenderCore,perf:G.Perf?G.Perf.snapshot():null,heap:performance.memory?performance.memory.usedJSHeapSize:null};
        })()`);
        sample.drawMedian = median(sample.drawCalls); sample.triangleMedian = median(sample.triangles);
        chk(key + ' 云港物流城大战场真实进入并持续渲染', sample.state === 'battle' && sample.actors >= 12 && sample.frames === 70 && sample.drawMedian > 0 && sample.triangleMedian > 0, { state: sample.state, mode: sample.mode, map: sample.map, actors: sample.actors, frames: sample.frames, drawMedian: sample.drawMedian, triangleMedian: sample.triangleMedian });
        chk(key + ' 70 帧整帧间隔/Draw/三角形采样完整', sample.frameAvgMs > 0 && sample.frameP95Ms >= sample.frameAvgMs && sample.drawCalls.every(x => x > 0) && sample.triangles.every(x => x > 0), { avg: sample.frameAvgMs, p95: sample.frameP95Ms, zeroDraw: sample.drawCalls.filter(x => !x).length });
        await b.shot(path.join(ROOT, 'tests/screenshots/t150_' + key + '.png'));
        const cycles = [];
        for (let cycle = 0; cycle < 8; cycle++) {
          if (cycle > 0) {
            await b.ev(`(()=>{const g=G.Game;window.__resetRandom&&__resetRandom(0x88C0FFEE);g.startBattle({mode:'war',mapId:'skyport',diff:1,ranked:false,training:false});g.subState='playing';g.countdown=0;g.playerLocked=false;g.paused=false;g.frozenAI=false;if(g.player)g.player.protectT=9999;})()`);
            await b.ev('new Promise(res=>{let n=0;const f=()=>{if(++n>=25)res(true);else requestAnimationFrame(f);};requestAnimationFrame(f);})');
          }
          await b.ev('G.Game.quitBattle(true)'); await b.wait(80); await b.ev('new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res(true))))'); await b.send('HeapProfiler.collectGarbage').catch(() => {});
          cycles.push(await b.ev(`(()=>{const g=G.Game,i=g.renderer.info;const glc=Array.from(document.querySelectorAll('canvas')).filter(c=>{try{return !!(c.getContext('webgl2')||c.getContext('webgl'));}catch(e){return false;}}).length;return {state:g.state,heap:performance.memory?performance.memory.usedJSHeapSize:null,geometries:i.memory.geometries,textures:i.memory.textures,programs:i.programs?i.programs.length:0,sceneChildren:g.scene?g.scene.children.length:0,cameraAnchors:g.camera?g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length:0,canvas:document.querySelectorAll('canvas').length,glCanvases:glc,mainCanvas:!!(g.renderer&&g.renderer.domElement&&g.renderer.domElement.isConnected),vm:!!(G.TaczRuntime&&G.TaczRuntime._vmRec)};})()`));
        }
        const first = cycles[0], last = cycles[7], geoSpread = Math.max(...cycles.map(x => x.geometries)) - Math.min(...cycles.map(x => x.geometries));
        const geoGrowth = last.geometries - first.geometries, texGrowth = last.textures - first.textures, texLate = cycles[7].textures - cycles[4].textures;
        chk(key + ' 8 次退出大战场无视模/相机/画布残留（画布数量稳定）', cycles.every(x => x.state !== 'battle' && x.cameraAnchors === 0 && !x.vm && x.mainCanvas && x.glCanvases === cycles[0].glCanvases && x.canvas === cycles[0].canvas && x.sceneChildren <= 26), cycles.map(x => ({ st: x.state, cam: x.cameraAnchors, vm: x.vm, glc: x.glCanvases, cv: x.canvas, sc: x.sceneChildren })));
        // v95：修复角色/瞄具/掉落物几何体与名牌贴图释放 + 像素材质 LRU 上限后，几何体持平，纹理在前几局缓存预热后收敛
        // v94：作为对照基线，应复现既有每局 +~70 几何体 / +~70 纹理的线性增长（若不再复现说明基线文件或场景变了）
        if (ver.tag === 'v95') {
          chk(key + ' 重复进退渲染几何体不累积增长（波动 ≤16）', geoSpread <= 16 && geoGrowth <= 12, { first: first.geometries, last: last.geometries, geoGrowth, geoSpread });
          chk(key + ' 重复进退纹理受缓存上限约束并收敛（≤760 且后段增量 ≤70）', last.textures <= 760 && texGrowth <= 260 && texLate <= 70, { first: first.textures, last: last.textures, texGrowth, texLate, series: cycles.map(x => x.textures) });
        } else {
          chk(key + ' 基线对照：复现既有渲染资源线性增长', geoGrowth > 100 && texGrowth > 100, { first: first.geometries, last: last.geometries, geoGrowth, texFirst: first.textures, texLast: last.textures, texGrowth });
        }
        chk(key + ' 性能与压力流程无未处理脚本异常', b.errors.length === 0, b.errors.slice(0, 6));
        runs[key] = { viewport: [cfg.width, cfg.height], mobile: cfg.mobile, file: path.basename(ver.file), sha256: ver.sha256, heapBefore, sample, cycles, heapGrowthAfterWarmup: last.heap != null && first.heap != null ? last.heap - first.heap : null };
      } catch (e) { chk(key + ' 性能验收流程无异常', false, String(e && e.stack || e)); }
      await b.close();
    }
    const a = runs['v94_' + cfg.tag], c = runs['v95_' + cfg.tag];
    if (a && c) {
      runs['comparison_' + cfg.tag] = {
        startMsDelta: c.sample.startMs - a.sample.startMs,
        frameAvgMsDelta: c.sample.frameAvgMs - a.sample.frameAvgMs,
        frameP95MsDelta: c.sample.frameP95Ms - a.sample.frameP95Ms,
        drawMedianDelta: c.sample.drawMedian - a.sample.drawMedian,
        triangleMedianDelta: c.sample.triangleMedian - a.sample.triangleMedian,
        note: '同机同浏览器 SwiftShader 单次可复现对照；差值不是普遍硬件结论，不据此宣称所有设备提速。'
      };
    }
  }
  fs.writeFileSync(path.join(ROOT, 'docs/RENDER_PERF_COMPARISON.json'), JSON.stringify({ generatedAt: new Date().toISOString(), environment: 'Linux headless Chromium + SwiftShader', seed: '0x88C0FFEE', scenario: 'war / skyport / 70 sampled frames + 8 enter-quit cycles', limitations: '不代表真实硬件 GPU、真机帧率、发热、续航或 30 分钟真机压力', runs }, null, 2));
} catch (e) { chk('报告写出', false, String(e && e.stack || e)); }
console.log(`\n[t150] pass=${pass} fail=${fail} skip=${skip}${failures.length ? ' | ' + failures.join(' / ') : ''}`);
process.exit(fail ? 1 : 0);
