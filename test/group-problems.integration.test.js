const test = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const {ZABBIX_GRID_TEST_URL: baseUrl, ZABBIX_GRID_TEST_USER: user,
	ZABBIX_GRID_TEST_PASSWORD: password,
	ZABBIX_GRID_TEST_GROUP_DASHBOARD_ID: dashboardId} = process.env;

test('Simulation nested Host card opens native Problems with host groups and ancestor event tags', {
	skip: !baseUrl || !user || !password || !dashboardId,
	timeout: 60000
}, async () => {
	const browser = await chromium.launch({headless: true});
	try {
		const page = await browser.newPage({viewport: {width: 1600, height: 1000}});
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await page.goto(baseUrl);
		await page.locator('[name=name]').fill(user);
		await page.locator('[name=password]').fill(password);
		await page.locator('[name=enter]').click();
		const responsePromise = page.waitForResponse((response) =>
			response.url().includes('widget.zabbix_status_grid.view'));
		await page.goto(new URL(
			`zabbix.php?action=dashboard.view&dashboardid=${dashboardId}`, baseUrl
		).href);
		const response = await (await responsePromise).json();
		assert.deepEqual(response.settings.groupids, ['23']);
		await page.locator('.sg-navigation-notice').waitFor();
		const dc = page.locator('.sg-group[data-level="0"]').filter({
			has: page.getByRole('link', {name: 'sim-dc: 1', exact: true})
		});
		const link = dc.getByRole('link', {name: 'role: database', exact: true});
		const url = new URL(await link.getAttribute('href'));
		assert.deepEqual(url.searchParams.getAll('groupids[]'), ['23']);
		assert.deepEqual(url.searchParams.getAll('hostids[]'), []);
		assert.deepEqual(url.searchParams.getAll('triggerids[]'), []);
		assert.equal(url.searchParams.get('evaltype'), '0');
		assert.ok(url.href.length < 500);
		for (const [index, [tag, value]] of [['sim-dc', '1'], ['role', 'database']].entries()) {
			assert.equal(url.searchParams.get(`tags[${index}][tag]`), tag);
			assert.equal(url.searchParams.get(`tags[${index}][operator]`), '1');
			assert.equal(url.searchParams.get(`tags[${index}][value]`), value);
		}
		const indicator = new URL(await dc.locator('a.sg-indicator').first().getAttribute('href'));
		assert.equal(indicator.searchParams.getAll('hostids[]').length, 1);
		assert.equal(indicator.searchParams.get('tags[0][tag]'), null);
		const popupPromise = page.waitForEvent('popup');
		await link.click();
		const problems = await popupPromise;
		problems.on('pageerror', (error) => errors.push(error.message));
		await problems.waitForLoadState('networkidle');
		assert.match(await problems.title(), /Problems/);
		assert.equal(await problems.locator('input[name="groupids[]"]').inputValue(), '23');
		for (const [index, [tag, value]] of [['sim-dc', '1'], ['role', 'database']].entries()) {
			assert.equal(await problems.locator(`input[name="tags[${index}][tag]"]`).inputValue(), tag);
			assert.equal(await problems.locator(`input[name="tags[${index}][operator]"]`).inputValue(), '1');
			assert.equal(await problems.locator(`input[name="tags[${index}][value]"]`).inputValue(), value);
		}
		for (const name of ['show_suppressed', 'show_symptoms']) {
			assert.equal(await problems.locator(`input[name="${name}"]`).isChecked(), true);
		}
		assert.equal(await problems.locator('input[name="evaltype"][value="0"]').isChecked(), true);
		assert.equal(await problems.locator('input[name="show"]:checked').inputValue(),
			String(response.settings.problem_view_show));
		assert.equal(await problems.locator('.msg-bad').count(), 0);
		assert.deepEqual(errors, []);
	}
	finally {
		await browser.close();
	}
});
