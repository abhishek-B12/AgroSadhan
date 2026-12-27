import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Body,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ParseIntPipe,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { createReadStream } from 'fs';
import * as path from 'path';
import { DocumentsService } from './documents.service';
import { UploadDocumentDto } from './dto/upload-document.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../common/decorators/current-user.decorator';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { memoryStorage } = require('multer');

interface UploadedFilePayload {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post('me/documents')
  @Roles(Role.FARMER, Role.VENDOR)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5242880 },
    }),
  )
  async uploadDocument(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UploadDocumentDto,
    @UploadedFile() file: UploadedFilePayload,
  ) {
    return this.documentsService.upload(user.id, dto.type, file);
  }

  @Get('me/documents')
  @Roles(Role.FARMER, Role.VENDOR)
  async listOwnDocuments(@CurrentUser() user: CurrentUserPayload) {
    return this.documentsService.listOwn(user.id);
  }

  @Delete('me/documents/:docId')
  @Roles(Role.FARMER, Role.VENDOR)
  async deleteOwnDocument(
    @CurrentUser() user: CurrentUserPayload,
    @Param('docId', ParseIntPipe) docId: number,
  ) {
    return this.documentsService.deleteOwn(user.id, docId);
  }

  @Get('documents/:docId/file')
  @Roles(Role.FARMER, Role.VENDOR, Role.OFFICER, Role.ADMIN)
  async downloadDocumentFile(
    @CurrentUser() user: CurrentUserPayload,
    @Param('docId', ParseIntPipe) docId: number,
    @Res() res: Response,
  ) {
    const fileInfo = await this.documentsService.getFile(user.id, docId);
    const safeFilename =
      path
        .basename(fileInfo.originalName || 'document')
        .replace(/[\r\n"\\;]/g, '_')
        .replace(/[^\x20-\x7E]/g, '_')
        .trim() || 'document';

    res.setHeader('Content-Type', fileInfo.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);

    const stream = createReadStream(fileInfo.path);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(404).end();
      } else {
        res.destroy();
      }
    });
    stream.pipe(res);
  }

  @Get(':id/documents')
  @Roles(Role.OFFICER, Role.ADMIN)
  async listUserDocuments(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.documentsService.listForUser(user.id, id);
  }
}
