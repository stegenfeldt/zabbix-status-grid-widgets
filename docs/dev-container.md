# Dev container (Zabbix)

Default local dev target for MCP/CI/CD: podman/podman-compose based Zabbix appliance. Podman machine assumed configured on mac.

Quick start

- Start: make dev-up (uses podman-compose if available, falls back to docker-compose)
- Stop: make dev-down
- Status: make dev-status
- Logs: make logs

Service URL: http://localhost:8080 (maps to container port 80)

Notes

- Uses image: zabbix/zabbix-appliance:latest
- Healthcheck included; CI should wait for healthy before running browser tests.
- CI/MCP: target http://localhost:8080 for UI tests (Playwright).
- Ensure podman machine running on mac (`podman machine start`) before `make dev-up`.
