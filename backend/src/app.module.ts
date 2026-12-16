import { Module, type DynamicModule } from '@nestjs/common';
import { DrawingsModule } from './drawings/drawings.module.js';

export interface AppOptions {
  /** Directory holding `index.json` and `drawings/`. */
  dataDir: string;
}

@Module({})
export class AppModule {
  static register(options: AppOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [DrawingsModule.register({ dataDir: options.dataDir })],
    };
  }
}
