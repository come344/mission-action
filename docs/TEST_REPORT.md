# 测试与性能报告（TEST_REPORT）

## 基线 v92（2026-12-27，main `07c64ad`）
- 构建：`bash scripts/build.sh` → `使命行动.html` **2,813,871** 字节，sha256 `8693c19f0cdf3536d77ef75dd56ec2990f3746437d7fea721f4049359539d633`。
- 单测：`t143_batch92.mjs` 69/0 双端；`t133` 40/0、`t136` 38/0、`t141` 33/0、`t137` 49/0、`t130` 22/0、`t132` 31/0。
- 冒烟：`test_smoke.sh` 7/7；全量 `t102–t143` 42/42（`tests/logs/full_20261227_011052.log`）。
- CI：run 51986151084 / 51986151280 success；线上 release `7723673048683400413` finished。
- 环境：云主机 Linux，Chromium headless（SwiftShader，无 GPU）；桌面 1280×680、手机 844×390 视口。手机真机/硬件 GPU 未验证（明确标记）。

## 改造过程记录
（随各阶段追加）

## 第 93 批 overhaul（渲染架构 + TaCZ 移植，开发分支 `feature/rendering-tacz-overhaul`）
- 环境：云端 Linux / Chromium headless SwiftShader（无 GPU），桌面 1280×680、手机 844×390；固定随机种子 `0x88C0FFEE`。
- 官方资源：`~/.cache/tacz/TACZ` HEAD `b971bad7ea7d61c7b9b2b8d3a5ab28b058e9eb2a`（1.20.1，sparse checkout `tacz_default_gun` + `animations`），不入库。
- 单测：`node --test tests/tacz/tacz_core.test.mjs` → **5/5**（JSON/归一/动画采样/校验/CLI 合成包构建）。
- 回归专项：`tests/regression/t144_batch93.mjs` 本地带 bundle（4 枪：m4a1/ak47/glock_17/ai_awp）→ **35/0，skip=0**（桌面+手机）；公开无 bundle 段：13/0；合成 ZIP 导入：解析→注册 `demo_carbine`→第三人称挂枪通过。
- 公开构建：`bash scripts/check.sh && bash scripts/build.sh` → **2,897,696 字节**，sha256 `c051ef4d07534a9c8699d74ac8059d6f4d16b59ffe5cd2921a34c38c402f2ff1`（无任何 TaCZ 资源内联）。
- 本地验收构建：`python3 src/build.py --out dist-local/tacz-acceptance.html --tacz-bundle .tacz-cache/bundles/multi4.bundle.json` → **15,992,237 字节**（4 枪 bundle 12.49 MiB，包含 95 个 OGG 样本；音频解码 0 失败）。
- 全量 30 把映射枪 CLI 校验：30/30 `validateGun` 通过，0 warnings；全量 bundle 69.3 MiB；5 把枪无动画事件音（uzi/mk14/aa12/rpg7/ump45）。
- 性能（SwiftShader 无 GPU，仅作相对参考，不代表真机）：
  | 场景 | 平均 rAF 间隔 | FPS | Draw（整帧累计） | Triangles | 几何 | 纹理 | DPR |
  | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
  | 桌面 1280×680 基线公开（无 bundle） | 161.21 ms | 6.2 | 381 | 14,294 | 385 | 167 | 0.68 |
  | 桌面 1280×680 + 4 枪 bundle，m4a1 第一人称 | 130.29 ms | 7.7 | 408 | 23,198 | 415 | 167 | 0.50 |
  | 手机 844×390 + 4 枪 bundle，m4a1 第一人称 | 40.43 ms | 24.7 | 388 | 23,266 | 425 | 162 | 0.45（scale 0.42） |
  说明：数值受 SwiftShader 调度波动大（桌面基线因动态分辨率保持 0.68 而更慢，两个桌面样本 DPR 不同不可直接对比 FPS；Draw +27、Triangles +8.9k 来自 m4a1 第一人称高模）；手机动态分辨率已降至 0.42 守护；真实 GPU / 真机 30 分钟压力未测，明确未验证。
- 资源释放：`quitBattle` 后 camera 无 `tacz_fp_anchor` 残留（双端断言通过）；模型缓存 `_models` 以 gun|lod 键复用；`_destroyVm` 释放视模几何。
- 限制：未跑原 42 个全量回归与 smoke（时间/环境所限）；公开构建只新增 RenderCore 接入且默认无 TaCZ 行为，需在 PR CI 跑 smoke / 合并前补全量；真实第三方枪包未实测（P4 留待后续）。
