import { IsIn, IsNotEmpty, IsString, ValidateIf } from 'class-validator';
import { VerificationStatus } from '@prisma/client';

export class ReviewVerificationDto {
  @IsIn([VerificationStatus.VERIFIED, VerificationStatus.REJECTED], {
    message: 'Status must be VERIFIED or REJECTED.',
  })
  status: VerificationStatus;

  @ValidateIf(
    (dto: ReviewVerificationDto) =>
      dto.status === VerificationStatus.REJECTED || dto.notes !== undefined,
  )
  @IsString()
  @IsNotEmpty({
    message: 'Verification notes are required when rejecting an account.',
  })
  notes?: string;
}
