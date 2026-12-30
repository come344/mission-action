# 版本与发布记录

> 线上应用固定为 `app_17mdm67kryn`（`https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn`），每批覆盖发布到同一 app。
> 从第 81 批起有可靠发布记录；更早批次无保存记录，Git 版本管理从 v88 基线开始建立（v88 之前只能通过下方 release 记录/线上版本对应关系追溯）。

| 批次 / tag | 主要主题 | 产物字节数 | release_id | 状态 |
| --- | --- | ---: | --- | --- |
| **线上回滚：v94.19**（2026-12-30，按用户指令「切回 v94.19」） | 从 GitHub Release `v94.19` 下载资产 `mission-action-v94.19.html`（SHA-256 `1d4cb90368e78360bcdb3a3f1aac946d86d0e03fdf870738805c09d7e37f0d5a` 校验一致），重新部署覆盖 `app_17mdm67kryn`；v96.9 的 GitHub Release 与 tag 保留不回退 | 3,037,751 | 7724905927942327509 | finished |
| **v96.9**（分支 `feature/v96-core-modernization`，package 96.9.0） | **M8.3–M8.11 第一人称系统收尾正式发布**：Bedrock ZYX 旋转与真实网格校准（握把/瞄具/枪口/左握点、独立瞄具隐藏机瞄）；动态 muzzle 火光；ADS 真实瞄具逐帧对齐；程序化双手/前臂（4 draw call、换弹跟弹匣）；全屏与 Pointer Lock 分离（锁定后鼠标才响应、失锁提示重新捕获）；删除第一人称贴墙收枪与胶片颗粒；BF2 中文 Bot 昵称池；31 枪双端回归 t157 35/35、t163 13/13、t160 18/18 | 2,931,369 | 7724892849854385434 | finished |
| v96-M8.2 checkpoint（分支 `feature/v96-core-modernization`，未发布） | M8.2 移动抖动：移动/冲刺/ADS 迟滞、dt 钳制、anchor bob 低频轻量（maxDY 0.0038→0.00037m）、Animator 单次 update；t162 M8.2 9/9 PASS；未线上发布 | — | — | 未发布（dev） |
| v96-M8.1 checkpoint（分支 `feature/v96-core-modernization`，未发布） | M8.1 第一人称生命周期：`onKill` 当帧隐藏/清火光与 ADS/换弹，死亡镜头/观战/结束门控冻结动画，`doRespawn` 复用或按展示键重建并播 draw，退出释放；t162 M8.1 5/5 PASS；未线上发布 | — | — | 未发布（dev） |
| v96-M8.0 checkpoint（分支 `feature/v96-core-modernization`，未发布） | M8.0 第一人称诊断环境：默认关闭 Viewmodel Debug（结构化环形缓冲 + 3D locator/Anchor/包围盒覆盖层 + 设置开关）；实测定位 14Hz 高频 anchor bob 根因；未改 31 枪白名单/平衡/单机化、未线上发布 | — | — | 未发布（dev） |
| v96-M7.3 checkpoint（分支 `feature/v96-core-modernization`，未发布；commit `e9e8e90`） | 大厅入口重排：主按钮 快速作战/排位赛/训练场/排行榜/每日任务（删配装与生存模式旧入口）；右侧前三位 角色/背包/枪械改装，删除枪皮与每日任务入口；新增本地生涯排行榜（仅真实本地数据）；枪械皮肤并入枪械改装第 7 分类（320 卡片/筛选/随机/恢复原厂/360° 预览）；t161 51/51、t154 40/40、全量 9/9；CI run `52148652999` PASS；未改 31 枪白名单/平衡/单机化、未线上发布 | 2,882,249 | — | 未发布（dev） |
| v96-M7.2 checkpoint（分支 `feature/v96-core-modernization`，未发布；commit `6ff1d84`） | 电脑端取消游戏内操作提示：移除右键开镜/收镜、双击 W 奔跑、长按 G 握雷等 PC toast；清理 PC 视角/载具变焦/登车/载具 HUD/配装条/海克斯/连杀键位文案；事件/战斗提示与手机触屏反馈保留；t160 18/18、smoke/full 8/8；未改 31 枪白名单/平衡/单机化、未线上发布 | 2,867,948 | — | 未发布（dev） |
| v96-M7.1 checkpoint（分支 `feature/v96-core-modernization`，未发布；commit `3509420`） | 小范围收尾：`_texCache` 有界/防碰撞/owner 安全释放/统计；真实官方 TaCZ JAR 导入/重复导入/刷新恢复/清除/内存验证（修复 activeMissing 恢复崩溃）；全 14 模式轻量 Smoke；报告 M1 四枪与 D5 表述修正；新增 31 枪私有本地构建脚本 `scripts/build_local.sh`；t158 18/18、t159 8/8、核心单测 8/8；未改白名单/平衡/单机化、未线上发布；本地全量/冒烟 7/7，CI run `52133143177` PASS | 2,868,458 | — | 未发布（dev） |
| v96-M7 checkpoint（分支 `feature/v96-core-modernization`，未发布；commit `33399a1`） | 最终集成验收：test_full 收敛 v96 t153–t157 并 5/5 通过（38/40/27/36/35）、smoke 5/5；t156 无本地原型自动 SKIP（修 CI）；t157 三轮进退固定随机隔离有界懒加载；docs/TESTING 重写、V96_FINAL_REPORT 与 V96_REAL_DEVICE_CHECKLIST（D1–D8 待实机）；CI run `52114355633` PASS；公开零受限资源、未发布 | 2,861,480 | — | 未发布（dev） |
| v96-M6 checkpoint（分支 `feature/v96-core-modernization`，未发布） | 31 把官方 TaCZ 精选枪逐枪深验（移出无常用配件 `doublebarrel→db_long` 并迁移 `aa12`）；第三人称 LOD 通用挂点/全模型回退；5 手枪 ADS 状态修复；t157 双端 35/35，test_full 收敛 v96 t153–t157；公开零受限资源 | 2,861,480 | — | 未发布（dev） |
| v96-M5 checkpoint（分支 `feature/v96-core-modernization`，未发布） | M5 WebGPU 最小真实原型（Three r180 官方 WebGPURenderer + 真实 TaCZ m4a1/Bot/沙漠小镇片段 + WebGL2 forceWebGL 同场景对照 + benchmark + device lost/失败回退）+ RenderCore 可选后端/状态/重建（默认 WebGL2 稳定，公开版不内嵌 WebGPU/TaCZ）；原型独立 `dist-local` 不入库 | 2,859,930 | — | 未发布（dev） |
| v96-M4 checkpoint（分支 `feature/v96-core-modernization`，未发布） | 本地档案优先 + 可选云备份：本地备份码导出/导入/撤销；`G.Acc.init` 延后非阻塞；移除旧 ntfy 上传与自动同步（仅只读恢复旧云档）；设置「本地档案与可选云备份」；离线 0 请求验证（2.85MB 公开版 / 48.91MB 本地版） | 2,852,000 | — | 未发布（dev） |
| v96-M3 checkpoint（分支 `feature/v96-core-modernization`，未发布） | 单机化剪枝（虚拟榜单/玩家聊天移除）+ 个人战绩中心 + 本地化；SAVE_VERSION=5；离线 0 请求验证 | 2,842,587 | — | 未发布（dev） |
| v96-M2 checkpoint（分支 `feature/v96-core-modernization`，未发布） | 旧枪表现/枪声剪枝 + 32 把官方 TaCZ 白名单 + 近战 FP/TP + 音频 LRU pin | 2,884,877 | — | 未发布（dev） |
| v96（tag `v96`，提交 `2091c7d`） | 第 96 批：击杀骷髅头改为战地 V 实素材风格（普通白色：颅顶 V 形缺口/倾斜大眼窝/倒心鼻孔/4 牙；爆头橙色 `#f78c0b` + 额头闪电镂空贯通颅顶）；保留堆叠/动画/2.6s 寿命 | 2,919,591 | `7723882110268410860` | finished |
| v95（tag `v95`，PR #1 合并 `14d0139`） | 渲染与 TaCZ 资源基础统一升级：WebGL2 渲染核心、官方 76 配置→42 模型精确映射、真实 LesRaisins JAR 与 Modern Warfare v2.0.0 ZIP 本地验收、共享池/PCM LRU、双端压力与 8 次进退资源释放修复、公开构建零第三方资源 | 2,916,133 | `7723849756849736921` | finished |
| v92 | 第 92 批：地面载具除小型车外装甲 ×3（tank 4800 / ifv 3300 / mlrs 2550）；坦克/步战车 1 主炮 2 同轴机枪；武装直升机 1 机炮 2 火箭弹 3 可锁定地狱火导弹；载具右键 0.5× 变焦 + HUD 武器槽/锁定显示 + 3 个新专属音效 | 2,813,871 | `7723673048683400413` | finished |
| v91 | 第 91 批：抽奖 CP ≤80 / 抽奖强化晶体 ≤50 / 单场结算强化晶体 ≤25；签到第 7/14/21 天 +50/+100/+150；枪械改装删选择枪械（左栏六类标签 + 向下选配件）；左 Shift 双手抱枪冲刺 / 左 Ctrl 单手举枪冲刺 / 冲刺键 + C 滑铲（单独 C 蹲下） | 2,791,818 | `7723644227334654945` | finished |
| v90 | 第 90 批：载具改为车体朝向驾驶（W/S 前进/自由倒车、左右只转向不驱动、触屏摇杆上下油门/左右转向）；骷髅眼窝分开 0.6 | 2,789,359 | `7723601065568668904` | finished |
| v89 | 第 89 批工程优化（P0–P2）：持久化云存档后端+Docker、存档迁移 v3、固定随机种子+CI smoke、preflight 门禁、ESLint+模块拆分、地图连通性门禁、Perf 观测、平衡体检、新手指引、GitHub Release 脚本（未配置公网后端，线上兼容旧中转） | 2,786,520 | `7723584393596767530` | finished |
| v88 | 星海大学城/云港物流城/曜日光伏站 3 张新图；手枪对决模式；隐藏奖励「未知信号」+ 5 张隐藏名片 + 大厅隐藏发现 | 2,771,146 | `7723529237920369951` | finished |
| v87 | 背心/背包朝向修正 + 重甲不挡脸；打针静音去白贴红十字；新增近战对决模式（release 7723494647406873885 后重发修大厅入口） | 2,739,695（重发版）<br>2,739,556（首版） | `7723504000788057306`（重发）<br>`7723494647406873885`（首版） | finished |
| v86 | 装甲智能自动上下载具；未拥有收藏补发；账号同步/mergeSaves/自动同步关闭持久化；赤岩机场 + 地图内存释放 | 2,735,953 | `7723471843622374696` | finished |
| v85 | 五类装甲载具专属引擎/开火音效 G.VEH_SFX；赛季通行证改名；仅显示当前赛季 + S7+ 随机轮换 | 2,703,990 | `7723424557973933364` | finished |
| v84 | 新排位地图「临河古镇 oldtown」；匹配成功文案；通行证标题改名 | 2,693,985 | `7723311036711046095` | finished |
| v83 | PC 游戏内提示条清空；天空改 2D Sprite 云；手机聊天条可拖避让；半蹲/滑铲合并；一键开镜开火；FXAA→SMAA | 2,685,916 | `7723290487839394772` | finished |
| v82 | 装甲载具至少扛 3 发炮弹；装甲 16 人；随机战斗背心+战术背包；骷髅头改实体头骨 SVG | 2,676,249 | `7723272204294065118` | finished |
| v81 | 程序化天空盒五段渐变/日晕/云；装甲载具细化 addVehicleDetails | 2,668,277 | `7723254183285361616` | finished |

