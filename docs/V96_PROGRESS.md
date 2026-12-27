# V96 进度（单会话持续更新）

- **Base commit**: `b9cafdb`（origin/main，含第 96 批「战地 V 骷髅」`2091c7d`；旧 `v96` tag 已被第 96 批占用，不移动）
- **Current branch**: `feature/v96-core-modernization`
- **Current milestone**: M3 ✅ 完成 — 单机化剪枝（虚拟榜单/玩家自由聊天移除）+ 个人战绩中心 + 本地化 + 离线启动验证
- **Current commit**: M3 提交见 `git log -1`（M0 `163ce75`；M1 `6891306`；M2 见 `git log --oneline`）
- **Last completed step（M3）**：
  - **虚拟真人榜单彻底删除**：`src/g1_data.js` 删除 `getWeeklyBoard/getTierBoard/getRandomKillBoard/getBotProfile/getBotProfiles/_boardBotName/_profileForBot/BOT_LANG_NAMES/RB_METRICS` 约 17.6KB 榜单与人机档案生成器；`defaultSave` 去掉 `board`，`syncWeek` 不再生成排名（仅保留周击杀/抽奖重置）；`migrateM3` 无条件删除旧档 `board/virtualBoard/hiddenFound/hiddenLog`，`SAVE_VERSION` 升至 **5**（迁移 4：v4→v5，幂等）。`02_ui.html` 移除 `#lobbyBoard/btnLobbyBoard/btnBoards` 及全部榜单/人机档案交互；`g5_ui.js` 删除 `renderLobbyBoard/lbCardHtml/openBoards/openLeaderboard/openBotProfile` 及其事件。
  - **玩家自由聊天输入删除**：`02_ui.html` 删除 `#chatBar/#btnChatTeam/#btnChatAll/#chatInputBar/#chatInput/#chatSendBtn/#chatCancelBtn`；`01_head.html` 删除对应 CSS；`g5_ui.js` 删除 `openChatInput/closeChatInput/sendChatInput` 与触屏绑定；`g5_defs.js` 删除 `chatBar` 自定义布局项并简化布局代码；`g4_game.js` 删除 `playerSendChat`、`_pChatT`、KeyJ/KeyK、`chatTyping` 卡控与回复玩家分支。**保留**只读 `#botChat`、`chatPush`、`botEvent`、`scheduleReply`（自主 Bot 对话/提示）、`updateChat`、`buildPlayerMention`（行为反馈）、Bot 队列/无线电。
  - **个人战绩中心（openProfile 重写）**：本地展示 6 项核心 KPI（总击杀/胜场/胜率/K/D/历史最高 RP/最长连杀）、最佳单局与单局最高得分、**各模式统计表**、**全部武器击杀**、**最近 20 场本地对局**（可回放）、30 项个人成就、更多本地统计（爆头率/命中率/军衔/赛季/抽奖等）；无任何虚构排名/人机档案入口。
  - **本地统计扩展**：`defaultSave` 新增 `peakRp`、`bestScore`、`stats.modeStats`、`stats.bestMatch`；`history` 容量 8 → **20**（读档/写档/结算三处同步）；`endMatch` 写入各模式场次/胜场/击杀/阵亡/得分，更新最佳单局（按击杀再按得分）、单局最高得分、历史最高 RP（独立于赛季软重置）；旧档 `modePlays` 回填 `modeStats.matches`，历史 `weaponKills` / `rp` / `history` 全部保留。
  - **本地化文案**：`快速匹配`→`快速作战`（按钮/部署标题/指引/通行证经验文案）；`多人对战`→`Bot PvP 对战`；`重新随机匹配`→`重新生成阵容 / 开始新对局`；排位浮层改为 `排位赛 · 本地 BOT 模拟排位`、`正在生成 Bot 阵容…`、`非联网对战`、`取消排位`、`已取消本地排位`、`Bot 阵容已生成！已用时 N 秒，即将进入战斗`；部署页副标题注明 `本地单机 Bot 对战` / `本地 Bot 模拟排位`；操作说明删去 J/K 聊天，改为提示人机无线电自动显示；**保留** 排位赛/startRankedMatch/rollRoster/RP/段位/赛季/通行证/任务/签到/成就/抽奖/军需箱/收藏背包/改装。
  - **大厅信息架构**：`mSide` 按「干员档案 / 军械库 / 成长中心 / 设置与管理」四组排列（新增 `.mSideGrp` 分组标题、`btnProfileCenter` 作为个人战绩入口）；作战入口保留于主按钮区（快速作战/排位赛/训练场/生存挑战）。
  - **测试**：新增 `tests/regression/t154_v96_m3.mjs` 双端 **40/40 PASS**（静态剪枝 + 公开版桌面/手机离线网络仿真 0 网络请求 + DOM/API/文案/个人战绩中心 + v4→v5 迁移/20 条历史上限/旧战绩保留 + 本地 32 枪完整版真实 TDM 与排位两局结算写账、Bot 无线电保留、个人战绩中心真实数据展示）。
