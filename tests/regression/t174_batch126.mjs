// 第 126 批（v94.32）验收：
// ① 左 Ctrl 单手战术冲刺键位改为双击左 Shift：第一次松开后 2 秒内按第二次触发；超过 2 秒不触发；长按自动重复不算双击
// ② 持续 5 秒后自动切回普通冲刺（双手抱枪，style=1）；3 秒冷却只在松开冲刺键（Shift）时才开始计时
// ③ 冷却期内双击不触发；冷却结束后可再次双击触发
// ④ 操作说明文案已同步（不再出现「左 Ctrl 单手举枪冲刺」）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1600))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：双击判定 ≤2000ms 且忽略自动重复 keydown',
  /\(_nw - this\.input\.sprintTapT\) <= 2000/.test(HTML) && /if \(e\.repeat\) return;/.test(HTML) && /sprintStyle = _tacGo \? 0 : 1/.test(HTML));
chk('源码：松开 Shift 时才启动 3 秒冷却（_tacExhausted / _tacSprinting 分支），5 秒耗尽不立即冷却',
  /else if \(_p\._tacExhausted\) \{ _p\._tacExhausted = false; if \(!\(_p\._tacCd > 0\)\) _p\._tacCd = 3\.0; \}/.test(HTML)
  && /p\._tacT = 0; p\._tacSprinting = false; p\._tacExhausted = true;/.test(HTML));
