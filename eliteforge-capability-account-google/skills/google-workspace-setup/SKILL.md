---
name: google-workspace-setup
description: Guide a user through connecting Google Workspace to Tron, including opening Google Cloud Console, creating or selecting a project, enabling Google Workspace product and MCP APIs, configuring the Google Auth Platform audience and scopes, creating a Web application OAuth Client ID and Client Secret, registering Tron's exact Authorized Redirect URI, enabling the AI-powered agent setting, and completing or repairing authorization. Use when a user asks how to set up Google Workspace Account, create Google Cloud OAuth credentials, grant Workspace API or MCP access, or fix OAuth and authorization errors such as invalid_client, redirect_uri_mismatch, access blocked, 403 SERVICE_DISABLED, insufficient scope, or expired and revoked tokens.
metadata:
  version: "1.1.0"
---

# Google Workspace Account Setup

Help the user finish with a **connected Google Workspace account and a successful read-only product test** in Tron. Do not stop after listing Google Cloud settings: guide the user through creating the OAuth client, registering Tron's callback, saving the credentials in Tron, and approving the requested scopes.

This skill belongs to `tron.account.google`, which supplies Google OAuth endpoints and the Workspace scope catalog. It does not expose Workspace tools by itself, and it never contains a Client ID or Client Secret. Tron stores credentials and tokens in the host-managed encrypted credential store. Separate product packs such as `tron.google.gmail` or `tron.google.drive` expose the remote MCP tools.

## Ground rules

- Keep the flow inside the supported Google OAuth 2.0 authorization-code flow with PKCE and a **Web application** client. Tron requires both the Client ID and Client Secret.
- Treat the **Authorized Redirect URI shown by Tron** as authoritative. Never invent a callback URL from the Google Cloud Console examples or copying another MCP client's callback.
- Tell the user to type the Client Secret directly into Tron. Never ask for a password, MFA code, access token, refresh token, or Client Secret in the conversation, logs, a command, or a committed file.
- Let the user review and accept Google's terms and grant OAuth consent. Do not select legal agreements on the user's behalf.
- Enable only the product and MCP APIs, and request only the scopes, needed for the products the user intends to use.
- When the user asks for setup help, adapt the steps below to their operating context instead of pasting every scope and API blindly.

Read [references/scopes-and-apis.md](references/scopes-and-apis.md) when selecting products, API names, scopes, or a `gcloud` command. Read [references/troubleshooting.md](references/troubleshooting.md) when any Google or Tron step fails.

## What the user is configuring

Four independent things must be correct:

1. **A Google Cloud project** containing the enabled APIs and the OAuth client. The project picker in the console must show this project while the user enables APIs and creates the client.
2. **A Google Auth Platform OAuth client** of type **Web application**, with Tron's exact Authorized Redirect URI and **Use this client for an AI-powered agent** selected.
3. **An OAuth consent configuration** with the right audience, test users or publishing status, and the exact data-access scopes requested by the product packs.
4. **A connected account in Tron** with the saved Client ID and Client Secret, a successful Google consent, and enough granted scopes for the enabled product pack.

For one Tron host, all installed Google Workspace product packs share the same `google.workspace` account connection and the same Google OAuth client. Adding another product pack can require additional scopes, so an existing connection may need to be reauthorized.

## Prerequisites

- Tron is running and the user can open **Settings → External Accounts** and install or enable capability packs.
- The `tron.account.google` pack is installed and enabled. Install at least one product pack if the user wants to verify tools; otherwise this pack only provides the account connection and this setup skill.
- The user can sign in to the intended Google Cloud project. They need permission to create or select a project, enable services, and configure OAuth. If project creation fails with a `resourcemanager.projects.create` permission error, use an existing project or ask the organization's Google Cloud administrator for the Project Creator role or an equivalent workflow.
- A Google Workspace administrator may restrict which Google Cloud projects, APIs, OAuth apps, or third-party app access are allowed. If an organization policy blocks the flow, escalate to the administrator instead of trying to bypass it.
- Decide whether the connection is for a single personal Google Account, a small group of test users, or an organization deployment. That determines whether to use the fast personal path and whether the consent audience should be Internal or External.

## Optional fast path for one personal Google Account

Google provides **Personal mode onboarding** for a single personal account. It combines selecting or creating a project, enabling core Google Workspace and MCP services, and creating a Web application OAuth client on one page. It does not replace the need to verify every product API and scope or to supply Tron's callback correctly.

