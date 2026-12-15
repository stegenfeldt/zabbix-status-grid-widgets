var CWidgetZabbixStatusGrid = globalThis.CWidgetZabbixStatusGrid || class CWidgetZabbixStatusGrid extends CWidget {
	onInitialize() {
		super.onInitialize();
		this._lastResponse = null;
		this._selectedHostId = null;
		this._indicatorPreview = null;
	}

	setContents(response) {
		this._hideIndicatorPreview();
		super.setContents(response);
		this._lastResponse = response;
		this._render(response);
	}

	onResize() {
		super.onResize();
		if (this._lastResponse !== null) {
			this._render(this._lastResponse);
		}
	}

	onReferredUpdate() {
		if (this._lastResponse !== null && this._selectedHostId === null) {
			this._render(this._lastResponse);
		}
	}

	onDeactivate() {
		this._hideIndicatorPreview();
		super.onDeactivate();
	}

	onDestroy() {
		this._hideIndicatorPreview();
		super.onDestroy();
	}

	onClearContents() {
		this._hideIndicatorPreview();
		super.onClearContents();
	}

	_render(response) {
		this._hideIndicatorPreview();
		const root = this._body.querySelector('.sg-root');
		if (!root) {
			return;
		}

		const settings = response.settings ?? {};
		const hosts = response.hosts ?? [];
		const model = ZabbixStatusGridModel;
		const tree = model.buildTree(hosts, settings.tag_keys ?? '', {
			showUnspecified: settings.show_unspecified,
			duplicateHosts: settings.duplicate_hosts,
			sortOrder: settings.sort_order
		});
		const limited = model.limitTree(tree, settings.max_hosts ?? 2000);
		const visibleHosts = model.countUniqueHosts(limited.tree);
		if (this._selectedHostId !== null && !visibleHosts.has(this._selectedHostId)) {
			this._selectedHostId = null;
			this._broadcastHost(null);
		}
		if (this._selectedHostId === null && this.isReferred() && visibleHosts.size > 0) {
			this._selectedHostId = visibleHosts.values().next().value;
			this._broadcastHost(this._selectedHostId);
		}
		const content = document.createElement('div');
		content.className = 'sg-content';
		if (settings.ok_color) {
			content.style.setProperty('--sg-color-ok', `#${settings.ok_color}`);
		}
		const maxColumns = Math.max(1, Math.min(
			8, Math.floor(Number(settings.max_columns) || 4), limited.tree.children.length || 1
		));
		content.style.setProperty('--sg-max-columns', String(maxColumns));

		if (response.source_truncated) {
			const warning = document.createElement('div');
			warning.className = 'sg-warning';
			warning.textContent = this._labels().sourceCapped;
			content.appendChild(warning);
		}

		if (hosts.length === 0) {
			content.appendChild(this._message(this._labels().empty));
		}
		else if (limited.displayed === 0) {
			content.appendChild(this._message(this._labels().noMatch));
		}
		else {
			if (settings.show_legend !== false) {
				content.appendChild(this._renderLegend(settings));
			}
			if (settings.compact_view) {
				const indicators = [];
				const collect = (node) => {
					for (const host of node.hosts) {
						indicators.push(host);
					}
					for (const child of node.children) {
						collect(child);
					}
				};
				collect(limited.tree);
				const list = this._renderHostList(indicators, settings);
				list.classList.add('sg-compact-list');
				content.appendChild(list);
			}
			else {
				content.appendChild(this._renderNode(limited.tree, settings, true));
			}

			if (limited.truncated) {
				const warning = document.createElement('div');
				warning.className = 'sg-warning';
				warning.textContent = t('The display cap was reached; some indicators are not shown.');
				content.appendChild(warning);
			}
		}

		const summary = document.createElement('div');
		summary.className = 'sg-summary';
		summary.textContent = t('Showing %1$s of %2$s indicators.')
			.replace('%1$s', String(limited.displayed))
			.replace('%2$s', String(limited.total));
		if (!settings.compact_view && limited.tree.children.length && this._canOpenGroupProblems(settings)) {
			const notice = document.createElement('span');
			notice.className = 'sg-navigation-notice';
			notice.setAttribute('role', 'note');
			notice.tabIndex = 0;
			notice.textContent = t('Group links approximate event-tag matches.');
			notice.title = t('Group links use event tags, not displayed indicators. Other source filters, grouping rules and limits are not applied. Unavailable links explain why on focus or hover.');
			summary.append(document.createTextNode(' '), notice);
		}
		content.appendChild(summary);

		root.replaceChildren(content);
	}

	_message(text) {
		const message = document.createElement('div');
		message.className = 'sg-empty';
		message.textContent = text;
		return message;
	}

	_labels() {
		return {
			empty: t('No monitored hosts are available.'),
			noMatch: t('No hosts match the selected tag keys.'),
			sourceCapped: t('The source host list was capped; some hosts are not shown.'),
			root: t('Hosts'),
			count: t('hosts')
		};
	}

	_renderLegend(settings) {
		const legend = document.createElement('div');
		legend.className = 'sg-legend';

		for (const severity of [5, 4, 3, 2, 1, 0, null]) {
			const item = document.createElement('span');
			item.className = 'sg-legend-item';
			const swatch = document.createElement('span');
			swatch.className = `sg-swatch ${severity === null ? 'sg-severity-ok' : `sg-severity-${severity}`}`;
			const label = severity === null ? t('OK / No alerts') : this._severityLabel(severity, settings);
			item.append(swatch, document.createTextNode(label));
			legend.appendChild(item);
		}

		return legend;
	}

	_renderNode(node, settings, isRoot = false, ancestors = []) {
		const path = isRoot ? ancestors : [...ancestors, {tag: node.key, value: node.label}];
		const section = document.createElement('section');
		section.className = isRoot ? 'sg-group sg-root-group' : 'sg-group';
		if (!isRoot) {
			section.dataset.level = String(node.level);
		}

		const heading = document.createElement('div');
		heading.className = 'sg-group-heading';
		const label = isRoot
			? (node.children.length === 0 ? this._labels().root : '')
			: (node.label === '(Unspecified)' ? t('(Unspecified)') : node.label);

		if (label !== '') {
			const status = document.createElement('span');
			const groupStatus = this._groupStatus(node, settings);
			status.className = `sg-group-severity ${groupStatus.className}`;
			status.dataset.severity = groupStatus.value;
			status.title = groupStatus.label;
			status.setAttribute('aria-label', status.title);
			if (groupStatus.color) {
				status.style.backgroundColor = groupStatus.color;
			}
			if (groupStatus.pattern) {
				status.classList.add('sg-pattern');
			}
			heading.appendChild(status);

			const {url = null, reason} = isRoot ? {} : this._groupNavigation(node, settings, path);
			const canNavigate = url !== null;
			const labelElement = document.createElement(canNavigate ? 'a' : 'span');
			labelElement.className = 'sg-group-label';
			labelElement.textContent = !isRoot && settings.show_tag_names
				? `${node.key}: ${label}`
				: label;
			if (reason) {
				labelElement.title = reason;
				if (!canNavigate) {
					labelElement.setAttribute('role', 'link');
					labelElement.setAttribute('aria-disabled', 'true');
					labelElement.tabIndex = 0;
				}
			}
			if (canNavigate) {
				labelElement.classList.add('sg-group-link');
				labelElement.href = url;
				labelElement.target = '_blank';
				labelElement.rel = 'noopener noreferrer';
				section.classList.add('sg-group-clickable');
				section.addEventListener('click', (event) => {
					if (event.target.closest('.sg-group') === section && !event.target.closest('a, button')) {
						labelElement.click();
					}
				});
			}
			heading.appendChild(labelElement);
		}

		if (settings.show_counts) {
			const count = this._countHosts(node);
			const countLabel = document.createElement('span');
			countLabel.className = 'sg-count';
			countLabel.textContent = `${count} ${this._labels().count}`;
			heading.appendChild(countLabel);
		}

		if (heading.childElementCount > 0) {
			section.classList.add('sg-group-has-heading');
			section.appendChild(heading);
		}

		for (const child of node.children) {
			section.appendChild(this._renderNode(child, settings, false, path));
		}

		if (node.hosts.length > 0) {
			section.appendChild(this._renderHostList(node.hosts, settings));
		}

		return section;
	}

	_countHosts(node) {
		return ZabbixStatusGridModel.countUniqueHosts(node).size;
	}

	_groupStatus(node, settings) {
		const severity = ZabbixStatusGridModel.highestSeverity(node);
		return {
			className: severity === null ? 'sg-severity-ok' : `sg-severity-${severity}`,
			value: severity === null ? 'ok' : String(severity),
			label: severity === null ? t('OK / No alerts') : this._severityLabel(severity, settings),
			pattern: settings.patterns && severity !== null
		};
	}

	_indicatorStatus(host, settings) {
		const severity = host.severity === null || host.severity === undefined ? null : Number(host.severity);
		return {
			className: severity === null ? 'sg-severity-ok' : `sg-severity-${severity}`,
			value: severity === null ? 'ok' : String(severity),
			label: severity === null ? t('OK / No alerts') : this._severityLabel(severity, settings),
			description: severity === null ? '' : ` - ${host.problem}`,
			pattern: settings.patterns && severity !== null
		};
	}

	_severityLabel(severity, settings = {}) {
		return settings.severity_names?.[severity] ?? [
			t('Not classified'),
			t('Information'),
			t('Warning'),
			t('Average'),
			t('High'),
			t('Disaster')
		][severity] ?? t('Not classified');
	}

	_renderHostList(hosts, settings) {
		const list = document.createElement('div');
		list.className = 'sg-host-list';
		list.style.setProperty('--sg-size', `${Number(settings.size) || 24}px`);

		if (hosts.length > 80) {
			list.classList.add('sg-host-list-virtual');
			list.addEventListener('scroll', () => this._renderHostWindow(list, hosts, settings), {passive: true});
			requestAnimationFrame(() => {
				if (list.isConnected) {
					this._renderHostWindow(list, hosts, settings);
				}
			});
		}
		else {
			for (const host of hosts) {
				list.appendChild(this._renderIndicator(host, settings));
			}
		}

		return list;
	}

	_renderHostWindow(list, hosts, settings) {
		const size = Number(settings.size) || 24;
		const gap = 4;
		const columns = Math.max(1, Math.floor((list.clientWidth + gap) / (size + gap)));
		const rowHeight = size + gap;
		list.style.setProperty('--sg-virtual-height', `${Math.ceil(hosts.length / columns) * rowHeight - gap}px`);
		if (!list.classList.contains('sg-compact-list')) {
			// The initial height bounds the grid's intrinsic size; then fill its allocated row.
			const group = list.parentElement;
			const groupStyle = getComputedStyle(group);
			const availableHeight = group.getBoundingClientRect().bottom - list.getBoundingClientRect().top
				- parseFloat(groupStyle.paddingBottom) - parseFloat(groupStyle.borderBottomWidth);
			list.style.height = `${Math.max(0, availableHeight)}px`;
		}
		const visibleRows = Math.ceil(list.clientHeight / rowHeight) + 2;
		const firstRow = Math.max(0, Math.floor(list.scrollTop / rowHeight));
		const start = firstRow * columns;
		const end = Math.min(hosts.length, (firstRow + visibleRows) * columns);
		const fragment = document.createDocumentFragment();

		list.style.gridTemplateColumns = `repeat(${columns}, ${size}px)`;

		if (start > 0) {
			const spacer = document.createElement('div');
			spacer.className = 'sg-virtual-spacer';
			spacer.style.height = `${firstRow * rowHeight}px`;
			spacer.style.gridColumn = `1 / span ${columns}`;
			spacer.setAttribute('aria-hidden', 'true');
			fragment.appendChild(spacer);
		}

		for (let index = start; index < end; index++) {
			fragment.appendChild(this._renderIndicator(hosts[index], settings));
		}

		const trailingRows = Math.ceil(hosts.length / columns) - Math.ceil(end / columns);
		if (trailingRows > 0) {
			const spacer = document.createElement('div');
			spacer.className = 'sg-virtual-spacer';
			spacer.style.height = `${trailingRows * rowHeight}px`;
			spacer.style.gridColumn = `1 / span ${columns}`;
			spacer.setAttribute('aria-hidden', 'true');
			fragment.appendChild(spacer);
		}

		list.replaceChildren(fragment);
	}

	_renderIndicator(host, settings) {
		const url = this._navigationUrl([host.id], settings);
		const indicator = document.createElement(url !== null ? 'a' : 'button');
		const status = this._indicatorStatus(host, settings);
		const {label, description} = status;

		indicator.className = `sg-indicator ${status.className}`;
		indicator.dataset.severity = status.value;
		indicator.dataset.hostid = host.id;
		if (status.color) {
			indicator.style.backgroundColor = status.color;
		}
		if (status.pattern) {
			indicator.classList.add('sg-pattern');
		}
		if (host.dimmed) {
			indicator.classList.add('sg-dimmed');
		}
		if (Number(settings.shape) === 1) {
			indicator.classList.add('sg-circle');
		}

		indicator.style.setProperty('--sg-size', `${Number(settings.size) || 24}px`);
		const hoverText = host.hover_text ?? host.name;
		const maintenanceText = host.dimmed ? ` (${t('In maintenance')})` : '';
		const statusText = `${host.name}: ${label}${description}${maintenanceText}`;
		indicator.setAttribute('aria-label', hoverText && hoverText !== host.name
			? `${hoverText}. ${statusText}`
			: statusText);
		indicator.addEventListener('mouseenter', () => this._showIndicatorPreview(indicator, hoverText, label + description + maintenanceText));
		indicator.addEventListener('mouseleave', () => {
			if (document.activeElement !== indicator) {
				this._hideIndicatorPreview();
			}
		});
		indicator.addEventListener('focus', () => this._showIndicatorPreview(indicator, hoverText, label + description + maintenanceText));
		indicator.addEventListener('blur', () => {
			if (!indicator.matches(':hover')) {
				this._hideIndicatorPreview();
			}
		});
		this._updateIndicatorSelection(indicator);
		indicator.addEventListener('click', () => {
			this._selectHost(String(host.id));
		});

		if (url !== null) {
			indicator.href = url;
			indicator.target = '_blank';
			indicator.rel = 'noopener noreferrer';
		}
		else {
			indicator.type = 'button';
		}

		return indicator;
	}

	_showIndicatorPreview(indicator, text, status) {
		this._hideIndicatorPreview();

		const preview = document.createElement('div');
		preview.className = 'overlay-dialogue sg-indicator-preview';
		preview.setAttribute('aria-hidden', 'true');
		const swatch = document.createElement('span');
		swatch.className = 'sg-indicator-preview-swatch';
		const style = getComputedStyle(indicator);
		swatch.style.backgroundColor = style.backgroundColor;
		swatch.style.backgroundImage = style.backgroundImage;
		swatch.style.borderRadius = style.borderRadius;
		const details = document.createElement('div');
		details.className = 'sg-indicator-preview-details';
		const label = document.createElement('div');
		label.className = 'sg-indicator-preview-label';
		label.textContent = text;
		const statusLabel = document.createElement('div');
		statusLabel.className = 'sg-indicator-preview-status';
		statusLabel.textContent = status;
		details.append(label, statusLabel);
		preview.append(swatch, details);
		document.body.appendChild(preview);

		const bounds = indicator.getBoundingClientRect();
		const width = preview.offsetWidth;
		const height = preview.offsetHeight;
		const margin = 4;
		const gap = 8;
		const right = window.innerWidth - margin;
		const bottom = window.innerHeight - margin;
		const regions = [
			{left: margin, top: Math.max(margin, bounds.bottom + gap), right, bottom},
			{left: margin, top: margin, right, bottom: Math.min(bottom, bounds.top - gap)},
			{left: Math.max(margin, bounds.right + gap), top: margin, right, bottom},
			{left: margin, top: margin, right: Math.min(right, bounds.left - gap), bottom}
		].map((region) => ({
			...region,
			width: Math.max(0, region.right - region.left),
			height: Math.max(0, region.bottom - region.top)
		}));
		const region = regions.find((space) => space.width >= width && space.height >= height)
			?? regions.reduce((best, space) =>
				Math.min(space.width, width) * Math.min(space.height, height)
					> Math.min(best.width, width) * Math.min(best.height, height) ? space : best
			);
		preview.style.maxWidth = `${Math.min(360, region.width)}px`;
		preview.style.maxHeight = `${Math.min(240, region.height)}px`;
		const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
		preview.style.left = `${clamp(bounds.left + bounds.width / 2 - preview.offsetWidth / 2,
			region.left, region.right - preview.offsetWidth)}px`;
		preview.style.top = `${clamp(bounds.top + bounds.height / 2 - preview.offsetHeight / 2,
			region.top, region.bottom - preview.offsetHeight)}px`;

		const dismiss = () => this._hideIndicatorPreview();
		const dismissOnEscape = (event) => {
			if (event.key === 'Escape') {
				dismiss();
			}
		};
		document.addEventListener('scroll', dismiss, true);
		window.addEventListener('resize', dismiss);
		document.addEventListener('keydown', dismissOnEscape);
		this._indicatorPreview = {preview, dismiss, dismissOnEscape};
	}

	_hideIndicatorPreview() {
		if (this._indicatorPreview === null) {
			return;
		}

		const {preview, dismiss, dismissOnEscape} = this._indicatorPreview;
		preview.remove();
		document.removeEventListener('scroll', dismiss, true);
		window.removeEventListener('resize', dismiss);
		document.removeEventListener('keydown', dismissOnEscape);
		this._indicatorPreview = null;
	}

	_canOpenGroupProblems(settings) {
		return settings.can_open_problems && settings.open_problems !== false;
	}

	_groupNavigation(node, settings, path) {
		if (!this._canOpenGroupProblems(settings)) {
			return {};
		}
		const filter = ZabbixStatusGridModel.groupProblemFilter(
			path, settings.problem_tags ?? [], settings.problem_tags_evaltype ?? 0
		);
		if (filter.reason) {
			return {reason: {
				unspecified: t('No group link: an Unspecified grouping cannot be represented unambiguously by an event tag.'),
				logic: t('No group link: the configured problem-tag Or expression cannot be combined with all group tags.'),
				overlap: t('No group link: problem tags and group tags with the same name cannot safely be combined.')
			}[filter.reason]};
		}
		const url = new URL(this._problemsUrl([], {
			...settings, problem_tags: filter.tags, problem_tags_evaltype: filter.evaltype
		}));
		for (const groupid of settings.groupids ?? []) {
			url.searchParams.append('groupids[]', groupid);
		}
		if (url.toString().length > 4096) {
			return {reason: t('No group link: the encoded filter URL exceeds 4096 characters.')};
		}
		return {url: url.toString(),
			reason: t('Approximate Problems filter using event tags and configured host groups, not displayed entity IDs. Other source filters, grouping rules and limits are not applied.')};
	}

	_navigationUrl(hostids, settings) {
		return settings.can_open_problems && settings.open_problems !== false
			? this._problemsUrl(hostids, settings)
			: null;
	}

	_problemsUrl(hostids, settings) {
		const url = new URL('zabbix.php', window.location.href);
		url.searchParams.set('action', 'problem.view');
		url.searchParams.set('filter_set', '1');
		url.searchParams.set('show', String(settings.problem_view_show));
		url.searchParams.set('show_suppressed', '1');
		url.searchParams.set('show_symptoms', '1');
		for (const hostid of hostids) {
			url.searchParams.append('hostids[]', hostid);
		}
		url.searchParams.set('evaltype', String(settings.problem_tags_evaltype));
		for (const [index, tag] of (settings.problem_tags ?? []).entries()) {
			for (const field of ['tag', 'operator', 'value']) {
				url.searchParams.set(`tags[${index}][${field}]`, String(tag[field]));
			}
		}
		return url.toString();
	}

	_selectHost(hostid) {
		this._selectedHostId = hostid;
		for (const indicator of this._body.querySelectorAll('.sg-indicator')) {
			this._updateIndicatorSelection(indicator);
		}
		this._broadcastHost(hostid);
	}

	_updateIndicatorSelection(indicator) {
		const selected = indicator.dataset.hostid === this._selectedHostId;
		indicator.classList.toggle('sg-selected', selected);
		if (indicator.tagName === 'BUTTON') {
			indicator.setAttribute('aria-pressed', String(selected));
		}
		else if (selected) {
			indicator.setAttribute('aria-current', 'true');
		}
		else {
			indicator.removeAttribute('aria-current');
		}
	}

	_broadcastHost(hostid) {
		const value = hostid === null ? [] : [hostid];
		this.broadcast({
			[CWidgetsData.DATA_TYPE_HOST_ID]: value,
			[CWidgetsData.DATA_TYPE_HOST_IDS]: value
		});
	}
}
