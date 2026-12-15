<?php

$groupids_field = new CWidgetFieldMultiSelectGroupView($data['fields']['groupids']);

(new CWidgetFormView($data))
	->addFieldset(
		(new CWidgetFormFieldsetCollapsibleView(_('Data selection')))
			->setExpanded()
			->addField($groupids_field)
			->addField((new CWidgetFieldPatternSelectHostView($data['fields']['hosts']))
				->setFilterPreselect([
						'id' => $groupids_field->getId(),
						'accept' => CMultiSelect::FILTER_PRESELECT_ACCEPT_ID,
						'submit_as' => 'groupid'
					]))
			->addField(new CWidgetFieldRadioButtonListView($data['fields']['host_tags_evaltype']))
			->addField(new CWidgetFieldTagsView($data['fields']['host_tags']))
			->addField((new CWidgetFieldTextBoxView($data['fields']['item_name']))
				->setFieldHint(makeHelpIcon(_('Matches the entire resolved item name, case-insensitively. Use * for any characters.'))))
			->addField(new CWidgetFieldRadioButtonListView($data['fields']['item_tags_evaltype']))
			->addField(new CWidgetFieldTagsView($data['fields']['item_tags']))
			->addField((new CWidgetFieldCheckBoxView($data['fields']['hide_no_data']))
				->setFieldHint(makeHelpIcon(_('Hides items without a value in Zabbix\'s history period, even if they have related problems.'))))
	)
	->addFieldset(
		(new CWidgetFormFieldsetCollapsibleView(_('Status and colors')))
			->setExpanded()
			->addField(new CWidgetFieldRadioButtonListView($data['fields']['mode']))
			->addField(new CWidgetFieldThresholdsView($data['fields']['thresholds']))
			->addField(new CWidgetFieldCheckBoxView($data['fields']['interpolation']))
			->addField(new CWidgetFieldRadioButtonListView($data['fields']['trigger_tags_evaltype']))
			->addField(new CWidgetFieldTagsView($data['fields']['trigger_tags']))
			->addField(new CWidgetFieldRadioButtonListView($data['fields']['problem_tags_evaltype']))
			->addField(new CWidgetFieldTagsView($data['fields']['problem_tags']))
			->addField((new CWidgetFieldRadioButtonListView($data['fields']['maintenance']))
				->setFieldHint(makeHelpIcon(_('Maintenance controls indicator visibility and takes precedence when a problem is suppressed both manually and by maintenance. Dimmed indicators count but do not affect group severity.'))))
			->addField(new CWidgetFieldCheckBoxView($data['fields']['include_suppressed']))
			->addField(new CWidgetFieldColorView($data['fields']['ok_color']))
	)
	->addFieldset(
		(new CWidgetFormFieldsetCollapsibleView(_('Grouping and sorting')))
			->setExpanded()
			->addField(new CWidgetFieldTextBoxView($data['fields']['tag_keys']))
			->addField(new CWidgetFieldCheckBoxView($data['fields']['include_inherited_tags']))
			->addField(new CWidgetFieldCheckBoxView($data['fields']['show_tag_names']))
			->addField(new CWidgetFieldCheckBoxView($data['fields']['show_unspecified']))
			->addField(new CWidgetFieldCheckBoxView($data['fields']['duplicate_hosts']))
			->addField((new CWidgetFieldSelectView($data['fields']['sort_order']))
				->setFieldHint(makeHelpIcon(_('Sorts indicators within each group. Value sorting uses the latest raw value: numeric items come before text, and items without recent data come last. Source and display caps may exclude matching items.'))))
	)
	->addFieldset(
		(new CWidgetFormFieldsetCollapsibleView(_('Display')))
			->setExpanded()
			->addField((new CWidgetFieldCheckBoxView($data['fields']['compact_view']))
				->setFieldHint(makeHelpIcon(_('Combines indicators into one grid and hides group cards and their status markers. Best for a single group.'))))
			->addField(new CWidgetFieldCheckBoxView($data['fields']['show_counts']))
			->addField(new CWidgetFieldCheckBoxView($data['fields']['show_legend']))
			->addField(new CWidgetFieldCheckBoxView($data['fields']['patterns']))
			->addField(new CWidgetFieldSelectView($data['fields']['shape']))
			->addField(new CWidgetFieldIntegerBoxView($data['fields']['size']))
			->addField(new CWidgetFieldIntegerBoxView($data['fields']['max_columns']))
	)
	->addFieldset(
		(new CWidgetFormFieldsetCollapsibleView(_('Interaction and limits')))
			->setExpanded()
			->addField(new CWidgetFieldRadioButtonListView($data['fields']['click_action']))
			->addField((new CWidgetFieldTextAreaView($data['fields']['hover_text']))
				->setFieldHint(makeHelpIcon(_('Supports item-based widget macros and macro functions.')))
				->setAdaptiveWidth(ZBX_TEXTAREA_STANDARD_WIDTH))
			->addField(new CWidgetFieldIntegerBoxView($data['fields']['max_hosts']))
	)
	->addJavaScript('colorPalette.setThemeColors('.
		json_encode(\Widgets\Item\Widget::DEFAULT_COLOR_PALETTE, JSON_THROW_ON_ERROR).');')
	->show();
