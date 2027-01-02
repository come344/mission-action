/* ============================================================
 * g3_actors.js —— 特效池 / 角色基类 / 人机 AI / 玩家武器系统
 * ============================================================ */
'use strict';

let ACTOR_UID = 1;
const _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3(), _e3 = new THREE.Vector3();

function dirFromAngles(yaw, pitch) {
  const cp = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
}
function dirToYaw(dx, dz) { return Math.atan2(-dx, -dz); }
function falloff(w, t) {
  if (w.melee || w.cls === '狙击枪') return 1;
  const a = w.range[0], b = w.range[1];
  // 第 73 批：大战场 100~200m 交战多，步枪 / 轻机枪 / 射手步枪远距保底伤害提到 0.72，不再 50m 外只剩 55% 像“没伤害”
  const minF = (w.cls === '突击步枪' || w.cls === '轻机枪' || w.cls === '射手步枪') ? 0.76 : (w.cls === '冲锋枪' || w.cls === '手枪' ? 0.62 : 0.55);
  if (t <= a) return 1;
  if (t >= b) return minF;
  return lerp(1, minF, (t - a) / (b - a));
}
/* 第 6 批：狙击枪远距离伤害强化 —— 距离越远伤害越高（40m 起递增，100m 以上达到满额 ×1.35） */
function sniperRangeMul(w, t) {
  if (!w || w.cls !== '狙击枪') return 1;
  const k = clamp((t - 40) / 60, 0, 1);
  return 1 + 0.35 * k;
}
G.dirFromAngles = dirFromAngles; G.dirToYaw = dirToYaw; G.sniperRangeMul = sniperRangeMul;
/* 第 43 批：武器特性结算（伤害 / 命中附带 / 吸血），玩家与人机通用 */
function weaponTraitDmgMul(w, dist) {
  const tr = (G.weaponTrait ? G.weaponTrait(w) : null); if (!tr) return 1;
  let m = 1;
  if (tr.id === 'far') {
    const th = (w && w.cls === '狙击枪') ? 45 : ((w && w.cls === '射手步枪') ? 30 : Math.max(16, (((w && w.range) ? w.range[0] : 10)) * 1.4));
    if (dist >= th) m *= 1.15;
  }
  if (tr.id === 'close' && dist <= 12) m *= 1.16;
  return m;
}
function weaponTraitHit(attacker, w, target, dmg) {
  const tr = (G.weaponTrait ? G.weaponTrait(w) : null); if (!tr) return;
  if (tr.id === 'slow' && target && target.alive) {
    if (target.applySlow) target.applySlow(2.0, 0.82);
    else { target.slowT = Math.max(target.slowT || 0, 2.0); target.slowMul = Math.min(target.slowMul || 1, 0.82); }
  }
  if (tr.id === 'vamp' && attacker && attacker.alive && attacker.hp < attacker.maxHp) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.max(1, (dmg || 0) * 0.04));
  }
}
function weaponTraitHeadMul(w) {
  const tr = (G.weaponTrait ? G.weaponTrait(w) : null);
  return (tr && tr.id === 'head') ? 1.12 : 1;
}
G.weaponTraitDmgMul = weaponTraitDmgMul; G.weaponTraitHit = weaponTraitHit; G.weaponTraitHeadMul = weaponTraitHeadMul;

/* 射线 vs 角色（头球 + 身体圆柱） */
function rayActor(o, d, a, maxT) {
  if (!a.alive) return null;
  const ax = a.pos.x, az = a.pos.z, ay = a.pos.y;
  // 第 7 批：按姿态（站立 / 半蹲 / 匍匐）调整头部与身体命中框高度
  const _st = a.stance || 'stand';
  const _headY = _st === 'prone' ? 0.52 : _st === 'crouch' ? 1.10 : 1.66;
  // 第 73 批：远距离命中框与角色实体肩宽对齐（原身体 0.36 / 头 0.24 偏细，大战场 60m 外瞄准肩胸经常“穿过去没反馈”）
  const _headR = _st === 'prone' ? 0.23 : _st === 'crouch' ? 0.26 : 0.27;
  const _bodyTop = _st === 'prone' ? 0.52 : _st === 'crouch' ? 1.00 : 1.50;
  const _bodyR = _st === 'prone' ? 0.42 : _st === 'crouch' ? 0.44 : 0.46;
  // 第 13 批：滑铲时身形后仰贴地，命中框按低姿态结算（头 0.92 / 身体 0.78）
  let _slide = a.slideT > 0;
  const _hY = _slide ? 0.92 : _headY, _hR = _slide ? 0.25 : _headR, _bT = _slide ? 0.82 : _bodyTop, _bR = _slide ? 0.40 : _bodyR;
  let tHead = Infinity;
  {
    const cx = ax - o.x, cy = ay + _hY - o.y, cz = az - o.z, r = _hR;
    const b = cx * d.x + cy * d.y + cz * d.z;
    const c = cx * cx + cy * cy + cz * cz - r * r;
    const disc = b * b - c;
    if (disc > 0) { const tt = b - Math.sqrt(disc); if (tt > 0.2 && tt < maxT) tHead = tt; }
  }
  let tBody = Infinity;
  {
    const ox = o.x - ax, oz = o.z - az;
    const A = d.x * d.x + d.z * d.z;
    if (A > 1e-8) {
      const B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - _bR * _bR;
      const disc = B * B - 4 * A * C;
      if (disc > 0) {
        const sq = Math.sqrt(disc);
        let t = (-B - sq) / (2 * A); if (t < 0) t = 0;
        const t2 = Math.max(t, (-B + sq) / (2 * A));
        if (t < maxT) {
          const y1 = o.y + d.y * t, y2 = o.y + d.y * Math.min(t2, maxT);
          if (Math.max(y1, y2) >= ay + 0.05 && Math.min(y1, y2) <= ay + _bT) tBody = t;
        }
      }
    }
  }
  if (tHead < tBody && tHead < maxT) return { t: tHead, head: true };
  if (tBody < maxT) return { t: tBody, head: false };
  return null;
}
G.rayActor = rayActor;

/* 第 57 批：人物实体碰撞体尺寸 —— 角色肩甲最宽约 0.44m、胸挂/背包纵深约 0.36m，
 * 此前只用 0.34/0.36m 圆，贴墙时肩膀、手臂和匍匐时的头/脚都会插进墙里。
 * 现在站立/半蹲覆盖整圈肩宽；匍匐用沿朝向前后展开的胶囊；滑铲加长校验。 */
const BODY_R = 0.45;
const SLIDE_HALF = 0.46, SLIDE_R = 0.42;
const PRONE_HALF = 0.56, PRONE_R = 0.44;
const PRONE_BODY_CENTER = 0.82;   // 匍匐可视化：模型原点后移，让头/脚以逻辑坐标为中心
/* 单次 2D 圆 vs AABB / 圆柱推出（供 collideStep 与胶囊解算共用） */
function circleResolveOnce(map, r, nx, nz, y) {
  const cols = map.colliders;
  for (let k = 0; k < cols.length; k++) {
    const c = cols[k];
    if (c.top < 0.45) continue;
    // 第 22 批：门楣 / 窗楣 / 屋顶 / 高架连廊属头顶体积，不挡地面移动（可从门洞 / 桥下穿行）
    // 第 170 批：有角色高度 y 时，头顶判定改为相对 y（miny > y+1.15）—— 旧逻辑写死绝对高度 miny>=1.9 会把山坡木屋（baseY=5.2/6.0）的整面墙都当成头顶体跳过导致穿墙
    if (y != null) {
      if (y > 1.2 && (c.top || 0) <= y + 0.35) continue;   // 第 121 批：站在航母甲板等高处平台（y=8.4）时不再被脚下高度以内的墙体碰撞体挡住
      if ((c.miny || 0) > y + 1.15) continue;   // 第 159 批：高处桥栏 / 二层构件（底面高出角色 1.15m 以上）不阻挡桥下涉水或楼下通行的角色
    } else if ((c.miny || 0) >= 1.9) continue;

    // 第 21 批：圆柱类障碍按「圆 vs 圆」推出（此前按外接正方形，四角空气也会挡路）
    if (c.shape === 'cyl') {
      const dx = nx - c.x, dz = nz - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2);
      if (d > 1e-5) { const push = (rr - d) / d; nx += dx * push; nz += dz * push; } else { nx += rr; }
      continue;
    }
    const cx = clamp(nx, c.minx, c.maxx), cz = clamp(nz, c.minz, c.maxz);
    const dx = nx - cx, dz = nz - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2), push = (r - d) / d;
      nx += dx * push; nz += dz * push;
    } else {
      const pL = nx - c.minx + r, pR = c.maxx - nx + r, pT = nz - c.minz + r, pB = c.maxz - nz + r;
      const m = Math.min(pL, pR, pT, pB);
      if (m === pL) nx = c.minx - r; else if (m === pR) nx = c.maxx + r;
      else if (m === pT) nz = c.minz - r; else nz = c.maxz + r;
    }
  }
  return { x: nx, z: nz };
}
/* 2D 圆 vs AABB 碰撞推出 */
function collideStep(map, x, z, r, nx, nz, y) {
  for (let iter = 0; iter < 2; iter++) { const q = circleResolveOnce(map, r, nx, nz, y); nx = q.x; nz = q.z; }
  return { x: nx, z: nz };
}
/* 第 57 批：匍匐胶囊（沿人物朝向 [-half, 0, +half] 三点圆扫掠，刚体平移解算）
 * 不旋转刚体、只平移中心：歪头/转身扫到墙时把整个人轻轻推出，避免头/脚/肩插墙。 */
function capsuleResolve(map, x, z, yaw, half, r, y) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  let nx = x, nz = z;
  const offs = [-half, 0, half];
  for (let it = 0; it < 3; it++) {
    let moved = false;
    for (let s = 0; s < 3; s++) {
      const off = offs[s], px = nx + fx * off, pz = nz + fz * off;
      const q = circleResolveOnce(map, r, px, pz, y);
      const dx = q.x - px, dz = q.z - pz;
      if (dx * dx + dz * dz > 1e-8) { nx += dx; nz += dz; moved = true; }
    }
    if (!moved) break;
  }
  const lim = (map.size || 120) / 2 - r - 0.05;
  nx = clamp(nx, -lim, lim); nz = clamp(nz, -lim, lim);
  return { x: nx, z: nz };
}
function capsuleClear(map, x, z, yaw, half, r) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const lim = (map.size || 120) / 2 - r - 0.05;
  for (const off of [-half, 0, half]) {
    const px = x + fx * off, pz = z + fz * off;
    if (Math.abs(px) > lim || Math.abs(pz) > lim) return false;
    const q = circleResolveOnce(map, r, px, pz);
    if (Math.hypot(q.x - px, q.z - pz) > 0.03) return false;
  }
  return true;
}
/* 按姿态选择人物碰撞体：匍匐胶囊 / 站立半蹲圆（2 次迭代）；第 121 批：行走/匍匐/滑铲都以圆形碰撞体挡在载具车身外，不能穿过载具 */
function moveActorBody(map, actor, nx, nz, r) {
  const ay = (actor.pos && actor.pos.y) || 0;
  const rr = r || BODY_R;
  let out;
  if (actor.stance === 'prone') out = capsuleResolve(map, nx, nz, actor.yaw, PRONE_HALF, PRONE_R, ay);
  else {
    for (let iter = 0; iter < 2; iter++) { const q = circleResolveOnce(map, rr, nx, nz, ay); nx = q.x; nz = q.z; }
    out = { x: nx, z: nz };
  }
  if (actor.game && G.vehicleResolve && !actor.vehicle) out = G.vehicleResolve(actor.game, out.x, out.z, rr, actor);
  return out;
}
/* 第 123 批：载具是否「贴地」（地面实体）—— 普通载具恒为 true；vtol 直升机仅在地面停放/起降阶段为 true，升空后 false；纯飞行载具（战机）恒 false */
/* 第 123 批：载具是否可登机 —— 地面载具 / 甲板舰载机恒可；vtol 直升机升空后不可（需等落地） */
G.vehBoardable = function (v) {
  if (!v || !v.def) return false;
  if (v.def.fly && v.def.vtol) return !v.air;
  return true;
};
G.vehGrounded = function (v) {
  if (!v || !v.def) return false;
  if (!v.def.fly) return true;
  if (v.def.vtol) return !v.air;
  return false;
};
/* 第 121 批：载具实体碰撞 —— 角色（玩家 / 人机）不能穿过地面载具；把 2D 圆从车身（沿车头方向的 3 个圆）推出，飞行载具不挡地面角色 */
G.vehicleResolve = function (game, x, z, r, actor) {
  const vs = game && game.vehicles;
  if (!vs || !vs.length) return { x, z };
  const ay = (actor && actor.pos && actor.pos.y) || 0;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < vs.length; i++) {
      const v = vs[i];
      if (!v.alive || !v.def || !G.vehGrounded(v)) continue;
      const py = v.pos.y || 0;
      if (Math.abs(py - ay) > 1.6) continue;
      const rad = Math.max(0.9, (v.def.radius || 2) * 0.82);
      const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
      for (let s = -1; s <= 1; s++) {
        const cx = v.pos.x + fx * rad * 0.72 * s, cz = v.pos.z + fz * rad * 0.72 * s, rr = rad + r;
        const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 0.001, push = rr - d;
          x += (dx / d) * push; z += (dz / d) * push;
        }
      }
    }
  }
  return { x, z };
};
G.BODY_R = BODY_R; G.SLIDE_HALF = SLIDE_HALF; G.SLIDE_R = SLIDE_R;
G.PRONE_HALF = PRONE_HALF; G.PRONE_R = PRONE_R; G.PRONE_BODY_CENTER = PRONE_BODY_CENTER;
/* 第 121 批：高处平台地面高度（航母飞行甲板 y=8.4）—— 只有当角色已在平台高度附近时才把平台视为地面，避免地面角色被吸上去 */
G.groundY = function (map, x, z, y) {
  let gy = 0;
  // 第 159 批：多地形地图基础地面取真实起伏高度（山坡 / 河床），桥面等 platform 高于地形时再覆盖
  if (map && typeof map.terrainY === 'function') gy = map.terrainY(x, z);
  const pl = map && map.platforms;
  if (pl) for (let i = 0; i < pl.length; i++) {
    const q = pl[i];
    if (x >= q.minx && x <= q.maxx && z >= q.minz && z <= q.maxz && (y == null || y >= q.y - 1.0) && q.y > gy) gy = q.y;
  }
  return gy;
};
G.circleResolveOnce = circleResolveOnce; G.capsuleResolve = capsuleResolve; G.capsuleClear = capsuleClear; G.moveActorBody = moveActorBody;
G.collideStep = collideStep;

/* ============================================================
   第 42 批：翻越系统 —— 玩家 / 人机遇到翻越高度上限内的障碍时翻越过去
   - 普通档：顶面高度 0.45~2.325m（第 101 批：原 1.55m 上限 ×1.5）、贴地、沿行进方向厚度 ≤2.25m 的障碍
   - 第 77 批跳撑档：2.345~2.925m（第 101 批：原 1.95m 上限 ×1.5）薄障碍，只有玩家主动按跳跃才触发
   - 更高墙体 / 厚集装箱 / 长雪墙 / 头顶悬空物一律不可翻越
   - 翻越轨迹：水平 smoothstep + 垂直正弦弧线（脚离地高过障碍顶面），落点必须无碰撞
   ============================================================ */
const VAULT_MAX_H = 2.325;        // 第 101 批：翻越高度整体提升一半（1.55 × 1.5）
/* 第 77 批：比自动翻越上限「稍高一点」的障碍，平时不会自己翻；玩家在障碍前按跳跃（空格 / 手机跳跃键）时触发「跳撑翻越」动作翻过去。
   第 101 批：跳撑上限同步提升一半（1.95 × 1.5 = 2.925m）；再高的墙（>2.925m 及地图 9m 外围墙）仍然不可翻越，避免跳出地图。 */
const VAULT_MAX_H_JUMP = 2.925;
const VAULT_HIGH_MIN = VAULT_MAX_H + 0.02;
const VAULT_MIN_TOP = 0.45;
const VAULT_MAX_DEPTH = 2.25;
const VAULT_MAX_REACH = 1.35;
const VAULT_HIGH_MAX_DEPTH = 1.35;   // 高障碍只允许薄墙沿 / 窄箱，厚集装箱仍然不能跳翻
const VAULT_HIGH_MAX_REACH = 1.15;
function vaultRayBox(ox, oz, dx, dz, c) {
  let tmin = -1e9, tmax = 1e9;
  if (Math.abs(dx) < 1e-6) { if (ox < c.minx || ox > c.maxx) return null; }
  else {
    let t1 = (c.minx - ox) / dx, t2 = (c.maxx - ox) / dx;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
  }
  if (Math.abs(dz) < 1e-6) { if (oz < c.minz || oz > c.maxz) return null; }
  else {
    let t1 = (c.minz - oz) / dz, t2 = (c.maxz - oz) / dz;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
  }
  if (tmax < tmin || tmax < 0) return null;
  return { tmin: Math.max(0, tmin), tmax };
}
function vaultRayCyl(ox, oz, dx, dz, c) {
  const fx = ox - c.x, fz = oz - c.z, b = fx * dx + fz * dz, cc = fx * fx + fz * fz - c.r * c.r;
  if (cc <= 0) { const s = Math.sqrt(Math.max(0, b * b - cc)); return { tmin: 0, tmax: -b + s }; }
  const disc = b * b - cc; if (disc < 0) return null;
  const s = Math.sqrt(disc), t1 = -b - s, t2 = -b + s;
  if (t2 < 0) return null;
  return { tmin: Math.max(0, t1), tmax: t2 };
}
function vaultLandingClear(map, x, z, r) {
  const half = (map.size || 60) / 2 - 1.0;
  if (Math.abs(x) > half || Math.abs(z) > half) return false;
  const cols = map.colliders || [];
  for (let k = 0; k < cols.length; k++) {
    const c = cols[k], top = c.top != null ? c.top : c.h, miny = c.miny || 0;
    if (top < 0.45 || miny >= 1.9) continue;
    if (c.shape === 'cyl') {
      const dx = x - c.x, dz = z - c.z, rr = r + c.r - 0.03;
      if (dx * dx + dz * dz < rr * rr) return false;
    } else {
      const cx = clamp(x, c.minx, c.maxx), cz = clamp(z, c.minz, c.maxz);
      const dx = x - cx, dz = z - cz, rr = r - 0.03;
      if (dx * dx + dz * dz < rr * rr) return false;
    }
  }
  return true;
}
/* 第 57 批：翻越弧线全路径校验 —— 除落点外，还要确认中途不蹭到两侧高墙、柱子或头顶门楣/连廊。
 * 对每个采样点计算脚底弧线高度 y：比脚底还矮的障碍（可跨过）与完全在头顶上方的体积不算；其余按人物半径做圆相交。 */
function vaultArcClear(map, ox, oz, tx, tz, peak, r, skip) {
  const cols = map.colliders || [];
  const steps = 12;
  for (let k = 1; k < steps; k++) {
    const t = k / steps, e = t * t * (3 - 2 * t);
    const px = ox + (tx - ox) * e, pz = oz + (tz - oz) * e;
    const y = Math.sin(Math.PI * t) * peak;
    for (let j = 0; j < cols.length; j++) {
      const c = cols[j];
      if (c === skip) continue;
      const cTop = c.top != null ? c.top : c.h, cMin = c.miny || 0;
      if (cTop < 0.45) continue;
      if (cTop < y + 0.45) continue;          // 脚底已高过障碍顶面 → 跨过
      if (cMin >= y + 1.75) continue;         // 障碍底面在头顶上方 → 从下方通过
      if (c.shape === 'cyl') {
        const dx = px - c.x, dz = pz - c.z, rr = r + c.r - 0.02;
        if (dx * dx + dz * dz < rr * rr) return false;
      } else {
        const cx = clamp(px, c.minx, c.maxx), cz = clamp(pz, c.minz, c.maxz);
        const dx = px - cx, dz = pz - cz, rr = r - 0.02;
        if (dx * dx + dz * dz < rr * rr) return false;
      }
    }
  }
  return true;
}
function findVault(map, actor, dx, dz, allowHigh) {
  if (!map || !map.colliders || !actor || !actor.pos) return null;
  const len = Math.hypot(dx || 0, dz || 0);
  if (len < 1e-4) return null;
  dx /= len; dz /= len;
  const ox = actor.pos.x, oz = actor.pos.z, r = BODY_R;   // 第 57 批：落点/弧线统一按肩宽 0.45m 校验
  const highCap = allowHigh ? VAULT_MAX_H_JUMP : VAULT_MAX_H;
  let best = null, bestT = 1e9;
  const cols = map.colliders;
  for (let k = 0; k < cols.length; k++) {
    const c = cols[k], top = c.top != null ? c.top : c.h, miny = c.miny || 0;
    if (top < 0.45 || miny >= 1.9) continue;
    const hit = c.shape === 'cyl' ? vaultRayCyl(ox, oz, dx, dz, c) : vaultRayBox(ox, oz, dx, dz, c);
    if (!hit || hit.tmax <= 0.02) continue;
    const tmin = Math.max(0, hit.tmin);
    // 高障碍（跳撑翻越）要求贴得更近才触发，避免隔着老远被高箱吸过去
    const reach = top > VAULT_HIGH_MIN ? VAULT_HIGH_MAX_REACH : VAULT_MAX_REACH;
    if (tmin > reach) continue;
    if (tmin < bestT - 0.015) { best = { c, top, miny, tmin, tmax: hit.tmax }; bestT = tmin; }
  }
  if (!best) return null;
  if (best.top > highCap + 0.02 || best.miny > 0.5) return null;   // 高墙 / 悬空障碍不可翻
  const isHigh = best.top > VAULT_HIGH_MIN;
  const depth = best.tmax - best.tmin;
  // 第 77 批：高障碍只允许薄沿（≤1.35m）；普通矮障碍维持 ≤2.25m
  if (depth > (isHigh ? VAULT_HIGH_MAX_DEPTH : VAULT_MAX_DEPTH) + 0.04) return null;
  const landDist = best.tmax + r + 0.55;
  const lx = ox + dx * landDist, lz = oz + dz * landDist;
  if (!vaultLandingClear(map, lx, lz, r)) return null;
  // 高障碍需要更高的撑跳弧线（脚要高过墙沿），动作时长也略长，像先起跳再撑过去
  const peak = best.top + (isHigh ? 0.26 : 0.18);
  const dur = isHigh
    ? clamp(0.56 + best.top * 0.07 + Math.min(0.10, depth * 0.05), 0.60, 0.80)
    : clamp(0.46 + best.top * 0.075 + Math.min(0.12, depth * 0.045), 0.48, 0.70);
  // 第 57 批：侧墙 / 柱子 / 低门楣挡路时取消翻越，避免翻越插值把人带进墙里
  if (!vaultArcClear(map, ox, oz, lx, lz, peak, r, best.c)) return null;
  return { tx: lx, tz: lz, top: best.top, depth, dist: landDist, peak, dur, dirX: dx, dirZ: dz, high: isHigh };
}
G.findVault = findVault;
G.VAULT_MAX_H = VAULT_MAX_H;
G.VAULT_MAX_H_JUMP = VAULT_MAX_H_JUMP;

function segPointDist(ax, ay, az, bx, by, bz, px, py, pz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const l2 = dx * dx + dy * dy + dz * dz || 1;
  let t = ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2;
  t = clamp(t, 0, 1);
  const cx = ax + dx * t - px, cy = ay + dy * t - py, cz = az + dz * t - pz;
  return Math.hypot(cx, cy, cz);
}

/* ============================================================
 *  特效池
 * ============================================================ */
