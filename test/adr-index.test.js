const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('ADR index lists every decision once and links to existing records', () => {
	const directory = path.join(__dirname, '../docs/adr');
	const records = fs.readdirSync(directory).filter((name) => /^\d{4}-.+\.md$/.test(name)).sort();
	const index = fs.readFileSync(path.join(directory, 'README.md'), 'utf8');
	const listed = [...index.matchAll(/^\| \[\d{4}\]\((\d{4}-.+?\.md)\) \|/gm)]
		.map((match) => match[1]).sort();

	assert.deepEqual(listed, records);
	for (const match of index.matchAll(/\]\((\d{4}-.+?\.md)\)/g)) {
		assert.ok(fs.existsSync(path.join(directory, match[1])), `Missing ADR: ${match[1]}`);
	}
});
