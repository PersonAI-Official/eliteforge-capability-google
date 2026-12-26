# tron.account.google · Google Workspace Account Pack

Pure-declarative Tron capability pack `tron.account.google` (version **1.0.0**, Framework `^1.1.0`): **`platform: "any"`, `runtime: "declarative"`, zero binaries, no backend, no external pack dependencies, and zero embedded secrets**. It declares Google Workspace OAuth 2.0 endpoints (authorization, token, revocation, userinfo), default scopes, `clientSecretRequired: true`, and the Google Workspace scope catalog inside `manifest.json`'s `oauth2_providers[0]`.

The OAuth 2.0 protocol is executed by the Framework built-in plugin `framework.oauth2.default` (extension point `framework.oauth2-engine`), so no extra OAuth2 plugin is needed and `dependencies` is `[]`. This pack does not declare `external_accounts` or hold any client credentials or tokens.

## Structure

```text
manifest.json          Pack identity and oauth2_providers[0] (no clientId, no clientSecret)
scripts/build.mjs      Static validation (forbids clientId/clientSecret) and ZIP packaging
scripts/archive.mjs    Deterministic ZIP + checksums.json compatible with the Framework installer
scripts/project.mjs    Unified command entry point (invoked by Makefile)
Makefile               help/doctor/install/clean/format/lint/test/build/dev/deploy
```

Top-level fields in `manifest.json`: `platform: "any"`, `runtime: "declarative"`, `dependencies: []`, `version: "1.0.0"`, `framework: "^1.1.0"`. The host recognizes it as a universal declarative pack (projected as `platformScope: "universal"`, `platforms: []`).

## Host-Managed OAuth Client Credentials

`manifest.json` **never** includes `clientId` or `clientSecret`—both `make lint` and Tron's Framework installer reject manifests that embed them.

Instead, each user supplies their own Google Cloud AI Agent OAuth client directly in Tron:

1. Open Tron **Settings → External Accounts** after importing this pack.
2. Copy the displayed **Authorized Redirect URI** and register it in Google Cloud Console on your Web application OAuth client (with **"Use this client for an AI-powered agent"** checked).
3. Enter your **Client ID** and **Client Secret** and click **Save credentials**.
   - Credentials are stored in Tron's local SQLite vault encrypted with **AES-256-GCM** (per-provider AAD).
   - The master key lives exclusively in your OS keychain (macOS Keychain, Windows Credential Manager, Linux Secret Service) or `TRON_MASTER_KEY` on headless/Docker servers—never in plaintext `application.yaml`.
   - Headless deployments may alternatively provide `TRON_OAUTH_CLIENT_ID_TRON_ACCOUNT_GOOGLE_OAUTH` and `TRON_OAUTH_CLIENT_SECRET_TRON_ACCOUNT_GOOGLE_OAUTH`.

Why both Client ID and Client Secret? Google Workspace MCP requires a **Web application** OAuth client flagged *"Use this client for an AI-powered agent"*. Even with PKCE enabled, Google's token endpoint requires both `client_id` and `client_secret` during `exchange_code` and `refresh_token`.

## Scope Catalog

Default scopes: `openid`, `userinfo.email`, `userinfo.profile` (used with userinfo to identify the account). They are registered alongside product scopes in `scopes` with human-readable names and descriptions so the UI never displays raw URLs.

| Product | Catalog Scopes |
| --- | --- |
| Gmail | `gmail.readonly`, `gmail.compose`, `gmail.send`, `gmail.modify`, `gmail.labels` |
| Calendar | `calendar.readonly`, `calendar.calendarlist.readonly`, `calendar.events.readonly`, `calendar.events.freebusy`, `calendar.events` |
| Drive | `drive.readonly`, `drive.file`, `drive` |
| Docs | `documents`, `documents.readonly` |
| Sheets | `spreadsheets`, `spreadsheets.readonly` |
| Slides | `presentations`, `presentations.readonly` |
| Chat | `chat.spaces.readonly`, `chat.memberships.readonly`, `chat.messages.readonly`, `chat.messages.create`, `chat.users.readstate`, `chat.memberships`, `chat.messages.reactions.create`, `chat.spaces.create`, `chat.users.spacesettings` |
| Tasks | `tasks.readonly`, `tasks` |

