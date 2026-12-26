# 测试与验收指南

## 1. 测试目录

```text
tests/
├── lib/cdp.mjs          # 零依赖 CDP 驱动（Chromium + WebSocket）
├── regression/          # 活跃回归测试 t102–t139（38 个 .mjs，按需新增）
├── screenshots/         # 测试输出截图（Git 忽略；保留 .gitkeep）
└── logs/                # test_full/test_one 输出日志（Git 忽略；保留 .gitkeep）
archive/test-scratch/    # 本地历史探针/旧测试/旧截图/旧日志（Git 忽略）
```

- 所有活跃测试自己解析仓库根：`FILE = <repo>/使命行动.html`、`DIR = <repo>/tests/screenshots/`，不再硬编码机器绝对路径。
- **测试前先构建**：`bash scripts/build.sh`（构建产物 Git 忽略；新克隆仓库必须先构建）。
- 浏览器：默认探测 `/usr/local/bin/chromium`、`/usr/bin/chromium`、`/usr/bin/google-chrome` 等；可用 `CHROME_PATH=/path/to/chrome` 指定。需要 Node ≥ 22。
- `cdp.mjs` 的 `shot()` 会自动创建父目录；截图统一输出 `tests/screenshots/`。

## 2. 常用命令

```bash
bash scripts/check.sh                         # 静态检查（JS/Python/测试语法 + 路径卫生）
bash scripts/build.sh                         # 构建仓库根 使命行动.html（可加 --out）
bash scripts/test_one.sh t139_batch88.mjs     # 单跑一个测试，日志写 tests/logs/
bash scripts/test_smoke.sh                    # check + build + t139（最快冒烟，约 2 分钟）
bash scripts/test_full.sh                     # 默认全量 t102–t139（顺序执行，约 35–50 分钟）
bash scripts/test_full.sh t139_batch88.mjs t137_batch86.mjs   # 只跑指定文件
TEST_TIMEOUT=600 bash scripts/test_one.sh ... # 机器较慢时放宽单测超时（默认 420s）
```

- `scripts/test_full.sh` 不会因单个测试失败中止，会汇总 PASS/FAIL 并把每个测试日志写入 `tests/logs/full_<时间>.log` 与 `.summary.txt`；有失败时退出码非 0。
- 建议不要并行跑多个浏览器测试：机器负载高时 `t123` / `t128` 更容易偶发失败。

## 3. 活跃回归清单（t102–t139）

> 这些测试覆盖第 51 批到第 88 批的持续验收：改到相关区域时至少跑对应测试；每批全量跑一遍。老批次测试中若数量断言（地图总数/模式数/阴天数/静态文案）因新批次过期，按新事实同步更新。

