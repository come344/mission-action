# 持久化云存档后端（cloud-sync）

零依赖 Node.js 服务，只保存客户端已用 **AES-GCM** 加密的账号记录（不保存明文密码、不保存明文存档）。
客户端通过 `<meta name="cod-cloud-api" content="https://你的服务地址">` 优先走本服务，不再依赖会过期/限流的公共 ntfy 中转。

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | `{ ok:true, service, version, time }` |
| `GET` | `/api/records/:topic` | 读取某账号加密记录；无记录返回 404 |
| `PUT` | `/api/records/:topic` | 写入/覆盖记录；校验 `u / saltPw / wrappedPw / data`，请求体 ≤ 2 MiB |

- `:topic` 由客户端对账号名做 SHA-256 派生（`codops_a26_<32hex>`），服务端只按合法 topic 文件名原子落盘。
- 内置按 IP 的内存限流（默认 120 req/min，写请求 40/min），返回 429 时客户端自动退避重试。
- 记录文件位于 `DATA_DIR/<topic>.json`，请把 `DATA_DIR` 挂载到持久卷并纳入备份。

## 本地运行

```bash
node server/cloud-sync.mjs
# 默认 http://0.0.0.0:8787  DATA_DIR=./server/data
PORT=8787 DATA_DIR=/var/lib/mission-cloud node server/cloud-sync.mjs
node --test server/cloud-sync.test.mjs     # 服务自测
```

## Docker 运行

```bash
docker build -t mission-action-cloud .
docker run -d --name mission-cloud -p 8787:8787 -v mission_cloud_data:/data mission-action-cloud
```

部署到任意支持 Node 22 或 Docker 的平台（VPS / Fly / Render / Railway 等），在前面加 HTTPS 反向代理即可。
客户端构建时注入地址：

```bash
bash scripts/build.sh --cloud-api https://your-cloud.example.com
```

或运行时设置 `window.COD_CLOUD_API = 'https://your-cloud.example.com'`。

## 隐私与安全

- 存档载荷由客户端用账号密码经 PBKDF2 派生的密钥做 AES-GCM 加密，服务端与传输链路只见到密文、账号名与密码包裹元数据。
- 服务端不记录请求日志到业务文件；如部署在第三方平台，请留意平台自身的访问日志策略。
- 上线请务必使用 HTTPS；公共测试可先用本地 `http://127.0.0.1:8787`。
- 未配置 `cod-cloud-api` 时客户端仍保留旧版公共 ntfy 中转作为兼容回退（标记为「旧版公共中转」，可能限流/过期）；正式环境请配置持久化后端。
