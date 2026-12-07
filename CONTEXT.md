# Zabbix Status Grids

A suite of compact, glanceable Zabbix dashboard widgets for NOC/Operators.
Host status grid is implemented; Trigger status grid and Item status grid are
planned as separate widget modules in this repository.

## Language

**Host status grid**:
A dashboard component that displays many hosts as small colored indicators arranged into hierarchical groups by tag values.

**Indicator**:
A single visual element (square or circle) representing one host or an optionally-aggregated entity. Shows the color of the most-severe active trigger for the covered host(s).

**Group / Layer**:
A named collection of indicators defined by a tag key and a tag value (e.g., `data center: stockholm`). Groups can be nested in ordered layers; grouping uses hierarchical filtering (AND) where each child layer filters hosts from its parent.

**Tag key / Tag value**:
Zabbix tag key and its value used for grouping. Tag-key order is user-configurable per-dashboard.

**Primary tag value**:
When a host has multiple values for the same tag key the dashboard may treat one value as the primary occurrence; duplication across groups is configurable per-dashboard.

**Unspecified**:
Hosts that lack a value for a selected tag key. By default these hosts are hidden; dashboards may enable an "Unspecified" bucket to surface them.

**Most-severe aggregation**:
Group/indicator color represents the most severe active trigger among contained hosts. "Active" refers to currently active triggers.

## Rules

- Grouping is hierarchical: each layer filters the host set from its parent (AND semantics).
- Indicator color uses the Zabbix severity ordering; a colorblind-safe palette and optional pattern overlays are used.
- The widget is glanceable: no mandatory drilldown. Hover tooltips show host name and top trigger summary; clicks to open Zabbix pages are optional.
- Refresh defaults to 60s (configurable). The widget should support client-side virtualization and a configurable display cap to handle large host counts.
- The widget respects Zabbix user permissions and only shows hosts/triggers the viewer may access.
- Telemetry is disabled by default for this dashboard.

## Examples

- Group layers: `data_center` → `rack` → indicators for `servers` (each indicator = one host).
- Alternative layers: `environment` → `system` → `role`, where each host is shown under the value(s) it matches.

