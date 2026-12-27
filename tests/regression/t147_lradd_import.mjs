// 真实 LesRaisins JAR：浏览器 ZIP 导入、多 namespace、跨包依赖、逐枪模型/视模/LOD/原始音效。
// ARR 资源只在本地测试；公开构建与 GitHub 均不包含 JAR、bundle 或 Base64。
import { launch } from '../lib/cdp.mjs';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const JAR = path.join(ROOT, '.tacz-cache/third-party/lradd-1.20.1-0.3.0.jar');
const PUBLIC = path.join(ROOT, '使命行动.html');
const OFFICIAL = path.join(ROOT, 'dist-local/tacz-acceptance.html');
let pass = 0, fail = 0, skip = 0; const failures = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 5000))); if (ok) pass++; else { fail++; failures.push(name); } };
const skp = (name, why) => { console.log('  SKIP ' + name + ' :: ' + why); skip++; };
const J = s => JSON.parse(s);
if (!fs.existsSync(JAR) || !fs.existsSync(PUBLIC) || !fs.existsSync(OFFICIAL)) {
  skp('真实第三方 JAR 浏览器验收', '需要本地 JAR、公开构建和官方四枪验收构建');
  console.log(`\n[t147] pass=${pass} fail=${fail} skip=${skip}`); process.exit(0);
}
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split('?')[0]); if (rel === '/') rel = '/使命行动.html';
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('not found'); }
  res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.jar') ? 'application/java-archive' : 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const importExpr = `(async()=>{const ab=await fetch('/.tacz-cache/third-party/lradd-1.20.1-0.3.0.jar').then(r=>r.arrayBuffer());const r=await G.TaczRuntime.importZip(new File([ab],'lradd-1.20.1-0.3.0.jar'),{onlyMapped:false});return JSON.stringify({ok:r.ok,error:r.error,guns:r.guns,source:r.source,report:r.report});})()`;
