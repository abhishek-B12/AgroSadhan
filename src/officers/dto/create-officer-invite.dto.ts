import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class CreateOfficerInviteDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(100)
  @IsNotEmpty()
  email: string;

  @Type(() => Number)
  @IsInt()
  @IsPositive()
  municipalityId: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @Length(3, 100)
  officerPost: string;
}
