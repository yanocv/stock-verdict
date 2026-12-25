// PostToolUse hook (Write | Edit): lints the file Claude just changed with the
// project's ESLint config. Errors go back to Claude (exit 2) so it fixes them
// in the same turn; warnings and non-code files pass silently.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
let file = '';
try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  file = input.tool_input?.file_path ?? input.tool_response?.filePath ?? '';
} catch {
  process.exit(0);
}
const rel = path.relative(root, file);
if (!file || rel.startsWith('..') || path.isAbsolute(rel) || !/\.(ts|tsx|js|mjs)$/.test(file) || !existsSync(file)) {
  process.exit(0);
}
const eslint = path.join(root, 'node_modules', 'eslint', 'bin', 'eslint.js');
if (!existsSync(eslint)) {
  process.exit(0);
}
const run = spawnSync(process.execPath, [eslint, '--quiet', '--no-warn-ignored', rel], { cwd: root, encoding: 'utf8' });
if (run.status === 1) {
  process.stderr.write(`ESLint errors in ${rel}:\n${run.stdout}`);
  process.exit(2);
}
process.exit(0);
