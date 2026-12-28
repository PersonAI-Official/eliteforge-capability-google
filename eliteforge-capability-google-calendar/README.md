# Google Calendar Capability Pack

**Pure-declarative capability pack · `platform: "any"` · `runtime: "declarative"`** — version **1.1.0**, Framework `^1.1.0`.

`tron.google.calendar` connects Agents to **Google's official hosted remote Calendar MCP server** (`https://calendarmcp.googleapis.com/mcp/v1`) for listing calendars, searching and managing events, responding to invitations, and suggesting meeting times. The entire pack contains only `manifest.json`, `skills/`, docs, and checksums—**a few KB, zero compilation, cross-platform, and no native binaries**:

```mermaid
flowchart LR
    Agent[Agent run] -->|Calendar MCP tools| Host[Tron host: framework.mcp + framework.oauth2.default]
    Host -->|ExternalAccountBroker Bearer token| MCP[Google Remote Calendar MCP<br/>calendarmcp.googleapis.com/mcp/v1]
    MCP -->|User OAuth token| API[Google Calendar API]
    Account[tron.account.google 1.1.0<br/>Google OAuth endpoints & scope catalog] -.-> Host
    Skill[skills/calendar/SKILL.md] -.-> Agent
```

Key constraints:

- A single `tron.google.calendar.any-1.1.0.zip` works across macOS / Windows / Linux / WSL with **no Mach-O / ELF / PE binaries** and no `.exe` / `.dll` / `.dylib` / `.so` files;
- `manifest.json` omits `backend` and `implementations`; tools are served dynamically by the remote MCP server;
- OAuth 2.0 is handled by Framework's built-in `framework.oauth2.default` engine—**no extra OAuth2 plugin is required**, and credentials are encrypted by Tron's `ExternalAccountBroker`;
- The sole dependency is `tron.account.google ^1.1.0` (declarative Google Workspace OAuth endpoints + scope catalog).

## Manifest Summary

```json
{
  "manifest_version": 1,
  "id": "tron.google.calendar",
  "platform": "any",
  "runtime": "declarative",
  "version": "1.1.0",
  "framework": "^1.1.0",
  "dependencies": [{ "id": "tron.account.google", "version": "^1.1.0" }],
  "external_accounts": [{
    "accountKind": "google.workspace",
    "required": true,
    "scopes": [
      "https://www.googleapis.com/auth/calendar.readonly",
      "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
      "https://www.googleapis.com/auth/calendar.events.readonly",
      "https://www.googleapis.com/auth/calendar.events.freebusy",
      "https://www.googleapis.com/auth/calendar.events"
    ]
  }],
  "mcp": [{
    "id": "tron.google.calendar.mcp",
    "transport": "http",
    "url": "https://calendarmcp.googleapis.com/mcp/v1",
    "fallback_url": "https://calendarmcp.googleapis.com/mcp/v1self",
    "elicitation": "fallback_on_headless",
    "auth": {
      "kind": "external_account",
      "accountKind": "google.workspace",
      "scopes": ["…calendar.readonly", "…calendar.calendarlist.readonly", "…calendar.events.readonly", "…calendar.events.freebusy", "…calendar.events"]
    },
    "skills": { "enabled": true }
  }],
  "skills": ["skills"],
  "resources": ["README.md", "build-info.json"]
}
```

### Permission Policy (Zero Extra Configuration UI)

- Declares 5 Calendar scopes by default: `calendar.readonly`, `calendar.calendarlist.readonly`, `calendar.events.readonly`, `calendar.events.freebusy`, and `calendar.events`. Users can toggle individual scopes on the Google consent screen.
- Sensitive write operations trigger **MCP Form Elicitation** on `/mcp/v1`: Tron shows an inline confirmation form and executes only after user approval (reject/cancel aborts).
- If a scope was unchecked during sign-in, the MCP layer returns `403 insufficient_scope`, and Tron presents a one-click incremental authorization prompt.

### Interactive `/mcp/v1` vs. Headless Fallback `/mcp/v1self`

