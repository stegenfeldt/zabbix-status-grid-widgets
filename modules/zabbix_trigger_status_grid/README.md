# Trigger status grid

Trigger status grid displays one indicator per monitored trigger visible to the
dashboard viewer. Group indicators by ordered tag keys. By default, grouping uses
trigger tags plus tags from associated hosts, their linked templates and
trigger items. Disable **Include host, template and item tags in grouping** to
use trigger tags alone. Multiple values follow the existing duplicate-indicator
setting. Host groups and trigger tags filter the source; the trigger tag filter
does not include host, template or item tags. Problem tags filter active
problems used for status. The highest matching problem severity sets the color;
no matching problem appears as OK.

The layout supports responsive columns, nested cards, a configurable legend,
indicator appearance and hover previews. The indicator limit defaults to
Zabbix's GUI search and filter limit. The widget warns when this source limit
truncates results.

Click an indicator or card to open Problems filtered to the displayed triggers
and configured problem tags. Disable navigation to select without opening
Problems. Large cards may exceed the frontend URL-length limit.

Selection publishes the first associated host as `_hostid` and all associated
hosts as `_hostids`; Zabbix does not provide a trigger dashboard output type.
When another widget refers to this grid, the first visible trigger is selected
until changed.

Advanced hover text defaults to `{HOST.NAME}: {TRIGGER.NAME}`. It supports
`{TRIGGER.NAME}` and the host, item and user macros and macro functions supported
in Zabbix trigger descriptions. Macro functions around `{TRIGGER.NAME}` are not
supported.
