# 使命行动 · 单文件横屏射击游戏

> 基于 Three.js 的程序化 3D 射击游戏，最终产物是**单个自包含 HTML 文件** `使命行动.html`，支持电脑端与手机横屏游玩。
>
> 当前基线：**v95（第 95 批：渲染架构与 TaCZ 资源基础统一升级；WebGL2 主后端、官方 42 模型精确映射、真实第三方本地验收、双端回归 49/49、资源泄漏修复）** · 35 张地图 · 14 种模式 · 线上 release `7723849756849736921`（finished）· 线上应用 `app_17mdm67kryn`

## 🤖 给下一次接手的 AI

**先读 [`AGENTS.md`](AGENTS.md)，再读 [`docs/HANDOFF.md`](docs/HANDOFF.md)。** 本仓库专为 AI 连续迭代设计，交接信息以仓库文档为准：

| 文档 | 作用 |
| --- | --- |
| `AGENTS.md` | AI 接手顺序、不可破坏约束、每批标准工作流、回退规则 |
| `docs/HANDOFF.md` | **当前进度交接**：最新批次、线上版本、验证记录、已知问题、下一步 |
| `docs/ARCHITECTURE.md` | 源码模块职责、构建清单、关键系统索引、改哪里怎么改、历史坑点 |
| `docs/TESTING.md` | 测试结构、smoke/full 分层、固定随机种子、偶发失败、如何写验收 |
| `docs/RELEASE.md` | 构建、检查、发布豆包 HTML、云存档后端部署、GitHub Release、回滚 |
| `docs/RELEASES.md` | v81–当前版本 / 字节数 / release_id 对照表 |
| `server/README.md` | 持久化云存档后端（零依赖 Node / Docker）部署与 API |
| `CHANGELOG.md` | 按批次的变更历史 |
| `docs/ARCHIVE.md` | 本地 `archive/` 说明（不纳入 Git） |

## 快速开始

环境要求：**Node.js ≥ 22**（测试用到内置 `WebSocket` / `fetch`）、**Python 3.9+**、**Chromium / Chrome**（自动化测试；默认探测常见路径，也可 `export CHROME_PATH=/path/to/chrome`）。

```bash
npm install                              # 安装 ESLint 开发依赖（唯一依赖，无运行时 npm 依赖）

bash scripts/check.sh                    # 静态检查：JS/Python/测试语法 + ESLint + 跨文件声明冲突 + 无硬编码路径
bash scripts/build.sh                    # 构建单文件 HTML → 仓库根 使命行动.html

bash scripts/test_one.sh t143_batch92.mjs   # 单跑新批次专项（双端）
bash scripts/test_smoke.sh               # 冒烟：check+build+ t143/t142/t141/t140/t139/t107/t137（约 10–13 分钟）
bash scripts/test_full.sh                # 全量回归 t102–t150（约 45–75 分钟，顺序执行）
bash scripts/preflight.sh                # AI 交接门禁：改 src/ 时必须同步交接文档/版本/测试

node --test server/cloud-sync.test.mjs   # 云存档后端单元/接口自测
node scripts/balance_report.mjs          # 确定性平衡/地图体检报告（写入 tests/logs/）
node scripts/balance_report.mjs --no-match
```

也可以使用 `npm run check` / `npm run build` / `npm run test:smoke` / `npm run test:full` / `npm run lint` / `npm run preflight` / `npm run test:server` / `npm run balance`。

### 本地 TaCZ 枪械资源（第三方资源不入公开仓库）

TaCZ 官方默认包资源为 CC BY-NC-ND 4.0，**不提交、不内嵌到公开构建/线上发布**。需要本地体验真实模型/动画/音效时：

**当前 v96 31 枪私有本地完整版（推荐）**：在已准备本地 bundle 的云电脑/开发机执行

```bash
bash scripts/build_local.sh            # 默认 .tacz-cache/bundles/v96-m6.bundle.json -> dist-local/mission-action-v96-m6.html
# 等价 npm run build:local；脚本会校验产物内嵌恰好 31 枪并打印字节数/SHA-256
```

