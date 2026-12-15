class CWidgetZabbixItemStatusGrid extends CWidgetZabbixStatusGrid {
	_render(response) {
		this._itemsById = new Map((response.hosts ?? []).map((item) => [item.id, item]));
		super._render(response);
	}

	_labels() {
		return {
			empty: t('No monitored items are available.'),
			noMatch: t('No items match the selected tag keys.'),
			sourceCapped: t('The source item list was capped; some items are not shown.'),
			root: t('Items'),
			count: t('items')
		};
	}

	_renderIndicator(item, settings) {
		const indicator = super._renderIndicator(item, settings);
		indicator.dataset.itemid = item.id;
		return indicator;
	}

	_indicatorStatus(item, settings) {
		if (item.status === 'problem') {
			const status = super._indicatorStatus(item, settings);
			status.description += `. ${item.details}`;
			return status;
		}
		if (item.status === 'unknown') {
			return {className: 'sg-severity-unknown', value: 'unknown', label: t('Unknown'),
				description: ` - ${item.details}`, pattern: false};
		}
		if (settings.mode === 1) {
			const label = item.status === 'threshold'
				? t('At or above %1$s').replace('%1$s', item.threshold_label)
				: (settings.thresholds.length ? t('Below first threshold') : t('Base color'));
			return {className: 'sg-severity-ok', value: 'threshold', label,
				description: ` - ${item.details}`, color: item.color, pattern: false};
		}
		const status = super._indicatorStatus(item, settings);
		status.description = ` - ${item.details}`;
		return status;
	}

	_groupStatus(node, settings) {
		let best = null;
		const visit = (group) => {
			for (const item of group.hosts) {
				if (!item.dimmed && (best === null || item.rank > best.rank)) {
					best = item;
				}
			}
			for (const child of group.children) {
				visit(child);
			}
		};
		visit(node);
		return best === null ? super._groupStatus(node, settings) : this._indicatorStatus(best, settings);
	}

	_renderLegend(settings) {
		const legend = settings.mode === 1 ? document.createElement('div') : super._renderLegend(settings);
		legend.className = 'sg-legend';
		const add = (label, className, color = null) => {
			const entry = document.createElement('span');
			entry.className = 'sg-legend-item';
			const swatch = document.createElement('span');
			swatch.className = `sg-swatch ${className}`;
			if (color !== null) {
				swatch.style.backgroundColor = color;
			}
			entry.append(swatch, document.createTextNode(label));
			legend.appendChild(entry);
		};
		if (settings.mode === 1) {
			add(settings.thresholds.length ? t('Below first threshold') : t('Base color'), 'sg-severity-ok');
			for (const threshold of settings.thresholds) {
				add(t('At or above %1$s').replace('%1$s', threshold.threshold), 'sg-severity-ok', `#${threshold.color}`);
			}
		}
		add(t('Unknown'), 'sg-severity-unknown');
		return legend;
	}

	_canOpenGroupProblems(settings) {
		return settings.can_open_problems && settings.click_action !== 1 && settings.click_action !== 2;
	}

	_groupNavigation(node, settings, path) {
		return settings.click_action === 1
			? {url: this._navigationUrl([...ZabbixStatusGridModel.countUniqueHosts(node)], settings)}
			: super._groupNavigation(node, settings, path);
	}

	_navigationUrl(itemids, settings) {
		if (settings.click_action === 2) {
			return null;
		}
		if (settings.click_action === 1) {
			if (!settings.can_open_history) {
				return null;
			}
			const url = new URL('history.php', window.location.href);
			const numeric = itemids.length > 0
				&& itemids.every((itemid) => this._itemsById?.get(itemid)?.is_numeric === true);
			url.searchParams.set('action', numeric ? 'showgraph' : 'showvalues');
			for (const itemid of itemids) {
				url.searchParams.append('itemids[]', itemid);
			}
			return url.toString();
		}
		if (!settings.can_open_problems) {
			return null;
		}
		const triggers = new Set();
		for (const itemid of itemids) {
			for (const triggerid of this._itemsById?.get(itemid)?.triggerids ?? []) {
				triggers.add(triggerid);
			}
		}
		if (triggers.size === 0) {
			return null;
		}
		const url = new URL(super._problemsUrl([], settings));
		for (const triggerid of triggers) {
			url.searchParams.append('triggerids[]', triggerid);
		}
		return url.toString();
	}

	_broadcastHost(itemid) {
		const item = this._itemsById?.get(itemid);
		const hostids = item?.hostids ?? [];
		const itemids = item ? [item.id] : [];
		this.broadcast({
			[CWidgetsData.DATA_TYPE_HOST_ID]: hostids.slice(0, 1),
			[CWidgetsData.DATA_TYPE_HOST_IDS]: hostids,
			[CWidgetsData.DATA_TYPE_ITEM_ID]: itemids,
			[CWidgetsData.DATA_TYPE_ITEM_IDS]: itemids
		});
	}
}