## 当前基线校验值（v92）

- 源码构建产物：`使命行动.html`
- 大小：**2,813,871** 字节
- sha256：`8693c19f0cdf3536d77ef75dd56ec2990f3746437d7fea721f4049359539d633`
- Git tag：`v92`（提交与 tag 见 `docs/HANDOFF.md`）
- 构建：`bash scripts/build.sh`（未配置 `--cloud-api`；客户端回退旧版公共 ntfy 并标记 legacy；持久化后端部署方式见 `server/README.md`）
- 变更：地面载具除小型突击车外装甲强度 ×3（tank 4800 / ifv 3300 / mlrs 2550；jeep 900、heli 900 不变）；坦克/步战车 1 号主炮、2 号同轴机枪；武装直升机 1 号机炮、2 号火箭弹、3 号可锁定敌方目标的地狱火导弹；载具内鼠标右键 0.5× 变焦（FOV ×0.5）；新增 vehTankMg / vehIfvMg / vehHeliMissile 专属音效与 HUD 武器槽/锁定状态。
- 验证：`t143_batch92.mjs` 69/69 双端；`t133` 40/0、`t136` 38/0、`t141` 33/0、`t137` 49/0、`t130` 22/0、`t132` 31/0；`test_smoke.sh` **7/7 通过**；`check.sh` / `preflight.sh` 通过；全量 `t102–t143` 全量 `t102–t143` **42/42 全部通过**（`full_20261227_011052.log`）。
- Git：tag `v92`（见 HANDOFF）；GitHub Release v92 资产 `mission-action-v92.html` / `.sha256`；线上 release `7723673048683400413`（finished）。

