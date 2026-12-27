# TaCZ 精选枪械逐枪验收表（v96）

> 来源：官方 TaCZ 1.20.1 默认包 `tacz_default_gun`（namespace `tacz`，资源缓存 commit `b971bad7`）；第三方包不进入主线。
> 状态：M1 先启用四把；**M2 已将最终 32 把精选白名单落地**（见 §4，§2 表格的“候选（M6 评估）”列按 §4 为准）；剩余 10 把因缺少标准 `reload_tactical` 动作暂不纳入；M6 在 32 把基础上做逐枪深测与集成验收。
> 取证：`docs/TACZ_DESKTOP_MATRIX.json`、`docs/TACZ_MOBILE_MATRIX.json`（42 枪双端模型/FP/TP/LOD/核心枪声）、`docs/TACZ_OFFICIAL_CONVERSION.json`（clips/sounds/events/attachments/警告）。

## 1. 验收图例

- **必须完整**：idle、draw/切枪、fire、战术换弹、空仓换弹、ADS 状态、核心枪声/换弹音（已实测或由 display 原始音回退）；模型 FP/TP 定位。
- **增强项**：walk/sprint 使用原始 clip（若存在）或通用轻摆；H 检视/特殊拉栓/独有配件动画按 clip 可用性，不阻塞准入。<br>- **缺失依赖**：仅统计官方包内未解析的事件音效引用（多为不影响核心 `shoot` 的附加事件）；`glTF` 42 枪均为 0，不执行 Lua/Molang 字符串。

## 2. 42 把官方模型总表

