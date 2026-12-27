import { IsEnum } from 'class-validator';
import { DocumentType } from '@prisma/client';

export class UploadDocumentDto {
  @IsEnum(DocumentType, {
    message:
      'Document type must be CITIZENSHIP, LAND_CERTIFICATE, or BUSINESS_REGISTRATION.',
  })
  type: DocumentType;
}
