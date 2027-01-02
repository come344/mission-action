// 第 151 批（v94.57）：动态天气与夜战 —— 50 张图随机雨 / 雪 / 雾 / 黑夜 + 夜视仪 / 热成像瞄具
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
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1500))); if (ok) pass++; else { fail++; fails.push(name); } };

chk('源码：第 151 批天气系统 / 夜间雨雪粒子 / 夜视仪与热成像后处理已接入',
  /G\.WEATHER_MAP\s*=/.test(HTML) && /G\.rollWeatherId\s*=/.test(HTML)
  && /applyWeather\(this\.cfg\.weather/.test(HTML) && /updateWeather\(dt\)/.test(HTML)
  && /uVision\b/.test(HTML) && /uVisionK\b/.test(HTML) && /夜视仪/.test(HTML) && /vision: 'thermal'/.test(HTML)
  && /id="weatherChip"/.test(HTML) && /setWeather\(id\)/.test(HTML)
  && /weather: G\.rollWeatherId\(\)/.test(HTML) && /d\.training \? 'clear' : G\.rollWeatherId\(\)/.test(HTML));

const b = await launch({ width: 1280, height: 720 });
const ev = b.ev, wait = b.wait;
try {
  await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await b.nav(url);
  for (let i = 0; i < 220; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // 1. 天气数据 / 权重 / 抽取 / 瞄具数据 + 改装可选
  const d = J(await ev(`JSON.stringify((()=>{
    const out={};
    out.ids = G.WEATHER_IDS.slice();
    out.names = G.WEATHER_IDS.map(id => G.WEATHER_MAP[id] && G.WEATHER_MAP[id].name);
    out.icons = G.WEATHER_IDS.map(id => G.WEATHER_MAP[id] && G.WEATHER_MAP[id].icon);
    out.weightSum = +Object.values(G.WEATHER_WEIGHTS).reduce((a,b)=>a+b,0).toFixed(4);
    out.parts = G.WEATHER_IDS.filter(id => G.WEATHER_MAP[id].particle).map(id => id + ':' + G.WEATHER_MAP[id].particle).join(',');
    out.night = !!G.WEATHER_MAP.night.night;
    out.fogK = +G.WEATHER_MAP.fog.fogNear.toFixed(2);
    out.snowFogK = +G.WEATHER_MAP.snow.fogNear.toFixed(2);
    // 确定性区间验证 + 概率分布
    const mr = Math.random, bands = [];
    [0.10, 0.40, 0.60, 0.78, 0.93].forEach(r => { Math.random = () => r; bands.push(G.rollWeatherId()); });
    Math.random = mr; out.bands = bands;
    const cnt = {}; for (let i = 0; i < 3000; i++) { const w = G.rollWeatherId(); cnt[w] = (cnt[w] || 0) + 1; }
    out.cnt = cnt; out.allSeen = G.WEATHER_IDS.every(id => cnt[id] > 0);
    // 瞄具：夜视仪 / 热成像
    out.nvg = G.OPTICS.nvg ? { vision: G.OPTICS.nvg.vision, open: !!G.OPTICS.nvg.open, scoped: !!G.OPTICS.nvg.scoped, zmul: G.OPTICS.nvg.zmul, dot: G.OPTICS.nvg.dot } : null;
    out.thermalVision = G.OPTICS.thermal && G.OPTICS.thermal.vision;
    out.optTotal = G.OPTIC_IDS.length;
    out.m4Opts = G.gsOptions(WMAP.m4a1, 'optic').slice();
    out.glockOpts = G.gsOptions(WMAP.glock, 'optic').slice();
    out.rlOpts = G.gsOptions(WMAP.panzerfaust, 'optic').slice();
    let nvgGun=null, thGun=null;
    try { const m = G.buildGun('m4a1', null, 'nvg', []); nvgGun = { mesh: !!m, sight: !!(m && m.userData && m.userData.sight && m.userData.sight.isVector3) }; } catch(e) { nvgGun = { err: String(e) }; }
    try { const m = G.buildGun('m4a1', null, 'thermal', []); thGun = { mesh: !!m, sight: !!(m && m.userData && m.userData.sight && m.userData.sight.isVector3) }; } catch(e) { thGun = { err: String(e) }; }
    out.nvgGun = nvgGun; out.thGun = thGun;
    // 全武器池随机瞄具都能覆盖到 nvg/thermal 且合法
    let badRoll = 0, nvgRoll = 0, thRoll = 0;
    for (let i = 0; i < 5000; i++) { const w = G.WEAPONS[(i * 7) % G.WEAPONS.length]; if (w.melee) continue; const o = G.rollOptic(w.id); if (!G.OPTICS[o]) badRoll++; if (o === 'nvg') nvgRoll++; if (o === 'thermal') thRoll++; }
    out.roll = { badRoll, nvgRoll, thRoll };
    return out;
  })())`));
  chk('五种天气齐全（晴朗/暴雨/暴雪/浓雾/黑夜）且权重和为 1，雨雪有粒子、黑夜为夜间天气', d.ids.join(',') === 'clear,rain,snow,fog,night' && d.names.join(',') === '晴朗,暴雨,暴雪,浓雾,黑夜' && d.weightSum === 1 && d.parts === 'rain:rain,snow:snow' && d.night === true && d.fogK < d.snowFogK, d);
  chk('rollWeatherId 权重区间正确且 3000 次随机覆盖全部 5 种天气', d.bands.join(',') === 'clear,rain,snow,fog,night' && d.allSeen, { bands: d.bands, cnt: d.cnt });
  chk('夜视仪与热成像数据：nvg 开镜绿色夜视（非镜圈），thermal 标 vision=thermal，总瞄具 26 种', d.nvg && d.nvg.vision === 'nvg' && d.nvg.open && !d.nvg.scoped && d.nvg.dot === '#7dff8a' && d.thermalVision === 'thermal' && d.optTotal === 26, { nvg: d.nvg, th: d.thermalVision, n: d.optTotal });
  chk('夜视仪 / 热成像在步枪、手枪、火箭筒改装池均可选，且模型可正常建枪并带 sight', ['nvg','thermal'].every(o => d.m4Opts.includes(o) && d.glockOpts.includes(o) && d.rlOpts.includes(o)) && d.nvgGun.mesh && d.nvgGun.sight && d.thGun.mesh && d.thGun.sight, { m4: d.m4Opts.length, glock: d.glockOpts.length, rl: d.rlOpts.length, nvgGun: d.nvgGun, thGun: d.thGun });
  chk('全武器随机瞄具池合法且会随机到夜视仪 / 热成像', d.roll.badRoll === 0 && d.roll.nvgRoll > 5 && d.roll.thRoll > 5, d.roll);

  // 2. UI 开局入口传天气：launchBattle / againBattle / launchRanked 随机，训练场固定 clear
  const ui = J(await ev(`JSON.stringify((()=>{
    const out={}; const orig=G.Game.startBattle, caught=[]; G.Game.startBattle=function(cfg){ caught.push(cfg || {}); };
    const saveDeploy = G.UI.deploy;
    G.UI.deploy = { mode:'tdm', mapId:'desert', diff:1, ranked:false, training:false };
    G.UI.launchBattle();
    G.UI.deploy = { mode:'tdm', mapId:'train', diff:0, ranked:false, training:true };
    G.UI.launchBattle();
    G.Game.cfg = { mode:'tdm', mapId:'desert', diff:1, ranked:false, training:false, weather:'rain' };
    G.UI.againBattle();
    G.UI.launchRanked({ mode:'tdm', mapId:'desert', diff:1 });
    G.Game.startBattle = orig; G.UI.deploy = saveDeploy;
    out.n = caught.length;
    out.weathers = caught.map(c => c.weather);
    out.valid = caught.every(c => G.WEATHER_MAP[c.weather]);
    out.nonTrainingRandomOk = G.WEATHER_MAP[caught[0].weather] && G.WEATHER_MAP[caught[2].weather] && G.WEATHER_MAP[caught[3].weather];
    out.trainingClear = caught[1].weather === 'clear';
    out.hasChip = !!document.getElementById('weatherChip');
    return out;
  })())`));
  chk('真实开局入口（普通/再来一局/排位）全部传入随机天气，训练场固定晴朗', ui.n === 4 && ui.valid && ui.nonTrainingRandomOk && ui.trainingClear && ui.hasChip, ui);

  // 3. 逐一天气落地：默认 clear 兼容旧行为；雨 / 雪 / 雾 / 夜各自改变气象与 HUD
  const start = async (weather, setup) => {
    await ev(`(()=>{ ${setup || ''} const g=G.Game; const cfg={mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}; ${weather ? `cfg.weather=${JSON.stringify(weather)};` : ''} g.startBattle(cfg); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.frozenAI=true; if(g.player){ g.player.spawnProtect=0; g.player.alive=true; } })()`);
    await wait(280);
  };

  await start('');
  const clear = J(await ev(`JSON.stringify((()=>{ const g=G.Game, u=g.fxMat.uniforms, f=g.scene.fog;
    return { weather:g.weatherId, night:!!g._night, overcast:!!g._overcast, bg:g.scene.background.getHex(), fogColor:f.color.getHex(), fogNear:+f.near.toFixed(2), fogFar:+f.far.toFixed(2),
      points:!!g.weatherPoints, starN:g.starField&&g.starField.parent===g.scene?g.starField.geometry.attributes.position.count:0,
      sun:!!g.sunSprite, sunVis:g.sunSprite?g.sunSprite.visible:null, chip:getComputedStyle(document.getElementById('weatherChip')).display, low:u.uVision.value, lowK:u.uVisionK.value,
      lights:(g._atmoBase?g._atmoBase.lights:[]).map(L=>({ i:+L.i.toFixed(2), n:L.l.intensity })) }; })())`));
  chk('未指定天气时默认晴朗：不改变旧地图大气（_night/_overcast=false、无粒子、HUD 天气条隐藏、瞄具视觉关闭）', clear.weather === 'clear' && clear.night === false && clear.overcast === false && clear.points === false && clear.starN === 0 && clear.sun === true && clear.chip === 'none' && clear.low === 0 && clear.lowK === 0, clear);
  await b.shot(DIR + 't196_clear_desert.png');

  await start('rain');
  const rain = J(await ev(`JSON.stringify((()=>{ const g=G.Game, f=g.scene.fog, pts=g.weatherPoints, el=document.getElementById('weatherChip');
    const pos=pts?pts.geometry.attributes.position:null; const y0=pos?pos.array[1]:0;
    return { weather:g.weatherId, overcast:!!g._overcast, night:!!g._night, bgChanged:g.scene.background.getHex()!==${clear.bg},
      fogNear:+f.near.toFixed(2), fogFar:+f.far.toFixed(2), baseNear:+g._atmoBase.fogNear.toFixed(2), wf:g._weatherFog&&{n:+g._weatherFog.near.toFixed(2),f:+g._weatherFog.far.toFixed(2)},
      kind:pts&&pts.userData.kind, n:pts&&pts.userData.n, parentScene:!!(pts&&pts.parent===g.scene), y0:+y0.toFixed(3),
      sunHidden:g.sunSprite?g.sunSprite.visible===false:true, chipDisp:el.style.display, chipData:el.dataset.weather, chipTxt:el.textContent,
      lightsDim:(g._atmoBase.lights||[]).every(L=>L.l.intensity < L.i - 0.001) }; })())`));
  await wait(320);
  const rain2 = J(await ev(`JSON.stringify((()=>{ const g=G.Game, pts=g.weatherPoints; const arr=pts&&pts.geometry.attributes.position?pts.geometry.attributes.position.array:null; let moved=0; if(arr){ const p=g.player; moved=Math.hypot(pts.position.x-p.pos.x, pts.position.z-p.pos.z); } return { moved:+moved.toFixed(2) }; })())`));
  chk('暴雨：雾距收紧 / 背景变暗 / 光照降低 / 太阳隐藏 / 460 雨点粒子随玩家挂载并更新', rain.weather === 'rain' && rain.overcast && !rain.night && rain.bgChanged && rain.fogNear < rain.baseNear && rain.fogFar < clear.fogFar && rain.wf && rain.wf.n === rain.fogNear && rain.kind === 'rain' && rain.n === 460 && rain.parentScene && rain.sunHidden && rain.lightsDim, rain);
  chk('暴雨 HUD 天气条显示「🌧 暴雨 · 视野受阻」且粒子跟随玩家', rain.chipDisp === 'block' && rain.chipData === 'rain' && rain.chipTxt.indexOf('暴雨') >= 0 && rain.chipTxt.indexOf('视野受阻') >= 0 && rain2.moved < 1.5, { rain, rain2 });
  await b.shot(DIR + 't196_rain_desert.png');

  await start('snow');
  const snow = J(await ev(`JSON.stringify((()=>{ const g=G.Game, f=g.scene.fog, pts=g.weatherPoints, el=document.getElementById('weatherChip');
    return { weather:g.weatherId, kind:pts&&pts.userData.kind, n:pts&&pts.userData.n, color:pts?pts.material.color.getHex():0, opacity:pts?+pts.material.opacity.toFixed(2):0,
      fogNear:+f.near.toFixed(2), fogFar:+f.far.toFixed(2), wf:!!g._weatherFog, chip:el.textContent, chipData:el.dataset.weather, overcast:!!g._overcast }; })())`));
  chk('暴雪：320 白色雪片粒子 + 雾距收紧 + HUD 显示「❄ 暴雪」', snow.weather === 'snow' && snow.kind === 'snow' && snow.n === 320 && snow.color === 0xffffff && snow.opacity >= 0.8 && snow.fogNear < clear.fogNear && snow.fogFar < clear.fogFar && snow.wf && snow.overcast && snow.chipData === 'snow' && snow.chip.indexOf('暴雪') >= 0, snow);
  await b.shot(DIR + 't196_snow_desert.png');

  await start('fog');
  const fog = J(await ev(`JSON.stringify((()=>{ const g=G.Game, f=g.scene.fog, el=document.getElementById('weatherChip');
    return { weather:g.weatherId, points:!!g.weatherPoints, fogNear:+f.near.toFixed(2), fogFar:+f.far.toFixed(2), wf:g._weatherFog&&{n:+g._weatherFog.near.toFixed(2),f:+g._weatherFog.far.toFixed(2)},
      chip:el.textContent, chipData:el.dataset.weather, overcast:!!g._overcast, sunHidden:g.sunSprite?g.sunSprite.visible===false:true }; })())`));
  chk('浓雾：无粒子但雾距压缩最狠（能见度显著变短）+ 太阳隐藏 + HUD「🌫 浓雾」', fog.weather === 'fog' && fog.points === false && fog.fogNear < rain.fogNear && fog.fogFar < rain.fogFar && fog.wf && fog.overcast && fog.sunHidden && fog.chipData === 'fog' && fog.chip.indexOf('浓雾') >= 0, { fog, rainNear: rain.fogNear });

  await start('night');
  const night = J(await ev(`JSON.stringify((()=>{ const g=G.Game, f=g.scene.fog, bg=g.scene.background; const el=document.getElementById('weatherChip');
    const col={r:bg.r,g:bg.g,b:bg.b};
    return { weather:g.weatherId, night:!!g._night, overcast:!!g._overcast, bg:bg.getHex(), bgMax:Math.max(bg.r,bg.g,bg.b),
      starN:g.starField&&g.starField.parent===g.scene?g.starField.geometry.attributes.position.count:0, sunHidden:g.sunSprite?g.sunSprite.visible===false:true,
      lightsDim:(g._atmoBase.lights||[]).every(L=>L.l.intensity <= L.i*0.45), fogNear:+f.near.toFixed(2), chip:el.textContent, chipData:el.dataset.weather, points:!!g.weatherPoints }; })())`));
  chk('黑夜：_night=true、星空出现、太阳隐藏、背景极暗、光照降至 ≤45%、HUD「🌙 黑夜」', night.weather === 'night' && night.night && night.overcast && night.starN > 0 && night.sunHidden && night.bgMax < 0.12 && night.lightsDim && night.chipData === 'night' && night.chip.indexOf('黑夜') >= 0 && night.points === false, night);
  await b.shot(DIR + 't196_night_desert.png');

  // 4. 夜视仪：仅夜间/夜战自动生效（第 191 批起白天不开启）+ 拉回视野；关闭/阵亡回到普通视觉
  await start('night', `G.S.loadout.primary='m4a1'; G.S.gunsmith.m4a1=Object.assign({}, G.S.gunsmith.m4a1||{}, { optic:'nvg' });`);
  const nvg0 = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player,u=g.fxMat.uniforms;
    return { wOptic:p.wdef.optic, slotOptic:p.slotOptics[0], chip:document.getElementById('weatherChip').textContent }; })())`));
  await wait(420);
  const nvg = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player,u=g.fxMat.uniforms,f=g.scene.fog;
    return { target:g._visionTarget, mode:g._visionMode, k:+g._visionK.toFixed(2), uVision:u.uVision.value, uVisionK:+u.uVisionK.value.toFixed(2),
      adsk:+p.adsK.toFixed(2), fogNear:+f.near.toFixed(2), wfNear:g._weatherFog?+g._weatherFog.near.toFixed(2):null, baseNear:+g._atmoBase.fogNear.toFixed(2),
      visionFlag:G.OPTICS.nvg.vision, shader:!!g.fxMat.fragmentShader && g.fxMat.fragmentShader.indexOf('uVision') >= 0 }; })())`));
  chk('夜视仪夜间装备生效：无需开镜常驻绿色夜视（uVision=1、uVisionK≈1），夜间视野距离被拉回', nvg0.wOptic === 'nvg' && nvg0.slotOptic === 'nvg' && nvg.target === 1 && nvg.mode === 1 && nvg.k > 0.85 && nvg.uVision === 1 && nvg.uVisionK > 0.85 && nvg.fogNear > nvg.wfNear + 1 && nvg.fogNear < nvg.baseNear && nvg.shader, { nvg0, nvg });
  await b.shot(DIR + 't196_nvg_night.png');
  // 阵亡关闭
  await ev(`(()=>{ const g=G.Game; g.player.alive=false; for(let i=0;i<20;i++) g.updateWeather(0.05); })()`);
  const nvgOff = J(await ev(`JSON.stringify((()=>{ const g=G.Game,u=g.fxMat.uniforms; return { target:g._visionTarget, k:+g._visionK.toFixed(2), uVisionK:+u.uVisionK.value.toFixed(2), fogNear:+g.scene.fog.near.toFixed(2), wfNear:g._weatherFog?+g._weatherFog.near.toFixed(2):null }; })())`));
  chk('夜视仪在玩家阵亡后自动关闭并恢复天气雾距', nvgOff.target === 0 && nvgOff.k === 0 && nvgOff.uVisionK === 0 && nvgOff.wfNear && nvgOff.fogNear === nvgOff.wfNear, nvgOff);

  // 5. 热成像：仅开镜（ADS > 0.55）切橙黄热源视觉，松开恢复普通
  await start('night', `G.S.loadout.primary='m4a1'; G.S.gunsmith.m4a1=Object.assign({}, G.S.gunsmith.m4a1||{}, { optic:'thermal' });`);
  const th0 = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; p.adsK=0; for(let i=0;i<12;i++) g.updateWeather(0.05); const u=g.fxMat.uniforms; return { wOptic:p.wdef.optic, target:g._visionTarget, k:+g._visionK.toFixed(2), uVision:u.uVision.value, uVisionK:+u.uVisionK.value.toFixed(2) }; })())`));
  await ev(`(()=>{ const g=G.Game,p=g.player; p.adsK=0.5; for(let i=0;i<12;i++) g.updateWeather(0.05); })()`);
  const thHalf = J(await ev(`JSON.stringify({ target:G.Game._visionTarget, k:+G.Game._visionK.toFixed(2) })`));
  await ev(`(()=>{ const g=G.Game,p=g.player; p.adsK=0.8; for(let i=0;i<25;i++) g.updateWeather(0.05); })()`);
  const thOn = J(await ev(`JSON.stringify((()=>{ const g=G.Game,u=g.fxMat.uniforms,f=g.scene.fog; return { target:g._visionTarget, mode:g._visionMode, k:+g._visionK.toFixed(2), uVision:u.uVision.value, uVisionK:+u.uVisionK.value.toFixed(2), fogNear:+f.near.toFixed(2), wfNear:g._weatherFog?+g._weatherFog.near.toFixed(2):null, wfFar:g._weatherFog?+g._weatherFog.far.toFixed(2):null, fogFar:g._weatherFog?+g.scene.fog.far.toFixed(2):null, night:!!g._night }; })())`));
  await ev(`(()=>{ const p=G.Game.player; p.adsHeld=true; p.adsK=0.8; })()`); await wait(320);
  await b.shot(DIR + 't196_thermal_night.png');
  await ev(`(()=>{ const g=G.Game,p=g.player; p.adsHeld=false; p.adsK=0; for(let i=0;i<25;i++) g.updateWeather(0.05); })()`);
  const thOff = J(await ev(`JSON.stringify((()=>{ const g=G.Game,u=g.fxMat.uniforms; return { target:g._visionTarget, mode:g._visionMode, k:+g._visionK.toFixed(2), uVision:u.uVision.value, uVisionK:+u.uVisionK.value.toFixed(2), fogNear:+g.scene.fog.near.toFixed(2), wfNear:g._weatherFog?+g._weatherFog.near.toFixed(2):null }; })())`));
  chk('热成像装备：腰射保持普通视觉，ADS=0.5 不触发，ADS=0.8 触发 uVision=2 橙黄热源并拉回夜战雾距', th0.wOptic === 'thermal' && th0.target === 0 && th0.k === 0 && thHalf.target === 0 && thOn.target === 2 && thOn.mode === 2 && thOn.k > 0.9 && thOn.uVision === 2 && thOn.uVisionK > 0.9 && thOn.night && thOn.fogNear > thOn.wfNear && thOn.fogFar > thOn.wfFar, { th0, thHalf, thOn });
  chk('热成像松开开镜后平滑退出并恢复夜战雾距', thOff.target === 0 && thOff.mode === 0 && thOff.k === 0 && thOff.uVisionK === 0 && thOff.fogNear === thOff.wfNear, thOff);

  // 6. cleanupBattle 清理粒子 / 视觉 / 天气条 / 星星 / 夜间标志
  await ev(`(()=>{ const g=G.Game; g.cleanupBattle(); })()`);
  const cl = J(await ev(`JSON.stringify((()=>{ const g=G.Game,u=g.fxMat.uniforms,el=document.getElementById('weatherChip'); return { weather:g.weatherId, pts:!!g.weatherPoints, geo:!!g.weatherGeo, k:g._visionK, mode:g._visionMode, uVision:u.uVision.value, uVisionK:u.uVisionK.value, night:!!g._night, overcast:!!g._overcast, atmo:!!g._atmoBase, wf:!!g._weatherFog, chip:getComputedStyle(el).display, chipData:el.dataset.weather }; })())`));
  chk('cleanupBattle 完整清理：雨雪粒子 / 大气快照 / 夜视热成像 uniform / 夜间标志 / 天气条全部复位', cl.weather === 'clear' && cl.pts === false && cl.geo === false && cl.k === 0 && cl.mode === 0 && cl.uVision === 0 && cl.uVisionK === 0 && cl.night === false && cl.overcast === false && cl.atmo === false && cl.wf === false && cl.chip === 'none' && cl.chipData === 'clear', cl);

  chk('运行全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 5));
} finally {
  try { await b.close(); } catch (e) { }
}
console.log(`\n== t196_batch151: ${pass} pass / ${fail} fail ==`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
