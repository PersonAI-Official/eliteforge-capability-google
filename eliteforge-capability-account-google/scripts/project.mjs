// Unified entry: `node scripts/project.mjs <command>` (driven by the Makefile).
import fs from 'node:fs';
import path from 'node:path';
import { ALLOW_PLACEHOLDER_ENV, build, checkProject, run, validateManifest } from './build.mjs';

const HELP = `make help/doctor/install/clean/format/lint/test/build/dev/deploy
doctor   检查 Node.js 与 manifest.json 静态约束；install 本包无外部依赖，直接跳过；
lint     脚本语法检查与 manifest 静态校验；build 注入环境变量并打包 ZIP 到 output/；
format   本包未配置代码格式化工具；clean 清理 output/。dev/deploy 明确报错。
VERSION 留空或与 manifest.json 相同。`;
const root = process.cwd();
const command = process.argv[2];
const version = process.env.CAP_VERSION ?? '';
try {
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('需要 Node.js >= 22');
  switch (command) {
    case 'help': console.log(HELP); break;
    case 'doctor':
      validateManifest(JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')), { root });
      run('node', ['--version'], root);
      for (const script of ['archive.mjs', 'build.mjs', 'project.mjs']) run('node', ['--check', `scripts/${script}`], root);
      console.log('检查：Node.js 可用，manifest.json 静态校验通过（Rust 与 Framework 不是本包的构建依赖）');
      break;
    case 'install': console.log('跳过：声明型能力包没有外部依赖，无需安装'); break;
    case 'clean': fs.rmSync(path.join(root, 'output'), { recursive: true, force: true }); break;
    case 'format': console.log('跳过：本包未配置代码格式化工具；lint 执行脚本语法检查'); break;
    case 'lint':
      for (const script of ['archive.mjs', 'build.mjs', 'project.mjs']) run('node', ['--check', `scripts/${script}`], root);
      checkProject(root);
      console.log('能力包静态校验通过');
      break;
    case 'test': console.log('跳过：本仓库不包含测试代码，验证依赖 make lint、make build 与 Tron 导入'); break;
    case 'build': {
      const { destination, injected, clientSecret } = build(root, { version });
      if (injected) console.log('检查：clientId 已从环境变量 TRON_GOOGLE_OAUTH_CLIENT_ID 注入');
      else console.warn(`警告：${ALLOW_PLACEHOLDER_ENV}=1 已设置，clientId 为占位符 REPLACE_ME_GOOGLE_OAUTH_CLIENT_ID；该包仅可用于本地协议冒烟，不要导入宿主或对外发布`);
      if (clientSecret) console.log('检查：clientSecret 已从环境变量 TRON_GOOGLE_OAUTH_CLIENT_SECRET 注入');
      else console.warn('警告：未设置 TRON_GOOGLE_OAUTH_CLIENT_SECRET，已省略 clientSecret；Google Workspace MCP 使用的 AI Agent OAuth 客户端在 token 端点换票/刷新时仍要求 client_secret，缺少会得到 invalid_client');
      console.log(`已生成 ${destination}`);
      break;
    }
    case 'dev': throw new Error('声明型能力包没有常驻开发服务，请构建后导入 Tron 调试');
    case 'deploy': throw new Error('尚未配置发布仓库，请通过 Tron 能力中心发布 output/ 下的 ZIP');
    default: throw new Error('未知命令，请执行 make help');
  }
} catch (error) { console.error(`错误：${error.message}`); process.exitCode = 1; }
