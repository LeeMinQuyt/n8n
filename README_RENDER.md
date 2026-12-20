# Deploy n8n on Render

The `render.yaml` Blueprint creates a web service, a queue worker, Render Postgres, Redis-compatible Key Value, and a private backup service in Singapore. The services use paid compute plans. Review the estimated charges in Render before applying the Blueprint.

## Deploy

1. Push this repository to GitHub. Make sure `render.yaml`, `Dockerfile`, `custom-nodes/`, and `scripts/` are included.
2. Open [Render Dashboard](https://dashboard.render.com/), choose **New → Blueprint**, and connect the repository and branch containing `render.yaml`.
3. Review the services and plans, then apply the Blueprint. Render builds the n8n and backup images and provisions the database and queue.
4. Open the URL of **n8n-web** after its health check passes and complete owner setup. Webhook URLs use the Render hostname automatically.

The Blueprint generates shared encryption, reader, and backup secrets in the `n8n-shared-settings` environment group. Keep the encryption key safe. The web and worker must use the same key.

## Community packages

Set `N8N_COMMUNITY_PACKAGES` in the `n8n-shared-settings` environment group to a JSON array, for example `[{"name":"n8n-nodes-example","version":"1.2.3"}]`, then redeploy both `n8n-web` and `n8n-worker`. Replace the example with a real npm package and version. For unverified packages, supply the npm integrity checksum in the `checksum` field as required by n8n. Keep the value in `render.yaml` updated for future Blueprint syncs. Both services install the declared packages on startup. The Community nodes page is read-only while environment management is enabled. Removing a package from the list removes it on the next startup. Review existing packages before enabling this mode on an instance with installed community nodes.

## Existing data and backups

This Blueprint creates a new database. Local Docker volumes and workflows do not transfer automatically. To migrate an existing instance, take a PostgreSQL dump and preserve its `N8N_ENCRYPTION_KEY`, restore into the target database, and set the shared encryption key to the original before starting n8n with the restored data. Also preserve any required local files and custom packages.

The **n8n Database Viewer** node connects automatically on Render. Its **Full PostgreSQL Backup** operation returns a `.dump` file in the execution output. **Export Workflows and Credentials** returns JSON files, with credentials encrypted. Store backups securely outside Render and retain the encryption key separately. PostgreSQL dumps exclude local files and the encryption key.

The viewer provisions a read-only PostgreSQL role on startup. The database user supplied by Render must be allowed to create roles and grant access to its tables. If startup fails, inspect the web and worker logs for the role provisioning error.

For a custom domain, set `N8N_PUBLIC_HOSTNAME` to the domain without `https://` in both web and worker settings, then redeploy both services. Configure the domain in Render first.
