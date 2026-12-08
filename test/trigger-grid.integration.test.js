const test = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const {ZABBIX_GRID_TEST_URL: baseUrl, ZABBIX_GRID_TEST_TOKEN: token,
	ZABBIX_GRID_TEST_USER: user, ZABBIX_GRID_TEST_PASSWORD: password} = process.env;

async function api(method, params) {
	const response = await fetch(new URL('api_jsonrpc.php', baseUrl), {
		method: 'POST',
		headers: {'Content-Type': 'application/json-rpc', Authorization: `Bearer ${token}`},
		body: JSON.stringify({jsonrpc: '2.0', method, params, id: 1})
	});
	assert.ok(response.ok);
	const result = await response.json();
	assert.equal(result.error, undefined, JSON.stringify(result.error));
	return result.result;
}

test('Trigger grid groups by inherited tags only when enabled', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 120000
}, async () => {
	const groupingKeys = ['class', 'component', 'simulation', 'scope'];
	const fields = (enabled, keys) => [
		{type: 1, name: 'tag_keys', value: keys},
		...(enabled === undefined ? [] : [{type: 0, name: 'include_inherited_tags', value: enabled}])
	];
	const dashboard = await api('dashboard.create', {
		name: 'Temporary trigger tag grouping test',
		pages: [{widgets: [
			{type: 'zabbix_trigger_status_grid', name: 'Default', x: 0, y: 0, width: 24, height: 10,
				fields: fields(undefined, groupingKeys.join(','))},
			{type: 'zabbix_trigger_status_grid', name: 'Disabled', x: 24, y: 0, width: 24, height: 10,
				fields: fields(0, groupingKeys.join(','))},
			{type: 'zabbix_trigger_status_grid', name: 'No keys', x: 48, y: 0, width: 24, height: 10,
				fields: fields(undefined, '')}
		]}]
	});


	let browser;
	try {
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const errors = [];
		const responses = new Map();
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('response', async (response) => {
			if (response.url().includes('widget.zabbix_trigger_status_grid.view')) {
				const data = await response.json();
				responses.set(data.name, data);
			}
		});
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${dashboard.dashboardids[0]}`, baseUrl).href);
		await expectResponses();

		async function expectResponses() {
			const deadline = Date.now() + 30000;
			while (responses.size < 3 && Date.now() < deadline) {
				await page.waitForTimeout(100);
			}
			assert.deepEqual([...responses.keys()].sort(), ['Default', 'Disabled', 'No keys']);
		}

		const triggers = await api('trigger.get', {
			output: ['triggerid'], monitored: true, selectTags: ['tag', 'value'],
			selectHosts: ['hostid'], selectItems: ['itemid'], sortfield: 'triggerid', limit: 1001
		});
		const visible = triggers.slice(0, responses.get('Default').hosts.length);
		const hostids = [...new Set(visible.flatMap((trigger) => trigger.hosts.map((host) => host.hostid)))];
		const itemids = [...new Set(visible.flatMap((trigger) => trigger.items.map((item) => item.itemid)))];
		const hosts = await api('host.get', {
			output: ['hostid'], hostids, selectTags: ['tag', 'value'],
			selectInheritedTags: ['tag', 'value'], preservekeys: true
		});
		const items = await api('item.get', {
			output: ['itemid'], itemids, selectTags: ['tag', 'value'], webitems: true, preservekeys: true
		});
		const pairs = (tags) => new Set(tags.map((tag) => JSON.stringify([tag.tag, tag.value])));
		const enabled = new Map(responses.get('Default').hosts.map((trigger) => [trigger.id, trigger]));
		const disabled = new Map(responses.get('Disabled').hosts.map((trigger) => [trigger.id, trigger]));
		const noKeys = new Map(responses.get('No keys').hosts.map((trigger) => [trigger.id, trigger]));
		const seen = {host: false, template: false, item: false};
		assert.ok(visible.length);
		for (const trigger of visible) {
			const direct = pairs(trigger.tags);
			const sources = {
				host: trigger.hosts.flatMap((host) => hosts[host.hostid]?.tags ?? []),
				template: trigger.hosts.flatMap((host) => hosts[host.hostid]?.inheritedTags ?? []),
				item: trigger.items.flatMap((item) => items[item.itemid]?.tags ?? [])
			};
			const expected = new Set(direct);
			for (const [source, tags] of Object.entries(sources)) {
				for (const tag of tags.filter((tag) => groupingKeys.includes(tag.tag))) {
					const pair = JSON.stringify([tag.tag, tag.value]);
					if (!direct.has(pair)) {
						seen[source] = true;
					}
					expected.add(pair);
				}
			}
			assert.deepEqual(pairs(enabled.get(trigger.triggerid).tags), expected);
			assert.deepEqual(pairs(disabled.get(trigger.triggerid).tags), direct);
			assert.deepEqual(pairs(noKeys.get(trigger.triggerid).tags), direct);
			assert.equal(enabled.get(trigger.triggerid).tags.length, expected.size);
		}
		assert.deepEqual(seen, {host: true, template: true, item: true});
		assert.deepEqual(errors, []);

		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		await page.getByRole('button', {name: 'Edit widget settings'}).first().click();
		const toggle = page.getByLabel('Include host, template and item tags in grouping');
		assert.equal(await toggle.isChecked(), true);
		await toggle.uncheck();
		assert.equal(await toggle.isChecked(), false);
		const updatedResponse = page.waitForResponse((response) =>
			response.url().includes('widget.zabbix_trigger_status_grid.view')
		);
		await page.getByRole('dialog').getByRole('button', {name: 'Apply'}).click();
		const updated = await (await updatedResponse).json();
		assert.equal(updated.name, 'Default');
		for (const trigger of visible) {
			const item = updated.hosts.find((host) => host.id === trigger.triggerid);
			assert.deepEqual(pairs(item.tags), pairs(trigger.tags));
		}
	}
	finally {
		if (browser) {
			await browser.close();
		}
		await api('dashboard.delete', dashboard.dashboardids);
	}
});

test('Trigger name patterns filter before the source limit', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 120000
}, async () => {
	const names = await api('trigger.get', {
		output: ['description'], monitored: true, sortfield: 'triggerid', limit: 1
	});
	assert.ok(names.length);
	const exact = names[0].description;
	assert.ok(exact && !exact.includes('*') && exact === exact.trim());
	const patterns = [
		{name: 'Empty', pattern: ''},
		{name: 'Any', pattern: '*'},
		{name: 'Wildcard', pattern: '*MeMoRy*'},
		{name: 'Multiple wildcards', pattern: '*high*memory*'},
		{name: 'Spaces', pattern: '  *MeMoRy*  '},
		{name: 'Exact', pattern: exact},
		{name: 'Literal SQL characters', pattern: '*_%*'},
		{name: 'No match', pattern: '*no-such-trigger-992211*'}
	];
	const dashboard = await api('dashboard.create', {
		name: 'Temporary trigger name pattern test',
		pages: [{widgets: patterns.map(({name, pattern}, index) => ({
			type: 'zabbix_trigger_status_grid', name, x: (index % 3) * 24,
			y: Math.floor(index / 3) * 10, width: 24, height: 10,
			fields: [
				{type: 0, name: 'max_hosts', value: 5},
				...(pattern ? [{type: 1, name: 'trigger_name', value: pattern}] : [])
			]
		}))}]
	});
	let browser;
	try {
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const errors = [];
		const responses = new Map();
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('response', async (response) => {
			if (response.url().includes('widget.zabbix_trigger_status_grid.view')) {
				const data = await response.json();
				responses.set(data.name, data);
			}
		});
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${dashboard.dashboardids[0]}`, baseUrl).href);
		const deadline = Date.now() + 30000;
		while (responses.size < patterns.length && Date.now() < deadline) {
			await page.waitForTimeout(100);
		}
		assert.equal(responses.size, patterns.length);
		for (const {name, pattern} of patterns) {
			const expected = await api('trigger.get', {
				output: ['triggerid', 'description'], monitored: true, sortfield: 'triggerid', limit: 6,
				...(pattern && pattern !== '*' ? {
					search: {description: pattern}, searchWildcardsEnabled: true
				} : {})
			});
			const actual = responses.get(name);
			assert.deepEqual(actual.hosts.map((host) => host.id), expected.slice(0, 5).map((trigger) => trigger.triggerid));
			assert.equal(actual.source_truncated, expected.length > 5);
			if (pattern) {
				const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*/g, '.*');
				const matcher = new RegExp(`^${escaped}$`, 'iu');
				assert.ok(expected.every((trigger) => matcher.test(trigger.description)));
			}
		}
		assert.equal(responses.get('Wildcard').hosts.length, 5);
		assert.equal(responses.get('Wildcard').source_truncated, true);
		assert.notDeepEqual(responses.get('Wildcard').hosts.map((host) => host.id),
			responses.get('Empty').hosts.map((host) => host.id));
		assert.ok(responses.get('Exact').hosts.length);
		assert.equal(responses.get('No match').hosts.length, 0);
		assert.deepEqual(errors, []);

		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		const widget = page.locator('.dashboard-grid-widget')
			.filter({has: page.getByText('Wildcard', {exact: true})});
		await widget.getByRole('button', {name: 'Edit widget settings'}).click();
		const input = page.getByLabel('Trigger name pattern');
		assert.equal(await input.inputValue(), '*MeMoRy*');
		await input.fill('*no-such-trigger-992211*');
		const updatedResponse = page.waitForResponse((response) =>
			response.url().includes('widget.zabbix_trigger_status_grid.view')
		);
		await page.getByRole('dialog').getByRole('button', {name: 'Apply'}).click();
		const updated = await (await updatedResponse).json();
		assert.equal(updated.name, 'Wildcard');
		assert.equal(updated.hosts.length, 0);
	}
	finally {
		if (browser) {
			await browser.close();
		}
		await api('dashboard.delete', dashboard.dashboardids);
	}
});

