.DEFAULT_GOAL := build

VERSION := $(shell node -p "require('./package.json').version")
PACKAGE := dist/zabbix-status-grid-$(VERSION).zip
SBOM := dist/zabbix-status-grid-$(VERSION).spdx.json

.PHONY: build deps reset-deps test sbom

build:
	npm run package

deps:
	npm ci

reset-deps:
	npm ci

test:
	npm test

sbom: build
	@command -v syft >/dev/null 2>&1 || { echo "Install Syft to generate an SBOM." >&2; exit 1; }
	@tmp="$(SBOM).tmp"; trap 'rm -f "$$tmp"' 0 1 2 15; \
		syft scan "$(PACKAGE)" --config .syft.yaml --source-name zabbix-status-grid \
			--source-version "$(VERSION)" -o "spdx-json=$$tmp" && \
		mv "$$tmp" "$(SBOM)"
	@echo "Created $(SBOM)"
