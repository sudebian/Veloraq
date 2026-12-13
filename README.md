<p align="center"><img src="assets/logo.svg" width="72" alt="Veloraq logo" /></p>

# Veloraq

Tools for formatting code, editing text, and processing files on your computer. Works offline, without an account.

**Version 0.1.0 is in development.** Windows, web, CLI, and SDK builds are available. macOS and Linux still need testing. See [feature status](docs/FEATURES.md) for current limitations and [test results](docs/VERIFICATION.md) for the checks completed so far. Veloraq is a working name pending a final availability review. [Türkçe](README.tr.md).

## Features

- Local transformations for text, JSON, YAML, XML, CSV, Markdown, URLs, Base64, TypeScript, SQL, dates, units, colors, hashes, and UUIDs.
- Offline JWT inspection with an explicit unverified-content warning.
- Searchable action library, fuzzy command palette, favorites, keyboard operation, previews, and result export.
- Visual, ordered, conditional workflows with import/export and safe stop on errors.
- Local extensions that combine built-in actions, with permission approval during installation.
- Manual clipboard history, disabled by default, with search, project groups, favorites, and retention settings. Common password and key patterns are excluded.
- Snippets, activity metadata, English/Turkish, light/dark/system appearance.
- File checksums, image resize/PNG/JPEG/WebP export, QR generation/reading, renamed copies of multiple files.
  ## Why Veloraq?

I wanted a simpler way to handle small, repetitive tasks without constantly switching between websites and applications.

Veloraq is my attempt to bring those everyday actions into one fast, private, and customizable workspace.

Built and maintained by [sudebian](https://github.com/sudebian).

## Install and quick start

Requires Node.js 24 and pnpm 11.9.0. Use the committed lockfile.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://127.0.0.1:1420`. Paste content, choose an action, then copy or save the result. `Ctrl/Cmd+K` opens the command menu; `Ctrl/Cmd+Enter` runs the selected action. Dropped files are opened for reading. Image export removes original metadata after confirmation. HTML output is shown as text; review it before using it elsewhere.

### Desktop

Install the [Tauri system prerequisites](https://v2.tauri.app/start/prerequisites/) and Rust stable. On Windows this includes MSVC Build Tools and WebView2.

```sh
pnpm tauri dev
pnpm tauri build
```

The default global shortcut is `Ctrl/Cmd+Shift+Space`. Copy the selected text, press the shortcut, then choose Paste. Closing the window hides it in the system tray, where you can reopen or quit the app. See [platform notes](docs/PLATFORMS.md) for shortcut and tray support.

### Build and checks

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm format:check
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

### CLI

```sh
echo '{"name":"Sude"}' | pnpm cli json.format
pnpm cli json.typescript --file input.json --json
pnpm cli --workflow examples/json-to-typescript.json --file input.json
pnpm cli --list
node dist-sdk/cli/index.js --help
```

PowerShell: `Get-Content input.json -Raw | pnpm cli json.format`. Redirect stdout to a **new** path deliberately; shell redirection has its own overwrite behavior. The CLI does not write files itself. Structured failures use stderr and exit status 1. UTF-8 input is bounded.

### SDK / API

```ts
import { execute, detect } from './dist-sdk/sdk/index.js';
const input = '{"name":"Sude"}';
console.log(detect(input)); // json
console.log(await execute('json.typescript', input));
```

The SDK is an in-process API; no HTTP server or background port is opened. See [API contract](docs/API.md), [integration example](examples/sdk.ts), and [SDK guide](sdk/README.md).

### Extend

Import [the example manifest](plugins/clean-lines/manifest.json) through Extensions. Inspect the displayed permission and confirm installation. See [plugin guide](docs/PLUGINS.md) and [manifest schema](sdk/plugin.schema.json). Extensions are ordered combinations of built-in transforms, not arbitrary JavaScript packages. A local registry index format is included; a hosted marketplace is not deployed.

## Platforms

Windows, macOS, and Linux are targeted by Tauri and the CI matrix. Only explicitly recorded checks in [verification](docs/VERIFICATION.md) have been performed here. Wayland shortcut availability and Linux tray support vary by desktop environment. Mobile is not supported.

## Architecture, privacy, and contribution

[Architecture](ARCHITECTURE.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Support](SUPPORT.md) · [Release guide](docs/RELEASING.md)

The shared TypeScript engine powers UI workers, SDK, and CLI. Rust owns SQLite and OS integrations. No background clipboard polling runs. Clipboard entries and snippets are stored locally without encryption; use OS disk encryption and avoid storing secrets. See the threat model for limits of heuristic secret detection.
## Download

<p align="center">
  <a href="https://github.com/sudebian/Veloraq/releases">
    <img src="assets/download-windows.svg"
         alt="Download Veloraq for Windows"
         width="294"/>
  </a>
</p>

## License

[MIT](LICENSE), copyright © 2026 sudebian. Dependency licenses and notices are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Screenshots

![JSON formatting in the dark theme](docs/screenshots/workspace-dark.png)

[Light theme](docs/screenshots/workspace-light.png) · [Workflow editor](docs/screenshots/workflows.png) · [Narrow screen](docs/screenshots/workspace-mobile.png). Screenshots use the included sample JSON.
