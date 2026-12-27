import { IsEnum, IsNotEmpty } from 'class-validator';
import { SchemeStatus } from '@prisma/client';

export class UpdateSchemeStatusDto {
  @IsEnum(SchemeStatus)
  @IsNotEmpty()
  status: SchemeStatus;
}