| 测试文件 | 验收主题（取自文件头注释） |
| --- | --- |
| `t102_board_text.mjs` | 第 51 批验收：游戏内战况「延迟」说明文字已删除（不暴露动态数值机制），延迟列与实时刷新仍正常（桌面 + 手机横屏） |
| `t103_quit_end_rank.mjs` | 第 53 批验收：退出战斗文案 / 游戏内胜负平横幅（HUD 上显示后再切结算）/ 排位段位与玩家等级分离（大厅 + 游戏内 HUD + 结算 + 晋级反馈） |
| `t104_again_random.mjs` | 第 54 批验收：结算「再来一局」不再重玩当前地图 —— 普通模式保留模式并随机一张不同地图；排位重新进入随机匹配（避开刚才地图） |
| `t105_sprint_smart.mjs` | 第 55 批验收：① 冲刺两套交替动作（单手举枪 / 双手拿枪，第一人称 + 第三人称 + 人机） |
| `t106_gunsmith_scope.mjs` | 第 56 批验收：① 高倍镜模型合理化（真实镜筒/物镜/目镜/调节塔/双镜环） |
| `t107_clip_fix.mjs` | 第 57 批验收：人物各种穿模墙修复 —— |
| `t108_home_avoid.mjs` | 第 58 批验收：自动战斗 / 人机不再无脑冲进敌方出生基地 —— |
| `t109_batch59.mjs` | 第 59 批验收：枪械改装 360° 模型预览 / 无上限聊天词库 / 450 把新枪 / 10 投掷物 / 10 被动 / 60 改装件 / 250 角色 / 生存模式全面重构 |
| `t110_batch60.mjs` | 第 60 批验收：击杀图标/COD16分数跳动+设置开关 / 手机前推冲刺 / 触屏按键自定义布局 / 328 武器中英文·模型·音效·手感全差异 / 生存随机波数与通关结算 |
| `t111_batch61.mjs` | 第 61 批验收：阵亡中下方敌人名片 · 排位段位名片回归 + 设置开关 · 冲刺动作（单手 75° / 双手恢复原动作） |
| `t112_batch62.mjs` | 第 62 批验收：① 机械瞄准（机瞄）开镜不显示任何准星；② 去掉同名武器，同一基础型号最多保留 2 把 |
| `t113_batch63.mjs` | 第 63 批验收：枪械改装「配件」全部改为横向预览（槽位单行横向条 + 卡片内名称/说明横向排布 + 可拖动/滑动/箭头/Shift 滚轮），枪械模型预览板块保持不变 |
| `t114_batch64.mjs` | 第 64 批验收：人机随机强化养成 v2 |
| `t115_batch65.mjs` | 第 65 批验收：大厅每月签到（31 天奖励各不相同） |
| `t116_batch66.mjs` | 第 66 批验收：体验与画质综合升级（10 项：音频空间化 / 8x 各向异性 / 基础光影 / FXAA / 手机 HUD 自定义+简化 / 音效区分度 / 敌方三点 LED / 消… |
| `t117_board_surv.mjs` | 第 67 批验收：生存模式战况只显示玩家与队友，不显示敌方名字；其他模式记分板保持完整 |
| `t118_batch68.mjs` | 第 68 批验收：① 夜晚地图太阳换月亮（天空/天象/灯光/镜头耀斑联动）② 五档可调画质（阴影/后处理/光效/星空逐级增强） |
| `t119_batch69.mjs` | 第 69 批验收：手机端降温省电（省电模式默认开启：60 帧上限 / 渲染精度 1.0× / 精简后处理 / 镜头画布降采样+静止不重绘 / 大厅 3D 30 帧 / 切后台暂停） |
| `t120_batch70.mjs` | 第 70 批验收：设置新增「还原默认值」+ 按手机 CPU / 内存 / GPU 分级推荐默认配置，桌面端恢复原默认且不影响存档与账号 |
| `t121_batch71.mjs` | 第 71 批验收：手机端移动中无法开镜（多指触屏下按钮只绑 click 的根因）+ 同类触屏输入隐患一并修复 |
| `t122_batch72.mjs` | 第 72 批验收：生存模式「天际大都会」天空出现白色闪烁线条 —— 根因定位与修复 |
| `t123_batch73.mjs` | 第 73 批验收： |
| `t124_batch74.mjs` | 第 74 批验收： |
| `t125_batch75.mjs` | 第 75 批验收： |
| `t126_batch76.mjs` | 第 76 批验收： |
| `t127_batch77.mjs` | 第 77 批验收： |
| `t128_batch78.mjs` | 第 78 批验收： |
| `t129_batch79.mjs` | 第 79 批验收： |
| `t130_batch80.mjs` | 第 80 批验收： |
| `t131_skycheck.mjs` | 第 80 批补充：直接导出 pixelSky 展开纹理（晴天机场/沙漠/阴天装甲），检查渐变、太阳、云形、剪影。 |
| `t132_batch81.mjs` | 第 81 批验收： |
| `t133_batch82.mjs` | 第 82 批验收： |
| `t134_batch83.mjs` | 第 83 批验收： |
| `t135_batch84.mjs` | 第 84 批验收： |
| `t136_batch85.mjs` | 第 85 批验收： |
| `t137_batch86.mjs` | 第 86 批验收： |
| `t138_batch87.mjs` | 第 87 批验收： |
| `t139_batch88.mjs` | 第 88 批验收： |

## 4. 已知偶发失败与处理

| 测试 | 偶发现象 | 处理 |
| --- | --- | --- |
| `t123_batch73.mjs` | 120m 精确命中 / 远距伤害断言失败（1–3 项），高负载或随机弹道时出现；单独跑通常 35/0 | 读日志；确认不是新改动影响后，`bash scripts/test_one.sh t123_batch73.mjs` 单跑复核 |
| `t128_batch78.mjs` | 手机 LOD 低模最暗材质亮度阈值（随机 outfit 取到偏暗色） | `bash scripts/test_one.sh t128_batch78.mjs` 单跑复核（通常 50/0） |
| `t105_sprint_smart.mjs` / `t121_batch71.mjs` / `t127_batch77.mjs` | 历史偶发（随机近战补刀 / 右键开镜临界 / 光圈消失时序） | 先单跑复核；若稳定复现再修 |

