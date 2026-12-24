// Shared error shapes for pure self-order decisions. Odoo raises UserError and
// ValidationError; the rewrite throws these classes with the same English message.

export class SelfOrderUserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserError';
  }
}

export class SelfOrderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
