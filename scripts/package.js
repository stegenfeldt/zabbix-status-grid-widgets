const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const modulesPath = path.join(root, 'modules');
const {version} = require('../package.json');

if (!/^[0-9A-Za-z.+-]+$/.test(version)) {
	throw new Error('Invalid package version');
}

const modules = fs.readdirSync(modulesPath, {withFileTypes: true})
	.filter((entry) => entry.isDirectory() && fs.existsSync(path.join(modulesPath, entry.name, 'manifest.json')))
	.map((entry) => entry.name)
	.sort();

if (modules.length === 0) {
	throw new Error('No widget modules with manifests found');
}

const dist = path.join(root, 'dist');
const archive = path.join(dist, `zabbix-status-grid-${version}.zip`);
fs.mkdirSync(dist, {recursive: true});
fs.rmSync(archive, {force: true});
execFileSync('zip', ['-q', archive, 'LICENSE', 'CHANGELOG.md'], {cwd: root, stdio: 'inherit'});
execFileSync('zip', ['-rq', archive, ...modules], {cwd: modulesPath, stdio: 'inherit'});
console.log(`Created ${path.relative(root, archive)}`);
