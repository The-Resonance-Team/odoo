/** Static test-only child worker: narrow JSON-lines IPC, no database access. */

import { createInterface } from 'node:readline';

type Step = { label: string; source: unknown; batch: unknown };

const scenario: Step[] = JSON.parse(process.env.IPC_SCENARIO ?? '[]');
const reader = createInterface({ input: process.stdin });

function response(): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => {
    reader.once('line', (line) => resolve(JSON.parse(line)));
  });
}

// Sequential protocol, reduced so no await is nested in a loop body.
await scenario.reduce(async (previous, step) => {
  await previous;
  process.stdout.write(`${JSON.stringify({ type: 'run', label: step.label, step })}\n`);
  const reply = await response();
  process.stdout.write(
    `${JSON.stringify({
      type: 'step',
      label: step.label,
      ok: reply.ok,
      error: reply.error ?? null,
    })}\n`,
  );
}, Promise.resolve());

process.stdout.write(`${JSON.stringify({ type: 'done' })}\n`);
reader.close();
process.exit(0);
