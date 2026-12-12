# Firefox releases

Each annotated release tag publishes desktop, Chrome, Edge and Firefox ZIPs. The Firefox ZIP supports temporary testing. With neither signing secret configured and no signed XPI on a draft, the workflow skips submission to Mozilla. If just one secret is set or signing fails, the release stops for review.

For permanent Firefox installation, configure signing or supply a signed XPI on a release draft before pushing the tag. To configure signing, open **Settings → Secrets and variables → Actions** and create two repository secrets.

| Secret name | Value from Mozilla Add-ons |
| --- | --- |
| `AMO_JWT_ISSUER` | JWT issuer |
| `AMO_JWT_SECRET` | JWT secret |

A push of an annotated `vX.Y.Z` tag runs the package and test jobs first. With both secrets configured, the release workflow submits the Firefox build to Mozilla for unlisted signing and adds the returned `.xpi` and its SHA-256 checksum to the GitHub release. Firefox users can install the signed download from the gear menu in `about:addons` using **Install Add-on From File**. The Firefox ZIP remains available for temporary installs.

If the signing step reports `Forbidden` and asks for the distribution agreement and review policies, the add-on owner must review and accept them on [Mozilla's API Credentials page](https://addons.mozilla.org/en-US/developers/addon/api/key/). Rerun the failed release jobs afterward. If Mozilla already has the version and is still reviewing it, check that version in the Add-ons Developer Hub before retrying.

Before announcing a signed Firefox release, confirm the matching `T3CodePlus-extension-firefox-<version>.xpi` is present in GitHub Releases and its hash matches `SHA256SUMS.txt`. Install it over the previous signed version in an isolated Firefox profile to verify the version changes and settings carry over. [Plus's Windows updater](../README.md#github-updates-on-windows) detects the published XPI and links directly to it from Options.

## Recover a release when the signing API is unavailable

The same release can ship with an XPI signed through the [Mozilla Add-ons Developer Hub](https://addons.mozilla.org/developers/). This uses the add-on owner's browser sign-in and still requires Mozilla's approval and signature.

1. Download the **firefox-signing-inputs** artifact from the failed tag run. Use its Firefox ZIP and `firefox-source.zip` to [submit a new unlisted version](https://extensionworkshop.allizom.org/documentation/publish/submitting-an-add-on/) of the existing Plus add-on. If the version was already submitted, open it in the Hub to download the signed XPI when ready.
2. Verify that Firefox installs the XPI over the previous signed version in an isolated profile. Name the file `T3CodePlus-extension-firefox-<version>.xpi` and attach it to a **draft** GitHub release for the same existing `vX.Y.Z` tag.
3. Rerun the failed jobs on the original tag run. CI checks the XPI against the original Firefox ZIP, adds the checksums and the other browser packages, and publishes the draft as one release.

For a tag that predates this workflow, reuse the **release** artifact from its tag run and the same signed XPI. The tag's original workflow continues to use its original signing steps. Verify the XPI against the artifact with `python scripts/verify-firefox-xpi.py <Firefox ZIP> <signed XPI>`, add its SHA-256 to `SHA256SUMS.txt`, then attach the checked packages and checksum file to the draft before publishing it.

Installed Firefox versions can keep using the most recent signed release while a newer version is waiting for a signature. On Windows, Plus offers the newest published signed upgrade above the installed version, even when GitHub's latest release has only an unsigned ZIP.

## Reproduce the Firefox package for Mozilla review

Extract the submitted source ZIP. From its root, use Node.js 22.2 or later and run:

```sh
npm ci
npm run package
```

The Firefox package is `release/T3CodePlus-extension-firefox-<version>.zip`. The build bundles `src/core/index.js` into `extension/core.js`. The packager prepares the Firefox manifest and adds the extension files to the ZIP.
