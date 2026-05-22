# Zabbix developer modules — condensed guide

Source: https://www.zabbix.com/documentation/current/en/devel/modules
Local raw copy: .copilot/cache/zabbix_devel_modules.raw.md

Summary

- Module = directory in frontend _modules_ with manifest, PHP/JS/files. Installed and enabled by admin.
- Uses: add frontend sections, create custom widget types, override/extend frontend behavior.
- Restriction: cannot register/modify API methods.
- Lifecycle: module loaded each HTTP request before action code. Module can register/override actions, add/remove sections, hook events (onBeforeAction, onTerminate).

Next steps for agents

- Read raw copy at .copilot/cache/zabbix_devel_modules.raw.md for details and links.
- See linked pages for tutorials, file structure, widgets, examples.
- When implementing widget: follow module file structure, register widget module, hook lifecycle events as needed.

Local conventions

- Condensed guide auto-generated on fetch. Maintain edits here for project-specific notes.
- Metadata stored in docs/zabbix-docs-source.txt (URL, fetch date, digest).