const FX = G.Effects = {
  inited: false, tracers: [], parts: [], smokes: [], flashes: [],
  init(scene) {
    this.scene = scene;
    this.tracers.length = 0; this.parts.length = 0; this.smokes.length = 0; this.flashes.length = 0;
    // 第 19 批：曳光弹改为单次 LineSegments 绘制（原 26 个独立 Mesh + 26 个材质 → 1 个 draw call）
    const trGeo = new THREE.BufferGeometry();
    const trPos = new Float32Array(26 * 2 * 3), trCol = new Float32Array(26 * 2 * 3);
    trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3));
    trGeo.setAttribute('color', new THREE.BufferAttribute(trCol, 3));
    const trLines = new THREE.LineSegments(trGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    trLines.frustumCulled = false; trLines.renderOrder = 6; scene.add(trLines);
    this.trPos = trPos; this.trCol = trCol; this.trGeo = trGeo; this.trLines = trLines;
    for (let i = 0; i < 26; i++) this.tracers.push({ life: 0, max: 0.06, x1: 0, y1: -99, z1: 0, x2: 0, y2: -99, z2: 0, r: 1, g: 0.85, b: 0.6 });
    // 第 19 批：粒子改为单个 THREE.Points 渲染（原 140 个独立 Mesh + 140 个材质 → 1 个 draw call）
    const pGeo = new THREE.BufferGeometry();
    this.pPos = new Float32Array(160 * 3); this.pCol = new Float32Array(160 * 4); this.pSize = new Float32Array(160);
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    pGeo.setAttribute('pcolor', new THREE.BufferAttribute(this.pCol, 4));
    pGeo.setAttribute('psize', new THREE.BufferAttribute(this.pSize, 1));
    this.pGeo = pGeo;
    this.pMat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 420 } },
      vertexShader: 'attribute float psize; attribute vec4 pcolor; varying vec4 vColor; uniform float uScale; void main(){ vColor = pcolor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = psize * uScale / max(2.0, -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec4 vColor; void main(){ if (vColor.a < 0.03) discard; gl_FragColor = vColor; }',
      transparent: true, depthWrite: false
    });
    const pts = new THREE.Points(pGeo, this.pMat);
    pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
    this.pPoints = pts;
    for (let i = 0; i < 140; i++) this.parts.push({ life: 0, max: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, grav: 9, size: 0.08, cr: 1, cg: 1, cb: 1 });
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8),
        new THREE.MeshLambertMaterial({ color: 0xb9c0c6, transparent: true, opacity: 0.0, depthWrite: false }));
      m.visible = false; scene.add(m);
      this.smokes.push({ mesh: m, active: false, pos: new THREE.Vector3(), r: 3, t: 0, dur: 6, grow: 1 });
    }
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; scene.add(m);
      this.flashes.push({ mesh: m, life: 0, max: 0.3, r: 1 });
    }
    // 第 186 批：水面扩散涟漪（对象池 Ring 网格）与水柱（对象池开口圆锥柱）—— 仅溪谷山镇水面触发，开销极小
    this.ripples = []; this.columns = [];
    {
      const rGeo = new THREE.RingGeometry(0.86, 1.0, 30);
      for (let i = 0; i < 14; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xdff5ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
        const m = new THREE.Mesh(rGeo, mat); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 4; m.frustumCulled = true; scene.add(m);
        this.ripples.push({ mesh: m, t: 0, life: 0.9, delay: 0, s: 1, active: false });
      }
      const cGeo = new THREE.CylinderGeometry(0.12, 0.5, 1, 10, 1, true);
      for (let i = 0; i < 6; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xe4f6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
        const m = new THREE.Mesh(cGeo, mat); m.visible = false; m.renderOrder = 4; scene.add(m);
        this.columns.push({ mesh: m, t: 0, life: 0.9, s: 1, y0: 0, active: false });
      }
    }
    // 第 187 批：抛壳弹壳对象池（28 发 InstancedMesh 单次绘制；重力/落地弹跳/1.6s 回收）
    this.shells = []; this.shellIM = null;
    try {
      const sGeo = new THREE.CylinderGeometry(0.014, 0.016, 0.058, 6);
      const sMat = new THREE.MeshBasicMaterial({ color: 0xd9b25e });
      const im = new THREE.InstancedMesh(sGeo, sMat, 28);
      im.frustumCulled = false; im.renderOrder = 3;
      const dm = new THREE.Object3D(); dm.scale.setScalar(0); dm.updateMatrix();
      for (let i = 0; i < 28; i++) im.setMatrixAt(i, dm.matrix);
      im.instanceMatrix.needsUpdate = true;
      scene.add(im);
      this.shellIM = im; this._shellDummy = new THREE.Object3D();
      for (let i = 0; i < 28; i++) this.shells.push({ active: false, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wz: 0, life: 0, floor: 0.04, bounces: 0 });
    } catch (e) { }
    // 第 189 批：建筑 / 载具破坏碎片对象池（72 槽 InstancedMesh 单次绘制；飞行/落地弹跳/停留后缩小淡出；纯视觉，不进碰撞/寻路/存档）
    this.debris = []; this.debrisIM = null; this._debrisDummy = null; this._debrisCap = 72; this._debrisSeq = 0;
    try {
      const dGeo = new THREE.BoxGeometry(1, 1, 1);
      const dMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      const im = new THREE.InstancedMesh(dGeo, dMat, 72);
      im.frustumCulled = false; im.renderOrder = 2;
      const dm = new THREE.Object3D(); dm.scale.setScalar(0); dm.updateMatrix();
      const dc = new THREE.Color(0xffffff);
      for (let i = 0; i < 72; i++) { im.setMatrixAt(i, dm.matrix); im.setColorAt(i, dc); }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      scene.add(im);
      this.debrisIM = im; this._debrisDummy = new THREE.Object3D(); this._debrisColor = new THREE.Color();
      for (let i = 0; i < 72; i++) this.debris.push({ active: false, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, sx: 0.5, sy: 0.35, sz: 0.5, floor: 0.04, t: 0, rest: 6, fade: 1.1, age: 0, bounces: 0, landed: false, restMode: true, kind: 'build', dust: false, water: false, seq: 0 });
    } catch (e) { }
    this.inited = true;
  },
  reset() {
    if (!this.inited) return;
    this.tracers.forEach(t => { t.life = 0; });
    this.parts.forEach(t => { t.life = 0; });
    this.smokes.forEach(s => { s.active = false; s.mesh.visible = false; });
    this.flashes.forEach(f => { f.life = 0; f.mesh.visible = false; });
    if (this.ripples) this.ripples.forEach(r => { r.active = false; r.mesh.visible = false; r.mesh.material.opacity = 0; });
    if (this.columns) this.columns.forEach(c => { c.active = false; c.mesh.visible = false; c.mesh.material.opacity = 0; });
    if (this.shells && this.shellIM && this._shellDummy) {
      const dm = this._shellDummy; dm.scale.setScalar(0); dm.updateMatrix();
      for (let i = 0; i < this.shells.length; i++) { this.shells[i].active = false; this.shellIM.setMatrixAt(i, dm.matrix); }
      this.shellIM.instanceMatrix.needsUpdate = true;
    }
    if (this.debris && this.debrisIM && this._debrisDummy) {
      const dm = this._debrisDummy; dm.position.set(0, -99, 0); dm.rotation.set(0, 0, 0); dm.scale.setScalar(0); dm.updateMatrix();
      for (let i = 0; i < this.debris.length; i++) { this.debris[i].active = false; this.debrisIM.setMatrixAt(i, dm.matrix); }
      this.debrisIM.instanceMatrix.needsUpdate = true;
      this._debrisWasAny = false;
    }
    if (this.trGeo) this.trGeo.setDrawRange(0, 0);
    if (this.pGeo) this.pGeo.setDrawRange(0, 0);
  },
  tracer(x1, y1, z1, x2, y2, z2, color, width) {
    if (!this.inited) return;
    let slot = null;
    for (const t of this.tracers) if (t.life <= 0) { slot = t; break; }
    if (!slot) slot = this.tracers[0];
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return;
    const c = color || 0xffd9a0;
    slot.x1 = x1; slot.y1 = y1; slot.z1 = z1; slot.x2 = x2; slot.y2 = y2; slot.z2 = z2;
    slot.r = ((c >> 16) & 255) / 255; slot.g = ((c >> 8) & 255) / 255; slot.b = (c & 255) / 255;
    slot.life = slot.max;
  },
  burst(x, y, z, count, color, spd, size, life, opts) {
    if (!this.inited) return;
    opts = opts || {};
    const c = color || 0xffffff, cr = ((c >> 16) & 255) / 255, cg = ((c >> 8) & 255) / 255, cb = (c & 255) / 255;
    for (let i = 0; i < count; i++) {
      let p = null;
      for (const q of this.parts) if (q.life <= 0) { p = q; break; }
      if (!p) return;
      p.life = p.max = (life || 0.3) * rnd(0.7, 1.3);
      p.size = (size || 0.07) * rnd(0.7, 1.3);
      p.grav = opts.g != null ? opts.g : 9;
      p.floor = opts.floor != null ? opts.floor : 0.04;
      p.x = x; p.y = y; p.z = z;
      p.cr = cr; p.cg = cg; p.cb = cb;
      const a = rnd(TAU), up = opts.up != null ? opts.up : rnd(0.2, 1.0);
      const s = (spd || 2) * rnd(0.4, 1.2);
      p.vx = Math.cos(a) * s; p.vy = up * s; p.vz = Math.sin(a) * s;
    }
  },
  smoke(x, y, z, radius, dur, color) {
    if (!this.inited) return;
    let s = null;
    for (const q of this.smokes) if (!q.active) { s = q; break; }
    if (!s) s = this.smokes[0];
    s.active = true; s.pos.set(x, y, z); s.r = radius; s.t = dur; s.dur = dur; s.grow = 0.5;
    s.mesh.material.color.setHex(color != null ? color : 0xb9c0c6);
    s.mesh.position.set(x, y, z); s.mesh.scale.setScalar(0.5); s.mesh.visible = true; s.mesh.material.opacity = 0.0;
  },
  flash(x, y, z, radius, life, color) {
    if (!this.inited) return;
    let f = null;
    for (const q of this.flashes) if (q.life <= 0) { f = q; break; }
    if (!f) f = this.flashes[0];
    f.life = f.max = life || 0.28; f.r = radius;
    f.mesh.material.color.setHex(color != null ? color : 0xffb060);
    f.mesh.position.set(x, y, z); f.mesh.scale.setScalar(0.4); f.mesh.visible = true; f.mesh.material.opacity = 0.95;
  },
  ripple(x, y, z, scale, life, delay) {
    if (!this.inited || !this.ripples || !this.ripples.length) return null;
    let r = null, oldest = null, oldK = -1;
    for (const q of this.ripples) {
      if (!q.active) { r = q; break; }
      const k = q.t / Math.max(0.01, q.life);
      if (k > oldK) { oldK = k; oldest = q; }
    }
    if (!r) r = oldest || this.ripples[0];
    if (!r) return null;
    r.active = true; r.t = 0; r.s = Math.max(0.2, scale || 1); r.life = Math.max(0.15, life || 0.9); r.delay = Math.max(0, delay || 0);
    r.mesh.position.set(x, y + 0.012 + Math.random() * 0.004, z);
    const s0 = 0.12 * r.s; r.mesh.scale.set(s0, s0, 1); r.mesh.material.opacity = 0; r.mesh.visible = r.delay <= 0;
    return r;
  },
  column(x, y, z, scale, life) {
    if (!this.inited || !this.columns || !this.columns.length) return null;
    let c = null, oldest = null, oldK = -1;
    for (const q of this.columns) {
      if (!q.active) { c = q; break; }
      const k = q.t / Math.max(0.01, q.life);
      if (k > oldK) { oldK = k; oldest = q; }
    }
    if (!c) c = oldest || this.columns[0];
    if (!c) return null;
    c.active = true; c.t = 0; c.s = Math.max(0.5, scale || 1); c.life = Math.max(0.25, life || 0.9); c.y0 = y;
    c.mesh.position.set(x, y + 0.04, z); c.mesh.scale.set(0.3, 0.05, 0.3); c.mesh.material.opacity = 0; c.mesh.visible = true;
    return c;
  },
  /* 第 187 批：抛壳 —— 从抛壳窗飞出、翻滚落地弹跳，1.6 秒后回收 */
  casing(x, y, z, vx, vy, vz, floorY) {
    if (!this.inited || !this.shells || !this.shells.length) return;
    let c = null;
    for (const q of this.shells) if (!q.active) { c = q; break; }
    if (!c) c = this.shells[0];
    c.active = true; c.life = 1.6; c.bounces = 0;
    c.x = x; c.y = y; c.z = z;
    c.vx = vx; c.vy = vy; c.vz = vz;
    c.rx = rnd(0, 6.28); c.ry = rnd(0, 6.28); c.rz = rnd(0, 6.28);
    c.wx = rnd(-14, 14); c.wz = rnd(-14, 14);
    c.floor = (floorY != null ? floorY : 0.04) + 0.022;
  },
  /* 第 189 批：破坏碎片 —— 对象池复用（同屏 PC 72 / 手机 40，超出优先回收最早碎片），
   * 重力 + 旋转 + 落地弹跳 + 落地扬尘/水面涟漪；restMode 建筑碎片落地后停留 6~10s、载具碎片存活 3~5s 后缩小淡出；
   * 手机端数量减半、上限 40；不生成碰撞体、不改寻路、不写存档。 */
  debrisBurst(x, y, z, count, opts) {
    if (!this.inited || !this.debris || !this.debris.length || !this.debrisIM || !this._debrisDummy) return 0;
    opts = opts || {};
    const gm = (typeof G !== 'undefined') ? G.Game : null;
    const touch = (gm && gm.isTouch) || (typeof _PIX_TOUCH !== 'undefined' && _PIX_TOUCH);
    const cap = touch ? 40 : 72;
    let n = Math.max(0, Math.round((count || 10) * (touch ? 0.5 : 1)));
    if (!n) return 0;
    const map = gm && gm.map;
    const cols = (opts.colors && opts.colors.length) ? opts.colors : [(opts.color != null ? opts.color : 0x9a9384)];
    const restMode = opts.restMode !== false;
    const lifeMin = opts.lifeMin != null ? opts.lifeMin : (restMode ? 6 : 3);
    const lifeMax = opts.lifeMax != null ? opts.lifeMax : (restMode ? 10 : 5);
    const sizeMin = opts.sizeMin != null ? opts.sizeMin : 0.3;
    const sizeMax = opts.sizeMax != null ? opts.sizeMax : 0.9;
    const spd = opts.speed != null ? opts.speed : 5.2;
    const upMin = opts.upMin != null ? opts.upMin : 0.55;
    const upMax = opts.upMax != null ? opts.upMax : 1.15;
    const outMin = opts.outMin != null ? opts.outMin : 0.28;
    const outMax = opts.outMax != null ? opts.outMax : 0.85;
    const spread = opts.spread != null ? opts.spread : 0;
    const fade = opts.fade != null ? opts.fade : (restMode ? 1.15 : 0.75);
    const slabChance = opts.slabChance != null ? opts.slabChance : 0.35;
    const dm = this._debrisDummy, col = this._debrisColor || (this._debrisColor = new THREE.Color());
    let made = 0;
    for (let k = 0; k < n; k++) {
      let slotIdx = -1, firstFree = -1, act = 0, oldestIdx = -1, oldestSeq = Infinity;
      for (let i = 0; i < this.debris.length; i++) {
        const q = this.debris[i];
        if (!q.active) { if (firstFree < 0) firstFree = i; continue; }
        act++;
        if (q.seq < oldestSeq) { oldestSeq = q.seq; oldestIdx = i; }
      }
      if (act >= cap && oldestIdx >= 0) slotIdx = oldestIdx;
      else if (firstFree >= 0) slotIdx = firstFree;
      else if (oldestIdx >= 0) slotIdx = oldestIdx;
      if (slotIdx < 0) break;
      const d = this.debris[slotIdx];
      const c = cols[(Math.random() * cols.length) | 0];
      d.active = true; d.t = 0; d.age = 0; d.seq = ++this._debrisSeq; d.color = c; d.bounces = 0; d.landed = false; d.restMode = restMode; d.kind = opts.kind || 'build';
      d.rest = lifeMin + Math.random() * Math.max(0, lifeMax - lifeMin);
      d.fade = fade;
      const isSlab = Math.random() < slabChance;
      const base = sizeMin + Math.random() * Math.max(0, sizeMax - sizeMin);
      const sx = base;
      const sy = base * (isSlab ? 0.22 : (0.34 + Math.random() * 0.42));
      const sz = base * (isSlab ? (0.55 + Math.random() * 0.45) : (0.42 + Math.random() * 0.55));
      d.sx = Math.max(0.12, sx); d.sy = Math.max(0.1, sy); d.sz = Math.max(0.12, sz);
      let outAng;
      if (opts.boxW > 0 && opts.boxD > 0) {
        // 建筑按外墙 / 屋顶矩形体积分布生成，沿相对建筑中心的外向方向抛射（不是从中心一坨炸开）
        const side = (Math.random() * 4) | 0, u = Math.random() * 2 - 1, rj = 0.72 + Math.random() * 0.36;
        let dx0, dz0;
        if (side === 0) { dx0 = u * opts.boxW * 0.5; dz0 = -opts.boxD * 0.5 * rj; }
        else if (side === 1) { dx0 = u * opts.boxW * 0.5; dz0 = opts.boxD * 0.5 * rj; }
        else if (side === 2) { dx0 = -opts.boxW * 0.5 * rj; dz0 = u * opts.boxD * 0.5; }
        else { dx0 = opts.boxW * 0.5 * rj; dz0 = u * opts.boxD * 0.5; }
        d.x = x + dx0; d.z = z + dz0;
        d.y = y + (opts.boxH ? (Math.random() * 0.78 - 0.30) * opts.boxH : Math.random() * 0.35);
        outAng = Math.atan2(dx0 / Math.max(0.4, opts.boxW * 0.5), dz0 / Math.max(0.4, opts.boxD * 0.5)) + rnd(-0.45, 0.45);
      } else {
        const a = Math.random() * TAU, r0 = spread ? Math.random() * spread : 0;
        d.x = x + Math.cos(a) * r0; d.z = z + Math.sin(a) * r0;
        d.y = y + (opts.yJitter != null ? (Math.random() - 0.35) * opts.yJitter : Math.random() * 0.35);
        outAng = a;
      }
      const rs = spd * (0.45 + Math.random() * 0.9);
      const out = rs * (outMin + Math.random() * Math.max(0, outMax - outMin));
      d.vx = Math.cos(outAng) * out + (opts.vx || 0);
      d.vz = Math.sin(outAng) * out + (opts.vz || 0);
      d.vy = rs * (upMin + Math.random() * Math.max(0, upMax - upMin));
      d.rx = Math.random() * TAU; d.ry = Math.random() * TAU; d.rz = Math.random() * TAU;
      d.wx = rnd(-8, 8); d.wy = rnd(-6, 6); d.wz = rnd(-8, 8);
      let fy = 0.04; d.water = false;
      try {
        if (map) {
          fy = G.groundY ? G.groundY(map, d.x, d.z, d.y) : 0;
          if (map.waterY != null && G.waterVisibleAt && G.waterVisibleAt(map, d.x, d.z) && fy < map.waterY) { fy = map.waterY - 0.12; d.water = true; }
        }
      } catch (e) { }
      d.floor = fy + 0.04; d.dust = (opts.dust !== false) && !d.water;
      col.setHex(c).multiplyScalar(0.82 + Math.random() * 0.32);
      try { this.debrisIM.setColorAt(slotIdx, col); } catch (e) { }
      dm.position.set(d.x, d.y, d.z); dm.rotation.set(d.rx, d.ry, d.rz); dm.scale.set(d.sx, d.sy, d.sz); dm.updateMatrix();
      this.debrisIM.setMatrixAt(slotIdx, dm.matrix);
      made++;
    }
    if (made) {
      try { this.debrisIM.instanceMatrix.needsUpdate = true; if (this.debrisIM.instanceColor) this.debrisIM.instanceColor.needsUpdate = true; } catch (e) { }
    }
    return made;
  },
  update(dt) {
    if (!this.inited) return;
    /* 第 189 批：破坏碎片物理与实例矩阵更新（最多 72 块；纯视觉不参与碰撞） */
    if (this.debris && this.debrisIM && this._debrisDummy) {
      const dm = this._debrisDummy; let any = false;
      for (let i = 0; i < this.debris.length; i++) {
        const d = this.debris[i];
        if (!d.active) continue;
        any = true; d.age += dt;
        if (!d.restMode || d.landed) d.t += dt;
        d.vy -= (d.water ? 6.5 : 17.5) * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        d.rx += d.wx * dt; d.ry += d.wy * dt; d.rz += d.wz * dt;
        const hh = d.sy * 0.42;
        if (d.y <= d.floor + hh) {
          d.y = d.floor + hh;
          if (!d.landed) {
            d.landed = true;
            if (d.dust) {
              try { FX.burst(d.x, d.floor + 0.05, d.z, d.kind === 'vehicle' ? 2 : 3, d.kind === 'vehicle' ? 0x8a8f96 : 0xbfb6a4, 1.2, 0.08, 0.35, { up: 0.55, g: 4, floor: d.floor + 0.01 }); } catch (e) { }
            }
            if (d.water) { try { FX.ripple(d.x, d.floor + 0.16, d.z, 0.35, 0.55, 0); } catch (e) { } }
          }
          if (d.vy < -1.0) {
            d.vy = -d.vy * (d.kind === 'vehicle' ? 0.32 : 0.26);
            d.vx *= 0.62; d.vz *= 0.62; d.wx *= 0.55; d.wy *= 0.55; d.wz *= 0.55;
            d.bounces++;
            if (d.water) { d.vx *= 0.35; d.vz *= 0.35; d.vy *= 0.3; }
          } else {
            d.vy = 0; const fr = Math.max(0, 1 - 7 * dt); d.vx *= fr; d.vz *= fr;
            const ar = Math.max(0, 1 - 5 * dt); d.wx *= ar; d.wy *= ar; d.wz *= ar;
            if (d.kind !== 'vehicle') {
              d.rx += (Math.round(d.rx / (Math.PI / 2)) * (Math.PI / 2) - d.rx) * Math.min(1, dt * 6);
              d.rz += (Math.round(d.rz / (Math.PI / 2)) * (Math.PI / 2) - d.rz) * Math.min(1, dt * 6);
            }
          }
        }
        let k = 1;
        if (d.t >= d.rest) {
          const rem = d.rest + d.fade - d.t;
          if (rem <= 0) {
            d.active = false; dm.position.set(0, -99, 0); dm.rotation.set(0, 0, 0); dm.scale.setScalar(0); dm.updateMatrix(); this.debrisIM.setMatrixAt(i, dm.matrix);
            continue;
          }
          k = clamp(rem / Math.max(0.05, d.fade), 0, 1); k = k * k * (3 - 2 * k);
        }
        dm.position.set(d.x, d.y, d.z); dm.rotation.set(d.rx, d.ry, d.rz); dm.scale.set(d.sx * k, d.sy * k, d.sz * k);
        dm.updateMatrix(); this.debrisIM.setMatrixAt(i, dm.matrix);
      }
      if (any || this._debrisWasAny) { this.debrisIM.instanceMatrix.needsUpdate = true; this._debrisWasAny = any; }
    }
    /* 第 187 批：弹壳物理与实例矩阵更新 */
    if (this.shells && this.shellIM && this._shellDummy) {
      const dm = this._shellDummy; let dirty = false;
      for (let i = 0; i < this.shells.length; i++) {
        const c = this.shells[i];
        if (!c.active) continue;
        dirty = true;
        c.life -= dt;
        c.vy -= 17.5 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        c.rx += c.wx * dt; c.rz += c.wz * dt;
        if (c.y <= c.floor) {
          c.y = c.floor;
          if (c.vy < -0.7) {
            c.vy = -c.vy * 0.34; c.vx *= 0.62; c.vz *= 0.62; c.wx *= 0.6; c.wz *= 0.6;
            if (c.bounces === 0) { try { sfx('shell', { spatial: { x: c.x, z: c.z, maxDist: 12, minDist: 0.8 } }); } catch (e) { } }
            c.bounces++;
          } else { c.vy = 0; c.vx *= 0.82; c.vz *= 0.82; }
        }
        if (c.life <= 0) c.active = false;
        if (c.active) { dm.position.set(c.x, c.y, c.z); dm.rotation.set(c.rx, c.ry, c.rz); dm.scale.setScalar(1); }
        else { dm.position.set(0, -99, 0); dm.scale.setScalar(0); }
        dm.updateMatrix();
        this.shellIM.setMatrixAt(i, dm.matrix);
      }
      if (dirty) this.shellIM.instanceMatrix.needsUpdate = true;
    }
    // 曳光弹（整批一次绘制）
    {
      const pos = this.trPos, col = this.trCol, T = this.tracers;
      let any = false;
      for (let i = 0; i < T.length; i++) {
        const t = T[i], b = i * 6;
        if (t.life <= 0) continue;
        t.life -= dt; any = true;
        if (t.life <= 0) { pos[b + 1] = -99; pos[b + 4] = -99; for (let k = 0; k < 6; k++) col[b + k] = 0; continue; }
        const a = clamp(t.life / t.max, 0, 1) * 0.95;
        pos[b] = t.x1; pos[b + 1] = t.y1; pos[b + 2] = t.z1; pos[b + 3] = t.x2; pos[b + 4] = t.y2; pos[b + 5] = t.z2;
        col[b] = t.r * a; col[b + 1] = t.g * a; col[b + 2] = t.b * a;
        col[b + 3] = t.r * a; col[b + 4] = t.g * a; col[b + 5] = t.b * a;
      }
      this.trGeo.attributes.position.needsUpdate = true; this.trGeo.attributes.color.needsUpdate = true;
      this.trGeo.setDrawRange(0, any ? T.length * 2 : 0);
    }
    // 粒子（整批一次绘制）
    {
      const pp = this.pPos, pc = this.pCol, ps = this.pSize; let n = 0;
      for (const p of this.parts) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) continue;
        p.vy -= p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const _fl = p.floor != null ? p.floor : 0.04;
        if (p.y < _fl) { p.y = _fl; p.vy = Math.abs(p.vy) * 0.32; p.vx *= 0.6; p.vz *= 0.6; }
        const k = n * 3, c4 = n * 4, a = clamp(p.life / p.max, 0, 1);
        pp[k] = p.x; pp[k + 1] = p.y; pp[k + 2] = p.z;
        pc[c4] = p.cr; pc[c4 + 1] = p.cg; pc[c4 + 2] = p.cb; pc[c4 + 3] = a;
        ps[n] = p.size; n++;
        if (n >= 160) break;
      }
      this.pGeo.setDrawRange(0, n);
      if (n) { this.pGeo.attributes.position.needsUpdate = true; this.pGeo.attributes.pcolor.needsUpdate = true; this.pGeo.attributes.psize.needsUpdate = true; }
      const cv = G.Game && G.Game.renderer && G.Game.renderer.domElement, cam = G.Game && G.Game.camera;
      if (cv && cam) this.pMat.uniforms.uScale.value = (cv.height * 0.5) / Math.tan(cam.fov * Math.PI / 360);
    }
    for (const s of this.smokes) {
      if (!s.active) continue;
      s.t -= dt; s.grow += dt;
      const grow = clamp(s.grow / 0.7, 0, 1);
      const fade = s.t < 1.2 ? clamp(s.t / 1.2, 0, 1) : 1;
      s.mesh.scale.setScalar(Math.max(0.2, s.r * (0.25 + 0.75 * grow) * (0.92 + 0.05 * Math.sin(s.grow * 2))));
      s.mesh.material.opacity = 0.62 * fade * grow;
      s.mesh.position.y += dt * 0.25;
      if (s.t <= 0) { s.active = false; s.mesh.visible = false; }
    }
    for (const f of this.flashes) {
      if (f.life > 0) {
        f.life -= dt;
        const k = 1 - clamp(f.life / f.max, 0, 1);
        f.mesh.scale.setScalar(0.4 + f.r * k);
        f.mesh.material.opacity = 0.95 * (1 - k);
        if (f.life <= 0) f.mesh.visible = false;
      }
    }
    // 第 186 批：水面涟漪扩散 / 水柱升腾淡出
    if (this.ripples) for (const r of this.ripples) {
      if (!r.active) continue;
      if (r.delay > 0) { r.delay -= dt; if (r.delay > 0) continue; r.mesh.visible = true; }
      r.t += dt;
      const k = clamp(r.t / r.life, 0, 1);
      const rad = (0.18 + 1.55 * (1 - Math.pow(1 - k, 2))) * r.s;
      r.mesh.scale.set(rad, rad, 1);
      r.mesh.material.opacity = Math.pow(1 - k, 1.45) * Math.min(0.62, 0.28 + 0.2 * r.s);
      if (k >= 1) { r.active = false; r.mesh.visible = false; }
    }
    if (this.columns) for (const c of this.columns) {
      if (!c.active) continue;
      c.t += dt;
      const k = clamp(c.t / c.life, 0, 1);
      const rise = 1 - Math.pow(1 - Math.min(1, k * 1.35), 2);
      const h = (1.05 + 1.35 * c.s) * rise;
      const w = c.s * (0.30 + 0.26 * (1 - k));
      c.mesh.scale.set(w, Math.max(0.05, h), w);
      c.mesh.position.y = c.y0 + h * 0.5 - 0.06;
      const op = k < 0.16 ? k / 0.16 : Math.pow(1 - (k - 0.16) / 0.84, 1.25);
      c.mesh.material.opacity = Math.max(0, op) * 0.68;
      if (k >= 1) { c.active = false; c.mesh.visible = false; }
    }
  }
};

/* 第 186 批：水面水花总入口 —— 白蓝水花粒子（落在水面弹回）/ 扩散涟漪 / 大水柱；手机端自动减粒子并跳过水柱 */
G.waterSplash = function (game, x, y, z, scale, opts) {
  opts = opts || {};
  if (!FX || !FX.inited || !FX.ripples) return;
  const map = game && game.map;
  const wy = (map && map.waterY != null) ? map.waterY : y;
  if (opts.force !== true && map && G.waterVisibleAt && !G.waterVisibleAt(map, x, z)) return;
  const s = Math.max(0.25, +scale || 1);
  const touch = (game && game.isTouch) || (typeof _PIX_TOUCH !== 'undefined' && _PIX_TOUCH);
  const low = touch || !!(G.S && G.S.settings && G.S.settings.quality === 'low');
  const p = game && game.player;
  const distP = p && p.pos ? Math.hypot(p.pos.x - x, p.pos.z - z) : 0;
  const near = !p || distP < 72;
  if (!near && s < 1.0) return;
  const floor = wy + 0.02;
  const n = Math.max(2, Math.round((low ? 6 : 10) * Math.min(2.4, 0.55 + s * 0.9)));
  FX.burst(x, wy + 0.03, z, n, 0xe2f6ff, 2.2 + s * 1.7, 0.05 + 0.022 * s, 0.4 + 0.12 * s, { up: 1.35, g: 11, floor: floor });
  FX.burst(x, wy + 0.02, z, Math.max(2, Math.round(n * 0.45)), 0xa9d7e6, 1.2 + s * 1.1, 0.04 + 0.015 * s, 0.48 + 0.1 * s, { up: 0.8, g: 11.5, floor: floor });
  FX.ripple(x, wy, z, 0.55 + s * 0.75, 0.75 + s * 0.25, 0);
  if (s >= 0.75) FX.ripple(x, wy, z, 0.8 + s * 1.05, 1.0 + s * 0.3, 0.12);
  if (s >= 1.35) FX.ripple(x, wy, z, 0.55 + s * 0.55, 0.7 + s * 0.2, 0.22);
  if (s >= 1.05) {
    if (!low) FX.column(x, wy, z, s, 0.85 + s * 0.08);
    FX.burst(x, wy + 0.15, z, Math.round((low ? 5 : 9) * Math.min(1.8, s)), 0xdff2fb, 1.15 + s * 0.4, 0.15 + 0.02 * s, 0.72 + 0.08 * s, { up: 0.55, g: 2.2, floor: floor });
  }
  if (opts.sfx !== false && near) {
    try { sfx(s >= 1.1 ? 'splashBig' : 'splash', { spatial: { x: x, z: z, y: wy + 0.3, maxDist: 68 } }); } catch (e) { }
  }
};

/* 枪口火光贴图 */
let _muzzleTexCache = null;
function muzzleTex() {
  if (_muzzleTexCache) return _muzzleTexCache;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(0.25, 'rgba(255,205,110,0.95)');
  g.addColorStop(0.55, 'rgba(255,120,30,0.55)'); g.addColorStop(1, 'rgba(255,80,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  c.strokeStyle = 'rgba(255,235,180,0.95)'; c.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + 0.3;
    c.beginPath(); c.moveTo(32 + Math.cos(a) * 10, 32 + Math.sin(a) * 10);
    c.lineTo(32 + Math.cos(a) * 30, 32 + Math.sin(a) * 30); c.stroke();
  }
  _muzzleTexCache = new THREE.CanvasTexture(cv);
  return _muzzleTexCache;
}

