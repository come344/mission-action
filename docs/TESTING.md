# 测试与验收指南（v96）

## 1. 测试目录与分层

```text
tests/
├── lib/cdp.mjs          # 零依赖 CDP 驱动（Chromium + WebSocket；默认固定随机种子）
├── regression/          # v96 活跃套件 t153–t161（M2–M6 + M7.1 + M7.2 + M7.3）；t152 为 M1 历史四枪验收；t102–t151 为 v95 及更早历史回归（不再默认执行）
├── screenshots/         # 测试输出截图（Git 忽略；保留 .gitkeep）
└── logs/                # test_full/test_one/输出矩阵（Git 忽略；保留 .gitkeep）
server/cloud-sync.test.mjs   # 云后端 Node 内置测试（无需浏览器）
tests/tacz/tacz_core.test.mjs # TaCZ 解析/动画/CLI 合成包单测（无需外部资源，CI 执行）
scripts/balance_report.mjs   # 确定性平衡/地图体检脚本（非回归断言脚本）
```

- 测试统一从仓库根解析路径：`FILE = <repo>/使命行动.html`、`DIR = <repo>/tests/screenshots/`、`LOGDIR = <repo>/tests/logs/`；禁止硬编码本机绝对路径。
- **测试前先构建**：公开构建 `bash scripts/build.sh`；本地 31 枪完整版：
  `bash scripts/build_local.sh`（或 `npm run build:local`；默认 bundle `.tacz-cache/bundles/v96-m6.bundle.json` → `dist-local/mission-action-v96-m6.html`，校验 31 枪并输出 SHA-256；私有产物不入库、不公开托管，仅云电脑私有文件交付）
  （等价手工命令：`python3 src/build.py --tacz-bundle .tacz-cache/bundles/v96-m6.bundle.json --out dist-local/mission-action-v96-m6.html`）
  （bundle 只在本地 `.tacz-cache/`，受限 TaCZ 资源绝不入库/进公开构建）。
- 固定随机种子：`cdp.launch()` 默认在页面加载前注入 `Math.random = mulberry32(0x88C0FFEE)`（可用 `launch({ seed: 123 })` 指定，`seed:false` 关闭）并标记 `Navigator.prototype.webdriver === true`；`b.resetRandom(n)` 可重置序列。
- 浏览器：默认探测常见路径与 PATH（`CHROME_PATH` 可覆盖）；需要 Node ≥ 22；无头 Chromium 默认 SwiftShader，**不代表真实 GPU/真机性能**。
- 测试必须**串行**执行，禁止并行开多个浏览器；失败后检查是否有残留 `/usr/local/bin/chromium --headless=new` 进程。
- 聚合测试（t153–t157）支持 `COD_TACZ_TEST_HTML` 指向本地完整版；公开仓库/CI 无本地 bundle 时，自动跳过本地资源段并保留公开/静态断言（t156 在无本地 WebGPU 原型产物时跳过原型独立页断言、仍完整执行公开版/RenderCore 断言；t157 会明确打印 `SKIP`），不伪造本地通过。

## 2. 常用命令

```bash
npm install                                  # 首次（ESLint / three / esbuild devDependencies）
bash scripts/check.sh                        # 语法 + ESLint + 跨文件声明冲突 + 路径卫生
bash scripts/preflight.sh                    # AI 交接门禁（改 src/ 必须同步文档/版本/测试）
bash scripts/build.sh                        # 构建仓库根 使命行动.html（公开，零 TaCZ 资源）
bash scripts/test_one.sh t157_v96_m6.mjs     # 单跑（日志写入 tests/logs/t157_v96_m6.log）
bash scripts/test_smoke.sh                   # check + build + 公开/本地 smoke：t153–t161（本地有 M6 31 枪构建时自动复用）
bash scripts/test_full.sh                    # v96 全量验收：默认 t153–t161（可传文件名只跑指定项）
node --test server/cloud-sync.test.mjs       # 云后端自测
node --test tests/tacz/tacz_core.test.mjs    # TaCZ 解析/动画/CLI 合成包单测
node scripts/balance_report.mjs              # 平衡/地图体检（--no-match 跳过 30s 自动对局）
TEST_TIMEOUT=600 bash scripts/test_one.sh ...  # 慢机器放宽单测超时
```

