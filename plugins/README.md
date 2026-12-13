# Local extensions

Copy `clean-lines/manifest.json` to begin a plugin. Change its namespaced ID, version, description, and action steps. Use built-in action IDs from `pnpm cli --list`; only `transform` permission is supported. Import through Extensions, inspect the displayed permission, and confirm installation. See [the development guide](../docs/PLUGINS.md).

`registry/index.json` establishes a versioned, category-tagged repository-local listing format for examples. It is not a deployed marketplace and is not fetched automatically. Remote distribution, publisher identity verification, signatures, and automatic updates must be designed/reviewed before a future public registry is enabled.