/* 第 66 批：敌方三点 LED 标识（COD15 / CODM 风格）—— 双肩 + 头顶三枚红色呼吸灯，远近距离都能一眼区分敌我 */
let _ledTex = null, _ledMat = null;
function ledAssets() {
  if (_ledTex) return;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,245,235,1)'); g.addColorStop(0.18, 'rgba(255,90,90,1)');
  g.addColorStop(0.42, 'rgba(255,32,48,0.85)'); g.addColorStop(0.72, 'rgba(255,20,40,0.28)'); g.addColorStop(1, 'rgba(255,0,20,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  _ledTex = new THREE.CanvasTexture(cv); _ledTex.anisotropy = 8;
  _ledMat = new THREE.SpriteMaterial({ map: _ledTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, opacity: 0.95 });
}
function buildEnemyLeds(team) {
  ledAssets();
  const grp = new THREE.Group(); grp.name = 'enemyLeds';
  // 三枚三角排布：左肩、右肩、头顶正上方（z=0 对称，从前后左右都能看到发光点）
  const pts = [[-0.46, 1.60, 0], [0.46, 1.60, 0], [0, 2.03, 0]];
  for (const p of pts) {
    const sp = new THREE.Sprite(_ledMat.clone());
    sp.position.set(p[0], p[1], p[2]); sp.scale.set(0.40, 0.40, 1);
    sp.userData.led = true;
    if (team === 2) sp.material.color.setHex(0xffb23a);   // 三方大战场沙暴阵营：橙红 LED，与赤焰红区分
    grp.add(sp);
  }
  return grp;
}

/* 第 66 批：基础实时投影代理（单盒低开销；桌面中/高画质由平行光投射角色到地面） */
let _shProxyGeo = null, _shProxyMat = null;
function actorShadowProxy() {
  if (!_shProxyGeo) { _shProxyGeo = new THREE.BoxGeometry(0.8, 1.72, 0.52); _shProxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); }
  const m = new THREE.Mesh(_shProxyGeo, _shProxyMat);
  m.position.y = 0.86; m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; m.name = 'shadowProxy';
  return m;
}

/* 头顶名牌：普通模式两行；排位模式三行（昵称 / 等级·军衔 / 段位） */
function makeNameplate(name, sub, color, tierLabel, tierColor) {
  const ranked = !!tierLabel;
  const cv = document.createElement('canvas'); cv.width = ranked ? 360 : 256; cv.height = ranked ? 104 : 72;
  const c = cv.getContext('2d'); const cx = cv.width / 2;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,0.78)';
  c.font = 'bold 27px "PingFang SC","Microsoft YaHei",sans-serif';
  c.strokeText(name, cx, ranked ? 23 : 23); c.fillStyle = color; c.fillText(name, cx, ranked ? 23 : 23);
  c.font = 'bold 19px "PingFang SC","Microsoft YaHei",sans-serif';
  c.strokeText(sub, cx, ranked ? 52 : 53); c.fillStyle = '#e6edf4'; c.fillText(sub, cx, ranked ? 52 : 53);
  if (ranked) {
    c.font = 'bold 22px "PingFang SC","Microsoft YaHei",sans-serif';
    c.lineWidth = 5; c.strokeText(tierLabel, cx, 82); c.fillStyle = tierColor || '#ffd24a'; c.fillText(tierLabel, cx, 82);
  }
  const tex = new THREE.CanvasTexture(cv);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  if (ranked) { sp.scale.set(2.56, 0.74, 1); sp.position.y = 2.34; }
  else { sp.scale.set(1.9, 0.54, 1); sp.position.y = 2.22; }
  return sp;
}

/* ============================================================
 *  Actor —— 人机与玩家的公共基类
 * ============================================================ */