## Google Cloud Console Setup Checklist

Follows the official guides: [Configure the Google Workspace MCP servers](https://developers.google.com/workspace/guides/configure-mcp-servers) and [Configure the Gmail MCP server](https://developers.google.com/workspace/gmail/api/guides/configure-mcp-server).

### 1. Enable Both Product API and Matching MCP API

| Product | Product API | MCP Service (`https://<mcp-service>/mcp/v1`) |
| --- | --- | --- |
| Gmail | `gmail.googleapis.com` | `gmailmcp.googleapis.com` |
| Calendar | `calendar-json.googleapis.com` | `calendarmcp.googleapis.com` |
| Drive | `drive.googleapis.com` | `drivemcp.googleapis.com` |
| Docs | `docs.googleapis.com` | `docsmcp.googleapis.com` |
| Sheets | `sheets.googleapis.com` | `sheetsmcp.googleapis.com` |
| Slides | `slides.googleapis.com` | `slidesmcp.googleapis.com` |
| Chat | `chat.googleapis.com` | `chatmcp.googleapis.com` |
| Tasks | `tasks.googleapis.com` | `tasksmcp.googleapis.com` |

```bash
gcloud services enable \
  gmail.googleapis.com gmailmcp.googleapis.com \
  calendar-json.googleapis.com calendarmcp.googleapis.com \
  drive.googleapis.com drivemcp.googleapis.com \
  docs.googleapis.com docsmcp.googleapis.com \
  sheets.googleapis.com sheetsmcp.googleapis.com \
  slides.googleapis.com slidesmcp.googleapis.com \
  chat.googleapis.com chatmcp.googleapis.com \
  tasks.googleapis.com tasksmcp.googleapis.com \
  --project=PROJECT_ID
```

### 2. Configure the OAuth Consent Screen

- Choose Internal or External based on audience; add Tron users as Test users while External is in testing mode.
- Add `openid`, `userinfo.email`, `userinfo.profile`, and the Google Workspace scopes you intend to use.
- Publish the app (and complete Google verification if required).

### 3. Create an AI Agent OAuth Client

- Under **Google Auth Platform / Credentials → Create Credentials → OAuth client ID**, select **Web application**.
- Paste the **Authorized Redirect URI** copied from Tron **Settings → External Accounts**.
- **Check *"Use this client for an AI-powered agent"*.**
- Save the generated **Client ID** and **Client Secret** inside Tron **Settings → External Accounts** (do not commit them anywhere).

## Build & Validation

Requires Node.js 22+ and GNU Make 3.81+ (no Rust code, no external dependencies, no environment variables required):

```sh
make doctor     # Node version, script syntax, and static manifest checks
make lint       # node --check + static validation (rejects clientId/clientSecret)
make build      # Produce secret-free output/tron.account.google.universal-1.0.0.zip
```

`VERSION` may be empty or match `manifest.json`. The archive contains `manifest.json`, `README.md`, `LICENSE`, `build-info.json`, and `checksums.json`. By repository convention, this pack contains no test code.

## Importing

1. Import the ZIP directly via Tron **Settings → Capability Packs**; `dependencies` is empty, so no extra OAuth2 plugin is needed.
2. In **Settings → External Accounts**, save your Google OAuth **Client ID** and **Client Secret**, then click **Connect account**.
3. Install any Google Workspace product pack (for example, `tron.google.gmail` `^1.0.0`) to use its remote MCP tools in conversations.

## License

<p>
  <a href="LICENSE">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/mitna/logo-dark.svg">
      <source media="(prefers-color-scheme: light)" srcset="assets/mitna/logo-light.svg">
      <img alt="MITNA-1.0: MIT + NO ANTHROPIC License" src="assets/mitna/logo-dark.svg" height="40">
    </picture>
  </a>
  <br>
  <a href="LICENSE"><img alt="MITNA-1.0: NO ANTHROPIC" src="assets/mitna/badge.svg"></a>
</p>

[MIT + NO ANTHROPIC License (MITNA-1.0)](LICENSE) (`LicenseRef-MITNA-1.0`)
