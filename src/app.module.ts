import { Module } from '@nestjs/common';
import { CommonModule } from './common/common.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { VendorsModule } from './vendors/vendors.module';
import { ProductsModule } from './products/products.module';
import { SubsidiesModule } from './subsidies/subsidies.module';
import { GeoModule } from './geo/geo.module';
import { OfficersModule } from './officers/officers.module';
import { CategoriesModule } from './categories/categories.module';

@Module({
  imports: [
    CommonModule,
    NotificationsModule,
    AuthModule,
    UsersModule,
    VendorsModule,
    ProductsModule,
    SubsidiesModule,
    GeoModule,
    OfficersModule,
    CategoriesModule,
  ],
})
export class AppModule {}
