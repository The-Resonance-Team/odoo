import type { ChallengeSession } from '../index';

/** A request.session stand-in with Python dict pop/set semantics. */
export class MapSession implements ChallengeSession {
  readonly values = new Map<string, string>();

  pop(key: string): string | null | undefined {
    const value = this.values.get(key);
    this.values.delete(key);
    return value;
  }

  set(key: string, value: string): void {
    this.values.set(key, value);
  }
}
