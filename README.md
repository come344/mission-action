# 使命行动 · 单文件横屏射击游戏

> 基于 Three.js 的程序化 3D 射击游戏，最终产物是**单个自包含 HTML 文件** `使命行动.html`，支持电脑端与手机横屏游玩。
>
> 当前基线：**v88（第 88 批）** · 35 张地图 · 13 种模式 · 线上应用 `app_17mdm67kryn`

## 🤖 给下一次接手的 AI

**先读 [`AGENTS.md`](AGENTS.md)，再读 [`docs/HANDOFF.md`](docs/HANDOFF.md)。** 本仓库专为 AI 连续迭代设计，交接信息以仓库文档为准：

| 文档 | 作用 |
| --- | --- |
| `AGENTS.md` | AI 接手顺序、不可破坏约束、每批标准工作流、回退规则 |
| `docs/HANDOFF.md` | **当前进度交接**：最新批次、线上版本、验证记录、已知问题、下一步 |
| `docs/ARCHITECTURE.md` | 源码模块职责、关键系统索引、改哪里怎么改、历史坑点 |
| `docs/TESTING.md` | 测试结构、单测/全量回归、偶发失败、如何为新批次写验收 |
| `docs/RELEASE.md` | 构建、检查、发布到豆包 HTML、失败降级与回滚 |
| `docs/RELEASES.md` | v81–v88 版本 / 字节数 / release_id 对照表 |
| `CHANGELOG.md` | 按批次的变更历史 |
| `docs/ARCHIVE.md` | 本地 `archive/` 说明（不纳入 Git） |

## 快速开始

环境要求：**Node.js ≥ 22**（测试用到内置 `WebSocket` / `fetch`）、**Python 3.9+**、**Chromium / Chrome**（自动化测试；默认探测常见路径，也可 `export CHROME_PATH=/path/to/chrome`）。

```bash
# 1. 静态检查（JS/Python/测试语法 + 禁止硬编码本机路径）
bash scripts/check.sh

# 2. 构建单文件 HTML → 仓库根 使命行动.html
bash scripts/build.sh

# 3. 冒烟验收（check + build + t139，双端约 2 分钟）
bash scripts/test_smoke.sh

# 4. 单跑一个相关回归（例如改动地图/出生点时）
bash scripts/test_one.sh t107_clip_fix.mjs

# 5. 全量回归（t102–t139 共 38 个文件，顺序执行约 35–50 分钟）
bash scripts/test_full.sh

# 6. 发布（需要已安装并登录 lark-cli；先看 docs/RELEASE.md）
bash scripts/deploy.sh --dry-run
bash scripts/deploy.sh
```

也可以使用 `npm run check` / `npm run build` / `npm run test:smoke` / `npm run test:full`（无第三方 npm 依赖，无需 `npm install`）。

## 目录结构

```text
.
├── AGENTS.md                  # AI 接手入口（必须遵守）
├── README.md
├── CHANGELOG.md
├── package.json               # 仅脚本别名，无依赖
├── 使命行动.html               # 构建产物（Git 忽略；运行 bash scripts/build.sh 生成）
├── src/                       # 全部源码（唯一需要手改的地方）
│   ├── 01_head.html           # <head> + 全部 CSS
│   ├── 02_ui.html             # 全部 DOM 结构（大厅/设置/弹窗/触屏按键）
│   ├── g1_data.js             # 静态数据：武器/配件/地图元数据/模式/名片/通行证/奖励
│   ├── g2_world.js            # 地图构建器、模式化布局、天空/云、建筑与碰撞
│   ├── g3_actors.js           # 角色模型、武器模型/音效、第一人称手臂、特效 FX
│   ├── g4_game.js             # Game 核心循环、模式规则、AI、载具、隐藏信号、战斗
│   ├── g5_ui.js               # UI 渲染、弹窗、匹配、部署、触屏/HUD、设置
│   ├── g6_account.js          # 本地账号、云端存档、mergeSaves、同步
│   ├── build.py               # 单文件拼接脚本（默认输出到仓库根）
│   ├── vendor/three.min.js    # Three.js r157（内联进产物）
│   └── tools/map_threeview.html # 地图三视图设计工具（非运行时）
├── tests/
│   ├── lib/cdp.mjs            # 极简 CDP 驱动（无第三方依赖）
│   ├── regression/            # 活跃回归测试 t102–t139（38 个文件）
│   ├── screenshots/           # 测试截图输出（Git 忽略，保留 .gitkeep）
│   └── logs/                  # 测试日志输出（Git 忽略，保留 .gitkeep）
├── scripts/                   # check / build / test_one / test_smoke / test_full / deploy
├── docs/                      # 交接、架构、测试、发布、版本表、归档说明
├── scripts/ci-github-workflow.yml # GitHub Actions CI 模板（授权 workflow scope 后复制到 .github/workflows/ci.yml 启用）
└── archive/                   # 本地归档：旧游戏、早期原型、历史探针/截图/日志（Git 忽略）
```

## Git 版本管理与回退

本仓库以 `main` 为主分支，**每批一个提交并打一个 tag**（如 `v88`），提交前必须保证 `scripts/check.sh`、`scripts/build.sh` 通过且对应专项测试通过。

```bash
git log --oneline --decorate -10     # 查看批次历史
git show v88 --stat                  # 查看 v88 改动范围
git checkout v88                     # 临时回到 v88（随后 bash scripts/build.sh 重建游戏）
git revert <坏提交>                  # 已推送历史后安全撤销某次提交
git remote add origin <your-repo-url>
git push -u origin main --tags       # 首次推送到 GitHub 时连同所有版本 tag 推送
```

**不要提交** `使命行动.html`、`archive/`、测试截图和日志——它们已在 `.gitignore` 中；源码 + tag 可以随时重建出完全一致的产物（v88 构建字节数 2,771,146）。完整回退/回滚发布流程见 `docs/RELEASE.md`。

## 本地归档说明

原工作区中的旧游戏（学园战姬/星野回响/晴岚之境/王者峡谷）、早期原型目录、历史探针脚本、旧截图与日志已整理进 `archive/`，**仅保留在本机、不进入 Git**，避免仓库膨胀；当前活跃项目只保留《使命行动》的源码、回归测试和文档。详见 `docs/ARCHIVE.md`。
