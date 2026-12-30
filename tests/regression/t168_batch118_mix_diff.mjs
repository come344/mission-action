// 第 118 批（v94.24）：人机混合难度。部署页新增第 5 档「混合」（经验 ×1.2），每个 AI 独立随机新兵/老兵/精英/噩梦并按队伍平衡分配；
// 部署页参战名单不显示任何 AI 难度标签；排位 / 天梯强制关闭混合并沿用内部段位统一强度；双端 0 脚本错误。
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 1900))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：混合难度对象/平衡分配袋/部署页第 5 档「混合」齐全，参战名单 row 模板不输出难度标签',
  /const DIFF_MIX = \{ id: 'mixed', name: '混合'/.test(HTML) && /function mixDiffBag\(n\)/.test(HTML) && /G\.mixDiffBag = mixDiffBag/.test(HTML)
  && /id="diffSelect"/.test(HTML) && /value="4">混合<\/option>/.test(HTML) && !/经验 ×\$\{f\.xp/.test(HTML)
  && /let mixDiff = \(this\.cfg\.diff === 4 && !this\.cfg\.ranked && G\.DIFF_MIX\)/.test(HTML)
  && /const _takeMix = team =>/.test(HTML) && /this\.mixDiff \? choice\(DIFFS\)/.test(HTML)
  && !/class="roster[\s\S]{0,600}skill\.name/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // 打开快速匹配部署页
    await ev(`document.getElementById('btnQuick').click()`); await wait(260);
    const chips = J(await ev(`JSON.stringify((()=>{
      const sel=document.getElementById('diffSelect'); const os=sel?[...sel.options]:[];
      return {screen:G.UI.screen, n:os.length, texts:os.map(x=>x.textContent.trim()), vals:os.map(x=>x.value), on:sel?sel.value:'', tag:'select'};
    })())`));
    chk(tag + ' 部署页难度下拉框 5 档：新兵 / 老兵 / 精英 / 噩梦 / 混合，选项不显示经验倍率', chips.screen === 'deploy' && chips.n === 5 && chips.vals.join(',') === '0,1,2,3,4' && chips.texts.join(',') === '新兵,老兵,精英,噩梦,混合' && !/经验/.test(chips.texts.join('')) && chips.tag === 'select', chips);

    // 选混合 → 标签/名单不暴露单个 AI 难度
    await ev(`(()=>{const s=document.getElementById('diffSelect'); s.value='4'; s.dispatchEvent(new Event('change',{bubbles:true}));})()`); await wait(180);
    const dep = J(await ev(`JSON.stringify((()=>{
      const ally=document.getElementById('dpTeamsAlly'), foe=document.getElementById('dpTeamsFoe');
      const txt=(ally.innerText+'\\n'+foe.innerText), rows=ally.querySelectorAll('.roster').length+foe.querySelectorAll('.roster').length;
      const sel=document.getElementById('diffSelect');
      return {diff:G.UI.deploy.diff, on:sel?sel.value:'', tag:document.getElementById('dpDiffTag').innerText, rows, txt,
        leak:/新兵|老兵|精英|噩梦|BOT\\s*(I|II|III|IV)/.test(txt), ally:(ally.innerText||''), foe:(foe.innerText||'')};
    })())`));
    chk(tag + ' 选「混合」：部署页难度标签显示「混合难度」，下拉框选中第 5 档，参战名单 8 人不出现任何新兵/老兵/精英/噩梦/BOT 标签',
      dep.diff === 4 && dep.on === '4' && dep.tag === '混合难度' && dep.rows === 8 && !dep.leak, dep);
    await b.shot(DIR + 't168_mix_deploy_' + (cfg.m ? 'mobile' : 'desktop') + '.png');

    // 返回大厅 → 直接开局（混合 4v4）
    await ev(`document.getElementById('btnDeployBack').click()`); await wait(140);
    const mix = J(await ev(`JSON.stringify((()=>{
      const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:4,ranked:false,training:true});
      const bots=(g.actors||[]).filter(a=>a.isBot), a=bots.filter(x=>x.team===0), f=bots.filter(x=>x.team===1);
      const ids=x=>x.map(b=>b.skill&&b.skill.id), uniq=x=>[...new Set(x)];
      const all=ids(bots), valid=['recruit','regular','veteran','nightmare'];
      const out={started:g.state==='battle', mix:g.mixDiff, diffName:g.diff.name, xp:g.diff.xp, diffIdx:g.diffIdx, bots:bots.length,
        allIds:all, uniques:uniq(all), allyIds:ids(a), foeIds:ids(f), allyUniq:uniq(ids(a)), foeUniq:uniq(ids(f)),
        valid:all.every(x=>valid.includes(x)), eachHas:uniq(all).length>=3 && uniq(ids(a)).length>=2 && uniq(ids(f)).length>=2};
      g.quitBattle(true); out.exit=g.state; return out;
    })())`));
    chk(tag + ' 混合难度开局：mixDiff=true / 名称混合 / 经验 ×1.2；7 名 AI 每人独立难度，全队至少 3 档、我方与敌方各自至少 2 档，全部为合法难度',
      mix.started && mix.mix && mix.diffName === '混合' && mix.xp === 1.2 && mix.bots === 7 && mix.valid && mix.eachHas && mix.exit === 'menu', mix);

    // 分配袋统计：数量正确且覆盖多档
    const bag = J(await ev(`JSON.stringify((()=>{ const b=G.mixDiffBag(7), all=G.mixDiffBag(15); const cnt=a=>{const o={};a.forEach(x=>o[x.id]=(o[x.id]||0)+1);return o;}; return {b7:b.length,c7:cnt(b),b15:all.length,c15:cnt(all)}; })())`));
    chk(tag + ' 平衡分配袋：7 人 = 7 个且覆盖 4 档（2/2/2/1），15 人 = 15 个且四档齐全', bag.b7 === 7 && Object.keys(bag.c7).length === 4 && bag.b15 === 15 && Object.keys(bag.c15).length === 4, bag);

    // 排位强制关闭混合（避免部署页选择残留/被误用）
    const ranked = J(await ev(`JSON.stringify((()=>{
      const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:4,ranked:true,training:true});
      const bots=(g.actors||[]).filter(a=>a.isBot&&a.team===1), ids=[...new Set(bots.map(x=>x.skill&&x.skill.id))];
      const out={mix:g.mixDiff, diffName:g.diff.name, diffId:g.diff.id, diffIdx:g.diffIdx, enemyIds:ids, expect:['recruit','regular','veteran','nightmare'][g.diffIdx]}; g.quitBattle(true); return out;
    })())`));
    chk(tag + ' 排位/天梯强制关闭混合：mixDiff=false、名称为内部段位强度、全部敌方同档统一强度', ranked.mix === false && ranked.diffId !== 'mixed' && ranked.enemyIds.length === 1 && ranked.enemyIds[0] === ranked.expect, ranked);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk(tag + ' 流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 118 批混合难度验收：${pass} 通过 / ${fail} 失败 ==`);
if (fails.length) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
