// 第 136 批（v94.42）：训练场取消人机聊天（手动添加的人机也不发言、不回复、不闲聊）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0;
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1200))); if (ok) pass++; else fail++; };
chk('源码：第 136 批训练场取消人机聊天守卫（queueChat / updateChat / botEvent 三处）',
  /第 136 批：训练场取消人机聊天（含手动添加的人机/.test(HTML) && /第 136 批：训练场人机不主动闲聊/.test(HTML) && /第 136 批：训练场取消人机聊天\n/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game, UI = G.UI;
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 60));
      const foe = g.trainAddBot(1), ally = g.trainAddBot(0);
      const box = () => (UI.$('botChat') && UI.$('botChat').innerHTML) || '';
      out.startBoxEmpty = box() === '';
      // 直接触发 botEvent 的各类发言都应被拦截
      out.evKill = g.botEvent(foe, 'kill', 'all');
      out.evIdle = g.botEvent(ally, 'idle', 'team');
      out.evTaunt = g.botEvent(foe, 'tauntPlayer', 'all');
      // 排队 + 时间推进：队列应被清空，聊天框不出现任何内容
      g.queueChat(foe, 'kill', 0, true, 'all'); g.queueChat(ally, 'teamTalk', 0, true, 'team');
      out.qAfterQueue = (g.chatQueue || []).length;
      g.time = Math.max(g.time, 100); g.nextChatT = 0; g.nextTeamChatT = 0;
      g.updateChat(0.1); g.updateChat(0.1);
      out.qAfterUpdate = (g.chatQueue || []).length;
      out.boxAfter = box();
      out.boxHasText = box().replace(/<[^>]+>/g, '').trim().length;
      // 玩家主动发言：自己的消息可以显示，但人机不回复
      let sent = false; try { sent = g.playerSendChat('测试一下', 'all'); } catch (e) { sent = 'ERR ' + e; }
      out.playerSent = sent;
      out.qAfterPlayer = (g.chatQueue || []).length;
      const txt = box().replace(/<[^>]+>/g, '');
      out.boxOnlyPlayer = txt.indexOf('测试一下') >= 0 && txt.indexOf('测试一下') === txt.lastIndexOf('测试一下');
      // 普通 TDM 人机聊天不受影响
      g.quitBattle(true);
      g.startBattle({ mode: 'tdm', mapId: 'desert', diff: 1, ranked: false, training: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 60));
      const bots = (g.actors || []).filter(a => a && a.isBot);
      out.normalBots = bots.length;
      const before = box();
      out.normalEvent = bots.length ? g.botEvent(bots[0], 'start', 'all') : false;
      const after = box();
      out.normalChat = after.length > before.length && after !== before;
      // 非训练场 queueChat 仍会正常排队
      if (bots.length) g.queueChat(bots[0], 'cheer', 0.3, false, 'all');
      out.normalQ = (g.chatQueue || []).length;
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 训练场开局聊天框为空', R.startBoxEmpty, R);
    chk(tag + ' 训练场人机 botEvent（击杀 / 闲聊 / 嘲讽）全部被拦截', R.evKill === false && R.evIdle === false && R.evTaunt === false, R);
    chk(tag + ' 训练场 queueChat 不入队，updateChat 清空队列，聊天框无任何文本', R.qAfterQueue === 0 && R.qAfterUpdate === 0 && R.boxAfter === '' && R.boxHasText === 0, R);
    chk(tag + ' 训练场玩家发言仍可显示自己的消息，但人机不回复', R.playerSent === true && R.qAfterPlayer === 0 && R.boxOnlyPlayer, R);
    chk(tag + ' 普通 TDM：人机聊天（发言 + 排队）不受影响', R.normalBots >= 4 && R.normalEvent === true && R.normalChat === true && R.normalQ >= 1, R);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 136 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
