const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

const modulePath = path.join(__dirname, '../modules/zabbix_host_status_grid');
const triggerModulePath = path.join(__dirname, '../modules/zabbix_trigger_status_grid');
const itemModulePath = path.join(__dirname, '../modules/zabbix_item_status_grid');
const manifest = require('../modules/zabbix_host_status_grid/manifest.json');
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
	problem_tags: [],
	open_problems: true
};

test.before(async () => {
	browser = await chromium.launch({headless: true});
});

test.beforeEach(async () => {
	page = await browser.newPage({viewport: {width: 1600, height: 900}});
	await page.context().route('http://widget.test/**', (route) => route.fulfill({
		contentType: 'text/html',
		body: '<div class="widget-body" style="width: 1200px"><div class="sg-root"></div></div>'
	}));
	await page.goto('http://widget.test/dashboard');
	await page.addStyleTag({content: 'button { min-width: 24px; }'});
	await page.addStyleTag({path: path.join(modulePath, 'assets/css/widget.css')});
	await page.addScriptTag({content: `
		window.broadcasts = [];
		window.referred = false;
		window.CWidgetsData = {DATA_TYPE_HOST_ID: '_hostid', DATA_TYPE_HOST_IDS: '_hostids',
			DATA_TYPE_ITEM_ID: '_itemid', DATA_TYPE_ITEM_IDS: '_itemids'};
		window.CWidget = class {
			onInitialize() {}
			onResize() {}
			onDeactivate() {}
			onDestroy() {}
			onClearContents() {}
			isReferred() { return window.referred; }
			broadcast(data) { window.broadcasts.push(data); }
		};
		window.t = (value) => value;
	`});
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
		widget.onInitialize();
		widget._body = document.querySelector('.widget-body');
		widget._lastResponse = {settings, hosts};
		window.widget = widget;
		widget._render(widget._lastResponse);
	}, {settings: {...settings, ...overrides}, hosts: selectedHosts});
}

async function assertPreviewPosition(indicator) {
	const preview = await page.locator('.sg-indicator-preview').boundingBox();
	const target = await indicator.boundingBox();
	const viewport = page.viewportSize();
	assert.ok(preview.x >= 0 && preview.y >= 0);
	assert.ok(preview.x + preview.width <= viewport.width && preview.y + preview.height <= viewport.height);
	assert.ok(preview.x + preview.width <= target.x || preview.x >= target.x + target.width
		|| preview.y + preview.height <= target.y || preview.y >= target.y + target.height);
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

test('group cards fill available height evenly, including nested groups', async () => {
	await page.locator('.widget-body').evaluate((el) => {
		el.style.height = '600px';
		el.style.overflowY = 'auto';
	});

	for (const [showCounts, selectedHosts] of [
		[false, hosts.slice(0, 1)],
		[true, hosts],
		[false, hosts]
	]) {
		await render({show_counts: showCounts}, selectedHosts);
		const layout = await page.evaluate(() => {
			const rect = (el) => el.getBoundingClientRect().toJSON();
			const root = document.querySelector('.sg-root-group');
			const groups = [...root.querySelectorAll(':scope > .sg-group')];
			return {
				root: rect(root),
				heading: root.querySelector(':scope > .sg-group-heading')
					? rect(root.querySelector(':scope > .sg-group-heading')) : null,
				groups: groups.map((group) => ({
					rect: rect(group),
					child: rect(group.querySelector(':scope > .sg-group'))
				})),
				summary: rect(document.querySelector('.sg-summary'))
			};
		});
		assert.ok(layout.root.height > 450);
		assert.ok(!layout.heading || layout.heading.height < 40);
		assert.ok(layout.summary.top >= layout.root.bottom);
		assert.ok(Math.abs(layout.groups[0].rect.left - layout.root.left) < 1);
		assert.ok(Math.abs(layout.groups.at(-1).rect.right - layout.root.right) < 1);
		for (const group of layout.groups) {
			assert.ok(Math.abs(group.rect.bottom - layout.root.bottom) < 1);
			assert.ok(Math.abs(group.child.bottom - (group.rect.bottom - 11)) < 1);
		}
		if (layout.groups.length === 2) {
			assert.ok(Math.abs(layout.groups[0].rect.width - layout.groups[1].rect.width) < 1);
			assert.ok(Math.abs(layout.groups[0].rect.height - layout.groups[1].rect.height) < 1);
		}
	}
});

test('group rows fill available height and remain scrollable when content exceeds it', async () => {
	const selectedHosts = Array.from({length: 4}, (_, index) => ({
		id: String(index), name: `host ${index}`, severity: null,
		tags: [{tag: 'sim-dc', value: String(index)}]
	}));
	await page.locator('.widget-body').evaluate((el) => {
		el.style.width = '400px';
		el.style.height = '600px';
		el.style.overflowY = 'auto';
	});
	await render({tag_keys: 'sim-dc'}, selectedHosts);
	const groups = page.locator('.sg-root-group > .sg-group');
	const heights = await groups.evaluateAll((elements) =>
		elements.map((element) => element.getBoundingClientRect().height));
	assert.equal(heights.length, 4);
	assert.ok(heights.every((height) => Math.abs(height - heights[0]) < 1));
	const rootBox = await page.locator('.sg-root-group').boundingBox();
	const lastBox = await groups.last().boundingBox();
	assert.ok(Math.abs(lastBox.y + lastBox.height - (rootBox.y + rootBox.height)) < 1);
	assert.ok(rootBox.height > 450);

	await page.locator('.widget-body').evaluate((el) => { el.style.height = '130px'; });
	await page.locator('.sg-summary').scrollIntoViewIfNeeded();
	assert.equal(await page.locator('.sg-indicator').count(), 4);
	const summaryBox = await page.locator('.sg-summary').boundingBox();
	const lastAfterResize = await groups.last().boundingBox();
	assert.ok(summaryBox.y >= lastAfterResize.y + lastAfterResize.height);
});

test('virtualized lists use their content height and recalculate after resizing', async () => {
	const selectedHosts = Array.from({length: 90}, (_, index) => ({
		id: String(index + 1), name: `host ${index + 1}`, severity: null,
		tags: [{tag: 'sim-dc', value: '1'}]
	}));
	await page.locator('.widget-body').evaluate((el) => {
		el.style.width = '1000px';
		el.style.height = '180px';
		el.style.overflowY = 'auto';
	});

	for (const compact of [false, true]) {
		await render({tag_keys: 'sim-dc', compact_view: compact, show_legend: false, size: 18}, selectedHosts);
		const list = page.locator('.sg-host-list-virtual');
		await page.waitForFunction(() => document.querySelector('.sg-host-list-virtual')
			?.style.getPropertyValue('--sg-virtual-height'));
		const wide = await list.evaluate((el) => ({
			height: el.getBoundingClientRect().height,
			naturalHeight: parseFloat(el.style.getPropertyValue('--sg-virtual-height')),
			body: document.querySelector('.widget-body').clientHeight,
			scroll: document.querySelector('.widget-body').scrollHeight
		}));
		assert.ok(wide.naturalHeight < 100);
		assert.ok(wide.height < 160);
		assert.ok(wide.scroll <= wide.body + 1, JSON.stringify({compact, wide}));
		assert.equal(await list.locator('.sg-indicator').count(), 90);

		await page.locator('.widget-body').evaluate((el) => { el.style.width = '150px'; });
		await page.evaluate(() => widget.onResize());
		await page.waitForFunction(() => parseFloat(document.querySelector('.sg-host-list-virtual')
			?.style.getPropertyValue('--sg-virtual-height')) > 232);
		assert.equal(await list.evaluate((el) => el.clientHeight), 232);
		await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
		await page.waitForFunction(() =>
			document.querySelector('.sg-host-list-virtual [data-hostid="90"]') !== null);
		await page.locator('.widget-body').evaluate((el) => { el.style.width = '1000px'; });
	}

	await page.locator('.widget-body').evaluate((el) => { el.style.height = '600px'; });
	await render({tag_keys: 'sim-dc', compact_view: true, show_legend: false, size: 18}, selectedHosts);
	await page.waitForFunction(() => document.querySelector('.sg-host-list-virtual')
		?.style.getPropertyValue('--sg-virtual-height'));
	const tall = await page.locator('.sg-host-list-virtual').evaluate((el) => ({
		height: el.clientHeight,
		naturalHeight: parseFloat(el.style.getPropertyValue('--sg-virtual-height'))
	}));
	assert.ok(tall.height > 450);
	assert.ok(tall.naturalHeight < 100);
});

test('compact view combines visible indicators without group cards or rollups', async () => {
	const selectedHosts = [
		{...hosts[0], tags: [{tag: 'sim-dc', value: '1'}, {tag: 'sim-dc', value: '2'}]},
		{...hosts[1], tags: [{tag: 'sim-dc', value: '2'}]},
		{id: '3', name: 'missing', severity: null, tags: []}
	];
	const options = {tag_keys: 'sim-dc', duplicate_hosts: true, show_counts: true, open_problems: false};
	await render(options, selectedHosts);
	const groupedIds = await page.locator('.sg-indicator').evaluateAll((elements) =>
		elements.map((element) => element.dataset.hostid));
	assert.deepEqual(groupedIds, ['1', '1', '2']);

	await page.evaluate(() => {
		widget._lastResponse.settings.compact_view = true;
		widget._render(widget._lastResponse);
	});
	assert.equal(await page.locator('.sg-group, .sg-group-heading, .sg-group-severity, .sg-count').count(), 0);
	assert.equal(await page.locator('.sg-host-list').count(), 1);
	assert.deepEqual(await page.locator('.sg-indicator').evaluateAll((elements) =>
		elements.map((element) => element.dataset.hostid)), groupedIds);
	assert.match(await page.locator('.sg-summary').innerText(), /Showing 3 of 3/);
	assert.equal(await page.locator('.sg-legend').count(), 1);
	await page.locator('.sg-indicator[data-hostid="1"]').first().click();
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)), {_hostid: ['1'], _hostids: ['1']});
	assert.equal(await page.locator('.sg-indicator[data-hostid="1"].sg-selected').count(), 2);

	await page.evaluate(() => {
		widget._lastResponse.settings.compact_view = false;
		widget._render(widget._lastResponse);
	});
	assert.equal(await page.locator('.sg-group[data-level="0"]').count(), 2);
	assert.equal(await page.locator('.sg-indicator[data-hostid="1"].sg-selected').count(), 2);
});

