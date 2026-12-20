# Windows installer releases

The current public release is unsigned. The revised local workflow builds Setup, runs tests, scans with Microsoft Defender, and tests installation and first launch on Windows. After those steps succeed on protected main, the publishing job prepares a draft containing the EXE and SHA-256 checksum. Review and approve that draft before making it public. The security changes have not been pushed or released.

Windows may display an unknown-publisher or SmartScreen warning. A future code-signing certificate can identify the publisher. Signing is optional for this release and does not guarantee warning-free installation.

Configure `WINDOWS_CSC_LINK` and `WINDOWS_CSC_KEY_PASSWORD` as secrets in the protected `windows-build` environment when a compatible certificate is available. Electron Builder reads these through CSC_LINK and CSC_KEY_PASSWORD and uses SHA-256 signing. Leave both absent for unsigned builds. Do not place certificate files or passwords in the repository. A hardware-backed certificate or managed signing service requires its provider's integration; do not export a nonexportable key to fit this configuration. Require reviewers before exposing signing credentials and verify the installed EXE signature and timestamp on Windows before publication.
