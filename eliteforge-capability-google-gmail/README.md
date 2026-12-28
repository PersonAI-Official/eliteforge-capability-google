# Google Gmail Capability Pack

**Pure-declarative capability pack · `platform: "any"` · `runtime: "declarative"`** — version **1.1.0**, Framework `^1.1.0`.

`tron.google.gmail` connects Agents to **Google's official hosted remote Gmail MCP server** (`https://gmailmcp.googleapis.com/mcp/v1`) for searching, reading, composing, and managing the user's connected Gmail mailbox. The entire pack contains only `manifest.json`, `skills/`, docs, and checksums—**a few KB, zero compilation, cross-platform, and no native binaries**:

```mermaid
flowchart LR
    Agent[Agent run] -->|Gmail MCP tools| Host[Tron host: framework.mcp + framework.oauth2.default]
    Host -->|ExternalAccountBroker Bearer token| GmailMCP[Google Remote Gmail MCP<br/>gmailmcp.googleapis.com/mcp/v1]
    GmailMCP -->|User OAuth token| GmailAPI[Gmail API]
    Account[tron.account.google 1.1.0<br/>Google OAuth endpoints & scope catalog] -.-> Host
    Skill[skills/gmail/SKILL.md] -.-> Agent
```

Key constraints:

- A single `tron.google.gmail.any-1.1.0.zip` works across macOS / Windows / Linux / WSL with **no Mach-O / ELF / PE binaries** and no `.exe` / `.dll` / `.dylib` / `.so` files;
- `manifest.json` omits `backend` and `implementations`; tools are served dynamically by the remote MCP server;
- OAuth 2.0 is handled by Framework's built-in `framework.oauth2.default` engine—**no extra OAuth2 plugin is required**, and credentials are encrypted by Tron's `ExternalAccountBroker`;
- The sole dependency is `tron.account.google ^1.1.0` (declarative Google Workspace OAuth endpoints + scope catalog).

## Manifest Summary

```json
{
  "manifest_version": 1,
  "id": "tron.google.gmail",
  "platform": "any",
  "runtime": "declarative",
  "version": "1.1.0",
  "framework": "^1.1.0",
  "dependencies": [{ "id": "tron.account.google", "version": "^1.1.0" }],
  "external_accounts": [{
    "accountKind": "google.workspace",
    "required": true,
    "scopes": [
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/gmail.compose",
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/gmail.modify"
    ]
  }],
  "mcp": [{
    "id": "tron.google.gmail.mcp",
    "transport": "http",
    "url": "https://gmailmcp.googleapis.com/mcp/v1",
    "fallback_url": "https://gmailmcp.googleapis.com/mcp/v1self",
    "elicitation": "fallback_on_headless",
    "auth": {
      "kind": "external_account",
      "accountKind": "google.workspace",
      "scopes": ["…gmail.readonly", "…gmail.compose", "…gmail.send", "…gmail.modify"]
    },
    "skills": { "enabled": true }
  }],
  "skills": ["skills"],
  "resources": ["README.md", "build-info.json"]
}
```

### Permission Policy (Zero Extra Configuration UI)

- Requests 4 common Gmail read/write scopes by default: `gmail.readonly`, `gmail.compose`, `gmail.send`, and `gmail.modify`. Users can toggle individual scopes on the Google consent screen.
- Sensitive write operations trigger **MCP Form Elicitation** on `/mcp/v1`: Tron shows an inline confirmation form and executes only after user approval (reject/cancel aborts).
- If a write scope was unchecked during sign-in, the MCP layer returns `403 insufficient_scope` (`WWW-Authenticate: Bearer error="insufficient_scope", scope="…"`), and Tron presents a one-click incremental authorization prompt.

### Interactive `/mcp/v1` vs. Headless Fallback `/mcp/v1self`

- Interactive chat: uses `https://gmailmcp.googleapis.com/mcp/v1` with the full toolset (30 tools); send/reply/forward require Form Elicitation approval.
- Unattended / background tasks: `elicitation: "fallback_on_headless"` switches to `https://gmailmcp.googleapis.com/mcp/v1self` with elicitation disabled so headless runs never hang; this endpoint omits interactive-approval tools such as `send_message`, `reply`, and `forward` (25 tools).

### Tool Overview

Actual tool lists and schemas are determined by the Google MCP server and each Run; the host typically exposes tools as `mcp_tron_google_gmail_mcp_<remote_tool_name>`.

| Category | Remote Tools |
| --- | --- |
| Search / Read | `search_threads`, `get_thread`, `get_message`, `get_draft`, `list_drafts`, `list_labels`, `list_filters` |
| Drafts / Send | `create_draft`, `update_draft`, `send_message`, `reply`, `forward` |
| Labels & Management | `label_thread`, `unlabel_thread`, `label_message`, `update_message_labels`, `unlabel_message`, `trash_thread`, `untrash_thread`, `mark_thread_spam`, `unmark_thread_spam`, `trash_message`, `untrash_message`, `mark_message_spam`, `unmark_message_spam`, `create_label`, `update_label`, `create_filter`, `apply_sensitive_thread_label`, `apply_sensitive_message_label` |

