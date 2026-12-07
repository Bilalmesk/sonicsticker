FROM node:24-bookworm-slim
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY index.js ./
COPY src ./src

ENV NODE_ENV=production \
    BOT_PORT=8787 \
    BOT_HOST=0.0.0.0 \
    BOT_SESSION_DIR=/data/session

VOLUME ["/data"]
EXPOSE 8787
CMD ["node", "index.js"]
