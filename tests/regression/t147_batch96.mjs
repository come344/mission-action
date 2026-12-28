// 第 96 批验收：击杀骷髅头图标改为战地 V 实素材风格 ——
// 普通击杀为白色头骨（圆颅顶中央 V 形缺口、倾斜大眼窝、倒心形鼻孔、4 颗上牙）；
// 爆头击杀为橙色头骨并在额头中央带贯通颅顶的闪电形镂空；双端渲染/堆叠/配色/镂空实测 + 截图人工复核。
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

// 静态：普通版 / 爆头闪电版定义、渲染选择与橙色爆头样式
chk('源码：新增爆头闪电版 G.SKULL_SVG_HS，killSkullIcon 按 head 选择普通/爆头两版 SVG，普通白色 / 爆头橙色 #f78c0b（旧红色已移除）',
  /G\.SKULL_SVG_HS\s*=/.test(HTML) && /it\.innerHTML\s*=\s*head\s*\?\s*G\.SKULL_SVG_HS\s*:\s*G\.SKULL_SVG/.test(HTML) &&
  /\.ksItem\.hs\{color:#f78c0b;/.test(HTML) && !/\.ksItem\.hs\{color:#ff3b30/.test(HTML));
chk('源码：普通版含中央 V 形缺口与 4 牙（3 牙缝）、爆头版含闪电折线切口，均为单 path + evenodd 24×24 透明镂空',
  /M10\.62 2\.42/.test(HTML) && /L12\.1 5\.42L10\.62 2\.42Z/.test(HTML) &&
  /L13\.42 5\.38L16\.92 5\.38L10\.45 12\.45L11\.78 7\.25L9 7\.25L10\.1 2\.38Z/.test(HTML) &&
  /fill-rule="evenodd"/.test(HTML) && /viewBox="0 0 24 24"/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 220; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① SVG 数据 / 镂空点位实测 ----------
    const sk = J(await ev(`JSON.stringify((()=>{
      const n = G.SKULL_SVG || '', h = G.SKULL_SVG_HS || '';
      const parse = (svg) => {
        const d = ((svg.match(/ d="([^"]+)"/) || [])[1]) || '';
        return { paths: (svg.match(/<path/g) || []).length, evenodd: /fill-rule="evenodd"/.test(svg), vb: /viewBox="0 0 24 24"/.test(svg),
          sub: (d.match(/M/g) || []).length, d };
      };
      const pn = parse(n), ph = parse(h);
      const probe = (sel, pts) => {
        const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:-999px;top:0;width:240px;height:240px';
        d.innerHTML = sel; document.body.appendChild(d);
        const path = d.querySelector('path'); const out = {};
        for (const k in pts) out[k] = path.isPointInFill(new DOMPoint(pts[k][0], pts[k][1]));
        const bb = path.getBBox(); d.remove();
        return { out, bb: { x: +bb.x.toFixed(2), y: +bb.y.toFixed(2), w: +bb.width.toFixed(2), h: +bb.height.toFixed(2) } };
      };
      const p0 = probe(n, { body: [12, 8], bridge: [12, 14.7], tooth: [10.8, 20.8], vNotch: [12, 3.6], eyeL: [8.08, 14.7], eyeR: [15.92, 14.7], nose: [12, 17.4], gap1: [9.7, 21], gap2: [12.07, 21], gap3: [14.36, 21] });
      const p1 = probe(h, { boltTop: [12, 3.6], boltMid: [12, 7.2], boltLow: [12, 9.5], bodyR: [15.2, 8.5], bodyLow: [12, 13.2], eyeL: [8.08, 14.7], nose: [12, 17.4], gap2: [12.07, 21] });
      return { pn: { paths: pn.paths, evenodd: pn.evenodd, vb: pn.vb, sub: pn.sub }, ph: { paths: ph.paths, evenodd: ph.evenodd, vb: ph.vb, sub: ph.sub },
        diff: pn.d !== ph.d, noSkullChar: !/☠/.test(n + h), p0, p1 };
    })())`));
    chk(tag + ' 普通/爆头均为单头骨 path（无交叉骨、无 ☠ 字符）、evenodd、24×24、7 段子路径（外轮廓+2眼+鼻孔+3牙缝），且两版路径不同',
      sk.pn.paths === 1 && sk.pn.evenodd && sk.pn.vb && sk.pn.sub === 7 &&
      sk.ph.paths === 1 && sk.ph.evenodd && sk.ph.vb && sk.ph.sub === 7 && sk.diff && sk.noSkullChar, sk);
    chk(tag + ' 普通版轮廓实测：颅顶中央 V 形缺口镂空、倾斜大眼窝 / 倒心鼻孔 / 3 条牙缝镂空，头骨实体与 4 颗牙填充',
      sk.p0.out.body === true && sk.p0.out.bridge === true && sk.p0.out.tooth === true && sk.p0.out.vNotch === false &&
      sk.p0.out.eyeL === false && sk.p0.out.eyeR === false && sk.p0.out.nose === false &&
      sk.p0.out.gap1 === false && sk.p0.out.gap2 === false && sk.p0.out.gap3 === false && sk.p0.bb.w >= 19.4 && sk.p0.bb.w <= 19.8 && sk.p0.bb.h >= 20 && sk.p0.bb.h <= 20.6,
      { pb: sk.p0, pts: sk.p0.out });
    chk(tag + ' 爆头版轮廓实测：额头闪电贯通颅顶（上/中/下三处均镂空），闪电两侧头骨与下方实体保持填充',
      sk.p1.out.boltTop === false && sk.p1.out.boltMid === false && sk.p1.out.boltLow === false &&
      sk.p1.out.bodyR === true && sk.p1.out.bodyLow === true && sk.p1.out.eyeL === false && sk.p1.out.nose === false && sk.p1.out.gap2 === false, sk.p1.out);

    // ---------- ② 大图预览截图（与参考图并排人工复核） ----------
    const pv = J(await ev(`JSON.stringify((()=>{
      const d = document.createElement('div'); d.id = 't151SkullDemo';
      d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0d131b;display:flex;align-items:center;justify-content:center;gap:56px';
      d.innerHTML = '<div class="s1" style="color:#ffffff;width:200px;height:200px">' + G.SKULL_SVG + '</div><div class="s2" style="color:#f78c0b;width:200px;height:200px">' + G.SKULL_SVG_HS + '</div>';
      document.body.appendChild(d);
      d.querySelectorAll('svg').forEach(s => { s.style.width = '200px'; s.style.height = '200px'; s.style.display = 'block'; });
      const r1 = d.querySelector('.s1 svg').getBoundingClientRect(), r2 = d.querySelector('.s2 svg').getBoundingClientRect();
      return { w1: Math.round(r1.width), h1: Math.round(r1.height), w2: Math.round(r2.width), h2: Math.round(r2.height), gap: Math.round(r2.left - r1.right) };
    })())`));
    await wait(160);
    await b.shot(DIR + 't151_skull_preview_' + (cfg.m ? 'mb' : 'pc') + '.png');
    await ev(`(()=>{ const d=document.getElementById('t151SkullDemo'); if(d) d.remove(); return 1; })()`);
    chk(tag + ' 200×200 大图预览渲染正常（白色普通 + 橙色闪电爆头并排）', pv.w1 === 200 && pv.h1 === 200 && pv.w2 === 200 && pv.h2 === 200, pv);

    // ---------- ③ 游戏内击杀堆叠：颜色 / 尺寸 / 爆头闪电版 ----------
    const st = J(await ev(`JSON.stringify((()=>{
      const g = G.Game;
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 1, ranked: false, training: false });
      g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false; g.frozenAI = true;
      const box = document.getElementById('killSkull'); box.innerHTML = '';
      G.UI.hitmarker(false, false, 20, 10); const afterHit = box.children.length;
      G.UI.hitmarker(false, true, 120, 12); G.UI.hitmarker(false, true, 120, 12); G.UI.hitmarker(true, true, 150, 30);
      const its = [...box.children];
      const n0 = its[0], n1 = its[1], hs = its[2];
      const cs0 = getComputedStyle(n0), csh = getComputedStyle(hs);
      return { afterHit, n: its.length, classes: its.map(x => x.className),
        color0: cs0.color, colorH: csh.color, w0: cs0.width, h0: cs0.height, wH: csh.width, hH: csh.height,
        svgW0: parseFloat(getComputedStyle(n0.querySelector('svg')).width), svgWH: parseFloat(getComputedStyle(hs.querySelector('svg')).width),
        typical: n0.querySelector('path').getAttribute('d') === ((G.SKULL_SVG.match(/ d="([^"]+)"/) || [])[1] || ''),
        headshot: hs.querySelector('path').getAttribute('d') === ((G.SKULL_SVG_HS.match(/ d="([^"]+)"/) || [])[1] || ''),
        hsBoltOpen: hs.querySelector('path').isPointInFill(new DOMPoint(12, 7.2)), normalBoltFilled: n0.querySelector('path').isPointInFill(new DOMPoint(12, 7.2)) };
    })())`));
    await wait(380);
    await b.shot(DIR + 't151_skull_stack_' + (cfg.m ? 'mb' : 'pc') + '.png');
    const wantSize = cfg.m ? 18 : 22;
    chk(tag + ' 游戏内击杀堆叠：普通命中不出图标；2 普通 + 1 爆头按序显示，普通白 / 爆头橙（#f78c0b）',
      st.afterHit === 0 && st.n === 3 && st.classes.join(',') === 'ksItem,ksItem,ksItem hs' &&
      st.color0 === 'rgb(255, 255, 255)' && st.colorH === 'rgb(247, 140, 11)', st);
    chk(tag + ' 普通使用无闪电版、爆头使用闪电镂空版；尺寸 ' + wantSize + 'px（手机紧凑尺寸同步）',
      st.typical === true && st.headshot === true && st.hsBoltOpen === false && st.normalBoltFilled === true &&
      parseFloat(st.w0) === wantSize && parseFloat(st.wH) === wantSize && st.svgW0 === wantSize && st.svgWH === wantSize, st);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally {
    await b.close();
  }
}

await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 96 批专项：${pass} 通过 / ${fail} 失败 ==`);
if (fails.length) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
