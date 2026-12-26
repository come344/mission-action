// 第 79 批验收：
// ① 设置 → 🔊 音量大小（0–100 滑块，默认 100）：实时缩放 AUD.master 主增益（全部枪声/音效/音乐统一经过 master），写入存档，
//    旧存档缺省补 100，重载后保留并生效；0% 时真正静音（master=0）。
// ② 游戏内开局音乐：进入对局随机播一首战斗音乐，完整音量奏 4 秒 → 12 秒线性渐弱到无声 → 自动停止不再生成音符；
//    同一局内不重播，新开一局重新播放，回大厅恢复大厅循环音乐（不淡出）。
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
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const near = (a, b, eps = 0.002) => Math.abs(a - b) <= eps;

const html = fs.readFileSync(FILE, 'utf8');
chk('静态：设置面板含「音量大小」滑块（data-opt="volume"，0–100）', /data-opt="volume"/.test(html) && /音量大小/.test(html));
chk('静态：音乐总线接入 AUD.master（受「音量大小」统一缩放）', html.includes('this.gain.connect(AUD.master || AUD.ctx.destination)'));
chk('静态：战斗音乐淡出默认 4 秒保持 + 12 秒渐弱（hold: 4, fade: 12）', /hold: 4, fade: 12/.test(html));
chk('静态：默认设置含 volume: 100', /powerSave: true, volume: 100/.test(html));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    /* ---------- ① 音量大小 ---------- */
    const au0 = J(await ev(`JSON.stringify((()=>{
      G.audioInit(); const A=G.AUD; try { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); } catch(e){}
      return {ready:A.ready, hasCtx:!!A.ctx, state:A.ctx?A.ctx.state:null, master:A.master?+A.master.gain.value.toFixed(4):null, vol:G.S.settings.volume};
    })())`));
    await wait(160);
    const au1 = J(await ev(`JSON.stringify((()=>{ const A=G.AUD; return {state:A.ctx?A.ctx.state:null, t:A.ctx?+A.ctx.currentTime.toFixed(2):null}; })())`));
    chk(tag + ' 音频上下文就绪且运行中；默认音量 100、主增益 0.85',
      au0.ready && au0.hasCtx && au1.state === 'running' && au0.vol === 100 && near(au0.master, 0.85), { au0, au1 });

    const ui0 = J(await ev(`JSON.stringify((()=>{
      G.setVolume(100); G.UI.openSettings();
      const body=document.getElementById('modalBody');
      const inp=document.querySelector('#modalBody input[data-opt="volume"]');
      if(!inp) return {noInput:true, hasText:body?body.innerText.indexOf('音量大小')>=0:false};
      inp.scrollIntoView({block:'center'});
      const row=inp.closest('.setRow'); const lb=row?row.querySelector('span'):null;
      return {hasText:body.innerText.indexOf('音量大小')>=0, label:lb?lb.textContent.slice(0,30):'', val:inp.value, min:inp.min, max:inp.max, step:inp.step,
              txt:(document.getElementById('val_volume')||{}).textContent, vis:inp.getBoundingClientRect().width>40};
    })())`));
    chk(tag + ' 设置面板出现「🔊 音量大小」滑块：0–100、步进 5、默认 100，右侧显示 100%',
      !ui0.noInput && ui0.hasText && /音量大小/.test(ui0.label) && ui0.val === '100' && ui0.min === '0' && ui0.max === '100' && ui0.step === '5' && ui0.txt === '100%' && ui0.vis, ui0);
    await wait(350);
    await b.shot(DIR + 't129_volume_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 真实 DOM input 事件：拖到 40%
    const set1 = J(await ev(`JSON.stringify((()=>{
      const inp=document.querySelector('#modalBody input[data-opt="volume"]');
      inp.value='40'; inp.dispatchEvent(new Event('input',{bubbles:true}));
      let saved=null; try { saved=JSON.parse(localStorage.getItem('cod_op_save_v1')).settings.volume; } catch(e){}
      return {vol:G.S.settings.volume, gain:+G.AUD.master.gain.value.toFixed(4), txt:document.getElementById('val_volume').textContent, saved};
    })())`));
    chk(tag + ' 拖动到 40% → 存档 volume=40、显示 40%、主增益实时变 0.34（0.85×40%）并写入本地存档',
      set1.vol === 40 && near(set1.gain, 0.34) && set1.txt === '40%' && set1.saved === 40, set1);

    const seq = J(await ev(`JSON.stringify((()=>{
      const inp=document.querySelector('#modalBody input[data-opt="volume"]'); const out={};
      inp.value='0'; inp.dispatchEvent(new Event('input',{bubbles:true})); out.z=+G.AUD.master.gain.value.toFixed(4); out.zt=document.getElementById('val_volume').textContent;
      inp.value='65'; inp.dispatchEvent(new Event('input',{bubbles:true})); out.m=+G.AUD.master.gain.value.toFixed(4); out.mt=document.getElementById('val_volume').textContent;
      inp.value='100'; inp.dispatchEvent(new Event('input',{bubbles:true})); out.f=+G.AUD.master.gain.value.toFixed(4);
      return out;
    })())`));
    chk(tag + ' 0% → 主增益 0（完全静音）；65% → 0.5525；100% → 0.85',
      seq.z === 0 && seq.zt === '0%' && near(seq.m, 0.5525) && seq.mt === '65%' && near(seq.f, 0.85), seq);

    const edge = J(await ev(`JSON.stringify((()=>{
      const o={}; G.setVolume(150); o.hi=G.S.settings.volume; o.hg=+G.AUD.master.gain.value.toFixed(4);
      G.setVolume(-20); o.lo=G.S.settings.volume; o.lg=+G.AUD.master.gain.value.toFixed(4);
      G.setVolume(35); o.mid=G.S.settings.volume; o.mg=+G.AUD.master.gain.value.toFixed(4);
      return o;
    })())`));
    chk(tag + ' 音量边界值钳制：150→100、-20→0、35→0.2975', edge.hi === 100 && near(edge.hg, 0.85) && edge.lo === 0 && edge.lg === 0 && near(edge.mg, 0.2975), edge);
    await ev(`(()=>{ G.UI.closeModal(); G.setVolume(100); return 1; })()`);

    if (!cfg.m) {
      // 旧存档（没有 volume 字段）载入 → 自动补 100；带 volume 的存档重载后保留并生效
      await ev(`(()=>{ const raw=JSON.parse(localStorage.getItem('cod_op_save_v1')); delete raw.settings.volume; localStorage.setItem('cod_op_save_v1', JSON.stringify(raw)); try{ G.S.settings.volume=undefined; }catch(e){} return 1; })()`);
      await b.nav(url);
      for (let i = 0; i < 200; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
      const old = J(await ev(`JSON.stringify((()=>{ G.audioInit(); return {vol:G.S.settings.volume, master:+G.AUD.master.gain.value.toFixed(4)}; })())`));
      chk(tag + ' 旧存档（缺 volume 字段）载入后自动补默认 100，主增益 0.85', old.vol === 100 && near(old.master, 0.85), old);

      await ev(`(()=>{ G.setVolume(35); G.persist(); return 1; })()`);
      await b.nav(url);
      for (let i = 0; i < 200; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
      const rl = J(await ev(`JSON.stringify((()=>{ G.audioInit(); return {vol:G.S.settings.volume, master:+G.AUD.master.gain.value.toFixed(4), perc:G.volumePercent()}; })())`));
      chk(tag + ' 重载后音量设置保留（35% → 主增益 0.2975）', rl.vol === 35 && near(rl.master, 0.2975) && rl.perc === 35, rl);
      await ev(`(()=>{ G.setVolume(100); G.persist(); return 1; })()`);
    }

    /* ---------- ② 开局音乐：先播后渐渐无声 ---------- */
    const L0 = J(await ev(`JSON.stringify((()=>{
      const M=G.Music; M.hold=4; M.fade=12; M.stop(); M.ensure('lobby');
      return {playing:M.playing, scene:M.scene, fadeEnd:M._fadeEnd, hold:M.hold, fade:M.fade, enabled:M.enabled()};
    })())`));
    await wait(180);
    const L1 = J(await ev(`JSON.stringify((()=>{ const M=G.Music; return {playing:M.playing, gain:+M.gain.gain.value.toFixed(3), fadeEnd:M._fadeEnd}; })())`));
    chk(tag + ' 大厅：随机背景音乐循环播放（无淡出计划，音量 0.5）',
      L0.playing && L0.scene === 'lobby' && L0.fadeEnd === 0 && L1.playing && near(L1.gain, 0.5, 0.01), { L0, L1 });

    const S0 = J(await ev(`JSON.stringify((()=>{
      const g=G.Game, M=G.Music; M.hold=4; M.fade=12;
      g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false});
      const A=G.AUD;
      return {playing:M.playing, scene:M.scene, remain:+(M._fadeEnd - A.ctx.currentTime).toFixed(2), gain:+M.gain.gain.value.toFixed(3),
              track:M.cur?M.cur.id:null, trackName:M.cur?M.cur.name:null, timer:!!M.timer, state:g.state};
    })())`));
    chk(tag + ' 进入对局立即播放一首随机战斗音乐（playing，scene=battle，有曲名）',
      S0.playing && S0.scene === 'battle' && !!S0.track && S0.timer === true && S0.state === 'battle', S0);
    chk(tag + ' 开局音乐已排好淡出计划：完整音量 4 秒 + 12 秒渐弱（计划结束约 16 秒后）',
      S0.remain >= 13.3 && S0.remain <= 16.6 && near(S0.gain, 0.34, 0.03), S0);

    // 用缩短的时间常数真实跑一遍淡出（0.5s 保持 + 0.8s 渐弱）—— 轮询采样（手机端主线程偶尔卡顿，采样点不固定）
    await ev(`(()=>{ const M=G.Music; M.hold=1.6; M.fade=0.8; M.stop(); M.ensure('battle'); return 1; })()`);
    let peak = 0, mid = 0, f1 = null; const trace = [];
    for (let i = 0; i < 40; i++) {
      await wait(75);
      const r = J(await ev(`JSON.stringify((()=>{ const M=G.Music, A=G.AUD; return {playing:M.playing, gain:+M.gain.gain.value.toFixed(3), faded:M._faded, timer:!!M.timer, fadeEnd:M._fadeEnd, left:+(M._fadeEnd-A.ctx.currentTime).toFixed(2)}; })())`));
      trace.push([i, r.playing, r.gain]);
      if (r.gain > peak) peak = r.gain;
      if (r.playing && r.gain > 0.02 && r.gain < 0.30 && !mid) mid = r.gain;
      if (!r.playing) { f1 = r; break; }
    }
    chk(tag + ' 淡出进行中：先保持完整音量（≈0.34），随后音量随时间线性下降（中途仍有声）',
      peak >= 0.25 && peak <= 0.36 && mid > 0.02 && mid < 0.30, { peak, mid, trace: trace.slice(0, 12) });
    chk(tag + ' 渐弱到无声后自动停止：音量≈0、playing=false、本局已播完标记、定时器已清（不再生成音符）',
      !!f1 && f1.gain <= 0.001 && f1.faded === true && f1.timer === false && f1.fadeEnd === 0, f1 || trace);

    const ag = J(await ev(`JSON.stringify((()=>{ const M=G.Music; M.ensure('battle'); return {playing:M.playing, faded:M._faded, timer:!!M.timer}; })())`));
    chk(tag + ' 淡出后同一局内再次 ensure(\'battle\') 不会重播（不是一直有音乐）', ag.playing === false && ag.timer === false, ag);

    await wait(350);
    const ag2 = J(await ev(`JSON.stringify((()=>{ const M=G.Music; return {playing:M.playing, faded:M._faded}; })())`));
    chk(tag + ' 对局继续期间音乐保持静音（不会自己恢复）', ag2.playing === false, ag2);

    // 新开一局 → 重新播放并重新计时
    const nb = J(await ev(`JSON.stringify((()=>{
      const g=G.Game, M=G.Music; M.hold=4; M.fade=12;
      g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false});
      return {playing:M.playing, scene:M.scene, remain:+(M._fadeEnd-G.AUD.ctx.currentTime).toFixed(2), gain:+M.gain.gain.value.toFixed(3), track:M.cur?M.cur.id:null};
    })())`));
    chk(tag + ' 新开一局：重新随机一首开局音乐并重新计时 16 秒（音量恢复 0.34）',
      nb.playing && nb.scene === 'battle' && nb.remain >= 13.3 && nb.remain <= 16.6 && near(nb.gain, 0.34, 0.03) && !!nb.track, nb);

    // 回大厅 → 恢复大厅循环音乐（不淡出）
    const bk = J(await ev(`JSON.stringify((()=>{ const M=G.Music; M.stop(); M.ensure('lobby'); return {playing:M.playing, scene:M.scene, fadeEnd:M._fadeEnd, faded:M._faded}; })())`));
    await wait(180);
    const bk1 = J(await ev(`JSON.stringify((()=>{ const M=G.Music; return {playing:M.playing, gain:+M.gain.gain.value.toFixed(3)}; })())`));
    await wait(400);
    const bk2 = J(await ev(`JSON.stringify((()=>{ const M=G.Music; return {playing:M.playing}; })())`));
    chk(tag + ' 回到大厅：恢复大厅循环音乐（无淡出计划、音量 0.5、持续播放）',
      bk.playing && bk.scene === 'lobby' && bk.fadeEnd === 0 && bk1.playing && near(bk1.gain, 0.5, 0.01) && bk2.playing, { bk, bk1, bk2 });

    // 音量对正在播放的音乐生效：设 50% → master 0.425（音乐经 master）
    const vv = J(await ev(`JSON.stringify((()=>{ G.setVolume(50); return {master:+G.AUD.master.gain.value.toFixed(4), musicPlaying:G.Music.playing}; })())`));
    chk(tag + ' 播放中调整音量为 50%：主增益 0.425（音乐 / 音效同走主增益）', near(vv.master, 0.425) && vv.musicPlaying === true, vv);
    await ev(`(()=>{ G.setVolume(100); G.Music.hold=4; G.Music.fade=12; return 1; })()`);

    chk(tag + ' 全流程无脚本错误（结尾）', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { fail++; fails.push(tag + ' 异常 ' + e.message); console.log('  FAIL ' + tag + ' 异常 :: ' + e.message); }
  finally { await b.close(); }
}
console.log('\n==== t129 第79批：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);