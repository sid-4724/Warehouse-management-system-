# Security hardening and deployment

This local change set is not a published release. The password lock hides the app and preserves forms. New credentials use Web Crypto PBKDF2-HMAC-SHA256 with 600,000 iterations, a random salt, and a native Web Crypto HMAC verification operation. Existing credentials are upgraded after a successful unlock. The UI lock does not encrypt the register and cannot protect against an administrator, malware or someone controlling the same Windows account. Throttling applies within the current process.

The remaining manual deployment steps are to protect main, require review and status checks, disallow force pushes, restrict workflow changes with CODEOWNERS, restrict default workflow permissions to read, and configure the `windows-build` and `windows-release` environments with allowed branches and required reviewers. Publishing requires GitHub to report the main branch as protected. The workflow uploads tested artifacts in a read-only job and prepares a draft release in a separate write-enabled job. No remote settings have been changed by this work.

All Actions use explicit commit hashes resolved from their v4 refs. This prevents subsequent movement of a tag from changing a workflow run. It is not an independent audit of the upstream Action implementation. Review and update pinned revisions periodically.

## Dependencies

The original audit reported build/test dependencies including tar, unzipper, glob, minimatch, semver and uuid. Tar participates in build tooling archive processing. ExcelJS is used only by regression tests, with unzipper reading generated test workbooks; imported customer backups use JSON, not that archive reader. Glob/minimatch and semver participate in build file discovery and version handling. UUID is transitive test tooling. Overrides replace affected packages, with full audit and workbook regression checks required. Do not run automatic major-version audit fixes without checking the installer. Any remaining exception must record the advisory, reachable path, mitigation, owner and expiry and be approved explicitly. No exception is silently permitted by the workflow.

## Local files

Excel and JSON backups are plaintext so staff can open the workbook in Excel. Windows startup now attempts to replace both inherited and explicit backup-folder grants with grants for the current user and SYSTEM, then verifies the resulting ACL. A Windows workflow regression check deliberately adds an Everyone grant to a dummy backup folder and checks that protection removes it. This local Linux workspace cannot run that Windows check; do not deploy this ACL change until it passes on Windows. Windows administrators and software running as the same user can still access the files. Documents may be synchronized by OneDrive or backed up elsewhere; those copies have their own access policies. Use BitLocker on customer PCs and protect any exported or copied backups separately.

## Optional encrypted recovery proposal

Keep the ordinary XLSX file usable in Excel and offer a separate encrypted JSON recovery export using a maintained encryption library and authenticated encryption. Use a separately chosen backup password and a versioned format. Derive a key with a standard password KDF, generate a fresh salt and nonce per export, and never persist the password. A saved recovery key should be stored separately by the owner. Losing both password and recovery key makes recovery impossible; a password-reset button cannot recover encrypted backups. Provide migration and restore tests before adoption. Encryption is not implemented pending the owner's decision.

## Checks still requiring Windows

Build and install on a disposable Windows account, verify Excel access, inspect the replacement ACL on the folder and new files, test sleep/resume locking, require a completed Defender scan, and exercise printing. Test certificate signing and timestamp verification when a certificate is available. SmartScreen reputation and antivirus false positives cannot be guaranteed by a clean scan or signature.