| 游戏旧 ID（代表） | TaCZ ID | 资源/命名空间 | 模型/贴图（骨骼/三角面） | FP 桌面/手机 | TP 桌面/手机 | clips | idle/walk/sprint/draw/fire | 战术/空仓换弹 | put_away/inspect | 核心声音（shoot 解码） | 常用配件（槽位数） | 缺失依赖/警告 | glTF/Molang/Lua | 准入 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| m4a1 | `m4a1` | tacz（官方） | 81 骨 / 9466 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 36 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 18 | 缺事件引用 3 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 正式准入（M1 四枪） |
| ak47 | `ak47` | tacz（官方） | 94 骨 / 5844 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 35 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 14 组，解码 ✓/✓ | 12 | 缺事件引用 2 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| scarl | `scar_h` | tacz（官方） | 112 骨 / 7190 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 41 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 11 组，解码 ✓/✓ | 18 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| mp5 | `hk_mp5a5` | tacz（官方） | 166 骨 / 7482 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 39 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 18 | 缺事件引用 3 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 正式准入（M1 四枪） |
| uzi | `uzi` | tacz（官方） | 76 骨 / 2826 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 28 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 12 组，解码 ✓/✓ | 12 | 缺事件引用 4 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| m870, w31_sg10 | `m870` | tacz（官方） | 69 骨 / 2270 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 32 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 6 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| m249 | `m249` | tacz（官方） | 103 骨 / 5552 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 31 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 12 | 缺事件引用 2 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| m24, m40 | `m700` | tacz（官方） | 56 骨 / 3068 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 29 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 9 | 缺事件引用 2 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| awm, l115, w31_sr09 | `ai_awp` | tacz（官方） | 77 骨 / 5274 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 37 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 9 | 缺事件引用 2 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 正式准入（M1 四枪） |
| barrett, w31_sr10, w59_sr01 | `m107` | tacz（官方） | 191 骨 / 7034 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 38 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 9 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| deagle, w59_pistol16 | `deagle` | tacz（官方） | 75 骨 / 4092 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 25 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 6 组，解码 ✓/✓ | 12 | 缺事件引用 4 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| glock, g18, w31_pistol02 | `glock_17` | tacz（官方） | 57 骨 / 3114 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 24 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 5 组，解码 ✓/✓ | 12 | 缺事件引用 1 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 正式准入（M1 四枪） |
| p90 | `p90` | tacz（官方） | 47 骨 / 2290 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 27 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 9 | 缺事件引用 2 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| revolver | `rhino357` | tacz（官方） | 67 骨 / 4672 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 24 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 6 组，解码 ✓/✓ | 9 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| vector, w59_smg16, w59_smg17 | `vector45` | tacz（官方） | 96 骨 / 6008 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 44 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 6 组，解码 ✓/✓ | 18 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| mk14, w31_dmr06 | `mk14` | tacz（官方） | 125 骨 / 6646 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 39 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 17 组，解码 ✓/✓ | 18 | 缺事件引用 4 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| aa12 | `aa12` | tacz（官方） | 84 骨 / 4184 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 30 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 12 组，解码 ✓/✓ | 12 | 缺事件引用 4 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| rpg7 | `rpg7` | tacz（官方） | 118 骨 / 1934 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 27 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 9 组，解码 ✓/✓ | 18 | 缺事件引用 4 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| m1911, w31_pistol06, w59_pistol36 | `m1911` | tacz（官方） | 50 骨 / 2312 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 22 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 6 组，解码 ✓/✓ | 6 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| beretta, w31_pistol04, w59_pistol01… | `m9a4` | tacz（官方） | 57 骨 / 3576 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 23 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 6 组，解码 ✓/✓ | 12 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| p320, w31_pistol03 | `p320` | tacz（官方） | 55 骨 / 3032 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 23 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 6 组，解码 ✓/✓ | 12 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| cz75 | `cz75` | tacz（官方） | 64 骨 / 5328 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 23 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 4 组，解码 ✓/✓ | 6 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| raffica | `b93r` | tacz（官方） | 59 骨 / 3252 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 38 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 6 组，解码 ✓/✓ | 9 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| hk416, w59_ar01 | `hk416d` | tacz（官方） | 86 骨 / 8350 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 41 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 18 | 缺事件引用 2 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| aug, w59_ar06, w59_lmg26… | `aug` | tacz（官方） | 77 骨 / 5230 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 28 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 12 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| ak12 | `ak12` | tacz（官方） | 91 骨 / 6156 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 39 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 14 组，解码 ✓/✓ | 18 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| qbz95 | `qbz_95` | tacz（官方） | 95 骨 / 6454 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 28 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 13 组，解码 ✓/✓ | 15 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| ump45, w31_smg12 | `ump45` | tacz（官方） | 69 骨 / 3740 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 28 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 12 组，解码 ✓/✓ | 15 | 缺事件引用 4 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| mp7, w31_smg02 | `hk_mp7a1` | tacz（官方） | 69 骨 / 6320 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 41 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 6 组，解码 ✓/✓ | 15 | 缺事件引用 4 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| spas12, w31_sg01 | `spas_12` | tacz（官方） | 88 骨 / 7384 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 50 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 9 组，解码 ✓/✓ | 12 | 缺事件引用 2 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| m4s90, r1014, w31_sg08… | `m1014` | tacz（官方） | 61 骨 / 5950 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 33 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 9 | 缺事件引用 1 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| doublebarrel | `db_long` | tacz（官方） | 34 骨 / 2118 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 27 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 10 组，解码 ✓/✓ | 3 | 缺事件引用 4 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| svd | `svd` | tacz（官方） | 48 骨 / 4802 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 34 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 13 组，解码 ✓/✓ | 9 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| sks, w59_dmr21 | `sks_tactical` | tacz（官方） | 79 骨 / 6396 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 40 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 11 组，解码 ✓/✓ | 15 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| scarssr, w31_dmr10, w59_dmr46 | `scar_mk20` | tacz（官方） | 100 骨 / 8310 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 43 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 11 组，解码 ✓/✓ | 18 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| pkm | `pkm` | tacz（官方） | 170 骨 / 7834 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 37 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 13 组，解码 ✓/✓ | 9 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| minigun | `minigun` | tacz（官方） | 64 骨 / 4508 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 29 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 11 组，解码 ✓/✓ | 18 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| w31_smg08 | `tec_9` | tacz（官方） | 58 骨 / 2660 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 34 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 15 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| w31_sg02 | `m1897` | tacz（官方） | 57 骨 / 2418 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 37 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 6 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| w59_ar46, w59_ar47 | `mcx_spear_lt` | tacz（官方） | 80 骨 / 9832 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 38 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 8 组，解码 ✓/✓ | 18 | 缺事件引用 2 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| w59_sr36, w59_sr37 | `kar98` | tacz（官方） | 58 骨 / 5364 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 34 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 4 组，解码 ✓/✓ | 6 | 缺事件引用 0 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |
| w59_lmg06, w59_lmg07 | `rpk` | tacz（官方） | 95 骨 / 6572 三角 / 贴图 ✓ | ✓ / ✓ | ✓ / ✓ | 41 | 有（idle/draw/fire/ADS，walk/sprint 视 clip） | 有 clip（缺失时 display 原始音） | 有 clip/按需增强 | 13 组，解码 ✓/✓ | 12 | 缺事件引用 4 条 | glTF 0 / 不执行 Molang 字符串与 Lua | 候选（M6 评估） |

