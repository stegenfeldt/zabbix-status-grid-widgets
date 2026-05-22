# Agent policies

- Default dialog mode: caveman full. Change via `/caveman lite|full|ultra` or `stop caveman`.
- Agents must check for skills `/handoff`, `/grill-me`, `/grill-with-docs`. If missing, suggest installation command or link.
- All fetched docs cached under .copilot/cache/. Condensed guides live in docs/*.md. Source metadata in docs/*-source.txt.
- Agents must persist decisions in docs/decisions.md and policies in docs/policies.md.
