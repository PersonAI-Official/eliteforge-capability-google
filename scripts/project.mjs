// Unified workspace runner for all Google capability packs under this parent directory.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ACCOUNT_PACK_DIR = 'eliteforge-capability-account-google';
const ACCOUNT_PACK_ID = 'tron.account.google';
const PRODUCT_PACK_DIRS = [
  'eliteforge-capability-google-gmail',
  'eliteforge-capability-google-calendar',
  'eliteforge-capability-google-drive',
  'eliteforge-capability-google-docs',
  'eliteforge-capability-google-sheets',
  'eliteforge-capability-google-slides',
  'eliteforge-capability-google-chat',
  'eliteforge-capability-google-tasks',
];
const ALL_PACK_DIRS = [ACCOUNT_PACK_DIR, ...PRODUCT_PACK_DIRS];
const VERSION_FILE = 'VERSION';
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const BUMP_TYPES = ['patch', 'minor', 'major'];

const HELP = `统一命令：
  make help          查看帮助信息
  make doctor        检查 Node.js、根 VERSION 文件与所有子包 manifest.json 静态约束
  make install       跳过（纯声明能力包无外部依赖）
  make clean         清理所有子包的 output/ 目录
  make format        跳过（未配置代码格式化工具）
  make lint          执行脚本语法检查、manifest 静态校验、跨包 scope 校验与版本一致性校验
  make test          跳过（按仓库约定不包含测试代码；不受 SKIP_TESTS 影响）
  make build         构建产品能力包；设置 TRON_GOOGLE_OAUTH_CLIENT_ID 或 ALLOW_PLACEHOLDER_CLIENT_ID=1 时一并构建账号包
  make dev           明确报错（纯声明能力包无常驻开发服务）
  make deploy        明确报错（尚未配置发布仓库，请通过 Tron 能力中心或 GitHub Release 发布）

版本同步命令：
  make sync-version  按根目录 VERSION（或传入 VERSION=x.y.z）同步所有子包 manifest.json、依赖范围、SKILL.md 与 README.md
  make bump-version  按 BUMP=patch|minor|major 递增根目录 VERSION 并同步所有子包

覆盖变量：
  VERSION=<ver>               目标 SemVer 版本号（默认读取根目录 VERSION；适用于 doctor/lint/build/sync-version/deploy）
  SKIP_TESTS=true|false       是否跳过生命周期隐含测试，默认 false（仅适用于 install/build/deploy；本仓库无隐含测试）
  PACK=<dir|slug>             仅操作单个子包（例如 PACK=calendar 或 PACK=eliteforge-capability-account-google）
  BUMP=patch|minor|major      递增类型，默认 patch（仅适用于 bump-version）
  ALLOW_PLACEHOLDER_CLIENT_ID 设为 1 时允许账号包以占位符 Client ID 做本地冒烟构建（适用于 build）`;

const root = process.cwd();
const command = process.argv[2];
const selected = (process.env.CAP_PACK ?? '').trim();
const versionArg = (process.env.CAP_VERSION ?? '').trim();
const skipTestsRaw = (process.env.CAP_SKIP_TESTS ?? 'false').trim();
const bumpType = (process.env.CAP_BUMP ?? 'patch').trim();

function assertSkipTests() {
  if (skipTestsRaw !== 'true' && skipTestsRaw !== 'false') {
    throw new Error(`SKIP_TESTS 仅支持 true 或 false，当前值：${skipTestsRaw}`);
  }
  return skipTestsRaw === 'true';
}

function readRootVersion() {
  const versionPath = path.join(root, VERSION_FILE);
  if (!fs.existsSync(versionPath)) {
    throw new Error(`缺少根目录版本文件：${VERSION_FILE}`);
  }
  const value = fs.readFileSync(versionPath, 'utf8').trim();
  if (!SEMVER.test(value)) {
    throw new Error(`${VERSION_FILE} 内容不是合法 SemVer：${JSON.stringify(value)}`);
  }
  return value;
}

function assertSemver(value, label = 'VERSION') {
  if (!SEMVER.test(value)) {
    throw new Error(`${label} 必须是合法 SemVer（例如 1.2.3），当前值：${JSON.stringify(value)}`);
  }
  return value;
}

