// 第 174 批（v94.80）原为「不限时免费军需箱」；第 184 批（v94.90）已按用户要求删除免费军需，本文件同步改为删除回归：
// 源码/运行时均无 dailyFreeCrateInfo / claimDailyFreeCrate / 领取入口，旧档 freeCrateDate 清理，常规库存军需箱与 CP 开启保留可用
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

chk('源码：免费军需接口与入口已彻底删除（无 dailyFreeCrateInfo / claimDailyFreeCrate / claimDailyCrate / 免费军需箱 / 领取免费箱）',
  !/G\.dailyFreeCrateInfo/.test(HTML) && !/G\.claimDailyFreeCrate/.test(HTML) && !/claimDailyCrate/.test(HTML) && !/doClaimDailyCrate/.test(HTML)
  && !/免费军需/.test(HTML) && !/领取免费箱/.test(HTML) && !/免费箱不限时/.test(HTML) && !/暂无免费箱/.test(HTML) && !/freeCrateDate: ''/.test(HTML));
chk('源码：旧档 freeCrateDate 清理逻辑保留；军需箱弹窗保留「开启军需箱 / 暂无库存 / CP 开启」且无免费领取条',
  /delete s\.freeCrateDate/.test(HTML) && /'freeCrateDate' in s/.test(HTML)
  && /我的军需箱/.test(HTML) && /开启军需箱/.test(HTML) && /暂无库存/.test(HTML)
  && !/data-act="claimDailyCrate"/.test(HTML) && /军需箱开启/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(url);
    for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    const d = J(await ev(`JSON.stringify((()=>{
      const S = G.S, out = {};
      out.api = { info: typeof G.dailyFreeCrateInfo, claim: typeof G.claimDailyFreeCrate };
      const old = { v: 3, name: '旧档', freeCrateDate: '2026-12-30', boxes: 1 };
      const mg = G.migrateSave(old);
      out.migrated = !('freeCrateDate' in mg) && mg.name === '旧档' && mg.boxes === 1;
      out.saveField = 'freeCrateDate' in S;
      // 复位库存/CP 供 UI 验证
      S.boxes = 0; S.cp = 0; S.crateLog = []; S.crateLast = null; G.persist();
      return out;
    })())`));
    chk(tag + ' 免费军需接口已不存在：dailyFreeCrateInfo / claimDailyFreeCrate 均为 undefined',
      d.api.info === 'undefined' && d.api.claim === 'undefined', d.api);
    chk(tag + ' 旧档 freeCrateDate 字段迁移清理且不破坏原有存档内容；当前存档无该字段',
      d.migrated === true && d.saveField === false, d);

    const hall = J(await ev(`JSON.stringify((()=>{
      const S = G.S, out = {};
      const bc = document.getElementById('btnCrate'), bt = document.getElementById('btnCrateTop'), cb = document.getElementById('crateBadge');
      S.boxes = 0; G.UI.refreshMenu();
      out.zero = { noBox: bc.classList.contains('noBox'), hasBox: bc.classList.contains('hasBox'), title: bc.title, topNoBox: bt.classList.contains('noBox'), badge: cb.textContent };
      S.boxes = 2; G.UI.refreshMenu();
      out.two = { noBox: bc.classList.contains('noBox'), hasBox: bc.classList.contains('hasBox'), title: bc.title, badge: cb.textContent };
      return out;
    })())`));
    chk(tag + ' 大厅入口：0 箱时置灰并提示暂无军需箱（非免费领取提示）',
      hall.zero.noBox === true && hall.zero.hasBox === false && hall.zero.topNoBox === true && hall.zero.badge === '×0'
      && /暂无军需箱/.test(hall.zero.title) && !/免费/.test(hall.zero.title), hall.zero);
    chk(tag + ' 大厅入口：2 箱时高亮、徽标 ×2、标题明确为「有 2 个军需箱可开启」',
      hall.two.noBox === false && hall.two.hasBox === true && hall.two.badge === '×2' && hall.two.title === '有 2 个军需箱可开启', hall.two);

    const ui = J(await ev(`JSON.stringify((()=>{
      const S = G.S, out = {};
      S.boxes = 0; S.cp = 0; S.crateLog = []; S.crateLast = null; G.UI.refreshMenu();
      G.UI.openCrate();
      const txt0 = document.body.innerText;
      out.empty = {
        claimBtn: !!document.querySelector('[data-act="claimDailyCrate"]'),
        freeText: txt0.indexOf('免费军需箱') >= 0 || txt0.indexOf('领取免费箱') >= 0 || txt0.indexOf('不限时') >= 0 || txt0.indexOf('取消每日刷新') >= 0,
        openDisabled: !!(document.querySelector('[data-act="openCrateFree"]') || {}).disabled,
        openText: (document.querySelector('[data-act="openCrateFree"]') || {}).textContent || '',
        cpDisabled: !!(document.querySelector('[data-act="openCrateCp"]') || {}).disabled
      };
      G.UI.closeModal();
      // 2 个库存箱 + 100 CP：库存开箱与 CP 开启均保留；固定随机数 0.5 保证开出普通箱（不额外返箱），便于精确断言
      const origRandom = Math.random; Math.random = () => 0.5;
      S.boxes = 2; S.cp = 100; G.UI.refreshMenu(); G.UI.openCrate();
      const btn = () => document.querySelector('[data-act="openCrateFree"]');
      const cpBtn = () => document.querySelector('[data-act="openCrateCp"]');
      out.before = { text: btn().textContent, disabled: btn().disabled, cpDisabled: cpBtn().disabled };
      btn().click();
      out.after1 = { boxes: S.boxes, log: (S.crateLog || []).length, lastFree: S.crateLast ? S.crateLast.free : null, head: (document.querySelector('.crHead span') || {}).textContent || '' };
      G.UI.closeModal(); G.UI.openCrate();
      out.after1Btn = { text: btn().textContent, disabled: btn().disabled, modalTxtNoFree: document.body.innerText.indexOf('免费军需箱') < 0 && document.body.innerText.indexOf('军需箱开启') >= 0 };
      btn().click();
      out.after2 = { boxes: S.boxes, log: (S.crateLog || []).length, disabled: btn().disabled, text: btn().textContent };
      G.UI.closeModal(); G.UI.openCrate();
      out.cpBtnBefore = !cpBtn().disabled;
      cpBtn().click();
      out.cpOpen = { cp: S.cp, boxes: S.boxes, lastFree: S.crateLast ? S.crateLast.free : null, head: (document.querySelector('.crHead span') || {}).textContent || '', log: (S.crateLog || []).length };
      Math.random = origRandom;
      return out;
    })())`));
    chk(tag + ' 军需箱弹窗（0 箱 0 CP）：无领取免费入口、无免费文案，库存开启禁用显示「暂无库存」，CP 开启禁用',
      ui.empty.claimBtn === false && ui.empty.freeText === false && ui.empty.openDisabled === true && /暂无库存/.test(ui.empty.openText) && ui.empty.cpDisabled === true, ui.empty);
    chk(tag + ' 库存军需箱：2 箱可开启、按钮显示「剩 2 个」，开启后 2→1、记录 +1 且标题为「军需箱开启」',
      /剩 2 个/.test(ui.before.text) && ui.before.disabled === false && ui.before.cpDisabled === false
      && ui.after1.boxes === 1 && ui.after1.log === 1 && ui.after1.lastFree === true && /军需箱开启/.test(ui.after1.head) && !/免费军需箱/.test(ui.after1.head), ui);
    chk(tag + ' 库存军需箱：1→0 后按钮禁用显示「暂无库存」；CP 100 开启按钮可用并走 CP 开启路径（free=false、记录 +1、无额外返箱）',
      ui.after1Btn.disabled === false && /剩 1 个/.test(ui.after1Btn.text) && ui.after1Btn.modalTxtNoFree === true
      && ui.after2.boxes === 0 && ui.after2.log === 2 && ui.after2.disabled === true && /暂无库存/.test(ui.after2.text)
      && ui.cpBtnBefore === true && ui.cpOpen.lastFree === false && /CP 开启/.test(ui.cpOpen.head) && ui.cpOpen.log === 3
      && ui.cpOpen.boxes === 0 && typeof ui.cpOpen.cp === 'number', ui);
    await b.shot(DIR + 't215_crate_removed_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 720, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