**原则**：偶发失败先看实际失败项是否与本次改动相关；不相关且单跑通过，记录到 HANDOFF 的“偶发项单跑通过”。若新改动导致稳定失败，必须修复后再提交。不要通过放宽断言来掩盖真实回归。

## 5. 如何为新批次写验收测试

1. 命名：沿用递增编号，当前最后是 `t139_batch88.mjs`，下一批第 89 批用 `tests/regression/t140_batch89.mjs`。
2. 文件头统一路径头（复制即可，禁止写绝对路径）：

```js
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
```

3. 双端循环模板：`for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }])`，`launch({width:cfg.w,height:cfg.h,mobile:cfg.m})` → `b.nav(url)` → 等 `G.Game && G.UI && G.UI.screen === 'menu'` → 断言。
4. 页面内下战斗快捷方式：

```js
const g = G.Game;
g.startBattle({ mode:'tdm', mapId:'desert', diff:1, ranked:false, training:false });
g.frozenAI = true; g.subState = 'playing'; g.countdown = 0;
g.playerLocked = false; g.paused = false;
```

5. 常用断言入口：
   - 元数据/数据：`G.MAPS`、`G.STD_MAPS`、`G.ARMOR_MAPS`、`G.WAR_MAPS`、`G.MODES`、`G.MODE_WEAPON`、`G.NO_SKILL_MODES`/`G.skillsOff`、`G.HIDDEN_CARDS`、`G.PUBLIC_CARDS`、`G.CARDS`、`G.defaultSave()`。
   - 地图构建：`G.buildMap(id)`（大战场加宽用 `G.Game.getMap(id,true)` 或 `G.buildMap(id,true)`）；检查 `colliders` 无 NaN、`G.collideStep(map,x,z,0.46,x,z)` 净空、`spawns` 不越界、`vehPads`、`destructibles`。
   - 战斗：`g.onKill(killer,victim,{...})` 计分、`g.applyGunDrop(p,d,manual)`、`g.updateBattle(dt)`、`g.updateWorldFx(dt)`、`g.hiddenCache` / `g.updateHiddenCache(dt)` 触发隐藏奖励。
   - UI：`document.querySelector('#modalTitle')` / `#modalBody`、`G.UI.openHidden()`、`G.UI.openCards()`、`G.UI.refreshMenu()`；弹窗关闭用 `G.UI.closeModal()` 或点击底部按钮。
   - 音频抓包：临时 patch `window.sfx`（记得恢复）。
6. 断言与输出：沿用 `chk(name, ok, info)` 风格，打印 `PASS/FAIL`，末尾输出 `X 通过 / Y 失败`，有失败 `process.exitCode = 1`；断言信息尽量带数据便于下一位 AI 诊断。
7. 源码静态断言：`fs.readFileSync(FILE,'utf8')` 后可 `chk('源码：...', /正则/.test(HTML))`；注意模板字符串里嵌套正则的 `/` 转义容易出错，必要时用 `.includes()`。
8. 写完先 `bash scripts/check.sh` → `bash scripts/build.sh` → `bash scripts/test_one.sh tNNN_batchXX.mjs`；再按影响面跑旧测试；提交前跑全量。

## 6. 验收范围检查清单（每批提交前）

- [ ] `bash scripts/check.sh` 通过（语法 + 无硬编码绝对路径）
- [ ] `bash scripts/build.sh` 成功，记录产物字节数与 sha256
- [ ] 新批次专项双端全部通过
- [ ] 受影响的旧测试（尤其 t107/t108/t123/t137/t138/t139 等数量/地图/模式/隐藏奖励断言）通过
- [ ] 全量 `t102–tNNN` 跑完，失败项已定位或确认偶发并单跑通过
- [ ] 桌面与手机截图确认无遮挡/按钮冲突（截图在 `tests/screenshots/`，无需提交）
- [ ] 更新 `docs/HANDOFF.md`、`docs/RELEASES.md`、`CHANGELOG.md`、`package.json` version
- [ ] `git status` 只包含预期源码/测试/文档；`archive/`、`使命行动.html`、截图日志均未暂存
- [ ] commit + 注解 tag `vNN`
