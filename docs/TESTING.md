# 测试与验收指南（v104）

## 1. 测试目录与分层

```text
tests/
├── lib/cdp.mjs          # 零依赖 CDP 驱动（Chromium + WebSocket；默认固定随机种子）
├── regression/          # 活跃回归测试 t102–t160（58 个 .mjs）
├── screenshots/         # 测试输出截图（Git 忽略；保留 .gitkeep）
└── logs/                # test_full/test_one/balance 输出（Git 忽略；保留 .gitkeep）
server/cloud-sync.test.mjs   # 云后端 Node 内置测试（无需浏览器）
scripts/balance_report.mjs   # 确定性平衡/地图体检脚本（非回归断言脚本）
archive/test-scratch/        # 本地历史探针/旧测试/旧截图/旧日志（Git 忽略）
```

- 所有活跃测试自己解析仓库根：`FILE = <repo>/使命行动.html`、`DIR = <repo>/tests/screenshots/`。
- **测试前先构建**：`bash scripts/build.sh`；新克隆仓库先 `npm install`（仅 ESLint/globals）+ `bash scripts/build.sh`。
- **固定随机种子与自动化标记**：`cdp.launch()` 默认在页面加载前注入 `Math.random = mulberry32(0x88C0FFEE)`（可用 `launch({ seed: 123 })` 指定，`seed:false` 关闭），并定义 `Navigator.prototype.webdriver === true`，使新手引导自动弹窗在自动化测试中跳过（否则会阻塞直接 `startBattle` 的旧测试，如 t102）；`b.resetRandom(n)` 可在评测内重置序列。固定种子后 `t123/t128` 等随机相关偶发应消失。
- 浏览器：默认探测常见路径与 PATH（`CHROME_PATH` 可覆盖）；需要 Node ≥ 22。
- `shot()` 自动创建目录；截图统一输出 `tests/screenshots/`。

## 2. 常用命令

```bash
npm install                                  # 首次（ESLint devDependencies）
bash scripts/check.sh                        # 语法 + ESLint + 跨文件声明冲突 + 路径卫生
bash scripts/preflight.sh                    # AI 交接门禁（改 src/ 必须同步文档/版本/测试）
bash scripts/build.sh                        # 构建仓库根 使命行动.html（可加 --out / --cloud-api）
bash scripts/test_one.sh t140_batch89.mjs    # 单跑（双端；日志写入 tests/logs/）
bash scripts/test_smoke.sh                   # check+build+t155+t154+t153+t152+t151+t150+t149+t148+t147+t146+t143+t142+t141+t140+t139+t107（16 项，约 18–22 分钟）
bash scripts/test_full.sh                    # 全量 t102–t164（62 项顺序，约 60–80 分钟）
bash scripts/test_full.sh t143_batch92.mjs t142_batch91.mjs
node --test server/cloud-sync.test.mjs       # 云后端自测
node scripts/balance_report.mjs              # 平衡/地图体检（--no-match 跳过 30s 自动对局；--json）
TEST_TIMEOUT=600 bash scripts/test_one.sh ...  # 慢机器放宽单测超时
```

- `scripts/test_full.sh` 不因单个失败中止，会把每个日志写入 `tests/logs/full_<时间>.log` 与 `.summary.txt`；失败退出码非 0。
- 不要并行跑多个浏览器测试（机器负载高会拖慢并放大超时）；CI 的 `smoke` job 顺序跑 16 个核心测试（t155/t154/t153/t152/t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107）。
- `scripts/balance_report.mjs` 输出写入 `tests/logs/balance_report.json`，不发送遥测；`--no-match` 仅做数据/地图检查（约 10 秒）。

## 3. 活跃回归清单（t102–t160）

