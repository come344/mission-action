# 使命行动 M8 第一人称系统专项修复进度

> 任务依据：附件《使命行动_M8_TaCZ第一人称系统专项修复规划书.md》（唯一任务依据）。工作分支 `feature/v96-core-modernization`；M8.0–M8.11 已全部完成并按用户 2026-12-30 指令「执行发布」发布（tag `v96.9`、GitHub Release、线上 `app_17mdm67kryn`）。

| 字段 | 值 |
| --- | --- |
| Base commit | `7763664`（M7.3 docs，代码 base `e9e8e90`） |
| Current commit | 见 `git log -1`（提交信息 `v96 M8.3–M8.11: finalize first-person calibration, dynamic muzzle/ADS, arms and pointer-lock input`） |
| Current stage | 已发布 v96.9 |
| Completed | M8.0 ✅ M8.1 ✅ M8.2 ✅ M8.3 ✅ M8.4 ✅ M8.5 ✅ M8.6 ✅ M8.7 ✅ M8.8 ✅ M8.9 ✅ M8.10 ✅ M8.11 ✅ |
| Tests | t162 M8.0 3/3、M8.1 5/5、M8.2 9/9；t163 M8.3–M8.6 13/13；t157 35/35；t160 18/18 |
| Working tree | 已提交并推送 |
| Blocker | 无 |
| Exact next step | 真实设备实玩验收（D1–D8） |

## 阶段记录
- **M8.0（完成）**：新增 `vmDebug` 设置（默认 false）与 `TaczRuntime.setDebug/debugStart/debugStop/debugFrames/debugSnapshot`；环形缓冲记录规划书要求的全部字段，覆盖层可显示 Anchor/包围盒/muzzle/sight/左右握把 locator 与当前动画状态；默认关闭、不逐帧 console 输出。
- **M8.1（完成）**：`src/g8_tacz.js` 新增 `setFirstPersonVisible/onPlayerDeath/onPlayerRespawn/releaseFirstPerson`；`updateFirstPerson` 增加 `p.alive && state==='battle' && subState==='playing' && !paused` 门控；死亡当帧隐藏 Anchor/手臂/火光并清 ADS/换弹/开火，冻结动画不销毁；复活同展示键安全复用并停止后重播 idle→draw，展示键变化重建；`src/g4_game.js` 在真实 `onKill`、`startSpectate`、`endMatch`、`doRespawn` 接入，退出沿用 `releaseFirstPerson`。t162 `M8_SECTION=m81` **5/5 PASS**；连续 5 次死亡复活相机下始终 1 个 Anchor。
- **M8.2（完成）**：`updateFirstPerson` dt 钳制 0–0.05s；移动状态用 0.32 进入 / 0.16 退出 + 0.14s 保持迟滞；冲刺视觉 0.34/0.18 迟滞；ADS 0.72/0.56 迟滞，消除边界闪切。anchor bob 由 14Hz `sin(bobT*9.5)` 改为低频 `cos(bobT)`/`sin(2*bobT)` 极小幅度（0.0018/0.0015m，ADS×0.16、冲刺×0.45）；Animator 每帧只 update 一次并删除末帧重复采样/应用。30s×10 状态实测（M4A1）：walk yRange 0.0086→0.0026m、maxDY 0.0038→0.00037m；ADS walk yRange 0.0004m；静止/ADS 静止 0；循环回绕不计时间倒退，无重复重播；`M8_SECTION=m82` **9/9 PASS**。
- **M8.3（完成）**：`g8_tacz_core.js` 骨骼旋转改为 Bedrock ZYX 约定 `(-x,+y,-z)`（动画同约定，保留 `restRotDeg`）。`g8_tacz.js` 新增 `_taczMeshBox`/`_calibrateFirstPerson`：以真实可见网格包围盒求握把、瞄具（独立瞄具→机瞄顶部共轴→中轴最高点兜底）、枪口（muzzle 骨骼+枪口附件/枪管代理前端）、左握点；`Anchor` 以握把为原点；`attachParts` 隐藏独立瞄具下的原机瞄并过滤分划板/镜窗辅助骨骼；`presentationKey` 配件排序。t163 M8.3 3/3 PASS。
- **M8.4（完成）**：`makeFirstPerson` 记录 `muzzleNode`；`updateFirstPerson` 每帧按 `muzzleNode` 世界矩阵更新 `rec.muzzle`；火光/烟雾/曳光使用实时位置；消音器安装后枪口前移。t163 M8.4 3/3 PASS。
- **M8.5（完成）**：每帧以真实 `sightNode` 世界坐标转 Anchor 本地并对相机轴动态补偿（含动画 root 偏移），机瞄/红点/ACOG/狙击镜投影居中，离镜回腰射位，不改射击/伤害/后坐/视角。t163 M8.5 4/4 PASS。
- **M8.6（完成）**：程序化双手+双前臂（`_makeHandGeo/_makeForearmGeo/_buildHandRig/_updateHandRig`，顶点色单材质 4 draw call）；右手贴握把、左手护木/前握把；换弹左手跟弹匣/枪栓并回位；单手持枪冲刺略收。t163 M8.6 3/3 PASS。
- **M8.7（完成）**：全屏与 Pointer Lock 独立申请/失败提示（`requestFullscreenSafe/requestPointerLockSafe/isPointerLocked`）；桌面仅锁定时响应鼠标视角/开火/右键 ADS；`UI.deployGo` 手势内 `onBattleLaunchGesture()`；失锁/失败弹「鼠标未锁定」+「重新捕获鼠标」；弹窗主动释放锁、关闭重锁；战斗区屏蔽右键菜单。`t160` 桌面输入用 `isPointerLocked` 桩适配，18/18 PASS。
- **M8.8（完成）**：彻底删除第一人称贴墙收枪避让（`syncViewmodel` 不再写 `_wallBlockVis`，`updateFirstPerson` 删除对应姿态偏移）；第三人称角色收枪改名 `_tpGunTuck*` 仅作用于角色模型。
- **M8.9（完成）**：删除胶片颗粒（`GFX_PRESETS.grain`、`uGrain/uTime`、SMAA 颗粒函数、设置文案）。`g1_data.js`/`g4_game.js`/`g5_ui.js` 清理完成。
- **M8.10（完成）**：`g1_data.js` 新增 `BF2_BOT_NAMES` 固定昵称池（社区 ID 风格，保留大小写/空格/标点），中文 Bot 28% 概率无重复抽取，`G.BF2_BOT_NAMES` 暴露。
- **M8.11（完成）**：31 枪逐枪双端回归 `t157_v96_m6.mjs` 35/35 PASS（FP/TP/配件/动画/开火/换弹/ADS/Bot 实射/急速轮切/3 轮进退稳态），验证新第一人称校准、动态枪口/瞄具与手臂改造未破坏 31 枪。