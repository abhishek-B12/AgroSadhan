import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { Role } from '@prisma/client';
import {
  CITIZENSHIP_MESSAGE,
  CITIZENSHIP_REGEX,
  PAN_MESSAGE,
  PAN_REGEX,
  PASSWORD_MESSAGE,
  PASSWORD_REGEX,
  PERSON_NAME_MESSAGE,
  PERSON_NAME_REGEX,
  PHONE_MESSAGE,
  PHONE_REGEX,
} from '../../common/validators/rules';

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  @Matches(PERSON_NAME_REGEX, { message: PERSON_NAME_MESSAGE })
  name: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(100)
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  @Matches(PHONE_REGEX, { message: PHONE_MESSAGE })
  phone: string;

  @IsString()
  @IsNotEmpty()
  @Matches(PASSWORD_REGEX, { message: PASSWORD_MESSAGE })
  password: string;

  @IsIn([Role.FARMER, Role.VENDOR], {
    message: 'Public registration allows only FARMER or VENDOR roles.',
  })
  @IsOptional()
  role?: Role = Role.FARMER;

  @IsInt()
  @IsOptional()
  wardId?: number;

  @IsString()
  @IsOptional()
  @Matches(CITIZENSHIP_REGEX, { message: CITIZENSHIP_MESSAGE })
  citizenshipNumber?: string;

  // Vendor-specific fields if registering as VENDOR
  @IsString()
  @IsOptional()
  @Length(2, 100)
  businessName?: string;

  @IsString()
  @IsOptional()
  @Matches(PAN_REGEX, { message: PAN_MESSAGE })
  panNumber?: string;

  @IsString()
  @IsOptional()
  @Length(3, 255)
  shopAddress?: string;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  vendorDescription?: string;
}
