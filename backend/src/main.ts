import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

const here = path.dirname(fileURLToPath(import.meta.url)); // backend/dist
const repoRoot = path.resolve(here, '..', '..');

// Settings may come from a `.env` file in the repository root (variables already set win).
const envFile = path.join(repoRoot, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

/** PORT is usually a number, but some hosting panels pass a socket path or named pipe. */
function parsePort(value: string | undefined): number | string {
  if (!value) return 3000;
  return /^\d+$/.test(value) ? Number(value) : value;
}

async function bootstrap(): Promise<void> {
  const host = process.env.HOST || '127.0.0.1';
  const port = parsePort(process.env.PORT);
  const dataDir = path.resolve(process.env.DATA_DIR ?? path.join(repoRoot, 'data'));
  const staticDir = path.resolve(process.env.STATIC_DIR ?? path.join(repoRoot, 'frontend', 'dist'));
  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  const authUser = process.env.BASIC_AUTH_USER;
  const authPassword = process.env.BASIC_AUTH_PASSWORD;
  const logger = new Logger('FlowSketch');
  if (Boolean(authUser) !== Boolean(authPassword)) {
    throw new Error('Set both BASIC_AUTH_USER and BASIC_AUTH_PASSWORD, or neither.');
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule.register({ dataDir }), {
    bodyParser: false,
  });
  configureApp(app, {
    corsOrigin,
    staticDir,
    basicAuth: authUser && authPassword ? { user: authUser, password: authPassword } : undefined,
    trustProxy: Number(process.env.TRUST_PROXY ?? 1),
  });
  app.enableShutdownHooks();
  if (typeof port === 'number') {
    await app.listen(port, host);
    logger.log(`Listening on http://${host}:${port}`);
  } else {
    await app.listen(port);
    logger.log(`Listening on ${port}`);
  }
  logger.log(`Data directory: ${dataDir}`);
  logger.log(authUser ? 'Password protection: on' : 'Password protection: OFF (set BASIC_AUTH_USER/PASSWORD)');
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
