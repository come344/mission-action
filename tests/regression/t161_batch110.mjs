// 第 110 批（v94.16）大战场长时间对局无声修复验收：
// ① 根因：大战场 480 秒 24 人持续交火，手机切后台/锁屏/来电打断后 AudioContext 变 suspended 或 interrupted（iOS），
//    旧逻辑只在部分按钮点击时处理 suspended，且全局不恢复、SFX 无负载上限、节点只连不断 → 返回游戏后整局无声/节点拥堵。
// ② 修复：audioResume 统一恢复 suspended/interrupted/closed + visibility/focus/pageshow/pointerdown/touchstart/keydown 监听；
//    sfx/voiceSay 入口检查并恢复音频；大战场/装甲每秒空间音效额度 + 高频循环音节流 + 播完断开节点；音乐恢复接入 audioResume。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, '使命行动.html');
const HTML = fs.readFileSync(FILE, 'utf8');
const url = pathToFileURL(FILE).href;
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：audioResume 处理 suspended / interrupted / closed 且 audioInit 绑定全局恢复监听',
  /function audioResume\(force\)/.test(HTML) && /st === 'closed'/.test(HTML) && /ctx\.resume\(\)/.test(HTML)
  && /function bindAudioRecovery\(\)/.test(HTML) && /visibilitychange/.test(HTML) && /pageshow/.test(HTML)
  && /addEventListener\('pointerdown', kick, true\)/.test(HTML) && /addEventListener\('touchstart', kick, \{ capture: true, passive: true \}\)/.test(HTML)
  && /G\.audioResume = audioResume/.test(HTML) && /G\.bindAudioRecovery = bindAudioRecovery/.test(HTML));
chk('源码：sfx / voiceSay 入口先恢复音频；大战场 14 / 装甲 18 / 其他 24 空间音效每秒额度 + 全局 40 上限 + 高频音节流',
  /if \(!audioResume\(\)\) \{ AUD\.stats\.dropped\+\+; return; \}/.test(HTML)
  && /Game\.mode === 'war'\) \? 14 : \(\(G\.Game && G\.Game\.mode === 'armor'\) \? 18 : 24\)/.test(HTML)
  && /if \(AUD\._secN >= 40\)/.test(HTML) && /if \(AUD\._secSpatial >= _slim\)/.test(HTML)
  && /name === 'step'\) _cd = 55/.test(HTML) && /vehEngine/.test(HTML) && /_shotGap = \(G\.Game && G\.Game\.mode === 'war'\) \? 52 : 32/.test(HTML)
  && /if \(!AUD\.ready \|\| AUD\.muted \|\| !G\.S\.settings \|\| !G\.S\.settings\.sfx\) return;[\s\S]{0,40}if \(!audioResume\(\)\) return;/.test(HTML));
chk('源码：播完即断开节点（noiseBurst / tone / nz）且音乐切回前台走 audioResume',
  /src\.onended = \(\) => \{ try \{ src\.disconnect\(\); fl\.disconnect\(\); g\.disconnect\(\); \} catch \(e\) \{ \} \};/.test(HTML)
  && /o\.onended = \(\) => \{ try \{ o\.disconnect\(\); g\.disconnect\(\); \} catch \(e\) \{ \} \};/.test(HTML)
  && /if \(c\.state !== 'running'\) \{ audioResume\(\); return; \}/.test(HTML)
  && /if \(this\.playing && AUD\.ctx\) audioResume\(\);/.test(HTML));

