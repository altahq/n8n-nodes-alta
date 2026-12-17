import type { IDataObject } from 'n8n-workflow';

const EmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164Pattern = /^\+[1-9]\d{6,14}$/;
const LinkedinMemberIdPattern = /^\d+$/;

const toText = (value: unknown) => String(value ?? '').trim();

export const normalizeDncIdentifier = (identifierType: string, value: unknown): string => {
	const identifier = toText(value);
	if (!identifier) throw new Error("The 'Identifier' parameter is empty");

	if (identifierType === 'email') {
		if (!EmailPattern.test(identifier)) throw new Error(`"${identifier}" is not an email address`);
		return identifier.toLowerCase();
	}

	if (identifierType === 'phone' && !E164Pattern.test(identifier)) {
		throw new Error(
			`"${identifier}" is not in international format. Use a plus sign and digits only, like +12025550123`,
		);
	}

	if (identifierType === 'linkedin' && !LinkedinMemberIdPattern.test(identifier)) {
		throw new Error(
			`"${identifier}" is not a numeric LinkedIn member ID. Alta matches only the member ID, so a profile URL would block nobody`,
		);
	}

	return identifier;
};

export const buildProspect = (fields: IDataObject): IDataObject => {
	const prospect: IDataObject = Object.fromEntries(
		Object.entries(fields)
			.map(([name, value]) => [name, typeof value === 'string' ? value.trim() : value])
			.filter(([, value]) => value !== '' && value !== undefined && value !== null),
	);
	const { email, linkedinUrl, linkedinProfileId, phoneNumber, firstName, lastName, company } =
		prospect;

	if (typeof email === 'string') {
		if (!EmailPattern.test(email)) throw new Error(`"${email}" is not an email address`);
		prospect.email = email.toLowerCase();
	}

	const hasContactMethod = email || linkedinUrl || linkedinProfileId || phoneNumber;
	const hasIdentity = firstName && lastName && company;
	if (!hasContactMethod && !hasIdentity) {
		throw new Error(
			"This person needs an email, a LinkedIn URL, a LinkedIn profile ID or a phone number, or all of 'First Name', 'Last Name' and 'Company'",
		);
	}

	return prospect;
};
