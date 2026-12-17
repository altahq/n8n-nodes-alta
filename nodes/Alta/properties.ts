import type { INodeProperties } from 'n8n-workflow';
import { campaignProperty, FieldsByResource, simplifyProperty } from '../shared/output';

const IdPlaceholder = 'e.g. 3f2b1c9e-5d7a-4e8f-9b0c-1a2d3e4f5a6b';

const SimplifiableOperations = ['get', 'getAll'];

const resourceProperty: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{ name: 'Call', value: 'call' },
		{ name: 'Campaign', value: 'campaign' },
		{ name: 'Do Not Contact', value: 'doNotContact' },
		{ name: 'Email Message', value: 'emailMessage' },
		{ name: 'LinkedIn Message', value: 'linkedinMessage' },
		{ name: 'Person', value: 'person' },
		{ name: 'Prospect', value: 'prospect' },
	],
	default: 'campaign',
};

const operationProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['campaign'] } },
		options: [
			{
				name: 'Add Prospects',
				value: 'addProspects',
				description:
					'Send people to a campaign. If the campaign is active, outreach to them starts automatically. If it is a draft or paused, they only join the audience.',
				action: 'Add prospects to campaign',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Retrieve a campaign',
				action: 'Get campaign',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Retrieve a list of campaigns, newest first',
				action: 'Get many campaigns',
			},
			{
				name: 'Pause',
				value: 'pause',
				description: 'Pause an active campaign and stop its outreach until you resume it',
				action: 'Pause campaign',
			},
			{
				name: 'Resume',
				value: 'resume',
				description: 'Resume a paused campaign. Outreach to its prospects starts again.',
				action: 'Resume campaign',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['prospect'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Retrieve a prospect',
				action: 'Get prospect',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Retrieve a list of prospects, in no fixed order',
				action: 'Get many prospects',
			},
			{
				name: 'Pause',
				value: 'pause',
				description: 'Pause outreach to one prospect until you resume it',
				action: 'Pause prospect',
			},
			{
				name: 'Resume',
				value: 'resume',
				description: 'Resume outreach to a paused prospect',
				action: 'Resume prospect',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['person'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Retrieve the name and contact details of a person',
				action: 'Get person',
			},
		],
		default: 'get',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['doNotContact'] } },
		options: [
			{
				name: 'Add',
				value: 'add',
				description:
					'Add an email, domain, phone number or LinkedIn member to the Do Not Contact list',
				action: 'Add entry to do not contact list',
			},
			{
				name: 'Delete',
				value: 'delete',
				description: 'Delete an entry from the Do Not Contact list, so it can be contacted again',
				action: 'Delete entry from do not contact list',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Retrieve a list of Do Not Contact entries, newest first',
				action: 'Get many do not contact entries',
			},
		],
		default: 'add',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['emailMessage'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Retrieve an email message',
				action: 'Get email message',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Retrieve a list of email messages, newest first',
				action: 'Get many email messages',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['linkedinMessage'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Retrieve a LinkedIn message',
				action: 'Get linkedin message',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Retrieve a list of LinkedIn messages, newest first',
				action: 'Get many linkedin messages',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['call'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Retrieve a call',
				action: 'Get call',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Retrieve a list of calls, newest first',
				action: 'Get many calls',
			},
		],
		default: 'getAll',
	},
];

const idProperties: INodeProperties[] = [
	{
		...campaignProperty,
		required: true,
		displayOptions: {
			show: { resource: ['campaign'], operation: ['addProspects', 'get', 'pause', 'resume'] },
		},
	},
	{
		displayName: 'Prospect ID',
		name: 'prospectId',
		type: 'string',
		required: true,
		default: '',
		placeholder: IdPlaceholder,
		displayOptions: {
			show: { resource: ['prospect'], operation: ['get', 'pause', 'resume'] },
		},
	},
	{
		displayName: 'Person ID',
		name: 'personId',
		type: 'string',
		required: true,
		default: '',
		placeholder: IdPlaceholder,
		description: "The 'personId' of a prospect, message or call",
		displayOptions: { show: { resource: ['person'], operation: ['get'] } },
	},
	{
		displayName: 'Email Message ID',
		name: 'emailMessageId',
		type: 'string',
		required: true,
		default: '',
		placeholder: IdPlaceholder,
		displayOptions: { show: { resource: ['emailMessage'], operation: ['get'] } },
	},
	{
		displayName: 'LinkedIn Message ID',
		name: 'linkedinMessageId',
		type: 'string',
		required: true,
		default: '',
		placeholder: IdPlaceholder,
		displayOptions: { show: { resource: ['linkedinMessage'], operation: ['get'] } },
	},
	{
		displayName: 'Call ID',
		name: 'callId',
		type: 'string',
		required: true,
		default: '',
		placeholder: IdPlaceholder,
		displayOptions: { show: { resource: ['call'], operation: ['get'] } },
	},
];

const addProspectsDisplay = {
	show: { resource: ['campaign'], operation: ['addProspects'] },
};

