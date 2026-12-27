import { IsIn, IsInt, IsOptional, IsPositive, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryAdminProductsDto {
  @IsOptional()
  @IsIn(['all', 'flagged', 'active'])
  status?: 'all' | 'flagged' | 'active' = 'all';

  @IsString()
  @IsOptional()
  search?: string;

  @IsInt()
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  vendorUserId?: number;

  @IsInt()
  @Type(() => Number)
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @IsInt()
  @Type(() => Number)
  @Min(1)
  @IsOptional()
  limit?: number = 12;
}
