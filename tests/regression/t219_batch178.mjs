// 第 178 批（v94.84）：修复已完成成就反复弹窗 —— achSeen 已确认去重 + 队列展示即落盘 + 云存档合并过滤陈旧通知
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

chk('源码：新增 achSeen 已确认集合与队列清理；自动弹窗展示前过滤已展示/非已完成项并立即 persist；成就面板打开标记已确认',
  /achNew: \[\], achQueue: \[\], achSeen: \{\}/.test(HTML)
  && /const valid = S\.achQueue\.filter\(id => !!S\.ach\[id\] && !S\.achSeen\[id\] && ACHS\.some\(a => a\.id === id\)\);/.test(HTML)
  && /ids\.forEach\(id => \{ S\.achSeen\[id\] = 1; \}\);/.test(HTML)
  && /S\.achNew\.forEach\(id => \{ S\.achSeen\[id\] = 1; \}\);/.test(HTML)
  && /if \(Array\.isArray\(s\.achQueue\)\) s\.achQueue = s\.achQueue\.filter\(id => !!s\.ach\[id\] && !s\.achSeen\[id\]\);/.test(HTML));
chk('源码：mergeSaves 合并 achSeen 并过滤 achNew / achQueue，陈旧通知不再因双端合并复活',
  /out\.achSeen = \{\};/.test(HTML)
  && /\['achNew', 'achQueue'\]\.forEach\(k => \{/.test(HTML)
  && /return !!\(out\.ach && out\.ach\[id\]\) && !out\.achSeen\[id\];/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // ① 首次展示：完成成就写入队列 → 弹窗一次 → 立即落盘 seen/清队列/清红点
  const first = J(await ev(`(async()=>{
    const S=G.S; G.UI.closeModal && G.UI.closeModal();
    const a=G.ACHS[0]; S.ach={}; S.achSeen={}; S.achNew=[]; S.achQueue=[]; S.ach[a.id]=true; S.achNew=[a.id]; S.achQueue=[a.id]; G.persist();
    G.UI._autoPopups(); await new Promise(r=>setTimeout(r,60));
    const m=document.getElementById('modal'), body=(document.getElementById('modalBody')||{}).innerText||'';
    const raw=JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}');
    return JSON.stringify({ id:a.id, name:a.name, open:!!(m&&m.offsetParent!==null), title:(document.getElementById('modalTitle')||{}).textContent||'', bodyHas:body.includes(a.name),
      q:S.achQueue.length, newHas:S.achNew.includes(a.id), seen:S.achSeen[a.id]===1, rawQ:(raw.achQueue||[]).length, rawSeen:!!(raw.achSeen&&raw.achSeen[a.id]), rawNew:(raw.achNew||[]).includes(a.id) });
  })()`));
  chk('首次成就弹窗正常展示一次；展示瞬间写入 achSeen、移除队列与 achNew 并落盘（刷新后不会再弹）',
    first.open && /成就/.test(first.title) && first.bodyHas && first.q === 0 && !first.newHas && first.seen && first.rawQ === 0 && first.rawSeen && !first.rawNew, first);
  await b.shot(DIR + 't219_ach_popup_once_pc.png');

  // ② 关闭后同会话不再重弹
  const afterClose = J(await ev(`(async()=>{
    G.UI.closeModal(); await new Promise(r=>setTimeout(r,650));
    const closed=!document.getElementById('modal').offsetParent;
    G.UI._autoPopups(); await new Promise(r=>setTimeout(r,120));
    const m=document.getElementById('modal');
    return JSON.stringify({ closed, reOpen:!!(m&&m.offsetParent!==null), q:G.S.achQueue.length });
  })()`));
  chk('点击收下/关闭后等待自动队列刷新，本会话不再重新弹出同一成就', afterClose.closed && !afterClose.reOpen && afterClose.q === 0, afterClose);

  // ③ 刷新页面（模拟重新进入大厅）：不再弹窗
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  const reload = J(await ev(`(async()=>{
    await new Promise(r=>setTimeout(r,450)); G.UI._autoPopups(); await new Promise(r=>setTimeout(r,120));
    const m=document.getElementById('modal'); const S=G.S;
    return JSON.stringify({ open:!!(m&&m.offsetParent!==null), title:(document.getElementById('modalTitle')||{}).textContent||'', q:S.achQueue.length, seen:!!(S.achSeen&&S.achSeen[${JSON.stringify(first.id)}]), newHas:(S.achNew||[]).includes(${JSON.stringify(first.id)}), badge:(document.getElementById('achBadge')||{}).textContent||'' });
  })()`));
  chk('刷新重进大厅后同一已完成成就不再自动弹窗；achSeen 保留、队列与 achNew 为空', !reload.open && reload.q === 0 && reload.seen && !reload.newHas && !/新 /.test(reload.badge), reload);

  // ④ 陈旧队列/旧档兼容：已 seen 的已完成成就即使残留队列也不弹；未 seen 的未完成项清理
  const stale = J(await ev(`(async()=>{
    const S=G.S; const a=G.ACHS[0]; G.UI.closeModal && G.UI.closeModal();
    S.ach[a.id]=true; S.achSeen[a.id]=1; S.achQueue=[a.id,'not_an_ach']; S.achNew=[]; G.persist(); localStorage.setItem('cod_op_save_v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}'),{achQueue:[a.id,'not_an_ach']})));
    G.UI._autoPopups(); await new Promise(r=>setTimeout(r,100));
    const m=document.getElementById('modal');
    return JSON.stringify({ open:!!(m&&m.offsetParent!==null), q:S.achQueue.length });
  })()`));
  chk('残留陈旧队列（已展示已完成项 / 非法 ID）会被自动清理且不弹窗', !stale.open && stale.q === 0, stale);

  // ⑤ 云存档合并：陈旧通知被过滤，未展示的新成就不丢失
  const merge = J(await ev(`JSON.stringify((()=>{
    const x=G.ACHS[0].id, y=G.ACHS[1].id;
    const m1=G.Acc.mergeSaves({ach:{[x]:true},achSeen:{[x]:1},achNew:[],achQueue:[]},{ach:{[x]:true},achNew:[x],achQueue:[x]});
    const m2=G.Acc.mergeSaves({ach:{[y]:true},achNew:[y],achQueue:[y]},{ach:{}});
    return { seen:m1.achSeen&&m1.achSeen[x]===1, q1:m1.achQueue||[], n1:m1.achNew||[], q2:m2.achQueue||[], n2:m2.achNew||[], seen2:!!(m2.achSeen&&m2.achSeen[y]), y };
  })())`));
  chk('mergeSaves：一端已确认（achSeen）时不再并集复活陈旧 achQueue/achNew；另一端新解锁未展示的成就仍保留队列与红点',
    merge.seen && merge.q1.length === 0 && merge.n1.length === 0 && merge.q2.includes(merge.y) && merge.n2.includes(merge.y) && !merge.seen2, merge);

  // ⑥ 打开成就面板：清除新成就红点并写入 achSeen，之后不会补弹
  const panel = J(await ev(`JSON.stringify((()=>{
    const S=G.S, y=G.ACHS[1].id; G.UI.closeModal && G.UI.closeModal();
    S.ach={}; S.achSeen={}; S.achNew=[y]; S.achQueue=[y]; S.ach[y]=true; G.persist();
    G.UI.openAch(); G.UI.closeModal();
    const m=document.getElementById('modal');
    G.UI._autoPopups();
    return { newLen:S.achNew.length, seen:S.achSeen[y]===1, q:S.achQueue.length, open:!!(m&&m.offsetParent!==null) };
  })())`));
  chk('打开成就面板即记录已确认：清空红点且排队中的成就提示不再补弹', panel.newLen === 0 && panel.seen && panel.q === 0 && !panel.open, panel);

  chk('全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