const addProspectsProperties: INodeProperties[] = [
	{
		displayName:
			'Each input item is one person. If the campaign is active, outreach to them starts automatically.',
		name: 'addProspectsNotice',
		type: 'notice',
		default: '',
		displayOptions: addProspectsDisplay,
	},
	{
		displayName: 'Email',
		name: 'email',
		type: 'string',
		default: '',
		placeholder: 'e.g. nathan@example.com',
		description:
			"Each person needs an email, a LinkedIn URL, a LinkedIn profile ID or a phone number, or all of 'First Name', 'Last Name' and 'Company'",
		displayOptions: addProspectsDisplay,
	},
	{
		displayName: 'First Name',
		name: 'firstName',
		type: 'string',
		default: '',
		placeholder: 'e.g. Nathan',
		displayOptions: addProspectsDisplay,
	},
	{
		displayName: 'Last Name',
		name: 'lastName',
		type: 'string',
		default: '',
		placeholder: 'e.g. Smith',
		displayOptions: addProspectsDisplay,
	},
	{
		displayName: 'Company',
		name: 'company',
		type: 'string',
		default: '',
		placeholder: 'e.g. Example Inc',
		displayOptions: addProspectsDisplay,
	},
	{
		displayName: 'LinkedIn URL',
		name: 'linkedinUrl',
		type: 'string',
		default: '',
		placeholder: 'e.g. https://www.linkedin.com/in/nathan-smith',
		displayOptions: addProspectsDisplay,
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: addProspectsDisplay,
		options: [
			{
				displayName: 'Custom Fields',
				name: 'customFields',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				placeholder: 'Add Custom Field',
				default: {},
				description: 'Extra details to keep with the person in Alta',
				options: [
					{
						displayName: 'Field',
						name: 'field',
						values: [
							{
								displayName: 'Name',
								name: 'name',
								type: 'string',
								default: '',
								placeholder: 'e.g. leadSource',
							},
							{
								displayName: 'Value',
								name: 'value',
								type: 'string',
								default: '',
							},
						],
					},
				],
			},
			{
				displayName: 'Job Title',
				name: 'jobTitle',
				type: 'string',
				default: '',
				placeholder: 'e.g. Head of Sales',
			},
			{
				displayName: 'LinkedIn Profile ID',
				name: 'linkedinProfileId',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Phone Number',
				name: 'phoneNumber',
				type: 'string',
				default: '',
				placeholder: 'e.g. +12025550123',
				description: 'International format, starting with a plus sign',
			},
		],
	},
];

const pauseAndResumeProperties: INodeProperties[] = [
	{
		displayName: 'Pause Prospects',
		name: 'pauseProspects',
		type: 'boolean',
		default: false,
		description: 'Whether to also pause all active prospects in the campaign',
		displayOptions: { show: { resource: ['campaign'], operation: ['pause'] } },
	},
	{
		displayName: 'Resume Prospects',
		name: 'resumeProspects',
		type: 'boolean',
		default: false,
		description: 'Whether to also resume all paused prospects in the campaign',
		displayOptions: { show: { resource: ['campaign'], operation: ['resume'] } },
	},
];

const identifierTypeOptions = [
	{ name: 'Domain', value: 'domain' },
	{ name: 'Email', value: 'email' },
	{ name: 'LinkedIn', value: 'linkedin' },
	{ name: 'Phone', value: 'phone' },
];

const doNotContactProperties: INodeProperties[] = [
	{
		displayName: 'Identifier Type',
		name: 'identifierType',
		type: 'options',
		options: identifierTypeOptions,
		default: 'email',
		displayOptions: { show: { resource: ['doNotContact'], operation: ['add', 'delete'] } },
	},
	{
		displayName: 'Identifier',
		name: 'identifier',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. nathan@example.com',
		displayOptions: {
			show: {
				resource: ['doNotContact'],
				operation: ['add'],
				identifierType: ['domain', 'email'],
			},
		},
	},
	{
		displayName: 'LinkedIn Member ID',
		name: 'identifier',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 123456789',
		description:
			'The numeric LinkedIn member ID, digits only. Profile URLs are not accepted, because Alta matches only the member ID.',
		displayOptions: {
			show: {
				resource: ['doNotContact'],
				operation: ['add'],
				identifierType: ['linkedin'],
			},
		},
	},
	{
		displayName: 'Phone Number',
		name: 'identifier',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. +12025550123',
		description: 'International format, a plus sign and digits only',
		displayOptions: {
			show: {
				resource: ['doNotContact'],
				operation: ['add'],
				identifierType: ['phone'],
			},
		},
	},
	{
		displayName: 'Identifier',
		name: 'identifier',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. nathan@example.com',
		description: "The value to delete, exactly as 'Get Many' returns it",
		displayOptions: {
			show: { resource: ['doNotContact'], operation: ['delete'] },
		},
	},
	{
		displayName: 'Pause Active Prospects',
		name: 'pauseActiveProspects',
		type: 'boolean',
		default: true,
		description: 'Whether to pause running outreach to the people who match this entry',
		displayOptions: {
			show: {
				resource: ['doNotContact'],
				operation: ['add'],
				identifierType: ['domain', 'email', 'linkedin'],
			},
		},
	},
	{
		displayName:
			'Adding a phone number does not pause outreach that is already running. Pause the prospect as well if you need that.',
		name: 'phoneNotice',
		type: 'notice',
		default: '',
		displayOptions: {
			show: {
				resource: ['doNotContact'],
				operation: ['add'],
				identifierType: ['phone'],
			},
		},
	},
];

