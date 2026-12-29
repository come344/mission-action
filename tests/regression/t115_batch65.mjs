// 第 65 批验收：大厅每月签到（31 天奖励各不相同）
// ① 奖励配置 31 天名称/图标/描述/内容两两不同，含限定角色与传说动态枪皮，第 28 天必得月度终极大奖
// ② 每天可签 1 次，按本月累计签到天数领取；重复签到被拒绝；跨月自动重置并保留累计天数
// ③ 奖励实际到账（CP/晶体/双倍卡/经验/军需箱/强化养成/角色/枪皮）；已拥有角色/枪皮折算 CP；2 月 28 天可拿完终极大奖
// ④ 大厅入口可见不遮挡；签到弹窗桌面 1280×680 与手机 844×390 显示正常，文案不出现「人机」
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

const b = await launch({ width: 1280, height: 680 });
const ev = b.ev;
try {
  await b.nav(url);
  for (let i = 0; i < 160; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  console.log('==== S1 大厅入口与桌面端签到交互 ====');
  const s1 = J(await ev(`JSON.stringify((()=>{
    const out = {};
    const r = id => { const el = document.getElementById(id); if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, b: b.bottom, txt: (el.innerText || '').replace(/\\s+/g, ' ').trim() }; };
    out.top = r('btnSignTop'); out.side = r('btnSign');
    out.mTop = r('mTop'); out.pass = r('passRibbon');
    out.vw = innerWidth; out.vh = innerHeight;
    out.chip = (document.getElementById('mSignChip') || {}).textContent || '';
    out.badge = (document.getElementById('signBadge') || {}).textContent || '';
    out.overlapPass = out.mTop && out.pass ? out.mTop.b > out.pass.y + 0.5 : null;
    out.visibleTop = !!out.top && out.top.x >= 0 && out.top.y >= 0 && out.top.r <= innerWidth && out.top.b <= innerHeight && out.top.w > 10 && out.top.h > 8;
    out.visibleSide = !!out.side && out.side.x >= 0 && out.side.y >= 0 && out.side.r <= innerWidth && out.side.b <= innerHeight && out.side.w > 20 && out.side.h > 8;
    return out;
  })())`));
  chk('大厅左上角「每月签到」芯片与右侧「每月签到」按钮均存在且完整可见', s1.visibleTop && s1.visibleSide, s1);
  chk('签到入口有可领取提示且档案卡未压住通行证横条', s1.chip.includes('可领') && s1.badge.includes('可领') && s1.overlapPass === false, { chip: s1.chip, badge: s1.badge, mTop: s1.mTop, pass: s1.pass });
  await b.shot(DIR + 't115_lobby_desktop.png');

  await b.clickSel('#btnSignTop');
  await b.wait(250);
  const s2 = J(await ev(`JSON.stringify((()=>{
    const out = {};
    out.on = document.getElementById('modal').classList.contains('on');
    out.title = document.getElementById('modalTitle').innerText;
    out.sub = document.getElementById('modalSub').innerText;
    const body = document.getElementById('modalBody');
    out.txt = body.innerText;
    out.cells = body.querySelectorAll('.msCell').length;
    out.done = body.querySelectorAll('.msCell.done').length;
    out.next = body.querySelectorAll('.msCell.next').length;
    out.names = [...body.querySelectorAll('.msCell .msName')].map(x => x.innerText.trim());
    out.icons = [...body.querySelectorAll('.msCell .msIco')].map(x => x.innerText.trim());
    out.descs = [...body.querySelectorAll('.msCell .msDesc')].map(x => x.innerText.trim());
    out.claimBtn = body.querySelector('[data-act="doMonthlySign"]') ? { txt: body.querySelector('[data-act="doMonthlySign"]').innerText.trim(), dis: body.querySelector('[data-act="doMonthlySign"]').disabled } : null;
    const mb = document.querySelector('.modalBox').getBoundingClientRect();
    out.box = { t: mb.top, b: mb.bottom, l: mb.left, r: mb.right, vh: innerHeight, vw: innerWidth };
    out.inView = mb.top >= -1 && mb.bottom <= innerHeight + 1 && mb.left >= -1 && mb.right <= innerWidth + 1;
    out.hasBotWord = out.txt.indexOf('人机') >= 0;
    out.nameUnique = new Set(out.names).size;
    out.iconUnique = new Set(out.icons).size;
    out.descUnique = new Set(out.descs).size;
    return out;
  })())`));
  chk('点击签到入口打开「每月签到」弹窗（标题/月份/31 个奖励格）', s2.on && s2.title.includes('每月签到') && s2.sub.includes('每日奖励各不相同') && s2.cells === 31, { on: s2.on, title: s2.title, sub: s2.sub, cells: s2.cells });
  chk('弹窗网格 31 天名称/图标/描述两两不同，第 1 天高亮待领取、按钮可用', s2.nameUnique === 31 && s2.iconUnique === 31 && s2.descUnique === 31 && s2.next === 1 && s2.done === 0 && s2.claimBtn && !s2.claimBtn.dis && s2.claimBtn.txt.includes('第 1 天'), { nu: s2.nameUnique, iu: s2.iconUnique, du: s2.descUnique, next: s2.next, done: s2.done, btn: s2.claimBtn });
  chk('桌面弹窗在 1280×680 视口内完整显示且不含「人机」文案', s2.inView && !s2.hasBotWord, { box: s2.box, bot: s2.hasBotWord });
  await b.shot(DIR + 't115_sign_desktop_before.png');

  // 真实点击领取第 1 天
  const cpBefore = J(await ev('JSON.stringify({cp:G.S.cp,cnt:G.S.sign.count,stored:!!localStorage.getItem("cod_op_save_v1")})'));
  await b.clickSel('[data-act="doMonthlySign"]');
  await b.wait(300);
  const s3 = J(await ev(`JSON.stringify((()=>{
    const out = {};
    out.cp = G.S.cp; out.cnt = G.S.sign.count; out.last = G.S.sign.last; out.month = G.S.sign.month; out.total = G.S.sign.total;
    out.signIns = G.S.stats.signIns || 0;
    const raw = JSON.parse(localStorage.getItem('cod_op_save_v1') || '{}');
    out.saved = !!(raw.sign && raw.sign.count === 1 && raw.sign.last === G.S.sign.last);
    const body = document.getElementById('modalBody');
    out.cells = body.querySelectorAll('.msCell').length;
    out.done = body.querySelectorAll('.msCell.done').length;
    out.today = body.querySelectorAll('.msCell.today').length;
    out.next = body.querySelectorAll('.msCell.next').length;
    out.hero = (body.querySelector('.msHero') || {}).innerText || '';
    out.btn = body.querySelector('[data-act="doMonthlySign"]') ? { txt: body.querySelector('[data-act="doMonthlySign"]').innerText.trim(), dis: body.querySelector('[data-act="doMonthlySign"]').disabled, no: body.querySelector('[data-act="doMonthlySign"]').classList.contains('no') } : null;
    out.chip = (document.getElementById('mSignChip') || {}).textContent || '';
    out.badge = (document.getElementById('signBadge') || {}).textContent || '';
    out.modalOn = document.getElementById('modal').classList.contains('on');
    out.txt = body.innerText;
    return out;
  })())`));
  chk('点击立即签到：第 1 天奖励 CP +88 到账、签到进度 1/31 并写入存档', s3.cnt === 1 && Math.round(s3.cp - cpBefore.cp) === 88 && s3.total === 1 && s3.signIns === 1 && s3.saved && s3.month && s3.last, { before: cpBefore, after: { cp: s3.cp, cnt: s3.cnt, last: s3.last, month: s3.month, total: s3.total, saved: s3.saved } });
  chk('签到后弹窗保持打开并刷新：第 1 格已签、今日已签卡片、按钮置灰、入口徽标同步', s3.modalOn && s3.done === 1 && s3.today === 1 && s3.next === 0 && s3.hero.includes('今日已签到') && s3.btn && s3.btn.dis && s3.btn.no && s3.chip.includes('已签') && s3.badge.includes('1/31'), { done: s3.done, today: s3.today, next: s3.next, hero: s3.hero.slice(0, 80), btn: s3.btn, chip: s3.chip, badge: s3.badge });
  chk('签到弹窗刷新后文案仍无「人机」', s3.txt.indexOf('人机') < 0, s3.txt.slice(0, 120));
  await b.shot(DIR + 't115_sign_desktop_after.png');
  await ev('G.UI.closeModal(); 1');

  console.log('==== S2 奖励配置唯一性与关键日期 ====');
  const d1 = J(await ev(`JSON.stringify((()=>{
    const out = {};
    const R = G.MONTH_SIGN_REWARDS;
    out.n = R.length;
    out.names = new Set(R.map(r => r.name)).size;
    out.icons = new Set(R.map(r => r.icon)).size;
    out.descs = new Set(R.map(r => r.desc)).size;
    out.sigs = new Set(R.map(r => JSON.stringify(r.items))).size;
    out.allHave = R.every(r => r.icon && r.name && r.desc && Array.isArray(r.items) && r.items.length > 0 && ['common','rare','epic','legend'].includes(r.tier));
    out.hasCredits = R.some(r => r.items.some(i => i.kind === 'credits') || /强化晶体/.test(r.desc || ''));
    out.day7 = R[6]; out.day14 = R[13]; out.day21 = R[20]; out.day28 = R[27];
    out.day28Ultimate = R[27].name === '月度终极大奖' && R[27].items.some(x => x.kind === 'skin' && x.id) && R[27].items.some(x => x.kind === 'cp') && R[27].items.some(x => x.kind === 'box');
    out.specialValid = ['outfit','skin'].every(k => R.filter(r => r.items[0].kind === k).every(r => { const it = r.items[0]; return k === 'outfit' ? (it.idx >= 0 && G.OUTFITS[it.idx]) : (!!it.id && !!G.GUN_SKIN_MAP[it.id]); }));
    out.kinds = [...new Set(R.map(r => r.items[0].kind))].sort();
    out.daysCheck = {
      dec: G.monthSignNow(new Date(2026, 11, 24, 12)).days,
      feb: G.monthSignNow(new Date(2027, 1, 15, 12)).days,
      apr: G.monthSignNow(new Date(2027, 3, 15, 12)).days,
      key: G.monthSignNow(new Date(2026, 11, 24, 12)).key,
      today: G.monthSignNow(new Date(2026, 11, 24, 12)).today
    };
    return out;
  })())`));
  chk('31 天签到奖励名称/图标/描述/实际内容全部两两不同且字段完整', d1.n === 31 && d1.names === 31 && d1.icons === 31 && d1.descs === 31 && d1.sigs === 31 && d1.allHave && d1.hasCredits === false, d1);
  chk('第 28 天为月度终极大奖（传说动态枪皮+CP+军需箱），限定角色/枪皮配置均有效', d1.day28Ultimate && d1.specialValid && d1.day7.items[0].idx >= 0 && d1.day14.items[0].id && d1.day21.items[0].idx >= 0, { d28: d1.day28, d7: d1.day7, d14: d1.day14 });
  chk('自然月天数计算正确：12 月 31 天 / 2 月 28 天 / 4 月 30 天', d1.daysCheck.dec === 31 && d1.daysCheck.feb === 28 && d1.daysCheck.apr === 30 && d1.daysCheck.key === '2026-12' && d1.daysCheck.today === '2026-12-24', d1.daysCheck);

  console.log('==== S3 每日一次 / 月度全流程 / 跨月重置 / 重复折算 ====');
  const d2 = J(await ev(`JSON.stringify((()=>{
    const S = G.S, out = {};
    // 重置为干净状态（仅测试页内存 + 存档）
    S.sign = { month: '', count: 0, last: '', total: 0, log: [] };
    S.unlockedOutfits = []; S.unlockedSkins = []; S.unlockAll = false;
    S.cp = 1000; S.cpTotal = 1000; S.tokens = 0; S.boxes = 0; S.stats.signIns = 0;
    S.meta = {}; G.META_UPS.forEach(u => S.meta[u.id] = 0);
    S.totalXP = 0; S.rank = 1; S.bp = null;
    // 12 月 1 日首次签到 + 同日重复
    const r1 = G.claimMonthlySign(new Date(2026, 11, 1, 9));
    const dup = G.claimMonthlySign(new Date(2026, 11, 1, 21));
    S.cp = S.cp; out.r1 = { ok: r1.ok, day: r1.day, name: r1.rec && r1.rec.name, text: r1.rec && r1.rec.text, cp: S.cp, cnt: S.sign.count };
    out.dup = { ok: dup.ok, msg: dup.msg, cnt: S.sign.count, cp: S.cp };
    // 12 月 2 日继续
    const r2 = G.claimMonthlySign(new Date(2026, 11, 2, 10));
    out.r2 = { ok: r2.ok, day: r2.day, name: r2.rec && r2.rec.name, cp: S.cp, cnt: S.sign.count };
    // 12 月 3~31 日逐日签到，记录关键天数结果
    const names = [r1.rec.name, r2.rec.name]; const days = [1, 2]; let allOk = r1.ok && r2.ok;
    let metaBeforeD30 = null, metaBeforeD31 = null, metaAfterD31 = null, cpBeforeD28 = 0, boxesBeforeD28 = 0, cpBeforeD31 = 0, creditsBeforeD31 = 0;
    for (let day = 3; day <= 31; day++) {
      if (day === 28) { cpBeforeD28 = S.cp; boxesBeforeD28 = S.boxes; out.outfitsBefore28 = [...S.unlockedOutfits]; out.skinsBefore28 = [...S.unlockedSkins]; }
      if (day === 30) { metaBeforeD30 = Object.values(S.meta).reduce((a, b) => a + b, 0); window.__cp30 = S.cp; }
      if (day === 31) { metaBeforeD31 = Object.values(S.meta).reduce((a, b) => a + b, 0); creditsBeforeD31 = S.credits; }
      const r = G.claimMonthlySign(new Date(2026, 11, day, 12));
      if (r.ok) { names.push(r.rec.name); days.push(r.day); } else { allOk = false; out.badDay = { day, res: r }; }
      if (day === 28) { out.d28 = { ok: r.ok, name: r.rec && r.rec.name, text: r.rec && r.rec.text, cpDelta: S.cp - cpBeforeD28, boxDelta: S.boxes - boxesBeforeD28, outfitUnlocked: G.outfitUnlocked(G.MONTH_SIGN_REWARDS[6].items[0].idx, S), skin14Unlocked: G.skinUnlocked(G.MONTH_SIGN_REWARDS[13].items[0].id, S), skin28Unlocked: G.skinUnlocked(G.MONTH_SIGN_REWARDS[27].items[0].id, S) }; }
      if (day === 30) out.d30 = { name: r.rec && r.rec.name, cpDelta: S.cp - (window.__cp30 || 0), metaDelta: Object.values(S.meta).reduce((a, b) => a + b, 0) - metaBeforeD30 };
    }
    metaAfterD31 = Object.values(S.meta).reduce((a, b) => a + b, 0);
    out.d31 = { name: G.MONTH_SIGN_REWARDS[30].name, metaDelta: metaAfterD31 - metaBeforeD31 };
    out.flow = { allOk, days, names, uniqueNames: new Set(names).size, count: S.sign.count, total: S.sign.total, last: S.sign.last, month: S.sign.month, log0: S.sign.log[0] && S.sign.log[0].day, logLen: S.sign.log.length };
    // 月底已完成再次签到
    const afterDone = G.claimMonthlySign(new Date(2026, 11, 31, 23));
    out.afterDone = { ok: afterDone.ok, msg: afterDone.msg, cnt: S.sign.count };
    // 跨月：2027-01-01 打开自动重置，且累计天数保留
    const janInfo = G.monthSignInfo(new Date(2027, 0, 1, 8));
    out.janInfo = { month: S.sign.month, count: S.sign.count, total: S.sign.total, last: S.sign.last, canClaim: janInfo.canClaim, nextDay: janInfo.nextDay, days: janInfo.days, logLen: S.sign.log.length };
    const jan1 = G.claimMonthlySign(new Date(2027, 0, 1, 8));
    out.jan1 = { ok: jan1.ok, day: jan1.day, name: jan1.rec && jan1.rec.name, month: S.sign.month, count: S.sign.count, total: S.sign.total, logLen: S.sign.log.length, log0Day: S.sign.log[0] && S.sign.log[0].day };
    return out;
  })())`));
  chk('同一天只能签到 1 次：首次成功、同日再签被拒绝且进度/CP 不变', d2.r1.ok && d2.r1.day === 1 && d2.r1.name === '开门红' && d2.r1.cp === 1088 && d2.dup.ok === false && d2.dup.cnt === 1 && d2.dup.cp === 1088 && /今日已签到/.test(d2.dup.msg), { r1: d2.r1, dup: d2.dup });
  chk('次日可继续签到：第 2 天奖励 CP 点数 +28 到账（强化晶体已删除，改为 CP）', d2.r2.ok && d2.r2.day === 2 && d2.r2.name === '精炼补给' && d2.r2.cp === 1116, d2.r2);
  chk('12 月 31 天逐日签到全部成功，31 个奖励名称互不重复，累计签到 31 天', d2.flow.allOk && d2.flow.days.length === 31 && d2.flow.uniqueNames === 31 && d2.flow.count === 31 && d2.flow.total === 31 && d2.flow.last === '2026-12-31', { flow: d2.flow });
  chk('第 7 天解锁二次元角色、第 14 天解锁传说动态枪皮，第 28 天终极大奖（枪皮+CP500+军需箱×2）到账', d2.d28 && d2.d28.ok && d2.d28.name === '月度终极大奖' && d2.d28.boxDelta === 2 && d2.d28.cpDelta >= 500 && d2.d28.outfitUnlocked && d2.d28.skin14Unlocked && d2.d28.skin28Unlocked, d2.d28);
  chk('第 30 天月度奖金 CP +488、第 31 天强化大师强化养成 +5 级实际生效', d2.d30 && d2.d30.name === '月度奖金' && d2.d30.cpDelta === 488 && d2.d31 && d2.d31.metaDelta === 5, { d30: d2.d30, d31: d2.d31 });
  chk('本月全部签完后再次签到被拒绝（提示本月已全部完成）', d2.afterDone.ok === false && d2.afterDone.cnt === 31 && /本月签到已全部完成/.test(d2.afterDone.msg), d2.afterDone);
  chk('跨月自动重置：2027-01-01 进度清零、累计保留 31 天、记录清空并可重新领取第 1 天', d2.janInfo.month === '2027-01' && d2.janInfo.count === 0 && d2.janInfo.total === 31 && d2.janInfo.last === '' && d2.janInfo.canClaim && d2.janInfo.nextDay === 1 && d2.janInfo.logLen === 0 && d2.jan1.ok && d2.jan1.name === '开门红' && d2.jan1.total === 32 && d2.jan1.logLen === 1, { info: d2.janInfo, jan1: d2.jan1 });

  const d3 = J(await ev(`JSON.stringify((()=>{
    const S = G.S, out = {};
    // 2 月（28 天）：第 27 天后，最后一天直接拿第 28 天月度终极大奖，且 28 天即全勤
    S.sign = { month: '2027-02', count: 27, last: '2027-02-27', total: 31, log: [] };
    S.unlockedSkins = S.unlockedSkins.filter(id => id !== G.MONTH_SIGN_REWARDS[27].items[0].id);
    S.boxes = 0; S.cp = 500; S.unlockAll = false;
    const inf0 = G.monthSignInfo(new Date(2027, 1, 28, 10));
    const r = G.claimMonthlySign(new Date(2027, 1, 28, 10));
    const inf1 = G.monthSignInfo(new Date(2027, 1, 28, 22));
    const r2 = G.claimMonthlySign(new Date(2027, 1, 28, 22));
    out.feb = { days: inf0.days, nextDay: inf0.nextDay, ok: r.ok, name: r.rec && r.rec.name, count: S.sign.count, total: S.sign.total, boxes: S.boxes, cp: S.cp, done: inf1.done, canClaim: inf1.canClaim, afterOk: r2.ok, afterMsg: r2.msg };
    // 4 月 30 天
    out.aprDays = G.monthSignNow(new Date(2027, 3, 10, 12)).days;
    // 已拥有 / 一键解锁时角色和枪皮奖励折算 CP，不落空
    S.sign = { month: '2027-03', count: 6, last: '2027-03-06', total: 0, log: [] };
    S.unlockAll = true; S.cp = 100; S.boxes = 0;
    const f7 = G.claimMonthlySign(new Date(2027, 2, 7, 10));
    const f14 = (() => { S.sign.count = 13; S.sign.last = '2027-03-13'; return G.claimMonthlySign(new Date(2027, 2, 14, 10)); })();
    const f28 = (() => { S.sign.count = 27; S.sign.last = '2027-03-27'; S.cp = 100; S.boxes = 0; return G.claimMonthlySign(new Date(2027, 2, 28, 10)); })();
    S.unlockAll = false;
    out.fb = { f7: { ok: f7.ok, text: f7.rec && f7.rec.text }, f14: { ok: f14.ok, text: f14.rec && f14.rec.text }, f28: { ok: f28.ok, text: f28.rec && f28.rec.text, cp: S.cp, boxes: S.boxes } };
    return out;
  })())`));
  chk('2 月（28 天）可在 28 日领取第 28 天月度终极大奖，当天即全勤且再次签到被拒绝；4 月为 30 天', d3.feb.days === 28 && d3.feb.nextDay === 28 && d3.feb.ok && d3.feb.name === '月度终极大奖' && d3.feb.count === 28 && d3.feb.done && !d3.feb.canClaim && d3.feb.afterOk === false && d3.aprDays === 30, d3);
  chk('已拥有或一键解锁时：第 7 天折算 CP+120、第 14 天折算 CP+140、第 28 天折算 CP+240 且 CP+500/军需箱×2 照发', d3.fb.f7.ok && /CP \+120/.test(d3.fb.f7.text) && d3.fb.f14.ok && /CP \+140/.test(d3.fb.f14.text) && d3.fb.f28.ok && /CP \+240/.test(d3.fb.f28.text) && d3.fb.f28.cp === 840 && d3.fb.f28.boxes === 2, d3.fb);

  // 恢复干净存档，避免测试状态污染截图/后续使用
  await ev(`(() => { const S = G.S; S.sign = { month: '', count: 0, last: '', total: 0, log: [] }; S.unlockedOutfits = []; S.unlockedSkins = []; S.unlockAll = false; S.cp = 1000; S.cpTotal = 1000; S.tokens = 0; S.boxes = 0; S.unlockAll = false; G.persist(); G.UI.refreshMenu(); return 1; })()`);
  chk('桌面端全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }

// ============ 手机端 844×390 ============
const m = await launch({ width: 844, height: 390, mobile: true });
try {
  await m.nav(url);
  for (let i = 0; i < 160; i++) { if (await m.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await m.wait(100); }
  const ms1 = J(await m.ev(`JSON.stringify((()=>{
    const out = {};
    const r = id => { const el = document.getElementById(id); if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
    out.top = r('btnSignTop'); out.side = r('btnSign'); out.mTop = r('mTop'); out.pass = r('passRibbon');
    out.vw = innerWidth; out.vh = innerHeight;
    out.topIn = !!out.top && out.top.x >= 0 && out.top.y >= 0 && out.top.r <= innerWidth && out.top.b <= innerHeight && out.top.w > 8 && out.top.h > 6;
    out.sideExists = !!out.side && out.side.w > 20;
    out.chips = [...document.querySelectorAll('#mTop .mChip')].map(x => { const b = x.getBoundingClientRect(); return { id: x.id, t: b.top, b: b.bottom, l: b.left, r: b.right, txt: x.innerText.trim() }; });
    out.chipOverlap = (() => { const a = out.chips; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i].l < a[j].r - 1 && a[i].r > a[j].l + 1 && a[i].t < a[j].b - 1 && a[i].b > a[j].t + 1) return true; return false; })();
    out.overlapPass = out.mTop && out.pass ? out.mTop.b > out.pass.y + 0.5 : null;
    return out;
  })())`));
  chk('手机端 844×390：左上角签到芯片完整可见，三个芯片互不重叠，档案卡未压住通行证', ms1.topIn && ms1.sideExists && !ms1.chipOverlap && ms1.overlapPass === false, ms1);
  await m.shot(DIR + 't115_lobby_mobile.png');

  // 触屏点击左上角签到入口
  await m.clickSel('#btnSignTop');
  await m.wait(300);
  const ms2 = J(await m.ev(`JSON.stringify((()=>{
    const out = {};
    const body = document.getElementById('modalBody'), box = document.querySelector('.modalBox').getBoundingClientRect();
    out.on = document.getElementById('modal').classList.contains('on');
    out.title = document.getElementById('modalTitle').innerText;
    out.cells = body.querySelectorAll('.msCell').length;
    out.cols = getComputedStyle(body.querySelector('.msGrid')).gridTemplateColumns.split(' ').length;
    out.cellW = body.querySelector('.msCell') ? body.querySelector('.msCell').getBoundingClientRect().width : 0;
    out.box = { t: box.top, b: box.bottom, l: box.left, r: box.right, w: box.width, h: box.height, vw: innerWidth, vh: innerHeight };
    out.inView = box.top >= -1 && box.bottom <= innerHeight + 1 && box.left >= -1 && box.right <= innerWidth + 1;
    out.foot = (() => { const f = document.getElementById('modalFoot').getBoundingClientRect(); return { t: f.top, b: f.bottom }; })();
    out.btnRect = (() => { const x = body.querySelector('[data-act="doMonthlySign"]'); if (!x) return null; const b = x.getBoundingClientRect(); return { t: b.top, b: b.bottom, h: b.height, w: b.width }; })();
    out.txt = body.innerText;
    return out;
  })())`));
  chk('手机端点击入口打开签到弹窗，弹窗完整位于 844×390 视口内、7 列网格、按钮可点', ms2.on && ms2.title.includes('每月签到') && ms2.cells === 31 && ms2.cols === 7 && ms2.inView && ms2.btnRect && ms2.btnRect.w > 120 && !ms2.txt.includes('人机'), ms2);
  await m.shot(DIR + 't115_sign_mobile_before.png');

  await m.ev(`document.querySelector('[data-act="doMonthlySign"]').click(); 1`);
  await m.wait(350);
  const ms3 = J(await m.ev(`JSON.stringify((()=>{
    const out = {};
    out.cnt = G.S.sign.count; out.cp = G.S.cp; out.month = G.S.sign.month; out.last = G.S.sign.last;
    const body = document.getElementById('modalBody');
    out.done = body.querySelectorAll('.msCell.done').length;
    out.hero = (body.querySelector('.msHero') || {}).innerText || '';
    out.chip = (document.getElementById('mSignChip') || {}).textContent || '';
    out.on = document.getElementById('modal').classList.contains('on');
    body.scrollTop = 170;
    return out;
  })())`));
  chk('手机端点击立即签到：奖励到账、进度 1/31、弹窗保持并刷新', ms3.on && ms3.cnt === 1 && ms3.done === 1 && ms3.hero.includes('今日已签到') && ms3.chip.includes('已签') && ms3.last, ms3);
  await m.wait(200);
  await m.shot(DIR + 't115_sign_mobile_after.png');
  chk('手机端全流程无脚本错误', m.errors.length === 0, m.errors.slice(0, 3));
} finally { await m.close(); }

console.log(`\n==== 第65批 每月签到：${pass} PASS / ${fail} FAIL` + (fail ? ' :: ' + fails.join(' | ') : '') + ' ====');
process.exit(fail ? 1 : 0);