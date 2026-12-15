# Problems navigation

## Scalable group links

Host, Trigger and Item group cards open a **best-effort event-tag filter** in
native Zabbix Problems. Their URLs contain:

- The widget's configured **Host groups**, if any. Native Problems expands
  their subgroups. With no host groups configured, this restriction is absent.
- An **Equals** event-tag predicate for every grouping layer from the
  outermost card through the clicked card.
- Compatible configured **Problem tags**, as described below.
- The existing active-problems, show-suppressed and show-symptoms options.

Group Problems links never enumerate host, trigger or item IDs. Their length
depends on filter configuration and path depth, not the number of indicators.
For example, `sim-dc: 1` → `role: database` under host group **Simulation**
(`23`) opens Problems with `groupids[]=23`, `sim-dc Equals 1`, and
`role Equals database`, using native **And/Or** evaluation.

![Nested group cards with the event-tag approximation notice](images/group-problems-navigation.png)

The footer identifies group links as approximate. Focus or hover the footer
notice or a linked heading for details. Unavailable headings have a dotted
underline and a focusable explanation instead of a link. Disabling Problems
navigation or lacking Problems-page access still disables these links.
Compact view has no cards or group links.

## Group links are not exact indicator drilldowns

**Grouping tags and event tags are different domains.** The widgets still
group by their existing entity tags; only the navigation URL interprets the
selected path as event tags. This approximation can both omit problems and
include problems from indicators outside the card.

For example, a Host card for `role=web` can contain a host whose active
problem has no `role` event tag. Its group link will not find that problem.
Another host's event can carry `role=web` without its host belonging to the
card. Even current trigger tags are not equivalent to historical event tags:
editing a trigger tag does not rewrite tags on existing problem events.

The Problems frontend in reviewed Zabbix 7.4 and 8.0 accepts host groups,
host/trigger IDs and event/problem tags, but not the grids' complete source
and grouping rules. In particular:

- **Other source filters are not transferred:** host-name patterns, host,
  item and trigger tags, item/trigger-name patterns, monitored-item eligibility
  and recent-value requirements do not become event-tag filters. A trigger
  name is not substituted for a problem-event name.
- **Inherited grouping tags** can come from hosts, templates and items.
  Their key/value pairs become event-tag predicates, not queries against
  those original entities.
- **Parent cards** filter only their own path. They do not require a match
  for later configured grouping layers.
- **Multiple tag values** do not preserve first-value assignment, duplicate
  placement or the natural sorting used by the grid.
- **Source and display limits** do not constrain Problems. A capped card
  can open results beyond the displayed subset. Source-cap warnings remain.
- **Maintenance and suppression** do not reproduce the widget's severity
  policy. Problems includes symptoms and suppressed problems, as before,
  including manual-only suppression that widget status can ignore.
- **Item group links** are not restricted to triggers referencing the
  displayed items. They can exist even when those items have no related
  triggers. Item color mode does not change this event-tag navigation.

These are intentional tradeoffs for scalable native Problems navigation,
not claims of equivalent filtering. Use a single indicator for its existing
entity-specific link.

## Preserving configured Problem tags

Native **And/Or** combines different tag names with AND and same-name
predicates using native grouped logic. Simply appending a grouping equality
with an already-used tag name can therefore widen a configured problem-tag
clause instead of intersecting it.

The group-link builder preserves the problem filter where native syntax
permits:

- **And/Or:** retain problem-tag clauses with other names and AND the path
  equalities with them.
- **Or on one tag name:** express the same native same-name clause under
  **And/Or**, allowing distinct path tags to be ANDed with it.
- **Redundant clauses:** if a path equality guarantees a same-name
  **Equals**, **Exists**, or empty **Contains** condition, replace that
  clause with the path equality. If it guarantees any branch of a
  cross-name **Or**, that entire Or clause is redundant.
