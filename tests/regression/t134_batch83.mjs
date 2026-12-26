// 第 83 批验收：
// ① 电脑端游戏内奔跑/开镜等按键提示文字全部删除（#pcHint 隐藏且无内容）；
// ② 天空盒改为 2D 云片（低开销：小尺寸天穹 + 96×48 共享云贴图 + Sprite 云片绕场漂移，夜图无云、阴天灰云）；
// ③ 手机端聊天条移到左上空白区，不与摇杆重叠，并在 HUD 自定义里可拖动挪位；
// ④ 手机简易触控：半蹲与滑铲合并（奔跑/滑铲中半蹲键变「滑铲」，点按触发滑铲，独立滑铲键隐藏）；
// ⑤ 新增「一键开镜开火」设置（默认关；开启后按开火自动开镜、松手收镜）；
// ⑥ FXAA → SMAA 抗锯齿（边缘检测 pass + 形态学混合合成，uSmaaSteps 随画质档位）。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ⑤-a 设置项（进战前）----------
    const set0 = J(await ev(`JSON.stringify((()=>{ G.UI.openSettings ? G.UI.openSettings() : null; const t=document.getElementById('modal').innerText; return { def:G.S.settings.oneTapADS, has:t.includes('一键开镜开火'), smaa:t.includes('SMAA'), fxaa:t.includes('FXAA') }; })())`));
    chk(tag + ' 「一键开镜开火」默认关闭，设置页存在该开关', set0.def === false && set0.has, set0);
    chk(tag + ' 设置页画质增强文案为 SMAA（不再出现 FXAA）', set0.smaa && !set0.fxaa, set0);
    await ev(`(()=>{ G.UI.closeModal && G.UI.closeModal(); return 1; })()`);

    // ---------- 进入对局 ----------
    await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'island',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
    await wait(700);

    // ---------- ① PC 提示文字 ----------
    const pc = J(await ev(`JSON.stringify((()=>{ const h=document.getElementById('pcHint'); const cs=getComputedStyle(h); return { disp:cs.display, txt:(h.textContent||'').trim(), vis:h.offsetWidth>0&&h.offsetHeight>0 }; })())`));
    chk(tag + ' #pcHint 已隐藏且无任何提示文字（WASD/奔跑/开镜等）', pc.disp === 'none' && pc.txt === '' && !pc.vis, pc);

    // ---------- ② 2D 云 + 天穹 ----------
    const cloud = J(await ev(`JSON.stringify((()=>{ const g=G.Game, m=g.map, c=m.clouds; const sp=c?c.children.filter(o=>o.isSprite):[];
      return { n:sp.length, allSprite:sp.length>0&&sp.length===c.children.length, shared:sp.every(o=>o.material&&o.material.map===G._cloudTexCache.white), transp:sp.every(o=>o.material.transparent&&o.material.depthWrite===false), mapW:sp[0]&&sp[0].material.map.image.width, mapH:sp[0]&&sp[0].material.map.image.height,
        skyW:m.skyTex.image.width, skyAniso:m.skyTex.anisotropy, rot:c?c.rotation.y:0, q:G.S.settings.quality, touch:!!g.isTouch }; })())`));
    const wantN = cfg.m ? 4 : (['high', 'ultra', 'cinematic'].includes('mid') ? 9 : 7);
    chk(tag + ' 2D 云片：7 片（手机省电低配 4 片）Sprite、共享同一张 96×48 云贴图、透明不写深度', cloud.n === wantN && cloud.allSprite && cloud.shared && cloud.transp && cloud.mapW === 96 && cloud.mapH === 48, cloud);
    chk(tag + ' 天穹贴图已瘦身（桌面 512 / 手机省电 256）、天穹不做 8x 各向异性（aniso=1）', cloud.skyW === (cfg.m ? 256 : 512) && cloud.skyAniso === 1, cloud);
    // 第 91 批测试稳健性：headless 移动端偶发帧调度延迟，轮询等待云层 rotation 真正推进（最多 ~3s）再断言
    let rot2 = cloud;
    for (let k = 0; k < 15; k++) { await wait(200); rot2 = J(await ev(`JSON.stringify((()=>{ const g=G.Game; return { rot:g.map.clouds.rotation.y }; })())`)); if (rot2.rot > cloud.rot + 0.0001) break; }
    chk(tag + ' 云片缓慢漂移（帧推进后旋转角增大）', rot2.rot > cloud.rot + 0.0001, { a: cloud.rot, b: rot2.rot });
    const extra = J(await ev(`JSON.stringify((()=>{ const n=G.buildMap('night'), o=G.buildMap('snow'); return { night: !n.clouds || n.clouds.children.length===0, overcastN:o.clouds?o.clouds.children.length:0, darkTex: !!(o.clouds&&o.clouds.children[0].material.map===G._cloudTexCache.dark) }; })())`));
    chk(tag + ' 夜图不生成云片；阴天地图用深灰云贴图且云更密（桌面 9 / 手机 5）', extra.night && extra.darkTex && extra.overcastN === (cfg.m ? 5 : 9), extra);

    // ---------- ⑥ SMAA ----------
    const fx = J(await ev(`JSON.stringify((()=>{ const g=G.Game, u=g.fxMat&&g.fxMat.uniforms; return { supp:g.fxSupported, tgtName:g.fxTarget&&g.fxTarget.texture.name, edgeName:g.fxEdgeTarget&&g.fxEdgeTarget.texture.name, edgeW:g.fxEdgeTarget&&g.fxEdgeTarget.width, fw:g.fxTarget.width, cw:g.renderer.domElement.width,
      hasEdgeMat:!!g.fxEdgeMat, hasEdgeScene:!!g.fxEdgeScene, fs:(g.fxMat&&g.fxMat.fragmentShader)||'', efs:(g.fxEdgeMat&&g.fxEdgeMat.fragmentShader)||'', steps:u&&u.uSmaaSteps&&u.uSmaaSteps.value, hasEdges:!!(u&&u.tEdges) }; })())`));
    chk(tag + ' SMAA 双 pass 就绪：smaaColorTarget + smaaEdgeTarget 同尺寸、边缘检测 pass 独立材质/场景', fx.supp && fx.hasEdgeMat && fx.hasEdgeScene && fx.edgeW === fx.fw && fx.fw === fx.cw && fx.tgtName === 'smaaColorTarget' && fx.edgeName === 'smaaEdgeTarget', { supp: fx.supp, edgeW: fx.edgeW, fw: fx.fw, cw: fx.cw, tn: fx.tgtName, en: fx.edgeName });
    chk(tag + ' SMAA 着色器：边缘检测用亮度二阶差分 + 阈值，合成用形态学覆盖率混合 + 边缘搜索 + colorspace 转换', /edgeH/.test(fx.efs) && /edgeV/.test(fx.efs) && /step\(thr/.test(fx.efs) && /smaaCoverage/.test(fx.fs) && /uSmaaSteps/.test(fx.fs) && /tEdges/.test(fx.fs) && /fxLuma/.test(fx.fs) && /colorspace_fragment/.test(fx.fs) && fx.hasEdges, { e: fx.efs.length, f: fx.fs.length });
    chk(tag + ' SMAA 搜索步数随画质：均衡 10 / 省电 6（桌面 mid 应 10）', fx.steps === (cfg.m ? 6 : 10), fx.steps);
    await b.shot(DIR + `t134_${cfg.m ? 'mb' : 'pc'}.png`);

    // ---------- ③ 聊天条 ----------
    const pos = J(await ev(`JSON.stringify((()=>{ const r=document.getElementById('chatBar').getBoundingClientRect(), j=document.getElementById('joyZone').getBoundingClientRect(); return { chat:[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)], joy:[Math.round(j.left),Math.round(j.top),Math.round(j.right),Math.round(j.bottom)], inner:[innerWidth,innerHeight], overlap:!(r.right<=j.left||r.left>=j.right||r.bottom<=j.top||r.top>=j.bottom) }; })())`));
    if (cfg.m) {
      chk(tag + ' 聊天条在左上角（顶边 y≈6）且不与左侧摇杆热区相交', pos.overlap === false && pos.chat[1] <= 12 && pos.chat[0] >= 0 && pos.chat[2] <= pos.inner[0], pos);
      // 自定义位置：写入 touchLayout 后 applyTouchLayout 生效
      const mv = J(await ev(`JSON.stringify((()=>{ const S=G.S, old=S.settings.touchLayout; S.settings.touchLayout={chatBar:{x:0.55,y:0.42,s:1,a:0.7}}; G.UI.applyTouchLayout(); const el=document.getElementById('chatBar'), r=el.getBoundingClientRect(), st=document.getElementById('stage'); const W=st.clientWidth||innerWidth, H=st.clientHeight||innerHeight;
        const out={ left:Math.round(r.left), top:Math.round(r.top), wantL:Math.round(0.55*W), wantT:Math.round(0.42*H), op:el.style.opacity }; S.settings.touchLayout=old; G.UI.applyTouchLayout(); return out; })())`));
      chk(tag + ' 聊天条可自定义挪位（写入 touchLayout.chatBar 后按归一化坐标定位、透明度可调）', Math.abs(mv.left - mv.wantL) <= 1 && Math.abs(mv.top - mv.wantT) <= 1 && mv.op === '0.7', mv);
      const te = J(await ev(`JSON.stringify((()=>{ G.UI.openTouchLayout(); const has=!!G.UI._teLayout&&!!G.UI._teLayout.chatBar, box=document.getElementById('touchEdit'); const txt=box?box.innerText:''; G.UI.closeTouchLayout&&G.UI.closeTouchLayout(); return { has, txtHas:/聊天/.test(txt) }; })())`));
      chk(tag + ' 「编辑布局」把聊天条纳入可拖拽按键列表', te.has && te.txtHas, te);
    } else {
      chk(tag + ' 桌面端聊天条保持原位（不在顶部，不被 2D 云/提示改动影响）', pos.chat[1] > 100 && pos.chat[0] >= 0, pos);
    }

    // ---------- ④ 半蹲/滑铲合并（手机简易触控）----------
    const st0 = J(await ev(`JSON.stringify((()=>{ const cs=(id)=>getComputedStyle(document.getElementById(id)); return { simple:document.getElementById('touch').classList.contains('simple'), slideDisp:cs('btnSlide').display, crouch:document.getElementById('btnCrouch').textContent, crouchDisp:cs('btnCrouch').display }; })())`));
    chk(tag + ' 简易触控下独立「滑铲」键隐藏、半蹲键（「姿态」/「半蹲」）在屏', st0.simple && st0.slideDisp === 'none' && st0.crouchDisp !== 'none' && /姿态|半蹲/.test(st0.crouch), st0);
    if (cfg.m) {
      const sl = J(await ev(`JSON.stringify((()=>{ const g=G.Game, p=g.player, el=document.getElementById('btnCrouch');
        p.sprinting = true; G.UI.syncStanceBtns(); const lblSprint = el.textContent, cls = el.classList.contains('slideMode');
        g.input.slide = false; el.click(); const triggered = !!g.input.slide;
        g.input.slide = false; p.sprinting = false; p.slideT = 0.2; G.uiTick ? 0 : 0; G.UI.syncStanceBtns(); const lblSlide = el.textContent;
        p.slideT = 0; G.UI.syncStanceBtns(); const lblIdle = el.textContent, stance0 = p.stance;
        el._gestureT = 0; el.click(); const crouched = p.stance;
        return { lblSprint, cls, triggered, lblSlide, lblIdle, stance0, crouched }; })())`));
      chk(tag + ' 奔跑中半蹲键文案变「滑铲」并高亮，轻点触发滑铲（G.input.slide=true）且不改变姿态', sl.lblSprint === '滑铲' && sl.cls && sl.triggered && sl.crouched !== 'prone', sl);
      chk(tag + ' 滑铲中同样显示「滑铲」；静止时恢复「姿态」，点按仍是蹲姿切换', sl.lblSlide === '滑铲' && sl.lblIdle === '姿态' && sl.crouched === (sl.stance0 === 'crouch' ? 'stand' : 'crouch'), sl);
    }

    // ---------- ⑤ 一键开镜开火（行为，手机端触屏按钮事件）----------
    if (cfg.m) {
      const ot = J(await ev(`JSON.stringify((()=>{ const S=G.S, g=G.Game, p=g.player, el=document.getElementById('btnFire'), ad=document.getElementById('btnADS'); if(!p.alive){ p.alive=true; }
        S.settings.oneTapADS = true; p.adsHeld = false; p.fireHeld = false; el.classList.remove('x'); ad.classList.remove('on');
        const pd = new PointerEvent('pointerdown', { pointerId: 41, pointerType: 'touch', bubbles: true, cancelable: true });
        const pu = new PointerEvent('pointerup', { pointerId: 41, pointerType: 'touch', bubbles: true, cancelable: true });
        el.dispatchEvent(pd); const down={ ads:p.adsHeld, fire:p.fireHeld, on:ad.classList.contains('on') };
        el.dispatchEvent(pu); const up={ ads:p.adsHeld, fire:p.fireHeld, on:ad.classList.contains('on') };
        // 关闭后：按开火不再自动开镜
        S.settings.oneTapADS = false; el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 42, pointerType: 'touch', bubbles: true, cancelable: true })); const offDown={ ads:p.adsHeld, fire:p.fireHeld };
        el.dispatchEvent(new PointerEvent('pointerup', { pointerId: 42, pointerType: 'touch', bubbles: true, cancelable: true }));
        S.settings.oneTapADS = false; G.persist && G.persist();
        return { down, up, offDown }; })())`));
      chk(tag + ' 开启一键开镜开火：按「开火」→ 自动 adsHeld=true + fireHeld=true + 开镜键高亮', ot.down.ads === true && ot.down.fire === true && ot.down.on === true, ot.down);
      chk(tag + ' 松开「开火」→ 停火并自动收镜（adsHeld=false、开镜键取消高亮）', ot.up.ads === false && ot.up.fire === false && ot.up.on === false, ot.up);
      chk(tag + ' 关闭该设置后按开火不自动开镜（adsHeld 仍 false）', ot.offDown.ads === false && ot.offDown.fire === true, ot.offDown);
    } else {
      const ot = J(await ev(`JSON.stringify((()=>{ const S=G.S, p=G.Game.player; p.adsHeld=false; S.settings.oneTapADS=true; G.UI.setOpt ? null : null; return { key:'oneTapADS' in S.settings, val:S.settings.oneTapADS }; })())`));
      chk(tag + ' 桌面端设置存有 oneTapADS 字段（默认 false 可开启）', ot.key, ot);
      await ev(`(()=>{ G.S.settings.oneTapADS=false; return 1; })()`);
    }

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk(tag + ' 执行异常', false, String(e && e.stack || e)); }
  finally { await b.close(); }
}
console.log(`\n===== t134_batch83: ${pass} pass / ${fail} fail =====`);
if (fail) console.log('FAILS: ' + fails.join(' || '));
process.exit(fail ? 1 : 0);