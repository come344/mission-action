// 第 188 批（v94.94）验收：雷暴真实感升级 —— 7 类雷声（近/中/远/滚/撕裂/双响/深渊）、循环噪声长滚尾 + 多段涌动包络、
// sub-boom 二次谐波、相机相对左右声像 + 滚雷缓慢漂移、分叉闪电折线 + 夜间云层强闪 + 双闪二次脉冲、
// 8~25s 随机间隔、手机端精简声层与弱闪。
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

const KINDS = ['thunderNear', 'thunderMid', 'thunderFar', 'thunderRoll', 'thunderSharp', 'thunderDouble', 'thunderDeep'];
chk('源码：7 类雷声 case 均接入 thunderSynth；循环噪声 thNoise/thSwell 设 src.loop=true（长滚尾不再被 0.6s 缓冲截断）；sub-boom 正弦 + 三角二次谐波；撕裂簇 thCrack；lite 手机精简声层',
  KINDS.every(k => new RegExp("case '" + k + "':\\s*\\{[^}]*thunderSynth\\('" + k.replace('thunder', '').toLowerCase() + "'").test(HTML))
  && /const thunderSynth = \(kind, t0, v, opt\)/.test(HTML)
  && (HTML.match(/src\.loop = true/g) || []).length >= 2
  && /const thSwell =/.test(HTML) && /const thCrack =/.test(HTML) && /const thBoom =/.test(HTML)
  && /o2\.type = 'triangle'/.test(HTML) && /const lite = !!\(opt && opt\.lite\)/.test(HTML));
