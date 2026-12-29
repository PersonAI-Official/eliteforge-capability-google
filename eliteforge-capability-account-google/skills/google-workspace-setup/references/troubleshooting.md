# Google Workspace OAuth troubleshooting

Use this matrix after confirming the Tron account pack and the relevant product pack are installed and enabled. Ask for the exact error message and the step where it appeared. Do not ask the user to share the Client Secret, authorization code, access token, or refresh token.

When the user's Google Cloud project ID is known, include the matching project-scoped clickable link (for example, [Clients](https://console.cloud.google.com/auth/clients?project=PROJECT_ID), [Data Access](https://console.cloud.google.com/auth/scopes?project=PROJECT_ID), or [APIs & Services → Library](https://console.cloud.google.com/apis/library?project=PROJECT_ID)) with each repair step instead of giving only the menu path. See [console-links.md](console-links.md) for the full list.

## Triage in order

1. **Is the right Tron provider present?** The `tron.account.google` pack supplies the Google Workspace provider and this skill. A product pack such as `tron.google.gmail` supplies the actual tools.
2. **Is the OAuth client in the right Google Cloud project?** Verify the project picker while viewing APIs and the client. A client in Project A cannot use APIs enabled only in Project B.
3. **Does the redirect URI match exactly?** Use the read-only value displayed in Tron and compare it with Google Auth Platform → Clients → the Web client's Authorized redirect URIs.
4. **Are both APIs enabled?** Check the normal product API and the matching `*mcp.googleapis.com` MCP API. See [scopes-and-apis.md](scopes-and-apis.md).
5. **Are the requested scopes in the consent configuration?** Check Google Auth Platform → Data Access and then the account's granted scopes in Tron.
6. **Is the user allowed to authorize?** For External apps in Testing, the account must be under Audience → Test users. Check publishing status and any Workspace admin/allowlist policy.
7. **Was the account reconnected after changes?** Google tokens gain no new scopes until the user reauthorizes, and Tron caches the connection's granted scopes.

## Error matrix

