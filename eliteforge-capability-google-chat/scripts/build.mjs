// Build the pure-declarative `tron.google.chat` pack: mirror the Framework
// manifest rules statically, reject any native artifact, then write the
// checksummed archive the Tron installer accepts. Node.js >= 22, no deps.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { archive } from './archive.mjs';

export const PACK_ID = 'tron.google.chat';
export const ACCOUNT_PACK_ID = 'tron.account.google';
export const EXPECTED_PLATFORM = 'any';
export const EXPECTED_RUNTIME = 'declarative';
export const BUILD_INFO = 'build-info.json';
export const RESERVED_PATHS = ['manifest.json', 'checksums.json', 'signature.json', 'receipt.json'];
export const CHAT_SCOPES = [
  'https://www.googleapis.com/auth/chat.spaces.readonly',
  'https://www.googleapis.com/auth/chat.memberships.readonly',
  'https://www.googleapis.com/auth/chat.messages.readonly',
  'https://www.googleapis.com/auth/chat.messages.create',
  'https://www.googleapis.com/auth/chat.users.readstate',
  'https://www.googleapis.com/auth/chat.memberships',
  'https://www.googleapis.com/auth/chat.messages.reactions.create',
  'https://www.googleapis.com/auth/chat.spaces.create',
  'https://www.googleapis.com/auth/chat.users.spacesettings',
];
export const MCP_ID = 'tron.google.chat.mcp';
export const MCP_URL = 'https://chatmcp.googleapis.com/mcp/v1';
export const MCP_FALLBACK_URL = 'https://chatmcp.googleapis.com/mcp/v1self';
export const ELICITATION_MODE = 'fallback_on_headless';
export const GOOGLE_PRODUCT_API = 'chat.googleapis.com';
export const GOOGLE_MCP_API = 'chatmcp.googleapis.com';
const DECLARATION_ONLY_KEYS = ['implementations', 'plugins', 'extension_points', 'pages', 'tools', 'http_tools'];
const FORBIDDEN_ENTRY_SUFFIXES = ['.exe', '.dll', '.dylib', '.so'];
const MACH_O_MAGICS = ['feedface', 'cefaedfe', 'feedfacf', 'cffaedfe', 'cafebabe', 'bebafeca', 'cafebabf'];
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

const sameSet = (left, right) => left.length === right.length && [...left].sort().join('\n') === [...right].sort().join('\n');

// Return the native executable format named by a file header, if any.
export function nativeMagic(head) {
  if (head.length >= 4 && head.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]))) return 'ELF';
  if (head.length >= 4 && MACH_O_MAGICS.includes(head.subarray(0, 4).toString('hex'))) return 'Mach-O';
  if (head.length >= 0x40 && head[0] === 0x4d && head[1] === 0x5a) {
    const offset = head.readUInt32LE(0x3c);
    if (offset + 4 <= head.length && head.subarray(offset, offset + 4).toString('latin1') === 'PE\0\0') return 'PE';
  }
  return null;
}

function assertNoNative(relative, data) {
  const lower = relative.toLowerCase();
  if (FORBIDDEN_ENTRY_SUFFIXES.some((suffix) => lower.endsWith(suffix))) {
    throw new Error(`纯声明能力包不得包含原生二进制文件：${relative}`);
  }
  const format = nativeMagic(data.subarray(0, 4096));
  if (format) throw new Error(`纯声明能力包不得包含原生二进制（${format} 文件头）：${relative}`);
}

