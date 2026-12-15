---
title: Item status grid
nav_order: 4
---

# Item status grid

Item status grid shows monitored items as indicators colored by related
problems or by their latest numeric values.

![Item status grid colored by related problems](images/item-grid.png)

## Set up

1. [Install and enable](../index.md#install) Item status grid.
2. Edit a dashboard, add a widget, and select **Item status grid**.
3. Optionally filter by **Host groups**, **Host patterns**, **Host tags**,
   **Item name pattern** and **Item tags**.
4. Enter comma-separated **Item tag keys (in layer order)**, such as
   `sim-dc,role`, to create nested groups.
5. Choose **Color by**, configure its options, and choose **On click**.
6. Add the widget and save the dashboard.

The dialog has five expandable sections, open initially: **Data selection**
for host and item filters; **Status and colors** for color mode, thresholds,
problem filters, maintenance and base color; **Grouping and sorting** for tag
layers and item order; **Display** for layout and appearance; and
**Interaction and limits** for click behavior, hover text and the source limit.

## Filter and group

**Host patterns** accepts selected hosts and visible host-name patterns; `*`
matches any number of characters. Multiple patterns match any host satisfying
one of them. Host patterns, host groups and host tags combine to filter the
same host. Host-tag filtering includes tags inherited from linked templates.
The item-name pattern matches the entire resolved item name, case-insensitively: `*CPU*`
matches names containing `CPU`, while `CPU` matches only that entire name.
`*` matches any number of characters. Tag conditions use the selected And/Or
or Or evaluation.

Enable **Hide items without recent data** to exclude items without a value
within Zabbix's configured history period. This also hides items with related
problems when they have no recent value. Items with recent non-numeric values
or unsupported status are not excluded solely for those reasons. The option
defaults to off and applies before **Maximum indicators**.

Grouping uses item tags and, by default, host and linked-template tags. Disable
**Include host and template tags in grouping** to use only item tags. Items
missing a grouping tag are hidden unless **Show items with missing tags** is
enabled. Multiple values use the first sorted value unless **Show items in
every matching tag value** is enabled.

Grouping is not a source filter. **Maximum indicators**, under **Interaction
and limits**, limits source items before grouping and defaults to Zabbix's
**Limit for search and filter results**. Narrow the source filters or raise
the limit if the widget warns that results were truncated.

Enable **Compact view** to combine indicators into one grid without group
cards, headings or rollups. It works best with a single group. Grouping
settings still control which indicators appear and whether items are repeated;
group counts and card links are unavailable in this view.

## Sort indicators

**Sort indicators** orders items within each group, including in compact
view. **Status (highest first)** is the default for new and existing widgets.
Choose ascending or descending **Item name** or **Value** to sort independently
of status; group headings are ordered by label when not truncated. Names use the
resolved item name and natural ordering (for example, `disk 2` before
`disk 10`).

Value sorting uses the latest raw value within the configured history period,
in either color mode. Numeric values are compared numerically and appear
before text values in both directions. Items without a recent value appear
last, also in both directions. Equal values are ordered by item name and host.
Source and display limits can exclude matching items before all results can
be shown; sorting does not retrieve items beyond the source limit.

![Item grids comparing status, name and value sorting using simulated data](images/item-sorting.png)

## Choose colors

**Related problems** uses the highest severity of matching active problems from
monitored triggers referencing the item. **Related trigger tags** and
**Problem tags** filter those problems, not the source items. A matching
problem takes precedence over unavailable item data. Without a matching
problem, an unsupported item or an item without a recent value is **Unknown**.
In **Related problems** mode, severity labels use names configured in
**Administration → General → Trigger displaying options**.

**Items in maintenance** defaults to **Hide**; choose **Dim** or **Show** to
keep items whose hosts are in maintenance. Dimmed indicators count in groups
but do not affect group status. **Include manually suppressed problems** is
off by default and applies only to related-problem coloring. Maintenance-
suppressed problems remain eligible when their indicators are shown, even if
they are also manually suppressed: maintenance takes precedence. Existing
widgets adopt these defaults.

**Value thresholds** uses the latest numeric value and the color of the
highest threshold at or below it. Values below the first threshold use the
base color. Add thresholds and optionally enable **Color interpolation** to
blend colors between them. Thresholds do not change Zabbix problems or trigger
state. Unsupported items, missing recent values and non-numeric values are
**Unknown**. Recent means within Zabbix's configured history period.

Under **Status and colors**, select **Color by → Value thresholds**. Add a
threshold, enter its value and select its color swatch to open the palette.
Choose a color and apply it, then apply the widget settings and save the
dashboard.

![Threshold color palette in Item grid settings](images/item-threshold-picker.png)

![Item status grid colored by value thresholds](images/item-thresholds.png)

Unknown indicators use a hatched marker. Group markers show the highest-ranked
displayed item: problems or thresholds take precedence over unknown, which
takes precedence over OK or the base color. Hover or focus an indicator for
an offset preview with its configured item-based macro text, last value and age.

## Click and connect widgets

**On click** is independent of the color mode:

- **Problems** opens filtered Problems for related triggers. If an indicator
  has no related triggers, clicking it only selects the item. Group cards
  instead use configured host groups and the ancestor path as native
  **event-tag** filters, without related-trigger ID lists. This approximation
  can return problems outside the displayed items or miss their problems.
  Other source filters, grouping rules and limits are not applied. Group
  links can exist even if no displayed item has related triggers.
- **History** opens Graph for numeric items, or Values for non-numeric items
  and mixed groups.
- **Select only** selects without opening another page.

Indicator selection publishes both the item and its host as dashboard data
sources. To link a graph, edit the dashboard, add a Graph widget, and configure
an item data set to use the Item status grid as its item source. Save the
dashboard, then select an item in the grid to update the graph. If creating
the dashboard through the API, give the Item grid widget a `reference` field
so other widgets can refer to it.
Linked pages require viewer access. History card links still contain item IDs
and can exceed URL limits; group Problems links scale with filter size rather
than item count. The linked Problems page may include suppressed problems
excluded from widget status. The footer identifies approximate event-tag group
links, and unavailable headings explain why on focus or hover.

See [Problems navigation](problems-navigation.md) for problem-filter
combination rules, missing-tag handling and approximation limits.

## Appearance and troubleshooting

Show counts, tag names and the legend as needed. **Display** controls pattern
overlays, shape, indicator size (4–128 pixels, default 24) and maximum columns
(1–8, default 4). Set the OK/base color (default `#9CCC65`) in **Status and
colors** and **Hover text** in **Interaction and limits**. Columns adapt to
available width, and group cards expand to fill available height.

Large indicator lists no longer reserve a fixed height when their rows need
less space. Larger widgets still fill available height; scroll when content
exceeds the available space.

If items are missing, check viewer permissions, source filters, grouping tags
and the indicator limit. For unexpected Unknown status, check item support,
recent history and, in threshold mode, numeric value type. For unexpected OK
status in related-problem mode, check the related-trigger and problem-tag
filters.

If threshold color pickers fail to open after an upgrade, verify that the
updated Item status grid module is deployed and refresh the browser. Earlier
versions did not initialize Zabbix's shared color palette when opening the
widget settings; the fix initializes it before threshold pickers are used.
