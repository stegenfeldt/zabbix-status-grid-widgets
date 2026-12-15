<?php

namespace Modules\ZabbixTriggerStatusGrid\Actions;

use API;
use CControllerDashboardWidgetView;
use CControllerResponseData;
use CMacrosResolverHelper;
use CRoleHelper;
use CSeverityHelper;
use CSettingsHelper;
use Modules\StatusGridShared\StatusGridMaintenance;

require_once __DIR__.'/../includes/StatusGridMaintenance.php';

class WidgetView extends CControllerDashboardWidgetView {
	protected function doAction(): void {
		$fields = $this->fields_values;
		$maintenance = (int) ($fields['maintenance'] ?? StatusGridMaintenance::HIDE);
		$include_suppressed = !empty($fields['include_suppressed']);
		$group_tag_keys = array_fill_keys(array_filter(
			array_map('trim', explode(',', (string) ($fields['tag_keys'] ?? ''))),
			static fn($key) => $key !== ''
		), true);
		$include_inherited_tags = (!array_key_exists('include_inherited_tags', $fields)
			|| !empty($fields['include_inherited_tags'])) && $group_tag_keys;
		$limit = max(1, min(999999, (int) ($fields['max_hosts']
			?? CSettingsHelper::get(CSettingsHelper::SEARCH_LIMIT))));
		$settings = [
			'groupids' => array_values($fields['groupids'] ?? []),
			'tag_keys' => (string) ($fields['tag_keys'] ?? ''),
			'show_tag_names' => !empty($fields['show_tag_names']),
			'problem_tags' => array_values($fields['problem_tags'] ?? []),
			'problem_tags_evaltype' => (int) ($fields['problem_tags_evaltype'] ?? TAG_EVAL_TYPE_AND_OR),
			'severity_names' => array_column(CSeverityHelper::getSeverities(), 'label'),
			'problem_view_show' => TRIGGERS_OPTION_IN_PROBLEM,
			'show_unspecified' => !empty($fields['show_unspecified']),
			'duplicate_hosts' => !empty($fields['duplicate_hosts']),
			'compact_view' => !empty($fields['compact_view']),
			'show_counts' => !empty($fields['show_counts']),
			'show_legend' => !array_key_exists('show_legend', $fields) || !empty($fields['show_legend']),
			'open_problems' => !array_key_exists('open_problems', $fields) || !empty($fields['open_problems']),
			'ok_color' => (string) ($fields['ok_color'] ?? '9CCC65'),
			'patterns' => !array_key_exists('patterns', $fields) || !empty($fields['patterns']),
			'shape' => (int) ($fields['shape'] ?? 0),
			'size' => max(4, min(128, (int) ($fields['size'] ?? 24))),
			'max_hosts' => $limit,
			'max_columns' => max(1, min(8, (int) ($fields['max_columns'] ?? 4))),
			'can_open_problems' => $this->checkAccess(CRoleHelper::UI_MONITORING_PROBLEMS)
		];

		$params = [
			'output' => ['triggerid', 'description', 'expression'],
			'monitored' => true,
			'expandDescription' => true,
			'selectTags' => ['tag', 'value'],
			'selectHosts' => ['hostid', 'name', 'maintenance_status'],
			'evaltype' => (int) ($fields['trigger_tags_evaltype'] ?? TAG_EVAL_TYPE_AND_OR),
			'tags' => ($fields['trigger_tags'] ?? []) ?: null,
			'sortfield' => 'triggerid',
			'limit' => $limit + 1,
			'preservekeys' => true
		];
		if (!empty($fields['groupids'])) {
			$params['groupids'] = getSubGroups($fields['groupids']);
		}
		$has_matching_hosts = true;
		if (!empty($fields['host_tags']) || !empty($fields['hosts'])) {
			$matching_hosts = API::Host()->get([
				'output' => ['hostid'],
				'groupids' => $params['groupids'] ?? null,
				'monitored_hosts' => true,
				'with_monitored_triggers' => true,
				'evaltype' => (int) ($fields['host_tags_evaltype'] ?? TAG_EVAL_TYPE_AND_OR),
				'tags' => ($fields['host_tags'] ?? []) ?: null,
				'inheritedTags' => true,
				'search' => ['name' => in_array('*', $fields['hosts'] ?? [], true)
					? null : (($fields['hosts'] ?? []) ?: null)],
				'searchByAny' => true,
				'searchWildcardsEnabled' => true
			]);
			$has_matching_hosts = (bool) $matching_hosts;
			if ($has_matching_hosts) {
				$params['hostids'] = array_column($matching_hosts, 'hostid');
			}
		}
		$trigger_name = (string) ($fields['trigger_name'] ?? '');
		if ($trigger_name !== '' && $trigger_name !== '*') {
			$params['search'] = ['description' => $trigger_name];
			$params['searchWildcardsEnabled'] = true;
		}
		if ($include_inherited_tags) {
			$params['selectItems'] = ['itemid'];
		}

		if ($has_matching_hosts && $maintenance === StatusGridMaintenance::HIDE) {
			if (isset($params['groupids']) || isset($params['hostids'])) {
				// A matching host and a non-maintenance host may be different hosts.
				$candidate_params = $params;
				$candidate_params['output'] = ['triggerid'];
				unset($candidate_params['limit'], $candidate_params['selectTags'], $candidate_params['selectHosts'],
					$candidate_params['selectItems'], $candidate_params['expandDescription']);
				$params['triggerids'] = array_keys(API::Trigger()->get($candidate_params));
				$has_matching_hosts = (bool) $params['triggerids'];
				unset($params['groupids']);
			}
			if ($has_matching_hosts) {
				$available_hosts = API::Host()->get([
					'output' => ['hostid'],
					'monitored_hosts' => true,
					'with_monitored_triggers' => true,
					'filter' => ['maintenance_status' => HOST_MAINTENANCE_STATUS_OFF]
				]);
				$has_matching_hosts = (bool) $available_hosts;
				$params['hostids'] = array_column($available_hosts, 'hostid');
			}
		}
		$triggers = $has_matching_hosts ? API::Trigger()->get($params) : [];
		$source_truncated = count($triggers) > $limit;
		if ($source_truncated) {
			$triggers = array_slice($triggers, 0, $limit, true);
		}

		$hosts = [];
		$trigger_items = [];
		if ($include_inherited_tags && $triggers) {
			$hostids = [];
			$itemids = [];
			foreach ($triggers as $trigger) {
				foreach ($trigger['hosts'] as $host) {
					$hostids[$host['hostid']] = $host['hostid'];
				}
				foreach ($trigger['items'] as $item) {
					$itemids[$item['itemid']] = $item['itemid'];
				}
			}
			if ($hostids) {
				$hosts = API::Host()->get([
					'output' => ['hostid'],
					'hostids' => array_values($hostids),
					'selectTags' => ['tag', 'value'],
					'selectInheritedTags' => ['tag', 'value'],
					'preservekeys' => true
				]);
			}
			if ($itemids) {
				$trigger_items = API::Item()->get([
					'output' => ['itemid'],
					'itemids' => array_values($itemids),
					'selectTags' => ['tag', 'value'],
					'webitems' => true,
					'preservekeys' => true
				]);
			}
		}

		$problems = [];
		$active_problems = $triggers ? API::Problem()->get([
			'output' => ['objectid', 'name', 'severity'],
			'selectSuppressionData' => ['maintenanceid'],
			'objectids' => array_keys($triggers),
			'evaltype' => $settings['problem_tags_evaltype'],
			'tags' => $settings['problem_tags'] ?: null
		]) : [];
		foreach ($active_problems as $problem) {
			if (!StatusGridMaintenance::includeProblem($problem, $include_suppressed)) {
				continue;
			}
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
			$tags = $trigger['tags'];
			if ($include_inherited_tags) {
				$seen_tags = [];
				foreach ($tags as $tag) {
					$seen_tags[serialize([$tag['tag'], $tag['value']])] = true;
				}
				$extra_tags = [];
				foreach ($trigger['hosts'] as $host) {
					$host_data = $hosts[$host['hostid']] ?? [];
					$extra_tags = array_merge($extra_tags, $host_data['tags'] ?? [], $host_data['inheritedTags'] ?? []);
				}
				foreach ($trigger['items'] as $item) {
					$extra_tags = array_merge($extra_tags, $trigger_items[$item['itemid']]['tags'] ?? []);
				}
				foreach ($extra_tags as $tag) {
					$key = serialize([$tag['tag'], $tag['value']]);
					if (isset($group_tag_keys[$tag['tag']]) && !isset($seen_tags[$key])) {
						$tags[] = $tag;
						$seen_tags[$key] = true;
					}
				}
			}
			$items[] = [
				'id' => $id,
				'name' => implode(', ', $hostnames).': '.$trigger['description'],
				'hover_text' => $trigger['hover_text'],
				'hostids' => $hostids,
				'tags' => $tags,
				'dimmed' => $maintenance === StatusGridMaintenance::DIM
					&& StatusGridMaintenance::allHostsInMaintenance($trigger['hosts']),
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