| Symptom or error | Likely cause | What to do |
| --- | --- | --- |
| `redirect_uri_mismatch` or `Error 400: invalid_request` mentioning a redirect URI | The Google OAuth client does not contain Tron's exact callback. | Copy the Authorized Redirect URI from Tron **Settings → External Accounts → Google Workspace → Configure credentials** and add it under the Web client's Authorized redirect URIs. Compare scheme, hostname, port, path, and trailing slash. `localhost` is not `127.0.0.1`. If the host URL changed, update both sides. |
| `invalid_client` or client rejected | Wrong Client ID, wrong/rotated Client Secret, wrong project, or credentials from a different client. | Reopen the OAuth client in Google Auth Platform → Clients, copy the Client ID, and confirm the secret belongs to that same client. If needed, create a new secret and update Tron. Check whether Tron is using environment-provided credentials instead of the values just entered. |
| Google rejects the client as unsupported or not for an AI agent | **Use this client for an AI-powered agent** is not selected. | Open the Web client under Google Auth Platform → Clients and select the setting. If the client is shared with non-agent use or the setting cannot be changed, create a new dedicated Web application client and repeat the redirect setup. |
| `403 SERVICE_DISABLED` or “API has not been used in project … before or it is disabled” | Only the product API is enabled, only the MCP API is enabled, the APIs are in another project, or propagation is still pending. | Enable both matching services in the same project as the OAuth client and wait briefly before retrying. Confirm the project ID in the error matches the project containing the OAuth client. |
| `403 insufficient_scope`, `ACCESS_TOKEN_SCOPE_INSUFFICIENT`, or `WWW-Authenticate: … insufficient_scope` | The user approved fewer scopes than the product pack requests, or a new product pack added scopes after the original connection. | Add the exact missing scope URL under Google Auth Platform → Data Access, save it, then reconnect/reauthorize in Tron. Retrying the same tool with the old token cannot add consent. |
| `access_denied` or the Google consent screen refuses to continue | The user declined, an External Testing user is missing, or an organization policy blocks the app. | If the user declined accidentally, reconnect and approve the required scopes. For External Testing, add the account under Audience → Test users. For Workspace policy or admin blocks, ask the administrator. Do not bypass the policy. |
| “Google hasn't verified this app,” access blocked, or “app is not verified” | External app is in Testing or production verification/allowlisting is incomplete. | Use a listed Test user for Testing, or publish and complete Google's verification and Workspace allowlisting as required. For an organization-only deployment, verify whether Internal audience is appropriate. Do not instruct the user to bypass security warnings for an app they do not trust. |
| `invalid_grant`, expired token, revoked token, or repeated reconnects | Refresh token expired or was revoked, testing-mode token expiry, password change, or the user/admin revoked access. | Reconnect in Tron. For External apps in Testing, refresh tokens can expire after about seven days; publishing/completing verification or using an organization-managed Internal app may be appropriate. If a Workspace admin revoked the app, they must allow it again. |
| Tron shows `invalid_request` or says the OAuth client is not configured/incomplete | Missing Client ID, missing secret, or the provider is disabled/orphaned. | Check that the `tron.account.google` pack is installed, enabled, and not orphaned. Open the provider's OAuth Client Credentials, enter both Client ID and Client Secret, and save. If Tron shows environment-provided values, saving in the UI overrides them on this host. |
| The Google Account signs in, but no Workspace tools appear in chat | The account pack only creates the connection; a product pack is missing or disabled. | Install and enable the relevant `tron.google.*` product pack, then check its required scopes and reconnect if it added scopes. Confirm the product pack's tools are exposed in the current agent/chat. |
| Google Cloud says the OAuth client cannot be created without configuring consent | The Google Auth Platform has not been configured yet. | Open Google Auth Platform → Get started / Branding and complete app information, audience, and contact info before creating the client. Add test users if using External Testing. |
| Project creation fails with `resourcemanager.projects.create` | The signed-in account lacks permission to create projects in that organization/location. | Select an existing authorized project or ask a Google Cloud administrator for Project Creator permission. An organization may require a specific folder or billing account; do not grant roles to yourself without authorization. |
| A checkbox or menu called “Use this client for an AI-powered agent” is missing in an old console layout | The user may be in a legacy OAuth layout or an existing client that does not expose the option. | Open Google Auth Platform → Clients and create a dedicated Web client. Confirm the Workspace MCP API is enabled in that project. If the option still does not appear, use Google's current Workspace MCP setup guide for the project's console and do not use a standard client for MCP. |

## Verify the repair

After a fix, verify all of the following rather than assuming the error is gone:

1. Google Cloud Console shows the intended project selected and **both** required APIs enabled.
2. The OAuth client is **Web application**; its Authorized redirect URIs contains Tron's displayed URI exactly; **Use this client for an AI-powered agent** is selected.
3. Google Auth Platform → Data Access contains the required scope URLs and was saved.
4. The user is permitted by the audience/publishing state and any organization policy.
5. Tron shows **OAuth client configured** and **Connected**, with the needed scopes granted; reconnect if scopes were added.
6. A read-only action through the product pack succeeds in a chat. For example, list Gmail messages or Drive files after enabling the Gmail or Drive pack.

## Credential handling and rotation

If a Client Secret was exposed in chat, a screenshot, a log, or a repository, treat it as compromised:

1. In Google Auth Platform → Clients, create a new secret for the client or delete and recreate a dedicated client.
2. Update the secret only inside Tron's credential form or the host's approved environment secret store.
3. Reconnect Google Workspace and test again.
4. Remove the exposed value from logs/artifacts where possible and avoid copying it into any new file or message. Removing the message alone does not revoke the secret.

Do not confuse a Client ID (an identifier) with a Client Secret (a credential). Never include the secret in a support request or in a setup report.