function bumpSemver(current, type) {
  if (!BUMP_TYPES.includes(type)) {
    throw new Error(`BUMP 仅支持 ${BUMP_TYPES.join(' / ')}，当前值：${JSON.stringify(type)}`);
  }
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(current);
  if (!match) {
    throw new Error(`无法从当前版本解析主/次/修订号：${JSON.stringify(current)}`);
  }
  let [major, minor, patch] = match.slice(1).map(Number);
  if (type === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (type === 'minor') {
    minor += 1;
    patch = 0;
  } else {
    patch += 1;
  }
  return `${major}.${minor}.${patch}`;
}

function resolveTargets() {
  if (!selected) return ALL_PACK_DIRS;
  const candidate = ALL_PACK_DIRS.find(
    (dir) => dir === selected || dir === `eliteforge-capability-${selected}` || dir === `eliteforge-capability-google-${selected}`,
  );
  if (!candidate) {
    throw new Error(`未知子包：${selected}（可选：${ALL_PACK_DIRS.join(', ')}）`);
  }
  return [candidate];
}

function readManifest(dir) {
  return JSON.parse(fs.readFileSync(path.join(root, dir, 'manifest.json'), 'utf8'));
}

function writeManifest(dir, manifest) {
  const filePath = path.join(root, dir, 'manifest.json');
  fs.writeFileSync(filePath, `${JSON.stringify(manifest, null, 2)}\n`);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function skillPathForDir(dir) {
  if (dir === ACCOUNT_PACK_DIR) return null;
  const slug = dir.replace(/^eliteforge-capability-google-/, '');
  return path.join(root, dir, 'skills', slug, 'SKILL.md');
}

function readSkillVersion(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const match = /^---\r?\n[\s\S]*?^metadata:\r?\n[ \t]+version:[ \t]*"([^"]+)"/m.exec(content);
  return match ? match[1] : null;
}

