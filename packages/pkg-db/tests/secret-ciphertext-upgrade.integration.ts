import { test } from 'bun:test';
import { runSecretUpgradeMatrix } from './secret-ciphertext-upgrade-runner';

const replayUrl = process.env.SCHEMA_REPLAY_DATABASE_URL;
const secretTest = replayUrl ? test : test.skip;

secretTest(
  'all secret migrations preserve ciphertext and NULL, reject plaintext atomically',
  { timeout: 300_000 },
  runSecretUpgradeMatrix,
);
