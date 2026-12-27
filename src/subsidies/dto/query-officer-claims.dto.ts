import { IsIn, IsInt, IsOptional, IsPositive, IsString, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class QueryOfficerClaimsDto {
  @IsInt()
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  municipalityId?: number;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['all', 'pending', 'approved', 'rejected'])
  @IsOptional()
  status?: 'all' | 'pending' | 'approved' | 'rejected' = 'all';

  @IsInt()
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  schemeId?: number;

  @IsString()
  @IsOptional()
  search?: string;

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