## 当前基线校验值（v93）

- 源码构建产物：`使命行动.html`
- 大小：**2,801,132** 字节
- sha256：`f7774bc2f29f804954a94df78974ce2ad92d5da25cc5a7788d9cf432afb77b12`
- Git tag：`v93`（commit `33423e1`，见 `docs/HANDOFF.md`）
- 变更：取消「未知信号」隐藏发现奖励 + 5 张隐藏专属名片（CARDS 372 张全部为普通名片）；删除大厅 `btnHidden`/`hiddenBadge`、`UI.openHidden`、`spawnHiddenCache/updateHiddenCache/collectHiddenCache`、`HIDDEN_CARDS/grantHiddenReward/hiddenRewardStatus`；`migrateSave/loadSave/mergeSaves` 清理旧版 `hiddenFound/hiddenLog` 遗留字段；新手指引第 3 步改为任务/通行证。
- 验证：`t139_batch88.mjs` 43/0 双端；`t140_batch89.mjs` 21/0；`balance_report --no-match` issues=0（cards 372 / publicCards 372 / hiddenCards 0）；`test_smoke.sh` **7/7 通过**（t143/t142/t141/t140/t139/t107/t137）；`check.sh`/`preflight.sh` 通过；线上 release `7723763086020955351`（finished）。