test('compact view preserves the display cap and virtualizes combined groups', async () => {
	const selectedHosts = Array.from({length: 240}, (_, index) => ({
		id: String(index + 1).padStart(3, '0'), name: `host ${String(index + 1).padStart(3, '0')}`,
		severity: null, tags: [{tag: 'sim-dc', value: index < 120 ? 'a' : 'b'}]
	}));
	await page.locator('.widget-body').evaluate((el) => {
		el.style.width = '220px';
		el.style.height = '600px';
	});
	await render({tag_keys: 'sim-dc', compact_view: true, max_hosts: 240}, selectedHosts);
	const list = page.locator('.sg-host-list-virtual');
	await list.locator('.sg-indicator').first().waitFor();
	assert.equal(await list.count(), 1);
	assert.ok((await list.boundingBox()).height > 232);
	await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
	await page.waitForFunction(() =>
		[...document.querySelectorAll('.sg-indicator')].some((el) => el.dataset.hostid === '240')
	);

	await render({tag_keys: 'sim-dc', compact_view: true, max_hosts: 3}, selectedHosts);
	assert.equal(await page.locator('.sg-indicator').count(), 3);
	assert.match(await page.locator('.sg-summary').innerText(), /Showing 3 of 240/);
	assert.equal(await page.locator('.sg-warning').count(), 1);
});

test('shows tag names only when enabled, including nested groups', async () => {
	await render();
	assert.equal(await page.locator('.sg-group[data-level="0"] > .sg-group-heading').first().innerText(), '1');
	await render({show_tag_names: true});
	assert.equal(await page.locator('.sg-group[data-level="0"] > .sg-group-heading').first().innerText(), 'sim-dc: 1');
	assert.equal(await page.locator('.sg-group[data-level="1"] > .sg-group-heading').first().innerText(), 'role: web');
});

test('legend is shown by default and can be hidden without hiding the summary', async () => {
	await render();
	assert.equal(await page.locator('.sg-legend-item').count(), 7);
	await render({show_legend: false});
	assert.equal(await page.locator('.sg-legend').count(), 0);
	assert.match(await page.locator('.sg-summary').innerText(), /Showing 2 of 2/);
	await render({show_legend: true});
	assert.equal(await page.locator('.sg-legend-item').count(), 7);
});

test('uses configured Zabbix severity names in the legend and status labels', async () => {
	const severityNames = [
		'Custom not classified',
		'Custom information',
		'Custom warning',
		'Custom average',
		'Custom high',
		'Custom disaster'
	];
	await render({severity_names: severityNames});

	assert.deepEqual(await page.locator('.sg-legend-item').allInnerTexts(), [
		'Custom disaster',
		'Custom high',
		'Custom average',
		'Custom warning',
		'Custom information',
		'Custom not classified',
		'OK / No alerts'
	]);
	assert.equal(await page.locator('.sg-indicator[data-hostid="1"]').getAttribute('aria-label'),
		'one: Custom warning - Disk');
	assert.equal(await page.locator('.sg-group[data-level="0"] .sg-group-severity').first()
		.getAttribute('aria-label'), 'Custom warning');
});

