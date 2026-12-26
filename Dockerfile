FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY auth.ts database.ts media.ts server.ts shared.ts storage.ts ./
COPY migrations/ migrations/
ENV NODE_ENV=production DATA_DIR=/tmp/cosmo
USER node
CMD ["npm","run","start:api"]
