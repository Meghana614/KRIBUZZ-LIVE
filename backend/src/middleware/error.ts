export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, message: string, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export function errorHandler(
  err: unknown,
  _req: import('express').Request,
  res: import('express').Response,
  _next: import('express').NextFunction,
): void {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  // Handle malformed JSON bodies from express.json()
  if (err && typeof err === 'object' && 'type' in err && (err as { type: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON payload.', code: 'INVALID_JSON' });
    return;
  }

  // Handle PostgreSQL unique violation gracefully
  if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505') {
    res.status(409).json({ error: 'Resource already exists.', code: 'CONFLICT' });
    return;
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', msg: 'Unhandled error', error: message }));
  res.status(500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : message,
    code: 'INTERNAL_ERROR',
  });
}

export function notFoundHandler(_req: import('express').Request, res: import('express').Response): void {
  res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
}