class Actor {
  constructor(game, cfg) {
    cfg = cfg || {};
    this.game = game;
    this.id = ACTOR_UID++;
    this.isBot = cfg.isBot !== false;
    this.isPlayer = !this.isBot;
    this.name = cfg.name || 'BOT';
    this.team = cfg.team || 0;
    this.gender = cfg.gender || 'male';
    this.outfit = cfg.outfit != null ? cfg.outfit : rndInt(0, OUTFITS.length - 1);
    // 第 32 批：新增 100 名角色带性别标识 —— 人机随机到男/女角色时自动匹配对应性别
    const _o32 = OUTFITS[this.outfit]; if (this.isBot && _o32 && _o32.sex) this.gender = _o32.sex;
    this.level = cfg.level || 1;
    this.rankIdx = cfg.rankIdx || 1;
    this.tierLabel = cfg.tierLabel || '';
    this.tierColor = cfg.tierColor || '';
    this.tierIdx = cfg.tierIdx != null ? cfg.tierIdx : -1;
    this.rp = cfg.rp || 0;
    this.skill = cfg.skill || DIFFS[1];
    this.pos = new THREE.Vector3();
    this.vel = { x: 0, z: 0 };
    this.speedNow = 0;
    this.yaw = 0; this.pitch = 0; this.vy = 0; this.onGround = true;
    this.maxHp = 100; this.hp = 100; this.alive = false;
    // 第 29/41/42 批：打针回血（每次复活刷新 3 次；玩家按 4 号键，人机脱战残血自动使用；阵亡重生后重置使用次数）
    this.medUses = 3; this.medMax = 3; this.medT = 0; this.medT0 = 1.45; this._medProp = null; this._medFxT = 0; this._medThinkT = 0;
    this.kills = 0; this.deaths = 0; this.assists = 0; this.score = 0; this.headshots = 0; this.streak = 0; this.ggLevel = 0;
    this.hits = [];
    this.mag = 0; this.res = 0; this.reloading = false; this.reloadT = 0; this.fireCd = 0;
    this.thinkT = 0; this.reactT = 0; this.repathT = 0;
    this.spawnProtect = 0; this.blindT = 0;
    this.lastSeenT = -99; this.lastFireT = -99; this.lastDamageT = -99;
    // 人机技能：投掷物冷却 / 连杀奖励 / 战术装备
    this.lethalCd = rnd(12, 24); this.tacCd = rnd(18, 32); this.botStreaks = []; this.streakCd = rnd(5, 9);
    this.botVoice = cfg.botVoice != null ? cfg.botVoice : rndInt(0, 5);
    // 第 55 批：智能战斗补全 —— 全部人机都能使用致命投掷物与战术投掷物（不再有 22%/40% 概率完全不投）
    this.nadeSkill = true; this.tacSkill = true; this.throwAnimT = 0;
    // 第 6 批：每个单位随机一种致命投掷物（8 种手雷中随机），人机投掷时使用
    this.lethalKind = (cfg.lethalKind && LETHALS.some(l => l.id === cfg.lethalKind)) ? cfg.lethalKind : (this.isBot ? choice(LETHALS).id : (G.S && G.S.loadout && G.S.loadout.lethal) || 'frag');
    // 第 9 批：战术投掷物随机（人机 13 种随机）/ 玩家按背包装配
    this.tacticalKind = (cfg.tacticalKind && TACTICALS.some(l => l.id === cfg.tacticalKind)) ? cfg.tacticalKind : (this.isBot ? choice(TACTICALS).id : ((G.S && G.S.loadout && G.S.loadout.tactical) || 'flash'));
    // 第 9 批：被动技能 4 槽（人机每局随机 4 个，玩家由背包装备）
    this.perks = cfg.perks ? cfg.perks.slice(0, 4) : (this.isBot ? G.rollPerks(4) : []);
    // 第 60 批：每名角色随机手感偏好（稳控 / 突击 / 精准 / 狂放 / 机动），影响选枪与射击稳定
    this.feelPref = cfg.feelPref || (this.isBot && G.BOT_FEEL_PREFS ? choice(G.BOT_FEEL_PREFS) : '');
    { const _fm = (G.BOT_FEEL_MODS && G.BOT_FEEL_MODS[this.feelPref]) || null; this.feelAcc = _fm ? _fm.acc : 1; this.feelMove = _fm ? _fm.move : 1; this.feelReact = _fm ? _fm.react : 1; }
    // 第 9 批：状态 —— 减速 / 肾上腺素 / 背水一战 / 人体化瞄准
    this.slowT = 0; this.slowMul = 1; this.adrenalineT = 0; this.lastStandUsed = false;
    this.humanSeed = Math.random() * 100; this.aimWobbleT = Math.random() * 6; this.suppressT = 0; this.investigate = null;
    // 第 113 批：人机每局随机枪械改装技能（蓝/绿/红各最多 1 个）
    this.botSkills = (this.isBot && G.rollBotSkills) ? G.rollBotSkills() : null;
    this.target = null; this.seesTarget = false; this.path = null; this.pathIdx = 0; this.stuckT = 0;
    this.lang = cfg.lang || null;                 // 聊天语言（与昵称语言一致）
    this.card = cfg.card != null ? cfg.card : rndInt(0, CARDS.length - 1); // 随机动态名片下标
    // 第 9 批：记分板动态假延迟初始值（玩家 18~48ms，人机 24~130ms；打开记分板后每 0.9 秒随机跳动）
    this.ping = this.isPlayer ? rndInt(18, 48) : rndInt(24, 130);
    this.weapon = cfg.weapon || 'm4a1';
    // 第 16 批：枪械皮肤 —— 人机每局随机皮肤（含二次元），玩家使用背包里为当前武器装备的皮肤
    this.skin = cfg.skin !== undefined ? cfg.skin : (this.isBot ? G.randomGunSkin(this.weapon) : (G.equippedGunSkin(this.weapon) || null));
    // 随机配件：人机自动随机 1~2 个；玩家武器在 setSlotAtts 中由战局随机分配
    this.atts = cfg.atts ? cfg.atts.slice() : (this.isBot ? G.rollAtts(this.weapon) : []);
    // 随机瞄具：人机每局随机配镜（cfg.optic 可指定）；玩家由武器槽位定义决定
    this.optic = (cfg.optic && OPTICS[cfg.optic]) ? cfg.optic : (this.isBot ? G.rollOptic(this.weapon) : 'iron');
    this.wdef = (this.isBot ? G.attWdef(this.weapon, this.atts, this.optic) : null) || WMAP[this.weapon] || WMAP.m4a1;
    this._ownWeapon = null; this._pickedWeapon = false;   // 第 43 批：阵亡恢复自有武器
    this.mag = this.wdef.mag; this.res = this.wdef.res;
    // 第 114 批：随机强化养成已删除，角色只保留基础属性
    this.mods = G.baseMods(); this.metaLv = null; this.metaGrows = 0; this.metaKills = 0; this._metaGrowT = 0;
    this.rankName = (G.rankNameOf ? G.rankNameOf(this.rankIdx) : RANK_NAMES[clamp(this.rankIdx, 1, MAX_RANK) - 1]);   // 第 14 批：军衔无上限
    this.color = this.isPlayer ? '#ffc46b' : (this.team === 0 ? '#3ad7ff' : this.team === 2 ? '#ffd24a' : '#ff5560');
    this.deadT = 0; this.animT = 0; this.flashT = 0; this.meleeAnimT = 0;
    this.mag = this.wdef.mag;
    // 第 7 批：姿态系统（stand 站立 / crouch 半蹲 / prone 匍匐趴下）
    this.stance = 'stand'; this._stVis = 0;
    this.eyeH = this.isBot ? 1.46 : 1.56;
    this.stanceThinkT = rnd(1.5, 3.5);
    // 第 13 批：滑铲状态（slideT 剩余时长 / slideCd 冷却 / 滑行方向 / 可视化权重）
    this.slideT = 0; this.slideT0 = 0.78; this.slideCd = 0; this.slideDX = 0; this.slideDZ = -1; this._slideVis = 0;
    // 第 42 批：翻越状态（vaultT 剩余时长 / 起点终点 / 弧线峰值 / 冷却；玩家空格触发，人机与智能战斗自动触发）
    this.vaultT = 0; this.vaultDur = 0.58; this.vaultFromX = 0; this.vaultFromZ = 0; this.vaultToX = 0; this.vaultToZ = 0;
    this.vaultPeak = 0; this.vaultTop = 0; this.vaultCd = 0; this.vaultDirX = 0; this.vaultDirZ = -1; this._vaultScanT = 0;
    // 第 23 批：奔跑状态（玩家左 Shift / 触屏键；人机远距转点冲刺）+ 远距观感平滑渲染坐标
    this.sprinting = false; this._sprintVis = 0; this.sprintMood = rnd(0.36, 0.96); this._visX = null; this._visZ = null;
    // 第 190 批：游泳状态（深水自动触发）/ 涉水标记 / 可视化权重 / 划水相位与音效节拍
    this.swimming = false; this._wading = false; this._swimVis = 0; this._swimT = 0; this._swimFxT = 0; this._swimTipShown = false; this._surface = null;
    // 第 115 批：人机拟人化随机路线 / 临场判断
    this._route = null; this._routeT = rnd(2.2, 5.0); this._holdT = 0; this._planT = rnd(1.5, 3.5); this._humanPlan = 'advance';
    // 第 55 批：冲刺两套交替动作 —— 0 单手举枪 / 1 双手拿枪（每次开始冲刺上升沿切换；默认初值 1，首次冲刺切到 0）
    this._sprintStyle = 1; this._sprintStyVis = 0; this._sprintWas = false; this._sprintFixedStyle = null;
    if (!this.isPlayer) this.buildMesh();
  }
  setStance(s) {
    if (s !== 'stand' && s !== 'crouch' && s !== 'prone') s = 'stand';
    if (this.swimming && s !== 'stand') return false;   // 第 190 批：游泳中强制站姿，禁止蹲 / 趴
    if ((this.slideT > 0 || this.vaultT > 0) && s !== 'stand') return false;   // 滑铲 / 翻越期间锁定站姿，结束后才可再蹲/趴
    if (this.stance === s) return false;
    // 第 57 批：趴下需要完整的 2m 身位空间，贴墙/夹角里空间不够时拒绝趴下，防止头脚穿墙
    if (s === 'prone' && this.game && this.game.map && G.capsuleClear &&
        !G.capsuleClear(this.game.map, this.pos.x, this.pos.z, this.yaw, PRONE_HALF, PRONE_R)) return false;
    this.stance = s; return true;
  }
  stanceEyeTarget() {
    const b = this.isBot ? 1.46 : 1.56;
    return this.stance === 'prone' ? 0.50 : this.stance === 'crouch' ? b - 0.52 : b;
  }
  stanceSpeedMul() { return this.stance === 'prone' ? 0.30 : this.stance === 'crouch' ? 0.58 : 1; }
  stanceSpreadMul() { return this.slideT > 0 ? 1.22 : this.stance === 'prone' ? 0.52 : this.stance === 'crouch' ? 0.76 : 1; }
  updateStanceVis(dt, instant) {
    const slT = this.slideT > 0 ? 1 : 0;
    const swT = this.swimming ? 1 : 0;   // 第 190 批：游泳权重
    const target = this.slideT > 0 ? 0 : (this.stance === 'prone' ? 2 : this.stance === 'crouch' ? 1 : 0);
    const base = this.isBot ? 1.46 : 1.56;
    if (instant) { this._stVis = target; this._slideVis = slT; this._swimVis = swT; this.eyeH = this.stanceEyeTarget() - slT * 0.44 - swT * 0.50; return; }
    this._stVis = lerp(this._stVis || 0, target, Math.min(1, dt * 10));
    // 第 13 批：滑铲可视化权重（15/s 过渡）+ 视点高度压低 0.44m
    this._slideVis = lerp(this._slideVis || 0, slT, Math.min(1, dt * 15));
    // 第 190 批：游泳可视化权重（6/s 过渡）+ 视点压低 0.50m（第三人称身体浮起 0.84m 后眼位约在水面上方 0.24m）
    this._swimVis = lerp(this._swimVis || 0, swT, Math.min(1, dt * 6));
    const sv = clamp(this._slideVis, 0, 1), ease = sv * sv * (3 - 2 * sv);
    const swv = clamp(this._swimVis, 0, 1), swE = swv * swv * (3 - 2 * swv);
    this.eyeH = lerp(this.eyeH || base, this.stanceEyeTarget() - ease * 0.44 - swE * 0.50, Math.min(1, dt * 13));
  }
  get isAlly() { return this.isPlayer || this.team === 0; }
  buildMesh() {
    const mesh = buildOperator({ gender: this.gender, outfit: this.outfit, weapon: this.weapon, optic: this.wdef && this.wdef.optic, skin: this.isBot ? this.skin : (G.equippedGunSkin(this.weapon) || null), atts: (this.wdef && this.wdef.atts) || this.atts || [], seed: this.id || 0 });   // 第 82 批：seed 让每个角色随机战斗背心 / 战术背包款式
    mesh.rotation.order = 'YXZ';
    this.mesh = mesh; this.parts = mesh.userData.parts;
    this._rig = mesh.userData.rig || null;
    this.lod = this._rig ? this._rig.root : (mesh.userData.lod || null); this._lodFar = false;
    this.gun = this.parts.gun;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: muzzleTex(), color: 0xffd28a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.scale.set(0.6, 0.6, 1); sp.visible = false;
    this.gun.userData.muzzle.add(sp);
    this.flash = sp;
    const sub = 'Lv.' + this.level + ' · ' + this.rankName;
    this.plate = makeNameplate(this.name, sub, this.isAlly ? '#7fe4ff' : this.team === 2 ? '#ffd24a' : '#ff8a92', this.tierLabel, this.tierColor);
    mesh.add(this.plate);
    // 第 66 批：敌方三点 LED —— 玩家友军 / 自己不带；其余敌对阵营全部带三角三点发光标识
    this._ledGrp = null;
    if (!this.isPlayer && (this.game.ffa || this.team !== 0)) {
      this._ledGrp = buildEnemyLeds(this.team);
      mesh.add(this._ledGrp);
      this._ledBase = 0.34;
    }
    if (this.game.shadowEnabled) mesh.add(actorShadowProxy());
    mesh.visible = false;
    this.game.scene.add(mesh);
  }
  /* 第 114 批：随机强化养成已彻底删除（保留空方法兼容旧调用） */
  applyMeta() { this.metaLv = null; }
  growBotMeta() { return 0; }
  tickBotMetaGrow() { }
  /* 第 9 批：被动「军需官」开局加成（人机：生命 +25、弹匣 +15%；玩家在 startBattle 中处理护甲） */
  applyPerkInit() {
    if (!this.isBot || !this.perks) return;
    const pk = this.perks;
    if (pk.indexOf('armorer') >= 0) {
      this.maxHp += 25; this.hp = this.maxHp;
      this._perkMagMul = (this._perkMagMul || 1) * 1.15; this._perkAmmoMul = (this._perkAmmoMul || 1) * 1.10;
      if (this.wdef && !this.wdef.melee) {
        this.wdef = Object.assign({}, this.wdef, { mag: Math.max(1, Math.round(this.wdef.mag * 1.15)), res: Math.max(1, Math.round(this.wdef.res * 1.1)) });
        this.mag = this.wdef.mag; this.res = this.wdef.res;
      }
    }
    // 第 59 批：新被动开局加成（其他角色与玩家同效）
    if (pk.indexOf('bastion') >= 0) { this.maxHp += 20; this.hp = this.maxHp; }
    if (pk.indexOf('supply') >= 0 && this.wdef && !this.wdef.melee) {
      this._perkMagMul = (this._perkMagMul || 1) * 1.10; this._perkAmmoMul = (this._perkAmmoMul || 1) * 1.30;
      this.wdef = Object.assign({}, this.wdef, { mag: Math.max(1, Math.round(this.wdef.mag * 1.10)), res: Math.max(1, Math.round(this.wdef.res * 1.30)) });
      this.mag = this.wdef.mag; this.res = this.wdef.res;
    }
  }
  setWeapon(id, atts, optic, fixedSkin) {
    if (!WMAP[id]) return;
    this.weapon = id;
    if (this.isBot) this.skin = fixedSkin !== undefined ? fixedSkin : G.randomGunSkin(id);   // 第 16 批：人机换枪时重新随机皮肤；第 43 批：恢复自有武器可保留原皮肤
    this.atts = atts ? atts.slice() : (this.isBot ? G.rollAtts(id) : []);
    this.optic = (optic && OPTICS[optic]) ? optic : (this.isBot ? G.rollOptic(id) : 'iron');
    let w = G.attWdef(id, this.atts, this.optic) || WMAP[id];
    if (this.mods && !w.melee && (this.mods.mag !== 1 || this.mods.ammo !== 1)) {
      w = Object.assign({}, w, { mag: Math.max(1, Math.round(w.mag * this.mods.mag)), res: Math.max(1, Math.round(w.res * this.mods.ammo * ((G.playerSkillOn && G.playerSkillOn(this, 'scavenger')) ? 1.25 : 1))) });
    }
    // 第 64 批：重算武器时保留人机被动的弹匣 / 备弹倍率（强化成长后不会丢失军需官 / 补给加成）
    if (this.isBot && !w.melee && (this._perkMagMul || this._perkAmmoMul)) {
      w = Object.assign({}, w, { mag: Math.max(1, Math.round(w.mag * (this._perkMagMul || 1))), res: Math.max(1, Math.round(w.res * (this._perkAmmoMul || 1))) });
    }
    this.wdef = w;
    this.mag = w.mag; this.res = w.res; this.reloading = false; this.reloadT = 0;
    if (this.mesh) {
      if (this.gun) this.mesh.remove(this.gun);
      const gun = buildGun(id, this.isBot ? this.skin : (G.equippedGunSkin(id) || null), this.optic, this.atts);
      gun.position.set(0.17, 1.2, -0.24); gun.rotation.y = 0.02;
      const _hi = this.mesh.userData && this.mesh.userData.hi;
      if (_hi) { const oi = _hi.indexOf(this.gun); if (oi >= 0) _hi.splice(oi, 1); _hi.push(gun); gun.visible = !this._lodFar; }
      this.mesh.add(gun); this.gun = gun; this.parts.gun = gun;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: muzzleTex(), color: 0xffd28a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.set(0.6, 0.6, 1); sp.visible = false;
      gun.userData.muzzle.add(sp);
      this.flash = sp;
    }
  }
  /* 第 43 批：记录人机自有武器；拾取武器在阵亡后消失并恢复自有武器 */
  markOwnWeapon() {
    if (this.isPlayer) return;
    this._ownWeapon = { wid: this.weapon, atts: (this.atts || []).slice(), optic: this.optic, skin: this.skin };
    this._pickedWeapon = false;
  }
  restoreOwnWeapon() {
    if (this.isPlayer || !this._ownWeapon) return false;
    const o = this._ownWeapon; this._pickedWeapon = false;
    this.setWeapon(o.wid, o.atts, o.optic, o.skin);
    return true;
  }
  muzzleWorld() {
    const p = this._muz || (this._muz = new THREE.Vector3());
    if (this.flash) { this.flash.getWorldPosition(p); return p; }
    return p.set(this.pos.x, this.pos.y + (this.eyeH || 1.4) - 0.12, this.pos.z);
  }
  /* ============================ 第 29 批：打针回血 ============================ */
  ensureMedProp() {
    if (this._medProp || !this.mesh) return this._medProp;
    const grp = new THREE.Group();
    const barrel = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: 0x9fe9ff }));
    barrel.scale.set(0.055, 0.06, 0.22); grp.add(barrel);
    const liquid = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: 0x55f2a6 }));
    liquid.scale.set(0.06, 0.045, 0.16); liquid.position.set(0, 0.008, -0.02); grp.add(liquid);
    const needle = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: 0xf2fbff }));
    needle.scale.set(0.016, 0.016, 0.17); needle.position.z = -0.195; grp.add(needle);
    const plunger = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: 0xff7a6a }));
    plunger.scale.set(0.075, 0.075, 0.055); plunger.position.z = 0.14; grp.add(plunger);
    grp.userData.plunger = plunger;
    grp.visible = false; grp.renderOrder = 4;
    this.mesh.add(grp); this._medProp = grp;
    return grp;
  }
  /* 第 104 批：强化抗性辅助（闪光 / 震慑与减速效果按强化等级削减，玩家与人机共用） */
  applyBlind(sec) {
    if (!this.alive) return;
    const fr = (this.mods && this.mods.flashResist) || 1;
    this.blindT = Math.max(this.blindT || 0, Math.max(0.05, sec * fr));
  }
  applySlow(sec, mul) {
    if (!this.alive) return;
    const sr = (this.mods && this.mods.slowResist) || 1;
    const eff = 1 - (1 - Math.min(1, mul == null ? 0.6 : mul)) * sr;
    this.slowT = Math.max(this.slowT || 0, sec);
    this.slowMul = Math.min(this.slowMul || 1, eff);
  }
  startMedInject(silent) {
    if (!this.alive || this.medT > 0 || this.vaultT > 0 || this.vehicle || this.medUses <= 0 || this.swimming) return false;   // 第 190 批：游泳中无法打针
    if (this.hp >= this.maxHp - 0.5) return false;
    if (this.game && this.game.paused) return false;
    this.medUses--;
    this.medT = this.medT0 = clamp(1.45 / ((this.mods && this.mods.medSpeed) || 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'medic')) ? 0.65 : 1), 0.45, 1.8);   // 第 104 批：快速注射缩短打针时间
    this.reloading = false; this.reloadT = 0;
    this.slideT = 0; this._slideVis = 0; this.sprinting = false;
    if (this._pendThrow) this._pendThrow = null;
    if (this.isPlayer) {
      this.adsHeld = false; this.adsK = 0; this.fireHeld = false; this.semiLatch = true;
      if (this.game) this.game._pMedT = this.game.time || 0;   // 第 73 批：记录玩家打针时刻，敌人 / 队友聊天据此 @玩家
      if (this.game && this.game.input) this.game.input.grenadeHold = false;
      if (G.UI && G.UI.toast && !silent) G.UI.toast('💉 注射治疗中… 本次复活剩余 ' + this.medUses + '/3 次');
      // 第 87 批：去掉注射器使用音效与人声（玩家）
    } else {
      if (this.game) this._botMedT = this.game.time || 0;   // 第 74 批：记录打针时刻，敌友聊天据此 @该角色
      const g = this.game, pl = g && g.player;
      if (pl) {
        const d = Math.hypot(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z);
        // 第 87 批：去掉人机注射器音效与人声
        if (d < 26) { /* 静音打针 */ }
      }
    }
    return true;
  }
  tryMedInject() {
    if (!this.alive || this.vehicle) return false;
    if (this.medT > 0) { if (this.isPlayer && G.UI && G.UI.toast) G.UI.toast('💉 正在注射治疗中…'); return false; }
    if (this.medUses <= 0) { if (this.isPlayer && G.UI && G.UI.toast) G.UI.toast('💉 本次复活打针次数已用完（0/3）'); return false; }
    if (this.hp >= this.maxHp - 0.5) { if (this.isPlayer && G.UI && G.UI.toast) G.UI.toast('生命值已满，无需打针'); return false; }
    const ok = this.startMedInject();
    if (!ok && this.isPlayer && G.UI && G.UI.toast) G.UI.toast('当前无法打针（载具 / 暂停 / 已阵亡）');
    return ok;
  }
  tickMed(dt) {
    if (this.medT <= 0) return;
    if (!this.alive) { this.medT = 0; if (this._medProp) this._medProp.visible = false; return; }
    const prev = this.medT;
    this.medT = Math.max(0, this.medT - dt);
    const healTotal = this.maxHp * 0.65 * ((this.mods && this.mods.healPower) || 1);
    // 注射 0.15s 后开始起效，1.45s 内平滑回复 65% 最大生命
    const activeDt = Math.max(0, Math.min(prev, dt - Math.max(0, 0.15 - ((this.medT0 || 1.45) - prev))));
    if (activeDt > 0) this.hp = Math.min(this.maxHp, this.hp + (healTotal / (this.medT0 || 1.45)) * activeDt);
    if (this.game && this.game.player) {
      const pl = this.game.player, d2 = dist2(pl.pos.x, pl.pos.z, this.pos.x, this.pos.z);
      if (d2 < 1600 && this.game.time - (this._medFxT || -99) > 0.16) {
        this._medFxT = this.game.time;
        FX.burst(this.pos.x + rnd(-0.12, 0.12), this.pos.y + (this.eyeH || 1.4) - 0.18, this.pos.z + rnd(-0.12, 0.12), 2, 0x7dffb0, 1.2, 0.07, 0.4, { up: 0.6 });
      }
    }
    if (this.medT <= 0) {
      if (this._medProp) this._medProp.visible = false;
      if (this.isPlayer) {
        if (G.UI && G.UI.toast) G.UI.toast('💉 注射完成 · 生命已恢复（本次复活剩余 ' + this.medUses + '/3 次）');
        sfx('rank');
      }
    }
  }
  /* 第 42 批：翻越动作 —— 启动 / 推进（玩家空格、人机寻路、智能战斗共用） */
  startVault(info) {
    if (!info || !this.alive || this.vehicle || this.onGround === false) return false;
    if (this.medT > 0 || this.vaultT > 0) return false;
    this.setStance('stand');
    this.vaultT = this.vaultDur = Math.max(0.25, (info.dur || 0.58) / clamp((this.mods && this.mods.vaultSpeed) || 1, 0.6, 2));   // 第 104 批：翻越提速
    this.vaultFromX = this.pos.x; this.vaultFromZ = this.pos.z;
    this.vaultToX = info.tx; this.vaultToZ = info.tz;
    this.vaultPeak = info.peak || 1.0; this.vaultTop = info.top || 0.8;
    this.vaultDirX = info.dirX || 0; this.vaultDirZ = info.dirZ || 0;
    this.vaultBaseY = this.pos.y || 0;   // 第 156 批：记录起翻高度，航母甲板等高处平台翻越后落回原高度（不再硬编码落回 0）
    this.vaultCd = Math.max(this.vaultCd || 0, 0.45 * ((this.mods && this.mods.vaultCd) || 1));
    this.slideT = 0; this._slideVis = 0; this.vy = 0; this.onGround = false;
    this.vel.x = 0; this.vel.z = 0; this.speedNow = 0; this.sprinting = false;
    if (this._pendThrow) this._pendThrow = null;
    if (this.isPlayer) {
      this.adsHeld = false; this.adsK = 0; this.fireHeld = false; this.smartADS = false; this.smartFire = false;
      if (this.game && this.game.input) { this.game.input.jump = false; this.game.input.slide = false; this.game.input.grenadeHold = false; }
    }
    return true;
  }
  tickVault(dt) {
    if (this.vaultT <= 0) return;
    this.vaultT = Math.max(0, this.vaultT - dt);
    const k = clamp(1 - this.vaultT / (this.vaultDur || 0.55), 0, 1);
    const e = k * k * (3 - 2 * k);
    const baseY = this.vaultBaseY || 0;
    this.pos.x = this.vaultFromX + (this.vaultToX - this.vaultFromX) * e;
    this.pos.z = this.vaultFromZ + (this.vaultToZ - this.vaultFromZ) * e;
    this.pos.y = baseY + Math.sin(Math.PI * k) * this.vaultPeak;   // 第 156 批：按起翻高度叠加弧线
    this._visX = this.pos.x; this._visZ = this.pos.z;
    this.vel.x = 0; this.vel.z = 0; this.speedNow = 0; this.sprinting = false;
    if (this.vaultT <= 0) {
      this.pos.x = this.vaultToX; this.pos.z = this.vaultToZ;
      let landY = baseY;
      if (G.groundY && this.game && this.game.map) landY = G.groundY(this.game.map, this.pos.x, this.pos.z, baseY + 0.2);
      this.pos.y = landY;
      this.vaultT = 0; this.vy = 0; this.onGround = true;
      // 第 156 批：翻过低掩体后跳过落在掩体内部/身后的翻越航点，避免落到对面又掉头撞回去
      if (this.isBot && this.path && this.pathIdx < this.path.length) {
        const dx = this.vaultDirX, dz = this.vaultDirZ;
        let guard = 0;
        while (this.pathIdx < this.path.length && guard++ < 8) {
          const w0 = this.path[this.pathIdx];
          if (!w0 || !w0.vault) break;
          if (((w0.x - this.pos.x) * dx + (w0.z - this.pos.z) * dz) <= 0.35) this.pathIdx++; else break;
        }
      }
    }
  }
  /* 第 156 批：人机通用上下梯（航母登舰梯 / 天桥 / 塔架等，由分层寻路 climb 航点驱动） */
  tickBotClimb(dt) {
    const cb = this._climbBot; if (!cb) return;
    const g = this.game, ladders = (g && g.map && g.map.ladders) || [], l = ladders[cb.i];
    if (!l) { this._climbBot = null; return; }
    const y0 = l.y0 || 0, y1 = l.y1;
    this.pos.x = l.x; this.pos.z = l.z; this.vy = 0; this.onGround = false;
    this.vel.x = 0; this.vel.z = 0; this.speedNow = 0; this.sprinting = false;
    if (cb.dir > 0) {
      this.pos.y = Math.min(y1, (this.pos.y || 0) + 4.9 * dt);
      if (this.pos.y >= y1 - 0.02) {
        this.pos.set(l.topX, y1, l.topZ);
        this.onGround = true; this._climbBot = null; this.vaultT = 0; this.slideT = 0;
        if (this.vehGoal && this.vehGoal.veh) {
          const gv = this.vehGoal.veh;
          if ((gv.padY || 0) > 1) { this.vehGoal.x = gv.spawnX; this.vehGoal.z = gv.spawnZ; }
        }
      }
    } else {
      this.pos.y = Math.max(y0, (this.pos.y || 0) - 4.9 * dt);
      if (this.pos.y <= y0 + 0.02) {
        this.pos.set(l.x, y0, l.z);
        this.onGround = true; this._climbBot = null; this.vaultT = 0; this.slideT = 0;
      }
    }
    this.vy = 0;
  }
  respawnAt(x, z, yaw) {
    // 第 57 批：随机复活偏移 / 据点复活坐标统一过 0.46m 身体净空解算，避免出生瞬间卡在墙角或墙体里
    if (this.game && this.game.map && G.collideStep) { const rr = G.collideStep(this.game.map, x, z, 0.46, x, z); x = rr.x; z = rr.z; }
    const _sy = (this.game && this.game.map && typeof this.game.map.terrainY === 'function') ? this.game.map.terrainY(x, z) : 0;   // 第 159 批：出生即落在地形高度
    this.pos.set(x, _sy, z); this.vy = 0; this.onGround = true;
    this.stance = 'stand'; this._stVis = 0; this.eyeH = this.isBot ? 1.46 : 1.56; this.stanceThinkT = rnd(1.5, 3.5);
    this.swimming = false; this._wading = false; this._swimVis = 0; this._swimT = 0; this._swimFxT = 0; this._swimTipShown = false; this._surface = null;   // 第 190 批：复活清空游泳状态
    this.yaw = yaw; this.pitch = 0;
    this.hp = this.maxHp; this.alive = true; this.deadT = 0;
    this.target = null; this.seesTarget = false; this.path = null; this.repathT = 0; this.thinkT = rnd(0.05, 0.25);
    this._climbBot = null; this.vaultBaseY = 0; this._lowBlockT = 0; this._unstickN = 0; this._ladder = null;   // 第 156 批：复活清空攀爬 / 脱困状态
    this._wallEscT = 0; this._wallEscX = 0; this._wallEscZ = 0; this._combatBlockT = 0;   // 第 185 批：复活清空交火顶墙脱困状态
    this._kcTag = null; this._kcPath = null; this._kcPathIdx = 0; this._kcPathT = 0;   // 第 157 批：复活清空狗牌寻路缓存
    this.reactT = 0; this.fireCd = 0; this.reloading = false; this.reloadT = 0; this.blindT = 0;
    if (this.isBot && this._pickedWeapon) this.restoreOwnWeapon();   // 第 43 批：人机阵亡重生后丢弃拾取武器，恢复自有武器
    this.mag = this.wdef.mag; this.res = this.wdef.res;
    this.strafeT = 0; this.strafeDir = 1; this.spawnProtect = (G.SPAWN_PROTECT || 3.0) + ((this.mods && this.mods.spawnShield) || 0); this.flashT = 0; this.hits = []; this.throwAnimT = 0;
    this.medT = 0; this.medUses = this.medMax || 3; if (this._medProp) this._medProp.visible = false;   // 第 42 批：阵亡复活后刷新打针次数（每次复活 3 次）
    this.vehicle = null;   // 第 15 批：死亡 / 重生后自动脱离载具
    this.slideT = 0; this.slideCd = 0; this._slideVis = 0;
    this.vaultT = 0; this.vaultToX = x; this.vaultToZ = z; this.vaultCd = 0; this._vaultScanT = 0; this.vaultPeak = 0;   // 第 42 批：复活重置翻越状态
    this.sprinting = false; this._sprintVis = 0; this._sprintWas = false; this._visX = x; this._visZ = z;
    this.slowT = 0; this.slowMul = 1; this.adrenalineT = 0; this.investigate = null; this.suppressT = 0;
    if (this.isBot) { this.lethalCd = rnd(8, 18); this.tacCd = rnd(12, 24); this.streakCd = rnd(1.2, 3); if (Math.random() < 0.5) this.tacticalKind = choice(TACTICALS).id; }
    this.speedNow = 0; this.vel.x = 0; this.vel.z = 0; this.lastSeenT = -99; this.lastFireT = -99;
    if (this.mesh) {
      this.mesh.visible = true; this.mesh.rotation.set(0, yaw, 0); this.mesh.position.set(x, 0, z);
      if (this.plate) this.plate.visible = true;
      if (this.flash) this.flash.visible = false;
      if (this.gun) this.gun.visible = true;   // 第 44 批：倒地镜头可能隐藏枪械，复活必恢复
    }
  }
  turnToward(yaw, pitch, dt) {
    const maxStep = (this.skill.turn || 200) * DEG * dt;
    this.yaw += clamp(angDiff(this.yaw, yaw), -maxStep, maxStep);
    this.pitch += clamp(pitch - this.pitch, -maxStep, maxStep);
    this.pitch = clamp(this.pitch, -1.1, 1.1);
  }
  /* ---------------- 思考：索敌 ---------------- */
  think() {
    const g = this.game;
    let best = null, bestD = 1e9;
    const vision = this.skill.vision * (g.hasPerk && g.hasPerk('ghost') ? 0.88 : 1);
    for (const o of g.actors) {
      if (o === this || !o.alive || !g.isEnemy(this, o)) continue;
      // 第 105 批：持步枪/手枪/冲锋枪/霰弹枪/狙击等人机不把装甲载具里的乘员当目标
      if (o.vehicle && G.isArmoredVehicle(o.vehicle.def) && !(G.weaponCanDamageArmor && G.weaponCanDamageArmor(this.wdef))) continue;
      const d = dist2(this.pos.x, this.pos.z, o.pos.x, o.pos.z);
      // 第 9 批：被动「潜行者」—— 被敌人发现的视距 -25%
      const _vis = vision * (o.perks && o.perks.indexOf('stealth') >= 0 ? 0.75 : 1) * (o.adrenalineT > 0 ? 1.05 : 1);
      if (d > _vis) continue;
      if (!g.canSee(this, o)) continue;
      // 第 73 批：目标打分加入血量 / 随机扰动 —— 不同人机在同一战局会各自选不同对手、不同反应，不再机械锁最近
      let score = d - (o === this.target ? 4 : 0) - (o.isPlayer ? 2 : 0);
      score += rnd(-3.2, 3.2);
      if (this.hp < this.maxHp * 0.42) score += (d > 16 ? 3.5 : -2.5);
      if (o === this.lastAttacker && g.time - (this.lastDamageT || -99) < 3.0) score -= 5;   // 刚打我的人优先还击
      if (score < bestD) { bestD = score; best = o; }
    }
    if (best) {
      if (this.target !== best) { this.reactT = this.skill.react * rnd(0.75, 1.35); }
      this.target = best; this.seesTarget = true;
      this.lastSeen = { x: best.pos.x, z: best.pos.z }; this.lastSeenT = g.time;
    } else {
      this.seesTarget = false;
      if (this.target && (!this.target.alive)) this.target = null;
      if (this.target && g.time - this.lastSeenT > 4 && dist2(this.pos.x, this.pos.z, this.target.pos.x, this.target.pos.z) > 6) this.target = null;
      if (!this.target) {
        let nr = null, nd = 1e9;
        for (const o of g.actors) {
          if (o === this || !o.alive || !g.isEnemy(this, o)) continue;
          if (o.vehicle && G.isArmoredVehicle(o.vehicle.def) && !(G.weaponCanDamageArmor && G.weaponCanDamageArmor(this.wdef))) continue;
          const d = dist2(this.pos.x, this.pos.z, o.pos.x, o.pos.z);
          if (d < nd) { nd = d; nr = o; }
        }
        this.target = nr;
      }
    }
  }
  /* ---------------- 开火 ---------------- */
  startReload() {
    if (this.reloading || this.wdef.melee || this.medT > 0) return;
    if (this.mag >= this.wdef.mag) return;
    if (!this.isPlayer && this.res <= 0) this.res = this.wdef.res; // 人机备弹无限
    if (this.res <= 0) return;
    this.reloading = true;
    const _trR = (G.weaponTrait ? G.weaponTrait(this.wdef) : null);
    const _flR = (G.weaponFeel ? G.weaponFeel(this.wdef) : null);
    this.reloadT = this.wdef.reload * (_flR ? _flR.reload : 1) * ((this.perks && this.perks.indexOf('fast') >= 0) ? 0.72 : 1) * ((this.perks && this.perks.indexOf('killerTempo') >= 0 && this.tempoT && this.game.time < this.tempoT) ? 0.75 : 1) * (this.mods ? this.mods.reload : 1) * ((this._killReloadT && this.game.time < this._killReloadT && this.mods && this.mods.killReload > 1) ? (1 / this.mods.killReload) : 1) * (this.isPlayer ? 1 : rnd(0.95, 1.2)) * ((_trR && _trR.id === 'quick') ? 0.75 : 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'quickhands')) ? 0.70 : 1);   // 第 43/59/104/111 批：速换 + 杀戮节奏 + 击杀换弹强化 + 技能「快手」
    this.reloadT0 = this.reloadT;
    if (this.isPlayer) sfx(this.wdef.rocket ? 'rocketLoad' : 'reload', { dur: this.reloadT, rocket: !!this.wdef.rocket });
    else {
      const pd = dist2(this.game.player.pos.x, this.game.player.pos.z, this.pos.x, this.pos.z);
      if (pd < 14 && Math.random() < 0.35) sfx(this.wdef.rocket ? 'rocketLoad' : 'reload', { dur: this.reloadT });
      if (pd < 20 && Math.random() < 0.14 && this.game.botEvent) this.game.botEvent(this, 'reload');
    }
  }
  finishReload() {
    this.reloading = false; this.reloadT = 0;
    if (this.isPlayer) {
      const need = this.wdef.mag - this.mag;
      const take = Math.min(need, this.res);
      this.mag += take; this.res -= take;
      if (this.syncSlot) this.syncSlot();
    } else {
      this.mag = this.wdef.mag; this.res = this.wdef.res;
    }
  }
  fireAt(t, dist) {
    const w = this.wdef, g = this.game, skill = this.skill;
    // 第 105 批：持非反装甲武器的人机不再对装甲载具乘员开火（不浪费子弹打装甲）
    if (t && t.vehicle && G.isArmoredVehicle(t.vehicle.def) && !(G.weaponCanDamageArmor && G.weaponCanDamageArmor(w))) return;
    const _tr = G.weaponTrait(w), _rapid = (_tr.id === 'rapid') ? (1 / 1.12) : 1;   // 第 43 批：武器特性（疾射/稳控等）人机同样生效
    if (w.melee) { this.doMelee(t); return; }
    if (w.rocket) {
      // 人机火箭筒：发射实体火箭弹（带预判与散布），而不是即时命中
      if (this.mag <= 0) { this.startReload(); return; }
      if (!g.spawnRocket) return;
      this.mag--;
      this.fireCd = Math.max(0.55, 60 / w.rpm) * rnd(1.7, 2.6) / ((this.mods && this.mods.rpm) || 1) * _rapid * ((G.playerSkillOn && G.playerSkillOn(this, 'firerate')) ? 0.88 : 1);
      this.flashT = 0.08;
      if (this.flash) { this.flash.visible = true; this.flash.material.rotation = rnd(TAU); }
      const eye = _e1.set(this.pos.x, this.pos.y + (this.eyeH || 1.46) + 0.04, this.pos.z);
      const lead = 0.32;
      const tx = t.pos.x + (t.vel ? t.vel.x * lead : 0), tz = t.pos.z + (t.vel ? t.vel.z * lead : 0);
      const dx = tx - eye.x, dz = tz - eye.z, dyy = 0.9 * Math.min(1, dist / 20), distH = Math.hypot(dx, dz) || 0.001;
      let yaw0 = dirToYaw(dx, dz), pitch0 = Math.atan2(dyy + Math.min(distH * 0.035, 2.2), distH);
      let err = (skill.acc * 2.4 + 1.8) * (this.blindT > 0 ? 5 : 1);
      if (t.speedNow > 1) err += 0.8;
      if (_tr.id === 'steady') err *= 0.78;   // 第 43 批：稳控特性（火箭筒）
      yaw0 += rnd(-1, 1) * err * DEG; pitch0 += rnd(-1, 1) * err * 0.6 * DEG;
      const dir = dirFromAngles(yaw0, pitch0);
      const muz = this.muzzleWorld();
      const org = new THREE.Vector3(muz.x, muz.y, muz.z);
      // 避免枪口贴墙起爆：起点略微前移
      org.x += dir.x * 0.35; org.z += dir.z * 0.35;
      g.spawnRocket(this, org, dir, w);
      const pd = dist2(g.player.pos.x, g.player.pos.z, this.pos.x, this.pos.z);
      if (pd < 95) sfx('rocket', { wid: this.weapon, spatial: { x: this.pos.x, z: this.pos.z, y: 1.5, maxDist: 95 } });   // 第 66 批：火箭弹按距离衰减 + 方位声像
      this.lastFireT = g.time;
      if (this.mag <= 0) this.startReload();
      return;
    }
    if (this.mag <= 0) { this.startReload(); return; }
    this.mag--;
    this.fireCd = Math.max(0.13, (60 / w.rpm) * rnd(1.25, 1.95)) * (this.isPlayer ? 1 : (this.rateScale || 1) / ((this.mods && this.mods.rpm) || 1)) * _rapid * ((G.playerSkillOn && G.playerSkillOn(this, 'firerate')) ? 0.88 : 1);
    if (!this.isPlayer) {
      // 人机点射：每打 2~3 发停火 0.7~1.4 秒重新瞄准，避免泼水式无脑压制
      this.burstLeft = (this.burstLeft == null ? rndInt(2, 3) : this.burstLeft) - 1;
      if (this.burstLeft <= 0) { this.burstLeft = rndInt(2, 3); this.fireCd = Math.max(this.fireCd, rnd(0.7, 1.4)); }
    }
    this.flashT = 0.055;
    if (this.flash) { this.flash.visible = true; this.flash.material.rotation = rnd(TAU); }
    const eye = _e1.set(this.pos.x, this.pos.y + (this.eyeH || 1.46) + 0.04, this.pos.z);
    const aimY = t.pos.y + ((t.eyeH || 1.4) - 0.22) + (t.isPlayer && Math.random() < 0.25 ? 0.1 : 0);
    const pellets = w.pellets || 1;
    for (let p = 0; p < pellets; p++) {
      const dx = t.pos.x - eye.x, dz = t.pos.z - eye.z, dyy = aimY - eye.y;
      const distH = Math.hypot(dx, dz) || 0.001;
      let yaw0 = dirToYaw(dx, dz), pitch0 = Math.atan2(dyy, distH);
      let err = skill.acc * (1 + (this.speedNow > 1 ? 0.3 : 0) + (t.speedNow > 1 ? 0.32 : 0)) * (this.stance === 'prone' ? 0.72 : this.stance === 'crouch' ? 0.84 : 1) * ((this.mods && this.mods.spread) || 1) / ((this.mods && this.mods.ads > 1) ? Math.min(1.3, this.mods.ads) : 1) * (this.feelAcc || 1);   // 第 64 批：快速瞄准强化让人机更快锁定 / 更稳
      if (this.perks && this.perks.indexOf('marksman') >= 0) err *= 0.88;
      if (this.perks && this.perks.indexOf('deadeye') >= 0) err *= 0.82;
      if (this.suppressT > 0) err *= 1.18;
      if (_tr.id === 'steady') err *= 0.78;   // 第 43 批：稳控特性
      if (this.perks && this.perks.indexOf('stabilizer') >= 0) err *= 0.90;   // 第 59 批：稳定器（开镜更稳）
      // 第 113 批：人机随机技能「固定射击」腰射散布 -35% / 「快速瞄准」瞄准修正 +20%
      if (G.playerSkillOn) { if (G.playerSkillOn(this, 'steadyshot')) err *= 0.65; if (G.playerSkillOn(this, 'quickaim')) err *= 0.80; }
      if (w.pellets) err *= 1.35 + dist * 0.09;
      if (this._wading) err *= 1.28;   // 第 187 批：涉水射击更不稳
      if (this.swimming) err *= 1.18;   // 第 190 批：游泳单手举枪更不稳（人机可还击，玩家游泳时收枪）
      if (this.blindT > 0) err *= 7;
      const er = err * Math.sqrt(Math.random()) * DEG, ea = rnd(TAU);
      yaw0 += Math.cos(ea) * er / Math.max(0.35, Math.cos(pitch0));
      pitch0 += Math.sin(ea) * er;
      const dir = dirFromAngles(yaw0, pitch0);
      const maxRange = w.pellets ? 34 : Math.max(70, w.range[1] * 1.6);
      const wall = rayWorld(g.map.colliders, eye, dir, maxRange);
      let maxT = wall ? wall.t : maxRange;
      // 第 186 批：人机子弹同样被河面截停并溅起水花（水面在河床之前）
      const waterHit = (G.rayWater && g.map && g.map.waterY != null) ? G.rayWater(g.map, eye, dir, maxT) : null;
      if (waterHit) maxT = waterHit.t;
      let best = null, bestT = maxT, bestVeh = null;
      for (const o of g.actors) {
        if (o === this || !o.alive || !g.isEnemy(this, o)) continue;
        const hit = rayActor(eye, dir, o, bestT);
        if (hit && hit.t < bestT) { bestT = hit.t; best = hit; best.actor = o; }
      }
      // 第 105 批：人机不再攻击无人载具；持步枪/手枪/冲锋枪/霰弹枪/狙击等非反装甲武器时不攻击装甲载具
      if (g.vehicles && g.vehicles.length) {
        for (const v of g.vehicles) {
          if (!v.alive || !v.driver || (this.vehicle === v) || (v.driver && v.driver.team === this.team && v.driver !== this)) continue;
          if (G.isArmoredVehicle && G.isArmoredVehicle(v.def) && !(G.weaponCanDamageArmor && G.weaponCanDamageArmor(w))) continue;
          const hv = G.rayVehicle(eye, dir, v, bestT);
          if (hv && hv.t < bestT) { bestT = hv.t; best = null; bestVeh = v; }
        }
      }
      const ex = eye.x + dir.x * bestT, ey = eye.y + dir.y * bestT, ez = eye.z + dir.z * bestT;
      const muz = this.muzzleWorld();
      // 第 187 批：曳光弹间隔（每 4 发 1 条曳光，霰弹全曳光）+ 抛壳 + 枪口硝烟
      this._shotN = (this._shotN || 0) + 1;
      if (w.pellets || this._shotN % 4 === 1) FX.tracer(muz.x, muz.y, muz.z, ex, ey, ez, this.team === 1 ? 0xffb890 : 0xaef0ff, 0.028);
      if (p === 0) {
        const _pl = g.player;
        if (_pl && _pl.pos && dist2(this.pos.x, this.pos.z, _pl.pos.x, _pl.pos.z) < 30 * 30) {
          const _cy = this.pos.y + (this.eyeH || 1.46) - 0.16;
          const _fx = Math.cos(this.yaw), _fz = -Math.sin(this.yaw), _rx = Math.cos(this.yaw + Math.PI / 2), _rz = -Math.sin(this.yaw + Math.PI / 2);
          if (FX.casing) FX.casing(this.pos.x + _fx * 0.28 + _rx * 0.16, _cy, this.pos.z + _fz * 0.28 + _rz * 0.16, _rx * rnd(1.0, 1.7) + _fx * rnd(0.1, 0.5), rnd(1.5, 2.2), _rz * rnd(1.0, 1.7) + _fz * rnd(0.1, 0.5), this.pos.y + 0.02);
          FX.burst(muz.x, muz.y, muz.z, 1, 0xc7cdd3, 0.42, 0.085, 0.38, { up: 0.32, g: -0.18 });
        }
      }
      if (bestVeh) {
        const dmg = w.dmg * falloff(w, bestT) * sniperRangeMul(w, bestT) * skill.dmg * (this.dmgScale || 1) * ((this.mods && this.mods.dmg) || 1) * weaponTraitDmgMul(w, bestT) * G.metaWeaponMul(this.mods, w) * G.metaDistMul(this.mods, bestT) * G.metaLowHpMul(this, 'lowHpDmg');
        g.damageVehicle(bestVeh, dmg * 0.35, this, { weapon: this.weapon, bullet: true });
        if (p < 2) FX.burst(ex, ey, ez, 2, 0xffe0a0, 2.2, 0.05, 0.25, { up: 0.6 });
      } else if (best) {
        const dmg = w.dmg * falloff(w, best.t) * sniperRangeMul(w, best.t) * skill.dmg * (this.dmgScale || 1) * ((this.mods && this.mods.dmg) || 1) * weaponTraitDmgMul(w, best.t) * G.metaWeaponMul(this.mods, w) * G.metaDistMul(this.mods, best.t) * G.metaLowHpMul(this, 'lowHpDmg') * (best.head ? 1.75 * weaponTraitHeadMul(w) * ((this.mods && this.mods.head) || 1) : 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'headhunter')) ? 1.25 : 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'closerange') && best.t <= 10) ? 1.20 : 1) * ((this.mods && this.mods.crit && Math.random() < this.mods.crit) ? 1.6 * ((this.mods && this.mods.critDmg) || 1) : 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'lethal') && Math.random() < 0.30) ? 2 : 1);
        const ok = best.actor.takeDamage(dmg, this, { head: best.head, weapon: this.weapon, dist: best.t });
        if (ok) weaponTraitHit(this, w, best.actor, dmg);
        if (ok && p < 2) FX.burst(ex, ey, ez, 2, 0xb01a1a, 1.6, 0.06, 0.3, { up: 0.6 });
      } else if (waterHit && p < 2) {
        if (G.waterSplash) G.waterSplash(g, waterHit.x, waterHit.y, waterHit.z, w.pellets ? 0.4 : 0.55, { sfx: p === 0, kind: 'bullet' });
      } else if (wall && p < 2) {
        FX.burst(ex, ey, ez, 2, 0xffd08a, 1.9, 0.05, 0.25, { up: 0.6 });
      }
    }
    const pd = dist2(g.player.pos.x, g.player.pos.z, this.pos.x, this.pos.z);
    // 第 66 批：枪声 3D 空间化 —— 不再 30m 硬截断，95m 内按距离平滑衰减 / 低通闷化 / 左右定位
    if (pd < 95) sfx('gunshot', { wid: this.weapon, spatial: { x: this.pos.x, z: this.pos.z, y: 1.45, maxDist: 95 } });
    this.lastFireT = g.time;
    if (this.mag <= 0) this.startReload();
  }
  /* ---------------- 人机技能：手雷 / 战术装备 / 连杀奖励 ---------------- */
  updateBotSkills(dt, inCombat, t) {
    const g = this.game;
    if (this.scanCd > 0) this.scanCd = Math.max(0, this.scanCd - dt);
    if (this.scanT > 0) this.scanT = Math.max(0, this.scanT - dt);
    // 第 7 批：爆破 / 军备 / 狙击模式禁用全部主动技能（人机同样不投掷、不放连杀）
    if (g.noSkills || ((g.mode === 'surv' || g.mode === 'guard') && this.team !== 0)) { this.botStreaks.length = 0; return; }   // 第 59 批：生存模式智能队友（team 0）允许使用技能与连杀；第 154 批：守卫战敌军禁用技能
    if (this.lethalCd > 0) this.lethalCd -= dt;
    if (this.tacCd > 0) this.tacCd -= dt;
    if (this.blindT > 0) return;
    // 连杀奖励：击杀攒够后自动释放
    if (this.botStreaks.length) {
      this.streakCd -= dt;
      // 第 26 批：人机技能限频 —— 个人间隔 18~28 秒 + 全场公共节奏锁（g.globalSkillUntil），不可连续刷技能
      if (this.streakCd <= 0 && inCombat && t && t.alive && g.time >= (g.globalSkillUntil || 0)) {
        const id = this.botStreaks.shift();
        const used = g.botUseStreak(this, id, t);
        if (used === false) { this.botStreaks.unshift(id); this.streakCd = rnd(4, 7); }
        else { this.streakCd = rnd(G.BOT_SKILL_CD_MIN || 18, G.BOT_SKILL_CD_MAX || 28); g.globalSkillUntil = g.time + (G.SKILL_GLOBAL_CD || 8); }
      }
    }
    if (!inCombat || !t || !t.alive) return;
    const d = dist2(this.pos.x, this.pos.z, t.pos.x, t.pos.z);
    const eye = { x: this.pos.x, y: this.pos.y + (this.eyeH || 1.46) + 0.04, z: this.pos.z };
    // 第 55 批：人机脉冲扫描（与玩家 X 键同样 40 秒冷却、7 秒持续；友方队友扫描还会短暂共享标记）
    // 第 111 批：玩家开启「反侦察机」期间干扰敌方无人机侦察（敌方无法发动侦察扫描）
    if (this.scanCd <= 0 && this.scanT <= 0 && d > 8 && d < 48 && Math.random() < dt * 0.30 && !(g.player && g.player.counterUavT > 0 && g.isEnemy(g.player, this))) {
      this.scanCd = 40; this.scanT = 7;
      FX.burst(this.pos.x, 0.6, this.pos.z, 18, 0x4fd8ff, 9, 0.05, 0.65, { up: 0.12 });
      const pl = g.player;
      if (pl && dist2(this.pos.x, this.pos.z, pl.pos.x, pl.pos.z) < 26) sfx('uitwo');
      if (this.team === 0 && pl && pl.alive) pl.scanT = Math.max(pl.scanT || 0, 5);
    }
    if (this.nadeSkill && this.lethalCd <= 0 && d > 6.5 && d < 19 && Math.random() < dt * 0.75) {
      if (G.losClear(g.map.colliders, eye, { x: t.pos.x, y: t.pos.y + 1.3, z: t.pos.z })) {
        this.lethalCd = rnd(24, 40) * ((this.perks && this.perks.indexOf('quickhand') >= 0) ? 0.7 : 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'thrower')) ? 0.65 : 1); this.throwAnimT = 0.42;
        const _lk = this.lethalKind || choice(LETHALS).id;
        this._pendThrow = { kind: _lk, lethal: true, target: t, t: 0.2 };
        return;
      }
    }
    if (this.tacSkill && this.tacCd <= 0 && d > 7 && d < 22 && Math.random() < dt * 0.5) {
      if (G.losClear(g.map.colliders, eye, { x: t.pos.x, y: t.pos.y + 1.5, z: t.pos.z })) {
        this.tacCd = rnd(32, 50) * ((this.perks && this.perks.indexOf('quickhand') >= 0) ? 0.7 : 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'thrower')) ? 0.65 : 1); this.throwAnimT = 0.42;
        const _tk = this.tacticalKind || choice(TACTICALS).id;
        this._pendThrow = { kind: _tk, lethal: false, target: t, t: 0.2 };
      }
    }
  }
  doMelee(t) {
    this.fireCd = 0.8;
    this.meleeAnimT = 0.26;
    if (dist2(this.pos.x, this.pos.z, t.pos.x, t.pos.z) < 2.4) {
      const dmg = this.wdef.dmg * this.skill.dmg * (this.dmgScale || 1) * ((this.mods && this.mods.melee) || 1) * weaponTraitDmgMul(this.wdef, 2) * G.metaLowHpMul(this, 'lowHpDmg') * ((this.mods && this.mods.closeDmg) || 1);
      const ok = t.takeDamage(dmg, this, { weapon: this.weapon || 'knife', melee: true });
      if (ok) weaponTraitHit(this, this.wdef, t, dmg);
    }
    sfx('hit', this.isPlayer ? undefined : { spatial: { x: this.pos.x, z: this.pos.z, y: 1.3, maxDist: 24 } });
  }
  /* ---------------- 受击 ---------------- */
  takeDamage(dmg, attacker, opts) {
    opts = opts || {};
    if (!this.alive || this.spawnProtect > 0) return false;
    dmg = Math.max(1, dmg);
    const g = this.game;
    // 第 15 批：乘员受到的伤害由所驾载具承担（装甲厚薄见 VMAP[id].armor；载具被毁才会伤到乘员）
    if (this.vehicle && this.vehicle.alive && g.damageVehicle) {
      g.damageVehicle(this.vehicle, dmg * (opts.explosive ? 0.95 : 1), attacker, opts);
      return true;
    }
    // 第 8 批：强化养成减伤（铁血体魄 / 防爆护甲 / 钢盔内衬，玩家与人机通用）
    const _mm = this.mods || G.baseMods();
    if (_mm.tough < 1) dmg *= _mm.tough;
    if (opts.explosive && _mm.armor < 1) dmg *= _mm.armor;
    if (opts.head && _mm.headProtect < 1) dmg *= _mm.headProtect;
    /* 第 104 批：新增防护类强化（子弹 / 近战 / 距离 / 残血 / 打针 / 击杀后减伤）与攻击方破甲穿透 */
    if (!opts.explosive) dmg *= (opts.melee ? (_mm.meleeArmor || 1) : (_mm.bulletArmor || 1));
    // 第 111 批：枪械改装绿色技能「护甲」—— 玩家抵消每一发子弹 30% 伤害（爆炸 / 近战不触发）
    if (!opts.explosive && !opts.melee && G.playerSkillOn && G.playerSkillOn(this, 'armor')) dmg *= 0.70;
    if (opts.explosive && G.playerSkillOn && G.playerSkillOn(this, 'blastarmor')) dmg *= 0.65;
    if (opts.melee && G.playerSkillOn && G.playerSkillOn(this, 'evade')) dmg *= 0.60;
    if (this.hp <= this.maxHp * 0.35 && G.playerSkillOn && G.playerSkillOn(this, 'resilient')) dmg *= 0.75;
    if (opts.dist != null) dmg *= G.metaDistArmorMul(_mm, opts.dist);
    if (this.hp <= this.maxHp * 0.4) dmg *= (_mm.lowHpArmor || 1);
    if (this.medT > 0) dmg *= (_mm.medArmor || 1);
    if (this._killGuardT && g.time < this._killGuardT) dmg *= (_mm.killGuard || 1);
    if (attacker && attacker !== this && attacker.mods && attacker.mods.armorPen > 0 && !opts.explosive) dmg *= 1 + attacker.mods.armorPen * (((this.lootHp || 0) > 0) ? 1 : 0.5);
    const _pk = this.perks || [];
    // 第 9 批：被动技能减伤 / 增伤 / 防爆护盾
    if (_pk.indexOf('tough') >= 0) dmg *= 0.88;
    // 第 59 批：新被动实战效果（子弹减伤 / 残血减伤 / 爆破增伤 / 受伤反击）
    if (!opts.explosive && _pk.indexOf('plates') >= 0) dmg *= 0.90;
    if (_pk.indexOf('hardbody') >= 0 && this.hp <= this.maxHp * 0.35) dmg *= 0.80;
    if (attacker && attacker !== this && attacker.perks) {
      if (opts.explosive && attacker.perks.indexOf('demolitionist') >= 0) dmg *= 1.22;
      if (attacker.vengeanceT && g.time < attacker.vengeanceT && attacker.perks.indexOf('vengeance') >= 0) dmg *= 1.18;
    }
    if (opts.explosive) {
      if (_pk.indexOf('blast') >= 0) dmg *= 0.65;
      if (g.fxZones && g.fxZones.length) {
        for (const fz of g.fxZones) {
          if (fz.kind !== 'barrier' || fz.team !== this.team) continue;
          if (dist2(this.pos.x, this.pos.z, fz.x, fz.z) <= fz.r) { dmg *= 0.25; break; }
        }
      }
    }
    if (attacker && attacker !== this && attacker.perks && attacker.perks.indexOf('executioner') >= 0 && this.hp < this.maxHp * 0.35) dmg *= 1.25;
    if (this.isPlayer) {
      dmg = Math.round(dmg);
      this.hp -= dmg; this.lastDamageT = g.time; this.lastAttacker = attacker || null;
      if (g.onPlayerHurt) g.onPlayerHurt(dmg, attacker, opts);
    } else {
      this.hp -= dmg; this.lastDamageT = g.time; this.lastAttacker = attacker || null;
      // 第 73 批：人机受击反应 —— 身体/瞄准短暂晃动 + 强制变向横移，远距离命中也能看到受击反馈
      this.hitReactT = 0.18; this._hitDir = Math.random() < 0.5 ? -1 : 1;
      if (this.strafeT > 0.12) this.strafeT = 0.08;
      this.strafeDir = this._hitDir;
      if (attacker && attacker.alive) {
        this.suppressT = 0.7;
        if (!this.seesTarget) {
          this.target = attacker; this.lastSeen = { x: attacker.pos.x, z: attacker.pos.z }; this.lastSeenT = g.time; this.thinkT = 0;
          this.reactT = Math.max(this.reactT, this.skill.react * rnd(0.7, 1.15)); // 受击反应也有真人般的延迟
        }
      }
    }
    if (this.hp > 0 && _pk.indexOf('vengeance') >= 0) this.vengeanceT = g.time + 2.5;   // 第 59 批：复仇怒火触发窗口
    if (attacker && attacker !== this) {
      let h = this.hits.find(q => q.attacker === attacker);
      if (h) h.t = g.time; else this.hits.push({ attacker, t: g.time });
    }
    if (this.hp <= 0) {
      // 第 9 批：被动「背水一战」—— 致命伤保留 1 点生命并短暂无敌（每局一次）
      if (_pk.indexOf('lastStand') >= 0 && !this.lastStandUsed) {
        this.lastStandUsed = true; this.hp = 1; this.spawnProtect = Math.max(this.spawnProtect, 1.2);
        if (g.fxGroup) FX.flash(this.pos.x, this.pos.y + 1.0, this.pos.z, 2.2, 0.35, 0xffe066);
        FX.burst(this.pos.x, this.pos.y + 1.0, this.pos.z, 16, 0xffe066, 5, 0.1, 0.5, { up: 1.2 });
        sfx('rank');
        if (this.isPlayer && G.UI && G.UI.toast) G.UI.toast('🛡 背水一战触发：保留 1 点生命并短暂无敌！');
        else if (this.isBot && g.player && dist2(g.player.pos.x, g.player.pos.z, this.pos.x, this.pos.z) < 16) { const b = this; G.UI.toast('⚠ ' + b.name + ' 触发了「背水一战」！'); }
        return true;
      }
      this.hp = 0;
      if (attacker && attacker !== this && attacker.perks && attacker.perks.indexOf('killerTempo') >= 0) attacker.tempoT = g.time + 4;   // 第 59 批：杀戮节奏
      g.onKill(attacker, this, opts);
    }
    return true;
  }
  /* ---------------- 人机每帧更新 ---------------- */
  updateBot(dt) {
    if (!this.alive) {
      if (this.mesh && this.mesh.visible) {
        this.deadT = Math.min(1, this.deadT + dt * 3.0);
        this.mesh.rotation.x = -this.deadT * 1.45;
        this.mesh.position.y = this.deadT * 0.1;
        if (this.plate) this.plate.visible = false;
        this.corpseT = (this.corpseT || 0) + dt;
        if (this.corpseT > 7) this.mesh.visible = false;
      }
      return;
    }
    // 第 15 批：坐在载具里的人机由 updateVehicles 统一驱动（隐藏自身模型、与载具同步位置）
    if (this.vehicle) {
      this.spawnProtect = Math.max(0, this.spawnProtect - dt);
      if (this.blindT > 0) this.blindT = Math.max(0, this.blindT - dt);
      if (this.mesh && this.mesh.visible) this.mesh.visible = false;
      if (this.plate) this.plate.visible = false;
      return;
    }
    // 第 42 批：人机翻越中 —— 沿弧线越过矮障碍，不索敌 / 不攻击 / 不受移动输入干扰（仍可被击中）
    if (this.vaultT > 0) {
      this.tickVault(dt);
      if (!this.alive) return;
      this.spawnProtect = Math.max(0, this.spawnProtect - dt);
      if (this.blindT > 0) this.blindT = Math.max(0, this.blindT - dt);
      if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0 && this.flash) this.flash.visible = false; }
      this.fireCd -= dt;
      this.vel.x = 0; this.vel.z = 0; this.speedNow = 0; this.sprinting = false;
      this.animate(dt);
      return;
    }
    // 第 156 批：人机沿梯子攀爬中（分层寻路 climb 航点）—— 锁定梯子位置，按 4.9m/s 上升/下降，到顶/到底切回寻路
    if (this._climbBot && this._climbBot.kind === 'nav') {
      this.tickBotClimb(dt);
      if (!this.alive) return;
      this.spawnProtect = Math.max(0, this.spawnProtect - dt);
      if (this.blindT > 0) this.blindT = Math.max(0, this.blindT - dt);
      if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0 && this.flash) this.flash.visible = false; }
      this.fireCd -= dt;
      this.vel.x = 0; this.vel.z = 0; this.speedNow = 0; this.sprinting = false;
      this.animate(dt);
      return;
    }
    // 第 29 批：打针回血中 —— 站定完成注射，不移动、不攻击（保证动画完整）
    if (this.medT > 0) {
      this.tickMed(dt);
      if (!this.alive) return;
      this.spawnProtect = Math.max(0, this.spawnProtect - dt);
      if (this.blindT > 0) this.blindT -= dt;
      if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0 && this.flash) this.flash.visible = false; }
      this.fireCd -= dt;
      this.vel.x = 0; this.vel.z = 0; this.speedNow = 0; this.sprinting = false;
      this.animate(dt);
      return;
    }
    // 第 24 批：人机投掷蓄力 —— 先播 0.42s 引臂→甩臂动作，0.2s 时才真正出手（与玩家长按 G 蓄力投掷一致，不会再「瞬间出手 / 动作对不上」）
    if (this._pendThrow) {
      const pt = this._pendThrow; pt.t -= dt;
      if (pt.t <= 0) {
        this._pendThrow = null;
        if (this.alive) {
          const tg = (pt.target && pt.target.alive) ? pt.target : (this.game.player && this.game.player.alive ? this.game.player : null);
          if (!tg) { this._pendThrow = null; return; }
          this._pendThrow = null;
          this.game.spawnProjectile(pt.kind, pt.lethal, this, tg);
          if (G.UI && G.UI.actionCard) { const _pd = (pt.lethal ? LETHALS : TACTICALS).find(l => l.id === pt.kind); G.UI.actionCard(this, pt.lethal ? '投掷物' : '战术装备', (_pd && _pd.name) || pt.kind); }
          if (this.game.botEvent) this.game.botEvent(this, pt.lethal ? 'nade' : 'tac');
        }
      }
    }
    this.spawnProtect = Math.max(0, this.spawnProtect - dt);
    if (this.blindT > 0) this.blindT -= dt;
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slowMul = 1; }
    if (this.suppressT > 0) this.suppressT -= dt;
    if (this.hitReactT > 0) this.hitReactT = Math.max(0, this.hitReactT - dt);
    // 第 13 批：人机滑铲计时（滑行 → 进入冷却，冷却 1.7~3.2s 随机，避免连续滑铲）
    if (this.slideT > 0) { this.slideT = Math.max(0, this.slideT - dt); if (this.slideT <= 0) this.slideCd = rnd(1.7, 3.2); }
    if (this.slideCd > 0) this.slideCd = Math.max(0, this.slideCd - dt);
    if (this.vaultCd > 0) this.vaultCd = Math.max(0, this.vaultCd - dt);   // 第 42 批：翻越冷却
    if (this.adrenalineT > 0) { this.adrenalineT -= dt; if (this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 10 * dt); }
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0 && this.flash) this.flash.visible = false; }
    this.fireCd -= dt;
    if (this.mods && this.mods.regen && this.hp < this.maxHp && this.game.time - this.lastDamageT > Math.max(0.8, 5 + (this.mods.regenDelay || 0))) this.hp = Math.min(this.maxHp, this.hp + this.mods.regen * dt);
    if (this.mods && this.mods.lowHpRegen && this.hp <= this.maxHp * 0.4 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.mods.lowHpRegen * dt);   // 第 104 批：残血回复强化
    // 第 9 批：被动「战地医疗」人机也生效
    if (this.perks && this.perks.indexOf('medic') >= 0 && this.hp < this.maxHp && this.game.time - this.lastDamageT > 3.2) this.hp = Math.min(this.maxHp, this.hp + 15 * dt);
    // 第 59 批：被动「生命活力」 —— 脱战 1.8 秒即开始回血（人机通用）
    if (this.perks && this.perks.indexOf('vitality') >= 0 && this.hp < this.maxHp && this.game.time - this.lastDamageT > 1.8) this.hp = Math.min(this.maxHp, this.hp + 13 * dt);
    if (this.reloading) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) this.finishReload();
    }
    this.thinkT -= dt; this.reactT -= dt;
    if (this.thinkT <= 0) { this.thinkT = 0.15 + Math.random() * 0.12; this.think(); }
    const g = this.game, w = this.wdef, skill = this.skill;
    // 第 29/42 批：人机智能打针 —— 脱离交火且生命低于 55% 时站定注射（每次复活 3 次，不会在敌人视野内硬打针）
    if (!g.frozenAI && !this.vehicle && this.vaultT <= 0 && this.onGround !== false && this.medUses > 0 && this.hp < this.maxHp * 0.55 && (g.time - this.lastDamageT) > 2.8) {
      this._medThinkT = (this._medThinkT || 0) - dt;
      if (this._medThinkT <= 0) {
        this._medThinkT = rnd(0.45, 0.85);
        const _threat = this.seesTarget || (this.target && this.target.alive && g.canSee && g.canSee(this.target, this));
        // 第 73 批：残血撤退后即便还看得见追兵，只要拉开了距离也敢抓空档打针（真人式残血脱战）
        const _td = (this.target && this.target.alive) ? dist2(this.pos.x, this.pos.z, this.target.pos.x, this.target.pos.z) : 99;
        const _breakHeal = this._tacMode === 'fallback' && g.time - this.lastDamageT > 2.1 && _td > 10;
        if (!_threat || _breakHeal) this.startMedInject();
      }
    }
    if (this.medT > 0) { this.speedNow = 0; this.vel.x = 0; this.vel.z = 0; this.sprinting = false; this.animate(dt); return; }
    // 第 190 批：人机游泳判定 —— 深水（> G.SWIM_DEPTH）自动收枪游泳：强制站姿、禁滑铲 / 翻越 / 小跳，浮在水面划过河
    const _wasSwimB = !!this.swimming;
    this._wading = false; this.swimming = false;
    let _wdB = 0;
    if (g.map && g.map.waterY != null && G.waterDepthAt) {
      _wdB = G.waterDepthAt(g.map, this.pos.x, this.pos.z, this.pos.y);
      if (_wdB > 0.12) {
        this._wading = true;
        if (_wdB > (G.SWIM_DEPTH || 0.78)) {
          this.swimming = true;
          if (this.stance !== 'stand') this.setStance('stand');
          if (this.slideT > 0) this.slideT = 0;
        }
      }
    }
    let mvx = 0, mvz = 0, spd = 4.05 * skill.speed * (w.mob || 1) * this.stanceSpeedMul() * ((this.mods && this.mods.speed) || 1);
    /* 第 104 批：人机同样享受新增机动强化（蹲行 / 残血 / 击杀冲刺 / 横移 / 冲刺） */
    if (this.mods) {
      if (this.stance !== 'stand') spd *= (this.mods.crouchSpeed || 1);
      if (this.hp <= this.maxHp * 0.4) spd *= (this.mods.lowHpSpeed || 1);
      if (this._killRushT && g.time < this._killRushT) spd *= (this.mods.killRush || 1);
      if (this.target && this.seesTarget) spd *= (this.mods.strafeSpeed || 1);
    }
    // 第 9 批：被动移速 / 减速场 / 肾上腺素
    if (this.perks) { if (this.perks.indexOf('sprint') >= 0) spd *= 1.13; if (this.perks.indexOf('runner') >= 0) spd *= 1.09; if (this.perks.indexOf('killerTempo') >= 0 && this.tempoT && g.time < this.tempoT) spd *= 1.08; }
    if (this.slowT > 0) spd *= (this.slowMul || 0.6);
    if (this.adrenalineT > 0) spd *= 1.18;
    // 第 187 批：人机涉水 —— 河床行走减速、不能奔跑、射击散布增大（第 190 批：浅水涉水 / 深水游泳分支）
    if (this._wading && !this.swimming) {
      spd *= G.wadingSpeedMul(g.map, this.pos.x, this.pos.z, this.pos.y);
    } else if (this.swimming) {
      spd = Math.min(spd * 0.753, 3.25);   // 约 3.05m/s 游泳速度（4.05 × 0.753），保留减速但不超过 3.25m/s 上限
      if (!_wasSwimB) {
        this.vy = 0; this.onGround = true;
        const _plB = g.player;
        if (_plB && g.map && g.map.waterY != null && G.waterSplash && dist2(_plB.pos.x, _plB.pos.z, this.pos.x, this.pos.z) < 55 * 55) G.waterSplash(g, this.pos.x, g.map.waterY, this.pos.z, 0.62, { sfx: false });
      } else { this.vy = 0; this.onGround = true; }
    }
    const t = this.target, _dtNow = g.time;
    let inCombat = false;
    if (t && t.alive && this.seesTarget && this.blindT <= 0 && !g.frozenAI) {
      inCombat = true;
      // 第 9 批：更像真人 —— 对移动目标做少量提前量预判 + 呼吸式瞄准微颤（不是机械锁头）
      const _lead = w.melee ? 0 : clamp(dist2(this.pos.x, this.pos.z, t.pos.x, t.pos.z) / 140, 0.03, 0.16);
      const dx = (t.pos.x + (t.vel ? t.vel.x * _lead : 0)) - this.pos.x, dz = (t.pos.z + (t.vel ? t.vel.z * _lead : 0)) - this.pos.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dy = (t.pos.y + (t.eyeH || 1.4) - 0.24) - (this.pos.y + (this.eyeH || 1.46) + 0.04);
      this.aimWobbleT += dt;
      const _wobAmp = (0.0045 + (skill.acc || 1) * 0.0055) * (this.hp < this.maxHp * 0.4 ? 1.5 : 1) * (this.suppressT > 0 ? 1.6 : 1);
      // 第 73 批：受击瞬间枪口上跳 / 左右偏一下（越疼晃得越明显），随后迅速回正
      const _stag = (this.hitReactT || 0) > 0 ? (this.hitReactT / 0.18) : 0;
      const wantYaw = dirToYaw(dx, dz) + Math.sin(this.aimWobbleT * 2.35 + this.humanSeed) * _wobAmp + (this._hitDir || 1) * _stag * 0.065;
      const wantPitch = Math.atan2(dy, dist) + Math.sin(this.aimWobbleT * 3.1 + this.humanSeed * 1.7) * _wobAmp * 0.7 + _stag * 0.045;
      this.turnToward(wantYaw, wantPitch, dt);
      const ad = Math.abs(angDiff(this.yaw, wantYaw));
      const nx = dx / dist, nz = dz / dist;
      if (w.melee) {
        if (dist > 1.5) { mvx = nx; mvz = nz; }
      } else {
        this.strafeT -= dt;
        if (this.strafeT <= 0) {
          // 真人节奏：横移 0.5~1.8 秒后变换方向，偶尔停顿半拍再探头
          const r0 = Math.random();
          this.strafeT = r0 < 0.16 ? rnd(0.25, 0.55) : rnd(0.55, 1.8);
          this.strafeDir = r0 < 0.16 ? 0 : (Math.random() < 0.5 ? -1 : 1);
        }
        // 第 73 批：人机交火战术决策 —— 压进 / 侧向包抄 / 拉枪线 / 假撤退 / 残血脱战，不再全员同一种站桩横移
        this._tacT = (this._tacT || 0) - dt;
        if (this._tacT <= 0) {
          this._tacT = rnd(1.3, 3.2);
          const r1 = Math.random();
          if (this.hp < this.maxHp * 0.42 && dist < 22) this._tacMode = 'fallback';
          else if (dist > 26) this._tacMode = r1 < 0.45 ? 'push' : (r1 < 0.78 ? 'flank' : 'dance');
          else this._tacMode = r1 < 0.20 ? 'push' : r1 < 0.50 ? 'flank' : r1 < 0.62 ? 'bait' : 'dance';
          if (this._tacMode === 'flank') this._tacSide = Math.random() < 0.5 ? -1 : 1;
        }
        const prefMin = Math.max(2.5, w.range[0] * 0.55), prefMax = w.range[1] * 1.02;
        let radial = 0;
        if (dist > prefMax) radial = 0.85; else if (dist < prefMin) radial = -0.9;
        let latK = 0.75;
        const sx = -nz * this.strafeDir, sz = nx * this.strafeDir;
        const fx2 = -nz * (this._tacSide || 1), fz2 = nx * (this._tacSide || 1);
        const _tm = this._tacMode || 'dance';
        if (_tm === 'fallback') { radial = -1.12; latK = 0.34; }
        else if (_tm === 'push') { radial = dist > 3.2 ? 1.05 : 0.2; latK = 0.32; }
        else if (_tm === 'flank') { radial = dist > prefMax ? 0.55 : (dist < prefMin ? -0.35 : 0.08); mvx = nx * radial + fx2 * 1.02 + sx * 0.18; mvz = nz * radial + fz2 * 1.02 + sz * 0.18; latK = 0; }
        else if (_tm === 'bait') { radial = -0.62; latK = 0.55; }
        if (latK) { mvx = nx * radial + sx * latK; mvz = nz * radial + sz * latK; }
        if (w.cls === '狙击枪' && dist < 13) { mvx -= nx * 0.7; mvz -= nz * 0.7; }
      }
      // 假撤退：先退 0.35~0.6 秒，突然反身压上（真人式拉枪线）
      if ((this._tacMode || '') === 'bait' && !this._baitFlip && dist > 9) {
        this._baitT = (this._baitT || 0) + dt;
        if (this._baitT > rnd(0.35, 0.62)) { this._baitFlip = true; this._tacMode = 'push'; this._tacT = rnd(0.9, 1.6); }
      } else if (this._tacMode !== 'bait') { this._baitFlip = false; this._baitT = 0; }
      // 第 18/157 批：确认击杀 —— 交火时也抢狗牌：沿寻路持续推进最近的军牌（敌方优先、按剩余时效判断），
      // 保留少量横移规避；修复开阔地图（如天空母舰）人机一直互相看见、永远原地交火不进圈捡牌的问题。
      if (g.mode === 'kc' && g.kcTags && g.kcTags.length) {
        const kt = g.kcPickTag ? g.kcPickTag(this) : null;
        if (kt) {
          const nowK = g.time;
          if (this._kcTag !== kt || nowK > (this._kcPathT || 0) || !this._kcPath || this._kcPathIdx >= this._kcPath.length) {
            this._kcTag = kt; this._kcPathT = nowK + 0.55 + Math.random() * 0.25;
            const jK = g.jitterNear ? g.jitterNear(kt.x, kt.z, 0.35, this) : { x: kt.x, z: kt.z };
            const oK = (g.map.nav && g.map.nav.nearestOpen) ? g.map.nav.nearestOpen(jK.x, jK.z, 3) : jK;
            let ppK = null; try { ppK = (g.map.nav && g.map.nav.findPath) ? g.map.nav.findPath(this.pos, oK) : null; } catch (eK) { ppK = null; }
            this._kcPath = (ppK && ppK.length) ? ppK : [{ x: oK.x, z: oK.z }]; this._kcPathIdx = 0;
          }
          const kp = this._kcPath;
          while (this._kcPathIdx + 1 < kp.length && g.map.nav && g.map.nav.clearXZ && !kp[this._kcPathIdx].climb && !kp[this._kcPathIdx + 1].climb && g.map.nav.clearXZ(this.pos.x, this.pos.z, kp[this._kcPathIdx + 1].x, kp[this._kcPathIdx + 1].z)) this._kcPathIdx++;
          let kw = kp[Math.min(this._kcPathIdx, kp.length - 1)];
          while (kw && this._kcPathIdx < kp.length - 1 && dist2(this.pos.x, this.pos.z, kw.x, kw.z) < 0.9) { this._kcPathIdx++; kw = kp[this._kcPathIdx]; }
          const dTag = dist2(this.pos.x, this.pos.z, kt.x, kt.z);
          if (kw && dTag > 2.4) {
            const kdx = kw.x - this.pos.x, kdz = kw.z - this.pos.z, kl = Math.hypot(kdx, kdz) || 1;
            const wK = dTag < 6.5 ? 0.72 : 0.9;   // 贴近军牌时仍保持交火横移，远处全力赶去捡牌
            mvx = mvx * (1 - wK) + (kdx / kl) * wK; mvz = mvz * (1 - wK) + (kdz / kl) * wK;
          }
        } else { this._kcTag = null; this._kcPath = null; this._kcPathIdx = 0; }
      }
      // 第 40 批：热点争夺 —— 人机交火时也会沿寻路持续推进热点（敌方尤其积极），
      // 修复长枪人机看到远处敌人就原地保持射程、永远不进点的问题。
      if (g.mode === 'koth' && g.ms && g.map && g.map.hpSpots) {
        const spK = g.map.hpSpots[g.ms.kothIdx];
        const dzk = spK ? dist2(this.pos.x, this.pos.z, spK.x, spK.z) : 0;
        if (spK && dzk > Math.max(2.0, spK.r * 0.58)) {
          const navK = g.map.nav, nowK = g.time;
          if (!this._kothPath || nowK > (this._kothPathT || 0) || this._kothPathIdx >= this._kothPath.length) {
            this._kothPathT = nowK + 0.55 + Math.random() * 0.25;
            const tgtK = g.jitterNear(spK.x, spK.z, Math.max(1.2, spK.r * 0.52), this);
            let ppK = null; try { ppK = navK && navK.findPath ? navK.findPath(this.pos, tgtK) : null; } catch (eK) { ppK = null; }
            this._kothPath = (ppK && ppK.length) ? ppK : [{ x: tgtK.x, z: tgtK.z }]; this._kothPathIdx = 0;
          }
          const kp = this._kothPath;
          while (this._kothPathIdx + 1 < kp.length && navK && navK.clearXZ && navK.clearXZ(this.pos.x, this.pos.z, kp[this._kothPathIdx + 1].x, kp[this._kothPathIdx + 1].z)) this._kothPathIdx++;
          let kw = kp[Math.min(this._kothPathIdx, kp.length - 1)];
          while (kw && this._kothPathIdx < kp.length - 1 && dist2(this.pos.x, this.pos.z, kw.x, kw.z) < 0.8) { this._kothPathIdx++; kw = kp[this._kothPathIdx]; }
          if (kw) {
            const kdx = kw.x - this.pos.x, kdz = kw.z - this.pos.z, kl = Math.hypot(kdx, kdz) || 1;
            // 保留少量横移规避子弹，但 80% 动力用于向热点内圈进发
            mvx = mvx * 0.28 + (kdx / kl) * 1.02; mvz = mvz * 0.28 + (kdz / kl) * 1.02;
          }
        }
      }
      // 第 58 批：交火走位也不盲目压进敌方基地 —— 目标缩在基地里且当前没有基地内目标点时，只在外围横移 / 后撤，不向基地内推进
      const _tHome = g.inEnemyHome ? g.inEnemyHome(this.team, t.pos.x, t.pos.z, 0.5) : null;
      if (_tHome) {
        let _objInHome = false;
        if (g.mode === 'dom' && this._zoneTgt && g.time < (this._zoneTgtT || 0) + 4) {
          _objInHome = !!g.inEnemyHome(this.team, this._zoneTgt.x, this._zoneTgt.z, 0.4);
        } else if (g.mode === 'koth' && g.ms && g.map && g.map.hpSpots && g.map.hpSpots[g.ms.kothIdx]) {
          const _sp = g.map.hpSpots[g.ms.kothIdx]; _objInHome = !!g.inEnemyHome(this.team, _sp.x, _sp.z, 0.4);
        } else if (g.mode === 'sd' && g.map && g.map.sites && g.ms) {
          const _st = g.map.sites[g.ms.plantSite]; const _b = (g.ms.roundPhase === 'planted' && g.ms.bomb) ? g.ms.bomb : _st;
          _objInHome = !!g.inEnemyHome(this.team, _b.x, _b.z, 0.4);
        }
        if (!_objInHome) {
          const _q = g.xzSegNearest(this.pos.x, this.pos.z, _tHome.x1, _tHome.z1, _tHome.x2, _tHome.z2);
          let ox = this.pos.x - _q.x, oz = this.pos.z - _q.z; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
          const dNow = g.homeDist(_tHome, this.pos.x, this.pos.z);
          if (dNow < _tHome.r + 4.0) {
            mvx = ox; mvz = oz; this.strafeDir = -this.strafeDir;   // 已贴近基地缓冲区：先撤到外围再打
          } else {
            const dot = mvx * ox + mvz * oz;
            if (dot < 0) { mvx -= dot * ox; mvz -= dot * oz; }       // 去掉朝基地内的分量，只留切向横移
            const nl = Math.hypot(mvx, mvz); if (nl > 0.85) { mvx = mvx / nl * 0.85; mvz = mvz / nl * 0.85; }
            if (g.homeDist(_tHome, this.pos.x + mvx * spd * dt, this.pos.z + mvz * spd * dt) < _tHome.r + 4.0) { mvx = ox * 0.8; mvz = oz * 0.8; }
          }
        }
      }
      // 第 55 批：人机近战 —— 贴脸（<2.2m）且换弹 / 空弹 / 残血补刀时直接挥击，不再只会站桩换弹
      const _meleeFinish = dist < 2.2 && this.fireCd <= 0 && !w.melee && !this.blindT && (this.reloading || this.mag <= 0 || t.hp <= (w.dmg || 20) * 1.45);
      if (_meleeFinish) {
        this.doMelee(t);
      } else if (ad < 0.17 && this.reactT <= 0 && !this.reloading) {
        if (w.rocket && dist < 8) { if (this.mag <= 0) this.startReload(); }
        else if (this.mag <= 0) { if (this.res > 0 || !this.isPlayer) this.startReload(); }
        else if (this.fireCd <= 0) this.fireAt(t, dist);
      } else if (this.mag <= 0 && !this.reloading) this.startReload();
    } else {
      // ---------- 寻路（A* + 视线拉直 + 前瞻切角 + 目标保持 + 第 115 批拟人随机路线/临场判断） ----------
      const nav = g.map.nav;
      this.goalT = (this.goalT || 0) - dt;
      const arrived = !this.path || this.pathIdx >= this.path.length;
      if (arrived) this.arriveT = (this.arriveT || 0) + dt; else this.arriveT = 0;
      const goal = g.aiGoal ? g.aiGoal(this) : null;
      // 第 156 批：把目标高度带进寻路（敌人在航母甲板等高处时分层寻路才会选梯子上/下甲板）
      if (goal && t && t.alive && typeof t.pos.y === 'number' && Math.hypot(t.pos.x - goal.x, t.pos.z - goal.z) < 5.0) goal.y = t.pos.y;
      const _py = (goal && typeof goal.y === 'number') ? goal.y : (this.pos.y || 0);
      // 拟人路线：每 2~6 秒随机决定「直达 / 侧翼绕行 / 停下观察 / 全速赶路」，像真人一样不会每局都走同一条直线
      this._routeT = (this._routeT == null ? rnd(2.2, 5.0) : this._routeT) - dt;
      this._holdT = Math.max(0, (this._holdT || 0) - dt);
      this._planT = (this._planT == null ? rnd(1.5, 3.5) : this._planT) - dt;
      if (this._routeT <= 0 && !g.frozenAI) {
        this._routeT = rnd(2.8, 6.2);
        const rp = Math.random();
        if (goal && rp < 0.30 && !inCombat) {
          // 侧翼绕行：以当前→目标连线的垂直方向偏移 3~8m 取可达点作为临时航点
          const ddx = goal.x - this.pos.x, ddz = goal.z - this.pos.z, dl = Math.hypot(ddx, ddz) || 1;
          if (dl > 7) {
            const side = Math.random() < 0.5 ? -1 : 1, off = rnd(3.0, 8.0);
            const txr = goal.x + (-ddz / dl) * side * off, tzr = goal.z + (ddx / dl) * side * off;
            let cand = null;
            try { cand = g.jitterNear ? g.jitterNear(txr, tzr, 2.2, this) : { x: txr, z: tzr }; } catch (eR) { cand = null; }
            if (cand) { this._route = { x: cand.x, z: cand.z, y: _py }; this._humanPlan = 'flank'; }
          }
        } else if (rp < 0.46 && !inCombat) {
          this._route = null; this._holdT = rnd(0.35, 0.9); this._humanPlan = 'observe';
        } else if (rp < 0.72 && !inCombat) {
          this._route = null; this._humanPlan = 'advance';
        } else if (goal && rp < 0.86 && !inCombat) {
          // 随机路点：在目标附近随机挑一个可达落点，避免所有 AI 走同一条路径
          let cand = null;
          try { cand = g.jitterNear ? g.jitterNear(goal.x, goal.z, 4.5 + Math.random() * 4.5, this) : null; } catch (eR2) { cand = null; }
          if (cand) { this._route = { x: cand.x, z: cand.z, y: _py }; this._humanPlan = 'reroute'; }
        } else { this._route = null; this._humanPlan = 'advance'; }
      }
      if (this._route && dist2(this.pos.x, this.pos.z, this._route.x, this._route.z) < 1.7) { this._route = null; this.goalT = 0; }
      const activeGoal = (this._route && !this._holdT) ? this._route : goal;
      if (activeGoal && !(this._holdT > 0 && !this._route)) {
        // 目标点挪动超过 2.4m、到达停留片刻或超时，才真正重算 A*（避免每帧重算 + 原地抖动）
        const gx = this._goal ? dist2(activeGoal.x, activeGoal.z, this._goal.x, this._goal.z) : 99;
        const needNew = !this._goal || gx > 2.4 || this.goalT <= 0 || (arrived && this.arriveT > 0.4);
        if (needNew) {
          this.goalT = 1.8 + Math.random() * 1.6; this.arriveT = 0;
          this._goal = { x: activeGoal.x, z: activeGoal.z };
          const p = nav.findPath(this.pos, activeGoal);
          if (p && p.length) {
            this.path = p; this.pathIdx = 0;
            // 路径首点若就在脚下，直接跳到下一个航点，避免起步原地打转；但攀爬梯子的航点不能跳过（从梯顶下梯时首点就在脚下）
            if (this.path.length > 1 && !this.path[0].climb && dist2(this.pos.x, this.pos.z, this.path[0].x, this.path[0].z) < 0.9) this.pathIdx = 1;
          } else { this.path = [{ x: activeGoal.x, z: activeGoal.z }]; this.pathIdx = 0; }
        }
      } else if (this._holdT > 0) {
        this.path = null; this.arriveT = 0;
        // 停下来左右观察，像真人确认拐角/听声辨位；姿势与枪口缓慢扫视
        this.yaw += Math.sin(g.time * 1.9 + this.humanSeed) * dt * 1.35;
        this.pitch = lerp(this.pitch, 0, Math.min(1, dt * 4));
      } else { this.path = null; this._goal = null; this.arriveT = 0; }
      if (this.path && this.pathIdx < this.path.length) {
        // 前瞻：下一个航点若已直线可达，直接跳过中间点（自然切角，走位顺滑）
        while (this.pathIdx + 1 < this.path.length && !this.path[this.pathIdx].climb && !this.path[this.pathIdx + 1].climb && nav.clearXZ(this.pos.x, this.pos.z, this.path[this.pathIdx + 1])) this.pathIdx++;
        const wp = this.path[this.pathIdx];
        const dx = wp.x - this.pos.x, dz = wp.z - this.pos.z, d = Math.hypot(dx, dz);
        // 第 156 批：到达梯子航点 → 进入攀爬（上梯 / 下梯），由 updateBot 顶部 tickBotClimb 驱动
        if (wp.climb && this.onGround && this.vaultT <= 0 && this.slideT <= 0 && this._climbBot == null) {
          const ladders = g.map.ladders || [], l = ladders[wp.ladder], dir = wp.climb > 0 ? 1 : -1;
          if (l) {
            const baseY = dir > 0 ? (l.y0 || 0) : l.y1;
            if (d < 1.45 && Math.abs((this.pos.y || 0) - baseY) < 0.95) {
              this._climbBot = { i: wp.ladder, dir, kind: 'nav' };
              this.pathIdx = Math.min(this.pathIdx + 1, this.path.length);
              this.vel.x = 0; this.vel.z = 0; this.speedNow = 0; this.sprinting = false;
              this.tickBotClimb(dt);
              this.animate(dt);
              return;
            }
          }
        }
        if (d < 0.7) this.pathIdx++;
        else {
          mvx = dx / d; mvz = dz / d;
          const wy = dirToYaw(dx, dz);
          this.yaw += clamp(angDiff(this.yaw, wy), -6.5 * dt, 6.5 * dt);
          this.pitch = lerp(this.pitch, 0, Math.min(1, dt * 5));
          if (t && t.alive && dist2(this.pos.x, this.pos.z, t.pos.x, t.pos.z) < 24) {
            const ty = dirToYaw(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
            this.yaw += clamp(angDiff(this.yaw, ty), -1.3 * dt, 1.3 * dt);
          }
        }
      }
      if (!this.reloading && this.mag < this.wdef.mag * 0.45) this.startReload();
      // 队列分离：和附近队友保持间距，避免挤成一团、互相卡位
      if (g.actors) {
        for (const o of g.actors) {
          if (o === this || !o.alive) continue;
          const sx = this.pos.x - o.pos.x, sz = this.pos.z - o.pos.z, sd2 = sx * sx + sz * sz;
          if (sd2 > 1e-4 && sd2 < 1.44) {
            const sd = Math.sqrt(sd2), push = (1.2 - sd) * 1.15;
            mvx += (sx / sd) * push; mvz += (sz / sd) * push;
          }
        }
      }
    }
    // 第 7 批：人机姿态决策（半蹲 / 匍匐）—— 交战时随机采用战术姿态，赶路 / 脱战后自动起身（第 190 批：游泳中强制站姿）
    if (!g.frozenAI && !this.swimming) {
      this.stanceThinkT -= dt;
      if (this.slideT > 0) { /* 第 13 批：滑铲期间锁定姿态 */ }
      else if (this.stanceThinkT <= 0) {
        this.stanceThinkT = rnd(2.0, 4.6);
        const distT = (t && t.alive) ? dist2(this.pos.x, this.pos.z, t.pos.x, t.pos.z) : 999;
        if (this.stance === 'stand') {
          if (inCombat && this.reloading) this.setStance('crouch');
          else if (inCombat && !this.reloading && distT > 15 && Math.random() < 0.30) this.setStance('crouch');
          else if (inCombat && distT > 22 && this.hp < this.maxHp * 0.62 && Math.random() < 0.30) this.setStance('prone');
        } else if (!inCombat) {
          if (Math.random() < 0.80) this.setStance('stand');
        } else {
          const r = Math.random();
          if (this.reloading) this.setStance('crouch');
          else if (r < 0.48) this.setStance('stand');
          else if (r < 0.82) this.setStance('crouch');
          else this.setStance('prone');
        }
      }
      if (this.stance === 'prone' && !inCombat) this.setStance('crouch');
      if (this.stance !== 'stand' && !inCombat && this.goalT > 0 && Math.hypot(t ? t.pos.x - this.pos.x : 99, t ? t.pos.z - this.pos.z : 99) > 30 && Math.random() < dt * 0.6) this.setStance('stand');
    }
    if (g.frozenAI) { mvx = 0; mvz = 0; }
    else if (!this.isPlayer) this.updateBotSkills(dt, inCombat, t);
    // 第 185 批：交火顶墙后的短时脱困方向优先于横移/寻路方向
    if (this._wallEscT > 0) {
      this._wallEscT = Math.max(0, this._wallEscT - dt);
      const mvl = Math.hypot(mvx, mvz) || 1;
      const _em = Math.max(0.75, Math.min(1, mvl));   // 第 185 批：脱困至少保持 0.75 油门，避免原横移分量很小导致慢慢蹭
      mvx = this._wallEscX * _em; mvz = this._wallEscZ * _em;
      if (this._wallEscT <= 0) { this._wallEscX = 0; this._wallEscZ = 0; }
    }
    const len = Math.hypot(mvx, mvz);
    // 第 73 批：交火中偶尔小跳/跃步规避（不频繁，不打断翻越/滑铲/趴姿）
    if (!g.frozenAI && !this.swimming && inCombat && this.onGround && this.slideT <= 0 && this.vaultT <= 0 && this.stance === 'stand' && !this.reloading && Math.random() < dt * 0.22) {
      this.vy = 4.1; this.onGround = false;
    }
    // 第 13 批：人机滑铲 —— 交战横移/残血时概率更高，赶路偶尔滑铲；由 Game.startSlide 统一启动
    if (!g.frozenAI && !this.swimming && this.onGround && this.slideT <= 0 && this.slideCd <= 0 && len > 0.25 && this.stance === 'stand' && g.startSlide) {
      const chance = inCombat ? (this.hp < this.maxHp * 0.55 ? 0.62 : 0.34) : 0.09;
      if (Math.random() < dt * chance) g.startSlide(this, mvx, mvz);
    }
    this.sprinting = false;
    if (this.slideT > 0) {
      // 滑铲：锁定方向 + 初速爆发后衰减
      const sk = this.slideT / (this.slideT0 || 0.78);
      const ss = 6.9 * (0.55 + 0.45 * sk) * (this.skill ? this.skill.speed : 1) * (w.mob || 1) * ((this.mods && this.mods.slideBoost) || 1);
      this.vel.x = this.slideDX * ss; this.vel.z = this.slideDZ * ss;
      // 滑铲尘烟拖尾（每 80ms 一小簇，靠近玩家才生成以省性能）
      if (!this._slideFxT || g.time - this._slideFxT > 0.08) {
        this._slideFxT = g.time;
        const pl = g.player;
        if (!pl || dist2(this.pos.x, this.pos.z, pl.pos.x, pl.pos.z) < 900) FX.burst(this.pos.x - this.slideDX * 0.4, 0.1, this.pos.z - this.slideDZ * 0.4, 3, 0xd9cfbb, 1.1, 0.10, 0.36, { up: 0.85 });
      }
    } else if (len > 0.01) {
      if (len > 1) { mvx /= len; mvz /= len; }
      // 第 42/101 批：人机翻越 —— 行进方向正前方是翻越上限内的障碍（木箱 / 矮墙 / 矮掩体）时，自动翻越过去
      if (!g.frozenAI && !this.swimming && this.onGround && this.vaultCd <= 0 && this.slideT <= 0 && this.stance === 'stand' && this.medT <= 0) {
        this._vaultScanT = (this._vaultScanT || 0) - dt;
        if (this._vaultScanT <= 0) {
          this._vaultScanT = 0.10 + Math.random() * 0.06;
          const vnx = len > 1 ? mvx / len : mvx, vnz = len > 1 ? mvz / len : mvz;
          const vi = findVault(g.map, this, vnx, vnz);
          if (vi && this.startVault(vi)) {
            const pl = g.player;
            if (!pl || dist2(this.pos.x, this.pos.z, pl.pos.x, pl.pos.z) < 20) {
              sfx('step'); FX.burst(this.pos.x, 0.15, this.pos.z, 4, 0xd9cfbb, 1.2, 0.10, 0.35, { up: 0.7 });
            }
            this.animate(dt);
            return;
          }
        }
      }
      if (inCombat) spd *= (g.mode === 'koth' ? 0.96 : 0.84);
      // 第 23 批：人机奔跑 —— 脱战转点 / 远距离赶路时按各自「奔跑倾向 sprintMood」冲刺（速度 ×1.30 + 奔跑动作）；交火 / 蹲趴 / 换弹 / 滑铲时不奔跑
      let bSprint = false;
      if (!inCombat && !g.frozenAI && this.onGround && this.stance === 'stand' && this.slideT <= 0 && !this.reloading && !this._wading && len > 0.3) {
        const gd = this._goal ? Math.hypot(this._goal.x - this.pos.x, this._goal.z - this.pos.z) : 99;
        if (gd > 7.5 && this.sprintMood > 0.4) bSprint = true;
      }
      this.sprinting = bSprint;
      if (bSprint) spd *= 1.30 * ((this.mods && this.mods.sprintSpeed) || 1);
      if (bSprint && G.playerSkillOn && G.playerSkillOn(this, 'sprint')) spd *= 1.15;
      if (G.playerSkillOn && G.playerSkillOn(this, 'light')) spd *= 1.10;   // 第 113 批：人机「轻装上阵」移速 +10%
      this.vel.x = mvx * spd; this.vel.z = mvz * spd;
    } else { this.vel.x = 0; this.vel.z = 0; this.sprinting = false; }
    if (this.vel.x || this.vel.z) {
      const bx = this.pos.x, bz = this.pos.z;
      const sliding = this.slideT > 0;
      // 第 57 批：站立/半蹲用 0.45m 肩宽圆；滑铲沿朝向前后加长胶囊；匍匐用 2m 身位胶囊
      const res = sliding
        ? capsuleResolve(g.map, bx + this.vel.x * dt, bz + this.vel.z * dt, this.yaw, SLIDE_HALF, SLIDE_R)
        : moveActorBody(g.map, this, bx + this.vel.x * dt, bz + this.vel.z * dt, BODY_R);
      this.pos.x = res.x; this.pos.z = res.z;
      const moved = Math.hypot(this.pos.x - bx, this.pos.z - bz);
      this.speedNow = moved / Math.max(dt, 1e-4);
      if (sliding) {
        const want = Math.hypot(this.vel.x, this.vel.z) * dt;
        if (moved < want * 0.45) this.slideT = 0;   // 滑铲撞墙：提前收身，避免仰身/腿继续插进墙
      } else {
      const blockedMove = moved < Math.max(0.02, spd * dt * 0.25);
      // 第 156 批：被低掩体 / 沙袋 / 矮墙挡住（交火与赶路都生效）→ 0.22s 后主动尝试翻越，不再死顶或只会横移
      if (blockedMove) {
        this._lowBlockT = (this._lowBlockT || 0) + dt;
        if (this._lowBlockT > 0.22 && this.vaultCd <= 0 && this.stance === 'stand' && this.onGround && this.medT <= 0 && !this.swimming) {
          const vl = Math.hypot(this.vel.x, this.vel.z) || 1;
          const vi = findVault(g.map, this, this.vel.x / vl, this.vel.z / vl);
          if (vi && this.startVault(vi)) {
            const pl = g.player;
            if (!pl || dist2(this.pos.x, this.pos.z, pl.pos.x, pl.pos.z) < 20) { sfx('step'); FX.burst(this.pos.x, 0.15, this.pos.z, 4, 0xd9cfbb, 1.2, 0.10, 0.35, { up: 0.7 }); }
            this.animate(dt);
            return;
          }
          this._lowBlockT = 0;
        }
      } else this._lowBlockT = 0;
      const _cWant = Math.hypot(this.vel.x, this.vel.z) * dt;   // 按当前实际输入速度判定顶墙，小步幅横移/慢速后撤不会误判为卡死
      if (inCombat && _cWant > 1e-4 && moved < _cWant * 0.35) {
        this._combatBlockT = (this._combatBlockT || 0) + dt;
        if (this._combatBlockT > 0.2) {
          this._combatBlockT = 0;
          // 第 185 批：交火中顶墙不再每帧翻转横移（原地抽搐），改为探测可走方向并短时绕行
          const vl = Math.hypot(this.vel.x, this.vel.z) || 1, vxn = this.vel.x / vl, vzn = this.vel.z / vl;
          let best = null, bestSc = -1e9;
          for (let k = 1; k <= 8; k++) {
            const ang = k * Math.PI / 4, ca = Math.cos(ang), sa = Math.sin(ang);
            const ex = vxn * ca - vzn * sa, ez = vxn * sa + vzn * ca;
            const tx = this.pos.x + ex * 1.6, tz = this.pos.z + ez * 1.6;
            const pr = moveActorBody(g.map, this, tx, tz, BODY_R);
            const stp = Math.hypot(pr.x - this.pos.x, pr.z - this.pos.z);
            if (stp < 0.85) continue;
            let sc = stp * 1.2;
            if (k === 4) sc -= 0.55;                          // 正后方最后选（能侧移先侧移）
            else if (k === 2 || k === 6) sc += 0.35;          // 纯侧移优先
            else if (k === 1 || k === 7) sc += 0.15;
            if (g.map.nav && g.map.nav.passable && g.map.nav.toCell) { const cc = g.map.nav.toCell(tx, tz); if (cc && g.map.nav.passable(cc.i, cc.j)) sc += 0.3; }
            if (sc > bestSc) { bestSc = sc; best = { x: pr.x - this.pos.x, z: pr.z - this.pos.z }; }
          }
          if (best) {
            const bl = Math.hypot(best.x, best.z) || 1;
            this._wallEscX = best.x / bl; this._wallEscZ = best.z / bl; this._wallEscT = 0.55;
          } else { this._wallEscX = -vxn; this._wallEscZ = -vzn; this._wallEscT = 0.4; }   // 被围死：先后退
          this.strafeDir = -this.strafeDir; this.strafeT = rnd(0.7, 1.5);
          this.path = null; this.goalT = 0; this.arriveT = 0;   // 脱困后重算寻路，避免沿撞墙路径继续顶
        }
      } else if (inCombat && this._combatBlockT) this._combatBlockT = Math.max(0, this._combatBlockT - dt * 2);
      if (!inCombat && moved < spd * dt * 0.2) {
        this.stuckT += dt;
        if (this.stuckT > 0.28) {
          this.stuckT = 0; this.path = null; this._goal = null; this.goalT = 0; this.arriveT = 0;
          this._unstickN = (this._unstickN || 0) + 1;
          // 侧向脱困：沿行进方向的垂直方向挪一步，绕开卡住的墙角 / 队友
          const vl = Math.hypot(this.vel.x, this.vel.z) || 1;
          const side = (this.unstickDir = -(this.unstickDir || 1));
          const sx = (-this.vel.z / vl) * side * 1.15, sz = (this.vel.x / vl) * side * 1.15;
          const r2 = moveActorBody(g.map, this, this.pos.x + sx, this.pos.z + sz, BODY_R);
          if (Math.hypot(r2.x - this.pos.x, r2.z - this.pos.z) > 0.3) { this.pos.x = r2.x; this.pos.z = r2.z; }
          this.yaw += rnd(-0.8, 0.8);
          // 第 156 批：连续两次卡同一处（墙角 / 塔架 / 楼梯拐角）→ 从导航网格挑一个侧前方开阔格作为短时绕行点，而不是原地反复撞
          if (this._unstickN >= 2 && g.map.nav && g.aiGoal) {
            const gn = g.aiGoal(this);
            if (gn) {
              const gdx = gn.x - this.pos.x, gdz = gn.z - this.pos.z, gl = Math.hypot(gdx, gdz) || 1;
              let best = null;
              for (let rr = 1; rr <= 4 && !best; rr++) for (const sd of [side, -side]) {
                for (const fw of [0.9, 1.9, 2.9]) {
                  const tx = this.pos.x + (-gdz / gl) * sd * rr * 1.15 + (gdx / gl) * fw;
                  const tz = this.pos.z + (gdx / gl) * sd * rr * 1.15 + (gdz / gl) * fw;
                  const cc = g.map.nav.toCell(tx, tz);
                  if (!g.map.nav.open(cc.i, cc.j)) continue;
                  const ww = g.map.nav.toWorld(cc.i, cc.j);
                  if (Math.hypot(ww.x - this.pos.x, ww.z - this.pos.z) < 0.8) continue;
                  best = { x: ww.x, z: ww.z, y: this.pos.y || 0 }; break;
                }
                if (best) break;
              }
              if (best) { this._route = best; this._routeT = Math.max(this._routeT || 0, rnd(1.6, 2.6)); this._goal = null; this.goalT = 0; this._humanPlan = 'detour'; this._unstickN = 1; }
            }
          }
        }
      } else if (!inCombat) { this.stuckT = 0; this._unstickN = 0; }
      }
    } else this.speedNow = 0;
    // 第 57 批：原地转身 / 趴下时也解算一次胶囊，防止转身时头脚扫进墙体
    if (this.stance === 'prone' && this.vaultT <= 0 && this.slideT <= 0) {
      const rp = capsuleResolve(g.map, this.pos.x, this.pos.z, this.yaw, PRONE_HALF, PRONE_R);
      this.pos.x = rp.x; this.pos.z = rp.z;
    }
    // 第 73 批：人机小跳的垂直物理（着地即恢复；翻越/滑铲走各自轨迹）；第 121 批：支持航母甲板高处平台（G.groundY）
    if (this.vaultT <= 0 && this.slideT <= 0 && !(this._climbBot != null)) {
      const _gy = G.groundY ? G.groundY(g.map, this.pos.x, this.pos.z, this.pos.y) : 0;
      if (this.swimming) {
        // 第 190 批：游泳浮力 —— 身体平滑浮到水面（不低于河床），随划水轻微起伏，不再走重力 / 落地水花
        this.onGround = true; this.vy = 0;
        const _ty = (G.swimFloatY ? G.swimFloatY(g.map, this.pos.x, this.pos.z) : Math.max(_gy, g.map.waterY - 0.88)) + Math.sin((this._swimT || 0) * 1.7 + this.id * 0.7) * 0.022;
        this.pos.y += (_ty - this.pos.y) * Math.min(1, dt * 5);
        this._surface = 'water';
      } else {
      // 第 159 批：多地形行走 —— 上坡自动抬升、缓下坡贴地，超过 0.45m 落差才转入坠落
      if (this.onGround) {
        if (this.pos.y < _gy - 0.002) this.pos.y = Math.min(_gy, this.pos.y + 9 * dt);
        else if (this.pos.y > _gy + 0.05) {
          if (this.pos.y - _gy > 0.45) this.onGround = false;
          else this.pos.y = Math.max(_gy, this.pos.y - 9 * dt);
        }
      }
      if (!this.onGround) {
        this.vy -= 16.5 * dt; this.pos.y += this.vy * dt;
        if (this.pos.y <= _gy) {
          const _landV = this.vy;
          this.pos.y = _gy; this.vy = 0; this.onGround = true;
          if (this.speedNow > 1.2) FX.burst(this.pos.x, 0.08, this.pos.z, 3, 0xcfc6b2, 1.1, 0.08, 0.3, { up: 0.6, floor: _gy + 0.02 });
          if (_landV < -5 && this._wading && G.waterSplash) G.waterSplash(g, this.pos.x, g.map.waterY, this.pos.z, 0.72, { sfx: false });
        }
      }
      }
    }
    // 第 190 批：人机游泳涟漪 / 划水声（仅在玩家附近节流生成，控制手机性能）
    if (this.swimming) {
      this._surface = 'water';
      this._swimT = (this._swimT || 0) + dt * (0.62 + this.speedNow * 0.24);
      this._swimFxT = (this._swimFxT == null ? 0 : this._swimFxT) - dt;
      if (this._swimFxT <= 0) {
        this._swimFxT = this.speedNow > 0.6 ? 0.42 : 0.72;
        const _plW = g.player;
        if (_plW && g.map && g.map.waterY != null) {
          const _d2w = dist2(_plW.pos.x, _plW.pos.z, this.pos.x, this.pos.z);
          if (G.waterSplash && _d2w < 55 * 55) G.waterSplash(g, this.pos.x, g.map.waterY, this.pos.z, this.speedNow > 0.6 ? 0.40 : 0.24, { sfx: false });
          if (_d2w < 26 * 26 && this.speedNow > 0.6) sfx('swim', { spatial: { x: this.pos.x, z: this.pos.z, maxDist: 26 }, vol: 0.42 });
        }
      }
    }
    // 第 187 批：人机材质脚步（近处才发声，按草地/石板/木桥/水面等不同音色，3D 空间定位）
    if (this.onGround && this.speedNow > 1.2 && this.slideT <= 0 && this.vaultT <= 0 && !this.swimming) {
      this.stepT = (this.stepT == null ? rnd(0.12, 0.34) : this.stepT) - dt;
      if (this.stepT <= 0) {
        this.stepT = this.sprinting ? 0.29 : 0.42;
        const pl = g.player;
        if (pl && pl.pos && dist2(this.pos.x, this.pos.z, pl.pos.x, pl.pos.z) < 26 * 26 && G.playFootstep) G.playFootstep(g, this, { spatial: true, vol: 0.82, splash: this._wading ? 0.52 : 0.40 });
      }
    } else this.stepT = 0;
    this.animate(dt);
  }
  /* 第 55 批：冲刺状态上升沿切换两套动作（玩家与人机共用；第三人称 / 第一人称调用同一状态） */
  syncSprintStyle() {
    if (this.sprinting) {
      const fixed = this._sprintFixedStyle;
      if (fixed === 0 || fixed === 1) this._sprintStyle = fixed;                     // 第 91 批：玩家按住 Shift(1 双手抱枪) / Ctrl(0 单手举枪) 固定姿态
      else if (!this._sprintWas) this._sprintStyle = (this._sprintStyle === 1) ? 0 : 1;   // 无固定键（触屏/双击 W/人机）仍交替：0 单手举枪 ↔ 1 双手拿枪
      this._sprintWas = true;
    } else {
      this._sprintWas = false;
    }
    return this._sprintStyle;
  }
  animate(dt) {
    const hiP = this.parts; if (!hiP || !this.mesh) return;
    this.syncSprintStyle();
    // 第 24 批：远距 LOD 使用「可动手脚低模」—— 肢体仍走同一套动画（走路 / 奔跑 / 蹲趴 / 滑铲 / 换弹 / 投掷），远看也在迈步
    const useRig = !!(this._lodFar && this._rig && this._rig.root.visible);
    const p = useRig ? this._rig.parts : hiP;
    const gN = useRig ? this._rig.gun : this.gun;
    if (this.medT <= 0 && this._medProp && this._medProp.visible) this._medProp.visible = false;
    this.updateStanceVis(dt);
    const sp = this.speedNow || 0;
    // 第 190 批：游泳可视化权重（划水相位由 updatePlayer / updateBot 每帧推进，第一人称镜头也共用）
    const swv = clamp(this._swimVis || 0, 0, 1);
    // 第 23 批：奔跑可视化权重（玩家 / 人机通用；交火时人机不会进入，玩家开火 / 开镜会自动退出奔跑）
    const wantSprint = (this.sprinting && sp > 1.4 && this.slideT <= 0 && this.stance === 'stand' && (this._stVis || 0) < 0.35) ? 1 : 0;
    this._sprintVis = lerp(this._sprintVis || 0, wantSprint, Math.min(1, dt * 8));
    const spv = clamp(this._sprintVis || 0, 0, 1);
    this._sprintStyVis = lerp(this._sprintStyVis || 0, (this._sprintStyle === 1 ? 1 : 0), Math.min(1, dt * 9));
    const styV = clamp(this._sprintStyVis, 0, 1);   // 0 单手举枪 / 1 双手拿枪 的平滑权重
    // 第 24 批：行走步频随速度变化（慢走慢摆、快跑大步），无滑动感（第 190 批：游泳由划水动作接管）
    if (sp > 0.35 && !this.swimming) {
      this.animT += dt * sp * 2.05;
      const amp = sp > 0.6 ? (0.62 + spv * 0.28) : 0.4;
      const s = Math.sin(this.animT) * amp;
      p.legs[0].rotation.x = s; p.legs[1].rotation.x = -s;
      if (this.meleeAnimT <= 0 && this.throwAnimT <= 0 && this.medT <= 0) {
        const armAmp = 0.03 + spv * 0.22 + (sp <= 0.6 ? 0.12 : 0) + (useRig ? 0.18 : 0);   // 卡通风远距低模：摆臂更明显，远处也看得出在走
        p.arms[0].rotation.x = this.pitch * 0.22 + Math.sin(this.animT * 2) * armAmp + spv * 0.24;
        p.arms[1].rotation.x = this.pitch * 0.22 - Math.sin(this.animT * 2) * (0.03 + spv * 0.06 + (useRig ? 0.10 : 0));
      }
    } else {
      p.legs[0].rotation.x *= Math.pow(0.02, dt); p.legs[1].rotation.x *= Math.pow(0.02, dt);
      if (this.meleeAnimT <= 0 && this.throwAnimT <= 0 && this.medT <= 0) {
        p.arms[0].rotation.x = lerp(p.arms[0].rotation.x, this.pitch * 0.22, Math.min(1, dt * 9));
        p.arms[1].rotation.x = lerp(p.arms[1].rotation.x, this.pitch * 0.22, Math.min(1, dt * 9));
      }
    }
    if (this.medT > 0) {
      // 第 31 批：第三人称/人机打针 —— 左臂卷袖抬到胸前露出上臂，右手握针管跨身扎进左上臂注射贴并推注
      const mk = 1 - clamp(this.medT / (this.medT0 || 1.45), 0, 1);
      const sm3 = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
      const up = sm3(clamp(mk / 0.16, 0, 1)) * (1 - sm3(clamp((mk - 0.86) / 0.14, 0, 1)));
      const jab = sm3(clamp((mk - 0.30) / 0.05, 0, 1));
      const push = sm3(clamp((mk - 0.40) / 0.36, 0, 1));
      const wd = sm3(clamp((mk - 0.82) / 0.055, 0, 1));
      if (p.arms && p.arms[1]) {
        p.arms[1].rotation.x = -0.15 + up * 0.92 + jab * 0.08;
        p.arms[1].rotation.y = up * 0.95;
        if (p.arms[0]) {
          p.arms[0].rotation.x = lerp(p.arms[0].rotation.x, 0.58 * up + this.pitch * 0.2, Math.min(1, dt * 8));
          p.arms[0].rotation.z = up * 0.40;
        }
        this._medPose = up;
      }
      let mp = this._medProp;
      if (!mp && this.mesh) mp = this.ensureMedProp();
      if (mp) {
        mp.visible = true;
        mp.rotation.set(0.15, 1.15, 0.25);
        _e2.set(0, 0, -0.28).applyEuler(mp.rotation);
        const hideW = 1 - up, withX = wd * 0.055, withY = wd * 0.02, withZ = wd * 0.03;
        mp.position.set(-0.19 - _e2.x + hideW * 0.36 + withX, 1.36 - _e2.y + hideW * 0.06 + withY, -0.12 - _e2.z + hideW * 0.12 + withZ);
        if (mp.userData.plunger) mp.userData.plunger.position.z = 0.14 - push * 0.085;
      }
    } else if (this.meleeAnimT > 0) {
      this.meleeAnimT -= dt;
      // 近战前刺：右臂绕肩向前挥出（正角度 = 朝角色前方 -z）
      p.arms[1].rotation.x = Math.sin(clamp((0.26 - this.meleeAnimT) / 0.26, 0, 1) * Math.PI) * 1.15;
    } else if (this.throwAnimT > 0) {
      // 第 24 批：投掷动作（0.42s）—— 0~38% 引臂后摆蓄力 → 38%~80% 快速前甩出手 → 收臂回位；左手同步前压保持平衡
      this.throwAnimT -= dt;
      const tk = 1 - clamp(this.throwAnimT / 0.42, 0, 1);
      let ta;
      if (tk < 0.38) ta = -0.75 * Math.sin((tk / 0.38) * Math.PI * 0.5);
      else if (tk < 0.8) { const u = (tk - 0.38) / 0.42; ta = -0.75 + 2.85 * (u * u * (3 - 2 * u)); }
      else { const u = (tk - 0.8) / 0.2; ta = 2.1 * (1 - u); }
      p.arms[1].rotation.x = ta;
      if (p.arms[0]) p.arms[0].rotation.x = lerp(p.arms[0].rotation.x, -0.35, Math.sin(tk * Math.PI) * 0.7);
    }
    // 第 31 批：打针结束 / 打断后，把第三人称双臂的侧抬旋转平滑归零
    if (this.medT <= 0 && this._medPose) {
      this._medPose *= Math.max(0, 1 - dt * 10);
      if (this._medPose < 0.02) this._medPose = 0;
      if (p.arms) {
        if (p.arms[1]) p.arms[1].rotation.y = lerp(p.arms[1].rotation.y || 0, 0, Math.min(1, dt * 10));
        if (p.arms[0]) p.arms[0].rotation.z = lerp(p.arms[0].rotation.z || 0, 0, Math.min(1, dt * 10));
      }
    }
    // 第 23 批：远距观感平滑 —— 人机可视网格对逻辑坐标做帧率自适应阻尼插值（命中判定仍用逻辑 pos）
    const gm = this.game;
    if (!this.isPlayer) {
      if (this._visX == null || Math.hypot(this._visX - this.pos.x, this._visZ - this.pos.z) > 14) { this._visX = this.pos.x; this._visZ = this.pos.z; }
      const cp0 = gm && gm.camera ? gm.camera.position : null;
      let vk = 42;
      if (cp0) { const cdx = this.pos.x - cp0.x, cdz = this.pos.z - cp0.z, cd2 = cdx * cdx + cdz * cdz; if (cd2 > 900) vk = 12; else if (cd2 > 256) vk = 21; }
      const av = 1 - Math.exp(-vk * Math.max(dt, 1e-4));
      this._visX += (this.pos.x - this._visX) * av; this._visZ += (this.pos.z - this._visZ) * av;
      // 第 57 批：阻尼插值后的可视坐标也必须过人物碰撞体，防止人机转弯时视觉滞后抄近道穿进墙角
      if (gm && gm.map && gm.map.colliders) {
        const vr = this.stance === 'prone'
          ? capsuleResolve(gm.map, this._visX, this._visZ, this.yaw, PRONE_HALF, PRONE_R)
          : collideStep(gm.map, this._visX, this._visZ, BODY_R, this._visX, this._visZ);
        this._visX = vr.x; this._visZ = vr.z;
        if (Math.hypot(this._visX - this.pos.x, this._visZ - this.pos.z) > 0.8) { this._visX = this.pos.x; this._visZ = this.pos.z; }
      }
      this.mesh.position.set(this._visX, this.pos.y, this._visZ);
    } else {
      this._visX = this.pos.x; this._visZ = this.pos.z;
      this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z);
    }
    this.mesh.rotation.y = this.yaw;
    // 第 66 批：敌方三点 LED 呼吸闪烁（不同角色错开相位，清晰醒目但不刺眼）
    if (this._ledGrp) {
      const tt = (gm && gm.time != null) ? gm.time : 0;
      const pulse = 0.86 + 0.22 * Math.sin(tt * 5.2 + this.id * 1.7);
      this._ledGrp.scale.setScalar(pulse);
      this._ledGrp.visible = this.alive;
    }
    // 第 57 批：匍匐时模型原点后移半身位，让头/脚以逻辑坐标为中心（与胶囊碰撞范围一致，头脚不伸进墙里）
    {
      const c = clamp(this._stVis, 0, 1), pr = clamp(this._stVis - 1, 0, 1);
      this.mesh.scale.set(1, 1 - c * 0.30 - pr * 0.12, 1);
      this.mesh.rotation.x = -pr * 1.36;
      this.mesh.position.y = this.pos.y + pr * 0.28;
      if (pr > 0.005) {
        const fFx = -Math.sin(this.yaw), fFz = -Math.cos(this.yaw);
        this.mesh.position.x -= fFx * PRONE_BODY_CENTER * pr;
        this.mesh.position.z -= fFz * PRONE_BODY_CENTER * pr;
      }
    }
    // 第 13 批：滑铲可视化 —— 上身后仰 ~35°、臀部下压，前腿伸直、后腿屈膝拖地，左臂后撑，右臂持枪贴胸
    const sl = clamp(this._slideVis || 0, 0, 1);
    if (sl > 0.01) {
      this.mesh.rotation.x += sl * 0.60;
      this.mesh.position.y = Math.max(0.02, this.mesh.position.y - sl * 0.06);
      this.mesh.scale.y *= (1 - sl * 0.20);
      p.legs[0].rotation.x = lerp(p.legs[0].rotation.x, -1.18, sl);
      p.legs[1].rotation.x = lerp(p.legs[1].rotation.x, -0.52, sl);
      if (this.meleeAnimT <= 0 && this.throwAnimT <= 0 && this.medT <= 0) {
        p.arms[0].rotation.x = lerp(p.arms[0].rotation.x, 0.78, sl);      // 左臂向后下方撑地
        p.arms[1].rotation.x = lerp(p.arms[1].rotation.x, -0.55, sl);     // 右臂持枪收于胸前
      }
    }
    // 第 42 批：翻越动作可视化 —— 上身前倾、抬腿跨越、左臂前撑（玩家第三人称与人机通用）
    if (this.vaultT > 0) {
      const vt = clamp(1 - this.vaultT / (this.vaultDur || 0.55), 0, 1);
      const vw = Math.sin(vt * Math.PI);
      if (vw > 0.01) {
        this.mesh.rotation.x -= vw * 0.42;
        this.mesh.rotation.z = Math.sin(vt * Math.PI * 2) * 0.10;
        p.legs[0].rotation.x = lerp(p.legs[0].rotation.x, -1.10 * vw - 0.22, 0.85);
        p.legs[1].rotation.x = lerp(p.legs[1].rotation.x, -0.48 * vw, 0.70);
        if (p.arms) {
          p.arms[0].rotation.x = lerp(p.arms[0].rotation.x, 0.86 * vw, 0.80);
          p.arms[1].rotation.x = lerp(p.arms[1].rotation.x, 0.28 * vw, 0.65);
        }
      }
    }
    // 第 23/55 批：奔跑姿态 —— 两套动作交替（0 单手举枪：右臂举枪抬高、左臂大幅自由摆动；1 双手拿枪：双臂内收托枪横持胸前）
    // 与滑铲 / 匍匐 / 近战 / 投掷 / 打针 / 换弹 / 翻越互斥；动作优先级保持不变
    const _sprintPose = spv > 0.01 && sl < 0.2 && this.meleeAnimT <= 0 && this.throwAnimT <= 0 && this.medT <= 0 && !this.reloading && this.vaultT <= 0;
    if (spv > 0.01) {
      this.mesh.rotation.x -= spv * 0.15;   // 两套冲刺均保持前倾奔跑（第 61 批：双手持枪恢复原先动作）
      if (_sprintPose) {
        const swA = Math.sin(this.animT);
        const oneW = spv * (1 - styV), twoW = spv * styV;
        if (oneW > 0.001) {
          p.arms[0].rotation.x = lerp(p.arms[0].rotation.x, 0.66 + swA * 0.62, oneW);
          p.arms[0].rotation.z = lerp(p.arms[0].rotation.z || 0, -0.06, oneW);
          p.arms[1].rotation.x = lerp(p.arms[1].rotation.x, 1.12 + swA * 0.07 + this.pitch * 0.15, oneW);
          p.arms[1].rotation.z = lerp(p.arms[1].rotation.z || 0, -0.14, oneW);
        }
        if (twoW > 0.001) {
          // 第 61 批：双臂恢复原先奔跑摆臂（arm x 由上方行走循环驱动），仅把侧摆平滑归零
          p.arms[0].rotation.z = lerp(p.arms[0].rotation.z || 0, 0, Math.min(1, dt * 10));
          p.arms[1].rotation.z = lerp(p.arms[1].rotation.z || 0, 0, Math.min(1, dt * 10));
        }
      }
    }
    if (p.arms && this.medT <= 0 && (!_sprintPose || spv <= 0.01)) {
      // 冲刺结束后双臂侧摆平滑归零（打针时由打针动作接管，不覆盖）
      p.arms[0].rotation.z = lerp(p.arms[0].rotation.z || 0, 0, Math.min(1, dt * 10));
      p.arms[1].rotation.z = lerp(p.arms[1].rotation.z || 0, 0, Math.min(1, dt * 10));
    }
    if (gN) {
      gN.rotation.x = this.pitch * 0.85; gN.rotation.y = 0; gN.rotation.z = 0; gN.position.x = 0.17; gN.position.y = 1.2; gN.position.z = -0.24;
      if (useRig && sp > 0.6 && spv < 0.5 && !this.reloading && this.throwAnimT <= 0) { gN.rotation.x = this.pitch * 0.85 + Math.sin(this.animT * 2) * 0.05; gN.rotation.z = Math.sin(this.animT * 2) * 0.08; gN.position.y = 1.2 + Math.abs(Math.sin(this.animT)) * 0.03; }
      if (sl > 0.01) { gN.rotation.z = sl * 0.30; gN.position.y = 1.2 - sl * 0.10; }
      if (_sprintPose) {
        const swA = Math.sin(this.animT);
        const oneW = spv * (1 - styV), twoW = spv * styV;
        if (oneW > 0.001) {
          // 0 单手举枪：右手把枪举到肩侧上方，枪口朝上 75°（第 61 批），随跑步轻微起伏
          gN.position.x = lerp(gN.position.x, 0.29, oneW);
          gN.position.y = lerp(gN.position.y, 1.52 + swA * 0.025, oneW);
          gN.position.z = lerp(gN.position.z, -0.21, oneW);
          gN.rotation.x = lerp(gN.rotation.x, this.pitch * 0.12 + 1.3089969, oneW);
          gN.rotation.y = lerp(gN.rotation.y, 0.08, oneW);
          gN.rotation.z = lerp(gN.rotation.z, -0.18, oneW);
        }
        if (twoW > 0.001) {
          // 1 双手持枪：第 61 批恢复原先的奔跑持枪动作——枪压低在右腰前、随跑步起伏，不再横抱胸前
          gN.position.x = lerp(gN.position.x, 0.19, twoW);
          gN.position.y = lerp(gN.position.y, 1.15 + swA * 0.025, twoW);
          gN.position.z = lerp(gN.position.z, -0.25, twoW);
          gN.rotation.x = lerp(gN.rotation.x, this.pitch * 0.85 + 0.04, twoW);
          gN.rotation.y = lerp(gN.rotation.y, 0.06, twoW);
          gN.rotation.z = lerp(gN.rotation.z, 0.05, twoW);
        }
      }
      if (this.throwAnimT > 0 && !this.reloading) {
        const tw = Math.sin((1 - clamp(this.throwAnimT / 0.42, 0, 1)) * Math.PI);
        gN.rotation.x -= tw * 0.35; gN.rotation.z += tw * 0.25; gN.position.y -= tw * 0.12;
      }
      if (this.reloading) {
        // 换弹动作：枪身侧倾下压 → 弹匣段轻抖 → 上膛段回正上抬
        const k = 1 - clamp(this.reloadT / (this.reloadT0 || 1), 0, 1);
        const sw = Math.sin(k * Math.PI);
        const magK = (k > 0.12 && k < 0.42) ? Math.sin((k - 0.12) / 0.3 * Math.PI) : 0;
        const boltK = (k > 0.8) ? Math.sin(clamp((k - 0.8) / 0.16, 0, 1) * Math.PI) : 0;
        gN.position.y = 1.2 - sw * 0.17;
        gN.rotation.z = sw * 0.6;
        gN.rotation.x = this.pitch * 0.85 + sw * 0.34 - boltK * 0.16;
        gN.position.z = -0.24 - sw * 0.03 + boltK * 0.05;
        if (p.arms && this.meleeAnimT <= 0 && this.throwAnimT <= 0 && this.medT <= 0) {
          p.arms[1].rotation.x = this.pitch * 0.22 + sw * 0.5 + magK * 0.25;
          p.arms[0].rotation.x = this.pitch * 0.22 - sw * 0.32 + magK * 0.3;
        }
      } else if (!_sprintPose) { gN.position.z = -0.24; }
      if (this.medT > 0) {
        const mk2 = 1 - clamp(this.medT / (this.medT0 || 1.45), 0, 1);
        const up2 = Math.sin(clamp(mk2 / 0.16, 0, 1) * Math.PI * 0.5) * Math.min(1, Math.max(0, (1 - mk2) / 0.16));
        gN.position.y = 1.2 - up2 * 0.20; gN.position.z = -0.24 + up2 * 0.05;
        gN.rotation.x = this.pitch * 0.55 + up2 * 0.35; gN.rotation.z = up2 * 0.55;
      }
      // 第 56 批：贴墙收枪（第三人称）—— 前方探测到墙体 / 掩体时把枪口下压并收回胸前，避免枪管穿墙
      if (this.isPlayer && gm && gm.map && gm.map.colliders && !gm._wallTuckOff && this.medT <= 0 && this.throwAnimT <= 0) {
        if (this._wallChkT == null || this._wallChkT <= 0) {
          this._wallChkT = 0.15;
          const _wdx = -Math.sin(this.yaw), _wdz = -Math.cos(this.yaw);
          const _wo = { x: this.pos.x, y: this.pos.y + (this.eyeH || 1.25), z: this.pos.z };
          const _wh = G.rayWorld ? G.rayWorld(gm.map.colliders, _wo, { x: _wdx, y: 0, z: _wdz }, 1.2) : null;
          this._wallBlockTgt = _wh ? clamp((1.2 - _wh.t) / 0.72, 0, 1) : 0;
        } else this._wallChkT -= dt;
        this._wallBlockVis = lerp(this._wallBlockVis || 0, this._wallBlockTgt || 0, Math.min(1, dt * 11));
        const _wk = clamp(this._wallBlockVis || 0, 0, 1);
        if (_wk > 0.01) {
          gN.position.x = lerp(gN.position.x, 0.12, _wk);
          gN.position.y = lerp(gN.position.y, 1.24, _wk);
          gN.position.z = lerp(gN.position.z, -0.03, _wk);
          gN.rotation.x = lerp(gN.rotation.x, this.pitch * 0.35 - 1.32, _wk);
          gN.rotation.y = lerp(gN.rotation.y, 0.10, _wk);
          gN.rotation.z = lerp(gN.rotation.z, -0.16, _wk);
        }
      }
    }
    // 第 190 批：游泳姿态 —— 上身前倾近水平浮在水面，双臂对称蛙泳划水 + 双腿交替打水，枪收在身侧（第一人称同步收枪）
    if (swv > 0.01) {
      const stk = this._swimT || 0, cyc = Math.sin(stk * 1.55), kick = Math.sin(stk * 2.1 + 0.9), mv = sp > 0.45 ? 1 : 0.35, sweep = cyc * 0.5 + 0.5;
      this.mesh.rotation.x -= swv * 1.12;
      this.mesh.position.y += swv * 0.84 + Math.sin(stk * 1.7) * 0.022 * swv;
      if (p.arms) {
        p.arms[0].rotation.x = lerp(p.arms[0].rotation.x, -0.42 - sweep * 0.72, swv * 0.88);
        p.arms[1].rotation.x = lerp(p.arms[1].rotation.x, -0.42 - sweep * 0.72, swv * 0.88);
        p.arms[0].rotation.z = lerp(p.arms[0].rotation.z || 0, 0.26 + sweep * 0.46, swv * 0.85);
        p.arms[1].rotation.z = lerp(p.arms[1].rotation.z || 0, -(0.26 + sweep * 0.46), swv * 0.85);
        p.arms[0].rotation.y = lerp(p.arms[0].rotation.y || 0, -0.30 - sweep * 0.25, swv * 0.8);
        p.arms[1].rotation.y = lerp(p.arms[1].rotation.y || 0, 0.30 + sweep * 0.25, swv * 0.8);
      }
      if (p.legs) {
        p.legs[0].rotation.x = lerp(p.legs[0].rotation.x, -0.22 + kick * 0.34 * mv, swv * 0.88);
        p.legs[1].rotation.x = lerp(p.legs[1].rotation.x, -0.22 - kick * 0.34 * mv, swv * 0.88);
      }
      if (gN) {
        gN.position.set(0.17, 0.98, -0.06); gN.rotation.set(1.32, 0.0, 0.34);
      }
    }
    // 第 162 批：多关节人物联动 —— 肘 / 膝随行走、冲刺、滑铲、翻越、换弹、近战、投掷、打针自动弯曲（第 190 批：增加游泳划水联动）
    if (G.updateOperatorLimbs) G.updateOperatorLimbs(p, dt, {
      speed: sp, sprintVis: spv, slide: sl,
      vault: this.vaultT > 0 ? Math.sin(clamp(1 - this.vaultT / (this.vaultDur || 0.55), 0, 1) * Math.PI) : 0,
      med: this.medT > 0 ? 1 : 0, reload: this.reloading ? 1 : 0,
      melee: this.meleeAnimT > 0 ? 1 : 0, throw: this.throwAnimT > 0 ? 1 : 0,
      swim: swv, swimT: this._swimT || 0,
      pitch: this.pitch, animT: this.animT, oneHand: this._sprintStyle === 0
    });
    // 第 19 批：距离 LOD（第 24 批：可动手脚低模；回滞 1.12× / 0.84× 防阈值附近闪切）
    if (this.lod && gm && gm.lodDist2 && gm.camera) {
      if (this.isPlayer) { if (this._lodFar) this.setLod(false); }
      else {
        const cp = gm.camera.position, dx = this.pos.x - cp.x, dz = this.pos.z - cp.z, d2 = dx * dx + dz * dz;
        const far = this._lodFar ? (d2 > gm.lodDist2 * 0.84) : (d2 > gm.lodDist2 * 1.12);
        if (far !== !!this._lodFar) this.setLod(far);
        // 极端远距（> 4× LOD 阈值，几乎看不清的远处）可切回单网格备份以保帧率；中远距一律使用可动手脚低模
        if (this._rig && this.mesh.userData && this.mesh.userData.lodBak && !this.isPlayer) {
          const bak = this.mesh.userData.lodBak;
          const ultra = d2 > (gm.lodDist2 * 16);
          if (bak.visible !== ultra) { bak.visible = ultra; if (ultra) { if (this._rig.root.visible) this._rig.root.visible = false; } else if (this._lodFar) this._rig.root.visible = true; }
          if (ultra) { bak.position.y = Math.abs(Math.sin(this.animT || 0)) * 0.03; bak.rotation.z = Math.sin(this.animT || 0) * 0.03; }
        }
      }
    } else if (this.lod && this._lodFar && !this._rig) {
      // 旧单网格 LOD 降级备份
      if (this._lodFar) {
        const run = sp > 0.6 ? clamp(sp / 4.5, 0.4, 1.3) : 0; const ph = this.animT || 0;
        this.lod.position.y = run * Math.abs(Math.sin(ph)) * (0.03 + spv * 0.045); this.lod.rotation.x = -(spv * 0.15) + run * Math.sin(ph * 2) * 0.018; this.lod.rotation.z = run * Math.sin(ph) * (0.028 + spv * 0.022);
      }
    }
    // 第 24 批：可动手脚 LOD 的身体重心起伏 / 前倾 / 左右摆动（叠加在腿部迈步之上，奔跑更自然；不移动根节点 x/z）
    if (this._rig) {
      if (this._lodFar) {
        const run = sp > 0.6 ? clamp(sp / 4.5, 0.4, 1.3) : 0, ph = this.animT || 0;
        this._rig.root.position.y = run * Math.abs(Math.sin(ph)) * (0.028 + spv * 0.04);
        this._rig.root.rotation.x = -(spv * 0.15) + run * Math.sin(ph * 2) * 0.016;
        this._rig.root.rotation.z = run * Math.sin(ph) * (0.05 + spv * 0.03);
      } else if (this._rig.root.position.y !== 0 || this._rig.root.rotation.x !== 0 || this._rig.root.rotation.z !== 0) {
        this._rig.root.position.y = 0; this._rig.root.rotation.x = 0; this._rig.root.rotation.z = 0;
      }
    }
  }
  setLod(far) {
    if (!this.lod) return;
    far = !!far;
    if (far === !!this._lodFar) return;
    this._lodFar = far;
    if (this._rig) {
      this._rig.root.visible = far;
      if (!far && this.mesh.userData && this.mesh.userData.lodBak) this.mesh.userData.lodBak.visible = false;
    } else {
      this.lod.visible = far;
      if (!far) { this.lod.position.y = 0; this.lod.rotation.x = 0; this.lod.rotation.z = 0; }
    }
    const hi = (this.mesh && this.mesh.userData && this.mesh.userData.hi) || [];
    for (let i = 0; i < hi.length; i++) hi[i].visible = !far;
  }
}

