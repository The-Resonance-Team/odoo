import { describe, expect, test } from 'bun:test';
import type { Octokit } from '@octokit/rest';
import { githubFromOctokit } from './github-client';
import {
  isPullRequestGreen,
  pullRequestChecks,
  rowsFromGitHub,
  type CheckRow,
  type GitHubClient,
} from './github';

function client(rows: CheckRow[], fail?: Error): GitHubClient {
  return {
    async pullRequestHead() {
      if (fail) throw fail;
      return 'abc';
    },
    async checkRuns() {
      return rows.map((row) => ({
        name: row.name,
        status: row.state === 'pending' ? 'in_progress' : 'completed',
        conclusion:
          row.state === 'pass' ? 'success' : row.state === 'skipping' ? 'skipped' : 'failure',
      }));
    },
    async commitStatuses() {
      return [];
    },
    async issueLabels() {
      return ['ready-for-agent'];
    },
    async blockedBy() {
      return [66];
    },
  };
}

describe('pull request green rule', () => {
  test('is green only when every check except Devin Review is pass or skipping', () => {
    const rows: CheckRow[] = [
      { name: 'ci', state: 'pass' },
      { name: 'Devin Review', state: 'failing' },
      { name: 'optional', state: 'skipping' },
    ];
    expect(isPullRequestGreen(rows)).toBe(true);
  });

  test('is not green when there are no checks', () => {
    expect(isPullRequestGreen([])).toBe(false);
    expect(isPullRequestGreen([{ name: 'Devin Review', state: 'pass' }])).toBe(false);
  });

  test('is not green while a check is pending', () => {
    expect(isPullRequestGreen([{ name: 'ci', state: 'pending' }])).toBe(false);
  });

  test('refuses when GitHub cannot be reached', async () => {
    await expect(pullRequestChecks(client([], new Error('Bad credentials')))).rejects.toThrow(
      /Bad credentials/,
    );
  });

  test('keeps the latest commit status for a context', () => {
    const rows = rowsFromGitHub(
      [],
      [
        { context: 'ci', state: 'failure', updatedAt: '2020-01-01T00:00:00Z' },
        { context: 'ci', state: 'success', updatedAt: '2020-01-02T00:00:00Z' },
      ],
    );
    expect(rows).toEqual([{ name: 'ci', state: 'pass' }]);
  });

  test('paginates check runs and ignores Devin Review', async () => {
    const calls: string[] = [];
    const octokit = {
      paginate: async (method: { name: string }, params: { per_page: number }) => {
        calls.push(`${method.name}:${params.per_page}`);
        if (method.name === 'listForRef') {
          return [
            { name: 'ci', status: 'completed', conclusion: 'success' },
            { name: 'Devin Review', status: 'completed', conclusion: 'failure' },
          ];
        }
        return [];
      },
      rest: {
        checks: { listForRef: { name: 'listForRef' } },
        repos: { listCommitStatusesForRef: { name: 'listCommitStatusesForRef' } },
        pulls: {
          get: async () => ({ data: { head: { sha: 'sha' } } }),
        },
      },
    };

    const green = await pullRequestChecks(
      githubFromOctokit(octokit as unknown as Octokit, 'The-Resonance-Team', 'odoo'),
      70,
    );

    expect(green).toBe(true);
    expect(calls).toEqual(['listForRef:100', 'listCommitStatusesForRef:100']);
  });
});
