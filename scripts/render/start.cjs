const { spawn } = require('node:child_process');
const { Pool } = require('pg');

function required(name) {
	const value = process.env[name];
	if (!value) throw new Error(`Missing ${name}`);
	return value;
}

async function configure() {
	const database = new URL(required('RENDER_DATABASE_URL'));
	const redis = new URL(required('RENDER_REDIS_URL'));
	const readerPassword = required('N8N_READER_PASSWORD');
	const readerUser = process.env.N8N_READER_USER || 'n8n_reader';
	const user = decodeURIComponent(database.username);
	const password = decodeURIComponent(database.password);
	const dbName = decodeURIComponent(database.pathname.slice(1));
	Object.assign(process.env, {
		EXECUTIONS_MODE: 'queue',
		DB_TYPE: 'postgresdb',
		DB_POSTGRESDB_HOST: database.hostname,
		DB_POSTGRESDB_PORT: database.port || '5432',
		DB_POSTGRESDB_DATABASE: dbName,
		DB_POSTGRESDB_USER: user,
		DB_POSTGRESDB_PASSWORD: password,
		QUEUE_BULL_REDIS_HOST: redis.hostname,
		QUEUE_BULL_REDIS_PORT: redis.port || '6379',
		N8N_DB_VIEWER_HOST: database.hostname,
		N8N_DB_VIEWER_PORT: database.port || '5432',
		N8N_DB_VIEWER_DATABASE: dbName,
		N8N_DB_VIEWER_USER: readerUser,
		N8N_DB_VIEWER_PASSWORD: readerPassword,
		N8N_DB_BACKUP_URL: `http://${required('N8N_DB_BACKUP_HOST')}`,
		N8N_PORT: '5678',
		N8N_LISTEN_ADDRESS: '0.0.0.0',
		N8N_PROTOCOL: 'https',
		N8N_PROXY_HOPS: '1',
	});
	if (redis.password) process.env.QUEUE_BULL_REDIS_PASSWORD = decodeURIComponent(redis.password);
	if (redis.username) process.env.QUEUE_BULL_REDIS_USERNAME = decodeURIComponent(redis.username);
	const hostname = process.env.N8N_PUBLIC_HOSTNAME || process.env.RENDER_EXTERNAL_HOSTNAME;
	if (hostname) {
		process.env.N8N_HOST = hostname;
		process.env.WEBHOOK_URL = `https://${hostname}/`;
		process.env.N8N_EDITOR_BASE_URL = `https://${hostname}/`;
	}

	// Serialize role provisioning when the web and worker start together.
	const pool = new Pool({ connectionString: database.toString(), connectionTimeoutMillis: 15000 });
	const client = await pool.connect();
	try {
		await client.query('BEGIN');
		await client.query('SELECT pg_advisory_xact_lock(74193821)');
		const role = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [readerUser]);
		const roleStatement = await client.query(
			"SELECT format($1, $2::text, $3::text) AS sql",
			[role.rowCount ? 'ALTER ROLE %I LOGIN PASSWORD %L' : 'CREATE ROLE %I LOGIN PASSWORD %L', readerUser, readerPassword],
		);
		await client.query(roleStatement.rows[0].sql);
		const grants = await client.query(
			"SELECT format('GRANT USAGE ON SCHEMA public TO %I', $1::text) AS a, format('GRANT SELECT ON ALL TABLES IN SCHEMA public TO %I', $1::text) AS b, format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT SELECT ON TABLES TO %I', $2::text, $1::text) AS c",
			[readerUser, user],
		);
		for (const statement of Object.values(grants.rows[0])) await client.query(statement);
		await client.query('COMMIT');
	} catch (error) {
		await client.query('ROLLBACK');
		throw error;
	} finally {
		client.release();
		await pool.end();
	}
}

const setup = process.env.RENDER_DATABASE_URL ? configure() : Promise.resolve();
setup.then(() => {
	const child = spawn('/docker-entrypoint.sh', process.argv.slice(2), { stdio: 'inherit', env: process.env });
	for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal));
	child.on('error', (error) => { console.error(error.message); process.exit(1); });
	child.on('exit', (code) => process.exit(code ?? 1));
}).catch((error) => {
	console.error(`Render startup failed: ${error.message}`);
	process.exit(1);
});
