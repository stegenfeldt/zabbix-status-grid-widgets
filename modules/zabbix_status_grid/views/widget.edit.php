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
	->addField(new CWidgetFieldCheckBoxView($data['fields']['show_unspecified']))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['duplicate_hosts']))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['show_counts']))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['open_problems']))
	->addField(new CWidgetFieldCheckBoxView($data['fields']['patterns']))
	->addField(new CWidgetFieldSelectView($data['fields']['shape']))
	->addField(new CWidgetFieldIntegerBoxView($data['fields']['size']))
	->addField(new CWidgetFieldIntegerBoxView($data['fields']['max_hosts']))
	->addField(new CWidgetFieldIntegerBoxView($data['fields']['max_columns']))
	->show();
