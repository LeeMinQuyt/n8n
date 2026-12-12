import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

type QueryResult = { rows: IDataObject[] };
type ReadOnlyPool = {
	query: (sql: string, values?: unknown[]) => Promise<QueryResult>;
	end: () => Promise<void>;
};

const { Pool } = require('pg') as {
	Pool: new (options: Record<string, unknown>) => ReadOnlyPool;
};

export class N8nDatabaseViewer implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'n8n Database Viewer',
		name: 'n8nDatabaseViewer',
		group: ['input'],
		version: 1,
		description: 'Browse n8n PostgreSQL tables with a read-only account',
		defaults: { name: 'n8n Database Viewer' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'n8nDatabaseReadOnlyApi',
				required: true,
			},
		],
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
		const credentials = await this.getCredentials('n8nDatabaseReadOnlyApi');
		const pool = new Pool({
			host: credentials.host,
			port: Number(credentials.port),
			database: credentials.database,
			user: credentials.user,
			password: credentials.password,
			ssl: credentials.ssl ? { rejectUnauthorized: true } : false,
			connectionTimeoutMillis: 5000,
			query_timeout: 10000,
			statement_timeout: 10000,
			max: 1,
		});

		try {
			const operation = this.getNodeParameter('operation', 0) as string;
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
