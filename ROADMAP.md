# Roadmap

See [feature status](docs/FEATURES.md) for what is available in 0.1.0 and what still needs work.

Before a public 0.1.0 release: complete real owner/license fields; verify name availability and trademarks; test native lifecycle, clipboard, hotkeys, dialogs, installers on each claimed OS; review all target-specific licenses; run Rust security audit; sign/notarize packages; validate upgrade and rollback behavior.

Next product work: streaming/chunked large-file processing; explicit document-format extraction; structured image metadata inspector; undoable in-place batch renaming with durable journal; stronger scoped application integrations; workflow parameter editing and larger-file benchmarks.

Longer-term work includes sandboxed executable plugins, signed registry distribution, local Ollama support, and optional cloud providers with secure credential storage and consent before sending content. Clipboard source integration also needs a privacy and platform review. These items do not have scheduled release dates.
