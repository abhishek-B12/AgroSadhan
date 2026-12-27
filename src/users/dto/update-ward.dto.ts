import { IsInt, IsNotEmpty } from 'class-validator';

export class UpdateWardDto {
  @IsInt()
  @IsNotEmpty({ message: 'wardId is required' })
  wardId: number;
}