const reports = {};
try {
  for (const cfg of [{ tag: 'standalone', html: '/使命行动.html', full: true }, { tag: 'with_official', html: '/dist-local/tacz-acceptance.html', full: false }]) {
    const b = await launch({ width: 1280, height: 680, mobile: false });
    try {
      await b.nav(origin + cfg.html + '?t147=' + cfg.tag);
      let ready = false; for (let i = 0; i < 500; i++) { if (await b.ev('!!(window.G&&G.Game&&G.TaczRuntime&&G.TaczRuntime.ready)')) { ready = true; break; } await b.wait(100); }
      chk(cfg.tag + ' 页面启动', ready && b.errors.length === 0, b.errors.slice(0, 4));
      const before = J(await b.ev('JSON.stringify({guns:Object.keys(G.TaczRuntime.guns).length})'));
      const imp = J(await b.ev(importExpr)); reports[cfg.tag] = imp;
      chk(cfg.tag + ' 原始 JAR 经浏览器 ZIP 导入 76/76，覆盖 lradd/lrl 两命名空间', imp.ok && imp.guns === 76 && imp.source.indexedGuns === 76 && imp.source.namespaces.includes('lradd') && imp.source.namespaces.includes('lrl'), { ok: imp.ok, error: imp.error, guns: imp.guns, source: imp.source && { indexedGuns: imp.source.indexedGuns, namespaces: imp.source.namespaces } });
      chk(cfg.tag + ' 导入音效/附件采用共享池；缺失引用只入清单、不伪算已解析音频', imp.source.sharedSounds > 0 && imp.source.sharedAttachments > 0 && imp.source.unresolvedSounds.length > 0 && Object.values(imp.report.guns).some(g => g.soundRefs === 0 && g.sounds === 0), { sharedSounds: imp.source.sharedSounds, sharedAttachments: imp.source.sharedAttachments, unresolved: imp.source.unresolvedSounds.length, zeroSoundGuns: Object.values(imp.report.guns).filter(g => g.sounds === 0).length });
      chk(cfg.tag + ' glTF 动画明确记为不支持，不以模型成功冒充完整动画', imp.source.gltfAnimations.length === 23 && Object.values(imp.report.guns).filter(g => g.warnings.some(w => /glTF/.test(w))).length === 23, { gltf: imp.source.gltfAnimations.length });
      if (cfg.tag === 'standalone') chk('独立包不伪造跨包依赖；缺失官方音效/动画有明确清单', imp.source.reusedSounds.length === 0 && imp.source.reusedAnimations.length === 0 && imp.source.unresolvedSounds.length > 0, { reusedSounds: imp.source.reusedSounds.length, unresolved: imp.source.unresolvedSounds.length });
      else chk('官方预载后跨 namespace 复用原始音效与 Bedrock 动画，未解析引用减少', imp.source.reusedSounds.length > 0 && imp.source.reusedAnimations.length > 0 && imp.source.unresolvedSounds.length < reports.standalone.source.unresolvedSounds.length, { reusedSounds: imp.source.reusedSounds.length, reusedAnimations: imp.source.reusedAnimations.length, unresolved: imp.source.unresolvedSounds.length, standaloneUnresolved: reports.standalone.source.unresolvedSounds.length });

      await b.ev(`(()=>{audioInit();const g=G.Game;g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true});g.frozenAI=true;g.subState='playing';g.countdown=0;g.playerLocked=false;g.paused=false;for(const a of g.actors)if(a.isBot)a.alive=false;})()`);
      const ids = Object.keys(imp.report.guns), testIds = cfg.full ? ids : ['ash12', 'acr', 'mag7', 'mdr_308', 'ump45_crimson_foil', 'm4a1_zero', 'ak47_asiimov', 'm700_ocean'];
      const rows = J(await b.ev(`(async()=>{
        const ids=${JSON.stringify(testIds)},rt=G.TaczRuntime,ta=G.TaczAudio,g=G.Game,p=g.player,bot=g.actors.find(a=>a.isBot&&a.mesh)||g.actors.find(a=>a.isBot),out=[];
        if(bot){bot.alive=true;bot.mesh.visible=true;}const preload=ta.preloadGun;ta.preloadGun=()=>{};
        for(let i=0;i<ids.length;i++){
          const id=ids[i],gun=rt.guns[id];if(!gun){out.push({id,missing:true});continue;}
          if(!G.WMAP[id])G.WMAP[id]=Object.assign({},G.WMAP.m4a1,{id,name:id});p.weapon=id;p.wdef=G.WMAP[id];p.optic='iron';p.atts=[];p.reloading=false;p.mag=8;p.switchT=0;p.lastFireT=-99;p.speedNow=0;p.adsK=0;p.sprinting=false;p._sprintVis=0;
          let fp=false,bones=0,tris=0,texture=false,clips=Object.keys(gun.anim.clips||{}).length,error='',helpers=0,helperVisible=0;
          try{for(let k=0;k<5;k++)g.syncViewmodel(0.016,false);const r=rt._vmRec;fp=!!(r&&r.lastWid===id&&r.anchor.parent===g.camera&&r.anchor.visible&&!g.viewRoot.visible);bones=r?r.geo.stats.bones:0;tris=r?r.geo.stats.triangles:0;if(r)r.geo.root.traverse(o=>{if(o.isMesh&&o.userData.taczHelper){helpers++;if(o.visible)helperVisible++;}});if(r&&r.geo.texture&&r.geo.texture.image){for(let q=0;q<40&&!r.geo.texture.image.complete;q++)await new Promise(res=>setTimeout(res,20));texture=!!(r.geo.texture.image.width>0);}}catch(e){error=String(e&&e.message||e);}
          let tp=false,lod=false,muzzle=false;if(bot){try{bot.setWeapon(id,[],'iron','');tp=!!(bot.gun&&bot.gun.userData.tacz);lod=!!(bot.gun&&bot.gun.userData.lod);muzzle=!!(bot.gun&&bot.gun.userData.muzzle);}catch(e){error+=' '+String(e&&e.message||e);}}
          const list=ta._list(gun,'shoot'),url=list&&list[0];let decoded=null;if(url){ta.getBuffer(url);const pr=ta.loading.get(url);if(pr)await pr;decoded=ta.buffers.has(url);}
          out.push({id,namespace:gun.display.model.split(':')[0],fp,bones,tris,texture,clips,tp,lod,muzzle,helpers,helperVisible,decoded,sound:!!url,error});await new Promise(res=>setTimeout(res,20));
        }
        ta.preloadGun=preload;return JSON.stringify(out);
      })()`));
      const badFp = rows.filter(r => !r.fp || r.bones < 2 || r.tris < 12 || !r.texture), badTp = rows.filter(r => !r.tp || !r.lod || !r.muzzle), withSound = rows.filter(r => r.sound), badAudio = withSound.filter(r => !r.decoded);
      chk(cfg.tag + ` 逐枪第一人称 ${rows.length - badFp.length}/${rows.length}：真实模型/贴图接管视模`, badFp.length === 0, badFp);
      chk(cfg.tag + ' 定位/视角辅助 cube 全部隐藏，骨骼挂点仍保留', rows.every(r => r.helperVisible === 0) && rows.some(r => r.helpers > 0), rows.filter(r => r.helperVisible > 0).map(r => ({ id: r.id, helperVisible: r.helperVisible })));
      chk(cfg.tag + ` 逐枪第三人称 ${rows.length - badTp.length}/${rows.length}：LOD 与 muzzle 实挂`, badTp.length === 0, badTp);
      chk(cfg.tag + ` 可用原始枪声逐枪解码 ${withSound.length - badAudio.length}/${withSound.length}；无声音条目如实保留`, badAudio.length === 0, badAudio.map(x => x.id));
      chk(cfg.tag + ' 模型验收过程无脚本异常', rows.every(r => !r.error) && b.errors.length === 0, { rowErrors: rows.filter(r => r.error), browser: b.errors.slice(0, 4) });
      reports[cfg.tag].rows = rows;
      reports[cfg.tag].before = before;
      reports[cfg.tag].audio = J(await b.ev('JSON.stringify(G.TaczAudio.stats())'));
      chk(cfg.tag + ' 音频 PCM 受 LRU 上限约束且无解码失败', reports[cfg.tag].audio.bytes <= reports[cfg.tag].audio.maxBytes && reports[cfg.tag].audio.failedCount === 0 && reports[cfg.tag].audio.loading === 0, reports[cfg.tag].audio);

      await b.ev(`(()=>{const g=G.Game,p=g.player,id='${cfg.tag === 'standalone' ? 'ash12' : 'ump45_crimson_foil'}';p.weapon=id;p.wdef=G.WMAP[id];p.atts=[];p.optic='iron';p.lastFireT=-99;p.reloading=false;p.speedNow=0;p.sprinting=false;p._sprintVis=0;for(let i=0;i<40;i++)g.syncViewmodel(0.05,false);})()`);
      await b.wait(200); await b.shot(path.join(ROOT, 'tests/screenshots/t147_' + cfg.tag + '.png'));
      await b.ev('G.Game.quitBattle(true)'); await b.wait(100);
      const released = J(await b.ev('JSON.stringify({vm:!!G.TaczRuntime._vmRec,cam:G.Game.camera.children.filter(x=>x.name==="tacz_fp_anchor").length,rt:G.TaczRuntime.errors})'));
      chk(cfg.tag + ' 退出战斗无视模/相机残留，运行时不记录资源错误', !released.vm && released.cam === 0 && released.rt.length === 0, released);
    } catch (e) { chk(cfg.tag + ' 验收流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
  fs.writeFileSync(path.join(ROOT, 'docs/TACZ_LRADD_IMPORT.json'), JSON.stringify({ generatedAt: new Date().toISOString(), jar: 'lradd-1.20.1-0.3.0.jar', license: 'All Rights Reserved — local acceptance only', reports }, null, 2));
} finally { server.close(); }
console.log(`\n[t147] pass=${pass} fail=${fail} skip=${skip}${failures.length ? ' | ' + failures.join(' / ') : ''}`);
process.exit(fail ? 1 : 0);
