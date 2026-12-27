# TaCZ 精选枪械逐枪验收表（v96 M6）

> 来源：官方 TaCZ 1.20.1 默认包 `tacz_default_gun`（namespace `tacz`，资源缓存 commit `b971bad7`）；第三方包不进入主线。
> 状态：M1 先启用四把；M2 落地 32 把候选；**M6 完成 31 把正式白名单逐枪深验**（见 §4/§5）。`doublebarrel→db_long` 因官方 LOD/全模型均无任何可用可见或可挂载常用配件（仅有 3 个无模型/无内嵌骨骼的 extended_mag 项），按“数量服从质量、不降标准凑数”移出正式白名单并迁移到同枪系 `aa12`（31 把仍在任务书 24–36 区间）；其余 11 把排除原因见 §4。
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

## 4. 正式白名单（M6 定稿：31 把，位于 24–36 区间）

选取标准：全部来自官方 42 模型，具备 `idle`、`draw`、`shoot`、`reload_tactical`（或 `_xmag`）、`reload_empty`（或 `_xmag`）核心动作与 `shoot` 原始 OGG；每个枪系均有覆盖；至少一个真实可见/可挂载常用配件；5 把手枪均无 `ADS_up/ADS_down`，沿用 M1 `glock_17` 已验证的 idle 姿态兜底（ADS 状态仍进入 `ads`，不降低开镜逻辑）。

**M6 白名单调整**：`doublebarrel→db_long` 官方模型（全模型/LOD）没有任何可独立显示或挂到枪体骨骼的常用配件，`attachParts` 全部 skipped，不满足任务书 §5.7 C6“常用配件正确显示/隐藏”的准入要求，故移出正式 `TACZ_WEAPON_MAP`/`WEAPONS`，旧存档/旧武器引用经 `migrateWeaponId('doublebarrel') → 'aa12'` 自动迁移，`TaczRuntime.resolveId('doublebarrel') === null`，历史战绩不改写。

| 类别 | 游戏 ID → 官方 TaCZ ID |
| --- | --- |
| 突击步枪（8） | `m4a1→m4a1`、`ak47→ak47`、`scarl→scar_h`、`hk416→hk416d`、`aug→aug`、`ak12→ak12`、`qbz95→qbz_95`、`w59_ar46→mcx_spear_lt` |
| 冲锋枪（7） | `mp5→hk_mp5a5`、`uzi→uzi`、`p90→p90`、`vector→vector45`、`mp7→hk_mp7a1`、`ump45→ump45`、`w31_smg08→tec_9` |
| 轻机枪（3） | `m249→m249`、`pkm→pkm`、`w59_lmg06→rpk` |
| 狙击 / 射手步枪（7） | `awm→ai_awp`、`m24→m700`、`barrett→m107`、`svd→svd`、`sks→sks_tactical`、`scarssr→scar_mk20`、`mk14→mk14` |
| 霰弹枪（1） | `aa12→aa12` |
| 手枪（5） | `glock→glock_17`、`deagle→deagle`、`m1911→m1911`、`p320→p320`、`beretta→m9a4` |

未纳入（官方 42 模型中的另外 11 把）：`m870`、`spas_12`、`m1014`、`rpg7`、`minigun`、`m1897`、`kar98`（缺标准 `reload_tactical`）；`rhino357`、`cz75`、`b93r`（缺 `ADS_up/ADS_down` 或 `put_away`，为控制首批规模与动作一致性暂不纳入）；`db_long`（M6 实测无可见/可挂载常用配件，移出并迁移 `aa12`）。第三方包不进入主线白名单。

本地 bundle：`.tacz-cache/bundles/v96-m6.bundle.json`（31 枪，45,238,961 字节，不入库；M2 的 32 枪 `v96-selected.bundle.json` 保留用于历史对照）。`t153_v96_m2.mjs` 已同步 31 枪白名单并双端 38/38 通过；M6 逐枪深验见 §5（`t157_v96_m6.mjs` 35/35）。


## 5. M6 逐枪深验验收（31 把，双端 1280×680 / 844×390）

验收脚本：`tests/regression/t157_v96_m6.mjs`（本地 31 枪完整版 `dist-local/mission-action-v96-m6.html`，bundle `.tacz-cache/bundles/v96-m6.bundle.json`，**35/35 PASS**；矩阵证据 `tests/logs/v96_m6_matrix_desktop.json` / `v96_m6_matrix_mobile.json`，截图 `tests/screenshots/v96_m6_desktop.png` / `v96_m6_mobile.png`，均不入库）。测试按 `M6_ATTS = muzzle_suppressor + grip_vertical + stock_heavy` + 红点瞄具逐枪验证：

