const { spawn } = require('node:child_process');
const { createReadStream, createWriteStream } = require('node:fs');
const { mkdtemp, rm, stat } = require('node:fs/promises');
const { timingSafeEqual } = require('node:crypto');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pipeline } = require('node:stream/promises');
const http = require('node:http');

const token = process.env.N8N_DB_BACKUP_TOKEN;
if (!token) throw new Error('N8N_DB_BACKUP_TOKEN is required');

let backupInProgress = false;

function tokenMatches(authorization) {
	if (!authorization?.startsWith('Bearer ')) return false;
	const supplied = Buffer.from(authorization.slice(7));
	const expected = Buffer.from(token);
	return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function createBackup(response) {
	if (backupInProgress) {
		response.writeHead(409, { 'Content-Type': 'text/plain; charset=utf-8' });
		response.end('A database backup is already running');
		return;
	}

	backupInProgress = true;
	let directory;
	try {
		directory = await mkdtemp(join(tmpdir(), 'n8n-db-backup-'));
		const outputPath = join(directory, 'n8n-postgres.dump');
		const args = [
			'--format=custom',
			'--no-owner',
			'--no-acl',
			'--host', process.env.PGHOST,
			'--port', process.env.PGPORT || '5432',
			'--username', process.env.PGUSER,
			'--dbname', process.env.PGDATABASE,
		];
		const child = spawn('pg_dump', args, {
			env: { ...process.env, PGPASSWORD: process.env.PGPASSWORD },
			stdio: ['ignore', 'pipe', 'pipe'],
		});
		let stderr = '';
		child.stderr.setEncoding('utf8');
		child.stderr.on('data', (chunk) => { stderr = (stderr + chunk).slice(-4000); });
		const exit = new Promise((resolve, reject) => {
			child.on('error', reject);
			child.on('close', resolve);
		});
		await Promise.all([
			pipeline(child.stdout, createWriteStream(outputPath, { mode: 0o600 })),
			exit,
		]);
		const exitCode = await exit;
		if (exitCode !== 0) throw new Error(stderr || `pg_dump exited with code ${exitCode}`);

		const { size } = await stat(outputPath);
		const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
		response.writeHead(200, {
			'Content-Type': 'application/octet-stream',
			'Content-Length': size,
			'Content-Disposition': `attachment; filename="n8n-postgres-${timestamp}.dump"`,
			'Cache-Control': 'no-store',
		});
		await pipeline(createReadStream(outputPath), response);
	} catch (error) {
		if (!response.headersSent) {
			response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
			response.end(`Database backup failed: ${error.message}`);
		} else {
			response.destroy(error);
		}
	} finally {
		backupInProgress = false;
		if (directory) await rm(directory, { recursive: true, force: true });
	}
}

const server = http.createServer((request, response) => {
	if (request.method === 'GET' && request.url === '/healthz') {
		response.writeHead(200, { 'Content-Type': 'application/json' });
		response.end('{"status":"ok"}');
		return;
	}
	if (request.method !== 'POST' || request.url !== '/backup') {
		response.writeHead(404);
		response.end();
		return;
	}
	if (!tokenMatches(request.headers.authorization)) {
		response.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
		response.end('Unauthorized');
		return;
	}
	void createBackup(response);
});

server.listen(8787, '0.0.0.0');
