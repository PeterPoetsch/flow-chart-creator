import { Module, type DynamicModule } from '@nestjs/common';
import { DrawingsModule } from '../drawings/drawings.module.js';
import { AdminDrawingsController, AdminUsersController } from './admin.controller.js';

@Module({})
export class AdminModule {
  static register(drawings: DynamicModule): DynamicModule {
    return { module: AdminModule, imports: [drawings], controllers: [AdminDrawingsController, AdminUsersController] };
  }
}
