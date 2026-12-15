# Decisions

- 2026-05-22: Fetched Zabbix dev modules; raw saved to .copilot/cache; condensed guide: docs/zabbix-developer-guide.md. — copilot
- 2026-05-22: Agent dialog policy set: caveman full. Required skills: /handoff, /grill-me, /grill-with-docs. — copilot
- 2026-05-22: Added Copilot setup workflow to preinstall Node.js + Playwright. — copilot
- 2026-05-22: Added local dev container (podman-compose preferred). Files: docker-compose.yml, Makefile, docs/dev-container.md. — copilot
- 2026-05-22: Converted Makefile to prefer podman-compose and updated docs. — copilot

(Add entries using: date, summary, actor.)
- 2026-05-22: Pruned repo-local skills; kept caveman, handoff, grill-me, grill-with-docs. Backup: .copilot/skills-backup/20260522T122218Z
- 2026-05-22T12:33:47Z: Pruned .copilot/skills-backup. Removed skills: diagnose improve-codebase-architecture prototype setup-matt-pocock-skills tdd to-issues to-prd triage write-a-skill zoom-out 
- 2026-12-07: Implemented the status grid as a native Zabbix 7.4 dashboard widget; see ADR 0004. — copilot
- 2026-12-07: Retired the standalone mock and obsolete appliance compose setup.
  Keep Host, Trigger and Item status grids in this repository as separate
  widget modules; Zabbix registers one widget type per module manifest.
  Trigger and Item widgets remain to be designed and implemented. — copilot
- 2026-12-07: Restored edited ADRs to their original text and recorded current
  decisions in ADRs 0005–0008. Maintain the ADR index without editing
  committed records. — copilot
- 2026-12-11: Hide maintenance indicators and ignore manually suppressed
  problems by default, including for existing widgets. Multi-host triggers
  follow Zabbix's all-host maintenance rule; dimmed indicators count but do
  not affect group status. Maintenance suppression takes precedence over
  manual suppression when both apply.
- 2026-12-15: Where feasible, create a separate demo dashboard for each
  issue's changed setting or behavior, for verification and later screenshots.
  — copilot
- 2026-12-15: Native Zabbix 7.4/8.0 Problems filters cannot faithfully express
  arbitrary grid source/tag-group membership. Preserve current navigation;
  do not replace entity tags with event tags or drop source/display caps.
  See guides/problems-navigation.md for verified limits and alternatives.
  Filter-based group navigation remains blocked on a different architecture.
  — copilot
- 2026-12-15: Superseding the exact-navigation requirement above, the user
  accepts best-effort event-tag group navigation for scalability. Group
  Problems links use configured host groups and ancestor tag equalities,
  with no compiled entity-ID lists. Preserve compatible problem-tag logic;
  explain unavailable links and approximation limits in the UI and guides.
  Single-indicator and Item History behavior remain unchanged. Created the
  separate three-page development preview dashboard 457 without changing
  the eleven pre-existing dashboards or monitoring objects. — copilot
