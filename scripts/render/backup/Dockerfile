FROM postgres:18-alpine
RUN apk add --no-cache nodejs
COPY scripts/backup/server.js /usr/local/bin/n8n-db-backup.js
COPY scripts/render/backup/start.cjs /usr/local/bin/render-backup-start.cjs
USER postgres
EXPOSE 8787
CMD ["node", "/usr/local/bin/render-backup-start.cjs"]
