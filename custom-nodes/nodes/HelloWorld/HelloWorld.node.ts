import type { IExecuteFunctions, INodeExecutionData, INodeType, INodeTypeDescription } from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

export class HelloWorld implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Hello World',
		name: 'helloWorld',
		group: ['transform'],
		version: 1,
		description: 'Returns a greeting for each incoming item',
		defaults: {
			name: 'Hello World',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		properties: [
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: 'n8n',
				placeholder: 'Ada',
				description: 'Name to include in the greeting',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const output = items.map((item, index) => {
			const name = this.getNodeParameter('name', index) as string;
			return {
				json: {
					...item.json,
					greeting: `Hello, ${name}!`,
				},
				pairedItem: { item: index },
			};
		});

		return [output];
	}
}
