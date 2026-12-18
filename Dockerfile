FROM node:24.24.0-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY client client
COPY shared shared
COPY public public
COPY tsconfig.json index.html ./
RUN npm run build && npm prune --omit=dev
FROM node:24.24.0-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY package.json ./
COPY server server
COPY shared shared
RUN mkdir -p /data && chown node:node /data
ENV DATA_DIR=/data PORT=4317
USER node
EXPOSE 4317
CMD ["node","server/main.ts","--public"]