## 当前基线校验值（v95）

- 源码构建产物：`使命行动.html`（**不包含任何 TaCZ 官方或第三方资源**；公开构建 `TaczRuntime.active=false`）
- 大小：**2,916,133** 字节
- sha256：`2f9ec801c01e1b236603c39e1e89d4b0e5be9265000993d867823dec2178ac90`
- Git tag：`v95`（注解 tag 指向合并提交 `14d013961224cc0a79e0c5e4a69d0af736fb0c05`；PR #1 合并自 `feature/rendering-tacz-overhaul`，阶段提交 `1c6b9e8` + 最终增量 `d1b8fea`；上一基线 `v94` = `9388670` / main `652f5ae`）
- 构建：`bash scripts/build.sh`（未配置 `--cloud-api`；客户端回退旧版公共 ntfy 并标记 legacy；持久化后端部署方式见 `server/README.md`）
- 变更：新增 `G.RenderCore`（WebGL2 主后端/能力探测/上下文恢复/整帧统计，WebGPU 仅探测）、`G.TaczCore`、`G.TaczRuntime`、`G.TaczAudio`、本地 ZIP/JAR 多 namespace 导入与 CLI 转换/报告；官方 76 配置→42 不同模型精确映射；真实 LesRaisins JAR（76 条目）与 Modern Warfare v2.0.0 ZIP（31 枪）本地验收；修复大战场反复进退的既有渲染资源泄漏（合批原零件/瞄镜透明片/阴影片/名牌贴图/换枪旧枪/掉落物/空投/角色像素材质 LRU 512，D-013）。
- 验证：最终源码全量 `t102–t150` **49/49 全部通过，0 失败**（`tests/logs/full_20261227_121128.log`）；t144 35/35、t146 24/24、t147 24/24、t148 16/16、t149 24/24、t150 26/26；核心单测 5/5；`tests/logs/full_20261227_121128.summary.txt`；`check.sh`/`preflight.sh` 通过；t150 8 次进退 v95 几何持平、纹理收敛（v94 对照线性增长）；SwiftShader 数据不代表真机帧率/发热/续航。
- CI：最终增量 `d1b8fea` 的 push `52061171500` / PR `52061177321` 均 **success**；合并后 main 运行 `52062153239` 与 tag `v95` 运行 `52062176704` 均 **success**；发布记录文档提交后 main 最新推送 CI 结果见 GitHub Actions。
- Git：GitHub Release `v95`（https://github.com/come344/mission-action/releases/tag/v95），资产 `mission-action-v95.html`（2,916,133 字节）+ `mission-action-v95.sha256`；线上 release `7723849756849736921`（**finished**，覆盖 `app_17mdm67kryn`）。
- 回退：上一稳定线上版本为 v94（tag `v94`、main `652f5ae`、线上 release `7723780762999278803` finished）；GitHub Release 提供 `mission-action-v94.html` 回滚下载能力（以该 Release 实际资产为准）。

