#!/usr/bin/env node
/* 由 t146 的逐枪实测 JSON 生成可读兼容矩阵；不重新解释或虚构测试结果。 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = n => JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', n), 'utf8'));
const desktop = read('TACZ_DESKTOP_MATRIX.json');
const mobile = read('TACZ_MOBILE_MATRIX.json');
const mb = new Map(mobile.rows.map(r => [r.id, r]));
const ok = v => v === true ? '✓' : '—';
const lines = [];
lines.push('# TaCZ 官方默认包逐枪兼容矩阵', '');
lines.push('> 本文件由 `node tools/tacz/render-matrix.mjs` 根据 t146 的实际浏览器验收 JSON 生成。');
lines.push('> 官方仓库 commit：`b971bad7ea7d61c7b9b2b8d3a5ab28b058e9eb2a`；资源只在本机使用，不进入公开仓库或公开 HTML。', '');
lines.push('## 实测汇总', '');
lines.push(`- 当前真实武器库精确映射：**76 个游戏配置 → ${desktop.rows.length} 把不同官方模型**；同族变体共享对应型号，不用错误枪型凑数。`);
lines.push(`- 桌面 ${desktop.viewport.join('×')}：${desktop.rows.filter(r => r.meta && r.fp && r.tp && r.muzzle && r.lod && r.decoded && r.texture).length}/${desktop.rows.length} 的元数据、贴图、第一/第三人称、muzzle、LOD 与原始 shoot 解码通过。`);
lines.push(`- 手机模拟 ${mobile.viewport.join('×')}：${mobile.rows.filter(r => r.meta && r.fp && r.tp && r.muzzle && r.lod && r.decoded && r.texture).length}/${mobile.rows.length} 同项通过。`);
lines.push(`- 每端额外实际播放前 8 把枪：桌面 ${desktop.rows.filter(r => r.played).length}/8，手机 ${mobile.rows.filter(r => r.played).length}/8；六槽配件、xmag 动画、H 检视、消音音源、PCM LRU 与退出释放由 t146 专项断言覆盖。`);
lines.push(`- 矩阵时间：桌面 ${desktop.generatedAt}；手机 ${mobile.generatedAt}。`, '');
lines.push('## 逐枪结果', '');
lines.push('| 官方 id | 代表游戏配置 | 骨骼 | 三角形 | clips | 桌面 FP/TP/解码 | 手机 FP/TP/解码 |');
lines.push('| --- | --- | ---: | ---: | ---: | :---: | :---: |');
for (const r of desktop.rows) {
  const m = mb.get(r.id) || {};
  lines.push(`| \`${r.id}\` | \`${r.game}\` | ${r.bones} | ${r.tris} | ${r.clips} | ${ok(r.fp)}/${ok(r.tp)}/${ok(r.decoded)} | ${ok(m.fp)}/${ok(m.tp)}/${ok(m.decoded)} |`);
}
lines.push('', '完整逐枪原始数据见 `TACZ_DESKTOP_MATRIX.json` 与 `TACZ_MOBILE_MATRIX.json`；真实第三方 LesRaisins JAR 与 Modern Warfare ZIP 分别见 `TACZ_LRADD_IMPORT.json`、`TACZ_MW_IMPORT.json`，官方与第三方、独立与组合环境不可混为同一兼容率。', '');
lines.push('## 明确边界', '');
lines.push('- 不执行 TaCZ Lua；复杂 Molang 与粒子时间轴不完整；glTF 动画暂不支持并列入缺失清单。');
lines.push('- 瞄镜折射未实现；ACOG 分划辅助网格不进入普通腰射外观。长/重枪管仍为本游戏参数化 proxy，不冒充官方独立 barrel 资源。');
lines.push('- 第三人称使用现有角色姿态与 TaCZ LOD，不是完整 TaCZ 第三人称动画体系；法线/高光贴图未接入 Lambert 主材质。');
lines.push('- 当前为 Linux headless Chromium + SwiftShader，不代表真实硬件 GPU、手机发热、续航或真机帧率。');
fs.writeFileSync(path.join(ROOT, 'docs', 'TA_CZ_COMPAT_MATRIX.md'), lines.join('\n') + '\n');
console.log(`[matrix] ${desktop.rows.length} guns; desktop/mobile reports merged`);
