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

test('configuration sections preserve controls and values across all grids', {
	skip: !baseUrl || !token || !user || !password,
	timeout: 120000
}, async () => {
	const types = ['host', 'trigger', 'item'];
	const widgets = types.map((type, index) => ({
		type: type === 'host' ? 'zabbix_status_grid' : `zabbix_${type}_status_grid`,
		name: `${type} configuration`,
		x: index * 24, y: 0, width: 24, height: 8,
		fields: [
			{type: 1, name: 'tag_keys', value: `original-${type}`},
			{type: 0, name: 'max_hosts', value: 123},
			{type: 1, name: 'problem_tags.0.tag', value: 'problem-filter'},
			{type: 0, name: 'problem_tags.0.operator', value: 1},
			{type: 1, name: 'problem_tags.0.value', value: 'kept'},
			...(type === 'item' ? [{type: 0, name: 'mode', value: 1},
				{type: 0, name: 'click_action', value: 0},
				{type: 1, name: 'trigger_tags.0.tag', value: 'trigger-filter'},
				{type: 0, name: 'trigger_tags.0.operator', value: 1},
				{type: 1, name: 'trigger_tags.0.value', value: 'kept'}] : [])
		]
	}));
	const dashboard = await api('dashboard.create', {
		name: `Temporary configuration test ${Date.now()}`, pages: [{widgets}]
	});
	const dashboardId = dashboard.dashboardids[0];
	let browser;
	try {
		browser = await chromium.launch({headless: true});
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const errors = [];
		page.on('pageerror', error => errors.push(error.message));
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		await page.goto(new URL(`zabbix.php?action=dashboard.view&dashboardid=${dashboardId}`, baseUrl).href);
		await page.getByRole('button', {name: 'Edit dashboard'}).click();

		for (const type of types) {
			const widget = page.locator('.dashboard-grid-widget').filter({hasText: `${type} configuration`});
			await widget.getByRole('button', {name: 'Edit widget settings'}).click();
			const dialog = page.getByRole('dialog');
			const sections = dialog.locator('fieldset.collapsible');
			await sections.first().waitFor();
			assert.deepEqual(await sections.locator('legend').allTextContents(), [
				'Data selection', 'Status and colors', 'Grouping and sorting', 'Display',
				'Interaction and limits'
			]);
			for (const section of await sections.all()) {
				assert.equal(await section.evaluate(el => el.classList.contains('collapsed')), false);
			}
			const grouping = sections.nth(2);
			await grouping.locator('legend button').click();
			assert.equal(await grouping.evaluate(el => el.classList.contains('collapsed')), true);
			await grouping.locator('legend button').click();
			assert.equal(await dialog.locator('[name=tag_keys]').inputValue(), `original-${type}`);
			assert.equal(await dialog.locator('[name=max_hosts]').inputValue(), '123');
			await dialog.locator('[name=tag_keys]').fill(`changed-${type}`);
			assert.equal(await dialog.locator('[name="problem_tags[0][tag]"]').inputValue(), 'problem-filter');
			await dialog.getByLabel('Compact view').check();
			await sections.nth(3).locator('legend button').click();

			if (type === 'item') {
				const status = sections.nth(1);
				assert.ok(await status.locator('#thresholds-table').isVisible());
				assert.equal(await status.evaluate(section => {
					const mode = section.querySelector('[name=mode]');
					const thresholds = section.querySelector('#thresholds-table');
					const triggerTags = section.querySelector('[name="trigger_tags[0][tag]"]');
					return Boolean(mode.compareDocumentPosition(thresholds) & Node.DOCUMENT_POSITION_FOLLOWING)
						&& Boolean(thresholds.compareDocumentPosition(triggerTags) & Node.DOCUMENT_POSITION_FOLLOWING);
				}), true);
				assert.ok(await status.locator('[name^="problem_tags"]').first().isVisible());
				assert.equal(await status.locator('[name="trigger_tags[0][tag]"]').inputValue(), 'trigger-filter');
				for (const mode of [0, 1]) {
					await dialog.locator(`label[for=mode_${mode}]`).click();
					assert.ok(await status.locator('[name^="problem_tags"]').first().isVisible());
					assert.ok(await status.locator('[name^="trigger_tags"]').first().isVisible());
					for (const action of [0, 1, 2]) {
						assert.ok(await sections.nth(4).locator(`label[for=click_action_${action}]`).isVisible());
					}
				}
				await status.locator('#thresholds-table .element-table-add').click();
				await status.locator('[name="thresholds[0][threshold]"]').fill('10');
			}
			await dialog.getByRole('button', {name: 'Apply'}).click();
		}
		await page.getByRole('button', {name: 'Save changes'}).click();
		await page.getByRole('button', {name: 'Edit dashboard'}).waitFor();
		const saved = await api('dashboard.get', {dashboardids: [dashboardId], selectPages: 'extend'});
		for (const type of types) {
			const fields = saved[0].pages[0].widgets.find(widget => widget.name === `${type} configuration`).fields;
			assert.equal(fields.find(field => field.name === 'tag_keys').value, `changed-${type}`);
			assert.equal(fields.find(field => field.name === 'max_hosts').value, '123');
			assert.equal(fields.find(field => field.name === 'compact_view').value, '1');
			assert.equal(fields.find(field => field.name === 'problem_tags.0.tag').value, 'problem-filter');
			if (type === 'item') {
				assert.equal(fields.find(field => field.name === 'mode').value, '1');
				assert.equal(fields.find(field => field.name === 'click_action').value, '0');
				assert.equal(fields.find(field => field.name === 'thresholds.0.threshold').value, '10');
				assert.equal(fields.find(field => field.name === 'trigger_tags.0.tag').value, 'trigger-filter');
			}
		}
		assert.deepEqual(errors, []);
	}
	finally {
		if (browser) {
			await browser.close();
		}
		await api('dashboard.delete', [dashboardId]);
	}
});
