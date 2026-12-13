# SDK v1

Build with `pnpm build`, then import `dist-sdk/sdk/index.js` in Node 24 or a browser bundler. See `examples/sdk.ts` for an integration example. The SDK is used from this repository; it has not been published to npm.

`execute(id,input,options?)` returns `Promise<string>`. `registry` exposes stable IDs, localized names, categories, content hints, and in-process transform functions. `detect(input)` returns a heuristic content type; consumers may override. `runWorkflow(workflow,input,signal?)` validates bounded steps, checks cancellation between steps, and rejects at the first failure. See `docs/API.md` for limits and security semantics.

Engine API generation `1` is independent of package `0.1.x`. Manifest compatibility uses `engine: "1"` and `schemaVersion: 1`. New actions may be additive; changing action output semantics or removing IDs requires a documented compatibility change. Before 1.0, breaking changes require a minor release with migration notes. Do not depend on error wording or undocumented storage JSON.
