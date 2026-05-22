# Hybrid fetch strategy and client-side virtualization

We will use a hybrid data-fetch strategy: the widget performs client-side polling against Zabbix for real-time updates, with an optional server-side caching/aggregation endpoint for high-scale deployments or where CORS/auth limitations require it. Client-side virtualization and a configurable display cap (default 2000 indicators) will be implemented to ensure performance.

Why: This balances responsiveness and deployment flexibility. Client-side polling keeps the widget simple to embed in Zabbix dashboards while server-side aggregation is available when environments need caching, rate-limiting, or additional access control.

Considered options:
- Client-only polling: simpler, but problematic at scale and with some Zabbix instances lacking cross-origin support.
- Server-only aggregation: more control and efficiency, but requires backend components and increases deployment complexity.

Consequences:
- Additional operational cost when server-side aggregation is used.
- Need to implement auth-aware aggregation and caching if server-side option is enabled.