test('summary sits in the footer below host counts and remains reachable when content overflows', async () => {
	await page.addStyleTag({content: 'footer { min-width: 1200px; padding: 55px 10px 10px; }'});
	await page.locator('.widget-body').evaluate((el) => {
		el.style.height = '600px';
		el.style.overflowY = 'auto';
	});
	await render({show_counts: true});
	const summary = page.locator('.sg-content > .sg-summary');
	assert.equal(await summary.innerText(),
		'Showing 2 of 2 indicators. Group links approximate event-tag matches.');
	assert.equal(await page.locator('.sg-root-group > .sg-group-heading .sg-count').innerText(), '2 hosts');
	let positions = await page.evaluate(() => {
		const body = document.querySelector('.widget-body').getBoundingClientRect();
		const group = document.querySelector('.sg-root-group').getBoundingClientRect();
		const footer = document.querySelector('.sg-summary').getBoundingClientRect();
		return {body: body.toJSON(), group: group.toJSON(), footer: footer.toJSON()};
	});
	assert.ok(positions.footer.top >= positions.group.bottom);
	assert.ok(positions.body.bottom - positions.footer.bottom <= 11);

	await page.locator('.widget-body').evaluate((el) => { el.style.height = '100px'; });
	await summary.scrollIntoViewIfNeeded();
	positions = await page.evaluate(() => ({
		body: document.querySelector('.widget-body').getBoundingClientRect().toJSON(),
		footer: document.querySelector('.sg-summary').getBoundingClientRect().toJSON()
	}));
	assert.ok(positions.footer.bottom <= positions.body.bottom);
	await render({show_legend: false}, []);
	assert.equal(await summary.innerText(), 'Showing 0 of 0 indicators.');
});

test('OK color overrides the inherited color for indicators, groups, legend and preview', async () => {
	await page.locator('.sg-root').evaluate((el) => {
		el.style.setProperty('--severity-color-normal-bg', '#123456');
	});
	const color = (selector) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
	await render();
	assert.equal(await color('.sg-indicator.sg-severity-ok'), 'rgb(18, 52, 86)');
	await render({ok_color: 'aabbcc'});
	for (const selector of ['.sg-indicator.sg-severity-ok', '.sg-group-severity.sg-severity-ok',
		'.sg-swatch.sg-severity-ok']) {
		assert.equal(await color(selector), 'rgb(170, 187, 204)');
	}
	await page.locator('.sg-indicator.sg-severity-ok').first().hover();
	assert.equal(await color('.sg-indicator-preview-swatch'), 'rgb(170, 187, 204)');
	await render({ok_color: ''});
	assert.equal(await color('.sg-indicator.sg-severity-ok'), 'rgb(18, 52, 86)');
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
	assert.equal(await page.locator('button.sg-indicator').count(), 2);
	await page.locator('button.sg-indicator').first().click();
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)), {_hostid: ['1'], _hostids: ['1']});
});

test('cards link to configured host groups and ancestor event tags, not displayed host IDs', async () => {
	const selectedHosts = [...hosts, {
		id: '3', name: 'three', severity: null, tags: [
			{tag: 'sim-dc', value: '1'}, {tag: 'role', value: 'db'}
		]
	}];
	await render({groupids: ['23'], problem_tags: [{tag: 'scope', operator: 1, value: 'availability'}]}, selectedHosts);
	const group = page.locator('.sg-group[data-level="0"]').first();
	const groupUrl = new URL(await group.locator(':scope > .sg-group-heading .sg-group-link').getAttribute('href'));
	assert.deepEqual(groupUrl.searchParams.getAll('hostids[]'), []);
	assert.deepEqual(groupUrl.searchParams.getAll('triggerids[]'), []);
	assert.deepEqual(groupUrl.searchParams.getAll('groupids[]'), ['23']);
	assert.equal(groupUrl.searchParams.get('tags[0][value]'), 'availability');
	assert.equal(groupUrl.searchParams.get('tags[1][tag]'), 'sim-dc');
	assert.equal(groupUrl.searchParams.get('tags[1][operator]'), '1');
	assert.equal(groupUrl.searchParams.get('tags[1][value]'), '1');
	assert.equal(groupUrl.searchParams.get('tags[2][tag]'), null);
	assert.match(await page.locator('.sg-navigation-notice').innerText(), /approximate event-tag matches/);
	assert.match(await page.locator('.sg-navigation-notice').getAttribute('title'), /not displayed indicators/);

	const child = group.locator('.sg-group[data-level="1"]').first();
	const childUrl = new URL(await child.locator(':scope > .sg-group-heading .sg-group-link').getAttribute('href'));
	assert.deepEqual(childUrl.searchParams.getAll('hostids[]'), []);
	assert.equal(childUrl.searchParams.get('tags[2][tag]'), 'role');
	assert.equal(childUrl.searchParams.get('tags[2][operator]'), '1');
	assert.equal(childUrl.searchParams.get('tags[2][value]'), 'db');
	const popupPromise = page.waitForEvent('popup');
	await child.click({position: {x: 2, y: 2}});
	const popup = await popupPromise;
	await popup.waitForLoadState();
	assert.equal(popup.url(), childUrl.toString());
	await popup.close();

	await render({max_hosts: 1}, selectedHosts);
	const limitedUrl = new URL(await page.locator('.sg-group-link').first().getAttribute('href'));
	assert.deepEqual(limitedUrl.searchParams.getAll('hostids[]'), []);
	assert.deepEqual(limitedUrl.searchParams.getAll('groupids[]'), []);
	assert.equal(limitedUrl.searchParams.get('tags[0][value]'), '1');
});

test('group links encode special multivalue tags and remain independent of large source lists and caps', async () => {
	const key = 'dc/name & [zone]';
	const value = 'München + "east" & [a]/?=';
	const data = Array.from({length: 2500}, (_, index) => ({
		id: String(index + 1), name: `host-${index}`, severity: null,
		tags: [{tag: key, value}, {tag: 'role', value: 'web'}, {tag: 'role', value: 'db'}]
	}));
	await render({tag_keys: `${key},role`, groupids: ['23', '24'], max_hosts: 5000,
		duplicate_hosts: true}, data);
	const urls = await page.locator('.sg-group[data-level="1"] > .sg-group-heading > .sg-group-link')
		.evaluateAll((links) => links.map((link) => link.href));
	assert.equal(urls.length, 2);
	for (const href of urls) {
		const url = new URL(href);
		assert.ok(href.length < 600);
		assert.deepEqual(url.searchParams.getAll('groupids[]'), ['23', '24']);
		assert.deepEqual(url.searchParams.getAll('hostids[]'), []);
		assert.deepEqual(url.searchParams.getAll('triggerids[]'), []);
		assert.equal(url.searchParams.get('tags[0][tag]'), key);
		assert.equal(url.searchParams.get('tags[0][value]'), value);
	}
	assert.deepEqual(urls.map((href) => new URL(href).searchParams.get('tags[1][value]')), ['db', 'web']);
	const rootUrl = await page.locator('.sg-group-link').first().getAttribute('href');
	await render({tag_keys: `${key},role`, max_hosts: 1, groupids: ['23', '24']}, data);
	assert.equal(await page.locator('.sg-group-link').first().getAttribute('href'), rootUrl);
	await page.evaluate(() => {
		widget._lastResponse.source_truncated = true;
		widget._render(widget._lastResponse);
	});
	assert.match(await page.locator('.sg-warning').first().innerText(), /source host list was capped/);
	assert.equal(await page.locator('.sg-group-link').first().getAttribute('href'), rootUrl);
});