chk('源码：左右声像支持 panTo 线性漂移；_thunderPanFor 按相机右向量计算方位；_spawnThunder 7 类权重随机 + 7 类延迟/音量/漂移；双响雷写 _lightningPulse2',
  /if \(typeof opt\.panTo === 'number'\)/.test(HTML) && /linearRampToValueAtTime\(Math\.max\(-1, Math\.min\(1, opt\.panTo\)\)/.test(HTML)
  && /_thunderPanFor\(ang\)/.test(HTML) && /const dx = Math\.sin\(ang\), dz = -Math\.cos\(ang\)/.test(HTML)
  && /r < 0\.31 \? 'sharp'/.test(HTML) && /r < 0\.87 \? 'double' : 'deep'/.test(HTML)
  && /panTo: panTo, panDur: panDur, vol: vol, lite: !!this\.isTouch/.test(HTML)
  && /this\._lightningPulse2 = \(k === 'double'\) \? rnd\(0\.28, 0\.56\) : 0/.test(HTML));
chk('源码：闪电升级 —— SVG 四折线（光晕/主闪电/两分叉）_drawLightningBolt；二次脉冲 _lightningSecond 0.24s；夜间云层径向强闪 0.88；手机 normal 混合 + 弱闪 0.52 + 折线 0.55；自动间隔 8~22 可延长至 25s',
  /_drawLightningBolt\(x\)/.test(HTML) && /this\._boltHalo = mkLine\(8\.5, 0\.30\)/.test(HTML) && /this\._boltLine = mkLine\(3\.0, 0\.98\)/.test(HTML)
  && /this\._boltBranchA = mkLine\(1\.7, 0\.78\)/.test(HTML) && /this\._boltBranchB = mkLine\(1\.35, 0\.62\)/.test(HTML)
  && /this\._lightningT = 0\.24; this\._lightningTotal = 0\.24; this\._lightningSecond = true/.test(HTML)
  && /this\._night \? 0\.88 : 0\.72/.test(HTML) && /rgba\(176,212,250,0\.9\)/.test(HTML)
  && /this\.isTouch \? 'normal' : 'screen'/.test(HTML) && /this\.isTouch \? 0\.55 : 0\.95/.test(HTML)
  && /this\._thunderNext = rnd\(8, 22\)/.test(HTML) && /Math\.min\(25, this\._thunderNext \+ rnd\(1\.5, 3\.0\)\)/.test(HTML));

const b = await launch({ width: 1280, height: 720 });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  const a = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, o = {};
    g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false, weather: 'rain' });
    g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    g.updateWeather(0.016);
    const ov = document.getElementById('lightningFlash');
    o.ov = !!ov; const svg = ov && ov.querySelector('svg');
    o.svg = !!svg; o.lines = svg ? svg.querySelectorAll('polyline').length : 0;
    o.bloom = !!g._boltLine; o.point0 = g._boltLine ? g._boltLine.getAttribute('points') : '';
    // 方位声像：相反方向互为相反数，且限制在 ±0.65
    const p0 = g._thunderPanFor(0.4), p1 = g._thunderPanFor(0.4 + Math.PI);
    o.pan = [+p0.toFixed(3), +p1.toFixed(3)]; o.panSum = +(p0 + p1).toFixed(3); o.panInRange = Math.abs(p0) <= 0.651 && Math.abs(p1) <= 0.651;
    // 7 类触发：名称/延迟/漂移/脉冲
    g._thunderQueue.length = 0;
    const specs = [['near', 0.35, 0.60], ['sharp', 0.28, 0.50], ['mid', 1.10, 2.00], ['far', 2.70, 4.00], ['roll', 1.50, 2.30], ['double', 0.42, 0.82], ['deep', 3.10, 4.20]];
    o.q = {};
    for (const sp of specs) {
      g.triggerThunder(sp[0]);
      const q = g._thunderQueue[g._thunderQueue.length - 1];
      o.q[sp[0]] = { name: q.name, t: +q.t.toFixed(2), okT: q.t >= sp[1] - 0.01 && q.t <= sp[2] + 0.01, pan: +q.pan.toFixed(2), to: +q.panTo.toFixed(2), dur: q.panDur, lite: q.lite, pulse: +(g._lightningPulse2 || 0).toFixed(2) };
    }
    o.pulse2Double = o.q.double.pulse;
    g.triggerThunder('near');
    o.pulse2Near = g._lightningPulse2;
    // 双响二次脉冲：推进到 pulse2 触发
    g.triggerThunder('double');
    const p2 = g._lightningPulse2, ptsBefore = g._boltLine.getAttribute('points');
    let steps = 0; while (g._lightningPulse2 > 0 && steps < 80) { g.updateWeather(0.02); steps++; }
    o.second = g._lightningSecond; o.total2 = g._lightningTotal; o.p2 = +p2.toFixed(2);
    o.boltAfter = g._boltLine.getAttribute('points'); o.boltChanged = o.boltAfter !== ptsBefore;
    // 闪光时 overlay/折线可见，且折线 points 为合法折线
    g._thunderQueue.length = 0;
    g._lightningT = 0.44; g._lightningTotal = 0.44; g._lightningSecond = false; g._lightningPulse2 = 0;
    g.updateWeather(0.05);
    const ov2 = document.getElementById('lightningFlash');
    o.flashOp = ov2 ? parseFloat(ov2.style.opacity || '0') : -1;
    o.boltOp = g._boltSvg ? parseFloat(g._boltSvg.style.opacity || '0') : -1;
    o.boltPts = (g._boltLine.getAttribute('points') || '').split(' ').length;
    g._boltLine.setAttribute('points', '50,0 50,10');
    g._drawLightningBolt(0.32);
    o.boltRegen = (g._boltLine.getAttribute('points') || '').split(' ').length;
    // 夜间云层强闪：同样脉冲强度下夜间 overlay 亮度 > 白天，且背景为夜间冷蓝云层渐变
    g._lightningT = 0.44; g._lightningTotal = 0.44; g._lightningPulse2 = 0; g._lightningSecond = false; g._night = false; g.updateWeather(0.001); g.updateWeather(0.05);
    const dayOp = parseFloat(document.getElementById('lightningFlash').style.opacity || '0');
    const dayLit = +(g._atmoBase.lights[0].l.intensity - g._lApplied[0]).toFixed(3);
    g._lightningT = 0.44; g._lightningTotal = 0.44; g._lightningPulse2 = 0; g._lightningSecond = false; g._night = true; g.updateWeather(0.001); g.updateWeather(0.05);
    const ov3 = document.getElementById('lightningFlash');
    const nightOp = parseFloat(ov3.style.opacity || '0');
    const nightLit = +(g._atmoBase.lights[0].l.intensity - g._lApplied[0]).toFixed(3);
    o.dayOp = +dayOp.toFixed(3); o.nightOp = +nightOp.toFixed(3); o.dayLit = dayLit; o.nightLit = nightLit;
    o.nightBg = /176,\\s*212,\\s*250/.test(ov3.style.background || ''); o.nightBgRaw = (ov3.style.background || '').slice(0, 180);
    // 自动间隔 8~25s 与 7 类权重：采样 120 次
    const gaps = [], kinds = {};
    g._night = false; g._lastThunder = ''; g._thunderQueue.length = 0;
    for (let i = 0; i < 120; i++) {
      g._thunderNext = 0.0001; g.updateWeather(0.01);
      gaps.push(g._thunderNext); kinds[g._lastThunder] = (kinds[g._lastThunder] || 0) + 1;
      g._thunderQueue.length = 0;
    }
    o.gapMin = +Math.min.apply(null, gaps).toFixed(2); o.gapMax = +Math.max.apply(null, gaps).toFixed(2);
    o.gapOver22 = gaps.filter(v => v > 22).length; o.kindKinds = Object.keys(kinds); o.kindCounts = kinds;
    // 手机端：lite=true + 弱闪/普通混合
    g.isTouch = true; g._thunderNext = 0.0001; g.updateWeather(0.01);
    const qm = g._thunderQueue[g._thunderQueue.length - 1];
    o.touchLite = !!(qm && qm.lite); o.touchName = qm && qm.name;
    g._thunderQueue.length = 0; g._lightningT = 0.44; g._lightningTotal = 0.44; g._lightningSecond = false; g._lightningPulse2 = 0; g.updateWeather(0.001); g.updateWeather(0.05);
    o.touchOp = parseFloat(document.getElementById('lightningFlash').style.opacity || '0');
    o.touchBolt = parseFloat(g._boltSvg.style.opacity || '0');
    g.isTouch = false;
    // 切晴复位
    g.applyWeather('clear'); g.updateWeather(0.02);
    o.clearOp = parseFloat(document.getElementById('lightningFlash').style.opacity || '0');
    o.clearBolt = parseFloat(g._boltSvg.style.opacity || '0');
    g.applyWeather('rain'); g.updateWeather(0.016);
    return o;
  })())`));
  chk('运行时：暴雨自动创建 #lightningFlash 叠加层 + SVG 4 条折线（光晕/主闪电/两分叉），主闪电初始 points 非空',
    a.ov && a.svg && a.lines === 4 && a.bloom && a.point0.split(' ').length >= 8, a);
  chk('运行时：_thunderPanFor 相反方位声像互为相反数（|和|<0.01）且限制在 ±0.65 内（相机相对左右方位）',
    Math.abs(a.panSum) < 0.01 && a.panInRange && (Math.abs(a.pan[0]) > 0.05), a);
  chk('运行时：7 类雷声全部入队且名称/延迟区间正确（near 0.35~0.60 / sharp 0.28~0.50 / mid 1.1~2.0 / far 2.7~4.0 / roll 1.5~2.3 / double 0.42~0.82 / deep 3.1~4.2），double 写入二次脉冲，near 不写',
    a.q.near.name === 'thunderNear' && a.q.sharp.name === 'thunderSharp' && a.q.mid.name === 'thunderMid' && a.q.far.name === 'thunderFar'
    && a.q.roll.name === 'thunderRoll' && a.q.double.name === 'thunderDouble' && a.q.deep.name === 'thunderDeep'
    && Object.values(a.q).every(q => q.okT) && a.pulse2Double >= 0.28 && a.pulse2Double <= 0.56 && a.pulse2Near === 0
    && a.q.roll.dur >= 4 && a.q.deep.dur >= 5 && a.q.roll.to !== a.q.roll.pan && a.q.deep.to !== a.q.deep.pan
    && Object.values(a.q).every(q => q.to >= -0.9 && q.to <= 0.9), a);
  chk('运行时：双响雷二次脉冲触发后 _lightningSecond=true、_lightningTotal=0.24、0.24s 短闪并重新生成一条折线（points 变化）',
    a.second === true && a.total2 === 0.24 && a.p2 > 0 && a.boltChanged && a.boltAfter.split(' ').length >= 8, a);
  chk('运行时：闪光时 overlay opacity>0 且 SVG 闪电折线 opacity>0；_drawLightningBolt 生成 12 段主折线（13 个点）并可重绘',
    a.flashOp > 0.1 && a.boltOp > 0.1 && a.boltPts === 13 && a.boltRegen === 13, a);
  chk('运行时：同等脉冲下夜间云层强闪 —— overlay 亮度与场景灯光提亮均明显高于白天，且背景切换为夜间冷蓝云层渐变（176,212,250）',
    a.nightOp > a.dayOp * 1.15 && a.nightLit > a.dayLit * 1.2 && a.nightBg === true, a);
  chk('运行时：120 次自动触发间隔全部在 8~25s，存在 >22s 的长间隔；随机覆盖全部 7 类雷声（每类至少出现 1 次）',
    a.gapMin >= 8 && a.gapMax <= 25 && a.gapOver22 >= 1 && a.kindKinds.length === 7 && a.kindCounts.deep >= 1 && a.kindCounts.double >= 1 && a.kindCounts.sharp >= 1, a);
  chk('运行时：手机端（isTouch）雷声队列 lite=true，闪电 overlay 与折线亮度明显低于 PC（省电弱闪）',
    a.touchLite === true && a.touchOp > 0 && a.touchOp < a.dayOp && a.touchBolt > 0 && a.touchBolt < 0.6, a);
  chk('运行时：切晴后 overlay 与折线 opacity 全部归零', a.clearOp === 0 && a.clearBolt === 0, a);

  const pan = J(await ev(`JSON.stringify((()=>{
    const A = G.AUD; let err = null, back = false, played = 0;
    try {
      G.audioInit(); G.audioResume(); A._lastClass = {};
      const p0 = A.stats.played;
      const names = ['thunderNear', 'thunderMid', 'thunderFar', 'thunderRoll', 'thunderSharp', 'thunderDouble', 'thunderDeep'];
      names.forEach((n, i) => G.sfx(n, { pan: (i % 2 ? 1 : -1) * 0.5, panTo: (i % 2 ? -1 : 1) * 0.25, panDur: 3.0, vol: 0.5, lite: i === 6 }));
      played = A.stats.played - p0;
      back = A.bus == null;
    } catch (e) { err = String(e); }
    return { err, played, back, ready: !!A.ready, state: A.ctx && A.ctx.state };
  })())`));
  chk('运行时：7 类雷声经真实 AudioContext 全部调度成功（含 panTo 漂移与 lite 声层），不抛异常，播后 AUD.bus 复位',
    !pan.err && pan.ready && pan.played >= 7 && pan.back, pan);

  const okShot = await ev(`(async()=>{
    const g = G.Game;
    g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false, weather: 'rain' });
    g.paused = false; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    const p = g.player, map = g.map; const cx = map.terrainInfo.riverCx(10);
    p.pos.set(cx + 16, map.terrainY(cx + 16, 10), 10); p.yaw = 1.48; p.pitch = 0.06; p.onGround = true; p.vy = 0;
    G.S.settings.thirdPerson = false;
    g._night = true; g._thunderNext = 9999;
    await new Promise(r => setTimeout(r, 380));
    g.triggerThunder('sharp');
    g.updateWeather(0.04);
    g.paused = true;
    return 1;
  })()`);
  await b.shot(DIR + 't229_riverbend_lightning_pc.png');
  chk('实机循环：暴雨夜河图分叉闪电 + 云层强闪截图生成，无新增脚本错误', okShot === 1 && b.errors.length === 0, b.errors.slice(0, 3));

  console.log(`\n[${fail ? 'FAIL' : 'PASS'}] t229_batch188: ${pass}/${pass + fail} pass, ${fail} fail`);
  if (fail) { console.log('失败项：', fails); process.exitCode = 1; }
} catch (e) {
  console.error('测试异常：', e);
  process.exitCode = 1;
} finally {
  await b.close();
}
