import { IsInt, IsOptional, IsPositive } from 'class-validator';
import { Type } from 'class-transformer';

export class QuerySubsidyEstimatesDto {
  @IsInt()
  @Type(() => Number)
  @IsPositive()
  @IsOptional()
  wardId?: number;
}
