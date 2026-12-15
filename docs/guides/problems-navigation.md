# Problems navigation: compatibility limits

## Current behavior

Group cards open Problems for the indicators actually displayed in that
card, including its displayed descendants:

| Grid | Problems scope |
| --- | --- |
| Host | Displayed host IDs |
| Trigger | Displayed trigger IDs |
| Item | Deduplicated related trigger IDs of displayed items |

Item cards with no related triggers do not open Problems. Item **History**
and **Select only** actions are separate from Problems navigation.

Problems links retain the configured **Problem tags** and their evaluation
type, select active problems, and include symptoms and suppressed problems.
Consequently, a linked page can include manually suppressed problems ignored
by widget status. These are existing behaviors, including for single
indicators; this investigation does not change them.

Large cards can exceed a browser, proxy or frontend URL-length limit because
their links contain host or trigger IDs.

## Why source filters cannot replace the IDs

The Problems frontend in both reviewed Zabbix branches accepts `groupids`,
`hostids`, `triggerids`, a problem-name search, and event/problem `tags` with
`evaltype`. It does **not** accept the grids' current host, item or trigger
tag filters, host-name wildcard source filters, or item source filters.
Unsupported query parameters are not an alternative filtering interface.

Only the configured **Problem tags** have the same tag domain as Problems.
Host-group filters can express a host-group restriction, including its
subgroups, but cannot express a card's tag-based membership. Sending only
the configured host groups would open a broader set of problems.

For example, a Host card for `role=web` can contain a host whose active
problem has no `role` event tag. Filtering Problems by `role=web` would lose
that problem. Conversely, another host's problem can carry `role=web`
without that host belonging to the card. Even current trigger tags are not
equivalent to event tags: changing a trigger tag does not rewrite existing
problem-event tags.

Additional constraints prevent a general native-filter translation:

- **Nested cards:** membership includes every ancestor layer, not just the
  clicked label. Hosts or triggers missing a later required grouping tag can
  also be excluded from a parent card.
- **Multivalued tags:** with duplicates disabled, the model chooses the
  first naturally sorted nonempty value. A tag-equals filter would also
  match indicators assigned to a different card.
- **Unspecified:** a missing/nonempty-value test is not a literal
  `(Unspecified)` tag predicate.
- **Inherited grouping tags:** Trigger grouping can combine trigger,
  associated-host, inherited-template and associated-item tags. Item
  grouping can combine item, host and inherited-template tags. Those sets
  are not event tags.
- **Source and display limits:** the source limit applies before grouping;
  the display cap can further remove indicators, including duplicates.
  Problems has no filter for that exact selected prefix or trimmed tree.
  Reapplying source filters without those limits can widen the result.
- **Item eligibility:** monitored-item selection, item-name/tag filters,
  recent-value eligibility and item-to-trigger relationships cannot be
  represented by Problems' event-tag or problem-name filters.
- **Multi-host triggers and maintenance:** source matching and maintenance
  eligibility can involve different associated hosts. Replacing a selected
  trigger set with a host restriction need not preserve its membership.
- **Suppression:** the widget can exclude manual-only suppression while
  retaining maintenance suppression, including mixed suppression. Problems'
  `show_suppressed` switch includes all suppressed problems or excludes all;
  it cannot express the widget policy.

There is therefore no general exact native-filter replacement for the
existing tag-group links in either reviewed version. No event-tag
substitution or source-only fallback has been introduced.

## Alternatives and their tradeoffs

- **POST or a server-side session redirect:** can avoid long URLs, but still
  compiles and transfers/stores the selected ID lists. It does not meet the
  requirement to navigate by source/group predicates.
- **Mirroring source tags onto events:** requires changing monitoring/tagging
  policy, does not repair existing events automatically, and still cannot
  reproduce every grouping, cap, eligibility or suppression rule.
- **A custom module Problems view:** could accept source configuration and
  the complete grouping path, re-evaluate membership under the viewer's
  permissions, and query/render matching problems server-side. This is a new
  view, not a native Problems filter URL. It needs a defined choice between
  current membership and the displayed snapshot, explicit cap/suppression
  semantics, and frontend compatibility and permission tests.
- **Upstream Problems support:** native entity-tag/source predicates and
  the required grouping/eligibility semantics would allow genuinely
  filter-based navigation without replacing the Problems view.

Until a different navigation architecture is selected, retaining existing
links is safer than silently changing the results or disabling navigation.

## Evidence and verification

Reviewed on 2026-12-15:

- Zabbix 7.4 revision
  [`b699d3c`](https://github.com/zabbix/zabbix/tree/b699d3cb0d601e4aeeeaefb3d7f3dc2c3aea3eeb):
  [`CControllerProblemView`](https://github.com/zabbix/zabbix/blob/b699d3cb0d601e4aeeeaefb3d7f3dc2c3aea3eeb/ui/app/controllers/CControllerProblemView.php)
  validates accepted inputs;
  [`CScreenProblem`](https://github.com/zabbix/zabbix/blob/b699d3cb0d601e4aeeeaefb3d7f3dc2c3aea3eeb/ui/include/classes/screens/CScreenProblem.php)
  expands subgroups and passes tags and suppression options to the
  Problem/Event API.
- Zabbix 8.0 revision
  [`39b5fc5`](https://github.com/zabbix/zabbix/tree/39b5fc5813f671e5dc74d5e45f89d5530b870ec7):
  [`CControllerProblemView`](https://github.com/zabbix/zabbix/blob/39b5fc5813f671e5dc74d5e45f89d5530b870ec7/ui/app/controllers/CControllerProblemView.php)
  and
  [`CScreenProblem`](https://github.com/zabbix/zabbix/blob/39b5fc5813f671e5dc74d5e45f89d5530b870ec7/ui/include/classes/screens/CScreenProblem.php)
  have the same relevant limitations.
- Local development frontend: `apiinfo.version` returned `7.4.16`; its
  installed Problems controller was inspected read-only and has the same
  relevant accepted inputs. No 8.0 live instance was used for this
  investigation.
- Existing focused browser tests cover Host card and indicator links,
  nested-card click isolation, Trigger links, and Item related-trigger links.
  All nine selected tests passed; all eight grouping-model tests also passed.

No monitoring objects, existing dashboards or frontend files were modified.
No demo dashboard or screenshots were created because no navigation behavior
was changed.
