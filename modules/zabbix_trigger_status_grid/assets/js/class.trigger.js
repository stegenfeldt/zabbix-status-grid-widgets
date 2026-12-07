class CWidgetZabbixTriggerStatusGrid extends CWidgetZabbixStatusGrid {
	_labels() {
		return {
			empty: t('No monitored triggers are available.'),
			noMatch: t('No triggers match the selected tag keys.'),
			sourceCapped: t('The source trigger list was capped; some triggers are not shown.'),
			root: t('Triggers'),
			count: t('triggers')
		};
	}

	_renderIndicator(trigger, settings) {
		const indicator = super._renderIndicator(trigger, settings);
		indicator.dataset.triggerid = trigger.id;
		return indicator;
	}

	_problemsUrl(triggerids, settings) {
		const url = new URL(super._problemsUrl([], settings));
		for (const triggerid of triggerids) {
			url.searchParams.append('triggerids[]', triggerid);
		}
		return url.toString();
	}

	_broadcastHost(triggerid) {
		const trigger = this._lastResponse?.hosts?.find((item) => item.id === triggerid);
		const hostids = trigger?.hostids ?? [];
		this.broadcast({
			[CWidgetsData.DATA_TYPE_HOST_ID]: hostids.slice(0, 1),
			[CWidgetsData.DATA_TYPE_HOST_IDS]: hostids
		});
	}
}
