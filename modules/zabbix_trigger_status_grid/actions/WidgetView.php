<?php

namespace Modules\ZabbixTriggerStatusGrid\Actions;

use API;
use CControllerDashboardWidgetView;
use CControllerResponseData;
use CMacrosResolverHelper;
use CRoleHelper;
use CSettingsHelper;

class WidgetView extends CControllerDashboardWidgetView {
	protected function doAction(): void {
		$fields = $this->fields_values;
		$limit = max(1, min(999999, (int) ($fields['max_hosts']
			?? CSettingsHelper::get(CSettingsHelper::SEARCH_LIMIT))));
		$settings = [
			'tag_keys' => (string) ($fields['tag_keys'] ?? ''),
			'show_tag_names' => !empty($fields['show_tag_names']),
			'problem_tags' => array_values($fields['problem_tags'] ?? []),
			'problem_tags_evaltype' => (int) ($fields['problem_tags_evaltype'] ?? TAG_EVAL_TYPE_AND_OR),
			'problem_view_show' => TRIGGERS_OPTION_IN_PROBLEM,
			'show_unspecified' => !empty($fields['show_unspecified']),
			'duplicate_hosts' => !empty($fields['duplicate_hosts']),
			'show_counts' => !empty($fields['show_counts']),
			'show_legend' => !array_key_exists('show_legend', $fields) || !empty($fields['show_legend']),
			'open_problems' => !array_key_exists('open_problems', $fields) || !empty($fields['open_problems']),
			'ok_color' => (string) ($fields['ok_color'] ?? ''),
			'patterns' => !array_key_exists('patterns', $fields) || !empty($fields['patterns']),
			'shape' => (int) ($fields['shape'] ?? 0),
			'size' => max(4, min(128, (int) ($fields['size'] ?? 14))),
			'max_hosts' => $limit,
			'max_columns' => max(1, min(8, (int) ($fields['max_columns'] ?? 4))),
			'can_open_problems' => $this->checkAccess(CRoleHelper::UI_MONITORING_PROBLEMS)
		];

		$params = [
			'output' => ['triggerid', 'description', 'expression'],
			'monitored' => true,
			'expandDescription' => true,
			'selectTags' => ['tag', 'value'],
			'selectHosts' => ['hostid', 'name'],
			'evaltype' => (int) ($fields['trigger_tags_evaltype'] ?? TAG_EVAL_TYPE_AND_OR),
			'tags' => ($fields['trigger_tags'] ?? []) ?: null,
			'sortfield' => 'triggerid',
			'limit' => $limit + 1,
			'preservekeys' => true
		];
		if (!empty($fields['groupids'])) {
			$params['groupids'] = getSubGroups($fields['groupids']);
		}

		$triggers = API::Trigger()->get($params);
		$source_truncated = count($triggers) > $limit;
		if ($source_truncated) {
			$triggers = array_slice($triggers, 0, $limit, true);
		}

		$problems = [];
		$active_problems = $triggers ? API::Problem()->get([
			'output' => ['objectid', 'name', 'severity'],
			'objectids' => array_keys($triggers),
			'evaltype' => $settings['problem_tags_evaltype'],
			'tags' => $settings['problem_tags'] ?: null
		]) : [];
		foreach ($active_problems as $problem) {
			$id = (string) $problem['objectid'];
			$severity = (int) $problem['severity'];
			$name = (string) $problem['name'];
			$previous = $problems[$id] ?? null;
			if ($previous === null || $severity > $previous['severity']
					|| ($severity === $previous['severity'] && strcmp($name, $previous['description']) < 0)) {
				$problems[$id] = ['severity' => $severity, 'description' => $name];
			}
		}

		$hover_template = (string) ($fields['hover_text'] ?? '{HOST.NAME}: {TRIGGER.NAME}');
		foreach ($triggers as &$trigger) {
			$trigger['hover_text'] = str_replace('{TRIGGER.NAME}', $trigger['description'], $hover_template);
		}
		unset($trigger);
		if ($triggers) {
			$triggers = CMacrosResolverHelper::resolveTriggerDescriptions($triggers, ['sources' => ['hover_text']]);
		}

		$items = [];
		foreach ($triggers as $trigger) {
			$id = (string) $trigger['triggerid'];
			$hostids = array_map('strval', array_column($trigger['hosts'], 'hostid'));
			sort($hostids, SORT_STRING);
			$hostnames = array_column($trigger['hosts'], 'name');
			$problem = $problems[$id] ?? null;
			$items[] = [
				'id' => $id,
				'name' => implode(', ', $hostnames).': '.$trigger['description'],
				'hover_text' => $trigger['hover_text'],
				'hostids' => $hostids,
				'tags' => $trigger['tags'],
				'severity' => $problem['severity'] ?? null,
				'problem' => $problem['description'] ?? ''
			];
		}

		$this->setResponse(new CControllerResponseData([
			'name' => $this->getInput('name', $this->widget->getName()),
			'hosts' => $items,
			'settings' => $settings,
			'source_truncated' => $source_truncated,
			'user' => ['debug_mode' => $this->getDebugMode()]
		]));
	}
}
