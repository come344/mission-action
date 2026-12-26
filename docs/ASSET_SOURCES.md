# 资源来源与授权记录（Asset Sources）

| 资源 | 来源 | 版本/提交 | 许可 | 使用方式 |
| --- | --- | --- | --- | --- |
| TaCZ 官方默认枪包 `tacz_default_gun`（1.20.1） | https://github.com/MCModderAnchor/TACZ （`src/main/resources/assets/tacz/custom/tacz_default_gun`） | branch `1.20.1`，`b971bad7ea7d61c7b9b2b8d3a5ab28b058e9eb2a` | 代码 GPL-3.0；资源 CC BY-NC-ND 4.0 | **仅本地缓存** `.tacz-cache/`（gitignore），不提交/不公开部署；支持本地 ZIP/文件夹导入与本地打包 |
| TaCZ Wiki | https://tacwiki.mcma.club/ | 在线 | 文档参考 | 格式研究参考，不复制内容 |
| 第三方枪包 | **尚未实际下载验证**（搜索到 CurseForge 社区枪包入口，但未获取/导入真实包） | — | 各自许可 | 仅用合成标准结构 ZIP 验证了浏览器导入链路（t144）；真实兼容率待补测，不提交资源 |
| Three.js | 项目既有 `src/vendor/three.min.js` | r157 | MIT | 既有依赖 |

## 本地缓存布局（不提交）
```
~/.cache/tacz/TACZ/    # 官方浅克隆（sparse: tacz_default_gun + animations；不入仓库）
.tacz-cache/
  bundles/             # CLI 生成 bundle（m4a1.bundle.json / multi4.bundle.json / all-mapped.bundle.json）
dist-local/            # 本地带 bundle 构建（tacz-acceptance.html 等，不入库）
```
`docs/TA_CZ_COMPAT_MATRIX.md` 记录逐枪兼容率与不支持特性。
