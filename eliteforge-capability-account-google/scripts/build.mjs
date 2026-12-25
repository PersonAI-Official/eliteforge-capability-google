// Build the declarative `tron.account.google` pack: inject build-time OAuth
// client settings, mirror the Framework manifest rules statically, then write
// the checksummed archive the Tron installer accepts. Node.js >= 22, no deps.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { archive } from './archive.mjs';

export const PACK_ID = 'tron.account.google';
// OAuth2 is provided by the Framework built-in `framework.oauth2.default` engine
// and must not be declared as a pack dependency.
export const REMOVED_ENGINE_DEPENDENCY_ID = 'tron.oauth2';
export const EXPECTED_PLATFORM = 'any';
export const EXPECTED_RUNTIME = 'declarative';
export const CLIENT_ID_ENV = 'TRON_GOOGLE_OAUTH_CLIENT_ID';
export const CLIENT_SECRET_ENV = 'TRON_GOOGLE_OAUTH_CLIENT_SECRET';
export const ALLOW_PLACEHOLDER_ENV = 'ALLOW_PLACEHOLDER_CLIENT_ID';
export const CLIENT_ID_TEMPLATE = '${GOOGLE_OAUTH_CLIENT_ID}';
export const CLIENT_ID_PLACEHOLDER = 'REPLACE_ME_GOOGLE_OAUTH_CLIENT_ID';
export const BUILD_INFO = 'build-info.json';
export const RESERVED_PATHS = ['manifest.json', 'checksums.json', 'signature.json', 'receipt.json'];
export const PROTOCOL_PARAMS = ['response_type', 'client_id', 'redirect_uri', 'scope', 'state', 'code_challenge', 'code_challenge_method'];
const DECLARATION_ONLY_KEYS = ['implementations', 'plugins', 'extension_points', 'pages', 'mcp', 'skills', 'tools', 'http_tools'];
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const RANGE = /^[\^~<>=*0-9.\- x||]+$/;

const readJson = (root, name) => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));

// Mirrors `validate_id` in eliteforge-agent-capability-runtime.
export function validateId(id) {
  if (typeof id !== 'string' || id === '' || id.startsWith('.') || id.length > 128 || !/^[A-Za-z0-9._-]+$/.test(id)) {
    throw new Error(`非法能力包标识：${JSON.stringify(id)}（需非空、不以 . 开头、不超过 128 位、仅字母数字与 .-_）`);
  }
}

// Mirrors `safe_relative` in eliteforge-agent-capability-runtime.
export function safeRelative(relative) {
  if (typeof relative !== 'string' || relative === '' || /[\\:\x00-\x1f]/.test(relative)) throw new Error(`非法资源路径：${relative}`);
  for (const part of relative.split('/')) {
    if (!part || part === '.' || part === '..' || /[. ]$/.test(part) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)) throw new Error(`非法资源路径：${relative}`);
  }
  return relative;
}

function httpsUrl(url, label) {
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error(`${label} 必须是合法 URL：${url}`); }
  if (parsed.protocol !== 'https:') throw new Error(`${label} 必须使用 https：${url}`);
}

// Minimum version of a caret range; `null` for ranges this guard cannot read.
export function caretMinimum(range) {
  const match = typeof range === 'string' ? /^\^(\d+)\.(\d+)\.(\d+)$/.exec(range.trim()) : null;
  return match ? match.slice(1).map(Number) : null;
}

const atLeast = (version, minimum) => {
  for (let index = 0; index < 3; index += 1) {
    if (version[index] !== minimum[index]) return version[index] > minimum[index];
  }
  return true;
};

