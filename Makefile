# Dev container management
.PHONY: dev-up dev-down dev-status logs ci

# prefer podman-compose when available; fall back to docker-compose
PODMAN_COMPOSE := $(shell command -v podman-compose 2>/dev/null || echo "")
COMPOSE := $(if $(PODMAN_COMPOSE),podman-compose,docker-compose)

dev-up:
	$(COMPOSE) up -d

dev-down:
	$(COMPOSE) down

dev-status:
	$(COMPOSE) ps

logs:
	$(COMPOSE) logs -f

ci: dev-up
	@echo "CI target: ensure zabbix running on http://localhost:8080"
