import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { ProductsService } from './products.service';
import { QueryAdminProductsDto } from './dto/query-admin-products.dto';
import { FlagProductDto } from './dto/flag-product.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('products')
  async adminFindAll(@Query() query: QueryAdminProductsDto) {
    return this.productsService.adminFindAll(query);
  }

  @Patch('products/:id/flag')
  async adminFlagProduct(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: FlagProductDto,
  ) {
    return this.productsService.adminFlagProduct(user.id, id, dto);
  }

  @Patch('products/:id/unflag')
  async adminUnflagProduct(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.productsService.adminUnflagProduct(user.id, id);
  }

  @Delete('products/:id')
  async adminRemoveProduct(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.productsService.adminRemoveProduct(user.id, id);
  }

  @Delete('vendors/:vendorUserId/flagged-products')
  async adminRemoveVendorFlaggedProducts(
    @CurrentUser() user: CurrentUserPayload,
    @Param('vendorUserId', ParseIntPipe) vendorUserId: number,
  ) {
    return this.productsService.adminRemoveVendorFlaggedProducts(
      user.id,
      vendorUserId,
    );
  }
}
