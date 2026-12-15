<?php

namespace Modules\ZabbixItemStatusGrid\Actions;

use API;
use CControllerDashboardWidgetView;
use CControllerResponseData;
use CMacrosResolverHelper;
use CNumberParser;
use CRoleHelper;
use CSeverityHelper;
use CSettingsHelper;
use Manager;
use Modules\ZabbixItemStatusGrid\Includes\WidgetForm;
use Modules\StatusGridShared\StatusGridMaintenance;

require_once __DIR__.'/../includes/StatusGridMaintenance.php';

class WidgetView extends CControllerDashboardWidgetView {
	protected function doAction(): void {
		$fields = $this->fields_values;
		$maintenance = (int) ($fields['maintenance'] ?? StatusGridMaintenance::HIDE);
		$include_suppressed = !empty($fields['include_suppressed']);
		$limit = max(1, min(999999, (int) ($fields['max_hosts']
			?? CSettingsHelper::get(CSettingsHelper::SEARCH_LIMIT))));
		$mode = (int) ($fields['mode'] ?? WidgetForm::MODE_PROBLEMS);
		$sort_order = (int) ($fields['sort_order'] ?? WidgetForm::SORT_STATUS);
		$click_action = (int) $fields['click_action'];
		$group_keys = array_fill_keys(array_filter(
			array_map('trim', explode(',', (string) ($fields['tag_keys'] ?? ''))),
			static fn($key) => $key !== ''
		), true);
		$include_inherited = (!array_key_exists('include_inherited_tags', $fields)
			|| !empty($fields['include_inherited_tags'])) && $group_keys;
		$thresholds = $this->parseThresholds($fields['thresholds'] ?? []);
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
			'sort_order' => $sort_order,
			'compact_view' => !empty($fields['compact_view']),
			'show_counts' => !empty($fields['show_counts']),
			'show_legend' => !array_key_exists('show_legend', $fields) || !empty($fields['show_legend']),
			'click_action' => $click_action,
			'ok_color' => (string) ($fields['ok_color'] ?? '9CCC65'),
			'patterns' => !array_key_exists('patterns', $fields) || !empty($fields['patterns']),
			'shape' => (int) ($fields['shape'] ?? 0),
			'size' => max(4, min(128, (int) ($fields['size'] ?? 24))),
			'max_hosts' => $limit,
			'max_columns' => max(1, min(8, (int) ($fields['max_columns'] ?? 4))),
			'mode' => $mode,
			'thresholds' => array_map(static fn($threshold) => [
				'threshold' => $threshold['label'], 'color' => $threshold['color']
			], $thresholds),
			'can_open_problems' => $this->checkAccess(CRoleHelper::UI_MONITORING_PROBLEMS),
			'can_open_history' => $this->checkAccess(CRoleHelper::UI_MONITORING_LATEST_DATA)
		];

		$params = [
			'output' => ['itemid', 'hostid', 'name_resolved', 'key_', 'units', 'value_type', 'state'],
			'monitored' => true,
			'webitems' => true,
			'selectHosts' => ['name', 'maintenance_status'],
			'selectTags' => ['tag', 'value'],
			'selectValueMap' => ['mappings'],
			'evaltype' => (int) ($fields['item_tags_evaltype'] ?? TAG_EVAL_TYPE_AND_OR),
			'tags' => ($fields['item_tags'] ?? []) ?: null,
			'sortfield' => 'itemid',
			'limit' => $limit + 1,
			'preservekeys' => true
		];
		if (!empty($fields['groupids'])) {
			$params['groupids'] = getSubGroups($fields['groupids']);
		}
		$has_hosts = true;
		if (!empty($fields['host_tags']) || !empty($fields['hosts'])
				|| $maintenance === StatusGridMaintenance::HIDE) {
			$host_params = [
				'output' => ['hostid'],
				'groupids' => $params['groupids'] ?? null,
				'monitored_hosts' => true,
				'with_items' => true,
				'evaltype' => (int) ($fields['host_tags_evaltype'] ?? TAG_EVAL_TYPE_AND_OR),
				'tags' => ($fields['host_tags'] ?? []) ?: null,
				'inheritedTags' => true,
				'search' => ['name' => in_array('*', $fields['hosts'] ?? [], true)
					? null : (($fields['hosts'] ?? []) ?: null)],
				'searchByAny' => true,
				'searchWildcardsEnabled' => true
			];
			if ($maintenance === StatusGridMaintenance::HIDE) {
				$host_params['filter'] = ['maintenance_status' => HOST_MAINTENANCE_STATUS_OFF];
			}
			$hosts = API::Host()->get($host_params);
			$has_hosts = (bool) $hosts;
			if ($has_hosts) {
				$params['hostids'] = array_column($hosts, 'hostid');
			}
		}
		$item_name = (string) ($fields['item_name'] ?? '');
		if ($item_name !== '' && $item_name !== '*') {
			$params['search'] = ['name_resolved' => $item_name];
			$params['searchWildcardsEnabled'] = true;
		}
		$history_period = timeUnitToSeconds(CSettingsHelper::get(CSettingsHelper::HISTORY_PERIOD));
		$history = [];
		if ($has_hosts && !empty($fields['hide_no_data'])) {
			$candidate_params = $params;
			$candidate_params['output'] = ['itemid', 'value_type'];
			unset($candidate_params['selectHosts'], $candidate_params['selectTags'], $candidate_params['selectValueMap']);
			$eligible = [];
			$last_checked = null;
			$fetch_limit = max(250, $limit + 1);
			// Item.get has no offset; grow the sorted prefix without rechecking history.
			do {
				$candidate_params['limit'] = $fetch_limit;
				$candidates = array_values(API::Item()->get($candidate_params));
				$unchecked = array_values(array_filter($candidates, static fn($candidate) =>
					$last_checked === null || bccomp($candidate['itemid'], $last_checked) > 0
				));
				foreach (array_chunk($unchecked, 250) as $batch) {
					$last_checked = end($batch)['itemid'];
					$batch_history = Manager::History()->getLastValues($batch, 1, $history_period);
					foreach ($batch as $candidate) {
						$id = $candidate['itemid'];
						if (isset($batch_history[$id][0])) {
							$eligible[] = $id;
							$history[$id] = $batch_history[$id];
							if (count($eligible) > $limit) {
								break 2;
							}
						}
					}
				}
				if (count($eligible) > $limit || count($candidates) < $fetch_limit || $fetch_limit >= PHP_INT_MAX / 2) {
					break;
				}
				$fetch_limit *= 2;
			} while (true);
			$source_truncated = count($eligible) > $limit;
			$params['itemids'] = array_slice($eligible, 0, $limit);
			$items = $params['itemids'] ? API::Item()->get($params) : [];
		}
		else {
			$items = $has_hosts ? API::Item()->get($params) : [];
			$source_truncated = count($items) > $limit;
			if ($source_truncated) {
				$items = array_slice($items, 0, $limit, true);
			}
			$history = $items ? Manager::History()->getLastValues(array_values($items), 1, $history_period) : [];
		}