test('ambiguous group filters have accessible explanations without falling back to ID lists', async () => {
	await render({tag_keys: 'sim-dc,missing', show_unspecified: true});
	const unavailable = page.locator('.sg-group-label[aria-disabled="true"]');
	assert.equal(await unavailable.count(), 2);
	assert.match(await unavailable.first().getAttribute('title'), /Unspecified/);
	assert.equal(await unavailable.first().getAttribute('tabindex'), '0');
	assert.equal(await page.locator('.sg-group-link').count(), 2);

	await render({problem_tags_evaltype: 2, problem_tags: [
		{tag: 'scope', operator: 1, value: 'availability'},
		{tag: 'team', operator: 1, value: 'operations'}
	]});
	assert.equal(await page.locator('.sg-group-link').count(), 0);
	assert.match(await unavailable.first().getAttribute('title'), /Or expression/);
	assert.equal(await page.locator('a.sg-indicator').count(), 2);
	const indicator = new URL(await page.locator('a.sg-indicator').first().getAttribute('href'));
	assert.equal(indicator.searchParams.get('evaltype'), '2');
	assert.equal(indicator.searchParams.get('tags[1][tag]'), 'team');
	assert.deepEqual(indicator.searchParams.getAll('hostids[]'), ['1']);

	await render({problem_tags: [{tag: 'role', operator: 1, value: 'unrelated'}]});
	assert.equal(await page.locator('.sg-group-link').count(), 2);
	assert.match(await unavailable.first().getAttribute('title'), /same name/);

	await render({tag_keys: 'long'}, [{id: '1', name: 'one', severity: null,
		tags: [{tag: 'long', value: 'é'.repeat(1000)}]}]);
	assert.equal(await page.locator('.sg-group-link').count(), 0);
	assert.match(await unavailable.first().getAttribute('title'), /4096/);
	assert.equal(await page.locator('a.sg-indicator').count(), 1);
});

test('indicator selection broadcasts without navigation when navigation is disabled', async () => {
	await render({open_problems: false});
	assert.equal(await page.locator('.sg-group-link').count(), 0);
	const buttons = page.locator('button.sg-indicator');
	assert.equal(await buttons.count(), 2);
	assert.equal((await buttons.first().boundingBox()).width, 24);
	await buttons.first().focus();
	await page.keyboard.press('Enter');
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)), {_hostid: ['1'], _hostids: ['1']});
	assert.equal(await buttons.first().getAttribute('aria-pressed'), 'true');
	assert.equal(await buttons.nth(1).getAttribute('aria-pressed'), 'false');

	await page.evaluate(() => widget.onResize());
	assert.equal(await page.locator('button.sg-indicator').first().getAttribute('aria-pressed'), 'true');
	await page.locator('button.sg-indicator').nth(1).focus();
	await page.keyboard.press('Space');
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)), {_hostid: ['2'], _hostids: ['2']});
	await page.evaluate(() => {
		widget._lastResponse.hosts = widget._lastResponse.hosts.filter((host) => host.id !== '2');
		widget._render(widget._lastResponse);
	});
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)), {_hostid: [], _hostids: []});
});

test('indicator navigation also selects host and does not open its parent card', async () => {
	await render({open_problems: undefined});
	const popupPromise = page.waitForEvent('popup');
	await page.locator('.sg-indicator').first().click();
	const popup = await popupPromise;
	await popup.waitForLoadState();
	assert.deepEqual(new URL(popup.url()).searchParams.getAll('hostids[]'), ['1']);
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)), {_hostid: ['1'], _hostids: ['1']});
	assert.equal(await page.locator('.sg-indicator').first().getAttribute('aria-current'), 'true');
	await popup.close();
});

test('referred widgets receive a default host and updated selection', async () => {
	assert.deepEqual(manifest.widget.out.map(({type}) => type), ['_hostid', '_hostids']);
	await page.evaluate(() => { window.referred = true; });
	await render({open_problems: false});
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)), {_hostid: ['1'], _hostids: ['1']});
	assert.equal(await page.locator('.sg-indicator').first().getAttribute('aria-pressed'), 'true');
	await page.evaluate(() => {
		widget._lastResponse.hosts = widget._lastResponse.hosts.filter((host) => host.id !== '1');
		widget._render(widget._lastResponse);
	});
	assert.deepEqual(await page.evaluate(() => window.broadcasts.slice(-2)), [
		{_hostid: [], _hostids: []}, {_hostid: ['2'], _hostids: ['2']}
	]);
});

test('selection marks duplicate indicators and survives re-rendering', async () => {
	const duplicateHost = {
		id: '1', name: 'one', severity: null, tags: [
			{tag: 'sim-dc', value: '1'}, {tag: 'sim-dc', value: '2'}, {tag: 'role', value: 'web'}
		]
	};
	await render({open_problems: false, duplicate_hosts: true}, [duplicateHost]);
	await page.locator('.sg-indicator').first().click();
	assert.equal(await page.locator('.sg-indicator.sg-selected').count(), 2);
	await page.evaluate(() => widget.onResize());
	assert.equal(await page.locator('.sg-indicator.sg-selected').count(), 2);
});

test('hover and keyboard focus show a safe, offset host preview', async () => {
	await render({open_problems: false}, [
		{...hosts[0], hover_text: 'Custom <host>\nline two'}, hosts[1]
	]);
	const indicator = page.locator('.sg-indicator').first();
	const preview = page.locator('.sg-indicator-preview');
	await indicator.hover();
	assert.equal(await preview.locator('.sg-indicator-preview-label').innerText(), 'Custom <host>\nline two');
	assert.equal(await preview.locator('.sg-indicator-preview-label host').count(), 0);
	assert.equal(await preview.locator('.sg-indicator-preview-status').innerText(), 'Warning - Disk');
	assert.match(await indicator.getAttribute('aria-label'), /Custom <host>[\s\S]*one: Warning - Disk/);
	assert.equal(await preview.locator('.sg-indicator-preview-swatch').evaluate((el) => el.offsetWidth), 48);
	await assertPreviewPosition(indicator);
	await page.mouse.move(0, 0);
	assert.equal(await preview.count(), 0);

	await page.locator('.sg-indicator').nth(1).focus();
	assert.equal(await preview.locator('.sg-indicator-preview-label').innerText(), 'two');
	await page.keyboard.press('Escape');
	assert.equal(await preview.count(), 0);
	await indicator.focus();
	assert.equal(await preview.count(), 1);
	await page.evaluate(() => widget.onDeactivate());
	assert.equal(await preview.count(), 0);
});

