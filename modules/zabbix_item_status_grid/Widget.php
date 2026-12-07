<?php

namespace Modules\ZabbixItemStatusGrid;

use Zabbix\Core\CWidget;

class Widget extends CWidget {
	public function getTranslationStrings(): array {
		return [
			'class.widget.js' => [
				'Showing %1$s of %2$s indicators.' => _('Showing %1$s of %2$s indicators.'),
				'The display cap was reached; some indicators are not shown.' =>
					_('The display cap was reached; some indicators are not shown.'),
				'(Unspecified)' => _('(Unspecified)'),
				'Not classified' => _('Not classified'),
				'Information' => _('Information'),
				'Warning' => _('Warning'),
				'Average' => _('Average'),
				'High' => _('High'),
				'Disaster' => _('Disaster'),
				'OK / No alerts' => _('OK / No alerts')
			],
			'class.item.v2.js' => [
				'No monitored items are available.' => _('No monitored items are available.'),
				'No items match the selected tag keys.' => _('No items match the selected tag keys.'),
				'The source item list was capped; some items are not shown.' =>
					_('The source item list was capped; some items are not shown.'),
				'Items' => _('Items'),
				'items' => _('items'),
				'Unknown' => _('Unknown'),
				'Below first threshold' => _('Below first threshold'),
				'Base color' => _('Base color'),
				'At or above %1$s' => _('At or above %1$s')
			]
		];
	}
}