- **Last completed step（M2）**：
  - **旧枪表现剪枝**：`src/g2_world.js` 删除旧程序化 `buildGun`、`applyWeaponVariant`、旧第一人称 `buildViewmodel`、旧枪械配件/皮肤变体与合并逻辑（净删约 500 行）；保留非枪械 `buildDogTagMesh`（狗牌，已恢复被误删部分）与独立 `buildMeleeMesh`（仅近战，不参与枪械回退）。
  - **近战表现补齐**：`Actor.setWeapon`/`Game.buildViewmodel`/`syncViewmodel` 接入近战第一人称模型与挥砍动画（knife/shovel/katana 等）、第三人称近战模型（不再显示 missingTacz 占位）；第三人称切换隐藏、切回显示；旧近战几何体换枪释放。
  - **旧枪声清理**：`src/g1_data.js` 删除合成 `case 'gunshot'` 及其全部步枪/狙击/霰弹/冲锋/手枪/机枪/远距分支，删除无用 `sniper`/`shotgun`/`magOut`/`magIn`/`bolt` 分支；`sfx('gunshot')` 只转发 `G.TaczAudio.tryPlay` 后直接返回，绝不回退合成；`gunSoundProfile` 仅保留近战/火箭筒非枪械事件所需参数；保留 `melee`/`rocket`/`shot`（炮塔/直升机）/`reload`（补给/弹药箱等）非枪械事件音。
  - **严格映射**：`src/g8_tacz.js` 删除 200+ 旧 `ALIAS`/`NAME_ALIAS` 猜测表，`resolveId` 仅按 `TACZ_WEAPON_MAP` 显式映射或已登记同名枪 id；本地 ZIP 导入过滤按白名单目标枪；新增音频 LRU 当前持枪主样本 `_pin` 锁定（修复手机 96MB 上限下换枪事件音把玩家自己的 shoot 挤出的问题）。
  - **32 枪正式白名单**：`TACZ_WEAPON_MAP` 扩展为 32 把（8 突击 / 7 冲锋 / 3 轻机枪 / 7 狙击与射手 / 2 霰弹 / 5 手枪；全部来自官方 42 模型且核心 clips+shoot 完整；5 手枪无 ADS clip 沿用 M1 glock 的 idle 兜底）；`_ROSTER_BY_CLASS` 按类映射，`LEGACY_WEAPON_MIGRATION` 自动生成；`MODE_WEAPON.gg` 20 级阶梯更新且全部落在白名单；旧枪/旧配装仍需迁移，历史战绩不改写。
  - **资源与构建**：本地 bundle `.tacz-cache/bundles/v96-selected.bundle.json`（43.92 MB，32 枪，0 warnings，146 条非核心事件音缺失引用与官方原包一致；不入库）；本地完整版 `dist-local/mission-action-v96-m2.html`；公开构建不含任何 TaCZ/OGG 资源，缺资源仍严格拦截。
  - **测试**：新增 `tests/regression/t153_v96_m2.mjs` 双端 **38/38 PASS**（`tests/logs/v96_m2_t153.log`）：静态剪枝、公开 32 枪白名单/映射/迁移/模式池/无资源拦截/旧枪声不回退、本地桌面+手机 32 枪资源完整度/逐枪预览与 TP 模型/逐枪 FP 切换/8 枪系代表开火原始 OGG+火光/5 枪战术与空仓换弹/近战 FP 挥砍+TP 模型/切第三人称隐藏/全程 0 报错。