async function runCase(label, mobile) {
  const b = await launch({ width: mobile ? 844 : 1280, height: mobile ? 390 : 720, mobile, seed: 0x110BEEF });
  const ev = b.ev, wait = b.wait;
  const P = (n) => '[' + label + '] ' + n;
  try {
    await b.nav(url);
    for (let i = 0; i < 360; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(P('启动加载完成无脚本错误'), await ev('!!(window.G&&G.AUD&&G.Game)') && b.errors.length === 0, b.errors.slice(0, 3));
    const r0 = JSON.parse(await ev(`JSON.stringify((()=>{
      G.audioInit();
      const g=G.Game; g.startBattle({mode:'war',mapId:'island',diff:1,ranked:false,training:false});
      g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; G.S.settings.sfx=true;
      const A=G.AUD; A.stats.played=0; A.stats.dropped=0; A.stats.resumes=0; A.stats.recreated=0; window.__auErr=null;
      return {c:!!(A.ctx&&A.master&&A.noise&&A.ready), mode:g.mode, actors:g.actors.length};
    })())`));
    chk(P('大战场 24 人开局音频就绪'), r0.c && r0.mode === 'war' && r0.actors === 24, r0);

    // 1) 模拟大战场中后期（背景音乐已淡出，Music.playing=false，失去唯一自动恢复入口）：AudioContext 被系统挂起
    //    → sfx 调用入口自动 resume（首个音效被丢弃，音频恢复后继续出声）
    await ev(`(()=>{ G.Music.stop(); G.Music.playing=false; return 1; })()`);
    const s1 = await ev(`(async()=>{ const A=G.AUD; await A.ctx.suspend(); A._lastResumeT=0;
      const st0=A.ctx.state, d0=A.stats.dropped, p0=A.stats.played, r0=A.stats.resumes;
      G.sfx('gunshot',{wid:'m4a1'});
      return {st0, dd:A.stats.dropped-d0, dp:A.stats.played-p0, r0}; })()`);
    await wait(700);
    const s2 = JSON.parse(await ev(`JSON.stringify((()=>{ const A=G.AUD; return {st:A.ctx&&A.ctx.state, resumes:A.stats.resumes, dropped:A.stats.dropped, err:window.__auErr}; })())`));
    chk(P('挂起后触发音效会自动恢复音频（suspended→running，首次音效丢弃、resume 计数 +1）'), s1.st0 === 'suspended' && s1.dd === 1 && s1.dp === 0 && s2.st === 'running' && s2.resumes >= 1 && !s2.err, { s1, s2 });

    // 2) 模拟从后台返回：visibilitychange（页面可见）自动恢复，无需点任何按钮
    await ev(`(async()=>{ try { await G.AUD.ctx.suspend(); } catch(e) {} return 1; })()`);
    const before2 = await ev('G.AUD.stats.resumes');
    await ev(`(()=>{ document.dispatchEvent(new Event('visibilitychange')); return 1; })()`);
    await wait(700);
    const s3 = JSON.parse(await ev(`JSON.stringify((()=>{ const A=G.AUD; return {st:A.ctx&&A.ctx.state, resumes:A.stats.resumes}; })())`));
    chk(P('切回前台 visibilitychange 自动恢复音频（不需要点击按钮）'), s3.st === 'running' && s3.resumes > before2, { before2, s3 });

    // 3) 模拟来电打断 / iOS interrupted：直接调用 audioResume 应立即 resume
    await ev(`(async()=>{ try { await G.AUD.ctx.suspend(); } catch(e) {} return 1; })()`);
    const before3 = await ev('G.AUD.stats.resumes');
    await ev(`(()=>{ window.dispatchEvent(new Event('focus')); return 1; })()`);
    await wait(700);
    const s4 = JSON.parse(await ev(`JSON.stringify((()=>{ const A=G.AUD; return {st:A.ctx&&A.ctx.state, resumes:A.stats.resumes}; })())`));
    chk(P('窗口重新获得焦点（来电/切换应用返回）自动恢复音频'), s4.st === 'running' && s4.resumes > before3, { before3, s4 });

    // 4) 大战场 24 人同时开火：每秒空间音效封顶 14、总音效封顶 40，但玩家自身音效仍优先通过
    const burst = JSON.parse(await ev(`JSON.stringify((()=>{
      const A=G.AUD, p=G.Game.player; A.stats.played=0; A.stats.dropped=0; A._secT=0; A._secN=0; A._secSpatial=0; A._lastClass={};
      for (let i=0;i<120;i++) G.sfx('gunshot',{wid:'m4a1',spatial:{x:p.pos.x+12+i*0.05,z:p.pos.z+6,y:1.4,maxDist:95}});
      const sp=A._secSpatial, playedSp=A.stats.played, dropSp=A.stats.dropped;
      G.sfx('rank'); const playerAfter = A.stats.played;
      A._lastClass={}; for (let i=0;i<10;i++) G.sfx('step'); const stepPlayed = A.stats.played - playerAfter;
      A._secT=0; A._secN=0; A._secSpatial=0;
      for (let i=0;i<60;i++) G.sfx('gunshot',{wid:'m4a1',spatial:{x:p.pos.x+20,z:p.pos.z+8,maxDist:95}});
      return {sp, playedSp, dropSp, playerAfter, stepPlayed, totalNoSpatial:A._secN, warCap:A._secSpatial, dropAll:A.stats.dropped};
    })())`));
    chk(P('大战场空间音效每秒封顶 14（不会 24 人枪声无限堆叠），玩家 rank 音效仍能通过'), burst.sp === 14 && burst.playedSp === 14 && burst.dropSp >= 106 && burst.playerAfter === 15, burst);
    chk(P('玩家脚步高频音效节流（同步 10 次仅播 1 次），单秒总音效不超过 40'), burst.stepPlayed === 1 && burst.totalNoSpatial <= 40, burst);

    // 5) 真实跑一段大战场 AI 交火，确认无异常且音频仍 running、bus 正常复位
    const sim = JSON.parse(await ev(`JSON.stringify((()=>{
      const g=G.Game, A=G.AUD; g.frozenAI=false; A.stats.played=0; A.stats.dropped=0;
      let err=null; try { for (let i=0;i<180;i++) g.updateBattle(0.05); } catch(e) { err=String(e); }
      return {err, played:A.stats.played, dropped:A.stats.dropped, sp:A._secSpatial, n:A._secN, st:A.ctx&&A.ctx.state, bus:A.bus==null, alive:g.actors.filter(a=>a.alive).length};
    })())`));
    chk(P('大战场 AI 交火 180 帧无异常；音频保持 running、单秒额度生效、AUD.bus 复位'), !sim.err && sim.st === 'running' && sim.bus && sim.played > 0 && sim.dropped > 0 && sim.n <= 40 && sim.sp <= 14, sim);

    // 6) 极端情况：AudioContext 被系统 close → 自动重建并恢复 running
    await ev(`(async()=>{ try { await G.AUD.ctx.close(); } catch(e) { window.__auErr='close:'+e; } return 1; })()`);
    await ev(`(()=>{ G.sfx('ui'); return 1; })()`);
    await wait(700);
    const rec = JSON.parse(await ev(`JSON.stringify((()=>{ const A=G.AUD; return {st:A.ctx&&A.ctx.state, ready:A.ready, recreated:A.stats.recreated, err:window.__auErr}; })())`));
    chk(P('AudioContext 被关闭后自动重建并恢复 running'), rec.st === 'running' && rec.ready && rec.recreated >= 1 && !rec.err, rec);
    chk(P('全流程无脚本错误'), b.errors.length === 0, b.errors.slice(0, 4));
  } finally { await b.close(); }
}

await runCase('手机', true);
await runCase('PC', false);
console.log('\nRESULT: ' + pass + ' PASS / ' + fail + ' FAIL' + (fail ? ' :: ' + fails.join(' ; ') : ''));
process.exit(fail ? 1 : 0);