export function validateManifest(manifest, { root = process.cwd(), requireTemplate = false } = {}) {
  validateId(manifest.id);
  if (manifest.id !== PACK_ID) throw new Error(`包 ID 必须为 ${PACK_ID}`);
  if (manifest.manifest_version !== 1) throw new Error('manifest_version 必须为 1');
  if (typeof manifest.name !== 'string' || !manifest.name.trim()) throw new Error('缺少包名称');
  if (!SEMVER.test(manifest.version ?? '')) throw new Error('版本必须符合 SemVer');
  if (manifest.platform !== EXPECTED_PLATFORM || manifest.runtime !== EXPECTED_RUNTIME) {
    throw new Error(`账号包必须声明 platform: "${EXPECTED_PLATFORM}" 与 runtime: "${EXPECTED_RUNTIME}"`);
  }
  // `oauth2_providers` entered the Framework manifest at 1.0.13; older hosts
  // reject the field as unknown.
  const framework = caretMinimum(manifest.framework);
  if (!framework) throw new Error('framework 必须是 ^x.y.z 形式的范围');
  if (!atLeast(framework, [1, 1, 0])) throw new Error('framework 范围不得低于 ^1.1.0（声明式 manifest 与内置 OAuth2 引擎）');
  if (manifest.backend !== undefined) throw new Error('声明型账号包不得包含 backend（无二进制，platform 必须为 any）');
  for (const key of DECLARATION_ONLY_KEYS) {
    if (manifest[key]?.length) throw new Error(`声明型账号包不得包含 ${key}`);
  }
  // No configuration: a declared `config_schema` would make the host validate a
  // null configuration on import, so the key must stay absent.
  if (manifest.config_schema !== undefined) {
    throw new Error('声明型账号包没有配置项，不得声明 config_schema');
  }
  if (!Array.isArray(manifest.resources)) throw new Error('resources 必须是数组');
  for (const resource of manifest.resources) {
    safeRelative(resource);
    if (RESERVED_PATHS.includes(resource)) throw new Error(`保留路径不能作为资源：${resource}`);
    if (resource === BUILD_INFO) continue;
    if (!fs.existsSync(path.join(root, resource)) || !fs.lstatSync(path.join(root, resource)).isFile()) throw new Error(`资源文件不存在或不是普通文件：${resource}`);
  }
  const dependencies = manifest.dependencies ?? [];
  const dependencyIds = new Set();
  for (const dependency of dependencies) {
    validateId(dependency.id);
    if (dependency.id === manifest.id) throw new Error('能力包不能依赖自身');
    if (dependencyIds.has(dependency.id)) throw new Error(`重复的包依赖：${dependency.id}`);
    dependencyIds.add(dependency.id);
    if (!RANGE.test(dependency.version ?? '')) throw new Error(`依赖版本必须是 SemVer 范围：${dependency.id}`);
  }
  if (dependencyIds.has(REMOVED_ENGINE_DEPENDENCY_ID)) {
    throw new Error(`不得声明 ${REMOVED_ENGINE_DEPENDENCY_ID} 依赖；OAuth2 协议由 Framework 内置引擎 framework.oauth2.default 提供`);
  }
  const providerIds = new Set();
  for (const provider of manifest.oauth2_providers ?? []) {
    validateId(provider.id);
    validateId(provider.accountKind);
    if (providerIds.has(provider.id)) throw new Error(`重复的 OAuth2 提供商声明：${provider.id}`);
    providerIds.add(provider.id);
    const label = `提供商 ${provider.id}`;
    if (typeof provider.displayName !== 'string' || !provider.displayName.trim()) throw new Error(`${label} 缺少 displayName`);
    httpsUrl(provider.authorizationUrl, `${label} 的 authorizationUrl`);
    httpsUrl(provider.tokenUrl, `${label} 的 tokenUrl`);
    if (provider.revocationUrl !== undefined) httpsUrl(provider.revocationUrl, `${label} 的 revocationUrl`);
    if (provider.userinfoUrl !== undefined) httpsUrl(provider.userinfoUrl, `${label} 的 userinfoUrl`);
    if (typeof provider.clientId !== 'string' || !provider.clientId) throw new Error(`${label} 缺少 clientId`);
    if (requireTemplate && provider.clientId !== CLIENT_ID_TEMPLATE) throw new Error(`manifest.json 的 clientId 必须保留模板占位符 ${CLIENT_ID_TEMPLATE}，由构建脚本从环境变量注入`);
    if (provider.clientSecret !== undefined) {
      if (requireTemplate) throw new Error('manifest.json 不得写入 clientSecret；请通过环境变量在构建期注入，绝不提交真实密钥');
      if (typeof provider.clientSecret !== 'string' || !provider.clientSecret) throw new Error(`${label} 的 clientSecret 必须是非空字符串`);
    }
    if (!Array.isArray(provider.defaultScopes) || provider.defaultScopes.some(scope => typeof scope !== 'string' || !scope)) throw new Error(`${label} 的 defaultScopes 必须是字符串数组`);
    if (typeof provider.usePkce !== 'boolean') throw new Error(`${label} 的 usePkce 必须是布尔值`);
    const extra = provider.extraAuthParams ?? {};
    for (const [key, value] of Object.entries(extra)) {
      if (PROTOCOL_PARAMS.includes(key)) throw new Error(`${label} 的 extraAuthParams 不得覆盖协议参数：${key}`);
      if (typeof value !== 'string') throw new Error(`${label} 的 extraAuthParams.${key} 必须是字符串`);
    }
    const scopeIds = new Set();
    for (const scope of provider.scopes ?? []) {
      if (typeof scope.id !== 'string' || !scope.id || scopeIds.has(scope.id)) throw new Error(`${label} 的 scope 非法或重复：${scope?.id}`);
      scopeIds.add(scope.id);
      if (typeof scope.name !== 'string' || !scope.name.trim()) throw new Error(`${label} 的 scope ${scope.id} 缺少 name`);
      if (scope.description !== undefined && typeof scope.description !== 'string') throw new Error(`${label} 的 scope ${scope.id} 的 description 必须是字符串`);
    }
    // Every default scope needs a catalogue entry so the host renders a name,
    // never the raw scope URL.
    for (const scope of provider.defaultScopes) {
      if (!scopeIds.has(scope)) throw new Error(`${label} 的 defaultScope ${scope} 未在 scopes 目录中登记，界面会露出原始 scope`);
    }
  }
  const kinds = new Set();
  for (const requirement of manifest.external_accounts ?? []) {
    validateId(requirement.accountKind);
    if (kinds.has(requirement.accountKind)) throw new Error(`重复的 external_accounts：${requirement.accountKind}`);
    kinds.add(requirement.accountKind);
    if ((requirement.required ?? true) && !(requirement.scopes?.length)) throw new Error(`required=true 的 external_accounts 条目必须至少声明一个 scope：${requirement.accountKind}`);
  }
  return manifest;
}

