FROM node:24-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends iputils-ping openssh-client \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
# The interface is built on the build machine (npm run build) and only copied here.
COPY package.json ./
COPY server ./server
COPY web-dist ./web-dist

ENV NODE_ENV=production HM_DATA_DIR=/data TZ=Europe/Madrid
RUN mkdir /data && chown node:node /data
USER node

CMD ["node", "server/main.ts"]
