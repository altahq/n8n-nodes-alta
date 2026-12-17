import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { FieldsByResource, getLocatorValue, pickFields, simplify } from '../shared/output';
import {
	altaRequest,
	altaRequestAll,
	getServerMessage,
	searchCampaigns,
} from '../shared/transport';
import { buildProspect, normalizeDncIdentifier } from '../shared/validation';
import { altaProperties } from './properties';

const DoNotContactPath = '/dnc/communication-opt-outs';

const PathByResource: Record<string, string> = {
	call: '/calls',
	campaign: '/campaigns',
	doNotContact: DoNotContactPath,
	emailMessage: '/inbox/email/messages',
	linkedinMessage: '/inbox/linkedin/messages',
	person: '/persons',
	prospect: '/prospects',
};

type BatchEntry = {
	itemIndex: number;
	path: string;
	listName: string;
	record: IDataObject;
	options: IDataObject;
	output: IDataObject;
};

const MaxBatchSizeByOperation: Record<string, number> = {
	addProspects: 20,
	add: 500,
};

function getId(this: IExecuteFunctions, resource: string, itemIndex: number): string {
	const id = getLocatorValue(this.getNodeParameter(`${resource}Id`, itemIndex, ''));

	if (!id) {
		throw new NodeOperationError(this.getNode(), `The ID of the ${resource} is empty`, {
			itemIndex,
			description: 'Choose a value, or check the expression that fills this parameter.',
		});
	}

	return encodeURIComponent(id);
}

function getFilters(this: IExecuteFunctions, itemIndex: number): IDataObject {
	const filters = this.getNodeParameter('filters', itemIndex, {}) as IDataObject;

	return Object.fromEntries(
		Object.entries(filters)
			.map(([name, value]) => [name, name === 'campaignId' ? getLocatorValue(value) : value])
			.filter(([, value]) => value !== '' && value !== false && value !== undefined),
	) as IDataObject;
}

function formatRecord(
	this: IExecuteFunctions,
	resource: string,
	itemIndex: number,
	record: IDataObject,
): IDataObject {
	if (!FieldsByResource[resource]) return record;

	const output = this.getNodeParameter('output', itemIndex, '') as string;
	if (output === 'selectedFields') {
		const fields = this.getNodeParameter('outputFields', itemIndex, []) as string[];
		return pickFields(record, ['id', ...fields]);
	}

	const isSimplified = output
		? output === 'simplified'
		: (this.getNodeParameter('simplify', itemIndex, false) as boolean);

	return isSimplified ? simplify(record, resource) : record;
}

async function runOperation(
	this: IExecuteFunctions,
	resource: string,
	operation: string,
	itemIndex: number,
): Promise<IDataObject[]> {
	const path = PathByResource[resource];

	if (operation === 'getAll') {
		const limit = this.getNodeParameter('returnAll', itemIndex)
			? Infinity
			: (this.getNodeParameter('limit', itemIndex) as number);
		const filters = getFilters.call(this, itemIndex);
		const records = await altaRequestAll.call(this, path, filters, limit, itemIndex);
		return records.map((record) => formatRecord.call(this, resource, itemIndex, record));
	}

	if (operation === 'delete') {
		await altaRequest.call(this, 'DELETE', path, {
			body: {
				identifier: String(this.getNodeParameter('identifier', itemIndex)).trim(),
				identifierType: this.getNodeParameter('identifierType', itemIndex) as string,
			},
			itemIndex,
		});
		return [{ deleted: true }];
	}

	const id = getId.call(this, resource, itemIndex);

	if (operation === 'get') {
		const record = await altaRequest.call(this, 'GET', `${path}/${id}`, { itemIndex });
		return [formatRecord.call(this, resource, itemIndex, record as IDataObject)];
	}

	const prospectsOption = `${operation}Prospects`;
	const body =
		resource === 'campaign'
			? { [prospectsOption]: this.getNodeParameter(prospectsOption, itemIndex) as boolean }
			: undefined;
	await altaRequest.call(this, 'POST', `${path}/${id}/${operation}`, { body, itemIndex });
	return [{ success: true, id: decodeURIComponent(id) }];
}

