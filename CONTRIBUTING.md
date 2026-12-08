# Contributing

## Git workflow

The first `1.0.0` release is being prepared on `dev`. Until then, changes may
be made directly on `dev`. Contributors can also open a pull request targeting
`dev`.

After `1.0.0`, create a short-lived branch from `dev` for each feature or fix,
and open a pull request targeting `dev`. Squash-merge each completed change
into `dev`. Releases are squash-merged from `dev` into `main` and tagged on
`main`. See [versioning](docs/versioning/README.md) for release preparation.

Keep changes focused. Update relevant guides and the changelog when behavior
changes. Run the checks in the [README](README.md#build-and-test); use a
development Zabbix instance for optional live tests.

## Commit messages

Keep every line under 80 characters. The first line describes the main change
and its context or purpose. Follow it with applicable entries in this order:
`+` for additions, `*` for changes, and `-` for removals. Write clear,
grammatical descriptions.

```text
Improve grid navigation for dashboard operators

+ Add an item selection output for linked widgets.
* Keep selections when the grid refreshes.
- Remove the obsolete navigation setting.
```

Use the same format for squash-merge messages. Include appropriate
`Co-authored-by` trailers when a commit has co-authors.

## Local and sensitive files

Never commit credentials, private keys, real customer data, or local agent
skills and configuration. Use environment variables for live-test credentials
and a development instance with simulated data. Ignore rules are a safeguard,
not a secret scanner: review staged changes and package contents before
publishing.
