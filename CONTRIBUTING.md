# Contributing to Veloraq

Read README and ARCHITECTURE, install the locked dependencies, and run `pnpm dev`. Start with translations, detector edge cases, documentation fixes, or an action with a clear test. Discuss changes to file permissions, plugin capabilities, persistent schemas, and public APIs before implementation.

Each action belongs in `src/core/engine.ts`, uses a stable namespaced ID, returns text without side effects, declares content types and localized names, and validates format-specific input. Include meaningful valid/invalid cases. Do not add network calls or filesystem writes to the engine. File outputs must preserve originals and request explicit user choice.

Before a PR: `pnpm format`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm test:e2e`; Rust changes also need `cargo fmt --check`, `cargo test --locked`, and `cargo clippy -- -D warnings` from `src-tauri`. Run the target platform manually for native changes. Update third-party notices and the lockfiles when dependencies change.

PRs should explain the problem, the resulting behavior, the checks run, and any compatibility or migration changes. Use sample data without private information. Reviewers check data safety, permissions, keyboard and focus behavior, errors, translations, and test coverage. Release changes need a maintainer's approval. Permission and sandbox changes should also have an independent review when another maintainer is available.

Issue labels: `bug`, `enhancement`, `documentation`, `security` (public metadata only), `platform:windows`, `platform:macos`, `platform:linux`, `good first issue`, `needs-reproduction`. Confirm a reproduction before scheduling a fix.
