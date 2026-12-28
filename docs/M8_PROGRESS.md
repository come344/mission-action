# 使命行动 M8 第一人称系统专项修复进度

> 任务依据：附件《使命行动_M8_TaCZ第一人称系统专项修复规划书.md》（唯一任务依据）。工作分支 `feature/v96-core-modernization`；不覆盖 `main`、不移动 `v96` tag、不线上发布、不扩枪包/WebGPU/武器平衡。

| 字段 | 值 |
| --- | --- |
| Base commit | `7763664`（M7.3 docs，代码 base `e9e8e90`） |
| Current commit | M8.0 进行中（待提交） |
| Current stage | M8.0 诊断环境 |
| Completed | 无（M8.0 实现/验证中） |
| Tests | 待运行 t162 M8.0 段 |
| Working tree | 含 M8.0 源码/测试/文档修改 |
| Blocker | 无 |
| Exact next step | 提交 M8.0 后进入 M8.1 生命周期修复 |

## 阶段记录
- **M8.0（进行中）**：新增 `vmDebug` 设置（默认 false）与 `TaczRuntime.setDebug/debugStart/debugStop/debugFrames/debugSnapshot`；环形缓冲记录规划书要求的全部字段，覆盖层可显示 Anchor/包围盒/muzzle/sight/左右握把 locator 与当前动画状态；默认关闭、不逐帧 console 输出。