export function validateManifest(manifest, { root = process.cwd() } = {}) {
  validateId(manifest.id);
  if (manifest.id !== PACK_ID) throw new Error(`包 ID 必须为 ${PACK_ID}`);
  if (manifest.manifest_version !== 1) throw new Error('manifest_version 必须为 1');
  if (typeof manifest.name !== 'string' || !manifest.name.trim()) throw new Error('缺少包名称');
  if (!SEMVER.test(manifest.version ?? '')) throw new Error('版本必须符合 SemVer');
  if (manifest.platform !== EXPECTED_PLATFORM || manifest.runtime !== EXPECTED_RUNTIME) {
    throw new Error(`Chat 能力包必须声明 platform: "${EXPECTED_PLATFORM}" 与 runtime: "${EXPECTED_RUNTIME}"`);
  }
  const framework = caretMinimum(manifest.framework);
  if (!framework) throw new Error('framework 必须是 ^x.y.z 形式的范围');
  if (!atLeast(framework, [1, 1, 0])) throw new Error('framework 范围不得低于 ^1.1.0（声明式 manifest 与内置 OAuth2 引擎）');
  if (manifest.backend !== undefined) throw new Error('纯声明能力包不得包含 backend（无原生二进制）');
  for (const key of DECLARATION_ONLY_KEYS) {
    if (manifest[key]?.length) throw new Error(`纯声明能力包不得包含 ${key}`);
  }
  if (manifest.config_schema !== undefined) throw new Error('Chat 能力包没有配置项，不得声明 config_schema');

  if (!Array.isArray(manifest.resources)) throw new Error('resources 必须是数组');
  for (const resource of manifest.resources) {
    safeRelative(resource);
    if (RESERVED_PATHS.includes(resource)) throw new Error(`保留路径不能作为资源：${resource}`);
    if (resource === BUILD_INFO) continue;
    const target = path.join(root, resource);
    if (!fs.existsSync(target) || !fs.lstatSync(target).isFile()) throw new Error(`资源文件不存在或不是普通文件：${resource}`);
    if (fs.lstatSync(target).isSymbolicLink()) throw new Error(`资源不能是符号链接：${resource}`);
  }
  if (!manifest.resources.includes('README.md')) throw new Error('resources 必须包含 README.md');
  if (!manifest.resources.includes(BUILD_INFO)) throw new Error('resources 必须包含 build-info.json');

  const dependencies = manifest.dependencies ?? [];
  if (!Array.isArray(dependencies)) throw new Error('dependencies 必须是数组');
  const dependencyIds = new Set();
  for (const dependency of dependencies) {
    validateId(dependency.id);
    if (dependency.id === manifest.id) throw new Error('能力包不能依赖自身');
    if (dependencyIds.has(dependency.id)) throw new Error(`重复的包依赖：${dependency.id}`);
    dependencyIds.add(dependency.id);
    if (!RANGE.test(dependency.version ?? '')) throw new Error(`依赖版本必须是 SemVer 范围：${dependency.id}`);
    if (dependency.id === 'tron.oauth2') throw new Error('不得声明 tron.oauth2 依赖；OAuth2 协议由 Framework 内置引擎 framework.oauth2.default 提供');
    if (dependency.id === ACCOUNT_PACK_ID) {
      const minimum = caretMinimum(dependency.version);
      if (!minimum || !atLeast(minimum, [1, 0, 0])) throw new Error(`${ACCOUNT_PACK_ID} 的依赖版本不得低于 ^1.0.0`);
    }
  }
  if (!dependencyIds.has(ACCOUNT_PACK_ID)) throw new Error(`必须声明对 ${ACCOUNT_PACK_ID} 的依赖`);

  if (!Array.isArray(manifest.external_accounts) || manifest.external_accounts.length !== 1) {
    throw new Error('必须声明恰好一个 google.workspace external_accounts 条目');
  }
  const requirement = manifest.external_accounts[0];
  validateId(requirement.accountKind);
  if (requirement.accountKind !== 'google.workspace') throw new Error('external_accounts 的 accountKind 必须为 google.workspace');
  if (requirement.required !== true) throw new Error('Chat 能力包要求 external_accounts[0].required 为 true');
  if (!Array.isArray(requirement.scopes) || requirement.scopes.length === 0) throw new Error('external_accounts[0].scopes 必须是非空数组');
  for (const scope of requirement.scopes) if (typeof scope !== 'string' || !scope) throw new Error('external_accounts[0].scopes 必须是非空字符串数组');
  for (const scope of CHAT_SCOPES) {
    if (!requirement.scopes.includes(scope)) throw new Error(`external_accounts[0].scopes 缺少 Chat 默认读写 scope：${scope}`);
  }

  if (!Array.isArray(manifest.mcp) || manifest.mcp.length !== 1) throw new Error('必须声明恰好一个 Chat 远程 MCP');
  const mcp = manifest.mcp[0];
  validateId(mcp.id);
  if (mcp.id !== MCP_ID) throw new Error(`MCP id 必须为 ${MCP_ID}`);
  if (mcp.transport !== 'http') throw new Error('Chat MCP 必须使用 transport: "http"');
  httpsUrl(mcp.url, 'mcp[0].url');
  if (mcp.url !== MCP_URL) throw new Error(`mcp[0].url 必须为 ${MCP_URL}`);
  httpsUrl(mcp.fallback_url, 'mcp[0].fallback_url');
  if (mcp.fallback_url !== MCP_FALLBACK_URL) throw new Error(`mcp[0].fallback_url 必须为 ${MCP_FALLBACK_URL}`);
  if (mcp.elicitation !== ELICITATION_MODE) throw new Error(`mcp[0].elicitation 必须为 "${ELICITATION_MODE}"`);
  if (!mcp.skills || mcp.skills.enabled !== true) throw new Error('mcp[0].skills.enabled 必须为 true');
  const auth = mcp.auth;
  if (!auth || auth.kind !== 'external_account') throw new Error('mcp[0].auth.kind 必须为 external_account');
  validateId(auth.accountKind);
  if (auth.accountKind !== 'google.workspace') throw new Error('mcp[0].auth.accountKind 必须为 google.workspace');
  if (!Array.isArray(auth.scopes) || !sameSet(auth.scopes, requirement.scopes)) {
    throw new Error('mcp[0].auth.scopes 必须与 external_accounts[0].scopes 一致');
  }

  if (!Array.isArray(manifest.skills) || manifest.skills.length === 0) throw new Error('skills 必须是非空数组');
  for (const skillRoot of manifest.skills) {
    safeRelative(skillRoot);
    const dir = path.join(root, skillRoot);
    if (!fs.existsSync(dir) || !fs.lstatSync(dir).isDirectory() || fs.lstatSync(dir).isSymbolicLink()) {
      throw new Error(`skills 目录不存在或不是普通目录：${skillRoot}`);
    }
  }
  return manifest;
}

