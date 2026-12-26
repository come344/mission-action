// 第 51 批验收：游戏内战况「延迟」说明文字已删除（不暴露动态数值机制），延迟列与实时刷新仍正常（桌面 + 手机横屏）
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
  await p.nav(url);
  for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
  await p.ev(`G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:true})`);
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  await p.wait(650);
  await p.ev(`G.UI.showBoard(true)`); await p.wait(250);
  const b = J(await p.ev(`JSON.stringify((()=>{ const ov=document.getElementById('boardOv'); const txt=ov.innerText; const pings=[...ov.querySelectorAll('.pingCell')].map(x=>x.innerText); const heads=[...ov.querySelectorAll('thead th')].map(x=>x.innerText); const th=ov.querySelector('thead th:last-child'); return {on:getComputedStyle(ov).display==='flex',txt,hasFoot:!!ov.querySelector('.boardFoot'),pings,heads,lastHead:th?th.innerText:'',rows:ov.querySelectorAll('tbody tr').length,expose:/实时动态|动态数值|刷新一次|每\\s*0\\.9\\s*秒|网络延迟|模拟|假延迟|随机生成|人机|松开立即关闭|不暂停|长按 Tab|按住「战况」/.test(txt)}; })())`));
  chk(tag + ' 战况浮层正常显示，延迟列与每行 ms 数值保留（不删列，只删说明）', b.on && b.rows > 4 && b.lastHead === '延迟' && b.pings.length === b.rows && b.pings.every(x => /^\d+ ms$/.test(x)), { on: b.on, rows: b.rows, pings: b.pings.slice(0, 4), heads: b.heads });
  chk(tag + ' 延迟说明与战况操作提示文字已彻底删除（无 boardFoot，无“实时动态 / 网络延迟 / 松开立即关闭 / 不暂停”等文字）', !b.hasFoot && !b.expose && !/延迟为|展示所有|刷新/.test(b.txt), { hasFoot: b.hasFoot, expose: b.expose, txt: b.txt.slice(0, 260) });
  // 等 1 秒：延迟仍在后台刷新（数值变化），但没有任何说明文字冒出来
  await p.wait(1100);
  const b2 = J(await p.ev(`JSON.stringify((()=>{ const ov=document.getElementById('boardOv'); const pings=[...ov.querySelectorAll('.pingCell')].map(x=>x.innerText); return {pings,hasFoot:!!ov.querySelector('.boardFoot'),txt:ov.innerText}; })())`));
  chk(tag + ' 延迟数值每 0.9 秒动态刷新仍生效（数字变化），说明文字不会重新出现', b2.pings.join(',') !== b.pings.join(',') && !b2.hasFoot && !/实时动态|刷新一次|网络延迟|模拟/.test(b2.txt), { before: b.pings.slice(0, 4), after: b2.pings.slice(0, 4), hasFoot: b2.hasFoot });
  // 释放后关闭、再按战况仍无说明文字
  await p.ev(`G.UI.hideBoard(); G.UI.showBoard(true)`); await p.wait(220);
  const b3 = J(await p.ev(`JSON.stringify({on:getComputedStyle(document.getElementById('boardOv')).display==='flex',hasFoot:!!document.querySelector('#boardOv .boardFoot'),txt:document.getElementById('boardOv').innerText})`));
  chk(tag + ' 松开再按住战况：面板正常重绘、仍无任何延迟说明文字', b3.on && !b3.hasFoot && !/实时动态|动态数值|刷新一次|网络延迟|模拟|假延迟/.test(b3.txt), { on: b3.on, hasFoot: b3.hasFoot });
  chk(tag + ' 全程无 JS 报错', p.errors.length === 0, p.errors);
  await p.close();
}
await run('pc', { width: 1280, height: 640 });
await run('mobile', { width: 844, height: 390, mobile: true });
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL` + (fails.length ? ' :: ' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);
