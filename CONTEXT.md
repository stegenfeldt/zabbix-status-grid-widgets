# Zabbix Status Grids

A suite of compact, glanceable Zabbix dashboard widgets for NOC/Operators.
Each grid is a separate native Zabbix widget module. The suite includes Host,
Trigger and Item status grids.

## Language

**Host status grid**:
A dashboard component that displays many hosts as small colored indicators arranged into hierarchical groups by tag values.

**Trigger status grid**:
A grid of monitored triggers, colored by the most severe matching active
problem and grouped by trigger and optionally related host, template and item
tags.

**Item status grid**:
A grid of monitored items, colored by related problems or numeric value
thresholds and grouped by item and optionally host and template tags.

**Indicator**:
A square or circle representing a host, trigger or item. Its color reflects
the grid's configured status semantics; an item can also be unknown.

**Group / Layer**:
A named collection of indicators defined by a tag key and a tag value (e.g., `data center: stockholm`). Groups can be nested in ordered layers; each child layer filters entities from its parent.

**Tag key / Tag value**:
Zabbix tag key and its value used for grouping. Tag-key order is user-configurable per-dashboard.

**Primary tag value**:
When an entity has multiple values for the same tag key the dashboard may treat one value as the primary occurrence; duplication across groups is configurable per-dashboard.

**Unspecified**:
Entities that lack a value for a selected tag key. By default these are hidden; dashboards may enable an "Unspecified" bucket to surface them.

**Most-severe aggregation**:
Problem-based group and indicator colors reflect the most severe matching
active problem. Item threshold mode instead uses configured value thresholds.

## Rules

- Grouping is hierarchical: each layer filters the entities from its parent (AND semantics).
- Problem-based indicator color uses Zabbix severity ordering and colors, with optional pattern overlays.
- The widgets are glanceable: no mandatory drilldown. Hover previews show status details; clicks to open Zabbix pages are optional.
- Refresh defaults to 60s (configurable). The widget should support client-side virtualization and a configurable display cap to handle large host counts.
- The widgets respect Zabbix user permissions and only show entities and problems the viewer may access.
- The widgets do not collect telemetry.

## Examples

- Group layers: `data_center` → `rack` → indicators for `servers` (each indicator = one host).
- Alternative layers: `environment` → `system` → `role`, where each host is shown under the value(s) it matches.

