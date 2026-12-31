// 第 152 批（v94.58）：二次元露脸角色眼睛可爱化——缩小圆眼/去掉大块黑眼眶、柔和弯眉、水润高光、腮红与猫嘴；闭眼弯弯睫毛（64²/32² 双端，保持眨眼）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests/screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1600))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：第 152 批可爱化脸部贴图接入（小圆眼/柔和弯眉/猫嘴/弯弯闭眼睫毛，保留眨眼闭眼贴图）',
  /第 152 批：二次元正脸眼睛可爱化/.test(HTML)
  && /ell\(cx, 7\.05, 1\.58, 1\.48/.test(HTML)
  && /curve\(6\.92, 12\.0, 7\.46, 12\.88, 8\.0, 12\.0/.test(HTML)
  && /curve\(cx - 1\.55, 6\.95, cx, 9\.55, cx \+ 1\.55, 6\.95, 0x2a2029, 0\.86/.test(HTML)
  && /kind === 'face_closed'/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game;
      const animeIdx = G.OUTFITS.findIndex(o => o.anime);
      const op = G.buildOperator({ gender: 'female', outfit: animeIdx, weapon: 'm4a1', menuOnly: true, seed: 3 });
      const bl = op.userData.blink;
      out.animeIdx = animeIdx;
      out.blink = !!(bl && bl.head && bl.openM && bl.closedM && bl.mats[4] === bl.openM);
      const oc = bl.openM.map.image, cc = bl.closedM.map.image;
      const smp = (cv2, lx, ly) => Array.from(cv2.getContext('2d').getImageData(Math.floor(lx / 16 * cv2.width), Math.floor(ly / 16 * cv2.height), 1, 1).data);
      const opx = smp(oc, 3.5, 7.5), opx2 = smp(oc, 3.5, 6.5), cpx = smp(cc, 3.5, 6.5), cpx2 = smp(cc, 3.5, 7.5);
      out.tex = { w: oc.width, diffMap: bl.openM.map !== bl.closedM.map, isWhiteOpen: opx[0] > 230 && opx[1] > 230 && opx[2] > 230,
        isDarkLash: cpx2[0] < 70 && cpx2[1] < 70 && cpx2[2] < 80, eyeChanged: opx2.join() !== cpx.join(),
        open7: opx, closed6: cpx, lash7: cpx2 };
      // 左眼区域（逻辑坐标 x1.5–7 / y4.5–10.5）统计眼睛像素包围盒：旧版黑眼眶 4×5 格、新版约 3.5×2.5–2.8 格
      const metrics = (t) => {
        const im = t.getContext('2d').getImageData(0, 0, t.width, t.height).data, N = t.width, k = 16 / N;
        let x0 = 99, y0 = 99, x1 = -1, y1 = -1, n = 0, dark = 0;
        for (let y = Math.floor(4.5 / k); y < Math.floor(10.5 / k); y++) for (let x = Math.floor(1.5 / k); x < Math.floor(7 / k); x++) {
          const i = (y * N + x) * 4, r = im[i], g2 = im[i + 1], b2 = im[i + 2], lum = 0.299 * r + 0.587 * g2 + 0.114 * b2;
          const eye = lum < 145 || (r > 232 && g2 > 232 && b2 > 228) || (b2 > r + 8 && b2 > g2 - 90);
          if (eye) { n++; if (lum < 90) dark++; const lx = (x + 0.5) * k, ly = (y + 0.5) * k; if (lx < x0) x0 = lx; if (lx > x1) x1 = lx; if (ly < y0) y0 = ly; if (ly > y1) y1 = ly; }
        }
        return { N, n, dark, w: +(x1 - x0).toFixed(2), h: +(y1 - y0).toFixed(2), y0: +y0.toFixed(2), y1: +y1.toFixed(2) };
      };
      out.hi = { open: metrics(oc), closed: metrics(cc) };
      const prevQ = G.S.settings.quality;
      G.S.settings.quality = 'low';
      const lo1 = G.opPixelTex('face', 0xf0c8a0, 0x3fb8ff, 19).image, lo2 = G.opPixelTex('face_closed', 0xf0c8a0, 0x3fb8ff, 19).image;
      G.S.settings.quality = prevQ;
      out.lo = { w: lo1.width, open: metrics(lo1), closed: metrics(lo2), white: smp(lo1, 3.5, 7.5), lash: smp(lo2, 3.5, 7.5) };
      out.shared = { animeN: G.OUTFITS.filter(o => o.anime).length,
        allFace: G.OUTFITS.filter(o => o.anime).every(o => { const mm = G.opPixelTex('face', o.skin, o.eye != null ? o.eye : 0x3fb8ff, 19); return mm && mm.image && mm.image.width === oc.width; }) };
      // 眨眼材质切换仍正常（睁眼高光 → 闭眼睫毛 → 自动睁眼）
      bl.next = 0.05; bl.closed = false; bl.mats[4] = bl.openM;
      G.updateOperatorBlink(op, 0.05);
      out.blinkClosed = bl.closed && bl.mats[4] === bl.closedM;
      G.updateOperatorBlink(op, 0.2);
      out.blinkOpen = !bl.closed && bl.mats[4] === bl.openM;
      return JSON.parse(JSON.stringify(out));
    })()`);

    chk(tag + ' 露脸二次元角色带可爱脸贴图与眨眼状态，全部二次元角色共用同套高清脸贴图',
      R.blink && R.shared.animeN >= 1 && R.shared.allFace && R.tex.diffMap && R.tex.w === (cfg.m ? 32 : 64), { blink: R.blink, shared: R.shared, w: R.tex.w });
    const minOpen = cfg.m ? 20 : 40, maxOpen = cfg.m ? 60 : 180, minClosed = cfg.m ? 12 : 20, maxClosed = cfg.m ? 40 : 120;
    chk(tag + ' 眼睛缩小变圆润：睁眼包围盒高度 ≤3.3 格（旧版约 5 格）、宽度 ≤3.8 格、眼部像素显著减少（非大块黑眼眶）',
      R.hi.open.h >= 1.8 && R.hi.open.h <= 3.3 && R.hi.open.w <= 3.8 && R.hi.open.n >= minOpen && R.hi.open.n <= maxOpen,
      R.hi);
    chk(tag + ' 闭眼可爱弧线：闭眼高度收窄且睫毛仍为深色，白高光/肤色眼皮取样保持兼容',
      R.hi.closed.h <= 2.7 && R.hi.closed.n >= minClosed && R.hi.closed.n <= maxClosed && R.tex.isWhiteOpen && R.tex.isDarkLash && R.tex.eyeChanged,
      { closed: R.hi.closed, tex: R.tex });
    chk(tag + ' 手机/低画质 32² 贴图同样可爱缩小且取样正确（高光白、闭眼睫毛深色）',
      R.lo.w === 32 && R.lo.open.h <= 3.2 && R.lo.open.n <= 60 && R.lo.open.n >= 20 && R.lo.closed.h <= 2.2 && R.lo.closed.n <= 40
      && R.lo.white[0] > 230 && R.lo.white[1] > 230 && R.lo.white[2] > 230 && R.lo.lash[0] < 70 && R.lo.lash[1] < 70 && R.lo.lash[2] < 80,
      R.lo);
    chk(tag + ' 眨眼材质切换正常（闭眼→自动睁眼）', R.blinkClosed && R.blinkOpen, { closed: R.blinkClosed, open: R.blinkOpen });
    await wait(100);
    await b.shot(DIR + 't197_menu_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 152 批结果：${pass}/${fail} ==`);
if (fail) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
