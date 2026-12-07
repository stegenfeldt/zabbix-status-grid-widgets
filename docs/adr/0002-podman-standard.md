# ADR 0002 — Prefer podman/podman-compose for local dev

Status: Superseded

The repository no longer ships the appliance compose setup or its Makefile.
An existing Zabbix 7.4 instance can be used for development instead.

Context

- Organization standard: podman used instead of Docker. Local mac has podman machine available.
- Need consistent local dev environment for CI and MCP tests.

Decision

- Prefer podman/podman-compose for local dev. Makefile should attempt podman-compose first and fall back to docker-compose.
- Document podman machine start steps in docs/dev-container.md.

Consequences

- Aligns with organizational tooling.
- Requires contributors to have podman or docker available.

Date: 2026-05-22
Author: Copilot
