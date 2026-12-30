// 第 125 批（v94.31）验收：
// ① 周常挑战：每周 3 个周常任务（同周确定性），复用每日计数同步累计，奖励 CP / 军需箱 / 双倍卡；跨周刷新
// ② 每日免费军需箱：每天 1 次，领取 +1 军需箱，同日不可重复，跨日（0 点）刷新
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
chk('源码：每日免费军需箱接口与按钮', /G\.dailyFreeCrateInfo = function/.test(HTML) && /G\.claimDailyFreeCrate = function/.test(HTML) && /data-act="claimDailyCrate"/.test(HTML));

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

    // ---------- 运行时：每日免费军需箱 ----------
    const R3 = J(await ev(`JSON.stringify((()=>{
      const S = G.S, out = {};
      S.freeCrateDate = ''; S.boxes = 0;
      const base = new Date(2026, 11, 30, 10, 0, 0).getTime();
      out.infoBefore = G.dailyFreeCrateInfo(base);
      const r1 = G.claimDailyFreeCrate(base);
      out.r1 = r1; out.boxesAfter = S.boxes;
      const r2 = G.claimDailyFreeCrate(base + 3600000);
      out.r2 = r2;
      out.infoSameDay = G.dailyFreeCrateInfo(base + 3600000);
      // 跨日（次日 0:05）刷新可再领
      const nextDay = new Date(2026, 11, 31, 0, 5, 0).getTime();
      out.infoNextDay = G.dailyFreeCrateInfo(nextDay);
      const r3 = G.claimDailyFreeCrate(nextDay);
      out.r3 = r3; out.boxesFinal = S.boxes;
      // 恢复今日真实状态供 UI 测试
      S.freeCrateDate = ''; S.boxes = 1; G.persist();
      return out;
    })())`));
    chk(tag + ' 免费箱：当天未领时 claimed=false 且有倒计时', R3.infoBefore && R3.infoBefore.claimed === false && R3.infoBefore.msLeft > 0, R3.infoBefore);
    chk(tag + ' 免费箱：领取成功 +1 军需箱', R3.r1 && R3.r1.ok === true && R3.boxesAfter === 1, R3);
    chk(tag + ' 免费箱：同日重复领取被拒', R3.r2 && R3.r2.ok === false && R3.infoSameDay.claimed === true, R3);
    chk(tag + ' 免费箱：跨日 0 点后刷新可再领', R3.infoNextDay.claimed === false && R3.r3 && R3.r3.ok === true && R3.boxesFinal === 2, R3);

    // ---------- UI：大厅按钮 / 周常弹窗 / 战绩弹窗 / 军需箱免费领取 ----------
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
      // 军需箱界面：存在每日免费领取按钮 + 文案
      G.UI.openCrate();
      const txt = document.body.innerText;
      out.crateFreeBtn = !!document.querySelector('[data-act="claimDailyCrate"]');
      out.crateFreeText = txt.indexOf('每日免费军需箱') >= 0;
      const boxBefore = G.S.boxes || 0;
      const btn = document.querySelector('[data-act="claimDailyCrate"]');
      out.btnEnabled = !!btn && !btn.disabled;
      if (btn && !btn.disabled) btn.click();
      out.boxAfter = G.S.boxes || 0; out.boxBefore = boxBefore;
      // 领取后按钮变已领取/disabled
      const btn2 = document.querySelector('[data-act="claimDailyCrate"]');
      out.afterDisabled = !!btn2 && !!btn2.disabled;
      G.UI.closeModal();
      return out;
    })())`));
    chk(tag + ' 大厅：周常挑战 / 战绩 按钮可见', UI1.hasWeekly && UI1.hasStats, UI1);
    chk(tag + ' 周常弹窗：3 个任务条渲染', UI1.weeklyModal === true, UI1);
    chk(tag + ' 战绩弹窗：总览 / 模式分布 / 武器 TOP3 / 地图胜率 / 最近对局 均展示且不含“人机”', UI1.statsModal === true && UI1.statsNoBotWord === true, UI1);
    chk(tag + ' 军需箱弹窗：每日免费军需箱按钮存在且可领取 → 军需箱 +1 → 变为已领取', UI1.crateFreeBtn && UI1.crateFreeText && UI1.btnEnabled && UI1.boxAfter === UI1.boxBefore + 1 && UI1.afterDisabled === true, UI1);

    await b.shot(DIR + 't173_' + (cfg.m ? 'm' : 'pc') + '.png');
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 125 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
