# ADR 0010 — Item click action

Status: Accepted
Date: 2026-12-07
Supersedes: ADR 0009 (click navigation only)

Let Item status grid users choose Problems, History or Select only independently
of the coloring mode. Problems links use related triggers and the configured
trigger and problem tag filters. History links show the selected items.
Selection continues to publish the item and host dashboard outputs.

Preserve existing widgets: disabled navigation becomes Select only; otherwise,
related-problem coloring defaults to Problems and threshold coloring defaults
to History. Persist explicit choices so they survive changes to coloring mode.