test('preview stays off indicators at viewport edges and in constrained space', async () => {
	await page.setViewportSize({width: 300, height: 160});
	await render({tag_keys: '', open_problems: false, size: 128}, [
		{...hosts[0], hover_text: 'A long preview label '.repeat(30)}
	]);
	const indicator = page.locator('.sg-indicator');
	for (const position of [
		{left: 4, top: 4},
		{left: 168, top: 4},
		{left: 4, top: 28},
		{left: 168, top: 28},
		{left: 86, top: 16}
	]) {
		await indicator.evaluate((el, position) => {
			el.style.position = 'fixed';
			el.style.left = `${position.left}px`;
			el.style.top = `${position.top}px`;
		}, position);
		await indicator.hover();
		await assertPreviewPosition(indicator);
		await page.mouse.move(299, 159);
	}
	await indicator.hover();
	await indicator.click();
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)), {_hostid: ['1'], _hostids: ['1']});
});

test('virtualized preview is dismissed on scroll and widget re-render', async () => {
	await page.locator('.widget-body').evaluate((el) => { el.style.width = '220px'; });
	const manyHosts = Array.from({length: 300}, (_, i) => ({
		id: String(i + 1), name: `host-${i + 1}`, severity: null, tags: []
	}));
	await render({tag_keys: '', open_problems: false}, manyHosts);
	const list = page.locator('.sg-host-list-virtual');
	await list.locator('.sg-indicator').first().hover();
	assert.equal(await page.locator('.sg-indicator-preview-label').innerText(), 'host-1');
	await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
	await page.waitForFunction(() => document.querySelector('.sg-indicator-preview') === null);
	await list.locator('.sg-indicator').last().focus();
	assert.equal(await page.locator('.sg-indicator-preview').count(), 1);
	await page.evaluate(() => widget.onResize());
	assert.equal(await page.locator('.sg-indicator-preview').count(), 0);
});

test('indicator sizes reflow without overlap in normal and virtualized lists', async () => {
	await page.locator('.widget-body').evaluate((el) => { el.style.width = '220px'; });
	const makeHosts = (count) => Array.from({length: count}, (_, index) => {
		const id = String(index + 1).padStart(3, '0');
		return {id, name: `host-${id}`, severity: null, tags: []};
	});


	const columns = [];
	for (const size of [6, 32, 128]) {
		await render({tag_keys: '', size, open_problems: false}, makeHosts(30));
		const layout = await page.locator('.sg-host-list').evaluate((list) => {
			const bounds = [...list.querySelectorAll('.sg-indicator')].map((el) => {
				const r = el.getBoundingClientRect();
				return {x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height};
			});
			return {
				columns: getComputedStyle(list).gridTemplateColumns.split(' ').length,
				bounds
			};
		});
		columns.push(layout.columns);
		assert.ok(layout.bounds.every((box) => box.width === size && box.height === size));
		for (let i = 1; i < layout.bounds.length; i++) {
			const previous = layout.bounds[i - 1];
			const current = layout.bounds[i];
			assert.ok(current.y > previous.y || current.x >= previous.right);
			if (current.y > previous.y) {
				assert.ok(current.y >= previous.bottom);
			}
		}
	}
	assert.ok(columns[0] > columns[1] && columns[1] > columns[2]);

	for (const size of [6, 32, 128]) {
		await render({tag_keys: '', size, open_problems: false}, makeHosts(120));
		const list = page.locator('.sg-host-list-virtual');
		await list.locator('.sg-indicator').first().waitFor();
		const metrics = await list.evaluate((el) => ({
			columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
			width: el.clientWidth,
			size: el.querySelector('.sg-indicator').getBoundingClientRect().width
		}));
		assert.equal(metrics.size, size);
		assert.equal(metrics.columns, Math.max(1, Math.floor((metrics.width + 4) / (size + 4))));
		await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
		await page.waitForFunction(() =>
			[...document.querySelectorAll('.sg-host-list-virtual .sg-indicator')]
				.some((el) => el.dataset.hostid === '120')
		);
	}
});

test('virtualized groups fill available height after indicator size and widget changes', async () => {
	const selectedHosts = Array.from({length: 93}, (_, index) => ({
		id: String(index + 1), name: `host-${index + 1}`, severity: null,
		tags: [{tag: 'site', value: 'A'}, {tag: 'rack', value: '1'}]
	}));
	await page.locator('.widget-body').evaluate(el => {
		el.style.width = '700px';
		el.style.height = '650px';
		el.style.overflowY = 'auto';
	});

	for (const compact of [false, true]) {
		await render({tag_keys: 'site', compact_view: compact, show_legend: false, size: 24}, selectedHosts);
		await page.locator('.sg-host-list-virtual .sg-indicator').first().waitFor();
		await page.evaluate(() => {
			widget._lastResponse.settings.size = 48;
			widget._render(widget._lastResponse);
		});
		const list = page.locator('.sg-host-list-virtual');
		await list.locator('.sg-indicator').first().waitFor();
		const large = await list.evaluate(el => ({
			height: el.clientHeight, width: el.clientWidth,
			columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
			size: el.querySelector('.sg-indicator').getBoundingClientRect().width
		}));
		assert.ok(large.height > 400, JSON.stringify({compact, large}));
		assert.equal(large.size, 48);
		assert.equal(large.columns, Math.max(1, Math.floor((large.width + 4) / 52)));
		assert.equal(await list.locator('.sg-indicator').count(), 93);

		await page.locator('.widget-body').evaluate(el => {
			el.style.width = '250px';
			el.style.height = '200px';
		});
		await page.evaluate(() => widget.onResize());
		await list.locator('.sg-indicator').first().waitFor();
		await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
		await page.waitForFunction(() =>
			document.querySelector('.sg-host-list-virtual [data-hostid="93"]') !== null);
		await page.locator('.widget-body').evaluate(el => {
			el.style.width = '700px';
			el.style.height = '650px';
		});
	}
});

test('virtualized nested groups retain separate scroll windows and balanced cards', async () => {
	const selectedHosts = Array.from({length: 186}, (_, index) => ({
		id: String(index + 1), name: `host-${index + 1}`, severity: null,
		tags: [{tag: 'site', value: index < 93 ? 'A' : 'B'}, {tag: 'rack', value: '1'}]
	}));
	await page.locator('.widget-body').evaluate(el => {
		el.style.width = '1200px';
		el.style.height = '700px';
		el.style.overflowY = 'auto';
	});
	await render({tag_keys: 'site,rack', show_legend: false, size: 48}, selectedHosts);
	const lists = page.locator('.sg-host-list-virtual');
	await lists.nth(1).locator('.sg-indicator').first().waitFor();
	assert.equal(await lists.count(), 2);
	const heights = await lists.evaluateAll(elements => elements.map(el => el.clientHeight));
	assert.ok(heights.every(height => height > 400), JSON.stringify(heights));
	assert.ok(Math.abs(heights[0] - heights[1]) <= 1);
	await lists.first().evaluate(el => { el.scrollTop = el.scrollHeight; });
	await page.waitForFunction(() =>
		document.querySelector('.sg-host-list-virtual [data-hostid="93"]') !== null);
	assert.equal(await lists.nth(1).evaluate(el => el.scrollTop), 0);
	assert.ok(await lists.nth(1).locator('[data-hostid="94"]').count());
});

