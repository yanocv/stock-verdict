import 'server-only';
import { execFileSync } from 'node:child_process';

type Git = (args: string[]) => string;

const runGit: Git = (args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5_000 }).trim();

/**
 * The code a verdict was made with, as saved with each engine version
 * (`engine_versions.app_version`, CALCULATIONS §8): the commit Vercel built
 * (`VERCEL_GIT_COMMIT_SHA`), else the local checkout's commit, with "+changes"
 * when tracked files differ from it; null when neither can be read.
 */
export function readAppVersion(env: Readonly<Record<string, string | undefined>> = process.env, git: Git = runGit): string | null {
  const built = env.VERCEL_GIT_COMMIT_SHA?.trim();
  if (built) {
    return built.slice(0, 12);
  }
  try {
    const commit = git(['rev-parse', '--short=12', 'HEAD']);
    if (!commit) {
      return null;
    }
    return git(['status', '--porcelain', '--untracked-files=no']) ? `${commit}+changes` : commit;
  } catch {
    return null;
  }
}

let cached: string | null | undefined;

/** `readAppVersion`, read once per process */
export function appVersion(): string | null {
  if (cached === undefined) {
    cached = readAppVersion();
  }
  return cached;
}
