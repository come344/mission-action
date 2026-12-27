# V96 单机化剪枝短清单（M0）

> 原则：保留 Bot PvP、排位、赛季、成长、抽奖、军需箱、收藏与本地存档；只删除伪装成真人社交的虚拟榜单和玩家自由聊天，不删除 Bot 无线电/报点/行为反馈。

## 1. 删除：虚拟真人排行榜生态

- `src/g1_data.js`：`getWeeklyBoard`、`getTierBoard`、`getRandomKillBoard`、`_boardBotName`、`getBotProfile` / `getBotProfiles`、`_botProfileCache*`、`_botProfileHash` 及仅服务榜单生成的缓存/随机数据；`S.board.myRank/bestRank/prevRank` 不再生成排名（存档迁移保留历史战绩和旧字段不崩溃，不展示虚构名次）。
- `src/g5_ui.js`：`lbCardHtml`、`openBoards`、`openLeaderboard`、`openBotProfile`、大厅 `lbTrack` 榜单轮播、`boardTab/boardBadge`、`profileMe/botProfile` 从榜单进入的分支及对应 CSS；替换为个人战绩中心入口。
- `src/02_ui.html` / `src/01_head.html`：`#btnBoards`、榜单侧栏入口与榜单专用样式；删除「3 榜」等文案。
- 保留：`BOT_NAMES_BY_LANG`、Bot 名字生成、`weekKeyOf/syncWeek/weekKills` 周任务统计、对局内 Tab 战况面板（本地对局统计，不是虚拟榜单）。

## 2. 删除：玩家自由聊天

- `src/02_ui.html`：`#chatBar`、`#btnChatTeam`、`#btnChatAll`、`#chatInputBar`、`#chatInput`、`#chatSendBtn`、`#chatCancelBtn` 及样式。
- `src/g4_game.js`：`playerSendChat`、`scheduleReply` 的“玩家发言触发回复”分支、`_pickReplyActor` 中仅用于玩家回复的分支；保留 `botChat`、`botEvent`、Bot 自主对话、报点/协同/敌方交流、玩家行为反馈（击杀/占点/打针等触发的无线电）与频率限制；`buildPlayerMention` 只保留行为触发反馈，不粗暴整删。
- `src/g4_game.js` / `src/g5_ui.js`：J/K 玩家聊天快捷键、`openChatInput/closeChatInput/sendChatInput` 与触屏聊天按钮绑定；保留 `#botChat` 消息横幅显示。
- `src/01_head.html` / 设置/帮助：移除 J/K 玩家聊天操作说明；手机 HUD 不再绑定 `chatBar` 拖拽项。

## 3. 简化：本地化文案与大厅信息架构

- 保留「排位赛」，说明其为本地 Bot 模拟排位；「快速匹配」→「快速作战」（或「快速对战」）；「多人对战」→「Bot PvP 对战」；「重新随机匹配」→「重新生成阵容 / 开始新对局」。
- 大厅入口按组整理为：作战 / 军械库 / 干员档案 / 成长中心 / 设置与管理；优先移除榜单和聊天入口，不做无关大重设计。
- 保留：`startRankedMatch`、`rollRoster`、RP/段位/赛季/通行证/任务/签到/成就/抽奖/军需箱/收藏与背包/改装。

## 4. 本地档案与可选云备份（M4）

- 保留本地存档优先、断网启动/游玩/结算/重启恢复；设置中明确区分「本地档案」与「可选云备份」。
- 保留旧账号云档恢复、备份码导出/导入、旧档迁移；验证后才决定是否清理旧 ntfy 回退；不自动删除任何本地账号或云端记录；不在无证据情况下删除邮箱验证码后端。

## 5. 验收点

- 源码/运行时无虚拟榜单生成器和玩家自由聊天入口/函数。
- Bot 无线电/报点仍工作，周任务与个人历史统计无损。
- 断网启动、不登录完成普通 Bot 对局与本地排位、结算奖励、刷新后存档仍在。
- 个人战绩中心展示：总击杀、胜场、胜率、KD、各模式统计、各武器击杀、最高 RP、最佳单局、最长连杀、最近对局、个人成就。

