# Google Chat Capability Pack

**Pure-declarative capability pack · `platform: "any"` · `runtime: "declarative"`** — version **1.1.0**, Framework `^1.1.0`.

**Only Google Workspace (enterprise) accounts are supported; personal Gmail accounts cannot use this pack.**

`tron.google.chat` connects Agents to **Google's official hosted remote Chat MCP server** (`https://chatmcp.googleapis.com/mcp/v1`) for searching conversations, reading and sending messages, adding reactions, managing memberships, updating read states, and adjusting notification settings. The entire pack contains only `manifest.json`, `skills/`, docs, and checksums—**a few KB, zero compilation, cross-platform, and no native binaries**:

```mermaid
flowchart LR
    Agent[Agent run] -->|Chat MCP tools| Host[Tron host: framework.mcp + framework.oauth2.default]
    Host -->|ExternalAccountBroker Bearer token| MCP[Google Remote Chat MCP<br/>chatmcp.googleapis.com/mcp/v1]
    MCP -->|User OAuth token| API[Google Chat API]
    Account[tron.account.google 1.1.0<br/>Google OAuth endpoints & scope catalog] -.-> Host
    Skill[skills/chat/SKILL.md] -.-> Agent
```

Key constraints:

- A single `tron.google.chat.any-1.1.0.zip` works across macOS / Windows / Linux / WSL with **no Mach-O / ELF / PE binaries** and no `.exe` / `.dll` / `.dylib` / `.so` files;
- `manifest.json` omits `backend` and `implementations`; tools are served dynamically by the remote MCP server;
- OAuth 2.0 is handled by Framework's built-in `framework.oauth2.default` engine—**no extra OAuth2 plugin is required**, and credentials are encrypted by Tron's `ExternalAccountBroker`;
- The sole dependency is `tron.account.google ^1.1.0` (declarative Google Workspace OAuth endpoints + scope catalog).

## Manifest Summary

```json
{
  "manifest_version": 1,
  "id": "tron.google.chat",
  "platform": "any",
  "runtime": "declarative",
  "version": "1.1.0",
  "framework": "^1.1.0",
  "dependencies": [{ "id": "tron.account.google", "version": "^1.1.0" }],
  "external_accounts": [{
    "accountKind": "google.workspace",
    "required": true,
    "scopes": [
      "https://www.googleapis.com/auth/chat.spaces.readonly",
      "https://www.googleapis.com/auth/chat.memberships.readonly",
      "https://www.googleapis.com/auth/chat.messages.readonly",
      "https://www.googleapis.com/auth/chat.messages.create",
      "https://www.googleapis.com/auth/chat.users.readstate",
      "https://www.googleapis.com/auth/chat.memberships",
      "https://www.googleapis.com/auth/chat.messages.reactions.create",
      "https://www.googleapis.com/auth/chat.spaces.create",
      "https://www.googleapis.com/auth/chat.users.spacesettings"
    ]
  }],
  "mcp": [{
    "id": "tron.google.chat.mcp",
    "transport": "http",
    "url": "https://chatmcp.googleapis.com/mcp/v1",
    "fallback_url": "https://chatmcp.googleapis.com/mcp/v1self",
    "elicitation": "fallback_on_headless",
    "auth": {
      "kind": "external_account",
      "accountKind": "google.workspace",
      "scopes": ["…chat.spaces.readonly", "…chat.memberships.readonly", "…chat.messages.readonly", "…chat.messages.create", "…chat.users.readstate", "…chat.memberships", "…chat.messages.reactions.create", "…chat.spaces.create", "…chat.users.spacesettings"]
    },
    "skills": { "enabled": true }
  }],
  "skills": ["skills"],
  "resources": ["README.md", "build-info.json"]
}
```

### Permission Policy (Zero Extra Configuration UI)

- Declares 9 Chat scopes by default: `chat.spaces.readonly`, `chat.memberships.readonly`, `chat.messages.readonly`, `chat.messages.create`, `chat.users.readstate`, `chat.memberships`, `chat.messages.reactions.create`, `chat.spaces.create`, and `chat.users.spacesettings`. Users can toggle individual scopes on the Google consent screen.

> In addition to enabling `chat.googleapis.com` and `chatmcp.googleapis.com`, complete the basic Chat app configuration under the Google Chat API settings in Google Cloud Console.

- Sensitive write operations trigger **MCP Form Elicitation** on `/mcp/v1`: Tron shows an inline confirmation form and executes only after user approval (reject/cancel aborts).
- If a scope was unchecked during sign-in, the MCP layer returns `403 insufficient_scope`, and Tron presents a one-click incremental authorization prompt.

