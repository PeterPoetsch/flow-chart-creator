import { ValidationPipe, type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { basicAuth, type BasicAuthOptions } from './common/basic-auth.js';
import { HttpExceptionFilter } from './common/http-exception.filter.js';

export interface SetupOptions {
  /** Allowed CORS origin (the Vite dev server). Omit to disable CORS. */
  corsOrigin?: string;
  /** Built frontend to serve from `/`, if present. */
  staticDir?: string;
  /** Password-protect the UI and API (recommended for any public deployment). */
  basicAuth?: BasicAuthOptions;
  /** Number of reverse proxies in front of the app (Nginx, hosting panel). */
  trustProxy?: number;
}

/** Shared HTTP configuration for `main.ts` and the e2e tests. */
export function configureApp(app: INestApplication, options: SetupOptions = {}): void {
  const express = app as NestExpressApplication;
  if (options.trustProxy) express.set('trust proxy', options.trustProxy);

  // Unauthenticated health check for uptime monitors and process managers.
  express.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET' && req.path === '/api/health') {
      res.json({ status: 'ok' });
      return;
    }
    next();
  });
  // The app bundle and large drawings shrink to about a third, which matters on mobile data.
  express.use(compression());
  if (options.basicAuth) express.use(basicAuth(options.basicAuth));

  express.setGlobalPrefix('api');
  express.useBodyParser('json', { limit: '5mb' });
  express.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidUnknownValues: true,
    }),
  );
  express.useGlobalFilters(new HttpExceptionFilter());
  if (options.corsOrigin) {
    express.enableCors({ origin: options.corsOrigin });
  }
  if (options.staticDir && existsSync(options.staticDir)) {
    express.useStaticAssets(options.staticDir, {
      index: 'index.html',
      setHeaders: (res, file) => {
        // Vite puts a content hash in these file names, so they never change.
        if (path.basename(path.dirname(file)) === 'assets') {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    });
  }
}
