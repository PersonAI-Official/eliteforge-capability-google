# Google Slides Capability Pack

**Pure-declarative capability pack · `platform: "any"` · `runtime: "declarative"`** — version **1.1.0**, Framework `^1.1.0`.

`tron.google.slides` connects Agents to **Google's official hosted remote Slides MCP server** (`https://slidesmcp.googleapis.com/mcp/v1`) for reading presentations, slide pages, thumbnails, and updating slides. The entire pack contains only `manifest.json`, `skills/`, docs, and checksums—**a few KB, zero compilation, cross-platform, and no native binaries**:

```mermaid
flowchart LR
    Agent[Agent run] -->|Slides MCP tools| Host[Tron host: framework.mcp + framework.oauth2.default]
    Host -->|ExternalAccountBroker Bearer token| MCP[Google Remote Slides MCP<br/>slidesmcp.googleapis.com/mcp/v1]
    MCP -->|User OAuth token| API[Google Slides API]
    Account[tron.account.google 1.1.0<br/>Google OAuth endpoints & scope catalog] -.-> Host
    Skill[skills/slides/SKILL.md] -.-> Agent
```

Key constraints:

- A single `tron.google.slides.any-1.1.0.zip` works across macOS / Windows / Linux / WSL with **no Mach-O / ELF / PE binaries** and no `.exe` / `.dll` / `.dylib` / `.so` files;
- `manifest.json` omits `backend` and `implementations`; tools are served dynamically by the remote MCP server;
- OAuth 2.0 is handled by Framework's built-in `framework.oauth2.default` engine—**no extra OAuth2 plugin is required**, and credentials are encrypted by Tron's `ExternalAccountBroker`;
- The sole dependency is `tron.account.google ^1.1.0` (declarative Google Workspace OAuth endpoints + scope catalog).

## Manifest Summary

```json
{
  "manifest_version": 1,
  "id": "tron.google.slides",
  "platform": "any",
  "runtime": "declarative",
  "version": "1.1.0",
  "framework": "^1.1.0",
  "dependencies": [{ "id": "tron.account.google", "version": "^1.1.0" }],
  "external_accounts": [{
    "accountKind": "google.workspace",
    "required": true,
    "scopes": [
      "https://www.googleapis.com/auth/presentations.readonly",
      "https://www.googleapis.com/auth/presentations",
      "https://www.googleapis.com/auth/drive.readonly",
      "https://www.googleapis.com/auth/drive.file"
    ]
  }],
  "mcp": [{
    "id": "tron.google.slides.mcp",
    "transport": "http",
    "url": "https://slidesmcp.googleapis.com/mcp/v1",
    "fallback_url": "https://slidesmcp.googleapis.com/mcp/v1self",
    "elicitation": "fallback_on_headless",
    "auth": {
      "kind": "external_account",
      "accountKind": "google.workspace",
      "scopes": ["…presentations.readonly", "…presentations", "…drive.readonly", "…drive.file"]
    },
    "skills": { "enabled": true }
  }],
  "skills": ["skills"],
  "resources": ["README.md", "build-info.json"]
}
```

### Permission Policy (Zero Extra Configuration UI)

- Declares 4 Slides/Drive scopes by default: `presentations.readonly`, `presentations`, `drive.readonly`, and `drive.file`. Users can toggle individual scopes on the Google consent screen.

> Per Google Workspace MCP requirements, Slides also requests `drive.readonly` and `drive.file` for file access and creation.

- Sensitive write operations trigger **MCP Form Elicitation** on `/mcp/v1`: Tron shows an inline confirmation form and executes only after user approval (reject/cancel aborts).
- If a scope was unchecked during sign-in, the MCP layer returns `403 insufficient_scope`, and Tron presents a one-click incremental authorization prompt.

### Interactive `/mcp/v1` vs. Headless Fallback `/mcp/v1self`

