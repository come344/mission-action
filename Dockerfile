# 持久化云存档后端镜像（零依赖 Node 22）
FROM node:22-alpine
WORKDIR /app
COPY server/cloud-sync.mjs ./server/cloud-sync.mjs
ENV NODE_ENV=production PORT=8787 DATA_DIR=/data
VOLUME ["/data"]
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/api/health >/dev/null || exit 1
CMD ["node", "server/cloud-sync.mjs"]
