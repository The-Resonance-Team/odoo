import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

/** The first lock, doubled per failure, and the cap, in milliseconds. */
const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 60_000;
/** Entries kept before the expired ones are swept. */
const MAX_TRACKED = 10_000;

interface Attempt {
  failures: number;
  lockedUntil: number;
  lastFailure: number;
}

/**
 * Per-account failure backoff for the login route, Odoo's _assert_can_auth:
 * every wrong password locks the login for twice as long as the one before
 * (capped), so guessing costs more than one scrypt run while a typo costs a
 * second. Checked before the hash, since scrypt at ln=17 needs ~134 MiB per
 * attempt. Process-local, like Odoo's counter in the session: the global IP
 * throttle is the cross-instance limit.
 */
@Injectable()
export class LoginAttempts {
  /** Clock in epoch milliseconds; a test replaces it. */
  now: () => number = Date.now;

  private readonly attempts = new Map<string, Attempt>();

  /** Throws a 429 while the login is locked, before any password hash is computed. */
  assertAllowed(login: string): void {
    const entry = this.attempts.get(this.key(login));
    if (entry === undefined) return;
    const now = this.now();
    if (entry.lockedUntil <= now) return;
    const seconds = Math.ceil((entry.lockedUntil - now) / 1000);
    throw new HttpException(
      `Too many attempts, retry in ${seconds}s`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  /** Records a wrong password: locks the login for the next backoff. */
  fail(login: string): void {
    const key = this.key(login);
    const now = this.now();
    const entry = this.attempts.get(key) ?? { failures: 0, lockedUntil: 0, lastFailure: 0 };
    entry.failures += 1;
    entry.lastFailure = now;
    entry.lockedUntil = now + Math.min(BASE_DELAY_MS * 2 ** (entry.failures - 1), MAX_DELAY_MS);
    this.attempts.set(key, entry);
    this.sweep(now);
  }

  /** A valid password clears the account's record. */
  succeed(login: string): void {
    this.attempts.delete(this.key(login));
  }

  /** Logins differ by case or surrounding space only in the submitted form. */
  private key(login: string): string {
    return login.trim().toLowerCase();
  }

  private sweep(now: number): void {
    if (this.attempts.size <= MAX_TRACKED) return;
    for (const [key, entry] of this.attempts) {
      if (entry.lockedUntil <= now && now - entry.lastFailure > MAX_DELAY_MS) {
        this.attempts.delete(key);
      }
    }
  }
}
