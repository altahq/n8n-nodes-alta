import assert from 'node:assert/strict';
import { test } from 'node:test';
import validation from '../dist/nodes/shared/validation.js';

const { buildProspect, normalizeDncIdentifier } = validation;

test('do not contact emails are trimmed and lowercased', () => {
	assert.equal(normalizeDncIdentifier('email', '  Nina@Example.COM '), 'nina@example.com');
	assert.throws(() => normalizeDncIdentifier('email', 'nina'), /not an email address/);
});

test('do not contact phones must be E.164', () => {
	assert.equal(normalizeDncIdentifier('phone', ' +12025550123 '), '+12025550123');
	for (const phone of ['2025550123', '+1 202 555 0123', '(202) 555-0123', '+0123456789', '+12']) {
		assert.throws(() => normalizeDncIdentifier('phone', phone), /international format/);
	}
});

test('do not contact LinkedIn entries must be the numeric member ID', () => {
	assert.equal(normalizeDncIdentifier('linkedin', '123456789'), '123456789');
	assert.equal(normalizeDncIdentifier('linkedin', 123456789), '123456789');
	for (const value of ['https://www.linkedin.com/in/nina', 'nina-example', 'ACoAAB12']) {
		assert.throws(() => normalizeDncIdentifier('linkedin', value), /numeric LinkedIn member ID/);
	}
});

test('do not contact identifiers cannot be empty', () => {
	for (const type of ['email', 'domain', 'phone', 'linkedin']) {
		assert.throws(() => normalizeDncIdentifier(type, '  '), /is empty/);
	}
});

test('prospects are trimmed, lowercased and stripped of empty fields', () => {
	assert.deepEqual(
		buildProspect({
			email: ' Nina@Example.com ',
			firstName: ' Nina ',
			lastName: '',
			jobTitle: undefined,
		}),
		{ email: 'nina@example.com', firstName: 'Nina' },
	);
});

test('each contact method is enough on its own, and so is a full identity', () => {
	for (const person of [
		{ email: 'nina@example.com' },
		{ linkedinUrl: 'https://www.linkedin.com/in/nina' },
		{ linkedinProfileId: 'ACoAAB12' },
		{ phoneNumber: '+12025550123' },
		{ firstName: 'Nina', lastName: 'Example', company: 'Example Inc' },
	]) {
		assert.deepEqual(buildProspect(person), person);
	}
});

test('people without a way to reach them are rejected', () => {
	assert.throws(() => buildProspect({ firstName: 'Nina', lastName: 'Example' }), /needs an email/);
	assert.throws(() => buildProspect({ email: ' ' }), /needs an email/);
	assert.throws(() => buildProspect({ email: 'nope' }), /not an email address/);
});