export function checkProject(root) {
  const manifest = validateManifest(readJson(root, 'manifest.json'), { root, requireTemplate: true });
  if (manifest.oauth2_providers.length !== 1) throw new Error('本包只声明 oauth2_providers[0]');
  return manifest;
}

function readEnv(env, name) {
  const value = env[name];
  return typeof value === 'string' ? value.trim() : '';
}

// Resolves the shipped `clientId`/`clientSecret` from build-time environment
// variables. A missing or still-templated client ID yields the placeholder;
// `build` decides whether that is acceptable. Values are never logged.
export function resolveClient(env) {
  const clientId = readEnv(env, CLIENT_ID_ENV);
  const injected = Boolean(clientId) && clientId !== CLIENT_ID_TEMPLATE && clientId !== CLIENT_ID_PLACEHOLDER;
  return {
    clientId: injected ? clientId : CLIENT_ID_PLACEHOLDER,
    clientSecret: readEnv(env, CLIENT_SECRET_ENV),
    injected,
  };
}

// Only an explicit `ALLOW_PLACEHOLDER_CLIENT_ID=1` admits a placeholder pack;
// it serves local protocol smoke tests and cannot authorize with Google.
export function allowPlaceholder(env) {
  return readEnv(env, ALLOW_PLACEHOLDER_ENV) === '1';
}

export function build(root, { version = '', env = process.env } = {}) {
  const manifest = checkProject(root);
  if (version && version !== manifest.version) throw new Error('VERSION 必须与 manifest.json 一致');
  const provider = manifest.oauth2_providers[0];
  const { clientId, clientSecret, injected } = resolveClient(env);
  if (!injected && !allowPlaceholder(env)) {
    throw new Error(`未设置 ${CLIENT_ID_ENV}（或仍为占位符）：clientId 只能写为 ${CLIENT_ID_PLACEHOLDER}，这样的包无法通过 Google 授权；请设置真实的 Client ID，或仅为本地协议冒烟显式设置 ${ALLOW_PLACEHOLDER_ENV}=1`);
  }
  provider.clientId = clientId;
  if (clientSecret) provider.clientSecret = clientSecret;
  const files = new Map();
  for (const resource of manifest.resources) {
    if (resource === BUILD_INFO) continue;
    const target = path.join(root, resource);
    if (fs.lstatSync(target).isSymbolicLink()) throw new Error(`资源不能是符号链接：${resource}`);
    files.set(resource, fs.readFileSync(target));
  }
  files.set(BUILD_INFO, Buffer.from(`${JSON.stringify({
    mode: 'declarative',
    platform: EXPECTED_PLATFORM,
    runtime: EXPECTED_RUNTIME,
    platformScope: 'universal',
    targetOs: 'any',
    targetArch: 'any',
    integration: 'framework-native',
    oauth2Engine: 'framework.oauth2.default',
    framework: manifest.framework,
    providers: manifest.oauth2_providers.map(item => item.id),
    accountKind: provider.accountKind,
    scopeCount: provider.scopes?.length ?? 0,
    clientIdSource: injected ? 'environment' : 'placeholder',
    clientSecret: clientSecret ? 'environment' : 'omitted',
  }, null, 2)}\n`));
  files.set('manifest.json', Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`));
  const bytes = archive(files);
  const output = path.join(root, 'output');
  if (fs.existsSync(output) && fs.lstatSync(output).isSymbolicLink()) throw new Error('output 不能是符号链接');
  fs.mkdirSync(output, { recursive: true });
  // Drop stale archives so output/ only ever exposes the just-built version.
  for (const name of fs.readdirSync(output)) {
    if (/^tron\.account\.google\..*\.zip$/.test(name)) fs.rmSync(path.join(output, name), { force: true });
  }
  const destination = path.join(output, `${manifest.id}.universal-${manifest.version}.zip`);
  fs.writeFileSync(destination, bytes);
  return { destination, injected, clientSecret: Boolean(clientSecret), provider };
}

export function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} 执行失败（${result.status ?? result.signal}）`);
}
