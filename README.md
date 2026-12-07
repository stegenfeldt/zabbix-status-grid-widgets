# Zabbix Status Grid

A Zabbix 7.4 dashboard widget that displays monitored hosts as severity-colored
indicators grouped by ordered host-tag layers. The widget uses the Zabbix
frontend API under the current viewer's session; it does not store API tokens
or require an external service.

## Build and test

```sh
npm test
npm run package
```

The browser tests require Playwright's Chromium (`npx playwright install chromium`).

The package command creates
`dist/zabbix-status-grid-0.1.0.zip`. The archive contains the
`zabbix_status_grid/` module directory at its root.

## Install

1. Extract `zabbix_status_grid/` into the Zabbix frontend's `modules/`
   directory.
2. In Zabbix, open **Administration → General → Modules**, scan the directory,
   and enable **Status grid**.
3. Add a **Status grid** widget to a dashboard and configure its tag layers.

The widget needs a Zabbix 7.4 frontend. Each dashboard viewer must have
permission to view the hosts and triggers displayed by the widget.

## Configuration and behavior

- **Host groups** optionally limit the host set. Empty means all monitored
  hosts visible to the viewer.
- **Tag keys** is a comma-separated ordered list; each key adds a nested
  grouping layer. The initial value matches the included simulated hosts:
  `sim-dc,sim-rack,role`.
- Enable **Show tag names in group headings** to include the key alongside
  each value.
- **Problem tags** filters active problems using Zabbix's tag operators and
  And/Or or Or evaluation. Empty filters include all active problems; hosts
  with no matching problems appear as OK.
- **Maximum columns** caps top-level groups at 1–8 equal-width columns
  (default 4). The layout reduces column count as the widget narrows; nested
  groups flow into cards when their container has enough width.
- Hosts missing a selected tag are hidden by default. Enable **Show hosts with
  missing tags** to place them under an **(Unspecified)** group.
- Hosts with multiple values for a tag are shown under their first sorted value by
  default. Enable **Show hosts in every matching tag value** to duplicate them
  into each matching branch.
- The most severe matching active problem determines each host's color and each
  grouping header's severity marker. Hosts with no active problems use the OK
  color. Hovering shows the host and top problem; selecting an indicator opens
  the Problems view filtered to that host and the widget's problem tags in a
  new tab when the viewer has Problems-page access.
- Severity sorting is applied within groups. Large host groups are
  virtualized; the configurable indicator cap defaults to 2,000.
- Refresh runs at the Zabbix widget's 60-second default.

The older standalone `mock.html` remains as a visual prototype; it is not part
of the deployable module.
