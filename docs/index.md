---
title: Home
nav_order: 1
---

# Zabbix status grids

Zabbix status grids are dashboard widgets for monitored hosts, triggers and
items. Each widget groups indicators by tags and shows status at a glance.

- [Host status grid](guides/host-status-grid.md)
- [Trigger status grid](guides/trigger-status-grid.md)
- [Item status grid](guides/item-status-grid.md)

## Install

1. Extract the desired widget directories from the suite package into the
   Zabbix frontend's `modules/` directory. Each widget works independently.
2. In Zabbix, open **Administration → General → Modules**, scan the directory,
   and enable the desired status grids.
3. Add a status grid widget to a dashboard and configure its tag layers.

For detailed package installation, see the [Ubuntu guide](guides/install-ubuntu.md)
or [RHEL guide](guides/install-rhel.md). Each covers Apache and Nginx.

The widgets were tested with Zabbix 7.4.16 and 8.0.0. Dashboard viewers need
permission to view the displayed hosts, triggers and items, as well as any
linked pages.

If upgrading from the former `zabbix_status_grid/` directory, disable the old
module, replace that directory with `zabbix_host_status_grid/`, then scan and
enable **Host status grid** again. The widget ID stays `zabbix_status_grid`,
so existing dashboard configurations remain compatible.
