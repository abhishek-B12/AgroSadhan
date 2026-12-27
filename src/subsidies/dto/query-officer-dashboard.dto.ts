import { IsInt, IsOptional, IsPositive } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryOfficerDashboardDto {
  @IsInt()
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  municipalityId?: number;
}
