# 测试与性能报告（TEST_REPORT）

## 基线 v92（2026-12-27，main `07c64ad`）
- 构建：`bash scripts/build.sh` → `使命行动.html` **2,813,871** 字节，sha256 `8693c19f0cdf3536d77ef75dd56ec2990f3746437d7fea721f4049359539d633`。
- 单测：`t143_batch92.mjs` 69/0 双端；`t133` 40/0、`t136` 38/0、`t141` 33/0、`t137` 49/0、`t130` 22/0、`t132` 31/0。
- 冒烟：`test_smoke.sh` 7/7；全量 `t102–t143` 42/42（`tests/logs/full_20261227_011052.log`）。
- CI：run 51986151084 / 51986151280 success；线上 release `7723673048683400413` finished。
- 环境：云主机 Linux，Chromium headless（SwiftShader，无 GPU）；桌面 1280×680、手机 844×390 视口。手机真机/硬件 GPU 未验证（明确标记）。

## 改造过程记录
（随各阶段追加）
