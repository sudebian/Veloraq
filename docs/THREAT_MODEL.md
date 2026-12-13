# Threat model

Assets: clipboard/document text, snippets, file bytes, local settings, and filesystem integrity. Untrusted sources include pasted text, local manifest/settings/workflow JSON, image files, and third-party dependency output. The user's OS account, browser extensions, other local applications, and the machine administrator are outside this app's isolation boundary.

| Threat                           | Mitigation                                                                                            | Residual limit                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Plugin escapes to network/OS     | Declarative known transforms; strict permission/compatibility/action validation; no script evaluation | Built-in dependency vulnerabilities still matter                   |
| Persistent HTML/script injection | React text rendering and read-only textarea results; no raw HTML mount                                | Users can deliberately paste dangerous code into another program   |
| Regex denial of service          | Dedicated terminated worker and 8 s deadline; bounded input/results                                   | CPU used until termination; SDK has no regex action                |
| XML entity expansion/file read   | DTD/entities rejected; processing disabled                                                            | Keep XML parser patched                                            |
| YAML alias expansion             | Alias count limit, input/output limits, worker deadline                                               | Complex inputs consume bounded worker time                         |
| CSV formula injection            | `escapeFormulae` on CSV output                                                                        | Downstream tools may have different import semantics               |
| Arbitrary native write/overwrite | Native save dialog owns path; create-new-only open; no path IPC                                       | User chooses target directory; OS permissions apply                |
| Secret retention                 | No input/output activity logging; manual clipboard opt-in, heuristic exclusion, bounded retention     | Heuristics are incomplete; snippets are explicit plaintext storage |
| Storage corruption/loss          | Version validation, atomic SQLite statement, fail-closed load/save alerts                             | Browser quota, abrupt shutdown, backups, and OS compromise remain  |

CSP denies remote connections, frames, and objects in packaged desktop builds; only local IPC and application assets are permitted. The dev policy additionally allows the local Vite server. Native capabilities are attached only to the main local window. No remote URLs are loaded into privileged windows. Image object URLs are revoked when replaced/unmounted.

Before enabling network AI or executable plugins, write a new threat model/ADR and add explicit authorization, secure credentials, capability-specific consent, cancellation, and isolation tests. Do not infer permission from a plugin's human-readable description.
