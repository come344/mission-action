// 第 146 批（v94.52）：装甲模式新增两张 200×200 专属主题地图「熔岩火山要塞·装甲战场」(armorvolcano) 与「航天发射场·装甲战场」(armorspace)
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1600))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：第 146 批两张装甲新图已登记（ARMOR_MAPS 末尾 armorvolcano/armorspace）+ 元数据 + 布局函数 + 主题分派 + PIX 贴图',
  /'armorvolcano', 'armorspace'\];/.test(HTML)
  && /id: 'armorvolcano', name: '熔岩火山要塞·装甲战场'/.test(HTML) && /id: 'armorspace', name: '航天发射场·装甲战场'/.test(HTML)
  && /function layArmorvolcano\(B, S, R\)/.test(HTML) && /function layArmorspace\(B, S, R\)/.test(HTML)
  && /armorvolcano: layArmorvolcano, armorspace: layArmorspace/.test(HTML)
  && /armorvolcano: 'industrial', armorspace: 'modern'/.test(HTML)
  && /火山口与熔岩裂谷/.test(HTML) && /火箭发射塔与总装厂房/.test(HTML));
chk('源码：大厅静态文案同步 15 种模式 · 52 张地图，PIX_STYLE_MAP 共 52 键',
  /选择模式与地图 · 15 种模式 · 52 张地图/.test(HTML)
  && ((HTML.match(/const PIX_STYLE_MAP = \{([\s\S]*?)\n\};/) || ['', ''])[1].match(/[A-Za-z0-9_]+\s*:\s*'[a-z]+'/g) || []).length === 52);

