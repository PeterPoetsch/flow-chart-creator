import type { NextFunction, Request, Response } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';

export interface BasicAuthOptions {
  user: string;
  password: string;
  realm?: string;
}

function digest(value: string): Buffer {
  // Hash first so both sides have equal length for timingSafeEqual.
  return createHash('sha256').update(value, 'utf8').digest();
}

/**
 * Protects the whole app (UI and API) with HTTP Basic Auth. FlowSketch v1 has no user
 * accounts, so this is the access control for public deployments. Browsers prompt once
 * and then send the credentials with every request, including the app's API calls.
 */
export function basicAuth({ user, password, realm = 'FlowSketch' }: BasicAuthOptions) {
  const expected = digest(`${user}:${password}`);
  return (req: Request, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization ?? '';
    const [scheme, encoded] = header.split(' ');
    if (scheme?.toLowerCase() === 'basic' && encoded) {
      const given = digest(Buffer.from(encoded, 'base64').toString('utf8'));
      if (timingSafeEqual(given, expected)) {
        next();
        return;
      }
    }
    res.setHeader('WWW-Authenticate', `Basic realm="${realm}", charset="UTF-8"`);
    res.status(401).json({ statusCode: 401, message: 'Authentication required', error: 'Unauthorized' });
  };
}
