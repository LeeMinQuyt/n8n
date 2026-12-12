#!/bin/sh
set -eu

psql --set ON_ERROR_STOP=1 \
  --set reader_user="$N8N_READER_USER" \
  --set reader_password="$N8N_READER_PASSWORD" \
  --set database="$PGDATABASE" \
  --set owner="$PGUSER" \
  --file=/setup/create_n8n_reader.sql

PGPASSWORD="$N8N_READER_PASSWORD" psql \
  --host="$PGHOST" \
  --port="$PGPORT" \
  --username="$N8N_READER_USER" \
  --dbname="$PGDATABASE" \
  --set ON_ERROR_STOP=1 \
  --command="SELECT count(*) AS readable_tables FROM information_schema.tables WHERE table_schema = 'public'"
