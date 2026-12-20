ARG N8N_VERSION=3.5.6

FROM node:24-bookworm-slim AS custom-node-build
WORKDIR /opt/custom-node

COPY custom-nodes/package.json custom-nodes/package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY custom-nodes/ ./
RUN npm run build

FROM n8nio/n8n:${N8N_VERSION}

ENV N8N_CUSTOM_EXTENSIONS=/opt/n8n-custom
ENV NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules

COPY --from=custom-node-build --chown=node:node /opt/custom-node/dist/ /opt/n8n-custom/
COPY --chown=node:node scripts/render/environment.cjs /opt/n8n-environment.cjs
COPY --chmod=755 scripts/render/entrypoint.sh /opt/n8n-entrypoint.sh
USER node
ENTRYPOINT ["tini", "--", "/opt/n8n-entrypoint.sh"]
CMD []