`skills/gmail/SKILL.md` provides usage workflows, Gmail search syntax, elicitation/fallback guidance, and error troubleshooting.

## Google Cloud Console Setup Checklist

Remote Gmail MCP authenticates via user-delegated Google OAuth 2.0. See [Configure the Gmail MCP server](https://developers.google.com/workspace/gmail/api/guides/configure-mcp-server) and [Configure the Google Workspace MCP servers](https://developers.google.com/workspace/guides/configure-mcp-servers).

### 1. Enable Both APIs

Enable both **Gmail API** and **Gmail MCP API** in your Google Cloud project (enabling only one returns `403 SERVICE_DISABLED` or call failures):

```bash
gcloud services enable gmail.googleapis.com gmailmcp.googleapis.com --project=PROJECT_ID
```

### 2. Configure the OAuth Consent Screen

- Select Internal or External as appropriate; add users as Test users while in External testing mode.
- Add `openid`, `userinfo.email`, `userinfo.profile`, and the Gmail scopes (`gmail.readonly`, `gmail.compose`, `gmail.send`, `gmail.modify`).
- Publish the app and complete Google verification if required.

### 3. Create an AI Agent OAuth Client

- Under **Credentials → Create Credentials → OAuth client ID**, configure the application type and redirect URI required by the Tron host; **the redirect URI must match `redirect_uri` passed to `begin_authorize` exactly**.
- **Check *"Use this client for an AI-powered agent"*.** Google Workspace MCP rejects tokens from standard OAuth clients without this flag.
- Enter your Client ID and Client Secret in Tron **Settings → External Accounts** (stored encrypted with AES-256-GCM; master key in OS keychain or `TRON_MASTER_KEY`). See [`eliteforge-capability-account-google`](../eliteforge-capability-account-google/README.md). Neither this pack nor `tron.account.google` embeds any client secrets.
- `tron.account.google`'s `extraAuthParams` already sets `access_type=offline`, `prompt=consent`, and `include_granted_scopes=true` for refresh tokens and incremental authorization.

### 4. Using in Tron

1. Import `tron.account.google ^1.1.0` and `tron.google.gmail ^1.1.0`.
2. Connect your Google Workspace account under **Settings → External Service Accounts** and grant the Gmail scopes.
3. Enable the Gmail capability pack in your Agent; background tasks automatically fall back to `/mcp/v1self`.

### Troubleshooting

| Symptom | Fix |
| --- | --- |
| `403 SERVICE_DISABLED` | Confirm both `gmail.googleapis.com` and `gmailmcp.googleapis.com` are enabled |
| `403 insufficient_scope` | Use Tron's incremental authorization card; ensure required write scopes are checked |
| `invalid_client` / client rejected | Confirm **Use this client for an AI-powered agent** is checked, redirect URI matches exactly, and Client Secret is injected |
| Send tools missing on `/mcp/v1self` | Headless mode omits `send_message`/`reply`/`forward` by design; use `create_draft` or send from an interactive chat |
| Missing built-in OAuth2 engine | Upgrade Tron to a version supporting Framework `^1.1.0` (built-in `framework.oauth2.default`) |

## Build & Validation

No Rust / Cargo / platform matrix required—only Node.js 22+ and GNU Make 3.81+:

```sh
make doctor     # Node version, script syntax, and static manifest checks
make lint       # Same checks, plus confirms native/ and packager/ are absent
make build      # Produces output/tron.google.gmail.any-1.1.0.zip
```

- Static validation verifies `platform: "any"`, `runtime: "declarative"`, no `backend`, no `implementations`, exact `mcp[0]` fields, matching `external_accounts` / `mcp[0].auth.scopes`, and `tron.account.google ^1.1.0`.
- Before archiving, every file is scanned to reject `.exe` / `.dll` / `.dylib` / `.so` suffixes and Mach-O / ELF / PE headers.
- The deterministic ZIP contains `manifest.json`, `README.md`, `build-info.json`, `checksums.json`, and `skills/gmail/SKILL.md`.
- `build-info.json` records `platform: "any"`, `runtime: "declarative"`, MCP URLs/fallback, dependencies, `googleCloud.productApi: "gmail.googleapis.com"`, `googleCloud.mcpApi: "gmailmcp.googleapis.com"`, and `oauthClientAiAgentRequired: true` (no secrets).
- `VERSION` may be empty or match `manifest.json`. By repository convention, this pack contains no test code (`make test` skips explicitly).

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
