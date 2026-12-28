// 第 100 批专项：冲刺准星只留中心点 / 复活 3 秒 + F（触屏按钮）立即复活 / 击杀分数与击杀播报最多 3 组 / ~ 配装组选择界面（只显示配装组，~ 或 Esc 关闭）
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
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

// ---------- 静态检查 ----------
chk('源码：冲刺准星 CSS 只隐藏四臂保留中心点；击杀分数/击杀播报均限制最多 3 组',
  /#crosshair\.sprintDot #chT,#crosshair\.sprintDot #chB,#crosshair\.sprintDot #chL,#crosshair\.sprintDot #chR\{opacity:0\}/.test(HTML)
  && /while \(box\.children\.length > 3\) box\.removeChild\(box\.firstChild\);\s*\/\/ 第 100 批：击杀分数最多同时显示 3 组/.test(HTML)
  && /while \(box\.children\.length > 3\) box\.removeChild\(box\.lastChild\);\s*\/\/ 第 100 批：击杀播报字体最多同时显示 3 组/.test(HTML));
chk('源码：复活等待统一 3.0 秒（普通/生存），KeyF 在 respawning 时立即 doRespawn，触屏有「立即复活」按钮',
  /this\.respawnT = 3\.0/.test(HTML) && /showSpawnOv\('重新部署', this\.respawnT, 3\.0\)/.test(HTML)
  && /if \(this\.subState === 'respawning'\) \{[\s\S]{0,180}this\.doRespawn\(\);/.test(HTML)
  && /id="spawnNow"/.test(HTML) && /按 F 立即复活/.test(HTML));
chk('源码：~ 键改为打开配装组选择界面，再按 ~ / Esc 关闭；选择面板只有配装组卡片（无武器列表 wcard / 不调用开背包）',
  /if \(ui && ui\.openLoadoutGroupPicker\) ui\.openLoadoutGroupPicker\(\);/.test(HTML)
  && /if \(ui\.groupPickerOpen\) ui\.closeModal\(\);/.test(HTML)
  && /openLoadoutGroupPicker\(\) \{[\s\S]*?data-act="battleGroupPick"[\s\S]*?不显示所有武器/.test(HTML)
  && !/openLoadoutGroupPicker\(\) \{[\s\S]{0,2500}?class="wcard"/.test(HTML));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  const tap = async (sel) => {
    const pt = J(await ev(`JSON.stringify((()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})())`));
    if (cfg.m) {
      await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt.x, y: pt.y }] });
      await wait(45);
      await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await b.click(pt.x, pt.y);
    await wait(220);
  };
  const startTdm = async () => ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.pendingGroup=null; return 1; })()`);
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    await startTdm(); await wait(260);

    // ---------- ① 冲刺准星：只留中心点，停止后恢复四臂 ----------
    await ev(`(()=>{const g=G.Game,p=g.player; g.playerLocked=false; g.frozenAI=true; p.pos.set(0,0,0); p.yaw=0; g.keys={}; g.keys.KeyW=true; g.input.joyX=0; g.input.joyY=${cfg.m ? 1 : 0}; g.input.${cfg.m ? 'sprintTouch' : 'sprintHeld'}=true; ${cfg.m ? '' : 'g.input.sprintStyle=1;'} return 1;})()`);
    await wait(280);
    const sp1 = J(await ev(`JSON.stringify((()=>{const g=G.Game,p=g.player,ch=document.getElementById('crosshair'); const op=id=>{const e=document.getElementById(id);return e?+getComputedStyle(e).opacity:null;}; return {sprinting:!!p.sprinting, cls:ch.classList.contains('sprintDot'), T:op('chT'),B:op('chB'),L:op('chL'),R:op('chR'),dot:op('chDot'), chOp:+getComputedStyle(ch).opacity};})())`));
    chk(tag + ' 冲刺时准星只显示中心点（四臂透明、中心点可见）', sp1.sprinting && sp1.cls && sp1.T < 0.05 && sp1.B < 0.05 && sp1.L < 0.05 && sp1.R < 0.05 && sp1.dot > 0.9 && sp1.chOp > 0.9, sp1);
    await b.shot(DIR + `t151_${cfg.m ? 'mb' : 'pc'}_sprint_dot.png`);
    await ev(`(()=>{const g=G.Game; g.keys={}; g.input.sprintHeld=false; g.input.sprintTouch=false; g.input.joyX=0; g.input.joyY=0; return 1;})()`);
    await wait(220);
    const sp2 = J(await ev(`JSON.stringify((()=>{const g=G.Game,p=g.player,ch=document.getElementById('crosshair'); const op=id=>{const e=document.getElementById(id);return e?+getComputedStyle(e).opacity:null;}; return {sprinting:!!p.sprinting, cls:ch.classList.contains('sprintDot'), T:op('chT'),B:op('chB'),L:op('chL'),R:op('chR'),dot:op('chDot')};})())`));
    chk(tag + ' 停止冲刺后准星恢复完整四臂 + 中心点', !sp2.sprinting && !sp2.cls && sp2.T > 0.9 && sp2.B > 0.9 && sp2.L > 0.9 && sp2.R > 0.9 && sp2.dot > 0.9, sp2);

    // ---------- ② 复活 3 秒 + F（触屏按钮）立即复活 ----------
    await ev(`(()=>{const g=G.Game; g.frozenAI=true; g.input.sprintHeld=false; g.input.sprintTouch=false; g.input.joyX=0; g.input.joyY=0; g.keys={}; g.player.alive=false; g.player.hp=0; g.startKillcam(null,{weapon:'m4a1'}); g.killcam.t=99; g.updateKillcam(0.02); return 1;})()`);
    await wait(140);
    const rs = J(await ev(`JSON.stringify((()=>{const g=G.Game,ov=document.getElementById('spawnOv'),sb=document.getElementById('spawnNow'); return {sub:g.subState, t:g.respawnT, alive:!!g.player.alive, ov:ov.classList.contains('on'), txt:(document.getElementById('spawnOvText')||{}).textContent||'', btnDisp:sb?getComputedStyle(sb).display:'', btnTxt:sb?sb.textContent:''};})())`));
    chk(tag + ' 阵亡后进入 3 秒复活等待：显示「重新部署 3.0s」与立即复活提示/按钮',
      rs.sub === 'respawning' && rs.t > 2.5 && rs.t <= 3.0 && rs.alive === false && rs.ov && /3\.0s|2\.[5-9]s/.test(rs.txt)
      && (cfg.m ? (rs.btnDisp !== 'none' && /立即复活/.test(rs.btnTxt)) : /按 F 立即复活/.test(rs.txt)), rs);
    await b.shot(DIR + `t151_${cfg.m ? 'mb' : 'pc'}_respawn3s.png`);
    if (cfg.m) await tap('#spawnNow'); else await b.key('KeyF', 'f', 70);
    await wait(240);
    const rs2 = J(await ev(`JSON.stringify((()=>{const g=G.Game,ov=document.getElementById('spawnOv'); return {sub:g.subState, alive:!!g.player.alive, ov:ov.classList.contains('on'), x:Math.round(g.player.pos.x), z:Math.round(g.player.pos.z)};})())`));
    chk(tag + ' ' + (cfg.m ? '触摸「立即复活」按钮' : '复活等待期间按 F') + '：立即复活进入战斗、复活遮罩关闭', rs2.sub === 'playing' && rs2.alive && !rs2.ov, rs2);

    // 不按 F 时 3 秒自然复活仍正常（计时到 0）
    await ev(`(()=>{const g=G.Game; g.player.alive=false; g.player.hp=0; g.subState='respawning'; g.respawnT=0.04; g.playerLocked=true; G.UI.showSpawnOv('重新部署',0.04,3.0); return 1;})()`);
    let rs3 = null;
    for (let i = 0; i < 30; i++) {   // 软件渲染无头环境帧率低，轮询等待倒计时归零（最多 3 秒真实时间）
      await wait(100);
      rs3 = J(await ev(`JSON.stringify((()=>{const g=G.Game; return {sub:g.subState, alive:!!g.player.alive, ov:document.getElementById('spawnOv').classList.contains('on'), t:+g.respawnT.toFixed(2)};})())`));
      if (rs3.sub === 'playing' && rs3.alive) break;
    }
    chk(tag + ' 倒计时归零后自动复活（3 秒计时流程闭环）', rs3.sub === 'playing' && rs3.alive && !rs3.ov, rs3);

    // ---------- ③ 击杀分数 / 击杀播报字体最多 3 组（骷髅同样 3 组） ----------
    const cap = J(await ev(`JSON.stringify((()=>{
      G.S.settings.scorePop = true;
      document.getElementById('scorePop').innerHTML=''; document.getElementById('killfeed').innerHTML=''; document.getElementById('killSkull').innerHTML='';
      for (let i=1;i<=5;i++) G.UI.scorePop([{label:'击杀'+i,val:100*i}]);
      for (let i=1;i<=5;i++) G.UI.killfeed('射手'+i,'M4A1','目标'+i,null,null,false);
      for (let i=1;i<=5;i++) G.UI.killSkullIcon(i%2===0);
      const sp=document.getElementById('scorePop'), kf=document.getElementById('killfeed'), ks=document.getElementById('killSkull');
      const spTxt=[...sp.children].map(x=>x.textContent), kfTxt=[...kf.children].map(x=>x.textContent), ksN=ks.children.length;
      return {spN:sp.children.length,kfN:kf.children.length,ksN,spTxt,kfTxt};
    })())`));
    chk(tag + ' 连续 5 次击杀提示：分数最多 3 组、击杀播报最多 3 组、骷髅最多 3 个（保留最新，最旧移除）',
      cap.spN === 3 && cap.kfN === 3 && cap.ksN === 3
      && cap.spTxt.every(x => /击杀[345]/.test(x)) && !cap.spTxt.some(x => /击杀[12]/.test(x) && !/击杀[345]/.test(x))
      && cap.kfTxt.every(x => /目标[345]/.test(x)) && cap.kfTxt.some(x => /目标5/.test(x)), cap);

    // ---------- ④ ~ 配装组选择界面 ----------
    const modeState = async () => J(await ev(`JSON.stringify((()=>{const g=G.Game; const m=document.getElementById('modal'); return {modal:!!G.UI.modalOpen,pick:!!G.UI.groupPickerOpen,paused:!!g.paused,title:(document.getElementById('modalTitle')||{}).textContent||'',cards:document.querySelectorAll('#modalBody .bgPickCard').length,wcards:document.querySelectorAll('#modalBody .wcard').length,body:(document.getElementById('modalBody')||{}).innerText||'',active:g.activeGroup,pending:g.pendingGroup,idx:G.S.loadoutIdx,vis:!!(m&&m.offsetParent!==null)};})())`));
    const openKey = async () => { await b.key('Backquote', '`', 70); await wait(240); };
    await openKey();
    const op = await modeState();
    chk(tag + ' 按 ~ 打开「配装组选择」界面：暂停战斗、4 个配装组卡片、0 个武器选择卡（不显示所有武器）',
      op.modal && op.pick && op.paused && op.vis && /配装组选择/.test(op.title) && op.cards === 4 && op.wcards === 0 && !/data-act="pickGun"/.test(await ev('document.getElementById("modalBody").innerHTML')), op);
    chk(tag + ' 选择面板列出四组配装名（突击组/爆破组/侦察组/火力组）并标注当前使用',
      /突击组/.test(op.body) && /爆破组/.test(op.body) && /侦察组/.test(op.body) && /火力组/.test(op.body) && /当前使用/.test(op.body), op.body);
    await b.shot(DIR + `t151_${cfg.m ? 'mb' : 'pc'}_group_picker.png`);
    await openKey();
    const cl1 = await modeState();
    chk(tag + ' 再按 ~ 关闭配装组界面并恢复战斗，未改变配装组', !cl1.modal && !cl1.pick && !cl1.paused && cl1.active === 0 && cl1.pending === null, cl1);

    await openKey();
    await b.key('Escape', 'Escape', 70); await wait(240);
    const cl2 = await modeState();
    chk(tag + ' 按 Esc 关闭配装组界面并恢复战斗', !cl2.modal && !cl2.pick && !cl2.paused, cl2);

    // 自由选择第 3 组（真实点击/触摸卡片）
    await openKey();
    const cardPt = J(await ev(`JSON.stringify((()=>{const el=document.querySelectorAll('#modalBody .bgPickCard')[2]; el.scrollIntoView({block:'center'}); const r=el.getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2,vis:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth, txt:el.innerText};})())`));
    if (cfg.m) {
      await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cardPt.x, y: cardPt.y }] }); await wait(45);
      await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await b.click(cardPt.x, cardPt.y);
    await wait(300);
    const pk = await modeState();
    const pkExtra = J(await ev(`JSON.stringify((()=>{const g=G.Game,t=(document.getElementById('toast')||{}).textContent||'',gt=(document.getElementById('groupTip')||{}).textContent||'',p=g.player; return {toast:t,gt,active:g.activeGroup,pending:g.pendingGroup,idx:G.S.loadoutIdx,primary:(G.S.loadouts[2]||{}).primary,pw:p.slots&&p.slots[0],gtDisp:getComputedStyle(document.getElementById('groupTip')).display};})())`));
    chk(tag + ' 点击第 3 组卡片：立即选择（pendingGroup=2）并关闭界面，尚未复活生效（activeGroup/index 仍为 0）',
      cardPt.vis && !pk.modal && !pk.pick && !pk.paused && pk.pending === 2 && pk.active === 0 && pk.idx === 0 && pk.wcards === 0, { cardPt, pk, pkExtra });
    chk(tag + ' 选择后提示「已选 配装3『侦察组』…下次复活生效」且配装条同步显示',
      /配装3/.test(pkExtra.toast) && /下次复活生效/.test(pkExtra.toast) && /配装3/.test(pkExtra.gt) && pkExtra.gtDisp !== 'none', pkExtra);
    // 复活时应用该组
    const ap = J(await ev(`JSON.stringify((()=>{const g=G.Game; g.doRespawn(); return {active:g.activeGroup,pending:g.pendingGroup,idx:G.S.loadoutIdx,pw:g.player.slots&&g.player.slots[0],primary:(G.S.loadouts[2]||{}).primary,alive:!!g.player.alive};})())`));
    chk(tag + ' 复活后生效：activeGroup=2、pending 清空、玩家主武器切换为第 3 组主武器', ap.active === 2 && ap.pending === null && ap.idx === 2 && ap.pw === ap.primary && ap.alive, ap);

    // 数字键 1–4 直接选择（桌面 & 手机键盘路径都验证）
    await openKey();
    await b.key('Digit1', '1', 70); await wait(260);
    const d1 = await modeState();
    chk(tag + ' 配装组界面按数字键 1 直接选择第 1 组并关闭（pendingGroup=0）', !d1.modal && !d1.pick && d1.pending === 0 && d1.active === 2, d1);

    // 禁止切配装的模式：~ 不打开面板，仅提示
    const lockShot = J(await ev(`JSON.stringify((()=>{const g=G.Game,old=G.UI.toast; let t=''; G.UI.toast=(x)=>{t=x;}; g.startBattle({mode:'shotgun',mapId:'desert',diff:1,ranked:false,training:false}); g.subState='playing'; g.playerLocked=false; g.paused=false; G.UI.openLoadoutGroupPicker(); G.UI.toast=old; return {modal:!!G.UI.modalOpen,pick:!!G.UI.groupPickerOpen,t};})())`));
    chk(tag + ' 禁止切配装的模式（霰弹对决）按 ~ 不打开配装组界面，提示模式统一规则', !lockShot.modal && !lockShot.pick && /霰弹对决/.test(lockShot.t), lockShot);

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 测试执行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}
console.log(`\n${pass}/${pass + fail} 通过` + (fails.length ? `；失败：${fails.join(' / ')}` : ''));
process.exit(fail ? 1 : 0);
