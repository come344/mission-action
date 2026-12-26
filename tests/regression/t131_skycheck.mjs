// 第 80 批补充：直接导出 pixelSky 展开纹理（晴天机场/沙漠/阴天装甲），检查渐变、太阳、云形、剪影。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const b = await launch({ width: 1280, height: 680, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  const shots = [
    ['airport', { sky: 0x8fb6d9, kind: 'harbor', gnd: 0x8c949a, overcast: false }],
    ['dunes', { sky: 0xd8b382, kind: 'desert', gnd: 0xb59366, overcast: false }],
    ['armor', { sky: 0x8ea1ad, kind: 'factory', gnd: 0x6f7566, overcast: true }],
    ['snow', { sky: 0xb9c8d6, kind: 'snow', gnd: 0xdbe5ec, overcast: true }],
  ];
  for (const [name, meta] of shots) {
    const dataUrl = await ev(`(()=>{ try{ G.S.settings.quality='high'; }catch(e){} const t=G.pixelSky(${JSON.stringify(meta)}); return t.image.toDataURL('image/png'); })()`);
    fs.writeFileSync(DIR + 't131_tex_' + name + '.png', Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log('saved', name);
  }
  console.log('errors:', JSON.stringify(b.errors.slice(0, 3)));
} finally { await b.close(); }
process.exit(b.errors.length ? 1 : 0);