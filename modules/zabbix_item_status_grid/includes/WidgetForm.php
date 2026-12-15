<?php

namespace Modules\ZabbixItemStatusGrid\Includes;

use CSettingsHelper;
use Zabbix\Widgets\CWidgetForm;
use Zabbix\Widgets\Fields\CWidgetFieldCheckBox;
use Zabbix\Widgets\Fields\CWidgetFieldColor;
use Zabbix\Widgets\Fields\CWidgetFieldIntegerBox;
use Zabbix\Widgets\Fields\CWidgetFieldMultiSelectGroup;
use Zabbix\Widgets\Fields\CWidgetFieldPatternSelectHost;
use Zabbix\Widgets\Fields\CWidgetFieldRadioButtonList;
use Zabbix\Widgets\Fields\CWidgetFieldSelect;
use Zabbix\Widgets\Fields\CWidgetFieldTags;
use Zabbix\Widgets\Fields\CWidgetFieldTextArea;
use Zabbix\Widgets\Fields\CWidgetFieldTextBox;
use Zabbix\Widgets\Fields\CWidgetFieldThresholds;

class WidgetForm extends CWidgetForm {
	public const MODE_PROBLEMS = 0;
	public const MODE_THRESHOLDS = 1;
	public const CLICK_PROBLEMS = 0;
	public const CLICK_HISTORY = 1;
	public const CLICK_SELECT = 2;
	public const SORT_STATUS = 0;
	public const SORT_NAME_ASC = 1;
	public const SORT_NAME_DESC = 2;
	public const SORT_VALUE_ASC = 3;
	public const SORT_VALUE_DESC = 4;

	protected function normalizeValues(array $values): array {
		if (!array_key_exists('click_action', $values)) {
			$values['click_action'] = array_key_exists('open_problems', $values) && !$values['open_problems']
				? self::CLICK_SELECT
				: ((int) ($values['mode'] ?? self::MODE_PROBLEMS) === self::MODE_THRESHOLDS
					? self::CLICK_HISTORY : self::CLICK_PROBLEMS);
		}

		return $values;
	}

	public function addFields(): self {
		return $this
			->addField(new CWidgetFieldMultiSelectGroup('groupids', _('Host groups')))
			->addField(new CWidgetFieldPatternSelectHost('hosts', _('Host patterns')))
			->addField((new CWidgetFieldRadioButtonList('host_tags_evaltype', _('Host tags'), [
				TAG_EVAL_TYPE_AND_OR => _('And/Or'), TAG_EVAL_TYPE_OR => _('Or')
			]))->setDefault(TAG_EVAL_TYPE_AND_OR))
			->addField(new CWidgetFieldTags('host_tags'))
			->addField(new CWidgetFieldTextBox('item_name', _('Item name pattern')))
			->addField((new CWidgetFieldRadioButtonList('item_tags_evaltype', _('Item tags'), [
				TAG_EVAL_TYPE_AND_OR => _('And/Or'), TAG_EVAL_TYPE_OR => _('Or')
			]))->setDefault(TAG_EVAL_TYPE_AND_OR))
			->addField(new CWidgetFieldTags('item_tags'))
			->addField((new CWidgetFieldCheckBox('hide_no_data', _('Hide items without recent data')))->setDefault(0))
			->addField(new CWidgetFieldTextBox('tag_keys', _('Item tag keys (in layer order)')))
			->addField((new CWidgetFieldCheckBox('include_inherited_tags',
				_('Include host and template tags in grouping')))->setDefault(1))
			->addField((new CWidgetFieldCheckBox('show_tag_names', _('Show tag names in group headings')))->setDefault(0))
			->addField((new CWidgetFieldRadioButtonList('mode', _('Color by'), [
				self::MODE_PROBLEMS => _('Related problems'), self::MODE_THRESHOLDS => _('Value thresholds')
			]))->setDefault(self::MODE_PROBLEMS))
			->addField((new CWidgetFieldRadioButtonList('trigger_tags_evaltype', _('Related trigger tags'), [
				TAG_EVAL_TYPE_AND_OR => _('And/Or'), TAG_EVAL_TYPE_OR => _('Or')
			]))->setDefault(TAG_EVAL_TYPE_AND_OR))
			->addField(new CWidgetFieldTags('trigger_tags'))
			->addField((new CWidgetFieldRadioButtonList('problem_tags_evaltype', _('Problem tags'), [
				TAG_EVAL_TYPE_AND_OR => _('And/Or'), TAG_EVAL_TYPE_OR => _('Or')
			]))->setDefault(TAG_EVAL_TYPE_AND_OR))
			->addField(new CWidgetFieldTags('problem_tags'))
			->addField((new CWidgetFieldRadioButtonList('maintenance', _('Items in maintenance'), [
				0 => _('Hide'), 1 => _('Dim'), 2 => _('Show')
			]))->setDefault(0))
			->addField((new CWidgetFieldCheckBox('include_suppressed', _('Include manually suppressed problems')))
				->setDefault(0))
			->addField(new CWidgetFieldThresholds('thresholds', _('Value thresholds')))
			->addField((new CWidgetFieldCheckBox('interpolation', _('Color interpolation')))->setDefault(0))
			->addField((new CWidgetFieldCheckBox('show_unspecified', _('Show items with missing tags')))->setDefault(0))
			->addField((new CWidgetFieldCheckBox('duplicate_hosts', _('Show items in every matching tag value')))->setDefault(0))
			->addField((new CWidgetFieldRadioButtonList('sort_order', _('Sort indicators'), [
				self::SORT_STATUS => _('Status (highest first)'),
				self::SORT_NAME_ASC => _('Item name (ascending)'),
				self::SORT_NAME_DESC => _('Item name (descending)'),
				self::SORT_VALUE_ASC => _('Value (ascending)'),
				self::SORT_VALUE_DESC => _('Value (descending)')
			]))->setDefault(self::SORT_STATUS))
			->addField((new CWidgetFieldCheckBox('compact_view', _('Compact view')))->setDefault(0))
			->addField((new CWidgetFieldCheckBox('show_counts', _('Show item counts')))->setDefault(0))
			->addField((new CWidgetFieldCheckBox('show_legend', _('Show legend')))->setDefault(1))
			->addField(new CWidgetFieldRadioButtonList('click_action', _('On click'), [
				self::CLICK_PROBLEMS => _('Problems'),
				self::CLICK_HISTORY => _('History'),
				self::CLICK_SELECT => _('Select only')
			]))
			->addField((new CWidgetFieldTextArea('hover_text', _('Hover text')))->setDefault('{HOST.NAME}: {ITEM.NAME}'))
			->addField((new CWidgetFieldColor('ok_color', _('OK / base color')))->allowInherited()->setDefault('9CCC65'))
			->addField((new CWidgetFieldCheckBox('patterns', _('Use pattern overlays')))->setDefault(1))
			->addField((new CWidgetFieldSelect('shape', _('Indicator shape'), [
				0 => _('Square'), 1 => _('Circle')
			]))->setDefault(0))
			->addField((new CWidgetFieldIntegerBox('size', _('Indicator size'), 4, 128))->setDefault(24))
			->addField((new CWidgetFieldIntegerBox('max_hosts', _('Maximum indicators'), 1, 999999))
				->setDefault((int) CSettingsHelper::get(CSettingsHelper::SEARCH_LIMIT)))
			->addField((new CWidgetFieldIntegerBox('max_columns', _('Maximum columns'), 1, 8))->setDefault(4));
	}
}
