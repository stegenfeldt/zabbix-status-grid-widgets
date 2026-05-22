# ADR 0001 — Use ADRs for significant architectural decisions

Status: Accepted

Context

- Repo needs structured record of architectural decisions to aid future contributors and agents.

Decision

- Use ADRs (Architecture Decision Records) stored under /adr.
- ADR naming: sequential numeric prefix and short slug, e.g., 0001-use-adrs.md.
- ADR content minimal: Title, Status, Context, Decision, Consequences, Date, Author.

Rules

- ADRs can be edited within same commit that introduces them (mutable within commit).
- Once committed, ADR files are treated as immutable; changes require a new ADR that supersedes previous one (add reference to superseded ADR).
- ADRs may be superseded by a later ADR (new file) but not modified in-place between commits.

Consequences

- Clear history of why decisions made. Auditable via git history. Agents must follow ADRs when present.

Date: 2026-05-22
Author: Copilot
