// 第 90 批验收：① 玩家载具改为车体朝向驾驶——W/↑ 前进、S/↓ 自由后退（不掉头）；左右方向键（A/D、←/→）只转向不驱动车辆；触屏摇杆上下油门/左右转向；② 击杀骷髅图标两个眼凹稍微分开（不再相交粘连）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(name); } };

// 静态：关键控制分支与提示存在
chk('源码：driveVehicle 支持 heading 车体朝向模式，玩家输入使用 pManual/pThrottle，转向不再产生平移；旧版世界向量接口保留给人机/自动战斗',
  /driveVehicle\(v, dt, mx, mz, opt\)/.test(HTML) && /opt && opt\.heading/.test(HTML) && /v\.pManual = true; v\.pThrottle = th; v\.pSteer = st;/.test(HTML) && /v\.yaw -= dyaw; p\.yaw -= dyaw;/.test(HTML) && /v\.pManual = false; v\.pThrottle = 0; v\.pSteer = 0;/.test(HTML) && /if \(v\.pManual\) this\.driveVehicle\(v, dt, v\.pThrottle \|\| 0, 0, \{ heading: true \}\)/.test(HTML));
chk('源码：第 96 批起骷髅改用战地 V 风格（倾斜大眼窝左右分开、含普通/爆头闪电两版），旧版眼凹路径已移除',
  /G\.SKULL_SVG_HS/.test(HTML) && /M5\.45 13\.55C5\.35 13\.1/.test(HTML) && /M18\.55 13\.55C18\.65 13\.1/.test(HTML) && !/M9\.2 10\.1C7\.8/.test(HTML) && !/M14\.8 10\.1C13\.4/.test(HTML));
