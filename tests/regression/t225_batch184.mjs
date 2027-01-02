// 第 184 批（v94.90）验收：删除免费军需（每日/不限时免费军需箱入口与接口全部移除，常规库存军需箱与 CP 开启保留）
// 同时作为 t163 旧源码断言修复后的本批专项回归。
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

chk('源码：免费军需接口/函数/按钮彻底删除（无 dailyFreeCrateInfo / claimDailyFreeCrate / claimDailyCrate / doClaimDailyCrate / 免费军需 / 领取免费箱 / 暂无免费箱 / 免费箱 / freeBar）',
  !/dailyFreeCrateInfo/.test(HTML) && !/claimDailyFreeCrate/.test(HTML) && !/claimDailyCrate/.test(HTML) && !/doClaimDailyCrate/.test(HTML)
  && !/免费军需/.test(HTML) && !/领取免费箱/.test(HTML) && !/暂无免费箱/.test(HTML) && !/免费箱/.test(HTML) && !/freeBar/.test(HTML));
chk('源码：默认存档不再含 freeCrateDate；migrateSave 与云存档 mergeSaves 均清理旧档 freeCrateDate 字段',
  !/freeCrateDate: ''/.test(HTML)
  && /delete s\.hiddenFound; delete s\.hiddenLog; delete s\.freeCrateDate;/.test(HTML)
  && /delete out\.meta; delete out\.credits; delete out\.freeCrateDate;/.test(HTML));
