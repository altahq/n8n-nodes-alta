import { NodeConnectionTypes } from 'n8n-workflow';
import type {
	IDataObject,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	IPollFunctions,
} from 'n8n-workflow';
import { campaignProperty, getLocatorValue, simplify, simplifyProperty } from '../shared/output';
import { altaRequestPage, searchCampaigns } from '../shared/transport';

const HourMs = 60 * 60 * 1000;
const SampleSize = 10;

type AltaEvent = {
	path: string;
	qs: IDataObject;
	sortField: string;
	lookbackMs: number;
	resource?: string;
	isReady?: (record: IDataObject) => boolean;
};

type PollState = {
	config?: string;
	polledAt?: number;
	seenIds?: string[];
};

const EventByName: Record<string, AltaEvent> = {
	callEnded: {
		path: '/calls',
		qs: {},
		sortField: 'startedAt',
		lookbackMs: 3 * HourMs,
		resource: 'call',
		isReady: (call) => Boolean(call.endedAt),
	},
	campaignCreated: {
		path: '/campaigns',
		qs: {},
		sortField: 'createdAt',
		lookbackMs: HourMs,
	},
	emailReplyReceived: {
		path: '/inbox/email/messages',
		qs: { type: 'received' },
		sortField: 'createdAt',
		lookbackMs: HourMs,
		resource: 'emailMessage',
	},
	linkedinReplyReceived: {
		path: '/inbox/linkedin/messages',
		qs: { type: 'received' },
		sortField: 'happenedAt',
		lookbackMs: 24 * HourMs,
		resource: 'linkedinMessage',
	},
};

const getTime = (record: IDataObject, sortField: string) =>
	Date.parse(String(record[sortField] ?? record.createdAt));

async function fetchSince(
	this: IPollFunctions,
	{ path, sortField }: AltaEvent,
	qs: IDataObject,
	since: number,
): Promise<IDataObject[]> {
	const records = new Map<string, IDataObject>();
	let cursor: string | undefined;
	let hasReachedSince = false;

	do {
		const page = await altaRequestPage.call(this, path, { qs, cursor, maxAttempts: 1 });
		page.data.forEach((record) => records.set(String(record.id), record));
		hasReachedSince = page.data.some(
			(record) => record[sortField] && getTime(record, sortField) < since,
		);
		cursor = page.hasMore ? page.next : undefined;
	} while (cursor && !hasReachedSince);

	return [...records.values()].filter((record) => getTime(record, sortField) >= since);
}

export class AltaTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Alta Trigger',
		name: 'altaTrigger',
		icon: { light: 'file:../../icons/alta.svg', dark: 'file:../../icons/alta.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when something new happens in Alta',
		defaults: { name: 'Alta Trigger' },
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'altaApi', required: true }],
		properties: [
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'New Call',
						value: 'callEnded',
						description: 'Triggers once for each new call, after it ends',
					},
					{
						name: 'New Campaign',
						value: 'campaignCreated',
						description: 'Triggers when a campaign is created',
					},
					{
						name: 'New Email Reply',
						value: 'emailReplyReceived',
						description: 'Triggers when a prospect replies by email',
					},
					{
						name: 'New LinkedIn Reply',
						value: 'linkedinReplyReceived',
						description: 'Triggers when a prospect replies on LinkedIn',
					},
				],
				default: 'emailReplyReceived',
			},
			{
				...campaignProperty,
				description: 'Trigger only for replies to this campaign. Leave empty for all campaigns.',
				displayOptions: { show: { event: ['emailReplyReceived', 'linkedinReplyReceived'] } },
			},
			{
				...simplifyProperty,
				displayOptions: { hide: { event: ['campaignCreated'] } },
			},
		],
	};

	methods = { listSearch: { searchCampaigns } };

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const eventName = this.getNodeParameter('event') as string;
		const event = EventByName[eventName];
		const { resource } = event;
		const campaignId = getLocatorValue(this.getNodeParameter('campaignId', ''));
		const isSimplified = this.getNodeParameter('simplify', true) as boolean;
		const qs = { ...event.qs, ...(campaignId ? { campaignId } : {}) };
		const isReady = event.isReady ?? (() => true);

		const toOutput = (records: IDataObject[]) =>
			records.length
				? [
						records.map((record) => ({
							json: resource && isSimplified ? simplify(record, resource) : record,
						})),
					]
				: null;

		if (this.getMode() === 'manual') {
			const page = await altaRequestPage.call(this, event.path, {
				qs: { ...qs, limit: SampleSize },
				maxAttempts: 1,
			});
			return toOutput(page.data.filter(isReady).slice(0, 1));
		}

		const state = this.getWorkflowStaticData('node') as PollState;
		const config = JSON.stringify([eventName, campaignId]);
		const isFirstPoll = state.config !== config || !state.polledAt;
		const polledAt = Date.now();
		const since = (isFirstPoll ? polledAt : Number(state.polledAt)) - event.lookbackMs;
		const seenIds = new Set(isFirstPoll ? [] : state.seenIds);

		const records = (await fetchSince.call(this, event, qs, since)).filter(isReady);

		state.config = config;
		state.polledAt = polledAt;
		state.seenIds = records.map(({ id }) => String(id));

		if (isFirstPoll) return null;

		return toOutput(records.filter(({ id }) => !seenIds.has(String(id))).reverse());
	}
}
