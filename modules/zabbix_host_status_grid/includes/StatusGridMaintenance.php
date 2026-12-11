<?php

namespace Modules\StatusGridShared;

class StatusGridMaintenance {
	public const HIDE = 0;
	public const DIM = 1;
	public const SHOW = 2;

	public static function allHostsInMaintenance(array $hosts): bool {
		if (!$hosts) {
			return false;
		}

		foreach ($hosts as $host) {
			if ((int) $host['maintenance_status'] !== HOST_MAINTENANCE_STATUS_ON) {
				return false;
			}
		}

		return true;
	}

	public static function includeProblem(array $problem, bool $include_suppressed): bool {
		if ($include_suppressed) {
			return true;
		}

		$suppressed = false;
		foreach ($problem['suppression_data'] as $suppression) {
			$suppressed = true;
			if ((string) ($suppression['maintenanceid'] ?? '0') !== '0') {
				return true;
			}
		}

		return !$suppressed;
	}
}
