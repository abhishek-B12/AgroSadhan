import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, INestApplication } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from '../../src/app.module';
import { AllExceptionsFilter } from '../../src/common/filters/http-exception.filter';
import { AuthService } from '../../src/auth/auth.service';
import { UsersService } from '../../src/users/users.service';
import { DocumentsService } from '../../src/users/documents.service';
import { VendorsService } from '../../src/vendors/vendors.service';
import { ProductsService } from '../../src/products/products.service';
import { ProductImagesService } from '../../src/products/product-images.service';
import { ProductsController } from '../../src/products/products.controller';
import { CategoriesService } from '../../src/categories/categories.service';
import { SubsidiesService } from '../../src/subsidies/subsidies.service';
import { GeoService } from '../../src/geo/geo.service';
import { OfficersService } from '../../src/officers/officers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { NotificationsController } from '../../src/notifications/notifications.controller';
import { DemoOutboxService } from '../../src/notifications/demo-outbox.service';
import { PrismaService } from '../../src/common/prisma/prisma.service';

export interface VerifyContext {
  app: INestApplication;
  authService: AuthService;
  usersService: UsersService;
  documentsService: DocumentsService;
  vendorsService: VendorsService;
  productsService: ProductsService;
  productImagesService: ProductImagesService;
  productsController: ProductsController;
  categoriesService: CategoriesService;
  subsidiesService: SubsidiesService;
  geoService: GeoService;
  officersService: OfficersService;
  notificationsService: NotificationsService;
  notificationsController: NotificationsController;
  demoOutboxService: DemoOutboxService;
  prisma: PrismaService;
  requireUserIdByPhone: (phone: string) => Promise<number>;
  assert: (condition: boolean, message: string) => void;
  getCounts: () => { passed: number; failed: number };
  cleanup: () => Promise<void>;
  shared: Record<string, any>;
}

export async function createVerifyContext(): Promise<VerifyContext> {
  process.env.NODE_ENV = 'test';
  const app = await NestFactory.create(AppModule, { logger: false });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();

  const prisma = app.get(PrismaService);
  const notificationsService = app.get(NotificationsService);
  const smsLogPath = path.resolve(process.cwd(), 'logs', 'sms.log');
  const suiteSmsLogExisted = fs.existsSync(smsLogPath);
  const suitePrevSmsLog = suiteSmsLogExisted ? fs.readFileSync(smsLogPath, 'utf8') : '';
  const suiteMaxNotifAgg = await prisma.notification.aggregate({ _max: { id: true } });
  const suitePreMaxNotifId = suiteMaxNotifAgg._max.id ?? 0;

  let passed = 0;
  let failed = 0;

  return {
    app,
    authService: app.get(AuthService),
    usersService: app.get(UsersService),
    documentsService: app.get(DocumentsService),
    vendorsService: app.get(VendorsService),
    productsService: app.get(ProductsService),
    productImagesService: app.get(ProductImagesService),
    productsController: app.get(ProductsController),
    categoriesService: app.get(CategoriesService),
    subsidiesService: app.get(SubsidiesService),
    geoService: app.get(GeoService),
    officersService: app.get(OfficersService),
    notificationsService,
    notificationsController: app.get(NotificationsController),
    demoOutboxService: app.get(DemoOutboxService),
    prisma,
    shared: {},
    requireUserIdByPhone: async (phone: string) => {
      const found = await prisma.user.findUnique({ where: { phone }, select: { id: true } });
      if (!found) throw new Error(`Expected user for phone ${phone}`);
      return found.id;
    },
    assert: (condition: boolean, message: string) => {
      if (condition) {
        console.log(`  ✅ PASS: ${message}`);
        passed++;
      } else {
        console.error(`  ❌ FAIL: ${message}`);
        failed++;
      }
    },
    getCounts: () => ({ passed, failed }),
    cleanup: async () => {
      await notificationsService.flush();
      await prisma.notification.deleteMany({ where: { id: { gt: suitePreMaxNotifId } } });
      if (suiteSmsLogExisted) {
        fs.writeFileSync(smsLogPath, suitePrevSmsLog, 'utf8');
      } else if (fs.existsSync(smsLogPath)) {
        fs.unlinkSync(smsLogPath);
      }
      await app.close();
      await prisma.$disconnect();
    },
  };
}
