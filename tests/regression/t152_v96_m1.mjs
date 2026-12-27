// v96 M1 验收：四把官方 TaCZ 枪械完整可玩闭环 + 正式路径退出旧程序化枪模
// ① 公开构建（无内联资源）：不泄漏资源、战斗入口拦截弹窗、缺失占位标记、buildPreviewGun/buildActorGun 返回 null、设置状态
// ② 旧存档 v3→v4 迁移：配装/改装/皮肤/通行证枪引用迁移到白名单，stats.weaponKills/history 不改写
// ③ 本地完整构建（v96-m1.bundle：m4a1/hk_mp5a5/ai_awp/glock_17）：
//    桌面+手机双端启动/资源完整性、真实比例 0.32、第一人称四枪 idle/draw/fire 火光/reload_empty/reload_tactical/ADS 保持与回落/H 检视与打断/真实 switchWeapon(put_away→draw) 原始音效
//    第三人称玩家与 Bot 真实 TaCZ 挂枪（无旧程序化枪盒）、Local ZIP 导入 IndexedDB 缓存与清除、对局结算、退出释放、双端无报错
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const LOCAL = process.env.COD_TACZ_TEST_HTML || path.join(ROOT, 'dist-local', 'mission-action-v96-m1.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0, skip = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const skp = (n, why) => { console.log('  SKIP ' + n + ' :: ' + why); skip++; };
const J = s => JSON.parse(s);
const ROSTER = ['m4a1', 'mp5', 'awm', 'glock'];
const TACZ_IDS = ['m4a1', 'hk_mp5a5', 'ai_awp', 'glock_17'];

// 合成最小可导入枪包（同 t144，用于验证 IndexedDB 缓存与清除；不进入公开构建）
function makeZip(files) {
  const locals = [], centrals = []; let off = 0;
  for (const [name, content] of Object.entries(files)) {
    const nb = Buffer.from(name, 'utf8'); const db = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const crc = (() => { let c = 0xffffffff; for (const x of db) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (c ^ 0xffffffff) >>> 0; })();
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0, 6); lh.writeUInt16LE(0, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(db.length, 18); lh.writeUInt32LE(db.length, 22); lh.writeUInt16LE(nb.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, nb, db);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(db.length, 20); ch.writeUInt32LE(db.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42);
    centrals.push(ch, nb); off += lh.length + nb.length + db.length;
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

// ---------- 静态检查 ----------
chk('静态：正式源码存在 TACZ_WEAPON_MAP / ACTIVE_WEAPON_ROSTER / SAVE_VERSION=4', /TACZ_WEAPON_MAP/.test(fs.readFileSync(path.join(ROOT, 'src/g1_data.js'), 'utf8')) && /SAVE_VERSION\s*=\s*4/.test(fs.readFileSync(path.join(ROOT, 'src/g1_data.js'), 'utf8')));
{
  const g2 = fs.readFileSync(path.join(ROOT, 'src/g2_world.js'), 'utf8');
  const g3 = fs.readFileSync(path.join(ROOT, 'src/g3_actors.js'), 'utf8');
  const g4 = fs.readFileSync(path.join(ROOT, 'src/g4_game.js'), 'utf8');
  const g2Op = g2.slice(g2.indexOf('function buildOperator('), g2.indexOf('G.buildOperator = buildOperator'));
  chk('静态：角色建模/换枪/战斗正式路径不再调用 buildGun（仅 TaCZ 或缺失占位；旧 buildViewmodel 属 M2 待删死代码）', !/buildGun\s*\(/.test(g2Op) && !/buildGun\s*\(/.test(g3) && !/buildGun\s*\(/.test(g4) && /buildActorGun/.test(g2Op) && /buildActorGun/.test(g3));
  chk('静态：t152 运行时包含 put_away 切枪收枪与 0.32 真实比例', /requestPutAway/.test(fs.readFileSync(path.join(ROOT, 'src/g8_tacz.js'), 'utf8')) && /opts\.scale != null \? opts\.scale : 0\.32/.test(fs.readFileSync(path.join(ROOT, 'src/g8_tacz.js'), 'utf8')));
}
chk('合规：公开 使命行动.html 不含 TaCZ 内联 bundle / OGG 资源', !/id="tacz-bundle"/.test(HTML) && !HTML.includes('data:audio/ogg;base64,'));

// ---------- ① 公开构建（无资源） ----------
{
  const b = await launch({ width: 1280, height: 680, mobile: false });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(pathToFileURL(FILE).href + '?m1pub=' + Date.now());
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk('公开：启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    const st0 = J(await ev(`JSON.stringify((()=>{ const s=G.TaczRuntime.stats(); return {active:s.active,guns:s.guns,ready:s.readyActive,miss:s.missingActive.map(m=>m.game+'→'+m.tacz),roster:G.ACTIVE_WEAPON_ROSTER,nonMelee:G.WEAPONS.filter(w=>!w.melee).map(w=>w.id),ver:G.SAVE_VERSION,rtNull:G.TaczRuntime.buildActorGun('m4a1')===null,pvNull:G.TaczRuntime.buildPreviewGun('m4a1',{optic:'iron'})===null,hasOgg:document.documentElement.innerHTML.includes('data:audio/ogg;base64,')}; })())`));
    chk('公开：TaczRuntime 未加载资源（4 把全部缺失），buildActorGun/buildPreviewGun 返回 null，不生成旧枪模', st0.active === false && st0.guns === 0 && st0.ready === false && st0.miss.length === 4 && JSON.stringify(st0.roster) === JSON.stringify(ROSTER) && JSON.stringify(st0.nonMelee) === JSON.stringify(ROSTER) && st0.ver === 4 && st0.rtNull && st0.pvNull && !st0.hasOgg, st0);
    const pub = J(await ev(`JSON.stringify((()=>{ const g=G.Game; const r=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); const mb=document.getElementById('modalBody'); const m=G.buildOperator({weapon:'m4a1'}); const pg=m.userData.parts.gun; return {r, state:g.state, sub:g.subState, body:(mb?mb.innerText:'').slice(0,500), modalOpen:!!document.querySelector('.modal.show,.modal.on,#modal.on,#modal.show') || (mb && mb.innerText.includes('缺少 TaCZ')), marker:!!(pg&&pg.userData&&pg.userData.missingTacz), taczFlag:!!(pg&&pg.userData&&pg.userData.tacz), actorGunNull:G.TaczRuntime.buildActorGun('glock')===null}; })())`));
    chk('公开：startBattle 被严格拦截并弹窗列出 4 把缺失枪/导入指引，不进入战斗', pub.r === false && /TaCZ/.test(pub.body) && ROSTER.every(id => pub.body.includes(id)) && TACZ_IDS.every(id => pub.body.includes(id)), pub);
    chk('公开：角色构建使用显式缺失占位标记（missingTacz=true,tacz=false），无崩溃', pub.marker === true && pub.taczFlag === false && pub.actorGunNull === true, pub);
    await b.shot(DIR + 'v96_m1_public_missing.png');
    const ui = J(await ev(`JSON.stringify((()=>{ G.UI.closeModal(); G.UI.openSettings(); const row=document.getElementById('taczResourceRow'); const st=document.getElementById('taczImportStatus'); const hasBtn=!!document.querySelector('[data-act="taczImport"]'); return {row:!!row, hasBtn, text:st?st.innerText:''}; })())`));
    chk('公开：设置面板展示 TaCZ 资源行与导入按钮，状态文案明确当前未加载', ui.row && ui.hasBtn && /未加载 TaCZ 枪械资源/.test(ui.text) && /正式战斗已禁用旧程序化枪模/.test(ui.text), ui);
    const mig = J(await ev(`JSON.stringify((()=>{ const old={v:3, loadout:{primary:'ak47',secondary:'deagle',melee:'knife'}, loadouts:[{primary:'ak47',secondary:'deagle',melee:'knife'},{primary:'mp5',secondary:'glock',melee:'knife'}], gunsmith:{ak47:{optic:'reddot'},mp5:{optic:'acog'},awm:{optic:'sniper'},m4a1:{optic:'holo'}}, skins:{ak47:'x',mp5:'y',awm:'z'}, bpWeapons:{ak47:true}, stats:{weaponKills:{ak47:12,mp5:3,oldgun:7},history:[{weapon:'ak47',kills:5}]}}; const s=G.migrateSave(old); return {ver:s.v, lo:s.loadout, los:s.loadouts.map(l=>({primary:l.primary,secondary:l.secondary,melee:l.melee})), gs:Object.keys(s.gunsmith||{}), gsOptic:s.gunsmith.m4a1&&s.gunsmith.m4a1.optic, skins:Object.keys(s.skins||{}), bp:Object.keys(s.bpWeapons||{}), wk:s.stats.weaponKills, hist:s.stats.history, exp:{ak:G.migrateWeaponId('ak47'),de:G.migrateWeaponId('deagle'),mp5:G.migrateWeaponId('mp5'),awm:G.migrateWeaponId('awm'),glock:G.migrateWeaponId('glock')}}; })())`));
    const allAct = v => ROSTER.includes(v) || v === 'knife';
    chk('迁移：v3 旧配装/改装/皮肤/通行证枪引用 → 白名单四枪+近战；ak47→m4a1、deagle→glock，旧改装键不残留且同名新配置优先', mig.ver === 4 && mig.lo.primary === 'm4a1' && mig.lo.secondary === 'glock' && mig.los.every(l => allAct(l.primary) && allAct(l.secondary) && allAct(l.melee)) && mig.los[1].primary === 'mp5' && mig.los[1].secondary === 'glock' && mig.gs.every(x => ROSTER.includes(x)) && !mig.gs.includes('ak47') && mig.gsOptic === 'holo' && mig.skins.every(x => ROSTER.includes(x)) && mig.bp.length === 1 && mig.bp[0] === 'm4a1' && mig.exp.ak === 'm4a1' && mig.exp.de === 'glock' && mig.exp.mp5 === 'mp5' && mig.exp.awm === 'awm' && mig.exp.glock === 'glock', mig);
    chk('迁移：历史战绩 weaponKills（ak47=12/oldgun=7）与 history 原样保留不改写', mig.wk.ak47 === 12 && mig.wk.oldgun === 7 && mig.wk.mp5 === 3 && mig.hist.length === 1 && mig.hist[0].weapon === 'ak47' && mig.hist[0].kills === 5, mig);
    chk('公开：完整流程无脚本/运行时错误', b.errors.length === 0 && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0, { e: b.errors.slice(0, 3), rt: await ev('JSON.stringify(G.TaczRuntime.errors)') });
  } catch (e) { chk('公开流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ② 本地完整版：桌面 + 手机 ----------
if (!fs.existsSync(LOCAL)) {
  skp('本地四枪完整版验收', '未找到 ' + path.relative(ROOT, LOCAL) + '（公开仓库/CI 不携带受限 TaCZ 资源，用 tools/tacz/build-bundle.mjs 本地生成后复测）');
} else {
  for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
    const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
    const ev = b.ev, wait = b.wait, tag = cfg.tag;
    try {
      await b.nav(pathToFileURL(LOCAL).href + '?m1=' + tag + Date.now());
      for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
      chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
      const boot = J(await ev(`JSON.stringify((()=>{ const s=G.TaczRuntime.stats(); return {active:s.active,guns:s.guns,ids:s.ids,ready:s.readyActive,miss:s.missingActive.length,err:s.errors,warn:s.warnings,roster:G.ACTIVE_WEAPON_ROSTER,map:G.TACZ_WEAPON_MAP,nonMelee:G.WEAPONS.filter(w=>!w.melee).map(w=>w.id),oldInWeapons:G.WEAPONS.some(w=>['ak47','m9','desert_eagle','m249'].includes(w.id))}; })())`));
      chk(tag + ' 内联 v96-m1 bundle：4 把官方枪全部就绪（m4a1/hk_mp5a5/ai_awp/glock_17），0 警告 0 错误', boot.active && boot.guns === 4 && boot.ready === true && boot.miss === 0 && boot.warn === 0 && boot.err.length === 0 && TACZ_IDS.every(x => boot.ids.includes(x)), boot);
      chk(tag + ' 武器白名单收敛为 4 枪 + 近战（无 ak47/m9 等旧枪进入正式列表），映射正确', JSON.stringify(boot.roster) === JSON.stringify(ROSTER) && JSON.stringify(boot.nonMelee) === JSON.stringify(ROSTER) && !boot.oldInWeapons && boot.map.m4a1 === 'm4a1' && boot.map.mp5 === 'hk_mp5a5' && boot.map.awm === 'ai_awp' && boot.map.glock === 'glock_17', boot);

      // 开局（训练 TDM，冻结 AI 便于逐帧验收）+ 等待原始 OGG 解码
      const start = J(await ev(`JSON.stringify((()=>{ audioInit(); G.S.loadouts[0].primary='m4a1'; G.S.loadouts[0].secondary='glock'; G.S.loadouts[0].melee='knife'; G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0]; const g=G.Game; const ok=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; if(p){ p.alive=true; p.hp=100; p.switchT=0; p.pendingSlot=-1; p.slot=0; p.applySlot(0); p.lastFireT=-99; p.adsK=0; } return {ok, state:g.state, hasP:!!p, slots:p?p.slots:null, slotStates:!!(p&&p.slotStates&&p.slotStates[0]), actors:g.actors.length, bots:g.actors.filter(a=>a.isBot).length}; })())`));
      chk(tag + ' 正式战斗入口放行：训练 TDM 开局成功，玩家/人机与三槽位状态初始化', start.ok !== false && start.hasP && Array.isArray(start.slots) && start.slots[0] === 'm4a1' && start.slots[1] === 'glock' && start.slotStates && start.actors >= 6 && start.bots >= 4, start);
      await ev(`(()=>{ G.ACTIVE_WEAPON_ROSTER.forEach(id=>{ const gun=G.TaczRuntime.getGun(id); if (gun) G.TaczAudio.preloadGun(gun); }); })()`);
      const allShootReady = async () => await ev(`(()=>{ const T=G.TaczAudio; return G.ACTIVE_WEAPON_ROSTER.every(id=>{ const gun=G.TaczRuntime.getGun(id); const l=T._list(gun,'shoot'); return l && l.length && l.every(u=>T.buffers.has(u)); }); })()`);
      for (let i = 0; i < 80; i++) { if (await allShootReady()) break; await wait(150); }
      for (let i = 0; i < 80; i++) { const a = J(await ev('JSON.stringify(G.TaczAudio.stats())')); if (a.loading === 0 && a.buffers >= 20) break; await wait(150); }
      const au = J(await ev('JSON.stringify(G.TaczAudio.stats())')); au.allShoot = await allShootReady();
      chk(tag + ' 原始 OGG 预解码完成：四枪 shoot 样本全部就绪、≥20 个缓冲、0 失败', au.allShoot === true && au.loading === 0 && au.buffers >= 20 && au.failedCount === 0, au);

      // 四枪第一人称：外观/比例/idle/draw、开火、换弹、ADS、检视
      const guns = [];
      for (const [wid, tacz, optic] of [['m4a1', 'm4a1', 'reddot'], ['mp5', 'hk_mp5a5', 'reddot'], ['awm', 'ai_awp', 'sniper'], ['glock', 'glock_17', 'iron']]) {
        const r = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; p.weapon='${wid}'; p.wdef=G.WMAP['${wid}']; p.optic='${optic}'; p.atts=[]; p.reloading=false; p.reloadT=0; p.adsK=0; p.adsHeld=false; p.lastFireT=-99; p.switchT=0; p.pendingSlot=-1; p.mag=p.wdef.mag; p.res=p.wdef.res; p.fireCd=0; const out={wid:'${wid}'}; const step=(n,dt)=>{ for(let i=0;i<n;i++){ g.time+=dt; g.syncViewmodel(dt,false); } }; step(45,0.05); let rec=G.TaczRuntime._vmRec; out.id=rec&&rec.lastWid; out.idle=rec&&rec.animator.currentName; out.state0=rec&&rec.state; out.scale=rec&&+rec.autoScale.toFixed(3); out.pistol=rec&&rec.isPistol; out.parCam=rec&&rec.anchor.parent===g.camera; out.viewRootVis=g.viewRoot.visible; out.atts=rec&&rec.att&&rec.att.attached.map(a=>a.id); out.clips=Object.keys(rec.gun.anim.clips).length; try{G.TaczAudio._voiceRegs.forEach(r=>{r.done=true;try{r.src.stop();}catch(e){}}); G.TaczAudio._voiceRegs.clear(); G.TaczAudio.voices=0;}catch(e){} const a0=G.TaczAudio.played; p.fireCd=0; p.semiLatch=false; const fired=p.tryFire(); if(fired) g.playerShoot(); out.fired=fired; step(1,0.02); rec=G.TaczRuntime._vmRec; out.fireState=rec.state; out.fireClip=rec.animator.currentName; out.flash=!!(rec.flash&&rec.flash.visible); out.audioFire=G.TaczAudio.played-a0; step(25,0.05); out.afterFire=rec.state+':'+rec.animator.currentName; out.flashAfter=!!(rec.flash&&rec.flash.visible); p.reloading=false; p.reloadT=0; step(10,0.05);
          // 战术换弹（有弹）
          p.mag=Math.max(1,Math.floor(p.wdef.mag/2)); p.reloading=true; p.reloadT=1.2; p.reloadT0=1.2; step(2,0.03); out.relTac=rec.state+':'+rec.animator.currentName; p.reloading=false; p.reloadT=0; step(20,0.05); out.afterRelTac=rec.animator.currentName;
          // 空仓换弹
          p.mag=0; p.reloading=true; p.reloadT=1.2; p.reloadT0=1.2; step(2,0.03); out.relEmpty=rec.state+':'+rec.animator.currentName; p.reloading=false; p.reloadT=0; step(20,0.05); out.afterRelEmpty=rec.animator.currentName;
          // ADS 保持与回落（有 ADS clip 的枪）；先恢复满弹匣，检视走 inspect 而不是 inspect_empty
          p.mag=p.wdef.mag; p.res=p.wdef.res; p.reloading=false; p.reloadT=0;
          p.adsK=1; p.adsHeld=true; step(16,0.05); out.ads=rec.state+':'+rec.animator.currentName+':'+rec.animator.finished; p.adsK=0; p.adsHeld=false; step(30,0.05); out.unads=rec.state+':'+rec.animator.currentName;
          // H 检视 + 开镜打断
          out.inspectReq=G.TaczRuntime.requestInspect(p.weapon,p.mag); step(3,0.05); out.inspect=rec.state+':'+rec.animator.currentName; p.adsK=1; p.adsHeld=true; step(3,0.05); out.inspectBrk=rec.state+':'+rec.animator.currentName; p.adsK=0; p.adsHeld=false; step(25,0.05);
          return out; })())`));
        guns.push(r);
        const isPistol = wid === 'glock';
        const hasAds = wid !== 'glock';
        const idleName = wid === 'awm' ? 'static_idle' : 'static_idle';
        const okGun = r.id === tacz && r.idle === idleName && r.state0 === 'idle' && r.scale === 0.32 && r.pistol === isPistol && r.parCam === true && r.viewRootVis === false && r.clips >= 20 &&
          r.fireState === 'fire' && r.fireClip === 'shoot' && r.flash === true && r.audioFire >= 1 && r.flashAfter === false &&
          /^reload:reload_tactical/.test(r.relTac) && /static_idle/.test(r.afterRelTac) && /^reload:reload_empty/.test(r.relEmpty) && /static_idle/.test(r.afterRelEmpty) &&
          r.fired === true && r.inspectReq === true && r.inspect === 'inspect:inspect' && !/^inspect:/.test(r.inspectBrk);
        chk(tag + ` 第一人称 ${wid}→${tacz}：真实比例/挂相机/idle/shoot+火光+原始枪声/战术&空仓换弹/H 检视打断`, okGun, r);
        if (hasAds) chk(tag + ` ADS ${wid}：ADS_up 播完保持 ads 态，松镜 ADS_down 播完回落 idle`, r.ads === 'ads:ADS_up:true' && /^idle:static_idle/.test(r.unads), { ads: r.ads, unads: r.unads });
        if (wid === 'mp5') chk(tag + ' 官方配件映射：MP5 + reddot → sight_rmr_dot 挂到真实瞄具骨骼', r.atts.includes('sight_rmr_dot'), r.atts);
        if (wid === 'awm') chk(tag + ' 官方配件映射：AWM + sniper → scope_standard_8x 挂载', r.atts.includes('scope_standard_8x'), r.atts);
      }

      // 真实 switchWeapon 切枪（M4A1 → Glock）：先 put_away 收枪，再 draw 新枪
      const sw = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; p.weapon='m4a1'; p.wdef=G.WMAP.m4a1; p.optic='iron'; p.atts=[]; p.reloading=false; p.adsK=0; p.slot=0; p.pendingSlot=-1; p.switchT=0; p.switchT=0; p.mag=30; p.res=120; if(!p.slotStates||!p.slotStates[1]) return {bad:true, ss:p.slotStates}; p.syncSlot(); for(let i=0;i<30;i++) g.syncViewmodel(0.05,false); const r=G.TaczRuntime._vmRec; const before=G.TaczAudio.played, beforeD=G.TaczAudio.dropped; p.switchWeapon(1,true); g.syncViewmodel(0.02,false); const mid={state:r.state,clip:r.animator.currentName,wid:p.weapon,pending:p.pendingSlot}; p.updateTimers(0.36); g.syncViewmodel(0.02,false); const r2=G.TaczRuntime._vmRec; const afterApply={wid:p.weapon,rec:r2.lastWid,state:r2.state,clip:r2.animator.currentName}; for(let i=0;i<30;i++){ g.time+=0.05; g.syncViewmodel(0.05,false); } const end={rec2:G.TaczRuntime._vmRec.lastWid,state:G.TaczRuntime._vmRec.state,clip:G.TaczRuntime._vmRec.animator.currentName,played:G.TaczAudio.played-before,audioDelta:(G.TaczAudio.played-before)+(G.TaczAudio.dropped-beforeD),putAwaySnd:r.gun.sounds.put_away?r.gun.sounds.put_away.length:0}; return {mid,afterApply,end}; })())`));
      chk(tag + ' 真实切枪：switchWeapon 立即触发 put_away 收枪，0.34s 后 applySlot 切到 glock_17 并 draw→static_idle，原始音效触发', !sw.bad && sw.mid.state === 'put_away' && sw.mid.clip === 'put_away' && sw.mid.wid === 'm4a1' && sw.afterApply.wid === 'glock' && sw.afterApply.rec === 'glock_17' && sw.afterApply.state === 'draw' && sw.afterApply.clip === 'draw' && sw.end.rec2 === 'glock_17' && sw.end.state === 'idle' && (sw.end.played >= 1 || sw.end.audioDelta >= 1) && sw.end.putAwaySnd >= 1, sw);

      // 第三人称：玩家与 Bot 都是真实 TaCZ 枪（旧程序化枪盒不参与正式显示）
      const tp = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; G.S.settings.thirdPerson=true; p.weapon='m4a1'; p.wdef=G.WMAP.m4a1; p.optic='iron'; p.atts=[]; p.yaw=0.55; p.ensureMesh&&p.ensureMesh(); g.syncViewmodel(0.02,false); for(const a of g.actors) if(a.isBot){ a.alive=false; } const bot=g.actors.find(a=>a.isBot); bot.alive=true; bot.hp=100; bot.setWeapon('mp5'); if(bot.mesh){ bot.mesh.visible=true; bot.pos.x=p.pos.x+2.2; bot.pos.z=p.pos.z-2.6; bot.mesh.position.copy(bot.pos); bot.mesh.rotation.set(0,0.9,0); bot.yaw=0.9; } return {pGunTacz:!!(p.gun&&p.gun.userData.tacz),pGunWid:p.gun&&p.gun.userData.wid,pGunPos:p.gun&&p.gun.position.toArray(),pGunLod:!!(p.gun&&p.gun.userData.lod),pGunMuzzle:!!(p.gun&&p.gun.userData.muzzle),pHasRig:!!p._rig,botGunTacz:!!(bot.gun&&bot.gun.userData.tacz),botGunWid:bot.gun&&bot.gun.userData.wid,botGunLod:!!(bot.gun&&bot.gun.userData.lod),botMuzzle:!!(bot.gun&&bot.gun.userData.muzzle),oldBuildGunCalls:G.TaczRuntime.buildActorGun?undefined:null,viewRootVis:g.viewRoot.visible,fpRecVis:G.TaczRuntime._vmRec?G.TaczRuntime._vmRec.anchor.visible:null}; })())`));
      await wait(500);
      const tp2 = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; const bot=g.actors.find(a=>a.isBot&&a.alive); return {pGunPos:p.gun.position.toArray(),pGunTacz:!!p.gun.userData.tacz,botGunPos:bot.gun.position.toArray(),botGunTacz:!!bot.gun.userData.tacz,botGunWid:bot.gun.userData.wid,flashY:bot.flash?bot.flash.parent===bot.gun.userData.muzzle:null}; })())`));
      chk(tag + ' 第三人称玩家：真实 TaCZ M4A1 LOD 挂右肩（X=0.38,Y=1.17,Z=-0.28，动画不重置），muzzle 挂点存在，第一人称视模隐藏', tp.pGunTacz && tp.pGunWid === 'm4a1' && tp.pGunLod && tp.pGunMuzzle && tp.pHasRig && tp.viewRootVis === false && tp.fpRecVis === false && tp2.pGunTacz && Math.abs(tp2.pGunPos[0] - 0.38) < 0.001 && Math.abs(tp2.pGunPos[1] - 1.17) < 0.001, { tp, tp2 });
      chk(tag + ' 第三人称 Bot：setWeapon(mp5) 挂真实 hk_mp5a5 LOD + 独立 muzzle/火光，位置不被旧动画常量覆盖', tp.botGunTacz && tp.botGunWid === 'hk_mp5a5' && tp.botGunLod && tp.botMuzzle && tp2.botGunTacz && tp2.botGunWid === 'hk_mp5a5' && Math.abs(tp2.botGunPos[0] - 0.38) < 0.001 && tp2.flashY === true, { tp, tp2 });
      await wait(250);
      await b.shot(DIR + 'v96_m1_' + (cfg.m ? 'mobile' : 'desktop') + '_tp.png');

      // 回到第一人称截图
      await ev(`(()=>{ const g=G.Game,p=g.player; G.S.settings.thirdPerson=false; p.weapon='m4a1'; p.wdef=G.WMAP.m4a1; p.optic='iron'; p.adsK=0; p.adsHeld=false; p.pendingSlot=-1; p.switchT=0; p.mag=p.wdef.mag; p.res=p.wdef.res; p.lastFireT=-99; p.reloading=false; for(let i=0;i<50;i++){ g.time+=0.05; g.syncViewmodel(0.05,false); } })()`);
      await wait(250);
      await b.shot(DIR + 'v96_m1_' + (cfg.m ? 'mobile' : 'desktop') + '_fp.png');

      // Local ZIP 导入 → IndexedDB 缓存 → 清除缓存
      const imp = await ev(`(async()=>{ const bin=atob(${JSON.stringify(SYNTH_B64)}); const u8=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i); const f=new File([u8],'demo.zip',{type:'application/zip'}); const r=await G.TaczRuntime.importZip(f,{onlyMapped:false,guns:['demo_carbine']}); const st1=G.TaczRuntime.cacheState; const clr=await G.TaczRuntime.clearBundleCache(); return {ok:r.ok,guns:r.guns,cached:r.cached,st1,clr,st2:G.TaczRuntime.cacheState,active:G.TaczRuntime.active,ready:G.TaczRuntime.hasAllActiveResources(),err:G.TaczRuntime.errors.slice(-2)}; })()`);
      chk(tag + ' 本地 ZIP 导入：成功解析 demo_carbine 并写入 IndexedDB 缓存（cached=true），清除缓存后 cacheState=cleared 且四枪仍就绪', imp.ok === true && imp.guns === 1 && imp.cached === true && imp.st1 === 'saved' && imp.clr === true && imp.st2 === 'cleared' && imp.active === true && imp.ready === true && imp.err.length === 0, imp);

      // 对局结算 + 退出释放
      const end = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; G.S.settings.thirdPerson=false; const before=G.S.profile?G.S.profile.matches:null; try{ g.endMatch(true,{reason:'M1 验收结算'}); }catch(e){ return {err:String(e&&e.message||e)}; } return {sub:g.subState, screen:G.UI.screen, matches:before}; })())`));
      await wait(600);
      const end2 = J(await ev(`JSON.stringify((()=>{ const g=G.Game; const scr=G.UI.screen; try{ g.quitBattle(true); }catch(e){ return {err:String(e&&e.message||e),scr}; } const camHas=g.camera.children.filter(c=>c.name==='tacz_fp_anchor').length; return {scr, sub:g.subState, menu:g.state, rec:G.TaczRuntime._vmRec===null, camHas, resultsShown:!!document.getElementById('results')}; })())`));
      chk(tag + ' 训练 TDM 结算入口正常（endMatch 返回无异常并进入结算/菜单）', !end.err && (end.sub === 'ended' || !!end.screen), end);
      chk(tag + ' 退出战斗：释放第一人称 TACZ 视模与相机挂点（无残留）', !end2.err && end2.menu === 'menu' && end2.rec === true && end2.camHas === 0, end2);

      // M1 验收：完成一局真实 Bot PvP（TDM target=2，让 AI 实际对枪到结算）+ 本地存档重载
      if (!cfg.m) {
        const pvpStart = J(await ev(`JSON.stringify((()=>{ const g=G.Game; try{ g.quitBattle(true); const ok=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); if(ok===false) return {ok:false}; }catch(e){ return {err:String(e&&e.message||e)}; } g.frozenAI=false; g.playerLocked=false; g.countdown=0; g.subState='playing'; g.paused=false; if(g.ms){ g.ms.target=2; g.ms.timeLeft=60; } return {ok:true,sub:g.subState,state:g.state,target:g.ms&&g.ms.target,actors:g.actors.length,bots:g.actors.filter(a=>a.isBot).length}; })())`));
        const pvp = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player,ms=g.ms||{}; const wasMuted=G.AUD&&G.AUD.muted; if(G.AUD) G.AUD.muted=true; if(p){ p.hp=Math.max(p.hp||100,5000); } let steps=0; try{ for(let i=0;i<2400 && g.subState!=='ended';i++){ g.updateBattle(0.05); steps++; if(p&&p.hp<500) p.hp=5000; } }catch(e){ if(G.AUD) G.AUD.muted=wasMuted; return {err:String(e&&e.stack||e),steps}; } if(G.AUD) G.AUD.muted=wasMuted; const bots=g.actors.filter(a=>a.isBot); const tacz=bots.filter(a=>a.gun&&a.gun.userData&&a.gun.userData.tacz).length; return {sub:g.subState,state:g.state,ended:g.subState==='ended',a:ms.scoreA||0,b:ms.scoreB||0,target:ms.target,steps,time:+g.time.toFixed(1),bots:bots.length,tacz,detail:bots.map(a=>({w:a.weapon,melee:!!(a.wdef&&a.wdef.melee),gun:!!a.gun,t:!!(a.gun&&a.gun.userData&&a.gun.userData.tacz),mk:!!(a.gun&&a.gun.userData&&a.gun.userData.missingTacz),alive:a.alive!==false}))}; })())`));
        await wait(120);
        chk(tag + ' 完成一局真实 Bot PvP：AI 实际交战达到 TDM 目标分并正常结算，远程 Bot 全部挂真实 TaCZ 枪', pvpStart.ok === true && pvp.ended === true && pvp.target === 2 && (pvp.a + pvp.b) >= 2 && pvp.bots >= 4 && pvp.detail.filter(d=>!d.melee).every(d=>d.t === true) && pvp.detail.every(d=>d.melee || !d.mk), { pvpStart, pvp });
        const sv = J(await ev(`JSON.stringify((()=>{ G.S.loadouts[0].primary='m4a1'; G.S.loadouts[0].secondary='glock'; G.S.loadouts[0].melee='knife'; G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0]; try{ G.save(); }catch(e){ return {err:String(e)}; } let raw=null; try{ raw=JSON.parse(localStorage.getItem('cod_op_save_v1')||'null'); }catch(e){} return {err:null,ver:raw&&raw.v,primary:raw&&raw.loadout&&raw.loadout.primary,secondary:raw&&raw.loadout&&raw.loadout.secondary}; })())`));
        await b.nav(pathToFileURL(LOCAL).href + '?m1reload=' + Date.now());
        for (let i = 0; i < 200; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
        const reloaded = J(await ev(`JSON.stringify((()=>{ const S=G.S; return {ver:S.v,primary:S.loadout&&S.loadout.primary,secondary:S.loadout&&S.loadout.secondary,roster:G.WEAPONS.filter(w=>!w.melee).map(w=>w.id),tacz:G.TaczRuntime.stats().readyActive}; })())`));
        chk(tag + ' 本地存档：对局/配装写入 localStorage，重新加载页面后 v4 配装保留且四枪仍就绪', !sv.err && sv.ver === 4 && sv.primary === 'm4a1' && sv.secondary === 'glock' && reloaded.ver === 4 && reloaded.primary === 'm4a1' && reloaded.secondary === 'glock' && JSON.stringify(reloaded.roster) === JSON.stringify(ROSTER) && reloaded.tacz === true, { sv, reloaded, pvp });
      }
      chk(tag + ' 完整流程无脚本/运行时错误（TaczRuntime.errors=[]）', b.errors.length === 0 && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0, { e: b.errors.slice(0, 4), rt: await ev('JSON.stringify(G.TaczRuntime.errors)') });
    } catch (e) { chk(tag + ' 本地完整版流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}

console.log(`\n[t152] pass=${pass} fail=${fail} skip=${skip}${fails.length ? ' | fails: ' + fails.join(' / ') : ''}`);
process.exit(fail ? 1 : 0);