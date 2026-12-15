---
title: Trigger status grid
nav_order: 3
---

# Trigger status grid

Trigger status grid shows monitored triggers as severity-colored indicators.
Its grouping can combine trigger tags with tags from associated hosts, linked
templates and trigger items.

![Trigger status grid grouped by data center and role](images/trigger-grid.png)

## Set up

1. [Install and enable](../index.md#install) Trigger status grid.
2. Edit a dashboard, add a widget, and select **Trigger status grid**.
3. Optionally filter by **Host groups**, **Host patterns**, **Host tags**,
   **Trigger name pattern** and **Trigger tags**.
4. Enter comma-separated **Trigger tag keys (in layer order)**, such as
   `sim-dc,role`, to create nested groups.
5. Configure the remaining options, add the widget, and save the dashboard.

The dialog has five expandable sections, open initially: **Data selection**
for host and trigger filters; **Status and colors** for problem filters,
maintenance and OK color; **Grouping and sorting** for tag layers and grouping
options; **Display** for layout and appearance; and **Interaction and limits**
for click behavior, hover text and the source limit.

## Filter and group

**Host patterns** accepts selected hosts and visible host-name patterns; `*`
matches any number of characters. Multiple patterns match any host satisfying
one of them. Host-tag filtering includes tags inherited from linked templates.
A multi-host trigger matches when any associated host matches the host-group,
host-pattern and host-tag filters. **Trigger tags** filter trigger tags only.
Tag conditions use the selected And/Or or Or evaluation.

The name pattern matches the entire stored trigger name, case-insensitively.
For example, `*memory*` matches names containing `memory`; `memory` matches
only that entire name. `*` matches any number of characters. Macros in trigger
names are not expanded for this filter.

**Problem tags** filter active problems used for status, not the source
triggers. A trigger without matching problems appears as OK. Grouping includes
host, linked-template and item tags by default; disable **Include host,
template and item tags in grouping** to use trigger tags alone.

**Triggers in maintenance** defaults to **Hide**; choose **Dim** or **Show**
to keep their indicators. A multi-host trigger is treated as in maintenance
when all hosts used in its expression are in maintenance, following Zabbix's
problem-suppression host rule. Dimmed indicators count in groups but do not
affect group severity. **Include manually suppressed problems** is off by
default. Maintenance-suppressed problems remain eligible when their indicators
are shown, even if they are also manually suppressed: maintenance takes
precedence. Existing widgets adopt these defaults.

Triggers missing a grouping tag are hidden unless **Show triggers with
missing tags** is enabled. Multiple values use the first sorted value unless
**Show triggers in every matching tag value** is enabled. Grouping does not
filter the source: **Maximum indicators**, under **Interaction and limits**,
applies before grouping and defaults to Zabbix's **Limit for search and filter
results**. Narrow the source filters or raise the limit if the widget warns
that results were truncated.

Enable **Compact view** to combine indicators into one grid without group
cards, headings or rollups. It works best with a single group. Grouping
settings still control which indicators appear and whether triggers are
repeated; group counts and card links are unavailable in this view.

## Use the grid

Each indicator and group marker shows the highest matching active-problem
severity, or OK when none matches. Hover or focus an indicator for its offset
preview. The severity legend and indicator labels use names configured in
**Administration → General → Trigger displaying options**.
**Hover text** defaults to `{HOST.NAME}: {TRIGGER.NAME}` and supports host,
item and user macros and macro functions supported in trigger descriptions.
Macro functions around `{TRIGGER.NAME}` are not supported.

Click an indicator to open Problems for that trigger and configured problem
tags. Group cards instead use configured host groups and ancestor grouping
tags as native **event-tag** filters, without trigger-ID lists. This is a
best-effort approximation, not the displayed trigger set: inherited/current
entity tags can differ from event tags, and other source filters and limits
are not applied. The footer explains the difference; unavailable headings
explain why on focus or hover.

Disable **Open Problems when clicked** to select without navigating.
Problems links require access to that page and may include suppressed
problems excluded from widget severity. See
[Problems navigation](problems-navigation.md) for filter-combination rules
and limitations.

Selection publishes the first associated host and all associated hosts to
compatible dashboard widgets. Configure the receiving widget to use this grid
as its host source. Zabbix does not provide a trigger dashboard output type.
When another widget refers to the grid, the first visible trigger is initially
selected.

## Appearance and troubleshooting

Show counts, tag names and the legend as needed. Under **Display**, adjust
pattern overlays, shape, indicator size (4–128 pixels, default 24) and maximum
columns (1–8, default 4). Set the OK color (default `#9CCC65`) in **Status and
colors**. Columns adapt to available width, and group cards expand to fill
available height.

Large indicator lists no longer reserve a fixed height when their rows need
less space. Larger widgets still fill available height; scroll when content
exceeds the available space.

If triggers are missing, check viewer permissions, source filters, grouping
tags and the indicator limit. If a trigger appears OK unexpectedly, check
the problem-tag filter.