export function checkProject(root) {
  // Structural guard: reintroducing a native/ or packager/ tree would
  // mean the pack is no longer purely declarative.
  for (const forbidden of ['native', 'packager']) {
    if (fs.existsSync(path.join(root, forbidden))) throw new Error(`纯声明能力包不得包含 ${forbidden}/ 目录`);
  }
  return validateManifest(readJson(root, 'manifest.json'), { root });
}

function addFile(files, root, relative) {
  safeRelative(relative);
  const target = path.join(root, relative);
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink()) throw new Error(`打包内容不能是符号链接：${relative}`);
  if (!stat.isFile()) throw new Error(`打包内容不是普通文件：${relative}`);
  const data = fs.readFileSync(target);
  assertNoNative(relative, data);
  if (files.has(relative)) throw new Error(`打包路径重复：${relative}`);
  files.set(relative, data);
}

export function collectFiles(root, manifest) {
  const files = new Map();
  for (const resource of manifest.resources) {
    if (resource === BUILD_INFO) continue;
    addFile(files, root, resource);
  }
  for (const skillRoot of manifest.skills) {
    const walk = (relativeDir) => {
      for (const entry of fs.readdirSync(path.join(root, relativeDir), { withFileTypes: true })) {
        const relative = `${relativeDir}/${entry.name}`;
        if (entry.isSymbolicLink()) throw new Error(`skills 中不能包含符号链接：${relative}`);
        if (entry.isDirectory()) walk(relative);
        else if (entry.isFile()) addFile(files, root, relative);
        else throw new Error(`skills 中只能包含普通文件：${relative}`);
      }
    };
    walk(skillRoot);
  }
  return files;
}

export function buildInfo(manifest) {
  const mcp = manifest.mcp[0];
  return {
    mode: EXPECTED_RUNTIME,
    platform: EXPECTED_PLATFORM,
    runtime: EXPECTED_RUNTIME,
    platformScope: 'universal',
    targetOs: 'any',
    targetArch: 'any',
    integration: 'framework-native',
    framework: manifest.framework,
    transport: mcp.transport,
    mcp: [{
      id: mcp.id,
      url: mcp.url,
      fallbackUrl: mcp.fallback_url,
      elicitation: mcp.elicitation,
      skillsEnabled: mcp.skills.enabled,
      authKind: mcp.auth.kind,
      accountKind: mcp.auth.accountKind,
      scopes: mcp.auth.scopes,
    }],
    externalAccounts: manifest.external_accounts.map((item) => ({
      accountKind: item.accountKind,
      required: item.required,
      scopes: item.scopes,
    })),
    dependencies: manifest.dependencies,
    skills: manifest.skills,
    googleCloud: {
      productApi: GOOGLE_PRODUCT_API,
      mcpApi: GOOGLE_MCP_API,
      oauthClientAiAgentRequired: true,
      oauthClientAiAgentCheckbox: 'Use this client for an AI-powered agent',
    },
  };
}

export function build(root, { version = '' } = {}) {
  const manifest = checkProject(root);
  if (version && version !== manifest.version) throw new Error('VERSION 必须与 manifest.json 一致');
  const files = collectFiles(root, manifest);
  files.set(BUILD_INFO, Buffer.from(`${JSON.stringify(buildInfo(manifest), null, 2)}\n`));
  files.set('manifest.json', Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`));
  for (const [relative, data] of files) assertNoNative(relative, data);
  const bytes = archive(files);
  const output = path.join(root, 'output');
  if (fs.existsSync(output) && fs.lstatSync(output).isSymbolicLink()) throw new Error('output 不能是符号链接');
  fs.mkdirSync(output, { recursive: true });
  // Drop stale archives so the output directory only ever exposes the current
  // `platform: any` artifact.
  for (const name of fs.readdirSync(output)) {
    if (/^tron\.google\.chat\..*\.zip$/.test(name)) fs.rmSync(path.join(output, name), { force: true });
  }
  const destination = path.join(output, `${manifest.id}.any-${manifest.version}.zip`);
  fs.writeFileSync(destination, bytes);
  return { destination, fileCount: files.size, bytes: bytes.length, manifest };
}

export function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} 执行失败（${result.status ?? result.signal}）`);
}