产物仅保存在本机 `dist-local/`（gitignore），**不要上传公开托管、GitHub Release 或线上**；通过云电脑的私有文件能力交付给用户。以下为旧版/通用本地 bundle 构建说明（保留作参考）：

```bash
# 1) 将 TaCZ 1.20.1 官方源缓存到本机（例如 ~/.cache/tacz/TACZ，已 gitignore 的 .tacz-cache/ 亦可）
# 2) 生成离线 bundle（仅本机）
node tools/tacz/build-bundle.mjs --pack <TACZ>/src/main/resources/assets/tacz/custom/tacz_default_gun \
  --defaults <TACZ>/src/main/resources/assets/tacz/animations \
  --guns m4a1,ak47,glock_17,ai_awp --out .tacz-cache/bundles/multi4.bundle.json
# 3) 构建本地带资源版本（输出到 dist-local/，不入库）
python3 src/build.py --out dist-local/tacz-acceptance.html --tacz-bundle .tacz-cache/bundles/multi4.bundle.json
# 4) 跑四枪专项（桌面+手机；无本地 bundle 时自动跳过真资源段，仅测公开回退与合成 ZIP 导入）
node tests/regression/t144_batch93.mjs
node --test tests/tacz/tacz_core.test.mjs

# 5) 可选：生成并验收当前 76 配置 / 42 官方模型整包
node tools/tacz/build-bundle.mjs --pack <TACZ>/src/main/resources/assets/tacz/custom/tacz_default_gun \
  --defaults <TACZ>/src/main/resources/assets/tacz/animations --guns all --out .tacz-cache/bundles/all-mapped.bundle.json
python3 src/build.py --out dist-local/tacz-all-mapped.html --tacz-bundle .tacz-cache/bundles/all-mapped.bundle.json
node tests/regression/t146_tacz_expansion.mjs
node tests/regression/t148_tacz_stress.mjs   # 快速切枪/并发音频/后台与 WebGL 恢复/反复进退
node tools/tacz/render-matrix.mjs           # 从 t146 实测 JSON 重建 42 枪 Markdown 矩阵

# 6) 可选：真实第三方 JAR/ZIP 验收（ARR，仅本地；需先准备对应文件）
# .tacz-cache/third-party/lradd-1.20.1-0.3.0.jar
# .tacz-cache/third-party/mw19_guns_addon_v200.zip（Modern Warfare v2.0.0 / File ID 6505302）
node tests/regression/t147_lradd_import.mjs
node tests/regression/t149_modern_warfare_import.mjs

# 7) 可选：v94 → v95 同环境大战场性能对照（基线 HTML 仅本机）
mkdir -p .tacz-cache/v94-baseline-src
git archive v94 | tar -x -C .tacz-cache/v94-baseline-src
(cd .tacz-cache/v94-baseline-src && python3 src/build.py --out ../../dist-local/v94-baseline.html)
node tests/regression/t150_render_perf_comparison.mjs
```

运行游戏后可在「设置 → 🔫 TaCZ 枪械资源」直接导入本地枪包 ZIP/JAR（仅保存在本机浏览器内存）。支持同一包内多个 namespace；引用其他包的音效/动画时，只有对应资源已经加载才会复用并记录依赖。glTF 动画、Lua、复杂 Molang、粒子时间轴与瞄镜折射的边界见兼容矩阵。详细设计/兼容矩阵/未完成项见 `docs/TECHNICAL_DECISIONS.md`、`docs/TA_CZ_COMPAT_MATRIX.md`、`docs/TASK_STATUS.md`。

## 云存档后端

客户端默认仍兼容旧版公共 ntfy 中转，但**正式云存档**使用 [`server/cloud-sync.mjs`](server/cloud-sync.mjs)（零依赖 Node 22，Dockerfile 已就绪）：

