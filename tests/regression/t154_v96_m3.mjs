// v96 M3 验收：单机化剪枝 + 个人战绩中心 + 本地化 + 离线启动
// ① 静态：虚拟榜单生成器/入口/人机档案、玩家聊天输入路径彻底移除；Bot 无线电保留；个人战绩与迁移落地
// ② 公开构建（桌面+手机，离线模拟）：无脚本错误、无任何网络请求；大厅分组、入口清理、无虚构榜单/聊天 DOM；个人战绩中心/快速作战/本地 Bot 排位文案
// ③ 旧存档迁移（v4→v5）：删除 board/hiddenFound，保留历史战绩，补齐 modeStats/bestMatch/peakRp，history 保留最近 20 场
// ④ 本地 32 枪完整版（桌面）：实战结算写入模式统计/最佳单局/武器击杀/历史 20 条上限/历史最高 RP；个人战绩中心展示真实数据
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
const J = s => JSON.parse(s);

// ---------- ① 静态检查 ----------
{
  const g1 = fs.readFileSync(path.join(ROOT, 'src/g1_data.js'), 'utf8');
  const g4 = fs.readFileSync(path.join(ROOT, 'src/g4_game.js'), 'utf8');
  const g5 = fs.readFileSync(path.join(ROOT, 'src/g5_ui.js'), 'utf8');
  const ui = fs.readFileSync(path.join(ROOT, 'src/02_ui.html'), 'utf8');
  const head = fs.readFileSync(path.join(ROOT, 'src/01_head.html'), 'utf8');
  chk('静态：g1 已删除虚拟周榜/段位榜/随机榜/人机档案生成器与 BOT_LANG_NAMES', !/getWeeklyBoard|getTierBoard|getRandomKillBoard|getBotProfile|getBotProfiles|_boardBotName|_profileForBot|BOT_LANG_NAMES/.test(g1) && !/board\s*:\s*\{\s*week/.test(g1) && g1.includes('G.migrateM3') && /G\.SAVE_VERSION\s*=\s*5/.test(g1));
  chk('静态：g4 已删除玩家聊天输入/回复依赖/键盘 J·K/chatTyping；Bot 无线电队列、scheduleReply、botEvent、buildPlayerMention 保留', !/playerSendChat|chatTyping|_pChatT|KeyJ|KeyK|openChatInput/.test(g4) && /scheduleReply\s*\(/.test(g4) && /botEvent\s*\(/.test(g4) && /buildPlayerMention\s*\(/.test(g4) && /updateChat\s*\(/.test(g4) && /chatPush\s*\(/.test(g4));
  chk('静态：g5 已删除榜单渲染/人机档案/聊天输入函数；openProfile 展示模式统计/武器击杀/最佳单局/最近 20 场/成就', !/renderLobbyBoard|openBoards|openBotProfile|openLeaderboard|lbCardHtml|getWeeklyBoard|btnBoards|btnLobbyBoard|openChatInput|closeChatInput|sendChatInput|chatInput/.test(g5) && /openProfile\s*\(\)/.test(g5) && /各模式统计/.test(g5) && /各武器击杀/.test(g5) && /最佳单局/.test(g5) && /最近 \$\{recent\.length\} 场本地对局/.test(g5) && /个人成就/.test(g5) && /历史最高 RP/.test(g5));
  chk('静态：02_ui 移除排行榜/聊天输入 DOM，新增个人战绩入口与四组侧栏分组，文案本地化', !/lobbyBoard|btnLobbyBoard|btnBoards|chatBar|btnChatTeam|btnChatAll|chatInputBar|chatInput|chatSendBtn|chatCancelBtn/.test(ui) && /id="btnProfileCenter"/.test(ui) && /id="botChat"/.test(ui) && (ui.match(/class="mSideGrp"/g) || []).length === 4 && /快速作战/.test(ui) && /Bot PvP 对战/.test(ui) && !/快速匹配|多人对战|重新随机匹配/.test(ui));
  chk('静态：01_head 移除聊天按钮/输入栏/旧榜单 CSS，仅保留只读 #botChat', !/#chatBar|#btnChat|chatChBtn|#chatInput|#chatSendBtn|#chatCancelBtn|#lobbyBoard|lbTrack/.test(head) && /#botChat\{/.test(head));
  chk('合规：公开 使命行动.html 不含 TaCZ 内联 bundle / OGG 资源', !/id="tacz-bundle"/.test(HTML) && !HTML.includes('data:audio/ogg;base64,'));
}

// ---------- ② 公开构建（桌面 + 手机，离线模拟） ----------
for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__net={fetch:0,xhr:0,ws:0,es:0};try{const _f=window.fetch;if(_f)window.fetch=function(){window.__net.fetch++;return _f.apply(this,arguments)};const X=window.XMLHttpRequest;if(X){const _o=X.prototype.open;X.prototype.open=function(){window.__net.xhr++;return _o.apply(this,arguments)};}const W=window.WebSocket;if(W){const NW=function(){window.__net.ws++;return new W(...arguments)};NW.prototype=W.prototype;window.WebSocket=NW;}const E=window.EventSource;if(E){const NE=function(){window.__net.es++;return new E(...arguments)};NE.prototype=E.prototype;window.EventSource=NE;}}catch(e){}` });
    await b.send('Network.enable');
    await b.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    try { await b.send('Network.overrideNetworkState', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); } catch (e) { console.log('  (overrideNetworkState unavailable)', String(e && e.message || e)); }
    await b.nav(pathToFileURL(PUB).href + '?m3=' + tag + Date.now());
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 离线启动成功且无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    const net = J(await ev('JSON.stringify({onLine:navigator.onLine,net:window.__net||null})'));
    chk(tag + ' 离线网络仿真（全部 HTTP/WS 被阻断）下启动与 UI 正常：0 fetch / 0 XHR / 0 WebSocket / 0 EventSource', net.net && net.net.fetch === 0 && net.net.xhr === 0 && net.net.ws === 0 && net.net.es === 0, net);
    const dom = J(await ev(`JSON.stringify((()=>{ const ids=['lobbyBoard','btnLobbyBoard','btnBoards','chatBar','btnChatTeam','btnChatAll','chatInputBar','chatInput','chatSendBtn','chatCancelBtn']; return {old:ids.filter(id=>!!document.getElementById(id)),botChat:!!document.getElementById('botChat'),profileBtn:!!document.getElementById('btnProfileCenter'),profileTxt:(document.getElementById('btnProfileCenter')||{}).innerText||'',groups:[...document.querySelectorAll('.mSideGrp')].map(x=>x.textContent),quick:(document.getElementById('btnQuick')||{}).innerText||'',api:{weekly:typeof G.getWeeklyBoard,tier:typeof G.getTierBoard,random:typeof G.getRandomKillBoard,botProf:typeof G.getBotProfile,playerChat:typeof G.Game.playerSendChat,uiChat:typeof G.UI.openChatInput,ver:G.SAVE_VERSION}}; })())`));
    chk(tag + ' 大厅 DOM 清理：9 个旧榜单/聊天节点全部不存在；只读 #botChat 与个人战绩入口存在；侧栏四组分组', dom.old.length === 0 && dom.botChat && dom.profileBtn && dom.profileTxt.includes('个人战绩') && JSON.stringify(dom.groups) === JSON.stringify(['干员军械', '个人档案', '成长中心', '设置与管理']), dom);
    chk(tag + ' 全局 API 清理：getWeeklyBoard/getTierBoard/getRandomKillBoard/getBotProfile/playerSendChat/openChatInput 全部 undefined；SAVE_VERSION=5', dom.api.weekly === 'undefined' && dom.api.tier === 'undefined' && dom.api.random === 'undefined' && dom.api.botProf === 'undefined' && dom.api.playerChat === 'undefined' && dom.api.uiChat === 'undefined' && dom.api.ver === 5, dom.api);
    chk(tag + ' 大厅本地化：快速作战 + 本地 Bot PvP 对战；不再出现快速匹配/多人对战', dom.quick.includes('快速作战') && /35 张地图/.test(dom.quick) && !/快速匹配|多人对战/.test(dom.quick), dom.quick);
    // 点击个人战绩入口
    await b.clickSel('#btnProfileCenter'); await wait(250);
    const prof = J(await ev(`JSON.stringify((()=>{ const m=document.getElementById('modal'); const mb=document.getElementById('modalBody'); const txt=mb?mb.innerText:''; return {open:!!(m&&m.classList.contains('on')),title:(document.getElementById('modalTitle')||{}).textContent||'',txt,bad:/排行榜|随机档案|随机记录|人机|周榜|段位榜/.test(txt),has:[ '各模式统计','各武器击杀','最佳单局','最近 0 场本地对局','个人成就','历史最高 RP' ].map(k=>[k,txt.includes(k)]),kpi:(mb?mb.querySelectorAll('.pcKpi .pfCard').length:0)}; })())`));
    chk(tag + ' 个人战绩中心：从大厅入口打开，标题/6 项核心指标/模式统计/武器击杀/最佳单局/最近 20 场/成就/历史最高 RP 全部存在，无任何榜单/人机字样', prof.open && prof.title === '个人战绩中心' && !prof.bad && prof.has.every(x => x[1]) && prof.kpi === 6, prof);
    await b.shot(DIR + 'v96_m3_profile_' + (cfg.m ? 'mobile' : 'desktop') + '.png');
    // 关闭弹窗，检查快速作战部署页
    await ev(`G.UI.closeModal()`); await wait(120);
    await b.clickSel('#btnQuick'); await wait(220);
    const dep = J(await ev(`JSON.stringify((()=>{ const t=(document.getElementById('deployTitle')||{}).textContent||'', s=(document.getElementById('deploySub')||{}).textContent||''; return {screen:G.UI.screen,title:t,sub:s}; })())`));
    chk(tag + ' 快速作战部署页：标题「快速作战」，副标题标明本地单机 Bot 对战', dep.screen === 'deploy' && dep.title.length > 0 && dep.title !== '快速匹配' && dep.sub.includes('本地单机 Bot 对战') && !/匹配/.test(dep.title + dep.sub), dep);
    // 返回大厅，检查本地 Bot 模拟排位浮层
    await ev(`G.UI.showScreen('menu')`); await wait(120);
    await b.clickSel('#btnRanked'); await wait(260);
    const mm = J(await ev(`JSON.stringify((()=>{ const ov=document.getElementById('mmOv'); const txt=ov?ov.innerText:''; const out={on:!!(ov&&ov.classList.contains('on')),title:(ov?ov.querySelector('.mmTitle'):{textContent:''}).textContent,state:(ov?ov.querySelector('.mmState'):{textContent:''}).textContent,hasLocal:/本地BOT模拟排位/.test(txt.replace(/\s+/g,'')),hasGen:/正在生成 Bot 阵容/.test(txt),noOnline:/非联网对战/.test(txt),noSearch:!/正在搜索对手|匹配成功/.test(txt),cancel:(ov?ov.querySelector('#mmCancel'):{textContent:''}).textContent}; return out; })())`));
    await ev(`G.UI.stopMatchmaking()`); await wait(80);
    const cancel = J(await ev(`JSON.stringify((()=>{ const t=document.getElementById('toast'); const txt=t?t.innerText:''; return {txt,hasLocal:/已取消本地排位/.test(txt)}; })())`));
    chk(tag + ' 本地 Bot 模拟排位：浮层标题/状态/说明明确为本地 Bot 生成且非联网对战，无搜索真人/匹配成功文案；取消提示为「已取消本地排位」', mm.on && mm.title.replace(/\s+/g,'').includes('本地BOT模拟排位') && mm.hasGen && mm.noOnline && mm.noSearch && mm.cancel === '取消排位' && cancel.hasLocal, { mm, cancel });
    chk(tag + ' 公开流程无脚本/运行时错误', b.errors.length === 0 && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0, { e: b.errors.slice(0, 3), rt: await ev('JSON.stringify(G.TaczRuntime.errors)') });
  } catch (e) { chk(tag + ' 流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ③ 旧存档迁移（公开构建） ----------
{
  const b = await launch({ width: 1280, height: 680, mobile: false });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(pathToFileURL(PUB).href + '?m3mig=' + Date.now());
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    await ev(`(()=>{ const s=G.defaultSave(); s.v=4; s.rp=1234; const now=Date.now(); s.season=Object.assign({}, G.S.season||{}, {peakRp:1500}); s.board={week:'2026-W52',myRank:5,bestRank:2,prevRank:7}; s.hiddenFound=['x']; s.hiddenLog=[{a:1}]; delete s.peakRp; delete s.bestScore; delete s.stats.modeStats; delete s.stats.bestMatch; s.stats.modePlays={tdm:3,dom:2}; s.stats.weaponKills={m4a1:17,ak47:9}; s.stats.history=Array.from({length:25},(_,i)=>({id:'old'+i,ts:now-i*1000,win:i%2===0,mode:'tdm',modeName:'团队死斗',mapName:'沙漠',k:3,d:2,a:1,scoreText:'3 杀',dur:60,weapon:'m4a1'})); localStorage.setItem('cod_op_save_v1', JSON.stringify(s)); })()`);
    await b.nav(pathToFileURL(PUB).href + '?m3mig2=' + Date.now());
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const mig = J(await ev(`JSON.stringify((()=>{ G.persist(); const raw=JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}'); const S=G.S, st=S.stats; return {v:S.v,hasBoard:Object.prototype.hasOwnProperty.call(S,'board'),hasHidden:Object.prototype.hasOwnProperty.call(S,'hiddenFound'),rawBoard:Object.prototype.hasOwnProperty.call(raw,'board'),rawHidden:Object.prototype.hasOwnProperty.call(raw,'hiddenFound'),rp:S.rp,peakRp:S.peakRp,peakS:S.peakRp>=1500,hist:st.history.length,first:st.history[0]&&st.history[0].id,modeTdm:st.modeStats.tdm,modeDom:st.modeStats.dom,wk:st.weaponKills,bm:st.bestMatch,bestScore:S.bestScore,rawRp:raw.rp}; })())`));
    chk('迁移 v4→v5：删除 board/hiddenFound（内存与写回存档均无），保留 rp=1234/武器击杀/历史记录', mig.v === 5 && !mig.hasBoard && !mig.hasHidden && !mig.rawBoard && !mig.rawHidden && mig.rp === 1234 && mig.rawRp === 1234 && mig.wk.m4a1 === 17 && mig.wk.ak47 === 9, mig);
    chk('迁移：peakRp 从赛季最高 1500 补齐（≥1500），history 完整保留最近 20 场（原 25 场裁剪到 20，保留最新 old0）', mig.peakS && mig.peakRp === 1500 && mig.hist === 20 && mig.first === 'old0', { peakRp: mig.peakRp, hist: mig.hist, first: mig.first });
    chk('迁移：旧 modePlays 回填 modeStats（tdm=3 场、dom=2 场），bestMatch 初始 null、bestScore=0', mig.modeTdm && mig.modeTdm.matches === 3 && mig.modeDom && mig.modeDom.matches === 2 && mig.bm === null && mig.bestScore === 0, { tdm: mig.modeTdm, dom: mig.modeDom, bm: mig.bm, bs: mig.bestScore });
    // 迁移后的个人战绩中心应显示旧战绩
    await ev(`G.UI.openProfile()`); await wait(180);
    const prof = J(await ev(`JSON.stringify((()=>{ const txt=document.getElementById('modalBody').innerText; return {hasModes:/团队死斗/.test(txt) && /据点/.test(txt),hasWk:/M4A1/.test(txt) && /17 杀/.test(txt) && /AK-47/.test(txt) && /9 杀/.test(txt),hasRecent:/最近 20 场本地对局/.test(txt),hasPeak:/1500/.test(txt),hasWeapons:/共 2 把/.test(txt)}; })())`));
    chk('迁移后个人战绩中心：显示历史模式统计、2 把武器击杀（M4A1 17 / AK-47 9）、最近 20 场与历史最高 RP 1500', prof.hasModes && prof.hasWk && prof.hasRecent && prof.hasPeak && prof.hasWeapons, prof);
    chk('迁移流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk('迁移流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ④ 本地完整版：真实对局结算 → 个人战绩中心 ----------
if (!fs.existsSync(LOCAL)) skp('本地完整版（M3 32 枪）', '未找到 ' + LOCAL);
else {
  const b = await launch({ width: 1280, height: 680, mobile: false });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(pathToFileURL(LOCAL).href + '?m3local=' + Date.now());
    for (let i = 0; i < 600; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu"&&G.TaczRuntime)')) break; await wait(100); }
    chk('本地完整版启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    const pre = J(await ev(`JSON.stringify((()=>{ const s=G.defaultSave(); s.matches=5; s.wins=2; s.kills=30; s.deaths=10; s.rp=400; s.peakRp=900; s.bestScore=0; s.stats.history=Array.from({length:20},(_,i)=>({id:'pre'+i,ts:Date.now()-100000-i*1000,win:false,mode:'tdm',modeName:'团队死斗',mapName:'沙漠',k:1,d:2,a:0,scoreText:'1 杀',dur:30})); G.S=s; G.UI.refreshMenu(); return {ok:true}; })())`));
    chk('本地：预置存档成功（历史已有 20 条）', pre.ok);
    const run = J(await ev(`JSON.stringify((()=>{ audioInit(); const g=G.Game; const ok=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.alive=true; p.hp=100; p.switchT=0; p.pendingSlot=-1; p.slot=0; p.applySlot(0); Object.assign(g.pMatch,{kills:7,deaths:2,assists:1,score:640,headshots:3,killsByWeapon:{m4a1:7},streakBest:4}); g.time=95; const before={m:G.S.matches,k:G.S.stats.weaponKills.m4a1||0}; g.endMatch(true,{instantResults:true}); const S=G.S, st=S.stats; return {ok:ok!==false,before,matches:S.matches,wins:S.wins,kills:S.kills,deaths:S.deaths,mode:st.modeStats.tdm,bm:st.bestMatch,bestScore:S.bestScore,hist:st.history.length,firstHist:st.history[0]&&st.history[0].id,firstRec:st.history[0],wk:st.weaponKills.m4a1,peakRp:S.peakRp}; })())`));
    chk('本地：训练 TDM 真实结算成功，S.matches/S.wins/总击杀阵亡递增', run.ok && run.matches === 6 && run.wins === 3 && run.kills === 37 && run.deaths === 12, { ok: run.ok, matches: run.matches, wins: run.wins, kills: run.kills, deaths: run.deaths });
    chk('本地：模式统计写账 —— 团队死斗 1 场 / 1 胜 / 7 杀 / 2 死 / 640 分', run.mode && run.mode.matches === 1 && run.mode.wins === 1 && run.mode.kills === 7 && run.mode.deaths === 2 && run.mode.score === 640, run.mode);
    chk('本地：各武器击杀 M4A1 累计 7；最佳单局 7 杀 / 640 分 / 团队死斗 / 沙漠 / 胜利；bestScore 同步为 640', run.wk === 7 && run.bm && run.bm.kills === 7 && run.bm.score === 640 && run.bm.modeName === '团队死斗' && run.bm.mapName === '沙漠小镇' && run.bm.win === true && run.bestScore === 640, { wk: run.wk, bm: run.bm, bs: run.bestScore });
    chk('本地：历史记录上限 20 —— 原 20 条 + 新 1 条后仍为 20，新记录在最前且旧末尾被淘汰', run.hist === 20 && run.firstHist !== 'pre0' && run.firstHist !== 'pre19' && run.firstRec && run.firstRec.k === 7 && run.firstRec.mode === 'tdm', { hist: run.hist, firstHist: run.firstHist, rec: run.firstRec && { id: run.firstRec.id, k: run.firstRec.kills, mode: run.firstRec.mode } });
    const radio = J(await ev(`JSON.stringify((()=>{ try{ G.UI.chatPush('队友','无线电保留测试','team','zh','team'); const box=document.getElementById('botChat'); const txt=box?box.innerText:''; return {shown:txt.includes('无线电保留测试'),queue:Array.isArray(G.Game.chatQueue)}; }catch(e){ return {err:String(e&&e.message||e)}; } })())`));
    chk('本地：Bot 无线电只读消息横幅仍正常工作（chatPush 写入 #botChat），队列保留', radio.shown === true && radio.queue === true, radio);
    // 第二局：本地 Bot 模拟排位（真实 ranked:true 开局 + 结算），验证历史最高 RP 与同模式统计累加
    const run2 = J(await ev(`JSON.stringify((()=>{ const g=G.Game; g.quitBattle(true); const ok=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.alive=true; p.hp=100; p.switchT=0; p.pendingSlot=-1; p.slot=0; p.applySlot(0); G.S.rp=300; G.S.peakRp=900; Object.assign(g.pMatch,{kills:3,deaths:1,assists:0,score:420,headshots:1,killsByWeapon:{m4a1:3},streakBest:2}); g.time=60; g.endMatch(true,{instantResults:true}); const S=G.S, st=S.stats; return {ok:ok!==false,rp:S.rp,peakRp:S.peakRp,mode:st.modeStats.tdm,bm:st.bestMatch,bestScore:S.bestScore,hist:st.history.length,wk:st.weaponKills.m4a1}; })())`));
    chk('本地：排位 TDM 结算 —— 历史最高 RP 保持并刷新为 max(峰值, 当前 RP)，同模式统计累加为 2 场 / 2 胜 / 10 杀 / 3 死，武器击杀 10', run2.ok && run2.peakRp >= 900 && run2.peakRp >= run2.rp && run2.mode && run2.mode.matches === 2 && run2.mode.wins === 2 && run2.mode.kills === 10 && run2.mode.deaths === 3 && run2.wk === 10 && run2.hist === 20, { ok: run2.ok, rp: run2.rp, peakRp: run2.peakRp, mode: run2.mode, wk: run2.wk, hist: run2.hist });
    chk('本地：低分新局不改写最佳单局（仍为 7 杀 / 640 分），bestScore 仍为 640', run2.bm && run2.bm.kills === 7 && run2.bm.score === 640 && run2.bestScore === 640, { bm: run2.bm, bs: run2.bestScore });
    // 退出到大厅并打开个人战绩中心
    await ev(`(()=>{ G.Game.quitBattle(true); G.UI.refreshMenu(); })()`); await wait(300);
    await b.clickSel('#btnProfileCenter'); await wait(250);
    const prof = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const txt=mb?mb.innerText:''; const rows=[...mb.querySelectorAll('.pcTbl tbody tr')].map(tr=>tr.innerText.replace(/\\s+/g,' ').trim()); const items=[...mb.querySelectorAll('.pcWItem')].map(x=>x.innerText.replace(/\\s+/g,' ').trim()); const hist=[...mb.querySelectorAll('.pfHistRow')]; return {title:(document.getElementById('modalTitle')||{}).textContent||'',rows,items,recentN:hist.length,recentTitle:/最近 20 场本地对局/.test(txt),hasBm:/7 杀 · 640 分/.test(txt)||/最佳单局/.test(txt),hasPeak:txt.includes(String(${run2.peakRp})),bad:/排行榜|随机档案|随机记录|人机|周榜|段位榜/.test(txt),hasAch:/个人成就/.test(txt),hasMode:rows.some(x=>x.includes('团队死斗')&&x.includes('2')&&x.includes('10')&&x.includes('3'))}; })())`));
    chk('本地个人战绩中心：真实结算数据显示 —— 模式表含「团队死斗 2 场 2 胜 10 杀 3 死」、武器格含 M4A1 10 杀、最近 20 场 20 条、最佳单局/历史最高 RP/成就齐全，无虚构榜单字样', prof.title === '个人战绩中心' && prof.hasMode && prof.items.some(x => /M4A1/.test(x) && /10 杀/.test(x)) && prof.recentN === 20 && prof.recentTitle && prof.hasBm && prof.hasPeak && prof.hasAch && !prof.bad, prof);
    await b.shot(DIR + 'v96_m3_profile_local_desktop.png');
    chk('本地流程无脚本/运行时错误', b.errors.length === 0 && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0, { e: b.errors.slice(0, 3), rt: await ev('JSON.stringify(G.TaczRuntime.errors)') });
  } catch (e) { chk('本地流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}
console.log('\n[v96-m3] ' + pass + ' / ' + (pass + fail) + ' PASS' + (skip ? ', ' + skip + ' SKIP' : '') + (fail ? ', ' + fail + ' FAIL' : ''));
process.exit(fail ? 1 : 0);