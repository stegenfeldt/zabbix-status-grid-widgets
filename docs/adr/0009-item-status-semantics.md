# ADR 0009 — Item status and threshold semantics

Status: Accepted
Date: 2026-12-07
Extends: ADR 0008

Implement Item status grid as a separate module with two explicit coloring
modes. Related-problems mode uses the highest matching active problem severity
from monitored triggers referencing each item. Value-threshold mode compares
the latest numeric value against user-configured thresholds, with optional
interpolation. Do not infer thresholds from trigger expressions: functions,
multiple items, macros and recovery expressions do not generally reduce to
single-item thresholds.

Use the Zabbix history period to decide whether a value is recent. Represent
unsupported or missing values as unknown rather than OK. Threshold mode also
marks non-numeric items unknown. A matching active problem takes precedence
over unknown data in related-problems mode.

Reuse suite grouping and appearance, publish item and host dashboard outputs,
and navigate to related Problems or item history according to the coloring
mode. Keep trigger-tag and problem-tag filters specific to related-problems mode.
