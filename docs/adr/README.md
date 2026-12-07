# Architecture decision records

ADRs are immutable after commit. To change a decision, add a new ADR and
update this index; do not edit the earlier record. "Partially superseded"
identifies the changed part, not a rejection of the entire decision.

| ADR | Decision | Current status |
| --- | --- | --- |
| [0001](0001-use-adrs.md) | Use ADRs | Accepted; storage location updated by [0005](0005-index-immutable-adrs.md) |
| [0002](0002-podman-standard.md) | Prefer Podman for local development | Repository-managed compose and Makefile setup superseded by [0006](0006-external-development-environment.md) |
| [0003](0003-hybrid-fetch-and-virtualization.md) | Hybrid fetch and virtualization | Client-side polling direction superseded by [0004](0004-native-dashboard-widget.md) |
| [0004](0004-native-dashboard-widget.md) | Native Zabbix dashboard widget | Accepted; fixed indicator-limit default superseded by [0007](0007-indicator-limit-default.md); extended by [0008](0008-widget-suite-packaging.md) |
| [0005](0005-index-immutable-adrs.md) | Index immutable ADRs | Accepted |
| [0006](0006-external-development-environment.md) | Use an existing development instance | Accepted |
| [0007](0007-indicator-limit-default.md) | Default indicator limit to the GUI setting | Accepted |
| [0008](0008-widget-suite-packaging.md) | Package separate widget modules as one suite | Accepted; extended by [0009](0009-item-status-semantics.md) |
| [0009](0009-item-status-semantics.md) | Item status and threshold semantics | Accepted; navigation superseded by [0010](0010-item-click-action.md) |
| [0010](0010-item-click-action.md) | Item click action | Accepted |
