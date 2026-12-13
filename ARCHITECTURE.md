# Architecture

The invariant is that transformation does not imply access to user devices or services.

| Layer                     | Ownership                                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| `src/core`                | Detection, action registry, bounded transforms, workflow and manifest validation              |
| `src/worker.ts`           | Browser execution isolation, regex tests; host enforces eight-second deadline and termination |
| `src/App.tsx`, components | Preview, explicit selection and consent, navigation, accessible controls                      |
| `src/storage.ts`          | Versioned local state validation; no persisted workspace input/output                         |
| `src/platform.ts`         | Explicit clipboard operations, result download, desktop bridge                                |
| `src-tauri/src`           | SQLite, native save dialog, create-new-only writes, tray/window lifecycle                     |
| `cli`, `sdk`              | Same engine without UI, no ambient file/network effects in SDK                                |

## Behavior

Input → manual/heuristic type → ranked actions → bounded worker execution → result preview → explicit copy/save/apply. Failure leaves the previous result intact. Input changes invalidate in-flight output; cancellation terminates the worker. Workflow failures publish no partial result. Conditions are re-evaluated on each intermediate output. CSV export escapes formula-like cells.

The registry is the only source of action identifiers. Manifest imports reconstruct known fields and reject unknown permissions, incompatible versions, oversized chains, duplicate action identifiers, and non-string options. Plugin fields cannot become code. No `eval`, `Function`, shell execution, plugin HTTP, or unrestricted filesystem bridge exists.

SQLite stores a single versioned JSON snapshot in an atomic upsert; Rust serializes connections under a mutex. Browser mode uses localStorage for the same state. Workspace content is memory-only. Activity is capped at 100 metadata entries; clip capture is explicit, capped at 100 entries of 20,000 characters, and excludes common secret patterns. Settings export excludes snippets and clipboard content.

## Limits and decisions

The first public extension contract is declarative rather than arbitrary third-party native/JavaScript execution; this reduces security and lifecycle cost. Adding executable plugins requires a separately reviewed sandbox and capability broker. AI providers and a hosted marketplace are deferred. SQLite owns desktop persistence; adding a second database engine to the browser is unnecessary for this bounded state.

The SDK trusts in-process callers; UI workers enforce hard cancellation/timeouts. AbortSignal in SDK workflows is checked between steps and is not a preemptive execution sandbox. Regex tests are UI-only and run in a disposable worker. The CLI reads only explicitly named files or stdin and never writes user files.

See [threat model](docs/THREAT_MODEL.md), [platforms](docs/PLATFORMS.md), and [ADR](docs/adr/0001-local-engine.md).
