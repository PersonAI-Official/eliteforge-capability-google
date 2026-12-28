# 开发约定

- 纯声明账号包：**`platform: "any"`、`runtime: "declarative"`、零二进制、无 backend、`dependencies: []`**；在 `manifest.json` 声明 `oauth2_providers[0]` 与 `skills`。OAuth2 协议由 Framework 内置 `framework.oauth2.default` 引擎执行，不声明 `tron.oauth2` 依赖；允许 `skills/` 承载账号配置技能（当前为 `skills/google-workspace-setup`），不要引入 `native/`、`ui/` 等其他扩展目录。
- **严禁在 `manifest.json` 中写入 `clientId` 或 `clientSecret`**；`oauth2_providers[0]` 必须声明 `clientSecretRequired: true`，真实的 OAuth 客户端凭据统一由宿主 Tron 在「设置 → 外部服务账号」中管理并加密存储。
- 绝不提交真实 Client ID/Secret、token 或调试凭据；`build-info.json` 只能记录 `credentialsOwner: "host"` 与 `clientSecretRequired: true`。
- 运行 `make lint`（脚本语法 + manifest 与 skills 静态校验）与 `make build`（产出包含配置技能、无密钥的 `output/tron.account.google.universal-<version>.zip`）；按仓库约定不编写测试代码。
- 修改 manifest 字段名时以 `eliteforge-agent-capability-runtime` 的 `CapabilityPackManifest`/`OAuth2ProviderSpec` serde 定义为准（manifest 级为 snake_case，provider 内为 camelCase）。
- 只在授权的工作目录内执行文件和命令操作；导入、启用、授权、发布遵循用户任务范围。
