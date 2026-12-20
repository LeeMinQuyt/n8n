# Render Free deployment

The Blueprint runs one n8n web service on Free compute. It creates no database, worker, Redis, disk or backup service. Supply a PostgreSQL database separately. The configuration targets light workloads and does not guarantee operation within 512 MB.

## Before changing an existing deployment

1. Back up the existing PostgreSQL database and securely preserve the exact `N8N_ENCRYPTION_KEY`. If the old instance generated a key in `/home/node/.n8n/config`, recover it before any redeploy or disk removal. Credentials cannot be decrypted without the original key.
2. Export or back up any files and community packages on the old persistent disk. PostgreSQL does not contain those files.
3. Create a free external PostgreSQL database, for example [Neon Free](https://neon.com/docs/introduction/plans). Choose a nearby region and use the direct TLS connection string. Restore the dump if migrating. Never paste secrets into Git.
4. Set `DATABASE_URL` in Render to the external connection string and retain the original `N8N_ENCRYPTION_KEY` in the environment group. Verify both before syncing. A new deployment can use a newly generated key. The entrypoint refuses to start without both.
5. Review the Blueprint changes in Render. Existing resources removed from the Blueprint are retained. After verifying the new instance and backups, manually review and remove unused paid resources to stop their charges. A service with an attached disk may need the disk removed before switching to Free. Preserve its contents first.

## Deploy and verify

1. Push the repository when the database and key are ready. Connect or sync the Blueprint on the intended branch. Choose Free for the web service. Do not apply a paid plan.
2. Set `DATABASE_URL` as a secret. Use a direct PostgreSQL URL with TLS and a valid certificate. The entrypoint maps its host, port, user, password and database to n8n variables and enables certificate verification.
3. Render provides `RENDER_EXTERNAL_URL`. The entrypoint derives `N8N_WEBHOOK_URL` and `N8N_EDITOR_BASE_URL` from it. For a custom HTTPS domain, set `N8N_WEBHOOK_URL` and optionally `N8N_EDITOR_BASE_URL` in Render.
4. Check deployment logs and the health endpoint. Open the editor and verify an existing credential and a test webhook. Use the production webhook URL from an active workflow in Zalo.
5. In Render Metrics, watch peak memory during startup and executions. Free plan monitoring availability may vary. Look for OOM or restarts in logs. The 320 MB V8 old-space cap leaves nominal headroom for native allocations and subprocesses. Actual total RSS can exceed 512 MB. Avoid large payloads and simultaneous manual runs.

## Settings and limitations

Production concurrency is 1. Manual and sub-workflow executions are outside that limit. Successful and manual execution data are not saved by default. Errors are saved, with pruning at 72 hours or 500 executions. Workflow-level settings may override defaults. Binary data uses PostgreSQL, so large files consume database space and memory. Export important debug information separately.

Python is disabled. JavaScript Code nodes remain available for compatibility. n8n 3.x defaults to the deprecated internal runner when no mode is configured. External mode requires a matching separate runner and is recommended by n8n for production isolation. This free configuration accepts the internal-mode warning and its security risk. Restrict editor access to trusted users. Disable Code nodes only after checking existing workflows. No Python or external runner is installed.

In 3.5.6, the internal runner checks for Python even when Python Code execution is disabled. The missing-Python warning may remain. It does not require installing Python.

The custom nodes are baked into the image. UI-installed community packages on Render Free are ephemeral and can disappear on restart. Bake required trusted packages into the image before relying on them. The database viewer requires separately provisioned read-only credentials. Its remote TLS setting can be enabled with `N8N_DB_VIEWER_SSL=true`. The full-backup operation requires the optional local backup endpoint and is unavailable by default on Render. Use an external `pg_dump` for full backups and store them securely outside Render. Use a PostgreSQL client at least as new as the server, for example `pg_dump --format=custom --file=n8n-backup.dump "$DATABASE_URL"` in a shell with the secret already set. Preserve the encryption key separately. Test restores on a separate database.

Render Free spins down after 15 minutes without inbound traffic and may take about a minute to wake. Zalo can time out or lose a delivery if it does not retry. Check Zalo's documented retry behavior and use event IDs for deduplication where appropriate. No Zalo workflow logic was changed. Scheduled triggers cannot be relied on while asleep. Render provides 750 free instance hours per workspace per month and may suspend services for usage limits. See [Render Free limits](https://render.com/docs/free).

Render Free Postgres expires 30 days after creation, with a 14-day upgrade grace period before deletion. Avoid it for durable data. [Neon Free limits](https://neon.com/docs/introduction/plans) currently include 1 GB per project, 100 CU-hours and 5 GB public transfer per month. Compute scales to zero after inactivity and quotas can suspend access. Check current limits before use. Frequent n8n database polling may consume compute even when idle.

If 512 MB is insufficient or webhook reliability is critical, run the local Docker Compose stack on an existing always-on machine and expose it through a secure HTTPS reverse proxy or tunnel. Availability and electricity depend on that machine. Consider a lightweight webhook handler in the existing main application for simple integrations. No free hosting option guarantees continuous delivery.

## Environment cleanup on an existing service

Keep `N8N_ENCRYPTION_KEY` and set the secret `DATABASE_URL`. The Blueprint sets `NODE_OPTIONS=--max-old-space-size=320`, `EXECUTIONS_MODE=regular`, `N8N_PYTHON_ENABLED=false`, `N8N_CONCURRENCY_PRODUCTION_LIMIT=1`, execution retention settings and a two-connection database pool. Remove old `N8N_RUNNERS_MODE`, `N8N_RUNNERS_ENABLED`, `WEBHOOK_URL`, `RENDER_DATABASE_URL`, `RENDER_REDIS_URL`, `QUEUE_BULL_REDIS_*`, `N8N_DB_BACKUP_HOST` and unused backup tokens after confirming no old service needs them. Remove stale database and URL overrides if they conflict with the new settings. The entrypoint derives the HTTPS URL automatically unless overridden.

To check the local build, run `docker compose config --quiet`, `docker compose build n8n`, and `node --test scripts/render/environment.test.cjs`. The shell-quoting test runs on Linux. For a running local container, use `docker stats` to inspect total memory. On Render, compare memory metrics and restart logs during a representative webhook burst. Test against a copy of the database before migrating live data.

## References

- [n8n memory guidance](https://docs.n8n.io/hosting/scaling/memory-errors/)
- [n8n execution settings](https://docs.n8n.io/hosting/configuration/environment-variables/executions/)
- [n8n task runners](https://docs.n8n.io/hosting/configuration/task-runners/)
- [n8n reverse proxy URLs](https://docs.n8n.io/hosting/configuration/configuration-examples/webhook-url/)
- [Render free limitations](https://render.com/docs/free)
