import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ApplySubsidyDto {
  @IsInt()
  @Type(() => Number)
  @IsNotEmpty()
  schemeId: number;

  @IsInt()
  @Type(() => Number)
  @IsPositive()
  requestedUnits: number = 1;

  @IsInt({ message: 'Citizenship document ID must be an integer' })
  @Type(() => Number)
  @IsPositive({ message: 'Citizenship document ID is required' })
  citizenshipDocId: number;

  @IsInt({ message: 'Land certificate document ID must be an integer' })
  @Type(() => Number)
  @IsPositive({ message: 'Land certificate document ID is required' })
  landCertificateDocId: number;

  @IsString()
  @IsNotEmpty({ message: 'Land area / cultivated holding details are required' })
  landArea: string;

  @IsString()
  @IsOptional()
  remarks?: string;
}
