import { ValidationPipe, type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import type { ActorRequest } from './auth/guards.js';
import { basicAuth, type BasicAuthOptions } from './common/basic-auth.js';
import { HttpExceptionFilter } from './common/http-exception.filter.js';

export interface SetupOptions {
  /** Allowed CORS origin (the Vite dev server). Omit to disable CORS. */
  corsOrigin?: string;
  /** Built frontend to serve from `/` (and `/admin/`), if present. */
  staticDir?: string;
  /** Credentials for the admin area under `/admin`. Without them the admin area is off. */
  admin?: BasicAuthOptions;
  /** Number of reverse proxies in front of the app (Nginx, hosting panel). */
  trustProxy?: number;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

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

  // Browsers send cookies and Basic Auth credentials along with cross-site form posts.
  // Refuse state-changing requests that a browser marks as coming from another site.
  express.use((req: Request, res: Response, next: NextFunction) => {
    if (!SAFE_METHODS.has(req.method) && req.headers['sec-fetch-site'] === 'cross-site') {
      res.status(403).json({ statusCode: 403, message: 'Cross-site request refused', error: 'Forbidden' });
      return;
    }
    next();
  });

  // Admin area: the UI at /admin/ and the API at /admin/api, behind HTTP Basic Auth.
  const adminAuth = options.admin ? basicAuth({ ...options.admin, realm: 'FlowSketch Admin' }) : null;
  express.use('/admin', (req: Request, res: Response, next: NextFunction) => {
    if (!adminAuth) {
      res.status(404).json({
        statusCode: 404,
        message: 'The admin area is off. Set ADMIN_USER and ADMIN_PASSWORD to turn it on.',
        error: 'Not Found',
      });
      return;
    }
    adminAuth(req, res, () => {
      (req as ActorRequest).isAdmin = true;
      next();
    });
  });

  const indexHtml = options.staticDir ? path.resolve(options.staticDir, 'index.html') : null;
  express.use('/admin', (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    if (req.originalUrl === '/admin') return res.redirect(301, '/admin/');
    if (req.path === '/' && indexHtml && existsSync(indexHtml)) {
      res.setHeader('Cache-Control', 'no-store');
      return res.sendFile(indexHtml);
    }
    next();
  });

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
    express.useStaticAssets(options.staticDir, { index: 'index.html' });
  }
}
