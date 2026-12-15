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

async function until(check, timeout = 90000) {
	const deadline = Date.now() + timeout;
	while (Date.now() < deadline) {
		const result = await check();
		if (result) {
			return result;
		}
		await new Promise((resolve) => setTimeout(resolve, 1000));
	}
	throw new Error('Timed out waiting for Zabbix fixture');
}

test('Item threshold color pickers work independently of the previous palette', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 120000
}, async () => {
	const dashboard = await api('dashboard.create', {
		name: `Temporary threshold color test ${Date.now()}`,
		...(process.env.ZABBIX_GRID_TEST_USERID
			? {users: [{userid: process.env.ZABBIX_GRID_TEST_USERID, permission: 3}]} : {}),
		pages: [{widgets: [{
			type: 'zabbix_item_status_grid', name: 'Threshold colors',
			x: 0, y: 0, width: 24, height: 8,
			fields: [{type: 0, name: 'mode', value: 1}]
		}]}]
	});
	const dashboardId = dashboard.dashboardids[0];
	let browser;
	try {
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${dashboardId}`, baseUrl).href);
		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		const widget = page.locator('.dashboard-grid-widget').filter({hasText: 'Threshold colors'});
		const edit = () => widget.getByRole('button', {name: 'Edit widget settings'}).click();
		await page.evaluate(() => colorPalette.setThemeColors([]));
		await edit();
		const dialog = page.getByRole('dialog');
		const table = dialog.locator('#thresholds-table');
		const add = () => table.locator('.element-table-add').click();
		const pickers = table.locator('z-color-picker');
		const choose = async (index, color) => {
			await pickers.nth(index).locator('.color-picker-box').click();
			await page.locator(`.color-picker-dialog .color-picker-color[data-color="${color}"]`).click();
			assert.equal(await pickers.nth(index).getAttribute('color'), color);
		};
		await add();
		assert.match(await pickers.nth(0).getAttribute('color'), /^[0-9A-F]{6}$/);
		await table.locator('[name="thresholds[0][threshold]"]').fill('10');
		await choose(0, 'FF0000');
		await add();
		assert.match(await pickers.nth(1).getAttribute('color'), /^[0-9A-F]{6}$/);
		await table.locator('[name="thresholds[1][threshold]"]').fill('20');
		await choose(1, '00FF00');
		await dialog.getByRole('button', {name: 'Apply'}).click();
		await page.getByRole('button', {name: 'Save changes'}).click();
		await page.getByRole('button', {name: 'Edit dashboard'}).waitFor();

		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		await page.evaluate(() => colorPalette.setThemeColors(['ABCDEF']));
		await edit();
		assert.equal(await pickers.nth(0).getAttribute('color'), 'FF0000');
		assert.equal(await pickers.nth(1).getAttribute('color'), '00FF00');
		await add();
		assert.match(await pickers.nth(2).getAttribute('color'), /^[0-9A-F]{6}$/);
		assert.notEqual(await pickers.nth(2).getAttribute('color'), 'ABCDEF');
		await table.locator('[name="thresholds[2][threshold]"]').fill('30');
		await choose(2, '0040FF');
		await dialog.getByRole('button', {name: 'Apply'}).click();
		await page.getByRole('button', {name: 'Save changes'}).click();
		await page.getByRole('button', {name: 'Edit dashboard'}).waitFor();
		const saved = await api('dashboard.get', {dashboardids: [dashboardId], selectPages: 'extend'});
		const fields = saved[0].pages[0].widgets[0].fields;
		assert.deepEqual([0, 1, 2].map((index) =>
			fields.find((field) => field.name === `thresholds.${index}.color`).value),
		['FF0000', '00FF00', '0040FF']);
		assert.deepEqual(errors, []);
	}
	finally {
		if (browser) {
			await browser.close();
		}
		await api('dashboard.delete', [dashboardId]);
	}
});

test('Item grid can hide items without recent data before applying the limit', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 180000
}, async () => {
	const suffix = `${Date.now()}${Math.floor(Math.random() * 100000)}`;
	const prefix = `Grid no data ${suffix}`;
	const batchPrefix = `Grid batching ${suffix}`;
	const hostname = `grid-no-data-${suffix}`;
	const created = {};
	let browser;
	try {
		created.group = (await api('hostgroup.create', {name: prefix})).groupids[0];
		if (process.env.ZABBIX_GRID_TEST_USERGROUPID) {
			await api('usergroup.update', {
				usrgrpid: process.env.ZABBIX_GRID_TEST_USERGROUPID,
				hostgroup_rights: [{id: created.group, permission: 2}]
			});
		}
		created.host = (await api('host.create', {
			host: hostname, groups: [{groupid: created.group}]
		})).hostids[0];
		const names = ['missing problem', 'missing', 'old', 'zero', 'text', 'value'];
		created.items = (await api('item.create', names.map((name) => ({
			hostid: created.host, name: `${prefix} ${name}`, key_: `grid.no.data.${suffix}.${name.replace(' ', '.')}`,
			type: 2, value_type: name === 'text' ? 4 : 3
		})))).itemids;
		created.batchItems = (await api('item.create', Array.from({length: 253}, (_, index) => ({
			hostid: created.host, name: `${batchPrefix} ${index}`, key_: `grid.no.data.batch.${suffix}.${index}`,
			type: 2, value_type: 3
		})))).itemids;
		created.trigger = (await api('trigger.create', {
			description: `${prefix} problem`,
			expression: `last(/${hostname}/grid.no.data.${suffix}.value)>0 or `
				+ `count(/${hostname}/grid.no.data.${suffix}.missing.problem,1h)>0`,
			priority: 4
		})).triggerids[0];
		const historyPeriod = (await api('settings.get', {output: ['history_period']})).history_period;
		const periodMatch = /^(\d+)([smhdwy]?)$/.exec(historyPeriod);
		assert.ok(periodMatch, `Unexpected history period ${historyPeriod}`);
		const periodSeconds = Number(periodMatch[1]) * ({'': 1, s: 1, m: 60, h: 3600, d: 86400,
			w: 604800, y: 31536000})[periodMatch[2]];
		const values = [
			{itemid: created.items[2], value: '1', clock: Math.floor(Date.now() / 1000) - periodSeconds - 60},
			{itemid: created.items[3], value: '0'},
			{itemid: created.items[4], value: 'hello'},
			{itemid: created.items[5], value: '5'},
			{itemid: created.batchItems[251], value: '1'},
			{itemid: created.batchItems[252], value: '2'}
		];
		for (const value of values) {
			await until(async () => !(await api('history.push', [value])).data[0].error);
		}
		await until(async () => (await api('problem.get', {
			output: ['eventid'], objectids: [created.trigger]
		})).length > 0);

		const cases = [
			['Default', []],
			['Ascending', [{type: 0, name: 'sort_order', value: 1}]],
			['Descending', [{type: 0, name: 'sort_order', value: 2}]],
			['Value ascending', [{type: 0, name: 'sort_order', value: 3}]],
			['Value descending', [{type: 0, name: 'sort_order', value: 4}]],
			['Threshold value ascending', [{type: 0, name: 'mode', value: 1},
				{type: 0, name: 'sort_order', value: 3}]],
			['Hidden', [{type: 0, name: 'hide_no_data', value: 1}]],
			['Thresholds', [{type: 0, name: 'hide_no_data', value: 1}, {type: 0, name: 'mode', value: 1}]],
			['Limit', [{type: 0, name: 'hide_no_data', value: 1}, {type: 0, name: 'max_hosts', value: 2}]],
			['Exact limit', [{type: 0, name: 'hide_no_data', value: 1}, {type: 0, name: 'max_hosts', value: 3}]],
			['No matches', [{type: 0, name: 'hide_no_data', value: 1},
				{type: 1, name: 'item_name', value: `${prefix} missing*`}]],
			['Batch boundary', [{type: 0, name: 'hide_no_data', value: 1}, {type: 0, name: 'max_hosts', value: 1},
				{type: 1, name: 'item_name', value: `${batchPrefix} *`}]]
		];
		const dashboard = await api('dashboard.create', {
			name: `Temporary ${prefix}`,
			...(process.env.ZABBIX_GRID_TEST_USERID
				? {users: [{userid: process.env.ZABBIX_GRID_TEST_USERID, permission: 3}]} : {}),
			pages: [{widgets: cases.map(([name, fields], index) => ({
				type: 'zabbix_item_status_grid', name, x: (index % 3) * 24,
				y: Math.floor(index / 3) * 8, width: 24, height: 8,
				fields: [
					{type: 2, name: 'groupids.0', value: created.group},
					...(!fields.some((field) => field.name === 'item_name')
						? [{type: 1, name: 'item_name', value: `${prefix} *`}] : []),
					...fields
				]
			}))}]
		});
		created.dashboard = dashboard.dashboardids[0];
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const responses = new Map();
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('response', (response) => {
			if (response.url().includes('widget.zabbix_item_status_grid.view')) {
				response.json().then((data) => responses.set(data.name, data), (error) => errors.push(error.message));
			}
		});
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${created.dashboard}`, baseUrl).href);
		await until(() => responses.size === cases.length, 30000);
		const ids = (name) => responses.get(name).hosts.map((item) => item.id);
		assert.deepEqual(ids('Default'), created.items);
		assert.equal(responses.get('Default').settings.sort_order, 0);
		assert.equal(responses.get('Ascending').settings.sort_order, 1);
		assert.equal(responses.get('Descending').settings.sort_order, 2);
		for (const [name, expected] of [
			['Ascending', [1, 0, 2, 4, 5, 3]],
			['Descending', [3, 5, 4, 2, 0, 1]],
			['Value ascending', [3, 5, 4, 1, 0, 2]],
			['Value descending', [5, 3, 4, 1, 0, 2]],
			['Threshold value ascending', [3, 5, 4, 1, 0, 2]]
		]) {
			const widget = page.locator('.dashboard-grid-widget').filter({has: page.getByText(name, {exact: true})});
			await until(async () => await widget.locator('.sg-indicator').count() === expected.length);
			assert.deepEqual(await widget.locator('.sg-indicator').evaluateAll((elements) =>
				elements.map((element) => element.dataset.itemid)), expected.map((index) => created.items[index]));
		}
		assert.equal(responses.get('Default').hosts[0].status, 'problem');
		assert.deepEqual(responses.get('Value ascending').hosts.map((item) => item.sort_value),
			[null, null, null, '0', 'hello', '5']);
		assert.deepEqual(ids('Hidden'), created.items.slice(3));
		assert.deepEqual(ids('Thresholds'), created.items.slice(3));
		assert.equal(responses.get('Thresholds').hosts[1].status, 'unknown');
		assert.deepEqual(ids('Limit'), created.items.slice(3, 5));
		assert.equal(responses.get('Limit').source_truncated, true);
		assert.deepEqual(ids('Exact limit'), created.items.slice(3));
		assert.equal(responses.get('Exact limit').source_truncated, false);
		assert.deepEqual(ids('No matches'), []);
		assert.equal(responses.get('No matches').source_truncated, false);
		assert.deepEqual(ids('Batch boundary'), [created.batchItems[251]]);
		assert.equal(responses.get('Batch boundary').source_truncated, true);
		assert.deepEqual(errors, []);

		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		const widget = page.locator('.dashboard-grid-widget').filter({has: page.getByText('Default', {exact: true})});
		await widget.getByRole('button', {name: 'Edit widget settings'}).click();
		const dialog = page.getByRole('dialog');
		const checkbox = dialog.getByLabel('Hide items without recent data');
		assert.equal(await checkbox.isChecked(), false);
		const sortSelect = dialog.locator('z-select[name="sort_order"]');
		assert.equal(await sortSelect.locator('input').inputValue(), '0');
		await sortSelect.locator('button').click();
		await sortSelect.locator('li[value="2"]').click();
		assert.equal(await dialog.locator('[data-hintbox-contents*="even if they have related problems"]').count(), 1);
		await checkbox.check();
		const update = page.waitForResponse((response) =>
			response.url().includes('widget.zabbix_item_status_grid.view'));
		await dialog.getByRole('button', {name: 'Apply'}).click();
		assert.deepEqual((await (await update).json()).hosts.map((item) => item.id), created.items.slice(3));
		await page.getByRole('button', {name: 'Save changes'}).click();
		await page.getByRole('button', {name: 'Edit dashboard'}).waitFor();
		const saved = await api('dashboard.get', {dashboardids: [created.dashboard], selectPages: 'extend'});
		const fields = saved[0].pages[0].widgets.find((entry) => entry.name === 'Default').fields;
		assert.equal(fields.find((field) => field.name === 'hide_no_data').value, '1');
		assert.equal(fields.find((field) => field.name === 'sort_order').value, '2');
		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		await widget.getByRole('button', {name: 'Edit widget settings'}).click();
		assert.equal(await sortSelect.locator('input').inputValue(), '2');
		await sortSelect.locator('button').click();
		await sortSelect.locator('li[value="4"]').click();
		await dialog.getByRole('button', {name: 'Apply'}).click();
		await page.getByRole('button', {name: 'Save changes'}).click();
		await page.getByRole('button', {name: 'Edit dashboard'}).waitFor();
		const savedValue = await api('dashboard.get', {dashboardids: [created.dashboard], selectPages: 'extend'});
		const valueFields = savedValue[0].pages[0].widgets.find((entry) => entry.name === 'Default').fields;
		assert.equal(valueFields.find((field) => field.name === 'sort_order').value, '4');
	}
	finally {
		if (browser) {
			await browser.close();
		}
		if (created.dashboard) {
			await api('dashboard.delete', [created.dashboard]);
		}
		if (created.host) {
			await api('host.delete', [created.host]);
		}
		if (created.group) {
			await api('hostgroup.delete', [created.group]);
		}
	}
});

