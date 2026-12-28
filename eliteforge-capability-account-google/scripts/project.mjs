// Unified entry: `node scripts/project.mjs <command>` (driven by the Makefile).
import fs from 'node:fs';
import path from 'node:path';
import { build, checkProject, run, validateManifest } from './build.mjs';

const HELP = `make help/doctor/install/clean/format/lint/test/build/dev/deploy
doctor   检查 Node.js 与 manifest.json 静态约束（含 skills 目录）；install 本包无外部依赖，直接跳过；
lint     脚本语法检查与 manifest 静态校验（拒绝嵌入 clientId/clientSecret）；
build    打包含 Google Workspace 配置技能的密钥无关 ZIP 到 output/；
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
      console.log('检查：Node.js 可用，manifest.json 与 skills 目录静态校验通过（无密钥声明包，Rust 与 Framework 不是本包的构建依赖）');
      break;
    case 'install': console.log('跳过：声明型能力包没有外部依赖，无需安装'); break;
    case 'clean': fs.rmSync(path.join(root, 'output'), { recursive: true, force: true }); break;
    case 'format': console.log('跳过：本包未配置代码格式化工具；lint 执行脚本语法检查'); break;
    case 'lint':
      for (const script of ['archive.mjs', 'build.mjs', 'project.mjs']) run('node', ['--check', `scripts/${script}`], root);
      checkProject(root);
      console.log('能力包静态校验通过（配置技能已打包；无 clientId / clientSecret，凭据由宿主 Tron 管理）');
      break;
    case 'test': console.log('跳过：本仓库不包含测试代码，验证依赖 make lint、make build 与 Tron 导入'); break;
    case 'build': {
      const { destination, fileCount, bytes } = build(root, { version });
      console.log(`已生成 ${destination}（${fileCount} 个文件，${bytes} 字节；含配置技能，无密钥、无原生二进制）`);
      break;
    }
    case 'dev': throw new Error('声明型能力包没有常驻开发服务，请构建后导入 Tron 调试');
    case 'deploy': throw new Error('尚未配置发布仓库，请通过 Tron 能力中心发布 output/ 下的 ZIP');
    default: throw new Error('未知命令，请执行 make help');
  }
} catch (error) { console.error(`错误：${error.message}`); process.exitCode = 1; }
