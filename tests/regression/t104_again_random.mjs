// 第 54 批验收：结算「再来一局」不再重玩当前地图 —— 普通模式保留模式并随机一张不同地图；排位重新进入随机匹配（避开刚才地图）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(name); } };
async function run(tag, opts) {
  console.log('==== ' + tag + ' ====');
  const p = await launch(opts);
  try {
    await p.nav(url);
    for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
    // 1) 普通对战：打完后先正常走结算过渡，再点「再来一局」
    await p.ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:2,ranked:false}); g.subState='playing'; g.playerLocked=false; g.endMatch(true,{reason:'测试'}); })()`);
    let resVis = false;
    for (let i = 0; i < 60; i++) { resVis = await p.ev(`getComputedStyle(document.getElementById('results')).display !== 'none' && G.UI.screen === 'results'`); if (resVis) break; await p.wait(100); }
    const resInfo = J(await p.ev(`JSON.stringify((()=>{const b=document.getElementById('btnAgain'); return {resVis:${resVis}, vis:b&&b.offsetParent!==null, title:b?b.title:'', txt:b?b.innerText:''};})())`));
    chk(tag + ' 结算页显示「再来一局」按钮，且提示不再重玩当前地图', resInfo.resVis && resInfo.vis && resInfo.txt.includes('再来一局') && /随机/.test(resInfo.title), resInfo);
    if (opts.mobile) {
      await p.ev(`document.getElementById('btnAgain').scrollIntoView({block:'center'})`); await p.wait(350);
      const r = J(await p.ev(`JSON.stringify((()=>{const el=document.getElementById('btnAgain'), b=el.getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2, inView:b.top>=0&&b.bottom<=innerHeight, hit:(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)||{}).id};})())`));
      if (r.hit !== 'btnAgain') console.log('  [warn] mobile btnAgain hit test:', JSON.stringify(r));
      await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] }); await p.wait(60);
      await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.wait(500);
    } else { await p.ev(`document.getElementById('btnAgain').click()`); await p.wait(450); }
    const first = J(await p.ev(`JSON.stringify((()=>{const g=G.Game; const ids=G.STD_MAPS.map(x=>x.id); return {state:g.state, sub:g.subState, screen:G.UI.screen, mode:g.cfg.mode, mapId:g.cfg.mapId, mapName:g.map.meta.name, diff:g.cfg.diff, ranked:!!g.cfg.ranked, inPool:ids.includes(g.cfg.mapId), poolN:ids.length, lastMap:G.S.loadout.lastMap};})())`));
    chk(tag + ' 点「再来一局」：不再重玩沙漠小镇，随机进入另一张标准地图（保留团队死斗 / 老兵难度）', first.state === 'battle' && first.screen === 'hud' && first.mode === 'tdm' && first.mapId !== 'desert' && first.inPool && first.poolN > 1 && first.diff === 2 && !first.ranked && first.lastMap === first.mapId, first);
    // 2) 连续再来 8 次：每次都换一张不同地图，且始终留在标准地图池 / 同一模式
    const seq = [first.mapId]; let allDiff = true; const bad = [];
    for (let i = 0; i < 8; i++) {
      const prev = seq[seq.length - 1];
      const r = J(await p.ev(`JSON.stringify((()=>{ G.Game.endMatch(true,{instantResults:true}); const before=G.Game.cfg.mapId; G.UI.againBattle(); const g=G.Game; const ids=G.STD_MAPS.map(x=>x.id); return {before, after:g.cfg.mapId, mode:g.cfg.mode, inPool:ids.includes(g.cfg.mapId), state:g.state, diff:g.cfg.diff}; })())`));
      if (r.before !== prev || r.after === r.before || !r.inPool || r.mode !== 'tdm' || r.state !== 'battle') { allDiff = false; bad.push(r); }
      seq.push(r.after);
    }
    chk(tag + ' 连续 8 次「再来一局」：每次随机地图都与上一局不同（无重复重玩同一张图）', allDiff && new Set(seq).size >= 3, { seq, bad });
    // 3) 其他模式：据点争夺、装甲模式、大战场分别从各自地图池随机不同地图
    const pools = J(await p.ev(`JSON.stringify((()=>{
      const out={};
      const test=(mode,mapId,poolKey)=>{ G.Game.startBattle({mode,mapId,diff:1,ranked:false}); G.Game.subState='playing'; G.Game.endMatch(true,{instantResults:true}); const before=G.Game.cfg.mapId; G.UI.againBattle(); const g=G.Game; const pool=poolKey==='armor'?G.ARMOR_MAPS:(poolKey==='war'?G.WAR_MAPS:G.STD_MAPS.map(x=>x.id)); out[mode]={before, after:g.cfg.mapId, mode:g.cfg.mode, inPool:pool.includes(g.cfg.mapId), diff:g.cfg.ranked===false, big:poolKey==='war'?!!g.map.big:null, poolN:pool.length}; };
      test('dom','crossfire','std'); test('armor','armorport','armor'); test('war','island','war');
      return out;
    })())`));
    chk(tag + ' 据点争夺：保留模式并随机到另一张标准图（训练基地 → 其他）', pools.dom.mode === 'dom' && pools.dom.after !== 'crossfire' && pools.dom.after !== 'crossfire' && pools.dom.inPool && pools.dom.before === 'crossfire', pools.dom);
    chk(tag + ' 装甲模式：保留模式并随机到另一张 200×200 装甲图（在 6 张装甲图池内，不重玩原图）', pools.armor.mode === 'armor' && pools.armor.after !== pools.armor.before && pools.armor.inPool && pools.armor.poolN >= 2, pools.armor);
    chk(tag + ' 大战场：保留模式并随机到另一张专属大战场图（保持 big 地图加载）', pools.war.mode === 'war' && pools.war.after !== 'island' && pools.war.inPool && pools.war.big === true, pools.war);
    // 4) 训练场：保持选定训练地图重练（非匹配）
    const tr = J(await p.ev(`JSON.stringify((()=>{ G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,training:true}); G.Game.endMatch(true,{instantResults:true}); G.UI.againBattle(); return {map:G.Game.cfg.mapId, training:!!G.Game.cfg.training, state:G.Game.state}; })())`));
    chk(tag + ' 训练场「再来一局」重置到唯一训练地图「训练基地」并保持训练标记（不参与随机匹配）', tr.map === 'train' && tr.training && tr.state === 'battle', tr);
    // 5) 排位：点再来一局 → 打开随机匹配浮层，随机模式 + 随机地图且避开刚才打的地图
    const rank = J(await p.ev(`JSON.stringify((()=>{ G.S.rp=640; G.S.xp=Math.max(G.S.xp||0,0); G.Game.startBattle({mode:'tdm',mapId:'crossfire',diff:1,ranked:true}); G.Game.subState='playing'; G.Game.endMatch(true,{instantResults:true}); const btn=document.getElementById('btnAgain'); btn.click(); const ov=document.getElementById('mmOv'); const p=G.UI.mmPick||{}; const modes=G.MODES.filter(m=>m.ranked&&m.id!=='surv').map(m=>m.id); const st=document.getElementById('mmState'); return {ovOn:!!(ov&&ov.classList.contains('on')), running:!!G.UI.mmRunning, state:G.Game.state, screen:G.UI.screen, pick:p, validMode:modes.includes(p.mode), waitInt:Number.isInteger(p.waitSec), ranked:!!p.ranked, btnTxt:btn.innerText, mmTxt:ov?ov.innerText.replace(/\\n/g,' | '):''}; })())`));
    chk(tag + ' 排位「再来一局」：改为重新随机匹配（弹出匹配浮层、随机模式 + 随机地图、秒数为 5–20 整数）', rank.ovOn && rank.running && rank.state === 'results' && rank.ranked && rank.validMode && rank.waitInt && rank.pick.waitSec >= 5 && rank.pick.waitSec <= 20, rank);
    chk(tag + ' 排位随机匹配避开了刚才打的地图（不再重玩训练基地）', rank.pick.mapId !== 'crossfire' && /随机地图/.test(rank.mmTxt), { pick: rank.pick, mmTxt: rank.mmTxt.slice(0, 200) });
    if (!opts.mobile) {
      // 桌面端真实等待匹配成功进入战场
      let launched = null;
      for (let i = 0; i < 240; i++) { const s = await p.ev(`G.Game.state==='battle' && G.Game.cfg.ranked ? JSON.stringify({mapId:G.Game.cfg.mapId, mode:G.Game.cfg.mode, ranked:G.Game.cfg.ranked, screen:G.UI.screen, mm:G.UI.mmRunning}) : ''`); if (s) { launched = J(s); break; } await p.wait(100); }
      chk(tag + ' 排位匹配完成自动进入战场：实际地图 / 模式与随机匹配结果一致且已换图', !!launched && launched.ranked && launched.mapId === rank.pick.mapId && launched.mode === rank.pick.mode && launched.mapId !== 'crossfire' && !launched.mm && launched.screen === 'hud', { launched, pick: rank.pick });
    } else {
      // 手机端：取消匹配恢复结算，不进入战斗
      await p.ev(`document.getElementById('mmCancel').click()`); await p.wait(300);
      const cancel = J(await p.ev(`JSON.stringify({running:!!G.UI.mmRunning, ovOn:document.getElementById('mmOv').classList.contains('on'), state:G.Game.state, screen:G.UI.screen})`));
      chk(tag + ' 手机端排位重新匹配可取消：取消后关闭浮层、仍停留结算页', !cancel.running && !cancel.ovOn && cancel.state === 'results' && cancel.screen === 'results', cancel);
    }
    chk(tag + ' 全程无 JS 报错', p.errors.length === 0, p.errors);
  } finally { await p.close(); }
}
await run('pc', { width: 1280, height: 768 });
await run('mobile', { width: 844, height: 390, mobile: true });
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL` + (fails.length ? ' :: ' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);
