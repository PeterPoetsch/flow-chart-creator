import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { DEFAULT_ORIGINS } from './auth/auth.config.js';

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
  const logger = new Logger('FlowSketch');

  // Admin area credentials (BASIC_AUTH_* are the names used before user accounts existed).
  const adminUser = process.env.ADMIN_USER || process.env.BASIC_AUTH_USER;
  const adminPassword = process.env.ADMIN_PASSWORD || process.env.BASIC_AUTH_PASSWORD;
  if (Boolean(adminUser) !== Boolean(adminPassword)) {
    throw new Error('Set both ADMIN_USER and ADMIN_PASSWORD, or neither.');
  }
  if (!process.env.ADMIN_USER && process.env.BASIC_AUTH_USER) {
    logger.warn('BASIC_AUTH_USER/PASSWORD now protect only the admin area: rename them to ADMIN_USER/ADMIN_PASSWORD.');
  }

  const origins = (process.env.APP_ORIGIN ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const auth = {
    origins,
    rpID: process.env.PASSKEY_RP_ID,
    sessionSecret: process.env.SESSION_SECRET,
    sessionTtlDays: process.env.SESSION_TTL_DAYS ? Number(process.env.SESSION_TTL_DAYS) : undefined,
    inviteTtlHours: process.env.INVITE_TTL_HOURS ? Number(process.env.INVITE_TTL_HOURS) : undefined,
  };

  const app = await NestFactory.create<NestExpressApplication>(AppModule.register({ dataDir, auth }), {
    bodyParser: false,
  });
  configureApp(app, {
    corsOrigin,
    staticDir,
    admin: adminUser && adminPassword ? { user: adminUser, password: adminPassword } : undefined,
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
  logger.log(`Passkey origin(s): ${(origins.length ? origins : DEFAULT_ORIGINS).join(', ')}`);
  logger.log(adminUser ? 'Admin area: /admin/ (password protected)' : 'Admin area: OFF (set ADMIN_USER/ADMIN_PASSWORD)');
  if (!origins.length && process.env.NODE_ENV === 'production') {
    logger.warn('APP_ORIGIN is not set: passkeys only work on localhost. Set it to your public URL.');
  }
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
