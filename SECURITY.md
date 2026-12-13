# Security policy

Only the latest 0.1.x development revision is maintained. There is no production support guarantee yet. Do not publish tokens, private documents, or sensitive clipboard values in issues or logs.

Before public release, enable GitHub private vulnerability reporting. Once it is configured, report vulnerabilities through Security → Report a vulnerability in the repository. Until then, use an established private contact for the repository owner. Keep exploit details out of public issues.

Include the affected version and OS, a reproduction without private data, the likely impact, and any suggested fix. Maintainers should aim to acknowledge reports within seven days, reproduce the issue privately, add a fix and regression test, and agree on disclosure timing with the reporter. Response times depend on maintainer availability.

See [threat model](docs/THREAT_MODEL.md). Run `pnpm audit`, `cargo audit`, lint, tests, and a reviewed release build before distribution. Dependency scanners do not establish the absence of vulnerabilities. Signed/notarized installers require owner-provided credentials; unsigned artifacts must be labeled as such.
