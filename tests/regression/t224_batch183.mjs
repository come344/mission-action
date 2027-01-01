// 第 183 批（v94.89）：装甲模式改为两阵营 12 人 6v6（蓝隼 6 含玩家 / 赤焰 6）
// ① MODES.armor 文案 / 部署页 / 排位匹配文案全部 12 人 6v6，不再出现沙暴第三方；
// ② 实战 12 人（6v6）、无 team2 角色与 team2 载具，10 辆载具按蓝/红两方归属且两方都有可用载具；
// ③ 顶部比分条仅显示蓝隼 / 赤焰两组（沙暴组隐藏），HUD 目标显示 12 人 6v6 与目标 60 杀；计分/回放/结算只按两方；
// ④ 大战场三方 24 人保持不受影响。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 2200))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：装甲比分条两阵营样式（.armor2 隐藏 .w2）已写入', /#warBar\.armor2 \.w2\{display:none\}/.test(HTML));
chk('源码：装甲模式不再生成沙暴第三方名单（rollRoster 无 armor 5 人 third）', !/if \(cfg\.mode === 'armor'\) for \(let i = 0; i < 5; i\+\+\) third\.push/.test(HTML));
chk('源码：装甲结算比分为蓝隼:赤焰两方（不含沙暴）', /scoreText = mode === 'armor' \? \('蓝隼 ' \+ sc\[0\] \+ ' : 赤焰 ' \+ sc\[1\]\)/.test(HTML));
chk('源码：装甲部署页敌方人数文案 6（赤焰 6）', /d\.mode === 'armor' \? '6（赤焰 6）'/.test(HTML));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动进入大厅无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 模式数据 + 部署页 ----------
    const dp = JSON.parse(await ev(`JSON.stringify((()=>{
      const m = G.MMAP.armor;
      G.UI.openDeploy('armor', {});
      const ally = (document.getElementById('allyCount') || {}).textContent;
      const foeCount = (document.getElementById('foeCount') || {}).textContent;
      const allyRows = document.querySelectorAll('#dpTeamsAlly .roster').length;
      const foeRows = document.querySelectorAll('#dpTeamsFoe .roster').length;
      const foeTxt = (document.getElementById('dpTeamsFoe') || {}).textContent || '';
      const chip = [...document.querySelectorAll('#modeChips .chip')].filter(x => x.dataset.mode === 'armor').map(x => x.textContent)[0] || '';
      return { team: m.team, target: m.target, desc: m.desc || '', ally, foeCount, allyRows, foeRows, foeTxt, chip };
    })())`));
    chk(tag + ' 装甲模式数据：每方 6 人 / 12 人 6v6 两阵营（desc 无沙暴与 16 人）',
      dp.team === 6 && dp.target === 60 && /12 人/.test(dp.desc) && /6v6/.test(dp.desc) && /赤焰（6 人）/.test(dp.desc) && !/沙暴/.test(dp.desc) && !/16 人/.test(dp.desc), dp);
    chk(tag + ' 部署页：我方 6（玩家+5 AI）/ 敌方 6（赤焰 6，无沙暴名单），模式芯片含 12 人',
      dp.ally === '6' && dp.allyRows === 6 && dp.foeRows === 6 && /赤焰 6/.test(dp.foeCount) && !/沙暴/.test(dp.foeCount) && !/沙暴/.test(dp.foeTxt) && /12 人/.test(dp.chip), dp);

    // ---------- ②③ 开战：人数 / 载具归属 / HUD / 计分 ----------
    await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'armor',mapId:'armorfield',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.time=95; return 1; })()`);
    await wait(800);
    const bt = JSON.parse(await ev(`JSON.stringify((()=>{
      const g=G.Game, p=g.player, teams={};
      g.actors.forEach(a=>{ teams[a.team]=(teams[a.team]||0)+1; });
      const vehTeams={}; (g.vehicles||[]).forEach(v=>{ vehTeams[v.team]=(vehTeams[v.team]||0)+1; });
      const q=x=>document.querySelector(x);
      const w2=getComputedStyle(q('#wb2').parentNode), w0=getComputedStyle(q('#wb0').parentNode), w1=getComputedStyle(q('#wb1').parentNode);
      const wbEl=q('#warBar');
      const st={ on:wbEl.classList.contains('on'), armor2:wbEl.classList.contains('armor2'), w2disp:w2.display, w0disp:w0.display, w1disp:w1.display,
        wb0:q('#wb0').textContent, wb1:q('#wb1').textContent, wba0:q('#wba0').textContent, wba1:q('#wba1').textContent,
        obj:q('#hudObj').textContent, groups:document.querySelectorAll('#warBar .wb').length };
      // 两方计分：即使 warScores[2] 残留旧值，装甲 HUD / 回放 / hudObj 也只认蓝隼 vs 赤焰
      const old = g.ms.warScores ? g.ms.warScores.slice() : [0,0,0];
      g.ms.warScores=[7,5,0]; G.UI.frameHud(0);
      const s1={ wb0:q('#wb0').textContent, wb1:q('#wb1').textContent, wb2:q('#wb2').textContent, hudB:g.getHudScore().b, snap:g.replayScoreSnapshot() };
      g.ms.warScores=[3,9,50];
      const s2={ hudB:g.getHudScore().b, snap:g.replayScoreSnapshot() };
      g.ms.warScores=old; G.UI.frameHud(0);
      return { actors:g.actors.length, teams, enemies:g.actors.filter(a=>g.isEnemy(p,a)).length, allies:g.actors.filter(a=>a!==p&&a.team===0).length,
        playerTeam:p.team, teamVals:[...new Set(g.actors.map(a=>a.team))].sort(),
        spawn2:(g.ms.warSpawns&&g.ms.warSpawns[2]||[]).length,
        veh:(g.vehicles||[]).length, vehTeams, st, s1, s2 };
    })())`));
    chk(tag + ' 装甲模式实际开局 12 人两阵营 6v6（蓝隼 6 / 赤焰 6；6 敌人 / 5 队友 / 无 team2）',
      bt.actors === 12 && bt.teams[0] === 6 && bt.teams[1] === 6 && !bt.teams[2] && bt.enemies === 6 && bt.allies === 5 && bt.playerTeam === 0 && bt.teamVals.join(',') === '0,1' && bt.spawn2 === 0, bt);
    chk(tag + ' 装甲 10 辆载具全部归属两方（无 team2 载具，蓝隼与赤焰都有可用载具）',
      bt.veh === 10 && !bt.vehTeams[2] && bt.vehTeams[0] > 0 && bt.vehTeams[1] > 0 && (bt.vehTeams[0] + bt.vehTeams[1] + (bt.vehTeams[-1] || 0)) === 10, bt.vehTeams);
    chk(tag + ' 顶部比分条：armor2 生效，蓝隼/赤焰两组可见，沙暴 .w2 隐藏（DOM 仍保持 3 组结构）',
      bt.st.on && bt.st.armor2 && bt.st.groups === 3 && bt.st.w2disp === 'none' && bt.st.w0disp !== 'none' && bt.st.w1disp !== 'none', bt.st);
    chk(tag + ' 双方比分条显示 6v6 存活人数，HUD 目标写明 12 人 6v6 与目标 60 杀',
      /6v6/.test(bt.st.wba0) && /存活 6\/6/.test(bt.st.wba0) && /6v6/.test(bt.st.wba1) && /存活 6\/6/.test(bt.st.wba1) && /12 人 6v6/.test(bt.st.obj) && /目标 60 杀/.test(bt.st.obj), bt.st);
    chk(tag + ' 两方计分：HUD 只显示蓝隼/赤焰比分，hudObj 与回放快照忽略残留第三方分数',
      bt.s1.wb0 === '7' && bt.s1.wb1 === '5' && bt.s1.hudB === 5 && bt.s1.snap[0] === 7 && bt.s1.snap[1] === 5 && bt.s2.hudB === 9 && bt.s2.snap[0] === 3 && bt.s2.snap[1] === 9, { s1: bt.s1, s2: bt.s2 });

    if (!cfg.m) {
      // ---------- 全部 12 张装甲图停机坪归属检查（按两方划分：无 team2，蓝/红两方均至少 1 处） ----------
      const pads = JSON.parse(await ev(`JSON.stringify((()=>{
        const out={maps:0,bad:[]};
        const padTeam=pt=>(pt.x<-30&&Math.abs(pt.z)<36)?0:((pt.x>30&&Math.abs(pt.z)<36)?1:((pt.z>50&&Math.abs(pt.x)<30)?(pt.x<0?0:1):-1));
        for(const id of G.ARMOR_MAPS){
          const m=G.buildMap(id); const c={0:0,1:0,'-1':0};
          for(const pt of (m.vehPads||[])){ const t=padTeam(pt); if(t===0||t===1) c[t]++; else c['-1']++; }
          out.maps++;
          if((m.vehPads||[]).length!==10||c[0]<1||c[1]<1) out.bad.push({id,pads:(m.vehPads||[]).length,c});
          try{ if(G.disposeMapGroup&&m.group) G.disposeMapGroup(m.group); }catch(e){}
        }
        return out;
      })())`));
      chk('全部 12 张装甲图 10 处停机坪均按蓝隼/赤焰两方划分（两方各有可用载具，无 team2 第三方载具）', pads.maps === 12 && pads.bad.length === 0, pads);

      // ---------- ④ 大战场保持三方 24 人（8/8/8），比分条仍显示三组 ----------
      await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'war',mapId:'island',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.time=95; return 1; })()`);
      await wait(800);
      const wr = JSON.parse(await ev(`JSON.stringify((()=>{
        const g=G.Game, teams={}; g.actors.forEach(a=>{ teams[a.team]=(teams[a.team]||0)+1; });
        const wbEl=document.getElementById('warBar');
        return { actors:g.actors.length, teams, armor2:wbEl.classList.contains('armor2'), w2disp:getComputedStyle(document.getElementById('wb2').parentNode).display,
          wba2:document.getElementById('wba2').textContent, obj:g.getHudScore().obj };
      })())`));
      chk('大战场保持三方 24 人（蓝隼 8 / 赤焰 8 / 沙暴 8），比分条三组可见且非 armor2',
        wr.actors === 24 && wr.teams[0] === 8 && wr.teams[1] === 8 && wr.teams[2] === 8 && !wr.armor2 && wr.w2disp !== 'none' && /占/.test(wr.wba2) && /三方混战/.test(wr.obj), wr);
    }
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push('exception:' + e.message);
  } finally { await b.close(); }
}
console.log(`\n== 第 183 批（装甲模式 12 人 6v6）结果：${pass}/${fail} ==`);
if (fail) { console.log('FAILS:', fails); process.exit(1); }
