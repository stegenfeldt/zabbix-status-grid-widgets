# Trigger status grid

Trigger status grid displays one indicator per monitored trigger visible to the
dashboard viewer. Group indicators by ordered tag keys. By default, grouping uses
trigger tags plus tags from associated hosts, their linked templates and
trigger items. Disable **Include host, template and item tags in grouping** to
use trigger tags alone. Multiple values follow the existing duplicate-indicator
setting. Host groups, host tags and trigger tags filter the source before the
indicator limit. Host tags include linked-template tags; a multi-host trigger
matches when any associated host matches the host-group and host-tag filters.
Trigger tag filtering uses trigger tags only. Problem tags filter active
problems used for status. The highest matching problem severity sets the color;
no matching problem appears as OK.

**Trigger name pattern** filters stored trigger names before the indicator
limit. Matching is case-insensitive and covers the entire name: `*memory*`
matches names containing "memory", while `memory` matches only that exact
name. `*` matches any number of characters. An empty pattern matches all
triggers. Trigger-name macros are not expanded for this filter.

The layout supports responsive columns, nested cards, a configurable legend,
indicator appearance and hover previews. The indicator limit defaults to
Zabbix's GUI search and filter limit. The widget warns when this source limit
truncates results.

Indicator size defaults to 24 pixels and OK color to `#9CCC65`. Existing
widgets without explicit values adopt these defaults; saved overrides remain.

Click an indicator to open Problems for that trigger and configured problem
tags. Group cards instead use configured host groups and ancestor grouping
tags as native event-tag filters, without trigger-ID lists. This is explicitly
approximate: other source filters, grouping rules and caps are not applied,
and entity tags need not match event tags. Compatible problem filters are
preserved. Missing-tag or incompatible-filter headings explain why they have
no link. Disable navigation to select without opening Problems.

Selection publishes the first associated host as `_hostid` and all associated
hosts as `_hostids`; Zabbix does not provide a trigger dashboard output type.
When another widget refers to this grid, the first visible trigger is selected
until changed.

Advanced hover text defaults to `{HOST.NAME}: {TRIGGER.NAME}`. It supports
`{TRIGGER.NAME}` and the host, item and user macros and macro functions supported
in Zabbix trigger descriptions. Macro functions around `{TRIGGER.NAME}` are not
supported.
