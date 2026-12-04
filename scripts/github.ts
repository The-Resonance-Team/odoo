export type CheckRow = { name: string; state: string };

export type RawCheck = { name: string; status: string; conclusion: string | null };

export type RawStatus = { context: string; state: string; updatedAt: string };

export interface GitHubClient {
  pullRequestHead(pull: number): Promise<string>;
  checkRuns(ref: string): Promise<RawCheck[]>;
  commitStatuses(ref: string): Promise<RawStatus[]>;
  issueLabels(issue: number): Promise<string[]>;
  blockedBy(issue: number): Promise<number[]>;
}

const IGNORED_CHECK = 'Devin Review';

export function isPullRequestGreen(rows: readonly CheckRow[]): boolean {
  const considered = rows.filter((row) => row.name !== IGNORED_CHECK);
  return (
    considered.length > 0 &&
    considered.every((row) => row.state === 'pass' || row.state === 'skipping')
  );
}

export function rowsFromGitHub(
  runs: readonly RawCheck[],
  statuses: readonly RawStatus[],
): CheckRow[] {
  const rows = runs.map((run) => ({ name: run.name, state: checkState(run) }));
  const latest = new Map<string, RawStatus>();
  for (const status of statuses) {
    const current = latest.get(status.context);
    if (!current || status.updatedAt >= current.updatedAt) latest.set(status.context, status);
  }
  for (const status of latest.values()) {
    rows.push({ name: status.context, state: statusState(status.state) });
  }
  return rows;
}

function checkState(run: RawCheck): string {
  if (run.status !== 'completed') return 'pending';
  if (run.conclusion === 'success') return 'pass';
  if (run.conclusion === 'skipped' || run.conclusion === 'neutral') return 'skipping';
  return run.conclusion ?? 'pending';
}

function statusState(state: string): string {
  if (state === 'success') return 'pass';
  if (state === 'pending') return 'pending';
  return state;
}

export async function pullRequestChecks(client: GitHubClient, pull = 0): Promise<boolean> {
  const ref = await client.pullRequestHead(pull);
  const rows = rowsFromGitHub(await client.checkRuns(ref), await client.commitStatuses(ref));
  return isPullRequestGreen(rows);
}

function requireToken(): string {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GH_TOKEN or GITHUB_TOKEN is required');
  return token;
}

function repository(): { owner: string; repo: string } {
  const value = process.env.DRIVER_REPO ?? 'The-Resonance-Team/odoo';
  const [owner, name] = value.split('/');
  if (!owner || !name || value.split('/').length !== 2) {
    throw new Error('DRIVER_REPO must be owner/name');
  }
  return { owner, repo: name };
}

async function main(argv: readonly string[]): Promise<number> {
  const { Octokit } = await import('@octokit/rest');
  const { githubFromOctokit } = await import('./github-client');
  const { owner, repo } = repository();
  const client = githubFromOctokit(new Octokit({ auth: requireToken() }), owner, repo);
  const [command, raw] = argv;
  const number = Number(raw);
  if (!Number.isInteger(number) || number < 1) {
    throw new Error('a pull request or issue number is required');
  }
  if (command === 'green') return (await pullRequestChecks(client, number)) ? 0 : 2;
  if (command === 'labels') {
    for (const label of await client.issueLabels(number)) process.stdout.write(`${label}\n`);
    return 0;
  }
  if (command === 'blockers') {
    for (const blocker of await client.blockedBy(number)) process.stdout.write(`${blocker}\n`);
    return 0;
  }
  throw new Error('unknown github command');
}

if (import.meta.main) {
  main(process.argv.slice(2))
    .then((status) => process.exit(status))
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'GitHub request failed';
      process.stderr.write(`${message}\n`);
      process.exit(1);
    });
}
