// 构建入口：把临时目录重定向到项目内，绕开 Windows 上 esbuild 无法删除
// %TEMP%\esbuild-* 导致的 "Access is denied"（安全软件锁定临时文件）。
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = join(root, '.tmp', 'build');
mkdirSync(tmp, { recursive: true });

const env = { ...process.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp };
const node = process.execPath;

function run(args) {
  const result = spawnSync(node, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run([join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '-b']);
run([join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build']);
