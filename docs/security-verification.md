# Verification record

Changes are local and unpublished. No certificate, credential or backup data was logged or committed.

| Finding | Implementation status | Evidence |
| --- | --- | --- |
| 1. Lock | Implemented; Windows sleep/resume needs native verification | `src/core/security.js`, `scripts/test-restore.py` |
| 2. Restore validation | Implemented | Shared schema, IndexedDB rollback and protected-setting browser tests |
| 3. Dependencies | Updated; full npm audit reports zero advisories | `package-lock.json`, full audit, workbook tests |
| 4. HTML injection | Shared escaping and sanitized sinks implemented | `src/core/safe-html.js`, escaped report/form templates, malicious-name browser test |
| 5. IPC/import limits and staging | Implemented with documented per-file atomicity | `desktop/main.cjs`, `desktop/files.cjs`, schema and failure tests |
| 6. Plaintext backup protection | Partially fixed; Windows ACL implementation needs native verification | `desktop/permissions.cjs`; encrypted recovery proposal only |
| 7. Workflow hardening | Code implemented; repository protection needs owner action | `.github/workflows/verified-downloads.yml` |
| 8. Signing | Needs owner certificate/service and Windows verification | `docs/release-signing.md`; unsigned mode retained |
| 9. Browser server | Implemented | `scripts/serve.py` with loopback, Host validation, file allowlist and headers |
| 10. Checksums | Implemented | Download UI links and PowerShell instructions; release artifacts include checksums |

The automated browser suite covers invalid restore, rollback, retained recovery, valid restore, security-setting preservation, lock/unlock with unsaved forms, idle timeout, unsafe party text, current-password authorization, timeout updates, password change/removal and first-time password activation. Inward/outward report and print-slip DOM checks confirm injected vehicle text is displayed without an image element; OS printing is stubbed. The separate outward regression passes cascading selection, save and edit scenarios. Seven native tests cover workbook contents and formula-like text, generation/replacement failure and directory-link rejection. JavaScript parsing and whitespace checks pass. The loopback server passes header, restricted-file and unexpected-Host checks.

Semgrep, Electronegativity and eslint-plugin-security were not available in this workspace. These changes are not a penetration-test certification. A Windows test account is still needed for installation, ACL enforcement, Excel opening, OS printing, real suspend/resume and Defender/SmartScreen behavior. The unsigned app is not guaranteed warning-free. Do not deploy this unreviewed local change set to clients until those checks pass.

The local Electron Builder check packaged the Windows application and reached NSIS, then failed with `spawn wine ENOENT` while creating the uninstaller. Wine is absent from this Linux environment. No completed, verified Setup installer was produced. Partial files under dist are build intermediates and must not be distributed. The existing Windows workflow remains the route for a native build after the owner authorizes pushing and running it. No workflow was triggered by this work.
