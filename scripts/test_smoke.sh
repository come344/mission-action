#!/usr/bin/env bash
# 冒烟/快速验收：check + build + 核心 19 个双端测试（t169 第121批载具实体/连杀冷却+5技能/航母登舰梯/小地图；t168 第118批人机混合难度；（t167 第117批大厅完整版天梯：按钮/面板/天梯榜/一键天梯匹配；（t155 第104批强化76项/44图高清贴图/二次元鞋/轮盘大乱斗/载具朝向/暗训练场；t154 第103批背包合并改装/滚动保持/删除模式板块/黑市黑色；t153 第102批排位隐藏难度档位；t152 第101批翻越高度整体提升一半；t151 第100批冲刺准星/复活3秒+F/击杀提示3组/配装组选择界面；t150 第99批黑市修复/侧栏单行/装甲云层；t149 第98批双倍/黑市/成就/通行证/周榜/9新图/新载具；t148 第97批大厅模式格统一黑底 / t147 第96批战地V风格骷髅 / t146 v94修订大厅/提示/皮肤合并 / t143 第92批载具装甲/武器槽/变焦/地狱火 / t142 第91批奖励上限/枪械改装/冲刺键位 / t141 第90批载具驾驶/骷髅 / t140 第89批工程优化 / t139 第88批 / t107 碰撞地图 / t137 地图池与账号同步）
# 可用 SMOKE_TESTS 覆盖测试列表；CI 与本地提交通用，默认约 18–22 分钟。
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
bash scripts/check.sh
bash scripts/build.sh
TESTS="${SMOKE_TESTS:-t169_batch121.mjs t168_batch118_mix_diff.mjs t167_batch117_ladder.mjs t155_batch104.mjs t154_batch103.mjs t153_batch102.mjs t152_batch101.mjs t151_batch100.mjs t150_batch99.mjs t149_batch98.mjs t148_v943_hall_chips.mjs t147_batch96.mjs t146_v94_ui_refined.mjs t143_batch92.mjs t142_batch91.mjs t141_batch90.mjs t140_batch89.mjs t139_batch88.mjs t107_clip_fix.mjs}"
ok=0; fail=0; TOTAL=0
for t in $TESTS; do
  TOTAL=$((TOTAL+1))
  echo "=== SMOKE START $t ==="
  if bash scripts/test_one.sh "$t"; then ok=$((ok+1)); echo "=== SMOKE PASS $t ==="; else fail=$((fail+1)); echo "=== SMOKE FAIL $t ==="; fi
done
echo "[smoke] 完成：${ok}/${TOTAL} 通过，${fail} 失败"
[ "$fail" -eq 0 ]
