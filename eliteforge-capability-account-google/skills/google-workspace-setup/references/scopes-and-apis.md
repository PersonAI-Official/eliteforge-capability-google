# Google Workspace APIs and scopes for Tron

Use this reference after choosing which Tron Google Workspace product packs the user needs. Enable **both** APIs for each product and configure only the scopes those packs request. The account connection is shared across all product packs in one Tron host.

## Product API and MCP API pairs

| Tron product pack | Product API (service name) | Matching MCP API (service name) |
| --- | --- | --- |
| `tron.google.gmail` | Gmail API (`gmail.googleapis.com`) | Gmail MCP API (`gmailmcp.googleapis.com`) |
| `tron.google.calendar` | Google Calendar API (`calendar-json.googleapis.com`) | Calendar MCP API (`calendarmcp.googleapis.com`) |
| `tron.google.drive` | Google Drive API (`drive.googleapis.com`) | Drive MCP API (`drivemcp.googleapis.com`) |
| `tron.google.docs` | Google Docs API (`docs.googleapis.com`) | Docs MCP API (`docsmcp.googleapis.com`) |
| `tron.google.sheets` | Google Sheets API (`sheets.googleapis.com`) | Sheets MCP API (`sheetsmcp.googleapis.com`) |
| `tron.google.slides` | Google Slides API (`slides.googleapis.com`) | Slides MCP API (`slidesmcp.googleapis.com`) |
| `tron.google.chat` | Google Chat API (`chat.googleapis.com`) | Chat MCP API (`chatmcp.googleapis.com`) |
| `tron.google.tasks` | Google Tasks API (`tasks.googleapis.com`) | Tasks MCP API (`tasksmcp.googleapis.com`) |