/* ============================================================
 *  Player —— 第一人称控制
 * ============================================================ */
class Player extends Actor {
  constructor(game, cfg) {
    super(game, Object.assign({ isBot: false, name: G.S.name, gender: G.S.char.gender, outfit: G.S.char.outfit }, cfg));
    this.slots = ['m4a1', 'glock', 'knife'];
    this.slotStates = [{ mag: 0, res: 0 }, { mag: 0, res: 0 }, { mag: 1, res: 0 }];
    this.slotOptics = ['iron', 'iron', 'iron'];
    this.slot = 0; this.pendingSlot = -1; this.switchT = 0;
    this.adsHeld = false; this.smartADS = false; this.fireHeld = false; this.firePressed = false; this.semiLatch = false;
    this.fireCd = 0; this.kick = 0; this.kickYaw = 0; this.recoilAccum = 0; this.shotsHeat = 0; this.heatT = 0;
    this.lethal = G.S.loadout.lethal; this.tactical = G.S.loadout.tactical;
    this.lethalCd = 0; this.tacCd = 0; this.perks = [];
    this.jumpReq = false; this.bobT = 0; this.bobAmt = 0;
    // 第 111 批：左 Ctrl 单手战术冲刺（5 秒持续 / 3 秒冷却）与连杀无人机计时
    this._tacT = 0; this._tacCd = 0; this._tacSprinting = false; this._tacExhausted = false; this.uavT = 0; this.counterUavT = 0;
    this.stepT = 0; this.fovNow = G.S.settings.fov || 76; this.adsK = 0;
    this.autoPath = !!G.S.settings.autoPath; this.autoBattle = !!G.S.settings.autoBattle; this.smart = !!G.S.settings.smart;
    // 第 6 批：智能开镜 / 自动射击独立使能（关闭后即使智能战斗/自动战斗开着也不会自动开镜或开火，可纯手动）
    this.smartAdsEn = !!G.S.settings.smartADS; this.smartFireEn = !!G.S.settings.smartFire;
    this.path = null; this.pathIdx = 0; this.repathT = 0; this.autoGoal = null;
    this.streaksReady = []; this.helis = []; this.artillery = [];
    this.smartTarget = null; this.smartThinkT = 0;
    this.kills = 0; this.deaths = 0; this.assists = 0; this.score = 0; this.headshots = 0; this.streak = 0;
    this.alive = false;
    // 第 7 批：局外养成属性
    this.mods = G.baseMods();
    this.lootHp = 0; this.magBase = [0, 0, 0, 0];
    this.ownLoadout = null; this.pickedSlots = [false, false, false, false];   // 第 43/113 批：拾取武器临时占用槽位，阵亡后恢复自有配装（含 5 号火箭筒槽）
  }
  /* 配装：主武器(1号) / 副武器(2号) / 近战(3号) / 火箭筒(5号，仅爆破组存在) */
  setLoadout(primary, secondary, melee, rocket) {
    let mid = (melee && WMAP[melee] && WMAP[melee].melee) ? melee : ((G.S && G.S.loadout && WMAP[G.S.loadout.melee] && WMAP[G.S.loadout.melee].melee) ? G.S.loadout.melee : 'knife');
    const rk = (rocket && WMAP[rocket] && WMAP[rocket].cls === '火箭筒') ? rocket : null;
    this.slots = [primary, secondary, mid];
    this.slotStates = [{ mag: WMAP[primary].mag, res: WMAP[primary].res }, { mag: WMAP[secondary].mag, res: WMAP[secondary].res }, { mag: 1, res: 0 }];
    this.slotAtts = [[], [], []];
    this.slotOptics = [null, null, 'iron'];
    this.slotW = [null, null, WMAP[mid]];
    if (rk) {
      this.slots.push(rk);
      this.slotStates.push({ mag: WMAP[rk].mag, res: WMAP[rk].res });
      this.slotAtts.push([]); this.slotOptics.push(null); this.slotW.push(WMAP[rk]);
    }
    this.pickedSlots = [false, false, false, false];
    this.magBase = [0, 0, 0, 0]; this.resBase = [0, 0, 0, 0];
    this.slot = 0; this.pendingSlot = -1; this.switchT = 0;
    this.applySlot(0);
    const _lo = G.S.loadout, _pk = [];
    [_lo.perk1, _lo.perk2, _lo.perk3, _lo.perk4].forEach(id => { if (id && PERKS.some(p => p.id === id) && _pk.indexOf(id) < 0) _pk.push(id); });
    this.perks = _pk.slice(0, 4);
  }
  /* 第三人称可见角色模型（懒创建；清理由 game.cleanupBattle 负责） */
  ensureMesh() {
    if (this.mesh) return;
    const mesh = buildOperator({ gender: this.gender, outfit: this.outfit, weapon: this.weapon, optic: this.wdef && this.wdef.optic, skin: G.equippedGunSkin(this.weapon) || null, atts: (this.wdef && this.wdef.atts) || [], seed: this.id || 0 });   // 第 82 批：玩家同样带随机战斗背心 / 战术背包
    mesh.rotation.order = 'YXZ';
    this.mesh = mesh; this.parts = mesh.userData.parts; this.gun = this.parts.gun;
    this._rig = mesh.userData.rig || null; this.lod = this._rig ? this._rig.root : (mesh.userData.lod || null); this._lodFar = false;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: muzzleTex(), color: 0xffd28a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.scale.set(0.6, 0.6, 1); sp.visible = false;
    this.gun.userData.muzzle.add(sp); this.flash = sp;
    if (this.game.shadowEnabled) mesh.add(actorShadowProxy());
    mesh.visible = false;
    this.game.scene.add(mesh);
    this.game.playerMesh = mesh;
  }
  rebuildMesh() {
    if (!this.mesh) return;
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
    this.mesh = null; this.parts = null; this.gun = null; this.flash = null; this.game.playerMesh = null; this._medProp = null;
    this.ensureMesh();
    if (this.mesh && this.alive) { this.mesh.visible = true; this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z); this.mesh.rotation.set(0, this.yaw, 0); }
  }
  /* 当前槽位生效的武器定义（含随机配件加成） */
  defForSlot(i) { return (this.slotW && this.slotW[i]) ? this.slotW[i] : WMAP[this.slots ? this.slots[i] : this.weapon]; }
  /* 给第 i 号槽位装配件并立即生效（war 拾取武器 / 开局随机配件都用它） */
  equipSlot(i, wid, atts, optic) {
    if (!this.slotW) this.slotW = [null, null, null, null];
    if (!this.slotAtts) this.slotAtts = [[], [], [], []];
    if (!this.slotOptics) this.slotOptics = ['iron', 'iron', 'iron', 'iron'];
    if (!this.slots) this.slots = [this.weapon, 'glock', (G.S && G.S.loadout && G.S.loadout.melee) || 'knife'];
    if (!this.slotStates) this.slotStates = [{ mag: 0, res: 0 }, { mag: 0, res: 0 }, { mag: 1, res: 0 }, { mag: 0, res: 0 }];
    this.slots[i] = wid; this.slotAtts[i] = (atts || []).slice();
    // 瞄具：显式指定 > 保留该槽位已有瞄具 > 随机配镜
    let op = OPTICS[optic] ? optic : (OPTICS[this.slotOptics[i]] ? this.slotOptics[i] : G.rollOptic(wid));
    const _wd0 = WMAP[wid];
    if (wid === 'knife' || (_wd0 && _wd0.melee)) op = 'iron';
    this.slotOptics[i] = op;
    const d = G.attWdef(wid, this.slotAtts[i], op) || WMAP[wid];
    const _magMul = (this.mods && this.mods.mag) || 1;
    this.magBase = this.magBase || [0, 0, 0, 0]; this.magBase[i] = d.mag;
    this.slotW[i] = d.melee ? d : ((_magMul !== 1) ? Object.assign({}, d, { mag: Math.max(1, Math.round(d.mag * _magMul)) }) : d);
    this.resBase = this.resBase || [0, 0, 0, 0]; this.resBase[i] = d.res;
    this.slotStates[i] = { mag: this.slotW[i].mag, res: Math.max(0, Math.round(d.res * ((this.mods && this.mods.ammo) || 1) * (G.skillAmmoMul ? G.skillAmmoMul(this) : 1))) };
    if (this.slot === i) { this.pendingSlot = -1; this.switchT = 0; this.applySlot(i); if (typeof this.buildViewmodel === 'function') this.buildViewmodel(); }
  }
  /* 第 43 批：记录开局限定自有配装；任意拾取武器临时进入槽位，阵亡后丢弃并恢复自有武器 */
  snapshotOwnLoadout(force) {
    if (this.ownLoadout && !force) return;
    const at = this.slotAtts || [[], [], [], []], op = this.slotOptics || ['iron', 'iron', 'iron', 'iron'];
    this.ownLoadout = {
      slots: (this.slots || [this.weapon, 'glock', 'knife']).slice(0, 4),
      atts: [0, 1, 2, 3].map(i => (at[i] || []).slice()),
      optics: [0, 1, 2, 3].map(i => op[i] || 'iron')
    };
  }
  takePickedWeapon(idx, wid, atts, optic) {
    this.snapshotOwnLoadout();
    if (!this.pickedSlots) this.pickedSlots = [false, false, false, false];
    this.syncSlot();
    this.equipSlot(idx, wid, atts, optic);
    this.pickedSlots[idx] = true;
    if (this.slot !== idx) { this.applySlot(idx); if (typeof this.buildViewmodel === 'function') this.buildViewmodel(); }
  }
  restoreOwnLoadout() {
    const o = this.ownLoadout; if (!o) return false;
    const pk = this.pickedSlots || [false, false, false, false];
    let changed = false;
    const n = Math.max(3, (o.slots || []).length);
    for (let i = 0; i < n; i++) {
      if (!pk[i]) continue;
      pk[i] = false; changed = true;
      this.equipSlot(i, o.slots[i], o.atts[i], o.optics[i]);
    }
    if (changed) this.pickedSlots = [false, false, false, false];
    return changed;
  }
  setSlotAtts(i, atts) { this.equipSlot(i, this.slots[i], atts); }
  setSlotOptic(i, optic) { this.equipSlot(i, this.slots[i], this.slotAtts ? this.slotAtts[i] : [], optic); }
  applySlot(i) {
    this.slot = i; this.weapon = this.slots[i]; this.wdef = this.defForSlot(i) || WMAP[this.weapon];
    // 第 31 批：玩家 p.skin 与当前武器已装备皮肤保持同步（非默认主武器也能正确带皮肤进入战斗 / 切枪）
    if (!this.isBot && typeof G.equippedGunSkin === 'function') this.skin = G.equippedGunSkin(this.weapon) || null;
    const st = this.slotStates[i];
    this.mag = st.mag; this.res = st.res;
    this.reloading = false; this.reloadT = 0; this.semiLatch = false; this.shotsHeat = 0;
  }
  syncSlot() { const st = this.slotStates[this.slot]; st.mag = this.mag; st.res = this.res; }
  switchWeapon(target, force) {
    if (this.medT > 0 && !force) return;   // 注射治疗中禁止切枪
    if (this.switchT > 0 && !force) return;
    if (target === undefined) target = (this.slot + 1) % Math.max(1, (this.slots && this.slots.length) || 3);
    if (target === this.slot || this.pendingSlot === target) return;
    this.syncSlot();
    const _trSw = (G.weaponTrait ? G.weaponTrait(this.defForSlot(target)) : null);
    this.pendingSlot = target; this.switchT = 0.34 * ((_trSw && _trSw.id === 'quick') ? 0.75 : 1) * ((this.perks && this.perks.indexOf('sleight') >= 0) ? 0.65 : 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'quickaim')) ? 0.75 : 1) / clamp((this.mods && this.mods.swapSpeed) || 1, 0.5, 2.5);   // 第 43/59/104/111 批：速换特性 / 战术速拔 / 快速切枪强化 / 技能「快速瞄准」
    this.reloading = false; this.reloadT = 0;
    sfx('ui');
  }
  respawnFull(x, z, yaw) {
    this.restoreOwnLoadout();   // 第 43 批：复活时丢弃拾取武器，恢复自有主/副/近战配装
    this.slotStates.forEach((st, i) => { const d = this.defForSlot(i); st.mag = d.mag; st.res = Math.max(0, Math.round(d.res * ((this.mods && this.mods.ammo) || 1) * (G.skillAmmoMul ? G.skillAmmoMul(this) : 1))); });
    this.pendingSlot = -1; this.switchT = 0; this.applySlot(0);
    this.respawnAt(x, z, yaw);
    this.lethalCd = 0; this.tacCd = 0; this.kick = 0; this.recoilAccum = 0; this.shotsHeat = 0; this.scanCd = 0; this.scanT = 0;
    this._tacT = 0; this._tacCd = 0; this._tacSprinting = false; this._tacExhausted = false; this.uavT = 0; this.counterUavT = 0;
    this.path = null; this.repathT = 0; this.smartTarget = null;
  }
  /* 第 114 批：局外强化养成已删除，仅保留被动技能加成 */
  calcRawMods() {
    const m = G.baseMods();
    // 第 9 批：被动「军需官」—— 玩家主武器弹匣 +15%、备弹 +10%
    if (this.isPlayer && this.perks && this.perks.indexOf('armorer') >= 0) { m.mag += 0.15; m.ammo += 0.10; }
    // 第 59 批：新被动「壁垒 / 弹药补给」（玩家与其他角色同一计算）
    if (this.perks) {
      if (this.perks.indexOf('bastion') >= 0) m.hp += 20;
      if (this.perks.indexOf('supply') >= 0) { m.mag += 0.10; m.ammo += 0.30; }
    }
    return m;
  }
  recalcMods() {
    const raw = this.calcRawMods();
    const oldMax = this.maxHp || 100;
    // 第 113 批：删除旧机制后所有角色统一 100 生命（不再被局外生命 / 护甲 / 插件抬高）
    const baseHp = 100;
    this.mods = G.normalizeMods(raw);
    this.maxHp = baseHp;
    if (this.alive) { if (baseHp > oldMax) this.hp = Math.min(baseHp, this.hp + (baseHp - oldMax)); this.hp = Math.min(this.hp, baseHp); }
    this.applyModsToSlots();
  }
  applyModsToSlots() {
    if (!this.slotW || !this.magBase) return;
    const mul = (this.mods && this.mods.mag) || 1;
    const _n = (this.slotW && this.slotW.length) || 3;
    for (let i = 0; i < _n; i++) {
      const w = this.slotW[i]; if (!w || w.melee) continue;
      const base = this.magBase[i] || w.mag;
      const nm = Math.max(1, Math.round(base * mul));
      if (w.mag === nm) continue;
      const st = this.slotStates[i]; const wasFull = st.mag >= w.mag;
      this.slotW[i] = Object.assign({}, w, { mag: nm });
      st.mag = wasFull ? nm : Math.min(nm, Math.max(0, st.mag + Math.max(0, nm - w.mag)));
      if (this.slot === i) { this.wdef = this.slotW[i]; this.mag = Math.max(1, st.mag); st.mag = this.mag; }
    }
  }
  curSpreadDeg() {
    const w = this.wdef;
    if (w.melee) return 0;
    const ads = this.adsK;
    const autoK = this.isPlayer && this.autoBattle;
    const _mm = this.mods || {};
    let moveK = this.speedNow > 1 ? (autoK ? 1.2 : 1 + (this.perks.includes('marksman') ? 0.32 : 0.55) * (1 - ads * 0.62)) : 1;
    if (this.speedNow > 1) moveK *= 1 - (1 - (_mm.shootMove || 1)) * clamp((this.speedNow - 1) / 3.5, 0, 1);   // 第 104 批：移动射击散布削减
    let base = w.spread * moveK * (this.onGround ? 1 : 1.5) * (1 + Math.min(autoK ? 0.62 : 1.4, this.shotsHeat * 0.16 * (_mm.burstCtl || 1) * (1 - ads * 0.6)));
    const _hipBase = (_mm.hipSpread || 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'steadyshot')) ? 0.65 : 1);   // 第 111 批：技能「固定射击」腰射散布 -35%
    let k = lerp(_hipBase, w.ads * (_mm.adsSpread || 1) * (this.perks.includes('deadeye') ? 0.8 : 1), ads);
    if (this.perks && this.perks.includes('stabilizer')) k *= 0.92;   // 第 59 批：稳定器 —— 开镜散布 -8%
    // 第 25 批修复：狙击对决（sniper）不开镜时也保持竞技级精度 —— 准星对准胸口即可命中（开镜保持更稳），
    // 原腰射散布 1.2°~1.4° 在 20m 外半径 0.5m，瞄准胸口也会随机打空，被反馈为「开镜/不开镜都打不中」。
    if (this.isPlayer && this.game && this.game.mode === 'sniper') base *= lerp(0.1, 1, ads);
    // 第 73 批：大战场 / 装甲大图开镜后枪口更稳（100m 外不再因 0.52° 散布把子弹全飘出人体），腰射与近战图手感不变
    if (this.isPlayer && ads > 0.35 && this.game && (this.game.mode === 'war' || this.game.mode === 'armor')) {
      base *= lerp(1, 0.48, clamp((ads - 0.35) / 0.65, 0, 1));
    }
    const _trSt = (G.weaponTrait ? G.weaponTrait(w) : null);
    const _fl = (G.weaponFeel ? G.weaponFeel(w) : null);
    const _wadeK = (this._wading ? 1.34 : 1);   // 第 187 批：涉水射击更不稳
    return Math.max(0.02, base * k * (autoK ? 0.72 : 1) * _wadeK * this.stanceSpreadMul() * ((this.isPlayer && this.mods) ? this.mods.spread : 1) * ((_trSt && _trSt.id === 'steady') ? 0.78 : 1) * (_fl ? _fl.bloom : 1));
  }
  /* 尝试开火：返回是否成功射出一发 */
  tryFire() {
    if (!this.alive || this.game.playerLocked || this.medT > 0) return false;
    const w = this.wdef;
    if (this.switchT > 0 || this.reloading || this.fireCd > 0) return false;
    if (!w.auto && this.semiLatch) return false;
    this.semiLatch = true;
    if (w.melee) {
      this.fireCd = 0.5; this.swingT = 0.28;
      sfx('melee', { wid: this.weapon }); sfx('hit');
      this.game.playerMelee();
      return true;
    }
    if (this.mag <= 0) {
      sfx('empty');
      if (this.res > 0) this.startReload();
      this.fireCd = 0.2;
      return false;
    }
    if (w.rocket) {
      // 火箭筒：发射实体火箭弹（由 g4.playerRocket 处理方向 / 模型 / 爆炸）
      this.mag--;
      this.fireCd = (60 / w.rpm) / ((this.isPlayer && this.mods) ? this.mods.rpm : 1) * ((G.weaponTrait(w).id === 'rapid') ? (1 / 1.12) : 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'firerate')) ? 0.88 : 1);
      this.shotsHeat = Math.min(10, this.shotsHeat + 1); this.heatT = 0.35;
      sfx('rocket', { wid: this.weapon });
      // 第 25 批：先按准星方向发射火箭，再把后坐力加到下一发（原先后坐力提前叠加会让火箭上抬打空）
      this.game.playerRocket();
      this.kick += 0.05; this.kickYaw += rnd(-1, 1) * 0.02;
      if (this.mag <= 0 && this.res > 0) this.startReload();
      return true;
    }
    this.mag--;
    const _trF = G.weaponTrait(w);
    this.fireCd = (60 / w.rpm) / ((this.isPlayer && this.mods) ? this.mods.rpm : 1) * ((_trF.id === 'rapid') ? (1 / 1.12) : 1) * ((G.playerSkillOn && G.playerSkillOn(this, 'firerate')) ? 0.88 : 1);
    this.shotsHeat = Math.min(10, this.shotsHeat + 1); this.heatT = 0.35;
    const _flF = (G.weaponFeel ? G.weaponFeel(w) : null);
    const kk = (w.recoil || 1) * (this.adsK > 0.5 ? 0.82 : 1) * (this.perks.includes('marksman') ? 0.75 : 1) * (this.perks.includes('stabilizer') ? 0.82 : 1) * ((_trF.id === 'steady') ? 0.78 : 1) * (_flF ? _flF.kick : 1) * ((this.mods && this.mods.recoilCtl) || 1);
    sfx('gunshot', { wid: this.weapon });   // 第 39 批：每把武器独立枪声
    // 第 25 批修复：先以「当前准星方向」结算这一发子弹（playerShoot 读 p.kick / p.kickYaw），
    // 之后才叠加后坐力给下一发；原先先加后坐力导致每一发第一帧就上抬 ~0.77°，狙击枪远距离直接越过头部判空。
    this.game.playerShoot();
    this.kick += 0.011 * kk + 0.0025;
    this.kickYaw += rnd(-1, 1) * 0.0045 * kk * (_flF ? _flF.yaw : 1);
    this.recoilAccum += 0.011 * kk + 0.0025;
    if (this.mag <= 0 && this.res > 0) this.startReload();
    return true;
  }
  /* 投掷物 */
  throwGrenade(kind) {
    if (!this.alive || this.game.playerLocked || this.medT > 0 || this.swimming) return false;   // 第 190 批：游泳中无法投掷
    if (this.game.noSkills) { if (this.isPlayer && G.UI && G.UI.toast) G.UI.toast('该模式已禁用所有技能与投掷物'); return false; }
    const isLethal = kind === 'lethal';
    if (isLethal && this.lethalCd > 0) return false;
    if (!isLethal && this.tacCd > 0) return false;
    const def = isLethal ? (LETHALS.find(l => l.id === this.lethal) || LETHALS[0]) : (TACTICALS.find(l => l.id === this.tactical) || TACTICALS[0]);
    let _cdMul = this.mods ? (isLethal ? this.mods.lethalCd : this.mods.tacticalCd) : 1;
    if (this.perks && this.perks.indexOf('quickhand') >= 0) _cdMul *= 0.7;
    if (this.perks && this.perks.indexOf('demolitionist') >= 0) _cdMul *= 0.85;   // 第 59 批：爆破专家投掷物冷却 -15%
    if (G.playerSkillOn && G.playerSkillOn(this, 'thrower')) _cdMul *= 0.65;
    if (isLethal) this.lethalCd = def.cd * _cdMul; else this.tacCd = def.cd * _cdMul;
    this.game.spawnProjectile(def.id, isLethal);
    if (this.isPlayer) {
      if (G.voiceSay) G.voiceSay(6, isLethal ? 'nade' : 'tac');
      if (G.UI && G.UI.actionCard) G.UI.actionCard(this, isLethal ? '投掷物' : '战术装备', def.name || def.id);
    }
    sfx('ui');
    return true;
  }
  updateTimers(dt) {
    this.tickMed(dt);
    if (this.reloading) { this.reloadT -= dt; if (this.reloadT <= 0) this.finishReload(); }
    if (this.spawnProtect > 0) this.spawnProtect = Math.max(0, this.spawnProtect - dt);
    if (this.blindT > 0) this.blindT = Math.max(0, this.blindT - dt);
    if (this.slowT > 0) { this.slowT = Math.max(0, this.slowT - dt); if (this.slowT <= 0) this.slowMul = 1; }
    if (this.suppressT > 0) this.suppressT = Math.max(0, this.suppressT - dt);
    if (this.adrenalineT > 0) { this.adrenalineT = Math.max(0, this.adrenalineT - dt); if (this.alive && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 10 * dt); }
    if (this.fireCd > 0) this.fireCd -= dt;
    if (this.switchT > 0) {
      this.switchT -= dt;
      if (this.switchT <= 0 && this.pendingSlot >= 0) { this.applySlot(this.pendingSlot); this.pendingSlot = -1; }
    }
    if (this.lethalCd > 0) this.lethalCd = Math.max(0, this.lethalCd - dt);
    if (this.tacCd > 0) this.tacCd = Math.max(0, this.tacCd - dt);
    if (this.scanCd > 0) this.scanCd = Math.max(0, this.scanCd - dt);
    if (this.scanT > 0) this.scanT = Math.max(0, this.scanT - dt);
    if (this._tacCd > 0) { this._tacCd = Math.max(0, this._tacCd - dt); if (this._tacCd === 0) this._tacT = 0; }
    if (this.uavT > 0) this.uavT = Math.max(0, this.uavT - dt);
    if (this.counterUavT > 0) this.counterUavT = Math.max(0, this.counterUavT - dt);
    if (this.heatT > 0) { this.heatT -= dt; if (this.heatT <= 0) this.shotsHeat = Math.max(0, this.shotsHeat - 2); }
    if (this.swingT > 0) this.swingT -= dt;
    // 后坐恢复（第 20 批：只衰减视觉后坐，不再反向扣减 p.pitch —— 原逻辑会在停火瞬间把准星向下猛拽一截）
    if (this.game.time - this.lastFireT > 0.12 && this.recoilAccum > 0) {
      const rec = Math.min(this.recoilAccum, dt * (2.6 + this.recoilAccum * 6));
      this.recoilAccum = Math.max(0, this.recoilAccum - rec);
      this.kickYaw *= Math.pow(0.02, dt);
    }
    if (this.kick > 0) this.kick = Math.max(0, this.kick - dt * (Math.max(0.6, this.kick * 14)));
    if (this.slideT > 0) { this.slideT = Math.max(0, this.slideT - dt); if (this.slideT <= 0 && this.slideCd <= 0.2) this.slideCd = 1.5; }
    if (this.slideCd > 0) this.slideCd = Math.max(0, this.slideCd - dt);
    if (this.vaultCd > 0) this.vaultCd = Math.max(0, this.vaultCd - dt);   // 第 42 批：翻越冷却
  }
  /* 脱战回血 */
  regen(dt) {
    if (!this.alive) return;
    const g = this.game;
    const since = g.time - this.lastDamageT;
    const delay = Math.max(0.8, (this.perks.includes('vitality') ? 1.8 : (this.perks.includes('medic') ? 3.2 : 5)) + ((this.mods && this.mods.regenDelay) || 0));
    if (since > delay && this.hp < this.maxHp) {
      const extra = (this.mods && this.mods.regen) ? this.mods.regen : 0;
      this.hp = Math.min(this.maxHp, this.hp + ((this.perks.includes('medic') ? 15 : 9) + extra) * (this.perks.includes('vitality') ? 1.15 : 1) * dt);
    }
    if (this.mods && this.mods.lowHpRegen && this.hp <= this.maxHp * 0.4 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.mods.lowHpRegen * dt);   // 第 104 批：残血恢复强化
  }
}

// 第 55/113 批：人机复用玩家同一套属性修正逻辑（局外养成使用各自 metaLv；旧机制已删除）
Actor.prototype.calcRawMods = Player.prototype.calcRawMods;
Actor.prototype.recalcMods = Player.prototype.recalcMods;
Actor.prototype.applyModsToSlots = Player.prototype.applyModsToSlots;