### Interactive `/mcp/v1` vs. Headless Fallback `/mcp/v1self`

- Interactive chat: uses `https://chatmcp.googleapis.com/mcp/v1` with the full toolset; sending messages and membership edits require Form Elicitation approval.
- Unattended / background tasks: `elicitation: "fallback_on_headless"` switches to `https://chatmcp.googleapis.com/mcp/v1self` with elicitation disabled. It exposes `list_messages`, `search_conversations`, `search_messages`, `mark_as_read`, and `mark_as_unread`, omitting message sending and membership tools.

### Tool Overview

Actual tool lists and schemas are determined by the Google MCP server and each Run; the host typically exposes tools as `mcp_tron_google_chat_mcp_<remote_tool_name>`.

| Category | Remote Tools |
| --- | --- |
| Read | `list_messages`, `search_conversations`, `search_messages`, `list_memberships`, `get_notification_settings` |
| Write | `send_message`, `create_conversation`, `add_reaction`, `add_membership`, `update_membership`, `remove_membership`, `mark_as_read`, `mark_as_unread`, `update_notification_settings` |

`skills/chat/SKILL.md` provides usage workflows, elicitation/fallback guidance, and safety instructions.

## Google Cloud Console Setup Checklist

Remote Chat MCP authenticates via user-delegated Google OAuth 2.0. See [Configure the Google Workspace MCP servers](https://developers.google.com/workspace/guides/configure-mcp-servers).

### 1. Enable Both APIs & Configure the Chat App

Enable both **Google Chat API** and **Google Chat MCP API** in your Google Cloud project (enabling only one returns `403 SERVICE_DISABLED` or call failures):

```bash
gcloud services enable chat.googleapis.com chatmcp.googleapis.com --project=PROJECT_ID
```

- Under **Google Chat API → Configuration**, complete the basic Chat app setup (app name, avatar, and description; interactive endpoints can be disabled if using remote MCP only).

### 2. Configure the OAuth Consent Screen

- Select Internal or External as appropriate; add users as Test users while in External testing mode.
- Add `openid`, `userinfo.email`, `userinfo.profile`, and the Chat scopes listed above.
- Publish the app and complete Google verification if required.

### 3. Create an AI Agent OAuth Client

- Under **Credentials → Create Credentials → OAuth client ID**, configure the application type and redirect URI required by the Tron host; **the redirect URI must match `redirect_uri` passed to `begin_authorize` exactly**.
- **Check *"Use this client for an AI-powered agent"*.** Google Workspace MCP rejects tokens from standard OAuth clients without this flag.
- Enter your Client ID and Client Secret in Tron **Settings → External Accounts** (stored encrypted with AES-256-GCM; master key in OS keychain or `TRON_MASTER_KEY`). See [`eliteforge-capability-account-google`](../eliteforge-capability-account-google/README.md). Neither this pack nor `tron.account.google` embeds any client secrets.

### 4. Using in Tron

1. Import `tron.account.google ^1.1.0` and `tron.google.chat ^1.1.0`.
2. Connect your Google Workspace account under **Settings → External Service Accounts** and grant the required scopes.
3. Enable the Google Chat capability pack in your Agent; background tasks automatically fall back to `/mcp/v1self`.

### Troubleshooting

| Symptom | Fix |
| --- | --- |
| `403 SERVICE_DISABLED` | Confirm both `chat.googleapis.com` and `chatmcp.googleapis.com` are enabled and the Chat app is configured |
| `403 insufficient_scope` | Use Tron's incremental authorization card; ensure required scopes are checked |
| `invalid_client` / client rejected | Confirm **Use this client for an AI-powered agent** is checked, redirect URI matches exactly, and Client Secret is injected |
| Write tools missing on `/mcp/v1self` | Headless mode omits interactive-approval tools by design; run from an interactive chat |
| Missing built-in OAuth2 engine | Upgrade Tron to a version supporting Framework `^1.1.0` (built-in `framework.oauth2.default`) |

## Build & Validation

No Rust / Cargo / platform matrix required—only Node.js 22+ and GNU Make 3.81+:

```sh
make doctor     # Node version, script syntax, and static manifest checks
make lint       # Same checks, plus confirms native/ and packager/ are absent
make build      # Produces output/tron.google.chat.any-1.1.0.zip
```

`build-info.json` records `platform: "any"`, `runtime: "declarative"`, MCP URLs/fallback, dependencies, `googleCloud.productApi: "chat.googleapis.com"`, `googleCloud.mcpApi: "chatmcp.googleapis.com"`, and `oauthClientAiAgentRequired: true` (no secrets). By repository convention, this pack contains no test code (`make test` skips explicitly).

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