chk('源码：登车提示按端区分（电脑端仅显示已登上载具名，不再输出键位操作提示；触屏保留摇杆上下/左右）',
  /G\.UI\.toast\(this\.isTouch \? '🚗 已登上「' \+ v\.def\.name \+ '」 · 摇杆上下前进\/后退、左右转向 · 点武器键切换 · F 下车' : '🚗 已登上「' \+ v\.def\.name \+ '」'\)/.test(HTML)
  && !/W\/S 前进\/后退 · A\/D 或 ←\/→ 只转向/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 200; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误（固定随机种子）', b.errors.length === 0, b.errors.slice(0, 3));

    /* ---------- ② 骷髅眼凹间距（数据 + 渲染尺寸） ---------- */
    const sk = J(await ev(`JSON.stringify((()=>{
      const svg = G.SKULL_SVG || ''; const d = ((svg.match(/ d="([^"]+)"/) || [])[1]) || '';
      const subs = d.split(/(?=M)/).filter(x => x.trim());
      const eyeBox = subs.slice(1, 3).map(sp => { const nums = (sp.match(/-?\\d+(?:\\.\\d+)?/g) || []).map(Number); const xs = nums.filter((_, i) => i % 2 === 0); const ys = nums.filter((_, i) => i % 2 === 1); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; });
      return { paths: (svg.match(/<path/g) || []).length, evenodd: /fill-rule="evenodd"/.test(svg), subs: subs.length, eyeBox,
        gap: +(eyeBox[1].x0 - eyeBox[0].x1).toFixed(2), wL: +(eyeBox[0].x1 - eyeBox[0].x0).toFixed(2), wR: +(eyeBox[1].x1 - eyeBox[1].x0).toFixed(2),
        cxL: +((eyeBox[0].x0 + eyeBox[0].x1) / 2).toFixed(2), cxR: +((eyeBox[1].x0 + eyeBox[1].x1) / 2).toFixed(2),
        overlap: eyeBox[0].x1 >= eyeBox[1].x0, inside: eyeBox[0].x0 > 2.8 && eyeBox[1].x1 < 21.2 };
    })())`));
    chk(tag + ' 骷髅仍为单头骨 path、evenodd 镂空、7 段子路径（头骨+2眼窝+鼻孔+3牙缝）',
      sk.paths === 1 && sk.evenodd && sk.subs === 7, sk);
    chk(tag + ' 两个倾斜大眼凹左右对称且分离（中心 8.08 / 15.92、间距 2.30、宽 5.54，互不相交且在头骨轮廓内）',
      Math.abs(sk.gap - 2.3) < 0.03 && Math.abs(sk.cxL - 8.08) < 0.03 && Math.abs(sk.cxR - 15.92) < 0.03 && Math.abs((sk.cxL + sk.cxR) / 2 - 12) < 0.03 &&
      Math.abs(sk.wL - 5.54) < 0.06 && Math.abs(sk.wR - 5.54) < 0.06 && sk.overlap === false && sk.inside, sk);

    // 屏幕渲染预览（普通白 / 爆头橙带闪电），截图人工复核样式与两眼间距
    const skShot = J(await ev(`JSON.stringify((()=>{
      const d = document.createElement('div'); d.id = 't141SkullDemo';
      d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#101820;display:flex;align-items:center;justify-content:center;gap:42px';
      d.innerHTML = '<div class="s1" style="color:#fff;width:150px;height:150px">' + G.SKULL_SVG + '</div><div class="s2" style="color:#f78c0b;width:150px;height:150px">' + G.SKULL_SVG_HS + '</div>';
      document.body.appendChild(d);
      d.querySelectorAll('svg').forEach(s => { s.style.width = '150px'; s.style.height = '150px'; s.style.display = 'block'; });
      const r1 = d.querySelector('.s1 svg').getBoundingClientRect(), r2 = d.querySelector('.s2 svg').getBoundingClientRect();
      return { w1: Math.round(r1.width), h1: Math.round(r1.height), w2: Math.round(r2.width), h2: Math.round(r2.height), gap: Math.round(r2.left - r1.right) };
    })())`));
    await wait(120);
    await b.shot(DIR + 't141_skull_' + (cfg.m ? 'mb' : 'pc') + '.png');
    await ev(`(()=>{ const d=document.getElementById('t141SkullDemo'); if(d) d.remove(); return 1; })()`);
    chk(tag + ' 骷髅预览渲染正常（白色普通 + 橙色闪电爆头，两枚头骨均 150×150 可见）',
      skShot.w1 === 150 && skShot.h1 === 150 && skShot.w2 === 150 && skShot.h2 === 150, skShot);

    /* ---------- ① 玩家载具驾驶方式 ---------- */
    const veh = J(await ev(`JSON.stringify((()=>{
      const g = G.Game;
      g.startBattle({ mode: 'armor', mapId: 'armorfield', diff: 1, ranked: false, training: false });
      g.frozenAI = false; g.playerLocked = false; g.subState = 'playing'; g.countdown = 0;
      const p = g.player; p.alive = true; p.hp = p.maxHp; p.smart = false; p.autoBattle = false; p.autoPath = false;
      for (const a of g.actors) if (a.isBot) a.alive = false;   // 隔离驾驶物理，避免人机抢车/干扰计时
      const v = g.vehicles.find(x => x.def.id === 'tank' && x.alive);
      if (!v) return { noTank: true };
      const entered = g.enterVehicle(p, v);
      const origTouch = g.isTouch;
      const reset = (yaw) => {
        v.pos.set(v.spawnX, 0, v.spawnZ); v.yaw = yaw || 0; v.aimYaw = v.yaw; v.aimPitch = 0; v.vel.x = 0; v.vel.z = 0; v.speedNow = 0; v.stuckT = 0;
        v.pMoveX = 0; v.pMoveZ = 0; v.pManual = false; v.pThrottle = 0; v.pSteer = 0;
        p.yaw = v.yaw; p.pitch = 0; p.adsHeld = false; p.fireHeld = false;
        g.keys = {}; g.input.joyX = 0; g.input.joyY = 0; g.isTouch = false;
      };
      const step = (n, dt = 0.05) => { for (let i = 0; i < n; i++) { g.updatePlayerVehicle(dt, p); g.updateVehicles(dt); } };
      const snap = (x0, z0, y0, py0) => ({ dx: +(v.pos.x - x0).toFixed(3), dz: +(v.pos.z - z0).toFixed(3), yaw: +v.yaw.toFixed(3), dyaw: +(v.yaw - y0).toFixed(3), pyaw: +p.yaw.toFixed(3), dpyaw: +(p.yaw - py0).toFixed(3), sp: +g.vehicles.find(x=>x===v).speedNow.toFixed(2) });
      const run = (keys, n) => { reset(0); const x0 = v.pos.x, z0 = v.pos.z; g.keys = keys; step(n); return snap(x0, z0, 0, 0); };
      const out = { entered: !!entered, mode: g.mode, map: g.map.meta.id, autoAI: g.playerAutoVehicleOn(p) };

      // 1) 左右方向键（A/D、←/→）只转车头，不驱动平移
      out.turnD = run({ KeyD: true }, 20);
      out.turnA = run({ KeyA: true }, 20);
      out.turnRight = run({ ArrowRight: true }, 20);
      out.turnLeft = run({ ArrowLeft: true }, 20);
      // 2) 纯油门：W 前进、S 后退，车头方向保持不变（倒车不掉头）
      out.fwd = run({ KeyW: true }, 20);
      out.back = run({ KeyS: true }, 20);
      out.arrowUp = run({ ArrowUp: true }, 12);
      out.arrowDown = run({ ArrowDown: true }, 12);
      // 3) 转向 + 前进 / 倒车 组合
      reset(0); { const x0 = v.pos.x, z0 = v.pos.z; g.keys = { KeyW: true, KeyD: true }; step(20); out.fwdRight = snap(x0, z0, 0, 0); }
      reset(0); { const x0 = v.pos.x, z0 = v.pos.z; g.keys = { KeyS: true, KeyD: true }; step(20); out.revRight = snap(x0, z0, 0, 0); }
      // 4) 先原地右转 0.6s，再只按 W 前进 0.6s：应沿新车头方向前进
      reset(0); { g.keys = { KeyD: true }; step(12); const yawT = v.yaw; const x0 = v.pos.x, z0 = v.pos.z; g.keys = { KeyW: true }; step(12);
        const dx = v.pos.x - x0, dz = v.pos.z - z0; const fx = -Math.sin(yawT), fz = -Math.cos(yawT);
        out.thenFwd = { yawT: +yawT.toFixed(3), dx: +dx.toFixed(3), dz: +dz.toFixed(3), align: +(dx * fx + dz * fz).toFixed(3), dist: +Math.hypot(dx, dz).toFixed(3), yawEnd: +v.yaw.toFixed(3) }; }
      // 5) 触屏摇杆：左右只转向不位移；上下控制前进/后退
      reset(0); g.isTouch = true; { const x0 = v.pos.x, z0 = v.pos.z; g.input.joyX = 1; g.input.joyY = 0; step(20); out.tJoyRight = snap(x0, z0, 0, 0); }
      reset(0); g.isTouch = true; { const x0 = v.pos.x, z0 = v.pos.z; g.input.joyX = 0; g.input.joyY = 1; step(20); out.tJoyFwd = snap(x0, z0, 0, 0); }
      reset(0); g.isTouch = true; { const x0 = v.pos.x, z0 = v.pos.z; g.input.joyX = 0; g.input.joyY = -1; step(20); out.tJoyBack = snap(x0, z0, 0, 0); }
      // 6) 旧版世界方向驱动仍留给自动战斗/人机（直接 pMove 世界向量）
      reset(0); v.pManual = false; v.pMoveX = 0; v.pMoveZ = -1; { const x0 = v.pos.x, z0 = v.pos.z; for (let i = 0; i < 12; i++) g.updateVehicles(0.05); out.legacy = { dx: +(v.pos.x - x0).toFixed(3), dz: +(v.pos.z - z0).toFixed(3) }; }
      // 7) 不同载具共用同一逻辑：步战车原地转向不移动
      const v2 = g.vehicles.find(x => x.def.id === 'ifv' && x.alive);
      if (v2) { v2.pos.set(v2.spawnX, 0, v2.spawnZ); v2.yaw = 0; v2.vel.x = 0; v2.vel.z = 0; const bak = { d: v2.driver, v: p.vehicle }; if (!v2.driver) g.enterVehicle(p, v2); const x0 = v2.pos.x, z0 = v2.pos.z, y0 = v2.yaw; g.keys = { ArrowRight: true }; for (let i = 0; i < 16; i++) { g.updatePlayerVehicle(0.05, p); g.updateVehicles(0.05); } out.ifvTurn = { dyaw: +(v2.yaw - y0).toFixed(3), moved: +Math.hypot(v2.pos.x - x0, v2.pos.z - z0).toFixed(3) }; }
      // 8) 自动战斗模式仍可用：smart=true 时手动输入被 AI 接管（pManual=false）
      reset(0); p.smart = true; g.keys = { KeyD: true }; step(2); out.aiTakeover = { auto: g.playerAutoVehicleOn(p), pManual: !!v.pManual }; p.smart = false;
      g.isTouch = origTouch; g.keys = {}; g.input.joyX = 0; g.input.joyY = 0;
      return out;
    })())`));
    chk(tag + ' 装甲模式成功登上坦克，智能战斗关闭，触发手动驾驶分支', veh.entered && veh.mode === 'armor' && veh.map === 'armorfield' && veh.autoAI === false, veh);
    if (veh.noTank) { chk(tag + ' 找到可驾驶坦克', false, veh); await b.close(); return; }
    const near0 = (o) => Math.abs(o.dx) < 0.02 && Math.abs(o.dz) < 0.02;
    chk(tag + ' D / → 右键方向：只向右旋转车头（yaw 减少）且镜头同步跟转，位置不产生驱动平移',
      veh.turnD.dyaw < -1.5 && Math.abs(veh.turnD.dyaw - veh.turnD.dpyaw) < 0.02 && near0(veh.turnD) &&
      veh.turnRight.dyaw < -1.5 && Math.abs(veh.turnRight.dyaw - veh.turnRight.dpyaw) < 0.02 && near0(veh.turnRight), { D: veh.turnD, ArrowRight: veh.turnRight });
    chk(tag + ' A / ← 左键方向：只向左旋转车头（yaw 增加）且镜头同步跟转，位置不产生驱动平移',
      veh.turnA.dyaw > 1.5 && Math.abs(veh.turnA.dyaw - veh.turnA.dpyaw) < 0.02 && near0(veh.turnA) &&
      veh.turnLeft.dyaw > 1.5 && Math.abs(veh.turnLeft.dyaw - veh.turnLeft.dpyaw) < 0.02 && near0(veh.turnLeft), { A: veh.turnA, ArrowLeft: veh.turnLeft });
    chk(tag + ' W / ↑ 自由前进：沿当前车头方向前进（yaw=0 时 dz<0），车头不转向',
      veh.fwd.dz < -2.5 && Math.abs(veh.fwd.dx) < 0.05 && Math.abs(veh.fwd.dyaw) < 0.01 && veh.fwd.dz > -4.2 && veh.fwd.sp > 4 &&
      veh.arrowUp.dz < -0.8 && Math.abs(veh.arrowUp.dx) < 0.05 && Math.abs(veh.arrowUp.dyaw) < 0.01, { W: veh.fwd, Up: veh.arrowUp });
    chk(tag + ' S / ↓ 自由后退：直接向车尾方向倒车（yaw=0 时 dz>0），不原地掉头 180°（yaw 保持 0）',
      veh.back.dz > 2.5 && Math.abs(veh.back.dx) < 0.05 && Math.abs(veh.back.dyaw) < 0.01 && veh.back.dz < 4.2 && veh.back.sp > 4 &&
      veh.arrowDown.dz > 0.8 && Math.abs(veh.arrowDown.dx) < 0.05 && Math.abs(veh.arrowDown.dyaw) < 0.01, { S: veh.back, Down: veh.arrowDown });
    chk(tag + ' 前进+右转 形成右弧线；倒车+右转 仍保持倒车（dz>0、向车尾弧线方向移动）且车头右转（不翻转成前进）',
      veh.fwdRight.dx > 0.8 && veh.fwdRight.dz < 0 && veh.fwdRight.dyaw < -1.5 && veh.fwdRight.sp > 2 &&
      veh.revRight.dyaw < -1.5 && veh.revRight.dz > 0.2 && veh.revRight.dx < -0.5 && veh.revRight.sp > 2, { fwdRight: veh.fwdRight, revRight: veh.revRight });
    chk(tag + ' 原地转向后只按 W：沿新车头方向前进（投影对齐 ≈ 位移距离，车头不再自动转回）',
      veh.thenFwd.align > 1.0 && Math.abs(veh.thenFwd.align - veh.thenFwd.dist) < 0.08 && Math.abs(veh.thenFwd.yawT - veh.thenFwd.yawEnd) < 0.02, veh.thenFwd);
    chk(tag + ' 触屏摇杆：左右只转向不位移；上下分别前进 / 后退且车头不变',
      veh.tJoyRight.dyaw < -1.5 && near0(veh.tJoyRight) &&
      veh.tJoyFwd.dz < -2.5 && Math.abs(veh.tJoyFwd.dx) < 0.05 && Math.abs(veh.tJoyFwd.dyaw) < 0.01 &&
      veh.tJoyBack.dz > 2.5 && Math.abs(veh.tJoyBack.dx) < 0.05 && Math.abs(veh.tJoyBack.dyaw) < 0.01, { right: veh.tJoyRight, fwd: veh.tJoyFwd, back: veh.tJoyBack });
    chk(tag + ' 兼容保留：旧版世界向量驱动仍可让载具移动（给 AI / 自动战斗 / 旧测试）；智能战斗开启时由 AI 接管（pManual=false）',
      veh.legacy.dz < -0.8 && Math.abs(veh.legacy.dx) < 0.1 && veh.aiTakeover.auto === true && veh.aiTakeover.pManual === false, { legacy: veh.legacy, ai: veh.aiTakeover });
    chk(tag + ' 不同载具共用逻辑：CV-90 步战车用 → 键同样只原地转向不移动',
      veh.ifvTurn && veh.ifvTurn.dyaw < -1.2 && veh.ifvTurn.moved < 0.02, veh.ifvTurn);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally {
    await b.close();
  }
}

await run('pc', { w: 1280, h: 680, m: false });
await run('mobile', { w: 844, h: 390, m: true });
console.log(`\n== 第 90 批专项：${pass} 通过 / ${fail} 失败 ==`);
if (fails.length) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
