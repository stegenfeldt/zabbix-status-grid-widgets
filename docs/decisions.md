# Decisions

- 2026-05-22: Fetched Zabbix developer modules page and saved local raw copy at .copilot/cache/zabbix_devel_modules.raw.md. Condensed guide created at docs/zabbix-developer-guide.md. Source metadata at docs/zabbix-docs-source.txt. — actor: copilot
- 2026-05-22: Enforced agent dialog policy: default caveman full. Skills required: /handoff, /grill-me, /grill-with-docs. Agents should suggest installation if missing. — actor: copilot
- 2026-05-22: Added Copilot setup steps workflow to preinstall Node.js and Playwright for browser testing. File: .github/workflows/copilot-setup-steps.yml — actor: copilot

Add future entries with date, actor, short summary, rationale.
- 2026-05-22: Added local dev container management for Zabbix using docker-compose. Files: docker-compose.yml, Makefile, docs/dev-container.md. Default MCP/CI target: http://localhost:8080. — actor: copilot
- 2026-05-22: Organization standard uses podman. Updated Makefile to prefer podman-compose when available and docs/dev-container.md with podman instructions. — actor: copilot
