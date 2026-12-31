// 第 145 批（v94.51）：大战场新增两张地图「跨海大桥·风暴湾」(stormbridge) 与「极地破冰科考站」(icecamp)
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests/screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1500))); if (ok) pass++; else { fail++; fails.push(n); } };

// 源码静态检查：两张新图登记 + 布局函数 + 主题分派 + 大厅文案同步 48 张地图
chk('源码：WAR_MAPS 扩至 11 张（末尾新增 stormbridge / icecamp），两套专属布局与主题分派已接线',
  /const WAR_MAPS = \[[^\]]*'stormbridge', 'icecamp'\]/.test(HTML)
  && /function layStormbridge\(/.test(HTML) && /function layIcecamp\(/.test(HTML)
  && /stormbridge: layStormbridge, icecamp: layIcecamp/.test(HTML)
  && /stormbridge: 'metal', icecamp: 'snow'/.test(HTML));
chk('源码：快速匹配静态文案同步 15 种模式 · 48 张地图，且两张新图在 PIX_STYLE_MAP 全覆盖（48 键 / 10 套贴图）',
  /选择模式与地图 · 15 种模式 · 48 张地图/.test(HTML)
  && ((HTML.match(/const PIX_STYLE_MAP = \{([\s\S]*?)\n\};/) || ['', ''])[1].match(/[A-Za-z0-9_]+\s*:\s*'[a-z]+'/g) || []).length === 48);

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const pool = J(await ev(`JSON.stringify((()=>{ const meta=id=>({m:G.MMAPD[id]||null, inStd:G.STD_MAPS.some(x=>x.id===id), inWar:G.WAR_MAPS.includes(id), inArmor:G.ARMOR_MAPS.includes(id)}); const pick=(o)=>o&&{name:o.m.name,size:o.m.size,kind:o.m.kind,overcast:!!o.m.overcast,noDistrict:!!o.m.noDistrict,descLen:(o.m.desc||'').length,inStd:o.inStd,inWar:o.inWar,inArmor:o.inArmor,sub:o.m.sub}; return {n:G.MAPS.length,std:G.STD_MAPS.length,armor:G.ARMOR_MAPS.length,war:G.WAR_MAPS.length,warList:G.WAR_MAPS.slice(),storm:pick(meta('stormbridge')),ice:pick(meta('icecamp')),overcast:G.MAPS.filter(m=>!!m.overcast).length}; })())`));
    chk(tag + ' 地图池：总数 48 / 常规 38 / 装甲 10 / 大战场 11，两张新图同时进入常规图池与大战场池且非装甲图',
      pool.n === 48 && pool.std === 38 && pool.armor === 10 && pool.war === 11 && pool.warList.slice(-2).join(',') === 'stormbridge,icecamp'
      && pool.storm && pool.ice && pool.storm.inStd && pool.storm.inWar && !pool.storm.inArmor && pool.ice.inStd && pool.ice.inWar && !pool.ice.inArmor, pool);
    chk(tag + ' 新图元数据：跨海大桥·风暴湾 100×100 harbor 阴天 / 极地破冰科考站 96×96 snow 阴天，主题专属布局不叠通用建筑，简介完整',
      pool.storm.name === '跨海大桥·风暴湾' && pool.storm.size === 100 && pool.storm.kind === 'harbor' && pool.storm.overcast && pool.storm.noDistrict && pool.storm.descLen > 40 && /大桥|跨海/.test(pool.storm.sub)
      && pool.ice.name === '极地破冰科考站' && pool.ice.size === 96 && pool.ice.kind === 'snow' && pool.ice.overcast && pool.ice.noDistrict && pool.ice.descLen > 40 && /破冰船|科考/.test(pool.ice.sub + pool.ice.name)
      && pool.overcast === 21, pool);

    for (const id of ['stormbridge', 'icecamp']) {
      const R = await ev(`(async()=>{
        const out = {}; const g = G.Game; const id='${id}';
        const meta = G.MMAPD[id];
        out.baseSize = meta.size;
        // 大战场 1.45 倍超宽版构建：无 NaN、出生点净空、全部据点在主战区可达
        const m = G.buildMap(id, true);
        out.size = m.size; out.big = m.big; out.metaSize = m.meta.size; out.id = m.id;
        out.colliders = m.colliders.length; out.bigCols = m.colliders.filter(c => Math.max(c.w || 0, c.d || 0) >= 4 && c.h >= 3).length;
        out.district = m.districtPlaced;
        out.zones = (m.zones || []).map(z => ({ n: z.name, x: +z.x.toFixed(1), z: +z.z.toFixed(1), r: z.r }));
        out.badCols = m.colliders.filter(c => !isFinite(c.x) || !isFinite(c.z) || !isFinite(c.h) || !isFinite(c.w || 0) || !isFinite(c.d || 0)).length;
        out.nanObj = m.group.children.some(o => !isFinite(o.position.x) || !isFinite(o.position.z) || !isFinite(o.position.y));
        const badSpawn = []; for (const k of ['a', 'b', 'c']) for (const sp of (m.spawns[k] || [])) { const q = G.collideStep(m, sp.x, sp.z, 0.46, sp.x, sp.z); if (Math.hypot(q.x - sp.x, q.z - sp.z) > 0.05) badSpawn.push(k + ':' + sp.x.toFixed(1) + ',' + sp.z.toFixed(1)); }
        out.badSpawn = badSpawn.slice(0, 4); out.spawnN = (m.spawns.a || []).length + (m.spawns.b || []).length;
        out.outR = m.spawns.a.concat(m.spawns.b).filter(sp => Math.abs(sp.x) > m.size / 2 || Math.abs(sp.z) > m.size / 2).length;
        const nav = m.nav; const p0 = m.spawns.a[0];
        let zoneReach = 0; for (const z of m.zones) { try { const pth = nav.findPath({ x: p0.x, z: p0.z }, { x: z.x, z: z.z }); if (pth) zoneReach++; } catch (e) {} }
        out.zoneReach = zoneReach;
        // 东西/南北连通：B 阵营出生点也可达中央 B 据点，证明桥面 / 冰原主战区没有断开
        let crossOk = 0; const pB = m.spawns.b[0]; if (pB) for (const z of m.zones) { try { if (nav.findPath({ x: pB.x, z: pB.z }, { x: z.x, z: z.z })) crossOk++; } catch (e) {} }
        out.crossOk = crossOk;
        // 开战实测（大战场）：加载 1.45 倍图、5 据点、HUD 正常
        try { g.quitBattle(true); } catch (e) {}
        g.startBattle({ mode: 'war', mapId: id, diff: 1, ranked: false, training: false });
        g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
        await new Promise(r => setTimeout(r, 260));
        out.battle = { mapId: g.cfg.mapId, mode: g.cfg.mode, mapBig: !!(g.map && g.map.big), mapSize: g.map && g.map.meta.size, mapZones: g.map ? g.map.zones.length : 0, playerAlive: !!(g.player && g.player.alive), actors: (g.actors || []).length, hudName: (g.map && g.map.meta.name) || '' };
        for (let i = 0; i < 20; i++) G.UI.frame(0.033);
        out.ok = true;
        return JSON.parse(JSON.stringify(out));
      })()`);
      const bigSize = id === 'stormbridge' ? 145 : 139;
      chk(tag + ' ' + id + ' 大战场 1.45 倍图构建：' + bigSize + '×' + bigSize + '，无 NaN、碰撞体充足、全部出生点净空且不出界',
        R.big === true && R.metaSize === bigSize && R.size === bigSize && R.id === id + '#war' && R.badCols === 0 && !R.nanObj && R.colliders >= 60 && R.bigCols >= 6
        && R.badSpawn.length === 0 && R.outR === 0 && R.spawnN >= 16, R);
      chk(tag + ' ' + id + ' 主题布局独立（不叠通用网格建筑），5 据点 A–E 在玩家与第二阵营出生点均寻路可达',
        R.district === 0 && R.zones.length === 5 && R.zones.map(z => z.n).join('') === 'ABCDE' && R.zoneReach === 5 && R.crossOk === 5, R);
      chk(tag + ' ' + id + ' 可正常以「大战场」模式开战：地图放大生效、5 据点、玩家存活、HUD 渲染无报错',
        R.ok && R.battle.mapId === id && R.battle.mode === 'war' && R.battle.mapBig === true && R.battle.mapSize === bigSize && R.battle.mapZones === 5 && R.battle.playerAlive && R.battle.actors >= 8, R.battle);
      await b.shot(DIR + 't191_' + id + '_war_' + (cfg.m ? 'mb' : 'pc') + '.png');
    }
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 145 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
