# ADR 0007 — Default the indicator limit to the Zabbix GUI setting

Status: Accepted
Date: 2026-12-07
Supersedes: ADR 0004's fixed indicator-limit default

The Host status grid's configurable indicator limit defaults to Zabbix's
**Limit for search and filter results** GUI setting instead of a fixed 2,000.
This keeps the default aligned with the instance's configured search limit
while allowing an explicit per-widget override.
