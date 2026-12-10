# Desktop release signing

The installable web edition is available independently of the native signing process. It uses HTTPS, keeps the register on the device, and asks for folder permission before writing backups.

## Mac

Enroll the publishing person or organization in the Apple Developer Program. Create a **Developer ID Application** certificate and export it together with its private key as a password-protected P12. Store the base64-encoded P12 in the repository's GitHub Actions secret `MAC_CERT_P12` and its password in `MAC_CERT_PASSWORD`. Configure `APPLE_ID`, `APPLE_TEAM_ID`, and an Apple app-specific password in `APPLE_APP_SPECIFIC_PASSWORD`. Keep these values out of issues, chat, and commits. [Apple Developer ID](https://developer.apple.com/developer-id/)

Under **Actions → Prepare verified desktop downloads → Run workflow**, choose **main** and **mac**. The workflow signs with hardened runtime, notarizes and staples the app and disk image, then mounts the image and checks the app with Gatekeeper. Leave a rejected file closed and inspect the failed check before distributing it.

## Windows

The workflow expects a publicly trusted Authenticode certificate available to the build runner. For an exportable credential, configure the base64-encoded PFX in `WIN_CERT_PFX` and its password in `WIN_CERT_PASSWORD`. If the issuer requires a hardware key or cloud-backed signing, integrate that provider's signing step before running the Windows build. A self-signed certificate does not establish public publisher trust.

Run **Prepare verified desktop downloads** on **main** for **windows**. The workflow checks the signatures of both the installed executable and Setup, then scans Setup using Microsoft Defender. Windows SmartScreen also considers download reputation and may show a notice for a new publisher.

Only verified assets are attached to the customer release. The install page checks that release for the exact platform filenames. The old pilot is kept private.
