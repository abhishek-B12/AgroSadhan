import { IsInt, IsNotEmpty } from 'class-validator';

export class AdminSetWardDto {
  @IsInt()
  @IsNotEmpty({ message: 'wardId is required' })
  wardId: number;
}