- `scripts/test_smoke.sh` 默认 `t153_v96_m2.mjs t154_v96_m3.mjs t155_v96_m4.mjs t156_v96_m5.mjs t157_v96_m6.mjs t158_v96_m71.mjs t159_v96_m71_modes.mjs t160_v96_m72_pc_hints.mjs t161_v96_m73_lobby.mjs`；若存在 `dist-local/mission-action-v96-m6.html` 则自动 export `COD_TACZ_TEST_HTML` 统一使用 31 枪完整版；若本地有 `node_modules/three` 且存在 `.tacz-cache/bundles/v96-selected.bundle.json` 则构建 WebGPU 原型供 t156 验证；无本地原型产物时 t156 明确打印 `SKIP` 并只跑公开版与 RenderCore 断言（CI 友好，不误报失败也不伪造原型通过）。
- `scripts/test_full.sh` 不因单个失败中止，日志写入 `tests/logs/full_<时间>.log` 与 `.summary.txt`；失败退出码非 0。默认不再跑旧 t102–t151（它们断言 v95 的旧枪程序化/榜单/玩家聊天/公开无资源直接开战等已删除行为；v96 以 t153–t161 作为替代功能验收，不靠只删测试制造全绿）。t158 在缺少 `.tacz-cache/official/tacz_default_gun_b971bad7.jar` 时明确 SKIP 真实 JAR 浏览器段（保留静态/单测断言），t159 在缺少本地 31 枪完整版时明确 SKIP 本地 14 模式段（保留公开拦截断言）。t160 在缺少本地 31 枪完整版时明确 SKIP 桌面/手机真实开局段（保留公开静态断言）；t161 在缺少本地 31 枪完整版时明确 SKIP 本地完整版枪模预览段（保留公开静态与桌面/手机大厅/排行榜/合并改装断言）。本地存在 `dist-local/mission-action-v96-m6.html` 时自动 export `COD_TACZ_TEST_HTML` 统一复用；t153/t154/t155/t157/t160/t161 默认本地构建也统一指向该 M6 文件；公开/CI 无本地资源时自动 `SKIP` 本地段。
- t157 三轮反复进退段在 M7 已隔离随机首次贴图懒加载（临时固定 Bot 武器/配件/瞄具/枪皮与回大厅随机轮换，仅测退出释放与逐轮差分；探针确认共享 `TaczCore._texCache` 为会话级有界缓存，`geo=84` 稳定，不是泄漏）；逐枪段/随机 Bot/大厅随机行为不变。
- CI 的 `smoke` job 在无本地受限资源环境顺序运行 t153–t161 的公开/静态/跳过分支（t156 跳过原型独立页与原型产物断言，t158 跳过真实官方 JAR 段，t159 跳过本地 14 模式段，t160 跳过本地桌面/手机开局段，t161 跳过本地 31 枪枪模预览段，保留公开版/静态完整断言）；`check-and-build` 额外运行 `server/cloud-sync.test.mjs` 与 `tests/tacz/tacz_core.test.mjs`。

## 3. v96 活跃回归清单

