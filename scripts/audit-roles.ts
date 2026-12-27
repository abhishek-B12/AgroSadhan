import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';

// AgroSadhan - Read-only CLI Audit for Privileged NestJS API Accounts
async function main() {
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.user.findMany({
      where: {
        role: { in: [Role.ADMIN, Role.OFFICER] },
      },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        ward: {
          select: {
            municipality: {
              select: { code: true },
            },
          },
        },
      },
      orderBy: { id: 'asc' },
    });

    console.log(`AgroSadhan API Privileged Users (${rows.length}):`);
    for (const row of rows) {
      console.log(
        `id=${row.id} | email=${row.email} | role=${row.role} | created_at=${row.createdAt.toISOString()} | municipality_code=${row.ward?.municipality?.code ?? 'NULL'}`,
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Audit failed:', err);
  process.exit(1);
});
