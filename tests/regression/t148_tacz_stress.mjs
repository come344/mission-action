// TaCZ 压力与恢复：快速切枪、音频并发、后台恢复、WebGL 上下文恢复、反复进退战斗。
// SwiftShader 仅验证功能/资源边界，不作为真实 GPU 或手机性能证据。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LOCAL = process.env.COD_TACZ_ALL_HTML || path.join(ROOT, 'dist-local', 'tacz-all-mapped.html');
let pass = 0, fail = 0, skip = 0; const failures = [], reports = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 5000))); if (ok) pass++; else { fail++; failures.push(name); } };
const skp = (name, why) => { console.log('  SKIP ' + name + ' :: ' + why); skip++; };
const J = s => JSON.parse(s);
if (!fs.existsSync(LOCAL)) { skp('TaCZ 压力恢复', '未找到本地 42 枪构建'); console.log(`\n[t148] pass=${pass} fail=${fail} skip=${skip}`); process.exit(0); }
for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  try {
    await b.nav(pathToFileURL(LOCAL).href + '?t148=' + cfg.tag);
    let ready = false; for (let i = 0; i < 600; i++) { if (await b.ev('!!(window.G&&G.Game&&G.TaczRuntime&&G.TaczRuntime.ready&&G.TaczRuntime.guns.m4a1)')) { ready = true; break; } await b.wait(100); }
    chk(cfg.tag + ' 整包启动', ready && b.errors.length === 0, b.errors.slice(0, 4));
    await b.ev(`(()=>{audioInit();G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true});G.Game.frozenAI=true;G.Game.subState='playing';G.Game.countdown=0;G.Game.playerLocked=false;G.Game.paused=false;for(const a of G.Game.actors)if(a.isBot)a.alive=false;})()`);
    const rapid = J(await b.ev(`(async()=>{
      const g=G.Game,p=g.player,rt=G.TaczRuntime,reps=[],seen=new Set();for(const m of rt.mappedGuns())if(!seen.has(m.tacz)){seen.add(m.tacz);reps.push(m);}
      let maxAnchors=0,minAnchors=99;const bad=[];
      for(let round=0;round<2;round++)for(const m of reps){p.weapon=m.game;p.wdef=G.WMAP[m.game];p.optic='iron';p.atts=[];p.reloading=false;p.lastFireT=-99;p.switchT=0;for(let k=0;k<3;k++)g.syncViewmodel(.016,false);const n=g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length;maxAnchors=Math.max(maxAnchors,n);minAnchors=Math.min(minAnchors,n);if(n!==1||!rt._vmRec||rt._vmRec.lastWid!==m.tacz)bad.push(m.game+':'+n);await new Promise(res=>setTimeout(res,8));}
      p.weapon='m4a1';p.wdef=G.WMAP.m4a1;p.optic='acog';p.atts=['muzzle_suppressor','grip_vertical','mag_high','stock_tactical'];for(let k=0;k<8;k++)g.syncViewmodel(.016,false);
      return JSON.stringify({models:reps.length,maxAnchors,minAnchors,bad,cache:rt._models.size,errors:rt.errors,audio:G.TaczAudio.stats()});
    })()`));
    chk(cfg.tag + ' 42 枪×2 轮快速切换：相机始终仅 1 个 TaCZ 视模，缓存有界', rapid.models === 42 && rapid.maxAnchors === 1 && rapid.minAnchors === 1 && rapid.bad.length === 0 && rapid.cache <= 84, rapid);
    chk(cfg.tag + ' 快速切换后音频 PCM 不越界、无运行错误', rapid.audio.bytes <= rapid.audio.maxBytes && rapid.audio.failedCount === 0 && rapid.errors.length === 0, rapid);

    const concurrent = J(await b.ev(`(async()=>{
      const ta=G.TaczAudio,g=G.TaczRuntime.getGun('m4a1'),u=g.sounds.shoot[0];ta.getBuffer(u);const pr=ta.loading.get(u);if(pr)await pr;const before=ta.played;for(let i=0;i<100;i++)sfx('gunshot',{wid:'m4a1',atts:[]});const immediate=ta.stats();for(let i=0;i<200&&ta.voices>0;i++)await new Promise(res=>setTimeout(res,50));return JSON.stringify({before,immediate,after:ta.stats(),cap:(G.Game.isTouch?16:24)});
    })()`));
    chk(cfg.tag + ' 100 次并发枪声受声部池/限幅控制，无解码失败', concurrent.immediate.voices <= concurrent.cap && concurrent.immediate.played + concurrent.immediate.dropped >= concurrent.before + 100 && concurrent.after.failedCount === 0 && concurrent.after.bytes <= concurrent.after.maxBytes, concurrent);

    const background = J(await b.ev(`(async()=>{
      const ctx=G.AUD.ctx;Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));await new Promise(res=>setTimeout(res,80));Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));for(let i=0;i<80&&ctx.state!=='running';i++)await new Promise(res=>setTimeout(res,50));const state=ctx.state;delete document.hidden;return JSON.stringify({state,audio:G.TaczAudio.stats()});
    })()`));
    chk(cfg.tag + ' 后台→前台后 AudioContext 恢复且资源状态有效', background.state === 'running' && background.audio.failedCount === 0, background);

    const restored = J(await b.ev(`(async()=>{
      const rc=G.RenderCore,r=rc.renderer,gl=r.getContext(),ext=gl.getExtension('WEBGL_lose_context');if(!ext)return JSON.stringify({unsupported:true});const before=rc.stats();ext.loseContext();for(let i=0;i<100&&!rc.state.contextLost;i++)await new Promise(res=>setTimeout(res,30));const lost=rc.stats();ext.restoreContext();for(let i=0;i<160&&(rc.state.contextLost||rc.state.restoredCount<=before.contextRestoredCount);i++)await new Promise(res=>setTimeout(res,50));const after=rc.stats();for(let i=0;i<10;i++)G.Game.syncViewmodel(.016,false);return JSON.stringify({before,lost,after,anchors:G.Game.camera.children.filter(x=>x.name==='tacz_fp_anchor').length,vm:!!G.TaczRuntime._vmRec});
    })()`));
    chk(cfg.tag + ' WebGL 上下文丢失→恢复：RenderCore 计数正确、视模仍唯一', restored.unsupported || (restored.lost.contextLost && restored.lost.contextLostCount === restored.before.contextLostCount + 1 && !restored.after.contextLost && restored.after.contextRestoredCount === restored.before.contextRestoredCount + 1 && restored.anchors === 1 && restored.vm), restored);

    const cycles = J(await b.ev(`(async()=>{
      const g=G.Game,rows=[];for(let i=0;i<4;i++){g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true});g.frozenAI=true;g.subState='playing';g.countdown=0;g.playerLocked=false;g.paused=false;const p=g.player;p.weapon='m4a1';p.wdef=G.WMAP.m4a1;p.optic='acog';p.atts=['muzzle_suppressor','grip_vertical','mag_high','stock_tactical'];for(let k=0;k<8;k++)g.syncViewmodel(.016,false);const entered=g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length;g.quitBattle(true);await new Promise(res=>setTimeout(res,50));rows.push({entered,after:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length,vm:!!G.TaczRuntime._vmRec,render:G.RenderCore.stats(),audio:G.TaczAudio.stats()});}return JSON.stringify(rows);
    })()`));
    chk(cfg.tag + ' 4 次进退战斗：每次进入 1 个视模、退出 0 残留，音频不越界', cycles.every(x => x.entered === 1 && x.after === 0 && !x.vm && x.audio.bytes <= x.audio.maxBytes && x.audio.failedCount === 0), cycles.map(x => ({ entered: x.entered, after: x.after, vm: x.vm, geometries: x.render.geometries, audioBytes: x.audio.bytes })));
    reports.push({ viewport: [cfg.w, cfg.h], rapid, concurrent, background, restored, cycles });
    const tailErrors = b.errors.filter(x => !/context lost|context restored/i.test(x));
    chk(cfg.tag + ' 压力流程无未处理脚本异常', tailErrors.length === 0, tailErrors.slice(0, 8));
  } catch (e) { chk(cfg.tag + ' 压力恢复流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}
fs.writeFileSync(path.join(ROOT, 'docs/TACZ_STRESS_REPORT.json'), JSON.stringify({ generatedAt: new Date().toISOString(), environment: 'Linux headless Chromium / SwiftShader; not hardware performance evidence', reports }, null, 2));
console.log(`\n[t148] pass=${pass} fail=${fail} skip=${skip}${failures.length ? ' | ' + failures.join(' / ') : ''}`);
process.exit(fail ? 1 : 0);
