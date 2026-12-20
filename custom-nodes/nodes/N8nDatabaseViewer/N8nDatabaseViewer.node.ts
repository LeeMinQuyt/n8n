import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

type QueryResult = { rows: IDataObject[] };
type ReadOnlyPool = {
	query: (sql: string, values?: unknown[]) => Promise<QueryResult>;
	end: () => Promise<void>;
};

const { Pool } = require('pg') as {
	Pool: new (options: Record<string, unknown>) => ReadOnlyPool;
};

const runN8nCli = (args: string[], allowNoCredentials = false) =>
	new Promise<void>((resolve, reject) => {
		execFile('/usr/local/bin/n8n', args, { timeout: 120000 }, (error, stdout, stderr) => {
			if (!error) {
				resolve();
				return;
			}
			const output = `${stdout}\n${stderr}`;
			if (allowNoCredentials && /No credentials found with specified filters/i.test(output)) {
				resolve();
				return;
			}
			reject(new Error(output.trim() || error.message));
		});
	});

export class N8nDatabaseViewer implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'n8n Database Viewer',
		name: 'n8nDatabaseViewer',
		group: ['input'],
		version: 1,
		description: 'Browse n8n PostgreSQL data and export backups without separate credentials',
		defaults: { name: 'n8n Database Viewer' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'List Tables',
						value: 'listTables',
						description: 'List tables outside PostgreSQL system schemas',
						action: 'List tables',
					},
					{
						name: 'Read Rows',
						value: 'readRows',
						description: 'Read a limited number of rows from one table',
						action: 'Read rows from a table',
					},
					{
						name: 'Full PostgreSQL Backup',
						value: 'fullBackup',
						description: 'Create a downloadable full database backup',
						action: 'Back up the full PostgreSQL database',
					},
					{
						name: 'Export Workflows and Credentials',
						value: 'exportN8nData',
						description: 'Export workflow and encrypted credential JSON files',
						action: 'Export workflows and credentials',
					},
				],
				default: 'listTables',
			},
			{
				displayName: 'Schema',
				name: 'schema',
				type: 'string',
				default: 'public',
				required: true,
				displayOptions: { show: { operation: ['readRows'] } },
			},
			{
				displayName: 'Table',
				name: 'table',
				type: 'string',
				default: 'workflow_entity',
				required: true,
				displayOptions: { show: { operation: ['readRows'] } },
			},
			{
				displayName: 'Row Limit',
				name: 'limit',
				type: 'number',
				default: 100,
				typeOptions: { minValue: 1, maxValue: 500 },
				displayOptions: { show: { operation: ['readRows'] } },
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const operation = this.getNodeParameter('operation', 0) as string;

		if (operation === 'fullBackup') {
			const backupUrl = process.env.N8N_DB_BACKUP_URL;
			const backupToken = process.env.N8N_DB_BACKUP_TOKEN;
			if (!backupUrl || !backupToken) {
				throw new NodeOperationError(this.getNode(), 'Full database backup is not configured in the n8n environment');
			}

			const response = await fetch(`${backupUrl.replace(/\/$/, '')}/backup`, {
				method: 'POST',
				headers: { Authorization: `Bearer ${backupToken}` },
			});
			if (!response.ok) {
				throw new NodeOperationError(this.getNode(), `Database backup failed: ${await response.text()}`);
			}

			const buffer = Buffer.from(await response.arrayBuffer());
			const filename = `n8n-postgres-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`;
			const binary = await this.helpers.prepareBinaryData(buffer, filename, 'application/octet-stream');
			return [[{ json: { backupType: 'postgres-custom-format', filename, sizeBytes: buffer.length }, binary: { data: binary } }]];
		}

		if (operation === 'exportN8nData') {
			const exportDirectory = await mkdtemp(join(tmpdir(), 'n8n-export-'));
			const workflowsDirectory = join(exportDirectory, 'workflows');
			const credentialsDirectory = join(exportDirectory, 'credentials');
			try {
				await runN8nCli(['export:workflow', '--backup', `--output=${workflowsDirectory}`]);
				await runN8nCli(['export:credentials', '--backup', `--output=${credentialsDirectory}`], true);
				const files: INodeExecutionData[] = [];
				for (const [kind, directory] of [
					['workflow', workflowsDirectory],
					['credential-encrypted', credentialsDirectory],
				] as const) {
					for (const filename of await readdir(directory)) {
						const contents = await readFile(join(directory, filename));
						const binary = await this.helpers.prepareBinaryData(contents, filename, 'application/json');
						files.push({ json: { backupType: kind, filename }, binary: { data: binary } });
					}
				}
				files.unshift({
					json: {
						backupType: 'n8n-json-backup-manifest',
						workflowFiles: files.filter((item) => item.json.backupType === 'workflow').length,
						encryptedCredentialFiles: files.filter((item) => item.json.backupType === 'credential-encrypted').length,
					},
				});
				return [files];
			} finally {
				await rm(exportDirectory, { recursive: true, force: true });
			}
		}

		const { N8N_DB_VIEWER_HOST, N8N_DB_VIEWER_PORT, N8N_DB_VIEWER_DATABASE, N8N_DB_VIEWER_USER, N8N_DB_VIEWER_PASSWORD } = process.env;
		if (!N8N_DB_VIEWER_HOST || !N8N_DB_VIEWER_DATABASE || !N8N_DB_VIEWER_USER || !N8N_DB_VIEWER_PASSWORD) {
			throw new NodeOperationError(
				this.getNode(),
				'The n8n Database Viewer is missing its internal PostgreSQL environment configuration',
			);
		}

		const pool = new Pool({
			host: N8N_DB_VIEWER_HOST,
			port: Number(N8N_DB_VIEWER_PORT || 5432),
			database: N8N_DB_VIEWER_DATABASE,
			user: N8N_DB_VIEWER_USER,
			password: N8N_DB_VIEWER_PASSWORD,
			ssl: process.env.N8N_DB_VIEWER_SSL === 'true' ? { rejectUnauthorized: true } : false,
			connectionTimeoutMillis: 5000,
			query_timeout: 10000,
			statement_timeout: 10000,
			max: 1,
		});

		try {
			let rows: IDataObject[];

			if (operation === 'listTables') {
				const result = await pool.query(
					`SELECT table_schema AS "schema", table_name AS "table", table_type AS "type"
					 FROM information_schema.tables
					 WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
					 ORDER BY table_schema, table_name`,
				);
				rows = result.rows;
			} else {
				const schema = this.getNodeParameter('schema', 0) as string;
				const table = this.getNodeParameter('table', 0) as string;
				const limit = Math.min(500, Math.max(1, Number(this.getNodeParameter('limit', 0)) || 100));
				const exists = await pool.query(
					`SELECT 1 FROM information_schema.tables
					 WHERE table_schema = $1 AND table_name = $2 LIMIT 1`,
					[schema, table],
				);

				if (exists.rows.length === 0) {
					throw new NodeOperationError(this.getNode(), `Table "${schema}"."${table}" was not found`);
				}

				const quoteIdentifier = (identifier: string) => `"${identifier.replace(/"/g, '""')}"`;
				const result = await pool.query(
					`SELECT * FROM ${quoteIdentifier(schema)}.${quoteIdentifier(table)} LIMIT $1`,
					[limit],
				);
				rows = result.rows;
			}

			return [rows.map((json) => ({ json }))];
		} catch (error) {
			if (error instanceof NodeOperationError) throw error;
			throw new NodeOperationError(this.getNode(), error as Error);
		} finally {
			await pool.end();
		}
	}
}
