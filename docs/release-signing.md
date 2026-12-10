# Windows release signing

The workflow expects a publicly trusted Authenticode certificate available to the build runner. For an exportable credential, configure the base64-encoded PFX in `WIN_CERT_PFX` and its password in `WIN_CERT_PASSWORD`. If the issuer requires a hardware key or cloud-backed signing, integrate that provider's signing step before running the Windows build. A self-signed certificate does not establish public publisher trust.

Run **Prepare verified Windows download** on **main**. The workflow checks the signatures of both the installed executable and Setup, then scans Setup using Microsoft Defender. Windows SmartScreen also considers download reputation and may show a notice for a new publisher.

Only verified assets are attached to the customer release. The install page checks that release for the exact platform filenames. The old pilot is kept private.
