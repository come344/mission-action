// 第 175 批（v94.81）：第一人称左手合理握枪姿势 —— 长枪护木 C 型托握（fore）、竖前握把/火箭筒包握（vgrip）、手枪双手托握（pistol）、近战隐藏；按枪型支点贴合且手指/拇指/小臂完整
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

chk('源码：gunSupportGrip 新增 vgrip 竖前握把姿态（MP5/MP7/汤姆逊/PP-19/火箭筒），保留 fore/pistol/none',
  /function gunSupportGrip\(kind, cls, len, wide\)/.test(HTML)
  && /smg_mp5: \[0, -0\.112, -0\.25, 0\.024, 'vgrip'\]/.test(HTML)
  && /smg_mp7: \[0, -0\.118, -0\.20, 0\.022, 'vgrip'\]/.test(HTML)
  && /smg_tommy: \[0, -0\.152, -0\.23, 0\.027, 'vgrip'\]/.test(HTML)
  && /rpg7: \[0, -0\.132, -0\.14, 0\.030, 'vgrip'\]/.test(HTML)
  && /style: a\[4\] \|\| 'fore'/.test(HTML));
chk('源码：握持区段护木包围盒在合并/加瞄具前记录（buildGun.gripBox），左手按真实宽高贴合护木',
  /第 175 批：记录握持区段/.test(HTML) && /g\.userData\.gripBox = \{ minX: _gb\.min\.x, maxX: _gb\.max\.x, minY: _gb\.min\.y, maxY: _gb\.max\.y \}/.test(HTML)
  && /const gb = gun\.userData\.gripBox;/.test(HTML));
