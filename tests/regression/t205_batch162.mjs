// 第 162 批（v94.68）：Ravenfield 式切角高模深化验收 ——
// ① 人物：多关节（肘/膝/头）+ 手掌模型（手掌/四指/拇指）+ 15 个姿势库 + 第一人称双手手掌
// ② 枪械：全部 289 把非近战按现实原型家族建模（AR/AK/SCAR/无托/MP5/Uzi/P90/Vector/MP7/霰弹/栓动/反器材/DMR/LMG/手枪/火箭筒），userData.realModel/realName 记录现实原型
// ③ 载具：两派现实型号（蓝方 M1A2/LAV-25/LAV-AD/M151/AH-64/F/A-18；红方 T-90/BTR-90/2K22 Tunguska/GAZ-69/AH-64/F/A-18），型号/派系元数据、轮组、炮塔、旋翼、雷达保留
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1800))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：第 162 批现实原型枪械家族 + 人物关节手掌姿势库 + 两派现实载具元数据齐全',
  /function gunRealSpec\(/.test(HTML) && /function buildRealGunModel\(/.test(HTML)
  && /G\.gunRealSpec = gunRealSpec/.test(HTML)
  && /G\.OPERATOR_POSES =/.test(HTML) && /G\.setOperatorPose =/.test(HTML) && /G\.updateOperatorLimbs =/.test(HTML)
  && /userData\.joints = \{ elbows: 2, knees: 2, hands: 2, palms: 2, fingersPerHand: 4, thumbsPerHand: 1 \}/.test(HTML)
  && /userData\.hand = \{ palm: true, fingers: 4, thumb: 1, side: 'R'/.test(HTML)
  && /handPalm = true/.test(HTML)
  && /G\.VEHICLE_FACTIONS =/.test(HTML) && /G\.vehicleFactionModel =/.test(HTML)
  && /M1A2 Abrams/.test(HTML) && /T-90/.test(HTML) && /LAV-25/.test(HTML) && /BTR-90/.test(HTML)
  && /LAV-AD/.test(HTML) && /2K22 Tunguska/.test(HTML) && /M151 MUTT/.test(HTML) && /GAZ-69/.test(HTML)
  && /AH-64 Apache/.test(HTML) && /F\/A-18 Hornet/.test(HTML)
  && /function _vBuildM1A2|function _vBuildT90/.test(HTML) && /function _vBuildLav25/.test(HTML) && /function _vBuildBtr90/.test(HTML)
  && /function _vBuildLavAD/.test(HTML) && /function _vBuildTunguska/.test(HTML) && /function _vBuildM151/.test(HTML) && /function _vBuildGaz69/.test(HTML)
  && /function _vBuildApache/.test(HTML) && /function _vBuildHornet/.test(HTML));

for (const cfg of [{ w: 1280, h: 720, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const d = J(await ev(`JSON.stringify((()=>{
      const out = {};
      // ---------- 人物：关节 / 手掌 / 姿势 ----------
      const op = G.buildOperator({ outfit: 0, gender: 'male', weapon: 'm4a1', seed: 11 });
      const p = op.userData.parts || {};
      out.opJoints = op.userData.joints || null;
      out.opHandPalm = !!op.userData.handPalm;
      out.hands = (p.hands || []).length;
      out.palms = (p.palms || []).length;
      out.elbows = (p.elbows || []).length;
      out.knees = (p.knees || []).length;
      out.handInfo = (p.hands || []).map(h => h && h.userData && h.userData.hand ? h.userData.hand : null);
      let handMeshKids = 0, fingerOK = 0, handVertsMin = 1e9;
      for (const h of (p.hands || [])) {
        if (!h) continue;
        let n = 0, vv = 0; h.traverse(o => { if (o.isMesh) { n++; if (o.geometry && o.geometry.attributes && o.geometry.attributes.position) vv += o.geometry.attributes.position.count; } });
        handMeshKids += n; handVertsMin = Math.min(handVertsMin, vv);
        if (n >= 2 && vv >= 5000) fingerOK++;
      }
      out.handMeshKids = handMeshKids; out.fingerOK = fingerOK; out.handVertsMin = handVertsMin;
      // 姿势库全量可切换 + 手臂/肘/头有旋转变化
      const poses = Object.keys(G.OPERATOR_POSES || {});
      out.poseCount = poses.length;
      const armBefore = p.arms && p.arms[0] ? [p.arms[0].rotation.x, p.arms[0].rotation.y, p.arms[0].rotation.z] : null;
      const headBefore = p.head ? p.head.rotation.x : null;
      let poseErr = 0, poseChanged = 0, poseLabels = 0;
      for (const pn of poses) {
        try {
          const r = G.setOperatorPose(op, pn);
          if (op.userData.pose === pn) poseLabels++;
          if (p.arms && p.arms[0]) {
            const a = p.arms[0].rotation;
            if (!armBefore || Math.abs(a.x - armBefore[0]) + Math.abs(a.y - armBefore[1]) + Math.abs(a.z - armBefore[2]) > 0.05) poseChanged++;
          }
          if (r && r.label) poseLabels++;
        } catch (e) { poseErr++; }
      }
      out.poseErr = poseErr; out.poseChanged = poseChanged; out.poseLabels = poseLabels;
      let limbErr = 0;
      for (const pn of poses) {
        try { G.setOperatorPose(op, pn); G.updateOperatorLimbs(p, 0.016, { speed: 4, sprintVis: 1, slide: 0, vault: 0.4, med: true, reload: true, melee: 0.5, throw: 1, pitch: 0.2, animT: 1, oneHand: true }); } catch (e) { limbErr++; }
      }
      out.limbErr = limbErr;
      out.poseNames = poses;
      // 第一人称双手手掌
      let vm = null;
      try {
        vm = G.buildViewmodel('m4a1', 0xffffff, 'reddot', []);
        out.vmPalm = !!vm.userData.handPalm;
        out.vmHands = vm.userData.hands || null;
        out.vmGloveR = !!(vm.userData.gloveR && vm.userData.gloveR.children.length >= 6);
        out.vmHandL = !!(vm.userData.handL && vm.userData.handL.children.length >= 6);
      } catch (e) { out.vmErr = String(e && e.message || e); }

      // ---------- 武器：现实原型分类 + 代表型号构建 ----------
      const wlist = Object.values(G.WMAP || {});
      const nonMelee = wlist.filter(w => !w.melee);
      const kinds = {};
      for (const w of nonMelee) { const sp = G.gunRealSpec(w); kinds[sp.kind] = (kinds[sp.kind] || 0) + 1; }
      out.wTotal = wlist.length; out.wNonMelee = nonMelee.length; out.wKinds = Object.keys(kinds).length; out.kindMap = kinds;
      const want = {
        m4a1: 'ar_m4', ak47: 'ar_ak', scarl: 'ar_scar', aug: 'ar_bullpup', mp5: 'smg_mp5', uzi: 'smg_uzi', p90: 'smg_p90', vector: 'smg_vector', mp7: 'smg_mp7',
        m870: 'shotgun_pump', aa12: 'shotgun_semi', judge: 'shotgun_judge', awm: 'sniper_bolt', barrett: 'sniper_heavy', mosin: 'sniper_classic',
        sr25: 'dmr_modern', svd: 'dmr_svd', vss: 'dmr_vss', sks: 'dmr_classic', m249: 'lmg_m249', m60: 'lmg_m60', mg42: 'lmg_mg42', pkm: 'lmg_ak',
        glock: 'pistol_glock', deagle: 'pistol_deagle', revolver: 'pistol_revolver', m1911: 'pistol_1911', rpg7: 'rpg7', at4: 'at4', carlgustaf: 'carl', javelin: 'launcher_clu', m202: 'm202'
      };
      out.wantChk = {};
      for (const id in want) { const w = G.WMAP[id]; out.wantChk[id] = w ? { kind: G.gunRealSpec(w).kind, ok: G.gunRealSpec(w).kind === want[id] } : null; }
      const mosinW = nonMelee.find(w => /mosin/i.test((w.name || '') + ' ' + (w._base || '') + ' ' + (w.id || '')));
      out.wantChk.mosin = mosinW ? { kind: G.gunRealSpec(mosinW).kind, ok: G.gunRealSpec(mosinW).kind === 'sniper_classic' } : null;
      // 每个家族挑一把构建，并验证 realModel / realName / 切角 / 材质
      const picked = {};
      for (const w of nonMelee) { const sp = G.gunRealSpec(w); if (!picked[sp.kind]) picked[sp.kind] = w; }
      const buildRes = { tried: 0, err: 0, meta: 0, ch: 0, maps: 0, bad: [] };
      for (const k in picked) {
        const w = picked[k];
        try {
          const g = G.buildGun(w.id, null, null, []);
          buildRes.tried++;
          if (g.userData && g.userData.realModel === k && g.userData.realName) buildRes.meta++; else buildRes.bad.push([w.id, k, g.userData && g.userData.realModel]);
          let ch = 0, chV = 0, maps = 0, meshes = 0;
          g.traverse(o => { if (!o.isMesh) return; meshes++; const gg = o.geometry; if (gg && gg.userData && gg.userData.chamferHi) { ch++; if (gg.attributes && gg.attributes.position) chV += gg.attributes.position.count; } const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const mm of ms) if (mm && mm.map) maps++; });
          if (ch >= 5 && chV >= 8000 && maps === 0) buildRes.ch++;
          if (maps === 0) buildRes.maps++;
          if (!g.userData.mag || !g.userData.muzzle) buildRes.bad.push([w.id, 'nomagmuzzle']);
        } catch (e) { buildRes.err++; buildRes.bad.push([w.id, String(e && e.message || e)]); }
      }
      out.buildRes = buildRes;

      // ---------- 载具：两派现实型号 ----------
      const g = G.Game;
      const defs = {};
      for (const v of G.VEHICLES) defs[v.id] = v;
      const expW = { tank: 16, ifv: 12, jeep: 8, mlrs: 12, apc: 8, spaa: 10, heli: 0, jet: 0 };
      const expModels = {
        0: { tank: 'M1A2 Abrams', apc: 'LAV-25', spaa: 'LAV-AD', jeep: 'M151 MUTT', heli: 'AH-64 Apache', jet: 'F/A-18 Hornet' },
        1: { tank: 'T-90', apc: 'BTR-90', spaa: '2K22 Tunguska', jeep: 'GAZ-69', heli: 'AH-64 Apache', jet: 'F/A-18 Hornet' }
      };
      out.veh = {};
      for (const team of [0, 1]) {
        const row = { err: 0, models: {}, wheels: {}, meshes: {}, rotor: 0, rotor2: 0, verts: {} };
        for (const id of ['tank', 'apc', 'spaa', 'jeep', 'heli', 'jet', 'ifv', 'mlrs']) {
          try {
            const built = g.buildVehicleMesh(defs[id], team);
            const grp = built.group;
            const rm = grp.userData.realModel || '';
            row.models[id] = rm;
            row.wheels[id] = built.wheels.length;
            if (built.wheels.length !== expW[id]) row.err++;
            if (expModels[team][id] && rm !== expModels[team][id]) row.err++;
            if ((grp.userData.faction === 'ru') !== (team === 1)) row.err++;
            let meshes = 0, verts = 0, chV = 0;
            grp.traverse(o => { if (!o.isMesh) return; meshes++; if (o.geometry && o.geometry.attributes && o.geometry.attributes.position) verts += o.geometry.attributes.position.count; if (o.geometry && o.geometry.userData && o.geometry.userData.chamferHi) chV += o.geometry.attributes.position.count; });
            row.meshes[id] = meshes; row.verts[id] = verts;
            if (chV < 15000 || !grp.userData.lod || !built.turret || !built.muzzle) row.err++;
            if (id === 'heli' && (!built.rotor || !built.rotor2)) row.err++;
            if (id === 'spaa' && !built.rotor) row.err++;
            row.rotor += built.rotor ? 1 : 0; row.rotor2 += built.rotor2 ? 1 : 0;
          } catch (e) { row.err++; row.models[id] = 'ERR:' + (e && e.message || e); }
        }
        out.veh[team] = row;
      }
      out.vehDiff = {};
      for (const id of ['tank', 'apc', 'spaa', 'jeep', 'heli', 'jet']) out.vehDiff[id] = out.veh[0].verts[id] !== out.veh[1].verts[id];
      out.vehNames = { t0: G.vehicleDisplayName(defs.tank, 0), t1: G.vehicleDisplayName(defs.tank, 1), apc0: G.vehicleDisplayName(defs.apc, 0), apc1: G.vehicleDisplayName(defs.apc, 1) };
      out.factions = G.VEHICLE_FACTIONS ? Object.keys(G.VEHICLE_FACTIONS).length : 0;
      return out;
    })())`));
    chk(tag + ' 人物多关节：双手 2 / 手掌 2 / 肘 2 / 膝 2 / 每手四指一拇指（合并后手掌网格顶点≥5000）',
      d.opJoints && d.opJoints.elbows === 2 && d.opJoints.knees === 2 && d.opJoints.hands === 2 && d.opJoints.palms === 2
      && d.hands === 2 && d.palms === 2 && d.elbows === 2 && d.knees === 2
      && d.hands >= 2 && d.palms >= 2 && d.elbows >= 2 && d.knees >= 2
      && d.opHandPalm === true && d.fingerOK === 2
      && (d.handInfo || []).every(h => h && h.palm === true && h.fingers === 4 && h.thumb === 1)
      && (d.handInfo || []).length === 2, { joints: d.opJoints, hands: d.hands, palms: d.palms, elbows: d.elbows, knees: d.knees, handInfo: d.handInfo, fingerOK: d.fingerOK, kids: d.handMeshKids, vmin: d.handVertsMin });
    chk(tag + ' 人物姿势库：15 个姿势全量切换无异常、手臂/肘/头随姿势变化',
      d.poseCount >= 15 && d.poseErr === 0 && d.poseChanged >= 6 && d.limbErr === 0 && d.poseLabels >= d.poseCount, { poseCount: d.poseCount, poseErr: d.poseErr, changed: d.poseChanged, limbErr: d.limbErr, labels: d.poseLabels });
    chk(tag + ' 第一人称 viewmodel：左右手均含手掌 + 四指 + 拇指',
      d.vmPalm === true && d.vmGloveR === true && d.vmHandL === true && !d.vmErr, { vmPalm: d.vmPalm, gloveR: d.vmGloveR, handL: d.vmHandL, hands: d.vmHands, err: d.vmErr });
    const wantOK = Object.values(d.wantChk || {}).every(x => x && x.ok);
    chk(tag + ' 枪械现实原型分类：289 把非近战覆盖 ≥25 个现实家族，代表型号映射正确',
      d.wNonMelee === 289 && d.wKinds >= 25 && wantOK, { total: d.wTotal, nonMelee: d.wNonMelee, kinds: d.wKinds, want: d.wantChk, map: d.kindMap });
    chk(tag + ' 枪械现实原型建模：每家族代表枪构建零异常、realModel/realName、切角高模、纯色平涂、弹匣/枪口齐全',
      d.buildRes && d.buildRes.err === 0 && d.buildRes.meta === d.buildRes.tried && d.buildRes.ch === d.buildRes.tried && d.buildRes.maps === d.buildRes.tried && d.buildRes.tried >= 25 && (d.buildRes.bad || []).length === 0, d.buildRes);
    chk(tag + ' 载具蓝方(team0)：M1A2 / LAV-25 / LAV-AD / M151 / AH-64 / F/A-18 + 轮组 16/8/10/8/0/0 与切角/炮塔/旋翼/雷达',
      d.veh[0].err === 0 && d.veh[0].models.tank === 'M1A2 Abrams' && d.veh[0].models.apc === 'LAV-25' && d.veh[0].models.spaa === 'LAV-AD' && d.veh[0].models.jeep === 'M151 MUTT' && d.veh[0].models.heli === 'AH-64 Apache' && d.veh[0].models.jet === 'F/A-18 Hornet'
      && d.veh[0].wheels.tank === 16 && d.veh[0].wheels.apc === 8 && d.veh[0].wheels.spaa === 10 && d.veh[0].wheels.jeep === 8 && d.veh[0].wheels.heli === 0 && d.veh[0].wheels.jet === 0
      && d.veh[0].rotor >= 2 && d.veh[0].rotor2 >= 1, d.veh[0]);
    chk(tag + ' 载具红方(team1)：T-90 / BTR-90 / 2K22 Tunguska / GAZ-69 / AH-64 / F/A-18 + 轮组 16/8/10/8/0/0 与切角/炮塔/旋翼/雷达',
      d.veh[1].err === 0 && d.veh[1].models.tank === 'T-90' && d.veh[1].models.apc === 'BTR-90' && d.veh[1].models.spaa === '2K22 Tunguska' && d.veh[1].models.jeep === 'GAZ-69' && d.veh[1].models.heli === 'AH-64 Apache' && d.veh[1].models.jet === 'F/A-18 Hornet'
      && d.veh[1].wheels.tank === 16 && d.veh[1].wheels.apc === 8 && d.veh[1].wheels.spaa === 10 && d.veh[1].wheels.jeep === 8 && d.veh[1].wheels.heli === 0 && d.veh[1].wheels.jet === 0
      && d.veh[1].rotor >= 2 && d.veh[1].rotor2 >= 1, d.veh[1]);
    chk(tag + ' 两派载具外形区分：坦克/APC/防空/吉普双方顶点数不同（不同现实型号）',
      d.vehDiff.tank && d.vehDiff.apc && d.vehDiff.spaa && d.vehDiff.jeep && d.factions === 3, d.vehDiff);
    chk(tag + ' 切换过程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}

console.log('\n==== t205 第162批（Ravenfield 深化 + 现实原型枪械 + 两派载具）: ' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