| 测试文件 | 验收主题（取自文件头注释） |
| --- | --- |
| `t102_board_text.mjs` | 第 51 批验收：游戏内战况「延迟」说明文字已删除（不暴露动态数值机制），延迟列与实时刷新仍正常（桌面 + 手机横屏） |
| `t103_quit_end_rank.mjs` | 第 53 批验收：退出战斗文案 / 游戏内胜负平横幅（HUD 上显示后再切结算）/ 排位段位与玩家等级分离（大厅 + 游戏内 HUD + 结算 + 晋级反馈） |
| `t104_again_random.mjs` | 第 54 批验收：结算「再来一局」不再重玩当前地图 —— 普通模式保留模式并随机一张不同地图；排位重新进入随机匹配（避开刚才地图） |
| `t105_sprint_smart.mjs` | 第 55 批验收：① 冲刺两套交替动作（单手举枪 / 双手拿枪，第一人称 + 第三人称 + 人机） |
| `t106_gunsmith_scope.mjs` | 第 56 批验收：① 高倍镜模型合理化（真实镜筒/物镜/目镜/调节塔/双镜环） |
| `t107_clip_fix.mjs` | 第 57 批验收：人物各种穿模墙修复 —— |
| `t108_home_avoid.mjs` | 第 58 批验收：自动战斗 / 人机不再无脑冲进敌方出生基地 —— |
| `t109_batch59.mjs` | 第 59 批验收：枪械改装 360° 模型预览 / 无上限聊天词库 / 450 把新枪 / 10 投掷物 / 10 被动 / 60 改装件 / 250 角色 / 生存模式全面重构 |
| `t110_batch60.mjs` | 第 60 批验收：击杀图标/COD16分数跳动+设置开关 / 手机前推冲刺 / 触屏按键自定义布局 / 328 武器中英文·模型·音效·手感全差异 / 生存随机波数与通关结算 |
| `t111_batch61.mjs` | 第 61 批验收：阵亡中下方敌人名片 · 排位段位名片回归 + 设置开关 · 冲刺动作（单手 75° / 双手恢复原动作） |
| `t112_batch62.mjs` | 第 62 批验收：① 机械瞄准（机瞄）开镜不显示任何准星；② 去掉同名武器，同一基础型号最多保留 2 把 |
| `t113_batch63.mjs` | 第 63 批验收：枪械改装「配件」全部改为横向预览（槽位单行横向条 + 卡片内名称/说明横向排布 + 可拖动/滑动/箭头/Shift 滚轮），枪械模型预览板块保持不变 |
| `t114_batch64.mjs` | 第 64 批验收：人机随机强化养成 v2 |
| `t115_batch65.mjs` | 第 65 批验收：大厅每月签到（31 天奖励各不相同） |
| `t116_batch66.mjs` | 第 66 批验收：体验与画质综合升级（10 项：音频空间化 / 8x 各向异性 / 基础光影 / FXAA / 手机 HUD 自定义+简化 / 音效区分度 / 敌方三点 LED / 消息横幅 /… |
| `t117_board_surv.mjs` | 第 67 批验收：生存模式战况只显示玩家与队友，不显示敌方名字；其他模式记分板保持完整 |
| `t118_batch68.mjs` | 第 68 批验收：① 夜晚地图太阳换月亮（天空/天象/灯光/镜头耀斑联动）② 五档可调画质（阴影/后处理/光效/星空逐级增强） |
| `t119_batch69.mjs` | 第 69 批验收：手机端降温省电（省电模式默认开启：60 帧上限 / 渲染精度 1.0× / 精简后处理 / 镜头画布降采样+静止不重绘 / 大厅 3D 30 帧 / 切后台暂停） |
| `t120_batch70.mjs` | 第 70 批验收：设置新增「还原默认值」+ 按手机 CPU / 内存 / GPU 分级推荐默认配置，桌面端恢复原默认且不影响存档与账号 |
| `t121_batch71.mjs` | 第 71 批验收：手机端移动中无法开镜（多指触屏下按钮只绑 click 的根因）+ 同类触屏输入隐患一并修复 |
| `t122_batch72.mjs` | 第 72 批验收：生存模式「天际大都会」天空出现白色闪烁线条 —— 根因定位与修复 |
| `t123_batch73.mjs` | 第 73 批验收（第 98 批已适配：阴天 19 图、@ 全局冷却 18s/70s 窗口 2 次、`tryEv` 固定随机避免固定种子下概率重试偶发，35/0）： |
| `t124_batch74.mjs` | 第 74 批验收： |
| `t125_batch75.mjs` | 第 75 批验收： |
| `t126_batch76.mjs` | 第 76 批验收： |
| `t127_batch77.mjs` | 第 77 批验收： |
| `t128_batch78.mjs` | 第 78 批验收： |
| `t129_batch79.mjs` | 第 79 批验收： |
| `t130_batch80.mjs` | 第 80 批验收： |
| `t131_skycheck.mjs` | 第 80 批补充：直接导出 pixelSky 展开纹理（晴天机场/沙漠/阴天装甲），检查渐变、太阳、云形、剪影。 |
| `t132_batch81.mjs` | 第 81 批验收： |
| `t133_batch82.mjs` | 第 82 批验收： |
| `t134_batch83.mjs` | 第 83 批验收： |
| `t135_batch84.mjs` | 第 84 批验收： |
| `t136_batch85.mjs` | 第 85 批验收： |
| `t137_batch86.mjs` | 第 86 批验收： |
| `t138_batch87.mjs` | 第 87 批验收： |
| `t139_batch88.mjs` | 第 88 批验收： |
| `t140_batch89.mjs` | 第 89 批验收（工程优化批次）： |
| `t141_batch90.mjs` | 第 90 批验收：① 玩家载具改为车体朝向驾驶——W/↑ 前进、S/↓ 自由后退（不掉头）；左右方向键（A/D、←/→）只转向不驱动车辆；触屏摇杆上下油门/左右转向；② 击杀骷髅图标两个眼凹稍微… |
| `t142_batch91.mjs` | 第 91 批验收：① 抽奖 CP ≤80、抽奖强化晶体 ≤50（400 次抽奖统计）；签到第 7/14/21 天强化晶体到账 +50/+100/+150（保留原角色/枪皮）；单场结算 `G.UI.res.credits` 封顶 25；② 枪械改装无选择枪械，左栏六类标签 + 下方选项列表（默认 ≥20 项），点枪口→消音器持久化且预览重建；③ 左 Shift 双手抱枪冲刺（style=1）/ 左 Ctrl 单手举枪冲刺（style=0），左 Ctrl 不直接滑铲，按住任一冲刺键 + C 滑铲、单独 C 仍蹲下/起身；双端 36 项。 |
| `t143_batch92.mjs` | 第 92 批验收：① 地面非小型载具装甲 ×3（tank 4800/ifv 3300/mlrs 2550；jeep/heli 900 不变），实测 120mm 主炮需 32/18/13/4/5 发；② 坦克/步战车 1 主炮 2 同轴机枪（独立冷却+专属音效），直升机 1 机炮 2 火箭弹 3 地狱火（自动锁定敌方载具/步兵、追踪转向加速、命中爆炸、解锁/拒绝身后目标、直射）；③ 载具右键 0.5× 变焦 FOV×0.5、HUD 武器/变焦按钮点选、下车复位与步行 ADS 回归；双端 69 项。 |
| `t145_batch94.mjs` | 第 94 批验收：「霰弹对决」模式（4v4/300s/40 杀/排位，36 把霰弹池，统一规则/禁技能海克斯被动/禁拾取非霰弹）与云港物流城地面黄色横条 Z-fighting 闪烁修复（普通 94m / 大战场 136m 导流线几何高度防共面）；双端 28 项。 |
| `t146_v94_ui_refined.mjs` | v94 修订验收 + 第 103 批适配：电脑端移除游戏内键位提示；大堂主按钮顺序与排行榜/每日任务保留；右侧 13 入口、角色→背包居顶且独立枪械改装已移除；背包每把武器「🔧 改装」进入（近战直通皮肤分类），改装/皮肤选择与随机/原厂/筛选/持久化正常，关闭改装返回背包并保留分类与滚动位置；双端 36 项。 |
| `t147_batch96.mjs` | 第 96 批（v94.2 回溯）验收：击杀骷髅改为战地 V 风格实体头骨——圆颅顶中央 V 形缺口、倾斜大眼窝、倒心形鼻孔、4 颗上牙；普通击杀白色、爆头橙色（#f78c0b）并在额头带贯通颅顶的闪电形镂空；双端 SVG 镂空点位/游戏内 3 枚堆叠/尺寸 22px 桌面 18px 手机/截图人工复核；双端 18 项。 |
| `t148_v943_hall_chips.mjs` | 第 103 批接管验收：大厅左下「全部模式」面板与 14 个 `.qchip` 模式格已删除，快速匹配文案提示「选择模式与地图 · 14 种模式 · 44 张地图」；点击快速匹配进入部署页 `#modeChips`，14 种模式可直接选择并切换（近战对决同步 `G.UI.deploy.mode` 与标签），返回大厅正常；双端截图与无脚本错误，13 项。 |
| `t149_batch98.mjs` | 第 98 批（v94.4）验收：双倍经验刷新/重登持久化；大厅黑市（6 件每周随机未拥有、昂贵 CP、不发 CP、不重复、跨周换新）；130 成就/红点/弹窗；通行证升级弹窗红点；每周排行榜弹窗仅一次；9 张新图（医院/博物馆/铁路/船厂/农庄/度假村/体育城/水电坝/军港）；3 新载具 apc/spaa/jet 与航母甲板 F/A-18 登机；聊天降 @ 频静态参数；CSS 位于 style 内且 13 侧栏按钮（第 103 批移除独立枪械改装入口）双端无溢出 |
| `t150_batch99.mjs` | 第 99 批（v94.5）验收：大厅黑市真实鼠标/触摸点击可打开、购买扣 CP 且提示无 undefined/NaN；S.bm 数组/脏字段/旧周云合并存档清洗后重建当前周 6 件合法商品；侧栏 13 按钮（第103批移除独立枪械改装）单行不换行/裁切且黑市徽标为「N天」+ title；新手指引副标题「›」；全部有云地图云底 ≥42m、9 张装甲 200×200 地图云底 ≥63m（低/中/高画质档）、armorvalley/armornaval 实战云层与天穹；双端 29 项 |
| `t155_batch104.mjs` | 第 104 批（v94.10）验收：① 强化养成 76 项（新增 50 项全部接入 `baseMods`/`applyMetaToRaw`，价格 ×1.6，人机随机池 72 项，满级后停发强化并折算 CP +60/次、军需箱 +120、抽奖/开箱跳过，弹窗文案 76/72/满级停发）；② `PIX_STYLE_MAP` 覆盖全部 44 图 10 主题并实测 campus/skyport/armorsnow/factory `pixStyle` 与 512² 地面贴图；③ 战斗实测 bulletArmor/armorPen/closeArmor/lowHpArmor 减伤；④ 二次元角色 6 款鞋随机/可复现/双模同步、非动漫为 null，玩家强制动漫角色与人机动漫角色均带鞋；⑤ 轮盘大乱斗第 15 模式、8 类轮盘无相邻重复、开局全员同款三槽一致 100 血禁技能海克斯/禁切配装/禁拾取、8 类换装含近战火箭不报错、20s 全员同步转盘 + HUD、40 杀结算；⑥ PC 键鼠坦克/直升机/舰载机与手机触屏摇杆坦克/直升机上车对齐/镜头/前进/倒车；⑦ 大厅暗训练场 4 吊灯/4 光锥/3 聚光/4 靶 + 背景 `06090d`；双端 28 项 |
| `t156_batch105.mjs` | 第 105 批（v94.11）验收：载具弹道与准星一致；AI 不攻击无乘员载具；步枪/手枪/冲锋枪/霰弹枪/狙击等轻武器对装甲载具零伤害（双端 10/0） |
| `t157_batch106.mjs` | 第 106 批（v94.12）验收：角色共面防闪烁；手机 128²/4x 自适应贴图、桌面 256²/8x；载具 vehicle 专属贴图与建筑贴图分离（双端 11/0） |
| `t158_batch107.mjs` | 第 107 批（v94.13）验收：大厅去吊灯/光锥/光斑/SpotLight，提亮灰墙/军绿地板/深灰顶，3 盏嵌顶方形白灯；双端 12/0 |
| `t159_batch108.mjs` | 第 108 批（v94.14）验收：霓虹夜城 8 块灯牌按 signGap=0.08m 外移避免共面闪烁；桌面实拍；双端 8/0 |
| `t160_batch109.mjs` | 第 109 批（v94.15）验收：手机端 844×390 性能巡检——角色阴影/瞄具/第一人称枪模资源释放，大厅换人/切枪 GPU 几何体稳定，Perf 主场景真实 Draw/Tri（夜城/大都会/装甲曜日/大战场海岛）；12/0 |
| `t161_batch110.mjs` | 第 110 批（v94.16）验收：大战场长时间对局/切后台无声修复——AudioContext suspended→自动 resume、visibilitychange/focus 回前台恢复、closed 重建；大战场 24 人空间音效每秒封顶 14（装甲 18/其他 24）、总量 40、脚步/引擎/机枪节流；双端 23/0 |
| `t164_batch113.mjs` | 第 113 批（v94.19）验收：爆破组 4 槽（1 号冲锋枪/霰弹 + 5 号独立火箭筒、键位 1/2/3/5 与滚轮循环、非爆破组/手枪模式 3 槽、背包 pickRocket）；海克斯全链路删除（无 DOM/数据/函数/Alt 弹窗，所有角色 100 血）；4 张雪地地图天空/雾/地面/贴图亮度全部 <200；人机 3 局随机技能多组合/合法/三色互斥/公平模式禁用，护甲实测 30% 减伤；双端 27/0 |
| `t163_batch112.mjs` | 第 112 批（v94.18）验收：载具受损 10 秒后每秒回血 5%；连杀启动屏幕中上方提示 4 种文案；强化晶体从存档/签到/抽奖/军需箱/通行证/结算/可见 UI 全链路删除；配装 4 组各自武器分类（无「全部」）、第 3 组更名狙击组、火箭筒 5 号键；双端 24/0 |
| `t162_batch111.mjs` | 第 111 批（v94.17）验收：Shift 普通冲刺 +30% / Ctrl 战术冲刺 +50% 5 秒后降速并 3 秒冷却恢复；大厅移除强化养成入口（12 入口）；背包改装 10 分类（六类配件+蓝绿红三色技能+皮肤）且每色每枪仅 1 个、6 技能实测生效；3/5/7 杀 F1/F2/F3 无人机/反侦察/哨戒机枪/直升机；wideGs 全框任意位置滚轮滚动；双端 27/0 |
| `t154_batch103.mjs` | 第 103 批（v94.9）验收：枪械改装并入背包每把武器卡片（「🔧 改装」替代「🎨 皮肤」，关闭返回原背包并恢复滚动/分类，近战直通皮肤分类）；改装内选配件/皮肤保持 `.gsOptList`/`.gsSkGrid` 滚动位置不回顶；大厅删除左下模式面板，快速匹配部署页可选 14 种模式；黑市入口与其它侧栏按钮统一黑色；双端 28 项。 |
| `t153_batch102.mjs` | 第 102 批（v94.8）验收：排位公开界面隐藏内部难度档位——`rankedRule` 仍保留 `diff/diffName` 强度字段，但公开 `label/boostLabel` 不含新兵/老兵/精英/噩梦；排位部署页隐藏难度选择条与标题、顶部标签为「标准竞技」；匹配遮罩段位行/随机模式行、暂停面板（标题「竞技规则」）均不出现难度词；结算/回放走 ranked 分支省略难度档位；普通娱乐模式自选难度保留；双端 14 项 |
| `t152_batch101.mjs` | 第 101 批（v94.7）验收：翻越障碍高度上限整体提升一半——常量 `VAULT_MAX_H` 2.325（原 1.55×1.5）/ `VAULT_MAX_H_JUMP` 2.925（原 1.95×1.5）；2.3m 薄障碍普通/自动档翻越并完整落地，2.5m 薄墙自动档拒绝、按跳跃触发跳撑翻越（high 标记、弧线≥2.7m、0.6–0.8s），2.9m 接近上限可跳撑、3.0m 不可翻仅普通跳跃；厚障碍（2.0m 厚）/距离过远/悬空门楣/高位障碍继续拒绝，2.5m 圆柱可跳撑；双端真实 updatePlayer 接线 + 无脚本错误，共 32 项 |
| `t151_batch100.mjs` | 第 100 批（v94.6）验收：冲刺时 HUD 准星只留中心橙色圆点、停止冲刺恢复四臂；阵亡后 3.0 秒复活等待（显示重新部署倒计时 + 按 F 立即复活 / 触屏「立即复活」按钮），F/按钮在等待期间立即复活、倒计时归零自动复活；连续击杀提示分数最多 3 组、击杀播报最多 3 组、骷髅最多 3 个；按 ~ 打开配装组选择界面（暂停、4 组卡片、0 武器列表卡、无武器选择入口），再按 ~ / Esc 关闭，点击卡片或 1–4 数字键自由选择，仅设 pendingGroup 并在下次复活生效，禁止切配装模式仅提示不打开；双端 37 项 |

