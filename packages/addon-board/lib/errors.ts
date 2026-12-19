// Stable error surface shared by the board port modules.

export type BoardErrorCode = 'invalid-arch' | 'invalid-domain';

export class BoardError extends Error {
  readonly code: BoardErrorCode;

  constructor(code: BoardErrorCode, message: string) {
    super(message);
    this.name = 'BoardError';
    this.code = code;
  }
}