- **真实资源与动作**：31/31 资源就绪（0 错误 / 0 警告）；每把具备模型、贴图、`idle/static_idle`、`draw`、`shoot`、`put_away`、`reload_tactical(_xmag)` 与 `reload_empty(_xmag)`；26 把有独立 `ADS_up/ADS_down`，5 把手枪按官方资源用 `static_idle` 兜底（进入 `ads` 状态、松镜回 idle）；每枪核心 OGG（`shoot/shoot_3p/silence/silence_3p` + 战术/空仓换弹事件音）逐枪解码就绪、0 解码失败。`scar_mk20` 的换弹/draw 事件音来自全局 events 表，已按 `eventList` 解析验证。
- **模型与配件**：FP 真实高模挂相机、TP LOD 真实挂枪；`g8_tacz` 增加 LOD 通用骨骼别名（`positioning_attachment`/`muzzle_flash`/`ld_grip`/`ld_stock` 等）与“LOD 请求了配件但一个都挂不上时回退官方全模型”的通用逻辑（无单枪特例）；逐枪 FP/TP 至少挂载 1 个真实可见非 integrated 配件（桌面端常见红点 + 消音器，部分加握把；`m1911` 为消音器），TP 0 枪触发 fallback、0 异常。不支持的内嵌/无模型槽位（如部分枪的 stock）按真实资源记入 `skipped`，不影响开火与换弹。
- **玩家与 Bot 实际使用**：玩家逐枪 `tryFire()` 真实扣弹 1、进入 `fire/shoot`、枪口火光出现后熄灭、播放原始 OGG；战术/空仓换弹触发真实 clip 与事件音（考虑首个可听事件延迟，最晚 RPK 战术换弹 0.533s）并回落 idle；`put_away` 收枪动画正常。Bot 逐枪 `setWeapon → fireAt` 真实第三人称挂枪耗弹 1、火光可见、播放原始 `shoot_3p` OGG。
- **连续操作与释放**：31 枪无等待急速轮切 + 真实 1↔2 槽位切换（m4a1↔glock）状态/视模正确；退出战斗立即释放 FP 视模/相机挂点（0 残留）；反复进退战斗 3 轮（每轮开局、5 枪切换开火、Bot 实射、退出），第 2→3 轮几何与贴图稳定（无持续累积），退出后模型/锚点清零；双端全程 0 运行时错误、0 音频解码失败。
- **M6 期间顺带修复**：① 5 把无 ADS clip 手枪开镜状态未切到 `ads`（`desired` 与当前 idle 相同时未写 `nextState`）已修复为 `ads/static_idle` 并在松镜后回落 idle；② `t157` 换弹音频观测窗口从 0.2s 放宽到 0.8s（对齐官方 clip 首个可听事件时间）；③ 反复进退测试固定 Bot 武器以隔离首次贴图懒加载（TaCZ 贴图缓存按枪复用，首次使用后才上传计入 renderer 纹理数，属有界共享缓存而非泄漏）。

