# eliteforge-capability-google

Parent project for the Google Workspace capability pack suite: one declarative OAuth account pack, which also ships a detailed Google Cloud setup skill, and eight official remote MCP product packs.

Every sub-package is a **pure-declarative capability pack** (`platform: "any"`, `runtime: "declarative"`, zero native binaries). OAuth 2.0 is handled by the Framework built-in `framework.oauth2.default` engine, so no extra OAuth2 plugin is required.

## Directory Layout

```text
eliteforge-capability-google/
├── VERSION                                Single source of truth for all 9 sub-package versions
├── Makefile                               Unified entry point (supports PACK/VERSION/SKIP_TESTS/BUMP)
├── scripts/project.mjs                    Batch runner, cross-pack scope check, and version sync
├── .github/workflows/ci-build.yml         Unified CI, parallel matrix build, and tag release
├── eliteforge-capability-account-google/  tron.account.google    (OAuth endpoints + scope catalog + setup skill)
├── eliteforge-capability-google-gmail/    tron.google.gmail      (Gmail remote MCP)
├── eliteforge-capability-google-calendar/ tron.google.calendar   (Calendar remote MCP)
├── eliteforge-capability-google-drive/    tron.google.drive      (Drive remote MCP)
├── eliteforge-capability-google-docs/     tron.google.docs       (Docs remote MCP)
├── eliteforge-capability-google-sheets/   tron.google.sheets     (Sheets remote MCP)
├── eliteforge-capability-google-slides/   tron.google.slides     (Slides remote MCP)
├── eliteforge-capability-google-chat/     tron.google.chat       (Chat remote MCP)
└── eliteforge-capability-google-tasks/    tron.google.tasks      (Tasks remote MCP)
```

## Capability Packs

| Directory | Pack ID | Product API | MCP API (`/mcp/v1` · fallback `/mcp/v1self`) | Default Scopes |
| --- | --- | --- | --- | --- |
| `eliteforge-capability-account-google` | `tron.account.google` | — | OAuth declaration pack (`accountKind: "google.workspace"`) + `google-workspace-setup` skill | All 33 catalog scopes |
| `eliteforge-capability-google-gmail` | `tron.google.gmail` | `gmail.googleapis.com` | `gmailmcp.googleapis.com` | `gmail.readonly`, `gmail.compose`, `gmail.send`, `gmail.modify` |
| `eliteforge-capability-google-calendar` | `tron.google.calendar` | `calendar-json.googleapis.com` | `calendarmcp.googleapis.com` | `calendar.readonly`, `calendar.calendarlist.readonly`, `calendar.events.readonly`, `calendar.events.freebusy`, `calendar.events` |
| `eliteforge-capability-google-drive` | `tron.google.drive` | `drive.googleapis.com` | `drivemcp.googleapis.com` | `drive.readonly`, `drive.file`, `drive` |
| `eliteforge-capability-google-docs` | `tron.google.docs` | `docs.googleapis.com` | `docsmcp.googleapis.com` | `documents.readonly`, `documents`, `drive.readonly`, `drive.file` |
| `eliteforge-capability-google-sheets` | `tron.google.sheets` | `sheets.googleapis.com` | `sheetsmcp.googleapis.com` | `spreadsheets.readonly`, `spreadsheets`, `drive.readonly`, `drive.file` |
| `eliteforge-capability-google-slides` | `tron.google.slides` | `slides.googleapis.com` | `slidesmcp.googleapis.com` | `presentations.readonly`, `presentations`, `drive.readonly`, `drive.file` |
| `eliteforge-capability-google-chat` | `tron.google.chat` | `chat.googleapis.com` | `chatmcp.googleapis.com` | `chat.spaces.readonly`, `chat.memberships.readonly`, `chat.messages.readonly`, `chat.messages.create`, `chat.users.readstate`, `chat.memberships`, `chat.messages.reactions.create`, `chat.spaces.create`, `chat.users.spacesettings` |
| `eliteforge-capability-google-tasks` | `tron.google.tasks` | `tasks.googleapis.com` | `tasksmcp.googleapis.com` | `tasks.readonly`, `tasks` |

> All product packs share the same `tron.account.google` connection and Google AI Agent OAuth client. Write operations are protected by MCP Form Elicitation on `/mcp/v1`; headless tasks automatically fall back to `/mcp/v1self` via `elicitation: "fallback_on_headless"`.

## Google Cloud Console Setup

For a detailed, user-facing walkthrough, install `tron.account.google` and use its `google-workspace-setup` skill. It asks for the name and project ID of an existing Google Cloud project, then pairs each step with project-scoped clickable Google Cloud Console links. It covers the Google Cloud Console project flow, the optional Personal mode onboarding shortcut, OAuth consent/audience and exact scopes, creating the Web application Client ID and Client Secret, registering Tron's redirect URI, the AI-powered agent setting, and troubleshooting. The checklist below is the short version.

1. Enable both the **product API** and its matching **`*mcp.googleapis.com` MCP API** in your Google Cloud project (enabling only one results in `403 SERVICE_DISABLED`):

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

   For Google Chat, also complete the basic Chat app configuration under the Google Chat API settings in Google Cloud Console.
2. Create a **Web application** OAuth 2.0 client with your Tron host callback URI, and **check *"Use this client for an AI-powered agent"***.
3. In Tron **Settings → External Accounts**, copy the displayed **Authorized Redirect URI** into your Google Cloud OAuth client, then enter your own **Client ID** and **Client Secret**. Credentials are stored encrypted in Tron's local vault (AES-256-GCM, master key in OS keychain or `TRON_MASTER_KEY`). Neither `tron.account.google` nor any product pack stores client secrets.

## Build & Validation

Requires Node.js 22+ and GNU Make 3.81+:

```sh
make doctor                         # Check Node.js, root VERSION, and all sub-package manifests
make lint                           # Script syntax, manifest validation, cross-pack scope & version checks
make build                          # Build all 9 secret-free capability packs
make clean                          # Remove output/ from all sub-packages
make sync-version VERSION=1.1.0     # Sync VERSION (or root VERSION file) across all 9 sub-packages
make bump-version BUMP=patch        # Bump root VERSION (patch|minor|major) and sync all sub-packages
```

Target a single sub-package:

```sh
make lint PACK=eliteforge-capability-google-calendar
make build PACK=calendar
make build PACK=eliteforge-capability-account-google
```

Each sub-directory also remains independently runnable with `make doctor`, `make lint`, and `make build`.

## GitHub Actions CI & Parallel Build

Sub-directories do not keep separate `.github/workflows/` files. The root workflow [`.github/workflows/ci-build.yml`](.github/workflows/ci-build.yml) runs with **zero repository secrets**:

1. `check` — executes `make doctor` and `make lint` (cross-pack scopes, version sync, and no sub-directory workflows; tag pushes also verify tag matches `VERSION`).
2. `build-products` — builds all 8 product packs in parallel via `strategy.matrix`, checks for leaked native binaries, and uploads each archive.
3. `build-account` — builds `tron.account.google` in parallel with `build-products`, verifies `manifest.json` contains neither `clientId` nor `clientSecret`, confirms the bundled `google-workspace-setup` skill is present, and uploads the archive.
4. `release` — on version tag pushes, collects all 9 secret-free ZIPs with `SHA256SUMS` and creates a GitHub Release.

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
