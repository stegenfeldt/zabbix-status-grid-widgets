# Changelog

Notable changes are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 1.1.0 - 2026-12-15

### Added

- Scalable group-card Problems links for all three grids, using configured
  host groups and ancestor grouping tags as best-effort native event filters
  instead of compiled host/trigger ID lists. The UI and guides identify the
  approximation; ambiguous or incompatible filters have explained non-links.
  Single-indicator navigation is unchanged.
- An Item grid option to hide items without a recent value.
- Compact view for displaying indicators without group cards or rollups.
- Item grid sorting by item name or latest raw value, ascending or descending;
  status-first remains the default.
- Host selection and wildcard host-name filters in Trigger and Item grids.

### Changed

- Organize each grid's configuration into expandable sections and place Item
  value thresholds beside the color mode. Existing saved settings are retained.

### Fixed

- Expand group cards to fill the available widget height.
- Avoid unnecessary empty height in virtualized indicator lists.
- Expand virtualized group lists into available space and reflow indicators
  when their size or the widget dimensions change.
- Item threshold color pickers initialize Zabbix's shared palette when the
  widget settings open, rather than depending on a previously opened picker.

### Added

- Scalable group-card Problems links for all three grids, using configured
  host groups and ancestor grouping tags as best-effort native event filters
  instead of compiled host/trigger ID lists. The UI and guides identify the
  approximation; ambiguous or incompatible filters have explained non-links.
  Single-indicator navigation is unchanged.
- An Item grid option to hide items without a recent value.
- Compact view for displaying indicators without group cards or rollups.
- Item grid sorting by item name or latest raw value, ascending or descending;
  status-first remains the default.
- Host selection and wildcard host-name filters in Trigger and Item grids.

### Changed

- Organize each grid's configuration into expandable sections and place Item
  value thresholds beside the color mode. Existing saved settings are retained.

### Fixed

- Expand group cards to fill the available widget height.
- Avoid unnecessary empty height in virtualized indicator lists.
- Expand virtualized group lists into available space and reflow indicators
  when their size or the widget dimensions change.
- Item threshold color pickers initialize Zabbix's shared palette when the
  widget settings open, rather than depending on a previously opened picker.

## 1.0.1 - 2026-12-11

### Added

- Ubuntu and RHEL installation guides covering Apache, Nginx, and manual and
  scripted installation.
- Controls to hide, dim or show maintenance indicators and include manually
  suppressed problems.

### Changed

- Maintenance indicators are hidden and manually suppressed problems ignored
  by default, including in existing widgets.
- Dimmed indicators count in groups but do not affect group status.
- Multi-host triggers follow Zabbix's all-host maintenance rule; maintenance
  suppression takes precedence when a problem is also manually suppressed.

### Fixed

- Problem-based grid legends and status labels use configured Zabbix severity
  names.

## 1.0.0 - 2026-12-08

First stable release. Host, Trigger and Item status grids were tested with
Zabbix 7.4.16 and 8.0.0 in Microsoft Edge.

### Added

- User guides and screenshots for Host, Trigger and Item status grids.
- GitHub Pages documentation using Just the Docs with automatic light/dark colors.
- Contributor guidance for the Git workflow and commit message format.
- Make targets for building, testing, dependency setup and release SBOMs.

### Changed

- Position indicator previews beside the indicator in all three grids.
- Package tracked module files only, excluding local untracked files.
- Identify `stegenfeldt` as the author in widget manifests.
- Let Item grid clicks open Problems, open History, or select without navigation,
  independently of the coloring mode.
- Open Graph by default for numeric Item grid history links.

### Fixed

- Resolve Host grid hover text with the Zabbix 8.0 macro resolver.

## 1.0.0-rc.3 - 2026-12-07

### Added

- Item status grid with related-problem and value-threshold coloring.
- Include host, linked-template and item tags in Trigger grid grouping by default.
- Filter Trigger grid indicators by a wildcard trigger-name pattern.
- Filter Trigger grid indicators by host and linked-template tags.

### Changed

- Default indicator size to 24 pixels and OK color to `#9CCC65`.

## 1.0.0-rc.2 - 2026-12-07

### Added

- Trigger status grid with trigger-tag grouping, problem filters and host broadcasts.
- MIT license, versioning guidance and AI declaration.
- Placeholder for Item status grid.
- Architecture decision index and successor records.

### Changed

- Rename the Host status grid module directory to `zabbix_host_status_grid`.
- Package implemented widget modules together and include the license.
- Remove the obsolete prototype and appliance setup.

## 1.0.0-rc.1 - 2026-12-07

Initial release candidate.

### Added

- Host status grid with tag-based grouping, severity indicators and problem filters.
- Responsive layouts, host selection broadcasts and links to filtered Problems.
- Configurable hover text, indicator appearance, legend and OK color.
- Dashboard viewer permissions, configurable limits and client-side virtualization.