test('Compact view can be enabled and saved in all three grids', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 120000
}, async () => {
	const hosts = await api('host.get', {
		output: ['hostid'], filter: {host: ['sim-lab']}, selectHostGroups: ['groupid']
	});
	assert.equal(hosts.length, 1);
	assert.ok(hosts[0].hostgroups.length);
	const types = [
		['Host', 'zabbix_status_grid'],
		['Trigger', 'zabbix_trigger_status_grid'],
		['Item', 'zabbix_item_status_grid']
	];
	const dashboard = await api('dashboard.create', {
		name: `Temporary compact grid test ${Date.now()}`,
		pages: [{widgets: types.map(([name, type], index) => ({
			type, name, x: index * 24, y: 0, width: 24, height: 10,
			fields: [
				{type: 2, name: 'groupids.0', value: hosts[0].hostgroups[0].groupid},
				{type: 1, name: 'tag_keys', value: ''},
				{type: 0, name: 'max_hosts', value: 5},
				{type: 0, name: 'show_legend', value: 0}
			]
		}))}]
	});
	let browser;
	try {
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const responses = new Map();
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('response', (response) => {
			if (/widget\.zabbix_(?:item_status|trigger_status|status)_grid\.view/.test(response.url())) {
				response.json().then((data) => responses.set(data.name, data), (error) => errors.push(error.message));
			}
		});
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${dashboard.dashboardids[0]}`, baseUrl).href);
		await until(() => responses.size === types.length, 30000);
		for (const [name] of types) {
			assert.equal(responses.get(name).settings.compact_view, false);
			assert.ok(responses.get(name).hosts.length, name);
		}
		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		for (const [name, type] of types) {
			const widget = page.locator('.dashboard-grid-widget').filter({has: page.getByText(name, {exact: true})});
			await widget.getByRole('button', {name: 'Edit widget settings'}).click();
			const dialog = page.getByRole('dialog');
			const checkbox = dialog.getByLabel('Compact view');
			assert.equal(await checkbox.isChecked(), false);
			assert.equal(await dialog.locator('[data-hintbox-contents*="Combines indicators into one grid"]').count(), 1);
			await checkbox.check();
			const updatedResponse = page.waitForResponse((response) =>
				response.url().includes(`widget.${type}.view`));
			await dialog.getByRole('button', {name: 'Apply'}).click();
			const updated = await (await updatedResponse).json();
			assert.equal(updated.name, name);
			assert.equal(updated.settings.compact_view, true);
			await widget.locator('.sg-indicator').first().waitFor();
			assert.equal(await widget.locator('.sg-group-heading, .sg-group-severity').count(), 0);
		}
		await page.getByRole('button', {name: 'Save changes'}).click();
		await page.getByRole('button', {name: 'Edit dashboard'}).waitFor();
		await page.waitForLoadState('networkidle');
		responses.clear();
		await page.reload();
		await until(() => responses.size === types.length, 30000);
		for (const [name] of types) {
			assert.equal(responses.get(name).settings.compact_view, true);
		}
		assert.deepEqual(errors, []);
	}
	finally {
		if (browser) {
			await browser.close();
		}
		await api('dashboard.delete', dashboard.dashboardids);
	}
});

test('host patterns filter Item and Trigger grids before the source limit', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 120000
}, async () => {
	const suffix = `${Date.now()}${Math.floor(Math.random() * 100000)}`;
	const prefix = `grid-host-filter-${suffix}`;
	const names = [`${prefix}-alpha`, `${prefix}-beta`, `${prefix}-gamma`];
	const created = {};
	let browser;
	try {
		created.group = (await api('hostgroup.create', {name: prefix})).groupids[0];
		created.hosts = (await api('host.create', names.map((host, index) => ({
			host, groups: [{groupid: created.group}],
			tags: [{tag: 'grid-filter-role', value: index === 1 ? 'other' : 'matching'}]
		})))).hostids;
		created.items = (await api('item.create', created.hosts.map((hostid) => ({
			hostid, name: prefix, key_: `grid.filter.${suffix}`, type: 2, value_type: 3
		})))).itemids;
		created.triggers = (await api('trigger.create', [
			...names.map((host, index) => ({
				description: `${prefix}-${index}`, expression: `last(/${host}/grid.filter.${suffix})>0`
			})),
			{description: `${prefix}-multi`, expression: names.slice(0, 2).map((host) =>
				`last(/${host}/grid.filter.${suffix})>0`).join(' and ')}
		])).triggerids;
		const cases = [
			['Empty', [], [], [0, 1, 2], [0, 1, 2, 3]],
			['Exact', [names[1]], [], [1], [1, 3]],
			['Wildcard', [`${prefix}-a*`], [], [0], [0, 3]],
			['Multiple', [names[0], names[2]], [], [0, 2], [0, 2, 3]],
			['Any', ['*', names[0]], [], [0, 1, 2], [0, 1, 2, 3]],
			['Default maintenance', [names[1]], [], [1], [1, 3]],
			['None', [`${prefix}-missing*`], [], [], []],
			['Intersection', [names[1]], [
				{type: 1, name: 'host_tags.0.tag', value: 'grid-filter-role'},
				{type: 0, name: 'host_tags.0.operator', value: 1},
				{type: 1, name: 'host_tags.0.value', value: 'matching'}
			], [], []]
		];
		const widgets = ['item', 'trigger'].flatMap((kind) => cases.map(([name, patterns, extra]) => ({
			type: `zabbix_${kind}_status_grid`, name: `${kind} ${name}`,
			fields: [
				{type: 2, name: 'groupids.0', value: created.group},
				...(name === 'Default maintenance' ? [] : [{type: 0, name: 'maintenance', value: 2}]),
				{type: 1, name: kind === 'item' ? 'item_name' : 'trigger_name', value: `${prefix}*`},
				...patterns.map((value, index) => ({type: 1, name: `hosts.${index}`, value})),
				...extra
			]
		})));
		widgets.push({type: 'zabbix_item_status_grid', name: 'item Limit', fields: [
			{type: 2, name: 'groupids.0', value: created.group},
			{type: 1, name: 'item_name', value: `${prefix}*`},
			{type: 1, name: 'hosts.0', value: names[2]},
			{type: 0, name: 'max_hosts', value: 1}
		]});
		widgets.push({type: 'zabbix_trigger_status_grid', name: 'trigger Limit', fields: [
			{type: 2, name: 'groupids.0', value: created.group},
			{type: 1, name: 'trigger_name', value: `${prefix}*`},
			{type: 1, name: 'hosts.0', value: names[2]},
			{type: 0, name: 'max_hosts', value: 1}
		]});
		created.dashboard = (await api('dashboard.create', {
			name: prefix, pages: [{widgets: widgets.map((widget, index) => ({
				...widget, x: (index % 3) * 24, y: Math.floor(index / 3) * 7, width: 24, height: 7
			}))}]
		})).dashboardids[0];
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const responses = new Map();
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('response', (response) => {
			if (/widget\.zabbix_(?:item|trigger)_status_grid\.view/.test(response.url())) {
				response.json().then((data) => responses.set(data.name, data), (error) => errors.push(error.message));
			}
		});
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${created.dashboard}`, baseUrl).href);
		await until(() => responses.size === widgets.length, 30000);
		for (const [name, , , itemIndexes, triggerIndexes] of cases) {
			for (const [kind, indexes, ids] of [
				['item', itemIndexes, created.items], ['trigger', triggerIndexes, created.triggers]
			]) {
				assert.deepEqual(responses.get(`${kind} ${name}`).hosts.map((entry) => entry.id).sort(),
					indexes.map((index) => ids[index]).sort(), `${kind} ${name}`);
			}
		}
		assert.deepEqual(responses.get('item Limit').hosts.map((entry) => entry.id), [created.items[2]]);
		assert.equal(responses.get('item Limit').source_truncated, false);
		assert.deepEqual(responses.get('trigger Limit').hosts.map((entry) => entry.id), [created.triggers[2]]);
		assert.equal(responses.get('trigger Limit').source_truncated, false);
		assert.deepEqual(errors, []);

		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		for (const kind of ['item', 'trigger']) {
			const widget = page.locator('.dashboard-grid-widget')
				.filter({has: page.getByText(`${kind} Wildcard`, {exact: true})});
			await widget.getByRole('button', {name: 'Edit widget settings'}).click();
			const dialog = page.getByRole('dialog');
			await dialog.locator('[name="hosts[]"]').first().waitFor({state: 'attached'});
			assert.deepEqual(await dialog.locator('[name="hosts[]"]').evaluateAll((fields) =>
				fields.map((field) => field.value)), [`${prefix}-a*`]);
			assert.equal(await dialog.getByRole('button', {name: 'Select'}).count() >= 1, true);
			const input = dialog.getByPlaceholder('patterns');
			const addedPattern = kind === 'item' ? names[2] : `${prefix}-g*`;
			await input.click();
			await input.pressSequentially(addedPattern);
			await page.locator('.multiselect-suggest li[data-id]').filter({hasText: addedPattern}).first().click();
			assert.deepEqual((await dialog.locator('[name="hosts[]"]').evaluateAll((fields) =>
				fields.map((field) => field.value))).sort(), [`${prefix}-a*`, addedPattern].sort());
			const updatedResponse = page.waitForResponse((response) =>
				response.url().includes(`widget.zabbix_${kind}_status_grid.view`));
			await dialog.getByRole('button', {name: 'Apply'}).click();
			const updated = await (await updatedResponse).json();
			const ids = kind === 'item'
				? [created.items[0], created.items[2]]
				: [created.triggers[0], created.triggers[2], created.triggers[3]];
			assert.deepEqual(updated.hosts.map((entry) => entry.id).sort(), ids.sort());
		}
		await page.getByRole('button', {name: 'Save changes'}).click();
		await page.getByRole('button', {name: 'Edit dashboard'}).waitFor();
		const saved = await api('dashboard.get', {dashboardids: [created.dashboard], selectPages: 'extend'});
		for (const kind of ['item', 'trigger']) {
			const fields = saved[0].pages[0].widgets.find((widget) => widget.name === `${kind} Wildcard`).fields;
			assert.deepEqual(fields.filter((field) => /^hosts\.\d+$/.test(field.name))
				.map((field) => field.value).sort(),
				[`${prefix}-a*`, kind === 'item' ? names[2] : `${prefix}-g*`].sort());
		}
	}
	finally {
		if (browser) {
			await browser.close();
		}
		if (created.dashboard) {
			await api('dashboard.delete', [created.dashboard]);
		}
		if (created.hosts) {
			await api('host.delete', created.hosts);
		}
		if (created.group) {
			await api('hostgroup.delete', [created.group]);
		}
	}
});

