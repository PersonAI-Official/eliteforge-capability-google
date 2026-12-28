# 开发约定

- **纯声明能力包**：`platform: "any"`、`runtime: "declarative"`、无 `backend`、无 `implementations`、`dependencies` 只依赖 `tron.account.google ^1.1.0`。不要引入 `native/`、`packager/`、Cargo 或任何原生二进制；`make lint` 会拒绝这些目录。
- Chat 通过 Google 官方远程 MCP 工作：`mcp[0].url` 为 `https://chatmcp.googleapis.com/mcp/v1`，`fallback_url` 为 `.../mcp/v1self`，`elicitation: "fallback_on_headless"`，`auth.kind: "external_account"` 且 `accountKind: "google.workspace"`。字段形状以 `eliteforge-agent-capability-runtime` 的 `CapabilityPackManifest`/`McpDeclaration` serde 定义为准（`accountKind` 为 camelCase）。
- `external_accounts[0].scopes` 与 `mcp[0].auth.scopes` 必须一致，并包含 `chat.spaces.readonly`、`chat.memberships.readonly`、`chat.messages.readonly`、`chat.messages.create`、`chat.users.readstate`、`chat.memberships`、`chat.messages.reactions.create`、`chat.spaces.create`、`chat.users.spacesettings`；scope 的显示名称登记在 `tron.account.google` 的 `oauth2_providers[0].scopes`。
- 能力包不保存任何 Client ID/Secret 或 token；OAuth2 协议由 Framework 内置 `framework.oauth2.default` 执行，不声明额外 OAuth2 插件依赖。
- `make lint`（脚本语法 + manifest 静态校验）与 `make build`（产出 `output/tron.google.chat.any-<version>.zip`）是唯一验证入口；按仓库约定不编写测试代码。`make build` 会清理 `output/` 里已有的 `tron.google.chat.*.zip`。
- 修改 README 的 Google Cloud 配置说明时，保持「产品 API + 对应 MCP API 双 API」与「OAuth Client 勾选 *Use this client for an AI-powered agent*」两条诊断闭环。
