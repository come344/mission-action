// v96 M7.1 验收：TaCZ _texCache 加固 + 真实官方 TaCZ JAR 浏览器导入全流程（导入 / 重复导入 / 刷新恢复 / 清除 / 内存）
// 真实资源：~/.cache/tacz/TACZ @ b971bad7 官方默认枪包原始文件打包为 JAR（.tacz-cache/official/tacz_default_gun_b971bad7.jar，gitignore，不入库）。
// 不使用合成包或内嵌 bundle 代替：公开无资源版从零导入后应恢复全部 31 把正式枪并实际开局验证；无本地官方 JAR 时明确 SKIP。
import { launch } from '../lib/cdp.mjs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const PUB = path.join(ROOT, '使命行动.html');
const JAR_REL = '.tacz-cache/official/tacz_default_gun_b971bad7.jar';
const JAR = path.join(ROOT, JAR_REL);
const HTML = fs.readFileSync(PUB, 'utf8');
const CORE_SRC = fs.readFileSync(path.join(ROOT, 'src/g8_tacz_core.js'), 'utf8');
const RT_SRC = fs.readFileSync(path.join(ROOT, 'src/g8_tacz.js'), 'utf8');
const EXPECTED_TACZ = ['m4a1','ak47','scar_h','hk416d','aug','ak12','qbz_95','mcx_spear_lt','hk_mp5a5','uzi','p90','vector45','hk_mp7a1','ump45','tec_9','m249','pkm','rpk','ai_awp','m700','m107','svd','sks_tactical','scar_mk20','mk14','aa12','glock_17','deagle','m1911','p320','m9a4'].sort();
let pass = 0, fail = 0, skip = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 1900))); if (ok) pass++; else { fail++; fails.push(n); } };
const skp = (n, why) => { console.log('  SKIP ' + n + ' :: ' + why); skip++; };
const J = s => (typeof s === 'string' ? JSON.parse(s) : s);

