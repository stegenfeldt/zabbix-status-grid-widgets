<?php

namespace Modules\ZabbixStatusGrid;

use Zabbix\Core\CWidget;

class Widget extends CWidget {

	public function getTranslationStrings(): array {
		return [
			'class.widget.js' => [
				'No hosts match the selected tag keys.' => _('No hosts match the selected tag keys.'),
				'No monitored hosts are available.' => _('No monitored hosts are available.'),
				'Showing %1$s of %2$s indicators.' => _('Showing %1$s of %2$s indicators.'),
				'The source host list was capped; some hosts are not shown.' =>
					_('The source host list was capped; some hosts are not shown.'),
				'The display cap was reached; some indicators are not shown.' =>
					_('The display cap was reached; some indicators are not shown.'),
				'Unspecified' => _('Unspecified'),
				'(Unspecified)' => _('(Unspecified)'),
				'Hosts' => _('Hosts'),
				'hosts' => _('hosts'),
				'Not classified' => _('Not classified'),
				'Information' => _('Information'),
				'Warning' => _('Warning'),
				'Average' => _('Average'),
				'High' => _('High'),
				'Disaster' => _('Disaster'),
				'OK / No alerts' => _('OK / No alerts')
			]
		];
	}
}