test('virtualized lists shrink and grow without retaining their previous height', async () => {
	const selectedHosts = Array.from({length: 186}, (_, index) => ({
		id: String(index + 1), name: `host-${index + 1}`, severity: null,
		tags: [{tag: 'site', value: index < 93 ? 'A' : 'B'}, {tag: 'rack', value: '1'}]
	}));
	await page.locator('.widget-body').evaluate(el => {
		el.style.width = '1200px';
		el.style.overflowY = 'auto';
	});
	const measure = async () => {
		await page.waitForFunction(() => {
			const lists = [...document.querySelectorAll('.sg-host-list-virtual')];
			return lists.length > 0 && lists.every(el => el.style.getPropertyValue('--sg-virtual-height'));
		});
		return page.locator('.widget-body').evaluate(body => ({
			client: body.clientHeight, scroll: body.scrollHeight,
			lists: [...body.querySelectorAll('.sg-host-list-virtual')].map(el => ({
				height: el.clientHeight,
				group: el.closest('.sg-group')?.clientHeight ?? null
			}))
		}));
	};
	const setHeight = height => page.locator('.widget-body').evaluate((el, value) => {
		el.style.height = `${value}px`;
	}, height);

	for (const [tagKeys, compact, hostsForCase] of [
		['', false, selectedHosts.slice(0, 93)],
		['site,rack', false, selectedHosts],
		['site,rack', true, selectedHosts]
	]) {
		const options = {tag_keys: tagKeys, compact_view: compact, show_legend: false, size: 48};
		await setHeight(420);
		await render(options, hostsForCase);
		const baseline = await measure();
		assert.equal(baseline.lists.length, tagKeys && !compact ? 2 : 1);
		assert.ok(baseline.scroll <= baseline.client + 1, JSON.stringify({tagKeys, compact, baseline}));
		await setHeight(200);
		await render(options, hostsForCase);
		const smallBaseline = await measure();

		await setHeight(700);
		await page.evaluate(() => widget.onResize());
		const tall = await measure();
		await setHeight(420);
		await page.evaluate(() => widget.onResize());
		const short = await measure();
		assert.ok(short.scroll <= short.client + 1, JSON.stringify({tagKeys, compact, tall, short}));
		assert.ok(short.scroll <= baseline.scroll + 1, JSON.stringify({tagKeys, compact, baseline, short}));
		for (let i = 0; i < short.lists.length; i++) {
			assert.ok(short.lists[i].height < tall.lists[i].height, JSON.stringify({tagKeys, compact, tall, short}));
			assert.ok(short.lists[i].height <= baseline.lists[i].height + 1);
			if (!compact) {
				assert.ok(short.lists[i].group < tall.lists[i].group);
			}
		}

		await setHeight(200);
		await page.evaluate(() => widget.onResize());
		const small = await measure();
		assert.ok(small.scroll <= smallBaseline.scroll + 1, JSON.stringify({tagKeys, compact, smallBaseline, small}));
		const lists = page.locator('.sg-host-list-virtual');
		for (let i = 0; i < small.lists.length; i++) {
			assert.ok(small.lists[i].height <= smallBaseline.lists[i].height + 1);
			const list = lists.nth(i);
			await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
			const lastHost = compact ? '186' : String((i + 1) * 93);
			await list.locator(`[data-hostid="${lastHost}"]`).waitFor();
		}
		await setHeight(700);
		await page.evaluate(() => widget.onResize());
		const grown = await measure();
		for (let i = 0; i < grown.lists.length; i++) {
			assert.ok(grown.lists[i].height > short.lists[i].height);
			assert.ok(Math.abs(grown.lists[i].height - tall.lists[i].height) <= 1);
		}
	}
});

test('trigger grid links cards and indicators to triggers and publishes associated hosts', async () => {
	await page.addScriptTag({path: path.join(triggerModulePath, 'assets/js/status-grid-model.js')});
	await page.addScriptTag({path: path.join(triggerModulePath, 'assets/js/class.widget.js')});
	await page.addScriptTag({path: path.join(triggerModulePath, 'assets/js/class.trigger.js')});
	const triggers = [
		{id: '101', name: 'one: CPU', hover_text: 'resolved hover', hostids: ['11', '12'],
			severity: 4, problem: 'CPU high', tags: [{tag: 'scope', value: 'prod'}, {tag: 'scope', value: 'prod'}]},
		{id: '102', name: 'two: Disk', hostids: ['13'], severity: null, tags: [{tag: 'scope', value: 'prod'}]}
	];
	await page.evaluate(({settings, triggers}) => {
		window.referred = true;
		window.widget = new CWidgetZabbixTriggerStatusGrid();
		widget.onInitialize();
		widget._body = document.querySelector('.widget-body');
		widget._lastResponse = {hosts: triggers, settings};
		widget._render(widget._lastResponse);
	}, {settings: {...settings, tag_keys: 'scope', duplicate_hosts: true, show_counts: true,
		groupids: ['23'], problem_tags: [{tag: 'service', operator: 1, value: 'availability'}]}, triggers});

	assert.equal(await page.locator('.sg-indicator').count(), 2);
	assert.equal(await page.locator('.sg-count').first().innerText(), '2 triggers');
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)), {_hostid: ['11'], _hostids: ['11', '12']});
	const indicator = page.locator('.sg-indicator[data-triggerid="101"]');
	const url = new URL(await indicator.getAttribute('href'));
	assert.deepEqual(url.searchParams.getAll('triggerids[]'), ['101']);
	assert.deepEqual(url.searchParams.getAll('hostids[]'), []);
	assert.equal(url.searchParams.get('tags[0][value]'), 'availability');
	const cardUrl = new URL(await page.locator('.sg-group-link').first().getAttribute('href'));
	assert.deepEqual(cardUrl.searchParams.getAll('triggerids[]'), []);
	assert.deepEqual(cardUrl.searchParams.getAll('hostids[]'), []);
	assert.deepEqual(cardUrl.searchParams.getAll('groupids[]'), ['23']);
	assert.equal(cardUrl.searchParams.get('tags[1][tag]'), 'scope');
	assert.equal(cardUrl.searchParams.get('tags[1][value]'), 'prod');
	await indicator.hover();
	assert.equal(await page.locator('.sg-indicator-preview-label').innerText(), 'resolved hover');
	await assertPreviewPosition(indicator);
	await page.evaluate(() => {
		widget._lastResponse.settings.open_problems = false;
		widget._render(widget._lastResponse);
	});
	await page.locator('.sg-indicator[data-triggerid="102"]').click();
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)), {_hostid: ['13'], _hostids: ['13']});
});

