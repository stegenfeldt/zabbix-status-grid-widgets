<?php

namespace Modules\ZabbixStatusGrid\Includes;

use CSettingsHelper;
use Zabbix\Widgets\CWidgetForm;
use Zabbix\Widgets\Fields\CWidgetFieldCheckBox;
use Zabbix\Widgets\Fields\CWidgetFieldColor;
use Zabbix\Widgets\Fields\CWidgetFieldIntegerBox;
use Zabbix\Widgets\Fields\CWidgetFieldMultiSelectGroup;
use Zabbix\Widgets\Fields\CWidgetFieldRadioButtonList;
use Zabbix\Widgets\Fields\CWidgetFieldSelect;
use Zabbix\Widgets\Fields\CWidgetFieldTags;
use Zabbix\Widgets\Fields\CWidgetFieldTextArea;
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
				(new CWidgetFieldCheckBox('show_tag_names', _('Show tag names in group headings')))
					->setDefault(0)
			)
			->addField(
				(new CWidgetFieldRadioButtonList('problem_tags_evaltype', _('Problem tags'), [
					TAG_EVAL_TYPE_AND_OR => _('And/Or'),
					TAG_EVAL_TYPE_OR => _('Or')
				]))->setDefault(TAG_EVAL_TYPE_AND_OR)
			)
			->addField(
				new CWidgetFieldTags('problem_tags')
			)
			->addField((new CWidgetFieldRadioButtonList('maintenance', _('Hosts in maintenance'), [
				0 => _('Hide'), 1 => _('Dim'), 2 => _('Show')
			]))->setDefault(0))
			->addField((new CWidgetFieldCheckBox('include_suppressed', _('Include manually suppressed problems')))
				->setDefault(0))
			->addField(
				(new CWidgetFieldCheckBox('show_unspecified', _('Show hosts with missing tags')))
					->setDefault(0)
			)
			->addField(
				(new CWidgetFieldCheckBox('duplicate_hosts', _('Show hosts in every matching tag value')))
					->setDefault(0)
			)
			->addField((new CWidgetFieldCheckBox('compact_view', _('Compact view')))->setDefault(0))
			->addField(
				(new CWidgetFieldCheckBox('show_counts', _('Show host counts')))
					->setDefault(0)
			)
			->addField(
				(new CWidgetFieldCheckBox('show_legend', _('Show legend')))
					->setDefault(1)
			)
			->addField(
				(new CWidgetFieldCheckBox('open_problems', _('Open Problems when clicked')))
					->setDefault(1)
			)
			->addField(
				(new CWidgetFieldTextArea('hover_text', _('Hover text')))
					->setDefault('{HOST.NAME}')
			)
			->addField(
				(new CWidgetFieldColor('ok_color', _('OK color')))->allowInherited()->setDefault('9CCC65')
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
				(new CWidgetFieldIntegerBox('size', _('Indicator size'), 4, 128))
					->setDefault(24)
			)
			->addField(
				(new CWidgetFieldIntegerBox('max_hosts', _('Maximum indicators'), 1, 999999))
					->setDefault((int) CSettingsHelper::get(CSettingsHelper::SEARCH_LIMIT))
			)
			->addField(
				(new CWidgetFieldIntegerBox('max_columns', _('Maximum columns'), 1, 8))
					->setDefault(4)
			);
	}
}
