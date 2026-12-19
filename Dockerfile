# ============================================================
# 团队日历协作工具 —— CloudBase 云托管（Cloud Run）镜像
# 构建上下文：项目根目录（本 Dockerfile 会 COPY web/）
# 构建：docker build -t <tcr域名>/team-calendar:v1 .   (Dockerfile 位于仓库根目录)
# 运行：docker run -p 8080:80 -e CLOUD_API_HOST=<内网网关域名> team-calendar:v1
# ============================================================
FROM node:20-alpine

WORKDIR /app

# 本服务零第三方依赖，只需复制代码
COPY web/ ./web/

ENV NODE_ENV=production
ENV PORT=80
ENV TCB_ENV=team-calendar-d3g9v44pne9dddae4
# 云托管内建议指向内网网关域名，避免流量绕公网：
# ENV CLOUD_API_HOST=team-calendar-d3g9v44pne9dddae4-xxxxxxxx.ap-shanghai.tcbinternal.cn

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:${PORT}/healthz || exit 1

CMD ["node", "web/server.js"]
