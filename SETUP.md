# Setup

## 1. Register the GitHub App (owned by sil-org; needs an org owner or app manager)

https://github.com/organizations/sil-org/settings/apps/new

- Callback URL: `http://localhost:5173/` for now; add each Amplify branch URL (with a trailing `/`) after step 3
- Expire user authorization tokens: on
- Webhook: off
- Repository permissions, all **read-only**: Issues, Pull requests, Dependabot alerts
- Where can it be installed: **Any account** (a private App cannot be installed on a second account)

Copy the Client ID and generate a client secret. Never commit the secret.

## 2. Install the App

Install it on sil-org and kode-monki, choosing **only the app repos**. That selection
is the list Greenhouse shows.

## 3. Create the Amplify app

Connect this repo with branch `develop`, and add `main` once you create it for production. Amplify reads `amplify.yml`.
It needs a service role with `AmplifyBackendDeployFullAccess`.

Environment variables (set `APP_ORIGIN` separately for each branch):

| Name | Value |
|---|---|
| `VITE_GITHUB_CLIENT_ID` | Client ID from step 1 |
| `VITE_ALLOWED_OWNERS` | `sil-org,kode-monki` |
| `APP_ORIGIN` | that branch's URL, no trailing slash |

Secret (Hosting > Secrets): `GITHUB_CLIENT_SECRET`.

## Adding another organization

Add it to `VITE_ALLOWED_OWNERS`, redeploy, and have its owner install the App.
