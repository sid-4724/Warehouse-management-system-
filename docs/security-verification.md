# Local security verification record

This record describes checks made with dummy records and keys before the Windows prerelease. The desktop app is Electron with IndexedDB and local JSON/Excel backups; the optional browser edition uses a loopback Python server. There are no remote customer accounts or AI services in this codebase.

## Changes in this review

| Area | Result | Remaining limit |
| --- | --- | --- |
| App lock | Settings and documentation now explain that the lock hides the interface. Existing lock, idle timeout, and password tests pass. | A user with access to the same Windows account can still read IndexedDB or backup files. This is not encryption. Use a separate Windows account and BitLocker for device privacy. |
| Backup imports | Shared snapshot schema rejects missing, zero, fractional, or null bag counts and invalid weight/date values in movement rows. Browser rollback test and schema tests pass. | Only the tested schema rules are covered; import still requires care with untrusted files. |
| Dependencies | Updated Excel writer and transitive packages. Full and production `npm audit` each report zero current advisories. Workbook generation tests and browser bundle test pass. | Advisories can change later. |
| Content security policy | Moved literal inline styles into the app stylesheet. `style-src 'self'` is enforced; browser regression reports no CSP violations. | A CSP is one layer; it does not prove every script sink is safe. |
| Plaintext backups | Windows ACL setup now removes inherited and explicit grants other than the current user and SYSTEM and rejects linked paths. A local link test and the Windows workflow ACL regression passed. | JSON and Excel backups remain readable plaintext for authorized users. Customer PC behavior still needs checking. |
| Python server banner | The loopback server no longer advertises its Python version. Local HTTP tests cover the header, CSP, Host rejection, and path rejection. | This does not replace operating-system patching. |
| Windows release | The workflow builds and tests installation, first backup, and backup ACL behavior before publishing. The owner chose to remove the antivirus scan gate. | No antivirus scan is performed; sleep/resume locking, physical printing, and customer backup recovery still need hands-on checks. |
| Print regression | Browser test now waits for the third print event instead of racing the assertion. Browser regression passes with OS printing stubbed. | Physical printer output has not been checked. |

## Checks run on the local review copy

- `npm test`: 17 tests passed.
- `python3 -m unittest scripts.test_serve -v`: 1 test passed.
- `python3 scripts/test-restore.py`: passed, including restore, lock, injection, print, and CSP checks.
- `npm run build:web`: passed and regenerated the browser Excel bundle and service worker hash.
- `npm audit --json` and `npm audit --omit=dev --json`: zero advisories at the time of this review.
- Gitleaks: 37-commit history and worktree scans found no secrets. No secret values were printed.
- Semgrep `p/default`: zero findings and zero tool errors with two GitHub Actions shell rules excluded because they parse PowerShell as Bash. The workflow scripts were separately syntax parsed with PowerShell; this does not validate their Windows behavior.
- OWASP ZAP passive baseline against the local server at `127.0.0.1` in an isolated network namespace: 61 pass, 0 fail, 1 warning. The warning was for nine ordinary source-code comments, manually checked as nonsecret. No live or third-party site was scanned.
- JavaScript syntax and `git diff --check`: passed.

## Before customer deployment

The Windows workflow tests installation, first backup, and backup ACL behavior. On a clean customer PC, still check backup restore, Excel opening, physical printing, and sleep/resume locking. The current release process does not run an antivirus scan. Consider encrypted backup storage if the customer requires data confidentiality from anyone who can use their Windows account; that would require a separate design and recovery plan. Keep Windows patched, use a dedicated user account, enable BitLocker, restrict remote access, and test offline recovery from a backup. This record is not a claim that the app is fully secure.
