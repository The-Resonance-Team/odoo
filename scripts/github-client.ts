import { Octokit } from '@octokit/rest';
import type { GitHubClient } from './github';

export function githubFromOctokit(octokit: Octokit, owner: string, repo: string): GitHubClient {
  return {
    async pullRequestHead(pull) {
      const response = await octokit.rest.pulls.get({ owner, repo, pull_number: pull });
      return response.data.head.sha;
    },
    async checkRuns(ref) {
      const runs = await octokit.paginate(octokit.rest.checks.listForRef, {
        owner,
        repo,
        ref,
        per_page: 100,
      });
      return runs.map((run) => ({
        name: run.name,
        status: run.status,
        conclusion: run.conclusion,
      }));
    },
    async commitStatuses(ref) {
      const statuses = await octokit.paginate(octokit.rest.repos.listCommitStatusesForRef, {
        owner,
        repo,
        ref,
        per_page: 100,
      });
      return statuses.map((status) => ({
        context: status.context,
        state: status.state,
        updatedAt: status.updated_at ?? status.created_at,
      }));
    },
    async issueLabels(issue) {
      const response = await octokit.rest.issues.get({ owner, repo, issue_number: issue });
      return response.data.labels.flatMap((label) => {
        if (typeof label === 'string') return [label];
        return label.name ? [label.name] : [];
      });
    },
    async blockedBy(issue) {
      const response = await octokit.request(
        'GET /repos/{owner}/{repo}/issues/{issue_number}/dependencies/blocked_by',
        { owner, repo, issue_number: issue },
      );
      const issues = response.data as Array<{ number: number }>;
      return issues.map((item) => item.number);
    },
  };
}