chk('源码：第一人称左手三套姿势 rig + 两段手套材质 + 换弹/冲刺/近战联动',
  /第 175 批：第一人称左手合理握枪姿势/.test(HTML) && /_vmGripLimb/.test(HTML)
  && /_vmGlovePadM = G\._vmGlovePadMat/.test(HTML)
  && /else if \(_supRoot\.style === 'vgrip'\)/.test(HTML)
  && /const _hlStyle = vm\.userData\.handLStyle \|\| 'fore';/.test(HTML)
  && /hL\.visible = _hlStyle !== 'none' && _oneF < 0\.55;/.test(HTML)
  && /handL\.userData\.rig = _supRoot\.style;/.test(HTML)
  && /handPalm = true/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // 纯模型构建检查：fore / vgrip / pistol / none
  const d = J(await ev(`JSON.stringify((()=>{
    const out = {};
    for (const wid of ['m4a1','ak47','mp5','m870','awm','glock','knife']) {
      const vm = G.buildViewmodel(wid, null, 'iron', []);
      const hL = vm.userData.handL;
      const kids = hL.children.map(c => ({ x:+c.position.x.toFixed(3), y:+c.position.y.toFixed(3), z:+c.position.z.toFixed(3), w:+c.scale.x.toFixed(3), h:+c.scale.y.toFixed(3), d:+c.scale.z.toFixed(3) }));
      const uz = new Set(kids.map(k => k.z.toFixed(2))).size, uy = new Set(kids.map(k => k.y.toFixed(2))).size;
      out[wid] = { style: vm.userData.handLStyle, rig: hL.userData.rig, n: kids.length, uz, uy,
        handPalm: !!vm.userData.handPalm, hand: hL.userData.hand, pos: hL.position.toArray().map(x=>+x.toFixed(3)),
        sup: vm.userData.supportGrip, gripBox: vm.userData.gun.userData.gripBox || null,
        kidsAbove: kids.filter(k => k.y > 0.10).length, kidsLow: kids.filter(k => k.y < 0.02).length };
    }
    return out;
  })())`));

  chk('M4A1（fore）：左手支点落在护木段、含护木真实包围盒；手部含手掌+四指+拇指+腕口+小臂（≥20 部件），四指在顶面呈 4 个不同前后位置且高于护木',
    d.m4a1.style === 'fore' && d.m4a1.n >= 20 && d.m4a1.handPalm && d.m4a1.hand && d.m4a1.hand.palm === true && d.m4a1.hand.fingers === 4 && d.m4a1.hand.thumb === 1 && d.m4a1.hand.side === 'L'
    && d.m4a1.gripBox && d.m4a1.gripBox.maxY > -0.03 && d.m4a1.kidsAbove >= 4 && d.m4a1.uz >= 5, d.m4a1);
  chk('AK-47（fore）：同样按木质护木包围盒贴合，手部部件数与四指位置完整',
    d.ak47.style === 'fore' && d.ak47.n >= 20 && d.ak47.gripBox && d.ak47.gripBox.maxY > 0.05 && d.ak47.kidsAbove >= 4 && d.ak47.uz >= 5, d.ak47);
  chk('MP5（vgrip）：竖前握把包握，四指上下分层绕握把（≥6 个不同高度层）+ 前后层，手掌/拇指齐全',
    d.mp5.style === 'vgrip' && d.mp5.n >= 18 && d.mp5.uy >= 6 && d.mp5.uz >= 6 && d.mp5.gripBox == null, d.mp5);
  chk('M870 / AWM（fore）：霰弹枪与狙击枪左手均贴合各自护木，不悬空；包围盒存在',
    d.m870.style === 'fore' && d.m870.n >= 20 && d.m870.gripBox && d.m870.gripBox.maxY > 0.03 && d.awm.style === 'fore' && d.awm.n >= 20 && d.awm.gripBox && d.awm.gripBox.maxY > 0.03, { m870: d.m870, awm: d.awm });
  chk('Glock（pistol）：左手双手托握姿势，掌背+四指横扣+拇指+腕/袖 ≥12 部件，四指分层 ≥4 层',
    d.glock.style === 'pistol' && d.glock.n >= 12 && d.glock.uy >= 4 && d.glock.kidsLow >= 4 && d.glock.gripBox == null, d.glock);
  chk('匕首（none）：近战不生成托枪左手（仅占位），rig=none',
    d.knife.style === 'none' && d.knife.rig === 'none' && d.knife.n === 1, d.knife);

  // 实机：可见性联动（长枪显示 / 近战隐藏 / 换弹下移后收 / 单手冲刺隐藏）
  await ev(`(()=>{const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false});})()`);
  for (let i = 0; i < 200; i++) { if (await ev(`!!(G.Game.player && G.Game.subState==='playing')`)) break; await wait(100); }
  const rt = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player; g.paused=true; g.frozenAI=true; g.subState='playing'; g.playerLocked=false; p.alive=true; p.hp=p.maxHp=100; p.vehicle=null; p.pos.set(0,0,-16.42); p.yaw=Math.PI; p.pitch=0; p.adsHeld=false; p.adsK=0; p.fireHeld=false; G.S.settings.thirdPerson=false;
    const out = {};
    p.equipSlot(0,'m4a1',[],'iron'); p.applySlot(0); g.buildViewmodel(); p.mag=p.wdef.mag; p.reloading=false; p.reloadT=0; p._sprintVis=0; p._sprintStyVis=0; p._sprintStyle=0; p._sprintWas=false; p.sprinting=false;
    g.updateCamera(0.016); let vm=g.viewRoot, hL=vm.userData.handL;
    out.m4 = { vis: hL.visible, baseY:+vm.userData.handLY.toFixed(3), baseZ:+vm.userData.handLZ.toFixed(3), y:+hL.position.y.toFixed(3), z:+hL.position.z.toFixed(3), style:vm.userData.handLStyle };
    // 换弹中段：左手应随持枪整体下移并后收
    p.reloading=true; p.reloadT=0.7; p.reloadT0=1; g.syncViewmodel(0.016,false);
    out.reload = { vis: hL.visible, y:+hL.position.y.toFixed(3), z:+hL.position.z.toFixed(3) };
    p.reloading=false; p.reloadT=0;
    // 近战：左手隐藏
    p.equipSlot(0,'knife',[],'iron'); p.applySlot(0); g.buildViewmodel(); p.mag=p.wdef.mag; g.updateCamera(0.016); vm=g.viewRoot; hL=vm.userData.handL;
    out.knife = { vis: hL.visible, style: vm.userData.handLStyle };
    return out;
  })())`));
  chk('实机联动：M4A1 第一人称左手可见并在护木支点，换弹时整体下移+后收（不反向抬高）',
    rt.m4 && rt.m4.vis === true && rt.m4.style === 'fore' && rt.reload && rt.reload.vis === true && rt.reload.y < rt.m4.baseY - 0.04 && rt.reload.z > rt.m4.baseZ + 0.07, rt);
  chk('实机联动：切近战匕首后第一人称左手隐藏（style=none）',
    rt.knife && rt.knife.vis === false && rt.knife.style === 'none', rt.knife);

  // 实机截图：M4A1 / MP5 / Glock 第一人称左手握枪
  const cases = ['m4a1', 'mp5', 'glock'];
  for (const wid of cases) {
    await ev(`(()=>{const g=G.Game,p=g.player; g.paused=true; g.frozenAI=true; g.subState='playing'; g.playerLocked=false; p.alive=true; p.hp=p.maxHp=100; p.vehicle=null; p.pos.set(0,0,-16.42); p.yaw=Math.PI; p.pitch=0; p.adsHeld=false; p.adsK=0; p.fireHeld=false; p.reloading=false; p.reloadT=0; G.S.settings.thirdPerson=false;
      p.equipSlot(0,'${wid}',[],'iron'); p.applySlot(0); g.buildViewmodel(); p.mag=p.wdef.mag;
      g.updateCamera(0.016); G.UI.frameHud(0.016); g.renderer.render(g.scene,g.camera);})()`);
    await wait(250); await b.shot(DIR + 't216_hand_' + wid + '_pc.png');
  }
  chk('截图后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
