// 第 125 批（v94.31）验收：
// ① 周常挑战：每周 3 个周常任务（同周确定性），复用每日计数同步累计，奖励 CP / 军需箱 / 双倍卡；跨周刷新
// ② 原每日免费军需箱已在第 184 批（v94.90）删除，本测试保留周常/战绩覆盖并断言免费领取入口不再存在
// ③ 战绩统计面板：生涯总览 / 模式分布 / 武器 TOP3 / 地图胜率 / 最近对局
// ④ 双端（PC / 手机）大厅按钮可见可点、无脚本错误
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1900))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：WEEK_TASK_POOL 共 10 个周常任务模板', /const WEEK_TASK_POOL = \[/.test(HTML) && (HTML.match(/\{ key: 'wk_/g) || []).length === 10);
chk('源码：周常奖励含 CP / 军需箱 / 双倍卡', /wk_wins[^\n]*cp: 200, box: 1/.test(HTML) && /wk_kills[^\n]*cp: 160, tokens: 1/.test(HTML));
chk('源码：大厅新增 btnWeekly 周常挑战 与 btnStats 战绩入口', /id="btnWeekly"/.test(HTML) && /id="btnStats"/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- 运行时：周常逻辑 ----------
    const R = J(await ev(`JSON.stringify((()=>{
      const S = G.S, out = {};
      const w = G.ensureWeekly();
      out.n = w.items.length;
      out.keys = w.items.map(x => x.key);
      out.metrics = w.items.map(x => x.metric);
      // 同周确定性：清空后重算得到同一组任务
      const k1 = w.items.map(x => x.key).join(',');
      w.week = 'W_OLD'; const w2 = G.ensureWeekly();
      out.sameWeekDeterministic = (w2.items.map(x => x.key).join(',') === k1);
      // 每日计数同步到周常计数器
      const before = w2.counters.kills || 0;
      G.addDaily('kills', 3);
      out.syncCounters = ((G.ensureWeekly().counters.kills || 0) - before) === 3;
      return out;
    })())`));
    chk(tag + ' 周常：每周固定 3 个任务', R.n === 3 && R.keys.every(k => /^wk_/.test(k)), R);
    chk(tag + ' 周常：同一周任务组确定性一致', R.sameWeekDeterministic === true, R);
    chk(tag + ' 周常：addDaily 计数同步累加到周常', R.syncCounters === true, R);

    // ---------- 运行时：周常领取 + 跨周刷新 ----------
    const R2 = J(await ev(`JSON.stringify((()=>{
      const S = G.S, out = {};
      const w = G.ensureWeekly();
      const cp0 = S.cp || 0, box0 = S.boxes || 0, tk0 = S.tokens || 0;
      w.items.forEach(it => { it.progress = it.target; });
      const res = w.items.map((it, i) => G.claimWeekly(i));
      out.okAll = res.every(r => r && r.ok);
      out.cpGain = (S.cp || 0) - cp0;
      out.boxGain = (S.boxes || 0) - box0;
      out.tkGain = (S.tokens || 0) - tk0;
      out.expectedCp = w.items.reduce((a, it) => a + (it.cp || 0), 0);
      out.expectedBox = w.items.reduce((a, it) => a + (it.box || 0), 0);
      out.expectedTk = w.items.reduce((a, it) => a + (it.tokens || 0), 0);
      out.claimed = w.items.every(it => it.claimed);
      const again = G.claimWeekly(0);
      out.noDouble = !!(again && again.ok === false);
      // 同周内不会重置已领取状态
      const wSame = G.ensureWeekly();
      out.persistSameWeek = wSame.items.every(it => it.claimed);
      // 模拟跨周：换 week 后生成全新 3 个任务（未领取、进度 0）
      wSame.week = 'W_OLD2'; const wNew = G.ensureWeekly();
      out.newWeekFresh = wNew.items.length === 3 && wNew.items.every(it => !it.claimed && it.progress === 0);
      return out;
    })())`));
    chk(tag + ' 周常：3 个任务均可领取且奖励准确（CP / 军需箱 / 双倍卡）', R2.okAll && R2.claimed && R2.cpGain === R2.expectedCp && R2.boxGain === R2.expectedBox && R2.tkGain === R2.expectedTk && R2.expectedCp > 0, R2);
    chk(tag + ' 周常：重复领取被拒 + 同周保留领取状态 + 跨周刷新新任务', R2.noDouble && R2.persistSameWeek && R2.newWeekFresh, R2);

    // ---------- 每日免费军需箱已删除（第 184 批），运行时仅保留周常/战绩 ----------

    // ---------- UI：大厅按钮 / 周常弹窗 / 战绩弹窗 / 军需箱免费入口已删除 ----------
    await ev(`G.UI.refreshMenu(); true`);
    const UI1 = J(await ev(`JSON.stringify((()=>{
      const out = {};
      const bw = document.getElementById('btnWeekly'), bs = document.getElementById('btnStats');
      out.hasWeekly = !!bw && getComputedStyle(bw).display !== 'none' && bw.offsetWidth > 0;
      out.hasStats = !!bs && getComputedStyle(bs).display !== 'none' && bs.offsetWidth > 0;
      bw.click();
      out.weeklyModal = document.body.innerText.indexOf('周常挑战') >= 0 && document.querySelectorAll('[data-act="claimWeekly"]').length >= 0 && document.querySelectorAll('.taskItem').length === 3;
      G.UI.closeModal();
      bs.click();
      out.statsModal = document.body.innerText.indexOf('战绩统计') >= 0 && document.body.innerText.indexOf('模式分布') >= 0 && document.body.innerText.indexOf('常用武器 TOP3') >= 0 && document.body.innerText.indexOf('地图胜率') >= 0 && document.body.innerText.indexOf('最近对局') >= 0;
      out.statsNoBotWord = document.body.innerText.indexOf('人机') < 0;
      G.UI.closeModal();
      // 军需箱界面：第 184 批已删除每日免费领取入口
      G.UI.openCrate();
      const txt = document.body.innerText;
      out.crateFreeBtn = !!document.querySelector('[data-act="claimDailyCrate"]');
      out.crateFreeText = txt.indexOf('免费军需箱') >= 0 || txt.indexOf('领取免费箱') >= 0 || txt.indexOf('不限时') >= 0 || txt.indexOf('免费 · 剩') >= 0;
      G.UI.closeModal();
      return out;
    })())`));
    chk(tag + ' 大厅：周常挑战 / 战绩 按钮可见', UI1.hasWeekly && UI1.hasStats, UI1);
    chk(tag + ' 周常弹窗：3 个任务条渲染', UI1.weeklyModal === true, UI1);
    chk(tag + ' 战绩弹窗：总览 / 模式分布 / 武器 TOP3 / 地图胜率 / 最近对局 均展示且不含“人机”', UI1.statsModal === true && UI1.statsNoBotWord === true, UI1);
    chk(tag + ' 军需箱弹窗：每日免费领取入口已删除（无领取按钮/免费箱文案）', UI1.crateFreeBtn === false && UI1.crateFreeText === false, UI1);

    await b.shot(DIR + 't173_' + (cfg.m ? 'm' : 'pc') + '.png');
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 125 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