const listProperties: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { operation: ['getAll'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { operation: ['getAll'], returnAll: [false] } },
	},
];

const messageStatusFilter: INodeProperties = {
	displayName: 'Status',
	name: 'status',
	type: 'options',
	options: [
		{ name: 'Draft', value: 'draft' },
		{ name: 'Sent', value: 'sent' },
	],
	default: 'sent',
};

const messageTagFilter: INodeProperties = {
	displayName: 'Tag',
	name: 'tag',
	type: 'string',
	default: '',
	description: 'Return only messages of conversations with this tag',
};

const messageTypeFilter: INodeProperties = {
	displayName: 'Type',
	name: 'type',
	type: 'options',
	options: [
		{ name: 'Campaign', value: 'campaign', description: 'Sent by a campaign' },
		{ name: 'Manual', value: 'manual', description: 'Sent by a person on your team' },
		{ name: 'Received', value: 'received', description: 'Replies from prospects' },
		{ name: 'Reply Agent', value: 'reply_agent', description: 'Sent by the reply agent' },
	],
	default: 'received',
};

const prospectIdFilter: INodeProperties = {
	displayName: 'Prospect ID',
	name: 'prospectId',
	type: 'string',
	default: '',
	placeholder: IdPlaceholder,
};

const filterProperties: INodeProperties[] = [
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['campaign'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'Statuses',
				name: 'statuses',
				type: 'multiOptions',
				options: [
					{ name: 'Active', value: 'active' },
					{ name: 'Completed', value: 'completed' },
					{ name: 'Draft', value: 'draft' },
					{ name: 'Paused', value: 'paused' },
				],
				default: [],
			},
		],
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['prospect'], operation: ['getAll'] } },
		options: [campaignProperty],
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['doNotContact'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'Identifier Type',
				name: 'identifierType',
				type: 'options',
				options: identifierTypeOptions,
				default: 'email',
				description: "Domain entries are returned only when you choose 'Domain' here",
			},
			{
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
				placeholder: 'e.g. example.com',
				description: 'Return only entries that contain this text',
			},
		],
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['emailMessage'], operation: ['getAll'] } },
		options: [
			campaignProperty,
			{
				displayName: 'Email Thread ID',
				name: 'emailThreadId',
				type: 'string',
				default: '',
				placeholder: IdPlaceholder,
			},
			{
				displayName: 'Only Last Message Per Thread',
				name: 'onlyLastMessagePerThread',
				type: 'boolean',
				default: true,
				description: 'Whether to return only the newest matching message of each thread',
			},
			prospectIdFilter,
			messageStatusFilter,
			messageTagFilter,
			messageTypeFilter,
		],
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['linkedinMessage'], operation: ['getAll'] } },
		options: [
			campaignProperty,
			prospectIdFilter,
			messageStatusFilter,
			messageTagFilter,
			messageTypeFilter,
			{
				displayName: 'Unread Only',
				name: 'unread',
				type: 'boolean',
				default: true,
				description: 'Whether to return only replies you have not read in Alta',
			},
		],
	},
];

const outputProperties: INodeProperties[] = [
	{
		...simplifyProperty,
		displayOptions: {
			show: { resource: Object.keys(FieldsByResource), operation: SimplifiableOperations },
			hide: { '@tool': [true] },
		},
	},
	{
		displayName: 'Output',
		name: 'output',
		type: 'options',
		default: 'simplified',
		options: [
			{
				name: 'Raw',
				value: 'raw',
				description: 'Return all the available fields',
			},
			{
				name: 'Selected Fields',
				value: 'selectedFields',
				description: 'Return the ID and the fields you choose',
			},
			{
				name: 'Simplified',
				value: 'simplified',
				description: 'Return the most useful fields',
			},
		],
		displayOptions: {
			show: {
				resource: Object.keys(FieldsByResource),
				operation: SimplifiableOperations,
				'@tool': [true],
			},
		},
	},
	...Object.entries(FieldsByResource).map(
		([resource, { simplified, extra }]): INodeProperties => ({
			displayName: 'Fields',
			name: 'outputFields',
			type: 'multiOptions',
			default: [],
			options: [...simplified, ...extra]
				.filter((field) => field !== 'id')
				.sort()
				.map((field) => ({ name: field, value: field })),
			displayOptions: {
				show: {
					resource: [resource],
					operation: SimplifiableOperations,
					output: ['selectedFields'],
					'@tool': [true],
				},
			},
		}),
	),
];

export const altaProperties: INodeProperties[] = [
	resourceProperty,
	...operationProperties,
	...idProperties,
	...addProspectsProperties,
	...pauseAndResumeProperties,
	...doNotContactProperties,
	...listProperties,
	...filterProperties,
	...outputProperties,
];
