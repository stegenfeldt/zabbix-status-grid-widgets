# ADR 0008 — Package separate widget modules as one suite

Status: Accepted
Date: 2026-12-07
Extends: ADR 0004

Keep Host, Trigger and Item status grids in this repository as separate Zabbix
widget modules. A Zabbix module manifest registers one widget type; separate
modules preserve independent widget identities while one archive simplifies
distribution. Package only modules with manifests. Trigger and Item remain
placeholders until their behavior is defined.

The Host module directory is `zabbix_host_status_grid`; its widget ID remains
`zabbix_status_grid` to preserve existing dashboards.
