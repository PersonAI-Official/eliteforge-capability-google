# Google Cloud Console links for Google Workspace setup

Use the user's actual **project ID**, not the project display name, wherever a URL shows `<PROJECT_ID>`. Add `?project=<PROJECT_ID>` to a URL with no query string and `&project=<PROJECT_ID>` to a URL that already has one. URL-encode the project ID if needed. Give each URL as a clickable markdown link with a descriptive label, alongside the menu path.

| Purpose | URL |
| --- | --- |
| Create a project | `https://console.cloud.google.com/projectcreate` |
| Project dashboard | `https://console.cloud.google.com/home/dashboard?project=<PROJECT_ID>` |
| APIs & Services → Library | `https://console.cloud.google.com/apis/library?project=<PROJECT_ID>` |
| Enable one API or MCP API | `https://console.cloud.google.com/flows/enableapi?apiid=<service-name>&project=<PROJECT_ID>` |
| Google Auth Platform overview | `https://console.cloud.google.com/auth/overview?project=<PROJECT_ID>` |
| Google Auth Platform → Branding | `https://console.cloud.google.com/auth/branding?project=<PROJECT_ID>` |
| Google Auth Platform → Audience | `https://console.cloud.google.com/auth/audience?project=<PROJECT_ID>` |
| Google Auth Platform → Data Access | `https://console.cloud.google.com/auth/scopes?project=<PROJECT_ID>` |
| Google Auth Platform → Clients | `https://console.cloud.google.com/auth/clients?project=<PROJECT_ID>` |
| Create OAuth client | `https://console.cloud.google.com/auth/clients/create?project=<PROJECT_ID>` |
| Legacy Credentials page | `https://console.cloud.google.com/apis/credentials?project=<PROJECT_ID>` |
| Google Chat API configuration | `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=<PROJECT_ID>` |

For `apiid`, use the exact service names in [scopes-and-apis.md](scopes-and-apis.md), such as `gmail.googleapis.com` and `gmailmcp.googleapis.com`.

The Tron settings page is `<TRON_BASE_URL>/settings/external-accounts` only when `<TRON_BASE_URL>` is known from the current session or deployment configuration. Otherwise keep the **Settings → External Accounts** menu path without guessing a host or port.

When a step has no verified path here or in `SKILL.md`, link the closest verified parent page with the project parameter and describe the remaining menu click. Do not invent Google Cloud Console paths.
