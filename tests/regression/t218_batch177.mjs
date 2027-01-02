// 第 177 批（v94.83）：所有模式按各自推荐地图池（部署页 / 快速匹配 / 切换模式 / 排位 / 再来一局 / startBattle）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1600))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：新增 MODE_MAPS 每模式推荐池与 G.modeMaps 读取器；部署页 / 随机图 / 切模式 / 再来一局 / 排位 / 开局统一接入',
  /const MODE_MAPS = \{/.test(HTML) && /G\.MODE_MAPS = MODE_MAPS;/.test(HTML) && /G\.modeMaps = function \(modeId\)/.test(HTML)
  && /G\.modeMaps\(mode\)/.test(HTML) && /G\.modeMaps\(d\.mode\)/.test(HTML) && /G\.modeMaps\(self\.deploy\.mode\)/.test(HTML)
  && /G\.modeMaps\(mode\.id\)/.test(HTML)
  && /const recPool = G\.modeMaps\(mode\);/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // ① 数据层：15 个模式均有推荐池，均为全量地图的真子集且地图合法
  const data = J(await ev(`JSON.stringify((()=>{
    const out={ pools:{}, modes:G.MODES.map(m=>m.id), modeIds:G.MODES.map(m=>m.id), modeMaps:{ hasInfect:!!G.MODE_MAPS.infect, fnInfect:G.modeMaps('infect').length }, std:G.STD_MAPS.length, armor:G.ARMOR_MAPS.length, war:G.WAR_MAPS.length, maps:G.MAPS.length };
    out.ok = true; out.bad = [];
    for (const m of G.MODES) {
      const p = G.MODE_MAPS[m.id], pm = G.modeMaps(m.id);
      out.pools[m.id] = { n: p ? p.length : -1, pm: pm.length, uniq: p ? new Set(p).size : 0, list: p };
      const valid = p && p.every(id => !!G.MMAPD[id]);
      let sub = false, full = 0;
      if (m.id === 'armor') { full = G.ARMOR_MAPS.length; sub = p && p.every(id => G.ARMOR_MAPS.includes(id)) && p.length < full; }
      else if (m.id === 'war') { full = G.WAR_MAPS.length; sub = p && p.every(id => G.WAR_MAPS.includes(id)) && p.length < full; }
      else { full = G.STD_MAPS.length; sub = p && p.every(id => G.STD_MAPS.some(x => x.id === id)) && p.length < full; }
      if (!(p && p.length >= 5 && p.length <= 13 && pm.length === p.length && new Set(p).size === p.length && valid && sub)) { out.ok = false; out.bad.push(m.id); }
    }
    return out;
  })())`));
  chk('15 个模式全部配置推荐地图池（5–13 张、无重复、地图 ID 合法，且均为本类全量地图的真子集；无 infect 池）', data.modes.length === 15 && Object.keys(data.pools).length === 15 && data.ok && !data.modeIds.includes('infect') && !data.pools.infect && !data.modeMaps.hasInfect, { bad: data.bad, pools: data.pools });
  chk('全量地图清单保持 52 张 / 标准 40 / 装甲 12 / 大战场 11 不被破坏', data.maps === 52 && data.std === 40 && data.armor === 12 && data.war === 11, data);
  chk('TDM 推荐池按均衡中大型图筛选（13 张，含沙漠小镇 / 临河古镇 / 溪谷山镇，不含全量 40 张中的训练基地/装甲图）',
    data.pools.tdm && data.pools.tdm.n === 13 && ['desert','oldtown','riverbend','campus','skyport','island'].every(x => data.pools.tdm.list.includes(x)) && !data.pools.tdm.list.includes('train') && !data.pools.tdm.list.includes('armorfield'), data.pools.tdm);
  chk('特色模式推荐池不包含无关地图（装甲图仅装甲池、大战场图按推荐 8 张、近战/手枪/狙击等各自筛选）',
    data.pools.armor.n === 8 && data.pools.war.n === 8 && data.pools.melee.list.includes('oldtown') && data.pools.pistol.list.includes('campus') && data.pools.sniper.list.includes('canyon') && data.pools.kc.list.includes('skycarrier') && data.pools.guard.n === 5,
    { armor: data.pools.armor, war: data.pools.war, melee: data.pools.melee, guard: data.pools.guard });

  // ② 部署页：每个模式随机打开时地图与地图条均为本模式推荐池
  const deploy = J(await ev(`JSON.stringify((()=>{
    const out = []; let ok = true;
    for (const m of G.MODES) {
      G.UI.openDeploy(m.id, { randomMap: true });
      const pool = G.modeMaps(m.id);
      const chips = [...document.querySelectorAll('#mapChips .chip')].map(x => x.dataset.map);
      const row = { mode: m.id, mapId: G.UI.deploy.mapId, inPool: pool.includes(G.UI.deploy.mapId), n: chips.length, poolN: pool.length, allIn: chips.every(id => pool.includes(id)), exact: pool.every(id => chips.includes(id)) };
      if (!(row.inPool && row.n === row.poolN && row.allIn && row.exact)) ok = false;
      out.push(row);
    }
    return { ok, out };
  })())`));
  chk('全部 15 个模式部署页：随机地图落在推荐池内，地图条只展示且完整展示本模式推荐池', deploy.ok, deploy.out);
  const tdmUI = J(await ev(`JSON.stringify((()=>{
    G.UI.openDeploy('tdm', { randomMap: true });
    const chips=[...document.querySelectorAll('#mapChips .chip')]; const txt=chips.map(x=>x.innerText).join('|');
    const quick=(document.querySelector('#btnQuick span')||{}).textContent||'';
    return { n:chips.length, txt, quick, mapId:G.UI.deploy.mapId, pool:G.modeMaps('tdm') };
  })())`));
  chk('TDM 部署页地图条 13 张（少于全量 40），含「临河古镇」「沙漠小镇」及 92×92 溪谷山镇；大厅快速匹配文案保留地图总数并标注每模式推荐池',
    tdmUI.n === 13 && tdmUI.pool.includes(tdmUI.mapId) && /临河古镇/.test(tdmUI.txt) && /沙漠小镇/.test(tdmUI.txt) && /溪谷山镇/.test(tdmUI.txt) && !/训练基地/.test(tdmUI.txt) && /每模式推荐池/.test(tdmUI.quick) && /52 张地图/.test(tdmUI.quick) && /15 种模式/.test(tdmUI.quick), tdmUI);

  // ③ 切换模式：点击模式 chip 后地图自动换到该模式推荐池，地图条同步
  const sw = J(await ev(`JSON.stringify((()=>{
    G.UI.openDeploy('tdm', {});
    document.querySelector('#modeChips .chip[data-mode="sniper"]').click();
    const p1 = G.modeMaps('sniper');
    const r1 = { mode:G.UI.deploy.mode, mapId:G.UI.deploy.mapId, inPool:p1.includes(G.UI.deploy.mapId), n:document.querySelectorAll('#mapChips .chip').length, pn:p1.length };
    document.querySelector('#modeChips .chip[data-mode="melee"]').click();
    const p2 = G.modeMaps('melee');
    const r2 = { mode:G.UI.deploy.mode, mapId:G.UI.deploy.mapId, inPool:p2.includes(G.UI.deploy.mapId), n:document.querySelectorAll('#mapChips .chip').length, pn:p2.length };
    return { r1, r2 };
  })())`));
  chk('部署页切换模式（狙击对决 / 近战对决）：地图自动从新模式的推荐池随机，地图条数量同步为该池数量', sw.r1.mode === 'sniper' && sw.r1.inPool && sw.r1.n === sw.r1.pn && sw.r2.mode === 'melee' && sw.r2.inPool && sw.r2.n === sw.r2.pn, sw);

  // ④ startBattle 校验：推荐池外的真实地图自动回落到本模式推荐池，池内显式地图保留
  const boot = J(await ev(`JSON.stringify((()=>{
    const g = G.Game; const check = (mode, mapId) => { g.startBattle({ mode, mapId, diff:1, ranked:false, training:false, weather:'clear' }); return { mode:g.cfg.mode, mapId:g.cfg.mapId, map:g.map.meta.id, inPool:G.modeMaps(mode).includes(g.cfg.mapId), pool:G.modeMaps(mode) }; };
    const out = {
      sniperOff: check('sniper', 'campus'), meleeOff: check('melee', 'canyon'), kcOff: check('kc', 'canyon'),
      guardOff: check('guard', 'campus'),
      warOff: check('war', 'vineyard'), armorOff: check('armor', 'armorjungle'),
      sniperIn: check('sniper', 'canyon'), tdmIn: check('tdm', 'oldtown'), armorIn: check('armor', 'armorfield'), warIn: check('war', 'skyport'),
      trainTdm: check('tdm', 'train'),
      infectGone: !G.MMAPD.infect && !G.MODE_MAPS.infect && G.modeMaps('infect').length === 0 && !G.MODES.some(m => m.id === 'infect')
    };
    g.quitBattle(true);
    g.startBattle({ mode:'tdm', mapId:'desert', training:true, diff:0 }); out.training = { mode:g.cfg.mode, mapId:g.cfg.mapId, training:!!g.cfg.training };
    G.UI.openDeploy('tdm', { training:true }); out.trainUI = { mapId:G.UI.deploy.mapId, chips:[...document.querySelectorAll('#mapChips .chip')].map(x=>x.dataset.map), modes:[...document.querySelectorAll('#modeChips .chip')].map(x=>x.dataset.mode) };
    return out;
  })())`));
  chk('startBattle：池外地图按模式推荐池回落（狙击/近战/确认击杀/守卫/大战场/装甲），池内显式地图保持；infect 已不可用',
    boot.sniperOff.inPool && boot.sniperOff.mapId !== 'campus' && boot.meleeOff.inPool && boot.meleeOff.mapId !== 'canyon' && boot.kcOff.inPool && boot.guardOff.inPool && boot.guardOff.mapId !== 'campus' && boot.warOff.inPool && boot.warOff.mapId !== 'vineyard' && boot.armorOff.inPool && boot.armorOff.mapId !== 'armorjungle' && boot.infectGone
    && boot.sniperIn.mapId === 'canyon' && boot.tdmIn.mapId === 'oldtown' && boot.armorIn.mapId === 'armorfield' && boot.warIn.mapId === 'skyport',
    { sniperOff: boot.sniperOff, meleeOff: boot.meleeOff, kcOff: boot.kcOff, guardOff: boot.guardOff, warOff: boot.warOff, armorOff: boot.armorOff, sniperIn: boot.sniperIn, tdmIn: boot.tdmIn, armorIn: boot.armorIn, warIn: boot.warIn });
  chk('训练场仍锁定唯一地图「训练基地」与团队死斗（开局 + 部署页不受推荐池影响）', boot.training.mode === 'tdm' && boot.training.mapId === 'train' && boot.training.training && boot.trainUI.mapId === 'train' && boot.trainUI.chips.length === 1 && boot.trainUI.chips[0] === 'train' && boot.trainUI.modes.length === 1 && boot.trainUI.modes[0] === 'tdm', { training: boot.training, ui: boot.trainUI });

  // ⑤ 再来一局：始终在推荐池内且与上一张不同
  const again = J(await ev(`JSON.stringify((()=>{
    const g = G.Game; g.startBattle({ mode:'tdm', mapId:'desert', diff:2, ranked:false, training:false, weather:'clear' });
    g.endMatch(true, { instantResults:true });
    const pool = G.modeMaps('tdm'); const seq=[g.cfg.mapId]; const bad=[];
    for (let i=0;i<8;i++) { g.endMatch(true,{instantResults:true}); const before=g.cfg.mapId; G.UI.againBattle(); const r={before, after:g.cfg.mapId, mode:g.cfg.mode, state:g.state, inPool:pool.includes(g.cfg.mapId)}; if (r.before!==seq[seq.length-1] || r.after===before || !r.inPool || r.mode!=='tdm' || r.state!=='battle') bad.push(r); seq.push(r.after); }
    // 狙击模式池外开局后，再来一局也只能回推荐池
    g.startBattle({ mode:'sniper', mapId:'campus', diff:1, ranked:false, training:false, weather:'clear' }); const bootMap=g.cfg.mapId; g.endMatch(true,{instantResults:true}); G.UI.againBattle();
    const sn = { bootMap, after:g.cfg.mapId, mode:g.cfg.mode, inPool:G.modeMaps('sniper').includes(g.cfg.mapId) };
    return { seq, bad, distinct:new Set(seq).size, sn };
  })())`));
  chk('再来一局（TDM 连续 8 次）：每次换图且始终落在 TDM 推荐池内；狙击模式池外开局后同样回推荐池随机', again.bad.length === 0 && again.distinct >= 3 && again.sn.mode === 'sniper' && again.sn.inPool && again.sn.after !== again.sn.bootMap, again);

  // ⑥ 排位随机匹配：抽中的每个模式其地图必在该模式推荐池内；带 avoidMapId 时同模式不重玩上一张
  const rank = J(await ev(`JSON.stringify((()=>{
    G.S.rp = 2000; let ok = true; const bad=[]; const seen={}; let sameModeAvoid = 0, avoidHits = [];
    let prev = null;
    for (let i=0;i<36;i++) {
      G.UI.startRankedMatch({ avoidMapId: prev ? prev.mapId : '' });
      const p = G.UI.mmPick ? Object.assign({}, G.UI.mmPick) : null;
      G.UI.stopMatchmaking(true);
      if (!p || !G.MMAP[p.mode] || !G.MMAP[p.mode].ranked || !G.modeMaps(p.mode).includes(p.mapId)) { ok = false; bad.push(p); }
      if (p) { seen[p.mode] = (seen[p.mode]||0)+1; if (prev && prev.mode===p.mode) { sameModeAvoid++; if (p.mapId===prev.mapId) avoidHits.push([prev,p]); } prev=p; }
    }
    G.S.rp = 0; G.UI.stopMatchmaking(true);
    return { ok, bad, seen, sameModeAvoid, avoidHits };
  })())`));
  chk('排位随机匹配 36 次：模式合法且地图全部来自该模式推荐池，同模式连续抽中时不重玩上一张图', rank.ok && rank.sameModeAvoid > 0 && rank.avoidHits.length === 0 && Object.keys(rank.seen).length >= 5, rank);

  // ⑦ 实机部署页截图（TDM 推荐地图条）
  await ev(`(()=>{ G.UI.stopMatchmaking(true); G.UI.closeModal && G.UI.closeModal(); G.UI.openDeploy('tdm', { randomMap:true }); return 1; })()`);
  await wait(500);
  await b.shot(DIR + 't218_deploy_tdm_pc.png');
  chk('实机部署页渲染无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
