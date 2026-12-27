import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateSchemeDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @IsOptional()
  title?: string;

  @IsString()
  @IsNotEmpty()
  @IsOptional()
  description?: string;

  @IsDateString()
  @IsOptional()
  deadline?: string;

  @IsInt()
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  perFarmerLimit?: number;

  @IsInt()
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  totalQuota?: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Type(() => Number)
  @Min(0.01)
  @Max(100.0)
  @IsOptional()
  subsidyPercentage?: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  maxAmount?: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  standardPrice?: number | null;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  wardId?: number | null;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  categoryId?: number;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  unitId?: number;
}
