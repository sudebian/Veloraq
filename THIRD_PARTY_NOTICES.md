# Third-party notices

Veloraq uses third-party libraries under their own licenses. The MIT project license does not replace those terms. Retain attribution and license text in source and binary distributions.

Run `node scripts/licenses.mjs` after installing locked dependencies. The generated [inventory](docs/licenses/inventory.json) records installed npm packages and locally downloaded Rust crates, including development dependencies; [full installed notice texts](docs/licenses/NOTICES.md) preserve license/copyright files. Target-specific crates not downloaded on this machine still require release-time inventory and notice review. This inventory is an engineering aid, not a legal opinion or a guarantee of license compatibility.

Core families: React (MIT), Vite/Vitest (MIT), TypeScript (Apache-2.0), Tailwind (MIT), Lucide (ISC), Tauri and its plugins (MIT OR Apache-2.0), SQLite/rusqlite and dependencies (consult generated inventory), Prettier (MIT), YAML (ISC), Papa Parse (MIT), fast-xml-parser (MIT), jsQR (Apache-2.0), node-qrcode (MIT), sql-formatter (MIT), marked (MIT), diff (BSD-3-Clause), cronstrue (MIT). Exact installed versions and retained texts take precedence over this overview.

The release workflow archives this file and generated notice files next to binaries. The owner must review missing/nonstandard licenses and transitive native components before public release.
