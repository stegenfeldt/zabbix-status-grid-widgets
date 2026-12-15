# Zabbix status grids

A suite of Zabbix dashboard widgets, tested with Zabbix 7.4.16 and 8.0.0:

- [Host status grid](docs/guides/host-status-grid.md) displays monitored hosts
  as severity-colored indicators.
- [Trigger status grid](docs/guides/trigger-status-grid.md) displays
  monitored triggers as severity-colored indicators.
- [Item status grid](docs/guides/item-status-grid.md) displays
  monitored items by related problems or value thresholds.

Host status grid groups hosts by ordered tag layers. It uses the Zabbix
frontend API under the viewer's session; it stores no API tokens and needs no
external service.

Zabbix registers one widget type per module manifest. Each widget has its own
module directory. The host module ID remains unchanged for existing dashboards.

See the Zabbix 7.4 [module manifest documentation](https://www.zabbix.com/documentation/7.4/en/devel/modules/file_structure/manifest)
for the widget module structure.

## Build and test

Install Git, Make, Node.js, npm, `zip` and `unzip`, then run:

```sh
make deps
make test
make build
```

`make reset-deps` reinstalls locked npm dependencies with `npm ci`, replacing
the local `node_modules/` directory. It does not reset Playwright browsers.
The browser tests require Playwright's Chromium (`npx playwright install chromium`).

To run the optional live Trigger grid tests, set `ZABBIX_GRID_TEST_URL`
(with a trailing slash), `ZABBIX_GRID_TEST_TOKEN`, `ZABBIX_GRID_TEST_USER` and
`ZABBIX_GRID_TEST_PASSWORD`, then run
`node --test test/trigger-grid.integration.test.js`. Use a development
instance with host, template and item tags and several monitored triggers
containing "memory". The tests create and delete temporary dashboards and a
multi-host trigger using existing `sim.clock` items.

Run `node --test test/item-grid.integration.test.js` with the same variables
to test Item grid against a monitored `sim-lab` host with inherited template
tags. The test creates temporary trapper items, triggers, problems and a
dashboard, then deletes the dashboard, triggers and items. The maintenance
test also creates temporary hosts, a host group and a maintenance period, and
manually suppresses a test problem. Run these tests only on a development
instance where those changes are acceptable.

For the read-only Simulation group-link test, set `ZABBIX_GRID_TEST_URL`,
`ZABBIX_GRID_TEST_USER`, `ZABBIX_GRID_TEST_PASSWORD` and
`ZABBIX_GRID_TEST_GROUP_DASHBOARD_ID`, then run
`node --test test/group-problems.integration.test.js`. The dashboard fixture
must contain a Host grid using host group Simulation (`23`), grouping keys
`sim-dc,role`, visible tag names and a `sim-dc: 1` → `role: database` card.
The local example is dashboard `410`; no API token is needed. The test only
browses the dashboard and Problems, updating the logged-in user's native
Problems filter preferences but not dashboard or monitoring objects.

The package command creates
`dist/zabbix-status-grid-1.1.0.zip`. It contains the license, changelog and
all three module directories at its root.
The package includes tracked module files from the working tree; stage new
module files before building. It does not include untracked or ignored files.

To generate an SPDX JSON SBOM for the actual package, install
[Syft](https://github.com/anchore/syft), then run `make sbom`. This rebuilds
the package and writes `dist/zabbix-status-grid-1.1.0.spdx.json` beside
it. Attach both files to the release. The SBOM lists packaged files and
discovered components, not development dependencies or the customer's Zabbix
installation. Review it for components automatic detection may have missed.
Rebuilding the package removes its old SBOM; run `make sbom` to regenerate it.

## Install

1. Extract the desired widget directories into the Zabbix frontend's `modules/`
   directory. Each packaged widget works independently.
2. In Zabbix, open **Administration → General → Modules**, scan the directory,
   and enable the desired status grids.
3. Add a status grid widget to a dashboard and configure its tag layers.

For detailed package installation, see the
[Ubuntu guide](docs/guides/install-ubuntu.md) or
[RHEL guide](docs/guides/install-rhel.md). Each covers Apache and Nginx.

The widgets were tested with Zabbix 7.4.16 and 8.0.0. Dashboard viewers need
permission to view the displayed hosts, triggers and items, as well as any
linked pages.

Maintenance indicators are hidden by default; each widget can dim or show
them instead. Manually suppressed problems are ignored by default. These
defaults also apply to existing widgets; see the widget guides for precedence
and group-status behavior.

If upgrading from the former `zabbix_status_grid/` directory, disable the old
module, replace that directory with `zabbix_host_status_grid/`, then scan and
enable **Host status grid** again. The widget ID stays `zabbix_status_grid`,
so existing dashboard configurations remain compatible.

## Host configuration and behavior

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
  color. Hovering or focusing an indicator shows an offset status preview with
  the host name and top problem.
- **Show legend** controls the severity legend (shown by default).
  **Status and colors → OK color** defaults to `#9CCC65` and can be changed.
- **Interaction and limits → Hover text** controls the preview label and
  defaults to `{HOST.NAME}`. It supports the host, interface and inventory
  macros available to the Top hosts text column, user macros and macro
  functions (for example `{{HOST.NAME}.regsub("^(.*)$", "\1")}`). Item
  macros are not supported because indicators represent hosts, not items.
- Group cards open approximate native Problems filters using configured host
  groups and ancestor grouping tags mapped to **event tags**, without compiled
  host/trigger ID lists. Other source filters, grouping rules and caps are not
  reproduced. Compatible problem filters are retained; unavailable headings
  explain why on focus or hover. See [Problems navigation](docs/guides/problems-navigation.md).
  Indicators keep their existing host-specific Problems links and problem-tag
  evaluation. Both require Problems-page access. Disable **Open Problems when
  clicked** to select hosts without opening pages.
- The selected host is published as a dashboard data source. Configure other
  compatible widgets to use this Host status grid as their host source. When another
  widget refers to it, the first visible host is selected until another is
  chosen; selections persist across widget refreshes.
- Widgets created before host selection was added need to be removed and
  added again to receive a dashboard reference for other widgets.
- Severity sorting is applied within groups. Large host groups are
  virtualized; the configurable indicator cap defaults to Zabbix's **Limit for
  search and filter results** GUI setting.
- **Indicator size** defaults to 24 pixels, supports 4–128 pixels and reflows
  indicators to fit their available width.
- Refresh runs at the Zabbix widget's 60-second default.

Existing widgets without explicit size or OK color values adopt these defaults;
saved overrides remain.

## Publish documentation

In the repository's **Settings → Pages**, choose **Deploy from a branch** and
select the publishing branch and its `/docs` folder. GitHub Pages builds the
site with Jekyll and Just the Docs. The site follows the visitor's light or
dark system preference. It publishes the user guides; development notes and
ADRs remain in the repository.

## Project information

- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md)
- [Documentation home](docs/index.md)
- [Versioning](docs/versioning/README.md)
- [Architecture decisions](docs/adr/README.md)
- [MIT license](LICENSE)

Zabbix is licensed under AGPLv3. MIT is compatible with AGPLv3, but Zabbix
and any covered combined distribution remain subject to their own license
obligations. See [Zabbix licensing](https://www.zabbix.com/license).

## AI declaration

This project was developed with assistance from GitHub Copilot. It contains
AI-assisted code and documentation.
