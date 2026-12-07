# Item status grid

Item status grid displays one indicator per monitored item visible to the
viewer. Filter by host group, host tags, resolved item-name pattern and item
tags. Name patterns match the entire name, case-insensitively; use `*` for any
characters. Host-tag filtering includes tags inherited from linked templates.

Group items by ordered tag keys. Grouping uses item tags and, by default, tags
from the host and linked templates. Disable **Include host and template tags
in grouping** to use only item tags. Items with multiple values use the same
duplication and missing-tag controls as the other grids.

Choose **Color by**:

- **Related problems** (default) uses the highest severity of matching active
  problems from monitored triggers referencing the item. Related trigger tags
  and problem tags filter this mode. A matching problem takes precedence over
  unavailable item data; without a matching problem, an unsupported item or
  item without a recent value appears as **Unknown**, not OK.
- **Value thresholds** colors numeric items using the highest threshold at or
  below the latest value. Configure thresholds and optional color interpolation
  as in Honeycomb. Values below the first threshold use the base color. Missing,
  unsupported or non-numeric values appear as **Unknown**. Thresholds do not
  alter Zabbix problems or trigger state.

Recent means within Zabbix's configured history period. Hover or focus shows
the configured item-based macro text, last value and age. Unknown indicators
use a hatched marker. Group markers show the highest-ranked displayed item:
problems or thresholds take precedence over unknown, which takes precedence
over OK or the base color.

Click an indicator or card to open filtered Problems in related-problems mode,
or item history in threshold mode. Problems links require related triggers; no
related triggers means selection only. Disable **Open details when clicked**
to select without navigating. Large card links can exceed URL-length limits.
Selection publishes the item and its host as dashboard data sources.

The indicator limit defaults to Zabbix's GUI search and filter limit. The widget
warns when this source limit truncates results. Size defaults to 24 pixels and
the OK/base color to `#9CCC65`.
