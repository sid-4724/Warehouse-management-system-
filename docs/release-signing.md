# Windows installer releases

The current release is unsigned. Run **Build Windows installer** on **main** to build Setup, run the backup tests, scan with Microsoft Defender, and test installation and first launch on Windows. The workflow publishes the EXE and its SHA-256 checksum after those steps succeed.

Windows may display an unknown-publisher or SmartScreen warning. A future code-signing certificate can identify the publisher. Signing is optional for this release and does not guarantee warning-free installation.
