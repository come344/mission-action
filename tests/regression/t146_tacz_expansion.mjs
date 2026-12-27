// TaCZ 扩展验收：当前真实武器库的全量官方映射、逐枪第一/第三人称、原始枪声、配件/动画/音效、音频 LRU。
// 本地资源仅用于 dist-local；公开 CI 无缓存时明确 SKIP，不以合成包冒充官方实收。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LOCAL = process.env.COD_TACZ_ALL_HTML || path.join(ROOT, 'dist-local', 'tacz-all-mapped.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
let pass = 0, fail = 0, skip = 0; const failures = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 5000))); if (ok) pass++; else { fail++; failures.push(name); } };
const skp = (name, why) => { console.log('  SKIP ' + name + ' :: ' + why); skip++; };
const J = s => JSON.parse(s);
if (!fs.existsSync(LOCAL)) {
  skp('官方全量映射双端实收', '未找到本地构建；用官方默认包生成 all-mapped.bundle.json 后构建 dist-local/tacz-all-mapped.html');
  console.log(`\n[t146] pass=${pass} fail=${fail} skip=${skip}`); process.exit(0);
}
for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m }); const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(pathToFileURL(LOCAL).href + '?t146=' + tag);
    let booted = false;
    for (let i = 0; i < 600; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.TaczRuntime&&G.TaczRuntime.ready)')) { booted = true; break; } await wait(100); }
    chk(tag + ' 59MiB 级本地整包可启动且无脚本错误', booted && b.errors.length === 0, { booted, screen: await ev('G.UI&&G.UI.screen'), errors: b.errors.slice(0, 4) });
    const boot = J(await ev(`JSON.stringify((()=>{const r=G.TaczRuntime;return {guns:Object.keys(r.guns).length,ids:Object.keys(r.guns),mapped:r.mappedGuns(),warnings:r.warnings,errors:r.errors,active:r.active};})())`));
    chk(tag + ' 当前真实武器库：76 个配置精确映射至 42 把不同官方枪，无错误型号凑数', boot.active && boot.guns === 42 && boot.mapped.length === 76 && boot.mapped.every(x => boot.ids.includes(x.tacz)) && !boot.mapped.some(x => x.tacz === 'timeless50' || x.tacz === 'mrad'), { guns: boot.guns, mapped: boot.mapped.length, wrong: boot.mapped.filter(x => x.tacz === 'timeless50' || x.tacz === 'mrad') });
    chk(tag + ' 注册期无错误；映射包含同型号变体（M24/M40/L115/M82/SCAR20/Kar98/MCX 等）', boot.errors.length === 0 && ['m24','m40','l115','w31_sr10','w31_dmr10','w59_sr36','w59_ar46'].every(id => boot.mapped.some(x => x.game === id)), boot.errors);

    await ev(`(()=>{audioInit();const g=G.Game;g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true});g.frozenAI=true;g.subState='playing';g.countdown=0;g.playerLocked=false;g.paused=false;const p=g.player;p.alive=true;p.hp=100;p.smart=false;p.autoBattle=false;for(const a of g.actors)if(a.isBot)a.alive=false;})()`);
    // 每把不同模型均真实走 syncViewmodel + Actor.setWeapon；每把 shoot 原始 OGG 都等待 decodeAudioData 完成。
    const rows = J(await ev(`(async()=>{
      const g=G.Game,p=g.player,rt=G.TaczRuntime,ta=G.TaczAudio;
      const reps=[];const seen=new Set();for(const m of rt.mappedGuns()){if(!seen.has(m.tacz)){seen.add(m.tacz);reps.push(m);}}
      const bot=g.actors.find(a=>a.isBot&&a.mesh)||g.actors.find(a=>a.isBot);if(bot){bot.alive=true;bot.mesh.visible=true;}
      const out=[];
      for(let i=0;i<reps.length;i++){
        const m=reps[i],gun=rt.getGun(m.game);p.weapon=m.game;p.wdef=G.WMAP[m.game];p.optic='iron';p.atts=[];p.reloading=false;p.mag=8;p.switchT=0;p.lastFireT=-99;p.speedNow=0;p.adsK=0;p.sprinting=false;p._sprintVis=0;
        for(let k=0;k<6;k++)g.syncViewmodel(0.016,false);
        const r=rt._vmRec,v=G.TaczCore.validateGun(gun);
        if(r&&r.geo.texture&&r.geo.texture.image){for(let q=0;q<40&&!r.geo.texture.image.complete;q++)await new Promise(res=>setTimeout(res,20));}
        let tp=false,muzzle=false,lod=false;if(bot){bot.setWeapon(m.game);tp=!!(bot.gun&&bot.gun.userData.tacz);muzzle=!!(bot.gun&&bot.gun.userData.muzzle);lod=!!(bot.gun&&bot.gun.userData.lod);}
        const url=gun.sounds.shoot&&gun.sounds.shoot[0];ta.getBuffer(url);const pending=ta.loading.get(url);if(pending)await pending;
        const decoded=!!(url&&ta.buffers.has(url));let played=false;if(i<8){const before=ta.played;sfx('gunshot',{wid:m.game,atts:[]});played=ta.played===before+1;}
        out.push({id:m.tacz,game:m.game,meta:v.ok,bones:r?r.geo.stats.bones:0,tris:r?r.geo.stats.triangles:0,clips:Object.keys(gun.anim.clips).length,fp:!!(r&&r.lastWid===m.tacz&&r.anchor.parent===g.camera&&r.anchor.visible&&!g.viewRoot.visible),tp,muzzle,lod,decoded,played,texture:!!(r&&r.geo.texture&&r.geo.texture.image&&r.geo.texture.image.width>0)});
        await new Promise(res=>setTimeout(res,24));
      }
      return JSON.stringify(out);
    })()`));
    const badMeta = rows.filter(r => !r.meta || r.bones < 2 || r.tris < 12 || r.clips < 8);
    const badFp = rows.filter(r => !r.fp || !r.texture);
    const badTp = rows.filter(r => !r.tp || !r.muzzle || !r.lod);
    const badAudio = rows.filter(r => !r.decoded);
    chk(tag + ` 逐枪元数据 ${rows.length}/42：有效骨骼/三角形/贴图/原始动画 clips`, rows.length === 42 && badMeta.length === 0, badMeta);
    chk(tag + ' 逐枪第一人称：42/42 原始模型真实挂相机、接管视模且贴图已加载', badFp.length === 0, badFp);
    chk(tag + ' 逐枪第三人称：42/42 Actor.setWeapon 实挂 TaCZ LOD 与 muzzle', badTp.length === 0, badTp);
    chk(tag + ' 逐枪音频：42/42 原始 shoot OGG 解码成功；前 8 把实际播放', badAudio.length === 0 && rows.slice(0, 8).every(r => r.played), { decodeFailures: badAudio.map(x => x.id), playFailures: rows.slice(0, 8).filter(x => !x.played).map(x => x.id) });
    fs.writeFileSync(path.join(ROOT, 'docs', cfg.m ? 'TACZ_MOBILE_MATRIX.json' : 'TACZ_DESKTOP_MATRIX.json'), JSON.stringify({ generatedAt: new Date().toISOString(), viewport: [cfg.w, cfg.h], rows }, null, 2));

    const features = J(await ev(`(async()=>{
      const g=G.Game,p=g.player,rt=G.TaczRuntime,ta=G.TaczAudio;
      p.weapon='m4a1';p.wdef=G.WMAP.m4a1;p.atts=['muzzle_suppressor','grip_vertical','mag_high','stock_tactical'];p.optic='acog';p.reloading=false;p.lastFireT=-99;p.switchT=0;p.mag=12;
      for(let i=0;i<8;i++)g.syncViewmodel(0.016,false);const r=rt._vmRec;
      const slots=r.att.attached.map(a=>a.slot),ids=r.att.attached.map(a=>a.id),attSounds=r.att.attached.filter(a=>a.sounds&&a.sounds.install).length;
      const reticleHidden=r.att.attached.every(a=>!a.geo||(a.geo.reticleBones||[]).every(x=>!x.visible));
      p.reloading=true;p.reloadT=1;p.reloadT0=2;p.mag=0;g.syncViewmodel(0.016,false);const xmag={state:r.state,clip:r.animator.currentName};p.reloading=false;p.reloadT=0;
      for(let i=0;i<4;i++)g.syncViewmodel(0.016,false);
      document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyH',bubbles:true}));const inspect={state:r.state,clip:r.animator.currentName};
      p.lastFireT=-99;p.switchT=0;for(let i=0;i<4;i++)g.syncViewmodel(0.016,false);
      p.speedNow=4;p.stance='stand';p.sprinting=true;p._sprintVis=1;p.adsK=0;for(let i=0;i<5;i++)g.syncViewmodel(0.05,false);const run={state:r.state,clip:r.animator.currentName};
      const sg=rt.getGun('m4a1'),url=sg.sounds.silence&&sg.sounds.silence[0];ta.getBuffer(url);const pr=ta.loading.get(url);if(pr)await pr;const before=ta.played;sfx('gunshot',{wid:'m4a1',atts:['muzzle_suppressor']});const silencePlayed=ta.played===before+1;
      p.weapon='uzi';p.wdef=G.WMAP.uzi;p.atts=[];p.optic='iron';p.speedNow=0;p.sprinting=false;p._sprintVis=0;p.reloading=false;p.lastFireT=-99;for(let i=0;i<8;i++)g.syncViewmodel(0.016,false);
      const ur=rt._vmRec;for(let q=0;q<40&&ta.voices>0;q++)await new Promise(res=>setTimeout(res,80));
      const uurl=ur.gun.sounds.reload_empty[0];ta.getBuffer(uurl);const up=ta.loading.get(uurl);if(up)await up;
      const b2=ta.played;p.reloading=true;p.mag=0;p.reloadT=1;p.reloadT0=2;g.syncViewmodel(0.016,false);await new Promise(res=>setTimeout(res,180));const uzi={events:Object.keys(ur.gun.events).length,clip:ur.animator.currentName,rawPlayed:ta.played>b2,hasDisplay:!!ur.gun.sounds.reload_empty,audio:ta.stats()};p.reloading=false;
      return JSON.stringify({slots,ids,attSounds,reticleHidden,xmag,inspect,run,silencePlayed,uzi,key:rt.presentationKey(p)});
    })()`));
    chk(tag + ' 六槽改装：配件真实挂载；分划板不遮挡腰射；配置变化会重建视模', ['scope','muzzle','grip','extended_mag','stock'].every(x => features.slots.includes(x)) && features.attSounds >= 3 && features.reticleHidden, features);
    chk(tag + ' 扩容弹匣选择原始 reload_empty_xmag；H 检视、原始 run 动画均生效', features.xmag.state === 'reload' && /reload_empty_xmag/.test(features.xmag.clip) && features.inspect.state === 'inspect' && /inspect/.test(features.inspect.clip) && features.run.clip === 'run', { xmag: features.xmag, inspect: features.inspect, run: features.run });
    chk(tag + ' 原始消音枪声与无动画事件音枪械的原始 reload display 音补偿均生效', features.silencePlayed && features.uzi.events === 0 && features.uzi.rawPlayed && features.uzi.hasDisplay && /reload_empty/.test(features.uzi.clip), { silence: features.silencePlayed, uzi: features.uzi });

    await ev(`(()=>{G.Game.quitBattle(true);})()`);
    for (let i = 0; i < 400; i++) { if (J(await ev('JSON.stringify(G.TaczAudio.stats())')).loading === 0) break; await wait(100); }
    const end = J(await ev(`JSON.stringify((()=>({audio:G.TaczAudio.stats(),vm:G.TaczRuntime._vmRec,cam:G.Game.camera.children.filter(x=>x.name==='tacz_fp_anchor').length,rt:G.TaczRuntime.errors,render:G.RenderCore.stats()}))())`));
    chk(tag + ' 资源释放/内存：退出无视模残留；音频 PCM 不超 LRU 上限，解码无失败', end.vm === null && end.cam === 0 && end.audio.bytes <= end.audio.maxBytes && end.audio.failedCount === 0 && end.audio.loading === 0, end.audio);
    chk(tag + ' 全流程无脚本与 TaczRuntime 错误', b.errors.length === 0 && end.rt.length === 0, { errors: b.errors.slice(0, 4), rt: end.rt });
    await ev(`(()=>{G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true});G.Game.frozenAI=true;G.Game.subState='playing';G.Game.countdown=0;G.Game.playerLocked=false;G.Game.paused=false;const p=G.Game.player;p.weapon='m4a1';p.wdef=G.WMAP.m4a1;p.optic='acog';p.atts=['muzzle_suppressor','grip_vertical','mag_high','stock_tactical'];for(const a of G.Game.actors)if(a.isBot)a.alive=false;for(let i=0;i<40;i++)G.Game.syncViewmodel(0.05,false);})()`);
    await wait(150); await b.shot(DIR + 't146_tacz_' + (cfg.m ? 'mobile' : 'desktop') + '.png');
  } catch (e) { chk(tag + ' 全量实收流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}
console.log(`\n[t146] pass=${pass} fail=${fail} skip=${skip}${failures.length ? ' | ' + failures.join(' / ') : ''}`);
process.exit(fail ? 1 : 0);
