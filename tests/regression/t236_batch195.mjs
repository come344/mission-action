// 第 195 批（v94.101）：单手战术冲刺（_oneF）调出左手 —— 专用自由左手（半握拳 + 小臂前半截，无肘垫/上臂），
// 位于枪身左侧靠前位置、随步伐自然摆动；双手/非冲刺/近战保持原逻辑，桌面+手机双端实机校验并截图。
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1800))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：新增单手冲刺专用左臂 sprintArmL（半握拳手掌+小臂前半截，无肘垫/上臂）并挂在 vm root.userData',
  /第 195 批：单手战术冲刺专用左手[\s\S]{0,4000}root\.add\(sprintArmL\); root\.userData\.sprintArmL = sprintArmL;/.test(HTML)
  && /sprintArmL\.userData\.sprintArm = true/.test(HTML));
{
  const a = HTML.indexOf('第 195 批：单手战术冲刺专用左手');
  const b = HTML.indexOf('root.add(sprintArmL); root.userData.sprintArmL = sprintArmL;', a);
  const seg = a >= 0 && b > a ? HTML.slice(a, b) : '';
  chk('源码：专用左臂只建手掌/四指/拇指/腕口/小臂袖，不含肘垫(elbow)/上臂(armUpper) 与 _vmGripLimb（只露前半截）',
    seg.length > 500 && !/userData\.elbow|userData\.armUpper|_vmGripLimb|armUpper\s*=\s*true|elbow\s*=\s*true/.test(seg)
    && /小臂袖（只做前半截/.test(seg) && /四指半握拳/.test(seg) && /拇指/.test(seg), { len: seg.length });
}
chk('源码：syncViewmodel 在 _oneF>=0.55 显示专用左手并随 bobT 摆动，按相机空间目标反算到 vm 局部（不受 75° 举枪旋转影响）',
  /第 195 批：单手战术冲刺 —— 左手放出来[\s\S]{0,1700}const _showSA = _hlStyleS !== 'none' && _oneF >= 0\.55;/.test(HTML)
  && /const _sw = Math\.sin\(\(p\.bobT \|\| 0\) \* 2 \+ 0\.85\);/.test(HTML)
  && /_tv\.set\(_px, _py, _pz\)\.sub\(vm\.position\)\.applyQuaternion\(_iq\);/.test(HTML)
  && /sArm\.quaternion\.copy\(_iq\)\.multiply\(_qDes\);/.test(HTML)
  && /const _saIn = clamp\(\(_oneF - 0\.55\) \/ 0\.45, 0, 1\);/.test(HTML));
chk('源码：保留原双手托枪切换阈值（t216 约定 hL.visible = _hlStyle !== "none" && _oneF < 0.55）',
  /hL\.visible = _hlStyle !== 'none' && _oneF < 0\.55;/.test(HTML));

