# ADR 0004 — Implement as a native Zabbix dashboard widget

Status: Accepted
Date: 2026-12-07
Supersedes: ADR 0003's client-side polling direction

## Context

The status grid must be deployable to Zabbix 7.4 instances, respect each
viewer’s host permissions, and work without a separate service or browser-held
API token. The earlier hybrid-fetch decision left the primary integration
choice open.

## Decision

Package the status grid as a Zabbix frontend widget module. Fetch monitored
hosts, tags, and active triggers through the Zabbix frontend API in the
dashboard widget action. Use the Zabbix widget refresh cycle (60 seconds by
default), client-side virtualization for large groups, and a configurable
indicator cap that defaults to Zabbix's GUI search and filter limit.

## Consequences

- Host and trigger visibility follows the current Zabbix user's permissions.
- No separate backend, cross-origin configuration, or stored API credential
  is needed.
- Deployments require a compatible Zabbix frontend and a module installation.
- Server-side caching/aggregation is deferred unless production-scale testing
  demonstrates a need.