chk('源码：操作说明已改为「双击左 Shift 单手举枪战术冲刺」，不再提示左 Ctrl 单手举枪冲刺',
  /双击左 Shift/.test(HTML) && /单手举枪战术冲刺/.test(HTML) && !/左 Ctrl 单手举枪冲刺/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const rt = J(await ev(`JSON.stringify((()=>{
      const g = G.Game, out = {};
      g.startBattle({ mode: 'war', mapId: 'island', diff: 1, ranked: false, training: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false; g.isTouch = false;
      const p = g.player;
      const K = (type, code, rep) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true, repeat: !!rep }));
      const reset = () => {
        p.pos.set(-12, 0, -18); p.yaw = 0; p.pitch = 0; p.vel.x = 0; p.vel.z = 0; p.stance = 'stand'; p.slideT = 0; p.slideCd = 0;
        p.onGround = true; p.alive = true; p.hp = p.maxHp; p.sprinting = false; p._sprintWas = false; p._sprintFixedStyle = null;
        p._tacT = 0; p._tacCd = 0; p._tacSprinting = false; p._tacExhausted = false; p.slot = 0; p.applySlot(0);
        g.keys = { KeyW: true }; g.input.sprintHeld = false; g.input.sprintShift = false; g.input.sprintStyle = null; g.input.sprintTapT = 0; g.input.sprintCtrl = false; g.input.sprintLatch = false;
      };
      const step = (n, dt) => { dt = dt || 0.05; for (let i = 0; i < n; i++) { g.time += dt; g.updatePlayer(dt); } };
      const snap = () => ({ spd: +p.speedNow.toFixed(3), style: p._sprintStyle, on: !!p._tacSprinting, exhaust: !!p._tacExhausted, t: +(p._tacT || 0).toFixed(2), cd: +(p._tacCd || 0).toFixed(2), sprint: !!p.sprinting, inputStyle: g.input.sprintStyle });

      // 基准普通移动速度
      reset(); step(6); out.base = +p.speedNow.toFixed(3);
      // 1) 2 秒内双击 Shift → 触发战术冲刺（单手 style=0，+50%）
      reset(); K('keydown', 'ShiftLeft'); K('keyup', 'ShiftLeft'); K('keydown', 'ShiftLeft'); step(4); out.t0 = snap();
      // 2) 5 秒耗尽 → 自动切回普通冲刺（style=1，+30%）；仍按住 Shift，冷却不开始
      step(100); out.t5 = snap();
      // 3) 继续按住 Shift 3 秒 → 仍在普通冲刺，冷却仍未开始
      step(60); out.hold = snap();
      // 4) 松开 Shift → 冷却 3 秒立即开始
      K('keyup', 'ShiftLeft'); out.rel = { cd: +(p._tacCd || 0).toFixed(2), exhaust: !!p._tacExhausted, held: g.input.sprintHeld };
      // 5) 冷却中再次双击 → 不触发
      step(10); K('keydown', 'ShiftLeft'); K('keyup', 'ShiftLeft'); K('keydown', 'ShiftLeft'); step(4); out.coolTap = snap(); K('keyup', 'ShiftLeft');
      // 6) 冷却结束（松开已满 3 秒）→ 再次双击可触发
      step(70); out.cdEnd = { cd: +(p._tacCd || 0).toFixed(2) };
      reset(); K('keydown', 'ShiftLeft'); K('keyup', 'ShiftLeft'); K('keydown', 'ShiftLeft'); step(4); out.again = snap(); K('keyup', 'ShiftLeft');
      // 7) 松开超过 2 秒后才按第二次 → 不触发
      reset(); K('keydown', 'ShiftLeft'); step(1); K('keyup', 'ShiftLeft');
      g.input.sprintTapT = performance.now() - 2050; K('keydown', 'ShiftLeft'); step(4); out.late = snap(); K('keyup', 'ShiftLeft');
      // 8) 长按自动重复 keydown 不算第二次按下
      reset(); K('keydown', 'ShiftLeft'); K('keyup', 'ShiftLeft'); K('keydown', 'ShiftLeft', true); step(4); out.repeat = snap(); K('keyup', 'ShiftLeft');
      // 9) 提前松开：战术冲刺中松开 → 立即进入 3 秒冷却
      reset(); K('keydown', 'ShiftLeft'); K('keyup', 'ShiftLeft'); K('keydown', 'ShiftLeft'); step(4); K('keyup', 'ShiftLeft');
      out.earlyRel = { cd: +(p._tacCd || 0).toFixed(2), on: !!p._tacSprinting };
      return out;
    })())`));
    chk(tag + ' 2 秒内双击 Shift：触发单手战术冲刺（+50%，style=0，on=true，cd=0）', Math.abs(rt.t0.spd / rt.base - 1.50) < 0.03 && rt.t0.style === 0 && rt.t0.on === true && rt.t0.cd === 0 && rt.t0.inputStyle === 0, rt.t0);
    chk(tag + ' 持续 5 秒后自动切回普通冲刺（+30%，style=1，on=false）；仍按住 Shift 时冷却不开始（cd=0）', Math.abs(rt.t5.spd / rt.base - 1.30) < 0.03 && rt.t5.style === 1 && rt.t5.on === false && rt.t5.cd === 0 && rt.t5.exhaust === true, rt.t5);
    chk(tag + ' 5 秒耗尽后继续按住 Shift 3 秒：保持普通冲刺且仍不冷却', Math.abs(rt.hold.spd / rt.base - 1.30) < 0.03 && rt.hold.cd === 0 && rt.hold.sprint === true, rt.hold);
    chk(tag + ' 松开 Shift 瞬间才启动 3 秒冷却（cd=3）', rt.rel.cd > 2.9 && rt.rel.cd <= 3.0 && rt.rel.exhaust === false && rt.rel.held === false, rt.rel);
    chk(tag + ' 冷却期内双击 Shift 不触发战术冲刺（普通冲刺 style=1）', rt.coolTap.on === false && rt.coolTap.style === 1 && rt.coolTap.inputStyle === 1, rt.coolTap);
    chk(tag + ' 松开满 3 秒冷却结束后再次双击可触发（+50%，style=0）', rt.cdEnd.cd === 0 && Math.abs(rt.again.spd / rt.base - 1.50) < 0.03 && rt.again.style === 0 && rt.again.on === true, { end: rt.cdEnd, again: rt.again });
    chk(tag + ' 松开超过 2 秒再按第二次 Shift：不触发（普通冲刺 +30%，style=1）', Math.abs(rt.late.spd / rt.base - 1.30) < 0.03 && rt.late.style === 1 && rt.late.on === false && rt.late.cd === 0, rt.late);
    chk(tag + ' 长按自动重复 keydown 不算双击（不触发战术冲刺）', rt.repeat.on === false && rt.repeat.style === 1, rt.repeat);
    chk(tag + ' 战术冲刺中提前松开 Shift：立即结束并进入 3 秒冷却', rt.earlyRel.on === false && rt.earlyRel.cd > 2.9 && rt.earlyRel.cd <= 3.0, rt.earlyRel);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 126 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
