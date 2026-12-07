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
