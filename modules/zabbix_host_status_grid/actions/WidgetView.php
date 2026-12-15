<?php

namespace Modules\ZabbixStatusGrid\Actions;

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
		$max_hosts = max(1, min(999999, (int) ($fields['max_hosts']
			?? CSettingsHelper::get(CSettingsHelper::SEARCH_LIMIT))));
		$maintenance = (int) ($fields['maintenance'] ?? StatusGridMaintenance::HIDE);
		$include_suppressed = !empty($fields['include_suppressed']);

		$settings = [
			'groupids' => array_values($fields['groupids'] ?? []),
			'tag_keys' => (string) ($fields['tag_keys'] ?? 'sim-dc,sim-rack,role'),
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
			'max_hosts' => $max_hosts,
			'max_columns' => max(1, min(8, (int) ($fields['max_columns'] ?? 4))),
			'can_open_problems' => $this->checkAccess(CRoleHelper::UI_MONITORING_PROBLEMS)
		];

		$host_params = [
			'output' => ['hostid', 'host', 'name', 'maintenance_status'],
			'selectTags' => ['tag', 'value'],
			'monitored_hosts' => true,
			'limit' => $max_hosts + 1
		];
		if ($maintenance === StatusGridMaintenance::HIDE) {
			$host_params['filter'] = ['maintenance_status' => HOST_MAINTENANCE_STATUS_OFF];
		}

		$groupids = $fields['groupids'] ?? [];
		if ($groupids) {
			$host_params['groupids'] = getSubGroups($groupids);
		}

		$hosts = API::Host()->get($host_params);
		$source_truncated = count($hosts) > $max_hosts;
		if ($source_truncated) {
			$hosts = array_slice($hosts, 0, $max_hosts);
		}

		$hover_text = (string) ($fields['hover_text'] ?? '{HOST.NAME}');
		$hover_labels = [];
		if ($hosts) {
			$hostids = array_column($hosts, 'hostid');
			$hover_labels = method_exists(CMacrosResolverHelper::class, 'resolveHostMacros')
				? CMacrosResolverHelper::resolveHostMacros([$hover_text], $hostids)[0]
				: CMacrosResolverHelper::resolveWidgetTopHostsTextColumns([$hover_text], $hostids)[0];
		}

		$problems = [];
		if ($hosts) {
			$triggers = API::Trigger()->get([
				'output' => ['triggerid'],
				'hostids' => array_column($hosts, 'hostid'),
				'filter' => ['value' => TRIGGER_VALUE_TRUE],
				'monitored' => true,
				'selectHosts' => ['hostid'],
				'preservekeys' => true
			]);

			$active_problems = $triggers ? API::Problem()->get([
				'output' => ['objectid', 'name', 'severity'],
				'selectSuppressionData' => ['maintenanceid'],
				'hostids' => array_column($hosts, 'hostid'),
				'objectids' => array_keys($triggers),
				'evaltype' => $settings['problem_tags_evaltype'],
				'tags' => $settings['problem_tags'] ?: null
			]) : [];

			foreach ($active_problems as $active_problem) {
				if (!StatusGridMaintenance::includeProblem($active_problem, $include_suppressed)) {
					continue;
				}
				$severity = (int) $active_problem['severity'];
				$description = (string) $active_problem['name'];

				foreach ($triggers[$active_problem['objectid']]['hosts'] ?? [] as $trigger_host) {
					$hostid = (string) $trigger_host['hostid'];
					$problem = $problems[$hostid] ?? null;

					if ($problem === null || $severity > $problem['severity']
							|| ($severity === $problem['severity']
								&& strcmp($description, $problem['description']) < 0)) {
						$problems[$hostid] = [
							'severity' => $severity,
							'description' => $description
						];
					}
				}
			}
		}

		$host_data = [];
		foreach ($hosts as $host) {
			$tags = [];
			foreach ($host['tags'] ?? [] as $tag) {
				$tags[] = [
					'tag' => (string) $tag['tag'],
					'value' => (string) $tag['value']
				];
			}

			$hostid = (string) $host['hostid'];
			$problem = $problems[$hostid] ?? null;

			$host_data[] = [
				'id' => $hostid,
				'name' => (string) ($host['name'] !== '' ? $host['name'] : $host['host']),
				'hover_text' => $hover_labels[$hostid],
				'tags' => $tags,
				'dimmed' => $maintenance === StatusGridMaintenance::DIM
					&& (int) $host['maintenance_status'] === HOST_MAINTENANCE_STATUS_ON,
				'severity' => $problem['severity'] ?? null,
				'problem' => $problem['description'] ?? ''
			];
		}

		$this->setResponse(new CControllerResponseData([
			'name' => $this->getInput('name', $this->widget->getName()),
			'hosts' => $host_data,
			'settings' => $settings,
			'source_truncated' => $source_truncated,
			'user' => [
				'debug_mode' => $this->getDebugMode()
			]
		]));
	}
}