test('maintenance and manual suppression apply across all grids', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 360000
}, async () => {
	const suffix = `${Date.now()}${Math.floor(Math.random() * 100000)}`;
	const prefix = `Maintenance grid ${suffix}`;
	const hostNames = [`grid-maint-${suffix}-a`, `grid-maint-${suffix}-b`];
	const created = {hosts: []};
	let browser;
	try {
		const group = await api('hostgroup.create', {name: prefix});
		created.group = group.groupids[0];
		const scopedGroup = await api('hostgroup.create', {name: `${prefix} scoped`});
		created.scopedGroup = scopedGroup.groupids[0];
		const hosts = await api('host.create', hostNames.map((host, index) => ({
			host,
			groups: [{groupid: created.group}, ...(index === 0 ? [{groupid: created.scopedGroup}] : [])],
			tags: [{tag: 'grid-maintenance-role', value: index === 0 ? 'a' : 'b'}]
		})));
		created.hosts = hosts.hostids;
		const items = await api('item.create', hosts.hostids.map((hostid, index) => ({
			hostid, name: `${prefix} item ${index}`, key_: `grid.maintenance.${suffix}`,
			type: 2, value_type: 3
		})));
		const triggers = await api('trigger.create', [
			{description: `${prefix} single`, expression: `last(/${hostNames[0]}/grid.maintenance.${suffix})>0`,
				priority: 4},
			{description: `${prefix} multi`, expression: hostNames.map((host) =>
				`last(/${host}/grid.maintenance.${suffix})>0`).join(' and '), priority: 2}
		]);
		for (const itemid of items.itemids) {
			await until(async () => !(await api('history.push', [{itemid, value: '1'}])).data[0].error);
		}
		const problems = await until(async () => {
			const result = await api('problem.get', {
				output: ['eventid', 'objectid'], objectids: triggers.triggerids
			});
			return result.length === 2 ? result : null;
		});
		const singleEvent = problems.find((problem) => problem.objectid === triggers.triggerids[0]).eventid;
		const multiEvent = problems.find((problem) => problem.objectid === triggers.triggerids[1]).eventid;
		await api('event.acknowledge', {eventids: [singleEvent], action: 32, suppress_until: 0});
		const suppression = async (eventid) => (await api('problem.get', {
			eventids: [eventid], output: ['eventid'], selectSuppressionData: ['maintenanceid']
		}))[0].suppression_data;
		await until(async () => (await suppression(singleEvent)).some((entry) => entry.maintenanceid === '0'));

		const types = [
			['Host', 'zabbix_status_grid', []],
			['Trigger', 'zabbix_trigger_status_grid', [{type: 1, name: 'trigger_name', value: `${prefix}*`}]],
			['Item', 'zabbix_item_status_grid', [{type: 1, name: 'item_name', value: `${prefix}*`}]]
		];
		const modes = [
			['Default', []],
			['Dim', [{type: 0, name: 'maintenance', value: 1}]],
			['Show', [{type: 0, name: 'maintenance', value: 2}]],
			['Show manual', [{type: 0, name: 'maintenance', value: 2},
				{type: 0, name: 'include_suppressed', value: 1}]]
		];
		const widgets = types.flatMap(([label, type, fields]) => modes.map(([mode, options]) => ({
			type, name: `${label} ${mode}`, fields: [
				{type: 2, name: 'groupids.0', value: created.group}, ...fields, ...options
			]
		})));
		widgets.push({type: 'zabbix_trigger_status_grid', name: 'Trigger limit', fields: [
			{type: 2, name: 'groupids.0', value: created.group},
			{type: 1, name: 'trigger_name', value: `${prefix}*`},
			{type: 0, name: 'max_hosts', value: 1}
		]});
		widgets.push({type: 'zabbix_trigger_status_grid', name: 'Trigger scoped', fields: [
			{type: 2, name: 'groupids.0', value: created.scopedGroup},
			{type: 1, name: 'trigger_name', value: `${prefix}*`},
			{type: 1, name: 'host_tags.0.tag', value: 'grid-maintenance-role'},
			{type: 0, name: 'host_tags.0.operator', value: 1},
			{type: 1, name: 'host_tags.0.value', value: 'a'}
		]});
		const dashboard = await api('dashboard.create', {
			name: prefix, pages: [{widgets: widgets.map((widget, index) => ({
				...widget, x: (index % 3) * 24, y: Math.floor(index / 3) * 7, width: 24, height: 7
			}))}]
		});
		created.dashboard = dashboard.dashboardids[0];
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const responses = new Map();
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('response', (response) => {
			if (/widget\.zabbix_(?:item_status|trigger_status|status)_grid\.view/.test(response.url())) {
				response.json().then((data) => responses.set(data.name, data), (error) => errors.push(error.message));
			}
		});
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		const load = async () => {
			responses.clear();
			await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${created.dashboard}`, baseUrl).href);
			await until(() => responses.size === widgets.length, 30000);
			assert.deepEqual(errors, []);
		};
		const entry = (name, id) => responses.get(name).hosts.find((host) => host.id === id);
		await load();
		assert.equal(entry('Trigger Default', triggers.triggerids[0]).severity, null);
		assert.equal(entry('Trigger Show manual', triggers.triggerids[0]).severity, 4);
		assert.equal(entry('Host Default', hosts.hostids[0]).severity, 2);
		assert.equal(entry('Host Show manual', hosts.hostids[0]).severity, 4);
		assert.equal(entry('Item Default', items.itemids[0]).severity, 2);
		assert.equal(entry('Item Show manual', items.itemids[0]).severity, 4);

		const now = Math.floor(Date.now() / 1000);
		const maintenance = await api('maintenance.create', {
			name: prefix, active_since: now - 60, active_till: now + 1800,
			hosts: [{hostid: hosts.hostids[0]}],
			timeperiods: [{timeperiod_type: 0, start_date: now - 60, period: 1200}]
		});
		created.maintenance = maintenance.maintenanceids[0];
		await until(async () => {
			const state = await api('host.get', {hostids: [hosts.hostids[0]], output: ['maintenance_status']});
			return state[0].maintenance_status === '1'
				&& (await suppression(singleEvent)).some((entry) => entry.maintenanceid === created.maintenance);
		}, 150000);
		assert.equal((await suppression(multiEvent)).some((entry) => entry.maintenanceid !== '0'), false);
		await load();
		assert.equal(entry('Host Default', hosts.hostids[0]), undefined);
		assert.equal(entry('Item Default', items.itemids[0]), undefined);
		assert.equal(entry('Trigger Default', triggers.triggerids[0]), undefined);
		assert.ok(entry('Trigger Default', triggers.triggerids[1]));
		assert.ok(entry('Trigger scoped', triggers.triggerids[1]));
		assert.equal(entry('Trigger limit', triggers.triggerids[1]).dimmed, false);
		assert.equal(entry('Host Dim', hosts.hostids[0]).dimmed, true);
		assert.equal(entry('Item Dim', items.itemids[0]).dimmed, true);
		assert.equal(entry('Trigger Dim', triggers.triggerids[0]).dimmed, true);
		assert.equal(entry('Trigger Dim', triggers.triggerids[1]).dimmed, false);
		assert.equal(entry('Host Show', hosts.hostids[0]).dimmed, false);

		await api('maintenance.update', {
			maintenanceid: created.maintenance, hosts: hosts.hostids.map((hostid) => ({hostid}))
		});
		await until(async () => {
			const state = await api('host.get', {hostids: [hosts.hostids[1]], output: ['maintenance_status']});
			return state[0].maintenance_status === '1'
				&& (await suppression(multiEvent)).some((entry) => entry.maintenanceid === created.maintenance);
		}, 150000);
		await load();
		for (const name of ['Host Default', 'Trigger Default', 'Item Default']) {
			assert.equal(responses.get(name).hosts.length, 0);
		}
		assert.equal(entry('Trigger Dim', triggers.triggerids[1]).dimmed, true);
		assert.equal(entry('Trigger Dim', triggers.triggerids[1]).severity, 2);
		assert.equal(entry('Item Dim', items.itemids[1]).severity, 2);
		assert.equal(entry('Host Dim', hosts.hostids[1]).severity, 2);
		assert.equal(entry('Trigger Show', triggers.triggerids[0]).severity, 4);
		assert.equal(entry('Trigger Show manual', triggers.triggerids[0]).severity, 4);

		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		for (const name of ['Host Default', 'Trigger Default', 'Item Default']) {
			const widget = page.locator('.dashboard-grid-widget').filter({has: page.getByText(name, {exact: true})});
			await widget.getByRole('button', {name: 'Edit widget settings'}).click();
			const dialog = page.getByRole('dialog');
			assert.equal(await dialog.locator('[name="maintenance"][value="0"]').isChecked(), true);
			assert.equal(await dialog.locator('[type="checkbox"][name="include_suppressed"]').isChecked(), false);
			assert.equal(await dialog.locator('[data-hintbox-contents*="Maintenance controls indicator visibility"]')
				.count(), 1);
			await dialog.getByRole('button', {name: 'Cancel'}).click();
		}
	}
	finally {
		if (browser) {
			await browser.close();
		}
		if (created.maintenance) {
			await api('maintenance.delete', [created.maintenance]);
		}
		if (created.dashboard) {
			await api('dashboard.delete', [created.dashboard]);
		}
		if (created.hosts.length) {
			await api('host.delete', created.hosts);
		}
		if (created.group) {
			await api('hostgroup.delete', [created.group]);
		}
		if (created.scopedGroup) {
			await api('hostgroup.delete', [created.scopedGroup]);
		}
	}
});

test('Item grid filters, related problems and thresholds', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 240000
}, async () => {
	const hosts = await api('host.get', {
		output: ['hostid', 'host'], filter: {host: ['sim-lab']}, monitored_hosts: true,
		selectTags: ['tag', 'value'], selectInheritedTags: ['tag', 'value']
	});
	assert.equal(hosts.length, 1, 'A monitored sim-lab host is required');
	const host = hosts[0];
	const suffix = `${Date.now()}${Math.floor(Math.random() * 100000)}`;
	const prefix = `Grid fixture ${suffix}`;
	const names = ['below', 'boundary', 'between', 'upper', 'above', 'text', 'empty',
		'decimal', 'binary-below', 'binary-equal', 'integer'];
	const inheritedTag = host.inheritedTags.find((tag) =>
		!host.tags.some((direct) => direct.tag === tag.tag && direct.value === tag.value));
	assert.ok(inheritedTag, 'sim-lab must have an inherited template tag');
	const ids = [];
	const triggerIds = [];
	let dashboardId;
	let browser;
	try {
		const created = await api('item.create', names.map((name) => ({
			hostid: host.hostid, name: `${prefix} ${name}`, key_: `grid.fixture.${suffix}.${name}`,
			type: 2, value_type: name === 'text' ? 4 : (name === 'integer' ? 3 : 0),
			units: name.startsWith('binary-') ? 'B' : '',
			tags: [{tag: 'grid-fixture', value: suffix},
				{tag: 'grid-type', value: name === 'text' ? 'text' : 'numeric'}]
		})));
		ids.push(...created.itemids);
		const createdTriggers = await api('trigger.create', ['low', 'high'].map((level, index) => ({
			description: `${prefix} ${level}`,
			expression: `last(/${host.host}/grid.fixture.${suffix}.between)>40`,
			priority: index === 0 ? 2 : 4,
			tags: [{tag: 'grid-level', value: level}]
		})));
		triggerIds.push(...createdTriggers.triggerids);

		const values = ['10', '40', '50', '80', '90', 'hello', null, '1000', '1023', '1024', '1000'];
		for (let index = 0; index < values.length; index++) {
			if (values[index] === null) {
				continue;
			}
			await until(async () => {
				const result = await api('history.push', [{itemid: ids[index], value: values[index]}]);
				return !result.data[0].error;
			});
		}
		await until(async () => {
			const problems = await api('problem.get', {output: ['objectid'], objectids: triggerIds});
			return new Set(problems.map((problem) => problem.objectid)).size === 2;
		});

		const tagFields = (field, tag, value) => [
			{type: 1, name: `${field}.0.tag`, value: tag},
			{type: 0, name: `${field}.0.operator`, value: 1},
			{type: 1, name: `${field}.0.value`, value}
		];
		const thresholds = [
			{type: 0, name: 'mode', value: 1},
			{type: 1, name: 'thresholds.0.threshold', value: '40'},
			{type: 1, name: 'thresholds.0.color', value: '000000'},
			{type: 1, name: 'thresholds.1.threshold', value: '80'},
			{type: 1, name: 'thresholds.1.color', value: 'FFFFFF'}
		];
		const cases = [
			['Problems', []],
			['Problems to history', [{type: 0, name: 'click_action', value: 1}]],
			['Legacy select', [{type: 0, name: 'open_problems', value: 0}]],
			['Problem filter', tagFields('problem_tags', 'grid-level', 'low')],
			['Trigger filter', tagFields('trigger_tags', 'grid-level', 'high')],
			['No problems', tagFields('problem_tags', 'grid-level', 'missing')],
			['Thresholds', thresholds],
			['Thresholds to problems', [...thresholds, {type: 0, name: 'click_action', value: 0},
				...tagFields('trigger_tags', 'grid-level', 'high'),
				...tagFields('problem_tags', 'grid-level', 'low')]],
			['Thresholds select', [...thresholds, {type: 0, name: 'click_action', value: 2}]],
			['Legacy threshold select', [...thresholds, {type: 0, name: 'open_problems', value: 0}]],
			['Empty thresholds', [{type: 0, name: 'mode', value: 1}]],
			['Interpolation', [...thresholds, {type: 0, name: 'interpolation', value: 1}]],
			['Limit', [{type: 0, name: 'max_hosts', value: 2}]],
			['Item tags', tagFields('item_tags', 'grid-fixture', suffix)],
			['Missing host tag', tagFields('host_tags', 'grid-fixture-missing', suffix)],
			['Inherited host filter', tagFields('host_tags', inheritedTag.tag, inheritedTag.value)],
			['Inherited grouping', [{type: 1, name: 'tag_keys', value: inheritedTag.tag}]],
			['Direct grouping', [{type: 1, name: 'tag_keys', value: inheritedTag.tag},
				{type: 0, name: 'include_inherited_tags', value: 0}]],
			['Suffixes', [
				{type: 0, name: 'mode', value: 1},
				{type: 1, name: 'thresholds.0.threshold', value: '1K'},
				{type: 1, name: 'thresholds.0.color', value: '123456'}
			]],
			['Grouping', [{type: 1, name: 'tag_keys', value: 'grid-fixture'}, ...thresholds]],
			['Numeric grouping', [{type: 1, name: 'tag_keys', value: 'grid-fixture'}, ...thresholds,
				...tagFields('item_tags', 'grid-type', 'numeric')]]
		];
		const widgets = cases.map(([name, fields], index) => ({
			type: 'zabbix_item_status_grid', name, x: (index % 3) * 24,
			y: Math.floor(index / 3) * 7, width: 24, height: 7,
			fields: [{type: 1, name: 'item_name', value: `${prefix} *`}, ...fields,
				...(name === 'Thresholds select' ? [{type: 1, name: 'reference', value: 'ITGRD'}] : [])]
		}));
		for (const [type, name] of [
			['zabbix_status_grid', 'Host grid'],
			['zabbix_trigger_status_grid', 'Trigger grid']
		]) {
			const index = widgets.length;
			widgets.push({type, name, x: (index % 3) * 24, y: Math.floor(index / 3) * 7,
				width: 24, height: 7, fields: [{type: 0, name: 'max_hosts', value: 2}]});
		}
		{
			const index = widgets.length;
			widgets.push({type: 'svggraph', name: 'Linked graph', x: (index % 3) * 24,
				y: Math.floor(index / 3) * 7, width: 24, height: 7, fields: [
					{type: 1, name: 'ds.0.itemids.0._reference', value: 'ITGRD._itemid'},
					{type: 1, name: 'ds.0.color.0', value: '0080FF'},
					{type: 0, name: 'ds.0.dataset_type', value: 0}
				]});
		}
		const dashboard = await api('dashboard.create', {
			name: `Temporary item grid test ${suffix}`, pages: [{widgets}]
		});
		dashboardId = dashboard.dashboardids[0];
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const responses = new Map();
		const graphResponses = [];
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		const captureResponse = (response) => {
			if (/widget\.zabbix_(?:item_status|trigger_status|status)_grid\.view/.test(response.url())) {
				response.json().then((data) => responses.set(data.name, data),
					(error) => errors.push(error.message));
			}
			else if (response.url().includes('widget.svggraph.view')) {
				response.json().then((data) => graphResponses.push(data),
					(error) => errors.push(error.message));
			}
		};
		page.on('response', captureResponse);
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${dashboardId}`, baseUrl).href);
		await until(() => responses.size === widgets.length - 1 && graphResponses.length > 0, 30000);
		page.off('response', captureResponse);

		const item = (name, index) => {
			const result = responses.get(name).hosts.find((entry) => entry.id === ids[index]);
			assert.ok(result, `${name}: missing ${names[index]}`);
			return result;
		};
		assert.equal(item('Problems', 2).severity, 4);
		assert.equal(item('Problems', 2).status, 'problem');
		assert.equal(responses.get('Problems').settings.click_action, 0);
		assert.equal(responses.get('Thresholds').settings.click_action, 1);
		assert.equal(responses.get('Legacy select').settings.click_action, 2);
		assert.equal(responses.get('Legacy threshold select').settings.click_action, 2);
		assert.deepEqual(item('Thresholds to problems', 2).triggerids, [triggerIds[1]]);
		assert.equal(item('Problem filter', 2).severity, 2);
		assert.equal(item('Trigger filter', 2).severity, 4);
		assert.deepEqual(item('Trigger filter', 2).triggerids, [triggerIds[1]]);
		assert.equal(item('No problems', 2).status, 'ok');
		assert.equal(item('Problems', 6).status, 'unknown');
		assert.equal(item('Problems', 5).status, 'ok');
		assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((index) => item('Thresholds', index).status),
			['ok', 'threshold', 'threshold', 'threshold', 'threshold', 'unknown', 'unknown']);
		assert.deepEqual([1, 2, 3, 4].map((index) => item('Thresholds', index).color),
			['#000000', '#000000', '#FFFFFF', '#FFFFFF']);
		assert.equal(item('Interpolation', 2).color, '#404040');
		assert.ok(item('Interpolation', 2).rank > item('Interpolation', 1).rank);
		assert.equal(item('Empty thresholds', 2).status, 'ok');
		assert.equal(item('Empty thresholds', 5).status, 'unknown');
		assert.ok(item('Problems', 2).hover_text.includes(`${prefix} between`));
		assert.equal(responses.get('Limit').hosts.length, 2);
		assert.equal(responses.get('Limit').source_truncated, true);
		assert.equal(responses.get('Item tags').hosts.length, names.length);
		assert.equal(responses.get('Missing host tag').hosts.length, 0);
		assert.equal(responses.get('Inherited host filter').hosts.length, names.length);
		const hasInheritedTag = (entry) => entry.tags.some((tag) =>
			tag.tag === inheritedTag.tag && tag.value === inheritedTag.value);
		assert.ok(hasInheritedTag(item('Inherited grouping', 0)));
		assert.ok(!hasInheritedTag(item('Direct grouping', 0)));
		assert.equal(item('Suffixes', 7).color, '#123456');
		assert.equal(item('Suffixes', 8).status, 'ok');
		assert.equal(item('Suffixes', 9).color, '#123456');
		assert.deepEqual([responses.get('Problems').settings.size, responses.get('Problems').settings.ok_color],
			[24, '9CCC65']);

		const widget = (name) => page.locator('.dashboard-grid-widget')
			.filter({has: page.getByText(name, {exact: true})});
		const itemIndicator = (name) => widget(name).locator(`.sg-indicator[data-itemid="${ids[2]}"]`);
		await until(() => graphResponses.some((response) =>
			!response.messages?.length && response.body.includes(prefix)), 30000);
		const graphUpdate = page.waitForResponse((response) => response.url().includes('widget.svggraph.view'));
		await itemIndicator('Thresholds select').click();
		const graphData = await (await graphUpdate).json();
		assert.deepEqual(graphData.messages ?? [], []);
		assert.ok(graphData.body.includes(`${prefix} between`));
		const numericUrl = new URL(await itemIndicator('Problems to history').getAttribute('href'));
		assert.equal(numericUrl.pathname, '/history.php');
		assert.equal(numericUrl.searchParams.get('action'), 'showgraph');
		const textUrl = new URL(await widget('Problems to history').locator(`.sg-indicator[data-itemid="${ids[5]}"]`)
			.getAttribute('href'));
		assert.equal(textUrl.searchParams.get('action'), 'showvalues');
		const integerUrl = new URL(await widget('Problems to history').locator(`.sg-indicator[data-itemid="${ids[10]}"]`)
			.getAttribute('href'));
		assert.equal(integerUrl.searchParams.get('action'), 'showgraph');
		const problemsUrl = new URL(await itemIndicator('Thresholds to problems').getAttribute('href'));
		assert.deepEqual(problemsUrl.searchParams.getAll('triggerids[]'), [triggerIds[1]]);
		assert.equal(problemsUrl.searchParams.get('tags[0][value]'), 'low');
		assert.equal(await widget('Thresholds to problems').locator(`.sg-indicator[data-itemid="${ids[0]}"]`)
			.evaluate((element) => element.tagName), 'BUTTON');
		assert.equal(await itemIndicator('Thresholds select').evaluate((element) => element.tagName), 'BUTTON');
		const link = widget('Grouping').locator('.sg-group-label');
		await link.waitFor();
		const url = new URL(await link.getAttribute('href'));
		assert.equal(url.pathname.endsWith('/history.php'), true);
		assert.equal(url.searchParams.get('action'), 'showvalues');
		assert.deepEqual(url.searchParams.getAll('itemids[]').sort(), [...ids].sort());
		const history = await page.request.get(url.href);
		assert.equal(history.status(), 200);
		assert.match(await history.text(), /hello/);
		const graphGroup = new URL(await widget('Numeric grouping').locator('.sg-group-label').getAttribute('href'));
		assert.equal(graphGroup.searchParams.get('action'), 'showgraph');
		assert.deepEqual(graphGroup.searchParams.getAll('itemids[]').sort(),
			ids.filter((id) => id !== ids[5]).sort());
		const graph = await page.request.get(numericUrl.href);
		assert.equal(graph.status(), 200);
		assert.match(await graph.text(), /graph_cont1/);
		assert.deepEqual(errors, []);

		await page.getByRole('button', {name: 'Edit dashboard'}).click();
		await widget('Thresholds').getByRole('button', {name: 'Edit widget settings'}).click();
		assert.equal(await page.getByLabel('Item name pattern').inputValue(), `${prefix} *`);
		assert.equal(await page.getByLabel('History', {exact: true}).isChecked(), true);
		await page.getByLabel('Problems', {exact: true}).check();
		await page.getByLabel('Item name pattern').fill(`${prefix} between`);
		const updatedResponse = page.waitForResponse((response) =>
			response.url().includes('widget.zabbix_item_status_grid.view'));
		await page.getByRole('dialog').getByRole('button', {name: 'Apply'}).click();
		const updated = await (await updatedResponse).json();
		assert.equal(updated.name, 'Thresholds');
		assert.equal(updated.settings.click_action, 0);
		assert.deepEqual(updated.hosts.map((entry) => entry.id), [ids[2]]);
		await page.getByRole('button', {name: 'Save changes'}).click();
		await page.getByRole('button', {name: 'Edit dashboard'}).waitFor();
		await page.reload();
		const savedIndicators = widget('Thresholds').locator('.sg-indicator');
		await savedIndicators.first().waitFor();
		assert.equal(await savedIndicators.count(), 1);
		assert.equal(await savedIndicators.first().getAttribute('data-itemid'), ids[2]);
		assert.deepEqual(new URL(await savedIndicators.first().getAttribute('href'))
			.searchParams.getAll('triggerids[]').sort(), [...triggerIds].sort());
	}
	finally {
		try {
			if (browser) {
				await browser.close();
			}
		}
		finally {
			try {
				if (dashboardId) {
					await api('dashboard.delete', [dashboardId]);
				}
			}
			finally {
				try {
					if (triggerIds.length) {
						await api('trigger.delete', triggerIds);
					}
				}
				finally {
					if (ids.length) {
						await api('item.delete', ids);
					}
				}
			}
		}
	}
});