- Interactive chat: uses `https://slidesmcp.googleapis.com/mcp/v1` with the full toolset; sensitive write actions require Form Elicitation approval.
- Unattended / background tasks: `elicitation: "fallback_on_headless"` switches to `https://slidesmcp.googleapis.com/mcp/v1self` with elicitation disabled. If a write tool is omitted in headless mode, execute it from an interactive chat.

### Tool Overview

Actual tool lists and schemas are determined by the Google MCP server and each Run; the host typically exposes tools as `mcp_tron_google_slides_mcp_<remote_tool_name>`.

| Category | Remote Tools |
| --- | --- |
| Read | `read_presentation`, `read_slide_page`, `read_slide_page_thumbnail` |
| Write | `update_presentation` |

`skills/slides/SKILL.md` provides usage workflows, elicitation/fallback guidance, and safety instructions.

## Google Cloud Console Setup Checklist

Remote Slides MCP authenticates via user-delegated Google OAuth 2.0. See [Configure the Google Workspace MCP servers](https://developers.google.com/workspace/guides/configure-mcp-servers).

### 1. Enable Both APIs

Enable both **Google Slides API** and **Google Slides MCP API** in your Google Cloud project (enabling only one returns `403 SERVICE_DISABLED` or call failures):

```bash
gcloud services enable slides.googleapis.com slidesmcp.googleapis.com --project=PROJECT_ID
```

### 2. Configure the OAuth Consent Screen

- Select Internal or External as appropriate; add users as Test users while in External testing mode.
- Add `openid`, `userinfo.email`, `userinfo.profile`, and the Slides/Drive scopes (`presentations.readonly`, `presentations`, `drive.readonly`, `drive.file`).
- Publish the app and complete Google verification if required.

### 3. Create an AI Agent OAuth Client

- Under **Credentials → Create Credentials → OAuth client ID**, configure the application type and redirect URI required by the Tron host; **the redirect URI must match `redirect_uri` passed to `begin_authorize` exactly**.
- **Check *"Use this client for an AI-powered agent"*.** Google Workspace MCP rejects tokens from standard OAuth clients without this flag.
- Enter your Client ID and Client Secret in Tron **Settings → External Accounts** (stored encrypted with AES-256-GCM; master key in OS keychain or `TRON_MASTER_KEY`). See [`eliteforge-capability-account-google`](../eliteforge-capability-account-google/README.md). Neither this pack nor `tron.account.google` embeds any client secrets.

### 4. Using in Tron

1. Import `tron.account.google ^1.1.0` and `tron.google.slides ^1.1.0`.
2. Connect your Google Workspace account under **Settings → External Service Accounts** and grant the required scopes.
3. Enable the Google Slides capability pack in your Agent; background tasks automatically fall back to `/mcp/v1self`.

### Troubleshooting

| Symptom | Fix |
| --- | --- |
| `403 SERVICE_DISABLED` | Confirm both `slides.googleapis.com` and `slidesmcp.googleapis.com` are enabled |
| `403 insufficient_scope` | Use Tron's incremental authorization card; ensure required scopes are checked |
| `invalid_client` / client rejected | Confirm **Use this client for an AI-powered agent** is checked, redirect URI matches exactly, and Client Secret is injected |
| Write tools missing on `/mcp/v1self` | Headless mode omits interactive-approval tools by design; run from an interactive chat |
| Missing built-in OAuth2 engine | Upgrade Tron to a version supporting Framework `^1.1.0` (built-in `framework.oauth2.default`) |

## Build & Validation

No Rust / Cargo / platform matrix required—only Node.js 22+ and GNU Make 3.81+:

```sh
make doctor     # Node version, script syntax, and static manifest checks
make lint       # Same checks, plus confirms native/ and packager/ are absent
make build      # Produces output/tron.google.slides.any-1.1.0.zip
```

`build-info.json` records `platform: "any"`, `runtime: "declarative"`, MCP URLs/fallback, dependencies, `googleCloud.productApi: "slides.googleapis.com"`, `googleCloud.mcpApi: "slidesmcp.googleapis.com"`, and `oauthClientAiAgentRequired: true` (no secrets). By repository convention, this pack contains no test code (`make test` skips explicitly).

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
