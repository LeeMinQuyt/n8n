# n8n with Docker Compose

For deployment on Render, see [Render deployment](README_RENDER.md).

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

Community node installation is enabled for both n8n and its worker, including unverified npm packages. In n8n, use **Instance settings → Community nodes → Install** as an Owner or Admin. Install packages from sources you trust. If a newly installed node is unavailable during workflow execution, restart the worker with `docker compose restart n8n-worker`.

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

The **n8n Database Viewer** custom node connects automatically using Compose environment settings; you don't need to create a credential in the UI or enter the container. It offers four operations:

- **List Tables** and **Read Rows**: browse n8n's PostgreSQL data. Reads are capped at 500 rows and it doesn't accept arbitrary SQL. Compose creates a separate PostgreSQL login with `SELECT` privileges automatically.
- **Full PostgreSQL Backup**: downloads a PostgreSQL custom-format `.dump` file through the workflow execution output.
- **Export Workflows and Credentials**: emits the n8n CLI backup files as workflow binary outputs. Credentials are encrypted; restore them with the same `N8N_ENCRYPTION_KEY`.

Add the node to a workflow and select an operation. For browsing, `public` / `workflow_entity` contains saved workflows. Treat backup outputs as sensitive. A full database dump doesn't include the `.n8n` data volume or `.env`; preserve those too, especially the encryption key. Workflow/credential exports don't include execution history or instance settings.

`docker compose down` preserves named volumes. To permanently delete the database, Redis queue, and n8n local data, use `docker compose down -v`.

## Configuration

- `N8N_VERSION` selects the n8n image tag; it defaults to `latest`. For repeatable deployments, set it to a specific n8n version in `.env` and update it deliberately.
- `Dockerfile` builds the private node package into the n8n image. The node source and package metadata live in `custom-nodes/`.
- PostgreSQL and n8n data are persisted in Docker named volumes.
- Port `5678` is published on the host. Do not expose this setup directly to the public internet without adding HTTPS, authentication/access controls, and the required public webhook URL configuration.
- `.env` contains local secrets and is excluded from Git. Commit changes to `.env.example` only when updating the required variable template.
