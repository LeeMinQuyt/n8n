# n8n with Docker Compose

This project runs n8n in queue mode with PostgreSQL, Redis, and a dedicated worker. Docker Compose keeps the services on a private network and stores their data in named volumes.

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
3. Start the services:

   ```sh
   docker compose up -d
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

`docker compose down` preserves named volumes. To permanently delete the database, Redis queue, and n8n local data, use `docker compose down -v`.

## Configuration

- `N8N_VERSION` selects the n8n image tag; it defaults to `latest`. For repeatable deployments, set it to a specific n8n version in `.env` and update it deliberately.
- PostgreSQL and n8n data are persisted in Docker named volumes.
- Port `5678` is published on the host. Do not expose this setup directly to the public internet without adding HTTPS, authentication/access controls, and the required public webhook URL configuration.
- `.env` contains local secrets and is excluded from Git. Commit changes to `.env.example` only when updating the required variable template.
