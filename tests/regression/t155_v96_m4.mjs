// v96 M4 验收：本地档案优先 + 可选云备份 + 离线备份码 + 旧云档只读恢复
// ① 静态：本地备份 API、g6 无 ntfy 上传/自动同步、仅只读旧云端恢复、账号初始化延后、本地档案设置 UI
// ② 公开构建（桌面+手机，离线网络仿真）：设置「本地档案与可选云备份」UI、本地备份码导出/覆盖导入/撤销/重载保留、无账号无网络正常
// ③ 账号备份/恢复（离线）：本地注册账号（无云服务）+ 账号加密备份码导出 → 新设备导入并登录恢复；旧版纯云端账号通过只读 ntfy 恢复（mock 响应，无 POST 上传）
// ④ 本地 32 枪完整版（离线，账号初始化延迟 60 秒模拟）：大厅/开局/结算/保存完全不等待 G.Acc.init；重载后本地存档仍在、本地档案面板可用
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const PUB = path.join(ROOT, '使命行动.html');
const LOCAL = process.env.COD_TACZ_TEST_HTML || path.join(ROOT, 'dist-local', 'mission-action-v96-m6.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const HTML = fs.readFileSync(PUB, 'utf8');
let pass = 0, fail = 0, skip = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const skp = (n, why) => { console.log('  SKIP ' + n + ' :: ' + why); skip++; };
const J = s => (typeof s === 'string' ? JSON.parse(s) : s);
const NET_PATCH = `window.__net={fetch:0,xhr:0,ws:0,es:0};try{const _f=window.fetch;if(_f)window.fetch=function(){window.__net.fetch++;return _f.apply(this,arguments)};const X=window.XMLHttpRequest;if(X){const _o=X.prototype.open;X.prototype.open=function(){window.__net.xhr++;return _o.apply(this,arguments)};}const W=window.WebSocket;if(W){const NW=function(){window.__net.ws++;return new W(...arguments)};NW.prototype=W.prototype;window.WebSocket=NW;}const E=window.EventSource;if(E){const NE=function(){window.__net.es++;return new E(...arguments)};NE.prototype=E.prototype;window.EventSource=NE;}}catch(e){}`;
const goOffline = async (b) => {
  await b.send('Network.enable');
  await b.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  try { await b.send('Network.overrideNetworkState', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); } catch (e) { }
};
const waitMenu = async (b, local) => { const cond = local ? `!!(window.G&&G.UI&&G.TaczRuntime&&G.TaczRuntime.ready&&G.TaczRuntime.active&&document.getElementById('menu')&&document.getElementById('menu').classList.contains('on'))` : `!!(window.G&&G.UI&&G.Acc&&G.Acc._inited&&document.getElementById('menu')&&document.getElementById('menu').classList.contains('on'))`; for (let i = 0; i < 300; i++) { if (await b.ev(cond)) return true; await b.wait(100); } return false; };

// ---------- ① 静态 ----------
{
  const g1 = fs.readFileSync(path.join(ROOT, 'src/g1_data.js'), 'utf8');
  const g6 = fs.readFileSync(path.join(ROOT, 'src/g6_account.js'), 'utf8');
  const g5 = fs.readFileSync(path.join(ROOT, 'src/g5_ui.js'), 'utf8');
  chk('静态：g1 新增离线本地备份 API（exportLocalBackup/importLocalBackup/localSaveInfo/restorePreImportBackup）且 persist 记录最近保存时间', /G\.exportLocalBackup\s*=/.test(g1) && /G\.importLocalBackup\s*=/.test(g1) && /G\.localSaveInfo\s*=/.test(g1) && /G\.restorePreImportBackup\s*=/.test(g1) && /CODLOCAL1:/.test(g1) && /G\._lastLocalSaveAt\s*=\s*Date\.now\(\)/.test(g1));
  const putStart = g6.indexOf('async function putCloudRecord');
  const putEnd = g6.indexOf('/* ---------------- 内部：写入本机账号 / 会话', putStart);
  const putBody = g6.slice(putStart, putEnd);
  chk('静态：g6 旧 ntfy 不再上传/自动同步（putCloudRecord 无 CLOUDS/POST 分支；旧同步仅 fetchLegacyCloudRecord 只读恢复）', !/CLOUDS/.test(putBody) && !/X-Message-Expire/.test(g6) && !/method:\s*'POST'/.test(g6) && /async function fetchLegacyCloudRecord/.test(g6) && /只读恢复/.test(g6) && /mode:\s*api \? 'persistent' : 'unconfigured'/.test(g6) && /if \(!cloudApiBase\(\)\) return \{ ok: false, disabled: true/.test(g6) && /fetchCloudQuick/.test(g6));
  chk('静态：g6 显式账号恢复（findAccount/login/forgotReset）使用带超时只读云查询 + 本地回退，未配置云服务不会无限等待', (g6.match(/fetchCloudQuick\(u, true, 2600\)/g) || []).length >= 3 && /if \(!allowLegacy\) throw new Error\('未配置可选云备份服务/.test(g6));
  chk('静态：g5 账号初始化延后非阻塞（setTimeout 80ms 内调用，不 await）；设置第二栏改「本地档案与可选云备份」并含本地备份 UI', /setTimeout\(\(\) => \{ if \(G\.Acc && G\.Acc\.init\) G\.Acc\.init\(\)/.test(g5) && !/await G\.Acc\.init/.test(g5) && /本地档案与可选云备份/.test(g5) && /localArchiveHtml\(\)/.test(g5) && /导出本地备份码/.test(g5) && /从备份码导入/.test(g5) && /可选云备份（旧账号云档恢复/.test(g5) && /accLocalExport/.test(g5) && /accLocalImport/.test(g5) && /accLocalRestore/.test(g5) && /accLocalDownload/.test(g5));
  chk('合规：公开 使命行动.html 不含 TaCZ 内联 bundle / OGG 资源', !/id="tacz-bundle"/.test(HTML) && !HTML.includes('data:audio/ogg;base64,'));
}

let acctBackupText = '', acctSavedName = '';
// ---------- ② 公开构建：离线启动 + 本地档案/备份码（桌面 + 手机） ----------
for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: NET_PATCH });
    await goOffline(b);
    await b.nav(pathToFileURL(PUB).href + '?m4=' + tag + Date.now());
    chk(tag + ' 公开版离线启动成功', await waitMenu(b) && b.errors.length === 0, b.errors.slice(0, 3));
    await wait(220);
    const boot = J(await ev('JSON.stringify({inited:!!(G.Acc&&G.Acc._inited),net:window.__net,cloud:G.Acc.cloudMode(),status:G.Acc.status()})'));
    chk(tag + ' 离线启动阶段 0 网络请求；账号初始化异步完成且不要求登录；云备份为「未配置」可选状态', boot.net.fetch === 0 && boot.net.xhr === 0 && boot.net.ws === 0 && boot.net.es === 0 && boot.inited === true && boot.status.logged === false && boot.cloud.mode === 'unconfigured' && boot.cloud.label.includes('未配置'), boot);
    // 打开设置 → 本地档案与可选云备份
    await ev(`G.UI.openSettings(); G.UI.settingsTab=1; G.UI.openSettings();`); await wait(220);
    const ui = J(await ev(`JSON.stringify((()=>{ const txt=document.getElementById('modalBody').innerText; const tab=[...document.querySelectorAll('.setTab')].map(x=>x.textContent); return {tab,txt,hasLocal:/本地档案（默认/.test(txt),hasOptional:/可选云备份（旧账号云档恢复/.test(txt),hasUnconf:/未配置可选云备份服务/.test(txt),btns:[...document.querySelectorAll('#modalBody [data-act]')].map(x=>x.dataset.act),box:!!document.getElementById('accLocalBox')}; })())`));
    chk(tag + ' 设置页清晰区分「本地档案」与「可选云备份」：本地默认/断网可玩 + 可选云未配置提示 + 本地备份码导出/导入/复制/下载按钮', ui.tab.some(x => x.includes('本地档案与可选云备份')) && ui.hasLocal && ui.hasOptional && ui.hasUnconf && ui.box && ['accLocalExport', 'accLocalImport', 'accLocalCopy', 'accLocalDownload'].every(x => ui.btns.includes(x)), { tab: ui.tab, btns: ui.btns, hasLocal: ui.hasLocal, hasOptional: ui.hasOptional, hasUnconf: ui.hasUnconf });
    if (!cfg.m) {
      // 本地备份码导出 → 覆盖导入 → 恢复导入前档案
      const rt = J(await ev(`(async()=>{ const S=G.S; S.name='备份测试员'; S.matches=9; S.kills=77; S.cp=1234; G.persist(); G.UI.openSettings(); G.UI.settingsTab=1; G.UI.openSettings(); await new Promise(r=>setTimeout(r,60)); document.querySelector('#modalBody [data-act="accLocalExport"]').click(); await new Promise(r=>setTimeout(r,120)); const box=document.getElementById('accLocalBox'); const code=box?box.value:''; S.name='临时被覆盖'; S.matches=1; S.kills=5; G.persist(); const box2=document.getElementById('accLocalBox'); box2.value=code; box2.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#modalBody [data-act="accLocalImport"]').click(); await new Promise(r=>setTimeout(r,220)); const afterImport={name:G.S.name,matches:G.S.matches,kills:G.S.kills,cp:G.S.cp,pre:G.hasPreImportSave(),rawName:JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}').name,toast:(document.getElementById('toast')||{}).innerText||'',restoreBtn:!!document.querySelector('#modalBody [data-act="accLocalRestore"]')}; document.querySelector('#modalBody [data-act="accLocalRestore"]').click(); await new Promise(r=>setTimeout(r,200)); const afterRestore={name:G.S.name,matches:G.S.matches,kills:G.S.kills,pre:G.hasPreImportSave(),rawName:JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}').name}; return {codeLen:code.length,prefix:code.slice(0,10),afterImport,afterRestore}; })()`));
      chk('桌面 本地备份码：导出为 CODLOCAL1 文本；离线导入恢复本地档案（名称/场次/击杀/CP 全部还原）并写回 localStorage；自动保留导入前存档', rt.prefix === 'CODLOCAL1:' && rt.codeLen > 200 && rt.afterImport.name === '备份测试员' && rt.afterImport.matches === 9 && rt.afterImport.kills === 77 && rt.afterImport.cp === 1234 && rt.afterImport.rawName === '备份测试员' && rt.afterImport.pre === true && rt.afterImport.restoreBtn === true && rt.afterImport.toast.includes('已导入本地档案'), rt);
      chk('桌面 「恢复导入前档案」：一键撤销导入，恢复为导入前临时档案并持久化', rt.afterRestore.name === '临时被覆盖' && rt.afterRestore.matches === 1 && rt.afterRestore.kills === 5 && rt.afterRestore.rawName === '临时被覆盖' && rt.afterRestore.pre === false, rt.afterRestore);
      // 非法备份码不破坏存档
      const bad = J(await ev(`(()=>{ const r=G.importLocalBackup('CODLOCAL1:not-a-valid-code'); return {ok:r.ok,error:r.error,name:G.S.name}; })()`));
      chk('桌面 非法本地备份码被拒绝且不破坏当前存档', bad.ok === false && /格式不正确|无效/.test(bad.error || '') && bad.name === '临时被覆盖', bad);
      await ev(`(()=>{ G.S.name='重载保留'; G.S.matches=12; G.S.kills=88; G.persist(); })()`);
      await b.shot(DIR + 'v96_m4_settings_desktop.png');
      // 离线重载后存档仍在
      await b.nav(pathToFileURL(PUB).href + '?m4reload=' + Date.now());
      await waitMenu(b); await wait(180);
      const rel = J(await ev(`JSON.stringify((()=>{ G.UI.openSettings(); G.UI.settingsTab=1; G.UI.openSettings(); const txt=document.getElementById('modalBody').innerText; return {name:G.S.name,matches:G.S.matches,kills:G.S.kills,shown:/重载保留/.test(txt) && /本地档案（默认/.test(txt),net:window.__net}; })())`));
      chk('桌面 离线刷新后本地档案仍在（名称/场次/击杀保留），设置本地档案面板实时显示当前档案；刷新全程 0 网络请求', rel.name === '重载保留' && rel.matches === 12 && rel.kills === 88 && rel.shown && rel.net.fetch === 0 && rel.net.xhr === 0, rel);
      // 账号可选：离线本地注册（不依赖云）→ 导出账号加密备份码 → 退出
      const accReg = J(await ev(`(async()=>{ G.S.name='账号旧档名'; G.S.matches=33; G.S.kills=456; G.persist(); const res=await G.Acc.register('m4user','pass1234',true); const bak=await G.Acc.exportBackup(); const sync=await G.Acc.syncNow('manual'); const st=G.Acc.status(); await G.Acc.logout(); return {ok:res.ok,cloudOk:res.cloudOk,cloudErr:res.cloudError||'',recCode:res.recCode||'',bakOk:bak.ok,bak:bak.text||'',syncOk:sync.ok,disabled:!!sync.disabled,loggedAfterLogout:G.Acc.status().logged,auto:st.autoSync,cloud:st.cloudMode}; })()`));
      chk('桌面 离线本地注册账号（不登录也能玩；云未配置时注册仍成功并提示本地保存）+ 导出账号加密备份码 + syncNow 立即返回 disabled 不重试', accReg.ok && accReg.cloudOk === false && accReg.recCode.length >= 8 && accReg.bakOk && accReg.bak.startsWith('CODBAK1:') && accReg.syncOk === false && accReg.disabled === true && !accReg.loggedAfterLogout, { ok: accReg.ok, cloudOk: accReg.cloudOk, cloudErr: accReg.cloudErr, recCode: accReg.recCode, bakOk: accReg.bakOk, syncOk: accReg.syncOk, disabled: accReg.disabled });
      acctBackupText = accReg.bak; acctSavedName = '账号旧档名';
    } else {
      await b.shot(DIR + 'v96_m4_settings_mobile.png');
    }
    chk(tag + ' 公开流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk(tag + ' 流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ③A 旧账号加密备份码：离线导入新设备并登录恢复 ----------
{
  const b = await launch({ width: 1280, height: 680, mobile: false });
  const ev = b.ev, wait = b.wait;
  try {
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: NET_PATCH });
    await goOffline(b);
    await b.nav(pathToFileURL(PUB).href + '?m4acct=' + Date.now());
    await waitMenu(b); await wait(180);
    const r = J(await ev(`(async()=>{ G.S.name='新设备默认'; G.S.matches=2; G.S.kills=3; G.persist(); const imp=G.Acc.importBackup(${JSON.stringify(acctBackupText)}); const res=await G.Acc.login('m4user','pass1234',true); return {impOk:imp.ok,impU:imp.u,ok:res.ok,applied:res.applied,cloud:res.cloud,err:res.error||'',name:G.S.name,matches:G.S.matches,kills:G.S.kills,logged:G.Acc.status().logged}; })()`));
    chk('旧账号备份恢复（离线）：新设备导入账号加密备份码并用原密码登录，成功把旧账号存档恢复到本地（名称/场次/击杀一致），无需云端', r.impOk && r.impU === 'm4user' && r.ok && r.applied && r.cloud === false && r.name === acctSavedName && r.matches === 33 && r.kills === 456 && r.logged, r);
    chk('账号恢复流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk('账号恢复流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ③B 旧版纯云端账号：只读 ntfy 恢复（mock 响应；无任何 POST 上传） ----------
{
  const b = await launch({ width: 1280, height: 680, mobile: false });
  const ev = b.ev, wait = b.wait;
  try {
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: NET_PATCH });
    await goOffline(b);
    await b.nav(pathToFileURL(PUB).href + '?m4legacy=' + Date.now());
    await waitMenu(b); await wait(180);
    const recJson = Buffer.from(acctBackupText.replace(/^CODBAK1:/, ''), 'base64').toString('utf8');
    const r = J(await ev(`(async()=>{ G.S.name='旧云档初始'; G.S.matches=0; G.S.kills=0; G.persist(); const rec=${JSON.stringify(recJson)}; window.__posts=0; window.__gets=0; window.fetch=async function(url,opt){ if(opt&&opt.method==='POST'){window.__posts++;return new Response('forbidden',{status:405});} window.__gets++; const line=JSON.stringify({time:Date.now(),message:'CODSYNC2|sidlegacy|0|1|'+rec}); return new Response(line+'\\n',{status:200,headers:{'Content-Type':'application/x-ndjson'}}); }; const res=await G.Acc.login('m4user','pass1234',true); return {ok:res.ok,applied:res.applied,cloud:res.cloud,name:G.S.name,matches:G.S.matches,kills:G.S.kills,gets:window.__gets,posts:window.__posts,err:res.error||''}; })()`));
    chk('旧版纯云端账号恢复：未配置持久化后端时仅只读查询旧 ntfy（GET）并解密应用旧云档到本地；全程 0 POST 上传', r.ok && r.applied === 'cloud' && r.cloud === true && r.name === acctSavedName && r.matches === 33 && r.kills === 456 && r.gets >= 1 && r.posts === 0, r);
    chk('旧云档恢复流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk('旧云档恢复流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ④ 本地完整版：账号初始化延迟 60 秒模拟，验证不阻塞任何玩法 ----------
if (!fs.existsSync(LOCAL)) skp('本地完整版（M4）', '未找到 ' + LOCAL);
else {
  const b = await launch({ width: 1280, height: 680, mobile: false });
  const ev = b.ev, wait = b.wait;
  try {
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: NET_PATCH });
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(function(){const _st=window.setTimeout;window.setTimeout=function(fn,ms){if(ms===80&&typeof fn==='function'){window.__accInitDeferred=true;return _st(fn,60000);}return _st.apply(window,arguments);};})();` });
    await goOffline(b);
    await b.nav(pathToFileURL(LOCAL).href + '?m4local=' + Date.now());
    chk('本地完整版离线启动（账号初始化被延迟 60 秒）仍正常进入大厅', await waitMenu(b, true) && b.errors.length === 0, b.errors.slice(0, 3));
    const pre = J(await ev(`JSON.stringify({deferred:!!window.__accInitDeferred,accInited:!!(G.Acc&&G.Acc._inited),net:window.__net,cloud:G.Acc.cloudMode().mode})`));
    chk('本地：账号初始化已延后（启动时 G.Acc._inited=false），但启动过程 0 网络请求、大厅正常可用', pre.deferred === true && pre.accInited === false && pre.net.fetch === 0 && pre.net.xhr === 0 && pre.cloud === 'unconfigured', pre);
    const run = J(await ev(`JSON.stringify((()=>{ audioInit(); const g=G.Game; const ok=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.alive=true; p.hp=100; p.switchT=0; p.pendingSlot=-1; p.slot=0; p.applySlot(0); Object.assign(g.pMatch,{kills:5,deaths:1,assists:0,score:500,headshots:1,killsByWeapon:{m4a1:5},streakBest:2}); g.time=70; g.endMatch(true,{instantResults:true}); const raw=JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}'); return {ok:ok!==false,acc:!!(G.Acc&&G.Acc._inited),matches:G.S.matches,kills:G.S.kills,rawMatches:raw.matches,rawKills:raw.kills,hist:(G.S.stats.history||[]).length}; })())`));
    chk('本地：账号未初始化时仍可开局、结算、写本地存档（matches=1 / kills=5 已写入 localStorage）', run.ok && run.acc === false && run.matches === 1 && run.kills === 5 && run.rawMatches === 1 && run.rawKills === 5 && run.hist === 1, run);
    // 重载（init 仍被延迟）：本地存档保留 + 设置本地档案面板可用
    await b.nav(pathToFileURL(LOCAL).href + '?m4local2=' + Date.now());
    await waitMenu(b, true); await wait(120);
    await ev(`G.UI.openSettings(); G.UI.settingsTab=1; G.UI.openSettings();`); await wait(150);
    const rel = J(await ev(`JSON.stringify((()=>{ const txt=document.getElementById('modalBody').innerText; return {acc:!!(G.Acc&&G.Acc._inited),matches:G.S.matches,kills:G.S.kills,hasLocal:/本地档案（默认/.test(txt),hasName:/狼牙/.test(txt) && /对局 1 场/.test(txt),hasOptional:/可选云备份/.test(txt),net:window.__net}; })())`));
    chk('本地：重载后本地存档仍在（对局 1 场 / 击杀 5），账号仍未初始化即可打开「本地档案」面板查看当前档案；全程 0 网络请求', rel.acc === false && rel.matches === 1 && rel.kills === 5 && rel.hasLocal && rel.hasName && rel.hasOptional && rel.net.fetch === 0 && rel.net.xhr === 0, rel);
    await b.shot(DIR + 'v96_m4_settings_local_desktop.png');
    chk('本地流程无脚本/运行时错误', b.errors.length === 0 && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0, { e: b.errors.slice(0, 3), rt: await ev('JSON.stringify(G.TaczRuntime.errors)') });
  } catch (e) { chk('本地流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}
console.log('\n[v96-m4] ' + pass + ' / ' + (pass + fail) + ' PASS' + (skip ? ', ' + skip + ' SKIP' : '') + (fail ? ', ' + fail + ' FAIL' : ''));
process.exit(fail ? 1 : 0);