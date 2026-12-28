// Build the pure-declarative, secret-free `tron.account.google` pack:
// mirror the Framework manifest rules statically, reject any embedded clientId
// or clientSecret, then write the checksummed archive the Tron installer
// accepts. Node.js >= 22, no deps.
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
export const BUILD_INFO = 'build-info.json';
export const RESERVED_PATHS = ['manifest.json', 'checksums.json', 'signature.json', 'receipt.json'];
export const PROTOCOL_PARAMS = ['response_type', 'client_id', 'redirect_uri', 'scope', 'state', 'code_challenge', 'code_challenge_method'];
const DECLARATION_ONLY_KEYS = ['implementations', 'plugins', 'extension_points', 'pages', 'mcp', 'tools', 'http_tools'];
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

// Walk a declared skill root, rejecting symlinks and special files. The same
// list is used for validation and for the deterministic ZIP payload.
export function collectSkillFiles(root, skillRoot) {
  safeRelative(skillRoot);
  const directory = path.join(root, skillRoot);
  if (!fs.existsSync(directory) || !fs.lstatSync(directory).isDirectory() || fs.lstatSync(directory).isSymbolicLink()) {
    throw new Error(`skills 目录不存在或不是普通目录：${skillRoot}`);
  }
  const files = [];
  const walk = (relativeDir) => {
    for (const entry of fs.readdirSync(path.join(root, relativeDir), { withFileTypes: true })) {
      const relative = `${relativeDir}/${entry.name}`;
      safeRelative(relative);
      if (entry.isSymbolicLink()) throw new Error(`skills 中不能包含符号链接：${relative}`);
      if (entry.isDirectory()) walk(relative);
      else if (entry.isFile()) files.push(relative);
      else throw new Error(`skills 中只能包含普通文件：${relative}`);
    }
  };
  walk(skillRoot);
  if (files.length === 0) throw new Error(`skills 目录不能为空：${skillRoot}`);
  return files;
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

export function validateManifest(manifest, { root = process.cwd() } = {}) {
  validateId(manifest.id);
  if (manifest.id !== PACK_ID) throw new Error(`包 ID 必须为 ${PACK_ID}`);
  if (manifest.manifest_version !== 1) throw new Error('manifest_version 必须为 1');
  if (typeof manifest.name !== 'string' || !manifest.name.trim()) throw new Error('缺少包名称');
  if (!SEMVER.test(manifest.version ?? '')) throw new Error('版本必须符合 SemVer');
  if (manifest.platform !== EXPECTED_PLATFORM || manifest.runtime !== EXPECTED_RUNTIME) {
    throw new Error(`账号包必须声明 platform: "${EXPECTED_PLATFORM}" 与 runtime: "${EXPECTED_RUNTIME}"`);
  }
  const framework = caretMinimum(manifest.framework);
  if (!framework) throw new Error('framework 必须是 ^x.y.z 形式的范围');
  if (!atLeast(framework, [1, 1, 0])) throw new Error('framework 范围不得低于 ^1.1.0（声明式 manifest 与内置 OAuth2 引擎）');
  if (manifest.backend !== undefined) throw new Error('声明型账号包不得包含 backend（无二进制，platform 必须为 any）');
  for (const key of DECLARATION_ONLY_KEYS) {
    if (manifest[key]?.length) throw new Error(`声明型账号包不得包含 ${key}`);
  }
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
  if (!Array.isArray(manifest.skills) || manifest.skills.length === 0) throw new Error('账号包必须声明 skills，并提供账号配置技能');
  for (const skillRoot of manifest.skills) collectSkillFiles(root, skillRoot);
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
    if (provider.clientId !== undefined) {
      throw new Error(`${label} 不得在 manifest.json 中嵌入 clientId；OAuth 客户端凭据统一由宿主 Tron 管理`);
    }
    if (provider.clientSecret !== undefined) {
      throw new Error(`${label} 不得在 manifest.json 中嵌入 clientSecret；OAuth 客户端凭据统一由宿主 Tron 管理`);
    }
    if (provider.clientSecretRequired !== true) {
      throw new Error(`${label} 必须声明 clientSecretRequired: true（Google Workspace AI Agent OAuth 客户端为机密客户端）`);
    }
    if (!Array.isArray(provider.defaultScopes) || provider.defaultScopes.some((scope) => typeof scope !== 'string' || !scope)) throw new Error(`${label} 的 defaultScopes 必须是字符串数组`);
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
  const manifest = validateManifest(readJson(root, 'manifest.json'), { root });
  if (manifest.oauth2_providers.length !== 1) throw new Error('本包只声明 oauth2_providers[0]');
  return manifest;
}

export function collectFiles(root, manifest) {
  const files = new Map();
  const addFile = (relative) => {
    safeRelative(relative);
    const target = path.join(root, relative);
    const stat = fs.lstatSync(target);
    if (stat.isSymbolicLink()) throw new Error(`打包内容不能是符号链接：${relative}`);
    if (!stat.isFile()) throw new Error(`打包内容不是普通文件：${relative}`);
    if (files.has(relative)) throw new Error(`打包路径重复：${relative}`);
    files.set(relative, fs.readFileSync(target));
  };
  for (const resource of manifest.resources) {
    if (resource === BUILD_INFO) continue;
    addFile(resource);
  }
  for (const skillRoot of manifest.skills) {
    for (const relative of collectSkillFiles(root, skillRoot)) addFile(relative);
  }
  return files;
}

export function build(root, { version = '' } = {}) {
  const manifest = checkProject(root);
  if (version && version !== manifest.version) throw new Error('VERSION 必须与 manifest.json 一致');
  const provider = manifest.oauth2_providers[0];
  const files = collectFiles(root, manifest);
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
    providers: manifest.oauth2_providers.map((item) => item.id),
    accountKind: provider.accountKind,
    scopeCount: provider.scopes?.length ?? 0,
    credentialsOwner: 'host',
    clientSecretRequired: provider.clientSecretRequired,
    skills: manifest.skills,
  }, null, 2)}\n`));
  files.set('manifest.json', Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`));
  const bytes = archive(files);
  const output = path.join(root, 'output');
  if (fs.existsSync(output) && fs.lstatSync(output).isSymbolicLink()) throw new Error('output 不能是符号链接');
  fs.mkdirSync(output, { recursive: true });
  for (const name of fs.readdirSync(output)) {
    if (/^tron\.account\.google\..*\.zip$/.test(name)) fs.rmSync(path.join(output, name), { force: true });
  }
  const destination = path.join(output, `${manifest.id}.universal-${manifest.version}.zip`);
  fs.writeFileSync(destination, bytes);
  return { destination, fileCount: files.size, bytes: bytes.length, provider };
}

export function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} 执行失败（${result.status ?? result.signal}）`);
}
