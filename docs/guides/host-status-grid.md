---
title: Host status grid
nav_order: 2
---

# Host status grid

Host status grid shows monitored hosts as indicators grouped by host tags.
Each indicator uses the severity of the host's most severe matching active
problem, or the OK color when there are no matching problems.

![Host status grid grouped by data center and role](images/host-grid.png)

## Set up

1. [Install and enable](../index.md#install) Host status grid.
2. Edit a dashboard, add a widget, and select **Host status grid**.
3. Optionally select **Host groups** to limit the monitored hosts.
4. Enter comma-separated **Tag keys (in layer order)**, such as
   `sim-dc,role`. Each key adds a nested grouping layer. Replace the default
   `sim-dc,sim-rack,role` with tags used by your hosts.
5. Configure the remaining options, add the widget, and save the dashboard.

The dialog has five expandable sections, open initially: **Data selection**
for source hosts; **Status and colors** for problem filters, maintenance and
OK color; **Grouping and sorting** for tag layers and grouping options;
**Display** for layout and appearance; and **Interaction and limits** for
click behavior, hover text and the source limit.

![Host grid configuration sections using simulated tags](images/host-configuration.png)

## Filter and group

**Problem tags** filter active problems, not the host list. A host without
matching problems appears as OK even if it has other active problems. Use
And/Or or Or to combine tag conditions.

**Hosts in maintenance** defaults to **Hide**; choose **Dim** or **Show** to
keep their indicators. Dimmed indicators count in groups but do not affect
group severity. **Include manually suppressed problems** is off by default.
Maintenance-suppressed problems remain eligible when their indicators are
shown, even if they are also manually suppressed: maintenance takes
precedence. Existing widgets adopt these defaults.

Hosts missing a grouping tag are hidden by default. Enable **Show hosts with
missing tags** to include them under **(Unspecified)**. Hosts with multiple
values for a key use the first sorted value by default; enable **Show hosts
in every matching tag value** to show them in each matching branch. Optional
counts and tag names make group headings easier to interpret.

Enable **Compact view** to combine indicators into one grid without group
cards, headings or rollups. It works best with a single group. Grouping
settings still control which indicators appear and whether hosts are repeated;
group counts and card links are unavailable in this view.

**Maximum indicators**, under **Interaction and limits**, limits the source
hosts before grouping. Grouping by tag is not a source filter: choose host
groups or raise the limit if the widget warns that results were truncated.
The default limit is Zabbix's **Limit for search and filter results**.

## Use the grid

Group markers show the highest matching severity in each group. Hover or focus
an indicator to see its host and top problem in an offset preview. **Hover
text** defaults to `{HOST.NAME}` and supports host, interface and inventory
macros, user macros and macro functions, but not item macros.
The severity legend and indicator labels use names configured in
**Administration → General → Trigger displaying options**.

Click an indicator to select its host and open host-filtered Problems.
Group cards instead open approximate Problems filters using configured host
groups and the full ancestor-tag path as **event tags**, without host-ID lists.
This can omit problems or include results outside the displayed card; other
source/grouping rules and limits are not applied. The footer explains the
approximation. Missing-tag cards and incompatible problem-tag expressions
have no link and explain why on focus or hover.

Disable **Open Problems when clicked** to select without navigating.
Problems links require access to that page and may include suppressed
problems excluded from widget severity. See
[Problems navigation](problems-navigation.md) for filter-combination rules,
examples and limitations.

The selected host is available as a dashboard data source for compatible
widgets. Configure the receiving widget to use this grid as its host source.
The first visible host is selected initially when another widget refers to the
grid. Widgets created before host selection was added must be removed and added
again to receive a dashboard reference.

## Appearance and troubleshooting

Use **Show legend**, **Show host counts** and **Show tag names in group
headings** as needed. **Display** controls pattern overlays, square or
circle shape, indicator size (4–128 pixels, default 24) and maximum columns
(1–8, default 4). Set the OK color (default `#9CCC65`) in **Status and
colors**. Columns adapt to available width, and group cards expand to fill
available height.

Large indicator lists no longer reserve a fixed height when their rows need
less space. Larger widgets still fill available height; scroll when content
exceeds the available space.

These grouped and compact examples use simulated hosts and are resized for
illustration:

![Grouped Host grid at a reduced widget height](images/host-grouped-height.png)

![Compact Host grid at a reduced widget height](images/host-compact-height.png)

If hosts are missing, check viewer permissions, host groups, grouping tags and
the source limit. If a host appears OK unexpectedly, check the problem-tag
filter. The widget refreshes at the dashboard's configured interval, normally
60 seconds by default.
