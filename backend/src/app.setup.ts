import { ValidationPipe, type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import { HttpExceptionFilter } from './common/http-exception.filter.js';

export interface SetupOptions {
  /** Allowed CORS origin (the Vite dev server). Omit to disable CORS. */
  corsOrigin?: string;
  /** Built frontend to serve from `/`, if present. */
  staticDir?: string;
}

/** Shared HTTP configuration for `main.ts` and the e2e tests. */
export function configureApp(app: INestApplication, options: SetupOptions = {}): void {
  const express = app as NestExpressApplication;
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
    express.useStaticAssets(options.staticDir, { index: 'index.html' });
  }
}