		$hosts = [];
		if ($include_inherited && $items) {
			$hosts = API::Host()->get([
				'output' => ['hostid'],
				'hostids' => array_values(array_unique(array_column($items, 'hostid'))),
				'selectTags' => ['tag', 'value'],
				'selectInheritedTags' => ['tag', 'value'],
				'preservekeys' => true
			]);
		}

		$related = [];
		$problems = [];
		if (($mode === WidgetForm::MODE_PROBLEMS || $click_action === WidgetForm::CLICK_PROBLEMS) && $items) {
			$triggers = API::Trigger()->get([
				'output' => ['triggerid'],
				'itemids' => array_keys($items),
				'monitored' => true,
				'selectItems' => ['itemid'],
				'evaltype' => (int) ($fields['trigger_tags_evaltype'] ?? TAG_EVAL_TYPE_AND_OR),
				'tags' => ($fields['trigger_tags'] ?? []) ?: null,
				'preservekeys' => true
			]);
			foreach ($triggers as $trigger) {
				foreach ($trigger['items'] as $item) {
					if (isset($items[$item['itemid']])) {
						$related[$item['itemid']][$trigger['triggerid']] = (string) $trigger['triggerid'];
					}
				}
			}
			$active = $mode === WidgetForm::MODE_PROBLEMS && $triggers ? API::Problem()->get([
				'output' => ['objectid', 'name', 'severity'],
				'selectSuppressionData' => ['maintenanceid'],
				'objectids' => array_keys($triggers),
				'evaltype' => $settings['problem_tags_evaltype'],
				'tags' => $settings['problem_tags'] ?: null
			]) : [];
			foreach ($active as $problem) {
				if (!StatusGridMaintenance::includeProblem($problem, $include_suppressed)) {
					continue;
				}
				$triggerid = $problem['objectid'];
				foreach ($triggers[$triggerid]['items'] as $item) {
					$itemid = $item['itemid'];
					if (!isset($items[$itemid])) {
						continue;
					}
					$severity = (int) $problem['severity'];
					$name = (string) $problem['name'];
					$previous = $problems[$itemid] ?? null;
					if ($previous === null || $severity > $previous['severity']
							|| ($severity === $previous['severity'] && strcmp($name, $previous['name']) < 0)) {
						$problems[$itemid] = ['severity' => $severity, 'name' => $name];
					}
				}
			}
		}

		$hover = (string) ($fields['hover_text'] ?? '{HOST.NAME}: {ITEM.NAME}');
		foreach ($items as &$item) {
			$item['hover_text'] = $hover;
		}
		unset($item);
		if ($items) {
			$items = CMacrosResolverHelper::resolveItemBasedWidgetMacros($items, ['hover_text' => 'hover_text']);
		}