| 游戏 ID | TaCZ ID | 模型/贴图 | FP/TP 网格数 | 常用配件实测（FP / TP 非 integrated 可见） | ADS | 玩家换弹/开火音 | Bot 实射/火光/声音 | 双端全项 |
| --- | --- | --- | ---: | --- | --- | --- | --- | --- |
| `m4a1` | `m4a1` | 81 骨 / 贴图 128×128 ✓ | 55 / 32 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `ak47` | `ak47` | 94 骨 / 贴图 128×128 ✓ | 47 / 13 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `scarl` | `scar_h` | 112 骨 / 贴图 128×128 ✓ | 75 / 7 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `hk416` | `hk416d` | 86 骨 / 贴图 256×256 ✓ | 58 / 18 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `aug` | `aug` | 77 骨 / 贴图 128×128 ✓ | 44 / 3 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `ak12` | `ak12` | 91 骨 / 贴图 256×256 ✓ | 64 / 64 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `qbz95` | `qbz_95` | 95 骨 / 贴图 256×256 ✓ | 68 / 17 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `w59_ar46` | `mcx_spear_lt` | 80 骨 / 贴图 128×128 ✓ | 52 / 52 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `mp5` | `hk_mp5a5` | 166 骨 / 贴图 256×256 ✓ | 103 / 3 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `uzi` | `uzi` | 76 骨 / 贴图 128×128 ✓ | 42 / 5 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `p90` | `p90` | 47 骨 / 贴图 128×128 ✓ | 21 / 5 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `vector` | `vector45` | 96 骨 / 贴图 128×128 ✓ | 68 / 5 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `mp7` | `hk_mp7a1` | 69 骨 / 贴图 256×256 ✓ | 34 / 5 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `ump45` | `ump45` | 69 骨 / 贴图 128×128 ✓ | 48 / 17 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `w31_smg08` | `tec_9` | 58 骨 / 贴图 64×64 ✓ | 27 / 5 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `m249` | `m249` | 103 骨 / 贴图 128×128 ✓ | 78 / 24 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `pkm` | `pkm` | 170 骨 / 贴图 256×256 ✓ | 97 / 97 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `w59_lmg06` | `rpk` | 95 骨 / 贴图 256×256 ✓ | 53 / 6 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `awm` | `ai_awp` | 77 骨 / 贴图 128×128 ✓ | 38 / 5 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `m24` | `m700` | 56 骨 / 贴图 128×128 ✓ | 23 / 6 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `barrett` | `m107` | 191 骨 / 贴图 256×256 ✓ | 102 / 6 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `svd` | `svd` | 48 骨 / 贴图 128×128 ✓ | 24 / 24 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `sks` | `sks_tactical` | 79 骨 / 贴图 256×256 ✓ | 53 / 10 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `scarssr` | `scar_mk20` | 100 骨 / 贴图 256×256 ✓ | 68 / 17 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `mk14` | `mk14` | 125 骨 / 贴图 256×256 ✓ | 60 / 18 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `aa12` | `aa12` | 84 骨 / 贴图 512×512 ✓ | 53 / 2 | sight_rmr_dot + muzzle_silencer_phantom_s1 + grip_vertical_ranger ✓ / muzzle_silencer_phantom_s1 ✓ | ADS_up/down | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `glock` | `glock_17` | 57 骨 / 贴图 1024×1024 ✓ | 25 / 5 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / muzzle_silencer_phantom_s1 ✓ | idle 兜底（官方无独立 ADS clip） | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `deagle` | `deagle` | 75 骨 / 贴图 256×256 ✓ | 38 / 9 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ | idle 兜底（官方无独立 ADS clip） | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `m1911` | `m1911` | 50 骨 / 贴图 128×128 ✓ | 24 / 2 | muzzle_silencer_phantom_s1 ✓ / muzzle_silencer_phantom_s1 ✓ | idle 兜底（官方无独立 ADS clip） | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `p320` | `p320` | 55 骨 / 贴图 128×128 ✓ | 25 / 2 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / muzzle_silencer_phantom_s1 ✓ | idle 兜底（官方无独立 ADS clip） | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |
| `beretta` | `m9a4` | 57 骨 / 贴图 64×64 ✓ | 30 / 2 | sight_rmr_dot + muzzle_silencer_phantom_s1 ✓ / muzzle_silencer_phantom_s1 ✓ | idle 兜底（官方无独立 ADS clip） | 开火 ✓ / 战术 ✓ / 空仓 ✓ | 实射/火光/声音 ✓ | 双端全项 ✓ |

> 说明：表中配件组合为「消音器 `muzzle_suppressor` + 垂直握把 `grip_vertical` + 重型枪托 `stock_heavy` + 红点 `reddot`」的逐枪实测可见结果；未列出 integrated 内嵌件（如 RPK 重型 OEM 枪托以枪体骨骼显示）。5 把手枪 ADS 为官方无独立 clip 的 idle 姿态兜底（不宣称有原始 ADS 动画）。双端全项包含：资源/动作清单、核心 OGG 解码、FP/TP 模型与配件、ADS 状态、玩家开火、战术+空仓换弹、Bot 实射、连续切枪、反复进退资源稳定、退出释放与 0 错误。
>
> **M7 测试稳定性修订（不改游戏逻辑）**：`t157` 三轮反复进退在 M7 最终跑中出现手机端 `texDelta23=+23`；经探针（`/tmp/probe_tex.mjs`）定位为**有界共享缓存的一次性懒加载**，不是泄漏：每轮 `startBattle` 随机 Bot 选枪/随机配件与 `quitBattle` 回大厅 `randomizeMenuSquad` 随机 4 把展示枪会首次触发尚未遇到的枪/配件/大厅干员贴图（`TaczCore._texCache` 为会话级共享缓存，上限有界；`geo=84` 稳定、退出视模/锚点清零）。M7 在 `t157` 的三轮进退测试段临时固定 Bot 武器（`m4a1`）/配件（`M6_ATTS`）/瞄具（`reddot`）/枪皮（无）与大厅轮换为不重建，隔离首次懒加载后再测 2→3 轮差分；逐枪段和随机 Bot/大厅真实随机行为不变。修订后双端复跑 **35/35 PASS**（`tests/logs/v96_m7_t157.log`）。
