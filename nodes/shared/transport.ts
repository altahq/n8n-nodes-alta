import { NodeApiError, sleep } from 'n8n-workflow';
import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	ILoadOptionsFunctions,
	INodeListSearchResult,
	IPollFunctions,
	JsonObject,
} from 'n8n-workflow';

const BaseUrl = 'https://api.altahq.com/v1';
const MaxPageSize = 100;
const MaxAttempts = 4;
const DefaultRetrySeconds = 60;
const TimeoutMs = 120_000;

type AltaContext = IExecuteFunctions | ILoadOptionsFunctions | IPollFunctions;

type AltaResponse = {
	statusCode: number;
	headers: IDataObject;
	body: unknown;
};

type AltaRequestOptions = {
	qs?: IDataObject;
	body?: IDataObject;
	itemIndex?: number;
	maxAttempts?: number;
};

export type AltaPage = {
	data: IDataObject[];
	hasMore: boolean;
	next?: string;
};

const MessageByStatus: Record<number, string> = {
	401: 'Alta did not accept this credential',
	403: 'Your Alta user does not have access to this',
	404: 'Alta could not find what you asked for',
	429: 'The Alta rate limit was reached',
};

const HintByStatus: Record<number, string> = {
	401: "Check the 'API Token' in the credential. If your Alta user belongs to more than one account, also fill in 'Account ID'.",
	403: 'Ask an admin of your Alta account for access, or use the token of a user who has it.',
	404: 'Check the values you entered and try again.',
	429: 'Alta allows 100 requests a minute per account, and 10 a minute for adding prospects. Wait a minute, then run the node again.',
};

const ServerHint =
	'Check that the ID is correct and that your Alta user can open it. If this keeps happening, contact support@altahq.com.';

const isObject = (value: unknown): value is IDataObject =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

export const getServerMessage = (body: unknown): string => {
	if (!isObject(body)) return '';
	if (typeof body.error === 'string') return body.error;
	if (isObject(body.error)) return String(body.error.message ?? '');
	return String(body.message ?? '');
};

const describeResponse = (statusCode: number, body: unknown) => {
	const serverMessage = getServerMessage(body);

	if (statusCode >= 500) {
		return { message: 'Alta could not complete this request', description: ServerHint };
	}

	const message = MessageByStatus[statusCode];
	if (!message) {
		return { message: serverMessage || `Alta answered with status ${statusCode}`, description: '' };
	}

	const reply = serverMessage ? `Alta replied: ${serverMessage}. ` : '';
	return { message, description: `${reply}${HintByStatus[statusCode]}` };
};

export async function altaRequest(
	this: AltaContext,
	method: IHttpRequestMethods,
	path: string,
	{ qs, body, itemIndex, maxAttempts = MaxAttempts }: AltaRequestOptions = {},
): Promise<unknown> {
	for (let attempt = 1; ; attempt++) {
		const response: AltaResponse = await this.helpers.httpRequestWithAuthentication.call(
			this,
			'altaApi',
			{
				method,
				url: `${BaseUrl}${path}`,
				qs,
				body,
				json: true,
				arrayFormat: 'brackets',
				timeout: TimeoutMs,
				returnFullResponse: true,
				ignoreHttpStatusErrors: true,
			},
		);

		if (response.statusCode < 400) return response.body;

		if (response.statusCode === 429 && attempt < maxAttempts) {
			await sleep((Number(response.headers['retry-after']) || DefaultRetrySeconds) * 1000);
			continue;
		}

		const errorBody = isObject(response.body) ? response.body : { message: String(response.body) };
		throw new NodeApiError(this.getNode(), errorBody as JsonObject, {
			...describeResponse(response.statusCode, response.body),
			httpCode: String(response.statusCode),
			itemIndex,
		});
	}
}

export async function altaRequestPage(
	this: AltaContext,
	path: string,
	{ qs, cursor, ...options }: AltaRequestOptions & { cursor?: string },
): Promise<AltaPage> {
	return (await altaRequest.call(this, 'GET', path, {
		qs: { limit: MaxPageSize, ...qs, ...(cursor ? { cursor } : {}) },
		...options,
	})) as AltaPage;
}

export async function altaRequestAll(
	this: AltaContext,
	path: string,
	qs: IDataObject = {},
	limit = Infinity,
	itemIndex?: number,
): Promise<IDataObject[]> {
	const records = new Map<unknown, IDataObject>();
	const pageQuery = { ...qs, limit: Math.min(limit, MaxPageSize) };
	let cursor: string | undefined;

	do {
		const page = await altaRequestPage.call(this, path, {
			qs: pageQuery,
			cursor,
			itemIndex,
		});
		page.data.forEach((record) => records.set(record.id, record));
		cursor = page.hasMore ? page.next : undefined;
	} while (cursor && records.size < limit);

	return [...records.values()].slice(0, limit);
}

export async function searchCampaigns(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const toResult = (campaign: IDataObject) => ({
		name: `${campaign.name} (${campaign.status})`,
		value: String(campaign.id),
	});

	if (filter) {
		const campaigns = await altaRequestAll.call(this, '/campaigns');
		const matches = campaigns.filter(({ name }) =>
			String(name).toLowerCase().includes(filter.toLowerCase()),
		);
		return { results: matches.map(toResult) };
	}

	const page = await altaRequestPage.call(this, '/campaigns', {
		cursor: paginationToken,
		maxAttempts: 1,
	});
	return {
		results: page.data.map(toResult),
		paginationToken: page.hasMore ? page.next : undefined,
	};
}
