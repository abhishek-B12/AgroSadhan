import { SchemeStatus } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsPositive, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryOfficerSchemesDto {
  @IsInt()
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  municipalityId?: number;

  @IsEnum(SchemeStatus)
  @IsOptional()
  status?: SchemeStatus;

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
