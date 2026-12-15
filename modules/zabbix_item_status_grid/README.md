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

Choose **On click** to open filtered Problems, open item History, or Select only.
This choice is independent of the coloring mode. History opens Graph for
numeric items, or Values for non-numeric items and mixed groups. Indicator
Problems links use related triggers and problem tag filters; without related
triggers, clicking an indicator only selects it. Group Problems links instead
use host groups and ancestor grouping tags as native event-tag filters,
without trigger-ID lists. This is approximate: other source filters, grouping
rules and caps are not applied. Compatible problem filters are retained;
missing-tag and incompatible-filter headings explain why they have no link.
History card links still use item IDs and can exceed URL-length limits.
Indicator selection publishes the item and its host as dashboard data sources.

When creating dashboards through the API, give the Item grid widget a
`reference` field so other widgets can use it as an item or host source.

Existing widgets retain their On click choice: disabled navigation becomes
Select only; otherwise related-problem widgets open Problems and threshold
widgets open History.

The indicator limit defaults to Zabbix's GUI search and filter limit. The widget
warns when this source limit truncates results. Size defaults to 24 pixels and
the OK/base color to `#9CCC65`.
