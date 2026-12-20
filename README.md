# n8n with Docker Compose

The local stack runs n8n in regular mode with PostgreSQL, a read-only database viewer and an on-demand backup endpoint. No Redis or worker is required. For Render Free, read [the deployment guide](README_RENDER.md).

## Start locally

1. Copy `.env.example` to `.env` and replace all placeholders. Keep the encryption key unchanged after saving credentials.
2. Run `docker compose up -d --build`.
3. Open [n8n locally](http://localhost:5678).
4. Inspect status with `docker compose ps` and logs with `docker compose logs -f n8n`.

The existing named PostgreSQL and n8n volumes are retained. Do not use `docker compose down -v` on data you need. If upgrading from the old queue setup, first allow running executions to finish and stop the old worker. Old Redis and worker containers may remain as orphans until explicitly removed.

## Custom nodes

Edit TypeScript under `custom-nodes/nodes/`, register compiled node paths in `custom-nodes/package.json`, and rebuild with `docker compose up -d --build n8n`. The multi-stage build compiles the nodes into the official n8n image. The Database Viewer uses a separate read-only PostgreSQL role in local Compose. Its backup operation calls the local private backup service. Treat exports and database rows as sensitive.

The Docker image pins n8n to 3.5.6 by default. Set `N8N_VERSION` in `.env` only after checking compatibility and backing up. Python Code execution is disabled. Production concurrency is limited to one and execution retention is reduced. Manual executions can still run concurrently.

Never commit `.env`. Preserve PostgreSQL backups, the exact encryption key and the n8n data volume separately. Do not expose local HTTP directly to the internet.