- **Builds（M3）**：公开 `使命行动.html` **2,842,587 字节**，SHA-256 `543e2fb06de0a7528448554992652be778952ae43ec3b0305c055511f47ec548`；本地 32 枪完整版 `dist-local/mission-action-v96-m3.html` **48,901,110 字节**，SHA-256 `f351736a63e8d2dd81a6a9ceba2f7e844b3eec35821b4c7a67270c6850c1b217`（不入库）。M2 公开 2,884,877 字节 / 本地 48,943,400 字节。
- **M3 offline/双端验证**：公开版桌面 1280×680 / 手机 844×390 在 CDP 离线网络仿真（0 fetch/XHR/WS/EventSource）下启动与个人战绩/部署/排位 UI 全通过；本地版桌面完成训练 TDM + 本地排位两局真实结算；截图 `tests/screenshots/v96_m3_profile_desktop.png`、`v96_m3_profile_mobile.png`、`v96_m3_profile_local_desktop.png`（不入库）。
- **Known blocker**: 无。线上覆盖发布仍无本轮授权；旧 t107–t151 依赖公开无资源直接开战，将在 M3/M7 收敛为 v96 验收套件；真实硬件验证集中最后。
- **Exact next action**: 立即执行 M4 — 本地档案优先 + 可选云备份：先读任务书 §M4 及现有账号/云同步实现，明确区分「本地档案」与「可选云备份」，保证断网启动/游玩/结算/重启恢复、旧账号云档恢复、备份码导出/导入、旧档迁移；补专项双端测试，构建、更新文档、提交后推进 M5。

## 里程碑状态

| 里程碑 | 状态 | 说明 |
| --- | --- | --- |
| M0 基线/文档 | ✅ 完成 | 基线、文档纠偏、任务书短清单 |
| M1 四枪闭环+退出旧枪模 | ✅ 完成 | t152 双端 56/56；公开拦截；本地四枪完整版 |
| M2 旧枪表现剪枝+白名单 | ✅ 完成 | t153 双端 38/38；旧枪模/旧枪声/旧别名删除；近战独立 FP/TP；32 枪白名单与本地 bundle；公开 2.88MB / 本地 48.94MB |
| M3 单机化剪枝/个人战绩/本地化 | ✅ 完成 | t154 双端 40/40；虚拟榜单/玩家聊天移除，Bot 无线电保留；个人战绩中心+模式/武器/20 场/成就；SAVE_VERSION=5；公开 2.84MB / 本地 48.90MB |
| M4 本地档案优先/云备份 | 🔄 下一步 | 本地档案优先、可选云备份、旧档恢复/备份码 |
| M5 WebGPU 最小真实原型 | ⏳ 待办 | — |
| M6 24–36 把官方枪逐一验收 | ⏳ 待办 | 32 枪资源已在 M2 落地，M6 补逐枪深测（配件/换弹/全事件/双端矩阵） |
| M7 集成验收/离线/报告 | ⏳ 待办 | — |

## 重要约束记录

- 公开仓库/公开构建/Release/线上不包含 TaCZ 原始受限资源；资源只进 `.tacz-cache/`、`dist-local/`。
- 正式战斗无资源时明确提示导入，不再静默回退旧程序化枪模；开发占位必须显式标记且不进发布构建。
- 每个里程碑收尾：相关测试 → `bash scripts/build.sh` → 查差异 → 更新本文件 → commit → 继续。
