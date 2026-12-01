import { test } from 'bun:test';
import { runSecretUpgradeMatrix } from './secret-ciphertext-upgrade-runner';

test(
  'all secret migrations preserve ciphertext and NULL, reject plaintext atomically',
  { timeout: 300_000 },
  runSecretUpgradeMatrix,
);
