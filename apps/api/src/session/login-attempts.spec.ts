import { describe, expect, test } from 'bun:test';
import { LoginAttempts } from './login-attempts';

function withClock() {
  let clock = 1_000_000;
  const attempts = new LoginAttempts();
  attempts.now = () => clock;
  return { attempts, tick: (ms: number) => (clock += ms) };
}

describe('LoginAttempts', () => {
  test('allows a login with no failures', () => {
    const { attempts } = withClock();
    expect(() => attempts.assertAllowed('admin')).not.toThrow();
  });

  test('each failure doubles the lock, up to a minute', () => {
    const { attempts, tick } = withClock();
    const delays: number[] = [];
    for (let failure = 1; failure <= 8; failure++) {
      attempts.fail('admin');
      let waited = 0;
      while (true) {
        try {
          attempts.assertAllowed('admin');
          break;
        } catch {
          tick(250);
          waited += 250;
        }
        if (waited > 61_000) throw new Error('lock longer than the cap');
      }
      delays.push(waited);
      tick(1); // past the lock, failures keep counting
    }
    expect(delays.slice(0, 5)).toEqual([1_000, 2_000, 4_000, 8_000, 16_000]);
    expect(delays.at(-1)).toBe(60_000);
  });

  test('a valid password clears the record', () => {
    const { attempts, tick } = withClock();
    attempts.fail('admin');
    tick(1_000);
    attempts.succeed('admin');
    expect(() => attempts.assertAllowed('admin')).not.toThrow();
  });

  test('the login is matched without case or surrounding space', () => {
    const { attempts, tick } = withClock();
    attempts.fail(' Admin ');
    tick(500);
    expect(() => attempts.assertAllowed('admin')).toThrow();
  });

  test("another account is not locked by one account's failures", () => {
    const { attempts } = withClock();
    attempts.fail('admin');
    expect(() => attempts.assertAllowed('ada')).not.toThrow();
  });

  test('a locked login answers a 429 with the remaining seconds', () => {
    const { attempts, tick } = withClock();
    attempts.fail('admin');
    tick(250);
    try {
      attempts.assertAllowed('admin');
      throw new Error('expected a lock');
    } catch (error) {
      expect(error).toMatchObject({ status: 429 });
      expect((error as Error).message).toContain('retry in 1s');
    }
  });
});
