# Dev container (Zabbix) — compact

Default dev target: podman/podman-compose (mac podman machine expected).

Quick commands

- make dev-up   # uses podman-compose if present, else docker-compose
- make dev-down
- make dev-status
- make logs

Service: http://localhost:8080

Notes

- Image: zabbix/zabbix-appliance:latest
- Healthcheck present; CI should wait for healthy before tests.
- Start podman machine first: `podman machine start`.
