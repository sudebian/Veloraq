# Releasing

1. Set the real LICENSE copyright holder, MAINTAINERS, CODEOWNERS, repository URL, and private vulnerability channel. Confirm project name/trademark availability. Review feature limits and recorded target-platform proof.
2. Change `package.json`, Cargo.toml, and tauri.conf.json together. Update CHANGELOG; document public API/storage/plugin compatibility changes. Use SemVer; pre-1.0 breaking changes increment the minor version.
3. Install locked dependencies, run the complete CI checks, `pnpm audit`, and `cargo audit`. Review the license inventory for **each target platform**, keep third-party notices, and investigate missing/nonstandard license terms.
4. Build on Windows, macOS, Linux with the documented prerequisites. Validate startup, shortcut conflict recovery, tray quit/reopen, clipboard denial, file-save cancellation/collision, workflows, images, and data reset. Measure before making performance claims.
5. Create `vX.Y.Z` tag only after review. The release workflow packages target artifacts and checksums as CI artifacts; it does not silently publish a GitHub Release. Review those concrete artifacts, then create a **draft** GitHub Release manually and attach binaries plus notices/checksums.
6. Configure signing with the owner's Windows certificate and macOS Developer ID/notarization credentials. Store credentials in repository secrets and use Tauri's documented environment variables. Until signing is configured, label builds as unsigned and document their distribution limits.
7. Test install/upgrade/rollback on clean machines before publishing the draft. Preserve previous installers and user backups. Schema v1 uses no destructive migration; future schema changes require explicit backup/migration/rollback tests. Avoid downgrade writes to newer unknown state versions.

`node scripts/checksums.mjs <artifact-directory>` writes SHA256SUMS.txt. Verify downloaded artifacts independently. CI artifacts expire according to GitHub retention policy and are not themselves a public support/distribution commitment.
