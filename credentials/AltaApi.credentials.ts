import type {
	ICredentialDataDecryptedObject,
	ICredentialTestRequest,
	ICredentialType,
	IHttpRequestOptions,
	INodeProperties,
} from 'n8n-workflow';

export class AltaApi implements ICredentialType {
	name = 'altaApi';

	displayName = 'Alta API';

	icon = { light: 'file:../icons/alta.svg', dark: 'file:../icons/alta.dark.svg' } as const;

	documentationUrl = 'https://github.com/altahq/n8n-nodes-alta#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Token',
			name: 'apiToken',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'In Alta, open User Profile > API tokens. API tokens are available on paid plans.',
		},
		{
			displayName: 'Account ID',
			name: 'accountId',
			type: 'string',
			default: '',
			placeholder: 'e.g. 3f2b1c9e-5d7a-4e8f-9b0c-1a2d3e4f5a6b',
			description: 'Required only if your Alta user belongs to more than one account',
		},
	];

	authenticate = async (
		credentials: ICredentialDataDecryptedObject,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> => ({
		...requestOptions,
		headers: {
			...requestOptions.headers,
			Authorization: `Bearer ${credentials.apiToken}`,
			...(credentials.accountId ? { 'x-account-id': String(credentials.accountId) } : {}),
		},
	});

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.altahq.com/v1',
			url: '/campaigns',
			qs: { limit: 1 },
		},
		rules: [
			{
				type: 'responseCode',
				properties: {
					value: 401,
					message:
						"Alta did not accept this API token. Check the token, and fill in 'Account ID' if your Alta user belongs to more than one account.",
				},
			},
		],
	};
}
