# Privacy

Veloraq has no account, telemetry, advertising, analytics, crash uploading, automatic update check, or runtime remote service. Development package downloads and CI dependency/security checks use the network; the installed transform workspace does not need it.

Input, output, regex test strings, and imported file bytes live in memory. Activity stores an action name/identifier, time, duration, and random local entry ID, never input/output. Favorites, settings, workflows, installed declarative manifests, and explicitly saved snippets are persisted.

Clipboard history starts disabled. Enabling it permits **manual Capture only**; it does not begin background monitoring. Paste reads clipboard text into input without saving a history entry. Source-application exclusion lists are not offered because no source application is monitored. Clipboard images are not tracked. Common secrets are heuristically excluded; absence of a warning is not proof that text is safe to store. Turning history off clears captured entries.

Desktop data is stored in the OS app-data directory under identifier `dev.veloraq.desktop` as `veloraq.db` and SQLite journal files. Browser data is in the current origin's localStorage under `veloraq.state.v1`. Neither is encrypted by the app. Use OS disk encryption and protect your login. Entries expire by configured retention; expiration is enforced at load and during active-session maintenance. Settings → Delete all local data clears app records, not exports you saved elsewhere. Secure-delete/checkpoint/vacuum reduce SQLite remnants but cannot guarantee forensic erasure on SSDs, backups, or OS caches.

Extensions do not receive direct filesystem, clipboard, shell, network, or credential-store handles. No API credentials are accepted or stored in this release. Future cloud integrations require explicit per-request consent and OS secure credential storage before introduction.