function readProspect(this: IExecuteFunctions, itemIndex: number): BatchEntry {
	const campaignId = getId.call(this, 'campaign', itemIndex);
	const { customFields, ...additionalFields } = this.getNodeParameter(
		'additionalFields',
		itemIndex,
	) as IDataObject & { customFields?: { field?: Array<{ name: string; value: string }> } };
	const record = buildProspect({
		...Object.fromEntries(
			(customFields?.field ?? [])
				.filter(({ name }) => name.trim())
				.map(({ name, value }) => [name.trim(), value]),
		),
		email: this.getNodeParameter('email', itemIndex) as string,
		firstName: this.getNodeParameter('firstName', itemIndex) as string,
		lastName: this.getNodeParameter('lastName', itemIndex) as string,
		company: this.getNodeParameter('company', itemIndex) as string,
		linkedinUrl: this.getNodeParameter('linkedinUrl', itemIndex) as string,
		...additionalFields,
	});

	return {
		itemIndex,
		path: `${PathByResource.campaign}/${campaignId}/prospects`,
		listName: 'data',
		record,
		options: {},
		output: { sent: true, campaignId: decodeURIComponent(campaignId), ...record },
	};
}

function readDoNotContactEntry(this: IExecuteFunctions, itemIndex: number): BatchEntry {
	const identifierType = this.getNodeParameter('identifierType', itemIndex) as string;
	const identifier = normalizeDncIdentifier(
		identifierType,
		this.getNodeParameter('identifier', itemIndex),
	);
	const record = { identifier, identifierType };

	return {
		itemIndex,
		path: DoNotContactPath,
		listName: 'identifiers',
		record,
		options: {
			pauseActiveProspects: this.getNodeParameter(
				'pauseActiveProspects',
				itemIndex,
				true,
			) as boolean,
		},
		output: { sent: true, ...record },
	};
}

const toBatches = (entries: BatchEntry[], maxSize: number): BatchEntry[][] => {
	const openBatches = new Map<string, BatchEntry[]>();
	const batches: BatchEntry[][] = [];

	for (const entry of entries) {
		const key = JSON.stringify([entry.path, entry.options]);
		const openBatch = openBatches.get(key);

		if (openBatch && openBatch.length < maxSize) {
			openBatch.push(entry);
			continue;
		}

		const batch = [entry];
		openBatches.set(key, batch);
		batches.push(batch);
	}

	return batches;
};

async function sendBatch(this: IExecuteFunctions, batch: BatchEntry[]): Promise<void> {
	const [{ itemIndex, path, listName, options }] = batch;
	const response = await altaRequest.call(this, 'POST', path, {
		body: { [listName]: batch.map(({ record }) => record), ...options },
		itemIndex,
	});
	const rejection = getServerMessage(response);

	if (rejection) {
		throw new NodeOperationError(this.getNode(), `Alta did not accept this: ${rejection}`, {
			itemIndex,
			description: rejection.includes('audience list')
				? 'Open the campaign in Alta, set up its audience, then run the node again.'
				: `Nobody from this request was sent. It held ${batch.length} input item(s), starting at item ${itemIndex}. Correct the values and run the node again.`,
		});
	}
}

export class Alta implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Alta',
		name: 'alta',
		icon: { light: 'file:../../icons/alta.svg', dark: 'file:../../icons/alta.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Work with campaigns, prospects, replies and calls in Alta',
		defaults: { name: 'Alta' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'altaApi', required: true }],
		properties: altaProperties,
	};

	methods = { listSearch: { searchCampaigns } };

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;
		const maxBatchSize = MaxBatchSizeByOperation[operation];
		const results: INodeExecutionData[][] = items.map(() => []);

		const fail = (error: Error, itemIndexes: number[]) => {
			if (!this.continueOnFail()) {
				if (error instanceof NodeOperationError || 'httpCode' in error) throw error;
				throw new NodeOperationError(this.getNode(), error, { itemIndex: itemIndexes[0] });
			}
			itemIndexes.forEach((item) => {
				results[item] = [{ json: { error: error.message }, pairedItem: { item } }];
			});
		};

		if (!maxBatchSize) {
			for (let item = 0; item < items.length; item++) {
				try {
					const records = await runOperation.call(this, resource, operation, item);
					results[item] = records.map((json) => ({ json, pairedItem: { item } }));
				} catch (error) {
					fail(error, [item]);
				}
			}
			return [results.flat()];
		}

		const entries: BatchEntry[] = [];
		for (let item = 0; item < items.length; item++) {
			try {
				const read = operation === 'addProspects' ? readProspect : readDoNotContactEntry;
				entries.push(read.call(this, item));
			} catch (error) {
				fail(error, [item]);
			}
		}

		for (const batch of toBatches(entries, maxBatchSize)) {
			try {
				await sendBatch.call(this, batch);
				batch.forEach(({ itemIndex, output }) => {
					results[itemIndex] = [{ json: output, pairedItem: { item: itemIndex } }];
				});
			} catch (error) {
				fail(
					error,
					batch.map(({ itemIndex }) => itemIndex),
				);
			}
		}

		return [results.flat()];
	}
}