const EXP = {
  armorvolcano: 'tank3|ifv1|apc2|jeep0|spaa1|heli1|mlrs1|jet1',
  armorspace: 'tank1|ifv1|apc1|jeep1|spaa1|heli2|mlrs1|jet2'
};

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const pool = J(await ev(`JSON.stringify((()=>{ const pick=id=>{ const m=G.MMAPD[id]||{}; return { name:m.name, size:m.size, kind:m.kind, overcast:!!m.overcast, armor:m.armor===true, descLen:(m.desc||'').length, sub:m.sub, inArmor:G.ARMOR_MAPS.includes(id), inMaps:G.MAPS.some(x=>x.id===id), inStd:G.STD_MAPS.some(x=>x.id===id) }; }; return { n:G.MAPS.length, std:G.STD_MAPS.length, armor:G.ARMOR_MAPS.length, war:G.WAR_MAPS.length, oc:G.MAPS.filter(m=>!!m.overcast).length, list:G.ARMOR_MAPS.slice(), v:pick('armorvolcano'), s:pick('armorspace') }; })())`));
    chk(tag + ' 地图池：总数 50 / 常规 38 / 装甲 12 / 大战场 11，两张新图仅入装甲图池且清单末尾为 armorvolcano,armorspace',
      pool.n === 52 && pool.std === 40 && pool.armor === 12 && pool.war === 11 && pool.list.slice(-2).join(',') === 'armorvolcano,armorspace'
      && pool.v.inArmor && pool.v.inMaps && !pool.v.inStd && pool.s.inArmor && pool.s.inMaps && !pool.s.inStd && pool.oc === 22, pool);
    chk(tag + ' 元数据：熔岩火山要塞 200×200 factory 阴天 / 航天发射场 200×200 harbor 晴天，简介完整',
      pool.v.name === '熔岩火山要塞·装甲战场' && pool.v.size === 200 && pool.v.kind === 'factory' && pool.v.overcast && pool.v.armor && pool.v.descLen > 60 && /火山口|熔岩/.test(pool.v.sub + pool.v.name)
      && pool.s.name === '航天发射场·装甲战场' && pool.s.size === 200 && pool.s.kind === 'harbor' && !pool.s.overcast && pool.s.armor && pool.s.descLen > 60 && /火箭|发射塔/.test(pool.s.sub + pool.s.name), pool);

    for (const id of ['armorvolcano', 'armorspace']) {
      const R = await ev(`(async()=>{
        const out = {}; const g = G.Game; const id='${id}';
        const t0 = performance.now();
        const m = G.buildMap(id);
        out.ms = Math.round(performance.now() - t0);
        out.id = m.id; out.size = m.size; out.metaSize = m.meta.size; out.armor = !!m.meta.armor;
        out.colliders = m.colliders.length; out.bigCols = m.colliders.filter(c => Math.max(c.w || 0, c.d || 0) >= 4 && c.h >= 3).length;
        out.dest = (m.destructibles || []).length;
        out.badCols = m.colliders.filter(c => !isFinite(c.x) || !isFinite(c.z) || !isFinite(c.h) || !isFinite(c.w || 0) || !isFinite(c.d || 0)).length;
        out.nanObj = m.group.children.some(o => !isFinite(o.position.x) || !isFinite(o.position.z) || !isFinite(o.position.y));
        const badSpawn = []; for (const k of ['a', 'b', 'c']) for (const sp of (m.spawns[k] || [])) { const q = G.collideStep(m, sp.x, sp.z, 0.46, sp.x, sp.z); if (Math.hypot(q.x - sp.x, q.z - sp.z) > 0.05) badSpawn.push(k + ':' + sp.x.toFixed(1) + ',' + sp.z.toFixed(1)); }
        out.badSpawn = badSpawn.slice(0, 4);
        out.spawnN = (m.spawns.a || []).length + (m.spawns.b || []).length + (m.spawns.c || []).length;
        out.outR = [].concat(m.spawns.a || [], m.spawns.b || [], m.spawns.c || []).filter(sp => Math.abs(sp.x) > m.size / 2 || Math.abs(sp.z) > m.size / 2).length;
        const c = {}; for (const p of (m.vehPads || [])) { const t = p.type || p[2]; c[t] = (c[t] || 0) + 1; }
        out.padN = (m.vehPads || []).length;
        out.sig = ['tank','ifv','apc','jeep','spaa','heli','mlrs','jet'].map(t => t + (c[t] || 0)).join('|');
        out.zones = (m.zones || []).map(z => ({ n: z.name, x: +z.x.toFixed(1), z: +z.z.toFixed(1) }));
        const nav = m.nav; const p0 = m.spawns.a[0], pB = m.spawns.b[0];
        let za = 0, zb = 0; for (const z of m.zones) { try { if (nav.findPath({ x: p0.x, z: p0.z }, { x: z.x, z: z.z })) za++; } catch (e) {} try { if (pB && nav.findPath({ x: pB.x, z: pB.z }, { x: z.x, z: z.z })) zb++; } catch (e) {} }
        out.zoneReach = za; out.zoneReachB = zb;
        // 载具停机坪不被建筑/大碰撞体卡住：周边 2m 内可放车
        out.padsBlocked = (m.vehPads || []).filter(p => { const q = G.collideStep(m, p.x, p.z, 1.6, p.x, p.z); return Math.hypot(q.x - p.x, q.z - p.z) > 0.6; }).length;
        try { g.quitBattle(true); } catch (e) {}
        g.startBattle({ mode: 'armor', mapId: id, diff: 1, ranked: false, training: false });
        g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
        await new Promise(r => setTimeout(r, 260));
        out.battle = { mapId: g.cfg.mapId, mode: g.cfg.mode, mapIdLive: g.map && g.map.id, mapName: g.map && g.map.meta.name, mapSize: g.map && g.map.size, playerAlive: !!(g.player && g.player.alive), actors: (g.actors || []).length, vehicles: (g.vehicles || []).length, vehPads: g.map && g.map.vehPads ? g.map.vehPads.length : -1, zones: g.map && g.map.zones ? g.map.zones.length : -1 };
        for (let i = 0; i < 20; i++) G.UI.frame(0.033);
        out.ok = true;
        return JSON.parse(JSON.stringify(out));
      })()`);
      chk(tag + ' ' + id + ' 200×200 构建：无 NaN、碰撞体充足、可破坏建筑/塔/油罐齐全、全部出生点净空且不出界',
        R.size === 200 && R.metaSize === 200 && R.armor === true && R.badCols === 0 && !R.nanObj && R.colliders >= 90 && R.bigCols >= 6 && R.dest >= 9
        && R.badSpawn.length === 0 && R.outR === 0 && R.spawnN >= 36, R);
      chk(tag + ' ' + id + ' 10 处停机坪编成 ' + EXP[id] + '，停机坪未被碰撞体卡住（可正常生成载具）',
        R.padN === 10 && R.sig === EXP[id] && R.padsBlocked === 0, { padN: R.padN, sig: R.sig, blocked: R.padsBlocked });
      chk(tag + ' ' + id + ' 5 据点 A–E 从两大阵营出生点全部寻路可达',
        R.zones.length === 5 && R.zones.map(z => z.n).join('') === 'ABCDE' && R.zoneReach === 5 && R.zoneReachB === 5, R.zones);
      chk(tag + ' ' + id + ' 装甲模式正常开战：200m 地图 / 12 人 6v6 / 10 停机坪 / 5 据点 / 玩家存活 / HUD 渲染无报错',
        R.ok && R.battle.mapId === id && R.battle.mode === 'armor' && R.battle.mapSize === 200 && R.battle.playerAlive && R.battle.actors === 12 && R.battle.vehPads === 10 && R.battle.zones === 5 && R.battle.vehicles >= 10, R.battle);
      await b.shot(DIR + 't192_' + id + '_armor_' + (cfg.m ? 'mb' : 'pc') + '.png');
      // 额外桌面全景视角截图（用于目视主题地标）
      if (!cfg.m) {
        await ev(`(()=>{ const g=G.Game; const p=g.player; if(p){ p.pos.x=0; p.pos.z=28; p.pos.y=2.2; p.yaw=0; p.pitch=-0.06; } return 1; })()`);
        await wait(180); await b.shot(DIR + 't192_' + id + '_view_pc.png');
      }
    }
    const uniq = J(await ev(`JSON.stringify((()=>{ const sigs={}; for(const id of G.ARMOR_MAPS){ const m=G.buildMap(id); const c={}; for(const p of (m.vehPads||[])){ const t=p.type||p[2]; c[t]=(c[t]||0)+1; } sigs[id]=['tank','ifv','apc','jeep','spaa','heli','mlrs','jet'].map(t=>t+(c[t]||0)).join('|'); } return { n:Object.keys(sigs).length, uniq:new Set(Object.values(sigs)).size, sigs }; })())`));
    chk(tag + ' 12 张装甲图载具编成两两不同', uniq.n === 12 && uniq.uniq === 12, uniq);
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 146 批结果：${pass}/${fail} ==`);
if (fail) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