test('Host tag filters and appearance defaults work in both grids', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 120000
}, async () => {
	const direct = {tag: 'simulation', operator: 1, value: 'true'};
	const inherited = {tag: 'component', operator: 1, value: 'simulated-server'};
	const conditions = [
		{tag: 'role', operator: 1, value: 'web'},
		{tag: 'sim-dc', operator: 1, value: '2'}
	];
	const taggedHosts = await api('host.get', {
		output: ['hostid'], monitored_hosts: true, with_monitored_triggers: true,
		tags: [direct], selectHostGroups: ['groupid', 'name']
	});
	assert.ok(taggedHosts.length);
	const group = taggedHosts.find((host) => host.hostgroups.length)?.hostgroups[0];
	assert.ok(group);
	const allGroups = await api('hostgroup.get', {output: ['groupid', 'name']});
	const subgroups = allGroups.filter((item) => item.name === group.name
		|| item.name.startsWith(`${group.name}/`)).map((item) => item.groupid);
	const cases = [
		{name: 'Unfiltered', tags: []},
		{name: 'Direct tags', tags: [direct]},
		{name: 'Template tags', tags: [inherited]},
		{name: 'Missing tags', tags: [{tag: 'no-such-host-tag-992211', operator: 4, value: ''}]},
		{name: 'Exclude template tag', tags: [{tag: 'component', operator: 3, value: 'simulated-server'}]},
		{name: 'All tags', tags: conditions},
		{name: 'Any tags', tags: conditions, evaltype: 2},
		{name: 'Group and name', tags: [direct], groupids: [group.groupid], triggerName: '*memory*'}
	];
	const tagFields = (tags) => tags.flatMap((tag, index) => [
		{type: 1, name: `host_tags.${index}.tag`, value: tag.tag},
		{type: 0, name: `host_tags.${index}.operator`, value: tag.operator},
		{type: 1, name: `host_tags.${index}.value`, value: tag.value}
	]);
	const widgets = cases.map((entry, index) => ({
		type: 'zabbix_trigger_status_grid', name: entry.name, x: (index % 3) * 24,
		y: Math.floor(index / 3) * 10, width: 24, height: 10,
		fields: [
			{type: 0, name: 'max_hosts', value: 5},
			...tagFields(entry.tags),
			...(entry.evaltype ? [{type: 0, name: 'host_tags_evaltype', value: entry.evaltype}] : []),
			...(entry.groupids ?? []).map((id, i) => ({type: 2, name: `groupids.${i}`, value: id})),
			...(entry.triggerName ? [{type: 1, name: 'trigger_name', value: entry.triggerName}] : [])
		]
	}));
	for (const [name, type, fields] of [
		['Host defaults', 'zabbix_status_grid', []],
		['Host overrides', 'zabbix_status_grid', [
			{type: 0, name: 'size', value: 32}, {type: 1, name: 'ok_color', value: 'AABBCC'},
			{type: 1, name: 'hover_text', value: '{{HOST.NAME}.regsub("^(.*)$", "prefix-\\1")}'}
		]],
		['Trigger overrides', 'zabbix_trigger_status_grid', [
			{type: 0, name: 'size', value: 6}, {type: 1, name: 'ok_color', value: '123456'}
		]],
		['Inherited OK color', 'zabbix_trigger_status_grid', [{type: 1, name: 'ok_color', value: ''}]]
	]) {
		const index = widgets.length;
		widgets.push({type, name, x: (index % 3) * 24, y: Math.floor(index / 3) * 10,
			width: 24, height: 10, fields: [{type: 0, name: 'max_hosts', value: 5}, ...fields]});
	}
	const dashboard = await api('dashboard.create', {
		name: 'Temporary host tag and grid defaults test', pages: [{widgets}]
	});
	let browser;
	try {
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const responses = new Map();
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('response', async (response) => {
			if (response.url().includes('widget.zabbix_status_grid.view')
					|| response.url().includes('widget.zabbix_trigger_status_grid.view')) {
				const data = await response.json();
				responses.set(data.name, data);
			}
		});
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${dashboard.dashboardids[0]}`, baseUrl).href);
		const deadline = Date.now() + 30000;
		while (responses.size < widgets.length && Date.now() < deadline) {
			await page.waitForTimeout(100);
		}
		assert.equal(responses.size, widgets.length);
		for (const entry of cases) {
			const hosts = entry.tags.length ? await api('host.get', {
				output: ['hostid'], monitored_hosts: true, with_monitored_triggers: true,
				groupids: entry.groupids ? subgroups : null, inheritedTags: true,
				tags: entry.tags, evaltype: entry.evaltype ?? 0
			}) : null;
			const expected = hosts && !hosts.length ? [] : await api('trigger.get', {
				output: ['triggerid'], monitored: true, sortfield: 'triggerid', limit: 6,
				...(hosts ? {hostids: hosts.map((host) => host.hostid)} : {}),
				...(entry.groupids ? {groupids: subgroups} : {}),
				...(entry.triggerName ? {search: {description: entry.triggerName}, searchWildcardsEnabled: true} : {})
			});
			const actual = responses.get(entry.name);
			assert.deepEqual(actual.hosts.map((host) => host.id), expected.slice(0, 5).map((trigger) => trigger.triggerid));
			assert.equal(actual.source_truncated, expected.length > 5);
		}
		assert.equal(responses.get('Missing tags').hosts.length, 0);
		assert.ok(responses.get('Direct tags').hosts.length);
		assert.ok(responses.get('Template tags').hosts.length);
		const directTemplateTags = await api('host.get', {
			output: ['hostid'], monitored_hosts: true, with_monitored_triggers: true, tags: [inherited]
		});
		const allTemplateTags = await api('host.get', {
			output: ['hostid'], monitored_hosts: true, with_monitored_triggers: true,
			tags: [inherited], inheritedTags: true
		});
		const directIds = new Set(directTemplateTags.map((host) => host.hostid));
		const templateOnly = allTemplateTags.filter((host) => !directIds.has(host.hostid));
		assert.ok(templateOnly.length);
		const templateOnlyTriggers = await api('trigger.get', {
			output: ['triggerid'], monitored: true, hostids: templateOnly.map((host) => host.hostid), limit: 1
		});
		assert.ok(templateOnlyTriggers.length);
		assert.deepEqual([responses.get('Unfiltered').settings.size, responses.get('Unfiltered').settings.ok_color],
			[24, '9CCC65']);
		assert.deepEqual([responses.get('Host defaults').settings.size, responses.get('Host defaults').settings.ok_color],
			[24, '9CCC65']);
		assert.deepEqual([responses.get('Host overrides').settings.size, responses.get('Host overrides').settings.ok_color],
			[32, 'AABBCC']);
		assert.ok(responses.get('Host defaults').hosts.length);
		for (const host of responses.get('Host defaults').hosts) {
			assert.equal(host.hover_text, host.name);
		}
		for (const host of responses.get('Host overrides').hosts) {
			assert.equal(host.hover_text, `prefix-${host.name}`);
		}
		assert.deepEqual([responses.get('Trigger overrides').settings.size, responses.get('Trigger overrides').settings.ok_color],
			[6, '123456']);
		assert.equal(responses.get('Inherited OK color').settings.ok_color, '');
		assert.deepEqual(errors, []);

		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		const widget = page.locator('.dashboard-grid-widget').filter({has: page.getByText('Direct tags', {exact: true})});
		await widget.getByRole('button', {name: 'Edit widget settings'}).click();
		await page.getByText('Host tags', {exact: true}).waitFor();
		assert.equal(await page.locator('[name="host_tags[0][tag]"]').inputValue(), 'simulation');
	}
	finally {
		if (browser) {
			await browser.close();
		}
		await api('dashboard.delete', dashboard.dashboardids);
	}
});

test('Host tag filtering accepts either host of a multi-host trigger', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 120000
}, async () => {
	const hosts = await api('host.get', {
		output: ['hostid', 'host'], monitored_hosts: true,
		tags: [{tag: 'simulation-host', operator: 4, value: ''}], selectTags: ['tag', 'value']
	});
	const items = await api('item.get', {
		output: ['hostid', 'key_'], hostids: hosts.map((host) => host.hostid), monitored: true,
		filter: {key_: 'sim.clock', value_type: 3}
	});
	const itemHosts = new Set(items.map((item) => item.hostid));
	const selected = hosts.filter((host) => itemHosts.has(host.hostid)
		&& /^[a-zA-Z0-9._-]+$/.test(host.host)).slice(0, 2);
	assert.equal(selected.length, 2);
	const name = `Temporary multi-host grid test ${Date.now()}`;
	let triggerId;
	let dashboardId;
	let browser;
	try {
		const trigger = await api('trigger.create', {
			description: name,
			expression: selected.map((host) => `last(/${host.host}/sim.clock)<0`).join(' and ')
		});
		triggerId = trigger.triggerids[0];
		const values = selected.map((host) => host.tags.find((tag) => tag.tag === 'simulation-host').value);
		const dashboard = await api('dashboard.create', {
			name: 'Temporary multi-host grid test',
			pages: [{widgets: [...values, 'no-such-host-992211'].map((value, index) => ({
				type: 'zabbix_trigger_status_grid', name: `Host ${index}`, x: index * 24, y: 0,
				width: 24, height: 10, fields: [
					{type: 1, name: 'trigger_name', value: name},
					{type: 1, name: 'host_tags.0.tag', value: 'simulation-host'},
					{type: 0, name: 'host_tags.0.operator', value: 1},
					{type: 1, name: 'host_tags.0.value', value}
				]
			}))}]
		});
		dashboardId = dashboard.dashboardids[0];
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage();
		const responses = new Map();
		page.on('response', async (response) => {
			if (response.url().includes('widget.zabbix_trigger_status_grid.view')) {
				const data = await response.json();
				responses.set(data.name, data);
			}
		});
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${dashboardId}`, baseUrl).href);
		const deadline = Date.now() + 30000;
		while (responses.size < 3 && Date.now() < deadline) {
			await page.waitForTimeout(100);
		}
		assert.equal(responses.size, 3);
		for (const name of ['Host 0', 'Host 1']) {
			assert.deepEqual(responses.get(name).hosts.map((item) => item.id), [triggerId]);
			assert.deepEqual(responses.get(name).hosts[0].hostids.sort(),
				selected.map((host) => host.hostid).sort());
		}
		assert.equal(responses.get('Host 2').hosts.length, 0);
	}
	finally {
		if (browser) {
			await browser.close();
		}
		try {
			if (dashboardId) {
				await api('dashboard.delete', [dashboardId]);
			}
		}
		finally {
			if (triggerId) {
				await api('trigger.delete', [triggerId]);
			}
		}
	}
});
