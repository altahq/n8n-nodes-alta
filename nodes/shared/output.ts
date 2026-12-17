import type { IDataObject, INodeProperties } from 'n8n-workflow';

export const FieldsByResource: Record<string, { simplified: string[]; extra: string[] }> = {
	person: {
		simplified: [
			'id',
			'firstName',
			'lastName',
			'email',
			'title',
			'linkedinUrl',
			'phoneNumber',
			'companyId',
			'city',
			'country',
		],
		extra: ['state', 'photoUrl', 'customFields', 'createdAt', 'updatedAt'],
	},
	emailMessage: {
		simplified: [
			'id',
			'subject',
			'text',
			'from',
			'sentAt',
			'type',
			'emailThreadId',
			'prospectId',
			'personId',
			'repId',
		],
		extra: ['body', 'recipients', 'status', 'createdAt', 'updatedAt'],
	},
	linkedinMessage: {
		simplified: [
			'id',
			'text',
			'type',
			'happenedAt',
			'conversationId',
			'prospectId',
			'personId',
			'repId',
		],
		extra: ['status', 'createdAt', 'updatedAt'],
	},
	call: {
		simplified: [
			'id',
			'callType',
			'from',
			'to',
			'startedAt',
			'endedAt',
			'duration',
			'disposition',
			'summary',
			'prospectId',
		],
		extra: ['personId', 'customFields', 'createdAt', 'updatedAt'],
	},
};

export const pickFields = (record: IDataObject, fields: string[]): IDataObject =>
	Object.fromEntries(
		fields.filter((field) => record[field] !== undefined).map((field) => [field, record[field]]),
	);

export const simplify = (record: IDataObject, resource: string): IDataObject => {
	const simplified = pickFields(record, FieldsByResource[resource].simplified);
	const sender = simplified.from as IDataObject | string | null | undefined;

	return sender && typeof sender === 'object' ? { ...simplified, from: sender.email } : simplified;
};

export const simplifyProperty: INodeProperties = {
	displayName: 'Simplify',
	name: 'simplify',
	type: 'boolean',
	default: true,
	description: 'Whether to return a simplified version of the response instead of the raw data',
};

export const campaignProperty: INodeProperties = {
	displayName: 'Campaign',
	name: 'campaignId',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			typeOptions: { searchListMethod: 'searchCampaigns', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 3f2b1c9e-5d7a-4e8f-9b0c-1a2d3e4f5a6b',
		},
	],
};

export const getLocatorValue = (locator: unknown): string => {
	const value =
		typeof locator === 'object' && locator !== null && 'value' in locator ? locator.value : locator;
	return String(value ?? '').trim();
};