function updateSkillVersion(filePath, nextVersion) {
  const content = fs.readFileSync(filePath, 'utf8');
  const pattern = /(^metadata:\r?\n[ \t]+version:[ \t]*")[^"]+(")/m;
  if (!pattern.test(content)) {
    throw new Error(`未在 SKILL.md frontmatter 中找到 metadata.version：${path.relative(root, filePath)}`);
  }
  const updated = content.replace(pattern, `$1${nextVersion}$2`);
  if (updated !== content) fs.writeFileSync(filePath, updated);
}

function updateReadmeVersions(readmePath, manifestId, oldVersion, newVersion) {
  if (!fs.existsSync(readmePath) || oldVersion === newVersion) return false;
  const oldEsc = escapeRegExp(oldVersion);
  const idEsc = escapeRegExp(manifestId);
  const accountEsc = escapeRegExp(ACCOUNT_PACK_ID);
  let content = fs.readFileSync(readmePath, 'utf8');
  const original = content;

  // Targeted patterns so unrelated versions (e.g. Framework ^1.1.0) are never touched.
  content = content.replace(new RegExp(`((?:version|版本) \\*\\*)${oldEsc}(\\*\\*)`, 'gi'), `$1${newVersion}$2`);
  content = content.replace(new RegExp(`("version": ")${oldEsc}(")`, 'g'), `$1${newVersion}$2`);
  content = content.replace(new RegExp(`(${idEsc}\\.(?:any|universal)-)${oldEsc}(\\.zip)`, 'g'), `$1${newVersion}$2`);
  content = content.replace(new RegExp(`(${idEsc} \\^)${oldEsc}`, 'g'), `$1${newVersion}`);
  content = content.replace(new RegExp(`(${accountEsc} \\^)${oldEsc}`, 'g'), `$1${newVersion}`);
  content = content.replace(new RegExp(`(${accountEsc} )${oldEsc}`, 'g'), `$1${newVersion}`);
  if (manifestId === ACCOUNT_PACK_ID) {
    content = content.replace(new RegExp(`(tron\\.google\\.gmail\` \`\\^)${oldEsc}(\`)`, 'g'), `$1${newVersion}$2`);
  }

  if (content !== original) {
    fs.writeFileSync(readmePath, content);
    return true;
  }
  return false;
}

function validateVersions(expectedVersion, targets) {
  const mismatches = [];
  for (const dir of targets) {
    const manifest = readManifest(dir);
    if (manifest.version !== expectedVersion) {
      mismatches.push(`${dir}/manifest.json: ${manifest.version}（期望 ${expectedVersion}）`);
    }
    if (dir !== ACCOUNT_PACK_DIR) {
      const accountDep = (manifest.dependencies ?? []).find((dep) => dep.id === ACCOUNT_PACK_ID);
      const expectedRange = `^${expectedVersion}`;
      if (!accountDep || accountDep.version !== expectedRange) {
        mismatches.push(`${dir}/manifest.json dependencies[${ACCOUNT_PACK_ID}]: ${accountDep?.version ?? '缺失'}（期望 ${expectedRange}）`);
      }
      const skillPath = skillPathForDir(dir);
      if (skillPath && fs.existsSync(skillPath)) {
        const skillVersion = readSkillVersion(skillPath);
        if (skillVersion !== expectedVersion) {
          mismatches.push(`${path.relative(root, skillPath)} metadata.version: ${skillVersion ?? '缺失'}（期望 ${expectedVersion}）`);
        }
      }
    }
  }
  if (mismatches.length > 0) {
    throw new Error(`版本不一致（目标 ${expectedVersion}）：\n  - ${mismatches.join('\n  - ')}\n请执行 make sync-version VERSION=${expectedVersion}`);
  }
  console.log(`版本一致性校验通过：${targets.length} 个子包均为 ${expectedVersion}`);
}

function syncVersions(nextVersion) {
  assertSemver(nextVersion);
  const versionPath = path.join(root, VERSION_FILE);
  fs.writeFileSync(versionPath, `${nextVersion}\n`);

  const updatedFiles = [VERSION_FILE];
  const accountManifest = readManifest(ACCOUNT_PACK_DIR);
  const oldAccountVersion = accountManifest.version;

  for (const dir of ALL_PACK_DIRS) {
    const manifest = readManifest(dir);
    const oldVersion = manifest.version;
    let manifestChanged = false;
    if (manifest.version !== nextVersion) {
      manifest.version = nextVersion;
      manifestChanged = true;
    }
    if (dir !== ACCOUNT_PACK_DIR) {
      const accountDep = (manifest.dependencies ?? []).find((dep) => dep.id === ACCOUNT_PACK_ID);
      const nextRange = `^${nextVersion}`;
      if (accountDep && accountDep.version !== nextRange) {
        accountDep.version = nextRange;
        manifestChanged = true;
      }
    }
    if (manifestChanged) {
      writeManifest(dir, manifest);
      updatedFiles.push(`${dir}/manifest.json`);
    }

    const skillPath = skillPathForDir(dir);
    if (skillPath && fs.existsSync(skillPath)) {
      const prevSkillVersion = readSkillVersion(skillPath);
      if (prevSkillVersion !== nextVersion) {
        updateSkillVersion(skillPath, nextVersion);
        updatedFiles.push(path.relative(root, skillPath));
      }
    }

    const readmePath = path.join(root, dir, 'README.md');
    const readmeChanged = updateReadmeVersions(
      readmePath,
      manifest.id,
      oldVersion === nextVersion ? oldAccountVersion : oldVersion,
      nextVersion,
    );
    if (readmeChanged) updatedFiles.push(`${dir}/README.md`);

    const subAgentsPath = path.join(root, dir, 'AGENTS.md');
    if (dir !== ACCOUNT_PACK_DIR && fs.existsSync(subAgentsPath)) {
      const prevDepVersion = oldVersion === nextVersion ? oldAccountVersion : oldVersion;
      if (prevDepVersion !== nextVersion) {
        const content = fs.readFileSync(subAgentsPath, 'utf8');
        const updated = content.replace(
          new RegExp(`(${escapeRegExp(ACCOUNT_PACK_ID)} \\^)${escapeRegExp(prevDepVersion)}`, 'g'),
          `$1${nextVersion}`,
        );
        if (updated !== content) {
          fs.writeFileSync(subAgentsPath, updated);
          updatedFiles.push(`${dir}/AGENTS.md`);
        }
      }
    }
  }

  // Also keep root AGENTS.md dependency range aligned.
  const rootAgents = path.join(root, 'AGENTS.md');
  if (fs.existsSync(rootAgents) && oldAccountVersion !== nextVersion) {
    const content = fs.readFileSync(rootAgents, 'utf8');
    const updated = content.replace(
      new RegExp(`(${escapeRegExp(ACCOUNT_PACK_ID)} \\^)${escapeRegExp(oldAccountVersion)}`, 'g'),
      `$1${nextVersion}`,
    );
    if (updated !== content) {
      fs.writeFileSync(rootAgents, updated);
      updatedFiles.push('AGENTS.md');
    }
  }

  console.log(`已同步所有子包版本至 ${nextVersion}（更新 ${updatedFiles.length} 个文件）：`);
  for (const file of updatedFiles) console.log(`  - ${file}`);
}

function validateScopeCatalogue(targets) {
  const accountPath = path.join(root, ACCOUNT_PACK_DIR, 'manifest.json');
  if (!fs.existsSync(accountPath)) throw new Error(`缺少账号包 manifest：${ACCOUNT_PACK_DIR}/manifest.json`);
  const accountManifest = readManifest(ACCOUNT_PACK_DIR);
  const catalogue = new Set((accountManifest.oauth2_providers?.[0]?.scopes ?? []).map((item) => item.id));
  const productTargets = targets.filter((dir) => dir !== ACCOUNT_PACK_DIR);
  for (const dir of productTargets) {
    const manifest = readManifest(dir);
    const scopes = new Set([
      ...(manifest.external_accounts?.[0]?.scopes ?? []),
      ...(manifest.mcp?.[0]?.auth?.scopes ?? []),
    ]);
    for (const scope of scopes) {
      if (!catalogue.has(scope)) {
        throw new Error(`${dir} 使用的 scope 未在 ${ACCOUNT_PACK_DIR} 目录中登记：${scope}`);
      }
    }
  }
  if (productTargets.length > 0) {
    console.log(`跨包校验通过：${productTargets.length} 个产品包声明的 scope 均已在 ${ACCOUNT_PACK_ID} 目录登记`);
  }
}

function runPackCommand(dir, cmd, effectiveVersion = '') {
  const packDir = path.join(root, dir);
  if (!fs.existsSync(packDir)) throw new Error(`子包目录不存在：${dir}`);
  console.log(`\n==> [${dir}] ${cmd}`);
  const env = { ...process.env };
  if (effectiveVersion) env.CAP_VERSION = effectiveVersion;
  const result = spawnSync(process.execPath, ['scripts/project.mjs', cmd], {
    cwd: packDir,
    env,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`[${dir}] ${cmd} 失败（退出码 ${result.status ?? result.signal}）`);
  }
}

try {
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('需要 Node.js >= 22');
  const skipTests = assertSkipTests();
  const targets = resolveTargets();
  switch (command) {
    case 'help':
      console.log(HELP);
      break;
    case 'doctor': {
      const rootVersion = readRootVersion();
      const expected = versionArg ? assertSemver(versionArg) : rootVersion;
      if (versionArg && versionArg !== rootVersion) {
        console.warn(`警告：传入的 VERSION=${versionArg} 与根目录 ${VERSION_FILE}=${rootVersion} 不一致`);
      }
      for (const dir of targets) runPackCommand(dir, 'doctor', expected);
      validateVersions(expected, targets);
      break;
    }
    case 'install':
      if (skipTests) console.log('提示：SKIP_TESTS=true 已接收；纯声明能力包无依赖安装测试。');
      for (const dir of targets) runPackCommand(dir, 'install');
      break;
    case 'clean':
      for (const dir of targets) runPackCommand(dir, 'clean');
      break;
    case 'format':
      for (const dir of targets) runPackCommand(dir, 'format');
      break;
    case 'test':
      if (skipTests) console.log('提示：显式 make test 不受 SKIP_TESTS=true 影响。');
      for (const dir of targets) runPackCommand(dir, 'test');
      break;
    case 'lint': {
      const rootVersion = readRootVersion();
      const expected = versionArg ? assertSemver(versionArg) : rootVersion;
      for (const dir of targets) runPackCommand(dir, 'lint', expected);
      validateScopeCatalogue(targets);
      validateVersions(expected, targets);
      break;
    }
    case 'build': {
      if (skipTests) console.log('提示：SKIP_TESTS=true 已接收；纯声明能力包构建阶段不包含测试。');
      const rootVersion = readRootVersion();
      const effectiveVersion = versionArg ? assertSemver(versionArg) : rootVersion;
      const hasClientId = Boolean((process.env.TRON_GOOGLE_OAUTH_CLIENT_ID ?? '').trim());
      const allowPlaceholder = (process.env.ALLOW_PLACEHOLDER_CLIENT_ID ?? '').trim() === '1';
      for (const dir of targets) {
        if (dir === ACCOUNT_PACK_DIR && !selected && !hasClientId && !allowPlaceholder) {
          console.log(`\n==> [${dir}] 跳过构建（未设置 TRON_GOOGLE_OAUTH_CLIENT_ID 且未设置 ALLOW_PLACEHOLDER_CLIENT_ID=1；单独构建请执行 make build PACK=${ACCOUNT_PACK_DIR}）`);
          continue;
        }
        runPackCommand(dir, 'build', effectiveVersion);
      }
      break;
    }
    case 'sync-version': {
      if (selected) throw new Error('sync-version 作用于全部子包，不支持 PACK 筛选');
      const nextVersion = versionArg ? assertSemver(versionArg) : readRootVersion();
      syncVersions(nextVersion);
      validateVersions(nextVersion, ALL_PACK_DIRS);
      break;
    }
    case 'bump-version': {
      if (selected) throw new Error('bump-version 作用于全部子包，不支持 PACK 筛选');
      const current = readRootVersion();
      const nextVersion = versionArg ? assertSemver(versionArg) : bumpSemver(current, bumpType);
      console.log(`版本递增：${current} -> ${nextVersion}（${versionArg ? '指定 VERSION' : bumpType}）`);
      syncVersions(nextVersion);
      validateVersions(nextVersion, ALL_PACK_DIRS);
      break;
    }
    case 'dev':
      throw new Error('纯声明能力包集合没有常驻开发服务，请构建后导入 Tron 调试');
    case 'deploy':
      throw new Error('尚未配置发布仓库，请通过 Tron 能力中心或 GitHub Release 发布各子包 output/ 下的 ZIP');
    default:
      throw new Error('未知命令，请执行 make help');
  }
} catch (error) {
  console.error(`错误：${error.message}`);
  process.exitCode = 1;
}
