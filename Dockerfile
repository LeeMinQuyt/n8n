ARG N8N_VERSION=latest

FROM node:22-bookworm-slim AS custom-node-build
WORKDIR /opt/custom-node

COPY custom-nodes/package.json ./package.json
RUN npm install --include=dev
COPY custom-nodes/ ./
RUN npm run build

FROM docker.n8n.io/n8nio/n8n:${N8N_VERSION}

ENV N8N_CUSTOM_EXTENSIONS=/opt/n8n-custom
ENV NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules

COPY --from=custom-node-build --chown=node:node /opt/custom-node/dist/ /opt/n8n-custom/
USER node
