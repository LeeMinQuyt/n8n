const database = new URL(process.env.RENDER_DATABASE_URL);
Object.assign(process.env, {
	PGHOST: database.hostname,
	PGPORT: database.port || '5432',
	PGDATABASE: decodeURIComponent(database.pathname.slice(1)),
	PGUSER: decodeURIComponent(database.username),
	PGPASSWORD: decodeURIComponent(database.password),
});
require('/usr/local/bin/n8n-db-backup.js');