```bash
# 本地运行（默认 8787 / DATA_DIR=./server/data）
npm run server

# 构建时把持久化后端地址写入 meta cod-cloud-api
bash scripts/build.sh --cloud-api https://your-cloud.example.com

# 或 Docker
docker build -t mission-action-cloud . && docker run -d -p 8787:8787 -v mission_cloud_data:/data mission-action-cloud
```

服务端只保存客户端 **AES-GCM 加密后的密文记录**，不会接触明文密码/明文存档；未配置 `--cloud-api` 时会回退到旧版公共中转（标记为「旧版公共中转」，可能限流/过期）。详见 `server/README.md`。

## 目录结构

```text
.
├── AGENTS.md                  # AI 接手入口（必须遵守）
├── README.md
├── CHANGELOG.md
├── package.json               # 脚本别名 + ESLint devDependencies（无运行时依赖）
├── Dockerfile                 # 云存档后端容器
├── 使命行动.html               # 构建产物（Git 忽略；bash scripts/build.sh 生成）
├── src/                       # 全部游戏源码（唯一需要手改的地方）
│   ├── build.py               # 按 build.manifest.json 分组拼接单文件
│   ├── build.manifest.json    # 构建清单（组顺序 = 加载顺序；拆分后的碎片同组共享 <script>）
│   ├── 01_head.html / 02_ui.html
│   ├── g1_data.js
│   ├── g2_world.js            # 地图 + buildMap + validateMapConnectivity
│   ├── g3_actors.js
│   ├── g4_setup.js / g4_game.js / g4_vehicles.js / g4_util.js
│   ├── g6_account.js          # 账号/云同步/mergeSaves/持久化后端适配
│   ├── g5_defs.js / g5_ui.js / g5_art.js / g5_boot.js
│   ├── vendor/three.min.js    # Three.js r157（内联进产物）
│   └── tools/map_threeview.html
├── server/                    # 持久化云存档后端 + 测试 + 部署说明
├── tests/
│   ├── lib/cdp.mjs            # 零依赖 CDP 驱动（固定随机种子、截图目录自动创建）
│   ├── regression/            # 活跃回归测试 t102–t150（49 个文件）
│   ├── screenshots/           # 测试截图输出（Git 忽略）
│   └── logs/                  # 测试/平衡报告输出（Git 忽略）
├── scripts/                   # check / preflight / build / test_one / test_smoke / test_full / deploy / balance_report / release_github
├── docs/                      # 交接、架构、测试、发布、版本表、归档说明
├── eslint.config.mjs          # 高价值正确性规则（no-redeclare/no-undef/no-dupe-keys/...）
├── .github/workflows/ci.yml   # GitHub Actions：静态检查/门禁/构建/后端自测 + Chromium 冒烟回归
└── archive/                   # 本地归档：旧游戏、早期原型、历史探针/截图/日志（Git 忽略）
```

## Git 版本管理与回退

本仓库以 `main` 为主分支，**每批一个提交并打一个 tag**（如 `v89`），提交前必须通过 `scripts/preflight.sh`、`scripts/check.sh`、`scripts/build.sh` 与对应专项/冒烟测试。

```bash
git log --oneline --decorate -10     # 查看批次历史
git show v89 --stat                  # 查看 v89 改动范围
git checkout v88                     # 临时回到任意历史版本（随后 bash scripts/build.sh 重建游戏）
git revert <坏提交>                  # 已推送历史后安全撤销某次提交
git push origin main --tags
```

**不要提交** `使命行动.html`、`archive/`、`tests/screenshots/`、`tests/logs/`、`node_modules/`——均已在 `.gitignore`。GitHub Releases 可附加构建产物：`bash scripts/release_github.sh v89 "使命行动 v89"`。

## 本地归档说明

原工作区中的旧游戏、早期原型、历史探针/截图/日志已整理进 `archive/`，**仅保留在本机、不进入 Git**；当前活跃项目只保留《使命行动》的源码、回归测试和文档。详见 `docs/ARCHIVE.md`。
