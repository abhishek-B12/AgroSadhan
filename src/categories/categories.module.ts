import { Module } from '@nestjs/common';
import {
  AdminCategoriesController,
  CategoriesController,
  UnitsController,
} from './categories.controller';
import { CategoriesService } from './categories.service';

@Module({
  controllers: [
    CategoriesController,
    UnitsController,
    AdminCategoriesController,
  ],
  providers: [CategoriesService],
  exports: [CategoriesService],
})
export class CategoriesModule {}