## 4. 已知偶发失败与处理

| 测试 | 历史偶发现象 | 处理 |
| --- | --- | --- |
| `t123_batch73.mjs` | 120m 精确命中 / 远距伤害断言偶发失败（高负载/随机弹道） | 已固定默认随机种子；若仍失败，读日志并用 `bash scripts/test_one.sh t123_batch73.mjs` 单跑复核 |
| `t128_batch78.mjs` | 手机 LOD 最暗材质亮度阈值（随机 outfit 取到偏暗色） | 已固定默认随机种子；单跑复核 |
| `t108_home_avoid.mjs` | 实时 12.8s 自动战斗偶发走入敌方基地边界（minB≈0.08，受帧率/调度影响） | 第 89 批全量复跑出现 1 次，单跑 29/0；属既有时序波动，先单跑复核 |
| `t121_batch71.mjs` | 桌面右键开镜在 350ms 等待下 adsK 卡 0.49 临界（>0.5 断言失败，adsHeld 已 true） | 第 89 批已将等待改为 550ms（不改开镜逻辑）；复跑 30/0 |
| `t134_batch83.mjs` | 手机云片漂移断言（固定 `wait(600)` 后比较 `clouds.rotation.y`）在高负载全量中偶发未推进 | 第 91 批已改为轮询等待 rotation 增大（最多 15×200ms）；改后单跑 36/0 |
| `t105_sprint_smart.mjs` / `t127_batch77.mjs` | 历史偶发（随机近战补刀 / 光圈消失时序） | 先单跑复核；稳定复现再修 |
| `t107_clip_fix.mjs` | 冒烟中开局倒计时在 15s 等待内未完成，导致第三人称 `meshVis` 断言连续失败（单跑 31/0 通过） | v94.2 已将等待放宽到 30s，并在倒计时仍未结束时直接固定 `subState='playing'` / `countdown=0`（仅测试 setup）；单跑 31/0 |
| `t140_batch89.mjs` | 服务端加密存档断言用 `JSON.stringify(rec).includes('4321')` 扫描整条记录，毫秒时间戳 `17984321xx` 区间含子串 `4321` 时误报（CI tag v94.2 首跑实遇，`hasCt:true`） | 改为校验 `rec.data` 仅含 `ct,iv` 两字段且均为 string（不扫描时间戳/随机密文）；单跑 21/0，产品代码不变 |

