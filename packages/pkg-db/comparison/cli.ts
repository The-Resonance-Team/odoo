/** CLI seam: explicit env targets, JSON report on stdout, optional text summary. */

import { compareSchemas } from './compare';
import { createCatalogSessionFactory, readCatalog } from './catalog';
import { describeTarget, redactSecrets, targetsFromEnv } from './config';

async function main(): Promise<void> {
  let secrets: ReadonlyArray<string> = [];
  try {
    const format = process.argv.includes('--format=text') ? 'text' : 'json';
    const targets = targetsFromEnv(process.env, {
      allowRemote: process.argv.includes('--allow-remote'),
      allowStableBaseline: process.argv.includes('--allow-stable-baseline'),
    });
    secrets = [targets.reference.password, targets.rewrite.password];
    console.error(
      `Comparing ${describeTarget(targets.reference).database} and ${describeTarget(targets.rewrite).database}`,
    );
    const factory = createCatalogSessionFactory({
      allowStableBaseline: process.argv.includes('--allow-stable-baseline'),
    });
    const reference = await readCatalog(factory, targets.reference);
    const rewrite = await readCatalog(factory, targets.rewrite);
    const report = compareSchemas({
      reference,
      rewrite,
      targets,
      capturedAt: new Date().toISOString(),
    });
    process.stdout.write(
      `${format === 'text' ? report.summary : JSON.stringify(report, null, 2)}\n`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Comparison failed: ${redactSecrets(message, secrets)}\n`);
    process.exitCode = 1;
  }
}

await main();
