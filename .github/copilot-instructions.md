# Copilot instructions — zabbix-status-grid-widget (compact)

Purpose: quick reference for Copilot agents—build/test detection, architecture signals, agent rules.

Build/test/lint

- Look for scripts in: package.json, pyproject.toml, Makefile, go.mod, Cargo.toml, .github/workflows.
- Quick single-test commands by ecosystem: Jest, Vitest, pytest, go test, cargo test. Prefer repo scripts (npm run/make).

Architecture signals

- Frontend widget: package.json, src/, public/, index.html
- Backend: src/, main.go, cmd/, pyproject.toml
- Containers: Dockerfile, docker-compose.yml, podman-compose.yml (org standard: podman)
- Read README.md first for project intent.

Agent-mode, skills, cache

- Default mode: caveman full. Toggle `/caveman lite|full|ultra` or `stop caveman`.
- Required skills: /handoff, /grill-me, /grill-with-docs. If missing, suggest install command.
- Cache raw docs: .copilot/cache/. Condensed guides: docs/*.md. Metadata: docs/*-source.txt.
- Persist decisions: docs/decisions.md. ADRs: adr/*.md.

Operational rules

- On first run, fetch Zabbix dev docs, save raw to .copilot/cache/, condensed to docs/zabbix-developer-guide.md, metadata in docs/*-source.txt.
- Use ADRs for significant/non-obvious architectural decisions (see adr/0001-use-adrs.md). ADRs mutable within commit, immutable between commits; supersede via new ADR.
- Prefer podman/podman-compose locally; Makefile tries podman-compose then docker-compose.
- Propose branch name, commit message, PR description when changing code. Follow CONTRIBUTING.md if present.

Maintenance

- Update when repo adds CI, package manifests, or frameworks.
- Keep instructions short; link to cached sources for details.
