import { IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateVendorProfileDto {
  @IsString()
  @IsOptional()
  @MinLength(2)
  businessName?: string;

  @IsString()
  @IsOptional()
  panNumber?: string;

  @IsString()
  @IsOptional()
  shopAddress?: string;

  @IsString()
  @IsOptional()
  description?: string;
}
