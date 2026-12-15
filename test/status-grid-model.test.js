const test = require('node:test');
const assert = require('node:assert/strict');

const {
	buildTree,
	countIndicators,
	countUniqueHosts,
	groupProblemFilter,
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

test('group Problems filters conjunct the full path with unrelated And/Or problem tags', () => {
	const path = [{tag: 'sim-dc', value: '1'}, {tag: 'role', value: 'database'}];
	const tags = [
		{tag: 'scope', operator: 1, value: 'availability'},
		{tag: 'scope', operator: 1, value: 'performance'},
		{tag: 'team/name', operator: 5, value: ''},
		{tag: '', operator: 0, value: ''}
	];
	const original = structuredClone(tags);
	assert.deepEqual(groupProblemFilter(path, tags), {
		evaltype: 0, tags: [...tags.slice(0, 3), ...path.map((tag) => ({...tag, operator: 1}))]
	});
	assert.deepEqual(tags, original);
});

test('group Problems filters preserve single-name Or and reject unrepresentable cross-name Or', () => {
	const path = [{tag: 'sim-dc', value: '1'}, {tag: 'role', value: 'database'}];
	const tags = [
		{tag: 'scope', operator: 1, value: 'availability'},
		{tag: 'scope', operator: 3, value: 'internal'}
	];
	assert.deepEqual(groupProblemFilter(path, tags, 2), groupProblemFilter(path, tags, 0));
	assert.equal(groupProblemFilter(path, [...tags, {tag: 'team', operator: 4, value: ''}], 2).reason, 'logic');
	assert.equal(groupProblemFilter(path, [], 99).reason, 'logic');
});

test('group Problems filters simplify implied clauses without widening same-name predicates', () => {
	const path = [{tag: 'role', value: 'database'}];
	const equal = {tag: 'role', operator: 1, value: 'database'};
	for (const operator of [4, 0]) {
		assert.deepEqual(groupProblemFilter(path, [{tag: 'role', operator, value: ''}]), {
			evaltype: 0, tags: [equal]
		});
	}
	assert.deepEqual(groupProblemFilter(path, [equal, {tag: 'team', operator: 4, value: ''}], 2), {
		evaltype: 0, tags: [equal]
	});
	assert.deepEqual(groupProblemFilter(path, [equal, {tag: 'role', operator: 1, value: 'web'}]), {
		evaltype: 0, tags: [equal]
	});
	for (const filter of [
		{tag: 'role', operator: 1, value: 'web'},
		{tag: 'role', operator: 3, value: 'web'},
		{tag: 'role', operator: 5, value: ''},
		{tag: 'role', operator: 0, value: 'data'}
	]) {
		assert.equal(groupProblemFilter(path, [filter]).reason, 'overlap');
	}
});

test('group Problems filters refuse missing and sentinel-ambiguous grouping values', () => {
	for (const value of ['', '(Unspecified)']) {
		assert.equal(groupProblemFilter([{tag: 'role', value}]).reason, 'unspecified');
		assert.equal(groupProblemFilter([{tag: 'role', value}, {tag: 'sim-dc', value: '1'}]).reason, 'unspecified');
	}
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

test('sorts numeric and text values with missing values last in both directions', () => {
	const items = [
		['1', 'missing B', null, true],
		['2', 'large', '18446744073709551615', true],
		['3', 'large earlier', '18446744073709551614', true],
		['4', 'negative', '-2.5e1', true],
		['5', 'fraction', '.5', true],
		['6', 'zero B', '-0.00', true],
		['7', 'zero A', '0e5', true],
		['8', 'text 10', 'disk 10', false],
		['9', 'text 2', 'disk 2', false],
		['10', 'missing A', null, false],
		['11', 'small negative', '-0.01', true],
		['12', 'negative equal', '-25.0', true]
	].map(([id, name, sort_value, is_numeric]) => ({
		id, name, sort_name: name, sort_value, is_numeric, rank: 0, tags: []
	}));
	const ids = (sortOrder) => buildTree(items, '', {sortOrder}).hosts.map((item) => item.id);
	assert.deepEqual(ids(3), ['4', '12', '11', '7', '6', '5', '3', '2', '9', '8', '10', '1']);
	assert.deepEqual(ids(4), ['2', '3', '5', '7', '6', '11', '4', '12', '8', '9', '10', '1']);
	assert.deepEqual(limitTree(buildTree(items, '', {sortOrder: 3}), 2).tree.hosts.map((item) => item.id),
		['4', '12']);
	const equalItems = [
		{id: '102', name: 'same', sort_value: '1e1', is_numeric: true, tags: []},
		{id: '101', name: 'same', sort_value: '10.0', is_numeric: true, tags: []}
	];
	assert.deepEqual(buildTree(equalItems, '', {sortOrder: 4}).hosts.map((item) => item.id), ['101', '102']);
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
