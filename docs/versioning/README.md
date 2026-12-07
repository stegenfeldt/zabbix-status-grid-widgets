# Versioning

This project follows [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).
The current version is `1.0.0-rc.3`, a release candidate, not a stable release.
Its behavior and compatibility may change before `1.0.0`.

The public interface includes documented widget IDs, saved configuration
fields, dashboard data outputs, installation layout and user-visible behavior.
Internal PHP, JavaScript and CSS are not public APIs.

After `1.0.0`:

- Increment **major** for incompatible public interface changes.
- Increment **minor** for backward-compatible features or deprecations.
- Increment **patch** for backward-compatible fixes.

Pre-releases sort before the matching stable version. For example,
`1.0.0-rc.1 < 1.0.0-rc.2 < 1.0.0`. Do not replace a published version with
different contents.

The suite uses one version for the package and its widget manifests. Before a
release, align `package.json`, `package-lock.json`, each implemented widget's
`manifest.json` and the package name in the README. Update the changelog.
Squash changes from `dev` into `main` and tag the release on `main`.

Keep preparation for the first `1.0.0` release on `dev`. After that release,
develop features and fixes on short-lived branches and squash-merge them into
`dev`.
