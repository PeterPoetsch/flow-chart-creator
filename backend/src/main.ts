import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

const here = path.dirname(fileURLToPath(import.meta.url)); // backend/dist
const repoRoot = path.resolve(here, '..', '..');

async function bootstrap(): Promise<void> {
  const host = process.env.HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  const dataDir = path.resolve(process.env.DATA_DIR ?? path.join(repoRoot, 'data'));
  const staticDir = path.resolve(process.env.STATIC_DIR ?? path.join(repoRoot, 'frontend', 'dist'));
  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

  const app = await NestFactory.create<NestExpressApplication>(AppModule.register({ dataDir }), {
    bodyParser: false,
  });
  configureApp(app, { corsOrigin, staticDir });
  app.enableShutdownHooks();
  await app.listen(port, host);

  const logger = new Logger('FlowSketch');
  logger.log(`API listening on http://${host}:${port}/api`);
  logger.log(`Data directory: ${dataDir}`);
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
