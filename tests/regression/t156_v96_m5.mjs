// v96 M5 验收：WebGPU 最小真实原型（Three r180 官方 WebGPURenderer）+ 可选后端入口/回退/device lost
// ① 静态：原型真实调用 requestAdapter/requestDevice/getContext('webgpu')/configure/renderPass，主游戏默认 WebGL2 不内嵌 TaCZ/WebGPU 运行时
// ② 原型独立页：WebGL2(forceWebGL) 与 WebGPU 同场景（真实 TaCZ m4a1 + Bot + 沙漠小镇片段）均实际渲染，同场景截图非黑且接近；benchmark 字段/真实资源统计
// ③ 原型：模拟 device lost → 销毁旧 renderer/context、重建画布并恢复 WebGL2 仍可渲染；初始化失败自动回退
// ④ 主游戏公开构建桌面（WebGPU 能力开启环境）：默认仍 WebGL2；设置显示后端状态；RenderCore 可选 runtime 成功/初始化失败回退/device lost 重建画布（隔离单元）；主渲染不受影响
// ⑤ 主游戏公开构建手机端：默认 WebGL2 稳定可玩、设置显示后端状态
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const PUB = path.join(ROOT, '使命行动.html');
const PROTO = path.join(ROOT, 'dist-local', 'mission-action-webgpu-proto.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const HTML = fs.readFileSync(PUB, 'utf8');
const WG_FLAGS = ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-features=Vulkan', '--use-vulkan=swiftshader'];
let pass = 0, fail = 0, skip = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const skp = (n, why) => { console.log('  SKIP ' + n + ' :: ' + why); skip++; };
const J = s => (typeof s === 'string' ? JSON.parse(s) : s);
const pix = (file) => { try { const out = execFileSync('python3', ['-c', `from PIL import Image; import json\nim=Image.open(${JSON.stringify(file)}).convert('RGB'); w,h=im.size; sm=im.resize((120,68)); px=list(sm.getdata()); n=len(px); print(json.dumps({'w':w,'h':h,'mean':[round(sum(p[i] for p in px)/n,1) for i in range(3)],'uniq':len(set(px)),'std':round((sum(sum(p)/3 for p in px)/n),1)}))`], { encoding: 'utf8' }); return J(out); } catch (e) { return { err: String(e && e.message || e) }; } };
const nonBlack = (p) => !p.err && p.mean[0] > 35 && p.mean[1] > 35 && p.mean[2] > 25 && Math.max(...p.mean) > 60 && p.uniq > 150;
const colorDist = (a, b) => Math.sqrt(a.mean.reduce((s, v, i) => s + (v - b.mean[i]) ** 2, 0));
const waitProto = async (b) => { for (let i = 0; i < 400; i++) { if (await b.ev('!!(window.__proto && __proto.state && __proto.state._bootDone)')) return true; await b.wait(100); } return false; };
const waitMenu = async (b) => { for (let i = 0; i < 350; i++) { if (await b.ev(`!!(window.G&&G.UI&&G.RenderCore&&document.getElementById('menu')&&document.getElementById('menu').classList.contains('on'))`)) return true; await b.wait(100); } return false; };

// ---------- ① 静态 ----------
{
  const entry = fs.readFileSync(path.join(ROOT, 'src/webgpu_proto/entry.js'), 'utf8');
  const render = fs.readFileSync(path.join(ROOT, 'src/g8_render.js'), 'utf8');
  const pkg = J(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  chk('静态：原型真实调用 navigator.gpu.requestAdapter() → adapter.requestDevice() → WebGPURenderer(device) → device.lost 监听', /navigator\.gpu\.requestAdapter\(\)/.test(entry) && /adapter\.requestDevice\(\)/.test(entry) && /new WebGPURenderer\(\{ canvas: c, device: gpuDevice/.test(entry) && /dev\.lost\.then|lastDevice\.lost/.test(entry) && /handleDeviceLost/.test(entry));
  chk('静态：原型同场景提供 WebGL2 fallback（forceWebGL:true，同一 Three r180 WebGPURenderer）与真实 TaCZ 资源加载（G.TaczCore.buildGeometry）', /forceWebGL:\s*true/.test(entry) && /TaczCore\.buildGeometry|TC\.buildGeometry/.test(entry) && /m4a1/.test(entry) && /buildBot/.test(entry) && /buildMapSegment/.test(entry));
  if (!fs.existsSync(PROTO)) skp('静态：原型产物包含真实 WebGPU 上下文 configure / render pass / command buffer 调用（three r180）不内联正式游戏 32 枪包', '未找到本地原型产物（需本地 TaCZ bundle 构建；公开/CI 环境仅跑公开版与静态源码断言）');
  else chk('静态：原型产物包含真实 WebGPU 上下文 configure / render pass / command buffer 调用（three r180）不内联正式游戏 32 枪包', /getContext\("webgpu"\)/.test(fs.readFileSync(PROTO, 'utf8')) && /configure\(\{device:/.test(fs.readFileSync(PROTO, 'utf8')) && /beginRenderPass/.test(fs.readFileSync(PROTO, 'utf8')));
  chk('静态：G.RenderCore 增加可选后端选择/状态/失败回退/device lost 重建（preferredBackend/resolveBackend/attachWebGPURuntime/handleWebGPUDeviceLost/rebuildRenderer）', /preferredBackend:\s*'webgl'/.test(render) && /resolveBackend\(opts\)/.test(render) && /attachWebGPURuntime\(runtime\)/.test(render) && /handleWebGPUDeviceLost\(message\)/.test(render) && /rebuildRenderer\(kind, reason, opts\)/.test(render) && /replaceChild\(nc, oldCanvas\)/.test(render) && /backendState\(\)/.test(render));
  chk('静态：默认后端仍为 WebGL2，公开构建不内嵌 TaCZ / WebGPU 原型运行时 / three r180', /preferredBackend:\s*'webgl'/.test(render) && !HTML.includes('__prototype_webgpu__') && !/id="tacz-bundle"/.test(HTML) && !HTML.includes('data:audio/ogg;base64,') && !/WebGPURenderer/.test(HTML));
  chk('依赖锁定：three@0.180.0 + esbuild@0.25.12（devDependencies），主游戏仍使用 src/vendor/three.min.js r157 WebGL', pkg.devDependencies && /^[\^~]?0\.180\.0$/.test(pkg.devDependencies.three || '') && /^\^?0\.25\.12$/.test(pkg.devDependencies.esbuild || '') && fs.existsSync(path.join(ROOT, 'src/vendor/three.min.js')));
}

// ---------- ② 原型：WebGL2 对照 + WebGPU 真实渲染 ----------
const protoData = {};
if (!fs.existsSync(PROTO)) skp('原型独立页（WebGL2 对照 + WebGPU 真实渲染 + device lost/回退）', '未找到本地原型产物 dist-local/mission-action-webgpu-proto.html（需本地 TaCZ bundle；公开版与 RenderCore 断言仍完整执行）');
else {
  const b = await launch({ width: 1100, height: 620, extraArgs: WG_FLAGS });
  const ev = b.ev, wait = b.wait;
  try {
    const url = pathToFileURL(PROTO).href;
    // WebGL2 forceWebGL 对照
    await b.nav(url + '?backend=webgl&t=' + Date.now());
    chk('原型：WebGL2（forceWebGL）对照页启动完成', await waitProto(b) && b.errors.length === 0, b.errors.slice(0, 3));
    await wait(300);
    const stG = J(await ev('JSON.stringify(__proto.api.getStatus())'));
    chk('原型 WebGL2：同一场景使用 Three r180 WebGPURenderer 的 WebGLBackend（非 WebGPU），真实 TaCZ m4a1 资源（81 骨骼/37 网格/9466 三角/128×128 贴图）+ Bot + 沙漠小镇片段', stG.ready === true && stG.backend === 'webgl' && /WebGLBackend/.test(stG.backendKind) && stG.renderer === 'THREE.WebGPURenderer' && stG.threeRevision === '180' && stG.gun && stG.gun.id === 'm4a1' && stG.gun.boneCount === 81 && stG.gun.meshes === 37 && stG.gun.triangles === 9466 && stG.gun.tex === '128x128' && stG.bot === true && /DesertTownSegment/.test(stG.map) && stG.meshes >= 100 && stG.triangles >= 18000 && stG.materials >= 30 && stG.canvas[0] === 960 && stG.canvas[1] === 540, stG);
    const benG = J(await ev('(async()=>JSON.stringify(await __proto.api.benchmark({frames:30,warmup:4})))()'));
    chk('原型 WebGL2：benchmark 记录 CPU avg/P50/P95/P99、DrawCalls/Triangles/纹理/几何体，无 GL 错误（gpuQueueWaitMs=null）', benG.ok === true && benG.backend === 'webgl' && benG.cpuMs && ['avg', 'p50', 'p95', 'p99'].every(k => typeof benG.cpuMs[k] === 'number' && benG.cpuMs[k] > 0) && benG.cpuMs.p99 >= benG.cpuMs.p50 && benG.drawCalls > 0 && benG.sceneTriangles === 21330 && benG.materials >= 30 && benG.textures >= 5 && benG.geometries >= 60 && benG.glError === '0' && benG.gpuQueueWaitMs === null, benG);
    const fG = DIR + 'v96_m5_proto_webgl.png'; await b.shot(fG); const pG = pix(fG);
    chk('原型 WebGL2 截图：场景真实可见（非黑、含墙面/角色/枪械多种颜色）', nonBlack(pG), pG);
    // WebGPU 实验后端
    await b.nav(url + '?backend=webgpu&t=' + Date.now());
    chk('原型：WebGPU 实验页启动完成（真实 GPU 调用链路，无页面错误）', await waitProto(b) && b.errors.length === 0, b.errors.slice(0, 3));
    await wait(400);
    const stW = J(await ev('JSON.stringify(__proto.api.getStatus())'));
    chk('原型 WebGPU：后端为官方 WebGPUBackend（r180）；显式 requestAdapter/requestDevice 且渲染器使用同一 device；device.lost 已监听；适配器信息已上报', stW.ready === true && stW.backend === 'webgpu' && stW.backendKind === 'WebGPUBackend' && stW.renderer === 'THREE.WebGPURenderer' && stW.threeRevision === '180' && stW.deviceRequested === true && stW.sameDeviceAsRequested === true && stW.deviceLostHooked === true && stW.adapterInfo && stW.adapterInfo.vendor === 'google' && stW.adapterInfo.architecture === 'swiftshader' && stW.gpuErrors.length === 0, stW);
    chk('原型 WebGPU：真实 TaCZ m4a1（81 骨骼/37 网格/9466 三角/128×128 贴图）+ Bot + 沙漠小镇片段同一场景完成首帧渲染', stW.gun && stW.gun.id === 'm4a1' && stW.gun.boneCount === 81 && stW.gun.meshes === 37 && stW.gun.triangles === 9466 && stW.gun.tex === '128x128' && stW.bot === true && stW.meshes === stG.meshes && stW.triangles === stG.triangles && stW.materials === stG.materials && stW.canvas[0] === 960 && stW.canvas[1] === 540 && stW.frame >= 1, stW);
    const benW = J(await ev('(async()=>JSON.stringify(await __proto.api.benchmark({frames:6,warmup:1})))()'));
    chk('原型 WebGPU：benchmark 记录 CPU avg/P50/P95/P99 与 GPU 队列等待、DrawCalls/Triangles/纹理/几何体/适配器信息（SwiftShader 仅自动化回归，不作真实 GPU 性能结论）', benW.ok === true && benW.backend === 'webgpu' && benW.backendKind === 'WebGPUBackend' && benW.cpuMs && ['avg', 'p50', 'p95', 'p99'].every(k => typeof benW.cpuMs[k] === 'number' && benW.cpuMs[k] > 0) && benW.gpuQueueWaitMs && benW.gpuQueueWaitMs.p50 > 0 && benW.drawCalls > 0 && benW.sceneTriangles === 21330 && benW.materials >= 30 && benW.textures >= 5 && benW.geometries >= 60 && benW.adapterInfo && benW.adapterInfo.architecture === 'swiftshader' && benW.canvas[0] === 960 && benW.canvas[1] === 540, benW);
    const fW = DIR + 'v96_m5_proto_webgpu.png'; await b.shot(fW); const pW = pix(fW);
    chk('原型 WebGPU 截图：场景真实可见（非黑、光照/贴图正常，与 WebGL2 同场景平均颜色接近）', nonBlack(pW) && colorDist(pW, pG) < 55 && Math.abs(pW.uniq - pG.uniq) < 900, { pW, pG, dist: +colorDist(pW, pG).toFixed(1) });
    const logs = await ev('(typeof __proto.state.logs === "object" ? JSON.stringify(__proto.state.logs) : "[]")').catch(() => '[]');
    protoData.webgl = { status: stG, bench: benG, pixels: pG }; protoData.webgpu = { status: stW, bench: benW, pixels: pW };
    console.log('  [M5 DATA] webgl init=' + benG.initMs + 'ms cpu(p50/p95/p99)=' + benG.cpuMs.p50 + '/' + benG.cpuMs.p95 + '/' + benG.cpuMs.p99 + ' draw=' + benG.drawCalls + ' tex=' + benG.textures + ' geo=' + benG.geometries + ' | webgpu init=' + benW.initMs + 'ms cpu(p50/p95/p99)=' + benW.cpuMs.p50 + '/' + benW.cpuMs.p95 + '/' + benW.cpuMs.p99 + ' gpuQueueP50=' + benW.gpuQueueWaitMs.p50 + 'ms draw=' + benW.drawCalls + ' tex=' + benW.textures + ' geo=' + benW.geometries);

    // ---------- ③ 原型：device lost → 重建 WebGL2 可继续渲染；初始化失败回退 ----------
    await ev('window.__oldProtoCv = __proto.state.canvas; 1');
    const lost = J(await ev('(async()=>JSON.stringify(await __proto.api.simulateDeviceLost()))()'));
    await wait(450);
    const stL = J(await ev('JSON.stringify(__proto.api.getStatus())'));
    const sameCv = await ev('__proto.state.canvas === window.__oldProtoCv');
    chk('原型 device lost：退出 WebGPU 实验后端 → 销毁旧 renderer/context → 重建新画布 → 恢复 WebGL2 并继续渲染（新画布节点）', lost.ok === true && lost.backend === 'webgl-fallback' && /device_lost/.test(stL.fallbackReason || '') && stL.ready === true && stL.backend === 'webgl-fallback' && /WebGLBackend/.test(stL.backendKind) && stL.lostInfo && stL.lostInfo.reason === 'destroyed' && sameCv === false && stL.frame >= 1 && stL.canvas[0] === 960 && stL.canvas[1] === 540, { lost, stL, sameCv });
    const fL = DIR + 'v96_m5_proto_after_lost.png'; await b.shot(fL); const pL = pix(fL);
    chk('原型 device lost 恢复后截图：场景正常可见（非黑、光照贴图正常）', nonBlack(pL) && colorDist(pL, pG) < 60, pL);
    const txtL = await ev('document.body.innerText');
    chk('原型 device lost 恢复：HUD/日志提示回退原因并显示已恢复到 WebGL 后端', /自动回退/.test(txtL) && /已恢复到 WebGL 后端/.test(txtL) && /device_lost/.test(txtL));
    // 初始化失败 → 自动回退 WebGL2
    await ev(`(()=>{ try { Object.defineProperty(navigator.gpu,'requestAdapter',{value:async()=>null,configurable:true}); } catch(e){} return 1; })()`);
    await ev('window.__oldProtoCv2 = __proto.state.canvas; 1');
    const failOk = await ev('(async()=>await __proto.api.setBackend("webgpu"))()');
    await wait(380);
    const stF = J(await ev('JSON.stringify(__proto.api.getStatus())'));
    const sameCv2 = await ev('__proto.state.canvas === window.__oldProtoCv2');
    chk('原型 WebGPU 初始化失败（requestAdapter 返回 null）：自动回退 WebGL2 并重建画布，页面保持可渲染（ready=true / frame 增长）', failOk === false && stF.backend === 'webgl-fallback' && /requestAdapter\(\) 返回 null/.test(stF.fallbackReason || '') && stF.ready === true && sameCv2 === false && stF.frame >= 1 && stF.gpuErrors.length === 0, { failOk, stF, sameCv2 });
    const fF = DIR + 'v96_m5_proto_fallback.png'; await b.shot(fF); const pF = pix(fF);
    chk('原型初始化失败回退后截图：场景正常可见', nonBlack(pF), pF);
    const unexpectedErr = b.errors.filter(e => !/WebGPU Device Lost|Device was destroyed/.test(String(e)));
    chk('原型流程无未预期脚本/渲染错误（仅 three 对模拟 device lost 的控制台记录属预期）', unexpectedErr.length === 0 && stF.gpuErrors.length === 0, unexpectedErr.slice(0, 4));
  } catch (e) { chk('原型流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ④ 主游戏公开版：桌面（启用 WebGPU API/适配器的环境仍默认 WebGL2） ----------
{
  const b = await launch({ width: 1280, height: 680, extraArgs: WG_FLAGS });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(pathToFileURL(PUB).href + '?m5=desk&t=' + Date.now());
    chk('公开版（桌面，WebGPU 能力可用环境）正常进入大厅', await waitMenu(b) && b.errors.length === 0, b.errors.slice(0, 3));
    await wait(500);
    const def = J(await ev(`JSON.stringify((()=>{ const rc=G.RenderCore, st=rc.stats(); return {backend:rc.backend, preferred:rc.preferredBackend, statsBackend:st.backend, active:st.activeBackend, preferredStats:st.preferredBackend, kind:st.backendKind, bs:rc.backendState(), caps:{api:rc.capabilities.webgpuApi, adapter:rc.capabilities.webgpuAdapter, vendor:rc.capabilities.webgpuVendor||''}, hasRuntime:!!rc.webgpuRuntime, renderer:!!rc.renderer}; })())`));
    chk('公开版默认仍使用稳定 WebGL2：active=webgl2 / preferred=webgl / 无 WebGPU runtime；WebGPU 仅能力上报（适配器可用）', def.backend === 'webgl2' && def.preferred === 'webgl' && def.statsBackend === 'webgl2' && def.active === 'webgl2' && def.preferredStats === 'webgl' && def.kind === 'webgl' && def.hasRuntime === false && def.renderer === true && def.bs.preferredBackend === 'webgl' && def.bs.activeBackend === 'webgl2' && def.bs.runtime === '' && def.caps.api === true && def.caps.adapter === true && /swiftshader|google/i.test(def.caps.vendor || ''), def);
    const resolve = J(await ev(`JSON.stringify((()=>{ const rc=G.RenderCore; const a=rc.resolveBackend({}); rc.setBackendPreference('webgpu'); const b1=rc.resolveBackend({}); rc.setBackendPreference('webgl'); const c=rc.resolveBackend({}); return {a,b1,c,pref:rc.preferredBackend}; })())`));
    chk('RenderCore 后端选择：优先 webgl 返回 webgl；请求 webgpu 但未接入运行时 → 明确回退 WebGL2 并记录原因；恢复偏好后仍 webgl', resolve.a.kind === 'webgl' && resolve.b1.kind === 'webgl' && resolve.b1.fallback === true && /未接入 WebGPU 运行时|主游戏保持 WebGL2/.test(resolve.b1.reason || '') && resolve.c.kind === 'webgl' && resolve.pref === 'webgl', resolve);
    // 设置页后端状态
    await ev('G.UI.openSettings();'); await wait(250);
    const ui = J(await ev(`JSON.stringify((()=>{ const txt=document.getElementById('modalBody').innerText; return {hasStable:/渲染后端：WebGL2（稳定）/.test(txt),hasProto:/WebGPU 实验原型：适配器可用/.test(txt),hasNote:/不改变正式后端/.test(txt)}; })())`));
    chk('设置页显示当前渲染后端为 WebGL2（稳定），并标注 WebGPU 实验原型仅独立验证、不改变正式后端', ui.hasStable && ui.hasProto && ui.hasNote, ui);
    await b.shot(DIR + 'v96_m5_main_settings_desktop.png');
    // 隔离单元：可选 WebGPU runtime 成功 → device lost → 重建画布并回到 WebGL2；失败 runtime 回退
    const unit = J(await ev(`(async()=>{
      const rc=G.RenderCore; const snap={renderer:rc.renderer, game:rc.game, attached:rc.attached, backend:rc.backend, preferred:rc.preferredBackend, runtime:rc.webgpuRuntime, webgpu:rc._webgpu, state:JSON.parse(JSON.stringify(rc.state)), reason:rc.state.backendReason, protoCaps:Object.assign({},rc.capabilities)};
      const wrap=document.createElement('div'); wrap.id='rcUnitWrap'; wrap.style.cssText='position:fixed;left:-9999px;top:0'; document.body.appendChild(wrap);
      const cv1=document.createElement('canvas'); cv1.width=320; cv1.height=180; wrap.appendChild(cv1);
      let lostResolve=null, disposed=0, created=0, lostHookCb=null;
      const lostP=new Promise(r=>{lostResolve=r;});
      const fakeR={ isFakeWebGPU:true, domElement:cv1, render(){}, info:{render:{calls:7,triangles:1234},memory:{geometries:2,textures:3},programs:[],reset(){}}, dispose(){disposed++;} };
      const runtime={ name:'mock-webgpu-runtime', create(canvas,opts){ created++; return { renderer:fakeR, device:{ lost:lostP }, dispose(){ disposed++; } }; } };
      const fakeGame={ canvas:cv1, scene:null, viewRoot:null, _dprNow:1 };
      rc.game=fakeGame; rc.attached=false; rc.setBackendPreference('webgpu'); rc.attachWebGPURuntime(runtime);
      const rr=rc.createRenderer(cv1,{backend:'webgpu', quality:'mid'});
      const state1={same:rr===fakeR, backend:rc.backend, kind:rc.backendState().backendKind, runtime:rc.backendState().runtime, hooked:rc.state.deviceLostHooked, preferred:rc.preferredBackend, active:rc.stats().activeBackend};
      rc.attach(fakeGame, rr);
      // device lost（真实 device.lost Promise resolve）
      lostResolve({ reason:'destroyed', message:'mock GPU device lost' });
      for(let i=0;i<30 && rc.backend==='webgpu';i++) await new Promise(r=>setTimeout(r,30));
      const newCv=fakeGame.canvas;
      const state2={backend:rc.backend, kind:rc.backendKind, preferred:rc.preferredBackend, lostCount:rc.state.backendLostCount, lastErr:rc.state.lastBackendError, switched:rc.state.backendSwitchCount, canvasReplaced:newCv!==cv1, canvasConnected:!!(newCv&&newCv.isConnected), fakeDisposed:disposed>=1, rendererWebGL:!!(rc.renderer&&rc.renderer.isWebGLRenderer), gameRendererSame:fakeGame.renderer===rc.renderer, attached:rc.attached, active:rc.stats().activeBackend};
      // 失败 runtime 回退 WebGL2
      const cv2=document.createElement('canvas'); cv2.width=160; cv2.height=90; wrap.appendChild(cv2);
      const badRuntime={ name:'bad-runtime', create(){ throw new Error('模拟 WebGPU 初始化失败'); } };
      rc.attachWebGPURuntime(badRuntime); rc.setBackendPreference('webgpu');
      const r2=rc.createRenderer(cv2,{backend:'webgpu'});
      const state3={backend:rc.backend, isWebGL:!!(r2&&r2.isWebGLRenderer), preferred:rc.preferredBackend, fallback:rc.state.fallbackReason||''};
      // 清理并还原主游戏 RenderCore 状态
      try{ if(r2&&r2.dispose) r2.dispose(); }catch(e){}
      try{ if(rc.renderer&&rc.renderer.dispose&&rc.renderer.isWebGLRenderer) rc.renderer.dispose(); }catch(e){}
      wrap.remove();
      rc.renderer=snap.renderer; rc.game=snap.game; rc.attached=snap.attached; rc.backend=snap.backend; rc.preferredBackend=snap.preferred; rc.webgpuRuntime=snap.runtime; rc._webgpu=snap.webgpu; Object.assign(rc.state, snap.state); rc.state.backendReason=snap.reason; rc.capabilities=snap.protoCaps;
      const restored={backend:rc.backend, preferred:rc.preferredBackend, rendererSame:rc.renderer===snap.renderer, gameSame:rc.game===G.Game, attached:rc.attached, active:rc.stats().activeBackend};
      return {state1,state2,state3,restored};
    })()`));
    chk('RenderCore 可选 WebGPU runtime（隔离单元）：注册 runtime 后 createRenderer 返回 WebGPU renderer，状态 active=webgpu/preferred=webgpu，并挂接 device.lost', unit.state1.same === true && unit.state1.backend === 'webgpu' && unit.state1.kind === 'webgpu' && unit.state1.runtime === 'mock-webgpu-runtime' && unit.state1.hooked === true && unit.state1.preferred === 'webgpu' && unit.state1.active === 'webgpu', unit.state1);
    chk('RenderCore device lost（隔离单元）：device.lost 触发 → 销毁旧 renderer/context → 重建新 canvas → 回到 WebGL2（真实 WebGLRenderer）并重新 attach，偏好恢复 webgl', unit.state2.backend === 'webgl2' && unit.state2.preferred === 'webgl' && unit.state2.lostCount === 1 && /device_lost: mock GPU device lost/.test(unit.state2.lastErr || '') && unit.state2.switched >= 1 && unit.state2.canvasReplaced === true && unit.state2.canvasConnected === true && unit.state2.fakeDisposed === true && unit.state2.rendererWebGL === true && unit.state2.gameRendererSame === true && unit.state2.attached === true && unit.state2.active === 'webgl2', unit.state2);
    chk('RenderCore runtime 初始化异常（隔离单元）：自动回退真实 WebGL2 并记录失败原因', unit.state3.backend === 'webgl2' && unit.state3.isWebGL === true && unit.state3.preferred === 'webgl' && /WebGPU 初始化失败，已回退 WebGL2/.test(unit.state3.fallback || '') && /模拟 WebGPU 初始化失败/.test(unit.state3.fallback || ''), unit.state3);
    chk('隔离单元结束后主游戏 RenderCore 状态完全还原（WebGL2 / 原 renderer / 原 Game / attached）', unit.restored.backend === 'webgl2' && unit.restored.preferred === 'webgl' && unit.restored.rendererSame === true && unit.restored.gameSame === true && unit.restored.attached === true && unit.restored.active === 'webgl2', unit.restored);
    // 主游戏实际渲染仍正常（主 WebGLRenderer 渲染当前场景并检查上下文/绘制）
    const play = J(await ev(`(()=>{ const g=G.Game, r=G.RenderCore.renderer; const mesh=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([-0.5,-0.5,0,0.5,-0.5,0,0,0.5,0]),3)), new THREE.MeshBasicMaterial({color:0xff5533})); mesh.frustumCulled=false; mesh.position.set(0,0,-2); g.scene.add(mesh); try{ if(r.info) r.info.autoReset=false; r.info.reset(); }catch(e){} g.camera.updateMatrixWorld(true); r.render(g.scene, g.camera); const info=r.info.render; const gl=r.getContext(); const st=G.RenderCore.stats(); g.scene.remove(mesh); try{mesh.geometry.dispose(); mesh.material.dispose();}catch(e){} return {webgl:!!r.isWebGLRenderer,webgl2:!!(r.capabilities&&r.capabilities.isWebGL2),backend:st.backend,active:st.activeBackend,calls:info.calls||0,tri:info.triangles||0,ctxLost:!!(gl&&gl.isContextLost&&gl.isContextLost()),err:gl&&gl.getError?gl.getError():0}; })()`));
    chk('公开版主渲染在单元测试后仍为正常 WebGL2：主 renderer 真实渲染测试三角网格成功（draw/triangles>0、无 GL 错误），WebGL2 上下文未丢失', play.webgl === true && play.webgl2 === true && play.backend === 'webgl2' && play.active === 'webgl2' && play.calls >= 1 && play.tri >= 1 && play.ctxLost === false && play.err === 0, play);
    chk('公开版桌面流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));
  } catch (e) { chk('公开版桌面流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ⑤ 主游戏公开版：手机端（默认环境无 WebGPU 参数） ----------
{
  const b = await launch({ width: 844, height: 390, mobile: true });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(pathToFileURL(PUB).href + '?m5=mob&t=' + Date.now());
    chk('公开版（手机 844×390）正常进入大厅', await waitMenu(b) && b.errors.length === 0, b.errors.slice(0, 3));
    await wait(300);
    const st = J(await ev(`JSON.stringify((()=>{ const rc=G.RenderCore, s=rc.stats(), bs=rc.backendState(); return {backend:rc.backend, active:s.activeBackend, preferred:s.preferredBackend, kind:s.backendKind, runtime:bs.runtime, capsApi:rc.capabilities.webgpuApi, touch:rc.capabilities.touch}; })())`));
    chk('公开版手机端默认稳定 WebGL2（无 WebGPU runtime），能力字段与后端状态一致', st.backend === 'webgl2' && st.active === 'webgl2' && st.preferred === 'webgl' && st.kind === 'webgl' && st.runtime === '' && st.touch === true, st);
    const start = J(await ev(`(()=>{ const g=G.Game, r=G.RenderCore.renderer; const mesh=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([-0.5,-0.5,0,0.5,-0.5,0,0,0.5,0]),3)), new THREE.MeshBasicMaterial({color:0x33aa55})); mesh.frustumCulled=false; mesh.position.set(0,0,-2); g.scene.add(mesh); try{ if(r.info) r.info.autoReset=false; r.info.reset(); }catch(e){} g.camera.updateMatrixWorld(true); r.render(g.scene, g.camera); const info=r.info.render; const st=G.RenderCore.stats(); const gl=r.getContext(); g.scene.remove(mesh); try{mesh.geometry.dispose(); mesh.material.dispose();}catch(e){} return {webgl:!!r.isWebGLRenderer,webgl2:!!(r.capabilities&&r.capabilities.isWebGL2),backend:st.backend,active:st.activeBackend,calls:info.calls||0,tri:info.triangles||0,canvas:[r.domElement.width,r.domElement.height],ctxLost:!!(gl&&gl.isContextLost&&gl.isContextLost()),err:gl&&gl.getError?gl.getError():0}; })()`));
    chk('公开版手机端主渲染器在 WebGL2 正常渲染测试网格（draw/triangles>0、无 GL 错误、上下文正常、画布尺寸有效）', start.webgl === true && start.webgl2 === true && start.backend === 'webgl2' && start.active === 'webgl2' && start.calls >= 1 && start.tri >= 1 && start.canvas[0] > 0 && start.canvas[1] > 0 && start.ctxLost === false && start.err === 0, start);
    await ev('G.UI.openSettings();'); await wait(220);
    const uiTxt = await ev('document.getElementById("modalBody").innerText');
    chk('手机端设置页同样显示 WebGL2 稳定后端状态与 WebGPU 原型提示', /渲染后端：WebGL2（稳定）/.test(uiTxt) && /WebGPU 实验原型：/.test(uiTxt) && /不改变正式后端/.test(uiTxt));
    chk('公开版手机端流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));
  } catch (e) { chk('公开版手机端流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}
console.log('\n[v96-m5] ' + pass + ' / ' + (pass + fail) + ' PASS' + (skip ? ', ' + skip + ' SKIP' : '') + (fail ? ', ' + fail + ' FAIL' : ''));
process.exit(fail ? 1 : 0);
