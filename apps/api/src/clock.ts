/**
 * The current UTC day ('YYYY-MM-DD'). The only clock read of the tax services:
 * the pure policies take the day as an argument, so they stay clock-free.
 */
export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}
