import {
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateProductDto {
  @IsString()
  @IsOptional()
  @Length(3, 150)
  title?: string;

  @IsString()
  @IsOptional()
  @Length(10, 5000)
  description?: string;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  categoryId?: number;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  unitId?: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  price?: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Type(() => Number)
  @IsOptional()
  @Min(0)
  @Max(100)
  discountPercent?: number;

  @IsInt()
  @Type(() => Number)
  @Min(0)
  @IsOptional()
  stockQuantity?: number;
}
