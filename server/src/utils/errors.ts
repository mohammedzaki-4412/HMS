export class HttpError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function throwIfSupabaseError(error: { message: string; code?: string } | null, context: string): void {
  if (error) {
    throw new HttpError(500, error.code || 'DATABASE_ERROR', `${context}: ${error.message}`);
  }
}