| 测试文件 | 验收主题 |
| --- | --- |
| `t153_v96_m2.mjs` | M2：旧程序化枪模/旧枪声/旧别名剪枝；31 把白名单与精确映射；旧存档迁移；公开无资源严格拦截；本地 31 枪逐枪预览/TP 挂枪/FP 切换、8 枪系代表开火原始 OGG/战术+空仓换弹/近战、双端 0 报错（38 项） |
| `t154_v96_m3.mjs` | M3：虚拟榜单与玩家自由聊天删除；Bot 无线电/个人战绩中心（模式/武器/20 场/成就/最高 RP）；SAVE_VERSION=5 迁移；公开版桌面/手机离线网络仿真 0 请求；本地真实 TDM 与排位结算写账（40 项） |
| `t155_v96_m4.mjs` | M4：无账号/离线启动与 0 请求；本地档案默认与账号初始化延后非阻塞；本地备份码导出/覆盖导入/撤销/非法拒绝/刷新保留；账号加密备份码离线恢复；旧 ntfy 只读恢复（0 POST）；32→31 枪本地版开局/结算/持久化（27 项） |
| `t156_v96_m5.mjs` | M5：独立 WebGPU 原型（three r180 官方 `WebGPURenderer` + 真实 TaCZ m4a1 + Bot + 沙漠小镇片段）真实渲染/WebGL2 forceWebGL 对照/benchmark/截图、device lost 新画布恢复、失败回退、RenderCore 可选后端协议与公开设置状态（有本地原型时 36 项；无原型时公开静态/桌面/手机/RenderCore 项照跑，原型相关项打印 `SKIP`） |
| `t157_v96_m6.mjs` | M6：31 枪逐枪深验——资源/模型/贴图/动作清单/核心 OGG 解码、TP LOD+常用配件（≥1 真实可见、0 fallback）、FP draw→idle、26 枪 ADS clip + 5 手枪 ADS idle 兜底状态、玩家实射扣弹/火光/OGG、战术+空仓换弹 clip+事件音+回落、put_away、Bot setWeapon→fireAt 实射+第三人称 OGG、31 枪急速轮切与真实槽位切换、3 轮反复进退几何/贴图稳定、退出释放、双端 0 错误（35 项） |
| `t158_v96_m71.mjs` | M7.1：`_texCache` 有界/完整源键防碰撞/owner 安全释放/统计静态与单测；真实官方 TaCZ JAR 导入、重复导入、同页刷新恢复、干净进程恢复、清除与 GC 堆内存、真实资源四枪构建与 TDM 安全释放（18 项；无本地官方 JAR 时 SKIP 浏览器段） |
| `t159_v96_m71_modes.mjs` | M7.1：当前全部 14 模式轻量 Smoke —— 公开无资源版全拦截；本地 31 枪完整版逐模式初始化（玩家/Bot/队伍/武器池/模式状态/禁用标志/FP 视模）、2 帧推进、退出清理与贴图缓存有界保护（8 项；无本地 31 枪完整版时 SKIP 本地段） |
| `t160_v96_m72_pc_hints.mjs` | M7.2：电脑端游戏内取消操作提示 —— 静态断言移除开镜/收镜、双击 W 奔跑、长按 G 握雷等 toast；PC 视角/载具变焦/登车/载具 HUD/配装条/海克斯/连杀键位文案清理；本地 31 枪完整版桌面真实输入模拟（功能正常、0 toast、事件提示保留）与手机端触屏 ADS/提示保留（18 项；无本地 31 枪完整版时 SKIP 桌面/手机段） |
| `t161_v96_m73_lobby.mjs` | M7.3：大厅入口重排——主按钮区改为 快速作战 / 排位赛 / 训练场 / 排行榜 / 每日任务（删除配装、生存模式旧入口），右侧菜单前三位 角色 / 背包 / 枪械改装，且右侧不含排行榜/每日任务/枪皮；新增本地生涯排行榜（仅真实本地数据、无虚构档案）；枪械皮肤并入枪械改装第 7 分类（320 皮肤卡片/像素缩略图/筛选/随机/恢复原厂/写 S.skins 与 localStorage），背包皮肤按钮直达锁定枪械；本地 31 枪完整版皮肤分类保留 360° 模型预览（51 项；无本地 31 枪完整版时 SKIP 本地预览段） |
| `t152_v96_m1.mjs` | 历史 M1 四枪闭环验收（其四枪白名单/SAVE_VERSION=4 断言被后续里程碑取代，仅作历史参考，不纳入默认套件） |
| `t162_v96_m8_fp.mjs` | M8.0–M8.2：Viewmodel Debug 诊断（默认关闭/字段/覆盖层）、第一人称生命周期（死亡/观战/复活复用/重建）、移动抖动与迟滞（10 状态×30s + dt 防护）；按 `M8_SECTION=m80/m81/m82` 分段单跑（M8.0 3 项、M8.1 5 项、M8.2 9 项） |
| `t163_v96_m8_fixes.mjs` | M8.3–M8.6：Bedrock ZYX 旋转与真实网格校准（握把/瞄具/枪口/左握点/独立瞄具隐藏机瞄）、动态 muzzle 火光与消音器重定位、多瞄具 ADS 投影居中与行走稳定、程序化双手/前臂结构与换弹过渡（M8.3 3 项 + M8.4 3 项 + M8.5 4 项 + M8.6 3 项 = 13 项；无本地 31 枪完整版时仅跑静态断言） |

