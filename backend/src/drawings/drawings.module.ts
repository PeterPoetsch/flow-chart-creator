import { Module, type DynamicModule } from '@nestjs/common';
import { DATA_DIR, DrawingStorageService } from './drawing-storage.service.js';
import { DrawingsController } from './drawings.controller.js';
import { DrawingsService } from './drawings.service.js';

@Module({})
export class DrawingsModule {
  static register(options: { dataDir: string }): DynamicModule {
    return {
      module: DrawingsModule,
      controllers: [DrawingsController],
      providers: [{ provide: DATA_DIR, useValue: options.dataDir }, DrawingStorageService, DrawingsService],
      exports: [DrawingsService],
    };
  }
}
