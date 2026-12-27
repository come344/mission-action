// 第 93 批验收（P1–P5 可测范围）：
// ① 公开构建不含任何 TaCZ 第三方资源，默认回退原程序化枪械；RenderCore/TaczCore/TaczRuntime/CLI 均接入
// ② 浏览器本地 ZIP 导入（零依赖 EOCD/中央目录解析）→ 通用枪包兼容层 → 第三人称挂枪
// ③ 本地构建（--tacz-bundle multi4：m4a1/ak47/glock_17/ai_awp）：第一人称高模+骨骼动画/换弹动画/事件音效/原始 OGG 3D/配件附加/切枪/第三人称 LOD/手机端
// ④ 退出战斗释放视模；公开 HTML 无第三方资源泄漏检查
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const LOCAL = process.env.COD_TACZ_TEST_HTML || path.join(ROOT, 'dist-local', 'tacz-acceptance.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0, skip = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const skp = (n, why) => { console.log('  SKIP ' + n + ' :: ' + why); skip++; };
const J = s => JSON.parse(s);

// ---------- 静态源码 / 合规检查 ----------
chk('源码：manifest 已接入 g8_render / g8_tacz_core / g8_tacz（位于 g4_game 前）', (() => { const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/build.manifest.json'), 'utf8')); const names = m.groups.map(g => g.name); return ['g8_render.js', 'g8_tacz_core.js', 'g8_tacz.js'].every(n => names.includes(n)) && names.indexOf('g8_tacz.js') < names.indexOf('g4_game.js'); })());
chk('源码：build.py 支持 --tacz-bundle（本地构建内联，默认不内联第三方资源）', fs.readFileSync(path.join(ROOT, 'src/build.py'), 'utf8').includes("--tacz-bundle") && fs.existsSync(path.join(ROOT, 'tools/tacz/build-bundle.mjs')));
chk('源码：sfx 顶部优先 TaczAudio 原始音效；syncViewmodel 调 TaczRuntime.updateFirstPerson；quitBattle 释放视模', /G\.TaczAudio\.tryPlay/.test(HTML) && /G\.TaczRuntime\.updateFirstPerson/.test(HTML) && /G\.TaczRuntime\.releaseFirstPerson/.test(HTML));
chk('源码：设置面板含本机 TaCZ ZIP 导入入口（taczImport / taczZipInput）与说明', /data-act="taczImport"/.test(HTML) && /id="taczZipInput"/.test(HTML) && /TaCZ 枪械资源/.test(HTML));
chk('合规：公开 使命行动.html 不含任何 TaCZ 资源（无内联 bundle / 无 data:audio 资源）', !/id="tacz-bundle"/.test(HTML) && !HTML.includes('data:audio/ogg;base64,'));
chk('合规：.gitignore 忽略 .tacz-cache/、dist-local/、使命行动.html', ['.tacz-cache/', 'dist-local/', '/使命行动.html'].every(x => fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8').split(/\r?\n/).includes(x)));

// 合成 ZIP（stored 方法）用于本地导入链路测试
function makeZip(files) {
  const locals = [], centrals = []; let off = 0;
  for (const [name, content] of Object.entries(files)) {
    const nb = Buffer.from(name, 'utf8'); const db = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const crc = (() => { let c = 0xffffffff; for (const x of db) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (c ^ 0xffffffff) >>> 0; })();
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0, 6); lh.writeUInt16LE(0, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(db.length, 18); lh.writeUInt32LE(db.length, 22); lh.writeUInt16LE(nb.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, nb, db);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(db.length, 20); ch.writeUInt32LE(db.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42);
    centrals.push(ch, nb);
    off += lh.length + nb.length + db.length;
  }
  const cd = Buffer.concat(centrals); const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(Object.keys(files).length, 8); eocd.writeUInt16LE(Object.keys(files).length, 10); eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, eocd]);
}
const SYNTH = {
  'demo_pack/data/tacz/index/guns/demo_carbine.json': JSON.stringify({ name: 'Demo', display: 'tacz:demo_carbine_display', data: 'tacz:demo_carbine_data', type: 'rifle' }),
  'demo_pack/data/tacz/data/guns/demo_carbine_data.json': JSON.stringify({ rpm: 600, ammo_amount: 30, allow_attachment_types: [] }),
  'demo_pack/assets/tacz/display/guns/demo_carbine_display.json': JSON.stringify({ model: 'tacz:gun/demo_geo', animation: 'tacz:demo', sounds: {} }),
  'demo_pack/assets/tacz/geo_models/gun/demo_geo.json': JSON.stringify({ format_version: '1.12.0', 'minecraft:geometry': [{ description: { texture_width: 32, texture_height: 32 }, bones: [{ name: 'root', pivot: [0, 0, 0] }, { name: 'body', pivot: [0, 8, 0], cubes: [{ origin: [0, 0, 0], size: [2, 3, 12], uv: { north: { uv: [0, 0], uv_size: [2, 3] } } }] }] }] }),
  'demo_pack/assets/tacz/animations/demo.animation.json': JSON.stringify({ format_version: '1.8.0', animations: { static_idle: { loop: true, bones: { root: { rotation: { '0.0': [0, 0, 0] } } } } } })
};
const SYNTH_B64 = makeZip(SYNTH).toString('base64');

// ---------- ① 公开构建（无 bundle）：默认回退 + 本地 ZIP 导入链路 ----------
{
  const b = await launch({ width: 1280, height: 680, mobile: false });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(pathToFileURL(FILE).href);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk('公开构建：启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    const st0 = J(await ev(`JSON.stringify({ rc: !!(G.RenderCore && G.RenderCore.stats), core: G.TaczCore && G.TaczCore.VERSION, rt: !!(G.TaczRuntime && G.TaczAudio), active: G.TaczRuntime.active, guns: Object.keys(G.TaczRuntime.guns).length, backend: G.RenderCore.stats().backend, ctxLostFn: typeof G.RenderCore.attach === 'function', rec: G.RenderCore.recommendQuality() })`));
    chk('RenderCore：WebGL2 后端探测/统计/上下文恢复/画质建议可用', st0.rc && /webgl/i.test(st0.backend || '') && st0.ctxLostFn && typeof st0.rec === 'string' && st0.rec.length > 0, st0);
    chk('TaczRuntime：公开构建 active=false（零第三方资源、零行为改变）', st0.rt && st0.core === '1.0.0' && st0.active === false && st0.guns === 0, st0);
    const fb = J(await ev(`JSON.stringify((()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.weapon='m4a1'; for(const a of g.actors) if(a.isBot) a.alive=false; for(let i=0;i<6;i++) g.syncViewmodel(0.016,false); let actorGun=G.TaczRuntime.buildActorGun('m4a1'); return { taczNull: actorGun===null, viewVisible: g.viewRoot.visible, playerWeapon: p.weapon, viewChildren: g.viewRoot.children.length }; })())`));
    chk('公开构建：无 bundle 时 buildActorGun 返回 null，原程序化第一人称枪模正常显示', fb.taczNull && fb.viewVisible === true && fb.viewChildren > 0, fb);
    // 设置面板按钮存在
    await ev(`(()=>{ G.Game.quitBattle(true); G.UI.openSettings(); })()`); await wait(120);
    chk('设置面板：渲染出 TaCZ 本地导入按钮与状态说明', await ev(`!!document.querySelector('[data-act="taczImport"]') && !!document.getElementById('taczImportStatus') && document.getElementById('taczImportStatus').innerText.includes('未启用')`));
    await ev(`(()=>{ G.UI.closeModal(); })()`);

    // 本地 ZIP 导入（合成枪包）
    const imp = await ev(`(async()=>{ const bin=atob(${JSON.stringify(SYNTH_B64)}); const u8=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i); const f=new File([u8],'demo.zip',{type:'application/zip'}); const r=await G.TaczRuntime.importZip(f,{onlyMapped:false,guns:['demo_carbine']}); const gun=G.TaczRuntime.getGun('demo_carbine'); const ag=G.TaczRuntime.buildActorGun('demo_carbine'); return {r, active:G.TaczRuntime.active, has:!!gun, bones:gun?gun.model.bones.length:0, ag:!!ag, muzzle:!!(ag&&ag.userData.muzzle), err:gun?G.TaczCore.validateGun(gun).errors:['no gun']}; })()`);
    chk('本地 ZIP 导入：解析中央目录(store) → 规范化枪包 → 注册 demo_carbine（2 骨骼），第三人称挂枪+muzzle 可用', imp.r.ok === true && imp.r.guns === 1 && imp.active === true && imp.has && imp.bones === 2 && imp.ag && imp.muzzle && imp.err.length === 0, imp);
    chk('本地 ZIP 导入：导入后入口状态文案更新', await ev(`(async()=>{ G.UI.openSettings(); await new Promise(r=>setTimeout(r,80)); const t=document.getElementById('taczImportStatus').innerText; G.UI.closeModal(); return /已启用 TaCZ 外观/.test(t); })()`));
  } catch (e) { chk('公开构建流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ② 本地 bundle 验收（multi4：m4a1/ak47/glock_17/ai_awp）；CI 无本地缓存时跳过 ----------
if (!fs.existsSync(LOCAL)) {
  skp('本地 bundle 真资源验收（第一/第三人称、动画、音效、配件、手机端）', '未找到 ' + path.relative(ROOT, LOCAL) + '（公开仓库/CI 不携带 TaCZ 资源；用 tools/tacz/build-bundle.mjs 本地生成后复测）');
} else {
  for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
    const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
    const ev = b.ev, wait = b.wait, tag = cfg.tag;
    try {
      await b.nav(pathToFileURL(LOCAL).href + '?b93=' + cfg.tag);
      for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
      chk(tag + ' 本地 bundle 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
      const boot = J(await ev(`JSON.stringify((()=>{ const s=G.TaczRuntime.stats(); return {active:s.active,guns:s.guns,ids:s.ids,mapped:s.mapped.map(x=>x.game+'→'+x.tacz),warn:s.warnings,err:s.errors,len:document.getElementById('tacz-bundle').textContent.length}; })())`));
      chk(tag + ' 内联 bundle 已加载：4 把原始枪（m4a1/ak47/glock_17/ai_awp），精确同族映射不少于 4，0 警告 0 错误', boot.active && boot.guns === 4 && ['m4a1', 'ak47', 'glock_17', 'ai_awp'].every(x => boot.ids.includes(x)) && boot.mapped.length >= 4 && boot.mapped.every(x => boot.ids.includes(x.split('→')[1])) && boot.warn === 0 && boot.err.length === 0, boot);
      const val = J(await ev(`JSON.stringify(Object.values(G.TaczRuntime.guns).map(g=>{const v=G.TaczCore.validateGun(g); return {id:g.id,ok:v.ok,clips:Object.keys(g.anim.clips).length,bones:g.model.bones.length,mesh:g.model.bones.reduce((a,x)=>a+x.cubes.length,0),snd:Object.keys(g.sounds).length,ev:Object.keys(g.events).length,att:Object.values(g.attachments).reduce((a,x)=>a+x.length,0)};}))`));
      chk(tag + ' 4 把枪元数据齐全：模型骨骼/立方体、36± 动画 clips、多音效、动画事件、配件（scope/muzzle/grip/stock/...）', val.every(v => v.ok && v.bones > 40 && v.clips >= 20 && v.snd >= 5 && v.ev >= 20 && v.att >= 6), val);

      // 启动实战 + 音频初始化
      await ev(`(()=>{ audioInit(); const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.weapon='m4a1'; p.alive=true; p.hp=100; p.smart=false; p.autoBattle=false; for(const a of g.actors) if(a.isBot) a.alive=false; })()`);
      for (let i = 0; i < 60; i++) { const a = J(await ev('JSON.stringify(G.TaczAudio.stats())')); if (a.loading === 0 && a.buffers >= 20) break; await wait(150); }
      const a1 = J(await ev('JSON.stringify(G.TaczAudio.stats())'));
      chk(tag + ' 原始 OGG 预解码：≥20 个样本缓冲、0 失败（4 枪的 shoot/shoot_3p/draw/put_away/事件音）', a1.buffers >= 20 && a1.failedCount === 0, a1);
      const fp = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; p.weapon='m4a1'; p.optic='iron'; p.reloading=false; p.lastFireT=-9; for(let i=0;i<40;i++){ g.syncViewmodel(0.05,false); } const r=G.TaczRuntime._vmRec; return {has:!!r, wid:r.lastWid, state:r.state, clip:r.animator.currentName, bones:r.geo.stats.bones, tris:r.geo.stats.triangles, parCam:r.anchor.parent===g.camera, vis:r.anchor.visible, viewRootVis:g.viewRoot.visible, scale:+r.autoScale.toFixed(3), tex:!!(r.geo.texture&&r.geo.texture.image&&r.geo.texture.image.complete&&r.geo.texture.image.width>0)}; })())`));
      chk(tag + ' 第一人称：m4a1 原始高模（81 骨骼 / 9k+ 三角形）挂相机并接管；draw 结束回落 static_idle；原程序化 viewRoot 隐藏', fp.has && fp.wid === 'm4a1' && fp.state === 'idle' && fp.clip === 'static_idle' && fp.bones === 81 && fp.tris > 8000 && fp.parCam && fp.vis && fp.viewRootVis === false && fp.tex, fp);

      // 开火音效（第一 / 第三人称空间）
      const snd = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; const before=G.TaczAudio.played; sfx('gunshot',{wid:'m4a1'}); sfx('gunshot',{wid:'m4a1',spatial:{x:p.pos.x+14,z:p.pos.z+3,maxDist:95}}); sfx('gunshot',{wid:'m4a1',spatial:{x:p.pos.x+150,z:p.pos.z,maxDist:95}}); const mid=G.TaczAudio.played; sfx('gunshot',{wid:'__unmapped__'}); return {before,mid,after:G.TaczAudio.played,voices:G.TaczAudio.voices,dropped:G.TaczAudio.dropped,firstDur:G.TaczRuntime.getGun('m4a1').sounds.shoot.length,thirdDur:G.TaczRuntime.getGun('m4a1').sounds.shoot_3p.length}; })())`));
      chk(tag + ' 原始枪声：第一人称+中距第三人称各播 1 个原始样本（超距被剔除），未映射枪回退合成音不占 TaczAudio', snd.mid - snd.before === 2 && snd.after === snd.mid && snd.firstDur >= 1 && snd.thirdDur >= 1, snd);

      // 换弹骨骼动画 + 事件音效联动
      const rel = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player,r=G.TaczRuntime._vmRec; const before=G.TaczAudio.played; p.reloading=true; p.reloadT=0.6; p.reloadT0=1.5; p.mag=0; for(let i=0;i<50;i++){ g.syncViewmodel(0.05,false); } const a=G.TaczAudio.stats(); const out={state:r.state,clip:r.animator.currentName,time:+r.animator.time.toFixed(2),evDelta:a.played-before}; p.reloading=false; p.reloadT=0; for(let i=0;i<20;i++) g.syncViewmodel(0.05,false); out.stateAfter=r.state; out.clipAfter=r.animator.currentName; return out; })())`));
      chk(tag + ' 换弹：空仓触发 reload_empty 骨骼动画并播放动画事件原始音效；换弹结束后回 static_idle', rel.state === 'reload' && rel.clip === 'reload_empty' && rel.time > 0.5 && rel.evDelta >= 1 && rel.stateAfter === 'idle' && rel.clipAfter === 'static_idle', rel);

      // 武器切换 + 映射 + 配件挂载
      const sw = [];
      for (const wid of ['ak47', 'glock', 'awm', 'm4a1']) {
        const x = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; p.weapon='${wid}'; p.wdef=G.WMAP['${wid}']; p.optic='acog'; for(let i=0;i<4;i++) g.syncViewmodel(0.016,false); const r=G.TaczRuntime._vmRec; return {req:'${wid}',gun:r.lastWid,bones:r.geo.stats.bones,att:r.att.attached.map(a=>a.id)}; })())`));
        sw.push(x);
      }
      chk(tag + ' 切枪映射：ak47→ak47 / glock→glock_17 / awm→ai_awp / m4a1→m4a1，每把模型骨骼数正确且 acog 瞄具附件挂到 scope_pos', sw[0].gun === 'ak47' && sw[0].bones === 94 && sw[1].gun === 'glock_17' && sw[1].bones === 57 && sw[2].gun === 'ai_awp' && sw[2].bones === 77 && sw[3].gun === 'm4a1' && sw[3].att.includes('scope_acog_ta31'), sw);

      // 第三人称 LOD 挂枪（游戏 Actor.setWeapon / buildOperator 路径）
      const tp = J(await ev(`JSON.stringify((()=>{ const g=G.Game; const bot=g.actors.find(a=>a.isBot&&a.mesh) || g.actors.find(a=>a.isBot); if(!bot) return {noBot:true}; bot.alive=true; bot.mesh.visible=true; bot.setWeapon('m4a1'); if(bot.mesh){ bot.mesh.position.copy(g.player.pos); bot.mesh.position.x+=2.5; bot.mesh.position.z-=2; } G.S.settings.thirdPerson=true; for(let i=0;i<4;i++) g.syncViewmodel(0.016,false); const r=G.TaczRuntime._vmRec; return {bot:!!bot, tacz:!!(bot.gun&&bot.gun.userData.tacz), lod:!!(bot.gun&&bot.gun.userData.lod), muzzle:!!(bot.gun&&bot.gun.userData.muzzle), fpAnchorVis:r?r.anchor.visible:null, viewRootVis:g.viewRoot.visible}; })())`));
      chk(tag + ' 第三人称：Actor.setWeapon 使用 TaCZ LOD 挂枪 + muzzle 挂点；第一人称视模隐藏', tp.tacz && tp.lod && tp.muzzle && tp.fpAnchorVis === false && tp.viewRootVis === false, tp);
      await ev(`(()=>{ G.S.settings.thirdPerson=false; G.Game.player.weapon='m4a1'; G.Game.player.wdef=G.WMAP['m4a1']; G.Game.player.optic='iron'; for(let i=0;i<4;i++) G.Game.syncViewmodel(0.016,false); })()`);
      await wait(120);
      await b.shot(DIR + 't144_batch93_' + (cfg.m ? 'mobile' : 'desktop') + '.png');

      // 退出战斗释放第一人称视模；RenderCore 统计仍可用
      const end = J(await ev(`JSON.stringify((()=>{ const g=G.Game; g.quitBattle(true); const camHas=g.camera.children.filter(c=>c.name==='tacz_fp_anchor').length; const st=G.RenderCore.stats(); return {rec:G.TaczRuntime._vmRec===null,camHas,state:g.state,backend:st.backend,frames:st.frames||st.frame||0}; })())`));
      chk(tag + ' 退出战斗：释放第一人称 TACZ 视模挂点（camera 无残留）；RenderCore 统计正常', end.rec && end.camHas === 0 && end.state === 'menu' && /webgl/i.test(end.backend || ''), end);
      chk(tag + ' 完整流程无脚本/运行时错误', b.errors.length === 0 && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0, { errors: b.errors.slice(0, 4), rt: await ev('JSON.stringify(G.TaczRuntime.errors)') });
    } catch (e) { chk(tag + ' 本地 bundle 流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}

console.log(`\n[t144] pass=${pass} fail=${fail} skip=${skip}${fails.length ? ' | fails: ' + fails.join(' / ') : ''}`);
process.exit(fail ? 1 : 0);
