# Developing a declarative extension

1. Copy `plugins/clean-lines/manifest.json` and choose an ID such as `your-project.clean`.
2. Set `schemaVersion: 1`, `engine: "1"`, and a numeric `major.minor.patch` version.
3. Declare exactly `permissions: ["transform"]`.
4. Give each action a unique ID/name and 1–32 built-in transform steps. Optional `when` checks content type before that step.
5. Import the JSON in Extensions; review the consent dialog and approve installation.
6. Run the action using workspace input; the output is previewed, never applied or saved automatically.

The SDK schema is in `sdk/plugin.schema.json`; runtime validation additionally checks ID uniqueness and registry membership. Manifest imports are capped at 200 KB and twenty actions. Unknown executable fields are discarded, never evaluated. Unknown permissions are rejected, not silently granted. The in-app manager supports searching descriptions, disabling, replacing the same ID through a new explicit import, and uninstalling. Disabled actions cannot be triggered through that manager.

Version replacement is manual and requires consent. The manifest declares engine compatibility; package manager modules are not plugin payloads. There are no plugin network, native code, shell, file, clipboard, credential, or HTML rendering APIs. A plugin can only transform the input supplied to a selected built-in operation. Output may be untrusted text: review it before copying elsewhere.

The local registry index is an example catalog contract. A future hosted registry needs trusted publishing, integrity verification, signature/revocation policy, download consent, and abuse handling before implementation. Do not add a fetch-and-eval shortcut.
