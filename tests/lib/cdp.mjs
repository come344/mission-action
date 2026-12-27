// 极简 CDP 驱动：用软件渲染(SwiftShader)跑 WebGL，用于本地自测
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function resolveChrome() {
  const cands = [process.env.CHROME_PATH, '/usr/local/bin/chromium', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  for (const c of cands) { try { if (fs.existsSync(c)) return c; } catch (e) { } }
  // GitHub Actions / 自定义环境：在 PATH 中寻找 chrome / chromium
  for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    for (const name of ['chrome', 'chromium', 'chromium-browser', 'google-chrome']) {
      try { const c = path.join(dir, name); if (fs.existsSync(c)) return c; } catch (e) { }
    }
  }
  return process.env.CHROME_PATH || '/usr/local/bin/chromium';
}
export const CHROME_BIN = resolveChrome();

export async function launch(opts = {}) {
  const width = opts.width || 1280, height = opts.height || 640;
  const port = opts.port || (9400 + Math.floor(Math.random() * 400));
  const udd = opts.userDataDir || fs.mkdtempSync(path.join(os.tmpdir(), 'cod_cdp_'));
  const args = [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--enable-webgl', '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    `--window-size=${width},${height}`, `--remote-debugging-port=${port}`, `--user-data-dir=${udd}`,
    ...((opts.extraArgs && Array.isArray(opts.extraArgs)) ? opts.extraArgs : []), 'about:blank'
  ];
  const proc = spawn(CHROME_BIN, args, { stdio: 'ignore' });
  let list = null;
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 250));
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      list = await res.json();
      if (list && list.some(t => t.type === 'page')) break;
    } catch (e) {}
  }
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(); const logs = []; const errors = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id); pending.delete(msg.id);
      if (msg.error) rej(new Error(JSON.stringify(msg.error))); else res(msg.result);
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      const txt = (msg.params.args || []).map(a => a.value !== undefined ? String(a.value) : (a.description || '')).join(' ');
      if (msg.params.type === 'error') errors.push(txt);
      else logs.push('[' + msg.params.type + '] ' + txt);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push('EXCEPTION: ' + (d.exception && d.exception.description || d.text) + ' @' + (d.lineNumber + 1) + ':' + d.columnNumber);
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable').catch(() => {});
  // 第 89 批：默认固定随机种子（mulberry32），消除回归测试的偶发随机波动；可用 launch({ seed: 123 }) 指定或 seed:false 关闭；同时标记 navigator.webdriver=true，模拟自动化环境（新手引导不自动弹窗）
  const seed = opts.seed === false ? null : (Number.isFinite(Number(opts.seed)) ? (Number(opts.seed) >>> 0) : 0x88C0FFEE);
  const seedSrc = seed === null ? '' : `function m32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}var SEED=${seed}>>>0;Math.random=m32(SEED);window.__resetRandom=function(n){Math.random=m32((Number(n)||SEED)>>>0);};`;
  const autoSrc = `try{Object.defineProperty(Navigator.prototype,'webdriver',{get:function(){return true;},configurable:true});}catch(e){}`;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(function(){${autoSrc}${seedSrc}})();` }).catch(() => {});
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!opts.mobile, screenWidth: width, screenHeight: height });
  if (opts.mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const ev = async (expression, awaitPromise = true) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
    if (r.exceptionDetails) { const d = r.exceptionDetails; throw new Error('EVAL: ' + (d.exception && d.exception.description || d.text)); }
    return r.result && r.result.value;
  };
  const nav = async (url) => { await send('Page.navigate', { url }); await new Promise(r => setTimeout(r, 500)); };
  const resetRandom = async (n) => { try { return await ev('window.__resetRandom && window.__resetRandom(' + (Number.isFinite(Number(n)) ? (Number(n) >>> 0) : 'undefined') + ')'); } catch (e) { return null; } };
  const shot = async (file) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file; };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const click = async (x, y, opts2 = {}) => {
    const btn = opts2.button || 'left';
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: btn, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: btn, clickCount: 1 });
  };
  const clickSel = async (sel) => {
    const box = await ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; const r = el.getBoundingClientRect(); return {x: r.left + r.width/2, y: r.top + r.height/2}; })()`);
    if (!box) throw new Error('no element ' + sel);
    await click(box.x, box.y);
  };
  const key = async (code, key2, ms = 60) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: key2 || code, windowsVirtualKeyCode: 0 });
    await wait(ms);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: key2 || code });
  };
  const close = async () => { try { ws.close(); } catch (e) {} try { proc.kill('SIGKILL'); } catch (e) {} };
  return { send, ev, nav, shot, wait, click, clickSel, key, close, logs, errors, ws, proc, seed, resetRandom };
}