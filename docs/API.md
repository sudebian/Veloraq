# Transform API v1

```ts
execute(actionId: string, input: string, options?: ActionOptions): Promise<string>
detect(input: string): ContentType
runWorkflow(workflow: Workflow, input: string, signal?: AbortSignal): Promise<string>
validateWorkflow(raw: unknown): Workflow
validatePlugin(raw: unknown): PluginManifest
```

Use `registry` to enumerate exact IDs and localized names. Options are strings: `search` and `replacement` for `text.replace`, `comparison` for `text.diff`. `when` on a workflow step is an exact content-type condition on that step's input. Outputs feed the next step; a failure rejects the entire run. There is no filesystem output step: the UI presents the final result and requires Save separately. This preserves the preview-before-write invariant.

Input/output strings are bounded at 2,000,000 UTF-16 code units. Chains allow 1–32 built-in steps. Type generation rejects nesting beyond 24; XML rejects DTD/entities; YAML limits aliases; CSV output escapes spreadsheet formula prefixes. Markdown is returned as source HTML text and never rendered as trusted DOM. JWT inspection does not verify signatures, expiry, issuer, or audience.

SDK callers run in their own process. AbortSignal is checked between workflow steps, not inside synchronous library code. UI execution is in a disposable worker with an eight-second timeout; Cancel terminates it. Regex tests are UI-only with 100,000-character input, 1,000-character pattern, 1,000-result limit, and the same hard timeout. Worker isolation is a responsiveness boundary, not permission to execute arbitrary plugin source.

CLI `--json` emits `{ok:true,output:string}` on stdout. Errors emit `{ok:false,error:string}` on stderr and exit 1. Input may be `--file <explicit path>` or UTF-8 stdin. `--workflow <path>` loads a local validated JSON workflow; `--options <JSON>` configures the selected action. No HTTP API listener is started.

The native IPC exposes only `load_state`, `save_state`, `clear_state`, and `save_result`. Save receives contents but **no renderer-supplied filesystem path**. Rust obtains the path via an OS dialog, writes and syncs a temporary file in the chosen directory, then commits with `persist_noclobber`, preventing existing targets from being overwritten. Failed commits clean up their temporary file. The OS user still controls which new path is selected.
