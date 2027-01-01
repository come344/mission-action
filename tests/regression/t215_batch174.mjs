// 第 174 批（v94.80）：取消军需箱开箱时间限制 —— 免费军需箱不再每日 0 点刷新、无倒计时/等待，可随时无限领取并连续开箱；界面移除刷新倒计时与已领取禁用态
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
const OPEN_BLOCK = HTML.slice(HTML.indexOf('openCrate() {', HTML.indexOf('doOpenCrate(useCp) {') - 12000), HTML.indexOf('doOpenCrate(useCp) {'));
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1600))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：每日免费军需箱接口取消时间门槛（claimed=false、msLeft=0、unlimited=true；claim 不再校验每日日期并清零旧 freeCrateDate）',
  /G\.dailyFreeCrateInfo = function \(now\) \{[\s\S]{0,600}?return \{ claimed: false, msLeft: 0, date: today, unlimited: true \};/.test(HTML)
  && /G\.claimDailyFreeCrate = function \(now\) \{[\s\S]{0,400}?S\.boxes = \(S\.boxes \|\| 0\) \+ 1;[\s\S]{0,200}?S\.freeCrateDate = '';[\s\S]{0,200}?return \{ ok: true, boxes: S\.boxes, unlimited: true \};/.test(HTML)
  && !/今日免费军需箱已领取，明天 0 点刷新/.test(HTML));
chk('源码/界面：军需箱弹窗不再出现「距刷新 X 小时 X 分」倒计时与已领取禁用按钮，改为「免费军需箱 · 不限时 · 取消每日刷新等待」常亮领取按钮；大厅标题改为随时领取（不限时）',
  !/距刷新/.test(HTML) && OPEN_BLOCK.length > 200 && !/_fh\b/.test(OPEN_BLOCK) && !/_fm\b/.test(OPEN_BLOCK) && !/距刷新/.test(OPEN_BLOCK)
  && /<span>🎁 免费军需箱<\/span><span>不限时 · 取消每日刷新等待，可随时领取<\/span><button class="drawBtn" style="min-width:auto;padding:7px 14px" data-act="claimDailyCrate">领取免费箱 ×1<\/button>/.test(HTML)
  && /免费军需箱可随时领取（不限时）/.test(HTML) && /免费箱不限时可领/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(url);
    for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    const d = J(await ev(`JSON.stringify((()=>{
      const S = G.S, out = {};
      S.boxes = 0; S.freeCrateDate = '2026-12-30'; S.crateLog = []; S.crateLast = null; S.cp = 0;
      const base = new Date(2026, 11, 30, 10, 0, 0).getTime();
      out.info = G.dailyFreeCrateInfo(base);
      out.info2 = G.dailyFreeCrateInfo(base + 86400000 * 3);
      // 同一时刻 / 同日连续领取 10 次全部成功（无冷却、无每日限制）
      let okN = 0, failMsg = '';
      for (let i = 0; i < 10; i++) { const r = G.claimDailyFreeCrate(base + i * 1000); if (r && r.ok) okN++; else failMsg = r && r.msg; }
      out.claim10 = { okN, failMsg, boxes: S.boxes, dateAfter: S.freeCrateDate };
      // 连续立即开箱 10 次（同一时刻、无等待）：每次均成功且 free=true，箱数 10→0
      let openN = 0, allFree = true, rarities = {};
      for (let i = 0; i < 10; i++) { const r = G.openCrate(false, base); if (r && r.ok) { openN++; if (!r.free) allFree = false; rarities[r.rec.rarity] = (rarities[r.rec.rarity] || 0) + 1; } }
      out.open10 = { openN, allFree, boxes: S.boxes, logLen: (S.crateLog || []).length, rarities };
      out.noBox = G.openCrate(false, base + 5);
      // CP 开启同样无时间限制（连续两次不同时刻）
      S.cp = 200; const c1 = G.openCrate(true, base + 9), c2 = G.openCrate(true, base + 10);
      out.cpOpen = { c1: !!(c1 && c1.ok && c1.free === false), c2: !!(c2 && c2.ok && c2.free === false), cpLeft: S.cp };
      // 恢复供 UI 测试
      S.boxes = 0; S.cp = 0; S.freeCrateDate = ''; G.persist();
      return out;
    })())`));
    chk(tag + ' 免费箱信息：任何日期 claimed 恒为 false、msLeft=0（无倒计时）、unlimited=true',
      d.info && d.info.claimed === false && d.info.msLeft === 0 && d.info.unlimited === true && d.info2 && d.info2.claimed === false && d.info2.msLeft === 0 && d.info2.unlimited === true, d.info);
    chk(tag + ' 连续领取 10 次全部成功、军需箱累计 +10，旧 freeCrateDate 字段清零（不受每日 0 点时间限制）',
      d.claim10.okN === 10 && d.claim10.boxes === 10 && d.claim10.dateAfter === '', d.claim10);
    chk(tag + ' 同一时刻连续开箱 10 次全部成功且均为免费箱（无开箱等待/冷却），箱数 10→0，开箱记录 10 条；无箱时仍正确提示',
      d.open10.openN === 10 && d.open10.allFree === true && d.open10.boxes === 0 && d.open10.logLen === 10 && d.noBox && d.noBox.ok === false, d.open10);
    chk(tag + ' CP 开启无时间限制：连续两次均成功且走 CP 扣费路径（free=false），开箱奖励正常结算', d.cpOpen.c1 && d.cpOpen.c2, d.cpOpen);
    const ui = J(await ev(`JSON.stringify((()=>{
      const S = G.S; S.boxes = 0; S.cp = 0; S.freeCrateDate = '2026-12-30'; G.UI.refreshMenu();
      const out = {};
      const cbtn = document.getElementById('btnCrate'); out.badgeTitle = cbtn ? cbtn.title : '';
      out.noBoxCls = cbtn ? !cbtn.classList.contains('noBox') : false;
      G.UI.openCrate();
      const txt = document.body.innerText;
      out.hasFree = txt.indexOf('免费军需箱') >= 0; out.hasUnlimited = txt.indexOf('不限时') >= 0 && txt.indexOf('取消每日刷新等待') >= 0;
      out.noCountdown = txt.indexOf('距刷新') < 0 && txt.indexOf('小时') < 0 && txt.indexOf('已领取') < 0 && txt.indexOf('明天 0 点') < 0;
      const jb = () => document.querySelector('[data-act="claimDailyCrate"]');
      const b0 = jb(); out.btn0 = !!b0 && !b0.disabled;
      if (b0) b0.click(); out.box1 = S.boxes; const b1 = jb(); out.btn1 = !!b1 && !b1.disabled;
      if (b1) b1.click(); out.box2 = S.boxes; const b2 = jb(); out.btn2 = !!b2 && !b2.disabled;
      if (b2) b2.click(); out.box3 = S.boxes;
      // 立即开启免费箱
      G.UI.doOpenCrate(false); out.boxAfterOpen = S.boxes; out.last = S.crateLast ? S.crateLast.rarityName : '';
      const txt2 = document.body.innerText; out.modalStillNoCountdown = txt2.indexOf('距刷新') < 0 && txt2.indexOf('已领取') < 0;
      return out;
    })())`));
    chk(tag + ' 大厅入口：军需箱按钮不再置灰，标题提示「随时领取（不限时）/免费箱不限时可领」',
      /不限时|随时领取/.test(ui.badgeTitle) && ui.noBoxCls, ui);
    chk(tag + ' 弹窗：显示「免费军需箱 / 不限时 / 取消每日刷新等待」，无距刷新倒计时、无小时分、无已领取禁用文案',
      ui.hasFree && ui.hasUnlimited && ui.noCountdown && ui.modalStillNoCountdown, ui);
    chk(tag + ' 免费领取按钮常亮可连续点击：0→1→2→3 箱且每次仍可领；随后立即开箱 3→2 成功',
      ui.btn0 && ui.box1 === 1 && ui.btn1 && ui.box2 === 2 && ui.btn2 && ui.box3 === 3 && ui.boxAfterOpen === 2 && !!ui.last, ui);
    await b.shot(DIR + 't215_crate_modal_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 720, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
