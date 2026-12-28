# 开发约定

- 本目录是 Google Workspace 能力包父项目，统一管理账号声明包（`eliteforge-capability-account-google`）和各 Google Workspace 产品远程 MCP 能力包（`eliteforge-capability-google-*`）。
- 所有子包均为**纯声明能力包**：`platform: "any"`、`runtime: "declarative"`、零二进制、无 `backend`、无 `implementations`。不要引入 `native/`、`packager/`、Cargo 或原生二进制。
- 各子包保持**独立可构建、独立可校验**，并保留原有的 `.git` 历史（如已存在的 `account-google` 与 `google-gmail` 子仓库）。
- 所有产品包只依赖 `tron.account.google ^1.1.0`，不声明 `tron.oauth2` 依赖；OAuth2 协议由 Framework 内置 `framework.oauth2.default` 引擎执行。
- 账号包 `tron.account.google` 除 OAuth 声明外，还通过 `skills/google-workspace-setup` 提供账号配置技能；技能只包含说明与参考文档，不包含客户端凭据、token 或 Workspace 工具，版本随根 VERSION 同步。
- 产品包 `external_accounts[0].scopes` 与 `mcp[0].auth.scopes` 必须完全一致，且每个 scope 都必须在 `eliteforge-capability-account-google/manifest.json` 的 `oauth2_providers[0].scopes` 目录中登记；根目录 `make lint` 会执行跨包校验。
- 绝不提交真实 Client ID / Client Secret 或 token；所有能力包（含 `tron.account.google`）均不得在 `manifest.json` 中嵌入 `clientId` 或 `clientSecret`，OAuth 客户端凭据统一由宿主 Tron 在「设置 → 外部服务账号」中管理并加密存储（AES-256-GCM，主密钥位于系统钥匙串或 `TRON_MASTER_KEY`）。
- 修改文档中的 Google Cloud 配置说明时，保持「产品 API + 对应 `*mcp.googleapis.com` 双 API」与「OAuth Client 勾选 *Use this client for an AI-powered agent*」两条诊断闭环。
- 根目录 `VERSION` 是全部 9 个子包的单一版本来源；升级版本时使用 `make sync-version VERSION=<ver>` 或 `make bump-version BUMP=patch|minor|major`，`make doctor` 与 `make lint` 会校验各子包 `manifest.json`、依赖范围与 `SKILL.md` `metadata.version` 是否一致。
- GitHub Actions 统一由根目录 `.github/workflows/ci-build.yml` 编排（校验 + 并行矩阵构建 + tag 发布），不要在子目录内新增 `.github/workflows/`。
- 根目录通过 `make doctor`、`make lint`、`make build`（支持 `PACK=<dir>`、`VERSION=<ver>`、`SKIP_TESTS=true|false`）编排子包；按仓库约定不编写测试代码。