- **Other cross-name Or expressions or same-name collisions:** leave the
  card unlinked with an explanation. The builder does not silently drop a
  nonredundant filter, change Or into And, or fall back to compiled IDs.
  Conservative collision handling also leaves some more complex but
  potentially simplifiable expressions unavailable.

The generated URL may therefore use **And/Or** even when settings say
**Or**, but only when the retained/simplified event-tag expression is
equivalent to the original problem filter AND the path. Saved widget settings
are never rewritten.

**Missing tags:** `(Unspecified)` is a synthetic label for a missing or empty
entity-tag value, not a literal event tag. These cards and their descendants
are unlinked. A literal tag value named `(Unspecified)` is also unlinked
because the existing grouping model can merge it with the synthetic branch.
Special characters and nonempty Unicode values otherwise use ordinary URL
encoding and exact event-tag equality.

**Very large filter configurations:** an encoded URL longer than 4096
characters is left unlinked with an explanation. This guards against common
URL limits; a deployment can still impose a smaller limit.

## Unchanged single indicators and History

Single-indicator Problems links still use:

| Grid | Single-indicator scope |
| --- | --- |
| Host | That host ID |
| Trigger | That trigger ID |
| Item | Its deduplicated related trigger IDs |

Their configured Problem tags, evaluation, access checks, active-problems,
symptom/suppression options, selection and broadcasts are unchanged. An Item
indicator without related triggers still only selects the item.

Item **History** card and indicator links retain their existing item-ID
navigation to Graph/Values; they are not Problems links and can still be
limited by URL length. **Select only** remains non-navigating.

## Compatibility and local verification

Reviewed frontend sources:

- [Zabbix 7.4 controller](https://github.com/zabbix/zabbix/blob/b699d3cb0d601e4aeeeaefb3d7f3dc2c3aea3eeb/ui/app/controllers/CControllerProblemView.php),
  [Problems query](https://github.com/zabbix/zabbix/blob/b699d3cb0d601e4aeeeaefb3d7f3dc2c3aea3eeb/ui/include/classes/screens/CScreenProblem.php)
  and [tag evaluator](https://github.com/zabbix/zabbix/blob/b699d3cb0d601e4aeeeaefb3d7f3dc2c3aea3eeb/ui/include/classes/api/helpers/CApiTagHelper.php).
- [Zabbix 8.0 controller](https://github.com/zabbix/zabbix/blob/39b5fc5813f671e5dc74d5e45f89d5530b870ec7/ui/app/controllers/CControllerProblemView.php),
  [Problems query](https://github.com/zabbix/zabbix/blob/39b5fc5813f671e5dc74d5e45f89d5530b870ec7/ui/include/classes/screens/CScreenProblem.php)
  and [tag evaluator](https://github.com/zabbix/zabbix/blob/39b5fc5813f671e5dc74d5e45f89d5530b870ec7/ui/include/classes/api/helpers/CApiTagHelper.php).

On local Zabbix **7.4.16**, dashboard **410**, `sim-dc: 1` →
`role: database`, was verified by clicking through to Problems and checking
the selected host group, both Equals tags, evaluation and existing options.
At verification time the native filter returned no active matching events;
`problem.get` with those event tags also returned zero. Entity-group counts
are not a prediction of the number of matching events.

A separate development dashboard, **Status grids - Scalable group Problems
links** (**457**), has Host, Trigger and Item pages. All three produced the
same 302-character example URL without host/trigger ID lists. All eleven
pre-existing dashboards were compared before/after creation and were
unchanged. No monitoring objects or problem/tag data were changed.
No live 8.0 instance was used for this change; its relevant native filter
semantics were source-reviewed.

Focused tests cover nested paths, existing problem filters and evaluation,
special/missing/multivalue tags, capped sources, unchanged indicators and
History, and a 2,500-entity group with URL length independent of membership.
See the [build and test instructions](../../README.md#build-and-test) for
the optional read-only live example test.
