import assert from 'node:assert/strict';
import { test } from 'node:test';
import altaTrigger from '../dist/nodes/AltaTrigger/AltaTrigger.node.js';

const { AltaTrigger } = altaTrigger;
const MinuteMs = 60_000;
const minutesAgo = (minutes) => new Date(Date.now() - minutes * MinuteMs).toISOString();

const createPoll = (event, rows, sortField) => {
	const state = {};
	const context = {
		getNode: () => ({ name: 'Alta Trigger' }),
		getMode: () => 'trigger',
		getWorkflowStaticData: () => state,
		getNodeParameter: (name, fallback, options) => {
			const isHidden = name === 'campaignId' && !event.endsWith('ReplyReceived');
			if (isHidden && options?.extractValue) throw new Error('Could not find property');
			return name === 'event' ? event : fallback;
		},
		helpers: {
			httpRequestWithAuthentication: async (_credential, { qs }) => {
				const sorted = [...rows].sort((a, b) =>
					(b[sortField] ?? '9').localeCompare(a[sortField] ?? '9'),
				);
				const start = Number(qs.cursor ?? 0);
				const data = sorted.slice(start, start + qs.limit);
				const hasMore = data.length === qs.limit;
				const next = hasMore ? String(start + qs.limit) : undefined;
				return { statusCode: 200, headers: {}, body: { data, hasMore, next } };
			},
		},
	};
	return async () => {
		const output = await new AltaTrigger().poll.call(context);
		return output ? output[0].map(({ json }) => json.id) : null;
	};
};

test('the first poll returns nothing and each new reply is returned once, oldest first', async () => {
	const rows = [{ id: 'old', createdAt: minutesAgo(5) }];
	const poll = createPoll('emailReplyReceived', rows, 'createdAt');

	assert.equal(await poll(), null);
	rows.push({ id: 'a', createdAt: minutesAgo(2) }, { id: 'b', createdAt: minutesAgo(1) });
	assert.deepEqual(await poll(), ['a', 'b']);
	assert.equal(await poll(), null);
});

test('nothing is lost when more than 100 replies arrive between polls', async () => {
	const rows = [];
	const poll = createPoll('emailReplyReceived', rows, 'createdAt');

	await poll();
	for (let index = 0; index < 250; index++) {
		rows.push({ id: String(index), createdAt: new Date(Date.now() + index).toISOString() });
	}
	assert.equal((await poll()).length, 250);
	assert.equal(await poll(), null);
});

test('LinkedIn replies that reach Alta late are still returned', async () => {
	const rows = [{ id: 'old', happenedAt: minutesAgo(10), createdAt: minutesAgo(10) }];
	const poll = createPoll('linkedinReplyReceived', rows, 'happenedAt');

	await poll();
	rows.push({ id: 'late', happenedAt: minutesAgo(300), createdAt: minutesAgo(0) });
	assert.deepEqual(await poll(), ['late']);
});

test('calls are returned once they end, and calls without a start time are skipped over', async () => {
	const rows = [{ id: 'never-started', createdAt: minutesAgo(9000), endedAt: minutesAgo(9000) }];
	const live = { id: 'live', startedAt: minutesAgo(1), createdAt: minutesAgo(1) };
	const poll = createPoll('callEnded', rows, 'startedAt');

	rows.push(live);
	assert.equal(await poll(), null);
	assert.equal(await poll(), null);
	live.endedAt = minutesAgo(0);
	assert.deepEqual(await poll(), ['live']);
	assert.equal(await poll(), null);
});
