import { describe, it, expect } from 'vitest';
import { readAppVersion } from './appVersion';

const git = (answers: Record<string, string>) => (args: string[]) => {
  const answer = answers[args[0]!];
  if (answer === undefined) {
    throw new Error('not a git checkout');
  }
  return answer;
};

describe('readAppVersion', () => {
  it('takes the commit Vercel built, cut to 12 characters, without asking git', () => {
    expect(readAppVersion({ VERCEL_GIT_COMMIT_SHA: '5805bce0123456789abcdef' }, git({}))).toBe('5805bce01234');
  });

  it('else the local commit, marked when tracked files differ from it', () => {
    expect(readAppVersion({}, git({ 'rev-parse': '5805bce01234', status: '' }))).toBe('5805bce01234');
    expect(readAppVersion({}, git({ 'rev-parse': '5805bce01234', status: ' M src/lib/scoring/params.ts' }))).toBe('5805bce01234+changes');
  });

  it('is null without Vercel and without git', () => {
    expect(readAppVersion({}, git({}))).toBeNull();
    expect(readAppVersion({ VERCEL_GIT_COMMIT_SHA: '  ' }, git({ 'rev-parse': '' }))).toBeNull();
  });
});
