# ADR 0001: Shared local transform engine and declarative extensions

Status: accepted for development v0.1.0.

The UI, CLI, and SDK must agree on output and validation. A second implementation in Rust would add semantic drift without improving the transform boundary. Therefore the single TypeScript registry owns transforms and Rust owns OS resources/SQLite. Worker hosts provide hard timeout/cancellation to the UI; the in-process SDK documents cooperative cancellation.

Unreviewed native or JavaScript plugins would gain disproportionate access to clipboard/documents. Version 1 plugins therefore combine only built-in text transforms. This trades arbitrary plugin capabilities for a small auditable permission surface. A future executable sandbox is a separate design, not a permissive fallback.

File transformation does not authorize modifying the original. Native saves use a dialog-owned path and create-new-only writes; browser exports use downloads. Workflows end at a preview and never write automatically. Background clipboard monitoring and network providers are excluded until their consent and platform boundaries are implemented and validated.
