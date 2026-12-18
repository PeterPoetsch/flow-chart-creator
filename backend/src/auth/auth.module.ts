import { Module, type DynamicModule } from '@nestjs/common';
import { DATA_DIR } from '../drawings/drawing-storage.service.js';
import { AUTH_CONFIG, resolveAuthConfig, type AuthOptions } from './auth.config.js';
import { AuthController } from './auth.controller.js';
import { AdminGuard, UserGuard } from './guards.js';
import { PasskeyService } from './passkey.service.js';
import { SessionService } from './session.service.js';
import { UsersService } from './users.service.js';

@Module({})
export class AuthModule {
  static register(options: { dataDir: string; auth?: AuthOptions }): DynamicModule {
    return {
      module: AuthModule,
      global: true,
      controllers: [AuthController],
      providers: [
        { provide: DATA_DIR, useValue: options.dataDir },
        { provide: AUTH_CONFIG, useValue: resolveAuthConfig(options.auth) },
        UsersService,
        SessionService,
        PasskeyService,
        UserGuard,
        AdminGuard,
      ],
      exports: [UsersService, SessionService, UserGuard, AdminGuard, AUTH_CONFIG],
    };
  }
}
