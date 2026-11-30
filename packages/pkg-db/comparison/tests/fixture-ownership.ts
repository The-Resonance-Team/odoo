/** Test-only guard: never remove a container that this run did not create. */

export const RUN_LABEL_KEY = 'odoo.comparison.run';

export function verifyFixtureOwnership(
  containerId: string,
  runLabel: string,
  inspectOutput: string,
): void {
  if (!/^[0-9a-f]{64}$/.test(containerId)) {
    throw new Error('fixture id is not a full container id');
  }
  if (!runLabel || runLabel.length < 16) {
    throw new Error('fixture run label is missing');
  }
  const [actualId, actualLabel] = inspectOutput.trim().split('|');
  if (!actualLabel) {
    throw new Error('fixture run label is missing');
  }
  if (actualId !== containerId || actualLabel !== runLabel) {
    throw new Error('fixture ownership mismatch');
  }
}
