// 第 67 批验收：生存模式战况只显示玩家与队友，不显示敌方名字；其他模式记分板保持完整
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
const waitPlaying = async p => { for (let i = 0; i < 200; i++) { if (await p.ev("G.Game.subState==='playing'")) return true; await p.wait(100); } return false; };
const readBoard = async p => J(await p.ev(`JSON.stringify((()=>{ const ov=document.getElementById('boardOv'); return { on:ov.classList.contains('on'), rows:[...ov.querySelectorAll('tbody tr')].map(tr=>({cells:[...tr.querySelectorAll('td')].map(td=>td.innerText), cls:tr.className})), names:(G.Game.actors||[]).filter(a=>!a.isPlayer).map(a=>a.name), player:G.S.name, ally:G.Game.survAlly?G.Game.survAlly.name:null, allyAlive:G.Game.survAlly?G.Game.survAlly.alive:null, enemyN:(G.Game.actors||[]).filter(a=>a.team===1).length, allN:(G.Game.actors||[]).length, hasEnemyWord:/敌方/.test(ov.innerText), aliveEnemyNames:(G.Game.actors||[]).filter(a=>a.team===1).map(a=>a.name) }; })())`));

async function run(tag, opts) {
  console.log('==== ' + tag + ' ====');
  const p = await launch(opts);
  try {
    await p.nav(url);
    for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
    await p.ev(`G.Game.startBattle({mode:'surv',mapId:'desert',diff:1,ranked:false})`);
    const okPlay = await waitPlaying(p);
    chk(tag + ' 生存模式进入战斗', okPlay);
    // 等待第一波敌人实际生成，确保不是空名单假通过
    for (let i = 0; i < 120; i++) { if (await p.ev(`(G.Game.actors||[]).some(a=>a.team===1)`)) break; await p.wait(100); }
    await p.ev(`G.UI.showBoard(true)`); await p.wait(250);
    const b = await readBoard(p);
    chk(tag + ' 生存模式战况已弹出且有实际敌方单位', b.on && b.enemyN > 0, { on: b.on, enemyN: b.enemyN });
    chk(tag + ' 生存模式战况仅有 2 行：玩家本人 + 队友', b.rows.length === 2 && b.rows.some(r => r.cells[1].startsWith(b.player)) && b.ally && b.rows.some(r => r.cells[1].startsWith(b.ally)), { rows: b.rows, player: b.player, ally: b.ally });
    chk(tag + ' 生存模式战况阵营列显示「你」「队友」，无「敌方」', b.rows.filter(r => r.cells[0] === '你').length === 1 && b.rows.filter(r => r.cells[0] === '队友').length === 1 && !b.hasEnemyWord, { rows: b.rows });
    chk(tag + ' 生存模式战况不含任何敌方名字（非空敌方名逐项排除）', b.enemyN > 0 && b.aliveEnemyNames.every(n => !b.rows.some(r => r.cells[1].includes(n))), { enemyN: b.enemyN, aliveEnemyNames: b.aliveEnemyNames.slice(0, 5), rows: b.rows.map(r => r.cells[1]) });
    // 延迟刷新 1 个周期后仍只保留玩家与队友
    await p.wait(1150);
    const b2 = await readBoard(p);
    chk(tag + ' 延迟自动刷新后仍保持玩家 + 队友两行且无敌方名字', b2.on && b2.rows.length === 2 && b2.aliveEnemyNames.every(n => !b2.rows.some(r => r.cells[1].includes(n))), { rows: b2.rows.length, on: b2.on });
    // 队友阵亡时仍保留在列表中，便于查看队友数据
    await p.ev(`(()=>{ if(G.Game.survAlly) G.Game.survAlly.alive=false; G.UI.renderBoard(); })()`); await p.wait(120);
    const b3 = await readBoard(p);
    chk(tag + ' 队友阵亡后战况仍显示队友资料行（仅过滤敌方）', b3.on && b3.rows.length === 2 && b3.rows.some(r => r.cells[0] === '队友'), b3.rows);
    await p.ev(`G.UI.hideBoard()`);
    // 对比：非生存模式仍显示完整记分板（含敌方）
    await p.ev(`G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false})`);
    await waitPlaying(p); await p.wait(200);
    await p.ev(`G.UI.showBoard(true)`); await p.wait(250);
    const t = await readBoard(p);
    chk(tag + ' 团队死斗等其他模式战况仍显示完整列表和「敌方」', t.on && t.rows.length === t.allN && t.rows.length > 2 && t.rows.some(r => r.cells[0] === '敌方'), { rows: t.rows.length, allN: t.allN, tags: t.rows.map(r => r.cells[0]) });
    chk(tag + ' 全程无脚本错误', p.errors.length === 0, p.errors.slice(0, 3));
  } finally { await p.close(); }
}
await run('pc', { width: 1280, height: 680 });
await run('mobile', { width: 844, height: 390, mobile: true });
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL` + (fails.length ? ' :: ' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);