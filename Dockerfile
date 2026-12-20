FROM node:22-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:22-bookworm-slim AS local
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates ffmpeg fonts-dejavu-core fonts-liberation \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY --chown=node:node . .
RUN install -d -o node -g node /tmp/khung-hinh
COPY --chown=node:node demo/ /tmp/khung-hinh/demo/
ENV APP_MODE=local NODE_ENV=development HOST=127.0.0.1 PORT=4286 FFMPEG_PATH=/usr/bin/ffmpeg FFPROBE_PATH=/usr/bin/ffprobe KH_HOME=/tmp/khung-hinh
USER node
CMD ["node", "app.mjs"]

FROM node:22-alpine AS demo
WORKDIR /app
COPY --chown=node:node app.mjs ./
COPY --chown=node:node backend/config.mjs backend/errors.mjs backend/media-tools.mjs ./backend/
COPY --chown=node:node backend/http/demo-router.mjs backend/http/request.mjs ./backend/http/
COPY --chown=node:node backend/text/mock.mjs backend/text/schema.mjs backend/text/errors.mjs ./backend/text/
COPY --chown=node:node frontend/demo/portfolio.html frontend/demo/portfolio.css frontend/demo/portfolio.js frontend/demo/entry.css ./frontend/demo/
COPY --chown=node:node frontend/common/timeline-preview.js frontend/common/demo-tour.js frontend/common/demo-tour.css frontend/common/design.css ./frontend/common/
COPY --chown=node:node shared/creative.mjs shared/planning.mjs shared/timeline-model.mjs shared/audio-model.mjs shared/subtitle-model.mjs ./shared/
COPY --chown=node:node frontend/demo/media/samples.r1.json frontend/demo/media/train.r1.mp4 frontend/demo/media/product.r1.mp4 frontend/demo/media/water.r1.mp4 frontend/demo/media/score.r1.m4a frontend/demo/media/train.r1.jpg frontend/demo/media/timeline-workspace.r1.webp ./frontend/demo/media/
ENV APP_MODE=demo NODE_ENV=production HOST=0.0.0.0 PORT=10000 NODE_OPTIONS=--max-old-space-size=128
USER node
EXPOSE 10000
CMD ["node", "app.mjs"]

FROM local AS full-portfolio
ENV APP_MODE=portfolio NODE_ENV=production HOST=0.0.0.0 PORT=10000 NODE_OPTIONS=--max-old-space-size=96
EXPOSE 10000
CMD ["node", "app.mjs"]
