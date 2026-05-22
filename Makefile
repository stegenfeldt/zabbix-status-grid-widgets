# Dev container management
.PHONY: dev-up dev-down dev-status logs ci

dev-up:
	docker-compose up -d

dev-down:
	docker-compose down

dev-status:
	docker-compose ps

logs:
	docker-compose logs -f

ci: dev-up
	@echo "CI target: ensure zabbix running on http://localhost:8080"
