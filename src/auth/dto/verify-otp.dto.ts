import { IsNotEmpty, IsString, Matches } from 'class-validator';
import {
  OTP_MESSAGE,
  OTP_REGEX,
  PHONE_MESSAGE,
  PHONE_REGEX,
} from '../../common/validators/rules';

export class VerifyOtpDto {
  @IsString()
  @IsNotEmpty()
  @Matches(PHONE_REGEX, { message: PHONE_MESSAGE })
  phone: string;

  @IsString()
  @IsNotEmpty()
  @Matches(OTP_REGEX, { message: OTP_MESSAGE })
  token: string;
}
