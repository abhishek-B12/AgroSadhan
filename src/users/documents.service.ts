import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import {
  ApplicationStatus,
  DocumentType,
  Role,
  VerificationStatus,
} from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface UploadedDocumentFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_DOCUMENTS_PER_USER = 10;

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);
  private readonly storageDir = path.resolve(
    process.cwd(),
    'storage',
    'documents',
  );

  constructor(private readonly prisma: PrismaService) {}

  private detectFileSignature(buffer: Buffer): { mimeType: string; ext: string } {
    if (
      buffer.length >= 4 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46
    ) {
      return { mimeType: 'application/pdf', ext: '.pdf' };
    }

    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return { mimeType: 'image/jpeg', ext: '.jpg' };
    }

    if (
      buffer.length >= 4 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return { mimeType: 'image/png', ext: '.png' };
    }

    throw new BadRequestException('File must be a genuine PDF, JPG or PNG');
  }

  async upload(
    userId: number,
    type: DocumentType,
    file: UploadedDocumentFile,
  ) {
    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new BadRequestException('Verification document file is required.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found.`);
    }

    const allowedForFarmer =
      user.role === Role.FARMER &&
      (type === DocumentType.CITIZENSHIP ||
        type === DocumentType.LAND_CERTIFICATE);
    const allowedForVendor =
      user.role === Role.VENDOR &&
      type === DocumentType.BUSINESS_REGISTRATION;

    if (!allowedForFarmer && !allowedForVendor) {
      throw new BadRequestException('Document type does not match your role');
    }

    if (
      file.size > MAX_DOCUMENT_SIZE_BYTES ||
      file.buffer.length > MAX_DOCUMENT_SIZE_BYTES
    ) {
      throw new BadRequestException('File must not exceed 5 MB.');
    }

    const { mimeType, ext } = this.detectFileSignature(file.buffer);

    const existingCount = await this.prisma.userDocument.count({
      where: { userId },
    });
    if (existingCount >= MAX_DOCUMENTS_PER_USER) {
      throw new BadRequestException(
        'Maximum limit of 10 uploaded documents reached.',
      );
    }

    await fs.mkdir(this.storageDir, { recursive: true });
    const storedName = `${crypto.randomBytes(16).toString('hex')}${ext}`;
    const targetPath = path.join(this.storageDir, storedName);
    const originalName =
      path.basename(file.originalname || `document${ext}`) || `document${ext}`;

    await fs.writeFile(targetPath, file.buffer);

    try {
      const created = await this.prisma.userDocument.create({
        data: {
          userId,
          type,
          storedName,
          originalName,
          mimeType,
          sizeBytes: file.buffer.length,
        },
        select: {
          id: true,
          type: true,
          originalName: true,
          sizeBytes: true,
          createdAt: true,
        },
      });

      this.logger.log(
        `User ${userId} uploaded ${type} document (${created.id}, ${created.sizeBytes} bytes)`,
      );

      return created;
    } catch (error) {
      await fs.unlink(targetPath).catch(() => undefined);
      throw error;
    }
  }

  async listOwn(userId: number) {
    return this.prisma.userDocument.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        type: true,
        originalName: true,
        sizeBytes: true,
        createdAt: true,
      },
    });
  }

  async listForUser(actorId: number, targetId: number) {
    const [actor, target] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: actorId },
        include: { ward: true },
      }),
      this.prisma.user.findUnique({
        where: { id: targetId },
        include: { ward: true },
      }),
    ]);

    if (!actor || (actor.role !== Role.OFFICER && actor.role !== Role.ADMIN)) {
      throw new ForbiddenException(
        'Access denied. Officer or Admin privileges required.',
      );
    }

    if (actor.role === Role.OFFICER) {
      if (!actor.isVerified) {
        throw new ForbiddenException('Officer phone number is not verified');
      }
      if (!actor.ward) {
        throw new ForbiddenException('Officer profile has no registered ward');
      }
    }

    if (!target) {
      throw new NotFoundException(`User with ID ${targetId} not found.`);
    }

    if (actor.role === Role.OFFICER) {
      if (
        !target.ward ||
        target.ward.municipalityId !== actor.ward!.municipalityId
      ) {
        throw new ForbiddenException(
          'Officers act only within their own municipality',
        );
      }
    }

    return this.listOwn(targetId);
  }

  async getFile(actorId: number, documentId: number) {
    const [actor, doc] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: actorId },
        include: { ward: true },
      }),
      this.prisma.userDocument.findUnique({
        where: { id: documentId },
        include: {
          user: {
            include: { ward: true },
          },
        },
      }),
    ]);

    if (!doc) {
      throw new NotFoundException(`Document with ID ${documentId} not found.`);
    }

    if (!actor) {
      throw new ForbiddenException('Access denied.');
    }

    const isOwner = doc.userId === actorId;
    const isAdmin = actor.role === Role.ADMIN;

    if (!isOwner && !isAdmin) {
      if (actor.role === Role.OFFICER) {
        if (!actor.isVerified) {
          throw new ForbiddenException('Officer phone number is not verified');
        }
        if (!actor.ward) {
          throw new ForbiddenException(
            'Officer profile has no registered ward',
          );
        }
        if (
          !doc.user.ward ||
          doc.user.ward.municipalityId !== actor.ward.municipalityId
        ) {
          throw new ForbiddenException(
            'Officers act only within their own municipality',
          );
        }
      } else {
        throw new ForbiddenException(
          'You do not have permission to view this verification document.',
        );
      }
    }

    if (
      !doc.storedName ||
      doc.storedName.includes('/') ||
      doc.storedName.includes('\\') ||
      path.basename(doc.storedName) !== doc.storedName
    ) {
      throw new NotFoundException('Document file is invalid.');
    }

    const storageRealDir = await fs.realpath(this.storageDir);
    const candidatePath = path.resolve(storageRealDir, doc.storedName);

    let resolvedPath: string;
    try {
      resolvedPath = await fs.realpath(candidatePath);
    } catch {
      throw new NotFoundException('Document file does not exist on disk.');
    }

    if (!resolvedPath.startsWith(storageRealDir + path.sep)) {
      throw new ForbiddenException('Invalid document storage path.');
    }

    const stat = await fs.stat(resolvedPath).catch(() => null);
    if (!stat || !stat.isFile()) {
      throw new NotFoundException('Document file does not exist on disk.');
    }

    return {
      path: resolvedPath,
      mimeType: doc.mimeType,
      originalName: doc.originalName,
    };
  }

  async hasRequiredDocuments(userId: number, role: Role): Promise<boolean> {
    const docs = await this.prisma.userDocument.findMany({
      where: { userId },
      select: { type: true },
    });
    const uploadedTypes = new Set(docs.map((d) => d.type));

    if (role === Role.FARMER) {
      return (
        uploadedTypes.has(DocumentType.CITIZENSHIP) &&
        uploadedTypes.has(DocumentType.LAND_CERTIFICATE)
      );
    }

    if (role === Role.VENDOR) {
      return uploadedTypes.has(DocumentType.BUSINESS_REGISTRATION);
    }

    return false;
  }

  async getStoredNamesForUser(userId: number): Promise<string[]> {
    const docs = await this.prisma.userDocument.findMany({
      where: { userId },
      select: { storedName: true },
    });
    return docs.map((d) => d.storedName);
  }

  async unlinkStoredFiles(storedNames: string[]): Promise<void> {
    for (const storedName of storedNames) {
      if (
        !storedName ||
        storedName.includes('/') ||
        storedName.includes('\\') ||
        path.basename(storedName) !== storedName
      ) {
        continue;
      }

      const filePath = path.join(this.storageDir, storedName);
      try {
        await fs.unlink(filePath);
      } catch (err: any) {
        if (err?.code !== 'ENOENT') {
          this.logger.error(
            `Failed to unlink document file ${storedName}: ${err?.message || err}`,
          );
        }
      }
    }
  }

  async deleteOwn(userId: number, docId: number) {
    const [user, doc] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true, verificationStatus: true },
      }),
      this.prisma.userDocument.findUnique({
        where: { id: docId },
      }),
    ]);

    if (!user || (user.role !== Role.FARMER && user.role !== Role.VENDOR)) {
      throw new ForbiddenException(
        'Only FARMER or VENDOR accounts can delete documents.',
      );
    }

    if (!doc) {
      throw new NotFoundException(`Document with ID ${docId} not found.`);
    }

    if (doc.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to delete this document.',
      );
    }

    if (user.verificationStatus === VerificationStatus.VERIFIED) {
      throw new ForbiddenException(
        'Verified accounts cannot delete documents. Contact your municipal office',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const activeClaim = await tx.subsidyApplication.findFirst({
        where: {
          status: { in: [ApplicationStatus.PENDING, ApplicationStatus.APPROVED] },
          OR: [{ citizenshipDocId: docId }, { landCertificateDocId: docId }],
        },
        select: { id: true },
      });

      if (activeClaim) {
        throw new BadRequestException('Document is attached to an active claim');
      }

      await tx.userDocument.delete({
        where: { id: docId },
      });
    });

    await this.unlinkStoredFiles([doc.storedName]);

    this.logger.log(`User ${userId} deleted document ${docId}`);

    return {
      message: 'Document deleted successfully.',
    };
  }
}
