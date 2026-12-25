/** A typed, user-facing failure. `message` is safe to display; `details` stays structured. */
export class StudioError extends Error {
  constructor(code, message, { status = 400, details = undefined, cause = undefined } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'StudioError';
    this.code = code;
    this.status = status;
    if (details !== undefined) this.details = details;
  }
}

export function asError(error) {
  if (error instanceof Error) return error;
  return new Error(String(error));
}

export function publicError(error) {
  if (error instanceof StudioError) {
    return {
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    };
  }
  return {
    code: 'INTERNAL_ERROR',
    message: error instanceof Error ? error.message : String(error),
  };
}

export function requireCondition(condition, code, message, options) {
  if (!condition) throw new StudioError(code, message, options);
}