In **APIs & Services → Library**, search for each display name (for example, `Gmail API` and `Gmail MCP API`) and enable both. The parenthesized service names are the identifiers used by `gcloud` and by the console's `apiid` parameter. With the user's project ID known, turn each service name into a clickable, project-scoped enable link: `https://console.cloud.google.com/flows/enableapi?apiid=<service-name>&project=PROJECT_ID`. For example: [Enable Gmail API](https://console.cloud.google.com/flows/enableapi?apiid=gmail.googleapis.com&project=PROJECT_ID) and [Enable Gmail MCP API](https://console.cloud.google.com/flows/enableapi?apiid=gmailmcp.googleapis.com&project=PROJECT_ID).

For Google Chat, also complete the basic app setup on the Google Chat API configuration page in Google Cloud Console. Chat configuration is separate from enabling `chatmcp.googleapis.com`.

## Enable services with gcloud

Use this path only if the user has the Google Cloud CLI installed, is signed in, and has permission to enable services in the project. `PROJECT_ID` must be the project ID, not its display name. These commands enable all eight product/MCP pairs; remove pairs that the user will not use.

```bash
gcloud config set project PROJECT_ID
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

The console method is equivalent and is usually clearer for first-time setup. In either case, the APIs must be enabled in the **same project** as the OAuth client.

## Account identity scopes

The account pack declares these default scopes for sign-in and account identification. Keep them in the Tron authorization request; Google treats them as basic sign-in scopes.

| Scope | Purpose |
| --- | --- |
| `openid` | OpenID Connect identity; allows an ID token for stable account identification. |
| `https://www.googleapis.com/auth/userinfo.email` | View the signed-in Google Account's email address. |
| `https://www.googleapis.com/auth/userinfo.profile` | View basic profile information such as name and avatar. |

## Scopes requested by each Tron product pack

The scope lists below match the current product-pack manifests. The Google Cloud [Data Access](https://console.cloud.google.com/auth/scopes?project=PROJECT_ID) page is where the user adds the same scope URLs to the OAuth consent configuration. A scope grants a capability to the Tron connection; enabling an API alone does not grant user data access.

### Gmail — `tron.google.gmail`

Add both Gmail APIs, then these data-access scopes:

- `https://www.googleapis.com/auth/gmail.readonly`
- `https://www.googleapis.com/auth/gmail.compose`
- `https://www.googleapis.com/auth/gmail.send`
- `https://www.googleapis.com/auth/gmail.modify`

`gmail.readonly` is the least-privilege starting point. `gmail.compose`, `gmail.send`, and `gmail.modify` enable compose/draft and send or modify operations and should be added only when those features are needed. The account pack's catalog also defines `gmail.labels` for label management, but the current Gmail product pack does not request it by default; do not add catalog-only scopes that the installed pack does not request.

### Calendar — `tron.google.calendar`

Add both Calendar APIs, then:

- `https://www.googleapis.com/auth/calendar.readonly`
- `https://www.googleapis.com/auth/calendar.calendarlist.readonly`
- `https://www.googleapis.com/auth/calendar.events.readonly`
- `https://www.googleapis.com/auth/calendar.events.freebusy`
- `https://www.googleapis.com/auth/calendar.events`

Use the read-only and free/busy scopes for reading and availability. `calendar.events` allows viewing, creating, and changing events.

### Drive — `tron.google.drive`

Add both Drive APIs, then:

- `https://www.googleapis.com/auth/drive.readonly`
- `https://www.googleapis.com/auth/drive.file`
- `https://www.googleapis.com/auth/drive`

`drive.file` covers only Drive files created or opened by the app. `drive` grants access to all of the user's Drive files, so prefer the narrower scopes unless the user needs full access.

### Docs — `tron.google.docs`

Add both Docs APIs, then:

- `https://www.googleapis.com/auth/documents.readonly`
- `https://www.googleapis.com/auth/documents`
- `https://www.googleapis.com/auth/drive.readonly`
- `https://www.googleapis.com/auth/drive.file`

Docs packs include Drive scopes because Google Docs files live in Drive. The read-only Docs scope is the least-privilege starting point for reading; `documents` allows document edits.

### Sheets — `tron.google.sheets`

Add both Sheets APIs, then:

- `https://www.googleapis.com/auth/spreadsheets.readonly`
- `https://www.googleapis.com/auth/spreadsheets`
- `https://www.googleapis.com/auth/drive.readonly`
- `https://www.googleapis.com/auth/drive.file`

### Slides — `tron.google.slides`

Add both Slides APIs, then:

- `https://www.googleapis.com/auth/presentations.readonly`
- `https://www.googleapis.com/auth/presentations`
- `https://www.googleapis.com/auth/drive.readonly`
- `https://www.googleapis.com/auth/drive.file`

### Chat — `tron.google.chat`

Add both Chat APIs, complete the Google Chat API basic app configuration, then add:

- `https://www.googleapis.com/auth/chat.spaces.readonly`
- `https://www.googleapis.com/auth/chat.memberships.readonly`
- `https://www.googleapis.com/auth/chat.messages.readonly`
- `https://www.googleapis.com/auth/chat.messages.create`
- `https://www.googleapis.com/auth/chat.users.readstate`
- `https://www.googleapis.com/auth/chat.memberships`
- `https://www.googleapis.com/auth/chat.messages.reactions.create`
- `https://www.googleapis.com/auth/chat.spaces.create`
- `https://www.googleapis.com/auth/chat.users.spacesettings`

The read-only Chat scopes are the least-privilege starting point. The remaining scopes cover sending messages, read state, memberships, reactions, space creation, and space settings. Configure only what the user's Chat pack and intended actions require.

### Tasks — `tron.google.tasks`

Add both Tasks APIs, then:

- `https://www.googleapis.com/auth/tasks.readonly`
- `https://www.googleapis.com/auth/tasks`

## Scope checklist before reauthorizing

- [ ] Every selected product has both its product API and its MCP API enabled in the OAuth client's project.
- [ ] Every product pack's listed scope URLs are present in Google Auth Platform → Data Access and saved.
- [ ] The OAuth client is a Web application with exactly Tron's **Authorized Redirect URI** under Authorized redirect URIs.
- [ ] **Use this client for an AI-powered agent** is selected.
- [ ] External Testing users are listed under Audience → Test users, or the app is published/verified as appropriate.
- [ ] The user reconnects in Tron after adding scopes.

Google's current Workspace MCP setup guide is at [developers.google.com/workspace/guides/configure-mcp-servers](https://developers.google.com/workspace/guides/configure-mcp-servers). Its scope examples can include additional optional tools; follow the Tron pack manifests listed above for what this connection requests.
