/** Test-only parent authority: holds the grant and executes concrete operations. */

import { spawn } from 'node:child_process';
import { migrateAnalyticPlanBatch } from '@odoo/addon-analytic';
import type { FixtureGrant } from '@odoo/pkg-db/migration-fixture';
import type {
  MigrationBatch,
  MigrationItem,
  MigrationRequest,
  MigrationResult,
  MigrationSource,
} from '@odoo/pkg-db/migration';

/** Wire items carry source data only; bigint ids travel as decimal strings. */
export interface IpcWireItem {
  readonly model: string;
  readonly recordId: string;
  readonly sourcePlanName: string;
  readonly parentRef?: string;
  readonly expectedPlanId?: string;
  readonly unresolvedSourceValue?: string;
}

export interface IpcStep {
  readonly label: string;
  readonly source: MigrationSource;
  readonly batch: {
    readonly scope: string;
    readonly batchKey: string;
    readonly items: readonly IpcWireItem[];
  };
}

export interface IpcOutcome {
  readonly label: string;
  readonly ok: boolean;
  readonly error: string | null;
}

const CHILD = new URL('./ipc-child.ts', import.meta.url).pathname;

function toRequest(grant: FixtureGrant, step: IpcStep): MigrationRequest {
  const items: MigrationItem[] = step.batch.items.map((item) => ({
    model: item.model,
    recordId: item.recordId,
    sourcePlanName: item.sourcePlanName,
    parentRef: item.parentRef,
    expectedPlanId: item.expectedPlanId === undefined ? undefined : BigInt(item.expectedPlanId),
    unresolvedSourceValue: item.unresolvedSourceValue,
  }));
  const batch: MigrationBatch = {
    scope: step.batch.scope,
    batchKey: step.batch.batchKey,
    items,
  };
  return {
    source: step.source,
    target: {
      mode: 'disposable-fixture',
      database: grant.database,
      runLabel: grant.runLabel,
    },
    batch,
  };
}

/**
 * The child sends only source data over stdio. The parent builds the target
 * from its grant and is the sole database executor. `crashAfter` kills the
 * child after the parent commit but before the reply, with no sleeps.
 */
export function runChildWorker(
  grant: FixtureGrant | null,
  steps: readonly IpcStep[],
  crashAfter?: string,
): Promise<readonly IpcOutcome[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--no-env-file', CHILD], {
      env: {
        PATH: process.env.PATH ?? '',
        HOME: process.env.HOME ?? '',
        IPC_SCENARIO: JSON.stringify(steps),
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const outcomes: IpcOutcome[] = [];
    let buffer = '';
    let pending: Promise<void> = Promise.resolve();

    child.stdout.on('data', (chunk: Buffer) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line) continue;
        const message = JSON.parse(line) as {
          type: string;
          label?: string;
          step?: IpcStep;
          ok?: boolean;
          error?: string | null;
        };
        if (message.type === 'step' && message.label) {
          outcomes.push({
            label: message.label,
            ok: message.ok === true,
            error: message.error ?? null,
          });
        }
        if (message.type !== 'run' || !message.label || !message.step) continue;
        const step = message.step;
        const label = message.label;
        pending = pending.then(async () => {
          let reply: { type: string; ok: boolean; error?: string };
          try {
            if (!grant) throw new Error('fixture authority is gone');
            const result: MigrationResult = await migrateAnalyticPlanBatch(
              grant,
              toRequest(grant, step),
            );
            reply = {
              type: 'result',
              ok: true,
              error: JSON.stringify(result, (_key, value) =>
                typeof value === 'bigint' ? value.toString() : value,
              ),
            };
          } catch (error) {
            reply = { type: 'result', ok: false, error: String(error) };
          }
          if (label === crashAfter) {
            child.kill('SIGKILL');
            return;
          }
          child.stdin.write(`${JSON.stringify(reply)}\n`);
        });
      }
    });
    child.on('error', reject);
    child.on('close', (code, signal) => {
      void pending.then(() => {
        const completed = new Set(outcomes.map((outcome) => outcome.label));
        steps.forEach((step) => {
          if (completed.has(step.label)) return;
          outcomes.push({
            label: step.label,
            ok: false,
            error: `child exited without a successful reply (code=${String(code)}, signal=${String(signal)})`,
          });
        });
        resolve(outcomes);
      });
    });
  });
}
