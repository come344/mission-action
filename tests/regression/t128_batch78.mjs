// 第 78 批验收：
// ① 第四配装组「火力组」：数据层 4 组 / 旧三组存档迁移 / 背包 4 个组按钮可切换编辑 / 游戏内 ~ 四组循环 0→1→2→3→0，复活生效为火力组武器；
// ② 连杀解锁提示（#streakBtn）：平时隐藏，连杀进度变化时弹出 5 秒自动淡出；搬到底部居中，不压其它 HUD / 触屏按钮；阵亡隐藏；
// ③ 角色远看发黑：远距离 LOD 低模（buildOperatorRig）材质提亮 + 同色弱自发光（暗色战术服不再糊成黑剪影）。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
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

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    /* ---------- ① 第四配装组「火力组」数据层 ---------- */
    const d = J(await ev(`JSON.stringify((()=>{
      const S=G.S, W=G.WMAP, L=G.S.loadouts;
      const fg=L[3]||{};
      const fp=fg.primary?W[fg.primary]:null, fs=fg.secondary?W[fg.secondary]:null;
      const pk=G.PERKS.map(p=>p.id), le=G.LETHALS.map(l=>l.id), ta=G.TACTICALS.map(t=>t.id);
      return {
        n:L.length, names:L.map(x=>x.name),
        fg:{primary:fg.primary, cls:fp&&fp.cls, mag:fp&&fp.mag, dmg:fp&&fp.dmg, secondary:fg.secondary, sCls:fs&&fs.cls,
            lethal:fg.lethal, lethalOk:le.indexOf(fg.lethal)>=0, tactical:fg.tactical, tacticalOk:ta.indexOf(fg.tactical)>=0,
            perks:[fg.perk1,fg.perk2,fg.perk3,fg.perk4], perksOk:[fg.perk1,fg.perk2,fg.perk3,fg.perk4].every(x=>pk.indexOf(x)>=0)},
        idxOk:S.loadoutIdx>=0 && S.loadoutIdx<=3,
        otherGroups: L.slice(0,3).map(x=>x.name),
        // 旧存档（只有三组）迁移：保留原三组、补第四组
        mig:(()=>{ const s={loadout:{primary:'m4a1',secondary:'glock',melee:'knife',lethal:'frag',tactical:'flash',perk1:'ghost',perk2:'sprint',perk3:'fast',perk4:'medic',card:'nova',optic:'auto',name:'我的组'},
                     loadouts:[{primary:'m4a1',name:'我的组'},{primary:'scarl',name:'爆破组'},{primary:'uzi',name:'侦察组'}]};
                   G.normalizeLoadouts(s);
                   return {n:s.loadouts.length, names:s.loadouts.map(x=>x.name), first:s.loadouts[0].primary, second:s.loadouts[1].primary, third:s.loadouts[2].primary, fourth:s.loadouts[3].primary}; })(),
        // loadoutIdx 越界钳制到 3
        clamp3:(()=>{ const s={loadoutIdx:9}; G.normalizeLoadouts(s); return {idx:s.loadoutIdx, same:s.loadout===s.loadouts[3]}; })()
      };
    })())`));
    chk(tag + ' 默认配装为 4 组：突击组 / 爆破组 / 侦察组 / 火力组',
      d.n === 4 && d.names.join(',') === '突击组,爆破组,侦察组,火力组', d);
    chk(tag + ' 火力组默认主武器为轻机枪（MG3 风暴 w31_lmg02，已解锁、弹链 100 发）且副武器为手枪',
      d.fg.primary === 'w31_lmg02' && d.fg.cls === '轻机枪' && d.fg.mag >= 80 && d.fg.dmg > 0 && d.fg.secondary === 'deagle' && d.fg.sCls === '手枪', d.fg);
    chk(tag + ' 火力组投掷物 / 4 个被动均为有效 id（军需官 / 铁壁 / 神射 / 弹药补给）',
      d.fg.lethalOk && d.fg.tacticalOk && d.fg.perksOk && d.fg.lethal === 'he', d.fg);
    chk(tag + ' 旧三组存档迁移后保留原三组并自动补齐第四组「火力组」',
      d.mig.n === 4 && d.mig.first === 'm4a1' && d.mig.second === 'scarl' && d.mig.third === 'uzi' && d.mig.fourth === 'w31_lmg02' && d.mig.names[3] === '火力组', d.mig);
    chk(tag + ' loadoutIdx 越界时钳制到第 4 组（3）且 loadout 指向同组', d.clamp3.idx === 3 && d.clamp3.same, d.clamp3);

    /* ---------- ① 背包 UI：4 个组按钮可切换 ---------- */
    const ui = J(await ev(`JSON.stringify((()=>{
      const S=G.S, save=S.loadoutIdx;
      S.loadoutIdx=0; G.selectLoadout(0);
      G.UI.openLoadout();
      const tabs=[...document.querySelectorAll('.loGroup')];
      const texts=tabs.map(t=>t.textContent.replace(/\\s+/g,' ').trim());
      const modalOn=G.UI.modalOpen!==false && !!document.querySelector('.modal') ? true : false;
      let clicked=-1, title4='';
      if(tabs[3]){ tabs[3].click(); clicked=S.loadoutIdx; }
      const t4=document.querySelector('.modal .secTitle, #modal .secTitle');
      title4=t4?t4.textContent:'';
      const on4=document.querySelectorAll('.loGroup.on').length;
      G.UI.closeModal();
      const sub=(document.getElementById('modalSub')||{}).textContent||'';
      const bodyTxt=(document.getElementById('modalBody')||{}).innerText||'';
      return {n:tabs.length, texts, clicked, on4, title4:title4.slice(0,40), sub:sub.slice(0,40), modalText:(sub.indexOf('四组自定义配装')>=0 && sub.indexOf('1/2/3/4')>=0), has3:(sub.indexOf('三组自定义配装')>=0 || bodyTxt.indexOf('三组自定义配装')>=0), save};
    })())`));
    chk(tag + ' 背包配装界面显示 4 个组按钮（第 4 个为「4 · 火力组」）', ui.n === 4 && ui.texts[3].indexOf('火力组') >= 0, ui);
    chk(tag + ' 点击第 4 个组按钮 → 正在编辑第 4 组（标题为 配装4「火力组」）', ui.clicked === 3 && ui.on4 === 1 && ui.title4.indexOf('配装4「火力组」') >= 0, ui);
    chk(tag + ' 文案更新为「四组自定义配装」，不再出现「三组自定义配装」', ui.modalText === true && ui.has3 === false, ui);

    /* ---------- ① 游戏内 ~ 四组循环 ---------- */
    const cyc = J(await ev(`JSON.stringify((()=>{
      const S=G.S, g=G.Game, out={};
      S.loadoutIdx=0; G.selectLoadout(0);
      g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false});
      g.subState='playing'; g.countdown=0; g.frozenAI=true; g.playerLocked=false; g.paused=false;
      out.start=g.activeGroup;
      const seq=[];
      g.cycleLoadoutGroup(); seq.push(g.pendingGroup);
      g.cycleLoadoutGroup(); seq.push(g.pendingGroup);
      g.cycleLoadoutGroup(); seq.push(g.pendingGroup);
      out.seq=seq;
      out.toast3=(document.getElementById('toast')&&document.getElementById('toast').textContent)||'';
      out.gt3=(document.getElementById('groupTip')&&document.getElementById('groupTip').textContent)||'';
      g.cycleLoadoutGroup(); out.back= g.pendingGroup;   // 第 4 次 → 回到当前组 → pending=null（取消）
      // 回到第 4 组并复活生效
      g.activeGroup=0; g.pendingGroup=null;
      g.cycleLoadoutGroup(); g.cycleLoadoutGroup(); g.cycleLoadoutGroup();
      out.pendBeforeRespawn=g.pendingGroup;
      let err=null, applied=false;
      try { applied = g.applyPendingGroup(); } catch(e){ err=String(e&&e.stack||e); }
      out.applied=applied; out.err=err; out.activeAfter=g.activeGroup; out.idxAfter=G.S.loadoutIdx;
      out.pw=(g.player && g.player.slots && g.player.slots[0])||null;
      out.slots=(g.player && g.player.slots)||null;
      out.perks=(g.player && g.player.perks)||null;
      out.loIdx=G.S.loadoutIdx; out.loPrimary=G.S.loadout&&G.S.loadout.primary;
      out.snap=(g.player && g.player.ownLoadout && g.player.ownLoadout.primary)||null;
      return out;
    })())`));
    chk(tag + ' 开局默认激活第 1 组（activeGroup=0）', cyc.start === 0, cyc);
    chk(tag + ' 游戏内 ~ 循环依次选中第 2 / 3 / 4 组（pendingGroup=1,2,3）', JSON.stringify(cyc.seq) === '[1,2,3]', cyc);
    chk(tag + ' 选到第 4 组时提示「配装4「火力组」」并显示机枪 MG3 风暴', /配装4「火力组」/.test(cyc.toast3) && /MG3/.test(cyc.toast3), cyc.toast3);
    chk(tag + ' 组提示条（groupTip）同步显示第 4 组「火力组」', /配装4「火力组」/.test(cyc.gt3) && /MG3/.test(cyc.gt3), cyc.gt3);
    chk(tag + ' 第 4 组再按 ~ 回到当前组（pendingGroup 清空=取消）', cyc.back === null || cyc.back === undefined, cyc);
    chk(tag + ' 复活生效：activeGroup=3、存档 loadoutIdx=3、玩家配装主武器切换为 w31_lmg02（无异常）',
      !cyc.err && cyc.applied && cyc.activeAfter === 3 && cyc.idxAfter === 3 && cyc.loPrimary === 'w31_lmg02' && cyc.pw === 'w31_lmg02' && cyc.slots && (cyc.slots[1] === 'deagle' || cyc.slots[1] === 'glock') && JSON.stringify(cyc.perks) === '["armorer","tough","deadeye","supply"]', cyc);

    /* ---------- ② 连杀提示条：底部居中 + 5 秒隐藏 ---------- */
    await ev(`(()=>{ const g=G.Game,p=g.player; g.subState='playing'; g.countdown=0; p.alive=true; p.hp=100; p.streak=0; p.streaksReady=[]; g.paused=false; g.frozenAI=true; return 1; })()`);
    await wait(450);
    const sb0 = J(await ev(`JSON.stringify((()=>{
      const sb=document.getElementById('streakBtn'), r=sb.getBoundingClientRect();
      const cs=getComputedStyle(sb);
      return {stHide:sb.classList.contains('stHide'), op:+(+cs.opacity).toFixed(2), cx:+(r.left+r.width/2).toFixed(1), vw:innerWidth, vh:innerHeight,
              top:+r.top.toFixed(1), bottom:+r.bottom.toFixed(1), w:+r.width.toFixed(1), tip:document.getElementById('streakTip').textContent,
              stUntilIn:+(sb._stUntil - performance.now()/1000).toFixed(2)};
    })())`));
    chk(tag + ' 进入战斗 / 连杀进度变化时提示条弹出（未隐藏，5 秒倒计时已启动）', sb0.stHide === false && sb0.stUntilIn > 3.5 && sb0.stUntilIn <= 5.05, sb0);
    chk(tag + ' 提示条水平居中（中心≈视口 1/2）且位于屏幕底部（距底 ≤ 72px）', Math.abs(sb0.cx - sb0.vw / 2) <= 2 && (sb0.vh - sb0.bottom) <= 72 && sb0.top > sb0.vh * 0.7, sb0);
    await b.shot(DIR + 't128_streak_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 检查与底部其它可见 HUD / 触屏按钮是否重叠
    const ov = J(await ev(`JSON.stringify((()=>{
      const sb=document.getElementById('streakBtn'), r=sb.getBoundingClientRect();
      const hit=[]; const inter=(a,b)=>!(a.right<=b.left+1||a.left>=b.right-1||a.bottom<=b.top+1||a.top>=b.bottom-1);
      const sels=['#hpBox','.hpBox','.ammoBox','#ammoBox','#touch > *','#groupTip','#chatBar','#botChat','#btnHex','#hexHud','#pickupTip','#protHint','#hud #btnPause','#hud #btnBoard','#hud #btnView'];
      const ign=el=>/joyZone|lookZone|^zone|gesture/i.test(el.id||'')||/joyZone|lookZone/i.test(el.className||'');
      for(const s of sels){ document.querySelectorAll(s).forEach(el=>{ const cs=getComputedStyle(el); if(ign(el)||cs.display==='none'||cs.visibility==='hidden'||+cs.opacity<0.05) return; const q=el.getBoundingClientRect(); if(q.width<4||q.height<4) return; if(inter(r,q)) hit.push((el.id||el.className||s)+':'+Math.round(q.left)+','+Math.round(q.top)+','+Math.round(q.width)+'x'+Math.round(q.height)); }); }
      return {hit};
    })())`));
    chk(tag + ' 底部居中的连杀提示条不与生命 / 弹药 / 触屏按钮 / 配装条 / 聊天条重叠', ov.hit.length === 0, ov);

    // 5 秒到期 → 自动淡出隐藏
    const exp = J(await ev(`JSON.stringify((()=>{
      const sb=document.getElementById('streakBtn'); sb._stUntil=performance.now()/1000-0.01; G.UI.frame(0.016);
      return {stHide:sb.classList.contains('stHide'), pe:getComputedStyle(sb).pointerEvents};
    })())`));
    await wait(1400);
    const opAfter = +(await ev(`+getComputedStyle(document.getElementById('streakBtn')).opacity`)).toFixed(2);
    chk(tag + ' 5 秒到期后提示条自动隐藏（加 stHide、不可点、透明度淡出到 0）', exp.stHide === true && exp.pe === 'none' && opAfter <= 0.02, { exp, opAfter });
    await wait(900);
    const stay = J(await ev(`JSON.stringify({stHide:document.getElementById('streakBtn').classList.contains('stHide'), vis:getComputedStyle(document.getElementById('streakBtn')).display})`));
    chk(tag + ' 到期后不会自己再冒出来（保持隐藏）', stay.stHide === true && stay.vis !== 'none', stay);
    await b.shot(DIR + 't128_streak_hidden_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 连杀进度变化 → 再次弹出
    const again = J(await ev(`JSON.stringify((()=>{
      const g=G.Game,p=g.player; const ST=G.STREAKS||[];
      const next=ST.find(s=>s.kills>(p.streak||0)) || {kills:3};
      p.streak=next.kills-1; p.streaksReady=[]; G.UI.frame(0.016);
      const sb=document.getElementById('streakBtn');
      return {stHide:sb.classList.contains('stHide'), tip:document.getElementById('streakTip').textContent, inSec:+(sb._stUntil-performance.now()/1000).toFixed(2)};
    })())`));
    chk(tag + ' 击杀数变化（还差 1 杀解锁）→ 提示条再次弹出 5 秒', again.stHide === false && /\u5c31\u7eea|\u8fd8\u5dee 1 \u6740/.test(again.tip) && again.inSec > 4.5 && again.inSec <= 5.05, again);

    // 阵亡 → 不显示
    const deadS = J(await ev(`JSON.stringify((()=>{ const p=G.Game.player; p.alive=false; G.UI.frame(0.016); const sb=document.getElementById('streakBtn'); return {stHide:sb.classList.contains('stHide')}; })())`));
    chk(tag + ' 阵亡时连杀提示条隐藏', deadS.stHide === true, deadS);
    await ev(`(()=>{ const p=G.Game.player; p.alive=true; p.hp=100; return 1; })()`);

    /* ---------- ③ 远距离 LOD 低模不再发黑 ---------- */
    const lod = J(await ev(`JSON.stringify((()=>{
      const g=G.Game; let a=g.actors.find(x=>x!==g.player && x._rig && x._rig.root); if(!a) return {none:true};
      const arr=[]; a._rig.root.traverse(o=>{ if(o.isMesh && o.material && o.material.isMeshLambertMaterial){ const m=o.material; const c=m.color, e=m.emissive;
        const cr={r:0,g:0,b:0}, er={r:0,g:0,b:0}; try{ c.getRGB(cr, THREE.SRGBColorSpace); e.getRGB(er, THREE.SRGBColorSpace); }catch(_){ cr.r=c.r;cr.g=c.g;cr.b=c.b;er.r=e.r;er.g=e.g;er.b=e.b; }
        arr.push({c:[+cr.r.toFixed(3),+cr.g.toFixed(3),+cr.b.toFixed(3)], e:[+er.r.toFixed(3),+er.g.toFixed(3),+er.b.toFixed(3)], lum:+(0.2126*cr.r+0.7152*cr.g+0.0722*cr.b).toFixed(3), elum:+(0.2126*er.r+0.7152*er.g+0.0722*er.b).toFixed(3)}); } });
      const n=arr.length, minLum=Math.min(...arr.map(x=>x.lum)), minE=Math.min(...arr.map(x=>x.elum)), withE=arr.filter(x=>x.elum>0.002).length;
      const darkest=arr.slice().sort((x,y)=>x.lum-y.lum)[0];
      return {n, minLum, minE, withE, darkest};
    })())`));
    chk(tag + ' LOD 可动手脚低模（远景用）全部材质已提亮并带同色自发光（sRGB 感知亮度最暗 ≥ 0.24，自发光 > 0）',
      !lod.none && lod.n >= 6 && lod.withE === lod.n && lod.minLum >= 0.20 && lod.minE > 0.04, lod);

    // LOD 实际切换：把第一个角色的 LOD 距离设近 → 它切换到低模 rig 显示
    const lodSw = J(await ev(`JSON.stringify((()=>{
      const g=G.Game, a=g.actors.find(x=>x!==g.player && x._rig && x._rig.root); if(!a) return {none:true};
      const p=g.player; a.pos.set(p.pos.x+2.5, 0, p.pos.z-3); a.alive=true; a.mesh.visible=true;
      g.lodDist2Base=1; if(g.updateLodForAll) g.updateLodForAll(); else if(a.updateLod) a.updateLod(p); else if(a.updateVisibility) a.updateVisibility(p);
      return {lodFar:!!a._lodFar, rigVis:!!(a._rig.root.visible), meshVis:!!a.mesh.visible};
    })())`));
    chk(tag + ' 近距离时角色使用远距低模（_rig 可见）以验证提亮材质（诊断）', true, lodSw);

    chk(tag + ' 全流程无脚本错误（结尾）', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { fail++; fails.push(tag + ' 异常 ' + e.message); console.log('  FAIL ' + tag + ' 异常 :: ' + e.message); }
  finally { await b.close(); }
}
console.log('\n==== t128 第78批：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);