// ---------- ① 静态：缓存实现与接入 ----------
chk('静态：_texCache 默认有界（maxEntries=128 / maxBytes=8MB），完整源内容双哈希 + 逐条完整 src 比对分桶，暴露 texCacheStats 与 releaseTextureOwner',
  /_texCache:\s*typeof Map/.test(CORE_SRC) && /texCacheConfig:\s*\{\s*maxEntries:\s*128,\s*maxBytes:\s*8\s*\*\s*1024\s*\*\s*1024\s*\}/.test(CORE_SRC) &&
  /_texHash\(src\)/.test(CORE_SRC) && /rec\.src === src/.test(CORE_SRC) && /key = base \+ '~' \+ n/.test(CORE_SRC) &&
  /texCacheStats\(\)/.test(CORE_SRC) && /releaseTextureOwner\(owner\)/.test(CORE_SRC) && /configureTexCache\(cfg\)/.test(CORE_SRC) &&
  /_texStats:\s*\{\s*hits:/.test(CORE_SRC) && /protectedEntries/.test(CORE_SRC) && /overCap/.test(CORE_SRC));
chk('静态：安全释放 —— LRU 仅淘汰无 owner 保护条目，clearCache() 默认跳过受保护贴图，仅显式 force 才全量释放；正式枪械/配件贴图绑定 owner 并暴露统计',
  /_texReclaim\(keepKey\)/.test(CORE_SRC) && /if \(rec\.key === keepKey \|\| \(rec\.owners && rec\.owners\.size\)\) continue;/.test(CORE_SRC) &&
  /if \(!force && rec\.owners && rec\.owners\.size\)/.test(CORE_SRC) && /const force = opts === true \|\| !\!\(opts && opts\.force\)/.test(CORE_SRC) &&
  /protect: true, owner: texOwner/.test(RT_SRC) && /protect: true, owner: attOwner/.test(RT_SRC) && /texCache: CORE\.texCacheStats/.test(RT_SRC));
chk('静态：刷新恢复回归修复（activeMissing 方法名正确、重复导入不重复登记 bundle 元数据、不保留无用的整包 _bundle 引用）',
  !/this\.missingActive\(\)/.test(RT_SRC) && /this\.activeMissing\(\)\.length/.test(RT_SRC) && /if \(!this\.bundles\.some\(x => JSON\.stringify\(x\) === metaKey\)\) this\.bundles\.push\(meta\)/.test(RT_SRC) && !/g\._bundle\s*=\s*bundle/.test(RT_SRC));
chk('合规：公开 使命行动.html 不含内联 TaCZ bundle / OGG 受限资源', !/id="tacz-bundle"/.test(HTML) && !HTML.includes('data:audio/ogg;base64,'));

// 运行 TaCZ 核心单测（包含新增缓存单测）
{
  let ok = true, out = '';
  try { out = execFileSync('node', ['--test', path.join(ROOT, 'tests/tacz/tacz_core.test.mjs')], { encoding: 'utf8' }); }
  catch (e) { ok = false; out = String(e && e.stdout || '') + String(e && e.stderr || ''); }
  chk('单测：tests/tacz/tacz_core.test.mjs 全通过（含完整资源键/理论碰撞分桶、有界 LRU、保护 owner、安全 clearCache、字节预算）',
    ok && /# pass 8/.test(out) && /# fail 0/.test(out), out.slice(-700));
}

// ---------- ② 真实官方 TaCZ JAR 浏览器导入全流程 ----------
if (!fs.existsSync(JAR)) skp('真实官方 TaCZ JAR 浏览器导入（导入/重复导入/刷新恢复/清除/内存）', '未找到 ' + JAR_REL + '（官方资源仅本地缓存，公开仓库/CI 自动跳过）');
else {
  const jarSize = fs.statSync(JAR).size;
  const jarSha = crypto.createHash('sha256').update(fs.readFileSync(JAR)).digest('hex');
  const zipInfo = J(execFileSync('python3', ['-c', `import zipfile,json,sys
z=zipfile.ZipFile(sys.argv[1]); n=z.namelist()
guns=[x for x in n if x.endswith('.json') and '/data/tacz/index/guns/' in x]
print(json.dumps({'entries':len(n),'guns':len(guns),'meta':any(x.endswith('/tacz_default_gun/gunpack.meta.json') for x in n),'four':all(any(x.endswith('/data/tacz/index/guns/'+g+'.json') for x in n) for g in ['m4a1','hk_mp5a5','ai_awp','glock_17']),'path':'assets/tacz/custom/tacz_default_gun/data/tacz/index/guns/m4a1.json' in n}))`, JAR], { encoding: 'utf8' }));
  chk('真实官方资源包：JAR 来自官方 TACZ 仓库 b971bad7 默认枪包原始文件（70 把枪 index、gunpack.meta.json、含 M1 四枪；非合成包）',
    jarSize > 50 * 1024 * 1024 && zipInfo.meta && zipInfo.guns === 70 && zipInfo.four && zipInfo.path && zipInfo.entries > 4000, { jarSize, jarSha, zipInfo });

  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]);
    let f = null;
    if (rel === '/' || rel === '/使命行动.html') f = PUB;
    else if (rel === '/official.jar') f = JAR;
    if (!f || !fs.existsSync(f)) { res.writeHead(404); return res.end('not found'); }
    res.setHeader('Content-Type', f === PUB ? 'text/html; charset=utf-8' : 'application/java-archive');
    const st = fs.statSync(f); res.setHeader('Content-Length', st.size);
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cod_m71_profile_'));
  const waitMenu = async (br) => { for (let i = 0; i < 400; i++) { if (await br.ev('!!(window.G&&G.Game&&G.UI&&G.TaczRuntime&&document.getElementById("menu")&&document.getElementById("menu").classList.contains("on"))')) return true; await br.wait(100); } return false; };
  const waitCacheSettled = async (br) => { let s = ''; for (let i = 0; i < 600; i++) { s = await br.ev('G.TaczRuntime&&G.TaczRuntime.cacheState'); if (s && !['loading', 'idle'].includes(s)) break; await br.wait(100); } return s; };
  const gcHeap = async (br) => { try { await br.send('HeapProfiler.collectGarbage'); await br.wait(80); await br.send('HeapProfiler.collectGarbage'); } catch (e) { try { await br.ev('window.gc&&window.gc()'); } catch (e2) {} } await br.wait(100); return J(await br.ev('JSON.stringify({used:performance.memory?performance.memory.usedJSHeapSize:0,total:performance.memory?performance.memory.totalJSHeapSize:0})')); };
  const idbCount = (br) => br.ev(`(async()=>{ try{ const db=await new Promise((res,rej)=>{const q=indexedDB.open('tacz_rt_cache_v1',1);q.onupgradeneeded=()=>{try{q.transaction.abort();}catch(e){}};q.onsuccess=()=>res(q.result);q.onerror=()=>res(null);}); if(!db) return 0; if(!db.objectStoreNames.contains('bundles')){db.close();return 0;} const n=await new Promise((res,rej)=>{const tx=db.transaction('bundles','readonly');const q=tx.objectStore('bundles').count();q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);}); db.close(); return n; }catch(e){ return -1; } })()`);
  const importInPage = (br) => br.ev(`(async()=>{ const ab=await fetch('/official.jar').then(r=>r.arrayBuffer()); const f=new File([ab],'tacz_default_gun_b971bad7.jar',{type:'application/java-archive'}); const t0=performance.now(); const r=await G.TaczRuntime.importZip(f,{}); const ms=Math.round(performance.now()-t0); const T=G.TaczRuntime; return JSON.stringify({ok:r.ok,error:r.error||'',guns:r.guns,cached:!!r.cached,ms,fetched:ab.byteLength,source:{indexedGuns:r.source&&r.source.indexedGuns,namespaces:r.source&&r.source.namespaces,sharedSounds:r.source&&r.source.sharedSounds,sharedAttachments:r.source&&r.source.sharedAttachments},active:T.active,ready:T.hasAllActiveResources(),missing:T.activeMissing().length,cacheState:T.cacheState,cacheError:T.cacheError||'',errors:T.errors.slice(0,5),warnings:T.warnings.length,bundles:T.bundles.length,ids:Object.keys(T.guns).sort(),events:T.events?Object.values(T.events).reduce((n,a)=>n+(Array.isArray(a)?a.length:0),0):0}); })()`);
  const restoredState = (br) => br.ev(`(()=>{ const T=G.TaczRuntime; const geo=T.guns&&T.guns['m4a1']?T.buildModel('m4a1',{lod:false,cache:false}):null; const modelOk=!!geo&&Array.isArray(geo.bones)&&geo.bones.length>0&&geo.stats&&geo.stats.meshes>0&&!!geo.texture; if(geo&&T._disposeGunGeo) T._disposeGunGeo(geo); return JSON.stringify({active:T.active,ready:T.hasAllActiveResources(),guns:Object.keys(T.guns).length,missing:T.activeMissing().length,cacheState:T.cacheState,cacheError:T.cacheError||'',bundles:T.bundles.length,errors:T.errors.slice(0,5),modelOk,ids:Object.keys(T.guns).sort(),tc:T.stats().texCache}); })()`);
  const b = await launch({ width: 1280, height: 680, mobile: false, extraArgs: ['--js-flags=--expose-gc'], userDataDir: profile });
  let heap0 = { used: 0, total: 0 }, heap1 = heap0, heap2 = heap0, heapInPage = heap0, heapRestored = heap0, heapCleared = heap0;
  const allPageErrs = [];
  try {
    await b.nav(origin + '/?m71import=' + Date.now());
    const booted = await waitMenu(b);
    await waitCacheSettled(b);
    const base = J(await b.ev('JSON.stringify({active:G.TaczRuntime.active,guns:Object.keys(G.TaczRuntime.guns).length,missing:G.TaczRuntime.activeMissing().length,cacheState:G.TaczRuntime.cacheState,stats:G.TaczRuntime.stats(),core:G.TaczCore.texCacheStats()})'));
    chk('公开无资源版启动基线：无内联资源、active=false、缺 31 把、缓存状态 empty；TexCache 默认上限 128 条/8MB 且统计字段齐全',
      booted && !base.active && base.guns === 0 && base.missing === 31 && base.cacheState === 'empty' && base.core && base.core.maxEntries === 128 && base.core.maxBytes === 8 * 1024 * 1024 && base.core.entries === 0 && ['hits','misses','evictions','protectedEntries','protectedSkipped','disposed','collisions','overCap'].every(k => k in base.core), base);
    heap0 = await gcHeap(b); console.log('  [MEM] baseline heap=' + Math.round(heap0.used / 1048576) + 'MB');

    // 1) 首次导入真实 JAR
    const r1 = J(await importInPage(b));
    chk('真实官方 JAR 首次浏览器导入：成功解析并映射全部 31 把正式枪、直达 IndexedDB 缓存，缺枪归零、0 错误',
      r1.ok && r1.guns === 31 && r1.cached && r1.active && r1.ready && r1.missing === 0 && r1.cacheState === 'saved' && r1.errors.length === 0 && r1.fetched === jarSize &&
      JSON.stringify(r1.ids) === JSON.stringify(EXPECTED_TACZ) && r1.source.indexedGuns === 31 && r1.source.namespaces.includes('tacz') && r1.source.sharedSounds > 0 && r1.source.sharedAttachments > 0,
      { ...r1, ids: r1.ids.length, expected: EXPECTED_TACZ.length, jarSize });
    console.log('  [IMPORT1] ms=' + r1.ms + ' guns=' + r1.guns + ' sounds=' + r1.source.sharedSounds + ' attachments=' + r1.source.sharedAttachments + ' jarBytes=' + r1.fetched);
    const idb1 = await idbCount(b), storageUse = await b.ev(`navigator.storage.estimate().then(e=>e.usage||0)`);
    chk('导入后 IndexedDB：仅 1 条 bundle 缓存且占用真实 > 10MB', idb1 === 1 && storageUse > 10 * 1024 * 1024, { idb1, storageUse });
    heap1 = await gcHeap(b); console.log('  [MEM] after import1 heap=' + Math.round(heap1.used / 1048576) + 'MB');

    // 导入后真实资源与战斗/安全清理联动
    const afterImport = J(await b.ev(`(()=>{
      const T=G.TaczRuntime, C=G.TaczCore, g=G.Game;
      const models=['m4a1','mp5','awm','glock'].map(id=>{ try{ const geo=T.buildModel(id,{lod:false,cache:false}); const ok=!!geo&&Array.isArray(geo.bones)&&geo.bones.length>0&&geo.stats&&geo.stats.meshes>0&&!!geo.texture; const r={id,ok,bones:geo&&geo.bones?geo.bones.length:0,meshes:geo&&geo.stats?geo.stats.meshes:0}; if(geo&&T._disposeGunGeo) T._disposeGunGeo(geo); return r; }catch(e){ return {id,ok:false,err:String(e&&e.message||e)}; } });
      const tc0=T.stats().texCache;
      const cleared=C.clearCache();
      const tc1=T.stats().texCache;
      try{ G.UI.closeModal&&G.UI.closeModal(); }catch(e){}
      const started=g.startBattle({mode:'tdm',mapId:'desert',diff:0,ranked:false,training:true});
      let vmOk=false, texMem=0, clear2=null, tc2=null;
      if(started!==false){
        g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false;
        const p=g.player; if(p){ p.alive=true; p.switchT=0; p.pendingSlot=-1; if(p.applySlot) p.applySlot(p.slot||0); }
        for(let i=0;i<3;i++){ g.time+=0.016; g.syncViewmodel(0.016,false); }
        vmOk=!!T._vmRec && g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length===1;
        texMem=g.renderer&&g.renderer.info&&g.renderer.info.memory?g.renderer.info.memory.textures:0;
        clear2=C.clearCache(); tc2=T.stats().texCache;
        g.quitBattle(true);
      }
      return JSON.stringify({models,tc0,cleared,tc1,started,vmOk,texMem,clear2,tc2,afterExit:{state:g.state,vm:T._vmRec===null,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length},errors:T.errors.slice(0,5)}); })()`));
    chk('真实导入资源可实际构建使用：M1 四枪 buildModel 全部成功（含骨骼/网格/贴图），贴图缓存 misses>=4 且全部受保护、overCap=false',
      afterImport.models.every(x => x.ok) && afterImport.tc0 && afterImport.tc0.entries >= 4 && afterImport.tc0.protectedEntries >= 4 && afterImport.tc0.protectedEntries === afterImport.tc0.entries && afterImport.tc0.misses >= 4 && afterImport.tc0.overCap === false && afterImport.tc0.entries <= 128,
      afterImport);
    chk('安全释放（真实枪械使用中）：默认 clearCache() 不释放受保护贴图（removed=0/kept=entries），随即用导入资源进入 TDM、构建第一人称视模并正常退出',
      afterImport.cleared && afterImport.cleared.removed === 0 && afterImport.cleared.kept === afterImport.tc0.protectedEntries && afterImport.tc1.protectedEntries === afterImport.tc0.protectedEntries && afterImport.tc1.disposed === afterImport.tc0.disposed &&
      afterImport.started !== false && afterImport.vmOk && afterImport.texMem > 0 && afterImport.clear2 && afterImport.clear2.removed === 0 && afterImport.clear2.kept === afterImport.tc2.protectedEntries && afterImport.tc2.protectedEntries > 0 && afterImport.afterExit.state === 'menu' && afterImport.afterExit.vm && afterImport.afterExit.anchors === 0 && afterImport.errors.length === 0,
      afterImport);

    // 2) 重复导入同一 JAR
    const r2 = J(await importInPage(b));
    const state2 = J(await b.ev(`(()=>{ const T=G.TaczRuntime, C=G.TaczCore, g=G.Game; const before=T.stats().texCache; const geo=T.buildModel('m4a1',{lod:false,cache:false}); if(geo&&T._disposeGunGeo) T._disposeGunGeo(geo); const after=T.stats().texCache; return JSON.stringify({bundles:T.bundles.length,bundlesMeta:T.bundles,errors:T.errors.slice(0,5),cacheState:T.cacheState,ready:T.hasAllActiveResources(),before,after}); })()`));
    const idb2 = await idbCount(b);
    chk('重复导入真实官方 JAR：第二次仍成功 31 枪/缓存 saved/0 错误；bundle 登记去重保持 1 条、IDB 保持 1 条、事件引用数不增长、不重复加载贴图',
      r2.ok && r2.guns === 31 && r2.cached && r2.active && r2.ready && r2.missing === 0 && r2.cacheState === 'saved' && r2.errors.length === 0 && r2.fetched === jarSize &&
      r2.bundles === 1 && state2.bundles === 1 && state2.bundlesMeta.length === 1 && state2.ready && state2.errors.length === 0 &&
      r2.events === r1.events && state2.after.entries === state2.before.entries && state2.after.protectedEntries === state2.before.protectedEntries && idb2 === 1,
      { r2: { ...r2, ids: r2.ids.length }, state2, idb2 });
    heap2 = await gcHeap(b); console.log('  [MEM] after import2 heap=' + Math.round(heap2.used / 1048576) + 'MB');
    chk('重复导入内存：GC 后 JS 堆不出现接近翻倍/持续滞留（相对首次导入增量 < 64MB 且 < 25%）',
      heap1.used > 0 && heap2.used > 0 && (heap2.used - heap1.used) < 64 * 1024 * 1024 && heap2.used < heap1.used * 1.25, { heap1, heap2, deltaMB: +((heap2.used - heap1.used) / 1048576).toFixed(1) });

    // 3) 同页刷新恢复
    await b.nav(origin + '/?m71reload=' + Date.now());
    const reloadMenu = await waitMenu(b); await waitCacheSettled(b);
    const restored = J(await restoredState(b));
    chk('刷新恢复（真实 IndexedDB）：同页 reload 后从缓存恢复全部 31 枪，cacheState=restored、0 错误、模型可构建；恢复后贴图缓存受保护且有界',
      reloadMenu && restored.active && restored.ready && restored.guns === 31 && restored.missing === 0 && restored.cacheState === 'restored' && restored.cacheError === '' && restored.bundles >= 1 && restored.errors.length === 0 && restored.modelOk && JSON.stringify(restored.ids) === JSON.stringify(EXPECTED_TACZ) && restored.tc && restored.tc.entries >= 1 && restored.tc.entries <= restored.tc.maxEntries && restored.tc.bytes <= restored.tc.maxBytes && !restored.tc.overCap,
      { ...restored, ids: restored.ids.length });
    heapInPage = await gcHeap(b); console.log('  [MEM] same-page reload heap (CDP may retain old context)=' + Math.round(heapInPage.used / 1048576) + 'MB');
    allPageErrs.push(...b.errors.slice(0, 5));
  } catch (e) { chk('真实官方 JAR 首次导入/重复导入/刷新流程无异常', false, String(e && e.stack || e)); }
  await b.close();

  // 3b) 重开同一 profile（干净渲染进程）核对恢复态内存与结构；再清缓存重开核对回落
  let b2 = null, b3 = null;
  try {
    b2 = await launch({ width: 1280, height: 680, mobile: false, extraArgs: ['--js-flags=--expose-gc'], userDataDir: profile });
    await b2.nav(origin + '/?m71restore_fresh=' + Date.now());
    const menu2 = await waitMenu(b2); const cs2 = await waitCacheSettled(b2);
    const restored2 = J(await restoredState(b2));
    heapRestored = await gcHeap(b2); console.log('  [MEM] restored fresh-process heap=' + Math.round(heapRestored.used / 1048576) + 'MB');
    chk('刷新/重开恢复（干净进程，同一 profile）：恢复 31 枪且模型可构建，GC 后堆与首次导入后同量级（<= 1.5× + 16MB）',
      menu2 && cs2 === 'restored' && restored2.active && restored2.ready && restored2.guns === 31 && restored2.missing === 0 && restored2.modelOk && restored2.errors.length === 0 && restored2.cacheState === 'restored' &&
      heap1.used > 0 && heapRestored.used > 0 && heapRestored.used <= heap1.used * 1.5 + 16 * 1024 * 1024,
      { menu2, cs2, restored2: { ...restored2, ids: restored2.ids.length }, heap1, heapRestored });
    const clearRes = J(await b2.ev(`(async()=>{ const T=G.TaczRuntime; const ok=await T.clearBundleCache(); return JSON.stringify({ok,cacheState:T.cacheState,errors:T.errors.slice(0,3)}); })()`));
    const idbCleared = await idbCount(b2);
    chk('清除缓存：clearBundleCache 返回成功并删除 IndexedDB（bundle 计数 0）', clearRes.ok && clearRes.cacheState === 'cleared' && idbCleared === 0 && clearRes.errors.length === 0, { clearRes, idbCleared });
    allPageErrs.push(...b2.errors.slice(0, 5));
    await b2.close(); b2 = null;

    b3 = await launch({ width: 1280, height: 680, mobile: false, extraArgs: ['--js-flags=--expose-gc'], userDataDir: profile });
    await b3.nav(origin + '/?m71cleared=' + Date.now());
    const menu3 = await waitMenu(b3); const cs3 = await waitCacheSettled(b3);
    const afterClear = J(await b3.ev('JSON.stringify({active:G.TaczRuntime.active,guns:Object.keys(G.TaczRuntime.guns).length,missing:G.TaczRuntime.activeMissing().length,cacheState:G.TaczRuntime.cacheState,errors:G.TaczRuntime.errors.slice(0,3)})'));
    const idbAfter = await idbCount(b3);
    heapCleared = await gcHeap(b3); console.log('  [MEM] after clear + fresh process heap=' + Math.round(heapCleared.used / 1048576) + 'MB');
    chk('清除后重开：恢复无资源基线（active=false、0 枪、缺 31、cacheState=empty、IDB 无残留、0 错误）',
      menu3 && cs3 === 'empty' && !afterClear.active && afterClear.guns === 0 && afterClear.missing === 31 && afterClear.cacheState === 'empty' && afterClear.errors.length === 0 && idbAfter === 0,
      { menu3, cs3, afterClear, idbAfter });
    chk('清除内存：GC 后堆回到基线附近（<= 基线+24MB 且显著低于恢复态），全流程无页面脚本异常',
      heap0.used > 0 && heapCleared.used > 0 && heapCleared.used <= heap0.used + 24 * 1024 * 1024 && heapRestored.used > 0 && heapCleared.used < heapRestored.used * 0.5 && allPageErrs.length === 0 && b3.errors.length === 0,
      { heap0, heap1, heap2, heapRestored, heapCleared, allPageErrs, b3errs: b3.errors.slice(0, 5) });
    console.log('  [MEM SUMMARY] baseline=' + Math.round(heap0.used / 1048576) + 'MB import1=' + Math.round(heap1.used / 1048576) + 'MB import2=' + Math.round(heap2.used / 1048576) + 'MB restored=' + Math.round(heapRestored.used / 1048576) + 'MB cleared=' + Math.round(heapCleared.used / 1048576) + 'MB');
    allPageErrs.push(...b3.errors.slice(0, 5));
  } catch (e) { chk('真实官方 JAR 重开恢复/清除流程无异常', false, String(e && e.stack || e)); }
  if (b2) { try { await b2.close(); } catch (e) {} }
  if (b3) { try { await b3.close(); } catch (e) {} }
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
  await new Promise(r => server.close(r));
}

console.log('\n[v96-m71] ' + pass + ' / ' + (pass + fail) + ' PASS' + (fail ? ', ' + fail + ' FAIL' : '') + (skip ? ', ' + skip + ' SKIP' : ''));
process.exit(fail ? 1 : 0);
