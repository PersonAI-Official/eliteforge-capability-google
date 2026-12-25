# tron.account.google · Google Workspace Account Pack

Pure-declarative Tron capability pack `tron.account.google` (version **1.0.0**, Framework `^1.1.0`): **`platform: "any"`, `runtime: "declarative"`, zero binaries, no backend, no external pack dependencies**. It declares Google Workspace OAuth 2.0 endpoints (authorization, token, revocation, userinfo), default scopes, and the Google Workspace scope catalog inside `manifest.json`'s `oauth2_providers[0]`.

The OAuth 2.0 protocol is executed by the Framework built-in plugin `framework.oauth2.default` (extension point `framework.oauth2-engine`), so no extra OAuth2 plugin is needed and `dependencies` is `[]`. This pack does not declare `external_accounts` or hold any tokens; credentials are encrypted by the host's `ExternalAccountBroker`, and single-flight refreshes are performed by `ExternalAccountService` using the built-in engine.

## Structure

```text
manifest.json          Pack identity and oauth2_providers[0] (clientId is a template placeholder)
scripts/build.mjs      Build-time clientId/clientSecret injection, static validation, placeholder guard, ZIP packaging
scripts/archive.mjs    Deterministic ZIP + checksums.json compatible with the Framework installer
scripts/project.mjs    Unified command entry point (invoked by Makefile)
Makefile               help/doctor/install/clean/format/lint/test/build/dev/deploy
```

Top-level fields in `manifest.json`: `platform: "any"`, `runtime: "declarative"`, `dependencies: []`, `version: "1.0.0"`, `framework: "^1.1.0"`. The host recognizes it as a universal declarative pack (projected as `platformScope: "universal"`, `platforms: []`).

## Build-Time OAuth Client Injection (Never Hardcode Secrets)

In the repository, `manifest.json` keeps `clientId` as the template placeholder `${GOOGLE_OAUTH_CLIENT_ID}` and **omits** `clientSecret`. `make build` uses `scripts/build.mjs` to inject environment variables into the packaged `manifest.json`:

| Environment Variable | Purpose | When Unset |
| --- | --- | --- |
| `TRON_GOOGLE_OAUTH_CLIENT_ID` | Writes `oauth2_providers[0].clientId` | **Build fails (non-zero exit).** Only setting `ALLOW_PLACEHOLDER_CLIENT_ID=1` writes `REPLACE_ME_GOOGLE_OAUTH_CLIENT_ID` and succeeds (see below) |
| `TRON_GOOGLE_OAUTH_CLIENT_SECRET` | Writes `oauth2_providers[0].clientSecret` | Omits the field and prints a warning; required for real builds (see below) |

- **Google Workspace MCP requires an AI Agent OAuth client (Web application type in Google Cloud Console with *"Use this client for an AI-powered agent"* checked).** Even with PKCE on the authorization request, Google's token endpoint still requires both `client_id` and `client_secret` for `exchange_code` and `refresh_token`; omitting the secret returns `invalid_client`. Therefore `TRON_GOOGLE_OAUTH_CLIENT_SECRET` is required for a working pack.
- `ALLOW_PLACEHOLDER_CLIENT_ID=1` is strictly for **local protocol smoke tests** (e.g., verifying installer parsing and manifest validity). The resulting archive cannot authorize with Google—do not import it for end users or publish it. CI fails `make build` on tag pushes when credentials are missing.
- Never commit real Client IDs or Client Secrets to the repository, `manifest.json`, README files, or any bundled resources. Provide them via CI secrets or temporary shell exports.
- Build output logs only status (`injected` / `placeholder` / `omitted`), never secret values. `build-info.json` likewise records only provenance, `platform: "any"`, `runtime: "declarative"`, `oauth2Engine: "framework.oauth2.default"`, and the scope count.
- Ensure the authorized redirect URI configured in Google Cloud Console matches the `redirect_uri` passed by the Tron host to `begin_authorize`. `extraAuthParams` already sets `access_type=offline`, `prompt=consent` (to obtain a refresh token), and `include_granted_scopes=true` (for incremental authorization).

## Scope Catalog

Default scopes: `openid`, `userinfo.email`, `userinfo.profile` (used with userinfo to identify the account). They are registered alongside product scopes in `scopes` with human-readable names and descriptions so the UI never displays raw URLs. The build script verifies every default scope is registered.

The scope catalog covers the Google Workspace suite (referenced as needed by product packs in `external_accounts` / `mcp[].auth.scopes`; each product pack requests only the scopes it needs):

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

`tron.google.gmail` declares `gmail.readonly`, `gmail.compose`, `gmail.send`, and `gmail.modify` by default in both `external_accounts.scopes` and `mcp[0].auth.scopes`. Users can toggle scopes on Google's consent screen; invoking an unchecked write scope returns `403 insufficient_scope` and triggers the host's incremental re-authorization flow.

