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

	function parseNumber(value) {
		const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d+))?$/i.exec(value);
		if (!match) {
			return null;
		}
		const fraction = match[3] ?? match[4] ?? '';
		const digits = ((match[2] ?? '') + fraction).replace(/^0+/, '');
		if (!digits) {
			return {sign: 0, digits: '', magnitude: 0n};
		}
		return {
			sign: match[1] === '-' ? -1 : 1,
			digits,
			magnitude: BigInt(digits.length - fraction.length) + BigInt(match[5] ?? '0')
		};
	}

	function compareNumbers(a, b) {
		if (a.sign !== b.sign) {
			return a.sign - b.sign;
		}
		if (a.sign === 0) {
			return 0;
		}
		if (a.magnitude !== b.magnitude) {
			return (a.magnitude < b.magnitude ? -1 : 1) * a.sign;
		}
		const length = Math.max(a.digits.length, b.digits.length);
		const left = a.digits.padEnd(length, '0');
		const right = b.digits.padEnd(length, '0');
		return (left < right ? -1 : left > right ? 1 : 0) * a.sign;
	}

	function compareItemTies(a, b) {
		const aid = String(a.id);
		const bid = String(b.id);
		return collator.compare(a.sort_name ?? a.name, b.sort_name ?? b.name)
			|| collator.compare(a.name, b.name)
			|| collator.compare(aid, bid)
			|| (aid < bid ? -1 : aid > bid ? 1 : 0);
	}

	function sortHosts(hosts, sortOrder) {
		if (sortOrder === 3 || sortOrder === 4) {
			const direction = sortOrder === 3 ? 1 : -1;
			const numbers = new Map(hosts.map((host) => [host, host.sort_value != null && host.is_numeric
				? parseNumber(String(host.sort_value)) : null]));
			return hosts.sort((a, b) => {
				const missingA = a.sort_value == null;
				const missingB = b.sort_value == null;
				if (missingA !== missingB) {
					return missingA ? 1 : -1;
				}
				const numberA = numbers.get(a);
				const numberB = numbers.get(b);
				if (!missingA) {
					if (Boolean(numberA) !== Boolean(numberB)) {
						return numberA ? -1 : 1;
					}
					const comparison = numberA
						? compareNumbers(numberA, numberB)
						: collator.compare(String(a.sort_value), String(b.sort_value));
					if (comparison) {
						return direction * comparison;
					}
				}
				return compareItemTies(a, b);
			});
		}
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

	function groupProblemFilter(path, problemTags = [], evaltype = 0) {
		if (!path.length || path.some(({value}) => value === '' || value === '(Unspecified)')) {
			return {reason: 'unspecified'};
		}
		const groupTags = path.map(({tag, value}) => ({tag, value, operator: 1}));
		let tags = problemTags.map(({tag = '', value = '', operator = 0}) => ({
			tag, value, operator: Number(operator)
		})).filter(({tag, value}) => tag !== '' || value !== '');
		const implies = (group, filter) => group.tag === filter.tag
			&& (filter.operator === 4 || (filter.operator === 0 && filter.value === '')
				|| (filter.operator === 1 && group.value === filter.value));

		if (Number(evaltype) === 2 && new Set(tags.map(({tag}) => tag)).size > 1) {
			if (!groupTags.some((group) => tags.some((filter) => implies(group, filter)))) {
				return {reason: 'logic'};
			}
			tags = [];
		}
		else if (![0, 2].includes(Number(evaltype))) {
			return {reason: 'logic'};
		}

		for (const group of groupTags) {
			const sameName = tags.filter(({tag}) => tag === group.tag);
			// Native And/Or ORs same-name predicates; appending an equality can widen that clause.
			if (sameName.length && !sameName.some((filter) => implies(group, filter))) {
				return {reason: 'overlap'};
			}
			tags = tags.filter(({tag}) => tag !== group.tag);
		}

		return {tags: [...tags, ...groupTags], evaltype: 0};
	}

	const model = {
		normalizeTagKeys,
		buildTree,
		countIndicators,
		highestSeverity,
		limitTree,
		countUniqueHosts,
		groupProblemFilter
	};

	if (typeof module !== 'undefined' && module.exports) {
		module.exports = model;
	}

	global.ZabbixStatusGridModel = model;
})(typeof window === 'undefined' ? globalThis : window);