**原则**：偶发失败先看实际失败项是否与本次改动相关；不相关且单跑通过，记录到 HANDOFF 的“偶发项单跑通过”。若新改动导致稳定失败，必须修复后再提交。不要通过放宽断言来掩盖真实回归。

## 5. 如何为新批次写验收测试

1. 命名：当前最后是 `t164_batch113.mjs`，下一批用 `tests/regression/t165_batchXX.mjs`，依次递增。
2. 文件头统一路径头（复制即可，禁止写绝对路径）：

```js
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
```

3. 双端循环模板：`for (const cfg of [{ w:1280,h:680,m:false,tag:'桌面' }, { w:844,h:390,m:true,tag:'手机' }])`；`launch({width:cfg.w,height:cfg.h,mobile:cfg.m})` 默认固定种子。
4. 页面内下战斗快捷方式：

```js
const g = G.Game;
g.startBattle({ mode:'tdm', mapId:'desert', diff:1, ranked:false, training:false });
g.frozenAI = true; g.subState = 'playing'; g.countdown = 0;
g.playerLocked = false; g.paused = false;
```

5. 常用断言入口（v89 新增）：
   - **存档迁移**：`G.SAVE_VERSION`、`G.migrateSave(save)`、`G.SAVE_MIGRATIONS`（用 v1/v2 fixtures 验证 v3 结果、幂等、`mergeSaves` 兼容）。
   - **云存档**：测试内 `import { startCloudServer } from '../../server/cloud-sync.mjs'` 启动 `port:0` 本地服务；页面内 `window.COD_CLOUD_API = base`；`G.Acc.cloudMode()`、`register/syncNow/login/findAccount`；检查落盘 JSON 仅含密文（`data.ct`）与解密恢复。
   - **地图连通性**：`G.validateMapConnectivity(G.buildMap(id, big))` 返回 `{ok, issues, reachRatio, fairness, spawnDist}`；全量 44 图 + 9 大战场加宽版在 t140 中校验。
   - **性能**：`G.Perf.marks`（`lobbyReady` / `mapBuild:<id>` / `battleStart:<mode>`）、`G.Perf.snapshot()`、`window.COD_DEBUG=true; G.Perf.initOverlay()` 后检查 `#perfOverlayDebug`。
   - **新手指引**：`#btnGuide` 可见、`G.UI.openGuide(true)` 弹窗 3 步、`localStorage['cod_op_guide_seen_v1']==='1'`、webdriver 下 `G.UI.maybeShowGuide()` 返回 false 不自动弹窗。
   - 其它：`G.MAPS/G.STD_MAPS/G.ARMOR_MAPS/G.WAR_MAPS/G.MODES/G.PUBLIC_CARDS`（= CARDS，第 93 批取消 HIDDEN_CARDS）、`G.Game.startBattle/onKill/applyGunDrop/updateBattle/updateWorldFx`（无 hiddenCache）、`G.UI.openCards/closeModal/refreshMenu`。
