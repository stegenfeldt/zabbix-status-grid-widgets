# Zabbix developer modules — condensed

Source: https://www.zabbix.com/documentation/current/en/devel/modules
Raw: .copilot/cache/zabbix_devel_modules.raw.md

Summary

- Module: frontend dir with manifest + PHP/JS. Install + enable by admin.
- Use: add frontend sections, custom widget types, extend/override UI.
- Limit: cannot add/modify API methods.
- Lifecycle: loaded each HTTP request; can register/override actions, hook events (onBeforeAction, onTerminate).

Agent notes

- Read raw copy for details. See linked pages: tutorials, file structure, widgets, examples.
- When building widget: follow module file structure and lifecycle hooks.

Metadata

- Source metadata: docs/zabbix-docs-source.txt
