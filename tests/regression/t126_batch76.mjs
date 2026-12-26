// 第 76 批验收：
// ① 小地图下方原来那行「模式 + 坐标」（9px 半透明，压在图上看着像被挡住/看不清）已取消，地图下沿干净；
// ② 「配装切换」条不再常驻 —— 只在阵亡重生（或开局）后显示 5 秒，随后自动隐藏；~ 手动切换时再显示 5 秒。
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const battle = `(()=>{const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.frozenAI=true;})()`;
const rectFn = `const r=x=>{const e=document.querySelector(x); if(!e) return null; const b=e.getBoundingClientRect(); const cs=getComputedStyle(e); return {l:Math.round(b.left),t:Math.round(b.top),w:Math.round(b.width),h:Math.round(b.height),rt:Math.round(b.right),b:Math.round(b.bottom),disp:cs.display,op:cs.opacity};};`;

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    await ev(battle); await wait(500); await ev(battle); await wait(400);
    const map = J(await ev(`JSON.stringify((()=>{${rectFn}
      const mm=document.querySelector('.hudMapWrap .mm');
      const mp=document.querySelector('#minimap'); const mr=mp.getBoundingClientRect();
      const below=document.elementFromPoint(mr.left+mr.width/2, Math.min(mr.bottom+6, innerHeight-2));
      return {mm:r('.hudMapWrap .mm'), mmModeDisp:mm?getComputedStyle(mm.querySelector('#mmMode')).display:'none',
        mapBottom:Math.round(mr.bottom), below:below?(below.id||below.className||below.tagName):'null',
        coord:document.querySelector('#mmCoord').textContent};
    })())`));
    chk(tag + ' 小地图下方「模式+坐标」行已取消（不再渲染）', !!map.mm && map.mm.disp === 'none' && map.mm.h === 0, map.mm);
    chk(tag + ' 小地图下沿不再有文字压边（紧邻下方为场景本身，无 HUD 元素）', map.below === 'scene' || map.below === 'null', map.below);

    // 配装条：开局 → 显示；5 秒后自动隐藏
    const g1 = J(await ev(`JSON.stringify((()=>{${rectFn}
      return {gt:r('#groupTip'), txt:document.querySelector('#groupTip').textContent.slice(0,26), only:(G.UI._gtUntil||0)>0};})())`));
    chk(tag + ' 开局后「配装切换」条会出现（提示一次）', g1.gt.disp !== 'none' && g1.gt.w > 0 && /配装/.test(g1.txt), g1);
    await b.shot(DIR + 't126_gt_on_' + (cfg.m ? 'mb' : 'pc') + '.png');
    await wait(5600);
    const g2 = J(await ev(`JSON.stringify((()=>{${rectFn} return {gt:r('#groupTip')};})())`));
    chk(tag + ' 5 秒后「配装切换」条自动隐藏（不再常驻挡视野）', g2.gt.disp === 'none', g2.gt);

    // 阵亡 → 重生 → 再次显示 5 秒 → 再隐藏
    await ev(`(()=>{const g=G.Game; g.subState='respawning'; g.respawnT=0.05; return 1;})()`); await wait(900);
    const g3 = J(await ev(`JSON.stringify((()=>{${rectFn} return {gt:r('#groupTip')};})())`));
    chk(tag + ' 阵亡重生后「配装切换」条重新显示 5 秒', g3.gt.disp !== 'none' && g3.gt.w > 0, g3.gt);
    await wait(5400);
    const g4 = J(await ev(`JSON.stringify((()=>{${rectFn} return {gt:r('#groupTip')};})())`));
    chk(tag + ' 重生提示 5 秒后同样自动隐藏', g4.gt.disp === 'none', g4.gt);

    // ~ 手动切换配装：也要提示 5 秒
    await ev(`(()=>{ if(G.UI.showGroupTip) G.UI.showGroupTip(5); return 1; })()`); await wait(400);
    const g5 = J(await ev(`JSON.stringify((()=>{${rectFn} return {gt:r('#groupTip')};})())`));
    chk(tag + ' ~ 手动切换配装时提示同样弹出', g5.gt.disp !== 'none' && g5.gt.w > 0, g5.gt);

    // 不遮挡关键 HUD：配装条不得压住小地图 / 聊天条 / 开火键
    const noOverlap = J(await ev(`JSON.stringify((()=>{${rectFn}
      const gt=document.querySelector('#groupTip').getBoundingClientRect();
      const hit=(x,y)=>{const e=document.elementFromPoint(x,y); return e?(e.id||e.className||e.tagName):'null';};
      const mp=document.querySelector('#minimap').getBoundingClientRect();
      const fire=document.querySelector('#btnFire'); const fr=fire?fire.getBoundingClientRect():null;
      const ov=(a,c)=>!!a&&!!c&&a.left<c.right&&a.right>c.left&&a.top<c.bottom&&a.bottom>c.top;
      return {overMap:ov(gt,mp), overFire:fr?ov(gt,fr):false, gt:[Math.round(gt.left),Math.round(gt.top),Math.round(gt.width),Math.round(gt.height)]};
    })())`));
    chk(tag + ' 配装条不压小地图、不压开火键', !noOverlap.overMap && !noOverlap.overFire, noOverlap);

    // 小地图下方「段位牌」不再被连杀奖励条压住（手机端连杀条跟随地图块下沿自动下移）
    if (cfg.m) {
      await ev(`(()=>{const g=G.Game; g.cfg.ranked=true; const hr=document.querySelector('#hudRank'); hr.classList.add('on'); return 1;})()`);
      await wait(900);
      const rk = J(await ev(`JSON.stringify((()=>{${rectFn}
        const sb=document.querySelector('#streakBtn'); sb.classList.add('ready');
        return {rank:r('#hudRank'), streak:r('#streakBtn'), chat:r('#chatBar'), mini:r('#minimap')};})())`));
      chk(tag + ' 排位段位牌完整可见（没有被连杀奖励条压住）', !!rk.rank && !!rk.streak && rk.streak.t >= rk.rank.b, rk);
      // 第 78 批：连杀提示条已搬到屏幕底部居中（5 秒后自动隐藏）→ 断言改为「在段位牌 / 小地图 / 聊天条下方且不重叠、水平居中、在屏幕底部」
      chk(tag + ' 第78批：连杀奖励条移至底部居中，不压段位牌 / 小地图 / 聊天条',
        rk.streak.t >= rk.rank.b && rk.streak.t >= rk.mini.b && rk.streak.t >= rk.chat.b &&
        Math.abs((rk.streak.l + rk.streak.w / 2) - cfg.w / 2) <= 2 && (cfg.h - rk.streak.b) <= 40, rk);
      await b.shot(DIR + 't126_ranked_mb.png');
    }
    await b.shot(DIR + 't126_final_' + (cfg.m ? 'mb' : 'pc') + '.png');

    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { fail++; fails.push(tag + ' 异常 ' + e.message); console.log('  FAIL ' + tag + ' 异常 :: ' + e.message); }
  finally { await b.close(); }
}
console.log('\n==== t126 第76批：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
