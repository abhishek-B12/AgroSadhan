import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class LoginDto {
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.includes('@') ? trimmed.toLowerCase() : trimmed;
  })
  @IsString()
  @IsNotEmpty({ message: 'Email or phone number is required' })
  @MaxLength(100)
  identifier: string; // can be email or phone

  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(72)
  password: string;
}
