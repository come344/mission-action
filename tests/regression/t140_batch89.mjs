// 第 89 批验收（工程优化批次）：
// ① 持久化云存档后端 server/cloud-sync.mjs + 客户端优先走持久化 API（跨设备注册/同步/登录恢复，密文存储）
// ② 存档版本迁移框架 v1/v2 → v3 + 旧档 fixtures + mergeSaves 兼容
// ③ 测试随机种子固定（cdp seed）与 smoke 套件；④ AI 交接 preflight；⑤ ESLint/静态检查/模块拆分 + build manifest
// ⑥ 全地图连通性与公平性自动校验（35 图 + 7 张大战场加宽版）；⑦ ?debug=1 Perf 面板与 performance 标记；⑧ 新手指引；⑨ 平衡报告脚本
import { launch } from '../lib/cdp.mjs';
import { startCloudServer } from '../../server/cloud-sync.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

// ---------- 静态源码 / 仓库完整性 ----------
chk('源码：构建清单 build.manifest.json 已接管拼接，超大模块拆分为 g4_setup/g4_game/g4_vehicles/g4_util 与 g5_defs/g5_ui/g5_art/g5_boot', fs.existsSync(path.join(ROOT, 'src/build.manifest.json')) && ['g4_setup.js', 'g4_vehicles.js', 'g4_util.js', 'g5_defs.js', 'g5_art.js', 'g5_boot.js'].every(f => fs.existsSync(path.join(ROOT, 'src', f))) && /build\.manifest\.json/.test(fs.readFileSync(path.join(ROOT, 'src/build.py'), 'utf8')));
chk('源码：持久化云后端 / ESLint / preflight / smoke / balance 工具已就位', ['server/cloud-sync.mjs', 'server/cloud-sync.test.mjs', 'eslint.config.mjs', 'scripts/preflight.sh', 'scripts/balance_report.mjs', 'scripts/test_smoke.sh'].every(f => fs.existsSync(path.join(ROOT, f))) && /cod-cloud-api/.test(HTML));
chk('源码：存档迁移框架（SAVE_VERSION=3 / migrateSave / SAVE_MIGRATIONS）与新手指引按钮已进入产物', /G\.SAVE_VERSION = 3/.test(HTML) && /function migrateSave/.test(HTML) && /id="btnGuide"/.test(HTML) && /openGuide\(/.test(HTML) && /G\.Perf = \{/.test(HTML));
chk('源码：修复 no-undef 抓到的真实问题（cryoAt owner）且无常量条件残留', /a === owner \|\| !this\.isEnemy\(owner, a\)/.test(HTML) && !/x\.ally && !G\.S && false/.test(HTML));

// ---------- 平衡报告脚本（独立无头运行一次 --no-match） ----------
try {
  const balOut = path.join(os.tmpdir(), 'cod_balance_t140.json');
  execFileSync(process.execPath, [path.join(ROOT, 'scripts/balance_report.mjs'), '--no-match', '--out=' + balOut], { cwd: ROOT, timeout: 300000, stdio: 'pipe' });   // 第 106 批：本机无头软件 WebGL 构建 53 图约 125–130s，放宽至 300s 避免环境性假失败
  const bal = JSON.parse(fs.readFileSync(balOut, 'utf8'));
  chk('平衡报告脚本：328 武器分系统计 / 16 模式 rollRoster / 62 地图连通性全通过且 issues=0', bal.issues.length === 0 && bal.weapons.total === 328 && bal.modes && Object.keys(bal.modes).length === 16 && bal.maps.ok === bal.maps.totalChecked && bal.maps.bad === 0 && bal.weapons['突击步枪'].n >= 30, { issues: bal.issues, maps: bal.maps });
  try { fs.unlinkSync(balOut); } catch (e) { }
} catch (e) { chk('平衡报告脚本：运行成功且 issues=0', false, String(e.message || e)); }

// ---------- 启动本地持久化云后端 ----------
const cloudDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cod-cloud-t140-'));
const srvInfo = await startCloudServer({ port: 0, host: '127.0.0.1', dataDir: cloudDir, rateMax: 1000 });
const cloudPort = srvInfo.port, cloudBase = 'http://127.0.0.1:' + cloudPort;

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m, seed: 0x89C0FFEE });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误（固定随机种子）', b.errors.length === 0, b.errors.slice(0, 3));

    // -------- 新手指引（首次自动 / 可随时重看） --------
    const guide = J(await ev(`JSON.stringify((()=>{
      const seen0 = localStorage.getItem('cod_op_guide_seen_v1');
      const autoSkipped = G.UI.maybeShowGuide(); // webdriver 下自动调用应跳过，不打断回归
      const btn = document.getElementById('btnGuide'); const vis = !!(btn && btn.offsetParent !== null);
      G.UI.openGuide(true); const title = (document.getElementById('modalTitle') || {}).textContent || ''; const body = (document.getElementById('modalBody') || {}).innerText || '';
      const opened = !!(document.getElementById('modal') && document.getElementById('modal').offsetParent !== null);
      const steps = ['选模式开打','配好装备','做任务拿奖励'].filter(t => body.includes(t)).length;
      const seen1 = localStorage.getItem('cod_op_guide_seen_v1');
      G.UI.closeModal();
      return { seen0, autoSkipped, btnVis: vis, opened, title, steps, seen1, manual: G.UI.maybeShowGuide(true), bodyNoBot: !body.includes('人机') };
    })())`));
    chk(tag + ' 新手指引：侧栏入口可见、3 步内容完整、首次标记持久化、自动化环境不自动弹窗', guide.btnVis && guide.opened && guide.title.includes('新手指引') && guide.steps === 3 && guide.seen0 === null && guide.seen1 === '1' && guide.autoSkipped === false && guide.bodyNoBot !== false, guide);
    await ev(`(()=>{ G.UI.closeModal(); return 1; })()`);
    if (!cfg.m) await b.shot(DIR + 't140_guide_pc.png'); else await b.shot(DIR + 't140_guide_mb.png');

    // -------- 存档迁移框架 --------
    const mig = J(await ev(`JSON.stringify((()=>{
      const v1 = { v:1, settings:{ smart:true, smartADS:true, autoBattle:true, autoPath:true, smartFire:true, autoLoot:true, quality:'high' }, loadout:{ primary:'m4a1' } };
      const m1 = G.migrateSave(v1); const idem = G.migrateSave(JSON.parse(JSON.stringify(m1)));
      const v2raw = { v:2, hiddenFound:-9, hiddenLog:[{at:1,text:'a',name:'a'},{at:2,text:'b',name:'b'},null,5] };
      for (let i=0;i<20;i++) v2raw.hiddenLog.push({ at:10+i, text:'x'+i, name:'x', hidden:false });
      const m2 = G.migrateSave(v2raw);
      const d = G.defaultSave();
      const merged = G.Acc.mergeSaves({ v:1, cp:500, settings:{ smart:true, autoPath:true, autoBattle:true }, hiddenFound:1, hiddenLog:[{at:1,text:'a',name:'a'}] }, { v:3, cp:900, hiddenFound:3, hiddenLog:[{at:2,text:'b',name:'b'}] });
      return { sv:G.SAVE_VERSION, defV:d.v, m1v:m1.v, assistsOff:m1.settings.smart===false&&m1.settings.autoPath===false&&m1.settings.autoBattle===false&&m1.settings.smartFire===false&&m1.settings.autoLoot===false&&m1.settings.smartADS===false,
        idem:v1.hiddenFound===undefined&&!('hiddenLog' in v1)&&idem.v===3&&idem.hiddenFound===undefined, m2v:m2.v, m2Has:{ hf:'hiddenFound' in m2, hl:'hiddenLog' in m2 },
        mergedV:merged.v, mergedHas:{ hf:'hiddenFound' in merged, hl:'hiddenLog' in merged }, mergedCp:merged.cp, mergedAssist:merged.settings&&merged.settings.smart===false };
    })())`));
    chk(tag + ' 存档迁移框架：v1→v3 关闭旧辅助、v2→v3 清理旧隐藏奖励遗留字段（hiddenFound/hiddenLog 删除）、默认 v3、幂等且 mergeSaves 清理旧字段并迁移', mig.sv === 3 && mig.defV === 3 && mig.m1v === 3 && mig.assistsOff && mig.idem && mig.m2v === 3 && !mig.m2Has.hf && !mig.m2Has.hl && mig.mergedV === 3 && !mig.mergedHas.hf && !mig.mergedHas.hl && mig.mergedCp === 900 && mig.mergedAssist, mig);

    // -------- 持久化云存档（本机后端，AES-GCM 密文） --------
    const cu = 't' + (cfg.m ? 'mb' : 'pc') + '_u';
    const cloud = J(await ev(`(async()=>{ const out={};
      window.COD_CLOUD_API = ${JSON.stringify(cloudBase)};
      out.mode = G.Acc.cloudMode();
      G.S.cp = 4321; G.persist();
      try { const r = await G.Acc.register(${JSON.stringify(cu)}, 'pass1234', false); out.reg = { ok:r.ok, cloudOk:r.cloudOk, cloudError:r.cloudError, u:r.u, recCode:r.recCode }; } catch(e) { out.reg = { error:String(e.message||e) }; }
      try { const s = await G.Acc.syncNow('manual'); out.sync = { ok:s.ok, err:s.error, bytes:s.bytes }; } catch(e) { out.sync = { error:String(e.message||e) }; }
      out.status = G.Acc.status();
      return JSON.stringify(out); })()`));
    const files = fs.readdirSync(cloudDir);
    chk(tag + ' 持久化云存档：客户端识别 persistent 后端、注册+上传成功且无旧中转错误', cloud.mode && cloud.mode.mode === 'persistent' && cloud.reg && cloud.reg.ok === true && cloud.reg.cloudOk === true && cloud.sync && cloud.sync.ok === true && cloud.status && cloud.status.u === cu, { mode: cloud.mode, reg: cloud.reg, sync: cloud.sync, status: cloud.status && { u: cloud.status.u, err: cloud.status.lastError } });
    let rec = null; try { for (const f of files) { if (!f.endsWith('.json')) continue; const r = JSON.parse(fs.readFileSync(path.join(cloudDir, f), 'utf8')); if (r && r.u === cu) rec = r; } } catch (e) { }
    // 只检查密文字段：整条记录 JSON 含毫秒时间戳，曾出现在 epoch 17984321xx（含子串 4321）时误报；data 仅允许 iv/ct，即证明无明文存档
    const dataKeys = rec && rec.data ? Object.keys(rec.data).sort().join(',') : '';
    chk(tag + ' 服务端持久化：落盘 JSON 记录为加密存档（有 ct/iv，明文不含 CP 4321）', files.length >= (cfg.m ? 2 : 1) && rec && rec.u === cu && rec.data && typeof rec.data.ct === 'string' && typeof rec.data.iv === 'string' && dataKeys === 'ct,iv', { n: files.length, hasCt: !!(rec && rec.data && rec.data.ct), hasIv: !!(rec && rec.data && rec.data.iv), dataKeys });

    // -------- Perf 可观测性 --------
    const perf = J(await ev(`JSON.stringify((()=>{
      const s0 = G.Perf.snapshot();
      const hasLobby = s0.marks.some(m => m.name === 'lobbyReady');
      const map = G.buildMap('campus');
      const hasMapBuild = G.Perf.marks.some(m => m.name === 'mapBuild:campus' && typeof m.extra === 'number' && m.extra >= 0);
      const g = G.Game; g.startBattle({ mode:'tdm', mapId:'desert', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false;
      const hasBattle = G.Perf.marks.some(m => m.name === 'battleStart:tdm');
      for (let i=0;i<5;i++) g.updateBattle(0.03);
      window.COD_DEBUG = true; G.Perf.initOverlay(); const ov = document.getElementById('perfOverlayDebug'); const ovTxt = ov ? ov.textContent : ''; const ovVis = !!(ov && ov.offsetParent !== null || (ov && ov.style.position === 'fixed'));
      if (ov) ov.remove(); window.COD_DEBUG = false; G.Perf._overlay = null;
      const s1 = G.Perf.snapshot();
      g.quitBattle(true);
      return { hasLobby, hasMapBuild, hasBattle, ov:!!ov, ovTxt, ovVis, snap:s1, perf:!!G.Perf };
    })())`));
    chk(tag + ' Perf：lobbyReady / mapBuild / battleStart 标记齐全，snapshot 输出 FPS/帧耗时/Draw/Tri/Heap，?debug 面板正常创建', perf.perf && perf.hasLobby && perf.hasMapBuild && perf.hasBattle && perf.ov && /FPS/.test(perf.ovTxt) && /Draw/.test(perf.ovTxt) && typeof perf.snap.drawCalls === 'number' && typeof perf.snap.frameP95Ms === 'number', { lobby: perf.hasLobby, mb: perf.hasMapBuild, bs: perf.hasBattle, ov: perf.ov, txt: perf.ovTxt.slice(0, 80), snap: perf.snap && { fps: perf.snap.fps, dc: perf.snap.drawCalls, p95: perf.snap.frameP95Ms } });

    // -------- 全地图连通性 / 公平性（仅桌面执行一次，避免重复耗时） --------
    if (!cfg.m) {
      const conn = J(await ev(`JSON.stringify((()=>{
        const rows=[]; let bad=0;
        const run=(id,big)=>{ try { const m=G.buildMap(id,big); const v=G.validateMapConnectivity(m); rows.push({ id:id+(big?'#war':''), ok:v.ok, rr:v.reachRatio, fair:v.fairness, issues:v.issues }); if(!v.ok) bad++; } catch(e) { rows.push({id:id+(big?'#war':''),ok:false,issues:[String(e.message||e)]}); bad++; } };
        for(const m of G.MAPS) run(m.id,false);
        for(const id of G.WAR_MAPS) run(id,true);
        const worstRR=Math.min(...rows.filter(r=>r.rr!=null).map(r=>r.rr)); const maxFair=Math.max(...rows.filter(r=>r.fair!=null).map(r=>r.fair));
        return { total:rows.length, bad, worstRR, maxFair, badRows:rows.filter(r=>!r.ok).slice(0,5) }; })())`));
      chk('地图质量门禁：51 张地图 + 11 张大战场加宽版全部连通（出生/据点/炸弹点/热点可达、基地到目标点有路、公平度 ≤2.6）', conn.total === 62 && conn.bad === 0 && conn.worstRR >= 0.90 && conn.maxFair <= 2.6, conn);

      // -------- 跨设备云端恢复（第二个全新浏览器上下文） --------
      const b2 = await launch({ width: 960, height: 540, mobile: false, seed: 0x2222 });
      try {
        await b2.nav(url);
        for (let i = 0; i < 200; i++) { if (await b2.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b2.wait(100); }
        const login = J(await b2.ev(`(async()=>{ window.COD_CLOUD_API=${JSON.stringify(cloudBase)}; const B=G.Game; B.model=null; try{ const r=await G.Acc.login('tpc_u','pass1234',false); return JSON.stringify({ ok:r.ok, cloud:r.cloud, applied:r.applied, cloudErr:r.cloudErr, cp:G.S.cp, mode:G.Acc.cloudMode() }); }catch(e){ return JSON.stringify({err:String(e.message||e)}); } })()`));
        chk('持久化云端跨设备恢复：全新会话登录后从服务器拉取并解密恢复存档（CP 4321 还原）', login.ok === true && login.cloud === true && login.applied === 'cloud' && login.cp === 4321 && login.mode && login.mode.mode === 'persistent', login);
      } finally { await b2.close(); }
    }

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  }
  await b.close();
}
try { await new Promise(r => srvInfo.server.close(r)); } catch (e) { }
try { fs.rmSync(cloudDir, { recursive: true, force: true }); } catch (e) { }
console.log(`\n== 第 89 批工程优化专项：${pass} 通过 / ${fail} 失败 ==`);
if (fail) { console.log('FAILS:', fails); process.exitCode = 1; }
