import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { VerificationTokenType } from '@prisma/client';
import { PHONE_MESSAGE, PHONE_REGEX } from '../../common/validators/rules';

export class RequestOtpDto {
  @IsString()
  @IsNotEmpty()
  @Matches(PHONE_REGEX, { message: PHONE_MESSAGE })
  phone: string;

  @IsEnum(VerificationTokenType)
  @IsOptional()
  type?: VerificationTokenType = VerificationTokenType.PHONE_VERIFICATION;
}