## v96 主线开发检查点（未发布线上）

- **状态**：仅本地开发分支 `feature/v96-core-modernization` 里程碑提交；未覆盖线上 `app_17mdm67kryn`、未移动 tag `v96`、未创建 GitHub Release。
- **M1（四把官方 TaCZ 枪闭环）**：
  - 公开构建 `使命行动.html`：**2,932,336** 字节，SHA-256 `9538826d96c36d27c2260f92d8801f039a40478958f65cd5005dd9b51369178c`（不含任何 TaCZ/第三方资源；缺资源进入战斗会被拦截并提示导入）。
  - 本地完整版 `dist-local/mission-action-v96-m1.html`：**11,343,974** 字节，SHA-256 `b03b67a786d02000f3d7c93395be688f8a68c0ee728c0141b0f8b74dd109bbdc`（内联本地 `v96-m1.bundle.json`，不入库）。
  - 验证：`t152_v96_m1.mjs` 双端 **56/56 PASS**；`check.sh` / `preflight.sh` 通过。详见 `CHANGELOG.md` 与 `docs/V96_PROGRESS.md`。


### v96 M2（旧枪表现剪枝 + 32 枪精选白名单，未发布线上）

- **状态**：仅本地开发分支提交；未覆盖线上 `app_17mdm67kryn`，未移动 `v96` tag，未创建 GitHub Release。
- **源码**：删除旧程序化 `buildGun`/`applyWeaponVariant`/旧 `buildViewmodel` 与合成 `case 'gunshot'` 等旧枪声；g8 别名猜测表移除并严格按 `TACZ_WEAPON_MAP` 解析；近战第一/第三人称独立模型；`TACZ_WEAPON_MAP` 32 枪；手机音频 LRU 当前持枪主样本 `_pin`。
- **本地 bundle**：`.tacz-cache/bundles/v96-selected.bundle.json`（43.92 MB，32 枪，0 warnings）；不入库。
- **构建**：公开 `使命行动.html` **2,884,877** 字节，SHA-256 `78480bbc282ea2e1dd1a208a36723c318ed8d972d760e9919ffba1c096b906af`（无 TaCZ/OGG）；本地完整版 `dist-local/mission-action-v96-m2.html` **48,943,400** 字节，SHA-256 `933f325a16900b709f071a2c12a5b764d533036ed743ba305c0c0bdcdfe91af6`（不入库）。
- **验证**：`tests/regression/t153_v96_m2.mjs` 双端 **38/38 PASS**（`tests/logs/v96_m2_t153.log`）；`scripts/check.sh` / `scripts/preflight.sh` 通过。

### v96 M3（单机化剪枝 + 个人战绩中心 + 本地化，未发布线上）

- **状态**：仅本地开发分支提交；未覆盖线上 `app_17mdm67kryn`，未移动 `v96` tag，未创建 GitHub Release。
- **源码**：删除虚拟榜单与人机档案生成器/入口、玩家自由聊天输入（保留 Bot 只读无线电）；`openProfile` 重写为个人战绩中心；新增 `peakRp/bestScore/stats.modeStats/stats.bestMatch`，历史记录上限 20；`SAVE_VERSION=5` 幂等迁移；大厅四组侧栏与本地化文案。
- **构建**：公开 `使命行动.html` **2,842,587** 字节，SHA-256 `543e2fb06de0a7528448554992652be778952ae43ec3b0305c055511f47ec548`（无 TaCZ/OGG）；本地 `dist-local/mission-action-v96-m3.html` **48,901,110** 字节，SHA-256 `f351736a63e8d2dd81a6a9ceba2f7e844b3eec35821b4c7a67270c6850c1b217`（不入库）。
- **验证**：`tests/regression/t154_v96_m3.mjs` 双端 **40/40 PASS**（`tests/logs/v96_m3_t154.log`）；公开版 CDP 离线网络仿真 0 fetch/XHR/WS/EventSource；本地版真实训练 TDM + 本地排位两局结算；截图 `tests/screenshots/v96_m3_profile_*.png`（不入库）。