chk('源码/界面：大厅入口文案只提军需箱库存与 CP 开启；军需箱弹窗保留库存开启与 CP 开启，标题区分「军需箱开启 / CP 开启」',
  /有 ' \+ _boxN \+ ' 个军需箱可开启/.test(HTML) && /暂无军需箱（完成对局结算获得，或用 CP 开启）/.test(HTML)
  && /我的军需箱/.test(HTML) && /开启军需箱\$\{_cLimit \? '（今日次数已用完）' : boxes > 0 \? '（剩 ' \+ boxes \+ ' 个 · 今日余 ' \+ _cd\.left \+ ' 次）' : '（暂无库存）'\}/.test(HTML)
  && /last\.free \? '军需箱开启' : 'CP 开启'/.test(HTML) && /data-act="openCrateFree"/.test(HTML) && /data-act="openCrateCp"/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(url);
    for (let i = 0; i < 280; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const api = J(await ev(`JSON.stringify((()=>{
      const out = {};
      out.info = typeof G.dailyFreeCrateInfo, out.claim = typeof G.claimDailyFreeCrate;
      const d = G.defaultSave(); out.defaultField = 'freeCrateDate' in d; out.defaultV = d.v;
      const m1 = G.migrateSave({ v: 3, name: '旧档', freeCrateDate: '2026-12-30', cp: 88, boxes: 2 });
      out.migrated = !('freeCrateDate' in m1) && m1.name === '旧档' && m1.cp === 88 && m1.boxes === 2;
      const m2 = G.Acc.mergeSaves({ v: 3, name: 'a', freeCrateDate: '2026-12-30', cp: 10, boxes: 1 }, { v: 3, name: 'a', cp: 20, boxes: 3 });
      out.merged = !('freeCrateDate' in m2) && m2.cp === 20 && m2.boxes === 3;
      out.saveField = 'freeCrateDate' in G.S;
      return out;
    })())`));
    chk(tag + ' 运行时免费军需接口已删除：dailyFreeCrateInfo / claimDailyFreeCrate === undefined',
      api.info === 'undefined' && api.claim === 'undefined', api);
    chk(tag + ' 存档清理：defaultSave 无 freeCrateDate；migrateSave 清理旧档字段且保留原数据；mergeSaves 合并时也丢弃旧字段',
      api.defaultField === false && api.migrated === true && api.merged === true && api.saveField === false, api);

    const hall = J(await ev(`JSON.stringify((()=>{
      const S = G.S, out = {};
      const bc = document.getElementById('btnCrate'), bt = document.getElementById('btnCrateTop'), cb = document.getElementById('crateBadge');
      S.boxes = 0; G.UI.refreshMenu();
      out.zero = { noBox: bc.classList.contains('noBox'), hasBox: bc.classList.contains('hasBox'), title: bc.title, topNoBox: bt.classList.contains('noBox'), topTitle: bt.title, badge: cb.textContent };
      S.boxes = 3; G.UI.refreshMenu();
      out.three = { noBox: bc.classList.contains('noBox'), hasBox: bc.classList.contains('hasBox'), title: bc.title, badge: cb.textContent };
      return out;
    })())`));
    chk(tag + ' 大厅入口：0 箱时置灰、标题「暂无军需箱（完成对局结算获得，或用 CP 开启）」且不含免费字样',
      hall.zero.noBox === true && hall.zero.hasBox === false && hall.zero.topNoBox === true && hall.zero.badge === '×0'
      && hall.zero.title === '暂无军需箱（完成对局结算获得，或用 CP 开启）' && hall.zero.topTitle === hall.zero.title && !/免费/.test(hall.zero.title), hall.zero);
    chk(tag + ' 大厅入口：3 箱时高亮、徽标 ×3、标题「有 3 个军需箱可开启」',
      hall.three.noBox === false && hall.three.hasBox === true && hall.three.badge === '×3' && hall.three.title === '有 3 个军需箱可开启', hall.three);

    const ui = J(await ev(`JSON.stringify((()=>{
      const S = G.S, out = {};
      S.boxes = 1; S.cp = 0; S.crateLog = []; S.crateLast = null; G.UI.refreshMenu();
      G.UI.openCrate();
      const modalTxt = document.querySelector('#modal') ? document.querySelector('#modal').innerText : document.body.innerText;
      out.modal = {
        claimBtn: !!document.querySelector('[data-act="claimDailyCrate"]'),
        freeText: /免费军需|领取免费箱|不限时|取消每日刷新|暂无免费箱|免费 · 剩/.test(modalTxt),
        hasMine: modalTxt.indexOf('我的军需箱') >= 0,
        openText: (document.querySelector('[data-act="openCrateFree"]') || {}).textContent || '',
        openDisabled: !!(document.querySelector('[data-act="openCrateFree"]') || {}).disabled,
        noteKeep: modalTxt.indexOf('每局结算') >= 0,
        claimActCount: document.querySelectorAll('[data-act="claimDailyCrate"]').length
      };
      return out;
    })())`));
    await b.shot(DIR + 't225_crate_modal_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 军需箱弹窗（1 箱库存）：无免费领取条/按钮/免费文案，保留「我的军需箱」「开启军需箱（剩 1 个）」与常规结算说明',
      ui.modal.claimBtn === false && ui.modal.claimActCount === 0 && ui.modal.freeText === false && ui.modal.hasMine === true
      && /剩 1 个/.test(ui.modal.openText) && ui.modal.openDisabled === false && ui.modal.noteKeep === true, ui.modal);

    const run = J(await ev(`JSON.stringify((()=>{
      const S = G.S, out = {};
      // 1 箱库存：开启后库存归零，开箱结果头部写「军需箱开启」；无免费军需可再额外领取
      document.querySelector('[data-act="openCrateFree"]').click();
      out.afterInv = { boxes: S.boxes, log: (S.crateLog || []).length, free: S.crateLast ? S.crateLast.free : null, head: (document.querySelector('.crHead span') || {}).textContent || '', hasClaim: !!document.querySelector('[data-act="claimDailyCrate"]') };
      const txt = document.body.innerText;
      out.afterTxtNoFree = !/免费军需|领取免费箱|不限时/.test(txt);
      out.btnAfter = { text: (document.querySelector('[data-act="openCrateFree"]') || {}).textContent || '', disabled: !!(document.querySelector('[data-act="openCrateFree"]') || {}).disabled };
      // 手动给 CP 再测 CP 开启路径保留
      S.cp = 100; G.UI.closeModal(); G.UI.openCrate();
      out.cpBtnBefore = !document.querySelector('[data-act="openCrateCp"]').disabled;
      document.querySelector('[data-act="openCrateCp"]').click();
      out.afterCp = { free: S.crateLast ? S.crateLast.free : null, head: (document.querySelector('.crHead span') || {}).textContent || '', log: (S.crateLog || []).length, crates: S.cratesTotal || 0 };
      G.UI.closeModal();
      return out;
    })())`));
    chk(tag + ' 常规库存军需箱开启保留：1→0、开箱记录 +1、结果头部「军需箱开启」且全程无免费军需入口可再领',
      run.afterInv.boxes === 0 && run.afterInv.log === 1 && run.afterInv.free === true && /军需箱开启/.test(run.afterInv.head)
      && run.afterInv.hasClaim === false && run.afterTxtNoFree === true && run.btnAfter.disabled === true && /暂无库存/.test(run.btnAfter.text), run);
    chk(tag + ' CP 100 开启保留：CP 足够时按钮可用，点击后走 CP 开启路径（free=false、头部「CP 开启」、开箱记录 +1）',
      run.cpBtnBefore === true && run.afterCp.free === false && /CP 开启/.test(run.afterCp.head) && run.afterCp.log === 2, run);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 720, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
