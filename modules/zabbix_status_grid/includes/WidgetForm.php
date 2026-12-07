<?php

namespace Modules\ZabbixStatusGrid\Includes;

use Zabbix\Widgets\CWidgetForm;
use Zabbix\Widgets\Fields\CWidgetFieldCheckBox;
use Zabbix\Widgets\Fields\CWidgetFieldIntegerBox;
use Zabbix\Widgets\Fields\CWidgetFieldMultiSelectGroup;
use Zabbix\Widgets\Fields\CWidgetFieldSelect;
use Zabbix\Widgets\Fields\CWidgetFieldTextBox;

class WidgetForm extends CWidgetForm {

	public function addFields(): self {
		return $this
			->addField(
				(new CWidgetFieldMultiSelectGroup('groupids', _('Host groups')))
			)
			->addField(
				(new CWidgetFieldTextBox('tag_keys', _('Tag keys (in layer order)')))
					->setDefault('sim-dc,sim-rack,role')
			)
			->addField(
				(new CWidgetFieldCheckBox('show_unspecified', _('Show hosts with missing tags')))
					->setDefault(0)
			)
			->addField(
				(new CWidgetFieldCheckBox('duplicate_hosts', _('Show hosts in every matching tag value')))
					->setDefault(0)
			)
			->addField(
				(new CWidgetFieldCheckBox('show_counts', _('Show host counts')))
					->setDefault(0)
			)
			->addField(
				(new CWidgetFieldCheckBox('patterns', _('Use pattern overlays')))
					->setDefault(1)
			)
			->addField(
				(new CWidgetFieldSelect('shape', _('Indicator shape'), [
					0 => _('Square'),
					1 => _('Circle')
				]))->setDefault(0)
			)
			->addField(
				(new CWidgetFieldIntegerBox('size', _('Indicator size'), 8, 28))
					->setDefault(14)
			)
			->addField(
				(new CWidgetFieldIntegerBox('max_hosts', _('Maximum indicators'), 1, 10000))
					->setDefault(2000)
			)
			->addField(
				(new CWidgetFieldIntegerBox('max_columns', _('Maximum columns'), 1, 8))
					->setDefault(4)
			);
	}
}
