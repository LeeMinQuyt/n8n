# n8n with Docker Compose

This project runs n8n in queue mode with PostgreSQL, Redis, a dedicated worker, and a private TypeScript custom-node package. Docker Compose keeps the services on a private network and stores their data in named volumes.

## Requirements

- Docker Desktop (Windows/macOS) or Docker Engine with the Compose plugin
- Git, if you are cloning this repository

## Start

1. Copy `.env.example` to `.env`.
2. Set a strong PostgreSQL password and generate a unique encryption key. For example, with OpenSSL:

   ```sh
   openssl rand -hex 32
   ```

   Keep the encryption key safe and unchanged after n8n has saved credentials. Losing or changing it prevents n8n from decrypting those credentials.
3. Build the custom n8n image and start the services:

   ```sh
   docker compose up -d --build
   ```
4. Open [http://localhost:5678](http://localhost:5678) and complete the n8n owner setup.

On Windows PowerShell, copy the sample with `Copy-Item .env.example .env` before editing `.env`.

## Useful commands

```sh
docker compose ps
docker compose logs -f n8n n8n-worker
docker compose down
```

Scale workers when more execution capacity is needed:

```sh
docker compose up -d --scale n8n-worker=2
```

## Develop the custom node

The starter node is in `custom-nodes/nodes/HelloWorld/HelloWorld.node.ts`. It adds a **Hello World** node that appends a greeting to each input item.

1. Edit or add a node under `custom-nodes/nodes/`.
2. Register each compiled node path in `custom-nodes/package.json` under `n8n.nodes`.
3. Rebuild and restart both n8n services:

   ```sh
   docker compose up -d --build --force-recreate n8n n8n-worker
   ```

The Docker build installs the n8n node CLI, compiles the TypeScript package, and copies its `dist` files into a custom n8n image. Both the main process and workers use that same image, so the node is available in the editor and when workflows execute. The Docker image build needs internet access the first time to install the CLI.

For local node development with watch mode, install Node.js 24 or newer, then run these commands from `custom-nodes`:

```sh
npm install
npm run dev
```

The CLI starts a development n8n instance; use a separate development database/volume if you don't want to share production workflows.

### Browse the n8n PostgreSQL database

The **n8n Database Viewer** custom node can list user tables and read up to 500 rows from a selected table. It doesn't accept arbitrary SQL. It uses a separate PostgreSQL login with `SELECT` privileges, so it can't change n8n's stored data.

1. Set `N8N_READER_PASSWORD` in `.env` to a strong password.
2. Create or refresh the read-only database role:

   ```sh
   docker compose --profile tools run --rm n8n-db-reader-setup
   ```

3. In n8n, create a credential of type **n8n Database (read-only)** with host `postgres`, port `5432`, database `n8n`, user `n8n_reader`, and the `N8N_READER_PASSWORD` value from `.env`. Leave SSL off for the private Compose network.
4. Add **n8n Database Viewer** to a workflow. Choose **List Tables** or **Read Rows**. For example, `public` / `workflow_entity` contains saved workflows.

The node returns database values as workflow output. Treat execution data and exported results as sensitive. Credential secrets in the database remain encrypted; this viewer doesn't decrypt them.

`docker compose down` preserves named volumes. To permanently delete the database, Redis queue, and n8n local data, use `docker compose down -v`.

## Configuration

- `N8N_VERSION` selects the n8n image tag; it defaults to `latest`. For repeatable deployments, set it to a specific n8n version in `.env` and update it deliberately.
- `Dockerfile` builds the private node package into the n8n image. The node source and package metadata live in `custom-nodes/`.
- PostgreSQL and n8n data are persisted in Docker named volumes.
- Port `5678` is published on the host. Do not expose this setup directly to the public internet without adding HTTPS, authentication/access controls, and the required public webhook URL configuration.
- `.env` contains local secrets and is excluded from Git. Commit changes to `.env.example` only when updating the required variable template.