for (const cfg of [{ w: 1280, h: 720, m: false, tag: '桌面', sfx: 'pc' }, { w: 844, h: 390, m: true, tag: '手机', sfx: 'mb' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    await ev(`(()=>{const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false});})()`);
    for (let i = 0; i < 200; i++) { if (await ev('!!(G.Game.player && G.Game.subState==="playing")')) break; await wait(100); }

    const mode1 = J(await ev(`JSON.stringify((()=>{
      const out = {};
      const g = G.Game, p = g.player;
      g.paused = true; g.frozenAI = true; g.subState = 'playing'; g.playerLocked = false;
      p.alive = true; p.hp = p.maxHp = 100; p.vehicle = null; p.pos.set(0, 0, -16.42); p.yaw = Math.PI; p.pitch = 0;
      p.adsHeld = false; p.adsK = 0; p.fireHeld = false; p.reloading = false; p.reloadT = 0; p.medT = 0; p.vaultT = 0; p.switchT = 0; p._fpThrowT = 0;
      g.input.grenadeHold = false; p.slideT = 0; p.stance = 'stand'; p._stVis = 0;
      p.sprinting = true; p.speedNow = 6; p._sprintVis = 1; p._sprintStyle = 0; p._sprintStyVis = 0; p.bobT = 0.45;
      G.S.settings.thirdPerson = false;
      const camPos = o => { const v = new THREE.Vector3(); o.getWorldPosition(v); g.camera.worldToLocal(v); return v; };
      const run = (wid, shotKey) => {
        p.equipSlot(0, wid, [], 'iron'); p.applySlot(0); g.buildViewmodel(); p.mag = p.wdef.mag;
        g.updateCamera(0.016); g.syncViewmodel(0.016, false); g.renderer.render(g.scene, g.camera);
        g.camera.updateMatrixWorld(true); g.viewRoot.updateMatrixWorld(true);
        const vm = g.viewRoot, sArm = vm.userData.sprintArmL, hL = vm.userData.handL;
        const o = { style: vm.userData.handLStyle, spOne: +(vm.userData._spOne || 0).toFixed(3), spTwo: +(vm.userData._spTwo || 0).toFixed(3),
          sVis: !!(sArm && sArm.visible), hVis: !!(hL && hL.visible), hasArm: !!sArm, hLMeshes: hL ? hL.children.length : 0 };
        if (sArm) {
          const sp = camPos(sArm), vp = camPos(vm);
          o.sArm = { x: +sp.x.toFixed(3), y: +sp.y.toFixed(3), z: +sp.z.toFixed(3) };
          o.gun = { x: +vp.x.toFixed(3), y: +vp.y.toFixed(3), z: +vp.z.toFixed(3) };
          o.gapX = +(vp.x - sp.x).toFixed(3);
          const _tf = Math.tan(g.camera.fov * Math.PI / 360), _az = Math.max(0.01, -sp.z);
          o.ndc = { x: +(sp.x / (_az * _tf * g.camera.aspect)).toFixed(3), y: +(sp.y / (_az * _tf)).toFixed(3) };
          let meshes = 0, elbows = 0, uppers = 0, sleeve = null;
          sArm.traverse(n => { if (n.isMesh) { meshes++; if (!sleeve && n.scale.z > 0.30) sleeve = n; } if (n.userData && n.userData.elbow) elbows++; if (n.userData && n.userData.armUpper) uppers++; });
          o.parts = { meshes, elbows, uppers, hasSleeve: !!sleeve };
          if (sleeve) {
            const sp2 = camPos(sArm);
            const far = sleeve.localToWorld(new THREE.Vector3(0, 0, 0.19)); g.camera.worldToLocal(far);
            o.far = { dx: +(far.x - sp2.x).toFixed(3), dy: +(far.y - sp2.y).toFixed(3), dz: +(far.z - sp2.z).toFixed(3) };
          }
        }
        return o;
      };
      out.m4a1 = run('m4a1'); out.glock = run('glock'); out.mp5 = run('mp5');
      // 步伐摆动：改变 bobT 后左臂在相机空间的 y 与朝向应随之变化
      p.equipSlot(0, 'm4a1', [], 'iron'); p.applySlot(0); g.buildViewmodel(); p.mag = p.wdef.mag;
      p.bobT = 0.45; g.updateCamera(0.016); g.syncViewmodel(0.016, false); g.camera.updateMatrixWorld(true); g.viewRoot.updateMatrixWorld(true);
      let sA = g.viewRoot.userData.sprintArmL; const aY = camPos(sA).y; const aQ = sA.getWorldQuaternion(new THREE.Quaternion());
      p.bobT = 1.25; g.syncViewmodel(0.016, false); g.camera.updateMatrixWorld(true); g.viewRoot.updateMatrixWorld(true);
      sA = g.viewRoot.userData.sprintArmL; const bY = camPos(sA).y; const bQ = sA.getWorldQuaternion(new THREE.Quaternion());
      out.bob = { aY: +aY.toFixed(3), bY: +bY.toFixed(3), dY: +(bY - aY).toFixed(3), dQ: +Math.abs(aQ.z - bQ.z).toFixed(4) };
      // 双手冲刺不受影响：_oneF=0, _twoF=1，专用左手隐藏、原托枪左手显示
      p._sprintStyle = 1; p._sprintStyVis = 1; p._sprintVis = 1; p.bobT = 0.45; g.syncViewmodel(0.016, false);
      out.twoHand = { spOne: +(g.viewRoot.userData._spOne || 0).toFixed(3), spTwo: +(g.viewRoot.userData._spTwo || 0).toFixed(3),
        sVis: !!g.viewRoot.userData.sprintArmL.visible, hVis: !!g.viewRoot.userData.handL.visible };
      // 非冲刺：专用左手隐藏、原握枪左手恢复
      p._sprintStyle = 0; p._sprintStyVis = 0; p._sprintVis = 0; p.sprinting = false; g.syncViewmodel(0.016, false);
      out.normal = { spOne: +(g.viewRoot.userData._spOne || 0).toFixed(3), sVis: !!g.viewRoot.userData.sprintArmL.visible, hVis: !!g.viewRoot.userData.handL.visible };
      // 近战（style=none）：即使冲刺也不显示任何左手
      p.equipSlot(0, 'knife', [], 'iron'); p.applySlot(0); g.buildViewmodel(); p.mag = p.wdef.mag;
      p.sprinting = true; p.speedNow = 6; p._sprintVis = 1; p._sprintStyle = 0; p._sprintStyVis = 0; g.updateCamera(0.016); g.syncViewmodel(0.016, false);
      out.knife = { style: g.viewRoot.userData.handLStyle, sVis: !!g.viewRoot.userData.sprintArmL.visible, hVis: !!g.viewRoot.userData.handL.visible };
      // 重建枪模后只有一个专用左臂（不泄漏堆积）
      p.equipSlot(0, 'm4a1', [], 'iron'); p.applySlot(0); g.buildViewmodel(); p.mag = p.wdef.mag; const oldArm = g.viewRoot.userData.sprintArmL;
      g.buildViewmodel(); let armCnt = 0; g.camera.traverse(n => { if (n.userData && n.userData.sprintArm) armCnt++; });
      out.rebuild = { armCnt, replaced: g.viewRoot.userData.sprintArmL !== oldArm };
      return out;
    })())`));

    const arms = ['m4a1', 'glock', 'mp5'];
    chk(tag + ' 单手冲刺 M4A1/Glock/MP5：_oneF=1，专用左手显示、原托枪左手隐藏，且左手无肘垫/上臂（仅前半截）',
      arms.every(k => mode1[k] && mode1[k].spOne > 0.99 && mode1[k].sVis === true && mode1[k].hVis === false
        && mode1[k].hasArm && mode1[k].parts && mode1[k].parts.elbows === 0 && mode1[k].parts.uppers === 0
        && mode1[k].parts.meshes >= 18 && mode1[k].parts.hasSleeve), mode1);
    chk(tag + ' 左手位置：在画面中下部、枪身左侧靠前（相机空间 x∈[0.11,0.22] 且在枪锚点左侧 0.10~0.28m，NDC x∈[0.05,0.40]、y∈[-0.75,-0.20]）',
      arms.every(k => { const o = mode1[k]; return o.sArm.x >= 0.11 && o.sArm.x <= 0.22 && o.sArm.y >= -0.26 && o.sArm.y <= -0.12
        && o.sArm.z >= -0.56 && o.sArm.z <= -0.45 && o.gapX >= 0.10 && o.gapX <= 0.28
        && o.ndc.x >= 0.05 && o.ndc.x <= 0.40 && o.ndc.y <= -0.20 && o.ndc.y >= -0.75; }), mode1);
    chk(tag + ' 小臂朝向：从手腕向画面左下方延伸出镜头（袖末端相对手掌 dx<-0.08、dy<-0.08）',
      arms.every(k => mode1[k].far && mode1[k].far.dx < -0.08 && mode1[k].far.dy < -0.08), arms.map(k => mode1[k].far));
    chk(tag + ' 动作随步伐自然摆动：bobT 变化时左手相机空间 y 与手腕朝向均有变化',
      mode1.bob.dY < -0.015 && mode1.bob.dQ > 0.004, mode1.bob);
    chk(tag + ' 双手冲刺/非冲刺保持原样：_twoF=1 或 _oneF=0 时专用左手隐藏、原托枪左手恢复',
      mode1.twoHand.spOne === 0 && mode1.twoHand.spTwo > 0.99 && mode1.twoHand.sVis === false && mode1.twoHand.hVis === true
      && mode1.normal.spOne === 0 && mode1.normal.sVis === false && mode1.normal.hVis === true, { two: mode1.twoHand, normal: mode1.normal });
    chk(tag + ' 近战匕首不显示左手；重建枪模只保留一个专用左臂（无对象泄漏）',
      mode1.knife.style === 'none' && mode1.knife.sVis === false && mode1.knife.hVis === false
      && mode1.rebuild.armCnt === 1 && mode1.rebuild.replaced === true, { knife: mode1.knife, rebuild: mode1.rebuild });

    // 实机截图：三种手型（长枪/手枪/竖握把冲锋枪）单手冲刺
    for (const wid of arms) {
      await ev(`(()=>{const g=G.Game,p=g.player; g.paused=true; g.frozenAI=true; g.subState='playing'; g.playerLocked=false; p.alive=true; p.hp=p.maxHp=100; p.vehicle=null; p.pos.set(0,0,-16.42); p.yaw=Math.PI; p.pitch=0; p.adsHeld=false; p.adsK=0; p.fireHeld=false; p.reloading=false; p.reloadT=0; p.medT=0; p.vaultT=0; p.switchT=0; p._fpThrowT=0; g.input.grenadeHold=false; p.slideT=0; p.stance='stand'; p._stVis=0; p.sprinting=true; p.speedNow=6; p._sprintVis=1; p._sprintStyle=0; p._sprintStyVis=0; p.bobT=0.45; G.S.settings.thirdPerson=false;
        p.equipSlot(0,'${wid}',[],'iron'); p.applySlot(0); g.buildViewmodel(); p.mag=p.wdef.mag; g.updateCamera(0.016); g.syncViewmodel(0.016,false); G.UI.frameHud(0.016); g.renderer.render(g.scene,g.camera);})()`);
      await wait(260);
      await b.shot(DIR + 't236_batch195_sprint_' + wid + '_' + cfg.sfx + '.png');
    }
    chk(tag + ' 实机截图后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    fail++; fails.push(tag + ' 异常 ' + (e && e.message || e));
    console.log('  FAIL ' + tag + ' 异常 :: ' + (e && e.stack || e));
  } finally { try { await b.close(); } catch (e) {} }
}
console.log('\n==== t236 第195批（单手战术冲刺调出左手）: ' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