## M3 实施记录（✅ 已完成，测试 `t154_v96_m3.mjs` 40/40）

- **虚拟榜单**：已删除全部生成器函数与 `BOT_LANG_NAMES/RB_METRICS`；`defaultSave` 去掉 `board`；`syncWeek` 只保留周击杀清零与抽奖重置；`migrateM3` 删除导入/旧档的 `board/virtualBoard/hiddenFound/hiddenLog`；`SAVE_VERSION=5`；DOM/事件 `lobbyBoard/btnLobbyBoard/btnBoards/openBoards/openLeaderboard/openBotProfile` 全部移除。
- **玩家聊天**：DOM `#chatBar/#btnChatTeam/#btnChatAll/#chatInputBar/#chatInput/#chatSendBtn/#chatCancelBtn`、CSS、`g5` 输入函数、`g4` `playerSendChat`/`_pChatT`/KeyJ/KeyK/`chatTyping` 及回复玩家分支全部删除；`g5_defs` `chatBar` 自定义布局项移除。**保留** `#botChat`（只读）、`chatPush`、`botEvent`、`scheduleReply`、`updateChat`、`buildPlayerMention` 行为反馈。
- **个人战绩中心**：`openProfile` 展示 6 项 KPI、最佳单局、各模式统计表、全部武器击杀、最近 20 场本地对局（可回放）、30 项成就、更多本地统计；无任何排名/人机档案字样。`endMatch` 写账 `modeStats` 与 `bestMatch/bestScore/peakRp`；`history` 8→20。
- **本地化与大厅**：快速匹配→快速作战、多人对战→Bot PvP 对战、重新随机匹配→重新生成阵容/开始新对局；排位浮层本地 Bot 模拟排位（非联网对战）；大厅四组（干员档案/军械库/成长中心/设置与管理）；保留排位赛与全部成长入口。
- **离线验证**：公开构建在 CDP 离线网络仿真下双端启动 + 个人战绩/部署/排位 UI 全部通过且 0 网络请求；本地 32 枪完整版真实 TDM/排位结算写账并展示于个人战绩中心。
- **云备份/旧档**：延续到 M4 继续完成（当前未删除本地档案/账号数据，云备份开关与备份码流程在 M4 核验并补测试）。


## M4 实施记录（✅ 已完成，测试 `t155_v96_m4.mjs` 27/27）

- **本地档案优先**：默认主存档仍为 `localStorage cod_op_save_v1`（`SAVE_VERSION=5`）；所有玩法/结算/奖励直接写本地，账号初始化 `G.Acc.init()` 在 `UI.init` 中延后 80ms 异步执行，不阻塞大厅/开局/结算；`persist()` 记录最近保存时间。将账号初始化人为延迟 60 秒的本地完整版测试仍可离线开局、结算并在重载后恢复，且全程 0 网络请求。
- **离线本地备份码**：`exportLocalBackup()` 生成 `CODLOCAL1:` + Base64(JSON `{magic,v,at,save}`)；`importLocalBackup()` 校验并覆盖主存档，导入前原档自动保留到 `cod_op_save_preimport_v1`，`restorePreImportBackup()` 可一键恢复；非法码拒绝且不破坏存档。设置中提供导出、导入、复制、下载 `.json`。
- **可选云备份**：设置第二栏「本地档案与可选云备份」明确区分本地档案与可选云备份；云备份分两种模式：配置 `cod-cloud-api` 时走 `server/cloud-sync.mjs` 持久化后端（AES-GCM 密文，服务器看不到内容）；未配置时显示黄色提示“未配置可选云备份服务…本地游玩不受影响”，`scheduleSync` 不调度、`syncNow` 立即 disabled 不重试。
- **旧通道收口**：删除旧公共 ntfy 上传分支与自动同步（源码无 `POST`/`X-Message-Expire`）；旧 ntfy 仅保留 `fetchLegacyCloudRecord` 只读查询用于旧账号云档恢复（GET only，测试 mock 验证 0 POST）。本地账号离线注册/登录/账号加密备份码 `CODBAK1:` 恢复均可用。未自动删除任何本地账号/云端记录。
