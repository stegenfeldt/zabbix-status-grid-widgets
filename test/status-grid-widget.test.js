const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

const modulePath = path.join(__dirname, '../modules/zabbix_status_grid');
let browser;
let page;

const hosts = [
	{id: '1', name: 'one', severity: 2, problem: 'Disk', tags: [
		{tag: 'sim-dc', value: '1'}, {tag: 'role', value: 'web'}
	]},
	{id: '2', name: 'two', severity: null, tags: [
		{tag: 'sim-dc', value: '2'}, {tag: 'role', value: 'db'}
	]}
];

const settings = {
	tag_keys: 'sim-dc,role',
	max_hosts: 2000,
	max_columns: 4,
	show_tag_names: false,
	can_open_problems: true,
	problem_view_show: 3,
	problem_tags_evaltype: 0,
	problem_tags: []
};

test.before(async () => {
	browser = await chromium.launch({headless: true});
});

test.beforeEach(async () => {
	page = await browser.newPage({viewport: {width: 1600, height: 900}});
	await page.route('http://widget.test/**', (route) => route.fulfill({
		contentType: 'text/html',
		body: '<div class="widget-body" style="width: 1200px"><div class="sg-root"></div></div>'
	}));
	await page.goto('http://widget.test/dashboard');
	await page.addStyleTag({path: path.join(modulePath, 'assets/css/widget.css')});
	await page.addScriptTag({content: 'window.CWidget = class {}; window.t = (value) => value;'});
	await page.addScriptTag({path: path.join(modulePath, 'assets/js/status-grid-model.js')});
	await page.addScriptTag({path: path.join(modulePath, 'assets/js/class.widget.js')});
});

test.afterEach(async () => {
	await page.close();
});

test.after(async () => {
	await browser.close();
});

async function render(overrides = {}, selectedHosts = hosts) {
	await page.evaluate(({settings, hosts}) => {
		const widget = new CWidgetZabbixStatusGrid();
		widget._body = document.querySelector('.widget-body');
		widget._render({settings, hosts});
	}, {settings: {...settings, ...overrides}, hosts: selectedHosts});
}

test('caps columns at the number of groups and responds to widget width', async () => {
	await render();
	const root = page.locator('.sg-root-group');
	const columns = () => root.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
	assert.equal(await columns(), 2);

	await page.locator('.widget-body').evaluate((el) => { el.style.width = '400px'; });
	assert.equal(await columns(), 1);
	await page.locator('.widget-body').evaluate((el) => { el.style.width = '1200px'; });
	assert.equal(await columns(), 2);

	await render({max_columns: 1});
	assert.equal(await columns(), 1);
	await render({}, hosts.slice(0, 1));
	assert.equal(await columns(), 1);
	await render({max_hosts: 1});
	assert.equal(await columns(), 1);
});

test('shows tag names only when enabled, including nested groups', async () => {
	await render();
	assert.equal(await page.locator('.sg-group[data-level="0"] > .sg-group-heading').first().innerText(), '1');
	await render({show_tag_names: true});
	assert.equal(await page.locator('.sg-group[data-level="0"] > .sg-group-heading').first().innerText(), 'sim-dc: 1');
	assert.equal(await page.locator('.sg-group[data-level="1"] > .sg-group-heading').first().innerText(), 'role: web');
});

test('links to host-filtered active problems with the configured tag filter', async () => {
	const tags = [
		{tag: 'scope', operator: 1, value: 'availability & health'},
		{tag: 'team/name', operator: 4, value: ''}
	];
	await render({problem_tags: tags, problem_tags_evaltype: 2});
	const url = new URL(await page.locator('.sg-indicator').first().getAttribute('href'));
	assert.equal(url.searchParams.get('action'), 'problem.view');
	assert.equal(url.searchParams.get('hostids[]'), '1');
	assert.equal(url.searchParams.get('show'), '3');
	assert.equal(url.searchParams.get('filter_set'), '1');
	assert.equal(url.searchParams.get('show_suppressed'), '1');
	assert.equal(url.searchParams.get('show_symptoms'), '1');
	assert.equal(url.searchParams.get('evaltype'), '2');
	for (const [index, tag] of tags.entries()) {
		for (const [field, value] of Object.entries(tag)) {
			assert.equal(url.searchParams.get(`tags[${index}][${field}]`), String(value));
		}
	}

	await render();
	const unfiltered = new URL(await page.locator('.sg-indicator').first().getAttribute('href'));
	assert.equal([...unfiltered.searchParams.keys()].filter((key) => key.startsWith('tags[')).length, 0);

	await render({can_open_problems: false});
	assert.equal(await page.locator('a.sg-indicator').count(), 0);
	assert.equal(await page.locator('span.sg-indicator').count(), 2);
});
