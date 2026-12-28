# 使命行动 M8 第一人称系统专项修复进度

> 任务依据：附件《使命行动_M8_TaCZ第一人称系统专项修复规划书.md》（唯一任务依据）。工作分支 `feature/v96-core-modernization`；不覆盖 `main`、不移动 `v96` tag、不线上发布、不扩枪包/WebGPU/武器平衡。

| 字段 | 值 |
| --- | --- |
| Base commit | `7763664`（M7.3 docs，代码 base `e9e8e90`） |
| Current commit | M8.1 进行中（待提交） |
| Current stage | M8.1 生命周期 |
| Completed | M8.0 ✅ |
| Tests | t162 M8.0 3/3、M8.1 5/5 PASS |
| Working tree | 含 M8.0 源码/测试/文档修改 |
| Blocker | 无 |
| Exact next step | 提交 M8.1 后进入 M8.2 移动抖动修复 |

## 阶段记录
- **M8.0（完成）**：新增 `vmDebug` 设置（默认 false）与 `TaczRuntime.setDebug/debugStart/debugStop/debugFrames/debugSnapshot`；环形缓冲记录规划书要求的全部字段，覆盖层可显示 Anchor/包围盒/muzzle/sight/左右握把 locator 与当前动画状态；默认关闭、不逐帧 console 输出。
- **M8.1（完成）**：`src/g8_tacz.js` 新增 `setFirstPersonVisible/onPlayerDeath/onPlayerRespawn/releaseFirstPerson`；`updateFirstPerson` 增加 `p.alive && state==='battle' && subState==='playing' && !paused` 门控；死亡当帧隐藏 Anchor/手臂/火光并清 ADS/换弹/开火，冻结动画不销毁；复活同展示键安全复用并停止后重播 idle→draw，展示键变化重建；`src/g4_game.js` 在真实 `onKill`、`startSpectate`、`endMatch`、`doRespawn` 接入，退出沿用 `releaseFirstPerson`。t162 `M8_SECTION=m81` **5/5 PASS**；连续 5 次死亡复活相机下始终 1 个 Anchor。