test('trigger renderer loads independently of the Host module', async () => {
	await page.goto('http://widget.test/dashboard');
	await page.addScriptTag({content: `
		window.CWidget = class {};
		window.t = (value) => value;
	`});
	for (const file of ['status-grid-model.js', 'class.widget.js', 'class.trigger.js']) {
		await page.addScriptTag({path: path.join(triggerModulePath, 'assets/js', file)});
	}
	assert.equal(await page.evaluate(() => new CWidgetZabbixTriggerStatusGrid()._labels().root), 'Triggers');
});

test('item problem mode shows unknowns, links related triggers and publishes item and host', async () => {
	await page.addScriptTag({path: path.join(itemModulePath, 'assets/js/class.item.v3.js')});
	const items = [
		{id: '101', name: 'one: CPU', hostids: ['11'], triggerids: ['201', '202'], status: 'problem',
			severity: 4, rank: 6, problem: 'CPU high', details: 'Value: 90 (1m ago)', tags: [{tag: 'scope', value: 'prod'}]},
		{id: '102', name: 'two: Disk', hostids: ['12'], triggerids: [], status: 'unknown',
			severity: null, rank: 1, details: 'No recent value', tags: [{tag: 'scope', value: 'prod'}]}
	];
	await page.evaluate(({settings, items}) => {
		window.widget = new CWidgetZabbixItemStatusGrid();
		widget.onInitialize();
		widget._body = document.querySelector('.widget-body');
		widget._lastResponse = {hosts: items, settings};
		widget._render(widget._lastResponse);
	}, {settings: {...settings, mode: 0, click_action: 0, tag_keys: 'scope', show_counts: true,
		groupids: ['23'], problem_tags: [{tag: 'service', operator: 1, value: 'availability'}]}, items});
	const problem = page.locator('.sg-indicator[data-itemid="101"]');
	const unknown = page.locator('.sg-indicator[data-itemid="102"]');
	assert.equal(await unknown.evaluate((el) => el.tagName), 'BUTTON');
	assert.ok(await unknown.evaluate((el) => el.classList.contains('sg-severity-unknown')));
	assert.match(await unknown.getAttribute('aria-label'), /Unknown - No recent value/);
	assert.equal(await page.locator('.sg-legend-item').count(), 8);
	assert.equal(await page.locator('.sg-count').first().innerText(), '2 items');
	const url = new URL(await problem.getAttribute('href'));
	assert.deepEqual(url.searchParams.getAll('triggerids[]'), ['201', '202']);
	assert.equal(url.searchParams.get('tags[0][value]'), 'availability');
	const cardUrl = new URL(await page.locator('.sg-group-link').first().getAttribute('href'));
	assert.deepEqual(cardUrl.searchParams.getAll('triggerids[]'), []);
	assert.deepEqual(cardUrl.searchParams.getAll('hostids[]'), []);
	assert.deepEqual(cardUrl.searchParams.getAll('groupids[]'), ['23']);
	assert.equal(cardUrl.searchParams.get('tags[1][tag]'), 'scope');
	assert.equal(cardUrl.searchParams.get('tags[1][value]'), 'prod');
	await unknown.click();
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)),
		{_hostid: ['12'], _hostids: ['12'], _itemid: ['102'], _itemids: ['102']});
	await page.evaluate(() => widget.onResize());
	assert.equal(await page.locator('.sg-indicator[data-itemid="102"]').getAttribute('aria-pressed'), 'true');
	await page.evaluate(() => {
		widget._lastResponse.hosts.forEach((item) => { item.triggerids = []; });
		widget._render(widget._lastResponse);
	});
	assert.equal(await page.locator('a.sg-indicator').count(), 0);
	assert.equal(await page.locator('.sg-group-link').count(), 1);
});

test('dimmed indicators remain counted but do not affect host or item group status', async () => {
	const dimmedHosts = [
		{id: '1', name: 'maintenance', severity: 5, problem: 'Outage', dimmed: true,
			tags: [{tag: 'scope', value: 'prod'}]},
		{id: '2', name: 'normal', severity: 2, problem: 'Warning',
			tags: [{tag: 'scope', value: 'prod'}]}
	];
	await render({tag_keys: 'scope', show_counts: true}, dimmedHosts);
	const indicator = page.locator('.sg-indicator[data-hostid="1"]');
	assert.equal(await indicator.evaluate((el) => getComputedStyle(el).opacity), '0.4');
	assert.match(await indicator.getAttribute('aria-label'), /In maintenance/);
	assert.equal(await page.locator('.sg-group[data-level="0"] .sg-group-severity').first()
		.getAttribute('data-severity'), '2');
	assert.equal(await page.locator('.sg-count').first().innerText(), '2 hosts');

	await page.addScriptTag({path: path.join(itemModulePath, 'assets/js/class.item.v3.js')});
	await page.evaluate(({settings, hosts}) => {
		const widget = new CWidgetZabbixItemStatusGrid();
		widget.onInitialize();
		widget._body = document.querySelector('.widget-body');
		widget._render({settings, hosts});
	}, {
		settings: {...settings, mode: 0, click_action: 2, tag_keys: 'scope', show_counts: true},
		hosts: dimmedHosts.map((host) => ({...host, status: 'problem', rank: host.severity + 2,
			details: '', hostids: [host.id], triggerids: []}))
	});
	assert.equal(await page.locator('.sg-group[data-level="0"] .sg-group-severity').first()
		.getAttribute('data-severity'), '2');
	assert.equal(await page.locator('.sg-count').first().innerText(), '2 items');
});

