// 第 117 批（v94.23）：大厅新增「天梯」完整版。双端验证主按钮顺序/布局可见、天梯面板（段位/RP/晋级进度/赛季/规则/最近战绩/101 人天梯榜）、
// 榜单玩家档案跳转、完整榜单跳转，以及「开始天梯匹配」进入排位匹配浮层（天梯标题/标记）并可取消；全程 0 脚本错误。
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 1800))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：大厅主按钮新增 btnLadder（位于训练场与排行榜之间），排行榜等宽，天梯样式与 openLadder/天梯匹配齐全',
  /id="btnQuick"[\s\S]*?id="btnRanked"[\s\S]*?id="btnTrain"[\s\S]*?id="btnLadder"[\s\S]*?id="btnBoards"[\s\S]*?id="btnDaily"/.test(HTML)
  && /class="btn ghost" id="btnBoards"/.test(HTML) && !/wide2/.test(HTML)
  && /\.ladHero\{/.test(HTML) && /\.ladBoard\{/.test(HTML) && /openLadder\(\)/.test(HTML) && /opts\.ladder/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // 布局：6 个主按钮可见且都在视口内；不新增第三行（高度与原有布局同级）
    const lob = J(await ev(`JSON.stringify((()=>{
      const vis = el => { if (!el) return false; const r=el.getBoundingClientRect(), cs=getComputedStyle(el); return r.width>0 && r.height>0 && cs.display!=='none' && cs.visibility!=='hidden'; };
      const rect = el => { const r=el.getBoundingClientRect(); return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)}; };
      const ids=[...document.querySelectorAll('.mBtns .btn')].map(x=>x.id);
      const rs=Object.fromEntries(ids.map(id=>[id,rect(document.getElementById(id))]));
      const lb=document.getElementById('btnLadder'), small=(lb.querySelector('small')||{}).innerText||'';
      return {ids, rs, vis:ids.every(id=>vis(document.getElementById(id))), inView:ids.every(id=>{const r=rs[id];return r.l>=0&&r.t>=0&&r.r<=innerWidth+1&&r.b<=innerHeight+1;}), small, title:lb.title, merged:Math.abs(rs.btnRanked.t-rs.btnTrain.t)<2&&Math.abs(rs.btnTrain.t-rs.btnLadder.t)<2&&Math.abs(rs.btnBoards.t-rs.btnDaily.t)<2&&rs.btnBoards.t>rs.btnRanked.t+10, boardsUniform:Math.abs(rs.btnBoards.w-rs.btnDaily.w)<=1 && Math.abs(rs.btnBoards.w-rs.btnRanked.w)<=1 && Math.abs(rs.btnBoards.w-rs.btnLadder.w)<=1, vw:innerWidth, vh:innerHeight};
    })())`));
    chk(tag + ' 大厅主按钮顺序与等宽布局：快速匹配 / 排位赛 / 训练场 / 天梯 / 排行榜 / 每日任务 / 周常挑战，排行榜不再双列拉长，全部可见无溢出（' + lob.vw + '×' + lob.vh + '）',
      lob.ids.join(',') === 'btnQuick,btnRanked,btnTrain,btnLadder,btnBoards,btnDaily,btnWeekly' && lob.vis && lob.inView && lob.merged && lob.boardsUniform, lodFilter(lob));
    chk(tag + ' 天梯按钮徽标显示青铜 III（0 RP）', /青铜 III/.test(lob.small) && /天梯/.test(lob.title), lob);

    // 设置测试存档：黄金 I / 1860 RP，12 场 7 胜，含 2 条最近排位战绩
    await ev(`(()=>{ const S=G.S; S.rp=1860; S.rankedMatches=12; S.rankedWins=7; S.stats.history=[
      {ts:Date.now()-3600000,win:true,draw:false,mode:'tdm',modeName:'团队死斗',mapName:'沙漠小镇',k:18,d:5,a:3,scoreText:'40 : 26',ranked:true,rp:36},
      {ts:Date.now()-7200000,win:false,draw:false,mode:'dom',modeName:'据点争夺',mapName:'港区',k:9,d:8,a:2,scoreText:'180 : 200',ranked:true,rp:-10},
      {ts:Date.now()-9000000,win:true,draw:false,mode:'tdm',modeName:'团队死斗',mapName:'旧城区',k:12,d:3,a:1,scoreText:'40 : 30',ranked:false,rp:0}
    ]; if(G.ensureSeason) G.ensureSeason(); S.season.peakRp=Math.max(S.season.peakRp||0,1860); G.UI.refreshMenu(); })()`); await wait(120);
    const badge2 = J(await ev(`JSON.stringify({txt:(document.querySelector('#btnLadder small')||{}).innerText||'', title:document.getElementById('btnLadder').title})`));
    chk(tag + ' 天梯按钮随存档实时更新为白金 I / 1860 RP / 距钻石 III 还差 140 RP', /白金 I/.test(badge2.txt) && /1860 RP/.test(badge2.title) && /140 RP/.test(badge2.title), badge2);

    await ev(`document.getElementById('btnLadder').click()`); await wait(260);
    const lad = J(await ev(`JSON.stringify((()=>{
      const m=document.getElementById('modal'), mb=document.getElementById('modalBody'), ft=document.getElementById('modalFoot');
      const txt=mb?mb.innerText:'';
      const rows=[...mb.querySelectorAll('.ladRow')];
      return {on:!!(m&&m.classList.contains('on')), title:(document.getElementById('modalTitle')||{}).innerText||'', sub:(document.getElementById('modalSub')||{}).innerText||'',
        hero:!!mb.querySelector('.ladHero'), badge:(mb.querySelector('.ladBadge')||{}).innerText||'', rp:(mb.querySelector('.ladRp')||{}).innerText||'', barW:(mb.querySelector('.ladBar i')||{}).style?.width||'',
        stats:[...mb.querySelectorAll('.ladStat')].map(x=>x.innerText.replace(/\\s+/g,' ').trim()),
        rules:(mb.querySelector('.ladRules')||{}).innerText||'', recent:mb.querySelectorAll('.ladRecentRow').length,
        rowCount:rows.length, meRow:rows.filter(x=>x.classList.contains('me')).length, top3:rows.slice(0,3).map(x=>(x.querySelector('.lpos')||{}).innerText||''),
        hasTian:/天梯榜/.test(txt) && /天梯排名/.test(txt) && /晋级/.test(txt) && /赛季/.test(txt) && /最近天梯战绩/.test(txt),
        foot:[...ft.querySelectorAll('button')].map(x=>x.innerText), noBotWord:!/人机/.test(txt+ft.innerText) };
    })())`));
    chk(tag + ' 天梯面板完整显示：白金 I / 1860 RP 徽章、距下一小段还差 140 RP、进度条、天梯排名 / 排位胜率 / 赛季剩余 4 项数据',
      lad.on && lad.title === '天梯' && /段位天梯/.test(lad.sub) && lad.hero && /白金/.test(lad.badge) && /1860 RP/.test(lad.rp) && /140/.test(lad.rp) && /^7[12]%/.test(lad.barW)
      && lad.stats.length === 4 && /#\d+ \/ 101/.test(lad.stats[1]) && /12 场/.test(lad.stats[2]) && /58\.3%/.test(lad.stats[2]) && /天/.test(lad.stats[3]), lad);
    chk(tag + ' 天梯规则 / 最近排位战绩 2 条（过滤非排位）/ 天梯榜 101 行（你在榜内、前三名高亮）/ 底部三个操作按钮 / 文案无“人机”',
      /胜利 \+22~38 RP/.test(lad.rules) && /大战场 \/ 装甲模式排位奖励 ×2/.test(lad.rules) && /每 500 RP 晋级一小段/.test(lad.rules) && /每 300 RP/.test(lad.rules) && /软重置/.test(lad.rules)
      && lad.recent === 2 && lad.rowCount === 101 && lad.meRow === 1 && lad.top3.join(',') === '1,2,3' && lad.hasTian && lad.noBotWord
      && lad.foot.length === 3 && /开始天梯匹配/.test(lad.foot[0]) && /完整榜单/.test(lad.foot[1]), lad);

    await b.shot(DIR + 't167_ladder_panel_' + (cfg.m ? 'mobile' : 'desktop') + '.png');
    // 点击榜单第一行（非本人）→ 玩家档案，可返回排行榜
    await ev(`(()=>{ const r=[...document.querySelectorAll('#modalBody .ladRow')].find(x=>!x.classList.contains('me')); r.click(); })()`); await wait(220);
    const prof = J(await ev(`JSON.stringify({title:(document.getElementById('modalTitle')||{}).innerText||'', cards:document.querySelectorAll('#modalBody .pfCard').length, txt:document.getElementById('modalBody').innerText})`));
    chk(tag + ' 点击天梯榜玩家行 → 打开个人档案（多格数据）', prof.title === '个人档案' && prof.cards > 10 && /天梯|排位/.test(prof.txt), { title: prof.title, cards: prof.cards });

    // 关闭并重新打开天梯 → 点击「完整榜单」跳排行榜段位榜
    await ev(`G.UI.closeModal(); document.getElementById('btnLadder').click()`); await wait(180);
    await ev(`(()=>{ const bs=[...document.querySelectorAll('#modalFoot button')]; const b=bs.find(x=>/完整榜单/.test(x.innerText)); b.click(); })()`); await wait(220);
    const board = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const act=[...mb.querySelectorAll('.catTab')].filter(x=>x.classList.contains('on')).map(x=>x.innerText); return {title:(document.getElementById('modalTitle')||{}).innerText||'', active:act.join(','), cards:mb.querySelectorAll('.lbGrid .lbCard').length, tabs:mb.querySelectorAll('.catTab').length}; })())`));
    chk(tag + ' 天梯面板「完整榜单」跳转大厅排行榜 · 排位段位榜（3 标签 / 101 卡片 / 当前第 2 标签）', board.title === '大厅排行榜' && board.tabs === 3 && /段位/.test(board.active) && board.cards === 101, board);
    await ev(`G.UI.closeModal()`); await wait(100);

    // 重新打开天梯，点击开始天梯匹配 → 浮层标题/标记/可取消
    await ev(`document.getElementById('btnLadder').click()`); await wait(160);
    await ev(`(()=>{ const bs=[...document.querySelectorAll('#modalFoot button')]; const b=bs.find(x=>/开始天梯匹配/.test(x.innerText)); b.click(); })()`); await wait(260);
    const mm = J(await ev(`JSON.stringify((()=>{ const ov=document.getElementById('mmOv'); return {modalOn:document.getElementById('modal').classList.contains('on'), mmOn:!!(ov&&ov.classList.contains('on')), title:(ov?ov.querySelector('.mmTitle'):{textContent:''}).textContent, tier:(ov?ov.querySelector('.mmTier'):{textContent:''}).textContent, pick:G.UI.mmPick||null, run:G.UI.mmRunning}; })())`));
    chk(tag + ' 「开始天梯匹配」关闭天梯面板并进入天梯匹配浮层（标题「天 梯 赛 · 随 机 匹 配」、ranked+ladder 标记、当前白金 I/1860 RP）', !mm.modalOn && mm.mmOn && /天\s*梯\s*赛/.test(mm.title) && mm.run && mm.pick && mm.pick.ranked === true && mm.pick.ladder === true && /白金 I/.test(mm.tier) && /1860 RP/.test(mm.tier), mm);
    await ev(`document.getElementById('mmCancel').click()`); await wait(180);
    const mm2 = J(await ev(`JSON.stringify({mmOn:!!(document.getElementById('mmOv')&&document.getElementById('mmOv').classList.contains('on')), run:G.UI.mmRunning})`));
    chk(tag + ' 天梯匹配可取消（浮层关闭、mmRunning=false）', !mm2.mmOn && !mm2.run, mm2);

    const sc = await b.shot(DIR + 't167_lobby_ladder_' + (cfg.m ? 'mobile' : 'desktop') + '.png');
    chk(tag + ' 大厅截图已生成', sc !== false, sc);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk(tag + ' 流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}
function lodFilter(o){ return { ids:o.ids, vis:o.vis, inView:o.inView, merged:o.merged, boardsWide:o.boardsWide, rs:o.rs }; }

await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 117 批天梯验收：${pass} 通过 / ${fail} 失败 ==`);
if (fails.length) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
