# Copilot instructions — zabbix-status-grid-widget

Purpose

This file gives guidance to future Copilot (and similar AI assistants) sessions so they can quickly understand the repository, find build/test/lint commands, and follow repository-specific conventions.

1) Build, test, and lint commands

- Current repository state: no build/test/lint configuration files were detected at the time this file was created.
- How to discover commands (search in this order):
  - package.json (npm/yarn) — look for "scripts" (test, build, lint)
  - pyproject.toml, setup.cfg, setup.py, requirements.txt (Python; look for pytest, tox, poetry)
  - Makefile (make test / make build)
  - go.mod (Go), Cargo.toml (Rust), Gemfile (Ruby)
  - .github/workflows/* — CI workflows often show the commands used
  - Dockerfile — may show build/run steps

- Single-test examples (use when project type inferred):
  - Node / Jest: npm test -- -t "<test name>" or npx jest -t "<test name>"
  - Node / Vitest: npx vitest -t "<test name>" or npm run test -- -t "<test name>"
  - Python / pytest: pytest path/to/test_file.py::test_name -k test_name
  - Go: go test ./... -run TestName
  - Rust: cargo test test_name

- If Copilot finds scripts in package.json or equivalent, prefer using those scripts (npm run <script>, poetry run <tool>, make <target>) rather than calling tools directly.

2) High-level architecture (how to infer for this repo)

- No source files were present when this was created. Use the following signals to infer architecture when code is added:
  - package.json / src/ / public/ / index.html / webpack.config.js → frontend JS app or widget
  - src/, main.go, cmd/ → Go service or CLI
  - pyproject.toml, src/, app.py → Python package or app
  - Cargo.toml, src/ → Rust crate
  - Container files (Dockerfile, docker-compose.yml, podman-compose.yml) → containerized service. Organization standard: prefer podman/podman-compose.
  - README.md often contains the single-source summary — read it first
  - .github/workflows/* shows CI targets and test matrix for supported runtimes

- For Zabbix widgets specifically: expect a small frontend bundle (JS/CSS), a README with installation instructions, and example images or JSON describing Zabbix dashboard integration. If those appear, prefer the README as canonical usage documentation.

3) Key conventions and repo signals

- Look for these files in priority order for conventions and rules:
  - CONTRIBUTING.md, README.md — onboarding and contribution rules
  - CLAUDE.md, AGENTS.md, CONVENTIONS.md, AIDER_CONVENTIONS.md — assistant-specific guidance
  - .cursorrules, .windsurfrules, .clinerules, .cursorrules, .cursor/rules/ — incorporate any stated assistant constraints
  - .github/workflows/* — CI steps often document lint/build/test commands

- When making changes, follow repository-local scripts (npm scripts, Makefile targets, poetry scripts) rather than inventing commands.

- Branching / PR signals:
  - Prefer creating a branch and submitting a PR that references README/CONTRIBUTING for workflow. If CI is present, ensure changes pass the CI matrix shown in .github/workflows.

4) How Copilot should behave in this repo

- Detect project type first by locating package.json / pyproject.toml / go.mod / Cargo.toml / Dockerfile / .github/workflows.
- Use repository scripts and CI workflows as the authoritative source for build/test/lint commands.
- If no instructions or scripts exist, create minimal reproducible scripts (package.json scripts, Makefile targets, or a short README section) and mention them in the PR/commit message for reviewer visibility.
- When adding new top-level tools (test framework, bundler), add a one-line example for running a single test and the full test suite in README.md.

5) Files for assistant to merge into future guidance

- If any of these files are added, update this copilot-instructions.md accordingly: README.md, CONTRIBUTING.md, package.json, pyproject.toml, Makefile, .github/workflows/*, CLAUDE.md, AGENTS.md, CONVENTIONS.md

---

Agent-mode and skills

- Default agent dialog: caveman full. All agent responses terse, no filler, follow caveman skill rules. To change level: use `/caveman lite|full|ultra` or `stop caveman` to revert to normal.
- Agents must check presence of skills: `/handoff`, `/grill-me`, `/grill-with-docs`. If any missing, suggest installation with short command or link (e.g., "Install skill: /grill-me").

Zabbix docs and local condensation

- Agents must read official developer docs: https://www.zabbix.com/documentation/current/en/devel/modules
- Store condensed copy at: docs/zabbix-developer-guide.md (agent-consumable). Keep source metadata at docs/zabbix-docs-source.txt (URL, fetch date, digest).
- Update condensed file when upstream changes; note update in docs/decisions.md with date and reason.

Local knowledge, decisions, cache

- Persist all agent knowledge, decisions, and policies inside repo (do not use external storage):
  - docs/decisions.md — decision entries: date, actor, summary, rationale
  - docs/policies.md — dialog/policy rules (e.g., caveman settings, auto-clarity exceptions)
  - .copilot/cache/ — raw fetched pages, parsed artifacts, temporary summaries
- Cache files under .copilot/cache/ only. Add .gitignore entries if needed but keep files local.

Operational rules

- On first run, agent should fetch Zabbix dev docs, generate docs/zabbix-developer-guide.md (concise, linkable sections), and save source metadata.
- Agents must suggest installing missing skills with exact install command or link. Example output: "Skill missing: /grill-me. Suggest: install via <install-instruction>".
- Agents must prefer repo-local scripts and CI workflows for build/test/lint commands.
- Prefer podman/podman-compose for local dev. Makefile attempts podman-compose first, falls back to docker-compose.
- When making changes, propose branch name, commit, and PR message; follow CONTRIBUTING.md where present.

Maintenance

- Update this copilot-instructions.md when repo gains package.json, CI, or new frameworks.
- Record major design choices in docs/decisions.md.