- Interactive chat: uses `https://calendarmcp.googleapis.com/mcp/v1` with the full toolset; sensitive write actions require Form Elicitation approval.
- Unattended / background tasks: `elicitation: "fallback_on_headless"` switches to `https://calendarmcp.googleapis.com/mcp/v1self` with elicitation disabled. It provides `list_events`, `get_event`, `list_calendars`, `suggest_time`, `create_event`, and `update_event`, omitting deletion and RSVP tools.

### Tool Overview

Actual tool lists and schemas are determined by the Google MCP server and each Run; the host typically exposes tools as `mcp_tron_google_calendar_mcp_<remote_tool_name>`.

| Category | Remote Tools |
| --- | --- |
| Read | `list_calendars`, `list_events`, `search_events`, `get_event`, `suggest_time` |
| Write | `create_event`, `update_event`, `delete_event`, `respond_to_event` |

`skills/calendar/SKILL.md` provides usage workflows, elicitation/fallback guidance, and safety instructions.

## Google Cloud Console Setup Checklist

Remote Calendar MCP authenticates via user-delegated Google OAuth 2.0. See [Configure the Google Workspace MCP servers](https://developers.google.com/workspace/guides/configure-mcp-servers).

### 1. Enable Both APIs

Enable both **Google Calendar API** and **Google Calendar MCP API** in your Google Cloud project (enabling only one returns `403 SERVICE_DISABLED` or call failures):

```bash
gcloud services enable calendar-json.googleapis.com calendarmcp.googleapis.com --project=PROJECT_ID
```

### 2. Configure the OAuth Consent Screen

- Select Internal or External as appropriate; add users as Test users while in External testing mode.
- Add `openid`, `userinfo.email`, `userinfo.profile`, and the Calendar scopes (`calendar.readonly`, `calendar.calendarlist.readonly`, `calendar.events.readonly`, `calendar.events.freebusy`, `calendar.events`).
- Publish the app and complete Google verification if required.

### 3. Create an AI Agent OAuth Client

- Under **Credentials → Create Credentials → OAuth client ID**, configure the application type and redirect URI required by the Tron host; **the redirect URI must match `redirect_uri` passed to `begin_authorize` exactly**.
- **Check *"Use this client for an AI-powered agent"*.** Google Workspace MCP rejects tokens from standard OAuth clients without this flag.
- Enter your Client ID and Client Secret in Tron **Settings → External Accounts** (stored encrypted with AES-256-GCM; master key in OS keychain or `TRON_MASTER_KEY`). See [`eliteforge-capability-account-google`](../eliteforge-capability-account-google/README.md). Neither this pack nor `tron.account.google` embeds any client secrets.

### 4. Using in Tron

1. Import `tron.account.google ^1.1.0` and `tron.google.calendar ^1.1.0`.
2. Connect your Google Workspace account under **Settings → External Service Accounts** and grant the required scopes.
3. Enable the Google Calendar capability pack in your Agent; background tasks automatically fall back to `/mcp/v1self`.

### Troubleshooting

| Symptom | Fix |
| --- | --- |
| `403 SERVICE_DISABLED` | Confirm both `calendar-json.googleapis.com` and `calendarmcp.googleapis.com` are enabled |
| `403 insufficient_scope` | Use Tron's incremental authorization card; ensure required scopes are checked |
| `invalid_client` / client rejected | Confirm **Use this client for an AI-powered agent** is checked, redirect URI matches exactly, and Client Secret is injected |
| Write tools missing on `/mcp/v1self` | Headless mode omits interactive-approval tools by design; run from an interactive chat |
| Missing built-in OAuth2 engine | Upgrade Tron to a version supporting Framework `^1.1.0` (built-in `framework.oauth2.default`) |

## Build & Validation

No Rust / Cargo / platform matrix required—only Node.js 22+ and GNU Make 3.81+:

```sh
make doctor     # Node version, script syntax, and static manifest checks
make lint       # Same checks, plus confirms native/ and packager/ are absent
make build      # Produces output/tron.google.calendar.any-1.1.0.zip
```

`build-info.json` records `platform: "any"`, `runtime: "declarative"`, MCP URLs/fallback, dependencies, `googleCloud.productApi: "calendar-json.googleapis.com"`, `googleCloud.mcpApi: "calendarmcp.googleapis.com"`, and `oauthClientAiAgentRequired: true` (no secrets). By repository convention, this pack contains no test code (`make test` skips explicitly).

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