6. 断言与输出：沿用 `chk(name, ok, info)`，末尾 `X 通过 / Y 失败`，失败 `process.exitCode=1`；断言信息带数据便于诊断。
7. 源码静态断言：`fs.readFileSync(FILE,'utf8')` 后 `chk('源码：...', /正则/.test(HTML))`；注意模板字符串内嵌套正则的 `/` 转义，必要时 `.includes()`。
8. 写完先 `bash scripts/check.sh` → `bash scripts/build.sh` → `bash scripts/test_one.sh tNNN_batchXX.mjs`；再按影响面跑旧测试；提交前跑 `bash scripts/test_smoke.sh` / `bash scripts/test_full.sh`。

## 6. 验收范围检查清单（每批提交前）

- [ ] `npm install` 已执行；`bash scripts/check.sh` 通过（JS/Python/测试语法 + ESLint + 跨文件声明 + 路径卫生）
- [ ] `bash scripts/build.sh` 成功，记录产物字节数与 sha256
- [ ] 新批次专项双端全部通过
- [ ] 受影响的旧测试（尤其 t107/t108/t123/t137/t138/t139/t140 等）通过
- [ ] 全量 `t102–tNNN` 跑完，失败项已定位或确认偶发并单跑通过；CI `smoke` job 通过
- [ ] 桌面与手机截图确认无遮挡/按钮冲突（截图在 `tests/screenshots/`，无需提交）
- [ ] 更新 `docs/HANDOFF.md`、`docs/RELEASES.md`、`CHANGELOG.md`、`package.json` version
- [ ] `bash scripts/preflight.sh` 通过；`git status` 只包含预期源码/测试/文档；`archive/`、`使命行动.html`、截图日志、node_modules 未暂存
- [ ] commit + 注解 tag `vNN` + `git push origin main --tags`
- [ ] `bash scripts/release_github.sh vNN "使命行动 vNN"` 附加构建产物与 sha256（回滚可下载）