## 3. 首批四枪（M1）逐项闭环

| 项目 | M4A1（`m4a1`） | MP5（`mp5` → `hk_mp5a5`） | AWM（`awm` → `ai_awp`） | Glock 17（`glock` → `glock_17`） |
| --- | --- | --- | --- | --- |
| 真实官方资源解析 | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） |
| FP 高模+贴图 | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） |
| TP LOD+贴图 | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） |
| idle/draw/fire/ADS 状态 | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） |
| 战术/空仓换弹（clip+display 音） | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） |
| 核心 shoot/shoot_3p 解码 | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） |
| 常用配件组合（安装/显隐） | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） | ✓（双端实测） |
| 玩家实际使用 / Bot 实际使用 / 连切进退 / 退出释放 | M1 真实官方 bundle 浏览器专项（新增 `t156_v96_m1`） | 同左 | 同左 | 同左 |

## 4. 正式白名单（M2 已落地：32 把，位于 24–36 区间）

选取标准：全部来自官方 42 模型，具备 `idle`、`draw`、`shoot`、`reload_tactical`（或 `_xmag`）、`reload_empty`（或 `_xmag`）核心动作与 `shoot` 原始 OGG；每个枪系均有覆盖；5 把手枪均无 `ADS_up/ADS_down`，沿用 M1 `glock_17` 已验证的 idle 兜底。

| 类别 | 游戏 ID → 官方 TaCZ ID |
| --- | --- |
| 突击步枪（8） | `m4a1→m4a1`、`ak47→ak47`、`scarl→scar_h`、`hk416→hk416d`、`aug→aug`、`ak12→ak12`、`qbz95→qbz_95`、`w59_ar46→mcx_spear_lt` |
| 冲锋枪（7） | `mp5→hk_mp5a5`、`uzi→uzi`、`p90→p90`、`vector→vector45`、`mp7→hk_mp7a1`、`ump45→ump45`、`w31_smg08→tec_9` |
| 轻机枪（3） | `m249→m249`、`pkm→pkm`、`w59_lmg06→rpk` |
| 狙击 / 射手步枪（7） | `awm→ai_awp`、`m24→m700`、`barrett→m107`、`svd→svd`、`sks→sks_tactical`、`scarssr→scar_mk20`、`mk14→mk14` |
| 霰弹枪（2） | `aa12→aa12`、`doublebarrel→db_long` |
| 手枪（5） | `glock→glock_17`、`deagle→deagle`、`m1911→m1911`、`p320→p320`、`beretta→m9a4` |

未纳入（官方 42 模型中的另外 10 把）：`m870`、`spas_12`、`m1014`、`rpg7`、`minigun`、`m1897`、`kar98`（缺标准 `reload_tactical`）；`rhino357`、`cz75`、`b93r`（缺 `ADS_up/ADS_down` 或 `put_away`，为控制首批规模与动作一致性暂不纳入）。第三方包不进入主线白名单。

本地 32 枪 bundle：`.tacz-cache/bundles/v96-selected.bundle.json`（43.92 MB，不入库）；`t153_v96_m2.mjs` 双端 38/38 已验证 32 枪逐枪预览/第三人称建模/第一人称切换与代表枪系开火/换弹/近战，M6 继续补逐枪配件、全音效与矩阵级验收。
