# 本地归档说明（archive/，不进入 Git）

整理仓库时保留了工作区内全部历史文件，但把**不属于当前活跃项目 / 不应提交 GitHub** 的内容移到 `archive/`，并通过 `.gitignore` 忽略。它们仅存在于本机，不要依赖它们恢复活跃源码；如需取用请手动复制出来并自行评估。

| 路径 | 内容 | 来源 |
| --- | --- | --- |
| `archive/other-games/` | 其他旧游戏与设计图：`学园战姬.html`、`星野回响.html`、`晴岚之境.html`、`王者峡谷.html`、`使命行动_地图三视图_像素方块风.png` | 原工作区根目录 |
| `archive/legacy-prototypes/game_src/` | 早期《星野回响》原型源码（build.py 输出指向 星野回响.html） | 原 `game_src/` |
| `archive/legacy-prototypes/xueyuan_src/` | 早期《学园战姬》原型源码（assemble.py 输出指向 学园战姬.html） | 原 `src/` |
| `archive/test-scratch/scripts/` | 历史探针、旧批次测试（t1–t101、probe/smoke/shot/quick/b* 等），约 150 个 `.mjs` | 原 `cod_src/test/` |
| `archive/test-scratch/screenshots/` | 历史测试截图（约 578 个 `.png`） | 原 `cod_src/test/` |
| `archive/test-scratch/logs/` | 历史回归日志与汇总 `.log/.txt` | 原 `cod_src/test/` |
| `archive/test-scratch/misc/` | 其他临时文件（如旧 `t1.py` 探针） | 原 `cod_src/test/` |
| `archive/tmp-tool-results/` | 工具调用缓存文本 | 原 `.tmp-tool-results/` |

活跃项目保留在仓库根：

- `src/`：当前游戏全部源码与构建脚本
- `tests/regression/`：只保留 t102–t139 共 38 个活跃回归 + `tests/lib/cdp.mjs`
- 以上归档不参与构建、测试或 Git 提交。
