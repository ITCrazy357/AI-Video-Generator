FROM node:22-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates ffmpeg fonts-dejavu-core fonts-liberation \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY --chown=node:node . .
RUN install -d -o node -g node /tmp/khung-hinh
COPY --chown=node:node demo/ /tmp/khung-hinh/demo/
ENV NODE_ENV=production HOST=0.0.0.0 PORT=10000 FFMPEG_PATH=/usr/bin/ffmpeg FFPROBE_PATH=/usr/bin/ffprobe KH_HOME=/tmp/khung-hinh NODE_OPTIONS=--max-old-space-size=192
USER node
EXPOSE 10000
CMD ["node", "app.mjs"]
