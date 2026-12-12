FROM postgres:16-alpine

RUN apk add --no-cache nodejs

COPY scripts/backup/server.js /usr/local/bin/n8n-db-backup.js
USER postgres
EXPOSE 8787
CMD ["node", "/usr/local/bin/n8n-db-backup.js"]