- 旧 t102–t151 保留在仓库作为 v95 行为与问题定位的历史参考；其断言依赖旧程序化枪械、已删除的虚拟榜单/玩家聊天或公开无资源直接开战，v96 不适用也不伪造通过。
- M6 逐枪证据矩阵 `tests/logs/v96_m6_matrix_{desktop,mobile}.json`、截图 `tests/screenshots/v96_m6_{desktop,mobile}.png` 均不入库；逐枪验收结论落在 `docs/TACZ_WEAPON_ROSTER.md` §5。

## 4. 资源与失败排查

- 本地 TaCZ bundle 只在 `.tacz-cache/bundles/`（gitignore）；公开构建/Release/线上不得包含任何 TaCZ OGG/模型/贴图。
- 若本地 WebGPU 原型构建需要 `three@0.180.0` 与 `esbuild`（`npm install` 已装为 devDependencies），并读取 `v96-selected.bundle.json` 的 m4a1 子集；原型输出 `dist-local/mission-action-webgpu-proto.html` 不入库。
- 失败时先看该测试日志并串行单跑复核；确认与本次改动相关则修复后提交，不能通过放宽/删除核心断言掩盖回归。若发现孤儿无头 Chromium 进程占用 GPU，先 `pkill -9 -f '/usr/local/bin/chromium --headless=new'` 再串行重跑。

## 5. 如何为新批次写验收测试

1. 命名：v96 当前最后一个为 `t163_v96_m8_fixes.mjs`，下一项从 `t164_*.mjs` 递增；新功能必须新增自己的双端断言，不能只复用既有专项。
2. 文件头统一路径头（`import { launch } from '../lib/cdp.mjs';` + `fileURLToPath` 解析根），禁止写绝对路径；断言函数 `chk(name, ok, info)`，结尾打印 `[名称] pass / total PASS` 并按 fail 退出。
3. 同时覆盖桌面 `1280×680` 与手机横屏 `844×390`（`launch({ mobile:true })`）；本地资源测试用 `COD_TACZ_TEST_HTML || path.join(ROOT,'dist-local',...)` 并在缺失时 `SKIP` 而不是 FAIL/伪造 PASS。
4. 等待用轮询（如 `for (let i=0;i<300;i++){ if(await ev(...)) break; await wait(100); }`），避免固定 sleep 在高负载下偶发；`ev` 返回结构化值，字符串取回请用 `J(await ev(\`JSON.stringify(...)\`))`，避免二次 JSON.parse。
5. 每个里程碑收尾：相关测试 → `bash scripts/build.sh` → 查 diff → 更新 `docs/V96_PROGRESS.md`、`docs/HANDOFF.md`、`CHANGELOG.md`、`docs/RELEASES.md`、`package.json` 版本 → `bash scripts/check.sh`/`preflight.sh` → commit/push。

## 6. 真实设备验证（云电脑无法替代）

自动化全部使用无头 Chromium + SwiftShader，不能替代真实硬件；最终实机项集中记录在 `docs/V96_REAL_DEVICE_CHECKLIST.md`，包含 Windows 桌面 + RTX 4080 的 WebGL/WebGPU 同场景对照、手机离线启动/枪械加载/发热与 30 分钟长时压力；未执行项必须如实标记待用户实机。
