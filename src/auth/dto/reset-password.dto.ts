import { IsNotEmpty, IsString, Matches } from 'class-validator';
import {
  OTP_MESSAGE,
  OTP_REGEX,
  PASSWORD_MESSAGE,
  PASSWORD_REGEX,
  PHONE_MESSAGE,
  PHONE_REGEX,
} from '../../common/validators/rules';

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  @Matches(PHONE_REGEX, { message: PHONE_MESSAGE })
  phone: string;

  @IsString()
  @IsNotEmpty()
  @Matches(OTP_REGEX, { message: OTP_MESSAGE })
  token: string;

  @IsString()
  @IsNotEmpty()
  @Matches(PASSWORD_REGEX, { message: PASSWORD_MESSAGE })
  newPassword: string;
}
