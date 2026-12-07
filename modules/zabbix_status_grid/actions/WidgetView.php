<?php

namespace Modules\ZabbixStatusGrid\Actions;

use API;
use CControllerDashboardWidgetView;
use CControllerResponseData;
use CRoleHelper;

class WidgetView extends CControllerDashboardWidgetView {

	protected function doAction(): void {
		$fields = $this->fields_values;
		$max_hosts = max(1, min(10000, (int) ($fields['max_hosts'] ?? 2000)));

		$settings = [
			'tag_keys' => (string) ($fields['tag_keys'] ?? 'sim-dc,sim-rack,role'),
			'show_unspecified' => !empty($fields['show_unspecified']),
			'duplicate_hosts' => !empty($fields['duplicate_hosts']),
			'show_counts' => !empty($fields['show_counts']),
			'patterns' => !array_key_exists('patterns', $fields) || !empty($fields['patterns']),
			'shape' => (int) ($fields['shape'] ?? 0),
			'size' => max(8, min(28, (int) ($fields['size'] ?? 14))),
			'max_hosts' => $max_hosts,
			'max_columns' => max(1, min(8, (int) ($fields['max_columns'] ?? 4))),
			'can_open_hosts' => $this->checkAccess(CRoleHelper::UI_MONITORING_HOSTS)
		];

		$host_params = [
			'output' => ['hostid', 'host', 'name'],
			'selectTags' => ['tag', 'value'],
			'monitored_hosts' => true,
			'limit' => $max_hosts + 1
		];

		$groupids = $fields['groupids'] ?? [];
		if ($groupids) {
			$host_params['groupids'] = getSubGroups($groupids);
		}

		$hosts = API::Host()->get($host_params);
		$source_truncated = count($hosts) > $max_hosts;
		if ($source_truncated) {
			$hosts = array_slice($hosts, 0, $max_hosts);
		}

		$problems = [];
		if ($hosts) {
			$triggers = API::Trigger()->get([
				'output' => ['triggerid', 'description', 'priority'],
				'hostids' => array_column($hosts, 'hostid'),
				'filter' => ['value' => TRIGGER_VALUE_TRUE],
				'monitored' => true,
				'expandDescription' => true,
				'selectHosts' => ['hostid']
			]);

			foreach ($triggers as $trigger) {
				$severity = (int) $trigger['priority'];
				$description = (string) $trigger['description'];

				foreach ($trigger['hosts'] ?? [] as $trigger_host) {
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
				'tags' => $tags,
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
