const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

test('package contains the license and implemented modules, not placeholders', () => {
	const root = path.resolve(__dirname, '..');
	const {version} = require('../package.json');
	const archive = path.join(root, 'dist', `zabbix-status-grid-${version}.zip`);
	const sbom = path.join(root, 'dist', `zabbix-status-grid-${version}.spdx.json`);
	fs.mkdirSync(path.dirname(sbom), {recursive: true});
	fs.writeFileSync(sbom, 'stale');
	execFileSync('node', [path.join(root, 'scripts/package.js')]);
	assert.equal(fs.existsSync(sbom), false);
	const entries = execFileSync('unzip', ['-Z', '-1', archive], {encoding: 'utf8'}).trim().split('\n');

	assert.ok(entries.includes('LICENSE'));
	assert.ok(entries.includes('CHANGELOG.md'));
	assert.ok(entries.includes('zabbix_host_status_grid/manifest.json'));
	assert.ok(entries.includes('zabbix_trigger_status_grid/manifest.json'));
	assert.ok(entries.includes('zabbix_item_status_grid/manifest.json'));
	assert.ok(!entries.some((name) => name.startsWith('zabbix_status_grid/')));
	assert.equal(
		execFileSync('unzip', ['-p', archive, 'LICENSE'], {encoding: 'utf8'}),
		fs.readFileSync(path.join(root, 'LICENSE'), 'utf8')
	);
	for (const asset of ['assets/css/widget.css', 'assets/js/status-grid-model.js', 'assets/js/class.widget.js',
		'includes/StatusGridMaintenance.php']) {
		const packaged = execFileSync('unzip', ['-p', archive, `zabbix_trigger_status_grid/${asset}`]);
		assert.deepEqual(packaged, fs.readFileSync(path.join(root, 'modules/zabbix_host_status_grid', asset)));
		const itemAsset = execFileSync('unzip', ['-p', archive, `zabbix_item_status_grid/${asset}`]);
		assert.deepEqual(itemAsset, packaged);
	}
	for (const entry of fs.readdirSync(path.join(root, 'modules'), {withFileTypes: true})) {
		if (!entry.isDirectory()) {
			continue;
		}
		const implemented = fs.existsSync(path.join(root, 'modules', entry.name, 'manifest.json'));
		assert.equal(entries.some((name) => name.startsWith(`${entry.name}/`)), implemented);
		if (implemented) {
			assert.ok(entries.includes(`${entry.name}/manifest.json`));
		}
	}
});

test('package excludes untracked and ignored files in module directories', () => {
	const root = path.resolve(__dirname, '..');
	const {version} = require('../package.json');
	const directory = path.join(root, 'modules/zabbix_host_status_grid');
	const fixtures = ['untracked-package-test.tmp', '.env.package-test'].map((name) => path.join(directory, name));
	const created = [];
	try {
		for (const fixture of fixtures) {
			fs.writeFileSync(fixture, 'local-only', {flag: 'wx'});
			created.push(fixture);
		}
		execFileSync('node', [path.join(root, 'scripts/package.js')]);
		const entries = execFileSync('unzip', ['-Z', '-1',
			path.join(root, 'dist', `zabbix-status-grid-${version}.zip`)], {encoding: 'utf8'});
		assert.ok(!entries.includes('untracked-package-test.tmp'));
		assert.ok(!entries.includes('.env.package-test'));
	}
	finally {
		for (const fixture of created) {
			fs.unlinkSync(fixture);
		}
	}
});