test('item threshold mode colors values, marks unknown and links to item history', async () => {
	await page.addScriptTag({path: path.join(itemModulePath, 'assets/js/class.item.v3.js')});
	const items = [
		{id: '101', name: 'one: CPU', hostids: ['11'], triggerids: [], is_numeric: true, status: 'threshold',
			severity: null, rank: 3, color: '#AABBCC', threshold_label: '80', details: 'Value: 90 (1m ago)',
			tags: [{tag: 'scope', value: 'prod'}]},
		{id: '102', name: 'two: Disk', hostids: ['12'], triggerids: [], is_numeric: false, status: 'unknown',
			severity: null, rank: 1, details: 'Non-numeric item', tags: [{tag: 'scope', value: 'prod'}]}
	];
	await page.evaluate(({settings, items}) => {
		window.widget = new CWidgetZabbixItemStatusGrid();
		widget.onInitialize();
		widget._body = document.querySelector('.widget-body');
		widget._lastResponse = {hosts: items, settings};
		widget._render(widget._lastResponse);
	}, {settings: {...settings, mode: 1, click_action: 1, tag_keys: 'scope', can_open_history: true,
		thresholds: [{threshold: '80', color: 'AABBCC'}]}, items});
	const item = page.locator('.sg-indicator[data-itemid="101"]');
	assert.equal(await item.evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(170, 187, 204)');
	assert.equal(await page.locator('.sg-group[data-level="0"] .sg-group-severity').first()
		.evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(170, 187, 204)');
	const url = new URL(await item.getAttribute('href'));
	assert.equal(url.pathname, '/history.php');
	assert.equal(url.searchParams.get('action'), 'showgraph');
	assert.deepEqual(url.searchParams.getAll('itemids[]'), ['101']);
	assert.equal(new URL(await page.locator('.sg-indicator[data-itemid="102"]').getAttribute('href'))
		.searchParams.get('action'), 'showvalues');
	const groupUrl = new URL(await page.locator('.sg-group-link').first().getAttribute('href'));
	assert.equal(groupUrl.searchParams.get('action'), 'showvalues');
	assert.deepEqual(groupUrl.searchParams.getAll('itemids[]').sort(), ['101', '102']);
	assert.equal(await page.locator('.sg-navigation-notice').count(), 0);
	await page.evaluate(() => {
		widget._lastResponse.hosts[1].is_numeric = true;
		widget._render(widget._lastResponse);
	});
	assert.equal(new URL(await page.locator('.sg-group-link').first().getAttribute('href'))
		.searchParams.get('action'), 'showgraph');
	assert.match(await page.locator('.sg-legend').innerText(), /At or above 80/);
	await item.hover();
	assert.match(await page.locator('.sg-indicator-preview-status').innerText(), /Value: 90/);
	await assertPreviewPosition(item);
	await page.evaluate(() => {
		widget._lastResponse.settings.can_open_history = false;
		widget._render(widget._lastResponse);
	});
	assert.equal(await page.locator('a.sg-indicator').count(), 0);
});

test('item sorting changes indicator order in grouped and compact views', async () => {
	await page.addScriptTag({path: path.join(itemModulePath, 'assets/js/class.item.v3.js')});
	const items = [
		{id: '1', name: 'a: disk 10', sort_name: 'disk 10', rank: 9},
		{id: '2', name: 'z: disk 2', sort_name: 'disk 2', rank: 0}
	].map((item) => ({...item, status: 'ok', details: '', hostids: [], triggerids: [],
		tags: [{tag: 'scope', value: 'prod'}]}));
	await page.evaluate(({settings, items}) => {
		window.widget = new CWidgetZabbixItemStatusGrid();
		widget.onInitialize();
		widget._body = document.querySelector('.widget-body');
		widget._lastResponse = {hosts: items, settings};
		widget._render(widget._lastResponse);
	}, {settings: {...settings, mode: 0, click_action: 2, tag_keys: 'scope', sort_order: 1}, items});
	const ids = () => page.locator('.sg-indicator').evaluateAll((elements) =>
		elements.map((element) => element.dataset.itemid));
	assert.deepEqual(await ids(), ['2', '1']);
	await page.evaluate(() => {
		widget._lastResponse.settings.sort_order = 2;
		widget._lastResponse.settings.compact_view = true;
		widget._render(widget._lastResponse);
	});
	assert.deepEqual(await ids(), ['1', '2']);
});

test('value sorting renders in both item color modes and keeps missing values last', async () => {
	await page.addScriptTag({path: path.join(itemModulePath, 'assets/js/class.item.v3.js')});
	const items = [
		{id: '1', name: 'host: ten', sort_value: '10', is_numeric: true, rank: 1},
		{id: '2', name: 'host: two', sort_value: '2', is_numeric: true, rank: 3},
		{id: '3', name: 'host: missing', sort_value: null, is_numeric: true, rank: 8},
		{id: '4', name: 'host: text', sort_value: 'state 2', is_numeric: false, rank: 0}
	].map((item) => ({...item, status: 'ok', details: '', hostids: [], triggerids: [],
		tags: [{tag: 'scope', value: 'prod'}]}));
	await page.evaluate(({settings, items}) => {
		window.widget = new CWidgetZabbixItemStatusGrid();
		widget.onInitialize();
		widget._body = document.querySelector('.widget-body');
		widget._lastResponse = {hosts: items, settings};
		widget._render(widget._lastResponse);
	}, {settings: {...settings, mode: 0, click_action: 2, tag_keys: 'scope', sort_order: 3}, items});
	const ids = () => page.locator('.sg-indicator').evaluateAll((elements) =>
		elements.map((element) => element.dataset.itemid));
	assert.deepEqual(await ids(), ['2', '1', '4', '3']);
	await page.evaluate(() => {
		Object.assign(widget._lastResponse.settings, {sort_order: 4, mode: 1, thresholds: [], compact_view: true});
		widget._render(widget._lastResponse);
	});
	assert.deepEqual(await ids(), ['1', '2', '4', '3']);
});

test('item click actions work independently of color mode', async () => {
	await page.addScriptTag({path: path.join(itemModulePath, 'assets/js/class.item.v3.js')});
	const items = [{id: '101', name: 'one: CPU', hostids: ['11'], triggerids: ['201'],
		status: 'threshold', rank: 2, color: '#AABBCC', threshold_label: '80',
		details: 'Value: 90', tags: [{tag: 'scope', value: 'prod'}]}];
	await page.evaluate(({settings, items}) => {
		window.widget = new CWidgetZabbixItemStatusGrid();
		widget.onInitialize();
		widget._body = document.querySelector('.widget-body');
		widget._lastResponse = {hosts: items, settings};
		widget._render(widget._lastResponse);
	}, {settings: {...settings, mode: 1, click_action: 0, tag_keys: 'scope',
		can_open_history: true, thresholds: [{threshold: '80', color: 'AABBCC'}]}, items});
	const indicator = page.locator('.sg-indicator');
	assert.deepEqual(new URL(await indicator.getAttribute('href')).searchParams.getAll('triggerids[]'), ['201']);
	await page.evaluate(() => {
		widget._lastResponse.settings.mode = 0;
		widget._lastResponse.settings.click_action = 1;
		widget._render(widget._lastResponse);
	});
	assert.equal(new URL(await indicator.getAttribute('href')).pathname, '/history.php');
	await page.evaluate(() => {
		widget._lastResponse.settings.click_action = 2;
		widget._render(widget._lastResponse);
	});
	assert.equal(await indicator.evaluate((element) => element.tagName), 'BUTTON');
	assert.equal(await page.locator('.sg-group-link').count(), 0);
	await indicator.click();
	assert.deepEqual(await page.evaluate(() => window.broadcasts.at(-1)),
		{_hostid: ['11'], _hostids: ['11'], _itemid: ['101'], _itemids: ['101']});
});

test('item renderer loads independently of the Host module', async () => {
	await page.goto('http://widget.test/dashboard');
	await page.addScriptTag({content: `
		window.CWidget = class {};
		window.t = (value) => value;
	`});
	for (const file of ['status-grid-model.js', 'class.widget.js', 'class.item.v3.js']) {
		await page.addScriptTag({path: path.join(itemModulePath, 'assets/js', file)});
	}
	assert.equal(await page.evaluate(() => new CWidgetZabbixItemStatusGrid()._labels().root), 'Items');
});