1. Get Tron's **Authorized Redirect URI** first using the next section.
2. Open Google Cloud Console and choose Google's Personal mode onboarding, or open the current [Google quick-setup page](https://console.cloud.google.com/auth/overview/personal?apis=ws,wsmcp,tasksmcp&clientType=web&isAgent=true).
3. Select an existing project or click **Create a new project**, enter a name, click **Create**, and select the new project.
4. Enter a client name, keep **Application type** as **Web application**, and in **Authorized redirect URIs** replace any sample callback with the exact URI copied from Tron.
5. Verify that **Use this client for an AI-powered agent** is selected. Review Google's User Data Policy, accept it yourself, and click **Continue**.
6. Copy the generated **Client ID** and **Client Secret**, then continue with [Enter the credentials in Tron](#step-7-enter-the-credentials-in-tron).
7. Confirm that both APIs are enabled for every product you plan to use, and that **Data Access** contains the required scopes. Quick setup covers core services, but it may not cover a specific product or custom scope.

If Personal mode is unavailable, the checkbox is missing, or the user needs multiple users or custom scopes, use the complete manual workflow. Do not force a personal-mode setup on an organization deployment.

## Step 1: Get Tron's Authorized Redirect URI first

1. In Tron, open **Settings → External Accounts**.
2. Find the **Google Workspace** provider and open **Configure credentials** if the OAuth Client Credentials section is collapsed.
3. Copy the read-only **Authorized Redirect URI**. This is the exact value to paste into Google Cloud Console.

The URI must match exactly: scheme, hostname, port, path, and trailing slash all matter. `http://localhost:...` and `http://127.0.0.1:...` are different redirect URIs. Do not replace it with a value from another client. If the user changes the Tron host's public URL or port, update the Authorized Redirect URI in both Tron's hosting configuration and the Google OAuth client.

If the user has not yet started configuring Google Cloud, that is still the first value to copy. It determines the callback they must register in Step 6.

## Step 2: Open Google Cloud Console and create or select a project

1. Open [Google Cloud Console](https://console.cloud.google.com/) and sign in with the Google Account that owns or can administer the project.
2. Use the project selector at the top of the console. Verify the selected project before continuing.
3. To create a project, click the project selector, then **New project**.
   - Enter a recognizable name such as `Tron Google Workspace`.
   - Choose the organization or location if the console asks for one.
   - Click **Create** and wait for the project to be created.
   - Select the new project in the project selector.
4. Record the **project ID** (not only the display name). The project ID is what `gcloud --project=...` expects and avoids enabling APIs in the wrong project.

If the user cannot create a project, tell them to reuse a project where they have the required permissions or contact an administrator. A common error is: `You do not have the required "resourcemanager.projects.create" permission to create projects in this location.` Do not instruct them to grant themselves roles unless they are authorized to change IAM.

## Step 3: Enable the product API and its matching MCP API

Remote Google Workspace MCP servers need **both** APIs for each product: the normal product API and the corresponding hosted MCP API. Enabling only the normal API commonly produces `403 SERVICE_DISABLED` when the MCP server is called.

For each product the user needs:

1. With the correct project selected, open **APIs & Services → Library**.
2. Search for the product API, open it, and click **Enable**.
3. Search for the matching MCP API, open it, and click **Enable**.
4. Wait for both services to show as enabled. If a just-enabled service still returns a disabled error, wait briefly and retry.

Examples:

- Gmail: Gmail API (`gmail.googleapis.com`) **and** Gmail MCP API (`gmailmcp.googleapis.com`).
- Drive: Google Drive API (`drive.googleapis.com`) **and** Drive MCP API (`drivemcp.googleapis.com`).
- Calendar: Google Calendar API (`calendar-json.googleapis.com`) **and** Calendar MCP API (`calendarmcp.googleapis.com`).

Use the table in [references/scopes-and-apis.md](references/scopes-and-apis.md) for all eight hosted MCP products. The same reference contains a `gcloud services enable` command for users who have the Google Cloud CLI installed and authenticated.

If the user plans to use Google Chat, also open the Google Chat API configuration page and complete the basic Chat app configuration Google requires for that product; enabling the two services alone may not be enough.

Keep the OAuth client and every enabled API in the **same Google Cloud project**. If an API is enabled in a different project from the OAuth client, Google still treats it as disabled for this client.

## Step 4: Configure Google Auth Platform

Google Cloud's newer layout calls this area **Google Auth Platform**. Older documentation or console layouts may call the consent configuration **OAuth consent screen**. Use the current console labels and explain the mapping if the user sees an older layout.

1. In Google Cloud Console, go to **Google Auth Platform** and open **Branding** (or **Get started** if the platform is not configured yet).
2. Under **App information**, set an **App name** such as `Tron Google Workspace` and select a **User support email**. Click **Next**.
3. Under **Audience**, choose:
   - **Internal** when the OAuth client is used only by users in the same Google Workspace organization. This is usually the appropriate choice for an organization deployment.
   - **External** when users outside the organization need access, including most personal Google Accounts. After creating the app, while it remains in **Testing**, add each Google Account that will connect as a **Test user** under **Audience → Test users**. A user who is not listed is blocked from authorizing.
4. Enter a developer **Contact Information** email and finish the wizard. Review and accept the Google API Services User Data Policy yourself. Click **Create** or **Continue** as shown.
5. Open **Data Access → Add or remove scopes**. Under **Manually add scopes**, paste the exact scope URLs for the product packs the user will install, click **Add to table**, then **Update**, and finally **Save** on the Data Access page.

The account pack's default identity scopes are `openid`, `https://www.googleapis.com/auth/userinfo.email`, and `https://www.googleapis.com/auth/userinfo.profile`. Product packs add their own scopes. Use **only** the scope URLs listed for the selected packs in [references/scopes-and-apis.md](references/scopes-and-apis.md); the official Google guide may list additional optional scopes for tools that this Tron pack does not request.

### Choose a publishing state

- **Testing** is useful for a small number of known users. Add every connecting Google Account as a Test user. For External apps in Testing, Google may issue refresh tokens that expire after about seven days; a later authorization error can therefore be expected and is fixed by reconnecting.
- **In production** is for broader use. Google may require OAuth verification for sensitive or restricted scopes, and Workspace administrators may need to allow the app. Internal apps are limited to the organization; follow the console's verification prompts when applicable.

Treat verification and administrator allowlisting as separate from enabling APIs. Enabling an API does not make an unverified or blocked OAuth app usable.

## Step 5: Create the OAuth Client ID and Client Secret

1. Open **Google Auth Platform → Clients**. In older layouts, use **APIs & Services → Credentials → Create credentials → OAuth client ID**.
2. Click **Create client** (or **Create Credentials → OAuth client ID**).
3. Select **Application type → Web application**.
4. Give it a clear name such as `Tron Google Workspace OAuth`.
5. Under **Authorized redirect URIs**, click **Add URI** and paste the exact **Authorized Redirect URI** copied from Tron in Step 1. Tron handles the OAuth exchange on its server; do not add a JavaScript origin unless the Tron host documentation explicitly requires one.
6. Select **Use this client for an AI-powered agent**. This setting is mandatory for Google Workspace MCP. A normal OAuth client without it can be rejected even when its Client ID, secret, redirect URI, APIs, and scopes are otherwise correct.
7. Click **Create**. Copy the **Client ID** and **Client Secret** now. Google may show the secret only at creation time or behind the client's detail view; if the user loses it, create a new secret for that client and update Tron.

If the checkbox cannot be changed on an existing client, or the client is also used for non-agent applications, create a new dedicated Web application OAuth client for Tron. Do not reuse a client that Google will not mark for AI-agent use. Do not use a service account, a desktop client, or domain-wide delegation for this account pack.

If the user already created a client, open it under **Google Auth Platform → Clients** and verify all of these before moving on: application type is Web application, Tron's redirect URI is present exactly, the AI-powered agent setting is selected, and the user is editing the same project that has the APIs enabled.

## Step 6: Check what Tron needs from Google

Before entering the credentials, confirm the target Tron host has:

- the **Google Workspace Account** pack installed and enabled;
- the needed Google Workspace **product packs** installed and enabled;
- a reachable callback matching the redirect URI registered in Google Cloud; and
- the relevant product and MCP APIs enabled in the same Google Cloud project.

The user does not need to create an OAuth token by hand, paste a token into Tron, or call the MCP endpoint with `curl`. Tron's built-in OAuth 2.0 engine performs the authorization-code exchange and refreshes tokens. The account pack requests offline access and consent so a refresh token can be obtained; the user must approve the requested scopes in the Google consent screen.

## Step 7: Enter the credentials in Tron

1. In Tron, open **Settings → External Accounts**.
2. Find **Google Workspace** and open **Configure credentials** / **OAuth Client Credentials**.
3. Paste the **Client ID** and **Client Secret** from Google Cloud Console into the corresponding fields. Do not paste them into chat or into a terminal command.
4. Click **Save credentials**, or **Save and connect**, and complete the Google sign-in and consent in the browser window.
5. Sign in with the intended Google Account. Review the requested permissions and approve them. If this is an External app in Testing, make sure this account is listed as a Test user first.
6. Return to Tron and confirm the provider shows **OAuth client configured** and the connected account shows **Connected** with the expected granted scopes. If the user previously connected with fewer scopes, use the host's reauthorize/connect action after adding the missing scopes.

Tron stores the credentials in its encrypted vault, never in `manifest.json`. If the host uses environment-provided OAuth credentials, the UI may show **Configured via environment**; saving in the UI overrides those values on this host. Use the UI for a normal desktop setup and follow the host deployment documentation for headless deployments.

After connecting, test with a read-only request in a chat that has a Google product pack enabled. For example, ask to list recent messages in Gmail or list Drive files. Use Tron's installed tools, not raw HTTP calls. Only report success after the product read succeeds, not merely because Google showed a consent screen.

## Step 8: Handle additional products or permission changes

All Google product packs in one Tron host share this single Google Workspace connection. When a new product pack is installed or enabled:

1. Confirm the new product's product API and MCP API are enabled in the same Google Cloud project.
2. Add that product's scopes under **Google Auth Platform → Data Access**, then save.
3. In Tron, reconnect or reauthorize Google Workspace so the user can approve the newly requested scopes. Existing tokens do not automatically gain new scopes.
4. Retry a read-only tool from the new pack.

If a product reports `403` with `WWW-Authenticate` containing `insufficient_scope`, or a missing-scope notice, follow the same add-scope → reauthorize → retry sequence. If the user explicitly declines a scope, do not keep retrying or work around the consent; explain which product feature is unavailable.

## Troubleshooting approach

Start with the error Google or Tron actually returned, then check the matching layer. Read [references/troubleshooting.md](references/troubleshooting.md) for the detailed matrix. The most common checks are:

- **`redirect_uri_mismatch`**: compare Tron's displayed redirect URI with the Google client's Authorized redirect URIs character for character, including `localhost` versus `127.0.0.1`, port, and trailing slash.
- **`invalid_client`, client rejected, or “not an AI agent client”**: verify the Client ID and secret belong to the same Web application client, the secret was copied correctly, the client is in the same project, and **Use this client for an AI-powered agent** is selected. If it cannot be selected, create a new dedicated client.
- **`403 SERVICE_DISABLED`**: enable **both** the product API and its matching `*mcp.googleapis.com` API in the OAuth client's project. Check that the console project picker did not switch projects.
- **Access blocked / “Google hasn't verified this app” / not a test user**: add the account under Audience → Test users for Testing apps, publish/complete verification when appropriate, or ask the Workspace administrator to allow the app. Do not tell the user to bypass an administrator's policy.
- **`403 insufficient_scope` / missing scope**: add the exact scope under Data Access, save, and reconnect/reauthorize in Tron. Adding a new product pack can trigger this even when the original connection worked.
- **`invalid_grant`, expired or revoked authorization**: reconnect the account. A common cause is testing-mode refresh-token expiry, a password change, the user revoking access, or an administrator blocking the app. If it recurs, review the publishing state.
- **No Google tools in chat**: confirm the relevant product pack is installed and enabled. `tron.account.google` supplies the connection and this skill, not Gmail, Drive, or other product tools.

## Safety and scope boundaries

- Do not create a Google Cloud project, OAuth client, or API enablement change in a user's account unless the user has asked you to make that change and authorized the relevant access. This skill is primarily a guided setup workflow.
- Do not request or expose user passwords, MFA codes, OAuth authorization codes, access tokens, refresh tokens, or the Client Secret. Never write real credentials to `manifest.json`, scripts, README files, or this skill.
- If a Client Secret appears in a screenshot, issue, log, or chat, tell the user to rotate it in Google Cloud Console, update Tron, and reconnect. Deleting the message alone is not enough.
- Do not suggest service accounts, domain-wide delegation, disabled security controls, or bypassing Workspace admin policies as a shortcut. Those are separate administrative mechanisms and are not this OAuth connection's configuration.
- Do not claim authorization is complete until Tron shows a connected account and a product read succeeds.
