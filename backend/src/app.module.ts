import { Module, type DynamicModule } from '@nestjs/common';
import { AdminModule } from './admin/admin.module.js';
import type { AuthOptions } from './auth/auth.config.js';
import { AuthModule } from './auth/auth.module.js';
import { DrawingsModule } from './drawings/drawings.module.js';

export interface AppOptions {
  /** Directory holding `index.json`, `drawings/` and `auth/`. */
  dataDir: string;
  /** Passkey settings (origin, relying party). Defaults suit local development. */
  auth?: AuthOptions;
}

@Module({})
export class AppModule {
  static register(options: AppOptions): DynamicModule {
    const drawings = DrawingsModule.register({ dataDir: options.dataDir });
    return {
      module: AppModule,
      imports: [AuthModule.register(options), drawings, AdminModule.register(drawings)],
    };
  }
}
