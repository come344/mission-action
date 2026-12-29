// 第 53 批验收：退出战斗文案 / 游戏内胜负平横幅（HUD 上显示后再切结算）/ 排位段位与玩家等级分离（大厅 + 游戏内 HUD + 结算 + 晋级反馈）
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
const waitMenu = async p => { for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); } };
const waitPlay = async p => { for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); } await p.wait(420); };
async function run(tag, opts) {
  console.log('==== ' + tag + ' ====');
  const p = await launch(opts);
  await p.nav(url); await waitMenu(p);
  // 1) 大厅：玩家等级 / 排位段位分区展示 + 不遮挡通行证
  const menu = J(await p.ev(`JSON.stringify((()=>{
    G.S.rp=640; G.UI.refreshMenu();
    const mt=document.getElementById('mTop').getBoundingClientRect(), pr=document.getElementById('passRibbon').getBoundingClientRect();
    const rp=document.getElementById('mRp');
    return {sub:document.querySelector('#mTop .mSub').innerText.replace(/\\n/g,' '), rankRow:document.getElementById('mRankRow').innerText.replace(/\\n/g,' '), tier:document.getElementById('mTier').innerText, rp:rp.innerText, rpTitle:rp.title, rpOverflow:rp.scrollWidth-rp.clientWidth, lv:document.getElementById('mLevel').innerText, mtBottom:Math.round(mt.bottom), prTop:Math.round(pr.top), gap:Math.round(pr.top-mt.bottom), rankRowH:Math.round(document.getElementById('mRankRow').getBoundingClientRect().height), mTopH:Math.round(mt.height)};
  })())`));
  chk(tag + ' 大厅档案卡：玩家等级与排位段位分区显示（排位：白银 III · 640 RP · 距晋级 30 RP → 白银 II）', /^玩家等级 \d+$/.test(menu.lv) && menu.tier === '白银 III' && /640 RP/.test(menu.rp) && /距晋级 30 RP/.test(menu.rp) && /下一段位：白银 II/.test(menu.rpTitle) && menu.sub.includes('玩家等级') && menu.rankRow.includes('白银 III') && !/青铜/.test(menu.sub), menu);
  chk(tag + ' 大厅档案卡不与下方通行证横条重叠（留出间距）', menu.gap >= 2 && menu.mtBottom <= menu.prTop, menu);
  chk(tag + ' 大厅排位进度文字完整显示（不溢出截断）', menu.rpOverflow <= 2, menu);
  await p.shot(DIR + 't103_' + tag + '_menu.png');
  // 2) 进入排位对局：HUD 排位牌分两行（段位+RP进度 / 玩家等级+军衔）
  await p.ev(`G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:true})`); await waitPlay(p);
  const hud = J(await p.ev(`JSON.stringify((()=>{
    const hr=document.getElementById('hudRank'), hb=hr.getBoundingClientRect(), cb=document.getElementById('chatBar').getBoundingClientRect();
    return {on:hr.classList.contains('on'), tier:document.getElementById('hudTier').innerText, rp:document.getElementById('hudRp').innerText, lv:document.getElementById('hudLv').innerText, hb:Math.round(hb.height), overlapChat: !(hb.right < cb.left + 1 || hb.left > cb.right - 1 || hb.bottom < cb.top + 1 || hb.top > cb.bottom - 1)};
  })())`));
  chk(tag + ' 游戏内排位 HUD：段位行显示「白银 III」+「640 RP · 距晋级 30 RP」，玩家等级另起一行（玩家 Lv.X · 军衔）', hud.on && /白银 III/.test(hud.tier) && /640 RP/.test(hud.rp) && /距晋级 30 RP/.test(hud.rp) && /^玩家 Lv\.\d+ · /.test(hud.lv), hud);
  chk(tag + ' 排位 HUD 不与聊天频道按钮重叠', !hud.overlapChat, hud);
  // 3) 暂停弹窗：按钮文案「退出战斗」，「退出战场」彻底消失
  await p.ev(`G.UI.pauseGame()`); await p.wait(300);
  const pause = J(await p.ev(`JSON.stringify((()=>{const t=document.getElementById('modal').innerText; const bs=[...document.querySelectorAll('#modalFoot button')].map(b=>b.innerText.trim()); return {txt:t.replace(/\\n/g,' | '), btns:bs, hasNew:bs.includes('退出战斗'), hasOld:t.includes('退出战场')};})())`));
  chk(tag + ' 暂停菜单按钮为「退出战斗」，不再出现「退出战场」', pause.hasNew && !pause.hasOld && pause.btns.includes('退出战斗'), pause);
  await p.shot(DIR + 't103_' + tag + '_pause.png');
  await p.ev(`G.UI.closeModal()`); await p.wait(200);
  // 4) 对局结束：先在游戏内 HUD 上显示胜利横幅（含排位晋级 白银 III → 白银 II），结算页暂隐藏
  await p.ev(`(()=>{ G.S.rp=660; G.Game.pMatch.kills=8; G.Game.pMatch.score=900; G.Game.endMatch(true,{reason:'排位验收'}); })()`);
  await p.wait(700);
  // 第 104 批：触屏按钮淡出为 CSS transition；低帧率软件渲染下 700ms 可能尚未完成过渡，轮询最多再等 900ms。
  const readEndBanner = () => p.ev(`JSON.stringify((()=>{
    const me=document.getElementById('matchEnd'), rs=document.getElementById('results'), hud=document.getElementById('hud');
    const cs=getComputedStyle(me), rcs=getComputedStyle(rs);
    const touchHidden = document.getElementById('touch') ? (+getComputedStyle(document.getElementById('touch')).opacity === 0 || getComputedStyle(document.getElementById('touch')).display==='none') : true;
    const crEl=document.getElementById('crosshair'); const cr=crEl ? (getComputedStyle(crEl).visibility==='hidden' ? 0 : +getComputedStyle(crEl).opacity) : null;
    return {on:me.classList.contains('on'), r:me.dataset.r, title:document.getElementById('meTitle').innerText, sub:document.getElementById('meSub').innerText, op:+cs.opacity, hudOn:hud.classList.contains('on'), hudEnd:hud.classList.contains('endBanner'), rsDisplay:rcs.display, rsPending:rs.classList.contains('pending'), touchHidden, cr, rp:G.S.rp, delta:G.UI.res?G.UI.res.rpDelta:0, tb:G.UI.res?G.UI.res.tierBefore:'', ta:G.UI.res?G.UI.res.tierAfter:''};
  })())`);
  let trans = J(await readEndBanner());
  for (let i = 0; i < 9 && !trans.touchHidden; i++) { await p.wait(100); trans = J(await readEndBanner()); }
  await p.shot(DIR + 't103_' + tag + '_ingame_win.png');
  chk(tag + ' 对局结束先在游戏内战场画面显示「胜利」横幅（HUD 保持可见、触屏/准心隐藏、结算页隐藏）', trans.on && trans.r === 'win' && trans.title === '胜利' && trans.op > 0.8 && trans.hudOn && trans.hudEnd && trans.rsDisplay === 'none' && trans.rsPending && trans.touchHidden && (trans.cr === null || trans.cr === 0), trans);
  chk(tag + ' 胜利横幅副标题提示排位晋级「白银 III → 白银 II」，RP 实际按结算增加', /排位晋级 白银 III → 白银 II/.test(trans.sub) && trans.tb === '白银 III' && trans.ta === '白银 II' && trans.rp === 660 + trans.delta && trans.delta > 0, trans);
  // 5) 横幅结束 → 结算页显示，玩家等级 / 排位段位 / 晋级信息分别展示
  await p.wait(1800);
  const res = J(await p.ev(`JSON.stringify((()=>{
    const rs=document.getElementById('results'), me=document.getElementById('matchEnd'); const rcs=getComputedStyle(rs);
    return {resultsDisplay:rcs.display, bannerOn:me.classList.contains('on'), lv:document.getElementById('rsLvText').innerText, rp:document.getElementById('rsRPText').innerText, cardRank:document.getElementById('rsCardRank').innerText, cardTier:document.getElementById('rsCardTier').innerText, ach:document.getElementById('rsAchList').innerText.replace(/\\n/g,' | '), title:document.getElementById('rsTitle').innerText};
  })())`));
  await p.shot(DIR + 't103_' + tag + '_results.png');
  chk(tag + ' 横幅结束后切到结算页：标题胜利、玩家等级与排位段位分行显示', res.resultsDisplay === 'flex' && !res.bannerOn && res.title === '胜利' && /^玩家等级 Lv\.\d+ · /.test(res.lv) && /排位段位：白银 II/.test(res.rp) && /晋级！原 白银 III/.test(res.rp) && /当前 \d+ RP/.test(res.rp) && /\+\d+ RP/.test(res.rp) && /距晋级 \d+ RP/.test(res.rp), res);
  chk(tag + ' 结算页标签区分「军衔 …」与「段位 …」，并列出排位晋级奖励项', /^军衔 /.test(res.cardRank) && /^段位 白银 II · \d+ RP/.test(res.cardTier) && /排位晋级：白银 III → 白银 II/.test(res.ach), res);
  // 6) 回大厅：排位段位更新为晋升后的白银 II，玩家等级不受影响
  await p.ev(`G.Game.quitBattle()`); await p.wait(500);
  const lobby2 = J(await p.ev(`JSON.stringify({tier:document.getElementById('mTier').innerText, rp:document.getElementById('mRp').innerText, lv:document.getElementById('mLevel').innerText, screen:G.UI.screen})`));
  chk(tag + ' 回到大厅：排位段位已更新为白银 II，玩家等级/军衔独立不变', lobby2.screen === 'menu' && lobby2.tier === '白银 II' && /695 RP/.test(lobby2.rp) && /^玩家等级 \d+$/.test(lobby2.lv), lobby2);
  chk(tag + ' 全程无 JS 报错', p.errors.length === 0, p.errors);
  await p.close();
}
await run('pc', { width: 1280, height: 768 });
await run('mobile', { width: 844, height: 390, mobile: true });
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL` + (fails.length ? ' :: ' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);
