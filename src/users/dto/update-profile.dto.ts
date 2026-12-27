import { IsOptional, IsString, Matches } from 'class-validator';
import {
  CITIZENSHIP_MESSAGE,
  CITIZENSHIP_REGEX,
  PERSON_NAME_MESSAGE,
  PERSON_NAME_REGEX,
} from '../../common/validators/rules';

export class UpdateProfileDto {
  @IsString()
  @IsOptional()
  @Matches(PERSON_NAME_REGEX, { message: PERSON_NAME_MESSAGE })
  name?: string;

  @IsString()
  @IsOptional()
  @Matches(CITIZENSHIP_REGEX, { message: CITIZENSHIP_MESSAGE })
  citizenshipNumber?: string;
}
