(function(global) {
	'use strict';

	const collator = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});

	function normalizeTagKeys(value) {
		return [...new Set(String(value ?? '').split(',').map((key) => key.trim()).filter(Boolean))];
	}

	function severityRank(host) {
		if (host.rank !== undefined && host.rank !== null) {
			return Number(host.rank);
		}
		return host.severity === null || host.severity === undefined
			? -1
			: Number(host.severity);
	}

	function sortHosts(hosts, sortOrder) {
		if (sortOrder === 1 || sortOrder === 2) {
			const direction = sortOrder === 1 ? 1 : -1;
			return hosts.sort((a, b) => direction * (
				collator.compare(a.sort_name ?? a.name, b.sort_name ?? b.name)
				|| collator.compare(a.name, b.name)
			) || collator.compare(String(a.id), String(b.id)));
		}
		return hosts.sort((a, b) => severityRank(b) - severityRank(a) || collator.compare(a.name, b.name));
	}

	function collectValues(host, key) {
		return [...new Set((host.tags ?? [])
			.filter((tag) => tag.tag === key && tag.value !== '')
			.map((tag) => tag.value))]
			.sort(collator.compare);
	}

	function buildTree(hosts, tagKeys, options = {}) {
		const keys = normalizeTagKeys(tagKeys);
		const root = {key: '', label: '', level: -1, hosts: [], children: []};
		const showUnspecified = Boolean(options.showUnspecified);
		const duplicateHosts = Boolean(options.duplicateHosts);

		for (const host of hosts) {
			const pathValues = [];
			let excluded = false;

			for (const key of keys) {
				let values = collectValues(host, key);

				if (values.length === 0) {
					if (!showUnspecified) {
						excluded = true;
						break;
					}

					values = ['(Unspecified)'];
				}

				pathValues.push(duplicateHosts ? values : values.slice(0, 1));
			}

			if (excluded) {
				continue;
			}

			const addPath = (node, depth) => {
				if (depth === pathValues.length) {
					node.hosts.push(host);
					return;
				}

				for (const value of pathValues[depth]) {
					let child = node.children.find((candidate) => candidate.label === value);
					if (!child) {
						child = {key: keys[depth], label: value, level: depth, hosts: [], children: []};
						node.children.push(child);
					}

					addPath(child, depth + 1);
				}
			};

			addPath(root, 0);
		}

		const sortTree = (node) => {
			sortHosts(node.hosts, options.sortOrder);
			node.children = node.children
				.map(sortTree)
				.filter((child) => child.hosts.length > 0 || child.children.length > 0)
				.sort((a, b) => collator.compare(a.label, b.label));
			return node;
		};

		return sortTree(root);
	}

	function countIndicators(node) {
		return node.hosts.length + node.children.reduce((sum, child) => sum + countIndicators(child), 0);
	}

	function highestSeverity(node) {
		const own = node.hosts.reduce((highest, host) =>
			host.dimmed ? highest : Math.max(highest, severityRank(host)), -1);
		const highest = node.children.reduce((severity, child) => Math.max(severity, highestSeverity(child) ?? -1), own);
		return highest < 0 ? null : highest;
	}

	function limitTree(tree, limit) {
		const capacity = Math.max(0, Number(limit) || 0);
		let remaining = capacity;
		const total = countIndicators(tree);

		const trim = (node) => {
			const children = [];
			const orderedChildren = total > capacity
				? node.children.slice().sort((a, b) =>
					(highestSeverity(b) ?? -1) - (highestSeverity(a) ?? -1)
						|| collator.compare(a.label, b.label)
				)
				: node.children;

			for (const child of orderedChildren) {
				if (remaining === 0) {
					break;
				}

				const trimmed = trim(child);
				if (trimmed.hosts.length > 0 || trimmed.children.length > 0) {
					children.push(trimmed);
				}
			}

			const hosts = node.hosts.slice(0, remaining);
			remaining -= hosts.length;
			return {...node, hosts, children};
		};

		const limitedTree = trim(tree);
		const displayed = Math.min(total, capacity);
		return {tree: limitedTree, total, displayed, truncated: displayed < total};
	}

	function countUniqueHosts(node) {
		const ids = new Set(node.hosts.map((host) => host.id));
		for (const child of node.children) {
			for (const id of countUniqueHosts(child)) {
				ids.add(id);
			}
		}
		return ids;
	}

	const model = {
		normalizeTagKeys,
		buildTree,
		countIndicators,
		highestSeverity,
		limitTree,
		countUniqueHosts
	};

	if (typeof module !== 'undefined' && module.exports) {
		module.exports = model;
	}

	global.ZabbixStatusGridModel = model;
})(typeof window === 'undefined' ? globalThis : window);
