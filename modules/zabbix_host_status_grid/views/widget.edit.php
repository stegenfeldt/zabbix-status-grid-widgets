<?php

/**
 * Status grid widget configuration view.
 *
 * @var CView $this
 * @var array $data
 */

(new CWidgetFormView($data))
	->addField(new CWidgetFieldMultiSelectGroupView($data['fields']['groupids']))
	->addField(new CWidgetFieldTextBoxView($data['fields']['tag_keys']))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['show_tag_names']))
	->addField(new CWidgetFieldRadioButtonListView($data['fields']['problem_tags_evaltype']))
	->addField(new CWidgetFieldTagsView($data['fields']['problem_tags']))
	->addField((new CWidgetFieldRadioButtonListView($data['fields']['maintenance']))
		->setFieldHint(makeHelpIcon(_('Maintenance controls indicator visibility and takes precedence when a problem is suppressed both manually and by maintenance. Dimmed indicators count but do not affect group severity.'))))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['include_suppressed']))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['show_unspecified']))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['duplicate_hosts']))
	->addField((new CWidgetFieldCheckBoxView($data['fields']['compact_view']))
		->setFieldHint(makeHelpIcon(_('Combines indicators into one grid and hides group cards and their status markers. Best for a single group.'))))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['show_counts']))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['show_legend']))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['open_problems']))
	->addFieldset(
		(new CWidgetFormFieldsetCollapsibleView(_('Advanced configuration')))
			->addField(
				(new CWidgetFieldTextAreaView($data['fields']['hover_text']))
					->setFieldHint(makeHelpIcon([
						_('Supported macros:'),
						(new CList([
							'{HOST.ID}, {HOST.NAME}, {HOST.HOST}, {HOST.DESCRIPTION}',
							'{HOST.IP}, {HOST.DNS}, {HOST.CONN}, {HOST.PORT}',
							'{INVENTORY.*}',
							_('User macros'),
							_('Macro functions')
						]))->addClass(ZBX_STYLE_LIST_DASHED)
					]))
					->setAdaptiveWidth(ZBX_TEXTAREA_STANDARD_WIDTH)
			)
			->addField(new CWidgetFieldColorView($data['fields']['ok_color']))
			->addField(new CWidgetFieldCheckBoxView($data['fields']['patterns']))
			->addField(new CWidgetFieldSelectView($data['fields']['shape']))
			->addField(new CWidgetFieldIntegerBoxView($data['fields']['size']))
			->addField(new CWidgetFieldIntegerBoxView($data['fields']['max_hosts']))
			->addField(new CWidgetFieldIntegerBoxView($data['fields']['max_columns']))
	)
	->show();
