import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @Length(3, 150)
  title: string;

  @IsString()
  @IsNotEmpty()
  @Length(10, 5000)
  description: string;

  @IsInt()
  @Type(() => Number)
  @IsNotEmpty()
  categoryId: number;

  @IsInt()
  @Type(() => Number)
  @IsNotEmpty()
  unitId: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Type(() => Number)
  @IsPositive()
  price: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Type(() => Number)
  @IsOptional()
  @Min(0)
  @Max(100)
  discountPercent?: number = 0.0;

  @IsInt()
  @Type(() => Number)
  @Min(0)
  stockQuantity: number = 0;
}
