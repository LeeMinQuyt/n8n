# Deploy n8n on Render

The `render.yaml` Blueprint creates one n8n web service in regular mode, Render Postgres, and a private backup service in Singapore. The services use paid compute plans. Review the estimated charges in Render before applying the Blueprint. Queue workers and Key Value can be added later.

## Deploy

1. Push this repository to GitHub. Make sure `render.yaml`, `Dockerfile`, `custom-nodes/`, and `scripts/` are included.
2. Open [Render Dashboard](https://dashboard.render.com/), choose **New → Blueprint**, and connect the repository and branch containing `render.yaml`.
3. Review the services and plans, then apply the Blueprint. Render builds the n8n and backup images and provisions the database.
4. Open the URL of **n8n-web** after its health check passes and complete owner setup. Webhook URLs use the Render hostname automatically.

The Blueprint generates shared encryption, reader, and backup secrets in the `n8n-shared-settings` environment group. Keep the encryption key safe. The web service uses a 1 CPU / 2 GB plan with a 1024 MB JavaScript heap limit.

For an existing Blueprint, sync the updated configuration. Render keeps removed resources intact. After verifying n8n works, review and manually delete the old worker and Key Value in the Dashboard if they are no longer needed. Preserve the existing Postgres database and encryption key.

## Community packages

Install trusted packages from **Instance settings → Community nodes** as the owner. The web service has a 1 GB persistent disk mounted at `/home/node/.n8n` to preserve installed packages across redeploys. If upgrading from the previous Blueprint, remove `N8N_COMMUNITY_PACKAGES_MANAGED_BY_ENV` or set it to `false` in the environment group and web service before using the UI. Check existing packages before restarting.

## Existing data and backups

This Blueprint creates a new database. Local Docker volumes and workflows do not transfer automatically. To migrate an existing instance, take a PostgreSQL dump and preserve its `N8N_ENCRYPTION_KEY`, restore into the target database, and set the shared encryption key to the original before starting n8n with the restored data. Also preserve any required local files and custom packages.

The **n8n Database Viewer** node connects automatically on Render. Its **Full PostgreSQL Backup** operation returns a `.dump` file in the execution output. **Export Workflows and Credentials** returns JSON files, with credentials encrypted. Store backups securely outside Render and retain the encryption key separately. PostgreSQL dumps exclude local files and the encryption key.

The viewer provisions a read-only PostgreSQL role on startup. The database user supplied by Render must be allowed to create roles and grant access to its tables. If startup fails, inspect the web and worker logs for the role provisioning error.

For a custom domain, set `N8N_PUBLIC_HOSTNAME` to the domain without `https://` in web settings, then redeploy. Configure the domain in Render first.
