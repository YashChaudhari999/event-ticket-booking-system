import crypto from 'node:crypto';
import type { RequestHandler } from 'express';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      correlationId?: string;
    }
  }
}

const HEADER_NAME = 'x-correlation-id';

/**
 * Propagates or generates an X-Correlation-Id header for request tracing and structured logs.
 */
export const correlationMiddleware: RequestHandler = (req, res, next) => {
  const incoming = req.headers[HEADER_NAME];
  const correlationId =
    typeof incoming === 'string' && incoming.trim().length > 0 && incoming.length <= 128
      ? incoming.trim()
      : crypto.randomUUID();

  req.correlationId = correlationId;
  res.setHeader(HEADER_NAME, correlationId);

  if (process.env.NODE_ENV !== 'test') {
    const start = Date.now();
    res.on('finish', () => {
      const durationMs = Date.now() - start;
      console.log(
        JSON.stringify({
          level: res.statusCode >= 500 ? 'error' : 'info',
          correlationId,
          method: req.method,
          path: req.originalUrl,
          status: res.statusCode,
          durationMs,
        })
      );
    });
  }

  next();
};
