# 资源来源与授权记录（Asset Sources）

| 资源 | 来源 | 版本/提交 | 许可 | 使用方式 |
| --- | --- | --- | --- | --- |
| TaCZ 官方默认枪包 `tacz_default_gun`（1.20.1） | https://github.com/MCModderAnchor/TACZ （`src/main/resources/assets/tacz/custom/tacz_default_gun`） | branch `1.20.1`，`b971bad7ea7d61c7b9b2b8d3a5ab28b058e9eb2a` | 代码 GPL-3.0；资源 CC BY-NC-ND 4.0 | **仅本地缓存** `.tacz-cache/`（gitignore），不提交/不公开部署；支持本地 ZIP/文件夹导入与本地打包 |
| TaCZ Wiki | https://tacwiki.mcma.club/ | 在线 | 文档参考 | 格式研究参考，不复制内容 |
| LesRaisins Append Pack（真实第三方 TaCZ 包） | https://modrinth.com/mod/lesraisins-weapon ；版本文件 https://cdn.modrinth.com/data/vWxaCnwP/versions/KbReepVU/lradd-1.20.1-0.3.0.jar | 1.20.1-0.3.0；SHA-256 `4cf60b30e843ecd92b5ff05bcfa12a89754e7ad947b6d3ea8485eb340d5f1783` | **All Rights Reserved** | 仅本地下载、转换和浏览器验收；不得提交、内嵌或公开部署；兼容矩阵见 `docs/TACZ_LRADD_IMPORT.json` 与 `docs/TA_CZ_COMPAT_MATRIX.md` |
| Modern Warfare Gun Pack for TaCZ | https://www.curseforge.com/minecraft/mc-addons/mw-gun-pack-for-tacz | 调研候选 | **All Rights Reserved** | 仅许可调研，未内嵌、未公开分发；不作为已完成实收依据 |
| Three.js | 项目既有 `src/vendor/three.min.js` | r157 | MIT | 既有依赖 |

## 本地缓存布局（不提交）
```
~/.cache/tacz/TACZ/    # 官方浅克隆（sparse: tacz_default_gun + animations；不入仓库）
.tacz-cache/
  bundles/             # CLI 生成 bundle（multi4 / all-mapped / lradd 等）
  third-party/         # 真实第三方 JAR 与解压缓存（ARR，仅本地）
dist-local/            # 本地带 bundle 构建（tacz-acceptance / tacz-all-mapped 等，不入库）
```
`docs/TA_CZ_COMPAT_MATRIX.md` 记录逐枪兼容率与不支持特性。