		$result = [];
		foreach ($items as $item) {
			$id = (string) $item['itemid'];
			$sample = $history[$id][0] ?? null;
			$numeric = in_array((int) $item['value_type'], [ITEM_VALUE_TYPE_FLOAT, ITEM_VALUE_TYPE_UINT64], true);
			$unsupported = (int) $item['state'] === ITEM_STATE_NOTSUPPORTED;
			$unknown = $unsupported || $sample === null
				|| ($mode === WidgetForm::MODE_THRESHOLDS && (!$numeric || !is_numeric($sample['value'])));
			$details = $sample === null
				? _('No recent value')
				: _s('Value: %1$s (%2$s ago)', formatHistoryValue($sample['value'], $item),
					zbx_date2age((int) $sample['clock']));
			if ($unsupported) {
				$details = _('Unsupported item').'. '.$details;
			}
			elseif ($mode === WidgetForm::MODE_THRESHOLDS && $sample !== null
					&& (!$numeric || !is_numeric($sample['value']))) {
				$details = _('Non-numeric item').'. '.$details;
			}

			$problem = $problems[$id] ?? null;
			$status = 'ok';
			$rank = 0;
			$color = null;
			$threshold_label = '';
			if ($problem !== null) {
				$status = 'problem';
				$rank = $problem['severity'] + 2;
			}
			elseif ($unknown) {
				$status = 'unknown';
				$rank = 1;
			}
			elseif ($mode === WidgetForm::MODE_THRESHOLDS) {
				[$color, $rank, $threshold_label] = $this->thresholdColor(
					(float) $sample['value'], $thresholds, isBinaryUnits($item['units']),
					!empty($fields['interpolation'])
				);
				$status = $color === null ? 'ok' : 'threshold';
			}

			$tags = $item['tags'];
			if ($include_inherited) {
				$seen = [];
				foreach ($tags as $tag) {
					$seen[serialize([$tag['tag'], $tag['value']])] = true;
				}
				$host = $hosts[$item['hostid']] ?? [];
				foreach (array_merge($host['tags'] ?? [], $host['inheritedTags'] ?? []) as $tag) {
					$key = serialize([$tag['tag'], $tag['value']]);
					if (isset($group_keys[$tag['tag']]) && !isset($seen[$key])) {
						$tags[] = $tag;
						$seen[$key] = true;
					}
				}
			}
			$result[] = [
				'id' => $id,
				'name' => ($item['hosts'][0]['name'] ?? '').': '.$item['name_resolved'],
				'sort_name' => $item['name_resolved'],
				'hover_text' => $item['hover_text'],
				'is_numeric' => $numeric,
				'hostids' => [(string) $item['hostid']],
				'triggerids' => array_values($related[$id] ?? []),
				'tags' => $tags,
				'dimmed' => $maintenance === StatusGridMaintenance::DIM
					&& StatusGridMaintenance::allHostsInMaintenance($item['hosts']),
				'severity' => $problem['severity'] ?? null,
				'problem' => $problem['name'] ?? '',
				'status' => $status,
				'rank' => $rank,
				'color' => $color,
				'threshold_label' => $threshold_label,
				'details' => $details
			];
			if (in_array($sort_order, [WidgetForm::SORT_VALUE_ASC, WidgetForm::SORT_VALUE_DESC], true)) {
				$result[count($result) - 1]['sort_value'] = $sample === null ? null : (string) $sample['value'];
			}
		}
		$this->setResponse(new CControllerResponseData([
			'name' => $this->getInput('name', $this->widget->getName()),
			'hosts' => $result,
			'settings' => $settings,
			'source_truncated' => $source_truncated,
			'user' => ['debug_mode' => $this->getDebugMode()]
		]));
	}

	private function parseThresholds(array $thresholds): array {
		$decimal = new CNumberParser(['with_size_suffix' => true, 'with_time_suffix' => true, 'is_binary_size' => false]);
		$binary = new CNumberParser(['with_size_suffix' => true, 'with_time_suffix' => true, 'is_binary_size' => true]);
		$result = [];
		foreach ($thresholds as $threshold) {
			$decimal->parse($threshold['threshold']);
			$binary->parse($threshold['threshold']);
			$result[] = [
				'label' => $threshold['threshold'],
				'color' => $threshold['color'],
				'decimal' => $decimal->calcValue(),
				'binary' => $binary->calcValue()
			];
		}
		return $result;
	}

	private function thresholdColor(float $value, array $thresholds, bool $binary, bool $interpolate): array {
		$key = $binary ? 'binary' : 'decimal';
		$previous = null;
		foreach ($thresholds as $index => $threshold) {
			if ($value < $threshold[$key]) {
				if ($previous === null) {
					return [null, 0, ''];
				}
				if ($interpolate && $threshold[$key] > $previous[$key]) {
					$ratio = ($value - $previous[$key]) / ($threshold[$key] - $previous[$key]);
					$color = '';
					foreach ([0, 2, 4] as $offset) {
						$from = hexdec(substr($previous['color'], $offset, 2));
						$to = hexdec(substr($threshold['color'], $offset, 2));
						$color .= sprintf('%02X', (int) round($from + ($to - $from) * $ratio));
					}
					return ['#'.$color, $index + 1 + $ratio, $previous['label']];
				}
				return ['#'.$previous['color'], $index + 1, $previous['label']];
			}
			$previous = $threshold;
		}
		return $previous === null
			? [null, 0, '']
			: ['#'.$previous['color'], count($thresholds) + 1, $previous['label']];
	}
}
