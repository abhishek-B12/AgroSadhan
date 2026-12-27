import { IsBoolean, IsInt, IsOptional, IsPositive, IsString, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class QueryProductsDto {
  @IsString()
  @IsOptional()
  search?: string;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  categoryId?: number;

  @IsString()
  @IsOptional()
  categorySlug?: string;

  @IsPositive()
  @Type(() => Number)
  @IsOptional()
  minPrice?: number;

  @IsPositive()
  @Type(() => Number)
  @IsOptional()
  maxPrice?: number;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  wardId?: number;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  municipalityId?: number;

  @Transform(({ value }) => {
    if (value === true || value === 'true' || value === '1' || value === 1) {
      return true;
    }
    if (value === false || value === 'false' || value === '0' || value === 0) {
      return false;
    }
    return value;
  })
  @IsBoolean()
  @IsOptional()
  subsidyAvailable?: boolean;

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
