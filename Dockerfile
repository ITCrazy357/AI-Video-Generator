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
COPY --chown=node:node app.mjs portfolio.html portfolio.css portfolio.js creative.mjs planning.mjs timeline-model.mjs timeline-preview.js audio-model.mjs subtitle-model.mjs ./
COPY --chown=node:node backend/config.mjs backend/errors.mjs ./backend/
COPY --chown=node:node backend/http/demo-router.mjs backend/http/request.mjs ./backend/http/
COPY --chown=node:node backend/text/mock.mjs backend/text/schema.mjs backend/text/errors.mjs ./backend/text/
COPY --chown=node:node portfolio-media/samples.r1.json portfolio-media/train.r1.mp4 portfolio-media/product.r1.mp4 portfolio-media/water.r1.mp4 portfolio-media/score.r1.m4a portfolio-media/train.r1.jpg ./portfolio-media/
ENV APP_MODE=demo NODE_ENV=production HOST=0.0.0.0 PORT=10000 NODE_OPTIONS=--max-old-space-size=128
USER node
EXPOSE 10000
CMD ["node", "app.mjs"]
