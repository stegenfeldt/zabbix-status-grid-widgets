const test = require('node:test');
const assert = require('node:assert/strict');

const {
	buildTree,
	countIndicators,
	countUniqueHosts,
	highestSeverity,
	limitTree,
	normalizeTagKeys
} = require('../modules/zabbix_host_status_grid/assets/js/status-grid-model.js');

const hosts = [
	{
		id: '1',
		name: 'db-2',
		severity: 3,
		tags: [
			{tag: 'dc', value: 'North'},
			{tag: 'rack', value: 'R1'}
		]
	},
	{
		id: '2',
		name: 'db-1',
		severity: null,
		tags: [
			{tag: 'dc', value: 'North'},
			{tag: 'rack', value: 'R1'}
		]
	},
	{
		id: '3',
		name: 'web-1',
		severity: 5,
		tags: [
			{tag: 'dc', value: 'South'},
			{tag: 'dc', value: 'West'},
			{tag: 'rack', value: 'R2'}
		]
	},
	{id: '4', name: 'untagged', severity: null, tags: []}
];

test('normalizes tag-key order and removes blank or repeated keys', () => {
	assert.deepEqual(normalizeTagKeys(' dc, rack, dc, ,hypervisor '), ['dc', 'rack', 'hypervisor']);
});

test('builds nested groups and hides hosts missing a selected tag by default', () => {
	const tree = buildTree(hosts, 'dc,rack');

	assert.deepEqual(tree.children.map((node) => node.label), ['North', 'South']);
	assert.equal(countIndicators(tree), 3);
	assert.deepEqual(tree.children[0].children[0].hosts.map((host) => host.name), ['db-2', 'db-1']);
	assert.equal(highestSeverity(tree.children[0]), 3);
	assert.equal(highestSeverity(tree.children[1]), 5);
});

test('places missing tag values in an Unspecified branch when enabled', () => {
	const tree = buildTree(hosts, 'dc,rack', {showUnspecified: true});
	const unspecified = tree.children.find((node) => node.label === '(Unspecified)');

	assert.ok(unspecified);
	assert.equal(unspecified.children[0].label, '(Unspecified)');
	assert.equal(unspecified.children[0].hosts[0].id, '4');
});

test('duplicates multi-valued hosts only when configured', () => {
	const primary = buildTree(hosts, 'dc,rack');
	const duplicated = buildTree(hosts, 'dc,rack', {duplicateHosts: true});

	assert.equal(countIndicators(primary), 3);
	assert.equal(countIndicators(duplicated), 4);
	assert.equal(countUniqueHosts(duplicated).size, 3);
});

test('sorts higher severities first and enforces the indicator cap', () => {
	const tree = buildTree(hosts, 'dc,rack', {duplicateHosts: true});
	const limited = limitTree(tree, 2);

	assert.equal(limited.displayed, 2);
	assert.equal(limited.truncated, true);
	assert.deepEqual(limited.tree.children.map((node) => node.label), ['South', 'West']);
	assert.equal(limited.tree.children[0].children[0].hosts[0].id, '3');
});

test('sorts item names naturally within groups independently of status', () => {
	const items = [
		{id: '3', name: 'host A: disk 10', sort_name: 'disk 10', rank: 9, tags: [{tag: 'g', value: 'A'}]},
		{id: '2', name: 'host Z: disk 2', sort_name: 'disk 2', rank: 0, tags: [{tag: 'g', value: 'A'}]},
		{id: '1', name: 'host A: disk 2', sort_name: 'disk 2', rank: 1, tags: [{tag: 'g', value: 'A'}]},
		{id: '4', name: 'host B: disk 1', sort_name: 'disk 1', rank: 0, tags: [{tag: 'g', value: 'B'}]}
	];
	const ids = (order) => buildTree(items, 'g', {sortOrder: order}).children
		.map((group) => group.hosts.map((item) => item.id));
	assert.deepEqual(ids(undefined), [['3', '1', '2'], ['4']]);
	assert.deepEqual(ids(1), [['1', '2', '3'], ['4']]);
	assert.deepEqual(ids(2), [['3', '2', '1'], ['4']]);
	assert.deepEqual(limitTree(buildTree(items, '', {sortOrder: 1}), 2).tree.hosts.map((item) => item.id),
		['4', '1']);
});

test('dimmed indicators count but do not contribute to group severity', () => {
	const tree = buildTree([
		{id: '1', name: 'dimmed', severity: 5, dimmed: true, tags: [{tag: 'dc', value: 'A'}]},
		{id: '2', name: 'visible', severity: 2, tags: [{tag: 'dc', value: 'A'}]},
		{id: '3', name: 'dimmed only', severity: 4, dimmed: true, tags: [{tag: 'dc', value: 'B'}]}
	], 'dc');

	assert.equal(countIndicators(tree), 3);
	assert.equal(countUniqueHosts(tree).size, 3);
	assert.equal(highestSeverity(tree.children[0]), 2);
	assert.equal(highestSeverity(tree.children[1]), null);
});