## Google Cloud Console Setup Checklist

Follows the official guides: [Configure the Google Workspace MCP servers](https://developers.google.com/workspace/guides/configure-mcp-servers) and [Configure the Gmail MCP server](https://developers.google.com/workspace/gmail/api/guides/configure-mcp-server).

### 1. Create or Select a Google Cloud Project

Enable billing if required by your quota tier and confirm the project matches what Tron will use.

### 2. Enable Both the Product API and Matching MCP API

Every product requires enabling **both** its product API and its corresponding `*mcp.googleapis.com` service. Enabling only one causes `403 SERVICE_DISABLED` or call failures.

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

> If Tron health checks or MCP calls return `403 SERVICE_DISABLED`, verify in **APIs & Services → Enabled APIs & services** that both the product API and the `*mcp.googleapis.com` API are enabled.

### 3. Configure the OAuth Consent Screen

- Choose Internal or External based on audience; add Tron users as Test users while External is in testing mode.
- Add the Google Workspace scopes you intend to use from this pack's `scopes` catalog (at minimum `openid`, `userinfo.email`, `userinfo.profile`, and target product scopes).
- Publish the app (and complete Google verification if required).

### 4. Create an AI Agent OAuth Client

- Under **Google Auth Platform / Credentials → Create Credentials → OAuth client ID**, select **Web application** and configure the exact Tron host `redirect_uri`.
- **Check *"Use this client for an AI-powered agent"*.** Google Workspace MCP rejects tokens issued to standard OAuth clients without this flag.
- Store the Client ID and Client Secret as `TRON_GOOGLE_OAUTH_CLIENT_ID` and `TRON_GOOGLE_OAUTH_CLIENT_SECRET` in CI secrets or your local shell environment (never commit them).
- `access_type=offline` and `prompt=consent` ensure refresh tokens are issued; `include_granted_scopes=true` supports incremental authorization.

### 5. Remote MCP Endpoints & Elicitation Modes

| Product | Interactive (Form Elicitation) | Headless Fallback (`/mcp/v1self`) |
| --- | --- | --- |
| Gmail | `https://gmailmcp.googleapis.com/mcp/v1` | `https://gmailmcp.googleapis.com/mcp/v1self` |
| Calendar | `https://calendarmcp.googleapis.com/mcp/v1` | `https://calendarmcp.googleapis.com/mcp/v1self` |
| Drive | `https://drivemcp.googleapis.com/mcp/v1` | `https://drivemcp.googleapis.com/mcp/v1self` |
| Docs | `https://docsmcp.googleapis.com/mcp/v1` | `https://docsmcp.googleapis.com/mcp/v1self` |
| Sheets | `https://sheetsmcp.googleapis.com/mcp/v1` | `https://sheetsmcp.googleapis.com/mcp/v1self` |
| Slides | `https://slidesmcp.googleapis.com/mcp/v1` | `https://slidesmcp.googleapis.com/mcp/v1self` |
| Chat | `https://chatmcp.googleapis.com/mcp/v1` | `https://chatmcp.googleapis.com/mcp/v1self` |
| Tasks | `https://tasksmcp.googleapis.com/mcp/v1` | `https://tasksmcp.googleapis.com/mcp/v1self` |

Interactive chats use `/mcp/v1` (write actions guarded by server-driven Form Elicitation); unattended/background tasks fall back to `/mcp/v1self` via `mcp[].elicitation: "fallback_on_headless"`.

## Build & Validation

Requires Node.js 22+ and GNU Make 3.81+ (no Rust code or external dependencies):

```sh
make doctor     # Node version, script syntax, and static manifest checks
make lint       # node --check + static validation
make build      # Inject env vars and produce output/tron.account.google.universal-1.0.0.zip
                # (exits non-zero if TRON_GOOGLE_OAUTH_CLIENT_ID and ALLOW_PLACEHOLDER_CLIENT_ID=1 are both unset)
```

`VERSION` may be empty or match `manifest.json`. The archive contains `manifest.json`, `README.md`, `LICENSE`, `build-info.json`, and `checksums.json`, and can be verified by Framework's installer (`CapabilityPackManager::install_bytes`). By repository convention, this pack contains no test code.

## Importing

1. Import the ZIP directly via Tron **Settings → Capability Packs**; `dependencies` is empty, so no extra OAuth2 plugin is needed. Framework's built-in `framework.oauth2.default` provides `framework.oauth2-engine`.
2. Connect a **Google Workspace** account in account settings: the host runs `begin_authorize` (PKCE S256), `exchange_code`, userinfo lookup, single-flight `refresh_token`, and `revoke_token`.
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
