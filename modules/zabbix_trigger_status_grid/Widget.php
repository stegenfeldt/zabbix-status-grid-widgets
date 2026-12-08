<?php

namespace Modules\ZabbixTriggerStatusGrid;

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
			'class.trigger.js' => [
				'No monitored triggers are available.' => _('No monitored triggers are available.'),
				'No triggers match the selected tag keys.' => _('No triggers match the selected tag keys.'),
				'The source trigger list was capped; some triggers are not shown.' =>
					_('The source trigger list was capped; some triggers are not shown.'),
				'Triggers' => _('Triggers'),
				'triggers' => _('triggers')
			]
		];
	}
}
