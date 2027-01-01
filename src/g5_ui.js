/* 第 121 批：小地图敌方目标可见规则 —— 未开枪不显示；开火瞬间短暂闪现（0.45 秒后立刻消失；侦察兵被动 5 秒）；雷达扫描（脉冲扫描 / 无人侦察机）后全部显示；声呐 / 照明弹 / 动作感应区域照旧 */
G.minimapEnemyShow = function (p, a) {
  if (!a || !a.alive) return false;
  const gm = G.Game || {};
  let show = false;
  const t = gm.time || 0, lf = (a.lastFireT == null ? -99 : a.lastFireT);
  const sinceFire = t - lf;
  const win = (gm.hasPerk && gm.hasPerk('scout')) ? 5 : 0.45;
  if (lf > 0 && sinceFire >= 0 && sinceFire < win) show = true;
  if (p.scanT > 0 || p.uavT > 0) show = true;
  if (!show) for (const rz of (gm.revealZones || [])) { if (rz.t > 0 && rz.team !== a.team && dist2(a.pos.x, a.pos.z, rz.x, rz.z) <= rz.r) { show = true; break; } }
  if (!show && gm.fxZones) for (const fz of gm.fxZones) { if (fz.kind === 'motion' && fz.team !== a.team && a.speedNow > 0.4 && dist2(a.pos.x, a.pos.z, fz.x, fz.z) <= fz.r) { show = true; break; } }
  // 第 128 批：大战场通缉令 —— 领先方全员位置暴露给另外两方
  if (!show && gm.mode === 'war' && gm.ms && gm.ms.warWanted != null && gm.ms.warWanted >= 0 && a.team === gm.ms.warWanted) show = true;
  return show;
};

const UI = G.UI = {
  modalOpen: false, screen: '', _els: {}, mmT: 0, hitT: 0, hurtT: 0, animT: 0,
  mapPre: {}, hitmarkerT: 0, bannerTO: 0, cdShown: -1,
  deploy: { mode: 'tdm', mapId: 'desert', diff: 1, ranked: false, training: false },
  settingsTab: 0, accMode: 'login', accBusy: false, _accForgot: null,

  $: function (id) { return this._els[id] || (this._els[id] = document.getElementById(id)); },
  setText: function (id, val) { const el = this.$(id); if (el && el._t !== val) { el._t = val; el.textContent = val; } },

  /* ============================ 初始化 ============================ */
  init() {
    const self = this;
    // 动态样式
    const st = document.createElement('style');
    st.id = 'uiDynCss';
    st.textContent = `
#pcHint{display:none!important;position:absolute;left:50%;bottom:calc(4px + env(safe-area-inset-bottom));transform:translateX(-50%);font-size:9.5px;color:rgba(205,218,230,.66);background:rgba(8,12,16,.55);padding:3px 10px;white-space:nowrap;letter-spacing:.02em;pointer-events:none}
#cdSub{font-size:12px;color:#ffe2bd;letter-spacing:.18em;margin-top:8px;display:block;text-align:center;font-weight:700}
.cd{flex-direction:column}
#banner{position:absolute;left:50%;top:17%;transform:translateX(-50%);text-align:center;pointer-events:none;opacity:0;transition:opacity .25s;z-index:55;min-width:260px}
#banner.on{opacity:1}
#banner b{display:block;font-size:24px;color:var(--or2);letter-spacing:.14em;text-shadow:0 3px 18px rgba(0,0,0,.95);font-weight:900}
#banner span{display:inline-block;margin-top:5px;font-size:11.5px;color:#e2ecf5;background:rgba(8,12,16,.78);padding:4px 14px;border:1px solid rgba(255,143,60,.4)}
.flashFx{position:absolute;inset:0;opacity:0;pointer-events:none;z-index:56;transition:opacity .5s}
.modalBody input[type=text]{pointer-events:auto;width:100%;padding:11px 12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.2);color:#fff;font-size:15px;font-family:inherit;outline:none;letter-spacing:.06em}
.outGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
.outCard{position:relative;border:1px solid var(--line);padding:6px;background:rgba(255,255,255,.03);cursor:pointer;pointer-events:auto;text-align:center}
.outCard.on{border-color:var(--or);background:rgba(255,143,60,.1)}
.outCard svg{display:block;width:100%;height:120px}
.outCard b{font-size:11px;display:block;margin-top:3px}
.outCard span{font-size:9px;color:var(--dim)}
.outCard.lock{border-style:dashed;border-color:rgba(255,210,74,.28);background:rgba(255,255,255,.015)}
.outCard.lock svg{filter:grayscale(.9) brightness(.5);opacity:.72}
.outCard.lock b{color:#93a4b4}
.outCard .outLock{position:absolute;top:4px;right:4px;font-style:normal;font-size:8px;font-weight:800;color:#ffd24a;background:rgba(8,12,16,.9);border:1px solid rgba(255,210,74,.45);padding:1px 4px;border-radius:3px;line-height:1.35;pointer-events:none;max-width:88%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;z-index:2}
.genderRow{display:flex;gap:8px;margin-bottom:10px}
.genderRow button{flex:1;font-family:inherit;font-size:13px;padding:10px;border:1px solid var(--line);background:rgba(255,255,255,.04);color:#cfdae4;cursor:pointer;pointer-events:auto;font-weight:800;letter-spacing:.1em}
.genderRow button.on{background:linear-gradient(180deg,var(--or2),var(--or));color:#0a0d10;border-color:var(--or)}
.miniNote{font-size:10px;color:var(--dim);margin:4px 0 8px;line-height:1.55}
#specBar{position:absolute;left:50%;bottom:calc(74px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;align-items:center;gap:9px;background:rgba(8,12,16,.84);border:1px solid rgba(95,214,255,.55);padding:6px 12px;z-index:58;white-space:nowrap;max-width:92vw}
#specBar.on{display:flex}
#specBar b{color:#5fd6ff;font-size:12px;letter-spacing:.06em}
#specBar span{font-size:10.5px;color:#cfdae4}
#specBar #specName{color:#ffc46b;font-weight:800}
#specBar button{pointer-events:auto;font-family:inherit;font-size:10.5px;font-weight:800;color:#08111a;background:linear-gradient(180deg,#9fe9ff,#45b4e6);border:0;padding:5px 10px;cursor:pointer;letter-spacing:.04em}
#hud.spec #crosshair,#hud.spec #hitmarker{display:none}
#hud.spec #killerInfo{display:none}
/* ===== 第 9 批：游戏内底部自动辅助入口全部隐藏（仅大厅「设置」可手动开启） ===== */
#hud #pcAssist,#hud #autoHint,#hud .autoBtns,#hud #pcAssist .abtn{display:none!important}
/* ===== 第 9 批：弹窗上下滑动更顺滑 + 滚动按钮 ===== */
.modalBody{scroll-behavior:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:rgba(255,143,60,.65) rgba(255,255,255,.06);padding-right:34px!important}
.modalBody::-webkit-scrollbar{width:6px}
.modalBody::-webkit-scrollbar-track{background:rgba(255,255,255,.05)}
.modalBody::-webkit-scrollbar-thumb{background:linear-gradient(180deg,var(--or2),var(--or));border-radius:6px}
.modalScroll{position:absolute;right:8px;bottom:58px;display:flex;flex-direction:column;gap:6px;z-index:6}
.modalScroll button{pointer-events:auto;width:26px;height:34px;border:1px solid rgba(255,143,60,.55);background:rgba(10,16,22,.9);color:#ffc46b;font-size:11px;font-family:inherit;cursor:pointer;border-radius:4px;padding:0;line-height:1}
.modalScroll button:active{background:rgba(255,143,60,.3)}
/* ===== 第 9 批：记分板动态假延迟 ===== */
.pingCell{font-variant-numeric:tabular-nums;font-weight:800;font-size:10.5px;white-space:nowrap}
.pingCell.good{color:#7dff9a}.pingCell.ok{color:#ffd24a}.pingCell.bad{color:#ff6a6a}
.pingCell::before{content:'▮▮▮ ';font-size:8px;letter-spacing:-1px;opacity:.85}
.pingCell.ok::before{content:'▮▮▯ '}.pingCell.bad::before{content:'▮▯▯ '}
/* ===== 第 9 批：玩家资料 ===== */
.pfHero{display:flex;gap:10px;align-items:stretch;margin-bottom:10px}
.pfHero .pfCardWrap{flex:1;min-width:0}
.pfHero .dynCard{margin:0}
.pfGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(126px,1fr));gap:7px}
.pfCard{border:1px solid var(--line);background:rgba(255,255,255,.035);padding:7px 9px;display:flex;flex-direction:column;gap:2px;pointer-events:none}
.pfCard b{font-size:15px;color:var(--or2);font-weight:900;font-variant-numeric:tabular-nums}
.pfCard span{font-size:9.5px;color:var(--dim);letter-spacing:.05em}
.pfWide{grid-column:1/-1}
.pfWide b{font-size:12px;color:#d7ecff;font-weight:700;line-height:1.5}
.pfHist{display:flex;flex-direction:column;gap:5px;margin-top:2px}
.pfHistRow{display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--line);border-left:3px solid #5fd6ff;background:rgba(255,255,255,.035);cursor:pointer;pointer-events:auto;transition:background .15s,border-color .15s}
.pfHistRow:hover{background:rgba(255,143,60,.09);border-color:rgba(255,143,60,.55)}
.pfHistRow.win{border-left-color:#5df59a}.pfHistRow.lose{border-left-color:#ff5560}.pfHistRow.draw{border-left-color:#ffc46b}
.pfHistRow .phRes{flex:0 0 auto;font-size:10px;font-weight:900;padding:3px 6px;border-radius:2px;color:#06131a;background:#5df59a;letter-spacing:.05em}
.pfHistRow.lose .phRes{background:#ff6b73;color:#1a0508}.pfHistRow.draw .phRes{background:#ffd24a;color:#1c1405}
.pfHistRow .phMid{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.pfHistRow .phMid b{font-size:11.5px;color:#e9eef4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pfHistRow .phMid b em{font-style:normal;font-size:8.5px;color:#ffc46b;border:1px solid rgba(255,196,107,.4);padding:0 3px;margin-left:3px}
.pfHistRow .phMid span{font-size:9px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pfHistRow .phKd{flex:0 0 auto;text-align:right;display:flex;flex-direction:column;gap:1px}
.pfHistRow .phKd b{font-size:11.5px;color:#ffc46b;font-variant-numeric:tabular-nums}
.pfHistRow .phKd span{font-size:8px;color:var(--dim)}
.pfHistRow .phPlay{flex:0 0 auto;font-size:10px;font-weight:800;color:#06131a;background:linear-gradient(180deg,#9fe9ff,#45b4e6);padding:5px 8px;border-radius:3px;white-space:nowrap}
.pfHistRow.noRep .phPlay{background:rgba(255,255,255,.1);color:var(--dim)}
.pfHistRow.noRep{opacity:.72}
/* 第 48 批：排行榜卡片可点击 + 人机档案 */
.lbGrid .lbCard.clickable{pointer-events:auto;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;transition:border-color .15s,background .15s,transform .1s,box-shadow .15s}
.lbGrid .lbCard.clickable:hover{border-color:rgba(95,214,255,.65);background:rgba(95,214,255,.1);box-shadow:0 0 0 1px rgba(95,214,255,.22) inset}
.lbGrid .lbCard.clickable:active{transform:scale(.985);background:rgba(255,143,60,.14)}
.lbCard .lbMore{position:absolute;right:4px;bottom:3px;font-style:normal;font-size:8px;font-weight:700;color:#8fd8ff;opacity:.9;letter-spacing:.02em}
.lbGrid .lbCard.me .lbMore{color:#ffc46b}
.lbCard.clickable .lbInfo{padding-bottom:9px}
.bpHero{display:flex;align-items:center;gap:10px;padding:9px 10px;margin-bottom:7px;background:linear-gradient(120deg,rgba(95,214,255,.09),rgba(255,143,60,.06));border:1px solid rgba(95,214,255,.22)}
.bpHero .bpAv{flex:0 0 58px;width:58px;height:58px;border:1px solid rgba(95,214,255,.35);background:rgba(6,14,20,.55);display:flex;align-items:center;justify-content:center;overflow:hidden}
.bpHero .bpAv svg{width:100%;height:100%;display:block}
.bpHero .bpAvInfo{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.bpHero .bpAvInfo b{font-size:14px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bpHero .bpAvInfo span{font-size:10.5px;color:#ffc46b;font-weight:700}
.bpHero .bpAvInfo small{font-size:9px;color:var(--dim)}
.bpHero .bpRank{flex:0 0 auto;text-align:right;display:flex;flex-direction:column;gap:1px}
.bpHero .bpRank b{font-size:20px;color:#ffc46b;font-weight:900;line-height:1}
.bpHero .bpRank span{font-size:9px;color:#9fd8ff;max-width:120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bpHero .bpRank small{font-size:8.5px;color:var(--dim);white-space:nowrap}
.bpHead .pfCardWrap{width:100%}
.bpTag{font-style:normal;font-size:8px;color:#9fd8ff;border:1px solid rgba(95,214,255,.4);padding:0 3px;margin-left:2px;vertical-align:middle}
.pfHistRow.botHist{pointer-events:none!important;cursor:default;opacity:.9}
.pfHistRow.botHist:hover{background:rgba(255,255,255,.035);border-color:var(--line)}
.pfHistRow.botHist .phPlay{background:rgba(255,255,255,.08);color:var(--dim)}
@media (max-width:640px){
  .bpHero{gap:7px;padding:7px 8px}
  .bpHero .bpAv{flex-basis:46px;width:46px;height:46px}
  .bpHero .bpAvInfo b{font-size:12.5px}
  .bpHero .bpRank b{font-size:16px}
  .bpHero .bpRank span{max-width:82px}
  .pfHistRow.botHist .phPlay{display:none}
}
/* 第 10 批：对战回放 */
.rpMeta{display:flex;flex-wrap:wrap;align-items:center;gap:5px 10px;font-size:10px;color:#b9c8d6;margin-bottom:6px}
.rpMeta .rpRes{font-size:11px;font-weight:900;padding:2px 7px;color:#06131a;background:#5df59a;border-radius:2px}
.rpMeta .rpRes.lose{background:#ff6b73;color:#1a0508}.rpMeta .rpRes.draw{background:#ffd24a;color:#1c1405}
.rpMeta b{color:#ffc46b;font-weight:800}
.rpStage{position:relative;width:100%;height:clamp(190px,47vh,410px);background:#070c11;border:1px solid rgba(95,214,255,.28);overflow:hidden}
#rpCanvas{display:block;width:100%;height:100%}
.rpTop{position:absolute;left:8px;top:6px;right:8px;display:flex;align-items:center;gap:7px;pointer-events:none;text-shadow:0 1px 3px #000}
.rpTop .rpMode{font-size:10px;font-weight:800;color:#9fd8ff;background:rgba(6,10,14,.66);padding:2px 7px;border:1px solid rgba(95,214,255,.28)}
.rpTop .rpScore{display:flex;align-items:baseline;gap:5px;font-size:16px;font-weight:900;color:#fff;background:rgba(6,10,14,.66);padding:1px 9px;border:1px solid rgba(255,255,255,.12)}
.rpTop .rpScore b{font-variant-numeric:tabular-nums}.rpTop .rpScore b:first-child{color:#5fd6ff}.rpTop .rpScore b:last-child{color:#ff7a82}.rpTop .rpScore i{font-style:normal;color:var(--dim);font-size:11px}
.rpTop #rpClock{margin-left:auto;font-size:10.5px;font-weight:800;color:#d7ecff;background:rgba(6,10,14,.66);padding:2px 7px;border:1px solid rgba(255,255,255,.12);font-variant-numeric:tabular-nums}
.rpLegend{position:absolute;right:8px;bottom:6px;display:flex;gap:8px;font-size:8.5px;color:#cfdae4;background:rgba(6,10,14,.66);padding:2px 7px;pointer-events:none}
.rpLegend span{display:flex;align-items:center;gap:3px}.rpLegend i{display:inline-block;width:7px;height:7px;border-radius:50%}
.rpCtl{display:flex;align-items:center;gap:6px;margin-top:6px}
.rpCtl .rpBtn{pointer-events:auto;flex:0 0 auto;font-family:inherit;font-size:10px;font-weight:800;color:#e9eef4;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);padding:6px 8px;cursor:pointer;border-radius:3px;white-space:nowrap}
.rpCtl .rpBtn:hover{border-color:rgba(255,143,60,.6);color:#ffc46b}
.rpCtl #rpPlay{background:linear-gradient(180deg,#ffc46b,#ff8f3c);color:#0a0d10;border:0;min-width:64px}
.rpCtl #rpSpeed{min-width:40px;color:#5fd6ff;border-color:rgba(95,214,255,.4)}
.rpCtl #rpSeek{flex:1;min-width:60px;height:16px;accent-color:#ff8f3c;touch-action:none;pointer-events:auto;cursor:pointer}
.rpFeed{margin-top:5px;min-height:22px;max-height:64px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;padding:2px 0;-webkit-overflow-scrolling:touch}
.rpFeed .rpli{font-size:9.5px;color:#c7d5e2;display:flex;gap:6px;align-items:baseline;padding:1px 4px;border-left:2px solid rgba(255,143,60,.4);background:rgba(255,255,255,.025)}
.rpFeed .rpli b{color:#ffc46b;font-weight:800}.rpFeed .rpli em{font-style:normal;color:var(--dim);font-variant-numeric:tabular-nums}
.rpFeed .rpli.me{border-left-color:#ffd24a}.rpFeed .rpli.foe{border-left-color:#ff6b73}
/* 第 10 批：触屏弹窗滑动（隐藏箭头按钮，全区域可手指拖动） */
#modal,.modalBox{touch-action:pan-y}
@media (pointer:coarse){
  .modalScroll{display:none!important}
  .modalBody{padding-right:12px!important}
  .pfHistRow{padding:6px 7px;gap:6px}
  .pfHistRow .phKd span{display:none}
  .pfHistRow .phPlay{padding:4px 6px;font-size:9px}
}
@media (pointer:coarse) and (max-height:460px){
  .rpMeta{font-size:9px;gap:3px 7px;margin-bottom:4px}
  .rpStage{height:40vh;min-height:150px}
  .rpCtl{gap:4px;margin-top:4px}
  .rpCtl .rpBtn{padding:5px 6px;font-size:9px}
  .rpFeed{max-height:44px;min-height:18px}
  .rpTop .rpScore{font-size:13px}
  .rpLegend{display:none}
}
/* ===== 第 9 批：静态名片禁止动画、仅保留静态底纹 ===== */
.dynCard.staticCard{animation:none!important}
.dynCard.staticCard .dcFx,.dynCard.staticCard .dcSweep{display:none!important}
.dynCard.staticCard .dcGrid{opacity:.35}
/* 新增动态主题：烟花 / 灯笼 / 瑞兽 / 财金 / 雪夜 / 南瓜 / 幽灵 / 月兔 / 海洋 / 星穹 / 魔法 / 跨年 / 樱花 / 夜行 / 王牌 */
@keyframes dcFirework{0%{transform:translate(10%,10%) scale(.6);opacity:.15}45%{opacity:.85}100%{transform:translate(-8%,-12%) scale(1.6);opacity:.1}}
@keyframes dcLantern{0%,100%{transform:translateY(0) scale(1);opacity:.75}50%{transform:translateY(-7px) scale(1.12);opacity:1}}
@keyframes dcSnow9{0%{transform:translateY(-18%) rotate(0);opacity:.3}100%{transform:translateY(120%) rotate(200deg);opacity:.05}}
@keyframes dcGhost9{0%,100%{transform:translate(0,0) scale(1);opacity:.6}50%{transform:translate(8%,-8%) scale(1.22);opacity:1}}
@keyframes dcMoon9{0%,100%{box-shadow:inset 0 0 26px rgba(255,224,138,.16)}50%{box-shadow:inset 0 0 44px rgba(255,224,138,.36)}}
@keyframes dcAce{0%{transform:rotate(0) scale(.85);opacity:.5}50%{transform:rotate(180deg) scale(1.35);opacity:.95}100%{transform:rotate(360deg) scale(.85);opacity:.5}}
@keyframes dcAurora9{0%,100%{background-position:0% 50%,100% 50%}50%{background-position:100% 50%,0% 50%}}
@keyframes dcMagic9{0%,100%{transform:rotate(0) scale(.9);opacity:.5}50%{transform:rotate(160deg) scale(1.3);opacity:1}}
@keyframes dcStarry9{0%,100%{opacity:.55;transform:translateY(0)}50%{opacity:1;transform:translateY(-5px)}}
.cd-cny .dcFx.f1,.cd-firework .dcFx.f1,.cd-dragon9 .dcFx.f1,.cd-gold9 .dcFx.f1,.cd-zodiac .dcFx.f1{animation:dcFirework 2.4s ease-in-out infinite!important}
.cd-firework .dcFx.f2,.cd-dragon9 .dcFx.f2,.cd-cny .dcFx.f2{animation:dcFirework 3.1s ease-in-out infinite reverse!important}
.cd-lantern .dcFx.f1{animation:dcLantern 2.7s ease-in-out infinite!important;background:radial-gradient(circle,rgba(255,120,60,.6),transparent 65%)!important}
.cd-lantern .dcFx.f2{animation:dcLantern 3.4s ease-in-out .6s infinite!important}
.cd-snow9 .dcFx.f1{animation:dcSnow9 3.6s linear infinite!important}
.cd-snow9 .dcFx.f2{animation:dcSnow9 5.2s linear 1.2s infinite!important}
.cd-pumpkin .dcFx.f1{animation:dcPumpkin 2.2s ease-in-out infinite!important;background:radial-gradient(circle,rgba(255,138,26,.65),transparent 66%)!important}
.cd-ghost9 .dcFx.f1{animation:dcGhost9 2.8s ease-in-out infinite!important}
.cd-moon9 .dynCard,.cd-moon9{animation:dcMoon9 3.2s ease-in-out infinite}
.cd-wave9 .dcFx.f1{animation:dcWave 3s ease-in-out infinite!important;background:radial-gradient(circle at 30% 70%,rgba(127,230,255,.55),transparent 62%)!important}
.cd-ocean .dcFx.f1{animation:dcWave 3.8s ease-in-out infinite!important;background:radial-gradient(circle at 70% 30%,rgba(95,214,255,.55),transparent 65%)!important}
.cd-stars9 .dcFx.f1,.cd-planet .dcFx.f1,.cd-night9 .dcFx.f1{animation:dcStarry9 2.6s ease-in-out infinite!important}
.cd-planet .dcFx.f2{animation:dcAce 5s linear infinite!important}
.cd-magic9 .dcFx.f1{animation:dcMagic9 3.4s ease-in-out infinite!important}
.cd-ace .dcFx.f1{animation:dcAce 4.2s linear infinite!important;background:radial-gradient(circle,rgba(255,210,74,.5),transparent 64%)!important}
.cd-aurora{background-size:200% 200%,200% 200%,100% 100%!important;animation:dcAurora9 6s ease-in-out infinite,dcBg 9s linear infinite!important}
.cd-cyber9 .dcFx.f1{animation:dcStarry9 1.9s steps(2,end) infinite!important}
.cd-romance .dcFx.f1{animation:dcLantern 3.2s ease-in-out infinite!important;background:radial-gradient(circle,rgba(255,155,210,.6),transparent 66%)!important}
.cd-count .dcFx.f1{animation:dcFirework 1.8s ease-out infinite!important}
.cd-sakura9 .dcFx.f1{animation:dcSnow9 4.6s linear infinite!important;background:radial-gradient(circle,rgba(255,179,210,.6),transparent 64%)!important}
@keyframes dcPumpkin{0%,100%{transform:scale(.92) rotate(-4deg);opacity:.55}50%{transform:scale(1.18) rotate(4deg);opacity:.95}}
@keyframes dcWave{0%,100%{transform:translate(-6%,4%) scale(1.05);opacity:.55}50%{transform:translate(6%,-4%) scale(1.25);opacity:.95}}
/* ===== 第 31 批：200 张新名片主题底纹（8 套图案 × 25 组配色，动态/静态通用） ===== */
.dynCard.cd-p1{background:radial-gradient(circle at 16% 22%,rgba(255,255,255,.34) 0 2.5px,transparent 3.6px),radial-gradient(circle at 68% 66%,rgba(255,255,255,.2) 0 4px,transparent 5.2px),linear-gradient(130deg,var(--c1),var(--c2) 48%,var(--c1) 74%,var(--c2))!important;background-size:24px 24px,42px 42px,240% 240%!important}
.dynCard.cd-p2{background:repeating-linear-gradient(115deg,transparent 0 9px,rgba(255,255,255,.1) 9px 13px),linear-gradient(135deg,var(--c1),var(--c2) 52%,var(--c1))!important;background-size:auto,230% 230%!important}
.dynCard.cd-p3{background:repeating-conic-gradient(from 0deg at 22% 32%,rgba(255,255,255,.11) 0 10deg,transparent 10deg 25deg),linear-gradient(125deg,var(--c1),var(--c2) 50%,var(--c1) 78%,var(--c2))!important;background-size:auto,240% 240%!important}
.dynCard.cd-p4{background-image:linear-gradient(rgba(255,255,255,.1) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.1) 1px,transparent 1px),linear-gradient(135deg,var(--c1),var(--c2) 55%,var(--c1))!important;background-size:18px 18px,18px 18px,230% 230%!important}
.dynCard.cd-p5{background:repeating-radial-gradient(circle at 82% 8%,rgba(255,255,255,.13) 0 2px,transparent 3px 18px),linear-gradient(120deg,var(--c1),var(--c2) 50%,var(--c1))!important;background-size:auto,235% 235%!important}
.dynCard.cd-p6{background:repeating-radial-gradient(circle at 80% 48%,transparent 0 10px,rgba(255,255,255,.11) 11px 13px,transparent 14px 23px),linear-gradient(130deg,var(--c1),var(--c2) 48%,var(--c1))!important;background-size:auto,230% 230%!important}
.dynCard.cd-p7{background:repeating-linear-gradient(45deg,rgba(255,255,255,.1) 0 2px,transparent 2px 14px),repeating-linear-gradient(-45deg,rgba(255,255,255,.08) 0 2px,transparent 2px 14px),linear-gradient(135deg,var(--c1),var(--c2) 50%,var(--c1))!important;background-size:auto,auto,230% 230%!important}
.dynCard.cd-p8{background:radial-gradient(circle at 20% 28%,#fff 0 1.5px,transparent 2.4px),radial-gradient(circle at 62% 18%,var(--c3) 0 2px,transparent 3px),radial-gradient(circle at 84% 72%,#fff 0 1.2px,transparent 2.2px),linear-gradient(130deg,var(--c1),var(--c2) 50%,var(--c1))!important;background-size:34px 34px,52px 52px,46px 46px,240% 240%!important}
.dynCard.cd-anime{border-color:rgba(255,195,235,.62);box-shadow:inset 0 0 24px rgba(255,150,225,.17)}
.dynCard.cd-anime.staticCard{border-color:rgba(255,195,235,.72);box-shadow:inset 0 0 18px rgba(255,170,228,.22)}
.dynCard.cd-theme{border-color:rgba(255,225,170,.48)}
.dynCard.cd-p3 .dcFx.f1{animation:dcAce 7s linear infinite!important}
.dynCard.cd-p5 .dcFx.f1{animation:dcWave 3.4s ease-in-out infinite!important;background:radial-gradient(circle,rgba(255,255,255,.5),transparent 64%)!important}
.dynCard.cd-p8 .dcFx.f1{animation:dcStarry9 2.4s ease-in-out infinite!important}
.dynCard.cd-p1 .dcFx.f2{animation:dcLantern 3.6s ease-in-out infinite!important}
.dynCard.cd-p6 .dcSweep{animation-duration:2.7s}
`;
    document.head.appendChild(st);
    if (Game.isLandRotated()) { try { Game.applyLandCss(true, window.innerHeight, window.innerWidth); } catch (e) {} }
    // 动态元素
    const ui = this.$('ui');
    const bn = document.createElement('div'); bn.id = 'banner'; bn.innerHTML = '<b></b><span></span>'; ui.appendChild(bn);
    const wf = document.createElement('div'); wf.id = 'whiteFlash'; wf.className = 'flashFx'; wf.style.background = '#fff'; ui.appendChild(wf);
    const sf = document.createElement('div'); sf.id = 'spawnFlash'; sf.className = 'flashFx'; sf.style.background = '#04070a'; sf.style.zIndex = 54; ui.appendChild(sf);
    const mdBox = document.createElement('div'); mdBox.id = 'medals'; ui.appendChild(mdBox);
    // 菜单按钮
    const on = (id, fn) => { const el = this.$(id); if (el) el.addEventListener('click', (e) => { audioInit(); sfx('ui'); fn(e); }); };
    on('btnQuick', () => this.openDeploy(Game.quickMode, { randomMap: true }));
    on('btnRanked', () => this.startRankedMatch());
    on('btnLadder', () => this.openLadder());   // 第 117 批：大厅天梯面板（段位/晋级/赛季/天梯榜/一键天梯匹配）
    on('btnTrain', () => this.openDeploy('tdm', { training: true, mapId: 'train', diff: 0 }));
    on('btnProfile', () => this.openProfile());
    /* 第 14 批：大厅左上角档案卡 / 周榜 / 抽奖 / 军需箱入口 */
    on('btnMyProfile', () => this.openProfile());
    on('passRibbon', () => { this._modalKeepScroll = null; this.openPass(); });   // 第 24 批：大厅赛季通行证入口（左上档案卡正下方横条，不遮挡周榜/菜单）
    /* 排行榜入口移入大厅中央主按钮区，右侧菜单不再保留 */
    on('btnBoards', () => this.openBoards(0));
    on('btnLobbyBoard', () => this.openBoards(0));
    on('btnLotteryTop', () => this.openLottery());
    on('btnCrateTop', () => this.openCrate());
    on('btnLottery', () => this.openLottery());
    on('btnCrate', () => this.openCrate());
    on('btnSign', () => this.openMonthlySign());
    on('btnSignTop', () => this.openMonthlySign());
    on('btnRsCrate', () => this.openCrate());
    on('btnLoadout', () => { this._modalKeepScroll = null; this.openLoadout(); });
    on('btnChar', () => this.openChar());
    on('btnCard', () => this.openCards());
    on('btnGuide', () => this.openGuide(true));   // 第 89 批：新手指引（可随时在侧栏重看）
    on('btnAch', () => this.openAch());
    on('btnDaily', () => this.openDaily());
    on('btnWeekly', () => this.openWeekly());   // 第 125 批：周常挑战
    on('btnStats', () => this.openStats());     // 第 125 批：战绩统计面板
    on('btnBM', () => { audioInit(); sfx('ui'); this.openBlackMarket(); });
    on('btnSet', () => this.openSettings());
    // 第 28 批：竖屏提示层里的「立即横屏」按钮
    on('btnRotateNow', () => {
      if (!G.S || !G.S.settings) return;
      G.S.settings.autoLandscape = true; G.persist();
      Game.resize();
      this.toast('📱 已切换为横屏模式');
      if (this.modalOpen) this.refreshSettingsIfOpen();
    });
    on('btnBoost', () => this.toggleBoost());
    on('btnMusic', () => {
      audioInit();
      // 第 40 批：音乐关闭时不再提示“已切换”造成误解，直接引导到设置开启
      if (G.S && G.S.settings && G.S.settings.music === false) { this.toast('🔇 背景音乐已关闭：请先在「设置」中开启音乐'); return; }
      if (!G.Music) return;
      const tr = G.Music.next(); G.Music.ensure(); this.syncMusicLabel();
      this.toast('♪ 随机切换背景音乐：' + tr.name);
    });
    on('btnRename', () => this.openRename());
    // 部署页
    on('btnDeployBack', () => { Game.state = 'menu'; if (Game.randomizeMenuSquad) Game.randomizeMenuSquad(); this.showScreen('menu'); this.refreshMenu(); });
    on('btnDeploy', () => this.launchBattle());
    this.bindChips();
    // 弹窗
    // 第 133 批：键位自定义捕获（点击设置里的键位按钮后，按下新键即绑定；Esc 取消）
    window.addEventListener('keydown', (e) => {
      if (!this._bindAction) return;
      e.preventDefault(); e.stopPropagation();
      const act = this._bindAction; this._bindAction = null;
      if (e.code === 'Escape') { this.keepScroll(() => this.openSettings()); return; }
      if (!e.code) { this.keepScroll(() => this.openSettings()); return; }
      G.setKeybind(act, e.code);
      const nm = (G.KEY_ACTIONS.find(a => a.id === act) || {}).name || act;
      this.toast('⌨ 已绑定「' + nm + '」→ ' + G.keyLabel(e.code));
      this.keepScroll(() => this.openSettings());
    }, true);
    this.$('modalClose').addEventListener('click', () => this.closeModal());
    this.$('modalBody').addEventListener('click', (e) => this.onModalClick(e));
    this.$('modalBody').addEventListener('input', (e) => this.onModalInput(e));
    // 第 9 批：背包 / 设置等长弹窗顺滑滚动 —— 滚轮缓动 + 上下滑动按钮 + 触屏惯性
    const mb = this.$('modalBody');
    mb.addEventListener('wheel', (e) => {
      if (!this.modalOpen) return;
      // 第 63 批：在枪械改装横向配件条上支持触控板横滑 / Shift＋滚轮横滑；普通滚轮仍纵向滚动弹窗
      const gsStrip = e.target && e.target.closest ? e.target.closest('.gsChips[data-gsstrip]') : null;
      if (gsStrip && gsStrip.scrollWidth > gsStrip.clientWidth + 2) {
        const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
        if (dx) { e.preventDefault(); gsStrip.scrollLeft += dx * 1.1; return; }
      }
      // 第 111 批：枪械改装弹窗内，鼠标在整個改装框任意位置滚轮都滚动改装选项 / 皮肤列表，不再要求指针对准滚动条
      const gsBoxW = e.target && e.target.closest ? e.target.closest('#modal .modalBox.wideGs') : null;
      if (gsBoxW) {
        const scW = gsBoxW.querySelector('.gsOptList') || gsBoxW.querySelector('.gsSkGrid');
        if (scW && scW.scrollHeight > scW.clientHeight + 2) {
          e.preventDefault();
          scW.scrollTop = clamp(scW.scrollTop + e.deltaY * 1.05, 0, scW.scrollHeight - scW.clientHeight);
          return;
        }
      }
      e.preventDefault();
      const maxS = Math.max(0, mb.scrollHeight - mb.clientHeight);
      mb._target = clamp(mb.scrollTop + e.deltaY * 1.05, 0, maxS);
      if (!mb._anim) {
        const step = () => {
          if (!this.modalOpen) { mb._anim = 0; mb._target = null; return; }
          const tgt = mb._target == null ? mb.scrollTop : mb._target;
          const d = tgt - mb.scrollTop;
          if (Math.abs(d) < 0.6) { mb.scrollTop = tgt; mb._anim = 0; mb._target = null; return; }
          mb.scrollTop += d * 0.26;
          mb._anim = requestAnimationFrame(step);
        };
        mb._anim = requestAnimationFrame(step);
      }
    }, { passive: false });
    mb.addEventListener('scroll', () => { if (!mb._anim) mb._target = null; }, { passive: true });
    const scrollModal = (dir) => {
      const maxS = Math.max(0, mb.scrollHeight - mb.clientHeight);
      const tgt = clamp(mb.scrollTop + dir * mb.clientHeight * 0.62, 0, maxS);
      if (mb._anim) { cancelAnimationFrame(mb._anim); mb._anim = 0; }
      mb._target = null;
      try { mb.scrollTo({ top: tgt, behavior: 'smooth' }); } catch (err) { mb.scrollTop = tgt; }
    };
    const mUp = this.$('modalUp'), mDown = this.$('modalDown');
    if (mUp) mUp.addEventListener('click', (e) => { e.preventDefault(); audioInit(); sfx('ui'); scrollModal(-1); });
    if (mDown) mDown.addEventListener('click', (e) => { e.preventDefault(); audioInit(); sfx('ui'); scrollModal(1); });
    // 第 25 批：全区域触屏 / 鼠标拖动滑动已统一升级为 initPanScroll（上下左右 + 惯性 + 阻止滚动时误触）
    // 结算
    on('btnHome', () => { Game.quitBattle(); });
    on('btnAgain', () => this.againBattle());
    // HUD 按钮（第 71 批：暂停/视角/聊天/配装/等改为触屏 pointerdown 即时触发，见 bindTouch 的 tapBtn）
    // 第 12 批：战况按钮改为「按住显示、松开关闭」，不暂停、不弹鼠标
    { const bb = this.$('btnBoard'); if (bb) {
      const dn = (e) => { e.preventDefault(); audioInit(); this.boardDown(); };
      const up = () => { if (this.boardHold) this.boardUp(false); };
      bb.addEventListener('pointerdown', dn);
      bb.addEventListener('pointerup', up); bb.addEventListener('pointercancel', up); bb.addEventListener('pointerleave', up);
    } }
    // 第 46 批：手机/鼠标点配装条也可切换配装组（第 71 批：tapBtn 绑定，见 bindTouch）
    // 第 32 批：聊天频道按钮（团队 / 全部）+ 输入栏（PC 也可用 J / K 呼出）
    // 第 71 批：聊天发送/取消改为触屏 tapBtn（见 bindTouch），摇杆未松手时第二指也能点
    // 抽奖 / 开箱按钮按下态颜色反馈：pointerdown 加 .pressing（触屏 + 鼠标都稳定显示亮蓝），松开 / 取消 / 移出时清除
    { const mbp = this.$('modalBody'); if (mbp) {
      const press = (e) => { const b = e.target && e.target.closest ? e.target.closest('.drawBtn') : null; if (!b || b.disabled || b.classList.contains('no')) return; b.classList.add('pressing'); };
      const release = () => { mbp.querySelectorAll('.drawBtn.pressing').forEach(b => b.classList.remove('pressing')); };
      mbp.addEventListener('pointerdown', press, { passive: true });
      mbp.addEventListener('pointerup', release, { passive: true });
      mbp.addEventListener('pointercancel', release, { passive: true });
      document.addEventListener('pointerup', release, { passive: true });
      document.addEventListener('pointercancel', release, { passive: true });
    } }
    { const ci = this.$('chatInput'); if (ci) {
      ci.addEventListener('compositionstart', () => { this._chatComp = true; });
      ci.addEventListener('compositionend', () => { this._chatComp = false; });
      ci.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter') {
          if (e.isComposing || this._chatComp || e.keyCode === 229) return;
          e.preventDefault(); this.sendChatInput();
        } else if (e.key === 'Escape' || e.code === 'Escape') {
          e.preventDefault(); this.closeChatInput(true);
        }
      });
      ci.addEventListener('keyup', (e) => { e.stopPropagation(); });
    } }
    // 第 71 批：btnVeh / streakBtn 改为触屏 tapBtn（pointerdown），多指移动中也能触发
    this.$('kcSkip').addEventListener('click', () => { if (Game.subState === 'killcam') Game.endKillcam(); });
    on('btnSpec', () => { if (Game.subState === 'spectate') Game.spectateNext(); });
    // 第 92 批：载具 HUD 武器槽 / 0.5× 变焦按钮（触屏点选；PC 也可点击）
    { const vhEl = this.$('vehHint'); if (vhEl) vhEl.addEventListener('click', (e) => {
        const b = e.target && e.target.closest ? e.target.closest('[data-vslot],[data-vzoom]') : null; if (!b) return;
        const p = Game.player; if (!p || !p.vehicle) return;
        e.preventDefault(); e.stopPropagation(); audioInit();
        if (b.dataset.vzoom != null) Game.toggleVehicleZoom(p.vehicle);
        else Game.selectVehicleWeapon(p.vehicle, parseInt(b.dataset.vslot, 10));
      }); }
    // 触屏
    this.bindTouch();
    // 第 25 批：所有可滚动区域（弹窗 / 背包 / 大厅侧栏 / 模式面板 / 部署列表 / 结算 / 榜单）统一支持触屏与电脑鼠标拖动、上下左右滑动
    this.initPanScroll();
    // 快捷模式
    this.renderQuickModes();
    this.refreshMenu();
    this.syncAutoButtons(true);
    if (G.Perf && G.Perf.mark) G.Perf.mark('lobbyReady');
    // 第 89 批：首次进入大厅自动展示 3 步新手指引（自动化测试环境 webdriver 下不自动弹窗，避免打断既有回归）
    setTimeout(() => { try { this.maybeShowGuide(); } catch (e) { } }, 420);
    // 第 26 批：账号初始化（读取本机账号；勾选「记住密码」时用本机设备密钥自动解锁）
    if (G.Acc && G.Acc.init) G.Acc.init().then(() => { this.syncAutoButtons(true); if (this.modalOpen) this.refreshSettingsIfOpen(); }).catch(() => { });
  },

  /* ============================ 菜单 ============================ */
  // 第 103 批：大厅左下模式面板已移除，模式与地图统一在「快速匹配」部署页内选择
  /* 第 17 批：模式说明（保留数据方法供部署页与测试使用） */
  modeSub(m) {
    const n = m.target;
    switch (m.id) {
      case 'tdm': return '4v4 · 先到 ' + n + ' 杀';
      case 'dom': return '4v4 · 5 据点 · ' + n + ' 分';
      case 'sd': return '4v4 · 9 回合 5 胜';
      case 'koth': return '4v4 · 热点 ' + n + ' 分';
      case 'kc': return '4v4 · 军牌 ' + n + ' 分';
      case 'ffa': return '8 人 · 先到 ' + n + ' 杀';
      case 'gg': return '8 人 · ' + (G.MODE_WEAPON && G.MODE_WEAPON.gg ? G.MODE_WEAPON.gg.length : n) + ' 级武器阶梯';
      case 'sniper': return '4v4 · 狙击 ' + n + ' 杀';
      case 'melee': return '4v4 · 近战 ' + n + ' 杀';
      case 'pistol': return '4v4 · 手枪 ' + n + ' 杀';
      case 'shotgun': return '4v4 · 霰弹 ' + n + ' 杀';
      case 'roulette': return '4v4 · 每 20 秒轮盘换枪';
      case 'war': return '24 人 · 三方混战';
      case 'armor': return '12 人 · 6v6 装甲载具';
      case 'guard': return 'PVE · 15 波守卫基地';
      default: return m.short || '';
    }
  },
  syncQuickInfo() {
    const m = MODES.find(x => x.id === Game.quickMode) || MODES[0];
    this.setText('quickModeCount', MODES.length + ' 种');
    this.setText('quickModeInfo', '当前：' + m.name + '（' + m.short + '）· ' + m.desc);
  },
  renderQuickModes() {
    const box = this.$('quickModes'); if (!box) return;
    box.innerHTML = MODES.map(m => `<button class="qchip${Game.quickMode === m.id ? ' on' : ''}" data-mode="${m.id}" title="${m.name} · ${m.desc}"><b>${m.name}<em>${m.short}</em></b><span>${this.modeSub(m)}</span></button>`).join('');
    this.syncQuickInfo();
    if (!box._bound) {
      box._bound = true;
      box.addEventListener('click', e => {
        const b = e.target.closest('.qchip'); if (!b) return;
        Game.quickMode = b.dataset.mode; sfx('ui'); this.renderQuickModes(); this.refreshMenu();
      });
    }
  },
  refreshMenu() {
    const S = G.S, r = rankFromXP(S.totalXP), t = tierOf(S.rp);
    if (G.ensureSeason) G.ensureSeason();      // 第 14 批：跨赛季（3 个月）自动按最高段位 + 分数软重置
    if (G.syncWeek) G.syncWeek(S);             // 跨周自动轮换周榜与 5 次抽奖
    const ico = r.icon || G.rankIconOf(r.rank);
    // ---- 第 14 批：大厅左上角玩家档案卡（头像 / 等级 / 军衔图标 / 段位 / CP / 经验 / 赛季 / 改名 / 资料） ----
    const av = this.$('mAvatar'); if (av) { const key = S.char.gender + '|' + S.char.outfit; if (av._k !== key) { av._k = key; av.innerHTML = operatorSVG(S.char.outfit, S.char.gender); } }
    this.setText('mName', S.name);
    this.setText('mBadgeNum', String(r.rank));
    this.setText('mRankName', r.name);
    this.setText('mLevel', '玩家等级 ' + r.rank);
    this.setText('mTier', t.name + ' ' + t.div);
    { const rpNow = Math.round(S.rp || 0), pg = G.rankProgress(rpNow); const rpTxt = rpNow + ' RP · ' + (pg.infinite ? '距下一星 ' : '距晋级 ') + pg.need + ' RP';
      this.setText('mRp', rpTxt); const mr = this.$('mRp'); if (mr) mr.title = '排位段位（与玩家等级独立）· 当前 ' + pg.label + ' · 下一段位：' + pg.nextLabel + '（还差 ' + pg.need + ' RP）'; }
    this.setText('mCp', 'CP ' + Math.floor(S.cp || 0));
    this.setText('xpText', r.into + ' / ' + r.need + ' XP');
    const xpFill = this.$('xpFill'); if (xpFill) xpFill.style.width = clamp(r.into / r.need * 100, 0, 100) + '%';
    const ri = this.$('mRankIcon'); if (ri) { ri.textContent = ico.glyph; ri.style.color = ico.color; ri.style.borderColor = ico.color; ri.title = r.name; }
    const tierEl = this.$('mTier'); if (tierEl) { tierEl.style.color = t.color; tierEl.style.borderColor = t.color; }
    const sea = G.seasonOf ? G.seasonOf() : null, ss = S.season || {};
    this.setText('mSeason', sea ? ('赛季 ' + sea.id + '/' + (sea.total || G.SEASON_COUNT || 6) + ' · ' + (sea.name || '') + ' · 剩 ' + sea.daysLeft + ' 天 · 最高 ' + tierOf(ss.peakRp || 0).label) : '');
    // 第 117 批：大厅天梯入口徽标（当前段位 + RP 提示）
    { const lb = this.$('ladderBadge'); if (lb) { lb.textContent = t.name + ' ' + t.div; lb.style.color = t.color; }
      const lbBtn = this.$('btnLadder'); if (lbBtn) lbBtn.title = '天梯：' + t.label + ' · ' + Math.round(S.rp || 0) + ' RP · 距 ' + G.rankProgress(Math.round(S.rp || 0)).nextLabel + ' 还差 ' + G.rankProgress(Math.round(S.rp || 0)).need + ' RP（点击查看天梯面板 / 一键天梯匹配）'; }
    // 第 24 批：大厅赛季通行证横条（在左上档案卡正下方，不与周榜/右侧菜单重叠）
    if (G.bpEnsure) { try {
      const b = G.bpEnsure(S);
      this.setText('passLv', 'Lv.' + b.lv + (b.extraLv ? ' (+' + b.extraLv + ')' : '') + ' / ' + G.BP_MAX_LV);
      this.setText('passState', b.bought ? (b.lv >= G.BP_MAX_LV ? '满级 · 额外奖励中' : '已解锁') : '100 CP 解锁');
      const pf = this.$('passFill'); if (pf) pf.style.width = (b.lv >= G.BP_MAX_LV ? 100 : clamp(((b.xp % G.BP_XP_PER) / G.BP_XP_PER) * 100, 0, 100)) + '%';
      const pr = this.$('passRibbon'); if (pr) { pr.classList.toggle('bought', !!b.bought); pr.classList.toggle('maxed', b.lv >= G.BP_MAX_LV); }
      const pd = this.$('passDot'); if (pd) { pd.hidden = !((b.unread || 0) > 0 || !!b.notice); pd.title = (b.unread || 0) > 0 ? ('赛季通行证有 ' + b.unread + ' 个新等级奖励待查看') : ''; }
    } catch (e) {} }
    // 第 98 批：成就红点（有新解锁未查看）、黑市刷新倒计时与红点
    { const ad = this.$('achDot'); const an = (S.achNew && S.achNew.length) || 0; if (ad) { ad.hidden = an <= 0; ad.title = an > 0 ? ('新成就解锁 ×' + an) : ''; } const ab = this.$('achBadge'); if (ab) ab.textContent = an > 0 ? ('新 ' + an) : '›'; }
    try {
      const bm = G.bmEnsure ? G.bmEnsure(S) : (S.bm || null);
      if (bm) {
        const wi = G.bmWeekInfo ? G.bmWeekInfo() : { daysLeft: 7 };
        const bmb = this.$('bmBadge'); if (bmb) bmb.textContent = wi.daysLeft + '天';
        const bmBtn = this.$('btnBM'); if (bmBtn) bmBtn.title = '黑市：每周一 00:00 自动刷新（约 ' + wi.daysLeft + ' 天后换新）· CP 直购未拥有的随机道具，不发 CP、不重复售卖';
        const canBuy = (bm.offers || []).some(o => !(bm.bought || []).includes(o.uid) && !G.bmIsOwned(S, o.kind, o.id) && (S.cp || 0) >= o.price);
        const bmd = this.$('bmDot'); if (bmd) { bmd.hidden = !canBuy; bmd.title = canBuy ? '黑市有可购买的未拥有商品' : ''; }
      }
    } catch (e) {}
    const bd = this.$('mBadge'); if (bd) { bd.style.borderColor = ico.color; bd.title = '军衔：' + r.name; }
    this.setText('mBoxes', String(S.boxes || 0));
    this.setText('mDrawLeft', String(S.draw ? S.draw.left : 5) + '/5');
    this.setText('boostLabel', S.boostNext ? '双倍：开✓' : '双倍：关');
    this.setText('boostCount', S.boostNext ? '×2' : '卡×' + (S.tokens || 0));
    const bb = this.$('btnBoost'); if (bb) { bb.classList.toggle('boostOn', !!S.boostNext); bb.style.color = S.boostNext ? 'var(--or2)' : ''; }
    this.setText('mEventText', (S.boostNext ? '🔥 双倍经验：已开启（下一场战斗生效）' : '双倍经验：未开启') + ' · 今日已战斗 ' + (S.matchesToday || 0) + ' 场 · 双倍卡 ×' + (S.tokens || 0) + ' · CP ' + Math.floor(S.cp || 0));
    const dl = this.$('drawBadge'); if (dl) dl.textContent = (S.draw ? S.draw.left : 5) + '/5';
    const _boxN = S.boxes || 0;
    /* 第 174 批：取消军需箱开箱时间限制——免费军需箱随时可无限领取，无每日刷新倒计时（徽标常亮提示） */
    let _freeReady = false; try { _freeReady = !!(G.dailyFreeCrateInfo && !G.dailyFreeCrateInfo().claimed); } catch (e) { }
    const _hasAny = _boxN > 0 || _freeReady;
    const cb = this.$('crateBadge'); if (cb) cb.textContent = '×' + _boxN;
    const _ct = _boxN > 0 ? ('有 ' + _boxN + ' 个免费军需箱可开启 · 免费箱不限时可领') : (_freeReady ? '免费军需箱可随时领取（不限时）' : '暂无免费军需箱（可用 CP 开启）');
    const cbtn = this.$('btnCrate'); if (cbtn) { cbtn.classList.toggle('noBox', !_hasAny); cbtn.classList.toggle('hasBox', _hasAny); cbtn.title = _ct; }
    const ctop = this.$('btnCrateTop'); if (ctop) { ctop.classList.toggle('noBox', !_hasAny); ctop.classList.toggle('hasBox', _hasAny); ctop.title = _ct; }
    if (S.seasonResetNotice) {
      const nr = S.seasonResetNotice; S.seasonResetNotice = null; G.persist();
      const _self = this; clearTimeout(this._seaNoticeT);
      this._seaNoticeT = setTimeout(() => { _self.toast('🏆 新赛季 ' + nr.to + (nr.toName ? ' · ' + nr.toName : '') + ' 开启：按上赛季最高段位软重置 ' + nr.peakTier + ' → ' + nr.newTier + '（' + nr.newRp + ' RP）'); }, 500);
    }
    const qb = this.$('btnQuick');
    if (qb) { const span = qb.querySelector('span'); if (span) span.textContent = MODES.length + ' 种模式 · ' + MAPS.length + ' 张地图 · 每模式推荐池 · 点击选择'; }
    this.syncQuickInfo();
    // 第 49 批性能优化：周榜已收进排行榜弹窗（#lobbyBoard 永久隐藏），大厅刷新时不再为隐藏区构建 101 张卡片和上百个 SVG 节点
    const _lbBox = this.$('lobbyBoard');
    if (_lbBox && _lbBox.offsetParent !== null) this.renderLobbyBoard();
    this.setText('boardBadge', '3 榜');
    this.syncMusicLabel(); this.syncViewBtn();
    this.ensureDailyChip();
    this.ensureWeeklyChip();
    this.ensureSignChip();
    // 第 98 批：大厅自动提示队列（成就解锁弹窗 → 赛季通行证升级弹窗 → 每周排行榜弹窗）
    clearTimeout(this._popT);
    this._popT = setTimeout(() => { this._autoPopups(); }, 320);
  },
  /* ============================ 第 98 批：大厅自动提示队列 / 黑市 ============================ */
  _autoPopups() {
    if (this.modalOpen || Game.state !== 'menu' || !G.S) return;
    if (this._popBusy) return;
    const S = G.S;
    // 1）成就解锁弹窗（逐批展示，按解锁顺序；第 178 批：过滤已完成且已展示过的陈旧队列，展示即落盘防重复弹窗）
    if (Array.isArray(S.achQueue) && S.achQueue.length) {
      if (!S.achSeen || typeof S.achSeen !== 'object' || Array.isArray(S.achSeen)) S.achSeen = {};
      const valid = S.achQueue.filter(id => !!S.ach[id] && !S.achSeen[id] && ACHS.some(a => a.id === id));
      const ids = valid.slice(0, 6);
      S.achQueue = valid.slice(6);
      const list = ids.map(id => ACHS.find(a => a.id === id)).filter(Boolean);
      if (list.length) {
        ids.forEach(id => { S.achSeen[id] = 1; });
        if (Array.isArray(S.achNew)) S.achNew = S.achNew.filter(id => !ids.includes(id));
        G.persist();
        this._popBusy = true;
        const body = `<div class="bmPop">${list.map(a => `<div class="bmPopIt"><i>${a.icon}</i><div><b>${escapeHtml(a.name)}</b><span>${escapeHtml(a.desc)}</span></div><em>新成就</em></div>`).join('')}</div>
          <div class="miniNote">第 98 批新增 100 个简单成就，共 ${ACHS.length} 个成就等你完成；已达成 ${Object.keys(S.ach || {}).length} / ${ACHS.length}。</div>`;
        this.openModal('🏅 成就解锁', '恭喜完成以下成就', body, [{ label: '收下', fn: () => this.closeModal() }]);
        return;
      }
      G.persist();
    }
    // 2）赛季通行证等级奖励弹窗
    const b = G.bpEnsure ? G.bpEnsure(S) : (S.bp || null);
    if (b && b.notice) {
      const nt = b.notice; b.notice = null; b.unread = 0; G.persist();
      this._popBusy = true;
      const upTxt = (nt.extraUp || nt.up || 0) > 0 ? `等级提升至 Lv.${nt.lv}${nt.extraLv ? '（额外等级 +' + nt.extraLv + '）' : ''}` : (nt.bought ? '已解锁全部已达成等级奖励' : `已达到 Lv.${nt.lv}`);
      const rewards = Array.isArray(nt.rewards) ? nt.rewards : [];
      const body = `<div class="wbPop"><div class="wbBig">🎫 Lv.${nt.lv}${nt.extraLv ? ' + 额外 ' + nt.extraLv : ''}</div><div class="wbSub">${escapeHtml(upTxt)} · 本赛季通行证奖励已自动发放到账</div>
        <div class="passPopNews">${rewards.length ? rewards.map(r => `<span>${r.icon || '🎁'} ${escapeHtml(r.text || r.name || '')}</span>`).join('') : '<span>🎁 已获得对应等级奖励</span>'}</div>
        <div class="miniNote">在通行证里可查看 1–${G.BP_MAX_LV} 级全部奖励轨道；升级还会继续解锁新奖励。</div></div>`;
      this.openModal('🎫 赛季通行证升级', '等级奖励已到账', body, [{ label: '查看通行证', cls: 'ghost', fn: () => { this._popBusy = false; this.openPass(); } }, { label: '收下', fn: () => this.closeModal() }]);
      return;
    }
    // 3）每周排行榜弹窗：每周首次进入大厅提示名次、本周击杀与上周对比
    try {
      const wi = G.bmWeekInfo ? G.bmWeekInfo() : null;
      const wk = wi ? wi.week : '';
      if (S.board && wk && S.board.noticeWeek !== wk && ((S.matches || 0) > 0 || (S.board.bestRank || 0) > 0 || (S.weekKills || 0) > 0)) {
        const wb = G.getWeeklyBoard ? G.getWeeklyBoard() : null;
        S.board.noticeWeek = wk; S.board.week = wk; S.board.myRank = wb ? wb.meRank : (S.board.myRank || 0); S.board.bestRank = Math.min(S.board.bestRank || 999, S.board.myRank); G.persist();
        this._popBusy = true;
        const rank = S.board.myRank || (wb && wb.meRank) || 0;
        const prev = S.board.prevRank || 0, prevKey = S.board.prevWeek || '';
        const diff = (prev > 0 && rank > 0) ? (prev - rank) : 0;
        const diffTxt = prev > 0 && rank > 0 ? (diff > 0 ? `比上周 <b style="color:#58e08a">上升 ${diff} 名</b>` : diff < 0 ? `比上周 <b style="color:#ff7a6a">下降 ${-diff} 名</b>` : '与上周名次持平') : (prevKey ? '上周暂无排名' : '本周新上榜');
        const body = `<div class="wbPop"><div class="wbBig">第 ${rank || '—'} 名</div><div class="wbSub">${wk} 周榜 · 共 101 名参赛者 · ${escapeHtml(diffTxt.replace(/<[^>]+>/g, ''))}</div>
          <div class="wbRow"><span>本周击杀</span><b>${S.weekKills || 0}</b></div>
          <div class="wbRow"><span>周榜排名</span><b>第 ${rank || '—'} 名</b></div>
          <div class="wbRow"><span>本周开始</span><b>${wk === wi.week ? ('还剩 ' + wi.daysLeft + ' 天') : '—'}</b></div>
          <div class="wbRow"><span>下周结算</span><b>周一 00:00 自动刷新</b></div>
          <div class="miniNote">${diffTxt}。每周一 00:00 周榜、击杀与排名都会重新统计，本周继续作战冲击更高名次！</div></div>`;
        this.openModal('🏆 每周排行榜', '本周周榜已刷新', body, [{ label: '查看完整周榜', cls: 'ghost', fn: () => { this._popBusy = false; this.openBoards(0); } }, { label: '知道了', fn: () => this.closeModal() }]);
        return;
      }
    } catch (e) {}
  },
  openBlackMarket() {
    const S = G.S; if (!S) return;
    // 第 99 批：任何旧存档/云合并脏数据都不能让黑市“点不开”——出错时重置黑市数据并继续正常打开弹窗
    let b = null, wi = { week: '', daysLeft: 7 };
    try { b = G.bmEnsure(S); wi = G.bmWeekInfo(); }
    catch (e) {
      try { S.bm = null; b = G.bmEnsure(S); wi = G.bmWeekInfo(); }
      catch (e2) { b = { week: wi.week || '', offers: [], bought: [], owned: [], log: [] }; }
    }
    if (!b) b = { week: '', offers: [], bought: [], owned: [], log: [] };
    const offers = (b.offers || []).filter(o => o && o.uid && o.kind != null);
    const cP = Math.floor(Number(S.cp) || 0);
    const cards = offers.map(o => {
      const bought = (b.bought || []).indexOf(o.uid) >= 0;
      const owned = G.bmIsOwned(S, o.kind, o.id);
      const disabled = bought || owned || cP < o.price;
      const btnTxt = bought ? '✓ 本周已购买' : owned ? '已拥有 · 不重复售卖' : (cP < o.price ? 'CP 不足（差 ' + (o.price - cP) + '）' : '💎 ' + o.price + ' CP 购买');
      return `<div class="bmCard${bought ? ' bought' : ''}" style="border-top-color:${o.color || '#62c8ff'}">
        <span class="bmRar" style="color:${o.color || '#62c8ff'}">${escapeHtml(o.rarityName || '稀有')}</span>
        <i class="bmIco">${o.icon}</i>
        <b class="bmName">${escapeHtml(o.name)}</b>
        <span class="bmSub">${escapeHtml(o.sub || '')}</span>
        <span class="bmDesc">${escapeHtml(o.desc || '')}</span>
        <span class="bmPrice">💎 ${o.price} CP</span>
        <button class="bmBuy" data-act="bmBuy" data-val="${o.uid}" ${disabled ? 'disabled' : ''}>${btnTxt}</button>
      </div>`;
    }).join('');
    const logHtml = (b.log && b.log.length) ? `<div class="bmLog"><b>📜 最近黑市成交：</b>${b.log.slice(0, 6).map(x => `${x.icon || '🛒'} ${escapeHtml(x.name)} <b>${x.price} CP</b>`).join(' · ')}</div>` : '';
    const body = `<div class="bmHead"><span class="tag cy">🏪 本周黑市 · ${escapeHtml(b.week || wi.week)}</span><span class="bmCP">当前 CP ${cP}</span></div>
      <div class="bmWeekly">🕒 每周一 00:00 自动刷新（约 ${wi.daysLeft} 天后换新）· 每周 6 件随机商品，只从你尚未拥有的内容中抽取：未解锁武器 / 近战武器 / 枪械皮肤 / 角色 / 名片 / 经验卡（投掷物与战术装备默认全部开放，不在黑市售卖）· <b>售价为昂贵的随机 CP，黑市绝不发放 CP，也不会刷出已拥有或已购买过的物品</b>。</div>
      <div class="bmGrid">${cards || '<div class="miniNote">本周黑市商品已全部拥有，下周刷新新商品。</div>'}</div>${logHtml}
      <div class="miniNote">黑市商品为「随机未拥有、非锁定的新内容」直购：武器 / 近战 / 枪皮 / 角色 / 名片购入后永久拥有；经验卡购买后立即到账并可能触发军衔晋升。${(b.owned || []).length ? ' 你已通过黑市永久收录 ' + b.owned.length + ' 件藏品。' : ''}</div>`;
    this.openModal('🏪 大厅黑市', '每周随机未拥有好物 · CP 直购 · 不发 CP · 不重复', body, [{ label: '关闭', fn: () => this.closeModal() }]);
  },
  renderLobbyBoard(force) {
    const box = this.$('lbTrack'); if (!box || !G.getWeeklyBoard) return;
    const S = G.S, b = G.getWeeklyBoard(force);
    if (S.board && (S.board.myRank !== b.meRank || S.board.week !== b.week)) {
      S.board.week = b.week; S.board.myRank = b.meRank; S.board.bestRank = Math.min(S.board.bestRank || 999, b.meRank);
      G.persist();
    }
    this.setText('lbWeek', '本周 · ' + b.week + ' · 101 人');
    this.setText('lbMe', '我的排名：第 ' + b.meRank + ' 名 · 本周击杀 ' + (S.weekKills || 0));
    const html = b.list.map(x => `<div class="lbCard${x.isPlayer ? ' me' : ''}" data-pos="${x.rankPos}">
        <span class="lbPos${x.rankPos <= 3 ? ' top' : ''}">${x.rankPos}</span>
        <div class="lbAv">${operatorSVG(x.outfit, x.gender || 'male')}</div>
        <div class="lbInfo"><b>${escapeHtml(x.name)}${x.isPlayer ? '<em>你</em>' : ''}</b><span>Lv.${x.level} ${escapeHtml(x.rankName)}</span><small>${escapeHtml(x.tierLabel || '')}</small></div>
        <div class="lbKills"><b>${x.kills}</b><span>本周击杀</span></div>
      </div>`).join('');
    if (box._html !== html) {
      box._html = html; box.innerHTML = html;
      const meEl = box.querySelector('.lbCard.me');
      if (meEl) { try { box.scrollLeft = Math.max(0, meEl.offsetLeft - box.clientWidth / 2 + meEl.clientWidth / 2); } catch (e) { } }
    }
  },
  /* ============================ 第 25 批：排行榜总入口（周榜收进弹窗 · 新增排位段位榜 + 每周随机指标榜） ============================ */
  lbCardHtml(x, kind, idx, tab) {
    let big = x.kills, unit = '本周击杀', sub = `本周击杀 · ${x.matches} 场`;
    if (kind === 1) { big = x.rp; unit = 'RP'; sub = `${x.unit ? '' : ''}${x.tierLabel} · KD ${Number(x.kd || 0).toFixed(2)} · ${x.matches} 场`; }
    else if (kind === 2) { big = x.value; unit = x.unit || '击杀'; sub = `${x.unit} · ${x.matches} 场 · KD ${Number(x.kd || 0).toFixed(2)}`; }
    const tierCol = x.tierColor ? ` style="color:${x.tierColor}"` : '';
    // 第 48 批：榜单卡片全部可点击 —— 人机打开「人机档案」，玩家打开「玩家档案」
    const clickable = (idx != null) ? ` clickable" role="button" tabindex="0" data-act="${x.isPlayer ? 'profileMe' : 'botProfile'}" data-val="${x.isPlayer ? (tab == null ? 0 : tab) : ((tab == null ? kind : tab) + ':' + idx)}` : '';
    return `<div class="lbCard${x.isPlayer ? ' me' : ''}${clickable}">
        <span class="lbPos${x.rankPos <= 3 ? ' top' : ''}">${x.rankPos}</span>
        <div class="lbAv">${operatorSVG(x.outfit, x.gender || 'male')}</div>
        <div class="lbInfo"><b>${escapeHtml(x.name)}${x.isPlayer ? '<em>你</em>' : ''}</b><span>Lv.${x.level} ${escapeHtml(x.rankName)}</span><small${tierCol}>${escapeHtml(x.tierLabel || '')}${kind !== 1 ? ' · RP ' + x.rp : ''}</small><small>${escapeHtml(sub)}</small></div>
        <div class="lbKills"><b>${big}</b><span>${escapeHtml(unit)}</span></div>
        ${idx != null ? `<i class="lbMore">${x.isPlayer ? '我的档案' : '查看档案'} ›</i>` : ''}
      </div>`;
  },
  openBoards(tab) {
    tab = (tab === 1 || tab === '1') ? 1 : ((tab === 2 || tab === '2') ? 2 : 0);
    this.boardTab = tab;
    const S = G.S;
    let b, kind = tab;
    if (tab === 1) b = G.getTierBoard();
    else if (tab === 2) b = G.getRandomKillBoard();
    else b = G.getWeeklyBoard();
    if (tab === 0 && S.board && (S.board.myRank !== b.meRank || S.board.week !== b.week)) { S.board.week = b.week; S.board.myRank = b.meRank; G.persist(); }
    const rb = G.getRandomKillBoard();
    const tabs = [{ i: 0, n: '本周击杀榜' }, { i: 1, n: '排位段位榜' }, { i: 2, n: '每周随机榜 · ' + rb.metric.name.replace('本周', '') }];
    let summary, note, subtitle;
    if (tab === 1) {
      const pt = tierOf(S.rp || 0);
      summary = `<span>我的排名：<b>第 ${b.meRank} 名</b></span><span>我的段位：<b>${pt.name} ${pt.div}</b></span><span>我的 RP：<b>${S.rp || 0}</b></span><span>周榜周期：<b>${b.week}</b></span>`;
      note = '👆 点击任意卡片查看完整「个人档案」（名信片 · 战绩 · KD · 命中率 · 近期战绩）。<br>排位段位榜：100 名玩家（段位 / RP / 等级 / 军衔各不相同）+ 你本人，共 101 人按排位 RP 从高到低排序；<b>榜单数据动态变化</b>（每分钟刷新 RP / 段位 / 排名），每周一 0 点换榜。';
      subtitle = '100 名玩家 + 你 · 按排位 RP 排序 · 榜单数据实时动态刷新';
    } else if (tab === 2) {
      const m = b.metric;
      summary = `<span>我的排名：<b>第 ${b.meRank} 名</b></span><span>本周主题：<b>${m.name}</b></span><span>我的${m.unit}：<b>${b.player.value}</b></span><span>周榜周期：<b>${b.week}</b></span>`;
      note = `👆 点击任意卡片查看完整「个人档案」（名信片 · 战绩 · KD · 命中率 · 近期战绩）。<br>每周随机指标榜 · 本周主题「${m.name}」（${m.desc}）：100 名玩家 + 你本人共 101 人；每周一 0 点主题与榜单动态重排（爆头 → 狙击 → 据点 → 连杀 → KD 轮回）。`;
      subtitle = m.name + ' · 每周动态轮换 · ' + m.desc;
    } else {
      summary = `<span>我的排名：<b>第 ${b.meRank} 名</b></span><span>本周击杀：<b>${S.weekKills || 0}</b></span><span>周榜周期：<b>${b.week}</b></span>`;
      note = '👆 点击任意卡片查看完整「个人档案」（名信片 · 战绩 · KD · 命中率 · 近期战绩）。<br>每周一 0 点轮换：100 名玩家（昵称 / 等级 / 军衔 / 段位 / 角色 / 击杀每周更新）+ 你本人，共 101 人按本周击杀实时排名。等级与军衔无上限，榜上大佬可能已是「荣耀元帅 / 不朽统帅」。';
      subtitle = '100 名玩家 + 你 · 卡片式 101 人周榜 · 每周轮换';
    }
    const cards = b.list.map((x, i) => this.lbCardHtml(x, kind, i, tab)).join('');
    const body = `<div class="catTabs lbTabs">${tabs.map(t => `<button class="catTab${tab === t.i ? ' on' : ''}" data-act="boardTab" data-val="${t.i}">${t.n}</button>`).join('')}</div>
      <div class="miniNote">${note}</div>
      <div class="lbSummary">${summary}</div>
      <div class="lbGrid">${cards}</div>`;
    this.openModal('大厅排行榜', subtitle, body, [{ label: '关闭', fn: () => this.closeModal() }]);
  },
  openLeaderboard() { this.openBoards(0); },
  /* ============================ 第 117 批：大厅天梯（完整版） ============================ */
  openLadder() {
    const S = G.S, st = S.stats || {}, rp = Math.max(0, Math.round(S.rp || 0));
    const pt = tierOf(rp), pg = G.rankProgress(rp), sea = G.seasonOf ? G.seasonOf() : null, ss = S.season || {};
    const tb = G.getTierBoard ? G.getTierBoard() : { list: [], meRank: 1, size: 101 };
    const pct = pt.infinite ? Math.round(clamp((pt.step - pt.next) / pt.step * 100, 0, 100)) : Math.round(clamp(pt.into / pt.step * 100, 0, 100));
    const rm = S.rankedMatches || 0, rw = S.rankedWins || 0, wr = rm > 0 ? (rw / rm * 100) : 0;
    const peakRp = Math.max(ss.peakRp || 0, rp), peakT = tierOf(peakRp);
    const pad2 = n => String(n).padStart(2, '0');
    const fmtD = ts => { const d = new Date(ts || Date.now()); return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()); };
    const fmtDT = ts => { const d = new Date(ts || Date.now()); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
    const meRank = tb.meRank || 0, size = tb.size || 101;
    const rows = (tb.list || []).map((x, i) => {
      const pos = x.rankPos || (i + 1), top = pos <= 3 ? ' top' : '';
      const act = x.isPlayer ? 'profileMe' : 'botProfile';
      const val = x.isPlayer ? '1' : ('1:' + i);
      return `<div class="ladRow${x.isPlayer ? ' me' : ''}" data-act="${act}" data-val="${val}" title="点击查看${x.isPlayer ? '我的' : '该玩家'}档案">
        <span class="lpos${top}">${pos}</span>
        <span class="lname">${escapeHtml(x.name)}${x.isPlayer ? '<em>你</em>' : ''}</span>
        <span class="ltier" style="color:${x.tierColor || pt.color}">${escapeHtml(x.tierLabel || '')}</span>
        <span class="lrp">${Math.round(x.rp || 0)} RP</span>
      </div>`;
    }).join('');
    const hist = (st.history || []).filter(h => h && h.ranked).slice(0, 5);
    const histHtml = hist.length ? hist.map(rc => {
      const cls = rc.draw ? 'draw' : (rc.win ? 'win' : 'lose'), txt = rc.draw ? '平局' : (rc.win ? '胜利' : '失败');
      const dRP = (rc.rp || 0), rpTxt = dRP ? ((dRP > 0 ? '+' : '') + dRP + ' RP') : '0 RP';
      return `<div class="ladRecentRow ${cls}"><em>${txt}</em><b>${escapeHtml(rc.modeName || '')} · ${escapeHtml(rc.mapName || '')} · ${escapeHtml(rc.scoreText || '')}</b><span>${fmtDT(rc.ts)} · K/D ${rc.k || 0}/${rc.d || 0}</span><i style="color:${dRP >= 0 ? '#8fe6ff' : '#ff7a82'}">${rpTxt}</i></div>`;
    }).join('') : '<div class="miniNote">本赛季还没有天梯战绩，点击下方「开始天梯匹配」即可进入排位对局。</div>';
    const endTxt = sea ? ('本赛季 ' + sea.id + '/' + (sea.total || 6) + ' · ' + sea.name + ' · ' + fmtD(sea.start) + ' – ' + fmtD(sea.end) + ' · 还剩 ' + sea.daysLeft + ' 天') : '赛季信息加载中';
    const body = `
      <div class="ladHero" style="--tc:${pt.color}">
        <div class="ladBadge"><b>${escapeHtml(pt.name)}</b><small>${escapeHtml(pt.div)}</small></div>
        <div class="ladMain">
          <div class="ladTopLine"><b>${escapeHtml(pt.label)}</b><span class="ladRank">天梯排名 <b>#${meRank || '-'}</b> / ${size}</span></div>
          <div class="ladRp">${rp} RP <span>距 ${escapeHtml(pg.nextLabel)} 还差 <b>${pg.need}</b> RP</span></div>
          <div class="ladBar"><i style="width:${pct}%"></i></div>
          <div class="ladSub">${pt.infinite ? '传奇星数无上限 · 每 300 RP 提升 1 星' : '本小段进度 ' + Math.round(pt.into) + ' / ' + pt.step + ' RP'} · 赛季最高 ${escapeHtml(peakT.label)}（${peakRp} RP）</div>
        </div>
      </div>
      <div class="ladStats">
        <div class="ladStat"><b>${rp} RP</b><span>当前 RP · ${escapeHtml(pt.label)}</span></div>
        <div class="ladStat"><b>#${meRank || '-'} / ${size}</b><span>天梯排名（前 100 + 你）</span></div>
        <div class="ladStat"><b>${rm} 场 · ${wr.toFixed(1)}%</b><span>排位场次 · 胜率（${rw} 胜）</span></div>
        <div class="ladStat"><b>${sea ? sea.daysLeft + ' 天' : '--'}</b><span>赛季剩余 · 结束自动软重置</span></div>
      </div>
      <div class="ladSec">天梯规则</div>
      <div class="ladRules">
        · <b>晋级</b>：胜利 +22~38 RP，平局 +3 RP；大战场 / 装甲模式排位奖励 <b>×2</b>。<br>
        · <b>降级</b>：失败扣除 8 + 当前大段位×2 RP（最低 0 RP）；段位从青铜 III 到传奇，每 500 RP 晋级一小段（III → II → I），传奇满 3 星后每 300 RP 提升 1 星、无上限。<br>
        · <b>赛季</b>：${escapeHtml(endTxt)}；赛季结束后按最高段位软重置，保证新赛季从较高起点继续冲分。<br>
        · <b>天梯匹配</b>：沿用排位赛 10 种竞技模式随机地图/模式匹配，对局结果直接计入 RP 与天梯排名。
      </div>
      <div class="ladSec">最近天梯战绩</div>
      <div class="ladRecent">${histHtml}</div>
      <div class="ladSec">天梯榜 · 前 100 名玩家 + 你（共 ${size} 人，按 RP 排序 · 榜单数据每分钟动态刷新）</div>
      <div class="ladBoard">${rows || '<div class="miniNote">暂无天梯数据</div>'}</div>`;
    this.openModal('天梯', '段位天梯 · RP 晋级 · 赛季排名 · 点击榜上玩家查看档案', body, [
      { label: '🎯 开始天梯匹配', fn: () => { this.closeModal(); this.startRankedMatch({ ladder: true }); } },
      { label: '完整榜单', cls: 'ghost', fn: () => { this.boardTab = 1; this.openBoards(1); } },
      { label: '关闭', cls: 'ghost', fn: () => this.closeModal() }
    ]);
  },

  /* ============================ 第 14 批：每周抽奖活动（5 次） ============================ */
  openLottery() {
    if (!G.syncWeek) return;
    const S = G.S; G.syncWeek(S);
    const d = S.draw, left = d.left || 0, last = d.last;
    const wk = G.weekKeyOf();
    const tickets = Array.from({ length: 5 }, (_, i) => `<i class="${i < left ? 'on' : ''}">${i < left ? '券' : '✕'}</i>`).join('');
    const lastHtml = last ? `<div class="drawResult pop" style="--c1:${last.c1};--c2:${last.c2}">
        <div class="drIcon">${last.icon}</div>
        <div class="drTxt"><b>${escapeHtml(last.name)}</b><span>${escapeHtml(last.text || '')}</span><em>${last.free ? '免费抽奖' : 'CP 追加抽奖'} · ${last.tier === 'legend' ? '传说' : last.tier === 'epic' ? '史诗' : last.tier === 'rare' ? '稀有' : '普通'}奖励</em></div>
      </div>` : `<div class="drawStage"><div class="drawRing"><b>🎁</b><span>奖池：CP 点数 / 稀有收藏 / 双倍经验卡 / 作战经验</span></div></div>`;
    const log = (d.log || []).slice(0, 6).map(r => `<div class="drawLogRow"><i>${r.icon}</i><b>${escapeHtml(r.name)}</b><span>${escapeHtml(r.text || '')}</span></div>`).join('') || `<div class="miniNote">本周还没有抽奖记录，点下方按钮试试手气！</div>`;
    const canFree = left > 0, canCp = (S.cp || 0) >= G.DRAW_COST;
    const body = `<div class="drawTop">
        <div class="drawTickets"><span>本周免费抽奖券</span><div>${tickets}</div><em>每周一刷新 · 剩 ${wk.daysLeft} 天</em></div>
        <div class="drawWallet"><span>💎 CP <b>${Math.floor(S.cp || 0)}</b></span><small>免费 ${left} 次 · 用完后可用 ${G.DRAW_COST} CP 追加抽奖</small></div>
      </div>
      ${lastHtml}
      <div class="drawBtns">
        <button class="drawBtn${(canFree || canCp) ? '' : ' no'}" data-act="doDraw">🎰 抽 奖（${canFree ? '免费 · 剩 ' + left + ' 次' : '追加 · ' + G.DRAW_COST + ' CP'}）</button>
        <span class="miniNote" style="margin:0">${canFree || canCp ? '每次必得奖励，有机会直接抽中未拥有的稀有收藏！' : '本周次数已用完且 CP 不足：去完成对局 / 开军需箱获取 CP'}</span>
      </div>
      <div class="secTitle" style="margin-top:6px">本周抽奖记录（累计 ${d.total || 0} 次）</div>
      <div class="drawLog">${log}</div>`;
    this.openModal('幸运抽奖 · 每周 5 次', '活动奖励：CP / 稀有收藏 / 双倍经验卡 / 经验', body, [{ label: '关闭', fn: () => this.closeModal() }]);
    ['btnLottery', 'btnLotteryTop'].forEach(id => { const el = this.$(id); if (el) el.classList.add('sideOn'); });
  },
  doDraw() {
    const res = G.doDraw ? G.doDraw() : null;
    if (!res || !res.ok) { this.toast((res && res.msg) || '抽奖次数不足'); return; }
    audioInit(); sfx('rank');
    try { G.checkAchs(); } catch (e) { }
    this.openLottery();
    this.toast('🎰 抽中：' + res.prize.name);
  },

  /* ============================ 第 14 批：军需箱（结算必得 + CP 开启） ============================ */
  openCrate() {
    if (!G.syncWeek) return;
    const S = G.S; G.syncWeek(S);
    const last = S.crateLast, boxes = S.boxes || 0, cp = Math.floor(S.cp || 0);
    const reveal = last ? `<div class="crateReveal pop" style="--rc:${last.color}">
        <div class="crHead"><b style="color:${last.color}">${last.rarityName}</b><span>${last.free ? '免费军需箱' : 'CP 开启'} · 共 ${last.items.length} 件奖励</span></div>
        <div class="crGlow"></div><div class="crBox">📦</div>
        <div class="crItems">${last.items.map((it, i) => `<div class="crItem pop" style="animation-delay:${i * 0.09}s;--ic:${it.color || '#ffc46b'}"><i>${it.icon}</i><b>${escapeHtml(it.label)}</b><span>×${it.amount}</span><em>${escapeHtml(it.text || '')}</em></div>`).join('')}</div>
      </div>` : `<div class="crateEmpty"><div class="crBox idle">📦</div><b>服役宝箱 · 每场结算必得</b><span>完成任意模式（含训练场）都会结算丰富奖励：CP 点数、军需箱与经验。开箱随机获得 CP、双倍经验卡、枪皮与角色等稀有收藏。</span></div>`;
    const log = (S.crateLog || []).slice(0, 6).map(r => `<div class="drawLogRow"><i>📦</i><b style="color:${r.color}">${r.rarityName}</b><span>${r.items.map(i => i.icon + i.label + ' +' + i.amount).join(' · ')}</span></div>`).join('');
    /* 第 174 批：取消军需箱开箱时间限制 —— 免费军需箱不显示倒计时/刷新等待、按钮常亮可无限领取 */
    const freeBar = `<div class="crateTop" style="margin-top:2px"><span>🎁 免费军需箱</span><span>不限时 · 取消每日刷新等待，可随时领取</span><button class="drawBtn" style="min-width:auto;padding:7px 14px" data-act="claimDailyCrate">领取免费箱 ×1</button></div>`;
    const body = `<div class="crateTop"><span>📦 我的军需箱 <b>${boxes}</b></span><span>💎 CP <b>${cp}</b></span><span>下次 CP 开启：<b>${G.CP_CRATE_COST} CP</b></span></div>
      ${freeBar}
      ${reveal}
      <div class="drawBtns">
        <button class="drawBtn${boxes > 0 ? '' : ' no'}" data-act="openCrateFree"${boxes > 0 ? '' : ' disabled aria-disabled="true"'}>📦 开启军需箱${boxes > 0 ? '（免费 · 剩 ' + boxes + ' 个）' : '（暂无免费箱）'}</button>
        <button class="drawBtn alt${cp >= G.CP_CRATE_COST ? '' : ' no'}" data-act="openCrateCp"${cp >= G.CP_CRATE_COST ? '' : ' disabled aria-disabled="true"'}>💎 用 ${G.CP_CRATE_COST} CP 开启</button>
      </div>
      <div class="miniNote">开箱概率：普通 55% / 精良 28% / 史诗 13% / 传说 4%（传说必出额外军需箱 + 高概率未拥有收藏）。每局结算（胜利 / 失败 / 平局 / 排位）都送军需箱，MVP 与排位 / 大战场再额外多送。</div>
      ${log ? `<div class="secTitle" style="margin-top:6px">最近开箱记录</div><div class="drawLog">${log}</div>` : ''}`;
    this.openModal('军需箱', '每模式结算奖励 · 开箱得 CP / 双倍卡 / 稀有收藏', body, [{ label: '关闭', fn: () => this.closeModal() }]);
    ['btnCrate', 'btnCrateTop'].forEach(id => { const el = this.$(id); if (el) el.classList.add('sideOn'); });
  },
  doOpenCrate(useCp) {
    const res = G.openCrate ? G.openCrate(!!useCp) : null;
    if (!res || !res.ok) { this.toast((res && res.msg) || '无法开箱'); return; }
    audioInit(); sfx(res.rec.rarity === 'legend' || res.rec.rarity === 'epic' ? 'rank' : 'ui');
    try { G.checkAchs(); } catch (e) { }
    this.openCrate();
    this.refreshMenu();
    this.toast('📦 ' + res.rec.rarityName + ' 开启成功！');
  },
  /* 第 125 批：领取每日免费军需箱 */
  doClaimDailyCrate() {
    const res = G.claimDailyFreeCrate ? G.claimDailyFreeCrate() : null;
    if (!res || !res.ok) { this.toast((res && res.msg) || '领取失败'); return; }
    audioInit(); sfx('rank');
    this.openCrate(); this.refreshMenu();
    this.toast('🎁 领取免费军需箱 ×1，已放入「我的军需箱」（不限时）');
  },

  setPickupTip(d) {
    if (!d) return this.hidePickupTip();
    const el = this.$('pickupTip'); if (!el) return;
    const w = (typeof WMAP !== 'undefined' && WMAP[d.wid]) || {};
    const op = d.optic && OPTICS && OPTICS[d.optic] ? (OPTICS[d.optic].name || d.optic) : '';
    const tr = G.weaponTrait ? G.weaponTrait(w) : null;
    const txt = '拾起更换 · ' + (w.name || d.wid) + (tr ? ' 【' + tr.name + '】' : '') + (op && op !== 'iron' ? ' · ' + op : '');
    if (this._pickupTxt !== txt) { this._pickupTxt = txt; const s = this.$('pickupTipText'); if (s) s.textContent = txt; }
    // 第 40 批：触屏端隐藏键盘 F 键帽，整个提示条直接可点；PC 端保留 F 键帽
    const kb = el.querySelector('b'); if (kb) kb.style.display = Game.isTouch ? 'none' : '';
    if (!el.classList.contains('on')) el.classList.add('on');
    this._pickupShown = true;
  },
  hidePickupTip() {
    if (!this._pickupShown) return;
    this._pickupShown = false; this._pickupTxt = '';
    const el = this.$('pickupTip'); if (el) el.classList.remove('on');
  },
  syncMusicLabel() {
    const tr = G.Music && G.Music.cur;
    const off = !!(G.S && G.S.settings && G.S.settings.music === false);
    this.setText('musicLabel', off ? '🔇 音乐：已关闭' : '♪ 音乐：' + (tr ? tr.name : '随机'));
  },
  syncViewBtn(force) {
    const b = this.$('btnView'); if (!b) return;
    const on = !!G.S.settings.thirdPerson;
    if (force) { b._on = undefined; }
    if (b._on !== on) {
      b._on = on;
      b.classList.toggle('on', on);
      b.textContent = on ? '三人称' : '一人称';
      b.title = on ? '当前第三人称越肩视角（点击 / 按 V 切回第一人称）' : '当前第一人称（点击 / 按 V 切换第三人称）';
    }
  },
  ensureDailyChip() {
    const d = G.ensureDaily();
    const ready = d.items.filter(it => it.progress >= it.target && !it.claimed).length;
    // 每日任务入口移入大厅中央主按钮区，徽标位为 <small>；同时兼容旧 <span> 结构
    const b = this.$('btnDaily'); if (b) {
      const badge = b.querySelector('small') || b.querySelectorAll('span')[1] || b.querySelector('span');
      if (badge) badge.textContent = ready > 0 ? ready + ' 可领' : '每日刷新';
      b.classList.toggle('hasDailyReady', ready > 0);
      b.style.color = ready > 0 ? 'var(--or2)' : '';
      b.title = ready > 0 ? ('每日任务：有 ' + ready + ' 项奖励可领取') : '每日任务：每天 0 点刷新新任务';
    }
  },
  /* 第 125 批：周常挑战入口徽标 */
  ensureWeeklyChip() {
    if (!G.ensureWeekly) return;
    let w; try { w = G.ensureWeekly(); } catch (e) { return; }
    const ready = w.items.filter(it => it.progress >= it.target && !it.claimed).length;
    const b = this.$('btnWeekly'); if (b) {
      const badge = b.querySelector('small') || b.querySelector('span');
      if (badge) badge.textContent = ready > 0 ? ('🎁 ' + ready + ' 可领') : '每周刷新';
      b.classList.toggle('hasDailyReady', ready > 0);
      b.style.color = ready > 0 ? 'var(--or2)' : '';
      b.title = ready > 0 ? ('周常挑战：有 ' + ready + ' 项奖励可领取') : '周常挑战：每周一 0 点刷新 3 个周常任务，奖励 CP / 军需箱 / 双倍卡';
    }
  },
  /* 第 65 批：大厅每月签到入口徽标（左上角状态芯片 + 右侧「每月签到」按钮；跨月自动重置并回写存档） */
  ensureSignChip() {
    if (!G.monthSignInfo) return;
    const S = G.S;
    const before = S.sign && S.sign.month;
    let info; try { info = G.monthSignInfo(); } catch (e) { return; }
    if (before !== info.key) { try { G.persist(); } catch (e) { } }
    const topTxt = this.$('mSignChip');
    if (topTxt) topTxt.textContent = info.canClaim ? '可领' : (info.done ? '全勤' : '已签');
    const topBtn = this.$('btnSignTop');
    if (topBtn) {
      topBtn.classList.toggle('can', !!info.canClaim);
      topBtn.classList.toggle('done', !info.canClaim);
      topBtn.title = info.canClaim ? ('今日可签到：第 ' + info.nextDay + ' 天奖励待领取') : (info.done ? '本月签到已全部完成' : '今日已签到，明天可领取第 ' + (info.count + 1) + ' 天奖励');
    }
    const b = this.$('btnSign');
    if (b) {
      const spans = b.querySelectorAll('span'); const s = spans[1] || spans[0];
      if (s) s.textContent = info.canClaim ? '可领' : (info.done ? '全勤' : info.count + '/' + info.days);
      b.classList.toggle('hasSign', !!info.canClaim);
      b.style.color = info.canClaim ? 'var(--or2)' : '';
      b.title = '每月签到：本月已签 ' + info.count + ' / ' + info.days + ' 天 · 每日奖励各不相同 · 每月 1 日重置';
    }
  },
  toggleBoost() {
    const S = G.S;
    if (S.boostNext) { S.boostNext = false; S.tokens = (S.tokens || 0) + 1; this.toast('已取消双倍经验，卡片已退回'); }
    else if ((S.tokens || 0) > 0) { S.tokens--; S.boostNext = true; this.toast('🔥 双倍经验已启用：下一场战斗生效'); }
    else this.toast('没有双倍经验卡：军衔晋升或完成每日任务可获得');
    G.persist();
    // 第 98 批：双倍开关切换后立刻写入本机账号缓存，不依赖 2.5s 云端防抖，退出重进不丢失
    try { if (G.Acc && G.Acc.flushLocal) G.Acc.flushLocal(); } catch (e) {}
    this.refreshMenu();
  },
  launchBattle() {
    const d = this.deploy;
    if (d.ranked) { const r = G.rankInfo(); if (r.rank < 1) return; }
    G.S.loadout.lastDiff = d.diff; G.S.loadout.lastMap = d.mapId; G.persist();
    Game.startBattle({ mode: d.mode, mapId: d.mapId, diff: d.diff, ranked: d.ranked, training: d.training, weather: d.training ? 'clear' : G.rollWeatherId() });   // 第 151 批：训练场固定晴朗，其余每局随机动态天气
  },

  /* ============================ 部署页 ============================ */
  openDeploy(modeId, opts) {
    opts = opts || {};
    const S = G.S;
    const ranked = !!opts.ranked;
    let mode = modeId || 'tdm';
    if (!MMAP[mode]) mode = 'tdm';
    if (ranked && !MMAP[mode].ranked) mode = 'tdm';
    let diff = opts.diff != null ? opts.diff : (S.loadout.lastDiff != null ? S.loadout.lastDiff : 1);
    if (ranked) diff = G.rankedRule(S.rp).diff;      // 第 14/102 批：排位内部强度随段位提升，不在可见界面展示难度档位
    let mapId = opts.mapId || (S.loadout.lastMap || 'desert');
    if (opts.training) { mode = 'tdm'; mapId = 'train'; diff = 0; }   // 第 134 批：训练场固定唯一地图「训练基地」，不随上次选图 / 随机图变化
    else {
      // 第 177 批：所有模式只从各自推荐地图池选图（随机 / 上次地图若不在推荐池则回落到推荐池）
      const recPool = G.modeMaps(mode);
      if (recPool.length) {
        if (opts.randomMap) mapId = choice(recPool);
        else if (opts.mapId && recPool.includes(opts.mapId)) mapId = opts.mapId;
        else if (!recPool.includes(mapId)) mapId = recPool[0];
      } else if (!MMAPD[mapId] || ARMOR_MAPS.includes(mapId)) mapId = 'desert';
    }
    this.deploy = { mode, mapId, diff: clamp(diff | 0, 0, 3), ranked, training: !!opts.training };
    Game.state = 'deploy';
    this.showScreen('deploy');
    this.buildDeployChips();
    this.refreshDeploy();
  },
  buildDeployChips() {
    const d = this.deploy, S = G.S, r = G.rankInfo();
    if (d.training) { d.mode = 'tdm'; d.mapId = 'train'; d.diff = 0; d.ranked = false; }   // 第 134 批：训练场只有一张图 + 一个模式，进入时重置
    const modes = d.training ? MODES.filter(m => m.id === 'tdm') : MODES.filter(m => !d.ranked || m.ranked);
    // 第 177 批：部署页地图条只展示本模式推荐地图池
    const recPool = d.training ? ['train'] : G.modeMaps(d.mode);
    if (recPool.length && !recPool.includes(d.mapId)) d.mapId = recPool.includes('desert') ? 'desert' : recPool[0];
    const subOf = m => m.id === 'armor' ? '12 人 · 6v6 · 装甲战场 · 9 载具' : m.id === 'war' ? '24 人 · 三阵营' : m.id === 'guard' ? '1-4 人 · PVE 15 波' : (m.team === 1 ? '单人' : ((m.id === 'ffa' || m.id === 'gg') ? '8 人个人战' : '4 V 4'));
    this.$('modeChips').innerHTML = modes.map(m => `<button class="chip${m.id === d.mode ? ' on' : ''}" data-mode="${m.id}"><b>${m.name}</b><span>${m.short} · ${subOf(m)}</span></button>`).join('');
    const mapList = d.training ? MAPS.filter(m => m.id === 'train') : MAPS.filter(m => recPool.includes(m.id));
    this.$('mapChips').innerHTML = mapList.map(m => `<button class="chip${m.id === d.mapId ? ' on' : ''}" data-map="${m.id}"><b>${m.name}</b><span>${m.sub.split(' · ')[0]}</span></button>`).join('');
    // 第 120 批：难度档位合并为下拉框（新兵 / 老兵 / 精英 / 噩梦 / 混合），下拉项不显示经验倍率
    const diffSel = this.$('diffSelect');
    if (diffSel) {
      diffSel.innerHTML = DIFFS.map((f, i) => `<option value="${i}">${f.name}</option>`).join('') + ((d.ranked || d.training) ? '' : `<option value="4">混合</option>`);
      diffSel.value = String(d.diff);
    }
    // 第 102 批：排位不展示可选择的难度档位，避免暴露内部对手强度
    const diffDrop = this.$('diffDrop');
    if (diffDrop) {
      const diffTitle = this.$('diffTitle');
      diffDrop.style.display = (d.ranked || d.training) ? 'none' : '';
      if (diffTitle) diffTitle.style.display = (d.ranked || d.training) ? 'none' : '';
    }
  },
  bindChips() {
    const self = this;
    this.$('modeChips').addEventListener('click', e => {
      if (self.deploy.training) return;   // 第 134 批：训练场锁定唯一模式与地图
      const b = e.target.closest('.chip'); if (!b || b.dataset.mode === self.deploy.mode) return;
      sfx('ui'); self.deploy.mode = b.dataset.mode;
      const _rp = G.modeMaps(self.deploy.mode);
      if (_rp.length) self.deploy.mapId = choice(_rp);   // 第 177 批：切模式即在推荐地图池随机
      if (self.deploy.mode === 'war') { self.toast('🔥 大战场：三方混战 24 人 · 已在本模式推荐地图中随机分配'); }
      if (self.deploy.mode === 'armor') { self.toast('🛡 装甲模式：' + _rp.length + ' 张推荐 200×200 可破坏战场（各图载具编成不同）· 可在下方地图条自选 · 两阵营 6v6 共 12 人 · 5 种载具 F 上下车'); }
      if ((self.deploy.mode === 'war' || self.deploy.mode === 'armor') && self.deploy.diff < 1) self.deploy.diff = 1;
      Game.roster = null; self.buildDeployChips(); self.refreshDeploy();
    });
    this.$('mapChips').addEventListener('click', e => {
      if (self.deploy.training) return;   // 第 134 批：训练场锁定唯一地图
      const b = e.target.closest('.chip'); if (!b || b.dataset.map === self.deploy.mapId) return;
      sfx('ui'); self.deploy.mapId = b.dataset.map; Game.roster = null; self.buildDeployChips(); self.refreshDeploy();
    });
    const diffSel = this.$('diffSelect');
    if (diffSel) diffSel.addEventListener('change', () => {
      if (self.deploy.ranked || self.deploy.training) return;
      sfx('ui'); self.deploy.diff = parseInt(diffSel.value, 10); Game.roster = null; self.refreshDeploy();
    });
  },
  refreshDeploy() {
    const d = this.deploy, map = Game.getMap(d.mapId, d.mode === 'war'), meta = map.meta, mdef = MMAP[d.mode], diff = (d.diff === 4 && G.DIFF_MIX) ? G.DIFF_MIX : DIFFS[d.diff];
    this.setText('deployTitle', d.training ? '训练场' : d.ranked ? '排位赛' : mdef.name);
    const _rule = d.ranked ? G.rankedRule(G.S.rp) : null, _sea = G.seasonOf ? G.seasonOf() : null;
    this.setText('deploySub', d.training ? '专用训练基地 160×160 · 不计时 / 不结算 / 不写战绩 · 自由试枪试车练连杀' : d.ranked ? (_rule.label + ' · 胜利获得 RP · 统一生命 100 · 赛季 ' + _sea.id + '/' + (_sea.total || 6) + ' ' + (_sea.name || '') + ' 剩 ' + _sea.daysLeft + ' 天') : mdef.desc);
    this.setText('dpModeTag', mdef.short + ' · ' + mdef.name);
    this.setText('dpDiffTag', d.training ? '自由训练' : d.ranked ? '标准竞技' : (diff.name + '难度'));
    this.setText('dpMapName', meta.name);
    this.setText('dpMapSub', meta.sub);
    this.setText('dpMapDesc', '【模式】' + mdef.desc + '\n【地图】' + meta.desc);
    const db = this.$('btnDeploy'); if (db) db.textContent = d.training ? '进入训练场' : d.ranked ? '开始排位（消耗 0）' : '进入战场';
    // 名单
    const roster = d.training ? { allies: [], foes: [], third: [] } : Game.rollRoster({ mode: d.mode, mapId: d.mapId, diff: d.diff, ranked: d.ranked, training: d.training });   // 第 135 批：训练场无人，不展示人机名单
    const S = G.S, r = G.rankInfo(), t = tierOf(S.rp);
    const row = (pu, me) => `<div class="roster ${me ? 'me' : (pu.foe ? 'foe' : '')}">
      <div class="rAv">${pu.foe ? (pu.gender === 'female' ? '♀' : '♂') : ''}</div>
      <div class="rInfo"><b>${pu.name}</b><span>Lv.${pu.level} · ${G.rankNameOf(pu.rankIdx || 1)}${me ? ' · 玩家' : ''}${(pu.tier || pu.tierLabel) ? ' · ' + (pu.tier || pu.tierLabel) : ''}${pu.teamTag ? ' · ' + pu.teamTag : ''}</span></div>
      <span class="rLv">${WMAP[pu.weapon] ? WMAP[pu.weapon].name : ''}</span></div>`;
    const allyArr = [{ name: S.name, level: r.rank, rankIdx: r.rank, weapon: (d.mode === 'surv' || d.mode === 'gg' || d.mode === 'ffa' || d.mode === 'melee' || d.mode === 'pistol') ? (d.mode === 'gg' ? MODE_WEAPON.gg[0] : d.mode === 'melee' ? '随机近战' : d.mode === 'pistol' ? ((WMAP[S.loadout.secondary] && WMAP[S.loadout.secondary].cls === '手枪') ? S.loadout.secondary : 'glock') : (WMAP[S.loadout.primary] ? S.loadout.primary : 'm4a1')) : (WMAP[S.loadout.primary] && G.weaponUnlocked(WMAP[S.loadout.primary]) ? S.loadout.primary : 'm4a1'), tier: t.name + ' ' + t.div, me: true }];
    this.$('dpTeamsAlly').innerHTML = row(allyArr[0], true) + (roster.allies || []).map(p => row(p, false)).join('');
    let foesHtml;
    if (d.mode === 'surv') foesHtml = `<div class="roster foe"><div class="rAv">∞</div><div class="rInfo"><b>无尽波次敌人</b><span>逐波增强 · 每 4 波提升一档难度</span></div></div>`;
    else if (d.mode === 'guard') foesHtml = `<div class="roster foe"><div class="rAv">⚔</div><div class="rInfo"><b>15 波来袭敌军</b><span>逐波增强 · 第 5 / 10 / 15 波坦克 / 武装直升机 Boss</span></div></div>`;
    else {
      foesHtml = (roster.foes || []).map(p => { p.foe = true; p.teamTag = (d.mode === 'war' || d.mode === 'armor') ? '赤焰军团' : ''; return row(p, false); }).join('')
        + (roster.third || []).map(p => { p.foe = true; p.teamTag = '沙暴佣兵'; return row(p, false); }).join('');
    }
    this.$('dpTeamsFoe').innerHTML = foesHtml;
    this.setText('allyCount', String(1 + (roster.allies ? roster.allies.length : 0)));
    this.setText('foeCount', d.training ? '0' : d.mode === 'surv' ? '∞' : d.mode === 'guard' ? '15 波 + Boss' : (d.mode === 'armor' ? '6（赤焰 6）' : (d.mode === 'war' ? '16（赤焰 8 + 沙暴 8）' : String(roster.foes.length))));
  },
  frameDeploy() {
    const cv = this.$('dpCanvas'); if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext('2d'); const map = Game.getMap(this.deploy.mapId, this.deploy.mode === 'war');
    const base = this.mapPre[map.id] || (this.mapPre[map.id] = mapTexture(map));
    ctx.fillStyle = '#070c10'; ctx.fillRect(0, 0, w, h);
    const s = Math.min(w, h) * 0.96, ox = (w - s) / 2, oy = (h - s) / 2;
    ctx.drawImage(base, ox, oy, s, s);
    const k = s / map.size, half = map.size / 2;
    const X = x => ox + (x + half) * k, Y = z => oy + (z + half) * k;
    const t = performance.now() / 1000;
    // 扫描
    const sy = oy + ((t * 0.32) % 1) * s;
    const lg = ctx.createLinearGradient(0, sy - 30, 0, sy); lg.addColorStop(0, 'rgba(58,215,255,0)'); lg.addColorStop(1, 'rgba(58,215,255,0.22)');
    ctx.fillStyle = lg; ctx.fillRect(ox, sy - 30, s, 30);
    ctx.fillStyle = 'rgba(130,235,255,0.8)'; ctx.fillRect(ox, sy, s, 1.2);
    // 出生点
    const pulse = (Math.sin(t * 4) + 1) / 2;
    map.spawns.a.forEach((sp, i) => {
      ctx.fillStyle = 'rgba(58,215,255,0.9)'; ctx.beginPath(); ctx.arc(X(sp.x), Y(sp.z), i === 0 ? 4.5 : 3, 0, TAU); ctx.fill();
      if (i === 0) { ctx.strokeStyle = 'rgba(58,215,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(sp.x), Y(sp.z), 7 + pulse * 10, 0, TAU); ctx.stroke(); }
    });
    map.spawns.b.forEach((sp, i) => {
      ctx.fillStyle = 'rgba(255,75,85,0.9)'; ctx.beginPath(); ctx.arc(X(sp.x), Y(sp.z), i === 0 ? 4.5 : 3, 0, TAU); ctx.fill();
      if (i === 0) { ctx.strokeStyle = 'rgba(255,75,85,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(sp.x), Y(sp.z), 7 + (1 - pulse) * 10, 0, TAU); ctx.stroke(); }
    });
    // 目标
    const mode = this.deploy.mode;
    const fs = Math.max(11, Math.round(s * 0.034));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 ' + fs + 'px sans-serif';
    if (mode === 'dom') map.zones.forEach(z => {
      ctx.strokeStyle = 'rgba(255,196,107,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(z.x), Y(z.z), z.r * k, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffc46b'; ctx.fillText(z.name, X(z.x), Y(z.z));
    });
    if (mode === 'sd') map.sites.forEach(site => {
      ctx.strokeStyle = 'rgba(255,177,74,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(site.x), Y(site.z), site.r * k, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffc46b'; ctx.fillText(site.name, X(site.x), Y(site.z));
    });
    if (mode === 'koth') map.hpSpots.forEach((z, i) => {
      ctx.strokeStyle = i === 0 ? 'rgba(255,196,107,.95)' : 'rgba(255,196,107,.45)'; ctx.lineWidth = i === 0 ? 2 : 1.3;
      ctx.beginPath(); ctx.arc(X(z.x), Y(z.z), z.r * k, 0, TAU); ctx.stroke();
      ctx.fillStyle = i === 0 ? '#ffc46b' : 'rgba(255,196,107,.65)'; ctx.fillText(String(i + 1), X(z.x), Y(z.z));
    });
    // 暗角 & 边框
    const grd = ctx.createRadialGradient(w / 2, h / 2, s * 0.28, w / 2, h / 2, s * 0.74); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(4,7,10,0.72)');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1; ctx.strokeRect(ox + 0.5, oy + 0.5, s - 1, s - 1);
  },

  /* ============================ 弹窗基础 ============================ */
  openModal(title, sub, bodyHtml, foot) {
    const _titleTxt = String(title || '');
    if (_titleTxt.indexOf('枪械改装') < 0) {
      this._gsRenderedKey = '';
      this._gsReturnToLoadout = null;
    }
    this.disposeGsPreview();
    this.groupPickerOpen = false;
    const _mdOld = this.$('modal'); if (_mdOld) _mdOld.classList.remove('battleGroupPick');
    const _mbx0 = document.querySelector('#modal .modalBox'); if (_mbx0) _mbx0.classList.remove('wideGs');
    if (this.boardTimer) { clearInterval(this.boardTimer); this.boardTimer = null; }
    if (this.boardShown) this.hideBoard();
    document.querySelectorAll('.mSideBtn.sideOn').forEach(x => x.classList.remove('sideOn'));
    this.setText('modalTitle', title); this.setText('modalSub', sub || '');
    const _mb = this.$('modalBody');
    if (this.boardTimer) { clearInterval(this.boardTimer); this.boardTimer = null; }
    if (_mb._anim) { cancelAnimationFrame(_mb._anim); _mb._anim = 0; }
    if (_mb._tAnim) { cancelAnimationFrame(_mb._tAnim); _mb._tAnim = 0; }
    this._rp = null; this._suppressModalClickUntil = 0;
    const _keep = this._modalKeepScroll; this._modalKeepScroll = null;
    _mb.innerHTML = bodyHtml;
    _mb._target = null;
    _mb.scrollTop = _keep != null ? _keep : 0;
    const ft = this.$('modalFoot');
    const btns = foot && foot.length ? foot : [{ label: '关闭', cls: 'ghost', fn: () => this.closeModal() }];
    ft.innerHTML = '';
    btns.forEach(b => {
      const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.label;
      el.addEventListener('click', () => { audioInit(); sfx('ui'); b.fn(); });
      ft.appendChild(el);
    });
    this.$('modal').classList.add('on');
    this.modalOpen = true;
    // 弹窗显示后再设置滚动位置（display:none 时设置 scrollTop 无效，确保每次新开都从顶部开始 / 重渲染保持原位）
    _mb.scrollTop = _keep != null ? _keep : 0;
    if (Game.state === 'battle' && Game.subState !== 'ended') {
      Game.paused = true;
      if (Game.player) { Game.player.fireHeld = false; Game.player.adsHeld = false; }
    }
  },
  closeModal() {
    // 第 103 批：从背包武器卡片进入的枪械改装，关闭时回到原背包视图并恢复原滚动位置
    const _mtEl = this.$('modalTitle');
    const _isGsModal = !!(_mtEl && String(_mtEl.textContent || '').indexOf('枪械改装') >= 0);
    if (this._gsReturnToLoadout && _isGsModal) {
      const _ret = this._gsReturnToLoadout; this._gsReturnToLoadout = null; this._gsRenderedKey = '';
      this.disposeGsPreview();
      this._rp = null;
      this.loadoutCat = (_ret && _ret.cat) || 'all';
      this._modalKeepScroll = (_ret && _ret.scroll) || 0;
      this.openLoadout();
      return;
    }
    this._gsReturnToLoadout = null; this._gsRenderedKey = '';
    this.disposeGsPreview();
    this.groupPickerOpen = false;
    { const _mdC = this.$('modal'); if (_mdC) _mdC.classList.remove('battleGroupPick'); }
    if (this.boardTimer) { clearInterval(this.boardTimer); this.boardTimer = null; }
    const _mb = this.$('modalBody');
    if (_mb && _mb._anim) { cancelAnimationFrame(_mb._anim); _mb._anim = 0; _mb._target = null; }
    if (_mb && _mb._tAnim) { cancelAnimationFrame(_mb._tAnim); _mb._tAnim = 0; }
    this._rp = null;
    this._bindAction = null;   // 第 133 批：关闭弹窗时取消按键绑定捕获
    this.$('modal').classList.remove('on');
    document.querySelectorAll('.mSideBtn.sideOn').forEach(x => x.classList.remove('sideOn'));
    this.modalOpen = false;
    this._modalKeepScroll = null;
    if (Game.state === 'battle') { Game.paused = false; this.relockCursor(); }
    // 第 98 批：关闭弹窗后继续播下一条大厅提示（成就 / 通行证 / 周榜），并刷新侧栏红点
    this._popBusy = false;
    if (Game.state === 'menu') {
      try { this.refreshMenu(); } catch (e) {}
      clearTimeout(this._popT); this._popT = setTimeout(() => { this._autoPopups(); }, 260);
    }
  },
  /* 第 100 批：战斗内 ~ 配装组选择界面 —— 只显示四组自定义配装组卡片（不显示所有武器列表），点击 / 数字键 1–4 自由选择；~ 或 Esc 关闭 */
  openLoadoutGroupPicker() {
    const g = Game, p = g && g.player;
    if (!g || g.state !== 'battle' || !p || g.subState === 'ended') return;
    const lm = g.loadoutGroupLockMsg ? g.loadoutGroupLockMsg() : '';
    if (lm) { this.toast(lm); return; }
    const arr = (G.S && Array.isArray(G.S.loadouts) && G.S.loadouts.length) ? G.S.loadouts : [];
    if (!arr.length) return;
    const cur = Math.max(0, Math.min(arr.length - 1, g.activeGroup != null ? g.activeGroup : (G.S.loadoutIdx | 0)));
    const pend = (g.pendingGroup != null && g.pendingGroup !== cur) ? g.pendingGroup : -1;
    const picked = pend >= 0 ? pend : cur;
    const wn = id => (WMAP[id] && WMAP[id].name) || '未装备';
    const ln = id => { const l = ((typeof LETHALS !== 'undefined' && LETHALS) || []).find(x => x.id === id); return (l && l.name) || '—'; };
    const cards = arr.map((raw, i) => {
      const lo = raw || {};
      const isAct = i === cur, isPend = i === pend, isPick = i === picked;
      const tag = isPend ? '<em class="bgTag pend">下次复活生效</em>' : (isAct ? '<em class="bgTag cur">当前使用</em>' : '');
      return `<button type="button" class="bgPickCard${isPick ? ' picked' : ''}${isAct ? ' active' : ''}${isPend ? ' pending' : ''}" data-act="battleGroupPick" data-val="${i}">
        <div class="bgPickTop"><i>${i + 1}</i><b>配装${i + 1}「${escapeHtml(lo.name || '')}」</b>${tag}</div>
        <div class="bgPickLine"><span>主武器 <strong>${escapeHtml(wn(lo.primary))}</strong></span><span>副武器 <strong>${escapeHtml(wn(lo.secondary))}</strong></span><span>近战 <strong>${escapeHtml(wn(lo.melee))}</strong></span></div>
        <div class="bgPickLine"><span>投掷物 ${escapeHtml(ln(lo.lethal))} / ${escapeHtml(ln(lo.tactical))}</span><span>被动 ${(lo.perks || []).length} 项</span></div>
      </button>`;
    }).join('');
    const body = `<div class="bgPickHint">只显示配装组界面，不显示所有武器 · 选择后将在<b>阵亡后下次复活</b>生效</div>
      <div class="bgPickSub">点击配装组卡片或按 <kbd>1–4</kbd> 直接选择 · 再按 <kbd>~</kbd> 或 <kbd>Esc</kbd> 关闭</div>
      <div class="bgPickGrid">${cards}</div>`;
    { const _mds = this.$('medals'); if (_mds) _mds.innerHTML = ''; }   // 清掉复活保护等奖章提示，避免压住配装组面板标题
    this.releaseCursor();
    this.openModal('配装组选择', '自由选择配装组 · 只切换配装组，不打开武器列表', body, [{ label: '关闭', cls: 'ghost', fn: () => this.closeModal() }]);
    this.groupPickerOpen = true;
    const md = this.$('modal'); if (md) md.classList.add('battleGroupPick');
  },
  chooseBattleGroup(idx) {
    if (!this.groupPickerOpen) return;
    if (Game.selectLoadoutGroup) Game.selectLoadoutGroup(idx);
    this.closeModal();
  },
  chooseBattleGroupByIndex(i) {
    if (!this.groupPickerOpen) return;
    if (!Number.isNaN(i)) this.chooseBattleGroup(i);
  },
  /* 第 12 批：释放 / 重新获取鼠标指针（弹窗显示鼠标；关闭后自动回到射击视角） */
  releaseCursor() {
    if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (e) {} }
    if (Game.player) { Game.player.fireHeld = false; Game.player.adsHeld = false; }
    Game.mouseDown = false; Game.mouseRight = false;
  },
  relockCursor() {
    const g = Game;
    if (!g || g.state !== 'battle' || g.isTouch || g.paused || g.subState !== 'playing' || g.playerLocked || !g.player || !g.player.alive || !g.renderer) return;
    const cv = g.renderer.domElement; if (!cv || document.pointerLockElement === cv) return;
    try { const pr = cv.requestPointerLock(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
  },
  /* 第 9 批：弹窗内重渲染时保留当前滚动位置（背包上下滑动不跳回顶部） */
  /* ============================ 第 25 批：全区域拖动滑动（触屏手指 + 电脑鼠标，上下左右 + 惯性） ============================ */
  initPanScroll() {
    if (this._panInited) return; this._panInited = true;
    const findScroller = (tgt) => {
      if (!tgt || tgt.nodeType !== 1 || !tgt.closest) return null;
      if (tgt.closest('input,textarea,select,[data-nopan]')) return null;
      let el = tgt;
      while (el && el !== document.body && el !== document.documentElement) {
        if (el.nodeType === 1) {
          const cs = getComputedStyle(el);
          const canY = (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 2;
          const canX = (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2;
          if (canX || canY) return { el, canX, canY };
        }
        el = el.parentElement;
      }
      return null;
    };
    // 第 63 批：横向配件条只支持横向滚动；竖向滑动落到外层纵向滚动容器，避免手指按在配件条上滑不动页面
    const findV = (tgt, exclude) => {
      let el = tgt && tgt.parentElement;
      while (el && el !== document.body && el !== document.documentElement) {
        if (el.nodeType === 1 && el !== exclude) {
          const cs = getComputedStyle(el);
          if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 2) return el;
        }
        el = el.parentElement;
      }
      return null;
    };
    const activeNow = () => (this.modalOpen || Game.state !== 'battle');
    let animId = 0;
    const cancelAnim = () => { if (animId) { cancelAnimationFrame(animId); animId = 0; } };
    const markMoved = () => { const u = performance.now() + 360; this._suppressModalClickUntil = u; this._panSuppressUntil = u; };
    const pickLock = (d, dx, dy) => {
      if (d.canX && d.canY) return 'xy';
      if (d.canX) return Math.abs(dx) >= Math.abs(dy) ? 'x' : null;
      if (d.canY) return Math.abs(dy) > Math.abs(dx) ? 'y' : null;
      return null;
    };
    // 拖动后吞掉紧随而来的 click，避免滑动手势误触卡片 / 按钮
    document.addEventListener('click', (e) => {
      if (this._panSuppressUntil && performance.now() < this._panSuppressUntil) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    /* ---------- 触屏：手指拖动（单指同时支持横滑 + 竖滑 + 松手惯性） ---------- */
    let touch = null;
    document.addEventListener('touchstart', (e) => {
      cancelAnim();
      if (!activeNow() || e.touches.length !== 1) { touch = null; return; }
      const t = e.touches[0], sc = findScroller(e.target);
      if (!sc) { touch = null; return; }
      const vEl = (!sc.canY) ? findV(e.target, sc.el) : null;
      touch = { el: sc.el, canX: sc.canX, canY: sc.canY, vEl, id: t.identifier, x: t.clientX, y: t.clientY, sl: sc.el.scrollLeft, st: sc.el.scrollTop, lock: null, dead: false, moved: false, lastX: t.clientX, lastY: t.clientY, lastT: performance.now(), vx: 0, vy: 0 };
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!touch) return;
      let t = null; for (const tt of e.touches) if (tt.identifier === touch.id) { t = tt; break; }
      if (!t) return;
      // 第 28 批：横屏旋转模式下把手指导致的屏幕位移换算成逻辑横/竖滑动
      const rdx = t.clientX - touch.x, rdy = t.clientY - touch.y;
      const rd = Game.rotDelta(rdx, rdy), dx = rd.dx, dy = rd.dy;
      if (touch.lock === null) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        const lk = pickLock(touch, dx, dy);
        if (!lk) {
          if (touch.vEl && Math.abs(dy) > Math.abs(dx)) {
            touch.el = touch.vEl; touch.lock = 'y'; touch.sl = touch.el.scrollLeft; touch.st = touch.el.scrollTop;
          } else { touch.dead = true; return; }
        } else touch.lock = lk;
      }
      if (touch.dead) return;
      e.preventDefault();
      touch.moved = true;
      const now = performance.now(), dt = Math.max(1, now - touch.lastT);
      const ri = Game.rotDelta((touch.lastX - t.clientX) / dt * 16, (touch.lastY - t.clientY) / dt * 16);
      const instX = ri.dx, instY = ri.dy;
      touch.vx = touch.vx * 0.35 + instX * 0.65; touch.vy = touch.vy * 0.35 + instY * 0.65;
      touch.lastX = t.clientX; touch.lastY = t.clientY; touch.lastT = now;
      const el = touch.el;
      if (touch.lock === 'x' || touch.lock === 'xy') el.scrollLeft = clamp(touch.sl - dx, 0, Math.max(0, el.scrollWidth - el.clientWidth));
      if (touch.lock === 'y' || touch.lock === 'xy') el.scrollTop = clamp(touch.st - dy, 0, Math.max(0, el.scrollHeight - el.clientHeight));
    }, { passive: false });
    const endTouch = () => {
      const d = touch; touch = null; if (!d || !d.moved || d.dead) return;
      markMoved();
      const el = d.el;
      let vx = (d.lock === 'x' || d.lock === 'xy') ? clamp(d.vx, -46, 46) : 0;
      let vy = (d.lock === 'y' || d.lock === 'xy') ? clamp(d.vy, -46, 46) : 0;
      if (Math.abs(vx) < 0.6 && Math.abs(vy) < 0.6) return;
      const decay = () => {
        const maxX = Math.max(0, el.scrollWidth - el.clientWidth), maxY = Math.max(0, el.scrollHeight - el.clientHeight);
        el.scrollLeft = clamp(el.scrollLeft + vx, 0, maxX); el.scrollTop = clamp(el.scrollTop + vy, 0, maxY);
        vx *= 0.93; vy *= 0.93;
        if (Math.abs(vx) < 0.5 && Math.abs(vy) < 0.5) { animId = 0; return; }
        animId = requestAnimationFrame(decay);
      };
      animId = requestAnimationFrame(decay);
    };
    document.addEventListener('touchend', endTouch, { passive: true });
    document.addEventListener('touchcancel', endTouch, { passive: true });

    /* ---------- 电脑鼠标：按住拖动滚动（任意可滚动区域；静止点击不受影响） ---------- */
    let mouse = null;
    document.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      cancelAnim();
      if (!activeNow()) { mouse = null; return; }
      const sc = findScroller(e.target);
      if (!sc) { mouse = null; return; }
      const vEl = (!sc.canY) ? findV(e.target, sc.el) : null;
      mouse = { el: sc.el, canX: sc.canX, canY: sc.canY, vEl, x: e.clientX, y: e.clientY, sl: sc.el.scrollLeft, st: sc.el.scrollTop, lock: null, dead: false, moved: false };
    }, true);
    document.addEventListener('mousemove', (e) => {
      if (!mouse) return;
      const rd = Game.rotDelta(e.clientX - mouse.x, e.clientY - mouse.y), dx = rd.dx, dy = rd.dy;
      if (!mouse.moved) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        const lk = pickLock(mouse, dx, dy);
        if (!lk) {
          if (mouse.vEl && Math.abs(dy) > Math.abs(dx)) {
            mouse.el = mouse.vEl; mouse.lock = 'y'; mouse.sl = mouse.el.scrollLeft; mouse.st = mouse.el.scrollTop; mouse.moved = true;
            try { mouse.el.style.cursor = 'grabbing'; } catch (err) { }
          } else { mouse.dead = true; return; }
        } else {
          mouse.lock = lk; mouse.moved = true;
          try { mouse.el.style.cursor = 'grabbing'; } catch (err) { }
        }
      }
      if (mouse.dead) return;
      e.preventDefault();
      const el = mouse.el;
      if (mouse.lock === 'x' || mouse.lock === 'xy') el.scrollLeft = clamp(mouse.sl - dx, 0, Math.max(0, el.scrollWidth - el.clientWidth));
      if (mouse.lock === 'y' || mouse.lock === 'xy') el.scrollTop = clamp(mouse.st - dy, 0, Math.max(0, el.scrollHeight - el.clientHeight));
    }, { passive: false });
    const endMouse = () => {
      const d = mouse; mouse = null; if (!d) return;
      if (d.moved) { try { d.el.style.cursor = ''; } catch (err) { } markMoved(); }
    };
    document.addEventListener('mouseup', endMouse, true);
    window.addEventListener('blur', endMouse);

    /* ---------- 鼠标滚轮：弹窗以外的大厅侧栏 / 部署列表 / 结算 / 榜单同样可滚 ---------- */
    document.addEventListener('wheel', (e) => {
      if (!activeNow()) return;
      const t = e.target;
      if (this.modalOpen && t && t.closest && t.closest('#modalBody')) return;   // 弹窗内滚轮已由上方 mb 缓动逻辑处理
      const gsBoxW = this.modalOpen && t && t.closest ? t.closest('#modal .modalBox.wideGs') : null;
      if (gsBoxW) {
        const scW = gsBoxW.querySelector('.gsOptList') || gsBoxW.querySelector('.gsSkGrid');
        if (scW && scW.scrollHeight > scW.clientHeight + 2) {
          e.preventDefault();
          scW.scrollTop = clamp(scW.scrollTop + e.deltaY * 1.05, 0, scW.scrollHeight - scW.clientHeight);
          return;
        }
      }
      const sc = findScroller(t); if (!sc) return;
      // 第 28 批：旋转成横屏时滚轮方向也跟随逻辑横屏（物理竖向滚轮 → 逻辑横向滚动）
      const wr = Game.rotDelta(e.deltaX, e.deltaY);
      if (sc.canY) { e.preventDefault(); sc.el.scrollTop += wr.dy * 1.05; }
      if (sc.canX) { e.preventDefault(); sc.el.scrollLeft += (wr.dx || (e.shiftKey ? wr.dy : 0)); }
    }, { passive: false });
  },
  keepScroll(fn) { const mb = this.$('modalBody'); this._modalKeepScroll = mb ? mb.scrollTop : 0; fn(); },
  /* 第 23 批：全屏状态变化 / 全屏被浏览器拒绝时，若设置面板正打开则原地刷新按钮高亮（保持滚动位置） */
  refreshSettingsIfOpen() {
    if (!this.modalOpen) return;
    const t = this.$('modalTitle'); if (!t || t.textContent !== '设置') return;
    this.keepScroll(() => this.openSettings());
  },
  onModalClick(e) {
    if (performance.now() < (this._suppressModalClickUntil || 0)) { e.preventDefault(); e.stopPropagation(); return; }   // 滑动不误触
    const el = e.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act, val = el.dataset.val; const S = G.S;
    audioInit(); sfx('ui');
    if (act === 'battleGroupPick') { this.chooseBattleGroup(parseInt(val, 10)); return; }   // 第 100 批：~ 配装组选择界面
    if (act === 'bmBuy') {
      const res = G.bmBuy(S, val);
      if (res.ok) { sfx('rank'); this.toast('🏪 ' + res.msg); this.keepScroll(() => this.openBlackMarket()); }
      else { this.toast('🏪 ' + res.msg); this.keepScroll(() => this.openBlackMarket()); }
      return;
    }
    if (act === 'replayRecord') { this.openReplay(val); return; }
    /* 第 48 批：榜单卡片 → 玩家 / 人机档案 */
    if (act === 'profileMe') { this.boardTab = parseInt(val, 10) || 0; this._profileFromBoard = this.boardTab; this.openProfile(); return; }
    if (act === 'botProfile') { this.openBotProfile(val); return; }
    if (act === 'settingsTab') { const _t = parseInt(val, 10); this.settingsTab = (_t === 1 || _t === 2) ? _t : 0; this.keepScroll(() => this.openSettings()); return; }
    if (act.indexOf('acc') === 0) { this.accAct(act, val, el); return; }   // 第 26 批：账号与云同步操作
    if (act === 'bpBuy') {
      const res = G.bpBuy(S);
      if (res.ok) {
        G.persist(); sfx('rank');
        this.toast('🎫 赛季通行证已解锁！立即补发 ' + res.rewards.length + ' 项奖励');
        this.keepScroll(() => this.openPass());
      } else if (res.reason === 'cp') { this.toast('CP 不足：购买赛季通行证需要 100 CP（当前 ' + Math.floor(S.cp || 0) + ' CP，打匹配/排位或开箱抽奖可获得）'); }
      else this.toast('赛季通行证已解锁');
      return;
    }
    if (act === 'hiddenUnlockAll') {
      if (!S) return;
      S.unlockAll = true; S.unlockAllAt = Date.now();
      S.unlockedOutfits = OUTFITS.map((_, i) => i);
      S.unlockedSkins = G.GUN_SKINS.map(x => x.id);
      G.persist(); sfx('rank');
      this.toast('🔓 一键解锁完成：武器 ' + WEAPONS.length + ' 把 · 名片 ' + CARDS.length + ' 张 · 角色 ' + OUTFITS.length + ' 名 · 枪皮肤 ' + G.GUN_SKINS.length + ' 款 已全部解锁');
      this.keepScroll(() => this.openSettings());
      return;
    }
    if (act === 'doDraw') { this.doDraw(); return; }
    if (act === 'doMonthlySign') { this.doMonthlySign(); return; }
    if (act === 'openCrateFree') { this.doOpenCrate(false); return; }
    if (act === 'claimDailyCrate') { this.doClaimDailyCrate(); return; }
    if (act === 'claimWeekly') { this.doClaimWeekly(parseInt(val, 10)); return; }
    if (act === 'openCrateCp') { this.doOpenCrate(true); return; }
    if (act === 'pickGroup') {
      // 第 46 批：切换正在编辑的配装组（1/2/3）
      const gi = parseInt(val, 10); if (!(gi >= 0 && gi < ((G.S.loadouts && G.S.loadouts.length) || 4))) return;
      G.selectLoadout(gi); this.loadoutCat = null; sfx('ui');
      const _gl = G.S.loadouts[gi]; this.toast('正在编辑：配装' + (gi + 1) + '「' + ((_gl && _gl.name) || '') + '」');
      this.keepScroll(() => this.openLoadout()); return;
    }
    if (act === 'pickPrimary') {
      const w = WMAP[val]; if (!w || w.cls === '火箭筒' || w.melee) return;
      if (!G.weaponUnlocked(w)) { this.toast('需要军衔「' + G.rankNameOf(w.unlock) + '」解锁（或赛季通行证 Lv.100 奖励提前解锁）'); return; }
      S.loadout.primary = val; G.persist(); this.keepScroll(() => this.openLoadout());
    } else if (act === 'pickRocket') {
      const w = WMAP[val]; if (!w || w.cls !== '火箭筒') return;
      if (!G.weaponUnlocked(w)) { this.toast('需要军衔「' + G.rankNameOf(w.unlock) + '」解锁（或赛季通行证 Lv.100 奖励提前解锁）'); return; }
      S.loadout.rocket = val; G.persist(); sfx('ui');
      this.toast('5 号键火箭筒已装备：' + w.name + '（与 1 号主武器同时携带，局内按 5 切换）');
      this.keepScroll(() => this.openLoadout());
    } else if (act === 'pickSecondary') {
      const w = WMAP[val]; if (!G.weaponUnlocked(w)) { this.toast('需要军衔「' + G.rankNameOf(w.unlock) + '」解锁（或赛季通行证 Lv.100 奖励提前解锁）'); return; }
      S.loadout.secondary = val; G.persist(); this.keepScroll(() => this.openLoadout());
    } else if (act === 'pickMelee') {
      const w = WMAP[val]; if (!w || !w.melee) return;
      if (!G.weaponUnlocked(w)) { this.toast('需要军衔「' + G.rankNameOf(w.unlock) + '」解锁（或赛季通行证 Lv.100 奖励提前解锁）'); return; }
      S.loadout.melee = val; G.persist(); sfx('ui');
      this.toast('近战武器已装备：' + w.name + '（战斗中按 3 切换，左键挥砍）');
      this.keepScroll(() => this.openLoadout());
    } else if (act === 'pickCat') { this.loadoutCat = val || 'all'; this.keepScroll(() => this.openLoadout()); }
    else if (act === 'boardTab') { this.boardTab = parseInt(val, 10) || 0; this.keepScroll(() => this.openBoards(this.boardTab)); }
    else if (act === 'gsSlot') { this.gsSlot = val || 'optic'; this.keepScroll(() => this.openGunsmith(this.gsWid)); }
    else if (act === 'gsStreakToggle') {
      // 第 155 批：枪械改装「🛠 连杀技能」分类 —— 按连杀数分类，每类只能选 1 种（点同类其他卡片自动替换）
      const sk = STREAKS.find(q => q.id === val); if (!S.loadout || !sk) return;
      const cur = G.equippedStreaks(S).slice();
      const next = cur.filter(id => { const o = STREAKS.find(q => q.id === id); return !o || o.kills !== sk.kills; });
      next.push(val);
      S.loadout.streaks = G.sanitizeStreaks(next);
      G.persist(); sfx('ui');
      this.keepScroll(() => this.openGunsmith(this.gsWid));
    }
    else if (act === 'gsStreakAll') {
      if (!S.loadout) return;
      S.loadout.streaks = G.defaultStreaks();
      G.persist(); sfx('ui');
      this.toast('✓ 已为每类连杀技能恢复默认选择（共 ' + S.loadout.streaks.length + ' 类，每类 1 种）');
      this.keepScroll(() => this.openGunsmith(this.gsWid));
    }
    else if (act === 'gsMore') { this.gsLimit = (this.gsLimit || 90) + 120; this.keepScroll(() => this.openGunsmith(this.gsWid)); }
    else if (act === 'gsScroll') {
      const strip = document.querySelector('#modalBody .gsChips[data-gsstrip="' + (el.dataset.slot || '') + '"]');
      if (strip) {
        const dir = parseInt(val, 10) || 1, step = Math.max(132, Math.round(strip.clientWidth * 0.72));
        try { strip.scrollBy({ left: dir * step, behavior: 'smooth' }); }
        catch (err) { strip.scrollLeft = clamp(strip.scrollLeft + dir * step, 0, Math.max(0, strip.scrollWidth - strip.clientWidth)); }
      }
    }
    else if (act === 'gsSpin') {
      if (this._gsPv) { this._gsPv.auto = false; this._gsPv.yaw += (parseFloat(val) || 45) * Math.PI / 180; const b = document.getElementById('gsSpinAutoBtn'); if (b) b.textContent = '▶ 自动旋转'; sfx('ui'); }
    }
    else if (act === 'gsSpinReset') {
      if (this._gsPv) { this._gsPv.yaw = 0.55; this._gsPv.pitch = 0; this._gsPv.auto = true; const b = document.getElementById('gsSpinAutoBtn'); if (b) b.textContent = '⏸ 自动旋转'; sfx('ui'); }
    }
    else if (act === 'gsSpinAuto') {
      if (this._gsPv) { this._gsPv.auto = !this._gsPv.auto; const b = document.getElementById('gsSpinAutoBtn'); if (b) b.textContent = this._gsPv.auto ? '⏸ 自动旋转' : '▶ 自动旋转'; sfx('ui'); this.toast(this._gsPv.auto ? '▶ 自动 360° 旋转已开启' : '⏸ 已暂停自动旋转，可拖动手动 360° 旋转'); }
    }
    else if (act === 'gsGun') {
      if (!WMAP[val] || WMAP[val].melee) return;
      this.gsWid = val; this.keepScroll(() => this.openGunsmith(this.gsWid));
    }
    else if (act === 'gsCat') { this.gsCat = val || '全部'; this.keepScroll(() => this.openGunsmith(this.gsWid)); }
    else if (act === 'gsPick') {
      // 第 56 批：枪械改装 —— 按槽位写入当前枪械配置并立即存档（下次进入战斗 / 切组复活生效）
      const wid = this.gsWid; if (!WMAP[wid] || WMAP[wid].melee) return;
      const slot = el.dataset.slot || '';
      const cfg = G.gunsmithFor(wid) || G.normGunsmith(S.gunsmith && S.gunsmith[wid]);   // 第 91 批：未保存过配置时也保留默认瞄具（iron / sniper），避免保存出空 optic
      if (slot === 'optic') {
        if (!OPTICS[val]) return;
        cfg.optic = val;
      } else if (slot === 'skillB' || slot === 'skillG' || slot === 'skillR') {
        // 第 111 批：每种颜色技能每把枪只能装备 1 个；传空值即卸下
        if (val === '') cfg[slot] = '';
        else if (!((G.GS_SKILLS && G.GS_SKILLS[slot]) || []).some(sk => sk.id === val)) return;
        else cfg[slot] = val;
      } else {
        const ga = G.GS_ATTS && G.GS_ATTS[val];
        if (!ga || ga.slot !== slot) return;
        cfg[slot] = val;
      }
      S.gunsmith = S.gunsmith || {}; S.gunsmith[wid] = cfg; G.persist(); sfx('ui');
      this.keepScroll(() => this.openGunsmith(wid));
    }
    else if (act === 'gsRandom') {
      const wid = this.gsWid; if (!WMAP[wid] || WMAP[wid].melee) return;
      const w = WMAP[wid], _prevCfg = G.gunsmithFor(wid) || G.normGunsmith(null), cfg = G.normGunsmith(null);
      cfg.skillB = _prevCfg.skillB || ''; cfg.skillG = _prevCfg.skillG || ''; cfg.skillR = _prevCfg.skillR || '';   // 第 111 批：随机改装只随机配件，保留已装备技能
      const pick = arr => arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
      cfg.optic = pick(G.gsOptions(w, 'optic')) || 'iron';
      for (const sl of ['muzzle', 'barrel', 'grip', 'mag', 'stock']) {
        const opts = G.gsOptions(w, sl).filter(id => !G.GS_ATTS[id].none);
        const id = pick(opts); cfg[sl] = id || (sl + '_none');
      }
      S.gunsmith = S.gunsmith || {}; S.gunsmith[wid] = cfg; G.persist(); sfx('rank');
      this.toast('🎲 已为 ' + w.name + ' 随机生成一套改装方案');
      this.keepScroll(() => this.openGunsmith(wid));
    }
    else if (act === 'gsReset') {
      const wid = this.gsWid; if (!WMAP[wid] || WMAP[wid].melee) return;
      if (S.gunsmith) delete S.gunsmith[wid];
      G.persist(); sfx('ui');
      this.toast('↺ ' + WMAP[wid].name + ' 已恢复原厂配置');
      this.keepScroll(() => this.openGunsmith(wid));
    }
    else if (act === 'pickLethal') { S.loadout.lethal = val; if (Game.player && Game.state !== 'battle') { Game.player.lethal = val; Game.player.lethalKind = val; } G.persist(); this.keepScroll(() => this.openLoadout()); }
    else if (act === 'pickTactical') { S.loadout.tactical = val; if (Game.player && Game.state !== 'battle') { Game.player.tactical = val; Game.player.tacticalKind = val; } G.persist(); this.keepScroll(() => this.openLoadout()); }
    else if (act === 'pickPerk') {
      // 第 9 批：被动技能 4 槽 —— 点击未装备的被动：插入 ① 号槽，已满 4 个则挤掉最旧的 ④；点击已装备的：卸下该被动
      const keys = ['perk1', 'perk2', 'perk3', 'perk4'], lo = S.loadout;
      let arr = keys.map(k => lo[k]).filter(id => id && PERKS.some(p => p.id === id));
      if (arr.indexOf(val) >= 0) arr = arr.filter(id => id !== val);
      else { arr.unshift(val); if (arr.length > 4) arr.length = 4; }
      keys.forEach((k, i) => { lo[k] = arr[i] || ''; });
      G.persist(); this.keepScroll(() => this.openLoadout());
    }
    else if (act === 'pickGender') { S.char.gender = val; G.persist(); this.keepScroll(() => this.openChar()); }
    else if (act === 'pickOutfit') {
      const oi = parseInt(val, 10); const _o = OUTFITS[oi];
      if (!_o) return;
      if (!G.outfitUnlocked(oi, S)) { this.toast('🔒 「' + _o.name + '」尚未解锁：' + G.outfitUnlockText(oi) + '（或军需箱 / 抽奖 / 赛季通行证 / 设置隐藏一键解锁获得）'); return; }
      S.char.outfit = oi; if (_o.sex) S.char.gender = _o.sex; G.persist(); this.keepScroll(() => this.openChar());
    }
    else if (act === 'charTag') { this.charTag = val || '全部'; this._charTagCur = null; this.keepScroll(() => this.openChar()); }
    else if (act === 'charMore') { this.charLimit = (this.charLimit || 96) + 96; this.keepScroll(() => this.openChar()); }
    /* 第 103 批：背包武器卡片「🔧 改装」进入枪械改装，关闭自动返回原背包位置 */
    else if (act === 'openGunsmith') {
      const w = WMAP[val]; if (!w) return;
      const mb = this.$('modalBody');
      this._gsReturnToLoadout = { scroll: mb ? mb.scrollTop : 0, cat: this.loadoutCat || 'all' };
      this._modalKeepScroll = null; this._gsRenderedKey = '';
      this.gsSlot = w.melee ? 'skins' : 'optic'; this.skinTag = '全部';
      this.openGunsmith(val);
    }
    /* 第 16 批：枪械皮肤（100 款） */
    else if (act === 'openSkins') { this.skinTag = '全部'; this._modalKeepScroll = null; this.openSkins(val); }
    else if (act === 'skinTag') { this.skinTag = val || '全部'; this.keepScroll(() => this.openSkins(this.skinWid)); }
    else if (act === 'equipSkin') {
      const wid = this.skinWid; const sk = G.GUN_SKIN_MAP[val];
      if (!wid || !WMAP[wid] || !sk) return;
      if (!G.skinUnlocked(sk.id, S)) { this.toast('🔒 皮肤「' + sk.name + '」尚未解锁：' + G.skinUnlockText(sk) + '（或军需箱 / 抽奖 / 赛季通行证 / 设置隐藏一键解锁获得）'); return; }
      S.skins = S.skins || {}; S.skins[wid] = val; G.persist(); sfx('rank');
      this.toast('已装备皮肤：' + sk.name + ' → ' + WMAP[wid].name);
      this.keepScroll(() => this.openSkins(wid));
    }
    else if (act === 'unequipSkin') {
      const wid = this.skinWid || val; if (!wid || !WMAP[wid]) return;
      if (S.skins) delete S.skins[wid]; G.persist(); sfx('ui');
      this.toast(WMAP[wid].name + ' 已恢复原厂涂装');
      this.keepScroll(() => this.openSkins(wid));
    }
    else if (act === 'randomSkin') {
      const wid = this.skinWid || val; if (!wid || !WMAP[wid]) return;
      const pool = G.GUN_SKINS.filter(x => G.skinUnlocked(x.id, S));
      if (!pool.length) { this.toast('暂无已解锁皮肤，晋升军衔或开箱可解锁更多皮肤'); return; }
      const sk = pool[Math.floor(Math.random() * pool.length)]; const sid = sk.id;
      S.skins = S.skins || {}; S.skins[wid] = sid; G.persist(); sfx('rank');
      this.toast('随机已解锁皮肤：' + WMAP[wid].name + ' → ' + sk.name + (sk.anime ? ' ✦' : ''));
      this.keepScroll(() => this.openSkins(wid));
    }
    else if (act === 'skinFor') {
      // 在全部枪械之间循环切换皮肤预览目标（主武器 → 副武器 → 其它已解锁枪械）
      const all = [S.loadout.primary, S.loadout.secondary].concat(WEAPONS.map(w => w.id).filter(id => id !== S.loadout.primary && id !== S.loadout.secondary));
      let idx = all.indexOf(this.skinWid); idx = (idx + 1) % all.length;
      this.skinTag = '全部'; this.keepScroll(() => this.openSkins(all[idx]));
    }
    else if (act === 'equipCard') {
      if (!cardsUnlocked(S).includes(val)) { this.toast('尚未解锁该名片'); return; }
      S.loadout.card = val; G.persist(); this.keepScroll(() => this.openCards());
    }
    else if (act === 'claimTask') {
      const d = G.ensureDaily(); const it = d.items[parseInt(val, 10)];
      if (!it || it.claimed || it.progress < it.target) return;
      it.claimed = true; S.stats.tasksDone = (S.stats.tasksDone || 0) + 1;
      const res = G.grantXP(it.reward); G.persist();
      const na = G.checkAchs(); G.persist();
      sfx('rank');
      this.ensureDailyChip();
      this.toast('任务奖励：+' + it.reward + ' XP' + (res.ups > 0 ? ' · 军衔晋升「' + RANK_NAMES[res.after - 1] + '」获得双倍经验卡 ×' + res.ups : ''));
      na.forEach(a => this.toast('成就解锁：' + a.name + ' ' + a.icon));
      this.openDaily();
    }
    else if (act === 'setOpt') {
      // 第 11 批：设置项改为「点哪项就设为哪项」（显式目标值），点已高亮的一侧不再反向切走；重渲染保持滚动位置不跳回顶部
      const k = val, want = el.dataset.opt === '1';
      if (k === 'thirdPerson') {
        if (!!S.settings.thirdPerson === want) return;
        Game.toggleView(want);
      } else if (k === 'autoLandscape') {
        if ((S.settings.autoLandscape !== false) === want) return;
        S.settings.autoLandscape = want; G.persist(); Game.resize();   // 立即按所选方向重排布局（两种模式都可直接玩）
        this.toast(want ? '📱 已切换为横屏模式（竖持自动横屏）' : '📱 已切换为竖屏模式（竖屏直接游玩，无限制）');
      } else if (k === 'invertY' || k === 'sfx' || k === 'music' || k === 'scorePop' || k === 'nameCard' || k === 'touchSimple' || k === 'fxEnh' || k === 'powerSave' || k === 'oneTapADS' || k === 'gyroAim' || ASSIST_KEYS.indexOf(k) >= 0) {
        if (!!S.settings[k] === want) return;
        S.settings[k] = want;
        if (k === 'gyroAim') {
          if (want && typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
            try { DeviceOrientationEvent.requestPermission().then(pr => { if (pr !== 'granted' && G.UI) G.UI.toast('⚠ 陀螺仪权限未授权，请在浏览器设置中允许'); }).catch(() => {}); } catch (e) { }
          }
          if (typeof Game !== 'undefined' && Game) Game._gyroPrev = null;
          this.toast(want ? '🌀 已开启陀螺仪瞄准：开镜 1:1 · 腰射 45%（灵敏度在下方调节）' : '🌀 已关闭陀螺仪瞄准');
        }
        if (k === 'nameCard' && !want && this.hideKillCard) this.hideKillCard();
        if (k === 'touchSimple') { this.applyTouchLayout(); this.toast(want ? '📱 已开启简易触控：姿态合并 + 半蹲键奔跑变滑铲' : '📱 已关闭简易触控：显示全部按键'); }
        if (k === 'oneTapADS') this.toast(want ? '🎯 已开启一键开镜开火：按「开火」自动先开镜再射击' : '🎯 已关闭一键开镜开火');
        if (k === 'fxEnh') { if (Game.refreshGfx) Game.refreshGfx(); this.toast(want ? '✨ 已开启画质增强' : '✨ 已关闭画质增强（直接渲染）'); }
        if (k === 'powerSave') { Game._nextFrameT = null; if (Game.refreshGfx) Game.refreshGfx(); this.toast(want ? '🔋 已开启手机省电模式：最高 60 帧 · 降渲染精度 · 精简后处理' : '🔋 已关闭手机省电模式：恢复当前画质档与帧数上限'); }
        if (ASSIST_KEYS.indexOf(k) >= 0) { this.applyAssistToPlayer(k); this.syncAutoButtons(); }
        G.persist(); G.setMuted(false);
        if (k === 'music') {
          if (S.settings.music) { audioInit(); if (G.Music) G.Music.ensure(); }
          else if (G.Music) G.Music.stop();
          this.syncMusicLabel();
        }
      } else return;
      this.keepScroll(() => this.openSettings());
    }
    else if (act === 'restoreSettings') {
      // 第 70 批：还原默认设置 —— 手机端按 CPU / 内存 / GPU 重新检测并应用推荐档，桌面端恢复原默认；不删除存档、账号与解锁外观
      const prof = G.deviceProfile ? G.deviceProfile(true) : null;
      const wasThird = !!(G.S.settings && G.S.settings.thirdPerson);
      const ds = G.defaultSettings ? G.defaultSettings(prof) : G.defaultSave().settings;
      G.S.settings = ds;
      G.persist();
      Game._nextFrameT = null;
      if (Game._perf) { Game._perf.scale = 1; Game._perf.lodK = 1; Game._perf.cool = 0; Game._perf.good = 0; }
      if (Game.setFpsCap) Game.setFpsCap(ds.fpsCap);
      if (Game.setResolution) Game.setResolution(ds.res);
      try { if (Game.applyWindowMode) Game.applyWindowMode(ds.windowMode); } catch (e) { }
      if (wasThird && Game.player && Game.state === 'battle') { try { Game.toggleView(false); } catch (e) { } }
      if (Game.refreshGfx) Game.refreshGfx(); else if (Game.resize) Game.resize();
      if (Game.camera) { Game.camera.fov = ds.fov; Game.camera.updateProjectionMatrix(); }
      this.applyHudAlpha();
      this.applyTouchLayout();
      if (typeof ASSIST_KEYS !== 'undefined') ASSIST_KEYS.forEach(k => this.applyAssistToPlayer(k));
      this.syncAutoButtons(true);
      if (ds.music) { try { audioInit(); if (G.Music) G.Music.ensure(); } catch (e) { } }
      else if (G.Music) { try { G.Music.stop(); } catch (e) { } }
      try { G.setVolume(ds.volume != null ? ds.volume : 100); } catch (e) { }   // 第 79 批：还原默认设置同时还原音量（100）
      this.syncMusicLabel();
      G.setMuted(false);
      G.persist();
      const qp = (G.GFX_PRESETS && G.GFX_PRESETS[ds.quality]) || {};
      this.toast('♻️ 已还原默认设置：' + (prof && prof.touch ? '按本机性能推荐 ' : '') + (qp.label || ds.quality) + '画质 · ' + (ds.fpsCap === 'unlimited' ? '无限帧' : ds.fpsCap + ' 帧') + (prof && prof.touch ? ' · 省电开启' : ''));
      this.keepScroll(() => this.openSettings());
    }
    else if (act === 'bindKey') { this._bindAction = val; this.keepScroll(() => this.openSettings()); return; }
    else if (act === 'resetKeys') { G.resetKeybinds(); this._bindAction = null; this.toast('⌨ 键位已恢复默认'); this.keepScroll(() => this.openSettings()); return; }
    else if (act === 'trainArsenal') { this.openTrainArsenal(); return; }
    else if (act === 'trainVehicles') { this.openTrainVehicles(); return; }
    else if (act === 'trainGun') { if (Game.trainEquip(val)) { this.closeModal(); } return; }
    else if (act === 'trainVeh') { if (Game.trainSpawnVehicle(val)) { this.closeModal(); } return; }
    else if (act === 'trainStreaks') { Game.trainAllStreaks(); this.closeModal(); return; }
    else if (act === 'trainReset') { if (Game.cfg && Game.cfg.training) { const c = Object.assign({}, Game.cfg); this.closeModal(); Game.startBattle(c); } return; }
    else if (act === 'trainAddEnemy') { Game.trainAddBot(1); this.keepScroll(() => this.pauseGame(true)); return; }
    else if (act === 'trainAddAlly') { Game.trainAddBot(0); this.keepScroll(() => this.pauseGame(true)); return; }
    else if (act === 'trainClearBots') { const n = Game.trainClearBots(); if (n && this.toast) this.toast('🧹 已清空 ' + n + ' 名人机'); this.keepScroll(() => this.pauseGame(true)); return; }
    else if (act === 'openTouchLayout') { this.openTouchLayout(); }
    else if (act === 'resetTouchLayout') {
      S.settings.touchLayout = {}; G.persist(); this.applyTouchLayout();
      this.toast('📱 触屏按键已恢复默认布局');
      this.keepScroll(() => this.openSettings());
    }
    else if (act === 'setView') {
      Game.toggleView(val === '1');
      this.closeModal(); this.pauseGame();
    }
    else if (act === 'setFpsCap') {
      if (!['30', '60', '90', 'unlimited'].includes(val) || (S.settings.fpsCap || 'unlimited') === val) return;
      Game.setFpsCap(val);
      this.toast(val === 'unlimited' ? '帧数上限：无限帧' : ('帧数上限：' + val + ' 帧'));
      this.keepScroll(() => this.openSettings());
    }
    else if (act === 'setResolution') {
      if (!['auto', 'low', 'mid', 'high', 'ultra'].includes(val) || (S.settings.res || 'auto') === val) return;
      Game.setResolution(val);
      this.toast('分辨率：' + ({ auto: '自动（动态）', low: '流畅（低）', mid: '均衡（中）', high: '高清（高）', ultra: '超清' })[val]);
      this.keepScroll(() => this.openSettings());
    }
    else if (act === 'setWindowMode') {
      if (val !== 'window' && val !== 'fullscreen') return;
      if ((S.settings.windowMode || 'window') === val) return;
      Game.applyWindowMode(val);
      this.keepScroll(() => this.openSettings());
    }
    else if (act === 'setQuality') {
      if (G.GFX_PRESETS && !G.GFX_PRESETS[val]) return;
      if (S.settings.quality === val) return;
      S.settings.quality = val; G.persist();
      if (Game.refreshGfx) Game.refreshGfx(); else Game.resize();
      const _qp = (G.GFX_PRESETS && G.GFX_PRESETS[val]) || null;
      if (_qp && this.toast) this.toast('🎨 画质已切换：' + _qp.label);
      this.keepScroll(() => this.openSettings());
    }
    else if (act === 'resetSave1') { this.resetArmed = true; this.keepScroll(() => this.openSettings()); }
    else if (act === 'resetSave2') {
      if (!this.resetArmed) return;
      try { localStorage.removeItem(SAVE_KEY); } catch (err) {}
      if (G.replayStore) G.replayStore.clear();
      G.S = G.defaultSave();
      try { if (G.defaultSettings) G.S.settings = G.defaultSettings(G.deviceProfile ? G.deviceProfile(true) : null); } catch (err2) { }
      if (G.normalizeLoadouts) G.normalizeLoadouts(G.S); syncRank(); G.ensureDaily(); G.persist(); this.resetArmed = false;
      Game._nextFrameT = null;
      if (Game._perf) { Game._perf.scale = 1; Game._perf.lodK = 1; Game._perf.cool = 0; Game._perf.good = 0; }
      if (Game.refreshGfx) Game.refreshGfx();
      this.applyHudAlpha(); this.applyTouchLayout(); this.syncAutoButtons(true);
      this.toast('存档已重置'); this.closeModal(); this.refreshMenu(); this.renderQuickModes();
    }
    else if (act === 'renameSave') {
      const inp = document.getElementById('renameInput');
      let v = (inp && inp.value || '').trim().slice(0, 10);
      if (!v) v = '狼牙';
      S.name = v; G.persist();
      if (G.getWeeklyBoard) G.getWeeklyBoard(true);
      this.toast('代号已更新：' + v); this.closeModal(); this.refreshMenu();
    }
  },
  onModalInput(e) {
    const t = e.target; if (!t) return;
    // 第 26 批：账号表单输入草稿（重渲染不丢已输入内容；备份码文本框同步到内存）
    if (t.id === 'accUser') { this._accUserDraft = t.value; return; }
    if (t.id === 'accEmail') { this._accEmailDraft = t.value; return; }
    if (t.id === 'accForgotUser') { this._accForgotUser = t.value; return; }
    if (t.id === 'accFRecCode') { this._accFRecCode = t.value; return; }
    if (t.id === 'accBackupBox') { this._accBackupText = t.value; return; }
    if (!t.dataset || !t.dataset.opt) return;
    const k = t.dataset.opt, v = parseFloat(t.value); const S = G.S;
    if (k === 'sens') S.settings.sens = Math.round(v * 100) / 100;
    else if (k === 'adsSens') S.settings.adsSens = Math.round(Math.max(0.4, Math.min(2, v)) * 100) / 100;
    else if (k === 'touchSens') S.settings.touchSens = Math.round(Math.max(0.4, Math.min(2.2, v)) * 100) / 100;
    else if (k === 'gyroSens') S.settings.gyroSens = Math.round(Math.max(0.3, Math.min(2.5, v)) * 100) / 100;
    else if (k === 'fov') S.settings.fov = v;
    else if (k === 'smartPower') S.settings.smartPower = Math.round(v * 100) / 100;
    else if (k === 'hudAlpha') { S.settings.hudAlpha = Math.round(Math.max(0.3, Math.min(1, v)) * 100) / 100; this.applyHudAlpha(); }
    else if (k === 'hudScale') { S.settings.hudScale = Math.round(Math.max(0.8, Math.min(1.25, v)) * 100) / 100; this.applyHudAlpha(); }
    else if (k === 'volume') { S.settings.volume = Math.round(Math.max(0, Math.min(100, +v || 0))); G.setVolume(S.settings.volume); }   // 第 79 批：主音量实时生效
    if (k === 'volume') this.setText('val_volume', Math.round(S.settings.volume) + '%');
    else this.setText('val_' + k, (k === 'hudAlpha' || k === 'hudScale') ? (Math.round(((k === 'hudAlpha' ? (S.settings.hudAlpha != null ? S.settings.hudAlpha : 1) : (S.settings.hudScale != null ? S.settings.hudScale : 1))) * 100) + '%') : String(S.settings[k]));
    G.persist();
    if (k === 'fov' && Game.camera) { Game.camera.fov = S.settings.fov; Game.camera.updateProjectionMatrix(); }
  },

  /* ============================ 第 48 批：人机档案（大厅排行榜任意人机卡片点击查看，布局同玩家资料） ============================ */
  openBotProfile(val) {
    const parts = String(val == null ? '' : val).split(':');
    const tab = parseInt(parts[0], 10) || 0;
    const idx = parseInt(parts[1], 10);
    let b;
    if (tab === 1) b = G.getTierBoard(); else if (tab === 2) b = G.getRandomKillBoard(); else b = G.getWeeklyBoard();
    const x = b && b.list ? b.list[idx] : null;
    if (!x) { this.toast('该玩家资料已刷新，请返回排行榜重试'); return; }
    if (x.isPlayer) { this._profileFromBoard = tab; this.openProfile(); return; }
    const p = G.getBotProfile(x, tab, b.week);
    if (!p) { this.toast('资料生成失败，请重试'); return; }
    const curCard = CARDS[p.card] || CARDS[0];
    const achsDone = p.achDone, cardsUn = p.cardsUn;
    const cell = (label, val, wide) => `<div class="pfCard${wide ? ' pfWide' : ''}"><b>${val}</b><span>${label}</span></div>`;
    const tp = Math.max(0, Math.round(p.timePlayed || 0)), tMin = Math.floor(tp / 60), tSec = tp % 60;
    const timeStr = tMin >= 60 ? (Math.floor(tMin / 60) + ' 小时 ' + (tMin % 60) + ' 分') : (tMin + ' 分 ' + tSec + ' 秒');
    const wtop = (p.wTop || []).map(w => escapeHtml(w.name) + ' ×' + w.n).join(' · ') || '暂无记录';
    const mtop = (p.mTop || []).map(m => escapeHtml(m.name) + ' ×' + m.n).join(' · ') || '暂无记录';
    const pad2 = n => String(n).padStart(2, '0');
    const fmtRecDate = ts => { const dt = new Date(ts || Date.now()); return (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' + pad2(dt.getHours()) + ':' + pad2(dt.getMinutes()); };
    const fmtDurS = sec => { sec = Math.max(0, Math.floor(sec || 0)); return Math.floor(sec / 60) + ':' + pad2(sec % 60); };
    const recent = p.recent || [];
    const rw = recent.filter(rc => rc.win && !rc.draw).length, rl = recent.filter(rc => !rc.win && !rc.draw).length, rd = recent.length - rw - rl;
    const histHtml = recent.map(rc => {
      const resCls = rc.draw ? 'draw' : (rc.win ? 'win' : 'lose');
      const resTxt = rc.draw ? '平局' : (rc.win ? '胜利' : '失败');
      return `<div class="pfHistRow botHist ${resCls}">
        <span class="phRes">${resTxt}</span>
        <div class="phMid"><b>${escapeHtml(rc.modeName || '')} · ${escapeHtml(rc.mapName || '')}${rc.ranked ? '<em>排位</em>' : ''}</b><span>${fmtRecDate(rc.ts)} · 用时 ${fmtDurS(rc.dur)} · ${escapeHtml(rc.scoreText || '')}</span></div>
        <div class="phKd"><b>${rc.k || 0} / ${rc.d || 0} / ${rc.a || 0}</b><span>击杀 / 阵亡 / 助攻</span></div>
        <span class="phPlay">无回放</span>
      </div>`;
    }).join('');
    const boardName = tab === 1 ? '排位段位榜' : (tab === 2 ? ('每周随机榜 · ' + ((b.metric && b.metric.name) || '随机指标')) : '本周击杀榜');
    const boardValTxt = tab === 1 ? (p.rp + ' RP') : (tab === 2 ? (String(p.boardValue) + ' ' + (p.boardUnit || '')) : (p.weeklyKills + ' 击杀'));
    const body = `
      <div class="bpHead">
        <div class="bpHero">
          <div class="bpAv">${operatorSVG(p.outfit, p.gender)}</div>
          <div class="bpAvInfo"><b>${escapeHtml(p.name)}</b><span>Lv.${p.level} ${escapeHtml(p.rankName)} · ${escapeHtml(p.tierLabel)}</span><small>${p.gender === 'female' ? '♀ 女角色' : '♂ 男角色'} · 档案已同步</small></div>
          <div class="bpRank"><b>#${p.boardRank}</b><span>${escapeHtml(boardName)}</span><small>${escapeHtml(boardValTxt)} · ${escapeHtml(b.week || b.w || '')}</small></div>
        </div>
        <div class="pfCardWrap">${cardHTML(curCard, p.name, 'Lv.' + p.level + ' ' + p.rankName + ' · ' + p.tierLabel, 'big')}</div>
      </div>
      <div class="miniNote" style="margin-top:6px">以上为 ${escapeHtml(p.name)} 的公开战绩信息：等级 / 军衔 / 段位 / KD / 场次与本周榜单卡片完全一致，每周榜单更新后名次与战绩同步刷新；最近 6 场对战仅保留战绩摘要，不保存回放。</div>
      <div class="secTitle" style="margin-top:8px">最近对战记录</div>
      <div class="pfHist">${histHtml || '<div class="miniNote">暂无对战记录</div>'}</div>
      <div class="secTitle" style="margin-top:8px">战绩总览</div>
      <div class="pfGrid">
        ${cell('作战代号', escapeHtml(p.name))}${cell('军衔 / 等级', p.level + ' 级 · ' + escapeHtml(p.rankName))}${cell('段位 / RP', escapeHtml(p.tierLabel) + ' · ' + p.rp + ' RP')}${cell('经验进度', p.exp.into + ' / ' + p.exp.need + ' XP')}
        ${cell('总场次', p.matches)}${cell('胜场 / 胜率', p.wins + ' 胜 · ' + p.winRate.toFixed(1) + '%')}${cell('总击杀', p.totalKills)}${cell('总阵亡', p.totalDeaths)}
        ${cell('K/D', p.kd.toFixed(2))}${cell('爆头 / 爆头率', p.headshots + ' · ' + p.hsRate.toFixed(1) + '%')}${cell('命中率', p.accuracy.toFixed(1) + '%')}${cell('助攻', p.assists)}
        ${cell('最高连杀', p.bestStreak)}${cell('最高连胜', p.bestWinStreak)}${cell('排位场次 / 胜率', p.rankedMatches + ' 场 · ' + p.rankedWinRate.toFixed(1) + '%')}${cell('排位胜场', p.rankedWins)}
        ${cell('累计得分', p.totalScore)}${cell('据点占领', p.domCaptures)}${cell('安包 / 拆包', p.bombPlants + ' / ' + p.bombDefuses)}${cell('确认击杀', p.confirms)}
        ${cell('每日任务完成', p.tasksDone)}${cell('游玩时长', timeStr)}${cell('双倍经验场次', p.doubleXpMatches)}
        ${cell('姿态击杀', p.stanceKills)}${cell('已解锁名片', cardsUn + ' / ' + CARDS.length)}${cell('成就达成', achsDone + ' / ' + ACHS.length)}
        ${cell('近' + recent.length + '场战绩', rw + ' 胜 · ' + rl + ' 负' + (rd ? ' · ' + rd + ' 平' : ''))}${cell('CP 点数', p.cp)}${cell('军需箱 / 累计开箱', p.boxes + ' / ' + p.cratesTotal)}${cell('抽奖次数', p.drawsTotal)}${cell('军衔无上限', '当前第 ' + p.level + ' 级 · ' + escapeHtml(p.rankName))}
        ${cell('本赛季', escapeHtml(p.seasonText))}${cell('本周榜单', escapeHtml(boardName) + ' 第 ' + p.boardRank + ' 名 · ' + escapeHtml(boardValTxt))}${cell('本周击杀', p.weeklyKills)}${cell('本周场次', p.weeklyMatches ? (p.weeklyMatches + ' 场') : '—')}
        ${cell('常用武器 TOP3', wtop, true)}${cell('常用模式 TOP3', mtop, true)}
      </div>
      <div class="miniNote" style="margin-top:8px">以上为 ${escapeHtml(p.name)} 的公开战绩档案：等级与军衔无上限，段位、RP、KD、爆头率、命中率、常用武器与最近战绩均与本周榜单同步更新。</div>`;
    this.openModal('个人档案', `${escapeHtml(p.name)} · ${boardName} 第 ${p.boardRank} 名 · ${escapeHtml(p.tierLabel)} · 每周轮换`, body, [{ label: '← 返回排行榜', cls: 'ghost', fn: () => this.openBoards(tab) }, { label: '关闭', fn: () => this.closeModal() }]);
  },

  /* ============================ 第 9 批：玩家资料（统一查看全部战绩 / KD / 命中率 / 常用武器等） ============================ */
  openProfile() {
    const S = G.S, st = S.stats || {}, r = G.rankInfo(), t = tierOf(S.rp);
    const sea = G.seasonOf ? G.seasonOf() : null, ss = S.season || {}, wb = G.getWeeklyBoard ? G.getWeeklyBoard() : null;
    const kd = S.deaths > 0 ? (S.kills / S.deaths) : (S.kills || 0);
    const winRate = S.matches ? (S.wins / S.matches * 100) : 0;
    const hsRate = S.kills ? ((S.headshots || 0) / S.kills * 100) : 0;
    const acc = (st.shotsFired || 0) > 0 ? ((st.shotsHit || 0) / st.shotsFired * 100) : 0;
    const rankedRate = (S.rankedMatches || 0) > 0 ? ((S.rankedWins || 0) / S.rankedMatches * 100) : 0;
    const wtop = Object.entries(st.weaponKills || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ((WMAP[id] || {}).name || id) + ' ×' + n).join(' · ') || '暂无记录';
    const mtop = Object.entries(st.modePlays || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ((MMAP[id] || {}).name || id) + ' ×' + n).join(' · ') || '暂无记录';
    const tp = Math.max(0, Math.round(st.timePlayed || 0)), tMin = Math.floor(tp / 60), tSec = tp % 60;
    const timeStr = tMin >= 60 ? (Math.floor(tMin / 60) + ' 小时 ' + (tMin % 60) + ' 分') : (tMin + ' 分 ' + tSec + ' 秒');
    const achsDone = ACHS.filter(a => S.ach && S.ach[a.id]).length;
    const cardsUn = cardsUnlocked(S).length;
    const curCard = CARDS.find(c => c.id === S.loadout.card) || CARDS[0];
    const cell = (label, val, wide) => `<div class="pfCard${wide ? ' pfWide' : ''}"><b>${val}</b><span>${label}</span></div>`;
    // 第 10 批：近期对战记录 + 回放入口
    const hist = Array.isArray(st.history) ? st.history.filter(x => x && typeof x === 'object') : [];
    const recent = hist.slice(0, 8);
    const rw = recent.filter(x => x.win && !x.draw).length, rl = recent.filter(x => !x.win && !x.draw).length, rd = recent.length - rw - rl;
    const pad2 = n => String(n).padStart(2, '0');
    const fmtRecDate = ts => { const dt = new Date(ts || Date.now()); return (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' + pad2(dt.getHours()) + ':' + pad2(dt.getMinutes()); };
    const fmtDurS = sec => { sec = Math.max(0, Math.floor(sec || 0)); return Math.floor(sec / 60) + ':' + pad2(sec % 60); };
    const histHtml = recent.length ? recent.map(rc => {
      const _rep = G.getReplay ? G.getReplay(rc.id) : null;
      const hasRep = !!(_rep && Array.isArray(_rep.frames) && _rep.frames.length >= 2);
      const resCls = rc.draw ? 'draw' : (rc.win ? 'win' : 'lose');
      const resTxt = rc.draw ? '平局' : (rc.win ? '胜利' : (rc.mode === 'surv' ? '结束' : '失败'));
      return `<div class="pfHistRow ${resCls}${hasRep ? '' : ' noRep'}" data-act="replayRecord" data-val="${escapeHtml(rc.id)}">
        <span class="phRes">${resTxt}</span>
        <div class="phMid"><b>${escapeHtml(rc.modeName || '')} · ${escapeHtml(rc.mapName || '')}${rc.ranked ? '<em>排位</em>' : ''}${rc.training ? '<em>训练局</em>' : ''}</b><span>${fmtRecDate(rc.ts)} · 用时 ${fmtDurS(rc.dur)} · ${escapeHtml(rc.scoreText || '')}</span></div>
        <div class="phKd"><b>${rc.k || 0} / ${rc.d || 0} / ${rc.a || 0}</b><span>击杀 / 阵亡 / 助攻</span></div>
        <span class="phPlay">${hasRep ? '▶ 回放' : '无回放'}</span>
      </div>`;
    }).join('') : `<div class="miniNote">暂无对战记录：完成任意一局对战后，这里会自动记录胜负、K/D、得分与主武器，并生成可播放的战术回放。</div>`;
    const body = `
      <div class="pfHero">
        <div class="pfCardWrap">${cardHTML(curCard, S.name, 'Lv.' + r.rank + ' ' + r.name + ' · ' + t.name + ' ' + t.div, 'big')}</div>
      </div>
      <div class="secTitle" style="margin-top:2px">近期对战记录 · 战术回放</div>
      <div class="pfHist">${histHtml}</div>
      <div class="miniNote" style="margin-top:5px">点击带「▶ 回放」的记录即可看战术俯视回放（支持暂停 / 倍速 / 拖动进度条）。为节省存储空间，回放数据只在本次游戏会话内保留、不写入存档，刷新或重开游戏后自动释放；最近 8 场战绩永久保存。</div>
      <div class="secTitle" style="margin-top:8px">战绩总览</div>
      <div class="pfGrid">
        ${cell('作战代号', escapeHtml(S.name))}${cell('军衔 / 等级', r.rank + ' 级 · ' + r.name)}${cell('段位 / RP', t.name + ' ' + t.div + ' · ' + (S.rp || 0) + ' RP')}${cell('经验进度', r.into + ' / ' + r.need + ' XP')}
        ${cell('总场次', S.matches || 0)}${cell('胜场 / 胜率', (S.wins || 0) + ' 胜 · ' + winRate.toFixed(1) + '%')}${cell('总击杀', S.kills || 0)}${cell('总阵亡', S.deaths || 0)}
        ${cell('K/D', kd.toFixed(2))}${cell('爆头 / 爆头率', (S.headshots || 0) + ' · ' + hsRate.toFixed(1) + '%')}${cell('命中率', acc.toFixed(1) + '%')}${cell('助攻', st.assists || 0)}
        ${cell('最高连杀', S.bestStreak || 0)}${cell('最高连胜', S.bestWinStreak || 0)}${cell('排位场次 / 胜率', (S.rankedMatches || 0) + ' 场 · ' + rankedRate.toFixed(1) + '%')}${cell('排位胜场', S.rankedWins || 0)}
        ${cell('累计得分', Math.round(st.totalScore || 0))}${cell('据点占领', st.domCaptures || 0)}${cell('安包 / 拆包', (st.bombPlants || 0) + ' / ' + (st.bombDefuses || 0))}${cell('确认击杀', st.confirms || 0)}
        ${cell('每日任务完成', st.tasksDone || 0)}${cell('游玩时长', timeStr)}${cell('双倍经验场次', st.doubleXpMatches || 0)}
        ${cell('姿态击杀', st.stanceKills || 0)}${cell('已解锁名片', cardsUn + ' / ' + CARDS.length)}${cell('成就达成', achsDone + ' / ' + ACHS.length)}
        ${cell('近8场战绩', recent.length ? (rw + ' 胜 · ' + rl + ' 负' + (rd ? ' · ' + rd + ' 平' : '')) : '暂无记录')}
        ${cell('CP 点数', Math.floor(S.cp || 0))}${cell('军需箱 / 累计开箱', (S.boxes || 0) + ' / ' + (S.cratesTotal || 0))}${cell('抽奖次数', (st.draws || 0))}${cell('军衔无上限', '当前第 ' + r.rank + ' 级 · ' + r.name)}
        ${cell('本赛季', sea ? (sea.id + '/' + (sea.total || G.SEASON_COUNT || 6) + ' · ' + (sea.name || '') + ' · 剩 ' + sea.daysLeft + ' 天 · 最高 ' + tierOf(ss.peakRp || 0).label) : '-')}${cell('周榜排名', wb ? ('第 ' + wb.meRank + ' / 101 名 · 本周击杀 ' + (S.weekKills || 0)) : '-')}${cell('赛季软重置', (ss.resets && ss.resets.length) ? (ss.resets.length + ' 次 · 上次 ' + ss.resets[ss.resets.length - 1].peakTier + ' → ' + ss.resets[ss.resets.length - 1].newTier) : '尚未重置')}
        ${cell('常用武器 TOP3', wtop, true)}${cell('常用模式 TOP3', mtop, true)}
      </div>
      <div class="miniNote" style="margin-top:8px">以上战绩跨对局永久累计；等级与军衔无上限（18 级元帅后进入荣耀 / 不朽 / 传说…星级军衔）；排位每 3 个月一个赛季，共 S1–S6 六个主题赛季，18 个月一轮循环；换季按赛季最高段位 + 最高分软重置，不会掉回最低段位重新开始。</div>`;
    const _pfFoot = [];
    if (this._profileFromBoard != null) { const _bt = this._profileFromBoard; this._profileFromBoard = null; _pfFoot.push({ label: '← 返回排行榜', cls: 'ghost', fn: () => this.openBoards(_bt) }); }
    _pfFoot.push({ label: '✎ 修改代号', cls: 'ghost', fn: () => this.openRename() }, { label: '关闭', fn: () => this.closeModal() });
    this.openModal('玩家档案', '大厅左上角档案卡 · 战绩总览 · 对战记录 · 战术回放 · K/D · 赛季', body, _pfFoot);
  },

  /* ============================ 第 10 批：对战回放（战术俯视） ============================ */
  openReplay(id) {
    const st = G.S.stats || {}; const hist = Array.isArray(st.history) ? st.history : [];
    const histRec = hist.find(r => r && r.id === id);
    if (!histRec) { this.toast('未找到该场对战记录'); return; }
    const memRec = G.getReplay ? G.getReplay(id) : null;
    const memOk = !!(memRec && Array.isArray(memRec.frames) && memRec.frames.length >= 2);
    const rec = memOk ? memRec : histRec;   // 完整回放帧只在内存，刷新/重开后自动释放
    const hasFrames = memOk;
    const pad2 = n => String(n).padStart(2, '0');
    const durT = se => { se = Math.max(0, Math.floor(se || 0)); return Math.floor(se / 60) + ':' + pad2(se % 60); };
    const dt = new Date(rec.ts || Date.now());
    const resCls = rec.draw ? 'draw' : (rec.win ? 'win' : 'lose');
    const resTxt = rec.draw ? '平局' : (rec.win ? '胜利' : (rec.mode === 'surv' ? '生存结束' : '失败'));
    const wname = (WMAP[rec.w] && WMAP[rec.w].name) || rec.w || '';
    const label = ({ sd: '回合胜场', dom: '据点比分', koth: '热点比分', war: '三方比分(蓝隼:领先队)', armor: '双方比分(蓝隼:赤焰)', ffa: '你 : 最强对手', gg: '武器等级 : 8', surv: '波次 : 剩余敌人', kc: '确认击杀比分' })[rec.mode] || '比分';
    const body = `<div class="rpMeta">
        <span class="rpRes ${resCls}">${resTxt}</span><b>${escapeHtml(rec.modeName || '')} · ${escapeHtml(rec.mapName || '')}</b>
        <span>${pad2(dt.getMonth() + 1)}/${pad2(dt.getDate())} ${pad2(dt.getHours())}:${pad2(dt.getMinutes())}${rec.ranked ? '' : (' · ' + escapeHtml(rec.diffName || '') + '难度')}${rec.ranked ? ' · 排位赛' : ''}${rec.training ? ' · 训练场' : ''}</span>
        <span>K/D/A <b>${rec.k || 0} / ${rec.d || 0} / ${rec.a || 0}</b></span>
        <span>${escapeHtml(rec.scoreText || '')}</span>
        <span>用时 <b>${durT(rec.dur)}</b></span><span>+${rec.xp || 0} XP${rec.rp ? ' · ' + (rec.rp > 0 ? '+' : '') + rec.rp + ' RP' : ''}</span>${wname ? '<span>主武器 <b>' + escapeHtml(wname) + '</b></span>' : ''}
      </div>
      ${hasFrames ? `<div class="rpStage"><canvas id="rpCanvas"></canvas>
        <div class="rpTop"><span class="rpMode">${escapeHtml(rec.modeName || '')}</span><span class="rpScore" title="${label}"><b id="rpScoreA">0</b><i>:</i><b id="rpScoreB">0</b></span><span id="rpClock">0:00 / 0:00</span></div>
        <div class="rpLegend"><span><i style="background:#ffd24a"></i>你</span><span><i style="background:#3ad7ff"></i>我方</span><span><i style="background:#ff5560"></i>敌方</span>${rec.mode === 'war' ? '<span><i style="background:#ffb14a"></i>沙暴</span>' : ''}</div></div>
        <div class="rpCtl"><button class="rpBtn" id="rpPlay">⏸ 暂停</button><button class="rpBtn" id="rpBack">« -5s</button><input id="rpSeek" type="range" min="0" max="1000" value="0" step="1"><button class="rpBtn" id="rpFwd">+5s »</button><button class="rpBtn" id="rpSpeed">1×</button><button class="rpBtn" id="rpRestart">↺ 重播</button></div>
        <div class="rpFeed" id="rpFeed"></div>
        <div class="miniNote" style="margin-top:5px">战术回放：${label} · 圆点与朝向线代表作战人员，击杀时显示弹道与 ☠ 标记；可拖动进度条或按「-5s / +5s」跳转，支持 0.5× / 1× / 2× / 4× 倍速。</div>`
      : `<div class="miniNote" style="padding:18px 0">本场战术回放已在刷新 / 重开游戏后自动释放 —— 回放只保存在本次游戏会话的内存中，不占用存档空间；以上战绩永久保留。之后再打完一局，结算后仍可立刻点击「▶ 回放」查看。</div>`}
      <div class="miniNote" style="margin-top:4px">回放为战术俯视视角，仅在本次游戏会话内保留（最多 8 场），不写入存档、不占存储空间；刷新或关闭页面后自动释放，战绩永久保存。</div>`;
    this.openModal('对战回放', (rec.modeName || '') + ' · ' + (rec.mapName || '') + ' · 战术回放', body, [
      { label: '← 返回玩家资料', cls: 'ghost', fn: () => this.openProfile() },
      { label: '关闭', fn: () => this.closeModal() }
    ]);
    if (hasFrames) this._initReplay(rec);
  },
  _initReplay(rec) {
    const c = this.$('rpCanvas'); if (!c) return;
    const rp = this._rp = { rec, t: 0, dur: Math.max(0.2, rec.frames[rec.frames.length - 1][0] - rec.frames[0][0]), start: rec.frames[0][0], playing: true, speed: 1, canvas: c, ctx: c.getContext('2d'), W: 0, H: 0, feedN: -1, seeking: false };
    this._sizeReplay();
    const q = id => this.$(id);
    const seek = q('rpSeek');
    c.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    q('rpPlay').addEventListener('click', () => { audioInit(); const r = this._rp; if (!r) return; if (r.t >= r.dur - 0.06) r.t = 0; r.playing = !r.playing; this._syncReplayBtn(); });
    q('rpRestart').addEventListener('click', () => { audioInit(); const r = this._rp; if (!r) return; r.t = 0; r.playing = true; this._syncReplayBtn(); });
    q('rpBack').addEventListener('click', () => { audioInit(); const r = this._rp; if (!r) return; r.t = clamp(r.t - 5, 0, r.dur); this._syncReplayBtn(); });
    q('rpFwd').addEventListener('click', () => { audioInit(); const r = this._rp; if (!r) return; r.t = clamp(r.t + 5, 0, r.dur); this._syncReplayBtn(); });
    const speeds = [1, 2, 4, 0.5];
    q('rpSpeed').addEventListener('click', () => { audioInit(); const r = this._rp; if (!r) return; r.speed = speeds[(speeds.indexOf(r.speed) + 1) % speeds.length]; q('rpSpeed').textContent = r.speed + '×'; });
    if (seek) {
      seek.addEventListener('input', () => { const r = this._rp; if (!r) return; r.seeking = true; r.t = clamp((+seek.value / 1000) * r.dur, 0, r.dur); this._syncReplayBtn(); this._drawReplay(); });
      const done = () => { if (this._rp) this._rp.seeking = false; };
      seek.addEventListener('change', done); seek.addEventListener('pointerup', done); seek.addEventListener('touchend', done); seek.addEventListener('pointercancel', done);
    }
    this._syncReplayBtn(); this._drawReplay();
  },
  _syncReplayBtn() {
    const r = this._rp, b = this.$('rpPlay'); if (!r || !b) return;
    b.textContent = r.t >= r.dur - 0.06 ? '↺ 重播' : (r.playing ? '⏸ 暂停' : '▶ 播放');
  },
  _sizeReplay() {
    const r = this._rp; if (!r) return false;
    const W = Math.round(r.canvas.clientWidth), H = Math.round(r.canvas.clientHeight);
    if (W < 10 || H < 10) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (r.W !== W || r.H !== H) { r.W = W; r.H = H; r.canvas.width = Math.round(W * dpr); r.canvas.height = Math.round(H * dpr); }
    r.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  },
  _frameReplay(dt) {
    const r = this._rp; if (!r) return;
    if (!this.modalOpen || !r.canvas || !document.body.contains(r.canvas)) { this._rp = null; return; }
    if (!this._sizeReplay()) return;
    if (r.playing && !r.seeking) {
      r.t = Math.min(r.dur, r.t + dt * r.speed);
      if (r.t >= r.dur) { r.playing = false; this._syncReplayBtn(); }
    }
    this._drawReplay();
  },
  _drawReplay() {
    const r = this._rp; if (!r || r.W < 10 || r.H < 10) return;
    const rec = r.rec, ctx = r.ctx, W = r.W, H = r.H, frames = rec.frames;
    const tAbs = r.start + r.t;
    let lo = 0, hi = frames.length - 1;
    if (tAbs <= frames[0][0]) { lo = 0; hi = 0; }
    else if (tAbs >= frames[hi][0]) { lo = hi; }
    else { while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (frames[mid][0] <= tAbs) lo = mid; else hi = mid; } }
    const f0 = frames[lo], f1 = frames[hi];
    const span = Math.max(0.001, f1[0] - f0[0]); const a = hi === lo ? 0 : clamp((tAbs - f0[0]) / span, 0, 1);
    // ---------- 背景与地图 ----------
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070c11'; ctx.fillRect(0, 0, W, H);
    const pad = 6, side = Math.max(60, Math.min(W, H) - pad * 2), ox = (W - side) / 2, oy = (H - side) / 2;
    const size = rec.mapSize || 80, sc = side / size, cx0 = ox + side / 2, cy0 = oy + side / 2;
    const TX = x => cx0 + x * sc, TZ = z => cy0 + z * sc;
    ctx.fillStyle = '#0d161d'; ctx.fillRect(ox, oy, side, side);
    ctx.strokeStyle = 'rgba(95,214,255,.08)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) { const q = ox + side * i / 8; ctx.beginPath(); ctx.moveTo(q, oy); ctx.lineTo(q, oy + side); ctx.moveTo(ox, q); ctx.lineTo(ox + side, q); ctx.stroke(); }
    for (const c of (rec.cols || [])) {
      if (!c || c.length < 4) continue;
      ctx.fillStyle = 'rgba(112,138,158,.30)'; ctx.strokeStyle = 'rgba(150,185,210,.22)'; ctx.lineWidth = 1;
      if (c[4] === 1) {
        // 第 21 批：圆柱障碍在回放小地图上也按圆画，不再是正方形
        ctx.beginPath(); ctx.arc(TX(c[0]), TZ(c[1]), Math.max(1.2, c[2] * sc / 2), 0, TAU); ctx.fill(); ctx.stroke();
      } else {
        const bx = TX(c[0] - c[2] / 2), by = TZ(c[1] - c[3] / 2), bw = Math.max(1.5, c[2] * sc), bh = Math.max(1.5, c[3] * sc);
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx + .5, by + .5, Math.max(1, bw - 1), Math.max(1, bh - 1));
      }
    }
    ctx.strokeStyle = 'rgba(95,214,255,.28)'; ctx.lineWidth = 1; ctx.strokeRect(ox + .5, oy + .5, side - 1, side - 1);
    for (const sp of (rec.spots || [])) {
      if (!sp || sp.length < 2) continue; const sx = TX(sp[0]), sz = TZ(sp[1]), rr = Math.max(9, sc * 1.9);
      ctx.beginPath(); ctx.arc(sx, sz, rr, 0, TAU); ctx.fillStyle = 'rgba(255,196,107,.08)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,196,107,.38)'; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,220,170,.75)'; ctx.font = 'bold 9px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(sp[2] || '', sx, sz);
    }
    // ---------- 击杀弹道与标记 ----------
    for (const ev of (rec.events || [])) {
      const age = tAbs - ev.t; if (age < -0.02 || age > 1.6) continue;
      const k = clamp(1 - age / 1.6, 0, 1);
      const kx = TX(ev.kx), kz = TZ(ev.kz), vx = TX(ev.vx), vz = TZ(ev.vz);
      ctx.strokeStyle = 'rgba(255,214,120,' + (0.9 * k).toFixed(2) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(kx, kz); ctx.lineTo(vx, vz); ctx.stroke();
      const rr = 7 + age * 22;
      ctx.beginPath(); ctx.arc(vx, vz, rr, 0, TAU); ctx.strokeStyle = 'rgba(255,96,104,' + (0.75 * k).toFixed(2) + ')'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,230,230,' + k.toFixed(2) + ')'; ctx.font = 'bold 12px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☠', vx, vz - 9 - age * 6);
    }
    // ---------- 作战人员（帧间插值） ----------
    const A = new Map();
    for (let j = 3; j + 6 < f0.length; j += 7) A.set(f0[j], { x0: f0[j + 1], z0: f0[j + 2], yaw0: f0[j + 3], hp0: f0[j + 4], alive0: f0[j + 5], team: f0[j + 6], x1: f0[j + 1], z1: f0[j + 2], yaw1: f0[j + 3], hp1: f0[j + 4], alive1: f0[j + 5], has1: false });
    for (let j = 3; j + 6 < f1.length; j += 7) {
      const id = f1[j]; let o = A.get(id);
      if (!o) { o = { x0: f1[j + 1], z0: f1[j + 2], yaw0: f1[j + 3], hp0: f1[j + 4], alive0: f1[j + 5], team: f1[j + 6] }; A.set(id, o); }
      o.x1 = f1[j + 1]; o.z1 = f1[j + 2]; o.yaw1 = f1[j + 3]; o.hp1 = f1[j + 4]; o.alive1 = f1[j + 5]; o.has1 = true;
    }
    const roster = rec.roster || []; const showNames = W >= 520 && roster.length <= 16;
    const _lblRects = [];
    const _lblFits = (x, y, w, h) => {
      const rc = { l: x - w / 2 - 2, r: x + w / 2 + 2, t: y - h - 2, b: y + 2 };
      for (const q of _lblRects) if (rc.l < q.r && rc.r > q.l && rc.t < q.b && rc.b > q.t) return false;
      _lblRects.push(rc); return true;
    };
    const _ents = [...A.entries()].sort((p, q) => ((roster[q[0]] && roster[q[0]].p) ? 1 : 0) - ((roster[p[0]] && roster[p[0]].p) ? 1 : 0));
    for (const [id, o] of _ents) {
      const info = roster[id]; if (!info) continue;
      const isP = !!info.p;
      const alive = isP ? (!!o.alive0 || (o.has1 && !!o.alive1)) : (!!o.alive0 && (o.has1 ? !!o.alive1 : true));
      const x = TX(o.x0 + (o.x1 - o.x0) * a), z = TZ(o.z0 + (o.z1 - o.z0) * a);
      if (!alive) {
        if (isP) { ctx.strokeStyle = 'rgba(255,210,120,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 4, z - 4); ctx.lineTo(x + 4, z + 4); ctx.moveTo(x + 4, z - 4); ctx.lineTo(x - 4, z + 4); ctx.stroke(); }
        continue;
      }
      let dyaw = o.yaw1 - o.yaw0; while (dyaw > Math.PI) dyaw -= TAU; while (dyaw < -Math.PI) dyaw += TAU;
      const yaw = o.yaw0 + dyaw * a, hp = o.hp0 + (o.hp1 - o.hp0) * a;
      const team = o.team;
      let col = team === 1 ? '#ff5560' : team === 2 ? '#ffb14a' : '#3ad7ff';
      if (isP) col = '#ffe27a';
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rad = isP ? 5.4 : 4.3;
      ctx.strokeStyle = col; ctx.globalAlpha = isP ? 1 : 0.85; ctx.lineWidth = isP ? 2.4 : 1.7;
      ctx.beginPath(); ctx.moveTo(x + fx * rad, z + fz * rad); ctx.lineTo(x + fx * (rad + 8), z + fz * (rad + 8)); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(x, z, rad + 2.2, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, z, rad, 0, TAU); ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = '#061018'; ctx.lineWidth = 1.4; ctx.stroke();
      if (isP) { ctx.beginPath(); ctx.arc(x, z, rad + 4, 0, TAU); ctx.strokeStyle = 'rgba(255,210,110,.9)'; ctx.lineWidth = 1.4; ctx.stroke(); }
      if (hp < 99) {
        const bw = 16, bx = x - bw / 2, by = z - rad - 9;
        ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
        ctx.fillStyle = hp > 55 ? '#5df59a' : hp > 25 ? '#ffc46b' : '#ff5560'; ctx.fillRect(bx, by, bw * clamp(hp / 100, 0, 1), 2.2);
      }
      if (showNames || isP) {
        ctx.font = (isP ? 'bold ' : '') + (isP ? '10px' : '9px') + ' system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        const nm = isP ? ('你 · ' + (info.n || '')) : (info.n || '');
        const ty = z - (hp < 99 ? 14 : 10), tw = ctx.measureText(nm).width;
        // 第 10 批：标签避让（玩家优先，重叠的队友/敌人名字自动隐藏，避免小屏糊成一团）
        if (isP || _lblFits(x, ty, tw, isP ? 10 : 9)) {
          ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(3,7,10,.85)'; ctx.strokeText(nm, x, ty);
          ctx.fillStyle = isP ? '#ffe7b0' : (team === 0 ? '#c2eeff' : team === 1 ? '#ffc2c6' : '#ffe0b8'); ctx.fillText(nm, x, ty);
        }
      }
    }
    // ---------- 结束标记 ----------
    if (r.t >= r.dur - 0.05) {
      const msg = '回放结束 · ' + (rec.title || '') + ' · ' + (rec.scoreText || '');
      ctx.font = 'bold 13px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = Math.min(W - 24, ctx.measureText(msg).width + 24);
      ctx.fillStyle = 'rgba(4,9,13,.82)'; ctx.fillRect(W / 2 - tw / 2, H - 46, tw, 26);
      ctx.strokeStyle = 'rgba(255,196,107,.5)'; ctx.lineWidth = 1; ctx.strokeRect(W / 2 - tw / 2 + .5, H - 45.5, tw - 1, 25);
      ctx.fillStyle = '#ffd99a'; ctx.fillText(msg, W / 2, H - 32);
    }
    // ---------- 顶部比分 / 时钟 / 进度条 / 播报 ----------
    const sa = Math.round(f0[1] + (f1[1] - f0[1]) * a), sb = Math.round(f0[2] + (f1[2] - f0[2]) * a);
    this.setText('rpScoreA', String(sa)); this.setText('rpScoreB', String(sb));
    const _p2 = n => String(n).padStart(2, '0');
    const fmtRel = se => { se = Math.max(0, se); return Math.floor(se / 60) + ':' + _p2(Math.floor(se % 60)); };
    this.setText('rpClock', fmtRel(r.t) + ' / ' + fmtRel(r.dur));
    const seek = this.$('rpSeek');
    if (seek && !r.seeking) { const sv = Math.round(clamp(r.t / r.dur, 0, 1) * 1000); if (+seek.value !== sv) seek.value = sv; }
    const evs = rec.events || []; let cnt = 0;
    for (const ev of evs) if (ev.t <= tAbs + 0.02) cnt++;
    if (cnt !== r.feedN) {
      r.feedN = cnt;
      const feed = this.$('rpFeed');
      if (feed) {
        const list = evs.slice(Math.max(0, cnt - 12), cnt);
        feed.innerHTML = list.length ? list.map(ev => {
          const kin = roster[ev.ki] || {}, vin = roster[ev.vi] || {};
          const wn = (WMAP[ev.w] && WMAP[ev.w].name) || ev.w || '击杀';
          const cls = kin.p ? ' me' : (vin.p ? ' foe' : '');
          return `<div class="rpli${cls}"><em>${fmtRel(ev.t - r.start)}</em><b>${escapeHtml(kin.n || '？')}</b> 击杀 <b>${escapeHtml(vin.n || '？')}</b>${ev.h ? ' · 爆头' : ''} <span>· ${escapeHtml(wn)}</span></div>`;
        }).join('') : '<div class="rpli"><em>—</em>暂无击杀事件</div>';
        feed.scrollTop = feed.scrollHeight;
      }
    }
  },

  /* ============================ 第 56 批：枪械改装（独立板块） ============================ */
  openGunsmith(widArg) {
    const S = G.S; S.gunsmith = (S.gunsmith && typeof S.gunsmith === 'object' && !Array.isArray(S.gunsmith)) ? S.gunsmith : {};
    // 第 103 批：同槽位重渲染时保留改装列表 / 皮肤网格的原滚动位置，避免选完配件跳回顶部
    const _mbPrev = this.$('modalBody');
    const _prevGsKey = this._gsRenderedKey || '';
    const _prevOptEl = _mbPrev && _mbPrev.querySelector ? _mbPrev.querySelector('.gsOptList') : null;
    const _prevSkEl = _mbPrev && _mbPrev.querySelector ? _mbPrev.querySelector('.gsSkGrid') : null;
    const _prevOptTop = _prevOptEl ? _prevOptEl.scrollTop : 0;
    const _prevSkTop = _prevSkEl ? _prevSkEl.scrollTop : 0;
    // 第 91 批：删除「选择枪械」板块 —— 默认固定改装当前背包装备的主武器（无效或近战回退 m4a1），要换枪请去「背包」更换主武器
    // 第 103 批：背包每把枪下方的「🔧 改装」按钮直通本界面（可指定该枪，不提供额外选枪列表）；关闭后返回原背包
    const p0 = S.loadout && S.loadout.primary;
    const req = (typeof widArg === 'string' && WMAP[widArg]) ? widArg : null;
    const wid = req || ((p0 && WMAP[p0] && !WMAP[p0].melee) ? p0 : 'm4a1');
    this.gsWid = wid; this.skinWid = wid;
    const w = WMAP[wid];
    const cfg = G.gunsmithFor(wid) || G.normGunsmith(null);
    const atts = G.gunsmithAtts(wid) || [];
    const before = w;
    const after = (!w.melee && G.attWdef(wid, atts, cfg.optic)) || before;
    const slotName = (sl, id) => sl === 'optic' ? ((OPTICS[id] && OPTICS[id].name) || '机瞄') : ((sl === 'skillB' || sl === 'skillG' || sl === 'skillR') ? (((G.GS_SKILLS[sl] || []).find(x => x.id === id) || {}).name || '未装备') : ((G.GS_ATTS[id] && G.GS_ATTS[id].name) || '原厂'));
    // 属性对比（保持原样）
    const statCell = (label, a, b, betterLow, unit, digits) => {
      const fmt = v => (digits != null ? Number(v).toFixed(digits) : Math.round(v)) + (unit || '');
      let delta = '', cls = '';
      if (Math.abs(b - a) > 1e-6) {
        const pct = Math.round((b - a) / Math.max(1e-6, Math.abs(a)) * 100);
        const good = betterLow ? (b < a) : (b > a);
        cls = good ? '' : ' class="down"';
        delta = `<i${cls}>${pct > 0 ? '+' : ''}${pct}%</i>`;
      }
      return `<div class="gsStat">${label} · 原厂 ${fmt(a)}<b>${fmt(b)}${delta}</b></div>`;
    };
    const statsHtml = `<div class="gsStats">
      ${statCell('伤害', before.dmg, after.dmg, false, before.pellets ? '×' + before.pellets : '', 0)}
      ${statCell('弹匣', before.mag, after.mag, false, ' 发', 0)}
      ${statCell('后坐力', before.recoil, after.recoil, true, '', 2)}
      ${statCell('散布', before.spread, after.spread, true, '', 2)}
      ${statCell('换弹', before.reload, after.reload, true, 's', 2)}
      ${statCell('开镜', before.ads, after.ads, true, 's', 2)}
      <div class="gsStat">瞄准镜 · 当前倍率<b>${after.opticName || '机瞄'} ×${Number(after.zoom || 1).toFixed(2)}</b></div>
    </div>`;
    // 第 91 批 + 皮肤合并：左栏沿用「上方分类标签 → 下方列表选择」交互：
    //   分类 = 六大配件类型（瞄准镜/枪口/枪管/握把/弹夹/枪托）+ 第 7 类「🎨 枪械皮肤」（皮肤板块并入枪械改装，不再提供选枪板块）
    const slots = G.GS_SLOTS, skillGroups = G.GS_SKILL_GROUPS || [];
    const isSkillSlotId = id => skillGroups.some(g => g.id === id);
    // 第 142 批：新增末尾分类「🛠 连杀技能」（跨武器通用，按配装组保存；近战武器也保留该分类）
    if (w.melee && this.gsSlot !== 'streaks') this.gsSlot = 'skins';   // 近战武器只保留皮肤分类（以及连杀技能分类），不显示配件 / 技能属性对比
    if (!this.gsSlot || (this.gsSlot !== 'skins' && this.gsSlot !== 'streaks' && !isSkillSlotId(this.gsSlot) && !slots.some(sl => sl.id === this.gsSlot))) this.gsSlot = slots[0].id;
    const _newGsKey = wid + '|' + this.gsSlot + '|' + (this.gsSlot === 'skins' ? (this.skinTag || '全部') : '');
    const _sameGsView = _prevGsKey === _newGsKey;
    const isStreakTab = this.gsSlot === 'streaks';
    const isSkinTab = this.gsSlot === 'skins';
    const isSkillTab = !isSkinTab && !isStreakTab && isSkillSlotId(this.gsSlot);
    const curSlot = (isSkinTab || isStreakTab) ? null : (isSkillTab ? (skillGroups.find(g => g.id === this.gsSlot) || skillGroups[0]) : (slots.find(sl => sl.id === this.gsSlot) || slots[0]));
    const curVal = curSlot ? (isSkillTab ? (cfg[curSlot.id] || '') : (curSlot.id === 'optic' ? cfg.optic : cfg[curSlot.id])) : '';
    const eq = (S.skins && S.skins[wid]) || null;
    const eqSk = (eq && G.GUN_SKIN_MAP[eq]) ? G.GUN_SKIN_MAP[eq] : null;
    const skinStateTxt = eqSk ? (eqSk.name + '（' + eqSk.tag + ' · ' + eqSk.rarity + (eqSk.anime ? ' · ✦ 二次元' : '') + (eqSk.dyn ? ' · ⚡ 动态' : '') + '）') : '原厂涂装（未装备）';
    const _selStreaks = G.equippedStreaks ? G.equippedStreaks(S) : G.defaultStreaks();
    const _selStreakN = _selStreaks.length;
    const _streakCatN = (G.STREAK_CATS || []).length;
    const slotTabs = `<div class="catTabs gsSlotTabs">${slots.map(sl => {
      const sel = sl.id === 'optic' ? cfg.optic : cfg[sl.id];
      return `<button class="catTab gsSlotTab${curSlot && curSlot.id === sl.id ? ' on' : ''}" data-act="gsSlot" data-val="${sl.id}" title="${sl.icon} ${sl.name} · 当前：${escapeHtml(slotName(sl.id, sel))}">${sl.icon} ${sl.name}<i>${escapeHtml(slotName(sl.id, sel))}</i></button>`;
    }).join('')}${skillGroups.map(sg => {
      const sel = cfg[sg.id] || '';
      return `<button class="catTab gsSlotTab gsSkillTab ${sg.cls}${this.gsSlot === sg.id ? ' on' : ''}" data-act="gsSlot" data-val="${sg.id}" title="${sg.icon} ${sg.name} · 当前：${escapeHtml(slotName(sg.id, sel))}">${sg.icon} ${sg.name}<i>${escapeHtml(slotName(sg.id, sel))}</i></button>`;
    }).join('')}<button class="catTab gsSlotTab gsSkinTab${isSkinTab ? ' on' : ''}" data-act="gsSlot" data-val="skins" title="🎨 枪械皮肤 · 当前：${escapeHtml(eqSk ? eqSk.name : '原厂')}">🎨 枪械皮肤<i>${escapeHtml(eqSk ? eqSk.name : '原厂')}</i></button><button class="catTab gsSlotTab gsStreakTab${isStreakTab ? ' on' : ''}" data-act="gsSlot" data-val="streaks" title="🛠 连杀技能 · 当前：每类已选 1 种，共 ${_selStreakN} / ${_streakCatN} 类">🛠 连杀技能<i>${_selStreakN}/${_streakCatN}</i></button></div>`;
    const summary = atts.length ? atts.map(id => (G.GS_ATTS[id] || {}).short).filter(Boolean).join(' · ') : '原厂无配件';
    const skillSummary = skillGroups.map(g => { const nm = slotName(g.id, cfg[g.id]); return nm === '未装备' ? null : nm; }).filter(Boolean).join(' · ');
    let leftHtml = '';
    if (isStreakTab) {
      // 第 155 批：最后一个分类「🛠 连杀技能」—— 按连杀数分类，每一类只能选 1 种（按配装组保存）
      const selIds = G.equippedStreaks(S);
      const streakList = (G.STREAK_CATS || []).map(cat => {
        const cards = cat.ids.map(id => {
          const sk = STREAKS.find(x => x.id === id); if (!sk) return '';
          const on = selIds.indexOf(sk.id) >= 0;
          return `<button class="catTab gsOptBtn gsStreakOpt${on ? ' on' : ''}" data-act="gsStreakToggle" data-val="${sk.id}" data-kills="${sk.kills}" title="${escapeHtml(sk.name)} · ${sk.kills} 连杀解锁 · 按 ${sk.key} 使用 · 同类只能选 1 种"><b>${sk.icon} ${escapeHtml(sk.name)}${on ? ' ✓' : ''}</b><i>${sk.kills} 连杀 · ${sk.key} 键 · ${escapeHtml(sk.desc || '')}</i></button>`;
        }).join('');
        return `<div class="secTitle gsSecTitle" style="margin-top:6px">${cat.kills} 连杀类 · 只能选 1 种（按 ${cat.key}）<span class="gsHint">点卡片切换本类选择</span></div><div class="gsGuns gsOptList" data-gsslot="streaks" data-kills="${cat.kills}">${cards}</div>`;
      }).join('');
      leftHtml = `
          <div class="gsColT">🛠 连杀技能 <i>当前配装组：${escapeHtml((S.loadout && S.loadout.name) || '当前')} · 已选 ${selIds.length} / ${_streakCatN} 类（每类只能选 1 种） · 点下面卡片切换</i></div>
          ${slotTabs}
          <div class="gsSkinOps"><span>每类连杀技能只能选 <b>1 种</b> · 已选 <b>${selIds.length} / ${_streakCatN} 类</b> · 3 连杀二选一 / 5 连杀二选一 / 7 连杀二选一</span><button class="btn ghost" data-act="gsStreakAll">↺ 恢复默认</button></div>
          <div class="secTitle gsSecTitle" style="margin-top:6px">🛠 连杀技能 · 已选 ${selIds.length} 类<span class="gsHint">同类卡片互斥，点选即替换</span></div>
          ${streakList}
          <div class="miniNote" style="margin-top:6px">每一类连杀技能（3 / 5 / 7 / 9 / 11 / 13 / 15 / 17 连杀）同时只能选 1 种：3 连杀在无人侦察机 / 反侦察机中二选一，5 连杀在哨戒机枪 / 重型喷火器二选一，7 连杀在空中直升机 / 天基激光炮二选一；点同类另一张卡片会自动替换并写入存档，选择按配装组（突击组 / 爆破组 / 狙击组 / 火力组）分别保存，切换配装组后生效；对局内达到对应连杀数就绪后按 F1 / F2 / F3（触屏点按钮）释放。人机连杀不受影响，仍从随机池抽取。</div>`;
    } else if (isSkinTab) {
      const tags = G.SKIN_TAGS || ['全部'];
      const tag = (this.skinTag && tags.indexOf(this.skinTag) >= 0) ? this.skinTag : '全部';
      const tagHit = (sk, t) => t === '全部' || (t === '动态' ? !!sk.dyn : sk.tag === t);
      const list = G.GUN_SKINS.filter(sk => tagHit(sk, tag));
      const _dynN = G.GUN_SKINS.filter(x => x.dyn).length, _staN = G.GUN_SKINS.length - _dynN;
      const _unlockedSk = G.GUN_SKINS.filter(x => G.skinUnlocked(x.id, S)).length;
      leftHtml = `
          <div class="gsColT">🎨 枪械皮肤 <i>当前枪械：${escapeHtml(w.name)} · ${eqSk ? '已装备：' + escapeHtml(eqSk.name) : '当前：原厂涂装'} · 点下面皮肤卡片立即装备</i></div>
          ${slotTabs}
          <div class="gsSkinOps"><span>共 ${G.GUN_SKINS.length} 款 · 已解锁 <b>${_unlockedSk} / ${G.GUN_SKINS.length}</b> · ⚡ 动态 ${_dynN} 款 · 静态 ${_staN} 款</span><button class="btn ghost" data-act="randomSkin" data-val="${wid}">🎲 随机装备</button><button class="btn ghost" data-act="unequipSkin" data-val="${wid}">↺ 恢复原厂</button></div>
          <div class="catTabs">${tags.map(t => `<button class="catTab${tag === t ? ' on' : ''}" data-act="skinTag" data-val="${t}">${t === '二次元' ? '✦ ' : ''}${t}<i>${t === '全部' ? G.GUN_SKINS.length : G.GUN_SKINS.filter(x => tagHit(x, t)).length}</i></button>`).join('')}</div>
          <div class="secTitle gsSecTitle" style="margin-top:6px">🎨 ${escapeHtml(w.name)} · 当前：${escapeHtml(eqSk ? eqSk.name : '原厂涂装')}<span class="gsHint">点下面选择皮肤</span></div>
          <div class="skGrid gsSkGrid">${list.map(sk => { const _lk = !G.skinUnlocked(sk.id, S); return `<div class="skCard${eq === sk.id ? ' on' : ''}${sk.anime ? ' anime' : ''}${sk.dyn ? ' dyn' : ''}${_lk ? ' lock' : ''}" data-act="equipSkin" data-val="${sk.id}" data-wid="${wid}" title="${_lk ? '🔒 未解锁：' + G.skinUnlockText(sk) + '（军需箱 / 抽奖 / 赛季通行证 / 设置隐藏一键解锁也可获得）' : sk.name + ' · ' + sk.tag + ' · ' + sk.rarity + (sk.dyn ? ' · ⚡ 动态皮肤' : '')}">
            ${_lk ? `<i class="skLock">🔒 ${G.rankNameOf(G.skinUnlockRank(sk.idx))}</i>` : ''}<canvas class="skCv" width="48" height="48" data-sk="${sk.id}"></canvas>
            ${sk.dyn ? '<i class="skDynTag">⚡ 动态</i>' : (sk.anime ? '<i class="skAnTag">✦ 二次元</i>' : '')}
            <b>${sk.name}${eq === sk.id ? ' ✓' : ''}</b><span>${sk.tag} · ${sk.rarity}${sk.dyn ? ' · 动态' : ''}</span></div>`; }).join('')}</div>
          <div class="miniNote" style="margin-top:6px">共 ${G.GUN_SKINS.length} 款像素皮肤（已解锁 <b style="color:#ffd24a">${_unlockedSk} / ${G.GUN_SKINS.length}</b>）：初始开放 4 款基础迷彩，其余随军衔晋升解锁，也可通过军需箱 / 抽奖 / 赛季通行证获得；设置隐藏「一键解锁」可全部开放（含二次元动漫 ${G.GUN_SKINS.filter(x => x.anime).length} 款）。装备后第一人称、第三人称角色持枪、战场掉落武器同步生效；对局中的其他角色每局随机使用皮肤。</div>`;
    } else if (isSkillTab) {
      // 第 111 批：三种颜色技能分类（蓝 / 绿 / 红），每种颜色每把枪只能装备 1 个
      const sg = curSlot, list = (G.GS_SKILLS[this.gsSlot] || []);
      const onSk = list.find(sk => sk.id === curVal);
      const optList = `<div class="gsGuns gsOptList" data-gsslot="${sg.id}">
        <button class="catTab gsOptBtn gsSkillNone${!curVal ? ' on' : ''}" data-act="gsPick" data-slot="${sg.id}" data-val=""><b>不装备（卸下）${!curVal ? ' ✓' : ''}</b><i>不启用该颜色技能</i></button>
        ${list.map(sk => { const on = curVal === sk.id; return `<button class="catTab gsOptBtn gsSkillOpt ${sg.cls}${on ? ' on' : ''}" data-act="gsPick" data-slot="${sg.id}" data-val="${sk.id}"><b>${sk.icon || ''} ${escapeHtml(sk.name)}${on ? ' ✓' : ''}</b><i>${escapeHtml(sk.desc || '')}</i></button>`; }).join('')}
      </div>`;
      leftHtml = `
          <div class="gsColT">${sg.icon} ${sg.name} <i>当前枪械：${escapeHtml(w.name)} · 每种颜色技能只能装备 1 个（蓝 / 绿 / 红各 1 个，共 3 个）</i></div>
          ${slotTabs}
          <div class="secTitle gsSecTitle" style="margin-top:8px">${sg.icon} ${sg.name} · 当前：${escapeHtml(onSk ? onSk.name : '未装备')}<span class="gsHint">点下面选择技能</span></div>
          ${optList}
          ${statsHtml}`;
    } else {
      const opts = G.gsOptions(w, curSlot.id);
      const optList = `<div class="gsGuns gsOptList" data-gsslot="${curSlot.id}">${opts.map(id => {
        const o = curSlot.id === 'optic' ? OPTICS[id] : G.GS_ATTS[id];
        if (!o) return '';
        const on = curVal === id;
        return `<button class="catTab gsOptBtn${on ? ' on' : ''}" data-act="gsPick" data-slot="${curSlot.id}" data-val="${id}"><b>${escapeHtml(o.name)}${on ? ' ✓' : ''}</b><i>${escapeHtml(o.desc || '')}</i></button>`;
      }).join('')}</div>`;
      leftHtml = `
          <div class="gsColT">🔧 配件改装 <i>当前枪械：${escapeHtml(w.name)} · 点上方配件类型，再选下方配件；皮肤在「🎨 枪械皮肤」分类</i></div>
          ${slotTabs}
          <div class="secTitle gsSecTitle" style="margin-top:8px">${curSlot.icon} ${curSlot.name} · 当前：${escapeHtml(slotName(curSlot.id, curVal))}<span class="gsHint">点下面选择配件</span></div>
          ${optList}
          ${statsHtml}`;
    }
    const _selStreakNames = STREAKS.filter(sk => _selStreaks.indexOf(sk.id) >= 0).map(sk => sk.name).join(' / ');
    const rightHeadSpan = isStreakTab
      ? `<span>已选连杀技能（每类 1 种）：${escapeHtml(_selStreakNames || '无')} · 按配装组保存 · 进入战斗达到连杀数自动就绪</span>`
      : (isSkinTab
        ? `<span>当前皮肤：${escapeHtml(skinStateTxt)} · 左栏点选皮肤卡片立即生效（右侧 360° 预览仅展示枪械模型与配件）</span>`
        : `<span>当前方案：${escapeHtml(summary)} · 瞄具：${escapeHtml(OPTICS[cfg.optic] ? OPTICS[cfg.optic].name : '机瞄')} · 技能：${escapeHtml(skillSummary || '未装备')}</span>`);
    const headOps = (isSkinTab || isStreakTab) ? '' : `<div class="gsHeadOps"><button class="btn ghost" data-act="gsRandom">🎲 随机改装</button><button class="btn ghost" data-act="gsReset">↺ 恢复原厂</button></div>`;
    const rightTip = isStreakTab
      ? `🛠 <b>连杀技能</b>：左栏「🛠 连杀技能」按连杀数分为 8 类，每一类只能选 1 种（3 连杀：无人侦察机 / 反侦察机；5 连杀：哨戒机枪 / 重型喷火器；7 连杀：空中直升机 / 天基激光炮；9 连杀起各 1 种）；点同类另一张卡片立即替换并写入存档，达到对应连杀数后自动就绪；按配装组分别保存。`
      : (isSkinTab
        ? `🎨 <b>枪械皮肤</b>：在左侧筛选标签并点选皮肤卡片即可立即装备 / 更换，配置写入存档，进入战斗后第一人称、第三人称持枪与掉落武器同步生效；未解锁皮肤可通过军衔晋升 / 军需箱 / 抽奖 / 赛季通行证获得。`
        : (isSkillTab
          ? `✨ <b>技能改装</b>：左栏蓝色 / 绿色 / 红色三个技能分类，每个分类可以装备对应颜色技能 1 个（每把枪独立保存）；点选技能卡片立即生效并写入存档，进入战斗 / 切枪 / 复活后自动生效。`
          : `🔧 <b>配件选择</b>：左栏点选配件类型（瞄准镜 / 枪口 / 枪管 / 握把 / 弹夹 / 枪托），下方列表点选具体配件立即生效，右侧 360° 模型预览同步更新；左栏顶部还有「🎨 枪械皮肤」、蓝 / 绿 / 红三个技能分类，以及最后的「🛠 连杀技能」分类（自行启用 / 停用连杀奖励）。`));
    // 横向长条弹窗：左栏 = 配件 / 皮肤分类（标签 + 列表 + 属性对比）；右栏 = 模型预览保持不动 + 枪械信息/随机/恢复原厂
    const body = `
      <div class="gsWrapH">
        <div class="gsColL">
          ${leftHtml}
        </div>
        <div class="gsColR">
          <div class="gsColT">🎯 模型预览 <i>360° 旋转查看</i></div>
          <div class="gsPvWrap" id="gsPvWrap">
            <canvas id="gsPv" width="640" height="340"></canvas>
            <div class="gsPvTip">🖱 按住拖动 / 手指滑动 360° 旋转预览 · 双指或按钮可复位</div>
            <div class="gsPvYaw" id="gsPvYaw">0°</div>
            <div class="gsPvOps"><button data-act="gsSpin" data-val="-45">⟲ 45°</button><button data-act="gsSpin" data-val="45">⟳ 45°</button><button data-act="gsSpinReset">归位</button><button data-act="gsSpinAuto" id="gsSpinAutoBtn">⏸ 自动旋转</button></div>
          </div>
          <div class="gsHead" style="margin-top:8px">
            <div><b>🔧 ${escapeHtml(w.name)}</b><span>${w.en ? escapeHtml(w.en) + ' · ' : ''}${escapeHtml(w.cls)} · ${escapeHtml(w.desc || '')}</span>${rightHeadSpan}</div>
            ${headOps}
          </div>
          <div class="gsAttTip">${rightTip}</div>
        </div>
      </div>
      <div class="miniNote" style="margin-top:10px">🔧 <b style="color:var(--or2)">枪械改装（已并入背包 · 配件 + 皮肤合并）</b> —— 当前枪械六大槽位自由搭配：<b>瞄准镜 / 枪口 / 枪管 / 握把 / 弹夹 / 枪托</b>，并在同一界面的第 7 个分类「<b style="color:var(--or2)">🎨 枪械皮肤</b>」为每把枪单独选择皮肤，另有 <b style="color:#4da3ff">蓝</b> / <b style="color:#4fd67a">绿</b> / <b style="color:#ff5a5a">红</b> 三个技能分类（每色可装备 1 个技能），最后一个分类「<b style="color:var(--or2)">🛠 连杀技能</b>」可自行启用 / 停用每一种连杀奖励（5 连杀重型喷火器、7 连杀天基激光炮等，按配装组保存）；配件与皮肤加成立即写入存档、<b>下次进入战斗 / 复活换组时生效</b>。军备竞赛统一规则下自动停用全部改装，其他角色每局仍随机配枪、配件与瞄具。背包每把武器下方的「🔧 改装」按钮都会直接打开本界面；关闭改装界面会自动回到原背包界面和原浏览位置。<br>提示：高倍瞄准镜（3x / 5x / 6x / 高倍狙击镜 / ACOG）采用真实镜筒、物镜喇叭口、目镜、调节塔与双镜环支架模型；安装消音器 / 补偿器 / 长枪管 / 扩容弹夹 / 战术枪托后，枪械模型外观同步变化。切枪、掉落武器与阵亡后恢复自有武器时都保留这里的配件与皮肤配置。</div>`;
    const _fromBag = !!this._gsReturnToLoadout;
    const _gsSub = `${w.name} · 配件改装 + 枪械皮肤合并 · 360° 模型预览 · 配置永久保存${_fromBag ? ' · 关闭后返回背包' : ''}`;
    this.openModal('枪械改装 · 军械工坊', _gsSub, body, [{ label: _fromBag ? '← 返回背包' : '完成', fn: () => this.closeModal() }]);
    const _gsb = document.querySelector('#modal .modalBox'); if (_gsb) _gsb.classList.add('wideGs');
    // 合并后的皮肤分类同样绘制像素皮肤缩略图（与旧独立皮肤面板一致）
    const _mb = this.$('modalBody');
    if (_mb && _mb.querySelectorAll) _mb.querySelectorAll('canvas.skCv').forEach(cv => {
      try { const ctx = cv.getContext('2d'); const sk = G.GUN_SKIN_MAP[cv.getAttribute('data-sk')]; if (!sk) return; ctx.clearRect(0, 0, cv.width, cv.height); G.skinPaint(ctx, sk, cv.width); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.strokeRect(0.5, 0.5, cv.width - 1, cv.height - 1); } catch (e) {}
    });
    // 第 103 批：同槽位 / 同筛选重渲染后恢复列表滚动位置；跨槽位切换时从顶部开始
    const _newOptEl = _mb && _mb.querySelector ? _mb.querySelector('.gsOptList') : null;
    if (_newOptEl) _newOptEl.scrollTop = _sameGsView ? _prevOptTop : 0;
    const _newSkEl = _mb && _mb.querySelector ? _mb.querySelector('.gsSkGrid') : null;
    if (_newSkEl) _newSkEl.scrollTop = _sameGsView ? _prevSkTop : 0;
    this._gsRenderedKey = _newGsKey;
    this._initGsPreview(wid, cfg, atts);
  },
  /* 第 63 批：横向配件条绑定（恢复滚动位置 / 首次打开自动定位已选配件 / 箭头可用状态） */
  _bindGsStrips(prev) {
    document.querySelectorAll('#modalBody .gsChips[data-gsstrip]').forEach(strip => {
      const slot = strip.dataset.gsstrip, bar = strip.parentElement;
      const l = bar && bar.querySelector('.gsArrowL'), r = bar && bar.querySelector('.gsArrowR');
      const upd = () => {
        const max = Math.max(0, strip.scrollWidth - strip.clientWidth);
        if (l) l.classList.toggle('off', strip.scrollLeft <= 2);
        if (r) r.classList.toggle('off', strip.scrollLeft >= max - 2);
      };
      strip.addEventListener('scroll', upd, { passive: true });
      if (prev && prev[slot] != null) {
        strip.scrollLeft = clamp(prev[slot], 0, Math.max(0, strip.scrollWidth - strip.clientWidth));
      } else {
        const on = strip.querySelector('.chip.on');
        if (on) {
          const sr = strip.getBoundingClientRect(), cr = on.getBoundingClientRect();
          if (sr.width && (cr.left < sr.left - 1 || cr.right > sr.right + 1)) strip.scrollLeft = Math.max(0, strip.scrollLeft + (cr.left - sr.left) - 8);
        }
      }
      upd();
    });
  },
  /* ============================ 第 59 批：枪械改装 360° 模型预览 ============================ */
  disposeGsPreview() {
    const pv = this._gsPv; if (!pv) return;
    this._gsPv = null; pv.disposed = true;
    if (pv.raf) { try { cancelAnimationFrame(pv.raf); } catch (e) {} }
    if (pv.canvas && pv.handlers) { for (const k of ['down', 'move', 'up']) { try { pv.canvas.removeEventListener('pointer' + k, pv.handlers[k]); } catch (e) {} } }
    try { pv.renderer.dispose(); if (pv.renderer.forceContextLoss) pv.renderer.forceContextLoss(); } catch (e) {}
  },
  _initGsPreview(wid, cfg, atts) {
    this.disposeGsPreview();
    const cv = document.getElementById('gsPv'); if (!cv || typeof THREE === 'undefined' || !G.buildGun) return;
    if (WMAP[wid] && WMAP[wid].melee) { const _tip = cv.parentElement && cv.parentElement.querySelector('.gsPvTip'); if (_tip) _tip.textContent = '近战武器暂无 3D 模型预览；皮肤与配件配置仍会正常保存'; return; }
    let renderer = null;
    try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { renderer = null; }
    if (!renderer) { const tip = cv.parentElement && cv.parentElement.querySelector('.gsPvTip'); if (tip) tip.textContent = '当前设备不支持 WebGL 模型预览'; return; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(640, 340, false);
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xe6f4ff, 0x243242, 1.25));
    const dl1 = new THREE.DirectionalLight(0xffffff, 1.15); dl1.position.set(3, 5, 4); scene.add(dl1);
    const dl2 = new THREE.DirectionalLight(0x86c8ff, 0.75); dl2.position.set(-4, 2, -3); scene.add(dl2);
    const dl3 = new THREE.DirectionalLight(0xffc46b, 0.45); dl3.position.set(0, -2, 3); scene.add(dl3);
    const camera = new THREE.PerspectiveCamera(32, 640 / 340, 0.02, 80);
    const pivot = new THREE.Group(); scene.add(pivot);
    let gun = null;
    try { gun = G.buildGun(wid, G.equippedGunSkin ? G.equippedGunSkin(wid) : null, cfg.optic, atts); } catch (e) { gun = null; }
    if (!gun) { const tip = cv.parentElement && cv.parentElement.querySelector('.gsPvTip'); if (tip) tip.textContent = '模型加载失败，请切换枪械重试'; try { renderer.dispose(); } catch (e) {} return; }
    pivot.add(gun);
    const box = new THREE.Box3().setFromObject(gun);
    const ctr = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    gun.position.sub(ctr);
    const maxDim = Math.max(sz.x, sz.y, sz.z, 0.4);
    const dist = (maxDim / 2) / Math.tan(16 * Math.PI / 180) * 1.02;
    camera.position.set(0, maxDim * 0.06, dist); camera.lookAt(0, 0, 0);
    pivot.rotation.x = 0.14;
    const pv = { renderer, scene, camera, pivot, gun, yaw: 0.55, pitch: 0, auto: true, raf: 0, disposed: false, canvas: cv, drag: null,
      lastDeg: -999, yEl: document.getElementById('gsPvYaw'), btn: document.getElementById('gsSpinAutoBtn') };
    this._gsPv = pv;
    const down = (e) => { pv.drag = { x: e.clientX, y: e.clientY }; pv.auto = false; if (pv.btn) pv.btn.textContent = '▶ 自动旋转'; if (cv.parentElement) cv.parentElement.classList.add('drag'); try { cv.setPointerCapture(e.pointerId); } catch (err) {} };
    const move = (e) => { if (!pv.drag) return; const dx = e.clientX - pv.drag.x, dy = e.clientY - pv.drag.y; pv.drag.x = e.clientX; pv.drag.y = e.clientY; pv.yaw += dx * 0.012; pv.pitch = clamp(pv.pitch + dy * 0.008, -0.95, 0.95); };
    const up = () => { pv.drag = null; if (cv.parentElement) cv.parentElement.classList.remove('drag'); };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', up);
    pv.handlers = { down, move, up };
    const loop = () => {
      if (pv.disposed) return;
      if (!cv.isConnected) { this.disposeGsPreview(); return; }
      if (pv.auto && !pv.drag) pv.yaw += 0.0075;
      pv.pivot.rotation.y = pv.yaw; pv.pivot.rotation.x = 0.14 + pv.pitch;
      pv.renderer.render(pv.scene, pv.camera);
      const deg = Math.round((((pv.yaw * 180 / Math.PI) % 360) + 360) % 360);
      if (deg !== pv.lastDeg && pv.yEl) { pv.lastDeg = deg; pv.yEl.textContent = '朝向 ' + deg + '°'; }
      pv.raf = requestAnimationFrame(loop);
    };
    pv.raf = requestAnimationFrame(loop);
  },

  /* ============================ 背包 ============================ */
  openLoadout() {
    const S = G.S, lo = S.loadout, rank = G.rankInfo().rank;
    const wcard = (w, act, on) => {
      const locked = !G.weaponUnlocked(w); const col = RARITY[w.rarity];
      const dps = (w.dmg * (w.pellets || 1) * (w.rpm / 60));
      const wt = G.weaponTrait ? G.weaponTrait(w) : null;
      const _gAtts = G.gunsmithAtts ? G.gunsmithAtts(w.id) : [];
      const _modTag = w.melee ? ' · 涂装' : (_gAtts.length ? ' · ' + _gAtts.length + ' 项配件' : ' · 原厂');
      return `<div class="wcard${on ? ' on' : ''}${locked ? ' lock' : ''}" data-act="${act}" data-val="${w.id}" style="border-left:3px solid ${col}">
        ${locked ? `<span class="lk">🔒 需要军衔「${G.rankNameOf(w.unlock)}」解锁</span>` : (S.unlockAll ? `<span class="lk" style="color:#ffd24a;border-color:rgba(255,210,74,.6)">🔓 一键解锁</span>` : (w.unlock > 1 && rank < w.unlock ? `<span class="lk" style="color:#ffd24a;border-color:rgba(255,210,74,.6)">🎫 赛季通行证提前解锁</span>` : ''))}
        <b style="color:${col}">${w.name}</b><span class="cs">${w.cls}${w.en ? ' · ' + w.en : ''}${w.feel ? ' · 手感 ' + G.botFeelPrefLabel(w.feel.pref) : ''} · ${({ common: '普通', rare: '稀有', epic: '史诗', legend: '传说' })[w.rarity]}</span>
        <div class="st"><span>伤害 ${w.dmg}${w.pellets ? '×' + w.pellets : ''}</span><span>射速 ${w.rpm}</span><span>弹匣 ${w.mag}</span><span>${w.melee ? '一刀致命' : '秒伤 ' + Math.round(dps)}</span></div>
        <div class="st" style="color:var(--dim)">${w.desc}</div>
        ${wt ? `<div class="st" style="color:#ffd24a">✦ 特性「${wt.name}」${wt.desc}</div>` : ''}
        <button class="wSkinBtn" data-act="openGunsmith" data-val="${w.id}" title="打开枪械改装（配件与枪械皮肤）· 关闭后自动返回背包">🔧 改装${_modTag}</button></div>`;
    };
    const prim = WEAPONS.filter(w => w.cls !== '手枪' && w.cls !== '近战');
    const sec = WEAPONS.filter(w => w.cls === '手枪');
    const mel = WEAPONS.filter(w => w.cls === '近战');
    const curMelee = (lo.melee && WMAP[lo.melee]) ? lo.melee : 'knife';
    // 第 112 批：移除「全部」；按配装组限定武器分类（突击/爆破/狙击/火力）
    const _groups = (Array.isArray(S.loadouts) && S.loadouts.length) ? S.loadouts : [lo];
    const _gIdx = Math.max(0, Math.min(_groups.length - 1, S.loadoutIdx | 0));
    const _gNames = ['突击组', '爆破组', '狙击组', '火力组'];
    const LOADOUT_GROUPS = [
      { name: '突击组', cats: ['突击步枪', '射手步枪', '手枪', '近战'] },
      { name: '爆破组', cats: ['冲锋枪', '霰弹枪', '火箭筒', '手枪', '近战'] },
      { name: '狙击组', cats: ['狙击枪', '射手步枪', '手枪', '近战'] },
      { name: '火力组', cats: ['轻机枪', '手枪', '近战'] }
    ];
    const CAT_DEFS = {
      '突击步枪': { name: '步枪', icon: '▮' }, '冲锋枪': { name: '冲锋枪', icon: '▯' }, '霰弹枪': { name: '霰弹', icon: '≋' },
      '狙击枪': { name: '狙击', icon: '⌖' }, '射手步枪': { name: '射手', icon: '➹' }, '轻机枪': { name: '机枪', icon: '▤' },
      '火箭筒': { name: '火箭筒', icon: '✹' }, '手枪': { name: '手枪', icon: '⌐' }, '近战': { name: '近战', icon: '†' }
    };
    const _allowed = ((LOADOUT_GROUPS[_gIdx] || LOADOUT_GROUPS[0]).cats || []).slice();
    let cat = this.loadoutCat;
    if (!cat || _allowed.indexOf(cat) < 0) { cat = _allowed[0]; this.loadoutCat = cat; }
    const catTabs = `<div class="catTabs">${_allowed.map(id => {
      const d = CAT_DEFS[id] || { name: id, icon: '▸' };
      const n = id === '手枪' ? sec.length : (id === '近战' ? mel.length : prim.filter(w => w.cls === id).length);
      return `<button class="catTab${cat === id ? ' on' : ''}" data-act="pickCat" data-val="${id}">${d.icon} ${d.name}<i>${n}</i></button>`;
    }).join('')}</div>`;
    let primHtml = '';
    if (cat === '近战') {
      primHtml = `<div class="catHead"><b>近战武器</b><span>${mel.length} 把 · 第三槽近战武器（按 3 切换）· 已装备 ${WMAP[curMelee].name}</span></div><div class="mGrid">${mel.map(w => wcard(w, 'pickMelee', curMelee === w.id)).join('')}</div>`;
    } else if (cat === '手枪') {
      primHtml = `<div class="catHead"><b>副武器 · 手枪</b><span>${sec.length} 把 · 已装备 ${WMAP[lo.secondary].name}</span></div><div class="mGrid">${sec.map(w => wcard(w, 'pickSecondary', lo.secondary === w.id)).join('')}</div>`;
    } else if (cat === '火箭筒') {
      const list = prim.filter(w => w.cls === '火箭筒');
      const curR = (lo.rocket && WMAP[lo.rocket] && WMAP[lo.rocket].cls === '火箭筒') ? lo.rocket : '';
      primHtml = `<div class="catHead"><b>5 号键 · 火箭筒（独立槽位）</b><span>${list.length} 把 · 与 1 号键主武器同时装备，局内按 5 自由切换 · 已装备 ${curR ? '✓ ' + WMAP[curR].name : '—'}</span></div><div class="mGrid">${list.map(w => wcard(w, 'pickRocket', curR === w.id)).join('')}</div>`;
    } else {
      const list = prim.filter(w => w.cls === cat && w.cls !== '火箭筒');
      primHtml = `<div class="catHead"><b>${(CAT_DEFS[cat] && CAT_DEFS[cat].name) || cat}</b><span>${list.length} 把 · 1 号键主武器 · 已装备 ${WMAP[lo.primary].cls === cat ? '✓ ' + WMAP[lo.primary].name : '—'}</span></div><div class="mGrid">${list.map(w => wcard(w, 'pickPrimary', lo.primary === w.id)).join('')}</div>`;
    }
    const _pkKeys = ['perk1', 'perk2', 'perk3', 'perk4'], _pkIdx = ['①', '②', '③', '④'];
    const _pkList = _pkKeys.map(k => lo[k]).filter(Boolean);
    const perkChip = p => {
      const slot = _pkList.indexOf(p.id); const on = slot >= 0;
      return `<div class="chip${on ? ' on' : ''}" data-act="pickPerk" data-val="${p.id}" style="flex:1 1 146px"><b>${p.name} ${on ? _pkIdx[slot] : ''}</b><span>${p.desc}</span></div>`;
    };
    // 第 46 批：四组自定义配装 —— 顶部切换要编辑的组，下面全部内容只写入当前选中的组
    const groupTabs = `<div class="loGroups">${_groups.map((g, i) => {
      const gw = WMAP[g.primary] || {}, gs = WMAP[g.secondary] || {}, gm = WMAP[g.melee] || {}, gr = WMAP[g.rocket] || {};
      return `<button class="loGroup${i === _gIdx ? ' on' : ''}" data-act="pickGroup" data-val="${i}">
        <b>${i + 1} · ${g.name || _gNames[i] || ('配装' + (i + 1))}</b>
        <span>${gw.name || '—'} / ${gs.name || '—'} / ${gm.name || '—'}${g.rocket && gr.name ? ' / 火箭 ' + gr.name : ''}</span>
        <em>${i === _gIdx ? '✎ 当前编辑中' : '点击编辑这一组'}</em>
      </button>`;
    }).join('')}</div>
    <div class="miniNote" style="margin-top:6px">🎒 <b style="color:var(--or2)">四组自定义配装</b> —— 先点上面选择要编辑的组，下面所有 主武器 / 副武器 / 近战 / 致命投掷物 / 战术投掷物 / 被动技能 都会保存到该组。游戏中按 <b>~</b> 键（手机点屏幕下方「🎒 配装」条）循环选择，<b>阵亡后下一次复活生效</b>；军备竞赛统一规则下禁用切换。枪械配件、瞄具与枪械皮肤已并入每把武器下方的 <b style="color:var(--or2)">🔧 改装</b> 按钮：点开即进入枪械改装界面（皮肤为第 7 分类），关闭改装界面自动回到原背包位置；配置按每把枪单独保存。</div>`;
    const body = `
      ${groupTabs}
      <div class="secTitle">配装${_gIdx + 1}「${lo.name || _gNames[_gIdx] || ''}」· 主武器 ${WMAP[lo.primary].name} / 副武器 ${WMAP[lo.secondary].name} / 近战 ${WMAP[curMelee].name}${lo.rocket && WMAP[lo.rocket] ? ' / 5号火箭筒 ' + WMAP[lo.rocket].name : ''}</div>
      <div class="miniNote">武器分类已按当前配装组限定：${_allowed.map(id => (CAT_DEFS[id] && CAT_DEFS[id].name) || id).join(' / ')}；切换配装组会自动切换对应分类。军衔晋升自动解锁更多枪械（当前军衔：${G.rankNameOf(rank)}）。<b style="color:var(--or2)">每把枪下方「🔧 改装」按钮可打开枪械改装界面，修改配件与枪械皮肤，关闭后自动返回背包；共 ${G.GUN_SKINS.length} 款像素皮肤（含动态 ${G.GUN_SKINS.filter(x => x.dyn).length} 款 · 二次元 ${G.GUN_SKINS.filter(x => x.anime).length} 款）可自由装备，第一人称 / 第三人称 / 掉落物通用；对局中的其他角色每局也会随机使用皮肤。</div>
      ${catTabs}
      ${primHtml}
      <div class="secTitle" style="margin-top:10px">致命投掷物 · ${LETHALS.find(l => l.id === lo.lethal).name}</div>
      <div class="chips">${LETHALS.map(l => `<div class="chip${lo.lethal === l.id ? ' on' : ''}" data-act="pickLethal" data-val="${l.id}"><b>${l.name}</b><span>${l.desc} · 冷却 ${l.cd}s</span></div>`).join('')}</div>
      <div class="secTitle" style="margin-top:10px">战术投掷物 · ${TACTICALS.find(l => l.id === lo.tactical).name}</div>
      <div class="chips">${TACTICALS.map(l => `<div class="chip${lo.tactical === l.id ? ' on' : ''}" data-act="pickTactical" data-val="${l.id}"><b>${l.name}</b><span>${l.desc} · 冷却 ${l.cd}s</span></div>`).join('')}</div>
      <div class="secTitle" style="margin-top:10px">被动技能 · 可同时装备 4 个（已装备 ${_pkList.length}/4 · ① 为最新选择，共 ${PERKS.length} 个）</div>
      <div class="miniNote">点击未装备的被动会放入 ① 号槽并挤掉最旧的 ④ 号槽；点击已装备的被动可卸下。对局中的其他角色每局同样随机携带 4 个被动，效果与玩家一致。当前：${_pkList.length ? _pkList.map((id, i) => _pkIdx[i] + (PERKS.find(p => p.id === id) || {}).name).join(' · ') : '未装备'}</div>
      <div class="chips">${PERKS.map(perkChip).join('')}</div>
      <div class="miniNote" style="margin-top:10px">🔧 <b style="color:var(--or2)">枪械配件 / 瞄准镜改装已并入每把武器的「🔧 改装」</b>：在背包中点击任意武器下方的「🔧 改装」即可为那把枪配置 瞄准镜 / 枪口 / 枪管 / 握把 / 弹夹 / 枪托，关闭改装界面自动保留并返回原背包位置；改装后的属性与外观在进入战斗、切换配装组复活时生效。<b style="color:var(--or2)">第 43 批：</b>每把武器都有独立实战特性（稳控 / 疾射 / 猎头 / 远射 / 近距压制 / 迟滞 / 速换 / 嗜血 / 爆破），所有角色通用；靠近任意掉落武器按 F（触屏点「拾起更换」）即可任意拾起并替换当前槽位，不比较强弱；<b>拾取的武器阵亡后消失，并恢复自己的原配装</b>。</div>`;
    this.openModal('背包 · 配装', '四组自定义配装（1/2/3/4）· 主武器 / 副武器 / 近战 / 投掷物 / 被动技能', body, [{ label: '完成', fn: () => this.closeModal() }]);
  },

  /* ============================ 角色（男 / 女） ============================ */
  openChar() {
    const S = G.S, c = S.char;
    const cur = OUTFITS[c.outfit] || OUTFITS[0];
    const tagOf = o => o.tag || '经典';
    const tags = ['全部'];
    OUTFITS.forEach(o => { const t = tagOf(o); if (tags.indexOf(t) < 0) tags.push(t); });
    const curTag = this.charTag && tags.indexOf(this.charTag) >= 0 ? this.charTag : '全部';
    const listAll = OUTFITS.map((o, i) => ({ o, i })).filter(x => curTag === '全部' || tagOf(x.o) === curTag);
    // 第 59 批：角色总数扩至 390+ 后「全部」分批渲染，避免一次生成几百张 SVG 造成大厅卡顿；各分类标签只 50 名可完整展示
    if (this._charTagCur !== curTag) { this._charTagCur = curTag; this.charLimit = 96; }
    const list = curTag === '全部' ? listAll.slice(0, this.charLimit || 96) : listAll;
    const cnt = t => t === '全部' ? OUTFITS.length : OUTFITS.filter(o => tagOf(o) === t).length;
    const _unlockedN = OUTFITS.filter((o, i) => G.outfitUnlocked(i, S)).length;
    const body = `
      <div class="genderRow">
        <button class="${c.gender === 'male' ? 'on' : ''}" data-act="pickGender" data-val="male">♂ 男 性 干 员</button>
        <button class="${c.gender === 'female' ? 'on' : ''}" data-act="pickGender" data-val="female">♀ 女 性 干 员</button>
      </div>
      <div style="display:flex;gap:10px;align-items:center;margin-bottom:10px">
        <div style="width:100px">${operatorSVG(c.outfit, c.gender)}</div>
        <div style="flex:1;min-width:0"><b style="font-size:15px;color:var(--or2)">${c.gender === 'female' ? '女干员' : '男干员'} · ${cur.name}${cur.tag ? ' <span class="tag or">' + cur.tag + '</span>' : ''}${cur.sex ? ' <span class="tag cy">' + (cur.sex === 'female' ? '♀ 女' : '♂ 男') + '</span>' : ''}${S.unlockAll ? ' <span class="tag" style="border-color:#ffd24a;color:#ffd24a">🔓 已一键解锁全部</span>' : ''}</b>
        <p style="font-size:11px;color:var(--dim);line-height:1.6;margin-top:4px">第 59 批新增 250 名男女角色（经典 / 战术 / 战地 / 使命 / 其它 各 50 名），共 ${OUTFITS.length} 名干员，其他角色每局随机使用全部角色并匹配性别。已解锁 <b style="color:#ffd24a">${_unlockedN} / ${OUTFITS.length}</b>：初始开放 4 名新手角色，其余随军衔晋升解锁，也可通过军需箱 / 抽奖 / 赛季通行证获得；开启设置隐藏「一键解锁」可全部解锁。对局中的其他角色不受限制，每局从全部 ${OUTFITS.length} 名中随机并匹配角色性别。</p></div>
      </div>
      <div class="catTabs">${tags.map(t => `<button class="catTab${curTag === t ? ' on' : ''}" data-act="charTag" data-val="${t}">${t === '二次元' ? '✦ ' : ''}${t}<i>${cnt(t)}</i></button>`).join('')}</div>
      <div class="secTitle">角色（${list.length} / ${OUTFITS.length} 名 · 已解锁 ${_unlockedN} 名 · 其他角色随机使用全部角色）</div>
      <div class="outGrid">${list.map(({ o, i }) => { const _lk = !G.outfitUnlocked(i, S); return `<div class="outCard${i === c.outfit ? ' on' : ''}${o.anime ? ' anime' : ''}${_lk ? ' lock' : ''}" data-act="pickOutfit" data-val="${i}" title="${_lk ? '🔒 未解锁：' + G.outfitUnlockText(i) + '（军需箱 / 抽奖 / 赛季通行证 / 隐藏一键解锁也可获得）' : o.name}">${_lk ? `<i class="outLock">🔒 ${G.rankNameOf(G.outfitUnlockRank(i))}</i>` : ''}${operatorSVG(i, o.sex || c.gender)}${o.anime ? '<span class="anTag">✦ 二次元</span>' : (o.tag === '战地' ? '<span class="anTag wa">⌖ 战地</span>' : (o.tag === '使命' ? '<span class="anTag ms">◈ 使命</span>' : (o.tag === '战术' ? '<span class="anTag" style="border-color:#4fc3ff;color:#9fe2ff">◈ 战术</span>' : '')))}<b>${o.name}</b><span>${tagOf(o)}${o.sex ? ' · ' + (o.sex === 'female' ? '♀女' : '♂男') : ''} · ${'#' + o.accent.toString(16).padStart(6, '0')}</span></div>`; }).join('')}</div>${listAll.length > list.length ? `<div style="text-align:center;margin:10px 0"><button class="btn ghost" data-act="charMore">▼ 显示更多角色（已显示 ${list.length} / ${listAll.length} 名）</button></div>` : ''}`;
    this.openModal('角色 · 干员', '选择性别与战术涂装', body, [{ label: '完成', fn: () => this.closeModal() }]);
  },

  /* ============================ 枪械皮肤（第 16 批：100 款像素皮肤） ============================ */
  openSkins(wid) {
    // 枪械皮肤已并入「枪械改装 · 军械工坊」的第 7 分类；保留本入口以兼容旧调用（背包入口已改为「🔧 改装」直达）
    const target = (wid && WMAP[wid]) ? wid : undefined;
    this.gsSlot = 'skins';
    this.openGunsmith(target);
  },

  /* ============================ 第 89 批：新手指引（3 步上手 + 首次进入自动提示 + 可随时重看） ============================ */
  openGuide(manual) {
    try { localStorage.setItem('cod_op_guide_seen_v1', '1'); } catch (e) { }
    const body = `<div class="miniNote"><b>欢迎来到《使命行动》！</b> 这是单文件 3D 横屏射击游戏，电脑端与手机横屏都可玩；下面 3 步帮你快速上手，详细操作随时可在「设置」中调整。</div>
      <div class="achList">
        <div class="it"><i>1️⃣</i><span><b>选模式开打</b>：点击「⚡ 快速匹配」后直接在部署页选择模式与地图；手机可横屏，触屏按键位置/大小/透明度都能在设置里自定义。</span></div>
        <div class="it"><i>2️⃣</i><span><b>配好装备</b>：右侧「背包」编辑四组配装（按 ~ 切换，阵亡后下次复活生效），每把武器下方「🔧 改装」可打开枪械改装界面改瞄准镜/枪口/枪管/握把/弹匣/枪托、切换枪械皮肤并 360° 预览模型，关闭后自动返回背包。</span></div>
        <div class="it"><i>3️⃣</i><span><b>做任务拿奖励</b>：每天完成每日任务与月签到，打快速匹配 / 排位赛提升赛季通行证等级；抽奖 / 军需箱 / 通行证奖励会优先补发你尚未拥有的收藏。</span></div>
      </div>
      <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><span class="tag or">操作提示</span><span class="tag">左键开火</span><span class="tag">右键/开镜键瞄准</span><span class="tag">G 长按丢雷</span><span class="tag">4 打针</span><span class="tag">空格翻越</span></div>`;
    this.openModal('🧭 新手指引', '3 步快速上手 · ' + (manual ? '随时可从侧栏重新打开' : '首次进入自动提示'), body, [
      { label: '知道了', fn: () => this.closeModal() },
      { label: '去快速匹配', fn: () => { this.closeModal(); const el = document.getElementById('btnQuick'); if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'center' }); } catch (e) { } } window.__guideHighlight = true; } }
    ]);
  },
  maybeShowGuide(force) {
    if (!force && (typeof navigator !== 'undefined' && navigator.webdriver)) return false;
    let seen = false; try { seen = localStorage.getItem('cod_op_guide_seen_v1') === '1'; } catch (e) { }
    if (seen || this.modalOpen || !G.Game || G.Game.state !== 'menu') return false;
    this.openGuide(false); return true;
  },

  /* ============================ 名片 ============================ */
  openCards() {
    const S = G.S, un = cardsUnlocked(S);
    const cur = CARDS.find(c => c.id === S.loadout.card) || CARDS[0];
    const r = G.rankInfo(), t = tierOf(S.rp);
    const body = `
      <div class="miniNote">当前展示名片（静态 / 动态共 ${CARDS.length} 张：含 200 张二次元动漫与国风/神话/星空/赛博等主题；玩家可装备，其他角色每局随机使用）：</div>
      ${cardHTML(cur, S.name, '<span class="tag or">' + cur.name + '</span>', 'big', 'margin-bottom:10px')}
      <div style="display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap"><span class="tag or">${r.name}</span><span class="tag cy">${t.name} ${t.div} · ${S.rp} RP</span><span class="tag">已解锁 ${un.length}/${CARDS.length}</span></div>
      ${CARDS.map(c => {
        const ok = un.includes(c.id), on = S.loadout.card === c.id;
        const thumb = ok ? cardHTML(c, c.name, '', 'mini') : `<div class="bn dynCard mini ${c.cls} locked" style="--c1:${c.c1};--c2:${c.c2};--c3:${c.c3}"><i class="dcFx f1"></i><i class="dcSweep"></i><div class="dcTxt"><b>🔒 未解锁</b></div></div>`;
        const nm = c.name + ' · ' + c.title;
        const sub = ok ? (on ? '✓ 当前使用中' : '点击装备') : '解锁条件：' + c.tag;
        return `<div class="cardItem${on ? ' on' : ''}" ${ok ? `data-act="equipCard" data-val="${c.id}"` : ''} style="${ok ? '' : 'opacity:.62;cursor:' + (ok ? 'pointer' : 'default') + ';'}">
          ${thumb}
          <div><b>${nm}</b><span>${sub}</span><em class="cardSig">${c.sig}</em></div></div>`;
      }).join('')}`;
    this.openModal('名片', '静态 + 动态个性名片 · 共 ' + CARDS.length + ' 张 · ' + (S.unlockAll ? '🔓 已一键解锁全部' : '已解锁 ' + un.length + '/' + CARDS.length) + ' · 展示你的称号与签名', body, [{ label: '完成', fn: () => this.closeModal() }]);
  },

  /* 第 114 批：随机强化养成已彻底删除 */
  openMeta() {
    const body = `<div class="miniNote">随机强化养成已删除，不再提供升级、随机成长或任何属性加成；旧存档中的强化等级已按每级 80 CP 折算发放。</div>`;
    this.openModal('强化养成已下线', '该功能已删除', body, [{ label: '关闭', fn: () => this.closeModal() }]);
  },

  syncStanceBtns() {
    const p = Game.player; if (!p) return;
    const c = this.$('btnCrouch'), pr = this.$('btnProne');
    if (c && c._on !== (p.stance === 'crouch')) { c._on = p.stance === 'crouch'; c.classList.toggle('on', p.stance === 'crouch'); }
    if (pr && pr._on !== (p.stance === 'prone')) { pr._on = p.stance === 'prone'; pr.classList.toggle('on', p.stance === 'prone'); }
    // 第 66 批：触屏姿态合并键文案 & CODM 情境按钮（滑铲 / 打针 / 换弹 按需显示）
    if (c && Game.isTouch) {
      // 第 83 批：简易触控（默认）下「半蹲」与「滑铲」合并 —— 奔跑 / 滑铲中该键变成「滑铲」并触发滑铲
      const slideMode = G.S.settings.touchSimple !== false && !!(p.sprinting || p.slideT > 0);
      const lbl = slideMode ? '滑铲' : (p.stance === 'prone' ? '趴姿' : p.stance === 'crouch' ? '蹲姿' : '姿态');
      if (c._lbl !== lbl) { c._lbl = lbl; c.textContent = lbl; }
      if (c._slideMode !== slideMode) { c._slideMode = slideMode; c.classList.toggle('slideMode', slideMode); }
    }
    {
      const touch = this.$('touch'), simple = G.S.settings.touchSimple !== false;
      if (touch && touch.classList.contains('simple') !== simple) touch.classList.toggle('simple', simple);
      const st = (id, on) => { const el = this.$(id); if (!el) return; const v = !!on; if (el._ctx !== v) { el._ctx = v; el.classList.toggle('ctx', v); } };
      const wMag = (p.wdef && p.wdef.mag) || 0;
      st('btnSlide', p.sprinting || p.slideT > 0);
      st('btnMed', p.hp < 72 || p.medT > 0);
      st('btnReload', !!(p.reloading || (wMag && p.mag < Math.ceil(wMag * 0.55))));
    }
    const spb = this.$('btnSprint');
    if (spb) { const spOn = !!(p.sprinting || (Game.input && Game.input.sprintTouch)); if (spb._on !== spOn) { spb._on = spOn; spb.classList.toggle('on', spOn); } }
    const sl = this.$('btnSlide');
    if (sl) {
      // 第 13 批：滑行中高亮「滑铲中」，滑行结束后才显示灰暗冷却态（二者互斥）
      const sliding = p.slideT > 0, cd = !sliding && p.slideCd > 0.02;
      if (sl._cd !== cd) { sl._cd = cd; sl.classList.toggle('cd', cd); }
      if (sl._on !== sliding) { sl._on = sliding; sl.classList.toggle('on', sliding); }
    }
  },

  /* ============================ 成就 ============================ */
  /* ============================ 第 24 批：大厅赛季通行证（1–150 级 · 100CP 购买 · 赛季重置） ============================ */
  openPass() {
    const S = G.S, b = G.bpEnsure ? G.bpEnsure(S) : (S.bp || {});
    // 第 98 批：打开通行证即清除未读红点与升级弹窗提示
    if (b && ((b.unread || 0) > 0 || b.notice)) { b.unread = 0; b.notice = null; G.persist(); }
    const sea = S.season || (G.seasonOf ? G.seasonOf() : { id: b.season, idx: 0 });
    const seaNow = (G.seasonOf ? G.seasonOf() : sea) || sea;   // 第 85 批：当日历进入下一赛季 / S7+ 随机赛季时以实时赛季为准
    const idx = sea.idx || 0;
    const list = G.bpRewardsFor(b.season, idx);
    const maxed = b.lv >= G.BP_MAX_LV;
    const xpInto = maxed ? Math.max(0, b.xp - G.BP_MAX_LV * G.BP_XP_PER) : (b.xp % G.BP_XP_PER);
    const pct = maxed ? 100 : clamp(xpInto / G.BP_XP_PER * 100, 0, 100);
    const rarCol = { common: '#a9b9c7', rare: '#5fd6ff', epic: '#c68bff', legend: '#ffd24a' };
    const col = b.coll || { chars: [], skins: [], cards: [], weapons: [] };
    const head = `<div class="bpHero${b.bought ? ' on' : ''}">
      <div class="bpHeroL"><span class="bpTag">赛季 ${escapeHtml(b.season)} / ${sea.total || G.SEASON_COUNT || 6} · ${escapeHtml(sea.name || '')} 赛季通行证</span>
        <b class="bpLv">Lv.${b.lv}${b.extraLv ? ' <em>+ ' + b.extraLv + ' 额外等级</em>' : ''} <small>/ ${G.BP_MAX_LV}</small></b>
        <div class="bpBar"><i style="width:${pct.toFixed(1)}%"></i></div>
        <span class="bpXpTxt">${maxed ? ('已满级 · 每再升 1 级（100 经验）随机发放 1 份丰厚奖励 · 当前额外已得 ' + b.extraLv + ' 份') : ('本级经验 ' + xpInto + ' / ' + G.BP_XP_PER + ' · 距下一级还差 ' + (G.BP_XP_PER - xpInto) + ' 经验')}</span>
      </div>
      <div class="bpHeroR">${b.bought
        ? `<span class="bpOwned">✅ 已解锁</span><small>奖励已发放至 Lv.${Math.min(b.granted, G.BP_MAX_LV)}${b.extraGranted ? ' · 额外 ' + b.extraGranted + ' 份' : ''}</small>`
        : `<span class="bpOwned no">🔒 未解锁</span><button class="btn bpBuyBtn" data-act="bpBuy">💎 100 CP 购买赛季通行证</button><small>当前 CP ${Math.floor(S.cp || 0)} · 购买后立即补发 1–${b.lv} 级全部奖励</small>`}</div>
    </div>
    <div class="bpTip">🎫 打「快速匹配 / 排位赛」（非训练场）获得赛季通行证经验：胜利 +60 起 · 击杀 +3 / 个 · 排位再 +35 · MVP +25 ；150 级满级后继续升级每次给随机奖励（稀有角色 / 高级武器 / 枪皮 / 名片 / CP / 军需箱）。每季 90 天，只显示当前赛季；S6 结束后赛季继续轮换，新赛季的名称与奖励表都会随机重新生成、各不相同；换季自动重置：上赛季等级归档、新赛季重新从 Lv.1 开始。</div>
    <div class="bpColl">
      <span>🎭 角色图鉴 <b>${col.chars.length}</b></span><span>🎨 枪皮图鉴 <b>${col.skins.length}</b></span><span>🖼 名片图鉴 <b>${col.cards.length}</b></span><span>🔫 提前解锁武器 <b>${col.weapons.length}</b></span>
      ${(col.weapons || []).length ? `<span class="bpWlist">本季提前解锁：${col.weapons.map(id => WMAP[id] ? WMAP[id].name : id).join(' / ')}（背包可直接装备）</span>` : ''}
    </div>`;
    let cells = '';
    for (let i = 0; i < list.length; i++) {
      const r = list[i], lv = i + 1;
      const claimed = b.bought && lv <= b.granted;
      const reached = lv <= b.lv;
      const st = claimed ? 'claimed' : (!b.bought ? 'locked' : (reached ? 'avail' : 'locked'));
      const stTxt = claimed ? '已领取' : (!b.bought ? (reached ? '待购买解锁' : '未达成') : (reached ? '可领取' : '未达成'));
      cells += `<div class="bpCell ${st}${r.rarity === 'legend' ? ' lg' : r.rarity === 'epic' ? ' ep' : r.rarity === 'rare' ? ' ra' : ''}" style="border-top:2px solid ${rarCol[r.rarity] || rarCol.common}">
        <span class="bpCellLv">Lv.${lv}${lv === 25 || lv === 50 || lv === 75 || lv === 100 || lv === 125 || lv === 150 ? ' ★' : ''}</span>
        <i class="bpCellIco">${r.icon}</i>
        <b class="bpCellName">${escapeHtml(r.name)}</b>
        <small>${escapeHtml(stTxt)}</small>
      </div>`;
    }
    const logHtml = (b.log && b.log.length) ? `<div class="bpH">📜 本赛季已获赛季通行证奖励（最近 ${Math.min(24, b.log.length)} 条 / 共 ${b.log.length} 条）</div><div class="bpLog">${b.log.slice(0, 24).map(x => `<span class="bpLogIt">${x.icon || '🎁'} <b>${x.extra ? '额外+' + (x.lv - G.BP_MAX_LV) : 'Lv.' + x.lv}</b> ${escapeHtml(x.text)}</span>`).join('')}</div>` : '';
    // 第 85 批：只展示当前赛季信息，不再列出其它赛季轨道
    const seasonTrackHtml = `<div class="bpH seasonNow" id="seasonNowBar">🏁 当前赛季：${seaNow.icon || ''} ${escapeHtml(seaNow.id || b.season)}${seaNow.total && seaNow.total !== G.SEASON_COUNT ? ' / ' + seaNow.total : ''} · ${escapeHtml(seaNow.name || '')} · ${escapeHtml(seaNow.theme || '')} · 第 ${seaNow.cycleNo || 1} 轮 · 剩 ${seaNow.daysLeft != null ? seaNow.daysLeft : '—'} 天（每季 90 天）</div>`;
    const body = head.replace('<div class="bpTip">', seasonTrackHtml + '<div class="bpTip">') + logHtml + `<div class="bpH">🎖 1–${G.BP_MAX_LV} 级奖励轨道（${b.season} 赛季奖励表 · 每赛季不同 · ★ 为整十/里程碑大奖：Lv.25/75/125 稀有枪皮 · Lv.50 稀有角色 · Lv.100 高级武器提前解锁 · Lv.150 终极礼包）</div>
      <div class="bpGrid">${cells}</div>`;
    const foot = [{ label: '关闭', cls: 'ghost', fn: () => this.closeModal() }];
    if (!b.bought) foot.unshift({ label: '💎 100 CP 购买赛季通行证', cls: '', fn: () => { const res = G.bpBuy(S); if (res.ok) { G.persist(); sfx('rank'); this.toast('🎫 赛季通行证已解锁！补发 ' + res.rewards.length + ' 项奖励'); this.keepScroll(() => this.openPass()); } else if (res.reason === 'cp') { this.toast('CP 不足：需要 100 CP（当前 ' + Math.floor(S.cp || 0) + '）'); } else { this.toast('本赛季已解锁'); } } });
    this.openModal('🎫 赛季通行证', '赛季 ' + (seaNow.id || b.season) + (seaNow.total && seaNow.total !== G.SEASON_COUNT ? '/' + seaNow.total : '/' + (G.SEASON_COUNT || 6)) + ' ' + (seaNow.name || '') + ' · 1–' + G.BP_MAX_LV + ' 级 · 满级随机奖励 · 100 CP 解锁 · 赛季结束重置', body, foot);
  },

  openAch() {
    const S = G.S; let done = 0;
    // 第 98 批：打开成就面板即清除「新成就」红点；第 178 批：记录已确认，避免云端合并后旧红点/弹窗复活
    if (S.achNew && S.achNew.length) {
      if (!S.achSeen || typeof S.achSeen !== 'object' || Array.isArray(S.achSeen)) S.achSeen = {};
      S.achNew.forEach(id => { S.achSeen[id] = 1; });
      S.achNew = []; G.persist();
    }
    const rows = ACHS.map(a => {
      const ok = !!S.ach[a.id]; if (ok) done++;
      return `<div class="achItem${ok ? ' done' : ''}"><i>${a.icon}</i><div><b>${a.name}</b><span>${a.desc}</span></div><em>${ok ? '已达成' : '未达成'}</em></div>`;
    }).join('');
    this.openModal('成就', '已达成 ' + done + ' / ' + ACHS.length + ' · 累计击杀 ' + S.kills + ' · 爆头 ' + S.headshots, rows, [{ label: '关闭', fn: () => this.closeModal() }]);
  },

  /* ============================ 每日任务 ============================ */
  openDaily() {
    const d = G.ensureDaily();
    this.ensureDailyChip();
    const _left = d.items.filter(it => it.progress >= it.target && !it.claimed).length;
    const _allDone = d.items.length > 0 && d.items.every(it => it.claimed);
    const body = d.items.map((it, i) => {
      const pct = Math.min(100, Math.round(it.progress / it.target * 100));
      const ready = it.progress >= it.target && !it.claimed;
      let btn;
      if (it.claimed) btn = `<button class="done" disabled>已领取</button>`;
      else if (ready) btn = `<button class="reward" data-act="claimTask" data-val="${i}">领取 +${it.reward} XP</button>`;
      else btn = `<button disabled style="opacity:.55">进行中</button>`;
      return `<div class="taskItem"><div class="t"><b>${it.label}</b>${btn}</div><div class="bar ${it.claimed ? 'gr' : ''}"><i style="width:${pct}%"></i></div><span>${it.progress} / ${it.target} · 奖励 ${it.reward} XP · 每日 0 点刷新</span></div>`;
    }).join('');
    const _sub = '今日日期 ' + d.date + ' · 累计完成 ' + (G.S.stats.tasksDone || 0) + ' 个 · ' + (_allDone ? '今日任务已全部领取 ✓' : (_left > 0 ? '还有 ' + _left + ' 个奖励可领取' : '进行中'));
    this.openModal('每日任务', _sub, body + `<div class="miniNote">${_allDone ? '今日全部任务奖励已领取完毕，明天 0 点刷新新任务。' : '完成全部任务或提升军衔可获得「双倍经验卡」，在首页点击「双倍经验」开启，下一场战斗经验 ×2。'}</div>`, [{ label: '关闭', fn: () => { this.ensureDailyChip(); this.closeModal(); } }]);
    this.ensureDailyChip();
  },

  /* ============================ 第 125 批：周常挑战（每周刷新 3 个，奖励 CP / 军需箱 / 双倍卡） ============================ */
  openWeekly() {
    if (!G.ensureWeekly) return;
    const w = G.ensureWeekly();
    const info = G.weeklyResetInfo ? G.weeklyResetInfo() : { daysLeft: 0, week: w.week };
    const _left = w.items.filter(it => it.progress >= it.target && !it.claimed).length;
    const _allDone = w.items.length > 0 && w.items.every(it => it.claimed);
    const rwTxt = it => { const p = []; if (it.cp) p.push('CP +' + it.cp); if (it.box) p.push('军需箱 ×' + it.box); if (it.tokens) p.push('双倍卡 ×' + it.tokens); return p.join(' · ') || '奖励'; };
    const body = w.items.map((it, i) => {
      const pct = Math.min(100, Math.round(it.progress / it.target * 100));
      const ready = it.progress >= it.target && !it.claimed;
      let btn;
      if (it.claimed) btn = `<button class="done" disabled>已领取</button>`;
      else if (ready) btn = `<button class="reward" data-act="claimWeekly" data-val="${i}">领取 ${rwTxt(it)}</button>`;
      else btn = `<button disabled style="opacity:.55">进行中</button>`;
      return `<div class="taskItem"><div class="t"><b>${it.label}</b>${btn}</div><div class="bar ${it.claimed ? 'gr' : ''}"><i style="width:${pct}%"></i></div><span>${it.progress} / ${it.target} · 奖励 ${rwTxt(it)} · 每周一 0 点刷新</span></div>`;
    }).join('');
    const _sub = '本周 ' + w.week + ' · 剩余 ' + info.daysLeft + ' 天 · ' + (_allDone ? '本周挑战已全部领取 ✓' : (_left > 0 ? '还有 ' + _left + ' 个奖励可领取' : '进行中'));
    this.openModal('周常挑战', _sub, body + `<div class="miniNote">${_allDone ? '本周挑战奖励已全部领取完毕，下周一 0 点刷新新的 3 个周常任务。' : '周常任务进度与每日任务同步累计（击杀 / 胜场 / 据点 / 爆头等），每周刷新 3 个，完成即可领取 CP 点数、军需箱与双倍经验卡。'}</div>`, [{ label: '关闭', fn: () => { this.ensureWeeklyChip(); this.closeModal(); } }]);
    this.ensureWeeklyChip();
  },
  doClaimWeekly(i) {
    const res = G.claimWeekly ? G.claimWeekly(i) : null;
    if (!res || !res.ok) { this.toast((res && res.msg) || '该周常任务尚未完成'); return; }
    audioInit(); sfx('rank');
    try { G.checkAchs(); } catch (e) { }
    this.refreshMenu(); this.openWeekly();
    this.toast('周常奖励已领取：' + (res.texts || ''));
  },

  /* ============================ 第 125 批：战绩统计面板（生涯 / 模式分布 / 武器 TOP3 / 地图胜率 / 最近对局） ============================ */
  openStats() {
    const S = G.S, st = S.stats || {};
    const matches = S.matches || 0, wins = S.wins || 0, kills = S.kills || 0, deaths = S.deaths || 0, hs = S.headshots || 0;
    const wr = matches ? wins / matches * 100 : 0;
    const kd = deaths ? kills / deaths : kills;
    const hsR = kills ? hs / kills * 100 : 0;
    const acc = (st.shotsFired || 0) > 0 ? (st.shotsHit || 0) / st.shotsFired * 100 : 0;
    const rM = S.rankedMatches || 0, rW = S.rankedWins || 0;
    const tp = Math.max(0, Math.round(st.timePlayed || 0)), tMin = Math.floor(tp / 60);
    const timeStr = tMin >= 60 ? (Math.floor(tMin / 60) + ' 小时 ' + (tMin % 60) + ' 分') : (tMin + ' 分 ' + (tp % 60) + ' 秒');
    const tier = tierOf(S.rp || 0);
    const cell = (label, val) => `<div class="pfCard"><b>${val}</b><span>${label}</span></div>`;
    const overHtml = [
      cell('总场次', matches), cell('胜场 / 胜率', wins + ' · ' + wr.toFixed(1) + '%'), cell('K/D', kd.toFixed(2)), cell('总击杀 / 阵亡', kills + ' / ' + deaths),
      cell('爆头 / 爆头率', hs + ' · ' + hsR.toFixed(1) + '%'), cell('命中率', acc.toFixed(1) + '%'), cell('助攻', st.assists || 0), cell('最高连杀', S.bestStreak || 0),
      cell('最高连胜', S.bestWinStreak || 0), cell('排位场次 / 胜率', rM + ' 场 · ' + (rM ? (rW / rM * 100).toFixed(1) : '0.0') + '%'), cell('段位 / RP', tier.name + ' · ' + Math.round(S.rp || 0)), cell('游玩时长', timeStr),
      cell('累计得分', Math.round(st.totalScore || 0)), cell('据点占领', st.domCaptures || 0), cell('安包 / 拆包', (st.bombPlants || 0) + ' / ' + (st.bombDefuses || 0))
    ].join('');
    const rowHtml = (name, pct, txt, wbar) => `<div style="display:flex;align-items:center;gap:8px;margin:5px 0;font-size:12px"><span style="flex:0 0 128px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(name)}</span><div style="flex:1;height:8px;background:rgba(255,255,255,.08);border-radius:4px;overflow:hidden"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:linear-gradient(90deg,#3a8fd0,#66d4ff)"></i></div><b style="flex:0 0 ${wbar || 118}px;text-align:right;font-size:11.5px;color:#cfe6ff">${escapeHtml(txt)}</b></div>`;
    const mp = Object.entries(st.modePlays || {}).sort((a, b) => b[1] - a[1]);
    const mpTot = mp.reduce((a, x) => a + x[1], 0) || 1;
    const mpHtml = mp.length ? mp.slice(0, 8).map(([id, n]) => rowHtml((MMAP && MMAP[id] && MMAP[id].name) || id, n / mpTot * 100, n + ' 场 · ' + Math.round(n / mpTot * 100) + '%')).join('') : `<div class="miniNote">暂无模式统计：完成一场对战后自动记录。</div>`;
    const wk = Object.entries(st.weaponKills || {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const wkHtml = wk.length ? wk.map(([id, n], i) => rowHtml('#' + (i + 1) + ' ' + ((WMAP[id] || {}).name || id), n / wk[0][1] * 100, n + ' 杀')).join('') : `<div class="miniNote">暂无武器击杀记录。</div>`;
    const hist = Array.isArray(st.history) ? st.history.filter(x => x && typeof x === 'object') : [];
    const mapAcc = {};
    hist.forEach(r => { const k = r.mapName || '未知地图'; if (!mapAcc[k]) mapAcc[k] = { m: 0, w: 0 }; mapAcc[k].m++; if (r.win && !r.draw) mapAcc[k].w++; });
    const mapHtml = Object.keys(mapAcc).length ? Object.entries(mapAcc).sort((a, b) => b[1].m - a[1].m).slice(0, 6).map(([k, v]) => rowHtml(k, v.w / v.m * 100, v.m + ' 场 · 胜率 ' + Math.round(v.w / v.m * 100) + '%', 136)).join('') : `<div class="miniNote">暂无地图记录：完成对战后自动统计（基于最近 8 场本地战绩）。</div>`;
    const recHtml = hist.length ? hist.slice(0, 5).map(r => `<div style="display:flex;align-items:center;gap:8px;padding:5px 2px;font-size:12px;border-bottom:1px solid rgba(255,255,255,.06)"><b style="flex:0 0 34px;color:${r.draw ? '#b8c4d0' : (r.win ? '#6fe08a' : '#ff7b7b')}">${r.draw ? '平' : (r.win ? '胜' : '负')}</b><span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml((r.modeName || '') + ' · ' + (r.mapName || ''))}${r.ranked ? ' · 排位' : ''}</span><span style="flex:0 0 auto;color:#cfe6ff">${r.k || 0} / ${r.d || 0} / ${r.hs || 0}</span></div>`).join('') : `<div class="miniNote">暂无对局记录。</div>`;
    const body = `<div class="secTitle">生涯总览</div><div class="pfGrid">${overHtml}</div>
      <div class="secTitle" style="margin-top:8px">模式分布</div>${mpHtml}
      <div class="secTitle" style="margin-top:8px">常用武器 TOP3</div>${wkHtml}
      <div class="secTitle" style="margin-top:8px">地图胜率（最近 8 场）</div>${mapHtml}
      <div class="secTitle" style="margin-top:8px">最近对局 · 击杀 / 阵亡 / 爆头</div>${recHtml}
      <div class="miniNote" style="margin-top:6px">以上数据来自本地存档的生涯累计与最近 8 场战绩记录，刷新或重开游戏后依然保留。</div>`;
    this.openModal('战绩统计', '生涯场次 · 胜率 · K/D · 爆头率 · 模式分布 · 常用武器 TOP3 · 地图胜率', body, [{ label: '关闭', fn: () => this.closeModal() }]);
  },

  /* ============================ 第 65 批：大厅每月签到（31 天奖励各不相同 · 每天 1 次 · 跨月重置） ============================ */
  openMonthlySign() {
    if (!G.monthSignInfo) return;
    const S = G.S, info = G.monthSignInfo();
    const tm = G.MS_TIER || {}, rewards = info.rewards || [], log = info.log || [];
    const tierMeta = d => tm[(d && d.tier) || 'common'] || { label: '普通', c1: '#28465a', c2: '#9fc8e0' };
    const todayRec = (info.claimedToday && log[0] && log[0].day === info.count) ? log[0] : null;
    const nextDef = info.canClaim ? rewards[info.count] : null;
    const backDef = info.count > 0 ? rewards[info.count - 1] : null;
    let hero = '';
    if (info.canClaim && nextDef) {
      const t = tierMeta(nextDef);
      hero = `<div class="msHero pop" style="--c1:${t.c1};--c2:${t.c2}">
        <div class="msHIcon">${nextDef.icon}</div>
        <div class="msHTxt"><span>今日待领取 · 第 ${info.nextDay} 天 · ${t.label}奖励</span><b>${escapeHtml(nextDef.name)}</b><p>${escapeHtml(nextDef.desc)}${nextDef.dup ? ` <em>（${escapeHtml(nextDef.dup)}）</em>` : ''}</p></div>
      </div>`;
    } else if (info.claimedToday) {
      const rec = todayRec || { icon: backDef ? backDef.icon : '✅', name: backDef ? backDef.name : '今日已签到', desc: backDef ? backDef.desc : '', text: '' };
      const t = tierMeta(backDef);
      hero = `<div class="msHero done pop" style="--c1:${t.c1};--c2:${t.c2}">
        <div class="msHIcon">${rec.icon}</div>
        <div class="msHTxt"><span>今日已签到 · 第 ${info.count} 天 · ${t.label}奖励 ✓</span><b>${escapeHtml(rec.name)}</b><p>${escapeHtml(rec.desc || '')}${rec.text ? ` · 已获得：<strong>${escapeHtml(rec.text)}</strong>` : ''}</p></div>
      </div>`;
    } else {
      hero = `<div class="msHero done" style="--c1:#8a3a10;--c2:#ffd24a">
        <div class="msHIcon">🏆</div>
        <div class="msHTxt"><span>本月全勤 · 已签到 ${info.count} / ${info.days} 天</span><b>本月签到全部完成</b><p>下月 1 日自动重置，届时可重新领取新一轮每日各不相同的签到奖励。</p></div>
      </div>`;
    }
    const cells = rewards.map((r, i) => {
      if (i >= info.days) return '';
      const day = i + 1, done = i < info.count;
      const isNext = info.canClaim && i === info.count;
      const isToday = info.claimedToday && i === info.count - 1;
      const t = tierMeta(r);
      const tag = done ? ' ✓' : (isNext ? ' · 今日' : (isToday ? ' · 已签' : ''));
      return `<div class="msCell${done ? ' done' : ''}${isNext ? ' next' : ''}${isToday ? ' today' : ''} t-${r.tier}" style="--c1:${t.c1};--c2:${t.c2}" title="第 ${day} 天 · ${escapeHtml(r.name)}：${escapeHtml(r.desc)}${r.dup ? '（' + escapeHtml(r.dup) + '）' : ''}">
        <span class="msDay">第${day}天${tag}</span>
        <i class="msIco">${r.icon}</i>
        <b class="msName">${escapeHtml(r.name)}</b>
        <em class="msDesc">${escapeHtml(r.desc)}</em>
      </div>`;
    }).join('');
    const logHtml = log.length ? log.slice(0, 6).map(r => `<div class="drawLogRow"><i>${r.icon}</i><b>第 ${r.day} 天 · ${escapeHtml(r.name)}</b><span>${escapeHtml(r.text || '')}</span></div>`).join('') : `<div class="miniNote" style="margin:0">本月还没有签到记录，点击上方「立即签到」领取第 1 天奖励。</div>`;
    const btnTxt = info.canClaim ? `📅 立即签到 · 领取第 ${info.nextDay} 天奖励` : (info.done ? '🏆 本月已全勤' : '✓ 今日已签到 · 明天再来');
    const hintTxt = info.canClaim ? `今日可领：第 ${info.nextDay} 天「${escapeHtml(nextDef.name)}」 · ${escapeHtml(nextDef.desc)}` : (info.done ? '本月奖励已全部领完，下月 1 日自动重置新一轮奖励' : '今日奖励已发放，明天 0 点后可继续签到');
    const body = `<div class="msTop">
        <div class="msMonth"><b>${info.y} 年 ${info.m + 1} 月签到</b><span>本月已签 <b>${info.count}</b> / ${info.days} 天 · 累计签到 <b>${info.total}</b> 天</span><em>每天可签到 1 次 · 按本月累计签到天数领取 · 第 28 天必得月度终极大奖 · 每月 1 日重置</em></div>
        <div class="msWallet"><span>💎 CP <b>${Math.floor(S.cp || 0)}</b></span><span>📦 军需箱 <b>${S.boxes || 0}</b></span></div>
      </div>
      ${hero}
      <div class="drawBtns">
        <button class="drawBtn msClaim${info.canClaim ? '' : ' no'}" data-act="doMonthlySign"${info.canClaim ? '' : ' disabled aria-disabled="true"'}>${btnTxt}</button>
        <span class="miniNote" style="margin:0">${hintTxt}</span>
      </div>
      <div class="msGrid">${cells}</div>
      <div class="miniNote">🎁 每月签到 31 天奖励各不相同：CP / 双倍经验卡 / 作战经验 / 军需箱 / 限定角色 / 动态枪皮。已拥有的角色或枪皮自动折算为 CP，不会落空；每月 1 日自动重置。</div>
      <div class="secTitle" style="margin-top:6px">本月签到记录（${info.count} 天）</div>
      <div class="drawLog">${logHtml}</div>`;
    this.openModal('📅 每月签到', `${info.y}年${info.m + 1}月 · 每日奖励各不相同 · 累计签到 ${info.total} 天`, body, [{ label: '关闭', fn: () => { this.ensureSignChip(); this.closeModal(); } }]);
    ['btnSign', 'btnSignTop'].forEach(id => { const el = this.$(id); if (el) el.classList.add('sideOn'); });
    this.ensureSignChip();
  },
  doMonthlySign() {
    const res = G.claimMonthlySign ? G.claimMonthlySign() : null;
    if (!res || !res.ok) { this.toast((res && res.msg) || '今日已签到'); return; }
    audioInit(); sfx('rank');
    try { G.checkAchs(); } catch (e) { }
    this.keepScroll(() => this.openMonthlySign());
    this.refreshMenu();
    this.toast('📅 第 ' + res.day + ' 天签到成功：' + res.rec.name + ' · ' + res.text);
  },

  /* ============================ 设置 ============================ */
  /* ============================ 设置（第一栏游戏设置 / 第二栏账号与云同步） ============================ */
  openSettings() {
    const st = G.S.settings;
    // 第 79 批：音量大小（0–100，默认 100）
    const vol = (typeof st.volume === 'number' && isFinite(st.volume)) ? Math.max(0, Math.min(100, Math.round(st.volume))) : 100;
    const tab = (this.settingsTab === 1 || this.settingsTab === 2) ? this.settingsTab : 0;   // 第 139 批：新增第 3 栏「PC 键位设置」
    const tg = (act, on, l1, l2, v1 = true, v2 = false) => `<div class="mini"><button class="miniB${on ? ' on' : ''}" data-act="setOpt" data-val="${act}" data-opt="${v1 ? 1 : 0}">${l1}</button><button class="miniB${on ? '' : ' on'}" data-act="setOpt" data-val="${act}" data-opt="${v2 ? 1 : 0}">${l2}</button></div>`;
    const autoOnCount = ASSIST_KEYS.filter(k => this.assistOn(k)).length;
    const dp = (G.deviceProfile ? G.deviceProfile() : null);
    const devNote = dp ? `${dp.touch ? '📱' : '🖥'} 本机检测：${dp.specText}（${dp.tierLabel}） → 推荐默认：${dp.recText}。` : '';
    // 第 139 批：PC 键位自定义独立成第 3 栏，不再挤在游戏设置里
    const keyBody = `
      <div class="miniNote" style="color:#bff3ff;border:1px solid rgba(99,226,255,.3);padding:7px 9px;background:rgba(99,226,255,.06)">⌨ PC 键位自定义：点击右侧键位按钮 → 直接按下新键即可绑定；按 <b>Esc</b> 取消本次改绑；若新键已被其它动作占用会自动互换。</div>
      <div class="setRow"><span>⌨ 当前键位一览（共 ${(G.KEY_ACTIONS || []).length} 项 · 点击键位修改）</span><div class="mini"><button class="miniB" data-act="resetKeys">恢复默认键位</button></div></div>
      ${(G.KEY_ACTIONS || []).map(a => { const waiting = this._bindAction === a.id; return `<div class="setRow"><span>⌨ ${a.name}</span><div class="mini"><button class="miniB${waiting ? ' on' : ''}" data-act="bindKey" data-val="${a.id}" style="min-width:86px">${waiting ? '按下新键…' : escapeHtml(G.keyLabel(G.keybindOf(a.id)))}</button></div></div>`; }).join('')}
      <div class="miniNote" style="margin-top:-3px">键位只影响 PC 键盘；聊天输入时不拦截。移动键默认为 WASD（方向键始终可用），冲刺 / 战术冲刺为 Shift（双击触发战术冲刺），Esc 暂停不参与改键。</div>`;
    const gameBody = `
      <div class="setRow" style="border:1px solid rgba(99,226,255,.28);background:rgba(99,226,255,.05);border-radius:8px;padding:7px 9px;margin-bottom:6px"><span>♻️ 还原默认设置 <span style="font-size:9px;color:var(--dim)">（按本机性能自动适配 · 不删存档 / 账号 / 外观）</span></span><div class="mini"><button class="miniB" data-act="restoreSettings" style="border-color:rgba(99,226,255,.6);color:#bff3ff;white-space:nowrap">♻️ 还原默认值</button></div></div>
      <div class="miniNote" style="margin-top:-3px">${devNote}点击「还原默认值」会重新检测当前设备并按推荐配置重置全部游戏设置（灵敏度 / FOV / 辅助开关 / 画质 / 帧数 / 分辨率 / 省电 / 触屏布局等）。</div>
      <div class="miniNote" style="color:#ffc46b;border:1px solid rgba(255,143,60,.35);padding:7px 9px;background:rgba(255,143,60,.07)">🔒 所有自动辅助默认<b>全部关闭</b>（纯手动）；游戏内底部不再显示自动开关，<b>只能在本「设置」中手动开启或关闭</b>。当前已开启 ${autoOnCount} / ${ASSIST_KEYS.length} 项。</div>
      <div class="setRow" style="border-top:1px dashed rgba(255,255,255,.14);padding-top:8px;margin-top:2px"><span>🎮 战斗辅助开关（仅此处可调 · PC / 移动端通用）</span><span style="font-size:10px;color:var(--dim);text-align:right">全部关闭 = 纯手动模式</span></div>
      <div class="setRow"><span>智能战斗（辅助瞄准 · 自动打针 / 换弹 / 切枪 / 近战 / 手雷 / 战术弹 / 连杀 / 拾枪 / 滑铲 / 蹲姿 / 扫描）</span>${tg('smart', !!st.smart, '开启', '关闭')}</div>
      <div class="setRow"><span>智能开镜（目标进入射程自动开镜）</span>${tg('smartADS', !!st.smartADS, '开启', '关闭')}</div>
      <div class="setRow"><span>自动射击（准星对准自动开火）</span>${tg('smartFire', !!st.smartFire, '开启', '关闭')}</div>
      <div class="setRow"><span>自动寻路（自动前往目标点）</span>${tg('autoPath', !!st.autoPath, '开启', '关闭')}</div>
      <div class="setRow"><span>自动战斗（AI 接管移动 / 自动冲刺 / 瞄准 / 开火 / 全部智能战斗行为）</span>${tg('autoBattle', !!st.autoBattle, '开启', '关闭')}</div>
      <div class="setRow"><span>自动拾取掉落武器（关闭时靠近按 F 拾起更换）</span>${tg('autoLoot', !!st.autoLoot, '开启', '关闭')}</div>
      <!-- 第 40 批：滑块移到辅助开关之后，手机横屏首屏即可看到核心自动辅助开关 -->
      <div class="setRow" style="border-top:1px dashed rgba(255,255,255,.14);padding-top:8px;margin-top:2px"><span>瞄准灵敏度</span><div class="mini"><input type="range" min="0.4" max="2.4" step="0.05" value="${st.sens}" data-opt="sens"><b id="val_sens" style="width:34px;text-align:right">${st.sens}</b></div></div>
      <div class="setRow"><span>开镜灵敏度倍率（ADS）</span><div class="mini"><input type="range" min="0.4" max="2" step="0.05" value="${st.adsSens != null ? st.adsSens : 1}" data-opt="adsSens"><b id="val_adsSens" style="width:34px;text-align:right">${st.adsSens != null ? st.adsSens : 1}</b></div></div>
      <div class="setRow"><span>📱 触屏滑动灵敏度</span><div class="mini"><input type="range" min="0.4" max="2.2" step="0.05" value="${st.touchSens != null ? st.touchSens : 1}" data-opt="touchSens"><b id="val_touchSens" style="width:34px;text-align:right">${st.touchSens != null ? st.touchSens : 1}</b></div></div>
      <div class="setRow"><span>📱 陀螺仪瞄准（开镜 1:1 · 腰射 45%，默认关闭）</span>${tg('gyroAim', !!st.gyroAim, '开启', '关闭')}</div>
      <div class="setRow"><span>📱 陀螺仪灵敏度</span><div class="mini"><input type="range" min="0.3" max="2.5" step="0.05" value="${st.gyroSens != null ? st.gyroSens : 1}" data-opt="gyroSens"><b id="val_gyroSens" style="width:34px;text-align:right">${st.gyroSens != null ? st.gyroSens : 1}</b></div></div>
      <div class="setRow"><span>视野 FOV</span><div class="mini"><input type="range" min="60" max="95" step="1" value="${st.fov}" data-opt="fov"><b id="val_fov" style="width:34px;text-align:right">${st.fov}</b></div></div>
      <div class="setRow"><span>智能战斗强度</span><div class="mini"><input type="range" min="0.25" max="1" step="0.05" value="${st.smartPower}" data-opt="smartPower"><b id="val_smartPower" style="width:34px;text-align:right">${st.smartPower}</b></div></div>
      <div class="setRow" style="border-top:1px dashed rgba(255,255,255,.14);padding-top:8px;margin-top:2px"><span>音效（枪声 / 击杀 / 爆炸 / 换弹 / 投掷物）</span>${tg('sfx', st.sfx, '开启', '关闭')}</div>
      <div class="setRow"><span>🔊 音量大小（全部枪声 / 音效 / 音乐）</span><div class="mini"><input type="range" min="0" max="100" step="5" value="${vol}" data-opt="volume"><b id="val_volume" style="width:40px;text-align:right">${vol}%</b></div></div>
      <div class="setRow"><span>💯 击杀分数跳动提示（COD 风格 +100 击杀 / 爆头 +25 分数弹出）</span>${tg('scorePop', st.scorePop !== false, '开启', '关闭')}</div>
      <div class="setRow"><span>🪪 击杀 / 阵亡名片提示（排位显示段位名片 · 屏幕中下方）</span>${tg('nameCard', st.nameCard !== false, '开启', '关闭')}</div>
      <div class="setRow"><span>随机背景音乐（大厅循环 ♪ · 开局音乐几秒后渐渐无声）</span>${tg('music', st.music !== false, '开启', '关闭')}</div>
      <div class="setRow"><span>战斗视角（V 键 / 左侧视角按钮）</span>${tg('thirdPerson', !st.thirdPerson, '第一人称', '第三人称', false, true)}</div>
      <div class="setRow"><span>反转 Y 轴（上下瞄准方向）</span>${tg('invertY', !st.invertY, '正常', '反转', false, true)}</div>
      <div class="setRow"><span>📱 触屏按键布局（自定义位置 / 大小 / 透明度）</span><div class="mini"><button class="miniB" data-act="openTouchLayout" style="border-color:rgba(99,226,255,.55);color:#bff3ff">🎛 编辑布局</button><button class="miniB" data-act="resetTouchLayout">恢复默认</button></div></div>
      <div class="miniNote" style="margin-top:-3px">手机端无需冲刺键：将左侧方向键<b>向前推到底（约 80% 幅度）自动触发冲刺</b>，松手或回推自动取消；点「编辑布局」可在预览中拖动任意按键位置、调大小与<b>按键透明度</b>。</div>
      <div class="setRow"><span>🎯 一键开镜开火（触屏：按「开火」自动先开镜再射击，松手收镜）</span>${tg('oneTapADS', !!st.oneTapADS, '开启', '关闭')}</div>
      <div class="setRow"><span>📱 CODM 风格简易触控（姿态合并 + 情境按钮）</span>${tg('touchSimple', st.touchSimple !== false, '开启', '关闭')}</div>
      <div class="miniNote" style="margin-top:-3px">开启后：半蹲 / 匍匐合并为「姿态」键（<b>点按蹲、长按趴</b>）；<b>奔跑 / 滑铲中该键会变成「滑铲」，轻点即滑铲</b>（不再单列滑铲键）；打针仅在受伤时出现、换弹仅在弹匣不足时出现，并支持打空自动换弹，大幅减少屏幕按钮遮挡。左侧「聊天」频道条也可在「编辑布局」里拖动挪位。</div>
      <div class="setRow"><span>🖥 HUD 信息透明度（血量 / 弹药 / 小地图 / 播报）</span><div class="mini"><input type="range" min="0.3" max="1" step="0.05" value="${st.hudAlpha != null ? st.hudAlpha : 1}" data-opt="hudAlpha"><b id="val_hudAlpha" style="width:38px;text-align:right">${Math.round((st.hudAlpha != null ? st.hudAlpha : 1) * 100)}%</b></div></div>
      <div class="setRow"><span>🖥 HUD 信息大小（血量 / 弹药 / 比分 / 小地图）</span><div class="mini"><input type="range" min="0.8" max="1.25" step="0.05" value="${st.hudScale != null ? st.hudScale : 1}" data-opt="hudScale"><b id="val_hudScale" style="width:38px;text-align:right">${Math.round((st.hudScale != null ? st.hudScale : 1) * 100)}%</b></div></div>
      <div class="setRow"><span>✨ 画质增强（SMAA 抗锯齿 · 基础光影 · 脏镜 / 太阳耀斑）</span>${tg('fxEnh', st.fxEnh !== false, '开启', '关闭')}</div>
      <div class="setRow"><span>📱 屏幕方向（横/竖屏都可玩）</span><div class="mini" style="flex:0 0 auto"><button class="miniB${st.autoLandscape !== false ? ' on' : ''}" data-act="setOpt" data-val="autoLandscape" data-opt="1" style="white-space:nowrap">横屏</button><button class="miniB${st.autoLandscape === false ? ' on' : ''}" data-act="setOpt" data-val="autoLandscape" data-opt="0" style="white-space:nowrap">竖屏</button></div></div>
      <div class="miniNote" style="margin-top:-3px">两种方向都不限制、不弹强制横屏遮罩：<b>横屏</b>＝手机竖持时自动旋转成横屏布局，横持原生横屏；<b>竖屏</b>＝保持手机真实竖屏布局，大厅 / 设置 / 部署 / 排位匹配 / 战斗全部可直接操作。随时切换，手机横竖拿都能玩。</div>
      <div class="setRow"><span>🎨 画质档位（分辨率上限 · 阴影 · 后处理 · 光效 · 星空）</span><div class="mini" style="flex-wrap:wrap;justify-content:flex-end">${((G.GFX_ORDER && G.GFX_ORDER.length) ? G.GFX_ORDER : ['low', 'mid', 'high', 'ultra', 'cinematic']).map(q => { const qp = (G.GFX_PRESETS && G.GFX_PRESETS[q]) || {}; return '<button class="miniB' + (st.quality === q ? ' on' : '') + '" data-act="setQuality" data-val="' + q + '" title="' + (qp.desc || '') + '">' + (qp.label || q) + '</button>'; }).join('')}</div></div>
      <div class="miniNote" style="margin-top:-3px">${((G.GFX_PRESETS && G.GFX_PRESETS[st.quality]) || {}).desc || ''}；档位越高，实时阴影、锐化 / 泛光 / 调色、镜头耀斑 / 月晕与夜空星量逐级增强。</div>
      ${Game.isTouch ? `<div class="setRow"><span>🔋 手机省电模式（降温 · 省电，触屏设备生效）</span>${tg('powerSave', st.powerSave !== false, '开启', '关闭')}</div>
      <div class="miniNote" style="margin-top:-3px">开启后：最高 <b>60 帧</b>、渲染精度上限降至 <b>1.0×</b>（像素量约减半）、关闭泛光 / 锐化 / 颗粒、镜头叠加画布降采样并在无耀斑时不再逐帧重绘、大厅 3D 背景 <b>30 帧</b>、切后台 / 熄屏自动暂停对局与渲染。关闭后按当前画质档与帧数上限满血运行（发热会明显增加）。</div>` : ''}
      <div class="setRow"><span>🎞 帧数上限（30 / 60 / 90 / 无限帧）</span><div class="mini">${[['30', '30帧'], ['60', '60帧'], ['90', '90帧'], ['unlimited', '无限帧']].map(([v, l]) => `<button class="miniB${(st.fpsCap || 'unlimited') === v ? ' on' : ''}" data-act="setFpsCap" data-val="${v}">${l}</button>`).join('')}</div></div>
      <div class="setRow"><span>🖥 分辨率（自动 = 动态分辨率保帧率）</span><div class="mini">${[['auto', '自动'], ['low', '流畅'], ['mid', '均衡'], ['high', '高清'], ['ultra', '超清']].map(([v, l]) => `<button class="miniB${(st.res || 'auto') === v ? ' on' : ''}" data-act="setResolution" data-val="${v}">${l}</button>`).join('')}</div></div>
      <div class="setRow"><span>🪟 窗口化设置（浏览器全屏 / 窗口）</span><div class="mini">${[['window', '窗口化'], ['fullscreen', '全屏']].map(([v, l]) => `<button class="miniB${(st.windowMode || 'window') === v ? ' on' : ''}" data-act="setWindowMode" data-val="${v}">${l}</button>`).join('')}</div></div>
      <div class="setRow"><span>操作说明</span><span style="font-size:10px;color:var(--dim);text-align:right;max-width:62%">${Game.isTouch ? '左摇杆移动 · 右半屏滑动瞄准 · 右侧开火/开镜/换弹/跳跃/翻越/切枪/手雷按钮 ·「💉」按钮打针回血（每次复活 3 次）·「滑铲」键快速滑铲 · 方向键向前推到底自动冲刺（无需奔跑键，松手自动解除） · 自动辅助只在上方本设置中开启（默认全关） · 左侧「一人称/三人称」切换视角 · 靠近任意掉落武器点「拾起更换」提示即可替换当前槽位（阵亡后恢复自有武器；设置可开自动拾取） · 左侧「（团队）/（全部）」按钮聊天（PC 也可按 J / K）' : 'WASD 移动 · 按住左 Shift 奔跑 · 鼠标瞄准 · 左键开火 · 右键开镜 · R 换弹 · 4 打针回血（每次复活 3 次）· 空格跳跃 / 面对矮障碍自动翻越 · 按住左 Shift 双手抱枪冲刺 · 双击左 Shift（第一次松开后 2 秒内再按）= 单手举枪战术冲刺（持续 5 秒 / 松开 Shift 后冷却 3 秒，超时自动转普通冲刺）· 按住冲刺键 + C 滑铲（滑铲中按空格可滑铲跳）· 单独 C 蹲下 · Z 趴下 · 1/2/3 或鼠标滚轮切枪 · F 拾起更换武器 / 上下车 · G 手雷 · Q 战术弹 · E 连杀奖励 · X 扫描 · V 切换第一/第三人称 · 长按 Tab 战况（松开即关）· J 团队聊天 / K 全部聊天 · Alt 三选一（1/2/3 选择，排位/爆破/军备禁用）· Esc 暂停 · 自动辅助只在本设置中开启（默认全关）'}</span></div>
      <div class="setRow" style="opacity:.6;border-top:1px dashed rgba(255,255,255,.12);padding-top:7px;margin-top:2px"><span>🔓 隐藏功能 · 一键解锁 <span style="font-size:9px;color:var(--dim)">（武器 / 名片 / 角色 / 枪皮肤）</span></span><div class="mini"><button class="miniB" data-act="hiddenUnlockAll" style="font-size:9px;padding:4px 8px;border-color:rgba(255,210,74,.45);color:#ffd24a">${G.S.unlockAll ? '✓ 已全部解锁' : '一键解锁全部'}</button></div></div>
      <div class="setRow"><span>重置存档（不可恢复）</span><div class="mini"><button class="miniB" data-act="${this.resetArmed ? 'resetSave2' : 'resetSave1'}" style="${this.resetArmed ? 'background:#c9333a;color:#fff;border-color:#c9333a' : ''}">${this.resetArmed ? '再次点击确认重置' : '重置存档'}</button></div></div>`;
    const accOn = G.Acc && G.Acc.session;
    const tabBar = `<div class="setTabs">
      <button class="setTab${tab === 0 ? ' on' : ''}" data-act="settingsTab" data-val="0">🎮 游戏设置</button>
      <button class="setTab${tab === 1 ? ' on' : ''}" data-act="settingsTab" data-val="1">☁ 账号与云同步${accOn ? ' · 已登录' : ''}</button>
      <button class="setTab${tab === 2 ? ' on' : ''}" data-act="settingsTab" data-val="2">⌨ 键位设置</button>
    </div>`;
    const body = tabBar + (tab === 1 ? this.accBody() : (tab === 2 ? keyBody : gameBody));
    const sub = tab === 1 ? '注册账号 / 密码登录 / 记住密码 / 忘记密码找回 / 绑定邮箱 / 电脑手机云同步' : (tab === 2 ? 'PC 键位自定义 · 点击键位 → 按下新键' : '所有自动辅助默认关闭 · 只能在这里手动开启');
    this.openModal('设置', sub, body, [{ label: '完成', fn: () => { this.resetArmed = false; this.closeModal(); this.refreshMenu(); } }]);
  },

  /* ============================ 第 26 批：设置第二栏「账号与云同步」 ============================ */
  accBackupHtml() {
    return `<div class="accSub">💾 永久备份码（云端缓存约 12 小时；长期不玩或换设备时用它永久恢复）</div>
      <textarea id="accBackupBox" class="accBox" rows="3" placeholder="点击「导出到文本框」生成备份码；换设备时把备份码粘贴到这里再点「导入」">${escapeHtml(this._accBackupText || '')}</textarea>
      <div class="accBtnRow">
        <button class="accBtn" data-act="accExportBackup">📤 导出到文本框</button>
        <button class="accBtn" data-act="accImportBackup">📥 从文本框导入</button>
        <button class="accBtn ghost" data-act="accCopyBackup">复制备份码</button>
      </div>`;
  },
  accBody() {
    const A = G.Acc; const st = A ? A.status() : { logged: false };
    const mode = this.accMode || 'login';
    if (st.logged) return this.accLoggedHtml(st);
    if (mode === 'forgot') return this.accForgotHtml();
    const reg = mode === 'register';
    return `<div class="accTabs">
        <button class="accTab${!reg ? ' on' : ''}" data-act="accMode" data-val="login">登录</button>
        <button class="accTab${reg ? ' on' : ''}" data-act="accMode" data-val="register">注册新账号</button>
      </div>
      <div class="miniNote">☁ 账号存档使用 <b>AES-GCM 加密</b>（密码与找回码各自派生密钥包裹，云端只存密文，无法看到你的账号内容），通过公共云端中转实现<b>电脑端 / 手机端跨端同步</b>。云端缓存约 12 小时，每次登录 / 对局 / 打开页面定时自动续期；长期不玩请导出永久备份码。</div>
      <div class="accRow"><label>账号</label><input id="accUser" class="accInp" maxlength="20" placeholder="2-20 位字母 / 数字 / 中文 / 下划线" value="${escapeHtml(this._accUserDraft || '')}" autocomplete="username" data-acc-in="1"></div>
      <div class="accRow"><label>密码</label><input id="accPw" class="accInp" type="password" maxlength="32" placeholder="至少 4 位" autocomplete="${reg ? 'new-password' : 'current-password'}" data-acc-in="1"></div>
      ${reg ? `<div class="accRow"><label>确认密码</label><input id="accPw2" class="accInp" type="password" maxlength="32" placeholder="再输入一次密码" autocomplete="new-password" data-acc-in="1"></div>` : ''}
      <label class="accChk"><input id="accRemember" type="checkbox" checked> 记住密码（本机自动登录；不保存明文密码，仅用本机设备密钥包裹）</label>
      <div class="accBtnRow">
        ${reg ? `<button class="accBtn primary" data-act="accRegister">注册并上传云端</button>` : `<button class="accBtn primary" data-act="accLogin">登录并同步存档</button><button class="accBtn ghost" data-act="accMode" data-val="forgot">忘记密码？</button>`}
      </div>
      ${reg ? `<div class="miniNote" style="color:#ffc46b">注册成功后会生成 8 位<b>找回码</b>（只显示并保存在本机），请立刻抄写：忘记密码时必须凭找回码才能恢复云端旧存档。</div>` : ''}
      ${this.accBackupHtml()}`;
  },
  accLoggedHtml(st) {
    const A = G.Acc; const rec = (A._accounts && A._accounts[st.u]) || {};
    const em = rec.email || '';
    const emailEditing = !em || this._accEmailEdit;
    const emailHtml = emailEditing ? `
      <div class="accRow"><label>邮箱</label><input id="accEmail" class="accInp" type="email" maxlength="60" placeholder="name@example.com" value="${escapeHtml(this._accEmailDraft || '')}" data-acc-in="1"></div>
      <div class="accBtnRow"><button class="accBtn" data-act="accEmailSendCode">发送验证码</button>${this._accEmailCode ? `<span class="accCode">验证码（演示环境直接显示）：<b>${this._accEmailCode}</b></span>` : ''}${em ? `<button class="accBtn ghost" data-act="accEmailCancel">取消更换</button>` : ''}</div>
      ${this._accEmailCode ? `<div class="accRow"><label>验证码</label><input id="accEmailCode" class="accInp" maxlength="6" placeholder="输入 6 位验证码" data-acc-in="1"><button class="accBtn primary" data-act="accEmailBind">确认绑定</button></div>` : ''}` :
      `<div class="accRow"><label>绑定邮箱</label><span class="accOk">✓ ${escapeHtml(em)}</span><button class="accBtn ghost" data-act="accEmailEdit">更换邮箱</button></div>`;
    const syncTxt = st.uploading ? '正在上传…' : (st.dirty ? '有改动待上传（约 2.5 秒内自动上传）' : '已同步');
    const last = st.lastSync ? new Date(st.lastSync).toLocaleString() : '—';
    return `<div class="accCard">
        <div class="accAv">👤</div>
        <div class="accWho"><b>${escapeHtml(st.u)}</b>
          <small>已登录 · ${st.autoSync ? '自动云同步开启' : '自动云同步关闭'} · ${syncTxt}</small>
          <small>上次同步：${escapeHtml(last)}</small>
        </div>
      </div>
      <div class="accBtnRow">
        <button class="accBtn primary" data-act="accSyncNow">☁ 立即上传云端</button>
        <button class="accBtn" data-act="accPull">⬇ 从云端拉取存档</button>
        <button class="accBtn ghost" data-act="accLogout">退出登录</button>
      </div>
      <div class="setRow"><span>自动云同步（对局结束 / 设置 / 装备变化后 2.5 秒自动上传最新存档）</span><div class="mini"><button class="miniB${st.autoSync ? ' on' : ''}" data-act="accAutoSync" data-val="1">开启</button><button class="miniB${!st.autoSync ? ' on' : ''}" data-act="accAutoSync" data-val="0">关闭</button></div></div>
      ${st.lastError ? `<div class="miniNote" style="color:#ff8a7a">上次云同步失败：${escapeHtml(st.lastError)}（本机存档已保存，将自动重试，也可点「立即上传云端」手动重试）</div>` : ''}
      <div class="accSub">📧 绑定邮箱（忘记密码 / 找回账号验证）</div>
      ${emailHtml}
      <div class="accSub">🔑 找回码</div>
      <div class="accRow"><label>我的找回码</label>${st.recCode ? `<span class="accCode"><b>${escapeHtml(st.recCode)}</b></span>` : `<span class="miniNote" style="margin:0">本机未缓存找回码（注册时抄写的 8 位码仍然有效；云端只保存加密后的找回码校验数据）</span>`}</div>
      <div class="miniNote">忘记密码时：在登录页点「忘记密码？」→ 查询账号 → 输入此找回码 + 新密码即可恢复云端旧存档。若找回码遗失但已绑定邮箱，可用邮箱验证码重置密码（会重建密钥并覆盖云端存档，使用当前设备存档）。</div>
      ${this.accBackupHtml()}`;
  },
  accForgotHtml() {
    const f = this._accForgot;
    let inner = `<div class="miniNote">忘记密码找回：先输入账号并点「查询账号」。<br>① 有<b>找回码</b>：输入找回码 + 新密码 → 解出原密钥，保留并恢复云端旧存档；<br>② 找回码遗失但<b>已绑定邮箱</b>：发送邮箱验证码 → 验证后重置密码（重建密钥并覆盖云端，使用当前设备存档，旧云端密文作废）；<br>③ 邮箱验证码为演示校验：当前环境无邮件服务器，验证码会直接显示在下方。</div>
      <div class="accRow"><label>账号</label><input id="accForgotUser" class="accInp" maxlength="20" placeholder="要找回的账号" value="${escapeHtml(this._accForgotUser || '')}" data-acc-in="1"><button class="accBtn" data-act="accFind">查询账号</button></div>`;
    if (f && f.ok) {
      inner += `<div class="miniNote" style="color:#9fe4ff">已找到账号「${escapeHtml(f.u)}」 · 绑定邮箱：${f.email ? escapeHtml(f.email) : '未绑定'} · 来源：${f.fromCloud ? '云端' : '本机缓存'}</div>`;
      if (f.email) {
        inner += `<div class="accRow"><label>邮箱验证码</label><input id="accFEmailCode" class="accInp" maxlength="6" placeholder="6 位验证码" data-acc-in="1"><button class="accBtn" data-act="accRecSendCode">发送验证码</button></div>
          ${this._accRecCodeSent ? `<div class="accCode">验证码（演示环境直接显示）：<b>${this._accRecCodeSent}</b></div>` : ''}`;
      }
      inner += `<div class="accRow"><label>找回码（选填）</label><input id="accFRecCode" class="accInp" maxlength="10" placeholder="形如 ABCD-EFGH" value="${escapeHtml(this._accFRecCode || '')}" data-acc-in="1"></div>
        <div class="accRow"><label>新密码</label><input id="accFPw" class="accInp" type="password" maxlength="32" placeholder="至少 4 位" data-acc-in="1"></div>
        <div class="accRow"><label>确认新密码</label><input id="accFPw2" class="accInp" type="password" maxlength="32" placeholder="再输入一次" data-acc-in="1"></div>
        <label class="accChk"><input id="accFRemember" type="checkbox" checked> 重设后用新密码记住密码（本机自动登录）</label>
        <div class="accBtnRow"><button class="accBtn primary" data-act="accForgotReset">${f.email ? '找回 / 重设密码' : '用找回码重设密码'}</button></div>`;
    }
    inner += `<div class="accBtnRow"><button class="accBtn ghost" data-act="accMode" data-val="login">← 返回登录</button></div>${this.accBackupHtml()}`;
    return inner;
  },
  async accAct(act, val) {
    const A = G.Acc; if (!A) return;
    const valOf = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
    const chkOf = (id, d) => { const el = document.getElementById(id); return el ? !!el.checked : d; };
    const rerender = () => this.keepScroll(() => this.openSettings());
    if (act === 'accMode') {
      this._accUserDraft = valOf('accUser') || this._accUserDraft || '';
      this.accMode = (val === 'register' || val === 'forgot') ? val : 'login';
      if (this.accMode !== 'forgot') { this._accForgot = null; this._accRecCodeSent = ''; }
      this._accEmailCode = ''; rerender(); return;
    }
    if (act === 'accEmailEdit') { this._accEmailEdit = true; this._accEmailDraft = ''; this._accEmailCode = ''; rerender(); return; }
    if (act === 'accEmailCancel') { this._accEmailEdit = false; this._accEmailCode = ''; this._accEmailDraft = ''; rerender(); return; }
    if (act === 'accAutoSync') { A.setAutoSync(val === '1'); this.toast(val === '1' ? '自动云同步已开启' : '自动云同步已关闭（已记住设置，刷新后仍保持关闭；仍可手动上传 / 拉取）'); rerender(); return; }
    if (act === 'accLogout') {
      A.logout(); this.accMode = 'login'; this._accEmailCode = ''; this._accEmailEdit = false; this._accEmailDraft = '';
      this.toast('已退出账号（本机存档保留，可随时重新登录）'); rerender(); return;
    }
    if (act === 'accCopyBackup') {
      const txt = valOf('accBackupBox') || this._accBackupText || '';
      if (!txt) { this.toast('请先点「导出到文本框」生成备份码'); return; }
      try { await navigator.clipboard.writeText(txt); this.toast('备份码已复制（含加密存档，请妥善保管）'); }
      catch (e) { const box = document.getElementById('accBackupBox'); if (box) { box.select(); try { document.execCommand('copy'); this.toast('备份码已复制'); } catch (e2) { this.toast('复制失败：请长按文本框手动全选复制'); } } }
      return;
    }
    if (this.accBusy) { this.toast('正在处理，请稍候…'); return; }
    this.accBusy = true;
    try {
      if (act === 'accLogin' || act === 'accRegister') {
        const u = valOf('accUser'), pw = valOf('accPw'), pw2 = valOf('accPw2'), rem = chkOf('accRemember', true);
        this._accUserDraft = u;
        if (!u.trim()) { this.toast('请输入账号'); return; }
        if (!pw) { this.toast('请输入密码'); return; }
        if (act === 'accRegister') {
          if (pw !== pw2) { this.toast('两次输入的密码不一致'); return; }
          this.toast('正在注册并加密上传云端…');
          const res = await A.register(u, pw, rem);
          if (!res.ok) { this.toast(res.error || '注册失败'); return; }
          sfx('rank'); this.accMode = 'login'; this._accUserDraft = '';
          this.toast(res.cloudOk ? ('注册成功！已加密上传云端 · 找回码 ' + res.recCode + '（请抄写保存）') : ('已在本机注册成功 · 找回码 ' + res.recCode + ' · 云端暂不可用：' + res.cloudError));
        } else {
          this.toast('正在登录并校验云端存档…');
          const res = await A.login(u, pw, rem);
          if (!res.ok) { this.toast(res.error || '登录失败'); return; }
          sfx('rank'); this._accUserDraft = '';
          this.toast('登录成功 · ' + (res.applied === 'cloud' ? '已同步云端存档' : '本机进度较新，已保留并准备上传') + (res.recCode ? ' · 找回码 ' + res.recCode : '') + (res.cloudErr && !res.cloud ? ' · 离线使用本机缓存' : ''));
          if (res.email) this._accEmailDraft = '';
          this.refreshMenu(); this.syncAutoButtons(true);
        }
        rerender(); return;
      }
      if (act === 'accFind') {
        const u = valOf('accForgotUser'); this._accForgotUser = u;
        if (!u.trim()) { this.toast('请输入要找回的账号'); return; }
        this.toast('正在查询账号…');
        const res = await A.findAccount(u);
        if (!res.ok) { this._accForgot = null; this.toast(res.error || '未找到账号'); }
        else {
          this._accForgot = res; this._accRecCodeSent = '';
          this.toast(res.email ? ('已找到账号，绑定邮箱：' + res.email) : '已找到账号（未绑定邮箱，请使用找回码重设密码）');
        }
        rerender(); return;
      }
      if (act === 'accRecSendCode') {
        const f = this._accForgot; if (!f || !f.ok || !f.email) { this.toast('该账号未绑定邮箱，请使用找回码'); return; }
        this._accFRecCode = valOf('accFRecCode') || this._accFRecCode || '';
        const code = String(Math.floor(100000 + Math.random() * 900000));
        this._accRecCodeSent = code;
        this.toast('邮箱验证码（演示环境无邮件服务，直接显示）：' + code); rerender(); return;
      }
      if (act === 'accForgotReset') {
        const f = this._accForgot; if (!f || !f.ok) { this.toast('请先查询账号'); return; }
        const rc = valOf('accFRecCode'), ec = valOf('accFEmailCode').trim(), np = valOf('accFPw'), np2 = valOf('accFPw2'), rem = chkOf('accFRemember', true);
        this._accFRecCode = rc;
        if (np.length < 4) { this.toast('新密码至少 4 位'); return; }
        if (np !== np2) { this.toast('两次输入的新密码不一致'); return; }
        const hasCode = rc.replace(/[^A-Za-z0-9]/g, '').length > 0;
        let verified = false;
        if (f.email && this._accRecCodeSent) {
          if (ec === this._accRecCodeSent) verified = true;
          else if (!hasCode) { this.toast('邮箱验证码不正确'); return; }
        }
        if (!hasCode && !verified) { this.toast(f.email ? '请输入找回码，或先点「发送验证码」完成邮箱验证' : '该账号未绑定邮箱，请输入 8 位找回码'); return; }
        this.toast('正在验证并重设密码…');
        const res = await A.forgotReset({ u: f.u, recCode: hasCode ? rc : '', emailVerified: verified, newPw: np, remember: rem });
        if (!res.ok) { this.toast(res.error || '重设密码失败'); return; }
        sfx('rank'); this._accForgot = null; this._accForgotUser = ''; this._accFRecCode = ''; this._accRecCodeSent = ''; this.accMode = 'login';
        this.toast('密码已重设并登录' + (res.mode === 'reset' ? ('（已重建密钥并覆盖云端 · 新找回码 ' + res.recCode + '，请抄写）') : '（云端旧存档保留）') + (res.cloudOk ? '' : ' · 云端上传失败，请稍后手动上传'));
        this.refreshMenu(); this.syncAutoButtons(true); rerender(); return;
      }
      if (act === 'accEmailSendCode') {
        const em = valOf('accEmail'); this._accEmailDraft = em;
        if (!A.validEmail(em)) { this.toast('请输入正确的邮箱地址（如 name@example.com）'); return; }
        const code = String(Math.floor(100000 + Math.random() * 900000));
        this._accEmailCode = code;
        this.toast('验证码已生成（演示环境无邮件服务，直接显示）：' + code); rerender(); return;
      }
      if (act === 'accEmailBind') {
        const em = this._accEmailDraft || valOf('accEmail'); const code = valOf('accEmailCode').trim();
        if (!this._accEmailCode) { this.toast('请先点「发送验证码」'); return; }
        if (code !== this._accEmailCode) { this.toast('验证码不正确，请重新输入'); return; }
        this.toast('正在绑定邮箱并同步云端…');
        const res = await A.setEmail(em);
        if (!res.ok) { this.toast(res.error || '绑定失败'); return; }
        this._accEmailEdit = false; this._accEmailCode = ''; this._accEmailDraft = '';
        this.toast(res.cloudOk ? '邮箱绑定成功并已同步云端' : ('邮箱已绑定到本机（云端同步失败：' + (res.cloudError || '网络问题') + '，可稍后点「立即上传云端」）'));
        rerender(); return;
      }
      if (act === 'accSyncNow') {
        this.toast('正在加密上传云端…');
        const r = await A.syncNow('manual');
        if (r.ok) this.toast('云同步成功：已上传 ' + r.chunks + ' 块加密存档（' + r.bytes + ' 字符）');
        else this.toast('云同步失败：' + (r.error || '请稍后重试'));
        rerender(); return;
      }
      if (act === 'accPull') {
        this.toast('正在从云端拉取存档…');
        const r = await A.pull();
        if (r.ok) { this.toast('已从云端拉取并应用最新存档'); this.refreshMenu(); this.syncAutoButtons(true); }
        else this.toast('拉取失败：' + (r.error || '请稍后重试'));
        rerender(); return;
      }
      if (act === 'accExportBackup') {
        const r = await A.exportBackup();
        if (!r.ok) { this.toast(r.error || '导出失败'); return; }
        this._accBackupText = r.text;
        this.toast('备份码已生成（' + r.bytes + ' 字符），请复制并妥善保存');
        rerender(); return;
      }
      if (act === 'accImportBackup') {
        const txt = valOf('accBackupBox') || this._accBackupText || '';
        this._accBackupText = txt;
        const r = A.importBackup(txt);
        if (!r.ok) { this.toast(r.error || '导入失败'); return; }
        this._accUserDraft = r.u;
        if (A.session) this.toast('已导入账号「' + r.u + '」的备份记录。若要使用它，请先退出当前账号，再用该账号密码登录');
        else { this.accMode = 'login'; this._accForgot = null; this.toast('备份码已导入本机：账号「' + r.u + '」，请输入密码登录恢复存档'); }
        rerender(); return;
      }
    } catch (e) {
      this.toast('操作失败：' + (e && e.message ? e.message : e));
    } finally { this.accBusy = false; }
  },

  /* ============================ 改名 ============================ */
  openRename() {
    const S = G.S;
    const body = `<div class="miniNote">输入新的作战代号（最多 10 个字）：</div><input type="text" id="renameInput" maxlength="10" value="${escapeHtml(S.name)}" placeholder="输入代号">`;
    this.openModal('修改代号', '当前：' + S.name, body, [
      { label: '取消', cls: 'ghost', fn: () => this.closeModal() },
      { label: '保存代号', fn: () => this.onModalClick({ target: { closest: () => ({ dataset: { act: 'renameSave', val: '' } }) } }) }
    ]);
  },

  /* 第 151 批：HUD 天气提示条（晴朗时隐藏；雨/雪/雾/黑夜显示图标 + 名称 + 提示） */
  setWeather(id) {
    const el = this.$ ? this.$('weatherChip') : null; if (!el) return;
    const W = (G.WEATHER_MAP && G.WEATHER_MAP[id]) || null;
    if (!W || W.id === 'clear') { el.style.display = 'none'; el.textContent = ''; el.dataset.weather = 'clear'; el.classList.remove('on'); return; }
    el.style.display = 'block'; el.classList.add('on'); el.dataset.weather = W.id;
    el.textContent = (W.icon || '') + ' ' + (W.name || '') + (W.hint ? ' · ' + W.hint : '');
  },

  /* ============================ 屏幕切换 ============================ */
  showScreen(name) {
    if (this.hideBoard) this.hideBoard();
    if (name !== 'results') this.hideMatchEnd && this.hideMatchEnd();
    if (name !== 'hud') { const _ac = this._els.actCards || (typeof document !== 'undefined' ? document.getElementById('actCards') : null); if (_ac && _ac.children.length) _ac.innerHTML = ''; }
    const _hudE = this.$('hud'); if (_hudE) _hudE.classList.remove('endBanner');
    document.body.classList.remove('endBanner');
    const _rsE = this.$('results'); if (_rsE) { _rsE.classList.toggle('on', name === 'results'); if (name === 'results') _rsE.classList.remove('pending'); }
    ['menu', 'deploy', 'hud', 'results'].forEach(s => { if (s === 'results') return; const el = this.$(s); if (el) el.classList.toggle('on', s === name); });
    const touch = this.$('touch'); if (touch) touch.classList.toggle('on', name === 'hud' && Game.isTouch);
    if (name === 'hud' && Game.isTouch) this.applyTouchLayout();
    // 第 83 批：电脑端游戏内按键提示文字（奔跑 / 开镜 / 换弹 …）全部删掉，不再刷屏
    const pc = this.$('pcHint'); if (pc) { pc.style.display = 'none'; if (pc.textContent) pc.textContent = ''; }
    const pa = this.$('pcAssist'); if (pa) pa.style.display = 'none'; // 第 9 批：游戏内底部自动开关全部隐藏，只能在大厅设置开启
    if (name !== 'hud') { this.setScope(false); if (this.setDeathCam) this.setDeathCam(false); const sr1 = this.$('sightRet'); if (sr1) { sr1.classList.remove('on'); sr1._on = false; } }
    if (name === 'menu' && this.hideKillCard) this.hideKillCard();
    this.screen = name;
    if (this.modalOpen && name !== 'hud' && name !== 'results') { this.$('modal').classList.remove('on'); this.modalOpen = false; this.groupPickerOpen = false; this.$('modal').classList.remove('battleGroupPick'); }
  },
  onBattleStart() {
    this.hideBoard();
    if (this.hideMatchEnd) this.hideMatchEnd();
    this.$('killfeed').innerHTML = '';
    const bc = this.$('botChat'); if (bc) bc.innerHTML = '';
    this.$('hitmarker').style.opacity = 0;
    this.$('hurtVig').style.opacity = 0; this.$('dmgDir').style.opacity = 0;
    this.$('countdown').classList.add('hide'); this.cdShown = -1;
    this.$('spawnOv').classList.remove('on');
    { const _sn0 = this.$('spawnNow'); if (_sn0) _sn0.style.display = 'none'; }
    this.$('banner').classList.remove('on');
    this.$('scopeVig').style.display = 'none';
    { const sr0 = this.$('sightRet'); if (sr0) { sr0.classList.remove('on'); sr0._on = false; } }   // 第 45 批：重置镜上准星
    { const ch0 = this.$('crosshair'); ch0.style.opacity = 1; ch0._sp = false; ch0.classList.remove('sprintDot'); }
    if (this.setDeathCam) this.setDeathCam(false);
    this.syncStanceBtns();
    this.hitT = 0; this.hurtT = 0; this.mmT = 0;
    for (const id in this._els) { const el = this._els[id]; if (el && el._t !== undefined) el._t = undefined; }
    // 重置触屏按钮
    ['btnAutoPath', 'btnAutoBattle', 'btnSmart', 'btnSmartADS', 'btnAutoFire', 'btnADS', 'btnSprint'].forEach(id => { const el = this.$(id); if (el) el.classList.remove('on'); });
    if (Game.input) { Game.input.sprintHeld = false; Game.input.sprintTouch = false; }
    const p = Game.player;
    if (p) { this.$('btnADS').classList.toggle('on', !!p.adsHeld); }
    this.syncAutoButtons(true);
    this.syncViewBtn(true);
  },

  /* ============================ HUD 帧更新 ============================ */
  setScope(on) {
    this.scopeOn = !!on;
    const sv = this.$('scopeVig'); if (!sv) return;
    const v = on ? 'block' : 'none';
    if (sv.style.display !== v) sv.style.display = v;
  },
  hitmarker(head, kill, dmg, dist) {
    const el = this.$('hitmarker'); if (!el) return;
    el.style.opacity = 1;
    // 第 60 批：普通命中白 / 爆头金黄 / 目标被击杀瞬间才显示红色骷髅击杀图标
    el.classList.toggle('head', !!head && !kill);
    el.classList.toggle('kill', !!kill);
    el.style.transition = 'none';
    el.style.transform = 'translate(-50%,-50%) rotate(45deg) scale(' + (kill ? 1.45 : (head ? 1.32 : 1.15)) + ')';
    this.hitT = kill ? 0.34 : (head ? 0.25 : 0.20);
    // 第 74 批：击杀骷髅头改到分数提示上方（右→左滑入，最多 3 个，最旧淡出）
    if (kill) this.killSkullIcon(!!head);
    // 第 73 批：命中伤害数字 + 远距离提示（大战场 60m+ 命中不再“没反馈”）
    const hm = this.$('hitDmg');
    if (hm && dmg > 0 && !kill) {   // 第 75 批：击杀时由骷髅头 + 分数提示表达，避免与骷髅挤在同一区域
      hm.className = kill ? 'kill' : (head ? 'head' : '');
      hm.innerHTML = '-' + Math.max(1, Math.round(dmg)) + (dist >= 45 ? '<small>' + Math.round(dist) + 'm</small>' : '');
      hm.style.animation = 'none'; void hm.offsetWidth;
      hm.style.animation = 'hitDmgPop .62s ease-out forwards';
    }
  },
  /* 第 74 批：击杀骷髅头堆叠 —— 从右往左依次出现，最多 3 个，最新在前、最旧的消失 */
  killSkullIcon(head) {
    const box = this.$('killSkull'); if (!box) return;
    const it = document.createElement('div');
    it.className = 'ksItem' + (head ? ' hs' : '');
    it.innerHTML = head ? G.SKULL_SVG_HS : G.SKULL_SVG;   // 第 96 批：战地 V 风格头骨，普通白色 / 爆头橙色带闪电镂空
    box.appendChild(it);                    // 最新追加在右端，旧的自动往左推
    while (box.children.length > 3) box.removeChild(box.firstChild);   // 最旧的先消失
    setTimeout(() => { if (it.parentNode) it.parentNode.removeChild(it); }, 2600);
    this._skullCount = (this._skullCount || 0) + 1;
  },
  /* 第 60 批：COD16 风格击杀分数跳动提示（+100 击杀 / 爆头 +25 等分数滚动弹出；受设置 scorePop 开关控制） */
  scorePop(items) {
    if (!G.S || !G.S.settings || G.S.settings.scorePop === false) return;
    const box = this.$('scorePop'); if (!box) return;
    items = Array.isArray(items) ? items.filter(Boolean) : [];
    if (!items.length) return;
    const total = items.reduce((s, it) => s + (it.val || 0), 0);
    const mainLabel = items[0].label || '击杀';
    const subs = [];
    items.forEach((it, i) => { if (i > 0) subs.push(it.label + (it.val ? ' +' + it.val : '')); (it.subs || []).forEach(x => { if (x) subs.push(x); }); });
    const row = document.createElement('div'); row.className = 'spRow';
    row.innerHTML = '<div class="spMain"><i>+</i><b>0</b><em>' + escapeHtml(mainLabel) + '</em></div>' + (subs.length ? '<div class="spSubs">' + subs.slice(0, 4).map(x => '<span>' + escapeHtml(x) + '</span>').join('') + '</div>' : '');
    box.appendChild(row);
    while (box.children.length > 3) box.removeChild(box.firstChild);   // 第 100 批：击杀分数最多同时显示 3 组
    const num = row.querySelector('b'), t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now()), dur = 420;
    const tick = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / dur));
      num.textContent = String(Math.round(total * (1 - Math.pow(1 - k, 3))));
      if (k < 1 && row.parentNode) requestAnimationFrame(tick);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(tick); else num.textContent = String(total);
    setTimeout(() => { if (row.parentNode) row.parentNode.removeChild(row); }, 2800);
  },
  /* 左上角人机聊天框 */
  chatPush(name, text, side, lang, channel) {
    if (Game && Game.mode === 'surv') return;   // 第 8 批：生存模式关闭聊天框
    const box = this.$('botChat'); if (!box) return;
    const d = document.createElement('div');
    d.className = 'ch' + (side === 'foe' ? ' foe' : side === 'foe2' ? ' foe2' : side === 'me' ? ' me' : '') + (channel === 'team' ? ' team' : '');
    if (channel) { const em = document.createElement('em'); em.className = 'chCh'; em.textContent = channel === 'team' ? '【团队】' : '【全部】'; d.appendChild(em); }
    const b = document.createElement('b'); b.textContent = name;   // 昵称本身已是该语言，不再追加以括号标注的语言标签
    const s = document.createElement('span'); s.textContent = text;
    d.appendChild(b); d.appendChild(s); box.appendChild(d);
    while (box.children.length > 5) box.removeChild(box.firstElementChild);
    setTimeout(() => { d.classList.add('fade'); setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 650); }, 9500);
  },
  /* 第 32 批：玩家聊天输入 —— J 团队 / K 全部，触屏有（团队）/（全部）按钮；输入时释放鼠标与按键，不暂停游戏 */
  openChatInput(channel) {
    if (Game.state !== 'battle' || Game.paused || this.modalOpen) return;
    if (Game.subState !== 'playing' && Game.subState !== 'spectate') return;
    if (Game.mode === 'surv') { this.toast('无尽生存模式已关闭聊天'); return; }
    const ch = channel === 'team' ? 'team' : 'all';
    this.chatChannel = ch; this.chatTyping = true;
    const bar = this.$('chatInputBar'), inp = this.$('chatInput'), tag = this.$('chatChannelTag');
    if (bar) { bar.classList.add('on'); bar.classList.toggle('all', ch === 'all'); }
    if (tag) tag.textContent = ch === 'team' ? '【团队】' : '【全部】';
    if (inp) { inp.value = ''; inp.placeholder = ch === 'team' ? '对队友说点什么…（回车发送 / Esc 取消）' : '对所有人说点什么…（回车发送 / Esc 取消）'; }
    const bt = this.$('btnChatTeam'), ba = this.$('btnChatAll');
    if (bt) bt.classList.toggle('act', ch === 'team'); if (ba) ba.classList.toggle('act', ch === 'all');
    // 呼出输入框时释放指针锁定、清空按键，避免打字触发移动 / 开火
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    if (Game.keys) { for (const k in Game.keys) Game.keys[k] = false; }
    if (Game.input) { Game.input.sprintLatch = false; Game.input.sprintHeld = false; Game.input.grenadeHold = false; }
    const p = Game.player; if (p) { p.fireHeld = false; p.adsHeld = false; this.mouseDown = false; this.mouseRight = false; }
    setTimeout(() => { try { if (inp) inp.focus(); } catch (e) {} }, 30);
  },
  closeChatInput(cancel) {
    this.chatTyping = false; this._chatComp = false;
    const bar = this.$('chatInputBar'); if (bar) bar.classList.remove('on');
    const inp = this.$('chatInput'); if (inp) { try { inp.blur(); } catch (e) {} }
    const bt = this.$('btnChatTeam'), ba = this.$('btnChatAll');
    if (bt) bt.classList.remove('act'); if (ba) ba.classList.remove('act');
  },
  sendChatInput() {
    const inp = this.$('chatInput'); const msg = inp ? inp.value : '';
    const ch = this.chatChannel || 'all';
    const ok = Game.playerSendChat ? Game.playerSendChat(msg, ch) : false;
    if (!String(msg || '').trim() || Game.mode === 'surv') { this.closeChatInput(true); return; }
    if (!ok && Game.mode !== 'surv' && this.toast) this.toast('消息未能发送（当前无法聊天）');
    this.closeChatInput(false);
    // PC：发送后自动回到瞄准锁定（若浏览器拒绝，点击画面即可恢复）
    if (!Game.isTouch && Game.canvas && Game.canvas.requestPointerLock) { try { const pl = Game.canvas.requestPointerLock(); if (pl && pl.catch) pl.catch(() => {}); } catch (e) {} }
  },
  /* 玩家击杀敌人：屏幕中下方弹出被击杀敌人的动态名片（含等级、军衔、排位段位、武器）；受设置 nameCard 开关控制 */
  killCard(victim, o) {
    if (Game && Game.mode === 'surv') return;   // 生存模式不弹名片
    if (G.S && G.S.settings && G.S.settings.nameCard === false) return;
    const box = this.$('killPop'); if (!box || !victim) return;
    o = o || {};
    const c = CARDS[victim.card != null && CARDS[victim.card] ? victim.card : 0] || CARDS[0];
    const tag = o.head ? '<span class="kpTag head">爆头 +25</span>' : o.melee ? '<span class="kpTag">近战击杀</span>' : o.explosive ? '<span class="kpTag">爆炸击杀</span>' : '<span class="kpTag ok">击杀 +100</span>';
    const sub = 'Lv.' + (victim.level || 1) + ' · ' + escapeHtml(victim.rankName || '') + (victim.tierLabel ? ' · ◆ ' + escapeHtml(victim.tierLabel) : '') + ' · <i class="kpGd">' + (victim.gender === 'female' ? '♀ 女兵' : '♂ 男兵') + '</i>';
    box.classList.remove('death');
    box.innerHTML = '<div class="kpL"><em>☠ 击杀</em><span>' + escapeHtml(o.weapon || '') + '</span>' + tag + '</div>' +
      cardHTML(c, victim.name, sub, 'big');
    box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
    clearTimeout(this._kpT); this._kpT = setTimeout(() => { box.classList.remove('on'); }, 3200);
  },
  /* 第 61 批：玩家阵亡后，屏幕中下方显示击败你的敌人名片（排位显示敌人段位名片；第三人称倒地镜头期间保持可见） */
  deathCard(killer, o) {
    if (Game && Game.mode === 'surv') return;
    if (G.S && G.S.settings && G.S.settings.nameCard === false) return;
    const box = this.$('killPop'); if (!box || !killer) return;
    o = o || {};
    const c = CARDS[killer.card != null && CARDS[killer.card] ? killer.card : 0] || CARDS[0];
    const wraw = o.weapon || killer.weapon || '';
    const wname = o.weaponName || (WMAP[wraw] ? WMAP[wraw].name : wraw);
    const sub = 'Lv.' + (killer.level || 1) + ' · ' + escapeHtml(killer.rankName || '') + (killer.tierLabel ? ' · ◆ ' + escapeHtml(killer.tierLabel) : '') + ' · <i class="kpGd">' + (killer.gender === 'female' ? '♀ 女兵' : '♂ 男兵') + '</i>';
    box.classList.add('death');
    box.innerHTML = '<div class="kpL"><em>☠ 阵亡</em><span>被敌人击败</span>' + (wname ? '<b class="kpW">' + escapeHtml(wname) + '</b>' : '') + (o.head ? '<span class="kpTag head">爆头</span>' : '') + '</div>' +
      cardHTML(c, killer.name, sub, 'big');
    box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
    clearTimeout(this._kpT); this._kpT = setTimeout(() => { box.classList.remove('on'); }, 3000);
  },
  hideKillCard() {
    clearTimeout(this._kpT);
    const box = this.$('killPop'); if (box) { box.classList.remove('on'); box.classList.remove('death'); }
  },
  /* 第 18 批：右侧中间名片播报 —— 玩家 / 人机使用连杀奖励、主动技能、投掷物、战术装备时，
     用使用者自己的名片（玩家=装备名片；人机=随机名片）在屏幕右侧中间弹出，2.8 秒后自动淡出 */
  actionCard(actor, label, text) {
    if (!actor) return;
    const g = (typeof Game !== 'undefined') ? Game : null;
    if (g && g.mode === 'surv') return;                 // 生存模式保持极简：不弹名片播报
    const box = this.$('actCards'); if (!box) return;
    const S = G.S, p = g && g.player;
    const isMe = !!actor.isPlayer;
    const ally = p ? (actor.team === p.team) : (actor.team === 0);
    const kind = isMe ? 'self' : (ally ? 'ally' : 'enemy');
    const role = isMe ? '你' : (ally ? '我方' : '敌方');
    let c;
    if (isMe) {
      const ci = S && S.loadout ? (S.loadout.card | 0) : 0;
      c = CARDS[ci] || CARDS[0];
    } else c = CARDS[actor.card != null && CARDS[actor.card] ? actor.card : 0] || CARDS[0];
    const nm = isMe && S && S.name ? S.name : (actor.name || '');
    const lv = actor.level || (isMe && S ? S.level : 1) || 1;
    const rk = actor.rankName || (isMe && S && S.char ? G.rankInfo().name : '');
    const gd = actor.gender || (isMe && S && S.char ? S.char.gender : 'male');
    const sub = 'Lv.' + lv + ' · ' + escapeHtml(rk) + (rk ? ' · ' : '') + (actor.tierLabel ? '◆ ' + escapeHtml(actor.tierLabel) + ' · ' : '') + (gd === 'female' ? '♀ 女兵' : '♂ 男兵');
    const d = document.createElement('div');
    d.className = 'acCard k-' + kind;
    d.innerHTML = '<div class="acHead"><em>' + role + '</em><b>' + escapeHtml((label ? label + ' · ' : '') + (text || '')) + '</b></div>' + cardHTML(c, nm, sub, '');
    // 同屏最多 2 条（触屏矮屏 1 条），新的在最上面，旧的自动淡出，避免挡住视野与按钮
    const _portrait = !!(g && g.isTouch && (g.vh || window.innerHeight) > (g.vw || window.innerWidth));   // 第 66 批：真竖屏也改为单条短横幅，避免压住聊天框/摇杆
    const maxN = (g && g.isTouch && ((g.vh || window.innerHeight) <= 480 || _portrait)) ? 1 : 2;   // 第 28 批：横屏旋转时按逻辑高度判断矮屏
    box.insertBefore(d, box.firstChild);
    while (box.children.length > maxN) { const old = box.lastChild; if (old && old.parentNode) old.parentNode.removeChild(old); }
    setTimeout(() => { d.classList.add('out'); setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 280); }, 2800);
  },
  clearActionCards() { const box = this.$('actCards'); if (box && box.children.length) box.innerHTML = ''; },
  killfeed(killerName, weaponName, victimName, killer, victim, head) {
    if (Game && Game.mode === 'surv') return;   // 第 8 批：生存模式隐藏击杀播报
    const box = this.$('killfeed'); if (!box) return;
    const d = document.createElement('div');
    const meInvolved = (killer && killer.isPlayer) || (victim && victim.isPlayer);
    d.className = 'kf' + (meInvolved ? ' me' : '') + (victim && victim.isPlayer ? ' dead' : '');
    // 配色：友军 = 青蓝，敌军 = 红，自己 = 金色高亮
    const role = a => !a ? 'foe' : a.isPlayer ? 'self' : (a.team === 0 ? 'ally' : a.team === 2 ? 'f3' : 'foe');
    const kr = killer && killer !== victim ? role(killer) : role(victim), vr = role(victim);
    d.innerHTML = killerName
      ? `<span class="u ${kr}">${escapeHtml(killerName)}</span><span class="w">[${escapeHtml(weaponName)}${head ? ' · 爆头' : ''}]</span><span class="v ${vr}">${escapeHtml(victimName)}</span>`
      : `<span class="u ${vr}">${escapeHtml(victimName)}</span><span class="w">阵亡</span>`;
    box.insertBefore(d, box.firstChild);
    while (box.children.length > 3) box.removeChild(box.lastChild);   // 第 100 批：击杀播报字体最多同时显示 3 组
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 4600);
  },
  hurtFrom(attacker, dmg) {
    const p = Game.player; if (!p) return;
    this.hurtT = 0.55;
    this.$('hurtVig').style.opacity = clamp(dmg / 45 + 0.25, 0.25, 0.9);
    const dd = this.$('dmgDir'); if (dd && attacker) {
      const dx = attacker.pos.x - p.pos.x, dz = attacker.pos.z - p.pos.z;
      const fwd = dx * (-Math.sin(p.yaw)) + dz * (-Math.cos(p.yaw));
      const right = dx * Math.cos(p.yaw) + dz * (-Math.sin(p.yaw));
      const deg = Math.atan2(right, fwd) * 180 / Math.PI;
      dd.firstElementChild.style.transform = 'rotate(' + deg.toFixed(0) + 'deg)';
      dd.style.opacity = 1;
    }
  },
  medal(text, kind) {
    const box = this.$('medals'); if (!box) return;
    const d = document.createElement('div'); d.className = 'md ' + (kind || ''); d.textContent = text;
    box.appendChild(d);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 1700);
  },
  // 第 15/44 批：复活 3 秒保护提示（玩家弹奖章；人机静默，HUD 底部保护条由 frame 统一刷新）
  showSpawnProtect(a) {
    if (a && a.isPlayer) this.medal('🛡 安全区复活 · ' + (G.SPAWN_PROTECT || 3) + ' 秒保护', 'cy');
  },
  /* ============================ 第 54 批：再来一局 · 重新随机匹配（不重玩当前地图） ============================ */
  nextRandomMapId(mode, curId) {
    let pool;
    pool = (G.modeMaps(mode) || []).slice();   // 第 177 批：按当前模式推荐地图池随机下一张
    if (!pool.length) pool = G.STD_MAPS.map(x => x.id);
    if (!pool.length) return curId;
    let cand = pool.filter(id => id !== curId);
    if (!cand.length) cand = pool;
    return choice(cand);
  },
  againBattle() {
    const cur = Object.assign({}, Game.cfg || {});
    if (this.mmRunning) this.stopMatchmaking(true);
    if (cur.training) { Game.startBattle(cur); return; }                     // 训练场保持选定地图重练
    if (cur.ranked) { this.startRankedMatch({ avoidMapId: cur.mapId }); return; }   // 排位：重新随机模式 + 随机地图匹配（避开刚才的地图）
    const mode = MMAP[cur.mode] ? cur.mode : 'tdm';
    const mapId = this.nextRandomMapId(mode, cur.mapId);                    // 普通 / 娱乐模式：保留当前模式，随机一张不同的地图
    G.S.loadout.lastMap = mapId; G.persist();
    Game.startBattle({ mode, mapId, diff: cur.diff, ranked: false, training: false, weather: G.rollWeatherId() });   // 第 151 批：再来一局重新随机天气
  },
  /* ============================ 排位随机地图匹配 ============================ */
  startRankedMatch(opts) {
    opts = opts || {};
    const avoidMapId = opts.avoidMapId || '';
    const isLadder = !!opts.ladder;
    const S = G.S, r = G.rankInfo();
    if (r.rank < 1) { this.toast('军衔达到 1 级后解锁排位赛'); return; }
    if (this.mmRunning) return;
    const ov = this.mmEl || this.buildMatchOverlay();
    const mmTitleEl = ov.querySelector('.mmTitle'); if (mmTitleEl) mmTitleEl.textContent = isLadder ? '天 梯 赛 · 随 机 匹 配' : '排 位 赛 · 随 机 匹 配';
    // 第 35 批：排位随机池只包含符合条件的竞技模式（10 种）；生存模式属于单人娱乐模式，移出排位池
    const modes = MODES.filter(m => m.ranked && m.id !== 'surv');
    const mode = choice(modes);
    // 第 177 批：排位也按抽中模式的推荐地图池随机（保留 G.STD_MAPS 兜底）
    const _mrec = G.modeMaps(mode.id);
    const poolAll = _mrec.length ? MAPS.filter(x => _mrec.includes(x.id)) : G.STD_MAPS;
    // 第 54 批：从结算「再来一局」进入时避开刚刚打过的地图（地图池 ≥2 时保证不再重玩同一张图）
    let mapPool = poolAll;
    if (avoidMapId) { const alt = poolAll.filter(x => x.id !== avoidMapId); if (alt.length) mapPool = alt; }
    const map = choice(mapPool);
    const isWar = mode.id === 'war' || mode.id === 'armor';
    const isArmor = mode.id === 'armor';
    const rule = G.rankedRule(S.rp);                  // 第 14/102 批：内部强度随段位提升，可见界面不展示难度档位
    const diff = rule.diff;
    const waitSec = rndInt(5, 20);                    // 第 25 批：排位匹配秒数 5~20 秒随机（更真实）
    this.mmPick = { mode: mode.id, mapId: map.id, diff, ranked: true, waitSec, ladder: isLadder };
    const tier = rule.tier || tierOf(S.rp);
    const pool = ['夜枭', '铁锤', '猎隼', '狼牙', '幽灵', '锋刃', '北辰', '孤鹰', '赤焰', '雷管', '寒鸦', '沙暴'];
    const foeA = choice(pool), foeB = choice(pool.filter(n => n !== foeA));
    const _sea = G.seasonOf(); const _boostTxt = rule.boostLabel ? ' · ' + rule.boostLabel : ''; ov.querySelector('.mmTier').textContent = '当前段位：' + tier.name + ' ' + tier.div + ' · ' + S.rp + ' RP' + _boostTxt + ' · 赛季 ' + _sea.id + '/' + (_sea.total || 6) + ' ' + (_sea.name || '');
    ov.querySelector('.mmVs').innerHTML = isArmor
      ? '蓝隼 <i>' + escapeHtml(S.name) + '</i> 等 6 人 &nbsp;VS&nbsp; <u style="color:#ff7078">赤焰·' + foeA + '·' + rndInt(10, 99) + '</u> 等 6 人 · 装甲战场 12 人 · 5 种载具'
      : (isWar
      ? '蓝隼 <i>' + escapeHtml(S.name) + '</i> 等 8 人 &nbsp;VS&nbsp; <u style="color:#ff7078">赤焰·' + foeA + '·' + rndInt(10, 99) + '</u> 等 8 人 / <u style="color:#ffd24a">沙暴·' + foeB + '·' + rndInt(10, 99) + '</u> 等 8 人 · 三方混战 24 人'
      : '我方 <i>' + escapeHtml(S.name) + '</i> 等 4 人 &nbsp;VS&nbsp; <u>' + foeA + '·' + rndInt(10, 99) + '</u> / <u>' + foeB + '·' + rndInt(10, 99) + '</u> 等 4 人');
    const L = ov.querySelectorAll('.mmLines div');
    L.forEach(x => { x.classList.remove('on'); const bb = x.querySelector('b'); if (bb) bb.textContent = ''; });
    const stEl = ov.querySelector('.mmState');
    const secEl = ov.querySelector('.mmSec');
    stEl.textContent = '正在搜索对手…';
    if (secEl) secEl.textContent = '匹配用时 0 秒 · 本局匹配时长 ' + waitSec + ' 秒';
    ov.classList.add('on');
    this.mmRunning = true;
    this.mmDone = false;
    this.mmStartT = performance.now();
    const totalMs = waitSec * 1000;
    const dots = ['正在搜索对手', '正在搜索对手 .', '正在搜索对手 . .', '正在搜索对手 . . .'];
    let di = 0;
    this.mmTimer = setInterval(() => {
      if (this.mmDone) return;   // 第 40 批：匹配成功后不再被搜索心跳覆盖
      di = (di + 1) % 4;
      const el = Math.min(waitSec, Math.floor((performance.now() - this.mmStartT) / 1000));
      stEl.textContent = dots[di];
      if (secEl) secEl.textContent = '匹配用时 ' + el + ' 秒 · 本局匹配时长 ' + waitSec + ' 秒';   // 第 36 批：匹配秒数只显示整数，不出现小数点
    }, 250);
    const at = frac => Math.round(totalMs * frac);
    this.mmTimers = [
      setTimeout(() => { L[0].classList.add('on'); L[0].querySelector('b').textContent = map.name + '（随机地图）'; sfx('ui'); }, at(0.22)),
      setTimeout(() => { L[1].classList.add('on'); L[1].querySelector('b').textContent = mode.name + ' · ' + mode.short + (rule.boostLabel ? ' · ' + rule.boostLabel : ''); sfx('ui'); }, at(0.42)),
      setTimeout(() => { L[2].classList.add('on'); L[2].querySelector('b').textContent = isArmor ? ('装甲战场 200×200（' + ARMOR_MAPS.length + ' 张随机图 · 各图载具编成不同）· 可破坏建筑/树木 · 5 种载具 · 5 秒重生') : (isWar ? '大战场 ' + mapPool.length + ' 图池：' + mapPool.map(x => x.name).join(' / ') : ('按本模式推荐地图池随机（' + mapPool.length + ' 张）· 全 ' + modes.length + ' 种排位模式随机')); sfx('ui'); }, at(0.58)),
      setTimeout(() => { L[3].classList.add('on'); L[3].querySelector('b').textContent = isArmor ? '🛡 装甲模式天梯双倍：胜利 RP ×2 · 经验 ×2 · 结算宝箱加成' : (isWar ? '🔥 大战场天梯双倍：胜利 RP ×2 · 经验 ×2' : (isLadder ? '天梯排位（抽中大战场/装甲模式即享 RP ×2 · 经验 ×2）' : '标准排位（抽中大战场/装甲模式即享 RP ×2 · 经验 ×2）')); sfx('ui'); }, at(0.72)),
      setTimeout(() => {
        this.mmDone = true;
        if (this.mmTimer) { clearInterval(this.mmTimer); this.mmTimer = null; }
        stEl.textContent = '匹配成功！已用时 ' + waitSec + ' 秒，即将进入战斗';
        if (secEl) secEl.textContent = '匹配用时 ' + waitSec + ' 秒 · 匹配成功';
        sfx('rank');
      }, Math.max(totalMs - 550, at(0.86))),
      // 第 40 批：成功提示停留约 1.35 秒再进入战场，保证看得清、不被心跳文字刷掉
      setTimeout(() => { const pick = this.mmPick; this.stopMatchmaking(true); this.launchRanked(pick); }, totalMs + 800)
    ];
  },
  stopMatchmaking(silent) {
    if (this.mmTimer) { clearInterval(this.mmTimer); this.mmTimer = null; }
    (this.mmTimers || []).forEach(t => clearTimeout(t)); this.mmTimers = [];
    this.mmRunning = false; this.mmDone = false;
    if (this.mmEl) this.mmEl.classList.remove('on');
    if (!silent) { sfx('ui'); this.toast('已取消匹配'); }
  },
  launchRanked(cfg) {
    G.S.loadout.lastMap = cfg.mapId; G.persist();
    Game.startBattle({ mode: cfg.mode, mapId: cfg.mapId, diff: cfg.diff, ranked: true, weather: G.rollWeatherId() });   // 第 151 批：排位同样随机动态天气
  },
  buildMatchOverlay() {
    const el = document.createElement('div'); el.id = 'mmOv';
    el.innerHTML = `<div class="mmBox">
      <div class="mmTitle">排 位 赛 · 随 机 匹 配</div>
      <div class="mmTier"></div>
      <div class="mmRing"><b>RP</b></div>
      <div class="mmState">正在搜索对手…</div>
      <div class="mmSec">匹配用时 0 秒 · 本局匹配时长 5–20 秒</div>
      <div class="mmLines"><div>随机地图：<b></b></div><div>随机模式：<b></b></div><div>地图池：<b></b></div><div>排位加成：<b></b></div></div>
      <div class="mmVs"></div>
      <button id="mmCancel" class="btn ghost">取消匹配</button>
    </div>`;
    // 第 28 批修复：排位匹配浮层必须挂在 #stage 内，随手机横屏整体一起旋转（挂 body 会停在竖屏方向）
    (document.getElementById('stage') || document.body).appendChild(el);
    el.querySelector('#mmCancel').addEventListener('click', (e) => { e.stopPropagation(); audioInit(); this.stopMatchmaking(); });
    this.mmEl = el; return el;
  },
  toast(msg) {
    const box = this.$('toast'); if (!box) return;
    const d = document.createElement('div'); d.className = 'toastI'; d.textContent = msg;
    box.appendChild(d);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 2800);
  },
  banner(title, sub, dur) {
    const el = this.$('banner'); if (!el) return;
    el.firstElementChild.textContent = title; el.lastElementChild.textContent = sub || '';
    el.classList.add('on');
    clearTimeout(this.bannerTO);
    this.bannerTO = setTimeout(() => el.classList.remove('on'), dur || 2500);
  },
  roundBanner(title, sub) { this.banner(title, sub, 2700); },
  flashWhite() {
    const el = this.$('whiteFlash'); if (!el) return;
    el.style.transition = 'none'; el.style.opacity = 1;
    requestAnimationFrame(() => { el.style.transition = 'opacity 1.1s'; el.style.opacity = 0; });
  },
  flashSpawn() {
    const el = this.$('spawnFlash'); if (!el) return;
    el.style.transition = 'none'; el.style.opacity = 0.9;
    requestAnimationFrame(() => { el.style.transition = 'opacity .9s'; el.style.opacity = 0; });
  },
  showKillcam(kc) {
    const el = this.$('kc'); if (!el) return;
    const wn = WMAP[kc.killerWeapon] ? WMAP[kc.killerWeapon].name : ({ frag: '破片手雷', incend: '燃烧瓶', semtex: '粘性炸药', streak_arty: '炮火支援', streak_heli: '武装直升机', streak_nuke: '战略核弹' }[kc.killerWeapon] || '未知武器');
    const distTxt = kc.explosive ? '' : (kc.dist ? ' · 距离 ' + Math.round(kc.dist) + ' 米' : '');
    const kcard = CARDS[kc.killerCard != null ? kc.killerCard : 0] || CARDS[0];
    // 第 8 批：生存模式回放不暴露敌人昵称 / 名片，只显示「敌方作战人员」+ 武器，更真实
    const _kcBody = kc.surv
      ? `<div class="kcMeta" style="margin-top:8px">敌方作战人员 · 无名氏<br>武器：<b>${escapeHtml(wn)}${kc.head ? ' · 爆头' : ''}${distTxt}</b></div>`
      : (cardHTML(kcard, kc.killerName, 'Lv.' + kc.level + ' · ' + escapeHtml(kc.rankName) + (kc.tierLabel ? ' · <span style="color:' + (kc.tierColor || '#ffd24a') + '">◆ ' + escapeHtml(kc.tierLabel) + '</span>' : ''), 'big kcCard') + `<div class="kcMeta">武器：<b>${escapeHtml(wn)}${kc.head ? ' · 爆头' : ''}${distTxt}</b></div>`);
    this.$('kcInfo').innerHTML = kc.killer ? `<div class="kcLbl">击败你的敌人</div>` + _kcBody : `<span>你被 ${escapeHtml(wn)} 击败了</span>`;
    this.$('kcKill').style.opacity = 1; this.$('kcKill').textContent = kc.killer ? '击杀者视角回放' : '回放中…';
    el.classList.add('on');
    const h = this.$('hud'); if (h) h.classList.add('kcDim');
  },
  hideKillcam() { const el = this.$('kc'); if (el) el.classList.remove('on'); const h = this.$('hud'); if (h) { h.classList.remove('kcDim'); h.classList.remove('deathCam'); } },
  /* 第 44 批：COD 风格第三人称倒地镜头 HUD 开关（取消死亡回放面板；仅隐藏战斗 HUD，保留简短阵亡提示） */
  setDeathCam(on) {
    const h = this.$('hud'); if (!h) return;
    h.classList.toggle('deathCam', !!on);
    if (on) { if (this.hideBoard) this.hideBoard(); this.setScope(false); }
  },
  setSpectate(name, count, actor, keep) {
    const bar = this.$('specBar'), h = this.$('hud'); if (!bar) return;
    if (!name) { bar.classList.remove('on'); if (h) h.classList.remove('spec'); this._specName = ''; return; }
    bar.classList.add('on'); if (h) h.classList.add('spec');
    this.$('specName').textContent = name + (actor ? ' · Lv.' + actor.level + ' ' + actor.rankName + (actor.tierLabel ? ' · ' + actor.tierLabel : '') : '');
    const round = Game.ms && Game.ms.round ? '第 ' + Game.ms.round + ' 回合 · ' : '';
    this.$('specCount').textContent = round + '存活队友 ' + count + ' 人 · 回合打完才结算';
  },
  showSpawnOv(text, t, total) {
    const el = this.$('spawnOv'); if (!el) return;
    if (!text) { el.classList.remove('on'); const b0 = this.$('spawnNow'); if (b0) b0.style.display = 'none'; return; }
    el.classList.add('on');
    // 第 100 批：复活倒计时 3 秒；电脑端提示按 F 立即复活，触屏显示「立即复活」按钮
    const pcHint = !Game.isTouch ? ' · 按 F 立即复活' : '';
    this.setText('spawnOvText', text + ' ' + Math.max(0, t).toFixed(1) + 's' + pcHint);
    const bar = this.$('spawnOvBar'); if (bar) bar.style.width = clamp((1 - t / total) * 100, 0, 100) + '%';
    const btn = this.$('spawnNow'); if (btn) btn.style.display = Game.isTouch ? 'inline-flex' : 'none';
  },
  showCountdown(t, text) {
    const el = this.$('countdown'); if (!el) return;
    if (t <= 0) { el.classList.add('hide'); this.cdShown = -1; return; }
    el.classList.remove('hide');
    const n = Math.ceil(t);
    if (n !== this.cdShown) { this.cdShown = n; el.firstElementChild.textContent = t > 0.8 ? String(n) : '开 战'; sfx('ui'); }
    const sub = this.$('cdSub'); if (sub) this.setText('cdSub', text || '');
  },

  /* ============================ 自动战斗按钮 ============================ */
  assistOn(k) {
    const st = G.S.settings;
    // 第 9 批：严格布尔值 —— 缺省 / undefined 一律视为关闭
    return !!st[k];
  },
  // 把某个辅助开关的存档值同步到当前玩家（战斗中即时生效，可随时关闭转为手动）
  applyAssistToPlayer(key) {
    const p = Game.player, st = G.S.settings; if (!p) return;
    if (key === 'autoPath') { p.autoPath = !!st.autoPath; p.path = null; }
    else if (key === 'autoBattle') { p.autoBattle = !!st.autoBattle; if (p.autoBattle) p.path = null; }
    else if (key === 'smart') p.smart = !!st.smart;
    else if (key === 'smartADS') p.smartAdsEn = !!st.smartADS;
    else if (key === 'smartFire') p.smartFireEn = !!st.smartFire;
    if (!p.smart && !p.autoBattle) { p.smartTarget = null; p.smartFire = false; p.smartADS = false; }
  },
  toggleAssist(key) {
    const p = Game.player, st = G.S.settings;
    if (!p || ASSIST_KEYS.indexOf(key) < 0) return;
    st[key] = !st[key];
    this.applyAssistToPlayer(key);
    // 关闭自动战斗时保留其它开关各自状态；开启自动战斗时 AI 接管全局
    G.persist();
    const on = !!st[key];
    this.toast(ASSIST_NAMES[key] + (on ? '已开启' : '已关闭') + (key === 'autoBattle' && on ? '：AI 接管全局' : ''));
    this.syncAutoButtons();
  },
  syncAutoButtons(force) {
    const p = Game.player; if (!p) return;
    const a1 = !!p.autoPath, a2 = !!p.autoBattle, a3 = !!(p.smart || p.autoBattle);
    const adsOn = a2 || !!p.smartAdsEn, fireOn = a2 || !!p.smartFireEn;
    const vals = { autoPath: a1, autoBattle: a2, smart: a3, smartADS: adsOn, smartFire: fireOn, autoLoot: !!G.S.settings.autoLoot };
    // 同步全部带 data-tog 的辅助按钮（第 9 批起游戏内底部已隐藏，仅保留状态同步逻辑）
    const btns = document.querySelectorAll('.abtn[data-tog]');
    for (const el of btns) { const on = !!vals[el.dataset.tog]; if (el._on !== on) { el._on = on; el.classList.toggle('on', on); } }
    const set = (id, on) => { const el = this.$(id); if (el) { if (el._on !== on) { el._on = on; el.classList.toggle('on', on); } } };
    set('btnAutoPath', a1); set('btnAutoBattle', a2); set('btnSmart', a3); set('btnSmartADS', adsOn); set('btnAutoFire', fireOn);
    let hint = '';
    if (p.autoBattle) hint = '⚡ 自动战斗：AI 接管移动 / 自动冲刺 / 滑铲 / 瞄准 / 射击 / 换弹 / 切枪 / 近战 / 手雷 / 战术弹 / 连杀 / 扫描 / 自动打针 / 自动拾枪（单个开关暂停生效）';
    else {
      const on = [];
      if (p.autoPath) on.push('🧭 自动寻路');
      if (p.smart) on.push('🎯 智能战斗（含自动打针 / 换弹 / 切枪 / 近战 / 手雷 / 战术弹 / 连杀 / 拾枪 / 滑铲 / 蹲姿 / 扫描）');
      if (p.smartAdsEn) on.push('🔍 智能开镜');
      if (p.smartFireEn) on.push('🔫 自动射击');
      if (G.S.settings.autoLoot) on.push('🎒 自动拾取掉落武器（更好的枪）');
      if (!on.length) hint = '🎮 纯手动模式：全部辅助已关闭，移动 / 瞄准 / 开镜 / 开火全由你掌控';
      else hint = '已开启：' + on.join(' + ') + (!p.smart && (p.smartAdsEn || p.smartFireEn) ? '（开镜 / 射击辅助需同时开启智能战斗才生效）' : '');
    }
    this.setText('autoHint', hint);
  },

  /* ============================ 触屏绑定 ============================ */
  bindTouch() {
    const self = this, G_ = Game;
    const joyZone = this.$('joyZone'), joyBase = this.$('joyBase'), joyKnob = this.$('joyKnob'), lookZone = this.$('lookZone');
    if (!joyZone) return;
    let joyId = null, joyOX = 0, joyOY = 0; const R = 48;
    const touchEl = this.$('hud');
    const setJoyBase = (x, y, show) => {
      // 第 28 批：旋转成横屏时，clientX/Y 是手机竖持屏幕坐标，需换算成 #stage 内逻辑坐标
      let lx, ly;
      if (G_.isLandRotated()) { const pt = G_.rotPoint(x, y); lx = pt.x; ly = pt.y; }
      else { const r = touchEl.getBoundingClientRect(); lx = x - r.left; ly = y - r.top; }
      joyBase.style.left = (lx - 52) + 'px'; joyBase.style.top = (ly - 52) + 'px'; joyBase.style.bottom = 'auto';
      joyKnob.style.left = (lx - 23) + 'px'; joyKnob.style.top = (ly - 23) + 'px'; joyKnob.style.bottom = 'auto';
      joyBase.style.opacity = show ? 0.95 : 0.55; joyKnob.style.opacity = show ? 1 : 0.6;
    };
    let joySprint = false;   // 第 60 批：方向键前推 ≥80% 触发冲刺，松手 / 回推解除（替代原奔跑键）
    joyZone.addEventListener('pointerdown', e => {
      if (joyId !== null) return;
      joyId = e.pointerId; joyOX = e.clientX; joyOY = e.clientY;
      try { joyZone.setPointerCapture(e.pointerId); } catch (err) {}
      setJoyBase(joyOX, joyOY, true);
      e.preventDefault();
    });
    joyZone.addEventListener('pointermove', e => {
      if (e.pointerId !== joyId) return;
      let dx = e.clientX - joyOX, dy = e.clientY - joyOY;
      const len = Math.hypot(dx, dy);
      if (len > R) { joyOX += (dx / len) * (len - R); joyOY += (dy / len) * (len - R); dx = e.clientX - joyOX; dy = e.clientY - joyOY; setJoyBase(joyOX, joyOY, true); }
      // 第 28 批：横屏旋转模式下把屏幕上的手指位移换算到横屏逻辑方向
      const rd = G_.rotDelta(dx, dy);
      G_.input.joyX = rd.dx / R; G_.input.joyY = -rd.dy / R;
      // 第 60 批：手机端冲刺改为方向键向前滑动到一定幅度触发
      const fy = G_.input.joyY;
      if (!joySprint && fy >= 0.8 && Math.abs(G_.input.joyX) < 0.72) {
        joySprint = true; G_.input.sprintTouch = true;
        if (G_.player && G_.player.alive) sfx('step');
      } else if (joySprint && fy < 0.35) {
        joySprint = false; G_.input.sprintTouch = false;
      }
      joyKnob.style.transform = '';
      e.preventDefault();
    });
    const joyEnd = e => {
      if (e.pointerId !== joyId) return;
      joyId = null; G_.input.joyX = 0; G_.input.joyY = 0;
      joySprint = false; G_.input.sprintTouch = false;
      const r = touchEl.getBoundingClientRect();
      joyBase.style.left = '26px'; joyBase.style.top = 'auto'; joyBase.style.bottom = 'calc(22px + env(safe-area-inset-bottom))';
      joyKnob.style.left = '55px'; joyKnob.style.top = 'auto'; joyKnob.style.bottom = 'calc(51px + env(safe-area-inset-bottom))';
      joyBase.style.opacity = 0.55; joyKnob.style.opacity = 0.6;
    };
    joyZone.addEventListener('pointerup', joyEnd); joyZone.addEventListener('pointercancel', joyEnd);
    joyZone.addEventListener('lostpointercapture', joyEnd);

    let lookId = null, lx = 0, ly = 0;
    lookZone.addEventListener('pointerdown', e => {
      if (lookId !== null) return;
      lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
      try { lookZone.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    lookZone.addEventListener('pointermove', e => {
      if (e.pointerId !== lookId) return;
      let dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      // 第 20 批：触屏采样异常帧（pointer capture 丢失后手指重新进入等）直接丢弃，不让视角瞬间甩飞
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      if (Math.abs(dx) > 220 || Math.abs(dy) > 220) return;
      // 第 28 批：横屏旋转模式下，屏幕滑动增量换算为逻辑横屏视角增量
      const rd = G_.rotDelta(dx, dy);
      const _tsens = (G.S && G.S.settings && G.S.settings.touchSens != null) ? Math.max(0.4, Math.min(2.2, +G.S.settings.touchSens || 1)) : 1;   // 第 133 批：触屏滑动灵敏度
      if (G_.state === 'battle' && !G_.paused && G_.subState === 'playing') G_.lookBy(rd.dx * 1.7 * _tsens, rd.dy * 1.7 * _tsens, 1);
      e.preventDefault();
    });
    const lookEnd = e => { if (e.pointerId === lookId) { lookId = null; try { lookZone.releasePointerCapture(e.pointerId); } catch (err) {} } };
    lookZone.addEventListener('pointerup', lookEnd); lookZone.addEventListener('pointercancel', lookEnd);
    lookZone.addEventListener('lostpointercapture', lookEnd);   // 第 20 批：捕获意外丢失时释放 lookId，防止后续触屏无法转动视角

    // 第 71 批：触屏操作全面改为 Pointer Events 即时触发。
    // 根因：Chrome 等多指环境下，一根手指按住方向摇杆时，另一根手指点按同一页面的按钮只会派发
    // pointerdown/pointerup，不会合成 click；旧版 btnADS / 换弹 / 打针 / 跳 / 滑铲 / 切枪 / 手雷 等
    // 只绑 click，导致“移动时无法开镜（松开摇杆静止才能开）”，其它动作键也有同类失灵隐患。
    // tapBtn：pointerdown 立即执行（支持多指并行），click 仅作键盘/鼠标/脚本 .click() 的兜底并去重。
    const tapBtn = (id, fn, opts) => {
      const el = this.$(id); if (!el) return;
      const o = opts || {};
      let lastPtr = 0;
      const run = (e) => {
        e.preventDefault();
        if (o.stop) e.stopPropagation();
        audioInit();
        if (o.uiSfx) sfx('ui');
        if (o.disabled && o.disabled()) return;
        fn(e);
      };
      if (o.phase === 'up') {
        // 打开弹窗/输入框类按钮在抬起时触发，并捕获该触点：避免鼠标尾随 click 打到刚弹出的层上
        let activeId = null;
        el.addEventListener('pointerdown', e => {
          if (e.button != null && e.button !== 0) return;
          if (activeId !== null) return;
          activeId = e.pointerId; e.preventDefault();
          try { el.setPointerCapture(e.pointerId); } catch (err) {}
        });
        const up = e => {
          if (activeId === null || e.pointerId !== activeId) return;
          activeId = null;
          try { if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch (err) {}
          lastPtr = performance.now(); run(e);
        };
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', e => { if (e.pointerId === activeId) activeId = null; });
      } else {
        el.addEventListener('pointerdown', e => {
          if (e.button != null && e.button !== 0) return;
          lastPtr = performance.now();
          run(e);
        });
      }
      el.addEventListener('click', e => {
        if (performance.now() - lastPtr < 650) { e.preventDefault(); if (o.stop) e.stopPropagation(); return; }   // 同一触点已由 pointer 事件处理
        run(e);
      });
    };
    // holdBtn：按住生效（开火）。捕获指针 + 记录 pointerId，避免手指轻微滑出按钮就断火，也避免多指串扰。
    const holdBtn = (id, down, up) => {
      const el = this.$(id); if (!el) return;
      let activeId = null;
      const press = e => {
        if (e.button != null && e.button !== 0) return;
        if (activeId !== null) return;
        activeId = e.pointerId;
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault(); audioInit(); down && down(e);
      };
      const release = e => {
        if (activeId === null) return;
        if (e && e.pointerId != null && e.pointerId !== activeId) return;
        activeId = null;
        try { if (e && e.pointerId != null && el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch (err) {}
        up && up(e);
      };
      el.addEventListener('pointerdown', press);
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
      if (!up) el.addEventListener('click', e => { e.preventDefault(); audioInit(); down && down(e); });
    };
    let fireOtAds = false;   // 第 83 批：本次按开火是否由「一键开镜开火」自动开的镜（松手时收镜）
    holdBtn('btnFire', () => {
      const p = G_.player; if (!p || G_.playerLocked || !p.alive) return;
      // 第 83 批：一键开镜开火 —— 设置开启且未开镜时，按下开火自动先开镜再射击；松手自动收镜
      if (G.S.settings.oneTapADS && !p.adsHeld) {
        p.adsHeld = true; fireOtAds = true;
        const ba = this.$('btnADS'); if (ba) ba.classList.add('on');
      }
      p.fireHeld = true;
    }, () => {
      const p = G_.player; if (!p) return;
      p.fireHeld = false;
      if (fireOtAds) {
        fireOtAds = false;
        if (p.adsHeld) { p.adsHeld = false; const ba = this.$('btnADS'); if (ba) ba.classList.remove('on'); }
      }
    });
    tapBtn('btnADS', () => {
      const p = G_.player; if (!p || G_.playerLocked || !p.alive) return;
      // 第 92 批：载具中「开镜」按钮 = 0.5× 变焦开关（与鼠标右键一致）
      if (p.vehicle) { G_.toggleVehicleZoom(p.vehicle); return; }
      p.adsHeld = !p.adsHeld; this.$('btnADS').classList.toggle('on', p.adsHeld); sfx('ui');
    });
    tapBtn('btnReload', () => { const p = G_.player; if (!p || G_.playerLocked || !p.alive) return; if (p.mag < p.wdef.mag && !p.reloading) p.startReload(); });
    // 第 29/41/42 批：触屏「打针」按钮（每次复活 3 次，效果与键盘 4 号键完全一致）
    tapBtn('btnMed', () => { const p = G_.player; if (!p || G_.playerLocked || !p.alive) return; p.tryMedInject(); });
    // 第 39 批：触屏点击拾取掉落武器（PC 端对应 F 键）
    tapBtn('pickupTip', e => { e.stopPropagation(); if (G_.tryPickupGun) G_.tryPickupGun(); }, { stop: true });
    tapBtn('btnJump', () => { const p = G_.player; if (p && !G_.playerLocked && p.alive) G_.input.jump = true; });
    // 第 7 批：触屏半蹲 / 匍匐按钮（第 71 批：全部改 tapBtn，移动中可正常触发）
    const stanceBtn = (id, st) => tapBtn(id, () => {
      const p = G_.player; if (!p || G_.playerLocked || !p.alive) return;
      p.setStance(p.stance === st ? 'stand' : st); sfx('step'); this.syncStanceBtns();
    });
    // 第 66 批：CODM 风格姿态键 —— 触点轻点切换半蹲，长按 0.36s 切换匍匐（桌面鼠标点击保持原逻辑；btnProne 在简易触控下隐藏）
    // 第 71 批：捕获该触点并记录 pointerId，避免多指操作时串扰/滑出按钮取消。
    {
      const el = this.$('btnCrouch');
      if (el) {
        let holdT = null, lpFired = false, lpCancel = false, activeId = null;
        const doStance = st => { const p = G_.player; if (!p || G_.playerLocked || !p.alive) return; p.setStance(p.stance === st ? 'stand' : st); sfx('step'); this.syncStanceBtns(); };
        // 第 83 批：简易触控下奔跑 / 滑铲中，轻点「半蹲」键 = 触发滑铲（该键此时已显示为「滑铲」）
        const crouchTap = () => {
          const p = G_.player; if (!p || G_.playerLocked || !p.alive) return;
          if (G.S.settings.touchSimple !== false && (p.sprinting || p.slideT > 0)) { G_.input.slide = true; sfx('step'); return; }
          doStance('crouch');
        };
        el.addEventListener('pointerdown', e => {
          if (e.pointerType === 'mouse') return;
          if (activeId !== null) return;
          activeId = e.pointerId;
          try { el.setPointerCapture(e.pointerId); } catch (err) {}
          e.preventDefault(); audioInit(); lpFired = false; lpCancel = false;
          if (holdT) clearTimeout(holdT);
          holdT = setTimeout(() => { holdT = null; if (lpFired || lpCancel) return; lpFired = true; doStance('prone'); }, 360);
        });
        const end = (e, cancel) => {
          if (e.pointerType === 'mouse' || activeId === null || e.pointerId !== activeId) return;
          activeId = null;
          try { if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch (err) {}
          if (holdT) { clearTimeout(holdT); holdT = null; }
          if (!cancel && !lpFired && !lpCancel) crouchTap();
          el._gestureT = performance.now();
        };
        el.addEventListener('pointerup', e => end(e, false));
        el.addEventListener('pointercancel', e => end(e, true));
        el.addEventListener('lostpointercapture', e => { if (activeId === e.pointerId) { activeId = null; if (holdT) { clearTimeout(holdT); holdT = null; } lpCancel = true; el._gestureT = performance.now(); } });
        el.addEventListener('click', e => {
          if (performance.now() - (el._gestureT || 0) < 500) return;   // 触屏手势已处理，避免二次切换
          e.preventDefault(); audioInit(); crouchTap();
        });
      }
    }
    stanceBtn('btnProne', 'prone');
    // 第 13 批：触屏滑铲按钮（按下即沿摇杆方向/面向方向滑铲）
    tapBtn('btnSlide', () => {
      const p = G_.player; if (!p || G_.playerLocked || !p.alive) return;
      G_.input.slide = true;
    });
    // 第 23 批：触屏「奔跑」键 —— 点击锁定 / 解除奔跑（开火、开镜、换弹、蹲趴、滑铲、重生时自动失效；摇杆向前推即可奔跑）
    tapBtn('btnSprint', () => {
      const p = G_.player; if (!p || !p.alive) return;
      G_.input.sprintTouch = !G_.input.sprintTouch;
      if (G_.input.sprintTouch) sfx('step');
      this.syncStanceBtns();
    });
    tapBtn('btnSwitch', () => { const p = G_.player; if (!p || G_.playerLocked) return; p.switchWeapon(); });
    tapBtn('btnGrenade', () => {
      const p = G_.player; if (!p || G_.playerLocked) return;
      if (p.lethalCd <= 0) p.throwGrenade('lethal'); else p.throwGrenade('tactical');
    });
    // 第 71 批：补齐「扫描」触屏按钮（旧版只有 HUD 文案，未绑定任何事件，点按无效）
    tapBtn('btnSkill', () => { G_.useScan(); });
    // 第 71 批：载具上/下车、连杀奖励、暂停、视角、聊天频道、配装条统一 tapBtn，多指移动中可点
    tapBtn('btnVeh', () => { if (G_.state === 'battle' && G_.subState === 'playing') G_.tryToggleVehicle(); }, { uiSfx: true });
    tapBtn('streakBtn', () => { if (G_.useStreak) G_.useStreak(); }, { uiSfx: true });
    tapBtn('btnPause', () => { if (G_.state === 'battle') this.pauseGame(); }, { uiSfx: true, phase: 'up' });
    tapBtn('btnView', () => { if (G_.state === 'battle') G_.toggleView(); }, { uiSfx: true });
    tapBtn('groupTip', () => { if (G_.state === 'battle' && this.openLoadoutGroupPicker) this.openLoadoutGroupPicker(); }, { uiSfx: true });
    tapBtn('spawnNow', () => { if (G_.state === 'battle' && G_.subState === 'respawning' && G_.doRespawn) G_.doRespawn(); }, { uiSfx: true, phase: 'up' });
    tapBtn('btnChatTeam', () => this.openChatInput('team'), { uiSfx: true, phase: 'up' });
    tapBtn('btnChatAll', () => this.openChatInput('all'), { uiSfx: true, phase: 'up' });
    tapBtn('chatSendBtn', () => this.sendChatInput(), { phase: 'up' });
    tapBtn('chatCancelBtn', () => this.closeChatInput(true), { uiSfx: true, phase: 'up' });
    // 第 6 批：统一为所有辅助开关按钮（移动端 5 个 + PC 5 个）绑定切换
    document.querySelectorAll('.abtn[data-tog]').forEach(el => {
      el.addEventListener('click', e => { e.preventDefault(); audioInit(); this.toggleAssist(el.dataset.tog); });
    });
    this.applyTouchLayout();
    window.addEventListener('resize', () => this.applyTouchLayout());
  },

  /* ============================ 第 60 / 66 批：触屏按键布局应用 + 可视化编辑器（位置 / 大小 / 透明度） ============================ */
  applyHudAlpha() {
    const a = Math.max(0.3, Math.min(1, (G.S && G.S.settings && G.S.settings.hudAlpha != null) ? +G.S.settings.hudAlpha : 1));
    const sc = Math.max(0.8, Math.min(1.25, (G.S && G.S.settings && G.S.settings.hudScale != null) ? +G.S.settings.hudScale : 1));
    const hud = this.$('hud'); if (hud) { hud.style.setProperty('--hudA', String(a)); hud.style.setProperty('--hudS', String(sc)); }
  },
  applyTouchLayout() {
    const stage = this.$('stage') || this.$('hud'); if (!stage) return;
    const W = stage.clientWidth || window.innerWidth || 800, H = stage.clientHeight || window.innerHeight || 450;
    const saved = (G.S && G.S.settings && G.S.settings.touchLayout && typeof G.S.settings.touchLayout === 'object') ? G.S.settings.touchLayout : {};
    const touch = this.$('touch');
    if (touch) { touch.dataset.custom = Object.keys(saved).length ? '1' : '0'; touch.classList.toggle('simple', G.S.settings.touchSimple !== false); }
    this.applyHudAlpha();
    TOUCH_BTN_DEFS.forEach(d => {
      const el = d.bar ? this.$('chatBar') : document.getElementById(d.id); if (!el) return;
      const c = saved[d.id] || {};
      if (d.bar) {
        // 第 83 批：聊天条只对触屏设备套用自定义位置（PC 保持 CSS 原位置）；未自定义时用 CSS 默认（手机上默认已在左上空白区，不压摇杆）
        if (!Game.isTouch) return;
        const hasBar = (typeof c.x === 'number' && isFinite(c.x)) && (typeof c.y === 'number' && isFinite(c.y));
        if (hasBar) {
          el.style.left = Math.round(Math.min(0.95, Math.max(0, c.x)) * W) + 'px';
          el.style.top = Math.round(Math.min(0.95, Math.max(0, c.y)) * H) + 'px';
        } else { el.style.left = ''; el.style.top = ''; }
        el.style.opacity = String(Math.min(1, Math.max(0.25, (typeof c.a === 'number' && isFinite(c.a)) ? c.a : 1)));
        return;
      }
      const x = Math.min(0.97, Math.max(0.03, (typeof c.x === 'number' && isFinite(c.x)) ? c.x : d.x));
      const y = Math.min(0.95, Math.max(0.05, (typeof c.y === 'number' && isFinite(c.y)) ? c.y : d.y));
      const s = Math.min(1.8, Math.max(0.5, (typeof c.s === 'number' && isFinite(c.s)) ? c.s : 1));
      const a = Math.min(1, Math.max(0.25, (typeof c.a === 'number' && isFinite(c.a)) ? c.a : 1));
      const bw = Math.round(d.size * s);
      el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.width = bw + 'px'; el.style.height = bw + 'px';
      el.style.left = Math.round(x * W - bw / 2) + 'px'; el.style.top = Math.round(y * H - bw / 2) + 'px';
      el.style.fontSize = Math.max(8, Math.round(d.fs * s)) + 'px'; el.style.whiteSpace = 'nowrap';
      el.style.setProperty('--ta', String(a));
    });
  },
  closeTouchLayout() {
    const box = this.$('touchEdit'); if (!box) return;
    box.classList.remove('on'); box.innerHTML = '';
    if (this._teCleanup) { try { this._teCleanup(); } catch (e) {} this._teCleanup = null; }
    this._teSel = null; this._teLayout = null;
  },
  openTouchLayout() {
    const S = G.S, box = this.$('touchEdit'), stage0 = this.$('stage'); if (!box || !stage0) return;
    if (!S.settings.touchLayout || typeof S.settings.touchLayout !== 'object') S.settings.touchLayout = {};
    const saved = S.settings.touchLayout;
    const lay = {};
    TOUCH_BTN_DEFS.forEach(d => {
      const c = saved[d.id] || {};
      lay[d.id] = {
        x: (typeof c.x === 'number' && isFinite(c.x)) ? c.x : d.x,
        y: (typeof c.y === 'number' && isFinite(c.y)) ? c.y : d.y,
        s: (typeof c.s === 'number' && isFinite(c.s)) ? Math.min(1.8, Math.max(0.5, c.s)) : 1,
        a: (typeof c.a === 'number' && isFinite(c.a)) ? Math.min(1, Math.max(0.25, c.a)) : 1
      };
      // 第 83 批：聊天条默认取当前实际位置（左上角归一化坐标），只可拖动位置 / 调透明度
      if (d.bar) {
        const hasBar = (typeof c.x === 'number' && isFinite(c.x)) && (typeof c.y === 'number' && isFinite(c.y));
        if (!hasBar) {
          const el0 = document.getElementById('chatBar'); const r0 = el0 ? el0.getBoundingClientRect() : null;
          const W0 = stage0.clientWidth || window.innerWidth || 844, H0 = stage0.clientHeight || window.innerHeight || 390;
          lay[d.id].x = (r0 && r0.width) ? Math.max(0, r0.left / W0) : d.x;
          lay[d.id].y = (r0 && r0.height) ? Math.max(0, r0.top / H0) : d.y;
        }
        lay[d.id].s = 1;
      }
    });
    this._teLayout = lay; this._teSel = null;
    box.innerHTML = `<div class="teHead"><b>📱 HUD 自定义 · 位置 / 大小 / 透明度</b><span>拖动任意圆形按键调整位置；点选按键后用滑块或 A- / A+ 调大小、用「透明」滑块调透明度。左侧为方向键区（前推 80% 自动冲刺）；CODM 简易触控下姿态键点按蹲、长按趴。</span></div>
      <div class="teStage" id="teStage"><div class="teMockJoy">方向键<br>前推冲刺</div></div>
      <div class="teBar">
        <span class="teSel" id="teSelName">未选中按键</span>
        <button type="button" data-te="minus" disabled>A-</button>
        <input type="range" id="teSize" min="50" max="180" step="5" value="100" disabled>
        <button type="button" data-te="plus" disabled>A+</button>
        <span class="teSizeVal" id="teSizeVal">100%</span>
        <span class="teLbl">透明</span>
        <input type="range" id="teAlpha" min="25" max="100" step="5" value="100" disabled>
        <span class="teSizeVal" id="teAlphaVal">100%</span>
        <button type="button" data-te="reset">恢复默认</button>
        <button type="button" data-te="cancel">取消</button>
        <button type="button" class="pri" data-te="save">保存并应用</button>
      </div>`;
    box.classList.add('on');
    const stage = box.querySelector('#teStage');
    const selName = box.querySelector('#teSelName'), slider = box.querySelector('#teSize'), sizeVal = box.querySelector('#teSizeVal');
    const btnMinus = box.querySelector('[data-te="minus"]'), btnPlus = box.querySelector('[data-te="plus"]');
    const aSlider = box.querySelector('#teAlpha'), aVal = box.querySelector('#teAlphaVal');
    const nodes = {};
    TOUCH_BTN_DEFS.forEach(d => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'teBtn'; b.dataset.id = d.id; b.textContent = d.label;
      stage.appendChild(b); nodes[d.id] = b;
    });
    const defOf = id => TOUCH_BTN_DEFS.find(x => x.id === id);
    const placeAll = () => {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 300;
      const k = Math.min(1.15, Math.max(0.62, W / 760));
      TOUCH_BTN_DEFS.forEach(d => {
        const c = lay[d.id], b = nodes[d.id], w = Math.max(26, Math.round(d.size * c.s * k));
        b.style.width = w + 'px'; b.style.height = w + 'px'; b.style.fontSize = Math.max(8, Math.round(d.fs * c.s * k)) + 'px';
        // bar 用左上角坐标 → 预览圆点（translate(-50%,-50%)）补半个身位
        b.style.left = (c.x * W + (d.bar ? w / 2 : 0)) + 'px'; b.style.top = (c.y * H + (d.bar ? w / 2 : 0)) + 'px';
        b.style.opacity = String(c.a != null ? c.a : 1);
        b.classList.toggle('sel', this._teSel === d.id);
      });
    };
    const syncSel = () => {
      const id = this._teSel; const c = id ? lay[id] : null; const d = id ? defOf(id) : null;
      selName.textContent = id ? ('已选：' + d.label) : '未选中按键';
      slider.disabled = !id; btnMinus.disabled = !id; btnPlus.disabled = !id; if (aSlider) aSlider.disabled = !id;
      if (c) { const pv = Math.round(c.s * 100); slider.value = String(pv); sizeVal.textContent = pv + '%'; const av = Math.round((c.a != null ? c.a : 1) * 100); if (aSlider) aSlider.value = String(av); if (aVal) aVal.textContent = av + '%'; } else { sizeVal.textContent = '100%'; if (aSlider) aSlider.value = '100'; if (aVal) aVal.textContent = '100%'; }
      TOUCH_BTN_DEFS.forEach(x => nodes[x.id].classList.toggle('sel', x.id === id));
    };
    const setScale = (v) => {
      if (!this._teSel) return; const d0 = defOf(this._teSel); if (d0 && d0.bar) return;   // 聊天条不参与缩放（保持两枚频道按钮原样式）
      const c = lay[this._teSel];
      c.s = Math.min(1.8, Math.max(0.5, Math.round(v * 100) / 100)); syncSel(); placeAll();
    };
    const setAlpha = (v) => {
      if (!this._teSel) return; const c = lay[this._teSel];
      c.a = Math.min(1, Math.max(0.25, Math.round(v * 100) / 100)); syncSel(); placeAll();
    };
    slider.addEventListener('input', () => setScale((+slider.value || 100) / 100));
    if (aSlider) aSlider.addEventListener('input', () => setAlpha((+aSlider.value || 100) / 100));
    btnMinus.addEventListener('click', () => { if (this._teSel) setScale(lay[this._teSel].s - 0.1); });
    btnPlus.addEventListener('click', () => { if (this._teSel) setScale(lay[this._teSel].s + 0.1); });
    let drag = null;
    TOUCH_BTN_DEFS.forEach(d => {
      const b = nodes[d.id];
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        try { b.setPointerCapture(e.pointerId); } catch (er) {}
        this._teSel = d.id;
        drag = { id: d.id, sx: e.clientX, sy: e.clientY, ox: lay[d.id].x, oy: lay[d.id].y };
        syncSel();
      });
      b.addEventListener('pointermove', e => {
        if (!drag || drag.id !== d.id) return;
        e.preventDefault();
        const W = stage.clientWidth || 600, H = stage.clientHeight || 300;
        const rd = (typeof G.rotDelta === 'function') ? G.rotDelta(e.clientX - drag.sx, e.clientY - drag.sy) : { dx: e.clientX - drag.sx, dy: e.clientY - drag.sy };
        lay[d.id].x = Math.min(d.bar ? 0.90 : 0.96, Math.max(d.bar ? 0.005 : 0.04, drag.ox + rd.dx / W));
        lay[d.id].y = Math.min(d.bar ? 0.90 : 0.94, Math.max(d.bar ? 0.008 : 0.06, drag.oy + rd.dy / H));
        placeAll();
      });
      const end = () => { drag = null; };
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
    });
    box.querySelector('[data-te="reset"]').addEventListener('click', () => {
      TOUCH_BTN_DEFS.forEach(d => { lay[d.id] = { x: d.x, y: d.y, s: 1, a: 1 }; });
      S.settings.touchLayout = {}; G.persist(); this.applyTouchLayout(); syncSel(); placeAll();
      this.toast('已恢复默认触屏布局');
    });
    box.querySelector('[data-te="cancel"]').addEventListener('click', () => this.closeTouchLayout());
    box.querySelector('[data-te="save"]').addEventListener('click', () => {
      const out = {};
      TOUCH_BTN_DEFS.forEach(d => { const c = lay[d.id]; out[d.id] = { x: Math.round(c.x * 1000) / 1000, y: Math.round(c.y * 1000) / 1000, s: Math.round(c.s * 100) / 100, a: Math.round((c.a != null ? c.a : 1) * 100) / 100 }; });
      S.settings.touchLayout = out; G.persist(); this.applyTouchLayout(); this.closeTouchLayout();
      this.toast('📱 触屏按键布局已保存并应用');
    });
    const onR = () => placeAll();
    window.addEventListener('resize', onR);
    this._teCleanup = () => window.removeEventListener('resize', onR);
    placeAll(); syncSel();
  },

  /* ============================ 战况 / 暂停 ============================ */
  /* 第 12 批：记分板改为 HUD 非模态覆盖层 —— 长按 Tab / 按住「战况」按钮显示，松开立即消失；不暂停、不弹鼠标、无需点「继续战斗」 */
  boardRowsHtml() {
    const G_ = Game;
    const surv = G_.mode === 'surv';
    // 第 67 批：生存模式战况仅列出玩家与队友，不暴露敌方名字（其他模式保持完整记分板）
    const rows = G_.actors.filter(a => !surv || a.isPlayer || a.team === 0).map(a => ({ id: a.id, name: a.name, me: a.isPlayer, team: a.team, kills: a.kills, deaths: a.deaths, assists: a.assists, score: a.score, level: a.level, rank: a.rankName, tierLabel: a.tierLabel || '', tierColor: a.tierColor || '#ffd24a', ping: a.ping != null ? a.ping : 40 })).sort((x, y) => y.score - x.score);
    return rows.map(r => { const ally = r.me || G_.ffa || r.team === 0; const pc = r.ping < 50 ? 'good' : r.ping < 95 ? 'ok' : 'bad'; return `<tr class="${r.me ? 'me' : ''}"><td style="color:${ally ? '#3ad7ff' : '#ff5560'}">${r.me ? '你' : (G_.ffa ? '个人' : (surv ? '队友' : (ally ? '我方' : '敌方')))}</td><td>${escapeHtml(r.name)} <span style="color:var(--dim);font-size:10px">Lv.${r.level} ${escapeHtml(r.rank || '')}</span>${r.tierLabel ? `<span style="color:${r.tierColor};font-size:9.5px;font-weight:900;margin-left:4px;white-space:nowrap">◆ ${escapeHtml(r.tierLabel)}</span>` : ''}</td><td>${r.kills}</td><td>${r.deaths}</td><td>${r.assists}</td><td>${r.score}</td><td><span class="pingCell ${pc}" data-pid="${r.id}">${r.ping} ms</span></td></tr>`; }).join('');
  },
  renderBoard() {
    const ov = this.$('boardOv'); if (!ov) return;
    const G_ = Game; const hs = G_.getHudScore();
    ov.innerHTML = `<div class="boardPanel"><div class="boardHead"><b>战况统计</b><span>${escapeHtml(G_.mdef.name)} · ${escapeHtml(G_.map.meta.name)} · ${escapeHtml(hs.obj)}</span></div>
      <table class="rsTable"><thead><tr><th>阵营</th><th>作战人员</th><th>击杀</th><th>死亡</th><th>助攻</th><th>得分</th><th>延迟</th></tr></thead><tbody>${this.boardRowsHtml()}</tbody></table></div>`;
  },
  showBoard(hold) {
    if (Game.state !== 'battle' || this.modalOpen || Game.subState === 'ended') return;
    const ov = this.$('boardOv'); if (!ov) return;
    this.boardShown = true; this.boardHold = !!hold;
    this.renderBoard();
    ov.classList.add('on');
    if (this.boardTimer) clearInterval(this.boardTimer);
    this.boardTimer = setInterval(() => this.updateBoardPings(), 900);
  },
  hideBoard() {
    if (this.boardTimer) { clearInterval(this.boardTimer); this.boardTimer = null; }
    const ov = this.$('boardOv'); if (ov) { ov.classList.remove('on'); ov.innerHTML = ''; }
    this.boardShown = false; this.boardHold = false;
  },
  boardDown() { if (this.boardShown) { if (!this.boardHold) this.boardHold = true; return; } this.showBoard(true); },
  boardUp(fromKey) { if (!this.boardShown) return; if (fromKey && !this.boardHold) return; this.hideBoard(); },
  toggleBoard() { if (this.boardShown) { this.hideBoard(); return; } this.showBoard(false); },
  updateBoardPings() {
    if (!this.boardShown || this.modalOpen || Game.state !== 'battle' || Game.subState === 'ended') { this.hideBoard(); return; }
    const acts = Game.actors || [];
    for (const a of acts) {
      if (a.ping == null) a.ping = a.isPlayer ? rndInt(18, 48) : rndInt(24, 130);
      let d = rndInt(-14, 14); if (Math.random() < 0.06) d += rndInt(35, 60);
      a.ping = clamp(Math.round(a.ping + d), 14, 220);
    }
    this.renderBoard();
  },
  /* 第 133 批：训练场 · 武器试射 / 载具试驾 选择面板 */
  openTrainArsenal() {
    if (!(Game.cfg && Game.cfg.training)) return;
    const ws = WEAPONS.filter(w => G.weaponUnlocked(w));
    const btn = ws.map(w => `<button class="miniB" data-act="trainGun" data-val="${w.id}" style="margin:3px;min-width:112px">${escapeHtml(w.name)}<br><small style="color:var(--dim)">${escapeHtml(w.cls || '')}</small></button>`).join('');
    this.openModal('🎯 训练场 · 武器试射', '点击武器立即换装（已解锁 ' + ws.length + ' 把，不影响战绩）', `<div style="display:flex;flex-wrap:wrap;justify-content:center;max-height:56vh;overflow:auto">${btn}</div>`, [{ label: '关闭', fn: () => this.closeModal() }]);
  },
  openTrainVehicles() {
    if (!(Game.cfg && Game.cfg.training)) return;
    const vs = (typeof VEHICLES !== 'undefined' ? VEHICLES : (G.VEHICLES || []));
    const btn = vs.map(v => `<button class="miniB" data-act="trainVeh" data-val="${v.id}" style="margin:3px;min-width:118px">${escapeHtml(v.name || v.id)}<br><small style="color:var(--dim)">${escapeHtml(v.cls || (v.fly ? '空中载具' : '地面载具'))}</small></button>`).join('');
    this.openModal('🚗 训练场 · 载具试驾', '点击在面前生成载具（走近按 F 上车，不影响战绩）', `<div style="display:flex;flex-wrap:wrap;justify-content:center;max-height:56vh;overflow:auto">${btn}</div>`, [{ label: '关闭', fn: () => this.closeModal() }]);
  },
  pauseGame(reopen) {
    if (Game.state !== 'battle') return;
    if (this.chatTyping) this.closeChatInput(true);
    if (this.boardShown) this.hideBoard();
    if (this.modalOpen && !reopen) { this.closeModal(); return; }   // 第 135 批：reopen=true 时原地重渲染暂停面板（训练场添加/清空人机后刷新计数，不关闭弹窗）
    if (Game.subState === 'ended') return;
    if (Game.subState === 'killcam') { Game.endKillcam(); return; }
    const p = Game.player;
    const rankedMode = !!(Game.cfg && Game.cfg.ranked);
    const diffLabel = rankedMode ? '竞技规则' : '对局难度';
    const diffShown = rankedMode ? '标准竞技' : Game.diff.name;
    const body = `<div class="setRow"><span>模式</span><b>${Game.cfg && Game.cfg.training ? '训练场' : Game.mdef.name}</b></div>
      <div class="setRow"><span>地图</span><b>${Game.map.meta.name}</b></div>
      ${Game.cfg && Game.cfg.training ? `<div class="setRow"><span>🎯 训练场（不计入战绩 / 经验 / 任务 / 排行榜，可自由练习）</span><div class="mini"><button class="miniB" data-act="trainArsenal">武器试射</button><button class="miniB" data-act="trainVehicles">载具试驾</button><button class="miniB" data-act="trainStreaks">连杀全满</button><button class="miniB" data-act="trainReset">重置训练场</button><button class="miniB" data-act="trainAddEnemy">添加敌方人机</button><button class="miniB" data-act="trainAddAlly">添加友方人机</button><button class="miniB" data-act="trainClearBots">清空人机</button></div></div><div class="setRow"><span>当前人机</span><b>${(Game.actors || []).filter(a => a && a.isBot).length} 名（敌方 ${(Game.actors || []).filter(a => a && a.isBot && a.team !== Game.player.team).length} · 友方 ${(Game.actors || []).filter(a => a && a.isBot && a.team === Game.player.team).length}）</b></div>` : ''}
      <div class="setRow"><span>${diffLabel}</span><b>${diffShown}</b></div>
      <div class="setRow"><span>本局战绩</span><b>${p.kills} 杀 / ${p.deaths} 死 / ${p.headshots} 爆头</b></div>
      <div class="setRow"><span>当前连杀</span><b>${p.streak}${Game.noSkills ? ' · ⛔ 本模式技能禁用' : ''}</b></div>
      <div class="setRow"><span>玩家等级 / 军衔</span><b>Lv.${p.level} · ${escapeHtml(p.rankName || G.rankNameOf(p.rankIdx || 1))}</b></div>
      ${Game.cfg && Game.cfg.ranked ? `<div class="setRow"><span>排位段位</span><b style="color:${p.tierColor || '#ffd24a'}">${escapeHtml(p.tierLabel || '')} · RP ${Math.round(G.S.rp || 0)}</b></div>` : ''}
      <div class="setRow"><span>姿态（PC：按住左 Shift 双手抱枪冲刺 / 双击左 Shift 单手举枪战术冲刺 / 按住冲刺键 + C 滑铲 / 单独 C 蹲下 / Z 趴下；触屏：方向键前推冲刺 / 半蹲 / 趴下 / 滑铲）</span><b>${p.slideT > 0 ? '滑铲中' : p.sprinting ? '奔跑中' : p.stance === 'prone' ? '匍匐趴下' : p.stance === 'crouch' ? '半蹲' : '站立'} · 蹲/趴更准，滑铲快速位移且压低身形</b></div>
      <div class="setRow"><span>战斗视角（${Game.isTouch ? '左上角按钮' : 'V'}）</span><div class="mini"><button class="miniB${!G.S.settings.thirdPerson ? ' on' : ''}" data-act="setView" data-val="0">第一人称</button><button class="miniB${G.S.settings.thirdPerson ? ' on' : ''}" data-act="setView" data-val="1">第三人称</button></div></div>
      <div class="miniNote" style="margin-top:8px">🔒 自动寻路 / 自动战斗 / 智能战斗 / 智能开镜 / 自动射击 / 自动拾取掉落武器默认全部关闭，且<b>只能在大厅「设置」中手动开启或关闭</b>，游戏内不提供自动开关。${Game.isTouch ? '左摇杆移动，右半屏滑动瞄准；左侧按钮切换第一/第三人称，右侧「半蹲 / 趴下 / 滑铲」按钮切换姿态与滑铲（其他角色也会滑铲），右侧「💉」按钮打针回血（每次复活 3 次，其他角色脱战残血也会自己打针）。' : 'WASD 移动 · 鼠标瞄准 · 左键开火 · 右键开镜 · R 换弹 · 4 打针回血（每次复活 3 次，所有角色都会用）· 空格跳跃 / 面对矮障碍自动翻越 · 按住左 Shift 双手抱枪冲刺 · 双击左 Shift（第一次松开后 2 秒内再按）= 单手举枪战术冲刺（持续 5 秒 / 松开 Shift 后冷却 3 秒，超时自动转普通冲刺）· 按住冲刺键 + C 滑铲（滑铲中按空格可滑铲跳）· 单独 C 蹲下 · Z 趴下 · 1/2/3 或鼠标滚轮切枪 · F 拾起更换武器 / 上下车 · G 手雷 · Q 战术弹 · E 连杀奖励 · X 扫描 · V 切换第一/第三人称 · 长按 Tab 战况（松开即关）· J 团队聊天 / K 全部聊天（回车发送 / Esc 取消）。触屏 / 双击 W 冲刺仍自动交替「单手举枪 / 双手抱枪」两套动作；PC 左 Shift 普通冲刺固定双手抱枪，双击左 Shift（第一次松开后 2 秒内再按）触发单手举枪战术冲刺（5 秒持续，松开后 3 秒冷却）。'}</div>`;
    this.openModal('暂停', '战斗已暂停', body, [
      { label: '继续战斗', fn: () => this.closeModal() },
      { label: '玩家资料', cls: 'ghost', fn: () => this.openProfile() },
      { label: '退出战斗', cls: 'ghost', fn: () => { this.closeModal(); Game.quitBattle(); } }
    ]);
  },

  /* ============================ 对局结束：游戏内胜利 / 失败 / 平局 大横幅 ============================ */
  /* 第 51 批：横幅在战场 HUD 上显示（不是结算界面）；停留 dur 毫秒后执行 onDone 再切到结算 */
  showMatchEnd(title, win, draw, sub, onDone, dur) {
    const el = this.$('matchEnd'); if (!el) return;
    const kind = draw ? 'draw' : (win ? 'win' : 'lose');
    el.dataset.r = kind;
    this.setText('meTitle', title || (draw ? '平局' : win ? '胜利' : '失败'));
    this.setText('meEng', draw ? 'D R A W' : (win ? 'V I C T O R Y' : 'D E F E A T'));
    this.setText('meSub', sub || '');
    const hud = this.$('hud'); if (hud && hud.classList.contains('on')) hud.classList.add('endBanner');
    document.body.classList.add('endBanner');
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(this._meT);
    this._meDone = typeof onDone === 'function' ? onDone : null;
    const hold = dur == null ? 2100 : Math.max(0, dur);
    const finish = () => {
      el.classList.remove('on');
      const done = this._meDone; this._meDone = null;
      if (done) done();
    };
    if (hold <= 0) finish(); else this._meT = setTimeout(finish, hold);
    try { if (typeof sfx === 'function') sfx(draw ? 'ui' : (win ? 'victory' : 'defeat')); } catch (e) {}
  },
  hideMatchEnd() {
    clearTimeout(this._meT); this._meDone = null;
    const el = this.$('matchEnd'); if (el) el.classList.remove('on');
    const hud = this.$('hud'); if (hud) hud.classList.remove('endBanner');
    document.body.classList.remove('endBanner');
  },
  /* 对局结束过渡：立即把结算内容填好（隐藏），战场 HUD 保持可见并弹出胜利/失败/平局大横幅，横幅结束后切结算 */
  beginMatchEnd(title, win, draw, sub, result, dur) {
    this.showResults(result);                                  // 同步填充结算 DOM（G.UI.res / 历史 / 奖励立即可读）
    const rs = this.$('results'); if (rs) rs.classList.add('on', 'pending');   // pending：先隐藏，横幅结束后显示
    ['menu', 'deploy'].forEach(s => { const el = this.$(s); if (el) el.classList.remove('on'); });
    const hud = this.$('hud'); if (hud) hud.classList.add('on');
    const touch = this.$('touch'); if (touch) touch.classList.toggle('on', Game.isTouch);
    this.screen = 'hud';
    if (this.hideBoard) this.hideBoard();
    if (this.hideKillcam) this.hideKillcam();
    this.showMatchEnd(title, win, draw, sub, () => {
      const r = this.$('results'); if (r) r.classList.remove('pending');
      this.hideMatchEnd();
      this.showScreen('results');
    }, dur);
  },

  /* ============================ 结算界面 ============================ */
  showResults(res) {
    this.res = res;
    const _tb = this.$('toast'); if (_tb) _tb.innerHTML = '';
    const S = G.S, r = G.rankInfo(), t = tierOf(S.rp);
    const titleEl = this.$('rsTitle'); titleEl.textContent = res.title; titleEl.className = res.win ? 'win' : 'lose';
    this.setText('rsSub', res.modeName + ' · ' + res.mapName + (res.ranked ? '' : (' · ' + res.diffName + '难度')) + (res.ranked ? ' · 排位赛' : '') + (res.training ? ' · 训练场' : ''));
    this.setText('rsScore', res.scoreText);
    const top = res.rows[0]; const myIdx = res.rows.findIndex(x => x.isPlayer);
    this.setText('rsMvpTag', top && top.isPlayer ? 'MVP' : '第 ' + (myIdx + 1) + ' 名');
    this.$('rsBoardBody').innerHTML = res.rows.map((x, i) => `<tr class="${x.isPlayer ? 'me' : ''} ${x.isPlayer ? '' : (x.ally ? 'win' : 'lose')}"><td>${escapeHtml(x.name)}${x.isPlayer ? '（你）' : ''}${x.teamName ? ' <span style="font-size:9px;color:' + G.teamColor(x.team) + '">[' + x.teamName + ']</span>' : ''} <span style="font-size:9px;opacity:.65">Lv.${x.level} ${escapeHtml(x.rankName)}</span>${x.tierLabel ? `<span style="color:${x.tierColor || '#ffd24a'};font-size:9px;font-weight:900;margin-left:3px;white-space:nowrap">◆ ${escapeHtml(x.tierLabel)}</span>` : ''}</td><td>${x.kills}</td><td>${x.deaths}</td><td>${x.assists}</td><td>${x.headshots}</td><td>${x.score}</td></tr>`).join('');
    // 经验
    this.setText('rsXpTotal', '+' + res.total + ' XP');
    let lines = res.xpLines.map(l => `<div class="row"><span>${l.k}</span><b>+${l.v}</b></div>`).join('');
    // 第 14 批：每模式结算丰富奖励 —— CP 点数 / 军需箱
    lines += `<div class="row" style="color:#8fe6ff"><span>💎 CP 点数（开箱 / 抽奖通用货币）</span><b style="color:#8fe6ff">+${res.cp || 0}</b></div>`;
    lines += `<div class="row" style="color:#ffc46b"><span>📦 军需箱${res.isMvp ? '（含 MVP 奖励）' : ''}</span><b style="color:#ffc46b">+${res.crates || 0}</b></div>`;
    if (res.ranked && res.rankBonus > 0) lines += `<div class="row" style="color:#ff9d7a"><span>段位加成（传奇段位 +${Math.round(res.rankBonus * 100)}%）</span><b style="color:#ff9d7a">${res.rankRule || ''}</b></div>`;
    let mul = '';
    if (res.diffMul !== 1) mul += `<div class="row"><span>${res.ranked ? '排位经验加成' : ('难度加成（' + res.diffName + '）')}</span><b>×${res.diffMul}</b></div>`;
    if (res.trainMul !== 1) mul += `<div class="row"><span>训练场</span><b>×${res.trainMul}</b></div>`;
    if (res.boost) mul += `<div class="row" style="color:#ffc46b"><span>🔥 双倍经验卡生效</span><b style="color:#ffc46b">×2</b></div>`;
    if (res.warRankMul > 1) mul += `<div class="row" style="color:#ffd24a"><span>🔥 大战场排位双倍（RP 与经验 ×2）</span><b style="color:#ffd24a">×${res.warRankMul}</b></div>`;
    if (res.bpGain > 0) {
      const _bpt = res.bpBought ? ((res.bpExtraLv ? '已满级 · 额外 Lv.' + res.bpExtraLv : 'Lv.' + res.bpLv) + ' / ' + G.BP_MAX_LV) : '未购买 · 100CP 解锁';
      lines += `<div class="row" style="color:#ffd24a"><span>🎫 赛季通行证经验（${_bpt}）</span><b style="color:#ffd24a">+${res.bpGain}${res.bpUp ? ' · 升 ' + res.bpUp + ' 级' : ''}${res.bpExtraUp ? ' · 满级额外 +' + res.bpExtraUp : ''}</b></div>`;
    }
    this.$('rsXPList').innerHTML = lines + mul;
    this.setText('rsLvText', '玩家等级 Lv.' + r.rank + ' · ' + r.name);
    this.setText('rsLvFillTxt', r.into + ' / ' + r.need + ' XP' + (r.rank > MAX_RANK ? ' · 无上限军衔' : ''));   // 第 14 批：军衔无上限，不再封顶
    this.$('rsLvFill').style.width = clamp(r.into / r.need * 100, 0, 100) + '%';
    const _sea = G.seasonOf ? G.seasonOf() : null;
    if (res.ranked) {
      const _oldT = res.tierBefore || '', _newT = res.tierAfter || (t.name + ' ' + t.div), _up = !!res.rpDelta && res.rpDelta > 0, _chg = _oldT && _newT && _oldT !== _newT;
      const _pg = G.rankProgress(S.rp || 0);
      this.setText('rsRPText', '排位段位：' + _newT + (_chg ? (_up ? '（晋级！原 ' + _oldT + '）' : '（原 ' + _oldT + '）') : '') + ' · ' + (res.rpDelta >= 0 ? '+' : '') + res.rpDelta + ' RP' + (res.warRankMul > 1 ? '（大战场双倍）' : '') + ' · 当前 ' + S.rp + ' RP · ' + (_pg.infinite ? '距下一星 ' : '距晋级 ') + _pg.need + ' RP（' + _pg.nextLabel + '）' + (S.season ? ' · 赛季最高 ' + tierOf(S.season.peakRp || 0).label : ''));
    } else this.setText('rsRPText', '非排位赛 · 不计 RP' + (res.seasonId ? ' · 本赛季 ' + res.seasonId : ''));
    // 名片
    const c = CARDS.find(x => x.id === S.loadout.card) || CARDS[0];
    const bn = this.$('rsCardBanner');
    if (bn) { bn.outerHTML = cardHTML(c, S.name, '', 'big').replace('class="dynCard ', 'id="rsCardBanner" class="dynCard '); delete this._els.rsCardBanner; }
    this.setText('rsCardRank', '军衔 ' + r.name); this.setText('rsCardTier', '段位 ' + (res.tierAfter || (t.name + ' ' + t.div)) + ' · ' + S.rp + ' RP');
    // 成就与任务
    const items = [];
    items.push(`<div class="it"><i>🎁</i><span>结算奖励：+${res.cp || 0} CP · 军需箱 ×${res.crates || 0}${res.isMvp ? ' · 本场 MVP' : ''}（点右侧「开箱」立即开启军需箱）</span></div>`);
    if (res.bpGain > 0) {
      const _rr = res.bpRewards || [];
      if (_rr.length) items.push(`<div class="it"><i>🎫</i><span>赛季通行证奖励 ×${_rr.length}：${_rr.slice(0, 3).map(x => x.text).join(' · ')}${_rr.length > 3 ? ' …等' : ''}</span></div>`);
      else if (!res.bpBought) items.push(`<div class="it"><i>🎫</i><span>赛季通行证经验 +${res.bpGain}（Lv.${res.bpLv}）—— 大厅左上「赛季通行证」花 100 CP 解锁，可一次性补发全部已达成等级奖励</span></div>`);
    }
    if (res.ranked && res.tierChanged) items.push(`<div class="it"><i>🏆</i><span>排位${res.rpDelta > 0 ? '晋级' : '段位变化'}：${escapeHtml(res.tierBefore)} → ${escapeHtml(res.tierAfter)}（RP ${res.rpDelta >= 0 ? '+' : ''}${res.rpDelta}，玩家等级 / 军衔经验另算）</span></div>`);
    res.rankUps.forEach(u => items.push(`<div class="it"><i>▲</i><span>玩家军衔晋升：${u.name}（获得双倍经验卡 ×${u.ups}）</span></div>`));
    res.newWeapons.forEach(n => items.push(`<div class="it"><i>⚙</i><span>新武器解锁：${n}（背包可装备）</span></div>`));
    res.newAchs.forEach(a => items.push(`<div class="it"><i>${a.icon}</i><span>成就解锁：${a.name} — ${a.desc}</span></div>`));
    res.tasksDone.forEach(l => items.push(`<div class="it"><i>✓</i><span>每日任务可领取：${l}（首页「每日任务」领取）</span></div>`));
    if (!items.length) items.push(`<div class="it"><i>·</i><span>本场暂无新成就，继续战斗解锁更多名片与武器！</span></div>`);
    this.$('rsAchList').innerHTML = items.join('');
  },

  /* ============================ 帧更新 ============================ */
  frame(dt) {
    this.animT += dt;
    if (this._rp) this._frameReplay(dt);   // 第 10 批：对战回放动画
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) { const el = this.$('hitmarker'); if (el) el.style.opacity = 0; } }
    if (this.hurtT > 0) {
      this.hurtT -= dt;
      if (this.hurtT <= 0) { const a = this.$('hurtVig'), b = this.$('dmgDir'); if (a) a.style.opacity = 0; if (b) b.style.opacity = 0; }
      else if (this.hurtT < 0.3) { const a = this.$('hurtVig'); if (a) a.style.opacity = String(this.hurtT / 0.3 * 0.5); }
    }
    if (Game.state === 'battle') this.frameHud(dt);
    else if (Game.state === 'deploy' && this.screen === 'deploy') this.frameDeploy(dt);
  },
  frameHud(dt) {
    const G_ = Game, p = G_.player; if (!p || !G_.ms) return;
    // 第 8 批：生存模式隐藏聊天框 / 击杀卡片 / 击杀播报，让战场更真实
    if (G_.mode === 'surv') {
      const bc = this.$('botChat'); if (bc && bc.style.display !== 'none') bc.style.display = 'none';
      const kp = this.$('killPop'); if (kp && kp.classList.contains('on')) kp.classList.remove('on');
      const kf = this.$('killfeed'); if (kf && kf.children.length) kf.innerHTML = '';
      const ac = this.$('actCards'); if (ac && ac.children.length) ac.innerHTML = '';
    } else {
      const bc = this.$('botChat'); if (bc && bc.style.display === 'none') bc.style.display = '';
    }
    const hs = G_.getHudScore();
    this.setText('hudScoreA', String(hs.a)); this.setText('hudScoreB', String(hs.b));
    this.setText('hudTimer', hs.time); this.setText('hudMode', G_.mdef.name); this.setText('hudObj', hs.obj);
    // 第 40 批：排位 HUD 段位牌（小地图下方；非排位隐藏）
    {
      const hr = this.$('hudRank');
      if (hr) {
        const onR = !!(G_.cfg && G_.cfg.ranked);
        if (hr._on !== onR) { hr._on = onR; hr.classList.toggle('on', onR); }
        if (onR) {
          const trp = Math.round(G.S.rp || 0), tNow = tierOf(trp), pg = G.rankProgress(trp);
          const tTxt = pg.label || p.tierLabel || '';
          const rpTxt = trp + ' RP · ' + (pg.infinite ? '距下一星 ' : '距晋级 ') + pg.need + ' RP';
          const lvTxt = '玩家 Lv.' + p.level + ' · ' + (p.rankName || G.rankNameOf(p.rankIdx || 1));
          if (hr._tier !== tTxt) { hr._tier = tTxt; const b = this.$('hudTier'); if (b) { b.textContent = '◆ ' + tTxt; b.style.color = tNow.color || p.tierColor || '#ffd24a'; } hr.style.borderLeftColor = tNow.color || p.tierColor || '#ff8f3c'; }
          if (hr._rp !== rpTxt) { hr._rp = rpTxt; const rpEl = this.$('hudRp'); if (rpEl) rpEl.textContent = rpTxt; }
          if (hr._lv !== lvTxt) { hr._lv = lvTxt; const sp = this.$('hudLv'); if (sp) sp.textContent = lvTxt; }
        }
      }
    }
    // 生命
    const hp = Math.max(0, Math.ceil(p.hp));
    this.setText('hpNum', String(hp));
    const hf = this.$('hpFill'); if (hf) hf.style.width = clamp(hp, 0, 100) + '%';
    // 第 29/41 批：打针回血按钮 / 次数 / 进度（每次复活刷新 3 次；4 键 / 触屏 💉 按钮）
    {
      const medNum = p.medUses != null ? p.medUses : 3;
      this.setText('medNum', medNum + '/3');
      const mb = this.$('btnMed');
      if (mb) {
        const txt = '💉' + medNum;
        if (mb._t !== txt) { mb._t = txt; mb.textContent = txt; }
        const medding = p.medT > 0;
        if (mb._cd !== (medNum <= 0 || medding)) { mb._cd = (medNum <= 0 || medding); mb.classList.toggle('cd', medNum <= 0 || medding); }
        if (mb._on !== medding) { mb._on = medding; mb.classList.toggle('on', medding); }
      }
      const mp = this.$('medProg');
      if (mp) {
        const on = p.medT > 0;
        if (mp._on !== on) { mp._on = on; mp.classList.toggle('on', on); }
        if (on) { const f = this.$('medProgFill'); if (f) f.style.width = clamp((1 - p.medT / (p.medT0 || 1.45)) * 100, 0, 100) + '%'; }
      }
    }
    // 弹药
    const w = p.wdef;
    const _wtr = G.weaponTrait ? G.weaponTrait(w) : null;
    this.setText('wName', w.name + (w.melee ? ' · 近战' : (w.attName ? ' · ' + w.attName : ' · ' + w.cls) + (w.optic && w.optic !== 'iron' && w.opticName ? ' · ' + w.opticName : '')) + (_wtr ? ' · ✦' + _wtr.name : ''));
    { const _wnEl = this.$('wName'); if (_wnEl) _wnEl.title = (w.en ? w.en + ' · ' : '') + (w.feel && G.botFeelPrefLabel ? '手感：' + G.botFeelPrefLabel(w.feel.pref) + ' · ' : '') + (_wtr ? ('武器特性【' + _wtr.name + '】' + _wtr.desc) : ''); }
    if (w.melee) { this.setText('ammoMag', '∞'); this.setText('ammoRes', '∞'); }
    else { this.setText('ammoMag', p.reloading ? '--' : String(p.mag)); this.setText('ammoRes', String(p.res)); }
    const cnt = this.$('ammoMag'); if (cnt && cnt.parentNode) { const low = !w.melee && p.mag <= Math.max(1, Math.floor(w.mag * 0.25)); if (cnt.parentNode._low !== low) { cnt.parentNode._low = low; cnt.parentNode.classList.toggle('low', low); } }
    let rtip = '';
    if (p.reloading) rtip = '换弹中 ' + Math.round((1 - p.reloadT / (p.reloadT0 || 1)) * 100) + '%';
    else if (!w.melee && p.mag === 0) rtip = p.res === 0 ? '弹药耗尽 · 自动切枪' : '弹匣已空 · 正在换弹';
    else if (p.switchT > 0) rtip = '切换武器…';
    else if (!w.melee && p.mag <= w.mag * 0.25 && p.res > 0) rtip = '弹药不足 · 按换弹';
    this.setText('reloadTip', rtip);
    // 手雷 / 连杀 / 被动
    this.setText('grenadeNum', G_.noSkills ? '禁用' : (p.lethalCd > 0 ? Math.ceil(p.lethalCd) + 's' : '就绪'));
    this.setText('streakNum', String(p.streak));
    const pn = PERKS.filter(x => p.perks.includes(x.id)).map(x => x.name).join(' · ');
    this.setText('perkTip', pn ? '被动：' + pn : '');
    // 连杀按钮（9 个连杀技能：3 补给 / 4 无人机 / 5 炮火 / 6 炮塔 / 7 EMP / 8 直升机 / 9 迫击炮 / 10 空袭 / 12 核弹）
    const sb = this.$('streakBtn');
    if (sb) {
      const _noSkill = !!G_.noSkills;
      const ready = !_noSkill && p.streaksReady && p.streaksReady.length > 0;
      let tip;
      if (_noSkill) {
        // 第 143 批：禁用技能的模式（狙击 / 爆破 / 军备竞赛 / 近战 / 手枪 / 霰弹 / 轮盘）不再显示「本模式禁用技能 · 连杀 N/3」提示条，直接隐藏连杀奖励按钮
        tip = '';
      } else if (ready) {
        const sk = STREAKS.find(s => s.id === p.streaksReady[0]);
        const _useTxt = Game.isTouch ? '点击释放' : ('按' + ((sk && sk.key) || 'E') + ' 使用');   // 第 140 批：触屏提示改为点击释放
        tip = (sk ? sk.icon + ' ' + sk.name : '技能') + ' 就绪 · ' + _useTxt + (p.streaksReady.length > 1 ? '（共 ' + p.streaksReady.length + ' 个）' : '');
      } else {
        const nextSk = STREAKS.find(s => s.kills > p.streak && (!G.streakSelected || G.streakSelected(s.id))) || STREAKS.find(s => s.kills > p.streak);
        tip = nextSk ? '还差 ' + (nextSk.kills - p.streak) + ' 杀解锁「' + nextSk.name + '」' : '全部已解锁';
      }
      // 第 78 批：连杀解锁提示不再常驻 —— 平时隐藏，只在「连杀进度变化（还差 N 杀）/ 奖励就绪 / 禁用提示」时弹出 5 秒后自动淡出
      const _nowS = performance.now() / 1000;
      if (sb._tip !== tip) {
        sb._tip = tip; const s = this.$('streakTip'); if (s) s.textContent = tip;
        sb._stUntil = _noSkill ? 0 : (_nowS + 5); sb._stPend = !_noSkill && G_.subState !== 'playing';   // 倒计时期间变化的，进入 playing 后再完整显示 5 秒
      }
      if (G_.subState === 'playing' && sb._stPend) { sb._stPend = false; sb._stUntil = _nowS + 5; }
      if (sb._ready !== ready) { sb._ready = ready; sb.classList.toggle('ready', ready); }
      // 第 140 批：连杀奖励就绪期间按钮常驻显示（不再 5 秒淡出），未就绪时仍只短暂提示 5 秒
      const _stShow = !_noSkill && !!p.alive && G_.subState === 'playing' && (ready || _nowS < (sb._stUntil || 0));   // 第 143 批：禁用技能模式常驻隐藏
      if (sb._stShow !== _stShow) { sb._stShow = _stShow; sb.classList.toggle('stHide', !_stShow); }
    }
    // 当前模式标记（供布局使用）
    const hudEl = this.$('hud');
    if (hudEl) { const cw = (G_.mode === 'war' || G_.mode === 'armor'), cs = G_.mode === 'sd', cd = G_.mode === 'dom'; if (hudEl._mwar !== cw) { hudEl._mwar = cw; hudEl.classList.toggle('war', cw); } if (hudEl._msd !== cs) { hudEl._msd = cs; hudEl.classList.toggle('sd', cs); } if (hudEl._mdom !== cd) { hudEl._mdom = cd; hudEl.classList.toggle('dom', cd); } }
    // 大战场：三方计分条；装甲模式（第 183 批）：两阵营 6v6 仅显示蓝隼 / 赤焰两组
    const isArmor2 = G_.mode === 'armor';
    const wbEl = this.$('warBar');
    if (wbEl) {
      const on = (G_.mode === 'war' || G_.mode === 'armor');
      if (wbEl._on !== on) { wbEl._on = on; wbEl.classList.toggle('on', on); }
      if (wbEl._ar2 !== isArmor2) { wbEl._ar2 = isArmor2; wbEl.classList.toggle('armor2', isArmor2); }
      if (on) {
        const sc = G_.ms.warScores || [0, 0, 0], al = [0, 0, 0], zo = [0, 0, 0];
        for (const a of G_.actors) if (a.alive && a.team >= 0 && a.team < 3) al[a.team]++;
        for (const z of ((G_.map && G_.map.zones) || [])) if (z.owner >= 0 && z.owner < 3) zo[z.owner]++;
        const nT = isArmor2 ? 2 : 3;
        let lead = 0; for (let i = 1; i < nT; i++) if (sc[i] > sc[lead]) lead = i;
        const wanted = G_.mode === 'war' && G_.ms.warWanted != null && G_.ms.warWanted >= 0 ? G_.ms.warWanted : -1;
        for (let i = 0; i < 3; i++) {
          const cell = this.$('wb' + i).parentNode;
          if (isArmor2 && i === 2) { if (cell) { if (cell._ld) { cell._ld = false; cell.classList.remove('lead'); } if (cell._wd) { cell._wd = false; cell.classList.remove('wanted'); } } continue; }
          this.setText('wb' + i, String(sc[i])); this.setText('wba' + i, (wanted === i ? '🚨通缉 · ' : '') + (isArmor2 ? ('6v6 · 存活 ' + al[i] + '/6') : ('占' + zo[i] + ' · 存活 ' + al[i])));
          const ld = i === lead && sc[i] > 0, wd = wanted === i;
          if (cell && cell._ld !== ld) { cell._ld = ld; cell.classList.toggle('lead', ld); }
          if (cell && cell._wd !== wd) { cell._wd = wd; cell.classList.toggle('wanted', wd); }
        }
        const sb2 = this.$('hudScoreB'); if (sb2) sb2.style.color = G.teamColor(isArmor2 ? 1 : (sc[1] >= sc[2] ? 1 : 2));
      }
    }
    // 爆破模式：双方 5v5 状态图标条（阵亡打 ❌）
    const sdEl = this.$('sdBar');
    if (sdEl) {
      const on = G_.mode === 'sd';
      if (sdEl._on !== on) { sdEl._on = on; sdEl.classList.toggle('on', on); }
      if (on) {
        const al = G_.actors.filter(a => a.team === 0), fo = G_.actors.filter(a => a.team === 1);
        const sig = G_.actors.map(a => a.team + (a.alive ? '1' : '0')).join(',') + '|' + G_.actors.length;
        if (sdEl._sig !== sig) {
          sdEl._sig = sig;
          const ic = a => `<div class="sdIc ${a.team === 0 ? 'ally' : 'foe'}${a.alive ? '' : ' dead'}" title="${escapeHtml(a.name)} · ${a.alive ? '存活' : '已阵亡'}">${operatorSVG(a.outfit || 0, a.gender || 'male')}${a.alive ? '' : '<b>❌</b>'}<i>${escapeHtml(a.isPlayer ? '你' : a.name.slice(0, 5))}</i></div>`;
          this.$('sdAlly').innerHTML = al.map(ic).join('');
          this.$('sdFoe').innerHTML = fo.map(ic).join('');
        }
      }
    }
    // 据点争夺：A/B/C 动态图标（归属色 / 占领进度环 / 争夺脉动）
    const dzEl = this.$('domBar');
    if (dzEl) {
      const on = G_.mode === 'dom';
      if (dzEl._on !== on) { dzEl._on = on; dzEl.classList.toggle('on', on); }
      const zs = (G_.map && G_.map.zones) || [];
      if (on) {
        for (let i = 0; i < zs.length && i < 5; i++) {
          const z = zs[i], el = this.$('dz' + i); if (!el) continue;
          const bb = el.querySelector('b'); if (bb && bb.textContent !== z.name) bb.textContent = z.name;
          const own = z.owner | 0, p0 = z.prog[0] || 0, p1 = z.prog[1] || 0, c0 = z.c0 | 0, c1 = z.c1 | 0;
          const contested = c0 > 0 && c1 > 0;                       // 双方同时在点内：拔河争夺
          const capUs = c0 > 0 && c1 === 0 && own !== 1;           // 我方正在推进占领
          const capFoe = c1 > 0 && c0 === 0 && own !== 2;          // 敌方正在推进占领
          const capturing = capUs || capFoe;
          const ringP = contested ? Math.round(Math.max(p0, p1) * 100) : capUs ? Math.round(p0 * 100) : capFoe ? Math.round(p1 * 100) : (own ? 100 : Math.round(Math.max(p0, p1) * 100));
          const col = contested ? '#ffd24a' : capUs ? '#3ad7ff' : capFoe ? '#ff5560' : own === 1 ? '#3ad7ff' : own === 2 ? '#ff5560' : '#9fb0c0';
          const txt = own && !capturing && !contested ? '已占领' : contested ? '争夺中' : capUs ? '占领 ' + ringP + '%' : capFoe ? '敌方 ' + ringP + '%' : '中立';
          const sig = own + '|' + ringP + '|' + col + '|' + (contested ? 1 : 0) + '|' + (capturing ? 1 : 0) + '|' + txt;
          if (el._sig === sig) continue;
          const prevOwn = el._own; el._sig = sig; el._own = own;
          el.style.setProperty('--p', String(ringP)); el.style.setProperty('--c', col);
          el.classList.toggle('own1', own === 1 && !contested && !capFoe);
          el.classList.toggle('own2', own === 2 && !contested && !capUs);
          el.classList.toggle('tug', contested);
          el.classList.toggle('cap', capturing && !contested);
          const bd = el.querySelector('em'); if (bd) { const bt = own === 1 ? '✓' : own === 2 ? '✕' : '○'; if (bd.textContent !== bt) bd.textContent = bt; }
          const pct = el.querySelector('.dzPct'); if (pct && pct.textContent !== txt) pct.textContent = txt;
          if (prevOwn !== undefined && prevOwn !== own) { el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip'); }
        }
      }
    }
    // 脉冲扫描按钮
    const skb = this.$('btnSkill');
    if (skb) {
      const ready = !G_.noSkills && p.scanCd <= 0 && p.scanT <= 0;
      const stxt = G_.noSkills ? '扫描禁用' : p.scanT > 0 ? '扫描中' : p.scanCd > 0 ? '扫描 ' + Math.ceil(p.scanCd) + 's' : (this.isTouch ? '扫描 ✓' : '扫描 X');
      if (skb._t !== stxt) { skb._t = stxt; skb.textContent = stxt; }
      if (skb._rd !== ready) { skb._rd = ready; skb.classList.toggle('on', ready); }
    }
    // 第 15/92 批：载具 HUD 提示（名称 / 耐久 / 当前槽位装填 / 武器槽按钮 / 0.5× 变焦 / 地狱火锁定状态；车旁上车提示）
    {
      const vh = this.$('vehHint'), vl = this.$('vehLock'), vb = this.$('btnVeh'), ph = this.$('protHint');
      const mv = p.vehicle, touchUI = this.isTouch || (navigator.maxTouchPoints || 0) > 0;
      let near = null, nd = 6.8;
      if (G_.vehicles && p.alive && !mv) {
        for (const v of G_.vehicles) {
          if (!v.alive || v.driver) continue;
          const d = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z);
          if (d < nd) { nd = d; near = v; }
        }
      }
      if (vh) {
        let html = '', cls = '';
        if (mv && p.alive) {
          const pct = clamp(mv.hp / mv.maxHp, 0, 1) * 100;
          const sel = mv.selWeapon || 1;
          const ws = G_.vehicleWeapons ? G_.vehicleWeapons(mv) : [{ slot: 1, name: mv.def.wName, short: '主武器' }];
          let cd = '就绪';
          if (mv.def.id === 'mlrs') cd = mv.burstLeft > 0 ? '发射中 ' + mv.burstLeft : '齐射就绪';
          else if (sel === 2 && (mv.def.id === 'heli' || mv.def.id === 'jet')) {
            // 第 124 批：武直 / 战机 2 号键火箭巢 —— 显示弹舱余弹 / 换弹倒计时（12 发 · 300 发/分 · 换弹 4s）
            const pod = G_.ROCKET_POD || { mag: 12, reload: 4 };
            const ammo = mv.rkAmmo == null ? pod.mag : mv.rkAmmo;
            cd = (mv.rkReload || 0) > 0 ? '换弹 ' + mv.rkReload.toFixed(1) + 's' : ('火箭弹 ' + ammo + '/' + pod.mag + ' · 300 发/分');
          } else {
            const cdv = sel === 2 && mv.def.mgCd ? (mv.mgCd || 0) : (sel === 3 ? (mv.hellfireCd || 0) : (mv.def.id === 'heli' && sel === 2 ? (mv.mainCd || 0) : (mv.fireCd || 0)));
            cd = cdv > 0.05 ? '装填 ' + cdv.toFixed(1) + 's' : '就绪';
          }
          const slotsHtml = ws.map(w => `<button type="button" class="vSlot${sel === w.slot ? ' on' : ''}" data-vslot="${w.slot}">${w.slot} ${w.short}${w.lock && mv.locked ? ' 🔒' : ''}</button>`).join('');
          const zoomBtn = `<button type="button" class="vSlot vZoom${mv.zoomOn ? ' on' : ''}" data-vzoom="1">🔭 0.5×${mv.zoomOn ? ' ✓' : ''}</button>`;
          const tip = mv.def.id === 'heli' && sel === 3 ? (mv.locked ? (touchUI ? '已锁定 · 点发射' : '已锁定') : '自动锁定中…') : (touchUI ? '点武器键切换' : '');
          html = '<b>' + mv.def.icon + ' ' + mv.def.name + '</b><i class="' + (pct < 35 ? 'low' : '') + '"><u style="width:' + pct.toFixed(0) + '%"></u></i><span>' + Math.max(0, Math.round(mv.hp)) + ' / ' + mv.maxHp + ' · ' + cd + '</span><span class="vSlots">' + slotsHtml + zoomBtn + '</span><span>' + tip + '</span>';
          cls = 'on ride';
        } else if (near && p.alive && G_.subState === 'playing') {
          html = '🚗 「' + near.def.icon + ' ' + near.def.name + '」' + (touchUI ? '点「上车」驾驶 · ' : '可驾驶 · ') + near.def.desc;
          cls = 'on';
        } else if (p.alive && G_.mode === 'armor' && G_.subState === 'playing' && G_.time < 12) {
          html = '🛡 装甲战场：停机坪彩色圆环处可驾驶 5 种载具' + (touchUI ? '（靠近后点「上车」）' : '') + ' · 被毁 5 秒后原地刷新';
          cls = 'on';
        }
        if (vh._cls !== cls) { vh._cls = cls; vh.className = cls; }
        if (vh._html !== html) { vh._html = html; vh.innerHTML = html; }
      }
      if (vl) {
        // 第 92 批：武装直升机 3 号地狱火锁定进度条（未选 3 号或非直升机时不显示）
        let txt = '', cls = '';
        if (mv && p.alive && mv.def.id === 'heli' && (mv.selWeapon || 1) === 3) {
          const info = G_.heliLockInfo ? G_.heliLockInfo(mv) : null;
          if (info && info.target) {
            if (info.locked) { txt = '🔒 已锁定：' + info.name + (touchUI ? ' · 点发射地狱火' : ''); cls = 'on locked'; }
            else { txt = '🎯 锁定中：' + info.name + ' ' + Math.round(info.prog * 100) + '%'; cls = 'on'; }
          } else { txt = '🎯 地狱火：将准星对准敌方目标自动锁定'; cls = 'on'; }
        }
        if (vl._cls !== cls) { vl._cls = cls; vl.className = cls; }
        if (vl._txt !== txt) { vl._txt = txt; vl.textContent = txt; }
      }
      if (vb) {
        const show = p.alive && G_.subState === 'playing' && !!(mv || near);
        const txt = mv ? '下车' : '上车';
        if (vb._show !== show) { vb._show = show; vb.classList.toggle('on', show); }
        if (vb._ride !== !!mv) { vb._ride = !!mv; vb.classList.toggle('ride', !!mv); }
        if (vb._txt !== txt) { vb._txt = txt; vb.textContent = txt; }
      }
      if (ph) {
        const pt = p.alive ? (p.spawnProtect || 0) : 0;
        const on = pt > 0 && G_.subState === 'playing';
        if (ph._on !== on) { ph._on = on; ph.classList.toggle('on', on); }
        if (on) { const t = '🛡 安全区复活保护 ' + pt.toFixed(1) + 's'; if (ph._t !== t) { ph._t = t; ph.textContent = t; } }
      }
    }
    // 准星
    const ch = this.$('crosshair');
    if (ch) {
      const thirdV = !!(G_.thirdOn && G_.thirdOn());
      // 第 12 批：高倍镜开镜时使用镜内十字分划；第 44 批：第一人称任意瞄具开镜时隐藏 HUD 十字准心，只显示瞄准镜/机瞄上的准星
      // 第三人称没有镜内视野，保持十字准心；ADS 过半后 HUD 准心完全淡出，避免与瞄具准点重影
      const adsK = p.adsK || 0;
      // 第 62 批：机械瞄具（机瞄）开镜时不显示任何准星 —— 举镜开始即淡出 HUD 十字准心，且不再显示机瞄准点
      const wdc = p.wdef || {};
      const ironAds = (wdc.optic || 'iron') === 'iron';
      const adsFade = thirdV ? 1 : (ironAds ? clamp(1 - adsK / 0.32, 0, 1) : clamp(1 - (adsK - 0.15) / 0.45, 0, 1));
      const showCh = p.alive && (G_.subState === 'playing') && (thirdV || !this.scopeOn) && adsFade > 0.02;
      // 第 100 批：冲刺时准星只保留中心橙色圆点（隐藏四臂），停止冲刺立即恢复完整准星
      const sprintDot = !!(p.alive && p.sprinting && G_.subState === 'playing');
      if (ch._sp !== sprintDot) { ch._sp = sprintDot; ch.classList.toggle('sprintDot', sprintDot); }
      // 准心开合 = 真实子弹散布角度换算到屏幕像素：开镜/静止收紧、移动/连射/跳跃明显放大 → 所见即所打
      const op = showCh ? (thirdV ? '1' : (Math.round(adsFade * 100) / 100).toString()) : '0';
      if (ch._op !== op) { ch._op = op; ch.style.opacity = op; }
      if (showCh) {
        const _fov = (G_.camera && G_.camera.fov) ? G_.camera.fov : 76;
        const _pxPerRad = ((G_.vh || window.innerHeight) * 0.5) / Math.tan(_fov * Math.PI / 360);   // 第 28 批：横屏旋转时用逻辑视口高度，准星散布像素与画面一致
        const _sprPx = Math.tan(p.curSpreadDeg() * DEG) * _pxPerRad;
        const off = Math.round(clamp(2 + _sprPx, 2, 28));
        if (ch._gap !== off) {
          ch._gap = off;
          const T = this.$('chT'), B = this.$('chB'), L = this.$('chL'), R = this.$('chR');
          if (T) T.style.top = (13 - off) + 'px';
          if (B) B.style.top = (22 + off) + 'px';
          if (L) L.style.left = (13 - off) + 'px';
          if (R) R.style.left = (22 + off) + 'px';
        }
      }
    }
    // 第 45 批：第一人称开镜 → 只显示瞄准镜 / 瞄具上的准星（HUD 十字准心隐藏）
    const sr = this.$('sightRet');
    if (sr) {
      const thirdV2 = !!(G_.thirdOn && G_.thirdOn());
      const wd = p.wdef || {};
      const opId = wd.optic || 'iron';
      const od = (typeof OPTICS !== 'undefined' && OPTICS[opId]) || {};
      const scopedNow = !!od.scoped || wd.zoom >= 1.7 || opId === 'acog' || opId === 'sniper';
      const adsK2 = p.adsK || 0;
      // 第 62 批：机瞄开镜不显示准星（纯靠枪模机械照门/准星瞄准）；红点/全息/倍镜等光学瞄具保持镜内准星
      const want = !!p.alive && G_.subState === 'playing' && !thirdV2 && !this.scopeOn && !p.vehicle && !wd.melee && adsK2 > 0.55 && opId !== 'iron';
      if (sr._on !== want) { sr._on = want; sr.classList.toggle('on', want); }
      if (want) {
        const kind = 'dot';
        const col = od.dot || '#ff4a4a';
        if (sr._kind !== kind) { sr._kind = kind; sr.setAttribute('data-kind', kind); }
        if (sr._col !== col) { sr._col = col; sr.style.setProperty('--sr', col); }
      }
      const sv0 = this.$('scopeVig');
      if (sv0) {
        const scol = od.dot || (opId === 'iron' ? '#ffd84a' : '#ff4a4a');
        if (sv0._sc !== scol) { sv0._sc = scol; sv0.style.setProperty('--sc', scol); }
      }
    }
    // 第 76 批：只要 subState 从别的状态进入 playing（开局部署 / 阵亡重生 / 爆破回合重生），就给配装条提示 5 秒
    const _sub = G_.subState;
    if (_sub === 'playing' && this._lastSub !== 'playing') this.showGroupTip(5);
    this._lastSub = _sub;
    // 第 46 批：HUD 配装条（当前生效组 / 已选下一组待复活生效）
    this.refreshGroupTip();
    // 小地图
    this.mmT -= dt;
    if (this.mmT <= 0) { this.mmT = 0.07; this.drawMinimap(); this.setText('mmMode', G_.mdef.short); this.setText('mmCoord', Math.round(p.pos.x) + ',' + Math.round(p.pos.z)); }
    this.syncStanceBtns();
    // 自动按钮状态
    this.syncAutoButtons();
    this.syncViewBtn();
  },
  // 第 76 批：配装切换条改为「阵亡重生后提示 5 秒」——默认不显示，避免常驻压住准星下方的视野
  showGroupTip(sec) {
    this._gtUntil = (performance.now() / 1000) + (sec == null ? 5 : sec);
    const gt = this.$('groupTip'); if (gt) { gt.classList.remove('gtHide'); gt.style.display = 'block'; }
  },
  hideGroupTip() {
    this._gtUntil = 0;
    const gt = this.$('groupTip'); if (gt) { gt.classList.add('gtHide'); gt.style.display = 'none'; }
  },
  refreshGroupTip() {
    const gt = this.$('groupTip'); if (!gt) return;
    const G_ = Game, S = G.S; if (!S) return;
    // 第 76 批：只有 showGroupTip 的计时窗口内才显示
    const _on = (performance.now() / 1000) < (this._gtUntil || 0);
    if (gt._on !== _on) { gt._on = _on; gt.classList.toggle('gtHide', !_on); gt.style.display = _on ? 'block' : 'none'; }
    if (!_on) return;
    const arr = (Array.isArray(S.loadouts) && S.loadouts.length) ? S.loadouts : [S.loadout];
    const cur = Math.max(0, Math.min(arr.length - 1, (G_.activeGroup != null ? G_.activeGroup : (S.loadoutIdx | 0))));
    const pend = (G_.pendingGroup != null && G_.pendingGroup !== cur) ? G_.pendingGroup : -1;
    let txt, cls = '';
    if (G_.mode === 'gg') { txt = '🎒 军备竞赛 · 统一武器（配装切换已禁用）'; }
    else if (G_.mode === 'roulette') { txt = '🎡 轮盘大乱斗 · 每 20 秒全员同步换枪（配装切换已禁用）'; }
    else if (pend >= 0) {
      const gl = arr[pend] || {}; const w = WMAP[gl.primary] || {};
      txt = '🎒 已选 配装' + (pend + 1) + '「' + (gl.name || '') + '」' + (w.name ? ' · ' + w.name : '') + ' · 下次复活生效' + (G_.isTouch ? '（再点打开选择）' : '');
      cls = ' pending';
    } else {
      const gl = arr[cur] || {}; const w = WMAP[gl.primary] || {};
      txt = '🎒 配装' + (cur + 1) + '/' + arr.length + '「' + (gl.name || '') + '」' + (w.name ? ' · ' + w.name : '') + (G_.isTouch ? ' · 点此选择' : '');
    }
    if (gt._t !== txt || gt._c !== cls) { gt._t = txt; gt._c = cls; gt.textContent = txt; gt.className = cls; }
  },
  drawMinimap() {
    const cv = this.$('minimap'); if (!cv) return;
    const ctx = this.mmCtx || (this.mmCtx = cv.getContext('2d'));
    const G_ = Game, map = G_.map, p = G_.player, S = cv.width;
    ctx.clearRect(0, 0, S, S);
    const base = this.mapPre[map.id] || (this.mapPre[map.id] = mapTexture(map));
    ctx.drawImage(base, 0, 0, S, S);
    const k = S / map.size, half = map.size / 2;
    const X = x => (x + half) * k, Y = z => (z + half) * k;
    ctx.lineWidth = 1;
    if (G_.mode === 'dom') map.zones.forEach(z => {
      ctx.strokeStyle = z.owner === 1 ? '#3ad7ff' : z.owner === 2 ? '#ff4b55' : 'rgba(225,235,245,.75)';
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(z.x), Y(z.z), z.r * k, 0, TAU); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(z.name, X(z.x), Y(z.z));
    });
    // 第 128 批：大战场三据点（蓝=蓝隼 / 红=赤焰 / 黄=沙暴 / 灰=中立，外圈闪烁=争夺中）
    if (G_.mode === 'war' && map.zones) map.zones.forEach(z => {
      const zc = z.owner === 0 ? '#3ad7ff' : z.owner === 1 ? '#ff4b55' : z.owner === 2 ? '#ffd24a' : 'rgba(225,235,245,.75)';
      ctx.strokeStyle = zc; ctx.lineWidth = 2;
      if ((z.wc && z.wc.some(n => n > 0) && z.owner !== z.wc.findIndex(n => n > 0)) || (z.pulse || 0) > 0.2) ctx.setLineDash([3, 2]);
      ctx.beginPath(); ctx.arc(X(z.x), Y(z.z), z.r * k, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = zc; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(z.name, X(z.x), Y(z.z));
    });
    if (G_.mode === 'koth') {
      const ms = G_.ms;
      map.hpSpots.forEach((z, i) => {
        const on = i === ms.kothIdx;
        ctx.strokeStyle = on ? (ms.kothOwner === 1 ? '#3ad7ff' : ms.kothOwner === 2 ? '#ff4b55' : '#ffc46b') : 'rgba(225,235,245,.26)';
        ctx.lineWidth = on ? 2.2 : 1.1; ctx.beginPath(); ctx.arc(X(z.x), Y(z.z), z.r * k, 0, TAU); ctx.stroke();
        if (on) { ctx.fillStyle = ctx.strokeStyle; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', X(z.x), Y(z.z)); }
      });
    }
    if (G_.mode === 'kc' && G_.kcTags) G_.kcTags.forEach(tg => {
      ctx.fillStyle = tg.team === 1 ? '#ff5a62' : '#3ad7ff'; ctx.beginPath(); ctx.arc(X(tg.x), Y(tg.z), 3.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1; ctx.stroke();
    });
    if (G_.mode === 'sd') {
      const ms = G_.ms, site = map.sites[ms.plantSite];
      ctx.strokeStyle = '#ffb14a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(site.x), Y(site.z), site.r * k, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffc46b'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(site.name, X(site.x), Y(site.z));
      if (ms.bomb) { ctx.fillStyle = '#ff3344'; ctx.beginPath(); ctx.arc(X(ms.bomb.x), Y(ms.bomb.z), 4.5, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,70,80,.6)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(X(ms.bomb.x), Y(ms.bomb.z), 6 + (Math.sin(G_.time * 10) + 1) * 4, 0, TAU); ctx.stroke(); }
    }
    // 第 9 批：声呐 / 照明弹探测圈（把范围内敌人实时标在小地图上）
    const _reveals = G_.revealZones || [];
    for (const rz of _reveals) {
      if (rz.t <= 0) continue;
      ctx.save(); ctx.strokeStyle = rz.kind === 'flare' ? 'rgba(255,244,200,.75)' : 'rgba(106,216,255,.75)';
      ctx.lineWidth = 1.4; ctx.setLineDash(rz.kind === 'flare' ? [] : [4, 3]);
      ctx.beginPath(); ctx.arc(X(rz.x), Y(rz.z), rz.r * k, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(G_.time * 5); ctx.fillStyle = ctx.strokeStyle; ctx.fill(); ctx.restore();
    }
    // 空投补给标记
    if (G_.airdrop) {
      const ad = G_.airdrop, ax = X(ad.x), ay = Y(ad.z), pul = (Math.sin(G_.time * 6) + 1) * 0.5;
      ctx.strokeStyle = 'rgba(255,210,74,' + (0.45 + 0.45 * pul) + ')'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(ax, ay, 7 + pul * 5, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffd24a'; ctx.strokeStyle = '#3a2600'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(ax, ay - 5.2); ctx.lineTo(ax + 5.2, ay); ctx.lineTo(ax, ay + 5.2); ctx.lineTo(ax - 5.2, ay); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // 大战场战利品点位（按类型着色的小方块）
    if (G_.loots && G_.loots.length) {
      for (const lt of G_.loots) {
        if (!lt.alive) continue;
        const lx = X(lt.x), ly = Y(lt.z);
        ctx.fillStyle = '#' + lt.col.toString(16).padStart(6, '0');
        ctx.globalAlpha = 0.55 + 0.4 * Math.sin(G_.time * 6 + lt.x);
        ctx.fillRect(lx - 2, ly - 2, 4, 4);
      }
      ctx.globalAlpha = 1;
    }
    // 第 15 批：载具标记（方块 = 载具；空心灰 = 无人中立 / 实心彩 = 有乘员或归属阵营；熄灭深灰 = 等待刷新）
    if (G_.vehicles && G_.vehicles.length) {
      for (const v of G_.vehicles) {
        const vx = X(v.pos.x), vy = Y(v.pos.z);
        if (!v.alive) { ctx.fillStyle = 'rgba(90,100,110,.8)'; ctx.fillRect(vx - 4, vy - 4, 8, 8); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.strokeRect(vx - 4, vy - 4, 8, 8); continue; }
        const col = v.driver ? G.teamColor(v.driver.team) : (v.team >= 0 ? G.teamColor(v.team) : '#cfd6dd');
        ctx.save(); ctx.translate(vx, vy); ctx.rotate(-v.yaw);
        ctx.fillStyle = 'rgba(8,12,16,.78)'; ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.fillStyle = col; ctx.fillRect(-4, -4, 8, 8);
        ctx.fillStyle = 'rgba(8,12,16,.9)'; ctx.fillRect(-1.2, -6.5, 2.4, 4);      // 车头 / 炮口朝向
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; ctx.strokeRect(vx - 5.5, vy - 5.5, 11, 11);
        if (v.def.fly) { ctx.strokeStyle = 'rgba(160,235,255,.6)'; ctx.beginPath(); ctx.arc(vx, vy, 8.5, 0, TAU); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    }
    for (const a of G_.actors) {
      if (a.vehicle) continue;   // 车内乘员的位置由载具方块表示
      if (!a.alive || a === p) continue;
      const enemy = G_.isEnemy(p, a);
      // 第 121 批：未开枪不显示敌方目标；开火瞬间短暂显示后立刻消失；雷达扫描后全部显示（G.minimapEnemyShow）
      const show = enemy ? G.minimapEnemyShow(p, a) : true;
      if (!show) continue;
      const ex = X(a.pos.x), ey = Y(a.pos.z);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(-a.yaw);
      ctx.fillStyle = enemy ? ((G_.mode === 'war' || G_.mode === 'armor') ? G.teamColor(a.team) : '#ff5560') : '#3ad7ff';
      ctx.beginPath(); ctx.moveTo(0, -6.5); ctx.lineTo(4.6, 4.6); ctx.lineTo(0, 2); ctx.lineTo(-4.6, 4.6); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (enemy && (p.scanT > 0 || p.uavT > 0)) {
        const rr = 7.5 + (Math.sin(G_.time * 8 + a.id) + 1) * 1.6;
        ctx.strokeStyle = 'rgba(95,214,255,' + (0.55 + 0.35 * Math.sin(G_.time * 8 + a.id)) + ')'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ex, ey, rr, 0, TAU); ctx.stroke();
      }
    }
    // 玩家 + 视野扇形
    ctx.save(); ctx.translate(X(p.pos.x), Y(p.pos.z));
    ctx.rotate(-p.yaw);
    const grd = ctx.createRadialGradient(0, 0, 2, 0, 0, 30); grd.addColorStop(0, 'rgba(255,196,107,0.35)'); grd.addColorStop(1, 'rgba(255,196,107,0)');
    ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 30, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffc46b'; ctx.strokeStyle = '#1a0f00'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6.2, 6.4); ctx.lineTo(0, 3); ctx.lineTo(-6.2, 6.4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // 手雷飞行物
    for (const pr of G_.projectiles) { ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(X(pr.pos.x), Y(pr.pos.z), 2.4, 0, TAU); ctx.fill(); }
  }
};

