// 第 108 批（v94.14）验收：霓虹夜城墙壁闪烁修复
// 根因：layNight 的 8 块霓虹灯牌前表面与 addRoom 墙体外面完全共面（灯牌中心按 6.2/6.7/6.3/5.7 摆放，
//       恰好等于墙厚 0.75 的半厚 + 灯牌半厚），深度冲突导致整面墙出现粉色扫描线闪烁。
// 修复：所有灯牌按“墙体外面 + 灯牌半厚 + signGap(0.08m)”外移，与墙面留 8cm 间隙，不再共面。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const SHOT = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(name); } };

// ① 源码：layNight 灯牌块（从“第 108 批：霓虹灯牌”注释到 signs.forEach）
const fnSrc = (HTML.match(/function layNight\(B, S, R\) \{([\s\S]*?)\n\}/) || [])[1] || '';
const signBlock = (fnSrc.match(/第 108 批：霓虹灯牌[\s\S]*?signs\.forEach/) || [])[0] || '';
const rows = signBlock.split('\n').filter(l => /0xff|0x30e0ff|0x4dff9a|0xb46bff|0xffc040|0xff5a3c/.test(l));
const gapUse = (signBlock.match(/0\.175 [+-] signGap/g) || []).length;
chk('源码：layNight 霓虹灯牌全部按 墙体外面+半厚+signGap 外移，8 块都与墙面留 8cm 间隙',
  fnSrc.length > 1000 && /const signGap = 0\.08;/.test(signBlock) && gapUse === 8 && rows.length === 8
  && /6\.375/.test(signBlock) && /6\.875/.test(signBlock) && /5\.875/.test(signBlock), { rows: rows.length, gapUse, block: signBlock.slice(0, 120) });
chk('源码：旧共面坐标（-6.2 / +6.7 / -6.3 / -5.7 直接摆在墙外皮）已不存在',
  signBlock.length > 200 && !/(?:\+|-)\s*6\.2,/.test(signBlock) && !/(?:\+|-)\s*6\.7,/.test(signBlock)
  && !/(?:\+|-)\s*6\.3,/.test(signBlock) && !/(?:\+|-)\s*5\.7,/.test(signBlock), { block: signBlock });

const boot = async (b) => { await b.nav(url); for (let i = 0; i < 240; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); } };

for (const cfg of [{ w: 1280, h: 720, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await boot(b);
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'night',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.pos.x=-14; p.pos.z=-25; p.yaw=Math.PI; p.pitch=0.02; p.spawnProtect=0; })()`);
    await wait(900);
    const st = JSON.parse(await ev(`JSON.stringify((()=>{
      const g=G.Game, sc=g.map.group;
      let meshes=0, neonMat=0, bad=0;
      sc.traverse(o=>{ if(o.isMesh){ meshes++; const m=o.material; if(m && m.emissive && m.emissive.getHex()>0 && m.isMeshLambertMaterial) neonMat++; }
        if(o.position && (!Number.isFinite(o.position.x)||!Number.isFinite(o.position.y)||!Number.isFinite(o.position.z))) bad++; });
      return { map:g.map.id||g.map.meta&&g.map.meta.id, meshes, neonMat, bad, state:g.subState, err:'' };
    })())`));
    chk(tag + ' 霓虹夜城加载正常（玩家面向北侧 13×12 街区楼西墙，场景网格有效，无 NaN 位置）',
      st.map === 'night' && st.meshes > 20 && st.bad === 0 && st.state === 'playing', st);
    await b.shot(SHOT + 't159_night_wall_' + (cfg.m ? 'touch' : 'pc') + '.png');
    await wait(250);
    chk(tag + ' 霓虹夜城运行无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 测试执行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}

console.log(`\n==== t159 第108批（v94.14 霓虹夜城墙壁闪烁修复）：${pass} PASS / ${fail} FAIL ====`);
process.exit(fail ? 1 : 0);