import {
  IsDateString,
  IsEnum,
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
import { SchemeStatus } from '@prisma/client';

export class CreateSchemeDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  title: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsInt()
  @Type(() => Number)
  @IsNotEmpty()
  municipalityId: number;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  wardId?: number;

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
  @Min(0.01)
  @Max(100.0)
  subsidyPercentage: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Type(() => Number)
  @IsPositive()
  maxAmount: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  standardPrice?: number;

  @IsInt()
  @Type(() => Number)
  @IsPositive()
  totalQuota: number;

  @IsInt()
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  perFarmerLimit?: number = 1;

  @IsString()
  @IsNotEmpty()
  fiscalYear: string;

  @IsDateString()
  @IsNotEmpty()
  deadline: string;

  @IsEnum(SchemeStatus)
  @IsOptional()
  status?: SchemeStatus = SchemeStatus.ACTIVE;
}
