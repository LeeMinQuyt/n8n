ARG N8N_VERSION=latest

FROM node:24-bookworm-slim AS custom-node-build
WORKDIR /opt/custom-node

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY custom-nodes/package.json ./package.json
RUN npm install --include=dev
COPY custom-nodes/ ./
RUN npm run build

FROM n8nio/n8n:${N8N_VERSION}

ENV N8N_CUSTOM_EXTENSIONS=/opt/n8n-custom
ENV NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules

COPY --from=custom-node-build --chown=node:node /opt/custom-node/dist/ /opt/n8n-custom/
COPY --chown=node:node scripts/render/start.cjs /opt/render-start.cjs
USER node
ENTRYPOINT ["tini", "--", "node", "/opt/render-start.cjs"]
CMD []
